from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Booking

User = get_user_model()


class BookingApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)
        cls.user = User.objects.create_user(username="ana@example.com", email="ana@example.com", password="pw-12345-long")
        cls.other = User.objects.create_user(username="bo@example.com", email="bo@example.com", password="pw-12345-long")

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.today = timezone.localdate()

    def payload(self, **overrides):
        data = {
            "stay": "maison-de-la-baie",
            "origin": "paris",
            "check_in": (self.today + timedelta(days=10)).isoformat(),
            "check_out": (self.today + timedelta(days=12)).isoformat(),
            "guests": 2,
            "transport_mode": "train",
        }
        data.update(overrides)
        return data

    def book(self, user=None, **overrides):
        self.client.force_authenticate(user or self.user)
        return self.client.post("/api/bookings", self.payload(**overrides), format="json")

    def test_quote_is_public_and_priced(self):
        response = self.client.post("/api/quote", self.payload(), format="json")
        self.assertEqual(response.status_code, 200, response.content)
        quote = response.json()
        self.assertEqual(quote["nights"], 2)
        self.assertEqual(quote["stay_price"], "250.00")
        self.assertEqual(
            float(quote["total_price"]), float(quote["stay_price"]) + float(quote["transport_price"])
        )
        self.assertGreater(quote["footprint"]["saved_kg"], 0)
        self.assertEqual(quote["journey"]["mode"], "train")

    def test_quote_validates_dates_guests_and_mode(self):
        past = self.client.post("/api/quote", self.payload(check_in=(self.today - timedelta(days=1)).isoformat()), format="json")
        self.assertIn("check_in", past.json())
        backwards = self.client.post("/api/quote", self.payload(check_out=self.payload()["check_in"]), format="json")
        self.assertIn("check_out", backwards.json())
        crowd = self.client.post("/api/quote", self.payload(guests=6), format="json")
        self.assertIn("guests", crowd.json())
        bike = self.client.post("/api/quote", self.payload(transport_mode="bike"), format="json")
        self.assertIn("transport_mode", bike.json())

    def test_booking_requires_login(self):
        response = self.client.post("/api/bookings", self.payload(), format="json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(Booking.objects.count(), 0)

    def test_create_booking_snapshots_quote(self):
        response = self.book()
        self.assertEqual(response.status_code, 201, response.content)
        data = response.json()
        self.assertTrue(data["reference"].startswith("LF-"))
        booking = Booking.objects.get(reference=data["reference"])
        self.assertEqual(booking.user, self.user)
        self.assertEqual(booking.total_price, booking.stay_price + booking.transport_price)
        self.assertGreater(booking.baseline_co2e_kg, booking.total_co2e_kg)
        self.assertTrue(data["can_cancel"])

    def test_overlapping_dates_are_rejected(self):
        self.assertEqual(self.book().status_code, 201)
        clash = self.book(
            user=self.other,
            check_in=(self.today + timedelta(days=11)).isoformat(),
            check_out=(self.today + timedelta(days=14)).isoformat(),
        )
        self.assertEqual(clash.status_code, 400)
        self.assertIn("check_in", clash.json())
        # Back-to-back stays are fine: check-out day is the next check-in day.
        adjacent = self.book(
            user=self.other,
            check_in=(self.today + timedelta(days=12)).isoformat(),
            check_out=(self.today + timedelta(days=13)).isoformat(),
        )
        self.assertEqual(adjacent.status_code, 201, adjacent.content)

    def test_cancelled_bookings_free_the_dates(self):
        reference = self.book().json()["reference"]
        cancel = self.client.post(f"/api/bookings/{reference}/cancel")
        self.assertEqual(cancel.status_code, 200)
        self.assertEqual(cancel.json()["status"], "cancelled")
        self.assertEqual(self.book(user=self.other).status_code, 201)

    def test_users_only_see_and_cancel_their_own_bookings(self):
        reference = self.book().json()["reference"]
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get("/api/bookings").json()["results"], [])
        self.assertEqual(self.client.post(f"/api/bookings/{reference}/cancel").status_code, 404)

    def test_booking_list_summary(self):
        self.book()
        data = self.client.get("/api/bookings").json()
        self.assertEqual(data["summary"]["trips"], 1)
        self.assertGreater(data["summary"]["co2e_saved_kg"], 0)
        self.assertEqual(data["results"][0]["stay"]["slug"], "maison-de-la-baie")

    def test_booked_dates_show_on_stay_and_hide_it_from_search(self):
        self.book()
        detail = self.client.get("/api/stays/maison-de-la-baie").json()
        self.assertEqual(len(detail["booked"]), 1)
        search = self.client.get(
            "/api/stays",
            {"check_in": self.payload()["check_in"], "check_out": self.payload()["check_out"]},
        ).json()
        self.assertNotIn("maison-de-la-baie", [s["slug"] for s in search["results"]])
