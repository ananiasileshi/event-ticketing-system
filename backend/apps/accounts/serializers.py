from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework import serializers

from .models import User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role"]
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    """Public sign-up. There is deliberately no role field: it is always ATTENDEE."""

    email = serializers.EmailField(max_length=254)
    full_name = serializers.CharField(max_length=120)
    password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)

    duplicate_message = "An account with this email already exists."

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError(self.duplicate_message)
        return value

    def validate(self, attrs):
        candidate = User(email=attrs["email"], full_name=attrs["full_name"])
        try:
            validate_password(attrs["password"], candidate)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages})
        return attrs

    def create(self, validated_data):
        try:
            with transaction.atomic():
                return User.objects.create_user(role=User.Role.ATTENDEE, **validated_data)
        except IntegrityError:
            # Two sign-ups for the same email at the same moment.
            raise serializers.ValidationError({"email": [self.duplicate_message]})


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(max_length=128, trim_whitespace=False)
