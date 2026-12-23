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
