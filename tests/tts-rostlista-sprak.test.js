'use strict';
// RÖSTLISTAN VISAR BARA SPRÅKETS RÖSTER (David 2026-12-01: "jag vill bara se de varianter, inte
// tusen som inte funkar"). Datorns röster listades för alla språk — i Edge flera hundra. Provet kör
// den riktiga tts-chat.js och läser listan den bygger.
const test = require('node:test'), assert = require('node:assert/strict');
const F = require('./helpers/flikar.js');

const living = [];
test.after(() => { while (living.length) living.pop().close() });

const LOKALA = [
  { name: 'Microsoft Bengt - Swedish (Sweden)', lang: 'sv-SE' },
  { name: 'Microsoft Sofie Online (Natural) - Swedish (Sweden)', lang: 'sv-SE' },
  { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US' },
  { name: 'Microsoft Katja Online (Natural) - German (Germany)', lang: 'de-DE' },
  { name: 'Google svenska', lang: 'sv_SE' },
];
const MOLN = [
  { name: 'sv-SE-SofieNeural', languageCodes: ['sv-SE'], gender: 'FEMALE' },
  { name: 'sv-SE-MattiasNeural', languageCodes: ['sv-SE'], gender: 'MALE' },
  { name: 'piper:sv_SE-alma-medium', languageCodes: ['sv-SE'], gender: 'FEMALE', friendlyName: 'Alma', provider: 'piper' },
  { name: 'en-US-AvaMultilingualNeural', languageCodes: ['en-US'], gender: 'FEMALE', multilingual: true },
];

let w;
test.before(async () => {
  w = await F.fonster({ namn: 'studio', lager: F.delatLager(), extraFiler: ['tts-chat.js'], tal: true });
  living.push(w);
});
function lista(selected, sprak) {
  const sel = w.document.createElement('select');
  sel.innerHTML = w.VyraTtsChat.rostAlternativ(LOKALA, MOLN, selected, sprak);
  return { varden: [...sel.options].map(o => o.value), vald: sel.value };
}

test('svenska: bara svenska röster, både datorns och molnets', () => {
  const { varden } = lista('', 'sv-SE');
  assert.deepEqual(varden, ['', 'Microsoft Bengt - Swedish (Sweden)', 'Microsoft Sofie Online (Natural) - Swedish (Sweden)',
    'Google svenska', 'cloud:sv-SE-SofieNeural', 'cloud:sv-SE-MattiasNeural', 'cloud:piper:sv_SE-alma-medium']);
});

test('byts språket byts listan', () => {
  const { varden } = lista('', 'en-US');
  assert.deepEqual(varden, ['', 'Microsoft Aria Online (Natural) - English (United States)', 'cloud:en-US-AvaMultilingualNeural']);
});

test('en sparad röst på ett annat språk finns kvar och är vald — Spara skriver inte över den', () => {
  const lokal = lista('Microsoft Katja Online (Natural) - German (Germany)', 'sv-SE');
  assert.equal(lokal.vald, 'Microsoft Katja Online (Natural) - German (Germany)');
  const moln = lista('cloud:en-US-AvaMultilingualNeural', 'sv-SE');
  assert.equal(moln.vald, 'cloud:en-US-AvaMultilingualNeural');
  assert.ok(!moln.varden.includes('Microsoft Aria Online (Natural) - English (United States)'));
});

test('utan språk visas allt, som förut', () => {
  assert.equal(lista('', '').varden.length, 1 + LOKALA.length + MOLN.length);
});
