'use strict';
// BATTLE PÅ SKÄRM 2 (David 2026-12-27). Formerna är de uppmätta i tiktok-bridge/test/battle-kort.test.js och
// armies-mvp-tva-former.test.js: strängar för int64, armies nycklat på ankar-id.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { EventEmitter } = require('node:events');
const { skapaBattle, HANDSKE } = require('../battle-fonster');
const { lyssnaPaRum } = require('../tiktok-service');
const { startLocalServer } = require('../local-server');

const VI = '7276185677820527649', DE = '7210894820158882821', T0 = 1791577889000;
const givare = (id, namn, score, over = {}) => ({ userIdStr: id, nickname: namn, score: String(score), avatarThumb: { urlList: ['https://bild.test/' + id + '.png'] }, ...over });
function rigg({ sparat = null } = {}) {
  const r = { t: T0, oppnade: [], stangda: [], sparat, fel: false };
  r.b = skapaBattle({
    nu: () => r.t, las: () => r.sparat, spara: d => { r.sparat = JSON.parse(JSON.stringify(d)); },
    anslut: async (namn, k) => { r.oppnade.push(namn); if (r.fel) throw new Error('nej'); r.rum = { namn, ...k }; return { stang: () => r.stangda.push(namn) }; }
  });
  r.common = () => ({ createTime: String(r.t) });
  r.presentera = () => r.b.taEmot('LINK_LAYER', { x: [{ user: { userId: DE, displayId: 'viktor_x', nickName: 'Viktor' } }, { user: { userId: VI, displayId: 'mira', nickName: 'Mira' } }] }, VI);
  r.armies = (us, them, over = {}, id = 'm1') => ({ common: r.common(), battleId: id, battleSettings: { startTimeMs: String(T0), duration: 300 }, triggerReason: 1,
    armies: { ...(us === null ? {} : { [VI]: { hostscore: String(us), userArmies: { userArmies: [givare('1', 'leo', us - 10), givare('2', 'sara', 10)] } } }),
      ...(them === undefined ? {} : { [DE]: { hostscore: String(them), userArmies: { userArmies: [givare('9', 'amanda', them)] } } }) }, ...over });
  r.kort = (msgType, falt, anchorId, over = {}) => ({ common: r.common(), battleId: 'm1', msgType,
    [falt]: { anchorId, cardInfo: { sendUser: { user: { userId: '1' } }, effectTimeSec: String(r.t / 1000 + 3), effectLastDuration: '30', multiple: '5', ...over } } });
  r.sand = { konto: 'mira', live: true, egenAnslutning: true };
  r.puls = () => r.b.puls(r.sand);
  return r;
}

test('poäng, tid och stödlistor på rätt sida, och utan eget id visas ingenting', () => {
  const r = rigg();
  r.b.taEmot('LINK_MIC_ARMIES', r.armies(500, 300), '');
  assert.equal(r.b.status().lage, 'vantar', 'utan ankar-id får ingen sida gissas');
  r.b.taEmot('LINK_MIC_ARMIES', r.armies(500, 300), VI);
  const s = r.b.status();
  assert.deepEqual([s.lage, s.us, s.them, s.kvar], ['match', 500, 300, 300]);
  assert.deepEqual(s.vi.map(g => [g.namn, g.poang]), [['leo', 490], ['sara', 10]]);
  assert.deepEqual(s.de.map(g => g.namn), ['amanda']);
});

test('en anonym givare visas aldrig med namn eller bild', () => {
  const r = rigg(), d = r.armies(500, 300);
  d.armies[DE].userArmies.userArmies = [givare('9', 'hemlig', 300, { isEnigma: true })];
  r.b.taEmot('LINK_MIC_ARMIES', d, VI);
  const s = r.b.status();
  assert.deepEqual(s.de, [{ namn: '', bild: '', poang: 300, anonym: true }]);
  assert.doesNotMatch(JSON.stringify(s), /hemlig/);
});

test('DIMMA: vårt rum tappar deras poäng, motståndarens rum ger den ändå', async () => {
  const r = rigg(); r.presentera(); r.b.status();
  r.b.taEmot('LINK_MIC_ARMIES', r.armies(500, 300), VI);
  await r.puls();
  assert.deepEqual(r.oppnade, ['viktor_x'], 'motståndaren slås upp på sitt id');
  r.t += 1000; r.b.taEmot('LINK_MIC_BATTLE_ITEM_CARD', r.kort(3, 'useSmokeCard', DE), VI);
  assert.deepEqual(r.b.status().effekter, [], 'kortet gäller först när effekten börjar');
  r.t += 4000; r.b.taEmot('LINK_MIC_ARMIES', r.armies(600, 0), VI);
  let s = r.b.status();
  assert.deepEqual([s.them, s.osaker], [300, true], 'utan ny siffra: senast kända, märkt som osäker');
  assert.deepEqual(s.effekter, [{ typ: 'dimma', sida: 'de', kvar: 29, multipel: 0 }]);
  r.rum.pa('LINK_MIC_ARMIES', r.armies(600, 900));
  s = r.b.status();
  assert.deepEqual([s.us, s.them, s.osaker], [600, 900, false]);
  r.rum.pa('LINK_MIC_BATTLE_ITEM_CARD', { ...r.kort(3, 'useSmokeCard', DE), useSmokeCard: { anchorId: DE, cardInfo: { sendUser: { user: { userId: '1' } }, effectTimeSec: String(T0 / 1000 + 4), effectLastDuration: '30' } } });
  assert.equal(r.b.status().effekter.length, 1, 'samma kort från två rum räknas en gång');
  r.t += 31000; assert.deepEqual(r.b.status().effekter, []);
});

test('DIMMA de sista 20 sekunderna: poängen följer med ända in i mål, och slutsiffran blir rätt', async () => {
  for (const rum of [true, false]) {
    const r = rigg(); r.presentera(); r.b.status(); r.b.taEmot('LINK_MIC_ARMIES', r.armies(5000, 4000), VI); await r.puls();
    r.t = T0 + 277000; r.b.status(); r.b.taEmot('LINK_MIC_BATTLE_ITEM_CARD', r.kort(3, 'useSmokeCard', DE), VI);
    r.t = T0 + 281000; r.b.taEmot('LINK_MIC_ARMIES', r.armies(5000, 0), VI);
    let s = r.b.status(); assert.equal(s.kvar, 19); assert.equal(s.effekter[0].typ, 'dimma'); assert.deepEqual([s.them, s.osaker], [4000, true]);
    if (rum) { r.t = T0 + 295000; r.rum.pa('LINK_MIC_ARMIES', r.armies(5000, 5200)); s = r.b.status(); assert.deepEqual([s.them, s.osaker], [5200, false]); }
    r.t = T0 + 300500; r.b.taEmot('LINK_MIC_ARMIES', r.armies(5000, 5300, { triggerReason: 2 }), VI);
    s = r.b.status(); assert.deepEqual([s.lage, s.them, s.osaker, s.effekter.length], ['klar', 5300, false, 0], rum ? 'med rum' : 'utan rum');
  }
});

test('handsken visas på rätt sida med multipel, även Vault Glove', () => {
  const r = rigg(); r.b.taEmot('LINK_MIC_ARMIES', r.armies(500, 300), VI);
  r.b.taEmot('LINK_MIC_BATTLE_ITEM_CARD', r.kort(2, 'useCriticalStrikeCard', DE), VI);
  r.b.taEmot('LINK_MIC_BATTLE_ITEM_CARD', { common: r.common(), battleId: 'm1', msgType: 12, useVaultGloveCard: { anchorId: VI, cardInfo: { multiple: '3', common: { effectTimeSec: String(r.t / 1000), effectLastDuration: '30' } } } }, VI);
  r.t += 3000;
  assert.deepEqual(r.b.status().effekter.map(e => [e.typ, e.sida, e.multipel]), [['handske', 'de', 5], ['handske', 'vi', 3]]);
});

test('chatten kommer bara från motståndarens rum, och tre som skriver om handsken ger en varning', async () => {
  const r = rigg(); r.presentera(); r.b.status(); r.b.taEmot('LINK_MIC_ARMIES', r.armies(500, 300), VI); await r.puls();
  const skriv = (id, content) => r.rum.pa('CHAT', { user: { userId: id, nickname: 'n' + id }, content });
  r.b.taEmot('CHAT', { user: { userId: '1', nickname: 'leo' }, content: 'vår egen chatt' }, VI);
  skriv('a', 'spara handsken'); skriv('a', 'handsken nu'); skriv('b', 'use the glove');
  let s = r.b.status();
  assert.deepEqual(s.chatt.rader.map(x => x.text), ['spara handsken', 'handsken nu', 'use the glove']);
  assert.equal(s.varning, false, 'två personer räcker inte');
  skriv('c', '🧤'); assert.equal(r.b.status().varning, true);
  r.t += 61000; assert.equal(r.b.status().varning, false);
  for (const t of ['save it for the last minute', 'spara till slutet', 'los guantes ya']) assert.match(t, HANDSKE);
  for (const t of ['heja heja', 'elegant', 'jag sparar pengar', 'giganten']) assert.doesNotMatch(t, HANDSKE);
});

test('ansluter bara när fönstret är öppet, högst tre gånger per match, och stänger efter sig', async () => {
  const r = rigg(); r.presentera(); r.b.taEmot('LINK_MIC_ARMIES', r.armies(500, 300), VI);
  await r.puls(); assert.deepEqual(r.oppnade, [], 'stängt fönster: ingen extra anslutning');
  r.fel = true;
  for (let i = 0; i < 8; i++) { r.b.status(); await r.puls(); r.t += 21000; }
  assert.equal(r.oppnade.length, 3); assert.equal(r.b.status().chatt.lage, 'gick-inte');
  r.fel = false; r.b.taEmot('LINK_MIC_ARMIES', r.armies(5, 3, {}, 'm2'), VI); r.b.status(); await r.puls();
  assert.equal(r.oppnade.length, 4, 'ny match, nya försök'); assert.equal(r.b.status().chatt.lage, 'pa');
  r.t += 9000; await r.puls(); assert.deepEqual(r.stangda, ['viktor_x'], 'fönstret stängt: lyssnaren också');
});

test('en ny match nollar allt, och ett sent meddelande från den förra väcker den inte', async () => {
  const r = rigg(); r.presentera(); r.b.status(); r.b.taEmot('LINK_MIC_ARMIES', r.armies(500, 300), VI); await r.puls();
  const gammalt = r.rum;
  r.b.taEmot('LINK_MIC_ARMIES', r.armies(20, 10, {}, 'm2'), VI);
  gammalt.pa('CHAT', { user: { userId: 'a' }, content: 'gammal rad' }); gammalt.pa('LINK_MIC_ARMIES', r.armies(999, 999));
  r.b.taEmot('LINK_MIC_ARMIES', r.armies(999, 999), VI);
  const s = r.b.status();
  assert.deepEqual([s.id, s.us, s.them, s.chatt.rader.length], ['m2', 20, 10, 0]); assert.deepEqual(r.stangda, ['viktor_x']);
});

test('boosters: de tre bästa vid vinst, inte vid förlust, bort när de används och efter fem dagar', () => {
  const r = rigg();
  r.b.taEmot('LINK_MIC_ARMIES', r.armies(100, 300, { triggerReason: 2 }), VI);
  assert.deepEqual(r.b.status().boosters, [], 'förlust ger ingen booster'); assert.equal(r.b.status().lage, 'klar');
  const vinst = () => r.armies(500, 300, { triggerReason: 2 }, 'm1');
  const v = rigg(); v.b.taEmot('LINK_MIC_ARMIES', vinst(), VI); v.b.taEmot('LINK_MIC_ARMIES', vinst(), VI);
  assert.deepEqual(v.b.status().boosters.map(b => [b.namn, b.antal, b.saker, b.kvarMs]), [['leo', 1, false, 5 * 86400000], ['sara', 1, false, 5 * 86400000]]);
  const om = rigg({ sparat: v.sparat }); assert.equal(om.b.status().boosters.length, 2, 'överlever en omstart');
  om.b.taEmot('GIFT', { user: { userId: '2' } }, VI); assert.deepEqual(om.b.status().boosters.map(b => [b.namn, b.aktiv]), [['sara', true], ['leo', false]]);
  om.b.taEmot('LINK_MIC_ARMIES', om.armies(500, 300), VI); om.b.taEmot('LINK_MIC_BATTLE_ITEM_CARD', om.kort(2, 'useCriticalStrikeCard', VI), VI);
  assert.deepEqual(om.b.status().boosters.map(b => b.namn), ['sara'], 'leo använde sin');
  om.t += 5 * 86400000 + 1; assert.deepEqual(om.b.status().boosters, []);
});

test('fler än två sidor visar ingen poäng', () => {
  const r = rigg(), d = r.armies(500, 300); d.armies['3'] = { hostscore: '1' };
  r.b.taEmot('LINK_MIC_ARMIES', d, VI); assert.equal(r.b.status().lage, 'flera');
});

test('via molnet öppnas en egen lyssnare bara med öppet fönster, och den släpps när appen själv ansluter', async () => {
  const r = rigg(); r.sand.egenAnslutning = false;
  await r.puls(); assert.deepEqual(r.oppnade, []);
  r.b.status(); await r.puls(); await r.puls(); assert.deepEqual(r.oppnade, ['mira']);
  r.rum.pa('LINK_MIC_ARMIES', r.armies(7, 5), VI); assert.equal(r.b.status().us, 7);
  r.sand.egenAnslutning = true; await r.puls(); assert.deepEqual(r.stangda, ['mira']);
});

test('Matchpoäng under dimma: bara på begäran, i egna fält, och slut när dimman är slut', async () => {
  const r = rigg(); r.presentera(); r.b.taEmot('LINK_MIC_ARMIES', r.armies(5000, 4000), VI); await r.puls();
  assert.deepEqual(r.oppnade, [], 'utan begäran öppnas aldrig motståndarens live');
  r.b.behovs(); await r.puls(); assert.deepEqual(r.oppnade, ['viktor_x']); assert.equal(r.b.dimmaPoang(), null, 'ingen dimma, inget extra');
  r.b.taEmot('LINK_MIC_BATTLE_ITEM_CARD', r.kort(3, 'useSmokeCard', DE), VI); r.t += 4000;
  assert.deepEqual(r.b.dimmaPoang(), { battleId: 'm1', scoreUs: 5000, scoreThem: 0, remainingSec: 296, mistSec: 29, mistScore: 4000, mistOld: true });
  r.rum.pa('LINK_MIC_ARMIES', r.armies(5000, 5200));
  assert.deepEqual([r.b.dimmaPoang().mistScore, r.b.dimmaPoang().mistOld], [5200, false]);
  r.t += 31000; assert.equal(r.b.dimmaPoang(), null);
  r.t += 160000; await r.puls(); assert.deepEqual(r.stangda, ['viktor_x'], 'begäran löper ut');
  const e = rigg(); e.b.behovs(); e.b.taEmot('LINK_MIC_ARMIES', e.armies(50, 40), VI); e.b.taEmot('LINK_MIC_BATTLE_ITEM_CARD', e.kort(3, 'useSmokeCard', VI), VI); e.t += 4000;
  assert.equal(e.b.dimmaPoang(), null, 'vår egen dimma döljer inget för oss');
});

test('dimmans poäng går hela vägen: lokala strömmen till OBS och molnet', async t => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'vyra-dimma-')), MOLN = 'https://vyra-cloud.invalid', OV = '0f8e2c1a-1111-4222-8333-944455556666';
  const akta = global.fetch, tillMoln = []; let begart = 0; t.after(() => { global.fetch = akta; });
  global.fetch = async (url, init = {}) => {
    const u = new URL(String(url)); if (u.origin !== MOLN) return akta(url, init);
    if (init.method === 'POST') tillMoln.push(JSON.parse(init.body));
    return new Response('{"ok":true}', { status: u.pathname.endsWith('/stream') ? 503 : 200 });
  };
  const s = await startLocalServer(dir, 0, { dataDir: dir, cloudOrigin: MOLN, cloudSession: () => 'x=y', cloudIdentity: () => ({ workspaceId: 'ws-1' }), molnstromPulsMs: 60000, createLiveConnector: () => ({}),
    battle: { status: () => ({}), puls: async () => {}, stang() {}, taEmot() {}, behovs: () => begart++, dimmaPoang: () => ({ battleId: 'm1', scoreUs: 5, scoreThem: 0, mistSec: 12, mistScore: 77, mistOld: true, skrap: 1 }) } });
  const bas = 'http://127.0.0.1:' + s.address().port;
  assert.deepEqual(await (await akta(bas + '/api/battle?dimma=1')).json(), { ok: true, battle: true }); assert.equal(begart, 1);
  const ac = new AbortController(), svar = await akta(bas + '/api/lokal/handelser?overlay=' + OV, { signal: ac.signal, headers: { origin: MOLN } }), las = svar.body.getReader();
  let txt = ''; const slut = Date.now() + 5000;
  while (!/mistScore.*\n\n/s.test(txt) && Date.now() < slut) { const b = await las.read(); if (b.done) break; txt += Buffer.from(b.value).toString(); }
  ac.abort(); await new Promise(k => { s.close(k); s.closeAllConnections?.(); });
  const rad = JSON.parse(txt.split('\n').find(x => /mistScore/.test(x)).replace(/^data: /, ''));
  for (const e of [rad, tillMoln.find(x => x.type === 'matchscore')]) assert.deepEqual([e.type, e.scoreThem, e.mistSec, e.mistScore, e.mistOld, 'skrap' in e], ['matchscore', 0, 12, 77, true, false]);
});

test('trasiga meddelanden kraschar aldrig', () => {
  const r = rigg();
  for (const t of ['LINK_MIC_BATTLE', 'LINK_MIC_ARMIES', 'LINK_MIC_BATTLE_ITEM_CARD', 'LINK_LAYER', 'CHAT']) for (const d of [null, undefined, {}, { msgType: 3 }, { battleId: 'x', armies: [null] }, { msgType: 4, awardCardNotice: { awardedUsers: [null, {}] } }]) r.b.taEmot(t, d, VI);
  assert.ok(r.b.status().lage);
});

test('lyssnaPaRum: streamerns id följer med, och en stängd lyssnare säger ingenting mer', async () => {
  let c; class Falsk extends EventEmitter { constructor(n) { super(); this.n = n; c = this; } async connect() {} async disconnect() { this.stangd = true; } async fetchRoomInfo() { return { data: { owner: { id_str: VI } } }; } }
  const fick = []; let slut = 0;
  const rum = await lyssnaPaRum('mira', { eget: true, pa: (t, d, id) => fick.push([t, id]), slut: () => slut++ }, Falsk);
  const { WebcastEvent } = require('tiktok-live-connector');
  c.emit(WebcastEvent.LINK_MIC_ARMIES, {}); assert.deepEqual(fick, [['LINK_MIC_ARMIES', VI]]);
  c.emit(WebcastEvent.STREAM_END); assert.equal(slut, 1); assert.equal(c.stangd ?? await Promise.resolve().then(() => c.stangd), true);
  c.emit(WebcastEvent.CHAT, {}); assert.equal(fick.length, 1); rum.stang(); assert.equal(slut, 1);
});

test('/api/battle: finns-frågan startar inget, GET ger ställningen, och filen följer med i paketet', async () => {
  let fragor = 0, puls = 0, stangd = 0, ra = null; const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'vyra-battle-'));
  const s = await startLocalServer(dir, 0, { dataDir: dir, createLiveConnector: cb => { ra = cb.onRa; return {}; },
    battle: { status: () => { fragor++; return { lage: 'vantar', boosters: [] }; }, puls: async () => { puls++; }, stang: () => stangd++, taEmot: (...a) => { ra.a = a; } } });
  const bas = 'http://127.0.0.1:' + s.address().port;
  assert.deepEqual(await (await fetch(bas + '/api/battle?finns=1')).json(), { ok: true, battle: true }); assert.equal(fragor, 0);
  assert.equal((await (await fetch(bas + '/api/battle')).json()).lage, 'vantar');
  ra('CHAT', { a: 1 }, VI); assert.deepEqual(ra.a, ['CHAT', { a: 1 }, VI]);
  await new Promise(k => setTimeout(k, 1100)); assert.ok(puls >= 1);
  await new Promise(k => { s.close(k); s.closeAllConnections?.(); }); assert.equal(stangd, 1);
  assert.ok(require('../package.json').build.files.includes('battle-fonster.js'), 'annars kraschar appen vid start');
});
