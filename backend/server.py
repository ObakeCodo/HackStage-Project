"""Zephyr API — FastAPI + Supabase (Auth + Postgres `zephyr` schema) + OpenRouter + Resend."""
import asyncio
import logging
import math
import os
import secrets
import time
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Literal, Optional

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from fastapi import APIRouter, BackgroundTasks, Depends, FastAPI, File, HTTPException, Request, UploadFile  # noqa: E402
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator  # noqa: E402
from starlette.middleware.cors import CORSMiddleware  # noqa: E402

import ai_service as ai  # noqa: E402
import auth  # noqa: E402
import db  # noqa: E402
import email_service as mail  # noqa: E402
from constants import (AGE_RANGES, BRAND_EXCLUSIONS, CONTENT_RULES, COUNTRIES, FORMATS, GENDER_SKEWS, GENRES,  # noqa: E402
                       INDUSTRIES, LANGUAGES, OBJECTIVES, OPTIONS, PLATFORMS, SIZE_TIERS)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
log = logging.getLogger("zephyr")

app = FastAPI(title="Zephyr API")
api = APIRouter(prefix="/api")

Brand = Depends(auth.require_role("brand"))
Artist = Depends(auth.require_role("artist"))
AnyUser = Depends(auth.current_profile)

# ---------------- helpers ----------------
_hits: dict[str, list[float]] = {}


def rate_limit(key: str, limit: int, window: float):
    now = time.time()
    arr = [t for t in _hits.get(key, []) if now - t < window]
    if len(arr) >= limit:
        raise HTTPException(status_code=429, detail="Too many attempts — try again in a minute")
    arr.append(now)
    _hits[key] = arr


def client_ip(request: Request) -> str:
    return (request.headers.get("x-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "unknown"))


def U(v) -> uuid.UUID:
    try:
        return v if isinstance(v, uuid.UUID) else uuid.UUID(str(v))
    except (ValueError, TypeError):
        raise HTTPException(status_code=404, detail="Not found")


def mask_email(e: str | None) -> str:
    if not e or "@" not in e:
        return ""
    local, dom = e.split("@", 1)
    return f"{local[0]}{'*' * max(2, len(local) - 1)}@{dom}"


PROFILE_FIELDS = ("id", "name", "email", "company", "industry", "role", "avatar_url", "settings", "setup_complete",
                  "profile_views")


async def fresh(row) -> dict:
    prof = db.ser(row)
    auth.cache_profile(prof)
    return await profile_out(prof)


async def profile_out(p: dict) -> dict:
    out = {k: p.get(k) for k in PROFILE_FIELDS}
    out["needs_setup"] = p["role"] == "artist" and not p.get("setup_complete")
    out["persona"] = None
    if p["role"] == "artist":
        out["persona"] = db.ser(await db.fetchrow("select * from zephyr.artist_personas where artist_id=$1", U(p["id"])))
    return out


# ---------------- models ----------------
class SignupIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    role: Literal["brand", "artist"]


class ForgotIn(BaseModel):
    email: EmailStr


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    company: str = Field(default="", max_length=80)
    industry: Optional[str] = None  # brands only; None keeps the saved value

    @field_validator("industry")
    @classmethod
    def _industry(cls, v):
        if v not in (None, "") and v not in INDUSTRIES:
            raise ValueError("Pick an industry from the list")
        return v


class SettingsIn(BaseModel):
    email_notifications: bool
    compact_table: bool
    currency: Literal["EUR", "RON"]


def _only(allowed, label):
    """Validator: every item must be in `allowed`, no duplicates."""
    def check(v):
        bad = [x for x in v if x not in allowed]
        if bad:
            raise ValueError(f"Unknown {label}: {', '.join(map(str, bad))}")
        if len(set(v)) != len(v):
            raise ValueError(f"Duplicate {label}")
        return v
    return check


class PlatformStat(BaseModel):
    platform: Literal["tiktok", "instagram", "youtube", "spotify"]
    followers: int = Field(ge=0, le=1_000_000_000)


class AudienceIn(BaseModel):
    """Self-reported audience until the creator connects a platform."""
    countries: list[str] = Field(default_factory=list, max_length=5)
    age_ranges: list[str] = Field(default_factory=list, max_length=5)
    gender: Literal["any", "mostly_female", "mostly_male"] = "any"

    _c = field_validator("countries")(classmethod(lambda cls, v: _only(COUNTRIES, "country")(v)))
    _a = field_validator("age_ranges")(classmethod(lambda cls, v: _only(AGE_RANGES, "age range")(v)))


class CreatorExtras(BaseModel):
    platforms: list[PlatformStat] = Field(default_factory=list, max_length=4)
    formats: list[str] = Field(default_factory=list, max_length=len(FORMATS))
    languages: list[str] = Field(default_factory=list, max_length=len(LANGUAGES))
    audience: AudienceIn = Field(default_factory=AudienceIn)

    _f = field_validator("formats")(classmethod(lambda cls, v: _only(FORMATS, "format")(v)))
    _l = field_validator("languages")(classmethod(lambda cls, v: _only(LANGUAGES, "language")(v)))

    @field_validator("platforms")
    @classmethod
    def _unique_platforms(cls, v):
        names = [x.platform for x in v]
        if len(set(names)) != len(names):
            raise ValueError("Each platform can be listed once")
        return v


class SetupIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    genre: str
    audience_size: int = Field(ge=0, le=1_000_000_000)
    engagement_rate: float = Field(ge=0, le=100)
    bio: str = Field(default="", max_length=280)
    location: str = Field(default="", max_length=80)
    extras: Optional[CreatorExtras] = None  # None keeps what is saved


class DeliverableSpec(BaseModel):
    format: str
    count: int = Field(ge=1, le=50)

    _f = field_validator("format")(classmethod(lambda cls, v: _only(FORMATS, "format")([v])[0]))


class BriefCriteria(BaseModel):
    # Step 1: campaign
    description: str = Field(min_length=20, max_length=1500)
    objective: str
    related_categories: list[str] = Field(default_factory=list, max_length=3)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    # Step 2: audience
    countries: list[str] = Field(min_length=1, max_length=10)
    cities: str = Field(default="", max_length=200)
    age_ranges: list[str] = Field(min_length=1, max_length=5)
    gender: Literal["any", "mostly_female", "mostly_male"] = "any"
    languages: list[str] = Field(default_factory=list, max_length=len(LANGUAGES))
    # Step 3: creators and content
    platforms: list[str] = Field(min_length=1, max_length=4)
    deliverables: list[DeliverableSpec] = Field(min_length=1, max_length=8)
    creators_wanted: int = Field(default=1, ge=1, le=50)
    size_tiers: list[str] = Field(min_length=1, max_length=5)
    budget_per_creator: Optional[float] = Field(default=None, gt=0, le=1_000_000_000)
    min_engagement: Optional[float] = Field(default=None, ge=0, le=100)
    paid_ads: bool = False
    exclusivity: str = Field(default="", max_length=200)
    content_rules: list[str] = Field(default_factory=list, max_length=len(CONTENT_RULES))
    must_haves: str = Field(default="", max_length=500)

    _o = field_validator("objective")(classmethod(lambda cls, v: _only(OBJECTIVES, "objective")([v])[0]))
    _rc = field_validator("related_categories")(classmethod(lambda cls, v: _only(GENRES, "category")(v)))
    _co = field_validator("countries")(classmethod(lambda cls, v: _only(COUNTRIES, "country")(v)))
    _ag = field_validator("age_ranges")(classmethod(lambda cls, v: _only(AGE_RANGES, "age range")(v)))
    _la = field_validator("languages")(classmethod(lambda cls, v: _only(LANGUAGES, "language")(v)))
    _pl = field_validator("platforms")(classmethod(lambda cls, v: _only(PLATFORMS, "platform")(v)))
    _st = field_validator("size_tiers")(classmethod(lambda cls, v: _only(list(SIZE_TIERS), "size tier")(v)))
    _cr = field_validator("content_rules")(classmethod(lambda cls, v: _only(CONTENT_RULES, "content rule")(v)))

    @model_validator(mode="after")
    def _dates(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("The end date must be on or after the start date")
        return self


class BriefIn(BaseModel):
    goal: str = Field(min_length=3, max_length=120)  # campaign name
    budget: float = Field(gt=0, le=1_000_000_000)
    target_genre: str  # main category
    target_audience_size: Optional[int] = Field(default=None, ge=0, le=1_000_000_000)
    industry: Optional[str] = None  # saved to the brand profile when given
    criteria: Optional[BriefCriteria] = None  # None: the old 4-field brief

    @model_validator(mode="after")
    def _shape(self):
        if self.criteria is None and self.target_audience_size is None:
            raise ValueError("Enter the minimum audience size")
        if self.industry not in (None, "") and self.industry not in INDUSTRIES:
            raise ValueError("Pick an industry from the list")
        if self.criteria and self.criteria.budget_per_creator and self.criteria.budget_per_creator > self.budget:
            raise ValueError("The budget per creator can't be more than the total budget")
        return self


class CampaignPatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    budget: Optional[float] = Field(default=None, ge=0, le=1_000_000_000)
    stage: Optional[Literal["prospecting", "in_progress", "live", "completed"]] = None


class SocialIn(BaseModel):
    connected: bool


SOCIAL_PLATFORMS = ("tiktok", "youtube", "instagram", "spotify")


class VaultRespond(BaseModel):
    action: Literal["accept", "decline"]


# ---------------- lifecycle ----------------
@app.on_event("startup")
async def startup():
    await db.init_pool()
    await auth.ensure_avatar_bucket()


@app.on_event("shutdown")
async def shutdown():
    await db.close_pool()


# ---------------- public ----------------
@api.get("/")
async def root():
    return {"app": "zephyr", "ok": True}


@api.get("/health")
async def health():
    ok = await db.fetchval("select 1")
    return {"ok": ok == 1}


@api.get("/config")
async def config():
    return {"supabase_url": auth.supabase_url(), "supabase_anon_key": os.environ.get("SUPABASE_ANON_KEY", ""),
            "genres": GENRES, "options": OPTIONS}


@api.get("/genres")
async def genres():
    return GENRES


# ---------------- auth ----------------
@api.post("/auth/signup")
async def signup(body: SignupIn, request: Request):
    rate_limit(f"signup:{client_ip(request)}", 8, 600)
    email = body.email.lower().strip()
    name = auth.name_from_email(email)
    user = await auth.admin_create_user(email, body.password, body.role, name)
    await db.execute(
        "insert into zephyr.profiles (id, name, email, role) values ($1,$2,$3,$4) on conflict (id) do nothing",
        U(user["id"]), name, email, body.role)
    return {"ok": True, "role": body.role}


class CompleteProfileIn(BaseModel):
    role: Literal["brand", "artist"]


@api.post("/auth/complete-profile")
async def complete_profile(body: CompleteProfileIn, request: Request, claims: dict = Depends(auth.get_claims)):
    """Finish setup for a signed-in account that has no Zephyr profile yet.

    Only the verified token's own account is touched, and the role is the one the user picks.
    """
    rate_limit(f"complete:{client_ip(request)}", 10, 600)
    uid = U(claims["sub"])
    existing = await db.fetchrow("select * from zephyr.profiles where id=$1", uid)
    if existing is not None:
        return await profile_out(db.ser(existing))
    email = (claims.get("email") or "").lower()
    name = (claims.get("user_metadata") or {}).get("name") or auth.name_from_email(email)
    row = await db.fetchrow(
        "insert into zephyr.profiles (id, name, email, role) values ($1,$2,$3,$4) "
        "on conflict (id) do update set updated_at=now() returning *", uid, name, email, body.role)
    auth.invalidate_profile(str(uid))
    return await profile_out(db.ser(row))


@api.post("/auth/forgot")
async def forgot(body: ForgotIn, request: Request):
    email = body.email.lower().strip()
    rate_limit(f"forgot:{email}", 1, 60)
    rate_limit(f"forgot-ip:{client_ip(request)}", 6, 600)
    row = await db.fetchrow("select * from zephyr.profiles where lower(email)=$1", email)
    if row:
        token = await auth.admin_recovery_token(email)
        if token:
            url = f"{mail.app_url(request)}/reset-password/?token_hash={token}&type=recovery"
            subject, html_body, text = mail.reset_email(name=row["name"], reset_url=url)
            try:
                await mail.send_email(mail.resolve_recipient(email), subject, html_body, text)
            except mail.EmailError as e:
                log.warning("reset email failed: %s", e)
    return {"ok": True}  # never reveal whether the account exists


# ---------------- me ----------------
@api.get("/me")
async def me(p: dict = AnyUser):
    return await profile_out(p)


@api.put("/me")
async def update_me(body: ProfileIn, p: dict = AnyUser):
    email = body.email.lower().strip()
    if email != (p.get("email") or "").lower():
        await auth.admin_update_email(p["id"], email)
    row = await db.fetchrow(
        "update zephyr.profiles set name=$2, email=$3, company=$4, industry=coalesce($5, industry), updated_at=now() "
        "where id=$1 returning *", U(p["id"]), body.name.strip(), email, body.company.strip(), body.industry)
    return await fresh(row)


@api.put("/me/settings")
async def update_settings(body: SettingsIn, p: dict = AnyUser):
    row = await db.fetchrow("update zephyr.profiles set settings=$2, updated_at=now() where id=$1 returning *",
                            U(p["id"]), body.model_dump())
    return await fresh(row)


@api.post("/me/avatar")
async def upload_avatar(file: UploadFile = File(...), p: dict = AnyUser):
    if file.content_type not in ("image/png", "image/jpeg", "image/webp", "image/gif"):
        raise HTTPException(status_code=400, detail="Use a PNG, JPG, WEBP or GIF image")
    data = await file.read()
    if len(data) > 3 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be under 3 MB")
    url = await auth.upload_avatar(p["id"], data, file.content_type)
    row = await db.fetchrow("update zephyr.profiles set avatar_url=$2, updated_at=now() where id=$1 returning *",
                            U(p["id"]), url)
    return await fresh(row)


# ---------------- artist one-time setup ----------------
@api.get("/artist/setup")
async def get_setup(p: dict = Artist):
    persona = await db.fetchrow("select * from zephyr.artist_personas where artist_id=$1", U(p["id"]))
    return {"name": p["name"], "persona": db.ser(persona), "genres": GENRES, "options": OPTIONS}


@api.put("/artist/setup")
async def put_setup(body: SetupIn, p: dict = Artist):
    if body.genre not in GENRES:
        raise HTTPException(status_code=400, detail="Pick a genre from the list")
    aid = U(p["id"])
    await db.execute(
        "insert into zephyr.artist_personas (artist_id, genre, audience_size, engagement_rate, bio, location, extras) "
        "values ($1,$2,$3,$4,$5,$6,coalesce($7::jsonb,'{}'::jsonb)) on conflict (artist_id) do update set "
        "genre=excluded.genre, audience_size=excluded.audience_size, engagement_rate=excluded.engagement_rate, "
        "bio=excluded.bio, location=excluded.location, "
        "extras=coalesce($7::jsonb, zephyr.artist_personas.extras), updated_at=now()",
        aid, body.genre, body.audience_size, round(body.engagement_rate, 2), body.bio.strip(), body.location.strip(),
        body.extras.model_dump() if body.extras else None)
    row = await db.fetchrow(
        "update zephyr.profiles set name=$2, setup_complete=true, updated_at=now() where id=$1 returning *",
        aid, body.name.strip())
    return await fresh(row)


# ---------------- Fit Score computation (background) ----------------
async def score_brief(brief_id: uuid.UUID, only: list[uuid.UUID] | None = None):
    try:
        brief = db.ser(await db.fetchrow("select * from zephyr.briefs where id=$1", brief_id))
        if not brief:
            return
        rows = await db.fetch(
            "select m.id, m.artist_id, ap.genre, ap.audience_size, ap.engagement_rate, ap.demographics, "
            "ap.past_campaigns, ap.bio, ap.location, ap.extras, "
            "coalesce(cp.rate_card, '[]'::jsonb) as rate_card, coalesce(cp.brand_exclusions, '[]'::jsonb) as brand_exclusions, "
            "coalesce((select array_agg(sa.platform) from zephyr.social_accounts sa "
            "          where sa.profile_id=m.artist_id and sa.connected), '{}') as connected, "
            "(select jsonb_build_object('total', count(*), 'accepted', count(*) filter (where pc.status='accepted')) "
            "   from zephyr.partnership_codes pc join zephyr.matches m2 on m2.id=pc.match_id "
            "   where m2.artist_id=m.artist_id) as offer_stats, "
            "(select count(*) from zephyr.deliverables d where d.artist_id=m.artist_id "
            "   and d.status in ('submitted','approved')) as deliverables_submitted "
            "from zephyr.matches m join zephyr.profiles p on p.id=m.artist_id "
            "join zephyr.artist_personas ap on ap.artist_id=m.artist_id "
            "left join zephyr.creator_preferences cp on cp.profile_id=m.artist_id "
            "where m.brief_id=$1 and m.score_state='computing' and ($2::uuid[] is null or m.id = any($2::uuid[])) "
            "order by p.name", brief_id, only)
        items = db.ser_all(rows)
        for i in range(0, len(items), ai.SCORE_BATCH):
            chunk = items[i:i + ai.SCORE_BATCH]
            ids = [U(r["id"]) for r in chunk]
            try:
                scores, model = await ai.score_artists(brief, chunk)
                async with db.pool.acquire() as c:
                    for r in chunk:
                        s = scores[r["artist_id"]]
                        await c.execute(
                            "update zephyr.matches set fit_score=$2, reason=$3, criteria_scores=$5::jsonb, "
                            "score_state='ready', score_model=$4, updated_at=now() where id=$1",
                            U(r["id"]), s["fit_score"], s["reason"], model, s["criteria_scores"])
            except ai.AIUnavailable:
                await db.execute("update zephyr.matches set score_state='error', updated_at=now() where id = any($1::uuid[])", ids)
    except Exception:
        log.exception("score_brief crashed")
        await db.execute("update zephyr.matches set score_state='error', updated_at=now() "
                         "where brief_id=$1 and score_state='computing'", brief_id)


def _candidate_rank(target_genre: str, target_size: int):
    """Old 4-field briefs: same category first, then audience size closest to the target."""
    def rank(r):
        g = 0 if (r["genre"] or "").lower() == target_genre.lower() else 1
        size = max(1, r["audience_size"] or 1)
        return (g, abs(math.log(size) - math.log(max(1, target_size or 1))))
    return rank


OVER_BUDGET_FACTOR = 1.5  # a creator whose cheapest rate is above 1.5x the per-creator budget is filtered out
MAX_CANDIDATES = 24       # shortlist size sent to Gemini


def _in_tiers(size: int, tiers: list[str]) -> bool:
    for t in tiers:
        lo, hi = SIZE_TIERS[t]
        if size >= lo and (hi is None or size < hi):
            return True
    return False


def _creator_platforms(c: dict) -> set[str]:
    listed = {x.get("platform") for x in (c.get("extras") or {}).get("platforms") or []}
    return {x for x in listed | set(c.get("connected") or []) if x}


def _min_rate(c: dict) -> Optional[float]:
    prices = []
    for row in c.get("rate_card") or []:
        try:
            v = float(row.get("price"))
        except (TypeError, ValueError, AttributeError):
            continue
        if v > 0:
            prices.append(v)
    return min(prices) if prices else None


def hard_filter(candidates: list[dict], criteria: Optional[dict], budget: float, industry: str):
    """Drop creators who can't take the campaign. Returns (kept, {reason: count}).

    Only known conflicts filter someone out. Missing data (no platforms listed, no rate card) keeps the creator,
    and Gemini scores that criterion lower instead.
    """
    kept, out = [], {}

    def drop(reason):
        out[reason] = out.get(reason, 0) + 1

    per_creator = None
    if criteria:
        per_creator = criteria.get("budget_per_creator") or budget / max(1, criteria.get("creators_wanted") or 1)
    for c in candidates:
        if c.get("available") is False:
            drop("unavailable")
            continue
        if industry and industry in (c.get("brand_exclusions") or []):
            drop("excludes_industry")
            continue
        if criteria:
            if not _in_tiers(c.get("audience_size") or 0, criteria["size_tiers"]):
                drop("size_tier")
                continue
            plats = _creator_platforms(c)
            if plats and not plats & set(criteria["platforms"]):
                drop("platform")
                continue
            if criteria.get("min_engagement") is not None and float(c.get("engagement_rate") or 0) < criteria["min_engagement"]:
                drop("engagement")
                continue
            rate = _min_rate(c)
            if rate is not None and rate > OVER_BUDGET_FACTOR * per_creator:
                drop("over_budget")
                continue
        kept.append(c)
    return kept, out


def _criteria_rank(main: str, related: list[str]):
    """Wizard briefs: main category, then related categories, then higher engagement."""
    main_l, rel_l = main.lower(), {x.lower() for x in related}

    def rank(r):
        g = (r["genre"] or "").lower()
        cat = 0 if g == main_l else 1 if g in rel_l else 2
        return (cat, -float(r.get("engagement_rate") or 0))
    return rank


# ---------------- briefs ----------------
@api.post("/briefs")
async def create_brief(body: BriefIn, bg: BackgroundTasks, p: dict = Brand):
    if body.target_genre not in GENRES:
        raise HTTPException(status_code=400, detail="Pick a category from the list")
    rate_limit(f"brief:{p['id']}", 10, 600)
    brand_id = U(p["id"])
    criteria = body.criteria.model_dump(mode="json") if body.criteria else None
    industry = body.industry if body.industry is not None else (p.get("industry") or "")
    if criteria:
        target_size = min(SIZE_TIERS[t][0] for t in criteria["size_tiers"])
    else:
        target_size = body.target_audience_size
    rows = db.ser_all(await db.fetch(
        "select ap.artist_id, ap.genre, ap.audience_size, ap.engagement_rate, ap.available, ap.extras, "
        "coalesce(cp.brand_exclusions, '[]'::jsonb) as brand_exclusions, coalesce(cp.rate_card, '[]'::jsonb) as rate_card, "
        "coalesce((select array_agg(sa.platform) from zephyr.social_accounts sa "
        "          where sa.profile_id=ap.artist_id and sa.connected), '{}') as connected "
        "from zephyr.artist_personas ap join zephyr.profiles pr on pr.id=ap.artist_id "
        "left join zephyr.creator_preferences cp on cp.profile_id=ap.artist_id "
        "where pr.role='artist' and pr.setup_complete"))
    considered = len(rows)
    candidates, filtered_out = hard_filter(rows, criteria, body.budget, industry)
    if criteria:
        candidates.sort(key=_criteria_rank(body.target_genre, criteria["related_categories"]))
    else:
        candidates.sort(key=_candidate_rank(body.target_genre, target_size))
    candidates = candidates[:MAX_CANDIDATES]
    async with db.pool.acquire() as c:
        async with c.transaction():
            if body.industry is not None:
                await c.execute("update zephyr.profiles set industry=$2, updated_at=now() where id=$1",
                                brand_id, body.industry)
            brief = await c.fetchrow(
                "insert into zephyr.briefs (brand_id, goal, budget, target_genre, target_audience_size, criteria) "
                "values ($1,$2,$3,$4,$5,$6::jsonb) returning *", brand_id, body.goal.strip(), body.budget,
                body.target_genre, target_size, {**(criteria or {}), "industry": industry} if criteria else {})
            camp_id = await c.fetchval(
                "insert into zephyr.campaigns (brand_id, brief_id, name, budget) values ($1,$2,$3,$4) returning id",
                brand_id, brief["id"], body.goal.strip(), body.budget)
            for a in candidates:
                await c.execute("insert into zephyr.matches (brief_id, artist_id) values ($1,$2) on conflict do nothing",
                                brief["id"], U(a["artist_id"]))
    if body.industry is not None:
        auth.cache_profile({**p, "industry": body.industry})
    bg.add_task(score_brief, brief["id"])
    return {"brief": db.ser(brief), "campaign_id": str(camp_id), "match_count": len(candidates),
            "considered": considered, "filtered_out": filtered_out}


@api.get("/briefs")
async def list_briefs(p: dict = Brand):
    rows = await db.fetch(
        "select b.*, count(m.id) filter (where m.score_state='ready') as scored, count(m.id) as total "
        "from zephyr.briefs b left join zephyr.matches m on m.brief_id=b.id where b.brand_id=$1 "
        "group by b.id order by b.created_at desc", U(p["id"]))
    return db.ser_all(rows)


@api.post("/briefs/{brief_id}/rescore")
async def rescore_brief(brief_id: str, bg: BackgroundTasks, p: dict = Brand):
    bid = U(brief_id)
    owner = await db.fetchval("select brand_id from zephyr.briefs where id=$1", bid)
    if owner is None or str(owner) != p["id"]:
        raise HTTPException(status_code=404, detail="Not found")
    await db.execute("update zephyr.matches set score_state='computing', updated_at=now() "
                     "where brief_id=$1 and score_state='error'", bid)
    bg.add_task(score_brief, bid)
    return {"ok": True}


# ---------------- matches ----------------
async def _brand_match(match_id: str, p: dict) -> dict:
    row = await db.fetchrow(
        "select m.*, b.brand_id, b.goal, b.budget, b.target_genre, b.target_audience_size "
        "from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id where m.id=$1", U(match_id))
    if row is None or str(row["brand_id"]) != p["id"]:
        raise HTTPException(status_code=404, detail="Not found")
    return db.ser(row)


async def _visible_match(match_id: str, p: dict) -> dict:
    row = await db.fetchrow(
        "select m.*, b.brand_id, b.goal, b.budget, b.target_genre, b.target_audience_size "
        "from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id where m.id=$1", U(match_id))
    if row is None:
        raise HTTPException(status_code=404, detail="Not found")
    r = db.ser(row)
    if (p["role"] == "brand" and r["brand_id"] != p["id"]) or (p["role"] == "artist" and r["artist_id"] != p["id"]):
        raise HTTPException(status_code=404, detail="Not found")
    return r


@api.get("/matches")
async def list_matches(brief_id: Optional[str] = None, q: str = "", genre: str = "", available: bool = False,
                       p: dict = AnyUser):
    bid = U(brief_id) if brief_id else None
    ql, gl = q.strip().lower(), genre.strip().lower()
    if p["role"] == "brand":
        rows = db.ser_all(await db.fetch(
            "select m.id, m.brief_id, m.artist_id, m.fit_score, m.status, m.reason, m.score_state, m.updated_at, "
            "p.name, p.avatar_url, ap.genre, ap.available, b.goal as brief_goal, b.created_at as brief_created_at, "
            "pc.status as offer_status from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id "
            "join zephyr.profiles p on p.id=m.artist_id left join zephyr.artist_personas ap on ap.artist_id=m.artist_id "
            "left join zephyr.partnership_codes pc on pc.match_id=m.id "
            "where b.brand_id=$1 and ($2::uuid is null or m.brief_id=$2)", U(p["id"]), bid))
        if bid is None:  # one card per artist: active offers first, else the most recent brief
            best: dict[str, dict] = {}
            for r in rows:
                pri = (1 if r["offer_status"] in ("pending", "accepted") else 0, r["brief_created_at"])
                cur = best.get(r["artist_id"])
                if cur is None or pri > cur["_pri"]:
                    best[r["artist_id"]] = {**r, "_pri": pri}
            rows = [{k: v for k, v in r.items() if k != "_pri"} for r in best.values()]
        if ql:
            rows = [r for r in rows if ql in (r["name"] or "").lower()]
        if gl:
            rows = [r for r in rows if (r["genre"] or "").lower() == gl]
        if available:
            rows = [r for r in rows if r["available"]]
    else:
        rows = db.ser_all(await db.fetch(
            "select m.id, m.brief_id, m.artist_id, m.fit_score, m.status, m.reason, m.score_state, m.updated_at, "
            "coalesce(nullif(bp.company,''), bp.name) as name, bp.avatar_url, b.target_genre as genre, "
            "b.goal as brief_goal, pc.status as offer_status from zephyr.matches m "
            "join zephyr.briefs b on b.id=m.brief_id join zephyr.profiles bp on bp.id=b.brand_id "
            "left join zephyr.partnership_codes pc on pc.match_id=m.id "
            "where m.artist_id=$1 and m.score_state='ready' and ($2::uuid is null or m.brief_id=$2)", U(p["id"]), bid))
        for r in rows:
            r["available"] = r["offer_status"] == "pending"
        if ql:
            rows = [r for r in rows if ql in (r["name"] or "").lower() or ql in (r["brief_goal"] or "").lower()]
        if gl:
            rows = [r for r in rows if (r["genre"] or "").lower() == gl]
        if available:
            rows = [r for r in rows if r["available"]]
    rows.sort(key=lambda r: (r["fit_score"] is None, -(r["fit_score"] or 0), r["name"] or ""))
    brief = None
    if bid:
        b = await db.fetchrow("select id, goal, brand_id from zephyr.briefs where id=$1", bid)
        if b and (p["role"] == "artist" or str(b["brand_id"]) == p["id"]):
            brief = {"id": str(b["id"]), "goal": b["goal"]}
    return {"matches": rows, "brief": brief}


async def _partnership(match_id) -> dict | None:
    pc = await db.fetchrow("select * from zephyr.partnership_codes where match_id=$1", U(match_id))
    if not pc:
        return None
    r = db.ser(pc)
    return {"id": r["id"], "code": r["code"], "status": r["status"], "email_sent_at": r["email_sent_at"],
            "email_to": mask_email(r["email_to"]), "email_error": r["email_error"], "created_at": r["created_at"],
            "responded_at": r["responded_at"],
            "sandboxed": bool(os.environ.get("EMAIL_SANDBOX_INBOX", "").strip())}


@api.get("/matches/{match_id}")
async def match_detail(match_id: str, p: dict = AnyUser):
    m = await _visible_match(match_id, p)
    out = {"match": {k: m.get(k) for k in ("id", "brief_id", "artist_id", "fit_score", "status", "reason",
                                           "score_state", "script_approved", "criteria_scores")},
           "brief": {"id": m["brief_id"], "goal": m["goal"], "budget": m["budget"], "target_genre": m["target_genre"],
                     "target_audience_size": m["target_audience_size"]},
           "has_script": m["script"] is not None}
    if p["role"] == "brand":
        partnership, arow, _ = await asyncio.gather(
            _partnership(match_id),
            db.fetchrow("select p.id, p.name, p.avatar_url, ap.* from zephyr.profiles p "
                        "left join zephyr.artist_personas ap on ap.artist_id=p.id where p.id=$1", U(m["artist_id"])),
            db.execute("update zephyr.profiles set profile_views=profile_views+1 where id=$1", U(m["artist_id"])))
        a = db.ser(arow)
        a["past_campaigns_count"] = len(a.get("past_campaigns") or [])
        out["artist"] = a
        out["partnership"] = partnership
    else:
        partnership, brow = await asyncio.gather(
            _partnership(match_id),
            db.fetchrow("select id, name, company, avatar_url from zephyr.profiles where id=$1", U(m["brand_id"])))
        out["partnership"] = partnership
        b = db.ser(brow)
        out["brand"] = {"id": b["id"], "name": b["company"] or b["name"], "contact": b["name"],
                        "avatar_url": b["avatar_url"]}
    return out


@api.post("/matches/{match_id}/rescore")
async def rescore_match(match_id: str, bg: BackgroundTasks, p: dict = Brand):
    m = await _brand_match(match_id, p)
    if m["score_state"] == "computing":
        return {"ok": True}
    await db.execute("update zephyr.matches set score_state='computing', updated_at=now() where id=$1", U(match_id))
    bg.add_task(score_brief, U(m["brief_id"]), [U(match_id)])
    return {"ok": True}


async def _unique_code() -> str:
    for digits in (4, 4, 4, 4, 5, 5, 6):
        code = f"ZPH-{secrets.randbelow(9 * 10 ** (digits - 1)) + 10 ** (digits - 1)}"
        if not await db.fetchval("select 1 from zephyr.partnership_codes where code=$1", code):
            return code
    return f"ZPH-{secrets.token_hex(4).upper()}"


async def deliver_partnership_email(pc_id: uuid.UUID, base_url: str):
    row = db.ser(await db.fetchrow(
        "select pc.id, pc.code, pc.token, m.fit_score, a.name as artist_name, a.email as artist_email, "
        "b.goal, coalesce(nullif(bp.company,''), bp.name) as brand_name, c.name as campaign_name "
        "from zephyr.partnership_codes pc join zephyr.matches m on m.id=pc.match_id "
        "join zephyr.profiles a on a.id=m.artist_id join zephyr.briefs b on b.id=m.brief_id "
        "join zephyr.profiles bp on bp.id=b.brand_id left join zephyr.campaigns c on c.brief_id=b.id "
        "where pc.id=$1 limit 1", pc_id))
    to = mail.resolve_recipient(row["artist_email"])
    intended = row["artist_email"] if to != row["artist_email"] else None
    subject, html_body, text = mail.partnership_email(
        artist_name=row["artist_name"], brand_name=row["brand_name"], campaign_name=row["campaign_name"] or row["goal"],
        fit_score=row["fit_score"] or 0, code=row["code"], vault_url=f"{base_url}/vault/?t={row['token']}",
        intended_for=intended)
    try:
        provider_id = await mail.send_email(to, subject, html_body, text, idempotency_key=f"pc-{row['id']}-{int(time.time() // 30)}")
        await db.execute("update zephyr.partnership_codes set email_sent_at=now(), email_to=$2, email_provider_id=$3, "
                         "email_error=null where id=$1", pc_id, to, provider_id)
    except (mail.EmailError, ValueError) as e:
        await db.execute("update zephyr.partnership_codes set email_error=$2, email_to=$3 where id=$1",
                         pc_id, str(e)[:200], to or None)


@api.post("/matches/{match_id}/offer")
async def send_offer(match_id: str, request: Request, p: dict = Brand):
    m = await _brand_match(match_id, p)
    if m["score_state"] != "ready":
        raise HTTPException(status_code=409, detail="The Fit Score is still being computed")
    existing = await db.fetchrow("select * from zephyr.partnership_codes where match_id=$1", U(match_id))
    if existing and existing["status"] == "declined":
        raise HTTPException(status_code=409, detail="This artist declined the offer")
    if not existing:
        rate_limit(f"offer:{p['id']}", 20, 600)
        code = await _unique_code()
        async with db.pool.acquire() as c:
            async with c.transaction():
                pc_id = await c.fetchval(
                    "insert into zephyr.partnership_codes (match_id, code, token) values ($1,$2,$3) "
                    "on conflict (match_id) do nothing returning id", U(match_id), code, secrets.token_urlsafe(24))
                if pc_id:
                    await c.execute("update zephyr.matches set status='reviewing', updated_at=now() where id=$1",
                                    U(match_id))
        if pc_id:
            await deliver_partnership_email(pc_id, mail.app_url(request))
    return {"partnership": await _partnership(match_id)}


@api.post("/matches/{match_id}/offer/resend")
async def resend_offer(match_id: str, request: Request, p: dict = Brand):
    await _brand_match(match_id, p)
    pc = await db.fetchrow("select * from zephyr.partnership_codes where match_id=$1", U(match_id))
    if not pc:
        raise HTTPException(status_code=404, detail="No offer has been sent yet")
    if pc["status"] != "pending":
        raise HTTPException(status_code=409, detail="The artist already responded")
    rate_limit(f"resend:{match_id}", 1, 30)
    await deliver_partnership_email(pc["id"], mail.app_url(request))
    return {"partnership": await _partnership(match_id)}


# ---------------- UGC script ----------------
@api.get("/matches/{match_id}/script")
async def get_script(match_id: str, p: dict = AnyUser):
    m = await _visible_match(match_id, p)
    return {"script": m["script"], "approved": m["script_approved"], "model": m["script_model"]}


@api.post("/matches/{match_id}/script")
async def generate_script(match_id: str, p: dict = Brand):
    m = await _brand_match(match_id, p)
    pc = await db.fetchrow("select status from zephyr.partnership_codes where match_id=$1", U(match_id))
    if not pc or pc["status"] != "accepted":
        raise HTTPException(status_code=409, detail="Scripts unlock once the artist accepts the partnership")
    rate_limit(f"script:{p['id']}", 12, 300)
    artist = db.ser(await db.fetchrow(
        "select p.name, ap.genre, ap.location, ap.bio from zephyr.profiles p "
        "left join zephyr.artist_personas ap on ap.artist_id=p.id where p.id=$1", U(m["artist_id"])))
    brand_name = p.get("company") or p.get("name") or "the brand"
    try:
        script, model = await ai.generate_ugc_script(m, artist, brand_name)
    except ai.AIUnavailable:
        raise HTTPException(status_code=503, detail="ai_unavailable")
    await db.execute("update zephyr.matches set script=$2, script_approved=false, script_model=$3, updated_at=now() "
                     "where id=$1", U(match_id), script, model)
    return {"script": script, "approved": False, "model": model}


@api.post("/matches/{match_id}/script/approve")
async def approve_script(match_id: str, p: dict = Brand):
    m = await _brand_match(match_id, p)
    if not m["script"]:
        raise HTTPException(status_code=409, detail="Generate a script first")
    await db.execute("update zephyr.matches set script_approved=true, updated_at=now() where id=$1", U(match_id))
    return {"script": m["script"], "approved": True, "model": m["script_model"]}


# ---------------- campaigns ----------------
@api.get("/campaigns")
async def list_campaigns(p: dict = AnyUser):
    me_id = U(p["id"])
    if p["role"] == "brand":
        camps = db.ser_all(await db.fetch(
            "select c.*, b.goal, b.target_genre, b.target_audience_size from zephyr.campaigns c "
            "left join zephyr.briefs b on b.id=c.brief_id where c.brand_id=$1 order by c.created_at desc", me_id))
    else:
        camps = db.ser_all(await db.fetch(
            "select distinct on (c.id) c.*, b.goal, b.target_genre, b.target_audience_size, "
            "coalesce(nullif(bp.company,''), bp.name) as brand_name, bp.avatar_url as brand_avatar "
            "from zephyr.campaigns c join zephyr.briefs b on b.id=c.brief_id "
            "join zephyr.profiles bp on bp.id=c.brand_id "
            "join zephyr.matches m on m.brief_id=c.brief_id and m.artist_id=$1 "
            "join zephyr.partnership_codes pc on pc.match_id=m.id and pc.status <> 'declined' "
            "order by c.id", me_id))
        camps.sort(key=lambda c: c["created_at"], reverse=True)
    brief_ids = [U(c["brief_id"]) for c in camps if c.get("brief_id")]
    by_brief: dict[str, list[dict]] = {}
    if brief_ids:
        rows = db.ser_all(await db.fetch(
            "select m.id, m.brief_id, m.artist_id, m.fit_score, m.score_state, m.status, m.script is not null as has_script, "
            "m.script_approved, p.name, p.avatar_url, pc.status as offer_status from zephyr.matches m "
            "join zephyr.profiles p on p.id=m.artist_id left join zephyr.partnership_codes pc on pc.match_id=m.id "
            "where m.brief_id = any($1::uuid[])", brief_ids))
        for r in rows:
            by_brief.setdefault(r["brief_id"], []).append(r)
    out = []
    for c in camps:
        ms = by_brief.get(c.get("brief_id"), [])
        order = {"accepted": 0, "pending": 1}
        ms.sort(key=lambda r: (order.get(r["offer_status"], 2), -(r["fit_score"] or -1)))
        accepted = [r for r in ms if r["offer_status"] == "accepted"]
        primary = next((r for r in ms if r["id"] == c.get("match_id")), accepted[0] if accepted else None)
        item = {k: c.get(k) for k in ("id", "name", "budget", "stage", "brief_id", "goal", "target_genre",
                                       "target_audience_size", "created_at")}
        if p["role"] == "artist":
            mine = next((r for r in ms if r["artist_id"] == p["id"]), None)
            item.update({
                "fit_score": mine["fit_score"] if mine else None, "computing": False,
                "avatars": [{"name": c["brand_name"], "avatar_url": c["brand_avatar"]},
                            {"name": p["name"], "avatar_url": p["avatar_url"]}],
                "artist_count": 1, "brand_name": c["brand_name"],
                "accepted_artist": None, "my_match_id": mine["id"] if mine else None,
                "my_offer_status": mine["offer_status"] if mine else None,
                "script_status": ("approved" if mine and mine["script_approved"] else None),
            })
        else:
            ready = [r for r in ms if r["score_state"] == "ready"]
            item.update({
                "fit_score": (primary or {}).get("fit_score") if primary else (max((r["fit_score"] for r in ready), default=None)),
                "computing": any(r["score_state"] == "computing" for r in ms),
                "avatars": [{"name": r["name"], "avatar_url": r["avatar_url"]} for r in ([primary] if primary else ms[:3])],
                "artist_count": len(ms), "offers": sum(1 for r in ms if r["offer_status"]),
                "accepted_artist": ({"id": primary["artist_id"], "name": primary["name"], "avatar_url": primary["avatar_url"],
                                     "match_id": primary["id"]} if primary else None),
                "script_status": ("approved" if primary and primary["script_approved"] else
                                  "draft" if primary and primary["has_script"] else None),
            })
        out.append(item)
    return out


@api.patch("/campaigns/{campaign_id}")
async def update_campaign(campaign_id: str, body: CampaignPatch, p: dict = Brand):
    cid = U(campaign_id)
    owner = await db.fetchval("select brand_id from zephyr.campaigns where id=$1", cid)
    if owner is None or str(owner) != p["id"]:
        raise HTTPException(status_code=404, detail="Not found")
    row = await db.fetchrow(
        "update zephyr.campaigns set name=coalesce($2,name), budget=coalesce($3,budget), stage=coalesce($4,stage), "
        "updated_at=now() where id=$1 returning *", cid, body.name.strip() if body.name else None, body.budget, body.stage)
    return db.ser(row)


# ---------------- dashboard / analytics ----------------
async def _recent_rows(brand_id: uuid.UUID, limit: int):
    return db.ser_all(await db.fetch(
        "select m.id, m.brief_id, m.fit_score, m.status, m.score_state, p.name, b.goal as brief_goal, "
        "pc.status as offer_status from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id "
        "join zephyr.profiles p on p.id=m.artist_id left join zephyr.partnership_codes pc on pc.match_id=m.id "
        "where b.brand_id=$1 order by date_trunc('minute', greatest(m.updated_at, coalesce(pc.responded_at, pc.created_at, m.updated_at))) desc, "
        "(pc.id is not null) desc, m.fit_score desc nulls first limit $2", brand_id, limit))


SAMPLE_EARNINGS_TOTAL = 7200
SAMPLE_POSTS = [
    {"id": "sample-post-1", "platform": "tiktok", "title": "Studio session clip", "date": "2026-12-09",
     "views": 41000, "likes": 3200, "comments": 180, "shares": 95, "is_sample": True},
    {"id": "sample-post-2", "platform": "tiktok", "title": "Sneaker unboxing with the new track", "date": "2026-12-02",
     "views": 27500, "likes": 2100, "comments": 96, "shares": 60, "is_sample": True},
]


# Value of one accepted deal: the brief's budget per creator, else its budget split across the creators wanted.
_DEAL_VALUE_SQL = ("coalesce(nullif(b.criteria->>'budget_per_creator','')::numeric, "
                   "b.budget / greatest(1, coalesce(nullif(b.criteria->>'creators_wanted','')::int, 1)))")


def _month_starts(n: int = 6) -> list[date]:
    today = datetime.now(timezone.utc).date().replace(day=1)
    out = []
    y, m = today.year, today.month
    for _ in range(n):
        out.append(date(y, m, 1))
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    return list(reversed(out))


async def _brand_money(brand_id) -> dict:
    """Budget, leaderboard and sales cards from real data. Spend = committed value of accepted offers.
    Revenue is not tracked yet (needs conversion links), so it is null rather than invented."""
    months = _month_starts(6)
    since = months[0]
    q_start = date(months[-1].year, ((months[-1].month - 1) // 3) * 3 + 1, 1)
    budgets, deals, board = await asyncio.gather(
        db.fetch("select date_trunc('month', created_at)::date as m, sum(budget) as v from zephyr.campaigns "
                 "where brand_id=$1 and created_at >= $2 group by 1", brand_id, since),
        db.fetch(f"select m.artist_id, p.name, b.goal, {_DEAL_VALUE_SQL} as value, "
                 "coalesce(pc.responded_at, pc.created_at)::date as d from zephyr.partnership_codes pc "
                 "join zephyr.matches m on m.id=pc.match_id join zephyr.briefs b on b.id=m.brief_id "
                 "join zephyr.profiles p on p.id=m.artist_id where b.brand_id=$1 and pc.status='accepted'", brand_id),
        db.fetch("select m.artist_id as id, p.name, count(pc.id) filter (where pc.status='accepted') as deals, "
                 "count(pc.id) as offers, round(avg(m.fit_score) filter (where m.score_state='ready')) as avg_fit "
                 "from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id join zephyr.profiles p on p.id=m.artist_id "
                 "left join zephyr.partnership_codes pc on pc.match_id=m.id where b.brand_id=$1 "
                 "group by m.artist_id, p.name having count(m.id) filter (where m.score_state='ready') > 0 "
                 "order by deals desc, avg_fit desc nulls last limit 8", brand_id))
    bud = {r["m"]: float(r["v"] or 0) for r in budgets}
    spent = {}
    for r in deals:
        k = r["d"].replace(day=1)
        spent[k] = spent.get(k, 0.0) + float(r["value"] or 0)
    monthly = [{"month": m.strftime("%b"), "budget": round(bud.get(m, 0.0), 2), "spent": round(spent.get(m, 0.0), 2)}
               for m in months]
    quarter = [r for r in deals if r["d"] >= q_start]
    per_campaign = {}
    for r in quarter:
        per_campaign[r["goal"]] = per_campaign.get(r["goal"], 0.0) + float(r["value"] or 0)
    leaderboard = [{"id": str(r["id"]), "name": r["name"], "deals": r["deals"], "offers": r["offers"],
                    "avg_fit": int(r["avg_fit"]) if r["avg_fit"] is not None else None, "revenue": None}
                   for r in board]
    return {
        "budget": {"monthly": monthly},
        "leaderboard": leaderboard,
        "sales": {"revenueTracked": False, "totalRevenue": None,
                  "operationCosts": round(sum(float(r["value"] or 0) for r in quarter), 2),
                  "committedPerCampaign": [{"name": k, "value": round(v, 2)} for k, v in per_campaign.items()],
                  "revenuePerCampaign": [], "newCxPerCreator": [],
                  "totalCreatorsUsed": len({r["artist_id"] for r in quarter})},
    }


@api.get("/dashboard")
async def dashboard(p: dict = AnyUser):
    me_id = U(p["id"])
    if p["role"] == "brand":
        stats, recent = await asyncio.gather(db.fetchrow(
            "select (select count(*) from zephyr.briefs where brand_id=$1) as briefs, "
            "(select count(*) from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id "
            "        where b.brand_id=$1 and m.score_state='ready') as active_matches, "
            "(select count(*) from zephyr.campaigns where brand_id=$1) as campaigns, "
            "(select count(*) from zephyr.partnership_codes pc join zephyr.matches m on m.id=pc.match_id "
            "        join zephyr.briefs b on b.id=m.brief_id where b.brand_id=$1) as offers, "
            "(select count(*) from zephyr.artist_personas ap join zephyr.profiles pr on pr.id=ap.artist_id "
            "        where pr.setup_complete) as artists", me_id), _recent_rows(me_id, 5))
        st = dict(stats)
        money = await _brand_money(me_id)
        return {"role": "brand", "has_data": st.pop("briefs") > 0, "stats": st, "recent": recent, **money}
    stats, incoming = await asyncio.gather(db.fetchrow(
        "select (select profile_views from zephyr.profiles where id=$1) as profile_views, "
        "(select count(*) from zephyr.partnership_codes pc join zephyr.matches m on m.id=pc.match_id "
        "        where m.artist_id=$1) as offers_received, "
        "(select count(*) from zephyr.campaigns c where c.artist_id=$1 and c.stage in ('in_progress','live')) as active_campaigns, "
        "(select coalesce(round(avg(fit_score)),0) from zephyr.matches where artist_id=$1 and score_state='ready') as avg_fit",
        me_id), db.fetch(
        "select m.id, m.brief_id, m.fit_score, m.status, m.score_state, coalesce(nullif(bp.company,''), bp.name) as name, "
        "b.goal as brief_goal, pc.status as offer_status from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id "
        "join zephyr.profiles bp on bp.id=b.brand_id left join zephyr.partnership_codes pc on pc.match_id=m.id "
        "where m.artist_id=$1 and m.score_state='ready' order by (pc.id is not null) desc, m.updated_at desc limit 5",
        me_id))
    creator = await _creator_analytics(p)
    campaigns = creator["campaigns"]
    connected = any(v["connected"] for v in creator["social"].values())
    # Earnings and posts have no data source yet: they are labelled sample data in the response.
    return {"role": "artist", "has_data": True, "recent": db.ser_all(incoming), "sample": True,
            "stats": {"profile_views": stats["profile_views"], "offers_received": stats["offers_received"],
                      "active_campaigns": stats["active_campaigns"], "avg_fit": int(stats["avg_fit"] or 0),
                      "earnings_total": SAMPLE_EARNINGS_TOTAL},
            "offer_stats": creator["offer_stats"],
            "campaigns": [c for c in campaigns if c["status"] != "completed"],
            "pastCampaigns": [c for c in campaigns if c["status"] == "completed"],
            "posts": SAMPLE_POSTS if connected else []}


@api.get("/analytics")
async def analytics(p: dict = AnyUser):
    if p["role"] == "artist":
        return await _creator_analytics(p)
    return await _brand_analytics(p)


async def _creator_analytics(p: dict):
    me_id = U(p["id"])
    social_rows, offer_row, camp_rows = await asyncio.gather(
        db.fetch("select platform, connected, is_sample from zephyr.social_accounts where profile_id=$1", me_id),
        db.fetchrow(
            "select count(*) as total, count(*) filter (where pc.status='accepted') as accepted, "
            "count(*) filter (where pc.status='declined') as declined from zephyr.partnership_codes pc "
            "join zephyr.matches m on m.id=pc.match_id where m.artist_id=$1", me_id),
        db.fetch(
            "select distinct on (c.id) c.id, c.name, c.stage, c.created_at, "
            "coalesce(nullif(bp.company,''), bp.name) as brand from zephyr.campaigns c "
            "join zephyr.briefs b on b.id=c.brief_id join zephyr.profiles bp on bp.id=c.brand_id "
            "join zephyr.matches m on m.brief_id=c.brief_id and m.artist_id=$1 "
            "join zephyr.partnership_codes pc on pc.match_id=m.id and pc.status='accepted' "
            "order by c.id", me_id))
    saved = {r["platform"]: r for r in social_rows}
    social = {}
    for key in SOCIAL_PLATFORMS:
        r = saved.get(key)
        connected = bool(r and r["connected"])
        # No platform OAuth yet, so a connection is labelled as sample data, never as live.
        social[key] = {"connected": connected, "handle": None,
                       "source": ("sample" if connected else "restricted" if key == "spotify" else None),
                       "followers": None, "views_30d": None, "likes_30d": None, "engagement_rate": None}
    total = offer_row["total"]
    accepted = offer_row["accepted"]
    offer_stats = {"total": total, "accepted": accepted, "declined": offer_row["declined"],
                   "acceptance_rate": round(accepted / total * 100) if total else 0}
    campaigns = [{"id": str(c["id"]), "name": c["name"], "brand": c["brand"], "dates": c["created_at"].date().isoformat(),
                  "status": c["stage"], "payment": None, "deliverables": None, "views": None, "likes": None,
                  "comments": None, "shares": None, "engagement_rate": None, "earnings": None}
                 for c in sorted(camp_rows, key=lambda c: c["created_at"], reverse=True)]
    return {"social": social, "posts": [], "offer_stats": offer_stats, "campaigns": campaigns}


@api.put("/me/social/{platform}")
async def set_social(platform: str, body: SocialIn, p: dict = Artist):
    if platform not in SOCIAL_PLATFORMS:
        raise HTTPException(status_code=404, detail="Unknown platform")
    if platform == "spotify" and body.connected:
        raise HTTPException(status_code=400, detail="Spotify needs developer approval before it can connect")
    await db.execute(
        "insert into zephyr.social_accounts (profile_id, platform, connected, is_sample, connected_at) "
        "values ($1,$2,$3,true,$4) on conflict (profile_id, platform) do update set connected=excluded.connected, "
        "is_sample=true, connected_at=excluded.connected_at",
        U(p["id"]), platform, body.connected, datetime.now(timezone.utc) if body.connected else None)
    return {"platform": platform, "connected": body.connected, "source": "sample" if body.connected else None}


async def _brand_analytics(p: dict):
    me_id = U(p["id"])
    camp_rows, stats, recent = await asyncio.gather(
        db.fetch("select budget, created_at from zephyr.campaigns where brand_id=$1", me_id),
        db.fetchrow(
            "select (select count(distinct m.artist_id) from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id "
            "        where b.brand_id=$1) as contacts, "
            "(select count(*) from zephyr.partnership_codes pc join zephyr.matches m on m.id=pc.match_id "
            "        join zephyr.briefs b on b.id=m.brief_id where b.brand_id=$1) as outreach, "
            "(select coalesce(round(avg(m.fit_score)),0) from zephyr.matches m join zephyr.briefs b on b.id=m.brief_id "
            "        where b.brand_id=$1 and m.score_state='ready') as avg_fit, "
            "(select count(*) from zephyr.campaigns where brand_id=$1) as campaigns", me_id),
        _recent_rows(me_id, 6))
    camps = db.ser_all(camp_rows)
    now = datetime.now(timezone.utc)
    months = []
    for i in range(5, -1, -1):
        y, m = now.year, now.month - i
        while m <= 0:
            m += 12
            y -= 1
        months.append((y, m))
    series = []
    for (y, m) in months:
        end_key = (y, m)
        total = sum(c["budget"] for c in camps
                    if (datetime.fromisoformat(c["created_at"]).year, datetime.fromisoformat(c["created_at"]).month) <= end_key)
        series.append({"month": datetime(y, m, 1).strftime("%b"), "value": round(total, 2)})
    return {"total": round(sum(c["budget"] for c in camps), 2), "series": series,
            "stats": {"contacts": stats["contacts"], "outreach": stats["outreach"], "avg_fit": int(stats["avg_fit"] or 0),
                      "campaigns": stats["campaigns"]},
            "recent": recent}


# ---------------- creator insights (sample data is labelled per section) ----------------
SAMPLE_PAYMENTS = [
    {"id": "sample-pay-1", "campaign": "Summer push", "brand": "Brandco", "amount": 3200, "status": "paid", "date": "2026-11-20"},
    {"id": "sample-pay-2", "campaign": "Winter wrap", "brand": "Voltare", "amount": 4000, "status": "pending", "date": "2026-12-05"},
]
SAMPLE_AUDIENCE = {
    "age": [{"label": "18-24", "pct": 46}, {"label": "25-34", "pct": 31}, {"label": "35-44", "pct": 15}, {"label": "45+", "pct": 8}],
    "gender": [{"label": "Women", "pct": 58}, {"label": "Men", "pct": 40}, {"label": "Other", "pct": 2}],
    "countries": [{"label": "Romania", "pct": 52}, {"label": "Italy", "pct": 11}, {"label": "Spain", "pct": 6},
                  {"label": "Germany", "pct": 5}, {"label": "Other", "pct": 26}],
    "active_hours": "18:00-22:00",
}
SAMPLE_GROWTH = [41200, 42100, 42900, 43800, 44600, 45300, 46100, 46900, 47400, 48200]


class RateItemIn(BaseModel):
    label: str = Field(min_length=1, max_length=60)
    price: float = Field(ge=0, le=1_000_000_000)


class PreferencesIn(BaseModel):
    rate_card: list[RateItemIn] = Field(default_factory=list, max_length=12)
    brand_exclusions: list[str] = Field(default_factory=list, max_length=10)


class DeliverableIn(BaseModel):
    post_url: Optional[str] = Field(default=None, max_length=500)
    status: Optional[Literal["todo", "submitted"]] = None


@api.get("/creator/insights")
async def creator_insights(p: dict = Artist):
    me_id = U(p["id"])
    profile, brands, deliverables, prefs, social = await asyncio.gather(
        db.fetchrow("select profile_views from zephyr.profiles where id=$1", me_id),
        db.fetch(
            "select coalesce(nullif(bp.company,''), bp.name) as brand, b.goal, pc.status, pc.created_at "
            "from zephyr.partnership_codes pc join zephyr.matches m on m.id=pc.match_id "
            "join zephyr.briefs b on b.id=m.brief_id join zephyr.profiles bp on bp.id=b.brand_id "
            "where m.artist_id=$1 order by pc.created_at desc", me_id),
        db.fetch(
            "select d.id, d.title, d.due_date, d.post_url, d.status, c.name as campaign, "
            "coalesce(nullif(bp.company,''), bp.name) as brand from zephyr.deliverables d "
            "left join zephyr.campaigns c on c.id=d.campaign_id "
            "left join zephyr.profiles bp on bp.id=c.brand_id "
            "where d.artist_id=$1 order by d.due_date nulls last, d.created_at", me_id),
        db.fetchrow("select rate_card, brand_exclusions from zephyr.creator_preferences where profile_id=$1", me_id),
        db.fetch("select platform from zephyr.social_accounts where profile_id=$1 and connected", me_id))
    connected = bool(social)
    return {
        "brand_interest": {"profile_views": profile["profile_views"], "brands": db.ser_all(brands)},
        "deliverables": db.ser_all(deliverables),
        "preferences": {"rate_card": db.ser(prefs)["rate_card"] if prefs else [],
                        "brand_exclusions": db.ser(prefs)["brand_exclusions"] if prefs else [],
                        "options": BRAND_EXCLUSIONS},
        "payments": {"sample": True, "items": SAMPLE_PAYMENTS},
        "connected_platforms": [r["platform"] for r in social],
        # Platform data exists only for connected accounts; without one these stay empty.
        "posts": {"sample": True, "items": SAMPLE_POSTS if connected else []},
        "audience": {"sample": True, **SAMPLE_AUDIENCE} if connected else None,
        "growth": {"sample": True, "points": SAMPLE_GROWTH} if connected else None,
    }


@api.put("/me/creator-preferences")
async def put_creator_preferences(body: PreferencesIn, p: dict = Artist):
    bad = [x for x in body.brand_exclusions if x not in BRAND_EXCLUSIONS]
    if bad:
        raise HTTPException(status_code=400, detail="Pick the brand exclusions from the list")
    rate_card = [{"label": r.label.strip(), "price": round(r.price, 2)} for r in body.rate_card]
    await db.execute(
        "insert into zephyr.creator_preferences (profile_id, rate_card, brand_exclusions, updated_at) "
        "values ($1,$2,$3,now()) on conflict (profile_id) do update set rate_card=excluded.rate_card, "
        "brand_exclusions=excluded.brand_exclusions, updated_at=now()",
        U(p["id"]), rate_card, sorted(set(body.brand_exclusions)))
    return {"rate_card": rate_card, "brand_exclusions": sorted(set(body.brand_exclusions))}


@api.put("/deliverables/{deliverable_id}")
async def update_deliverable(deliverable_id: str, body: DeliverableIn, p: dict = Artist):
    did = U(deliverable_id)
    owner = await db.fetchval("select artist_id from zephyr.deliverables where id=$1", did)
    if owner is None or str(owner) != p["id"]:
        raise HTTPException(status_code=404, detail="Not found")
    url = body.post_url.strip() if body.post_url is not None else None
    if url and not url.startswith(("https://", "http://")):
        raise HTTPException(status_code=400, detail="The post link must start with https://")
    row = await db.fetchrow(
        "update zephyr.deliverables set post_url=case when $2::text is null then post_url else nullif($2,'') end, "
        "status=coalesce($3, status) where id=$1 returning id, title, due_date, post_url, status",
        did, url, body.status)
    return db.ser(row)


# ---------------- vault (public, tokenized) ----------------
_OFFER_SELECT = (
    "select pc.*, m.fit_score, m.artist_id, m.brief_id, a.name as artist_name, b.goal, b.brand_id, "
    "coalesce(nullif(bp.company,''), bp.name) as brand_name, bp.name as brand_contact, bp.email as brand_email, "
    "bp.settings as brand_settings, c.name as campaign_name "
    "from zephyr.partnership_codes pc join zephyr.matches m on m.id=pc.match_id "
    "join zephyr.profiles a on a.id=m.artist_id join zephyr.briefs b on b.id=m.brief_id "
    "join zephyr.profiles bp on bp.id=b.brand_id left join zephyr.campaigns c on c.brief_id=b.id "
)


async def _vault_row(token: str):
    if not token or len(token) < 20 or len(token) > 64:
        return None
    return await db.fetchrow(_OFFER_SELECT + "where pc.token=$1 limit 1", token)


async def _offer_row_for_match(match_id: uuid.UUID):
    return await db.fetchrow(_OFFER_SELECT + "where pc.match_id=$1 limit 1", match_id)


def _vault_out(r) -> dict:
    return {"brand_name": r["brand_name"], "campaign_name": r["campaign_name"] or r["goal"],
            "fit_score": r["fit_score"], "code": r["code"], "status": r["status"], "artist_name": r["artist_name"]}


@api.get("/vault/{token}")
async def vault(token: str, request: Request):
    rate_limit(f"vault:{client_ip(request)}", 60, 60)
    r = await _vault_row(token)
    if not r:
        raise HTTPException(status_code=404, detail="This partnership link is invalid or has expired")
    return _vault_out(r)


@api.post("/vault/{token}/respond")
async def vault_respond(token: str, body: VaultRespond, request: Request):
    rate_limit(f"vault-r:{client_ip(request)}", 20, 60)
    r = await _vault_row(token)
    if not r:
        raise HTTPException(status_code=404, detail="This partnership link is invalid or has expired")
    if r["status"] != "pending":
        return _vault_out(r)
    await _apply_offer_response(r, body.action == "accept", request)
    return _vault_out(await _vault_row(token))


async def _apply_offer_response(r, accepted: bool, request: Request):
    """Record the artist's answer, update the match and campaign, and tell the brand by email."""
    async with db.pool.acquire() as c:
        async with c.transaction():
            n = await c.execute("update zephyr.partnership_codes set status=$2, responded_at=now() "
                                "where id=$1 and status='pending'", r["id"], "accepted" if accepted else "declined")
            if n.endswith(" 0"):
                return
            await c.execute("update zephyr.matches set status=$2, updated_at=now() where id=$1",
                            r["match_id"], "matched" if accepted else "pending")
            if accepted:
                await c.execute(
                    "update zephyr.campaigns set artist_id=$2, match_id=$3, stage=case when stage='prospecting' "
                    "then 'in_progress' else stage end, updated_at=now() where brief_id=$1 and artist_id is null",
                    r["brief_id"], r["artist_id"], r["match_id"])
                # Default deliverable; the creator can change the due date and add the post link.
                await c.execute(
                    "insert into zephyr.deliverables (match_id, artist_id, campaign_id, title, due_date) values "
                    "($1, $2, (select id from zephyr.campaigns where brief_id=$3 and artist_id=$2 limit 1), "
                    "'Short-form video', current_date + 14) on conflict (match_id) do nothing",
                    r["match_id"], r["artist_id"], r["brief_id"])
    settings = r["brand_settings"] or {}
    if settings.get("email_notifications", True):
        subject, html_body, text = mail.response_email(
            brand_contact=r["brand_contact"], artist_name=r["artist_name"], campaign_name=r["campaign_name"] or r["goal"],
            accepted=accepted, campaigns_url=f"{mail.app_url(request)}/campaigns/")
        try:
            await mail.send_email(mail.resolve_recipient(r["brand_email"]), subject, html_body, text)
        except (mail.EmailError, ValueError) as e:
            log.warning("brand notification failed: %s", e)


@api.post("/matches/{match_id}/respond")
async def artist_respond(match_id: str, body: VaultRespond, request: Request, p: dict = Artist):
    r = await _offer_row_for_match(U(match_id))
    if r is None or str(r["artist_id"]) != p["id"]:
        raise HTTPException(status_code=404, detail="Not found")
    if r["status"] != "pending":
        return {"status": r["status"]}
    await _apply_offer_response(r, body.action == "accept", request)
    fresh_row = await _offer_row_for_match(U(match_id))
    return {"status": fresh_row["status"]}


    return _vault_out(await _vault_row(token))


app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,
    allow_origins=[o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)
