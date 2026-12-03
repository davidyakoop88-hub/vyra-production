'use strict';
// Gift Fireworks är TYST (David 2026-12-02: "ingen av widget ska ha ljud, bara boxgame klocka ska
// läsa sista 10 sekunderna").
//
// Historik: "Aktivera ljud" var först en död knapp, fick sedan ett ljud (en fil på 8,5 s) och från
// 2026-11-22 två ljud per raket — uppskjutning och smäll. Nu spelar fyrverkeriet ingenting, oavsett
// vad en äldre layout har sparat i fwSound/fwVolume, och panelen har inga ljudreglage.
//
// Provet stubbar Audio och AudioContext och kräver att ingen av dem används: varken av livetriggern,
// av November-sidans signal per raket eller av ▶ Testa widgets spelaLjud. Kontrollmätningen är att
// fyrverkeriet faktiskt tänds — ett tyst prov på ett fyrverkeri som aldrig sköts vore grönt av ingenting.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');

const ROOT = path.join(__dirname, '..');

test.after(closeAll);

// jsdom implementerar inte HTMLMediaElement.play. Audio och AudioContext stubbas därför, och
// stubben registrerar varje försök att bygga ett ljud.
const STUBB = `
  window.__ljud = [];
  window.Audio = function (src) {
    const a = { src, volume: 1, currentTime: 0, spelade: 0, play() { this.spelade += 1; return Promise.resolve() }, pause() {} };
    window.__ljud.push(a); return a;
  };
  window.AudioContext = window.webkitAudioContext = function () { window.__ljud.push({ src: 'AudioContext' }); };
  window.HTMLMediaElement.prototype.play = function () { if (!this.muted) window.__ljud.push({ src: 'media:' + this.src }); return Promise.resolve(); };
`;

function panel(extra = {}) {
  const w = Object.assign({ id: 'fw1', type: 'templateGiftFireworks', x: 10, y: 10, width: 360,
    title: 'Gift Fireworks', fwMotion: 'magnetic', fwMin: 1, fwSpeed: 0.6, fwDuration: 5,
    fwGiftSize: 110, fwExplosion: 100, fwDensity: 70, fwColor: '#ff4fa3', fwColor2: '#ffd45b',
    fwSound: true }, extra);
  const h = createDom({ url: 'https://vyralive.app/studio.html?open=layout',
    state: { widgets: [w], projectName: 'fwljud' } });
  h.load('overlay-sanitize.js');
  h.load('gift-fireworks.js');
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(STUBB);
  run(`state.widgets.length=0;state.widgets.push(${JSON.stringify(w)});selected='fw1';view='editor';`);
  run(`document.querySelector('#view').innerHTML='<div class="editor-shell"><div class="canvas">'
    +wh(state.widgets[0])+'</div><div class="properties">'+props()+'</div></div>';bind();`);
  return { h, run, d: h.document };
}

// ---- tystnaden ----------------------------------------------------------------------------------
// Varje rad sparar fwSound: true och en volym — det en äldre layout kan bära. Ingen ska ge ljud.
// Dukstemana (Pixi) går inte att tända i jsdom; de provas i en riktig webbläsare i
// tests/browser/widget-tystnad.browser.test.js och fyrverkeri-livevag.browser.test.js.
for (const [namn, extra] of [
  ['CSS-fyrverkeri (magnetic)', { fwVolume: 80 }],
  ['November', { fwTheme: 'november', fwVolume: 80 }],
]) {
  test(`${namn}: ett tänt fyrverkeri spelar inget ljud, även med sparat fwSound/fwVolume`, async () => {
    const { h, run } = panel(Object.assign({ fwSound: true }, extra));
    run(`window.__svar = triggerGiftFireworks({ combo: 2, username: 'a', giftName: 'Rose' })`);
    assert.equal(h.window.__svar, true, 'kontrollmätning: fyrverkeriet tändes inte');
    const ram = h.document.querySelector('[data-id="fw1"] .gift-fireworks-fx iframe');
    if (ram) { h.window.VyraFireworks.ljudSignal(ram, 'launch'); h.window.VyraFireworks.ljudSignal(ram, 'burst'); }
    let entre = 1400; try { entre = h.window.VyraFireworks.tiderFor(h.window.eval('state.widgets[0]'), { combo: 2 }).entre } catch (_) {}
    await new Promise(r => setTimeout(r, entre + 120));
    assert.deepEqual(Array.from(h.window.__ljud, a => String(a.src)), [], 'fyrverkeriet spelade ljud');
  });
}

test('▶ Testa widgets ljudanrop är tyst och ger en stoppfunktion', async () => {
  const { h } = panel({ fwSound: true, fwVolume: 100 });
  const F = h.window.VyraFireworks;
  const stopp = F.spelaLjud(h.window.eval('state.widgets[0]'), { combo: 1 }, h.document.querySelector('.gift-fireworks-fx'));
  assert.equal(typeof stopp, 'function', 'stadningen i vyra-fyrverkeri-panel.js behöver en funktion');
  assert.doesNotThrow(stopp);
  assert.equal(F.ljudVolym({ fwSound: true, fwVolume: 100 }), 0);
  await new Promise(r => setTimeout(r, 1600));
  assert.deepEqual(Array.from(h.window.__ljud, a => String(a.src)), []);
});

test('panelen har inga ljudreglage', () => {
  for (const tema of [{}, { fwTheme: 'november' }]) {
    const { d } = panel(tema);
    for (const id of ['fwSound', 'fwVolume', 'fwVolumeNum']) assert.equal(d.querySelector('#' + id), null, `${id} finns kvar i panelen`);
    assert.doesNotMatch(d.querySelector('.properties').textContent, /Aktivera ljud|Ljudvolym/);
  }
});

test('källan bygger inget ljud', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'gift-fireworks.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(kod, /new Audio\(|AudioContext|\.play\(\)/, 'gift-fireworks.js bygger eller spelar ett ljud');
});
