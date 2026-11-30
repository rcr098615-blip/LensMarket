from django.urls import path
from .views import IntroAssetView,DissectedView

urlpatterns = [
    path("intro-asset/",IntroAssetView.as_view(),name="intro-asset"),
    path("dissect-camera/",DissectedView.as_view(),name="dissect-camera"),
]