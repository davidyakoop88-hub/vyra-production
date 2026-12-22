'use strict';
// HEMS DEMOR VILAR NÄR FÖNSTRET ÄR DOLT (studio-natt.js, 2026-12-21).
//
// Mätningen i VYRA Desktop: 2 650 gåvor flyttade inte webbläsardelens minne (183–187 MB på
// Inställningar), men Hems två demor (telefonen och ramen i Nytt) drog det till 300–350 MB utan en
// enda gåva. Under en sändning står appen ofta kvar på Hem bakom OBS. Därför stängs bägge ramarna
// när fönstret varit dolt en stund och laddas igen när det syns.
//
// Provet döljer sidan på riktigt för studions kod (document.hidden + visibilitychange), med kort
// väntetid (VyraNatt.vilaMs), och kräver tre saker: ramarna är tomma medan sidan är dold, ett kort
// alt-tab laddar inget om, och efteråt fungerar telefonen igen — LIVE-raden och chatten är tillbaka.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');

let browser, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webblasaren kunde inte starta'); });
test.after(async () => { if (browser) await browser.close(); });

const telefonenLever = page => page.waitForFunction(() => {
  const topp = document.querySelector('#view [data-hem-topp]'), chatt = document.querySelector('#view [data-hem-chatt]');
  return !!topp && !topp.hidden && !!chatt && chatt.children.length >= 3;
}, null, { timeout: 45000 });
const dolj = (page, dold) => page.evaluate(d => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => d });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => d ? 'hidden' : 'visible' });
  document.dispatchEvent(new Event('visibilitychange'));
}, dold);
const ramar = page => page.evaluate(() => ['[data-hem-ram]', '[data-hem-nytt-ram]'].map(sel => {
  const f = document.querySelector('#view ' + sel);
  return f ? { laddad: !!f.dataset.laddad, href: f.contentWindow ? String(f.contentWindow.location.href) : '' } : null;
}));

test('Hems demor stängs när fönstret varit dolt och kommer tillbaka när det syns', { skip, timeout: 150000 }, async () => {
  const rigg = await servera();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  let laddningar = 0;
  page.on('request', r => { if (r.resourceType() === 'document' && /[?&]demo=1/.test(r.url())) laddningar++; });
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  try {
    await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 90000 });
    await telefonenLever(page);
    await page.evaluate(() => document.querySelector('#view .hem-nytt').scrollIntoView({ block: 'center' }));
    await page.waitForFunction(() => !!document.querySelector('#view [data-hem-nytt-ram][data-laddad]'), null, { timeout: 30000 });
    await page.waitForTimeout(3000);
    const fore = laddningar;
    assert.equal(fore, 2, `kontrollmätning: telefonen och Nytt ska ha laddats en gång var, fick ${fore}`);
    await page.evaluate(() => { window.VyraNatt.vilaMs = 600; });

    // Ett kort alt-tab: dolt kortare än väntetiden laddar ingenting om.
    await dolj(page, true); await page.waitForTimeout(200); await dolj(page, false);
    await page.waitForTimeout(1200);
    assert.equal(laddningar, fore, 'ett kort alt-tab laddade om demorna');
    assert.deepEqual((await ramar(page)).map(r => r.laddad), [true, true]);

    // Dolt längre än väntetiden: bägge ramarna töms, och LIVE-raden döljs.
    await dolj(page, true);
    await page.waitForTimeout(1500);
    const vilande = await ramar(page);
    assert.deepEqual(vilande.map(r => r.laddad), [false, false], JSON.stringify(vilande));
    assert.ok(vilande.every(r => r.href === 'about:blank'), 'en demo fortsatte gå i en dold ram: ' + JSON.stringify(vilande));
    assert.equal(await page.evaluate(() => document.querySelector('#view [data-hem-topp]').hidden), true, 'telefonen sa LIVE med tom skärm');
    // En omritning medan fönstret är dolt väcker inte demorna.
    await page.evaluate(() => render());
    await page.waitForTimeout(800);
    assert.equal(laddningar, fore, 'render() i dolt fönster laddade en demo');

    // Synligt igen: en ny laddning var, och telefonen fungerar.
    await dolj(page, false);
    await page.waitForFunction(() => {
      const topp = document.querySelector('#view [data-hem-topp]');
      return !!topp && !topp.hidden && !!document.querySelector('#view [data-hem-nytt-ram][data-laddad]');
    }, null, { timeout: 45000 });
    await page.waitForTimeout(1000);
    assert.equal(laddningar, fore + 2, `efter att fönstret syns igen: ${laddningar - fore} nya laddningar — ska vara 2`);

    // En stängd demo får inte bli kvar i minnet. vyra-sprak-sandning.js satte en lyssnare på
    // FÖRÄLDERNS fönster som höll varje gammal demosida vid liv: +2–3 dokument och ~8 MB per varv
    // (uppmätt 2026-12-21). Efter tre varv till ska antalet levande dokument vara detsamma.
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
    const dokument = async () => {
      for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(300); }
      return (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'Documents').value;
    };
    const dokFore = await dokument();
    for (let varv = 0; varv < 3; varv++) {
      await dolj(page, true); await page.waitForTimeout(1500);
      await dolj(page, false);
      await page.waitForFunction(() => !!document.querySelector('#view [data-hem-ram][data-laddad]') && !!document.querySelector('#view [data-hem-nytt-ram][data-laddad]'), null, { timeout: 30000 });
      await page.waitForTimeout(2500);
    }
    const dokEfter = await dokument();
    assert.ok(dokEfter <= dokFore, `stängda demor blev kvar i minnet: ${dokFore} dokument före, ${dokEfter} efter tre varv`);
    assert.deepEqual(fel, []);
  } finally { await ctx.close(); await rigg.stang(); }
});
