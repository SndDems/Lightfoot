"""Lightfoot's admin site: Django's admin with a dashboard on the index page."""

from datetime import timedelta

from django.conf import settings
from django.contrib import admin
from django.db.models import F, Sum
from django.urls import reverse
from django.utils import timezone


def format_euros(value) -> str:
    return f"€{value or 0:,.0f}"


def format_kg(value) -> str:
    value = float(value or 0)
    if value >= 1000:
        return f"{value / 1000:,.1f} t"
    return f"{value:,.0f} kg"


class LightfootAdminSite(admin.AdminSite):
    site_header = "Lightfoot curation"
    site_title = "Lightfoot admin"
    index_title = "Stays, travellers and bookings"

    @property
    def site_url(self):
        # The public site is the Next.js frontend, not Django's root URL.
        return settings.FRONTEND_URL

    def index(self, request, extra_context=None):
        context = {
            "app_list": self._app_list_with_counts(request),
            "stats": self._stats(request),
            "arrivals": self._upcoming_arrivals(request),
            "today": timezone.localdate(),
            **(extra_context or {}),
        }
        return super().index(request, extra_context=context)

    def _app_list_with_counts(self, request):
        app_list = self.get_app_list(request)
        for app in app_list:
            for entry in app["models"]:
                model_admin = self._registry.get(entry["model"])
                entry["count"] = model_admin.get_queryset(request).count() if model_admin else None
        return app_list

    def _stats(self, request):
        # Imported here: the admin site is built before the apps' models load.
        from bookings.models import Booking
        from stays.models import Stay

        user = request.user
        stats = []
        today = timezone.localdate()

        if user.has_perm("stays.view_stay"):
            published = Stay.objects.published().count()
            drafts = Stay.objects.filter(is_published=False).count()
            stats.append(
                {
                    "label": "Published stays",
                    "value": published,
                    "note": f"{drafts} in draft" if drafts else "No drafts waiting",
                    "url": reverse(f"{self.name}:stays_stay_changelist") + "?is_published__exact=1",
                    "icon": "home",
                }
            )

        if user.has_perm("bookings.view_booking"):
            bookings_url = reverse(f"{self.name}:bookings_booking_changelist")
            confirmed = Booking.objects.confirmed()
            confirmed_count = confirmed.count()
            upcoming = confirmed.filter(check_in__gte=today)
            this_week = upcoming.filter(check_in__lt=today + timedelta(days=7)).count()
            totals = confirmed.aggregate(
                revenue=Sum("total_price"),
                saved=Sum(F("baseline_co2e_kg") - F("total_co2e_kg")),
            )
            stats += [
                {
                    "label": "Upcoming trips",
                    "value": upcoming.count(),
                    "note": f"{this_week} arriving in the next 7 days",
                    "url": f"{bookings_url}?status__exact=confirmed&check_in__gte={today:%Y-%m-%d}",
                    "icon": "calendar",
                },
                {
                    "label": "Booked revenue",
                    "value": format_euros(totals["revenue"]),
                    "note": f"{confirmed_count} confirmed booking{'' if confirmed_count == 1 else 's'}",
                    "url": f"{bookings_url}?status__exact=confirmed",
                    "icon": "wallet",
                },
                {
                    "label": "CO₂e saved",
                    "value": format_kg(totals["saved"]),
                    "note": "vs. driving to a conventional hotel",
                    "url": None,
                    "icon": "leaf",
                    "highlight": True,
                },
            ]
        return stats

    def _upcoming_arrivals(self, request):
        from bookings.models import Booking

        if not request.user.has_perm("bookings.view_booking"):
            return None
        return list(
            Booking.objects.confirmed()
            .filter(check_in__gte=timezone.localdate())
            .select_related("stay", "user")
            .order_by("check_in")[:5]
        )
