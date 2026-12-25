from rest_framework import serializers

from apps.events.models import Event

from .models import Order, Ticket
from .services import format_code


class TicketEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ["id", "title", "venue", "starts_at", "ends_at"]


class TicketSerializer(serializers.ModelSerializer):
    event = TicketEventSerializer(read_only=True)
    display_code = serializers.SerializerMethodField()
    holder_name = serializers.CharField(source="owner.full_name", read_only=True)
    purchased_at = serializers.DateTimeField(source="order.created_at", read_only=True)

    class Meta:
        model = Ticket
        fields = ["id", "code", "display_code", "checked_in_at", "holder_name", "purchased_at", "order_id", "event"]

    def get_display_code(self, obj):
        return format_code(obj.code)


class OrderSerializer(serializers.ModelSerializer):
    ticket_ids = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ["id", "event", "quantity", "total_amount", "status", "created_at", "ticket_ids"]

    def get_ticket_ids(self, obj):
        return list(obj.tickets.order_by("id").values_list("id", flat=True))


class PurchaseSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=10)
    idempotency_key = serializers.UUIDField()
    payment_outcome = serializers.ChoiceField(choices=["success", "failure"])


class CheckInSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=64)


class StaffEventSerializer(serializers.ModelSerializer):
    checked_in = serializers.IntegerField(read_only=True)

    class Meta:
        model = Event
        fields = ["id", "title", "venue", "starts_at", "ends_at", "status", "tickets_sold", "checked_in"]
