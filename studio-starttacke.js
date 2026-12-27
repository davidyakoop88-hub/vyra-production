// studio-starttacke.js — det gamla skalet syns aldrig när appen laddar studion (David 2026-12-27).
//
// Grundvyn i studio.html och studio.js är det gamla utseendet; studio-natt.js och overview-premium.js ritar
// om den. Appens startruta (electron-app/main.js) döljer det vid den första visningen, men inte när ett redan
// synligt fönster byter sida efter en inloggning, och inte när starten tar mer än 30 sekunder.
//
// Bara i appen (Electron), aldrig i sändningen. Täcket ligger UNDER inloggningsrutan (z-index 50000).
// Det lyfts när den nya studion är ritad, när en spärr ska läsas, eller senast efter 45 sekunder.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search), rot = document.documentElement;
  if (!/\bElectron\//.test(navigator.userAgent) || q.has('overlay') || q.has('access') || q.has('kundvy')) return;
  const stil = document.createElement('style');
  stil.textContent = 'html.studio-laddar::before{content:"";position:fixed;inset:0;z-index:49999;background:url(assets/logo/vyra-live-lockup.svg?v=1) center/220px auto no-repeat,radial-gradient(circle at 50% 15%,#2a0c3d,#07030b 55%)}html.studio-laddar{overflow:hidden}';
  document.head.append(stil);
  rot.classList.add('studio-laddar');
  // Samma villkor som NY_STUDIO_RITAD i electron-app/main.js.
  const ritad = () => { const v = document.getElementById('view'); return document.readyState !== 'loading' && !!window.VyraNatt && !!window.VyraPremiumHome && !!v && !/Live-engagemang/.test(v.textContent) };
  // Inloggningssteget mot molnet (?desktop-auth) byter sida när kontot är klart; där ligger täcket kvar till dess.
  const inloggning = q.has('desktop-auth'), start = Date.now();
  const tid = setInterval(() => {
    if ((!inloggning && ritad()) || document.querySelector('.entitlement-gate') || Date.now() - start > 45000) {
      clearInterval(tid); rot.classList.remove('studio-laddar'); stil.remove();
    }
  }, 50);
})();
