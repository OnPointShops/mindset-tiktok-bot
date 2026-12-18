/* Drop-Teaser: Slider mit Pfeilen, Punkten, Wischen und Pausenknopf.
   Läuft alle 6 Sekunden von allein weiter, stoppt aber bei Berührung, Fokus und wenn der Slider nicht
   sichtbar ist. Wer reduzierte Bewegung eingestellt hat, bekommt gar keinen Automatikbetrieb.
   Warum Scroll-Snap statt Transform: Wischen am Handy und Tastatur funktionieren dann ohne eigenen Code. */
(() => {
  const track = document.getElementById("tsTrack");
  if (!track) return;
  const slides = [...track.children], dots = document.getElementById("tsDots");
  const pauseBtn = document.getElementById("tsPause");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let idx = 0, timer = null, userPaused = still, sichtbar = true, ueber = false;

  slides.forEach((_, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-label", "Folie " + (i + 1));
    b.addEventListener("click", () => go(i, true));
    dots.appendChild(b);
  });
  const mark = () => [...dots.children].forEach((b, i) => b.setAttribute("aria-selected", i === idx ? "true" : "false"));
  function go(i, byUser) {
    idx = (i + slides.length) % slides.length;
    track.scrollTo({ left: slides[idx].offsetLeft, behavior: still ? "auto" : "smooth" });
    mark(); if (byUser) restart();
  }
  // Beim Wischen den Punkt nachziehen
  let st;
  track.addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(() => {
    const n = Math.round(track.scrollLeft / track.clientWidth); if (n !== idx) { idx = n; mark(); }
  }, 80); }, { passive: true });
  document.getElementById("tsPrev").addEventListener("click", () => go(idx - 1, true));
  document.getElementById("tsNext").addEventListener("click", () => go(idx + 1, true));
  track.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") go(idx + 1, true); if (e.key === "ArrowLeft") go(idx - 1, true); });

  const laeuft = () => !userPaused && sichtbar && !ueber && !document.hidden;
  function restart() { clearInterval(timer); timer = setInterval(() => { if (laeuft()) go(idx + 1, false); }, 6000); }
  const paint = () => { pauseBtn.textContent = userPaused ? "▶" : "❚❚"; pauseBtn.setAttribute("aria-label", userPaused ? "Automatisches Weiterschalten starten" : "Automatisches Weiterschalten anhalten"); };
  pauseBtn.addEventListener("click", () => { userPaused = !userPaused; paint(); });
  ["mouseenter", "focusin", "touchstart"].forEach((e) => track.addEventListener(e, () => { ueber = true; }, { passive: true }));
  ["mouseleave", "focusout"].forEach((e) => track.addEventListener(e, () => { ueber = false; }));
  track.addEventListener("touchend", () => setTimeout(() => { ueber = false; }, 4000), { passive: true });
  if ("IntersectionObserver" in window) new IntersectionObserver((en) => { sichtbar = en[0].isIntersecting; }, { threshold: 0.4 }).observe(track);
  paint(); mark(); restart();
})();
