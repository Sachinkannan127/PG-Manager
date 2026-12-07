import logging
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional
from app.core.config import settings

logger = logging.getLogger("emails")


class EmailService:
    def __init__(self):
        self.backend = settings.EMAIL_BACKEND

    async def send_email(
        self,
        to_email: str,
        subject: str,
        body_text: str,
        body_html: Optional[str] = None,
    ) -> bool:
        if self.backend == "console":
            print("\n" + "=" * 60)
            print(f"📧 [DEV EMAIL CONSOLE] To: {to_email}")
            print(f"Subject: {subject}")
            print("-" * 60)
            print(body_text)
            print("=" * 60 + "\n")
            return True

        # SMTP Backend
        if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
            logger.warning("SMTP credentials not configured. Email suppressed.")
            return False

        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = settings.EMAIL_FROM
            msg["To"] = to_email

            part1 = MIMEText(body_text, "plain")
            msg.attach(part1)

            if body_html:
                part2 = MIMEText(body_html, "html")
                msg.attach(part2)

            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.sendmail(settings.EMAIL_FROM, to_email, msg.as_string())

            logger.info(f"Email sent successfully to {to_email}")
            return True
        except Exception as e:
            logger.error(f"Failed to send email to {to_email}: {e}")
            return False

    async def send_due_reminder(
        self,
        tenant_name: str,
        to_email: str,
        property_name: str,
        amount_rupees: float,
        due_date_str: str,
        reminder_type: str,
    ) -> bool:
        subject_map = {
            "before_due": f"Upcoming Rent Reminder: {property_name}",
            "due_day": f"Rent Due Today: {property_name}",
            "overdue": f"URGENT: Overdue Rent Notice - {property_name}",
        }
        subject = subject_map.get(reminder_type, f"Rent Notice - {property_name}")

        body = (
            f"Dear {tenant_name},\n\n"
            f"This is a reminder regarding your rent payment for {property_name}.\n"
            f"Amount Due: ₹{amount_rupees:,.2f}\n"
            f"Due Date: {due_date_str}\n\n"
            f"Please log in to your tenant portal to complete the payment online.\n\n"
            f"Thank you,\n"
            f"Management"
        )
        return await self.send_email(to_email=to_email, subject=subject, body_text=body)


email_service = EmailService()

