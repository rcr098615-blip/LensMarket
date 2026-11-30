
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status
from django.core.files.storage import storages
# Create your views here.


class IntroAssetView(APIView):
    permission_classes = [AllowAny]

    def get(self,request):
        storage_backend =  storages["default"]
        image_key = "intro-images/lensmarket-intro-camera.png"

        if storage_backend.exists(image_key) :
            return Response({"image_url":storage_backend.url(image_key)},status=status.HTTP_200_OK)

        else:
            return Response({"detail":"Image not found"},status=status.HTTP_404_NOT_FOUND)


class DissectedView(APIView):
    permission_classes = [AllowAny]

    def get(self,request):
        storage_backend = storages["default"]
        image_key = "dissected-camera/exploded-camera.png"

        if storage_backend.exists(image_key) :
            return Response({"image_url":storage_backend.url(image_key)},status=status.HTTP_200_OK)

        else:
            return Response({"detail":"Image not found"},status=status.HTTP_404_NOT_FOUND)
