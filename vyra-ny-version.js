// vyra-ny-version.js — VYRA märker själv när en ny version är ute (David 2026-12-24: "den nya ska komma
// in så snabbt som möjligt"). Appen hämtar det senaste vid start, men den som redan hade VYRA öppet låg
// kvar på det gamla tills den startades om.
//
// INGEN KNAPP (David 2026-12-29: "appen ska uppdatera av sig själv"). Både Studion och overlayn laddar om
// sig själva när det är lugnt (lugnt()). Studion väntar dessutom tills man inte är live och ingen har rört
// den på en minut (ledig()), sparar först och öppnar samma sida igen.
// Precis före omladdningen måste servern svara: när appens motor hade stannat blev fönstret svart.
//
// VERSIONEN är listan av ?v=-nummer i studio.html. Varje webbändring höjer minst media.js?v=, och filen
// är liten och hämtas aldrig ur cache (local-server.js cachebar() släpper inte in .html).
//
// SKYDD: samma nya version måste synas två gånger i rad, så en utrullning där gamla och nya servern svarar
// om vartannat inte laddar om någon. Högst en omladdning per version, och overlayer sprider ut sig.
(function (root) {
  'use strict';
  const VARV_MS = 60000, SPRID_MS = 30000, LUGNT_MS = 20000, BATTLE_MS = 180000, NYCKEL = 'vyra-ny-version-laddad';
  const ORORD_MS = 60000, LIVE_MS = 300000, SIDA = 'vyra-ny-version-sida';
  const doc = root.document;
  const overlay = new URLSearchParams(root.location.search).has('overlay');
  let min = '', sedd = '', klar = '', gavaAt = 0, battleAt = 0, liveAt = 0, rordAt = Date.now(), utkast = null, vantar = false;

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
    liveAt = Date.now();
    if (/battle/.test(typ)) battleAt = /end|slut|finish/.test(String(d.battleStatus || '').toLowerCase()) ? 0 : Date.now();
    else if (!/^(like|viewer|member|chat)$/.test(typ)) gavaAt = Date.now();
  });
  function lugnt() {
    const nu = Date.now();
    if (nu - gavaAt < LUGNT_MS || (battleAt && nu - battleAt < BATTLE_MS)) return false;
    try { if (root.VyraAlertQueue && root.VyraAlertQueue.size() > 0) return false } catch (_) {}
    return ![...doc.querySelectorAll('audio,video')].some(m => !m.paused && !m.ended && !m.loop);
  }

  // STUDION. En text som någon skrivit och som fortfarande står på sidan kan vara osparad: då väntar vi.
  if (!overlay) {
    for (const typ of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) root.addEventListener(typ, () => { rordAt = Date.now() }, { capture: true, passive: true });
    root.addEventListener('input', e => {
      rordAt = Date.now();
      const f = e.target;
      if (f && f.matches && f.matches('textarea,input:not([type]),input[type=text],input[type=search],input[type=url],input[type=email],input[type=password],input[type=number],[contenteditable]')) utkast = f;
    }, true);
  }
  const syns = e => !e.hidden && e.getClientRects().length > 0;
  function ledig() {
    const nu = Date.now();
    if (nu - rordAt < ORORD_MS || (liveAt && nu - liveAt < LIVE_MS)) return false;
    try { if (root.VyraLive.tillstand().live === 'aktiv') return false } catch (_) {}
    try { if (/^(saving|conflict)$/.test(root.VyraCloudSync.status())) return false } catch (_) {}
    try { if (root.YT.get('latSpelare').getPlayerState() === 1) return false } catch (_) {}   // en önskad låt spelas
    if (utkast && utkast.isConnected && String(utkast.value ?? utkast.textContent ?? '').trim()) return false;
    return ![...doc.querySelectorAll('[aria-modal="true"],dialog[open],.cs-modal,.cs-conflict')].some(syns);
  }
  function minnsSidan() {
    const b = doc.querySelector('aside [data-view].active,aside [data-extra].active');
    try { if (b) root.sessionStorage.setItem(SIDA, b.dataset.view ? 'view:' + b.dataset.view : 'extra:' + b.dataset.extra) } catch (_) {}
  }
  function oppnaSidan() {
    let v = '';
    try { v = root.sessionStorage.getItem(SIDA) || ''; root.sessionStorage.removeItem(SIDA) } catch (_) {}
    const m = /^(view|extra):([\w-]+)$/.exec(v);
    if (m && v !== 'view:home') doc.querySelector(`aside [data-${m[1]}="${m[2]}"]`)?.click();
  }

  const kan = () => lugnt() && (overlay || ledig());
  async function byt() {
    if (!kan()) return false;
    let svar = '';
    try { svar = await hamta() } catch (_) {}
    if (!svar) return false;
    if (svar === min) { klar = ''; vantar = false; return true }   // utläggningen togs tillbaka
    // Spara det som är på väg till molnet först. Svarar det inte på tre sekunder ligger ändringen kvar lokalt.
    if (!overlay) try { await Promise.race([Promise.resolve(root.VyraCloudSync?.push?.()), new Promise(r => root.setTimeout(r, 3000))]) } catch (_) {}
    if (!kan()) return false;
    minne(svar); if (!overlay) minnsSidan();
    root.location.reload();
    return true;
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
    if (vantar) return;
    vantar = true;
    const vanta = async () => { if (!await byt()) root.setTimeout(vanta, 5000) };
    root.setTimeout(vanta, Math.random() * SPRID_MS);
  }

  // Första svaret, direkt vid laddningen, är versionen sidan själv kör.
  kolla();
  if (!overlay) { if (doc.readyState === 'complete') oppnaSidan(); else root.addEventListener('load', oppnaSidan, { once: true }) }
  root.setInterval(kolla, VARV_MS);
  root.VyraNyVersion = { kolla, lugnt, ledig, signatur };
})(window);
