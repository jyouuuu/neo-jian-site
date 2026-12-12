/* Live Big Cartel inventory. All prices, images, variants and links come from the public store. */
(function () {
  "use strict";
  var SHOP = "https://jiansketch.bigcartel.com";
  var SHOP_API = "https://api.bigcartel.com/jiansketch/products.json";
  var KIND = {
    "Stickers": "STICKER", "Photo Card": "PHOTO CARD", "ACRYLIC CHARMS": "ACRYLIC CHARM",
    "Prints (Made to Order)": "ART PRINT", "Bundles & Sets": "SET", "STANDEES": "STANDEE",
    "Fridge Peekers": "FRIDGE MAGNET"
  };

  function money(n) {
    n = Number(n) || 0;
    return "$" + (Math.round(n * 100) % 100 === 0 ? String(Math.round(n)) : n.toFixed(2));
  }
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
    const rawPath = p.url || (p.permalink ? "/product/" + p.permalink : "");
    const path = shopPath(rawPath.replace(/^https?:\/\/jiansketch\.bigcartel\.com\//i, "/")
      .split(/[?#]/)[0].replace(/\/$/, ""));
    return {
      slug: path.startsWith("/product/") ? path.split("/").pop() : "",
      name: cleanName(p.name),
      // Nov 30 2026: the shop API already percent encodes p.url (the Fridge Peekers address starts with an emoji),
      // so encodeURI alone encoded it twice and the tile opened the shop home. Decode first, then encode once.
      url: SHOP + path,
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
  function priceLabel(p) { return (p.from ? "FROM " : "") + money(p.price); }

  const inventory = new Map();
  let pending;
  function load() {
    if (!pending) {
      pending = fetch(SHOP_API, {credentials: "omit"})
        .then(r => {
          if (!r.ok) throw new Error("Shop unavailable");
          return r.json();
        })
        .then(data => {
          if (!Array.isArray(data)) throw new Error("No inventory");
          const items = data.map(norm).filter(p => p.ok && p.price > 0 && p.slug && p.name);
          for (const p of items) {
            inventory.set(p.slug, {url: p.url, name: p.name, price: priceLabel(p)});
          }
          document.dispatchEvent(new CustomEvent("jian:store"));
          return items;
        });
    }
    return pending;
  }
  window.JianStore = {load, find: slug => inventory.get(slug) || null, priceLabel, money};
  if (document.querySelector("#wall")) load().catch(() => {});
})();
