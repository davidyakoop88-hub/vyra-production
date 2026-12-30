'use strict';
// GULD · SILVER · BRONS OCH PRISMA (STÅENDE) ÄR BORTTAGNA (David 2026-12-30). Den första belastade datorn mer än dubbelt
// så mycket som de andra. En kund som redan har dem får Spänning på samma plats, och det sparade fältet står orört.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);
const BORT = ['metall', 'prism-vertical'];
const h = createDom({ state: { widgets: [], projectName: 'borttagna' } });
for (const f of ['overlay-sanitize.js', 'toplike-design.js', 'topcoins-v2.js', 'toppoints-v2.js', 'toplike-studio.js', 'approved-rankings.js', 'ranking-sixpack.js']) h.load(f);
const FAMILJER = id => [
  { id: 'b-tl', type: 'templateTopLike', skin: id }, { id: 'b-tc', type: 'templateTopCoins', topCoinsDesign: id, skin: id },
  { id: 'b-tp', type: 'templateTopPoints', topPointsDesign: id, skin: id, likeTheme: id }
].map(w => ({ x: 12, y: 34, width: 250, likeCount: 5, ...w }));
const rita = w => { const el = h.document.createElement('div'); el.innerHTML = h.window.wh(w); return el.querySelector('[data-id]'); };

test('en sparad widget med en borttagen design ritas exakt som Spänning, på samma plats', () => {
  for (const id of BORT) FAMILJER(id).forEach((w, i) => {
    const fore = JSON.stringify(w), el = rita(w), ny = rita(FAMILJER('voltage')[i]);
    assert.ok(el.classList.contains('rk6-voltage'), `${w.type} ${id}: ${el.className}`);
    assert.equal(el.innerHTML, ny.innerHTML, `${w.type} ${id}: innehållet skiljer sig från Spänning`);
    assert.deepEqual([el.style.left, el.style.top], [ny.style.left, ny.style.top]);
    assert.equal(JSON.stringify(w), fore, 'kundens sparade widget ska stå orörd');
  });
});
test('panelen, upplägget och koden följer med', () => {
  const panel = fs.readFileSync('vyra-ranking-panel.js', 'utf8'), kod = fs.readFileSync('ranking-sixpack.js', 'utf8');
  const karta = s => /const BYTT = (?:Object\.freeze\()?(\{[^}]*\})/.exec(s)[1];
  assert.equal(karta(panel), karta(kod), 'panelen och ritningen måste byta likadant');
  const stilar = JSON.stringify(require('../vyra-upplagg.js').STILAR);
  assert.ok(stilar.includes('catalog:toplike:'));
  assert.doesNotMatch(stilar, /toplike:(metall|prism-vertical)|socialgoal/);
  assert.doesNotMatch(fs.readFileSync('ranking-sixpack.css', 'utf8'), /rk6-metall/);
});
