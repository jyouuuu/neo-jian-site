#!/usr/bin/env python3
"""Regenerate the primary navigation, character links, footer and phone dock.
Run python tools/stamp_chrome.py to write pages, or pass --check to verify.
The custom 404 uses absolute paths so navigation works from any depth.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# page file -> which navigation item is "here" (None = no row lights up)
PAGES = {
    "home.html": "home",
    "art.html": "art",
    "animations.html": "animations",
    "guestbook.html": "guestbook",
    "stickerclub.html": "stickerclub",
    "commissions.html": "commissions",
    "free.html": "free",
    "about.html": "about",
    "blog.html": None,
    "privacy.html": None,
    "404.html": None,
}

# The Club menu opens the current pack and archive. Paid buttons open the $15 tier.
CHECKOUT = "https://www.patreon.com/checkout/jiansketch?rid=24478264"
NAV = [
    ("home", "Home"), ("art", "Art"), ("animations", "Animations"),
    ("stickerclub", "Sticker Club"), ("commissions", "Commissions"),
    ("free", "Free stuff"), ("about", "About"),
]

# Character, thumbnail key, zoom, horizontal and vertical face position.
# Each portrait is drawn from the regular, unflagged collection.
CAST = [
    ("Mina", "2026/104", 155, 51, 34),
    ("Skully", "2026/116", 126, 45, 44),
    ("Ivy", "2026/158", 210, 44, 20.5),
    ("Silver", "2026/23", 253, 33, 83),
    ("Team Leader", "2026/124", 130, 49, 35),
    ("Holliday", "2026/72", 174, 58, 35),
    ("Vyper", "2026/39", 133, 51, 48),
    ("Meow Skulls", "2026/78", 128, 50, 34),
    ("Rivet", "2025/icon_rivety", 117, 53, 53),
    ("Graves", "2026/21", 149, 51, 40),
    ("Miku", "2025/mikuaura", 113, 48, 45),
    ("Peni Parker", "2025/omg_peni_eto", 134, 39, 48),
]


def cast_strip(p):
    from urllib.parse import quote
    tiles = "\n".join(
        f'        <a href="{p}art#tag={quote(name)}" data-character="{name}" title="{name}" aria-label="Browse {name} art" style="--zoom:{zoom}%;--x:{x}%;--y:{y}%"><span class="cast-photo"><img src="{p}art/thumbs/{key}.webp" alt="" width="320" height="320" decoding="async" /></span><span class="cast-caption">{name}<small></small></span></a>'
        for name, key, zoom, x, y in CAST
    )
    return f"""
    <nav class="cast" aria-label="Art by character">
      <div class="cast-intro">
        <strong>art by character</strong>
        <a class="cast-all" href="{p}art">all art →</a>
      </div>
      <button type="button" class="cast-prev" aria-controls="cast-list" aria-label="Previous characters">‹</button>
      <div class="cast-line" id="cast-list">
{tiles}
      </div>
      <button type="button" class="cast-next" aria-controls="cast-list" aria-label="Next characters">›</button>
    </nav>"""


def rail(here, p):
    rows = "\n".join(
        '          <a class="station-link" href="%s%s"%s>%s</a>' % (p, key, ' aria-current="page"' if key == here else "", name)
        for key, name in NAV
    )
    return f"""<header class="channel-head">
    <nav class="channel-nav" aria-label="Main">
      <a class="channel-logo" href="{p}home"><img src="{p}assets/img/logo.png" alt="Jiansketch home" width="130" height="77" /></a>
      <button type="button" class="nav-btn--menu" aria-controls="channel-menu" aria-expanded="false">MENU ☰</button>
      <div id="channel-menu">
        <div class="station-links">
{rows}
        </div>
        <div class="station-tools">
          <span class="station-motto">[fast food for your eyes]</span>
          <a class="station-book" href="{p}guestbook">Guestbook</a>
          <a href="https://vgen.co/jiansketch" class="nav-btn--comms" target="_blank" rel="noopener">Comms open</a>
          <button type="button" class="nav-btn--sug" aria-pressed="true">Suggestive on</button>
          <button type="button" class="nav-btn--sound" aria-pressed="true">Sound on</button>
          <button type="button" class="nav-btn--dark" role="switch" aria-label="Dark mode" aria-checked="false" title="Switch color theme">☾</button>
        </div>
      </div>
      <a class="channel-shop" href="https://jiansketch.bigcartel.com/" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 7h16l1.5 14h-19zM8 10V6a4 4 0 0 1 8 0v4"/></svg> Shop</a>
    </nav>{cast_strip(p) if here in ("home", "art") else ""}
  </header>"""


def links(p):
    return """<span class="footer__links">
        <span><em>BUY</em><a href="https://jiansketch.bigcartel.com/">shop</a><a href="{p}stickerclub">sticker club</a><a href="https://vgen.co/jiansketch">commissions</a></span>
        <span><em>FOLLOW</em><a href="https://www.youtube.com/@jiansketch">youtube</a><a href="https://www.tiktok.com/@jiansketch">tiktok</a><a href="https://www.instagram.com/jiansketch/">ig</a><a href="https://x.com/jiansketch">x</a><a href="https://bsky.app/profile/jiansketch.com">bsky</a></span>
        <span><em>EXPLORE</em><a href="{p}animations">animations</a><a href="{p}guestbook">guestbook</a></span>
        <span><em>MORE</em><a href="https://www.patreon.com/jiansketch">patreon</a><a href="https://ko-fi.com/N4N426AHW">ko-fi</a><a href="{p}blog">blog</a><a href="{p}feed.xml">rss</a><a href="{p}privacy">privacy</a></span>
      </span>""".format(p=p, club=CHECKOUT)


def dock(p):
    return """<nav class="dock" aria-label="Quick links">
    <a class="dock--shop" href="https://jiansketch.bigcartel.com/" target="_blank" rel="noopener">SHOP</a>
    <a href="https://vgen.co/jiansketch" target="_blank" rel="noopener">COMMS</a>
    <a class="dock--club" href="{club}" target="_blank" rel="noopener">Sticker Club</a>
  </nav>""".format(p=p, club=CHECKOUT)


RAIL_RX = re.compile(r'<aside class="rail">.*?</aside>|<header class="channel-head">.*?</header>', re.S)
FOOT_RX = re.compile(r'(<div class="footer__bar">\s*<span>.*?</span>\s*<span>.*?</span>\s*).*?(\s*</div>\s*<div class="barcode-zone">)', re.S)
DOCK_RX = re.compile(r'<nav class="dock".*?</nav>', re.S)


def stamp(name, here):
    path = os.path.join(ROOT, name)
    with open(path, "rb") as f:
        raw = f.read()
    # keep the page's own line endings (git checks some out as CRLF on this PC)
    crlf = raw.count(b"\r\n") > 3
    src = raw.decode("utf-8").replace("\r\n", "\n")
    p = "/" if name == "404.html" else ""
    out = src
    shared_css = '<link rel="stylesheet" href="%sassets/css/jian.css" />' % p
    if shared_css not in out:
        out = out.replace('</head>', '  ' + shared_css + '\n</head>', 1)
    revision = "2026121203"
    out = re.sub(r'assets/css/channel\.css(?:\?v=\d+)?(?=")', 'assets/css/channel.css?v=' + revision, out)
    theme = '<link rel="stylesheet" href="%sassets/css/channel.css?v=%s" />' % (p, revision)
    if theme not in out:
        out = out.replace('</head>', '  ' + theme + '\n</head>', 1)
    out, n1 = RAIL_RX.subn(lambda m: rail(here, p), out, count=1)
    out, n2 = FOOT_RX.subn(lambda m: m.group(1) + links(p) + m.group(2), out, count=1)
    out, n3 = DOCK_RX.subn(lambda m: dock(p), out, count=1)
    # Keep returning visitors from loading old scripts against the new markup.
    out = re.sub(r'assets/js/(live|main|reel|wall|deck)\.js(?:\?v=\d+)?(?=")',
                 lambda m: "assets/js/%s.js?v=%s" % (m[1], revision), out)
    main_tag = '<script src="%sassets/js/main.js?v=%s"></script>' % (p, revision)
    club_tag = '<script src="%sdata/club.js"></script>' % p
    live_tag = '<script src="%sassets/js/live.js?v=%s"></script>' % (p, revision)
    if main_tag in out:
        add = ""
        if club_tag not in out:
            add += club_tag + "\n  "
        if live_tag not in out:
            add += live_tag + "\n  "
        if add:
            out = out.replace(main_tag, add + main_tag, 1)
    out = out.replace("bsky.app/profile/jiansketch.bsky.social", "bsky.app/profile/jiansketch.com")
    missing = [k for k, n in (("rail", n1), ("footer", n2), ("dock", n3)) if not n]
    if crlf:
        src, out = src.replace("\n", "\r\n"), out.replace("\n", "\r\n")
    return path, src, out, missing


def main():
    check = "--check" in sys.argv
    stale = 0
    for name, here in PAGES.items():
        if not os.path.exists(os.path.join(ROOT, name)):
            print("skip (no file):", name)
            continue
        path, src, out, missing = stamp(name, here)
        if missing:
            print("%-18s NOT FOUND: %s" % (name, ", ".join(missing)))
        if out != src:
            stale += 1
            if check:
                print("%-18s out of date" % name)
            else:
                with open(path, "wb") as f:
                    f.write(out.encode("utf-8"))
                print("%-18s stamped" % name)
        else:
            print("%-18s already current" % name)
    if check and stale:
        sys.exit(1)


if __name__ == "__main__":
    main()
