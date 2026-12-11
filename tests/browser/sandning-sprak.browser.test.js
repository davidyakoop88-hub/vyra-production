'use strict';
// SÄNDNINGENS SPRÅK I EN RIKTIG WEBBLÄSARE (vyra-sprak-sandning.js, 2026-12-11).
//
// Davids beslut: texten i widgetarna följer studions SV/EN, och duken visar alltid exakt det
// tittarna ser i OBS. Det jsdom-provet (tests/sandning-sprak.test.js) inte kan se:
//
//   1. varje katalogwidget (alla ~200) har ingen svensk text kvar på duken när EN är valt — med
//      alla riktiga renderare, deras sena skript och omritningar — och ingen återkopplingsslinga,
//   2. alerts som ritas av en händelse (gåva, följare) blir också engelska,
//   3. OBS-utgången (?overlay=1) läser språket ur LAYOUTEN, inte ur sin egen webbläsares val, och
//      ritar samma text som studions duk,
//   4. studion skriver valet i layouten bara när det ändras.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');

let browser, rigg;
const skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  rigg = await servera({ backend: true });
});
test.after(async () => {
  if (browser) await browser.close();
  if (rigg) await rigg.stang();
});

// Chattkommandon tittarna skriver (!med tjej, !fiska …) är desamma på båda språken.
const TILLATET = /![a-zåäö]+( tjej| kille)?/gi;

async function studio(context, sok) {
  const page = await context.newPage();
  const varningar = [];
  page.on('console', m => { if (/\[vyra-sprak/.test(m.text())) varningar.push(m.text()); });
  await page.goto(`${rigg.bas}/studio.html${sok}`, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction(() => !!window.VyraWidgets && !!window.VyraSandningSprak && typeof window.render === 'function', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  return { page, varningar };
}

// All text i en widget: textnoder och canvas-ritningar som spelats in sedan förra läsningen.
function svenskaI(page, sel) {
  return page.evaluate(([sel, tillatet]) => {
    const re = new RegExp(tillatet, 'gi');
    const ut = [];
    for (const rot of document.querySelectorAll(sel)) {
      const tw = document.createTreeWalker(rot, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = tw.nextNode())) {
        if (n.parentElement.closest('style, script')) continue;
        const t = n.nodeValue.replace(/\s+/g, ' ').trim();
        if (/[åäöÅÄÖ]/.test(t.replace(re, ''))) ut.push(t);
      }
    }
    for (const t of window.__ritat || []) if (/[åäöÅÄÖ]/.test(t.replace(re, ''))) ut.push('canvas: ' + t);
    window.__ritat = [];
    return ut;
  }, [sel, TILLATET.source]);
}

// Spelar in vad canvas faktiskt ritar — EFTER översättningen, som tittarna ser det.
const SPELA_IN_CANVAS = () => {
  window.__ritat = [];
  window.addEventListener('DOMContentLoaded', () => {
    const vanta = setInterval(() => {
      const P = CanvasRenderingContext2D.prototype;
      if (!P.__vyraSandning) return;
      clearInterval(vanta);
      for (const f of ['fillText', 'strokeText']) {
        const ovan = P[f];
        // Översättaren ritar t(text); samma t() ger alltså exakt den sträng tittarna ser.
        P[f] = function (t, ...a) { try { window.__ritat.push(window.VyraSandningSprak.t(String(t))); } catch (_) {} return ovan.call(this, t, ...a); };
      }
    }, 20);
  });
};

test('engelska: ingen katalogwidget har svensk text kvar på duken, och ingen slinga', { skip, timeout: 900000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  try {
    await context.addInitScript(SPELA_IN_CANVAS);
    let { page } = await studio(context, '?lang=en&open=layout');
    await page.evaluate(() => document.querySelector('.live-layer-add').click());
    await page.waitForFunction(() => document.querySelectorAll('[data-catalog-key]').length > 150, null, { timeout: 20000 });
    const nycklar = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-catalog-key]')].map(b => b.dataset.catalogKey))]);
    await page.close();
    const s = await studio(context, '?lang=en&open=layout');
    page = s.page;
    assert.ok(nycklar.length > 150, 'katalogen ska ha sina widgetar');
    const fel = {};
    for (const [i, nyckel] of nycklar.entries()) {
      await page.evaluate(([n, i]) => {
        state.widgets.length = 0;
        const w = VyraWidgets.create(n); w.id = 'sp' + i; w.x = 40; w.y = 40;
        state.widgets.push(w); selected = null; render();
      }, [nyckel, i]);
      await page.waitForTimeout(500);
      const kvar = await svenskaI(page, '.canvas .widget');
      if (kvar.length) fel[nyckel] = [...new Set(kvar)];
    }
    assert.deepEqual(fel, {}, 'svensk text kvar i widgetarna på engelska');
    assert.deepEqual(s.varningar, [], 'ingen återkopplingsslinga');
  } finally { await context.close(); }
});

test('engelska: alerts som ritas av en händelse blir också engelska', { skip, timeout: 180000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  try {
    await context.addInitScript(SPELA_IN_CANVAS);
    const { page } = await studio(context, '?lang=en&open=layout');
    const ALERTS = ['catalog:lastx:card', 'catalog:lastx:royal', 'catalog:followeralert:gold', 'catalog:giftcampaign:classic:landscape', 'catalog:vyrapaket:fiska'];
    const fel = {};
    for (const [i, nyckel] of ALERTS.entries()) {
      await page.evaluate(([n, i]) => {
        state.widgets.length = 0;
        const w = VyraWidgets.create(n); w.id = 'al' + i; w.x = 40; w.y = 40;
        state.widgets.push(w); selected = null; render();
      }, [nyckel, i]);
      await page.waitForTimeout(400);
      await page.evaluate(i => {
        const ev = [{ type: 'gift', username: 'anna', giftName: 'Rose', coins: 1, diamondCount: 1, count: 3, repeatEnd: true },
          { type: 'follow', username: 'cia' }, { type: 'like', username: 'bo', count: 25 }];
        ev.forEach((e, j) => VyraLive.ingest({ ...e, id: 'al' + i + '-' + j, uniqueId: e.username, nickname: e.username, name: e.username, __simulerad: true }));
      }, i);
      await page.waitForTimeout(1200);
      const kvar = await svenskaI(page, '.canvas .widget');
      if (kvar.length) fel[nyckel] = [...new Set(kvar)];
    }
    assert.deepEqual(fel, {});
  } finally { await context.close(); }
});

test('OBS-utgången läser språket ur layouten och visar samma text som duken', { skip, timeout: 180000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  try {
    const { page } = await studio(context, '?lang=en&open=layout');
    await page.evaluate(() => {
      state.widgets.length = 0;
      for (const [i, n] of ['catalog:toplike:voltage', 'catalog:socialgoal:followers:crown-rail:landscape'].entries()) {
        const w = VyraWidgets.create(n); w.id = 'obs' + i; w.x = 40 + i * 500; w.y = 40; state.widgets.push(w);
      }
      selected = null; render();
    });
    await page.waitForTimeout(800);
    // Studion sparar själv — via samma väg som alla ändringar till molnet.
    await page.evaluate(() => VyraSessionState.writeActive('vyra-state', JSON.stringify(state)));
    const duk = await page.evaluate(() => [...document.querySelectorAll('.canvas .widget')].map(w => w.textContent.replace(/\s+/g, ' ').trim()));
    const sparat = await page.evaluate(() => JSON.parse(localStorage.getItem('vyra-state')).sandningsSprak);
    assert.equal(sparat, 'en', 'layouten bär sändningens språk');
    assert.ok(duk.join(' ').includes('TOP LIKES'), 'duken är engelsk: ' + duk.join(' | '));

    const lasObs = async () => {
      const obs = await context.newPage();
      await obs.goto(`${rigg.bas}/studio.html?overlay=1`, { waitUntil: 'load', timeout: 30000 });
      await obs.waitForFunction(() => !!window.VyraSandningSprak, null, { timeout: 30000 });
      await obs.waitForTimeout(800);
      await obs.evaluate(() => window.VyraSessionState?.projectLocalSession?.());
      await obs.waitForTimeout(300);
      await obs.evaluate(() => { if (typeof render === 'function') render(); });
      await obs.waitForTimeout(1000);
      const ut = await obs.evaluate(() => ({
        sprak: VyraSandningSprak.current(), vyraLang: typeof window.VyraLang,
        text: [...document.querySelectorAll('.canvas .widget')].map(w => w.textContent.replace(/\s+/g, ' ').trim()),
      }));
      await obs.close();
      return ut;
    };

    // OBS-webbläsarens eget val säger svenska — layouten säger engelska. Layouten vinner.
    await page.evaluate(() => localStorage.setItem('vyra-sprak', 'sv'));
    const en = await lasObs();
    assert.equal(en.vyraLang, 'undefined', 'overlayn har ingen studiochrome');
    assert.equal(en.sprak, 'en');
    // Topplistan har inga riktiga givare i OBS (duken visar exempelnamn), så det som jämförs är
    // widgetarnas egen text: samma rubriker, och ingen svenska.
    const rubriker = t => t.join(' ').match(/TOP LIKES|FOLLOWER GOAL|FLEST HJÄRTAN|FÖLJARMÅL/g);
    assert.deepEqual(rubriker(en.text), rubriker(duk), 'OBS visar samma rubriker som duken: ' + en.text.join(' | '));
    assert.deepEqual(rubriker(en.text), ['TOP LIKES', 'FOLLOWER GOAL']);
    assert.doesNotMatch(en.text.join(' '), /[åäöÅÄÖ]/);

    // Och tvärtom: en svensk layout är svensk även i en OBS som en gång valt engelska.
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('vyra-state'));
      delete s.sandningsSprak;
      localStorage.setItem('vyra-state', JSON.stringify(s));
      localStorage.setItem('vyra-sprak', 'en');
    });
    const sv = await lasObs();
    assert.equal(sv.sprak, 'sv');
    assert.deepEqual(rubriker(sv.text), ['FLEST HJÄRTAN', 'FÖLJARMÅL'], sv.text.join(' | '));
  } finally { await context.close(); }
});

test('SV i studion: duken blir svensk igen och fältet lämnar layouten', { skip, timeout: 120000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  try {
    const { page } = await studio(context, '?lang=en&open=layout');
    await page.evaluate(() => {
      state.widgets.length = 0;
      const w = VyraWidgets.create('catalog:toplike:voltage'); w.id = 'byt'; w.x = 40; w.y = 40;
      state.widgets.push(w); selected = null; render();
    });
    await page.waitForTimeout(600);
    const fore = await page.evaluate(() => document.querySelector('.canvas .widget').textContent);
    assert.match(fore, /TOP LIKES/);
    await page.evaluate(() => VyraLang.set('sv'));
    await page.waitForTimeout(600);
    const efter = await page.evaluate(() => ({ text: document.querySelector('.canvas .widget').textContent, falt: 'sandningsSprak' in state }));
    assert.match(efter.text, /FLEST HJÄRTAN/);
    assert.equal(efter.falt, false);
  } finally { await context.close(); }
});
