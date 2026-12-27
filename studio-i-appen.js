// studio-i-appen.js — studion används i VYRA-appen, hemsidan visar kontosidan (Davids beslut 2026-12-27).
//
// Laddas i <head> på studio.html, direkt efter demoskyddet (vyra-demo-lage.js) och före allt annat, så att webbläsaren aldrig hinner hämta studions
// hundra skript bara för att skickas vidare.
//
// Orört:
//   * appen: fönstret mot vyralive.app under inloggningen (Electron i user agent) och den lokala studion (127.0.0.1)
//   * sändningslänkarna: ?overlay, ?access och ?kundvy, alltså OBS, LIVE Studio, startsidans telefon och Driftcentralen
//   * lokal utveckling och proven
// ?webb=1 är plattformsadminens väg in. Alla andra skickas till kontosidan när inloggningen svarat.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  if (location.protocol === 'file:' || /^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname)) return;
  if (/\bElectron\//.test(navigator.userAgent)) return;
  if (q.has('overlay') || q.has('access') || q.has('kundvy')) return;
  // Frågedelen följer med: ?verify-email, ?reset-password, ?billing och ?tiktok läses av kontosidan.
  const tillKontot = () => location.replace('konto.html' + location.search + location.hash);
  if (q.get('webb') !== '1') { tillKontot(); return }
  addEventListener('vyra-auth-ready', e => {
    if (!(e.detail && e.detail.user && e.detail.user.isPlatformAdmin)) location.replace('konto.html');
  });
})();
