'use strict';
// RADEN "VYRA-appen behöver uppdateras" (David 2026-12-25). Bara skrivbordsappar före 1.2.14 ska se den:
// de senare uppdaterar sig själva. Aldrig i webbläsaren, under en sändning eller i overlayn.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
const UA = v => `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ${v ? 'vyra-desktop/' + v + ' ' : ''}Chrome/150.0.0.0 ${v ? 'Electron/43.8.3 ' : ''}Safari/537.36`;

async function oppna(browser, rigg, version, fraga = '?desktop=1') {
  const ctx = await browser.newContext({ userAgent: UA(version), viewport: { width: 1360, height: 860 } }), page = await ctx.newPage();
  await page.route('**/api/status', r => r.fulfill({ json: { ok: true, connection: { connected: false, username: 'konto', mode: 'live', state: 'idle' } } }));
  await page.goto(`${rigg.bas}/studio.html${fraga}`, { waitUntil: 'load', timeout: 60000 });
  if (!fraga.includes('overlay')) await page.waitForFunction(() => window.VyraNatt && window.VyraPremiumHome && document.querySelector('#view .hem-topp'), null, { timeout: 30000 });
  return page;
}

test('raden syns för en gammal app, på Översikt, och vilar efter Senare', { skip, timeout: 120000 }, async () => {
  const browser = await startaWebblasare(), rigg = await servera();
  try {
    const page = await oppna(browser, rigg, '1.2.11'), rad = page.locator('.gammal-app');
    await rad.waitFor({ state: 'visible', timeout: 10000 });
    const lage = await page.evaluate(() => { const r = document.querySelector('.gammal-app').getBoundingClientRect(), h = document.querySelector('main > header').getBoundingClientRect(), k = document.querySelector('#view .hem-topp').getBoundingClientRect(); return { under: r.top - h.bottom, vanster: r.left - k.left, hoger: r.right - k.right, over: k.top - r.bottom, hojd: r.height } });
    assert.ok(lage.under >= 8 && lage.over >= 0, 'raden ligger fritt mellan sidhuvudet och sidan: ' + JSON.stringify(lage));
    assert.ok(Math.abs(lage.vanster) < 2 && Math.abs(lage.hoger) < 2, 'i linje med sidan: ' + JSON.stringify(lage));
    assert.equal(await page.locator('.gammal-app-butik').getAttribute('href'), 'https://apps.microsoft.com/detail/9PPKZN2SCJM2');

    await page.evaluate(() => VyraLang.set('en'));
    await page.waitForFunction(() => /needs an update.*Close VYRA.*Later.*Open Microsoft Store/s.test(document.querySelector('.gammal-app').innerText), null, { timeout: 5000 });
    await page.evaluate(() => VyraLang.set('sv'));

    await page.evaluate(() => showExtra('chatbot'));
    await rad.waitFor({ state: 'hidden', timeout: 5000 });
    await page.evaluate(() => { state.view = 'dashboard'; render(); });
    if (await page.locator('#view .hem-topp').count()) await rad.waitFor({ state: 'visible', timeout: 5000 });

    // Under en sändning försvinner den, och kommer tillbaka efteråt.
    await page.evaluate(() => { window.__t = VyraLive.tillstand; VyraLive.tillstand = () => ({ live: 'aktiv' }); VyraGammalApp.visa(); });
    assert.equal(await rad.count(), 0);
    await page.evaluate(() => { VyraLive.tillstand = window.__t; VyraGammalApp.visa(); });
    assert.equal(await rad.count(), 1);

    await page.evaluate(() => document.querySelector('.gammal-app-senare').click());
    assert.equal(await rad.count(), 0);
    await page.evaluate(() => VyraGammalApp.visa());
    assert.equal(await rad.count(), 0, 'vilar resten av dagen');
    await page.evaluate(() => { localStorage.setItem('vyra-gammal-app-senare', String(Date.now() - 21 * 3600000)); VyraGammalApp.visa(); });
    assert.equal(await rad.count(), 1, 'tillbaka nästa dag');
  } finally { await browser.close(); await rigg.stang(); }
});

test('ingen rad i webbläsaren, i en app som uppdaterar sig själv eller i overlayn', { skip, timeout: 120000 }, async () => {
  const browser = await startaWebblasare(), rigg = await servera();
  try {
    await Promise.all([['', ''], ['1.2.14'], ['1.3.0'], ['1.2.11', '?overlay=1']].map(async ([v, fraga]) => {
      const page = await oppna(browser, rigg, v, fraga);
      await page.waitForTimeout(1500);
      assert.equal(await page.locator('.gammal-app').count(), 0, `version "${v}" ${fraga || ''}`);
    }));
  } finally { await browser.close(); await rigg.stang(); }
});
