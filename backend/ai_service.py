"""Zephyr's single AI service module.

Every AI call in the app (Fit Score computation, UGC script generation) goes through `complete_json`,
which tries a fixed fallback chain: Gemini (direct, free tier) -> OpenRouter free router -> OpenRouter free Gemma.
Steps whose key is not configured are skipped. If every step fails, `AIUnavailable` is raised and callers
surface an inline error state.
"""
import json
import logging
import os
import random
import re

import httpx

log = logging.getLogger("zephyr.ai")

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"

# Order matters: Gemini first, then OpenRouter's free router, then a fixed free model.
# Free model IDs rotate on OpenRouter: verify them at openrouter.ai/models.
MODEL_CHAIN = [
    {"provider": "gemini", "model": "gemini-2.5-flash", "max_tokens": 2000},
    {"provider": "openrouter", "model": "openrouter/free", "max_tokens": 2000},
    {"provider": "openrouter", "model": "google/gemma-4-31b-it:free", "max_tokens": 2000},
]

PROVIDER_KEYS = {"gemini": "GEMINI_API_KEY", "openrouter": "OPENROUTER_API_KEY"}


class AIUnavailable(Exception):
    pass


def _parse_json(text: str):
    if not text:
        raise ValueError("empty")
    t = text.strip()
    t = re.sub(r"^```(?:json)?\s*", "", t)
    t = re.sub(r"\s*```$", "", t)
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", t, re.S)
        if not m:
            raise
        return json.loads(m.group(0))


async def complete_json(system: str, user: str, validate, temperature: float = 0.2, timeout: float = 35.0):
    """Try each model in MODEL_CHAIN; return (validated_data, model_used). Raise AIUnavailable if all fail."""
    errors = []
    async with httpx.AsyncClient(timeout=httpx.Timeout(timeout)) as client:
        for step in MODEL_CHAIN:
            provider = step["provider"]
            key = os.environ.get(PROVIDER_KEYS[provider], "")
            if not key:
                errors.append(f"{step['model']}: {PROVIDER_KEYS[provider]} not set")
                continue
            if provider == "gemini":
                url = GEMINI_URL
                headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
            else:
                url = OPENROUTER_URL
                headers = {
                    "Authorization": f"Bearer {key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": os.environ.get("PUBLIC_APP_URL") or "https://zephyr.app",
                    "X-Title": "Zephyr",
                }
            body = {
                "model": step["model"],
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                "response_format": {"type": "json_object"},
                "temperature": temperature,
                "max_tokens": step["max_tokens"],
            }
            try:
                r = await client.post(url, headers=headers, json=body)
                if r.status_code != 200:
                    errors.append(f"{step['model']}: HTTP {r.status_code}")
                    continue
                data = r.json()
                if data.get("error"):
                    errors.append(f"{step['model']}: {str(data['error'])[:80]}")
                    continue
                content = ((data.get("choices") or [{}])[0].get("message") or {}).get("content")
                parsed = validate(_parse_json(content))
                return parsed, data.get("model") or step["model"]
            except Exception as e:  # network, timeout, bad JSON, failed validation -> next model
                errors.append(f"{step['model']}: {type(e).__name__}")
                continue
    log.warning("AI chain failed: %s", "; ".join(errors))
    raise AIUnavailable("; ".join(errors))


# ---------------- Fit Score ----------------
FIT_SYSTEM = (
    "You are Zephyr's campaign-matching analyst. You compare a brand's sponsored-campaign brief with artist "
    "audience personas and return calibrated Fit Scores from 0 to 100. Judge semantic genre fit (adjacent genres "
    "get partial credit), audience size versus the target, engagement quality, audience demographics and how "
    "relevant past campaigns are to the goal. Use the full range and be discriminating. Respond with JSON only."
)


def _persona_payload(a: dict, alias: str) -> dict:
    return {
        "id": alias,
        "genre": a.get("genre"),
        "audience_size": a.get("audience_size"),
        "engagement_rate_pct": a.get("engagement_rate"),
        "demographics": a.get("demographics") or {},
        "past_campaigns": a.get("past_campaigns") or [],
        "location": a.get("location") or "",
        "bio": (a.get("bio") or "")[:220],
    }


async def score_artists(brief: dict, artists: list[dict]) -> tuple[dict, str]:
    """Return ({artist_id: {fit_score, reason}}, model)."""
    aliases = {f"a{i + 1}": a["artist_id"] for i, a in enumerate(artists)}
    payload = [_persona_payload(a, alias) for alias, a in zip(aliases.keys(), artists)]
    user = (
        "CAMPAIGN BRIEF\n"
        f"- Goal: {brief['goal']}\n"
        f"- Budget: {int(brief['budget']):,}\n"
        f"- Target genre: {brief['target_genre']}\n"
        f"- Target audience size: {int(brief['target_audience_size']):,}+\n\n"
        f"ARTIST PERSONAS\n{json.dumps(payload, ensure_ascii=False)}\n\n"
        'Return {"scores": [{"id": "a1", "fit_score": <integer 0-100>, "reason": "<2-5 word sentence-case '
        'phrase, e.g. Strong audience overlap>"}]} with exactly one entry per artist id.'
    )

    def validate(obj):
        rows = obj.get("scores") if isinstance(obj, dict) else None
        if not isinstance(rows, list):
            raise ValueError("no scores")
        out = {}
        for row in rows:
            aid = aliases.get(str(row.get("id")))
            if not aid:
                continue
            score = int(round(float(row.get("fit_score"))))
            reason = " ".join(str(row.get("reason") or "").split()[:7]).strip().rstrip(".")
            out[aid] = {"fit_score": max(0, min(100, score)), "reason": reason[:60] or "Solid overall fit"}
        if len(out) < len(aliases):
            raise ValueError("missing artists")
        return out

    return await complete_json(FIT_SYSTEM, user, validate, temperature=0.2)


# ---------------- UGC script ----------------
UGC_SYSTEM = (
    "You write short, punchy UGC (user-generated content) video scripts for sponsored social posts by music "
    "artists. Scripts sound natural in the artist's own voice, never like an ad read. No hashtags, no emojis. "
    "Respond with JSON only."
)


async def generate_ugc_script(brief: dict, artist: dict, brand_name: str) -> tuple[dict, str]:
    user = (
        f"Brand: {brand_name}\n"
        f"Campaign goal: {brief['goal']}\n"
        f"Target genre: {brief['target_genre']}\n"
        f"Artist: {artist.get('name')} — {artist.get('genre')} artist"
        f"{' from ' + artist['location'] if artist.get('location') else ''}. {(artist.get('bio') or '')[:200]}\n"
        f"Variation seed: {random.randint(1000, 9999)}\n\n"
        'Write a four-part script. Return {"hook": "...", "scene_1": "...", "scene_2": "...", '
        '"call_to_action": "..."}. Each value is 1-2 short sentences, at most 22 words.'
    )

    def validate(obj):
        out = {}
        for k in ("hook", "scene_1", "scene_2", "call_to_action"):
            v = " ".join(str(obj.get(k) or "").split())
            if len(v) < 4:
                raise ValueError(f"missing {k}")
            out[k] = v[:220]
        return out

    return await complete_json(UGC_SYSTEM, user, validate, temperature=0.85, timeout=40.0)
