'use strict';
// WIDGETLISTANS GRUPPER ÄR DESAMMA PÅ ALLA SPRÅK (2026-12-28). Grupperna väljs med svenska mönster, men lästes ur
// den översatta rubriken: på spanska och portugisiska låg nästan allt under Övrigt, och "Flest mynt" flyttades inte
// till Toppgåva. Svenskan är facit; varje språk ska ha samma antal grupper, familjer och designer i samma ordning.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();

const las = async (browser, bas, kod) => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 860 } });
  try {
    await context.addInitScript(l => localStorage.setItem('vyra-sprak', l), kod);
    const page = await context.newPage();
    await page.goto(bas + '/studio.html');
    await page.waitForFunction(k => window.VyraLang?.current() === k && typeof go === 'function' && window.VyraKatalogScen, kod, { timeout: 30000 });
    if (!['sv', 'en'].includes(kod)) await page.waitForFunction(k => window['VyraSprak' + k[0].toUpperCase() + k[1]], kod, { timeout: 30000 });
    await page.evaluate(() => go('overlay'));
    await page.waitForFunction(() => document.querySelectorAll('[data-kat-familj]').length > 30, null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    return page.evaluate(() => [...document.querySelectorAll('.widget-catalog > [data-kat-grupp]')]
      .filter(s => s.querySelector('[data-catalog-key]') && !s.classList.contains('kat-tom'))
      .sort((a, b) => a.style.order - b.style.order)
      .map(s => s.dataset.katGrupp + ':' + [...s.querySelectorAll('[data-catalog-key]')].map(k => k.dataset.catalogKey).sort().join(',')).sort());
  } finally { await context.close(); }
};

test('samma widgetar i samma grupp på alla språk', { skip, timeout: 240000 }, async () => {
  const browser = await startaWebblasare();
  const server = await servera({ backend: true });
  try {
    const facit = await las(browser, server.bas, 'sv');
    assert.ok(facit.length > 30, 'svenskan har grupperna');
    for (const kod of ['en', 'es', 'pt', 'de', 'tr', 'no', 'fi', 'el']) assert.deepEqual(await las(browser, server.bas, kod), facit, kod);
  } finally { await browser.close(); await (server.stang || server.close || (() => {}))(); }
});
