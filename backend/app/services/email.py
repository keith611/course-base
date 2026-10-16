"""Email service abstraction.

In dev mode (or whenever no real provider is configured) emails are logged
to the console instead of sent, so the full purchase flow can be exercised
without email credentials. Swap EMAIL_PROVIDER to "sendgrid" or "smtp" and
set the matching credentials to send real email — calling code never
changes.
"""
import logging

from app.config import get_settings

settings = get_settings()
logger = logging.getLogger("coursebase.email")


def _send_console(to: str, subject: str, body: str) -> None:
    logger.info("---- DEV EMAIL ----\nTo: %s\nSubject: %s\n\n%s\n-------------------", to, subject, body)


def _send_sendgrid(to: str, subject: str, body: str) -> None:
    if not settings.sendgrid_api_key:
        raise RuntimeError("SENDGRID_API_KEY is not configured")
    import httpx

    httpx.post(
        "https://api.sendgrid.com/v3/mail/send",
        headers={"Authorization": f"Bearer {settings.sendgrid_api_key}"},
        json={
            "personalizations": [{"to": [{"email": to}]}],
            "from": {"email": settings.email_from},
            "subject": subject,
            "content": [{"type": "text/plain", "value": body}],
        },
        timeout=10,
    ).raise_for_status()


def _send_smtp(to: str, subject: str, body: str) -> None:
    import smtplib
    from email.mime.text import MIMEText

    if not settings.smtp_host:
        raise RuntimeError("SMTP_HOST is not configured")

    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = settings.email_from
    msg["To"] = to

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as server:
        server.starttls()
        if settings.smtp_username:
            server.login(settings.smtp_username, settings.smtp_password)
        server.send_message(msg)


def send_email(to: str, subject: str, body: str) -> None:
    provider = settings.email_provider
    if provider == "sendgrid":
        _send_sendgrid(to, subject, body)
    elif provider == "smtp":
        _send_smtp(to, subject, body)
    else:
        _send_console(to, subject, body)


# --- Templated sends used by the app -----------------------------------------

def send_purchase_receipt(to: str, document_title: str, amount: float, currency: str, access_url: str) -> None:
    send_email(
        to,
        f"Your receipt for {document_title}",
        f"Thanks for your purchase!\n\n"
        f"Document: {document_title}\nAmount: {currency} {amount:.2f}\n\n"
        f"Access your document here: {access_url}\n\n"
        f"This link will expire — if it stops working, request a new one from the Recover Purchases page.",
    )


def send_payment_failed(to: str, document_title: str) -> None:
    send_email(
        to,
        "Your payment did not go through",
        f"Your payment for '{document_title}' could not be completed. "
        f"No charge was made. You can try again anytime.",
    )


def send_recovery_link(to: str, recovery_url: str) -> None:
    send_email(
        to,
        "Recover your Coursebase purchases",
        f"Use this link to access your past purchases: {recovery_url}\n\n"
        f"This link expires shortly for your security. If you didn't request this, you can ignore this email.",
    )
