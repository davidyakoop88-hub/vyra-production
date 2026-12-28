'use strict';
// KNAPPEN "TILL LIVE STUDIO" I LAYOUT (David 2026-12-28, godkänd bild): länken kopieras, appen ombeds öppna LIVE Studio
// och rutan visar tre steg. Går programmet inte att öppna säger steg 1 det i stället för att lova något.
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js'), { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
let b, r;
before(async () => { if (skip) return; b = await startaWebblasare(); r = await servera({ backend: true }); });
after(async () => { await b?.close(); await r?.stang(); });

async function layout({ svar = true, nyckel = true, width = 1360, height = 820, sprak = '' } = {}) {
  const c = await b.newContext({ viewport: { width, height }, reducedMotion: 'reduce' }), p = await c.newPage(), anrop = [];
  await p.route('**/api/lokal/live-studio', x => { anrop.push(x.request().method()); return x.fulfill({ status: svar === 404 ? 404 : 200, contentType: 'application/json', body: JSON.stringify({ ok: svar === true }) }); });
  await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__kopierat = t; } } }));
  if (sprak) await p.addInitScript(l => localStorage.setItem('vyra-sprak', l), sprak);
  await p.goto(r.bas + '/studio.html', { waitUntil: 'load' });
  await p.waitForFunction(() => typeof go === 'function' && window.VyraLiveStudio);
  await p.evaluate(ja => { if (ja) { const u = overlayShareUrl; window.overlayShareUrl = overlayShareUrl = id => { const x = new URL(u(id)); x.searchParams.set('access', 'a'.repeat(40)); return x.href; }; } go('editor'); }, nyckel);
  await p.waitForSelector('#manageObsLinks');
  return { p, c, anrop };
}
const tryck = p => p.evaluate(() => document.querySelector('#tillLiveStudio').click());
const steg1 = p => p.locator('#liveStudioRuta small').first().textContent();

test('ett tryck kopierar länken, öppnar LIVE Studio och visar de tre stegen inne i fönstret', { skip }, async () => {
  const { p, c, anrop } = await layout();
  assert.equal(await p.evaluate(() => { const e = document.querySelector('#tillLiveStudio'); return e.previousElementSibling.id + ' ' + (getComputedStyle(e).display !== 'none'); }), 'copyOverlayLink true');
  await tryck(p); await p.waitForSelector('#liveStudioRuta');
  assert.match(await p.evaluate(() => window.__kopierat), /access=a{40}/);
  assert.deepEqual(await p.locator('#liveStudioRuta li b').allTextContents(), ['Länken är kopierad', 'Lägg till källa → Länk', 'Klistra in och spara']);
  await p.waitForTimeout(300); assert.deepEqual(anrop, ['POST']); assert.equal(await steg1(p), 'LIVE Studio öppnas nu');
  const o = await p.locator('#liveStudioRuta').boundingBox(); assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.width <= 1360 && o.y + o.height <= 820, JSON.stringify(o));
  // Rutan ligger kvar när Layout ritas om, men inte när man byter sida.
  await p.evaluate(() => render()); assert.equal(await p.locator('#liveStudioRuta').count(), 1);
  await p.evaluate(() => go('overlay')); assert.equal(await p.locator('#liveStudioRuta').count(), 0);
  await c.close();
});

test('Esc och ett tryck utanför stänger, ett tryck i rutan gör det inte', { skip }, async () => {
  const { p, c } = await layout(), finns = () => p.locator('#liveStudioRuta').count();
  await tryck(p); await p.locator('#liveStudioRuta h3').click(); assert.equal(await finns(), 1);
  await p.keyboard.press('Escape'); assert.equal(await finns(), 0);
  assert.equal(await p.evaluate(() => document.activeElement.id), 'tillLiveStudio');
  await tryck(p); assert.equal(await finns(), 1); await p.mouse.click(700, 600); assert.equal(await finns(), 0);
  await c.close();
});

test('utan LIVE Studio och i en äldre app ber steg 1 kunden öppna programmet själv', { skip }, async () => {
  for (const svar of [false, 404]) {
    const { p, c } = await layout({ svar }); await tryck(p);
    await p.waitForFunction(() => document.querySelector('#liveStudioRuta small')?.textContent === 'Öppna LIVE Studio på datorn', null, { timeout: 3000 });
    await c.close();
  }
});

test('raden och rutan är på kundens språk, inte svenska eller engelska', { skip }, async () => {
  const { p, c } = await layout({ sprak: 'de' });
  await p.waitForFunction(() => document.querySelector('#tillLiveStudio')?.textContent === 'Zu LIVE Studio');
  await tryck(p); await p.waitForFunction(() => /VYRA in LIVE Studio/.test(document.querySelector('#liveStudioRuta h3')?.textContent));
  const text = await p.evaluate(() => [...document.querySelectorAll('.overlay-link-bar button:not([hidden]), .elements button, #liveStudioRuta')].map(e => e.innerText).join('\n'));
  assert.match(text, /Sichere Links/); assert.match(text, /Fertiges Setup/); assert.doesNotMatch(text, /[åÅ]|länk|Ready-made|Click/);
  const o = await p.locator('#liveStudioRuta').boundingBox(); assert.ok(o.y + o.height <= 820, JSON.stringify(o));
  await c.close();
});

test('knappen syns först när den säkra länken finns, och inte i mobilen', { skip }, async () => {
  for (const val of [{ nyckel: false }, { width: 390, height: 844 }]) {
    const { p, c } = await layout(val);
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#tillLiveStudio')).display), 'none', JSON.stringify(val));
    await c.close();
  }
});
