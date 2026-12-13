"""Transactional email through the user's own Resend account."""
import html
import logging
import os

import httpx

from email_guard import _assert_safe_email

log = logging.getLogger("zephyr.email")


class EmailError(Exception):
    pass


def sender() -> str:
    # `or`, not a get() default: an empty RESEND_FROM= line in .env must still fall back to the test sender.
    return os.environ.get("RESEND_FROM", "").strip() or "Zephyr <onboarding@resend.dev>"


def app_url(request=None) -> str:
    """Public base URL for email links: the host this request was served on (the ingress only routes the app's
    own domains here), never a caller-supplied Origin. Falls back to PUBLIC_APP_URL for local/internal calls."""
    configured = (os.environ.get("PUBLIC_APP_URL") or "").strip().rstrip("/")
    if configured.lower().startswith("https://"):
        # An explicit public https URL wins: behind a tunnel the API and the web app live on different hosts.
        return configured
    host = ""
    if request is not None:
        host = (request.headers.get("host") or "").split(",")[0].strip().lower()
    if host and not host.startswith(("localhost", "127.0.0.1", "0.0.0.0")) and ":" not in host:
        return f"https://{host}"
    return (os.environ.get("PUBLIC_APP_URL") or "").rstrip("/")


def resolve_recipient(real_email: str | None) -> str:
    """Without a verified Resend domain, Resend only delivers to the account owner's inbox.
    EMAIL_SANDBOX_INBOX routes every email there until a domain is verified."""
    sandbox = os.environ.get("EMAIL_SANDBOX_INBOX", "").strip()
    return sandbox or (real_email or "")


async def send_email(to: str, subject: str, html_body: str, text: str, idempotency_key: str | None = None) -> str:
    if not to:
        raise EmailError("No deliverable inbox is configured")
    _assert_safe_email(subject, html_body)
    key = os.environ.get("RESEND_API_KEY", "")
    if not key:
        raise EmailError("Email isn't configured")
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "zephyr/1.0"}
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key[:250]
    try:
        async with httpx.AsyncClient(timeout=15) as c:
            r = await c.post("https://api.resend.com/emails", headers=headers,
                             json={"from": sender(), "to": [to], "subject": subject, "html": html_body, "text": text})
    except httpx.HTTPError as e:
        raise EmailError("Email service unreachable") from e
    if r.status_code >= 300:
        log.warning("Resend rejected: %s %s", r.status_code, r.text[:200])
        if r.status_code == 429:
            raise EmailError("Email rate limit reached — try again shortly")
        if r.status_code in (401, 403):
            raise EmailError("Email provider rejected the send (check the Resend key or domain)")
        raise EmailError("Email provider rejected the send")
    return r.json().get("id", "")


def _shell(inner: str, footer: str) -> str:
    return f"""<!doctype html><html><body style="margin:0;padding:0;background:#0A0A0A;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0A;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="440" cellpadding="0" cellspacing="0" style="max-width:440px;width:100%;background:#14171A;border:1px solid #2A2E33;border-radius:14px;">
<tr><td style="padding:32px 28px;font-family:Arial,Helvetica,sans-serif;color:#FFFFFF;text-align:center;">
<div style="font-size:20px;font-weight:700;letter-spacing:0.5px;margin-bottom:22px;">Zephyr</div>
{inner}
</td></tr></table>
<div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#6B7078;margin-top:16px;">{footer}</div>
</td></tr></table></body></html>"""


def partnership_email(*, artist_name: str, brand_name: str, campaign_name: str, fit_score: int, code: str,
                      vault_url: str, intended_for: str | None) -> tuple[str, str, str]:
    a, b, c, k = (html.escape(x or "") for x in (artist_name, brand_name, campaign_name, code))
    note = ""
    if intended_for:
        note = (f'<div style="font-size:11px;color:#8A8F96;margin-top:18px;">Delivery preview — this offer is for '
                f'{html.escape(intended_for)}.</div>')
    inner = f"""
<div style="font-size:22px;line-height:1.3;margin-bottom:4px;">You've been matched</div>
<div style="font-size:16px;color:#D4D7DB;">with {b}</div>
<div style="font-size:13px;color:#8A8F96;margin:4px 0 22px;">{c}</div>
<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto 18px;"><tr>
<td width="96" height="96" align="center" valign="middle" style="width:96px;height:96px;border-radius:48px;background:#C9A227;color:#0A0A0A;">
<div style="font-size:36px;font-weight:800;line-height:1;">{int(fit_score)}</div>
<div style="font-size:9px;font-weight:800;letter-spacing:1.2px;margin-top:2px;">FIT SCORE</div></td></tr></table>
<div style="font-size:14px;color:#D4D7DB;margin-bottom:6px;">Hi {a}, your partnership code is</div>
<div style="display:inline-block;font-family:'Courier New',monospace;font-size:16px;background:#202328;border:1px solid #2F3338;border-radius:6px;padding:6px 12px;color:#FFFFFF;margin-bottom:24px;">{k}</div>
<div><a href="{vault_url}" style="display:inline-block;background:#22C55E;color:#052E16;text-decoration:none;font-weight:700;font-size:14px;padding:11px 22px;border-radius:8px;">Open your partnership vault</a></div>
<div style="font-size:12px;color:#8A8F96;margin-top:16px;">Accept or decline the offer from your vault.</div>
{note}"""
    subject = f"You've been matched with {brand_name} — partnership code {code}"
    text = (f"Hi {artist_name}, you've been matched with {brand_name} for {campaign_name} (Fit Score {fit_score}). "
            f"Your partnership code is {code}. Accept or decline here: {vault_url}")
    return subject, _shell(inner, "Zephyr · sent because a brand sent you a partnership offer"), text


def reset_email(*, name: str, reset_url: str) -> tuple[str, str, str]:
    inner = f"""
<div style="font-size:20px;margin-bottom:10px;">Reset your password</div>
<div style="font-size:14px;color:#D4D7DB;margin-bottom:22px;">Hi {html.escape(name or 'there')}, use the button below to choose a new password. The link expires in one hour.</div>
<div><a href="{reset_url}" style="display:inline-block;background:#22C55E;color:#052E16;text-decoration:none;font-weight:700;font-size:14px;padding:11px 22px;border-radius:8px;">Choose a new password</a></div>
<div style="font-size:12px;color:#8A8F96;margin-top:16px;">If you didn't ask for this, you can ignore this email.</div>"""
    return ("Reset your Zephyr password", _shell(inner, "Zephyr · account security"),
            f"Reset your Zephyr password: {reset_url}")


def response_email(*, brand_contact: str, artist_name: str, campaign_name: str, accepted: bool,
                   campaigns_url: str) -> tuple[str, str, str]:
    verb = "accepted" if accepted else "declined"
    inner = f"""
<div style="font-size:20px;margin-bottom:10px;">{html.escape(artist_name)} {verb} your offer</div>
<div style="font-size:14px;color:#D4D7DB;margin-bottom:22px;">Hi {html.escape(brand_contact or 'there')}, {html.escape(artist_name)} {verb} the partnership for {html.escape(campaign_name)}.</div>
<div><a href="{campaigns_url}" style="display:inline-block;background:#22C55E;color:#052E16;text-decoration:none;font-weight:700;font-size:14px;padding:11px 22px;border-radius:8px;">Open campaigns</a></div>"""
    return (f"{artist_name} {verb} your partnership offer", _shell(inner, "Zephyr · partnership updates"),
            f"{artist_name} {verb} the partnership for {campaign_name}. {campaigns_url}")
