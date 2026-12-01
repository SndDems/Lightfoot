"""
Load demo content: departure cities, sustainability features and a curated
set of fictional stays. Safe to run repeatedly (it updates in place).

    python manage.py seed                   # content, plus demo accounts when DEBUG is on
    python manage.py seed --demo-accounts   # for a public demo: accounts and sample trips

With DEBUG off, the demo curator can view the whole admin but change nothing,
so a public demo can share its credentials.
"""

from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from stays.models import Origin, Stay, SustainabilityFeature

ORIGINS = [
    # slug, name, country, lat, lng
    ("paris", "Paris", "France", 48.8566, 2.3522),
    ("lyon", "Lyon", "France", 45.7640, 4.8357),
    ("marseille", "Marseille", "France", 43.2965, 5.3698),
    ("bordeaux", "Bordeaux", "France", 44.8378, -0.5792),
    ("lille", "Lille", "France", 50.6292, 3.0573),
    ("nantes", "Nantes", "France", 47.2184, -1.5536),
    ("toulouse", "Toulouse", "France", 43.6047, 1.4442),
    ("strasbourg", "Strasbourg", "France", 48.5734, 7.7521),
    ("rennes", "Rennes", "France", 48.1173, -1.6778),
    ("montpellier", "Montpellier", "France", 43.6108, 3.8767),
    ("brussels", "Brussels", "Belgium", 50.8467, 4.3525),
    ("geneva", "Geneva", "Switzerland", 46.2044, 6.1432),
]

FEATURES = [
    # slug, name, category, points, description
    ("renewable-power", "Renewable power", "energy", 15,
     "Solar panels, micro-hydro or a certified green electricity contract."),
    ("low-carbon-heating", "Low-carbon heating", "energy", 10,
     "A heat pump or sustainably sourced wood instead of oil or gas."),
    ("rainwater", "Rainwater harvesting", "water", 8,
     "Rainwater collected for the garden, laundry or toilets."),
    ("compost-toilets", "Compost toilets", "water", 8,
     "Dry toilets that save water and return nutrients to the soil."),
    ("local-food", "Local & seasonal food", "food", 12,
     "Breakfasts and hampers sourced from producers a few kilometres away."),
    ("organic-farm", "Working organic farm", "food", 10,
     "Stay on a farm that grows or raises food organically."),
    ("low-waste", "Low-waste stay", "waste", 10,
     "No single-use plastics, refillable amenities and composting."),
    ("natural-build", "Natural or restored building", "building", 12,
     "Built from timber, straw or stone, or a sensitively restored old building."),
    ("biodiversity", "Biodiversity care", "nature", 10,
     "Hedgerows, wild meadows or rewilding projects on the land."),
    ("local-host", "Independent local host", "community", 8,
     "Owned and run by people who live here, not by an investor."),
    ("car-free", "Car-free welcome", "mobility", 12,
     "Station pickups, bikes to borrow and walks straight from the door."),
]

STAYS = [
    {
        "slug": "la-grange-du-perche", "name": "La Grange du Perche",
        "stay_type": "farmstay", "landscape": "countryside",
        "tagline": "A restored timber barn on a family cider farm.",
        "description": "Oak beams, lime-washed walls and a wood stove in a 19th-century barn that Claire and Mathieu rebuilt with local craftspeople. Wake up to the orchard, help with the apple harvest in autumn, and follow footpaths through the bocage to villages with Saturday markets.",
        "host_name": "Claire & Mathieu",
        "host_note": "We'll meet you at Nogent-le-Rotrou station in the farm's electric van. Bring walking boots and an appetite for cider.",
        "region": "Normandy", "area": "Perche Regional Park", "latitude": 48.37, "longitude": 0.75,
        "station_name": "Nogent-le-Rotrou", "station_latitude": 48.3214, "station_longitude": 0.8210,
        "last_mile_mode": "pickup", "last_mile_km": "9",
        "price_per_night": "110", "max_guests": 4, "bedrooms": 2, "carbon_per_night_kg": "6.5",
        "features": ["renewable-power", "local-food", "organic-farm", "natural-build", "biodiversity", "car-free"],
    },
    {
        "slug": "cabane-des-grands-chenes", "name": "Cabane des Grands Chênes",
        "stay_type": "treehouse", "landscape": "forest",
        "tagline": "Sleep eight metres up among ancient oaks, an hour from Paris.",
        "description": "A larch treehouse with a rope bridge, a skylight above the bed and a deck facing the sandstone boulders of the forest. Breakfast arrives in a basket hoisted up on a pulley. Climbers, walkers and anyone who needs a quiet night will love it.",
        "host_name": "Léa",
        "host_note": "Bikes are waiting at Fontainebleau-Avon station: it's a gentle 25-minute ride along forest tracks.",
        "region": "Île-de-France", "area": "Fontainebleau Forest", "latitude": 48.39, "longitude": 2.66,
        "station_name": "Fontainebleau-Avon", "station_latitude": 48.4163, "station_longitude": 2.7272,
        "last_mile_mode": "bike", "last_mile_km": "6",
        "price_per_night": "145", "max_guests": 2, "bedrooms": 1, "carbon_per_night_kg": "3.8",
        "features": ["natural-build", "compost-toilets", "renewable-power", "biodiversity", "car-free"],
    },
    {
        "slug": "maison-de-la-baie", "name": "Maison de la Baie",
        "stay_type": "guesthouse", "landscape": "coast",
        "tagline": "Salt marshes, seals and slow breakfasts by the bay.",
        "description": "A brick fisherman's house turned five-room guesthouse on the edge of the Baie de Somme. Watch seals on the sandbanks at low tide, cycle the dyke paths, and come back to salt-marsh lamb and vegetables from the neighbours' market gardens.",
        "host_name": "Jean-Pierre",
        "host_note": "The bay's little steam train runs in summer; the rest of the year, our bikes do the job.",
        "region": "Hauts-de-France", "area": "Baie de Somme", "latitude": 50.21, "longitude": 1.63,
        "station_name": "Noyelles-sur-Mer", "station_latitude": 50.1806, "station_longitude": 1.7133,
        "last_mile_mode": "bike", "last_mile_km": "7",
        "price_per_night": "125", "max_guests": 5, "bedrooms": 3, "carbon_per_night_kg": "7.2",
        "features": ["low-carbon-heating", "local-food", "low-waste", "biodiversity", "local-host"],
    },
    {
        "slug": "roulottes-du-morvan", "name": "Les Roulottes du Morvan",
        "stay_type": "caravan", "landscape": "forest",
        "tagline": "Hand-built wooden caravans beside a lake in the Morvan.",
        "description": "Three painted caravans sit in a clearing above Lac des Settons, each with a double bed, a tiny wood stove and a porch for long evenings. Swim, paddle or walk the GR13 through beech woods, then cook on the shared fire with produce from the farm shop.",
        "host_name": "Antoine",
        "host_note": "I pick everyone up from Avallon station on Fridays and Sundays. Just tell me your train.",
        "region": "Burgundy", "area": "Morvan Regional Park", "latitude": 47.33, "longitude": 4.03,
        "station_name": "Avallon", "station_latitude": 47.4905, "station_longitude": 3.9078,
        "last_mile_mode": "pickup", "last_mile_km": "22",
        "price_per_night": "85", "max_guests": 3, "bedrooms": 1, "carbon_per_night_kg": "4.1",
        "features": ["natural-build", "compost-toilets", "rainwater", "local-food", "car-free"],
    },
    {
        "slug": "yourtes-des-volcans", "name": "Les Yourtes des Volcans",
        "stay_type": "yurt", "landscape": "mountains",
        "tagline": "Felt yurts on a meadow facing the dormant volcanoes.",
        "description": "Four Mongolian-style yurts, solar-lit and warmed by wood stoves, on a high meadow with the Puy de Dôme on the horizon. Hike the crater rims, swim in a volcanic lake and fall asleep under some of the darkest skies in central France.",
        "host_name": "Sophie & Karim",
        "host_note": "A regional bus runs from Clermont-Ferrand station to the village, and we're a short walk from the stop.",
        "region": "Auvergne", "area": "Chaîne des Puys", "latitude": 45.80, "longitude": 2.93,
        "station_name": "Clermont-Ferrand", "station_latitude": 45.7787, "station_longitude": 3.1003,
        "last_mile_mode": "bus", "last_mile_km": "16",
        "price_per_night": "90", "max_guests": 4, "bedrooms": 1, "carbon_per_night_kg": "3.5",
        "features": ["renewable-power", "compost-toilets", "rainwater", "biodiversity", "low-waste"],
    },
    {
        "slug": "mas-des-cevennes", "name": "Le Mas des Cévennes",
        "stay_type": "cottage", "landscape": "mountains",
        "tagline": "A 17th-century stone farmhouse among chestnut terraces.",
        "description": "Thick schist walls keep this old silk-farm cool in summer and warm in winter. The family grows chestnuts, honey and goat's cheese on the terraces, and the river below has deep green pools for swimming. Paths lead straight onto the Stevenson trail.",
        "host_name": "Famille Rouvière",
        "host_note": "We're 40 minutes from Alès. We'll collect you, and drop off a hamper on the way.",
        "region": "Occitanie", "area": "Cévennes National Park", "latitude": 44.18, "longitude": 3.78,
        "station_name": "Alès", "station_latitude": 44.1281, "station_longitude": 4.0832,
        "last_mile_mode": "pickup", "last_mile_km": "26",
        "price_per_night": "120", "max_guests": 6, "bedrooms": 3, "carbon_per_night_kg": "6.0",
        "features": ["natural-build", "renewable-power", "local-food", "organic-farm", "local-host"],
    },
    {
        "slug": "chalet-du-vercors", "name": "Chalet du Vercors",
        "stay_type": "chalet", "landscape": "mountains",
        "tagline": "A larch-wood chalet with snowshoes and a wood-fired sauna.",
        "description": "Built by a local carpenter from Vercors larch and insulated with wood fibre, the chalet sits at the edge of a cross-country ski area. In winter there are snowshoes in the hall; in summer the plateau is all wildflowers, limestone cliffs and ibex.",
        "host_name": "Hélène",
        "host_note": "The regional coach from Grenoble station stops at the end of the lane. Skis can stay with us between visits.",
        "region": "Auvergne-Rhône-Alpes", "area": "Vercors Plateau", "latitude": 45.07, "longitude": 5.55,
        "station_name": "Grenoble", "station_latitude": 45.1915, "station_longitude": 5.7145,
        "last_mile_mode": "bus", "last_mile_km": "32",
        "price_per_night": "140", "max_guests": 6, "bedrooms": 3, "carbon_per_night_kg": "7.8",
        "features": ["low-carbon-heating", "natural-build", "local-food", "car-free", "biodiversity"],
    },
    {
        "slug": "refuge-du-haut-jura", "name": "Refuge du Haut-Jura",
        "stay_type": "cabin", "landscape": "forest",
        "tagline": "A skier's cabin reached on foot from the station.",
        "description": "A snug spruce cabin at the edge of the Risoux forest, three kilometres' walk from Morez station on the scenic 'Ligne des Hirondelles'. Cross-country ski from the door in winter; in summer, pick bilberries and swim in the Lac des Rousses.",
        "host_name": "Thomas",
        "host_note": "The path from the station is way-marked, and I'll send your luggage up if you'd rather walk light.",
        "region": "Bourgogne-Franche-Comté", "area": "Haut-Jura Regional Park", "latitude": 46.49, "longitude": 6.00,
        "station_name": "Morez", "station_latitude": 46.5208, "station_longitude": 6.0265,
        "last_mile_mode": "walk", "last_mile_km": "3",
        "price_per_night": "95", "max_guests": 4, "bedrooms": 2, "carbon_per_night_kg": "4.4",
        "features": ["natural-build", "low-carbon-heating", "rainwater", "biodiversity", "car-free"],
    },
    {
        "slug": "ferme-du-petit-ballon", "name": "Ferme du Petit Ballon",
        "stay_type": "farmstay", "landscape": "mountains",
        "tagline": "Mountain cheese, cowbells and views over the Munster valley.",
        "description": "A high-pasture farm in the Vosges where the Muller family make Munster cheese from their Vosgienne cows. Rooms sit above the dairy, dinners are served in the farm-inn, and hiking trails run along the ridges to the Petit Ballon summit.",
        "host_name": "Famille Muller",
        "host_note": "Our electric van does the station run from Munster twice a day. Tell us your train and we'll be there.",
        "region": "Alsace", "area": "Vosges Mountains", "latitude": 48.00, "longitude": 7.13,
        "station_name": "Munster", "station_latitude": 48.0414, "station_longitude": 7.1337,
        "last_mile_mode": "pickup", "last_mile_km": "6",
        "price_per_night": "105", "max_guests": 4, "bedrooms": 2, "carbon_per_night_kg": "6.8",
        "features": ["organic-farm", "local-food", "renewable-power", "local-host", "low-waste"],
    },
    {
        "slug": "peniche-sereine", "name": "Péniche Sereine",
        "stay_type": "houseboat", "landscape": "river",
        "tagline": "A converted barge moored under plane trees on the Canal du Midi.",
        "description": "A 1930s Freycinet barge with a wheelhouse kitchen, two cabins and a sun deck, moored a short walk from Castelnaudary's old port. Cycle the towpath towards Carcassonne, eat cassoulet in town, and watch the boats work through the locks.",
        "host_name": "Marion",
        "host_note": "The station is a 15-minute walk along the canal. Follow the plane trees.",
        "region": "Occitanie", "area": "Canal du Midi", "latitude": 43.31, "longitude": 1.95,
        "station_name": "Castelnaudary", "station_latitude": 43.3164, "station_longitude": 1.9527,
        "last_mile_mode": "walk", "last_mile_km": "1.2",
        "price_per_night": "130", "max_guests": 4, "bedrooms": 2, "carbon_per_night_kg": "5.2",
        "features": ["renewable-power", "compost-toilets", "low-waste", "local-food", "car-free"],
    },
    {
        "slug": "bergerie-etxea", "name": "Bergerie Etxea",
        "stay_type": "cottage", "landscape": "mountains",
        "tagline": "A shepherd's stone barn above Saint-Jean-Pied-de-Port.",
        "description": "A former sheep barn turned into a two-bedroom cottage, with thick stone walls, a chestnut-beamed living room and views across the Basque foothills. The family still makes ardi gasna sheep's cheese, and pilgrims pass on the Camino just below.",
        "host_name": "Maite",
        "host_note": "The little train from Bayonne ends at Saint-Jean. I'll be waiting on the platform.",
        "region": "Basque Country", "area": "Saint-Jean-Pied-de-Port", "latitude": 43.13, "longitude": -1.22,
        "station_name": "Saint-Jean-Pied-de-Port", "station_latitude": 43.1636, "station_longitude": -1.2372,
        "last_mile_mode": "pickup", "last_mile_km": "5",
        "price_per_night": "115", "max_guests": 4, "bedrooms": 2, "carbon_per_night_kg": "5.0",
        "features": ["natural-build", "organic-farm", "local-food", "local-host", "biodiversity"],
    },
    {
        "slug": "cabanes-du-golfe", "name": "Cabanes du Golfe",
        "stay_type": "cabin", "landscape": "coast",
        "tagline": "Timber cabins on stilts above the oyster beds.",
        "description": "Two cedar cabins on stilts at the water's edge of the Gulf of Morbihan, with tide tables on the wall and binoculars by the window. Kayak to the islands at high tide, walk the coastal path at low tide, and buy oysters straight from the farm next door.",
        "host_name": "Erwan",
        "host_note": "Bikes and panniers wait for you at Vannes station. The cycle path follows the shore almost all the way.",
        "region": "Brittany", "area": "Gulf of Morbihan", "latitude": 47.60, "longitude": -2.83,
        "station_name": "Vannes", "station_latitude": 47.6656, "station_longitude": -2.7522,
        "last_mile_mode": "bike", "last_mile_km": "11",
        "price_per_night": "115", "max_guests": 2, "bedrooms": 1, "carbon_per_night_kg": "3.9",
        "features": ["natural-build", "renewable-power", "compost-toilets", "biodiversity", "car-free"],
    },
    {
        "slug": "moulin-de-la-cisse", "name": "Moulin de la Cisse",
        "stay_type": "mill", "landscape": "river",
        "tagline": "A working water mill that still makes its own electricity.",
        "description": "This 18th-century mill on a tributary of the Loire was restored with a new turbine that powers the house and feeds the village grid. Cycle the Loire à Vélo route between châteaux, picnic on the islands, and taste wines from vineyards you can walk to.",
        "host_name": "Bertrand & Aïcha",
        "host_note": "It's a flat 8 km ride from Amboise station. We'll leave bikes there under your name.",
        "region": "Loire Valley", "area": "Amboise", "latitude": 47.48, "longitude": 1.05,
        "station_name": "Amboise", "station_latitude": 47.4176, "station_longitude": 0.9853,
        "last_mile_mode": "bike", "last_mile_km": "8",
        "price_per_night": "135", "max_guests": 6, "bedrooms": 3, "carbon_per_night_kg": "5.5",
        "features": ["renewable-power", "local-food", "natural-build", "biodiversity", "car-free"],
    },
    {
        "slug": "cabane-de-la-vezere", "name": "Cabane de la Vézère",
        "stay_type": "treehouse", "landscape": "forest",
        "tagline": "A treehouse over the Vézère river, near prehistoric caves.",
        "description": "Perched in an old walnut tree above a bend in the river, this cabin has a hammock net, a wood-fired hot tub on the bank and canoes to borrow. The painted caves and rock shelters of the valley are a short walk or paddle away.",
        "host_name": "Nathalie",
        "host_note": "Walk 2 km along the river path from Les Eyzies station. We'll carry your bags down.",
        "region": "Dordogne", "area": "Vézère Valley", "latitude": 44.95, "longitude": 1.03,
        "station_name": "Les Eyzies", "station_latitude": 44.9375, "station_longitude": 1.0122,
        "last_mile_mode": "walk", "last_mile_km": "2",
        "price_per_night": "120", "max_guests": 2, "bedrooms": 1, "carbon_per_night_kg": "3.6",
        "features": ["natural-build", "compost-toilets", "rainwater", "biodiversity", "car-free"],
    },
    {
        "slug": "bastide-des-lavandes", "name": "Bastide des Lavandes",
        "stay_type": "guesthouse", "landscape": "countryside",
        "tagline": "Lavender fields, an olive grove and a natural swimming pond.",
        "description": "A honey-stone farmhouse in the Luberon with five guest rooms, an organic olive grove and a reed-filtered swimming pond instead of a chlorinated pool. Market days, hilltop villages and the ochre cliffs of Roussillon are all close by.",
        "host_name": "Isabelle",
        "host_note": "The regional bus from Cavaillon station stops at the village fountain, two minutes from our gate.",
        "region": "Provence", "area": "Luberon", "latitude": 43.84, "longitude": 5.23,
        "station_name": "Cavaillon", "station_latitude": 43.8370, "station_longitude": 5.0386,
        "last_mile_mode": "bus", "last_mile_km": "17",
        "price_per_night": "150", "max_guests": 5, "bedrooms": 3, "carbon_per_night_kg": "7.5",
        "features": ["renewable-power", "rainwater", "organic-farm", "local-food", "low-waste"],
    },
    {
        "slug": "gite-de-la-semoy", "name": "Gîte de la Semoy",
        "stay_type": "cottage", "landscape": "river",
        "tagline": "A slate-roofed cottage on a wild river loop in the Ardennes.",
        "description": "A small schist and slate cottage in a deep meander of the Semoy, surrounded by forest. Kayak the river, walk to viewpoints above the valley, and warm up by a wood-pellet stove with Ardennes beer from the village brewery.",
        "host_name": "Guillaume",
        "host_note": "The regional bus from Charleville-Mézières station drops you at the bridge. We're the blue shutters.",
        "region": "Ardennes", "area": "Semoy Valley", "latitude": 49.86, "longitude": 4.80,
        "station_name": "Charleville-Mézières", "station_latitude": 49.7685, "station_longitude": 4.7247,
        "last_mile_mode": "bus", "last_mile_km": "14",
        "price_per_night": "80", "max_guests": 4, "bedrooms": 2, "carbon_per_night_kg": "5.8",
        "features": ["low-carbon-heating", "natural-build", "local-host", "biodiversity", "local-food"],
    },
]

DEMO_TRAVELLER = ("demo@lightfoot.test", "Camille", "walk-lightly-2026")
DEMO_ADMIN = ("admin@lightfoot.test", "Admin", "curate-lightly-2026")

DEMO_TRIPS = [
    # stay, departure city, days from today, nights, guests, transport
    ("maison-de-la-baie", "paris", 4, 2, 2, "train"),
    ("chalet-du-vercors", "lyon", 18, 3, 4, "train"),
    ("cabane-de-la-vezere", "bordeaux", 33, 2, 2, "coach"),
]


class Command(BaseCommand):
    help = "Load demo origins, sustainability features and stays (idempotent)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--demo-accounts",
            action="store_true",
            help="Create the demo accounts and sample trips even with DEBUG off (the curator is then read-only).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        self.verbosity = options["verbosity"]
        for slug, name, country, lat, lng in ORIGINS:
            Origin.objects.update_or_create(
                slug=slug, defaults={"name": name, "country": country, "latitude": lat, "longitude": lng}
            )

        features = {}
        for slug, name, category, points, description in FEATURES:
            features[slug], _ = SustainabilityFeature.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "category": category, "points": points, "description": description},
            )

        for data in STAYS:
            data = dict(data)
            feature_slugs = data.pop("features")
            slug = data.pop("slug")
            for key in ("last_mile_km", "price_per_night", "carbon_per_night_kg"):
                data[key] = Decimal(data[key])
            stay, _ = Stay.objects.update_or_create(slug=slug, defaults={**data, "is_published": True})
            stay.features.set([features[s] for s in feature_slugs])

        self._log(
            self.style.SUCCESS(f"Seeded {len(ORIGINS)} origins, {len(FEATURES)} features, {len(STAYS)} stays.")
        )

        if settings.DEBUG or options["demo_accounts"]:
            traveller = self._ensure_user(*DEMO_TRAVELLER, staff=False)
            self._ensure_user(*DEMO_ADMIN, staff=True)
            if options["demo_accounts"]:
                self._ensure_trips(traveller)
        else:
            self._log("DEBUG is off: skipped creating demo accounts (pass --demo-accounts for a public demo).")

    def _log(self, message: str) -> None:
        if self.verbosity > 0:
            self.stdout.write(message)

    def _ensure_user(self, email: str, first_name: str, password: str, staff: bool):
        User = get_user_model()
        if user := User.objects.filter(username=email).first():
            return user
        if staff and settings.DEBUG:
            user = User.objects.create_superuser(username=email, email=email, password=password, first_name=first_name)
        elif staff:
            user = User.objects.create_user(
                username=email, email=email, password=password, first_name=first_name, is_staff=True
            )
            user.user_permissions.set(
                Permission.objects.filter(content_type__app_label__in=["stays", "bookings"], codename__startswith="view_")
            )
        else:
            user = User.objects.create_user(username=email, email=email, password=password, first_name=first_name)
        role = "demo traveller" if not staff else "admin" if settings.DEBUG else "read-only curator"
        self._log(f"Created {role} {email} / {password}")
        return user

    def _ensure_trips(self, traveller) -> None:
        """A few upcoming trips, so the trips page, home page and admin dashboard have something to show."""
        from bookings.services import build_quote

        if traveller.bookings.exists():
            return
        today = timezone.localdate()
        for stay_slug, origin_slug, days_ahead, nights, guests, mode in DEMO_TRIPS:
            check_in = today + timedelta(days=days_ahead)
            try:
                quote = build_quote(
                    stay=Stay.objects.get(slug=stay_slug),
                    origin=Origin.objects.get(slug=origin_slug),
                    check_in=check_in,
                    check_out=check_in + timedelta(days=nights),
                    guests=guests,
                    transport_mode=mode,
                )
            except ValidationError as error:
                self._log(f"Skipped the demo trip to {stay_slug}: {error.detail}")
                continue
            quote.to_booking(traveller).save()
        self._log(f"Booked {traveller.bookings.count()} sample trips for {traveller.email}.")
