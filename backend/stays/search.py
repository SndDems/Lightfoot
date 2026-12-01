"""
Stay search, shared by the REST and GraphQL APIs.

The database does the filtering it can (published, party size, stay type,
landscape, must-have features, free dates). Journeys are then planned in
Python for the stays that remain, because travel time and carbon depend on
where the traveller starts.

Results are plain dicts ("cards"), in the same shape as StayCardSerializer.
Building them by hand skips DRF's per-field machinery, which dominated the
search's profile; a test keeps the two in step.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from bookings.models import Booking

from .journeys import plan_journeys, recommend
from .models import Origin, Stay, SustainabilityFeature

SORTS = ("time", "carbon", "price", "eco")


@dataclass(frozen=True)
class StaySearch:
    origin: Origin | None = None
    guests: int = 2
    max_minutes: int | None = None
    stay_types: tuple[str, ...] = ()
    landscapes: tuple[str, ...] = ()
    features: tuple[str, ...] = ()
    check_in: date | None = None
    check_out: date | None = None
    sort: str | None = None

    @property
    def resolved_sort(self) -> str:
        """Quickest first when we know where the traveller starts, best eco score otherwise."""
        return self.sort or ("time" if self.origin else "eco")


def feature_card(feature: SustainabilityFeature) -> dict:
    return {
        "slug": feature.slug,
        "name": feature.name,
        "category": feature.category,
        "description": feature.description,
        "points": feature.points,
    }


def stay_card(stay: Stay) -> dict:
    """The fields of StayCardSerializer. Expects `features` to be prefetched."""
    features = list(stay.features.all())
    return {
        "slug": stay.slug,
        "name": stay.name,
        "stay_type": stay.stay_type,
        "stay_type_label": stay.get_stay_type_display(),
        "landscape": stay.landscape,
        "tagline": stay.tagline,
        "region": stay.region,
        "area": stay.area,
        "latitude": stay.latitude,
        "longitude": stay.longitude,
        "station_name": stay.station_name,
        "price_per_night": f"{stay.price_per_night:.2f}",
        "max_guests": stay.max_guests,
        "bedrooms": stay.bedrooms,
        "eco_score": min(100, sum(feature.points for feature in features)),
        "features": [feature_card(feature) for feature in features],
    }


_SORT_KEYS = {
    "time": lambda card: card["journey"]["duration_minutes"] if card["journey"] else 0,
    "carbon": lambda card: card["journey"]["co2e_kg_per_person"] if card["journey"] else 0,
    "price": lambda card: float(card["price_per_night"]),
    "eco": lambda card: -card["eco_score"],
}


def search_stays(search: StaySearch) -> list[dict]:
    """Stay cards matching `search`, each with its recommended `journey` (or None without an origin)."""
    stays = Stay.objects.published().filter(max_guests__gte=search.guests).prefetch_related("features")
    if search.stay_types:
        stays = stays.filter(stay_type__in=search.stay_types)
    if search.landscapes:
        stays = stays.filter(landscape__in=search.landscapes)
    for feature in search.features:
        stays = stays.filter(features__slug=feature)
    if search.check_in and search.check_out and search.check_out > search.check_in:
        booked = Booking.objects.confirmed().overlapping(search.check_in, search.check_out).values("stay_id")
        stays = stays.exclude(id__in=booked)
    if search.features:
        stays = stays.distinct()

    cards = []
    for stay in stays:
        journey = None
        if search.origin:
            journey = recommend(plan_journeys(search.origin, stay, search.guests))
            if journey is None or (search.max_minutes and journey.duration_minutes > search.max_minutes):
                continue
        card = stay_card(stay)
        card["journey"] = journey.as_dict() if journey else None
        cards.append(card)

    cards.sort(key=_SORT_KEYS[search.resolved_sort])
    return cards
