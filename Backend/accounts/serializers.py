from rest_framework import serializers
from accounts.models import User

MAX_PROFILE_IMAGE_SIZE = 5 * 1024 * 1024

class ProfileSerializer(serializers.ModelSerializer):
    remove_profile_image = serializers.BooleanField(write_only=True,required=False)

    class Meta:
        model = User
        fields = ["first_name","last_name","email","phone","profile_image","email_verified","role","updated_at","remove_profile_image"]
        read_only_fields = ["email","email_verified","role","updated_at"]
    def validate_profile_image(self,value):
        if value.size > MAX_PROFILE_IMAGE_SIZE :
            raise serializers.ValidationError("Image size not accepted.")


        return value

    def update(self,instance,validated_data):
        removed_profile_image = validated_data.pop("remove_profile_image",False)

        if removed_profile_image :
            validated_data['profile_image']=""

        return  super().update(instance,validated_data)


    def validate(self,attrs):
        remove_profile_image = attrs.get("remove_profile_image",False)
        profile_image = 'profile_image' in attrs
        if remove_profile_image and profile_image :
            raise serializers.ValidationError("Removing and uploading together cannot be done")

        return attrs
