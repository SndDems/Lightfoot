from django.urls import path

from . import views

# No trailing slashes: the Next.js proxy strips them, so the API doesn't use them.
urlpatterns = [
    path("catalog", views.CatalogView.as_view(), name="catalog"),
    path("stays", views.StayListView.as_view(), name="stay-list"),
    path("stays/<slug:slug>", views.StayDetailView.as_view(), name="stay-detail"),
    path("methodology", views.MethodologyView.as_view(), name="methodology"),
    path("impact", views.ImpactView.as_view(), name="impact"),
]
