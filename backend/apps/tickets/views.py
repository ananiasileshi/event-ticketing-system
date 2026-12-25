from django.db.models import Count, Q
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAttendee, IsDoorStaff
from apps.events.models import Event

from . import services
from .models import Order, Ticket
from .serializers import (
    CheckInSerializer,
    OrderSerializer,
    PurchaseSerializer,
    StaffEventSerializer,
    TicketSerializer,
)


class PurchaseView(APIView):
    permission_classes = [IsAttendee]

    def post(self, request, pk):
        serializer = PurchaseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = services.purchase(attendee=request.user, event_id=pk, **serializer.validated_data)
        if order.status == Order.Status.FAILED:
            return Response(
                {
                    "code": "PAYMENT_FAILED",
                    "detail": "The simulated payment failed. No tickets were issued.",
                    "order_id": order.pk,
                },
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OwnTickets:
    permission_classes = [IsAttendee]
    serializer_class = TicketSerializer

    def get_queryset(self):
        # Filtering by owner makes someone else's ticket a 404.
        return (
            Ticket.objects.filter(owner=self.request.user)
            .select_related("event", "owner", "order")
            .order_by("event__starts_at", "id")
        )


class TicketList(OwnTickets, generics.ListAPIView):
    pagination_class = None


class TicketDetail(OwnTickets, generics.RetrieveAPIView):
    pass


class StaffEventList(APIView):
    permission_classes = [IsDoorStaff]

    def get(self, request):
        events = (
            Event.objects.filter(staff_assignments__user=request.user)
            .annotate(checked_in=Count("tickets", filter=Q(tickets__checked_in_at__isnull=False)))
            .order_by("starts_at", "id")
        )
        return Response(StaffEventSerializer(events, many=True).data)


class CheckInView(APIView):
    permission_classes = [IsDoorStaff]

    def post(self, request, pk):
        serializer = CheckInSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = services.check_in(staff=request.user, event_id=pk, code=serializer.validated_data["code"])

        body = {
            "result": "ADMITTED" if result.admitted else "REFUSED",
            "reason": result.reason,
            "message": result.message,
            "checked_in_at": result.checked_in_at,
        }
        if result.ticket:  # Only set for tickets belonging to this event.
            body["holder_name"] = result.ticket.owner.full_name
            body["code"] = services.format_code(result.ticket.code)
        return Response(body)
