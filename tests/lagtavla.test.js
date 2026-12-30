'use strict';
// LAGTAVLAN (lagtavla.js): lagens poäng och bilder i 1 mot 1 och 2 mot 2. Syns i OBS bara under en match.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);
const ROOT = path.join(__dirname, '..');

function rigg({ overlay = true, extra = {} } = {}) {
  const h = createDom({ url: 'https://vyralive.app/studio.html' + (overlay ? '?overlay=1' : ''), state: { widgets: [], projectName: 'lagprov' } });
  h.load('battle-poang.js'); h.load('lagtavla.js');
  const { state } = h.window.eval('({ state })');
  const w = Object.assign(h.window.VyraWidgets.create('catalog:vyrapaket:lagtavla'), { id: 'l1' }, extra);
  state.widgets.push(w);
  const host = h.document.createElement('div'); host.innerHTML = h.window.wh(w); h.document.body.append(host);
  const K = h.window.VyraLagtavla, rot = host.firstElementChild;
  const poang = (us, them, teams, id = 'm1') => { h.window.dispatchEvent(new h.window.CustomEvent('vyra-matchpoang', { detail: { battleId: id, scoreUs: us, scoreThem: them, teams } })); for (let i = 0; i < 60; i++) K.tick(); };
  return { h, K, rot, poang, har: k => rot.classList.contains(k),
    tal: () => [...rot.querySelectorAll('.lt-tal')].map(e => e.textContent.replace(/\u00a0/g, ' ')),
    bilder: s => [...rot.querySelectorAll(`.lt-${s} .lt-bild`)].map(e => e.querySelector('img')?.getAttribute('src') || '-') };
}
const B = n => `https://p16.exempel.com/${n}.webp`;
const LAG = { us: [{ id: '1', score: 5, image: B(1) }, { id: '2', score: 3, image: B(2) }], them: [{ id: '3', score: 2, image: B(3) }, { id: '4', score: 1, image: B(4) }] };
const utan = l => ({ us: l.us.map(({ id, score }) => ({ id, score })), them: l.them.map(({ id, score }) => ({ id, score })) });

test('2 mot 2: osynlig före matchen, sedan lagens poäng, V i mitten och två bilder på varje sida', () => {
  const r = rigg(); r.K.tick(); assert.equal(r.har('lt-dold'), true);
  r.poang(12480, 9130, LAG);
  assert.equal(r.har('lt-dold'), false);
  assert.deepEqual(r.tal(), ['12 480', '9 130']);
  assert.equal(r.rot.querySelector('.lt-v').textContent, 'V');
  assert.deepEqual([r.bilder('vi'), r.bilder('de')], [[B(1), B(2)], [B(3), B(4)]]);
  assert.equal(r.rot.querySelector('.lt-vi').classList.contains('lt-leder'), true);
});

test('bilderna minns när de saknas i nästa meddelande, och byter inte plats när TikTok byter ordning', () => {
  const r = rigg(); r.poang(5, 5, LAG);
  const forst = r.rot.querySelector('.lt-bild');
  r.poang(9, 5, { us: utan(LAG).us.reverse(), them: utan(LAG).them.reverse() });
  assert.deepEqual([r.bilder('vi'), r.bilder('de')], [[B(1), B(2)], [B(3), B(4)]]);
  assert.equal(r.rot.querySelector('.lt-bild'), forst, 'bilden ritas inte om, så slingan hoppar inte');
});

test('1 mot 1: en bild på varje sida; spelare utan bild får en siluett', () => {
  const r = rigg(); r.poang(7, 8, { us: [{ id: '1', score: 7 }], them: [{ id: '3', score: 8, image: B(3) }] });
  assert.deepEqual([r.bilder('vi'), r.bilder('de')], [['-'], [B(3)]]);
  assert.equal(r.rot.querySelectorAll('.lt-vi .lt-bild svg').length, 1);
});

test('utan lag från en äldre app: bara poängen, inga exempelansikten i OBS', () => {
  const r = rigg(); r.poang(7, 8);
  assert.deepEqual(r.tal(), ['7', '8']); assert.equal(r.rot.querySelectorAll('.lt-bild').length, 0);
});

test('nästa match visar aldrig förra matchens motståndare', () => {
  const r = rigg(); r.poang(7, 8, LAG); r.poang(1, 2, null, 'm2');
  assert.equal(r.rot.querySelectorAll('.lt-bild').length, 0);
  r.poang(2, 2, { us: LAG.us, them: [{ id: '9', score: 2, image: B(9) }] }, 'm2');
  assert.deepEqual(r.bilder('de'), [B(9)]);
});

test('valen: utan profilbilder, utan bakgrund, bara motståndarna', () => {
  const r = rigg({ extra: { ltBilder: false, ltBakgrund: false, ltVisa: 'de' } }); r.poang(12, 34, LAG);
  assert.deepEqual([r.har('lt-utan-bild'), r.har('lt-utan-bakgrund'), r.har('lt-bara-de')], [true, true, true]);
  assert.equal(r.rot.querySelectorAll('.lt-bild').length, 0, 'inga bilder hämtas i onödan');
  const s = rigg(); assert.deepEqual([s.har('lt-utan-bild'), s.har('lt-utan-bakgrund'), s.har('lt-bara-de')], [false, false, false]);
});

test('siffrorna krymper för stora tal och är lika stora på båda sidor', () => {
  const r = rigg(), px = () => [...r.rot.querySelectorAll('.lt-tal')].map(e => parseFloat(e.style.fontSize));
  r.poang(120, 90, LAG); assert.deepEqual(px(), [38, 38]);
  r.poang(12345678, 90, LAG); const [a, b] = px(); assert.equal(a, b); assert.ok(a < 30 && a > 14, String(a));
});

test('studion visar ett exempel, OBS gör det aldrig; inget från lagrad data bryter sig ur', () => {
  const r = rigg({ overlay: false }); r.K.tick(); assert.equal(r.har('lt-dold'), false); assert.equal(r.rot.querySelectorAll('.lt-bild svg').length, 4);
  const f = rigg({ extra: { ltVi: '"><img src=x>', ltDe: '#00ff00' } });
  assert.deepEqual([f.rot.style.getPropertyValue('--lt-vi'), f.rot.style.getPropertyValue('--lt-de')], ['#86c8ff', '#00ff00']);
  f.poang(1, 1, { us: [{ id: '1', image: 'javascript:alert(1)' }], them: [{ id: '2', image: 'https://a.se/"onerror="x' }] });
  assert.equal(f.rot.querySelectorAll('.lt-vi img').length, 0); assert.equal(f.rot.querySelectorAll('[onerror]').length, 0);
});

test('undantagen från aktiveringen, utan ljud, och laddas efter Matchpoäng', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'overlay-aktivering.js'), 'utf8'), /const UNDANTAG = new Set\(\[[^\]]*'templateTeamScore'/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'lagtavla.js'), 'utf8'), /AudioContext|new Audio/);
  const media = fs.readFileSync(path.join(ROOT, 'media.js'), 'utf8');
  assert.ok(media.indexOf("s.src='battle-poang.js") > 0 && media.indexOf("s.src='battle-poang.js") < media.indexOf("s.src='lagtavla.js"));
});
