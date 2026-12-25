from django.db import connection
from django.http import JsonResponse
from django.urls import include, path


def health(request):
    """Used by the Compose healthcheck. Also proves the database is reachable."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("api/health/", health),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/", include("apps.events.urls")),
    path("api/", include("apps.tickets.urls")),
]
