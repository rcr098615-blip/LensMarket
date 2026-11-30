
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from accounts.serializers import ProfileSerializer



class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user

    def perform_update(self,serializer):

        user = serializer.instance
        profile_image_name = user.profile_image.name

        storage = user.profile_image.storage
        serializer.save()

        if  profile_image_name and profile_image_name != user.profile_image.name:
            storage.delete(profile_image_name)
