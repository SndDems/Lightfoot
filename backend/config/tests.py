"""The curator admin: its dashboard, its permissions and its custom columns."""

from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.management import call_command
from django.db.models import F, Sum
from django.test import SimpleTestCase, TestCase, override_settings

from bookings.admin import format_stay_dates
from bookings.models import Booking
from stays.admin import format_money
from stays.models import Stay

from .admin_site import format_euros, format_kg

User = get_user_model()


class AdminDashboardTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        # Tests run with DEBUG off: the demo curator is read-only, the traveller has 3 upcoming trips.
        call_command("seed", "--demo-accounts", verbosity=0)
        cls.curator = User.objects.get(username="admin@lightfoot.test")
        cls.traveller = User.objects.get(username="demo@lightfoot.test")
        cls.superuser = User.objects.create_superuser("root@example.com", "root@example.com", "pw-12345-long")

    def dashboard(self, user):
        self.client.force_login(user)
        response = self.client.get("/admin/")
        self.assertEqual(response.status_code, 200)
        return response

    def test_key_numbers_and_upcoming_arrivals(self):
        response = self.dashboard(self.superuser)
        stats = {stat["label"]: stat for stat in response.context["stats"]}
        confirmed = Booking.objects.confirmed()

        self.assertEqual(stats["Published stays"]["value"], 16)
        self.assertEqual(stats["Upcoming trips"]["value"], 3)
        self.assertEqual(stats["Upcoming trips"]["note"], "1 arriving in the next 7 days")
        self.assertEqual(stats["Booked revenue"]["value"], format_euros(sum(b.total_price for b in confirmed)))
        saved = confirmed.aggregate(saved=Sum(F("baseline_co2e_kg") - F("total_co2e_kg")))["saved"]
        self.assertEqual(stats["CO₂e saved"]["value"], format_kg(saved))
        self.assertEqual(
            [booking.stay.slug for booking in response.context["arrivals"]],
            ["maison-de-la-baie", "chalet-du-vercors", "cabane-de-la-vezere"],
        )
        self.assertContains(response, "Upcoming arrivals")

    def test_cancelled_trips_drop_out_of_the_numbers(self):
        booking = Booking.objects.get(stay__slug="chalet-du-vercors")
        booking.status = Booking.Status.CANCELLED
        booking.save()

        response = self.dashboard(self.superuser)
        stats = {stat["label"]: stat for stat in response.context["stats"]}
        self.assertEqual(stats["Upcoming trips"]["value"], 2)
        self.assertEqual(stats["Booked revenue"]["note"], "2 confirmed bookings")
        self.assertNotIn(booking, response.context["arrivals"])

    def test_each_model_shows_its_count(self):
        response = self.dashboard(self.superuser)
        counts = {entry["object_name"]: entry["count"] for app in response.context["app_list"] for entry in app["models"]}
        self.assertEqual(counts["Stay"], 16)
        self.assertEqual(counts["Booking"], 3)
        self.assertEqual(counts["Origin"], 12)

    def test_numbers_follow_the_curators_permissions(self):
        stays_only = User.objects.create_user("stays@example.com", password="pw-12345-long", is_staff=True)
        stays_only.user_permissions.add(Permission.objects.get(codename="view_stay"))

        response = self.dashboard(stays_only)
        self.assertEqual([stat["label"] for stat in response.context["stats"]], ["Published stays"])
        self.assertIsNone(response.context["arrivals"])
        self.assertNotContains(response, "Booked revenue")

    def test_the_demo_curator_can_look_but_not_change(self):
        self.dashboard(self.curator)
        stay = Stay.objects.get(slug="maison-de-la-baie")
        change_url = f"/admin/stays/stay/{stay.pk}/change/"

        response = self.client.get(change_url)
        self.assertEqual(response.status_code, 200)
        self.assertNotContains(response, 'name="_save"')
        self.assertEqual(self.client.post(change_url, {"name": "Renamed"}).status_code, 403)
        self.assertEqual(self.client.post(f"/admin/stays/stay/{stay.pk}/delete/", {"post": "yes"}).status_code, 403)
        self.assertEqual(self.client.get("/admin/stays/stay/add/").status_code, 403)
        stay.refresh_from_db()
        self.assertEqual(stay.name, "Maison de la Baie")

    def test_travellers_are_sent_to_the_admin_login(self):
        self.client.force_login(self.traveller)
        self.assertRedirects(self.client.get("/admin/"), "/admin/login/?next=/admin/")

    @override_settings(FRONTEND_URL="https://lightfoot.example")
    def test_view_site_opens_the_website(self):
        self.assertEqual(self.dashboard(self.superuser).context["site_url"], "https://lightfoot.example")

    def test_change_lists_render_their_custom_columns(self):
        self.client.force_login(self.superuser)
        stays = self.client.get("/admin/stays/stay/")
        self.assertContains(stays, 'class="lf-eco"')
        bookings = self.client.get("/admin/bookings/booking/")
        self.assertContains(bookings, "lf-pill--good")  # confirmed status and low-carbon transport
        self.assertContains(bookings, "kg CO₂e saved")

    def test_stays_can_be_sorted_by_eco_score(self):
        self.client.force_login(self.superuser)
        response = self.client.get("/admin/stays/stay/", {"o": "-5"})  # column 5: eco score
        scores = [stay.eco_points for stay in response.context["cl"].result_list]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertEqual(scores, sorted((stay.eco_score for stay in Stay.objects.all()), reverse=True))


class AdminFormattingTests(SimpleTestCase):
    def test_stay_dates_are_as_short_as_they_can_be(self):
        self.assertEqual(format_stay_dates(date(2026, 12, 4), date(2026, 12, 6)), "4–6 Dec 2026")
        self.assertEqual(format_stay_dates(date(2026, 11, 28), date(2026, 12, 2)), "28 Nov – 2 Dec 2026")
        self.assertEqual(format_stay_dates(date(2026, 12, 28), date(2027, 1, 2)), "28 Dec 2026 – 2 Jan 2027")

    def test_money_and_carbon(self):
        self.assertEqual(format_money(Decimal("150.00")), "€150")
        self.assertEqual(format_money(Decimal("1299.50")), "€1,299.50")
        self.assertEqual(format_euros(None), "€0")
        self.assertEqual(format_kg(46.4), "46 kg")
        self.assertEqual(format_kg(Decimal("1523")), "1.5 t")
