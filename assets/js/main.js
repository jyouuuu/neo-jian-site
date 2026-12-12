/* ==========================================================================
   jiansketch shared chrome — sound toggle, UI ticks, unlock toast
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     TRAFFIC COUNTING — Cloudflare Web Analytics (Aug 2026)

     >>> PASTE THE TOKEN BELOW AND IT SWITCHES ON. Empty = nothing loads. <<<
     dash.cloudflare.com -> Analytics & Logs -> Web Analytics -> Add a site
     -> jiansketch.com. It hands you a token. That's the whole job.

     Free with no view limit, and it sets NO cookies and stores nothing
     personal — which is why the site needs no cookie banner. It lives here,
     in the one script every page already loads, so there's a single place to
     change it and no chance of a page being missed.
     ------------------------------------------------------------------------ */
  var CF_ANALYTICS_TOKEN = "c05dec2a237c4359bc4b9c231bdff6d5";
  if (CF_ANALYTICS_TOKEN) {
    var beacon = document.createElement("script");
    beacon.type = "module"; /* what Cloudflare's own snippet ships as — modules
                               defer by default, so it never blocks the page */
    beacon.src = "https://static.cloudflareinsights.com/beacon.min.js";
    beacon.setAttribute("data-cf-beacon", JSON.stringify({ token: CF_ANALYTICS_TOKEN }));
    document.head.appendChild(beacon);
  }

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    const SFX = window.JIAN_SFX;

    // SUGGESTIVE toggle — site-wide SFW switch (persisted)
    const SUG_KEY = "jian_suggestive";
    let clean = false;
    try { clean = localStorage.getItem(SUG_KEY) === "off"; } catch {}
    const SFW_API = {
      isSFW() { return clean; },
      setSFW(v) {
        clean = v;
        try { localStorage.setItem(SUG_KEY, v ? "off" : "on"); } catch {}
        applySug();
        document.dispatchEvent(new CustomEvent("jian:sfw", { detail: { sfw: v } }));
      },
    };
    window.JIAN_SFW = SFW_API;
    function applySug() {
      const sfw = SFW_API.isSFW();
      document.documentElement.classList.toggle("sfw", sfw);
      document.querySelectorAll(".nav-btn--sug").forEach((b) => {
        b.textContent = sfw ? "SUGGESTIVE: OFF" : "SUGGESTIVE: ON";
        b.setAttribute("aria-pressed", sfw ? "false" : "true");
      });
    }
    document.querySelectorAll(".nav-btn--sug").forEach((b) => {
      b.addEventListener("click", () => {
        SFW_API.setSFW(!SFW_API.isSFW());
        SFX.tick();
      });
    });
    applySug();

    // The strip scrolls by one screenful and wraps at either end.
    const strip = document.querySelector(".cast-line");
    if (strip) {
      const portraits = [...strip.querySelectorAll("a[data-character]")];
      function updateCounts() {
        if (!window.JIAN_ART || !window.JIAN_CATALOG) return;
        const counts = new Map();
        for (const piece of window.JIAN_ART) {
          if (clean && piece.sug) continue;
          const info = window.JIAN_CATALOG[piece.y + "/" + piece.n];
          for (const tag of info?.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1);
        }
        for (const link of portraits) {
          const name = link.dataset.character;
          const n = counts.get(name) || 0;
          const text = n + (n === 1 ? " piece" : " pieces");
          link.querySelector("small").textContent = n;
          link.setAttribute("aria-label", "Browse " + name + " art, " + text);
          link.title = name + " · " + text;
        }
      }
      updateCounts();
      document.addEventListener("jian:sfw", updateCounts);
      strip.addEventListener("keydown", event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const index = portraits.indexOf(event.target);
        if (index < 0) return;
        const next = {ArrowLeft:index - 1, ArrowRight:index + 1, Home:0, End:portraits.length - 1}[event.key];
        if (typeof next !== "number") return;
        event.preventDefault();
        portraits[(next + portraits.length) % portraits.length].focus();
      });
      const scrollByPage = direction => {
        const max = strip.scrollWidth - strip.clientWidth;
        const start = strip.scrollLeft;
        const left = direction > 0 && start >= max - 2 ? 0 :
          direction < 0 && start <= 2 ? max : start + direction * strip.clientWidth;
        strip.scrollTo({left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
      };
      document.querySelector(".cast-prev").onclick = () => scrollByPage(-1);
      document.querySelector(".cast-next").onclick = () => scrollByPage(1);
    }
    const artTotal = document.getElementById("art-total");
    if (artTotal && window.JIAN_ART) artTotal.textContent = window.JIAN_ART.length;
    const latest = document.getElementById("fresh-pieces");
    if (latest) {
      const paint = () => {
        const list = (window.JIAN_ART || []).filter(p => !p.sug).slice(0, 3);
        latest.replaceChildren(...list.map(p => {
          const id = p.y + "/" + p.n;
          const a = document.createElement("a");
          a.href = "art#p=" + id;
          const image = new Image();
          image.alt = window.JIAN_CATALOG?.[id]?.title || "Piece " + p.n;
          image.src = p.t;
          image.width = image.height = 320;
          a.append(image);
          return a;
        }));
      };
      paint();
    }

    // mobile hamburger nav
    const menuBtn = document.querySelector(".nav-btn--menu");
    const navbar = document.querySelector(".channel-nav");
    if (menuBtn && navbar) {
      menuBtn.addEventListener("click", () => {
        const open = navbar.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", String(open));
        menuBtn.textContent = open ? "CLOSE ✕" : "MENU ☰";
        SFX.tick();
      });
      document.addEventListener("click", event => {
        if (navbar.classList.contains("is-open") && !navbar.contains(event.target)) menuBtn.click();
      });
      document.addEventListener("keydown", event => {
        if (event.key === "Escape" && navbar.classList.contains("is-open")) {
          menuBtn.click();
          menuBtn.focus();
        }
      });
      navbar.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => {
          navbar.classList.remove("is-open");
          menuBtn.setAttribute("aria-expanded", "false");
          menuBtn.textContent = "MENU ☰";
        });
      });
    }

    // sound toggle button(s)
    document.querySelectorAll(".nav-btn--sound").forEach((btn) => {
      btn.setAttribute("aria-pressed", SFX.isEnabled() ? "true" : "false");
      btn.textContent = SFX.isEnabled() ? "SOUND: ON" : "SOUND: OFF";
      btn.addEventListener("click", () => {
        const on = SFX.toggle();
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.textContent = on ? "SOUND: ON" : "SOUND: OFF";
      });
    });

    // dark mode sun/moon switch (persisted; light by default, pre-paint in <head>)
    const darkBtns = document.querySelectorAll(".nav-btn--dark");
    const setDark = (on, save) => {
      document.documentElement.classList.toggle("dark", on);
      if (save) try { localStorage.setItem("jian_dark", on ? "on" : "off"); } catch {}
      darkBtns.forEach(b => {
        b.setAttribute("aria-checked", String(on));
        b.textContent = on ? "☀" : "☾";
      });
    };
    darkBtns.forEach((b) => b.addEventListener("click", () => {
      setDark(!document.documentElement.classList.contains("dark"), true);
      SFX.tick();
    }));
    setDark(document.documentElement.classList.contains("dark"), false);

    // quiet ticks on chunky UI
    document.querySelectorAll(".nav-btn:not(.nav-btn--sound), .chip, .home-link, .btn").forEach((el) => {
      el.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "touch") return;
        SFX.tick();
      });
    });

    // "click for sound" toast — sticks around until audio is actually unlocked.
    // (skipped on the splash gate: the OK button there IS the first click)
    // (Sep 24 2026, Justin: "declutter my jiansketch site ... it feels not user
    // friendly".) OFF: it sat over the art on every page until you clicked.
    // Sound still unlocks on the first click and SOUND in the rail still toggles
    // it; flip SOUND_TOAST back to true to bring the banner back.
    const SOUND_TOAST = false;
    if (SOUND_TOAST && SFX.isEnabled() && !SFX.isUnlocked() && !document.body.classList.contains("splash")) {
      const toast = document.createElement("div");
      toast.className = "sfx-toast";
      toast.textContent = "SOUND IS ARMED — click anywhere once, the wall sings";
      document.body.appendChild(toast);
      setTimeout(() => toast.classList.add("is-in"), 500);
      document.addEventListener("jian:sfx-unlocked", () => {
        toast.textContent = "SOUND ON ✓";
        setTimeout(() => {
          toast.classList.remove("is-in");
          setTimeout(() => toast.remove(), 500);
        }, 1200);
      }, { once: true });
    }
  });
})();
