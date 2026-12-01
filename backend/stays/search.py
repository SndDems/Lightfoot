"""
Stay search, shared by the REST and GraphQL APIs.

The database does the filtering it can (published, party size, stay type,
landscape, must-have features, free dates). Journeys are then planned in
Python for the stays that remain, because travel time and carbon depend on
where the traveller starts.

Results are plain dicts ("cards"), in the same shape as StayCardSerializer.
Building them by hand skips DRF's per-field machinery, which dominated the
search's profile; a test keeps the two in step.

Results are cached for a few minutes. Instead of tracking which cached
searches a change affects, cache keys include version tokens that signals
(stays/signals.py) replace on every change: the catalogue version covers
stays, cities and features; the availability version covers bookings and
only appears in keys for searches with dates. Old entries are never read
again and simply expire.
"""

from __future__ import annotations

import hashlib
import uuid
from dataclasses import dataclass
from datetime import date

from django.core.cache import cache

from bookings.models import Booking

from .journeys import plan_journeys, recommend
from .models import Origin, Stay, SustainabilityFeature

SORTS = ("time", "carbon", "price", "eco")
CACHE_SECONDS = 10 * 60
CATALOGUE_VERSION = "stay-search:catalogue"
AVAILABILITY_VERSION = "stay-search:availability"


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

    @property
    def has_dates(self) -> bool:
        return bool(self.check_in and self.check_out and self.check_out > self.check_in)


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
    key = _cache_key(search)
    cards = cache.get(key)
    if cards is None:
        cards = _run_search(search)
        cache.set(key, cards, CACHE_SECONDS)
    return cards


def invalidate_catalogue(**_signal_kwargs) -> None:
    cache.set(CATALOGUE_VERSION, uuid.uuid4().hex, None)


def invalidate_availability(**_signal_kwargs) -> None:
    cache.set(AVAILABILITY_VERSION, uuid.uuid4().hex, None)


def _version(name: str) -> str:
    return cache.get_or_set(name, lambda: uuid.uuid4().hex, None)


def _cache_key(search: StaySearch) -> str:
    parts = [
        _version(CATALOGUE_VERSION),
        _version(AVAILABILITY_VERSION) if search.has_dates else "",
        search.origin.slug if search.origin else "",
        search.guests,
        search.max_minutes,
        sorted(search.stay_types),
        sorted(search.landscapes),
        sorted(search.features),
        search.check_in if search.has_dates else None,
        search.check_out if search.has_dates else None,
        search.resolved_sort,
    ]
    return "stay-search:" + hashlib.sha256(repr(parts).encode()).hexdigest()


def _run_search(search: StaySearch) -> list[dict]:
    stays = Stay.objects.published().filter(max_guests__gte=search.guests).prefetch_related("features")
    if search.stay_types:
        stays = stays.filter(stay_type__in=search.stay_types)
    if search.landscapes:
        stays = stays.filter(landscape__in=search.landscapes)
    for feature in search.features:
        stays = stays.filter(features__slug=feature)
    if search.has_dates:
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
