/* ==========================================================================
   THE WALL — jiansketch interactive gallery
   Sweep the cursor, it sings. Tiles pop, spark, and glow.
   Click a tile for the full piece. Year-separated, density-switchable.
   ========================================================================== */
(function () {
  "use strict";

  // Artwork keys stay stable when the archive gains new pieces.
  const byId = id => document.getElementById(id);
  const keyOf = p => p.y + "/" + p.n;
  const details = p => (window.JIAN_CATALOG || {})[keyOf(p)] || {};
  const titleOf = p => details(p).title || (/^\d+$/.test(p.n)
    ? "Piece #" + p.n : p.n.replace(/^\d+-/, "").replace(/[-_]+/g, " "));
  const tagsOf = p => details(p).tags || [];
  const series = new Set(window.JIAN_SERIES || []);
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* session only */ } },
    list(key) {
      try {
        const data = JSON.parse(this.get("jian_wall_" + key));
        if (Array.isArray(data)) return data.filter(x => typeof x === "string");
      } catch { /* treat corrupt data as empty */ }
      return [];
    },
    save(key, array) { this.set("jian_wall_" + key, JSON.stringify([...array])); }
  };
  const favorites = new Set(storage.list("favorites"));
  let recent = storage.list("recent").slice(0, 24);
  const badges = new Set(storage.list("badges"));
  const prizes = [
    ["Heart", "First crush", "Save a favorite"],
    ["Ten", "Ten deep", "Open ten different pieces"],
    ["Retro", "Time traveler", "Visit the 2020 archive"],
    ["SSS", "Showtime", "Reach a 30-hit combo"],
  ];
  function updateBadges() {
    const list = document.querySelector("#wall-prizes ul");
    if (!list) return;
    let count = 0;
    list.replaceChildren(...prizes.map(([id, name, hint]) => {
      const item = document.createElement("li");
      const label = document.createElement("strong");
      const won = badges.has(id);
      if (won) count++;
      item.classList.toggle("is-won", won);
      label.textContent = (won ? "★ " : "☆ ") + name;
      label.setAttribute("aria-label", name + (won ? ", earned" : ", locked"));
      item.append(label, hint);
      return item;
    }));
    byId("wall-achievements").textContent = "Badges " + count + "/" + prizes.length;
  }
  function award(id) {
    if (badges.has(id)) return;
    badges.add(id);
    storage.save("badges", badges);
    updateBadges();
    if (lb.el && lb.el.open) lb.message("★ " + prizes.find(a => a[0] === id)[1] + " unlocked");
  }

  const SFX = () => window.JIAN_SFX;
  const GLOWS = ["#dedede", "#ffffff", "#444444", "#cccccc", "#999999"];
  const YEAR_ORDER = ["2026", "2025", "2024", "2023", "2022", "2021", "2020", "PROJ"];
  const MIN_NOTE_GAP = 34; // ms — fast sweeps become glissando, not mush
  let lastNote = 0;
  let liveSparks = 0;
  const MAX_SPARKS = 150;

  /* ------------------------------------------------ particles ------------ */
  function burst(x, y, color, big) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const n = big ? 16 : 7;
    for (let k = 0; k < n; k++) {
      if (liveSparks > MAX_SPARKS) return;
      const s = document.createElement("div");
      s.className = "spark";
      const size = 4 + Math.random() * (big ? 10 : 6);
      const c = Math.random() < 0.25 ? "#ffffff" : color || GLOWS[(Math.random() * GLOWS.length) | 0];
      s.style.setProperty("--c", c);
      s.style.background = c;
      s.style.boxShadow = `0 0 6px ${c}`;
      s.style.width = s.style.height = size + "px";
      s.style.left = x + "px";
      s.style.top = y + "px";
      if (Math.random() < 0.3) s.style.borderRadius = "50%";
      document.body.appendChild(s);
      liveSparks++;

      const ang = Math.random() * Math.PI * 2;
      const dist = (big ? 90 : 46) + Math.random() * (big ? 130 : 55);
      const dx = Math.cos(ang) * dist;
      const dy = Math.sin(ang) * dist - (big ? 40 : 20);
      const rot = (Math.random() - 0.5) * 540;
      const dur = 450 + Math.random() * (big ? 600 : 350);

      const anim = s.animate(
        [
          { transform: "translate(-50%,-50%) rotate(0deg) scale(1)", opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 30}px)) rotate(${rot}deg) scale(0.1)`, opacity: 0 },
        ],
        { duration: dur, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" }
      );
      anim.onfinish = () => { s.remove(); liveSparks--; };
    }
  }

  /* ------------------------------------------------ combo meter (DMC) ---- */
  // Every piece you view — clicked, arrowed past in the lightbox, or swept
  // over on the wall itself — builds a streak ranked DMC-style, D → SSS.
  // The streak dies after WINDOW ms idle (with a blink warning first).
  // Lifetime VIEWED + personal BEST persist in localStorage. The screen
  // edges glow the rank color, hotter as you climb.
  const combo = {
    total: parseInt(storage.get("jian_wall_views") || "0", 10) || 0,
    best: parseInt(storage.get("jian_wall_best") || "0", 10) || 0,
    streak: 0, lastAt: 0, idleT: null, warnT: null, lastHover: 0, tileCool: {}, cur: null,
    WINDOW: 4000, HOVER_GAP: 160, TILE_COOL: 1500,
    RANKS: [ // min streak, letter, shout, color — Devil May Cry ladder
      [30, "SSS", "SSSTYLISH!", "#ffffff"],
      [20, "SS", "SHOWTIME!", "#999999"],
      [15, "S", "SWEET!", "#dedede"],
      [10, "A", "ALRIGHT!", "#bbbbbb"],
      [6, "B", "BLAST!", "#cccccc"],
      [3, "C", "CRAZY!", "#ffffff"],
      [1, "D", "DOPE", "#ececec"],
    ],
    el: null, rankEl: null, wordEl: null, multEl: null, hitsEl: null, bestEl: null, glowEl: null,
    rank() { return this.RANKS.find((r) => this.streak >= r[0]); },
    build() {
      if (this.el) return;
      const el = document.createElement("div");
      el.className = "combo";
      el.setAttribute("aria-hidden", "true");
      el.innerHTML = `
        <div class="combo__rank">D</div>
        <div class="combo__word"></div>
        <div class="combo__row">
          <span class="combo__best">BEST x0</span>
          <span class="combo__hits"></span>
          <span class="combo__mult">x0</span>
        </div>`;
      document.body.appendChild(el);
      this.el = el;
      this.rankEl = el.querySelector(".combo__rank");
      this.wordEl = el.querySelector(".combo__word");
      this.multEl = el.querySelector(".combo__mult");
      this.hitsEl = el.querySelector(".combo__hits");
      this.bestEl = el.querySelector(".combo__best");
      this.glowEl = document.createElement("div");
      this.glowEl.className = "combo-glow";
      this.glowEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(this.glowEl);
    },
    hit() {
      this.build();
      const now = performance.now();
      this.streak = now - this.lastAt <= this.WINDOW ? this.streak + 1 : 1;
      this.lastAt = now;
      this.total++;
      if (this.streak === 30) award("SSS");
      storage.set("jian_wall_views", String(this.total));
      // personal best — flash the chip the moment you pass it (once per run)
      if (this.streak > this.best) {
        const prevBest = this.best;
        this.best = this.streak;
        storage.set("jian_wall_best", String(this.best));
        if (prevBest >= 4 && this.streak === prevBest + 1) {
          this.bestEl.classList.remove("is-new");
          void this.bestEl.offsetWidth;
          this.bestEl.classList.add("is-new");
        }
      }
      const r = this.rank();
      const ri = this.RANKS.indexOf(r);
      const rankedUp = this.cur !== null && r[1] !== this.cur;
      this.cur = r[1];
      this.render(r, ri, rankedUp);
      clearTimeout(this.idleT);
      this.idleT = setTimeout(() => this.die(), this.WINDOW);
      clearTimeout(this.warnT); // blink warning ~1.1s before the streak dies
      this.warnT = setTimeout(() => { if (this.el) this.el.classList.add("is-fading"); }, this.WINDOW - 1100);
      if (rankedUp) this.celebrate(r, ri);
    },
    hover(i) { // wall sweep — throttled, per-tile cooldown
      const now = performance.now();
      if (now - this.lastHover < this.HOVER_GAP) return;
      if (this.tileCool[i] && now - this.tileCool[i] < this.TILE_COOL) return;
      this.lastHover = now;
      this.tileCool[i] = now;
      this.hit();
    },
    die() {
      this.streak = 0;
      this.cur = null;
      clearTimeout(this.warnT);
      if (this.el) {
        this.el.classList.remove("is-live", "is-fading");
        this.glowEl.style.opacity = "0";
      }
    },
    celebrate(r, ri) {
      const b = this.el.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 3;
      burst(x, y, r[3], this.streak >= 15);
      flames(x, y, this.streak >= 15);
      SFX() && (this.streak >= 15 ? SFX().chord() : SFX().pop());
    },
    render(r, ri, rankedUp) {
      this.el.classList.add("is-live");
      this.el.classList.remove("is-fading");
      this.rankEl.textContent = r[1];
      this.rankEl.style.setProperty("--rankc", r[3]);
      this.wordEl.textContent = r[2];
      this.multEl.textContent = `x${this.streak}`;
      this.hitsEl.textContent = `${this.total} VIEWED`;
      this.bestEl.textContent = `BEST x${this.best}`;
      // screen-edge glow heats up with the rank (D≈0 → SSS≈0.5)
      this.glowEl.style.setProperty("--rankc", r[3]);
      this.glowEl.style.opacity = String(Math.min(0.5, (6 - ri) / 6 * 0.55));
      this.el.classList.remove("is-pumped");
      void this.el.offsetWidth;
      this.el.classList.add("is-pumped");
      if (rankedUp) {
        this.rankEl.classList.remove("is-rankup");
        void this.rankEl.offsetWidth;
        this.rankEl.classList.add("is-rankup");
      }
    },
  };

  /* rank-up flames — upward-fanning embers. Same WAAPI transform-only
     animation as burst (compositor-cheap), same liveSparks cap, same
     reduced-motion guard — it can never pile up and lag the page. */
  const FLAME_COLORS = ["#bbbbbb", "#ffffff", "#888888", "#ffffff"];
  function flames(x, y, big) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const n = big ? 22 : 13;
    for (let k = 0; k < n; k++) {
      if (liveSparks > MAX_SPARKS) return;
      const s = document.createElement("div");
      s.className = "spark";
      const size = 5 + Math.random() * (big ? 12 : 8);
      const c = Math.random() < 0.2 ? "#ffffff" : FLAME_COLORS[(Math.random() * FLAME_COLORS.length) | 0];
      s.style.setProperty("--c", c);
      s.style.background = c;
      s.style.boxShadow = `0 0 8px ${c}`;
      s.style.width = s.style.height = size + "px";
      s.style.left = x + "px";
      s.style.top = y + "px";
      if (Math.random() < 0.5) s.style.borderRadius = "50%";
      document.body.appendChild(s);
      liveSparks++;

      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.5; // upward fan
      const dist = (big ? 130 : 80) + Math.random() * (big ? 150 : 90);
      const dx = Math.cos(ang) * dist + (Math.random() - 0.5) * 30;
      const dy = Math.sin(ang) * dist;
      const dur = 500 + Math.random() * (big ? 700 : 450);

      const anim = s.animate(
        [
          { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.1)`, opacity: 0 },
        ],
        { duration: dur, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" }
      );
      anim.onfinish = () => { s.remove(); liveSparks--; };
    }
  }

  /* ------------------------------------------------ lightbox ------------- */
  // The native dialog keeps focus inside the viewer and hides the phone dock.
  const lb = {
    build() {
      if (this.el) return;
      const el = this.el = document.createElement("dialog");
      el.className = "lightbox wall-viewer";
      el.setAttribute("aria-labelledby", "piece-title");
      el.innerHTML = `
        <button class="lb-btn lb-btn--close" aria-label="Close" autofocus>×</button>
        <button class="lb-btn lb-btn--prev" aria-label="Previous">‹</button>
        <div class="lightbox__frame">
          <img class="lightbox__img" alt="">
          <div class="piece-info">
            <div class="piece-meta" aria-live="polite">
              <strong id="piece-title"></strong><span class="piece-year"></span><span class="piece-no"></span>
            </div>
            <div class="piece-actions">
              <a hidden target="_blank" rel="noopener" class="piece-shop"></a>
              <button type="button" class="piece-fav" aria-label="Favorite" aria-pressed="false"></button>
              <button type="button" class="piece-share">Share</button>
            </div>
          </div>
        </div>
        <button class="lb-btn lb-btn--next" aria-label="Next">›</button>
        <span class="piece-message" role="status"></span>`;
      document.body.appendChild(el);
      this.img = el.querySelector(".lightbox__img");
      this.fav = el.querySelector(".piece-fav");
      this.shop = el.querySelector(".piece-shop");
      this.status = el.querySelector(".piece-message");
      el.addEventListener("click", e => { if (e.target === el) this.close(); });
      el.addEventListener("cancel", e => { e.preventDefault(); this.close(); });
      el.querySelector(".lb-btn--close").onclick = () => this.close();
      el.querySelector(".lb-btn--prev").onclick = () => this.step(-1);
      el.querySelector(".lb-btn--next").onclick = () => this.step(1);
      el.querySelector(".piece-share").onclick = () => this.share();
      this.fav.onclick = () => {
        const key = keyOf(this.piece);
        if (!favorites.delete(key)) {
          favorites.add(key);
          award("Heart");
        }
        storage.save("favorites", favorites);
        this.paintHeart();
      };
      document.addEventListener("jian:store", () => { if (el.open) this.paintShop(); });
      el.addEventListener("keydown", e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "ArrowLeft") this.step(-1);
        if (e.key === "ArrowRight") this.step(1);
      });
      this.img.addEventListener("touchstart", e => {
        this.touch = e.touches.length === 1 ? e.touches[0] : null;
      }, {passive:true});
      this.img.addEventListener("touchend", e => {
        if (!this.touch || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - this.touch.clientX;
        const dy = e.changedTouches[0].clientY - this.touch.clientY;
        this.touch = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 2) this.step(dx < 0 ? 1 : -1);
      }, {passive:true});
    },
    paintHeart() {
      const liked = favorites.has(keyOf(this.piece));
      this.fav.textContent = liked ? "♥ Saved" : "♡ Save";
      this.fav.setAttribute("aria-pressed", String(liked));
      this.fav.setAttribute("aria-label", liked ? "Remove favorite" : "Save favorite");
    },
    paintShop() {
      const slug = details(this.piece).product;
      const product = slug && window.JianStore?.find(slug);
      this.shop.hidden = !product;
      if (!product) { this.shop.removeAttribute("href"); return; }
      this.shop.href = product.url;
      const kinds = ["Standee", "Sticker", "Photocard", "Charm", "Magnet"];
      const kind = kinds.find(k => product.name.toLowerCase().includes(k.toLowerCase()));
      this.shop.textContent = (kind ? "Get the " + kind : "Shop this") + " " + product.price + " ↗";
      this.shop.setAttribute("aria-label", "Shop " + product.name + " " + product.price);
    },
    async share() {
      const url = location.href;
      const title = titleOf(this.piece) + " by jiansketch";
      try {
        if (navigator.share) { await navigator.share({ title, url }); return; }
      } catch (e) { if (e.name === "AbortError") return; }
      try {
        await navigator.clipboard.writeText(url);
        this.message("Link copied");
      } catch { window.prompt("Copy this artwork link", url); }
    },
    message(text) {
      clearTimeout(this.timer);
      this.status.textContent = text;
      if (text) this.timer = setTimeout(() => { this.status.textContent = ""; }, 2400);
    },
    open(wall, index, fromHash = false) {
      this.build();
      this.wall = wall;
      this.list = wall.visible;
      if (!this.list[index]) return;
      this.idx = index;
      if (!this.el.open) {
        this.el.showModal();
        document.body.style.overflow = "hidden";
        this.el.classList.add("is-open");
      }
      combo.build();
      this.el.appendChild(combo.el);
      this.el.querySelectorAll(".lb-btn:not(.lb-btn--close)").forEach(btn => btn.hidden = this.list.length < 2);
      if (!fromHash) history.pushState({wallView:true}, "", this.hash());
      this.show();
      SFX()?.pop();
    },
    get piece() { return this.list[this.idx]; },
    hash() { return "#p=" + this.piece.y + "/" + encodeURIComponent(this.piece.n); },
    show() {
      const p = this.piece;
      const title = titleOf(p);
      this.img.src = p.f;
      this.img.alt = title + " by jiansketch";
      this.el.querySelector("#piece-title").textContent = title;
      this.el.querySelector(".piece-year").textContent = p.y === "PROJ" ? "Project" : p.y;
      this.el.querySelector(".piece-no").textContent = (this.idx + 1) + " / " + this.list.length;
      this.message("");
      this.paintHeart();
      this.paintShop();
      recent = [keyOf(p), ...recent.filter(key => key !== keyOf(p))].slice(0, 24);
      storage.save("recent", recent);
      if (recent.length >= 10) award("Ten");
      if (p.y === "2020") award("Retro");
      combo.hit();
      if (navigator.connection?.saveData) return;
      [1, -1].forEach(d => {
        const q = this.list[(this.idx + d + this.list.length) % this.list.length];
        if (q && q !== p) new Image().src = q.f;
      });
    },
    step(d) {
      if (this.list.length < 2) return;
      this.idx = (this.idx + d + this.list.length) % this.list.length;
      history.replaceState(history.state, "", this.hash());
      this.show();
      const r = this.img.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, null, false);
      SFX()?.swish(d);
    },
    close(fromHash = false) {
      if (!this.el?.open) return;
      this.el.classList.remove("is-open");
      this.el.close();
      this.img.removeAttribute("src");
      combo.die();
      document.body.appendChild(combo.el);
      document.body.style.overflow = "";
      this.wall.refresh();
      SFX()?.unpop();
      if (fromHash) return;
      if (history.state?.wallView) history.back();
      else history.replaceState(null, "", location.pathname + location.search);
    }
  };

  /* ------------------------------------------------ tiles ---------------- */
  function pop(tile, i, x, y, big) {
    const now = performance.now();
    if (now - lastNote >= MIN_NOTE_GAP) {
      lastNote = now;
      const r = tile.getBoundingClientRect();
      const pan = ((r.left + r.width / 2) / window.innerWidth) * 2 - 1;
      SFX() && SFX().plink(i, pan);
    }
    burst(x, y, tile.style.getPropertyValue("--glow"), big);
    tile.classList.remove("is-hot");
    void tile.offsetWidth;
    tile.classList.add("is-hot");
    clearTimeout(tile._hotT);
    tile._hotT = setTimeout(() => tile.classList.remove("is-hot"), big ? 900 : 450);
  }

  function makeTile(p, i, wall) {
    const b = document.createElement("button");
    b.className = "tile";
    b.type = "button";
    b.style.setProperty("--glow", GLOWS[i % GLOWS.length]);
    b.style.setProperty("--tilt", (Math.random() * 5 - 2.5).toFixed(2) + "deg");
    b.setAttribute("aria-label", `Open ${titleOf(p)}, ${p.y} #${p.n}`);
    b.title = titleOf(p);
    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = "";
    img.src = p.t;
    img.decoding = "async";
    b.appendChild(img);

    b.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return;
      pop(b, i, e.clientX, e.clientY, false);
      combo.hover(i); // casual sweeps count toward the streak too
    });
    b.addEventListener("pointerdown", () => { SFX() && SFX().thock(); });
    b.addEventListener("click", () => {
      lb.open(wall, wall.visible.indexOf(p));
    });
    return b;
  }

  /* ------------------------------------------------ wall (year sections) - */
  function initWall(container, pieces) {
    const year = byId("wall-year");
    const character = byId("wall-character");
    const franchise = byId("wall-series");
    const search = byId("wall-search");
    const saved = byId("wall-favorites");
    const historyBtn = byId("wall-recent");
    const prizesBtn = byId("wall-achievements");
    const reset = byId("wall-reset");
    const random = byId("wall-random");
    const party = byId("partyBtn");
    const summary = byId("wall-summary");
    const page = container.closest(".wall-page");
    const heading = page.querySelector(".character-heading");
    const settings = byId("wall-settings");
    const filterButton = byId("character-filters");
    const portraits = [...document.querySelectorAll(".cast-line [data-character]")];
    const allArt = document.querySelector(".cast-all");
    const baseTitle = document.title;
    const chips = [...document.querySelectorAll("[data-filter]")];
    const allTags = [...new Set(pieces.flatMap(tagsOf))].sort((a,b) => a.localeCompare(b));
    const lookup = new Map(pieces.map(p => [keyOf(p), p]));
    const searchText = new Map(pieces.map(p => [p, [titleOf(p), ...tagsOf(p), keyOf(p)].join(" ").toLowerCase()]));
    const names = {grunge:"Grunge", tt:"Tropical Takeover"};
    const positions = new Map(pieces.map((piece, i) => [piece, i]));
    const tiles = new Map();
    let collection = "";
    let featured = "";
    let compact = false;
    let sfw = storage.get("jian_suggestive") === "off";
    function allowed(p) { return p && !(sfw && p.sug); }
    function restore() {
      featured = "";
      collection = "";
      year.value = "ALL";
      character.value = franchise.value = search.value = "";
    }
    function selectTags() {
      const available = new Set(pieces.filter(allowed).flatMap(tagsOf));
      for (const select of [franchise, character]) {
        const current = select.value;
        select.length = 1;
        allTags.forEach(tag => {
          if (available.has(tag) && series.has(tag) === (select === franchise)) select.add(new Option(tag, tag));
        });
        select.value = available.has(current) ? current : "";
        select.hidden = select.length <= 1;
      }
    }
    function drawGrid(frag, list) {
      const grid = document.createElement("div");
      grid.className = "wall";
      list.forEach(p => grid.appendChild(tiles.get(p)));
      frag.appendChild(grid);
    }
    function group(frag, list, header, sub) {
      if (!list.length) return;
      const title = document.createElement("div");
      title.className = "wall-year" + (sub ? " wall-year--sub" : "");
      const count = document.createElement("span");
      count.textContent = list.length + (list.length === 1 ? " piece" : " pieces");
      title.append(header, count);
      frag.appendChild(title);
      if (header === "PROJECTS") {
        Object.entries(names).forEach(([key, label]) => group(frag, list.filter(p => p.p === key), label, true));
        return;
      }
      drawGrid(frag, list);
    }
    function draw(list) {
      const frag = document.createDocumentFragment();
      if (compact && list.length) drawGrid(frag, list);
      else if (collection) group(frag, list, collection.toUpperCase());
      else YEAR_ORDER.forEach(y => group(frag, list.filter(p => p.y === y), y === "PROJ" ? "PROJECTS" : y));
      if (!list.length) {
        const msg = document.createElement("p");
        msg.className = "wall-empty";
        msg.textContent = collection === "favorites" && !favorites.size ? "Open a piece and tap Save to add it here."
          : collection === "recent" && !recent.length ? "Open a piece to start your recent list."
          : "No matches. Reset the filters to see the whole wall.";
        frag.appendChild(msg);
      }
      container.replaceChildren(frag);
    }
    function syncPortraits() {
      for (const link of portraits) {
        if (link.dataset.character !== character.value) {
          link.removeAttribute("aria-current");
        } else if (!link.hasAttribute("aria-current")) {
          link.setAttribute("aria-current", "true");
          const strip = link.parentElement;
          const rect = link.getBoundingClientRect();
          const bounds = strip.getBoundingClientRect();
          if (rect.left < bounds.left || rect.right > bounds.right) {
            strip.scrollLeft += rect.left - bounds.left - (bounds.width - rect.width) / 2;
          }
        }
      }
    }
    const api = {
      visible: [],
      refresh() {
        const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const filtered = year.value !== "ALL" || character.value || franchise.value || words.length;
        const source = collection === "recent" ? recent.map(k => lookup.get(k))
          : collection === "favorites" ? [...favorites].reverse().map(k => lookup.get(k)) : pieces;
        const list = source.filter(p => allowed(p) && (year.value === "ALL" || p.y === year.value)
          && (!character.value || tagsOf(p).includes(character.value))
          && (!franchise.value || tagsOf(p).includes(franchise.value))
          && words.every(w => searchText.get(p).includes(w)));
        chips.forEach(btn => {
          const on = btn.dataset.filter === year.value;
          btn.classList.toggle("is-on", on);
          btn.setAttribute("aria-pressed", String(on));
        });
        saved.setAttribute("aria-pressed", String(collection === "favorites"));
        historyBtn.setAttribute("aria-pressed", String(collection === "recent"));
        random.disabled = party.disabled = list.length === 0;
        reset.hidden = !filtered && !collection;
        byId("wall-clear-recent").hidden = collection !== "recent" || !recent.length;
        summary.textContent = filtered ? list.length + (list.length === 1 ? " match" : " matches") : "";
        syncPortraits();
        if (featured !== character.value) featured = "";
        const previous = compact;
        compact = !!featured && filterButton.getAttribute("aria-expanded") === "false";
        page.classList.toggle("has-character", !!featured);
        heading.hidden = !featured;
        settings.hidden = compact;
        document.title = featured ? featured + " art · jiansketch" : baseTitle;
        if (featured) {
          byId("character-name").textContent = featured + ".";
          byId("character-count").textContent = list.length + (list.length === 1 ? " piece" : " pieces");
        }
        list.forEach(p => {
          if (!tiles.has(p)) tiles.set(p, makeTile(p, positions.get(p), api));
          tiles.get(p).classList.toggle("is-saved", favorites.has(keyOf(p)));
        });
        if (!container.childElementCount || previous !== compact || list.length !== this.visible.length || list.some((p,i) => p !== this.visible[i])) draw(list);
        this.visible = list;
      },
      filterChange() {
        if (location.hash.startsWith("#tag=")) history.replaceState(null, "", location.pathname + location.search);
        this.refresh();
      },
      route() {
        const params = new URLSearchParams(location.hash.slice(1));
        if (!params.has("p")) lb.close(true);
        if (params.has("tag")) {
          const tag = allTags.find(t => t.toLowerCase() === params.get("tag").toLowerCase());
          if (!tag) return;
          const menu = series.has(tag) ? franchise : character;
          if (![...menu.options].some(opt => opt.value === tag)) return;
          const sameCollection = featured === tag;
          restore();
          menu.value = tag;
          if (menu === character) {
            featured = tag;
            if (!sameCollection) filterButton.setAttribute("aria-expanded", "false");
          }
          this.refresh();
        }
        if (!params.has("p")) return;
        const piece = lookup.get(params.get("p"));
        if (!allowed(piece)) {
          lb.close(true);
          summary.textContent = piece ? "This piece is hidden by your content settings." : "This piece is unavailable.";
          return;
        }
        if (!this.visible.includes(piece)) { restore(); this.refresh(); }
        lb.open(this, this.visible.indexOf(piece), true);
      }
    };

    chips.forEach(btn => {
      const value = btn.dataset.filter;
      year.add(new Option(value === "ALL" ? "All years" : value === "PROJ" ? "Projects" : value, value));
      btn.onclick = () => {
        year.value = value;
        api.filterChange();
        SFX()?.tick();
      };
    });
    selectTags();
    for (const menu of [year, character, franchise]) menu.onchange = () => {
      if (menu === franchise && menu.value && character.value &&
          !pieces.some(p => tagsOf(p).includes(menu.value) && tagsOf(p).includes(character.value))) character.value = "";
      if (menu === character && menu.value && franchise.value &&
          !pieces.some(p => tagsOf(p).includes(menu.value) && tagsOf(p).includes(franchise.value))) franchise.value = "";
      api.filterChange();
    };
    search.oninput = () => api.filterChange();
    saved.onclick = historyBtn.onclick = e => {
      const next = e.currentTarget === saved ? "favorites" : "recent";
      collection = collection === next ? "" : next;
      api.filterChange();
    };
    byId("wall-clear-recent").onclick = () => {
      recent = [];
      storage.save("recent", recent);
      api.refresh();
      historyBtn.focus();
    };
    prizesBtn.onclick = () => {
      const tray = byId("wall-prizes");
      tray.hidden = !tray.hidden;
      prizesBtn.setAttribute("aria-expanded", String(!tray.hidden));
    };
    random.onclick = () => lb.open(api, Math.floor(Math.random() * api.visible.length));
    reset.onclick = () => { restore(); api.filterChange(); search.focus({preventScroll:true}); };
    filterButton.onclick = () => {
      filterButton.setAttribute("aria-expanded", String(compact));
      api.refresh();
    };
    allArt.addEventListener("click", event => {
      if (event.defaultPrevented || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || event.button) return;
      event.preventDefault();
      if (location.hash) history.pushState(null, "", location.pathname + location.search);
      restore();
      api.refresh();
    });
    party.onclick = () => {
      SFX()?.party();
      api.visible.forEach((p,i) => {
        const tile = tiles.get(p);
        const r = tile.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        setTimeout(() => pop(tile, i, r.left + r.width / 2, r.top + r.height / 2, true), Math.min(1500,(r.left + r.top)*0.3));
      });
      setTimeout(() => SFX()?.chord(), 1600);
    };
    document.addEventListener("jian:sfw", e => {
      sfw = e.detail.sfw;
      selectTags();
      api.refresh();
      if (location.hash) api.route();
    });
    window.addEventListener("hashchange", event => {
      // Returning to the unfiltered wall differs from closing a piece on a manually filtered wall.
      if (!location.hash && new URL(event.oldURL).hash.startsWith("#tag=")) {
        restore();
        api.refresh();
      }
      api.route();
    });
    if (combo.best >= 30) badges.add("SSS");
    updateBadges();
    // Open portrait links directly without building the entire archive first.
    if (location.hash.startsWith("#tag=")) {
      api.route();
      if (!container.childElementCount) api.refresh();
    } else {
      api.refresh();
      if (location.hash) api.route();
    }
  }

  /* ------------------------------------------------ grid density --------- */
  const GRID_SIZES = { S: "76px", M: "110px", L: "158px" };
  function initGridCtl() {
    const saved = storage.get("jian_grid") || "S";
    const apply = (k) => {
      document.documentElement.style.setProperty("--tile", GRID_SIZES[k] || GRID_SIZES.S);
      document.querySelectorAll("[data-grid]").forEach(c => {
        c.classList.toggle("is-on", c.dataset.grid === k);
        c.setAttribute("aria-pressed", String(c.dataset.grid === k));
      });
      storage.set("jian_grid", k);
    };
    document.querySelectorAll("[data-grid]").forEach((c) => {
      c.addEventListener("click", () => { apply(c.dataset.grid); SFX() && SFX().tick(); });
    });
    apply(saved);
  }

  /* ------------------------------------------------ boot ----------------- */
  function boot() {
    const data = window.JIAN_ART;
    if (!data || !data.length) return;

    const wallEl = document.getElementById("wall");
    if (wallEl) {
      initGridCtl();
      initWall(wallEl, data);
    }

    // mini teaser wall (home page) — manifest is newest-first
    const mini = document.getElementById("miniWall");
    if (mini) initMini(mini, data.slice(0, 14));
  }

  function initMini(container, pieces) {
    pieces.forEach((p, i) => {
      const a = document.createElement("a");
      a.className = "tile";
      a.href = `art#p=${p.y}/${p.n}`;
      a.style.setProperty("--glow", GLOWS[i % GLOWS.length]);
      a.style.setProperty("--tilt", (Math.random() * 5 - 2.5).toFixed(2) + "deg");
      const img = document.createElement("img");
      img.src = p.t;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      a.appendChild(img);
      a.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "touch") return;
        pop(a, i, e.clientX, e.clientY, false);
      });
      container.appendChild(a);
    });
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
