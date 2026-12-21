'use strict';
// GIFT FIREWORKS STARTAR VID FÖRSTA TAPPET (användarens beslut 2026-12-21).
//
// Felet i sändningen: fyrverkeriet kom sent. Det väntade på gåvostreakens slutframe, alltså tills
// tittaren slutat tappa och TikTok skickat repeatEnd. Nu köas streakens första frame direkt
// (`vyra-gava-tidig` från live-client.js), och slutframen (samma streakId) låter fyrverkeriet VÄXA:
//   * ännu i kön: byts mot slutsumman, ett enda fyrverkeri i full storlek,
//   * redan spelat: slutsumman som större smäll efter, men bara om streaken blev större än tappet,
//   * stoppat av tröskeln (fwMin): slutsumman prövas som en vanlig gåva.
// Samma rigg och klocka som tests/gift-fireworks-en-i-taget.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');

const ROOT = path.join(__dirname, '..');
const las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test.afterEach(async () => { await new Promise(setImmediate); closeAll(); });

const fw = (over = {}) => Object.assign({
  id: 'fw1', type: 'templateGiftFireworks', x: 36, y: 120, width: 360, title: 'Gift Fireworks',
  fwTheme: 'festival', fwMin: 1, fwSpeed: 0.6, fwDuration: 5, fwGiftSize: 110,
  fwExplosion: 100, fwDensity: 70, fwSound: false
}, over);

function boot(widgets = [fw()]) {
  const h = createDom({ url: 'https://vyralive.app/studio.html?open=layout', state: { widgets, projectName: 'fw' } });
  for (const f of ['overlay-sanitize.js', 'gift-festival-engine.js', 'gift-supernova-engine.js', 'gift-fireworks.js', 'gift-fireworks-session.js']) h.load(f);
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(`state.widgets.length=0;${widgets.map(w => `state.widgets.push(${JSON.stringify(w)})`).join(';')};view='editor';
    document.querySelector('#view').innerHTML='<div class="editor-shell"><div class="canvas">'+state.widgets.map(wh).join('')+'</div></div>';`);
  // Egen klocka: både kön (root.setTimeout) och renderaren (setTimeout, Date.now) går på den.
  let nu = 1_000_000, seq = 0;
  const timers = new Map();
  h.window.Date.now = () => nu;
  h.window.setTimeout = (fn, ms) => { timers.set(++seq, { fn, at: nu + Math.max(0, Number(ms) || 0) }); return seq };
  h.window.clearTimeout = id => { timers.delete(id) };
  const T0 = nu;
  const starter = [];
  run(`{const org=window.triggerGiftFireworks;window.triggerGiftFireworks=function(p){const r=org.apply(this,arguments);if(r!==false)window.__start(p);return r}}`);
  h.window.__start = p => starter.push({ id: p.id, user: p.username, t: nu - T0, tempo: p.__tempo || 1, coins: p.coins, sammanslagna: p.sammanslagna || 1 });
  const fx = () => h.document.querySelector('[data-id="fw1"] .gift-fireworks-fx');
  const noder = () => [...fx().querySelectorAll(':scope > .fw-event')].filter(n => Number(n.dataset.expires) > nu);
  const otoppade = () => noder().filter(n => Number(n.dataset.release) > nu);
  const tick = ms => {
    const mal = nu + ms;
    for (;;) {
      const next = [...timers].filter(([, t]) => t.at <= mal).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!next) break;
      timers.delete(next[0]); nu = next[1].at; next[1].fn();
    }
    nu = mal;
  };
  let n = 0;
  const gava = (over = {}) => h.window.routeLiveBattleEvent(Object.assign(
    { id: 'g' + (++n), type: 'gift', username: 'u' + n, giftName: 'Rose', coins: 1, count: 1 }, over));
  return { h, run, gava, starter, tick, noder, otoppade, fx, tid: () => nu - T0, api: () => h.window.VyraGiftFireworks };
}


// Gåvostreakens två delar, så som live-client.js levererar dem.
function streak(b, { id = 's1', user = 'leo', per = 1, antal = 18 } = {}) {
  const bas = { username: user, giftName: 'Rose', streakId: id };
  return {
    tapp: () => b.h.window.dispatchEvent(new b.h.window.CustomEvent('vyra-gava-tidig',
      { detail: { ...bas, id: id + ':start', type: 'gift', streakTidig: true, coins: per, diamonds: per, count: 1 } })),
    slut: () => b.h.window.routeLiveBattleEvent({ ...bas, id: id + ':slut', type: 'gift', streakVisad: true,
      coins: per * antal, diamonds: per * antal, count: antal })
  };
}

test('första tappet startar fyrverkeriet direkt, utan att vänta på slutframen', () => {
  const b = boot();
  const s = streak(b);
  s.tapp();
  assert.equal(b.starter.length, 1, 'fyrverkeriet väntade på slutframen');
  assert.equal(b.starter[0].t, 0);
  assert.equal(b.starter[0].coins, 1, 'första tappet spelar med ett taps värde');
});

test('en enstaka gåva spelas en gång, inte en gång till när slutframen kommer', () => {
  const b = boot();
  const s = streak(b, { antal: 1 });
  s.tapp(); b.tick(1000); s.slut(); b.tick(20000);
  assert.equal(b.starter.length, 1);
});

test('en kombo som redan spelat växer: slutsumman kommer som en större smäll efter', () => {
  const b = boot();
  const s = streak(b, { antal: 18 });
  s.tapp(); b.tick(4000); s.slut(); b.tick(20000);
  assert.deepEqual(b.starter.map(x => x.coins), [1, 18]);
});

test('står första tappet kvar i kön byts det mot slutsumman — ett enda fyrverkeri', () => {
  const b = boot();
  b.gava({ username: 'anna' });                 // spelar och håller platsen i ca 3,2 s
  const s = streak(b, { antal: 18 });
  s.tapp(); b.tick(1000);
  assert.equal(b.api().koLangd(), 1, 'första tappet ska vänta i kön');
  s.slut(); b.tick(20000);
  assert.deepEqual(b.starter.map(x => [x.user, x.coins]), [['anna', 1], ['leo', 18]]);
});

test('ett tapp under tröskeln spelas inte, men slutsumman över tröskeln gör det', () => {
  const b = boot([fw({ fwMin: 10 })]);
  const s = streak(b, { antal: 18 });
  s.tapp(); b.tick(500);
  assert.equal(b.starter.length, 0, 'ett tapp på 1 mynt passerade tröskeln 10');
  s.slut(); b.tick(20000);
  assert.deepEqual(b.starter.map(x => x.coins), [18]);
});

test('i en lång kö slås tappet ihop med avsändarens andra gåvor, och slutframen lägger bara till resten', () => {
  const b = boot();
  for (let i = 0; i < 6; i++) b.gava({ username: 'x' + i });   // 1 spelar, 5 väntar
  b.gava({ username: 'leo', coins: 5, diamonds: 5 });          // leos andra gåva, väntar i kön
  const s = streak(b, { antal: 18 });
  s.tapp();                                                     // slås ihop med leos gåva
  s.slut();                                                     // resten: 18 - 1 = 17
  b.tick(120000);
  const leo = b.starter.filter(x => x.user === 'leo');
  assert.equal(leo.length, 1, 'leos gåvor ska spela som ett fyrverkeri');
  assert.equal(leo[0].coins, 5 + 18, 'summan ska vara leos gåva plus streaken, inte tappet två gånger');
});

test('en slutframe utan visad start, och en gåva utan streak, spelas som förut', () => {
  const b = boot();
  b.h.window.routeLiveBattleEvent({ id: 'x', type: 'gift', username: 'mira', streakId: 'okand', coins: 7, count: 7 });
  b.tick(5000);
  b.gava({ username: 'noah', coins: 3 });
  b.tick(20000);
  assert.deepEqual(b.starter.map(x => [x.user, x.coins]), [['mira', 7], ['noah', 3]]);
});

test('samma start två gånger (molnet och appen) köas bara en gång', () => {
  const b = boot();
  b.gava({ username: 'anna' });
  const s = streak(b);
  s.tapp(); s.tapp();
  assert.equal(b.api().koLangd(), 1);
});

test('overlayn tänder Gift Fireworks på första tappet, och en avslutad session glömmer streaks', () => {
  assert.match(las('overlay-aktivering.js'), /TIDIGA = new Set\(\[[^\]]*'templateGiftFireworks'/);
  const b = boot();
  b.gava({ username: 'anna' });
  const s = streak(b, { antal: 18 });
  s.tapp();
  b.api().glom();
  s.slut(); b.tick(20000);
  // Efter glom är streaken okänd: slutframen spelas som en vanlig gåva, en gång.
  assert.deepEqual(b.starter.map(x => [x.user, x.coins]), [['anna', 1], ['leo', 18]]);
});
