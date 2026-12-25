import uuid
from datetime import timedelta

import pytest
from django.utils import timezone

from apps.events.models import EventStaff
from apps.tickets import services
from apps.tickets.models import Ticket
from tests.conftest import client_for, run_concurrently


@pytest.fixture
def ticket(event, attendee):
    order = services.purchase(
        attendee=attendee, event_id=event.pk, quantity=1,
        idempotency_key=uuid.uuid4(), payment_outcome="success",
    )
    return order.tickets.get()


def scan(client, event, code):
    return client.post(f"/api/staff/events/{event.pk}/check-in/", {"code": code})


@pytest.mark.django_db(transaction=True)
def test_ten_simultaneous_scans_admit_exactly_once(event, assigned_staff, ticket):
    clients = [client_for(assigned_staff) for _ in range(10)]

    responses = run_concurrently([lambda c=c: scan(c, event, ticket.code) for c in clients])

    assert {r.status_code for r in responses} == {200}
    results = [r.data["result"] for r in responses]
    assert results.count("ADMITTED") == 1
    assert results.count("REFUSED") == 9
    assert {r.data["reason"] for r in responses if r.data["result"] == "REFUSED"} == {"ALREADY_USED"}
    ticket.refresh_from_db()
    assert ticket.checked_in_by == assigned_staff


def test_second_scan_reports_the_original_time(event, assigned_staff, ticket):
    client = client_for(assigned_staff)

    first = scan(client, event, ticket.code)
    second = scan(client, event, ticket.code)

    assert first.data["result"] == "ADMITTED"
    assert (second.data["result"], second.data["reason"]) == ("REFUSED", "ALREADY_USED")
    assert second.data["checked_in_at"] == first.data["checked_in_at"]


def test_code_input_ignores_case_spaces_and_dashes(event, assigned_staff, ticket):
    typed = f"  {services.format_code(ticket.code).lower().replace('-', ' - ')} "

    assert scan(client_for(assigned_staff), event, typed).data["result"] == "ADMITTED"


def test_unknown_code_is_refused(event, assigned_staff):
    response = scan(client_for(assigned_staff), event, "ZZZZ-ZZZZ-ZZZZ")

    assert response.status_code == 200
    assert response.data["reason"] == "NOT_FOUND"


def test_ticket_for_another_event_reveals_nothing(make_event, assigned_staff, ticket, staff):
    other = make_event(title="Other Event")
    EventStaff.objects.create(event=other, user=staff)

    response = scan(client_for(staff), other, ticket.code)

    assert response.data["reason"] == "WRONG_EVENT"
    assert set(response.data) == {"result", "reason", "message", "checked_in_at"}
    assert response.data["checked_in_at"] is None
    assert Ticket.objects.get(pk=ticket.pk).checked_in_at is None


def test_ended_event_is_refused(event, assigned_staff, ticket):
    event.starts_at = timezone.now() - timedelta(days=2)
    event.ends_at = timezone.now() - timedelta(days=1)
    event.save(update_fields=["starts_at", "ends_at"])

    response = scan(client_for(assigned_staff), event, ticket.code)

    assert response.data["reason"] == "EVENT_ENDED"
    assert Ticket.objects.get(pk=ticket.pk).checked_in_at is None


def test_codes_use_the_safe_alphabet():
    codes = {services.generate_code() for _ in range(500)}

    assert len(codes) == 500
    assert all(len(code) == 12 and set(code) <= set(services.CODE_ALPHABET) for code in codes)
    assert not set("ILOU") & set(services.CODE_ALPHABET)
