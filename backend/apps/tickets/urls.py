from django.urls import path

from . import views

urlpatterns = [
    path("events/<int:pk>/purchase/", views.PurchaseView.as_view()),
    path("tickets/", views.TicketList.as_view()),
    path("tickets/<int:pk>/", views.TicketDetail.as_view()),
    path("staff/events/", views.StaffEventList.as_view()),
    path("staff/events/<int:pk>/check-in/", views.CheckInView.as_view()),
]
