from django.contrib import admin
from django.utils.html import format_html

from stays.admin import format_money

from .models import Booking


def format_stay_dates(check_in, check_out) -> str:
    """4–6 Dec 2026, 28 Dec – 2 Jan 2027, …"""
    if (check_in.year, check_in.month) == (check_out.year, check_out.month):
        return f"{check_in.day}–{check_out.day} {check_out:%b %Y}"
    if check_in.year == check_out.year:
        return f"{check_in.day} {check_in:%b} – {check_out.day} {check_out:%b %Y}"
    return f"{check_in.day} {check_in:%b %Y} – {check_out.day} {check_out:%b %Y}"


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ["booking", "stay_and_traveller", "dates", "transport", "status_badge", "total"]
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
    fieldsets = [
        (
            "Trip",
            {
                "fields": [
                    "reference",
                    "status",
                    ("user", "origin"),
                    "stay",
                    ("check_in", "check_out"),
                    ("guests", "transport_mode"),
                ]
            },
        ),
        ("Journey", {"fields": ["journey_summary", "journey_minutes"]}),
        ("Price", {"fields": [("stay_price", "transport_price", "total_price")]}),
        (
            "Footprint",
            {
                "fields": [("transport_co2e_kg", "stay_co2e_kg"), ("total_co2e_kg", "baseline_co2e_kg")],
                "description": "Kilograms of CO₂e, as quoted when the booking was made. "
                "The baseline is driving your own petrol car to a conventional hotel.",
            },
        ),
        ("History", {"fields": ["created_at", "cancelled_at"]}),
    ]

    @admin.display(description="Reference", ordering="reference")
    def booking(self, obj: Booking) -> str:
        return format_html('<span class="lf-ref">{}</span>', obj.reference)

    @admin.display(description="Stay · traveller", ordering="stay__name")
    def stay_and_traveller(self, obj: Booking) -> str:
        return format_html(
            '<span class="lf-cell-title">{}</span><span class="lf-cell-sub">{}</span>',
            obj.stay.name,
            obj.user.email or obj.user.get_username(),
        )

    @admin.display(description="Dates", ordering="check_in")
    def dates(self, obj: Booking) -> str:
        return format_html(
            '<span class="lf-num">{}</span><span class="lf-cell-sub">{} night{} · {} guest{}</span>',
            format_stay_dates(obj.check_in, obj.check_out),
            obj.nights,
            "" if obj.nights == 1 else "s",
            obj.guests,
            "" if obj.guests == 1 else "s",
        )

    @admin.display(description="Transport", ordering="transport_mode")
    def transport(self, obj: Booking) -> str:
        tone = "warn" if obj.transport_mode == "car" else "good"
        return format_html('<span class="lf-pill lf-pill--{}">{}</span>', tone, obj.get_transport_mode_display())

    @admin.display(description="Status", ordering="status")
    def status_badge(self, obj: Booking) -> str:
        tone = "good" if obj.status == Booking.Status.CONFIRMED else "bad"
        return format_html('<span class="lf-pill lf-pill--{}">{}</span>', tone, obj.get_status_display())

    @admin.display(description="Total", ordering="total_price")
    def total(self, obj: Booking) -> str:
        return format_html(
            '<span class="lf-num lf-cell-title">{}</span><span class="lf-cell-sub lf-saved">{} kg CO₂e saved</span>',
            format_money(obj.total_price),
            f"{obj.saved_co2e_kg:,.0f}",
        )
