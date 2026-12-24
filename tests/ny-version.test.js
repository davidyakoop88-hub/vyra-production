// NY VERSION (David 2026-12-24): Studion visar en rad med Uppdatera, overlayn laddar om sig själv i lugnt läge.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const KOD = fs.readFileSync(path.join(__dirname, '..', 'vyra-ny-version.js'), 'utf8');
const sida = v => `<script src="media.js?v=${v}"></script><link rel="stylesheet" href="studio.css?v=1">`;

async function rigg(fraga = '') {
  const w = new JSDOM('<body></body>', { url: 'http://127.0.0.1:4173/studio.html' + fraga, runScripts: 'outside-only' }).window;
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

test('samma version: ingen rad och ingen omladdning', async () => {
  const r = await rigg(); await r.varv(); await r.varv();
  assert.equal(r.w.document.querySelector('.ny-version'), null);
});

test('Studion: raden kommer när den nya versionen synts två gånger, och laddar aldrig om själv', async () => {
  const r = await rigg(); r.l.svar = sida('2');
  await r.varv(); assert.equal(r.w.document.querySelector('.ny-version'), null, 'ett enda svar räcker inte');
  await r.varv(); await r.varv();
  assert.equal(r.w.document.querySelectorAll('.ny-version').length, 1);
  r.tick(); assert.equal(r.l.om, 0);
});

test('Uppdatera sparar först och laddar sedan om', async () => {
  const r = await rigg(); let sparat = 0; r.w.VyraCloudSync = { push: async () => { sparat++ } };
  r.l.svar = sida('2'); await r.varv(); await r.varv();
  r.w.document.querySelector('.ny-version-knapp').click();
  await new Promise(f => setImmediate(f));
  assert.deepEqual([sparat, r.l.om], [1, 1]);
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
  assert.equal(r.w.document.querySelector('.ny-version'), null, 'raden får aldrig synas i sändningen');
  r.tick(); assert.equal(r.l.om, 0, 'laddade om mitt i en battle');
  r.event({ type: 'battle', battleStatus: 'ended' }); r.tick(); assert.equal(r.l.om, 0, 'laddade om med ett fyrverkeri i kön');
  r.w.VyraAlertQueue = { size: () => 0 }; r.event({ type: 'gift' }); r.tick(); assert.equal(r.l.om, 0, 'laddade om direkt efter en gåva');
  assert.equal(r.w.VyraNyVersion.lugnt(), false);
  const nu = Date.now; Date.now = () => nu() + 21000;
  try { r.tick() } finally { Date.now = nu }
  assert.equal(r.l.om, 1);
  await r.varv(); r.tick(); assert.equal(r.l.om, 1, 'samma version fick ladda om igen');
});

test('nätfel och tomt svar gör ingenting', async () => {
  const r = await rigg(); r.l.svar = '<h1>502</h1>'; await r.varv(); await r.varv();
  assert.equal(r.w.document.querySelector('.ny-version'), null);
});
