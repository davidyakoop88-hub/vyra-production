'use strict';
// "Hoppa över när en högre nivå spelas" (action-event-advanced.js, 2026-12-23): en gåva på 1 000 coins körde
// både videon för 100 och den för 1 000. Krysset är av som standard och får inte ändra ett sparat event.
const test = require('node:test'), assert = require('node:assert/strict');
const F = require('./helpers/flikar.js');
const living = [];
test.after(() => { while (living.length) living.pop().close() });
const A = (id, o = {}) => ({ id, name: id, types: ['alert'], config: { alertText: 'x' }, scene: { number: 1 }, duration: 1, ...o });
const E = (niva, o = {}) => ({ id: 'e' + niva, enabled: true, trigger: 'giftCoins', advancedTrigger: 'giftCoins', triggerValue: String(niva), condition: String(niva), actionId: 'a' + niva, audience: 'everyone', ...o });
async function kor(events, coins, { vilar = [] } = {}) {
  const w = await F.fonster({ namn: 'studio', lager: F.delatLager(), skrivbar: true, actions: [1, 100, 500, 1000].map(n => A('a' + n)), events });
  living.push(w);
  const korda = [];
  w.VyraActionEvent.runAction = a => { korda.push(a.id); return 'r' + a.id };
  w.VyraActionEvent.kanKora = a => ({ ok: !vilar.includes(a.id), skal: vilar.includes(a.id) ? 'cooldown' : '', scen: 1, kvar: 0 });
  w.VyraAdvancedEvents.handleEvent('giftCoins', { username: 'lina', coins, __test: true });
  return korda;
}
const V = { hoppaVidHogre: true };

test('utan krysset spelas alla nivåer som förut', async () => {
  assert.deepEqual(await kor([E(100), E(500), E(1000)], 1000), ['a100', 'a500', 'a1000']);
});
test('med krysset spelas bara den högsta nivån som gåvan når, oavsett ordning', async () => {
  assert.deepEqual(await kor([E(1000, V), E(100, V), E(500, V)], 1200), ['a1000']);
  assert.deepEqual(await kor([E(100, V), E(500, V), E(1000, V)], 600), ['a500']);
  assert.deepEqual(await kor([E(100, V), E(500, V), E(1000, V)], 100), ['a100']);
});
test('ett tack utan kryss spelas alltid bredvid den högsta', async () => {
  assert.deepEqual(await kor([E(1), E(100, V), E(1000, V)], 1000), ['a1', 'a1000']);
});
test('kan den högsta inte spela tar nästa nivå över, så att en stor gåva aldrig blir tyst', async () => {
  assert.deepEqual(await kor([E(100, V), E(500, V), E(1000, { ...V, enabled: false })], 1000), ['a500']);
  assert.deepEqual(await kor([E(100, V), E(500, V), E(1000, V)], 1000, { vilar: ['a1000'] }), ['a500']);
  assert.deepEqual(await kor([E(100, V), E(1000, { ...V, audience: 'specificUser', specificUser: 'nagonannan' })], 1000), ['a100']);
});
