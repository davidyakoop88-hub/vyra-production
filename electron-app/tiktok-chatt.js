'use strict';
// TIKTOK-SIDAN SOM CHATTBOTEN SKRIVER I (se chattbot.js för reglerna). Kunden loggar in själv, en gång, i ett
// vanligt fönster på TikToks egen sida. Därefter öppnas kundens egen sändning i ett fönster som aldrig visas
// (David 2026-12-25: "ska inte öppna en till flik") och raden skrivs i TikToks egen chattruta.
//
// GRÄNSERNA:
//   • Appen läser aldrig lösenord och aldrig värdet i en kaka, bara OM inloggningen finns.
//   • Visar TikTok en robotkontroll stannar allt. Den löses aldrig, och ingenting döljer vad appen är.
//   • Fönstret kan bara vara på tiktok.com, får inga rättigheter och laddar inte ner något.
const LAGER = 'persist:vyra-tiktok-chatt';
const RAKNAS_SOM_TIKTOK = u => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)tiktok\.com$/.test(x.hostname); } catch { return false; } };

// Körs i TikTok-sidan. Läser vilken ruta man skriver i, om en robotkontroll visas och vilket konto som är inloggat.
const TITTA = `(() => {
  const syns = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 40 && r.height > 8 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0; };
  const ord = e => [e.getAttribute('placeholder'), e.getAttribute('data-placeholder'), e.getAttribute('aria-label'), e.getAttribute('data-e2e'), e.closest('[data-e2e]')?.getAttribute('data-e2e'), e.parentElement?.innerText].join(' ').toLowerCase();
  const alla = [...document.querySelectorAll('[contenteditable]:not([contenteditable="false"]),textarea,input[type="text"],input:not([type])')].filter(syns);
  const chatt = alla.filter(e => !/search|sök|suche/.test(ord(e)) && /chat|comment|kommentar|say something|säg något|type|skriv|message|meddelande/.test(ord(e)));
  document.querySelectorAll('[data-vyra-chatt]').forEach(e => e.removeAttribute('data-vyra-chatt'));
  const ruta = chatt.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
  if (ruta) ruta.setAttribute('data-vyra-chatt', '1');
  const kontroll = [...document.querySelectorAll('[id*="captcha" i],[class*="captcha" i],iframe[src*="captcha" i]')].some(syns);
  const a = document.querySelector('a[data-e2e="nav-profile"],[data-e2e="nav-profile"] a,a[data-e2e="profile-icon"]');
  const m = a && (a.getAttribute('href') || '').match(/@([\\w.]+)/);
  return { ruta: !!ruta, text: ruta ? String(ruta.value ?? ruta.innerText ?? '').trim() : '', kontroll, konto: m ? m[1] : '' };
})()`;

// prov: { bas, tillaten } styr bara om adresserna i provet mot en låtsassida.
function skapaTiktokChatt({ BrowserWindow, session, log = () => {}, ikon, prov = null, vila = ms => new Promise(r => setTimeout(r, ms)), nu = Date.now }) {
  const bas = prov ? prov.bas : 'https://www.tiktok.com', tillaten = u => RAKNAS_SOM_TIKTOK(u) || !!(prov && String(u).startsWith(prov.bas));
  let dolt = null, inlogg = null, laddad = 0, visar = '';
  const lager = () => session.fromPartition(LAGER);
  const lever = f => !!f && !f.isDestroyed();
  const inloggad = async () => (await lager().cookies.get({ url: bas, name: 'sessionid' })).length > 0;
  const titta = f => f.webContents.executeJavaScript(TITTA, true);
  function nyttFonster(val) {
    const s = lager();
    s.setPermissionRequestHandler((_w, _p, cb) => cb(false)); s.setPermissionCheckHandler(() => false);
    if (!s.__vyraNej) { s.__vyraNej = true; s.on('will-download', e => e.preventDefault()); }
    const f = new BrowserWindow({ width: 1180, height: 820, autoHideMenuBar: true, icon: ikon, ...val,
      webPreferences: { partition: LAGER, contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, backgroundThrottling: false } });
    f.setMenu?.(null); f.webContents.setAudioMuted(true);
    f.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    f.webContents.on('will-navigate', (e, u) => { if (!tillaten(u)) e.preventDefault(); });
    f.webContents.on('render-process-gone', () => { if (lever(f)) f.destroy(); });
    return f;
  }
  function stang() { if (lever(dolt)) dolt.destroy(); dolt = null; visar = ''; }

  async function oppna(konto) {
    if (!await inloggad()) { stang(); return { ok: false, fel: 'utloggad' }; }
    if (!lever(dolt) || visar !== konto) {
      stang(); dolt = nyttFonster({ show: false, skipTaskbar: true, title: 'VYRA chatt' }); visar = konto; laddad = nu();
      dolt.loadURL(`${bas}/@${konto}/live`).catch(e => log('chattbot: sidan gick inte att öppna', e.message));
      return { ok: false, fel: 'vantar' };
    }
    if (dolt.webContents.isLoadingMainFrame()) return { ok: false, fel: 'vantar' };
    const s = await titta(dolt);
    if (s.kontroll) return { ok: false, kontroll: true };
    if (s.konto && s.konto.toLowerCase() !== konto.toLowerCase()) { stang(); return { ok: false, fel: 'utloggad' }; }
    if (s.ruta) return { ok: true };
    if (nu() - laddad > 60000) { laddad = nu(); dolt.webContents.reload(); }   // sändningen hade kanske inte börjat
    return { ok: false, fel: 'vantar' };
  }
  const enter = w => { for (const type of ['keyDown', 'char', 'keyUp']) w.sendInputEvent({ type, keyCode: type === 'char' ? '\r' : 'Enter' }); };
  async function skriv(text) {
    if (!lever(dolt)) return { ok: false };
    const w = dolt.webContents, f = await titta(dolt);
    if (f.kontroll) return { ok: false, kontroll: true };
    if (!f.ruta) return { ok: false };
    const js = k => w.executeJavaScript(k, true);
    await js(`(()=>{const e=document.querySelector('[data-vyra-chatt]');e.click();e.focus();${f.text ? "if('value' in e)e.select();else{const r=document.createRange();r.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(r)}" : ''}})()`);
    await vila(300); await w.insertText(text); await vila(500);
    if ((await titta(dolt)).text !== text) return { ok: false };
    enter(w); await vila(1200);
    let e = await titta(dolt);
    // En @-lista kan ta emot första Enter. Står exakt samma text kvar har inget skickats: tryck en gång till.
    if (!e.kontroll && e.text === text) { enter(w); await vila(1200); e = await titta(dolt); }
    return { ok: !e.kontroll && !e.text, kontroll: e.kontroll };
  }
  // Kunden loggar in själv. Svaret är kontonamnet, eller '' om fönstret stängdes.
  async function loggaIn() {
    if (lever(inlogg)) { inlogg.show(); inlogg.focus(); return ''; }
    stang(); const f = inlogg = nyttFonster({ width: 520, height: 780, title: 'Logga in på TikTok' });
    f.loadURL(await inloggad() ? `${bas}/` : `${bas}/login`).catch(e => log('chattbot: inloggningen gick inte att öppna', e.message));
    let hem = false;
    while (lever(f)) {
      await vila(1000);
      try {
        if (!lever(f)) break;
        if (!await inloggad()) continue;
        const s = await titta(f);
        if (s.konto) { await lager().cookies.flushStore(); f.destroy(); return s.konto; }
        if (!hem && !s.kontroll) { hem = true; f.setSize(1180, 820); await f.loadURL(`${bas}/`).catch(() => {}); }
      } catch { /* sidan byts */ }
    }
    return '';
  }
  async function loggaUt() {
    stang(); if (lever(inlogg)) inlogg.destroy();
    await lager().clearStorageData({ storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'cachestorage'] });
    await lager().cookies.flushStore();
  }
  return { oppna, skriv, stang, loggaIn, loggaUt, inloggad, fonster: () => dolt };
}
module.exports = { skapaTiktokChatt, RAKNAS_SOM_TIKTOK, LAGER };
