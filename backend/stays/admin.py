from django.contrib import admin

from .models import Origin, Stay, SustainabilityFeature


@admin.register(Origin)
class OriginAdmin(admin.ModelAdmin):
    list_display = ["name", "country", "latitude", "longitude"]
    prepopulated_fields = {"slug": ["name"]}
    search_fields = ["name"]


@admin.register(SustainabilityFeature)
class SustainabilityFeatureAdmin(admin.ModelAdmin):
    list_display = ["name", "category", "points"]
    list_filter = ["category"]
    prepopulated_fields = {"slug": ["name"]}


@admin.register(Stay)
class StayAdmin(admin.ModelAdmin):
    list_display = ["name", "stay_type", "region", "price_per_night", "eco_score", "is_published"]
    list_filter = ["is_published", "stay_type", "landscape", "region"]
    list_editable = ["is_published"]
    search_fields = ["name", "region", "area", "host_name"]
    prepopulated_fields = {"slug": ["name"]}
    filter_horizontal = ["features"]
    readonly_fields = ["eco_score", "created_at", "updated_at"]
    fieldsets = [
        ("Story", {"fields": ["name", "slug", "stay_type", "landscape", "tagline", "description", "host_name", "host_note"]}),
        ("Location", {"fields": ["region", "area", "latitude", "longitude"]}),
        (
            "Getting there",
            {
                "fields": ["station_name", "station_latitude", "station_longitude", "last_mile_mode", "last_mile_km"],
                "description": "Rail and coach journeys end at this station; the last mile takes guests to the door.",
            },
        ),
        ("Practicalities", {"fields": ["price_per_night", "max_guests", "bedrooms"]}),
        ("Sustainability", {"fields": ["features", "eco_score", "carbon_per_night_kg"]}),
        ("Publishing", {"fields": ["is_published", "created_at", "updated_at"]}),
    ]

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related("features")

    @admin.display(description="Eco score")
    def eco_score(self, obj: Stay) -> int:
        return obj.eco_score
