'use strict';
// CHATTBOTEN SKRIVER I KUNDENS RIKTIGA TIKTOK-CHATT. Provet kör reglerna med egen klocka och en låtsaschatt.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { skapaChattbot, rensaInstallningar, TEXTER } = require('../chattbot');
const { RAKNAS_SOM_TIKTOK } = require('../tiktok-chatt');
const { startLocalServer } = require('../local-server');

function rigg({ inst = { pa: true }, konto = 'jag.live', sparat = null, syns = true, svar = {} } = {}) {
  let t = 1e12, fil = sparat || { installningar: inst, konto };
  const skrivet = [], bot = {};
  const chatt = { oppna: async () => svar.oppna || { ok: true }, stang: () => {}, loggaIn: async () => 'jag.live', loggaUt: async () => {},
    skriv: async text => { skrivet.push(text); if (syns) bot.b.handelse({ type: 'chat', username: 'jag.live', comment: text }); return svar.skriv || { ok: true }; } };
  bot.b = skapaChattbot({ chatt, nu: () => t, synsMs: 30, las: () => fil, spara: d => { fil = JSON.parse(JSON.stringify(d)); } });
  return { b: bot.b, skrivet, fil: () => fil, fram: ms => { t += ms; }, nu: () => t,
    in: (u, x = {}) => bot.b.handelse({ type: 'member', username: u, ...x }), gava: (u, giftName, count = 1, x = {}) => bot.b.handelse({ type: 'gift', username: u, giftName, count, repeatEnd: true, ...x }) };
}

test('avstängd från början: ingenting skrivs', async () => {
  const r = rigg({ sparat: { konto: 'jag.live' } }); r.in('anna'); r.gava('bo', 'Rose'); r.fram(5000); await r.b.puls();
  assert.equal(rensaInstallningar(null).pa, false); assert.deepEqual(r.skrivet, []);
});
test('varje person välkomnas en gång per live, även efter omstart av appen', async () => {
  const r = rigg(); r.in('anna'); r.fram(4000); await r.b.puls();
  r.in('anna'); r.in('Anna'); r.fram(40000); r.in('anna'); await r.b.puls();
  assert.deepEqual(r.skrivet, ['Välkommen @anna!']);
  const om = rigg({ sparat: r.fil() }); om.fram(60000); om.in('anna'); om.in('bo'); om.fram(4000); await om.b.puls();
  assert.deepEqual(om.skrivet, ['Välkommen @bo!']);
});
test('en ny live välkomnar igen', async () => {
  const r = rigg(); r.in('anna'); r.fram(4000); await r.b.puls(); r.fram(31 * 60000); r.in('anna'); r.fram(4000); await r.b.puls();
  assert.equal(r.skrivet.length, 2);
  const rum = rigg(); rum.b.handelse({ type: 'member', username: 'anna' }, 'rum1'); rum.fram(4000); await rum.b.puls();
  rum.b.handelse({ type: 'member', username: 'anna' }, 'rum2'); rum.fram(31000); await rum.b.puls(); assert.equal(rum.skrivet.length, 2);
});
test('de som kommer samtidigt delar meddelande, högst 100 tecken, ingen glöms', async () => {
  const r = rigg(), namn = Array.from({ length: 12 }, (_, i) => 'tittare_nummer' + i); namn.forEach(n => r.in(n)); r.fram(4000);
  for (let i = 0; i < 5; i++) { await r.b.puls(); r.fram(31000); }
  assert.ok(r.skrivet.every(x => [...x].length <= 100)); for (const n of namn) assert.equal(r.skrivet.filter(x => x.split(/[\s!]/).includes('@' + n)).length, 1, n);
});
test('högst ett meddelande var 30:e sekund, och tacket går före välkomsten', async () => {
  const r = rigg(); r.in('anna'); r.gava('batbotiii', 'Rose'); r.fram(4000); await r.b.puls(); await r.b.puls(); r.fram(10000); await r.b.puls();
  assert.deepEqual(r.skrivet, ['Tack för rosen @batbotiii!']); r.fram(20000); await r.b.puls(); assert.equal(r.skrivet[1], 'Välkommen @anna!');
});
test('ett tack får gå ut efter 15 sekunder, en välkomst väntar 30', async () => {
  const r = rigg(); r.gava('bo', 'Rose'); r.fram(4000); await r.b.puls(); r.in('anna'); r.fram(14000); await r.b.puls(); assert.equal(r.skrivet.length, 1);
  r.fram(2000); await r.b.puls(); assert.equal(r.skrivet.length, 1, 'välkomsten kom för tidigt');
  r.gava('cia', 'Galaxy'); r.fram(3500); await r.b.puls(); assert.equal(r.skrivet[1], 'Tack för Galaxy @cia!');
});
test('inloggningen slår på boten, utloggningen stänger av den', async () => {
  const r = rigg({ sparat: {} }); assert.equal(r.b.status().pa, false);
  const s = await r.b.loggaIn(); assert.equal(s.pa, true); assert.equal(r.fil().installningar.pa, true);
  r.in('anna'); r.fram(4000); await r.b.puls(); assert.deepEqual(r.skrivet, ['Välkommen @anna!']);
  assert.equal((await r.b.loggaUt()).pa, false);
});
test('en avbruten inloggning slår inte på något', async () => {
  const b = skapaChattbot({ chatt: { loggaIn: async () => '' } }); assert.equal((await b.loggaIn()).pa, false);
});
test('alla nio språk har egna texter med namn, gåva och nivå', async () => {
  assert.deepEqual(Object.keys(TEXTER), ['sv', 'en', 'es', 'pt', 'de', 'tr', 'no', 'fi', 'el']);
  for (const [sprak, x] of Object.entries(TEXTER)) {
    const r = rigg({ inst: { pa: true } }); r.b.stall({ sprak }); r.gava('bo', 'Rose'); r.gava('bo', 'Galaxy'); r.fram(4000); await r.b.puls();
    assert.match(r.skrivet[0], /@bo/, sprak); assert.doesNotMatch(r.skrivet[0], /[{}]/, sprak);
    for (const k of Object.keys(TEXTER.sv)) { assert.match(x[k], /\{(namn|name)\}/, sprak + k); assert.ok(x[k].length <= 60, sprak + k); }
    assert.match(x.tackText, /\{(gåva|gift)\}/); assert.match(x.nivaText, /\{(nivå|level)\}/);
  }
});
test('flera gåvor från samma person blir ett tack', async () => {
  const r = rigg(); r.gava('bo', 'Rose', 2); r.gava('bo', 'Rose', 3); r.fram(4000); await r.b.puls(); r.fram(31000);
  r.gava('cia', 'Galaxy'); r.gava('cia', 'Rose'); r.fram(4000); await r.b.puls();
  assert.deepEqual(r.skrivet, ['Tack för 5 rosor @bo!', 'Tack för gåvorna @cia!']);
});
test('aldrig för mig själv, dolda namn, andras gåvor, gamla händelser eller prov', async () => {
  const r = rigg(); r.in('Jag.Live'); r.in('x', { isAnonymous: true }); r.in('y1', { __simulerad: true }); r.in('y2', { tiktokAt: r.nu() - 600000 });
  r.gava('y3', 'Rose', 1, { tillVarden: false }); r.in('http://a.b'); r.fram(4000); await r.b.puls(); assert.deepEqual(r.skrivet, []);
});
test('egna texter används, länkar tas bort och {namn} krävs', async () => {
  const r = rigg(); const s = r.b.stall({ valkommenText: 'Hej {namn} https://a.se kul!', tackText: 'utan namn' });
  assert.equal(s.valkommenText, 'Hej {namn} kul!'); assert.equal(s.tackText, 'Tack för {gåva} {namn}!');
});
test('engelsk Studio får engelska standardtexter, men egna texter står kvar', async () => {
  const r = rigg(); r.b.stall({ sprak: 'en' }); r.gava('bo', 'Rose'); r.fram(4000); await r.b.puls(); assert.deepEqual(r.skrivet, ['Thanks for Rose @bo!']);
  const e = rigg(); e.b.stall({ valkommenText: 'Tja {namn}' }); const s = e.b.stall({ sprak: 'en' }); assert.equal(s.valkommenText, 'Tja {namn}'); assert.equal(s.tackText, 'Thanks for {gift} {name}!');
});
const ALLA = { pa: true, niva: true, folj: true, pren: true, vinst: true };
const topp = (...n) => n.map((namn, i) => ({ namn, poang: 100 - i }));
test('de fyra nya valen är avstängda från början, även för en kund med sparade inställningar', async () => {
  const s = rensaInstallningar({ pa: true, valkommen: true }); for (const k of ['niva', 'folj', 'pren', 'vinst']) assert.equal(s[k], false, k);
  const r = rigg(); r.b.handelse({ type: 'follow', username: 'bo' }); r.b.handelse({ type: 'subscribe', username: 'bo' }); r.b.handelse({ type: 'fanlevelup', username: 'bo', fanLevelUp: { from: 1, to: 2 } });
  r.b.handelse({ type: 'battle_mvp', match: { id: '1', us: 9, them: 1, topp: topp('Bo') } }); r.fram(4000); await r.b.puls(); assert.deepEqual(r.skrivet, []);
});
test('ordningen: vunnen match, gåva, nivå, prenumerant, följare, välkomst', async () => {
  const r = rigg({ inst: ALLA }); r.in('anna'); r.b.handelse({ type: 'follow', username: 'bo' }); r.b.handelse({ type: 'subscribe', username: 'cia' });
  r.b.handelse({ type: 'fanlevelup', username: 'dan', fanLevelUp: { from: 17, to: 18 } }); r.gava('eva', 'Rose'); r.b.handelse({ type: 'battle_mvp', username: 'X', match: { id: 'm1', us: 9, them: 1, topp: topp('X') } });
  for (let i = 0; i < 7; i++) { r.fram(i ? 31000 : 4000); await r.b.puls(); }
  assert.deepEqual(r.skrivet, ['Vi vann! MVP: 1. X', 'Tack för rosen @eva!', 'Grattis @dan till nivå 18!', 'Välkommen som prenumerant @cia!', 'Tack för att du följer @bo!', 'Välkommen @anna!']);
});
test('följare och prenumerant en gång per live, och bara samma nivå delar grattis', async () => {
  const r = rigg({ inst: ALLA }), upp = (username, to) => r.b.handelse({ type: 'fanlevelup', username, fanLevelUp: { from: to - 1, to } });
  r.b.handelse({ type: 'follow', username: 'bo' }); r.b.handelse({ type: 'follow', username: 'Bo' }); r.fram(4000); await r.b.puls(); r.b.handelse({ type: 'follow', username: 'bo' });
  upp('a1', 5); upp('a2', 6); upp('a3', 5); for (let i = 0; i < 4; i++) { r.fram(31000); await r.b.puls(); }
  assert.deepEqual(r.skrivet, ['Tack för att du följer @bo!', 'Grattis @a1 @a3 till nivå 5!', 'Grattis @a2 till nivå 6!']);
});
test('MVP: @namn när vi vet det, visningsnamn annars, aldrig @ om två heter lika', async () => {
  const r = rigg({ inst: { ...ALLA, valkommen: false } }); r.in('lina.live', { name: 'Lina ✨' }); r.in('kalle1', { name: 'Kalle' }); r.in('kalle2', { name: 'Kalle' });
  r.b.handelse({ type: 'chat', username: 'troll', comment: 'Ny', name: 'Ny' });
  r.b.handelse({ type: 'battle_mvp', battleId: 'm1', match: { us: 50, them: 40, topp: topp('Lina ✨', 'Kalle', 'Ny') } }); r.fram(4000); await r.b.puls();
  assert.deepEqual(r.skrivet, ['Vi vann! MVP: 1. @lina.live 2. Kalle 3. Ny']);
  r.b.handelse({ type: 'battle_mvp', battleId: 'm1', match: { us: 50, them: 40, topp: topp('Ny') } }); r.fram(31000); await r.b.puls(); assert.equal(r.skrivet.length, 1, 'en gång per match');
});
test('förlust, oavgjort eller okänd poäng: ingenting', async () => {
  const r = rigg({ inst: ALLA }); let id = 0;
  for (const m of [{ us: 1, them: 2 }, { us: 2, them: 2 }, { us: 2 }, {}]) r.b.handelse({ type: 'battle_mvp', battleId: 'm' + ++id, match: { ...m, topp: topp('A') } });
  r.b.handelse({ type: 'battle_mvp', match: { us: 3, them: 1, topp: topp('A') } }); r.b.handelse({ type: 'battle_mvp', battleId: 'gammal' }); r.fram(4000); await r.b.puls(); assert.deepEqual(r.skrivet, []);
});
test('ett visningsnamn kan inte smuggla in en länk eller någon annans @namn', async () => {
  const r = rigg({ inst: ALLA }); r.b.handelse({ type: 'battle_mvp', battleId: 'm', match: { us: 2, them: 1, topp: topp('@ngn https://x.se', '', 'x'.repeat(90)) } }); r.fram(4000); await r.b.puls();
  assert.deepEqual(r.skrivet, ['Vi vann! MVP: 1. ngn 2. Anonym 3. ' + 'x'.repeat(24)]);
});
test('matchresultatet kommer fram på båda vägarna: samma tolkning, och appen släpper igenom det (molnet: server/test/matchresultat.test.js)', async () => {
  const D = require('../tiktok-fields'), N = require('../../tiktok-bridge/normalizer');
  const g = (nickname, score, x = {}) => ({ nickname, score: String(score), ...x }), lag = (id, p, l) => ({ anchorIdStr: id, hostscore: String(p), userArmies: l });
  const A = { triggerReason: 2, battleId: 'b1', teamArmies: [], armies: { 2: lag('2', 40, [g('Fiende', 40)]), 1: lag('1', 90, [g('C', 10), g('A', 50), g('B', 20, { isEnigma: true }), g('D', 5)]) } };
  const facit = { us: 90, them: 40, topp: [{ namn: 'A', poang: 50 }, { namn: '', poang: 20 }, { namn: 'C', poang: 10 }] };
  for (const F of [D, N]) {
    assert.deepEqual(F.mvpFields(A, '1').match, facit); assert.equal(F.mvpFields(A, '2').match.us, 40);
    assert.equal('us' in F.mvpFields({ ...A, armies: { 1: A.armies[1] } }, '1').match, false, 'en ensam sida är inget resultat');
    assert.equal('us' in F.mvpFields({ ...A, armies: { ...A.armies, 3: lag('3', 1, []) } }, '1').match, false, 'tre sidor: gissa inte');
  }
  assert.deepEqual(N.cloudEvent('id1', 'battle_mvp', N.mvpFields(A, '1')).match, facit);
  const fick = []; let ansluten; const server = await startLocalServer(path.join(__dirname, '..', '..'), 4392, { chattbot: { handelse: e => fick.push(e) }, createLiveConnector: cb => { ansluten = cb; return {}; } });
  try { ansluten.onEvent({ type: 'battle_mvp', ...D.mvpFields(A, '1') }); assert.deepEqual(fick[0].match, { id: 'b1', ...facit }); } finally { await new Promise(r => server.close(r)); }
});
test('robotkontroll stannar allt tills kunden slår på igen', async () => {
  const r = rigg({ svar: { oppna: { kontroll: true } } }); r.in('anna'); r.fram(4000); await r.b.puls();
  assert.equal(r.b.status().stopp, 'robotkontroll'); assert.deepEqual(r.skrivet, []); assert.equal(r.b.stall({ tack: false }).stopp, 'robotkontroll'); assert.equal(r.b.stall({ pa: true }).stopp, '');
});
test('två meddelanden som inte syns i chatten stannar boten', async () => {
  const r = rigg({ syns: false }); r.in('anna'); r.fram(4000); await r.b.puls(); assert.equal(r.b.status().stopp, '');
  r.fram(31000); r.in('bo'); r.fram(4000); await r.b.puls(); assert.equal(r.b.status().stopp, 'syns-inte'); assert.equal(r.skrivet.length, 2);
});
test('fönstret får bara vara på tiktok.com och visas aldrig när det skriver', () => {
  for (const u of ['https://www.tiktok.com/@a/live', 'https://tiktok.com/']) assert.ok(RAKNAS_SOM_TIKTOK(u));
  for (const u of ['http://www.tiktok.com/', 'https://tiktok.com.evil.se/', 'https://eviltiktok.com/', 'fel']) assert.equal(RAKNAS_SOM_TIKTOK(u), false);
  const kod = fs.readFileSync(path.join(__dirname, '..', 'tiktok-chatt.js'), 'utf8');
  assert.match(kod, /dolt = nyttFonster\(\{ show: false, skipTaskbar: true/);
  const filer = require('../package.json').build.files; for (const f of ['chattbot.js', 'tiktok-chatt.js']) assert.ok(filer.includes(f), f);
});
test('rutterna styr boten, och ett testevent från Studion når den aldrig', async () => {
  const fick = [], stub = { handelse: e => fick.push(e.type), status: () => ({ pa: false }), stall: v => v, loggaIn: async () => {}, loggaUt: async () => ({ pa: false }) };
  let ansluten; const server = await startLocalServer(path.join(__dirname, '..', '..'), 4391, { chattbot: stub, createLiveConnector: cb => { ansluten = cb; return {}; } });
  try {
    const o = 'http://127.0.0.1:4391', post = (v, d) => fetch(o + v, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
    assert.equal((await (await fetch(o + '/api/chattbot')).json()).pa, false); assert.equal((await (await post('/api/chattbot', { pa: true })).json()).pa, true);
    await post('/api/events', { type: 'gift', username: 'x' }); assert.deepEqual(fick, []); ansluten.onEvent({ type: 'gift', username: 'x' }); assert.deepEqual(fick, ['gift']);
    assert.equal((await fetch(o + '/api/chattbot', { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{}' })).status, 403);
  } finally { await new Promise(r => server.close(r)); }
});
