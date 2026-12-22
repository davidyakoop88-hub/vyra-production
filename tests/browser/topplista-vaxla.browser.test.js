'use strict';
// VÄXLA MELLAN LISTOR (David 2026-12-22): en topplista ska kunna växla mellan Top Like och Top Coins,
// valet ska stå överst i Innehåll och personen ska själv skriva hur många sekunder varje lista visas.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
let server, browser, bas;
const skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  server = http.createServer((req, res) => {
    const fil = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''));
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  bas = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) { server.closeAllConnections(); await new Promise(r => server.close(r)); }
});

async function valj(nyckel) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await page.goto(`${bas}/studio.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.render === 'function' && window.VyraWidgets, null, { timeout: 20000 });
  await page.evaluate(async nyckel => {
    await window.VyraSessionState.projectLocalSession();
    const w = Object.assign(window.VyraWidgets.create(nyckel), { id: 'v', x: 60, y: 120 });
    view = 'editor'; state.widgets = [w]; selected = 'v'; render(); if (typeof bind === 'function') bind();
  }, nyckel);
  await page.waitForSelector('[data-panelram-sektion="2"] #rankingCycle', { state: 'attached', timeout: 15000 });
  return { context, page };
}
const w = page => page.evaluate(() => { const x = state.widgets[0]; return { pa: !!x.rankingCycle, likes: x.cycleLikes, coins: x.cycleCoins, points: x.cyclePoints, sek: x.cycleSeconds } });

for (const nyckel of ['catalog:toplike:voltage', 'catalog:toplike:ljusring', 'catalog:ranking:templateTopCoins:celestial', 'catalog:ranking:templateTopPoints:violet']) {
  test(`${nyckel}: valet star overst, egen tid gar att skriva, och listan vaxlar`, { skip, timeout: 120000 }, async () => {
    const { context, page } = await valj(nyckel);
    try {
      const forst = await page.evaluate(() => document.querySelector('[data-panelram-sektion="2"]').querySelector('input,select').id);
      assert.equal(forst, 'rankingCycle', 'valet ska sta overst i Innehall');
      await page.check('#rankingCycle'); await page.waitForTimeout(600);
      let m = await w(page);
      assert.equal(m.pa, true);
      assert.equal(m.points, nyckel.includes('TopPoints'), 'hjartan och mynt fran borjan, poang bara for poanglistan');
      for (const [skrivet, sparat] of [['45', 45], ['1', 2], ['9999', 600], ['2', 2]]) {
        await page.fill('#cycleSeconds', skrivet); await page.dispatchEvent('#cycleSeconds', 'change'); await page.waitForTimeout(400);
        m = await w(page); assert.equal(m.sek, sparat, `skrev ${skrivet}`);
      }
      const sett = await page.evaluate(async () => { const s = new Set(); for (let i = 0; i < 30; i++) { await new Promise(r => setTimeout(r, 250)); const c = document.querySelector('.canvas .widget[data-id="v"]')?.dataset.cycleMode; if (c) s.add(c) } return [...s] });
      assert.ok(sett.includes('likes') && sett.includes('coins'), `listan vaxlade inte: ${sett}`);
    } finally { await context.close() }
  });
}
