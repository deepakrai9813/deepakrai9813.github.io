{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const PLAIN = root.classList.contains("plain");
  const G = window.gsap, ST = window.ScrollTrigger;
  const MOTION = root.classList.contains("motion") && !!G && !!ST;
  const GH = "https://github.com/deepakrai9813";
  const GL = "<>/{}[]=+*#%&$01;:_|~^".split("");
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const rand = (a, b) => Math.round(a + Math.random() * (b - a));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let lenis = null;

  /* ================= glyph + text helpers ================= */
  // wrap text into words and characters; screen readers get one clean copy
  function splitChars(el) {
    const text = el.textContent.trim();
    el.textContent = "";
    const sr = document.createElement("span"); sr.className = "sr"; sr.textContent = text;
    const vis = document.createElement("span"); vis.setAttribute("aria-hidden", "true");
    text.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) { vis.append(" "); return; }
      const w = document.createElement("span"); w.className = "w";
      for (const ch of part) { const c = document.createElement("span"); c.className = "c"; c.textContent = ch; c.dataset.ch = ch; w.append(c); }
      vis.append(w);
    });
    el.append(sr, vis);
    return $$(".c", vis);
  }
  // decode characters from random glyphs, left to right, without moving the layout
  function scramble(chars, { dur = 900, delay = 0, spread = 0.65 } = {}) {
    return new Promise(done => {
      if (!chars.length) return done();
      chars.forEach(c => { c.style.width = c.getBoundingClientRect().width + "px"; });
      const n = chars.length;
      const ends = chars.map((c, i) => (i / Math.max(1, n - 1)) * dur * spread + dur * (1 - spread) * (0.35 + 0.65 * Math.random()));
      const t0 = performance.now() + delay;
      let last = 0;
      const frame = now => {
        const t = now - t0;
        if (t < 0) return requestAnimationFrame(frame);
        const swap = now - last > 50; if (swap) last = now;
        let pending = false;
        chars.forEach((c, i) => {
          if (t >= ends[i]) { if (c.classList.contains("g")) { c.textContent = c.dataset.ch; c.classList.remove("g"); } }
          else { pending = true; if (swap) { c.textContent = GL[(Math.random() * GL.length) | 0]; c.classList.add("g"); } }
        });
        if (pending) requestAnimationFrame(frame);
        else { chars.forEach(c => { c.style.width = ""; c.textContent = c.dataset.ch; }); done(); }
      };
      requestAnimationFrame(frame);
    });
  }
  // same idea for monospace strings, where every glyph is the same width
  function scrambleText(el, final, dur = 500) {
    return new Promise(done => {
      const t0 = performance.now();
      const f = now => {
        const p = Math.min(1, (now - t0) / dur), k = Math.floor(p * final.length);
        let s = final.slice(0, k);
        for (let i = k; i < final.length; i++) s += final[i] === " " ? " " : GL[(Math.random() * GL.length) | 0];
        el.textContent = s;
        if (p < 1) requestAnimationFrame(f); else { el.textContent = final; done(); }
      };
      requestAnimationFrame(f);
    });
  }
  // wrap every word in a mask so it can rise into place
  function splitWords(el) {
    const out = [];
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(" "); return; }
            const m = document.createElement("span"); m.className = "wm";
            const i = document.createElement("span"); i.className = "wi"; i.textContent = part;
            m.append(i); frag.append(m); out.push(i);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return out;
  }

  /* ================= the request console ================= */
  const routes = {
    "GET /deepak": [200, "OK", { name: "Deepak Rai", role: "Full-stack developer", builds: ["interfaces", "APIs", "databases", "deployments"], cares_about: "software that holds up", github: "github.com/deepakrai9813" }],
    "GET /stack": [200, "OK", { interface: ["React", "TypeScript", "Next.js", "Vite", "Tailwind"], api: ["Node.js", "Express", "Go", "WebSockets"], data: ["Prisma", "NextAuth"], ai: ["Groq API", "Llama 3.3", "pdf.js", "streaming"], ops: ["Docker", "GitHub Actions", "Toxiproxy", "Vitest"] }],
    "GET /projects": [200, "OK", { count: 4, projects: [{ name: "BIAN AI", kind: "applied AI" }, { name: "Project Sentinel", kind: "backend systems" }, { name: "BookHaven", kind: "full-stack commerce" }, { name: "LeadFinder AI", kind: "AI product" }], next: "#work" }],
    "POST /hello": [201, "Created", { message: "Thanks for saying hi.", reach_me: "github.com/deepakrai9813", next: "#contact" }],
    "DELETE /bugs": [202, "Accepted", { status: "queued", note: "Some bugs are features in disguise. The rest get a test first.", eta: "before the next deploy" }],
    "BREW /coffee": [418, "I'm a teapot", { error: "This server only brews APIs.", hint: "try GET /deepak" }]
  };
  const notFound = (m, p) => [404, "Not Found", { error: `No route for ${m} ${p}`, try: ["GET /deepak", "GET /stack", "GET /projects", "POST /hello"] }];

  const form = $("#req-form"), mSel = $("#req-method"), pIn = $("#req-path");
  const statusEl = $("#resp-status"), timeEl = $("#resp-time"), body = $("#resp-body"), resp = $(".resp");
  const stations = $$(".stn"), packet = $("#packet"), wire = $(".wire"), wireLit = $("#wire-lit"), pipe = $("#pipe");
  let busy = false;

  const tok = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\b\d+(?:\.\d+)?\b)|([{}\[\],])/g;
  const paint = line => {
    let out = "", last = 0;
    line.replace(tok, (m, str, colon, num, punct, at) => {
      out += esc(line.slice(last, at));
      if (str) out += colon ? `<span class="k">${esc(str)}</span><span class="p">${colon}</span>` : `<span class="s">${esc(str)}</span>`;
      else if (num) out += `<span class="n">${num}</span>`;
      else out += `<span class="p">${punct}</span>`;
      last = at + m.length;
      return m;
    });
    return out + esc(line.slice(last));
  };
  // JSON.stringify, but short arrays of strings stay on one line
  const pretty = d => JSON.stringify(d, null, 2).replace(/\[\n\s*("[^"\n]*"(?:,\n\s*"[^"\n]*")*)\n\s*\]/g, (m, inner) => {
    const one = "[" + inner.split(/,\n\s*/).join(", ") + "]";
    return one.length <= 44 ? one : m;
  });
  let lastJson = pretty(routes["GET /deepak"][2]);
  body.innerHTML = lastJson.split("\n").map(paint).join("\n");

  const placeWire = () => {
    const r = $("svg", stations[0]).getBoundingClientRect(), p = pipe.getBoundingClientRect();
    if (!p.width) return;
    pipe.style.setProperty("--wy", (r.top - p.top + r.height / 2 - 1) + "px");
    const a = stations[0].offsetLeft + stations[0].offsetWidth / 2, b = stations[3].offsetLeft + stations[3].offsetWidth / 2;
    wire.style.left = a + "px"; wire.style.right = (pipe.clientWidth - b) + "px";
  };
  const wireObs = new ResizeObserver(placeWire); wireObs.observe(pipe);

  async function send(method, path) {
    if (busy) return;
    busy = true;
    path = "/" + path.trim().replace(/^\/+/, "").replace(/\/+$/, "");
    const [code, text, data] = routes[`${method} ${path}`] || notFound(method, path);
    const deep = code < 400; // errors stop at the API
    const ms = [rand(2, 6), rand(8, 28), deep ? rand(4, 15) : 0, deep ? rand(1, 5) : 0];
    const total = ms.reduce((a, b) => a + b, 0) + rand(30, 90);
    const stops = deep ? 4 : 2;

    stations.forEach(s => { s.classList.remove("hit", "done"); $("[data-ms]", s).textContent = "· ms"; });
    statusEl.className = "status"; statusEl.textContent = "pending…"; timeEl.textContent = "";
    body.innerHTML = ""; body.classList.add("typing"); resp.classList.remove("flash");

    if (MOTION) {
      placeWire();
      const W = wire.clientWidth;
      packet.classList.remove("back");
      G.set(packet, { x: 0, opacity: 1 }); G.set(wireLit, { scaleX: 0, opacity: 1 });
      pipe.style.setProperty("--pglow", 1);
      for (let i = 0; i < stops; i++) {
        if (i) await Promise.all([G.to(packet, { x: (W * i) / 3, duration: 0.34, ease: "power2.inOut" }), G.to(wireLit, { scaleX: i / 3, duration: 0.34, ease: "power2.inOut" })]);
        const s = stations[i];
        pipe.style.setProperty("--px", ((s.offsetLeft + s.offsetWidth / 2) / pipe.clientWidth * 100) + "%");
        s.classList.add("hit");
        scrambleText($("[data-ms]", s), ms[i] + " ms", 260);
        await wait(170);
        s.classList.replace("hit", "done");
      }
      packet.classList.add("back");
      G.to(wireLit, { opacity: 0, duration: 0.5 });
      await G.to(packet, { x: 0, duration: 0.55, ease: "power3.inOut" });
      G.to(packet, { opacity: 0, duration: 0.25 });
      pipe.style.setProperty("--pglow", 0);
    } else {
      for (let i = 0; i < stops; i++) { stations[i].classList.add("done"); $("[data-ms]", stations[i]).textContent = ms[i] + " ms"; }
    }

    statusEl.classList.toggle("warn", code === 202);
    statusEl.classList.toggle("err", code >= 400);
    const st = `${code} ${text}`;
    if (MOTION) scrambleText(statusEl, st, 380); else statusEl.textContent = st;
    timeEl.textContent = `${total} ms`;
    resp.classList.add("flash"); setTimeout(() => resp.classList.remove("flash"), 700);
    lastJson = pretty(data);
    const lines = lastJson.split("\n");
    for (let i = 0; i < lines.length; i++) {
      body.insertAdjacentHTML("beforeend", (i ? "\n" : "") + paint(lines[i]));
      if (MOTION) await wait(26);
    }
    body.classList.remove("typing");
    busy = false;
  }
  function run(req) { const [m, p] = req.split(" "); mSel.value = m; pIn.value = p; send(m, p); }
  form.addEventListener("submit", e => { e.preventDefault(); send(mSel.value, pIn.value || "/"); });
  $$("[data-req]").forEach(b => b.addEventListener("click", () => run(b.dataset.req)));
  pIn.addEventListener("input", () => {
    const m = pIn.value.match(/^\s*(GET|POST|DELETE|BREW)\s+(.*)$/i);
    if (m) { mSel.value = m[1].toUpperCase(); pIn.value = m[2]; }
  });
  $("#resp-copy").addEventListener("click", async e => {
    try { await navigator.clipboard.writeText(lastJson); e.target.textContent = "Copied"; }
    catch { e.target.textContent = "Select and copy"; }
    setTimeout(() => (e.target.textContent = "Copy"), 1600);
  });

  /* ================= the little live screens in each card ================= */
  function streamLoop(span, beforeEach) {
    const txt = span.dataset.text; let alive = false, gen = 0;
    const play = async g => {
      while (alive && g === gen) {
        beforeEach && beforeEach(true);
        span.textContent = ""; span.classList.add("typing");
        await wait(500);
        for (let i = 1; i <= txt.length && alive && g === gen; i++) { span.textContent = txt.slice(0, i); await wait(i % 7 ? 22 : 60); }
        span.classList.remove("typing");
        await wait(2600);
        beforeEach && beforeEach(false);
      }
    };
    return { start() { if (alive) return; alive = true; play(++gen); }, stop() { alive = false; gen++; }, still() { span.textContent = txt; beforeEach && beforeEach(true); } };
  }
  const vizzes = [];
  // BIAN AI: the answer streams in
  { const v = $(".v-bian"); const s = streamLoop($(".stream", v)); vizzes.push([v, s]); }
  // LeadFinder: the listing with a website is filtered out, then the message drafts itself
  { const v = $(".v-lead"), drop = $(".drop", v); const s = streamLoop($(".stream", v), on => drop.classList.toggle("out", on)); vizzes.push([v, s]); }
  // BookHaven: each line is priced and stock-checked on the server
  {
    const v = $(".v-book"), ems = $$("em", v), ok = $(".rcpt-ok", v); let alive = false, gen = 0;
    const loop = async g => { while (alive && g === gen) { ems.forEach(e => e.classList.remove("ok")); ok.classList.remove("on"); await wait(600); for (const e of ems) { if (!alive || g !== gen) return; e.classList.add("ok"); await wait(260); } ok.classList.add("on"); await wait(2400); } };
    vizzes.push([v, { start() { if (alive) return; alive = true; loop(++gen); }, stop() { alive = false; gen++; }, still() { ems.forEach(e => e.classList.add("ok")); ok.classList.add("on"); } }]);
  }
  // Sentinel: latency wanders; above 200 ms the breaker opens and traffic moves to the backup
  {
    const v = $(".v-sent"), spark = $("#sv-spark"), pill = $("#sv-pill"), latEl = $("#sv-lat");
    const N = 28, hist = Array.from({ length: N }, () => rand(12, 40));
    spark.innerHTML = hist.map(() => "<i></i>").join("");
    const bars = $$("i", spark);
    const draw = () => hist.forEach((l, i) => { bars[i].style.height = clamp(l / 350 * 100, 3, 100) + "%"; bars[i].classList.toggle("hot", l > 200); });
    draw();
    let timer = null, tick = 0, spike = 0, state = "closed";
    const setState = s => { state = s; v.classList.toggle("open", s === "open"); v.classList.toggle("half", s === "half"); pill.textContent = s === "open" ? "Circuit open · backup" : s === "half" ? "Circuit half-open" : "Circuit closed"; };
    const step = () => {
      tick++;
      let l;
      if (spike > 0) { l = rand(240, 520); spike--; } else { l = clamp(hist[N - 1] + rand(-8, 8), 10, 48); if (tick % 14 === 0) spike = 3; }
      hist.shift(); hist.push(l); draw(); latEl.textContent = l;
      if (l > 200) setState("open"); else if (state === "open") setState("half"); else if (state === "half") setState("closed");
    };
    vizzes.push([v, { start() { if (!timer) timer = setInterval(step, 420); }, stop() { clearInterval(timer); timer = null; }, still() {} }]);
  }
  if (!PLAIN) {
    if (MOTION) {
      const vizObs = new IntersectionObserver(es => es.forEach(en => { const s = vizzes.find(z => z[0] === en.target)[1]; en.isIntersecting ? s.start() : s.stop(); }), { threshold: 0.25 });
      vizzes.forEach(([v]) => vizObs.observe(v));
    } else vizzes.forEach(([, s]) => s.still());
  }

  /* ================= style switch: Professional | Decorated ================= */
  // The two looks are two builds of one page. Switching drops a curtain (a clean sheet toward Professional,
  // clouds and a gust of leaves toward Decorated), reloads behind it, and lifts the curtain on the other side.
  const STYLE = PLAIN ? "pro" : "deco";
  const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const VEIL_IN = root.classList.contains("veil-on");
  const hooks = { gust: null, burst: null, ready: null };
  let veilOpen = () => {}; const veilOpening = new Promise(r => (veilOpen = r));
  if (!VEIL_IN) veilOpen();
  const sw = $(".style-switch"), swBtns = $$(".ss-btn", sw), thumb = $(".ss-thumb", sw), nudge = $(".ss-nudge", sw);
  const pressedBtn = () => swBtns.find(b => b.getAttribute("aria-pressed") === "true");
  const placeThumb = (b, instant) => {
    if (instant) thumb.style.transition = "none";
    thumb.style.width = b.offsetWidth + "px"; thumb.style.transform = `translateX(${b.offsetLeft}px)`;
    if (instant) { thumb.offsetWidth; thumb.style.transition = ""; }
  };
  swBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.style === STYLE)));
  placeThumb(pressedBtn(), true);
  document.fonts && document.fonts.ready.then(() => placeThumb(pressedBtn(), true));
  addEventListener("resize", () => placeThumb(pressedBtn(), true));
  const EASE_IO = "cubic-bezier(.76,0,.24,1)", EASE_OUT = "cubic-bezier(.16,1,.3,1)";
  const anim = (el, kf, o) => el.animate(kf, Object.assign({ fill: "both" }, o));
  const vLabel = $(".veil-label"), vSheet = $(".veil-sheet"), vSky = $(".veil-sky"), vPuffs = $$(".veil-clouds i");
  const puffDir = p => p.dataset.d.split(",").map(Number);

  // a gust of painted leaves, drawn as small SVGs, for the Professional page (which has no leaf engine)
  const LEAF_COLS = [["#3f7a2e", "#7aa646"], ["#6c8a32", "#b3b456"], ["#b48a26", "#dcc25a"], ["#9c3020", "#d07a38"], ["#94301f", "#c4683a"], ["#7a5222", "#b38a44"]];   // the same muted, weathered colours as the leaf engine
  const LEAF_D = [
    "M0-22C11-14 12 5 0 22-12 5-11-14 0-22Z",
    "M0-21 3.6-10 13-14.5 9.6-3.6 20-1 9.2 4.6 12.6 15 2.4 10 0 22-2.4 10-12.6 15-9.2 4.6-20-1-9.6-3.6-13-14.5-3.6-10Z",
    "M0-24C6-18 9-6 6 6 4 14 1 19 0 23-1 19-4 14-6 6-9-6-6-18 0-24Z"
  ];
  let gustBox = null, leafN = 0;
  const leafSvg = size => {
    const [c0, c1] = LEAF_COLS[(Math.random() * LEAF_COLS.length) | 0], d = LEAF_D[(Math.random() * LEAF_D.length) | 0], id = "lg" + leafN++;
    const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    el.setAttribute("viewBox", "-26 -26 52 52"); el.setAttribute("width", size); el.setAttribute("height", size);
    el.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs>` +
      `<path d="${d}" fill="rgb(20 30 60 / .16)" transform="translate(3 5)"/><path d="${d}" fill="url(#${id})"/>` +
      `<path d="M0 21V-18" stroke="rgb(255 246 214 / .38)" stroke-width="1" stroke-linecap="round" fill="none"/>` +
      `<path d="M0 21Q.6 24.5 2 27" stroke="rgb(110 82 44 / .8)" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
    gustBox.append(el); return el;
  };
  function leafGust(n, mode, from) {
    if (STILL) return;
    if (!gustBox) { gustBox = document.createElement("div"); gustBox.className = "gust"; gustBox.setAttribute("aria-hidden", "true"); document.body.append(gustBox); }
    const W = innerWidth, H = innerHeight, rr = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < n; i++) {
      const s = mode === "drop" ? rr(14, 22) : rr(20, 40), el = leafSvg(s), kf = [];
      let dur, delay;
      if (mode === "drop") {
        const x0 = from.left + from.width * rr(0.3, 0.9) - s / 2, y0 = from.top + from.height * 0.5 - s / 2, fall = rr(110, 220), sway = rr(18, 36), r0 = rr(-40, 40), spin = rr(-260, 260);
        for (let k = 0; k <= 8; k++) { const u = k / 8; kf.push({ transform: `translate3d(${x0 + Math.sin(u * 7 + i) * sway * u}px,${y0 + fall * u * u * 0.6 + fall * u * 0.4}px,0) rotate(${r0 + spin * u}deg) rotateY(${u * 540}deg) scale(${Math.min(1, u * 5)})`, opacity: u > 0.7 ? (1 - u) / 0.3 : 1 }); }
        dur = rr(1500, 2200); delay = i * rr(60, 140);
      } else {
        const y0 = rr(-0.1, 1.0) * H, dy = rr(-0.25, 0.2) * H, amp = rr(30, 90), r0 = rr(0, 360), spin = rr(300, 900) * (Math.random() < 0.5 ? -1 : 1), flip = rr(360, 1080);
        for (let k = 0; k <= 10; k++) { const u = k / 10; kf.push({ transform: `translate3d(${-0.12 * W + u * 1.26 * W}px,${y0 + dy * u + Math.sin(u * 9 + i) * amp}px,0) rotate(${r0 + spin * u}deg) rotateY(${flip * u}deg) rotateX(${u * 220}deg)` }); }
        dur = rr(1100, 1800); delay = i * 32 + rr(0, 160);
      }
      el.animate(kf, { duration: dur, delay, easing: mode === "drop" ? "linear" : "cubic-bezier(.35,.05,.45,1)", fill: "both" }).finished.then(() => el.remove(), () => el.remove());
    }
  }

  function veilOut(to) {
    root.classList.add("veil-on", to === "pro" ? "veil-pro" : "veil-deco");
    if (to === "pro") {
      hooks.gust && hooks.gust(2600, -1500);
      anim(vSheet, [{ transform: "translate3d(0,102%,0)" }, { transform: "translate3d(0,0,0)" }], { duration: 950, easing: EASE_IO });
      anim(vLabel, [{ opacity: 0, transform: "translate(-50%,-20%)" }, { opacity: 1, transform: "translate(-50%,-50%)" }], { duration: 700, delay: 520, easing: EASE_OUT });
      return wait(1250);
    }
    anim(vSky, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 260, easing: "ease-in-out" });
    vPuffs.forEach((p, i) => { const [dx, dy] = puffDir(p); anim(p, [{ opacity: 0, transform: `translate3d(${dx * 60}vmax,${dy * 60}vmax,0) scale(${dx || dy ? 0.85 : 0.3})` }, { opacity: 1, transform: "none" }], { duration: 1150, delay: 60 + i * 45, easing: EASE_OUT }); });
    leafGust(innerWidth < 700 ? 16 : 30, "across");
    anim(vLabel, [{ opacity: 0, transform: "translate(-50%,-50%) scale(.9)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)" }], { duration: 800, delay: 650, easing: EASE_OUT });
    return wait(1500);
  }

  let switching = false;
  function switchTo(to) {
    if (switching || to === STYLE) return;
    switching = true;
    const b = swBtns.find(x => x.dataset.style === to);
    swBtns.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    placeThumb(b); nudge && nudge.classList.remove("on");
    let kept = false;
    try {
      localStorage.setItem("dr-mode", to === "pro" ? "plain" : "live");
      kept = localStorage.getItem("dr-mode") === (to === "pro" ? "plain" : "live");
      sessionStorage.setItem("dr-intro", "1");
    } catch {}
    try { window.name = "dr-veil:" + JSON.stringify({ to, t: Date.now() }); } catch {}
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    // where storage is blocked, the choice rides along in the address instead
    const go = () => { history.replaceState(null, "", location.pathname + location.search + (kept ? "" : to === "pro" ? "#professional" : "#decorated")); location.reload(); };
    if (STILL) return go();
    wait(220).then(() => veilOut(to)).then(() => { lenis ? lenis.scrollTo(0, { immediate: true, force: true }) : scrollTo(0, 0); go(); });
  }
  swBtns.forEach(b => b.addEventListener("click", () => switchTo(b.dataset.style)));

  // the curtain is down on arrival: lift it once the page underneath is painted and settled
  if (VEIL_IN) {
    root.dataset.veil = "run";
    if (lenis) lenis.stop();
    scrollTo(0, 0);
    const lift = async () => {
      await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(1200)]);
      if (hooks.ready) await Promise.race([hooks.ready, wait(3000)]);
      await wait(PLAIN ? 120 : 200);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const done = [];
      if (PLAIN) {
        anim(vLabel, [{ opacity: 1, transform: "translate(-50%,-50%)" }, { opacity: 0, transform: "translate(-50%,-80%)" }], { duration: 420, easing: "cubic-bezier(.5,0,.75,0)" });
        done.push(anim(vSheet, [{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(0,-102%,0)" }], { duration: 1000, delay: 160, easing: EASE_IO }).finished);
        wait(520).then(veilOpen);
      } else {
        anim(vLabel, [{ opacity: 1, transform: "translate(-50%,-50%) scale(1)" }, { opacity: 0, transform: "translate(-50%,-50%) scale(1.12)" }], { duration: 520, easing: "cubic-bezier(.5,0,.75,0)" });
        vPuffs.forEach((p, i) => { const [dx, dy] = puffDir(p); done.push(anim(p, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translate3d(${dx * 70}vmax,${dy * 70}vmax,0) scale(${dx || dy ? 1.25 : 2.4})` }], { duration: 1500, delay: 120 + (i % 4) * 40, easing: "cubic-bezier(.55,0,.2,1)" }).finished); });
        done.push(anim(vSky, [{ opacity: 1 }, { opacity: 0 }], { duration: 1100, delay: 260, easing: "ease-in-out" }).finished);
        wait(260).then(() => { hooks.burst && hooks.burst(); veilOpen(); });
      }
      await Promise.all(done);
      root.classList.remove("veil-on", "veil-pro", "veil-deco");
      [vLabel, vSheet, vSky, ...vPuffs].forEach(el => el.getAnimations().forEach(a => a.cancel()));
      if (lenis) lenis.start();
    };
    lift();
  }

  // Professional: the Decorated button keeps inviting a click, with a note and a leaf now and then
  if (PLAIN && !STILL) {
    const deco = $(".ss-deco");
    let hovered = false;
    const showNudge = on => nudge && nudge.classList.toggle("on", on && !hovered && !switching);
    veilOpening.then(() => wait(1400)).then(() => {
      showNudge(true);
      setInterval(() => { showNudge(false); setTimeout(() => showNudge(true), 9000); }, 18000);
    });
    deco.addEventListener("pointerenter", () => { hovered = true; showNudge(false); leafGust(4, "drop", deco.getBoundingClientRect()); });
    setInterval(() => { if (!document.hidden && !switching && scrollY < innerHeight * 3) leafGust(1, "drop", deco.getBoundingClientRect()); }, 4200);
  }

  // Professional: sections rise in as they come into view
  if (PLAIN && !STILL && "IntersectionObserver" in window) {
    root.classList.add("pro-anim");
    const revs = [];
    const mark = (els, step = 1) => els.forEach((el, i) => { if (!el) return; el.classList.add("pro-rev"); el.style.setProperty("--i", (i * step) % 6); revs.push(el); });
    mark([$(".name"), $(".lede"), $(".pro-cta"), $(".glance")]);
    mark([$(".p-intro .sec-head"), $(".p-intro .legend"), $(".p-intro .more")]);
    mark($$(".p-card .panel-in"));
    mark([$(".stack .panel-in"), $(".how .panel-in"), $(".contact .panel-in")], 0);
    mark($$(".stack .tbl")); mark($$(".how .log li"));
    // the at-a-glance numbers count up once the card is in view
    const countUp = el => {
      const n = +el.dataset.count, t0 = performance.now(), d = 900;
      const step = t => { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      el.textContent = "0"; requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target; el.classList.add("in"); io.unobserve(el);
      // once it has landed, hand the element back to its own hover transitions
      setTimeout(() => el.classList.remove("pro-rev", "in"), 1200 + (+el.style.getPropertyValue("--i") || 0) * 80);
      if (en.target.matches(".glance")) $$("[data-count]", en.target).forEach((el, i) => setTimeout(() => countUp(el), 250 + i * 120));
    }), { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
    veilOpening.then(() => revs.forEach(el => io.observe(el)));
  }

  /* ================= header, nav, smooth anchors ================= */
  const top = $(".top");
  const onScroll = () => top.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const navLinks = $$(".nav a");
  const secObs = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting && !(root.classList.contains("hz") && en.target.closest(".hs"))) navLinks.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  $$("main section[id]").forEach(s => secObs.observe(s));
  let jumpTo = () => false;
  const goTo = id => {
    const t = id === "top" ? 0 : document.getElementById(id);
    if (t && jumpTo(t)) return;
    if (lenis) lenis.scrollTo(t, { offset: id === "top" ? 0 : -76, duration: 1.4 });
    else if (id === "top") scrollTo({ top: 0 }); else t.scrollIntoView();
  };
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute("href").slice(1); if (!id || !(id === "top" || document.getElementById(id))) return;
    e.preventDefault(); goTo(id);
  });

  /* ================= command menu ================= */
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  $(".kbd").textContent = isMac ? "⌘K" : "Ctrl K";
  const pal = $("#palette"), palIn = $("#pal-input"), palList = $("#pal-list");
  const req = r => () => { goTo("top"); setTimeout(() => run(r), lenis ? 900 : 0); };
  const cmds = [
    ["Go to work", "section", () => goTo("work")],
    ["Go to stack", "section", () => goTo("stack")],
    ["Go to how I work", "section", () => goTo("how")],
    ["Go to contact", "section", () => goTo("contact")],
    ["GET /deepak", "request", req("GET /deepak")],
    ["GET /stack", "request", req("GET /stack")],
    ["GET /projects", "request", req("GET /projects")],
    ["POST /hello", "request", req("POST /hello")],
    [PLAIN ? "Switch to the decorated portfolio" : "Switch to the professional portfolio", "view", () => switchTo(PLAIN ? "deco" : "pro")],
    ["Copy GitHub link", "action", async () => { try { await navigator.clipboard.writeText(GH); } catch {} }],
    ["Open GitHub profile", "link", () => { const a = document.createElement("a"); a.href = GH; a.rel = "noopener"; a.target = "_blank"; a.click(); }]
  ];
  let shown = cmds, sel = 0, lastFocus = null;
  const drawPal = () => {
    palList.innerHTML = shown.map((c, i) => `<li role="option" id="pc${i}" aria-selected="${i === sel}"><span>${esc(c[0])}</span><small>${c[1]}</small></li>`).join("") || '<li aria-disabled="true"><span>No matches</span></li>';
    palIn.setAttribute("aria-activedescendant", shown.length ? "pc" + sel : "");
  };
  const openPal = () => { lastFocus = document.activeElement; pal.hidden = false; palIn.value = ""; shown = cmds; sel = 0; drawPal(); palIn.focus(); lenis && lenis.stop(); };
  const closePal = () => { pal.hidden = true; lenis && lenis.start(); lastFocus && lastFocus.focus && lastFocus.focus(); };
  const pick = i => { const c = shown[i]; if (!c) return; closePal(); c[2](); };
  palIn.addEventListener("input", () => { const q = palIn.value.toLowerCase().trim(); shown = cmds.filter(c => c[0].toLowerCase().includes(q)); sel = 0; drawPal(); });
  palIn.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, shown.length - 1); drawPal(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); drawPal(); }
    else if (e.key === "Enter") { e.preventDefault(); pick(sel); }
  });
  palList.addEventListener("click", e => { const li = e.target.closest("li[role=option]"); if (li) pick(+li.id.slice(2)); });
  pal.addEventListener("click", e => { if (e.target === pal) closePal(); });
  $("#palette-open").addEventListener("click", openPal);
  addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? openPal() : closePal(); }
    else if (e.key === "Escape" && !pal.hidden) closePal();
    else if (e.key === "/" && pal.hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); pIn.focus(); pIn.select(); }
  });

  /* ================= motion layer ================= */
  if (PLAIN) {
    // nothing to animate
  } else if (!MOTION) {
    root.classList.remove("motion");
    $("#intro") && $("#intro").remove();
    run("GET /deepak");
  } else {
    G.registerPlugin(ST);
    // phones resize the viewport as the address bar slides; re-measuring every time makes the scroll stutter
    ST.config({ ignoreMobileResize: true });
    lenis = new Lenis({ lerp: 0.07, smoothWheel: true, wheelMultiplier: 0.9, touchMultiplier: 1.3 });
    lenis.on("scroll", ST.update);
    G.ticker.add(t => lenis.raf(t * 1000));
    G.ticker.lagSmoothing(0);
    // nothing moves until the heavy setup is done, the fonts are in and the scroll map is measured,
    // so the first animation never has to catch up on a blocked frame
    let markReady; const ready = new Promise(r => (markReady = r)); hooks.ready = ready;

    const hero = $(".hero"), heroIn = $(".hero-in"), stage = $(".stage"), con = $("#console"), beam = $(".beam");
    const name = $(".name"), nameTxt = $(".name-txt"), lede = $(".lede");
    const small = matchMedia("(max-width: 860px)").matches;

    // the hero sticks once its bottom reaches the viewport, then the page slides over it
    const stick = () => hero.style.setProperty("--stick", Math.min(0, innerHeight - hero.offsetHeight) + "px");
    stick(); addEventListener("resize", () => { stick(); ST.refresh(); });

    /* --- split text before anything shows --- */
    const nameChars = splitChars(nameTxt);
    const ledeWords = splitWords(lede);
    G.set(nameChars, { opacity: 0, yPercent: 40 });
    G.set(ledeWords, { yPercent: 110 });
    G.set(stage, { y: 80, opacity: 0 });

    /* --- intro: the first request --- */
    const intro = $("#intro"), seen = (() => { try { return sessionStorage.getItem("dr-intro"); } catch { return null; } })();
    const revealHero = () => {
      const tl = G.timeline();
      tl.to(nameChars, { opacity: 1, yPercent: 0, duration: 0.9, ease: "expo.out", stagger: 0.035 }, 0)
        .add(() => scramble(nameChars, { dur: 1100, spread: 0.7 }).then(addNameLight), 0)
        .to(ledeWords, { yPercent: 0, duration: 1, ease: "power4.out", stagger: 0.018 }, 0.25)
        .to(stage, { y: 0, opacity: 1, duration: 1.3, ease: "expo.out" }, 0.35)
        .add(() => run("GET /deepak"), 1.0);
    };
    if (seen || VEIL_IN) {
      intro.remove(); lenis.stop();
      if (VEIL_IN) Promise.all([veilOpening, ready]).then(revealHero);
      else ready.then(() => { revealHero(); lenis.start(); });
    }
    else {
      lenis.stop();
      const path = "/deepak", ip = $("#intro-path"), is = $("#intro-status");
      const tl = G.timeline({ paused: true, onComplete: () => { intro.remove(); lenis.start(); try { sessionStorage.setItem("dr-intro", "1"); } catch {} } });
      ready.then(() => tl.play());
      tl.to({}, { duration: 0.45, onUpdate() { ip.textContent = path.slice(0, Math.ceil(this.progress() * path.length)); } })
        .to("#intro-fill", { scaleX: 1, duration: 0.8, ease: "power2.inOut" }, 0.1)
        .add(() => { is.classList.add("ok"); scrambleText(is, `200 OK · ${rand(70, 140)} ms`, 300); }, 0.85)
        .to(intro, { clipPath: "inset(0 0 100% 0)", duration: 0.9, ease: "expo.inOut" }, 1.25)
        .add(revealHero, 1.55);
      G.set(intro, { clipPath: "inset(0 0 0% 0)" });
    }

    /* --- the name lights up near the light source --- */
    let nameLit = null;
    function addNameLight() {
      nameLit = nameTxt.cloneNode(true);
      nameLit.className = "name-lit"; nameLit.setAttribute("aria-hidden", "true");
      $$(".sr", nameLit).forEach(n => n.remove());
      name.append(nameLit);
    }

    /* --- scroll story for the hero --- */
    G.fromTo(con, { rotateX: small ? 10 : 20, scale: small ? 0.97 : 0.93 }, { rotateX: 0, scale: 1, ease: "none", scrollTrigger: { start: 0, end: () => innerHeight * 0.6, scrub: 0.6 } });
    G.fromTo(beam, { opacity: 0.55, scaleX: 0.8 }, { opacity: 1, scaleX: 1.1, ease: "none", scrollTrigger: { start: 0, end: () => innerHeight * 0.6, scrub: 0.6 } });
    G.to(".hero-head", { yPercent: -22, ease: "none", scrollTrigger: { start: 0, end: () => hero.offsetHeight, scrub: true } });
    G.to(heroIn, { scale: 0.92, y: -30, transformOrigin: "50% 100%", ease: "none", scrollTrigger: { trigger: ".over", start: "top bottom", end: "top top", scrub: true } });
    G.to(hero, { "--dim": 0.7, ease: "none", scrollTrigger: { trigger: ".over", start: "top bottom", end: "top top", scrub: true } });

    /* --- lighting: one soft light that follows the pointer (and drifts on its own on touch) --- */
    const hLight = $(".h-light"), litGrid = $(".h-grid.lit"), cLight = $(".c-light"), contact = $(".contact");
    let mx = innerWidth * 0.72, my = innerHeight * 0.3, lx = mx, ly = my, lastMove = -1e9;
    // the cursor is a small stick held at its tip. It is a real pendulum: gravity, the hand's acceleration
    // and a wrist that holds it at an angle. It swings, overshoots and settles, and flicks up on a click
    const cur = $(".cursor"), stickEl = $(".stick"), fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const ptr = { x: -999, y: -999, vx: 0, vy: 0, on: false };
    const SL = 90, RC = 50, GRAV = 2000, A0 = 0.62, KW = 120, CW_ = 9;
    const stickSt = { on: false, x: 0, y: 0, dx: Math.cos(0.8), dy: Math.sin(0.8), len: SL, vx: 0, vy: 0, w: 0 };
    let px0 = -999, py0 = -999, ax = 0, ay = 0, A = 0.8, Aw = 0, sc = 1, scV = 0, hov = false;
    addEventListener("pointermove", e => {
      if (e.pointerType === "touch") return;
      mx = e.clientX; my = e.clientY; lastMove = performance.now();
      if (!ptr.on) { ptr.on = true; px0 = ptr.x = mx; py0 = ptr.y = my; if (fine) root.classList.add("stick-on"); }
      ptr.x = mx; ptr.y = my; cur.style.transform = `translate3d(${mx}px,${my}px,0)`;
    }, { passive: true });
    document.addEventListener("mouseout", e => { if (!e.relatedTarget) { ptr.on = false; root.classList.remove("stick-on"); } });
    document.addEventListener("pointerover", e => { hov = !!e.target.closest("a,button,select,input,[data-req]"); cur.classList.toggle("hov", hov); });
    addEventListener("pointerdown", e => { if (e.pointerType !== "touch") Aw -= 9; }, { passive: true });
    let lvx = 0, lvy = 0;
    G.ticker.add((time, dtMs) => {
      const ds = Math.max(1 / 240, Math.min(dtMs, 60) / 1000);
      if (ptr.on) {
        const ovx = ptr.vx, ovy = ptr.vy;
        ptr.vx += ((ptr.x - px0) / ds - ptr.vx) * 0.35; ptr.vy += ((ptr.y - py0) / ds - ptr.vy) * 0.35; px0 = ptr.x; py0 = ptr.y;
        ax += (clamp((ptr.vx - ovx) / ds, -30000, 30000) - ax) * 0.5; ay += (clamp((ptr.vy - ovy) / ds, -30000, 30000) - ay) * 0.5;
        const n = Math.ceil(ds * 240), h = ds / n;
        for (let i = 0; i < n; i++) {
          const cx = Math.cos(A), sy = Math.sin(A);
          const acc = (3 * RC * GRAV * cx + 3 * RC * (sy * ax - cx * ay)) / (SL * SL) - KW * (A - A0) - CW_ * Aw;
          Aw += acc * h; A += Aw * h;
          if (A < A0 - 1.4) { A = A0 - 1.4; Aw = Math.abs(Aw) * 0.3; } else if (A > A0 + 1.4) { A = A0 + 1.4; Aw = -Math.abs(Aw) * 0.3; }
          scV += ((hov ? 1.16 : 1) - sc) * 320 * h - 20 * scV * h; sc += scV * h;
        }
        stickEl.style.transform = `rotate(${(A - Math.PI / 4).toFixed(4)}rad) scale(${sc.toFixed(3)})`;
      } else { ptr.vx *= 0.8; ptr.vy *= 0.8; ax = ay = 0; }
      Object.assign(stickSt, { on: ptr.on, x: ptr.x, y: ptr.y, dx: Math.cos(A), dy: Math.sin(A), len: SL * sc, vx: ptr.vx, vy: ptr.vy, w: Aw });
      if (performance.now() - lastMove > 2500) { const t = time * 1000; mx = innerWidth * (0.55 + 0.3 * Math.sin(t / 2600)); my = innerHeight * (0.32 + 0.16 * Math.cos(t / 3300)); }
      // the light is a damped spring too: it trails the pointer and settles with a little give
      const hl = Math.min(ds, 1 / 30);
      lvx += ((mx - lx) * 38 - lvx * 9.5) * hl; lvy += ((my - ly) * 38 - lvy * 9.5) * hl; lx += lvx * hl; ly += lvy * hl;
      const hr = hero.getBoundingClientRect(), heroOn = hr.bottom > 0 && hero.style.getPropertyValue("--dim") < 0.69;
      hero.classList.toggle("off", !heroOn);
      if (heroOn) {
        const x = lx - hr.left, y = ly - hr.top;
        hLight.style.transform = `translate3d(${x}px,${y}px,0)`;
        litGrid.style.transform = `translate3d(${x}px,${y}px,0)`;
        litGrid.style.backgroundPosition = `${260 - x}px ${260 - y}px`;
        if (nameLit) { const nr = name.getBoundingClientRect(); nameLit.style.setProperty("--lx", (lx - nr.left) + "px"); nameLit.style.setProperty("--ly", (ly - nr.top) + "px"); }
      }
      const cr = contact.getBoundingClientRect();
      if (cr.top < innerHeight && cr.bottom > 0) cLight.style.transform = `translate3d(${lx - cr.left}px,${ly - cr.top}px,0)`;
    });

    /* --- if frames run long, drop the costliest effects (grain, blur, spinning border, lit grid) --- */
    let ema = 16.7, slow = 0;
    G.ticker.add((t, dt) => {
      if (t < 4 || root.classList.contains("lite")) return;
      ema += (Math.min(dt, 100) - ema) * 0.05;
      if (ema > 24) { if (++slow > 90) root.classList.add("lite"); } else slow = Math.max(0, slow - 1);
    });

    /* --- magnetic buttons --- */
    // each one is a small mass on a spring: pulled toward the pointer, it overshoots and wobbles home
    const springs = new Set();
    $$(".mag, .send").forEach(el => {
      const s = { el, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, sx: G.quickSetter(el, "x", "px"), sy: G.quickSetter(el, "y", "px") };
      el.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const r = el.getBoundingClientRect(); s.tx = (e.clientX - r.left - r.width / 2 + s.x) * 0.25; s.ty = (e.clientY - r.top - r.height / 2 + s.y) * 0.35; springs.add(s); });
      el.addEventListener("pointerleave", () => { s.tx = s.ty = 0; springs.add(s); });
    });
    G.ticker.add((t, dtMs) => {
      if (!springs.size) return;
      const dt = Math.min(dtMs, 40) / 1000, n = Math.ceil(dt * 240), h = dt / n;
      for (const s of springs) {
        for (let i = 0; i < n; i++) { s.vx += ((s.tx - s.x) * 260 - s.vx * 13) * h; s.vy += ((s.ty - s.y) * 260 - s.vy * 13) * h; s.x += s.vx * h; s.y += s.vy * h; }
        s.sx(s.x); s.sy(s.y);
        if (!s.tx && !s.ty && Math.abs(s.x) + Math.abs(s.y) < 0.05 && Math.abs(s.vx) + Math.abs(s.vy) < 0.5) { s.sx(0); s.sy(0); s.x = s.y = s.vx = s.vy = 0; springs.delete(s); }
      }
    });

    /* --- hover glyphs on links and buttons --- */
    $$("[data-hover]").forEach(el => {
      const chars = splitChars(el); let on = false;
      (el.closest("a,button") || el).addEventListener("pointerenter", () => { if (on) return; on = true; scramble(chars, { dur: 420, spread: 0.8 }).then(() => (on = false)); });
    });

    /* --- velocity marquee --- */
    const rows = $$(".mq-row").map(row => {
      const track = $(".mq-track", row); track.innerHTML += track.innerHTML + track.innerHTML;
      return { track, dir: +row.dataset.dir, x: 0, w: 0 };
    });
    const measure = () => rows.forEach(r => { r.w = r.track.scrollWidth / 3; if (r.dir > 0) r.x = -r.w; });
    measure(); addEventListener("resize", measure);
    let mqOn = false, skew = 0, skewV = 0;
    new IntersectionObserver(es => { mqOn = es[0].isIntersecting; }).observe($(".marquee"));
    G.ticker.add((t, dt) => {
      if (!mqOn) return;
      const v = lenis.velocity || 0, k = dt / 16.7, h = Math.min(dt, 40) / 1000;
      // the rows lean into the scroll like a sheet on a spring, then swing back upright
      skewV += ((clamp(-v * 0.35, -10, 10) - skew) * 90 - skewV * 11) * h; skew += skewV * h;
      rows.forEach(r => {
        r.x += r.dir * (0.7 + Math.abs(v) * 0.22) * k;
        if (r.x <= -r.w) r.x += r.w; if (r.x > 0) r.x -= r.w;
        r.track.style.transform = `translate3d(${r.x}px,0,0) skewX(${skew}deg)`;
      });
    });

    /* --- smoke: soft puffs drawn on one canvas, born where new content arrives --- */
    const Smoke = (() => {
      const cv = $("#smoke"), ctx = cv.getContext("2d");
      let W = 0, H = 0, dirty = false;
      const dpr = Math.min(1.25, devicePixelRatio || 1);
      const fit = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
      fit(); addEventListener("resize", fit);
      const dark = root.dataset.theme === "dark" || (root.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
      const tints = dark ? [[214, 220, 255], [168, 182, 255], [232, 250, 200]] : [[88, 98, 130], [58, 76, 214], [128, 138, 166]];
      // a wisp of smoke: layered value noise, thresholded and faded out toward the edge
      const sprite = ([r, g, b]) => {
        const S = 128, s = document.createElement("canvas"); s.width = s.height = S; const c = s.getContext("2d");
        const img = c.createImageData(S, S), d = img.data, sm = t => t * t * (3 - 2 * t);
        const octs = [3, 6, 12, 24].map(n => { const a = new Float32Array((n + 1) * (n + 1)); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return [n, a]; });
        const at = ([n, a], u, v) => { const fx = u * n, fy = v * n, ix = fx | 0, iy = fy | 0, tx = sm(fx - ix), ty = sm(fy - iy), i = iy * (n + 1) + ix; const top = a[i] + (a[i + 1] - a[i]) * tx, bot = a[i + n + 1] + (a[i + n + 2] - a[i + n + 1]) * tx; return top + (bot - top) * ty; };
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const u = x / S, v = y / S; let f = 0, amp = 0.53;
          for (const o of octs) { f += at(o, u, v) * amp; amp *= 0.5; }
          const dx = u - 0.5, dy = v - 0.5, fall = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 2);
          const al = Math.max(0, f * 1.7 - 0.5) * fall * fall * (0.6 + fall * 0.4);
          const k = (y * S + x) * 4; d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = Math.min(255, al * 330);
        }
        c.putImageData(img, 0, 0); return s;
      };
      const sprites = tints.flatMap(t => [sprite(t), sprite(t), sprite(t)]);
      const ps = [];
      const puff = (x, y, o = {}) => {
        if (ps.length > 170) return;
        ps.push({ x, y, vx: o.vx ?? -(0.2 + Math.random() * 0.7), vy: o.vy ?? -(0.1 + Math.random() * 0.35), r: o.r ?? 90 + Math.random() * 170, gr: o.gr ?? 0.35 + Math.random() * 0.7, a: o.a ?? 0.55 + Math.random() * 0.4, t: 0, life: o.life ?? 1.6 + Math.random() * 1.8, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.012, s: sprites[(Math.random() * sprites.length) | 0] });
      };
      const burst = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) puff(x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0)); };
      const tick = (dt, dx, dy) => {
        if (!ps.length) { if (dirty) { ctx.clearRect(0, 0, W, H); dirty = false; } return; }
        ctx.clearRect(0, 0, W, H); dirty = true;
        const f = dt * 60;
        for (let i = ps.length - 1; i >= 0; i--) {
          const p = ps[i]; p.t += dt;
          if (p.t >= p.life) { ps.splice(i, 1); continue; }
          const k = p.t / p.life;
          p.x += p.vx * f + dx; p.y += p.vy * f + dy; p.r += p.gr * f; p.rot += p.vr * f;
          ctx.globalAlpha = p.a * Math.min(1, k * 4.5) * Math.pow(1 - k, 1.4);
          ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr); ctx.rotate(p.rot);
          ctx.drawImage(p.s, -p.r, -p.r, p.r * 2, p.r * 2);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
      };
      return { puff, burst, tick };
    })();


    /* --- fog: live smoke drawn by a shader. It is thickest on the seam where one piece of content hands over to the next --- */
    const Fog = (() => {
      const cv = $("#fog");
      const gl = cv && cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      if (!gl) return null;
      const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform vec2 R; uniform float T; uniform vec2 S; uniform vec3 X; uniform vec3 Y;
uniform vec3 Cs; uniform vec3 Cl; uniform vec3 Ca; uniform vec4 Sk;
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float s = 0., a = .5; mat2 m = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 5; i++){ s += a * noise(p); p = m * p * 2.03 + 17.1; a *= .5; } return s; }
float fbm3(vec2 p){ float s = 0., a = .5; mat2 m = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 3; i++){ s += a * noise(p); p = m * p * 2.03 + 17.1; a *= .5; } return s; }
// billows: folded noise gives the rounded, cauliflower lumps of a cumulus
float billow(vec2 p){ float s = 0., a = .5; mat2 m = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 4; i++){ s += a * (1. - abs(noise(p) * 2. - 1.)); p = m * p * 2.07 + 9.3; a *= .5; } return s; }
float cloud(vec2 w, float t){ return fbm(w) * .62 + billow(w * 1.9 + vec2(t * .22, 0.)) * .5; }
void main(){
  vec2 px = vec2(v.x * R.x, (1. - v.y) * R.y);
  vec2 p = (px + S) / max(R.y, 480.) * 1.6;
  float t = T;
  // the air folds the cloud slowly; it drifts with the scroll
  vec2 q = vec2(fbm3(p * .55 + vec2(0., t * .18)), fbm3(p * .55 + vec2(5.2, 1.3) - vec2(t * .14, 0.)));
  vec2 w = p + .8 * q + vec2(t * .45, -t * .05);
  float n = cloud(w, t);
  float wx = X.z * R.x, dx = (px.x - X.x + (q.x - .5) * wx * 1.8) / wx;
  float wy = Y.z * R.y, dy = (px.y - Y.x + (q.y - .5) * wy * 1.8) / wy;
  float m = clamp(exp(-dx * dx) * X.y + exp(-dy * dy) * Y.y, 0., 1.);
  float d = smoothstep(.46, .78, n + m * .58 - .3) * smoothstep(0., .18, m);
  // ragged, wispy edges: fine noise eats into the thin parts only
  d = clamp(d - (1. - d) * noise(w * 6.5 + vec2(t * .5, 0.)) * .42, 0., 1.);
  // sunlight from the top left: thinner toward the sun means lit, thicker means in its own shadow
  float n2 = cloud(w + vec2(-.05, -.09), t);
  float lit = clamp(.64 + (n - n2) * 4.2, 0., 1.);
  float core = smoothstep(.55, 1., d);
  vec3 col = mix(Cs, mix(vec3(.95, .96, .985), Cl, smoothstep(.45, 1., lit)), smoothstep(0., .62, lit));
  col = mix(col, Cs * .97, core * .2 * (1. - lit));
  col += Ca * d * (1. - d) * 4. * lit * .1;             // a bright rim where thin edges catch the sun
  col = min(col, vec3(1.));
  float sa = Sk.a * m * m * (1. - d);
  gl_FragColor = vec4(col * d + Sk.rgb * sa, d + sa) * .97;
}`;
      const VS = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
      const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (gl.getShaderParameter(o, gl.COMPILE_STATUS)) return o; console.warn("fog:", gl.getShaderInfoLog(o)); return null; };
      const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) return null;
      const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      const U = {}; ["R", "T", "S", "X", "Y", "Cs", "Cl", "Ca", "Sk"].forEach(n => (U[n] = gl.getUniformLocation(pr, n)));
      const dark = root.dataset.theme === "dark"; // the site is locked to its light, mist-white look
      gl.uniform3fv(U.Cs, dark ? [0.16, 0.19, 0.38] : [0.8, 0.82, 0.875]);
      gl.uniform3fv(U.Cl, dark ? [0.86, 0.89, 1] : [1, 1, 1]);
      gl.uniform3fv(U.Ca, dark ? [0.75, 0.8, 1] : [1, 0.97, 0.9]);
      gl.uniform4fv(U.Sk, dark ? [0.09, 0.12, 0.34, 0.5] : [0.74, 0.81, 0.95, 0.08]);
      gl.clearColor(0, 0, 0, 0);
      let W = 0, H = 0, low = null, idle = true, lost = false;
      const fit = () => { low = root.classList.contains("lite"); const k = low ? 0.34 : 0.45; W = innerWidth; H = innerHeight; cv.width = Math.max(2, Math.round(W * k)); cv.height = Math.max(2, Math.round(H * k)); gl.viewport(0, 0, cv.width, cv.height); idle = false; };
      fit(); addEventListener("resize", fit);
      cv.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; });
      const draw = (t, sx, sy, xx, xs, yy, ys) => {
        if (lost) return;
        if (low !== root.classList.contains("lite")) fit();
        if (xs < 0.004 && ys < 0.004) { if (!idle) { gl.clear(gl.COLOR_BUFFER_BIT); idle = true; } return; }
        idle = false;
        gl.uniform2f(U.R, W, H); gl.uniform1f(U.T, t); gl.uniform2f(U.S, sx, sy);
        gl.uniform3f(U.X, xx, xs, 0.19); gl.uniform3f(U.Y, yy, ys, 0.17);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      return { draw };
    })();
    if (Fog) root.classList.add("has-fog");


    /* --- leaves: painted like real ones, lit as bent 3D blades, and flown by the falling-plate model of
           Andersen, Pesavento & Wang (J. Fluid Mech. 2005): added mass, drag, circulation lift and the
           torques that make a leaf flutter, glide and tumble. Every scroll is a gust of air. --- */
    // built once the intro is on screen (see the ready gate below), so the first paint never waits on it
    const NO_LEAVES = { step() {}, draw() {}, burst() {} };
    let Leaves = NO_LEAVES;
    const makeLeaves = () => {
      let cv = $("#leaves");
      const dark = root.dataset.theme === "dark"; // the site is locked to its light, mist-white look
      const smallScreen = innerWidth < 700;
      const rnd = (a, b) => a + Math.random() * (b - a);
      const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };

      /* ---------- 1. paint an atlas of eight real leaf species, front and back ---------- */
      const CW = 256, CH = 512, AW = 2048, AH = 1024;
      const atlas = document.createElement("canvas"); atlas.width = AW; atlas.height = AH;
      const bump = document.createElement("canvas"); bump.width = 512; bump.height = 512;
      const A = atlas.getContext("2d", { willReadFrequently: true }), B = bump.getContext("2d");
      B.fillStyle = "#000"; B.fillRect(0, 0, 512, 512);
      const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
      const mixc = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
      const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
      const KINDS = [
        { type: "maple", c0: "#3f7a2e", c1: "#7aa646", vein: "#c2d68e", fall: 0 },
        { type: "maple", c0: "#9c3020", c1: "#d8762e", vein: "#efc283", fall: 1, keep: "#d4ae3a" },
        { type: "oak", c0: "#7a5222", c1: "#b38a44", vein: "#dcc28e", fall: 1, keep: "#8d8a36" },
        { type: "beech", c0: "#356a30", c1: "#6c9c46", vein: "#b2cc86", fall: 0 },
        { type: "birch", c0: "#c08f22", c1: "#e6c652", vein: "#f2e2a8", fall: 1, keep: "#a3aa44" },
        { type: "cherry", c0: "#94301f", c1: "#cf6a34", vein: "#ebb48c", fall: 1, keep: "#c99a40" },
        { type: "willow", c0: "#7a9436", c1: "#bdbb56", vein: "#e6e4b2", fall: 0 },
        { type: "aspen", c0: "#c4931e", c1: "#ead058", vein: "#f4e6ae", fall: 1, keep: "#b7b440" }
      ];
      const saw = (x, sharp) => { const f = x - Math.floor(x); return Math.pow(f, sharp); };
      // outline polygon (cell px) and vein polylines [{pts, w}] per species
      const shapeOf0 = k => {
        const out = [], veins = [], cx = 128;
        const tr = Array.from({ length: 130 }, () => Math.random());
        const tv = (t, o) => { const f = t * 63, i = f | 0, u = f - i; return tr[i + o] + (tr[i + o + 1] - tr[i + o]) * u; };
        const pinnate = (len, baseY, wf, teeth, amp, nSec, angle, bend) => {
          const mid = t => [cx + bend * Math.sin(Math.PI * t), baseY - t * len];
          const N = 160;
          for (let s = 0; s <= 1; s++) for (let i = 0; i <= N; i++) {
            const t = s ? 1 - i / N : i / N, side = s ? -1 : 1, [mx, my] = mid(t);
            let w = wf(t) * (side < 0 ? 0.95 : 1);
            if (teeth) w += amp * (0.5 + 0.9 * tv(t, side < 0 ? 65 : 0)) * (saw(t * teeth + (side < 0 ? 0.37 : 0), 2.2) - 0.5) * Math.min(1, t * 6) * Math.min(1, (1 - t) * 8);
            out.push([mx + side * w, my]);
          }
          const midPts = []; for (let i = 0; i <= 40; i++) midPts.push(mid(i / 40 * 0.985));
          veins.push({ pts: midPts, w: [5.5, 1.2], main: 1 });
          for (let side = -1; side <= 1; side += 2) for (let j = 0; j < nSec; j++) {
            const t0 = 0.06 + (j + (side < 0 ? 0.5 : 0)) * (0.84 / nSec);
            if (t0 > 0.9) continue;
            const [sx, sy] = mid(t0), te = Math.min(0.97, t0 + 0.1 + 0.06 * (1 - t0));
            const [ex, ey] = mid(te), w = wf(te) * 0.93;
            const pts = [];
            for (let i = 0; i <= 14; i++) {
              const u = i / 14, ang = angle * (1 - 0.5 * u);
              const x = sx + side * (w * Math.pow(u, 0.85)), y = sy - (sy - ey) * Math.pow(u, 1.25) - Math.sin(ang) * 6 * u;
              pts.push([x, y]);
            }
            veins.push({ pts, w: [2.6, 0.5] });
          }
        };
        const polar = (c, rf, steps = 360) => { for (let i = 0; i <= steps; i++) { const th = (i / steps) * Math.PI * 2; const r = rf(th); out.push([c[0] + Math.cos(th) * r, c[1] + Math.sin(th) * r]); } };
        if (k.type === "maple") {
          const c = [128, 280], lobes = [[-Math.PI / 2, 142, 0.5], [-Math.PI / 2 - 1.02, 124, 0.48], [-Math.PI / 2 + 1.02, 124, 0.48], [Math.PI / 2 - 1.12 + 0.5, 82, 0.42], [Math.PI / 2 + 1.12 - 0.5, 82, 0.42]];
          lobes[3][0] = 0.42; lobes[4][0] = Math.PI - 0.42;
          const rf = th => {
            let r = 30;
            for (const [a, R, w] of lobes) { let d = Math.atan2(Math.sin(th - a), Math.cos(th - a)); if (Math.abs(d) < w * 1.6) r = Math.max(r, R * Math.pow(Math.max(0, Math.cos(d / (w * 1.6) * Math.PI / 2)), 0.7)); }
            return r * (1 + 0.07 * (saw(th * 13 / Math.PI, 2.5) - 0.5)) * (1 + 0.04 * (saw(th * 29 / Math.PI, 2) - 0.5));
          };
          polar(c, rf);
          for (const [a, R] of lobes) {
            const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20, r = R * 0.94 * u; pts.push([c[0] + Math.cos(a + 0.05 * Math.sin(u * 3)) * r, c[1] + Math.sin(a + 0.05 * Math.sin(u * 3)) * r + 14 * (1 - u)]); }
            veins.push({ pts, w: [4.2, 0.9], main: 1 });
            for (let j = 1; j <= 4; j++) for (const s of [-1, 1]) {
              const u0 = 0.18 + j * 0.17, p0 = pts[Math.round(u0 * 20)], ang = a + s * 0.85, L2 = R * (0.42 - j * 0.05);
              const q = []; for (let i = 0; i <= 8; i++) { const u = i / 8; q.push([p0[0] + Math.cos(ang - s * 0.35 * u) * L2 * u, p0[1] + Math.sin(ang - s * 0.35 * u) * L2 * u]); }
              veins.push({ pts: q, w: [1.8, 0.45] });
            }
          }
          return { out, veins, base: [128, 294], stem: [[128, 294], [131, 322], [136, 348], [143, 370]] };
        }
        if (k.type === "oak") pinnate(392, 448, t => 96 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.7) * (0.5 + 0.5 * Math.pow(Math.abs(Math.sin(Math.PI * (t * 4.6 + 0.25))), 0.6)), 0, 0, 6, 0.7, 6);
        if (k.type === "beech") pinnate(390, 450, t => 86 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.9)), 0.85), 10, 7, 9, 0.6, -5);
        if (k.type === "birch") pinnate(350, 440, t => 104 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.9) * (1 - 0.18 * t), 22, 6, 8, 0.65, 4);
        if (k.type === "cherry") pinnate(410, 455, t => 80 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.8) * (1 - 0.4 * Math.max(0, (t - 0.72) / 0.28)), 34, 3.4, 10, 0.55, 7);
        if (k.type === "willow") pinnate(430, 460, t => 40 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9), 40, 2, 14, 0.5, 10);
        if (k.type === "aspen") pinnate(330, 430, t => 112 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.72) * (1 - 0.1 * t), 16, 5, 6, 0.7, 3);
        const by = out[0][1];
        return { out, veins, base: [128, by], stem: [[128, by], [130, by + 16], [133, by + 30], [137, Math.min(505, by + 42)]] };
      };
      // no leaf is symmetric: one half a little wider, and an edge that wanders
      const shapeOf = k => {
        const sh = shapeOf0(k), n = sh.out.length, ph = rnd(0, 6.28), ph2 = rnd(0, 6.28), asym = rnd(0.03, 0.07) * (Math.random() < 0.5 ? -1 : 1);
        sh.out = sh.out.map(([x, y], i) => { const u = i / n, dx = x - 128, f = 1 + asym * Math.sign(dx) + 0.025 * Math.sin(u * 18.85 + ph) + 0.012 * Math.sin(u * 69.1 + ph2); return [128 + dx * f, y]; });
        return sh;
      };
      // soft(): draw something blurred. Canvas filters where the browser has them, else a small copy stretched back up (Safari)
      const hasFilter = (() => { const t = document.createElement("canvas").getContext("2d"); t.filter = "blur(2px)"; return t.filter === "blur(2px)"; })();
      const tmp = document.createElement("canvas"); tmp.width = CW; tmp.height = CH; const TG = tmp.getContext("2d");
      const soft = (g, px, fn) => {
        TG.setTransform(1, 0, 0, 1, 0, 0); TG.clearRect(0, 0, CW, CH);
        // draw sharp first, then blur the result once (blurring every stroke is far slower)
        if (hasFilter) { fn(TG); g.save(); g.filter = `blur(${px}px)`; g.drawImage(tmp, 0, 0); g.restore(); return; }
        const s = Math.min(1, 1.6 / px); TG.setTransform(s, 0, 0, s, 0, 0); fn(TG);
        g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(tmp, 0, 0, CW * s, CH * s, 0, 0, CW, CH); g.restore();
      };
      const pathOf = (g, pts) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); };
      const strokeTaper = (g, pts, w0, w1, color) => {
        g.strokeStyle = color; g.lineCap = "round"; g.lineJoin = "round";
        for (let i = 1; i < pts.length; i++) { const u = i / (pts.length - 1); g.lineWidth = w0 + (w1 - w0) * u; g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }
      };
      const paint = (k, sh, ox, oy, back) => {
        const g = A; g.save(); g.translate(ox, oy);
        let c0 = hex(k.c0), c1 = hex(k.c1), vc = hex(k.vein);
        if (back) { const pale = [212, 222, 188]; c0 = mixc(c0, pale, 0.42); c1 = mixc(c1, pale, 0.36); vc = mixc(vc, [250, 248, 225], 0.5); }
        // petiole
        strokeTaper(g, sh.stem, 4.6, 2.4, css(mixc(c0, [112, 84, 44], 0.55)));
        g.save(); pathOf(g, sh.out); g.clip();
        // blade: base-to-tip gradient plus a lighter heart
        const top = Math.min(...sh.out.map(p => p[1])), bot = Math.max(...sh.out.map(p => p[1]));
        const gr = g.createLinearGradient(0, bot, 0, top); gr.addColorStop(0, css(c0)); gr.addColorStop(1, css(c1));
        g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
        // mottling: soft patches of the leaf's own colours
        for (let i = 0; i < 70; i++) {
          const x = rnd(10, 246), y = rnd(top, bot), r = rnd(14, 70), pick = Math.random();
          const col = pick < 0.4 ? c0 : pick < 0.8 ? c1 : mixc(c1, [255, 240, 160], 0.4);
          const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, css(col, rnd(0.08, 0.22))); rg.addColorStop(1, css(col, 0));
          g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
        // autumn: chlorophyll lingers along the veins
        if (k.fall && !back) soft(g, 7, q => { for (const v of sh.veins) strokeTaper(q, v.pts, v.main ? 16 : 9, 4, css(hex(k.keep), 0.4)); });
        // fine cell texture
        for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.06)"; g.fillRect(rnd(0, CW), rnd(top, bot), rnd(0.8, 2.2), rnd(0.8, 2.2)); }
        // spots and blemishes
        const nSpots = (k.fall ? 3 : 1) + ((Math.random() * 3) | 0);
        for (let i = 0; i < nSpots; i++) {
          const x = rnd(30, 226), y = rnd(top + 30, bot - 20), r = rnd(1.5, 6.5);
          const rg = g.createRadialGradient(x, y, 0, x, y, r * 2.4); rg.addColorStop(0, "rgba(70,40,15,.75)"); rg.addColorStop(0.42, "rgba(90,55,20,.5)"); rg.addColorStop(0.6, css(mixc(c1, [240, 210, 120], 0.5), 0.35)); rg.addColorStop(1, "rgba(0,0,0,0)");
          g.save(); g.translate(x, y); g.rotate(rnd(0, 3.14)); g.scale(rnd(0.6, 1.4), rnd(0.6, 1.1)); g.translate(-x, -y);
          g.fillStyle = rg; g.beginPath(); for (let j = 0; j <= 12; j++) { const a = j / 12 * 6.283, rr = r * 2.4 * rnd(0.75, 1.1); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); g.restore();
        }
        // veins: tertiary net, then secondaries and the main ribs
        const vcol = back ? 0.75 : 0.36;
        g.globalAlpha = back ? 0.32 : 0.18;
        for (let i = 0; i < 160; i++) { const x = rnd(20, 236), y = rnd(top + 10, bot - 10), a = rnd(0, 6.28), l = rnd(6, 18); g.strokeStyle = css(vc); g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.6, y + Math.sin(a + 0.6) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
        g.globalAlpha = 1;
        for (const v of sh.veins) {
          if (back) strokeTaper(g, v.pts, v.w[0] * 1.5 + 1.2, v.w[1] + 0.6, "rgba(0,0,0,.10)");
          strokeTaper(g, v.pts, v.w[0] * (back ? 1.25 : 1), v.w[1], css(vc, vcol));
        }
        // edges brown and dry a little; thin rim
        soft(g, 5, q => { q.lineWidth = k.fall ? 20 : 12; q.strokeStyle = k.fall ? "rgba(92,52,18,.42)" : "rgba(70,60,20,.18)"; pathOf(q, sh.out); q.stroke(); });
        // a soft sheen in the middle of the blade
        const sx = 128, sy = (top + bot) / 2, sr = (bot - top) * 0.5, sg = g.createRadialGradient(sx - 20, sy - 30, 0, sx - 20, sy - 30, sr);
        sg.addColorStop(0, `rgba(255,255,240,${back ? 0.1 : 0.16})`); sg.addColorStop(1, "rgba(255,255,240,0)"); g.fillStyle = sg; g.fillRect(0, 0, CW, CH);
        g.restore();
        g.lineWidth = 0.9; g.strokeStyle = css(mixc(c0, [40, 25, 10], 0.5), 0.28); pathOf(g, sh.out); g.stroke();
        g.restore();
      };
      const holes = (sh, ox, oy) => {
        const n = Math.random() < 0.45 ? 1 + ((Math.random() * 2) | 0) : 0;
        const top = Math.min(...sh.out.map(p => p[1])), bot = Math.max(...sh.out.map(p => p[1]));
        A.save(); A.globalCompositeOperation = "destination-out";
        for (let i = 0; i < n; i++) {
          const x = ox + rnd(60, 196), y = oy + rnd(top + 60, bot - 50), r = rnd(3, 9);
          const rr = Array.from({ length: 15 }, () => r * rnd(0.7, 1.25));
          // the same bite goes through the front and the back
          for (const dx of [0, 1024]) { A.beginPath(); for (let j = 0; j <= 14; j++) { const a = j / 14 * 6.283; A.lineTo(x + dx + Math.cos(a) * rr[j % 14], y + Math.sin(a) * rr[j % 14]); } A.fill(); }
        }
        A.restore();
      };
      const SH = KINDS.map((k, i) => {
        const sh = shapeOf(k), col = i % 4, row = (i / 4) | 0, ox = col * CW, oy = row * CH;
        paint(k, sh, ox, oy, false); paint(k, sh, ox + 1024, oy, true); holes(sh, ox, oy);
        // vein relief for lighting (half resolution)
        B.save(); B.translate(col * 128, row * 256); B.scale(0.5, 0.5);
        pathOf(B, sh.out); B.fillStyle = "rgb(40,40,40)"; B.fill();
        for (const v of sh.veins) strokeTaper(B, v.pts, v.w[0] * 1.8 + 1.4, v.w[1] + 0.8, "rgba(255,255,255,.85)");
        B.restore();
        return sh;
      });
      // weathering, in one pass over the atlas. Real leaves are never evenly coloured: the blade is mottled,
      // fallen leaves dry brown from the edge inward in ragged fronts, green ones yellow in patches, and none is as saturated as paint
      (() => {
        const NW = 256, NH = 512, nz = new Float32Array(NW * NH * 2), sm = t => t * t * (3 - 2 * t);
        const lat = n => { const a = new Float32Array((n + 1) * (n * 2 + 1)); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return [n, a]; };
        const vn = ([n, a], u, v) => { const fx = u * n, fy = v * n, ix = fx | 0, iy = fy | 0, tx = sm(fx - ix), ty = sm(fy - iy), w = n + 1, i = iy * w + ix; const t0 = a[i] + (a[i + 1] - a[i]) * tx, t1 = a[i + w] + (a[i + w + 1] - a[i + w]) * tx; return t0 + (t1 - t0) * ty; };
        const o1 = [lat(5), lat(13), lat(31)], o2 = [lat(4), lat(9), lat(23)];
        for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) {
          const u = x / NW, v = y / NW, j = (y * NW + x) * 2;
          nz[j] = vn(o1[0], u, v) * 0.55 + vn(o1[1], u, v) * 0.3 + vn(o1[2], u, v) * 0.15;
          nz[j + 1] = vn(o2[0], u, v) * 0.6 + vn(o2[1], u, v) * 0.28 + vn(o2[2], u, v) * 0.12;
        }
        // how deep inside the blade a pixel is: the atlas shrunk to an eighth and read back smoothly
        const EW = AW / 8, EH = AH / 8, ec = document.createElement("canvas"); ec.width = EW; ec.height = EH;
        const ex = ec.getContext("2d", { willReadFrequently: true }); ex.imageSmoothingEnabled = true; ex.imageSmoothingQuality = "high"; ex.drawImage(atlas, 0, 0, EW, EH);
        const ea = ex.getImageData(0, 0, EW, EH).data;
        const inside = (x, y) => { const fx = Math.min(EW - 1.001, x / 8), fy = Math.min(EH - 1.001, y / 8), ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, i = (iy * EW + ix) * 4 + 3; const t0 = ea[i] + (ea[i + 4] - ea[i]) * tx, t1 = ea[i + EW * 4] + (ea[i + EW * 4 + 4] - ea[i + EW * 4]) * tx; return (t0 + (t1 - t0) * ty) / 255; };
        const img = A.getImageData(0, 0, AW, AH), d = img.data;
        const offs = KINDS.map(() => [(Math.random() * NW) | 0, (Math.random() * NH) | 0]);
        const ss = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
        for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
          const i = (y * AW + x) * 4; if (d[i + 3] < 6) continue;
          const cell = x >> 8, back = cell >= 4, ki = (cell & 3) + (y >> 9) * 4, k = KINDS[ki], of = offs[ki];
          const j = ((((y & 511) + of[1]) % NH) * NW + (((x & 255) + of[0]) % NW)) * 2, n1 = nz[j], n2 = nz[j + 1], e = inside(x, y);
          let r = d[i], g = d[i + 1], b = d[i + 2];
          const m = 0.86 + 0.28 * n1; r *= m; g *= m; b *= m;
          if (k.fall) {
            const dry = ss(0.5, 0.82, (1 - e) * 0.95 + n2 * 0.6 - 0.12) * 0.85, br = back ? [156, 120, 78] : [112, 72, 38];
            r += (br[0] - r) * dry; g += (br[1] - g) * dry; b += (br[2] - b) * dry;
          } else {
            const yel = ss(0.62, 0.86, n2) * 0.4 + ss(0.55, 0.9, 1 - e) * 0.18;
            r += (178 - r) * yel; g += (162 - g) * yel; b += (72 - b) * yel;
          }
          const lum = r * 0.3 + g * 0.59 + b * 0.11; r += (lum - r) * 0.12; g += (lum - g) * 0.12; b += (lum - b) * 0.12;
          d[i] = r; d[i + 1] = g; d[i + 2] = b;
        }
        A.putImageData(img, 0, 0);
      })();

      /* ---------- 2. physics: one falling plate per leaf ---------- */
      const PHY = { h: 0.08, CT: 1.0, CD0: 0.12, CD90: 2.0, g: 60 };
      const m11 = Math.PI / 4 * PHY.h * PHY.h, m22 = Math.PI / 4, Ia = Math.PI / 128 * Math.pow(1 - PHY.h * PHY.h, 2);
      const F = 1100;     // focal length for perspective, px
      const PL = 0.46;    // the blade is about half the painted cell; physics runs in blade lengths
      // leaves are drawn at DRAW of their physics size: falling speed goes roughly with the square root of size, like real leaves
      const DRAW = 0.76;
      const TILT = 0.92, cT = Math.cos(TILT), sT = Math.sin(TILT); // we look down on the falling leaves a little, so they show their faces
      let W = innerWidth, H = innerHeight, T = 0;
      const mk = (x, y, temp) => {
        const kind = (Math.random() * KINDS.length) | 0, m = rnd(0.13, 0.2), tumbler = Math.random() < 0.08;
        return {
          x, y, z: rnd(-200, 200), kind, size: rnd(64, 124) * (smallScreen ? 0.68 : 1) * DRAW,
          m, I: m * (1 + PHY.h * PHY.h) / 12, CR: rnd(1.0, 1.4), lt: tumbler ? rnd(0.06, 0.1) : rnd(0, 0.025),
          th: rnd(-0.6, 0.6), om: rnd(-2, 2), bx: rnd(-0.3, 0.3), by: rnd(-0.3, 0.3), vs: 0, wh: 0, wu: 0, nz: 0,
          phi: rnd(0, 6.283), dphi: 0, psi: rnd(0, 6.283), dpsi: rnd(-0.6, 0.6), fold: rnd(0.15, 0.5), curl0: rnd(-0.15, 0.3), sig: rnd(150, 260),
          temp: !!temp, life: temp ? rnd(3, 5.5) : 0, t: 0, R: new Float32Array(9), sc: 1, vx: 0, vy: 0, load: 0, fadeAt: -9
        };
      };
      const N0 = smallScreen ? 20 : 42;
      let L = Array.from({ length: N0 }, () => mk(rnd(0, W), rnd(-40, H)));
      L.forEach(l => (l.fadeAt = rnd(0.15, 1.8)));   // on load the leaves drift into view one by one instead of all at once
      const Tm = [];
      // the air: a steady breeze, the scroll's gust, and turbulent eddies from a moving stream function
      let gx = 0, gy = 0;
      const K1 = 6.2832 / 720, K2 = 6.2832 / 330;
      const air = (x, y, st, out) => {
        const tb = 1 + Math.hypot(gx, gy) / 260, A1 = 44 / K1 * tb, A2 = 22 / K2 * tb;
        const s1x = Math.sin(K1 * x + 0.23 * T), c1x = Math.cos(K1 * x + 0.23 * T), s1y = Math.sin(K1 * y - 0.17 * T), c1y = Math.cos(K1 * y - 0.17 * T);
        const s2x = Math.sin(K2 * x - 0.41 * T + 1.3), c2x = Math.cos(K2 * x - 0.41 * T + 1.3), s2y = Math.sin(K2 * y + 0.37 * T + 2.1), c2y = Math.cos(K2 * y + 0.37 * T + 2.1);
        let wx = A1 * K1 * s1x * c1y + A2 * K2 * s2x * c2y, wy = -(A1 * K1 * c1x * s1y + A2 * K2 * c2x * s2y);
        wx += -12 + 9 * Math.sin(T * 0.21) + gx; wy += 3 * Math.sin(T * 0.13) + gy;
        let wz = 22 * Math.sin(0.31 * T + x * 0.004 + y * 0.003);
        // the stick pushes air around it as it moves
        if (st && st.on) {
          const px = x - st.x, py = y - st.y, u = clamp((px * st.dx + py * st.dy) / st.len, 0, 1);
          const qx = st.x + st.dx * st.len * u, qy = st.y + st.dy * st.len * u, d2 = (x - qx) * (x - qx) + (y - qy) * (y - qy);
          if (d2 < 22500) { const f = Math.exp(-d2 / 4200) * 0.9, vcx = st.vx - st.w * (qy - st.y), vcy = st.vy + st.w * (qx - st.x); wx += vcx * f; wy += vcy * f; }
        }
        out[0] = wx; out[1] = wy; out[2] = wz;
      };
      const wv = [0, 0, 0];
      const basis = l => {
        // plane of flutter: horizontal direction e = (cos phi, 0, sin phi), up = (0,-1,0), span s = (-sin phi, 0, cos phi)
        const cp = Math.cos(l.phi), sp = Math.sin(l.phi), ct = Math.cos(l.th), st = Math.sin(l.th), cs = Math.cos(l.psi), ss = Math.sin(l.psi);
        const ch = [ct * cp, -st, ct * sp];            // chord: cos(th) e + sin(th) up
        const nn = [-st * cp, -ct, -st * sp];          // plate normal: -sin(th) e + cos(th) up
        const sv = [-sp, 0, cp];                       // span
        const a1 = [cs * ch[0] + ss * sv[0], cs * ch[1] + ss * sv[1], cs * ch[2] + ss * sv[2]];
        const a2 = [-ss * ch[0] + cs * sv[0], -ss * ch[1] + cs * sv[1], -ss * ch[2] + cs * sv[2]];
        // tilt the whole scene toward the viewer about the screen's x axis
        const R = l.R, tv = (v, o) => { R[o] = v[0]; R[o + 1] = cT * v[1] + sT * v[2]; R[o + 2] = -sT * v[1] + cT * v[2]; };
        tv(a1, 0); tv(a2, 3); tv(nn, 6);
      };
      const respawn = (l, where) => {
        const n = mk(0, 0, false); Object.assign(l, n);
        if (where === "top") { l.x = rnd(-40, W + 40); l.y = rnd(-120, -50); }
        else if (where === "bottom") { l.x = rnd(-40, W + 40); l.y = H + rnd(50, 110); }
        else if (where === "left") { l.x = -rnd(50, 90); l.y = rnd(-20, H); }
        else { l.x = W + rnd(50, 90); l.y = rnd(-20, H); }
        air(l.x, l.y, null, wv); const cp = Math.cos(l.phi), sp = Math.sin(l.phi);
        l.wh = (wv[0] * cp + wv[2] * sp) / (l.size * PL); l.wu = -wv[1] / (l.size * PL);
      };
      const integrate = (l, dt, st) => {
        const sc = F / (F - l.z), Lp = l.size * PL * sc; l.sc = sc;
        air(l.x, l.y, st, wv);
        const cp = Math.cos(l.phi), sp = Math.sin(l.phi);
        const wh = (wv[0] * cp + wv[2] * sp) / Lp, wu = -wv[1] / Lp, ws = (-wv[0] * sp + wv[2] * cp) / Lp;
        // when the air speeds up, the leaf's velocity relative to it changes at once
        const dh = wh - l.wh, du = wu - l.wu; l.wh = wh; l.wu = wu;
        let ct = Math.cos(l.th), s = Math.sin(l.th);
        l.bx -= dh * ct + du * s; l.by -= -dh * s + du * ct;
        let V = Math.hypot(l.bx, l.by) + 1e-6; if (V > 30) { l.bx *= 30 / V; l.by *= 30 / V; V = 30; }
        const m = l.m, bx = l.bx, by = l.by, om = l.om;
        const G = -PHY.CT * bx * by / V + 0.5 * l.CR * om;                       // circulation
        const cd = (PHY.CD0 * bx * bx + PHY.CD90 * by * by) / (V * V);           // drag by angle of attack
        const Fx = 0.5 * cd * V * bx, Fy = 0.5 * cd * V * by;
        let tv = 0; for (let k = 0; k < 6; k++) { const r = -0.5 + (k + 0.5) / 6, vn = by + r * om; tv += Math.abs(vn) * vn * r / 6; } tv *= 0.5 * PHY.CD90;
        l.nz += -l.nz * 2 * dt + gauss() * l.sig * (1 + Math.hypot(gx, gy) / 500) * Math.sqrt(dt);
        const ax = ((m + m22) * om * by - G * by - m * PHY.g * s - Fx) / (m + m11);
        const ay = (-(m + m11) * om * bx + G * bx - m * PHY.g * ct - Fy) / (m + m22);
        const aw = ((m11 - m22) * bx * by + l.lt * G * V - tv) / (l.I + Ia) + l.nz;
        l.om = clamp(om + aw * dt, -18, 18); l.th += l.om * dt; l.bx += ax * dt; l.by += ay * dt;
        ct = Math.cos(l.th); s = Math.sin(l.th);
        const vh = l.bx * ct - l.by * s + wh, vu = l.bx * s + l.by * ct + wu;
        l.vs += (ws - l.vs) * Math.min(1, dt * 1.6);
        // a slow wander of the flutter plane and a lazy spin of the blade
        l.dphi += (-l.dphi * 0.9) * dt + gauss() * 0.7 * Math.sqrt(dt); l.phi += l.dphi * dt;
        l.dpsi += (-l.dpsi * 0.4 + l.om * 0.03) * dt + gauss() * 0.5 * Math.sqrt(dt); l.psi += l.dpsi * dt;
        const vx = (vh * cp - l.vs * sp) * Lp, vy = -vu * Lp, vz = (vh * sp + l.vs * cp) * Lp;
        l.x += vx * dt; l.y += vy * dt; l.z += vz * dt; l.vx = vx; l.vy = vy;
        if ((l.z > 230 && Math.sin(l.phi) > 0) || (l.z < -230 && Math.sin(l.phi) < 0)) l.phi = -l.phi;
        l.z = clamp(l.z, -240, 240);
        l.load = l.by;
        // the stick: a solid rod. Leaves it reaches are knocked aside and set spinning
        if (st && st.on) {
          const px = l.x - st.x, py = l.y - st.y, u = clamp((px * st.dx + py * st.dy) / st.len, 0, 1);
          const qx = st.x + st.dx * st.len * u, qy = st.y + st.dy * st.len * u, ddx = l.x - qx, ddy = l.y - qy, d = Math.hypot(ddx, ddy), rad = Lp * 0.5 + 6;
          if (d < rad && d > 0.01) {
            const nx = ddx / d, ny = ddy / d, vcx = st.vx - st.w * (qy - st.y), vcy = st.vy + st.w * (qx - st.x);
            const rel = (vcx - vx) * nx + (vcy - vy) * ny;
            l.x = qx + nx * rad; l.y = qy + ny * rad;
            if (rel > 0) {
              const ix = nx * rel * 1.25 + (vcx - vx) * 0.25, iy = ny * rel * 1.25 + (vcy - vy) * 0.25;
              const dH = (ix * cp) / Lp, dU = -iy / Lp, dS = (-ix * sp) / Lp;
              l.bx += dH * ct + dU * s; l.by += -dH * s + dU * ct; l.vs += dS;
              l.om += (Math.random() - 0.5) * Math.min(26, rel / Lp * 2.5); l.dpsi += (Math.random() - 0.5) * Math.min(8, rel / Lp);
            }
          }
        }
      };
      const step = (dt, gustX, gustY, st) => {
        if (root.classList.contains("lite") && L.length > 30) L = L.slice(0, 30);
        const k = Math.min(1, dt * 2.6); gx += (gustX - gx) * k; gy += (gustY - gy) * k;
        W = innerWidth; H = innerHeight;
        const n = Math.max(1, Math.ceil(dt / (1 / 200))), h = dt / n;
        for (let i = 0; i < n; i++) { T += h; for (const l of L) integrate(l, h, st); for (const l of Tm) integrate(l, h, st); }
        for (const l of L) {
          if (l.y > H + 120) respawn(l, "top");
          else if (l.y < -160) respawn(l, "bottom");
          else if (l.x < -140) respawn(l, "right");
          else if (l.x > W + 140) respawn(l, "left");
          basis(l);
        }
        for (let i = Tm.length - 1; i >= 0; i--) { const l = Tm[i]; l.t += dt; if (l.t > l.life || l.y > H + 150 || l.y < -200 || l.x < -200 || l.x > W + 200) Tm.splice(i, 1); else basis(l); }
      };
      const burst = (x, y, vx, vy) => {
        if (Tm.length > 22) return;
        const l = mk(x, y, true), cp = Math.cos(l.phi), sp = Math.sin(l.phi);
        air(x, y, null, wv); l.wh = (wv[0] * cp + wv[2] * sp) / (l.size * PL); l.wu = -wv[1] / (l.size * PL);
        const dH = (vx * cp) / (l.size * PL) - l.wh, dU = -vy / (l.size * PL) - l.wu, ct = Math.cos(l.th), s = Math.sin(l.th);
        l.bx = dH * ct + dU * s; l.by = -dH * s + dU * ct; l.om = rnd(-8, 8);
        Tm.push(l);
      };

      /* ---------- 3. draw: WebGL bent blades with sun, translucency, sheen, shadows and depth blur ---------- */
      const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
      let draw;
      if (gl) {
        // both shaders share uniforms, so they must agree on precision or the program will not link
        const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
        const VS = PREC + `
attribute vec2 a;
uniform vec2 uRes, uPos; uniform float uSize; uniform mat3 uRot; uniform vec4 uCell; uniform vec4 uBend; uniform vec4 uShadow;
varying vec2 vUv; varying vec3 vN;
void main(){
  vec3 p = vec3(a.x * .5, a.y, 0.) * uSize;
  float yy = a.y + .5;
  float z = uBend.x * abs(a.x) * 2. * uSize * .14 + uBend.y * (.25 - yy * yy) * -uSize * .3 + sin(a.y * 6. + uBend.w) * uBend.z * uSize * .05;
  p.z = z;
  float dzdx = uBend.x * sign(a.x) * .56;
  float dzdy = uBend.y * 2. * yy * .3 + cos(a.y * 6. + uBend.w) * 6. * uBend.z * .05;
  vec3 n = normalize(vec3(-dzdx, -dzdy, 1.));
  vec3 w = uRot * p; vN = uRot * n;
  vec2 scr;
  if (uShadow.z > .5) scr = uPos + w.xy + uShadow.xy * max(uShadow.w + w.z, 0.);
  else scr = uPos + w.xy * (1100. / (1100. - w.z));
  vUv = uCell.xy + (a + .5) * uCell.zw;
  gl_Position = vec4(scr.x / uRes.x * 2. - 1., 1. - scr.y / uRes.y * 2., 0., 1.);
}`;
        const FS = PREC + `
uniform sampler2D uTex, uBump; uniform mat3 uRot; uniform vec4 uShadow; uniform float uBias, uAlpha, uShA, uHaze;
uniform vec3 uSun, uSunC, uSky, uTr, uFogC;
varying vec2 vUv; varying vec3 vN;
void main(){
  if (uShadow.z > .5) { float sa = texture2D(uTex, vUv, uBias).a; gl_FragColor = vec4(0., 0., 0., sa * uShA * uAlpha); return; }
  vec3 n = normalize(vN);
  bool front = n.z >= 0.;
  vec4 c = texture2D(uTex, front ? vUv : vUv + vec2(.5, 0.), uBias);
  if (c.a < .01) discard;
  vec3 alb = c.rgb / c.a;
  vec3 N = front ? n : -n;
  vec2 bu = vec2(vUv.x * 2., vUv.y);
  float h0 = texture2D(uBump, bu).r, hx = texture2D(uBump, bu + vec2(.003, 0.)).r, hy = texture2D(uBump, bu + vec2(0., .003)).r;
  vec3 Tg = uRot[0], Bt = uRot[1];
  N = normalize(N + (Tg * (hx - h0) + Bt * (hy - h0)) * (front ? .55 : -.9));
  vec3 L = normalize(uSun);
  float ndl = dot(N, L);
  float wrap = max((ndl + .3) / 1.3, 0.);
  float tr = max(-ndl, 0.) * (1. - h0 * .9);
  vec3 Hh = normalize(L + vec3(0., 0., 1.));
  float sp = pow(max(dot(N, Hh), 0.), front ? 40. : 14.) * (front ? .16 : .04);
  float rim = pow(1. - abs(N.z), 3.) * .08;
  vec3 col = alb * (uSky + uSunC * wrap * .62) + alb * alb * uTr * tr * 1.25 + uSunC * (sp + rim);
  col = mix(col, uFogC, uHaze);
  gl_FragColor = vec4(col, 1.) * c.a * uAlpha;
}`;
        const mkSh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; } return o; };
        const vs = mkSh(gl.VERTEX_SHADER, VS), fs = mkSh(gl.FRAGMENT_SHADER, FS);
        const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
        if (!vs || !fs || !gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn("leaves: no WebGL", gl.getProgramInfoLog(pr)); draw = null; }
        else {
          gl.useProgram(pr);
          // a 7 × 13 grid per blade, enough to bend it smoothly
          const NX = 7, NY = 13, verts = [], idx = [];
          for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) verts.push(i / (NX - 1) - 0.5, j / (NY - 1) - 0.5);
          for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const q = j * NX + i; idx.push(q, q + 1, q + NX, q + 1, q + NX + 1, q + NX); }
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
          const at = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
          const tex = (img, unit) => {
            const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          };
          tex(atlas, 0); tex(bump, 1);
          const U = {}; ["uRes", "uPos", "uSize", "uRot", "uCell", "uBend", "uShadow", "uTex", "uBump", "uBias", "uAlpha", "uShA", "uHaze", "uFogC", "uSun", "uSunC", "uSky", "uTr"].forEach(n => (U[n] = gl.getUniformLocation(pr, n)));
          gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uBump, 1);
          gl.uniform3fv(U.uSun, [-0.42, -0.72, 0.56]);
          gl.uniform3fv(U.uSunC, dark ? [0.82, 0.86, 1.05] : [1.0, 0.95, 0.85]);
          gl.uniform3fv(U.uSky, dark ? [0.3, 0.32, 0.44] : [0.44, 0.45, 0.5]);
          gl.uniform3fv(U.uTr, dark ? [0.55, 0.6, 0.85] : [1.0, 0.92, 0.62]);
          gl.uniform1f(U.uShA, dark ? 0.3 : 0.085);
          gl.uniform3fv(U.uFogC, dark ? [0.05, 0.06, 0.12] : [0.95, 0.957, 0.972]);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
          const NI = idx.length;
          let dpr = 1;
          const fit = () => { dpr = Math.min(root.classList.contains("lite") ? 1 : 1.75, devicePixelRatio || 1); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); gl.viewport(0, 0, cv.width, cv.height); };
          fit(); addEventListener("resize", fit);
          let wasLite = false;
          const order = [];
          draw = () => {
            if (root.classList.contains("lite") !== wasLite) { wasLite = !wasLite; fit(); }
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(U.uRes, innerWidth, innerHeight);
            order.length = 0; for (const l of L) order.push(l); for (const l of Tm) order.push(l);
            order.sort((a, b) => a.z - b.z);
            for (let pass = 0; pass < 2; pass++) for (const l of order) {
              const fade = l.temp ? clamp(Math.min(l.t / 0.3, (l.life - l.t) / 0.9), 0, 1) : clamp((T - l.fadeAt) / 1.2, 0, 1);
              if (fade <= 0) continue;
              const dn = (l.z + 240) / 480;                       // 0 far … 1 near
              const k = l.kind, col = k % 4, row = (k / 4) | 0;
              gl.uniform2f(U.uPos, l.x, l.y); gl.uniform1f(U.uSize, l.size * DRAW * l.sc);
              gl.uniformMatrix3fv(U.uRot, false, l.R);
              gl.uniform4f(U.uCell, col * 0.125, row * 0.5, 0.125, 0.5);
              gl.uniform4f(U.uBend, l.fold, clamp(l.curl0 + l.load * 0.05, -0.45, 0.55), Math.min(0.7, Math.abs(l.om) * 0.035), T * 7 + l.kind);
              gl.uniform1f(U.uAlpha, fade * (pass === 0 ? 0.4 + dn * 0.6 : 0.9 + dn * 0.1));
              gl.uniform1f(U.uHaze, Math.pow(1 - dn, 1.6) * 0.32);   // far leaves sit back in the mist
              if (pass === 0) {
                // a soft shadow, but never so blurred that the leaf's atlas cell bleeds into a box
                gl.uniform4f(U.uShadow, 0.42, 0.72, 1, (10 + dn * 36) * DRAW);
                gl.uniform1f(U.uBias, clamp(4.4 - Math.log2(CH / (l.size * DRAW * l.sc * dpr)), 0, 2.6));
              }
              else { gl.uniform4f(U.uShadow, 0, 0, 0, 0); gl.uniform1f(U.uBias, dn < 0.58 ? (0.58 - dn) * 3.2 : (dn - 0.58) * 2.4); }
              gl.drawElements(gl.TRIANGLES, NI, gl.UNSIGNED_SHORT, 0);
            }
          };
        }
      }
      if (!draw) {
        // no WebGL: the same physics, drawn flat from the atlas
        if (gl) { const nc = cv.cloneNode(false); cv.replaceWith(nc); cv = nc; }
        const c2 = cv.getContext("2d");
        draw = () => {
          const dpr = Math.min(1.5, devicePixelRatio || 1);
          if (cv.width !== Math.round(innerWidth * dpr)) { cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); }
          c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, cv.width, cv.height);
          for (const l of [...L, ...Tm].sort((a, b) => a.z - b.z)) {
            const R = l.R, s = (l.size * DRAW * l.sc / CH) * dpr, front = R[8] >= 0, col = l.kind % 4, row = (l.kind / 4) | 0;
            c2.globalAlpha = l.temp ? clamp(Math.min(l.t / 0.3, (l.life - l.t) / 0.9), 0, 1) : clamp((T - l.fadeAt) / 1.2, 0, 1);
            c2.setTransform(R[0] * s, R[1] * s, R[3] * s, R[4] * s, l.x * dpr, l.y * dpr);
            c2.drawImage(atlas, col * CW + (front ? 0 : 1024), row * CH, CW, CH, -CW / 2, -CH / 2, CW, CH);
          }
          c2.globalAlpha = 1;
        };
      }
      return { step, draw, burst };
    };


    // a soft, smoky-edged band used to dissolve content where two panels meet
    let bandUrl = "";
    (() => {
      const BW = 600, BH = 300, c = document.createElement("canvas"); c.width = BW; c.height = BH;
      const x = c.getContext("2d"), img = x.createImageData(BW, BH), d = img.data, sm = t => t * t * (3 - 2 * t);
      const grid = n => { const a = new Float32Array((n + 1) * (n + 1)); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return [n, a]; };
      const oct = [grid(3), grid(7), grid(15)];
      const at = ([n, a], u, v) => { const fx = u * n, fy = v * n, ix = Math.min(n - 1, fx | 0), iy = Math.min(n - 1, fy | 0), tx = sm(fx - ix), ty = sm(fy - iy), i = iy * (n + 1) + ix; const top = a[i] + (a[i + 1] - a[i]) * tx, bot = a[i + n + 1] + (a[i + n + 2] - a[i + n + 1]) * tx; return top + (bot - top) * ty; };
      for (let yy = 0; yy < BH; yy++) for (let xx = 0; xx < BW; xx++) {
        const u = (xx / BW) * 3 - 1.5, vv = yy / BH;
        const e = (at(oct[0], 0.5 + u * 0.08, vv) - 0.5) * 0.2 + (at(oct[1], 0.5 + u * 0.15, vv) - 0.5) * 0.09 + (at(oct[2], (u + 1.5) / 3, vv) - 0.5) * 0.06;
        const al = sm(Math.min(1, Math.max(0, (Math.abs(u + e) - 0.035) / 0.24)));
        const k = (yy * BW + xx) * 4; d[k] = d[k + 1] = d[k + 2] = 0; d[k + 3] = al * 255;
      }
      x.putImageData(img, 0, 0);
      c.toBlob(b => { if (b) bandUrl = `url(${URL.createObjectURL(b)})`; });
    })();

    /* --- panels: each one arrives like a ghost, out of the smoke --- */
    const hs = $("#hs"), track = $(".hs-track"), panels = $$(".panel"), railBtns = $$(".rail button"), railFill = $("#rail-fill");
    let hTween = null, hzOn = false, curPanel = -1, trackX = 0;
    $$(".sec-head h2[data-glyph]").forEach(h => (h._chars = splitChars(h)));
    const cH = $("[data-scrub]"); const cChars = splitChars(cH);
    const ghostItems = p => p.classList.contains("p-card")
      ? [$(".card-bar", p), $("h3", p), ...$$("dl > div, .chips, .links", p), $(".viz", p)]
      : $$(".sec-head h2, .sec-head p, .legend, .hint, .more, .tbl, .log li, .contact h2, .contact .wrap > p, .curl, .cta", p);
    panels.forEach(p => { G.set(ghostItems(p), { opacity: 0 }); const c = $(".card", p); if (c) G.set(c, { opacity: 0 }); });
    const lite = () => root.classList.contains("lite");

    function ghostIn(p, axis) {
      if (p.dataset.in) return; p.dataset.in = "1";
      const hz = axis === "x", items = ghostItems(p), from = { opacity: 0, scale: hz ? 1.035 : 1.02 };
      from[axis] = hz ? 110 : 40;
      const card = $(".card", p);
      if (card) G.fromTo(card, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 1.2, ease: "power2.out", clearProps: "transform" });
      G.fromTo(items, from, { opacity: 1, scale: 1, x: 0, y: 0, duration: hz ? 1.5 : 1.1, ease: "power3.out", stagger: hz ? 0.085 : 0.06, delay: 0.1, clearProps: "transform" });
      // the smoke the content forms out of
      const r = p.getBoundingClientRect(), n = lite() ? 12 : 30;
      if (Fog) {}
      else if (axis === "x") Smoke.burst(Math.max(0, r.left - innerWidth * 0.12), 100, Math.min(innerWidth * 1.08, r.left + innerWidth * 0.62), innerHeight - 110, n);
      else Smoke.burst(0, clamp(r.top, 60, innerHeight), innerWidth, clamp(r.top + 520, 120, innerHeight), n);
      // panel extras
      $$(".sec-head h2[data-glyph]", p).forEach(h => scramble(h._chars, { dur: 1200, spread: 0.7, delay: 150 }));
      if (card) {
        const st = $(".r-status", card);
        G.from($$(".bar i", card), { scaleX: 0, duration: 1.2, ease: "expo.out", stagger: 0.08, delay: 0.4 });
        setTimeout(() => scrambleText(st, st.textContent, 500), 300);
      }
      if (p.id === "stack") G.to(".bus-lit", { scaleX: 1, duration: 1.8, ease: "power2.inOut", delay: 0.4 });
      if (p.id === "how") {
        G.to(".log-fill i", { scaleY: 1, duration: 1.6, ease: "power2.inOut", delay: 0.3 });
        $$(".log li", p).forEach((li, i) => setTimeout(() => { li.classList.add("lit"); const c = $("code", li); scrambleText(c, c.textContent, 420); }, 400 + i * 190));
      }
      if (p.id === "contact") G.fromTo(cChars, { opacity: 0.12 }, { opacity: 1, duration: 0.5, stagger: 0.022, ease: "power1.out", delay: 0.35 });
    }

    // where on the page a panel sits, so links and the rail can jump to it
    const panelScroll = el => {
      const st = hTween.scrollTrigger, max = track.scrollWidth - innerWidth;
      return st.start + (Math.min(el.offsetLeft, max) / max) * (st.end - st.start);
    };
    jumpTo = el => {
      const p = el.closest(".panel");
      if (hzOn && p && hTween) { lenis.scrollTo(panelScroll(p), { duration: 1.6 }); return true; }
      return false;
    };
    railBtns.forEach(b => b.addEventListener("click", () => jumpTo(panels[+b.dataset.panel])));

    const mm = G.matchMedia();
    mm.add("(min-width: 861px) and (min-height: 600px)", () => {
      root.classList.add("hz"); hzOn = true;
      const dist = () => track.scrollWidth - innerWidth;
      hTween = G.to(track, {
        x: () => -dist(), ease: "none",
        scrollTrigger: {
          trigger: hs, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.9, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: self => {
            railFill.style.transform = `scaleX(${self.progress})`;
            const x = self.progress * dist(); let cur = 0;
            railBtns.forEach((b, i) => { const on = panels[i].offsetLeft <= x + innerWidth * 0.5; b.classList.toggle("on", on); if (on) cur = i; });
            if (cur !== curPanel) {
              curPanel = cur; railBtns.forEach((b, i) => { b.classList.toggle("cur", i === cur); b.toggleAttribute("aria-current", i === cur); });
              const id = panels[cur].id && panels[cur].id !== "work" ? panels[cur].id : "work";
              navLinks.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + id));
            }
          }
        }
      });
      panels.forEach((p, i) => {
        if (i === 0) ST.create({ trigger: hs, start: "top 65%", once: true, onEnter: () => ghostIn(p, "y") });
        else ST.create({ trigger: p, containerAnimation: hTween, start: "left 72%", once: true, onEnter: () => ghostIn(p, "x") });
        if (i < panels.length - 1) G.to($(".panel-in", p), { opacity: 0.12, x: -160, ease: "none", scrollTrigger: { trigger: p, containerAnimation: hTween, start: "right 85%", end: "right 10%", scrub: true } });
      });
      return () => { root.classList.remove("hz"); hzOn = false; hTween = null; track.style.webkitMaskImage = track.style.maskImage = ""; };
    });
    mm.add("(max-width: 860px), (max-height: 599px)", () => {
      panels.forEach(p => ST.create({ trigger: p, start: "top 80%", once: true, onEnter: () => ghostIn(p, "y") }));
    });

    // smoke follows the scroll. With the shader, it gathers on whichever seam is on screen; without it, sprite puffs stand in
    let fogT = 0, bandIdx = -1, maskKey = "";
    const seamsY = () => hzOn ? [[$(".over"), 1], [$(".foot"), 0.7]] : [[$(".over"), 1], ...panels.slice(1).map(p => [p, 0.6]), [$(".foot"), 0.6]];
    let ySeams = [], seamHz = null;
    const seamTop = new Map(), measureSeams = () => { seamTop.clear(); for (const [el] of ySeams) if (el) seamTop.set(el, el.getBoundingClientRect().top + scrollY); };
    ST.addEventListener("refresh", () => { ySeams = seamsY(); measureSeams(); });
    const setMask = (keep, bx) => {
      const key = keep >= 0.999 || !bandUrl ? "none" : keep.toFixed(2) + "|" + bx;
      if (key === maskKey) return; maskKey = key;
      const img = key === "none" ? "none" : `${bandUrl}, linear-gradient(rgb(0 0 0 / ${keep.toFixed(2)}) 0 0)`;
      track.style.webkitMaskImage = track.style.maskImage = img;
      if (img !== "none") track.style.webkitMaskPosition = track.style.maskPosition = `${bx}px 0, 0 0`;
    };
    G.ticker.add((t, dt) => {
      const v = lenis.velocity || 0, s = Math.min(dt, 50) / 1000;
      const inTrack = hzOn && hTween && hTween.scrollTrigger.isActive;
      if (!Fog) {
        if (inTrack && !lite() && Math.abs(v) > 1.5 && Math.random() < Math.min(0.5, Math.abs(v) / 24)) {
          Smoke.puff(v > 0 ? innerWidth * (0.92 + Math.random() * 0.15) : -innerWidth * 0.05, innerHeight * (0.15 + Math.random() * 0.7), { a: 0.22 + Math.random() * 0.15, r: 60 + Math.random() * 110, life: 1.1 + Math.random() * 0.8, vx: v > 0 ? -1.2 : 1.2 });
        }
        if (inTrack && Math.abs(v) > 0.25) {
          trackX = G.getProperty(track, "x");
          const rate = Math.min(1, Math.abs(v) / (lite() ? 16 : 7));
          for (let i = 1; i < panels.length; i++) {
            const left = panels[i].offsetLeft + trackX;
            if (left < innerWidth * 0.08 || left > innerWidth * 0.98 || Math.random() > rate) continue;
            Smoke.puff(left + (Math.random() - 0.3) * 220, innerHeight * (0.14 + Math.random() * 0.72), { r: 70 + Math.random() * 150, a: 0.38 + Math.random() * 0.3, life: 1.5 + Math.random() * 1.3, vx: (Math.random() - 0.5) * 0.6, vy: -(0.15 + Math.random() * 0.45) });
          }
        }
        Smoke.tick(s, inTrack ? -v * 0.55 : 0, inTrack ? 0 : -v * 0.5);
        return;
      }
      if (seamHz !== hzOn) { seamHz = hzOn; ySeams = seamsY(); measureSeams(); maskKey = ""; }
      fogT += s * (0.07 + Math.min(Math.abs(v), 40) * 0.0065);
      let sx = 0, xx = -1e4, xs = 0, page = scrollY;
      if (hzOn && hTween) {
        const st = hTween.scrollTrigger, W = innerWidth;
        trackX = G.getProperty(track, "x");
        page = scrollY - clamp(scrollY - st.start, 0, st.end - st.start);
        sx = -trackX * 0.5;
        for (let i = 1; i < panels.length; i++) {
          const left = panels[i].offsetLeft + trackX;
          if (left > 0.5 && left < W - 0.5) {
            xs = Math.pow(Math.sin(Math.PI * (left / W)), 0.6) * (0.84 + 0.16 * Math.min(1, Math.abs(v) / 8)); xx = left;
            bandIdx = i; break;
          }
        }
        setMask(1 - xs * 0.97, bandIdx > 0 ? Math.round(panels[bandIdx].offsetLeft - 1.5 * W) : 0);
      }
      let yy = -1e4, ys = 0;
      for (const [el, k] of ySeams) {
        if (!el) continue;
        const top = (seamTop.has(el) ? seamTop.get(el) : el.getBoundingClientRect().top + scrollY) - scrollY;
        if (top > 0 && top < innerHeight) { const sv = Math.pow(Math.sin(Math.PI * top / innerHeight), 0.8) * k; if (sv > ys) { ys = sv; yy = top; } }
      }
      Fog.draw(fogT, sx, page * 0.5, xx, xs, yy, ys);
      const av = Math.abs(v);
      if (av > 1.2) {
        if (xs > 0.3 && Math.random() < Math.min(0.7, av / 22) * xs) Leaves.burst(xx + (Math.random() - 0.5) * innerWidth * 0.14, innerHeight * (0.12 + Math.random() * 0.76), -v * 50, (Math.random() - 0.6) * 90);
        if (ys > 0.3 && Math.random() < Math.min(0.6, av / 24) * ys) Leaves.burst(Math.random() * innerWidth, yy + (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 140, -v * 40);
      }
    });

    // the style switch borrows the wind: a gust that blows every leaf away, and a burst of leaves out of the parting clouds
    const kick = { x: 0, y: 0 };
    hooks.gust = (x, y) => { kick.x = x; kick.y = y; };
    hooks.burst = () => {
      const W = innerWidth, H = innerHeight;
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * 6.283, r = 0.05 + Math.random() * 0.22;
        Leaves.burst(W * (0.5 + Math.cos(a) * r), H * (0.5 + Math.sin(a) * r * 0.8), Math.cos(a) * (320 + Math.random() * 700), Math.sin(a) * (220 + Math.random() * 480) - 160);
      }
      kick.x = 700; kick.y = -350;
    };

    // every scroll is a gust: sideways inside the track, upward everywhere else
    G.ticker.add((t, dt) => {
      const v = lenis.velocity || 0, inTrack = hzOn && hTween && hTween.scrollTrigger.isActive;
      const dk = Math.exp(-Math.min(dt, 50) / 650); kick.x *= dk; kick.y *= dk;
      const sat = (x, m) => m * Math.tanh(x / m);
      Leaves.step(Math.min(dt, 50) / 1000, sat(inTrack ? -v * 58 : Math.sin(t * 1.7) * Math.abs(v) * 9, 1100) + kick.x, sat(inTrack ? -Math.abs(v) * 6 : -v * 46, 950) + kick.y, stickSt);
      Leaves.draw();
    });

    $$(".card").forEach(card => card.addEventListener("pointermove", e => { const r = card.getBoundingClientRect(); card.style.setProperty("--mx", e.clientX - r.left + "px"); card.style.setProperty("--my", e.clientY - r.top + "px"); }));

    /* --- footer: a light sweeps across the wordmark --- */
    G.fromTo(".wordmark", { "--sweep": "140%", yPercent: 20 }, { "--sweep": "50%", yPercent: 0, ease: "none", scrollTrigger: { trigger: ".foot", start: "top bottom", end: "bottom bottom", scrub: true } });

    // while scrolling, the small looping decorations pause so every frame goes to the scroll itself
    let scrollIdle = 0;
    G.ticker.add(() => {
      const moving = Math.abs(lenis.velocity || 0) > 0.4;
      if (moving) { scrollIdle = 0; if (!root.classList.contains("scrolling")) root.classList.add("scrolling"); }
      else if (++scrollIdle === 12) root.classList.remove("scrolling");
    });
    (async () => {
      const cap = ms => new Promise(r => setTimeout(r, ms));
      await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), cap(1500)]);
      if (document.readyState !== "complete") await Promise.race([new Promise(r => addEventListener("load", r, { once: true })), cap(2500)]);
      // the leaf atlas is the heaviest piece of setup: paint it now, while the intro is still and nothing is moving yet
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      try { Leaves = makeLeaves(); } catch (e) { console.warn("leaves:", e); }
      placeWire(); measure(); stick(); ST.refresh();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      markReady();
    })();
  }
}
