"""Counted short links: jiansketch.com/club, /shop, /vgen ... (Nov 13 2026, made for the bios).

Since Dec 3 2026 no profile uses them (README, "Counted short links"): they stay up for old posts, and none goes back into
a bio without Justin's word.

(Justin: "help me build click through rate for all my links and who is actually clicking on sites, why they are
clicking, what posts are getting them to click and most importantly what they are clicking".)

Every bio pointed straight at Patreon, the shop or VGen, so nothing counted a tap. Each link below is a tiny page that
counts ONE visit in the site's Google Analytics (property G-NRPNK1EVQ2, the same one as the shop) and then sends the
person on. The Post Scheduler's "Link clicks" page reads those counts back.

What the page works out before it sends the visit, in this order:
  1. an explicit tag on the link:  jiansketch.com/shop?bsky   (Bluesky's app sends no referrer, so it needs one)
  2. Instagram's own tags (it adds utm_source=ig to every bio link by itself)
  3. the app's browser (Instagram, TikTok, Facebook, Threads, X, Discord, Reddit, Snapchat say so in their user agent)
  4. the referrer (t.co is X, youtube.com is YouTube, ...)
  5. otherwise "direct"
It sends that as utm_source, utm_medium=link, utm_campaign=links, utm_content=<slug> on the counted page view, and adds
the same tags to the destination, so the shop's own Analytics knows which profile sent the person in.

NO WAITING (Dec 2 2026, Justin, about the X bio's jiansketch.com/club: "have the link hyper link to the patreon and make
it quicker"). The page used to load Google's gtag.js first, count, and only then move on, which was most of the wait. Now
it sends that same one hit by hand (sendBeacon, so it outlives the page) and moves on in the same instant; nothing is
downloaded on the way. The hit and the two cookies (_ga and _ga_<id>) are the ones gtag.js itself writes, so a visitor
is still one person on the whole site, and the Analytics opt out add on that /privacy links to still means no count.

Run it after changing LINKS:  python tools/make_links.py   (writes the pages, data/links.json and the privacy note).
Safe to run again.
"""
import html
import json
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
GA_ID = "G-NRPNK1EVQ2"
UPDATED = "2026-12-03"

# patreon.com/jiansketch forwards everyone to this address (checked Dec 2 2026: phones, computers, the X app). Linking to
# it directly skips that forward, about 0.2 s.
PATREON = "https://www.patreon.com/cw/jiansketch"

# slug, where it goes, what the page says while it opens, short name of the destination (the Post Scheduler shows it)
# /club goes STRAIGHT to Patreon (Dec 2 2026, Justin: "have the link hyper link to the patreon and make it quicker").
# From Nov 29 to Dec 2 it opened the site's own /stickerclub first; that page is still there, only not behind this link.
LINKS = [
    ("club", PATREON, "the Sticker Club on Patreon", "Patreon"),
    ("patreon", PATREON, "Patreon", "Patreon"),
    ("shop", "https://jiansketch.bigcartel.com/", "the shop", "Shop"),
    ("vgen", "https://vgen.co/jiansketch", "commissions on VGen", "VGen"),
    ("youtube", "https://www.youtube.com/@jiansketch", "YouTube", "YouTube"),
    ("x", "https://x.com/jiansketch", "X", "X"),
]

# short tags a link can carry (?bsky), for apps that hide where a tap came from
TAGS = {"bsky": "bluesky", "bs": "bluesky", "x": "x", "ig": "instagram", "tt": "tiktok", "yt": "youtube", "fb": "facebook",
        "th": "threads", "dc": "discord", "rd": "reddit", "em": "email", "qr": "qr"}

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>jiansketch · {name}</title>
<!-- counted short link (Nov 13 2026), made by tools/make_links.py: one visit in Google Analytics, then on to
     {dest}. Explained on /privacy. Do not edit by hand, run the script. -->
<meta name="robots" content="noindex" />
<meta name="referrer" content="strict-origin-when-cross-origin" />
<script>
(function () {{
  var SLUG = {slug_js}, DEST = {dest_js}, GA = {ga_js}, SES = {ses_js};
  var TAGS = {tags_js};
  var out = DEST;

  function source() {{
    var q = new URLSearchParams(location.search), ua = navigator.userAgent || "", ref = "";
    try {{ ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\\./, "") : ""; }} catch (e) {{}}
    function endsWith(host, d) {{ return host === d || host.slice(-(d.length + 1)) === "." + d; }}
    var src = "";
    q.forEach(function (v, k) {{ if (!src && !v && TAGS[k]) src = TAGS[k]; }});
    if (!src && TAGS[q.get("src") || ""]) src = TAGS[q.get("src")];
    if (!src && q.get("utm_source")) src = q.get("utm_source").toLowerCase() === "ig" ? "instagram" : q.get("utm_source").toLowerCase();
    if (!src) {{
      var apps = [[/Instagram/, "instagram"], [/musical_ly|BytedanceWebview|TikTok|trill_/, "tiktok"], [/FBAN|FBAV|FB_IAB|FBIOS/, "facebook"],
                  [/Barcelona/, "threads"], [/Twitter/, "x"], [/Discord/, "discord"], [/Reddit/, "reddit"], [/Snapchat/, "snapchat"]];
      for (var i = 0; i < apps.length && !src; i++) if (apps[i][0].test(ua)) src = apps[i][1];
    }}
    if (!src && ref) {{
      var sites = [["t.co", "x"], ["x.com", "x"], ["twitter.com", "x"], ["instagram.com", "instagram"], ["tiktok.com", "tiktok"],
                   ["youtube.com", "youtube"], ["youtu.be", "youtube"], ["bsky.app", "bluesky"], ["facebook.com", "facebook"],
                   ["threads.net", "threads"], ["threads.com", "threads"], ["discord.com", "discord"], ["reddit.com", "reddit"],
                   ["patreon.com", "patreon"], ["vgen.co", "vgen"], ["jiansketch.com", "site"], ["jiansketch.bigcartel.com", "shop"]];
      for (var j = 0; j < sites.length && !src; j++) if (endsWith(ref, sites[j][0])) src = sites[j][1];
      if (!src && /(^|\\.)google\\./.test(ref)) src = "google";
      if (!src) src = ref.slice(0, 60);
    }}
    return (src || "direct").replace(/[^a-z0-9._-]/gi, "").slice(0, 60) || "direct";
  }}

  // one page_view in Google Analytics, the hit gtag.js would send, without loading gtag.js first
  function count(here) {{
    var prefs = window._gaUserPrefs;  // the Analytics opt out add on
    if (window["ga-disable-" + GA] || (prefs && prefs.ioo && prefs.ioo()) || document.getElementById("__gaOptOutExtension")) return;
    var now = Math.floor(Date.now() / 1000), jar = document.cookie;
    var id = (/(?:^|; )_ga=GA1\\.[\\d-]+\\.(\\d+\\.\\d+)/.exec(jar) || [])[1];
    var old = id && new RegExp("(?:^|; )" + SES + "=GS\\\\d\\\\.[\\\\d-]+\\\\.s?(\\\\d+)[.$]o?(\\\\d+)[.$]g?(\\\\d+)[.$]t?(\\\\d+)(\\\\$[^;]*)?").exec(jar);
    var live = old && now - old[4] < 1800;  // the same visit goes on for 30 minutes
    var cid = id || Math.floor(Math.random() * 2147483647) + "." + now;
    var sid = live ? old[1] : now, nth = live ? +old[2] : old ? +old[2] + 1 : 1, engaged = live ? 1 : 0;
    var hit = {{ v: 2, tid: GA, _p: Date.now(), cid: cid, sr: screen.width + "x" + screen.height,
                ul: (navigator.language || "").toLowerCase(), _s: 1, dl: here, dt: "link " + SLUG,
                sid: sid, sct: nth, seg: engaged, en: "page_view", _ee: 1 }};
    if (document.referrer) hit.dr = document.referrer;
    if (!old) hit._fv = 1;
    if (!id) hit._nsi = 1;
    if (!live) hit._ss = 1;
    var url = "https://www.google-analytics.com/g/collect?" + Object.keys(hit).map(function (k) {{
      return k + "=" + encodeURIComponent(hit[k]);
    }}).join("&");
    if (!navigator.sendBeacon || !navigator.sendBeacon(url)) new Image().src = url;
    var keep = "; path=/; domain=.jiansketch.com; max-age=63072000";
    document.cookie = "_ga=GA1.1." + cid + keep;
    document.cookie = SES + "=GS2.1.s" + sid + "$o" + nth + "$g" + engaged + "$t" + now + ((live && old[5]) || "$j60$l0$h0") + keep;
  }}

  function run() {{
    try {{
      var tags = "utm_source=" + encodeURIComponent(source()) + "&utm_medium=link&utm_campaign=links&utm_content=" + SLUG;
      out = DEST + (DEST.indexOf("?") < 0 ? "?" : "&") + tags;
      count("https://jiansketch.com/" + SLUG + "?" + tags);
    }} catch (e) {{}}
    location.replace(out);
  }}
  // a browser can open a page in the background before anyone asked for it: nothing is counted until they do
  if (document.prerendering) document.addEventListener("prerenderingchange", run, {{ once: true }});
  else run();
}})();
</script>
<noscript><meta http-equiv="refresh" content="0;url={dest_attr}" /></noscript>
<link rel="icon" type="image/png" href="/assets/img/favicon.png" />
<meta property="og:title" content="jiansketch · {name}" />
<meta property="og:description" content="Fast food for your eyes" />
<meta property="og:type" content="website" />
<meta property="og:url" content="https://jiansketch.com/{slug}" />
<meta property="og:image" content="https://jiansketch.com/assets/img/og.png" />
<meta name="twitter:card" content="summary_large_image" />
<style>
  html, body {{ margin: 0; height: 100%; background: #000; color: #fff; }}
  body {{ display: grid; place-items: center; font: 600 17px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; }}
  a {{ color: #ff2ea6; }}
</style>
</head>
<body>
<p>Opening <a href="{dest_attr}">{name_html}</a></p>
</body>
</html>
"""

PRIVACY_MARK = "<!-- short links (Nov 13 2026) -->"
PRIVACY_NOTE = f"""        {PRIVACY_MARK}
        <h3>Short links</h3>
        <p>Links like jiansketch.com/shop and jiansketch.com/club are how I count which of my profiles send people to the shop, Patreon, VGen and YouTube. On the way through, the page counts one visit in Google Analytics (which link it was, the app or site it was tapped in, and the rough location and device Analytics works out by itself), then sends you on. It does not see what you do on the next site.</p>
"""


def page(slug, dest, name):
    js = lambda v: json.dumps(v, ensure_ascii=False)  # noqa: E731
    return PAGE.format(slug=slug, name=html.escape(name), name_html=html.escape(name), dest=dest,
                       dest_attr=html.escape(dest, quote=True), slug_js=js(slug), dest_js=js(dest), ga_js=js(GA_ID),
                       ses_js=js("_ga_" + GA_ID[2:]), tags_js=js(TAGS))


def main():
    for slug, dest, name, _goes in LINKS:
        (SITE / f"{slug}.html").write_text(page(slug, dest, name), encoding="utf-8", newline="\n")
        print("wrote", f"{slug}.html")
    data = {"updated": UPDATED, "ga": GA_ID, "tags": TAGS,
            "links": [{"slug": s, "url": f"https://jiansketch.com/{s}", "dest": d, "name": n, "goes": g} for s, d, n, g in LINKS]}
    (SITE / "data" / "links.json").write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print("wrote data/links.json")
    priv = SITE / "privacy.html"
    text = priv.read_bytes().decode("utf-8")  # bytes, so the file keeps its own line endings
    if PRIVACY_MARK not in text:
        anchor = "        <h3>Commission requests</h3>"
        if anchor not in text:
            raise SystemExit("privacy.html changed shape: add the short links note by hand")
        nl = "\r\n" if "\r\n" in text else "\n"
        text = text.replace(anchor, PRIVACY_NOTE.replace("\n", nl) + nl + anchor, 1)
        priv.write_bytes(text.encode("utf-8"))
        print("added the short links note to privacy.html")
    else:
        print("privacy.html already has the note")


if __name__ == "__main__":
    main()
