from django.db import transaction
from django.db.models import F, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from stays.models import Stay

from .models import Booking
from .serializers import BookingSerializer, QuoteRequestSerializer
from .services import build_quote


class QuoteView(APIView):
    """Price + footprint for a trip, without booking it. Open to everyone."""

    def post(self, request):
        serializer = QuoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data["quote"].as_dict())


class BookingListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        bookings = request.user.bookings.select_related("stay", "origin")
        confirmed = bookings.filter(status=Booking.Status.CONFIRMED)
        totals = confirmed.aggregate(
            saved=Sum(F("baseline_co2e_kg") - F("total_co2e_kg")),
            emitted=Sum("total_co2e_kg"),
        )
        return Response(
            {
                "summary": {
                    "trips": confirmed.count(),
                    "co2e_kg": float(totals["emitted"] or 0),
                    "co2e_saved_kg": float(totals["saved"] or 0),
                },
                "results": BookingSerializer(bookings, many=True).data,
            }
        )

    def post(self, request):
        serializer = QuoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            # Lock the stay row so two travellers can't book the same nights at
            # once (row locks apply on PostgreSQL; SQLite serialises writes).
            stay = Stay.objects.select_for_update().get(pk=data["stay"].pk)
            quote = build_quote(
                stay=stay,
                origin=data["origin"],
                check_in=data["check_in"],
                check_out=data["check_out"],
                guests=data["guests"],
                transport_mode=data["transport_mode"],
            )
            booking = quote.to_booking(request.user)
            booking.save()

        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class BookingCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, reference: str):
        booking = get_object_or_404(request.user.bookings, reference=reference)
        if not booking.can_cancel:
            raise ValidationError({"detail": "This booking can no longer be cancelled."})
        booking.status = Booking.Status.CANCELLED
        booking.cancelled_at = timezone.now()
        booking.save(update_fields=["status", "cancelled_at"])
        return Response(BookingSerializer(booking).data)
