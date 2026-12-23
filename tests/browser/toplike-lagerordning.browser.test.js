'use strict';
// NEONRAMEN FÖRSVANN IBLAND UR KATALOGENS FÖRHANDSBILD (CI sedan 2026-12-11, löst 2026-12-23).
// vyra-bildrad.js (rang 4) laddas asynkront. Hann den köra före toplike-ljusring.js (rang 3.5) låg dess load-lyssnare
// också före: vid nästa sena skript lade den sig ytterst direkt efter rang 3, och rang 3.5 släpptes aldrig in igen.
// Då ritade ranking-sixpack.js Voltage utanpå neonramen. Provet tvingar fram den ordningen i nätet.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
let rigg, browser;
test.before(async () => { if (skip) return; rigg = await servera(); browser = await startaWebblasare(); });
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); });

test('neonramen ritas även när bildraden laddas före den och ett skript kommer sent', { skip, timeout: 90000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await context.newPage();
  try {
    let slappNeon, slappSent, bildradKlar;
    const neon = new Promise(k => { slappNeon = k; }), sent = new Promise(k => { slappSent = k; }), bildrad = new Promise(k => { bildradKlar = k; });
    await page.exposeFunction('__bildradKlar', () => bildradKlar());
    await page.addInitScript(() => document.addEventListener('load', e => { if (/vyra-bildrad\.js/.test(e.target.src || '')) window.__bildradKlar(); }, true));
    await page.route(/\/toplike-ljusring\.js/, async r => { await neon; await r.continue(); });
    await page.route(/\/gift-campaign-aura\.js/, async r => { await sent; await r.continue(); });
    const laddad = page.goto(rigg.bas + '/studio.html', { waitUntil: 'load', timeout: 60000 });
    laddad.catch(() => {});
    await bildrad; slappNeon();
    // Först när lagren har lagt sig (rang 4 ytterst) kommer det sena skriptet.
    await page.waitForFunction(() => typeof wh === 'function' && wh.__vyraYtter === 4 && window.VyraTopLikeLjusring, null, { timeout: 30000 });
    const rita = () => page.evaluate(() => { const h = wh({ id: 'prov', type: 'templateTopLike', skin: 'ljusring', tlnForm: 'rund', tlnRam: 'bla', x: 0, y: 0, width: 300, widgetScale: 1 }); return { ring: /tl-ram-ring/.test(h), voltage: /rk6-voltage/.test(h) }; });
    assert.deepEqual(await rita(), { ring: true, voltage: false }, 'neonramen saknas redan före det sena skriptet');
    slappSent();
    await laddad;
    await page.waitForFunction(() => [...document.scripts].some(s => /gift-campaign-aura/.test(s.src)) && wh.__vyraYtter === 4, null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    assert.deepEqual(await rita(), { ring: true, voltage: false }, 'Voltage ritades utanpå neonramen');
  } finally { await context.close(); }
});
