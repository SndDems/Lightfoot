from django.contrib import admin
from django.urls import path

admin.site.site_header = "Lightfoot curation"
admin.site.site_title = "Lightfoot admin"
admin.site.index_title = "Stays, travellers and bookings"

urlpatterns = [
    path("admin/", admin.site.urls),
]
