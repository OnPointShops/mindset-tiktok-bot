/* VXBES – Effekte und kleine Helfer.
   Ohne Framework und ohne Abhängigkeiten, damit die Seite auf jedem Handy schnell lädt
   und auf jedem günstigen Hosting (Cloudflare Pages, GitHub Pages) läuft.
   Jeder Effekt schaltet sich ab, wenn das Gerät "Bewegung reduzieren" verlangt. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MAIL = "jk24vapes@gmail.com";

  /* ---------- Icons (eine Quelle, damit das HTML schlank bleibt) ---------- */
  const P = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2M10 9l-2 3h4l-2 3"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/>',
    card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    fuel: '<path d="M4 20V5a1 1 0 011-1h8a1 1 0 011 1v15M3 20h12M14 9h2a2 2 0 012 2v5a1.5 1.5 0 003 0V8l-3-3"/><path d="M7 8h4"/>',
    train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4"/><circle cx="9" cy="14" r=".5"/><circle cx="15" cy="14" r=".5"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    gym: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
    hotel: '<path d="M3 20V8l9-5 9 5v12M9 20v-6h6v6"/>',
    food: '<path d="M7 3v8a2 2 0 002 2v8M11 3v8M17 3c-2 2-2 6 0 8v10"/>',
    car: '<path d="M5 16l1.5-5a2 2 0 012-1.5h7a2 2 0 012 1.5L19 16M4 16h16v3H4z"/><circle cx="7.5" cy="19" r="1"/><circle cx="16.5" cy="19" r="1"/>',
    office: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-4h4v4"/>',
    home: '<path d="M3 11l9-7 9 7M5 10v10h14V10"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    chat: '<path d="M21 12a8 8 0 01-11.5 7.2L4 21l1.8-5.5A8 8 0 1121 12z"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] || ""}</svg>`;
  $$("[data-i]").forEach((el) => (el.innerHTML = svg(el.dataset.i)));

  /* ---------- Inhalte, die als Liste gepflegt werden ---------- */
  const spots = [
    ["fuel", "Tankstellen", "Innen oder Vorplatz"], ["train", "Bahnhöfe & ÖPNV", "Viel Laufkundschaft"],
    ["bag", "Einkaufszentren", "Eingang oder Foyer"], ["music", "Bars & Clubs", "Eingangsbereich"],
    ["gym", "Fitnessstudios", "Oft rund um die Uhr offen"], ["hotel", "Hotels", "Empfang oder Lobby"],
    ["food", "Imbiss & Gastro", "Außen oder Eingang"], ["car", "Parkplätze & Hauswände", "Auch ungenutzte Wände"],
    ["office", "Bürogebäude", "Foyer oder Pausenraum"], ["home", "Private Flächen", "Vorgarten, Einfahrt & Co."],
  ];
  const spotBox = $("#spots");
  if (spotBox) spotBox.innerHTML = spots.map(([i, t, d]) =>
    `<div class="card spot reveal"><div class="icon">${svg(i)}</div><h3>${t}</h3><p>${d}</p></div>`).join("");

  const tech = [
    ["clock", "Rund um die Uhr", "Verkauf auch nachts, am Wochenende und an Feiertagen – je nach Standort."],
    ["shield", "Altersprüfung am Gerät", "Vor jedem Kauf prüft der Automat elektronisch das Alter. Ohne Nachweis kein Verkauf."],
    ["radar", "Fernüberwachung", "Bestand und Status sehen wir aus der Ferne und reagieren, bevor der Automat leer ist."],
    ["card", "Einfach bezahlen", "Karte und kontaktlos, an ausgewählten Standorten auch Bargeld."],
    ["battery", "Akku & Solar", "Kein Stromanschluss nötig. Der Automat versorgt sich selbst."],
    ["check", "Versichert über uns", "Den Automaten versichern wir. Den genauen Umfang regelt der Partnervertrag."],
  ];
  const techBox = $("#tech");
  if (techBox) techBox.innerHTML = tech.map(([i, t, d]) =>
    `<div class="card reveal"><div class="icon">${svg(i)}</div><h3>${t}</h3><p>${d}</p></div>`).join("");

  const faq = [
    ["Wer kümmert sich um den Automaten?", "Wir. Aufstellung, Befüllung, Reinigung, Wartung und Abrechnung laufen komplett über uns. Sie müssen nichts tun."],
    ["Brauche ich einen Stromanschluss?", "Nein. Der Automat läuft über Akku und Solarmodul. Für Sie entstehen keine Stromkosten."],
    ["Wie funktioniert die Altersprüfung?", "Vor jedem Kauf prüft der Automat elektronisch das Alter, zum Beispiel über den Chip im Ausweis oder auf der Bankkarte. Ohne gültigen Nachweis gibt er nichts aus."],
    ["Wie viel Platz braucht der Automat?", "Rund 0,5 m² Stellfläche, drinnen oder draußen. Je nach Ort steht er frei oder hängt an der Wand. Die genauen Maße schicken wir Ihnen mit dem Angebot."],
    ["Wie hoch ist meine Beteiligung?", "Sie erhalten eine Beteiligung am Umsatz Ihres Automaten, monatlich abgerechnet. Die Höhe vereinbaren wir je nach Lage und Frequenz. Sehr gute Lagen bekommen Sonderkonditionen."],
    ["Gibt es eine feste Laufzeit?", "Wir starten mit 6 Monaten Probephase. Danach vereinbaren wir die Laufzeit gemeinsam."],
    ["Was passiert, wenn der Standort schlecht läuft?", "Läuft der Automat in der Probephase nicht, holen wir ihn auf unsere Kosten wieder ab."],
    ["Wer haftet bei Schäden?", "Der Automat gehört uns und ist über uns versichert. Was genau abgedeckt ist, steht im Partnervertrag."],
    ["Wie oft wird befüllt?", "Nach Bedarf. Wir sehen den Bestand aus der Ferne und füllen nach, bevor der Automat leer ist."],
    ["In welcher Region sucht ihr?", "Trier, Kreis Trier-Saarburg und das gesamte Umland, auch grenznah Richtung Luxemburg."],
    ["Bekomme ich eine Prämie, wenn ich einen Standort vermittle?", "Ja, 50 € je Standort. Ausgezahlt wird, sobald dort ein Automat aufgestellt ist."],
  ];
  const faqBox = $("#faqList");
  if (faqBox) faqBox.innerHTML = faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("");

  /* ---------- Navigation ---------- */
  const nav = $("#nav"), burger = $("#burger");
  const onScrollNav = () => nav && nav.classList.toggle("scrolled", scrollY > 30);
  burger && burger.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    burger.setAttribute("aria-expanded", open);
  });
  $$(".nav-links a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("open")));

  /* ---------- Formular-Tabs; Links mit data-tab öffnen das passende Formular ---------- */
  const showTab = (id) => {
    $$(".tab[data-panel]").forEach((t) => t.setAttribute("aria-selected", t.dataset.panel === id));
    $$(".panel").forEach((p) => (p.hidden = p.id !== id));
  };
  $$(".tab[data-panel]").forEach((t) => t.addEventListener("click", () => showTab(t.dataset.panel)));
  $$("[data-tab]").forEach((a) => a.addEventListener("click", () => showTab(a.dataset.tab)));

  /* ---------- Formulare: gehen an /api/anfrage (Cloudflare Function, schickt eine E-Mail mit Fotos).
     Ist der Server noch nicht eingerichtet oder offline, öffnet sich stattdessen eine fertig
     ausgefüllte E-Mail. Erfolg wird nur gemeldet, wenn der Server ihn bestätigt hat. ---------- */
  const MAX_BYTES = 8 * 1024 * 1024;
  $$("form.panel").forEach((f) => f.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    const msg = $(".form-msg", f), btn = $("button[type=submit]", f);
    const say = (t, cls) => { if (msg) { msg.textContent = t; msg.className = "hint form-msg " + (cls || ""); } };
    const files = [...f.querySelectorAll("input[type=file]")].flatMap((i) => [...i.files]);
    if (files.length > 3) return say("Bitte höchstens 3 Fotos auswählen.", "bad");
    if (files.reduce((s, x) => s + x.size, 0) > MAX_BYTES) return say("Die Fotos sind zusammen größer als 8 MB. Bitte kleinere wählen.", "bad");
    const fd = new FormData(f);
    fd.append("art", f.dataset.subject);
    btn.disabled = true; say("Wird gesendet …");
    try {
      const r = await fetch("/api/anfrage", { method: "POST", body: fd });
      if (!r.ok) throw new Error(String(r.status));
      f.reset(); say("Danke! Ist angekommen. Wir melden uns.", "ok");
    } catch {
      const lines = [...fd].filter(([k, v]) => k !== "website" && k !== "fotos" && k !== "art" && String(v).trim()).map(([k, v]) => `${k}: ${v}`);
      if (files.length) lines.push("", "(Fotos bitte an diese E-Mail anhängen)");
      lines.push("", "Gesendet über vxbes.de · " + new Date().toLocaleString("de-DE"));
      location.href = `mailto:${MAIL}?subject=${encodeURIComponent("VXBES · " + f.dataset.subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
      say(`Dein E-Mail-Programm öffnet sich mit der fertigen Nachricht. Falls nicht: ${MAIL}`);
    } finally { btn.disabled = false; }
  }));

  const y = $("#year"); if (y) y.textContent = new Date().getFullYear();

  /* ---------- Scroll-Reveal-Fallback (Browser ohne animation-timeline) ---------- */
  if (!CSS.supports("animation-timeline: view()")) {
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$(".reveal").forEach((el) => io.observe(el));
  }

  /* ---------- Zähler, die beim Sichtbarwerden hochlaufen ---------- */
  const fmt = (v, dec) => v.toFixed(dec).replace(".", ",");
  const countIO = new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return;
    const el = en.target, end = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || "";
    countIO.unobserve(el);
    if (reduce) return;
    const t0 = performance.now(), dur = 1400;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(end * e, dec) + suf;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { threshold: 0.6 });
  $$("[data-count]").forEach((el) => countIO.observe(el));

  /* ---------- Lichtkegel folgt dem Mauszeiger auf Karten ---------- */
  if (finePointer) {
    document.addEventListener("pointermove", (e) => {
      const c = e.target.closest && e.target.closest(".card");
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--x", e.clientX - r.left + "px");
      c.style.setProperty("--y", e.clientY - r.top + "px");
    }, { passive: true });
  }

  /* ---------- 3D-Neigung der Standortkarten ---------- */
  if (finePointer && !reduce) $$(".tilt").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      c.style.transform = `perspective(1000px) rotateY(${px * 7}deg) rotateX(${-py * 7}deg)`;
    });
    c.addEventListener("pointerleave", () => (c.style.transform = ""));
  });

  /* ---------- Magnetische Buttons ---------- */
  if (finePointer && !reduce) $$(".magnetic").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--mx", (e.clientX - r.left - r.width / 2) * 0.25 + "px");
      b.style.setProperty("--my", (e.clientY - r.top - r.height / 2) * 0.35 + "px");
    });
    b.addEventListener("pointerleave", () => { b.style.setProperty("--mx", "0px"); b.style.setProperty("--my", "0px"); });
  });

  /* ---------- Scroll-gesteuerte Effekte in einem rAF-Takt ---------- */
  const progress = $(".progress"), bgX = $(".bg-x"), pin = $("#steps"), track = $("#stepsTrack");
  const bar = $(".steps-bar"), paras = $$(".parallax");
  const nativeProgress = CSS.supports("animation-timeline: scroll()");
  const pinActive = () => !reduce && innerWidth > 700;
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    onScrollNav();
    const max = document.documentElement.scrollHeight - innerHeight;
    if (!nativeProgress && progress) progress.style.setProperty("--p", max > 0 ? scrollY / max : 0);
    if (reduce) return;
    if (bgX) bgX.style.setProperty("--rot", scrollY * 0.08 + "deg");
    paras.forEach((el) => {
      const r = el.getBoundingClientRect();
      el.style.translate = `0 ${(r.top + r.height / 2 - innerHeight / 2) * parseFloat(el.dataset.speed)}px`;
    });
    if (pin && track && pinActive()) {
      const r = pin.getBoundingClientRect(), total = pin.offsetHeight - innerHeight;
      const k = Math.min(1, Math.max(0, -r.top / total));
      const dist = track.scrollWidth - innerWidth + Math.max(20, (innerWidth - 1180) / 2);
      track.style.transform = `translate3d(${-k * dist}px,0,0)`;
      bar && bar.style.setProperty("--sp", k);
    }
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  /* ---------- Neon-Rauch im Hero (Canvas 2D, ohne Bibliothek).
     Weiche pinke und weiße Schwaden steigen auf und reagieren leicht auf die Maus.
     Pausiert außerhalb des Sichtfelds, damit das Handy nicht heiß läuft. ---------- */
  const cv = $("#smoke");
  if (cv && !reduce) {
    const ctx = cv.getContext("2d");
    let W, H, dpr, parts = [], running = true, mx = -1e4, my = -1e4;
    const sprite = (rgb) => {
      const s = document.createElement("canvas"); s.width = s.height = 128;
      const g = s.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, `rgba(${rgb},.55)`); gr.addColorStop(.4, `rgba(${rgb},.18)`); gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return s;
    };
    const pink = sprite("255,45,122"), white = sprite("255,255,255");
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = W < 700 ? 34 : 60;
      parts = Array.from({ length: n }, () => spawn(true));
    };
    const spawn = (anywhere) => ({
      x: Math.random() * W, y: anywhere ? Math.random() * H : H + 120,
      r: 90 + Math.random() * 220, vx: (Math.random() - .5) * .25, vy: -(.15 + Math.random() * .45),
      a: 0, life: 0, max: 500 + Math.random() * 700, img: Math.random() < .78 ? pink : white, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .003,
    });
    const frame = () => {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.life++; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.r += .12;
        const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 40000) { const f = (1 - d2 / 40000) * .9; p.x += dx / 200 * f; p.y += dy / 200 * f; }
        const k = p.life / p.max; p.a = k < .2 ? k / .2 : k > .7 ? (1 - k) / .3 : 1;
        if (p.life >= p.max || p.y < -p.r) { parts[i] = spawn(false); continue; }
        ctx.globalAlpha = p.a * (p.img === white ? .18 : .32);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.drawImage(p.img, -p.r, -p.r, p.r * 2, p.r * 2 * .7); ctx.restore();
      }
      requestAnimationFrame(frame);
    };
    size(); frame();
    addEventListener("resize", size);
    cv.parentElement.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    new IntersectionObserver(([en]) => { const was = running; running = en.isIntersecting; if (running && !was) frame(); }).observe(cv);
  }
})();
