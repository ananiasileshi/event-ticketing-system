"""Who may do what, and the shape of every refusal: {"code": ..., "detail": ...}."""

from django.http import JsonResponse
from rest_framework import exceptions, status
from rest_framework.permissions import BasePermission
from rest_framework.views import exception_handler as drf_exception_handler

from .models import User


class HasRole(BasePermission):
    role = None

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == self.role)


class IsOrganizer(HasRole):
    role = User.Role.ORGANIZER
    message = "Only organizers can do this."


class IsAttendee(HasRole):
    role = User.Role.ATTENDEE
    message = "Only attendees can do this."


class IsDoorStaff(HasRole):
    role = User.Role.STAFF
    message = "Only door staff can do this."


class ApiError(exceptions.APIException):
    """A business-rule refusal with a stable machine-readable code."""

    def __init__(self, code, detail, status_code=status.HTTP_400_BAD_REQUEST):
        self.status_code = status_code
        self.code = code
        super().__init__(detail=detail, code=code)


DEFAULT_CODES = {
    400: "VALIDATION_ERROR",
    401: "NOT_AUTHENTICATED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    415: "UNSUPPORTED_MEDIA_TYPE",
}


def _first_message(value):
    if isinstance(value, dict):
        value = next(iter(value.values()), "Invalid input.")
    if isinstance(value, list):
        value = value[0] if value else "Invalid input."
        return _first_message(value)
    return str(value)


def exception_handler(exc, context):
    response = drf_exception_handler(exc, context)
    if response is None:
        return None  # A real server error: let Django log it and return 500.

    if isinstance(exc, ApiError):
        response.data = {"code": exc.code, "detail": str(exc.detail)}
    elif isinstance(exc, exceptions.ValidationError):
        data = response.data if isinstance(response.data, dict) else {"non_field_errors": response.data}
        fields = {
            name: [str(item) for item in errors] if isinstance(errors, list) else [_first_message(errors)]
            for name, errors in data.items()
        }
        response.data = {"code": "VALIDATION_ERROR", "detail": _first_message(data), "fields": fields}
    else:
        detail = response.data.get("detail", "Request failed.")
        response.data = {
            "code": DEFAULT_CODES.get(response.status_code, "ERROR"),
            "detail": str(detail),
        }
    return response


def csrf_failure(request, reason=""):
    return JsonResponse(
        {"code": "CSRF_FAILED", "detail": "Security check failed. Reload the page and try again."},
        status=403,
    )
