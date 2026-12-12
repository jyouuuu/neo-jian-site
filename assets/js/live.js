/* ==========================================================================
   live.js: the parts of the site that read the real world (site 4.0, Nov 29
   2026, Justin: "overhaul the site to look better and have more usability and
   more advertisement for other things like the sticker club etc.").

   Before this, the shop shelf, the commission tiles and the club card were
   typed into the HTML, and every one of them had gone stale. Now:

     SHOP   Big Cartel's own API (it allows any site to read it) is fetched in
            the visitor's browser, so the shelf shows exactly what the shop
            sells right now: newest first, chips per category, a SALE flag
            while a sale runs, nothing sold out. If the fetch fails, the
            plain "go to the shop" content already in the page stays.
     CLUB   data/club.js (tools/update_club.py reads his Bluesky reveals).
     WATCH  data/youtube.js (tools/update_youtube.py reads YouTube's feed).
     UNTIL  any [data-until="ISO date"] removes itself when that time passes,
            so a sale line can never outlive its sale.

   Every hook is a data attribute in the page; a page without one of them
   just skips that part. Suggestive club pictures follow the site's
   SUGGESTIVE switch (main.js), and redraw when it flips.
   ========================================================================== */
(function () {
  "use strict";

  var SHOP = "https://jiansketch.bigcartel.com";

  var MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY",
                "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
  var SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUNE", "JULY", "AUG", "SEPT", "OCT", "NOV", "DEC"];
  /* the shelf's chips, in this order; a chip only shows when it has stock */
  // The featured Best Sellers row on Big Cartel, in storefront order (Dec 11, 2026).
  // Ignore sold-out or retired products and always use their current API price.
  const featured = ["mina-bra-holo", "mina-tourist", "mystery-bag", "mina-bunny-holo"];
  const FILTERS = [
    {key:"new", label:"NEW", primary:true},
    {key:"best", label:"BEST SELLERS", primary:true},
    {key:"sets", label:"SETS", cat:"Bundles & Sets", slug:"bundles-sets", primary:true},
    {key:"mina", label:"MINA", tag:"Mina", match:/\bmina\b/i},
    {key:"silver", label:"SILVER", tag:"Silver", match:/\bsilver\b/i},
    {key:"team-leader", label:"TEAM LEADER", tag:"Team Leader", match:/\b(?:team leader|rtl)\b/i},
    {key:"sale", label:"ON SALE"},
    {key:"stickers", label:"STICKERS", cat:"Stickers", slug:"stickers"},
    {key:"cards", label:"PHOTO CARDS", cat:"Photo Card", slug:"photo-card"},
    {key:"charms", label:"CHARMS", cat:"ACRYLIC CHARMS", slug:"acrylic-charms"},
    {key:"prints", label:"PRINTS", cat:"Prints (Made to Order)", slug:"prints-made-to-order"},
    {key:"standees", label:"STANDEES", cat:"STANDEES", slug:"standees"},
    {key:"magnets", label:"MAGNETS", cat:"Fridge Peekers", slug:"fridge-peekers"}
  ];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function sfw() { try { return localStorage.getItem("jian_suggestive") === "off"; } catch (e) { return false; } }
  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }
  /* an <img> that falls back to a local picture if the far one fails */
  function setImg(img, src, fallback) {
    if (!img || !src) return;
    if (fallback) img.onerror = function () { img.onerror = null; img.src = fallback; };
    if (img.getAttribute("src") !== src) img.src = src;
  }

  /* ---- UNTIL: lines that expire by themselves ------------------------------ */
  function untilSweep() {
    var now = Date.now();
    $$("[data-until]").forEach(function (el) {
      var t = Date.parse(el.getAttribute("data-until"));
      if (!isNaN(t) && now >= t) el.hidden = true;
    });
  }

  /* ---- CLUB ------------------------------------------------------------------ */
  var PACKS = (window.JIAN_CLUB && window.JIAN_CLUB.packs) || [];
  function packs(cleanOnly) { return cleanOnly ? PACKS.filter(function (p) { return !p.sug; }) : PACKS; }
  function isFit(p) { return p.w && p.h && Math.abs(p.w / p.h - 0.8) > 0.06; }
  function packImg(img, p, big) {
    if (!img || !p) return;
    setImg(img, big ? p.img : p.thumb, img.getAttribute("data-fallback") || "/assets/img/hero_stickers.webp");
    img.alt = "The " + (p.month || "").toLowerCase() + " Sticker Club pack";
    var frame = img.closest(".clubpack, .pack");
    if (frame) frame.classList.toggle("is-fit", !!isFit(p));
  }
  function clubCalendar() {
    // The creator's mailing calendar follows New York time even for visitors overseas.
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York", year:"numeric", month:"numeric"}).formatToParts(now);
    const year = Number(parts.find(p => p.type === "year").value);
    const month = Number(parts.find(p => p.type === "month").value);
    return {ym: year + "-" + String(month).padStart(2,"0"), year, name: MONTHS[month-1],
      end: SHORT[month-1] + " " + new Date(Date.UTC(year, month, 0)).getUTCDate()};
  }
  function paintClub() {
    const calendar = clubCalendar();
    const current = PACKS.find(p => p.ym === calendar.ym);
    const shown = packs(sfw()).filter(p => p.ym <= calendar.ym);
    const details = current && current.line ? current.line : "Pack preview coming soon";
    $$("[data-club-month]").forEach(el => el.textContent = calendar.name + " " + calendar.year);
    $$("[data-club-monthword]").forEach(el => el.textContent = calendar.name);
    $$("[data-club-line]").forEach(el => el.textContent = current ? (current.line || "This month’s pack is here") : details);
    $$("[data-club-deadline]").forEach(el => {
      el.innerHTML = "Join by <b>" + calendar.end + "</b> for the " + calendar.name.toLowerCase() + " pack";
      el.hidden = false;
    });
    $$("img[data-club-img]").forEach(img => {
      const holder = img.closest("[data-club-slot]") || img.parentNode;
      const cap = holder.querySelector("[data-club-cap]");
      const p = shown[Number(img.dataset.clubImg) || 0];
      // A past example always carries its real date. Small cards get generic art until reveal.
      if (p && (p.ym === calendar.ym || cap)) {
        packImg(img, p, img.hasAttribute("data-big"));
        if (cap) cap.textContent = (p.ym === calendar.ym ? "" : "PAST PACK · ") + p.month;
      } else {
        img.onerror = null;
        img.src = "/assets/img/hero_stickers.webp";
        img.alt = "Sticker Club collection";
        if (cap) cap.textContent = "STICKER CLUB";
      }
    });

    /* the club band's 2 x 2 grid (4.1): the four newest packs you may see */
    $$("[data-club-grid]").forEach(function (grid) {
      var four = shown.slice(0, 4);
      grid.innerHTML = four.map(function (p) {
        return '<a class="' + (isFit(p) ? "is-fit" : "") + '" href="/stickerclub#packs" title="The ' + esc(p.month.toLowerCase()) + ' pack">' +
          '<img src="' + esc(p.thumb) + '" alt="The ' + esc(p.month.toLowerCase()) + ' Sticker Club pack" loading="lazy" />' +
          '<span class="fan__cap">' + esc(p.month) + "</span></a>";
      }).join("");
      grid.hidden = !four.length;
    });

    /* every pack (the club page) */
    $$("[data-club-packs]").forEach(function (grid) {
      grid.innerHTML = shown.map(function (p, k) {
        return '<a class="pack' + (isFit(p) ? " is-fit" : "") + (p.ym === calendar.ym ? " is-latest" : "") + '" href="' + esc(p.post) +
          '" target="_blank" rel="noopener"' + (p.sug ? ' data-sug="1"' : "") + '>' +
          '<span class="pack__media"><img src="' + esc(p.thumb) + '" alt="The ' + esc(p.month.toLowerCase()) +
          ' Sticker Club pack" loading="lazy" /></span>' +
          '<span class="pack__body"><b class="pack__month">' + esc(p.month) + "</b>" +
          (p.line ? '<span class="pack__line">' + esc(p.line) + "</span>" : "") + "</span></a>";
      }).join("");
      var note = grid.parentNode.querySelector("[data-club-hidden-note]");
      if (note) {
        var hid = sfw() ? PACKS.filter(function (p) { return p.sug && p.ym <= calendar.ym; }).length : 0;
        note.textContent = hid ? hid + (hid === 1 ? " pack is" : " packs are") + " hidden while SUGGESTIVE is off." : "";
        note.hidden = !hid;
      }
    });
  }

  /* ---- WATCH ------------------------------------------------------------------ */
  var YT = window.JIAN_YT || {};
  function ytSplit(title) {
    var parts = String(title || "").split(/\s+\|\s+/);
    return { title: parts[0], kick: (parts[1] || "ON YOUTUBE").toUpperCase() };
  }
  function ytUrl(id) { return "https://www.youtube.com/watch?v=" + encodeURIComponent(id); }
  function ytThumb(id, big) { return "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/" + (big ? "maxresdefault" : "sddefault") + ".jpg"; }
  function daysOld(iso) { var t = Date.parse(iso); return isNaN(t) ? 99 : (Date.now() - t) / 864e5; }
  function paintWatch() {
    var vids = (YT.videos || []).filter(function (v) { return v && v.id; });
    if (!vids.length) return;
    $$("[data-yt-grid]").forEach(function (grid) {
      grid.addEventListener("error", event => {
        if (event.target.tagName === "IMG") event.target.hidden = true;
      }, true);
      var n = parseInt(grid.getAttribute("data-yt-count"), 10) || 4;
      grid.innerHTML = vids.slice(0, n).map(function (v) {
        var t = ytSplit(v.title);
        return '<a class="vtile' + (daysOld(v.date) < 8 ? " is-new" : "") + '" href="' + ytUrl(v.id) + '" target="_blank" rel="noopener">' +
          '<span class="vtile__media"><img src="' + ytThumb(v.id) + '" alt="" loading="lazy" width="640" height="480" /></span>' +
          '<span class="vtile__body"><span class="vtile__kick">' + esc(t.kick) + '</span>' +
          '<b class="vtile__title">' + esc(t.title) + "</b></span></a>";
      }).join("");
    });
    var v = vids[0], t = ytSplit(v.title);
    $$("[data-yt-title]").forEach(function (el) {
      el.innerHTML = colorLast(t.title);
      el.classList.toggle("is-long", t.title.length > 18);
    });
    $$("[data-yt-kick]").forEach(function (el) { el.textContent = t.kick; });
    $$("a[data-yt-link]").forEach(function (a) { a.href = ytUrl(v.id); });
    /* data-yt-index picks which video (the deck shows the two newest on a wide screen) */
    $$("img[data-yt-img]").forEach(function (img) {
      var w = vids[parseInt(img.getAttribute("data-yt-index"), 10) || 0] || v;
      const hq = "https://i.ytimg.com/vi/" + encodeURIComponent(w.id) + "/hqdefault.jpg";
      const first = ytThumb(w.id, img.hasAttribute("data-big"));
      img.onerror = () => {
        if (img.src === first) img.src = hq;
        else { img.onerror = null; img.classList.add("yt-unavailable"); img.src = "/assets/img/logo.png"; }
      };
      img.src = first;
      img.alt = ytSplit(w.title).title;
    });
  }
  /* a title with its last word in the slide's color, the way the typed titles are */
  function colorLast(s) {
    var words = String(s || "").trim().split(/\s+/);
    var last = words.pop();
    return (words.length ? esc(words.join(" ")) + " " : "") + "<span>" + esc(last) + "</span>";
  }

  /* ---- SHOP ------------------------------------------------------------------- */
  function pic(src, w) { return src ? src + (src.indexOf("?") < 0 ? "?" : "&") + "auto=format&fit=max&w=" + w : ""; }
  function priceLabel(p) { return window.JianStore.priceLabel(p); }
  function byNew(a, b) { return a.created < b.created ? 1 : a.created > b.created ? -1 : a.pos - b.pos; }
  function byShop(a, b) { return a.pos - b.pos; }
  function pick(items, f) {
    if (f.key === "new") return items.slice().sort(byNew);
    if (f.key === "best") return featured.map(slug => items.find(p => p.slug === slug)).filter(Boolean);
    if (f.match) return items.filter(p => f.match.test(p.name)).sort(byShop);
    if (f.key === "sale") return items.filter(function (p) { return p.sale; }).sort(byShop);
    return items.filter(function (p) { return p.cats.indexOf(f.cat) >= 0; }).sort(byShop);
  }
  /* the small "what it is" line, unless the name already says it */
  function kindSaid(p) {
    if (!p.kind) return true;
    var name = p.name.toUpperCase().replace(/\s+/g, "");
    var word = { "STICKER": "STICKER", "PHOTO CARD": "CARD", "ACRYLIC CHARM": "CHARM", "ART PRINT": "PRINT",
                 "SET": "SET", "STANDEE": "STANDEE", "FRIDGE MAGNET": "PEEKER" }[p.kind] || p.kind;
    return name.indexOf(word.replace(/\s+/g, "")) >= 0;
  }
  function kindLine(p) { return kindSaid(p) ? "" : "<small>" + esc(p.kind) + "</small>"; }
  function tile(p) {
    return '<a class="drop-tile" href="' + esc(p.url) + '" target="_blank" rel="noopener">' +
      (p.sale ? '<span class="drop-tile__flag">SALE</span>' : "") +
      '<img src="' + esc(pic(p.img, 480)) + '" alt="" loading="lazy" width="480" height="480" />' +
      '<span class="drop-tile__bar"><span class="drop-tile__name">' + esc(p.name) +
      kindLine(p) + "</span><b>" + esc(priceLabel(p)) + "</b></span></a>";
  }
  /* Keep the three most useful shelves visible even on a phone. */
  function paintShelf(items) {
    const box = $("[data-shelf]");
    if (!box) return;
    const grid = $("[data-shelf-grid]", box);
    const bar = $("[data-shelf-chips]", box);
    const more = $("[data-shelf-more]", box);
    const count = $("[data-shelf-count]", box);
    const live = items.filter(p => p.ok);
    if (!live.length || !grid || !bar) return;
    const filters = FILTERS.map(f => ({...f, items: pick(live, f)})).filter(f => f.items.length);
    const top = filters.filter(f => f.primary);
    const extra = filters.filter(f => !f.primary);
    let current, expanded = false, limit = 0;
    const chip = f => '<button class="chip-btn" type="button" data-f="' + f.key + '" aria-controls="shelf-items" aria-pressed="false">' +
      f.label + (f.primary && f.key !== "sets" ? "" : " <small>" + f.items.length + "</small>") + "</button>";
    bar.innerHTML = '<div class="shelf-top">' + top.map(chip).join("") +
      (extra.length ? '<button type="button" class="chip-btn shelf-expand" aria-expanded="false" aria-controls="shelf-extra">MORE <span aria-hidden="true">⌄</span></button>' : '') +
      '</div><div id="shelf-extra" hidden>' + extra.map(chip).join("") + '</div>';
    bar.hidden = false;
    const toggle = $(".shelf-expand", bar);
    const extras = $("#shelf-extra", bar);
    const heading = $("[data-shelf-status]", box);
    const artwork = $("[data-shelf-art]", box);
    const showMore = $("button", more);
    const viewAll = $("a", more);
    if (count) count.textContent = " " + live.length;
    function toggleExtra(open) {
      extras.hidden = !open;
      if (toggle) {
        toggle.setAttribute("aria-expanded", String(open));
        $("span", toggle).textContent = open ? "⌃" : "⌄";
      }
    }
    function render(force) {
      const cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length);
      const shown = Math.min(current.items.length, expanded ? Infinity : cols * (cols <= 2 ? 3 : 2));
      if (!force && shown === limit) return;
      limit = shown;
      grid.innerHTML = current.items.slice(0, shown).map(tile).join("");
      showMore.hidden = current.items.length <= shown;
      showMore.textContent = "SHOW ALL " + current.items.length + (current.key === "new" ? " ITEMS" : " " + current.label) + " ↓";
      viewAll.hidden = !showMore.hidden;
      viewAll.href = SHOP + (current.slug ? "/category/" + current.slug : current.key === "best" ? "/" : "/products");
      viewAll.textContent = current.slug ? "SHOP " + current.label + " ↗" : "OPEN THE SHOP ↗";
      heading.textContent = current.label + " · " + shown + " OF " + current.items.length;
      heading.hidden = current.primary;
    }
    function draw(f) {
      current = f;
      expanded = false;
      $$("[data-f]",bar).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.f === f.key)));
      if (toggle) toggle.classList.toggle("has-selection", !f.primary);
      toggleExtra(!f.primary);
      artwork.hidden = !f.tag;
      if (f.tag) {
        artwork.href = "art#tag=" + encodeURIComponent(f.tag);
        artwork.textContent = f.label + " ART →";
      }
      render(true);
    }
    function fromLocation(scroll) {
      const match = location.hash.match(/^#shop\/([a-z-]+)$/);
      const f = match && filters.find(x => x.key === match[1]);
      draw(f || filters[0]);
      if (scroll && match) box.scrollIntoView({block:"start"});
    }
    bar.addEventListener("click", e => {
      if (e.target.closest(".shelf-expand")) { toggleExtra(extras.hidden); return; }
      const b = e.target.closest("[data-f]");
      const f = b && filters.find(x => x.key === b.dataset.f);
      if (!f) return;
      draw(f);
      try { history.replaceState(null, "", f.key === "new" ? "#shop" : "#shop/" + f.key); } catch (_) {}
      if (window.JIAN_SFX && JIAN_SFX.isEnabled()) JIAN_SFX.tick();
    });
    bar.addEventListener("keydown", e => {
      if (e.key === "Escape" && !extras.hidden) { toggleExtra(false); toggle.focus(); }
    });
    showMore.addEventListener("click", () => {
      const next = limit;
      expanded = true;
      render(true);
      if (grid.children[next]) grid.children[next].focus();
    });
    window.addEventListener("hashchange", () => {
      if (/^#shop(\/|$)/.test(location.hash)) fromLocation(true);
    });
    fromLocation(true);
    let timer;
    window.addEventListener("resize", () => {
      clearTimeout(timer);
      timer = setTimeout(() => render(false), 150);
    });
  }

  function paintShopBits(items) {
    var live = items.filter(function (p) { return p.ok; });
    if (!live.length) return;
    var fresh = live.slice().sort(byNew);
    var onSale = live.filter(function (p) { return p.sale; }).length;
    var lo = Math.min.apply(null, live.map(function (p) { return p.price; }));

    /* the deck's JUST IN slide */
    $$("[data-shop-slide]").forEach(function (s) {
      var top = fresh[0];
      var title = $("[data-shop-title]", s);
      if (title) { title.innerHTML = colorLast(top.name); title.classList.toggle("is-long", top.name.length > 18); }
      var line = $("[data-shop-line]", s);
      if (line) {
        line.innerHTML = "<b>" + esc(priceLabel(top)) + (kindSaid(top) ? "" : " " + esc(top.kind.toLowerCase())) + ".</b> " +
          "Also new: " + esc(fresh[1] ? fresh[1].name : "") + (fresh[2] ? ", " + esc(fresh[2].name) : "") +
          ". " + live.length + " things on the shelf.";
      }
      var go = $("a[data-shop-top]", s);
      if (go) go.href = top.url;
      var flag = $("[data-shop-flag]", s);
      if (flag) flag.innerHTML = "JUST IN" + (onSale ? " <em>" + onSale + " ON SALE</em>" : "");
      /* 4.1: the newest products, edge to edge behind the copy (the mosaic shows
         4 of them, 6 on a wide screen, 2 on a phone) */
      $$("[data-shop-mosaic] img", s).forEach(function (img, k) {
        var p = fresh[k];
        if (!p || !p.img) return;
        setImg(img, pic(p.img, 800));
      });
    });

    /* the SHOP door */
    $$("[data-shop-door]").forEach(function (d) {
      var img = $("img", d);
      if (img && fresh[0]) { setImg(img, pic(fresh[0].img, 240)); img.alt = ""; }
      var price = $("[data-shop-from]", d);
      if (price && isFinite(lo)) { price.textContent = "FROM " + JianStore.money(lo); price.className = "tag"; }
    });

    /* the ticker learns what is new */
    $$("[data-live-ticker]").forEach(function (tr) {
      var bits = ["NEW IN THE SHOP: <b>" + esc(fresh[0].name) + "</b>"];
      if (onSale) bits.push("<b>" + onSale + (onSale === 1 ? " ITEM" : " ITEMS") + " ON SALE</b>");
      tickerAdd(tr, bits);
    });
  }

  function tickerAdd(tr, bits) {
    var base = tr.getAttribute("data-base");
    if (base == null) { base = tr.getAttribute("data-words") || ""; tr.setAttribute("data-base", base); }
    var extra = (tr.getAttribute("data-extra") || "");
    extra = extra ? extra + " · " + bits.join(" · ") : bits.join(" · ");
    tr.setAttribute("data-extra", extra);
    var line = extra + " · " + base + " · ";
    tr.innerHTML = line + line + "&nbsp;";
  }

  function loadShop() {
    if (!$("[data-shelf], [data-shop-slide], [data-shop-door], [data-live-ticker]")) return;
    if (!window.fetch || !window.JianStore) return;
    JianStore.load()
      .then(function (items) {
        if (!items.length) throw new Error("Shop unavailable");
        paintShelf(items);
        paintShopBits(items);
        var box = $("[data-shelf]");
        if (box) box.classList.add("is-live");
      })
      .catch(function () {
        var box = $("[data-shelf]");
        if (!box) return;
        box.classList.add("is-offline");
        const note = $("[data-shelf-status]", box);
        if (note) {
          note.textContent = "See current stock and prices on Big Cartel.";
          note.hidden = false;
        }
        if (location.hash.startsWith("#shop/")) box.scrollIntoView({block:"start"});
      });
  }

  /* ---- go ------------------------------------------------------------------- */
  ready(function () {
    untilSweep();
    setInterval(untilSweep, 60000);
    paintClub();
    paintWatch();
    let activeMonth = clubCalendar().ym;
    function refreshDate() {
      if (document.hidden || activeMonth === clubCalendar().ym) return;
      const previous = activeMonth;
      activeMonth = clubCalendar().ym;
      paintClub();
      $$("[data-live-ticker]").forEach(tr => {
        const old = MONTHS[Number(previous.slice(-2))-1] + " PACK";
        const fresh = clubCalendar().name + " PACK";
        tr.innerHTML = tr.innerHTML.replaceAll(old, fresh);
        tr.dataset.extra = (tr.dataset.extra || "").replaceAll(old, fresh);
      });
    }
    document.addEventListener("visibilitychange", refreshDate);
    setInterval(refreshDate, 60000);
    const copy = $("[data-copy-shipping]");
    if (copy) copy.addEventListener("click", async function () {
      const status = $("[data-copy-status]");
      try {
        await navigator.clipboard.writeText("FREESHIP25");
        status.textContent = "Code copied";
      } catch (_) {
        status.textContent = "Enter FREESHIP25 at checkout";
      }
    });
    var vids = (YT.videos || []);
    if (vids[0]) $$("[data-live-ticker]").forEach(function (tr) {
      tickerAdd(tr, ["NEW ANIMATION: <b>" + esc(ytSplit(vids[0].title).title) + "</b>"]);
    });
    $$("[data-live-ticker]").forEach(function (tr) {
      tickerAdd(tr, ["STICKER CLUB: <b>THE " + clubCalendar().name + " PACK</b>"]);
    });
    document.addEventListener("jian:sfw", paintClub);
    if ("requestIdleCallback" in window) requestIdleCallback(loadShop, { timeout: 1200 });
    else setTimeout(loadShop, 200);
  });
})();
