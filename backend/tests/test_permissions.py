import uuid

import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.events.models import Event, EventStaff
from apps.tickets import services
from apps.tickets.models import Ticket
from tests.conftest import PASSWORD, client_for


def organizer_requests(event_id):
    base = f"/api/organizer/events/{event_id}/"
    return [
        ("get", base), ("patch", base), ("delete", base),
        ("post", base + "publish/"), ("get", base + "stats/"),
        ("get", base + "staff/"), ("post", base + "staff/"), ("delete", base + "staff/1/"),
    ]


def send(client, method, url):
    return getattr(client, method)(url, {} if method in ("post", "patch") else None)


@pytest.mark.parametrize("role", ["ATTENDEE", "STAFF"])
def test_non_organizers_cannot_use_organizer_endpoints(make_user, event, role):
    client = client_for(make_user(role))

    assert client.get("/api/organizer/events/").status_code == 403
    assert client.post("/api/organizer/events/", {}).status_code == 403
    for method, url in organizer_requests(event.pk):
        assert send(client, method, url).status_code == 403, (method, url)


def test_organizer_cannot_see_or_change_another_organizers_event(make_user, event, staff):
    EventStaff.objects.create(event=event, user=staff)
    intruder = client_for(make_user("ORGANIZER"))

    assert intruder.get("/api/organizer/events/").data == []
    for method, url in organizer_requests(event.pk):
        response = send(intruder, method, url.replace("staff/1/", f"staff/{staff.pk}/"))
        assert response.status_code == 404, (method, url)

    before = event.title
    event.refresh_from_db()
    assert event.title == before
    assert EventStaff.objects.filter(event=event).count() == 1


def test_attendee_cannot_see_another_attendees_ticket(make_user, event, attendee):
    services.purchase(attendee=attendee, event_id=event.pk, quantity=1,
                      idempotency_key=uuid.uuid4(), payment_outcome="success")
    ticket = Ticket.objects.get()
    other = client_for(make_user())

    assert client_for(attendee).get(f"/api/tickets/{ticket.pk}/").status_code == 200
    assert other.get(f"/api/tickets/{ticket.pk}/").status_code == 404
    assert other.get("/api/tickets/").data == []


def test_only_attendees_can_buy(event, organizer, staff):
    body = {"quantity": 1, "idempotency_key": str(uuid.uuid4()), "payment_outcome": "success"}

    for user in (organizer, staff):
        assert client_for(user).post(f"/api/events/{event.pk}/purchase/", body).status_code == 403


def test_unassigned_staff_cannot_check_in(event, attendee, staff):
    services.purchase(attendee=attendee, event_id=event.pk, quantity=1,
                      idempotency_key=uuid.uuid4(), payment_outcome="success")
    ticket = Ticket.objects.get()

    response = client_for(staff).post(f"/api/staff/events/{event.pk}/check-in/", {"code": ticket.code})

    assert response.status_code == 403
    assert client_for(staff).get("/api/staff/events/").data == []
    ticket.refresh_from_db()
    assert ticket.checked_in_at is None


@pytest.mark.parametrize("method,url", [
    ("get", "/api/auth/me/"),
    ("post", "/api/auth/logout/"),
    ("get", "/api/tickets/"),
    ("get", "/api/tickets/1/"),
    ("post", "/api/events/1/purchase/"),
    ("get", "/api/organizer/events/"),
    ("post", "/api/organizer/events/"),
    ("get", "/api/staff/events/"),
    ("post", "/api/staff/events/1/check-in/"),
    *organizer_requests(1),
])
def test_anonymous_is_refused(db, method, url):
    assert send(APIClient(), method, url).status_code == 403


def test_public_sees_only_published_events(make_event):
    published = make_event(title="Visible")
    draft = make_event(title="Hidden", status=Event.Status.DRAFT)
    client = APIClient()

    listing = client.get("/api/events/")
    assert [item["id"] for item in listing.data["results"]] == [published.pk]
    assert "tickets_sold" not in listing.data["results"][0]
    assert client.get(f"/api/events/{draft.pk}/").status_code == 404


def test_search_and_pagination(make_event):
    for number in range(11):
        make_event(title=f"Concert {number}")
    make_event(title="Workshop")
    client = APIClient()

    page_one = client.get("/api/events/").data
    assert (page_one["count"], len(page_one["results"])) == (12, 9)
    assert client.get("/api/events/?search=worksh").data["count"] == 1


def test_only_drafts_can_be_deleted(make_event, organizer):
    published, draft = make_event(), make_event(status=Event.Status.DRAFT)
    client = client_for(organizer)

    assert client.delete(f"/api/organizer/events/{published.pk}/").status_code == 400
    assert client.delete(f"/api/organizer/events/{draft.pk}/").status_code == 204


def test_only_staff_accounts_can_be_assigned(event, organizer, attendee, staff):
    client = client_for(organizer)
    url = f"/api/organizer/events/{event.pk}/staff/"

    assert client.post(url, {"email": attendee.email}).status_code == 400
    assert client.post(url, {"email": staff.email.upper()}).status_code == 201
    assert client.post(url, {"email": staff.email}).data["code"] == "ALREADY_ASSIGNED"
    assert client.delete(f"{url}{staff.pk}/").status_code == 204
    assert client.get(url).data == []


# --- Sessions, CSRF and registration ----------------------------------------

def csrf_client():
    client = APIClient(enforce_csrf_checks=True)
    client.get("/api/auth/csrf/")
    return client, client.cookies["csrftoken"].value


@pytest.mark.parametrize("url", ["/api/auth/login/", "/api/auth/register/"])
def test_login_and_register_require_a_csrf_token(db, url):
    client = APIClient(enforce_csrf_checks=True)

    response = client.post(url, {"email": "a@test.local", "password": PASSWORD, "full_name": "A"})

    assert response.status_code == 403
    assert response.json()["code"] == "CSRF_FAILED"
    assert not User.objects.exists()


def test_session_login_flow_uses_an_httponly_cookie(attendee):
    client, token = csrf_client()

    response = client.post(
        "/api/auth/login/", {"email": attendee.email, "password": PASSWORD}, HTTP_X_CSRFTOKEN=token
    )

    assert response.status_code == 200
    assert response.cookies["sessionid"]["httponly"]
    assert client.get("/api/auth/me/").data["email"] == attendee.email
    # A signed-in unsafe request without the token is rejected.
    assert client.post("/api/auth/logout/").status_code == 403
    token = client.cookies["csrftoken"].value  # Django rotates it at login.
    assert client.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=token).status_code == 204
    assert client.get("/api/auth/me/").status_code == 403


def test_registration_always_creates_an_attendee(db):
    client, token = csrf_client()

    response = client.post(
        "/api/auth/register/",
        {"email": "New@Test.local", "full_name": "New Person", "password": PASSWORD,
         "role": "ORGANIZER", "is_active": False},
        HTTP_X_CSRFTOKEN=token,
    )

    assert response.status_code == 201
    user = User.objects.get()
    assert (user.role, user.email, user.is_active) == ("ATTENDEE", "new@test.local", True)


def test_seed_is_safe_to_run_repeatedly(db):
    call_command("seed", verbosity=0)
    counts = (User.objects.count(), Event.objects.count(), Ticket.objects.count())
    call_command("seed", verbosity=0)

    assert counts == (User.objects.count(), Event.objects.count(), Ticket.objects.count())
    assert Ticket.objects.filter(checked_in_at__isnull=False).count() == 1
    assert User.objects.get(email="organizer@example.com").check_password("Demo12345!")
