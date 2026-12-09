'use strict';
// GALLERIET OCH NYTT VISAR WIDGETARNA SOM DE ÄR (David 2026-12-09).
//
// 1. "varför de har inte bilder hur ska man veta vad detta är": Kulrace stod tomt i galleriet. Miniatyren ligger i
//    en shadow root (overlay-preview.js), och kulrace.js letade bara efter sina dukar i document. Provet kräver att
//    scenens duk har ritade bildpunkter.
// 2. "varför en rör på sig och de andra still": Hjärtfontänens portalmodeller (design 2–6) var en stillbild på
//    scenen; bara den klassiska rörde sig. Provet kräver att varje designs duk ändras mellan två ögonblick.
// 3. Nytt på Hem: ett chattspel står kvar ett helt lopp (studio-meny.js `visas`), inte Hems vanliga 9 s.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..'), { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.webm': 'video/webm' };
function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''), fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end('nej'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}
let server, browser, bas, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webblasaren kunde inte starta'); server = await servera(); bas = `http://127.0.0.1:${server.address().port}`; });
test.after(async () => { if (browser) await browser.close(); if (server) await new Promise(r => server.close(r)); });

async function oppnaGalleriet() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  await page.goto(`${bas}/studio.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.render === 'function' && !!window.VyraSessionState && !!window.VyraKatalogScen && typeof window.owgRenderCardThumb === 'function', null, { timeout: 30000, polling: 100 });
  await page.evaluate(async () => {
    await window.VyraSessionState.projectLocalSession();
    let forra = -1;
    for (let t = 0; t < 40; t++) {
      view = 'overlay'; selected = null; render(); bind(); await new Promise(r => setTimeout(r, 250));
      const n = document.querySelectorAll('.widget-catalog [data-catalog-key]').length;
      if (n > 100 && n === forra) break; forra = n;
    }
    await new Promise(r => setTimeout(r, 400));
  });
  return { page, fel };
}
const valjFamilj = (page, namn) => page.evaluate(async namn => {
  const b = [...document.querySelectorAll('[data-kat-familj]')].find(x => window.VyraKatalogScen.familjenamn(x.dataset.katFamilj) === namn);
  if (!b) return false;
  b.click();
  document.querySelector('.overlay-widget-gallery').scrollIntoView({ block: 'start' });
  await new Promise(r => setTimeout(r, 1500));
  return true;
}, namn);
// Scenens duk (i miniatyrens shadow root): antal ritade bildpunkter och ett fingeravtryck.
const scenDuk = (page, sel) => page.evaluate(sel => {
  const t = document.querySelector('.kat-scen .kat-scen-kort .owg-thumb');
  const c = t && (t.shadowRoot || t).querySelector(sel);
  if (!c || !c.width || !c.height) return null;
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let ritade = 0, avtryck = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 0) ritade++;
  for (let i = 0; i < d.length; i += 53) avtryck = (avtryck * 31 + d[i]) | 0;
  return { ritade, avtryck, yta: c.width * c.height };
}, sel);

test('Kulrace ritar sin bana i galleriet', { skip, timeout: 120000 }, async () => {
  const { page, fel } = await oppnaGalleriet();
  try {
    assert.ok(await valjFamilj(page, 'Kulrace'), 'familjen Kulrace finns i galleriet');
    await page.waitForTimeout(1200);
    const d = await scenDuk(page, 'canvas.kr-duk');
    assert.ok(d, 'scenen har Kulracets duk');
    assert.ok(d.ritade > d.yta * 0.3, `Kulrace stod tomt på scenen: ${d.ritade} av ${d.yta} bildpunkter ritade`);
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

test('Hjärtfontänens alla designer rör sig på scenen', { skip, timeout: 150000 }, async () => {
  const { page, fel } = await oppnaGalleriet();
  try {
    assert.ok(await valjFamilj(page, 'Hjärtfontän'), 'familjen Hjärtfontän finns i galleriet');
    const antal = await page.evaluate(() => +((document.querySelector('.kat-scen-raknare').textContent.match(/av (\d+)/) || [])[1] || 0));
    assert.ok(antal >= 6, 'Hjärtfontän har sex designer, fick ' + antal);
    const stilla = [];
    for (let i = 0; i < antal; i++) {
      await page.waitForTimeout(1500);
      const portal = await page.evaluate(() => !!document.querySelector('.kat-scen .kat-scen-kort .owg-thumb')?.shadowRoot?.querySelector('canvas.lfp-duk'));
      if (portal) {
        const a = await scenDuk(page, 'canvas.lfp-duk');
        await page.waitForTimeout(500);
        const b = await scenDuk(page, 'canvas.lfp-duk');
        if (!a || !b || a.avtryck === b.avtryck || b.ritade === 0) stilla.push('design ' + (i + 1));
      }
      await page.click('.kat-scen .kat-scen-fram');
    }
    assert.deepEqual(stilla, [], 'de här designerna stod stilla på scenen');
    // Stoppas när scenen lämnar familjen: ingen kopia blir kvar och ritas i onödan.
    await valjFamilj(page, 'Kulrace');
    await page.waitForTimeout(800);
    assert.deepEqual(await page.evaluate(() => window.VyraLikePortal.provade()), [], 'scenens fontän ska stoppas när familjen byts');
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

test('Nytt på Hem: chattspelet står kvar ett helt lopp', { skip, timeout: 150000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  try {
    await page.goto(`${bas}/studio.html`, { waitUntil: 'load' });
    await page.waitForSelector('#view .hem-nytt', { timeout: 60000 });
    await page.evaluate(() => document.querySelector('#view .hem-nytt').scrollIntoView({ block: 'center' }));
    await page.waitForFunction(() => {
      const f = document.querySelector('#view [data-hem-nytt-ram]');
      return !!(f && f.contentWindow && f.contentWindow.VyraDemo && f.contentWindow.VyraDemo.widgets.length);
    }, null, { timeout: 45000 });
    const lista = await page.$$eval('#view [data-hem-nytt-val]', l => l.map(b => b.querySelector('b').textContent));
    const i = lista.indexOf('Kulrace');
    assert.ok(i >= 0, 'Kulrace ska finnas bland nyheterna på Hem: ' + lista.join(', '));
    await page.click(`#view [data-hem-nytt-val="${i}"]`);
    await page.waitForTimeout(12000);
    assert.equal(await page.$eval('#view [data-hem-nytt-namn]', e => e.textContent), 'Kulrace', 'Hem bytte nyhet mitt i loppet');
    const fas = await page.evaluate(() => {
      const f = document.querySelector('#view [data-hem-nytt-ram]'), W = f.contentWindow;
      const w = W.VyraDemo.widgets[0], el = f.contentDocument.querySelector('.canvas > .widget');
      return { fas: W.VyraKulrace.fas(w, Date.now()).fas, synlig: !!el && !el.classList.contains('widget-hidden') };
    });
    assert.ok(fas.synlig, 'Kulrace ska synas i rutan');
    assert.equal(fas.fas, 'lopp', 'efter 12 s ska loppet vara igång');
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});
