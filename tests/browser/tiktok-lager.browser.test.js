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
    assert.equal(m.zoner, 5);
    assert.deepEqual(m.skymda, ['s1']);
    assert.deepEqual(m.forslag, ['s1']);
    assert.match(m.rad, /1 widget skyms av TikTok i sändningen/);
    assert.equal(m.knapp, 'Placera rätt');
    assert.deepEqual(m.vaxel, { pa: 'true', av: false });
    // Inget flyttas utan klick.
    assert.deepEqual(m.pos.s1, [60, 520]);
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
    assert.notDeepEqual(m.pos.s1, [60, 520], 'widgeten flyttades inte');
    assert.deepEqual(m.pos.f1, [200, 110], 'den fria widgeten ska sta still');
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
    assert.deepEqual(efter.pos.s1, [60, 520], 'Ångra tog inte tillbaka flytten');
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
    assert.notDeepEqual(m.pos.s1, [60, 520], 'widgeten flyttades inte');
    assert.deepEqual(m.skymda, [], 'den skyms fortfarande');
    // Det SYNLIGA hamnade där rutan stod (förslaget räknar synliga rutor, inte roten).
    const synlig = await page.evaluate(() => {
      const c = document.querySelector('.editor-shell .canvas').getBoundingClientRect(), s = getEditorCanvasScale() || 1;
      let t = Infinity, l = Infinity;
      document.querySelectorAll('.canvas .widget[data-id="s1"] *').forEach(n => {
        if (n.closest('[data-vyra-handle]')) return;
        const r = n.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return;
        t = Math.min(t, r.top); l = Math.min(l, r.left);
      });
      return { x: (l - c.left) / s, y: (t - c.top) / s };
    });
    assert.ok(Math.abs(synlig.x - mal.x) <= 2 && Math.abs(synlig.y - mal.y) <= 2, `${JSON.stringify(synlig)} mot ${mal.x},${mal.y}`);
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

// SOM TTLIVE (David 2026-12-22: "placera inte allt över allt"). Fem widgetar i katalogens storlek:
// de som får plats går till sin sorts plats eller närmast fria, ingen hamnar i en annan, de som inte
// får plats står kvar, och ingen blir mindre än 80 %.
test('fem widgetar: hemmaplatser, ingen krock, inget packas in', { skip, timeout: 120000 }, async () => {
  const FEM = [
    { id: 'a', type: 'templateTopLike', x: 20, y: 20 },
    { id: 'b', type: 'templateTopGift', x: 30, y: 470, width: 170 },
    { id: 'c', type: 'templateTopCoins', x: 200, y: 560 },
    { id: 'd', type: 'templateTopGift', x: 250, y: 330, width: 150 },
    { id: 'e', type: 'templateTopPoints', x: 10, y: 640 },
  ];
  const { context, page } = await editorn(FEM);
  try {
    const fore = await las(page);
    const forslag = await page.evaluate(() => window.VyraTikTokLager.aktuella());
    const stannar = forslag.filter(f => f.ingenPlats).map(f => f.id);
    if (forslag.some(f => !f.ingenPlats)) { await page.click('[data-tiktok-placera]'); await page.waitForTimeout(800); }
    const m = await las(page);
    for (const id of stannar) assert.deepEqual(m.pos[id], fore.pos[id], `${id} flyttades fast den inte fick plats`);
    for (const id of m.skymda) assert.ok(stannar.includes(id), `${id} flyttades men skyms fortfarande`);
    const ut = await page.evaluate(() => {
      const c = document.querySelector('.editor-shell .canvas').getBoundingClientRect(), s = getEditorCanvasScale() || 1;
      const rutor = [...document.querySelectorAll('.canvas .widget[data-id]')].map(el => {
        let u = null;
        el.querySelectorAll('*').forEach(n => {
          if (n.closest('[data-vyra-handle]')) return;
          const r = n.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return;
          u = u ? { l: Math.min(u.l, r.left), t: Math.min(u.t, r.top), r: Math.max(u.r, r.right), b: Math.max(u.b, r.bottom) }
                : { l: r.left, t: r.top, r: r.right, b: r.bottom };
        });
        return { id: el.dataset.id, ...u };
      });
      const krock = [];
      for (let i = 0; i < rutor.length; i++) for (let j = i + 1; j < rutor.length; j++) {
        const a = rutor[i], b = rutor[j];
        const yta = Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) / (s * s);
        if (yta > 16) krock.push(`${a.id}/${b.id}`);
      }
      return { krock, skalor: state.widgets.map(w => Number(w.widgetScale) || 1) };
    });
    // Krock räknas bara mellan widgetar som flyttades: de som står kvar låg där streamern lade dem.
    assert.deepEqual(ut.krock.filter(k => k.split('/').every(id => !stannar.includes(id))), []);
    for (const s of ut.skalor) assert.ok(s >= 0.799, `skala ${s}`);
  } finally { await context.close() }
});

// KRYMPT MEN INTE RITAT (uppmätt 2026-12-22). Podiet, vändkortet och målet ritar sitt innehåll en
// bildruta efter render(). Flytten mätte då bara hörnhandtaget och la podiet på x -343, helt utanför
// duken. Provet kräver att det synliga ligger på duken och att inget skyms efteråt.
const NYCKLAR = Object.keys(require('../fixtures/widget-defaults.snapshot.json'));
for (const type of ['templatePgPodium', 'templatePgStreak', 'templatePgGoal']) {
  test(`${type}: krymps och hamnar pa duken, inte utanfor`, { skip, timeout: 120000 }, async () => {
    const { context, page } = await editorn([]);
    try {
      // Katalogens egen widget, inte bara typen: storleken avgör om den behöver krympas.
      await page.evaluate(async ({ type, nycklar }) => {
        const w = nycklar.map(k => { try { return window.VyraWidgets.create(k) } catch (_) { return null } }).find(x => x && x.type === type);
        Object.assign(w, { id: 'p', x: 40, y: 520 });
        state.widgets = [w]; render();
        await new Promise(r => setTimeout(r, 1500));
      }, { type, nycklar: NYCKLAR });
      const krymps = await page.evaluate(() => window.VyraTikTokLager.aktuella().map(f => f.skala));
      if (type !== 'templatePgStreak') assert.ok(krymps[0] < 1, 'provet kräver att widgeten krymps');
      await page.click('[data-tiktok-placera]');
      await page.waitForTimeout(2000);
      const m = await page.evaluate(() => {
        const c = document.querySelector('.editor-shell .canvas').getBoundingClientRect();
        const r = document.querySelector('.canvas .widget[data-id="p"] .pgw').getBoundingClientRect();
        return { v: r.left - c.left, t: r.top - c.top, h: c.right - r.right, n: c.bottom - r.bottom,
          skyms: window.VyraTikTokLager.aktuella().map(f => f.skyms) };
      });
      for (const k of ['v', 't', 'h', 'n']) assert.ok(m[k] >= -1, `${type} ligger utanför duken: ${JSON.stringify(m)}`);
      assert.deepEqual(m.skyms, []);
    } finally { await context.close() }
  });
}
