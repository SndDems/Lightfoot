"""Refresh cached searches whenever something they depend on changes (see stays/search.py)."""

from django.db.models.signals import m2m_changed, post_delete, post_save

from bookings.models import Booking

from .models import Origin, Stay, SustainabilityFeature
from .search import invalidate_availability, invalidate_catalogue

# Bulk operations (QuerySet.update(), bulk_create()) send no signals: cached
# searches then catch up when their entries expire.
for model, receiver in [
    (Stay, invalidate_catalogue),
    (Origin, invalidate_catalogue),
    (SustainabilityFeature, invalidate_catalogue),
    (Booking, invalidate_availability),
]:
    post_save.connect(receiver, sender=model, dispatch_uid=f"search-cache-save-{model._meta.label}")
    post_delete.connect(receiver, sender=model, dispatch_uid=f"search-cache-delete-{model._meta.label}")

m2m_changed.connect(invalidate_catalogue, sender=Stay.features.through, dispatch_uid="search-cache-stay-features")
