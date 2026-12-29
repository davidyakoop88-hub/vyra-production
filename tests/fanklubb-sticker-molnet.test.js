'use strict';
// FANKLUBB-STICKERN VIA MOLNET (2026-12-29). Bryggan skickade emotePaket, men serverns vitlista strök det. Klienten
// skiljer stickers från prenumerationsemotes på just det fältet, så triggern "Fan Club-sticker" startade aldrig.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const kod = fs.readFileSync(path.join(__dirname, '..', 'server', 'event-bus.js'), 'utf8');
const cleanEvent = new Function(kod.slice(kod.indexOf('const ALLOWED'), kod.indexOf('class EventBus')) + ';return cleanEvent')();
test('emotePaket överlever serverns vitlista, och bärs inte när det saknas', () => {
  assert.equal(cleanEvent({ id: '1', type: 'subscriberemote', emote: 's1', emotePaket: 'fansclub' }).emotePaket, 'fansclub');
  assert.ok(!('emotePaket' in cleanEvent({ id: '2', type: 'subscriberemote', emote: 'e1' })));
});
