import secrets

from django.conf import settings
from django.db import models
from django.utils import timezone

from stays.journeys import MODES
from stays.models import Origin, Stay

REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I


def generate_reference() -> str:
    return "LF-" + "".join(secrets.choice(REFERENCE_ALPHABET) for _ in range(6))


class BookingQuerySet(models.QuerySet):
    def confirmed(self):
        return self.filter(status=Booking.Status.CONFIRMED)

    def overlapping(self, check_in, check_out):
        """Bookings whose nights intersect [check_in, check_out)."""
        return self.filter(check_in__lt=check_out, check_out__gt=check_in)


class Booking(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"

    TRANSPORT_CHOICES = [(key, spec.label) for key, spec in MODES.items()]

    reference = models.CharField(max_length=12, unique=True, default=generate_reference, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="bookings")
    stay = models.ForeignKey(Stay, on_delete=models.PROTECT, related_name="bookings")
    origin = models.ForeignKey(Origin, on_delete=models.PROTECT, related_name="bookings")
    check_in = models.DateField()
    check_out = models.DateField()
    guests = models.PositiveSmallIntegerField()
    transport_mode = models.CharField(max_length=10, choices=TRANSPORT_CHOICES)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.CONFIRMED)

    # Snapshot of the quote at booking time, so later price/factor changes
    # never rewrite a traveller's history.
    stay_price = models.DecimalField(max_digits=9, decimal_places=2)
    transport_price = models.DecimalField(max_digits=9, decimal_places=2)
    total_price = models.DecimalField(max_digits=9, decimal_places=2)
    transport_co2e_kg = models.DecimalField(max_digits=8, decimal_places=1)
    stay_co2e_kg = models.DecimalField(max_digits=8, decimal_places=1)
    total_co2e_kg = models.DecimalField(max_digits=8, decimal_places=1)
    baseline_co2e_kg = models.DecimalField(max_digits=8, decimal_places=1)
    journey_summary = models.CharField(max_length=240)
    journey_minutes = models.PositiveIntegerField()

    created_at = models.DateTimeField(auto_now_add=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    objects = BookingQuerySet.as_manager()

    class Meta:
        ordering = ["-check_in"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(check_out__gt=models.F("check_in")),
                name="booking_check_out_after_check_in",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.reference} · {self.stay} ({self.check_in} → {self.check_out})"

    @property
    def nights(self) -> int:
        return (self.check_out - self.check_in).days

    @property
    def saved_co2e_kg(self):
        return max(self.baseline_co2e_kg - self.total_co2e_kg, 0)

    @property
    def can_cancel(self) -> bool:
        return self.status == self.Status.CONFIRMED and self.check_in > timezone.localdate()

    def save(self, *args, **kwargs):
        # Regenerate on the (very unlikely) chance of a reference collision.
        if self._state.adding:
            while Booking.objects.filter(reference=self.reference).exists():
                self.reference = generate_reference()
        super().save(*args, **kwargs)
