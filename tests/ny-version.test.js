// NY VERSION (David 2026-12-29: "appen ska uppdatera av sig själv"): Studion och overlayn laddar om sig själva i lugnt läge.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const KOD = fs.readFileSync(path.join(__dirname, '..', 'vyra-ny-version.js'), 'utf8');
const sida = v => `<script src="media.js?v=${v}"></script><link rel="stylesheet" href="studio.css?v=1">`;

async function rigg(fraga = '', kropp = '', fore = () => {}) {
  const w = new JSDOM(`<body>${kropp}</body>`, { url: 'http://127.0.0.1:4173/studio.html' + fraga, runScripts: 'outside-only' }).window;
  fore(w);
  const l = { svar: sida('1'), timrar: [], om: 0 };
  w.fetch = async () => ({ ok: true, text: async () => l.svar });
  w.setInterval = () => 0;
  w.setTimeout = f => { l.timrar.push(f); return 0 };
  // location.reload går inte att byta ut i jsdom: koden läser den genom root, så en omslagen root räknar.
  const loc = { search: w.location.search, reload: () => { l.om++ } };
  const root = new Proxy(w, { get: (t, k) => k === 'location' ? loc : typeof t[k] === 'function' && !/^[A-Z]/.test(String(k)) ? t[k].bind(t) : t[k], set: (t, k, v) => { t[k] = v; return true } });
  new Function('window', 'URLSearchParams', KOD)(root, w.URLSearchParams);
  await new Promise(r => setImmediate(r));
  const varv = async () => { await w.VyraNyVersion.kolla() };
  const event = d => w.dispatchEvent(new w.CustomEvent('vyra-live-event', { detail: d }));
  return { w, l, varv, event, tick: () => l.timrar.splice(0).forEach(f => f()) };
}

const vanta = async () => { for (let i = 0; i < 6; i++) await new Promise(f => setImmediate(f)) };
// Flyttar klockan framåt och kör de väntande timrarna, som när tiden går på riktigt.
async function efter(ms, r) { const nu = Date.now; Date.now = () => nu() + ms; try { r.tick(); await vanta() } finally { Date.now = nu } }
async function nyUte(r) { r.l.svar = sida('2'); await r.varv(); await r.varv() }

test('samma version: ingen omladdning', async () => {
  const r = await rigg(); await r.varv(); await r.varv(); await efter(61000, r);
  assert.equal(r.l.om, 0);
});

test('Studion laddar om själv, utan knapp, när ingen rört den på en minut, och sparar först', async () => {
  const r = await rigg(); let sparat = 0; r.w.VyraCloudSync = { status: () => 'synced', push: async () => { sparat++ } };
  r.l.svar = sida('2'); await r.varv(); await efter(61000, r); assert.equal(r.l.om, 0, 'ett enda svar räcker inte');
  await r.varv();
  assert.equal(r.w.document.querySelector('button'), null, 'ingen knapp');
  await efter(0, r); assert.equal(r.l.om, 0, 'laddade om medan någon arbetade');
  await efter(61000, r); assert.deepEqual([sparat, r.l.om], [1, 1]);
});

test('Studion laddar aldrig om under en live, och gör det när den är slut', async () => {
  const r = await rigg(); let live = 'aktiv'; r.w.VyraLive = { tillstand: () => ({ live }) };
  await nyUte(r); await efter(61000, r); assert.equal(r.l.om, 0);
  live = 'inte aktiv'; r.event({ type: 'like' }); await efter(61000, r); assert.equal(r.l.om, 0, 'en händelse för en minut sedan betyder live');
  await efter(301000, r); assert.equal(r.l.om, 1);
});

test('Studion väntar på osparad text, öppen ruta, synkkonflikt och musik', async () => {
  const r = await rigg(), d = r.w.document; await nyUte(r);
  const falt = d.createElement('input'); d.body.append(falt); falt.value = '!discord'; falt.dispatchEvent(new r.w.Event('input', { bubbles: true }));
  await efter(61000, r); assert.equal(r.l.om, 0, 'texten hade gått förlorad'); falt.remove();
  const ruta = d.createElement('div'); ruta.setAttribute('aria-modal', 'true'); ruta.getClientRects = () => [1]; d.body.append(ruta);
  await efter(61000, r); assert.equal(r.l.om, 0, 'en ruta var öppen'); ruta.remove();
  r.w.VyraCloudSync = { status: () => 'conflict' }; await efter(61000, r); assert.equal(r.l.om, 0, 'konflikten måste lösas först'); delete r.w.VyraCloudSync;
  r.w.YT = { get: () => ({ getPlayerState: () => 1 }) }; await efter(61000, r); assert.equal(r.l.om, 0, 'en låt spelades'); delete r.w.YT;
  await efter(61000, r); assert.equal(r.l.om, 1);
});

test('svarar inte servern laddas ingenting om: fönstret blev svart (David 2026-12-29)', async () => {
  for (const fraga of ['', '?overlay=1']) {
    const r = await rigg(fraga); await nyUte(r); const ok = r.w.fetch;
    r.w.fetch = async () => { throw new TypeError('Failed to fetch') };
    await efter(61000, r); assert.equal(r.l.om, 0, 'laddade om mot en död server ' + fraga);
    r.w.fetch = ok; await efter(61000, r); assert.equal(r.l.om, 1);
  }
});

test('en utläggning som togs tillbaka laddar inte om', async () => {
  const r = await rigg(); await nyUte(r); r.l.svar = sida('1'); await efter(61000, r); assert.equal(r.l.om, 0);
});

test('samma sida öppnas igen efter omladdningen', async () => {
  const meny = '<aside><nav><button data-view="home"></button><button class="active" data-extra="chatbot"></button></nav></aside>';
  const r = await rigg('', meny); await nyUte(r); await efter(61000, r);
  assert.equal(r.w.sessionStorage.getItem('vyra-ny-version-sida'), 'extra:chatbot');
  let klick = 0; const r2 = await rigg('', meny, w => { w.sessionStorage.setItem('vyra-ny-version-sida', 'extra:chatbot'); w.document.querySelector('[data-extra]').onclick = () => klick++ });
  r2.w.dispatchEvent(new r2.w.Event('load')); assert.equal(klick, 1);
  assert.equal(r2.w.sessionStorage.getItem('vyra-ny-version-sida'), null);
});

test('en utrullning där gamla och nya servern svarar om vartannat stör ingen', async () => {
  const r = await rigg('?overlay=1');
  for (const v of ['2', '1', '2', '1']) { r.l.svar = sida(v); await r.varv() }
  r.tick(); assert.equal(r.l.om, 0);
});

test('overlayn väntar ut gåva, battle och kö, och laddar sedan om en gång', async () => {
  const r = await rigg('?overlay=1');
  r.event({ type: 'battle', battleStatus: 'active' }); r.w.VyraAlertQueue = { size: () => 1 };
  r.l.svar = sida('2'); await r.varv(); await r.varv();
  assert.equal(r.w.document.body.children.length, 0, 'inget får synas i sändningen');
  r.tick(); await vanta(); assert.equal(r.l.om, 0, 'laddade om mitt i en battle');
  r.event({ type: 'battle', battleStatus: 'ended' }); r.tick(); await vanta(); assert.equal(r.l.om, 0, 'laddade om med ett fyrverkeri i kön');
  r.w.VyraAlertQueue = { size: () => 0 }; r.event({ type: 'gift' }); r.tick(); await vanta(); assert.equal(r.l.om, 0, 'laddade om direkt efter en gåva');
  assert.equal(r.w.VyraNyVersion.lugnt(), false);
  const nu = Date.now; Date.now = () => nu() + 21000;
  try { r.tick(); await vanta() } finally { Date.now = nu }
  assert.equal(r.l.om, 1);
  await r.varv(); r.tick(); await vanta(); assert.equal(r.l.om, 1, 'samma version fick ladda om igen');
});

test('nätfel och tomt svar gör ingenting', async () => {
  const r = await rigg(); r.l.svar = '<h1>502</h1>'; await r.varv(); await r.varv();
  await efter(61000, r); assert.equal(r.l.om, 0);
});
