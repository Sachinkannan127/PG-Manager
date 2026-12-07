from datetime import datetime, timezone
from dateutil.relativedelta import relativedelta
from fastapi import APIRouter, Depends

from app.core.database import DatabaseManager
from app.core.deps import get_effective_owner_id, require_role
from app.models.bed import Bed
from app.models.complaint import Complaint
from app.models.invoice import RentInvoice
from app.models.user import User
from app.schemas.dashboard import (
    DashboardSummary,
    DashboardTrendResponse,
    MonthlyTrend,
)

router = APIRouter()


@router.get("/summary", response_model=DashboardSummary)
async def get_dashboard_summary(
    current_user: User = Depends(require_role("owner", "warden", "staff"))
):
    """
    Owner and Warden dashboard summary statistics:
    - Rent collected vs pending for current month
    - Occupancy rate (% of occupied beds)
    - Count of overdue invoices / tenants
    - Count of open / unresolved complaints
    """
    effective_owner_id = get_effective_owner_id(current_user)
    if current_user.role in ("warden", "staff") and not current_user.owner_id:
        primary_owner = await User.find_one(User.role == "owner", User.deleted_at == None)
        if primary_owner:
            effective_owner_id = primary_owner.id
            current_user.owner_id = primary_owner.id
            await current_user.save()
    now = datetime.now(timezone.utc)
    current_month_str = f"{now.year:04d}-{now.month:02d}"

    # Invoices for current month
    month_invoices = await RentInvoice.find(
        RentInvoice.owner_id == effective_owner_id,
        RentInvoice.period_month == current_month_str,
        RentInvoice.deleted_at == None,
    ).to_list()

    collected_paise = sum(inv.paid_amount for inv in month_invoices)
    total_billed_paise = sum(inv.total_amount for inv in month_invoices)
    pending_paise = max(0, total_billed_paise - collected_paise)
    collection_rate = (
        (collected_paise / total_billed_paise * 100.0) if total_billed_paise > 0 else 0.0
    )

    # Overdue count across all invoices
    overdue_invoices = await RentInvoice.find(
        RentInvoice.owner_id == effective_owner_id,
        RentInvoice.status == "overdue",
        RentInvoice.deleted_at == None,
    ).to_list()

    overdue_tenant_ids = {inv.tenant_id for inv in overdue_invoices}

    # Occupancy
    total_beds = await Bed.find(
        Bed.owner_id == effective_owner_id,
        Bed.deleted_at == None,
    ).count()

    occupied_beds = await Bed.find(
        Bed.owner_id == effective_owner_id,
        Bed.status == "occupied",
        Bed.deleted_at == None,
    ).count()

    vacant_beds = max(0, total_beds - occupied_beds)
    occupancy_rate = (occupied_beds / total_beds * 100.0) if total_beds > 0 else 0.0

    # Open / active complaints
    open_complaints_count = await Complaint.find(
        {"owner_id": effective_owner_id, "status": {"$in": ["open", "assigned", "in_progress"]}}
    ).count()

    return DashboardSummary(
        current_month=current_month_str,
        rent_collected_paise=collected_paise,
        rent_pending_paise=pending_paise,
        total_billed_paise=total_billed_paise,
        collection_rate_percent=round(collection_rate, 1),
        total_beds=total_beds,
        occupied_beds=occupied_beds,
        vacant_beds=vacant_beds,
        occupancy_rate_percent=round(occupancy_rate, 1),
        overdue_invoices_count=len(overdue_invoices),
        overdue_tenants_count=len(overdue_tenant_ids),
        open_complaints_count=open_complaints_count,
    )


@router.get("/collection-trend", response_model=DashboardTrendResponse)
async def get_collection_trend(
    current_user: User = Depends(require_role("owner", "warden", "staff"))
):
    """
    6-month collection trend aggregation pipeline:
    Aggregates paid_amount vs outstanding for past 6 months.
    """
    effective_owner_id = get_effective_owner_id(current_user)
    if current_user.role in ("warden", "staff") and not current_user.owner_id:
        primary_owner = await User.find_one(User.role == "owner", User.deleted_at == None)
        if primary_owner:
            effective_owner_id = primary_owner.id
            current_user.owner_id = primary_owner.id
            await current_user.save()
    now = datetime.now(timezone.utc)
    months = []
    for i in range(5, -1, -1):
        dt = now - relativedelta(months=i)
        months.append(f"{dt.year:04d}-{dt.month:02d}")

    client = DatabaseManager.get_client()
    db = client[effective_owner_id and "pg_manager"]

    # MongoDB aggregation pipeline
    pipeline = [
        {
            "$match": {
                "owner_id": effective_owner_id,
                "period_month": {"$in": months},
                "deleted_at": None,
            }
        },
        {
            "$group": {
                "_id": "$period_month",
                "collected": {"$sum": "$paid_amount"},
                "total_base": {"$sum": "$base_amount"},
                "total_late": {"$sum": "$late_fee"},
            }
        },
    ]

    cursor = db.rent_invoices.aggregate(pipeline)
    agg_results = {doc["_id"]: doc async for doc in cursor}

    trends = []
    for m in months:
        dt = datetime.strptime(m, "%Y-%m")
        month_name = dt.strftime("%b %y")

        if m in agg_results:
            doc = agg_results[m]
            col = doc.get("collected", 0)
            tot = doc.get("total_base", 0) + doc.get("total_late", 0)
            pend = max(0, tot - col)
        else:
            col, tot, pend = 0, 0, 0

        trends.append(
            MonthlyTrend(
                month=m,
                month_name=month_name,
                collected_paise=col,
                pending_paise=pend,
                total_paise=tot,
            )
        )

    return DashboardTrendResponse(trends=trends)
