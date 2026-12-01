from django.contrib import admin
from django.urls import include, path

# admin.site is config.admin_site.LightfootAdminSite (see config/apps.py).
urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("stays.urls")),
    path("api/", include("bookings.urls")),
]
