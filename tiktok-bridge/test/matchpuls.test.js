'use strict';
// MATCHPOÄNGEN UNDER MATCHEN (matchpuls.js): rätt sida, högst en gång i sekunden, sista talet kommer
// alltid fram, och tystnad i stället för gissning. Formen armies[<ankar-id>].hostscore är den uppmätta.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { lasPoang, skapaMatchpuls } = require('../matchpuls.js');
const N = require('../normalizer.js');
const VI = '7276185677820527649', DE = '7018482564693771270';
const data = (us, them, extra = {}) => ({ battleId: '7681', armies: { [VI]: { hostscore: String(us) }, [DE]: { hostscore: String(them) } }, ...extra });

function rigg() {
  let t = 1e12, timer = null; const ut = [];
  const p = skapaMatchpuls({ skicka: f => ut.push(f), nu: () => t, vanta: (fn, ms) => (timer = { fn, vid: t + ms }), avbryt: () => { timer = null; } });
  return { p, ut, timer: () => timer, fram: ms => { t += ms; if (timer && timer.vid <= t) { const f = timer.fn; timer = null; f(); } } };
}

test('vår sida är vår, i båda ordningarna och båda kartformerna', () => {
  assert.deepEqual(lasPoang(data(10, 20), VI), { battleId: '7681', us: 10, them: 20, kvar: null });
  assert.deepEqual(lasPoang(data(10, 20), DE), { battleId: '7681', us: 20, them: 10, kvar: null });
  const lista = { battleId: '7681', armies: [{ key: DE, value: { hostscore: '7' } }, { key: VI, value: { hostscore: '3' } }] };
  assert.deepEqual(lasPoang(lista, VI), { battleId: '7681', us: 3, them: 7, kvar: null });
});

test('gissar aldrig: inget eget id, främmande match, fler än två sidor eller ingen match ger inget', () => {
  assert.equal(lasPoang(data(1, 2), ''), null);
  assert.equal(lasPoang(data(1, 2), '999'), null);
  assert.equal(lasPoang({ battleId: '1', armies: { [VI]: { hostscore: '1' }, a: { hostscore: '1' }, b: { hostscore: '1' } } }, VI), null);
  assert.equal(lasPoang({ armies: data(1, 2).armies }, VI), null);
  assert.equal(lasPoang({ battleId: '1' }, VI), null);
});

test('hundra uppdateringar på en sekund blir två: den första och den sista', () => {
  const r = rigg();
  for (let i = 0; i < 100; i++) { r.p.taEmot(data(i, 0), VI); r.fram(9); }
  r.fram(1000);
  assert.deepEqual(r.ut.map(u => u.scoreUs), [0, 99]);
});

test('oförändrad poäng upprepas först efter tio sekunder', () => {
  const r = rigg();
  r.p.taEmot(data(5, 5), VI); r.fram(3000); r.p.taEmot(data(5, 5), VI);
  assert.equal(r.ut.length, 1);
  r.fram(7000); r.p.taEmot(data(5, 5), VI);
  assert.equal(r.ut.length, 2);
});

test('bara ena sidan i meddelandet: den andra behåller sitt tal, och inget skickas innan vår sida setts', () => {
  const r = rigg();
  r.p.taEmot({ battleId: '7681', armies: { [DE]: { hostscore: '8' } } }, VI);
  assert.equal(r.ut.length, 0);
  r.p.taEmot({ battleId: '7681', armies: { [VI]: { hostscore: '4' } } }, VI);
  assert.deepEqual([r.ut[0].scoreUs, r.ut[0].scoreThem], [4, 8]);
});

test('slutställningen väntar inte, och efter stopp skickas ingenting', () => {
  const r = rigg();
  r.p.taEmot(data(1, 1), VI); r.fram(100); r.p.taEmot(data(9, 1, { triggerReason: 2 }), VI);
  assert.equal(r.ut.at(-1).scoreUs, 9);
  r.fram(100); r.p.taEmot(data(12, 1), VI); assert.ok(r.timer());
  r.p.stoppa(); r.fram(5000);
  assert.equal(r.ut.length, 2);
});

test('tiden från matchens start räknas ner mellan utskicken', () => {
  const start = 1700000000000, r = rigg();
  r.p.taEmot(data(0, 0, { battleSettings: { startTimeMs: String(start), duration: '300' }, common: { createTime: String(start + 60000) } }), VI);
  assert.equal(r.ut[0].remainingSec, 240);
  r.fram(30000); r.p.taEmot(data(50, 0), VI);
  assert.equal(r.ut[1].remainingSec, 210);
});

test('appen har samma fil, och båda skickar typen hela vägen', () => {
  const las = f => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8').replace(/\r/g, '');
  assert.equal(las('electron-app/matchpuls.js'), las('tiktok-bridge/matchpuls.js'));
  assert.match(las('tiktok-bridge/bridge.js'), /sendEvent\('matchscore'/);
  assert.match(las('electron-app/tiktok-service.js'), /emit\('matchscore'/);
  assert.match(las('electron-app/package.json'), /"matchpuls\.js"/);
  assert.ok(N.TILL_MOLNET.has('matchscore'));
  const moln = N.cloudEvent('id1', 'matchscore', { battleId: '7681', scoreUs: 0, scoreThem: 12, remainingSec: 200 });
  assert.deepEqual([moln.battleId, moln.scoreUs, moln.scoreThem, moln.remainingSec], ['7681', 0, 12, 200]);
});
