'use strict';
// APPENS EGEN ANSLUTNING: GÅVANS BILD OCH ANTALET LIKES (David live 2026-12-30).
// Gåvan "2027!" visades som en ros i Top Streak, och hjärtfontänen stod still: varje gåva kom utan bild och
// varje like med antal 0. Tjänsten körs på riktigt här, med ett låtsasbibliotek som skickar v3-formen.
const test = require('node:test'), assert = require('node:assert/strict');
const Module = require('module'), path = require('path'), { EventEmitter } = require('events');
const N = require('../tiktok-bridge/normalizer.js');

const user = { id: '7', displayId: 'lisa', nickname: 'Lisa' };
const BILD = 'https://p16-webcast.tiktokcdn.com/img/2027.png';

async function spela(kalla, data) {
  let koppling;
  class TikTokLiveConnection extends EventEmitter {
    constructor() { super(); koppling = this; }
    async connect() { return { roomId: '1', roomInfo: {} }; }
    async disconnect() {}
  }
  const WebcastEvent = new Proxy({}, { get: (_, k) => String(k) });
  const fil = path.join(__dirname, '../electron-app/tiktok-service.js'), riktig = Module._load;
  Module._load = function (namn, ...rest) {
    return namn === 'tiktok-live-connector' ? { TikTokLiveConnection, WebcastEvent, ControlEvent: WebcastEvent } : riktig.call(this, namn, ...rest);
  };
  let modul;
  try { delete require.cache[fil]; modul = require(fil); } finally { Module._load = riktig; delete require.cache[fil]; }
  const ut = [], skapa = typeof modul === 'function' ? modul : Object.values(modul).find(v => typeof v === 'function' && /onEvent/.test(String(v)));
  const tjanst = skapa({ onEvent: e => ut.push(e), onStatus() {}, log() {} });
  await tjanst.connect('streamern');
  koppling.emit(kalla, data);
  await tjanst.disconnect();
  return ut;
}

const gava = { common: { msgId: '11' }, user, giftId: '1572582', repeatCount: 30, repeatEnd: 1, groupId: '5',
  gift: { id: '1572582', name: '2027!', type: 1, diamondCount: 1, image: { urlList: [BILD] } } };
const like = { common: { msgId: '12' }, user, count: 15, total: '10234' };

test('gåvan bär sin egen bild, samma som molnvägen', async () => {
  const [e] = (await spela('GIFT', gava)).filter(x => x.type === 'gift');
  assert.equal(e.giftImage, BILD);
  assert.equal(e.giftImage, N.giftFields(gava).giftImage);
});

test('en like bär sitt antal och rummets summa, samma som molnvägen', async () => {
  const [e] = (await spela('LIKE', like)).filter(x => x.type === 'likes');
  const moln = N.likeFields(like);
  assert.deepEqual([e.count, e.points], [15, 10234]);
  assert.deepEqual([e.count, e.points], [moln.count, moln.points]);
});

test('de äldre fältnamnen fungerar som reserv', async () => {
  const [l] = (await spela('LIKE', { common: { msgId: '13' }, user, likeCount: 4, totalLikeCount: 9 })).filter(x => x.type === 'likes');
  assert.deepEqual([l.count, l.points], [4, 9]);
  const [g] = (await spela('GIFT', { ...gava, common: { msgId: '14' }, gift: { ...gava.gift, image: undefined }, giftPictureUrl: BILD })).filter(x => x.type === 'gift');
  assert.equal(g.giftImage, BILD);
});
