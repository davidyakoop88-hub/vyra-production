// studio-i-appen.js — sändningslänken finns bara i VYRA-appen (Davids beslut 2026-12-27 och 2026-12-29).
//
// Studion är öppen i webbläsaren: kunden loggar in, ser och flyttar sina widgetar. Länken till OBS och
// TikTok LIVE Studio visas och skapas däremot bara i appen. `VyraIWebblasaren` säger var vi är:
//   media.js            länkraden i Layout blir en hänvisning till appen
//   overlay-access.js   skapar inga länkar (allt som vill ha en länk går genom den)
//   övriga              knapparna döljs, overlay-access.css och de moduler som ritar dem
//
// Räknas inte som webbläsaren:
//   * appen: fönstret mot vyralive.app under inloggningen (Electron i user agent) och den lokala studion (127.0.0.1)
//   * sändningslänkarna: ?overlay, ?access och ?kundvy, alltså OBS, LIVE Studio, startsidans telefon och Driftcentralen
//   * lokal utveckling och proven
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  if (location.protocol === 'file:' || /^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname)) return;
  if (/\bElectron\//.test(navigator.userAgent)) return;
  if (q.has('overlay') || q.has('access') || q.has('kundvy')) return;
  // Tillbaka från TikTok: började kunden i studion här stannar hen här, annars började hen i appen.
  let harifran = false;
  try { harifran = sessionStorage.getItem('vyra-webbstudio') === '1'; sessionStorage.setItem('vyra-webbstudio', '1') } catch (_) {}
  // Betald, på väg att hämta appen eller verifierad från appen: kontosidan har rätt besked och knapp.
  if (q.has('billing') || q.get('intent') === 'download' || (q.has('tiktok') && !harifran)) {
    location.replace('konto.html' + location.search + location.hash); return;
  }
  window.VyraIWebblasaren = true;
  document.documentElement.classList.add('i-webblasaren');
})();
