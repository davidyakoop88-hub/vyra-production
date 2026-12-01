'use strict';
// Granskningskartan (scripts/granska.js) är bara värd något om den säger sanningen åt båda hållen:
// den ska slå till på varje regelbrott och tiga om ren kod. En granskare som larmar på allt lär
// folk att strunta i larmet — därför prövas varje regel både med ett brott och med en ren ändring.
const test = require('node:test'), assert = require('node:assert/strict');
const { granska, KONTRAKT } = require('../scripts/granska.js');

// En liten karta i samma form som .claude/domaner.json.
const KARTA = {
  ovagda: ['package.json'],
  domaner: [
    { id: 'studio', agent: 'vyra-studio-core', filer: ['studio.js', 'studio.html'], tester: ['tests/studio.test.js'] },
    { id: 'widgets', agent: 'vyra-widgets', filer: ['media.js', 'widgets/*'], tester: ['tests/media.test.js'] },
    { id: 'live', agent: 'vyra-live', filer: ['live-client.js', 'tiktok-bridge/*', 'server/event-bus.js'], tester: ['tests/event-contract.test.js'] },
  ],
};

const regler = r => r.fynd.map(f => `${f.niva}:${f.regel}`);
const kor = (filer, tillagda = {}, karta = KARTA) => granska({ filer, tillagda, karta });

test('en ren ändring i en ägd fil ger inga fynd', () => {
  const r = kor([{ status: 'M', fil: 'media.js' }], { 'media.js': [{ rad: 10, text: 'const x = 1;' }] });
  assert.deepEqual(r.fynd, []);
  assert.deepEqual(r.domaner.map(d => d.id), ['widgets']);
});

test('studio.js ändrad direkt är ett FEL', () => {
  assert.ok(regler(kor([{ status: 'M', fil: 'studio.js' }])).includes('fel:studio-js'));
  // Även en omdöpning bort från studio.js räknas.
  assert.ok(regler(kor([{ status: 'R', fran: 'studio.js', fil: 'studio2.js' }])).includes('fel:studio-js'));
});

test('ny rotfil utan ägare är FEL, i en underkatalog VARNING, ovägd rotfil tyst', () => {
  assert.ok(regler(kor([{ status: 'A', fil: 'nytt.js' }])).includes('fel:utan-agare'));
  assert.ok(regler(kor([{ status: 'A', fil: 'lib/nytt.js' }])).includes('varning:utan-agare'));
  assert.ok(!regler(kor([{ status: 'A', fil: 'package.json' }])).some(r => r.endsWith('utan-agare')));
  assert.ok(!regler(kor([{ status: 'A', fil: 'widgets/ny.js' }])).some(r => r.endsWith('utan-agare')));
});

test('nytt prov ägs via "tester" — saknas det där är det en varning, inte "utan ägare"', () => {
  const listat = kor([{ status: 'A', fil: 'tests/media.test.js' }]);
  assert.deepEqual(regler(listat), []);
  const olistat = regler(kor([{ status: 'A', fil: 'tests/nytt.test.js' }]));
  assert.ok(olistat.includes('varning:prov-utan-doman'));
  assert.ok(!olistat.some(r => r.endsWith('utan-agare')), 'ett prov ska inte flaggas som ägarlöst — repot äger prov via "tester"');
});

test('hemligheter i tillagda rader: FEL i kod, VARNING i prov, tyst för exempelvärden', () => {
  const nyckel = 'const k = "sk_live_' + 'a1B2c3D4e5F6g7H8";';
  assert.ok(regler(kor([{ status: 'M', fil: 'media.js' }], { 'media.js': [{ rad: 3, text: nyckel }] })).includes('fel:hemlighet'));
  assert.ok(regler(kor([{ status: 'M', fil: 'tests/media.test.js' }], { 'tests/media.test.js': [{ rad: 3, text: nyckel }] })).includes('varning:hemlighet'));
  const pw = "password: 'hunter2hunter2hunter2'";
  assert.ok(regler(kor([{ status: 'M', fil: 'media.js' }], { 'media.js': [{ rad: 1, text: pw }] })).includes('fel:hemlighet'));
  const exempel = "apiKey: '<din-nyckel-här-exempel>'";
  assert.ok(!regler(kor([{ status: 'M', fil: 'media.js' }], { 'media.js': [{ rad: 1, text: exempel }] })).includes('fel:hemlighet'));
  // Ett vanligt ord som "token" utan värde är inte en hemlighet.
  assert.deepEqual(regler(kor([{ status: 'M', fil: 'media.js' }], { 'media.js': [{ rad: 1, text: 'const token = hamtaToken();' }] })), []);
});

test('.env checkas aldrig in, men .env.example får', () => {
  assert.ok(regler(kor([{ status: 'A', fil: 'server/.env' }])).includes('fel:env-fil'));
  assert.ok(regler(kor([{ status: 'A', fil: '.env.production' }])).includes('fel:env-fil'));
  assert.ok(!regler(kor([{ status: 'A', fil: 'server/.env.example' }])).includes('fel:env-fil'));
});

test('.only är FEL och .skip VARNING i prov — men inte i vanlig kod', () => {
  const p = 'tests/media.test.js';
  assert.ok(regler(kor([{ status: 'M', fil: p }], { [p]: [{ rad: 5, text: "test.only('x', () => {})" }] })).includes('fel:prov-only'));
  assert.ok(regler(kor([{ status: 'M', fil: p }], { [p]: [{ rad: 5, text: "test('x', { skip: true }, () => {})" }] })).includes('varning:prov-skip'));
  // Villkorlig överhoppning (skip: hoppa) är repots mönster för saknad ffmpeg/webbläsare — inte ett fynd.
  assert.deepEqual(regler(kor([{ status: 'M', fil: p }], { [p]: [{ rad: 5, text: "test('x', { skip: hoppa }, () => {})" }] })), []);
  assert.deepEqual(regler(kor([{ status: 'M', fil: 'media.js' }], { 'media.js': [{ rad: 5, text: 'lista.skip(2)' }] })), []);
});

test('händelsekontraktet: en ensam sida ger varning och lägger till kontraktsprovet', () => {
  const r = kor([{ status: 'M', fil: 'tiktok-bridge/bridge.js' }]);
  const f = r.fynd.find(x => x.regel === 'kontrakt');
  assert.ok(f, 'kontraktsvarning saknas');
  for (const annan of KONTRAKT.filter(k => k !== 'tiktok-bridge/bridge.js')) assert.match(f.text, new RegExp(annan.replace(/[./]/g, '\\$&')));
  assert.ok(r.prov.node.includes('tests/event-contract.test.js'));
});

test('package.json utan låsfil ger varning, båda tillsammans är tysta', () => {
  assert.ok(regler(kor([{ status: 'M', fil: 'electron-app/package.json' }])).includes('varning:las-fil'));
  assert.ok(!regler(kor([{ status: 'M', fil: 'electron-app/package.json' }, { status: 'M', fil: 'electron-app/package-lock.json' }])).some(r => r.endsWith('las-fil')));
});

test('ny ägarlös fil utan kartändring ger kartvarning; med kartändring inte', () => {
  assert.ok(regler(kor([{ status: 'A', fil: 'lib/x.js' }])).includes('varning:karta'));
  assert.ok(!regler(kor([{ status: 'A', fil: 'lib/x.js' }, { status: 'M', fil: '.claude/domaner.json' }])).includes('varning:karta'));
  // En ny fil som redan täcks av ett befintligt mönster behöver ingen kartändring.
  assert.ok(!regler(kor([{ status: 'A', fil: 'widgets/ny.js' }])).includes('varning:karta'));
});

test('fynden sorteras FEL före VARNING före info', () => {
  const r = kor([
    { status: 'M', fil: 'electron-app/package-lock.json' },
    { status: 'A', fil: 'lib/x.js' },
    { status: 'M', fil: 'studio.js' },
  ]);
  const nivaer = r.fynd.map(f => f.niva);
  assert.deepEqual(nivaer, [...nivaer].sort((a, b) => ['fel', 'varning', 'info'].indexOf(a) - ['fel', 'varning', 'info'].indexOf(b)));
  assert.equal(nivaer[0], 'fel');
});
