'use strict';
// TikTok-lagret i studion (vyra-tiktok-lager.js, David 2026-12-22): TikToks egna ytor visas ovanpå
// duken, en widget som skyms markeras, förslaget visas som en streckad ruta och flyttar bara vid
// klick. Ångra ska ta tillbaka flytten. Aldrig i sändningen, och bara i Mobil 9:16.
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


// Top Gift följer sin width (se snapp-provet). y=520 lägger den under kommentarerna.
const SKYMD = { id: 's1', type: 'templateTopGift', x: 30, y: 520, width: 160 };
const FRI = { id: 'f1', type: 'templateTopGift', x: 250, y: 110, width: 160 };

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
  zoner: document.querySelectorAll('.editor-shell .canvas .tiktok-zon').length,
  skymda: [...document.querySelectorAll('.canvas .widget[data-skyms-av-tiktok]')].map(n => n.dataset.id),
  forslag: [...document.querySelectorAll('[data-tiktok-forslag]')].map(n => n.getAttribute('data-tiktok-forslag')),
  rad: document.querySelector('[data-tiktok-rad] p')?.textContent || null,
  knapp: document.querySelector('[data-tiktok-placera]')?.textContent || null,
  vaxel: (() => { const k = document.querySelector('[data-tiktok-vaxel]');
    return k ? { pa: k.getAttribute('aria-pressed'), av: k.disabled } : null })(),
  pos: Object.fromEntries(state.widgets.map(w => [w.id, [w.x, w.y]])),
}));

test('lagret visas, den skymda markeras och far ett forslag, den fria far inget', { skip, timeout: 120000 }, async () => {
  const { context, page } = await editorn([SKYMD, FRI]);
  try {
    const m = await las(page);
    assert.equal(m.lager, true, 'TikTok-lagret ritades inte');
    assert.equal(m.zoner, 4);
    assert.deepEqual(m.skymda, ['s1']);
    assert.deepEqual(m.forslag, ['s1']);
    assert.match(m.rad, /1 widget skyms av TikTok/);
    assert.equal(m.knapp, 'Placera rätt');
    assert.deepEqual(m.vaxel, { pa: 'true', av: false });
    // Inget flyttas utan klick.
    assert.deepEqual(m.pos.s1, [30, 520]);
    // Lagret tar inga klick: widgeten under ska ga att ta tag i.
    const pe = await page.evaluate(() => getComputedStyle(document.querySelector('[data-tiktok-lager]')).pointerEvents);
    assert.equal(pe, 'none');
  } finally { await context.close() }
});

test('Placera ratt flyttar till en fri plats, och Angra tar tillbaka det', { skip, timeout: 120000 }, async () => {
  const { context, page } = await editorn([SKYMD, FRI]);
  try {
    await page.click('[data-tiktok-placera]');
    await page.waitForTimeout(500);
    const m = await las(page);
    assert.notDeepEqual(m.pos.s1, [30, 520], 'widgeten flyttades inte');
    assert.deepEqual(m.pos.f1, [250, 110], 'den fria widgeten ska sta still');
    assert.deepEqual(m.skymda, [], 'den skyms fortfarande efter flytten');
    assert.equal(m.rad, null, 'raden ska forsvinna nar inget skyms');
    // Flytten krockar inte med den fria widgeten.
    const krock = await page.evaluate(() => {
      const r = id => document.querySelector(`.canvas .widget[data-id="${id}"]`).getBoundingClientRect();
      const a = r('s1'), b = r('f1');
      return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
        Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    });
    assert.equal(krock, 0);
    await page.evaluate(() => document.querySelector('.editor-toolbar [data-angra]').click());
    await page.waitForTimeout(500);
    const efter = await las(page);
    assert.deepEqual(efter.pos.s1, [30, 520], 'Ångra tog inte tillbaka flytten');
  } finally { await context.close() }
});

test('klick pa den streckade rutan flyttar just den widgeten', { skip, timeout: 120000 }, async () => {
  const { context, page } = await editorn([SKYMD]);
  try {
    await page.waitForSelector('[data-tiktok-forslag="s1"] button');
    const mal = await page.evaluate(() => window.VyraTikTokLager.aktuella()[0]);
    await page.click('[data-tiktok-forslag="s1"] button');
    await page.waitForTimeout(500);
    const m = await las(page);
    assert.deepEqual(m.pos.s1, [mal.x, mal.y]);
  } finally { await context.close() }
});

test('vaxeln stanger av lagret och det haller over en omladdning', { skip, timeout: 120000 }, async () => {
  const { context, page } = await editorn([SKYMD]);
  try {
    await page.click('[data-tiktok-vaxel]');
    await page.waitForTimeout(200);
    let m = await las(page);
    assert.equal(m.lager, false); assert.deepEqual(m.forslag, []); assert.equal(m.rad, null);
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
    assert.equal(m.lager, false); assert.deepEqual(m.forslag, []);
    assert.equal(m.vaxel.av, true);
  } finally { await context.close() }
});

test('i overlay-utdata ritas varken lager, forslag eller rad', { skip, timeout: 90000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1080, height: 1920 } });
  const page = await context.newPage();
  try {
    await page.goto(`${bas}/studio.html?overlay=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.render === 'function', null, { timeout: 20000 });
    const m = await page.evaluate(async w => {
      state.widgets = [w]; render(); if (typeof bind === 'function') bind();
      await new Promise(r => setTimeout(r, 500));
      return { overlay: document.documentElement.classList.contains('overlay-output'),
        n: document.querySelectorAll('[data-tiktok-lager],[data-tiktok-forslag],[data-tiktok-rad],[data-tiktok-skymd],[data-skyms-av-tiktok]').length };
    }, SKYMD);
    assert.equal(m.overlay, true);
    assert.equal(m.n, 0, 'TikTok-lagret hamnade i sandningen');
  } finally { await context.close() }
});
