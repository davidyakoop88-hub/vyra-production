'use strict';
// OBS-LÄNKEN FRÅN KUNDENS EGEN DATOR (David 2026-12-27, electron-app/obs-lank.js). Ett låtsat moln står bakom.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), vm = require('node:vm');
const { startaObsLank } = require('../obs-lank');

const NYCKEL = 'n'.repeat(43), vanta = ms => new Promise(r => setTimeout(r, ms));
const till = async (villkor, ms = 4000) => { const t = Date.now(); while (Date.now() - t < ms) { if (villkor()) return true; await vanta(20); } return false; };
let port = 48100;

async function rigg(t, { nere = false } = {}) {
  const moln = { status: 200, sett: [], strommar: new Set(), oppnade: 0, senasteId: [], nere };
  const m = http.createServer((q, s) => {
    moln.sett.push({ url: q.url, cookie: q.headers.cookie || '', metod: q.method, webb: q.headers['sec-fetch-site'] });
    if (moln.nere) return s.destroy();
    if (moln.status !== 200) { s.writeHead(moln.status, { 'content-type': 'application/json' }); return s.end('{"ok":false,"error":"nej"}'); }
    if (q.url === '/health/live') { s.writeHead(404, { date: 'Fri, 01 Jan 2027 10:00:00 GMT' }); return s.end(); }
    if (q.url.endsWith('/events/stream')) {
      moln.oppnade++; moln.senasteId.push(q.headers['last-event-id'] || '');
      s.writeHead(200, { 'content-type': 'text/event-stream' }); s.write(': hej\n\n'); moln.strommar.add(s); q.on('close', () => moln.strommar.delete(s)); return;
    }
    s.writeHead(200, { 'content-type': 'application/json' });
    s.end(JSON.stringify(q.url.endsWith('/goals') ? { ok: true, goals: [1] } : { ok: true, session: { sessionId: 's1' }, giftCounts: { Rose: 3 }, overlay: { id: 'o1', version: 7, state: { widgets: [{ id: 'w1' }] } } }));
  });
  await new Promise(r => m.listen(0, '127.0.0.1', r));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vyra-obs-'));
  const P = port++;
  const start = () => startaObsLank({ port: P, cloudOrigin: `http://127.0.0.1:${m.address().port}`, dataDir,
    hamtaStatisk: async p => { if (p === '/overlay.html') return { type: 'text/html', body: Buffer.from('<p>o') }; if (p === '/nere.html') throw new Error('nätet'); throw Object.assign(new Error('nej'), { status: 404 }); } });
  const r = { moln, dataDir, P, bas: `http://127.0.0.1:${P}`, server: await start(), start };
  t.after(async () => { m.closeAllConnections(); m.close(); r.server.closeAllConnections(); r.server.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  return r;
}
// En OBS-källa: läser strömmen och ansluter igen som EventSource gör.
function kalla(r) {
  const k = { text: '', anslutningar: 0, status: 0, stangd: false };
  const oppna = () => {
    const q = http.get(`${r.bas}/api/overlay-access/${NYCKEL}/events/stream`, s => {
      k.status = s.statusCode; if (s.statusCode !== 200) return s.resume();
      k.anslutningar++; s.setEncoding('utf8'); s.on('data', d => { k.text += d; }); s.on('close', () => { if (!k.stangd) setTimeout(oppna, 50); });
    });
    q.on('error', () => {}); k.q = q;
  };
  oppna(); k.stang = () => { k.stangd = true; k.q.destroy(); }; return k;
}
const ra = (r, headers, p = '/overlay.html') => new Promise((klar, fel) => http.get({ host: '127.0.0.1', port: r.P, path: p, headers }, s => { s.resume(); klar(s.statusCode); }).on('error', fel));

test('layouten kommer från molnet, och från datorn när molnet är nere — också efter omstart av appen', async t => {
  const r = await rigg(t), hamta = () => fetch(`${r.bas}/api/overlay-access/${NYCKEL}`);
  const forst = await (await hamta()).json();
  assert.equal(forst.overlay.version, 7); assert.equal(forst.session.sessionId, 's1');
  assert.ok(r.moln.sett.every(s => s.cookie === ''), 'kundens inloggning får aldrig följa med');
  r.moln.nere = true;
  r.server.closeAllConnections(); await new Promise(k => r.server.close(k)); r.server = await r.start();
  const utan = await hamta(); assert.equal(utan.status, 200);
  const kopia = await utan.json();
  assert.deepEqual(kopia.overlay, forst.overlay);
  assert.ok(!('session' in kopia) && !('giftCounts' in kopia), 'sändningen och räkningen hör till en annan stund');
  assert.ok(!fs.readdirSync(path.join(r.dataDir, 'obs-lank')).some(f => f.includes(NYCKEL)), 'nyckeln ligger inte i filnamnet');
});

test('en spärrad eller obetald länk slutar gälla, och den sparade layouten tas bort', async t => {
  const r = await rigg(t), hamta = () => fetch(`${r.bas}/api/overlay-access/${NYCKEL}`);
  await (await hamta()).json();
  for (const status of [401, 402]) { r.moln.status = status; assert.equal((await hamta()).status, status); }
  r.moln.nere = true;
  assert.equal((await hamta()).status, 502, 'inget sparat får visas efter ett nej');
});

test('tre källor delar en molnanslutning, och ett avbrott märks inte i OBS', async t => {
  const r = await rigg(t), k = [kalla(r), kalla(r), kalla(r)]; t.after(() => k.forEach(x => x.stang()));
  assert.ok(await till(() => r.moln.strommar.size === 1 && k.every(x => x.anslutningar === 1)));
  for (const s of r.moln.strommar) s.write('id: 5-1\nevent: goal\ndata: {"a":"å"}\n\n');
  assert.ok(await till(() => k.every(x => x.text.includes('{"a":"å"}'))));
  assert.equal(r.moln.oppnade, 1);
  for (const s of r.moln.strommar) s.destroy();
  assert.ok(await till(() => r.moln.oppnade === 2), 'appen öppnar igen själv');
  assert.equal(r.moln.senasteId[1], '5-1', 'och ber om det den missat');
  assert.ok(k.every(x => x.anslutningar === 1), 'källorna var anslutna hela tiden');
  assert.ok(await till(() => k.every(x => x.anslutningar === 2)), 'och ansluter sedan på nytt, så att en missad ändring hämtas');
  assert.equal(r.moln.oppnade, 2);
});

test('startas OBS medan molnet är nere är strömmen ändå öppen, och ett nej stänger den', async t => {
  const r = await rigg(t, { nere: true }), k = kalla(r); t.after(() => k.stang());
  assert.ok(await till(() => k.anslutningar === 1)); assert.equal(k.status, 200);
  r.moln.nere = false; r.moln.status = 402;
  assert.ok(await till(() => k.status === 402, 6000));
});

test('bara det en OBS-länk får läsa går att nå, och bara från datorn själv', async t => {
  const r = await rigg(t);
  assert.equal((await fetch(`${r.bas}/overlay.html?access=x`)).status, 200);
  assert.equal((await fetch(`${r.bas}/api/overlay-access/${NYCKEL}/goals`)).status, 200);
  assert.equal((await fetch(`${r.bas}/api/auth/me`)).status, 401);
  for (const p of ['/api/state', '/api/events', '/api/workspaces/1/overlays', '/api/connect']) assert.equal((await fetch(r.bas + p)).status, 404, p);
  assert.equal((await fetch(`${r.bas}/api/overlay-access/${NYCKEL}/goals`, { method: 'POST' })).status, 405);
  assert.equal((await fetch(`${r.bas}/api/overlay-access/kort`)).status, 401);
  assert.equal(await ra(r, { host: 'elak.example' }), 403, 'ett främmande namn som pekar hit');
  assert.equal(await ra(r, { host: `127.0.0.1:${r.P}`, origin: 'https://elak.example' }), 403);
  assert.equal(await ra(r, { host: `127.0.0.1:${r.P}` }), 200);
  assert.equal(r.moln.sett.filter(s => !s.url.includes('/overlay-access/')).length, 0, 'inget annat når molnet');
});

test('en sida som inte kan hämtas väntar i OBS i stället för att dö, och en borttagen är borttagen', async t => {
  const r = await rigg(t), nere = await fetch(`${r.bas}/nere.html`);
  assert.equal(nere.status, 503); assert.match(await nere.text(), /location\.reload/);
  assert.equal((await fetch(`${r.bas}/finns-inte.html`)).status, 404);
});

test('klockan är molnets, aldrig datorns', async t => {
  const r = await rigg(t);
  assert.equal((await fetch(`${r.bas}/health/live`)).headers.get('date'), 'Fri, 01 Jan 2027 10:00:00 GMT');
  r.moln.nere = true;
  assert.equal((await fetch(`${r.bas}/health/live`)).headers.get('date'), null);
});

test('arbetaren som väntar på appen svarar med en egen sida bara när appen är borta', async t => {
  const r = await rigg(t), kod = await (await fetch(`${r.bas}/obs-vanta.js`)).text(), lyss = {};
  let uppe = true;
  vm.runInNewContext(kod, { self: { addEventListener: (n, f) => { lyss[n] = f; }, skipWaiting() {}, clients: { claim() {} } }, Response, fetch: async () => { if (!uppe) throw new Error('nere'); return new Response('sidan'); } });
  const ga = mode => { let svar; lyss.fetch({ request: { mode }, respondWith: p => { svar = p; } }); return svar; };
  assert.equal(await (await ga('navigate')).text(), 'sidan');
  uppe = false;
  assert.match(await (await ga('navigate')).text(), /location\.reload/);
  assert.equal(ga('no-cors'), undefined, 'bilder och skript rörs inte');
});

// Servern nekar allt som har Sec-Fetch-Site (server/index.js franWebblasare). Källan i OBS skickar det till
// appen; börjar appen någon gång skicka det vidare slutar alla kunders widgetar att visas.
test('appens frågor till molnet ser aldrig ut som en webbläsares', async t => {
  const r = await rigg(t), h = { 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors' };
  for (const rest of ['', '/goals']) await ra(r, h, `/api/overlay-access/${NYCKEL}${rest}`);
  const k = kalla(r); await till(() => r.moln.oppnade > 0); k.stang();
  assert.ok(r.moln.sett.length >= 3, 'provet nådde inte molnet');
  assert.deepEqual(r.moln.sett.filter(x => x.webb), []);
});
