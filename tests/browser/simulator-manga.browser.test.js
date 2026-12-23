'use strict';
// MÅNGA PÅ EN GÅNG i Event Simulator (action-simulator.js, 2026-12-23). Överst: testet går hela vägen genom kedjan
// men lämnar inga spår i poäng, dagshistorik, "Bästa tid att gå live" eller körloggen, och startar inte av misstag live.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
let rigg, browser;
test.before(async () => { if (skip) return; rigg = await servera(); browser = await startaWebblasare(); });
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); });
async function oppna() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } }), p = await context.newPage(), fel = [];
  p.on('pageerror', e => fel.push(e.message));
  await p.goto(rigg.bas + '/studio.html', { waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.VyraSessionState && window.VyraPoints && window.VyraActionLogg && window.VyraStreamTimeAnalytics && window.VyraActionsExtras?.length && window.VyraLive?.ingest, null, { timeout: 40000 });
  await p.evaluate(async () => {
    await window.VyraSessionState.projectLocalSession(); window.toast = () => {};
    const s = window.VyraActionEvent.read();
    s.actions = [{ id: 'a1', name: 'Tack', types: ['alert', 'addPoints'], config: { alertText: 'x', addPointsAmount: 10 }, scene: { number: 1 }, duration: 1 }];
    s.events = [{ id: 'e1', enabled: true, trigger: 'follow', advancedTrigger: 'follow', actionId: 'a1', actionIds: ['a1'], audience: 'everyone' }];
    await window.VyraSessionState.writeActive('vyra-action-event-v2', JSON.stringify(s));
    window.H = []; addEventListener('vyra-live-event', e => H.push(e.detail));
    if (!document.querySelector('.ae-simulator')) { document.body.insertAdjacentHTML('beforeend', '<div class="ae-steps"></div>'); window.VyraActionsExtras.forEach(f => { try { f() } catch {} }) }
  });
  await p.waitForSelector('[data-sim-mangd]', { state: 'attached', timeout: 10000 });
  return { p, fel, context };
}
const spar = p => p.evaluate(() => { dispatchEvent(new Event('pagehide')); return JSON.stringify(Object.keys(localStorage).filter(k => /points-v1|daily|stream-time|hourly|action-logg/.test(k)).sort().map(k => [k, localStorage.getItem(k)])) });
const tryck = (p, i) => p.evaluate(i => document.querySelector(`[data-sim-mangd="${i}"]`).click(), i);
const status = p => p.evaluate(() => document.querySelector('#aeSimMangdStatus').textContent);

test('fem följare och tio gåvor går hela vägen, räknas ihop, och lämnar inga spår', { skip, timeout: 90000 }, async () => {
  const { p, fel, context } = await oppna();
  const fore = await spar(p);
  // Ingen skärm öppen i OBS: då säger testet det, i stället för att bara vara tyst.
  await tryck(p, 0);
  await p.waitForFunction(() => /^Klart/.test(document.querySelector('#aeSimMangdStatus').textContent), null, { timeout: 15000 });
  assert.equal(await status(p), 'Klart: 5 händelser skickade, 0 actions startade. 5 stoppades: skärmen är inte öppen i OBS.');
  await p.evaluate(() => { H.length = 0; const puls = () => localStorage.setItem('vyra-scene-heartbeat-1', Date.now()); puls(); setInterval(puls, 1000) });
  await tryck(p, 0); await tryck(p, 1);   // det andra trycket ska inte starta ett test till
  await p.waitForFunction(() => /^Klart/.test(document.querySelector('#aeSimMangdStatus').textContent), null, { timeout: 15000 });
  assert.deepEqual(await p.evaluate(() => [H.length, new Set(H.map(e => e.username)).size, H.every(e => e.type === 'follow' && e.__simulerad)]), [5, 5, true]);
  assert.equal(await status(p), 'Klart: 5 händelser skickade, 5 actions startade.');
  await tryck(p, 1);
  await p.waitForFunction(() => /^Klart: 10/.test(document.querySelector('#aeSimMangdStatus').textContent), null, { timeout: 15000 });
  assert.equal(await p.evaluate(() => H.filter(e => e.type === 'gift' && e.giftName === 'Rose').length), 10);
  await p.waitForTimeout(1500);
  assert.equal(await spar(p), fore, 'testet sparades i poäng, statistik eller logg');
  await p.waitForTimeout(8000);
  assert.equal(await p.evaluate(() => VyraLeaderboard.getTop('diamonds', 50).filter(t => /^Test\d$/.test(t.username)).length), 0, 'testnamnen låg kvar i topplistan');
  assert.deepEqual(fel, []);
  await context.close();
});
test('Stoppa avbryter, och live krävs ett andra tryck', { skip, timeout: 90000 }, async () => {
  const { p, fel, context } = await oppna();
  await tryck(p, 3); await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => document.querySelector('#aeSimStopp').hidden), false);
  await p.evaluate(() => document.querySelector('#aeSimStopp').click());
  const n = await p.evaluate(() => H.length); assert.ok(n >= 2 && n < 10, 'n=' + n);
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => H.length), n, 'testet fortsatte efter Stoppa');
  assert.match(await status(p), /^Stoppat/);
  await p.evaluate(() => { H.length = 0; window.VyraLiveSession = Object.assign({}, window.VyraLiveSession, { runtime: () => ({ aktivSession: () => 'live-1' }) }) });
  await tryck(p, 0); await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => H.length), 0, 'testet startade i sändningen på första trycket');
  assert.match(await status(p), /Du är live/);
  await tryck(p, 0); await p.waitForTimeout(600);
  assert.ok(await p.evaluate(() => H.length) > 0);
  if (process.env.SIM_BILD) await p.locator('.ae-simulator').screenshot({ path: process.env.SIM_BILD });
  assert.deepEqual(fel, []);
  await context.close();
});
