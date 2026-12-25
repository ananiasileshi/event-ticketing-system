from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import F, Q


class Event(models.Model):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PUBLISHED = "PUBLISHED", "Published"

    organizer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="organized_events")
    title = models.CharField(max_length=160)
    description = models.TextField(max_length=5000, blank=True)
    venue = models.CharField(max_length=200)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0"))])
    capacity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    tickets_sold = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["starts_at", "id"]
        indexes = [models.Index(fields=["status", "ends_at"], name="event_status_ends_idx")]
        constraints = [
            # Last line of defence against overselling.
            models.CheckConstraint(condition=Q(tickets_sold__lte=F("capacity")), name="event_sold_lte_capacity"),
            models.CheckConstraint(condition=Q(capacity__gte=1), name="event_capacity_gte_1"),
            models.CheckConstraint(condition=Q(price__gte=0), name="event_price_gte_0"),
            models.CheckConstraint(condition=Q(ends_at__gt=F("starts_at")), name="event_ends_after_start"),
        ]

    @property
    def remaining(self):
        return self.capacity - self.tickets_sold

    def __str__(self):
        return self.title


class EventStaff(models.Model):
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="staff_assignments")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="staff_assignments")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["event", "user"], name="unique_event_staff")]
