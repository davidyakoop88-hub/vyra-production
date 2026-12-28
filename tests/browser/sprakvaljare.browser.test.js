'use strict';
// SPRÅKVÄLJAREN ÄR EN KNAPP OCH EN LISTA (2026-12-27). Förut stod språken på rad och raden växte för varje nytt
// språk. Provas i riktig webbläsare: att listan syns (ingen förälder klipper den), ryms på skärmen, kan stängas
// på tre sätt, byter språk med mus och tangentbord, och ser likadan ut på alla sidor.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();

let b, r, inne;
test.before(async () => { if (skip) return; b = await startaWebblasare(); r = await servera(); inne = await servera({ backend: true }); });
test.after(async () => { if (b) await b.close(); if (r) await r.stang(); if (inne) await inne.stang(); });

const SIDOR = [['start', '/index.html'], ['galleri', '/galleri.html'], ['status', '/status.html'], ['villkor', '/terms.html'],
  ['integritet', '/privacy.html'], ['spotify', '/spotify-hjalp.html'], ['studio', '/studio.html']];
async function oppna(vag, bredd, hojd = 800) {
  const context = await b.newContext({ viewport: { width: bredd, height: hojd }, locale: 'sv-SE' });
  const page = await context.newPage(), fel = [];
  page.on('pageerror', e => fel.push(e.message));
  await page.goto((vag === '/studio.html' ? inne : r).bas + vag, { waitUntil: 'load' });
  await page.waitForSelector('.sprakval-knapp', { state: 'attached' });
  if (vag === '/index.html' && bredd <= 900) await page.click('[data-natt-meny]');
  return { context, page, fel };
}
const las = page => page.evaluate(() => {
  const knapp = [...document.querySelectorAll('.sprakval-knapp')].find(k => k.getClientRects().length);
  const lista = [...document.querySelectorAll('.sprakval-lista')].find(l => l.getClientRects().length);
  const k = knapp && knapp.getBoundingClientRect(), l = lista && lista.getBoundingClientRect();
  const traff = lista && [...lista.querySelectorAll('button')].every(x => { const q = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)); });
  const stil = knapp && getComputedStyle(knapp), ikon = knapp && getComputedStyle(knapp.querySelector('svg'));
  return { antal: [...document.querySelectorAll('.sprakval-knapp')].filter(x => x.getClientRects().length).length, namn: knapp && knapp.textContent.trim(),
    knapp: k && { h: k.height, inne: k.left >= 0 && k.right <= innerWidth }, stil: stil && [stil.fontSize, stil.borderRadius, stil.color, stil.backgroundColor, stil.paddingLeft, stil.columnGap, ikon.color, ikon.width, ikon.margin, ikon.opacity].join(),
    utfalld: knapp && knapp.getAttribute('aria-expanded'), lista: l ? { inne: l.left >= 0 && l.right <= innerWidth && l.top >= 0 && l.bottom <= innerHeight, traff,
      val: [...lista.querySelectorAll('button')].map(x => x.textContent.trim()), valt: lista.querySelector('[aria-pressed="true"]').dataset.sprak, h: Math.min(...[...lista.querySelectorAll('button')].map(x => x.getBoundingClientRect().height)) } : null,
    sidled: document.documentElement.scrollWidth > innerWidth };
});
const synlig = page => page.locator('.sprakval-knapp:visible').first();

for (const bredd of [1360, 820, 390]) test(bredd + ' px: en knapp på varje sida, och hela listan syns när den öppnas', { skip, timeout: 120000 }, async () => {
  const stilar = new Set();
  for (const [namn, vag] of SIDOR) {
    const { context, page, fel } = await oppna(vag, bredd);
    try {
      const m = `${namn} ${bredd}`, fore = await las(page);
      assert.equal(fore.antal, 1, m + ': antal synliga knappar'); assert.equal(fore.namn, 'Svenska', m); assert.equal(fore.lista, null, m + ': listan står öppen');
      assert.ok(fore.knapp.inne, m + ': knappen går utanför skärmen'); assert.ok(fore.knapp.h >= (bredd <= 900 ? 44 : 36), `${m}: knappen är ${fore.knapp.h} px`);
      stilar.add(fore.stil);
      await synlig(page).click();
      const o = await las(page);
      assert.ok(o.lista, m + ': listan öppnas inte'); assert.equal(o.utfalld, 'true', m);
      assert.deepEqual(o.lista.val, ['Svenska', 'English', 'Español', 'Português', 'Deutsch', 'Türkçe', 'Norsk', 'Suomi', 'Ελληνικά'], m); assert.equal(o.lista.valt, 'sv', m);
      assert.ok(o.lista.inne, m + ': listan går utanför skärmen'); assert.ok(o.lista.traff, m + ': något ligger över listan');
      assert.ok(o.lista.h >= (bredd <= 900 ? 44 : 40), `${m}: raderna är ${o.lista.h} px`); assert.equal(o.sidled, false, m + ': sidan rullar i sidled');
      await synlig(page).click();
      assert.equal((await las(page)).lista, null, m + ': ett andra tryck stänger inte');
      assert.deepEqual(fel, [], m);
    } finally { await context.close() }
  }
  assert.equal(stilar.size, 1, 'knappen ser olika ut: ' + [...stilar].join(' / '));
});

test('listan stängs av tryck utanför och Esc, och språket byts med mus och tangentbord', { skip, timeout: 120000 }, async () => {
  const { context, page, fel } = await oppna('/galleri.html', 1360);
  try {
    await synlig(page).click(); await page.mouse.click(300, 500); assert.equal((await las(page)).lista, null, 'tryck utanför');
    await synlig(page).click(); await page.keyboard.press('Escape'); assert.equal((await las(page)).lista, null, 'Esc');
    assert.equal((await las(page)).utfalld, 'false');
    await synlig(page).click(); await page.click('.sprakval-lista button[data-sprak="es"]');
    await page.waitForFunction(() => document.documentElement.lang === 'es');
    let l = await las(page); assert.equal(l.namn, 'Español'); assert.equal(l.lista, null, 'listan står kvar efter valet');
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.documentElement.lang === 'pt');
    l = await las(page); assert.equal(l.namn, 'Português');
    await synlig(page).click(); assert.deepEqual((await las(page)).lista.val, ['Svenska', 'English', 'Español', 'Português', 'Deutsch', 'Türkçe', 'Norsk', 'Suomi', 'Ελληνικά'], 'språknamnen översattes');
    assert.deepEqual(fel, []);
  } finally { await context.close() }
});
