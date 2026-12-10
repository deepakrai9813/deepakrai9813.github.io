/* React Bits, ported to plain JavaScript for this static site (no React, no build step).
   Components: Click Spark, Shiny Text, Spotlight Card. Source: https://reactbits.dev
   Simplified to the options this site uses; visual behaviour follows the originals.

   MIT + Commons Clause License Condition v1.0
   Copyright (c) 2026 David Haz
   Permission is hereby granted, free of charge, to any person obtaining a copy of this
   software and associated documentation files (the "Software"), to deal in the Software
   without restriction, including without limitation the rights to use, copy, modify, merge,
   publish, and distribute the Software as part of an application, website, or product,
   subject to the following conditions: The above copyright notice and this permission
   notice shall be included in all copies or substantial portions of the Software.
   Commons Clause restriction: you may use this Software, including for any commercial
   purpose, so long as you do not sell, sublicense, or redistribute the components
   themselves, whether alone, in a bundle, or as a ported version.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* ---------------- Click Spark ----------------
     Line sparks burst from every click, in the theme's violet, orchid and white.
     One fixed canvas for the page, drawn only while a burst is alive. */
  const SPARK = {
    colors: ["#f2c230", "#ffe08a", "#ffffff"],
    size: 12, // line length
    radius: 26, // how far the sparks travel
    count: 8,
    width: 2,
    duration: 480,
    randomness: 0.25,
    reducedMs: 320,
  };
  function clickSpark() {
    const canvas = document.createElement("canvas");
    canvas.className = "rb-spark";
    canvas.setAttribute("aria-hidden", "true");
    document.body.append(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const bursts = [];
    let raf = 0,
      ratio = 1,
      lastPress = { time: -1e9, x: 0, y: 0 };
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);

    function size() {
      ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(innerWidth * ratio);
      canvas.height = Math.ceil(innerHeight * ratio);
    }
    size();
    addEventListener("resize", size);

    function frame(now) {
      raf = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineCap = "round";
      for (let b = bursts.length - 1; b >= 0; b--) {
        const burst = bursts[b];
        const elapsed = now - burst.start;
        let alive = false;
        for (const spark of burst.sparks) {
          const life = reduced.matches ? SPARK.reducedMs : SPARK.duration * spark.life;
          const p = elapsed / life;
          if (p >= 1) continue;
          alive = true;
          const e = reduced.matches ? 0.55 : easeOut(clamp(p, 0, 1));
          const distance = SPARK.radius * spark.reach * e;
          const length = SPARK.size * spark.scale * (reduced.matches ? 0.5 : Math.pow(1 - p, 1.6));
          const fade = reduced.matches ? 1 - p : 1 - smoothstep(0.55, 1, p);
          const cos = Math.cos(spark.angle),
            sin = Math.sin(spark.angle);
          const x1 = burst.x + cos * distance,
            y1 = burst.y + sin * distance;
          const x2 = burst.x + cos * (distance + Math.max(0.01, length)),
            y2 = burst.y + sin * (distance + Math.max(0.01, length));
          ctx.strokeStyle = spark.color;
          // soft glow under the line, then the line itself
          ctx.globalAlpha = fade * 0.14;
          ctx.lineWidth = SPARK.width * spark.scale * 4.5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.globalAlpha = fade;
          ctx.lineWidth = SPARK.width * spark.scale;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        if (!alive) bursts.splice(b, 1);
      }
      ctx.globalAlpha = 1;
      if (bursts.length) raf = requestAnimationFrame(frame);
    }

    function spawn(x, y) {
      const offset = Math.floor(Math.random() * SPARK.colors.length);
      const step = (Math.PI * 2) / SPARK.count;
      const heading = -Math.PI / 2;
      bursts.push({
        x,
        y,
        start: performance.now(),
        sparks: Array.from({ length: SPARK.count }, (_, i) => ({
          angle: heading + step * i + (Math.random() - 0.5) * SPARK.randomness * step * 0.9,
          reach: 1 + (Math.random() - 0.5) * 0.7 * SPARK.randomness,
          scale: 1 + (Math.random() - 0.5) * 0.8 * SPARK.randomness,
          life: 1 + (Math.random() - 0.5) * 0.5 * SPARK.randomness,
          color: SPARK.colors[(i + offset) % SPARK.colors.length],
        })),
      });
      while (bursts.length > 32) bursts.shift();
      if (!raf) raf = requestAnimationFrame(frame);
    }

    // mouse: spark on press; touch and keyboard: spark on click (keyboard from the element's centre)
    addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      lastPress = { time: performance.now(), x: e.clientX, y: e.clientY };
      spawn(e.clientX, e.clientY);
    });
    addEventListener("click", (e) => {
      if (e.detail === 0) {
        const target = e.target instanceof Element ? e.target : null;
        if (!target || target === document.body) return;
        const r = target.getBoundingClientRect();
        return spawn(r.left + r.width / 2, r.top + r.height / 2);
      }
      const recent =
        performance.now() - lastPress.time < 700 &&
        Math.hypot(e.clientX - lastPress.x, e.clientY - lastPress.y) < 12;
      if (!recent) spawn(e.clientX, e.clientY);
    });
  }

  /* ---------------- Shiny Text ----------------
     A soft band of light sweeps across small labels every few seconds.
     Pure CSS (react-bits.css); here we only opt the labels in. */
  function shinyText() {
    for (const el of $$(".hero .identity, .module figcaption, .rail-title, .section .eyebrow, .outro .eyebrow"))
      el.classList.add("rb-shiny");
  }

  /* ---------------- Spotlight Card ----------------
     A light and a glowing rim follow the pointer across the project and stack cards,
     fade in with the pointer, and flare while pressed. */
  function spotlightCards() {
    const cards = $$(".project, .stack-grid > a");
    for (const card of cards) {
      card.classList.add("rb-spotlight");
      const light = document.createElement("span");
      light.className = "rb-light";
      const edge = document.createElement("span");
      edge.className = "rb-edge";
      light.setAttribute("aria-hidden", "true");
      edge.setAttribute("aria-hidden", "true");
      card.prepend(light);
      card.append(edge);
      const state = { x: 0, y: 0, tx: 0, ty: 0, presence: 0, target: 0, flare: 0, pressed: false, raf: 0, last: 0 };
      const tick = (now) => {
        state.raf = 0;
        const dt = Math.min(0.05, (now - (state.last || now)) / 1000) || 1 / 60;
        state.last = now;
        const follow = 1 - Math.exp(-dt / 0.06);
        state.x += (state.tx - state.x) * follow;
        state.y += (state.ty - state.y) * follow;
        state.presence += (state.target - state.presence) * (1 - Math.exp(-dt / 0.18));
        const press = state.pressed && !reduced.matches ? 1 : 0;
        state.flare += (press - state.flare) * (1 - Math.exp(-dt / (press ? 0.05 : 0.28)));
        card.style.setProperty("--rb-x", state.x.toFixed(1) + "px");
        card.style.setProperty("--rb-y", state.y.toFixed(1) + "px");
        card.style.setProperty("--rb-on", (state.presence * (1 + 0.7 * state.flare)).toFixed(3));
        card.style.setProperty("--rb-size", (1 + 0.2 * state.flare).toFixed(3));
        const settled =
          Math.abs(state.tx - state.x) < 0.2 &&
          Math.abs(state.ty - state.y) < 0.2 &&
          Math.abs(state.target - state.presence) < 0.003 &&
          Math.abs(press - state.flare) < 0.003;
        if (!settled) state.raf = requestAnimationFrame(tick);
        else state.last = 0;
      };
      const wake = () => {
        if (!state.raf) state.raf = requestAnimationFrame(tick);
      };
      const place = (e) => {
        const r = card.getBoundingClientRect();
        // the card may be tilted, so map to its untransformed size
        state.tx = ((e.clientX - r.left) / r.width) * card.offsetWidth;
        state.ty = ((e.clientY - r.top) / r.height) * card.offsetHeight;
      };
      card.addEventListener("pointerenter", (e) => {
        if (!fine.matches || e.pointerType !== "mouse") return;
        place(e);
        if (state.presence < 0.02) (state.x = state.tx), (state.y = state.ty);
        state.target = 1;
        wake();
      });
      card.addEventListener("pointermove", (e) => {
        if (!fine.matches || e.pointerType !== "mouse") return;
        place(e);
        wake();
      });
      card.addEventListener("pointerleave", () => {
        state.target = 0;
        state.pressed = false;
        wake();
      });
      card.addEventListener("pointerdown", () => ((state.pressed = true), wake()));
      addEventListener("pointerup", () => state.pressed && ((state.pressed = false), wake()));
      // keyboard focus lights the card from its centre
      card.addEventListener("focusin", (e) => {
        if (!e.target.matches?.(":focus-visible")) return;
        state.tx = state.x = card.offsetWidth / 2;
        state.ty = state.y = card.offsetHeight / 2;
        state.target = 0.8;
        wake();
      });
      card.addEventListener("focusout", (e) => {
        if (card.contains(e.relatedTarget)) return;
        state.target = 0;
        wake();
      });
    }
  }

  function init() {
    document.documentElement.classList.add("rb");
    clickSpark();
    shinyText();
    spotlightCards();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
