'use strict';
// David live 2026-12-24. Två fel på samma kväll:
//  1. Sidhuvudet sa OFFLINE i en halvtimme medan gåvorna kom in. Appen hade startats om mitt i sändningen
//     och live:start skickas bara en gång.
//  2. Gåvofyrverkeriet tystnade när appen minimerades: raketerna signalerar sina ljud när de ritas.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
const las = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const vanta = (ms = 20) => new Promise(r => setTimeout(r, ms));
const fonster = [];
test.after(() => { closeAll(); for (const w of fonster) { try { w.VyraLive?.stop?.() } catch {} try { w.close() } catch {} } });
const SESSION = '11111111-1111-4111-8111-111111111111';

function klient({ url = 'https://vyra.example/studio.html', svar = {}, status = null } = {}) {
  const w = new JSDOM('<!doctype html><body><header></header><main id="view"></main></body>', { url, runScripts: 'outside-only' }).window;
  fonster.push(w);
  w.EventSource = class { addEventListener() {} close() {} };
  w.fetch = async u => {
    if (status && String(u).endsWith('/status')) return { ok: true, headers: { get: () => null }, json: async () => status };
    throw new Error('svarar inte');
  };
  w.toast = () => {}; w.state = {}; w.save = () => {};
  const behandlat = [];
  w.VyraLiveSession = { runtime: () => ({ aktivSession: () => null, behandla: e => behandlat.push(e) }) };
  w.VyraAuth = { lastDetail: () => ({ user: {}, workspaces: [{ id: 'ws-1' }] }),
    api: async () => ({ ok: true, connection: { active: true, tiktok_username: 'prov' }, ...svar }) };
  const signaler = [];
  w.addEventListener('vyra-live-session', e => signaler.push(e.detail));
  w.eval(las('cloud-fields.js'));
  w.eval(las('live-client.js'));
  return { w, signaler, behandlat, live: () => w.VyraLive.tillstand().live,
    slut: () => w.dispatchEvent(new w.CustomEvent('vyra-live-session', { detail: { event: 'live:end', sessionId: SESSION } })) };
}

test('appen: kommer händelserna in visas LIVE även när startbeskedet missats', async () => {
  const d = c => ({ ok: true, connection: { username: 'prov', mode: 'live', ...c } });
  const pa = klient({ url: 'http://127.0.0.1:4173/studio.html', status: d({ connected: true, state: 'live', viaMoln: true }) });
  await pa.w.VyraLive.status();
  assert.equal(pa.live(), 'aktiv');
  const av = klient({ url: 'http://127.0.0.1:4173/studio.html', status: d({ connected: false, state: 'idle' }) });
  await av.w.VyraLive.status();
  assert.equal(av.live(), 'inte aktiv');
});

test('webben: serverns pågående sändning ger LIVE utan att skicka ett live:start', async () => {
  const k = klient({ svar: { session: { sessionId: SESSION, startedAt: new Date().toISOString() } } });
  assert.equal(k.live(), 'inte aktiv');
  await k.w.VyraLive.status();
  assert.equal(k.live(), 'aktiv');
  assert.deepEqual([k.signaler.length, k.behandlat.length], [0, 0], 'ett live:start här nollställer topplistorna mitt i sändningen');
  k.slut();
  assert.equal(k.live(), 'inte aktiv');
});

// 2026-12-30: "Du är live" stod kvar i timmar efter sändningen, för live:end kom medan sidan var stängd.
const { skapaLiveSession } = require('../live-session-client.js');
function medSparad(k) {
  const lager = { 'vyra-live-session-aktiv': SESSION };
  const minne = skapaLiveSession({ lagring: { getItem: n => lager[n] ?? null, setItem: (n, v) => { lager[n] = v; } },
    signalera: (namn, detail) => k.w.dispatchEvent(new k.w.CustomEvent(namn, { detail })) });
  k.w.VyraLiveSession = { runtime: () => minne };
  return { minne, lager };
}
test('en gammal sparad sändning glöms när servern säger att ingen pågår, i webben och i appen', async () => {
  const lokalt = { ok: true, connection: { username: 'prov', mode: 'live', connected: false, state: 'idle' } };
  for (const extra of [{}, { url: 'http://127.0.0.1:4173/studio.html', status: lokalt }]) {
    const k = klient({ svar: { session: null }, ...extra }), { lager } = medSparad(k);
    assert.equal(k.live(), 'aktiv');
    await k.w.VyraLive.status(); await vanta();
    assert.equal(k.live(), 'inte aktiv');
    assert.equal(lager['vyra-live-session-aktiv'], '');
    assert.deepEqual(k.signaler.map(s => s.event), ['live:end'], 'inget live:start: det nollställer topplistorna');
  }
});
test('en sparad sändning står kvar när servern inte vet, och när en ny startar under frågan', async () => {
  const k = klient(), { minne } = medSparad(k);
  await k.w.VyraLive.status();
  assert.equal(minne.aktivSession(), SESSION);
  const ny = '22222222-2222-4222-8222-222222222222', n = klient(), m = medSparad(n);
  n.w.VyraAuth.api = async () => {
    m.minne.behandla({ type: 'livesession', event: 'live:start', eventId: 'live:start:' + ny, sessionId: ny });
    return { ok: true, connection: { active: true, tiktok_username: 'prov' }, session: null };
  };
  await n.w.VyraLive.status();
  assert.equal(m.minne.aktivSession(), ny);
});

test('webben: utan session i svaret är ett sparat konto fortfarande inte LIVE', async () => {
  for (const svar of [{}, { session: null }]) {
    const k = klient({ svar });
    await k.w.VyraLive.status();
    assert.equal(k.live(), 'inte aktiv');
  }
});

test('webben: en färsk TikTok-händelse räcker, men inte test, gammalt eller efter slutet', () => {
  const like = o => ({ type: 'like', id: 'e' + Math.random(), username: 'a', count: 1, at: Date.now(), ...o });
  const nej = klient();
  nej.w.VyraLive.ingest(like({ id: 'test-1' }));
  nej.w.VyraLive.ingest(like({ __simulerad: true }));
  nej.w.VyraLive.ingest(like({ at: Date.now() - 10 * 60000 }));
  nej.w.VyraLive.ingest(like({ at: undefined }));
  assert.equal(nej.live(), 'inte aktiv');
  const ja = klient();
  ja.w.VyraLive.ingest(like());
  assert.equal(ja.live(), 'aktiv');
  ja.slut();
  assert.equal(ja.live(), 'inte aktiv');
  ja.w.VyraLive.ingest(like({ at: Date.now() - 5000 }));
  assert.equal(ja.live(), 'inte aktiv', 'en eftersläntrare från före slutet tände LIVE igen');
});

test('servern skickar den pågående sändningen i statussvaret, bakom sin flagga', () => {
  const i = las('server/index.js'), fran = i.indexOf('const svar={ok:true,connection:q.rows[0]||null');
  assert.ok(fran > 0);
  assert.match(i.slice(fran, fran + 700), /VYRA_SANDNINGSIDENTITET==='1'.*svar\.session=await StreamSessions\.aktivSession\(\{workspaceId\}\)/s);
});

// ---- ljudet --------------------------------------------------------------------------------------
function fyrverkeri({ url = 'http://127.0.0.1:4173/studio.html?open=layout', app = true, dold = true, nod = true, tema = 'raketer' } = {}) {
  const wid = { id: 'fw1', type: 'templateGiftFireworks', x: 10, y: 10, width: 360, title: 'x', fwMin: 1, fwSound: true, fwTheme: tema };
  const h = createDom({ url, state: { widgets: [wid], projectName: 'dold' } });
  h.load('overlay-sanitize.js'); h.load('gift-fireworks.js');
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(`window.__ljud=[];window.Audio=function(src){window.__ljud.push(src);return{play(){return Promise.resolve()},pause(){}}};
    ${app ? "Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 VYRA/1.2.11 Chrome/140 Electron/43.0.0 Safari/537.36',configurable:true});" : ''}
    Object.defineProperty(document,'hidden',{value:${dold},configurable:true});
    state.widgets.length=0;state.widgets.push(${JSON.stringify(wid)});view='editor';
    document.querySelector('#view').innerHTML=${nod ? "'<div class=\"editor-shell\"><div class=\"canvas\">'+wh(state.widgets[0])+'</div></div>'" : "''"};
    triggerGiftFireworks({id:'g1',name:'Lina',combo:1,value:1,diamonds:1,coins:1});`);
  return () => [...h.window.__ljud].map(s => /uppskjutning/.test(s) ? 'vissling' : 'smäll');
}

test('minimerad app: en vissling och en smäll, fast raketerna inte ritas', async () => {
  const lat = fyrverkeri();
  assert.deepEqual(lat(), ['vissling']);
  await vanta(1600);
  assert.deepEqual(lat(), ['vissling', 'smäll']);
});

test('appen på en annan sida än Layout: ljudet hörs ändå', async () => {
  const lat = fyrverkeri({ dold: false, nod: false });
  await vanta(1600);
  assert.deepEqual(lat(), ['vissling', 'smäll']);
});

test('synligt fönster, bakgrundsflik på hemsidan och overlay får inget extra ljud', async () => {
  const alla = [fyrverkeri({ dold: false }), fyrverkeri({ url: 'https://vyralive.app/studio.html?open=layout', app: false }),
    fyrverkeri({ app: false }), fyrverkeri({ url: 'http://127.0.0.1:4173/studio.html?overlay=1' }),
    fyrverkeri({ url: 'http://127.0.0.1:4173/studio.html?overlay=1', nod: false })];
  await vanta(1600);
  for (const lat of alla) assert.deepEqual(lat(), []);
});

test('ett osynligt visningsnamn ersätts av användarnamnet, alla andra namn rörs inte', () => {
  const k = klient(), namn = [];
  k.w.addEventListener('vyra-live-event', e => namn.push(e.detail.name));
  const in_ = name => k.w.VyraLive.ingest({ type: 'member', id: 'm' + Math.random(), name, username: 'anna_1', at: Date.now() });
  const osynliga = ['\ufff4\ufff4 \ufff4', '\u3164', '\u200b\u200d', '\u2800'], synliga = ['.', '🔥', 'زينب', '꧁𓊈𒆜zεuš♛𒆜𓊉꧂', '🤙🏼Pachi', '1'];
  [...osynliga, ...synliga].forEach(in_);
  assert.deepEqual(namn, [...osynliga.map(() => 'anna_1'), ...synliga]);
});
