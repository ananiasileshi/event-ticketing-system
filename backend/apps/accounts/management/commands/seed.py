"""Demo data. Safe to run any number of times."""

import uuid
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.events.models import Event, EventStaff
from apps.tickets import services

PASSWORD = "Demo12345!"

USERS = [
    ("organizer@example.com", "Hana Tesfaye", User.Role.ORGANIZER),
    ("organizer2@example.com", "Dawit Bekele", User.Role.ORGANIZER),
    ("attendee@example.com", "Meron Alemu", User.Role.ATTENDEE),
    ("attendee2@example.com", "Yonas Girma", User.Role.ATTENDEE),
    ("staff@example.com", "Selam Kebede", User.Role.STAFF),
]


class Command(BaseCommand):
    help = "Create demo users, events and tickets."

    @transaction.atomic
    def handle(self, *args, **options):
        users = {email: self.user(email, name, role) for email, name, role in USERS}
        organizer = users["organizer@example.com"]
        attendee = users["attendee@example.com"]
        attendee2 = users["attendee2@example.com"]
        staff = users["staff@example.com"]

        summit = self.event(
            organizer, "Addis Technology Summit", days=30, hours=8,
            venue="Millennium Hall, Addis Ababa",
            description="A full day of talks and workshops on software, payments and infrastructure.",
            price="750.00", capacity=200, status=Event.Status.PUBLISHED,
        )
        jazz = self.event(
            organizer, "Ethio-Jazz Evening", days=14, hours=4,
            venue="National Theatre, Addis Ababa",
            description="A seated evening concert. Doors open one hour before the start.",
            price="400.00", capacity=12, status=Event.Status.PUBLISHED,
        )
        self.event(
            organizer, "Product Design Workshop", days=45, hours=6,
            venue="Iceaddis, Bole, Addis Ababa",
            description="Hands-on workshop for small product teams. Draft: not yet on sale.",
            price="1200.00", capacity=30, status=Event.Status.DRAFT,
        )

        for event in (summit, jazz):
            EventStaff.objects.get_or_create(event=event, user=staff)

        first = self.buy(attendee, summit, 2, "summit-attendee")
        self.buy(attendee2, summit, 3, "summit-attendee2")
        self.buy(attendee2, jazz, 10, "jazz-attendee2")  # Leaves 2: nearly sold out.

        # One ticket already used. A second run is simply refused as ALREADY_USED.
        ticket = first.tickets.order_by("id").first()
        services.check_in(staff=staff, event_id=summit.pk, code=ticket.code)

        self.stdout.write(self.style.SUCCESS("Seed data is ready."))

    def user(self, email, full_name, role):
        user = User.objects.filter(email=email).first()
        return user or User.objects.create_user(email, PASSWORD, full_name=full_name, role=role)

    def event(self, organizer, title, *, days, hours, price, **fields):
        starts_at = (timezone.now() + timedelta(days=days)).replace(hour=15, minute=0, second=0, microsecond=0)
        dates = {"starts_at": starts_at, "ends_at": starts_at + timedelta(hours=hours)}
        event, created = Event.objects.get_or_create(
            organizer=organizer, title=title, defaults={**fields, **dates, "price": Decimal(price)}
        )
        # An old demo database: move finished events into the future again.
        if not created and event.ends_at <= timezone.now():
            Event.objects.filter(pk=event.pk).update(**dates)
            event.refresh_from_db()
        return event

    def buy(self, attendee, event, quantity, label):
        # A fixed key makes the purchase idempotent, so reruns create nothing.
        return services.purchase(
            attendee=attendee,
            event_id=event.pk,
            quantity=quantity,
            idempotency_key=uuid.uuid5(uuid.NAMESPACE_URL, f"seed:{label}"),
            payment_outcome="success",
        )
