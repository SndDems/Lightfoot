from django.contrib import admin

from .models import Booking


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ["reference", "stay", "user", "check_in", "check_out", "guests", "transport_mode", "status", "total_price"]
    list_filter = ["status", "transport_mode", "stay__region"]
    search_fields = ["reference", "user__email", "stay__name"]
    date_hierarchy = "check_in"
    list_select_related = ["stay", "user"]
    readonly_fields = [
        "reference",
        "stay_price",
        "transport_price",
        "total_price",
        "transport_co2e_kg",
        "stay_co2e_kg",
        "total_co2e_kg",
        "baseline_co2e_kg",
        "journey_summary",
        "journey_minutes",
        "created_at",
        "cancelled_at",
    ]
