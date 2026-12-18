'use strict';
// Tre fel ur widgetgenomgången 2026-12-14, bevisade på riktig kedja (studio + OBS-källa + Desktop).
//
//   1. Desktop-chatten bar ingen `comment`. tiktok-service.js lägger chattraden i `name`, och
//      local-server.js:s cleanEvent hade inget comment-fält. Ordjakten, Quiz och Chattavataren läser
//      `comment` — de reagerade aldrig på chatt via VYRA Desktop.
//   2. Topplistan räknade historiken dubbelt när /api/events svarade innan live-client.js satt
//      VyraLive.ingest: record() direkt, och sedan samma händelse en gång till via live-client.
//      UPPMÄTT: en like om 9 visade 18 i en OBS-källa öppnad efter den.
//   3. Gåvofyrverkeriets temakort (t.ex. Supernova) kastade "reading 'label'": FW_THEMES[theme]
//      där theme redan är temats objekt.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), net = require('net');

const ROT = path.join(__dirname, '..');

const ledigPort = () => new Promise((ok, fel) => {
  const s = net.createServer(); s.on('error', fel);
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); });
});

test('Desktop: chattraden bär comment, en gåva får ingen', { timeout: 20000 }, async t => {
  const { startLocalServer } = require(path.join(ROT, 'electron-app', 'local-server.js'));
  const port = await ledigPort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vyra-chatt-'));
  const server = await startLocalServer(ROT, port, { dataDir });
  t.after(() => { try { (server && server.close) ? server.close() : null; } catch (_) {} });
  const bas = `http://127.0.0.1:${port}`;
  const post = e => fetch(bas + '/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e) });
  // Exakt så som tiktok-service.js sänder: texten i `name`.
  await post({ type: 'chat', username: 'tittare', name: 'KATT', eventKey: 'c1' });
  await post({ type: 'chatcommand', username: 'mod', name: '!d1', isModerator: true, eventKey: 'c2' });
  await post({ type: 'gift', username: 'givare', name: 'Givaren', giftName: 'Rose', coins: 1, eventKey: 'g1' });
  const { events } = await (await fetch(bas + '/api/events?after=0')).json();
  const av = k => events.find(e => e.eventKey === k);
  assert.equal(av('c1').comment, 'KATT', 'chattens text når inte widgetarna som comment');
  assert.equal(av('c2').comment, '!d1', 'chattkommandot når inte avataren som comment');
  assert.equal(av('g1').comment, '', 'en gåva fick avsändarens namn som chattkommentar');
});

// Kör den riktiga live-leaderboard.js i en sandlåda med riktiga timers.
function topplista({ historik, ingestEfterMs }) {
  const lyss = {};
  const noop = () => {};
  const el = () => ({ querySelector: () => null, querySelectorAll: () => [], closest: () => null, dataset: {}, style: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, textContent: '', innerHTML: '', children: [], append: noop, remove: noop });
  const store = new Map();
  const sb = {
    console, JSON, Math, Number, String, Object, Array, Date, Set, Map, Boolean, Error, Promise,
    setInterval: () => 0, clearInterval: noop, setTimeout, clearTimeout,
    addEventListener: (n, fn) => { (lyss[n] = lyss[n] || []).push(fn); }, removeEventListener: noop,
    dispatchEvent: ev => { (lyss[ev.type] || []).forEach(fn => fn(ev)); return true; },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    location: { search: '' }, URLSearchParams,
    document: { querySelector: () => null, querySelectorAll: () => [], createElement: el, body: el() },
    fetch: () => Promise.resolve({ json: () => Promise.resolve({ events: historik }) })
  };
  sb.window = sb; sb.globalThis = sb;
  vm.runInNewContext(fs.readFileSync(path.join(ROT, 'live-leaderboard.js'), 'utf8'), sb, { filename: 'live-leaderboard.js' });
  // live-client.js kommer upp SENARE, med spärren, och levererar själv samma historik.
  setTimeout(() => {
    const sedda = new Set();
    const ingest = e => { if (sedda.has(e.id)) return; sedda.add(e.id); sb.dispatchEvent(new sb.CustomEvent('vyra-live-event', { detail: e })); };
    sb.VyraLive = { ingest };
    historik.forEach(ingest);
  }, ingestEfterMs);
  return { likes: u => { const r = sb.VyraLeaderboard.getTop('likes', 10).find(x => x.username === u); return r ? r.likes : 0; } };
}

test('topplistan räknar historiken en gång även när live-client kommer sent', { timeout: 10000 }, async () => {
  const lista = topplista({ historik: [{ id: 1, type: 'like', username: 'tittare', name: 'Tittare', count: 9 }], ingestEfterMs: 300 });
  await new Promise(r => setTimeout(r, 900));
  assert.equal(lista.likes('tittare'), 9, 'en like om 9 räknades mer än en gång');
});

test('Gåvofyrverkeriets temakort läser etiketten ur temat självt', () => {
  const kod = fs.readFileSync(path.join(ROT, 'gift-fireworks.js'), 'utf8');
  // map(([key,theme]) => ...) — theme är objektet; FW_THEMES[theme] blir undefined och kastar.
  assert.ok(!/FW_THEMES\[theme\]\.label/.test(kod), 'FW_THEMES[theme] slår upp med objektet som nyckel');
});
