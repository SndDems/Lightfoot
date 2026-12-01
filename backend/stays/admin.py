from django.contrib import admin
from django.db.models import IntegerField, Sum
from django.db.models.functions import Coalesce, Least
from django.utils.html import format_html

from .models import Origin, Stay, SustainabilityFeature


def format_money(value) -> str:
    """€150 for whole amounts, €99.50 otherwise."""
    return f"€{value:,.2f}".removesuffix(".00")


@admin.register(Origin)
class OriginAdmin(admin.ModelAdmin):
    list_display = ["name", "country", "latitude", "longitude"]
    prepopulated_fields = {"slug": ["name"]}
    search_fields = ["name"]


@admin.register(SustainabilityFeature)
class SustainabilityFeatureAdmin(admin.ModelAdmin):
    list_display = ["name", "category_badge", "points"]
    list_filter = ["category"]
    prepopulated_fields = {"slug": ["name"]}

    @admin.display(description="Category", ordering="category")
    def category_badge(self, obj: SustainabilityFeature) -> str:
        return format_html('<span class="lf-pill lf-pill--good lf-pill--plain">{}</span>', obj.get_category_display())


@admin.register(Stay)
class StayAdmin(admin.ModelAdmin):
    list_display = ["stay", "landscape", "max_guests", "price", "eco_score", "is_published"]
    list_filter = ["is_published", "stay_type", "landscape", "region"]
    list_editable = ["is_published"]
    search_fields = ["name", "region", "area", "host_name"]
    prepopulated_fields = {"slug": ["name"]}
    filter_horizontal = ["features"]
    readonly_fields = ["eco_score", "created_at", "updated_at"]
    fieldsets = [
        (
            "Story",
            {"fields": [("name", "slug"), ("stay_type", "landscape"), "tagline", "description", "host_name", "host_note"]},
        ),
        ("Location", {"fields": [("region", "area"), ("latitude", "longitude")]}),
        (
            "Getting there",
            {
                "fields": [
                    "station_name",
                    ("station_latitude", "station_longitude"),
                    ("last_mile_mode", "last_mile_km"),
                ],
                "description": "Rail and coach journeys end at this station; the last mile takes guests to the door.",
            },
        ),
        ("Practicalities", {"fields": [("price_per_night", "max_guests", "bedrooms")]}),
        ("Sustainability", {"fields": ["features", "eco_score", "carbon_per_night_kg"]}),
        ("Publishing", {"fields": ["is_published", "created_at", "updated_at"]}),
    ]

    def get_queryset(self, request):
        # Same rule as Stay.eco_score, computed in SQL so the list can sort by it.
        return (
            super()
            .get_queryset(request)
            .annotate(
                eco_points=Least(
                    Coalesce(Sum("features__points"), 0, output_field=IntegerField()),
                    100,
                    output_field=IntegerField(),
                )
            )
        )

    @admin.display(description="Stay", ordering="name")
    def stay(self, obj: Stay) -> str:
        return format_html(
            '<span class="lf-cell-title">{}</span><span class="lf-cell-sub">{} · {}</span>',
            obj.name,
            obj.get_stay_type_display(),
            obj.region,
        )

    @admin.display(description="Per night", ordering="price_per_night")
    def price(self, obj: Stay) -> str:
        return format_html('<span class="lf-num">{}</span>', format_money(obj.price_per_night))

    @admin.display(description="Eco score", ordering="eco_points")
    def eco_score(self, obj: Stay) -> str:
        score = getattr(obj, "eco_points", None)
        if score is None:
            score = obj.eco_score
        return format_html(
            '<span class="lf-eco" title="Eco score {} out of 100">'
            '<span class="lf-eco-bar"><span style="width: {}%"></span></span>{}</span>',
            score,
            score,
            score,
        )
