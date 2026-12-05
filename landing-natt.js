// landing-natt.js — startsidans gaming-avsnitt (2026-12-02, förslaget "start-l" som David godkände)
// och menyn i sidhuvudet på telefon (2026-12-03).
// Temaknapparna byter bilden till ett annat tema. Bilderna är skärmdumpar ur studions layoutvy med
// temat lagt (assets/startsida/studio-tema-<tema>.webp, 2026-12-03): förhandsvisningarna förut hade
// en målad streamer och en målad spelbild i fälten, där OBS i verkligheten lägger kamera och spel.
(function () {
  'use strict';
  var bild = document.querySelector('[data-natt-tema-bild]');
  var namn = document.querySelector('[data-natt-tema-namn]');
  var knappar = document.querySelectorAll('[data-natt-tema]');
  if (bild && knappar.length) {
    knappar.forEach(function (k) {
      k.addEventListener('click', function () {
        knappar.forEach(function (x) { x.setAttribute('aria-pressed', String(x === k)); });
        bild.src = k.getAttribute('data-natt-tema');
        bild.alt = 'Temat ' + k.textContent + ' i VYRA:s studio';
        if (namn) namn.textContent = k.textContent;
      });
    });
  }

  // AVATAREN (David 2026-12-04, avatar-webbpaket): huvudklippet är dans 3 + magdans, de andra spelas
  // var för sig och fogas aldrig ihop. Ljudet är av tills besökaren slår på det; byte av klipp
  // behåller det besökaren valt. Hela 9:16-rutan syns (object-fit: contain i landing-natt.css).
  var video = document.querySelector('[data-avatar-video]');
  var avNamn = document.querySelector('[data-avatar-namn]');
  var klipp = document.querySelectorAll('[data-avatar-klipp]');
  if (video && klipp.length) {
    klipp.forEach(function (k) {
      k.addEventListener('click', function () {
        klipp.forEach(function (x) { x.setAttribute('aria-pressed', String(x === k)); });
        var tyst = video.muted;
        video.src = k.getAttribute('data-avatar-klipp');
        video.muted = tyst;
        video.setAttribute('aria-label', 'Avataren: ' + k.textContent);
        if (avNamn) avNamn.textContent = k.textContent;
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      });
    });
  }

  // MENYN PÅ TELEFON (David 2026-12-03). På dator står länkarna i sidhuvudet; på telefon ryms de
  // inte bredvid loggan och Logga in, så en knapp fäller ut samma länkar (och SV | EN) under
  // sidhuvudet. Ett tryck på en länk, Esc eller ett tryck utanför stänger menyn. Inloggningen rörs inte.
  var meny = document.getElementById('natt-meny');
  var knapp = document.querySelector('[data-natt-meny]');
  var topp = knapp && knapp.closest('.natt-topp');
  if (!meny || !knapp || !topp) return;
  function satt(oppen, fokusTillbaka) {
    knapp.setAttribute('aria-expanded', String(oppen));
    knapp.setAttribute('aria-label', oppen ? 'Stäng menyn' : 'Meny');
    topp.classList.toggle('meny-oppen', oppen);
    if (!oppen && fokusTillbaka) knapp.focus();
  }
  knapp.addEventListener('click', function () { satt(knapp.getAttribute('aria-expanded') !== 'true'); });
  meny.addEventListener('click', function (e) { if (e.target.closest('a')) satt(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && knapp.getAttribute('aria-expanded') === 'true') satt(false, true);
  });
  document.addEventListener('click', function (e) {
    // Ett tryck utanför menyn, också på slöjan under den (sidhuvudets ::after, där målet är sidhuvudet självt), stänger.
    if (knapp.getAttribute('aria-expanded') === 'true' && (!topp.contains(e.target) || e.target === topp)) satt(false);
  });
  // Blir fönstret så brett att länkarna står i sidhuvudet igen stängs menyn.
  if (window.matchMedia) {
    var dator = window.matchMedia('(min-width:901px)');
    var byt = function () { if (dator.matches) satt(false); };
    if (dator.addEventListener) dator.addEventListener('change', byt); else if (dator.addListener) dator.addListener(byt);
  }
})();
