'use strict';
// EN RIKTIG LIVE GENOM APPENS EGEN ANSLUTNING (2026-12-30). Meddelandena i tests/fixtures/live-inspelning.jsonl kom från
// TikTok, med namn, id och kommentarer utbytta (scripts/spela-in-live.js). Påhittade meddelanden dolde att appen läste
// 0 likes och fel gåvobild: de hade de gamla fältnamnen, TikTok hade de nya.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const { lasInspelning, provaLive } = require('../scripts/prova-live.js');
const { spelaIn } = require('../scripts/spela-in-live.js');
const rader = lasInspelning(path.join(__dirname, 'fixtures', 'live-inspelning.jsonl'));

test('appen läser varje gåva och like i inspelningen som servern gör', async () => {
  const r = await provaLive(rader);
  assert.ok(r.antal.GIFT > 0 && r.antal.LIKE > 0, 'inspelningen måste ha både gåvor och likes');
  assert.deepEqual(r.fel, []);
  assert.ok(r.summa.likes > 0);
});

test('byter TikTok namn på fälten blir provet rött', async () => {
  const omdopt = rader.map(r => {
    const data = structuredClone(r.data);
    if (r.typ === 'LIKE') { data.antal = data.count; delete data.count; }
    if (r.typ === 'GIFT' && data.gift) { data.gift.bild = data.gift.image; delete data.gift.image; delete data.giftDetails; delete data.giftPictureUrl; }
    return { ...r, data };
  });
  const texter = (await provaLive(omdopt)).fel.map(f => f.text);
  assert.ok(texter.includes('LIKE: antalet är 0'), texter.join('; '));
  assert.ok(texter.includes('GIFT: bilden saknas'), texter.join('; '));
});

test('inspelaren skriver aldrig en tittares namn eller kommentar till disken', async t => {
  const fs = require('fs'), os = require('os'), { EventEmitter } = require('events');
  const katalog = fs.mkdtempSync(path.join(os.tmpdir(), 'vyra-inspelning-'));
  t.after(() => fs.rmSync(katalog, { recursive: true, force: true }));
  class TikTokLiveConnection extends EventEmitter {
    async connect() {
      setImmediate(() => {
        this.emit('CHAT', { common: { msgId: '1' }, user: { id: '6954714969880626182', displayId: 'lisa.k', nickname: 'Lisa Karlsson' }, content: 'hej från Lisa' });
        this.emit('STREAM_END');
      });
    }
    async disconnect() {}
  }
  const namn = new Proxy({}, { get: (_, k) => String(k) });
  const r = await spelaIn({ namn: 'streamern', minuter: 1, katalog, logg() {}, bibliotek: { TikTokLiveConnection, WebcastEvent: namn, ControlEvent: namn } });
  assert.deepEqual(r.antal, { CHAT: 1 });
  assert.ok(JSON.parse(fs.readFileSync(r.fil, 'utf8').split('\n')[0]).maskeringVersion >= 2, 'filen börjar med sin märkning');
  const text = fs.readFileSync(r.fil, 'utf8') + r.fil;
  for (const hemligt of ['lisa', 'Karlsson', '6954714969880626182', 'hej från', 'streamern']) assert.ok(!text.includes(hemligt), hemligt);
});
