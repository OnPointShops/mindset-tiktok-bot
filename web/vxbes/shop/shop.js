/* VXBES Streetwear – Shop-Logik.
   Alles kommt aus produkte.json: Wer Preise, Größen oder Texte ändern will, ändert nur diese Datei.
   Drei Kassenarten (einstellungen.kasse):
     anfrage – Vorbestellung wird als Anfrage verschickt, kein Zahlungsdienst nötig (Start ohne Kosten)
     extern  – jedes Produkt verlinkt auf seine extern_url (z. B. Spreadshop), kein eigener Warenkorb
     stripe  – eigene Kasse über /api/checkout (Cloudflare Function, braucht STRIPE_SECRET_KEY)
   Rechtliche Leitplanken (Vorprüfung recht, 12.12.2026): eigene Bestellübersicht mit Button
   "Zahlungspflichtig bestellen", spätestes Lieferdatum, Material vor dem Kauf, Herstellerangaben (GPSR). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const KEY = "vxbes_cart_v1";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const eur = (cent) => (cent / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const datum = (iso) => iso ? new Date(iso + "T12:00:00").toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
  let S = {}, P = [], cart = [], cat = "alle";

  /* ---------- Produktbilder als SVG-Mockups: Farbe wechselt live, Motiv liegt darüber.
     Echte Fotos haben Vorrang: erst "foto" der Farbe, dann "foto" des Produkts, sonst Mockup. ---------- */
  let uid = 0;
  const SHAPES = {
    tee: { d: "M150 62 Q200 88 250 62 L302 74 L372 128 L336 188 L300 168 L300 362 Q200 374 100 362 L100 168 L64 188 L28 128 L98 74 Z",
      extra: (k) => `<path d="M150 62 Q200 104 250 62" fill="none" stroke="${k}" stroke-width="6"/>`, m: [140, 112, 120, 165] },
    hoodie: { d: "M110 122 L70 137 L34 332 L78 344 L108 212 L108 366 Q200 380 292 366 L292 212 L322 344 L366 332 L330 137 L290 122 Q270 42 200 36 Q130 42 110 122 Z",
      extra: (k) => `<path d="M160 124 Q200 62 240 124 Q200 140 160 124 Z" fill="${k}" opacity=".55"/><path d="M150 292 H250 L264 346 H136 Z" fill="none" stroke="${k}" stroke-width="3" opacity=".7"/><path d="M186 134 V196 M214 134 V196" stroke="${k}" stroke-width="3" stroke-linecap="round"/>`, m: [146, 150, 108, 132] },
    cap: { d: "M92 232 Q96 108 200 104 Q304 108 308 232 Z",
      extra: (k) => `<path d="M80 230 Q200 258 330 236 Q362 246 346 264 Q200 290 70 258 Q58 242 80 230 Z" fill="${k}"/><circle cx="200" cy="106" r="7" fill="${k}"/><path d="M200 106 Q186 170 196 232 M200 106 Q214 170 204 232" stroke="${k}" stroke-width="2" fill="none" opacity=".6"/>`, m: [158, 128, 84, 92] },
    beanie: { d: "M102 262 Q100 94 200 88 Q300 94 298 262 Z",
      extra: (k) => `<rect x="92" y="232" width="216" height="84" rx="16" fill="${k}" opacity=".35"/>${Array.from({ length: 13 }, (_, i) => `<path d="M${106 + i * 16} 238 V310" stroke="${k}" stroke-width="2" opacity=".5"/>`).join("")}`, m: [172, 240, 56, 70] },
    mug: { d: "M108 112 H282 V316 Q282 336 262 336 H128 Q108 336 108 316 Z",
      extra: (k) => `<path d="M282 152 Q348 152 348 218 Q348 284 282 284" fill="none" stroke="${k}" stroke-width="22"/><ellipse cx="195" cy="112" rx="87" ry="12" fill="${k}" opacity=".5"/>`, m: [126, 128, 138, 190] },
  };
  const mockup = (p, farbe) => {
    const f = farbe || p.farben[0], foto = f.foto || p.foto;
    if (foto) return `<img class="foto" src="${esc(foto)}" alt="${esc(p.name)} in ${esc(f.name)}" loading="lazy">`;
    const s = SHAPES[p.mockup] || SHAPES.tee, id = "m" + (++uid), hex = f.hex, motiv = f.motiv || p.motiv;
    const hell = parseInt(hex.slice(1, 3), 16) > 160;
    const kontur = hell ? "#b9b9b6" : "#2c2c31", [x, y, w, h] = s.m;
    return `<svg viewBox="0 0 400 400" role="img" aria-label="${esc(p.name)}">
      <defs><clipPath id="${id}c"><path d="${s.d}"/></clipPath>
        <linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs>
      <ellipse cx="200" cy="378" rx="150" ry="12" fill="#000" opacity=".5"/>
      <path d="${s.d}" fill="${hex}" stroke="${kontur}" stroke-width="2"/>
      ${s.extra(kontur)}
      <image href="${esc(motiv)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>
      <rect width="400" height="400" fill="url(#${id}g)" clip-path="url(#${id}c)"/>
    </svg>`;
  };

  /* ---------- Steuer- und Versandzeilen (Preisangabenverordnung) ---------- */
  const steuerText = () => S.kleinunternehmer ? "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet." : `inkl. ${S.mwst_satz || 19} % MwSt.`;
  const versandText = () => `zzgl. ${eur(S.versand.preis)} Versand (DE), ab ${eur(S.versand.frei_ab)} versandkostenfrei`;
  const lieferText = (p) => p.status === "vorbestellung"
    ? `Vorbestellung: Wir drucken nach Bestelleingang. Versand ab ${datum(S.vorbestellung.versand_ab)}, Lieferung spätestens bis ${datum(S.vorbestellung.lieferung_spaetestens)}.`
    : p.status === "lieferbar" ? `Lieferzeit: ${S.lieferzeit_lieferbar}.` : "Noch nicht bestellbar.";
  const statusLabel = { vorbestellung: "Vorbestellen", lieferbar: "Lieferbar", bald: "Bald" };

  /* ---------- Warenkorb (nur in diesem Browser; ohne Speicher läuft er trotzdem) ---------- */
  const load = () => { try { cart = JSON.parse(localStorage.getItem(KEY)) || []; } catch { cart = []; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {} };
  const prod = (id) => P.find((p) => p.id === id);
  const valid = () => (cart = cart.filter((l) => { const p = prod(l.id); return p && p.status !== "bald" && p.groessen.includes(l.groesse) && p.farben.some((f) => f.name === l.farbe); }));
  const sub = () => cart.reduce((s, l) => s + prod(l.id).preis * l.menge, 0);
  const shipCost = () => (cart.length === 0 || sub() >= S.versand.frei_ab ? 0 : S.versand.preis);

  /* ---------- Raster ---------- */
  const renderGrid = () => {
    const list = P.filter((p) => cat === "alle" || p.kategorie === cat);
    $("#grid").innerHTML = list.map((p) => `
      <button class="card item" type="button" data-id="${esc(p.id)}">
        <div class="pic"><span class="sticker${p.status === "bald" ? " grey" : ""}">${statusLabel[p.status] || ""}</span>${mockup(p)}</div>
        <div class="meta"><span><h3>${esc(p.name)}</h3><span class="dots">${p.farben.map((f) => `<i style="background:${esc(f.hex)}" title="${esc(f.name)}"></i>`).join("")}</span></span><span class="price">${eur(p.preis)}</span></div>
      </button>`).join("") || `<p class="hint">In dieser Kategorie gibt es gerade nichts.</p>`;
    $$(".item", $("#grid")).forEach((b) => b.addEventListener("click", () => openProduct(b.dataset.id)));
  };

  /* ---------- Produkt-Dialog ---------- */
  const dlg = $("#pdialog");
  let cur = null, sel = {};
  const openProduct = (id) => {
    cur = prod(id); if (!cur) return;
    sel = { farbe: cur.farben[0], groesse: cur.groessen.length === 1 ? cur.groessen[0] : null, menge: 1 };
    $("#pdName").textContent = cur.name;
    $("#pdStatus").textContent = statusLabel[cur.status] || "";
    $("#pdPrice").textContent = eur(cur.preis);
    $("#pdTax").textContent = `${steuerText()} ${versandText()}`;
    $("#pdText").textContent = cur.text;
    const h = cur.hersteller || S.hersteller;
    $("#pdMat").innerHTML = `<b>Material:</b> ${esc(cur.material)}<br><b>Pflege:</b> ${esc(cur.pflege || "")}<br><b>Hersteller / Produktsicherheit:</b> ${esc(h.name)}, ${esc(h.adresse)}, ${esc(h.email)}`;
    $("#pdShip").textContent = lieferText(cur);
    $("#pdColors").innerHTML = cur.farben.map((f, i) => `<button type="button" class="swatch" style="background:${esc(f.hex)}" aria-label="${esc(f.name)}" aria-pressed="${i === 0}" data-i="${i}"></button>`).join("");
    $("#pdSizes").innerHTML = cur.groessen.map((g) => `<button type="button" class="size" aria-pressed="${sel.groesse === g}">${esc(g)}</button>`).join("");
    $$(".swatch", dlg).forEach((b) => b.addEventListener("click", () => { sel.farbe = cur.farben[+b.dataset.i]; $$(".swatch", dlg).forEach((x) => x.setAttribute("aria-pressed", x === b)); paint(); }));
    $$(".size", dlg).forEach((b) => b.addEventListener("click", () => { sel.groesse = b.textContent; $$(".size", dlg).forEach((x) => x.setAttribute("aria-pressed", x === b)); paint(); }));
    paint();
    dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
    dlg.scrollTop = 0;
  };
  const paint = () => {
    const hinweis = sel.farbe.bild_hinweis || cur.bild_hinweis;
    $("#pdView").innerHTML = mockup(cur, sel.farbe) + (hinweis ? `<small class="sim">${esc(hinweis)}</small>` : "");
    $("#pdColorName").textContent = sel.farbe.name;
    $("#pdQty").textContent = sel.menge;
    const add = $("#pdAdd");
    add.classList.remove("done");
    if (S.kasse === "extern") {
      add.disabled = !cur.extern_url || cur.status === "bald";
      add.textContent = cur.extern_url ? "Im Shop kaufen ↗" : "Bald erhältlich";
    } else {
      add.disabled = cur.status === "bald" || !sel.groesse;
      add.textContent = cur.status === "bald" ? "Bald erhältlich" : !sel.groesse ? "Bitte Größe wählen" : cur.status === "vorbestellung" ? "Vorbestellen" : "In den Warenkorb";
    }
  };
  $$("[data-q]", dlg).forEach((b) => b.addEventListener("click", () => { sel.menge = Math.min(10, Math.max(1, sel.menge + +b.dataset.q)); paint(); }));
  $("#pdAdd").addEventListener("click", () => {
    if (S.kasse === "extern") { if (cur.extern_url) window.open(cur.extern_url, "_blank", "noopener"); return; }
    const l = cart.find((x) => x.id === cur.id && x.farbe === sel.farbe.name && x.groesse === sel.groesse);
    if (l) l.menge = Math.min(10, l.menge + sel.menge); else cart.push({ id: cur.id, farbe: sel.farbe.name, groesse: sel.groesse, menge: sel.menge });
    save(); renderCart();
    const b = $("#pdAdd"); b.textContent = "Im Warenkorb ✓"; b.classList.add("done");
    const c = $("#cartCount"); c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
    setTimeout(() => { dlg.close && dlg.close(); openCart(); }, 650);
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  /* ---------- Warenkorb-Schublade: Schritt 1 Warenkorb, Schritt 2 Bestellübersicht ---------- */
  const drawer = $("#drawer"), bg = $("#drawerBg");
  let step = 1;
  const openCart = () => { step = 1; renderCart(); bg.hidden = false; drawer.classList.add("open"); drawer.setAttribute("aria-hidden", "false"); $("#cartClose").focus(); };
  const closeCart = () => { drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); bg.hidden = true; };
  $("#cartOpen").addEventListener("click", openCart);
  $("#cartClose").addEventListener("click", closeCart);
  bg.addEventListener("click", closeCart);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && drawer.classList.contains("open")) closeCart(); });

  const renderCart = () => {
    valid();
    const n = cart.reduce((s, l) => s + l.menge, 0), c = $("#cartCount");
    c.textContent = n; c.hidden = n === 0;
    const s = sub(), sh = shipCost(), rest = S.versand.frei_ab - s;
    $("#shipTxt").textContent = cart.length === 0 ? `Ab ${eur(S.versand.frei_ab)} versandkostenfrei.` : rest > 0 ? `Noch ${eur(rest)} bis zum kostenlosen Versand.` : "Versand kostenlos ✓";
    $("#shipFill").style.width = Math.min(100, (s / S.versand.frei_ab) * 100) + "%";
    $("#sub").textContent = eur(s);
    $("#ship").textContent = cart.length ? (sh ? eur(sh) : "kostenlos") : "–";
    $("#total").textContent = eur(s + sh);
    $("#taxLine").textContent = steuerText();
    const lines = $("#lines"), btn = $("#checkout"), msg = $("#checkoutMsg");
    msg.textContent = ""; msg.classList.remove("bad");
    if (!cart.length) {
      lines.innerHTML = `<li class="empty">Noch nichts drin.<br><a href="#drop" class="pink" id="toDrop">Zum Drop</a></li>`;
      $("#toDrop").addEventListener("click", closeCart);
      $("#legalPre").hidden = true; btn.disabled = true; btn.textContent = "Weiter zur Bestellübersicht"; return;
    }
    if (step === 1) {
      lines.innerHTML = cart.map((l, i) => { const p = prod(l.id), f = p.farben.find((x) => x.name === l.farbe); return `
        <li class="line"><span class="thumb">${mockup(p, f)}</span>
          <span><b>${esc(p.name)}</b><small>${esc(l.farbe)} · ${esc(l.groesse)}${p.status === "vorbestellung" ? " · Vorbestellung" : ""}</small>
            <span class="qty"><button type="button" data-l="${i}" data-d="-1" aria-label="Weniger">−</button><output>${l.menge}</output><button type="button" data-l="${i}" data-d="1" aria-label="Mehr">+</button></span></span>
          <span class="lp">${eur(p.preis * l.menge)}<button class="rm" type="button" data-rm="${i}">Entfernen</button></span></li>`; }).join("");
      $$("[data-d]", lines).forEach((b) => b.addEventListener("click", () => { const l = cart[+b.dataset.l]; l.menge = Math.min(10, l.menge + +b.dataset.d); if (l.menge < 1) cart.splice(+b.dataset.l, 1); save(); renderCart(); }));
      $$("[data-rm]", lines).forEach((b) => b.addEventListener("click", () => { cart.splice(+b.dataset.rm, 1); save(); renderCart(); }));
      $("#legalPre").hidden = true; btn.disabled = false; btn.textContent = "Weiter zur Bestellübersicht";
      return;
    }
    /* Schritt 2: Bestellübersicht – alle wesentlichen Merkmale unmittelbar über dem Bestellknopf (§ 312j BGB) */
    const vor = cart.some((l) => prod(l.id).status === "vorbestellung");
    lines.innerHTML = `<li class="line" style="display:block"><button class="rm" type="button" id="back">← Warenkorb bearbeiten</button></li>` +
      cart.map((l) => { const p = prod(l.id); return `<li class="line" style="grid-template-columns:minmax(0,1fr) auto"><span><b>${l.menge} × ${esc(p.name)}</b><small>${esc(l.farbe)} · Größe ${esc(l.groesse)} · ${esc(p.material)}</small></span><span class="lp">${eur(p.preis * l.menge)}</span></li>`; }).join("") +
      `<li class="line" style="display:block"><small>${esc(vor ? lieferText({ status: "vorbestellung" }) : lieferText({ status: "lieferbar" }))} Lieferung nur innerhalb Deutschlands.</small></li>` +
      (S.kasse === "anfrage" ? `<li class="line" style="display:block"><form class="form" id="orderForm" style="gap:10px">
          <label>Name<input name="Name" required autocomplete="name"></label>
          <label>E-Mail<input name="E-Mail" type="email" required autocomplete="email"></label>
          <label>Lieferadresse<textarea name="Adresse" required autocomplete="street-address" style="min-height:70px"></textarea></label>
          <input name="website" tabindex="-1" autocomplete="off" style="display:none" aria-hidden="true"></form></li>` : "");
    $("#back").addEventListener("click", () => { step = 1; renderCart(); });
    const pre = $("#legalPre"); pre.hidden = false;
    if (S.kasse === "anfrage") {
      pre.innerHTML = `Das ist eine <b>unverbindliche Vorbestellungs-Anfrage</b>. Wir bestätigen sie per E-Mail mit Zahlungsinfos; erst dann kommt der Kauf zustande. Es gelten unsere <a href="agb.html">AGB</a>, dein <a href="widerruf.html">Widerrufsrecht</a> bleibt unberührt. <a href="../datenschutz.html">Datenschutz</a>.`;
      btn.textContent = "Vorbestellung anfragen";
    } else {
      pre.innerHTML = `Mit Klick auf „Zahlungspflichtig bestellen“ kaufst du verbindlich. Es gelten unsere <a href="agb.html">AGB</a>. Dein <a href="widerruf.html">Widerrufsrecht</a> bleibt unberührt. Danach geht es weiter zu Stripe zur Zahlung. <a href="../datenschutz.html">Datenschutz</a>.`;
      btn.textContent = "Zahlungspflichtig bestellen";
    }
    btn.disabled = false;
  };

  $("#checkout").addEventListener("click", async () => {
    if (!cart.length) return;
    if (step === 1) { step = 2; renderCart(); $("#lines").scrollTop = 0; return; }
    const btn = $("#checkout"), msg = $("#checkoutMsg");
    const fail = (t) => { msg.textContent = t; msg.classList.add("bad"); btn.disabled = false; };
    const summary = cart.map((l) => { const p = prod(l.id); return `${l.menge} × ${p.name} (${l.farbe}, ${l.groesse}) = ${eur(p.preis * l.menge)}`; });
    const total = sub() + shipCost();
    if (S.kasse === "anfrage") {
      const f = $("#orderForm"); if (!f.reportValidity()) return;
      const fd = new FormData(f);
      fd.append("art", "Vorbestellung Streetwear");
      fd.append("Bestellung", summary.join("\n") + `\nVersand: ${shipCost() ? eur(shipCost()) : "kostenlos"}\nGesamt: ${eur(total)}`);
      btn.disabled = true; msg.textContent = "Wird gesendet …";
      try {
        const r = await fetch("/api/anfrage", { method: "POST", body: fd });
        if (!r.ok) throw new Error(r.status);
        cart = []; save(); step = 1; renderCart();
        $("#lines").innerHTML = `<li class="empty"><b class="marker" style="font-size:26px;color:#fff">Danke!</b><br>Deine Vorbestellung ist bei uns. Wir melden uns per E-Mail.</li>`;
        return;
      } catch {
        /* Fallback ohne Server: fertige E-Mail öffnen. Ehrlich benannt, kein vorgetäuschtes "gesendet". */
        const body = [...fd].filter(([k]) => k !== "website").map(([k, v]) => `${k}: ${v}`).join("\n");
        location.href = `mailto:${S.kontakt_email}?subject=${encodeURIComponent("VXBES Vorbestellung")}&body=${encodeURIComponent(body)}`;
        msg.textContent = `Dein E-Mail-Programm öffnet sich. Falls nicht: schreib an ${S.kontakt_email}.`; btn.disabled = false;
        return;
      }
    }
    btn.disabled = true; msg.textContent = "Weiter zu Stripe …";
    try {
      const r = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: cart }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) return fail(j.fehler || "Die Kasse ist gerade nicht erreichbar. Bitte später erneut versuchen.");
      location.href = j.url;
    } catch { fail("Keine Verbindung zur Kasse. Bitte später erneut versuchen."); }
  });

  /* ---------- Filter ---------- */
  $$(".filters .tab").forEach((t) => t.addEventListener("click", () => {
    cat = t.dataset.cat; $$(".filters .tab").forEach((x) => x.setAttribute("aria-selected", x === t)); renderGrid();
  }));

  /* ---------- FAQ des Shops aus den Einstellungen ---------- */
  const renderFaq = () => {
    const faq = [
      ["Wann kommt meine Vorbestellung?", `Wir drucken erst nach Bestelleingang, damit nichts weggeworfen wird. Versand ab ${datum(S.vorbestellung.versand_ab)}, spätestens bei dir bis ${datum(S.vorbestellung.lieferung_spaetestens)}.`],
      ["Was kostet der Versand?", `${eur(S.versand.preis)} innerhalb Deutschlands, ab ${eur(S.versand.frei_ab)} Bestellwert kostenlos. Ins Ausland liefern wir zurzeit nicht.`],
      ["Kann ich zurückgeben?", `Ja. Du hast 14 Tage Widerrufsrecht ab Erhalt der Ware. Alles dazu und den Widerrufs-Button findest du <a href="widerruf.html" class="pink">hier</a>.`],
      ["Wie fallen die Größen aus?", "Hoodies und Tees sind bewusst oversized geschnitten. Wenn du es enger magst, nimm eine Nummer kleiner."],
      ["Wie bezahle ich?", S.kasse === "stripe" ? "Mit Karte, Apple Pay, Google Pay oder Klarna über unseren Zahlungsdienst Stripe." : S.kasse === "extern" ? "Direkt im verlinkten Shop unseres Druckpartners." : "Nach deiner Vorbestellung schicken wir dir per E-Mail die Zahlungsinfos."],
    ];
    $("#shopFaq").innerHTML = faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join("");
  };

  /* ---------- Story: Wort für Wort, Farbtropfen am Cursor ---------- */
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const story = $("#storyText");
  if (story) {
    const hl = ["VXBES", "Krone", "X.", "vibes."];
    story.innerHTML = story.textContent.split(" ").map((w) => `<span class="w${hl.some((h) => w.startsWith(h)) ? " hl" : ""}">${esc(w)}</span>`).join(" ");
    const ws = $$(".w", story);
    const upd = () => { const r = story.getBoundingClientRect(); const k = reduce ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35))); ws.forEach((w, i) => w.classList.toggle("on", i / ws.length < k)); };
    addEventListener("scroll", upd, { passive: true }); upd();
  }
  if (!reduce && matchMedia("(pointer: fine)").matches) {
    let last = 0;
    addEventListener("pointermove", (e) => {
      const now = performance.now(); if (now - last < 45 || drawer.classList.contains("open")) return; last = now;
      const d = document.createElement("span"), s = 4 + Math.random() * 8;
      d.className = "drop"; d.style.cssText = `left:${e.clientX - s / 2}px;top:${e.clientY - s / 2}px;width:${s}px;height:${s}px`;
      document.body.appendChild(d); setTimeout(() => d.remove(), 1200);
    }, { passive: true });
  }

  /* ---------- Start ---------- */
  fetch("produkte.json", { cache: "no-store" }).then((r) => r.json()).then((d) => {
    S = d.einstellungen; P = d.produkte.filter((p) => p.aktiv !== false);
    if (S.kasse === "extern") $("#cartOpen").hidden = true;
    $("#priceNote").textContent = `Alle Preise ${steuerText()} ${versandText()}.`;
    load(); renderGrid(); renderCart(); renderFaq();
    // Lookbook und Polaroids öffnen direkt das Produkt
    $$("[data-open]").forEach((b) => b.addEventListener("click", () => openProduct(b.dataset.open)));
    if (location.hash === "#warenkorb") openCart();
  }).catch(() => { $("#grid").innerHTML = `<p class="hint">Die Produkte konnten nicht geladen werden. Bitte Seite neu laden.</p>`; });
})();
