from typing import List
from pydantic import BaseModel


class DashboardSummary(BaseModel):
    current_month: str
    rent_collected_paise: int
    rent_pending_paise: int
    total_billed_paise: int
    collection_rate_percent: float
    total_beds: int
    occupied_beds: int
    vacant_beds: int
    occupancy_rate_percent: float
    overdue_invoices_count: int
    overdue_tenants_count: int
    open_complaints_count: int


class MonthlyTrend(BaseModel):
    month: str  # "YYYY-MM"
    month_name: str  # "Jun", "Jul", etc.
    collected_paise: int
    pending_paise: int
    total_paise: int


class DashboardTrendResponse(BaseModel):
    trends: List[MonthlyTrend]

