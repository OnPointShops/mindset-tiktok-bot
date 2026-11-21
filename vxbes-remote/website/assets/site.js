/* VXBES Website: nur kleine Helfer. Die Seite muss ohne dieses Skript
   vollständig lesbar bleiben; alles hier ist Komfort. Kein Tracking, keine
   Cookies, kein Speichern im Browser. */
(function () {
  'use strict';
  document.documentElement.classList.add('js');

  // Menü auf dem Handy
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    });
  }

  // Fehlende Screenshots verstecken, damit der Platzhalter im Rahmen sichtbar
  // bleibt statt eines kaputten Bild-Symbols. Die Dateien kommen später nach.
  function markMissing(img) { img.classList.add('is-missing'); }
  Array.prototype.forEach.call(document.querySelectorAll('.phone-screen img'), function (img) {
    if (img.complete && img.naturalWidth === 0) markMissing(img);
    img.addEventListener('error', function () { markMissing(img); });
  });

  // Wer weniger Bewegung möchte, bekommt die Videos angehalten und mit Steuerung.
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce && reduce.matches) {
    Array.prototype.forEach.call(document.querySelectorAll('video[autoplay]'), function (v) {
      v.removeAttribute('autoplay'); v.pause(); v.controls = true;
    });
  }

  // Kopieren-Knöpfe an Befehlen
  Array.prototype.forEach.call(document.querySelectorAll('.code'), function (box) {
    var pre = box.querySelector('pre');
    if (!pre || !navigator.clipboard) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'copy'; b.textContent = 'Kopieren';
    b.setAttribute('aria-label', 'Befehl kopieren');
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(pre.innerText.trim()).then(function () {
        b.textContent = 'Kopiert'; b.classList.add('done');
        setTimeout(function () { b.textContent = 'Kopieren'; b.classList.remove('done'); }, 1800);
      }, function () { b.textContent = 'Markieren und kopieren'; });
    });
    box.appendChild(b);
  });

  // Suche im Hilfe-Center: filtert Artikel nach allen eingegebenen Wörtern.
  var input = document.getElementById('search');
  if (input) {
    var articles = Array.prototype.slice.call(document.querySelectorAll('[data-article]'));
    var groups = Array.prototype.slice.call(document.querySelectorAll('[data-group]'));
    var status = document.getElementById('search-status');
    var empty = document.getElementById('no-results');
    var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u'); }; // ä und ae finden dasselbe
    var texts = articles.map(function (a) { return norm(a.textContent + ' ' + (a.getAttribute('data-keywords') || '')); });
    var run = function () {
      var words = norm(input.value).split(/\s+/).filter(Boolean);
      var hits = 0;
      articles.forEach(function (a, i) {
        var ok = words.every(function (w) { return texts[i].indexOf(w) !== -1; });
        a.hidden = !ok;
        if (ok) hits++;
        // Bei einer Suche Treffer gleich aufklappen, damit man die Lösung sieht
        var d = a.matches('details') ? a : null;
        if (d) d.open = words.length > 0 && ok;
      });
      groups.forEach(function (g) { g.hidden = !g.querySelector('[data-article]:not([hidden])'); });
      if (empty) empty.classList.toggle('show', words.length > 0 && hits === 0);
      if (status) status.textContent = words.length ? (hits === 1 ? '1 Artikel gefunden' : hits + ' Artikel gefunden') : '';
    };
    input.addEventListener('input', run);
    var q = new URLSearchParams(location.search).get('q');
    if (q) { input.value = q; run(); }
  }
})();
