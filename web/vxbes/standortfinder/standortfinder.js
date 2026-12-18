/* Standortbringer by VXBES – Landingpage: Einblenden beim Scrollen und das Wartelisten-Formular.
   Erfolg wird nur gemeldet, wenn der Server ihn bestätigt hat. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);

  // Einblenden: Nur wo der Browser das nicht selbst per CSS kann (animation-timeline)
  if (!CSS.supports("animation-timeline: view()")) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
  }

  // Zeitrechner: rechnet nur mit den Werten, die der Besucher selbst einstellt
  const rN = $("#rN"), rM = $("#rM"), rE = $("#rE");
  const fmt = (n) => n.toLocaleString("de-DE", { maximumFractionDigits: 0 });
  const rechne = () => {
    const h = (rN.value * rM.value) / 60;
    $("#cN").textContent = rN.value; $("#cM").textContent = rM.value; $("#cE").textContent = rE.value + " €";
    $("#cH").textContent = (h < 10 ? h.toLocaleString("de-DE", { maximumFractionDigits: 1 }) : fmt(h)) + (h === 1 ? " Stunde" : " Stunden");
    $("#cV").textContent = fmt(h * rE.value) + " €";
  };
  if (rN) { [rN, rM, rE].forEach((r) => r.addEventListener("input", rechne)); rechne(); }

  // Knopf unten am Handy: nur zeigen, wenn weder der Hero noch das Formular im Bild ist
  const sticky = $("#sfSticky");
  if (sticky) {
    const sicht = new Set();
    const io2 = new IntersectionObserver((es) => { es.forEach((e) => e.isIntersecting ? sicht.add(e.target) : sicht.delete(e.target)); sticky.classList.toggle("zeigen", sicht.size === 0); });
    [$(".sf-hero"), $("#warteliste"), $("footer")].forEach((el) => el && io2.observe(el));
  }

  // Rückmeldung nach dem Klick auf den Bestätigungslink in der Mail
  const st = new URLSearchParams(location.search).get("warteliste");
  const texte = {
    bestaetigt: "Danke! Du stehst jetzt auf der Warteliste. Wir melden uns, sobald es losgeht.",
    abgelaufen: "Der Link ist abgelaufen oder wurde schon benutzt. Trag dich einfach nochmal ein.",
    abgemeldet: "Du bist abgemeldet. Deine Daten haben wir gelöscht.",
  };
  if (texte[st]) { const d = $("#wlDone"); d.textContent = texte[st]; d.hidden = false; if (st !== "abgelaufen") $("#wl").hidden = true; }

  const f = $("#wl"), msg = $("#wlMsg"), btn = $("#wlSend");
  const say = (t, ok) => { msg.textContent = t; msg.className = "sf-msg " + (ok ? "ok" : "bad"); };
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!f.checkValidity()) { f.reportValidity(); return; }
    const d = new FormData(f);
    btn.disabled = true; btn.textContent = "Wird gesendet …";
    try {
      const r = await fetch("/api/warteliste", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
        email: d.get("email"), art: d.getAll("art"), anzahl: d.get("anzahl") || "", tarif: d.get("tarif") || "",
        problem: d.get("problem") || "", einwilligung: Boolean(d.get("einwilligung")),
        zeit: Math.round(performance.now()), // Bot-Schutz, siehe functions/api/warteliste.js
      }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { f.reset(); say("Fast geschafft! Schau in dein Postfach (auch im Spam-Ordner) und bestätige deinen Eintrag.", true); }
      else say(j.fehler || "Das hat nicht geklappt. Bitte später nochmal versuchen oder an info@vxbes.de schreiben.");
    } catch { say("Keine Verbindung. Bitte später nochmal versuchen oder an info@vxbes.de schreiben."); }
    btn.disabled = false; btn.textContent = "Jetzt eintragen";
  });
})();

// App-Vorschau: reine Attrappe, sendet nichts
(() => {
  const app = document.getElementById("sfApp"); if (!app) return;
  app.querySelectorAll(".sf-tile").forEach((b) => b.addEventListener("click", () => {
    app.querySelectorAll(".sf-tile").forEach((x) => { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
    b.classList.add("on"); b.setAttribute("aria-pressed", "true");
  }));
  app.querySelectorAll(".sf-modes").forEach((g) => g.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    g.querySelectorAll("button").forEach((x) => x.classList.remove("on")); b.classList.add("on");
  })));
  app.querySelectorAll(".sf-chips").forEach((g) => g.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    g.querySelectorAll("button").forEach((x) => x.classList.remove("on")); b.classList.add("on");
  })));
  const ok = document.getElementById("sfOk");
  document.getElementById("sfSave").addEventListener("click", () => {
    const art = app.querySelector(".sf-tile.on");
    ok.textContent = "Gespeichert (Beispiel): " + (art ? art.textContent : "Standort") + ", Bahnhofstraße 12. Hier wurde nichts gesendet.";
  });
})();
