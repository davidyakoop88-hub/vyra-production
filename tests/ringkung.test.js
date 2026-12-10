'use strict';
// RINGKUNGEN (ringkung-modell.js, David 2026-12-10). Proven vaktar reglerna som David godkände:
//   * taps = slag, högst 4 i sekunden; taps över taket fyller kraftmätaren och ger kraftslag,
//   * ingen tap på 3 sekunder: ett svagt slag av sig själv, så matchen aldrig står still,
//   * chatt = garde (halv skada på nästa slag, en gång var 5:e sekund),
//   * publiken väljer sida med 1 eller 2 och hejar med taps,
//   * gåvorna efter pris, streamerns gränser, och att en gåva aldrig är ett krav för att vara med,
//   * rättvisan: ett slag tar aldrig mer än 80, comeback under 25 %, tiden ute och lika,
//   * kön, kungen, vinstsviten, uppgraderingarna (bara under sändningen) och bossmatchen,
//   * samma händelser ger samma match oavsett ankomstordning, uppdelning i steg och sena händelser.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..');
const M = require(path.join(ROOT, 'ringkung-modell.js'));
const HZ = M.HZ;

const lag1v1 = (a = {}, b = {}) => [[Object.assign({ u: 'a', maxLiv: 100 }, a)], [Object.assign({ u: 'b', maxLiv: 100 }, b)]];
const taps = (u, n, sek) => ({ s: Math.floor(sek * HZ), t: 't', u, n });
const gava = (u, pris, sek, n = 1) => ({ s: Math.floor(sek * HZ), t: 'g', u, pris, n });
// En jämn ström av taps: `perSek` taps i sekunden i en händelse, från sekund `fran` till `till`.
function strom(u, perSek, fran, till) { const ut = []; for (let s = fran; s < till; s++) ut.push(taps(u, perSek, s + 0.5)); return ut; }
const logg = (k, typ) => k.logg.filter(x => x.typ === typ);
const signatur = k => JSON.stringify([k.steg, k.slut, k.vinnare, k.satt, k.kampar, k.hejar, [...k.sida], k.logg]);

// ---------------------------------------------------------------- livehändelserna
test('chatten: !med, 1 och 2, och att bara streamern och moderatorer styr spelet', () => {
  const c = (comment, extra = {}) => M.tolka(Object.assign({ type: 'chat', comment, username: 'anna' }, extra));
  assert.deepEqual(c('!med'), { med: true });
  assert.deepEqual(c('  !MED '), { med: true });
  assert.deepEqual(c('1'), { chatt: true, val: 1 });
  assert.deepEqual(c('2!'), { chatt: true, val: 2 });
  assert.deepEqual(c('hej'), { chatt: true, val: 0 }, 'vanlig chatt är garde för en kämpe');
  assert.deepEqual(c('!ring', { isModerator: true }), { start: true });
  assert.deepEqual(c('!ring', { isHost: true }), { start: true });
  assert.deepEqual(c('!ring stopp', { isModerator: true }), { stopp: true });
  assert.deepEqual(c('!ut @Bertil', { isModerator: true }), { ut: true, namn: 'bertil' });
  for (const t of ['!ring', '!ring stopp', '!ut @bertil'])
    assert.deepEqual(c(t), { chatt: true, val: 0 }, t + ' från en vanlig tittare styr inget');
  assert.equal(M.tolka({ type: 'follow' }), null);
  assert.equal(M.tolka(null), null);
});

test('taps: antalet i händelsen, med tak; gåvor: pris per gåva, inte combons summa', () => {
  assert.deepEqual(M.tolka({ type: 'like', count: 7 }), { tap: true, antal: 7 });
  assert.deepEqual(M.tolka({ type: 'like', likeCount: 3 }), { tap: true, antal: 3 });
  assert.equal(M.tolka({ type: 'like', count: 5000 }).antal, 100);
  // Bryggan skickar diamonds = pris × antal (normalizer.js giftFields). Fem rosor är fem gåvor à 1 mynt.
  assert.deepEqual(M.tolka({ type: 'gift', diamonds: 5, count: 5 }), { gava: true, pris: 1, antal: 5 });
  assert.deepEqual(M.tolka({ type: 'gift', coins: 1000, count: 1 }), { gava: true, pris: 1000, antal: 1 });
  assert.equal(M.tolka({ type: 'gift', diamonds: 500, count: 500 }).antal, M.MAX_GAVOR_PER_HANDELSE, 'en jättecombo har ett tak per händelse');
  assert.deepEqual(M.nycklar({ userId: 42, username: 'Anna' }), ['id:42', 'u:anna']);
});

test('gåvan efter pris med Davids gränser, och streamerns egna gränser', () => {
  const g = p => M.gavaFor(p);
  assert.deepEqual([1, 4, 5, 98, 99, 299, 300, 999, 1000, 30000].map(g),
    ['liv', 'liv', 'handskar', 'handskar', 'skold', 'skold', 'special', 'special', 'knockout', 'knockout']);
  assert.equal(M.gavaFor(10, [2, 10, 50, 100]), 'skold');
  // Trasiga gränser faller tillbaka på standard: de måste vara fyra, stigande och minst 2.
  for (const fel of [[5, 5, 300, 1000], [1, 99, 300, 1000], [5, 99, 300], 'x', [5, 'a', 300, 1000]])
    assert.deepEqual(M.giltigaGranser(fel), M.STD_GRANSER, JSON.stringify(fel));
});

test('figuren: "!med tjej" och "!med kille" väljer, och utan val får samma tittare alltid samma', () => {
  const c = comment => M.tolka({ type: 'chat', comment, username: 'anna' });
  assert.deepEqual(c('!med tjej'), { med: true, figur: 'tjej' });
  assert.deepEqual(c('!MED  Kille'), { med: true, figur: 'kille' });
  assert.deepEqual(c('!med drake'), { chatt: true, val: 0 }, 'okänt val är vanlig chatt');
  const s = M.nySession();
  assert.equal(M.anmal(s, { u: 'a', figur: 'tjej' }), true);
  assert.equal(M.anmal(s, { u: 'b', figur: 'drake' }), true);
  assert.equal(s.ko[1].figur, '', 'ogiltig figur sparas inte');
  assert.equal(M.anmal(s, { u: 'a', figur: 'kille' }), false, 'ingen plats till i kön…');
  assert.equal(s.ko.length, 2);
  assert.equal(s.ko[0].figur, 'kille', '…men figuren byts');
  const m = M.nastaMatch(s, 'en');
  assert.equal(m.lag[0][0].figur, 'kille');
  assert.equal(m.lag[1][0].figur, M.figurFor({ u: 'b' }));
  // Utan val: bestämt av namnet, och båda figurerna förekommer.
  const alla = new Set(Array.from({ length: 40 }, (_, i) => M.figurFor({ u: 'p' + i })));
  assert.deepEqual([...alla].sort(), ['kille', 'tjej']);
  assert.equal(M.figurFor({ u: 'p7' }), M.figurFor({ u: 'p7' }));
  // Kungen behåller sin figur in i nästa match.
  M.avslutaMatch(s, m, { klar: true, vinnare: 0, satt: 'ko', liv: { a: 50, b: 0 } });
  assert.equal(s.kung[0].figur, 'kille');
});

// ---------------------------------------------------------------- slagen
test('taps = slag, högst 4 i sekunden — en hel hög taps blir inte fler slag', () => {
  const k = M.skapaMatch({ lag: lag1v1(), handelser: [taps('a', M.SLAG_PER_S, 0)] });
  M.stega(k, HZ);
  assert.equal(logg(k, 'slag').length, M.SLAG_PER_S, 'fyra taps blir fyra slag inom en sekund');
  assert.equal(k.kampar[1].liv, 100 - M.SLAG_PER_S * M.SLAG);
  // 100 taps på en gång: fortfarande bara fyra slag (det första blir ett kraftslag, resten fyllde mätaren).
  const hog = M.skapaMatch({ lag: lag1v1(), handelser: [taps('a', 100, 0)] });
  M.stega(hog, 2.5 * HZ);
  const ut = hog.logg.filter(x => x.fran === 'a');
  assert.equal(ut.length, M.SLAG_PER_S, 'bufferten rymmer bara en sekunds slag');
  assert.deepEqual(ut.map(x => x.typ), ['kraft', 'slag', 'slag', 'slag']);
});

test('taps över taket fyller kraftmätaren, och en full mätare ger ett kraftslag', () => {
  // 20 taps över bufferten ger 20 × 5 = 100 kraft på en gång.
  const k = M.skapaMatch({ lag: lag1v1(), handelser: [taps('a', M.SLAG_BUFFERT + 20, 0)] });
  M.stega(k, 2 * HZ);
  const kraft = logg(k, 'kraft');
  assert.equal(kraft.length, 1, 'kraftslaget kom inte');
  assert.equal(kraft[0].skada, M.KRAFTSLAG);
  assert.equal(k.kampar[0].kraft, M.KRAFT_PER_SLAG * (M.SLAG_BUFFERT - 1), 'mätaren nollställs efter kraftslaget');
});

test('ingen tap på 3 sekunder: ett svagt slag av sig själv varje sekund, inte förr', () => {
  const k = M.skapaMatch({ lag: lag1v1(), handelser: [] });
  M.stega(k, M.AUTO_EFTER - 1);
  assert.equal(logg(k, 'auto').length, 0);
  M.stega(k, M.AUTO_EFTER + 1);
  assert.equal(logg(k, 'auto').length, 2, 'båda slår');
  assert.ok(logg(k, 'auto').every(x => x.skada === M.AUTO_SLAG));
  M.stega(k, M.AUTO_EFTER + HZ + 1);
  assert.equal(logg(k, 'auto').length, 4, 'ett i sekunden');
  // Den som tappar slår inte automatiskt.
  const t = M.skapaMatch({ lag: lag1v1(), handelser: strom('a', 2, 0, 10) });
  M.stega(t, 10 * HZ);
  assert.equal(logg(t, 'auto').filter(x => x.fran === 'a').length, 0);
});

test('chatt = garde: nästa slag gör halv skada, högst en gång var 5:e sekund', () => {
  const k = M.skapaMatch({ lag: lag1v1(), handelser: [{ s: 0, t: 'c', u: 'b' }, taps('a', 2, 0.1)] });
  M.stega(k, HZ);
  const s = logg(k, 'slag');
  assert.equal(s[0].skada, M.SLAG * M.GARDE_FAKTOR);
  assert.equal(s[0].skyddat, 'garde');
  assert.equal(s[1].skada, M.SLAG, 'gardet tar bara ett slag');
  const spam = M.skapaMatch({ lag: lag1v1(), handelser: [{ s: 0, t: 'c', u: 'b' }, { s: 60, t: 'c', u: 'b' }, { s: 5 * HZ, t: 'c', u: 'b' }] });
  M.stega(spam, 6 * HZ);
  assert.equal(logg(spam, 'garde').length, 2, 'spam höjer inte gardet oftare');
});

// ---------------------------------------------------------------- publiken
test('publiken: taps utan vald sida gör inget; med sida ger var 100:e tap ett hejarslag', () => {
  const utan = M.skapaMatch({ lag: lag1v1(), handelser: [taps('x', 100, 0), taps('x', 100, 0.5)] });
  M.stega(utan, HZ);
  assert.equal(logg(utan, 'hejar').length, 0);
  const med = M.skapaMatch({ lag: lag1v1(), handelser: [{ s: 0, t: 'v', u: 'x', val: 2 }, taps('x', 60, 0.1), taps('x', 60, 0.2), taps('y', 100, 0.3)] });
  M.stega(med, HZ);
  const h = logg(med, 'hejar');
  assert.equal(h.length, 1);
  assert.equal(h[0].till, 'a', 'sida 2 hejar på b och slår a');
  assert.equal(h[0].skada, M.HEJARSLAG);
  assert.equal(med.hejar[1], 20, 'resten sparas till nästa');
});

test('en kämpe kan inte välja sida, och en åskådares gåva går till den sida den valt', () => {
  const k = M.skapaMatch({ lag: lag1v1(), handelser: [{ s: 0, t: 'v', u: 'a', val: 2 }, { s: 0, t: 'v', u: 'x', val: 1 }, gava('x', 1000, 0.2)] });
  M.stega(k, HZ);
  assert.equal(k.sida.has('a'), false);
  const ko = logg(k, 'knockout');
  assert.equal(ko.length, 1);
  assert.equal(ko[0].fran, 'a', 'åskådaren x valde sida 1, så slaget kommer från a');
  assert.equal(ko[0].till, 'b');
});

// ---------------------------------------------------------------- gåvorna
test('gåvor: liv, handskar, sköld, special och knockout gör det som står på regelkortet', () => {
  const kor = (h, till = 2 * HZ) => { const k = M.skapaMatch({ lag: lag1v1({ liv: 50 }), handelser: h }); M.stega(k, till); return k; };
  assert.equal(kor([gava('a', 1, 0)]).kampar[0].liv, 50 + M.LIV_GAVA);
  assert.equal(kor([gava('a', 1, 0, 20)]).kampar[0].liv, 100, 'livet går aldrig över max');
  const h = kor([gava('a', 30, 0), taps('a', 1, 0.1)]);
  assert.equal(logg(h, 'slag')[0].skada, M.SLAG * M.HANDSKAR_FAKTOR, 'handskar: dubbel skada');
  const h2 = kor([gava('a', 30, 0), taps('a', 1, 5.5)], 6 * HZ);
  assert.equal(logg(h2, 'slag')[0].skada, M.SLAG, 'handskarna räcker 5 sekunder');
  const sk = kor([gava('b', 150, 0), taps('a', 4, 0.1)]);
  const slag = logg(sk, 'slag');
  assert.deepEqual(slag.slice(0, 3).map(x => [x.skada, x.skyddat]), [[0, 'skold'], [0, 'skold'], [0, 'skold']]);
  assert.equal(slag[3].skada, M.SLAG, 'skölden tar tre slag');
  assert.equal(logg(kor([gava('a', 400, 0)]), 'special')[0].skada, M.SPECIAL);
  assert.equal(logg(kor([gava('a', 1000, 0)]), 'knockout')[0].skada, M.KNOCKOUT);
});

test('ett enda slag tar aldrig mer än 80, så fullt liv överlever alltid ett knockout-slag', () => {
  // Handskar + boss + knockout vore 80 × 2 × 1,2 = 192 utan taket.
  const k = M.skapaMatch({ boss: true, lag: [[{ u: 'a', maxLiv: 100 }], [{ u: 'b', maxLiv: 100 }, { u: 'c', maxLiv: 100 }]],
    handelser: [gava('a', 30, 0), gava('a', 1000, 0.1)] });
  M.stega(k, HZ);
  const ko = logg(k, 'knockout')[0];
  assert.equal(ko.skada, M.MAX_TRAFF);
  assert.equal(k.kampar.find(p => p.u === ko.till).liv, 100 - M.MAX_TRAFF);
  assert.ok(k.logg.every(x => x.skada <= M.MAX_TRAFF));
});

test('en gåva är aldrig ett krav: kön, matchen och vinsten fungerar helt utan gåvor', () => {
  const s = M.nySession();
  assert.equal(M.anmal(s, { u: 'a', namn: 'Anna' }), true);
  assert.equal(M.anmal(s, { u: 'b', namn: 'Bo' }), true);
  const m = M.nastaMatch(s, 'en');
  const r = M.korHelt({ lag: m.lag, handelser: strom('b', 5, 0, 30) });
  assert.equal(r.vinnare, 1, 'den som tappar vinner, utan en enda gåva');
  // Och en gåva från någon som varken boxas eller valt sida gör ingenting.
  const k = M.skapaMatch({ lag: lag1v1(), handelser: [gava('x', 1000, 0)] });
  M.stega(k, HZ);
  assert.equal(k.logg.length, 0);
});

// ---------------------------------------------------------------- rättvisan
test('comeback: under 25 % liv laddas kraftmätaren dubbelt så fort', () => {
  const k = M.skapaMatch({ lag: lag1v1({ liv: 20 }, { liv: 100 }), handelser: [taps('a', M.SLAG_BUFFERT + 2, 0), taps('b', M.SLAG_BUFFERT + 2, 0)] });
  M.stega(k, 1);
  // Två taps över bufferten plus det första slaget: 2 × 5 + 2 = 12 för den friska, dubbelt för den som ligger under.
  assert.equal(k.kampar[1].kraft, 2 * M.KRAFT_PER_TAP + M.KRAFT_PER_SLAG);
  assert.equal(k.kampar[0].kraft, 2 * k.kampar[1].kraft);
});

test('tiden ute: mest liv kvar i procent vinner, lika vinner kungens sida', () => {
  const tid = M.korHelt({ langd: 15 * HZ, lag: lag1v1({ liv: 60 }, { liv: 70 }), handelser: [] });
  assert.deepEqual([tid.vinnare, tid.satt], [1, 'tid']);
  const lika = M.korHelt({ langd: 15 * HZ, lag: lag1v1(), handelser: [] });
  assert.deepEqual([lika.vinnare, lika.satt], [0, 'tid']);
  // Procent, inte råa liv: 90 av 110 (82 %) förlorar mot 85 av 100, fast 90 är mer.
  const pr = M.korHelt({ langd: 15 * HZ, lag: lag1v1({ maxLiv: 110, liv: 90 }, { liv: 85 }), handelser: [] });
  assert.equal(pr.vinnare, 1);
});

test('varje match tar slut, och en aktiv kämpe vinner mot en passiv på under 30 sekunder', () => {
  for (const [a, b] of [[0, 0], [3, 0], [4, 4], [15, 5], [1, 1]]) {
    const r = M.korHelt({ lag: lag1v1(), handelser: [...strom('a', a || 1, 0, a ? 30 : 0), ...strom('b', b || 1, 0, b ? 30 : 0)] });
    assert.ok(r.klar && r.steg <= M.STD_LANGD, `${a} mot ${b}`);
  }
  const r = M.korHelt({ lag: lag1v1(), handelser: strom('b', 4, 0, 30) });
  assert.deepEqual([r.vinnare, r.satt], [1, 'ko']);
  assert.ok(r.steg < 25 * HZ, 'en aktiv kämpe slår ut en passiv: ' + r.steg / HZ + ' s');
});

// ---------------------------------------------------------------- två mot två
test('två mot två: slagen går på den motståndare som har minst liv, och partnern slåss vidare', () => {
  const lag = [[{ u: 'a', maxLiv: 100 }, { u: 'b', maxLiv: 100 }], [{ u: 'c', maxLiv: 100, liv: 10 }, { u: 'd', maxLiv: 100 }]];
  const k = M.skapaMatch({ lag, handelser: strom('a', 4, 0, 30) });
  M.stega(k, 3 * HZ);
  assert.equal(logg(k, 'slag')[0].till, 'c');
  assert.equal(k.kampar.find(p => p.u === 'c').liv, 0);
  assert.equal(k.slut, 0, 'd står kvar, matchen fortsätter');
  M.stega(k, 30 * HZ);
  const r = M.resultat(k);
  assert.deepEqual([r.vinnare, r.satt], [0, 'ko']);
  // En utslagen kämpes taps räknas inte, men gåvan hjälper partnern.
  const ut = M.skapaMatch({ lag: [[{ u: 'a', liv: 1, maxLiv: 100 }, { u: 'b', liv: 50, maxLiv: 100 }], [{ u: 'c', maxLiv: 100 }, { u: 'd', maxLiv: 100 }]],
    handelser: [taps('c', 1, 0), gava('a', 1, 2)] });
  M.stega(ut, 3 * HZ);
  assert.equal(ut.kampar[0].liv, 0);
  assert.ok(ut.kampar[1].liv > 50, 'livgåvan från den utslagna gick till partnern');
});

// ---------------------------------------------------------------- determinism
test('samma händelser ger exakt samma match, oavsett ankomstordning och hur stegen delas upp', () => {
  const h = [...strom('a', 5, 0, 30), ...strom('b', 3, 0, 30), { s: 100, t: 'c', u: 'b' }, { s: 30, t: 'v', u: 'x', val: 1 },
    ...strom('x', 40, 1, 20), gava('b', 150, 4), gava('a', 30, 6), gava('x', 400, 9)];
  const a = M.skapaMatch({ fro: 3, lag: lag1v1(), handelser: h });
  M.stega(a, M.STD_LANGD);
  const b = M.skapaMatch({ fro: 3, lag: lag1v1(), handelser: h.slice().reverse() });
  for (let s = 0; s <= M.STD_LANGD; s += 7) M.stega(b, s);
  M.stega(b, M.STD_LANGD);
  assert.equal(signatur(b), signatur(a));
});

test('en händelse som kommer sent spolar tillbaka och ger samma match som om den kommit i tid', () => {
  const h = [...strom('a', 4, 0, 30), ...strom('b', 4, 0, 30)];
  const sen = gava('b', 1000, 3);
  const facit = M.skapaMatch({ lag: lag1v1(), handelser: h.concat(sen) });
  M.stega(facit, M.STD_LANGD);
  const k = M.skapaMatch({ lag: lag1v1(), handelser: h });
  M.stega(k, 8 * HZ);
  assert.equal(M.laggTill(k, sen), true);
  M.stega(k, M.STD_LANGD);
  assert.equal(signatur(k), signatur(facit));
  assert.equal(M.resultat(k).vinnare, 1, 'knockout-gåvan avgjorde');
});

test('händelsen läggs på steget efter sin tidsstämpel plus latensen', () => {
  assert.equal(M.stegFor(1000, 900), 0);
  assert.equal(M.stegFor(1000, 1000), M.LATENS_STEG);
  assert.equal(M.stegFor(1000, 2000), HZ + M.LATENS_STEG);
  assert.equal(M.matchFro(5), M.matchFro(5));
});

// ---------------------------------------------------------------- kön och kungen
test('kön: en plats per tittare, ingen i ringen kan ställa sig, högst 50, och !ut tar bort', () => {
  const s = M.nySession();
  assert.equal(M.anmal(s, { u: 'a', namn: 'Anna' }), true);
  assert.equal(M.anmal(s, { u: 'a', namn: 'Anna' }), false, 'dubblett');
  s.kung = [{ u: 'k', namn: 'Kung' }];
  assert.equal(M.anmal(s, { u: 'k' }), false, 'kungen står redan i ringen');
  for (let i = 0; i < 60; i++) M.anmal(s, { u: 'p' + i });
  assert.equal(s.ko.length, M.MAX_KO);
  assert.equal(M.taBort(s, 'anna'), true, 'på namn, utan skiftläge');
  assert.equal(s.ko.some(p => p.u === 'a'), false);
  assert.equal(M.anmal(s, { u: '' }), false);
});

test('nästa match: för få i kön ger null; en mot en, två mot två, och kungen till vänster', () => {
  const s = M.nySession();
  M.anmal(s, { u: 'a' });
  assert.equal(M.nastaMatch(s, 'en'), null);
  M.anmal(s, { u: 'b' }); M.anmal(s, { u: 'c' });
  const en = M.nastaMatch(s, 'en');
  assert.deepEqual(en.lag.map(l => l.map(p => p.u)), [['a'], ['b']]);
  assert.equal(M.nastaMatch(s, 'tva'), null, 'två mot två behöver fyra');
  M.anmal(s, { u: 'd' });
  assert.deepEqual(M.nastaMatch(s, 'tva').lag.map(l => l.map(p => p.u)), [['a', 'b'], ['c', 'd']]);
  s.kung = [{ u: 'k', namn: 'K' }]; s.svit = 2; s.liv = { k: 40 };
  const m = M.nastaMatch(s, 'en');
  assert.deepEqual(m.lag.map(l => l.map(p => p.u)), [['k'], ['a']]);
  assert.equal(m.lag[0][0].liv, 40, 'kungen behåller sitt liv');
  assert.equal(m.lag[0][0].kung, true);
  assert.equal(m.lag[1][0].liv, 100, 'utmanaren börjar med fullt liv');
  assert.deepEqual(M.nastaMatch(s, 'tva').lag.map(l => l.map(p => p.u)), [['k', 'a'], ['b', 'c']], 'kungen får en partner ur kön');
});

test('vinnaren blir kung, försvar ökar sviten, förlorarna lämnar ringen och kan ställa sig igen', () => {
  const s = M.nySession();
  for (const u of ['a', 'b', 'c']) M.anmal(s, { u, namn: u.toUpperCase() });
  let m = M.nastaMatch(s, 'en');
  let h = M.avslutaMatch(s, m, M.korHelt({ lag: m.lag, handelser: strom('a', 5, 0, 30) }));
  assert.deepEqual(s.kung.map(p => p.u), ['a']);
  assert.equal(s.svit, 1);
  assert.deepEqual(s.ko.map(p => p.u), ['c']);
  assert.deepEqual(h.map(x => x.typ), ['kung', 'uppgradering']);
  assert.equal(h[1].uppgradering, 'Krona');
  assert.equal(M.anmal(s, { u: 'b' }), true, 'förloraren kan ställa sig sist igen');
  m = M.nastaMatch(s, 'en');
  h = M.avslutaMatch(s, m, M.korHelt({ lag: m.lag, handelser: strom('a', 5, 0, 30) }));
  assert.deepEqual(h.map(x => x.typ), ['forsvar']);
  assert.equal(s.svit, 2);
  m = M.nastaMatch(s, 'en');
  h = M.avslutaMatch(s, m, M.korHelt({ lag: m.lag, handelser: strom(m.lag[1][0].u, 5, 0, 30) }));
  assert.deepEqual(h.map(x => x.typ), ['foll', 'kung', 'uppgradering']);
  assert.equal(h[0].svit, 2, 'vinnarkortet: "A föll efter 2 vinster"');
  assert.equal(s.svit, 1, 'den nya kungen börjar om på 1');
  assert.deepEqual(s.rekord, { svit: 2, namn: ['A'] });
});

test('kungen läker 20 efter en vinst, aldrig över max, och aldrig under 1', () => {
  const s = M.nySession();
  s.kung = [{ u: 'k', namn: 'K' }]; s.svit = 1; s.liv = { k: 100 };
  M.anmal(s, { u: 'a' });
  const m = M.nastaMatch(s, 'en');
  M.avslutaMatch(s, m, { klar: true, vinnare: 0, satt: 'ko', liv: { k: 30, a: 0 } });
  assert.equal(s.liv.k, 50);
  M.anmal(s, { u: 'b' });
  const m2 = M.nastaMatch(s, 'en');
  M.avslutaMatch(s, m2, { klar: true, vinnare: 0, satt: 'ko', liv: { k: 99, b: 0 } });
  assert.equal(s.svit, 3);
  assert.equal(s.liv.k, M.maxLivFor(3), 'aldrig över max — och tredje vinsten gav Bronshandskarna, +10 i max');
  assert.equal(M.maxLivFor(3), 110);
  assert.equal(M.avslutaMatch(s, m2, { klar: false }).length, 0, 'en ofärdig match förs inte in');
});

test('uppgraderingarna vid 1, 3, 5, 10 och 15 vinster, med en fördel som har ett tak', () => {
  const s = M.nySession();
  s.kung = [{ u: 'k', namn: 'K' }]; s.svit = 0;
  const fick = [];
  for (let i = 0; i < 16; i++) {
    M.anmal(s, { u: 'x' + i });
    const m = M.nastaMatch(s, 'en');
    m.lag[0][0].kung = true;
    for (const x of M.avslutaMatch(s, m, { klar: true, vinnare: 0, satt: 'ko', liv: { k: 100 } })) if (x.typ === 'uppgradering') fick.push([s.svit, x.uppgradering]);
  }
  assert.deepEqual(fick, [[1, 'Krona'], [3, 'Bronshandskar'], [5, 'Silverbälte'], [10, 'Guldkrona och guldhandskar'], [15, 'Legendarisk aura']]);
  const max = M.forman(100);
  assert.deepEqual([max.maxLiv, max.kraft, max.garde], [10, 1.1, 2]);
  assert.equal(M.maxLivFor(3), 110);
  // Garde på två slag när kungen har guldnivån.
  const k = M.skapaMatch({ lag: lag1v1({ garde: 2 }), handelser: [{ s: 0, t: 'c', u: 'a' }, taps('b', 3, 0.1)] });
  M.stega(k, HZ);
  assert.deepEqual(logg(k, 'slag').map(x => x.skyddat), ['garde', 'garde', '']);
});

test('blandat läge: var 5:e vinst blir bossmatch två mot en, med ×1,6 liv som skalas tillbaka efteråt', () => {
  const s = M.nySession();
  s.kung = [{ u: 'k', namn: 'K' }]; s.svit = 5; s.liv = { k: 100 };
  for (const u of ['a', 'b', 'c']) M.anmal(s, { u });
  assert.equal(M.nastaMatch(s, 'en').boss, false, 'bara i blandat läge');
  const m = M.nastaMatch(s, 'blandat');
  assert.equal(m.boss, true);
  assert.deepEqual(m.lag.map(l => l.map(p => p.u)), [['k'], ['a', 'b']]);
  const k = M.skapaMatch({ boss: true, lag: m.lag, handelser: [] });
  assert.equal(k.kampar[0].max, 110 * M.BOSS_LIV);
  assert.equal(k.kampar[0].skada, M.BOSS_SKADA);
  M.avslutaMatch(s, m, { klar: true, vinnare: 0, satt: 'ko', liv: { k: 80, a: 0, b: 0 } });
  assert.equal(s.liv.k, Math.round(80 / M.BOSS_LIV + M.KUNG_LAKNING));
  assert.deepEqual(s.ko.map(p => p.u), ['c']);
  s.svit = 6;
  M.anmal(s, { u: 'd' });
  const efter = M.nastaMatch(s, 'blandat');
  assert.equal(efter.boss, false, 'efter bossmatchen är det en mot en igen');
  assert.deepEqual(efter.lag.map(l => l.map(p => p.u)), [['k'], ['c']]);
});

// ---------------------------------------------------------------- källvakter
test('modellen använder varken Math.random, klockan eller DOM', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'ringkung-modell.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(kod, /Math\.random|Date\.now|new Date|document\.|window\.(?!VyraRingkungModell)/);
});
