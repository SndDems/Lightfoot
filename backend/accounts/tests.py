from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

User = get_user_model()


class AuthApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_register_logs_in(self):
        response = self.client.post(
            "/api/auth/register",
            {"first_name": "Inès", "email": "Ines@Example.com ", "password": "slow-travel-2026"},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.json()["user"]["email"], "ines@example.com")
        me = self.client.get("/api/auth/me").json()
        self.assertEqual(me["user"]["first_name"], "Inès")

    def test_register_rejects_weak_password_and_duplicates(self):
        weak = self.client.post(
            "/api/auth/register", {"first_name": "A", "email": "a@example.com", "password": "123"}, format="json"
        )
        self.assertIn("password", weak.json())
        User.objects.create_user(username="taken@example.com", email="taken@example.com", password="x-long-pass-1")
        dup = self.client.post(
            "/api/auth/register",
            {"first_name": "B", "email": "TAKEN@example.com", "password": "slow-travel-2026"},
            format="json",
        )
        self.assertIn("email", dup.json())

    def test_login_and_logout(self):
        User.objects.create_user(username="sam@example.com", email="sam@example.com", password="slow-travel-2026")
        bad = self.client.post("/api/auth/login", {"email": "sam@example.com", "password": "nope"}, format="json")
        self.assertEqual(bad.status_code, 400)
        good = self.client.post(
            "/api/auth/login", {"email": "Sam@example.com", "password": "slow-travel-2026"}, format="json"
        )
        self.assertEqual(good.status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout").status_code, 204)
        self.assertIsNone(self.client.get("/api/auth/me").json()["user"])

    def test_login_requires_csrf_token(self):
        User.objects.create_user(username="sam@example.com", email="sam@example.com", password="slow-travel-2026")
        client = APIClient(enforce_csrf_checks=True)
        creds = {"email": "sam@example.com", "password": "slow-travel-2026"}
        self.assertEqual(client.post("/api/auth/login", creds, format="json").status_code, 403)

        client.get("/api/auth/csrf")
        token = client.cookies["csrftoken"].value
        response = client.post("/api/auth/login", creds, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 200)
