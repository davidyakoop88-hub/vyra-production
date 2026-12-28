'use strict';
// "Vila under battle" (action-timers.js, 2026-12-23). En timer som vilar ska köra strax efter matchen, och en
// slutsignal som uteblir får inte tysta den för alltid.
const test = require('node:test'), assert = require('node:assert/strict');
const F = require('./helpers/flikar.js');
const living = [];
test.after(() => { while (living.length) living.pop().close() });
const battle = (status, id) => ({ id, type: 'battle', battleStatus: status, battleId: 'm1', remainingSec: 300 });
async function flik(timer) {
  const w = await F.fonster({ namn: 'studio', lager: F.delatLager(), skrivbar: true, extraFiler: ['action-battle.js', 'action-timers.js'] });
  living.push(w);
  w.VyraActionBattle.nollstall();
  let nu = 1e12; w.Date.now = () => nu;
  const korda = []; w.VyraActionEvent.runAction = a => { korda.push(a.id) };
  await w.VyraSessionState.writeActive(F.KEY, JSON.stringify({ actions: [{ id: 'a1', name: 'x', types: ['alert'] }], events: [], timers: [{ id: 't1', enabled: true, intervalMinutes: 5, actionId: 'a1', ...timer }] }));
  w.dispatchEvent(new w.CustomEvent('vyra-server-status', { detail: { connection: { connected: true } } }));
  return { w, korda, fram: min => { nu += min * 60000 }, slag: async () => { w.VyraActionTimers.tick(); await new Promise(r => setTimeout(r, 20)) } };
}
test('timern väntar under matchen och kör en gång en halv minut efter', async () => {
  const f = await flik({ pausaVidBattle: true });
  f.fram(4); f.w.VyraActionBattle.tolka(battle('battle_started', 'b1'));
  f.fram(2); await f.slag(); assert.deepEqual(f.korda, []);
  f.w.VyraActionBattle.tolka(battle('battle_finished', 'b2'));
  f.fram(0.4); await f.slag(); assert.deepEqual(f.korda, [], 'körde rakt in i vinstfirandet');
  f.fram(0.2); await f.slag(); assert.deepEqual(f.korda, ['a1']);
  await f.slag(); assert.deepEqual(f.korda, ['a1'], 'körde två gånger');
});
test('utan valet kör timern under match som förut', async () => {
  const f = await flik({});
  f.fram(4); f.w.VyraActionBattle.tolka(battle('battle_started', 'b1'));
  f.fram(2); await f.slag(); assert.deepEqual(f.korda, ['a1']);
});
test('uteblir slutsignalen börjar timern köra igen efter sex tysta minuter', async () => {
  const f = await flik({ pausaVidBattle: true });
  f.w.VyraActionBattle.tolka(battle('battle_started', 'b1'));
  f.fram(5.5); await f.slag(); assert.deepEqual(f.korda, []);
  f.fram(1); await f.slag(); assert.deepEqual(f.korda, ['a1']);
});
// FLERA ACTIONS I EN TIMER (2026-12-27): en i taget ur en blandad påse, borttagna räknas inte, en vilande hoppas över.
const flera = async (actions, timer) => {
  const f = await flik({ actionId: 'a1', randomActionIds: ['a1', 'a2', 'a3'], ...timer });
  const s = JSON.parse(f.w.localStorage.getItem(F.KEY));
  await f.w.VyraSessionState.writeActive(F.KEY, JSON.stringify({ ...s, actions }));
  return f;
};
const A = (id, mer = {}) => ({ id, name: id, types: ['alert'], ...mer });
test('timern spelar alla sina actions innan någon upprepas, aldrig samma två gånger i rad', async () => {
  const f = await flera([A('a1'), A('a2'), A('a3')]);
  for (let i = 0; i < 9; i++) { f.fram(5); await f.slag() }
  assert.equal(f.korda.length, 9);
  for (const i of [0, 3, 6]) assert.deepEqual(f.korda.slice(i, i + 3).sort(), ['a1', 'a2', 'a3']);
  f.korda.forEach((id, i) => assert.notEqual(id, f.korda[i - 1], 'samma två gånger i rad'));
});
test('en borttagen action tystar inte timern', async () => {
  const f = await flera([A('a2'), A('a3')]);
  for (let i = 0; i < 4; i++) { f.fram(5); await f.slag() }
  assert.equal(f.korda.length, 4);
  assert.deepEqual([...new Set(f.korda)].sort(), ['a2', 'a3']);
});
