'use strict';
// HEM VISAR WIDGETARNA PÅ RIKTIGT (David 2026-12-06).
//
// 1. "Mobilen där uppe ska visa våra widgetar en och en, men nu visar den bara Top Gift." Telefonen
//    på Hem skickade tre gåvor utan att välja widget. Nu går den igenom widgetarna i tur och ordning
//    (studio-natt.js HEM_STEG → vyra-demo.js `live` med `widget`). Provet läser demons fokus i ramen
//    och kräver att minst tre olika widgetar stått i fokus, och att chatten följer stegen.
// 2. "Widget där nere ska de inte vara bild, de ska vara fungerande." Nytt visade stillbilder. Nu kör
//    en ram demoläget med nytt=1 (vyra-demo.js VISNINGAR). Provet kräver att ramen inte har någon
//    <img> som nyhetsbild, att nyhetens widget finns och syns i ramen, och att ett klick i listan byter
//    till nästa nyhets widget utan att ramen laddas om.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');

let browser, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webblasaren kunde inte starta'); });
test.after(async () => { if (browser) await browser.close(); });

test('Hem-telefonen visar widgetarna en i taget, och Nytt kör levande widgetar', { skip, timeout: 150000 }, async () => {
  const rigg = await servera();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  let nyttLaddningar = 0;
  page.on('request', r => { if (r.resourceType() === 'document' && /[?&]nytt=1/.test(r.url())) nyttLaddningar++; });
  try {
    await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 90000 });

    // ---- 1. Telefonen: widgetarna i fokus, en i taget ----
    await page.waitForFunction(() => {
      const f = document.querySelector('#view [data-hem-ram]');
      return !!(f && f.contentWindow && f.contentWindow.VyraDemo);
    }, null, { timeout: 45000 });
    const fokus = new Set();
    const slut = Date.now() + 30000;
    while (Date.now() < slut && fokus.size < 3) {
      const nu = await page.evaluate(() => {
        const f = document.querySelector('#view [data-hem-ram]'), d = f && f.contentDocument;
        const stil = d && d.querySelector('style[data-vyra-demo-fokus]');
        const m = stil && /data-id="([^"]+)"/.exec(stil.textContent);
        const w = m && f.contentWindow.VyraDemo.widgets.filter(x => x.id === m[1])[0];
        return w ? w.vyraDemo : null;
      });
      if (nu) fokus.add(nu);
      await page.waitForTimeout(500);
    }
    assert.ok(fokus.size >= 3, `telefonen visade bara ${[...fokus].join(', ') || 'ingen widget'} — ska gå igenom widgetarna en i taget`);
    assert.ok(fokus.has('toplike') && fokus.has('topgift'), `slingan ska börja med Top Like och Top Gift, såg ${[...fokus].join(', ')}`);
    const chatt = await page.$$eval('#view [data-hem-chatt] li', l => l.map(x => x.textContent));
    assert.ok(chatt.some(t => /tryckte 480 likes/.test(t)) && chatt.some(t => /skickade Lion/.test(t)), 'chatten ska följa stegen: ' + chatt.join(' | '));
    assert.ok(chatt.length <= 4, 'chatten ska hålla högst fyra rader');

    // ---- 2. Nytt: levande widgetar, ingen bild ----
    assert.equal(await page.$$eval('#view .hem-nytt img', l => l.length), 0, 'Nytt ska inte visa bilder');
    // Ramen laddas först när den syns.
    await page.evaluate(() => document.querySelector('#view .hem-nytt').scrollIntoView({ block: 'center' }));
    const nyttWidget = () => page.evaluate(() => {
      const f = document.querySelector('#view [data-hem-nytt-ram]');
      const D = f && f.contentWindow && f.contentWindow.VyraDemo;
      if (!D) return null;
      const d = f.contentDocument, synliga = [...d.querySelectorAll('.canvas > .widget')].filter(el => {
        const b = el.getBoundingClientRect(), cs = getComputedStyle(el);
        return b.width > 4 && b.height > 4 && cs.visibility !== 'hidden' && +cs.opacity > 0.5 && !el.classList.contains('widget-hidden');
      });
      return { typer: D.widgets.map(w => w.type), synliga: synliga.length };
    });
    await page.waitForFunction(() => {
      const f = document.querySelector('#view [data-hem-nytt-ram]');
      return !!(f && f.contentWindow && f.contentWindow.VyraDemo && f.contentWindow.VyraDemo.widgets.length);
    }, null, { timeout: 45000 });
    const lista = await page.$$eval('#view [data-hem-nytt-val]', l => l.map(b => b.textContent));
    assert.ok(lista.length >= 2, 'Nytt ska ha minst två nyheter att välja mellan');
    const typer = [];
    for (let i = 0; i < lista.length; i++) {
      await page.click(`#view [data-hem-nytt-val="${i}"]`);
      await page.waitForTimeout(2500);
      const w = await nyttWidget();
      assert.ok(w && w.typer.length > 0 && w.synliga > 0, `nyheten ${lista[i]} visade ingen widget i ramen: ${JSON.stringify(w)}`);
      assert.equal(await page.$eval(`#view [data-hem-nytt-val="${i}"]`, b => b.getAttribute('aria-pressed')), 'true');
      typer.push(w.typer.join('+'));
    }
    assert.equal(new Set(typer).size, lista.length, 'varje nyhet ska visa sin egen widget: ' + typer.join(' | '));
    assert.equal(nyttLaddningar, 1, `ramen i Nytt laddades ${nyttLaddningar} gånger — byte av nyhet ska inte ladda om den`);
    assert.deepEqual(fel, []);
  } finally { await ctx.close(); await rigg.stang(); }
});
