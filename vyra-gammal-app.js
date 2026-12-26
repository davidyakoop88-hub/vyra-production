// vyra-gammal-app.js — säger till den som har en skrivbordsapp som inte kan uppdatera sig själv.
//
// Från 1.2.14 uppdaterar appen sig vid start (electron-app/store-uppdatering.js). Äldre appar väntar på
// Windows, som bara kan byta dem när de är stängda, och säger inget till användaren (David 2026-12-25:
// "hur ska de veta att ny uppdatering finns"). De hämtar ändå Studion härifrån, så raden når dem.
//
// VERSIONEN läses ur user agent: "vyra-desktop/1.2.11". I webbläsaren finns den inte, och då händer inget.
// PLATSEN är Översikt, högst upp (David valde den 2026-12-25). Den syns aldrig under en sändning och aldrig
// i overlayn. Raden "Ny version finns" (vyra-ny-version.js) är en annan sak: den laddar bara om sidan.
(function (root) {
  'use strict';
  const FORSTA_SJALV = '1.2.14', NYCKEL = 'vyra-gammal-app-senare', VILA_MS = 20 * 3600000;
  const BUTIK = 'https://apps.microsoft.com/detail/9PPKZN2SCJM2';
  const doc = root.document;

  function gammal(ua) {
    const m = /\bvyra-desktop\/(\d+)\.(\d+)\.(\d+)/i.exec(String(ua || ''));
    if (!m) return false;
    const f = FORSTA_SJALV.split('.').map(Number);
    for (let i = 0; i < 3; i++) if (Number(m[i + 1]) !== f[i]) return Number(m[i + 1]) < f[i];
    return false;
  }
  if (new URLSearchParams(root.location.search).has('overlay') || !gammal(root.navigator.userAgent)) return;

  const vilar = () => { try { const t = Number(root.localStorage.getItem(NYCKEL)); return t > 0 && Date.now() - t >= 0 && Date.now() - t < VILA_MS } catch (_) { return false } };
  const live = () => { try { return root.VyraLive.tillstand().live === 'aktiv' } catch (_) { return false } };
  let rad = null;

  function bygg() {
    const el = (typ, klass, text) => { const e = doc.createElement(typ); if (klass) e.className = klass; if (text) e.textContent = text; return e };
    const r = el('div', 'gammal-app'), text = el('p'), senare = el('button', 'gammal-app-senare', 'Senare'), butik = el('a', 'gammal-app-butik', 'Öppna Microsoft Store');
    r.setAttribute('role', 'status');
    text.append(el('b', '', 'VYRA-appen behöver uppdateras.'), ' ', el('span', '', 'Stäng VYRA och uppdatera i Microsoft Store.'));
    senare.type = 'button';
    senare.onclick = () => { try { root.localStorage.setItem(NYCKEL, String(Date.now())) } catch (_) {} visa() };
    butik.href = BUTIK; butik.target = '_blank'; butik.rel = 'noopener';
    r.append(text, senare, butik);
    return r;
  }
  // Mellan sidhuvudet och #view: Studion ritar om #view vid varje sidbyte, och raden ska inte försvinna med den.
  function visa() {
    const vy = doc.getElementById('view');
    if (!vy || live() || vilar()) { if (rad) rad.remove(); return }
    rad = rad || bygg();
    if (rad.nextElementSibling !== vy) vy.before(rad);
  }

  root.addEventListener('vyra-live-tillstand', visa);
  root.setInterval(visa, 60000);
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', visa); else visa();
  root.VyraGammalApp = { gammal, visa };
})(window);
