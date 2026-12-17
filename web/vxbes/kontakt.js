/* Kontakt-Fenster: Ein Klick auf eine Adresse info@vxbes.de öffnet ein Formular auf der Seite.
   Das Absenden geht an /api/anfrage (Cloudflare Function, verschickt per Resend), das Mailprogramm
   des Besuchers wird nicht gebraucht. Warum so: Ein normaler Mail-Link kann nur das Mailprogramm öffnen.
   Rückfall: Ist der Versand nicht eingerichtet oder offline, öffnet sich erst dann eine fertig
   ausgefüllte Mail, und es wird nie "gesendet" gemeldet, wenn der Server es nicht bestätigt hat.
   Eigenständig (kein main.js nötig), damit es auf allen Seiten gleich läuft. */
(() => {
  const MAIL = "info@vxbes.de";
  const MAX_ZEICHEN = 5000;
  const BETREFF = "Kontakt über die Seite";
  let dlg, geoeffnet = 0;

  const css = `
  .kt-dlg{border:1px solid rgba(255,45,122,.45);border-radius:18px;background:#101012;color:#f4f4f6;padding:0;width:min(92vw,460px);box-shadow:0 20px 70px rgba(0,0,0,.7),0 0 40px rgba(255,45,122,.18)}
  .kt-dlg::backdrop{background:rgba(0,0,0,.72);backdrop-filter:blur(3px)}
  .kt-in{padding:22px;display:grid;gap:12px;font:16px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}
  .kt-in h2{margin:0;font-size:1.25rem}
  .kt-in p{margin:0;color:#b9b9c2;font-size:.92rem}
  .kt-in label{display:grid;gap:5px;font-size:.88rem;color:#d6d6dd}
  .kt-in input,.kt-in textarea{font:inherit;color:#fff;background:#18181b;border:1px solid #2c2c33;border-radius:10px;padding:11px 12px;width:100%;box-sizing:border-box}
  .kt-in textarea{min-height:120px;resize:vertical}
  .kt-in input:focus,.kt-in textarea:focus{outline:2px solid #ff2d7a;outline-offset:1px}
  .kt-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  .kt-send{background:linear-gradient(135deg,#ff2d7a,#ff5c9a);color:#fff;border:0;border-radius:999px;padding:12px 22px;font:inherit;font-weight:700;cursor:pointer}
  .kt-send:disabled{opacity:.6;cursor:wait}
  .kt-x{margin-left:auto;background:none;border:0;color:#b9b9c2;font-size:1.3rem;cursor:pointer;padding:4px 8px}
  .kt-msg{min-height:1.3em;font-size:.9rem}
  .kt-msg.ok{color:#7dffb0}.kt-msg.bad{color:#ff7aa8}
  .kt-small{font-size:.78rem!important}
  .kt-small a{color:#ff7aa8}`;

  function bauen() {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    dlg = document.createElement("dialog"); dlg.className = "kt-dlg"; dlg.setAttribute("aria-label", "Nachricht an VXBES");
    dlg.innerHTML = `<form class="kt-in" novalidate>
      <div class="kt-row"><h2>Schreib uns</h2><button type="button" class="kt-x" aria-label="Schließen">✕</button></div>
      <p>Die Nachricht geht direkt an uns. Du brauchst kein E-Mail-Programm.</p>
      <label>Name<input name="name" autocomplete="name" required maxlength="120"></label>
      <label>Deine E-Mail (für die Antwort)<input name="email" type="email" autocomplete="email" required maxlength="160"></label>
      <label>Nachricht<textarea name="nachricht" required maxlength="${MAX_ZEICHEN}"></textarea></label>
      <div class="kt-row"><button class="kt-send" type="submit">Absenden</button></div>
      <div class="kt-msg" role="status" aria-live="polite"></div>
      <p class="kt-small">Alle Felder sind Pflicht. Wir nutzen deine Angaben nur, um zu antworten. Versand über Resend (USA), Details in der <a href="/datenschutz.html">Datenschutzerklärung</a>. Lieber per Mailprogramm? <a href="mailto:${MAIL}" data-kt-roh>${MAIL}</a></p>
    </form>`;
    document.body.appendChild(dlg);
    const f = dlg.querySelector("form"), msg = dlg.querySelector(".kt-msg"), btn = dlg.querySelector(".kt-send");
    const say = (t, c) => { msg.textContent = t; msg.className = "kt-msg " + (c || ""); };
    dlg.querySelector(".kt-x").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // Klick auf den Hintergrund schließt
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = f.name.value.trim(), email = f.email.value.trim(), text = f.nachricht.value.trim();
      if (!name || !text || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return say("Bitte Name, gültige E-Mail und Nachricht ausfüllen.", "bad");
      const fd = new FormData();
      fd.append("art", BETREFF); fd.append("Name", name); fd.append("E-Mail", email); fd.append("Nachricht", text);
      fd.append("Seite", location.pathname);
      fd.append("zx_zeit", Math.round(performance.now() - geoeffnet + 1000)); // Bot-Schutz, siehe functions/api/anfrage.js
      btn.disabled = true; say("Wird gesendet …");
      try {
        const r = await fetch("/api/anfrage", { method: "POST", body: fd });
        if (!r.ok) throw new Error(String(r.status));
        f.reset(); say("Danke! Ist angekommen. Wir melden uns.", "ok");
      } catch {
        const body = `Name: ${name}\nE-Mail: ${email}\n\n${text}\n\nGesendet über vxbes.de`;
        location.href = `mailto:${MAIL}?subject=${encodeURIComponent("VXBES · " + BETREFF)}&body=${encodeURIComponent(body)}`;
        say(`Der direkte Versand klappt gerade nicht. Dein E-Mail-Programm öffnet sich mit der fertigen Nachricht. Falls nicht: ${MAIL}`, "bad");
      } finally { btn.disabled = false; }
    });
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (!a || a.hasAttribute("data-kt-roh") || a.closest(".kt-dlg")) return;
    // Nur unsere Adresse ohne eigenen Betreff/Text (die füllt das Mailprogramm aus und bleibt wie sie ist)
    if (a.getAttribute("href").toLowerCase() !== "mailto:" + MAIL) return;
    if (typeof HTMLDialogElement !== "function" || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (!dlg) bauen();
    geoeffnet = performance.now();
    dlg.showModal();
    dlg.querySelector("input").focus();
  });
})();
