import os, sys, time, uuid, json, subprocess
import requests
BASE = [l.split("=",1)[1].strip() for l in open("/app/frontend/.env") if l.startswith("REACT_APP_BACKEND_URL")][0].rstrip("/")
API = BASE + "/api"
R = {"p": 0, "f": 0}
def chk(name, cond, extra=""):
    R["p" if cond else "f"] += 1
    print(("PASS " if cond else "FAIL ") + name + (" :: " + str(extra) if not cond else ""))
cfg = requests.get(API + "/config").json()
SB, ANON = cfg["supabase_url"], cfg["supabase_anon_key"]
def token(email, pw):
    r = requests.post(f"{SB}/auth/v1/token?grant_type=password", headers={"apikey": ANON}, json={"email": email, "password": pw})
    return r.json().get("access_token")
def H(t): return {"Authorization": f"Bearer {t}"}
sfx = uuid.uuid4().hex[:8]
PW = "TestPass#2026"
def signup(role):
    e = f"qa.t{sfx}{role[0]}{uuid.uuid4().hex[:3]}@zephyr-test.dev"
    r = requests.post(API + "/auth/signup", json={"email": e, "password": PW, "role": role})
    return e, r

ctx=json.load(open("/tmp/vault_ctx.json"))
ea,eb,ex=ctx["emails"]; PW=ctx["pw"]; mid,cid,bid=ctx["mid"],ctx["cid"],ctx["bid"]
ta,tb,tx=token(ea,PW),token(eb,PW),token(ex,PW)
mx=requests.get(API+"/me",headers=H(tx)).json()
pt=requests.post(f"{API}/matches/{mid}/offer",headers=H(ta)).json()["partnership"]
# vault via DB
sys.path.insert(0, "/app/backend")
code = """
import asyncio, sys
from dotenv import load_dotenv
load_dotenv(".env")
import db
async def m():
    await db.init_pool()
    print(await db.fetchval("select token from zephyr.partnership_codes where match_id=$1::uuid", sys.argv[1]))
    await db.close_pool()
asyncio.run(m())
"""
out = subprocess.run(["python3", "-c", code, mid], cwd="/app/backend", capture_output=True, text=True)
tok = out.stdout.strip().splitlines()[-1] if out.stdout.strip() else None
chk("got vault token", bool(tok), out.stderr[-300:])
open("/tmp/vault_ctx.json", "w").write(json.dumps({"token": tok, "emails": [ea, eb, ex], "pw": PW, "mid": mid, "cid": cid, "bid": bid}))
chk("vault invalid token 404", requests.get(f"{API}/vault/bogus").status_code == 404)
chk("vault invalid long token 404", requests.get(f"{API}/vault/{'a'*30}").status_code == 404)
v = requests.get(f"{API}/vault/{tok}"); chk("vault valid", v.status_code == 200 and v.json()["code"] == pt["code"] and v.json()["status"] == "pending", v.text)
print("vault:", v.json())
# artist views
am = requests.get(API + "/matches", headers=H(tx)).json()["matches"]; chk("artist matches lists brand brief", any(m["id"] == mid for m in am), am)
ad = requests.get(API + "/dashboard", headers=H(tx)).json(); chk("artist dashboard 4 stats", set(ad["stats"]) == {"profile_views","offers_received","active_campaigns","avg_fit"}, ad)
chk("artist offers_received>=1", ad["stats"]["offers_received"] >= 1)
chk("artist campaigns list offered", any(c["id"] == cid for c in requests.get(API + "/campaigns", headers=H(tx)).json()))
chk("artist script GET before", requests.get(f"{API}/matches/{mid}/script", headers=H(tx)).status_code == 200)
# decline? no - accept
r = requests.post(f"{API}/vault/{tok}/respond", json={"action": "bogus"}); chk("vault respond bad action 422", r.status_code == 422)
r = requests.post(f"{API}/vault/{tok}/respond", json={"action": "accept"}); chk("vault accept", r.status_code == 200 and r.json()["status"] == "accepted", r.text)
r = requests.post(f"{API}/vault/{tok}/respond", json={"action": "decline"}); chk("vault second respond no-op stays accepted", r.json()["status"] == "accepted", r.text)
chk("match matched", requests.get(f"{API}/matches/{mid}", headers=H(ta)).json()["match"]["status"] == "matched")
camps = requests.get(API + "/campaigns", headers=H(ta)).json(); c = [x for x in camps if x["id"] == cid][0]
chk("campaign in_progress w/ artist", c["stage"] == "in_progress" and c["accepted_artist"] and c["accepted_artist"]["match_id"] == mid, c)
chk("resend after accept 409", requests.post(f"{API}/matches/{mid}/offer/resend", headers=H(ta)).status_code == 409)
# script
r = requests.post(f"{API}/matches/{mid}/script", headers=H(ta)); chk("generate script", r.status_code == 200, r.text[:300])
if r.status_code == 200:
    s = r.json()["script"]; print("script:", json.dumps(s)[:500])
    chk("script has 4 parts", isinstance(s, dict) and len(s) >= 4 or isinstance(s, list) and len(s) == 4, s)
    chk("not approved yet", r.json()["approved"] is False)
    r = requests.post(f"{API}/matches/{mid}/script/approve", headers=H(ta)); chk("approve script", r.status_code == 200 and r.json()["approved"] is True)
    g = requests.get(f"{API}/matches/{mid}/script", headers=H(ta)).json(); chk("approved persists", g["approved"] is True and g["script"])
    r = requests.post(f"{API}/matches/{mid}/script", headers=H(ta)); chk("regenerate resets approved", r.status_code == 200 and r.json()["approved"] is False, r.text[:200])
    chk("artist cannot POST script 403", requests.post(f"{API}/matches/{mid}/script", headers=H(tx)).status_code == 403)
# campaign patch
r = requests.patch(f"{API}/campaigns/{cid}", headers=H(ta), json={"name": "TEST_ Renamed", "budget": 7000, "stage": "live"}); chk("patch campaign", r.status_code == 200 and r.json()["stage"] == "live" and r.json()["budget"] == 7000, r.text)
chk("patch bad stage 422", requests.patch(f"{API}/campaigns/{cid}", headers=H(ta), json={"stage": "zzz"}).status_code == 422)
a = requests.get(API + "/analytics", headers=H(ta)).json(); chk("analytics total=7000", a["total"] == 7000 and len(a["series"]) == 6 and set(a["stats"]) == {"contacts","outreach","avg_fit","campaigns"}, a)
d = requests.get(API + "/dashboard", headers=H(ta)).json(); chk("brand dashboard", d["has_data"] and d["stats"]["campaigns"] == 1 and d["stats"]["offers"] == 1 and len(d["recent"]) >= 1, d)
# forgot
f = requests.post(API + "/auth/forgot", json={"email": "nobody.qa.x@zephyr-test.dev"}); chk("forgot generic ok", f.status_code == 200 and f.json()["ok"])
f = requests.post(API + "/auth/forgot", json={"email": "nobody.qa.x@zephyr-test.dev"}); chk("forgot rate limit 429", f.status_code == 429, f.status_code)
f = requests.post(API + "/auth/forgot", json={"email": "bad"}); chk("forgot invalid email 422", f.status_code == 422)
# avatar
png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cfc000000301010018dd8db00000000049454e44ae426082")
r = requests.post(API + "/me/avatar", headers=H(ta), files={"file": ("a.png", png, "image/png")}); chk("avatar upload", r.status_code == 200 and r.json().get("avatar_url"), r.text[:200])
r = requests.post(API + "/me/avatar", headers=H(ta), files={"file": ("a.txt", b"hi", "text/plain")}); chk("avatar bad type 400", r.status_code == 400)
print(f"\nPASSED {R['p']} FAILED {R['f']}")
