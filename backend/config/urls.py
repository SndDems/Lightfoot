from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Lightfoot curation"
admin.site.site_title = "Lightfoot admin"
admin.site.index_title = "Stays, travellers and bookings"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("stays.urls")),
    path("api/", include("bookings.urls")),
]
