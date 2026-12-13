"""Supabase Postgres access (asyncpg via the Supabase session pooler) + `zephyr` schema migrations."""
import json
import logging
import os
import uuid
from datetime import date, datetime
from decimal import Decimal
from urllib.parse import unquote, urlparse

import asyncpg

log = logging.getLogger("zephyr.db")
pool: asyncpg.Pool | None = None

SCHEMA_SQL = """
create schema if not exists zephyr;

create table if not exists zephyr.profiles (
  id uuid primary key,
  name text not null default '',
  email text not null default '',
  company text not null default '',
  role text not null check (role in ('brand','artist')),
  avatar_url text,
  is_sample boolean not null default false,
  setup_complete boolean not null default false,
  profile_views integer not null default 0,
  settings jsonb not null default '{"email_notifications": true, "compact_table": false, "currency": "EUR"}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_email_idx on zephyr.profiles (lower(email));
create index if not exists profiles_role_idx on zephyr.profiles (role);

create table if not exists zephyr.artist_personas (
  artist_id uuid primary key references zephyr.profiles(id) on delete cascade,
  genre text not null,
  audience_size integer not null default 0,
  engagement_rate numeric(5,2) not null default 0,
  demographics jsonb not null default '{}'::jsonb,
  past_campaigns jsonb not null default '[]'::jsonb,
  bio text not null default '',
  location text not null default '',
  available boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists zephyr.briefs (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references zephyr.profiles(id) on delete cascade,
  goal text not null,
  budget numeric(12,2) not null,
  target_genre text not null,
  target_audience_size integer not null,
  created_at timestamptz not null default now()
);
create index if not exists briefs_brand_idx on zephyr.briefs (brand_id, created_at desc);

create table if not exists zephyr.matches (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references zephyr.briefs(id) on delete cascade,
  artist_id uuid not null references zephyr.profiles(id) on delete cascade,
  fit_score integer check (fit_score between 0 and 100),
  status text not null default 'pending' check (status in ('matched','reviewing','pending')),
  reason text not null default '',
  score_state text not null default 'computing' check (score_state in ('computing','ready','error')),
  score_model text,
  script jsonb,
  script_approved boolean not null default false,
  script_model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brief_id, artist_id)
);
create index if not exists matches_artist_idx on zephyr.matches (artist_id);
create index if not exists matches_brief_idx on zephyr.matches (brief_id);

create table if not exists zephyr.campaigns (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references zephyr.profiles(id) on delete cascade,
  artist_id uuid references zephyr.profiles(id) on delete set null,
  brief_id uuid references zephyr.briefs(id) on delete set null,
  match_id uuid references zephyr.matches(id) on delete set null,
  name text not null,
  budget numeric(12,2) not null default 0,
  stage text not null default 'prospecting' check (stage in ('prospecting','in_progress','live','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists campaigns_brand_idx on zephyr.campaigns (brand_id);
create index if not exists campaigns_brief_idx on zephyr.campaigns (brief_id);

create table if not exists zephyr.partnership_codes (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references zephyr.matches(id) on delete cascade,
  code text not null unique,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  email_sent_at timestamptz,
  email_to text,
  email_provider_id text,
  email_error text,
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists zephyr.social_accounts (
  profile_id uuid not null references zephyr.profiles(id) on delete cascade,
  platform text not null check (platform in ('tiktok','youtube','instagram','spotify')),
  connected boolean not null default false,
  is_sample boolean not null default true,
  connected_at timestamptz,
  primary key (profile_id, platform)
);

create table if not exists zephyr.creator_preferences (
  profile_id uuid primary key references zephyr.profiles(id) on delete cascade,
  rate_card jsonb not null default '[]'::jsonb,
  brand_exclusions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists zephyr.deliverables (
  id uuid primary key default gen_random_uuid(),
  match_id uuid unique references zephyr.matches(id) on delete cascade,
  artist_id uuid not null references zephyr.profiles(id) on delete cascade,
  campaign_id uuid references zephyr.campaigns(id) on delete set null,
  title text not null,
  due_date date,
  post_url text,
  status text not null default 'todo' check (status in ('todo','submitted','approved')),
  created_at timestamptz not null default now()
);
create index if not exists deliverables_artist_idx on zephyr.deliverables (artist_id, due_date);

-- matching criteria (brief wizard, creator extras, brand industry, per-criterion scores)
alter table zephyr.briefs add column if not exists criteria jsonb not null default '{}'::jsonb;
alter table zephyr.artist_personas add column if not exists extras jsonb not null default '{}'::jsonb;
alter table zephyr.profiles add column if not exists industry text not null default '';
alter table zephyr.matches add column if not exists criteria_scores jsonb;

alter table zephyr.profiles enable row level security;
alter table zephyr.artist_personas enable row level security;
alter table zephyr.briefs enable row level security;
alter table zephyr.matches enable row level security;
alter table zephyr.campaigns enable row level security;
alter table zephyr.partnership_codes enable row level security;
alter table zephyr.social_accounts enable row level security;
alter table zephyr.creator_preferences enable row level security;
alter table zephyr.deliverables enable row level security;
"""


def _connect_kwargs() -> dict:
    """Build asyncpg connect kwargs from SUPABASE_DB_URL.

    Supabase's direct host (db.<ref>.supabase.co) is IPv6-only. When SUPABASE_POOLER_HOST is set,
    the direct URL is rewritten to the IPv4 session pooler (user becomes postgres.<ref>).
    """
    raw = os.environ["SUPABASE_DB_URL"].strip()
    u = urlparse(raw)
    host = u.hostname or ""
    port = u.port or 5432
    user = unquote(u.username or "postgres")
    password = unquote(u.password or "")
    database = (u.path or "/postgres").lstrip("/") or "postgres"
    pooler = os.environ.get("SUPABASE_POOLER_HOST", "").strip()
    if pooler and host.startswith("db.") and host.endswith(".supabase.co"):
        ref = host.split(".")[1]
        host, port = pooler, 5432
        if "." not in user:
            user = f"{user}.{ref}"
    return dict(host=host, port=port, user=user, password=password, database=database)


async def _init_conn(conn):
    await conn.set_type_codec("jsonb", encoder=json.dumps, decoder=json.loads, schema="pg_catalog")
    await conn.set_type_codec("json", encoder=json.dumps, decoder=json.loads, schema="pg_catalog")


async def init_pool():
    global pool
    pool = await asyncpg.create_pool(
        **_connect_kwargs(), min_size=2, max_size=8,
        ssl="require", init=_init_conn, timeout=20, command_timeout=30,
    )
    async with pool.acquire() as c:
        await c.execute(SCHEMA_SQL)
        # Anything left computing from a previous process can't finish anymore: let the user retry.
        await c.execute(
            "update zephyr.matches set score_state='error', updated_at=now() "
            "where score_state='computing' and updated_at < now() - interval '2 minutes'"
        )
    log.info("Postgres pool ready, zephyr schema migrated")


async def close_pool():
    if pool:
        await pool.close()


def _val(v):
    if isinstance(v, uuid.UUID):
        return str(v)
    if isinstance(v, Decimal):
        return float(v)
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    return v


def ser(row) -> dict | None:
    if row is None:
        return None
    return {k: _val(v) for k, v in dict(row).items()}


def ser_all(rows) -> list[dict]:
    return [ser(r) for r in rows]


async def fetch(sql, *args):
    async with pool.acquire() as c:
        return await c.fetch(sql, *args)


async def fetchrow(sql, *args):
    async with pool.acquire() as c:
        return await c.fetchrow(sql, *args)


async def fetchval(sql, *args):
    async with pool.acquire() as c:
        return await c.fetchval(sql, *args)


async def execute(sql, *args):
    async with pool.acquire() as c:
        return await c.execute(sql, *args)
