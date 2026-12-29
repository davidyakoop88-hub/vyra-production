'use strict';
// LAGTAVLAN I EN RIKTIG CHROME (lagtavla.js): en låtsad 2 mot 2 genom OBS-länken, och panelen i studion.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const VyraWidgets = require('../../widget-factory.js');

const ROOT = path.join(__dirname, '..', '..'), TOKEN = 'provtoken-lagtavla', skip = hoppaOver();
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

function obsRigg(widgets) {
  const strommar = [];
  const server = http.createServer((req, res) => {
    const u = String(req.url).split('?')[0], json = o => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (u === `/api/overlay-access/${TOKEN}`) return json({ ok: true, overlay: { id: 'OV-LT', version: 2, state: { widgets } }, session: { sessionId: '33333333-3333-4333-8333-333333333333', startedAt: new Date().toISOString() } });
    if (u === `/api/overlay-access/${TOKEN}/goals`) return json({ ok: true, goals: [] });
    if (u === `/api/overlay-access/${TOKEN}/events/stream`) {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' }); res.write(': hej\n\n'); strommar.push(res);
      req.on('close', () => { const i = strommar.indexOf(res); if (i >= 0) strommar.splice(i, 1); }); return;
    }
    const fil = path.join(ROOT, decodeURIComponent(u));
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res);
  });
  return { server, strommar, skicka: d => { for (const s of strommar) s.write(`event: matchpoang\ndata: ${JSON.stringify(d)}\n\n`); } };
}

const LAG = { us: [{ id: '1', score: 9 }, { id: '2', score: 3 }], them: [{ id: '3', score: 5 }, { id: '4', score: 4 }] };
// Allt ska ligga inom tavlan, och varje sidas siffror och bilder får inte krocka med varandra eller mitten.
const matt = () => [...document.querySelectorAll('.vyra-lagtavla')].map(rot => {
  const ruta = e => { const t = document.createRange(); t.selectNodeContents(e); return t.getBoundingClientRect(); }, bar = rot.querySelector('.lt-bar').getBoundingClientRect(), v = rot.querySelector('.lt-v').getBoundingClientRect();
  const fel = [];
  for (const k of ['vi', 'de']) {
    const s = rot.querySelector('.lt-' + k); if (!s.offsetWidth) continue;
    const t = ruta(s.querySelector('.lt-tal')), b = s.querySelector('.lt-bild') ? s.querySelector('.lt-bilder').getBoundingClientRect() : null;
    if (t.left < bar.left || t.right > bar.right) fel.push(k + ' utanför');
    if (v.width && (k === 'vi' ? t.right > v.left : t.left < v.right)) fel.push(k + ' i mitten');
    if (b && !(t.right <= b.left || t.left >= b.right)) fel.push(k + ' på bilden');
  }
  return rot.dataset.id + ':' + fel.join();
});

test('OBS: en 2 mot 2 från första poängen, i alla lägen och med stora tal', { skip, timeout: 180000 }, async () => {
  const bas = VyraWidgets.create('catalog:vyrapaket:lagtavla');
  const w = [{}, { ltBilder: false }, { ltBakgrund: false }, { ltVisa: 'de' }, { ltVisa: 'de', ltBilder: false, ltBakgrund: false }].map((x, i) => ({ ...bas, ...x, id: 'l' + i, y: 40 + i * 120 }));
  const r = obsRigg(w), browser = await startaWebblasare({ aktivering: true });
  await new Promise(k => r.server.listen(0, '127.0.0.1', k));
  try {
    const sida = await (await browser.newContext({ viewport: { width: 432, height: 768 } })).newPage(), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.goto(`http://127.0.0.1:${r.server.address().port}/studio.html?overlay=1&access=${TOKEN}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await sida.waitForFunction(() => document.documentElement.dataset.overlayConnection === 'connected' && document.querySelectorAll('.vyra-lagtavla').length === 5, null, { timeout: 60000 });
    const opak = () => sida.evaluate(() => Number(getComputedStyle(document.querySelector('.lt-bar')).opacity));
    await sida.waitForTimeout(700); assert.equal(await opak(), 0, 'inget syns utanför en match');
    r.skicka({ battleId: 'm1', scoreUs: 0, scoreThem: 0, remainingSec: 300, teams: LAG });
    await sida.waitForFunction(() => Number(getComputedStyle(document.querySelector('.lt-bar')).opacity) === 1);
    for (const [us, them] of [[12480, 9130], [1234567890, 987654321]]) {
      r.skicka({ battleId: 'm' + us, scoreUs: us, scoreThem: them, remainingSec: 200, teams: LAG }); await sida.waitForTimeout(2500);
      assert.deepEqual(await sida.evaluate(matt), w.map(x => x.id + ':'), String(us));
    }
    assert.equal(await sida.evaluate(() => document.querySelectorAll('.lt-bild').length), 4 + 4 + 2);
    assert.equal(await sida.evaluate(() => getComputedStyle(document.querySelector('.lt-bild'), '::before').animationName), 'lt-varv');
    assert.equal(await sida.evaluate(() => getComputedStyle(document.querySelector('.lt-utan-bakgrund .lt-bar')).backgroundImage), 'none');
    assert.deepEqual(fel, []);
  } finally { await browser.close(); r.strommar.forEach(s => s.end()); r.server.close(); }
});

test('studion: skapa ur katalogen, testa, byt färg, bakgrund och bilder', { skip, timeout: 180000 }, async () => {
  const rigg = await servera(), browser = await startaWebblasare();
  try {
    const sida = await browser.newPage({ viewport: { width: 1440, height: 900 } }), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.addInitScript(() => localStorage.setItem('vyra-katalog-vy', 'lista'));
    await sida.goto(`${rigg.bas}/studio.html?desktop=1`, { waitUntil: 'load', timeout: 90000 });
    await sida.waitForFunction(() => window.VyraLagtavla && window.VyraPanelregister && window.VyraSessionState, null, { timeout: 60000 });
    await sida.evaluate(() => { state.widgets = []; view = 'overlay'; selected = null; window.render(); }); await sida.waitForTimeout(1500);
    assert.equal(await sida.evaluate(() => document.querySelectorAll('[data-lt-skapa]').length), 1);
    await sida.evaluate(() => document.querySelector('[data-lt-skapa]').scrollIntoView({ block: 'center' }));
    await sida.waitForFunction(() => { const r = document.querySelector('[data-lt-skapa] .owg-thumb'), t = r && (r.shadowRoot || r).querySelector('.lt-tal'); return t && t.textContent; }, null, { timeout: 20000 });
    assert.equal(await sida.evaluate(() => { const r = document.querySelector('[data-lt-skapa] .owg-thumb'); return (r.shadowRoot || r).querySelectorAll('.lt-bild').length; }), 4, 'galleriets kort visar tavlan');
    if (process.env.BILDMAPP) await sida.locator('[data-lt-skapa]').screenshot({ path: path.join(process.env.BILDMAPP, 'kort.png') });
    await sida.evaluate(() => document.querySelector('[data-lt-skapa]').click());
    assert.equal(await sida.evaluate(() => state.widgets.map(w => w.type).join()), 'templateTeamScore');
    await sida.evaluate(() => { view = 'editor'; selected = state.widgets[0].id; window.render(); });
    await sida.waitForSelector('#ltVi', { state: 'attached', timeout: 20000 }); await sida.waitForTimeout(1500);
    assert.deepEqual(await sida.evaluate(() => [...document.querySelectorAll('.property-group')].filter(g => g.offsetHeight && !g.querySelector('input,button,select,small')).map(g => g.textContent.trim())), [], 'inga tomma rubriker');
    const forr = await sida.evaluate(() => document.querySelector('.lt-tal').textContent);
    await sida.evaluate(() => document.querySelector('#ltTesta').click()); await sida.waitForTimeout(3500);
    assert.notEqual(await sida.evaluate(() => document.querySelector('.lt-tal').textContent), forr, 'provmatchen kör');
    if (process.env.BILDMAPP) await sida.screenshot({ path: path.join(process.env.BILDMAPP, 'studion.png') });
    await sida.evaluate(() => { const f = document.querySelector('#ltVi'); f.value = '#00c878'; f.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.deepEqual(await sida.evaluate(() => [state.widgets[0].ltVi, document.querySelector('.lt-vi').style.getPropertyValue('--lt-c')]), ['#00c878', '#00c878']);
    for (const [id, klass] of [['#ltBilder', 'lt-utan-bild'], ['#ltBakgrund', 'lt-utan-bakgrund']]) {
      await sida.evaluate(id => { const k = document.querySelector(id); k.checked = false; k.dispatchEvent(new Event('change', { bubbles: true })); }, id);
      await sida.waitForSelector('.vyra-lagtavla.' + klass, { timeout: 5000 });
    }
    assert.deepEqual(fel, []);
  } finally { await browser.close(); await rigg.stang?.(); }
});
