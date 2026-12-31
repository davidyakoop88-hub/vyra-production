'use strict';
// LED-KAMERARAMEN (ledram.js): sju ramar, streamerns namn, ljusets färg och rörelse.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);
const ROOT = path.join(__dirname, '..'), las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function rigg(extra = {}, overlay = true) {
  const h = createDom({ url: 'https://vyralive.app/studio.html' + (overlay ? '?overlay=1' : ''), state: { widgets: [], projectName: 'ramprov' } });
  h.load('ledram.js');
  const w = Object.assign(h.window.VyraWidgets.create('catalog:vyrapaket:ledram'), { id: 'r1' }, extra);
  const host = h.document.createElement('div'); host.innerHTML = h.window.wh(w);
  return { h, w, rot: host.firstElementChild, d: host.firstElementChild.dataset };
}

test('en ny ram är Cyber i sina egna färger, 12:7, med hål för kameran och utan namn', () => {
  const { rot, d } = rigg();
  assert.deepEqual([d.lrModell, d.lrF1, d.lrF2, d.lrLjus, d.lrStil, d.lrNamn], ['cyber', '#1f7bff', '#b02bff', 'varv', 'guld', '']);
  assert.deepEqual([rot.style.width, rot.style.height], ['400px', '233px']);
  assert.equal(rot.querySelector('img').getAttribute('src'), 'assets/ledram/cyber.webp');
  assert.equal(rot.querySelectorAll('canvas').length, 2);
});

test('alla sju ramar har en bild i repot och egna färger', () => {
  const sedda = new Set();
  const { h } = rigg(); assert.deepEqual([...h.window.VyraLedram.modeller], ['cyber', 'is', 'eld', 'guld', 'pansar', 'kunglig', 'superbil']);
  for (const m of h.window.VyraLedram.modeller) { const { d } = rigg({ lrModell: m }); assert.equal(d.lrModell, m); assert.ok(fs.statSync(path.join(ROOT, 'assets/ledram', m + '.webp')).size < 90000); sedda.add(d.lrF1 + d.lrF2); }
  assert.equal(sedda.size, 7);
  for (const m of ['pansar', 'kunglig', 'superbil']) for (const n of [1, 2]) assert.ok(fs.statSync(path.join(ROOT, 'assets/ledram', `${m}-led${n}.webp`)).size < 45000);
});

test('färgvalen: färdiga färger gäller alla ramar, egna färger används bara när de är valda', () => {
  assert.deepEqual([rigg({ lrModell: 'guld', lrFarg: 'rod' }).d.lrF1], ['#ff2338']);
  const egna = { lrF1: '#112233', lrF2: '#445566' };
  assert.equal(rigg(egna).d.lrF1, '#1f7bff');
  assert.deepEqual([rigg({ ...egna, lrFarg: 'egen' }).d.lrF1, rigg({ ...egna, lrFarg: 'egen' }).d.lrF2], ['#112233', '#445566']);
});

test('namnet: högst 18 tecken, och lagrad data bryter sig inte ur', () => {
  assert.equal([...rigg({ lrNamn: 'Å'.repeat(40) }).d.lrNamn].length, 18);
  const { rot, d } = rigg({ lrNamn: '"><img onerror=x>', lrModell: '../../x', lrFarg: 'egen', lrF1: '"><b>', lrLjus: 'zz', lrStil: null });
  assert.equal(d.lrNamn, '"><img onerror=x>'); assert.equal(rot.querySelectorAll('img').length, 1);
  assert.deepEqual([d.lrModell, d.lrF1, d.lrLjus, d.lrStil], ['cyber', '#1f7bff', 'varv', 'guld']);
});

test('varvet: ljuset går medurs från övre vänstra hörnet, utan hopp', () => {
  const { varvet } = rigg().h.window.VyraLedram;
  assert.ok(Math.abs(varvet(-535, -275)) < .001 || Math.abs(varvet(-535, -275) - 1) < .001);
  assert.ok(varvet(0, -1) < varvet(1, 0) && varvet(1, 0) < varvet(0, 1) && varvet(0, 1) < varvet(-1, 0));
  let forr = varvet(-535, -274);
  for (let i = 0, s = 0; i <= 720; i++) { const v = -2.6675 + i / 720 * 2 * Math.PI, u = varvet(Math.cos(v), Math.sin(v)); if (i > 1) { s = Math.min((u - forr + 1) % 1, (forr - u + 1) % 1); assert.ok(s < .01, String(i)); } forr = u; }
});

test('undantagen från aktiveringen, utan ljud, och går att välja i galleriets scen', () => {
  assert.match(las('overlay-aktivering.js'), /const UNDANTAG = new Set\(\[[^\]]*'templateLedFrame'/);
  assert.doesNotMatch(las('ledram.js'), /AudioContext|new Audio/);
  const { h, w } = rigg({}, false), k = h.window.VyraKatalogScenVal.find(x => x.id === 'ledram');
  assert.equal(k.passar(w), true); assert.equal(k.passar({ type: 'x' }), false);
  assert.deepEqual(Array.from(k.grupper(w)[0].alternativ, a => a).map(a => String(a.varde)).slice(), ['cyber', 'is', 'eld', 'guld', 'pansar', 'kunglig', 'superbil']);
});
