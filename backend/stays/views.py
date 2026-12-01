from datetime import date

from django.db.models import F, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from bookings.models import Booking

from .journeys import methodology, plan_journeys, recommend
from .models import Origin, Stay, SustainabilityFeature
from .serializers import FeatureSerializer, OriginSerializer, StayCardSerializer, StayDetailSerializer

MAX_GUESTS_PARAM = 12
SORTS = {"time", "carbon", "price", "eco"}


def _int_param(request, name: str, default: int | None, low: int, high: int) -> int | None:
    raw = request.query_params.get(name)
    if raw in (None, ""):
        return default
    try:
        return min(max(int(raw), low), high)
    except ValueError:
        raise ValidationError({name: "Must be a whole number."})


def _date_param(request, name: str) -> date | None:
    raw = request.query_params.get(name)
    if not raw:
        return None
    try:
        return date.fromisoformat(raw)
    except ValueError:
        raise ValidationError({name: "Use the YYYY-MM-DD format."})


def _list_param(request, name: str) -> list[str]:
    return [item for item in request.query_params.get(name, "").split(",") if item]


def _origin_param(request) -> Origin | None:
    slug = request.query_params.get("from")
    if not slug:
        return None
    try:
        return Origin.objects.get(slug=slug)
    except Origin.DoesNotExist:
        raise ValidationError({"from": f"Unknown starting point “{slug}”."})


class CatalogView(APIView):
    """Everything the frontend needs to build search filters, in one request."""

    def get(self, request):
        return Response(
            {
                "origins": OriginSerializer(Origin.objects.all(), many=True).data,
                "features": FeatureSerializer(SustainabilityFeature.objects.all(), many=True).data,
                "stay_types": [{"value": v, "label": l} for v, l in Stay.StayType.choices],
                "landscapes": [{"value": v, "label": l} for v, l in Stay.Landscape.choices],
            }
        )


class StayListView(APIView):
    def get(self, request):
        origin = _origin_param(request)
        guests = _int_param(request, "guests", 2, 1, MAX_GUESTS_PARAM)
        max_minutes = _int_param(request, "max_minutes", None, 30, 24 * 60)
        check_in, check_out = _date_param(request, "check_in"), _date_param(request, "check_out")
        sort = request.query_params.get("sort") or ("time" if origin else "eco")
        if sort not in SORTS:
            raise ValidationError({"sort": f"Choose one of: {', '.join(sorted(SORTS))}."})

        stays = Stay.objects.published().filter(max_guests__gte=guests).prefetch_related("features")
        if types := _list_param(request, "type"):
            stays = stays.filter(stay_type__in=types)
        if landscapes := _list_param(request, "landscape"):
            stays = stays.filter(landscape__in=landscapes)
        for feature in _list_param(request, "features"):
            stays = stays.filter(features__slug=feature)
        if check_in and check_out and check_out > check_in:
            booked = Booking.objects.confirmed().overlapping(check_in, check_out).values("stay_id")
            stays = stays.exclude(id__in=booked)

        results = []
        for stay in stays.distinct():
            card = StayCardSerializer(stay).data
            card["journey"] = None
            if origin:
                best = recommend(plan_journeys(origin, stay, guests))
                if best is None or (max_minutes and best.duration_minutes > max_minutes):
                    continue
                card["journey"] = best.as_dict()
            results.append(card)

        sort_keys = {
            "time": lambda s: s["journey"]["duration_minutes"] if s["journey"] else 0,
            "carbon": lambda s: s["journey"]["co2e_kg_per_person"] if s["journey"] else 0,
            "price": lambda s: float(s["price_per_night"]),
            "eco": lambda s: -s["eco_score"],
        }
        results.sort(key=sort_keys[sort])

        return Response(
            {
                "origin": OriginSerializer(origin).data if origin else None,
                "guests": guests,
                "sort": sort,
                "count": len(results),
                "results": results,
            }
        )


class StayDetailView(APIView):
    def get(self, request, slug: str):
        stay = get_object_or_404(Stay.objects.published().prefetch_related("features"), slug=slug)
        origin = _origin_param(request)
        guests = _int_param(request, "guests", 2, 1, stay.max_guests)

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
        return Response(data)


class MethodologyView(APIView):
    def get(self, request):
        return Response(methodology())


class ImpactView(APIView):
    """Platform-wide numbers for the home page."""

    def get(self, request):
        confirmed = Booking.objects.confirmed()
        saved = confirmed.aggregate(total=Sum(F("baseline_co2e_kg") - F("total_co2e_kg")))["total"]
        return Response(
            {
                "stays": Stay.objects.published().count(),
                "trips": confirmed.count(),
                "co2e_saved_kg": float(saved or 0),
            }
        )
