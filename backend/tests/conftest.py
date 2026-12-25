import itertools
import threading
from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import connection
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.events.models import Event, EventStaff

PASSWORD = "Str0ng-Test-Passw0rd"


@pytest.fixture
def make_user(db):
    counter = itertools.count(1)

    def make(role=User.Role.ATTENDEE, **fields):
        number = next(counter)
        fields.setdefault("email", f"user{number}@test.local")
        fields.setdefault("full_name", f"Test User {number}")
        email = fields.pop("email")
        return User.objects.create_user(email, PASSWORD, role=role, **fields)

    return make


@pytest.fixture
def organizer(make_user):
    return make_user(User.Role.ORGANIZER)


@pytest.fixture
def attendee(make_user):
    return make_user(User.Role.ATTENDEE)


@pytest.fixture
def staff(make_user):
    return make_user(User.Role.STAFF)


@pytest.fixture
def make_event(organizer):
    def make(**fields):
        starts_at = timezone.now() + timedelta(days=7)
        values = {
            "organizer": organizer,
            "title": "Test Event",
            "venue": "Test Hall",
            "starts_at": starts_at,
            "ends_at": starts_at + timedelta(hours=3),
            "price": Decimal("100.00"),
            "capacity": 50,
            "status": Event.Status.PUBLISHED,
            **fields,
        }
        return Event.objects.create(**values)

    return make


@pytest.fixture
def event(make_event):
    return make_event()


@pytest.fixture
def assigned_staff(staff, event):
    EventStaff.objects.create(event=event, user=staff)
    return staff


def client_for(user=None):
    client = APIClient()
    if user:
        client.force_authenticate(user=user)
    return client


def run_concurrently(workers):
    """Start every worker on its own thread and release them at the same instant."""
    barrier = threading.Barrier(len(workers), timeout=15)
    results = [None] * len(workers)
    errors = []

    def run(index, worker):
        try:
            barrier.wait()
            results[index] = worker()
        except Exception as error:  # Surface thread failures in the test.
            errors.append(error)
        finally:
            connection.close()  # Each thread has its own database connection.

    threads = [threading.Thread(target=run, args=(i, w)) for i, w in enumerate(workers)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=60)

    assert not any(thread.is_alive() for thread in threads), "a worker thread hung"
    assert not errors, errors
    return results
