'use strict';
// Ljudet från fyrverkeriet följer raketen, och Chromium slutar rita i ett minimerat fönster om inte
// backgroundThrottling är avstängt. Utan raden blev gåvans fyrverkeri tyst (live 2026-12-24).
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

test('huvudfönstret fortsätter rita och låta när det är minimerat', () => {
  const kod = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8').replace(/\/\/.*$/gm, '');
  const fonster = kod.match(/\bmain\s*=\s*new BrowserWindow\(\{[\s\S]*?\n\s*\}\);/);
  assert.ok(fonster, 'hittar inte huvudfönstret i main.js');
  assert.match(fonster[0], /backgroundThrottling:\s*false/);
  assert.match(fonster[0], /contextIsolation:\s*true/);
  assert.match(fonster[0], /sandbox:\s*true/);
});
