'use strict';
// PERSONLIGA AVATARER (2026-12-30): kopplingen avatar -> kundnummer i VYRA_PERSONLIGA_AVATARER.
const test = require('node:test'), assert = require('node:assert/strict');
const { personligaAvatarer: P } = require('../support.js');

test('bara kunden som står på raden får avataren', () => {
  const regler = 'nr2:VY-123456, nr5:234567,nr6: vy 123 456';
  assert.deepEqual(P(123456, regler), ['nr2', 'nr6']);
  assert.deepEqual(P(234567, regler), ['nr5']);
  assert.deepEqual(P(345678, regler), []);
});
test('tomma och trasiga rader ger ingenting', () => {
  for (const r of ['', undefined, 'nr2', 'nr2:', ':VY-123456', 'x:123456', 'nr2:12', ',,']) assert.deepEqual(P(123456, r || ''), []);
  for (const n of [null, undefined, 0, 'hej']) assert.deepEqual(P(n, 'nr2:123456'), []);
});
