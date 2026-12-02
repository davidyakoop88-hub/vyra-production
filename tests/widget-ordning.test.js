'use strict';
// FLYTTA FRAM / BAK: ordna() i widget-ordning.js flyttar en widget i stapeln och numrerar om w.layer
// till 1..n. Stapeln är målningsordningen: lägre lager under, lika lager avgörs av ordningen i state.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'widget-ordning.js'), 'utf8');

function ordna() {
  const window = {};
  vm.runInNewContext(SOURCE, { window, document: {}, Number, Math, Object, addEventListener() {} });
  return window.VyraWidgetOrdning.ordna;
}
const lager = ws => Object.fromEntries(ws.map(w => [w.id, w.layer]));

test('fram ett steg: molnet över, Top Like flyttas fram förbi det', () => {
  const ws = [{ id: 'topLike', layer: 1 }, { id: 'moln', layer: 1 }];
  const r = ordna()(ws, 'topLike', 1);
  assert.equal(r.flyttad, true);
  assert.deepEqual(lager(ws), { moln: 1, topLike: 2 });
  assert.equal(r.plats, 2);
});

test('bak ett steg och längst fram/bak behåller de andras inbördes ordning', () => {
  const ws = [{ id: 'a', layer: 5 }, { id: 'b', layer: 40 }, { id: 'c' }, { id: 'd', layer: 5 }];
  const f = ordna();
  f(ws, 'b', -1);                       // stapel c,a,d,b -> c,a,b,d
  assert.deepEqual(lager(ws), { c: 1, a: 2, b: 3, d: 4 });
  f(ws, 'c', 'topp');
  assert.deepEqual(lager(ws), { a: 1, b: 2, d: 3, c: 4 });
  f(ws, 'c', 'botten');
  assert.deepEqual(lager(ws), { c: 1, a: 2, b: 3, d: 4 });
});

test('redan längst fram: ingen flytt, okänt id rör ingenting', () => {
  const ws = [{ id: 'a', layer: 1 }, { id: 'b', layer: 2 }];
  const f = ordna();
  assert.equal(f(ws, 'b', 1).flyttad, false);
  assert.equal(f(ws, 'saknas', 1).andrad, false);
  assert.deepEqual(lager(ws), { a: 1, b: 2 });
});

// DRA OCH SLÄPP: placera() lägger widgeten direkt över eller under en annan i stapeln.
function placera() {
  const window = {};
  vm.runInNewContext(SOURCE, { window, document: {}, Number, Math, Object, addEventListener() {} });
  return window.VyraWidgetOrdning.placera;
}

test('placera: släppt över eller under en annan rad, de andra behåller sin ordning', () => {
  const ws = [{ id: 'a', layer: 1 }, { id: 'b', layer: 2 }, { id: 'c', layer: 3 }, { id: 'd', layer: 4 }];
  const p = placera();
  let r = p(ws, 'a', 'c', true);           // a,b,c,d -> b,c,a,d
  assert.deepEqual(lager(ws), { b: 1, c: 2, a: 3, d: 4 });
  assert.equal(r.plats, 3);
  r = p(ws, 'd', 'b', false);              // b,c,a,d -> d,b,c,a
  assert.deepEqual(lager(ws), { d: 1, b: 2, c: 3, a: 4 });
  assert.equal(r.plats, 1);
});

test('placera: på sig själv, på samma plats eller mot okänt id flyttar ingenting', () => {
  const ws = [{ id: 'a', layer: 1 }, { id: 'b', layer: 2 }];
  const p = placera();
  assert.equal(p(ws, 'a', 'a', true).andrad, false);
  assert.equal(p(ws, 'a', 'b', false).flyttad, false);   // a ligger redan direkt under b
  assert.equal(p(ws, 'a', 'saknas', true).andrad, false);
  assert.deepEqual(lager(ws), { a: 1, b: 2 });
});

// ETT TRYCK SKA SYNAS (2026-12-02): "man måste trycka flera gånger på samma widget tills man får den
// där man vill ha den". Med overlappar() hoppar ▲/▼ förbi widgetar som inte rör den flyttade och
// landar direkt framför/bakom närmaste som gör det. Uppmätt i studion före ändringen: fyra tryck.
test('fram/bak hoppar förbi widgetar som inte ligger på den flyttade', () => {
  const rör = { a: ['e'], e: ['a'] };                       // bara a och e ligger på varandra
  const overlappar = (x, y) => (rör[x.id] || []).includes(y.id);
  const ws = [{ id: 'a', layer: 1 }, { id: 'b', layer: 2 }, { id: 'c', layer: 3 }, { id: 'd', layer: 4 }, { id: 'e', layer: 5 }];
  const f = ordna();
  let r = f(ws, 'a', 1, overlappar);
  assert.deepEqual(lager(ws), { b: 1, c: 2, d: 3, e: 4, a: 5 }, 'ett tryck lägger a framför e');
  assert.equal(r.forbi.id, 'e');
  r = f(ws, 'a', -1, overlappar);
  assert.deepEqual(lager(ws), { b: 1, c: 2, d: 3, a: 4, e: 5 }, 'ett tryck bak lägger a bakom e igen');
  assert.equal(r.forbi.id, 'e');
});

test('rör den inget annat blir det ett vanligt steg, och närmaste överlapp vinner', () => {
  const f = ordna();
  const ws = [{ id: 'a', layer: 1 }, { id: 'b', layer: 2 }, { id: 'c', layer: 3 }];
  let r = f(ws, 'a', 1, () => false);
  assert.deepEqual(lager(ws), { b: 1, a: 2, c: 3 });
  assert.equal(r.forbi, null);
  // a ligger på både c och d: ett tryck lägger den framför c (närmast), inte förbi d.
  const ws2 = [{ id: 'a', layer: 1 }, { id: 'b', layer: 2 }, { id: 'c', layer: 3 }, { id: 'd', layer: 4 }];
  r = f(ws2, 'a', 1, (x, y) => x.id === 'a' && (y.id === 'c' || y.id === 'd'));
  assert.deepEqual(lager(ws2), { b: 1, c: 2, a: 3, d: 4 });
  assert.equal(r.forbi.id, 'c');
  // Ett fel i mätningen får inte stoppa flytten.
  const ws3 = [{ id: 'a', layer: 1 }, { id: 'b', layer: 2 }];
  f(ws3, 'a', 1, () => { throw new Error('ingen låda') });
  assert.deepEqual(lager(ws3), { b: 1, a: 2 });
});
