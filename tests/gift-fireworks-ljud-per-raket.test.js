'use strict';
// LJUD PER RAKET (David 2026-12-21: "ljudet ska följa med för varje gång den flyger en raket").
//
// November och Gåvoraketer skickade redan en signal per raket. Duktemana (festival, royal, ice, rose,
// comet, supernova) och CSS-temana spelade däremot EN vissling och EN smäll per gåva, oavsett hur
// många raketer kombon sköt upp: en x100 med festivalens hela himmel lät som en enda raket.
//
// Nu ger motorerna sina egna tider per raket (skott()), duken signalerar launch/burst när programmet
// passerar dem, och CSS-temana spelar en vissling och en smäll per raket som buildComboRockets ritar.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { createDom, closeAll } = require('./helpers/dom-harness.js');

const ROOT = path.join(__dirname, '..');
test.after(closeAll);

// ---- motorerna -----------------------------------------------------------------------------------
function motor(fil) {
  const scope = { Image: class { set src(v) { this.source = v; } }, crypto: { getRandomValues: a => { a[0] = 7; return a; } } };
  scope.window = scope;
  vm.createContext(scope);
  for (const f of ['vfx-rng.js', fil]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), scope);
  return scope;
}

test('festival- och naturmotorn ger en uppskjutning och en smäll per raket', () => {
  const fest = motor('gift-festival-engine.js').VyraFestival, nat = motor('gift-natural-engine.js').VyraNatural;
  for (const combo of [1, 10, 100]) {
    const f = fest.create({ combo, seed: 11 }), n = nat.create({ theme: 'royal', combo, seed: 11 });
    assert.equal(f.skott().length, f.inspect().skal, `festival x${combo}: en post per skal`);
    assert.equal(n.skott().length, n.inspect().shells, `natur x${combo}: en post per skal`);
    for (const s of [...f.skott(), ...n.skott()]) {
      assert.ok(s.upp >= 0 && s.upp < s.small, `uppskjutningen ${s.upp} ska komma före smällen ${s.small}`);
      assert.ok(s.small < f.duration() + 0.01 || s.small < n.duration() + 0.01);
    }
  }
  const stor = fest.create({ combo: 100, seed: 11 }).skott().length;
  assert.ok(stor > 1, 'en x100 ska ha fler än en raket');
});

// ---- duken: mount signalerar per raket ---------------------------------------------------------
function duk() {
  const scope = motor('gift-natural-engine.js');
  let paint = null, nu = 0;
  scope.performance = { now: () => nu };
  scope.VFX.Ticker = { subscribe: fn => { paint = fn; return () => { paint = null; }; } };
  const nod = () => ({ style: {}, dataset: {}, append() {}, getContext: () => null });
  scope.document = { createElement: nod };
  scope.addEventListener = () => {};
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'gift-supernova-engine.js'), 'utf8'), scope);
  return { sn: scope.VyraSupernova, natur: scope.VyraNatural, tick: ms => { nu = ms; if (paint) paint(ms); } };
}

test('duken skickar launch och burst för varje raket, i programmets takt', () => {
  const { sn, tick } = duk();
  const grupp = { isConnected: true, closest: () => null, append() {} }, signaler = [];
  // getContext null => mount avbryter före tickern. Ge duken en riktig nog kontext.
  assert.equal(typeof sn.harSkott, 'function');
  const w = { id: 'w1', fwTheme: 'royal' };
  // Kontexten behövs bara för att mount ska prenumerera; render ritar mot en tom proxy.
  const ctx = new Proxy({}, { get: (t, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} });
  grupp.append = c => { c.getContext = () => ctx; };
  sn.mount(grupp, w, 100, '', '', {}, 'a', 1);
  assert.ok(sn.harSkott(grupp), 'duken saknar raketernas tider');
  grupp.__fwLjud = typ => signaler.push(typ);
  for (let ms = 0; ms <= 21000; ms += 50) tick(ms);
  const upp = signaler.filter(s => s === 'launch').length, small = signaler.filter(s => s === 'burst').length;
  assert.ok(upp > 1, `bara ${upp} uppskjutningar på en x100`);
  assert.equal(upp, small, 'varje raket som lyfter ska också slå ut');
});

// ---- livet: CSS-tema och duk via triggern -------------------------------------------------------
const STUBB = `
  window.__ljud = [];
  window.Audio = function (src) {
    const a = { src, volume: 1, currentTime: 0, play() { return Promise.resolve() }, pause() {} };
    window.__ljud.push(a); return a;
  };
`;
function panel(extra = {}) {
  const w = Object.assign({ id: 'fw1', type: 'templateGiftFireworks', x: 10, y: 10, width: 360,
    title: 'Gift Fireworks', fwMotion: 'magnetic', fwMin: 1, fwSpeed: 0.6, fwDuration: 5,
    fwGiftSize: 110, fwExplosion: 100, fwDensity: 70, fwSound: true }, extra);
  const h = createDom({ url: 'https://vyralive.app/studio.html?open=layout', state: { widgets: [w], projectName: 'fwljud2' } });
  h.load('overlay-sanitize.js');
  h.load('gift-fireworks.js');
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(STUBB);
  run(`state.widgets.length=0;state.widgets.push(${JSON.stringify(w)});selected='fw1';view='editor';`);
  run(`document.querySelector('#view').innerHTML='<div class="editor-shell"><div class="canvas">'+wh(state.widgets[0])+'</div></div>';`);
  return { h, run };
}

/* Vänta tills ljuden faktiskt spelats i stället för en fast tid: under last i CI (jsdom, parallella
   sviter) kommer timrarna sent, och en fast väntan blir då ett slumpfel. Gränsen ligger långt efter
   sista smällen, och den extra stunden efteråt fångar ljud som kommer för många. */
async function vantaPaLjud(h, antal, langd) {
  const grans = Date.now() + langd + 4000;
  while (h.window.__ljud.length < antal && Date.now() < grans) await new Promise(r => setTimeout(r, 25));
  await new Promise(r => setTimeout(r, 250));
}

test('CSS-tema: en x10 med tre raketer ger tre visslingar och tre smällar', async () => {
  const { h, run } = panel();
  run(`window.__langd = VyraFireworks.tiderFor(state.widgets[0], { combo: 10 }).entre;
       triggerGiftFireworks({ id: 'g10', combo: 10, username: 'a', giftName: 'Rose' })`);
  assert.equal(h.window.__ljud.length, 1, 'första raketen visslar direkt, resten när de lyfter');
  await vantaPaLjud(h, 6, h.window.__langd);
  const namn = h.window.__ljud.map(a => a.src.replace(/^.*\//, ''));
  assert.equal(namn.filter(n => n === 'uppskjutning.mp3').length, 3, namn.join(', '));
  assert.equal(namn.filter(n => n === 'small.mp3').length, 3, namn.join(', '));
});

test('CSS-tema: en enkel gåva är fortfarande en vissling och en smäll', async () => {
  const { h, run } = panel();
  run(`window.__langd = VyraFireworks.tiderFor(state.widgets[0], { combo: 1 }).entre;
       triggerGiftFireworks({ id: 'g1', combo: 1, username: 'a', giftName: 'Rose' })`);
  await vantaPaLjud(h, 2, h.window.__langd);
  assert.deepEqual(Array.from(h.window.__ljud, a => a.src.replace(/^.*\//, '')), ['uppskjutning.mp3', 'small.mp3']);
});

test('duktema i livet: ljudet kopplas till motorns signal per raket', () => {
  const src = fs.readFileSync(path.join(ROOT, 'gift-fireworks.js'), 'utf8');
  assert.match(src, /VyraSupernova\?\.harSkott\?\.\(duk\)\)duk\.__fwLjud=signal/, 'duken får ingen ljudkoppling per raket');
  const motorn = fs.readFileSync(path.join(ROOT, 'gift-supernova-engine.js'), 'utf8');
  assert.match(motorn, /group\.__fwLjud\('launch'\)[\s\S]*group\.__fwLjud\('burst'\)/);
});

test('en raket som lyfter sent får ändå sin vissling — glappet gäller bara mellan gåvor', async () => {
  /* Fångat 2026-12-21: x10 gav två visslingar av tre när effektens start höll tråden en halv sekund.
     Raket 2 (450 ms) kom då sent, tätt inpå raket 3 (900 ms), och glappet mot staplade GÅVOR slukade
     den. Här skjuts timrarna upp på samma sätt, utan att lita på att maskinen råkar vara långsam. */
  const { h, run } = panel();
  run(`const orig = window.setTimeout;
       window.setTimeout = (fn, ms, ...a) => orig(fn, ms > 0 && ms < 900 ? 880 : ms, ...a);
       window.__langd = VyraFireworks.tiderFor(state.widgets[0], { combo: 10 }).entre;
       triggerGiftFireworks({ id: 'sen', combo: 10, username: 'a', giftName: 'Rose' })`);
  await vantaPaLjud(h, 6, h.window.__langd);
  const namn = h.window.__ljud.map(a => a.src.replace(/^.*\//, ''));
  assert.equal(namn.filter(n => n === 'uppskjutning.mp3').length, 3, namn.join(', '));
});
