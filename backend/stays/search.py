"""
Stay search, shared by the REST and GraphQL APIs.

The database does the filtering it can (published, party size, stay type,
landscape, must-have features, free dates). Journeys are then planned in
Python for the stays that remain, because travel time and carbon depend on
where the traveller starts.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from bookings.models import Booking

from .journeys import Journey, plan_journeys, recommend
from .models import Origin, Stay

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


@dataclass(frozen=True)
class StayHit:
    stay: Stay
    journey: Journey | None  # the recommended journey, when the search has an origin


_SORT_KEYS = {
    "time": lambda hit: hit.journey.duration_minutes if hit.journey else 0,
    "carbon": lambda hit: hit.journey.co2e_kg_per_person if hit.journey else 0,
    "price": lambda hit: hit.stay.price_per_night,
    "eco": lambda hit: -hit.stay.eco_score,
}


def search_stays(search: StaySearch) -> list[StayHit]:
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

    hits = []
    for stay in stays:
        journey = None
        if search.origin:
            journey = recommend(plan_journeys(search.origin, stay, search.guests))
            if journey is None or (search.max_minutes and journey.duration_minutes > search.max_minutes):
                continue
        hits.append(StayHit(stay, journey))

    hits.sort(key=_SORT_KEYS[search.resolved_sort])
    return hits
