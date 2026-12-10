/* A single scroll coordinate drives the entire scene. Geometry is cached on resize;
   pinned positioning, touch scrolling and history restoration remain browser-native. */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const DESKTOP_MEDIA =
  "(min-width: 960px) and (min-height: 620px) and (min-aspect-ratio: 1/1) and (hover: hover) and (pointer: fine)";
const CINEMATIC_MEDIA = DESKTOP_MEDIA + " and (prefers-reduced-motion: no-preference)";
const desktop = matchMedia(DESKTOP_MEDIA);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const fine = matchMedia("(hover: hover) and (pointer: fine)");
/* ---------- Compute Core configuration ----------
   One table describes the whole hero story. With GSAP available it becomes a scrubbed
   master timeline (one tween per segment, named labels per stage); without GSAP the same
   table is evaluated directly from the scroll position, so both paths render identically. */
const STAGES = [
  // name, timeline position, where the chapter rail jumps to
  ["standby", 0, 0],
  ["activation", 0.15, 0.255],
  ["explode", 0.3, 0.5],
  ["architecture", 0.55, 0.715],
  ["reassemble", 0.75, 0.875],
  ["transition", 0.9, 0.97],
];
const stages = STAGES.map(([name, start]) => [name, start]);
// channel: [[start, end, from, to], ...] in timeline progress (0–1); segments run in order
const TRACKS = {
  intro: [[0.13, 0.21, 1, 0]], // hero copy leaves before the activation line arrives
  activate: [[0.15, 0.32, 0, 1]],
  arc: [[0.15, 0.235, 0, 1], [0.235, 0.32, 1, 0]], // camera-like lift during activation
  lightIn: [[0.17, 0.255, 0, 1], [0.255, 0.34, 1, 0]], // the code symbol lights up
  activation: [[0.21, 0.28, 0, 1], [0.47, 0.54, 1, 0]],
  separation: [[0.3, 0.55, 0, 1], [0.76, 0.89, 1, 0]],
  lift: [[0.29, 0.46, 0, 1], [0.815, 0.9, 1, 0]], // top plate
  lower: [[0.37, 0.55, 0, 1], [0.755, 0.855, 1, 0]], // bottom board
  draw0: [[0.55, 0.617, 0, 1], [0.75, 0.8, 1, 0]],
  draw1: [[0.594, 0.661, 0, 1], [0.75, 0.8, 1, 0]],
  draw2: [[0.638, 0.705, 0, 1], [0.75, 0.8, 1, 0]],
  assembly: [[0.76, 0.9, 0, 1]],
  integration: [[0.81, 0.9, 0, 1]],
  lightOut: [[0.82, 0.89, 0, 1], [0.89, 0.96, 1, 0]], // final illumination pulse
  exit: [[0.9, 1, 0, 1]],
};
const HERO = {
  scrub: 0.4, // seconds the scene takes to catch up; Lenis already eases the wheel
  capLift: 20, // % of the chip box the top plate rises
  baseDrop: 17, // % the board drops
  waferRise: 1.2,
  maxPointerTilt: 5, // degrees
};
/* Where the layers' edges sit in the 900×900 artwork, measured from the WebP alpha.
   x, lower edge of the plate above, upper front edge of the plate below. */
const LINKS = {
  high: [ // cap → wafer
    [95, 322, 420], [800, 323, 419], // corner alignment guides
    [205, 397, 489], [300, 455, 542], [600, 454, 541], [695, 398, 484], // traces
  ],
  low: [ // wafer → board
    [95, 461, 567], [800, 460, 569],
    [205, 527, 632], [300, 583, 688], [600, 582, 688], [695, 525, 632],
  ],
};
const smoothstep = (t) => t * t * (3 - 2 * t);
function initialHeroState() {
  const state = { p: 0 };
  for (const [key, segments] of Object.entries(TRACKS)) state[key] = segments[0][2];
  return state;
}
function evaluateHero(p) {
  const state = { p };
  for (const [key, segments] of Object.entries(TRACKS)) {
    let value = segments[0][2];
    for (const [a, b, from, to] of segments)
      if (p >= a) value = from + (to - from) * smoothstep(clamp((p - a) / (b - a)));
    state[key] = value;
  }
  return state;
}
function buildHeroTimeline(state, onUpdate) {
  const tl = gsap.timeline({ paused: true, onUpdate });
  tl.to(state, { p: 1, duration: 1, ease: "none" }, 0);
  for (const [name, start] of STAGES) tl.addLabel(name, start);
  for (const [key, segments] of Object.entries(TRACKS))
    for (const [a, b, from, to] of segments)
      tl.fromTo(state, { [key]: from }, { [key]: to, duration: b - a, ease: smoothstep, immediateRender: false }, a);
  return tl;
}
const clamp = (value) => Math.min(1, Math.max(0, value));
function segment(value, start, end) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}
function put(element, key, value) {
  element.style.setProperty(key, value);
}
function visibleToFocus(element, visible) {
  if (element.inert === visible) element.inert = !visible;
}

function useDesktopScene() {
  const lowPower =
    navigator.connection?.saveData ||
    (navigator.deviceMemory && navigator.deviceMemory <= 2);
  return (
    desktop.matches &&
    !reduced.matches &&
    !lowPower &&
    CSS.supports("position", "sticky")
  );
}
// Reserve the complete scene before the first paint, including on history restoration.
document.documentElement.classList.toggle("cinematic", useDesktopScene());

/* GSAP is only fetched where the cinematic scene runs; phones never download it. */
const GSAP_SOURCES = ["./assets/vendor/gsap.min.js", "./assets/vendor/ScrollTrigger.min.js"];
let gsapRequest = null;
function loadGSAP() {
  if (window.gsap && window.ScrollTrigger) return Promise.resolve(true);
  gsapRequest ||= GSAP_SOURCES.reduce(
    (chain, src) =>
      chain.then(
        () =>
          new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = src;
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
          }),
      ),
    Promise.resolve(),
  ).then(
    () => Boolean(window.gsap && window.ScrollTrigger),
    () => false, // offline or blocked: the native engine keeps running
  );
  return gsapRequest;
}
if (useDesktopScene()) loadGSAP();

/* Smooth scrolling (Lenis, MIT, assets/vendor). It eases mouse-wheel scrolling on desktop,
   so the scrubbed scene glides instead of stepping one wheel notch at a time.
   Touch, keyboard and reduced motion keep the browser's own scrolling. */
const SMOOTH_MEDIA = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
function startSmoothScroll() {
  if (window.portfolioLenis || !matchMedia(SMOOTH_MEDIA).matches) return;
  const script = document.createElement("script");
  script.src = "./assets/vendor/lenis.min.js";
  script.onload = () => {
    if (window.portfolioLenis || !window.Lenis || !matchMedia(SMOOTH_MEDIA).matches) return;
    const lenis = new window.Lenis({
      lerp: 0.11,
      autoRaf: true,
      allowNestedScroll: true, // code panels keep their own scrolling
      stopInertiaOnNavigate: true, // in-page links take over cleanly
    });
    // the scrubbed timeline reads the new position in the same frame
    lenis.on("scroll", () => window.ScrollTrigger?.update());
    window.portfolioLenis = lenis;
    // in-page links glide with the same easing, even when clicked mid-glide
    document.addEventListener("click", (e) => {
      const link = e.target.closest?.('a[href^="#"]');
      if (!link || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const hash = link.getAttribute("href");
      const target = hash === "#top" ? 0 : document.getElementById(hash.slice(1));
      if (target === null) return;
      if (e.detail === 0) {
        // keyboard: let the browser move focus with the jump, just stop the glide first
        lenis.stop();
        requestAnimationFrame(() => lenis.start());
        return;
      }
      e.preventDefault();
      if (location.hash !== hash) history.pushState(null, "", hash);
      lenis.scrollTo(target, { duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4) });
    });
  };
  document.head.append(script);
}
startSmoothScroll();
/* One way to glide to a position, so a programmatic scroll never fights the wheel easing. */
function glideTo(top) {
  const lenis = window.portfolioLenis;
  if (lenis && !reduced.matches) lenis.scrollTo(top, { duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else scrollTo({ top, behavior: reduced.matches ? "auto" : "smooth" });
}
window.portfolioGlideTo = glideTo;

function mount() {
  const lifetime = new AbortController();
  const listen = (el, event, fn, options = {}) =>
    el.addEventListener(event, fn, { ...options, signal: lifetime.signal });
  const html = document.documentElement;
  const hero = $(".hero"),
    scene = $(".scene"),
    copy = $(".hero-copy");
  const camera = $(".camera"),
    tilt = $(".chip-tilt"),
    hardware = $(".hardware");
  const labels = $$(".annotation"),
    leaders = $$(".leaders path"),
    terminals = $$(".leaders circle");
  const guides = $$(".guides path"),
    pulses = $$(".signal path"),
    output = $(".output-trace");
  const linkLayers = ["high", "low"].map((gap) => ({
    gap,
    svg: $(`.core-links.gap-${gap}`),
    paths: $$(`.core-links.gap-${gap} path`),
  }));
  const nav = $$(".header nav a").map((link) => ({
    link,
    section: $(link.hash),
  }));
  const chapterStops = $$(".chapter-stops button"),
    progressBar = $(".page-progress");
  const navHeight = $(".header"),
    pointerQuery = () => fine.matches && !reduced.matches;
  let geometry,
    cinematic,
    frame = 0,
    resizePending = true,
    previous = -1,
    selected = "",
    hovered = "";
  let inspectorOpen = false;
  const observers = [];
  let cardAnimation;

  function refreshInspection() {
    const active = cinematic && !inspectorOpen ? "" : hovered || selected;
    scene.dataset.inspect = active;
    for (const label of labels) {
      label.toggleAttribute("data-current", active === label.dataset.layer);
      $("button", label).setAttribute(
        "aria-pressed",
        String(selected === label.dataset.layer),
      );
    }
  }
  for (const label of labels) {
    const button = $("button", label);
    button.disabled = false;
    listen(button, "click", () => {
      selected = selected === label.dataset.layer ? "" : label.dataset.layer;
      hovered = "";
      refreshInspection();
    });
    listen(label, "pointerenter", (e) => {
      if (pointerQuery() && e.pointerType !== "touch") {
        hovered = label.dataset.layer;
        refreshInspection();
      }
    });
    listen(label, "pointerleave", () => {
      hovered = "";
      refreshInspection();
    });
    listen(button, "focus", () => {
      if (button.matches(":focus-visible")) {
        hovered = label.dataset.layer;
        refreshInspection();
      }
    });
    listen(button, "blur", () => {
      hovered = "";
      refreshInspection();
    });
  }

  const entries = $$(".entry");
  const reader = $(".source-reader");
  const editorial = matchMedia("(min-width: 900px) and (min-height: 620px)");
  let displayedEntry = -1;
  let markedLine = -1;
  const sourcePages = entries.map((entry) => {
    const excerpt = $(".excerpt", entry).cloneNode(true);
    const start = Number(entry.dataset.line);
    $$("code > span", excerpt).forEach((line, i) => {
      line.dataset.line = start + i;
    });
    return excerpt;
  });
  function renderNotebook(y) {
    if (
      !geometry.showReader ||
      y + innerHeight < geometry.entryStarts[0] ||
      y > geometry.noteEnd
    )
      return;
    const marker = y + innerHeight * 0.5;
    const starts = geometry.entryStarts;
    let index = 0;
    while (index + 1 < starts.length && marker >= starts[index + 1]) index++;
    const end = starts[index + 1] ?? geometry.noteEnd;
    const fraction = clamp(
      (marker - starts[index]) / Math.max(1, end - starts[index]),
    );
    if (displayedEntry !== index) {
      displayedEntry = index;
      entries.forEach((entry, i) =>
        entry.toggleAttribute("data-reading", i === index),
      );
      $(".reader-file", reader).textContent = entries[index].dataset.file;
      $(".reader-content", reader).replaceChildren(sourcePages[index]);
      markedLine = -1;
    }
    const lines = sourcePages[index].firstElementChild.children;
    const current = Math.min(
      lines.length - 1,
      Math.floor(fraction * lines.length),
    );
    if (current !== markedLine) {
      for (const line of lines)
        line.toggleAttribute("data-highlight", line === lines[current]);
      markedLine = current;
    }
    put(reader, "--reading", fraction);
  }

  for (const stop of chapterStops) {
    listen(stop, "click", () => {
      if (!cinematic || !geometry) return;
      glideTo(
        geometry.start +
          (STAGES.find(([name]) => name === stop.dataset.name)?.[2] ??
            Number(stop.dataset.seek)) *
            geometry.length,
      );
    });
  }
  function measure() {
    cinematic = useDesktopScene();
    html.classList.toggle("cinematic", cinematic);
    html.classList.add("js");
    const showReader = editorial.matches && !reduced.matches;
    html.classList.toggle("has-reader", showReader);
    const height = scene.offsetHeight,
      width = scene.clientWidth,
      header = navHeight.offsetHeight;
    const start = hero.getBoundingClientRect().top + scrollY - header;
    geometry = {
      height,
      width,
      start,
      header,
      chip: camera.offsetWidth,
      length: Math.max(1, hero.offsetHeight - height),
      total: Math.max(1, html.scrollHeight - innerHeight),
      showReader,
      entryStarts: entries.map(
        (entry) => entry.getBoundingClientRect().top + scrollY,
      ),
      noteEnd: $("#notes").getBoundingClientRect().bottom + scrollY,
      visuals: $$(".study-visual,.books-visual").map((el) => ({
        el,
        top: el.getBoundingClientRect().top + scrollY,
        height: el.offsetHeight,
      })),
      labelY: labels.map((label) => label.offsetTop),
      labelWidth: labels[0].offsetWidth,
      sections: nav.map(
        ({ section }) => scrollY + section.getBoundingClientRect().top,
      ),
      compactStart: $(".module").getBoundingClientRect().top + scrollY,
    };
    camera.style.removeProperty("--dial-angle");
    hardware.style.removeProperty("--cap-y");
    hardware.style.removeProperty("--base-y");
    if (!cinematic) {
      visibleToFocus(copy, true);
      for (const label of labels) visibleToFocus(label, true);
      inspectorOpen = true;
      scene.removeAttribute("data-stage");
      $(".activation").setAttribute("aria-hidden", "true");
      $(".integration").setAttribute("aria-hidden", "true");
      scene.removeAttribute("style");
      for (const key in painted) delete painted[key];
    }
    previous = -1;
    refreshInspection();
  }

  function drawWires(lift, lower, zoom, travel, rise, draw, exit) {
    const { width: w, height: h, chip, labelY, labelWidth } = geometry;
    const x = w / 2 + travel,
      y = h * 0.47 + rise,
      size = chip * zoom,
      upperGap = size * 0.18 * lift,
      lowerGap = size * 0.155 * lower;
    const points = [
      [x - size * 0.24, y - size * 0.23 - upperGap],
      [x + size * 0.31, y + size * 0.035],
      [x - size * 0.25, y + size * 0.18 + lowerGap],
    ];
    for (let i = 0; i < 3; i++) {
      const [px, py] = points[i],
        right = i === 1;
      const endX = right ? w - labelWidth : labelWidth,
        endY = labelY[i] + 0.5;
      const elbow = px + (endX - px) * 0.44;
      leaders[i].setAttribute(
        "d",
        `M${px} ${py}H${elbow}L${elbow + (endX - px) * 0.22} ${endY}H${endX}`,
      );
      put(leaders[i], "--draw", 1 - draw[i]);
      terminals[i].setAttribute("cx", px);
      terminals[i].setAttribute("cy", py);
      terminals[i].style.opacity = draw[i];
    }
    for (let i = 0; i < 2; i++) {
      const gx = x + (i ? 1 : -1) * size * 0.355;
      const d = `M${gx} ${y - size * 0.1 - upperGap}v${size * 0.06 + upperGap}m0 ${size * 0.09}v${size * 0.07 + lowerGap}`;
      guides[i].setAttribute("d", d);
      pulses[i].setAttribute("d", d);
    }
    output.setAttribute(
      "d",
      `M${x} ${y + size * 0.44}v${h * 0.085}l${-w * 0.055} ${h * 0.055}V${h}`,
    );
    put(output, "--output", 1 - exit);
  }

  /* Compact (phone, tablet, reduced motion): no pin, a gentle opening as the chip passes. */
  function renderCompact(p) {
    if (p === previous) return;
    previous = p;
    const motion = reduced.matches ? 0 : p;
    put(hardware, "--cap-y", -2 - 9 * segment(motion, 0.1, 0.69) + "%");
    put(hardware, "--base-y", 2 + 7 * segment(motion, 0.35, 0.9) + "%");
    put(camera, "--dial-angle", motion * 22 + "deg");
  }

  /* Guides and traces live inside .hardware, so they share the chip's own transforms. */
  function drawLinks(capOff, waferOff, baseOff, strength) {
    const offsets = { high: [capOff, waferOff], low: [waferOff, baseOff] };
    for (const { gap, svg, paths } of linkLayers) {
      if (!svg) continue;
      const [top, bottom] = offsets[gap];
      svg.style.opacity = strength;
      if (strength < 0.01) continue;
      LINKS[gap].forEach(([x, y1, y2], i) => {
        const a = y1 + top,
          b = y2 + bottom;
        if (i < 2) paths[i].setAttribute("d", `M${x} ${a}V${b}`);
        else {
          // a short circuit-style jog halfway down, along the isometric slope
          const mid = a + (b - a) * 0.5,
            dx = x < 450 ? 12 : -12;
          const d = `M${x} ${a}V${mid - 4}l${dx} 7V${b}`;
          paths[i].setAttribute("d", d);
          paths[i + 4].setAttribute("d", d);
        }
      });
    }
  }

  const painted = {};
  const activationCopy = $(".activation"),
    integrationCopy = $(".integration");
  const setHidden = (el, hidden) => {
    if (el.getAttribute("aria-hidden") !== String(hidden))
      el.setAttribute("aria-hidden", String(hidden));
  };
  /* Cinematic: paints one hero state. The only code that writes the scene's variables. */
  function paintHero(s) {
    if (!geometry || !cinematic) return;
    const p = s.p;
    const stageIndex = stages.findLastIndex(([, start]) => p >= start);
    const [stage, start] = stages[stageIndex];
    const next = stages[stageIndex + 1]?.[1] ?? 1;
    const chapterProgress = Math.min(
      1,
      (stageIndex + clamp((p - start) / (next - start))) / (stages.length - 1),
    );
    const { activate, separation, assembly, exit, lift, lower, arc, intro, activation } = s;
    const travel = geometry.width * (0.25 * (1 - activate) + 0.17 * assembly);
    const zoom =
      1.18 + 0.065 * activate + 0.035 * arc - 0.17 * separation - 0.31 * exit;
    const integration = s.integration * (1 - 0.35 * exit);
    const draw = [s.draw0, s.draw1, s.draw2];
    const visible = draw.some((n) => n > 0.65);
    if (inspectorOpen !== visible) {
      inspectorOpen = visible;
      hovered = "";
      selected = "";
      refreshInspection();
    }
    visibleToFocus(copy, intro > 0.15);
    labels.forEach((label, i) => {
      put(label, "--label", draw[i]);
      visibleToFocus(label, draw[i] > 0.65);
    });
    setHidden(activationCopy, activation < 0.35);
    setHidden(integrationCopy, integration < 0.35);
    const style = {
      "--travel": travel + "px",
      "--zoom": zoom,
      "--pitch": -2.4 * activate + 2.4 * assembly + "deg",
      "--copy": intro,
      "--copy-rise": 24 * (1 - intro) + "px",
      "--field-x": (travel / geometry.width) * 75 + "%",
      "--grid": activate * (1 - exit),
      "--cap-y": -HERO.capLift * lift + "%",
      "--base-y": HERO.baseDrop * lower + "%",
      "--wafer-y": -HERO.waferRise * separation + "%",
      "--cap-angle": -2.1 * lift + 0.9 * lower + "deg",
      "--roll": -3 * arc + 1.6 * (lift - lower) + "deg",
      "--arc-lift": -geometry.chip * 0.055 * arc + "px",
      "--dial-angle": activate * 25 + separation * 22 + assembly * 16 + "deg",
      "--dial-ink": 0.68 - 0.43 * separation - 0.17 * exit,
      "--exit": exit,
      "--lift": lift,
      "--wafer-bright": 1 + 0.14 * separation,
      "--guide": separation * 0.83,
      "--packet": 1 - ((p * 4) % 1),
      "--light": s.lightIn + 0.8 * s.lightOut,
      "--symbol-shift": -geometry.chip * 0.18 * lift + "px",
      "--presence": 1 - 0.33 * exit,
      "--activation": activation,
      "--act-mask": (1 - activation) * 100 + "%",
      "--integration": integration,
      "--int-mask": (1 - s.integration) * 100 + "%",
      "--playhead": chapterProgress,
    };
    // only touch variables that changed: fewer style invalidations per frame
    for (const key in style) {
      const value = String(style[key]);
      if (painted[key] !== value) put(scene, key, (painted[key] = value));
    }
    if (scene.dataset.stage !== stage) {
      scene.dataset.stage = stage;
      for (const stop of chapterStops) {
        if (stop.dataset.name === stage)
          stop.setAttribute("aria-current", "step");
        else stop.removeAttribute("aria-current");
      }
      if (stage !== "standby") resetTilt();
    }
    drawWires(lift, lower, zoom, travel, -geometry.chip * 0.055 * arc, draw, exit);
    drawLinks(
      -HERO.capLift * lift * 9,
      -HERO.waferRise * separation * 9,
      HERO.baseDrop * lower * 9,
      separation,
    );
  }

  /* ---------- engine: GSAP master timeline, or the same table read from scrollY ---------- */
  const heroStart = () =>
    hero.getBoundingClientRect().top + scrollY - navHeight.offsetHeight;
  const heroLength = () => Math.max(1, hero.offsetHeight - scene.offsetHeight);
  let master = null; // { tl, trigger, state } while the GSAP engine owns the scene
  html.dataset.heroEngine = "native";
  const gsapReady = () => Boolean(window.gsap && window.ScrollTrigger);
  let media = null;
  function startMaster() {
    if (media || !gsapReady() || lifetime.signal.aborted) return;
    gsap.registerPlugin(ScrollTrigger);
    media = gsap.matchMedia();
    // the same conditions as useDesktopScene(); matchMedia reverts the timeline when they stop matching
    media.add(CINEMATIC_MEDIA, () => {
      if (!useDesktopScene()) return;
      measure();
      resizePending = false;
      const state = initialHeroState();
      const tl = buildHeroTimeline(state, () => paintHero(state));
      const trigger = ScrollTrigger.create({
        trigger: hero,
        start: heroStart,
        end: () => heroStart() + heroLength(),
        scrub: HERO.scrub,
        animation: tl,
        invalidateOnRefresh: true,
        // a refresh can jump the timeline without firing onUpdate (e.g. reloading mid-scene)
        onRefresh: () => paintHero(state),
      });
      master = { tl, trigger, state };
      html.dataset.heroEngine = "gsap";
      paintHero(state);
      return () => {
        trigger.kill();
        tl.kill();
        master = null;
        previous = -1;
        html.dataset.heroEngine = "native";
      };
    });
  }
  const requestMaster = () => {
    if (useDesktopScene()) loadGSAP().then((ready) => ready && startMaster());
  };
  requestMaster();

  function tick() {
    frame = 0;
    if (document.hidden) return;
    if (resizePending) {
      measure();
      resizePending = false;
      if (master) {
        // layout or fonts changed: re-measure the trigger, then repaint at the same progress
        ScrollTrigger.refresh();
        paintHero(master.state);
      }
    }
    const y = scrollY,
      g = geometry;
    if (!cinematic)
      renderCompact(
        clamp((y + innerHeight * 0.7 - g.compactStart) / Math.max(1, g.chip)),
      );
    else if (!master) {
      // native fallback: no GSAP, or GSAP failed to load
      const p = clamp((y - g.start) / g.length);
      if (p !== previous) paintHero(evaluateHero((previous = p)));
    }
    renderNotebook(y);
    if (!reduced.matches) {
      for (const { el, top, height } of g.visuals) {
        if (y + innerHeight >= top - 50 && y <= top + height + 50) {
          const reveal = segment(
            y + innerHeight,
            top,
            top + Math.min(height * 0.85, innerHeight * 0.48),
          );
          put(el, "--unfold", 1 - reveal);
        }
      }
    }
    put(progressBar, "--read", clamp(y / g.total));
    const marker = y + g.header + 42;
    let active = -1;
    g.sections.forEach((start, i) => {
      if (marker >= start) active = i;
    });
    if (y >= g.total - 2) {
      const target = nav.findIndex(({ link }) => link.hash === location.hash);
      active =
        target >= 0 &&
        g.sections[target] >= y - 2 &&
        g.sections[target] < y + innerHeight
          ? target
          : nav.length - 1;
    }
    nav.forEach(({ link }, i) => {
      if (i === active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function refresh() {
    resizePending = true;
    schedule();
  }
  function resetTilt() {
    put(tilt, "--tilt-x", "0deg");
    put(tilt, "--tilt-y", "0deg");
  }
  listen(camera, "pointermove", (e) => {
    if (
      !pointerQuery() ||
      e.pointerType === "touch" ||
      (cinematic && scene.dataset.stage !== "standby")
    )
      return;
    const r = camera.getBoundingClientRect();
    put(tilt, "--tilt-y", ((e.clientX - r.left) / r.width - 0.5) * 9 + "deg");
    put(tilt, "--tilt-x", ((e.clientY - r.top) / r.height - 0.5) * -9 + "deg");
  });
  listen(camera, "pointerleave", resetTilt);
  const primary = $(".primary");
  listen(primary, "pointermove", (e) => {
    if (!pointerQuery() || e.pointerType === "touch") return;
    const r = primary.getBoundingClientRect();
    put(primary, "--mx", ((e.clientX - r.left) / r.width - 0.5) * 6 + "px");
    put(primary, "--my", ((e.clientY - r.top) / r.height - 0.5) * 5 + "px");
  });
  listen(primary, "pointerleave", () => {
    put(primary, "--mx", "0px");
    put(primary, "--my", "0px");
  });

  const flip = $("#flip"),
    face = $(".flash-content");
  let answer = flip.dataset.side === "answer";
  flip.hidden = false;
  listen(flip, "click", () => {
    answer = !answer;
    flip.dataset.side = answer ? "answer" : "question";
    $("#card-side").textContent = answer ? "Sample answer" : "Sample question";
    $("#card-text").textContent = answer
      ? "The question and relevant text from the PDF."
      : "What gives an AI tutor context?";
    $(".btn-label", flip).textContent = answer ? "Show question" : "Reveal answer";
    cardAnimation?.cancel();
    if (!reduced.matches)
      // the new side turns into view, like a card being flipped toward you
      cardAnimation = face.animate(
        [
          { opacity: 0, transform: "perspective(700px) rotateX(-72deg)", transformOrigin: "50% 0" },
          { opacity: 1, transform: "perspective(700px) rotateX(0deg)", transformOrigin: "50% 0" },
        ],
        { duration: 420, easing: "cubic-bezier(.2,.75,.25,1)" },
      );
  });
  /* Sentinel: an illustration of the circuit breaker's states, not a live request.
     healthy (closed) → failed (open, backup serving) → probing (half-open) → restored (closed) */
  const route = $("#route"),
    sentinel = $(".sentinel-visual");
  const SENTINEL = {
    healthy: ["Circuit closed", "Healthy", "Standby", "Primary healthy · Backup on standby"],
    failed: ["Circuit open", "Timed out", "Serving", "Primary failed · Backup serving"],
    probing: ["Half-open · trial request", "Probing", "Serving", "Primary recovering · Trial request sent"],
    restored: ["Circuit closed", "Restored", "Standby", "Primary restored · Backup on standby"],
  };
  let probeTimer = 0;
  function setSentinel(state) {
    const [breaker, primary, backup, status] = SENTINEL[state];
    sentinel.dataset.state = state;
    sentinel.classList.toggle("failed", state === "failed" || state === "probing");
    $(".breaker span", sentinel).textContent = breaker;
    $(".ep-primary small", sentinel).textContent = primary;
    $(".ep-backup small", sentinel).textContent = backup;
    $("#route-state").textContent = status;
  }
  route.hidden = false;
  listen(route, "click", () => {
    clearTimeout(probeTimer);
    const failing = !["failed", "probing"].includes(sentinel.dataset.state);
    route.setAttribute("aria-pressed", String(failing));
    $(".btn-label", route).textContent = failing ? "Restore primary" : "Simulate failover";
    if (failing) return setSentinel("failed");
    // recovery goes through the half-open state first, as Sentinel's breaker does
    setSentinel(reduced.matches ? "restored" : "probing");
    if (!reduced.matches)
      probeTimer = setTimeout(() => setSentinel("restored"), 900);
  });

  /* Buttons: orchid while pressed and briefly after, plus a ripple from the click point. */
  const PRESS_MS = 650;
  listen(document, "pointerdown", (e) => {
    const button = e.target.closest?.(
      ".primary, .profile, .flash-card #flip, .sentinel-visual #route",
    );
    if (!button || e.button > 0) return;
    const r = button.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    ripple.setAttribute("aria-hidden", "true");
    const size = Math.hypot(r.width, r.height) * 2;
    ripple.style.cssText = `--rx:${e.clientX - r.left}px;--ry:${e.clientY - r.top}px;--rs:${size}px`;
    button.append(ripple);
    setTimeout(() => ripple.remove(), PRESS_MS + 50);
  });
  listen(document, "click", (e) => {
    const button = e.target.closest?.(
      ".primary, .profile, .flash-card #flip, .sentinel-visual #route",
    );
    if (!button) return;
    button.classList.add("is-pressed");
    clearTimeout(button._pressTimer);
    button._pressTimer = setTimeout(() => button.classList.remove("is-pressed"), PRESS_MS);
  });

  if ("IntersectionObserver" in window) {
    const visibility = new IntersectionObserver((entries) =>
      entries.forEach((e) => {
        e.target.classList.toggle("on-screen", e.isIntersecting);
        if (e.target === scene)
          scene.classList.toggle("in-view", e.isIntersecting);
      }),
    );
    for (const element of [scene, ...$$(".project")])
      visibility.observe(element);
    const entrance = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("reveal");
            entrance.unobserve(e.target);
          }
        }),
      { threshold: 0.07 },
    );
    for (const el of $$(".project,.stack-grid>a,.about,.work-heading"))
      entrance.observe(el);
    observers.push(entrance, visibility);
  }
  listen(window, "scroll", schedule, { passive: true });
  listen(window, "resize", refresh);
  for (const mq of [desktop, reduced, fine, editorial])
    listen(mq, "change", () => {
      resetTilt();
      refresh();
      requestMaster(); // e.g. a window widened past the desktop breakpoint
    });
  if ("ResizeObserver" in window) {
    const sizes = new ResizeObserver(refresh);
    for (const el of [document.body, scene, navHeight]) sizes.observe(el);
    observers.push(sizes);
  }
  if (document.fonts) listen(document.fonts, "loadingdone", refresh);
  listen(document, "visibilitychange", () => {
    html.classList.toggle("paused", document.hidden);
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else refresh();
  });
  tick();
  return () => {
    lifetime.abort();
    media?.revert();
    cancelAnimationFrame(frame);
    observers.forEach((o) => o.disconnect());
    cardAnimation?.cancel();
    clearTimeout(probeTimer);
  };
}
let unmount;
document.addEventListener(
  "DOMContentLoaded",
  () => {
    unmount = mount();
  },
  { once: true },
);
window.addEventListener("pagehide", () => unmount?.());
window.addEventListener("pageshow", (event) => {
  if (event.persisted) unmount = mount();
});
