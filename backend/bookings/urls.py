from django.urls import path

from . import views

urlpatterns = [
    path("quote", views.QuoteView.as_view(), name="quote"),
    path("bookings", views.BookingListCreateView.as_view(), name="booking-list"),
    path("bookings/<str:reference>/cancel", views.BookingCancelView.as_view(), name="booking-cancel"),
]
