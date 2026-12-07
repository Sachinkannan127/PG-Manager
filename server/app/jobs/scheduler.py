import logging
from zoneinfo import ZoneInfo
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from app.core.config import settings
from app.services.billing import (
    generate_monthly_invoices_for_active_tenancies,
    process_rent_reminders,
    recompute_late_fees_and_statuses,
)

logger = logging.getLogger("scheduler")

scheduler = AsyncIOScheduler()


async def run_daily_billing_pipeline():
    logger.info("Starting daily PG billing and invoice automation job...")
    try:
        invoices_created = await generate_monthly_invoices_for_active_tenancies()
        logger.info(f"Daily billing: Created {invoices_created} new invoices")
    except Exception as e:
        logger.error(f"Error in monthly invoice generation: {e}")

    try:
        updated_late_fees = await recompute_late_fees_and_statuses()
        logger.info(f"Daily billing: Updated late fees/status for {updated_late_fees} invoices")
    except Exception as e:
        logger.error(f"Error in late fee recalculation: {e}")

    try:
        reminders_sent = await process_rent_reminders()
        logger.info(f"Daily billing: Sent {reminders_sent} reminder emails")
    except Exception as e:
        logger.error(f"Error in sending rent reminders: {e}")

    logger.info("Daily PG billing job completed successfully.")


def start_scheduler():
    tz = ZoneInfo(settings.TIMEZONE)
    # Cron trigger: 00:10 every day in Asia/Kolkata
    trigger = CronTrigger(hour=0, minute=10, timezone=tz)
    scheduler.add_job(
        run_daily_billing_pipeline,
        trigger=trigger,
        id="daily_pg_billing_job",
        replace_existing=True,
    )
    scheduler.start()
    logger.info(f"APScheduler started. Daily billing job registered at 00:10 {settings.TIMEZONE}.")


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown()
        logger.info("APScheduler stopped.")

