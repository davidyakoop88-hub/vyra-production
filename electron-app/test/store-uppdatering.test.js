'use strict';
// STORE-APPEN UPPDATERAR SIG SJÄLV VID START. Proven kör den riktiga logiken mot en låtsad uppdaterare.exe.
// Det som aldrig får hända: att VYRA inte öppnas, att en sändning avbryts, eller att appen startar om i en slinga.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { uppdateraVidStart, skapaStartare, NYSS_LIVE } = require('../store-uppdatering');

const NU = 1_800_000_000_000;
function rigg({ kolla = ['finns'], installera = ['hamtar 0', 'hamtar 60', 'installerar', 'fel installation OtherError'], minne = null, tyst = {} } = {}) {
  const r = { anrop: [], visat: [], minne, stoppade: 0 };
  r.kor = (extra = {}) => uppdateraVidStart({
    version: '1.2.14', nu: () => NU, las: () => r.minne, spara: d => { r.minne = d; },
    visa: (lage, p) => r.visat.push(p === undefined ? lage : lage + ' ' + p),
    tider: { svarstid: 40, stilla: 40, installerar: 200 },
    starta: (args, vidRad) => {
      r.anrop.push(args.join(' '));
      const rader = args[0] === 'kolla' ? kolla : installera;
      const klar = (async () => { for (const rad of rader) { await null; vidRad(rad); } if (tyst[args[0]]) await new Promise(() => {}); })();
      return { klar, stoppa: () => { r.stoppade++; } };
    }, ...extra });
  return r;
}

test('ingen ny version: VYRA öppnas och inget installeras', async () => {
  const r = rigg({ kolla: ['ingen'] });
  assert.equal(await r.kor(), 'ingen ny');
  assert.deepEqual(r.anrop, ['kolla']);
  assert.deepEqual(r.visat, []);
});

test('ny version: hämtas, visas på startrutan och installeras med omstart', async () => {
  const r = rigg();
  await r.kor();
  assert.deepEqual(r.anrop, ['kolla', 'installera starta']);
  assert.deepEqual(r.visat, ['hamtar 0', 'hamtar 0', 'hamtar 60', 'installerar', 'startar']);
});

test('bytet lyckades men Windows lät VYRA leva: den gamla versionen avslutas, inte öppnas', async () => {
  // Skarpt prov 2026-12-25: butiken svarade "Completed" i stället för att avsluta programmet.
  const r = rigg({ installera: ['hamtar 0', 'installerar', 'klart'] });
  assert.equal(await r.kor(), 'klart');
  assert.equal(r.visat.at(-1), 'installerar');
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  assert.match(main, /if\(varfor==='klart'\)\{[^}]*app\.exit\(0\)/);
  const cs = fs.readFileSync(path.join(__dirname, '..', 'store-uppdaterare', 'uppdaterare.cs'), 'utf8');
  assert.match(cs, /Completed\) \{ Skriv\("klart"\); return 0; \}/, 'vakten får inte stoppas när bytet lyckats');
});

test('kunden har stängt av automatiska uppdateringar: valet respekteras', async () => {
  const r = rigg({ kolla: ['inte-tyst'] });
  assert.equal(await r.kor(), 'inte-tyst');
  assert.deepEqual(r.anrop, ['kolla']);
});

test('butiken svarar inte: VYRA öppnas ändå och programmet stoppas', async () => {
  const r = rigg({ kolla: [], tyst: { kolla: true } });
  assert.equal(await r.kor(), 'tog för lång tid');
  assert.equal(r.stoppade, 1);
});

test('hämtningen stannar: VYRA öppnas ändå', async () => {
  const r = rigg({ installera: ['hamtar 10'], tyst: { installera: true } });
  assert.equal(await r.kor(), 'tog för lång tid');
  assert.equal(r.visat.at(-1), 'startar');
});

test('uppdaterare.exe saknas: VYRA öppnas', async () => {
  const r = rigg();
  const starta = skapaStartare({ spawn, exe: path.join(os.tmpdir(), 'finns-inte-vyra.exe'), logg: '' });
  assert.match(await r.kor({ starta, tider: {} }), /^fel ENOENT/);
});

test('nyss live: ingen uppdatering, inte ens en fråga', async () => {
  const r = rigg({ minne: { live: NU - NYSS_LIVE + 1000 } });
  assert.equal(await r.kor(), 'nyss live');
  assert.deepEqual(r.anrop, []);
  // KONTROLLMÄTNING: en gammal sändning hindrar inget.
  const s = rigg({ minne: { live: NU - NYSS_LIVE - 1000 } });
  await s.kor();
  assert.equal(s.anrop.length, 2);
});

test('misslyckas bytet försöks det högst två gånger per dygn — aldrig en omstartsslinga', async () => {
  const r = rigg();
  await r.kor(); await r.kor();
  assert.equal(await r.kor(), 'redan försökt');
  assert.equal(r.anrop.filter(a => a.startsWith('installera')).length, 2);
  // Nästa dygn, eller i en ny version, får den försöka igen.
  await r.kor({ nu: () => NU + 25 * 3600000 });
  assert.equal(r.anrop.filter(a => a.startsWith('installera')).length, 3);
  r.minne = { version: '1.2.14', forsok: 2, tid: NU };
  await r.kor({ version: '1.2.15' });
  assert.equal(r.anrop.filter(a => a.startsWith('installera')).length, 4);
});

test('försöket sparas innan installationen och behåller tiden för senaste live', async () => {
  const live = NU - NYSS_LIVE - 5;
  const r = rigg({ minne: { live } });
  let vidInstall;
  await r.kor({ starta: (args, rad) => { if (args[0] === 'installera') vidInstall = r.minne; else rad('finns'); return { klar: Promise.resolve(), stoppa() {} }; } });
  assert.deepEqual(vidInstall, { live, version: '1.2.14', forsok: 1, tid: NU });
});

test('main.js: startrutan ligger kvar under uppdateringen, bara i Store-versionen', () => {
  const kalla = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  assert.match(kalla, /function startaStoreUppdatering\(\)\{\r?\n\s*if\(!arStoreversion\(\)\)return;/);
  assert.match(kalla, /if\(uppdateringKlar\)\{uppdateringKlar\.then\(\(\)=>visaFonster\(varfor\)\);return\}/);
  assert.match(kalla, /createSplash\(\);\s*startaStoreUppdatering\(\);/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'splash.html'), 'utf8'), /class="status"/);
});

test('uppdaterare.exe följer med i Store-paketet och laddar aldrig ner något själv', () => {
  const bygg = fs.readFileSync(path.join(__dirname, '..', 'bygg-store.js'), 'utf8');
  assert.match(bygg, /Uppdaterare\.bygg\(\)/);
  assert.match(bygg, /extraResources\.to=uppdaterare\.exe/);
  const cs = fs.readFileSync(path.join(__dirname, '..', 'store-uppdaterare', 'uppdaterare.cs'), 'utf8');
  assert.doesNotMatch(cs, /WebClient|HttpClient|WebRequest|https?:\/\//, 'bara Microsoft Store får hämta paketet');
});

test('uppdaterare.exe byggs med Windows egen kompilator och vägrar utanför paketet', { skip: process.platform !== 'win32' }, () => {
  const mapp = fs.mkdtempSync(path.join(os.tmpdir(), 'vyra-upd-'));
  try {
    const exe = require('../bygg-uppdaterare').bygg(path.join(mapp, 'uppdaterare.exe'));
    const kor = spawnSync(exe, ['installera', 'starta'], { encoding: 'utf8', timeout: 60000 });
    assert.match(kor.stdout, /^fel /, 'utan paketets identitet ska inget ske: ' + kor.stdout);
    assert.notEqual(kor.status, 0);
  } finally { fs.rmSync(mapp, { recursive: true, force: true }); }
});
