'use strict';
// TikTok-lagret i studion (vyra-tiktok-lager.js, David 2026-12-22): TikToks ytor ovanpå widgetarna och
// de rekommenderade platserna som en svag guide bakom dem. Inget flyttar, varnar eller tar klick.
// Aldrig i sändningen, och bara i Mobil 9:16.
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


// Top Gift följer sin width (se snapp-provet). y=520 lägger den under kommentarerna; FRI står
// innanför kanterna (9 %) och under profilraden (12 %).
const SKYMD = { id: 's1', type: 'templateTopGift', x: 60, y: 520, width: 110 };
const FRI = { id: 'f1', type: 'templateTopGift', x: 200, y: 110, width: 100 };

async function editorn(widgets, vy = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport: vy });
  await context.addInitScript(() => { try { localStorage.removeItem('vyra-editor-tiktok-lager') } catch (_) {} });
  const page = await context.newPage();
  await page.goto(`${bas}/studio.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.render === 'function' && window.VyraTikTokLager, null, { timeout: 20000 });
  await page.evaluate(async widgets => {
    await window.VyraSessionState.projectLocalSession();
    view = 'editor'; state.widgets = widgets; selected = null;
    render(); if (typeof bind === 'function') bind();
    await new Promise(r => setTimeout(r, 700));
  }, widgets);
  return { context, page };
}

const las = page => page.evaluate(() => ({
  lager: !!document.querySelector('.editor-shell .canvas [data-tiktok-lager]'),
  zoner: document.querySelectorAll('.editor-shell .canvas .tiktok-zon-ruta').length,
  guide: [...document.querySelectorAll('.canvas .tiktok-guide-ruta span')].map(n => n.textContent),
  tvang: document.querySelectorAll('[data-tiktok-forslag],[data-tiktok-rad],[data-tiktok-skymd],[data-tiktok-placera]').length,
  vaxel: (() => { const k = document.querySelector('[data-tiktok-vaxel]');
    return k ? { pa: k.getAttribute('aria-pressed'), av: k.disabled } : null })(),
  pos: Object.fromEntries(state.widgets.map(w => [w.id, [w.x, w.y]])),
}));

test('guiden syns svagt bakom widgetarna, och inget varnar eller flyttar', { skip, timeout: 120000 }, async () => {
  const { context, page } = await editorn([SKYMD, FRI]);
  try {
    const m = await las(page);
    assert.equal(m.lager, true, 'TikTok-lagret ritades inte');
    assert.equal(m.zoner, 5);
    assert.deepEqual(m.guide, ['Top Like + Top Coins', 'Top Gift', 'Top Streak', 'Likemål']);
    assert.equal(m.tvang, 0, 'en widget under kommentarerna ska inte ge knappar eller varningar');
    assert.deepEqual(m.pos, { s1: [60, 520], f1: [200, 110] }, 'inget flyttas');
    const lagen = await page.evaluate(() => {
      const g = document.querySelector('[data-tiktok-guide]'), w = document.querySelector('.canvas .widget[data-id="s1"]');
      return { klick: getComputedStyle(g).pointerEvents, klickLager: getComputedStyle(document.querySelector('[data-tiktok-lager]')).pointerEvents,
        bakom: !!(g.compareDocumentPosition(w) & Node.DOCUMENT_POSITION_FOLLOWING), zg: +getComputedStyle(g).zIndex, zw: +getComputedStyle(w).zIndex || 0 };
    });
    assert.equal(lagen.klick, 'none'); assert.equal(lagen.klickLager, 'none');
    assert.ok(lagen.bakom && lagen.zg <= lagen.zw, JSON.stringify(lagen));
  } finally { await context.close() }
});

test('en widget dras fritt och stannar dar den slapps, aven under kommentarerna', { skip, timeout: 120000 }, async () => {
  const { context, page } = await editorn([FRI]);
  try {
    const r = await page.evaluate(() => { const b = document.querySelector('.canvas .widget[data-id="f1"]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } });
    await page.mouse.move(r.x, r.y); await page.mouse.down();
    await page.mouse.move(r.x - 60, r.y + 150, { steps: 8 }); await page.mouse.move(r.x - 90, r.y + 300, { steps: 8 }); await page.mouse.up();
    await page.waitForTimeout(600);
    const m = await las(page);
    assert.ok(m.pos.f1[1] > 300, `widgeten foljde inte med: ${m.pos.f1}`);
    await page.evaluate(() => render()); await page.waitForTimeout(400);
    const efter = await las(page);
    assert.deepEqual(efter.pos.f1, m.pos.f1, 'widgeten flyttades efter att den slapptes');
    assert.equal(efter.tvang, 0);
  } finally { await context.close() }
});

test('vaxeln stanger av lagret och det haller over en omladdning', { skip, timeout: 120000 }, async () => {
  const { context, page } = await editorn([SKYMD]);
  try {
    await page.click('[data-tiktok-vaxel]');
    await page.waitForTimeout(200);
    let m = await las(page);
    assert.equal(m.lager, false); assert.deepEqual(m.guide, []);
    assert.equal(m.vaxel.pa, 'false');
    assert.equal(await page.evaluate(() => localStorage.getItem('vyra-editor-tiktok-lager')), 'false');
  } finally { await context.close() }
});

test('i Dator 16:9 finns inget lager och vaxeln ar avstangd', { skip, timeout: 120000 }, async () => {
  const { context, page } = await editorn([SKYMD]);
  try {
    await page.click('[data-format="widescreen"]');
    await page.waitForTimeout(500);
    const m = await las(page);
    assert.equal(m.lager, false); assert.deepEqual(m.guide, []);
    assert.equal(m.vaxel.av, true);
  } finally { await context.close() }
});

test('i overlay-utdata ritas varken lager eller guide', { skip, timeout: 90000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1080, height: 1920 } });
  const page = await context.newPage();
  try {
    await page.goto(`${bas}/studio.html?overlay=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.render === 'function', null, { timeout: 20000 });
    const m = await page.evaluate(async w => {
      state.widgets = [w]; render(); if (typeof bind === 'function') bind();
      await new Promise(r => setTimeout(r, 500));
      return { overlay: document.documentElement.classList.contains('overlay-output'),
        n: document.querySelectorAll('[data-tiktok-lager],[data-tiktok-guide]').length };
    }, SKYMD);
    assert.equal(m.overlay, true);
    assert.equal(m.n, 0, 'TikTok-lagret hamnade i sandningen');
  } finally { await context.close() }
});
