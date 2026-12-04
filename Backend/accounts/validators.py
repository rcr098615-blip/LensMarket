import unicodedata

import phonenumbers
from rest_framework import serializers


def validate_person_name(value):

    if not isinstance(value, str):
        raise serializers.ValidationError("Enter a valid name.")

    value = unicodedata.normalize("NFC", value)
    value = " ".join(value.split())

    if not value:
        raise serializers.ValidationError("Name cannot be empty.")

    if not any(character.isalpha() for character in value):
        raise serializers.ValidationError("Name must contain at least one letter.")


    allowed_characters = all(character.isalpha()or character.isspace()or character in "-'’."for character in value)

    if not allowed_characters:
        raise serializers.ValidationError("Name contains invalid characters.")

    return value


def normalize_indian_phone(value):

    try:
        phone_number = phonenumbers.parse(value, "IN")

    except phonenumbers.NumberParseException:
        raise serializers.ValidationError("Enter a valid Indian mobile number.")

    if not phonenumbers.is_valid_number_for_region(phone_number, "IN"):
        raise serializers.ValidationError("Enter a valid Indian phone number.")

    if phone_number.country_code != 91:
        raise serializers.ValidationError("Only Indian mobile numbers are accepted.")

    if (phonenumbers.number_type(phone_number)!= phonenumbers.PhoneNumberType.MOBILE):
        raise serializers.ValidationError("Enter a valid Indian mobile number.")

    return phonenumbers.format_number(phone_number,phonenumbers.PhoneNumberFormat.E164,)