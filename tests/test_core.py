"""Zephyr core POC: Supabase (DB + Auth), OpenRouter fallback chain, Resend live email."""
import asyncio
import json
import os
import sys
import time
import uuid

import asyncpg
import httpx
import jwt
from jwt import PyJWKClient

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
ANON = os.environ["SUPABASE_ANON_KEY"]
SERVICE = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
DB_URL = os.environ["SUPABASE_DB_URL"]
OR_KEY = os.environ["OPENROUTER_API_KEY"]
RESEND_KEY = os.environ["RESEND_API_KEY"]

MODELS = ["deepseek/deepseek-v4.1-flash", "mistralai/mistral-large-4-0", "anthropic/claude-sonnet-5.5"]
results = {}


async def test_db():
    print("\n== Supabase Postgres (asyncpg via pooler) ==")
    conn = await asyncpg.connect(DB_URL, statement_cache_size=0, timeout=20)
    v = await conn.fetchval("select version()")
    print("connected:", v[:60])
    n = await conn.fetchval("select count(*) from auth.users")
    print("auth.users count:", n)
    await conn.execute("create table if not exists public._zephyr_poc (id uuid primary key, note text)")
    pid = uuid.uuid4()
    await conn.execute("insert into public._zephyr_poc values ($1,$2)", pid, "hello")
    got = await conn.fetchval("select note from public._zephyr_poc where id=$1", pid)
    await conn.execute("drop table public._zephyr_poc")
    await conn.close()
    assert got == "hello"
    print("DB read/write OK")


async def test_auth():
    print("\n== Supabase Auth (admin create + password login + verify) ==")
    email = f"poc-{uuid.uuid4().hex[:8]}@zephyr-poc.dev"
    pw = "PocPassw0rd!x"
    async with httpx.AsyncClient(timeout=20) as c:
        r = await c.post(f"{SUPABASE_URL}/auth/v1/admin/users",
                         headers={"apikey": SERVICE, "Authorization": f"Bearer {SERVICE}"},
                         json={"email": email, "password": pw, "email_confirm": True,
                               "user_metadata": {"role": "brand", "name": "Poc"}})
        print("admin create:", r.status_code)
        assert r.status_code < 300, r.text[:300]
        body = r.json()
        uid = body.get("id") or body.get("user", {}).get("id")
        r = await c.post(f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
                         headers={"apikey": ANON}, json={"email": email, "password": pw})
        print("password login:", r.status_code)
        assert r.status_code == 200, r.text[:300]
        token = r.json()["access_token"]
        alg = jwt.get_unverified_header(token).get("alg")
        print("token alg:", alg)
        if alg != "HS256":
            jwks = PyJWKClient(f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json")
            key = jwks.get_signing_key_from_jwt(token).key
            claims = jwt.decode(token, key, algorithms=[alg], audience="authenticated")
            print("JWKS verified sub:", claims["sub"] == uid)
        r2 = await c.get(f"{SUPABASE_URL}/auth/v1/user", headers={"apikey": ANON, "Authorization": f"Bearer {token}"})
        print("/auth/v1/user:", r2.status_code, r2.json().get("id") == uid)
        assert r2.status_code == 200
        r = await c.delete(f"{SUPABASE_URL}/auth/v1/admin/users/{uid}",
                           headers={"apikey": SERVICE, "Authorization": f"Bearer {SERVICE}"})
        print("cleanup delete:", r.status_code)


PROMPT = (
    "Score how well this artist fits this brand brief. Return JSON {\"fit_score\": int 0-100, \"reason\": string <= 18 words}.\n"
    "Brief: goal=Launch an energy drink to Gen Z, budget=15000 EUR, genre=Electronic, audience=500000.\n"
    "Artist: genre=Electronic/House, audience_size=420000, engagement=6.8%, audience 18-24 62%, past campaigns: Red Bull (CTR 3.1%)."
)


async def call_model(model, prompt):
    async with httpx.AsyncClient(timeout=40) as c:
        r = await c.post("https://openrouter.ai/api/v1/chat/completions",
                         headers={"Authorization": f"Bearer {OR_KEY}", "HTTP-Referer": "https://zephyr.app",
                                  "X-Title": "Zephyr"},
                         json={"model": model, "messages": [
                             {"role": "system", "content": "You are a precise campaign matching analyst. Reply with JSON only."},
                             {"role": "user", "content": prompt}],
                             "response_format": {"type": "json_object"}, "temperature": 0.2, "max_tokens": 300})
    return r


async def test_openrouter():
    print("\n== OpenRouter models ==")
    for m in MODELS:
        t = time.time()
        r = await call_model(m, PROMPT)
        if r.status_code != 200:
            print(m, "FAIL", r.status_code, r.text[:200])
            continue
        d = r.json()
        content = d["choices"][0]["message"]["content"]
        try:
            parsed = json.loads(content.strip().strip("`").removeprefix("json").strip())
        except Exception:
            parsed = content[:120]
        print(f"{m} -> {d.get('model')} {time.time()-t:.1f}s :: {parsed}")
    # fallback: bogus first model
    print("fallback check (bogus model first):")
    for m in ["deepseek/does-not-exist-xyz", MODELS[1]]:
        r = await call_model(m, PROMPT)
        print("  ", m, r.status_code)
        if r.status_code == 200:
            break


async def test_resend():
    print("\n== Resend live email ==")
    html = ("<table style='font-family:Arial;background:#0A0A0A;color:#fff;padding:24px'><tr><td>"
            "<h2 style='color:#22C55E'>Zephyr POC</h2><p>Your partnership code: <b>ZPH-POC-1234</b></p>"
            "<p style='color:#888;font-size:12px'>Zephyr</p></td></tr></table>")
    async with httpx.AsyncClient(timeout=20) as c:
        r = await c.post("https://api.resend.com/emails",
                         headers={"Authorization": f"Bearer {RESEND_KEY}", "User-Agent": "zephyr/1.0"},
                         json={"from": "Zephyr <onboarding@resend.dev>", "to": [os.environ["EMAIL_SANDBOX_INBOX"]],
                               "subject": "Zephyr test - partnership email pipeline", "html": html})
        print("send:", r.status_code, r.text[:200])
        if r.status_code >= 300:
            return
        eid = r.json()["id"]
        for _ in range(6):
            await asyncio.sleep(4)
            s = await c.get(f"https://api.resend.com/emails/{eid}",
                            headers={"Authorization": f"Bearer {RESEND_KEY}", "User-Agent": "zephyr/1.0"})
            le = s.json().get("last_event") if s.status_code == 200 else s.text[:150]
            print("status:", s.status_code, le)
            if le in ("delivered", "bounced"):
                break


async def main():
    which = sys.argv[1:] or ["db", "auth", "llm", "email"]
    fns = {"db": test_db, "auth": test_auth, "llm": test_openrouter, "email": test_resend}
    for w in which:
        try:
            await fns[w]()
        except Exception as e:
            print(f"!! {w} FAILED: {type(e).__name__}: {e}")


asyncio.run(main())
