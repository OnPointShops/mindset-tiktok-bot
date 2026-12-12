/* Explosionszeichnung des Automaten.
   Die Bauteile sind eigene Zeichnungen (keine Produktbilder, keine Sorten: Werbeverbot § 19 TabakerzG).
   Beim Scrollen fliegen sie in 3D zusammen, gestaffelt wie bei einer echten Montage:
   erst Rückwand und Gehäuse, dann Isolierung, Fächer, Technik, zuletzt Tür, Kartenleser und Schloss.
   Ohne Bewegung (prefers-reduced-motion) steht der Automat fertig montiert da. */
(() => {
  const sec = document.getElementById("aufbau");
  if (!sec) return;
  const scene = sec.querySelector(".xpl-scene"), legend = [...sec.querySelectorAll(".xpl-legend li")];
  const hud = sec.querySelector(".xpl-hud b"), hudName = sec.querySelector(".xpl-hud span");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Zeichnungen ---------- */
  const W = 300, H = 420;
  const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${inner}</svg>`;
  const steel = `<defs><linearGradient id="st" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#3a3b40"/><stop offset=".5" stop-color="#25262a"/><stop offset="1" stop-color="#17181b"/></linearGradient>
    <linearGradient id="wf" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f4f4f5"/><stop offset=".6" stop-color="#dcdcdf"/><stop offset="1" stop-color="#c6c6ca"/></linearGradient>
    <pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="rgba(255,45,122,.08)"/><path d="M0 0V10" stroke="rgba(255,45,122,.45)" stroke-width="2"/></pattern>
    <pattern id="perf" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#9a9ca2"/><circle cx="3" cy="3" r="1.3" fill="#4a4c52"/></pattern></defs>`;

  const back = svg(W, H, `${steel}<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="6" fill="url(#st)" stroke="#55565c"/>
    ${[[40, 50], [260, 50], [40, 370], [260, 370]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#0d0d0f" stroke="#6a6b70"/>`).join("")}
    <path d="M30 210H270" stroke="#44454a" stroke-width="2" stroke-dasharray="6 6"/>`);

  const iso = svg(W - 24, H - 24, `<rect x="1" y="1" width="${W - 26}" height="${H - 26}" rx="4" fill="url(#hatch)" stroke="rgba(255,45,122,.6)"/>`);

  const coil = (x, y) => `<g transform="translate(${x} ${y})">${[0, 6, 12, 18, 24].map((d) => `<ellipse cx="${d}" cy="0" rx="3" ry="9" fill="none" stroke="#b9bbc2" stroke-width="1.6"/>`).join("")}</g>`;
  const tint = ["#3b3c42", "#4a4b52", "#ff2d7a", "#2f3036", "#55565d"];
  const rack = svg(W - 30, H - 30, `<rect x="1" y="1" width="${W - 32}" height="${H - 32}" rx="4" fill="#111215" stroke="#3e3f45"/>
    ${[0, 1, 2, 3, 4].map((r) => {
      const y = 22 + r * 66;
      return `<rect x="10" y="${y + 40}" width="170" height="6" fill="#2b2c31"/>` +
        [0, 1, 2, 3].map((c) => `<rect x="${16 + c * 41}" y="${y + 8}" width="30" height="30" rx="3" fill="${tint[(r + c) % 5]}" opacity="${(r + c) % 5 === 2 ? .85 : 1}"/>` + coil(18 + c * 41, y + 40)).join("");
    }).join("")}
    <rect x="190" y="12" width="68" height="${H - 56}" rx="3" fill="#18191d" stroke="#2f3036" stroke-dasharray="4 4"/>`);

  const board = svg(64, 46, `<rect x="1" y="1" width="62" height="44" rx="3" fill="#0f5b3a" stroke="#1d8a58"/><rect x="22" y="12" width="20" height="20" fill="#111" stroke="#444"/>
    <rect x="6" y="6" width="10" height="6" fill="#c9c9c9"/><rect x="48" y="30" width="10" height="10" fill="#222"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${8 + i * 9} 44V36" stroke="#d4af37" stroke-width="1.5"/>`).join("")}<path d="M16 9H22M42 22H54" stroke="#7fe0b0" stroke-width=".8"/>`);
  const psu = svg(64, 40, `<rect x="1" y="1" width="62" height="38" rx="3" fill="url(#perf)" stroke="#c4c6cc"/><rect x="4" y="28" width="56" height="8" fill="#26272b"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${9 + i * 8}" cy="32" r="2" fill="#c4c6cc"/>`).join("")}`);
  const cash = svg(64, 50, `<rect x="1" y="1" width="62" height="48" rx="4" fill="#1b1c20" stroke="#4b4c52"/><rect x="8" y="8" width="22" height="16" rx="2" fill="#2d2e33"/><rect x="34" y="8" width="22" height="16" rx="2" fill="#2d2e33"/>
    <rect x="8" y="28" width="48" height="14" rx="2" fill="#2d2e33"/><circle cx="14" cy="35" r="4" fill="#9fa1a8"/><circle cx="24" cy="35" r="4" fill="#c7a44a"/><circle cx="34" cy="35" r="4" fill="#9fa1a8"/>`);

  const door = svg(W, H, `${steel}<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="8" fill="url(#wf)" stroke="#a9a9ae"/>
    <rect x="16" y="28" width="178" height="272" rx="6" fill="#08080a"/>
    <g class="xpl-neon"><circle cx="105" cy="150" r="70" fill="none" stroke="#ff2d7a" stroke-width="3" opacity=".9"/>
      <path d="M78 123L132 177M132 123L78 177" stroke="#ff2d7a" stroke-width="12" stroke-linecap="round"/></g>
    <g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" transform="translate(54 244) scale(.176)">
      <path d="M14 20 L58 100 L102 20"/><path stroke="#FF2D7A" d="M126 20 L206 100 M206 20 L126 100"/><path d="M238 100 V20 H302 a20 20 0 0 1 0 40 H238 M302 60 h4 a20 20 0 0 1 0 40 H238"/>
      <path d="M424 20 H366 a20 20 0 0 0 -20 20 V80 a20 20 0 0 0 20 20 H424 M352 60 H412"/><path d="M564 20 H478 a20 20 0 0 0 0 40 H544 a20 20 0 0 1 0 40 H458"/></g>
    <text x="105" y="286" text-anchor="middle" font-family="Montserrat,sans-serif" font-size="9" font-weight="700" letter-spacing="3" fill="#8a8a90">24/7 · 18+</text>
    <rect x="206" y="28" width="78" height="40" rx="4" fill="#0c0d10" stroke="#55565c"/><text class="xpl-screen" x="245" y="53" text-anchor="middle" font-family="Montserrat,sans-serif" font-size="9" font-weight="700" fill="#3a3b40">AUS</text>
    <rect x="214" y="82" width="62" height="40" rx="5" fill="#1a1b1f" opacity=".25" stroke="#8a8b90" stroke-dasharray="3 3"/>
    <rect x="214" y="132" width="26" height="8" rx="2" fill="#2a2b30"/><circle cx="262" cy="136" r="8" fill="#c8c9cd" stroke="#77787d"/><rect x="258" y="135" width="8" height="2" fill="#333"/>
    <rect x="212" y="150" width="66" height="14" rx="3" fill="#1d1e22"/><rect x="218" y="156" width="54" height="2" fill="#555"/>
    ${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => `<rect x="${214 + c * 22}" y="${176 + r * 20}" width="18" height="14" rx="3" fill="#2a2b30"/><rect x="${217 + c * 22}" y="${181 + r * 20}" width="12" height="3" rx="1" class="xpl-key" fill="#55565c"/>`).join("")).join("")}
    <rect x="40" y="318" width="130" height="62" rx="6" fill="#0d0d10" stroke="#8a8b90"/><rect x="48" y="326" width="114" height="20" rx="3" fill="#1e1f23"/>
    <rect x="214" y="318" width="62" height="34" rx="4" fill="#1a1b1f" opacity=".25" stroke="#8a8b90" stroke-dasharray="3 3"/>
    <circle class="xpl-led" cx="270" cy="392" r="4" fill="#5a1d2c"/>`);
  const reader = svg(62, 40, `<rect x="1" y="1" width="60" height="38" rx="5" fill="#111216" stroke="#ff2d7a"/><g fill="none" stroke="#ff2d7a" stroke-width="2.4" stroke-linecap="round"><path d="M24 12a12 12 0 0 1 0 16"/><path d="M30 8a18 18 0 0 1 0 24"/><path d="M36 4a24 24 0 0 1 0 32"/></g><circle cx="17" cy="20" r="3" fill="#ff2d7a"/>`);
  const lock = svg(62, 34, `<rect x="1" y="1" width="60" height="32" rx="6" fill="#1c1d21" stroke="#55565c"/><circle cx="31" cy="17" r="11" fill="#c9cace" stroke="#8b8c91"/><rect x="29" y="9" width="4" height="16" rx="1" fill="#44454a"/>`);

  /* ---------- Teile: Endlage (x, y, z) und Explosionsversatz (dx, dy, dz), Zeitfenster [start, ende] ---------- */
  const T = [
    { k: "back", html: back, w: W, h: H, x: 0, y: 0, z: 0, d: [-170, 0, -180], t: [0, .18] },
    { k: "case", w: W, h: H, x: 0, y: 0, z: 0, d: [-90, 0, -90], t: [.04, .26] },
    { k: "iso", html: iso, w: W - 24, h: H - 24, x: 12, y: 12, z: 8, d: [-30, -20, 40], t: [.14, .36] },
    { k: "rack", html: rack, w: W - 30, h: H - 30, x: 15, y: 15, z: 36, d: [40, 0, 140], t: [.24, .48] },
    { k: "board", html: board, w: 64, h: 46, x: 212, y: 40, z: 44, d: [230, -160, 120], t: [.36, .58] },
    { k: "psu", html: psu, w: 64, h: 40, x: 212, y: 160, z: 44, d: [270, -20, 160], t: [.42, .62] },
    { k: "cash", html: cash, w: 64, h: 50, x: 212, y: 300, z: 44, d: [240, 160, 130], t: [.48, .68] },
    { k: "door", html: door, w: W, h: H, x: 0, y: 0, z: 100, d: [200, 0, 330], t: [.58, .84] },
    { k: "reader", html: reader, w: 62, h: 40, x: 214, y: 82, z: 103, d: [-260, -150, 260], t: [.72, .9] },
    { k: "lock", html: lock, w: 62, h: 34, x: 214, y: 318, z: 103, d: [-240, 170, 240], t: [.76, .94] },
  ];
  const caseBox = () => {
    const D = 100, s = "#26272b";
    return `<div class="f" style="width:${D}px;height:${H}px;transform:translateX(-${D / 2}px) rotateY(-90deg) translateZ(${D / 2}px);left:0;background:linear-gradient(90deg,#1c1d21,${s})"></div>
      <div class="f" style="width:${D}px;height:${H}px;left:${W - D}px;transform:translateX(${D / 2}px) rotateY(90deg) translateZ(${D / 2}px);background:linear-gradient(90deg,${s},#3b3c41)"></div>
      <div class="f" style="width:${W}px;height:${D}px;top:0;transform:translateY(-${D / 2}px) rotateX(90deg) translateZ(${D / 2}px);background:linear-gradient(#45464c,${s})"></div>
      <div class="f" style="width:${W}px;height:${D}px;top:${H - D}px;transform:translateY(${D / 2}px) rotateX(-90deg) translateZ(${D / 2}px);background:#141518"></div>`;
  };
  scene.innerHTML = T.map((p) => `<div class="pt pt-${p.k}" style="width:${p.w}px;height:${p.h}px;left:${p.x}px;top:${p.y}px">${p.k === "case" ? caseBox() : p.html}</div>`).join("");
  T.forEach((p) => (p.el = scene.querySelector(".pt-" + p.k)));

  /* ---------- Bewegung ---------- */
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  let last = -1;
  const render = (p) => {
    if (Math.abs(p - last) < 0.0005) return;
    last = p;
    const ry = -40 + 24 * ease(p), rx = 16 - 9 * ease(p);
    scene.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    let current = "";
    T.forEach((t) => {
      const e = ease(clamp((p - t.t[0]) / (t.t[1] - t.t[0]))), r = 1 - e;
      t.el.style.transform = `translate3d(${t.d[0] * r}px,${t.d[1] * r}px,${t.z + t.d[2] * r}px)`;
      t.el.style.opacity = 0.25 + 0.75 * Math.min(1, e * 1.6 + (p < .02 ? .5 : 0));
      t.done = e > 0.97;
      if (e > 0.05 && e < 0.97) current = t.k;
    });
    legend.forEach((li) => li.classList.toggle("on", li.dataset.k.split(" ").every((k) => T.find((t) => t.k === k).done)));
    const on = p > 0.96;
    if (on !== scene.classList.contains("is-on")) scene.querySelector(".xpl-screen").textContent = on ? "BEREIT" : "AUS";
    scene.classList.toggle("is-on", on);
    if (hud) hud.textContent = Math.round(p * 100) + " %";
    if (hudName) {
      const li = legend.find((l) => l.dataset.k.split(" ").includes(current));
      hudName.textContent = on ? "Montiert. Bereit für 24/7." : li ? li.querySelector("b").textContent : "Bauteile";
    }
  };
  if (reduce) { sec.classList.add("xpl-static"); render(1); return; }
  const onScroll = () => {
    const r = sec.getBoundingClientRect(), total = sec.offsetHeight - innerHeight;
    render(clamp((-r.top) / (total * 0.92)));
  };
  let tick = false;
  addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; onScroll(); }); } }, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();
