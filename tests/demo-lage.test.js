'use strict';
// DEMOLÄGET (vyra-demo-lage.js) — skyddet som låter startsidans telefon köra VYRA:s riktiga
// widgetar utan att röra besökarens egen data. Startsidan och studion delar adress och därmed
// lagring; utan skyddet kunde en besökare som använder VYRA få sin layout överskriven av demon.
//
// Här prövas skyddet för sig, i en låtsasmiljö: vad som byts ut med demo=1, att ingenting byts ut
// utan, och att det laddas före alla andra skript i studio.html. Helheten mot en riktig studio och
// riktig lagring prövas i tests/browser/demo-lage.browser.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..');
const KALLA = fs.readFileSync(path.join(ROOT, 'vyra-demo-lage.js'), 'utf8');

function miljo(search) {
  const riktig = new Map([['vyra-state', '{"widgets":[{"id":"kundens"}]}']]);
  const hamtat = [];
  const lyssnare = {};
  const win = {
    location: { search, href: 'https://vyralive.app/studio.html' + search, origin: 'https://vyralive.app' },
    localStorage: { getItem: k => riktig.get(k) ?? null, setItem: (k, v) => riktig.set(k, String(v)), removeItem: k => riktig.delete(k) },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: { open: () => ({ riktig: true }) },
    caches: { open: () => Promise.resolve({ riktig: true }) },
    BroadcastChannel: function RiktigKanal() { this.riktig = true; },
    EventSource: function RiktigEventSource() { this.riktig = true; },
    WebSocket: function RiktigWebSocket() { this.riktig = true; },
    navigator: { locks: { riktig: true }, sendBeacon: () => true },
    fetch: url => { hamtat.push(String(url)); return Promise.resolve({ ok: true }); },
    XMLHttpRequest: function () {},
    open: () => ({ riktigtFonster: true }),
    addEventListener: (typ, fn) => { (lyssnare[typ] = lyssnare[typ] || []).push(fn); },
    setTimeout: (fn) => fn(),
    URL, URLSearchParams, Map, Promise, Event: class { constructor(t) { this.type = t; } },
    document: { createElement: () => ({}), body: { appendChild() {} } }
  };
  win.XMLHttpRequest.prototype.open = function () {};
  win.XMLHttpRequest.prototype.send = function () {};
  win.window = win;
  vm.runInNewContext(KALLA, win, { filename: 'vyra-demo-lage.js' });
  return { win, riktig, hamtat, lyssnare };
}

test('utan demo=1 rörs ingenting — inte ens i overlay-läget', () => {
  for (const search of ['', '?overlay=1', '?demo=1', '?overlay=1&demo=0']) {
    const { win, riktig } = miljo(search);
    assert.equal(win.VyraDemoLage, undefined, search);
    assert.equal(win.localStorage.getItem('vyra-state'), riktig.get('vyra-state'), search);
    assert.equal(new win.BroadcastChannel('x').riktig, true, search);
    assert.equal(win.navigator.locks.riktig, true, search);
  }
});

test('med demo=1 är lagringen i minnet: tom vid start, och besökarens riktiga lagring orörd', () => {
  const { win, riktig } = miljo('?overlay=1&demo=1');
  assert.equal(win.VyraDemoLage.aktiv, true);
  assert.equal(win.localStorage.getItem('vyra-state'), null, 'demon fick läsa besökarens layout');
  win.localStorage.setItem('vyra-state', '{"widgets":[]}');
  win.sessionStorage.setItem('x', '1');
  assert.equal(riktig.get('vyra-state'), '{"widgets":[{"id":"kundens"}]}', 'demon skrev över besökarens layout');
  assert.equal(win.localStorage.length, 1);
});

test('med demo=1 når demon inte besökarens andra flikar, media eller cache', async () => {
  const { win } = miljo('?overlay=1&demo=1');
  assert.notEqual(new win.BroadcastChannel('vyra').riktig, true, 'BroadcastChannel pratar med studiofliken');
  assert.notEqual(win.navigator.locks.riktig, true, 'navigator.locks delas med studiofliken');
  const req = win.indexedDB.open('vyra-media');
  assert.notEqual(req.riktig, true, 'IndexedDB med besökarens media öppnades');
  await assert.rejects(win.caches.open('vyra'));
  assert.equal(win.navigator.sendBeacon('/api/x'), false);
  assert.equal(win.open('https://exempel.se'), null);
});

test('med demo=1: bara statiska filer från samma server och TikToks gåvovideor', async () => {
  const { win, hamtat } = miljo('?overlay=1&demo=1');
  const t = win.VyraDemoLage.tillaten;
  for (const ok of ['studio.js?v=1', '/assets/gifts/events/8371_Lion.png', 'https://vyralive.app/a.webm',
    'https://sf16-webcast.tiktokcdn.com/obj/x/lejon.zip']) assert.equal(t(ok), true, ok);
  for (const nej of ['/api/auth/config', '/api/events?after=0', '/events?after=0', '/api/status.json',
    'https://vyralive.app/api/x.json', 'https://exempel.se/a.js', 'http://sf16-webcast.tiktokcdn.com/a.zip',
    'https://tiktokcdn.com.ond.example/a.zip', 'javascript:alert(1)']) assert.equal(t(nej), false, nej);
  await assert.rejects(win.fetch('/api/auth/config'));
  await win.fetch('studio.js');
  assert.deepEqual(hamtat, ['studio.js'], 'API-anropet gick ut på nätet');
  assert.ok(win.VyraDemoLage.stoppade.includes('/api/auth/config'));
  const es = new win.EventSource('/api/events');
  assert.notEqual(es.riktig, true); assert.equal(es.readyState, 3);
  assert.notEqual(new win.WebSocket('wss://vyralive.app/ws').riktig, true);
});

test('studio.html laddar skyddet före alla andra skript', () => {
  const html = fs.readFileSync(path.join(ROOT, 'studio.html'), 'utf8');
  const forsta = html.match(/<script\b[^>]*>/i);
  assert.ok(forsta, 'inget skript i studio.html');
  assert.match(forsta[0], /src="vyra-demo-lage\.js\?v=/, `första skriptet är ${forsta[0]} — skyddet måste köras innan något annat läser lagringen`);
});

test('demolayouten laddas bara av skyddet, aldrig av studio.html direkt', () => {
  const html = fs.readFileSync(path.join(ROOT, 'studio.html'), 'utf8');
  assert.doesNotMatch(html, /vyra-demo\.js/);
  assert.match(KALLA, /vyra-demo\.js\?v=/);
  assert.match(fs.readFileSync(path.join(ROOT, 'vyra-demo.js'), 'utf8'), /if \(!root\.VyraDemoLage \|\| !root\.VyraDemoLage\.aktiv\) return;/);
});
