'use strict';
// VISA LAYOUT I DRIFTCENTRALEN: OBS-sidan i kundvyläge (studio.html?overlay=1&kundvy=<konto>).
//
// Layouten hämtas med adminens inloggning från /api/admin/kunder/<konto>/layout och projiceras i
// minnet precis som en OBS-länk. Ingen händelseström öppnas, inget skrivs, och läget gäller bara i
// overlayläget, bara med ett giltigt konto-id och aldrig om en riktig OBS-nyckel finns i adressen.
// Inloggningsstarten (auth-client.js) hoppas över: den laddade förut adminens EGEN studio ovanpå
// kundens layout, som då ritades tom (uppmätt i lokal VYRA 2026-12-18: 5 widgetar med OBS-nyckel,
// 0 i kundvyn innan auth-client.js fick samma undantag som ?access=).
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const KONTO = '4125e46c-681d-458e-85bb-51a883f205b2', LAYOUT = '76122f76-6646-43c5-ad36-9544235a5ee2';
const living = [];
test.after(() => { while (living.length) living.pop().window.close() });
const settle = (n = 4) => new Promise(r => { let i = 0; const g = () => ++i >= n ? r() : setTimeout(g, 0); g() });

function sida(sok, { svar = { status: 200, body: { ok: true, overlay: { id: LAYOUT, state: { widgets: [{ id: 'w1' }] } } } } } = {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://vyralive.app/studio.html' + sok, runScripts: 'dangerously' });
  living.push(dom);
  const { window } = dom, fetchar = [], projicerat = [], strommar = [], skrivet = [];
  window.fetch = async (url, o = {}) => { fetchar.push({ url: String(url), credentials: o.credentials }); return { ok: svar.status < 300, status: svar.status, json: async () => svar.body } };
  window.EventSource = function (u) { strommar.push(u); this.close = () => {} };
  window.VyraSessionState = { projectReadonlyOverlay: async r => { projicerat.push(r) } };
  window.VyraAuth = { api: async () => { throw Error('VyraAuth ska inte användas i kundvyn') } };
  window.render = () => {};
  const orig = window.Storage.prototype.setItem;
  window.Storage.prototype.setItem = function (k, v) { skrivet.push(k); return orig.call(this, k, v) };
  const s = window.document.createElement('script'); s.textContent = read('overlay-access.js'); window.document.body.append(s);
  return { window, fetchar, projicerat, strommar, skrivet };
}

test('kundvyn hämtar layouten med adminens inloggning och projicerar den utan ström och utan skrivning', async () => {
  const e = sida(`?overlay=1&kundvy=${KONTO}&kundlayout=${LAYOUT}`); await settle();
  assert.deepEqual(e.fetchar, [{ url: `/api/admin/kunder/${KONTO}/layout?overlay=${LAYOUT}`, credentials: 'same-origin' }]);
  assert.equal(e.projicerat.length, 1); assert.equal(JSON.stringify(e.projicerat[0].state), JSON.stringify({ widgets: [{ id: 'w1' }] }));
  assert.deepEqual(e.strommar, []); assert.deepEqual(e.skrivet, []);
  assert.equal(e.window.document.documentElement.dataset.kundvy, 'klar');
});

test('ett nekat svar visas som text och ritar ingenting', async () => {
  const e = sida(`?overlay=1&kundvy=${KONTO}`, { svar: { status: 403, body: { ok: false, error: '<img src=x>Plattformsadministratör krävs' } } }); await settle();
  assert.equal(e.projicerat.length, 0); assert.equal(e.window.document.querySelector('img'), null);
  assert.match(e.window.document.body.textContent, /Plattformsadministratör krävs/); assert.equal(e.window.document.documentElement.dataset.kundvy, 'fel');
});

test('kundvyn gäller bara i overlayläget, med ett giltigt id och aldrig bredvid en OBS-nyckel', async () => {
  for (const sok of [`?kundvy=${KONTO}`, '?overlay=1&kundvy=../../api/x', `?overlay=1&kundvy=${KONTO}&access=${'a'.repeat(40)}`]) {
    const e = sida(sok); await settle();
    assert.ok(!e.fetchar.some(f => f.url.includes('/api/admin/')), sok);
    // Med en OBS-nyckel går sidan den vanliga OBS-vägen; utan overlayläge eller med ett trasigt id ingen alls.
    if (sok.includes('access=')) assert.ok(e.fetchar.every(f => f.url.startsWith('/api/overlay-access/')), sok);
    else assert.equal(e.projicerat.length, 0, sok);
  }
});

test('inloggnings- och betalstarten hoppas över i kundvyn, precis som för en OBS-länk', () => {
  const auth = read('auth-client.js'), betal = read('billing-client.js');
  assert.match(auth, /if\(params\.has\('access'\)\|\|\(params\.get\('overlay'\)==='1'&&params\.has\('kundvy'\)\)\|\|/);
  assert.match(betal, /if\(sok\.has\('access'\)\|\|\(sok\.get\('overlay'\)==='1'&&sok\.has\('kundvy'\)\)\|\|/);
});
