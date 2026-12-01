"""
GraphQL types.

Field names stay in snake_case, like the REST API and the Python models, so
the web app, the mobile app and the REST payloads share one vocabulary.
The data comes from the same services as the REST views; the helpers at the
bottom turn their dicts into these types.
"""

from __future__ import annotations

import dataclasses
from datetime import date
from decimal import Decimal

import strawberry


@strawberry.type(description="A city travellers can start their journey from.")
class Origin:
    slug: str
    name: str
    country: str
    latitude: float
    longitude: float


@strawberry.type(description="A sustainability practice a curator has checked at a stay.")
class Feature:
    slug: str
    name: str
    category: str
    description: str
    points: int = strawberry.field(description="Contribution to a stay's eco score (capped at 100).")


@strawberry.type
class Choice:
    value: str
    label: str


@strawberry.type(description="Everything a client needs to build search filters.")
class Catalog:
    origins: list[Origin]
    features: list[Feature]
    stay_types: list[Choice]
    landscapes: list[Choice]


@strawberry.type(description="One stretch of a journey: the main mode, then the last mile to the door.")
class Leg:
    mode: str
    label: str
    km: float
    minutes: int


@strawberry.type(description="One way of getting to a stay. Distances and times are one way.")
class Journey:
    mode: str
    label: str
    summary: str
    ticketed: bool = strawberry.field(description="Whether tickets or the rental are booked with the stay.")
    legs: list[Leg]
    distance_km: float
    duration_minutes: int
    co2e_kg_per_person: float = strawberry.field(description="One way, per traveller.")
    co2e_kg_trip: float = strawberry.field(description="Return trip, whole party.")
    price_trip: Decimal = strawberry.field(description="Return trip, whole party, in euros.")


@strawberry.interface(description="Fields shared by stay cards and stay pages.")
class Stay:
    slug: str
    name: str
    stay_type: str
    stay_type_label: str
    landscape: str
    tagline: str
    region: str
    area: str
    latitude: float
    longitude: float
    station_name: str
    price_per_night: Decimal
    max_guests: int
    bedrooms: int
    eco_score: int
    features: list[Feature]


@strawberry.type(description="A stay in search results, with the journey we recommend.")
class StayCard(Stay):
    journey: Journey | None = strawberry.field(
        description="The lowest-carbon journey worth taking, when the search has an origin."
    )


@strawberry.type
class StaySearchResult:
    origin: Origin | None
    guests: int
    sort: str
    count: int = strawberry.field(description="All matching stays, before limit and offset.")
    results: list[StayCard]


@strawberry.type
class BookedRange:
    check_in: date
    check_out: date


@strawberry.type(description="Everything on a stay's page.")
class StayDetail(Stay):
    description: str
    host_name: str
    host_note: str
    station_latitude: float
    station_longitude: float
    last_mile_mode: str
    last_mile_label: str
    last_mile_km: float
    carbon_per_night_kg: float
    guests: int
    origin: Origin | None
    journeys: list[Journey] = strawberry.field(description="Every option, lowest footprint first.")
    recommended_mode: str | None
    booked: list[BookedRange] = strawberry.field(description="Nights already taken, from today on.")


@strawberry.type(description="CO₂e of a whole trip in kg, against driving to a conventional hotel.")
class Footprint:
    transport_kg: float
    stay_kg: float
    total_kg: float
    baseline_kg: float
    saved_kg: float
    saved_pct: int


@strawberry.type(description="Price and footprint of a stay plus its return journey. Nothing is booked.")
class Quote:
    stay: str
    origin: str
    check_in: date
    check_out: date
    nights: int
    guests: int
    transport_mode: str
    journey: Journey
    journeys: list[Journey]
    stay_price: Decimal
    transport_price: Decimal
    total_price: Decimal
    footprint: Footprint


@strawberry.type
class ModeFactor:
    mode: str
    label: str
    kg_per_km: float
    basis: str
    average_speed_kmh: list[float]
    route_factor: float
    ticketed: bool


@strawberry.type
class LastMileFactor:
    mode: str
    label: str
    kg_per_km: float
    basis: str


@strawberry.type(description="The emission factors and assumptions behind every footprint.")
class Methodology:
    modes: list[ModeFactor]
    last_mile: list[LastMileFactor]
    vehicle_seats: int
    conventional_night_kg: float
    baseline: str


@strawberry.type(description="Platform-wide numbers.")
class Impact:
    stays: int
    trips: int
    co2e_saved_kg: float


@strawberry.input
class StaySearchInput:
    origin: str | None = strawberry.field(default=None, description="Departure city slug, e.g. paris.")
    guests: int = 2
    max_minutes: int | None = strawberry.field(default=None, description="Longest acceptable one-way journey.")
    stay_types: list[str] | None = None
    landscapes: list[str] | None = None
    features: list[str] | None = strawberry.field(default=None, description="Stays must have all of them.")
    check_in: date | None = None
    check_out: date | None = None
    sort: str | None = strawberry.field(default=None, description="time, carbon, price or eco.")


@strawberry.input
class QuoteInput:
    stay: str
    origin: str
    check_in: date
    check_out: date
    guests: int
    transport_mode: str


# ── dict → type ────────────────────────────────────────────────────────────


def build(cls, data: dict, **nested):
    """Instantiate `cls` from the keys of `data` it declares; `nested` overrides converted fields."""
    names = {field.name for field in dataclasses.fields(cls)}
    return cls(**{name: data[name] for name in names if name not in nested}, **nested)


def to_origin(origin) -> Origin:
    """From an Origin model instance."""
    return Origin(
        slug=origin.slug,
        name=origin.name,
        country=origin.country,
        latitude=origin.latitude,
        longitude=origin.longitude,
    )


def to_journey(data: dict) -> Journey:
    return build(Journey, data, legs=[build(Leg, leg) for leg in data["legs"]], price_trip=Decimal(data["price_trip"]))


def _stay_fields(data: dict) -> dict:
    return {
        "price_per_night": Decimal(data["price_per_night"]),
        "features": [build(Feature, feature) for feature in data["features"]],
    }


def to_stay_card(card: dict) -> StayCard:
    journey = to_journey(card["journey"]) if card["journey"] else None
    return build(StayCard, card, journey=journey, **_stay_fields(card))


def to_stay_detail(data: dict) -> StayDetail:
    return build(
        StayDetail,
        data,
        origin=build(Origin, data["origin"]) if data["origin"] else None,
        journeys=[to_journey(journey) for journey in data["journeys"]],
        booked=[build(BookedRange, nights) for nights in data["booked"]],
        **_stay_fields(data),
    )


def to_quote(data: dict) -> Quote:
    return build(
        Quote,
        data,
        check_in=date.fromisoformat(data["check_in"]),
        check_out=date.fromisoformat(data["check_out"]),
        journey=to_journey(data["journey"]),
        journeys=[to_journey(journey) for journey in data["journeys"]],
        stay_price=Decimal(data["stay_price"]),
        transport_price=Decimal(data["transport_price"]),
        total_price=Decimal(data["total_price"]),
        footprint=build(Footprint, data["footprint"]),
    )


def to_catalog(data: dict) -> Catalog:
    return Catalog(
        origins=[build(Origin, origin) for origin in data["origins"]],
        features=[build(Feature, feature) for feature in data["features"]],
        stay_types=[build(Choice, choice) for choice in data["stay_types"]],
        landscapes=[build(Choice, choice) for choice in data["landscapes"]],
    )


def to_methodology(data: dict) -> Methodology:
    return build(
        Methodology,
        data,
        modes=[build(ModeFactor, mode) for mode in data["modes"]],
        last_mile=[build(LastMileFactor, mode) for mode in data["last_mile"]],
    )
