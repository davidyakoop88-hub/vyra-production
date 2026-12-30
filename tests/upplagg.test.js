'use strict';
// Färdigt upplägg (vyra-upplagg.js, 2026-12-23): lägger till det som saknas och skriver aldrig över kundens layout.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
globalThis.VyraWidgets = require('../widget-factory.js');
const U = require('../vyra-upplagg.js');
const typer = l => l.map(w => w.type);

test('stilarna lagger in sina sorter och har en bild', () => {
  assert.deepEqual(U.STILAR.map(s => s.id), ['grekisk', 'kung', 'neon', 'guld', 'fokus']);
  for (const s of U.STILAR) {
    const p = U.planera([], s.id);
    assert.deepEqual(typer(p.widgets), Object.keys(U.SORTER).filter(k => s.delar[k]).map(k => U.SORTER[k]));
    assert.equal(p.widgets.length, s.id === 'grekisk' || s.id === 'kung' ? 6 : 4);
    assert.equal(p.hade.length, 0);
    assert.equal(new Set(p.widgets.map(w => w.id)).size, p.widgets.length);
    assert.ok(p.widgets[0].rankingCycle && p.widgets[0].cycleLikes && p.widgets[0].cycleCoins, 'topplistan vaxlar');
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'upplagg', s.id + '.webp')));
  }
});

test('kundens widgetar star kvar ororda och bara det som saknas laggs till', () => {
  const egen = Object.freeze(Object.assign(VyraWidgets.create('catalog:toplike:voltage'), { x: 5, y: 6 }));
  const annan = Object.freeze({ id: 'text1', type: 'text', x: 1 });
  const p = U.planera(Object.freeze([egen, annan]), 'guld');
  assert.equal(p.widgets[0], egen); assert.equal(p.widgets[1], annan);
  assert.deepEqual(p.hade, ['topplista']);
  assert.deepEqual(typer(p.nya), ['templateTopGift', 'templateTopStreak', 'templatePgGoal']);
});

test('ett orort upplagg fran fore 2026-12-30 byts fortfarande, och kundens eget Hjarttorn star kvar', () => {
  const gammalt = Object.assign(VyraWidgets.create('catalog:socialgoal:likes:heart-tower:portrait'), { x: 941, y: 1462, widgetScale: 0.331, textScale: 2, upplagg: 'neon' });
  const p = U.planera([gammalt], 'fokus');
  assert.deepEqual(p.hade, []); assert.ok(!p.widgets.includes(gammalt)); assert.equal(p.widgets.length, 4);
  const q = U.planera([Object.assign({}, gammalt, { x: 900 })], 'fokus');
  assert.deepEqual(q.hade, ['likemal']); assert.equal(q.widgets.length, 4);
  const guld = Object.assign(VyraWidgets.create('catalog:toplike:prism-vertical'), { x: 50, y: 106, widgetScale: 0.925, rankingCycle: true, cycleLikes: true, cycleCoins: true, cyclePoints: false, cycleSeconds: 15, upplagg: 'guld' });
  assert.deepEqual(U.planera([guld], 'neon').hade, []);
  // Mal Pro som raknar mynt ar inget likemal.
  assert.deepEqual(U.planera([VyraWidgets.create('catalog:pggoal:3')], 'neon').hade, []);
});

test('ett foljarmal, en fristaende widget och speltemats topplista raknas inte som kundens', () => {
  const foljar = VyraWidgets.create('catalog:socialgoal:followers:crown-tower:portrait');
  const fri = VyraWidgets.create('catalog:topgift:premium:neon', { placement: 'standalone' });
  const spel = Object.assign(VyraWidgets.create('catalog:toplike:voltage'), { spelTema: 'x' });
  const p = U.planera([foljar, fri, spel], 'neon');
  assert.deepEqual(p.hade, []); assert.equal(p.widgets.length, 7);
});

test('byte av stil byter bara ororda delar', () => {
  const forst = U.planera([], 'neon').widgets;
  const byte = U.planera(forst, 'fokus');
  assert.equal(byte.widgets.length, 4); assert.ok(byte.widgets.every(w => w.upplagg === 'fokus'));
  const andrad = forst.map((w, i) => i === 1 ? Object.assign({}, w, { x: w.x + 1 }) : w);
  const p = U.planera(andrad, 'fokus');
  assert.equal(p.widgets[0], andrad[1], 'den flyttade Top Gift ar kundens nu');
  assert.deepEqual(p.hade, ['toppgava']); assert.equal(p.widgets.length, 4);
});

test('temat byts ut helt mot en annan stil, aven nar MVP:n har visat en vinnare', () => {
  const tema = U.planera([], 'grekisk').widgets.map(w => w.type === 'templateBattleMvp' ? Object.assign({}, w, { mvpName: 'Nova', mvpScore: 90, profileImage: 'x.jpg' }) : w);
  const p = U.planera(tema, 'neon');
  assert.equal(p.widgets.length, 4); assert.ok(p.widgets.every(w => w.upplagg === 'neon'));
  // Kundens eget fyrverkeri star kvar och temats laggs inte till bredvid.
  const eget = VyraWidgets.create('catalog:giftfireworks:raketer'), q = U.planera([eget], 'grekisk');
  assert.deepEqual(q.hade, ['fyrverkeri']); assert.equal(q.widgets.length, 6);
});

test('en genomkord sandning gor inte Top Gift och Top Streak till kundens egna', () => {
  for (const [fran, till] of [['neon', 'grekisk'], ['grekisk', 'neon'], ['grekisk', 'kung'], ['kung', 'grekisk']]) {
    const w = U.planera([], fran).widgets.map(x => {
      const y = Object.assign({}, x);
      if (y.type === 'templateTopGift') Object.assign(y, { dataName: 'Nova', dataValue: 500, profileImage: 'x.jpg', giftImage: 'g.png', giftName: 'Rose' });
      if (y.type === 'templateTopStreak') ['dataName', 'dataValue', 'profileImage', 'giftImage', 'giftName'].forEach(f => delete y[f]);
      return y;
    });
    assert.ok(U.planera(w, till).widgets.every(x => x.upplagg === till), fran + ' till ' + till);
  }
});

test('en okand stil gor ingenting', () => assert.equal(U.planera([], 'finns-inte'), null));
