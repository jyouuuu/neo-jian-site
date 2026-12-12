# jiansketch.com

The home of **JIANSKETCH** — clean neo-Y2K art archive with the singing wall.
Design language: **neo-Y2K street-pop** — the rickys.place skeleton (light,
clean, notched tabs) × the Japanese street-pop game-UI / 90s print-poster
style from `Pictures/style_guide` (Persona 5 / ZZZ promo graphics, AKIRA
posters): ink outlines, hard offset shadows, halftone grain, shout type,
sticker buttons, starburst badges, window-chrome boxes, barcode footers.

Type: Anton (shout display), Fredoka (rounded display), M PLUS Rounded 1c
(UI/body), PixelOperatorMono (labels) — all subset to latin woff2 in
`assets/fonts/` (196KB total; TTF sources in `tools/fonts_src/`).
Static site: plain HTML/CSS/JS, no build step, no dependencies. Fast everywhere.

## Pages

| file        | what it is                                                        |
| ----------- | ----------------------------------------------------------------- |
| `index.html`| the red 18+ gate with a direct shop link                               |
| `home` | the rotating feature, recent artwork, shop, club, videos, commissions and fanart |
| `stickerclub` | **THE STICKER CLUB** — the newest pack, the three Patreon tiers, past packs (site 4.0) |
| `commissions` | the VGen roster, card for card, plus extras and how it works |
| `art`  | **THE WALL** — the whole archive as interactive musical tiles     |
| `free` | free books / sketchbooks / icon packs                             |
| `about`| bio, contact, socials, webring                                    |
| `blog` | dated posts (linked from the footer since 4.0)                    |
| `animations` | searchable YouTube videos and Shorts |
| `guestbook` | public visitor notes curated by Jian |

## Channel layout

The checkerboard fades along the desktop margins. A small checker mark labels the character browser on the home and art pages. Edit `assets/css/channel.css` for the layout. The light and dark modes change reading surfaces while the main feature stays black.

Each portrait opens a character gallery. Edit `CAST` in `tools/stamp_chrome.py` to change the order or face crops. Use a character tag from `data/catalog.js` and a thumbnail without the suggestive flag. Counts update automatically from the catalog and the visitor's content settings. The Filters button reveals the full gallery controls. All art returns to the unfiltered wall.

## Keeping the site current

- **Shop.** The shelf and matching art read live stock and prices in `assets/js/store.js`. Update the four product slugs in `featured` in `assets/js/live.js` when the Best Sellers row changes. Update the US shipping offer in `home.html` and its copy button in `live.js` if the code changes. Check the VGen review count in `commissions.html` when updating services.
- **Art.** Add titles and tags in `data/catalog.js` using the year and piece number from `data/art.js`. For an exact product match, add its Big Cartel slug in `product`. New tiles still work without a catalog entry. Example links include `/art#p=2026/163`, `/art#tag=Mina` and `/home#shop/sets`.
- **Club.** The signup deadline rolls over at New York midnight after the last day of the month. Start a Bluesky image post with the month and STICKER CLUB. The scheduled feed job picks it up. The site dates past packs and waits for the current reveal.
- **Guestbook.** To feature a public Bluesky note that includes #JianGuestbook, reply to it from @jiansketch.com with #signed. Delete the approval reply to remove the note on the next refresh. Visitors choose whether to post. The site stores no visitor messages.
- **Navigation.** Edit `tools/stamp_chrome.py`, run `python tools/stamp_chrome.py`, then run it with `--check`.

## Earlier changes in site 4.0 (Nov 29 2026)

Justin: "check jiansketch.com, what can be made better, overhaul the site to look better and have more
usability and more advertisement for other things like the sticker club". Every list that used to be
typed into the HTML had gone stale, so 4.0 reads them from where they live:

- **The shop** (`home`, the deck's JUST IN slide, the SHOP door, the ticker): `assets/js/live.js` reads
  `api.bigcartel.com/jiansketch/products.json` in the visitor's browser (Big Cartel allows any site to
  read it). Newest first, a chip per shelf, SALE flags while a sale runs, nothing sold out, whole rows at
  any width. If Big Cartel can't be reached, only the OPEN THE SHOP button shows. Never type products in.
- **The Sticker Club packs**: `tools/update_club.py` writes `data/club.js` from his own Bluesky posts that
  START with the month and STICKER CLUB ("NOVEMBER STICKER CLUB / 2 stickers ..."). Post the next reveal
  that way and the site leads with it. Pictures stay on Bluesky's CDN (no art of his goes into the repo
  without his word). Every pack picture counts as suggestive unless its post is in `CLEAN` there.
- **The animations**: `tools/update_youtube.py` writes `data/youtube.js` from YouTube's public feeds
  (regular videos and Shorts, channel `UCh4E7OHXh46ZfRDUKqqQewg`).
- Both run in `.github/workflows/update-x.yml` with the X post, three times a day; the commits are
  `feed refresh (date)` (they were `x post refresh` before Nov 29 2026). Fetch and rebase before a push.
- **Lines that expire**: anything with `data-until="ISO date"` hides itself after that time (live.js).
- **The shared chrome**: the rail, the footer's links and the phone dock are written into every page by
  `python tools/stamp_chrome.py` (edit the blocks in that file, never one page by hand;
  `--check` exits 1 if a page is out of date). It keeps each page's own line endings.
- **Slots**: `data/slots.js` has `count: false`, so the site says COMMISSIONS OPEN without a number
  (VGen took the slot limits off most cards on Nov 24 2026). `count: true` brings the number back.
- **4.1, the same day** (his notes: "too much dead space in the sticker club panel and slide shows ...
  bring back the colorfulness" and "all the blue and white are reading the same, color coordinate the
  different sections"): the deck is full bleed art again (the sticker collage, then `.deck__mosaic` rows
  of the newest products, videos and commission pieces), and every section has its own color in both
  themes: SHOP orange, STICKER CLUB pink, ANIMATIONS violet, COMMISSIONS VGen lime, FREE cyan. A section
  sets `data-sec="shop|club|anim|comms|free"`; CSS gives it `--hue` (fill), `--hue-ink` (words on a light
  page) and `--hue-tint` (its band). Doors, slides, bands, buttons, the rail's SHOP / COMMS OPEN / club
  card and the phone dock all follow it. Yellow stays price only.
- **4.2, the same evening** (his note on 4.1: "too many colors establish a visual hierachy and look up how
  good sites are formated"): the five section colors are gone. ONE accent per theme (magenta at night, sky
  by day) and only on what you press; yellow for prices; everything else neutral. Hierarchy by size: deck
  title > band titles > section titles (`.tooth--h2`, one neutral color) > cards > body. Rhythm by surface:
  neutral sections, one accent band (the Sticker Club) and one black band (commissions). Second buttons
  on dark art are outlines. The full bleed deck, its mosaics and the club band's pack grid stay.
- **Still typed by hand** (re-read the live source before changing): the commission cards on `home` and
  `commissions` (VGen roster), the club tiers and perks on `stickerclub` and the club band (Patreon tiers).

## How the wall works

- `data/art.js` is the manifest (`window.JIAN_ART`), generated by
  `tools/optimize_art.py` from the raw archive.
- `assets/js/wall.js` builds the tiles grouped into **year sections**
  (2026 → 2020 + PROJECTS), hover pops, particle bursts, the year filter
  chips + sidebar index, the **GRID S/M/L density control** (persisted),
  lightbox (arrow keys + esc work), and the PARTY button.
- `assets/js/sfx.js` synthesizes every sound with WebAudio — there are no
  audio files. Hovering pops a bubble-pop voice that climbs an A-minor
  pentatonic scale, stereo-panned by tile position. Browsers require one
  real click before audio can start — the toast at the bottom covers that.

## Adding new art

1. Drop the original into `raw/art-gallery/<year>/` (any `png/jpg/webp/gif`;
   `2026` is already wired up — the wall section appears automatically).
2. Run `python tools/optimize_art.py` (needs `pip install Pillow`).
3. Commit the new files in `art/` + `data/art.js`. Done.

One tile per piece, SFW only — the July 2026 cleanup pulled WIPs, duplicate
variants, promos and anything NSFW out of the wall set. Keep that rule when
adding. `tools/contact_sheets.py 2026` builds labeled review grids into
%TEMP%\jian_review if you want to eyeball a batch before publishing.

**The 2026 set (Nov 29 2026, 163 pieces)** is numbered 1 to 163 in date order, so the newest shows first
and the lightbox says "piece #163". Suggestive pieces are listed under SUGGESTIVE in `optimize_art.py` as
`2026/<number>`; see-through stickers and charms are put on white (`flat()`), the way every older
see-through piece reads. Every piece was cleared by him before it went up.

## Writing a blog post

1. Make a folder `posts/YYYY-MM-DD-my-title/`.
2. Write `post.txt` inside it: **first line = title**, rest = body. Blank line
   = new paragraph. A line reading `@img filename.png` embeds an image inline;
   leftover images append after the body in filename order.
3. Drop the images next to `post.txt`, then run `python tools/build_posts.py`.
   It optimizes images into `assets/posts/`, regenerates `data/posts.js` and
   `feed.xml` (the RSS feed). Commit and push — done.
4. `posts/NOW.txt` is one line, shown in the NOW ★ box on home.

The blog is linked from every footer (BLOG under MORE). Home has not shown posts since the Sep 24 2026 declutter.

## Counted short links (Nov 13 2026)

`club`, `patreon`, `shop`, `vgen`, `youtube` and `x` (`jiansketch.com/club` ...) were made for the bios. **Since Dec 3
2026 no profile uses them** (the last were YouTube's channel links, Justin: "swap the channel links too"): every bio,
video and button opens the place itself, and none of these goes back into one without his word. They keep working
where an old post still has one. Each
page counts one visit in Google Analytics (same property as the shop), tagged with the app it was tapped in, and
opens the real place in the same instant (since Dec 2 2026 the count is sent in the background and nothing is
downloaded on the way; before that the page waited for Google's script first). The shop also gets the tags, so its
Analytics knows which profile sent the visitor. The Post Scheduler's **Link clicks** page reads the counts back.
`data/links.json` is the list it reads. To add or change one, edit `LINKS` in `tools/make_links.py` and run
`python tools/make_links.py`. Bluesky's app hides where a tap came from, so its links carry a tag:
`jiansketch.com/shop?bsky`.
Since Dec 2 2026 `club` goes straight to Patreon ("have the link hyper link to the patreon and make it quicker"), at
the address Patreon itself forwards to (`/cw/jiansketch`), which saves that forward. From Nov 29 to Dec 2 it opened
this site's own `/stickerclub` first. Since Dec 3 2026 the rail row, the rail card, the footer word, the dock, the home
door and the JOIN buttons outside `/stickerclub` open Patreon directly again too; `/stickerclub` is linked from SEE THE
PACKS, SEE PAST PACKS and the pack pictures.

## Deploy (GitHub Pages)

1. Create a repo, e.g. `jiansketch/jiansketch.github.io` (or any repo and use
   the project-pages URL).
2. Push this folder: `git init && git add . && git commit -m "new site" && git push`.
3. Repo **Settings → Pages → Source: Deploy from a branch**, pick `main` / root.
4. Custom domain: `CNAME` already contains `jiansketch.com`. At your DNS
   provider point the apex at GitHub (`185.199.108.153` … `.111.153`, four
   A records) and/or `www` as a CNAME to `<user>.github.io`, then tick
   **Enforce HTTPS** once the cert issues.

The old neocities site can stay up as the time capsule — link to it whenever.
