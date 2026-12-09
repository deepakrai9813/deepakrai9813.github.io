/* Flair: kinetic type and finishing touches.
   - hero headline arrives letter by letter, then the italic line glints now and then
   - section headings rise word by word; the outro fills in word by word as you scroll
   - mono labels decode from random glyphs when they come into view
   - a velocity-aware technology ticker, a soft cursor light and magnetic links
   Everything is skipped when the visitor prefers reduced motion. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  function textNodes(root) {
    const out = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) out.push(walk.currentNode);
    return out;
  }

  /* letters: keeps <br>, <em>, etc.; screen readers get one clean copy */
  function splitChars(el) {
    const label = el.textContent.replace(/\s+/g, " ").trim();
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    visual.className = "ch-wrap";
    while (el.firstChild) visual.append(el.firstChild);
    let i = 0;
    for (const node of textNodes(visual)) {
      const frag = document.createDocumentFragment();
      for (const word of node.data.split(/(\s+)/)) {
        if (!word) continue;
        if (/^\s+$/.test(word)) {
          frag.append(" ");
          continue;
        }
        const w = document.createElement("span");
        w.className = "ch-word";
        for (const c of word) {
          const s = document.createElement("span");
          s.className = "ch";
          s.textContent = c;
          s.style.setProperty("--i", i++);
          w.append(s);
        }
        frag.append(w);
      }
      node.replaceWith(frag);
    }
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = label;
    el.append(sr, visual);
  }

  /* words: wrapped in a clipping box so each can rise into view */
  function splitWords(el) {
    let i = 0;
    for (const node of textNodes(el)) {
      const frag = document.createDocumentFragment();
      for (const part of node.data.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          frag.append(" ");
          continue;
        }
        const w = document.createElement("span");
        w.className = "w";
        const wi = document.createElement("span");
        wi.className = "wi";
        wi.textContent = part;
        wi.style.setProperty("--i", i++);
        w.append(wi);
        frag.append(w);
      }
      node.replaceWith(frag);
    }
    el.style.setProperty("--n", i);
    return $$(".wi", el);
  }

  /* decode effect for mono labels */
  const GLYPHS = "<>/\\[]{}=+*#01%$_-";
  function scramble(el) {
    if (el.dataset.decoded) return;
    el.dataset.decoded = "1";
    const nodes = textNodes(el).filter((n) => n.data.trim());
    const originals = nodes.map((n) => n.data);
    const total = originals.join("").length;
    const dur = Math.min(900, 380 + total * 18);
    const start = performance.now();
    function step(now) {
      const t = clamp((now - start) / dur);
      let offset = 0;
      nodes.forEach((n, k) => {
        const src = originals[k];
        let out = "";
        for (let j = 0; j < src.length; j++) {
          const c = src[j];
          const at = (offset + j) / Math.max(1, total);
          out += c === " " || t >= at * 0.75 + 0.25 ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        offset += src.length;
        n.data = out;
      });
      if (t < 1) requestAnimationFrame(step);
      else nodes.forEach((n, k) => (n.data = originals[k]));
    }
    requestAnimationFrame(step);
  }

  function init() {
    const html = document.documentElement;
    if (reduced.matches) {
      html.classList.add("fx-still");
      return;
    }
    html.classList.add("fx");

    /* hero headline */
    const h1 = $(".hero h1");
    if (h1) splitChars(h1);
    const intro = $(".hero .intro");
    if (intro) {
      intro.classList.add("jw", "jw-soft");
      splitWords(intro);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => html.classList.add("fx-ready")));

    /* headings rise word by word */
    const headings = $$(".section-head h2, .notebook-title h2, .about h2");
    for (const h of headings) {
      h.classList.add("jw");
      splitWords(h);
    }
    const work = $(".work-heading");
    if (work) work.classList.add("jw-own");

    /* outro fills in with scroll */
    const fill = $(".fill-text");
    const fillWords = fill ? splitWords(fill) : [];

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const el = e.target;
          if (el.classList.contains("jw")) el.classList.add("in");
          if (el.matches(".scr")) scramble(el);
          io.unobserve(el);
        }),
      { threshold: 0.2, rootMargin: "0px 0px -6% 0px" },
    );
    headings.forEach((h) => io.observe(h));
    for (const el of $$(
      ".section .eyebrow, .notebook .eyebrow, .outro .eyebrow, .category, .entry-meta, .slot-caption, .hero .identity",
    )) {
      el.classList.add("scr");
      io.observe(el);
    }

    /* ticker */
    const ticker = $(".ticker");
    const rows = ticker
      ? $$(".ticker-row", ticker).map((row) => {
          const p = $("p", row);
          for (let k = 0; k < 3; k++) {
            const c = p.cloneNode(true);
            c.setAttribute("aria-hidden", "true");
            row.append(c);
          }
          return { row, p, dir: Number(row.dataset.dir) || 1, x: 0, w: 0 };
        })
      : [];
    let tickerOn = false;
    if (ticker)
      new IntersectionObserver((e) => {
        tickerOn = e[0].isIntersecting;
        if (tickerOn) wake();
      }).observe(ticker);

    /* cursor light */
    const light = document.createElement("div");
    light.className = "fx-light";
    light.setAttribute("aria-hidden", "true");
    document.body.append(light);
    const cur = { x: innerWidth / 2, y: innerHeight / 3, tx: innerWidth / 2, ty: innerHeight / 3, on: false };
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse" || !fine.matches) return;
        cur.tx = e.clientX;
        cur.ty = e.clientY;
        if (!cur.on) {
          cur.on = true;
          light.classList.add("on");
        }
        wake();
      },
      { passive: true },
    );
    document.addEventListener("pointerleave", () => {
      cur.on = false;
      light.classList.remove("on");
    });

    /* magnetic links */
    for (const el of $$(".header nav a, .profile, .textlink, footer a, .note-shortcut, .code-ref")) {
      el.classList.add("mag");
      el.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2),
          dy = e.clientY - (r.top + r.height / 2);
        el.style.translate = `${clamp(dx * 0.22, -6, 6).toFixed(1)}px ${clamp(dy * 0.3, -5, 5).toFixed(1)}px`;
      });
      el.addEventListener("pointerleave", () => (el.style.translate = ""));
    }

    /* one loop for ticker, light and fill text */
    let raf = 0,
      last = 0,
      lastY = scrollY,
      vel = 0;
    function wake() {
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function frame(t) {
      raf = 0;
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
      last = t;
      const y = scrollY;
      vel += ((y - lastY) / dt - vel) * (1 - Math.exp(-dt * 8));
      lastY = y;
      let busy = false;

      if (tickerOn && rows.length) {
        const sign = vel < -5 ? -1 : 1;
        const skew = clamp(vel * 0.004, -7, 7);
        for (const r of rows) {
          if (!r.w) r.w = r.p.offsetWidth;
          const speed = (40 + Math.abs(vel) * 0.35) * sign * r.dir;
          r.x = (((r.x - speed * dt) % r.w) - r.w) % r.w;
          r.row.style.transform = `translate3d(${r.x.toFixed(1)}px,0,0) skewX(${(-skew * r.dir).toFixed(2)}deg)`;
        }
        busy = true;
      }

      if (cur.on) {
        cur.x += (cur.tx - cur.x) * (1 - Math.exp(-dt * 7));
        cur.y += (cur.ty - cur.y) * (1 - Math.exp(-dt * 7));
        light.style.transform = `translate3d(${cur.x.toFixed(1)}px,${cur.y.toFixed(1)}px,0)`;
        if (Math.abs(cur.tx - cur.x) + Math.abs(cur.ty - cur.y) > 0.5) busy = true;
      }

      if (fill) {
        const r = fill.getBoundingClientRect();
        if (r.top < innerHeight && r.bottom > 0) {
          const atEnd = y >= document.documentElement.scrollHeight - innerHeight - 4;
          const p = atEnd ? 1 : clamp((innerHeight * 0.92 - r.top) / (r.height + innerHeight * 0.3));
          const n = fillWords.length;
          fillWords.forEach((w, i) => {
            const o = clamp(p * (n + 2) - i);
            w.style.opacity = (0.16 + 0.84 * o).toFixed(3);
          });
        }
      }
      if (Math.abs(vel) > 2) busy = true;
      if (busy) wake();
      else last = 0;
    }
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", () => {
      rows.forEach((r) => (r.w = 0));
      wake();
    });
    document.fonts?.ready.then(() => {
      rows.forEach((r) => (r.w = 0));
      wake();
    });
    wake();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
