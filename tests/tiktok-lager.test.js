'use strict';
// TikTok-lagret (vyra-tiktok-lager.js): förslaget är NÄRMASTE FRIA PLATS, aldrig en fast plats.
// Davids fria placering (2026-09-26) står kvar: inget flyttas utan klick, och en widget som redan
// är fri får inget förslag alls.
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../vyra-tiktok-lager.js');

const DUK = { bredd: 432, hojd: 768 };
const fri = (r, duk = DUK) => L.zonerI(duk).every(z => L.overlapp(r, z) === 0);

// Ytorna är TTLives telefonvy: profilraden 0–12 %, kanterna 9 % på var sida, kommentarerna
// 61–91 % från 9 till 58 % av bredden, raden längst ned från 91 %.
test('en widget innanfor kanterna och ovanfor kommentarerna far inget forslag', () => {
  assert.deepEqual(L.forslag([{ id: 'a', x: 60, y: 120, b: 200, h: 150 }], DUK), []);
});

test('kanterna raknas: TTLive varnar att de skars av i telefoner', () => {
  const [f] = L.forslag([{ id: 'a', x: 0, y: 200, b: 120, h: 100 }], DUK);
  assert.ok(f.skyms.includes('Skärs av i vissa telefoner'));
  assert.ok(fri({ x: f.x, y: f.y, b: 120, h: 100 }));
});

test('en topplista under kommentarerna gar hem: uppe till vanster, under profilraden', () => {
  const [f] = L.forslag([{ id: 'a', typ: 'templateTopLike', x: 60, y: 520, b: 145, h: 300 }], DUK);
  assert.ok(f.skyms.includes('Kommentarer'));
  assert.ok(Math.abs(f.x - 0.09 * 432) <= 8 && Math.abs(f.y - 0.12 * 768) <= 8, `${f.x},${f.y}`);
});

test('Top Gift gar hem uppe till hoger', () => {
  const [f] = L.forslag([{ id: 'g', typ: 'templateTopGift', x: 60, y: 560, b: 150, h: 210 }], DUK);
  assert.ok(Math.abs(f.x + 150 - 0.91 * 432) <= 8 && Math.abs(f.y - 0.12 * 768) <= 8, `${f.x},${f.y}`);
});

test('Battle gar hem uppe i mitten', () => {
  const [f] = L.forslag([{ id: 'b', typ: 'templateBattleMvp', x: 60, y: 600, b: 300, h: 150 }], DUK);
  assert.ok(Math.abs(f.x + 150 - 216) <= 8 && Math.abs(f.y - 0.12 * 768) <= 8, `${f.x},${f.y}`);
});

test('hjartan gar hem i hogra spalten ned mot botten, bredvid kommentarerna', () => {
  const [f] = L.forslag([{ id: 'h', typ: 'templateLikeFountain', x: 0, y: 400, b: 120, h: 220 }], DUK);
  assert.ok(Math.abs(f.x + 120 - 0.91 * 432) <= 8 && Math.abs(f.y + 220 - 0.91 * 768) <= 8, `${f.x},${f.y}`);
});

test('ar hemmaplatsen upptagen tas narmaste fria, och de krockar inte', () => {
  const ws = [{ id: 'a', typ: 'templateTopLike', x: 60, y: 520, b: 145, h: 300 },
    { id: 'b', typ: 'templateTopCoins', x: 100, y: 560, b: 145, h: 200 }];
  const ut = L.forslag(ws, DUK);
  const [p, q] = ut.map(f => { const w = ws.find(x => x.id === f.id); return { x: f.x, y: f.y, b: w.b * f.skala, h: w.h * f.skala }; });
  assert.ok(fri(p) && fri(q));
  assert.equal(L.overlapp(p, q), 0);
});

test('en widget som inte far plats nagonstans star kvar och packas inte in', () => {
  const w = { id: 'stor', x: 0, y: 300, b: 420, h: 520 };
  const [f] = L.forslag([w], DUK);
  assert.equal(f.ingenPlats, true);
  assert.equal(f.x, 0); assert.equal(f.y, 300);
});

test('far en av flera ingen fri plats landar ingen annan ovanpa den', () => {
  const stor = { id: 'stor', x: 40, y: 100, b: 350, h: 560, skalbar: false };
  const liten = { id: 'liten', x: 60, y: 700, b: 90, h: 60 };
  const ut = L.forslag([stor, liten], DUK);
  const fl = ut.find(f => f.id === 'liten');
  if (!fl.ingenPlats) assert.equal(L.overlapp({ x: fl.x, y: fl.y, b: 90 * fl.skala, h: 60 * fl.skala }, stor), 0);
});

test('en helskarmseffekt (fyrverkeri over hela duken) far inget forslag', () => {
  assert.deepEqual(L.forslag([{ id: 'fx', x: 0, y: 0, b: 432, h: 768 }], DUK), []);
});

test('ytorna ar andelar och foljer dukens storlek', () => {
  const stor = { bredd: 1080, hojd: 1920 };
  const topp = L.zonerI(stor).find(z => z.id === 'topp');
  assert.equal(topp.b, 1080);
  assert.ok(Math.abs(topp.h - 0.12 * 1920) < 1e-9);
});

// NÅGOT MINDRE, INTE MYCKET (aldrig under 80 %).
test('far den inte plats i full storlek blir den lite mindre, aldrig under 80 %', () => {
  // Fria fältet ovanför kommentarerna: 354 × 376 px. 400 px hög ryms först i 90 %.
  const w = { id: 'a', x: 60, y: 500, b: 200, h: 400 };
  const [f] = L.forslag([w], DUK);
  assert.ok(f.skala < 1 && f.skala >= 0.8, `skala ${f.skala}`);
  assert.ok(fri({ x: f.x, y: f.y, b: w.b * f.skala, h: w.h * f.skala }));
});

test('aldrig mindre an 80 %', () => {
  assert.equal(Math.min(...L.SKALOR), 0.8);
});

test('egen text och media krymps aldrig', () => {
  const [f] = L.forslag([{ id: 't', x: 60, y: 500, b: 200, h: 400, skalbar: false }], DUK);
  assert.equal(f.skala, 1);
});
