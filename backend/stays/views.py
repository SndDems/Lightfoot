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
from .search import SORTS, StaySearch, search_stays
from .serializers import FeatureSerializer, OriginSerializer, StayCardSerializer, StayDetailSerializer

MAX_GUESTS_PARAM = 12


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
        search = StaySearch(
            origin=_origin_param(request),
            guests=_int_param(request, "guests", 2, 1, MAX_GUESTS_PARAM),
            max_minutes=_int_param(request, "max_minutes", None, 30, 24 * 60),
            stay_types=tuple(_list_param(request, "type")),
            landscapes=tuple(_list_param(request, "landscape")),
            features=tuple(_list_param(request, "features")),
            check_in=_date_param(request, "check_in"),
            check_out=_date_param(request, "check_out"),
            sort=request.query_params.get("sort") or None,
        )
        if search.resolved_sort not in SORTS:
            raise ValidationError({"sort": f"Choose one of: {', '.join(sorted(SORTS))}."})

        hits = search_stays(search)
        # One serializer for the whole list: DRF builds its fields once, not once per stay.
        results = StayCardSerializer([hit.stay for hit in hits], many=True).data
        for card, hit in zip(results, hits):
            card["journey"] = hit.journey.as_dict() if hit.journey else None

        return Response(
            {
                "origin": OriginSerializer(search.origin).data if search.origin else None,
                "guests": search.guests,
                "sort": search.resolved_sort,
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
