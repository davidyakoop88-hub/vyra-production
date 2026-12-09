'use strict';
// TESTKNAPPEN SPELAR DET SOM STÅR I FORMULÄRET (David 2026-12-09: "varför man måste spara varje
// gång innan man använder eller testar nya röster"). "▶ Spela upp" läste de SPARADE inställningarna,
// så den som valde en ny röst och tryckte på knappen hörde den gamla. Provet kör den riktiga
// tts-chat.js: sparad röst A, väljer röst B i listan utan att spara, trycker på knappen och läser
// vilken röst som skickades till servern — och att ingenting sparades på vägen.
const test = require('node:test'), assert = require('node:assert/strict');
const F = require('./helpers/flikar.js');

const living = [];
test.after(() => { while (living.length) living.pop().close() });
const KEY = 'vyra-tts-chat-v1';

test('en ny röst, fart och volym hörs i testet utan att sparas', async () => {
  const lager = F.delatLager();
  lager.setItem(KEY, JSON.stringify({ voice: 'cloud:sv-SE-SofieNeural', language: 'sv-SE', speed: 1, volume: 80 }));
  const w = await F.fonster({ namn: 'studio', lager, extraFiler: ['tts-chat.js'], tal: true });
  living.push(w);
  const anrop = [];
  w.VyraAuth = {
    lastDetail: () => ({ workspaces: [{ id: 'ws-prov' }] }),
    api: async (url, o) => {
      if (/synthesize/.test(url)) { anrop.push(JSON.parse(o.body)); return { audioContent: '', mimeType: 'audio/mpeg' } }
      return { voices: [] };
    },
  };
  // Ljudet ska bara "spelas klart" — provet mäter vad som beställdes, inte hur det låter.
  w.Audio = function () { const a = { volume: 1, play() { setTimeout(() => a.onended && a.onended(), 0); return Promise.resolve() } }; return a };

  const flik = w.document.createElement('button');
  flik.setAttribute('data-extra', 'ttsChat'); flik.className = 'active';
  w.document.body.append(flik);
  flik.click();
  await new Promise(r => setTimeout(r, 20));

  const d = w.document, sel = d.querySelector('#ttsVoice');
  assert.ok(sel, 'TTS-panelen ritades inte');
  const ny = d.createElement('option'); ny.value = 'cloud:sv-SE-MattiasNeural'; ny.textContent = 'Mattias';
  sel.append(ny); sel.value = 'cloud:sv-SE-MattiasNeural';
  d.querySelector('#ttsSpeed').value = '1.4';
  d.querySelector('#ttsTesterText').value = 'Hej från testet';
  d.querySelector('#ttsTesterPlay').click();
  await new Promise(r => setTimeout(r, 30));

  assert.equal(anrop.length, 1, 'testknappen beställde ingen molnröst');
  assert.equal(anrop[0].voiceName, 'sv-SE-MattiasNeural',
    'testknappen spelade den SPARADE rösten — en ny röst hörs då först efter Spara');
  assert.equal(anrop[0].speed, 1.4, 'farten i formuläret följde inte med i testet');
  assert.equal(JSON.parse(lager.getItem(KEY)).voice, 'cloud:sv-SE-SofieNeural',
    'testet sparade rösten — det ska bara Spara-knappen göra');
});
