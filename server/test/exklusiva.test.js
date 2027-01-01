'use strict';
const test = require('node:test');
const assert = require('node:assert');
const E = require('../exklusiva');

test('en okänd adress får inga personliga avatarer', () => {
  assert.deepEqual(E.for({ email: 'nagon@example.com' }), []);
  assert.deepEqual(E.for({}), []);
});

test('avatar 5 är utpekad, som modellnamn', () => {
  assert.deepEqual(E.ALLA, ['nr5']);
});

test('fingeravtrycket bryr sig inte om versaler och mellanslag', () => {
  assert.equal(E.fingeravtryck('  Kund@Example.COM '), E.fingeravtryck('kund@example.com'));
  assert.match(E.fingeravtryck('a@b.se'), /^[0-9a-f]{64}$/);
});

test('ingen e-postadress står i klartext i modulen', () => {
  const kalla = require('fs').readFileSync(require.resolve('../exklusiva'), 'utf8');
  assert.doesNotMatch(kalla, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
});
