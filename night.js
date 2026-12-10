/* Night components for the night city theme, written for this site (no library):
   Bat Swarm  bats burst from "Explore my work" and scatter across the screen
   Scan Mode  a vision mode that tints the page and tags every link with where it goes
   Grapple    "Back to top" fires a line to the header and reels the page up
   The Sky Signal in the hero is plain HTML and CSS (night.css).
   The bat is an original drawing of a bat in flight, not any brand's emblem. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  /* A bat in flight, as an SVG path. sl and sr place each wing in its stroke,
     from -1 (raised) to 1 (lowered); the wings turn about the shoulders. */
  function batPath(sl, sr) {
    const S = [6, -4];
    const WING = [
      ["W", 36, -19],
      ["T", 86, -3],
      ["F1", 66, 17],
      ["F2", 45, 22],
      ["F3", 25, 18],
      ["H", 8, 12],
    ];
    const SHARE = { H: 0.25, F3: 0.7, F2: 0.9 };
    const side = (s, k) => {
      const th = s * 0.72,
        span = 1 - 0.12 * Math.abs(s),
        pts = { S: [k * S[0], S[1]] };
      for (const [n, x, y] of WING) {
        const a = th * (SHARE[n] ?? 1),
          dx = (x - S[0]) * span,
          dy = y - S[1];
        pts[n] = [k * (S[0] + dx * Math.cos(a) - dy * Math.sin(a)), S[1] + dx * Math.sin(a) + dy * Math.cos(a)];
      }
      return pts;
    };
    const P = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
    const scallop = (a, b, toward, d = 0.38) => {
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return `Q${P([m[0] + (toward[0] - m[0]) * d, m[1] + (toward[1] - m[1]) * d])} ${P(b)}`;
    };
    const lead = (a, b, lift) => `Q${P([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - lift])} ${P(b)}`;
    const R = side(sr, 1),
      L = side(sl, -1);
    return [
      "M0 -10.5 L2.6 -10.6 L5.6 -17.5 L5 -8",
      `L${P(R.S)}`, lead(R.S, R.W, 4), lead(R.W, R.T, 3),
      scallop(R.T, R.F1, R.W), scallop(R.F1, R.F2, R.W), scallop(R.F2, R.F3, R.W), scallop(R.F3, R.H, R.S, 0.3),
      `Q5 17 3 20 L0 23.5 L-3 20 Q-5 17 ${P(L.H)}`,
      scallop(L.H, L.F3, L.S, 0.3), scallop(L.F3, L.F2, L.W), scallop(L.F2, L.F1, L.W), scallop(L.F1, L.T, L.W),
      lead(L.T, L.W, 3), lead(L.W, L.S, 4),
      "L-5 -8 L-5.6 -17.5 L-2.6 -10.6 Z",
    ].join(" ");
  }

  /* ---------------- Bat Swarm ----------------
     A colony takes off from the button you pressed. The flaps are drawn once into small
     sprites, so a frame only stamps pictures; the canvas exists only while bats are in the air. */
  function batSwarm() {
    const trigger = document.querySelector('.hero .primary[href="#work"]');
    if (!trigger) return;
    const FRAMES = 10,
      UNIT = 0.75; // sprite pixels per path unit, before the device ratio
    let canvas, ctx, sprites, ratio = 1, raf = 0, last = 0;
    const bats = [];

    function makeSprites() {
      ratio = Math.min(devicePixelRatio || 1, 2);
      const q = UNIT * ratio,
        w = Math.ceil(210 * q),
        h = Math.ceil(110 * q);
      sprites = [];
      for (let i = 0; i < FRAMES; i++) {
        const s = Math.sin((i / FRAMES) * Math.PI * 2);
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const g = c.getContext("2d");
        g.translate(w / 2, h / 2);
        g.scale(q, q);
        g.shadowColor = "#f2c23070"; // backlit by the city, so a dark bat still reads on a dark page
        g.shadowBlur = 7 * q;
        g.fillStyle = "#0b0c0e";
        g.fill(new Path2D(batPath(s, s)));
        g.shadowBlur = 0;
        g.lineWidth = 1.1;
        g.strokeStyle = "#f2c23038";
        g.stroke(new Path2D(batPath(s, s)));
        sprites.push(c);
      }
    }
    function ensureCanvas() {
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.className = "bat-swarm";
        canvas.setAttribute("aria-hidden", "true");
        canvas.hidden = true;
        document.body.append(canvas);
        ctx = canvas.getContext("2d");
      }
      if (!sprites || ratio !== Math.min(devicePixelRatio || 1, 2)) makeSprites();
      canvas.width = Math.ceil(innerWidth * ratio);
      canvas.height = Math.ceil(innerHeight * ratio);
      return !!ctx;
    }

    function launch(x, y) {
      if (reduced.matches || !ensureCanvas()) return;
      const count = innerWidth < 640 ? 12 : 18;
      for (let i = 0; i < count && bats.length < 40; i++) {
        const heading = -Math.PI / 2 + rand(-1.25, 1.25);
        bats.push({
          x: x + rand(-24, 24),
          y: y + rand(-8, 8),
          heading,
          turn: rand(-0.9, 0.9),
          speed: rand(240, 560),
          delay: rand(0, 280),
          life: rand(1150, 1700),
          size: rand(0.26, 0.56),
          hz: rand(7, 11),
          phase: Math.random(),
          age: 0,
        });
      }
      canvas.hidden = false;
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }

    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const sw = sprites[0].width,
        sh = sprites[0].height,
        pad = 90;
      for (let i = bats.length - 1; i >= 0; i--) {
        const b = bats[i];
        b.age += dt * 1000;
        if (b.age < b.delay) continue;
        const t = b.age - b.delay;
        b.heading = clamp(b.heading + b.turn * dt, -Math.PI / 2 - 1.6, -Math.PI / 2 + 1.6);
        b.speed *= 1 + 0.85 * dt; // they pick up speed as they clear the button
        b.x += Math.cos(b.heading) * b.speed * dt;
        b.y += Math.sin(b.heading) * b.speed * dt;
        const out = b.x < -pad || b.x > innerWidth + pad || b.y < -pad || b.y > innerHeight + pad;
        if (t > b.life || out) {
          bats.splice(i, 1);
          continue;
        }
        const grow = 0.35 + 0.65 * Math.min(1, t / 200);
        const z = b.size * grow;
        const frame = Math.floor((((t / 1000) * b.hz + b.phase) % 1) * FRAMES);
        const rot = b.heading + Math.PI / 2,
          c = Math.cos(rot) * z,
          s = Math.sin(rot) * z;
        ctx.globalAlpha = Math.min(1, (b.life - t) / 260, t / 90);
        ctx.setTransform(c, s, -s, c, b.x * ratio, b.y * ratio);
        ctx.drawImage(sprites[frame], -sw / 2, -sh / 2);
      }
      ctx.globalAlpha = 1;
      if (bats.length) raf = requestAnimationFrame(tick);
      else {
        raf = 0;
        canvas.hidden = true; // an idle full-screen canvas would still be blended every frame
      }
    }

    trigger.addEventListener("click", (e) => {
      if (e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      let x = e.clientX,
        y = e.clientY;
      if (e.detail === 0 || (x === 0 && y === 0)) {
        const r = trigger.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
      launch(x, y);
    });
  }

  /* ---------------- Scan Mode ----------------
     A vision mode: the page turns steel blue and every link and button in view is boxed
     and tagged with where it really goes. Nothing is invented: tags read the href itself.
     Esc, the Exit button or the switch turns it off. */
  function scanMode() {
    const toggles = $$(".scan-toggle");
    if (!toggles.length) return;
    const html = document.documentElement;
    const TARGETS = 'a[href], button, [role="tab"]';
    let on = false,
      tint,
      marks,
      hud,
      countEl,
      io,
      raf = 0,
      shown = -1,
      lastToggle = toggles[0];
    const visible = new Set(),
      items = new Map();

    function build() {
      tint = document.createElement("div");
      tint.className = "scan-tint";
      tint.hidden = true;
      marks = document.createElement("div");
      marks.className = "scan-marks";
      marks.hidden = true;
      marks.innerHTML = '<div class="scan-sweep"></div>';
      hud = document.createElement("div");
      hud.className = "scan-hud";
      hud.setAttribute("role", "group");
      hud.setAttribute("aria-label", "Scan mode");
      hud.hidden = true;
      hud.innerHTML =
        '<span class="dot" aria-hidden="true"></span><span>Scan mode</span>' +
        '<span class="count" aria-hidden="true"><b>0</b> in view</span><span class="hint" aria-hidden="true">Esc</span>' +
        '<button type="button" aria-label="Exit scan mode">Exit</button>';
      for (const el of [tint, marks]) el.setAttribute("aria-hidden", "true");
      countEl = hud.querySelector(".count b");
      hud.querySelector("button").addEventListener("click", () => setOn(false, true));
      document.body.append(tint, marks, hud);
    }

    function tag(el) {
      const href = el.getAttribute("href");
      if (href !== null) {
        if (href.startsWith("#")) return { text: "→ " + href };
        try {
          const u = new URL(href, location.href);
          if (u.origin === location.origin) return { text: "→ " + u.pathname + u.hash };
          return { text: "↗ " + u.host.replace(/^www\./, "") + u.pathname.replace(/\/$/, ""), ext: true };
        } catch {
          return { text: href };
        }
      }
      const name = (el.getAttribute("aria-label") || el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
      return { text: (el.getAttribute("role") === "tab" ? "tab · " : "btn · ") + name.slice(0, 30), action: true };
    }
    function skip(el) {
      return el.closest(".scan-hud, .scan-toggle, [aria-hidden='true'], .skip, .rb-noise, .rb-target");
    }
    function itemFor(el) {
      let m = items.get(el);
      if (m) return m;
      const t = tag(el);
      const box = document.createElement("div");
      box.className = "scan-box";
      const label = document.createElement("div");
      label.className = "scan-label" + (t.ext ? " ext" : "");
      label.textContent = t.text;
      // a button's tag stays inside its own column, so a row of buttons keeps a row of tags
      if (t.action) label.style.maxWidth = Math.max(84, el.getBoundingClientRect().width + 24) + "px";
      marks.append(box, label);
      m = { box, label, w: 0, h: 0, lw: label.offsetWidth, on: true, at: "", tagAt: "" };
      items.set(el, m);
      return m;
    }
    function hide(m) {
      if (!m.on) return;
      m.on = false;
      m.at = m.tagAt = "";
      m.box.style.display = m.label.style.display = "none";
    }

    function frame() {
      raf = requestAnimationFrame(frame);
      const vw = innerWidth,
        vh = innerHeight;
      const header = document.querySelector(".header");
      const ceiling = header ? header.getBoundingClientRect().bottom : 0;
      const placed = [];
      let n = 0;
      for (const el of visible) {
        const m = itemFor(el);
        const r = el.getBoundingClientRect();
        const inHeader = header?.contains(el);
        const seen =
          !el.disabled &&
          r.width > 2 &&
          r.height > 2 &&
          r.bottom > (inHeader ? 0 : ceiling) &&
          r.top < vh &&
          (inHeader || (r.top + r.bottom) / 2 > ceiling) &&
          (!el.checkVisibility || el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
        if (!seen) {
          hide(m);
          continue;
        }
        n++;
        if (!m.on) {
          m.on = true;
          m.box.style.display = m.label.style.display = "";
        }
        const w = Math.round(r.width),
          h = Math.round(r.height);
        if (w !== m.w || h !== m.h) {
          m.w = w;
          m.h = h;
          m.box.style.width = w + "px";
          m.box.style.height = h + "px";
        }
        // write only what moved, so a still page does no style work at all
        const at = `translate(${r.left}px, ${r.top}px)`;
        if (at !== m.at) m.box.style.transform = m.at = at;
        // the tag goes above the box, else below it, else one row further out;
        // it never covers another tag
        const lx = clamp(r.left, 4, vw - m.lw - 4),
          floor = inHeader ? 2 : ceiling + 2;
        const free = (y) => y >= floor && !placed.some((p) => lx < p.x + p.w + 4 && lx + m.lw + 4 > p.x && y < p.y + 17 && y + 17 > p.y);
        const tries = [r.top - 19, r.bottom + 5];
        for (let k = 1; k <= 6; k++) tries.push(r.bottom + 5 + 18 * k, r.top - 19 - 18 * k);
        const ly = tries.find(free) ?? r.bottom + 5;
        placed.push({ x: lx, y: ly, w: m.lw });
        const tagAt = `translate(${lx}px, ${ly}px)`;
        if (tagAt !== m.tagAt) m.label.style.transform = m.tagAt = tagAt;
      }
      if (n !== shown) countEl.textContent = shown = n;
    }

    function onKey(e) {
      if (e.key === "Escape") setOn(false, true);
    }
    function setOn(value, returnFocus = false) {
      if (value === on) return;
      on = value;
      if (on && !tint) build();
      for (const t of toggles) t.setAttribute("aria-pressed", String(on));
      if (on) {
        tint.hidden = marks.hidden = hud.hidden = false;
        void tint.offsetWidth; // start the fade from the hidden state
        html.classList.add("scan-on");
        marks.classList.remove("sweeping");
        void marks.offsetWidth;
        marks.classList.add("sweeping");
        io = new IntersectionObserver(
          (entries) => {
            for (const en of entries) {
              if (en.isIntersecting) visible.add(en.target);
              else {
                visible.delete(en.target);
                const m = items.get(en.target);
                if (m) hide(m);
              }
            }
          },
          { rootMargin: "60px 0px" },
        );
        for (const el of $$(TARGETS)) if (!skip(el)) io.observe(el);
        addEventListener("keydown", onKey);
        shown = -1;
        raf = requestAnimationFrame(frame);
      } else {
        html.classList.remove("scan-on");
        io?.disconnect();
        cancelAnimationFrame(raf);
        raf = 0;
        visible.clear();
        for (const m of items.values()) m.box.remove(), m.label.remove();
        items.clear();
        marks.hidden = hud.hidden = true;
        removeEventListener("keydown", onKey);
        setTimeout(() => {
          if (!on) tint.hidden = true; // after the fade: a hidden layer costs nothing
        }, 400);
        if (returnFocus && hud.contains(document.activeElement)) lastToggle.focus();
        else if (returnFocus && document.activeElement === document.body) lastToggle.focus({ preventScroll: true });
      }
    }
    for (const t of toggles)
      t.addEventListener("click", () => {
        lastToggle = t;
        setOn(!on);
      });
    // the footer switch only shows on the narrowest phones; send focus back to whichever is visible
    addEventListener("resize", () => {
      if (!lastToggle.offsetParent) lastToggle = toggles.find((t) => t.offsetParent) || toggles[0];
    });
  }

  /* ---------------- Grapple Line ----------------
     "Back to top" fires a line up to the header; the line then reels in while the page
     glides up, as if the hook pulls you there. */
  function grapple() {
    const links = $$('footer a[href="#top"]');
    const HOOK =
      '<svg viewBox="0 0 22 14" fill="none" stroke="#f2c230" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M11 14V2M11 3Q3.5 3 2 10M11 3q7.5 0 9 7M11 3v6"/></svg>';
    for (const link of links)
      link.addEventListener("click", (e) => {
        if (reduced.matches || e.detail === 0 || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        const r = link.getBoundingClientRect();
        const header = document.querySelector(".header");
        const top = header ? Math.max(0, header.getBoundingClientRect().bottom - 3) : 0;
        const bottom = r.top - 3;
        if (bottom - top < 40) return;
        const x = clamp(e.clientX || r.left + r.width / 2, r.left + 4, r.right - 4);
        const el = document.createElement("div");
        el.className = "grapple";
        el.setAttribute("aria-hidden", "true");
        el.style.cssText = `left:${x - 1}px;top:${top}px;height:${bottom - top}px`;
        el.innerHTML = '<i class="line"></i>' + HOOK;
        document.body.append(el);
        const line = el.firstChild,
          hook = el.lastChild;
        const fire = line.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], {
          duration: 190,
          easing: "cubic-bezier(.2,.9,.25,1)",
          fill: "both",
        });
        hook.animate(
          [
            { transform: `translate(-50%, ${bottom - top}px) scale(.6)`, opacity: 0 },
            { transform: "translate(-50%, 0) scale(1.25)", opacity: 1, offset: 0.85 },
            { transform: "translate(-50%, 0) scale(1)", opacity: 1 },
          ],
          { duration: 230, easing: "cubic-bezier(.2,.9,.25,1)", fill: "both" },
        );
        fire.finished
          .then(() => {
            const reel = line.animate(
              [
                { transformOrigin: "50% 0", transform: "scaleY(1)" },
                { transformOrigin: "50% 0", transform: "scaleY(0)" },
              ],
              { duration: 950, easing: "cubic-bezier(.25,1,.5,1)", fill: "both" },
            );
            hook.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 1100, fill: "both" });
            return reel.finished;
          })
          .finally(() => el.remove());
      });
  }

  function init() {
    scanMode();
    batSwarm();
    grapple();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
