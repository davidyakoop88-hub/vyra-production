'use strict';
// STARTSIDANS TELEFON (landing-telefon.js, David 2026-12-01: "lägger vi våra widget i den video ska
// förklara allt där").
//
// Telefonen laddar VYRA:s riktiga overlay i demoläge och skickar händelser dit. Provet kör det som en
// besökare gör: öppnar startsidan, väntar tills telefonen är redo, trycker "Prova själv → Lion" — och
// läser sedan i demoramen att VYRA:s widgetar räknade gåvan (topplistan får @du, Senaste gåvogivare
// visar Lion). Dessutom: chatten skriver på besökarens språk, och vid reducerad rörelse stiger inga
// hjärtan.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..'), { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.mp4': 'video/mp4', '.ico': 'image/x-icon' };
function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html', fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end('nej'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}
let server, browser, bas, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webblasaren kunde inte starta'); server = await servera(); bas = `http://127.0.0.1:${server.address().port}`; });
test.after(async () => { if (browser) await browser.close(); if (server) await new Promise(r => server.close(r)); });

async function oppna(opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: opt.lugn ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  // Ingen riktig server bakom: inloggningskollen och TikToks video får svara tomt.
  await page.route(/\/api\/|tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto(`${bas}/index.html${opt.sok || ''}`, { waitUntil: 'load' });
  await page.waitForSelector('[data-telefon].telefon-redo', { timeout: 40000 });
  return { ctx, page, fel };
}

test('"Prova själv → Lion" når VYRA:s riktiga widgetar i telefonen', { skip, timeout: 90000 }, async () => {
  const { ctx, page, fel } = await oppna({ lugn: true });
  try {
    await page.click('[data-telefon-gava-knapp="Lion"]');
    const demo = page.frame({ url: /demo=1/ });
    assert.ok(demo, 'demoramen laddades inte');
    await demo.waitForFunction(() => /du/.test(document.querySelector('.templatePgPodium')?.textContent || '')
      && /lion/i.test(document.querySelector('.last-x-widget')?.textContent || ''), null, { timeout: 15000, polling: 100 });
    const chatt = await page.evaluate(() => document.querySelector('[data-telefon-chatt]').textContent);
    assert.match(chatt, /@du skickade Lion/);
    assert.deepEqual(fel, []);
  } finally { await ctx.close() }
});

test('vid reducerad rörelse stiger inga hjärtan och heron spelar inte av sig själv', { skip, timeout: 60000 }, async () => {
  const { ctx, page } = await oppna({ lugn: true });
  try {
    await page.waitForTimeout(3500);
    const m = await page.evaluate(() => ({ hjartan: document.querySelectorAll('[data-telefon-hjartan] i').length,
      lejon: /skickade Lion/.test(document.querySelector('[data-telefon-chatt]').textContent) }));
    assert.equal(m.hjartan, 0, 'hjärtan stiger trots reducerad rörelse');
    assert.equal(m.lejon, false, 'heron spelade av sig själv trots reducerad rörelse');
  } finally { await ctx.close() }
});

test('chatten i telefonen skriver på engelska när sidan är på engelska', { skip, timeout: 60000 }, async () => {
  const { ctx, page } = await oppna({ lugn: true, sok: '?lang=en' });
  try {
    await page.click('[data-telefon-gava-knapp="Rose"]');
    await page.waitForTimeout(2500);
    const chatt = await page.evaluate(() => document.querySelector('[data-telefon-chatt]').textContent);
    assert.match(chatt, /@du sent Rose ×5/);
    assert.doesNotMatch(chatt, /[åäöÅÄÖ]/, `svensk text i den engelska chatten: ${chatt}`);
  } finally { await ctx.close() }
});
