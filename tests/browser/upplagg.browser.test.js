'use strict';
// Färdigt upplägg i studion (vyra-upplagg.js): ett klick, allt på sin plats, ett Ångra tar bort allt.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');

const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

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
let skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  server = await servera();
  bas = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});


async function studion(widgets) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await page.goto(`${bas}/studio.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.VyraUpplagg && window.VyraUpplagg.laggTill && window.VyraHistorik && window.VyraApprovedRankings, null, { timeout: 30000 });
  await page.evaluate(async widgets => {
    await window.VyraSessionState.projectLocalSession();
    view = 'editor'; state.widgets = widgets; selected = null; render();
  }, widgets);
  await page.waitForSelector('.upplagg-knapp');
  await page.waitForTimeout(500);
  return { context, page };
}
const valj = async (page, id) => { await page.click('.upplagg-knapp'); await page.click(`[data-upplagg="${id}"]`); await page.waitForTimeout(900) };
const sorter = page => page.evaluate(() => state.widgets.map(w => [w.type, w.upplagg || '']));

test('ett klick lagger allt pa sin plats i alla stilar', { skip, timeout: 120000 }, async () => {
  const { context, page } = await studion([]);
  try {
    // Samma ruta tre gånger i rad: orörda delar byts, så det blir aldrig fler än fyra.
    for (const id of ['neon', 'guld', 'fokus']) {
      await valj(page, id);
      assert.deepEqual(await sorter(page), ['templateTopLike', 'templateTopGift', 'templateTopStreak', 'templateSocialGoal'].map(t => [t, id]));
      const m = await page.evaluate(() => {
        const d = document.querySelector('.canvas').getBoundingClientRect(), G = VyraTikTokLager.GUIDE;
        return state.widgets.map((w, i) => {
          const q = document.querySelector('.canvas [data-id="' + w.id + '"]').getBoundingClientRect(), g = G[i];
          return { x: ((q.left + q.right) / 2 - d.left) / d.width, y: ((q.top + q.bottom) / 2 - d.top) / d.height, g };
        });
      });
      m.forEach((r, i) => assert.ok(r.x > r.g.x && r.x < r.g.x + r.g.b && r.y > r.g.y && r.y < r.g.y + r.g.h, `${id} ${i}: ${JSON.stringify(r)}`));
    }
  } finally { await context.close() }
});

test('kundens egen widget star kvar, och ett Angra tar bort hela upplagget', { skip, timeout: 120000 }, async () => {
  const { context, page } = await studion([{ id: 'min', type: 'templateTopGift', x: 200, y: 110, width: 100 }]);
  try {
    await valj(page, 'guld');
    const w = await page.evaluate(() => state.widgets);
    assert.equal(w.length, 4); assert.deepEqual([w[0].id, w[0].x, w[0].y, w[0].width], ['min', 200, 110, 100]);
    await page.click('.editor-toolbar [data-angra]'); await page.waitForTimeout(500);
    assert.deepEqual(await page.evaluate(() => state.widgets.map(w => w.id)), ['min']);
  } finally { await context.close() }
});

test('i datorformat gar det inte att valja, och rutan sager varfor', { skip, timeout: 120000 }, async () => {
  const { context, page } = await studion([]);
  try {
    await page.evaluate(() => { document.querySelector('.canvas').dataset.layoutFormat = 'desktop'; document.querySelector('.upplagg-knapp').click() }); // i ett steg: en omritning emellan tar bort formatet
    assert.equal(await page.locator('[data-upplagg]:disabled').count(), 5);
    assert.match(await page.textContent('.upplagg-intro'), /Mobil 9:16/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.upplagg-ruta', { state: 'detached', timeout: 5000 });
  } finally { await context.close() }
});

for (const TEMA of ['grekisk', 'kung']) test(TEMA + ': sex widgetar som gar att klicka pa under fyrverkeriet, och ett byte tar bort alla', { skip, timeout: 120000 }, async () => {
  const { context, page } = await studion([]);
  try {
    await valj(page, TEMA);
    assert.deepEqual((await sorter(page)).map(r => r[1]), Array(6).fill(TEMA));
    // Fyrverkeriet tacker hela duken overst: ett klick ska traffa widgeten under, inte fyrverkeriet.
    for (const [krok, typ] of [['.vyra-toplike', 'templateTopLike'], ['.vyra-topgift', 'templateTopGift'], ['.vyra-streak', 'templateTopStreak']]) {
      const p = await page.evaluate(k => { const r = document.querySelector('.canvas ' + k).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 3] }, krok);
      await page.mouse.click(...p); await page.waitForTimeout(400);
      assert.equal(await page.evaluate(() => (state.widgets.find(w => w.id === selected) || {}).type), typ);
    }
    await valj(page, 'neon');
    assert.deepEqual((await sorter(page)).map(r => r[1]), Array(4).fill('neon'));
  } finally { await context.close() }
});
