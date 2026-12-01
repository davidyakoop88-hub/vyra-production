'use strict';
// OVERLAYN TOG STUDIONS SPARLÅS ÄVEN I LOKALT LÄGE — RÖTT FÖRST (uppmätt 2026-12-01).
//
// #851 stängde vägen för en INLOGGAD studio: overlayn projicerar molnets layout läsande. Men den
// lokala vägen — ingen inloggning, lokalt läge, skrivbordsappen — gick kvar genom
// VyraSessionState.projectLocalSession(), både via `vyra-auth-local` och via reservvägen efter
// 400 ms. Det är en SKRIVBAR projektion ('local-committed'): overlay-fliken tog markören och skrev
// om vyra-state. Studions nästa sparning fick 'lost-ownership', syncFromWinner kastade ändringen,
// fliken gick till 'studio-readonly' och ALLT därefter sparades bara i minnet.
//
// Uppmätt i Chromium mot main (e23c6287), studio + overlay-flik i samma profil, tre ändringar:
//   utan overlay-flik:  efter omladdning {ojRubrik:"MIN RUBRIK", x:123, ojOrd:"ZEBRA…", poäng:555}
//   med overlay-flik:   första ändringen borta direkt, och efter omladdning ALLA borta
//                       {ojRubrik:"ORDJAKTEN", x:66, ojOrd:"KATT…", poäng:100} — utan ett ord i UI:t.
//
// Overlayn ska bara VISA den lokala layouten: projectReadonlyOverlay (minne, inget lås, ingen
// markör), och följa studions sparningar via storage-händelsen.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'cloud-sync.js'), 'utf8');

function makeEnv({ search = '', state = { widgets: [{ id: 'w1', type: 'templateWordHunt', x: 66 }] } } = {}) {
  const store = new Map();
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
    key: i => [...store.keys()][i],
    get length() { return store.size }
  };
  if (state) localStorage.setItem('vyra-state', JSON.stringify(state));
  localStorage.setItem('vyra-extras', '{"a":1}');
  const skrivningar = [];
  const sparadSetItem = localStorage.setItem;
  const lyssnare = {}, timeouts = [];
  const lokala = [], lasande = [], aktiva = [];
  let ritningar = 0;
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, append() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], set innerHTML(v) {}, dataset: {} });
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    JSON, Object, Array, String, Number, Math, Map, Set, Boolean, Error, Promise, Date, isNaN, URLSearchParams,
    setTimeout: (fn, ms) => { timeouts.push({ fn, ms }); return timeouts.length }, clearTimeout: () => {},
    setInterval: () => 0, clearInterval: () => {},
    localStorage, location: { search },
    document: { hidden: false, documentElement: { classList: { contains: () => false } }, querySelectorAll: () => [], querySelector: () => null, createElement: el, body: { append() {} } },
    addEventListener: (typ, fn) => { (lyssnare[typ] = lyssnare[typ] || []).push(fn) },
    VyraAuth: { api: async () => ({ overlays: [] }), isLocalSession: () => true, lastDetail: () => null },
    VyraSessionState: {
      canPush: () => false, canQueue: () => false,
      beginProjection: () => ({ projectionId: 'p' }),
      projectActive: async (token, opts) => { aktiva.push(opts.mode); return { ok: true } },
      projectReadonlyOverlay: async req => { lasande.push(req); return { ok: true } },
      projectLocalSession: async () => { lokala.push(1); return { ok: true } },
    },
    render() { ritningar++ },
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.root = sandbox;
  vm.runInNewContext(SOURCE, sandbox, { filename: 'cloud-sync.js' });
  // Skrivningar räknas först efter laddningen: det är overlayns uppstart som prövas.
  localStorage.setItem = (k, v) => { skrivningar.push(k); return sparadSetItem(k, v) };
  const sand = (typ, detail) => (lyssnare[typ] || []).forEach(fn => fn(detail));
  const reservvagen = () => timeouts.filter(t => t.ms === 400).forEach(t => t.fn());
  return { localStorage, lokala, lasande, aktiva, skrivningar, sand, reservvagen, ritningar: () => ritningar };
}
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise(r => setImmediate(r)) };

for (const [namn, starta] of [['vyra-auth-local', env => env.sand('vyra-auth-local', {})], ['reservvägen efter 400 ms', env => env.reservvagen()]]) {
  test(`overlayn i lokalt läge (${namn}) projicerar läsande — aldrig projectLocalSession`, async () => {
    const env = makeEnv({ search: '?overlay=1' });
    starta(env); await settle();
    assert.equal(env.lokala.length, 0, 'overlayn anropade projectLocalSession — det är så den tog studions sparlås');
    assert.deepEqual(env.aktiva, []);
    assert.equal(env.lasande.length, 1, 'overlayn ska visa den lokala layouten via projectReadonlyOverlay');
    assert.equal(env.lasande[0].state.widgets[0].x, 66);
    assert.equal(env.lasande[0].extras['vyra-extras'], '{"a":1}');
    assert.deepEqual(env.skrivningar, [], `overlayn skrev ${env.skrivningar.join(', ')}`);
  });
}

test('overlayn i lokalt läge följer studions sparningar, fortfarande läsande', async () => {
  const env = makeEnv({ search: '?overlay=1' });
  env.sand('vyra-auth-local', {}); await settle();
  const ritadeFore = env.ritningar();
  env.localStorage.setItem('vyra-state', JSON.stringify({ widgets: [{ id: 'w1', type: 'templateWordHunt', x: 123 }] }));
  env.sand('storage', { key: 'vyra-state' }); await settle();
  assert.equal(env.lasande.length, 2, 'en sparning i studion ska nå overlayn');
  assert.equal(env.lasande[1].state.widgets[0].x, 123);
  // Utan omritning ligger den nya layouten bara i minnet — uppmätt i Chromium: overlayn stod kvar
  // på x 66 efter en flytt till 300 i studion.
  assert.ok(env.ritningar() > ritadeFore, 'overlayn ska ritas om när studion sparat');
  env.sand('storage', { key: 'vyra-live-event' }); await settle();
  assert.equal(env.lasande.length, 2, 'andra nycklar ska inte projicera om layouten');
  assert.equal(env.lokala.length, 0);
});

test('overlayn utan sparad layout visar tomt läsande, och skapar ingen', async () => {
  const env = makeEnv({ search: '?overlay=1', state: null });
  env.sand('vyra-auth-local', {}); await settle();
  assert.equal(env.lokala.length, 0);
  assert.equal(env.lasande.length, 1);
  assert.equal(env.lasande[0].state, null);
  assert.deepEqual(env.skrivningar, []);
});

test('studion i lokalt läge är oförändrad: projectLocalSession som förut', async () => {
  for (const starta of [env => env.sand('vyra-auth-local', {}), env => env.reservvagen()]) {
    const env = makeEnv({ search: '' });
    starta(env); await settle();
    assert.equal(env.lokala.length, 1);
    assert.equal(env.lasande.length, 0);
  }
});
