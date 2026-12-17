from django.db import migrations


def empty_strings_to_null(apps, schema_editor):
    OrderItem = apps.get_model("orders", "OrderItem")

    OrderItem.objects.using(
        schema_editor.connection.alias
    ).filter(
        refund_reference=""
    ).update(
        refund_reference=None
    )


def null_to_empty_strings(apps, schema_editor):
    OrderItem = apps.get_model("orders", "OrderItem")

    OrderItem.objects.using(
        schema_editor.connection.alias
    ).filter(
        refund_reference__isnull=True
    ).update(
        refund_reference=""
    )


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0007_alter_orderitem_refund_reference"),
    ]

    operations = [
        migrations.RunPython(
            empty_strings_to_null,
            null_to_empty_strings
        ),
    ]