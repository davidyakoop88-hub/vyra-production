'use strict';
// TikTok-lagret (vyra-tiktok-lager.js): förslaget är NÄRMASTE FRIA PLATS, aldrig en fast plats.
// Davids fria placering (2026-09-26) står kvar: inget flyttas utan klick, och en widget som redan
// är fri får inget förslag alls.
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../vyra-tiktok-lager.js');

const DUK = { bredd: 432, hojd: 768 };
const fri = (r, duk = DUK) => L.zonerI(duk).every(z => L.overlapp(r, z) === 0);

test('en widget som redan ar fri far inget forslag', () => {
  assert.deepEqual(L.forslag([{ id: 'a', x: 20, y: 120, b: 200, h: 150 }], DUK), []);
});

test('en widget under kommentarerna flyttas till narmaste fria plats, inte langt bort', () => {
  const w = { id: 'a', x: 20, y: 520, b: 180, h: 120 };
  const [f] = L.forslag([w], DUK);
  assert.equal(f.id, 'a');
  assert.ok(f.skyms.includes('Kommentarer'));
  assert.ok(fri({ ...w, x: f.x, y: f.y }), 'forslaget ska inte skymmas');
  assert.equal(f.trangt, false);
  // Narmast: rakt uppat ovanfor gavobanderollerna (50 %), samma x.
  assert.equal(f.x, 16);
  assert.ok(f.y + w.h <= 0.5 * DUK.hojd && f.y + w.h > 0.5 * DUK.hojd - 16, `y=${f.y}`);
});

test('tva skymda widgetar far forslag som inte krockar med varandra', () => {
  const ws = [{ id: 'a', x: 10, y: 10, b: 200, h: 200 }, { id: 'b', x: 10, y: 600, b: 200, h: 200 }];
  const ut = L.forslag(ws, DUK);
  assert.equal(ut.length, 2);
  const [p, q] = ut.map(f => ({ ...ws.find(w => w.id === f.id), x: f.x, y: f.y }));
  assert.equal(L.overlapp(p, q), 0);
  assert.ok(fri(p) && fri(q));
});

test('en flyttad widget undviker en fri widget som redan star dar', () => {
  const stilla = { id: 's', x: 0, y: 104, b: 432, h: 150 };
  const [f] = L.forslag([stilla, { id: 'a', x: 20, y: 650, b: 120, h: 80 }], DUK);
  assert.equal(f.id, 'a');
  assert.equal(L.overlapp({ x: f.x, y: f.y, b: 120, h: 80 }, stilla), 0);
});

test('for stor for en fri plats: forslaget ar dar minst skyms, och det sags', () => {
  const w = { id: 'stor', x: 0, y: 300, b: 420, h: 520 };
  const [f] = L.forslag([w], DUK);
  const skymd = r => L.zonerI(DUK).reduce((n, z) => n + L.overlapp(r, z), 0);
  assert.equal(f.trangt, true);
  assert.ok(!f.ingenPlats);
  assert.ok(skymd({ ...w, x: f.x, y: f.y }) < skymd(w) * 0.6, 'flytten ska skymma klart mindre');
});

test('finns ingen klart battre plats star den kvar: ingenPlats, ingen flytt', () => {
  const [f] = L.forslag([{ id: 'y', x: 0, y: 100, b: 380, h: 600 }], DUK);
  assert.equal(f.ingenPlats, true);
  assert.equal(f.x, 0); assert.equal(f.y, 100);
});

test('en helskarmseffekt (fyrverkeri over hela duken) far inget forslag', () => {
  assert.deepEqual(L.forslag([{ id: 'fx', x: 0, y: 0, b: 432, h: 768 }], DUK), []);
});

test('ytorna ar andelar och foljer dukens storlek', () => {
  const stor = { bredd: 1080, hojd: 1920 };
  const topp = L.zonerI(stor).find(z => z.id === 'topp');
  assert.equal(topp.b, 1080);
  assert.ok(Math.abs(topp.h - 0.13 * 1920) < 1e-9);
});
