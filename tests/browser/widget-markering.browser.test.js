'use strict';
// MARKERINGEN PA DUKEN (widget-markering.js), matt i riktig Chrome. Felen uppmattes 2026-12-02 i
// studion med Playwright, Top Gift (premium neon) under Top Like (basic-v2):
//
//   1. Med Top Gift vald flyttade ett drag i overlappet Top Like; selected stod kvar pa Top Gift.
//   2. Den undre gick inte att na pa duken (nu: Alt-klick, runt).
//   3. Piltangenterna gjorde ingenting.
//   4. Den valda kunde ligga dold under andra (nu: overst i editorn, aldrig i state eller OBS).
//   5. X/Y visade w.x fast rotens zoom flyttar den till w.x * zoom (20 %: X=120, synligt 24 px).
//   6. En hog widget langre ner hade s/sw/se utanfor arbetsytans synliga del.
//
// "FORE" I PROVET ar samma sida med widget-markering.js blockerad i natet — exakt koden fore
// fixen. Sa bevisas att positionen for en sparad widget med Storlek 50 % ar pixelidentisk med
// och utan filen, i editorn och i overlay-utgangen.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { seedaStudioState } = require('../helpers/seed-studio-state.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

// Overlayn som OBS ser den: en sparad Top Gift med Storlek 50 %, via atkomstvagen.
const TOKEN = 'markering-prov-token';
const OVERLAY_STATE = { widgets: [{ id: 'sk1', type: 'templateTopGift', topGiftDesign: 'premium-neon', x: 120, y: 160, width: 340, widgetScale: 0.5, layer: 1 }] };

function servera() {
  const server = http.createServer((req, res) => {
    const u = String(req.url || '').split('?')[0];
    if (u === `/api/overlay-access/${TOKEN}`) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, overlay: { id: 'OV-MARK', version: 1, state: OVERLAY_STATE } }));
      return;
    }
    if (u === `/api/overlay-access/${TOKEN}/events/stream`) {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' });
      res.write(': hej\n\n');
      return;
    }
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
const skip = hoppaOver();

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

async function oppna({ utanFix = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
  if (utanFix) await page.route(/widget-markering\.js/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto(`${bas}/studio.html?open=layout`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!document.querySelector('.editor-shell .canvas'), null, { timeout: 30000, polling: 100 });
  if (!utanFix) await page.waitForFunction(() => !!window.VyraMarkering, null, { timeout: 15000, polling: 100 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.VyraSessionState?.projectLocalSession?.());
  return page;
}

const ruta = (page, id) => page.evaluate(id => {
  const r = document.querySelector(`.editor-shell .canvas .widget[data-id="${id}"]`).getBoundingClientRect();
  return { l: r.left, t: r.top, r: r.right, b: r.bottom };
}, id);
const lage = (page, id) => page.evaluate(id => { const w = state.widgets.find(x => x.id === id); return { x: w.x, y: w.y }; }, id);

// Topp Gift under Top Like, med ett ordentligt overlapp. Positionerna sats efter seedningen, sa
// passningen av nya widgetar inte flyttar dem.
async function overlapp(page, valj) {
  const ids = await seedaStudioState(page, ['catalog:topgift:premium:neon', 'catalog:toplike:basic-v2'], { valj: null });
  await page.evaluate(([ids, valj]) => {
    const [a, c] = ids.map(id => state.widgets.find(w => w.id === id));
    a.x = 100; a.y = 120; a.widgetScale = 1; c.x = 150; c.y = 160; c.widgetScale = 1;
    selected = valj == null ? null : ids[valj];
    save(); render();
    const wa = document.querySelector('.editor-shell .workarea'); if (wa) wa.scrollTop = 0;
  }, [ids, valj]);
  await page.waitForTimeout(700);
  return ids;
}
async function mittIOverlappet(page, [a, c]) {
  const A = await ruta(page, a), C = await ruta(page, c);
  return [Math.round((Math.max(A.l, C.l) + Math.min(A.r, C.r)) / 2), Math.round((Math.max(A.t, C.t) + Math.min(A.b, C.b)) / 2)];
}
async function dra(page, x, y, dx, dy) {
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(x + dx * i / 12, y + dy * i / 12); await page.waitForTimeout(16); }
  await page.mouse.up(); await page.waitForTimeout(400);
}

test('1: ett drag inom den valdas ram drar den valda, aven under en annan; utanfor ramen den oversta', { skip, timeout: 90000 }, async () => {
  const page = await oppna();
  try {
    const [gift, like] = await overlapp(page, 0);
    const [ox, oy] = await mittIOverlappet(page, [gift, like]);
    const g0 = await lage(page, gift), l0 = await lage(page, like);
    await dra(page, ox, oy, 0, 120);
    const g1 = await lage(page, gift), l1 = await lage(page, like);
    assert.deepEqual(l1, l0, `Top Like ligger over men ar inte vald — den far inte flytta sig: ${JSON.stringify([l0, l1])}`);
    assert.ok(g1.y - g0.y > 60, `Top Gift (vald) ska foljа draget: ${JSON.stringify([g0, g1])}`);
    assert.equal(await page.evaluate(() => selected), gift, 'markeringen star kvar pa den som drogs');

    // Utanfor den valdas ram: som forut, den oversta under pekaren.
    const G = await ruta(page, gift), L = await ruta(page, like);
    // Top Likes del till hoger om Top Gifts ram, i hojd med Top Like och inom arbetsytan.
    const ux = Math.round((G.r + L.r) / 2), uy = Math.round(L.t + 40);
    const traff = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.canvas .widget[data-id]')?.dataset.id, [ux, uy]);
    assert.ok(ux > G.r + 4 && traff === like, `forutsattning: en punkt pa Top Like utanfor Top Gifts ram: ${JSON.stringify({ ux, uy, G, L, traff })}`);
    const l2 = await lage(page, like), g2 = await lage(page, gift);
    await dra(page, ux, uy, -40, 0);
    const l3 = await lage(page, like);
    assert.ok(l3.x < l2.x - 15, `utanfor ramen drar den widget som ligger dar: ${JSON.stringify({ l2, l3 })}`);
    assert.deepEqual(await lage(page, gift), g2);
  } finally { await page.close(); }
});

test('2 + 4: Alt-klick gar ner genom stapeln; den valda ritas overst utan att state andras', { skip, timeout: 90000 }, async () => {
  const page = await oppna();
  try {
    const ids = await overlapp(page, null);
    const [gift, like] = ids;
    const ordning = await page.evaluate(() => state.widgets.map(w => w.id + ':' + (w.layer || 1)).join(','));
    const toppen = async () => { const [x, y] = await mittIOverlappet(page, ids);
      return page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('.canvas .widget[data-id]')?.dataset.id, [x, y]); };
    assert.equal(await toppen(), like, 'forutsattning: Top Like ligger overst');

    const altKlick = async () => { const [x, y] = await mittIOverlappet(page, ids);
      await page.keyboard.down('Alt'); await page.mouse.click(x, y); await page.keyboard.up('Alt'); await page.waitForTimeout(500);
      return page.evaluate(() => selected); };
    assert.equal(await altKlick(), gift, 'Alt-klick valjer den under den oversta');
    assert.equal(await toppen(), gift, 'den valda ritas overst i editorn');
    assert.equal(await altKlick(), like, 'nasta Alt-klick gar runt till den oversta');
    assert.equal(await altKlick(), gift);
    assert.equal(await page.evaluate(() => state.widgets.map(w => w.id + ':' + (w.layer || 1)).join(',')), ordning,
      'hojningen ar bara utseende: ordningen och w.layer ar orarda');

    await page.evaluate(() => { selected = null; render(); }); await page.waitForTimeout(400);
    assert.equal(await toppen(), like, 'utan markering galler lagerordningen igen');

    // Ett eget lagerval pa den valda maste synas: hojningen viker, annars hade Lager-faltet och
    // ▲▼ inte gjort nagonting synligt pa den markerade widgeten (panel-krav: "utan synlig verkan").
    await page.evaluate(id => { selected = id; render(); }, like); await page.waitForTimeout(400);
    assert.equal(await toppen(), like);
    // Som Lager-faltet: den valdas w.layer andras (1 -> 2), och den andra ligger hogre (3).
    await page.evaluate(([l, g]) => { const L = state.widgets.find(w => w.id === l), G = state.widgets.find(w => w.id === g);
      G.layer = (Number(L.layer) || 1) + 2; L.layer = (Number(L.layer) || 1) + 1; save(); render(); }, [like, gift]);
    await page.waitForTimeout(400);
    assert.equal(await toppen(), gift, 'den valda lagd bakom med Lager: den ligger bakom');
    await page.evaluate(id => { selected = id; render(); }, gift); await page.waitForTimeout(400);
    await page.evaluate(id => { selected = id; render(); }, like); await page.waitForTimeout(400);
    assert.equal(await toppen(), like, 'en ny markering hojs igen');
  } finally { await page.close(); }
});

// X och Y ligger under Avancerat sedan 2026-12-27.
const oppnaAvancerat = page => page.evaluate(() => { const b = document.querySelector('.editor-shell [data-pr-avancerat][aria-expanded="false"]'); if (b) b.click(); });

test('3: piltangenterna flyttar 1 px / 10 px i dukens px, via angra, men inte i falt eller pa en last widget', { skip, timeout: 90000 }, async () => {
  const page = await oppna();
  try {
    const [gift] = await overlapp(page, 0);
    await page.evaluate(() => document.activeElement?.blur?.());
    const k = await page.evaluate(() => getEditorCanvasScale());
    const r0 = await ruta(page, gift), p0 = await lage(page, gift);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowDown');
    await page.waitForTimeout(200);
    const r1 = await ruta(page, gift), p1 = await lage(page, gift);
    assert.ok(Math.abs((r1.l - r0.l) / k - 1) < 0.05, `hoger = 1 px: ${(r1.l - r0.l) / k}`);
    assert.ok(Math.abs((r1.t - r0.t) / k - 10) < 0.05, `Skift+ned = 10 px: ${(r1.t - r0.t) / k}`);
    assert.deepEqual(p1, { x: p0.x + 1, y: p0.y + 10 });

    // Angra: samma historik som draget (save() noterar).
    await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
    assert.deepEqual(await lage(page, gift), { x: p0.x + 1, y: p0.y }, 'angra tar tillbaka det senaste steget');

    // I ett falt: pilen hor till faltet.
    const fore = await lage(page, gift);
    await oppnaAvancerat(page);
    await page.focus('.editor-shell .properties #propY');
    await page.keyboard.press('ArrowLeft');
    await page.evaluate(() => document.activeElement?.blur?.());
    assert.equal((await lage(page, gift)).x, fore.x, 'fokus i ett falt: ingen knuff');

    // Ctrl+pil ar fortfarande lagerordningen (widget-ordning.js), ingen knuff.
    const lager = await page.evaluate(id => state.widgets.find(w => w.id === id).layer || 1, gift);
    await page.keyboard.press('Control+ArrowUp'); await page.waitForTimeout(300);
    assert.equal((await lage(page, gift)).y, fore.y, 'Ctrl+upp knuffar inte');
    assert.ok(await page.evaluate(([id, l]) => (state.widgets.find(w => w.id === id).layer || 1) > l, [gift, lager]), 'Ctrl+upp flyttar fram');

    // Last widget: ingenting.
    await page.evaluate(id => { state.widgets.find(w => w.id === id).locked = true; save(); render(); }, gift);
    await page.waitForTimeout(300);
    const last = await lage(page, gift);
    await page.keyboard.press('ArrowRight');
    assert.deepEqual(await lage(page, gift), last, 'en last widget knuffas aldrig');
  } finally { await page.close(); }
});

// Positionen for en sparad widget med Storlek 50 %, relativt duken och i dukens px.
const platsI = (page, sel) => page.evaluate(sel => {
  const el = document.querySelector(sel), duk = el.closest('.canvas');
  const r = el.getBoundingClientRect(), d = duk.getBoundingClientRect();
  const k = d.width / duk.offsetWidth;
  return { x: (r.left - d.left) / k, y: (r.top - d.top) / k, b: r.width / k, h: r.height / k };
}, sel);

test('5: X/Y visar synliga px for en skalad widget och sparade lagen flyttar sig inte en pixel', { skip, timeout: 120000 }, async () => {
  const sparad = async page => {
    const [id] = await seedaStudioState(page, 'catalog:topgift:premium:neon');
    await page.evaluate(id => { const w = state.widgets.find(x => x.id === id); w.x = 120; w.y = 160; w.widgetScale = 0.5; selected = id; save(); render(); }, id);
    await page.waitForTimeout(800);
    return id;
  };
  const fore = await oppna({ utanFix: true });
  let platsFore;
  try {
    const id = await sparad(fore);
    platsFore = await platsI(fore, `.editor-shell .canvas .widget[data-id="${id}"]`);
  } finally { await fore.close(); }

  const page = await oppna();
  try {
    const id = await sparad(page);
    const plats = await platsI(page, `.editor-shell .canvas .widget[data-id="${id}"]`);
    for (const k of ['x', 'y', 'b', 'h']) assert.ok(Math.abs(plats[k] - platsFore[k]) < 0.01, `${k}: ${plats[k]} med fixen, ${platsFore[k]} utan`);
    assert.ok(Math.abs(plats.x - 60) < 0.6 && Math.abs(plats.y - 80) < 0.6, `x=120, y=160 vid 50 % star pa (60, 80): ${JSON.stringify(plats)}`);
    assert.deepEqual(await lage(page, id), { x: 120, y: 160 }, 'datamodellen ar orord');

    const falt = () => page.evaluate(() => [document.querySelector('.editor-shell .properties #propX').value, document.querySelector('.editor-shell .properties #propY').value]);
    assert.deepEqual(await falt(), ['60', '80'], 'X/Y visar dar widgeten syns');

    await oppnaAvancerat(page);
    await page.fill('.editor-shell .properties #propX', '30');
    await page.press('.editor-shell .properties #propX', 'Tab');
    await page.waitForTimeout(600);
    assert.equal((await lage(page, id)).x, 60, 'X=30 vid 50 % lagras som 60');
    assert.equal(await page.evaluate(id => state.widgets.find(w => w.id === id).widgetScale, id), 0.5);
    const efter = await platsI(page, `.editor-shell .canvas .widget[data-id="${id}"]`);
    assert.ok(Math.abs(efter.x - 30) < 0.6, `widgeten star dar faltet sager: ${efter.x}`);
    assert.equal((await falt())[0], '30');
  } finally { await page.close(); }

  // OBS-utgangen: samma sparade widget, med och utan filen. Filen laddas inte dar alls.
  const overlay = async utanFix => {
    const sida = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    try {
      await sida.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
      if (utanFix) await sida.route(/widget-markering\.js/, r => r.fulfill({ status: 404, body: '' }));
      const hamtad = [];
      sida.on('request', r => { if (/widget-markering\.js/.test(r.url())) hamtad.push(r.url()); });
      await sida.goto(`${bas}/studio.html?overlay=1&access=${TOKEN}`, { waitUntil: 'load' });
      await sida.waitForFunction(() => !!document.querySelector('[data-id="sk1"]'), null, { timeout: 30000 });
      await sida.waitForTimeout(1500);
      const p = await platsI(sida, '[data-id="sk1"]');
      const stil = await sida.evaluate(() => !!document.getElementById('vyra-markering-stil'));
      return { p, stil, hamtad: hamtad.length };
    } finally { await sida.close(); }
  };
  const o0 = await overlay(true), o1 = await overlay(false);
  for (const k of ['x', 'y', 'b', 'h']) assert.ok(Math.abs(o1.p[k] - o0.p[k]) < 0.01, `overlay ${k}: ${o1.p[k]} med fixen, ${o0.p[k]} utan`);
  assert.equal(o1.stil, false, 'ingen hojningsregel i overlayn');
  assert.equal(o1.hamtad, 0, 'filen hamtas inte ens i overlay-laget');
});

test('6: en ny markering vars handtag ligger utanfor arbetsytan rullas i bild — en gang', { skip, timeout: 90000 }, async () => {
  const page = await oppna();
  try {
    const [id] = await seedaStudioState(page, 'catalog:toplike:basic-v2', { valj: null });
    await page.evaluate(id => {
      const w = state.widgets.find(x => x.id === id); w.x = 120; w.y = 260; w.widgetScale = 1;
      selected = null; save(); render();
      document.querySelector('.editor-shell .workarea').scrollTop = 0;
    }, id);
    await page.waitForTimeout(500);
    const matt = () => page.evaluate(id => {
      const wa = document.querySelector('.editor-shell .workarea'), r = wa.getBoundingClientRect();
      const h = document.querySelector(`.canvas .widget[data-id="${id}"] [data-vyra-handle="s"]`).getBoundingClientRect();
      return { scrollTop: wa.scrollTop, handtagTopp: h.top, ytaBotten: r.top + wa.clientTop + wa.clientHeight };
    }, id);
    await page.evaluate(id => { selected = id; render(); }, id);
    await page.waitForTimeout(600);
    const m = await matt();
    assert.ok(m.scrollTop > 0, `arbetsytan ska ha rullats: ${JSON.stringify(m)}`);
    assert.ok(m.handtagTopp < m.ytaBotten, `s-handtaget ska synas: ${JSON.stringify(m)}`);

    // Rullningen overlever en omritning (render() bygger om .workarea fran scrollTop 0).
    await page.evaluate(() => render()); await page.waitForTimeout(300);
    assert.equal((await matt()).scrollTop, m.scrollTop, 'en omritning med samma val lamnar arbetsytan dar den var');

    // En gang per markering: anvandaren rullar tillbaka, en omritning med samma val rullar inte igen.
    await page.evaluate(() => { document.querySelector('.editor-shell .workarea').scrollTop = 0; render(); });
    await page.waitForTimeout(500);
    assert.equal((await matt()).scrollTop, 0, 'samma markering rullas inte om');
  } finally { await page.close(); }
});
