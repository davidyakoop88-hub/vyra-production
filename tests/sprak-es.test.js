'use strict';
// SPANSKAN (vyra-sprak-es.js, vyra-sprak-widget-es.js, 2026-12-26). Tre saker som annars glider isär i tysthet:
//   1. varje text som finns på engelska finns på spanska (annars visas engelska mitt i en spansk sida)
//   2. platshållare och taggar är desamma, så att inget {namn} eller <b> tappas
//   3. väljaren visar de släppta språken, och engelskan står där tills ordlistan hämtats
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { JSDOM } = require('jsdom');
const las = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const w = {}; w.window = w;
for (const f of ['vyra-sprak-en.js', 'vyra-sprak-studio-en.js', 'vyra-sprak-panel-en.js', 'vyra-sprak-widget-en.js', 'vyra-sprak-es.js', 'vyra-sprak-widget-es.js']) vm.runInNewContext(las(f), w);
const par = [['studion', w.VyraSprakEn, w.VyraSprakEs], ['sändningen', w.VyraSprakWidgetEn, w.VyraSprakWidgetEs]];

for (const [namn, en, es] of par) {
  test(`${namn}: varje engelsk text finns på spanska`, () => {
    const saknas = Object.keys(en.text).filter(k => !es.text[k]);
    assert.deepEqual(saknas, [], 'saknas i den spanska ordlistan');
  });
  test(`${namn}: platshållare och taggar är desamma`, () => {
    const tecken = s => (s.match(/\{[^}]*\}|<\/?(?:b|strong|em|a|br|span|code|kbd)\b[^>]*>/g) || []).sort().join(' ');
    const fel = Object.keys(en.text).filter(k => es.text[k] && tecken(es.text[k]) !== tecken(en.text[k]));
    assert.deepEqual(fel, []);
  });
}

function sida(url) {
  const dom = new JSDOM('<!doctype html><html lang="sv"><body><div data-sprakval></div><p id="a">Inställningar</p><p id="b">3 Actions kopplade</p></body></html>', { url, runScripts: 'outside-only' });
  for (const f of ['vyra-sprak-en.js', 'vyra-sprak-studio-en.js', 'vyra-sprak.js']) dom.window.eval(las(f));
  return new Promise(ok => setTimeout(() => ok(dom.window), 20));
}
test('väljaren visar de tre släppta språken', async () => {
  const f = await sida('https://vyra.test/');
  assert.deepEqual([...f.document.querySelectorAll('[data-sprakval] button')].map(b => b.dataset.sprak), ['sv', 'en', 'es']);
});
test('engelska tills ordlistan kommit, sedan spanska, och svenskan går att få tillbaka', async () => {
  const f = await sida('https://vyra.test/?lang=es'), txt = id => f.document.getElementById(id).textContent;
  assert.equal(txt('a'), 'Settings');
  const js = f.document.querySelector('script[src^="vyra-sprak-es.js"]');
  assert.ok(js, 'ordlistan hämtas när språket är valt');
  f.eval(las('vyra-sprak-es.js')); js.onload();
  assert.equal(txt('a'), 'Ajustes'); assert.equal(txt('b'), '3 acciones conectadas'); assert.equal(f.document.documentElement.lang, 'es');
  f.VyraLang.set('sv');
  assert.equal(txt('a'), 'Inställningar'); assert.equal(txt('b'), '3 Actions kopplade');
});
