from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path

from graphql_api.views import graphql_view

# admin.site is config.admin_site.LightfootAdminSite (see config/apps.py).
urlpatterns = [
    path("health", lambda request: HttpResponse("ok", content_type="text/plain"), name="health"),
    path("admin/", admin.site.urls),
    path("api/graphql", graphql_view, name="graphql"),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("stays.urls")),
    path("api/", include("bookings.urls")),
]
