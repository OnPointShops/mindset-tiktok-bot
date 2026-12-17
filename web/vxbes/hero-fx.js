/* Hero-Effekte der Startseite: Lichtkegel, der dem Zeiger folgt, Equalizer unter dem Slogan ("Vibes")
   und Druckwelle samt Wackeln, wenn man das Logo antippt. Leichtgewichtig (CSS-Variablen, kein Canvas),
   damit es auch auf älteren Geräten läuft. Ohne Bewegung (prefers-reduced-motion) bleibt es still. */
(() => {
  const hero = document.querySelector(".hero");
  if (!hero) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Equalizer unter dem Slogan: reine CSS-Balken, Verzögerung pro Balken
  const tag = hero.querySelector(".tagline");
  if (tag && !hero.querySelector(".eq")) {
    const eq = document.createElement("div");
    eq.className = "eq"; eq.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 21; i++) { const b = document.createElement("i"); b.style.setProperty("--d", (i * 0.09).toFixed(2) + "s"); b.style.setProperty("--h", (0.35 + Math.abs(Math.sin(i * 0.9)) * 0.65).toFixed(2)); eq.appendChild(b); }
    tag.after(eq);
  }
  if (reduce) return;

  // Lichtkegel folgt dem Zeiger (nur mit Maus/Stift, Touch bekommt den ruhigen Standardpunkt)
  let raf = 0, mx = 50, my = 38;
  const paint = () => { raf = 0; hero.style.setProperty("--mx", mx + "%"); hero.style.setProperty("--my", my + "%"); };
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const r = hero.getBoundingClientRect();
    mx = ((e.clientX - r.left) / r.width) * 100; my = ((e.clientY - r.top) / r.height) * 100;
    if (!raf) raf = requestAnimationFrame(paint);
  }, { passive: true });

  // Logo antippen: Druckwelle und kurzes Wackeln der Buchstaben
  const mark = hero.querySelector(".hero-mark");
  if (mark) {
    mark.addEventListener("pointerdown", (e) => {
      const r = mark.getBoundingClientRect(), ring = document.createElement("span");
      ring.className = "shock"; ring.style.left = e.clientX - r.left + "px"; ring.style.top = e.clientY - r.top + "px";
      mark.appendChild(ring); ring.addEventListener("animationend", () => ring.remove());
      mark.classList.remove("vibe"); void mark.offsetWidth; mark.classList.add("vibe");
    });
    mark.addEventListener("animationend", (e) => { if (e.animationName === "sfVibe") mark.classList.remove("vibe"); });
  }
})();
