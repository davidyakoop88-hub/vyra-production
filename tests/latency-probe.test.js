'use strict';
// Mätningen som avgör om det är NÄTET eller KÖN som gör konkurrentens widgetar synligt snabbare.
//
// Sonden får inte själv kosta något, får inte bära användardata in i loggen, och måste rivas vid
// sessionsslut — den håller en setInterval, och kontraktet säger att ingen sådan överlever en
// utloggning.
const test = require('node:test'), assert = require('node:assert/strict');
const { createDom, closeAll } = require('./helpers/dom-harness.js');

test.after(closeAll);

function boot() {
  const h = createDom({ state: { widgets: [], projectName: 'fordrojning' } });
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  // En kö som spelar direkt, så jobbet kan mätas utan att vänta ut en riktig visningstid.
  run(`window.__spelade=[];window.VyraAlertQueue={push(run,d,p){window.__spelade.push(1);return run()}};`);
  run(`window.__routade=[];window.routeLiveBattleEvent=e=>{window.__routade.push(e)};`);
  h.load('latency-probe.js');
  return { h, run, rapport: () => JSON.parse(JSON.stringify(h.window.VyraFordrojning.rapport())) };
}

test('nätverkstiden mäts mot bryggans tidsstämpel', () => {
  const env = boot();
  const nu = env.h.window.Date.now();
  env.h.window.routeLiveBattleEvent({ type: 'gift', at: nu - 250 });
  const r = env.rapport();
  assert.equal(r.nat.antal, 1, 'eventet mättes inte alls');
  assert.ok(r.nat.snitt >= 200 && r.nat.snitt < 2000,
    `nätverkstiden blev ${r.nat.snitt} ms, väntade ~250`);
});

test('den tidigare routern anropas fortfarande', () => {
  const env = boot();
  env.h.window.routeLiveBattleEvent({ type: 'gift', at: Date.now() });
  assert.equal(env.h.window.__routade.length, 1,
    'sonden svalde eventet — den ska mäta, inte konsumera');
});

test('en orimlig tidsstämpel kastas i stället för att dra upp snittet', () => {
  const env = boot();
  env.h.window.routeLiveBattleEvent({ type: 'gift', at: 1 });               // 1970
  env.h.window.routeLiveBattleEvent({ type: 'gift', at: Date.now() + 9e6 }); // framtiden
  env.h.window.routeLiveBattleEvent({ type: 'gift' });                       // ingen stämpel alls
  assert.equal(env.rapport().nat.antal, 0, 'en trasig klocka räknades som en fördröjning');
});

test('kötiden mäts inne i jobbet, inte runt push', () => {
  const env = boot();
  // push() returnerar direkt; det är väntan EFTERÅT som är hela frågan. Mäts den runt push blir
  // svaret alltid noll och kön ser oskyldig ut.
  env.run(`window.VyraAlertQueue.push(()=>{},1000,0)`);
  const r = env.rapport();
  assert.equal(r.ko.antal, 1, 'kön kopplades aldrig in');
  assert.ok(r.ko.snitt >= 0 && r.ko.snitt < 2000);
});

test('kön kopplas bara en gång, hur många gånger sonden än provar', () => {
  const env = boot();
  env.run(`window.VyraAlertQueue.push(()=>{},1000,0)`);
  assert.equal(env.rapport().ko.antal, 1);
  assert.equal(env.h.window.VyraAlertQueue.__fordrojningMatt, true,
    'utan märkningen lindas kön om vid varje försök och räknar samma jobb flera gånger');
});

test('rapporten bär bara tal — inga namn, inga gåvor, ingen text', () => {
  const env = boot();
  env.h.window.routeLiveBattleEvent({ type: 'gift', at: Date.now() - 100,
    username: 'hemlig', giftName: 'Rose', comment: 'privat meddelande' });
  const text = JSON.stringify(env.rapport());
  ['hemlig', 'Rose', 'privat'].forEach(ord =>
    assert.ok(!text.includes(ord), `${ord} läckte in i mätningen`));
});

test('mätningen rivs vid sessionsslut', () => {
  const env = boot();
  env.h.window.routeLiveBattleEvent({ type: 'gift', at: Date.now() - 100 });
  assert.equal(env.rapport().nat.antal, 1);
  env.run(`window.dispatchEvent(new CustomEvent('vyra-session-ended'))`);
  assert.equal(env.rapport().nat.antal, 0,
    'förra sessionens mätvärden låg kvar och blandades med nästa sändnings');
});

// ---- fördröjningens tre sträckor (2026-11-17) ------------------------------------------------------
// Bryggan bär tiktokAt (TikToks common.createTime) och bryggaAt, molnet serverAt. Sonden delar nätet
// i TikTok -> bryggan, bryggan -> molnet ut och molnet -> den här sidan.
test('nätet delas i tre sträckor: tiktok, moln och ut', () => {
  const env = boot();
  const nu = env.h.window.Date.now();
  env.h.window.routeLiveBattleEvent({ type: 'gift', at: nu - 300, tiktokAt: nu - 900, bryggaAt: nu - 600, serverAt: nu - 200 });
  const s = env.rapport().strackor;
  assert.equal(s.tiktok.antal, 1);
  assert.equal(s.tiktok.snitt, 300, 'TikTok -> bryggan');
  assert.equal(s.moln.snitt, 400, 'bryggan -> molnet ut');
  assert.ok(s.ut.snitt >= 200 && s.ut.snitt < 2000, `molnet -> sidan blev ${s.ut.snitt}`);
});

test('en glove som bryggan medvetet höll tillbaka räknas inte som TikTok-fördröjning', () => {
  const env = boot();
  const nu = env.h.window.Date.now();
  env.h.window.routeLiveBattleEvent({ type: 'glove', at: nu, tiktokAt: nu - 120000, bryggaAt: nu - 50, serverAt: nu - 20 });
  const s = env.rapport().strackor;
  assert.equal(s.tiktok.antal, 0, 'boost-fönstrets avsiktliga väntan mättes som fördröjning');
  assert.equal(s.moln.antal, 1);
});

test('ett event utan de nya fälten (VYRA Desktop, äldre brygga) mäts som förut utan sträckor', () => {
  const env = boot();
  env.h.window.routeLiveBattleEvent({ type: 'gift', at: env.h.window.Date.now() - 100 });
  const r = env.rapport();
  assert.equal(r.nat.antal, 1);
  assert.deepEqual([r.strackor.tiktok.antal, r.strackor.moln.antal, r.strackor.ut.antal], [0, 0, 0]);
});

// GENVÄGEN FRÅN VYRA DESKTOP (2026-12-09). David: "då ska våra app vara lika stark som de om allt går
// via datan". Före/efter ska synas i sonden, inte gissas.
test('en händelse från appen mäts som lokal: appens mottagning till skärmen, samma klocka', () => {
  const env = boot();
  const nu = env.h.window.Date.now();
  // live-client.js sätter `at` = ankomsten för en lokal händelse; nät mäts då inte alls.
  env.h.window.routeLiveBattleEvent({ type: 'gift', viaLokal: true, at: nu, bryggaAt: nu - 3, tiktokAt: nu - 400 });
  const r = env.rapport();
  assert.equal(r.genvag.lokal.antal, 1, 'appens händelse mättes inte');
  assert.ok(r.genvag.lokal.snitt >= 0 && r.genvag.lokal.snitt < 1000, `lokal = ${r.genvag.lokal.snitt} ms`);
  assert.equal(r.nat.antal, 0, '`at` är ankomsten för en lokal händelse — som nät vore den noll per definition');
  assert.equal(r.strackor.tiktok.antal, 1, 'TikTok-sträckan ska mätas även på appens väg');
  assert.equal(env.h.window.__routade.length, 1, 'sonden svalde händelsen');
});

test('molnets stoppade kopia visar vinsten: hur mycket senare samma gåva kom via molnet', () => {
  const env = boot();
  const w = env.h.window;
  w.dispatchEvent(new w.CustomEvent('vyra-dubblett-stoppad', { detail: { forstVia: 'lokal', sedanVia: 'moln', efterMs: 7000, type: 'gift' } }));
  w.dispatchEvent(new w.CustomEvent('vyra-dubblett-stoppad', { detail: { forstVia: 'lokal', sedanVia: 'moln', efterMs: 6000, type: 'gift' } }));
  // En dubblett på samma väg (en återansluten ström) är ingen jämförelse mellan vägarna.
  w.dispatchEvent(new w.CustomEvent('vyra-dubblett-stoppad', { detail: { forstVia: 'moln', sedanVia: 'moln', efterMs: 50, type: 'gift' } }));
  const r = env.rapport();
  assert.equal(r.genvag.molnSenare.antal, 2);
  assert.equal(r.genvag.molnSenare.snitt, 6500);
  assert.equal(r.genvag.molnSenare.max, 7000);
});

test('gåvor som låg i bufferten innan sidan öppnades räknas inte som fördröjning', () => {
  // David live 2026-12-24: sidhuvudet stod på 12 s vid start fast vägen in tog 1 s.
  const env = boot(), W = env.h.window, nu = Date.now();
  W.routeLiveBattleEvent({ type: 'gift', at: nu - 12000, timestamp: nu - 12000 });
  assert.equal(W.VyraFordrojning.nu().antal, 0, 'en uppspelad händelse drog upp siffran');
  W.routeLiveBattleEvent({ type: 'gift', at: Date.now() - 900, timestamp: Date.now() - 60 });
  assert.equal(W.VyraFordrojning.nu().antal, 1, 'en färsk händelse ska räknas');
  assert.equal(W.__routade.length, 2, 'båda ska fortfarande nå widgetarna');
});

test('en verklig fördröjning mitt i sändningen syns fortfarande', () => {
  const env = boot(), W = env.h.window, nu = Date.now();
  W.routeLiveBattleEvent({ type: 'like', at: nu - 100, timestamp: nu });
  W.routeLiveBattleEvent({ type: 'gift', at: nu - 9000, timestamp: nu - 50 });
  assert.equal(W.VyraFordrojning.nu().antal, 2);
});
