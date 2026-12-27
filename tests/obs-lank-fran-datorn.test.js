'use strict';
// I APPEN PEKAR OBS-LÄNKEN PÅ DATORN SJÄLV (David 2026-12-27, electron-app/obs-lank.js).
// Bara det som visas och kopieras byts: samma nyckel, och sessionStorage har kvar internetlänken.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const INTERNET = 'https://vyralive.app/overlay.html?access=RAW123';

async function oppna(url, svar) {
  const dom = new JSDOM('<!doctype html><body></body>', { url, runScripts: 'dangerously' }), w = dom.window, fragat = [];
  w.fetch = async u => { fragat.push(String(u)); return svar ? { ok: true, json: async () => svar } : { ok: false, json: async () => ({}) }; };
  w.sessionStorage.setItem('vyra-overlay-access-url', INTERNET);
  let andrad = 0; w.addEventListener('vyra-overlay-access-created', () => andrad++);
  w.eval(read('overlay-access.js'));
  await new Promise(r => setTimeout(r, 10));
  const ut = { fragat, andrad, lokal: w.VyraObsLank.lokal(), adress: w.VyraObsLank.adress(INTERNET + '&widget=w1'), utan: w.VyraObsLank.adress('https://vyralive.app/overlay.html'), sparad: w.sessionStorage.getItem('vyra-overlay-access-url') };
  w.close(); return ut;
}
test('appen: datorns adress med samma nyckel och widget, och raden ritas om', async () => {
  const r = await oppna('http://127.0.0.1:4173/studio.html?desktop=1', { ok: true, bas: 'http://127.0.0.1:4174' });
  assert.equal(r.adress, 'http://127.0.0.1:4174/overlay.html?access=RAW123&widget=w1');
  assert.equal(r.utan, 'https://vyralive.app/overlay.html', 'utan nyckel finns ingen länk att byta');
  assert.equal(r.sparad, INTERNET); assert.equal(r.andrad, 1);
});
test('en äldre app, en upptagen port eller en främmande adress ger internetlänken som förut', async () => {
  for (const svar of [null, { ok: false, bas: '' }, { ok: true, bas: 'https://elak.example' }]) {
    const r = await oppna('http://127.0.0.1:4173/studio.html', svar);
    assert.equal(r.lokal, false); assert.equal(r.adress, INTERNET + '&widget=w1');
  }
});
test('på vyralive.app frågas inget och länken är oförändrad', async () => {
  const r = await oppna('https://vyralive.app/studio.html', { ok: true, bas: 'http://127.0.0.1:4174' });
  assert.ok(!r.fragat.some(u => u.includes('obs-lank'))); assert.equal(r.adress, INTERNET + '&widget=w1');
});
test('alla ställen som visar eller kopierar länken går genom samma byte', () => {
  assert.match(read('media.js'), /function overlayShareUrl\([^\n]*VyraObsLank\?\.adress/);
  assert.match(read('action-scenes.js'), /VyraObsLank\?\.adress/);
});
test('en OBS-källa från datorn räknas aldrig som appens Studio', () => {
  for (const f of ['live-client.js', 'obs-client.js', 'action-master.js', 'action-event-advanced.js']) {
    assert.match(read(f), /127\.0\.0\.1[\s\S]{0,420}has\('access'\)/, f);
  }
});
