from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Origin(models.Model):
    """A city travellers can start their journey from ("home")."""

    name = models.CharField(max_length=80)
    slug = models.SlugField(unique=True)
    country = models.CharField(max_length=80)
    latitude = models.FloatField()
    longitude = models.FloatField()

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class SustainabilityFeature(models.Model):
    class Category(models.TextChoices):
        ENERGY = "energy", "Energy"
        WATER = "water", "Water"
        FOOD = "food", "Food"
        WASTE = "waste", "Waste"
        BUILDING = "building", "Building"
        NATURE = "nature", "Nature"
        COMMUNITY = "community", "Community"
        MOBILITY = "mobility", "Mobility"

    name = models.CharField(max_length=80)
    slug = models.SlugField(unique=True)
    category = models.CharField(max_length=20, choices=Category.choices)
    description = models.CharField(max_length=240)
    points = models.PositiveSmallIntegerField(
        default=10,
        validators=[MaxValueValidator(30)],
        help_text="Contribution to a stay's eco score (scores are capped at 100).",
    )

    class Meta:
        ordering = ["category", "name"]

    def __str__(self) -> str:
        return self.name


class StayQuerySet(models.QuerySet):
    def published(self):
        return self.filter(is_published=True)


class Stay(models.Model):
    class StayType(models.TextChoices):
        CABIN = "cabin", "Cabin"
        TREEHOUSE = "treehouse", "Treehouse"
        FARMSTAY = "farmstay", "Farm stay"
        GUESTHOUSE = "guesthouse", "Guesthouse"
        YURT = "yurt", "Yurt"
        HOUSEBOAT = "houseboat", "Houseboat"
        CHALET = "chalet", "Chalet"
        CARAVAN = "caravan", "Caravan"
        COTTAGE = "cottage", "Cottage"
        MILL = "mill", "Water mill"

    class Landscape(models.TextChoices):
        MOUNTAINS = "mountains", "Mountains"
        COAST = "coast", "Coast"
        FOREST = "forest", "Forest"
        COUNTRYSIDE = "countryside", "Countryside"
        RIVER = "river", "River & canal"

    class LastMile(models.TextChoices):
        WALK = "walk", "Walk"
        BIKE = "bike", "Bikes lent by the host"
        PICKUP = "pickup", "Host pickup (electric car)"
        BUS = "bus", "Local bus"

    # Identity & story
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    stay_type = models.CharField(max_length=20, choices=StayType.choices)
    landscape = models.CharField(max_length=20, choices=Landscape.choices)
    tagline = models.CharField(max_length=160)
    description = models.TextField()
    host_name = models.CharField(max_length=80)
    host_note = models.TextField(blank=True, help_text="A short note from the host, in their words.")

    # Location
    region = models.CharField(max_length=80)
    area = models.CharField(max_length=120, help_text="Nearby town, park or landmark.")
    latitude = models.FloatField()
    longitude = models.FloatField()

    # Getting there: nearest station plus the "last mile" to the door
    station_name = models.CharField(max_length=120)
    station_latitude = models.FloatField()
    station_longitude = models.FloatField()
    last_mile_mode = models.CharField(max_length=10, choices=LastMile.choices)
    last_mile_km = models.DecimalField(
        max_digits=5, decimal_places=1, validators=[MinValueValidator(0)]
    )

    # Practicalities
    price_per_night = models.DecimalField(max_digits=8, decimal_places=2)
    max_guests = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    bedrooms = models.PositiveSmallIntegerField(default=1)

    # Footprint of one night at the stay (energy, laundry, food waste…), whole party.
    carbon_per_night_kg = models.DecimalField(
        "CO₂e per night (kg)", max_digits=5, decimal_places=1, validators=[MinValueValidator(0)]
    )
    features = models.ManyToManyField(SustainabilityFeature, related_name="stays", blank=True)

    is_published = models.BooleanField(
        default=False, help_text="Only published stays are visible to travellers."
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = StayQuerySet.as_manager()

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name

    @property
    def eco_score(self) -> int:
        """0–100 score derived from the curated sustainability features."""
        return min(100, sum(feature.points for feature in self.features.all()))
