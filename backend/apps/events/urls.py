from django.urls import path

from . import views

urlpatterns = [
    path("events/", views.PublicEventList.as_view()),
    path("events/<int:pk>/", views.PublicEventDetail.as_view()),
    path("organizer/events/", views.OrganizerEventList.as_view()),
    path("organizer/events/<int:pk>/", views.OrganizerEventDetail.as_view()),
    path("organizer/events/<int:pk>/publish/", views.OrganizerEventPublish.as_view()),
    path("organizer/events/<int:pk>/stats/", views.OrganizerEventStats.as_view()),
    path("organizer/events/<int:pk>/staff/", views.OrganizerEventStaff.as_view()),
    path("organizer/events/<int:pk>/staff/<int:user_id>/", views.OrganizerEventStaffMember.as_view()),
]
