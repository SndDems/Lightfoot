from datetime import date

from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .journeys import methodology
from .models import Origin
from .search import SORTS, StaySearch, search_stays
from .serializers import OriginSerializer

MAX_GUESTS_PARAM = 12


def _int_param(request, name: str, default: int | None, low: int, high: int) -> int | None:
    raw = request.query_params.get(name)
    if raw in (None, ""):
        return default
    try:
        return min(max(int(raw), low), high)
    except ValueError:
        raise ValidationError({name: "Must be a whole number."}) from None


def _date_param(request, name: str) -> date | None:
    raw = request.query_params.get(name)
    if not raw:
        return None
    try:
        return date.fromisoformat(raw)
    except ValueError:
        raise ValidationError({name: "Use the YYYY-MM-DD format."}) from None


def _list_param(request, name: str) -> list[str]:
    return [item for item in request.query_params.get(name, "").split(",") if item]


def _origin_param(request) -> Origin | None:
    slug = request.query_params.get("from")
    if not slug:
        return None
    try:
        return Origin.objects.get(slug=slug)
    except Origin.DoesNotExist:
        raise ValidationError({"from": f"Unknown starting point “{slug}”."}) from None


class CatalogView(APIView):
    """Everything the frontend needs to build search filters, in one request."""

    def get(self, request):
        return Response(services.catalog())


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

        results = search_stays(search)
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
        stay = services.published_stay(slug)
        if stay is None:
            raise NotFound()
        origin = _origin_param(request)
        guests = _int_param(request, "guests", 2, 1, stay.max_guests)
        return Response(services.stay_detail(stay, origin, guests))


class MethodologyView(APIView):
    def get(self, request):
        return Response(methodology())


class ImpactView(APIView):
    """Platform-wide numbers for the home page."""

    def get(self, request):
        return Response(services.impact())
