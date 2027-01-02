
from io import BytesIO
from decimal import Decimal
from xml.sax.saxutils import escape

from django.utils import timezone

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import (
    getSampleStyleSheet,
    ParagraphStyle,
)
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    KeepTogether,
)

from zoneinfo import ZoneInfo




def safe_text(value):
    """
    Escape database values before placing them
    inside ReportLab Paragraph objects.
    """
    if value is None or value == "":
        return "—"

    return escape(str(value)).replace("\n", "<br/>")


def format_money(value):
    """
    Format monetary values using Decimal precision.
    """
    return f"INR {Decimal(str(value)):,.2f}"


def generate_order_invoice_pdf(order):
    """
    Generate a PDF invoice using the saved order
    and order-item snapshots.

    Returns an in-memory BytesIO object.
    """

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=28 * mm,
        title=f"LensMarket Invoice {order.order_number}",
        author="LensMarket",
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "InvoiceTitle",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=22,
        textColor=colors.HexColor("#111C2E"),
        alignment=TA_CENTER,
        spaceAfter=4,
    )

    subtitle_style = ParagraphStyle(
        "InvoiceSubtitle",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#64748B"),
        alignment=TA_CENTER,
        spaceAfter=16,
    )

    heading_style = ParagraphStyle(
        "InvoiceHeading",
        parent=styles["Heading2"],
        fontSize=11,
        textColor=colors.HexColor("#111C2E"),
        spaceBefore=6,
        spaceAfter=4,
    )

    body_style = ParagraphStyle(
        "InvoiceBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=13,
    )


    header_style = ParagraphStyle(
    "InvoiceTableHeader",
    parent=body_style,
    fontName="Helvetica-Bold",
    textColor=colors.white,
    )

    small_style = ParagraphStyle(
        "InvoiceSmall",
        parent=body_style,
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#64748B"),
    )

    right_style = ParagraphStyle(
        "InvoiceRight",
        parent=body_style,
        alignment=TA_RIGHT,
    )

    story = []

    # -------------------------------------------------
    # 1. Invoice heading
    # -------------------------------------------------

    story.append(
        Paragraph("LENSMARKET", title_style)
    )

    story.append(
        Paragraph(
            "THE CONSIDERED CAMERA STORE",
            subtitle_style,
        )
    )

    story.append(
        Paragraph("ORDER INVOICE", heading_style)
    )

    # -------------------------------------------------
    # 2. Order information
    # -------------------------------------------------

    order_time = timezone.localtime(
    order.created_at,
        timezone=ZoneInfo("Asia/Kolkata"),
    )

    order_date = order_time.strftime(
        "%d %B %Y, %I:%M %p"
        )

    order_info = [
        [
            Paragraph("<b>Order Number</b>", body_style),
            Paragraph(
                safe_text(order.order_number),
                body_style,
            ),
        ],
        [
            Paragraph("<b>Order Date</b>", body_style),
            Paragraph(
                safe_text(order_date),
                body_style,
            ),
        ],
        [
            Paragraph("<b>Order Status</b>", body_style),
            Paragraph(
                safe_text(order.get_status_display()),
                body_style,
            ),
        ],
        [
            Paragraph("<b>Payment Method</b>", body_style),
            Paragraph(
                safe_text(order.get_payment_method_display()),
                body_style,
            ),
        ],
        [
            Paragraph("<b>Payment Status</b>", body_style),
            Paragraph(
                safe_text(order.get_payment_status_display()),
                body_style,
            ),
        ],
    ]

    info_table = Table(
        order_info,
        colWidths=[42 * mm, 132 * mm],
    )

    info_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1),
             colors.HexColor("#F1F5F9")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 9),
            ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("LINEBELOW", (0, 0), (-1, -1), 0.4,
             colors.HexColor("#CBD5E1")),
        ])
    )

    story.append(info_table)

    # -------------------------------------------------
    # 3. Customer and delivery information
    # -------------------------------------------------

    story.append(
        Paragraph("CUSTOMER & DELIVERY DETAILS", heading_style)
    )

    customer_name = (
        order.user.get_full_name().strip()
        or order.user.email
    )

    address_lines = [
        order.address_line1,
        order.address_line2,
        order.area,
        order.landmark,
        ", ".join(
            value
            for value in [order.city, order.district]
            if value
        ),
        f"{order.state} - {order.postal_code}",
        order.country,
    ]

    address_html = "<br/>".join(
        safe_text(line)
        for line in address_lines
        if line
    )

    customer_details = [
        [
            Paragraph("<b>Customer</b>", body_style),
            Paragraph(
                safe_text(customer_name),
                body_style,
            ),
        ],
        [
            Paragraph("<b>Email</b>", body_style),
            Paragraph(
                safe_text(order.user.email),
                body_style,
            ),
        ],
        [
            Paragraph("<b>Phone</b>", body_style),
            Paragraph(
                safe_text(order.phone),
                body_style,
            ),
        ],
        [
            Paragraph("<b>Delivery Address</b>", body_style),
            Paragraph(address_html, body_style),
        ],
    ]

    customer_table = Table(
        customer_details,
        colWidths=[42 * mm, 132 * mm],
    )

    customer_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LINEBELOW", (0, 0), (-1, -1), 0.4,
             colors.HexColor("#E2E8F0")),
        ])
    )

    story.append(customer_table)

    # -------------------------------------------------
    # 4. Purchased items
    # -------------------------------------------------

    story.append(
        Paragraph("ORDERED PRODUCTS", heading_style)
    )

    item_rows = [[
    Paragraph("Product", header_style),
    Paragraph("SKU", header_style),
    Paragraph("Qty", header_style),
    Paragraph("Unit Price", header_style),
    Paragraph("Line Total", header_style),
    ]]

    for item in order.items.all():

        product_details = (
            f"<b>{safe_text(item.product_name)}</b>"
            f"<br/>{safe_text(item.variant_name)}"
        )

        if item.condition_grade:
            product_details += (
                f"<br/>{safe_text(item.condition_grade)}"
            )

        item_rows.append([
            Paragraph(product_details, body_style),
            Paragraph(safe_text(item.sku), small_style),
            Paragraph(str(item.quantity), body_style),
            Paragraph(
                format_money(item.unit_price),
                right_style,
            ),
            Paragraph(
                format_money(item.unit_price * item.quantity),
                right_style,
            ),
        ])

    items_table = Table(
        item_rows,
        colWidths=[
            63 * mm,
            34 * mm,
            11 * mm,
            32 * mm,
            34 * mm,
        ],
        repeatRows=1,
        hAlign="LEFT",
    )

    items_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0),
             colors.HexColor("#111C2E")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ALIGN", (2, 1), (2, -1), "CENTER"),
            ("ALIGN", (3, 1), (-1, -1), "RIGHT"),
            ("GRID", (0, 0), (-1, -1), 0.4,
             colors.HexColor("#CBD5E1")),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1),
             [colors.white, colors.HexColor("#F8FAFC")]),
        ])
    )

    story.append(items_table)

    # -------------------------------------------------
    # 5. Financial summary
    # -------------------------------------------------



    totals = [
        [
            Paragraph("Subtotal", body_style),
            Paragraph(
                format_money(order.subtotal),
                right_style,
            ),
        ],
        [
            Paragraph("Discount", body_style),
            Paragraph(
                format_money(order.discount_amount),
                right_style,
            ),
        ],
        [
            Paragraph("Shipping", body_style),
            Paragraph(
                format_money(order.shipping_fee),
                right_style,
            ),
        ],
        [
            Paragraph("<b>Total Amount</b>", body_style),
            Paragraph(
                f"<b>{format_money(order.total_amount)}</b>",
                right_style,
            ),
        ],
    ]

    totals_table = Table(
        totals,
        colWidths=[132 * mm, 42 * mm],
    )

    totals_table.setStyle(
        TableStyle([
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            ("BACKGROUND", (0, -1), (-1, -1),
             colors.HexColor("#E2E8F0")),
            ("LINEABOVE", (0, -1), (-1, -1), 1,
             colors.HexColor("#111C2E")),
            ("LEFTPADDING", (0, 0), (-1, -1), 9),
            ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ])
    )

    story.append(
    KeepTogether([
        Paragraph("PAYMENT SUMMARY", heading_style),
        totals_table,
        ])
    )

    # -------------------------------------------------
    # 6. Footer note
    # -------------------------------------------------





    def draw_footer(canvas, doc):
        canvas.saveState()

        # Thank-you message.
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(
            colors.HexColor("#111C2E")
        )

        canvas.drawString(
            doc.leftMargin,
            22 * mm,
            "Thank you for choosing LensMarket.",
        )

        # Invoice disclaimer.
        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(
            colors.HexColor("#64748B")
        )

        canvas.drawString(
            doc.leftMargin,
            17 * mm,
            "This document is an order invoice generated "
            "from LensMarket records. It is not a GST tax invoice.",
        )

        # Existing brand footer.
        canvas.setFont("Helvetica", 8)

        canvas.drawString(
            doc.leftMargin,
            10 * mm,
            "LensMarket | The Considered Camera Store",
        )

        canvas.drawRightString(
            A4[0] - doc.rightMargin,
            10 * mm,
            f"Page {doc.page}",
        )

        canvas.restoreState()

    document.build(
            story,
            onFirstPage=draw_footer,
            onLaterPages=draw_footer,
        )

    buffer.seek(0)

    return buffer
