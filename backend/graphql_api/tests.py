from datetime import timedelta

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from .management.commands.graphql_schema import SCHEMA_FILE
from .schema import schema

CARD = "slug name price_per_night eco_score features { slug } journey { mode duration_minutes price_trip legs { mode km } }"


class GraphQLApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def setUp(self):
        cache.clear()

    def gql(self, query: str, variables: dict | None = None) -> dict:
        response = self.client.post(
            "/api/graphql", {"query": query, "variables": variables or {}}, content_type="application/json"
        )
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    def test_search_matches_the_rest_api(self):
        params = {"from": "lyon", "max_minutes": 300, "sort": "carbon"}
        rest = self.client.get("/api/stays", params).json()
        data = self.gql(
            f"query($s: StaySearchInput) {{ stays(search: $s, limit: 100) {{ count sort results {{ {CARD} }} }} }}",
            {"s": {"origin": "lyon", "max_minutes": 300, "sort": "carbon"}},
        )["data"]["stays"]
        self.assertEqual(data["count"], rest["count"])
        self.assertEqual(data["sort"], "carbon")
        self.assertEqual([s["slug"] for s in data["results"]], [s["slug"] for s in rest["results"]])
        first, rest_first = data["results"][0], rest["results"][0]
        self.assertEqual(first["price_per_night"], rest_first["price_per_night"])
        self.assertEqual(first["journey"]["price_trip"], rest_first["journey"]["price_trip"])
        self.assertEqual(first["journey"]["duration_minutes"], rest_first["journey"]["duration_minutes"])

    def test_search_is_paginated(self):
        query = "query($o: Int) { stays(search: {origin: \"paris\"}, limit: 5, offset: $o) { count results { slug } } }"
        page1 = self.gql(query, {"o": 0})["data"]["stays"]
        page2 = self.gql(query, {"o": 5})["data"]["stays"]
        self.assertEqual(page1["count"], 16)
        self.assertEqual(len(page1["results"]), 5)
        self.assertFalse({s["slug"] for s in page1["results"]} & {s["slug"] for s in page2["results"]})

    def test_unknown_origin_is_an_error_on_the_field(self):
        body = self.gql('{ stays(search: {origin: "atlantis"}) { count } }')
        self.assertEqual(body["errors"][0]["extensions"], {"field": "origin"})

    def test_stay_page_with_journeys(self):
        data = self.gql(
            '{ stay(slug: "moulin-de-la-cisse", origin: "nantes", guests: 3) '
            "{ name guests recommended_mode origin { slug } journeys { mode } booked { check_in } } }"
        )["data"]["stay"]
        self.assertEqual(data["origin"]["slug"], "nantes")
        self.assertEqual(data["guests"], 3)
        self.assertEqual(data["recommended_mode"], "train")
        self.assertIn("train", [j["mode"] for j in data["journeys"]])
        self.assertIsNone(self.gql('{ stay(slug: "nowhere") { name } }')["data"]["stay"])

    def test_one_request_for_a_whole_page(self):
        data = self.gql("{ catalog { origins { slug } } impact { stays trips } methodology { vehicle_seats } }")["data"]
        self.assertEqual(len(data["catalog"]["origins"]), 12)
        self.assertEqual(data["impact"], {"stays": 16, "trips": 0})
        self.assertEqual(data["methodology"]["vehicle_seats"], 5)

    def test_quote_and_its_validation_errors(self):
        check_in = timezone.localdate() + timedelta(days=10)
        variables = {
            "q": {
                "stay": "maison-de-la-baie",
                "origin": "paris",
                "check_in": check_in.isoformat(),
                "check_out": (check_in + timedelta(days=2)).isoformat(),
                "guests": 2,
                "transport_mode": "train",
            }
        }
        query = "query($q: QuoteInput!) { quote(input: $q) { nights total_price footprint { saved_pct } } }"
        quote = self.gql(query, variables)["data"]["quote"]
        self.assertEqual(quote["nights"], 2)
        self.assertGreater(quote["footprint"]["saved_pct"], 50)

        variables["q"]["transport_mode"] = "bike"
        error = self.gql(query, variables)["errors"][0]
        self.assertEqual(error["message"], "Bike isn't an option between Paris and Maison de la Baie.")
        self.assertEqual(list(error["extensions"]["fields"]), ["transport_mode"])

    def test_query_limits(self):
        aliases = " ".join(f"a{i}: impact {{ stays }}" for i in range(20))
        body = self.gql(f"{{ {aliases} }}")
        self.assertIn("aliases", body["errors"][0]["message"])

    def test_introspection_still_works(self):
        # GraphiQL and code generators send a deep introspection query; the depth limit must allow it.
        result = schema.execute_sync(
            "{ __schema { types { name fields { name type { kind ofType { kind ofType { kind ofType { name } } } } } } } }"
        )
        self.assertIsNone(result.errors)

    def test_there_are_no_mutations(self):
        # Booking and signing in go through the REST API, behind sessions and CSRF.
        self.assertNotIn("type Mutation", schema.as_str())

    def test_committed_schema_is_up_to_date(self):
        self.assertEqual(
            SCHEMA_FILE.read_text(encoding="utf-8"),
            schema.as_str() + "\n",
            "The GraphQL schema changed: run `python manage.py graphql_schema` and commit schema.graphql.",
        )


class GraphQLCorsTests(TestCase):
    def preflight(self, path: str, origin: str):
        return self.client.options(
            path, HTTP_ORIGIN=origin, HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST", HTTP_ACCESS_CONTROL_REQUEST_HEADERS="content-type"
        )

    def test_allowed_origins_may_query_graphql_without_cookies(self):
        response = self.preflight("/api/graphql", "http://localhost:8081")
        self.assertEqual(response["Access-Control-Allow-Origin"], "http://localhost:8081")
        self.assertNotIn("Access-Control-Allow-Credentials", response)

    def test_other_origins_and_the_rest_api_stay_same_origin(self):
        self.assertNotIn("Access-Control-Allow-Origin", self.preflight("/api/graphql", "https://evil.example"))
        self.assertNotIn("Access-Control-Allow-Origin", self.preflight("/api/bookings", "http://localhost:8081"))
