'use strict';
// TikTok-lagret (vyra-tiktok-lager.js): TikToks ytor och de rekommenderade platserna. Guiden är bara
// en guide (David 2026-12-22): inget flyttas och ingen widget markeras som fel.
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../vyra-tiktok-lager.js');

// Ytorna är TTLives egna tal (900 × 1600): profilraden till 192, kanterna 81 på var sida,
// kommentarerna 992–1448 från 81 till 541, raden längst ned från 1448.
test('ytorna ar TTLives egna matt', () => {
  const z = id => L.zonerI({ bredd: 900, hojd: 1600 }).find(z => z.id === id);
  const nara = (a, b) => assert.ok(Math.abs(a - b) <= 1, `${a} mot ${b}`);
  const k = z('kommentarer');
  nara(z('topp').h, 192); nara(z('kant-v').b, 81); nara(z('kant-h').x, 819); nara(z('botten').y, 1448);
  nara(k.x, 81); nara(k.x + k.b, 541); nara(k.y, 992); nara(k.y + k.h, 1448);
});

test('ytorna ar andelar och foljer dukens storlek', () => {
  const stor = { bredd: 1080, hojd: 1920 };
  const topp = L.zonerI(stor).find(z => z.id === 'topp');
  assert.equal(topp.b, 1080);
  assert.ok(Math.abs(topp.h - 0.12 * 1920) < 1e-9);
});

test('guiden foljer Davids platser och ligger fri fran TikToks ytor', () => {
  const g = Object.fromEntries(L.GUIDE.map(r => [r.id, r]));
  const mitt = r => r.x + r.b / 2;
  assert.ok(mitt(g.topplista) < 0.5, 'topplistan till vanster');
  for (const id of ['toppgava', 'streak', 'likemal']) assert.ok(mitt(g[id]) > 0.5, id + ' till hoger');
  assert.ok(g.toppgava.y + g.toppgava.h <= g.streak.y && g.streak.y + g.streak.h <= g.likemal.y, 'Top Gift, Top Streak, likemal i den ordningen');
  const krock = (a, b) => Math.min(a.x + a.b, b.x + b.b) - Math.max(a.x, b.x) > 1e-9 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-9;
  for (const r of L.GUIDE) for (const z of L.ZONER) assert.ok(!krock(r, z), `${r.id} ligger under ${z.id}`);
  L.GUIDE.forEach((a, i) => L.GUIDE.slice(i + 1).forEach(b => assert.ok(!krock(a, b), `${a.id} krockar med ${b.id}`)));
});
