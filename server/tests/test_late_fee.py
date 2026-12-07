from datetime import date, datetime, timezone
from app.services.late_fee import (
    calculate_due_date,
    calculate_late_fee,
    calculate_prorated_rent,
    get_days_in_month,
)


def test_days_in_month():
    assert get_days_in_month(2026, 2) == 28
    assert get_days_in_month(2024, 2) == 29  # leap year
    assert get_days_in_month(2026, 4) == 30  # April
    assert get_days_in_month(2026, 12) == 31


def test_due_date_clamping_for_short_months():
    # 31st due day in a 30-day month (April) clamps to 30th
    due_april = calculate_due_date(2026, 4, 31)
    assert due_april.day == 30
    assert due_april.month == 4

    # 31st due day in February (non-leap year) clamps to 28th
    due_feb = calculate_due_date(2026, 2, 31)
    assert due_feb.day == 28
    assert due_feb.month == 2

    # Normal day (e.g. 5th) remains 5th
    due_normal = calculate_due_date(2026, 5, 5)
    assert due_normal.day == 5


def test_late_fee_on_time():
    # Current date is on or before due date
    due = datetime(2026, 11, 5, 23, 59, 59, tzinfo=timezone.utc)
    curr = datetime(2026, 11, 5, 12, 0, 0, tzinfo=timezone.utc)
    fee = calculate_late_fee(
        due_date=due,
        grace_days=5,
        per_day_paise=5000,
        current_date=curr,
    )
    assert fee == 0


def test_late_fee_within_grace():
    # Due: Nov 5. Grace: 5 days -> deadline is Nov 10.
    # Current: Nov 8 (within grace)
    due = datetime(2026, 11, 5, 23, 59, 59, tzinfo=timezone.utc)
    curr = datetime(2026, 11, 8, 12, 0, 0, tzinfo=timezone.utc)
    fee = calculate_late_fee(
        due_date=due,
        grace_days=5,
        per_day_paise=5000,
        current_date=curr,
    )
    assert fee == 0


def test_late_fee_one_day_past_grace():
    # Due: Nov 5. Grace: 5 days -> deadline Nov 10.
    # Current: Nov 11 (1 day past grace deadline)
    due = datetime(2026, 11, 5, 23, 59, 59, tzinfo=timezone.utc)
    curr = datetime(2026, 11, 11, 10, 0, 0, tzinfo=timezone.utc)
    fee = calculate_late_fee(
        due_date=due,
        grace_days=5,
        per_day_paise=5000,  # ₹50
        current_date=curr,
    )
    assert fee == 5000  # Exactly 1 day * ₹50


def test_late_fee_cap_reached():
    # Due: Nov 5. Grace: 5 days.
    # Current: Dec 5 (25 days past grace).
    # 25 * 5000 = 125,000 paise (₹1,250). Cap is 50,000 paise (₹500).
    due = datetime(2026, 11, 5, 23, 59, 59, tzinfo=timezone.utc)
    curr = datetime(2026, 12, 5, 10, 0, 0, tzinfo=timezone.utc)
    fee = calculate_late_fee(
        due_date=due,
        grace_days=5,
        per_day_paise=5000,
        current_date=curr,
        late_fee_cap=50000,
    )
    assert fee == 50000  # Capped at ₹500


def test_proration_mid_month():
    # Monthly rent: ₹15,000 (1,500,000 paise)
    # Move in: 16th of November (November has 30 days)
    # Remaining days: 30 - 16 + 1 = 15 days (exactly half the month)
    move_in = date(2026, 11, 16)
    prorated = calculate_prorated_rent(1500000, move_in)
    assert prorated == 750000  # Exactly ₹7,500

    # Move in on 1st of month: full rent
    move_in_first = date(2026, 11, 1)
    assert calculate_prorated_rent(1500000, move_in_first) == 1500000
