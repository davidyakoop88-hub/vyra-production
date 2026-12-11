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

// ================================================================ widgeten (ringkung.js)
// Widgeten håller kön, kungen och matchen per widget, tar emot livehändelserna och ritar på en duk. Proven vaktar
// att faserna följer tidsstämplarna, att två OBS-källor visar samma match, att bara streamern och moderatorer styr,
// att reglerna syns i varje fas, att ingenting ritas utanför kortet och att en dold widget aldrig ritas.
const { JSDOM } = require('jsdom');
const F = require(path.join(ROOT, 'widget-factory.js'));
const T0 = 1765000000000;   // fast "servertid", så att proven inte beror på klockan
let wnr = 0;
const ny = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:ringkung'), { id: 'rk-' + (++wnr) }, extra);
const chatt = (i, comment, at, extra = {}) => Object.assign({ type: 'chat', userId: 'u' + i, username: 'tittare' + i, nickname: 'Tittare ' + i, comment, at }, extra);
const like = (i, count, at) => ({ type: 'like', userId: 'u' + i, username: 'tittare' + i, count, at });
const MOD = { isModerator: true };

function sida(url = 'https://vyralive.app/studio.html?overlay=1', lagring) {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url, runScripts: 'dangerously' });
  const w = dom.window;
  if (lagring) for (const [k, v] of Object.entries(lagring)) w.localStorage.setItem(k, v);
  w.eval('var wh=function(){return ""};var render=function(){window.__renders=(window.__renders||0)+1};var props=function(){return ""};var bind=function(){};var selected=null;var view="editor";');
  w.state = { widgets: [] };
  w.eval(fs.readFileSync(path.join(ROOT, 'overlay-sanitize.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'ringkung-modell.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'ringkung.js'), 'utf8'));
  return dom;
}
const matchSignatur = f => f.k ? JSON.stringify([f.fas, f.k.steg, f.k.slut, f.k.vinnare, f.k.kampar.map(p => [p.u, p.liv]), f.k.hejar, [...f.k.sida].sort(), f.k.logg.length]) : f.fas;

test('fabriken: Ringkungen i 360 px bredd, en mot en, 30 sekunder, taps och gåvor påslagna men aldrig krav', () => {
  const w = F.create('catalog:vyrapaket:ringkung');
  assert.equal(w.type, 'templateBoxingRing');
  assert.equal(w.width, 360);
  assert.deepEqual([w.rkLage, w.rkLangd, w.rkAuto, w.rkLikes, w.rkGavor], ['en', 30, true, true, true]);
  assert.deepEqual([w.rkGrans1, w.rkGrans2, w.rkGrans3, w.rkGrans4], M.STD_GRANSER);
  const dom = sida();
  try {
    const i = dom.window.VyraRingkung.inst(w);
    assert.deepEqual([i.lage, i.langd, i.auto, i.likes, i.gavor, i.rubrik], ['en', 30000, true, true, true, 'RINGKUNGEN']);
    // Trasiga värden ger standard, aldrig en match utan slut.
    const t = dom.window.VyraRingkung.inst({ rkLage: 'alla', rkLangd: 'x', rkGrans1: 500, rkGrans2: 4 });
    assert.deepEqual([t.lage, t.langd], ['en', 30000]);
    assert.deepEqual(Array.from(t.granser), M.STD_GRANSER);
  } finally { dom.window.close(); }
});

test('faserna följer tidsstämplarna: kö, matchkort, match, avgjort, vinnarkort, och kungen möter nästa i kön', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny({ rkLangd: 15, rkRonder: 1 });
    dom.window.state.widgets.push(w);
    assert.equal(R.fas(w, T0).fas, 'vila');
    assert.equal(R.hantera(w, chatt(1, '!med tjej', T0), T0), 'med');
    assert.equal(R.fas(w, T0 + 50).fas, 'vila', 'en ensam i kön väntar');
    assert.equal(R.hantera(w, chatt(1, '!med kille', T0 + 60), T0 + 60), 'figur', 'den som redan står i kön byter figur');
    assert.equal(R.lage(w).sess.ko[0].figur, 'kille');
    assert.equal(R.hantera(w, chatt(1, '!med tjej', T0 + 70), T0 + 70), 'figur');
    assert.equal(R.hantera(w, chatt(2, '!med kille', T0 + 100), T0 + 100), 'med');
    const s = R.lage(w);
    assert.equal(s.m.t0, T0 + 100, 'matchen börjar av sig själv när kön räcker');
    assert.equal(s.m.t1, T0 + 100 + R.INTRO_MS);
    assert.equal(R.fas(w, s.m.t1 - 1).fas, 'intro');
    const t1 = s.m.t1;
    assert.equal(R.fas(w, t1 + 10).fas, 'match');
    // Ingen tappar: svaga slag av sig själva, ingen knockout, tiden går ut efter 15 s.
    const slut = R.fas(w, t1 + 15000 + 20);
    assert.equal(slut.fas, 'avgjort');
    assert.equal(slut.k.satt, 'tid');
    const v = R.fas(w, t1 + 15000 + R.AVGJORT_MS + 20);
    assert.equal(v.fas, 'vinnare');
    assert.equal(v.utfall.efter.kung.length, 1, 'vinnarkortet vet redan vem som blir kung');
    const efter = t1 + 15000 + R.AVGJORT_MS + R.VINNARE_MS + 50;
    assert.equal(R.fas(w, efter).fas, 'vila', 'kungen ensam: vila tills nästa står i kön');
    assert.equal(R.lage(w).sess.kung.length, 1);
    assert.equal(R.lage(w).sess.svit, 1);
    const kung = R.lage(w).sess.kung[0];
    assert.equal(kung.figur, kung.u === 'id:u1' ? 'tjej' : 'kille', 'figuren följer med till tronen');
    assert.equal(R.hantera(w, chatt(3, '!med', efter + 10), efter + 10), 'med');
    const m2 = R.lage(w).m;
    assert.ok(m2 && m2.match.lag[0][0].kung, 'kungen står i ringen mot nästa i kön');
    assert.equal(m2.match.lag[1][0].u, 'id:u3');
  } finally { dom.window.close(); }
});

test('bara streamern och moderatorer styr: !ring, !ring stopp och !ut @namn', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny({ rkAuto: false });
    dom.window.state.widgets.push(w);
    R.hantera(w, chatt(1, '!med', T0), T0);
    R.hantera(w, chatt(2, '!med', T0 + 10), T0 + 10);
    assert.equal(R.fas(w, T0 + 20).fas, 'vila', 'med automatiken av väntar matchen på streamern');
    assert.equal(R.hantera(w, chatt(3, '!ring', T0 + 30), T0 + 30), null, 'en vanlig tittare startar inget');
    assert.equal(R.fas(w, T0 + 40).fas, 'vila');
    assert.equal(R.hantera(w, chatt(9, '!ring', T0 + 50, MOD), T0 + 50), 'startad');
    assert.equal(R.fas(w, T0 + 60).fas, 'intro');
    assert.equal(R.hantera(w, chatt(3, '!ring stopp', T0 + 70), T0 + 70), null);
    assert.equal(R.fas(w, T0 + 80).fas, 'intro');
    assert.equal(R.hantera(w, chatt(9, '!ring stopp', T0 + 90, { isHost: true }), T0 + 90), 'pausad');
    assert.equal(R.fas(w, T0 + 100).fas, 'vila', 'stopp avbryter matchen');
    assert.equal(R.lage(w).sess.ko.length, 2, 'kämparna står kvar i kön');
    assert.equal(R.hantera(w, chatt(9, '!ring', T0 + 110, MOD), T0 + 110), 'startad');
    // !ut: en vanlig tittare tar inte bort någon; moderatorn tar bort den som står i kön men inte den som boxas.
    R.hantera(w, chatt(4, '!med', T0 + 120), T0 + 120);
    assert.equal(R.hantera(w, chatt(5, '!ut @tittare4', T0 + 130), T0 + 130), null);
    assert.equal(R.hantera(w, chatt(9, '!ut @tittare1', T0 + 140, MOD), T0 + 140), null, 'den som står i ringen tas inte bort mitt i');
    assert.equal(R.hantera(w, chatt(9, '!ut @Tittare4', T0 + 150, MOD), T0 + 150), 'ut', 'handtaget, oavsett stora bokstäver');
    assert.ok(!R.lage(w).sess.ko.some(p => p.u === 'id:u4'));
  } finally { dom.window.close(); }
});

test('!ut @namn tar kungen av tronen mellan matcherna, och vinstsviten börjar om', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny();
    dom.window.state.widgets.push(w);
    const s = R.lage(w);
    s.sess.kung = [{ u: 'id:u7', namn: 'Bertil', bild: '', figur: 'kille' }]; s.sess.svit = 4; s.sess.liv = { 'id:u7': 90 };
    assert.equal(R.hantera(w, chatt(9, '!ut @bertil', T0, MOD), T0), 'avsatt');
    assert.deepEqual([s.sess.kung.length, s.sess.svit], [0, 0]);
  } finally { dom.window.close(); }
});

test('under matchen: kämpen slår med taps och håller garde med chatten, publiken väljer sida och hejar', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny();
    dom.window.state.widgets.push(w);
    R.hantera(w, chatt(1, '!med tjej', T0), T0);
    R.hantera(w, chatt(2, '!med kille', T0 + 10), T0 + 10);
    const t1 = R.lage(w).m.t1;
    // Matchkortet: publiken väljer sida, kämparna kan inte slå än.
    assert.equal(R.hantera(w, chatt(5, '1', t1 - 3000), t1 - 3000), 'sida');
    assert.equal(R.hantera(w, chatt(6, '2', t1 - 2000), t1 - 2000), 'sida');
    assert.equal(R.hantera(w, chatt(7, 'hej', t1 - 1000), t1 - 1000), null, 'vanlig chatt från publiken gör ingenting');
    assert.equal(R.hantera(w, like(1, 5, t1 - 500), t1 - 500), null, 'ingen slår före gonggongen');
    assert.equal(R.hantera(w, like(1, 4, t1 + 1000), t1 + 1000), 'slag');
    assert.equal(R.hantera(w, chatt(2, 'aj', t1 + 1500), t1 + 1500), 'garde');
    assert.equal(R.hantera(w, like(5, 9, t1 + 2000), t1 + 2000), 'heja');
    assert.equal(R.hantera(w, chatt(8, '1', t1 + 2500), t1 + 2500), 'sida', 'den som kommer sent kan också välja sida');
    const f = R.fas(w, t1 + 4000);
    assert.equal(f.fas, 'match');
    assert.deepEqual([f.k.sida.get('id:u5'), f.k.sida.get('id:u6'), f.k.sida.get('id:u8')], [0, 1, 0]);
    assert.ok(f.k.logg.some(x => x.fran === 'id:u1' && x.skada > 0), 'tjejens taps blev inga slag');
    assert.ok(f.k.logg.some(x => x.typ === 'garde' || x.skyddat === 'garde') || f.k.kampar.find(p => p.u === 'id:u2').garde > 0, 'chatten gav inget garde');
  } finally { dom.window.close(); }
});

test('gåvor är aldrig ett krav: taps räcker för knockout, och avslagna gåvor gör ingenting', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny({ rkGavor: false, rkLangd: 60 });
    dom.window.state.widgets.push(w);
    R.hantera(w, chatt(1, '!med', T0), T0);
    R.hantera(w, chatt(2, '!med', T0 + 10), T0 + 10);
    const t1 = R.lage(w).m.t1;
    assert.equal(R.hantera(w, { type: 'gift', userId: 'u1', diamonds: 1000, count: 1, at: t1 + 500 }, t1 + 500), null);
    let f = null;
    for (let ms = 600; ms < 50000; ms += 250) {
      R.hantera(w, like(1, 1, t1 + ms), t1 + ms);
      const g = R.fas(w, t1 + ms);
      if (!f && g.k && g.k.slut) f = g;
    }
    assert.ok(f, 'matchen tog inte slut');
    assert.ok(f.k.slut * M.STEG_MS < 30000, 'fyra taps i sekunden ska slå ut en passiv motståndare långt före tiden');
    assert.equal(JSON.stringify(R.lage(w).sess.kung.map(p => p.u)), '["id:u1"]');
    assert.equal(f.k.satt, 'ko');
    assert.equal(f.k.vinnare, 0, 'den som tappade vann');
    assert.ok(!f.k.logg.some(x => ['handskar', 'skold', 'special', 'knockout', 'liv'].includes(x.typ)), 'en avslagen gåva gjorde något');
    // Påslagna gåvor hjälper bara under matchen.
    const w2 = ny();
    dom.window.state.widgets.push(w2);
    R.hantera(w2, chatt(1, '!med', T0), T0);
    R.hantera(w2, chatt(2, '!med', T0 + 10), T0 + 10);
    const u1 = R.lage(w2).m.t1;
    assert.equal(R.hantera(w2, { type: 'gift', userId: 'u1', diamonds: 30, count: 1, at: u1 - 100 }, u1 - 100), null, 'en gåva under matchkortet');
    assert.equal(R.hantera(w2, { type: 'gift', userId: 'u1', diamonds: 30, count: 1, at: u1 + 1000 }, u1 + 1000), 'gava');
  } finally { dom.window.close(); }
});

test('två OBS-källor med samma ström visar samma match, även när den ena får allt fyra sekunder sent', () => {
  const a = sida(), b = sida();
  try {
    const wa = ny({ id: 'samma', rkLangd: 30 }), wb = Object.assign({}, wa);
    a.window.state.widgets.push(wa); b.window.state.widgets.push(wb);
    const strom = [chatt(1, '!med tjej', T0), chatt(2, '!med kille', T0 + 200), chatt(3, '!med', T0 + 400)];
    const t1 = T0 + 200 + 6000;
    for (let p = 0; p < 10; p++) strom.push(chatt(10 + p, p < 6 ? '1' : '2', T0 + 1000 + p * 300));
    const r = M.fro('obs-strom');
    let x = r;
    const nasta = () => { x = (x * 1103515245 + 12345) >>> 0; return x / 4294967296; };
    for (let j = 0; j < 260; j++) {
      const at = t1 + 300 + j * 95, v = nasta();
      strom.push(v < 0.35 ? like(1, 1 + Math.floor(nasta() * 3), at) : v < 0.7 ? like(2, 1 + Math.floor(nasta() * 3), at) : v < 0.8 ? chatt(1 + Math.floor(nasta() * 2), 'kör', at) : like(10 + Math.floor(nasta() * 10), 5, at));
    }
    strom.push({ type: 'gift', userId: 'u12', diamonds: 99, count: 1, at: t1 + 9000 }, chatt(30, '2', t1 + 9500));
    for (const e of strom) a.window.VyraRingkung.hantera(wa, e, e.at);
    // Källa B ritar först fyra sekunder framåt och får händelsen sedan: varje slag hamnar på ett steg som redan räknats.
    for (const e of strom) { b.window.VyraRingkung.fas(wb, e.at + 4000); b.window.VyraRingkung.hantera(wb, e, e.at + 4000); }
    // En källa ritar bara framåt i tiden; jämför från där den sena källan senast ritade, genom resten av andra matchen.
    // Kön, kungen och hans liv efter första matchen räknas ur hela den matchen, så de jämförs också.
    let jamforda = 0;
    for (let nu = Math.max(...strom.map(e => e.at)) + 4100; nu < t1 + 75000; nu += 250) {
      assert.equal(matchSignatur(b.window.VyraRingkung.fas(wb, nu)), matchSignatur(a.window.VyraRingkung.fas(wa, nu)), 'olika vid ' + (nu - t1) + ' ms');
      jamforda++;
    }
    assert.ok(jamforda > 60);
    assert.ok(a.window.VyraRingkung.lage(wa).m === null || a.window.VyraRingkung.lage(wa).sess.matcher >= 1);
    const la = a.window.VyraRingkung.lage(wa).sess, lb = b.window.VyraRingkung.lage(wb).sess;
    assert.equal(JSON.stringify(lb), JSON.stringify(la), 'kön och kungen skiljer sig efter matchen');
    assert.ok(la.matcher >= 1, 'ingen match blev klar');
    assert.ok(la.matcher >= 1 && la.matcher <= 2, 'bäst av tre: en eller två matcher hinns med');
    assert.ok(la.kung.length === 1 && la.liv[la.kung[0].u] > 0);
  } finally { a.window.close(); b.window.close(); }
});

test('läget överlever en omladdning, samma match räknas fram, och en osäker profilbild sparas aldrig', async () => {
  const a = sida();
  let lagring, fore, t1;
  try {
    const R = a.window.VyraRingkung, w = ny({ id: 'ladda' });
    a.window.state.widgets.push(w);
    R.hantera(w, chatt(1, '!med tjej', T0, { profileImage: 'https://p16-sign.tiktokcdn.com/bild.jpeg' }), T0);
    R.hantera(w, chatt(2, '!med kille', T0 + 5, { profileImage: 'javascript:alert(1)', nickname: '<b onclick=x>Ö</b>' }), T0 + 5);
    R.hantera(w, chatt(3, '!med', T0 + 9), T0 + 9);
    t1 = R.lage(w).m.t1;
    for (let j = 0; j < 40; j++) R.hantera(w, like(1 + (j % 2), 2, t1 + 200 + j * 300), t1 + 200 + j * 300);
    const lag = R.lage(w).m.match.lag;
    assert.equal(lag[0][0].bild, 'https://p16-sign.tiktokcdn.com/bild.jpeg');
    assert.equal(lag[1][0].bild, '', 'javascript: får aldrig bli en bild');
    fore = matchSignatur(R.fas(w, t1 + 14000));
    await new Promise(r => setTimeout(r, 1200));   // slagen sparas samlat, högst en gång i sekunden
    lagring = { 'vyra-ringkung-ladda': a.window.localStorage.getItem('vyra-ringkung-ladda') };
  } finally { a.window.close(); }
  assert.ok(lagring['vyra-ringkung-ladda'], 'inget sparades');
  assert.doesNotMatch(lagring['vyra-ringkung-ladda'], /javascript:/);
  const b = sida(undefined, lagring);
  try {
    const R = b.window.VyraRingkung, w = ny({ id: 'ladda' });
    b.window.state.widgets.push(w);
    const s = R.lage(w);
    assert.equal(s.m.t1, t1);
    assert.equal(s.m.match.lag[1][0].namn, '<b onclick=x>Ö</b>', 'namnet sparas som text');
    assert.equal(s.sess.ko.length, 3);
    assert.equal(matchSignatur(R.fas(w, t1 + 14000)), fore, 'omladdningen räknade fram en annan match');
  } finally { b.window.close(); }
  // Skräp i lagringen ger ett tomt läge, inte ett fel.
  const c = sida(undefined, { 'vyra-ringkung-skrap': '{"sess":{"ko":[{"u":5},null,{"u":"id:x","bild":"data:text/html,<script>"}]},"m":{"t0":"x"}}' });
  try {
    const R = c.window.VyraRingkung, w = ny({ id: 'skrap' });
    c.window.state.widgets.push(w);
    const s = R.lage(w);
    assert.equal(s.m, null);
    assert.equal(s.sess.ko.length, 1);
    assert.equal(s.sess.ko[0].bild, '');
    assert.equal(R.fas(w, T0).fas, 'vila');
  } finally { c.window.close(); }
});

test('en ny sändning: efter tre timmar utan händelser är kön tom och tronen ledig', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny();
    dom.window.state.widgets.push(w);
    const s = R.lage(w);
    s.sess.kung = [{ u: 'id:u7', namn: 'Bertil', bild: '', figur: 'kille' }]; s.sess.svit = 6;
    R.hantera(w, chatt(1, '!med', T0), T0);
    R.hantera(w, chatt(9, '!ring stopp', T0 + 1, MOD), T0 + 1);
    assert.equal(R.fas(w, T0 + R.SANDNING_MS - 1000).fas, 'vila');
    assert.equal(R.lage(w).sess.svit, 6, 'inom tre timmar gäller sviten');
    R.fas(w, T0 + R.SANDNING_MS + 1000);
    assert.deepEqual([R.lage(w).sess.kung.length, R.lage(w).sess.ko.length, R.lage(w).sess.svit, R.lage(w).stopp], [0, 0, 0, false]);
  } finally { dom.window.close(); }
});

// ---------------------------------------------------------------- render
test('renderaren: en duk i en transparent låda ovanför de andra widgetarna; en dold widget ritas aldrig', () => {
  const dom = sida();
  try {
    const win = dom.window, w = ny({ id: 'r"1', layer: 1 }), dold = ny({ id: 'dold', hidden: true, layer: 40 });
    const krona = { id: 'krona', type: 'templateTopGift', layer: 7 };
    win.state.widgets.push(krona, w, dold);
    const html = win.wh(w);
    assert.match(html, /class="widget vyra-ringkung/);
    assert.match(html, /<canvas class="rk-duk" data-rk="r&quot;1"/, 'id:t ska vara escapat');
    assert.match(html, /z-index:8/, 'spelet ska ligga direkt ovanför kronan; en dold widget räknas inte');
    assert.equal(w.layer, 1, 'det sparade lagret får inte ändras');
    const d = win.wh(dold);
    assert.doesNotMatch(d, /<canvas/, 'en dold widget fick en duk');
    assert.match(d, /display:none/);
    assert.equal(win.wh({ type: 'annat' }), '', 'andra typer går vidare i kedjan');
  } finally { dom.window.close(); }
});

test('en dold widget tar inte emot chatten; i OBS skrivs noden aldrig om och render() anropas aldrig', () => {
  const dom = sida();
  try {
    const win = dom.window, dold = ny({ id: 'dold2', hidden: true }), w = ny({ id: 'obs' });
    win.state.widgets.push(dold, w);
    win.document.body.insertAdjacentHTML('beforeend', win.wh(w));
    const nod = win.document.querySelector('.widget[data-id="obs"]');
    win.__renders = 0;
    const nu = Date.now();
    for (let i = 0; i < 4; i++) win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: chatt(i, '!med', nu + i) }));
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: like(1, 3, nu + 50) }));
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: { type: 'gift', userId: 'u1', diamonds: 5, at: nu + 60 } }));
    assert.equal(win.VyraRingkung.lage(dold).sess.ko.length, 0, 'den dolda tog emot chatten');
    assert.equal(win.VyraRingkung.lage(w).sess.ko.length, 4, 'chatten nådde inte widgeten');
    assert.ok(win.VyraRingkung.lage(w).m, 'matchen startade inte');
    assert.equal(win.__renders, 0, 'hela layouten ritades om');
    assert.equal(win.document.querySelector('.widget[data-id="obs"]'), nod, 'noden byttes ut');
    // En gammal händelse (mer än 15 s) räknas inte.
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: chatt(20, '!med', nu - 60000) }));
    assert.equal(win.VyraRingkung.lage(w).sess.ko.length, 4);
  } finally { dom.window.close(); }
});

test('panelen: svenska, reglerna i klartext, gåvornas gränser i en tabell, aldrig ett krav, och knapparna för test', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const win = dom.window, w = ny({ rkGrans1: 10 });
    win.state.widgets.push(w);
    win.eval('var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})}');
    win.eval(`selected=${JSON.stringify(w.id)}`);
    const html = win.props();
    for (const id of ['rkBlockHjalp', 'rkBlockMatch', 'rkBlockGavor', 'rkBlockTesta', 'rkRubrik', 'rkLage', 'rkLangd', 'rkAuto', 'rkLikes', 'rkGavor', 'rkGrans1', 'rkGrans2', 'rkGrans3', 'rkGrans4', 'rkTesta', 'rkStarta', 'rkNy'])
      assert.match(html, new RegExp('id="' + id + '"'), id + ' saknas');
    assert.match(html, /!med tjej<\/b> eller <b>!med kille/);
    assert.match(html, /Kämparna tappar på skärmen för att slå/);
    assert.match(html, /Kämparna skriver i chatten för att hålla garde/);
    assert.match(html, /Publiken skriver 1 eller 2/);
    assert.match(html, /!ring stopp/); assert.match(html, /!ut @namn/);
    assert.match(html, /aldrig ett krav/);
    assert.match(html, /<td>10–98 mynt<\/td><td>Dubbel skada i 5 s<\/td>/, 'tabellen följer streamerns gränser');
    assert.match(html, /Bara under sändningen|bara under sändningen/);
    assert.match(html, /Ingen kung än\. 0 i kön\./);
  } finally { dom.window.close(); }
});

// ---------------------------------------------------------------- testet och förhandsbilden
function korManus(R, w, t0, langd) {
  const manus = R.testManus(M.fro('ringkung-test#' + t0));
  for (const { ms, e } of manus) R.hantera(w, Object.assign({ at: t0 + ms }, e), t0 + ms);
  return manus;
}

test('▶ Testa: sex testtittare, tjejer och killar, minst tre matcher, sida, gåvor, och den riktiga kön tillbaka efteråt', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const R = dom.window.VyraRingkung;
    for (const t0 of [T0, T0 + 123457, 1800000000000]) {
      const w = ny();
      dom.window.state.widgets.push(w);
      const manus = korManus(R, w, t0);
      assert.equal(manus.filter(x => x.e.type === 'gift').length, 5);
      R.fas(w, t0 + R.TEST_MS + 16000);
      const s = R.lage(w);
      assert.ok(s.sess.matcher >= 3, `bara ${s.sess.matcher} matcher på testet`);
      assert.equal(s.sess.kung.length, 1);
      const figurer = new Set(s.sess.ko.concat(s.sess.kung).map(p => p.figur));
      assert.deepEqual([...figurer].sort(), ['kille', 'tjej']);
    }
    // testa() rör inte den riktiga kön; avslutaTest() lägger tillbaka den.
    const w = ny({ id: 'riktig' });
    dom.window.state.widgets.push(w);
    R.hantera(w, chatt(1, '!med', Date.now()), Date.now());
    R.testa(w);
    assert.ok(R.lage(w).test);
    assert.equal(R.lage(w).sess.ko.length, 0, 'testet började inte från tom kö');
    dom.window.dispatchEvent(new dom.window.CustomEvent('vyra-live-event', { detail: chatt(2, '!med', Date.now()) }));
    assert.equal(R.lage(w).sess.ko.length, 0, 'en riktig händelse kom in i testet');
    R.avslutaTest(w);
    assert.ok(!R.lage(w).test);
    assert.equal(JSON.stringify(R.lage(w).sess.ko.map(p => p.u)), '["id:u1"]', 'den riktiga kön kom inte tillbaka');
    // Ny sändning tömmer.
    R.nySandning(w);
    assert.equal(R.lage(w).sess.ko.length, 0);
  } finally { dom.window.close(); }
});

test('förhandsbilden: samma match varje gång, mitt i, med kung, kraftmätare, publik och skada på båda', () => {
  const a = sida(), b = sida();
  try {
    const d = a.window.VyraRingkung.demo(), e = b.window.VyraRingkung.demo();
    assert.equal(matchSignatur(d), matchSignatur(e));
    assert.equal(d.k.slut, 0, 'förhandsbilden visar en avgjord match');
    assert.ok(d.k.kampar.every(p => p.liv > 0 && p.liv < p.max));
    assert.ok(d.m.match.lag[0][0].kung);
    assert.ok(d.k.sida.size >= 5);
    assert.ok(d.k.logg.some(x => d.steg - x.s < M.HZ), 'ingenting händer i förhandsbilden');
  } finally { a.window.close(); b.window.close(); }
});

// ---------------------------------------------------------------- ritningen, mätt
// En 2D-kontext som ritar ingenting men mäter allt (samma som fiska.test.js): varje punkt i världens koordinater
// och varje textruta, med textbredden räknad som 0,58 × storleken per tecken.
function matKontext() {
  const ut = { punkter: [], texter: [] };
  let T = [1, 0, 0, 1, 0, 0], font = '10px sans-serif', px = 10, align = 'start', base = 'alphabetic';
  const stack = [];
  const p = (x, y) => [T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]];
  const sk = () => Math.hypot(T[0], T[1]);
  const pkt = (x, y, r = 0) => { const [a, b] = p(x, y), s = sk() * r; ut.punkter.push([a - s, b - s, a + s, b + s]); };
  const gr = () => ({ addColorStop() {} });
  const text = (t, x, y) => {
    const w = Array.from(String(t)).length * px * 0.58;
    const x0 = align === 'center' ? x - w / 2 : align === 'right' || align === 'end' ? x - w : x;
    const y0 = base === 'middle' ? y - px * 0.5 : base === 'top' ? y : y - px * 0.8, y1 = y0 + px * (base === 'middle' ? 1 : 1.05);
    const [a, b] = p(x0, y0), [c, d] = p(x0 + w, y1);
    return { t: String(t), box: [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)], px: px * sk(), alfa: g.globalAlpha };
  };
  const g = {
    globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '', shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
    get font() { return font; }, set font(v) { font = v; const m = /(\d+(?:\.\d+)?)px/.exec(v); px = m ? +m[1] : 10; },
    get textAlign() { return align; }, set textAlign(v) { align = v; },
    get textBaseline() { return base; }, set textBaseline(v) { base = v; },
    save() { stack.push([T.slice(), font, px, align, base, g.globalAlpha]); }, restore() { const s = stack.pop(); if (s) [T, font, px, align, base, g.globalAlpha] = s; },
    setTransform(a, b, c, d, e, f) { T = [a, b, c, d, e, f]; },
    translate(x, y) { T[4] += T[0] * x + T[2] * y; T[5] += T[1] * x + T[3] * y; },
    scale(a, b) { T[0] *= a; T[1] *= a; T[2] *= b; T[3] *= b; },
    rotate(v) { const c = Math.cos(v), s = Math.sin(v), [a, b, cc, d] = T; T[0] = a * c + cc * s; T[1] = b * c + d * s; T[2] = -a * s + cc * c; T[3] = -b * s + d * c; },
    clearRect() {}, beginPath() {}, closePath() {}, fill() {}, stroke() {}, clip() {}, setLineDash() {},
    moveTo: (x, y) => pkt(x, y), lineTo: (x, y) => pkt(x, y),
    quadraticCurveTo: (a, b, x, y) => pkt(x, y), bezierCurveTo: (a, b, c, d, x, y) => pkt(x, y), arcTo: (a, b, x, y) => pkt(a, b),
    arc: (x, y, r) => pkt(x, y, r), ellipse: (x, y, rx, ry) => { const [a, b] = p(x, y), s = sk(); ut.punkter.push([a - rx * s, b - ry * s, a + rx * s, b + ry * s]); },
    rect: (x, y, w, h) => { pkt(x, y); pkt(x + w, y + h); }, fillRect: (x, y, w, h) => { pkt(x, y); pkt(x + w, y + h); }, strokeRect: (x, y, w, h) => { pkt(x, y); pkt(x + w, y + h); },
    drawImage(img, ...a) { const [x, y, w, h] = a.length >= 8 ? a.slice(4) : a.length === 4 ? a : [a[0], a[1], img.width, img.height]; pkt(x, y); pkt(x + w, y + h); },
    measureText: t => ({ width: Array.from(String(t)).length * px * 0.58 }),
    fillText(t, x, y) { ut.texter.push(text(t, x, y)); },
    strokeText() {},
    createLinearGradient: gr, createRadialGradient: gr,
  };
  return { g, ut };
}
function rita(R, sc) {
  const { g, ut } = matKontext();
  R.ritaScen(g, R.B, R.H, sc);
  return ut;
}
const LANGA = ['Wilhelmina Wåhlström_W', 'MMMMMMMMMMMMMMMMMMMMMMMM', 'Åsa-Märta Östergren', 'Bo', 'WWWWWWWWWW', 'Mohammed Al-Rashidi'];
// Varje bildruta i ett test med långa namn, i ett läge: scenen som studion och OBS ritar.
function testScener(win, lage, steg = 250, extra = {}) {
  const R = win.VyraRingkung, w = ny(Object.assign({ rkLage: lage }, extra));
  win.state.widgets.push(w);
  const manus = R.testManus(M.fro('ringkung-test#' + T0)).map(x => {
    const n = Number(String(x.e.userId).replace(/\D/g, ''));
    return /^test-/.test(x.e.userId) ? Object.assign({}, x, { e: Object.assign({}, x.e, { nickname: LANGA[n % LANGA.length] }) }) : x;
  });
  const ut = [];
  let i = 0;
  for (let ms = 0; ms <= R.TEST_MS + 16000; ms += steg) {
    while (i < manus.length && manus[i].ms <= ms) { R.hantera(w, Object.assign({ at: T0 + manus[i].ms }, manus[i].e), T0 + manus[i].ms); i++; }
    const s = R.lage(w), nu = T0 + ms;
    ut.push(Object.assign({ inst: R.inst(w), sess: s.sess, m: s.m, stopp: s.stopp, klocka: nu, ms }, R.fas(w, nu)));
  }
  return ut;
}

test('inget ritas utanför kortet och ingen text är mindre än 15 px — i alla tre lägena, varje fas, och förhandsbilden', () => {
  const dom = sida();
  try {
    const win = dom.window, R = win.VyraRingkung;
    let texter = 0, minsta = 99;
    const faser = new Set();
    const scener = [Object.assign({ inst: R.inst(ny()), sess: R.demo().sess }, R.demo())];
    for (const lage of ['en', 'tva', 'blandat']) scener.push(...testScener(win, lage));
    for (const sc of scener) {
      faser.add(sc.fas);
      const ut = rita(R, sc);
      for (const [x0, y0, x1, y1] of ut.punkter) assert.ok(x0 >= -0.01 && y0 >= -0.01 && x1 <= R.B + 0.01 && y1 <= R.H + 0.01, `ritat utanför kortet i ${sc.fas} vid ${sc.ms} ms: ${[x0, y0, x1, y1].map(v => v.toFixed(1))}`);
      for (const x of ut.texter) {
        assert.ok(x.box[0] >= 7.99 && x.box[2] <= R.B - 7.99 && x.box[1] >= 0 && x.box[3] <= R.H, `texten "${x.t}" går ut till kanten i ${sc.fas} vid ${sc.ms} ms: ${x.box.map(v => v.toFixed(1))}`);
        minsta = Math.min(minsta, x.px);
        texter++;
      }
    }
    assert.ok(texter > 3000, 'nästan ingen text ritades — provet mäter för lite');
    assert.ok(minsta >= 15, `minsta text är ${minsta} px`);
    assert.deepEqual([...faser].sort(), ['avgjort', 'intro', 'match', 'rondpaus', 'vila', 'vinnare']);
  } finally { dom.window.close(); }
});

test('texterna står aldrig på varandra under matchen: livkorten, klockan, siffrorna, etiketterna, publiken och kön', () => {
  const dom = sida();
  try {
    const win = dom.window, R = win.VyraRingkung;
    let provade = 0;
    for (const lage of ['en', 'tva', 'blandat']) for (const sc of testScener(win, lage, 125)) {
      if (sc.fas !== 'match' && sc.fas !== 'avgjort') continue;   // matchkortet och vinnarkortet täcker med flit det under
      const tx = rita(R, sc).texter.filter(x => x.alfa > 0.05);
      for (let a = 0; a < tx.length; a++) for (let b = a + 1; b < tx.length; b++) {
        const p = tx[a].box, q = tx[b].box;
        const over = Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 1 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 1;
        assert.ok(!over, `"${tx[a].t}" och "${tx[b].t}" krockar i läget ${lage} vid ${sc.ms} ms`);
      }
      provade++;
    }
    assert.ok(provade > 1000, 'för få bildrutor under matcherna');
  } finally { dom.window.close(); }
});

test('reglerna syns i varje fas: Så spelar du i vila, reglerna på matchkortet, regelraden under matchen, !med på vinnarkortet', () => {
  const dom = sida();
  try {
    const win = dom.window, R = win.VyraRingkung;
    const alla = t => t.map(x => x.t).join(' | ');
    const per = {};
    for (const sc of testScener(win, 'en', 500)) (per[sc.fas] = per[sc.fas] || []).push(alla(rita(R, sc).texter));
    const tom = alla(rita(R, { inst: R.inst(ny()), sess: M.nySession(), fas: 'vila', klocka: 0 }).texter);
    assert.match(tom, /SÅ SPELAR DU/); assert.match(tom, /!med tjej eller !med kille/); assert.match(tom, /Tappa på skärmen = slå/);
    assert.match(tom, /chatten = garde/); assert.match(tom, /skriv 1 eller 2/); assert.match(tom, /behövs aldrig/);
    assert.match(tom, /Matchen börjar när 2 till står i kön/);
    assert.ok(per.intro.every(t => /tappa = slå · chatta = garde/.test(t) && /skriv 1 eller 2/.test(t) && /Matchen börjar om \d s/.test(t)), 'matchkortet saknar reglerna');
    assert.ok(per.match.every(t => / s \|/.test(t) || / s$/.test(t)), 'klockan saknas under matchen');
    const rader = new Set(per.match.flatMap(t => R.regler(R.inst(ny())).filter(r => t.includes(r))));
    assert.ok(rader.size >= 6, `bara ${rader.size} olika regler syntes under matchen`);
    assert.ok(per.vinnare.some(t => /står i kön igen — revansch/.test(t)), 'revanschen syns inte på vinnarkortet');
    assert.ok(per.vinnare.every(t => /!med tjej \/ !med kille/.test(t)), 'vinnarkortet säger inte hur man ställer sig i kön');
    assert.ok(per.rondpaus.every(t => /ROND \d TILL/.test(t) && /\d – \d/.test(t) && /Rond \d börjar om \d s/.test(t)), 'rondpausen visar inte ställningen');
    assert.ok(per.match.some(t => /ROND 2 AV 3 · /.test(t)), 'ronden syns inte under matchen');
    // Med revanschen av: förloraren får veta hur den ställer sig igen.
    const utan = [];
    for (const sc of testScener(win, 'en', 500, { rkRevansch: false, rkRonder: 1 })) if (sc.fas === 'vinnare') utan.push(alla(rita(R, sc).texter));
    assert.ok(utan.some(t => /kan ställa sig i kön igen med !med/.test(t)));
    assert.ok(per.match.every(t => /!med tjej \/ !med kille/.test(t)), 'kön säger inte hur man ställer sig i den');
  } finally { dom.window.close(); }
});

test('widgeten använder varken Math.random eller ljud', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'ringkung.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(kod, /Math\.random/);
  assert.doesNotMatch(kod, /new Audio|AudioContext|\.play\(|<audio/);
});

// ================================================================ längre spel (David 2026-12-11)
// "Spelet ska ta lite tid så folk stannar": bäst av tre ronder, revansch, kungen mot publiken och kvällens topplista.
test('modellen: bäst av tre — först till två rondvinster, och en rond är en hel match', () => {
  const st = (v, n = 3) => M.stallning(v.map(x => ({ vinnare: x })), n);
  assert.deepEqual([st([]).klar, st([0]).klar, st([0, 1]).klar], [false, false, false]);
  assert.deepEqual([st([0, 0]).vinnare, st([1, 0, 1]).vinnare, st([0, 1, 0]).vinnare], [0, 1, 0]);
  assert.deepEqual(st([1, 0]).vunna, [1, 1]);
  assert.deepEqual([st([1], 1).klar, st([1], 1).vinnare, st([0], 7).kravs], [true, 1, 1], 'en rond, och ett okänt antal är en rond');
});

test('modellen: revansch — en aktiv förlorare står sist i kön igen, en passiv faller bort, ingen står två gånger', () => {
  const s = M.nySession();
  for (const u of ['a', 'b', 'c']) M.anmal(s, { u, namn: u.toUpperCase() });
  const m = M.nastaMatch(s, 'en');
  const r = { klar: true, vinnare: 0, satt: 'ko', liv: { a: 50, b: 0 }, aktiva: ['a', 'b'] };
  const h = M.avslutaMatch(s, m, r, { revansch: true });
  assert.deepEqual(s.ko.map(p => p.u), ['c', 'b'], 'B ställs sist, efter C');
  assert.deepEqual(h.find(x => x.typ === 'revansch'), { typ: 'revansch', u: ['b'], namn: ['B'] });
  assert.equal(s.ko[1].figur, M.figurFor({ u: 'b' }), 'figuren följer med');
  // Nästa match: kungen A mot C. C var passiv (inga taps): faller bort; A förlorar och ställs i kön.
  const m2 = M.nastaMatch(s, 'en');
  M.avslutaMatch(s, m2, { klar: true, vinnare: 1, satt: 'tid', liv: { a: 10, c: 60 }, aktiva: ['a'] }, { revansch: true });
  assert.deepEqual(s.ko.map(p => p.u), ['b', 'a'], 'den fallna kungen står i kön, den passiva vinnaren är kung');
  assert.equal(s.kung[0].u, 'c');
  // Utan revansch: ingen ställs tillbaka.
  const t = M.nySession(); M.anmal(t, { u: 'x' }); M.anmal(t, { u: 'y' });
  M.avslutaMatch(t, M.nastaMatch(t, 'en'), { klar: true, vinnare: 0, satt: 'ko', liv: {}, aktiva: ['x', 'y'] });
  assert.equal(t.ko.length, 0);
  // Resultatet säger vilka som var aktiva: taps, chatt och gåvor räknas, att välja sida gör det inte.
  const k = M.skapaMatch({ fro: 1, langd: M.STD_LANGD, lag: lag1v1(), handelser: [taps('a', 2, 1), { s: 30, t: 'v', u: 'b', val: 1 }] });
  M.stega(k, k.langd);
  assert.deepEqual([...M.resultat(k).aktiva], ['a']);
});

test('modellen: kungen mot publiken — bara med en kung och för kort kö; alla tittares taps slår och chatten är garde', () => {
  const s = M.nySession();
  assert.equal(M.publikMatch(s, 'en'), null, 'ingen kung: ingen publikmatch');
  s.kung = [{ u: 'k', namn: 'Kung' }]; s.svit = 3; s.liv = { k: 70 };
  const m = M.publikMatch(s, 'en');
  assert.ok(m.publik);
  assert.deepEqual([m.lag[0][0].u, m.lag[0][0].liv, m.lag[0][0].maxLiv, m.lag[1][0].u, m.lag[1][0].namn, m.lag[1][0].maxLiv], ['k', 70, 110, M.PUBLIK, 'Publiken', 100]);
  assert.deepEqual(m.fran, [], 'ingen i kön går upp');
  M.anmal(s, { u: 'q' });
  assert.equal(M.publikMatch(s, 'en'), null, 'en i kön räcker till en vanlig match');
  assert.ok(!M.anmal(s, { u: M.PUBLIK }), 'Publiken kan inte ställa sig i kön');
  // Tre tittare tappar, en chattar: deras taps blir Publikens slag och chatten Publikens garde.
  const k = M.skapaMatch({ fro: 1, langd: M.STD_LANGD, lag: m.lag, handelser: [taps('p1', 3, 1), taps('p2', 3, 1), { s: 90, t: 'c', u: 'p3' }] });
  M.stega(k, 3 * HZ);
  const publik = k.kampar.find(p => p.publik);
  assert.ok(logg(k, 'slag').some(x => x.fran === M.PUBLIK && x.till === 'k'), 'publikens taps slog inte kungen');
  assert.ok(logg(k, 'garde').some(x => x.fran === M.PUBLIK), 'chatten gav inget garde');
  assert.ok(publik.kraft < 10, 'taps över taket laddar Publikens kraft bara en femtiondel så fort');
});

test('modellen: publiken vinner — tronen blir ledig och kungen står i kön; kungen vinner — ett försvar', () => {
  const s = M.nySession();
  s.kung = [{ u: 'k', namn: 'Kung' }]; s.svit = 4; s.liv = { k: 40 };
  const m = M.publikMatch(s, 'en');
  const h = M.avslutaMatch(s, m, { klar: true, vinnare: 1, satt: 'ko', liv: { k: 0, [M.PUBLIK]: 30 }, aktiva: ['k'] }, { revansch: true });
  assert.deepEqual([s.kung.length, s.svit], [0, 0]);
  assert.ok(h.some(x => x.typ === 'foll' && x.publik && x.svit === 4) && h.some(x => x.typ === 'publik'));
  assert.deepEqual(s.ko.map(p => p.u), ['k'], 'den fallna kungen får revansch');
  assert.deepEqual(s.rekord, { svit: 4, namn: ['Kung'] });
  assert.deepEqual(M.topplista(s), [], 'Publiken hamnar aldrig på topplistan');
  const t = M.nySession();
  t.kung = [{ u: 'k', namn: 'Kung' }]; t.svit = 2;
  const g = M.avslutaMatch(t, M.publikMatch(t, 'en'), { klar: true, vinnare: 0, satt: 'ko', liv: { k: 50 }, aktiva: ['k'] }, { revansch: true });
  assert.deepEqual([t.kung[0].u, t.svit, t.liv.k, t.ko.length], ['k', 3, 70, 0]);
  assert.ok(g.some(x => x.typ === 'forsvar'));
});

test('modellen: publikens styrka — ju mer kungen tappar, desto fler tittare krävs; en passiv kung faller för en', () => {
  const s = M.nySession();
  s.kung = [{ u: 'k', namn: 'Kung' }]; s.svit = 2;
  // Varje sekund: kungen tappar kungPerS gånger, och var och en i publiken tappar 3 gånger.
  const kor = (kungPerS, publik) => {
    const h = [];
    for (let sek = 0; sek < 30; sek++) {
      if (kungPerS) h.push(taps('k', kungPerS, sek + 0.5));
      for (let p = 0; p < publik; p++) h.push({ s: Math.floor((sek + 0.5) * HZ) + p % 30, t: 't', u: 'p' + p, n: 3 });
    }
    return M.korHelt({ fro: 3, langd: M.STD_LANGD, lag: M.publikMatch(s, 'en').lag, handelser: h }).vinnare;
  };
  assert.deepEqual([kor(4, 10), kor(4, 20)], [0, 1], 'fyra taps i sekunden: tio tittare räcker inte, tjugo gör det');
  assert.deepEqual([kor(6, 30), kor(6, 50)], [0, 1], 'sex i sekunden: femtio tittare krävs');
  assert.deepEqual([kor(8, 50), kor(8, 100)], [0, 1], 'åtta i sekunden: hundra tittare krävs');
  assert.equal(kor(0, 1), 1, 'en kung som inte tappar faller för en enda tittare');
  assert.equal(kor(0, 0), 0, 'ingen tappar alls: lika, kungen vinner');
});

test('modellen: kvällens topplista — vinster, sedan längsta svit, och "!ut" tar en själv ur kön', () => {
  const s = M.nySession();
  for (const u of ['a', 'b', 'c', 'd']) M.anmal(s, { u, namn: u.toUpperCase() });
  // Varje match: den som ska vinna vinner; förloraren ställer sig sist i kön igen.
  const vinn = vem => {
    const m = M.nastaMatch(s, 'en'), v = m.lag[0][0].u === vem ? 0 : 1;
    M.avslutaMatch(s, m, { klar: true, vinnare: v, satt: 'ko', liv: { [vem]: 50 }, aktiva: [m.lag[1 - v][0].u] }, { revansch: true });
  };
  vinn('a'); vinn('a'); vinn('a'); vinn('b'); vinn('b'); vinn('d');
  assert.deepEqual(M.topplista(s).map(x => [x.namn, x.v, x.basta]), [['A', 3, 3], ['B', 2, 2], ['D', 1, 1]]);
  vinn('a');
  assert.deepEqual(M.topplista(s, 1).map(x => [x.namn, x.v, x.basta]), [['A', 4, 3]], 'fyra vinster, längsta svit fortfarande tre');
  assert.deepEqual(M.tolka({ type: 'chat', comment: '!ut' }), { lamna: true });
  assert.deepEqual(M.tolka({ type: 'chat', comment: ' !UT ', isModerator: true }), { lamna: true });
});

test('widgeten: bäst av tre — rond, avgjort, rondpaus med ställningen, nästa rond, och vinnaren först efter två rondvinster', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny({ rkLangd: 15 });
    dom.window.state.widgets.push(w);
    R.hantera(w, chatt(1, '!med tjej', T0), T0);
    R.hantera(w, chatt(2, '!med kille', T0 + 10), T0 + 10);
    let t1 = R.lage(w).m.t1;
    assert.equal(R.hantera(w, chatt(5, '1', t1 - 1000), t1 - 1000), 'sida');
    // Rond 1: tittare 1 tappar och slår ut tittare 2.
    const tappa = (vem, fran) => { let ms = fran; for (; ms < fran + 40000; ms += 250) { R.hantera(w, like(vem, 1, ms), ms); const f = R.fas(w, ms); if (f.k && f.k.slut) break; } return ms; };
    let ko = tappa(1, t1 + 300);
    let f = R.fas(w, ko + 100);
    assert.deepEqual([f.fas, f.k.vinnare, f.rond, [...f.vunna]], ['avgjort', 0, 0, [1, 0]]);
    const slut1 = t1 + R.lage(w).m && R.fas(w, ko + 100).k.slut * M.STEG_MS;
    f = R.fas(w, t1 + slut1 + R.AVGJORT_MS + 100);
    assert.deepEqual([f.fas, f.rond, [...f.vunna], f.forra.vinnare], ['rondpaus', 1, [1, 0], 0]);
    assert.ok(f.kvar > R.RONDPAUS_MS - 200 && f.kvar <= R.RONDPAUS_MS);
    // Rond 2 börjar efter pausen, med alla på matchens liv och publikens val kvar.
    const t2 = t1 + slut1 + R.AVGJORT_MS + R.RONDPAUS_MS;
    f = R.fas(w, t2 + 500);
    assert.deepEqual([f.fas, f.rond, R.lage(w).m.t1], ['match', 1, t2]);
    assert.ok(f.k.kampar.every(p => p.liv === p.max), 'en ny rond börjar på matchens liv');
    assert.equal(f.k.sida.get('id:u5'), 0, 'publikens val följer med till nästa rond');
    assert.equal(R.lage(w).sess.matcher, 0, 'matchen är inte slut efter en rond');
    // Rond 2: tittare 2 vinner — 1–1, rond 3 kommer.
    ko = tappa(2, t2 + 300);
    f = R.fas(w, ko + R.AVGJORT_MS + 200);
    assert.deepEqual([f.fas, f.rond, [...f.vunna]], ['rondpaus', 2, [1, 1]]);
    const t3 = t2 + f.k.slut * M.STEG_MS + R.AVGJORT_MS + R.RONDPAUS_MS;
    ko = tappa(1, t3 + 300);
    f = R.fas(w, ko + R.AVGJORT_MS + 200);
    assert.deepEqual([f.fas, [...f.vunna], f.utfall.r.vinnare], ['vinnare', [2, 1], 0]);
    assert.deepEqual([...f.utfall.r.ronder], [0, 1, 0]);
    const efter = ko + R.AVGJORT_MS + R.VINNARE_MS + 500;
    R.fas(w, efter);
    const s = R.lage(w).sess;
    assert.deepEqual([s.matcher, s.kung[0].u, s.svit], [1, 'id:u1', 1]);
    assert.deepEqual([...s.ko.map(p => p.u)], ['id:u2'], 'förloraren var aktiv: revansch');
  } finally { dom.window.close(); }
});

test('widgeten: ronderna överlever en omladdning, och en match sparad före ronderna spelas som en rond', () => {
  const a = sida();
  let lagring, t2, fore;
  try {
    const R = a.window.VyraRingkung, w = ny({ id: 'ronder', rkLangd: 15 });
    a.window.state.widgets.push(w);
    R.hantera(w, chatt(1, '!med', T0), T0);
    R.hantera(w, chatt(2, '!med', T0 + 10), T0 + 10);
    const t1 = R.lage(w).m.t1;
    for (let ms = t1 + 200; ms < t1 + 15000; ms += 250) R.hantera(w, like(1, 1, ms), ms);
    const k = R.fas(w, t1 + 15100).k;
    t2 = t1 + k.slut * M.STEG_MS + R.AVGJORT_MS + R.RONDPAUS_MS;
    R.fas(w, t2 + 100);
    assert.equal(R.lage(w).m.ronder.length, 1);
    fore = matchSignatur(R.fas(w, t2 + 3000));
  } finally { lagring = { 'vyra-ringkung-ronder': a.window.localStorage.getItem('vyra-ringkung-ronder') }; a.window.close(); }
  const b = sida(undefined, lagring);
  try {
    const R = b.window.VyraRingkung, w = ny({ id: 'ronder', rkLangd: 15 });
    b.window.state.widgets.push(w);
    const m = R.lage(w).m;
    assert.deepEqual([m.antal, m.ronder.length, m.ronder[0].vinnare, m.t1], [3, 1, 0, t2]);
    assert.equal(matchSignatur(R.fas(w, t2 + 3000)), fore);
  } finally { b.window.close(); }
  const gammal = JSON.stringify({ sess: { ko: [], kung: [] }, m: { t0: T0, t1: T0 + 6000, langd: 900, fro: 1, match: { lage: 'en', lag: [[{ u: 'a', namn: 'A' }], [{ u: 'b', namn: 'B' }]] }, handelser: [] } });
  const c = sida(undefined, { 'vyra-ringkung-gammal': gammal });
  try {
    const R = c.window.VyraRingkung, w = ny({ id: 'gammal' });
    c.window.state.widgets.push(w);
    assert.deepEqual([R.lage(w).m.antal, R.lage(w).m.ronder.length], [1, 0]);
    assert.equal(R.fas(w, T0 + 6000 + 15000 + R.AVGJORT_MS + 100).fas, 'vinnare', 'en gammal match tar slut efter en rond');
  } finally { c.window.close(); }
});

// En kung ensam efter en match: tittare 1 vann mot en passiv tittare 2, och kön är tom.
function ensamKung(R, w) {
  R.hantera(w, chatt(1, '!med', T0), T0);
  R.hantera(w, chatt(2, '!med', T0 + 10), T0 + 10);
  const t1 = R.lage(w).m.t1;
  let ms = t1 + 200;
  for (; ms < t1 + 40000; ms += 250) { R.hantera(w, like(1, 1, ms), ms); const f = R.fas(w, ms); if (f.fas === 'vila') break; }
  return ms;
}

test('widgeten: kungen mot publiken börjar på en tittares tap efter väntan — aldrig av klockan, aldrig av kungen själv', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny({ rkRonder: 1 });
    dom.window.state.widgets.push(w);
    const vila = ensamKung(R, w);
    const s = R.lage(w);
    assert.deepEqual([s.sess.kung[0].u, s.sess.ko.length, s.vila > 0], ['id:u1', 0, true], 'tittare 2 var passiv: ingen revansch');
    assert.equal(R.fas(w, vila + 600000).fas, 'vila', 'på en tom sändning börjar ingenting');
    assert.equal(R.hantera(w, like(7, 3, s.vila + 2000), s.vila + 2000), null, 'för tidigt: vinnarkortet ska hinna visas');
    assert.equal(R.hantera(w, like(1, 3, s.vila + R.PUBLIK_VANTA_MS + 10), s.vila + R.PUBLIK_VANTA_MS + 10), null, 'kungen själv startar inte en match mot publiken');
    const at = s.vila + R.PUBLIK_VANTA_MS + 500;
    assert.equal(R.hantera(w, like(7, 3, at), at), 'publik-start');
    const m = R.lage(w).m;
    assert.ok(m.match.publik);
    assert.equal(m.antal, 1, 'mot publiken: en rond');
    assert.equal(R.fas(w, at + 100).fas, 'intro');
    const t1 = m.t1;
    assert.equal(R.hantera(w, like(7, 5, t1 + 500), t1 + 500), 'publik-slag');
    assert.equal(R.hantera(w, chatt(8, 'kör', t1 + 600), t1 + 600), 'publik-garde');
    assert.equal(R.hantera(w, like(1, 2, t1 + 700), t1 + 700), 'slag', 'kungen slår som vanligt');
    // Någon ställer sig i kön mitt i: nästa match är en vanlig match.
    assert.equal(R.hantera(w, chatt(9, '!med', t1 + 800), t1 + 800), 'med');
    // Många tappar för publiken: kungen faller och tronen blir ledig.
    let ms = t1 + 900, k = null;
    for (; ms < t1 + 120000; ms += 250) {
      for (let p = 10; p < 60; p++) R.hantera(w, like(p, 1, ms), ms);
      k = R.fas(w, ms).k;
      if (k && k.slut) break;
    }
    assert.ok(k && k.slut, 'matchen tog slut');
    const f = R.fas(w, t1 + k.slut * M.STEG_MS + R.AVGJORT_MS + 100);
    assert.equal(f.fas, 'vinnare');
    assert.equal(f.utfall.r.vinnare, 1, 'femtio tittare slog inte ut en passiv kung');
    R.fas(w, t1 + k.slut * M.STEG_MS + R.AVGJORT_MS + R.VINNARE_MS + 100);
    assert.equal(R.lage(w).sess.kung.length, 0, 'tronen är ledig');
    assert.ok(R.lage(w).sess.ko.some(p => p.u === 'id:u1'), 'den fallna kungen tappade: revansch');
  } finally { dom.window.close(); }
});

test('widgeten: kungen mot publiken går att stänga av; "!ut" tar en tittare ur kön men aldrig ur ringen', () => {
  const dom = sida();
  try {
    const R = dom.window.VyraRingkung, w = ny({ rkRonder: 1, rkPublik: false });
    dom.window.state.widgets.push(w);
    ensamKung(R, w);
    const at = R.lage(w).vila + R.PUBLIK_VANTA_MS + 500;
    assert.equal(R.hantera(w, like(7, 3, at), at), null);
    assert.equal(R.fas(w, at + 1000).fas, 'vila');
    R.hantera(w, chatt(3, '!med', at + 2000), at + 2000);
    R.hantera(w, chatt(4, '!med', at + 2100), at + 2100);
    assert.equal(R.hantera(w, chatt(4, '!ut', at + 2200), at + 2200), 'lamnat');
    assert.deepEqual([...R.lage(w).sess.ko.map(p => p.u)], ['id:u3'], 'tittare 4 gick ur; tittare 3 står kvar tills matchen är avgjord');
    assert.ok(R.lage(w).m.match.lag.flat().some(p => p.u === 'id:u3'), 'tittare 3 boxas mot kungen');
    assert.equal(R.hantera(w, chatt(3, '!ut', at + 2300), at + 2300), null, 'den som står i ringen går inte ur');
  } finally { dom.window.close(); }
});

test('ritningen: publiken, rondpausen, topplistan i vila och på vinnarkortet — innanför kortet och minst 15 px', () => {
  const dom = sida();
  try {
    const win = dom.window, R = win.VyraRingkung, w = ny({ rkRonder: 1 });
    win.state.widgets.push(w);
    ensamKung(R, w);
    const s = R.lage(w), alla = ut => ut.texter.map(x => x.t).join(' | ');
    s.sess.topp['id:x'] = { namn: 'Wilhelmina Wåhlström_W', v: 12, basta: 7 };
    s.sess.topp['id:y'] = { namn: 'MMMMMMMMMMMMMMMMMMMMMMMM', v: 3, basta: 3 };
    const scen = nu => Object.assign({ inst: R.inst(w), sess: s.sess, m: s.m, stopp: s.stopp, vila: s.vila, klocka: nu }, R.fas(w, nu));
    const sett = {};
    const kolla = (sc, namn) => {
      const ut = rita(R, sc);
      for (const [x0, y0, x1, y1] of ut.punkter) assert.ok(x0 >= -0.01 && y0 >= -0.01 && x1 <= R.B + 0.01 && y1 <= R.H + 0.01, 'utanför kortet i ' + namn);
      for (const x of ut.texter) { assert.ok(x.box[0] >= 7.99 && x.box[2] <= R.B - 7.99, `"${x.t}" går ut till kanten i ${namn}`); assert.ok(x.px >= 15); }
      sett[namn] = alla(ut);
    };
    const varv = s.vila + 16000 - s.vila % 16000; // ett helt varv efter vilans början: regler 0–10 s, topplista 10–16 s
    kolla(scen(varv + 2000), 'vila-regler');
    kolla(scen(varv + 12000), 'vila-topp');
    assert.match(sett['vila-regler'], /SÅ SPELAR DU/);
    assert.match(sett['vila-regler'], /Kungen möter publiken om \d s|Tappa så möter kungen publiken!/);
    assert.match(sett['vila-topp'], /KVÄLLENS TOPPLISTA/);
    assert.match(sett['vila-topp'], /1\. Wilhelmina W[^|]* · 12 vinster · 7 i rad/);
    const at = s.vila + R.PUBLIK_VANTA_MS + 500;
    R.hantera(w, like(7, 3, at), at);
    kolla(scen(at + 1000), 'intro');
    assert.match(sett.intro, /MOT  PUBLIKEN/);
    const t1 = s.m.t1;
    let ms = t1 + 200, k = null;
    const tappa = till => { for (; ms < till; ms += 250) { for (let p = 10; p < 60; p++) R.hantera(w, like(p, 1, ms), ms); k = R.fas(w, ms).k; if (k && k.slut) return; } };
    R.hantera(w, like(1, 2, t1 + 100), t1 + 100); // kungen tappar lite: hen var med och får revansch
    tappa(t1 + 3000);
    kolla(scen(t1 + 3000), 'match');
    assert.match(sett.match, /KUNGEN MOT PUBLIKEN/);
    assert.match(sett.match, /Alla som tappar slår för Publiken/);
    tappa(t1 + 120000);
    assert.ok(k && k.slut, 'matchen tog slut');
    const slut = t1 + k.slut * M.STEG_MS;
    kolla(scen(slut + R.AVGJORT_MS + 1500), 'vinnare');
    assert.match(sett.vinnare, /PUBLIKEN VANN/);
    assert.match(sett.vinnare, /Tronen är ledig/);
    assert.match(sett.vinnare, /står i kön igen — revansch/);
    assert.match(sett.vinnare, /Kvällens topp: Wilhelmina Wå… 12/);
    assert.doesNotMatch(sett.vinnare, /Kvällens topp:[^|]*…\s*(\||$)/, 'raden slutar aldrig mitt i ett namn');
  } finally { dom.window.close(); }
});

test('panelen: ronderna, revanschen och publiken går att välja, och reglerna står i klartext', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const win = dom.window, w = ny();
    win.state.widgets.push(w);
    win.eval('var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})}');
    win.eval(`selected=${JSON.stringify(w.id)}`);
    const html = win.props();
    for (const id of ['rkRonder', 'rkRevansch', 'rkPublik']) assert.match(html, new RegExp('id="' + id + '"'), id + ' saknas');
    assert.match(html, /<option value="3" selected>Bäst av tre<\/option>/);
    assert.match(html, /bäst av tre ronder<\/b>: först till två rondvinster/);
    assert.match(html, /Revansch:<\/b> den som förlorar/);
    assert.match(html, /skriver <b>!ut<\/b>/);
    assert.match(html, /Kungen mot publiken:<\/b>/);
    assert.match(html, /Kvällens topplista<\/b>/);
    const av = ny({ rkRonder: 1, rkRevansch: false, rkPublik: false });
    win.state.widgets.push(av);
    win.eval(`selected=${JSON.stringify(av.id)}`);
    const h2 = win.props();
    assert.match(h2, /<option value="1" selected>En rond<\/option>/);
    assert.doesNotMatch(h2, /Revansch:<\/b>|Kungen mot publiken:<\/b>|bäst av tre ronder<\/b>/);
    const F2 = F.create('catalog:vyrapaket:ringkung');
    assert.deepEqual([F2.rkRonder, F2.rkRevansch, F2.rkPublik], [3, true, true]);
  } finally { dom.window.close(); }
});
