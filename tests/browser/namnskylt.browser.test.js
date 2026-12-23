'use strict';
// NAMNSKYLT I EN RIKTIG CHROME (namnskylt.js): inträden genom OBS-länken, alla tre stilarna med långa namn,
// och panelen i studion. Servern härmas med samma ramar som i drift.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const VyraWidgets = require('../../widget-factory.js');

const ROOT = path.join(__dirname, '..', '..'), TOKEN = 'provtoken-namnskylt', skip = hoppaOver();
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

function obsRigg(widgets) {
  const mal = { epoch: 1, progress: 0, revision: 1 }, strommar = [];
  const rad = id => ({ overlayId: 'OV-NS', widgetId: id, metric: 'likes', baseline: 0, progress: mal.progress, value: mal.progress, target: 1000, epoch: mal.epoch, revision: String(mal.revision), at: Date.now() });
  const server = http.createServer((req, res) => {
    const u = String(req.url).split('?')[0], json = o => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (u === `/api/overlay-access/${TOKEN}`) return json({ ok: true, overlay: { id: 'OV-NS', version: 2, state: { widgets } }, session: { sessionId: '33333333-3333-4333-8333-333333333333', startedAt: new Date().toISOString() } });
    if (u === `/api/overlay-access/${TOKEN}/goals`) return json({ ok: true, goals: widgets.map(w => rad(w.id)) });
    if (u === `/api/overlay-access/${TOKEN}/events/stream`) {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' }); res.write(': hej\n\n'); strommar.push(res);
      req.on('close', () => { const i = strommar.indexOf(res); if (i >= 0) strommar.splice(i, 1); }); return;
    }
    const fil = path.join(ROOT, decodeURIComponent(u));
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res);
  });
  const skicka = (typ, d) => { for (const s of strommar) s.write(`event: ${typ}\n${typ === 'live' ? 'id: ' + Date.now() + '-0\n' : ''}data: ${JSON.stringify(d)}\n\n`); };
  return { server, skicka, strommar };
}

const BILD = process.env.BILDMAPP;
const bild = (sida, namn) => BILD ? sida.screenshot({ path: path.join(BILD, namn + '.png') }) : null;

// Texterna får inte krocka med varandra eller sticka ut ur skylten.
const granska = sida => sida.evaluate(() => {
  // Lagerlistan har en liten kopia: den stora är den på duken.
  const s = [...document.querySelectorAll('.vyra-namnskylt svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; if (!s) return 'ingen skylt';
  const ruta = q => { const e = s.querySelector(q); return e && e.getBoundingClientRect(); };
  const n = ruta('.ns-namn'), r = ruta('.ns-roll'), b = ruta('.ns-bild'), yta = s.getBoundingClientRect();
  if (r && n.right > r.left + 1) return `namnet går in i märket (${n.right} > ${r.left})`;
  if (n.left < b.left + b.width * .6) return 'namnet ligger under bilden';
  if ((r || n).right > yta.right) return 'skylten går utanför sin ruta';
  return '';
});
const vid = (sida, ms) => sida.evaluate(ms => [...document.querySelectorAll('.vyra-namnskylt svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0].getAnimations({ subtree: true }).forEach(a => { a.pause(); a.currentTime = ms; }), ms);

test('OBS: inträden blir skyltar, viktigast först, och sedan är det tomt', { skip, timeout: 180000 }, async () => {
  const w = { ...VyraWidgets.create('catalog:vyrapaket:namnskylt'), id: 'ns1', nspSekunder: 3 };
  const r = obsRigg([w]), browser = await startaWebblasare({ aktivering: true });
  await new Promise(k => r.server.listen(0, '127.0.0.1', k));
  try {
    const sida = await (await browser.newContext({ viewport: { width: 432, height: 768 } })).newPage(), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.goto(`http://127.0.0.1:${r.server.address().port}/studio.html?overlay=1&access=${TOKEN}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await sida.waitForFunction(() => document.documentElement.dataset.overlayConnection === 'connected' && document.querySelector('.vyra-namnskylt'), null, { timeout: 60000 });
    if (BILD) await sida.addStyleTag({ content: 'html,body{background:linear-gradient(#3a4a63,#8b6a5a)!important}' });
    const namn = () => sida.evaluate(() => document.querySelector('.vyra-namnskylt .ns-namn')?.textContent || '');
    await sida.waitForTimeout(500); assert.equal(await namn(), '', 'inget syns innan någon kommit in');
    r.skicka('live', { id: 'e1', type: 'member', username: 'vanlig', name: 'Vanlig', at: Date.now() });
    r.skicka('live', { id: 'e2', type: 'member', username: 'robin', name: 'Robin', fanClubLevel: 5, at: Date.now() });
    r.skicka('live', { id: 'e3', type: 'member', username: 'lina', name: 'Lina', fanClubLevel: 30, at: Date.now() });
    r.skicka('live', { id: 'e4', type: 'superfan', username: 'lina', name: 'Lina', fanClubLevel: 30, at: Date.now() });
    await sida.waitForFunction(() => document.querySelector('.vyra-namnskylt .ns-namn')?.textContent === 'Lina', null, { timeout: 8000, polling: 50 });
    assert.equal(await sida.evaluate(() => document.querySelector('.ns-roll text').textContent), 'Superfan');
    assert.ok(await sida.evaluate(() => { const e = document.querySelector('.vyra-namnskylt'), c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && c.opacity !== '0' && e.getBoundingClientRect().width > 300; }), 'skylten syns från första personen');
    // En omritning mitt i skylten får inte börja om från början.
    await sida.waitForTimeout(900);
    const fore = await sida.evaluate(() => document.querySelector('.ns-bild').getAnimations()[0].currentTime);
    const efter = await sida.evaluate(() => { document.querySelector('.ns-scen').textContent = ''; delete document.querySelector('.ns-scen').dataset.sig; window.VyraNamnskylt.tick(); return document.querySelector('.ns-bild').getAnimations()[0].currentTime; });
    assert.ok(efter >= fore && efter < fore + 1500, `omritningen hoppade från ${fore} till ${efter}`);
    // Jämn rörelse: hur många rutor webbläsaren hinner med per sekund medan skylten rör sig.
    await sida.waitForFunction(() => document.querySelector('.vyra-namnskylt .ns-namn')?.textContent === 'Robin', null, { timeout: 12000, polling: 50 });
    const fps = await sida.evaluate(() => new Promise(k => { let n = 0; const s = performance.now(); (function f() { n++; const d = performance.now() - s; d < 1500 ? requestAnimationFrame(f) : k(Math.round(n * 1000 / d)); })(); }));
    console.log('rutor per sekund:', fps); assert.ok(fps >= 20, 'rörelsen hackar: ' + fps);
    await sida.waitForFunction(() => !document.querySelector('.vyra-namnskylt svg'), null, { timeout: 12000 });
    assert.deepEqual(fel, []);
  } finally { await browser.close(); r.strommar.forEach(s => s.end()); r.server.close(); }
});

test('studion: skapa ur katalogen, tre stilar, långa namn, färger och val', { skip, timeout: 180000 }, async () => {
  const rigg = await servera(), browser = await startaWebblasare();
  try {
    const sida = await browser.newPage({ viewport: { width: 1440, height: 1100 } }), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.goto(`${rigg.bas}/studio.html?desktop=1`, { waitUntil: 'load', timeout: 90000 });
    await sida.waitForFunction(() => window.VyraNamnskylt && window.VyraPanelregister && window.VyraSessionState, null, { timeout: 60000 });
    await sida.evaluate(() => { state.widgets = []; view = 'overlay'; selected = null; window.render(); }); await sida.waitForTimeout(1500);
    assert.equal(await sida.evaluate(() => document.querySelectorAll('[data-nsp-skapa]').length), 1);
    await sida.evaluate(() => document.querySelector('[data-nsp-skapa]').click());
    assert.equal(await sida.evaluate(() => state.widgets.map(w => w.type).join()), 'templateNameplate');
    await sida.evaluate(() => { const w = Object.assign(window.VyraWidgets.create('catalog:vyrapaket:namnskylt'), { id: 'ns1', y: 200 }); state.widgets = [w]; view = 'editor'; selected = 'ns1'; window.render(); });
    await sida.waitForSelector('#nspStil', { state: 'attached', timeout: 20000 }); await sida.waitForTimeout(1500);
    assert.deepEqual(await sida.evaluate(() => [...document.querySelectorAll('.property-group')].filter(g => g.offsetHeight && !g.querySelector('input,button,select,small')).map(g => g.textContent.trim())), [], 'inga tomma rubriker');
    await bild(sida, 'studion');
    const andra = (id, v, ev = 'change') => sida.evaluate(([id, v, ev]) => { const s = document.querySelector(id); if (typeof v === 'boolean') s.checked = v; else s.value = v; s.dispatchEvent(new Event(ev, { bubbles: true })); }, [id, v, ev]);
    for (const stil of ['sned', 'valkommen', 'neon']) {
      await andra('#nspStil', stil); assert.equal(await sida.evaluate(() => state.widgets[0].nspStil), stil); assert.equal(await granska(sida), '', stil + ' exemplet');
      for (const [namn, d] of [['Bo', { isModerator: true }], ['Alexandra_med_ett_jättelångt_namn', { fanClubLevel: 8 }], ['WWWWWWWWWWWWWWWWWWWWWWWW', { isModerator: true }], ['محمد 🌹 花子', { fanClubLevel: 8 }]]) {
        await sida.evaluate(([namn, d, stil]) => { window.VyraNamnskylt.testa({ id: 'ns1', nspSuperfan: false, nspPren: false, nspMod: false, nspFan: false }); window.VyraNamnskylt.taHandelse({ type: 'member', username: stil + namn, name: namn, ...d }, Date.now() - 1000); window.VyraNamnskylt.tick(); }, [namn, d, stil]);
        await vid(sida, 2700); assert.equal(await granska(sida), '', `${stil}: ${namn}`); if (BILD) await sida.locator('.vyra-namnskylt.selected').last().screenshot({ path: path.join(BILD, `${stil}-${namn.slice(0, 2).replace(/\W/g, 'x')}.png`) });
      }
    }
    await andra('#nspFargSuperfan', '#00c878', 'input'); await andra('#nspMod', false); await andra('#nspAlla', true); await andra('#nspText', 'har landat', 'input'); await andra('#nspSekunder', '99');
    assert.deepEqual(await sida.evaluate(() => { const w = state.widgets[0]; return [w.nspFargSuperfan, w.nspMod, w.nspAlla, w.nspText, w.nspSekunder]; }), ['#00c878', false, true, 'har landat', 12]);
    await sida.evaluate(() => document.querySelector('#nspTesta').click());
    await sida.waitForFunction(() => document.querySelector('.vyra-namnskylt .ns-text')?.textContent === 'har landat', null, { timeout: 5000 });
    assert.ok(await sida.evaluate(() => document.querySelector('.vyra-namnskylt svg').outerHTML.includes('#00c878')), 'färgen används');
    assert.deepEqual(fel, []);
  } finally { await browser.close(); await rigg.stang?.(); }
});
