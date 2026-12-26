'use strict';
// EN TIMER KAN SLUMPA MELLAN FLERA ACTIONS (2026-12-27). Dialogen ska låta kunden kryssa i flera,
// raden ska säga hur många som slumpas, och inget av det nya får stå på svenska i de andra språken.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
let rigg, browser, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webbläsaren kunde inte starta'); rigg = await servera(); });
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang?.(); });

const FACIT = {
  sv: [/^Var 7 min/, /→ 3 Actions slumpas/, /Välj flera så spelas/],
  en: [/^Every 7 min/, /→ 3 Actions at random/, /Choose several/],
  es: [/^Cada 7 min/, /→ 3 acciones al azar/, /Elige varias/],
  pt: [/^A cada 7 min/, /→ 3 Ações ao acaso/, /Escolha várias/],
};
for (const [sprak, [min, rad, hjalp]] of Object.entries(FACIT)) {
  test(`${sprak}: flera klipp i en timer`, { skip, timeout: 120000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    try {
      await page.addInitScript(s => localStorage.setItem('vyra-sprak', s), sprak);
      await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load' });
      await page.waitForFunction(() => typeof window.render === 'function' && !!window.VyraSessionState && !!window.VyraActionTimers && !!document.querySelector('aside [data-extra="actions"]'), null, { timeout: 30000, polling: 100 });
      await page.evaluate(async () => {
        await window.VyraSessionState.projectLocalSession();
        await window.VyraSessionState.writeActive('vyra-action-event-v2', JSON.stringify({ enabled: true, events: [], timers: [],
          actions: ['Klipp Dans', 'Klipp Vinst', 'Klipp Bloopers', 'Tack'].map((name, i) => ({ id: 'k' + i, name, types: ['alert'], config: { alertText: name }, scene: { number: 1 }, duration: 5 })) }));
      });
      await page.waitForTimeout(1200);
      await page.click('aside [data-extra="actions"]');
      await page.waitForSelector('.ae-timers-overview', { state: 'attached', timeout: 15000 });
      await page.evaluate(() => { document.querySelector('details.ae-advanced').open = true; document.querySelector('#newAeTimer').scrollIntoView({ block: 'center' }) });
      await page.click('#newAeTimer');
      await page.fill('#aeTimerInterval', '7');
      await page.click('#saveAeTimer');
      assert.ok(await page.$('#aeTimerInterval'), 'sparade utan att någon action var vald');
      for (const i of [0, 1, 2]) await page.click(`.ae-modal-timer .ae-flerval-val >> nth=${i}`);
      await page.waitForTimeout(300);
      assert.match(await page.textContent('.ae-modal-timer .ae-flerval-falt'), hjalp);
      if (process.env.VYRA_BILD) await page.screenshot({ path: `${process.env.VYRA_BILD}/timer-${sprak}.png` });
      await page.click('#saveAeTimer');
      await page.waitForSelector('.ae-timers-overview article', { timeout: 5000 });
      await page.waitForTimeout(400);
      const text = (await page.innerText('.ae-timers-overview article span')).trim();
      assert.match(text, min); assert.match(text, rad);
      if (process.env.VYRA_BILD) await (await page.$('.ae-timers-overview')).screenshot({ path: `${process.env.VYRA_BILD}/timerrad-${sprak}.png` });
      const t = await page.evaluate(() => JSON.parse(localStorage.getItem('vyra-action-event-v2')).timers[0]);
      assert.deepEqual([t.actionId, t.randomActionIds, t.intervalMinutes], ['k0', ['k0', 'k1', 'k2'], 7]);
    } finally { await page.close(); }
  });
}
