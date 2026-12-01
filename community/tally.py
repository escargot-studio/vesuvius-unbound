"""Nightly tally of community votes on workbench joins.

Reads votes from GitHub issues labelled "votes" (made with the issue form) and from files under contributions/<login>/,
applies the checks below, and writes community/tally.json and community/CONTRIBUTORS.md. It never changes the fibre data:
a join only gets a status tag, and community/overrides.json (edited by the maintainer) always wins.

Checks, in order:
  1. One vote per GitHub account per join. The newest answer wins; older ones are dropped, not added.
  2. Accounts younger than 30 days at the time of sending, or with no other public activity, are not counted.
  3. Impossibly fast answers are dropped: any answer given less than 2 s after the join came on screen, and whole sends
     where the median time per join is under 2 s.
  4. Hidden test joins. Some joins have a known answer set by the maintainer (secret GOLD_JOINS, never in this repo).
     A voter counts only after answering at least 3 of them (or all, if fewer exist) with 80% or more right.
     Until the maintainer has set test joins, no voter counts and no join can be confirmed.
  5. A join is "crowd-confirmed" when at least 15 counted voters answered it, 90% or more gave the same answer, and that
     answer is not "can't tell". If the model judges (secret MODEL_JOINS, optional) disagree, it is "needs-review" instead.
     With 15 or more counted voters but less than 90% agreement it is "needs-review" (split). Otherwise "collecting".

usage: python3 community/tally.py            (env: GITHUB_REPOSITORY, GITHUB_TOKEN; optional GOLD_JOINS, MODEL_JOINS)
       python3 community/tally.py --offline <votes.json>   (test without GitHub: a list of {login, created, account_created,
                                                             active, body})
"""
import datetime as dt, glob, json, os, re, statistics, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "community")
MARKS = ("right", "wrong", "jump", "notpap", "unsure")
MIN_VOTES, AGREE, MIN_AGE_DAYS = 15, 0.90, 30
MIN_MS, GOLD_MIN, GOLD_PASS = 2000, 3, 0.80
SHOW_AT = 3              # counts per answer are published once this many counted voters answered a join


def iso(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def gh(path):
    url = "https://api.github.com/" + path
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "vesuvius-unbound-tally",
                                               "Authorization": "Bearer " + os.environ.get("GITHUB_TOKEN", "")})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def valid_keys():
    keys = set()
    for f in glob.glob(os.path.join(ROOT, "apps", "workbench", "blk", "*", "block.json")):
        d = json.load(open(f))
        blk = d["meta"]["block"]
        for j in d["joins"]:
            keys.add(f"{blk}_{j['a']}{'e' if j['ae'] else 's'}_{j['b']}{'e' if j['be'] else 's'}")
    return keys


def parse(body):
    """Pull the vote record out of an issue body or file. Returns None if it is not one."""
    if not body:
        return None
    i, k = body.find("{"), body.rfind("}")
    if i < 0 or k <= i:
        return None
    try:
        d = json.loads(body[i:k + 1])
    except ValueError:
        return None
    if not isinstance(d, dict) or d.get("v") != 1 or not isinstance(d.get("m"), list):
        return None
    return d


def env_map(name):
    try:
        d = json.loads(os.environ.get(name) or "{}")
        return {k: v for k, v in d.items() if v in MARKS} if isinstance(d, dict) else {}
    except ValueError:
        return {}


def gather_online():
    repo = os.environ["GITHUB_REPOSITORY"]
    sends, users = [], {}
    page = 1
    while True:
        items = gh(f"repos/{repo}/issues?labels=votes&state=all&per_page=100&page={page}")
        for it in items:
            if "pull_request" in it:
                continue
            sends.append({"login": it["user"]["login"], "created": it["created_at"], "body": it.get("body") or "",
                          "source": f"issue #{it['number']}"})
        if len(items) < 100:
            break
        page += 1
    for f in sorted(glob.glob(os.path.join(ROOT, "contributions", "*", "*.json"))):
        login = os.path.basename(os.path.dirname(f))
        sends.append({"login": login, "created": None, "body": open(f, encoding="utf-8").read(),
                      "source": "contributions/" + login + "/" + os.path.basename(f)})
    for s in sends:
        lg = s["login"]
        if lg in users:
            continue
        try:
            u = gh(f"users/{lg}")
            active = (u.get("public_repos", 0) + u.get("public_gists", 0) + u.get("followers", 0) + u.get("following", 0)) > 0
            if not active:
                active = len(gh(f"users/{lg}/events/public?per_page=5")) > 0
            users[lg] = {"account_created": u["created_at"], "active": active, "bot": u.get("type") != "User"}
        except Exception:
            users[lg] = None
    return sends, users


def gather_offline(path):
    raw = json.load(open(path))
    sends, users = [], {}
    for r in raw:
        sends.append({"login": r["login"], "created": r.get("created"), "body": r["body"] if isinstance(r["body"], str) else json.dumps(r["body"]),
                      "source": r.get("source", "test")})
        users[r["login"]] = {"account_created": r["account_created"], "active": r.get("active", True), "bot": False}
    return sends, users


def tally(sends, users, gold, model, overrides, keys, now):
    why = {}                                           # login -> reason not counted
    latest = {}                                        # (login, key) -> (time, mark)
    received = {}                                      # key -> set of logins (before any check)
    for s in sends:
        lg, u = s["login"], users.get(s["login"])
        d = parse(s["body"])
        if d is None:
            why.setdefault(lg, "could not read the answers"); continue
        sent = iso(s["created"]) if s["created"] else iso(d.get("sent") or now.isoformat())
        rows = [r for r in d["m"] if isinstance(r, list) and len(r) >= 3 and r[0] in keys and r[1] in MARKS]
        for r in rows:
            received.setdefault(r[0], set()).add(lg)
        if u is None:
            why[lg] = "account could not be checked"; continue
        if u["bot"]:
            why[lg] = "not a person's account"; continue
        if (sent - iso(u["account_created"])).days < MIN_AGE_DAYS:
            why[lg] = "account younger than 30 days"; continue
        if not u["active"]:
            why[lg] = "account has no other public activity"; continue
        times = [float(r[2]) for r in rows if isinstance(r[2], (int, float))]
        if len(rows) >= 5 and times and statistics.median(times) < MIN_MS:
            why.setdefault(lg, "answers came too fast"); continue
        for r in rows:
            if not isinstance(r[2], (int, float)) or r[2] < MIN_MS:
                continue
            k = (lg, r[0])
            if k not in latest or latest[k][0] <= sent:
                latest[k] = (sent, r[1])
    by_voter = {}
    for (lg, key), (_, mark) in latest.items():
        by_voter.setdefault(lg, {})[key] = mark
    voters = {}
    for lg, ans in by_voter.items():
        g = [(ans[k], gold[k]) for k in gold if k in ans and ans[k] != "unsure"]
        need = min(GOLD_MIN, len(gold))
        if not gold:
            voters[lg] = {"counted": False, "why": "waiting for test joins"}
        elif len(g) < need:
            voters[lg] = {"counted": False, "why": f"answered {len(g)} of the {need} test joins needed"}
        else:
            ok = sum(a == b for a, b in g) / len(g)
            voters[lg] = {"counted": ok >= GOLD_PASS, "why": "" if ok >= GOLD_PASS else "missed too many test joins"}
        voters[lg]["answers"] = len(ans)
    for lg, w in why.items():
        if lg not in voters:
            voters[lg] = {"counted": False, "why": w, "answers": 0}
    joins = {}
    for key in sorted(keys):
        counts = {}
        for lg, ans in by_voter.items():
            if voters[lg]["counted"] and key in ans:
                counts[ans[key]] = counts.get(ans[key], 0) + 1
        n = sum(counts.values())
        top, top_n = (max(counts.items(), key=lambda kv: kv[1]) if counts else (None, 0))
        if n >= MIN_VOTES and top_n / n >= AGREE and top != "unsure":
            status = "needs-review" if key in model and model[key] != top else "crowd-confirmed"
        elif n >= MIN_VOTES:
            status = "needs-review"
        else:
            status = "collecting"
        rec = {"received": len(received.get(key, ())), "counted": n, "status": status}
        if n >= SHOW_AT:
            rec["counts"] = counts
        if status == "crowd-confirmed":
            rec["answer"] = top
        if key in overrides:                           # the maintainer's word wins, and can undo anything
            o = overrides[key]
            rec["status"] = "set-by-maintainer"
            rec["answer"] = o.get("answer") if isinstance(o, dict) else o
        joins[key] = rec
    return {"updated": now.strftime("%Y-%m-%dT%H:%MZ"), "test_joins_set": bool(gold),
            "rules": {"min_votes": MIN_VOTES, "agree": AGREE, "min_account_age_days": MIN_AGE_DAYS, "min_ms_per_answer": MIN_MS},
            "joins": joins}, voters


def contributors_md(voters):
    counted = sorted((lg for lg, v in voters.items() if v["counted"]), key=str.lower)
    waiting = sorted((lg for lg, v in voters.items() if not v["counted"] and v["answers"]), key=str.lower)
    out = ["# Contributors", "", "People whose join checks count towards the tally. Thank you.", ""]
    out += [f"- [@{lg}](https://github.com/{lg}) ({voters[lg]['answers']} joins)" for lg in counted] or ["- No counted voters yet."]
    if waiting:
        out += ["", f"{len(waiting)} more people have sent answers that are not counted yet (most often because test joins are not set yet,",
                "or because they have not answered enough of them).", ""]
    return "\n".join(out) + "\n"


def main():
    now = dt.datetime.now(dt.timezone.utc)
    if len(sys.argv) > 2 and sys.argv[1] == "--offline":
        sends, users = gather_offline(sys.argv[2])
    else:
        sends, users = gather_online()
    ov_path = os.path.join(OUT, "overrides.json")
    overrides = json.load(open(ov_path)) if os.path.exists(ov_path) else {}
    overrides = {k: v for k, v in overrides.items() if not k.startswith("_")}
    t, voters = tally(sends, users, env_map("GOLD_JOINS"), env_map("MODEL_JOINS"), overrides, valid_keys(), now)
    old = {}
    p = os.path.join(OUT, "tally.json")
    if os.path.exists(p):
        old = json.load(open(p))
    if {k: v for k, v in old.items() if k != "updated"} != {k: v for k, v in t.items() if k != "updated"}:
        json.dump(t, open(p, "w"), indent=1, sort_keys=True)
        open(os.path.join(OUT, "CONTRIBUTORS.md"), "w").write(contributors_md(voters))
    st = {}
    for v in t["joins"].values():
        st[v["status"]] = st.get(v["status"], 0) + 1
    print(f"{len(sends)} sends, {sum(v['counted'] for v in voters.values())} counted voters of {len(voters)}; joins: {st}")


if __name__ == "__main__":
    main()
