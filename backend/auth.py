"""Supabase Auth: token verification + admin helpers + role guards."""
import asyncio
import logging
import os
import time
import uuid

import httpx
import jwt
from fastapi import Depends, Header, HTTPException
from jwt import PyJWKClient

import db

log = logging.getLogger("zephyr.auth")

_ASYM = ("RS256", "ES256", "ES384", "ES512", "EdDSA")
_jwks: PyJWKClient | None = None
_hs_cache: dict[str, tuple[float, dict]] = {}


def supabase_url() -> str:
    return os.environ["SUPABASE_URL"].rstrip("/")


def _service_headers() -> dict:
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip()
    headers = {"apikey": key, "Content-Type": "application/json"}
    # New secret keys (sb_secret_...) are not JWTs: Supabase rejects them in the Authorization header.
    # Legacy service_role keys are JWTs and still go there too.
    if not key.startswith("sb_"):
        headers["Authorization"] = f"Bearer {key}"
    return headers


def _jwks_client() -> PyJWKClient:
    global _jwks
    if _jwks is None:
        _jwks = PyJWKClient(f"{supabase_url()}/auth/v1/.well-known/jwks.json", cache_jwk_set=True,
                            lifespan=600, timeout=10)
    return _jwks


async def verify_token(token: str) -> dict:
    try:
        alg = jwt.get_unverified_header(token).get("alg")
        if alg in _ASYM:
            key = await asyncio.to_thread(_jwks_client().get_signing_key_from_jwt, token)
            return jwt.decode(token, key.key, algorithms=[alg], audience="authenticated",
                              issuer=f"{supabase_url()}/auth/v1")
        if alg == "HS256":  # legacy projects: let Supabase Auth validate it
            hit = _hs_cache.get(token)
            if hit and hit[0] > time.time():
                return hit[1]
            async with httpx.AsyncClient(timeout=8) as c:
                r = await c.get(f"{supabase_url()}/auth/v1/user",
                                headers={"apikey": os.environ["SUPABASE_ANON_KEY"], "Authorization": f"Bearer {token}"})
            if r.status_code != 200:
                raise ValueError("rejected")
            u = r.json()
            claims = {"sub": u["id"], "email": u.get("email"), "app_metadata": u.get("app_metadata") or {},
                      "user_metadata": u.get("user_metadata") or {}}
            _hs_cache[token] = (time.time() + 60, claims)
            return claims
        raise ValueError("unsupported alg")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired session")


async def get_claims(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Sign in required")
    return await verify_token(authorization.split(" ", 1)[1].strip())


_profile_cache: dict[str, tuple[float, dict]] = {}


def invalidate_profile(user_id: str):
    _profile_cache.pop(str(user_id), None)


def cache_profile(profile: dict):
    _profile_cache[str(profile["id"])] = (time.time() + 20, profile)


async def current_profile(claims: dict = Depends(get_claims)) -> dict:
    hit = _profile_cache.get(claims["sub"])
    if hit and hit[0] > time.time():
        return hit[1]
    uid = uuid.UUID(claims["sub"])
    row = await db.fetchrow("select * from zephyr.profiles where id=$1", uid)
    if row is None:
        # Signed up through another path: build the profile from the server-set app_metadata role only.
        role = (claims.get("app_metadata") or {}).get("role")
        if role not in ("brand", "artist"):
            raise HTTPException(status_code=403, detail="profile_missing")
        email = claims.get("email") or ""
        name = (claims.get("user_metadata") or {}).get("name") or name_from_email(email)
        row = await db.fetchrow(
            "insert into zephyr.profiles (id, name, email, role) values ($1,$2,$3,$4) "
            "on conflict (id) do update set updated_at=now() returning *", uid, name, email, role)
    profile = db.ser(row)
    cache_profile(profile)
    return profile


def require_role(*roles: str):
    async def check(profile: dict = Depends(current_profile)) -> dict:
        if profile["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not available for your account type")
        return profile
    return check


def name_from_email(email: str) -> str:
    local = (email or "").split("@")[0]
    parts = [p for p in local.replace("_", ".").replace("-", ".").replace("+", ".").split(".") if p]
    out = []
    for p in parts[:3]:
        if p.isdigit():
            continue
        out.append(p[0].upper() + "." if len(p) == 1 else p[0].upper() + p[1:].lower())
    return " ".join(out) or "New user"


# ---------- Admin API ----------
async def admin_create_user(email: str, password: str, role: str, name: str) -> dict:
    async with httpx.AsyncClient(timeout=15) as c:
        r = await c.post(f"{supabase_url()}/auth/v1/admin/users", headers=_service_headers(), json={
            "email": email, "password": password, "email_confirm": True,
            "app_metadata": {"role": role}, "user_metadata": {"name": name},
        })
    if r.status_code >= 300:
        body = {}
        try:
            body = r.json()
        except Exception:
            pass
        msg = (body.get("msg") or body.get("message") or body.get("error_description") or "").lower()
        code = (body.get("error_code") or body.get("code") or "")
        if "already" in msg or code in ("email_exists", "user_already_exists") or r.status_code == 422 and "registered" in msg:
            raise HTTPException(status_code=409, detail="An account with this email already exists")
        if "password" in msg:
            raise HTTPException(status_code=400, detail="Password is too weak — use at least 8 characters")
        log.warning("Supabase admin create failed: %s %s", r.status_code, msg[:200])
        raise HTTPException(status_code=502, detail="Couldn't create the account right now")
    data = r.json()
    return data.get("user", data) if "id" not in data else data


async def admin_update_email(user_id: str, email: str):
    async with httpx.AsyncClient(timeout=15) as c:
        r = await c.put(f"{supabase_url()}/auth/v1/admin/users/{user_id}", headers=_service_headers(),
                        json={"email": email, "email_confirm": True})
    if r.status_code >= 300:
        txt = r.text.lower()
        if "already" in txt or "exists" in txt:
            raise HTTPException(status_code=409, detail="That email is already used by another account")
        raise HTTPException(status_code=502, detail="Couldn't update the email right now")


async def admin_recovery_token(email: str) -> str | None:
    async with httpx.AsyncClient(timeout=15) as c:
        r = await c.post(f"{supabase_url()}/auth/v1/admin/generate_link", headers=_service_headers(),
                         json={"type": "recovery", "email": email})
    if r.status_code >= 300:
        log.warning("generate_link failed: %s", r.status_code)
        return None
    data = r.json()
    props = data.get("properties") or data
    return props.get("hashed_token")


# ---------- Storage (avatars) ----------
AVATAR_BUCKET = "zephyr-avatars"


async def ensure_avatar_bucket():
    try:
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(f"{supabase_url()}/storage/v1/bucket/{AVATAR_BUCKET}", headers=_service_headers())
            if r.status_code == 200:
                return
            await c.post(f"{supabase_url()}/storage/v1/bucket", headers=_service_headers(), json={
                "id": AVATAR_BUCKET, "name": AVATAR_BUCKET, "public": True, "file_size_limit": 3 * 1024 * 1024,
                "allowed_mime_types": ["image/png", "image/jpeg", "image/webp", "image/gif"],
            })
    except Exception as e:  # storage is optional for boot
        log.warning("Avatar bucket check failed: %s", type(e).__name__)


async def upload_avatar(user_id: str, data: bytes, content_type: str) -> str:
    ext = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif"}[content_type]
    path = f"{user_id}/{uuid.uuid4().hex[:12]}.{ext}"
    headers = _service_headers()
    headers["Content-Type"] = content_type
    headers["x-upsert"] = "true"
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post(f"{supabase_url()}/storage/v1/object/{AVATAR_BUCKET}/{path}", headers=headers, content=data)
    if r.status_code >= 300:
        log.warning("avatar upload failed: %s %s", r.status_code, r.text[:200])
        raise HTTPException(status_code=502, detail="Couldn't upload the image right now")
    return f"{supabase_url()}/storage/v1/object/public/{AVATAR_BUCKET}/{path}"
