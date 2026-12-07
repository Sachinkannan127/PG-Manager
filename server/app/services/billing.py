import logging
from datetime import datetime, timezone, timedelta
from typing import Optional
from pymongo.errors import DuplicateKeyError

from app.models.invoice import RentInvoice
from app.models.property import Property
from app.models.tenancy import Tenancy
from app.models.user import User
from app.services.emails import email_service
from app.services.late_fee import calculate_due_date, calculate_late_fee

logger = logging.getLogger("billing")


async def generate_monthly_invoices_for_active_tenancies(
    target_year: Optional[int] = None,
    target_month: Optional[int] = None,
) -> int:
    """
    Creates current month's invoice for each active tenancy.
    Upserts / checks (tenancy_id, period_month) to prevent duplicates.
    Reruns are completely idempotent.
    """
    now = datetime.now(timezone.utc)
    year = target_year or now.year
    month = target_month or now.month
    period_str = f"{year:04d}-{month:02d}"

    active_tenancies = await Tenancy.find(
        Tenancy.status == "active",
        Tenancy.deleted_at == None,
    ).to_list()

    created_count = 0
    for tenancy in active_tenancies:
        # Check if invoice already exists for this period
        existing = await RentInvoice.find_one(
            RentInvoice.tenancy_id == tenancy.id,
            RentInvoice.period_month == period_str,
            RentInvoice.deleted_at == None,
        )
        if existing:
            continue

        due_date = calculate_due_date(year, month, tenancy.due_day)

        invoice = RentInvoice(
            tenancy_id=tenancy.id,
            tenant_id=tenancy.tenant_id,
            property_id=tenancy.property_id,
            owner_id=tenancy.owner_id,
            period_month=period_str,
            base_amount=tenancy.monthly_rent,
            late_fee=0,
            paid_amount=0,
            due_date=due_date,
            status="pending",
            reminders_sent=[],
        )
        try:
            await invoice.insert()
            created_count += 1
            logger.info(f"Created invoice for tenancy {tenancy.id} for period {period_str}")
        except DuplicateKeyError:
            # Another process inserted it concurrently
            pass

    return created_count


async def recompute_late_fees_and_statuses(current_time: Optional[datetime] = None) -> int:
    """
    Recomputes late fees for unpaid/partially paid invoices.
    Uses pure function calculate_late_fee.
    Never increments; always recomputed from dates.
    Sets status to 'overdue' if past due_date + grace_days and not fully paid.
    """
    now = current_time or datetime.now(timezone.utc)
    today = now.date()

    unpaid_invoices = await RentInvoice.find(
        {"status": {"$in": ["pending", "partial", "overdue"]}, "deleted_at": None}
    ).to_list()

    updated_count = 0
    # Cache properties to avoid repeated DB lookups
    property_cache = {}

    for inv in unpaid_invoices:
        prop_id = str(inv.property_id)
        if prop_id not in property_cache:
            prop = await Property.get(inv.property_id)
            property_cache[prop_id] = prop
        property_obj = property_cache[prop_id]

        if not property_obj:
            continue

        new_late_fee = calculate_late_fee(
            due_date=inv.due_date,
            grace_days=property_obj.grace_days,
            per_day_paise=property_obj.late_fee_per_day,
            current_date=now,
            late_fee_cap=property_obj.late_fee_cap,
        )

        total_due = inv.base_amount + new_late_fee
        new_status = inv.status

        if inv.paid_amount >= total_due:
            new_status = "paid"
        else:
            grace_deadline = inv.due_date.date() + timedelta(days=property_obj.grace_days)
            if today > grace_deadline:
                new_status = "overdue"
            elif inv.paid_amount > 0:
                new_status = "partial"
            else:
                new_status = "pending"

        if inv.late_fee != new_late_fee or inv.status != new_status:
            inv.late_fee = new_late_fee
            inv.status = new_status
            await inv.save()
            updated_count += 1

    return updated_count


async def process_rent_reminders(current_time: Optional[datetime] = None) -> int:
    """
    Sends email reminders:
    1. 3 days before due date ('before_due')
    2. On the due date ('due_day')
    3. When overdue ('overdue')
    Skip paid invoices. Track reminders_sent list to avoid duplicates.
    """
    now = current_time or datetime.now(timezone.utc)
    today = now.date()

    pending_invoices = await RentInvoice.find(
        {"status": {"$in": ["pending", "partial", "overdue"]}, "deleted_at": None}
    ).to_list()

    reminders_sent_count = 0
    for inv in pending_invoices:
        due_day_date = inv.due_date.date()
        days_until_due = (due_day_date - today).days

        reminder_type_to_send = None
        if days_until_due == 3 and "before_due" not in inv.reminders_sent:
            reminder_type_to_send = "before_due"
        elif days_until_due == 0 and "due_day" not in inv.reminders_sent:
            reminder_type_to_send = "due_day"
        elif days_until_due < 0 and inv.status == "overdue" and "overdue" not in inv.reminders_sent:
            reminder_type_to_send = "overdue"

        if reminder_type_to_send:
            tenant = await User.get(inv.tenant_id)
            property_obj = await Property.get(inv.property_id)
            if tenant and property_obj:
                outstanding_rs = inv.outstanding_amount / 100.0
                sent = await email_service.send_due_reminder(
                    tenant_name=tenant.name,
                    to_email=tenant.email,
                    property_name=property_obj.name,
                    amount_rupees=outstanding_rs,
                    due_date_str=inv.due_date.strftime("%d-%b-%Y"),
                    reminder_type=reminder_type_to_send,
                )
                if sent:
                    inv.reminders_sent.append(reminder_type_to_send)
                    await inv.save()
                    reminders_sent_count += 1

    return reminders_sent_count
