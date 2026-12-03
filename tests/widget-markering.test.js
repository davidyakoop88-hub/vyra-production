'use strict';
// MARKERINGEN PA DUKEN (widget-markering.js) — det som gar att bevisa utan layout.
//
// Webblasarprovet (tests/browser/widget-markering.browser.test.js) mater draget, Alt-klicket,
// stapeln, X/Y-falten och rullningen i riktig Chrome. Har provas reglerna och vakterna:
//   - nastaUnder: Alt-klickets ordning (oversta -> nasta under -> ... -> runt).
//   - piltangenterna: 1 px, Skift 10 px, genom save(); aldrig i ett falt, aldrig pa en last
//     widget, aldrig utanfor Layout och aldrig med Ctrl/Cmd (lagerordningen i widget-ordning.js).
//   - overlay-laget: filen installerar ingenting (ingen stil, inga lyssnare, inget API).
//   - laddningen: skript-svansen i media.js hoppar over overlay-laget.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const KALLA = fs.readFileSync(path.join(ROOT, 'widget-markering.js'), 'utf8');
const levande = [];
test.after(() => { while (levande.length) try { levande.pop().close() } catch (_) {} });

function sida({ url = 'https://vyralive.app/studio.html', vy = 'editor', widgets } = {}) {
  const dom = new JSDOM(`<!doctype html><html><body><div id="view"><div class="editor-shell">
    <div class="workarea"><div class="canvas"></div></div>
    <div class="properties"><input id="propX" type="number"><input id="propY" type="number"></div>
  </div></div></body></html>`, { url, runScripts: 'dangerously' });
  const { window } = dom;
  levande.push(window);
  const kor = src => { const s = window.document.createElement('script'); s.textContent = src; window.document.body.append(s) };
  kor(`var view = ${JSON.stringify(vy)}; var selected = null; var sparningar = 0, ritningar = 0;
       var state = { widgets: ${JSON.stringify(widgets || [])} };
       function save() { sparningar++ } function render() { ritningar++ }`);
  const duk = window.document.querySelector('.canvas');
  for (const w of widgets || []) {
    const el = window.document.createElement('div');
    el.className = 'widget'; el.dataset.id = w.id;
    el.style.left = w.x + 'px'; el.style.top = w.y + 'px';
    duk.append(el);
  }
  kor(KALLA);
  return { window, kor, document: window.document };
}

const tangent = (s, key, extra = {}) => s.document.dispatchEvent(new s.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }));
const W = () => [{ id: 'a', x: 100, y: 200 }, { id: 'b', x: 10, y: 10, locked: true }];

test('nastaUnder: Alt-klick tar nasta widget under den oversta och gar runt', () => {
  const s = sida();
  const n = s.window.VyraMarkering.nastaUnder;
  assert.equal(n(['topp', 'mitt', 'botten'], null), 'mitt', 'inget valt: den under den oversta');
  assert.equal(n(['topp', 'mitt', 'botten'], 'utanfor'), 'mitt', 'valt nagon annanstans: samma');
  assert.equal(n(['topp', 'mitt', 'botten'], 'topp'), 'mitt');
  assert.equal(n(['topp', 'mitt', 'botten'], 'mitt'), 'botten');
  assert.equal(n(['topp', 'mitt', 'botten'], 'botten'), 'topp', 'runt till den oversta igen');
  assert.equal(n(['ensam'], null), 'ensam');
  assert.equal(n([], null), null);
});

test('piltangenterna flyttar den valda 1 px, Skift 10 px, och sparar som draget', () => {
  const s = sida({ widgets: W() });
  s.kor(`selected = 'a'`);
  tangent(s, 'ArrowRight');
  tangent(s, 'ArrowDown', { shiftKey: true });
  tangent(s, 'ArrowLeft', { shiftKey: true });
  tangent(s, 'ArrowUp');
  const w = s.window.state.widgets[0];
  assert.equal(w.x, 100 + 1 - 10);
  assert.equal(w.y, 200 + 10 - 1);
  assert.equal(s.window.sparningar, 4, 'en save() per tryck: samma vag som draget, sa angra far en post per steg');
  const el = s.document.querySelector('[data-id="a"]');
  assert.equal(el.style.left, '91px', 'noden flyttas direkt, som under draget');
  assert.equal(el.style.top, '209px');
});

test('piltangenterna ror ingenting i ett falt, pa en last widget, med Ctrl eller utanfor Layout', () => {
  const s = sida({ widgets: W() });
  s.kor(`selected = 'a'`);
  s.document.getElementById('propX').focus();
  tangent(s, 'ArrowRight');
  s.document.getElementById('propX').blur();
  tangent(s, 'ArrowUp', { ctrlKey: true });
  tangent(s, 'ArrowUp', { metaKey: true });
  assert.deepEqual([s.window.state.widgets[0].x, s.window.state.widgets[0].y], [100, 200]);

  s.kor(`selected = 'b'`);
  tangent(s, 'ArrowRight');
  assert.equal(s.window.state.widgets[1].x, 10, 'en last widget flyttas aldrig');

  s.kor(`selected = 'a'; view = 'overlay'`);
  tangent(s, 'ArrowRight');
  assert.equal(s.window.state.widgets[0].x, 100, 'bara i Layout');
  assert.equal(s.window.sparningar, 0);
});

test('i overlay-laget installerar filen ingenting', () => {
  const s = sida({ url: 'https://vyralive.app/studio.html?overlay=1', widgets: W() });
  assert.equal(s.window.VyraMarkering, undefined);
  assert.equal(s.document.getElementById('vyra-markering-stil'), null, 'ingen hojningsregel i OBS-utgangen');
  s.kor(`selected = 'a'`);
  tangent(s, 'ArrowRight');
  assert.equal(s.window.state.widgets[0].x, 100);
});

test('hojningen galler bara .selected i editorn och aldrig i overlay-utgangen', () => {
  const s = sida();
  const css = s.document.getElementById('vyra-markering-stil').textContent;
  assert.match(css, /html:not\(\.overlay-output\):not\(\[data-vyra-egen-stapel\]\) \.editor-shell \.canvas:not\(\[data-vyra-platt\]\) > \.widget\.selected\{z-index:/);
  assert.doesNotMatch(KALLA, /state\.widgets\.(sort|splice|reverse|push|unshift)\(/, 'stapeln i state rors aldrig');
  assert.doesNotMatch(KALLA, /\.layer\s*=/, 'w.layer rors aldrig');
});

test('media.js laddar filen i skript-svansen, men inte i overlay-laget', () => {
  const media = fs.readFileSync(path.join(ROOT, 'media.js'), 'utf8');
  const rad = media.split('\n').find(r => r.includes("widget-markering.js?v="));
  assert.ok(rad, 'skript-svansen ska ladda widget-markering.js');
  assert.match(rad, /has\('overlay'\)\)return;/);
  const domaner = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude', 'domaner.json'), 'utf8')).domaner;
  const core = domaner.find(d => d.id === 'studio-core');
  assert.ok(core.filer.includes('widget-markering.js'));
});
