'use strict';
// KUNDNUMRET PÅ SUPPORTSIDAN: syns för den som har ett, går att kopiera, och raden saknas annars.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();

test('supportsidan visar kundnumret och Kopiera lägger det i urklipp', { skip, timeout: 120000 }, async () => {
  const browser = await startaWebblasare(), rigg = await servera();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => typeof window.render === 'function' && !!document.querySelector('aside [data-extra="support"]')?.onclick, null, { timeout: 30000 });
    const oppna = nr => page.evaluate(n => {
      window.VyraAuth = Object.assign(Object.create(window.VyraAuth || {}), { currentUser: () => ({ id: 'a', kundnummer: n }), api: async () => ({ tickets: [] }) });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__kopierat = t; } } });
      document.querySelector('aside [data-extra="support"]').click();
    }, nr);
    await oppna('VY-482915');
    await page.waitForSelector('.support-kundnummer');
    assert.match(await page.locator('.support-kundnummer').innerText(), /VY-482915/);
    if (process.env.BILD) await page.screenshot({ path: process.env.BILD });
    await page.click('[data-kundnummer]');
    assert.equal(await page.evaluate(() => window.__kopierat), 'VY-482915');
    await oppna(null);
    await page.waitForSelector('.support-form');
    assert.equal(await page.locator('.support-kundnummer').count(), 0);
  } finally { await browser.close(); await rigg.stang(); }
});
