from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import User

from .models import Event

CURRENCY = "ETB"


class PublicEventSerializer(serializers.ModelSerializer):
    """What anyone may see. No organizer details, sales figures or status."""

    remaining = serializers.IntegerField(read_only=True)
    currency = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = ["id", "title", "description", "venue", "starts_at", "ends_at", "price", "currency", "remaining"]

    def get_currency(self, obj):
        return CURRENCY


class OrganizerEventSerializer(serializers.ModelSerializer):
    remaining = serializers.IntegerField(read_only=True)
    checked_in = serializers.IntegerField(read_only=True, default=0)
    revenue = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True, default=0)

    class Meta:
        model = Event
        fields = [
            "id", "title", "description", "venue", "starts_at", "ends_at", "price", "capacity",
            "tickets_sold", "status", "remaining", "checked_in", "revenue",
        ]
        # The organizer is taken from the session; status changes only via publish.
        read_only_fields = ["tickets_sold", "status"]

    def validate_capacity(self, value):
        # self.instance is the row-locked event, so tickets_sold is current.
        if self.instance and value < self.instance.tickets_sold:
            raise serializers.ValidationError(
                f"Capacity cannot be lower than the {self.instance.tickets_sold} tickets already sold."
            )
        return value

    def validate(self, attrs):
        current = self.instance
        starts_at = attrs.get("starts_at", getattr(current, "starts_at", None))
        ends_at = attrs.get("ends_at", getattr(current, "ends_at", None))
        if ends_at <= starts_at:
            raise serializers.ValidationError({"ends_at": "The end must be after the start."})
        end_changed = current is None or ends_at != current.ends_at
        if end_changed and ends_at <= timezone.now():
            raise serializers.ValidationError({"ends_at": "The end must be in the future."})
        return attrs


class StaffMemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "full_name"]


class AssignStaffSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        user = User.objects.filter(email=value.strip().lower(), role=User.Role.STAFF, is_active=True).first()
        if user is None:
            raise serializers.ValidationError("No door staff account has this email.")
        self.staff_user = user
        return value
