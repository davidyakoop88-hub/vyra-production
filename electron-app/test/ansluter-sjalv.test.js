'use strict';
// APPEN ANSLUTER SJÄLV TILL TIKTOK (2026-12-29). När serverns händelser visar att kundens konto sänder öppnar appen sin
// egen anslutning, utan att kunden trycker på något.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { startLocalServer } = require('../local-server');
const { skapaChattbot } = require('../chattbot');
const CLOUD = 'https://vyra-cloud.invalid', vanta = ms => new Promise(r => setTimeout(r, ms));

async function medApp(t, port, { id = 'gift:7724838024375159574', namn = 'kunden', svar = 'ok' } = {}, kor) {
  const riktig = global.fetch, anrop = [];
  t.after(() => { global.fetch = riktig; });
  global.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.origin !== CLOUD) return riktig(url, init);
    if (u.pathname.endsWith('/events/stream')) return new Response(new ReadableStream({ start(c) {
      c.enqueue(new TextEncoder().encode(`id: 1-0\nevent: live\ndata: ${JSON.stringify({ id, type: 'gift', username: 'anna' })}\n\n`));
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
test('appens egen anslutning lever på sina händelser, och en tyst minut är inget avbrott', async t => medApp(t, 45506, {}, async ({ c, api }) => {
  await vanta(250);
  const riktigNu = Date.now; let fram = 0; Date.now = () => riktigNu() + fram;
  try {
    fram = 60000; assert.equal((await api('/api/status')).connection.state, 'live');
    c.onEvent({ type: 'viewer', eventKey: 'viewer:1', count: 5 });
    fram = 140000; assert.equal((await api('/api/status')).connection.state, 'live');
  } finally { Date.now = riktigNu; }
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
