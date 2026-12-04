'use strict';
// "MVP" OCH NAMNET STAR RAKT I ALLA DESIGNER (David 2026-12-03/04: "gör MVP rak i alla designer").
//
// Kursiv text kom tillbaka styckevis: forst Georgia i Rosegold/Royal/Diamond Elite, sedan system-ui
// i Inferno, Storm och Dragon Fire. Provet gar igenom VARJE stil och ram som katalogen har
// (VyraWidgets.variants), ritar den i studion och laser beraknad font-style pa varje element som
// bar text. Pa koden fore 70d8e486 fangar det exakt Inferno, Storm och Dragon Fire.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.json': 'application/json', '.woff2': 'font/woff2' };

function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
    const fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) {
      res.writeHead(404); res.end('nej'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

let server, browser, bas;
let skip = hoppaOver();          // maste vara let: node:test laser { skip } vid registrering

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den');
  server = await servera();
  bas = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});

test('ingen Battle MVP-stil eller ram ritar kursiv text', { skip, timeout: 180000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
    await page.goto(`${bas}/studio.html?open=layout`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => typeof window.VyraWidgets?.create === 'function' && typeof window.render === 'function',
      null, { timeout: 60000, polling: 100 });
    await page.waitForTimeout(800);
    const fall = await page.evaluate(() => [
      ...Object.keys(VyraWidgets.variants('battlemvp.style')).map(k => ['style', k]),
      ...Object.keys(VyraWidgets.variants('battlemvp.frame')).map(k => ['frame', k])]);
    assert.ok(fall.length >= 10, 'katalogen ska ha minst tio stilar och ramar, fick ' + fall.length);
    const fel = [];
    for (const [typ, k] of fall) {
      const r = await page.evaluate(async ([typ, k]) => {
        state.widgets.length = 0;
        const w = Object.assign(VyraWidgets.create('catalog:battlemvp:inferno'), { id: 'mvprak', x: 40, y: 40 });
        delete w.hidden;
        if (typ === 'frame') w.mvpFrame = k; else { delete w.mvpFrame; w.mvpStyle = k; }
        state.widgets.push(w); selected = w.id; render();
        await new Promise(r => setTimeout(r, 400));
        const el = document.querySelector('.canvas > [data-id="mvprak"]');
        if (!el) return null;
        const kursiva = [];
        let texter = 0;
        for (const e of el.querySelectorAll('*')) {
          const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
          if (!t) continue;
          texter++;
          if (getComputedStyle(e).fontStyle !== 'normal') kursiva.push(t);
        }
        return { kursiva, texter };
      }, [typ, k]);
      if (!r) { fel.push(`${typ}:${k} ritades inte`); continue; }
      if (!r.texter) fel.push(`${typ}:${k} ritade ingen text alls`);
      if (r.kursiva.length) fel.push(`${typ}:${k}: kursivt "${r.kursiva.join('", "')}"`);
    }
    assert.deepEqual(fel, [], 'kursiv text i Battle MVP:\n  ' + fel.join('\n  '));
  } finally { await page.close(); }
});
