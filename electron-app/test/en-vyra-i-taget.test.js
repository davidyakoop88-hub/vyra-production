'use strict';
// EN VYRA I TAGET (David 2026-12-29). Loggen visade två "main.js starting" i samma tusendel: ett dubbelklick.
// Kopian fick EADDRINUSE på 4173, visade startrutan ovanpå Studion och bad om inloggning.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const kalla = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

test('en andra kopia avslutas innan den hinner visa något', () => {
  assert.match(kalla, /const ensam = app\.requestSingleInstanceLock\(\);/);
  assert.match(kalla, /if \(!ensam\) \{[^}]*app\.quit\(\); \}/);
  const start = kalla.indexOf('app.whenReady()');
  assert.ok(kalla.indexOf('if (!ensam) return;', start) > start);
  assert.ok(kalla.indexOf('if (!ensam) return;', start) < kalla.indexOf('createSplash();', start), 'startrutan får inte visas av en kopia');
});

test('fönstret som redan finns kommer fram, men aldrig innan Studion är klar', () => {
  const s = kalla.slice(kalla.indexOf("'second-instance'"), kalla.indexOf('function appRoot'));
  assert.match(s, /studionSyns \? main : splash/);
  assert.match(s, /isMinimized\(\)\) f\.restore\(\)/);
  assert.match(kalla, /main\.show\(\); studionSyns=true;/);
});

test('en upptagen port sägs rakt ut i stället för att öppna ett annat programs sida', () => {
  const s = kalla.slice(kalla.indexOf('local server failed to start'), kalla.indexOf('await createMainWindow();'));
  assert.match(s, /EADDRINUSE/); assert.match(s, /showErrorBox/); assert.match(s, /return app\.quit\(\)/);
});

test('inloggningen frågas en gång i taget, så Studion laddas en gång', () => {
  assert.match(kalla, /if\(fragar\)return;fragar=true;try\{await openLocalStudioWhenEntitled\(\)\}finally\{fragar=false\}/);
});
