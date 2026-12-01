from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from bookings.services import build_quote

from .journeys import CONVENTIONAL_NIGHT_KG, baseline_journey, haversine_km, plan_journeys, recommend, trip_footprint
from .models import Origin, Stay, SustainabilityFeature
from .search import StaySearch, search_stays, stay_card
from .serializers import StayCardSerializer


class JourneyModelTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)
        cls.paris = Origin.objects.get(slug="paris")
        cls.lyon = Origin.objects.get(slug="lyon")

    def test_haversine_paris_lyon(self):
        km = haversine_km(self.paris.latitude, self.paris.longitude, self.lyon.latitude, self.lyon.longitude)
        self.assertAlmostEqual(km, 392, delta=5)

    def test_train_beats_car_on_carbon(self):
        stay = Stay.objects.get(slug="ferme-du-petit-ballon")
        journeys = {j.mode: j for j in plan_journeys(self.paris, stay, guests=2)}
        self.assertLess(journeys["train"].co2e_kg_trip, journeys["car"].co2e_kg_trip / 5)
        self.assertEqual(journeys["car"].price_trip, 0)  # own car is never sold
        self.assertFalse(journeys["car"].ticketed)

    def test_rail_journeys_include_last_mile(self):
        stay = Stay.objects.get(slug="roulottes-du-morvan")
        train = next(j for j in plan_journeys(self.paris, stay, 2) if j.mode == "train")
        self.assertEqual([leg.mode for leg in train.legs], ["train", "pickup"])
        self.assertIn("Avallon", train.summary)

    def test_bike_only_offered_for_short_trips(self):
        near = Stay.objects.get(slug="cabane-des-grands-chenes")
        far = Stay.objects.get(slug="bergerie-etxea")
        self.assertIn("bike", [j.mode for j in plan_journeys(self.paris, near, 1)])
        self.assertNotIn("bike", [j.mode for j in plan_journeys(self.paris, far, 1)])

    def test_long_bike_rides_are_not_recommended(self):
        stay = Stay.objects.get(slug="cabane-des-grands-chenes")
        best = recommend(plan_journeys(self.paris, stay, 2))
        self.assertEqual(best.mode, "train")

    def test_car_emissions_are_shared_by_the_party(self):
        stay = Stay.objects.get(slug="maison-de-la-baie")
        solo = next(j for j in plan_journeys(self.paris, stay, 1) if j.mode == "car")
        four = next(j for j in plan_journeys(self.paris, stay, 4) if j.mode == "car")
        self.assertEqual(solo.co2e_kg_trip, four.co2e_kg_trip)
        self.assertAlmostEqual(four.co2e_kg_per_person, solo.co2e_kg_per_person / 4, places=0)

    def test_footprint_against_baseline(self):
        stay = Stay.objects.get(slug="maison-de-la-baie")
        journeys = plan_journeys(self.paris, stay, 2)
        train = next(j for j in journeys if j.mode == "train")
        fp = trip_footprint(train, baseline_journey(journeys), stay, nights=2)
        self.assertAlmostEqual(fp.stay_kg, float(stay.carbon_per_night_kg) * 2)
        self.assertAlmostEqual(fp.baseline_kg, baseline_journey(journeys).co2e_kg_trip + CONVENTIONAL_NIGHT_KG * 2, places=1)
        self.assertGreater(fp.saved_pct, 50)


class StayApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_catalog(self):
        data = self.client.get("/api/catalog").json()
        self.assertEqual(len(data["origins"]), Origin.objects.count())
        self.assertTrue(data["features"])
        self.assertIn({"value": "treehouse", "label": "Treehouse"}, data["stay_types"])

    def test_list_with_origin_sorted_by_travel_time(self):
        data = self.client.get("/api/stays", {"from": "paris"}).json()
        self.assertEqual(data["count"], Stay.objects.published().count())
        times = [s["journey"]["duration_minutes"] for s in data["results"]]
        self.assertEqual(times, sorted(times))
        self.assertEqual(data["results"][0]["slug"], "cabane-des-grands-chenes")

    def test_max_minutes_filter(self):
        data = self.client.get("/api/stays", {"from": "paris", "max_minutes": 180}).json()
        self.assertTrue(data["results"])
        self.assertTrue(all(s["journey"]["duration_minutes"] <= 180 for s in data["results"]))
        self.assertLess(data["count"], Stay.objects.count())

    def test_feature_filter_requires_all_features(self):
        data = self.client.get("/api/stays", {"features": "organic-farm,renewable-power"}).json()
        for stay in data["results"]:
            slugs = {f["slug"] for f in stay["features"]}
            self.assertTrue({"organic-farm", "renewable-power"} <= slugs)
        self.assertTrue(data["results"])

    def test_guests_filter(self):
        data = self.client.get("/api/stays", {"guests": 6}).json()
        self.assertTrue(all(s["max_guests"] >= 6 for s in data["results"]))

    def test_unknown_origin_is_rejected(self):
        response = self.client.get("/api/stays", {"from": "atlantis"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("from", response.json())

    def test_unpublished_stays_are_hidden(self):
        Stay.objects.filter(slug="peniche-sereine").update(is_published=False)
        slugs = [s["slug"] for s in self.client.get("/api/stays").json()["results"]]
        self.assertNotIn("peniche-sereine", slugs)
        self.assertEqual(self.client.get("/api/stays/peniche-sereine").status_code, 404)

    def test_detail_includes_journeys(self):
        data = self.client.get("/api/stays/moulin-de-la-cisse", {"from": "nantes", "guests": 3}).json()
        self.assertEqual(data["origin"]["slug"], "nantes")
        self.assertEqual(data["guests"], 3)
        self.assertIn("train", [j["mode"] for j in data["journeys"]])
        self.assertEqual(data["recommended_mode"], "train")
        self.assertEqual(data["booked"], [])

    def test_search_cards_match_the_card_serializer(self):
        # search.stay_card() is a hand-written, faster StayCardSerializer: keep them identical.
        for stay in Stay.objects.prefetch_related("features"):
            self.assertEqual(stay_card(stay), StayCardSerializer(stay).data)

    def test_methodology_and_impact(self):
        self.assertIn("modes", self.client.get("/api/methodology").json())
        impact = self.client.get("/api/impact").json()
        self.assertEqual(impact["stays"], Stay.objects.count())
        self.assertEqual(impact["trips"], 0)


class SearchCacheTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)
        cls.paris = Origin.objects.get(slug="paris")
        cls.user = get_user_model().objects.create_user(username="ana@example.com", password="pw-12345-long")

    def setUp(self):
        cache.clear()

    def slugs(self, **search) -> list[str]:
        return [card["slug"] for card in search_stays(StaySearch(origin=self.paris, **search))]

    def test_repeated_search_is_served_from_cache(self):
        first = search_stays(StaySearch(origin=self.paris, features=("local-food", "car-free")))
        with self.assertNumQueries(0):
            again = search_stays(StaySearch(origin=self.paris, features=("car-free", "local-food")))
        self.assertEqual(first, again)

    def test_editing_a_stay_refreshes_cached_searches(self):
        self.assertIn("peniche-sereine", self.slugs())
        stay = Stay.objects.get(slug="peniche-sereine")
        stay.is_published = False
        stay.save()
        self.assertNotIn("peniche-sereine", self.slugs())

    def test_editing_features_refreshes_cached_searches(self):
        stay = Stay.objects.get(slug="peniche-sereine")
        self.assertNotIn("peniche-sereine", self.slugs(features=("organic-farm",)))
        stay.features.add(SustainabilityFeature.objects.get(slug="organic-farm"))
        self.assertIn("peniche-sereine", self.slugs(features=("organic-farm",)))

    def test_a_booking_refreshes_dated_searches_only(self):
        check_in = timezone.localdate() + timedelta(days=10)
        dates = {"check_in": check_in, "check_out": check_in + timedelta(days=2)}
        self.assertIn("maison-de-la-baie", self.slugs(**dates))
        self.slugs()  # an undated search, now cached

        stay = Stay.objects.get(slug="maison-de-la-baie")
        quote = build_quote(stay=stay, origin=self.paris, guests=2, transport_mode="train", **dates)
        quote.to_booking(self.user).save()

        self.assertNotIn("maison-de-la-baie", self.slugs(**dates))
        with self.assertNumQueries(0):
            self.assertIn("maison-de-la-baie", self.slugs())


class DemoSeedTests(TestCase):
    def test_public_demo_gets_sample_trips_and_a_read_only_curator(self):
        call_command("seed", "--demo-accounts", verbosity=0)  # tests run with DEBUG off
        User = get_user_model()
        traveller = User.objects.get(username="demo@lightfoot.test")
        curator = User.objects.get(username="admin@lightfoot.test")

        self.assertEqual(traveller.bookings.count(), 3)
        self.assertTrue(curator.is_staff)
        self.assertFalse(curator.is_superuser)
        self.assertTrue(curator.has_perm("stays.view_stay"))
        self.assertFalse(curator.has_perm("stays.change_stay"))
        self.assertFalse(curator.has_perm("bookings.delete_booking"))

        call_command("seed", "--demo-accounts", verbosity=0)  # idempotent
        self.assertEqual(traveller.bookings.count(), 3)

    def test_without_the_flag_production_gets_no_accounts(self):
        call_command("seed", verbosity=0)
        self.assertFalse(get_user_model().objects.exists())
