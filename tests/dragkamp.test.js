'use strict';
// DRAGKAMP (dragkamp.js + dragkamp-modell.js, David 2026-12-08). Proven vaktar kontraktet:
//   * samma händelser ger samma runda — oavsett ankomstordning, hur stegen delas upp, en omladdning och en händelse
//     som kommer sent och spolar tillbaka; två OBS-källor som får samma ström visar samma vinnare,
//   * väntetiden: den som spammar drar inte mer än den som skriver en rad i sekunden,
//   * gåvor är aldrig ett krav: 1 eller 2 räcker, och en gåva gör ingenting för den som inte valt lag,
//   * rättvisan: ett större lag som är lika aktivt vinner fortfarande (också över kanten, trots spjärnen), ett litet
//     lag som drar oftare kan vinna, och jämna lag vinner ungefär lika ofta,
//   * slutspurten räknar dubbelt, oavgjort när knuten står på mitten, och varje runda tar slut,
//   * bara streamern och moderatorer startar med !dragkamp, faserna följer tidsstämplarna,
//   * en dold widget ritas aldrig, OBS-noden skrivs aldrig om, och inga ljud eller Math.random finns.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const M = require(path.join(ROOT, 'dragkamp-modell.js'));
const F = require(path.join(ROOT, 'widget-factory.js'));

const T0 = 1765000000000;   // fast "servertid" för händelserna, så att proven inte beror på klockan
const HZ = M.HZ;
let nr = 0;
const ny = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:dragkamp'), { id: 'dk-' + (++nr) }, extra);
const chatt = (i, comment, at, extra = {}) => Object.assign({ type: 'chat', userId: 'u' + i, username: 'tittare' + i, nickname: 'Tittare ' + i, comment, at }, extra);

function sida(url = 'https://vyralive.app/studio.html?overlay=1', lagring) {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url, runScripts: 'dangerously' });
  const w = dom.window;
  if (lagring) for (const [k, v] of Object.entries(lagring)) w.localStorage.setItem(k, v);
  w.eval('var wh=function(){return ""};var render=function(){window.__renders=(window.__renders||0)+1};var props=function(){return ""};var bind=function(){};var selected=null;var view="editor";');
  w.state = { widgets: [] };
  w.eval(fs.readFileSync(path.join(ROOT, 'overlay-sanitize.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'dragkamp-modell.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'dragkamp.js'), 'utf8'));
  return dom;
}

// En simulerad chatt: n1 och n2 i lagen, varje medlem skriver med sannolikheten p per sekund. Med `vagor` drar lagen i
// vågor som en riktig chatt (aktiviteten går upp och ner med egen takt per lag).
function chattRunda(fro, n1, n2, p1, p2, { vagor = false, langd = 60, extra = [] } = {}) {
  const r = M.slump(M.fro('sim#' + fro));
  const h = [];
  for (let i = 0; i < n1; i++) h.push({ s: 0, t: 'm', u: 'a' + i, lag: 1 });
  for (let i = 0; i < n2; i++) h.push({ s: 0, t: 'm', u: 'b' + i, lag: 2 });
  const f1 = r() * 6.28, f2 = r() * 6.28, w1 = 0.1 + r() * 0.15, w2 = 0.1 + r() * 0.15;
  for (let sek = 0; sek < langd; sek++) {
    const a1 = vagor ? Math.max(0, 1 + 0.8 * Math.sin(f1 + sek * w1)) : 1, a2 = vagor ? Math.max(0, 1 + 0.8 * Math.sin(f2 + sek * w2)) : 1;
    for (let i = 0; i < n1; i++) if (r() < p1 * a1) h.push({ s: Math.floor((sek + r()) * HZ), t: 'd', u: 'a' + i });
    for (let i = 0; i < n2; i++) if (r() < p2 * a2) h.push({ s: Math.floor((sek + r()) * HZ), t: 'd', u: 'b' + i });
  }
  return { fro: 7, langd: langd * HZ, handelser: h.concat(extra) };
}
function utfall(n, gor) {
  const v = [0, 0, 0], kant = [0, 0, 0];
  for (let s = 0; s < n; s++) { const x = M.korHelt(gor(s)); v[x.vinnare]++; if (x.satt === 'kant') kant[x.vinnare]++; }
  return { v, kant, n };
}
const signatur = k => [k.steg, k.x, k.v, k.g, k.gv, k.slut, k.vinnare, k.n.join(), k.drag.join(), k.logg.length].join('|');

// ---------------------------------------------------------------- determinism
test('samma händelser ger exakt samma runda, hur stegen än delas upp (bildfrekvensen)', () => {
  const runda = chattRunda('det', 9, 7, 0.6, 0.6, { vagor: true, extra: [{ s: 900, t: 'g', u: 'b2' }, { s: 1500, t: 'l', u: 'a1' }] });
  const a = M.skapaKorning(runda), b = M.skapaKorning(runda), c = M.skapaKorning(runda);
  M.stega(a, 3000);
  for (let s = 0; s < 3000; s++) M.stega(b, s + 1);                                       // 60 bilder/s
  for (let s = 0, d = 1; s < 3000; s += d, d = (d % 7) + 1) M.stega(c, Math.min(3000, s + d)); // ojämn takt
  assert.equal(signatur(a), signatur(b));
  assert.equal(signatur(a), signatur(c));
  const x = M.korHelt(runda), y = M.korHelt(runda);
  assert.deepEqual([x.vinnare, x.satt, x.steg], [y.vinnare, y.satt, y.steg]);
});

test('ankomstordningen spelar ingen roll: händelserna sorteras på steg, tittare och slag', () => {
  const runda = chattRunda('ordning', 8, 8, 0.7, 0.7);
  const blandad = runda.handelser.slice();
  const r = M.slump(99);
  for (let i = blandad.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [blandad[i], blandad[j]] = [blandad[j], blandad[i]]; }
  const a = M.korHelt(runda).korning, b = M.korHelt(Object.assign({}, runda, { handelser: blandad })).korning;
  assert.equal(signatur(a), signatur(b));
});

test('en händelse som kommer sent spolar tillbaka körningen: resultatet blir som om den funnits från början', () => {
  const bas = chattRunda('sen', 6, 6, 0.5, 0.5);
  const sen = { s: 700, t: 'g', u: 'a3' };
  const facit = M.skapaKorning(Object.assign({}, bas, { handelser: bas.handelser.concat([sen]) }));
  M.stega(facit, 2400);
  const k = M.skapaKorning(bas);
  M.stega(k, 1500);                       // källan har redan räknat förbi steg 700
  assert.ok(M.laggTill(k, sen));
  assert.equal(k.steg, 1500, 'körningen ska stå på samma steg efter omräkningen');
  M.stega(k, 2400);
  assert.equal(signatur(k), signatur(facit));
  // En händelse efter en avslutad runda ändrar ingenting.
  const slut = M.korHelt(bas).korning;
  assert.equal(M.laggTill(slut, { s: slut.slut + 10, t: 'd', u: 'a1' }), false);
});

test('ingen Math.random, inga ljud: rundan och ritningen är bestämda', () => {
  for (const f of ['dragkamp-modell.js', 'dragkamp.js']) {
    const kod = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.random/.test(kod), f + ' använder Math.random');
    assert.ok(!/new Audio|AudioContext|\.play\(|<audio/.test(kod), f + ' spelar ljud');
  }
});

// ---------------------------------------------------------------- väntetiden
test('väntetiden: tio rader i sekunden drar lika mycket som en, och mångas drag slår en spammares', () => {
  const med = [{ s: 0, t: 'm', u: 'spam', lag: 1 }, { s: 0, t: 'm', u: 'lugn', lag: 2 }];
  const spam = [], lugn = [];
  for (let s = 0; s < 20 * HZ; s += 6) spam.push({ s, t: 'd', u: 'spam' });        // tio i sekunden
  for (let s = 0; s < 20 * HZ; s += HZ) lugn.push({ s, t: 'd', u: 'lugn' });        // en i sekunden
  const k = M.korHelt({ fro: 1, langd: 30 * HZ, handelser: med.concat(spam, lugn) }).korning;
  assert.equal(k.drag[1], 20, 'spammaren fick fler än ett drag i sekunden');
  assert.equal(k.drag[2], 20);
  assert.equal(k.vinnare, 0, 'lika många räknade drag från var sitt håll ska stå på mitten');
  // Fem lugna mot en spammare med samma lagstorlek per sida (ett lag om fem mot ett lag om en).
  const fem = [{ s: 0, t: 'm', u: 'spam', lag: 1 }];
  for (let i = 0; i < 5; i++) fem.push({ s: 0, t: 'm', u: 'l' + i, lag: 2 });
  for (let s = 0; s < 40 * HZ; s += 3) fem.push({ s, t: 'd', u: 'spam' });
  for (let i = 0; i < 5; i++) for (let s = i * 7; s < 40 * HZ; s += HZ + 6) fem.push({ s, t: 'd', u: 'l' + i });
  assert.equal(M.korHelt({ fro: 1, langd: 60 * HZ, handelser: fem }).vinnare, 2);
});

test('likes och gåvor har egna väntetider: en like i sekunden och ett ryck var tredje sekund', () => {
  const h = [{ s: 0, t: 'm', u: 'a', lag: 1 }];
  for (let s = 0; s < 6 * HZ; s += 10) h.push({ s, t: 'l', u: 'a' }, { s, t: 'g', u: 'a' });
  const k = M.korHelt({ fro: 1, langd: 30 * HZ, handelser: h }).korning;
  const likes = k.logg.filter(x => x.t === 'l').length, ryck = k.logg.filter(x => x.t === 'g').length;
  assert.equal(likes, 6);
  assert.equal(ryck, 2);
});

// ---------------------------------------------------------------- gåvor är aldrig ett krav
test('gåvor är aldrig ett krav: ett lag utan gåvor kan vinna, och gåvan gör ingenting för den som inte valt lag', () => {
  // Ett lag om fem som drar varje sekund mot ett lag om fem där en skickar gåvor hela tiden och resten är tysta.
  const h = [];
  for (let i = 0; i < 5; i++) h.push({ s: 0, t: 'm', u: 'a' + i, lag: 1 }, { s: 0, t: 'm', u: 'b' + i, lag: 2 });
  for (let s = 0; s < 60; s++) { for (let i = 0; i < 5; i++) h.push({ s: s * HZ + i * 5, t: 'd', u: 'a' + i }); h.push({ s: s * HZ, t: 'g', u: 'b0' }); }
  assert.equal(M.korHelt({ fro: 1, langd: 60 * HZ, handelser: h }).vinnare, 1);
  // En gåva från någon som inte valt lag rör inte repet.
  const k = M.korHelt({ fro: 1, langd: 20 * HZ, handelser: [{ s: 0, t: 'm', u: 'a', lag: 1 }, { s: 60, t: 'g', u: 'utanfor' }, { s: 70, t: 'd', u: 'utanfor' }] }).korning;
  assert.equal(k.x, 0);
  assert.equal(k.logg.length, 0);
});

test('alla gåvor ger samma ryck, oberoende av lagets storlek', () => {
  const ett = (n) => {
    const h = [];
    for (let i = 0; i < n; i++) h.push({ s: 0, t: 'm', u: 'a' + i, lag: 1 });
    h.push({ s: 60, t: 'g', u: 'a0' });
    const k = M.skapaKorning({ fro: 1, langd: 30 * HZ, handelser: h }); M.stega(k, 10 * HZ);
    return k.x;
  };
  assert.ok(Math.abs(ett(1) - ett(30)) < 1e-12);
  assert.ok(Math.abs(ett(1) + M.GAVA_D) < 1e-3, 'ett ryck ska flytta knuten GAVA_D mot laget');
});

// ---------------------------------------------------------------- rättvisan
test('rättvisan: ett större lag som är lika aktivt vinner nästan alltid, också över kanten trots spjärnen', () => {
  const r = utfall(120, s => chattRunda('stort#' + s, 20, 10, 0.5, 0.5));
  console.log(`[Dragkamp] 20 mot 10, lika aktiva: större laget vann ${r.v[1]} av ${r.n}, över kanten ${r.kant[1]}`);
  assert.ok(r.v[1] >= 0.9 * r.n, `större laget vann bara ${r.v[1]} av ${r.n}`);
  assert.ok(r.kant[1] >= 0.5 * r.n, `större laget drog bara knuten över linjen ${r.kant[1]} gånger — spjärnen stoppar dem`);
  // Inte orättvist åt andra hållet: en ensam mot tio förlorar alltid.
  const ensam = utfall(60, s => chattRunda('ensam#' + s, 1, 10, 0.5, 0.5));
  assert.equal(ensam.v[2], ensam.n);
});

test('comebacken: ett litet lag som drar dubbelt så ofta vinner mot ett dubbelt så stort lag', () => {
  // Utan roten (varje drag lika mycket) hade de här två lagen dragit exakt lika hårt. Med den väger aktiviteten mer
  // än antalet — det lilla laget har något att kämpa för.
  const r = utfall(80, s => chattRunda('litet#' + s, 10, 20, 1, 0.5));
  console.log(`[Dragkamp] 10 aktiva mot 20 halvaktiva: lilla laget vann ${r.v[1]} av ${r.n}`);
  assert.ok(r.v[1] >= 0.75 * r.n, `lilla laget vann bara ${r.v[1]} av ${r.n}`);
  assert.ok(M.lagFaktor(10) / M.lagFaktor(20) > 1.4 && M.lagFaktor(10) / M.lagFaktor(20) < 1.42, 'faktorn ska vara √2');
});

test('jämna lag: båda vinner ungefär lika ofta, och med en chatt i vågor avgörs många rundor över kanten', () => {
  const r = utfall(200, s => chattRunda('jamn#' + s, 10, 10, 0.5, 0.5, { vagor: true }));
  console.log(`[Dragkamp] 10 mot 10 i vågor: ${r.v[1]} / ${r.v[2]} / oavgjort ${r.v[0]}, över kanten ${r.kant[1] + r.kant[2]}`);
  assert.ok(r.v[1] > 0.35 * r.n && r.v[2] > 0.35 * r.n, 'jämna lag ska vinna ungefär lika ofta');
  assert.ok(r.kant[1] + r.kant[2] > 0.25 * r.n, 'nästan ingen runda nådde kanten — repet rör sig för lite');
});

test('spjärn: laget som håller på att förlora drar ×1,3 i varningszonen, och bara då', () => {
  const k = M.skapaKorning({ fro: 1, langd: 60 * HZ, handelser: [{ s: 0, t: 'm', u: 'a', lag: 1 }, { s: 0, t: 'm', u: 'b', lag: 2 }] });
  M.stega(k, 1);
  const vanlig = M.dragLangd(k, 2, 'd');
  k.x = -0.8;                                         // nära lag 1:s linje: lag 2 är i fara
  assert.ok(Math.abs(M.dragLangd(k, 2, 'd') - vanlig * M.SPJARN) < 1e-12);
  assert.ok(Math.abs(M.dragLangd(k, 1, 'd') - vanlig) < 1e-12, 'laget som leder ska inte få spjärn');
});

// ---------------------------------------------------------------- slutspurt, oavgjort, slut
test('slutspurten: ett drag de sista 10 sekunderna flyttar knuten dubbelt så långt', () => {
  const langd = 60 * HZ;
  const fore = M.korHelt({ fro: 1, langd, handelser: [{ s: 0, t: 'm', u: 'a', lag: 2 }, { s: 20 * HZ, t: 'd', u: 'a' }] }).korning;
  const efter = M.korHelt({ fro: 1, langd, handelser: [{ s: 0, t: 'm', u: 'a', lag: 2 }, { s: langd - 8 * HZ, t: 'd', u: 'a' }] }).korning;
  assert.ok(Math.abs(efter.x / fore.x - 2) < 0.01, `kvoten var ${efter.x / fore.x}, slutspurten ska räkna dubbelt`);
  assert.ok(M.slutspurt(efter, langd - M.SLUTSPURT_STEG) && !M.slutspurt(efter, langd - M.SLUTSPURT_STEG - 1));
});

test('oavgjort: knuten på mittlinjen när tiden tar slut; ledaren vinner annars', () => {
  assert.deepEqual([M.korHelt({ fro: 1, langd: 20 * HZ }).vinnare, M.korHelt({ fro: 1, langd: 20 * HZ }).satt], [0, 'tid'], 'ingen drog alls');
  // Speglade drag: samma tittare på var sin sida drar på samma steg.
  const h = [{ s: 0, t: 'm', u: 'a', lag: 1 }, { s: 0, t: 'm', u: 'b', lag: 2 }];
  for (let s = 30; s < 18 * HZ; s += 97) h.push({ s, t: 'd', u: 'a' }, { s, t: 'd', u: 'b' });
  const lika = M.korHelt({ fro: 1, langd: 20 * HZ, handelser: h });
  assert.equal(lika.vinnare, 0);
  const leder = M.korHelt({ fro: 1, langd: 20 * HZ, handelser: h.concat([{ s: 18 * HZ + 30, t: 'd', u: 'b' }]) });
  assert.deepEqual([leder.vinnare, leder.satt], [2, 'tid']);
});

test('varje runda tar slut: hundratals rundor med skräp, toppar och tystnad avslutas senast när tiden är ute', () => {
  const r = M.slump(5);
  for (let n = 0; n < 300; n++) {
    const langd = (20 + Math.floor(r() * 280)) * HZ, h = [];
    const antal = Math.floor(r() * 120);
    for (let i = 0; i < antal; i++) h.push({ s: 0, t: 'm', u: 'p' + i, lag: r() < 0.5 ? 1 : 2 });
    for (let i = 0; i < 600; i++) h.push({ s: Math.floor(r() * langd * 1.2), t: 'dlg'[Math.floor(r() * 3)], u: 'p' + Math.floor(r() * (antal + 5)) });
    h.push(null, { s: NaN, t: 'd', u: 'p1' }, { s: 5, t: 'x', u: 'p1' }, { s: 5, t: 'm', u: 'p1', lag: 3 }, { s: 5, t: 'd', u: '' });
    const x = M.korHelt({ fro: n, langd, handelser: h });
    assert.ok(x.klar, `runda ${n} tog aldrig slut`);
    assert.ok(x.steg <= langd);
    assert.ok([0, 1, 2].includes(x.vinnare));
    assert.ok(x.korning.n[1] <= M.MAX_PER_LAG && x.korning.n[2] <= M.MAX_PER_LAG, 'fler än 50 i ett lag');
    assert.ok(Number.isFinite(x.korning.x) && Math.abs(x.korning.x) <= 1);
  }
});

// ---------------------------------------------------------------- chatten
test('tolka: 1, 2 och lagnamnet väljer lag, !dragkamp bara från värd och moderator, likes och gåvor', () => {
  const t = (c, extra) => M.tolka(chatt(1, c, 1, extra), 'Röda', 'Blå');
  assert.deepEqual(t('1'), { chatt: true, val: 1 });
  assert.deepEqual(t(' 2 '), { chatt: true, val: 2 });
  assert.deepEqual(t('!2'), { chatt: true, val: 2 });
  assert.deepEqual(t('lag 1'), { chatt: true, val: 1 });
  assert.deepEqual(t('RÖDA!'), { chatt: true, val: 1 });
  assert.deepEqual(t('blå'), { chatt: true, val: 2 });
  assert.deepEqual(t('12'), { chatt: true, val: 0 }, '12 är inget lagval');
  assert.deepEqual(t('hej röda'), { chatt: true, val: 0 });
  assert.deepEqual(M.tolka({ type: 'chatcommand', name: '1' }, 'Röda', 'Blå'), { chatt: true, val: 1 }, 'på chattyper bär name kommentaren');
  assert.deepEqual(t('!dragkamp', { isModerator: true }), { start: true });
  assert.deepEqual(t('!dragkamp', { isHost: true }), { start: true });
  assert.deepEqual(t('!dragkamp'), { chatt: true, val: 0 }, 'en tittare som skriver !dragkamp startar inget');
  assert.equal(M.valAv('röda', 'Röda', 'röda'), 0, 'lag med samma namn: bara siffrorna gäller');
  assert.deepEqual(M.tolka({ type: 'like', count: 15 }), { like: true, antal: 15 });
  assert.deepEqual(M.tolka({ type: 'gift', giftName: 'Rose' }), { gava: true });
  assert.equal(M.tolka({ type: 'follow' }), null);
  assert.equal(M.tolka(null), null);
});

test('fabriken: inom duken, lagen Röda och Blå, likes och gåvor påslagna men aldrig krav', () => {
  const w = F.create('catalog:vyrapaket:dragkamp');
  assert.equal(w.type, 'templateTugOfWar');
  assert.ok(w.x >= 0 && w.x + w.width <= 432);
  assert.ok(w.y + w.width * 940 / 720 <= 768, 'nederkanten hamnar utanför duken');
  assert.deepEqual([w.dkNamn1, w.dkNamn2, w.dkLangd, w.dkAuto], ['Röda', 'Blå', 60, true]);
});

test('anmälan: första 1:an öppnar, första valet gäller, högst 50 per lag, och gåvor anmäler ingen', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny();
    dom.window.state.widgets.push(w);
    assert.equal(D.fas(w, T0).fas, 'vila');
    assert.equal(D.hantera(w, chatt(0, 'hej', T0), T0), null, 'en vanlig rad öppnar ingenting');
    assert.equal(D.hantera(w, { type: 'gift', userId: 'u0', at: T0 }, T0), null);
    assert.equal(D.hantera(w, chatt(0, '1', T0), T0), 'med');
    const s = D.lage(w);
    assert.equal(s.t1, T0 + 20000);
    assert.equal(D.hantera(w, chatt(0, '2', T0 + 10), T0 + 10), 'redan', 'första valet gäller');
    assert.equal(s.deltagare[0].lag, 1);
    for (let i = 1; i < 60; i++) D.hantera(w, chatt(i, 'Blå', T0 + 100 + i), T0 + 100 + i);
    assert.equal(s.deltagare.filter(d => d.lag === 2).length, 50);
    assert.equal(D.hantera(w, chatt(99, '2', T0 + 500), T0 + 500), 'fullt');
    assert.equal(D.hantera(w, chatt(99, '1', T0 + 500), T0 + 500), 'med', 'det andra laget har plats');
  } finally { dom.window.close(); }
});

test('!dragkamp: moderatorn öppnar anmälan, och samma kommando under anmälan startar rundan direkt', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ dkAuto: false });
    dom.window.state.widgets.push(w);
    assert.equal(D.hantera(w, chatt(1, '1', T0), T0), null, 'med Tittarna startar själva avslaget öppnar 1 ingenting');
    assert.equal(D.hantera(w, chatt(1, '!dragkamp', T0), T0), null, 'en tittare kan inte öppna');
    assert.equal(D.hantera(w, chatt(9, '!dragkamp', T0 + 1000, { isModerator: true }), T0 + 1000), 'oppnad');
    assert.equal(D.hantera(w, chatt(9, '!dragkamp', T0 + 2000, { isModerator: true }), T0 + 2000), null, 'utan anmälda startar ingen runda');
    D.hantera(w, chatt(1, '1', T0 + 3000), T0 + 3000);
    D.hantera(w, chatt(2, '2', T0 + 3100), T0 + 3100);
    assert.equal(D.hantera(w, chatt(9, '!dragkamp', T0 + 5000, { isHost: true }), T0 + 5000), 'startad');
    assert.equal(D.fas(w, T0 + 5100).fas, 'runda');
    assert.equal(D.hantera(w, chatt(9, '!dragkamp', T0 + 6000, { isModerator: true }), T0 + 6000), null, 'under rundan händer ingenting');
  } finally { dom.window.close(); }
});

test('under rundan: varje rad från en lagmedlem drar, den som kommer sent kan välja lag, likes och gåvor bara för medlemmar', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ dkAnmalan: 10 });
    dom.window.state.widgets.push(w);
    D.hantera(w, chatt(1, '1', T0), T0);
    D.hantera(w, chatt(2, '2', T0 + 5), T0 + 5);
    const t1 = D.lage(w).t1;
    assert.equal(D.hantera(w, chatt(1, 'kom igen!', t1 + 1000), t1 + 1000), 'drag');
    assert.equal(D.hantera(w, chatt(3, 'vad händer', t1 + 1000), t1 + 1000), null, 'den som inte valt lag drar inte');
    assert.equal(D.hantera(w, chatt(3, '2', t1 + 1200), t1 + 1200), 'med', 'sent val under rundan');
    assert.equal(D.hantera(w, { type: 'gift', userId: 'u9', username: 'utanfor', at: t1 + 2000 }, t1 + 2000), null);
    assert.equal(D.hantera(w, { type: 'gift', userId: 'u2', username: 'tittare2', at: t1 + 2000 }, t1 + 2000), 'ryck');
    assert.equal(D.hantera(w, { type: 'like', username: 'tittare1', count: 3, at: t1 + 2500 }, t1 + 2500), 'like', 'en like utan userId hittar tittaren på handtaget');
    const f = D.fas(w, t1 + 5000);
    assert.equal(f.k.n[2], 2);
    assert.equal(f.k.drag[1], 2, 'ett chattdrag och en like');
    assert.equal(f.k.drag[2], 2, 'det sena valet drog direkt, plus rycket');
    const w2 = ny({ dkGavor: false, dkLikes: false }); dom.window.state.widgets.push(w2);
    D.hantera(w2, chatt(1, '1', T0), T0);
    const s2 = D.lage(w2).t1;
    assert.equal(D.hantera(w2, { type: 'gift', userId: 'u1', at: s2 + 1000 }, s2 + 1000), null);
    assert.equal(D.hantera(w2, { type: 'like', userId: 'u1', at: s2 + 1000 }, s2 + 1000), null);
  } finally { dom.window.close(); }
});

test('faserna följer tidsstämplarna: anmälan, runda, avgjort, vinnare, paus, ny anmälan och vila igen', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ dkAnmalan: 10, dkPaus: 5, dkLangd: 20, dkRundor: 1 });
    dom.window.state.widgets.push(w);
    D.hantera(w, chatt(1, '1', T0), T0);
    D.hantera(w, chatt(2, '2', T0 + 10), T0 + 10);
    const t1 = D.lage(w).t1;
    assert.equal(D.fas(w, t1 - 1).fas, 'anmalan');
    assert.equal(D.fas(w, t1 + 1000).fas, 'runda');
    // Rundan har ingen tid (David 2026-12-11). Drar ingen slutar den efter två minuters tystnad.
    const TYST = M.TYST_STEG * M.STEG_MS;
    assert.equal(D.fas(w, t1 + TYST - 1000).fas, 'runda', 'ingen klocka: rundan pågår efter en minut, och efter två');
    assert.equal(D.fas(w, t1 + TYST + 20).fas, 'avgjort', 'två minuter utan ett drag avslutar rundan');
    assert.equal(D.fas(w, t1 + TYST + 20).k.vinnare, 0); assert.equal(D.fas(w, t1 + TYST + 20).k.satt, 'tyst');
    assert.equal(D.fas(w, t1 + TYST + 20 + D.AVGJORT_MS).fas, 'vinnare');
    assert.equal(D.fas(w, t1 + TYST + 20 + D.AVGJORT_MS + D.VINNARE_MS).fas, 'paus');
    const nasta = t1 + TYST + 20 + D.AVGJORT_MS + D.VINNARE_MS + 5000;
    assert.equal(D.fas(w, nasta + 10).fas, 'anmalan', 'efter pausen öppnar nästa anmälan av sig själv');
    assert.equal(D.lage(w).senaste.vinnare, 0, 'förra rundan sparades');
    assert.equal(D.fas(w, nasta + 11000).fas, 'vila', 'en anmälan utan anmälda blir vila');
  } finally { dom.window.close(); }
});

test('två OBS-källor med samma ström visar samma runda, även när den ena får allt sent', () => {
  const a = sida(), b = sida();
  try {
    const wa = ny({ id: 'samma', dkAnmalan: 10, dkLangd: 30 }), wb = Object.assign({}, wa);
    a.window.state.widgets.push(wa); b.window.state.widgets.push(wb);
    const strom = [], r = M.slump(3);
    for (let i = 0; i < 14; i++) strom.push(chatt(i, i % 3 ? '1' : '2', T0 + i * 300));
    const t1 = T0 + 10000;
    for (let j = 0; j < 160; j++) { const i = Math.floor(r() * 14); strom.push(chatt(i, 'dra', t1 + 300 + j * 170)); }
    for (let j = 0; j < 20; j++) strom.push({ type: 'like', userId: 'u' + (j % 14), username: 'tittare' + (j % 14), count: 2, at: t1 + 1500 + j * 900 });
    strom.push({ type: 'gift', userId: 'u3', username: 'tittare3', at: t1 + 6000 }, chatt(40, '2', t1 + 8000));
    // Källa A får varje händelse direkt. Källa B ritar först långt fram och får händelserna 4 s sent, så att varje
    // drag hamnar på ett steg som B redan räknat — B måste spola tillbaka.
    for (const e of strom) a.window.VyraDragkamp.hantera(wa, e, e.at);
    for (const e of strom) { b.window.VyraDragkamp.fas(wb, e.at + 4000); b.window.VyraDragkamp.hantera(wb, e, e.at + 4000); }
    // Rundan har ingen tid och pågår fortfarande: jämför efter den tid källa B redan räknat fram till.
    const slut = t1 + 40000;
    const fa = a.window.VyraDragkamp.fas(wa, slut), fb = b.window.VyraDragkamp.fas(wb, slut);
    assert.ok(fa.k && fb.k);
    assert.equal(signatur(fb.k), signatur(fa.k));
    assert.ok(fa.k.drag[1] + fa.k.drag[2] > 50, 'strömmen drog nästan ingenting — provet mäter för lite');
  } finally { a.window.close(); b.window.close(); }
});

test('läget överlever en omladdning: samma runda räknas fram ur lagringen, och en osäker profilbild sparas aldrig', async () => {
  const a = sida();
  let lagring, fore, t1;
  try {
    const D = a.window.VyraDragkamp, w = ny({ id: 'ladda', dkAnmalan: 10 });
    a.window.state.widgets.push(w);
    D.hantera(w, chatt(1, '1', T0, { profileImage: 'https://p16-sign.tiktokcdn.com/bild.jpeg' }), T0);
    D.hantera(w, chatt(2, '2', T0 + 5, { profileImage: 'javascript:alert(1)', nickname: '<b onclick=x>Ö</b>' }), T0 + 5);
    t1 = D.lage(w).t1;
    for (let j = 0; j < 30; j++) D.hantera(w, chatt(1 + (j % 2), 'dra', t1 + 200 + j * 500), t1 + 200 + j * 500);
    const d = D.lage(w).deltagare;
    assert.equal(d[0].bild, 'https://p16-sign.tiktokcdn.com/bild.jpeg');
    assert.equal(d[1].bild, '', 'javascript: får aldrig bli en bild');
    fore = signatur(D.fas(w, t1 + 25000).k);
    await new Promise(r => setTimeout(r, 1200));   // dragen sparas samlat, högst en gång i sekunden
    lagring = { 'vyra-dragkamp-ladda': a.window.localStorage.getItem('vyra-dragkamp-ladda') };
  } finally { a.window.close(); }
  assert.ok(lagring['vyra-dragkamp-ladda'], 'inget sparades');
  const b = sida(undefined, lagring);
  try {
    const D = b.window.VyraDragkamp, w = ny({ id: 'ladda', dkAnmalan: 10 });
    b.window.state.widgets.push(w);
    const s = D.lage(w);
    assert.equal(s.t0, T0);
    assert.equal(s.deltagare.length, 2);
    assert.equal(s.deltagare[1].namn, '<b onclick=x>Ö</b>', 'namnet sparas som text');
    assert.equal(s.handelser.filter(h => h.t === 'd').length, 30);
    assert.equal(signatur(D.fas(w, t1 + 25000).k), fore, 'omladdningen räknade fram en annan runda');
  } finally { b.window.close(); }
});

// ---------------------------------------------------------------- render
test('ett synligt spel ritas ovanför topplistan och de andra widgetarna, ett dolt rör inte ordningen (live 2026-12-09)', () => {
  // Inspelningen från livet 2026-12-09: topplistans krona och combo-rutan låg ovanpå Dragkamps spelplan, eftersom
  // spelet fick lager 1 och de andra widgetarna redan låg högre. David: "lägg den under".
  const dom = sida();
  try {
    const spel = ny({ id: 'spel', layer: 1 });
    const krona = { id: 'krona', type: 'templateTopGift', layer: 7 }, dold = { id: 'dold', type: 'templateTopGift', layer: 40, hidden: true };
    dom.window.state.widgets.push(krona, spel, dold);
    const z = html => Number((html.match(/z-index:([0-9]+)/) || [])[1]);
    assert.equal(z(dom.window.wh(spel)), 8, 'spelet ska ligga direkt ovanför kronan (lager 7); en dold widget räknas inte');
    assert.equal(spel.layer, 1, 'det sparade lagret får inte ändras');
    spel.layer = 12;
    assert.equal(z(dom.window.wh(spel)), 12, 'ett spel som redan ligger högst behåller sitt lager');
    spel.layer = 1; spel.hidden = true;
    assert.equal(z(dom.window.wh(spel)), 1, 'ett dolt spel rör inte ordningen');
    assert.equal(z(dom.window.wh(ny({ id: 'miniatyr', layer: 1 }))), 1, 'katalogens miniatyr (inte i layouten) rörs inte');
  } finally { dom.window.close(); }
});

test('renderaren: en duk i en transparent låda; en dold widget ritas aldrig', () => {
  const dom = sida();
  try {
    const w = ny({ id: 'r"1' }), dold = ny({ id: 'dold', hidden: true });
    dom.window.state.widgets.push(w, dold);
    const html = dom.window.wh(w);
    assert.match(html, /class="widget vyra-dragkamp/);
    assert.match(html, /<canvas class="dk-duk" data-dk="r&quot;1"/, 'id:t ska vara escapat');
    const d = dom.window.wh(dold);
    assert.doesNotMatch(d, /<canvas/, 'en dold widget fick en duk');
    assert.match(d, /display:none/);
    assert.equal(dom.window.wh({ type: 'annat' }), '', 'andra typer går vidare i kedjan');
  } finally { dom.window.close(); }
});

test('en dold widget tar inte emot chatten', () => {
  const dom = sida();
  try {
    const win = dom.window, w = ny({ id: 'dold2', hidden: true });
    win.state.widgets.push(w);
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: chatt(1, '1', Date.now()) }));
    assert.equal(win.VyraDragkamp.lage(w).deltagare.length, 0);
  } finally { dom.window.close(); }
});

test('i OBS skrivs noden aldrig om och render() anropas aldrig när chatten, likes och gåvor kommer', () => {
  const dom = sida();
  try {
    const win = dom.window, w = ny({ id: 'obs', dkAnmalan: 10 });
    win.state.widgets.push(w);
    win.document.body.insertAdjacentHTML('beforeend', win.wh(w));
    const nod = win.document.querySelector('.widget[data-id="obs"]');
    win.__renders = 0;
    const nu = Date.now();
    for (let i = 0; i < 8; i++) win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: chatt(i, String(1 + (i % 2)), nu + i) }));
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: { type: 'gift', userId: 'u1', at: nu + 50 } }));
    assert.equal(win.VyraDragkamp.lage(w).deltagare.length, 8, 'chatten nådde inte widgeten');
    assert.equal(win.__renders, 0, 'hela layouten ritades om');
    assert.equal(win.document.querySelector('.widget[data-id="obs"]'), nod, 'noden byttes ut');
  } finally { dom.window.close(); }
});

test('panelen: svenska, förklarar 1/2 och !dragkamp, lagens namn och färger, och säger att gåvor aldrig krävs', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const win = dom.window, w = ny({ dkNamn1: 'Vargarna' });
    win.state.widgets.push(w);
    win.eval('var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})}');
    win.eval(`selected=${JSON.stringify(w.id)}`);
    const html = win.props();
    for (const id of ['dkBlockHjalp', 'dkBlockLag', 'dkBlockRunda', 'dkBlockDrag', 'dkBlockTesta', 'dkRubrik', 'dkNamn1', 'dkNamn2', 'dkFarg1', 'dkFarg2', 'dkAnmalan', 'dkPaus', 'dkAuto', 'dkLikes', 'dkGavor', 'dkTesta']) assert.match(html, new RegExp('id="' + id + '"'), id + ' saknas');
    assert.match(html, /!dragkamp/); assert.match(html, /<b>1<\/b> för Vargarna/); assert.match(html, /aldrig ett krav/);
    assert.match(html, /type="color" value="#ff5a4e"/);
  } finally { dom.window.close(); }
});

test('förhandsbilden: en pågående runda när det blivit dubbelt, med knuten i varningszonen', () => {
  const dom = sida();
  try {
    const d = dom.window.VyraDragkamp.demo();
    assert.equal(d.k.slut, 0, 'demorundan är redan avgjord men ritas som pågående');
    assert.ok(M.slutspurt(d.k, Math.floor(d.steg)));
    assert.ok(Math.abs(d.k.x) > M.VARNING && Math.abs(d.k.x) < 1);
    assert.ok(d.k.logg.some(h => d.steg - h.s < 1.3 * HZ), 'inga blixtar syns i förhandsbilden');
  } finally { dom.window.close(); }
});

test('testrundan i studion: 22 testtittare, båda lagen drar, en gåva per lag, och rundan avgörs', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const D = dom.window.VyraDragkamp, w = ny({ id: 'test' });
    dom.window.state.widgets.push(w);
    const s = D.lage(w);
    s.t0 = T0; s.t1 = T0 + D.TEST_ANMALAN; s.test = true;
    const manus = D.testManus(M.fro('dragkamp-test#' + T0)).sort((x, y) => x.ms - y.ms);
    assert.equal(manus.filter(x => x.e.type === 'gift').length, 2);
    for (const { ms, e } of manus) D.hantera(w, Object.assign({ at: T0 + ms }, e), T0 + ms);
    // Manuset drar i 30 s; når ingen linjen avgör testets korta tystnad (TEST_TYST) rundan.
    const f = D.fas(w, T0 + D.TEST_ANMALAN + 30000 + D.TEST_TYST * M.STEG_MS + 1000);
    assert.deepEqual([f.k.n[1], f.k.n[2]], [12, 10]);
    assert.ok(f.k.slut, 'testrundan tog inte slut');
    assert.ok(f.k.logg.some(h => h.t === 'g' && h.lag === 1) && f.k.logg.some(h => h.t === 'g' && h.lag === 2));
  } finally { dom.window.close(); }
});

// ---------------------------------------------------------------- ritningen: kanten och rörelsen
test('kanten: ingen figur, inget huvud och ingen repsvans når utanför kortets inre marginal, för varje knutläge −1..1', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, min = D.KANT + D.SKAK_MAX, max = D.B - D.KANT - D.SKAK_MAX;
    let prov = 0, varst = [Infinity, -Infinity];
    const antal = [[0, 0], [1, 1], [3, 3], [1, 3], [3, 1], [2, 50]];
    // Utanför de tillåtna intervallen med flit: uppställningen ska klämma, inte lita på anroparen.
    for (let x = -1.2; x <= 1.2001; x += 0.02) for (const g of [-0.5, -0.3, 0, 0.3, 0.5]) for (const [a1, a2] of antal)
      for (const lut of [-1, -0.3, 0.2, 0.68, 2]) for (const puls of [0, 1.5, 9]) for (const jubel of [0, 1]) for (const svaj of [0, 0.08]) {
        const u = D.uppstallning({ x, g, antal: [0, a1, a2], lut: [0, lut, lut], puls: [0, puls, puls], jubel: [0, jubel, 1 - jubel], studs: 12, svaj, klocka: x * 7 });
        for (const lag of [1, 2]) {
          assert.ok(u.lag[lag].length === Math.max(1, Math.min(3, [0, a1, a2][lag])));
          for (const f of u.lag[lag]) {
            const [x0, y0, x1, y1] = f.form.box;
            prov++; varst = [Math.min(varst[0], x0), Math.max(varst[1], x1)];
            assert.ok(x0 >= min - 1e-6 && x1 <= max + 1e-6, `lag ${lag} figur ${f.f} utanför i sidled vid x=${x.toFixed(2)} g=${g} lut=${lut} puls=${puls} jubel=${jubel}: ${x0.toFixed(1)}–${x1.toFixed(1)}`);
            assert.ok(y0 >= D.KANT && y1 <= D.H - D.KANT, `lag ${lag} figur ${f.f} utanför i höjdled: ${y0.toFixed(1)}–${y1.toFixed(1)}`);
          }
          assert.ok(u.svans[lag] >= min - 1e-6 && u.svans[lag] <= max + 1e-6, `repsvansen för lag ${lag} utanför vid x=${x.toFixed(2)}`);
          // Lagen står på var sin sida om knuten: ingen hand på fel sida.
          for (const f of u.lag[lag]) assert.ok(lag === 1 ? f.hx < u.knutX : f.hx > u.knutX);
        }
      }
    assert.ok(prov > 100000, 'för få lägen provades: ' + prov);
    assert.ok(varst[0] < min + 40 && varst[1] > max - 40, 'provet når aldrig nära kanten, så det bevisar inget');
  } finally { dom.window.close(); }
});

test('rörelsen: varje drag syns — knuten rycker, laget rycker bakåt, och en gåva ger ett stort ryck', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp;
    const med = [1, 2, 3, 4, 5, 6].map(n => ({ s: 0, t: 'm', u: 'u' + n, lag: n <= 3 ? 1 : 2 }));
    // Knutens läge på skärmen över 0,6 s efter steg 120, med och utan en enda händelse där.
    const utslag = (t, u) => {
      const a = M.skapaKorning({ fro: 7, langd: 60 * HZ, handelser: med }), b = M.skapaKorning({ fro: 7, langd: 60 * HZ, handelser: med.concat([{ s: 120, t, u }]) });
      let max = 0, puls = 0, ryck = null;
      for (let s = 120; s <= 156; s++) {
        M.stega(a, s); M.stega(b, s);
        max = Math.max(max, Math.abs(D.knutSkarm(b.x, b.g) - D.knutSkarm(a.x, a.g)));
        const r = D.rorelse(b, s);
        if (s === 121) { puls = r.puls[t === 'g' && u === 'u5' ? 2 : 1]; ryck = r.ryck; }
      }
      return { max, mark: Math.abs(D.kamera(b.x) - D.kamera(a.x)), puls, ryck };
    };
    const d = utslag('d', 'u1'), l = utslag('l', 'u2'), g = utslag('g', 'u5');
    // Ett chattdrag: knuten rycker minst 6 enheter, marken glider, och laget backar SKJUT × puls ≈ 6 enheter.
    assert.ok(d.max >= 6, 'ett chattdrag rör knuten bara ' + d.max.toFixed(1));
    assert.ok(d.mark >= 4, 'marken glider bara ' + d.mark.toFixed(1));
    assert.ok(d.puls >= 0.85, 'laget rycker inte bakåt: puls ' + d.puls.toFixed(2));
    const forst = D.uppstallning({ x: 0, g: 0, antal: [0, 3, 3], puls: [0, 0, 0] }).lag[1][0].hx;
    const efter = D.uppstallning({ x: 0, g: 0, antal: [0, 3, 3], puls: [0, d.puls, 0] }).lag[1][0].hx;
    assert.ok(forst - efter >= 5, 'den främsta dragaren backar bara ' + (forst - efter).toFixed(1));
    // En like syns men mindre; en gåva är ett riktigt ryck, med ring och skakning (ryck rapporteras).
    assert.ok(l.max >= 2 && l.max < d.max, `like ${l.max.toFixed(1)} mot drag ${d.max.toFixed(1)}`);
    assert.ok(g.max >= 25, 'en gåva rör knuten bara ' + g.max.toFixed(1));
    assert.ok(g.ryck && g.ryck.lag === 2 && g.ryck.u === 'u5');
    assert.equal(d.ryck, null, 'ett vanligt drag får inte se ut som en gåva');
  } finally { dom.window.close(); }
});

test('pausen: ett lagval öppnar nästa anmälan direkt, och förra rundans lag gäller inte', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ id: 'paus', dkRundor: 1 });
    dom.window.state.widgets.push(w);
    D.hantera(w, chatt(1, '1', T0), T0);
    D.hantera(w, chatt(2, '2', T0 + 10), T0 + 10);
    const s = D.lage(w), slut = s.t1 + M.TYST_STEG * M.STEG_MS + 50;
    assert.equal(D.fas(w, slut).fas, 'avgjort');
    const paus = slut + D.AVGJORT_MS + D.VINNARE_MS + 500;
    assert.equal(D.fas(w, paus).fas, 'paus');
    assert.equal(D.hantera(w, chatt(1, '2', paus), paus), 'med');
    const f = D.fas(w, paus + 10);
    assert.equal(f.fas, 'anmalan');
    assert.equal(s.deltagare.map(d => d.lag).join(), '2', 'tittare 1 bytte lag till nästa runda');
    // Utan "Tittarna startar själva" händer ingenting i pausen.
    const w2 = ny({ id: 'paus2', dkAuto: false, dkRundor: 1 });
    dom.window.state.widgets.push(w2);
    D.hantera(w2, { type: 'chat', userId: 'host', comment: '!dragkamp', isHost: true, at: T0 }, T0);
    D.hantera(w2, chatt(1, '1', T0 + 5), T0 + 5);
    const s2 = D.lage(w2), p2 = s2.t1 + M.TYST_STEG * M.STEG_MS + 50 + D.AVGJORT_MS + D.VINNARE_MS + 500;
    assert.equal(D.fas(w2, p2).fas, 'paus');
    assert.equal(D.hantera(w2, chatt(3, '1', p2), p2), null);
  } finally { dom.window.close(); }
});

test('förhandsbilden i katalogen är ett utsnitt av arenan, inte hela tavlan', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ id: 'katalogkort' });   // inte i lagret: en förhandsbild
    const html = dom.window.wh(w);
    assert.match(html, /dk-utsnitt/);
    assert.match(html, /data-dk-utsnitt="1"/);
    const h = Number(/height="(\d+)"/.exec(html)[1]);
    assert.equal(h, Math.round(360 * D.UTSNITT.h / D.B));
    dom.window.state.widgets.push(w);
    assert.doesNotMatch(dom.window.wh(w), /dk-utsnitt/, 'en widget i lagret ritas hel');
  } finally { dom.window.close(); }
});

// ---------------------------------------------------------------- matchen (David 2026-12-11: "spelet tar slut snabbt")
// Ett lag drar varje sekund i en runda: rundan avgörs över kanten.
function dra(D, w, tittare, fran, till) { for (let t = fran; t < till && D.fas(w, t).fas === 'runda'; t += 1000) for (const n of tittare) D.hantera(w, chatt(n, 'dra', t), t); }
const matDuk = () => {
  const text = [], grad = { addColorStop() {} };
  const g = new Proxy({ text, measureText: t => ({ width: String(t).length * 14 }), createLinearGradient: () => grad, createRadialGradient: () => grad, createPattern: () => null,
    fillText: t => { text.push(String(t)); }, strokeText() {} }, { get: (o, n) => (n in o ? o[n] : () => {}), set: () => true });
  return { g, text };
};
test('matchen: bäst av tre som standard — lagen står kvar, ställningen visas, nästa runda startar av sig själv och först till två vinner', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ dkAnmalan: 10, dkPaus: 5, dkLangd: 30, dkAuto: false });
    dom.window.state.widgets.push(w);
    assert.equal(D.inst(w).rundor, 3, 'standard är bäst av tre');
    D.hantera(w, { type: 'chat', userId: 'host', comment: '!dragkamp', isHost: true, at: T0 }, T0);
    for (let n = 1; n <= 3; n++) D.hantera(w, chatt(n, '1', T0 + n), T0 + n);
    for (let n = 4; n <= 6; n++) D.hantera(w, chatt(n, '2', T0 + n), T0 + n);
    const s = D.lage(w), t1 = s.t1;
    dra(D, w, [1, 2, 3], t1 + 500, t1 + 30000);
    let t = t1; while (D.fas(w, t).fas === 'runda') t += 100;
    const f1 = D.fas(w, t);
    assert.equal(f1.fas, 'avgjort'); assert.equal(f1.k.vinnare, 1); assert.equal(f1.k.satt, 'kant');
    const st = D.fas(w, t + D.AVGJORT_MS + 100);
    assert.equal(st.fas, 'stallning', 'efter en runda i matchen kommer ställningen, inte vinnarkortet');
    // Ställningen ritas: lagens namn, 1–0 och vad som krävs.
    const { g, text } = matDuk(); D.ritaScen(g, 360, 470, Object.assign({ inst: D.inst(w), deltagare: s.deltagare, runda: 1, bastAv: 3, st: [0, 1, 0], klocka: 0 }, st));
    for (const x of ['STÄLLNING · FÖRST TILL 2', '1–0', 'RÖDA', 'BLÅ', 'Röda vann runda 1']) assert.ok(text.includes(x), x + ' ritades inte: ' + text.join(' | '));
    // Runda 2 öppnar av sig själv efter ställningen, fast tittarna inte startar själva, med lagen kvar.
    const t2 = t + D.AVGJORT_MS + D.STALLNING_MS;
    assert.equal(D.fas(w, t2 + 10).fas, 'anmalan');
    assert.equal(s.runda, 2); assert.equal(s.t1 - s.t0, D.MELLAN_MS);
    assert.equal(D.hantera(w, chatt(2, '2', t2 + 500), t2 + 500), 'redan', 'första valet gäller hela matchen');
    assert.equal(D.hantera(w, chatt(9, '2', t2 + 600), t2 + 600), 'med', 'en ny kan välja lag före runda 2');
    dra(D, w, [1, 2, 3], s.t1 + 500, s.t1 + 30000);
    const f2 = D.fas(w, s.t1 + 1500);
    assert.equal(f2.fas, 'runda'); assert.deepEqual([f2.k.n[1], f2.k.n[2]], [3, 4], 'lagen stod kvar och den nya drar med');
    t = s.t1; while (D.fas(w, t).fas === 'runda') t += 100;
    assert.equal(D.fas(w, t).k.vinnare, 1);
    assert.equal(D.fas(w, t + D.AVGJORT_MS + 100).fas, 'vinnare', '2–0: matchen är avgjord');
    assert.equal(D.fas(w, t + D.AVGJORT_MS + D.VINNARE_MS + 100).fas, 'paus');
    assert.equal(D.fas(w, t + D.AVGJORT_MS + D.VINNARE_MS + 6000).fas, 'vila');
    assert.equal(D.lage(w).senaste.namn, 'Röda'); assert.equal(D.lage(w).senaste.stallning, '2–0');
  } finally { dom.window.close(); }
});

test('matchen: ett lag som förlorar första rundan kan vända, och oavgjorda rundor förlänger högst två rundor', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ dkAnmalan: 10, dkPaus: 5, dkLangd: 20, dkAuto: false });
    dom.window.state.widgets.push(w);
    D.hantera(w, { type: 'chat', userId: 'host', comment: '!dragkamp', isHost: true, at: T0 }, T0);
    D.hantera(w, chatt(1, '1', T0 + 1), T0 + 1); D.hantera(w, chatt(2, '2', T0 + 2), T0 + 2);
    const s = D.lage(w), vinnare = [];
    // Runda för runda: 1 vinner, sedan 2 två gånger → 1–2.
    for (const lag of [1, 2, 2]) {
      dra(D, w, [lag], s.t1 + 500, s.t1 + 20000);
      let t = s.t1; while (D.fas(w, t).fas === 'runda') t += 100;
      vinnare.push(D.fas(w, t).k.vinnare);
      const nasta = D.fas(w, t + D.AVGJORT_MS + 100).fas;
      if (nasta === 'stallning') D.fas(w, t + D.AVGJORT_MS + D.STALLNING_MS + 10);
      else { assert.equal(nasta, 'vinnare'); break; }
    }
    assert.deepEqual(vinnare, [1, 2, 2]);
    assert.equal(D.lage(w).senaste, null, 'senaste sätts först när nästa match öppnar eller pausen löper ut');
    // Oavgjort: ingen drar, och varje runda slutar efter tystnaden. Bäst av tre spelar då högst fem rundor och slutar
    // oavgjort.
    const w2 = ny({ dkAnmalan: 10, dkPaus: 5, dkLangd: 20, dkAuto: false });
    dom.window.state.widgets.push(w2);
    D.hantera(w2, { type: 'chat', userId: 'host', comment: '!dragkamp', isHost: true, at: T0 }, T0);
    D.hantera(w2, chatt(1, '1', T0 + 1), T0 + 1); D.hantera(w2, chatt(2, '2', T0 + 2), T0 + 2);
    let t = T0, faser = [];
    for (; t < T0 + 1200000; t += 500) { const f = D.fas(w2, t).fas; if (faser[faser.length - 1] !== f) faser.push(f); if (f === 'vila') break; }
    assert.equal(faser.filter(f => f === 'runda').length, 5);
    assert.equal(D.lage(w2).senaste.vinnare, 0); assert.equal(D.lage(w2).senaste.stallning, '0–0');
  } finally { dom.window.close(); }
});

test('matchen: !dragkamp under ställningen startar nästa runda direkt, matchen överlever en omladdning, och en runda är som förut', () => {
  let lagring;
  const a = sida();
  try {
    const D = a.window.VyraDragkamp, w = ny({ id: 'match', dkAnmalan: 10, dkLangd: 20 });
    a.window.state.widgets.push(w);
    D.hantera(w, chatt(1, '1', T0), T0); D.hantera(w, chatt(2, '2', T0 + 1), T0 + 1);
    const s = D.lage(w);
    dra(D, w, [2], s.t1 + 500, s.t1 + 20000);
    let t = s.t1; while (D.fas(w, t).fas === 'runda') t += 100;
    const at = t + D.AVGJORT_MS + 500;
    assert.equal(D.fas(w, at).fas, 'stallning');
    assert.equal(D.hantera(w, { type: 'chat', userId: 'mod', comment: '!dragkamp', isModerator: true, at }, at), 'nasta');
    assert.equal(s.runda, 2); assert.equal(s.t0, at);
    lagring = { 'vyra-dragkamp-match': a.window.localStorage.getItem('vyra-dragkamp-match') };
  } finally { a.window.close(); }
  const b = sida(undefined, lagring);
  try {
    const D = b.window.VyraDragkamp, w = ny({ id: 'match', dkAnmalan: 10, dkLangd: 20 });
    b.window.state.widgets.push(w);
    const s = D.lage(w);
    assert.equal(s.runda, 2); assert.equal(s.bastAv, 3); assert.deepEqual([...s.resultat], [2]); assert.equal(s.deltagare.length, 2);
    const f = D.fas(w, s.t1 + 1000);
    assert.deepEqual([f.k.n[1], f.k.n[2]], [1, 1], 'lagen räknas fram ur lagringen');
  } finally { b.window.close(); }
  // En runda (dkRundor 1): vinnarkortet direkt efter rundan, som förut.
  const c = sida();
  try {
    const D = c.window.VyraDragkamp, w = ny({ dkAnmalan: 10, dkLangd: 20, dkRundor: 1 });
    c.window.state.widgets.push(w);
    D.hantera(w, chatt(1, '1', T0), T0); D.hantera(w, chatt(2, '2', T0 + 1), T0 + 1);
    const s = D.lage(w);
    dra(D, w, [1], s.t1 + 500, s.t1 + 20000);
    let t = s.t1; while (D.fas(w, t).fas === 'runda') t += 100;
    assert.equal(D.fas(w, t + D.AVGJORT_MS + 100).fas, 'vinnare');
    assert.equal(D.inst({ dkRundor: 4 }).rundor, 3, 'bara 1, 3 eller 5');
  } finally { c.window.close(); }
});

// ---------------------------------------------------------------- rundornas egna regler och matchens MVP
// David 2026-12-11: "är det bästa du kunde komma fram med?" — bäst av tre gjorde matchen längre men inte roligare.
test('rundans regel: vändningschansen ger laget som ligger under ×1,5 de sista 15 s, den avgörande rundan ×1,4', () => {
  const lika = { fro: 3, langd: 30 * HZ, handelser: [{ s: 0, t: 'm', u: 'a', lag: 1 }, { s: 0, t: 'm', u: 'b', lag: 2 }] };
  const k = M.skapaKorning(Object.assign({ regel: { typ: 'vandning', lag: 2 } }, lika)), bas = M.D0;
  const fonster = k.langd - M.VANDNING_STEG, spurt = k.langd - M.SLUTSPURT_STEG;
  assert.equal(M.dragLangd(k, 2, 'd', fonster - 1), bas, 'före de sista 15 s: som vanligt');
  assert.equal(M.dragLangd(k, 2, 'd', fonster), 1.5 * bas, 'de sista 15 s: ×1,5 för laget som ligger under');
  assert.equal(M.dragLangd(k, 1, 'd', fonster), bas, 'laget som leder får ingen vändningschans');
  assert.equal(M.dragLangd(k, 2, 'd', spurt), 3 * bas, 'i slutspurten: ×2 × 1,5');
  assert.equal(M.dragLangd(k, 1, 'd', spurt), 2 * bas);
  const a = M.skapaKorning(Object.assign({ regel: { typ: 'avgorande' } }, lika));
  assert.ok(Math.abs(M.dragLangd(a, 1, 'd', 0) - 1.4 * bas) < 1e-12 && Math.abs(M.dragLangd(a, 2, 'd', 0) - 1.4 * bas) < 1e-12, 'avgörande: båda lagen ×1,4');
  for (const skrap of [null, { typ: 'vandning' }, { typ: 'vandning', lag: 3 }, { typ: 'fusk' }, 'avgorande']) assert.deepEqual(M.regel(skrap), { typ: 'vanlig' }, JSON.stringify(skrap));
  // Vändningen är verklig men inte gratis (60-sekundersrundor, 100 rundor per fall): lika aktiva lag — laget under tar
  // nästan alla; ledaren drar en tolftedel oftare — laget under tar de flesta; ledaren drar en tredjedel oftare —
  // ledaren tar de flesta; dubbelt så ofta — ledaren tar alla.
  const andel = (p1, p2) => { let v = 0; for (let n = 0; n < 100; n++) if (M.korHelt(Object.assign(chattRunda(p1 + '#' + p2 + '#' + n, 8, 8, p1, p2), { regel: { typ: 'vandning', lag: 2 } })).vinnare === 2) v++; return v; };
  const utan = (() => { let v = 0; for (let n = 0; n < 100; n++) if (M.korHelt(chattRunda('0.65#0.6#' + n, 8, 8, 0.65, 0.6)).vinnare === 2) v++; return v; })();
  const jamnt = andel(0.6, 0.6), lite = andel(0.65, 0.6), tydligt = andel(0.75, 0.55), dubbelt = andel(0.9, 0.45);
  assert.ok(jamnt >= 90, 'lika aktiva: laget under ska nästan alltid vända: ' + jamnt);
  assert.ok(lite >= 60 && utan <= 20, `ledaren en tolftedel oftare: laget under tar ${lite} med chansen, ${utan} utan`);
  assert.ok(tydligt <= 45, 'ledaren en tredjedel oftare ska oftast vinna: laget under tog ' + tydligt);
  assert.equal(dubbelt, 0, 'ett lag som drar dubbelt så ofta vinner alltid');
});

test('topplistan: vid lika många drag står den först som nådde siffran först, inte den med lägst id', () => {
  const h = [{ s: 0, t: 'm', u: 'z-tidig', lag: 1 }, { s: 0, t: 'm', u: 'a-sen', lag: 1 }, { s: 0, t: 'm', u: 'm-flest', lag: 1 }];
  for (let n = 0; n < 4; n++) { h.push({ s: 60 + n * 60, t: 'd', u: 'z-tidig' }); h.push({ s: 600 + n * 60, t: 'd', u: 'a-sen' }); }
  for (let n = 0; n < 5; n++) h.push({ s: 300 + n * 60, t: 'd', u: 'm-flest' });
  const k = M.skapaKorning({ fro: 1, langd: 30 * HZ, handelser: h });
  M.stega(k, k.langd);
  assert.deepEqual(M.topp(k, 1, 3).map(x => x.u), ['m-flest', 'z-tidig', 'a-sen']);
  assert.deepEqual(M.topp(k, 0, 1).map(x => x.u), ['m-flest'], 'lag 0: båda lagen');
  // Den som skriver precis en gång i sekunden får varje rad räknad: stegen ligger exakt 60 isär (förut golvades
  // 1000 / (1000 / 60) till 59 och var annan rad föll på väntetiden).
  for (let n = 0; n < 600; n++) assert.equal(M.stegFor(T0, T0 + (n + 1) * 1000) - M.stegFor(T0, T0 + n * 1000), M.DRAG_VILA, 'sekund ' + n);
});

test('matchens regler väljs ur ställningen: vändningschans för laget under, avgörande vid lika inför segern', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, r = (b, res) => JSON.parse(JSON.stringify(D.regelFor(b, res)));
    assert.deepEqual(r(1, []), { typ: 'vanlig' }, 'en enda runda');
    assert.deepEqual(r(3, []), { typ: 'vanlig' }, 'första rundan');
    assert.deepEqual(r(3, [1]), { typ: 'vandning', lag: 2 });
    assert.deepEqual(r(3, [2]), { typ: 'vandning', lag: 1 });
    assert.deepEqual(r(3, [1, 2]), { typ: 'avgorande' }, '1–1 i bäst av 3');
    assert.deepEqual(r(3, [0]), { typ: 'vanlig' }, '0–0 efter en oavgjord');
    assert.deepEqual(r(3, [0, 0, 0]), { typ: 'avgorande' }, 'de oavgjorda har ätit upp matchen');
    assert.deepEqual(r(5, [1, 2]), { typ: 'vanlig' }, '1–1 i bäst av 5 är inte avgörande');
    assert.deepEqual(r(5, [1, 2, 2, 1]), { typ: 'avgorande' });
    assert.deepEqual(r(5, [1, 1]), { typ: 'vandning', lag: 2 });
  } finally { dom.window.close(); }
});

test('matchen spelad: vändningschansen syns och vänder, den avgörande rundan blir het tidigare, och MVP:n räknas över alla rundor', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ id: 'mvp', dkAnmalan: 10, dkPaus: 5, dkLangd: 30, dkAuto: false });
    dom.window.state.widgets.push(w);
    const rita = t => { const { g, text } = matDuk(); D.ritaScen(g, 360, 470, D.scen(w, t)); return text; };
    const har = (text, x) => assert.ok(text.some(r => r.includes(x)), x + ' ritades inte: ' + text.join(' | '));
    D.hantera(w, { type: 'chat', userId: 'host', comment: '!dragkamp', isHost: true, at: T0 }, T0);
    for (let n = 1; n <= 3; n++) D.hantera(w, chatt(n, '1', T0 + n), T0 + n);
    for (let n = 4; n <= 6; n++) D.hantera(w, chatt(n, '2', T0 + n), T0 + n);
    const s = D.lage(w);
    // Runda 1: Röda drar ensamt och tar den över kanten.
    dra(D, w, [1, 2, 3], s.t1 + 500, s.t1 + 30000);
    let t = s.t1; while (D.fas(w, t).fas === 'runda') t += 100;
    assert.equal(D.fas(w, t).k.vinnare, 1);
    const st1 = t + D.AVGJORT_MS + 500;
    assert.deepEqual(JSON.parse(JSON.stringify(D.scen(w, st1).nastaRegel)), { typ: 'vandning', lag: 2 });
    har(rita(st1), 'Blå får vändningschans');
    // Runda 2: lika aktiva lag. Blå ligger under och tar rundan med vändningschansen.
    t = st1 + D.STALLNING_MS;
    assert.equal(D.fas(w, t).fas, 'anmalan');
    har(rita(t), 'Blå får vändningschans');
    const t2 = s.t1;
    dra(D, w, [1, 2, 3, 4, 5, 6], t2 + 500, t2 + 30500);
    const f = D.fas(w, t2 + 30500);
    assert.equal(f.fas, 'runda', 'lika lag: ingen klocka avslutar rundan'); assert.deepEqual(JSON.parse(JSON.stringify(f.k.regel)), { typ: 'vandning', lag: 2 });
    const r30 = rita(t2 + 30600);
    har(r30, 'Blå drar ×1,3 när det blir dubbelt'); har(r30, 'till ×2');
    dra(D, w, [1, 2, 3, 4, 5, 6], t2 + 30500, t2 + 45600);
    assert.equal(D.fas(w, t2 + 45600).fas, 'runda');
    har(rita(t2 + 45700), 'DUBBELT – Blå drar ×2,6, Röda ×2');
    dra(D, w, [1, 2, 3, 4, 5, 6], t2 + 45600, t2 + 200000);
    t = t2; while (D.fas(w, t).fas === 'runda') t += 100;
    assert.equal(D.fas(w, t).k.vinnare, 2, 'lika aktiva lag: vändningschansen vänder rundan');
    const st2 = t + D.AVGJORT_MS + 500;
    har(rita(st2), 'Runda 3 avgör matchen');
    // Runda 3: avgörande, med tyngre drag och dubbelt redan efter 30 s.
    t = st2 + D.STALLNING_MS;
    assert.equal(D.fas(w, t).fas, 'anmalan');
    const t3 = s.t1;
    dra(D, w, [1, 2, 3], t3 + 500, t3 + 3000);
    const f3 = D.fas(w, t3 + 3000);
    assert.equal(f3.k.regel.typ, 'avgorande'); assert.deepEqual([...M.hettaGrans(f3.k)], [30 * HZ, 60 * HZ]);
    const r3 = rita(t3 + 3000);
    har(r3, 'AVGÖRANDE RUNDA – tyngre drag'); har(r3, 'Avgörande runda · 1–1');
    dra(D, w, [1, 2, 3], t3 + 3000, t3 + 60000);
    t = t3; while (D.fas(w, t).fas === 'runda') t += 100;
    assert.equal(D.fas(w, t).k.vinnare, 1);
    // Vinnarkortet: matchens MVP är en Röd som dragit i alla tre rundorna, och båda lagens topp 3 står där.
    const vt = t + D.AVGJORT_MS + 1500;
    assert.equal(D.fas(w, vt).fas, 'vinnare');
    const sc = D.scen(w, vt), lista = [...sc.summa.values()].sort((a, b) => b.drag - a.drag || a.vid - b.vid);
    assert.equal(lista[0].lag, 1); assert.equal(lista[0].r, 3, 'MVP:n var med i alla tre rundorna');
    assert.ok(lista.filter(x => x.lag === 2).every(x => x.r === 1), 'Blå drog bara i runda 2');
    const kort = rita(vt);
    for (const x of ['RÖDA VANN', 'Vann med 2–1 i rundor', 'MATCHENS MVP', 'Tittare 1', 'med i alla 3 rundorna', 'RÖDA', 'BLÅ', 'Tittare 4', '3 rundor']) har(kort, x);
    // En ny match börjar om.
    const ny_ = vt + D.VINNARE_MS + 3000;
    D.hantera(w, { type: 'chat', userId: 'host', comment: '!dragkamp', isHost: true, at: ny_ }, ny_);
    assert.equal(D.lage(w).mvp.size, 0, 'nästa match räknar från noll');
  } finally { dom.window.close(); }
});

test('matchens MVP: lika många drag ordnas efter vem som nådde dit först, och räkningen överlever en omladdning', async () => {
  let lagring;
  const a = sida();
  try {
    const D = a.window.VyraDragkamp, w = ny({ id: 'lika', dkAnmalan: 10, dkLangd: 20, dkAuto: false });
    a.window.state.widgets.push(w);
    D.hantera(w, { type: 'chat', userId: 'host', comment: '!dragkamp', isHost: true, at: T0 }, T0);
    for (const n of [1, 2, 3]) D.hantera(w, chatt(n, '1', T0 + n), T0 + n);
    D.hantera(w, chatt(4, '2', T0 + 4), T0 + 4);
    const s = D.lage(w), t1 = s.t1;
    // Tittare 2 drar fem gånger tidigt, Tittare 1 fem gånger sent, Tittare 3 och Blås ende sex gånger var.
    for (let n = 0; n < 5; n++) { D.hantera(w, chatt(2, 'dra', t1 + 1000 + n * 1000), t1 + 1000 + n * 1000); D.hantera(w, chatt(1, 'dra', t1 + 9000 + n * 1000), t1 + 9000 + n * 1000); }
    for (let n = 0; n < 6; n++) { D.hantera(w, chatt(3, 'dra', t1 + 2500 + n * 1000), t1 + 2500 + n * 1000); D.hantera(w, chatt(4, 'dra', t1 + 2500 + n * 2000), t1 + 2500 + n * 2000); }
    let t = t1; while (D.fas(w, t).fas === 'runda') t += 100;
    const st = t + D.AVGJORT_MS + 500;
    assert.equal(D.fas(w, st).fas, 'stallning');
    const { g, text } = matDuk(); D.ritaScen(g, 360, 470, D.scen(w, st));
    const ordning = ['Tittare 3', 'Tittare 2', 'Tittare 1'].map(n => text.indexOf(n));
    assert.ok(ordning.every(x => x >= 0) && ordning[0] < ordning[1] && ordning[1] < ordning[2], 'ordningen i BÄSTA I MATCHEN: ' + text.join(' | '));
    assert.ok(text.includes('BÄSTA I MATCHEN'));
    // Nästa runda öppnar; de färdiga rundornas drag sparas.
    assert.equal(D.fas(w, st + D.STALLNING_MS).fas, 'anmalan');
    assert.equal(s.mvp.size, 4);
    await new Promise(r => setTimeout(r, 1200));   // sparandet samlas en sekund
    lagring = { 'vyra-dragkamp-lika': a.window.localStorage.getItem('vyra-dragkamp-lika') };
  } finally { a.window.close(); }
  const b = sida(undefined, lagring);
  try {
    const D = b.window.VyraDragkamp, w = ny({ id: 'lika', dkAnmalan: 10, dkLangd: 20, dkAuto: false });
    b.window.state.widgets.push(w);
    const s = D.lage(w);
    assert.equal(s.runda, 2);
    assert.deepEqual([...s.mvp.values()].map(x => [x.u, x.drag]).sort(), [['id:u1', 5], ['id:u2', 5], ['id:u3', 6], ['id:u4', 6]]);
  } finally { b.window.close(); }
});

test('utan tid: hettan ×2 och ×3, vändningschansen bara medan det är dubbelt, och tystnaden avslutar rundan', () => {
  const folk = [{ s: 0, t: 'm', u: 'a', lag: 1 }, { s: 0, t: 'm', u: 'b', lag: 2 }];
  const k = M.skapaKorning({ fro: 3, langd: M.MAX_LANGD, utanTid: true, handelser: folk.slice(), regel: { typ: 'vandning', lag: 2 } }), bas = M.D0;
  assert.deepEqual([...M.HETTA], [45 * HZ, 90 * HZ]); assert.deepEqual([...M.HETTA_AVGOR], [30 * HZ, 60 * HZ]);
  assert.equal(M.TYST_STEG, 120 * HZ, 'två minuter');
  assert.deepEqual([45 * HZ - 1, 45 * HZ, 90 * HZ - 1, 90 * HZ, 290 * HZ].map(s => M.hetta(k, s)), [1, 2, 2, 3, 3], 'ingen slutspurt som beror på en klocka');
  assert.equal(M.dragLangd(k, 2, 'd', 45 * HZ - 1), bas, 'före det blir dubbelt: som vanligt');
  assert.ok(Math.abs(M.dragLangd(k, 2, 'd', 45 * HZ) - 2 * 1.3 * bas) < 1e-12, 'dubbelt: laget under ×1,3 utöver hettan');
  assert.equal(M.dragLangd(k, 1, 'd', 45 * HZ), 2 * bas);
  assert.equal(M.dragLangd(k, 2, 'd', 90 * HZ), 3 * bas, 'tredubbelt: vändningschansen är slut, glidet tar över');
  const a = M.skapaKorning({ fro: 3, langd: M.MAX_LANGD, utanTid: true, handelser: folk.slice(), regel: { typ: 'avgorande' } });
  assert.deepEqual([30 * HZ - 1, 30 * HZ, 60 * HZ].map(s => M.hetta(a, s)), [1, 2, 3], 'den avgörande rundan blir het tidigare');
  // Ett ensamt drag efter 10 s, sedan ingenting: från ×3 glider knuten mot laget som leder och når linjen innan
  // tystnaden hinner avsluta rundan.
  const e = M.korHelt({ fro: 3, langd: M.MAX_LANGD, utanTid: true, handelser: folk.concat([{ s: 10 * HZ, t: 'd', u: 'a' }]) });
  assert.equal(e.satt, 'kant'); assert.equal(e.vinnare, 1); assert.ok(e.steg > 90 * HZ && e.steg < 10 * HZ + M.TYST_STEG, 'glidet börjar vid 90 s: ' + e.steg / HZ);
  // Tystnad (här kortad till 20 s): rundan slutar 20 s efter det sista draget, och laget som leder vinner.
  const t = M.korHelt({ fro: 3, langd: M.MAX_LANGD, utanTid: true, tyst: 20 * HZ, handelser: folk.concat([{ s: 10 * HZ, t: 'd', u: 'a' }]) });
  assert.equal(t.satt, 'tyst'); assert.equal(t.vinnare, 1); assert.equal(t.steg, 10 * HZ + 20 * HZ);
  // Ingen drar alls: knuten står på mitten (glidet flyttar den inte därifrån), oavgjort efter två minuter.
  const o = M.korHelt({ fro: 3, langd: M.MAX_LANGD, utanTid: true, handelser: folk.slice() });
  assert.equal(o.satt, 'tyst'); assert.equal(o.vinnare, 0); assert.equal(o.korning.x, 0);
  // Med tid är ingenting ändrat: slutspurten de sista 10 s och klockan.
  const m = M.skapaKorning({ fro: 3, langd: 30 * HZ, handelser: folk.slice() });
  assert.equal(M.hetta(m, 20 * HZ - 1), 1); assert.equal(M.hetta(m, 20 * HZ), 2);
  assert.equal(M.korHelt({ fro: 3, langd: 30 * HZ, handelser: folk.slice() }).satt, 'tid');
});

test('utan tid, uppmätt: jämna lag når alltid en linje inom några minuter, och vändningschansen avgör men skänker inget', () => {
  const runda = (p1, p2, n, i, regel) => M.korHelt(Object.assign(chattRunda(p1 + '#' + p2 + '#' + i, n, n, p1, p2, { langd: 400 }), { langd: M.MAX_LANGD, utanTid: true, regel }));
  // Glidet från ×3 är det som får jämna lag i mål: utan det slet 74 av 100 jämna 8 mot 8-rundor i fem minuter.
  for (const [p, n] of [[0.6, 8], [0.3, 3], [0.15, 2]]) {
    const r = Array.from({ length: 100 }, (_, i) => runda(p, p, n, i)), tid = r.map(x => x.steg / HZ).sort((a, b) => a - b);
    assert.ok(r.every(x => x.satt === 'kant'), `${n} mot ${n}: varje runda slutar över en linje`);
    assert.ok(tid[50] >= 90 && tid[50] <= 150, `${n} mot ${n}: en jämn runda tar ungefär två minuter (median ${tid[50].toFixed(0)} s)`);
    assert.ok(tid[99] <= 240, `${n} mot ${n}: ingen runda drar ut över fyra minuter (längst ${tid[99].toFixed(0)} s)`);
    const v = r.filter(x => x.vinnare === 2).length;
    assert.ok(v >= 30 && v <= 70, 'jämna lag: glidet väljer inte sida i förväg: ' + v);
  }
  const ojamn = Array.from({ length: 100 }, (_, i) => runda(0.9, 0.45, 8, i));
  assert.ok(ojamn.every(x => x.vinnare === 1 && x.steg <= 60 * HZ), 'ett lag som drar dubbelt så ofta vinner inom en minut');
  // Vändningschansen ×1,3 medan det är dubbelt (×1,5 rundan ut gav laget under 98 av 100 även mot en tredjedel fler drag).
  const andel = (p1, p2) => Array.from({ length: 100 }, (_, i) => runda(p1, p2, 8, i, { typ: 'vandning', lag: 2 })).filter(x => x.vinnare === 2).length;
  const jamnt = andel(0.6, 0.6), lite = andel(0.65, 0.6), tydligt = andel(0.75, 0.55), dubbelt = andel(0.9, 0.45);
  assert.ok(jamnt >= 90, 'lika aktiva: laget under vänder nästan alltid: ' + jamnt);
  assert.ok(lite >= 65, 'ledaren en tolftedel oftare: laget under tar de flesta: ' + lite);
  assert.ok(tydligt <= 10, 'ledaren en tredjedel oftare: ledaren vinner: laget under tog ' + tydligt);
  assert.equal(dubbelt, 0);
});

test('utan tid i bild: klockan räknar mot nästa nivå, sedan tredubbelt och glid, sedan varnar tystnaden och chatten tystnade', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraDragkamp, w = ny({ id: 'utan', dkAnmalan: 10, dkPaus: 5, dkAuto: false, dkRundor: 1 });
    dom.window.state.widgets.push(w);
    const rita = t => { const { g, text } = matDuk(); D.ritaScen(g, 360, 470, D.scen(w, t)); return text; };
    const har = (text, x) => assert.ok(text.some(r => r.includes(x)), x + ' ritades inte: ' + text.join(' | '));
    const inte = (text, x) => assert.ok(!text.some(r => r.includes(x)), x + ' ska inte ritas: ' + text.join(' | '));
    D.hantera(w, { type: 'chat', userId: 'host', comment: '!dragkamp', isHost: true, at: T0 }, T0);
    D.hantera(w, chatt(1, '1', T0 + 1), T0 + 1); D.hantera(w, chatt(2, '2', T0 + 2), T0 + 2);
    const s = D.lage(w), t1 = s.t1;
    // Lika många drag i samma steg från båda: knuten står still på mitten, och rundan har ingen klocka som slutar.
    dra(D, w, [1, 2], t1 + 500, t1 + 100000);
    const f = D.fas(w, t1 + 99000);
    assert.equal(f.fas, 'runda'); assert.equal(f.k.x, 0); assert.equal(f.spelat, 99000 - 0, 'fasen säger hur länge rundan pågått');
    const r20 = rita(t1 + 20000); har(r20, '0:25'); har(r20, 'till ×2'); inte(r20, 'DUBBELT');
    har(rita(t1 + 50000), 'DUBBELT – varje drag räknas ×2'); har(rita(t1 + 50000), 'till ×3');
    const r95 = rita(t1 + 95000); har(r95, 'TREDUBBELT – knuten glider'); har(r95, 'spelat');
    // Tystnaden: det sista draget var vid 99,5 s. En minut före slutet varnar bandet, och efter två minuter är det över.
    const sist = t1 + 99500;
    inte(rita(sist + 59000), 'Ingen drar');
    har(rita(sist + 62000), 'Ingen drar – rundan slutar om 0:5');
    assert.equal(D.fas(w, sist + 119000).fas, 'runda');
    let ts = sist + 119000; while (D.fas(w, ts).fas === 'runda') ts += 50;
    assert.ok(ts - sist <= 121000, 'två minuter efter det sista draget: ' + (ts - sist));
    const slut = D.fas(w, ts);
    assert.equal(slut.fas, 'avgjort'); assert.equal(slut.k.satt, 'tyst'); assert.equal(slut.k.vinnare, 0);
    har(rita(ts + 500), 'Chatten tystnade');
  } finally { dom.window.close(); }
});
