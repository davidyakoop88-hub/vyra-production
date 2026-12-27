'use strict';
// DET GAMLA SKALET FÅR ALDRIG SYNAS I APPEN (David 2026-12-27: "varför när appen startar kommer upp den gamla versionen").
// Appens startruta täcker bara första visningen. Efter en inloggning byter det redan synliga fönstret till den lokala
// studion, och då syntes grundvyn ur studio.js tills studio-natt.js och overview-premium.js laddats.
// Provet läser av varje bildruta: syns gamla översikten medan inget täcke ligger på är det fel.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
const APPEN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) vyra-desktop/1.2.15 Chrome/140.0.0.0 Electron/38.0.0 Safari/537.36';
let browser, rigg;
test.before(async () => { if (skip) return; browser = await startaWebblasare(); rigg = await servera({ backend: true }) });
test.after(async () => { await browser?.close(); await rigg?.stang() });

async function matt(vag, userAgent, segt = 0) {
  const c = await browser.newContext({ userAgent, viewport: { width: 1360, height: 860 } }), s = await c.newPage();
  if (segt) await s.route(/studio-natt\.js|overview-premium\.js/, async r => { await new Promise(k => setTimeout(k, segt)); await r.continue().catch(() => {}) });
  await s.addInitScript(() => {
    window.__p = { gamla: 0, tackt: 0 };
    const las = () => {
      const t = document.documentElement && document.documentElement.classList.contains('studio-laddar');
      if (t) __p.tackt++;
      else if (/Live-engagemang/.test(document.getElementById('view')?.textContent || '')) __p.gamla++;
      requestAnimationFrame(las);
    };
    requestAnimationFrame(las);
  });
  await s.goto(rigg.bas + vag, { waitUntil: 'load', timeout: 60000 });
  return { s, c };
}
const ritad = s => s.waitForFunction(() => window.VyraNatt && window.VyraPremiumHome && !/Live-engagemang/.test(document.getElementById('view').textContent), null, { timeout: 40000 });

test('appen: gamla översikten syns inte i en enda bildruta, och täcket försvinner', { skip, timeout: 90000 }, async () => {
  const { s, c } = await matt('/studio.html?desktop=1', APPEN, 1500);
  await ritad(s);
  await s.waitForFunction(() => !document.documentElement.classList.contains('studio-laddar'), null, { timeout: 5000 });
  const p = await s.evaluate(() => __p);
  assert.equal(p.gamla, 0, `gamla skalet syntes i ${p.gamla} bildrutor`);
  assert.ok(p.tackt > 0, 'kontroll: täcket låg på');
  await c.close();
});
test('sändningen och en vanlig webbläsare får inget täcke', { skip, timeout: 90000 }, async () => {
  for (const [vag, ua] of [['/studio.html?overlay=1&demo=1', APPEN], ['/studio.html', APPEN.replace(' Electron/38.0.0', '')]]) {
    const { s, c } = await matt(vag, ua);
    assert.equal((await s.evaluate(() => __p)).tackt, 0, vag); await c.close();
  }
});
