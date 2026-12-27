'use strict';
// Appen drar mindre av datorn (studio-lugn.js, David live 2026-12-27: "folk i min chatt säger det laggar").
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
const APPEN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) vyra-desktop/1.2.15 Chrome/140.0.0.0 Electron/38.0.0 Safari/537.36';
let browser, rigg;
test.before(async () => { if (skip) return; browser = await startaWebblasare(); rigg = await servera({ backend: true }) });
test.after(async () => { await browser?.close(); await rigg?.stang() });

async function oppna(vag, userAgent = APPEN, forst) {
  const c = await browser.newContext({ userAgent, viewport: { width: 1360, height: 860 } }), s = await c.newPage();
  await s.addInitScript(() => { window.__fokus = true; document.hasFocus = () => window.__fokus });
  if (forst) await s.addInitScript(forst);
  await s.goto(rigg.bas + vag, { waitUntil: 'load', timeout: 60000 });
  return { s, c };
}
const fokus = (s, pa) => s.evaluate(p => { window.__fokus = p; dispatchEvent(new Event(p ? 'focus' : 'blur')) }, pa);
const live = (s, pa) => s.evaluate(p => dispatchEvent(new CustomEvent('vyra-live-tillstand', { detail: { live: p ? 'aktiv' : 'inte aktiv' } })), pa);
// Bildrutor per sekund, i sidan eller i en egen ram.
const takt = (s, ram) => s.evaluate(r => new Promise(k => {
  const w = r ? document.getElementById('__ram').contentWindow : window, t0 = performance.now(); let n = 0;
  const f = () => { n++; if (performance.now() - t0 < 1500) w.requestAnimationFrame(f); else k(n / 1.5) };
  w.requestAnimationFrame(f);
}), !!ram);

test('live i ett annat program: lugn takt även i ramar, eviga animationer står, resten går', { skip, timeout: 90000 }, async () => {
  const { s, c } = await oppna('/studio.html?desktop=1');
  await s.waitForTimeout(3000);
  await s.evaluate(() => new Promise(k => {
    document.head.insertAdjacentHTML('beforeend', '<style>@keyframes pv{to{opacity:.5}}</style>');
    document.body.insertAdjacentHTML('beforeend', '<i id="evig" style="animation:pv 1s infinite"></i><i id="kort" style="animation:pv 30s"></i>');
    const f = document.createElement('iframe'); f.id = '__ram'; f.src = 'assets/gift-fireworks-raketer/widget.html'; f.onload = () => k(); document.body.append(f);
  }));
  const fart = id => s.evaluate(i => document.getElementById(i).getAnimations()[0].playbackRate, id);
  await fokus(s, false);
  const inteLive = await takt(s);
  await live(s, true); await s.waitForTimeout(200);
  const lugn = await takt(s), ram = await takt(s, true);
  assert.ok(inteLive > 25, `utan live ritas som vanligt (${inteLive})`);
  assert.ok(lugn <= 21 && lugn >= 5, `sidan ${lugn} bildrutor per sekund`);
  assert.ok(ram <= 21 && ram >= 5, `ramen ${ram} bildrutor per sekund`);
  assert.equal(await fart('evig'), 0); assert.equal(await fart('kort'), 1, 'en animation med slut rörs inte');
  // En avbruten bildruta körs aldrig.
  assert.equal(await s.evaluate(() => new Promise(k => { let n = 0; cancelAnimationFrame(requestAnimationFrame(() => n++)); setTimeout(() => k(n), 250) })), 0);
  await fokus(s, true);
  assert.ok(await takt(s) > 25, 'full fart direkt när man klickar i VYRA');
  assert.equal(await fart('evig'), 1);
  await fokus(s, false); await live(s, false);
  assert.ok(await takt(s) > 25, 'full fart när liven är slut');
  await c.close();
});

test('sändningen och en vanlig webbläsare dämpas aldrig', { skip, timeout: 90000 }, async () => {
  for (const [vag, ua] of [['/studio.html?overlay=1&demo=1', APPEN], ['/studio.html', APPEN.replace(' Electron/38.0.0', '')]]) {
    const { s, c } = await oppna(vag, ua);
    await fokus(s, false); await live(s, true); await s.waitForTimeout(200);
    assert.equal(await s.evaluate(() => typeof window.VyraLugn), 'undefined', vag);
    assert.ok(await takt(s) > 25, vag); await c.close();
  }
});

test('starten ritar om studion högst en handfull gånger, och yttersta lagret syns', { skip, timeout: 90000 }, async () => {
  const { s, c } = await oppna('/studio.html?desktop=1', APPEN, () => {
    window.__byten = 0;
    document.addEventListener('DOMContentLoaded', () => {
      const v = document.getElementById('view');
      new MutationObserver(l => { if (l.some(m => m.target === v && m.addedNodes.length)) window.__byten++ }).observe(v, { childList: true });
    });
  });
  await s.waitForTimeout(6000);
  const n = await s.evaluate(() => __byten);
  assert.ok(n > 0 && n <= 14, `vyn byttes ${n} gånger under starten`);
  assert.equal(await s.evaluate(() => wh.__vyraYtter >= 1), true);
  await c.close();
});
