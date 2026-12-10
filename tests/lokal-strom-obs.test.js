'use strict';
// GENVÄGEN FRÅN VYRA DESKTOP TILL OBS (2026-12-09).
//
// Under kvällens LIVE syntes varje händelse i OBS ungefär 7 s efter appen. OBS-länken laddas alltid
// från vyralive.app, så gåvan gick TikTok → appen → molnet → Redis → SSE → OBS även när appen stod på
// samma dator. Nu lyssnar OBS-utgången också på appens egen ström på 127.0.0.1.
//
// Proven här gäller klientens halva (live-client.js), körd på riktigt i en vm-sandlåda:
//   * samma gåva som kommer båda vägarna — först lokalt, sedan via molnet — syns EN gång
//   * genvägen finns och öppnar rätt adress, och händelserna därifrån når widgetarna
//   * ett nej från appen (OBS startad före inloggningen) ger ett nytt försök, inte tystnad för gott
//   * spärren är aldrig strängare än appens egen (120 s): en Stream Deck-knapp av äldre sort bär
//     samma eventKey vid varje tryck
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..');
const KALLA = fs.readFileSync(path.join(ROOT, 'live-client.js'), 'utf8');

function lagring() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}

// En OBS-utgång på vyralive.app: webbläget, med ?overlay=1&access=…
function obsSida({ nu = () => 1_000_000 } = {}) {
  const lyssnare = new Map(), sett = [], kallor = [], timers = [];
  class FalskEventSource {
    constructor(url) { this.url = url; this.readyState = 0; this.lyss = new Map(); kallor.push(this); }
    addEventListener(typ, fn) { if (!this.lyss.has(typ)) this.lyss.set(typ, []); this.lyss.get(typ).push(fn); }
    removeEventListener() {}
    close() { this.readyState = 2; this.stangd = true; }
    skicka(typ, data) { (this.lyss.get(typ) || []).forEach(fn => fn({ data: JSON.stringify(data), lastEventId: '' })); }
  }
  FalskEventSource.CLOSED = 2;
  const sandbox = {
    console: { info() {}, warn() {}, log() {}, error() {} },
    JSON, Math, Number, String, Object, Array, Set, Map, Boolean, Error, URLSearchParams, Promise,
    Date: { now: nu, parse: Date.parse },
    location: { hostname: 'vyralive.app', search: '?overlay=1&access=' + 'x'.repeat(40) },
    navigator: { userAgent: 'Mozilla/5.0 Chrome/127 OBS/32' },
    document: { documentElement: { dataset: {} } },
    localStorage: lagring(), sessionStorage: lagring(),
    fetch: async () => ({ ok: true, headers: { get: () => null } }),
    EventSource: FalskEventSource,
    setTimeout: (fn, ms) => { const h = { fn, ms }; timers.push(h); return h; },
    clearTimeout: h => { const i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1); },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    addEventListener: (typ, fn) => { if (!lyssnare.has(typ)) lyssnare.set(typ, []); lyssnare.get(typ).push(fn); },
    dispatchEvent: ev => { if (ev.type === 'vyra-live-event') sett.push(ev.detail); (lyssnare.get(ev.type) || []).forEach(fn => fn(ev)); return true; },
    VyraCloudFields: { normalizeCloudFields: e => e }
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.runInNewContext(KALLA, sandbox, { filename: 'live-client.js' });
  return { live: sandbox.VyraLive, sett, kallor, timers, dataset: sandbox.document.documentElement.dataset };
}

test('samma gåva lokalt och sedan via molnet syns EN gång', () => {
  const { live, sett } = obsSida();
  // Appens händelse: lokalt löpnummer som id, TikToks identitet i eventKey.
  live.ingest({ id: 1765300000001, type: 'gift', username: 'anna', giftName: 'Rose', diamonds: 1, eventKey: 'gift:7712' });
  // Molnets kopia några sekunder senare: speglad med id = eventKey, på en Redis-ram.
  live.ingest({ id: 'gift:7712', type: 'gift', username: 'anna', giftName: 'Rose', diamonds: 1 }, '1765300007000-0');
  assert.equal(sett.length, 1, `gåvan syntes ${sett.length} gånger i OBS`);
  // En annan gåva släpps förstås igenom.
  live.ingest({ id: 'gift:7713', type: 'gift', username: 'bo', giftName: 'Rose', diamonds: 1 }, '1765300007001-0');
  assert.equal(sett.length, 2);
});

test('åt andra hållet också: molnets kopia först, appens sen, en gång', () => {
  const { live, sett } = obsSida();
  live.ingest({ id: 'like:55', type: 'like', username: 'anna', count: 5 }, '1-0');
  live.ingest({ id: 1765300000009, type: 'like', username: 'anna', count: 5, eventKey: 'like:55' });
  assert.equal(sett.length, 1);
});

test('händelse utan eventKey från appen möter molnets kopia på löpnumret', () => {
  // speglaTillMolnet postar då id = String(lokalt id).
  const { live, sett } = obsSida();
  live.ingest({ id: 1765300000042, type: 'follow', username: 'cia' });
  live.ingest({ id: '1765300000042', type: 'follow', username: 'cia' }, '9-0');
  assert.equal(sett.length, 1);
});

test('OBS-utgången öppnar appens ström på 127.0.0.1 och händelserna därifrån når widgetarna', () => {
  const nu = 2_000_000;
  const { live, sett, kallor, dataset } = obsSida({ nu: () => nu });
  assert.equal(typeof live.lokalStrom, 'function', 'VyraLive.lokalStrom saknas — OBS har ingen genväg från appen');
  live.lokalStrom('0f8e2c1a-1111-4222-8333-944455556666');
  const k = kallor.find(x => x.url.startsWith('http://127.0.0.1:4173/'));
  assert.ok(k, 'ingen ström mot appen öppnades');
  assert.equal(k.url, 'http://127.0.0.1:4173/api/lokal/handelser?overlay=0f8e2c1a-1111-4222-8333-944455556666');
  k.skicka('open', {});
  assert.equal(dataset.lokalStrom, 'ansluten');
  // Appens tidsstämpel är PC-klockans — 20 s efter servern i det här provet.
  k.skicka('live', { id: 77, type: 'gift', username: 'anna', giftName: 'Rose', diamonds: 1, eventKey: 'gift:9', timestamp: nu - 20000 });
  assert.equal(sett.length, 1);
  assert.equal(sett[0].viaLokal, true);
  assert.equal(sett[0].at, nu, '`at` ska vara ankomsten i serverns tid, annars ser gåvan 20 s gammal ut');
  // En andra anrop öppnar ingen andra ström.
  live.lokalStrom('0f8e2c1a-1111-4222-8333-944455556666');
  assert.equal(kallor.filter(x => x.url.startsWith('http://127.0.0.1')).length, 1);
});

test('nej från appen (inte inloggad än) ger nytt försök efter 30 s, inte tystnad för gott', () => {
  const { live, kallor, timers, dataset } = obsSida();
  live.lokalStrom('0f8e2c1a-1111-4222-8333-944455556666');
  const forsta = kallor.at(-1);
  forsta.readyState = 2; forsta.onerror();
  assert.equal(dataset.lokalStrom, 'stangd');
  const omforsok = timers.find(t => t.ms === 30000);
  assert.ok(omforsok, 'inget nytt försök planerades');
  omforsok.fn();
  assert.equal(kallor.filter(x => x.url.startsWith('http://127.0.0.1')).length, 2, 'strömmen öppnades inte igen');
  // Ett vanligt nätfel (appen inte startad) sköter webbläsaren själv: inget eget försök.
  const andra = kallor.at(-1), fore = timers.length;
  andra.readyState = 0; andra.onerror();
  assert.equal(timers.length, fore);
  assert.equal(dataset.lokalStrom, 'vantar');
});

test('spärren är inte strängare än appens egen: samma knapp efter 120 s släpps igenom', () => {
  let nu = 5_000_000;
  const { live, sett } = obsSida({ nu: () => nu });
  live.ingest({ id: 1, type: 'knapp', eventKey: 'scen-a' });
  nu += 121000;
  live.ingest({ id: 2, type: 'knapp', eventKey: 'scen-a' });
  assert.equal(sett.length, 2, 'ett andra tryck efter 120 s tystades');
});

test('ett långt molnavbrott: det servern spelar upp igen syns inte en gång till', () => {
  let nu = 8_000_000;
  const { live, sett } = obsSida({ nu: () => nu });
  live.ingest({ id: 1, type: 'gift', username: 'anna', giftName: 'Rose', eventKey: 'gift:avbrott', viaLokal: true });
  // Molnet borta i tio minuter. När strömmen är tillbaka skickar servern allt sedan Last-Event-ID.
  nu += 600000;
  live.ingest({ id: 'gift:avbrott', type: 'gift', username: 'anna', giftName: 'Rose' }, '1765300600000-0');
  assert.equal(sett.length, 1, 'gåvan visades igen efter avbrottet');
  // En nyckel som är längre än vad servern behåller (160 tecken) möts ändå.
  const lang = 'gift:' + 'a'.repeat(190);
  live.ingest({ id: 2, type: 'gift', username: 'bo', eventKey: lang, viaLokal: true });
  live.ingest({ id: lang.slice(0, 160), type: 'gift', username: 'bo' }, '1765300600001-0');
  assert.equal(sett.length, 2);
});
