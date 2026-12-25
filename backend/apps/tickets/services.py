"""The rules that must never break: no overselling, one entry per ticket."""

import secrets
from dataclasses import dataclass
from datetime import datetime

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.permissions import ApiError
from apps.events.models import Event, EventStaff

from .models import Order, Ticket

# No I, L, O or U: they are easy to misread.
CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
CODE_LENGTH = 12


def generate_code():
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def format_code(code):
    """ABCD1234EFGH -> ABCD-1234-EFGH"""
    return "-".join(code[i:i + 4] for i in range(0, len(code), 4))


def normalize_code(raw):
    """Ignore case, spaces and dashes in whatever was typed or scanned."""
    return "".join(raw.split()).replace("-", "").upper()


def purchase(*, attendee, event_id, quantity, idempotency_key, payment_outcome):
    """Return the Order (PAID or FAILED). Raise ApiError if no order may be made."""
    try:
        with transaction.atomic():
            # 1. Lock the event. All other buyers and editors of it now wait.
            try:
                event = Event.objects.select_for_update().get(pk=event_id)
            except Event.DoesNotExist:
                raise ApiError("NOT_FOUND", "Event not found.", 404)

            # 2. A repeated request returns the first result and creates nothing.
            existing = Order.objects.filter(attendee=attendee, idempotency_key=idempotency_key).first()
            if existing:
                return existing

            # 3. Only published events that have not ended can be bought.
            if event.status != Event.Status.PUBLISHED:
                raise ApiError("NOT_FOUND", "Event not found.", 404)
            if event.ends_at <= timezone.now():
                raise ApiError("EVENT_ENDED", "This event has ended.")

            # 4. Never oversell.
            if event.tickets_sold + quantity > event.capacity:
                raise ApiError("SOLD_OUT", "Not enough tickets left.", 409)

            order = Order(
                attendee=attendee,
                event=event,
                quantity=quantity,
                total_amount=event.price * quantity,
                idempotency_key=idempotency_key,
            )

            # 5. Failed payment: keep the record, issue nothing.
            # Return (do not raise) so that the FAILED order is committed.
            if payment_outcome == "failure":
                order.status = Order.Status.FAILED
                order.save()
                return order

            # 6. Paid: create the tickets and use up capacity.
            order.status = Order.Status.PAID
            order.save()
            Ticket.objects.bulk_create(
                [Ticket(order=order, event=event, owner=attendee, code=generate_code()) for _ in range(quantity)]
            )
            event.tickets_sold += quantity
            event.save(update_fields=["tickets_sold"])
            return order
    except IntegrityError:
        # Same key sent at the same moment for two different events: each locked
        # a different row, so the unique constraint decided the winner.
        existing = Order.objects.filter(attendee=attendee, idempotency_key=idempotency_key).first()
        if existing:
            return existing
        raise


@dataclass
class CheckInResult:
    admitted: bool
    message: str
    reason: str | None = None
    ticket: Ticket | None = None
    checked_in_at: datetime | None = None


def check_in(*, staff, event_id, code):
    # 1. Only staff assigned to the selected event may check anyone in.
    if not EventStaff.objects.filter(event_id=event_id, user=staff).exists():
        raise ApiError("FORBIDDEN", "You are not assigned to this event.", 403)

    # 2. Unknown code.
    ticket = Ticket.objects.select_related("event", "owner").filter(code=normalize_code(code)).first()
    if ticket is None:
        return CheckInResult(False, "No ticket has this code.", "NOT_FOUND")

    # 3. Another event's ticket. Say nothing about that event or its holder.
    if ticket.event_id != int(event_id):
        return CheckInResult(False, "This ticket is not for this event.", "WRONG_EVENT")

    # 4. Too late.
    if ticket.event.ends_at <= timezone.now():
        return CheckInResult(False, "This event has ended.", "EVENT_ENDED")

    # 5. One atomic UPDATE decides. Of any number of simultaneous requests,
    #    the database lets exactly one change the row.
    now = timezone.now()
    updated = Ticket.objects.filter(pk=ticket.pk, checked_in_at__isnull=True).update(
        checked_in_at=now, checked_in_by=staff
    )
    if updated == 1:
        return CheckInResult(True, "Ticket accepted.", ticket=ticket, checked_in_at=now)

    ticket.refresh_from_db(fields=["checked_in_at"])
    return CheckInResult(
        False, "This ticket has already been used.", "ALREADY_USED",
        ticket=ticket, checked_in_at=ticket.checked_in_at,
    )
