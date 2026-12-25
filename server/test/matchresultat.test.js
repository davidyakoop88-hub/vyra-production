'use strict';
// MATCHRESULTATET TILL CHATTBOTEN (electron-app/chattbot.js) ska överleva molnets vitlista. Stryks det här
// skriver boten aldrig "Vi vann!" för den som är kopplad via molnet, och inget annat säger ifrån.
const test = require('node:test'), assert = require('node:assert/strict');
const { cleanEvent } = require('../event-bus');
const { cloudEvent, mvpFields } = require('../../tiktok-bridge/normalizer');

const lag = (id, p, l) => ({ anchorIdStr: id, hostscore: String(p), userArmies: l });
const DATA = { triggerReason: 2, battleId: 'b1', armies: { 2: lag('2', 40, [{ nickname: 'F', score: '40' }]), 1: lag('1', 90, [{ nickname: 'A', score: '50' }, { nickname: 'B', score: '20' }]) } };
const FACIT = { us: 90, them: 40, topp: [{ namn: 'A', poang: 50 }, { namn: 'B', poang: 20 }] };

test('slutpoängen och de bästa kommer fram genom bryggan och molnet', () => {
  const ut = cleanEvent(cloudEvent('id1', 'battle_mvp', mvpFields(DATA, '1')));
  assert.deepEqual(ut.match, FACIT); assert.equal(ut.battleId, 'b1');
  assert.deepEqual(cleanEvent(ut).match, FACIT, 'publish() tvättar en gång till');
});
test('fältet finns bara på battle_mvp, och en ensam poäng släpps inte igenom', () => {
  assert.equal('match' in cleanEvent({ id: 'x', type: 'gift', match: FACIT }), false);
  assert.deepEqual(cleanEvent({ id: 'x', type: 'battle_mvp', match: { us: 5, topp: 'fel' } }).match, { topp: [] });
  assert.equal('match' in cleanEvent({ id: 'x', type: 'battle_mvp' }), false);
});
