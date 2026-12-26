'use strict';
// NAMNSKYLTENS KORT I GALLERIET VAR EN TOM, SVART RUTA (hittat 2026-12-24, rättat 2026-12-26).
// Skylten ritas av en klocka som letar upp widgeten i layouten. Kortet ligger inte där, så rutan blev tom.
// Provet öppnar galleriet som kunden och kräver att skylten syns på kortet, inne i bildytan.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();

test('Namnskyltens kort visar skylten, och lägger inget i layouten', { skip, timeout: 60000 }, async () => {
  const browser = await startaWebblasare(), rigg = await servera({ backend: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
    await page.addInitScript(() => localStorage.setItem('vyra-katalog-vy', 'lista'));
    await page.goto(rigg.bas + '/studio.html?desktop=1');
    await page.waitForFunction(() => window.VyraNatt && window.VyraPremiumHome && window.VyraNamnskylt);
    await page.click('[data-view="overlay"]');
    const kort = page.locator('[data-nsp-skapa]');
    await kort.waitFor(); await kort.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-nsp-skapa] .owg-thumb'));
    await page.waitForTimeout(500);
    const m = await kort.evaluate(k => {
      const ruta = k.querySelector('.owg-thumb'), rot = ruta.shadowRoot || ruta, skylt = rot.querySelector('.ns-skylt'), y = ruta.getBoundingClientRect();
      if (!skylt) return { skylt: false };
      return { skylt: true, namn: rot.querySelector('.ns-namn').textContent, inne: ['.ns-ram', '.ns-namn', '.ns-roll'].map(s => {
        const r = rot.querySelector(s).getBoundingClientRect();
        return r.width > 8 && r.left >= y.left - 1 && r.right <= y.right + 1 && r.top >= y.top - 1 && r.bottom <= y.bottom + 1;
      }) };
    });
    assert.deepEqual(m, { skylt: true, namn: 'Lina', inne: [true, true, true] });
    assert.equal(await page.evaluate(() => state.widgets.filter(w => w.type === 'templateNameplate').length), 0, 'kortet får aldrig lägga till widgeten');
    if (process.env.NSKORT_BILD) await kort.screenshot({ path: process.env.NSKORT_BILD });
  } finally { await browser.close(); await rigg.stang(); }
});
