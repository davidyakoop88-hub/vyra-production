'use strict';
// LAGERLISTAN (lagerlista.js, 2026-12-02): de rena delarna och hur filen laddas. Beteendet i en riktig
// webbläsare provas i tests/browser/lagerlista.browser.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const L = require('../lagerlista.js');

test('två av samma sort heter "Top Gift" och "Top Gift 2", räknat i skapandeordning', () => {
  const ws = [{ id: 'a', n: 'Top Gift' }, { id: 'b', n: 'Top Likes' }, { id: 'c', n: 'Top Gift' }, { id: 'd', n: 'Top Gift' }];
  const namn = L.radNamn(ws, w => w.n);
  assert.deepEqual([...namn.values()], ['Top Gift', 'Top Likes', 'Top Gift 2', 'Top Gift 3']);
  assert.equal(namn.get('c'), 'Top Gift 2');
});

test('rubriken: rätt singular/plural, och "dold" bara när något är dolt', () => {
  assert.equal(L.rubrik(6, 1), '6 widgetar · 1 dold');
  assert.equal(L.rubrik(6, 2), '6 widgetar · 2 dolda');
  assert.equal(L.rubrik(1, 0), '1 widget');
  assert.equal(L.rubrik(2, 0), '2 widgetar');
  assert.equal(L.rubrik(0, 0), '');
  assert.doesNotMatch(L.rubrik(3, 0), /Scen/i, 'widgetarna i Layout hör inte till en scen');
});

test('miniatyren: katalogens egen bild först, sedan galleriets kopia, annars ingen', () => {
  const katalog = k => (k === 'catalog:topgift:premium:neon' ? 'assets/previews/topgift-neon.jpg' : null);
  assert.equal(L.miniatyr('catalog:topgift:premium:neon', katalog), 'assets/previews/topgift-neon.jpg');
  assert.equal(L.miniatyr('catalog:guardianemblem:model:emerald', katalog), 'assets/galleri/guardian-emerald.webp');
  assert.equal(L.miniatyr('catalog:fanlevel50:royal', katalog), 'assets/galleri/fanlevel50-lejon.webp');
  assert.equal(L.miniatyr('catalog:toplike:metall', katalog), null, 'utan bild blir det en neutral ruta, inte en gissning');
  assert.equal(L.miniatyr(undefined, katalog), null);
  assert.equal(L.miniatyr('video', katalog), null);
});

test('varje galleribild i tabellen finns i repot', () => {
  for (const [k, fil] of Object.entries(L.GALLERI)) {
    assert.ok(fs.existsSync(path.join(ROOT, fil)), `${k}: ${fil} saknas`);
  }
});

test('sökningen matchar del av namnet utan hänsyn till versaler', () => {
  assert.equal(L.traffar('Fan Level 50', 'fan'), true);
  assert.equal(L.traffar('Gift Campaign', 'LEVEL'), false);
  assert.equal(L.traffar('Hjärtan & moln', 'hjärt'), true);
  assert.equal(L.traffar('Top Gift', ''), true);
});

test('laddningen: media.js laddar lagerlistan i svansen, aldrig i overlay-läget', () => {
  const m = las('media.js');
  const rad = m.split('\n').find(r => r.includes("lagerlista.js?v="));
  assert.ok(rad, 'media.js laddar inte lagerlista.js');
  assert.match(rad, /^Promise\.resolve\(\)\.then\(\(\)=>\{if\(new URLSearchParams\(location\.search\)\.has\('overlay'\)\)return;/,
    'lagerlistan måste hoppa över overlay-läget innan något laddas');
  assert.match(rad, /lagerlista\.css\?v=/);
  // Själva filen avbryter också i overlay-läget, ifall någon laddar den direkt.
  assert.match(las('lagerlista.js'), /if \(new URLSearchParams\(location\.search\)\.has\('overlay'\)\) return;/);
});

test('"Visa alla" och ▲/▼ på raden är borta', () => {
  assert.doesNotMatch(las('media.js'), /showAllLiveLayers|>Visa alla</);
  assert.doesNotMatch(las('lagerlista.js'), /showAllLiveLayers|hidden\s*=\s*false\)/);
  const o = las('widget-ordning.js');
  assert.doesNotMatch(o, /layer-fram|layer-bak|ordningsKnappar/);
  assert.match(o, /Object\.freeze\(\{ ordna, placera, stapelAv, flytta, slapp, draOchSlapp \}\)/);
  assert.match(las('widget-las.js'), /Object\.freeze\(\{ arLast, stoppaDrag, vaxla \}\)/);
});

test('Ångra går genom vyra-historik: ingen egen kopia av den borttagna widgeten', () => {
  const k = las('lagerlista.js');
  const i = k.indexOf('async function angraBort()');
  const h = k.slice(i, i + 500);
  assert.match(h, /await h\.angra\(\)/, 'Ångra ska anropa VyraHistorik.angra()');
  assert.doesNotMatch(h, /state\.widgets\.(splice|push|unshift)|state\.widgets\s*=/, 'Ångra får inte lägga tillbaka en egen kopia');
  assert.match(las('vyra-historik.js'), /version: function \(\) \{ return andringar; \}/);
});
