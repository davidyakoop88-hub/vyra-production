'use strict';
// GENVÄGEN FRÅN VYRA DESKTOP TILL OBS — I EN RIKTIG WEBBLÄSARE (2026-12-09).
//
// Under kvällens LIVE syntes varje händelse i OBS ungefär 7 s efter appen. OBS-länken laddas från
// vyralive.app, så gåvan gick via molnet även när appen stod på samma dator. OBS-utgången lyssnar nu
// också på appens ström på 127.0.0.1:4173 (local-server.js /api/lokal/handelser).
//
// Riggen: OBS-sidan laddas från ett "moln" med eget värdnamn (vyra-moln.test → 127.0.0.1), så att
// live-client.js går i WEBBLÄGE precis som i OBS. Appen spelas av en liten ström på 127.0.0.1:4173.
// Serverns halva — CORS, Private Network Access, kontokontrollen — provas på riktigt mot
// local-server.js i electron-app/test/lokal-strom-obs.test.js.
//
// Provet visar:
//   * gåvan når sidan via appen, och samma gåva via molnet 1,5 s senare syns INTE igen
//   * kör inte appen kommer gåvan ändå — via molnet. Reserven är kvar.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.gif': 'image/gif' };
const TOKEN = 'provtoken-som-ar-langre-an-trettiotva-tecken';
const OVERLAY_ID = '0f8e2c1a-1111-4222-8333-944455556666';
const STATE = { widgets: [{ id: 'w1', type: 'templateTopLike', x: 40, y: 40, width: 320, height: 240 }] };
const LOKAL_PORT = 4173;
const VARD = 'vyra-moln.test';

function moln() {
  const strommar = [], topplista = { rader: [], fragor: [] };
  const server = http.createServer((req, res) => {
    const u = String(req.url || '').split('?')[0];
    if (u === `/api/overlay-access/${TOKEN}`) {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ ok: true, overlay: { id: OVERLAY_ID, version: 1, state: STATE } }));
    }
    if (u === `/api/overlay-access/${TOKEN}/events/stream`) {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' });
      res.write(': hej\n\n'); strommar.push(res);
      req.once('close', () => strommar.splice(strommar.indexOf(res), 1));
      return;
    }
    if (u === `/api/overlay-access/${TOKEN}/points`) {
      topplista.fragor.push(Date.now());
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ ok: true, points: topplista.rader }));
    }
    const rel = decodeURIComponent(u).replace(/^\/+/, '') || 'index.html';
    const fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); return res.end('nej'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  let n = 0;
  const skicka = e => strommar.forEach(s => s.write(`id: ${Date.now()}-${n++}\nevent: live\ndata: ${JSON.stringify(e)}\n\n`));
  return { server, skicka, strommar, topplista };
}

// Appen: samma CORS-svar som local-server.js ger, för det moln sidan kommer ifrån.
function app(tillatet) {
  const strommar = [];
  const server = http.createServer((req, res) => {
    if (!req.url.startsWith('/api/lokal/handelser')) { res.writeHead(404); return res.end(); }
    const cors = { 'access-control-allow-origin': tillatet, vary: 'Origin' };
    if (req.method === 'OPTIONS') { res.writeHead(204, { ...cors, 'access-control-allow-private-network': 'true' }); return res.end(); }
    res.writeHead(200, { ...cors, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' });
    res.write('retry: 3000\n\n'); strommar.push(res);
    req.once('close', () => strommar.splice(strommar.indexOf(res), 1));
  });
  const skicka = e => strommar.forEach(s => s.write(`event: live\ndata: ${JSON.stringify(e)}\n\n`));
  return { server, skicka, strommar };
}

const ledig = port => new Promise(res => { const s = http.createServer(); s.once('error', () => res(false)); s.listen(port, '127.0.0.1', () => s.close(() => res(true))); });
const vanta = ms => new Promise(r => setTimeout(r, ms));

let browser, m, bas, portUpptagen = false;
const skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  // Kör VYRA Desktop på maskinen är 4173 upptagen. Provet hoppas då över i testkroppen (t.skip),
  // eftersom skip måste vara avgjort synkront före registreringen (tests/browser-rigg.test.js).
  portUpptagen = !(await ledig(LOKAL_PORT));
  browser = await startaWebblasare({ args: [`--host-resolver-rules=MAP ${VARD} 127.0.0.1`] });
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den');
  m = moln();
  await new Promise(r => m.server.listen(0, '127.0.0.1', r));
  bas = `http://${VARD}:${m.server.address().port}`;
});
test.after(async () => {
  if (browser) await browser.close();
  if (m) { m.strommar.forEach(s => s.end()); await new Promise(r => m.server.close(r)); }
});

async function oppnaObs() {
  const sida = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await sida.addInitScript(() => {
    window.__vyraVisaUtanAktivering = true;
    window.__sett = [];
    addEventListener('vyra-live-event', e => window.__sett.push({ key: e.detail.eventKey || e.detail.id, via: e.detail.viaLokal ? 'lokal' : 'moln', at: Date.now() }));
  });
  await sida.goto(`${bas}/studio.html?overlay=1&access=${TOKEN}`, { waitUntil: 'load' });
  await sida.waitForFunction(() => document.documentElement.dataset.overlayConnection === 'connected', null, { timeout: 30000 });
  return sida;
}

test('gåvan kommer via appen, och molnets kopia 1,5 s senare syns inte igen', { skip, timeout: 120000 }, async t => {
  if (portUpptagen) return t.skip(`port ${LOKAL_PORT} är upptagen (kör VYRA Desktop?)`);
  const a = app(bas);
  await new Promise(r => a.server.listen(LOKAL_PORT, '127.0.0.1', r));
  const sida = await oppnaObs();
  try {
    await sida.waitForFunction(() => document.documentElement.dataset.lokalStrom === 'ansluten', null, { timeout: 15000 });
    const tider = [];
    for (let i = 0; i < 10; i++) {
      const key = `gift:prov-${i}`, skickad = Date.now();
      a.skicka({ id: 900 + i, type: 'gift', username: 'anna', giftName: 'Rose', diamonds: 1, count: 1, eventKey: key, timestamp: skickad, bryggaAt: skickad, tiktokAt: skickad - 300 });
      const fram = await sida.waitForFunction(k => window.__sett.find(x => x.key === k), key, { timeout: 5000 });
      tider.push((await fram.jsonValue()).at - skickad);
    }
    // Molnets kopior, som speglingen ger dem: id = eventKey.
    await vanta(1500);
    for (let i = 0; i < 10; i++) m.skicka({ id: `gift:prov-${i}`, type: 'gift', username: 'anna', giftName: 'Rose', diamonds: 1, count: 1 });
    await vanta(1000);
    const sett = await sida.evaluate(() => window.__sett.filter(x => /^gift:prov-/.test(String(x.key))));
    tider.sort((x, y) => x - y);
    console.log(`[mätning] app → OBS-sidan i Chromium, 10 gåvor: median ${tider[5]} ms, max ${tider[9]} ms`);
    assert.equal(sett.length, 10, `${sett.length} gåvor visades för 10 skickade — molnets kopia släpptes igenom`);
    assert.ok(sett.every(x => x.via === 'lokal'), 'gåvan ska ha kommit via appen');
    assert.ok(tider[9] < 1000, `max ${tider[9]} ms — genvägen ska ta millisekunder`);

    // SONDEN (latency-probe.js) ska se både efter och före på samma gåvor: `lokal` är appen ->
    // skärmen, `molnSenare` hur mycket senare molnets kopia av samma gåva kom.
    const r = await sida.evaluate(() => window.VyraFordrojning && window.VyraFordrojning.rapport());
    assert.ok(r && r.genvag, 'latency-probe.js laddades inte i OBS-utgången, eller saknar genvägens mått');
    console.log(`[mätning] latency-probe i OBS-sidan: lokal ${r.genvag.lokal.snitt} ms (n=${r.genvag.lokal.antal}), molnet ${r.genvag.molnSenare.snitt} ms senare (n=${r.genvag.molnSenare.antal})`);
    assert.equal(r.genvag.lokal.antal, 10);
    assert.ok(r.genvag.lokal.max < 1000, `lokal max ${r.genvag.lokal.max} ms`);
    assert.equal(r.genvag.molnSenare.antal, 10, 'varje stoppad molnkopia ska mätas');
    assert.ok(r.genvag.molnSenare.snitt >= 1400, `molnkopian kom ${r.genvag.molnSenare.snitt} ms senare — riggen fördröjer den 1,5 s`);
    assert.equal(r.nat.antal, 0, 'en lokal händelse får inte räknas som nät');
  } finally {
    await sida.close();
    a.strommar.forEach(s => s.end());
    await new Promise(r => a.server.close(r));
  }
});

test('kör inte appen kommer gåvan ändå — via molnet', { skip, timeout: 120000 }, async () => {
  const sida = await oppnaObs();
  try {
    await vanta(500);
    m.skicka({ id: 'gift:reserv-1', type: 'gift', username: 'bo', giftName: 'Rose', diamonds: 1, count: 1 });
    await sida.waitForFunction(() => window.__sett.some(x => x.key === 'gift:reserv-1'), null, { timeout: 5000 });
    const sett = await sida.evaluate(() => window.__sett.filter(x => x.key === 'gift:reserv-1'));
    assert.equal(sett.length, 1);
    assert.equal(sett[0].via, 'moln');
  } finally { await sida.close() }
});

// ---- DE FRISTÅENDE WIDGETLÄNKARNA (public/widgets/*.html, base-widget.js) ---------------------------
//
// De laddar aldrig live-client.js, så genvägen ovan nådde dem inte: varje gåva väntade på molnet.

// Händelsen som appens cleanEvent lämnar den: `coins` och `eventKey`, inget `value`.
const appGava = (key, coins) => ({ id: 1, type: 'gift', username: 'anna', name: 'Anna', giftName: 'Rose', diamonds: coins, coins, count: 1, eventKey: key, timestamp: Date.now() });
// Samma gåva som molnet skickar ut den: id = eventKey, värdet på `value`.
const molnGava = (key, coins) => ({ id: key, type: 'gift', username: 'anna', name: 'Anna', giftName: 'Rose', diamonds: coins, value: coins, count: 1 });

async function medApp(t, fn) {
  if (portUpptagen) return t.skip(`port ${LOKAL_PORT} är upptagen (kör VYRA Desktop?)`);
  const a = app(bas);
  await new Promise(r => a.server.listen(LOKAL_PORT, '127.0.0.1', r));
  try { await fn(a) } finally { a.strommar.forEach(s => s.end()); await new Promise(r => a.server.close(r)) }
}
const ansluten = sida => sida.waitForFunction(() => document.documentElement.dataset.lokalStrom === 'ansluten', null, { timeout: 15000 });
const MAL = `public/widgets/goal-image-frame.html?uid=${TOKEN}&type=diamonds&goal=1000`;

test('widgetlänken: diamantmålet räknar appens gåvor direkt, och molnets kopior räknas inte igen', { skip, timeout: 120000 }, async t => {
  await medApp(t, async a => {
    const sida = await browser.newPage();
    try {
      await sida.goto(`${bas}/${MAL}`, { waitUntil: 'load' });
      await ansluten(sida);
      const tider = [];
      for (let i = 1; i <= 10; i++) {
        const skickad = Date.now();
        a.skicka(appGava(`gift:w-${i}`, 5));
        await sida.waitForFunction(n => window.VyraGoalWidget.getState().total === n, i * 5, { timeout: 5000 });
        tider.push(Date.now() - skickad);
      }
      tider.sort((x, y) => x - y);
      console.log(`[mätning] app → widgetlänken i Chromium, 10 gåvor: median ${tider[5]} ms, max ${tider[9]} ms (avläsningen inräknad)`);
      assert.ok(tider[9] < 1000, `max ${tider[9]} ms`);
      await vanta(1500);
      for (let i = 1; i <= 10; i++) m.skicka(molnGava(`gift:w-${i}`, 5));
      // En gåva som bara molnet har ska fortfarande räknas — och visar att kopiorna hunnit fram.
      m.skicka(molnGava('gift:bara-moln', 7));
      await sida.waitForFunction(() => window.VyraGoalWidget.getState().total >= 57, null, { timeout: 5000 });
      await vanta(300);
      assert.equal(await sida.evaluate(() => window.VyraGoalWidget.getState().total), 57, 'molnets kopior räknades en gång till');
      // Åt andra hållet: molnet först, appen sen.
      m.skicka(molnGava('gift:moln-forst', 3));
      await sida.waitForFunction(() => window.VyraGoalWidget.getState().total === 60, null, { timeout: 5000 });
      a.skicka(appGava('gift:moln-forst', 3));
      await vanta(500);
      assert.equal(await sida.evaluate(() => window.VyraGoalWidget.getState().total), 60);
    } finally { await sida.close() }
  });
});

test('widgetlänken: kör inte appen räknar målet ändå — via molnet', { skip, timeout: 120000 }, async () => {
  const sida = await browser.newPage();
  try {
    await sida.goto(`${bas}/${MAL}`, { waitUntil: 'load' });
    await sida.waitForFunction(() => document.documentElement.dataset.vyraConnection === 'connected', null, { timeout: 15000 });
    m.skicka(molnGava('gift:w-reserv', 9));
    await sida.waitForFunction(() => window.VyraGoalWidget.getState().total === 9, null, { timeout: 5000 });
  } finally { await sida.close() }
});

test('widgeten i Studions redigerare rör inte datorns eget nät, i OBS-utgången gör den det', { skip, timeout: 120000 }, async t => {
  await medApp(t, async a => {
    const sida = await browser.newPage();
    const ram = async adress => {
      await sida.goto(`${bas}/${adress}`, { waitUntil: 'load' });
      await sida.evaluate(src => { const f = document.createElement('iframe'); f.id = 'prov'; f.src = src; document.body.append(f) }, '/' + MAL);
      const r = await (await sida.waitForSelector('#prov')).contentFrame();
      await r.waitForFunction(() => document.documentElement.dataset.vyraConnection === 'connected', null, { timeout: 15000 });
      return r;
    };
    try {
      await ram('public/widgets/last-x-alerts.html');
      await vanta(1000);
      assert.equal(a.strommar.length, 0, 'förhandsvisningen öppnade en ström mot datorns eget nät');
      await ansluten(await ram('public/widgets/last-x-alerts.html?overlay=1'));
      assert.equal(a.strommar.length, 1);
    } finally { await sida.close() }
  });
});

test('topplistan frågar strax efter appens gåva i stället för att vänta ut sina 4 s', { skip, timeout: 120000 }, async t => {
  await medApp(t, async a => {
    const sida = await browser.newPage();
    try {
      await sida.goto(`${bas}/public/widgets/top-points.html?uid=${TOKEN}`, { waitUntil: 'load' });
      await ansluten(sida);
      // Direkt efter en ordinarie fråga: nästa ligger 4 s bort, så bara gåvan kan förklara en tidigare.
      const fore = m.topplista.fragor.length;
      while (m.topplista.fragor.length === fore) await vanta(20);
      const ordinarie = m.topplista.fragor.at(-1), n = m.topplista.fragor.length;
      // En skur: 30 likes ska ge EN fråga, inte trettio.
      for (let i = 0; i < 30; i++) a.skicka({ id: 100 + i, type: 'like', username: 'bo', count: 1, eventKey: `like:t-${i}` });
      await vanta(3000);
      const nya = m.topplista.fragor.slice(n);
      assert.equal(nya.length, 1, `${nya.length} frågor för en skur på 30 likes`);
      console.log(`[mätning] topplistan frågade ${nya[0] - ordinarie} ms efter förra frågan (ordinarie 4000)`);
      assert.ok(nya[0] - ordinarie < 3000);
    } finally { await sida.close() }
  });
});
