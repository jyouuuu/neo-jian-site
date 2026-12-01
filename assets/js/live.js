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
  var SHOP_API = "https://api.bigcartel.com/jiansketch/products.json";
  var MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY",
                "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
  var SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUNE", "JULY", "AUG", "SEPT", "OCT", "NOV", "DEC"];
  /* the shelf's chips, in this order; a chip only shows when it has stock */
  var FILTERS = [
    { key: "new", label: "NEW" },
    { key: "sale", label: "ON SALE" },
    { key: "stickers", label: "STICKERS", cat: "Stickers" },
    { key: "cards", label: "PHOTO CARDS", cat: "Photo Card" },
    { key: "charms", label: "CHARMS", cat: "ACRYLIC CHARMS" },
    { key: "prints", label: "PRINTS", cat: "Prints (Made to Order)" },
    { key: "sets", label: "SETS", cat: "Bundles & Sets" },
    { key: "standees", label: "STANDEES", cat: "STANDEES" },
    { key: "magnets", label: "MAGNETS", cat: "Fridge Peekers" }
  ];
  var KIND = {
    "Stickers": "STICKER", "Photo Card": "PHOTO CARD", "ACRYLIC CHARMS": "ACRYLIC CHARM",
    "Prints (Made to Order)": "ART PRINT", "Bundles & Sets": "SET", "STANDEES": "STANDEE",
    "Fridge Peekers": "FRIDGE MAGNET"
  };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function sfw() { try { return localStorage.getItem("jian_suggestive") === "off"; } catch (e) { return false; } }
  function money(n) {
    n = Number(n) || 0;
    return "$" + (Math.round(n * 100) % 100 === 0 ? String(Math.round(n)) : n.toFixed(2));
  }
  function ymNow() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() < 9 ? "0" : "") + (d.getMonth() + 1);
  }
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
  function monthWord(p) { return (p.month || "").split(" ")[0]; }
  function isFit(p) { return p.w && p.h && Math.abs(p.w / p.h - 0.8) > 0.06; }
  function packImg(img, p, big) {
    if (!img || !p) return;
    setImg(img, big ? p.img : p.thumb, img.getAttribute("data-fallback") || "/assets/img/hero_stickers.webp");
    img.alt = "The " + (p.month || "").toLowerCase() + " Sticker Club pack";
    var frame = img.closest(".clubpack, .pack");
    if (frame) frame.classList.toggle("is-fit", !!isFit(p));
  }
  function paintClub() {
    var latest = PACKS[0];
    if (!latest) return;
    var shown = packs(sfw());                 // what may be shown right now
    var lead = shown[0] || null;
    var thisMonth = latest.ym === ymNow();

    $$("[data-club-month]").forEach(function (el) { el.textContent = latest.month; });
    $$("[data-club-monthword]").forEach(function (el) { el.textContent = monthWord(latest); });
    $$("[data-club-line]").forEach(function (el) { if (latest.line) el.textContent = latest.line; });
    $$("[data-club-deadline]").forEach(function (el) {
      if (!thisMonth) { el.hidden = true; return; }
      var d = new Date();
      var last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      el.innerHTML = "Join by <b>" + SHORT[last.getMonth()] + " " + last.getDate() + "</b> to get the " +
        esc(monthWord(latest).toLowerCase()) + " pack";
      el.hidden = false;
    });

    /* single pack pictures (the SHOP door, the rail card, the club page's big one):
       the newest pack you may see */
    $$("img[data-club-img]").forEach(function (img) {
      var which = parseInt(img.getAttribute("data-club-img"), 10) || 0;
      var p = shown[which];
      if (!p) return;
      var holder = img.closest("[data-club-slot]") || img.parentNode;
      packImg(img, p, img.hasAttribute("data-big"));
      var cap = holder && holder.querySelector("[data-club-cap]");
      if (cap) cap.textContent = p.month + " PACK";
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
      grid.innerHTML = PACKS.map(function (p, k) {
        return '<a class="pack' + (isFit(p) ? " is-fit" : "") + (k === 0 ? " is-latest" : "") + '" href="' + esc(p.post) +
          '" target="_blank" rel="noopener"' + (p.sug ? ' data-sug="1"' : "") + '>' +
          '<span class="pack__media"><img src="' + esc(p.thumb) + '" alt="The ' + esc(p.month.toLowerCase()) +
          ' Sticker Club pack" loading="lazy" /></span>' +
          '<span class="pack__body"><b class="pack__month">' + esc(p.month) + "</b>" +
          (p.line ? '<span class="pack__line">' + esc(p.line) + "</span>" : "") + "</span></a>";
      }).join("");
      var note = grid.parentNode.querySelector("[data-club-hidden-note]");
      if (note) {
        var hid = sfw() ? PACKS.filter(function (p) { return p.sug; }).length : 0;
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
      setImg(img, ytThumb(w.id, img.hasAttribute("data-big")), ytThumb(w.id, false));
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
  function cleanName(s) {
    return String(s || "")
      .replace(/[☀-➿⬀-⯿️‍]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/g, "")
      .replace(/\s+/g, " ").trim();
  }
  function kindOf(cats) {
    if (cats.indexOf("Bundles & Sets") >= 0) return "SET";
    for (var i = 0; i < cats.length; i++) if (KIND[cats[i]]) return KIND[cats[i]];
    return "";
  }
  function shopPath(u) {
    try { return encodeURI(decodeURI(u)); } catch (e) { return u; }
  }
  function norm(p) {
    var opts = p.options || [];
    var live = opts.filter(function (o) { return !o.sold_out; });
    var soldOut = p.status !== "active" || (opts.length > 0 && live.length === 0);
    var prices = (live.length ? live : opts).map(function (o) { return Number(o.price); }).filter(function (n) { return n > 0; });
    var lo = prices.length ? Math.min.apply(null, prices) : Number(p.price);
    var hi = prices.length ? Math.max.apply(null, prices) : Number(p.price);
    var cats = (p.categories || []).map(function (c) { return c.name; });
    var img = p.images && p.images[0] ? p.images[0].secure_url || p.images[0].url : "";
    return {
      name: cleanName(p.name),
      // Nov 30 2026: the shop API already percent encodes p.url (the Fridge Peekers address starts with an emoji),
      // so encodeURI alone encoded it twice and the tile opened the shop home. Decode first, then encode once.
      url: SHOP + shopPath(p.url || ("/product/" + p.permalink)),
      img: img,
      price: lo,
      from: hi > lo,
      sale: !!p.on_sale,
      ok: !soldOut,
      cats: cats,
      kind: kindOf(cats),
      created: p.created_at || "",
      pos: Number(p.position) || 0
    };
  }
  function pic(src, w) { return src ? src + (src.indexOf("?") < 0 ? "?" : "&") + "auto=format&fit=max&w=" + w : ""; }
  function priceLabel(p) { return (p.from ? "FROM " : "") + money(p.price); }
  function byNew(a, b) { return a.created < b.created ? 1 : a.created > b.created ? -1 : a.pos - b.pos; }
  function byShop(a, b) { return a.pos - b.pos; }
  function pick(items, f) {
    if (f.key === "new") return items.slice().sort(byNew);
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
      '<img src="' + esc(pic(p.img, 480)) + '" alt="' + esc(p.name) + '" loading="lazy" width="480" height="480" />' +
      '<span class="drop-tile__bar"><span class="drop-tile__name">' + esc(p.name) +
      kindLine(p) + "</span><b>" + esc(priceLabel(p)) + "</b></span></a>";
  }
  /* show only whole rows: two on a wide screen, three when it is two across */
  function fitRows(grid) {
    var kids = grid.children;
    for (var i = 0; i < kids.length; i++) kids[i].hidden = false;
    var cols = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length || 1;
    var rows = cols <= 2 ? 3 : 2;
    var max = cols * rows;
    for (var k = 0; k < kids.length; k++) kids[k].hidden = k >= max;
    return Math.min(max, kids.length);
  }

  function paintShelf(items) {
    var box = $("[data-shelf]");
    if (!box) return;
    var grid = $("[data-shelf-grid]", box);
    var bar = $("[data-shelf-chips]", box);
    var more = $("[data-shelf-more]", box);
    var count = $("[data-shelf-count]", box);
    var live = items.filter(function (p) { return p.ok; });
    if (!live.length || !grid) return;
    var filters = FILTERS.filter(function (f) { return pick(live, f).length > 0; });
    var at = filters[0];

    function draw(f) {
      at = f;
      var all = pick(live, f);
      var list = all.slice(0, 40);
      grid.innerHTML = list.map(tile).join("");
      var shown = fitRows(grid);
      if (bar) $$(".chip-btn", bar).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-f") === f.key ? "true" : "false"); });
      if (more) {
        var href = SHOP + "/products";
        if (f.cat) {
          var slug = { "Stickers": "stickers", "Photo Card": "photo-card", "ACRYLIC CHARMS": "acrylic-charms",
                       "Prints (Made to Order)": "prints-made-to-order", "Bundles & Sets": "bundles-sets",
                       "STANDEES": "standees", "Fridge Peekers": "fridge-peekers" }[f.cat];
          if (slug) href = SHOP + "/category/" + slug;
        }
        var a = $("a", more);
        if (a) {
          a.href = href;
          a.textContent = all.length > shown ? "SEE ALL " + all.length + (f.key === "new" ? " IN THE SHOP" : " " + f.label) + " →" : "OPEN THE SHOP →";
        }
      }
    }
    if (bar) {
      bar.innerHTML = filters.map(function (f) {
        var n = pick(live, f).length;
        return '<button class="chip-btn" type="button" data-f="' + f.key + '" aria-pressed="false">' + f.label +
          (f.key === "new" ? "" : " <small>" + n + "</small>") + "</button>";
      }).join("");
      bar.hidden = false;
      bar.addEventListener("click", function (e) {
        var b = e.target.closest(".chip-btn");
        if (!b) return;
        var f = filters.filter(function (x) { return x.key === b.getAttribute("data-f"); })[0];
        if (f && f !== at) {
          draw(f);
          if (window.JIAN_SFX && JIAN_SFX.isEnabled && JIAN_SFX.isEnabled() && JIAN_SFX.tick) JIAN_SFX.tick();
        }
      });
    }
    if (count) count.textContent = live.length;
    draw(at);
    var t = null;
    window.addEventListener("resize", function () {
      clearTimeout(t);
      t = setTimeout(function () { draw(at); }, 180);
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
      if (price && isFinite(lo)) { price.textContent = "FROM " + money(lo); price.className = "tag"; }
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
    if (!window.fetch) return;
    fetch(SHOP_API, { credentials: "omit" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (list) {
        var items = (Array.isArray(list) ? list : []).map(norm);
        paintShelf(items);
        paintShopBits(items);
        var box = $("[data-shelf]");
        if (box) box.classList.add("is-live");
      })
      .catch(function () {
        var box = $("[data-shelf]");
        if (box) box.classList.add("is-offline");     // the static "go to the shop" content stays
      });
  }

  /* ---- go ------------------------------------------------------------------- */
  ready(function () {
    untilSweep();
    setInterval(untilSweep, 60000);
    paintClub();
    paintWatch();
    var vids = (YT.videos || []);
    if (vids[0]) $$("[data-live-ticker]").forEach(function (tr) {
      tickerAdd(tr, ["NEW ANIMATION: <b>" + esc(ytSplit(vids[0].title).title) + "</b>"]);
    });
    if (PACKS[0]) $$("[data-live-ticker]").forEach(function (tr) {
      tickerAdd(tr, ["STICKER CLUB: <b>THE " + esc(monthWord(PACKS[0])) + " PACK</b>"]);
    });
    document.addEventListener("jian:sfw", paintClub);
    if ("requestIdleCallback" in window) requestIdleCallback(loadShop, { timeout: 1200 });
    else setTimeout(loadShop, 200);
  });
})();
