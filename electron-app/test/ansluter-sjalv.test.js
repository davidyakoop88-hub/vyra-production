'use strict';
// APPEN ANSLUTER SJÄLV TILL TIKTOK (2026-12-29). När serverns händelser visar att kundens konto sänder öppnar appen sin
// egen anslutning, utan att kunden trycker på något.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { startLocalServer } = require('../local-server');
const { skapaChattbot } = require('../chattbot');
const CLOUD = 'https://vyra-cloud.invalid', vanta = ms => new Promise(r => setTimeout(r, ms));

async function medApp(t, port, { id = 'gift:7724838024375159574', namn = 'kunden', svar = 'ok', baraForsta = false } = {}, kor) {
  const riktig = global.fetch, anrop = []; let strommar = 0, nr = 0;
  t.after(() => { global.fetch = riktig; });
  global.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.origin !== CLOUD) return riktig(url, init);
    if (u.pathname.endsWith('/events/stream')) return new Response(new ReadableStream({ start(c) {
      if (!(baraForsta && strommar++)) c.enqueue(new TextEncoder().encode(`id: 1-0\nevent: live\ndata: ${JSON.stringify({ id: nr++ ? id + nr : id, type: 'gift', username: 'anna' })}\n\n`));
      init.signal?.addEventListener('abort', () => { try { c.close(); } catch {} });
    } }), { status: 200 });
    if (u.pathname.endsWith('/tiktok-connection')) return Response.json({ connection: { active: true, tiktok_username: namn } });
    return Response.json({ ok: true });
  };
  let c;
  const server = await startLocalServer(path.join(__dirname, '..', '..'), port, { cloudOrigin: CLOUD, cloudSession: () => 'k=1', cloudIdentity: () => ({ workspaceId: 'w' }), molnstromPulsMs: 20,
    createLiveConnector: x => { c = x; return { connect: async u => { anrop.push(u); if (svar !== 'ok') { x.onStatus({ connected: false, state: 'failed' }); throw new Error('nej'); } x.onStatus({ connected: true, state: 'live', username: u }); }, disconnect: async () => x.onStatus({ connected: false, state: 'disconnected' }) }; } });
  try { await kor({ anrop, c, api: async (p, init) => (await riktig(`http://127.0.0.1:${port}${p}`, init)).json() }); } finally { server.closeAllConnections?.(); await new Promise(r => server.close(r)); }
}
const post = { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' };

test('sänder kontot ansluter appen själv, en gång', async t => medApp(t, 45501, {}, async ({ anrop, api }) => {
  await vanta(300);
  assert.deepEqual(anrop, ['kunden']);
  const s = (await api('/api/status')).connection;
  assert.deepEqual([s.connected, s.state, s.viaMoln], [true, 'live', undefined]);
  assert.equal((await api('/api/events?after=0')).events.length, 1);
}));
test('en testhändelse räknas inte som en live', async t => medApp(t, 45502, { id: 'test-abc' }, async ({ anrop }) => { await vanta(250); assert.deepEqual(anrop, []); }));
test('utan kopplat konto ansluter appen inte', async t => medApp(t, 45503, { namn: '' }, async ({ anrop }) => { await vanta(250); assert.deepEqual(anrop, []); }));
test('går det inte fortsätter servern, och appen tjatar inte', async t => medApp(t, 45504, { svar: 'nej' }, async ({ anrop, api }) => {
  await vanta(400);
  assert.equal(anrop.length, 1);
  const s = (await api('/api/status')).connection;
  assert.deepEqual([s.connected, s.viaMoln], [true, true]);
}));
test('den som kopplar från själv blir inte ansluten igen', async t => medApp(t, 45505, {}, async ({ anrop, api }) => {
  await vanta(250);
  await api('/api/disconnect', post);
  await vanta(300);
  assert.equal(anrop.length, 1);
}));
// David 2026-12-30: frånkopplad mitt i en lång live, uppkopplad igen efter fem sekunder. Serverns senaste händelse var
// då äldre än 90 s, eftersom appen hade varit ansluten själv, och det togs för att liven var slut.
test('den som kopplar från efter en lång egen anslutning blir inte heller ansluten igen', async t => medApp(t, 45507, {}, async ({ anrop, c, api }) => {
  await vanta(250);
  assert.equal(anrop.length, 1);
  const riktigNu = Date.now; let fram = 0; Date.now = () => riktigNu() + fram;
  try {
    fram = 400000; c.onEvent({ type: 'viewer', eventKey: 'viewer:2', count: 5 });
    await api('/api/disconnect', post);
    await vanta(400);
    assert.equal(anrop.length, 1);
    assert.equal((await api('/api/status')).connection.viaMoln, true, 'servern ska ha tagit över');
  } finally { Date.now = riktigNu; }
}));
test('appens egen anslutning lever på sina händelser, och en tyst minut är inget avbrott', async t => medApp(t, 45506, {}, async ({ c, api }) => {
  await vanta(250);
  const riktigNu = Date.now; let fram = 0; Date.now = () => riktigNu() + fram;
  try {
    fram = 60000; assert.equal((await api('/api/status')).connection.state, 'live');
    c.onEvent({ type: 'viewer', eventKey: 'viewer:1', count: 5 });
    fram = 140000; assert.equal((await api('/api/status')).connection.state, 'live');
  } finally { Date.now = riktigNu; }
}));
// LÄSER DEN EGNA ANSLUTNINGEN FEL tar servern över av sig själv (David live 2026-12-30: likes 0, gåvor utan bild).
const like = (n, count) => ({ type: 'likes', eventKey: `likes:${n}`, username: 'bo', count });
const gava = (n, giftImage) => ({ type: 'gift', eventKey: `gift:${n}`, username: 'bo', giftName: 'Rose', count: 1, giftImage });
test('likes utan antal i rad: appen byter till servern och stannar där', async t => medApp(t, 45508, {}, async ({ anrop, c, api }) => {
  await vanta(250);
  for (let i = 0; i < 4; i++) c.onEvent(like(i, 0));
  c.onEvent(like(4, 15));                                        // ett riktigt antal nollar räkningen
  for (let i = 5; i < 9; i++) c.onEvent(like(i, 0));
  await vanta(100);
  assert.equal((await api('/api/status')).connection.viaMoln, undefined, 'fyra i rad räcker inte');
  c.onEvent(like(9, 0));
  await vanta(400);
  const s = (await api('/api/status')).connection;
  assert.deepEqual([s.connected, s.viaMoln, anrop.length], [true, true, 1]);
}));
test('gåvor utan bild i rad: appen byter till servern, men inte för gåvor med bild', async t => medApp(t, 45509, {}, async ({ c, api }) => {
  await vanta(250);
  for (let i = 0; i < 6; i++) c.onEvent(gava(i, i % 3 === 2 ? 'https://p16.tiktokcdn.com/ros.png' : ''));
  await vanta(100);
  assert.equal((await api('/api/status')).connection.viaMoln, undefined);
  for (let i = 6; i < 9; i++) c.onEvent(gava(i, ''));
  await vanta(400);
  assert.equal((await api('/api/status')).connection.viaMoln, true);
}));
test('är servern tyst efter bytet ansluter appen själv igen, och byter inte en gång till', async t => medApp(t, 45510, { baraForsta: true }, async ({ anrop, c, api }) => {
  await vanta(250);
  for (let i = 0; i < 5; i++) c.onEvent(like(i, 0));
  await vanta(150);
  assert.equal(anrop.length, 1, 'appen väntar in servern först');
  const riktigNu = Date.now; let fram = 0; Date.now = () => riktigNu() + fram;
  try {
    fram = 95000; await vanta(150);
    assert.deepEqual(anrop, ['kunden', 'kunden']);
    for (let i = 10; i < 20; i++) c.onEvent(like(i, 0));
    await vanta(150);
    const s = (await api('/api/status')).connection;
    assert.deepEqual([s.connected, s.viaMoln, anrop.length], [true, undefined, 2]);
  } finally { Date.now = riktigNu; }
}));
test('har servern aldrig visat kontots live byter appen inte', async t => medApp(t, 45511, { id: 'test-abc' }, async ({ anrop, c, api }) => {
  await vanta(100);
  await api('/api/connect', { ...post, body: JSON.stringify({ username: 'kunden' }) });
  for (let i = 0; i < 9; i++) c.onEvent(like(i, 0));
  await vanta(200);
  const s = (await api('/api/status')).connection;
  assert.deepEqual([s.connected, s.viaMoln, anrop.length], [true, undefined, 1]);
}));
test('chattboten välkomnar inte om när rummet blir känt mitt i en ny live', () => {
  const b = skapaChattbot({ chatt: {}, nu: () => 1e10, las: () => ({ konto: 'kunden', installningar: { pa: true, valkommen: true }, live: { rum: 'gammalt', senast: 1000, halsade: ['anna'] } }) });
  b.handelse({ type: 'member', username: 'anna' }, '');          // ny live, via servern: rummet är okänt
  assert.equal(b.status().ko, 1, 'anna är ny i den här liven');
  b.handelse({ type: 'member', username: 'bo' }, 'nytt');        // appens egen anslutning tar över
  assert.equal(b.status().ko, 2, 'bytet får inte nollställa vilka som är hälsade');
  b.handelse({ type: 'member', username: 'anna' }, 'nytt');
  assert.equal(b.status().ko, 2, 'anna och bo, en gång var');
});
