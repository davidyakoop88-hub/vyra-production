'use strict';
// INSTÄLLNINGAR OCH PANELTEXT — MÄTT I RIKTIG CHROMIUM (2026-12-03).
//
// Uppmätt före ändringen, 1440 × 900:
//   Inställningar  två export/import-rader (state-backup.js och vyra-state-sync.js), deras inbördes
//                  ordning olika på dator och telefon, Logga ut mellan Abonnemang och Tvåstegs-
//                  verifiering, och Spara som ensam rad under TikTok-statusen.
//   Egenskaper     etiketter 9 px, gruppnamn 8 px, rullistor 10 px, mallmärket 7 px (Top Coins,
//                  Last X, Gåvokampanj). toplike-studio.css !important vann över studions storlekar.
//
// Källvakterna står i tests/installningar-ordning.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { servera } = require('../rigg/servera.js');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

let browser;
const skip = hoppaOver();
test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webbläsare men kunde inte starta den - se tests/helpers/webblasare.js');
});
test.after(async () => { if (browser) await browser.close() });

async function studion(bredd, hojd) {
  const rigg = await servera({ backend: true });
  const context = await browser.newContext({ viewport: { width: bredd, height: hojd } });
  const page = await context.newPage();
  page.on('dialog', d => d.dismiss());
  await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.VyraAuth?.currentUser?.() && typeof window.render === 'function',
    null, { timeout: 30000, polling: 100 });
  await page.addStyleTag({ content: '[data-trial-prompt]{display:none!important}' });
  await page.waitForTimeout(1500);
  return { page, stang: async () => { await context.close(); await rigg.stang() } };
}

const RADER = () => [...document.querySelector('#view .settings-page').children].filter(e => !e.hidden)
  .map(e => e.matches('.installningar-grupp') ? '# ' + e.textContent.trim()
    : e.matches('.vb-settings[data-sektion="backup"]') ? 'backup'
    : e.matches('.vb-settings[data-sektion="abonnemang"]') ? 'abonnemang'
    : e.className.split(' ')[0] || e.tagName.toLowerCase());

for (const [bredd, hojd] of [[1440, 900], [390, 844]]) {
  test(`Inställningar vid ${bredd}: en export/import-rad, grupper i fast ordning, ingen sidledsrullning`, { skip, timeout: 90000 }, async () => {
    const { page, stang } = await studion(bredd, hojd);
    try {
      // Via go(), inte sidomenyn: backupraden ritades förr bara efter klicket i menyn.
      await page.evaluate(() => go('settings'));
      await page.waitForSelector('.settings-page .privacy-settings', { timeout: 10000 });
      await page.waitForSelector('.settings-page .vb-settings[data-sektion="backup"]', { timeout: 5000 });
      await page.waitForTimeout(500);
      assert.equal(await page.evaluate(() => document.querySelectorAll('#vyra-state-sync').length), 0, 'den andra export/import-raden ritas igen');
      assert.deepEqual(await page.evaluate(RADER), ['h2', 'installningar-namnrad', 'settings-status', 'abonnemang',
        '# Studion', 'backup', 'desktop-nedladdning',
        '# Säkerhet', 'mfa-settings', 'session-settings', 'security-events', 'logout-settings',
        '# Dina uppgifter', 'privacy-settings']);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sidan rullar i sidled');
    } finally { await stang() }
  });
}

test('Enter i Visningsnamn sparar namnet', { skip, timeout: 90000 }, async () => {
  const { page, stang } = await studion(1440, 900);
  try {
    await page.evaluate(() => go('settings'));
    await page.fill('#dn', 'Namn via Enter');
    await page.press('#dn', 'Enter');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.eval('state').user), 'Namn via Enter');
  } finally { await stang() }
});

const NYCKLAR = ['catalog:ranking:templateTopCoins:voltage', 'catalog:lastx:badge', 'catalog:giftcampaign:emerald:landscape'];
for (const [bredd, hojd] of [[1440, 900], [390, 844]]) {
  test(`egenskapspanelen vid ${bredd}: läsbar text och ingen sidledsrullning`, { skip, timeout: 120000 }, async () => {
    const { page, stang } = await studion(bredd, hojd);
    try {
      await page.evaluate(() => go('editor'));
      for (const nyckel of NYCKLAR) {
        await page.evaluate(async key => {
          const st = window.eval('state'); st.widgets = [];
          const w = VyraWidgets.create(key); st.widgets.push(w);
          window.eval('selected=' + JSON.stringify(w.id));
          render(); await new Promise(r => setTimeout(r, 300)); bind(); await new Promise(r => setTimeout(r, 300));
          document.querySelector('[data-vy-yta="egenskaper"]')?.click();
          document.querySelectorAll('.properties .property-group.collapsible').forEach(g => g.classList.add('open'));
        }, nyckel);
        await page.waitForTimeout(300);
        const m = await page.evaluate(() => {
          const synlig = s => [...document.querySelectorAll(s)].filter(e => e.offsetWidth);
          const px = e => parseFloat(getComputedStyle(e).fontSize);
          const p = document.querySelector('.properties');
          return {
            etiketter: Math.min(...synlig('.properties label').map(px)),
            grupper: Math.min(...synlig('.properties .property-group h4').map(px)),
            falt: Math.min(...synlig('.properties select, .properties input:not([type=checkbox]):not([type=range]):not([type=color])').map(px)),
            hjalp: Math.min(...synlig('.properties small, .properties p').map(px)),
            rullar: p.scrollWidth > p.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth,
          };
        });
        assert.ok(m.etiketter >= 13, `${nyckel}: minsta etikett ${m.etiketter}px`);
        assert.ok(m.grupper >= 12, `${nyckel}: minsta gruppnamn ${m.grupper}px`);
        assert.ok(m.falt >= 14, `${nyckel}: minsta fält ${m.falt}px`);
        assert.ok(m.hjalp >= 12.5, `${nyckel}: minsta hjälptext ${m.hjalp}px`);
        assert.equal(m.rullar, false, `${nyckel}: panelen eller sidan rullar i sidled`);
      }
    } finally { await stang() }
  });
}
