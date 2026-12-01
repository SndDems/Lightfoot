from django.core.management import call_command
from django.test import TestCase

from .journeys import CONVENTIONAL_NIGHT_KG, baseline_journey, haversine_km, plan_journeys, recommend, trip_footprint
from .models import Origin, Stay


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
