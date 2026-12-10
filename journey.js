/* Core journey: after the hero, the Compute Core detaches and travels with the reader.
   It rides a progress rail in the page gutter (or a corner dock on narrow screens),
   separates its layers with scroll speed, and docks into in-flow slots in the Stack
   and About sections. One rAF loop, transforms only, sleeps when nothing moves. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const BASE = 440; // chip box size in CSS px; always scaled down so it stays sharp

  function init() {
    const html = document.documentElement;
    const heroHw = $(".hero .hardware");
    const scene = $(".scene");
    const slots = $$(".core-slot").map((el) => ({
      el,
      pose: el.dataset.pose,
      w: 0,
      docked: false,
    }));
    const sections = [
      ["#top", "Intro"],
      ["#work", "Selected work"],
      ["#notes", "Engineering notes"],
      ["#stack", "Inside the stack"],
      ["#about", "About"],
      ["#hello", "Let’s build"],
    ]
      .map(([hash, label]) => ({ hash, label, el: $(hash) }))
      .filter((s) => s.el);

    /* ---------- DOM ---------- */
    const rail = document.createElement("div");
    rail.className = "cj-rail";
    rail.setAttribute("aria-hidden", "true");
    rail.innerHTML = '<i class="cj-track"></i><i class="cj-fill"></i>';
    const nodes = sections.map((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.tabIndex = -1;
      b.className = "cj-node";
      b.innerHTML = `<i></i><span>${String(i + 1).padStart(2, "0")} ${s.label}</span>`;
      b.addEventListener("click", () => go(s));
      rail.append(b);
      return b;
    });
    const plate = (n) =>
      `<img class="cj-plate cj-${n}" src="./assets/core-${n}-signal-540.webp" width="540" height="540" alt="" decoding="async" />`;
    const chip = document.createElement("div");
    chip.className = "cj-chip";
    chip.setAttribute("aria-hidden", "true");
    chip.innerHTML = `
      <svg class="cj-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" pathLength="1" /><circle class="cj-ring-fill" cx="50" cy="50" r="46" pathLength="1" /></svg>
      <i class="cj-halo"></i>
      <i class="cj-pulse"></i>
      <div class="cj-tilt"><div class="cj-hw">${plate("base")}${plate("wafer")}${plate("cap")}</div></div>`;
    const tag = document.createElement("div");
    tag.className = "cj-tag";
    tag.setAttribute("aria-hidden", "true");
    document.body.append(rail, chip, tag);
    const hw = $(".cj-hw", chip),
      pulse = $(".cj-pulse", chip);

    /* ---------- state ---------- */
    let enabled = false,
      raf = 0,
      last = 0,
      lastY = scrollY,
      vel = 0,
      geo = null,
      dirty = true,
      current = -1,
      tagTimer = 0,
      lastSeenY = -1;
    const sp = { x: 0, y: 0, vx: 0, vy: 0, init: false }; // rail spring
    const hover = { on: false, e: 0, tx: 0, ty: 0, x: 0, y: 0 };
    let focus = "";

    function measure() {
      const vw = innerWidth,
        vh = innerHeight;
      const margin = (vw - Math.min(1280, vw * 0.89)) / 2;
      const railMode = margin >= 66 && fine.matches;
      const total = Math.max(1, html.scrollHeight - vh);
      const marks = sections.map((s) =>
        s.hash === "#top"
          ? 0
          : clamp((s.el.getBoundingClientRect().top + scrollY - 80) / total),
      );
      geo = { vw, vh, margin, railMode, total, marks };
      html.classList.toggle("cj-rail-mode", railMode);
      rail.style.setProperty("--rail-x", vw - margin / 2 + "px");
      nodes.forEach((n, i) => n.style.setProperty("--at", marks[i]));
      dirty = false;
    }

    function go(s) {
      const top =
        s.hash === "#top"
          ? 0
          : s.el.getBoundingClientRect().top +
            scrollY -
            parseFloat(getComputedStyle(s.el).scrollMarginTop || 0);
      if (window.portfolioGlideTo) window.portfolioGlideTo(top);
      else scrollTo({ top, behavior: reduced.matches ? "auto" : "smooth" });
    }

    function heroVar(name, fallback) {
      if (!heroHw) return fallback;
      const a = heroHw.style.getPropertyValue(name);
      if (a !== "") return parseFloat(a);
      const b = scene?.style.getPropertyValue(name);
      if (b) return parseFloat(b);
      return fallback;
    }

    function frame(t) {
      raf = 0;
      if (!enabled || document.hidden) return;
      if (dirty || !geo) measure();
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
      last = t;
      const { vw, vh, margin, railMode, total, marks } = geo;
      const y = scrollY;
      const raw = (y - lastY) / dt;
      lastY = y;
      vel = mix(vel, raw, 1 - Math.exp(-dt * 9));
      if (Math.abs(vel) < 1) vel = 0;
      const progress = clamp(y / total);

      /* rail / corner target, spring-follow for a little weight and overshoot */
      const size0 = railMode ? clamp(margin * 0.72, 52, 150) : 58;
      const tx = railMode ? vw - margin / 2 : vw - 16 - size0 / 2;
      const ty = railMode
        ? vh * (0.16 + 0.68 * progress)
        : vh - 16 - size0 / 2 - (window.visualViewport ? 0 : 0);
      if (!sp.init) Object.assign(sp, { x: tx, y: ty, vx: 0, vy: 0, init: true });
      const k = 110,
        c = 15;
      sp.vx += (k * (tx - sp.x) - c * sp.vx) * dt;
      sp.vy += (k * (ty - sp.y) - c * sp.vy) * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;

      /* hero attachment: exact, so the swap is invisible */
      let wHero = 0,
        hr = null;
      if (heroHw && y < vh * 4) {
        hr = heroHw.getBoundingClientRect();
        if (hr.width > 0) wHero = smooth(0.06, 0.32, (hr.top + hr.height / 2) / vh);
        else hr = null;
      }

      /* Narrow / touch screens: no flight from the hero to the corner, which would cross the
         layer annotations. The hero chip stays in place and the corner chip fades in once the
         hero chip has scrolled away. */
      let cornerIn = 1;
      if (!railMode) {
        cornerIn = hr ? 1 - smooth(0, 0.25, (hr.top + hr.height) / vh) : 1;
        wHero = 0;
      }

      /* slots: weight by distance of the slot centre from the viewport centre */
      let sumW = 0;
      const rects = slots.map((s, i) => {
        const r = s.el.getBoundingClientRect();
        const cdist = Math.abs(r.top + r.height / 2 - vh * 0.5) / vh;
        s.w = r.width > 0 ? 1 - smooth(0.16, 0.42, cdist) : 0;
        // the last slot holds the chip at the end of the page, even when it can't reach centre
        if (i === slots.length - 1 && r.top > 0 && r.bottom < vh)
          s.w = Math.max(s.w, smooth(total - vh * 0.45, total - 4, y));
        sumW += s.w;
        return r;
      });
      const norm = sumW > 1 ? 1 / sumW : 1;
      slots.forEach((s) => (s.w *= norm * (1 - wHero)));
      const free = Math.max(0, 1 - wHero - slots.reduce((a, s) => a + s.w, 0));

      let x = sp.x * free,
        cy = sp.y * free,
        size = size0 * free;
      if (hr) {
        x += (hr.left + hr.width / 2) * wHero;
        cy += (hr.top + hr.height / 2) * wHero;
        size += (hr.width / 1.051) * wHero;
      }
      let poseExplode = 0,
        online = 0,
        stackDock = 0,
        topW = 0,
        topSlot = null;
      slots.forEach((s, i) => {
        const r = rects[i];
        x += (r.left + r.width / 2) * s.w;
        cy += (r.top + r.height / 2) * s.w;
        size += r.width * s.w;
        if (s.pose === "exploded") {
          poseExplode += s.w;
          stackDock = s.w;
        }
        if (s.pose === "online") online = s.w;
        s.el.style.setProperty("--dock", s.w.toFixed(3));
        if (s.w > topW) (topW = s.w), (topSlot = s);
        const was = s.docked;
        s.docked = s.w > 0.9 ? true : s.w < 0.6 ? false : was;
        if (s.docked && !was) dockPulse(s.pose === "online" ? 1.6 : 1);
      });

      /* layer separation: speed + pose + hover; blended from the hero's own state */
      hover.e = mix(hover.e, hover.on ? 1 : 0, 1 - Math.exp(-dt * 10));
      hover.x = mix(hover.x, hover.on ? hover.tx : 0, 1 - Math.exp(-dt * 10));
      hover.y = mix(hover.y, hover.on ? hover.ty : 0, 1 - Math.exp(-dt * 10));
      const speed = clamp(Math.abs(vel) / 2400);
      const breathe = stackDock * 0.06 * Math.sin(t / 900);
      const e = clamp(
        Math.max(speed * (1 - 0.6 * (1 - free)), poseExplode * 0.92 + breathe, hover.e * 0.55),
        0,
        1.05,
      );
      const own = 1 - wHero;
      const dir = clamp(vel / 2400, -1, 1);
      const vars = {
        "--cap-y": mix(heroVar("--cap-y", -2), -2 - 17 * e, own) + "%",
        "--base-y": mix(heroVar("--base-y", 2), 2 + 14 * e, own) + "%",
        "--wafer-y": mix(heroVar("--wafer-y", 0), -1.2 * e, own) + "%",
        "--cap-x": dir * -3 * own * free + "%",
        "--base-x": dir * 3 * own * free + "%",
        "--cap-a": -2 * e * own + "deg",
        "--lean": (clamp(vel * 0.006, -14, 14) * own * free + hover.y * -14).toFixed(2) + "deg",
        "--yaw": (hover.x * 16).toFixed(2) + "deg",
        "--halo": (0.25 + 0.5 * speed + 0.55 * online + 0.3 * hover.e).toFixed(3),
        "--glow": (1 + 0.35 * speed + 0.25 * online).toFixed(3),
        "--ring": (1 - progress).toFixed(4),
        "--ring-on": railMode ? 0 : free.toFixed(3),
      };
      for (const key in vars) chip.style.setProperty(key, vars[key]);

      const live = railMode ? wHero < 0.995 : cornerIn > 0.01;
      const opacity = railMode ? mix(heroVar("--presence", 1), 1, own) : cornerIn;
      chip.classList.toggle("cj-live", live);
      html.classList.toggle("cj-handoff", live && railMode);
      chip.style.opacity = live ? opacity.toFixed(3) : 0;
      const s = Math.max(1, size);
      /* Fully docked: switch to page coordinates so the compositor scrolls it with the slot */
      const abs = topW > 0.985 && topSlot && !hover.on;
      chip.classList.toggle("cj-abs", !!abs);
      const ox = abs ? scrollX : 0,
        oy = abs ? y : 0;
      chip.style.transform = `translate3d(${(x - s / 2 + ox).toFixed(2)}px,${(cy - s / 2 + oy).toFixed(2)}px,0) scale(${(s / BASE).toFixed(4)})`;
      chip.dataset.mode = free > 0.5 ? (railMode ? "rail" : "corner") : topSlot?.pose || "hero";
      chip.dataset.focus = focus;

      /* rail */
      rail.style.setProperty("--p", progress.toFixed(4));
      rail.style.opacity = railMode ? (free * (1 - wHero)).toFixed(3) : 0;
      let idx = 0;
      marks.forEach((m, i) => {
        if (progress + 0.002 >= m) idx = i;
      });
      if (y >= total - 2) idx = marks.length - 1;
      nodes.forEach((n, i) => n.toggleAttribute("data-lit", progress + 0.002 >= marks[i] || i <= idx));
      if (idx !== current) {
        const first = current === -1;
        current = idx;
        nodes.forEach((n, i) => n.toggleAttribute("data-current", i === idx));
        if (!first && free > 0.6 && live) showTag(sections[idx].label, idx);
      }
      tag.style.transform = `translate3d(${(x - s / 2 - 14).toFixed(1)}px,${cy.toFixed(1)}px,0) translate(-100%,-50%)`;
      tag.classList.toggle("cj-tag-hover", hover.on && free > 0.5);
      if (hover.on && free > 0.5) tag.textContent = nextLabel();

      /* keep running while anything is still moving */
      const moving =
        Math.abs(vel) > 0 ||
        Math.abs(sp.vx) + Math.abs(sp.vy) > 0.5 ||
        Math.abs(tx - sp.x) + Math.abs(ty - sp.y) > 0.5 ||
        Math.abs(hover.e - (hover.on ? 1 : 0)) > 0.01 ||
        stackDock > 0.05 ||
        y !== lastSeenY;
      lastSeenY = y;
      if (moving) wake();
      else last = 0;
    }

    function nextLabel() {
      const n = sections[current + 1];
      return n ? `Next · ${n.label}` : "Back to top ↑";
    }
    function showTag(text, idx) {
      tag.textContent = `${String(idx + 1).padStart(2, "0")} · ${text}`;
      tag.classList.add("cj-tag-show");
      clearTimeout(tagTimer);
      tagTimer = setTimeout(() => tag.classList.remove("cj-tag-show"), 1500);
    }
    function dockPulse(strength) {
      pulse.animate(
        [
          { opacity: 0.9, transform: "scale(.55)" },
          { opacity: 0, transform: `scale(${1.15 + 0.25 * strength})` },
        ],
        { duration: 900 + 300 * strength, easing: "cubic-bezier(.2,.7,.2,1)" },
      );
    }
    function wake() {
      if (!raf && enabled && !document.hidden) raf = requestAnimationFrame(frame);
    }

    /* ---------- interaction ---------- */
    chip.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return;
      hover.on = true;
      wake();
    });
    chip.addEventListener("pointerleave", () => {
      hover.on = false;
      wake();
    });
    chip.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const r = chip.getBoundingClientRect();
      hover.tx = clamp((e.clientX - r.left) / r.width, 0, 1) - 0.5;
      hover.ty = clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5;
      wake();
    });
    const layers = ["cap", "wafer", "base"];
    chip.addEventListener("click", () => {
      const mode = chip.dataset.mode;
      if (mode === "exploded") {
        focus = layers[(layers.indexOf(focus) + 1) % layers.length] || "cap";
        syncFocus();
        dockPulse(0.6);
      } else if (mode === "online") {
        dockPulse(2);
      } else {
        const n = sections[current + 1];
        if (n) go(n);
        else go(sections[0]);
      }
      wake();
    });
    function syncFocus() {
      chip.dataset.focus = focus;
      $$(".core-slot li").forEach((li) => li.toggleAttribute("data-on", li.dataset.layer === focus));
      $$(".stack-grid > a[data-layer]").forEach((a) =>
        a.toggleAttribute("data-linked", a.dataset.layer === focus),
      );
    }
    for (const a of $$(".stack-grid > a[data-layer]")) {
      const on = () => {
        focus = a.dataset.layer;
        syncFocus();
        wake();
      };
      const off = () => {
        focus = "";
        syncFocus();
        wake();
      };
      a.addEventListener("pointerenter", on);
      a.addEventListener("focus", on);
      a.addEventListener("pointerleave", off);
      a.addEventListener("blur", off);
    }

    /* ---------- reveals and card light ---------- */
    const revealTargets = [
      ...$$(".entry, .source-reader, .section-head .textlink, .core-slot, .stack-bus").map((el) => [el, "jr"]),
      ...$$(".stack-grid > a").map((el, i) => [el, "jr", i * 0.09]),
    ];
    let io;
    const watched = new Map();
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) =>
          entries.forEach((en) => {
            if (en.isIntersecting) {
              (watched.get(en.target) || []).forEach((el) => el.classList.add("j-in"));
              io.unobserve(en.target);
            }
          }),
        { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
      );
      for (const [el, cls, d] of revealTargets) {
        el.classList.add(cls);
        if (d) el.style.setProperty("--d", d + "s");
        // clipped headings have no visible area, so watch their parent instead
        const probe = cls === "jr-h" ? el.parentElement : el;
        if (!watched.has(probe)) watched.set(probe, []);
        watched.get(probe).push(el);
        io.observe(probe);
      }
    }
    for (const card of $$(".project, .stack-grid > a")) {
      card.addEventListener("pointermove", (e) => {
        if (!fine.matches || reduced.matches) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width,
          py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--sx", px * 100 + "%");
        card.style.setProperty("--sy", py * 100 + "%");
        if (card.classList.contains("project")) {
          card.style.setProperty("--ry", ((px - 0.5) * 3.2).toFixed(2) + "deg");
          card.style.setProperty("--rx", ((0.5 - py) * 2.6).toFixed(2) + "deg");
        }
      });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--rx", "0deg");
      });
    }

    /* ---------- lifecycle ---------- */
    function setEnabled(on) {
      enabled = on;
      html.classList.toggle("cj-on", on);
      if (!on) {
        cancelAnimationFrame(raf);
        raf = 0;
        html.classList.remove("cj-handoff");
        chip.classList.remove("cj-live");
        // without motion, everything is shown in its final place
        revealTargets.forEach(([el]) => el.classList.add("j-in"));
      } else {
        dirty = true;
        sp.init = false;
        wake();
      }
    }
    const onScroll = () => wake();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", () => {
      dirty = true;
      wake();
    });
    if ("ResizeObserver" in window) new ResizeObserver(() => ((dirty = true), wake())).observe(document.body);
    document.fonts?.addEventListener?.("loadingdone", () => ((dirty = true), wake()));
    document.addEventListener("visibilitychange", () => {
      last = 0;
      wake();
    });
    reduced.addEventListener("change", () => setEnabled(!reduced.matches));
    fine.addEventListener("change", () => ((dirty = true), wake()));
    setEnabled(!reduced.matches);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
