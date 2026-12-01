from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from stays.journeys import MODES, Footprint, Journey, baseline_journey, plan_journeys, trip_footprint
from stays.models import Origin, Stay

from .models import Booking

MAX_NIGHTS = 21
MAX_DAYS_AHEAD = 365


@dataclass
class Quote:
    stay: Stay
    origin: Origin
    check_in: date
    check_out: date
    guests: int
    journey: Journey
    journeys: list[Journey]
    footprint: Footprint
    stay_price: Decimal
    transport_price: Decimal

    @property
    def nights(self) -> int:
        return (self.check_out - self.check_in).days

    @property
    def total_price(self) -> Decimal:
        return self.stay_price + self.transport_price

    def as_dict(self) -> dict:
        return {
            "stay": self.stay.slug,
            "origin": self.origin.slug,
            "check_in": self.check_in.isoformat(),
            "check_out": self.check_out.isoformat(),
            "nights": self.nights,
            "guests": self.guests,
            "transport_mode": self.journey.mode,
            "journey": self.journey.as_dict(),
            "journeys": [j.as_dict() for j in self.journeys],
            "stay_price": str(self.stay_price),
            "transport_price": str(self.transport_price),
            "total_price": str(self.total_price),
            "footprint": self.footprint.as_dict(),
        }

    def to_booking(self, user) -> Booking:
        return Booking(
            user=user,
            stay=self.stay,
            origin=self.origin,
            check_in=self.check_in,
            check_out=self.check_out,
            guests=self.guests,
            transport_mode=self.journey.mode,
            stay_price=self.stay_price,
            transport_price=self.transport_price,
            total_price=self.total_price,
            transport_co2e_kg=Decimal(str(self.footprint.transport_kg)),
            stay_co2e_kg=Decimal(str(self.footprint.stay_kg)),
            total_co2e_kg=Decimal(str(self.footprint.total_kg)),
            baseline_co2e_kg=Decimal(str(self.footprint.baseline_kg)),
            journey_summary=self.journey.summary[:240],
            journey_minutes=self.journey.duration_minutes,
        )


def build_quote(
    *, stay: Stay, origin: Origin, check_in: date, check_out: date, guests: int, transport_mode: str
) -> Quote:
    """Price and footprint for a stay + return journey. Raises ValidationError."""
    today = timezone.localdate()
    errors: dict[str, str] = {}
    if check_in < today:
        errors["check_in"] = "Check-in can't be in the past."
    elif check_in > today + timedelta(days=MAX_DAYS_AHEAD):
        errors["check_in"] = "We take bookings up to a year ahead."
    if check_out <= check_in:
        errors["check_out"] = "Check-out must be after check-in."
    elif (check_out - check_in).days > MAX_NIGHTS:
        errors["check_out"] = f"Stays are limited to {MAX_NIGHTS} nights."
    if guests > stay.max_guests:
        errors["guests"] = f"{stay.name} sleeps up to {stay.max_guests}."
    if errors:
        raise ValidationError(errors)

    journeys = plan_journeys(origin, stay, guests)
    journey = next((j for j in journeys if j.mode == transport_mode), None)
    if journey is None:
        label = MODES[transport_mode].label if transport_mode in MODES else transport_mode
        raise ValidationError({"transport_mode": f"{label} isn't an option between {origin.name} and {stay.name}."})

    if stay.bookings.confirmed().overlapping(check_in, check_out).exists():
        raise ValidationError({"check_in": "Some of those nights are already booked. Try other dates."})

    nights = (check_out - check_in).days
    return Quote(
        stay=stay,
        origin=origin,
        check_in=check_in,
        check_out=check_out,
        guests=guests,
        journey=journey,
        journeys=journeys,
        footprint=trip_footprint(journey, baseline_journey(journeys), stay, nights),
        stay_price=stay.price_per_night * nights,
        transport_price=journey.price_trip,
    )
