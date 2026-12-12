/* Filmstrip: keep just the visible frames and a short lead on either side.
   The shuffled list, not the DOM, is the source for keyboard and dialog navigation. */
(function () {
  "use strict";

  function init() {
    const host = document.getElementById("fanReel");
    if (!host || !window.JIAN_FANART?.length) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sound = window.JIAN_SFX;
    const all = window.JIAN_FANART.slice();
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }

    host.innerHTML = `
      <section class="reel" aria-label="Fanart" aria-roledescription="carousel">
        <div class="reel__view"><div class="reel__track"></div></div>
        <div class="reel__controls">
          <button type="button" data-dir="-1" aria-label="Previous fanart">‹</button>
          <button type="button" class="reel__pause"></button>
          <button type="button" data-dir="1" aria-label="Next fanart">›</button>
        </div>
        <span class="reel__status" role="status"></span>
      </section>`;
    const view = host.querySelector(".reel__view");
    const track = host.querySelector(".reel__track");
    const toggle = host.querySelector(".reel__pause");
    const status = host.querySelector(".reel__status");
    const box = document.createElement("dialog");
    box.className = "reelbox";
    box.setAttribute("aria-label", "Fanart viewer");
    box.innerHTML = `
      <img alt="" draggable="false">
      <div class="reelbox__cap" role="status"></div>
      <div class="reel__controls">
        <button type="button" data-dir="-1" aria-label="Previous fanart">‹</button>
        <button type="button" class="reel__close" autofocus>Close</button>
        <button type="button" data-dir="1" aria-label="Next fanart">›</button>
      </div>`;
    document.body.append(box);
    const image = box.querySelector("img");
    const caption = box.querySelector(".reelbox__cap");

    let items = [], widths = [], index = 0, shift = 0, origin = 0, width = 0;
    let near = false, visible = false, hover = false, drag = null;
    let paused = reduced.matches, velocity = 0, frame = 0, last = 0;
    const gap = 12, buffer = 170;
    const wrap = i => (i + items.length) % items.length;
    const distance = (a, b) => (widths[a] + widths[b]) / 2 + gap;
    const label = i => `Fanart by @${items[i].by} · ${i + 1} of ${items.length}`;

    function makeFrame(i) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "reel__item";
      b.dataset.frame = i;
      b.setAttribute("aria-label", "Open " + label(i));
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight");
      const img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.decoding = "async";
      img.src = items[i].thumb || items[i].img;
      b.append(img);
      return b;
    }

    // The index names the frame nearest the middle. shift is measured from
    // its center. Reuse neighboring buttons so a slide never reloads them.
    function layout() {
      if (!near || !width || !items.length) return;
      const limit = width / 2 + buffer;
      let left = index, start = -widths[index] / 2, count = 1;
      while (start > -limit && count < items.length) {
        left = wrap(left - 1);
        start -= widths[left] + gap;
        count++;
      }
      let end = widths[index] / 2;
      while (end < limit && count < items.length) {
        end += widths[wrap(left + count)] + gap;
        count++;
      }
      origin = width / 2 + start;
      const old = new Map(Array.from(track.children, b => [Number(b.dataset.frame), b]));
      let cursor = track.firstChild;
      for (let n = 0; n < count; n++) {
        const i = wrap(left + n);
        const b = old.get(i) || makeFrame(i);
        old.delete(i);
        b.tabIndex = i === index ? 0 : -1;
        b.style.width = widths[i] + "px";
        if (cursor !== b) track.insertBefore(b, cursor);
        cursor = b.nextSibling;
      }
      old.forEach(b => b.remove());
      place();
    }
    function place() {
      track.style.transform = `translate3d(${origin + shift}px,0,0)`;
    }
    function measure() {
      width = view.clientWidth;
      const h = view.clientHeight - 4;
      widths = items.map(p => Math.min(width, Math.round(h * (p.w / p.h || 1)) + 4));
      shift = 0;
      layout();
    }
    function move(px) {
      if (!px || items.length < 2) return;
      shift += px;
      const before = index;
      const dir = shift > 0 ? -1 : 1;
      let step = distance(index, wrap(index + dir));
      while (-dir * shift > step / 2) {
        index = wrap(index + dir);
        shift += dir * step;
        step = distance(index, wrap(index + dir));
      }
      if (index !== before) layout();
      else place();
    }

    function tick(now) {
      frame = 0;
      const dt = Math.min((now - last) / 1000, .05);
      last = now;
      velocity *= Math.exp(-3 * dt);
      if (Math.abs(velocity) < 1) velocity = 0;
      const auto = !paused && !hover && !view.contains(document.activeElement);
      move(((auto ? 46 : 0) + velocity) * dt);
      schedule();
    }
    function schedule() {
      const auto = !paused && !hover && !view.contains(document.activeElement);
      const play = visible && items.length > 1 && !document.hidden && !drag && !box.open && (auto || velocity);
      if (play && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!play && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }
    function pause(value) {
      paused = value;
      velocity = 0;
      toggle.textContent = paused ? "Play" : "Pause";
      toggle.setAttribute("aria-label", toggle.textContent + " fanart reel");
      schedule();
    }
    toggle.addEventListener("click", () => pause(!paused));
    reduced.addEventListener("change", () => pause(reduced.matches));
    document.addEventListener("visibilitychange", schedule);
    view.addEventListener("pointerenter", e => { hover = e.pointerType === "mouse"; schedule(); });
    view.addEventListener("pointerleave", () => { hover = false; schedule(); });
    view.addEventListener("focusin", schedule);
    view.addEventListener("focusout", () => queueMicrotask(schedule));

    function select(i, focusFrame) {
      velocity = shift = 0;
      index = wrap(i);
      if (box.open) {
        image.alt = "Fanart by @" + items[index].by;
        image.src = items[index].img;
        caption.textContent = label(index);
      } else {
        layout();
        if (focusFrame) track.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
        else status.textContent = label(index);
      }
    }
    function openFrame(i) {
      if (box.open || !items[i]) return;
      box.showModal();
      select(i);
      schedule();
      sound?.pop();
    }
    box.addEventListener("close", () => {
      image.removeAttribute("src");
      if (near && items.length) select(index, true);
      schedule();
      sound?.unpop();
    });
    box.addEventListener("click", e => {
      if (e.target === box || e.target.closest(".reel__close")) box.close();
    });
    let swipe = null;
    image.addEventListener("pointerdown", e => {
      if (!e.isPrimary) return;
      swipe = e.clientX;
      image.setPointerCapture(e.pointerId);
    });
    image.addEventListener("pointerup", e => {
      if (swipe === null || !e.isPrimary) return;
      const dx = e.clientX - swipe;
      swipe = null;
      if (Math.abs(dx) > 40) select(index - Math.sign(dx));
      else if (Math.abs(dx) < 8) box.close();
    });
    image.addEventListener("pointercancel", () => { swipe = null; });

    for (const area of [host, box]) {
      area.querySelectorAll("[data-dir]").forEach(btn => btn.addEventListener("click", () => {
        if (!items.length) return;
        if (!box.open) pause(true);
        select(index + Number(btn.dataset.dir));
        sound?.thock();
      }));
      area.addEventListener("keydown", e => {
        if (!items.length || e.altKey || e.ctrlKey || e.metaKey) return;
        const targets = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 };
        if (!Object.hasOwn(targets, e.key)) return;
        e.preventDefault();
        if (!box.open) pause(true);
        select(targets[e.key], view.contains(e.target));
      });
    }

    // Capture at the viewport so dragging still works after a frame leaves
    // the strip. Only open on a tap, never on a canceled vertical scroll.
    view.addEventListener("pointerdown", e => {
      if (!e.isPrimary || e.button !== 0) return;
      const target = e.target.closest(".reel__item");
      drag = { id: e.pointerId, x: e.clientX, moved: 0, i: target ? +target.dataset.frame : -1 };
      velocity = 0;
      view.setPointerCapture(e.pointerId);
      schedule();
    });
    view.addEventListener("pointermove", e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      drag.moved += Math.abs(dx);
      drag.x = e.clientX;
      velocity = .75 * velocity + dx * 15;
      move(dx);
    });
    function release(e) {
      if (drag?.id !== e.pointerId) return;
      const tap = e.type === "pointerup" && drag.moved < 8;
      const i = drag.i;
      drag = null;
      if (tap || reduced.matches || paused || e.type !== "pointerup") velocity = 0;
      else velocity = Math.max(-900, Math.min(900, velocity));
      if (tap && i !== -1) openFrame(i);
      schedule();
    }
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) view.addEventListener(type, release);
    view.addEventListener("click", e => {
      const b = e.target.closest(".reel__item");
      if (b && e.detail === 0) openFrame(+b.dataset.frame);
    });

    function filter() {
      if (box.open) box.close();
      let clean = document.documentElement.classList.contains("sfw");
      // The shared toggle initializes after this script on the first visit.
      try { clean = localStorage.getItem("jian_suggestive") === "off"; } catch {}
      items = all.filter(p => !clean || !p.sug);
      index = shift = velocity = 0;
      drag = null;
      track.replaceChildren();
      status.textContent = "";
      host.hidden = !items.length;
      measure();
      schedule();
    }
    document.addEventListener("jian:sfw", filter);
    filter();
    pause(paused);
    if ("ResizeObserver" in window) new ResizeObserver(measure).observe(view);
    else window.addEventListener("resize", measure);
    if ("IntersectionObserver" in window) {
      const warmup = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        near = true;
        measure();
        warmup.disconnect();
      }, { rootMargin: "420px 0px" });
      warmup.observe(host);
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        schedule();
      }).observe(host);
    } else {
      near = visible = true;
      measure();
      schedule();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
