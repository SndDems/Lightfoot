"""
Time the stay search on a large, generated catalogue.

    python manage.py benchmark_search                 # 2,000 extra stays, 30 runs per scenario
    python manage.py benchmark_search --stays 5000 --runs 50

It never touches your development database: it builds a throwaway database
(a temporary SQLite file by default), loads the demo content, adds generated
stays and bookings, then calls GET /api/stays through Django's test client.
That is the same path a real request takes: URL routing, the view, the
search, serialisation and JSON rendering. Network time is not included.

For each scenario it prints the median and 95th-percentile time over the
timed runs (after two warm-up requests), both with the search cache cleared
before each request ("cold") and with the result cached, plus the number of
SQL queries.
"""

import platform
import random
import statistics
import tempfile
import time
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

import django
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.core.signals import request_finished, request_started
from django.db import close_old_connections, connection
from django.test import Client
from django.test.utils import CaptureQueriesContext, setup_test_environment, teardown_test_environment
from django.utils import timezone

from bookings.models import Booking
from stays.journeys import MODES
from stays.models import Origin, Stay, SustainabilityFeature

# Mainland France, where the generated stays are scattered.
LAT_RANGE = (42.6, 50.9)
LNG_RANGE = (-4.4, 7.9)


def scenarios(today):
    weekend = today + timedelta(days=(4 - today.weekday()) % 7 + 7)  # a Friday 1-2 weeks out
    return [
        ("From Paris, quickest first", {"from": "paris"}),
        ("From Lyon, under 3 h, lowest carbon", {"from": "lyon", "max_minutes": 180, "sort": "carbon"}),
        ("From Paris, 4 guests, 2 must-have features", {"from": "paris", "guests": 4, "features": "renewable-power,local-food"}),
        ("From Bordeaux, free on a given weekend", {"from": "bordeaux", "check_in": weekend.isoformat(), "check_out": (weekend + timedelta(days=2)).isoformat()}),
    ]


class Command(BaseCommand):
    help = "Benchmark GET /api/stays on a generated catalogue, in a throwaway database."

    def add_arguments(self, parser):
        parser.add_argument("--stays", type=int, default=2000, help="Generated stays to add to the demo ones.")
        parser.add_argument("--runs", type=int, default=30, help="Timed requests per scenario.")
        parser.add_argument("--seed", type=int, default=42, help="Random seed for the generated catalogue.")

    def handle(self, *args, **options):
        db = settings.DATABASES["default"]
        tmpdir = tempfile.TemporaryDirectory()
        if db["ENGINE"].endswith("sqlite3"):
            # A file rather than SQLite's default in-memory test database, to stay closer to a real deployment.
            db.setdefault("TEST", {})["NAME"] = str(Path(tmpdir.name) / "benchmark.sqlite3")

        setup_test_environment(debug=False)
        # Keep one connection open across requests, as Django's TestCase does
        # (and as CONN_MAX_AGE does in production).
        request_started.disconnect(close_old_connections)
        request_finished.disconnect(close_old_connections)
        old_name = connection.creation.create_test_db(verbosity=0, autoclobber=True)
        try:
            self._build_catalogue(options["stays"], random.Random(options["seed"]))
            self._run(options["runs"])
        finally:
            connection.creation.destroy_test_db(old_name, verbosity=0)
            request_started.connect(close_old_connections)
            request_finished.connect(close_old_connections)
            teardown_test_environment()
            tmpdir.cleanup()

    # ── data ────────────────────────────────────────────────────────────────

    def _build_catalogue(self, count: int, rng: random.Random) -> None:
        call_command("seed", verbosity=0)
        features = list(SustainabilityFeature.objects.all())
        stays = []
        for i in range(count):
            lat, lng = rng.uniform(*LAT_RANGE), rng.uniform(*LNG_RANGE)
            stays.append(
                Stay(
                    name=f"Generated stay {i}",
                    slug=f"bench-{i}",
                    stay_type=rng.choice(Stay.StayType.values),
                    landscape=rng.choice(Stay.Landscape.values),
                    tagline="A generated stay for benchmarking.",
                    description="Generated for the search benchmark.",
                    host_name="Benchmark host",
                    region="Benchmark",
                    area=f"Area {i % 97}",
                    latitude=lat,
                    longitude=lng,
                    station_name=f"Station {i}",
                    station_latitude=lat + rng.uniform(-0.12, 0.12),
                    station_longitude=lng + rng.uniform(-0.12, 0.12),
                    last_mile_mode=rng.choice(Stay.LastMile.values),
                    last_mile_km=Decimal(f"{rng.uniform(0, 12):.1f}"),
                    price_per_night=Decimal(rng.randrange(55, 280)),
                    max_guests=rng.randint(2, 8),
                    bedrooms=rng.randint(1, 4),
                    carbon_per_night_kg=Decimal(f"{rng.uniform(2, 12):.1f}"),
                    is_published=rng.random() < 0.95,
                )
            )
        Stay.objects.bulk_create(stays, batch_size=500)

        Through = Stay.features.through
        generated = Stay.objects.filter(slug__startswith="bench-").values_list("id", flat=True)
        links = [
            Through(stay_id=stay_id, sustainabilityfeature_id=feature.id)
            for stay_id in generated
            for feature in rng.sample(features, rng.randint(2, 6))
        ]
        Through.objects.bulk_create(links, batch_size=1000)

        user = get_user_model().objects.create_user(username="bench@lightfoot.test", password=None)
        origins = list(Origin.objects.all())
        today = timezone.localdate()
        bookings = []
        for stay_id in rng.sample(list(generated), len(generated) // 3):
            check_in = today + timedelta(days=rng.randint(1, 90))
            nights = rng.randint(2, 5)
            bookings.append(
                Booking(
                    user=user,
                    stay_id=stay_id,
                    origin=rng.choice(origins),
                    check_in=check_in,
                    check_out=check_in + timedelta(days=nights),
                    guests=2,
                    transport_mode=rng.choice(list(MODES)),
                    stay_price=Decimal("100.00") * nights,
                    transport_price=Decimal("80.00"),
                    total_price=Decimal("80.00") + Decimal("100.00") * nights,
                    transport_co2e_kg=Decimal("10.0"),
                    stay_co2e_kg=Decimal("12.0"),
                    total_co2e_kg=Decimal("22.0"),
                    baseline_co2e_kg=Decimal("150.0"),
                    journey_summary="Generated booking",
                    journey_minutes=180,
                )
            )
        Booking.objects.bulk_create(bookings, batch_size=500)

    # ── timing ──────────────────────────────────────────────────────────────

    def _run(self, runs: int) -> None:
        client = Client(HTTP_ACCEPT="application/json")
        published = Stay.objects.published().count()
        self.stdout.write(
            f"{published:,} published stays, {Booking.objects.count():,} bookings, "
            f"{connection.vendor}, Python {platform.python_version()}, Django {django.get_version()}\n"
        )
        self.stdout.write(
            "| Scenario | Results | Cold median | Cold p95 | Cached median | Cached p95 | SQL queries (cold / cached) |"
        )
        self.stdout.write("| --- | ---: | ---: | ---: | ---: | ---: | ---: |")
        for label, params in scenarios(timezone.localdate()):
            for _ in range(2):
                client.get("/api/stays", params)

            cache.clear()
            cold_queries, response = self._count_queries(client, params)
            cached_queries, _ = self._count_queries(client, params)
            assert response.status_code == 200, response.content[:300]

            cold = self._time(client, params, runs, clear_cache=True)
            cached = self._time(client, params, runs, clear_cache=False)
            self.stdout.write(
                f"| {label} | {response.json()['count']:,} "
                f"| {statistics.median(cold):.1f} ms | {self._p95(cold):.1f} ms "
                f"| {statistics.median(cached):.1f} ms | {self._p95(cached):.1f} ms "
                f"| {cold_queries} / {cached_queries} |"
            )

    @staticmethod
    def _count_queries(client, params):
        with CaptureQueriesContext(connection) as queries:
            response = client.get("/api/stays", params)
        return len(queries), response  # read now: later requests clear the query log

    @staticmethod
    def _time(client, params, runs: int, clear_cache: bool) -> list[float]:
        timings = []
        for _ in range(runs):
            if clear_cache:
                cache.clear()  # not timed
            start = time.perf_counter()
            client.get("/api/stays", params)
            timings.append((time.perf_counter() - start) * 1000)
        return sorted(timings)

    @staticmethod
    def _p95(sorted_timings: list[float]) -> float:
        return sorted_timings[min(len(sorted_timings) - 1, round(0.95 * (len(sorted_timings) - 1)))]
