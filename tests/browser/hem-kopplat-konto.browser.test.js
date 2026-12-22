'use strict';
// HEM VISAR DET TIKTOK-KONTO SOM ÄR KOPPLAT (David 2026-12-22): efter en ny verifiering stod det nya kontot
// i toppraden och det gamla, sparat i layouten, på kortet under hälsningen.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();

test('kortet TikTok på Hem följer kopplingen, även när den byts, inte namnet i layouten', { skip, timeout: 120000 }, async () => {
  const browser = await startaWebblasare(), rigg = await servera();
  try {
    const page = await browser.newPage(); let kopplat = 'nyttkonto';
    await page.route('**/api/status', r => r.fulfill({ json: { ok: true, connection: { connected: false, username: kopplat, mode: 'live', state: 'idle', viaMoln: true } } }));
    await page.goto(`${rigg.bas}/studio.html?desktop=1`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.VyraPremiumHome && window.VyraLive && document.querySelector('#view .hem-nytt'), null, { timeout: 30000 });
    await page.evaluate(() => { state.tiktok = 'gammaltkonto'; render(); });
    const visar = namn => page.waitForFunction(n =>
      document.querySelector("#view [data-hem-tiktok] em")?.textContent === "@" + n, namn, { timeout: 15000 });
    await visar('nyttkonto');
    kopplat = 'tredjekontot';
    await page.evaluate(() => VyraLive.status());
    await visar('tredjekontot');
    kopplat = '';
    await page.evaluate(() => VyraLive.status());
    await visar('gammaltkonto');
    assert.equal(await page.locator("#view [data-hem-tiktok]").count(), 1);
  } finally { await browser.close(); await rigg.stang(); }
});
