'use strict';
// Krysset frågar bara under en LIVE, och står aldrig i vägen när Windows eller appen själv avslutar.
const test = require('node:test'), assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { vaktaKrysset, TEXT } = require('../stang-vakt');

function rigg({ live = true, svar = false, sprak = () => 'sv' } = {}) {
  const fonster = new EventEmitter(), app = new EventEmitter(), r = { fonster, app, stangd: 0, minimerad: 0, fragor: [], live, svar };
  fonster.isDestroyed = () => false; fonster.minimize = () => { r.minimerad++; };
  fonster.close = () => { let stoppad = false; fonster.emit('close', { preventDefault() { stoppad = true; } }); if (!stoppad) r.stangd++; };
  vaktaKrysset({ fonster, app, arLive: () => r.live, sprak, fraga: async t => { r.fragor.push(t); return r.svar; } });
  r.kryss = async () => { fonster.close(); await new Promise(k => setTimeout(k, 20)); };
  return r;
}
test('utan sändning stängs appen direkt', async () => { const r = rigg({ live: false }); await r.kryss(); assert.deepEqual([r.stangd, r.fragor.length], [1, 0]); });
test('under en live: Minimera behåller appen, Stäng ändå stänger', async () => {
  const r = rigg(); await r.kryss(); assert.deepEqual([r.stangd, r.minimerad, r.fragor.length], [0, 1, 1]);
  r.svar = true; await r.kryss(); assert.deepEqual([r.stangd, r.fragor.length], [1, 2]);
});
test('två klick på krysset ger en fråga', async () => { const r = rigg(); r.fonster.close(); await r.kryss(); assert.equal(r.fragor.length, 1); });
test('Windows stängs av, eller appen avslutar sig: ingen fråga', async () => {
  for (const [vem, namn] of [['fonster', 'query-session-end'], ['fonster', 'session-end'], ['app', 'before-quit']]) {
    const r = rigg(); r[vem].emit(namn); await r.kryss(); assert.deepEqual([r.stangd, r.fragor.length], [1, 0], namn);
  }
});
test('frågan följer Studions språk, och en Studio som hängt sig stoppar den inte', async () => {
  for (const [s, v] of [['es', 'es'], ['pt-BR', 'pt'], ['de', 'de'], ['ja', 'en'], ['', 'sv']]) { const r = rigg({ sprak: () => s }); await r.kryss(); assert.equal(r.fragor[0], TEXT[v]); }
  const r = rigg({ sprak: () => new Promise(() => {}) }); r.fonster.close(); await new Promise(k => setTimeout(k, 1100)); assert.equal(r.fragor[0], TEXT.sv);
});
