import calendar
from datetime import date, datetime, timezone
from typing import Optional


def get_days_in_month(year: int, month: int) -> int:
    return calendar.monthrange(year, month)[1]


def calculate_due_date(year: int, month: int, due_day: int) -> datetime:
    """Due date = min(due_day, days in month) at 23:59:59 UTC."""
    max_days = get_days_in_month(year, month)
    actual_day = min(due_day, max_days)
    return datetime(year, month, actual_day, 23, 59, 59, tzinfo=timezone.utc)


def calculate_prorated_rent(monthly_rent: int, move_in_date: date) -> int:
    """
    If move-in is mid-month, prorates the rent for remaining days in the month (including move-in day).
    Rent is in paise (integers).
    """
    year = move_in_date.year
    month = move_in_date.month
    total_days = get_days_in_month(year, month)
    remaining_days = total_days - move_in_date.day + 1

    if remaining_days >= total_days:
        return monthly_rent

    # Prorate accurately: round to nearest paise integer
    return int(round((monthly_rent * remaining_days) / total_days))


def calculate_late_fee(
    due_date: datetime,
    grace_days: int,
    per_day_paise: int,
    current_date: Optional[datetime] = None,
    late_fee_cap: Optional[int] = None,
) -> int:
    """
    Pure function:
    days_late = max(0, today - (due_date + grace_days))
    fee = days_late * per_day, capped if cap exists.
    Always recomputed from dates, never incremented.
    """
    now = current_date or datetime.now(timezone.utc)
    # Compare by calendar dates
    due_date_day = due_date.date() if isinstance(due_date, datetime) else due_date
    now_day = now.date() if isinstance(now, datetime) else now

    # Grace period extends the deadline
    grace_deadline = due_date_day + calendar.datetime.timedelta(days=grace_days)

    if now_day <= grace_deadline:
        return 0

    days_late = (now_day - grace_deadline).days
    if days_late <= 0:
        return 0

    fee = days_late * per_day_paise
    if late_fee_cap is not None and late_fee_cap > 0:
        fee = min(fee, late_fee_cap)

    return fee
