'use strict';
// SPARADE LAYOUTER FÅR DE SVENSKA STANDARDTEXTERNA (svenska-standardtexter.js, David 2026-12-04).
//
// En layout sparad före #883 laddas i studion och i ?overlay=1, och det som RITAS på duken läses:
// gamla standardtexter (TOP LIKES, GIFT CAMPAIGN, PUSH THE EVENT) ska stå på svenska, en text
// streamern skrivit själv ska stå kvar, och spellayoutens del ska få både svenskt tema och suffix.
// De sparade widgetarna är widget-defaults.snapshot.json — vad katalogen faktiskt skapade förr.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path');
const { servera } = require('../rigg/servera.js');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const SNAP = require(path.join(__dirname, '..', 'fixtures', 'widget-defaults.snapshot.json'));

let browser, rigg;
const skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  rigg = await servera();
});
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); });

const SPARADE = [
  Object.assign({}, SNAP['catalog:toplike:clean'], { id: 'sv-toplike' }),
  Object.assign({}, SNAP['catalog:giftcampaign:neon:portrait'], { id: 'sv-kampanj' }),
  Object.assign({}, SNAP['catalog:fanlevel:gold'], { id: 'sv-fan' }),
  Object.assign({}, SNAP['catalog:toplike:clean'], { id: 'sv-egen', title: 'Top Likes ikväll', templateTitle: 'TOP LIKES!' }),
  // Spellayoutens Top Gifter-del exakt som fabriken skapade den före #883 (64d07d72^).
  { id: 'sv-spel', type: 'templateTopGift', x: 300, y: 34, width: 122, layer: 6, title: 'Cyber Cherry · Top Gifter',
    templateTitle: 'TOP GIFTER', theme: 'royal', dataName: '@StreamQueen', dataValue: '44 999', spelTema: 'cyber-cherry',
    spelDel: 'gifter', createdFrom: 'catalog:spellayout:cyber-cherry:gifter' },
];

async function ladda(lage) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto(`${rigg.bas}/studio.html?${lage}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => typeof window.VyraWidgets?.create === 'function', null, { timeout: 60000, polling: 100 });
  const sparat = JSON.stringify({ widgets: SPARADE });
  await page.evaluate(s => localStorage.setItem('vyra-state', s), sparat);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.render === 'function' && !!window.VyraSpellayout, null, { timeout: 60000, polling: 100 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.VyraSessionState?.projectLocalSession?.());
  await page.waitForTimeout(300);
  await page.evaluate(() => { if (typeof render === 'function') render(); });
  await page.waitForTimeout(1500);
  return { page, sparat };
}

const las = page => page.evaluate(() => {
  const text = id => { const e = document.querySelector('.canvas > [data-id="' + id + '"]'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; };
  const w = id => state.widgets.find(x => x.id === id) || {};
  return {
    toplike: text('sv-toplike'), kampanj: text('sv-kampanj'), egen: text('sv-egen'),
    falt: ['sv-toplike', 'sv-kampanj', 'sv-fan', 'sv-egen', 'sv-spel'].map(id => {
      const x = w(id); return [id, x.title, x.templateTitle || x.fanHeadline || null, x.campaignSubtitle || x.fanLevelLabel || null, x.svDop];
    }),
  };
});

function kontrollera(r, lage) {
  assert.match(r.toplike || '', /^FLEST HJÄRTAN\b/, `${lage}: Top Like ritar "${r.toplike}"`);
  assert.doesNotMatch(r.toplike, /TOP LIKES/, lage);
  assert.match(r.kampanj || '', /GÅVOKAMPANJ/, `${lage}: kampanjen ritar "${r.kampanj}"`);
  assert.match(r.kampanj, /HJÄLP OSS I MÅL/, lage);
  assert.doesNotMatch(r.kampanj, /GIFT CAMPAIGN|PUSH THE EVENT/, lage);
  assert.match(r.egen || '', /^TOP LIKES!/, `${lage}: egen rubrik ändrades till "${r.egen}"`);
  assert.deepEqual(r.falt, [
    ['sv-toplike', 'Flest hjärtan', 'FLEST HJÄRTAN', null, 1],
    ['sv-kampanj', 'Gåvokampanj', 'GÅVOKAMPANJ', 'HJÄLP OSS I MÅL', 1],
    ['sv-fan', 'Ny fannivå', 'NY NIVÅ', 'FANNIVÅ', 1],
    // Egen text: inget byttes, alltså ingen flagga — en ritning utan byte ändrar inte widgeten.
    ['sv-egen', 'Top Likes ikväll', 'TOP LIKES!', null, undefined],
    ['sv-spel', 'Cyberkörsbär · Toppgivare', 'TOPPGIVARE', null, 1],
  ], lage);
}

test('overlay: en sparad layout ritas med de svenska standardtexterna, egen text står kvar', { skip, timeout: 240000 }, async () => {
  const { page, sparat } = await ladda('overlay=1');
  try {
    kontrollera(await las(page), 'overlay');
    // Montering sparar inte: det sparade är orört tills användaren själv sparar.
    assert.equal(await page.evaluate(() => localStorage.getItem('vyra-state')), sparat, 'omdöpningen sparades vid laddning');
  } finally { await page.close(); }
});

test('studio: samma layout på duken, och en gång — den som döper tillbaka får behålla sin text', { skip, timeout: 240000 }, async () => {
  const { page } = await ladda('open=layout');
  try {
    kontrollera(await las(page), 'studio');
    await page.evaluate(() => { const w = state.widgets.find(x => x.id === 'sv-toplike'); w.templateTitle = 'TOP LIKES'; render(); render(); });
    await page.waitForTimeout(600);
    const r = await las(page);
    assert.match(r.toplike || '', /^TOP LIKES\b/, `tillbakadöpt rubrik ändrades igen: "${r.toplike}"`);
  } finally { await page.close(); }
});
