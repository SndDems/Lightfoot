from rest_framework import serializers

from stays.journeys import MODES
from stays.models import Origin, Stay

from .models import Booking
from .services import build_quote


class QuoteRequestSerializer(serializers.Serializer):
    stay = serializers.SlugRelatedField(slug_field="slug", queryset=Stay.objects.published())
    origin = serializers.SlugRelatedField(slug_field="slug", queryset=Origin.objects.all())
    check_in = serializers.DateField()
    check_out = serializers.DateField()
    guests = serializers.IntegerField(min_value=1, max_value=12)
    transport_mode = serializers.ChoiceField(choices=list(MODES))

    def validate(self, attrs):
        attrs["quote"] = build_quote(**attrs)
        return attrs


class BookingSerializer(serializers.ModelSerializer):
    stay = serializers.SerializerMethodField()
    origin = serializers.SerializerMethodField()
    transport_label = serializers.CharField(source="get_transport_mode_display")
    nights = serializers.IntegerField()
    transport_co2e_kg = serializers.FloatField()
    stay_co2e_kg = serializers.FloatField()
    total_co2e_kg = serializers.FloatField()
    baseline_co2e_kg = serializers.FloatField()
    saved_co2e_kg = serializers.FloatField()
    can_cancel = serializers.BooleanField()

    class Meta:
        model = Booking
        fields = [
            "reference",
            "status",
            "stay",
            "origin",
            "check_in",
            "check_out",
            "nights",
            "guests",
            "transport_mode",
            "transport_label",
            "journey_summary",
            "journey_minutes",
            "stay_price",
            "transport_price",
            "total_price",
            "transport_co2e_kg",
            "stay_co2e_kg",
            "total_co2e_kg",
            "baseline_co2e_kg",
            "saved_co2e_kg",
            "can_cancel",
            "created_at",
        ]
        read_only_fields = fields

    def get_stay(self, booking: Booking) -> dict:
        stay = booking.stay
        return {
            "slug": stay.slug,
            "name": stay.name,
            "stay_type": stay.stay_type,
            "landscape": stay.landscape,
            "region": stay.region,
            "area": stay.area,
        }

    def get_origin(self, booking: Booking) -> dict:
        return {"slug": booking.origin.slug, "name": booking.origin.name}
