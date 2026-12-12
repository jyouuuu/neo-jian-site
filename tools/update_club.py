#!/usr/bin/env python3
"""
update_club.py: refresh data/club.js, the Sticker Club's packs, from his own
Bluesky posts (site 4.0, Nov 29 2026, Justin: "more advertisement for other
things like the sticker club").

A PACK is a post of his whose text STARTS with the month and STICKER CLUB:
  "NOVEMBER STICKER CLUB / 2 stickers (1 holo) + 1 Mina bride postcard"
  "STICKER CLUB FEB 2026"
A reveal for the current month leads the site. When he posts the next reveal
on Bluesky in that shape, the site picks it up at the next run by itself.
EXTRA adds older club posts that are not in that shape (the club's first post).
A "LAST CALL: ..." post never counts: the month has to come first.

The pictures STAY on Bluesky's CDN. Nothing of his art is copied into this
repo (his rule: no art of his is committed without his word).

SUGGESTIVE: every pack picture counts as suggestive, so a visitor who turns
SUGGESTIVE off never sees it, unless its post is listed in CLEAN.

Writes data/club.js:
  window.JIAN_CLUB = {packs: [{ym, month, line, img, thumb, w, h, post, sug}]}
Keeps the old file if Bluesky can't be reached (exit 0).

Run it any time:  python tools/update_club.py
Also runs in .github/workflows/update-x.yml, three times a day.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "club.js")
ACTOR = "jiansketch.com"
API = "https://public.api.bsky.app/xrpc/"
PAGES = 10            # 100 posts a page; the account had 745 posts on Nov 29 2026

# older club posts that are not "<MONTH> STICKER CLUB" reveals: post id -> how to show it
EXTRA = {
    "3mmesegxah52t": {"line": "2 stickers + 1 postcard"},           # May 2026 promo card
    "3lbvdb4mnz22y": {"line": "the first pack: Momo and Aira stickers", "month": "NOVEMBER 2024"},
}
# pack pictures checked by eye as clean (shown even with SUGGESTIVE off)
CLEAN = {"3metixyfr2l2j", "3mmesegxah52t", "3lbvdb4mnz22y"}

MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY",
          "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"]
MON_RX = r"(JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|MAY|JUNE?|JULY?|AUG(?:UST)?|SEPT?(?:EMBER)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?)"
RX_A = re.compile(r"^\W*" + MON_RX + r"\.?(?:\s+(\d{4}))?\s+STICKER\s+CLUB\b", re.I)
RX_B = re.compile(r"^\W*STICKER\s+CLUB\s+" + MON_RX + r"\.?\s+(\d{4})\b", re.I)
NOT_TEXT = re.compile("[\U0001F000-\U0001FAFF☀-➿⬀-⯿️‍]")


def get(method, params):
    url = API + method + "?" + urllib.parse.urlencode(params, doseq=True)
    for k in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "jiansketch-site-feed/1.0"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except (urllib.error.URLError, TimeoutError):
            if k == 2:
                raise
            time.sleep(5 * (k + 1))


def month_index(word):
    w = word.upper()
    for i, m in enumerate(MONTHS):
        if m.startswith(w[:3]):
            return i + 1
    return None


def images_of(post):
    emb = post.get("embed") or {}
    t = emb.get("$type", "")
    if t.startswith("app.bsky.embed.recordWithMedia"):
        emb = emb.get("media") or {}
        t = emb.get("$type", "")
    if not t.startswith("app.bsky.embed.images"):
        return []
    return emb.get("images") or []


def clean_line(s):
    s = NOT_TEXT.sub("", s)
    return " ".join(s.split()).strip(" /-")


def pack_from(post, extra=None):
    rec = post.get("record") or {}
    text = rec.get("text") or ""
    created = (rec.get("createdAt") or "")[:10]
    imgs = images_of(post)
    if not imgs or len(created) < 7:
        return None
    rkey = post["uri"].rsplit("/", 1)[-1]
    year, mon = int(created[:4]), int(created[5:7])
    month_label = None
    m = RX_A.match(text)
    if m:
        mi = month_index(m.group(1))
        y = int(m.group(2)) if m.group(2) else year + int(mi == 1 and mon == 12) - int(mi == 12 and mon == 1)
        month_label, ym = "%s %d" % (MONTHS[mi - 1], y), "%04d-%02d" % (y, mi)
        line = clean_line(text[m.end():]).lstrip(":–—- ")
    else:
        m = RX_B.match(text)
        if m:
            mi, y = month_index(m.group(1)), int(m.group(2))
            month_label, ym = "%s %d" % (MONTHS[mi - 1], y), "%04d-%02d" % (y, mi)
            line = clean_line(text[m.end():]).lstrip(":–—- ")
        elif extra is not None:
            month_label, ym = "%s %d" % (MONTHS[mon - 1], year), "%04d-%02d" % (year, mon)
            line = ""
        else:
            return None
    if extra:
        line = extra.get("line", line)
        month_label = extra.get("month", month_label)
    im = imgs[0]
    ar = im.get("aspectRatio") or {}
    return {
        "ym": ym,
        "month": month_label,
        "line": line,
        "img": im.get("fullsize", ""),
        "thumb": im.get("thumb", ""),
        "w": ar.get("width", 0),
        "h": ar.get("height", 0),
        "post": "https://bsky.app/profile/%s/post/%s" % (ACTOR, rkey),
        "sug": 0 if rkey in CLEAN else 1,
        "_rkey": rkey,
        "_at": rec.get("createdAt", ""),
    }


def collect():
    packs, cursor = {}, None
    for _ in range(PAGES):
        q = {"actor": ACTOR, "filter": "posts_no_replies", "limit": 100}
        if cursor:
            q["cursor"] = cursor
        d = get("app.bsky.feed.getAuthorFeed", q)
        for item in d.get("feed", []):
            if item.get("reason"):
                continue                                # a repost, not his post
            p = pack_from(item["post"])
            if p and p["_rkey"] not in packs:
                packs[p["_rkey"]] = p
        cursor = d.get("cursor")
        if not cursor:
            break
    did = get("com.atproto.identity.resolveHandle", {"handle": ACTOR})["did"]
    uris = ["at://%s/app.bsky.feed.post/%s" % (did, k) for k in EXTRA if k not in packs]
    if uris:
        for post in get("app.bsky.feed.getPosts", {"uris": uris}).get("posts", []):
            k = post["uri"].rsplit("/", 1)[-1]
            p = pack_from(post, EXTRA.get(k, {}))
            if p:
                packs[k] = p
    # one pack per month: the newest post for that month wins
    by_month = {}
    for p in sorted(packs.values(), key=lambda p: p["_at"]):
        by_month[p["ym"]] = p
    out = sorted(by_month.values(), key=lambda p: p["ym"], reverse=True)
    for p in out:
        p.pop("_rkey", None)
        p.pop("_at", None)
    return out


def main():
    try:
        packs = collect()
        if not packs:
            raise ValueError("no club posts found")
    except Exception as e:
        print("kept the old data/club.js (%s)" % e, file=sys.stderr)
        return
    body = ("// generated by tools/update_club.py, do not hand-edit (see the notes at its top)\n"
            "window.JIAN_CLUB = " + json.dumps({"packs": packs}, indent=2, ensure_ascii=False) + ";\n")
    try:
        with open(OUT, encoding="utf-8") as f:
            if f.read() == body:
                print("no change (%d packs, newest %s)" % (len(packs), packs[0]["month"]))
                return
    except FileNotFoundError:
        pass
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(body)
    print("wrote %s: %d packs, newest %s" % (os.path.relpath(OUT, ROOT), len(packs), packs[0]["month"]))


if __name__ == "__main__":
    main()
