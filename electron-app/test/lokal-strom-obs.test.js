'use strict';
// GENVÄGEN TILL OBS (2026-12-09). Under kvällens LIVE syntes varje händelse i OBS ungefär 7 s efter
// appen: OBS-länken laddas från vyralive.app, så gåvan gick appen → molnet → Redis → SSE → OBS även
// när OBS stod på samma dator. Nu delar appen ut sina egna händelser på /api/lokal/handelser.
//
// Proven gäller serverns halva:
//   * Chromiums förfrågan inför en publik sidas anrop till 127.0.0.1 (Private Network Access) besvaras
//   * bara vyralive.app får läsa, och bara för en overlay i appens eget konto
//   * en händelse från TikTok når strömmen direkt — och ett testevent från Studion gör det inte
//   * molnspeglingen är orörd: samma händelse går fortfarande till molnet, som reserv
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('node:path'), http = require('node:http');
const { startLocalServer } = require('../local-server');

const ROOT = path.join(__dirname, '..', '..');
const CLOUD = 'https://vyra-cloud.invalid';
const SESSION = 'vyra_session=hemligt-token';
const WS = 'ws-1';
const MIN_OVERLAY = '0f8e2c1a-1111-4222-8333-944455556666';
const ANNANS_OVERLAY = '9a9a9a9a-1111-4222-8333-944455556666';
const vanta = ms => new Promise(r => setTimeout(r, ms));

function stubMoln(t) {
  const realFetch = global.fetch, sett = [];
  t.after(() => { global.fetch = realFetch; });
  global.fetch = async (url, init = {}) => {
    const mal = new URL(String(url));
    if (mal.origin !== CLOUD) return realFetch(url, init);
    sett.push({ path: mal.pathname, method: init.method || 'GET', headers: init.headers || {}, body: init.body });
    if (mal.pathname === `/api/workspaces/${WS}/overlays/${MIN_OVERLAY}`) return new Response('{"ok":true}', { status: 200 });
    if (mal.pathname.startsWith(`/api/workspaces/${WS}/overlays/`)) return new Response('{"ok":false}', { status: 404 });
    // Molnströmmen (lasMolnstrom) svarar inte: den är inte det som provas här.
    if (mal.pathname.endsWith('/events/stream')) return new Response('', { status: 503 });
    return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return sett;
}

async function medServer(t, port, run) {
  let onEvent, onStatus;
  const server = await startLocalServer(ROOT, port, {
    cloudOrigin: CLOUD, cloudSession: () => SESSION, cloudIdentity: () => ({ workspaceId: WS }), molnstromPulsMs: 60000,
    createLiveConnector: h => { onEvent = h.onEvent; onStatus = h.onStatus; return { connect: async () => ({}), disconnect: async () => ({}) }; }
  });
  try { await run({ origin: `http://127.0.0.1:${port}`, port, tiktok: e => onEvent(e), status: s => onStatus(s) }); }
  finally { await new Promise(r => server.close(r)); }
}

// En rå begäran: fetch() i Node får inte sätta Origin, och det är just Origin som provas.
function begar(port, { method = 'GET', path: p, headers = {} }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: p, headers }, res => resolve(res));
    req.on('error', reject); req.end();
  });
}
const lasKropp = res => new Promise(r => { let s = ''; res.setEncoding('utf8'); res.on('data', d => { s += d }); res.on('end', () => r(s)); });

// Öppnar strömmen som Chromium gör från vyralive.app och samlar ramarna med mottagningstid.
async function oppnaStrom(port, overlay = MIN_OVERLAY, origin = CLOUD) {
  const res = await begar(port, { path: `/api/lokal/handelser?overlay=${overlay}`, headers: { origin, accept: 'text/event-stream' } });
  const ramar = []; let buffert = '';
  res.setEncoding('utf8');
  res.on('data', d => {
    buffert += d; let slut;
    while ((slut = buffert.indexOf('\n\n')) !== -1) {
      const block = buffert.slice(0, slut); buffert = buffert.slice(slut + 2);
      const data = block.split('\n').filter(r => r.startsWith('data:')).map(r => r.slice(5).trim()).join('\n');
      if (/^event: live/m.test(block) && data) ramar.push({ at: process.hrtime.bigint(), e: JSON.parse(data) });
    }
  });
  return { res, ramar };
}

test('Chromiums förfrågan från vyralive.app (Private Network Access) besvaras med ett ja', async t => {
  stubMoln(t);
  await medServer(t, 4251, async ({ port }) => {
    const res = await begar(port, { method: 'OPTIONS', path: `/api/lokal/handelser?overlay=${MIN_OVERLAY}`,
      headers: { origin: CLOUD, 'access-control-request-method': 'GET', 'access-control-request-private-network': 'true' } });
    await lasKropp(res);
    assert.equal(res.statusCode, 204, `OPTIONS gav ${res.statusCode} — Chromium släpper då aldrig fram själva anropet`);
    assert.equal(res.headers['access-control-allow-origin'], CLOUD);
    assert.equal(res.headers['access-control-allow-private-network'], 'true');
  });
});

test('en annan webbplats får varken förfrågan eller ström', async t => {
  stubMoln(t);
  await medServer(t, 4252, async ({ port }) => {
    const pre = await begar(port, { method: 'OPTIONS', path: `/api/lokal/handelser?overlay=${MIN_OVERLAY}`, headers: { origin: 'https://ond.example' } });
    await lasKropp(pre);
    assert.equal(pre.statusCode, 403);
    assert.equal(pre.headers['access-control-allow-origin'], undefined);
    const get = await begar(port, { path: `/api/lokal/handelser?overlay=${MIN_OVERLAY}`, headers: { origin: 'https://ond.example' } });
    await lasKropp(get);
    assert.equal(get.statusCode, 403);
  });
});

test('en overlay i ett annat konto får ingen ström — molnet tillfrågas med appens session', async t => {
  const sett = stubMoln(t);
  await medServer(t, 4253, async ({ port }) => {
    const res = await begar(port, { path: `/api/lokal/handelser?overlay=${ANNANS_OVERLAY}`, headers: { origin: CLOUD } });
    await lasKropp(res);
    assert.equal(res.statusCode, 403);
    assert.equal(res.headers['access-control-allow-origin'], CLOUD, 'nejet måste gå att läsa för sidan, annars ser det ut som ett nätfel');
  });
  const fraga = sett.find(s => s.path === `/api/workspaces/${WS}/overlays/${ANNANS_OVERLAY}`);
  assert.ok(fraga, 'molnet tillfrågades aldrig om overlayn');
  assert.equal(fraga.headers.cookie, SESSION);
});

test('en gåva från TikTok når OBS-strömmen direkt, och speglas fortfarande till molnet', async t => {
  const sett = stubMoln(t);
  await medServer(t, 4254, async ({ port, tiktok, status }) => {
    status({ connected: true, state: 'live', username: 'jokero' });
    const { res, ramar } = await oppnaStrom(port);
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['access-control-allow-origin'], CLOUD);
    assert.match(res.headers['content-type'], /text\/event-stream/);
    await vanta(50);

    // MÄTNINGEN: från att anslutningen lämnar händelsen till att ramen ligger hos läsaren.
    const tider = [];
    for (let i = 0; i < 50; i++) {
      const fore = ramar.length, t0 = process.hrtime.bigint();
      tiktok({ type: 'gift', username: 'anna', giftName: 'Rose', diamonds: 1, count: 1, eventKey: `gift:${1000 + i}`, source: 'tiktok-live' });
      while (ramar.length === fore) await vanta(1);
      tider.push(Number(ramar[ramar.length - 1].at - t0) / 1e6);
    }
    tider.sort((a, b) => a - b);
    const median = tider[25], p95 = tider[47];
    console.log(`[mätning] app → OBS-strömmen, 50 gåvor: median ${median.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms, max ${tider[49].toFixed(2)} ms`);
    assert.ok(p95 < 250, `p95 ${p95} ms — genvägen ska mätas i millisekunder, inte sekunder`);

    assert.equal(ramar[0].e.eventKey, 'gift:1000', 'eventKey måste följa med — det är på den klienten stoppar molnets kopia');
    assert.equal(ramar[0].e.type, 'gift');
    res.destroy();
  });
  await vanta(20);
  const speglade = sett.filter(s => s.method === 'POST' && s.path === `/api/workspaces/${WS}/events`);
  assert.equal(speglade.length, 50, 'molnspeglingen ska vara orörd — molnet är reserven och bokföringen');
  assert.equal(JSON.parse(speglade[0].body).id, 'gift:1000', 'molnets id = eventKey, annars möts kopiorna aldrig i klientens spärr');
});

test('ett testevent som Studion postar går inte ut till OBS som en riktig händelse', async t => {
  stubMoln(t);
  await medServer(t, 4255, async ({ port, origin }) => {
    const { res, ramar } = await oppnaStrom(port);
    await vanta(50);
    const svar = await fetch(origin + '/api/events', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'gift', username: 'TestGifter', giftName: 'Rose', diamonds: 1, __simulerad: true }) });
    assert.equal(svar.status, 200);
    await vanta(100);
    assert.equal(ramar.length, 0, 'testeventet nådde OBS-strömmen');
    res.destroy();
  });
});

test('servern stänger trots öppna OBS-strömmar', async t => {
  stubMoln(t);
  const server = await startLocalServer(ROOT, 4256, { cloudOrigin: CLOUD, cloudSession: () => SESSION, cloudIdentity: () => ({ workspaceId: WS }), molnstromPulsMs: 60000 });
  const { res } = await oppnaStrom(4256);
  assert.equal(res.statusCode, 200);
  const stangd = new Promise(r => server.close(r));
  const utfall = await Promise.race([stangd.then(() => 'stangd'), vanta(2000).then(() => 'hangde')]);
  assert.equal(utfall, 'stangd');
});

// MÄTPUNKTERNA (2026-12-09). latency-probe.js kan bara mäta appens händelser om de bär samma två
// stämplar som bryggan: tiktokAt (TikToks createTime) och bryggaAt (appens mottagning). De måste
// överleva cleanEvent HÄR, ut på OBS-strömmen, och med till molnet — ett led i taget, som giftId i #350.
test('appens händelse bär tiktokAt och bryggaAt hela vägen: tjänsten, OBS-strömmen och molnet', async t => {
  // 1. Tjänsten stämplar.
  const id = require.resolve('tiktok-live-connector'), sparad = require.cache[id], hanterare = new Map();
  class FejkAnslutning { constructor() { this.roomId = '1'; } on(h, fn) { hanterare.set(h, fn); } async connect() { return { roomId: '1' }; } async disconnect() {} }
  require.cache[id] = { id, filename: id, loaded: true, exports: { TikTokLiveConnection: FejkAnslutning,
    WebcastEvent: { CHAT: 'chat', GIFT: 'gift', FOLLOW: 'follow', SHARE: 'share', MEMBER: 'member', SUB_NOTIFY: 'sub', LIKE: 'like',
      EMOTE: 'emote', ENVELOPE: 'envelope', ROOM_USER: 'roomuser', LINK_MIC_BATTLE: 'battle', LINK_MIC_ARMIES: 'armies', STREAM_END: 'end' },
    ControlEvent: { CONNECTED: 'connected', DISCONNECTED: 'disconnected', ERROR: 'error', WEBSOCKET_CONNECTED: 'ws' } } };
  const tjanstId = require.resolve('../tiktok-service'); delete require.cache[tjanstId];
  const ut = [];
  try {
    const tjanst = require('../tiktok-service').createTikTokService({ onStatus() {}, onEvent: e => ut.push(e) });
    await tjanst.connect('provkonto');
    const fore = Date.now();
    hanterare.get('follow')({ userId: 'a', uniqueId: 'anna', nickname: 'Anna', common: { msgId: 'f1', createTime: '1765300000123' } });
    const f = ut.find(e => e.type === 'follow');
    assert.ok(f, 'ingen follow kom ut ur tjänsten');
    assert.equal(f.tiktokAt, 1765300000123, 'TikToks createTime ska bäras som tiktokAt');
    assert.ok(f.bryggaAt >= fore && f.bryggaAt <= Date.now(), 'bryggaAt ska vara appens mottagning');
    await tjanst.disconnect();
  } finally { if (sparad) require.cache[id] = sparad; else delete require.cache[id]; delete require.cache[tjanstId]; }

  // 2. Servern bär dem ut på OBS-strömmen och till molnet.
  const sett = stubMoln(t);
  await medServer(t, 4257, async ({ port, tiktok }) => {
    const { res, ramar } = await oppnaStrom(port);
    await vanta(50);
    tiktok({ type: 'follow', username: 'anna', eventKey: 'follow:f1', tiktokAt: 1765300000123, bryggaAt: 1765300000456 });
    while (!ramar.length) await vanta(2);
    assert.equal(ramar[0].e.tiktokAt, 1765300000123, 'cleanEvent strök tiktokAt');
    assert.equal(ramar[0].e.bryggaAt, 1765300000456, 'cleanEvent strök bryggaAt');
    res.destroy();
  });
  await vanta(20);
  const post = sett.find(s => s.method === 'POST' && s.path === `/api/workspaces/${WS}/events`);
  assert.equal(JSON.parse(post.body).bryggaAt, 1765300000456, 'molnet ska få appens mottagningstid');
});

// ÅTERANSLUTNINGENS REPRIS (2026-12-09). tiktok-live-connector skickar en gammal första omgång vid
// varje återanslutning (processInitialData). Appens kö spärrar samma eventKey bara i 120 s; molnet i
// ett dygn. Via molnet stoppades reprisen alltså — och genvägen får inte släppa in den i OBS.
test('en återanslutnings repris av gamla gåvor når inte OBS igen, ens efter 120 s', async t => {
  stubMoln(t);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  await medServer(t, 4258, async ({ port, tiktok }) => {
    const { res, ramar } = await oppnaStrom(port);
    await vanta(50);
    tiktok({ type: 'gift', username: 'anna', giftName: 'Rose', diamonds: 1, count: 1, eventKey: 'gift:gammal-1' });
    while (!ramar.length) await vanta(2);
    t.mock.timers.tick(10 * 60 * 1000);              // tio minuter senare: appen återansluter
    tiktok({ type: 'gift', username: 'anna', giftName: 'Rose', diamonds: 1, count: 1, eventKey: 'gift:gammal-1' });
    tiktok({ type: 'gift', username: 'bo', giftName: 'Rose', diamonds: 1, count: 1, eventKey: 'gift:ny-1' });
    while (ramar.length < 2) await vanta(2);
    await vanta(50);
    assert.deepEqual(ramar.map(r => r.e.eventKey), ['gift:gammal-1', 'gift:ny-1'], 'reprisen nådde OBS som en ny gåva');
    res.destroy();
  });
});
