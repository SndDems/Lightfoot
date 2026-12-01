from rest_framework import serializers

from .models import Origin, Stay, SustainabilityFeature


class OriginSerializer(serializers.ModelSerializer):
    class Meta:
        model = Origin
        fields = ["slug", "name", "country", "latitude", "longitude"]


class FeatureSerializer(serializers.ModelSerializer):
    class Meta:
        model = SustainabilityFeature
        fields = ["slug", "name", "category", "description", "points"]


class StayCardSerializer(serializers.ModelSerializer):
    stay_type_label = serializers.CharField(source="get_stay_type_display", read_only=True)
    eco_score = serializers.IntegerField(read_only=True)
    features = FeatureSerializer(many=True, read_only=True)

    class Meta:
        model = Stay
        fields = [
            "slug",
            "name",
            "stay_type",
            "stay_type_label",
            "landscape",
            "tagline",
            "region",
            "area",
            "latitude",
            "longitude",
            "station_name",
            "price_per_night",
            "max_guests",
            "bedrooms",
            "eco_score",
            "features",
        ]


class StayDetailSerializer(StayCardSerializer):
    last_mile_label = serializers.CharField(source="get_last_mile_mode_display", read_only=True)
    last_mile_km = serializers.FloatField(read_only=True)
    carbon_per_night_kg = serializers.FloatField(read_only=True)

    class Meta(StayCardSerializer.Meta):
        fields = StayCardSerializer.Meta.fields + [
            "description",
            "host_name",
            "host_note",
            "station_latitude",
            "station_longitude",
            "last_mile_mode",
            "last_mile_label",
            "last_mile_km",
            "carbon_per_night_kg",
        ]
