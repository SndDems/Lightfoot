"""Read models shared by the REST views and the GraphQL schema."""

from django.db.models import F, Sum
from django.utils import timezone

from bookings.models import Booking

from .journeys import plan_journeys, recommend
from .models import Origin, Stay, SustainabilityFeature
from .serializers import FeatureSerializer, OriginSerializer, StayDetailSerializer


def catalog() -> dict:
    """Everything a client needs to build search filters."""
    return {
        "origins": OriginSerializer(Origin.objects.all(), many=True).data,
        "features": FeatureSerializer(SustainabilityFeature.objects.all(), many=True).data,
        "stay_types": [{"value": value, "label": label} for value, label in Stay.StayType.choices],
        "landscapes": [{"value": value, "label": label} for value, label in Stay.Landscape.choices],
    }


def published_stay(slug: str) -> Stay | None:
    return Stay.objects.published().prefetch_related("features").filter(slug=slug).first()


def stay_detail(stay: Stay, origin: Origin | None, guests: int) -> dict:
    """A stay's page: its story, every journey from `origin` and the nights already booked."""
    data = StayDetailSerializer(stay).data
    data["guests"] = guests
    data["origin"] = OriginSerializer(origin).data if origin else None
    data["journeys"] = []
    data["recommended_mode"] = None
    if origin:
        journeys = plan_journeys(origin, stay, guests)
        best = recommend(journeys)
        data["journeys"] = [j.as_dict() for j in journeys]
        data["recommended_mode"] = best.mode if best else None

    data["booked"] = list(
        stay.bookings.confirmed()
        .filter(check_out__gte=timezone.localdate())
        .order_by("check_in")
        .values("check_in", "check_out")
    )
    return data


def impact() -> dict:
    """Platform-wide numbers for the home page."""
    confirmed = Booking.objects.confirmed()
    saved = confirmed.aggregate(total=Sum(F("baseline_co2e_kg") - F("total_co2e_kg")))["total"]
    return {
        "stays": Stay.objects.published().count(),
        "trips": confirmed.count(),
        "co2e_saved_kg": float(saved or 0),
    }
