#!/usr/bin/env python3
"""
stamp_chrome.py: write the site's shared chrome into every page, so it is the
same everywhere (site 4.0, Nov 29 2026).

The site has no templates: every page carries its own copy of the rail (the
left column), the footer's links and the phone dock. Before 4.0 a nav change
meant hand editing eight files, and the copies drifted (the 404's privacy link
was relative, every footer linked a dead Bluesky handle). Change the blocks
below and run this; it rewrites the copies in place and touches nothing else:

  * <aside class="rail"> ... </aside>          the whole rail, "is-here" per page
  * the third <span> of .footer__bar           the footer's link groups
  * <nav class="dock"> ... </nav>              the phone dock
  * data/club.js + assets/js/live.js           added before main.js if missing
    (the rail's Sticker Club card reads them on every page)
  * the old Bluesky handle                     jiansketch.bsky.social -> jiansketch.com

Per page differences stay: the barcode label, the marquee, the page itself.
404.html gets root relative paths ("/home"), because Pages serves it at any
depth (see the 404 note in the README).

Run:  python tools/stamp_chrome.py          (prints what changed)
      python tools/stamp_chrome.py --check  (changes nothing, exits 1 if a page is out of date)
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# page file -> which rail row is "here" (None = no row lights up)
PAGES = {
    "home.html": "home",
    "art.html": "art",
    "stickerclub.html": "stickerclub",
    "commissions.html": "commissions",
    "free.html": "free",
    "about.html": "about",
    "blog.html": None,
    "privacy.html": None,
    "404.html": None,
}

# Dec 3 2026: everything that says CLUB opens Patreon directly again, as before site 4.0 (the rail row, the rail card, the
# footer word, the phone dock; home.html's JOIN buttons and door and commissions.html's tier button by hand). /stickerclub
# stays, linked from SEE THE PACKS, SEE PAST PACKS and the pack pictures.
PATREON = "https://www.patreon.com/jiansketch"
OUTSIDE = {"stickerclub": PATREON}  # a rail row that opens another site instead of its page

NAV = [  # (key, label, extra class)
    ("home", "HOME", ""),
    ("art", "ART", ""),
    ("stickerclub", "STICKER CLUB", " nav-btn--club"),
    ("commissions", "COMMISSIONS", ""),
    ("free", "FREE STUFF", ""),
    ("about", "ABOUT", ""),
]


def rail(here, p):
    rows = "\n".join(
        ('      <a class="nav-btn%s%s" href="%s" target="_blank" rel="noopener">%s</a>' % (extra, " is-here" if key == here else "", OUTSIDE[key], label)
         if key in OUTSIDE else
         '      <a class="nav-btn%s%s" href="%s%s">%s</a>' % (extra, " is-here" if key == here else "", p, key, label))
        for key, label, extra in NAV
    )
    return """<aside class="rail">
    <div class="brand">
      <a class="brand__logo" href="{p}home"><img class="brand__logo-img" src="{p}assets/img/logo.png" alt="JIAN" /></a>
      <span class="brand__tag">fast food for your eyes</span>
      <span class="brand__who">Justin You — <b>illustrator, NYC.</b></span>
    </div>

    <!-- (Nov 29 2026, site 4.0) stamped by tools/stamp_chrome.py: edit it there, not here.
         STICKER CLUB and COMMISSIONS are pages in the list now; BLOG moved to the footer.
         COMMS OPEN still goes straight to VGen (Sep 5 2026, Justin). -->
    <nav class="navbar">
      <button class="nav-btn nav-btn--menu" type="button">MENU ☰</button>
{rows}
      <a class="nav-btn nav-btn--shop" href="https://jiansketch.bigcartel.com/" target="_blank" rel="noopener">SHOP</a>
      <a class="nav-btn nav-btn--comms" href="https://vgen.co/jiansketch" target="_blank" rel="noopener">COMMS OPEN</a>
      <a class="nav-btn nav-btn--img nav-btn--patreon" href="https://www.patreon.com/jiansketch" target="_blank" rel="noopener"><img src="{p}assets/img/patreon02.png" alt="Patreon" /></a>
      <a class="nav-btn nav-btn--kofi" href="https://ko-fi.com/N4N426AHW" target="_blank" rel="noopener"><span class="nav-btn__cup" aria-hidden="true">&#9749;</span>KO-FI</a>
    </nav>

    <!-- the club, on every page: the newest pack's picture from data/club.js (live.js) -->
    <a class="rail-club" href="{club}" target="_blank" rel="noopener" aria-label="The Sticker Club, 15 dollars a month">
      <span class="rail-club__pic"><img data-club-img="0" alt="" /></span>
      <span class="rail-club__txt"><b>STICKER CLUB</b><span>THE <span data-club-monthword>NOVEMBER</span> PACK</span><i class="tag">$15/MO</i></span>
    </a>

    <div class="util-bar">
      <button class="nav-btn nav-btn--sug" type="button" aria-pressed="true">SUGGESTIVE: ON</button>
      <button class="nav-btn nav-btn--sound" type="button" aria-pressed="true">SOUND: ON</button>
      <button class="nav-btn nav-btn--dark theme-switch" type="button" role="switch" aria-checked="false" aria-label="Toggle dark mode">
        <span class="theme-switch__track">
          <span class="theme-switch__sun">☀</span>
          <span class="theme-switch__moon">☾</span>
          <span class="theme-switch__knob"></span>
        </span>
      </button>
    </div>
  </aside>""".format(p=p, rows=rows, club=PATREON)


def links(p):
    return """<span class="footer__links">
        <span><em>BUY</em><a href="https://jiansketch.bigcartel.com/">shop</a><a href="{club}">sticker club</a><a href="https://vgen.co/jiansketch">commissions</a></span>
        <span><em>FOLLOW</em><a href="https://www.youtube.com/@jiansketch">youtube</a><a href="https://www.tiktok.com/@jiansketch">tiktok</a><a href="https://www.instagram.com/jiansketch/">ig</a><a href="https://x.com/jiansketch">x</a><a href="https://bsky.app/profile/jiansketch.com">bsky</a></span>
        <span><em>MORE</em><a href="https://www.patreon.com/jiansketch">patreon</a><a href="https://ko-fi.com/N4N426AHW">ko-fi</a><a href="{p}blog">blog</a><a href="{p}feed.xml">rss</a><a href="{p}privacy">privacy</a></span>
      </span>""".format(p=p, club=PATREON)


def dock(p):
    return """<nav class="dock" aria-label="Quick links">
    <a class="dock--shop" href="https://jiansketch.bigcartel.com/" target="_blank" rel="noopener">SHOP</a>
    <a href="https://vgen.co/jiansketch" target="_blank" rel="noopener">COMMS</a>
    <a class="dock--club" href="{club}" target="_blank" rel="noopener">♥ CLUB</a>
  </nav>""".format(p=p, club=PATREON)


RAIL_RX = re.compile(r'<aside class="rail">.*?</aside>', re.S)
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
    out, n1 = RAIL_RX.subn(lambda m: rail(here, p), out, count=1)
    out, n2 = FOOT_RX.subn(lambda m: m.group(1) + links(p) + m.group(2), out, count=1)
    out, n3 = DOCK_RX.subn(lambda m: dock(p), out, count=1)
    main_tag = '<script src="%sassets/js/main.js"></script>' % p
    club_tag = '<script src="%sdata/club.js"></script>' % p
    live_tag = '<script src="%sassets/js/live.js"></script>' % p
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
