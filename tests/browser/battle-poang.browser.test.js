'use strict';
// MATCHPOÄNG I EN RIKTIG CHROME (battle-poang.js): en låtsasbattle genom OBS-länken, från första poängen
// till att widgeten är borta igen, och panelen i studion. Servern härmas med samma ramar som i drift.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const VyraWidgets = require('../../widget-factory.js');

const ROOT = path.join(__dirname, '..', '..'), TOKEN = 'provtoken-battleklot', skip = hoppaOver();
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

function obsRigg(widgets) {
  const mal = { epoch: 1, progress: 0, revision: 1 }, strommar = [];
  const rad = id => ({ overlayId: 'OV-BK', widgetId: id, metric: 'likes', baseline: 0, progress: mal.progress, value: mal.progress, target: 1000, epoch: mal.epoch, revision: String(mal.revision), at: Date.now() });
  const server = http.createServer((req, res) => {
    const u = String(req.url).split('?')[0], json = o => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (u === `/api/overlay-access/${TOKEN}`) return json({ ok: true, overlay: { id: 'OV-BK', version: 2, state: { widgets } }, session: { sessionId: '33333333-3333-4333-8333-333333333333', startedAt: new Date().toISOString() } });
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

test('OBS: en hel match', { skip, timeout: 180000 }, async () => {
  const w = { ...VyraWidgets.create('catalog:vyrapaket:matchpoang'), id: 'bp1' };
  const r = obsRigg([w]), browser = await startaWebblasare({ aktivering: true });
  await new Promise(k => r.server.listen(0, '127.0.0.1', k));
  try {
    const sida = await (await browser.newContext({ viewport: { width: 432, height: 768 } })).newPage(), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.goto(`http://127.0.0.1:${r.server.address().port}/studio.html?overlay=1&access=${TOKEN}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await sida.waitForFunction(() => document.documentElement.dataset.overlayConnection === 'connected' && document.querySelector('.vyra-battlepoang'), null, { timeout: 60000 });
    if (BILD) await sida.addStyleTag({ content: 'html,body{background:linear-gradient(#3a4a63,#8b6a5a)!important}' });
    const opak = () => sida.evaluate(() => Number(getComputedStyle(document.querySelector('.bp-rad')).opacity));
    const tal = () => sida.evaluate(() => [...document.querySelectorAll('.bp-tal')].map(e => e.textContent.replace(/\u00a0/g, '')).join('-'));
    await sida.waitForTimeout(700); assert.equal(await opak(), 0, 'inget syns utanför en match');
    r.skicka('matchpoang', { battleId: 'm1', scoreUs: 0, scoreThem: 0, remainingSec: 300 });
    await sida.waitForFunction(() => Number(getComputedStyle(document.querySelector('.bp-rad')).opacity) === 1);
    r.skicka('matchpoang', { battleId: 'm1', scoreUs: 12480, scoreThem: 9130, remainingSec: 204 });
    await sida.waitForTimeout(2500);
    assert.equal(await tal(), '12480-9130');
    assert.ok(await sida.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.bp-tid b')).fontSize)) >= 23, 'tiden är för liten'); await bild(sida, 'obs-leder');
    // Raden får inte krocka med sig själv: varje tals egen text ska sluta innan nästa börjar.
    const krockar = () => sida.evaluate(() => { const x = [...document.querySelector('.bp-rad').children].map(e => { const t = document.createRange(); t.selectNodeContents(e); return t.getBoundingClientRect(); }), b = document.querySelector('.vyra-battlepoang').getBoundingClientRect();
      return x[0].right > x[1].left || x[1].right > x[2].left || x[0].left < b.left - 8 || x[2].right > b.right + 8; });
    for (const stil of ['ljus', 'klocka', 'streck', 'mork']) {
      await sida.evaluate(s => { const r = document.querySelector('.vyra-battlepoang'); r.className = r.className.replace(/bp-stil-\w+/, 'bp-stil-' + s); }, stil);
      assert.equal(await krockar(), false, stil);
    }
    assert.equal(await sida.evaluate(() => getComputedStyle(document.querySelector('.vyra-battlepoang')).backgroundColor), 'rgba(0, 0, 0, 0)');
    r.skicka('matchpoang', { battleId: 'm1', scoreUs: 1234567890, scoreThem: 987654321, remainingSec: 68 }); await sida.waitForTimeout(3000);
    assert.equal(await krockar(), false, 'miljardtal får plats');
    await bild(sida, 'obs-sista');
    r.skicka('live', { id: 'b1', type: 'battle', battleId: 'm1', battleStatus: 'ended', at: Date.now() });
    await sida.waitForTimeout(1000); assert.equal(await opak(), 1, 'resultatet står kvar');
    await sida.waitForFunction(() => Number(getComputedStyle(document.querySelector('.bp-rad')).opacity) === 0, null, { timeout: 15000 });
    assert.deepEqual(fel, []);
  } finally { await browser.close(); r.strommar.forEach(s => s.end()); r.server.close(); }
});

test('studion: skapa ur katalogen, testa, byt färg och göm tiden', { skip, timeout: 180000 }, async () => {
  const rigg = await servera(), browser = await startaWebblasare();
  try {
    const sida = await browser.newPage({ viewport: { width: 1440, height: 900 } }), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.goto(`${rigg.bas}/studio.html?desktop=1`, { waitUntil: 'load', timeout: 90000 });
    await sida.waitForFunction(() => window.VyraBattlePoang && window.VyraPanelregister && window.VyraSessionState, null, { timeout: 60000 });
    await sida.evaluate(() => { state.widgets = []; view = 'overlay'; selected = null; window.render(); }); await sida.waitForTimeout(1500);
    const kat = await sida.evaluate(() => ({ kat: !!document.querySelector('.widget-catalog'), antal: document.querySelectorAll('[data-bpf-skapa]').length }));
    assert.deepEqual(kat, { kat: true, antal: 1 });
    await sida.evaluate(() => document.querySelector('[data-bpf-skapa]').click());
    assert.equal(await sida.evaluate(() => state.widgets.map(w => w.type).join()), 'templateBattleScore');
    await sida.evaluate(() => { const w = Object.assign(window.VyraWidgets.create('catalog:vyrapaket:matchpoang'), { id: 'bp1' }); state.widgets = [w]; view = 'editor'; selected = 'bp1'; window.render(); });
    await sida.waitForSelector('#bpfVi', { state: 'attached', timeout: 20000 }); await sida.waitForTimeout(1500);
    assert.deepEqual(await sida.evaluate(() => [...document.querySelectorAll('.property-group')].filter(g => g.offsetHeight && !g.querySelector('input,button,select,small')).map(g => g.textContent.trim())), [], 'inga tomma rubriker');
    await bild(sida, 'studion');
    await sida.evaluate(() => document.querySelector('#bpfTesta').click()); await sida.waitForTimeout(3500);
    assert.notEqual(await sida.evaluate(() => document.querySelector('.bp-tid').textContent), '3:24', 'provmatchen kör');
    await sida.evaluate(() => { const f = document.querySelector('#bpfVi'); f.value = '#00c878'; f.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.equal(await sida.evaluate(() => document.querySelector('.vyra-battlepoang').style.getPropertyValue('--bp-vi')), '#00c878');
    assert.equal(await sida.evaluate(() => state.widgets[0].bpfVi), '#00c878');
    const valj = (id, v) => sida.evaluate(([id, v]) => { const s = document.querySelector(id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
    for (const stil of ['ljus', 'klocka', 'streck', 'mork']) { await valj('#bpfTidStil', stil); await sida.waitForSelector('.vyra-battlepoang.bp-stil-' + stil, { timeout: 5000 }); }
    await valj('#bpfVisa', 'de'); await sida.waitForSelector('.vyra-battlepoang.bp-bara-de', { timeout: 5000 });
    assert.equal(await sida.evaluate(() => { const r = document.querySelector('.vyra-battlepoang.bp-bara-de'); return r.querySelector('.bp-vi').offsetWidth + '/' + (r.querySelector('.bp-de').offsetWidth > 0); }), '0/true');
    assert.deepEqual(fel, []);
  } finally { await browser.close(); await rigg.stang?.(); }
});

test('OBS: bara motståndarens poäng, utan tid, och dimman', { skip, timeout: 120000 }, async () => {
  const w = { ...VyraWidgets.create('catalog:vyrapaket:matchpoang'), id: 'bp2', bpfVisa: 'de', bpfTidStil: 'ingen', bpfDimma: true };
  const r = obsRigg([w]), browser = await startaWebblasare({ aktivering: true });
  await new Promise(k => r.server.listen(0, '127.0.0.1', k));
  try {
    const sida = await (await browser.newContext({ viewport: { width: 432, height: 768 } })).newPage();
    await sida.goto(`http://127.0.0.1:${r.server.address().port}/studio.html?overlay=1&access=${TOKEN}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sida.waitForFunction(() => document.documentElement.dataset.overlayConnection === 'connected' && document.querySelector('.vyra-battlepoang'), null, { timeout: 60000 });
    if (BILD) await sida.addStyleTag({ content: 'html,body{background:linear-gradient(#3a4a63,#8b6a5a)!important}' });
    const lage = () => sida.evaluate(() => { const syns = q => { const e = document.querySelector(q), s = getComputedStyle(e); return s.display !== 'none' && s.visibility === 'visible' && Number(s.opacity) > .9 && e.getBoundingClientRect().width > 0; };
      const d = document.querySelector('.bp-tal.bp-de').getBoundingClientRect(), m = document.querySelector('.bp-dimma span').getBoundingClientRect();
      return { vi: syns('.bp-vi'), tid: syns('.bp-tid'), dimma: syns('.bp-dimma'), tal: document.querySelector('.bp-de').textContent.replace(/\u00a0/g, ' '), farg: getComputedStyle(document.querySelector('.bp-de')).color, ord: [getComputedStyle(document.querySelector('.bp-dimma span')).color, getComputedStyle(document.querySelector('.bp-dimma span')).fontSize].join(' '), under: m.top >= d.bottom - 6, mitt: Math.abs((d.left + d.right) / 2 - (m.left + m.right) / 2) < 12 }; });
    const skicka = async o => { r.skicka('matchpoang', { battleId: 'm1', scoreUs: 5000, scoreThem: 0, remainingSec: 30, ...o }); await sida.waitForTimeout(2200); return lage(); };
    let l = await skicka({ scoreThem: 4000 }); assert.deepEqual([l.vi, l.tid, l.dimma, l.tal, l.farg], [false, false, false, '4 000', 'rgb(255, 64, 64)']); await bild(sida, 'dimma-utan');
    l = await skicka({ mistSec: 20, mistScore: 5200, mistOld: false }); assert.deepEqual(l, { vi: false, tid: false, dimma: true, tal: '5 200', farg: 'rgb(255, 64, 64)', ord: 'rgb(255, 255, 255) 17px', under: true, mitt: true }); await bild(sida, 'dimma-pa');
    l = await skicka({ mistSec: 18, mistScore: 5200, mistOld: true }); assert.equal(l.farg, 'rgb(167, 163, 173)'); await bild(sida, 'dimma-gra');
  } finally { await browser.close(); r.server.closeAllConnections?.(); r.server.close(); }
});

test('studion: reglaget och Ingen tid går att välja och sparas', { skip, timeout: 120000 }, async () => {
  const browser = await startaWebblasare(), rigg = await servera({ backend: true });
  try {
    const s = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage(), fragor = [];
    await s.route('**/api/battle*', x => { fragor.push(x.request().url()); return x.fulfill({ json: { ok: true, battle: true } }); });
    await s.goto(rigg.bas + '/studio.html', { waitUntil: 'load' });
    await s.waitForFunction(() => window.VyraBattlePoang && window.VyraWidgets, null, { timeout: 30000 }); await s.waitForTimeout(1500);
    await s.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); const w = VyraWidgets.create('catalog:vyrapaket:matchpoang'); state.widgets.push(w); selected = w.id; view = 'editor'; save(); render(); });
    await s.waitForSelector('#bpfDimma', { state: 'attached' }); assert.equal(await s.isChecked('#bpfDimma'), false, 'avstängt från början'); assert.equal(fragor.filter(u => /dimma=1/.test(u)).length, 0);
    await s.evaluate(() => { const satt = (id, v) => { const e = document.querySelector(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change')); }; satt('#bpfVisa', 'de'); satt('#bpfSiffror', 'bred'); satt('#bpfTidStil', 'ingen'); satt('#bpfDimma', true); });
    await s.waitForTimeout(600);
    assert.deepEqual(await s.evaluate(() => { const w = state.widgets.find(x => x.type === 'templateBattleScore'); return [w.bpfVisa, w.bpfSiffror, w.bpfTidStil, w.bpfDimma, document.querySelector('#bpfDimma').checked]; }), ['de', 'bred', 'ingen', true, true]);
    assert.ok(await s.evaluate(() => ['#bpfDimma', '#bpfDimmaInfo', '#bpfSiffror'].every(q => document.querySelector(q).getClientRects().length)), 'reglaget syns i panelen');
    assert.ok(fragor.some(u => /dimma=1/.test(u)), 'appen får veta att poängen behövs');
    await s.evaluate(() => document.querySelector('#bpfDimma').scrollIntoView({ block: 'center' })); await bild(s, 'dimma-panel');
  } finally { await browser.close(); await rigg.stang(); }
});

test('OBS: breda siffror ryms i widgeten, även sju siffror, och dimman står under', { skip, timeout: 120000 }, async () => {
  const w = { ...VyraWidgets.create('catalog:vyrapaket:matchpoang'), id: 'bp3', bpfVisa: 'de', bpfTidStil: 'ingen', bpfSiffror: 'bred', bpfDimma: true };
  const r = obsRigg([w]), browser = await startaWebblasare({ aktivering: true });
  await new Promise(k => r.server.listen(0, '127.0.0.1', k));
  try {
    const sida = await (await browser.newContext({ viewport: { width: 432, height: 768 } })).newPage();
    await sida.goto(`http://127.0.0.1:${r.server.address().port}/studio.html?overlay=1&access=${TOKEN}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sida.waitForFunction(() => document.documentElement.dataset.overlayConnection === 'connected' && document.querySelector('.vyra-battlepoang'), null, { timeout: 60000 });
    if (BILD) await sida.addStyleTag({ content: 'html,body{background:repeating-linear-gradient(105deg,#ffe9b8 0 14px,#e8703a 14px 30px,#7a2d5e 30px 52px)!important}' });
    for (const tal of [950, 24350, 1234567]) {
      r.skicka('matchpoang', { battleId: 'm1', scoreUs: 5000, scoreThem: 0, remainingSec: 30, mistSec: 25, mistScore: tal, mistOld: false }); await sida.waitForTimeout(3000);
      const m = await sida.evaluate(() => { const q = x => document.querySelector(x).getBoundingClientRect(), d = q('.bp-tal.bp-de'), o = q('.bp-dimma span'), v = q('.vyra-battlepoang'); return { txt: document.querySelector('.bp-de').textContent.replace(/\D/g, ''), inne: d.left >= v.left - 1 && d.right <= v.right + 1, under: o.top >= d.bottom - 12, mitt: Math.abs(d.left + d.right - o.left - o.right) < 24, farg: getComputedStyle(document.querySelector('.bp-de')).color }; });
      assert.deepEqual(m, { txt: String(tal), inne: true, under: true, mitt: true, farg: 'rgb(255, 255, 255)' }, String(tal));
      await bild(sida, 'bred-' + tal);
    }
  } finally { await browser.close(); r.server.closeAllConnections?.(); r.server.close(); }
});
