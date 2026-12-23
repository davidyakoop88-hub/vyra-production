'use strict';
// GÅVOTIMERN (gavotimer.js) — nedräkningen som gåvor förlänger. Provet vaktar att tiden kommer ur
// serverns räknare och inte ur händelserna, att studion och OBS räknar samma sekund, att paus, ny tid
// per mynt och ny sändning inte tappar eller dubblar tid, och att noll är noll.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
const Metrics = require('../server/goal-metrics.js');
test.after(closeAll);
const ROOT = path.join(__dirname, '..');

function rigg({ overlay = false, modell = 'led', extra = {} } = {}) {
  const h = createDom({ url: 'https://vyralive.app/studio.html' + (overlay ? '?overlay=1' : ''), state: { widgets: [], projectName: 'timer' } });
  const mal = { rad: null, klar: true };
  h.window.VyraGoals = { read: () => mal.rad, isReady: () => mal.klar, refresh: async () => ({ ok: true }), subscribe() {} };
  h.load('gavotimer.js');
  const { state } = h.window.eval('({ state })');
  const w = Object.assign(h.window.VyraWidgets.create('catalog:vyrapaket:timer:' + modell), { id: 't1' }, extra);
  state.widgets.push(w);
  return { h, w, mal, T: h.window.VyraGavotimer, mynt: (progress, epoch = 1) => { mal.rad = { epoch, progress }; } };
}
const nara = (a, b, msg) => assert.ok(Math.abs(a - b) < 400, `${msg || ''} ${a} ≠ ${b}`);
const MIN = 60000;

test('tre utseenden ur katalogen, samma widgettyp', () => {
  const { h, T } = rigg();
  for (const [m, sel] of [['led', '.gt-led'], ['flip', '.gt-flip'], ['ren', '.gt-ren']]) {
    const w = h.window.VyraWidgets.create('catalog:vyrapaket:timer:' + m);
    assert.equal(w.type, T.typ);
    const host = h.document.createElement('div'); host.innerHTML = h.window.wh(w);
    assert.ok(host.querySelector(sel), m);
  }
  assert.throws(() => h.window.VyraWidgets.create('catalog:vyrapaket:timer:okand'), /Okänt utseende/);
});

test('servern räknar diamanter åt timern, en rad per widget', () => {
  assert.equal(Metrics.metricForWidget({ type: 'templateGiftTimer' }), 'diamonds');
  const rader = Metrics.goalWidgetsIn({ widgets: [{ id: 't1', type: 'templateGiftTimer', gtStartMin: 60 }] });
  assert.deepEqual(rader, [{ widgetId: 't1', metric: 'diamonds', baseline: 0, target: 1000 }]);
});

test('mynten sedan starten ger tid; kvällens tidigare gåvor gör det inte', () => {
  const { w, T, mynt } = rigg({ extra: { gtSekPerMynt: 2 } });
  mynt(500);
  nara(T.lage(w).kvarMs, 60 * MIN, 'står still före start');
  T.styr(w, 'start');
  nara(T.lage(w).kvarMs, 60 * MIN, 'startar på starttiden');
  mynt(560);
  nara(T.lage(w).kvarMs, 62 * MIN, '60 mynt à 2 s');
  nara(T.lage(w).tillagtMs, 2 * MIN);
});

test('händelsen visar gåvan men ändrar aldrig tiden', () => {
  const { h, w, T, mynt } = rigg({ modell: 'ren' });
  mynt(0); T.styr(w, 'start');
  const host = h.document.createElement('div'); host.innerHTML = h.window.wh(w); h.document.body.append(host);
  const fore = T.lage(w).kvarMs;
  T.taGava({ type: 'gift', giftName: 'Rose', count: 120, value: 120, nickname: '<b>Lina</b>', at: Date.now() });
  nara(T.lage(w).kvarMs, fore);
  const rad = host.querySelector('.gt-gava');
  assert.ok(rad.classList.contains('gt-syns'));
  assert.equal(rad.querySelector('.gt-plus').textContent, '+2:00');
  assert.equal(rad.querySelector('.gt-namn').textContent, '<b>Lina</b>');
});

test('uppspelad historik, medvärdens gåvor och en stillastående timer visar ingen gåva', () => {
  const { h, w, T, mynt } = rigg();
  const host = h.document.createElement('div'); host.innerHTML = h.window.wh(w); h.document.body.append(host);
  const syns = () => host.querySelector('.gt-gava').classList.contains('gt-syns');
  const gava = { type: 'gift', giftName: 'Rose', value: 100, count: 100, nickname: 'Lina', at: Date.now() };
  T.taGava(gava); assert.equal(syns(), false, 'inte startad');
  mynt(0); T.styr(w, 'start');
  T.taGava({ ...gava, at: Date.now() - 60000 }); assert.equal(syns(), false, 'historik');
  T.taGava({ ...gava, tillVarden: false }); assert.equal(syns(), false, 'medvärd');
  T.taGava(gava); assert.equal(syns(), true);
});

test('paus, fortsätt och +1 min behåller gåvotiden och räknar den en gång', () => {
  const { w, T, mynt } = rigg();
  mynt(10); T.styr(w, 'start'); mynt(130);
  T.styr(w, 'paus');
  assert.equal(w.gtKor, false);
  nara(T.lage(w).kvarMs, 62 * MIN);
  mynt(190); nara(T.lage(w).kvarMs, 63 * MIN, 'gåva under pausen');
  T.styr(w, 'start'); nara(T.lage(w).kvarMs, 63 * MIN);
  T.styr(w, 'mer', MIN); nara(T.lage(w).kvarMs, 64 * MIN);
  nara(T.lage(w).tillagtMs, 3 * MIN, 'tid för hand är inte gåvotid');
});

test('ny sändning nollar serverns tal utan att timern tappar tid', () => {
  const { w, T, mynt } = rigg();
  mynt(100); T.styr(w, 'start'); mynt(220); nara(T.lage(w).kvarMs, 62 * MIN);
  mynt(0, 2); nara(T.lage(w).kvarMs, 62 * MIN, 'epoken bytte');
  mynt(60, 2); nara(T.lage(w).kvarMs, 63 * MIN);
  T.styr(w, 'paus'); nara(T.lage(w).kvarMs, 63 * MIN);
});

test('OBS räknar samma tid ur samma fält, även efter en omladdning', () => {
  const s = rigg(); s.mynt(40); s.T.styr(s.w, 'start'); s.mynt(100);
  const o = rigg({ overlay: true, extra: JSON.parse(JSON.stringify(s.w)) }); o.mynt(100);
  nara(o.T.lage(o.w).kvarMs, s.T.lage(s.w).kvarMs);
  nara(o.T.lage(o.w).kvarMs, 61 * MIN);
});

test('längsta tid totalt är ett tak för gåvorna', () => {
  const { w, T, mynt } = rigg({ extra: { gtMaxTim: 2 } });
  mynt(0); T.styr(w, 'start'); mynt(999999);
  nara(T.lage(w).kvarMs, 120 * MIN);
  T.styr(w, 'paus'); T.styr(w, 'start'); mynt(1999999);
  nara(T.lage(w).kvarMs, 120 * MIN, 'taket gäller även efter paus');
});

test('noll är noll: en sen gåva väcker inte timern, men streamern kan lägga till tid', async () => {
  const { w, T, mynt } = rigg();
  mynt(0); T.styr(w, 'start');
  w.gtSlut = Date.now() - 1000;
  T.tick(); assert.equal(T.lage(w).last, false, 'nådetiden');
  await new Promise(r => setTimeout(r, T.NAD_MS + 300));
  T.tick(); assert.equal(T.lage(w).last, true);
  mynt(600); assert.equal(T.lage(w).kvarMs, 0);
  T.styr(w, 'mer', 5 * MIN); nara(T.lage(w).kvarMs, 5 * MIN);
});

test('utan serverns tal låses timern inte, för då är gåvotiden okänd', async () => {
  const { w, T, mal, mynt } = rigg();
  mynt(0); T.styr(w, 'start'); mal.klar = false; w.gtSlut = Date.now() - 1000;
  T.tick(); await new Promise(r => setTimeout(r, T.NAD_MS + 300)); T.tick();
  assert.equal(T.lage(w).last, false);
});

test('startad utan kontakt: ankras på första talet i stället för att räkna in hela kvällen', () => {
  const { w, T, mal, mynt } = rigg();
  mal.klar = false; T.styr(w, 'start'); assert.equal(w.gtBasEpok, null);
  mal.klar = true; mynt(5000); T.tick();
  assert.equal(w.gtBasMynt, 5000); nara(T.lage(w).kvarMs, 60 * MIN);
  mynt(5060); nara(T.lage(w).kvarMs, 61 * MIN);
});

test('siffrorna byts på plats i alla tre utseendena', () => {
  for (const modell of ['led', 'flip', 'ren']) {
    const { h, w, T } = rigg({ modell });
    const host = h.document.createElement('div'); host.innerHTML = h.window.wh(w);
    const rot = host.firstElementChild;
    T.visa(rot, w, { kvarMs: (2 * 3600 + 3 * 60 + 45) * 1000, hel: 3 * 3600000, slut: false });
    if (modell === 'ren') assert.equal(rot.querySelector('.gt-ren').textContent, '2:03:45');
    else assert.equal([...rot.querySelectorAll('[data-siffra]')].map(e => e.dataset.siffra).join(''), '020345');
    if (modell === 'led') assert.equal(rot.querySelectorAll('[data-siffra]')[1].querySelectorAll('.gt-tand').length, 5, 'tvåan har fem tända segment');
  }
});

test('timern syns i OBS från start, är tyst och ritar ingen egen bakgrund', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'overlay-aktivering.js'), 'utf8'), /const UNDANTAG = new Set\(\[[^\]]*'templateGiftTimer'/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'gavotimer.js'), 'utf8'), /AudioContext|new Audio/);
  assert.match(fs.readFileSync(path.join(ROOT, 'gavotimer.css'), 'utf8'), /\.widget\.vyra-gavotimer\{padding:0!important;background:none!important/);
});
