import io
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable


def generate_invoice_receipt_pdf(
    invoice_id: str,
    period_month: str,
    property_name: str,
    property_address: str,
    tenant_name: str,
    tenant_phone: str,
    room_no: str,
    base_amount_paise: int,
    late_fee_paise: int,
    paid_amount_paise: int,
    due_date: datetime,
    status: str,
    payments: list[dict],
) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36,
    )

    styles = getSampleStyleSheet()
    header_style = ParagraphStyle(
        "HeaderTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=colors.HexColor("#1e293b"),
    )
    sub_style = ParagraphStyle(
        "SubTitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#64748b"),
    )
    section_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#0f172a"),
    )
    cell_style = ParagraphStyle(
        "Cell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#334155"),
    )
    cell_bold = ParagraphStyle(
        "CellBold",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#0f172a"),
    )

    elements = []

    # Title & Header
    elements.append(Paragraph("RENT RECEIPT / INVOICE", header_style))
    elements.append(Paragraph(f"{property_name} | {property_address}", sub_style))
    elements.append(Spacer(1, 12))
    elements.append(
        HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#cbd5e1"), spaceAfter=14)
    )

    # Meta Table (2 columns: Invoice Info & Tenant Info)
    meta_data = [
        [
            Paragraph("<b>Invoice Details</b>", section_style),
            Paragraph("<b>Tenant Details</b>", section_style),
        ],
        [
            Paragraph(f"<b>Invoice ID:</b> {invoice_id}", cell_style),
            Paragraph(f"<b>Name:</b> {tenant_name}", cell_style),
        ],
        [
            Paragraph(f"<b>Period:</b> {period_month}", cell_style),
            Paragraph(f"<b>Phone:</b> {tenant_phone}", cell_style),
        ],
        [
            Paragraph(f"<b>Due Date:</b> {due_date.strftime('%d-%b-%Y')}", cell_style),
            Paragraph(f"<b>Room:</b> {room_no}", cell_style),
        ],
        [
            Paragraph(f"<b>Status:</b> {status.upper()}", cell_style),
            Paragraph(
                f"<b>Generated At:</b> {datetime.now().strftime('%d-%b-%Y %H:%M')}", cell_style
            ),
        ],
    ]
    t_meta = Table(meta_data, colWidths=[270, 270])
    t_meta.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(t_meta)
    elements.append(Spacer(1, 16))

    # Breakdown Table
    base_rs = base_amount_paise / 100.0
    late_rs = late_fee_paise / 100.0
    total_rs = (base_amount_paise + late_fee_paise) / 100.0
    paid_rs = paid_amount_paise / 100.0
    balance_rs = max(0.0, total_rs - paid_rs)

    elements.append(Paragraph("<b>Charges Breakdown</b>", section_style))
    elements.append(Spacer(1, 6))

    breakdown_data = [
        [Paragraph("Description", cell_bold), Paragraph("Amount (₹)", cell_bold)],
        [
            Paragraph(f"Monthly Rent ({period_month})", cell_style),
            Paragraph(f"₹ {base_rs:,.2f}", cell_style),
        ],
        [Paragraph("Late Fee / Fines", cell_style), Paragraph(f"₹ {late_rs:,.2f}", cell_style)],
        [
            Paragraph("<b>Total Due</b>", cell_bold),
            Paragraph(f"<b>₹ {total_rs:,.2f}</b>", cell_bold),
        ],
        [
            Paragraph("<b>Amount Paid</b>", cell_bold),
            Paragraph(f"<b>₹ {paid_rs:,.2f}</b>", cell_bold),
        ],
        [
            Paragraph("<b>Outstanding Balance</b>", cell_bold),
            Paragraph(f"<b>₹ {balance_rs:,.2f}</b>", cell_bold),
        ],
    ]

    t_breakdown = Table(breakdown_data, colWidths=[380, 160])
    t_breakdown.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f1f5f9")),
                ("LINEBELOW", (0, 0), (-1, 0), 1, colors.HexColor("#cbd5e1")),
                ("LINEBELOW", (0, 1), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(t_breakdown)
    elements.append(Spacer(1, 18))

    # Payment History
    if payments:
        elements.append(Paragraph("<b>Payment Transactions</b>", section_style))
        elements.append(Spacer(1, 6))
        pay_rows = [
            [
                Paragraph("Date", cell_bold),
                Paragraph("Method", cell_bold),
                Paragraph("Transaction / Reference ID", cell_bold),
                Paragraph("Amount", cell_bold),
            ]
        ]
        for p in payments:
            pay_rows.append(
                [
                    Paragraph(p.get("date", "N/A"), cell_style),
                    Paragraph(str(p.get("method", "N/A")).upper(), cell_style),
                    Paragraph(
                        str(p.get("ref_id") or p.get("payment_id") or "Manual/Cash"), cell_style
                    ),
                    Paragraph(f"₹ {(p.get('amount_paise', 0) / 100.0):,.2f}", cell_style),
                ]
            )

        t_payments = Table(pay_rows, colWidths=[120, 100, 200, 120])
        t_payments.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f8fafc")),
                    ("LINEBELOW", (0, 0), (-1, 0), 1, colors.HexColor("#cbd5e1")),
                    ("LINEBELOW", (0, 1), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                    ("ALIGN", (3, 0), (3, -1), "RIGHT"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(t_payments)

    elements.append(Spacer(1, 30))
    elements.append(
        Paragraph(
            "<i>This is a computer-generated receipt from PG / Hostel Management Application. No physical signature required.</i>",
            sub_style,
        )
    )

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
