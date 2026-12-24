// vyra-ny-version.js — VYRA märker själv när en ny version är ute (David 2026-12-24: "den nya ska komma
// in så snabbt som möjligt"). Appen hämtar det senaste vid start, men den som redan hade VYRA öppet låg
// kvar på det gamla tills den startades om.
//
// STUDION frågar aldrig om lov att ladda om: en rad med knappen Uppdatera, och användaren väljer när.
// OVERLAYN har ingen som kan klicka. Den laddar om sig själv, men bara när det är lugnt (lugnt()).
//
// VERSIONEN är listan av ?v=-nummer i studio.html. Varje webbändring höjer minst media.js?v=, och filen
// är liten och hämtas aldrig ur cache (local-server.js cachebar() släpper inte in .html).
//
// SKYDD: samma nya version måste synas två gånger i rad, så en utrullning där gamla och nya servern svarar
// om vartannat inte laddar om någon. Högst en omladdning per version, och overlayer sprider ut sig.
(function (root) {
  'use strict';
  const VARV_MS = 60000, SPRID_MS = 30000, LUGNT_MS = 20000, BATTLE_MS = 180000, NYCKEL = 'vyra-ny-version-laddad';
  const doc = root.document;
  const overlay = new URLSearchParams(root.location.search).has('overlay');
  let min = '', sedd = '', klar = '', gavaAt = 0, battleAt = 0;

  const signatur = html => [...new Set(String(html).match(/[\w./-]+\.(?:js|css)\?v=[\w.-]+/g) || [])].sort().join('|');
  const minne = varde => {
    try { if (varde === undefined) return root.sessionStorage.getItem(NYCKEL) || ''; root.sessionStorage.setItem(NYCKEL, varde) } catch (_) {}
    return '';
  };
  async function hamta() {
    const r = await root.fetch('studio.html', { cache: 'no-store', credentials: 'same-origin' });
    return r && r.ok ? signatur(await r.text()) : '';
  }

  root.addEventListener('vyra-live-event', e => {
    const d = e.detail || {}, typ = String(d.type || '').toLowerCase();
    if (/battle/.test(typ)) battleAt = /end|slut|finish/.test(String(d.battleStatus || '').toLowerCase()) ? 0 : Date.now();
    else if (!/^(like|viewer|member|chat)$/.test(typ)) gavaAt = Date.now();
  });
  function lugnt() {
    const nu = Date.now();
    if (nu - gavaAt < LUGNT_MS || (battleAt && nu - battleAt < BATTLE_MS)) return false;
    try { if (root.VyraAlertQueue && root.VyraAlertQueue.size() > 0) return false } catch (_) {}
    return ![...doc.querySelectorAll('audio,video')].some(m => !m.paused && !m.ended && !m.loop);
  }

  function laddaOm(version) { minne(version); root.location.reload() }
  async function uppdatera(knapp) {
    knapp.disabled = true;
    // Spara det som är på väg till molnet först. Svarar det inte på tre sekunder ligger ändringen kvar lokalt.
    try { await Promise.race([Promise.resolve(root.VyraCloudSync?.push?.()), new Promise(r => root.setTimeout(r, 3000))]) } catch (_) {}
    laddaOm(klar);
  }
  function visaRad() {
    if (doc.querySelector('.ny-version')) return;
    const rad = doc.createElement('div'), text = doc.createElement('span'), knapp = doc.createElement('button'), stang = doc.createElement('button');
    rad.className = 'ny-version'; rad.setAttribute('role', 'status');
    text.textContent = 'Ny version finns';
    knapp.type = stang.type = 'button';
    knapp.className = 'ny-version-knapp'; knapp.textContent = 'Uppdatera'; knapp.onclick = () => uppdatera(knapp);
    stang.className = 'ny-version-stang'; stang.setAttribute('aria-label', 'Stäng'); stang.textContent = '×';
    stang.onclick = () => rad.remove();
    rad.append(text, knapp, stang); doc.body.append(rad);
  }

  async function kolla() {
    let ny = '';
    try { ny = await hamta() } catch (_) { return }
    if (!ny) return;
    if (!min) { min = ny; return }
    if (ny === min) { sedd = ''; return }
    if (ny !== sedd) { sedd = ny; return }
    if (klar === ny || minne() === ny) return;
    klar = ny;
    if (!overlay) return visaRad();
    const vanta = () => { if (lugnt()) return laddaOm(ny); root.setTimeout(vanta, 5000) };
    root.setTimeout(vanta, Math.random() * SPRID_MS);
  }

  // Första svaret, direkt vid laddningen, är versionen sidan själv kör.
  kolla();
  root.setInterval(kolla, VARV_MS);
  root.VyraNyVersion = { kolla, lugnt, signatur };
})(window);
