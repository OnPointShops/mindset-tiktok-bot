/* VXBES – Effekte und kleine Helfer.
   Ohne Framework und ohne Abhängigkeiten, damit die Seite auf jedem Handy schnell lädt
   und auf jedem günstigen Hosting (Cloudflare Pages, GitHub Pages) läuft.
   Jeder Effekt schaltet sich ab, wenn das Gerät "Bewegung reduzieren" verlangt. */
(() => {
  "use strict";
  document.documentElement.classList.add("js"); // erst jetzt dürfen Einblend-Effekte Inhalte verstecken
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MAIL = "info@vxbes.de";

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
    insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>',
    fb: '<path d="M15 3h-2.5A3.5 3.5 0 009 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.6-3.5h-3.1V7a1 1 0 011-1H15z"/>',
    heart: '<path d="M12 20s-7-4.4-9.3-8.8C1.2 8.1 3 4.5 6.4 4.5c2.1 0 3.3 1.2 4.1 2.3h3c.8-1.1 2-2.3 4.1-2.3 3.4 0 5.2 3.6 3.7 6.7C19 15.6 12 20 12 20z"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3-5-3.5-5-1.2C7 8 9 8 12 8zM12 8c1.5-3 5-3.5 5-1.2C17 8 15 8 12 8z"/>',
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
  if (faqBox && !faqBox.children.length) faqBox.innerHTML = faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("");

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
  // Unterseiten verlinken auf /?tab=flaeche#service: dann gleich das richtige Formular zeigen
  const tabParam = new URLSearchParams(location.search).get("tab");
  if (tabParam && document.getElementById(tabParam)) showTab(tabParam);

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
    fd.append("zx_zeit", Math.round(performance.now())); // Bot-Schutz: wie lange die Seite offen war, siehe functions/api/anfrage.js
    btn.disabled = true; say("Wird gesendet …");
    try {
      const r = await fetch("/api/anfrage", { method: "POST", body: fd });
      if (!r.ok) throw new Error(String(r.status));
      f.reset(); say("Danke! Ist angekommen. Wir melden uns.", "ok");
    } catch {
      const lines = [...fd].filter(([k, v]) => k !== "zx_zeit" && k !== "fotos" && k !== "art" && String(v).trim()).map(([k, v]) => `${k}: ${v}`);
      if (files.length) lines.push("", "(Fotos bitte an diese E-Mail anhängen)");
      lines.push("", "Gesendet über vxbes.de · " + new Date().toLocaleString("de-DE"));
      location.href = `mailto:${MAIL}?subject=${encodeURIComponent("VXBES · " + f.dataset.subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
      say(`Ihr E-Mail-Programm öffnet sich mit der fertigen Nachricht. Falls nicht: ${MAIL}`);
    } finally { btn.disabled = false; }
  }));

  /* ---------- Live-Status: rechnet mit deutscher Zeit, egal wo der Besucher ist ---------- */
  const berlinNow = () => {
    const parts = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date());
    const get = (t) => +parts.find((p) => p.type === t).value;
    return get("hour") + get("minute") / 60;
  };
  const paintOpen = () => $$(".open-now[data-open]").forEach((el) => {
    const [a, b] = el.dataset.open.split("-").map(Number), t = berlinNow(), open = t >= a && t < b;
    el.classList.toggle("is-open", open);
    el.textContent = b - a >= 24 ? "Jetzt geöffnet · rund um die Uhr"
      : open ? `Jetzt geöffnet · bis ${b} Uhr` : `Gerade geschlossen · öffnet um ${a} Uhr`;
  });
  paintOpen(); setInterval(paintOpen, 60000);

  /* ---------- Netzkarte: Flüsse zeichnen sich, Orte füllen das Wunsch-Formular vor ---------- */
  const map = $(".netmap");
  if (map) {
    if (reduce) map.classList.add("drawn");
    else new IntersectionObserver(([en], o) => { if (en.isIntersecting) { map.classList.add("drawn"); o.disconnect(); } }, { threshold: 0.3 }).observe(map);
    $$(".pin[data-plz]", map).forEach((pin) => pin.addEventListener("click", () => {
      const f = $("#wunsch"); if (!f) return;
      f.elements.PLZ.value = pin.dataset.plz;
      f.elements.Ort.value = $("text", pin).textContent;
    }));
  }

  /* ---------- Flächen-Check: drei Fragen, eine ehrliche erste Einschätzung ---------- */
  const fc = $("#fcheck");
  if (fc) {
    const pick = {};
    const meter = $(".fmeter i", fc), text = $(".ftext", fc), send = $("#fsend", fc);
    $$(".fq", fc).forEach((g) => $$("button", g).forEach((b) => {
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        $$("button", g).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        pick[g.dataset.q] = b;
        const done = ["lage", "frequenz", "zeit"].every((k) => pick[k]);
        const score = Object.values(pick).reduce((s, x) => s + +x.dataset.v, 0);
        meter.style.setProperty("--fm", done ? Math.round(35 + (score - 3) / 5 * 65) + "%" : Object.keys(pick).length * 12 + "%");
        if (!done) return;
        text.innerHTML = score >= 7 ? "Sehr gute Chancen.<small>Genau solche Flächen suchen wir.</small>"
          : score >= 5 ? "Gute Chancen.<small>Wir schauen uns die Fläche gerne an.</small>"
          : "Wir prüfen das gern.<small>Auch ruhigere Lagen können passen, zum Beispiel mit Stammkundschaft.</small>";
        send.disabled = false;
      });
    }));
    send.addEventListener("click", () => {
      const f = $("#flaeche"); if (!f) return;
      showTab("flaeche");
      const lage = pick.lage.dataset.l;
      if (lage) f.elements.Lage.value = lage;
      const line = "Flächen-Check: " + [pick.lage.dataset.t || pick.lage.textContent, pick.frequenz.textContent + " Menschen am Tag", pick.zeit.textContent].join(" · ");
      const ta = f.elements.Beschreibung;
      ta.value = ta.value.replace(/^Flächen-Check:.*\n?/, "");
      ta.value = line + (ta.value ? "\n" + ta.value : "\n");
      $("#service").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      setTimeout(() => f.elements.Name.focus({ preventScroll: true }), reduce ? 0 : 700);
    });
  }

  /* ---------- Streetwear-Teaser: liest dieselbe Produktliste wie der Shop ---------- */
  const rail = $("#dropRail");
  if (rail) {
    const want = ["crown-splash-hoodie", "split-hoodie", "big-x-tee", "trucker-cap"];
    const euro = (c) => (c / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    fetch("shop/produkte.json").then((r) => r.json()).then((d) => {
      const all = (d.produkte || []).filter((p) => p.status !== "aus" && p.farben && p.farben[0] && p.farben[0].foto);
      const list = [...want.map((id) => all.find((p) => p.id === id)).filter(Boolean), ...all].filter((p, i, a) => a.indexOf(p) === i).slice(0, 4);
      if (!list.length) throw 0;
      rail.innerHTML = list.map((p) => `<a class="drop-item reveal" href="shop/index.html#drop">
        <figure><img src="${esc(p.farben[0].foto.replace(/^\.\.\//, ""))}" alt="${esc(p.name)}" loading="lazy" decoding="async">${p.status === "vorbestellung" ? '<span class="flag">Vorbestellen</span>' : ""}</figure>
        <div class="meta"><b>${esc(p.name)}</b><span>${euro(p.preis)}</span></div></a>`).join("");
      if (!CSS.supports("animation-timeline: view()")) $$(".reveal", rail).forEach((el) => el.classList.add("in"));
    }).catch(() => { const s = $("#streetwear"); if (s) s.hidden = true; });
  }

  /* ---------- Aktionsleiste fürs Handy ---------- */
  const act = $(".actbar");
  if (act) {
    const busy = new Set();
    const io = new IntersectionObserver((es) => es.forEach((en) => en.isIntersecting ? busy.add(en.target) : busy.delete(en.target)) || tick(), { threshold: 0.05 });
    ["#service", "#kontakt", "footer"].forEach((s) => { const el = $(s); if (el) io.observe(el); });
    const tick = () => act.classList.toggle("show", scrollY > innerHeight * 0.7 && busy.size === 0);
    addEventListener("scroll", tick, { passive: true }); tick();
  }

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
    const t0 = performance.now(), dur = 700;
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
