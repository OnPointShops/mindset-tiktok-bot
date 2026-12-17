/* Neon-Einlauf im Shop-Hero: Regen auf der Backsteinwand und Neustart per Klick/Tipp aufs Logo.
   Die Leuchtröhren selbst sind reines CSS (shop.css). Ohne Bewegung (prefers-reduced-motion) bleibt alles still. */
(() => {
  const wall = document.querySelector(".wall"), cv = document.querySelector(".neon-rain"), neon = document.querySelector(".neon");
  if (!wall || !cv) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = cv.getContext("2d");
  let w = 0, h = 0, drops = [], run = false, raf = 0;
  const size = () => {
    const r = wall.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    w = cv.width = Math.round(r.width * dpr); h = cv.height = Math.round(r.height * dpr);
    const n = Math.round(Math.min(160, r.width / 8));
    drops = Array.from({ length: n }, () => mk(dpr, true));
  };
  const mk = (dpr, anywhere) => ({ x: Math.random() * w, y: anywhere ? Math.random() * h : -20, l: (10 + Math.random() * 22) * dpr, v: (9 + Math.random() * 9) * dpr, a: 0.15 + Math.random() * 0.3 });
  const tick = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1; 
    for (const d of drops) {
      ctx.strokeStyle = `rgba(190,200,255,${d.a})`; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.l * 0.12, d.y + d.l); ctx.stroke();
      d.y += d.v; d.x -= d.v * 0.12;
      if (d.y > h) { d.y = -d.l; d.x = Math.random() * w; }
    }
    raf = run ? requestAnimationFrame(tick) : 0;
  };
  size(); addEventListener("resize", size, { passive: true });
  // nur laufen lassen, solange der Hero sichtbar ist
  new IntersectionObserver(([e]) => { run = e.isIntersecting; if (run && !raf) tick(); }, { threshold: 0.05 }).observe(wall);
  // Antippen startet den Einlauf neu: Klon ersetzt das Original, die CSS-Animationen beginnen von vorn
  if (neon) neon.addEventListener("click", () => { const c = neon.cloneNode(true); neon.replaceWith(c); c.addEventListener("click", () => c.replaceWith(c.cloneNode(true))); });
})();
