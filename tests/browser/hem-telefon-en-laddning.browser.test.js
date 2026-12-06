'use strict';
// HEM-TELEFONEN LADDAS EN GÅNG PER BESÖK (studio-natt.js, 2026-12-03).
//
// Hem bäddar in demon (studio.html?overlay=1&demo=1) i en telefon. Studions render() bygger om hela
// #view, och när studion startar körs den 20–30 gånger på ett par sekunder. Före rättningen fick
// iframen ny src varje gång: uppmätt 20–30 laddningar av demon under de första tio sekunderna, och i
// CI hämtades battle-widgetens video (pink-princess/x2.webm, ~4 MB) fem gånger — fem öppna hämtningar
// fyllde webbläsarens sex anslutningar (se tests/rigg-intervall.test.js).
//
// Provet räknar två saker från riggens sida: dokumentladdningar av demon (Playwright ser varje
// navigering i ramen) och videohämtningar som når servern. Det kräver också att telefonen faktiskt
// fungerar — demon svarar LIVE och chatten får sina tre rader — så att "en laddning" inte kan
// uppfyllas av en telefon som aldrig laddar. Sist: lämnar man Hem försvinner demon, och kommer man
// tillbaka laddas den igen, exakt en gång till.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');

const VIDEO = '/assets/videos/battle/pink-princess/x2.webm';
let browser, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webblasaren kunde inte starta'); });
test.after(async () => { if (browser) await browser.close(); });

const telefonenLever = page => page.waitForFunction(() => {
  const topp = document.querySelector('#view [data-hem-topp]'), chatt = document.querySelector('#view [data-hem-chatt]');
  return !!topp && !topp.hidden && !!chatt && chatt.children.length >= 3;
}, null, { timeout: 45000 });

test('Hem laddar demotelefonen en gång per besök och hämtar videon högst två gånger', { skip, timeout: 150000 }, async () => {
  const rigg = await servera();
  let video = 0;
  rigg.server.on('request', req => { if (req.url.split('?')[0] === VIDEO) video++; });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  // Telefonen och ramen i Nytt (nytt=1) räknas var för sig.
  let laddningar = 0, nyttLaddningar = 0;
  page.on('request', r => {
    if (r.resourceType() !== 'document' || !/[?&]demo=1/.test(r.url())) return;
    if (/[?&]nytt=1/.test(r.url())) nyttLaddningar++; else laddningar++;
  });
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  try {
    await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 90000 });
    await telefonenLever(page);
    // Ramen i Nytt laddas först när den syns (studio-natt.js nytt()).
    await page.evaluate(() => document.querySelector('#view .hem-nytt').scrollIntoView({ block: 'center' }));
    // Startens omritningar är klara efter ett par sekunder; vänta ut dem med marginal.
    await page.waitForTimeout(4000);
    assert.equal(await page.evaluate(() => !!window.VyraNatt), true, 'kontrollmätning: studio-natt.js ska vara laddad');
    assert.equal(laddningar, 1, `demon laddades ${laddningar} gånger under starten — ska vara 1`);
    assert.equal(nyttLaddningar, 1, `ramen i Nytt laddades ${nyttLaddningar} gånger under starten — ska vara 1`);
    assert.ok(video >= 1 && video <= 2, `x2.webm hämtades ${video} gånger — ska vara 1–2`);

    // En omritning medan man står på Hem river inte telefonen: samma ram, samma sida, chatten kvar.
    const fore = await page.evaluate(() => { const f = document.querySelector('#view [data-hem-ram]'); f.__vyraProv = 1; return f.contentWindow.location.href; });
    await page.evaluate(() => render());
    const efter = await page.evaluate(() => {
      const f = document.querySelector('#view [data-hem-ram]');
      return { samma: !!f && f.__vyraProv === 1, href: f && f.contentWindow.location.href, chatt: document.querySelectorAll('#view [data-hem-chatt] li').length,
        parkerade: document.querySelectorAll('[data-hem-parkering] *').length };
    });
    assert.equal(efter.samma, true, 'render() ersatte telefonens iframe');
    assert.equal(efter.href, fore);
    assert.ok(efter.chatt >= 3, 'chatten tömdes av render()');
    assert.equal(efter.parkerade, 0, 'telefonen blev kvar i parkeringen');
    await page.waitForTimeout(500);
    assert.equal(laddningar, 1, 'render() på Hem laddade om demon');
    assert.equal(nyttLaddningar, 1, 'render() på Hem laddade om ramen i Nytt');

    // Lämna Hem: demon försvinner helt (ingen dold iframe som fortsätter spela).
    await page.click('aside [data-view="overlay"]');
    await page.waitForFunction(() => !document.querySelector('#view .hem-topp'), null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.querySelectorAll('iframe[data-hem-ram]').length), 0, 'demon finns kvar efter att man lämnat Hem');

    // Tillbaka till Hem: en ny laddning, och telefonen fungerar igen.
    await page.click('aside [data-view="home"]');
    await telefonenLever(page);
    await page.waitForTimeout(1500);
    assert.equal(laddningar, 2, `efter tillbaka till Hem: ${laddningar} laddningar — ska vara 2`);
    assert.deepEqual(fel, []);
  } finally { await ctx.close(); await rigg.stang(); }
});
