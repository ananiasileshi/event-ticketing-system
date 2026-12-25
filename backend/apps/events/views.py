from decimal import Decimal

from django.db import transaction
from django.db.models import Count, DecimalField, IntegerField, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import ApiError, IsOrganizer
from apps.tickets.models import Order, Ticket

from .models import Event, EventStaff
from .serializers import (
    AssignStaffSerializer,
    OrganizerEventSerializer,
    PublicEventSerializer,
    StaffMemberSerializer,
)


def open_events():
    """Events the public may see: published and not yet ended."""
    return Event.objects.filter(status=Event.Status.PUBLISHED, ends_at__gt=timezone.now())


def with_totals(queryset):
    """Add checked_in and revenue using subqueries, so joins cannot multiply sums."""
    checked_in = (
        Ticket.objects.filter(event=OuterRef("pk"), checked_in_at__isnull=False)
        .values("event")
        .annotate(total=Count("id"))
        .values("total")
    )
    revenue = (
        Order.objects.filter(event=OuterRef("pk"), status=Order.Status.PAID)
        .values("event")
        .annotate(total=Sum("total_amount"))
        .values("total")
    )
    money = DecimalField(max_digits=14, decimal_places=2)
    return queryset.annotate(
        checked_in=Coalesce(Subquery(checked_in), Value(0), output_field=IntegerField()),
        revenue=Coalesce(Subquery(revenue), Value(Decimal("0.00")), output_field=money),
    )


# --- Public -----------------------------------------------------------------

class EventPagination(PageNumberPagination):
    page_size = 9


class PublicEventList(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = PublicEventSerializer
    pagination_class = EventPagination

    def get_queryset(self):
        events = open_events()
        search = self.request.query_params.get("search", "").replace("\x00", "").strip()[:100]
        if search:
            events = events.filter(
                Q(title__icontains=search) | Q(venue__icontains=search) | Q(description__icontains=search)
            )
        return events


class PublicEventDetail(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = PublicEventSerializer

    def get_queryset(self):
        return open_events()


# --- Organizer --------------------------------------------------------------

class OrganizerView(APIView):
    permission_classes = [IsOrganizer]

    def own_events(self):
        # Every lookup starts here, so another organizer's event is a 404.
        return Event.objects.filter(organizer=self.request.user)

    def get_event(self, pk, lock=False):
        events = self.own_events()
        if lock:
            events = events.select_for_update()
        return get_object_or_404(events, pk=pk)

    def serialize_with_totals(self, pk):
        return OrganizerEventSerializer(with_totals(self.own_events()).get(pk=pk)).data


class OrganizerEventList(OrganizerView):
    def get(self, request):
        events = with_totals(self.own_events()).order_by("starts_at", "id")
        return Response(OrganizerEventSerializer(events, many=True).data)

    def post(self, request):
        serializer = OrganizerEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = serializer.save(organizer=request.user, status=Event.Status.DRAFT)
        return Response(self.serialize_with_totals(event.pk), status=status.HTTP_201_CREATED)


class OrganizerEventDetail(OrganizerView):
    def get(self, request, pk):
        self.get_event(pk)
        return Response(self.serialize_with_totals(pk))

    def patch(self, request, pk):
        with transaction.atomic():
            # Lock BEFORE validating and saving. A purchase now has to wait, so
            # save() cannot write back a stale tickets_sold.
            event = self.get_event(pk, lock=True)
            serializer = OrganizerEventSerializer(event, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
        return Response(self.serialize_with_totals(pk))

    def delete(self, request, pk):
        with transaction.atomic():
            event = self.get_event(pk, lock=True)
            if event.status != Event.Status.DRAFT:
                raise ApiError("NOT_DRAFT", "Only draft events can be deleted.")
            event.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class OrganizerEventPublish(OrganizerView):
    def post(self, request, pk):
        with transaction.atomic():
            event = self.get_event(pk, lock=True)
            if event.status == Event.Status.PUBLISHED:
                raise ApiError("ALREADY_PUBLISHED", "This event is already published.")
            if event.ends_at <= timezone.now():
                raise ApiError("EVENT_ENDED", "An event that has ended cannot be published.")
            event.status = Event.Status.PUBLISHED
            event.save(update_fields=["status"])
        return Response(self.serialize_with_totals(pk))


class OrganizerEventStats(OrganizerView):
    def get(self, request, pk):
        self.get_event(pk)
        event = with_totals(self.own_events()).get(pk=pk)
        return Response({
            "capacity": event.capacity,
            "sold": event.tickets_sold,
            "remaining": event.remaining,
            "checked_in": event.checked_in,
            "revenue": f"{event.revenue:.2f}",
        })


class OrganizerEventStaff(OrganizerView):
    def get(self, request, pk):
        event = self.get_event(pk)
        members = [
            assignment.user
            for assignment in event.staff_assignments.select_related("user").order_by("user__full_name")
        ]
        return Response(StaffMemberSerializer(members, many=True).data)

    def post(self, request, pk):
        event = self.get_event(pk)
        serializer = AssignStaffSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _, created = EventStaff.objects.get_or_create(event=event, user=serializer.staff_user)
        if not created:
            raise ApiError("ALREADY_ASSIGNED", "This person is already assigned to the event.")
        return Response(StaffMemberSerializer(serializer.staff_user).data, status=status.HTTP_201_CREATED)


class OrganizerEventStaffMember(OrganizerView):
    def delete(self, request, pk, user_id):
        event = self.get_event(pk)
        get_object_or_404(EventStaff, event=event, user_id=user_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
