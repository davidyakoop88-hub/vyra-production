'use strict';
// Temanas gåvofyrverkeri: ljudet går att sänka och stänga av i panelen (David 2026-12-27: "man kan inte sänka ljud på appen").
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
let browser, rigg;
test.before(async () => { if (skip) return; browser = await startaWebblasare(); rigg = await servera({ backend: true }) });
test.after(async () => { await browser?.close(); await rigg?.stang() });

for (const tema of ['grekisk', 'kung']) test(tema + ': Vissling och Explosion syns och styr ljudet', { skip, timeout: 60000 }, async () => {
  const s = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  await s.addInitScript(() => {
    window.__ljud = [];
    HTMLMediaElement.prototype.play = function () { if (/fyrverkeri/.test(this.src)) __ljud.push([this.src.split('/').pop(), this.volume]); return Promise.resolve() };
  });
  await s.goto(rigg.bas + '/studio.html', { waitUntil: 'load' });
  await s.waitForFunction(() => window.VyraTemaFontan && window.VyraNatt, null, { timeout: 20000 });
  await s.evaluate(t => { const w = { id: 'fwljud', type: 'templateGiftFireworks', fwTheme: 'raketer', vyraTema: t, x: 60, y: 100, width: 360, hidden: false }; state.widgets.splice(0, state.widgets.length, w); go('editor'); selected = w.id; render() }, tema);
  await s.waitForFunction(() => document.querySelector('.properties #fwVolumeSmall')?.offsetParent && document.querySelector('.properties #fwVolumeUpp')?.offsetParent && document.querySelector('.properties #fwSound')?.offsetParent, null, { timeout: 8000 });
  const dra = async (id, v) => {
    await s.evaluate(([i, x]) => { const e = document.getElementById(i); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) }, [id, v]);
    await s.waitForFunction(([i, x]) => state.widgets[0][i] === x, [id, v]);
  };
  const spela = async n => {
    await s.evaluate(k => { __ljud.length = 0; triggerGiftFireworks({ id: 'p' + k, username: 'prov', combo: 1, coins: 1, giftName: 'Rose' }) }, n);
    await s.waitForTimeout(6500); return s.evaluate(() => Object.fromEntries(__ljud));
  };
  await dra('fwVolumeUpp', 10); await dra('fwVolumeSmall', 25);
  assert.deepEqual(await spela(1), { 'uppskjutning.mp3': 0.1, 'small.mp3': 0.25 });
  await dra('fwVolumeUpp', 0); await dra('fwVolumeSmall', 0);
  assert.deepEqual(await spela(2), {}, '0 % är helt tyst');
  await s.close();
});
