'use strict';
// HJÄLP FÖR DEN SOM ÄR NY (David 2026-12-27): "Vad vill du göra?" på Översikt, en mening under varje
// widget i galleriet och stegen för TikTok LIVE Studio i Guide. Provet klickar som en användare.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');

let browser, rigg;
const skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); rigg = await servera({ backend: true }); });
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); });

async function studio(sprak = 'sv', viewport = { width: 1440, height: 900 }) {
  const page = await (await browser.newContext({ viewport })).newPage();
  await page.addInitScript(s => localStorage.setItem('vyra-sprak', s), sprak);
  await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction(() => window.VyraMeny?.oppnaWidget && document.querySelector('.hem-hjalp'), null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  return page;
}
const stang = page => page.context().close();
const scen = page => page.evaluate(() => { const v = window.VyraKatalogScen.vald(); return { familj: window.VyraKatalogScen.familjenamn(v.familj), kort: v.kort }; });

test('varje val i hjälprutan öppnar rätt sida', { skip, timeout: 90000 }, async () => {
  const page = await studio();
  const hem = async i => {
    await page.evaluate(() => document.querySelector('aside [data-view="home"]').click());
    await page.waitForSelector('.hem-hjalp');
    await page.locator('.hem-hjalp-val button').nth(i).click();
  };
  assert.equal(await page.locator('.hem-hjalp-val button').count(), 6);
  // En sparad flik får inte gömma designen man bad om.
  await page.evaluate(() => { document.querySelector('aside [data-view="overlay"]').click(); });
  await page.waitForSelector('[data-kat-flik="alerts"]');
  await page.click('[data-kat-flik="alerts"]');
  for (const [i, familj, kort] of [[0, 'Topplista', 'catalog:ranking:templateTopCoins:voltage'], [2, 'Följar-, hjärt- och diamantmål', 'catalog:socialgoal:followers:crown-orbit:circle']]) {
    await hem(i);
    await page.waitForFunction(k => window.VyraKatalogScen.vald().kort === k, kort, { timeout: 8000 });
    assert.deepEqual(await scen(page), { familj, kort });
  }
  for (const [i, extra] of [[1, 'soundAlerts'], [3, 'ttsChat'], [4, 'chatbot'], [5, 'guide']]) {
    await hem(i);
    await page.waitForFunction(e => document.querySelector(`aside [data-extra="${e}"]`).classList.contains('active'), extra, { timeout: 8000 });
  }
  await page.waitForFunction(() => { const r = document.querySelector('#guideLiveStudio')?.getBoundingClientRect(); return r && r.top >= 0 && r.bottom <= innerHeight; }, null, { timeout: 5000 });
  await stang(page);
});

test('sökrutan Hitta öppnar widgeten man valde', { skip, timeout: 90000 }, async () => {
  const page = await studio();
  for (const [fraga, familj] of [['Like Fountain', 'Hjärtfontän'], ['Gift Campaign', 'Gåvokampanj'], ['Battle MVP', 'Matchens MVP'], ['Fan Level 50', 'Fannivå 50'], ['Top Like', 'Topplista']]) {
    await page.evaluate(() => document.querySelector('aside [data-view="home"]').click());
    await page.evaluate(f => window.VyraMeny.oppnaHitta(f), fraga);
    await page.keyboard.press('Enter');
    await page.waitForFunction(f => { const v = window.VyraKatalogScen.vald().familj; return !!document.querySelector('.kat-scen') && v && window.VyraKatalogScen.familjenamn(v) === f; }, familj, { timeout: 8000 });
  }
  await stang(page);
});

test('varje widget har en förklaring, och den syns på alla språk', { skip, timeout: 240000 }, async () => {
  const svenska = await studio();
  await svenska.evaluate(() => document.querySelector('aside [data-view="overlay"]').click());
  await svenska.waitForSelector('.kat-scen-namn p');
  await svenska.waitForTimeout(3000);
  const { antal, utan, meningar } = await svenska.evaluate(() => {
    const kort = [...document.querySelectorAll('.widget-catalog button[data-catalog-key]')].filter(k => !k.closest('.owg-thumb') && !k.hidden).map(k => k.dataset.catalogKey);
    const F = window.VyraKatalogScen.forklaring;
    return { antal: kort.length, utan: kort.filter(k => !F(k)), meningar: [...new Set(kort.map(F))].filter(Boolean) };
  });
  assert.ok(antal > 150, `bara ${antal} kort hittades`);
  assert.deepEqual(utan, [], 'kort utan förklaring');
  await stang(svenska);
  for (const sprak of ['en', 'es', 'pt', 'de', 'tr', 'no', 'fi', 'el']) {
    const page = await studio(sprak);
    await page.waitForTimeout(800);
    const kvar = await page.evaluate(m => m.filter(s => window.VyraLang.t(s) === s), meningar);
    assert.deepEqual(kvar, [], `oöversatt på ${sprak}`);
    const ruta = await page.locator('.hem-hjalp').innerText();
    // ä, ö och å finns även i tyska, turkiska, norska och finska: där söks svenska ord
    assert.doesNotMatch(ruta, ['en', 'es', 'pt'].includes(sprak) ? /[åäö]|Välj|Visa vem/ : /Välj|Visa vem|Vad vill|Spela ett|någon|tittar/, `svenska i rutan på ${sprak}`);
    await page.evaluate(() => window.VyraMeny.oppnaWidget('catalog:vyrapaket:kulrace'));
    await page.waitForFunction(() => window.VyraKatalogScen.vald().kort === 'catalog:vyrapaket:kulrace', null, { timeout: 8000 });
    await page.waitForTimeout(300);
    const syns = (await page.locator('.kat-scen-namn p').innerText()).trim();
    assert.equal(syns, await page.evaluate(() => window.VyraLang.t(window.VyraKatalogScen.forklaring('catalog:vyrapaket:kulrace'))));
    await stang(page);
  }
});

test('rutan och förklaringen får plats på en telefon', { skip, timeout: 60000 }, async () => {
  const page = await studio('es', { width: 390, height: 844 });
  const bred = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1); }).length, sel);
  assert.equal(await bred('.hem-hjalp, .hem-hjalp-val button'), 0);
  await page.evaluate(() => window.VyraMeny.oppnaWidget('catalog:battlemvp:inferno'));
  await page.waitForFunction(() => document.querySelector('.kat-scen-namn p')?.textContent, null, { timeout: 8000 });
  assert.equal(await bred('.kat-scen-namn, .kat-scen-namn p'), 0);
  await stang(page);
});
