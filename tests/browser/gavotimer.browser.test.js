'use strict';
// GÅVOTIMERN I EN RIKTIG CHROME (gavotimer.js): OBS-länken laddas om medan en gåva kommer, och studions
// panel styr tiden. Servern härmas med samma svar som i drift: bootstrap, målsnapshot, målramar över SSE.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const VyraWidgets = require('../../widget-factory.js');

const ROOT = path.join(__dirname, '..', '..'), TOKEN = 'provtoken-gavotimer', skip = hoppaOver();
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

function obsRigg(widgets) {
  const mal = { epoch: 1, progress: 0, revision: 1 }, strommar = [];
  const rad = id => ({ overlayId: 'OV-GT', widgetId: id, metric: 'diamonds', baseline: 0, progress: mal.progress, value: mal.progress, target: 1000, epoch: mal.epoch, revision: String(mal.revision), at: Date.now() });
  const server = http.createServer((req, res) => {
    const u = String(req.url).split('?')[0], json = o => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (u === `/api/overlay-access/${TOKEN}`) return json({ ok: true, overlay: { id: 'OV-GT', version: 2, state: { widgets } }, session: { sessionId: '33333333-3333-4333-8333-333333333333', startedAt: new Date().toISOString() } });
    if (u === `/api/overlay-access/${TOKEN}/goals`) return json({ ok: true, goals: widgets.map(w => rad(w.id)) });
    if (u === `/api/overlay-access/${TOKEN}/events/stream`) {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' }); res.write(': hej\n\n'); strommar.push(res);
      req.on('close', () => { const i = strommar.indexOf(res); if (i >= 0) strommar.splice(i, 1); }); return;
    }
    const fil = path.join(ROOT, decodeURIComponent(u));
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res);
  });
  let n = 0;
  const gava = (mynt, namn) => {
    mal.progress += mynt; mal.revision += 1; n += 1;
    for (const s of strommar) {
      s.write(`id: ${n}-0\nevent: live\ndata: ${JSON.stringify({ id: 'gt-' + n, type: 'gift', giftName: 'Rose', count: mynt, value: mynt, nickname: namn, username: namn, at: Date.now() })}\n\n`);
      for (const w of widgets) s.write(`event: goal\ndata: ${JSON.stringify(rad(w.id))}\n\n`);
    }
  };
  return { server, gava, strommar };
}
const sekunder = txt => txt.split(':').reduce((a, b) => a * 60 + Number(b), 0);
const lasLed = sida => sida.evaluate(() => [...document.querySelectorAll('.vyra-gavotimer [data-siffra]')].map(e => e.dataset.siffra).join('').replace(/(..)(..)(..)/, '$1:$2:$3'));

test('OBS: gåvan syns och ger tid, och en gåva under omladdningen tappas inte', { skip, timeout: 180000 }, async () => {
  const slut = Date.now() + 3600000;
  const w = { ...VyraWidgets.create('catalog:vyrapaket:timer:led'), id: 'gt1', gtAktiv: true, gtKor: true, gtSlut: slut, gtBasEpok: 1, gtBasMynt: 0, gtAnkare: 5 };
  const r = obsRigg([w]), browser = await startaWebblasare({ aktivering: true });
  await new Promise(k => r.server.listen(0, '127.0.0.1', k));
  try {
    const sida = await (await browser.newContext({ viewport: { width: 432, height: 768 } })).newPage();
    const url = `http://127.0.0.1:${r.server.address().port}/studio.html?overlay=1&access=${TOKEN}`;
    const klar = () => sida.waitForFunction(() => document.documentElement.dataset.overlayConnection === 'connected' && window.VyraGoals?.isReady() && document.querySelector('.vyra-gavotimer .gt-led'), null, { timeout: 60000 });
    const stammer = async (extra, msg) => { const vill = (slut - Date.now()) / 1000 + extra, ser = sekunder(await lasLed(sida)); assert.ok(Math.abs(vill - ser) < 3, `${msg}: visar ${ser}, ska vara ${vill}`); };
    await sida.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }); await klar(); await sida.waitForTimeout(500);
    await stammer(0, 'före gåvan');
    r.gava(120, 'Lina');
    await sida.waitForSelector('.gt-gava.gt-syns', { timeout: 10000 });
    assert.equal(await sida.locator('.gt-plus').textContent(), '+2:00');
    await sida.waitForTimeout(600); await stammer(120, 'efter gåvan');
    await sida.goto('about:blank'); r.gava(300, 'Omar');                 // OBS laddas om, gåvan kommer emellan
    await sida.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }); await klar(); await sida.waitForTimeout(600);
    await stammer(420, 'efter omladdningen');
    assert.equal(await sida.evaluate(() => getComputedStyle(document.querySelector('.vyra-gavotimer')).backgroundColor), 'rgba(0, 0, 0, 0)');
  } finally { await browser.close(); r.strommar.forEach(s => s.end()); r.server.close(); }
});

test('studion: starta, lägg till, pausa, byt utseende och återställ ur panelen', { skip, timeout: 180000 }, async () => {
  const rigg = await servera(), browser = await startaWebblasare();
  try {
    const sida = await browser.newPage({ viewport: { width: 1440, height: 900 } }), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.goto(`${rigg.bas}/studio.html?desktop=1`, { waitUntil: 'load', timeout: 90000 });
    await sida.waitForFunction(() => window.VyraGavotimer && window.VyraPanelregister && window.VyraSessionState, null, { timeout: 60000 });
    await sida.evaluate(async () => {
      await window.VyraSessionState.projectLocalSession(); view = 'editor';
      const w = window.VyraWidgets.create('catalog:vyrapaket:timer:led'); w.id = 'gt1'; state.widgets = [w]; selected = 'gt1'; render();
    });
    // Sparningarna läggs in en i taget (session-state.js writeActive): vänta tills kön är tom.
    const falt = async () => { await sida.waitForTimeout(400); return sida.evaluate(() => JSON.parse(JSON.stringify(state.widgets[0]))); };
    // Panelens egna knappar anropas via DOM: provet gäller styrningen, inte rullningen i panelen.
    const klick = id => sida.evaluate(i => { const el = document.querySelector(i); if (!el) throw new Error('saknas: ' + i); el.click(); }, id);
    await sida.waitForSelector('#gtStart', { state: 'attached', timeout: 15000 });
    await klick('#gtStart'); await sida.waitForFunction(() => state.widgets[0].gtKor === true, null, { timeout: 8000 });
    assert.equal(await sida.locator('#gtStart').textContent(), 'Pausa');
    await klick('[data-gt-mer="300000"]'); await klick('#gtStart');
    let w = await falt(); assert.equal(w.gtKor, false); assert.ok(Math.abs(w.gtKvarMs - 65 * 60000) < 15000, 'kvar ' + w.gtKvarMs);
    for (const [m, sel] of [['flip', '.gt-flip'], ['ren', '.gt-ren']]) {
      await sida.evaluate(v => { const s = document.querySelector('#gtModell'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, m);
      await sida.waitForSelector(`.vyra-gavotimer ${sel}`, { timeout: 8000 });
    }
    w = await falt(); assert.ok(Math.abs(w.gtKvarMs - 65 * 60000) < 15000, 'utseendet rör inte tiden');
    await klick('#gtTesta'); await sida.waitForSelector('.gt-gava.gt-syns', { timeout: 5000 });
    await klick('#gtNollstall'); w = await falt(); assert.equal(w.gtAktiv, false);
    assert.equal(await sida.locator('.vyra-gavotimer .gt-ren').first().textContent(), '1:00:00');
    assert.deepEqual(fel.filter(f => /gavotimer|gt[A-Z]/.test(f)), []);
  } finally { await browser.close(); await rigg.stang(); }
});
