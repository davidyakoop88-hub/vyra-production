// landing-natt.js — startsidans gaming-avsnitt (2026-12-02, förslaget "start-l" som David godkände).
// Temaknapparna byter bilden till ett annat tema. Bilderna är studions riktiga förhandsvisningar
// (assets/spellayout/<tema>/forhandsvisning.webp). Inget annat på sidan rörs härifrån.
(function () {
  'use strict';
  var bild = document.querySelector('[data-natt-tema-bild]');
  var namn = document.querySelector('[data-natt-tema-namn]');
  var knappar = document.querySelectorAll('[data-natt-tema]');
  if (!bild || !knappar.length) return;
  knappar.forEach(function (k) {
    k.addEventListener('click', function () {
      knappar.forEach(function (x) { x.setAttribute('aria-pressed', String(x === k)); });
      bild.src = k.getAttribute('data-natt-tema');
      bild.alt = 'Gaming overlay med temat ' + k.textContent;
      if (namn) namn.textContent = k.textContent;
    });
  });
})();
