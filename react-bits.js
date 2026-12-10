/* React Bits, ported to plain JavaScript for this static site (no React, no build step).
   Components: Click Spark, Shiny Text, Spotlight Card, Target Cursor, Noise, Star Border,
   Split Flap Text. Source: https://reactbits.dev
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
     Line sparks burst from every click, in signal yellow, pale gold and white.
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
    canvas.hidden = true; // an empty full-screen canvas still costs a blend every frame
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
      else canvas.hidden = true;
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
      canvas.hidden = false;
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
      light.append(document.createElement("i"));
      edge.append(document.createElement("i"));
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
        card.classList.toggle("rb-lit", state.presence > 0.003 || state.target > 0);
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

  /* ---------------- Target Cursor ----------------
     Corner brackets follow the mouse, spinning slowly, and snap around links and buttons.
     Spring physics as in the original. The normal cursor stays visible, so the brackets
     are a frame around it rather than a replacement. Mouse only. */
  const TARGET = {
    selector: 'a[href], button:not([disabled]), .annotation, [role="tab"]',
    color: "#8a95a1", // steel while free
    colorOnTarget: "#f2c230", // signal yellow when locked
    colorOnPaper: "#7a5a00", // darker amber over the bone-coloured notes
    spinDuration: 3,
    hoverDuration: 0.2,
    size: 30,
    cornerSize: 9,
    thickness: 2,
    padding: 6,
    parallax: 0.08,
  };
  function targetCursor() {
    if (!fine.matches) return;
    const QUARTER = Math.PI / 2;
    const ANGLES = [0, 90, 180, 270];
    const root = document.createElement("div");
    root.className = "rb-target";
    root.setAttribute("aria-hidden", "true");
    const corners = ANGLES.map(() => {
      const c = document.createElement("span");
      c.style.width = c.style.height = TARGET.cornerSize + "px";
      c.style.borderWidth = `${TARGET.thickness}px 0 0 ${TARGET.thickness}px`;
      root.append(c);
      return c;
    });
    document.body.append(root);

    const spring = (st, goal, k, c, dt) => {
      const h = dt / 2;
      for (let i = 0; i < 2; i++) {
        st.v += (k * (goal - st.x) - c * st.v) * h;
        st.x += st.v * h;
      }
    };
    const S = () => ({ x: 0, v: 0 });
    const cx = S(), cy = S(), hw = S(), hh = S(), rad = S(), turn = S(), lock = S(), press = S(), presence = S();
    const pointer = { x: 0, y: 0, inside: false, seen: false, pressed: false };
    let target = null, targetRadius = 0, quarter = 0, spinSpeed = 0, raf = 0, last = 0, rescan = false, lastScan = 0, lastColor = "";

    const find = (x, y, el) => {
      const node = el || document.elementFromPoint(x, y);
      return node?.closest?.(TARGET.selector) || null;
    };
    const lockOn = (next) => {
      if (next === target) return;
      target = next;
      if (target) {
        quarter = Math.round(turn.x / QUARTER);
        targetRadius = parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0;
        spinSpeed = 0;
      }
    };

    function frame(now) {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      // hit-testing forces layout, so while scrolling it runs at most every 120 ms
      if (rescan && now - lastScan > 120) {
        rescan = false;
        lastScan = now;
        if (pointer.inside) lockOn(find(pointer.x, pointer.y));
      }
      if (target && !target.isConnected) lockOn(null);
      const rect = target ? target.getBoundingClientRect() : null;
      const locked = !!rect && rect.width > 0 && pointer.inside;
      const snapW = 4.6 / TARGET.hoverDuration, snapK = snapW * snapW, snapC = 2 * 0.62 * snapW;

      spring(presence, pointer.inside ? 1 : 0, 260, 32, dt);
      spring(lock, locked ? 1 : 0, snapK, 2 * snapW, dt);
      spring(press, pointer.pressed ? 1 : 0, 900, 40, dt);

      let gx = pointer.x, gy = pointer.y, gw = TARGET.size / 2, gh = TARGET.size / 2, gr = Math.min(2, TARGET.cornerSize / 4);
      if (locked) {
        const mx = rect.left + rect.width / 2, my = rect.top + rect.height / 2;
        gx = mx + (pointer.x - mx) * TARGET.parallax;
        gy = my + (pointer.y - my) * TARGET.parallax;
        const odd = Math.abs(quarter) % 2 === 1;
        const w = rect.width / 2 + TARGET.padding, h = rect.height / 2 + TARGET.padding;
        gw = odd ? h : w;
        gh = odd ? w : h;
        gr = Math.min(targetRadius + TARGET.padding, TARGET.cornerSize);
      }
      if (!pointer.inside && presence.x < 0.01) pointer.seen = false;
      if (!pointer.seen) {
        cx.x = gx; cy.x = gy; hw.x = gw; hh.x = gh;
        pointer.seen = pointer.inside;
      }
      const follow = locked ? snapK : 2200, followC = locked ? snapC : 2 * Math.sqrt(2200);
      spring(cx, gx, follow, followC, dt);
      spring(cy, gy, follow, followC, dt);
      spring(hw, gw, snapK, snapC, dt);
      spring(hh, gh, snapK, snapC, dt);
      spring(rad, gr, snapK, 2 * snapW, dt);
      if (locked) spring(turn, quarter * QUARTER, snapK, snapC, dt);
      else {
        const speed = reduced.matches ? 0 : (Math.PI * 2) / TARGET.spinDuration;
        spinSpeed += (speed - spinSpeed) * (1 - Math.exp(-dt * 3));
        turn.v = spinSpeed;
        turn.x += spinSpeed * dt;
      }

      const squeeze = 1 - press.x * 0.14;
      const cos = Math.cos(turn.x), sin = Math.sin(turn.x);
      const w = Math.max(0, hw.x) * squeeze, h = Math.max(0, hh.x) * squeeze;
      const local = [[-w, -h], [w, -h], [w, h], [-w, h]];
      const r = Math.max(0, Math.min(rad.x, TARGET.cornerSize));
      const deg = (turn.x * 180) / Math.PI;
      corners.forEach((c, i) => {
        const [lx, ly] = local[i];
        const x = cx.x + lx * cos - ly * sin, y = cy.x + lx * sin + ly * cos;
        c.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${(ANGLES[i] + deg).toFixed(2)}deg)`;
        c.style.borderTopLeftRadius = r.toFixed(2) + "px";
      });
      const onPaper = target?.closest?.(".notebook");
      const hit = onPaper ? TARGET.colorOnPaper : TARGET.colorOnTarget;
      const mix = Math.round(clamp(lock.x, 0, 1) * 100);
      const color = mix ? `color-mix(in oklab, ${hit} ${mix}%, ${TARGET.color})` : TARGET.color;
      if (color !== lastColor) root.style.setProperty("--rb-target", (lastColor = color));
      root.style.opacity = clamp(presence.x, 0, 1).toFixed(3);

      const resting = !pointer.inside && presence.x < 0.002 && Math.abs(presence.v) < 0.002 && Math.abs(lock.x) < 0.002 && Math.abs(press.x) < 0.002;
      const spinning = pointer.inside && !locked && spinSpeed > 0.0001;
      const moving =
        Math.abs(cx.v) + Math.abs(cy.v) + Math.abs(hw.v) + Math.abs(hh.v) + Math.abs(turn.v) > 0.01 ||
        Math.abs(gx - cx.x) + Math.abs(gy - cy.x) > 0.05 ||
        Math.abs(lock.v) + Math.abs(press.v) + Math.abs(presence.v) > 0.001;
      if (!resting && (spinning || moving || locked || rescan)) raf = requestAnimationFrame(frame);
      else last = 0;
    }
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.inside = true;
      lockOn(find(pointer.x, pointer.y, e.target));
      wake();
    }, { passive: true });
    addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      pointer.pressed = true;
      wake();
    }, { passive: true });
    addEventListener("pointerup", () => ((pointer.pressed = false), wake()), { passive: true });
    const leave = () => {
      pointer.inside = pointer.pressed = false;
      lockOn(null);
      wake();
    };
    document.documentElement.addEventListener("pointerleave", leave);
    addEventListener("blur", leave);
    // content moves under a still mouse while scrolling: look again on the next frame
    addEventListener("scroll", () => {
      if (!pointer.inside) return;
      rescan = true;
      wake();
    }, { passive: true, capture: true });
  }

  /* ---------------- Noise ----------------
     Film grain over the whole page: one 256 px tile of soft noise, jumped to a new
     random offset 12 times a second. Moving it with a transform keeps it off the
     paint path. It stands still with reduced motion or when the tab is hidden. */
  const GRAIN = { tile: 256, opacity: 0.055, contrast: 0.6, fps: 12, flicker: 0.25 };
  function noise() {
    const tile = document.createElement("canvas");
    tile.width = tile.height = GRAIN.tile;
    const tctx = tile.getContext("2d");
    if (!tctx) return;
    // seeded generator, so the grain is the same on every load
    let seed = 1013904223;
    const random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const image = tctx.createImageData(GRAIN.tile, GRAIN.tile);
    const range = 0.5 + GRAIN.contrast * 1.1;
    for (let i = 0; i < image.data.length; i += 4) {
      const v = clamp(0.5 + (random() + random() - 1) * range, 0, 1) * 255;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
    tctx.putImageData(image, 0, 0);

    const layer = document.createElement("div");
    layer.className = "rb-noise";
    layer.setAttribute("aria-hidden", "true");
    const grain = document.createElement("div");
    grain.className = "rb-noise-grain";
    layer.append(grain);
    document.body.append(layer);
    tile.toBlob((blob) => {
      if (!blob) return;
      grain.style.backgroundImage = `url("${URL.createObjectURL(blob)}")`;
      grain.style.opacity = GRAIN.opacity;
    });

    let raf = 0, last = 0, resting = false, restTimer = 0;
    // while the page scrolls the grain fades out, so scroll frames skip blending a
    // full-screen layer; it returns a moment after the page comes to rest
    addEventListener("scroll", () => {
      if (!resting) {
        resting = true;
        layer.classList.add("rb-noise-rest");
      }
      clearTimeout(restTimer);
      restTimer = setTimeout(() => {
        resting = false;
        layer.classList.remove("rb-noise-rest");
        start();
      }, 260);
    }, { passive: true });
    const tick = (now) => {
      raf = 0;
      if (reduced.matches || document.hidden || resting) return;
      if (now - last >= 1000 / GRAIN.fps) {
        last = now;
        const x = Math.floor(Math.random() * GRAIN.tile), y = Math.floor(Math.random() * GRAIN.tile);
        grain.style.transform = `translate3d(${-x}px,${-y}px,0)`;
        grain.style.opacity = (GRAIN.opacity * (1 - GRAIN.flicker * Math.random() * 0.7)).toFixed(4);
      }
      raf = requestAnimationFrame(tick);
    };
    function start() {
      if (!raf && !reduced.matches && !document.hidden && !resting) raf = requestAnimationFrame(tick);
    }
    document.addEventListener("visibilitychange", start);
    reduced.addEventListener?.("change", start);
    start();
  }

  /* ---------------- Star Border ----------------
     A comet of light laps a thin track around the closing button. It runs a fast lap
     when you hover or focus it, and a click sends two pulses round from where you pressed.
     Drawn on one small canvas, only while the button is on screen. */
  const STAR = { color: "#ffe08a", trail: "#f2c230", track: "#f2c23026", duration: 4.5, trailLength: 0.32, glow: 0.7, thickness: 1.25, gap: 7, lap: 0.9 };
  function starBorder() {
    const button = document.querySelector(".outro-cta");
    if (!button) return;
    const wrap = document.createElement("span");
    wrap.className = "rb-star";
    button.before(wrap);
    wrap.append(button);
    const canvas = document.createElement("canvas");
    canvas.className = "rb-star-light";
    canvas.setAttribute("aria-hidden", "true");
    wrap.prepend(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const BLEED = 48, TAU = Math.PI * 2;
    const wrapNum = (v, t) => ((v % t) + t) % t;
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
    const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const head = hex(STAR.color), tail = hex(STAR.trail);
    const mixRGB = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const rgba = (c, a) => `rgba(${c.map(Math.round).join(",")},${clamp(a, 0, 1).toFixed(3)})`;
    const point = { x: 0, y: 0 };

    // a rounded rectangle traced as straight runs and quarter arcs
    const outline = (w, h, r) => {
      r = Math.max(0, Math.min(r, w / 2, h / 2));
      const arc = (Math.PI * r) / 2, across = Math.max(0, w - 2 * r), down = Math.max(0, h - 2 * r);
      const seg = [
        { l: across, x: r, y: 0, dx: 1, dy: 0, a: null },
        { l: arc, x: w - r, y: r, a: -Math.PI / 2 },
        { l: down, x: w, y: r, dx: 0, dy: 1, a: null },
        { l: arc, x: w - r, y: h - r, a: 0 },
        { l: across, x: w - r, y: h, dx: -1, dy: 0, a: null },
        { l: arc, x: r, y: h - r, a: Math.PI / 2 },
        { l: down, x: 0, y: h - r, dx: 0, dy: -1, a: null },
        { l: arc, x: r, y: r, a: Math.PI },
      ];
      return { r, w, h, seg, total: Math.max(1, seg.reduce((s, g) => s + g.l, 0)) };
    };
    const pointAt = (shape, d) => {
      let s = wrapNum(d, shape.total);
      for (const g of shape.seg) {
        if (g.l > 0 && s <= g.l) {
          if (g.a === null) (point.x = g.x + g.dx * s), (point.y = g.y + g.dy * s);
          else {
            const ang = g.a + s / shape.r;
            point.x = g.x + Math.cos(ang) * shape.r;
            point.y = g.y + Math.sin(ang) * shape.r;
          }
          return point;
        }
        s -= g.l;
      }
      return point;
    };
    const project = (shape, px, py) => {
      let best = Infinity, found = 0, offset = 0;
      for (const g of shape.seg) {
        if (g.l > 0) {
          let s, x, y;
          if (g.a === null) {
            s = clamp((px - g.x) * g.dx + (py - g.y) * g.dy, 0, g.l);
            x = g.x + g.dx * s;
            y = g.y + g.dy * s;
          } else {
            let ang = wrapNum(Math.atan2(py - g.y, px - g.x) - g.a, TAU);
            if (ang > Math.PI / 2) ang = ang > Math.PI * 1.25 ? 0 : Math.PI / 2;
            s = ang * shape.r;
            x = g.x + Math.cos(g.a + ang) * shape.r;
            y = g.y + Math.sin(g.a + ang) * shape.r;
          }
          const d = (px - x) ** 2 + (py - y) ** 2;
          if (d < best) (best = d), (found = offset + s);
        }
        offset += g.l;
      }
      return found;
    };

    const st = { w: 0, h: 0, dpr: 1, phase: 0, velocity: 0, motion: 0, lap: -1, flash: 0, visible: false, hovered: false, time: 0 };
    const pulses = [];
    let shape = null, raf = 0, last = 0;
    const measure = () => {
      st.w = button.offsetWidth;
      st.h = button.offsetHeight;
      st.dpr = Math.min(devicePixelRatio || 1, 2);
      const g = STAR.gap;
      canvas.width = Math.round((st.w + BLEED * 2) * st.dpr);
      canvas.height = Math.round((st.h + BLEED * 2) * st.dpr);
      shape = outline(st.w + g * 2, st.h + g * 2, (parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0) + g);
      wake();
    };
    const stroke = (x1, y1, x2, y2, width, style) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    const drawTrail = (from, length, sign, intensity, tip = true) => {
      if (length < 0.5 || intensity <= 0) return;
      const steps = clamp(Math.ceil(length / 2), 2, 90);
      pointAt(shape, from);
      let px = point.x, py = point.y;
      for (let i = 1; i <= steps; i++) {
        pointAt(shape, from - sign * length * (i / steps));
        const u = 1 - (i - 0.5) / steps;
        const fade = u * u * intensity;
        const tone = mixRGB(mixRGB(tail, head, u), [255, 255, 255], u ** 6 * 0.5);
        ctx.lineCap = tip && i === 1 ? "round" : "butt";
        stroke(px, py, point.x, point.y, 2 + 6 * STAR.glow, rgba(tone, fade * 0.2 * STAR.glow));
        stroke(px, py, point.x, point.y, STAR.thickness, rgba(tone, fade));
        px = point.x;
        py = point.y;
      }
    };
    const drawHead = (x, y, intensity) => {
      if (intensity <= 0) return;
      const reach = 12 + 40 * STAR.glow;
      const bloom = ctx.createRadialGradient(x, y, 0, x, y, reach);
      const a = 0.4 * STAR.glow * intensity;
      bloom.addColorStop(0, rgba(head, a));
      bloom.addColorStop(0.2, rgba(head, a * 0.4));
      bloom.addColorStop(0.5, rgba(head, a * 0.1));
      bloom.addColorStop(1, rgba(head, 0));
      ctx.fillStyle = bloom;
      ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    };
    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const o = (BLEED - STAR.gap) * st.dpr;
      ctx.setTransform(st.dpr, 0, 0, st.dpr, o, o);
      // the faint track, brighter for a moment after a click
      ctx.lineWidth = 1;
      ctx.strokeStyle = STAR.track;
      ctx.beginPath();
      ctx.roundRect(0, 0, shape.w, shape.h, shape.r);
      ctx.stroke();
      if (st.flash > 0.005) {
        ctx.strokeStyle = rgba(head, st.flash * 0.32);
        ctx.lineWidth = STAR.thickness + 2 * STAR.glow;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "lighter";
      const speed = Math.abs(st.motion), sign = st.motion >= 0 ? 1 : -1, total = shape.total;
      const length = Math.min(speed * STAR.trailLength * STAR.duration, total * 0.55);
      const intensity = 1 + 0.6 * st.flash;
      drawTrail(st.phase, length, sign, Math.min(1, intensity));
      const still = clamp(1 - speed / Math.max(1, (total / STAR.duration) * 0.6), 0, 1);
      if (still > 0.01) {
        const rest = (10 + 14 * STAR.glow + STAR.thickness * 2) * still;
        drawTrail(st.phase, rest, 1, still, false);
        drawTrail(st.phase, rest, -1, still, false);
      }
      for (const p of pulses) {
        const fade = (1 - p.age / 0.65) ** 2;
        const travel = (total / 2) * (1 - (1 - Math.min(1, p.age / 0.5)) ** 2);
        const tailLen = Math.min(travel, total * 0.16);
        for (const way of [1, -1]) {
          const front = p.origin + way * travel;
          drawTrail(front, tailLen, way, fade);
          pointAt(shape, front);
          drawHead(point.x, point.y, fade * 0.8);
        }
      }
      pointAt(shape, st.phase);
      drawHead(point.x, point.y, Math.min(1.3, intensity));
      ctx.globalCompositeOperation = "source-over";
    };
    function frame(now) {
      raf = 0;
      if (!shape || !st.visible) return;
      const dt = last ? Math.min(0.05, Math.max(0.001, (now - last) / 1000)) : 1 / 60;
      last = now;
      st.time += dt;
      const total = shape.total;
      const cruise = reduced.matches ? 0 : total / STAR.duration;
      st.flash *= Math.exp(-dt / 0.22);
      st.velocity += (cruise - st.velocity) * (1 - Math.exp(-dt / 0.45));
      let extra = 0;
      if (st.lap >= 0) {
        const before = ease(Math.min(1, st.lap / STAR.lap));
        st.lap += dt;
        extra = (ease(Math.min(1, st.lap / STAR.lap)) - before) * total;
        if (st.lap >= STAR.lap) st.lap = -1;
      }
      st.motion = st.velocity + extra / dt;
      st.phase = wrapNum(st.phase + st.velocity * dt + extra, total);
      for (let i = pulses.length - 1; i >= 0; i--) if ((pulses[i].age += dt) >= 0.65) pulses.splice(i, 1);
      draw();
      const busy = cruise !== 0 || st.lap >= 0 || pulses.length || st.flash > 0.01;
      if (busy && !html.classList.contains("paused")) raf = requestAnimationFrame(frame);
      else last = 0;
    }
    function wake() {
      if (!raf && st.visible && shape) raf = requestAnimationFrame(frame);
    }
    const html = document.documentElement;
    const lap = () => {
      if (st.lap < 0 && !reduced.matches) st.lap = 0;
      wake();
    };
    const pulse = (origin) => {
      pulses.push({ origin, age: 0 });
      if (pulses.length > 4) pulses.shift();
      st.flash = 1;
      wake();
    };
    button.addEventListener("pointerenter", lap);
    button.addEventListener("focus", () => button.matches(":focus-visible") && lap());
    button.addEventListener("pointerdown", (e) => {
      if (e.button > 0 || !shape) return;
      const r = button.getBoundingClientRect();
      const sx = r.width ? st.w / r.width : 1, sy = r.height ? st.h / r.height : 1;
      pulse(project(shape, (e.clientX - r.left) * sx + STAR.gap, (e.clientY - r.top) * sy + STAR.gap));
    });
    button.addEventListener("click", (e) => e.detail === 0 && pulse(st.phase));
    new ResizeObserver(measure).observe(button);
    new IntersectionObserver((entries) => {
      st.visible = entries.some((e) => e.isIntersecting);
      wake();
    }).observe(wrap);
    document.addEventListener("visibilitychange", wake);
  }

  /* ---------------- Split Flap Text ----------------
     Sentinel's breaker reads like a departure board: when the circuit changes state,
     the letters flip through the alphabet and land on CLOSED, OPEN or HALF-OPEN.
     The board is decoration; the page's status line still announces the change. */
  const FLAP = { width: 9, flips: 6, flipMs: 70, staggerMs: 34, charset: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" };
  function splitFlap() {
    const breaker = document.querySelector(".sentinel-visual .breaker");
    const source = breaker?.querySelector("span");
    if (!source) return;
    const wordFor = (text) => {
      const t = text.toLowerCase();
      if (t.includes("half")) return "HALF-OPEN";
      if (t.includes("open")) return "OPEN";
      return "CLOSED";
    };
    const label = document.createElement("span");
    label.className = "rb-flap-label";
    label.textContent = "Circuit";
    const board = document.createElement("span");
    board.className = "rb-flap";
    const tiles = Array.from({ length: FLAP.width }, () => {
      const tile = document.createElement("span");
      tile.className = "rb-flap-tile";
      const top = document.createElement("span");
      top.className = "rb-flap-half rb-flap-top";
      const bottom = document.createElement("span");
      bottom.className = "rb-flap-half rb-flap-bottom";
      top.innerHTML = bottom.innerHTML = "<b></b>";
      tile.append(top, bottom);
      board.append(tile);
      return { tile, top: top.firstChild, bottom: bottom.firstChild, front: null, back: null };
    });
    source.classList.add("rb-flap-source");
    breaker.append(label, board);

    const pad = (w) => w.padEnd(FLAP.width, " ").slice(0, FLAP.width);
    const glyph = (c) => (c === " " ? " " : c);
    const setStill = (t, c) => {
      t.top.textContent = t.bottom.textContent = glyph(c);
      t.front?.remove();
      t.back?.remove();
      t.front = t.back = null;
      t.tile.classList.remove("is-flipping");
    };
    // one step: the old letter falls away on the front flap, the new one drops into place
    const flipTo = (t, from, to) => {
      t.front?.remove();
      t.back?.remove();
      t.top.textContent = glyph(to);
      t.bottom.textContent = glyph(from);
      const front = document.createElement("span");
      front.className = "rb-flap-flap rb-flap-front";
      front.innerHTML = `<b>${glyph(from)}</b>`;
      const back = document.createElement("span");
      back.className = "rb-flap-flap rb-flap-back";
      back.innerHTML = `<b>${glyph(to)}</b>`;
      t.tile.append(front, back);
      t.front = front;
      t.back = back;
      t.tile.classList.add("is-flipping");
    };

    let shown = pad(wordFor(source.textContent));
    tiles.forEach((t, i) => setStill(t, shown[i]));
    board.dataset.word = shown.trim();
    let raf = 0;
    const show = (word) => {
      const target = pad(word);
      if (target === shown) return;
      cancelAnimationFrame(raf);
      const from = shown;
      shown = target;
      board.dataset.word = word;
      if (reduced.matches) return tiles.forEach((t, i) => setStill(t, target[i]));
      const plans = [];
      for (let i = 0; i < FLAP.width; i++) {
        if (from[i] === target[i]) {
          setStill(tiles[i], target[i]);
          continue;
        }
        const seq = Array.from({ length: FLAP.flips }, () => FLAP.charset[Math.floor(Math.random() * FLAP.charset.length)]);
        seq.push(target[i]);
        plans.push({ i, prev: from[i], seq, start: i * FLAP.staggerMs, step: -1, done: false });
      }
      const t0 = performance.now();
      const tick = (now) => {
        let running = false;
        for (const p of plans) {
          const local = now - t0 - p.start;
          if (local < 0) {
            running = true;
            continue;
          }
          const step = Math.floor(local / FLAP.flipMs);
          if (step < p.seq.length) {
            running = true;
            if (step !== p.step) {
              const prev = step === 0 ? p.prev : p.seq[step - 1];
              p.step = step;
              flipTo(tiles[p.i], prev, p.seq[step]);
            }
          } else if (!p.done) {
            p.done = true;
            setStill(tiles[p.i], target[p.i]);
          }
        }
        raf = running ? requestAnimationFrame(tick) : 0;
      };
      raf = requestAnimationFrame(tick);
    };
    new MutationObserver(() => show(wordFor(source.textContent))).observe(source, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  function init() {
    document.documentElement.classList.add("rb");
    clickSpark();
    shinyText();
    spotlightCards();
    targetCursor();
    noise();
    starBorder();
    splitFlap();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
