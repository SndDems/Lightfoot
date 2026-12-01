"""
The GraphQL API, served at /api/graphql.

It is read-only: search, stay pages, quotes and the reference data that the
web and mobile apps render. Signing in and booking stay on the REST API,
where Django's session and CSRF protection already apply (see
docs/decisions.md). Queries are limited in depth, aliases and size so one
request can't ask for an unbounded amount of work.
"""

import strawberry
from graphql import GraphQLError
from rest_framework.exceptions import ValidationError
from strawberry.extensions import MaxAliasesLimiter, MaxTokensLimiter, QueryDepthLimiter
from strawberry.schema.config import StrawberryConfig

from bookings.services import build_quote
from stays import services
from stays.journeys import methodology
from stays.models import Origin as OriginModel
from stays.search import SORTS, StaySearch, search_stays

from . import types as t

MAX_GUESTS = 12
MAX_PAGE = 100


def _clamp(value: int, low: int, high: int) -> int:
    return min(max(value, low), high)


def _origin(slug: str | None) -> OriginModel | None:
    if not slug:
        return None
    origin = OriginModel.objects.filter(slug=slug).first()
    if origin is None:
        raise GraphQLError(f"Unknown starting point “{slug}”.", extensions={"field": "origin"})
    return origin


@strawberry.type
class Query:
    @strawberry.field(description="Departure cities, sustainability features and filter choices.")
    def catalog(self) -> t.Catalog:
        return t.to_catalog(services.catalog())

    @strawberry.field(description="Published stays matching the search, sorted, then paginated.")
    def stays(self, search: t.StaySearchInput | None = None, limit: int = 24, offset: int = 0) -> t.StaySearchResult:
        search = search or t.StaySearchInput()
        query = StaySearch(
            origin=_origin(search.origin),
            guests=_clamp(search.guests, 1, MAX_GUESTS),
            max_minutes=_clamp(search.max_minutes, 30, 24 * 60) if search.max_minutes else None,
            stay_types=tuple(search.stay_types or ()),
            landscapes=tuple(search.landscapes or ()),
            features=tuple(search.features or ()),
            check_in=search.check_in,
            check_out=search.check_out,
            sort=search.sort,
        )
        if query.resolved_sort not in SORTS:
            raise GraphQLError(f"Choose one of: {', '.join(SORTS)}.", extensions={"field": "sort"})

        cards = search_stays(query)
        offset = max(offset, 0)
        page = cards[offset : offset + _clamp(limit, 1, MAX_PAGE)]
        return t.StaySearchResult(
            origin=t.to_origin(query.origin) if query.origin else None,
            guests=query.guests,
            sort=query.resolved_sort,
            count=len(cards),
            results=[t.to_stay_card(card) for card in page],
        )

    @strawberry.field(description="A published stay's page, with journeys from `origin`. Null if not found.")
    def stay(self, slug: str, origin: str | None = None, guests: int = 2) -> t.StayDetail | None:
        stay = services.published_stay(slug)
        if stay is None:
            return None
        detail = services.stay_detail(stay, _origin(origin), _clamp(guests, 1, stay.max_guests))
        return t.to_stay_detail(detail)

    @strawberry.field(description="Price and footprint of a trip, without booking it.")
    def quote(self, input: t.QuoteInput) -> t.Quote:
        stay = services.published_stay(input.stay)
        if stay is None:
            raise GraphQLError(f"Unknown stay “{input.stay}”.", extensions={"field": "stay"})
        origin = _origin(input.origin)
        if not 1 <= input.guests <= MAX_GUESTS:
            raise GraphQLError(f"Choose between 1 and {MAX_GUESTS} guests.", extensions={"field": "guests"})
        try:
            quote = build_quote(
                stay=stay,
                origin=origin,
                check_in=input.check_in,
                check_out=input.check_out,
                guests=input.guests,
                transport_mode=input.transport_mode,
            )
        except ValidationError as error:
            # DRF keeps one message per field here, sometimes wrapped in a list.
            fields = {
                name: str(messages[0] if isinstance(messages, list) else messages)
                for name, messages in error.detail.items()
            }
            raise GraphQLError(next(iter(fields.values())), extensions={"fields": fields}) from error
        return t.to_quote(quote.as_dict())

    @strawberry.field(description="The emission factors behind every footprint.")
    def methodology(self) -> t.Methodology:
        return t.to_methodology(methodology())

    @strawberry.field(description="Platform-wide numbers for the home page.")
    def impact(self) -> t.Impact:
        return t.build(t.Impact, services.impact())


class Schema(strawberry.Schema):
    def process_errors(self, errors, execution_context=None) -> None:
        # Errors raised on purpose (bad input, query limits) are answers, not
        # server faults: only log the unexpected ones.
        unexpected = [error for error in errors if error.original_error is not None and not isinstance(error.original_error, GraphQLError)]
        super().process_errors(unexpected, execution_context)


schema = Schema(
    query=Query,
    types=[t.StayCard, t.StayDetail],
    config=StrawberryConfig(auto_camel_case=False),
    extensions=[
        QueryDepthLimiter(max_depth=8),
        MaxAliasesLimiter(max_alias_count=15),
        MaxTokensLimiter(max_token_count=2000),
    ],
)
