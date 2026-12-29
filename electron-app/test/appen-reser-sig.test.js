'use strict';
// APPEN RESER SIG SJÄLV (David 2026-12-29: "skärmen blev svart vad är det som händer med appen"). Provat på
// riktigt mot ett låtsat moln: kraschad sida, stoppad motor och 503 vid start gav förut ett dött fönster.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const T = require('../app-texter');
const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

test('alla rutor finns på alla nio språk, och {x} står kvar där den behövs', () => {
  assert.deepEqual(Object.keys(T.RADER).sort(), ['de', 'el', 'en', 'es', 'fi', 'no', 'pt', 'sv', 'tr']);
  for (const s of Object.keys(T.RADER)) {
    assert.equal(T.RADER[s].length, T.NAMN.length, s); assert.equal(T.START[s].length, 4, s);
    T.NAMN.forEach((n, i) => assert.equal(/\{x\}/.test(T.RADER[s][i]), ['kontoD', 'planD', 'portD'].includes(n), s + ' ' + n));
    assert.match(T.start(s, 1, 40), /40/);
  }
  assert.equal(T.text('nb-NO', 'natT'), T.RADER.no[8]); assert.equal(T.text('ja', 'natT'), T.RADER.en[8]);
  assert.match(T.text('sv-SE', 'portD', 4173), /4173/);
  for (const [, n] of main.matchAll(/\bT\('(\w+)'/g)) assert.ok(T.NAMN.includes(n), n);
});

test('serverfel som går över är väntan, inte ett stopp', () => {
  const gar = vm.runInNewContext('(' + /const gar=(.*?);/.exec(main)[1] + ')');
  assert.deepEqual([500, 502, 503, 429, 403, 404].map(gar), [true, true, true, true, false, false]);
  assert.match(main, /reason:'me-failed',wait:gar\(me\.res\.status\)/);
  assert.match(main, /reason:'billing-unavailable',wait:gar\(billing\.res\.status\)/);
});

// Kör den riktiga funktionen ur main.js med en låtsad motor.
function rigg(motorUppe) {
  const kalla = /let raddningar = \[\], raddar = false;[\s\S]*?\n  \}\n/.exec(main.replace(/\r\n/g, '\n'))[0];
  const r = { oppnade: [], startad: 0, rutor: 0 };
  const main_ = { isDestroyed: () => false, loadURL: async u => { r.oppnade.push(u); } };
  r.radda = new Function('main', 'log', 'httpServer', 'startaMotorn', 'dialog', 'visaFonster', 'T', 'setTimeout', kalla + 'return raddaStudion;')(
    main_, () => {}, { listening: motorUppe }, async () => { r.startad++; }, { showMessageBox: async () => { r.rutor++; } }, () => {}, () => '', f => f());
  return r;
}
test('sidan öppnas igen, och motorn startas bara om när den har stannat', async () => {
  const uppe = rigg(true); await uppe.radda('krasch', 'u'); assert.deepEqual([uppe.oppnade, uppe.startad], [['u'], 0]);
  const nere = rigg(false); await nere.radda('motorn', 'u'); assert.deepEqual([nere.oppnade, nere.startad], [['u'], 1]);
});
test('efter fyra försök säger appen till i stället för att snurra', async () => {
  const r = rigg(true); for (let i = 0; i < 6; i++) await r.radda('krasch', 'u');
  assert.equal(r.oppnade.length, 4); assert.equal(r.rutor, 2);
});
test('kraschad sida och stoppad motor leder dit', () => {
  assert.match(main, /startsWith\(localOrigin\)\) return raddaStudion\(/);
  assert.match(main, /if \(details\.reason !== 'clean-exit'\) raddaStudion\(/);
});

test('"Logga in igen" i appen går till vyralive.app; på hemsidan visas rutan som förut', () => {
  const kod = fs.readFileSync(path.join(__dirname, '..', '..', 'auth-client.js'), 'utf8');
  const f = /function tillMolnet\(\)\{.*?return true\}/.exec(kod)[0];
  const kor = (userAgent, hostname) => { const gick = []; const svar = new Function('navigator', 'location', f + 'return tillMolnet()')({ userAgent }, { hostname, assign: u => gick.push(u) }); return [svar, gick[0]]; };
  assert.deepEqual(kor('vyra-desktop/1.2.15 Chrome/150 Electron/43.2.0', '127.0.0.1'), [true, 'https://vyralive.app/studio.html?desktop-auth=1']);
  assert.deepEqual(kor('Chrome/150', 'vyralive.app'), [false, undefined]);
  assert.deepEqual(kor('vyra-desktop/1.2.15 Electron/43.2.0', 'vyralive.app'), [false, undefined], 'inloggningssidan själv får inte ladda om sig');
  assert.match(kod, /showGate:\(m='login'\)=>\{if\(tillMolnet\(\)\)return;/);
  assert.match(kod, /if\(required&&!tillMolnet\(\)\)shell\(\)/);
});
