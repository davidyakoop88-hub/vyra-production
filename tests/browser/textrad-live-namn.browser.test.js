'use strict';
// LIVE-NAMN I TEXTRADEN (custom-widgets.js, 2026-12-23): {följare}, {toppgivare}, {topplike}, {gåva}.
// Överst: sändningen visar aldrig ett påhittat namn, ett namn ur TikTok är text, och raden byter när varvet är slut.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
let rigg, browser;
test.before(async () => { if (skip) return; rigg = await servera(); browser = await startaWebblasare(); });
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); });
const MALL = 'Välkommen! · Senaste följare: {följare} · Toppgivare: {toppgivare}';
async function sida(fraga, text) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } }), fel = [];
  p.on('pageerror', e => fel.push(e.message));
  // Overlayn hämtar sin layout med länkens nyckel, precis som i OBS.
  const widgets = [{ id: 'rad', type: 'templateCustomText', x: 11, y: 90, width: 410, height: 40, textFontSize: 15, customText: text, textSpeed: 'snabb' }];
  const svar = o => ({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
  await p.route('**/api/overlay-access/**', r => {
    const u = r.request().url();
    if (u.includes('/events/stream')) return r.fulfill({ status: 200, contentType: 'text/event-stream', body: ': hej\n\n' });
    if (u.includes('/goals')) return r.fulfill(svar({ ok: true, goals: [] }));
    return r.fulfill(svar({ ok: true, overlay: { id: 'OV-RAD', version: 1, state: { widgets } } }));
  });
  await p.goto(rigg.bas + '/studio.html' + fraga, { waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => typeof customTextHtml === 'function' && window.VyraLeaderboard && window.VyraSessionState, null, { timeout: 40000 });
  return { p, fel };
}
const skicka = (p, e) => p.evaluate(e => dispatchEvent(new CustomEvent('vyra-live-event', { detail: e })), e);
const rad = p => p.evaluate(() => { const r = document.querySelector('.vtr[data-id="rad"]'); return r && { text: r.querySelector('.ctw-text').textContent, dold: getComputedStyle(r).visibility === 'hidden', img: r.querySelectorAll('img').length } });
const vantaText = (p, t) => p.waitForFunction(t => document.querySelector('.vtr[data-id="rad"] .ctw-text')?.textContent === t, t, { timeout: 30000 });

test('sändningen: inget påhittat namn, riktiga namn kommer in när varvet är slut, ny sändning börjar om', { skip, timeout: 120000 }, async () => {
  const { p, fel } = await sida('?overlay=1&access=provtoken-rad', MALL);
  await p.waitForSelector('.vtr[data-id="rad"]', { state: 'attached', timeout: 20000 });
  assert.deepEqual(await rad(p), { text: 'Välkommen!', dold: false, img: 0 });
  await p.evaluate(() => { window.byten = []; document.addEventListener('animationiteration', e => { if (e.animationName === 'vtrRull') window.varv = true }, true) });
  await skicka(p, { type: 'follow', username: 'ny1', name: '<img src=x>Kim' });
  assert.equal((await rad(p)).text, 'Välkommen!', 'texten byttes mitt i varvet');
  await vantaText(p, 'Välkommen! · Senaste följare: <img src=x>Kim');
  assert.equal(await p.evaluate(() => window.varv), true);
  assert.equal((await rad(p)).img, 0, 'ett namn ritades som HTML');
  await skicka(p, { type: 'gift', username: 'rik', name: 'Robin', diamonds: 500, giftName: 'Galaxy' });
  await vantaText(p, 'Välkommen! · Senaste följare: <img src=x>Kim · Toppgivare: Robin');
  await p.evaluate(() => dispatchEvent(new CustomEvent('vyra-live-session', { detail: { event: 'live:start' } })));
  await vantaText(p, 'Välkommen!');
  assert.deepEqual(fel, []);
  await p.close();
});
test('sändningen: finns inget namn alls döljs raden tills det första kommer', { skip, timeout: 60000 }, async () => {
  const { p } = await sida('?overlay=1&access=provtoken-rad', 'Senaste gåva: {gift}');
  await p.waitForSelector('.vtr[data-id="rad"]', { state: 'attached', timeout: 20000 });
  assert.equal((await rad(p)).dold, true);
  await skicka(p, { type: 'gift', username: 'a', name: 'Till medvärd', diamonds: 5, giftName: 'Rose', tillVarden: false });
  assert.equal((await rad(p)).dold, true, 'medvärdens gåva räknades');
  await skicka(p, { type: 'gift', username: 'b', name: 'Robin', diamonds: 5, giftName: 'Rose' });
  assert.deepEqual(await rad(p), { text: 'Senaste gåva: Robin (Rose)', dold: false, img: 0 });
  await p.close();
});
test('studion: exempelnamn visas och rullistan lägger in en färdig bit', { skip, timeout: 90000 }, async () => {
  const { p, fel } = await sida('', 'Hej · {okänt}');
  await p.evaluate(async () => { await window.VyraSessionState.projectLocalSession(); state.widgets = [{ id: 'rad', type: 'templateCustomText', x: 11, y: 90, width: 410, height: 40, textFontSize: 15, customText: 'Hej · {okänt}' }]; selected = 'rad'; go('editor') });
  await p.waitForSelector('#ctwFalt', { state: 'attached', timeout: 15000 });
  assert.equal((await rad(p)).text, 'Hej · {okänt}', 'vanlig text med klamrar ska stå kvar');
  await p.evaluate(() => { const s = document.querySelector('#ctwFalt'); s.value = 'foljare'; s.dispatchEvent(new Event('change', { bubbles: true })) });
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => state.widgets.find(w => w.id === 'rad').customText), 'Hej · {okänt} · Senaste följare: {följare}');
  assert.equal((await rad(p)).text, 'Hej · {okänt} · Senaste följare: Lina');
  if (process.env.TEXTRAD_BILD) await p.screenshot({ path: process.env.TEXTRAD_BILD });
  assert.deepEqual(fel, []);
  await p.close();
});
