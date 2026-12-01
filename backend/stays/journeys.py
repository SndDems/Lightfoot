"""
Journey planning and carbon estimates.

Every trip is modelled as: home city → (main mode) → stay, where rail and
coach journeys go to the stay's nearest station and finish with a "last mile"
leg (walk, lent bikes, host pickup or local bus).

The emission factors below are rounded averages in kg CO₂e, chosen to be in
line with public European datasets (e.g. ADEME Base Carbone, EEA). They are
meant for comparing options, not for certified carbon accounting, and live in
one place so they can be reviewed or replaced.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .models import Origin, Stay

EARTH_RADIUS_KM = 6371.0
VEHICLE_SEATS = 5
# Estimated footprint of one night in a conventional hotel room (kg CO₂e).
CONVENTIONAL_NIGHT_KG = 20.0
# Bike journeys longer than this are offered, but never recommended by default.
MAX_RECOMMENDED_BIKE_MINUTES = 150
# Distance at which a mode reaches its long-distance average speed.
LONG_TRIP_KM = 500


@dataclass(frozen=True)
class ModeSpec:
    key: str
    label: str
    kg_per_km: float  # per passenger-km, or per vehicle-km when per_vehicle
    per_vehicle: bool  # vehicle emissions are shared by the party
    speed_kmh: float  # average speed on short trips
    long_speed_kmh: float  # average speed from LONG_TRIP_KM (high-speed rail, motorways)
    fixed_minutes: int  # boarding, connections, parking…
    eur_per_km: float  # per passenger, or per vehicle when per_vehicle
    route_factor: float  # real route length vs. straight-line distance
    min_km: float = 0.0
    max_km: float | None = None
    ticketed: bool = True  # tickets/rental are included in the booking
    via_station: bool = False  # ends at the stay's station, then the last mile


MODES: dict[str, ModeSpec] = {
    "train": ModeSpec(
        "train", "Train", kg_per_km=0.012, per_vehicle=False, speed_kmh=90, long_speed_kmh=170,
        fixed_minutes=30, eur_per_km=0.11, route_factor=1.2, min_km=20, via_station=True,
    ),
    "coach": ModeSpec(
        "coach", "Coach", kg_per_km=0.030, per_vehicle=False, speed_kmh=65, long_speed_kmh=80,
        fixed_minutes=25, eur_per_km=0.06, route_factor=1.25, min_km=20, via_station=True,
    ),
    "ev": ModeSpec(
        "ev", "Electric car share", kg_per_km=0.060, per_vehicle=True, speed_kmh=70, long_speed_kmh=95,
        fixed_minutes=15, eur_per_km=0.12, route_factor=1.3, min_km=5,
    ),
    "bike": ModeSpec(
        "bike", "Bike", kg_per_km=0.0, per_vehicle=False, speed_kmh=16, long_speed_kmh=16,
        fixed_minutes=20, eur_per_km=0.0, route_factor=1.3, max_km=75,
    ),
    "car": ModeSpec(
        "car", "Your own petrol car", kg_per_km=0.190, per_vehicle=True, speed_kmh=70, long_speed_kmh=100,
        fixed_minutes=10, eur_per_km=0.0, route_factor=1.3, ticketed=False,
    ),
}
BASELINE_MODE = "car"


@dataclass(frozen=True)
class LastMileSpec:
    label: str
    kg_per_km: float
    per_vehicle: bool
    speed_kmh: float
    fixed_minutes: int
    eur_per_person: float  # one way


LAST_MILE: dict[str, LastMileSpec] = {
    "walk": LastMileSpec("Walk", 0.0, False, 4.5, 0, 0.0),
    "bike": LastMileSpec("Cycle on bikes lent by the host", 0.0, False, 14, 5, 0.0),
    # The host drives out and back, so the per-km factor covers both directions.
    "pickup": LastMileSpec("Host pickup by electric car", 0.12, True, 45, 10, 0.0),
    "bus": LastMileSpec("Local bus", 0.08, False, 30, 15, 2.0),
}


@dataclass
class Leg:
    mode: str
    label: str
    km: float
    minutes: int


@dataclass
class Journey:
    mode: str
    label: str
    summary: str
    ticketed: bool
    legs: list[Leg] = field(default_factory=list)
    distance_km: float = 0.0  # one way
    duration_minutes: int = 0  # one way
    co2e_kg_per_person: float = 0.0  # one way
    co2e_kg_trip: float = 0.0  # return trip, whole party
    price_trip: Decimal = Decimal("0.00")  # return trip, whole party

    def as_dict(self) -> dict:
        return {
            "mode": self.mode,
            "label": self.label,
            "summary": self.summary,
            "ticketed": self.ticketed,
            "legs": [leg.__dict__ for leg in self.legs],
            "distance_km": self.distance_km,
            "duration_minutes": self.duration_minutes,
            "co2e_kg_per_person": self.co2e_kg_per_person,
            "co2e_kg_trip": self.co2e_kg_trip,
            "price_trip": str(self.price_trip),
        }


@dataclass
class Footprint:
    transport_kg: float
    stay_kg: float
    total_kg: float
    baseline_kg: float
    saved_kg: float
    saved_pct: int

    def as_dict(self) -> dict:
        return dict(self.__dict__)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(a))


def _mode_speed(spec: ModeSpec, km: float) -> float:
    progress = min(1.0, km / LONG_TRIP_KM)
    return spec.speed_kmh + (spec.long_speed_kmh - spec.speed_kmh) * progress


def _minutes(km: float, speed_kmh: float, fixed: int) -> int:
    return round(km / speed_kmh * 60 + fixed)


def _party_kg(kg_per_km: float, per_vehicle: bool, km: float, guests: int) -> float:
    if per_vehicle:
        return kg_per_km * km * math.ceil(guests / VEHICLE_SEATS)
    return kg_per_km * km * guests


def _money(value: float) -> Decimal:
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def plan_journeys(origin: Origin, stay: Stay, guests: int = 1) -> list[Journey]:
    """All sensible ways to reach `stay` from `origin`, lowest footprint first."""
    guests = max(1, guests)
    direct_km = haversine_km(origin.latitude, origin.longitude, stay.latitude, stay.longitude)
    station_km = haversine_km(
        origin.latitude, origin.longitude, stay.station_latitude, stay.station_longitude
    )
    last_mile = LAST_MILE[stay.last_mile_mode]
    last_mile_km = float(stay.last_mile_km)

    journeys: list[Journey] = []
    for spec in MODES.values():
        main_km = (station_km if spec.via_station else direct_km) * spec.route_factor
        if main_km < spec.min_km or (spec.max_km is not None and main_km > spec.max_km):
            continue

        main_leg_label = f"{spec.label} to {stay.station_name}" if spec.via_station else spec.label
        legs = [Leg(spec.key, main_leg_label, round(main_km), _minutes(main_km, _mode_speed(spec, main_km), spec.fixed_minutes))]
        party_kg = _party_kg(spec.kg_per_km, spec.per_vehicle, main_km, guests)

        if spec.per_vehicle:
            price_one_way = spec.eur_per_km * main_km * math.ceil(guests / VEHICLE_SEATS)
        else:
            price_one_way = spec.eur_per_km * main_km * guests

        if spec.via_station and last_mile_km > 0:
            legs.append(
                Leg(
                    stay.last_mile_mode,
                    last_mile.label,
                    last_mile_km,
                    _minutes(last_mile_km, last_mile.speed_kmh, last_mile.fixed_minutes),
                )
            )
            party_kg += _party_kg(last_mile.kg_per_km, last_mile.per_vehicle, last_mile_km, guests)
            price_one_way += last_mile.eur_per_person * guests

        if spec.via_station:
            summary = f"{spec.label} to {stay.station_name}, then {last_mile.label.lower()}"
            if last_mile_km > 0:
                summary += f" ({last_mile_km:g} km)"
        elif spec.key == "bike":
            summary = "Cycle all the way, on a route we map for you"
        elif spec.key == "ev":
            summary = "Pick up an electric car-share near home and drive"
        else:
            summary = "Drive yourself (not booked through us)"

        distance = sum(leg.km for leg in legs)
        journeys.append(
            Journey(
                mode=spec.key,
                label=spec.label,
                summary=summary,
                ticketed=spec.ticketed,
                legs=legs,
                distance_km=round(distance),
                duration_minutes=sum(leg.minutes for leg in legs),
                co2e_kg_per_person=round(party_kg / guests, 1),
                co2e_kg_trip=round(party_kg * 2, 1),
                price_trip=_money(price_one_way * 2) if spec.ticketed else Decimal("0.00"),
            )
        )

    journeys.sort(key=lambda j: (j.co2e_kg_trip, j.duration_minutes))
    return journeys


def recommend(journeys: list[Journey]) -> Journey | None:
    """The lowest-carbon journey we can book that is still a reasonable trip."""
    candidates = [
        j
        for j in journeys
        if j.ticketed
        and not (j.mode == "bike" and j.duration_minutes > MAX_RECOMMENDED_BIKE_MINUTES)
    ]
    if not candidates:
        return min(journeys, key=lambda j: j.duration_minutes, default=None)
    return min(candidates, key=lambda j: (j.co2e_kg_trip, j.duration_minutes))


def baseline_journey(journeys: list[Journey]) -> Journey | None:
    return next((j for j in journeys if j.mode == BASELINE_MODE), None)


def trip_footprint(journey: Journey, baseline: Journey | None, stay: Stay, nights: int) -> Footprint:
    stay_kg = float(stay.carbon_per_night_kg) * nights
    total = journey.co2e_kg_trip + stay_kg
    baseline_kg = (baseline.co2e_kg_trip if baseline else journey.co2e_kg_trip) + CONVENTIONAL_NIGHT_KG * nights
    saved = max(0.0, baseline_kg - total)
    return Footprint(
        transport_kg=round(journey.co2e_kg_trip, 1),
        stay_kg=round(stay_kg, 1),
        total_kg=round(total, 1),
        baseline_kg=round(baseline_kg, 1),
        saved_kg=round(saved, 1),
        saved_pct=round(saved / baseline_kg * 100) if baseline_kg else 0,
    )


def methodology() -> dict:
    """Public description of the assumptions, served on the methodology page."""
    return {
        "modes": [
            {
                "mode": spec.key,
                "label": spec.label,
                "kg_per_km": spec.kg_per_km,
                "basis": "per vehicle-km, shared by your party" if spec.per_vehicle else "per passenger-km",
                "average_speed_kmh": [spec.speed_kmh, spec.long_speed_kmh],
                "route_factor": spec.route_factor,
                "ticketed": spec.ticketed,
            }
            for spec in MODES.values()
        ],
        "last_mile": [
            {
                "mode": key,
                "label": spec.label,
                "kg_per_km": spec.kg_per_km,
                "basis": "per vehicle-km, shared by your party" if spec.per_vehicle else "per passenger-km",
            }
            for key, spec in LAST_MILE.items()
        ],
        "vehicle_seats": VEHICLE_SEATS,
        "conventional_night_kg": CONVENTIONAL_NIGHT_KG,
        "baseline": "Driving your own petrol car there and back, and staying in a conventional hotel.",
    }
