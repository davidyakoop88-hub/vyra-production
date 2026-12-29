'use strict';
// MATCHENS POÄNG I MOLNET (typen matchscore): rakt till overlayn som eget meddelandeslag, utan id och utan
// att skrivas i strömmen, så att gåvorna aldrig trängs ut ur återspelningen.
const test = require('node:test'), assert = require('node:assert/strict');
const { sseChunk, publishMatchpoang, matchpoangRam } = require('../goal-sse.js');

test('ramen bär bara matchen, två tal och tiden', () => {
  const ram = matchpoangRam({ battleId: '7681', scoreUs: '12', scoreThem: 0, remainingSec: 30, username: 'Lina', type: 'matchscore' });
  assert.deepEqual(ram, { battleId: '7681', scoreUs: 12, scoreThem: 0, remainingSec: 30 });
  for (const fel of [null, {}, { battleId: '7', scoreUs: 1 }, { battleId: '7', scoreUs: -1, scoreThem: 1 }, { battleId: '<b>', scoreUs: 1, scoreThem: 1 }, { scoreUs: 1, scoreThem: 1 }]) assert.equal(matchpoangRam(fel), null);
});

test('publiceras på kanalen och aldrig i strömmen; SSE-raden saknar id', async () => {
  const ut = [];
  const buss = { connect: async () => ({ publish: async (k, m) => ut.push([k, m]), xAdd: () => { throw new Error('får inte sparas'); } }), channel: id => 'k:' + id };
  assert.equal(await publishMatchpoang(buss, 'ws', { battleId: '7681', scoreUs: 5, scoreThem: 6 }), true);
  assert.equal(ut[0][0], 'k:ws');
  assert.equal(sseChunk(JSON.parse(ut[0][1]), 'OV'), 'event: matchpoang\ndata: {"battleId":"7681","scoreUs":5,"scoreThem":6}\n\n');
  assert.equal(await publishMatchpoang(buss, 'ws', { battleId: '7681' }), false);
  assert.equal(ut.length, 1);
});

test('poängen under dimma följer med genom molnet, men bara medan dimman ligger på', () => {
  const d = { battleId: '7', scoreUs: 5, scoreThem: 0 };
  assert.deepEqual(matchpoangRam({ ...d, mistSec: 24, mistScore: '5200', mistOld: false, x: 1 }), { ...d, mistSec: 24, mistScore: 5200, mistOld: false });
  for (const fel of [{ mistSec: 0, mistScore: 5 }, { mistSec: 24 }, { mistSec: 999, mistScore: 5 }, { mistScore: 5 }]) assert.deepEqual(matchpoangRam({ ...d, ...fel }), d);
});

test('lagen följer med men bara id, poäng och en https-bild, högst fyra på varje sida', () => {
  const d = { battleId: '7', scoreUs: 5, scoreThem: 0 }, p = (id, x = {}) => ({ id, score: '3', ...x });
  assert.deepEqual(matchpoangRam({ ...d, teams: { us: [p('1', { image: 'https://p16.a.com/x.webp?a=1&b=2', namn: 'Lina' }), p('<b>')], them: [p('2', { image: 'javascript:alert(1)', score: -5 })] } }).teams,
    { us: [{ id: '1', score: 3, image: 'https://p16.a.com/x.webp?a=1&b=2' }], them: [{ id: '2', score: 0 }] });
  assert.equal(matchpoangRam({ ...d, teams: { us: [1, 2, 3, 4, 5, 6].map(i => p(String(i))), them: [p('9')] } }).teams.us.length, 4);
  for (const fel of [null, {}, { us: [], them: [p('1')] }, { us: 'x', them: 'y' }]) assert.deepEqual(matchpoangRam({ ...d, teams: fel }), d);
});
