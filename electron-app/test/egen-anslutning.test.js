'use strict';
// APPENS EGEN TIKTOK-ANSLUTNING SKA GÖRA SAMMA SAK SOM MOLNBRYGGAN (2026-12-29).
//
// Fyra fel satt bara i appens anslutning: ingen ny anslutning efter ett avbrott, matcher som slutade 0–0,
// handskar och boost som aldrig skickades och fanklubb-stickers som inte kändes igen.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { startLocalServer } = require('../local-server');
const N = require('../../tiktok-bridge/normalizer');
const ROOT = path.join(__dirname, '..', '..');

const vanta = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

// En anslutning per försök, i ordning. `svar` bestämmer hur varje försök går: 'ok' eller ett fel.
function medTjanst(svar = [], rumsfel = 0) {
  const id = require.resolve('tiktok-live-connector'), sparad = require.cache[id], anslutningar = [];
  class Fejk {
    constructor() { this.h = new Map(); this.nr = anslutningar.push(this) - 1; }
    on(k, fn) { this.h.set(k, [...(this.h.get(k) || []), fn]); }
    skicka(k, d) { for (const fn of this.h.get(k) || []) fn(d); }
    async connect() { const s = svar[this.nr]; if (s instanceof Error) throw s; return { roomId: '76' }; }
    async fetchRoomInfo() { if (rumsfel-- > 0) throw new Error('nej'); return { data: { owner: { id_str: '1' } } }; }
    async disconnect() {}
  }
  const E = Object.fromEntries(['CHAT', 'GIFT', 'FOLLOW', 'EMOTE', 'LINK_MIC_BATTLE', 'LINK_MIC_ARMIES', 'LINK_MIC_BATTLE_TASK',
    'LINK_MIC_BATTLE_ITEM_CARD', 'STREAM_END', 'CONTROL_MESSAGE'].map(k => [k, k]));
  require.cache[id] = { id, filename: id, loaded: true, exports: { TikTokLiveConnection: Fejk, WebcastEvent: E, ControlEvent: { DISCONNECTED: 'av', ERROR: 'fel' } } };
  const tid = require.resolve('../tiktok-service');
  delete require.cache[tid];
  try {
    const ut = [], lage = [];
    const tjanst = require('../tiktok-service').createTikTokService({ onStatus: s => lage.push(s), onEvent: e => ut.push(e) });
    return { tjanst, ut, lage, anslutningar };
  } finally { if (sparad) require.cache[id] = sparad; else delete require.cache[id]; delete require.cache[tid]; }
}
const klocka = t => t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1.8e12 });
const gava = (msgId, over = {}) => ({ userId: 'a', uniqueId: 'a', nickname: 'a', giftId: 5655, giftName: 'Rose', repeatCount: 1, repeatEnd: 1, diamondCount: 1, gift: { type: 1 }, common: { msgId }, ...over });

test('kopiorna av matchens, handskarnas och stickers regler är ordagranna', () => {
  const kod = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
  const app = kod('electron-app/tiktok-fields.js'), moln = kod('tiktok-bridge/normalizer.js');
  const fn = (k, namn) => { const i = k.indexOf('\nfunction ' + namn + '('); assert.ok(i >= 0, namn + ' saknas'); return k.slice(i, k.indexOf('\n}', i) + 2); };
  for (const namn of ['karta', 'armelag', 'battleFields', 'matchKvarSek', 'ligaFields', 'battleTaskFields', 'boostFordrojningMs', 'arBoostFonster',
    'battleKortFields', 'arGloveKort', 'kortFordrojningMs', 'emoteFields']) assert.equal(fn(app, namn), fn(moln, namn), namn + ' har glidit isär');
});

test('ett avbrott ger nya försök tills det går, och widgetarna får händelser igen', async t => {
  klocka(t);
  const { tjanst, ut, lage, anslutningar } = medTjanst(['ok', new Error('nätet är nere'), 'ok']);
  await tjanst.connect('prov'); await vanta();
  anslutningar[0].skicka('av');
  assert.equal(lage.at(-1).state, 'reconnecting');
  assert.equal(lage.at(-1).reconnectAttempt, 1);
  assert.ok(lage.at(-1).retryInMs > 0);
  t.mock.timers.tick(1300); await vanta();
  assert.equal(anslutningar.length, 2);
  assert.equal(lage.at(-1).reconnectAttempt, 2);
  t.mock.timers.tick(2500); await vanta();
  assert.equal(anslutningar.length, 3);
  assert.deepEqual([lage.at(-1).connected, lage.at(-1).state, lage.at(-1).reconnectAttempt, lage.at(-1).retryInMs], [true, 'live', 0, 0]);
  anslutningar[2].skicka('GIFT', gava('ny'));
  assert.equal(ut.filter(e => e.type === 'gift').length, 1);
});

test('gamla gåvor som TikTok skickar om vid ny anslutning räknas inte igen, inte heller en combos mellanram', async t => {
  klocka(t);
  const { tjanst, ut, anslutningar } = medTjanst();
  await tjanst.connect('prov'); await vanta();
  anslutningar[0].skicka('GIFT', gava('hel'));
  anslutningar[0].skicka('GIFT', gava('mellan', { userId: 'b', uniqueId: 'b', repeatCount: 3, repeatEnd: 0 }));
  anslutningar[0].skicka('GIFT', gava('slut', { userId: 'b', uniqueId: 'b', repeatCount: 5 }));
  t.mock.timers.tick(300000);
  anslutningar[0].skicka('av');
  t.mock.timers.tick(1300); await vanta();
  for (const g of [gava('hel'), gava('mellan', { userId: 'b', uniqueId: 'b', repeatCount: 3, repeatEnd: 0 }), gava('under-avbrottet', { userId: 'c', uniqueId: 'c' })]) anslutningar[1].skicka('GIFT', g);
  t.mock.timers.tick(20000);
  assert.deepEqual(ut.filter(e => e.type === 'gift').map(e => [e.username, e.count]), [['a', 1], ['b', 5], ['c', 1]]);
});

test('inga nya försök när sändningen tar slut eller användaren kopplar från', async t => {
  klocka(t);
  const a = medTjanst();
  await a.tjanst.connect('prov'); await vanta();
  a.anslutningar[0].skicka('STREAM_END', {}); a.anslutningar[0].skicka('av');
  t.mock.timers.tick(60000); await vanta();
  assert.equal(a.anslutningar.length, 1);
  assert.equal(a.lage.at(-1).state, 'ended');
  const b = medTjanst();
  await b.tjanst.connect('prov'); await vanta();
  b.anslutningar[0].skicka('av');
  await b.tjanst.disconnect();
  t.mock.timers.tick(60000); await vanta();
  assert.equal(b.anslutningar.length, 1);
  assert.equal(b.lage.at(-1).state, 'disconnected');
});

test('säger TikTok i tio minuter att kontot inte sänder slutar försöken', async t => {
  klocka(t);
  class UserOfflineError extends Error {}
  const { tjanst, lage, anslutningar } = medTjanst(['ok', ...Array.from({ length: 200 }, () => new UserOfflineError("The requested user isn't online :("))]);
  await tjanst.connect('prov'); await vanta();
  anslutningar[0].skicka('av');
  for (let i = 0; i < 700; i++) { t.mock.timers.tick(1000); await vanta(); }
  assert.equal(lage.at(-1).state, 'ended');
  const antal = anslutningar.length;
  t.mock.timers.tick(60000); await vanta();
  assert.equal(anslutningar.length, antal);
});

test('ett första försök som misslyckas säger det direkt och försöker inte i bakgrunden', async t => {
  klocka(t);
  const { tjanst, lage, anslutningar } = medTjanst([new Error('nej')]);
  await assert.rejects(tjanst.connect('prov'), /sänder LIVE/);
  assert.equal(lage.at(-1).state, 'failed');
  t.mock.timers.tick(60000); await vanta();
  assert.equal(anslutningar.length, 1);
});

const slut = { battleId: 'M1', action: 5, common: { msgId: 'b1', createTime: '1800000000000' }, armies: { 1: { hostscore: '206' }, 2: { hostscore: '389' } }, battleComboV2: { 1: { comboCount: '2' }, 2: { comboCount: '0' } } };
test('matchslutet bär rätt poäng, matchens id och vinstsviten — samma som molnet', async t => {
  klocka(t);
  const { tjanst, ut, anslutningar } = medTjanst();
  await tjanst.connect('prov'); await vanta();
  anslutningar[0].skicka('LINK_MIC_BATTLE', slut);
  const e = ut.find(x => x.type === 'battle'), m = N.battleFields(slut, '1');
  assert.deepEqual([e.scoreUs, e.scoreThem, e.battleId, e.battleStatus, e.winsUs, e.winsThem], [206, 389, 'M1', 'battle_finished', 2, 0]);
  // Avsändarfälten hör inte till matchen: appens baseUser bär inget userId.
  const avsandare = N.baseUser(slut);
  for (const [k, v] of Object.entries(m)) if (!(k in avsandare)) assert.deepEqual(e[k], v, k);
});

test('handsken skickas när den börjar gälla, en gång, och bara till vår sida', async t => {
  klocka(t);
  const { tjanst, ut, anslutningar } = medTjanst();
  await tjanst.connect('prov'); await vanta();
  const kort = (msgId, till, sandare) => ({ msgType: 2, battleId: 'M1', common: { msgId, createTime: String(1.8e12) },
    useCriticalStrikeCard: { anchorId: till, cardInfo: { multiple: '5', effectLastDuration: '30', effectTimeSec: String(1.8e9 + 3), sendUser: { user: { userId: sandare } } } } });
  const c = anslutningar[0], handskar = () => ut.filter(e => e.type === 'glove');
  c.skicka('LINK_MIC_BATTLE_ITEM_CARD', kort('k1', '1', 'x'));
  c.skicka('LINK_MIC_BATTLE_ITEM_CARD', kort('k2', '1', 'x'));
  c.skicka('LINK_MIC_BATTLE_ITEM_CARD', kort('k3', '2', 'y'));
  assert.equal(handskar().length, 0);
  t.mock.timers.tick(3000);
  assert.deepEqual(handskar().map(e => [e.multiplier, e.durationSec, e.battleId]), [[5, 30, 'M1']]);
  c.skicka('LINK_MIC_BATTLE_TASK', { taskMessageType: 0, battleId: 'M1', common: { msgId: 't1', createTime: String(1.8e12) }, start: { config: { rewardConfig: { rewardMultiple: 3, duration: 60, rewardStartTimestamp: 1.8e9 + 100 } } } });
  c.skicka('av'); t.mock.timers.tick(1300); await vanta();
  t.mock.timers.tick(100000);
  assert.deepEqual(handskar().map(e => e.multiplier), [5, 3], 'boosten ska överleva ett kort avbrott');
  anslutningar[1].skicka('LINK_MIC_BATTLE_TASK', { taskMessageType: 0, battleId: 'M2', common: { msgId: 't2', createTime: String(1.8e12) }, start: { config: { rewardConfig: { rewardMultiple: 2, duration: 60, rewardStartTimestamp: 1.8e9 + 200 } } } });
  anslutningar[1].skicka('STREAM_END', {});
  t.mock.timers.tick(300000);
  assert.equal(handskar().length, 2, 'en boost får inte tändas efter att sändningen är slut');
});

test('en fanklubb-sticker känns igen både från EMOTE och i en kommentar', async t => {
  klocka(t);
  const { tjanst, ut, anslutningar } = medTjanst();
  await tjanst.connect('prov'); await vanta();
  const emote = { emoteId: 's1', packageId: 'fansclub', emoteScene: 3, image: { urlList: ['https://p16.tiktokcdn.com/s.png'] } };
  anslutningar[0].skicka('EMOTE', { common: { msgId: 'e1' }, emoteList: [emote] });
  anslutningar[0].skicka('CHAT', { common: { msgId: 'c1' }, content: 'hej', emotes: [{ index: 0, emote }] });
  anslutningar[0].skicka('CHAT', { common: { msgId: 'c2' }, content: 'hej', emotes: [] });
  assert.deepEqual(ut.filter(e => e.type === 'subscriberemote').map(e => [e.emote, e.emotePaket]), [['s1', 'fansclub'], ['s1', 'fansclub']]);
  assert.equal(ut.filter(e => e.type === 'chat').length, 2);
});

test('fälten överlever appens och molnets vitlista', async () => {
  const server = await startLocalServer(ROOT, 45391, {});
  try {
    const post = kropp => fetch('http://127.0.0.1:45391/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(kropp) });
    await post({ type: 'battle', eventKey: 'v1', scoreUs: 206, scoreThem: 389, battleId: 'M1', winsUs: 0, winsThem: 2, ligaText: 'C1', ligaVisa: true, ligaPoang: 7 });
    await post({ type: 'subscriberemote', eventKey: 'v2', emote: 's1', emotePaket: 'fansclub', emoteScene: 3 });
    await post({ type: 'battle', eventKey: 'v3' });
    const rader = (await (await fetch('http://127.0.0.1:45391/api/events?after=0')).json()).events, e = k => rader.find(x => x.eventKey === k);
    assert.deepEqual([e('v1').scoreUs, e('v1').scoreThem, e('v1').battleId, e('v1').winsUs, e('v1').winsThem, e('v1').ligaText, e('v1').ligaPoang], [206, 389, 'M1', 0, 2, 'C1', 7]);
    assert.deepEqual([e('v2').emotePaket, e('v2').emoteScene], ['fansclub', 3]);
    for (const k of ['winsUs', 'winsThem', 'ligaText', 'emotePaket']) assert.ok(!(k in e('v3')), k + ' bärs som tomt');
  } finally { await new Promise(r => server.close(r)); }
});

test('en anslutning som tystnar utan besked öppnas igen, men inte under en paus', async t => {
  klocka(t);
  const { tjanst, lage, anslutningar } = medTjanst();
  await tjanst.connect('prov'); await vanta();
  t.mock.timers.tick(80000); anslutningar[0].skicka('CHAT', { common: { msgId: 'x1' }, content: 'hej' });
  t.mock.timers.tick(80000); await vanta();
  assert.equal(anslutningar.length, 1, 'ett livstecken ska räcka');
  t.mock.timers.tick(15000); assert.equal(lage.at(-1).state, 'reconnecting');
  t.mock.timers.tick(1300); await vanta();
  assert.equal(anslutningar.length, 2); assert.equal(lage.at(-1).state, 'live');
  anslutningar[1].skicka('CONTROL_MESSAGE', { action: 1, common: { msgId: 'p1' } });
  t.mock.timers.tick(300000); await vanta();
  assert.equal(anslutningar.length, 2, 'en paus är inget avbrott');
});

test('misslyckas rumsuppslagningen försöks den igen, så matchen får rätt resultat', async t => {
  klocka(t);
  const { tjanst, ut, anslutningar } = medTjanst([], 2);
  await tjanst.connect('prov'); await vanta();
  t.mock.timers.tick(3000); await vanta(); t.mock.timers.tick(10000); await vanta();
  anslutningar[0].skicka('LINK_MIC_BATTLE', slut);
  const e = ut.find(x => x.type === 'battle');
  assert.deepEqual([e.scoreUs, e.scoreThem], [206, 389]);
});

test('ett fel skrivet namn stoppas innan TikTok frågas, en profillänk blir namnet', async () => {
  const { tjanst, lage, anslutningar } = medTjanst();
  await assert.rejects(tjanst.connect('Anna Svensson'), /TikTok-namn/);
  assert.equal(anslutningar.length, 0);
  await tjanst.connect('https://www.tiktok.com/@Anna_1?lang=sv');
  assert.equal(lage.at(-1).username, 'anna_1');
  await tjanst.disconnect('klart');
});

// GÅVANS EGEN ANIMATION (2026-12-30). I 1.2.16 ansluter appen själv, men länken till gåvans video fanns inte i dess fält och hade
// dessutom strukits av vitlistan. Top Gift visade därför bara stillbilden. Provet går hela vägen: TikToks meddelande, tjänsten, /api/events.
const LEJON = 'https://sf16-webcast.tiktokcdn.com/obj/lion.zip';
const videolista = (...url) => ({ videoResourceList: [{ videoTypeName: '480p', videoUrl: { urlList: ['https://sf16-webcast.tiktokcdn.com/obj/480.zip'] } }, { videoTypeName: 'h264', videoUrl: { urlList: url } }] });
test('regeln för gåvans video är ordagrant bryggans', () => {
  const fn = f => { const k = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n'), i = k.indexOf('\nfunction giftVideoOf('); assert.ok(i >= 0, 'giftVideoOf saknas i ' + f); return k.slice(i, k.indexOf('\n}', i) + 2); };
  assert.equal(fn('electron-app/tiktok-service.js'), fn('tiktok-bridge/normalizer.js'));
});

test('gåvans video når överlägget från appens egen anslutning, samma länk som via molnet', async () => {
  const { tjanst, ut, anslutningar } = medTjanst();
  await tjanst.connect('prov');
  const fall = {
    v1: gava('v1', { giftName: 'Lion', gift: { type: 2 }, asset: videolista(LEJON) }),
    v2: gava('v2', { userId: 'b', uniqueId: 'b', repeatEnd: 0, asset: videolista('http://sf16-webcast.tiktokcdn.com/a.zip', LEJON) }),
    v3: gava('v3', { gift: { type: 2 } }),
    v4: gava('v4', { gift: { type: 2 }, asset: videolista('https://ond.example/a.zip') }),
  };
  for (const g of Object.values(fall)) anslutningar[0].skicka('GIFT', g);
  await tjanst.disconnect('klart');
  const server = await startLocalServer(ROOT, 45392, {});
  try {
    const post = kropp => fetch('http://127.0.0.1:45392/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(kropp) });
    for (const e of ut) await post(e);
    const rader = (await (await fetch('http://127.0.0.1:45392/api/events?after=0')).json()).events;
    for (const [id, g] of Object.entries(fall)) {
      const typ = id === 'v2' ? 'streakstart' : 'gift', e = rader.find(x => x.type === typ && x.eventKey === `${typ}:${id}`);
      assert.ok(e, id + ' kom inte fram');
      assert.equal(e.giftVideo, N.cloudEvent(id, typ, N.giftFields(g)).giftVideo, id);
      assert.equal(e.giftVideo, id < 'v3' ? LEJON : undefined, id);
      assert.equal('giftVideo' in e, id < 'v3', id + ' bär ett tomt fält');
    }
  } finally { await new Promise(r => server.close(r)); }
});

test('vitlistan släpper bara igenom TikToks egen adress, och bara på gåvor', async () => {
  const server = await startLocalServer(ROOT, 45393, {});
  try {
    const post = kropp => fetch('http://127.0.0.1:45393/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(kropp) });
    const daliga = ['https://ond.example/a.zip', 'http://sf16-webcast.tiktokcdn.com/a.zip', 'https://tiktokcdn.com.ond.example/a.zip', 'https://ondtiktokcdn.com/a.zip', 'javascript:alert(1)', { a: 1 }];
    for (const [i, giftVideo] of daliga.entries()) await post({ type: 'gift', eventKey: 'd' + i, giftVideo });
    await post({ type: 'chat', eventKey: 'chatt', giftVideo: LEJON });
    await post({ type: 'gift', eventKey: 'bra', giftVideo: LEJON });
    const rader = (await (await fetch('http://127.0.0.1:45393/api/events?after=0')).json()).events;
    assert.equal(rader.length, daliga.length + 2);
    assert.deepEqual(rader.filter(e => 'giftVideo' in e).map(e => [e.eventKey, e.giftVideo]), [['bra', LEJON]]);
  } finally { await new Promise(r => server.close(r)); }
});
