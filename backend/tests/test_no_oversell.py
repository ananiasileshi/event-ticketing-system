import uuid
from datetime import timedelta

import pytest
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.events.models import Event
from apps.tickets.models import Order, Ticket
from tests.conftest import client_for, run_concurrently


def buy(client, event, quantity=1, key=None, outcome="success"):
    return client.post(
        f"/api/events/{event.pk}/purchase/",
        {"quantity": quantity, "idempotency_key": str(key or uuid.uuid4()), "payment_outcome": outcome},
    )


@pytest.mark.django_db(transaction=True)
def test_twenty_simultaneous_buyers_get_exactly_five_tickets(make_event, make_user):
    event = make_event(capacity=5)
    clients = [client_for(make_user()) for _ in range(20)]

    responses = run_concurrently([lambda c=c: buy(c, event) for c in clients])

    statuses = sorted(r.status_code for r in responses)
    assert statuses == [201] * 5 + [409] * 15
    assert all(r.data["code"] == "SOLD_OUT" for r in responses if r.status_code == 409)
    event.refresh_from_db()
    assert event.tickets_sold == 5
    assert Ticket.objects.filter(event=event).count() == 5


@pytest.mark.django_db(transaction=True)
def test_simultaneous_multi_ticket_orders_never_exceed_capacity(make_event, make_user):
    event = make_event(capacity=10)
    clients = [client_for(make_user()) for _ in range(8)]

    run_concurrently([lambda c=c: buy(c, event, quantity=3) for c in clients])

    event.refresh_from_db()
    assert event.tickets_sold == 9
    assert Ticket.objects.filter(event=event).count() == 9


@pytest.mark.django_db(transaction=True)
def test_simultaneous_resends_of_one_key_create_one_order(event, attendee):
    key = uuid.uuid4()
    clients = [client_for(attendee) for _ in range(8)]

    responses = run_concurrently([lambda c=c: buy(c, event, quantity=2, key=key) for c in clients])

    assert {r.status_code for r in responses} == {201}
    assert len({r.data["id"] for r in responses}) == 1
    assert Order.objects.count() == 1
    assert Ticket.objects.count() == 2


@pytest.mark.django_db(transaction=True)
def test_editing_during_sales_does_not_overwrite_tickets_sold(make_event, make_user, organizer):
    event = make_event(capacity=100)
    buyers = [client_for(make_user()) for _ in range(10)]
    editor = client_for(organizer)

    workers = [lambda c=c: buy(c, event) for c in buyers]
    workers += [
        lambda i=i: editor.patch(f"/api/organizer/events/{event.pk}/", {"title": f"Renamed {i}"})
        for i in range(5)
    ]
    responses = run_concurrently(workers)

    assert all(r.status_code in (200, 201) for r in responses)
    event.refresh_from_db()
    assert event.tickets_sold == 10 == Ticket.objects.filter(event=event).count()


def test_failed_payment_creates_no_tickets_and_uses_no_capacity(event, attendee):
    response = buy(client_for(attendee), event, quantity=3, outcome="failure")

    assert response.status_code == 402
    assert response.data["code"] == "PAYMENT_FAILED"
    order = Order.objects.get()  # The failed order is kept, not rolled back.
    assert order.status == Order.Status.FAILED
    assert Ticket.objects.count() == 0
    event.refresh_from_db()
    assert event.tickets_sold == 0


def test_repeating_a_purchase_with_the_same_key_creates_nothing_new(event, attendee):
    client = client_for(attendee)
    key = uuid.uuid4()

    first = buy(client, event, quantity=2, key=key)
    again = buy(client, event, quantity=2, key=key)

    assert first.status_code == again.status_code == 201
    assert first.data == again.data
    assert Order.objects.count() == 1
    assert Ticket.objects.count() == 2
    event.refresh_from_db()
    assert event.tickets_sold == 2


def test_a_failed_key_stays_failed_and_a_new_key_can_succeed(event, attendee):
    client = client_for(attendee)
    key = uuid.uuid4()

    assert buy(client, event, key=key, outcome="failure").status_code == 402
    assert buy(client, event, key=key, outcome="success").status_code == 402
    assert buy(client, event, outcome="success").status_code == 201
    assert Ticket.objects.count() == 1


def test_resend_still_returns_the_order_after_the_event_sells_out(make_event, attendee):
    event = make_event(capacity=1)
    client = client_for(attendee)
    key = uuid.uuid4()

    assert buy(client, event, key=key).status_code == 201
    assert buy(client, event, key=key).status_code == 201
    assert buy(client, event).status_code == 409


@pytest.mark.parametrize("quantity", [0, 11, -1, "abc"])
def test_quantity_must_be_between_one_and_ten(event, attendee, quantity):
    response = buy(client_for(attendee), event, quantity=quantity)

    assert response.status_code == 400
    assert "quantity" in response.data["fields"]
    assert Order.objects.count() == 0


def test_drafts_and_ended_events_cannot_be_bought(make_event, attendee):
    draft = make_event(status=Event.Status.DRAFT)
    ended = make_event(
        starts_at=timezone.now() - timedelta(days=2), ends_at=timezone.now() - timedelta(days=1)
    )
    client = client_for(attendee)

    assert buy(client, draft).status_code == 404
    response = buy(client, ended)
    assert (response.status_code, response.data["code"]) == (400, "EVENT_ENDED")
    assert Order.objects.count() == 0


def test_capacity_cannot_drop_below_tickets_sold(event, attendee, organizer):
    buy(client_for(attendee), event, quantity=4)

    response = client_for(organizer).patch(f"/api/organizer/events/{event.pk}/", {"capacity": 3})

    assert response.status_code == 400
    assert "capacity" in response.data["fields"]
    event.refresh_from_db()
    assert event.capacity == 50


def test_read_only_fields_are_ignored_on_create_and_edit(make_event, organizer, make_user):
    client = client_for(organizer)
    other = make_user("ORGANIZER")
    forged = {"tickets_sold": 40, "status": "PUBLISHED", "organizer": other.pk}
    starts = timezone.now() + timedelta(days=3)

    created = client.post("/api/organizer/events/", {
        "title": "New", "venue": "Hall", "price": "10.00", "capacity": 5,
        "starts_at": starts.isoformat(), "ends_at": (starts + timedelta(hours=1)).isoformat(), **forged,
    })
    assert created.status_code == 201
    saved = Event.objects.get(pk=created.data["id"])
    assert (saved.status, saved.tickets_sold, saved.organizer) == ("DRAFT", 0, organizer)

    assert client.patch(f"/api/organizer/events/{saved.pk}/", forged).status_code == 200
    saved.refresh_from_db()
    assert (saved.status, saved.tickets_sold, saved.organizer) == ("DRAFT", 0, organizer)


def test_database_constraint_refuses_overselling(make_event):
    event = make_event(capacity=2)
    with pytest.raises(IntegrityError), transaction.atomic():
        Event.objects.filter(pk=event.pk).update(tickets_sold=3)
