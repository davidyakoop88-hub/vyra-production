'use strict';
// QUIZ (quiz.js, David 2026-11-07). Proven vaktar kontraktet:
//   * gratis anmälan — alla som svarar är med, ingen gåva krävs (prototypens gåvokrav är medvetet inte byggt),
//   * bara en moderator startar en omgång, och den kan inte startas om mitt i,
//   * tidslinjen räknas från startens tidsstämpel och svar bedöms på sin egen tid — samma resultat i varje källa,
//   * ett svar per tittare och fråga (det första räknas), poängen på userId,
//   * svarsalternativens ordning är bestämd av ett frö, egna frågor tolkas säkert, och ingen text blir HTML.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const F = require(path.join(ROOT, 'widget-factory.js'));

function sida(url = 'https://vyralive.app/studio.html?overlay=1') {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url, runScripts: 'dangerously' });
  const w = dom.window;
  w.eval('var wh=function(){return ""};var render=function(){};var props=function(){return ""};var bind=function(){};var selected=null;var view="editor";'
    + 'var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})||null};');
  w.state = { widgets: [] };
  w.setInterval = () => 0;
  w.eval(fs.readFileSync(path.join(ROOT, 'spelinnehall.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'quiz.js'), 'utf8'));
  return dom;
}
let nr = 0;
// De äldre proven gäller mekaniken i en runda (paketets tre frågor), utan nytt quiz av sig självt. Rundorna och
// fortsättningen provas för sig längst ner, med fabrikens standard (ny3).
const ny = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:quiz:fragerad'), { id: 'qz-' + (++nr) + '-' + Date.now(), qzRundor: 1, qzAuto: false }, extra);
const ny3 = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:quiz:fragerad'), { id: 'qz3-' + (++nr) + '-' + Date.now() }, extra);
const T0 = 1_800_000_000_000;
const kort = f => ({ fas: f.fas, i: f.i, kvar: f.kvar });   // rund-fälten provas för sig
const chatt = (comment, at, extra = {}) => Object.assign({ type: 'chat', userId: 'u1', nickname: 'Anna', comment, at }, extra);

test('fabriken: tre designer, allmänbildning, inga gåvofält', () => {
  for (const d of ['fragerad', 'spelkort', 'quizshow']) {
    const w = F.create('catalog:vyrapaket:quiz:' + d);
    assert.equal(w.type, 'templateQuiz');
    assert.equal(w.qzDesign, d);
    assert.ok(w.x >= 0 && w.x + w.width <= 432);
    assert.ok(!Object.keys(w).some(k => /gift|gava|gåva/i.test(k)), 'gåvokrav får inte finnas');
  }
});

test('tidslinjen: fråga (20 s), rättning (6 s), nästa fråga, slut', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny();
  try {
    assert.equal(Q.fas(w, 0, T0).fas, 'vila');
    assert.deepEqual(kort(Q.fas(w, T0, T0 + 1000)), { fas: 'fraga', i: 0, kvar: 19 });
    assert.equal(Q.fas(w, T0, T0 + 21000).fas, 'svar');
    assert.equal(Q.fas(w, T0, T0 + 27000).i, 1);
    assert.equal(Q.fas(w, T0, T0 + 3 * 26000 + 1).fas, 'slut');
  } finally { dom.window.close(); }
});

test('bara en moderator startar, och inte mitt i en omgång', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny();
  try {
    assert.equal(Q.hantera(w, chatt('!quiz', T0)), null);
    assert.equal(Q.hantera(w, chatt('!quiz', T0, { isModerator: true })), 'start');
    assert.equal(Q.hantera(w, chatt('!quiz', T0 + 5000, { isModerator: true })), null, 'omstart mitt i en fråga');
  } finally { dom.window.close(); }
});

test('ett svar per tittare och fråga; svar efter fönstret räknas inte; poängen på userId', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny();
  try {
    Q.hantera(w, chatt('!quiz', T0, { isModerator: true }));
    const alt = Q.alternativ(Q.fragor(w, T0)[0], T0), ratt = 'ABC'[alt.findIndex(a => a.ratt)], fel = 'ABC'[alt.findIndex(a => !a.ratt)];
    assert.equal(Q.hantera(w, chatt(ratt, T0 + 1000)), 'svar');
    assert.equal(Q.hantera(w, chatt(fel, T0 + 2000)), 'redan', 'ett andra svar räknades');
    assert.equal(Q.hantera(w, chatt(fel, T0 + 3000, { userId: 'u2', nickname: 'Leo' })), 'svar');
    assert.equal(Q.hantera(w, chatt(ratt, T0 + 21000, { userId: 'u3', nickname: 'Sara' })), null, 'svar under rättningen räknades');
    const p = Q.poang(w, T0 + 22000);
    assert.equal(p.length, 1);
    assert.equal(p[0].uid, 'u1');
    assert.equal(p[0].p, 100);
    assert.equal(JSON.stringify(Q.poang(w, T0 + 10000)), '[]', 'poäng före rättningen');
  } finally { dom.window.close(); }
});

test('svarsordningen är bestämd av frö — två källor visar samma bokstäver, och rätt svar finns alltid', () => {
  const a = sida(), b = sida();
  try {
    const fr = a.window.VyraQuiz.PAKET.allman.fragor[0];
    for (const start of [1, T0, T0 + 7]) {
      const x = a.window.VyraQuiz.alternativ(fr, start).map(o => o.text).join(), y = b.window.VyraQuiz.alternativ(fr, start).map(o => o.text).join();
      assert.equal(x, y);
      assert.equal(a.window.VyraQuiz.alternativ(fr, start).filter(o => o.ratt).length, 1);
    }
  } finally { a.window.close(); b.window.close(); }
});

test('egna frågor: säker tolkning, och "egna" använder bara dem', () => {
  const dom = sida(), Q = dom.window.VyraQuiz;
  try {
    const e = Q.egnaFragor('Vilken färg har himlen? | Grön | Blå | Röd | B\nTrasig rad | A | B\nX | 1 | 2 | 3 | D');
    assert.equal(e.length, 1);
    assert.equal(e[0][1], 'Vilken färg har himlen?');
    assert.equal(e[0][3], 1);
    assert.equal(Q.fragor(ny({ qzPaket: 'egna', qzEgna: 'F? | a | b | c | C' })).length, 1);
    assert.equal(Q.fragor(ny({ qzPaket: 'sport' }))[0][0], 's1');
  } finally { dom.window.close(); }
});

test('renderingen: dold i OBS i vila, rättning markerar rätt svar, text blir aldrig HTML', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: '<img src=x onerror=alert(1)> | <b>a</b> | b | c | A' });
  try {
    dom.window.state.widgets.push(w);
    let box = dom.window.document.createElement('div'); box.innerHTML = dom.window.wh(w);
    assert.ok(box.querySelector('.vyra-quiz.qz-dold'), 'i vila ska quizet vara dolt i OBS');
    Q.starta(w, Date.now() - 21000);
    box = dom.window.document.createElement('div'); box.innerHTML = dom.window.wh(w);
    assert.equal(box.querySelector('[onerror]'), null);
    assert.equal(box.querySelector('.qz-rad b b'), null);
    assert.equal(box.querySelectorAll('.qz-rad.qz-ratt').length, 1);
    assert.match(box.querySelector('.qz-klocka').textContent, /RÄTTNING/);
  } finally { dom.window.close(); }
});

test('CSS: dold i vila i OBS, ingen kortram från studion', () => {
  const css = fs.readFileSync(path.join(ROOT, 'quiz.css'), 'utf8');
  assert.match(css, /\.overlay-output \.vyra-quiz\.qz-dold\{visibility:hidden\}/);
  assert.match(css, /\.widget\.vyra-quiz\{background:transparent!important/);
  assert.match(fs.readFileSync(path.join(ROOT, 'overlay-aktivering.js'), 'utf8'), /const UNDANTAG = new Set\(\[[^\]]*'templateQuiz'/);
});

test('alla inbyggda paket: unika id, tre svar, giltigt rätt-index, källa, och de svåra paketen finns', () => {
  const dom = sida(), P = dom.window.VyraQuiz.PAKET;
  try {
    const ids = new Set();
    for (const [nyckel, p] of Object.entries(P)) {
      for (const f of p.fragor) {
        assert.ok(!ids.has(f[0]), 'dubbelt id ' + f[0]); ids.add(f[0]);
        assert.ok(f[1].endsWith('?'), nyckel + ': frågan saknar frågetecken: ' + f[0]);
        assert.equal(f[2].length, 3, f[0]);
        assert.equal(new Set(f[2]).size, 3, 'två lika svar i ' + f[0]);
        assert.ok(Number.isInteger(f[3]) && f[3] >= 0 && f[3] <= 2, 'rätt-index i ' + f[0]);
        assert.ok(f[4] && f[4].length > 10, 'källa saknas i ' + f[0]);
      }
    }
    for (const k of ['allmansvar', 'sportsvar', 'gamingsvar', 'historiasvar', 'geografisvar']) assert.ok(P[k].fragor.length >= 12, k + ' ska ha minst tolv frågor');
    assert.equal(P.allman.fragor.length, 3, 'startpaketen är oförändrade');
  } finally { dom.window.close(); }
});

test('rotation: varje omgång får egen blandning, samma i alla källor, och vila behåller paketets ordning', () => {
  const a = sida(), b = sida();
  try {
    const w = ny({ qzPaket: 'allmansvar' });
    const id = f => Array.from(f, x => x[0]).join();
    const vila = a.window.VyraQuiz.fragor(w, 0), ren = a.window.VyraQuiz.PAKET.allmansvar.fragor;
    assert.equal(vila.length, 10, 'ett stort paket ger 10 frågor per omgång som standard');
    assert.equal(id(vila), id(ren.slice(0, 10)), 'utan start gäller paketets ordning');
    const x = a.window.VyraQuiz.fragor(w, T0), y = b.window.VyraQuiz.fragor(w, T0), z = a.window.VyraQuiz.fragor(w, T0 + 90_000);
    assert.equal(id(x), id(y), 'två källor med samma start ska visa samma frågor');
    assert.notEqual(id(x), id(z), 'en ny omgång ska ge en annan blandning');
    assert.equal(new Set(id(x).split(',')).size, 10, 'ingen fråga två gånger i en omgång');
    const allt = new Set();
    for (let k = 0; k < 40; k++) for (const f of a.window.VyraQuiz.fragor(w, T0 + k * 1000)) allt.add(f[0]);
    assert.ok(allt.size > 10, 'över flera omgångar ska fler än tio olika frågor dyka upp');
    assert.equal(a.window.VyraQuiz.fragor(ny({ qzPaket: 'allmansvar', qzAntal: 4 }), T0).length, 4, 'qzAntal styr antalet');
    assert.equal(a.window.VyraQuiz.fragor(ny(), T0).length, 3, 'startpaketet med tre frågor är oförändrat');
  } finally { a.window.close(); b.window.close(); }
});

// ---------- granskningen 2026-12-01 ----------
const STUDIO = 'https://vyralive.app/studio.html';
const rita = (dom, w) => { const b = dom.window.document.createElement('div'); b.innerHTML = dom.window.wh(w); return b; };
const visad = box => ({ fraga: box.querySelector('.qz-fraga').textContent, alt: [...box.querySelectorAll('.qz-rad span')].map(n => n.textContent).join('|') });
const rattBokstav = (Q, w, start) => 'ABC'[Q.alternativ(Q.fragor(w, start)[0], start).findIndex(a => a.ratt)];
const EGNA3 = 'F1? | a1 | b1 | c1 | A\nF2? | a2 | b2 | c2 | A\nF3? | a3 | b3 | c3 | A';

test('egna frågor som ändras mitt i en omgång: samma fråga visas, och den som svarat rätt får poängen', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: EGNA3 });
  try {
    dom.window.state.widgets.push(w);
    const S = Date.now() - 1000;
    assert.equal(Q.hantera(w, chatt('!quiz', S, { isModerator: true })), 'start');
    const fore = visad(rita(dom, w)), ratt = rattBokstav(Q, w, S);
    assert.equal(Q.hantera(w, chatt(ratt, S + 500)), 'svar');
    // Panelen ändras mitt i frågan: en ny rad överst (radnumren flyttas), en ny rad sist, och rätt bokstav byts överallt.
    w.qzEgna = 'Ny? | x | y | z | C\n' + EGNA3.replace(/\| A/g, '| B') + '\nF4? | a4 | b4 | c4 | A';
    assert.deepEqual(visad(rita(dom, w)), fore, 'frågan på skärmen byttes när panelen ändrades');
    assert.equal(rita(dom, w).querySelector('.qz-topprad span').textContent, 'FRÅGA 1 / 3', 'antalet frågor i omgången ändrades');
    const p = Q.poang(w, S + 21000);
    assert.equal(p.length, 1, 'den som svarade rätt fick inga poäng efter ändringen');
    assert.equal(p[0].uid, 'u1');
    assert.equal(p[0].p, 100);
    // Läget överlever en omladdning (minnet glöms, localStorage finns kvar).
    Q._lage.delete(String(w.id));
    assert.deepEqual(visad(rita(dom, w)), fore, 'efter omladdning visas en annan fråga');
    assert.equal(Q.poang(w, S + 21000).length, 1, 'efter omladdning försvann poängen');
    // Ett läge vars start sätts direkt (katalogens testadapter) använder inte en gammal låst lista.
    Q.lage(w).start = S + 90000;
    assert.equal(Q.omgang(w, S + 90000).length, 5, 'en gammal låst lista användes för en annan start');
    // Nästa omgång använder panelens nya frågor.
    Q.nollstall(w);
    assert.equal(Q.fragor(w, 0).length, 5);
  } finally { dom.window.close(); }
});

test('paketbyte mitt i en omgång: samma fråga visas, och den som svarat rätt får poängen', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'allmansvar' });
  try {
    dom.window.state.widgets.push(w);
    const S = Date.now() - 1000;
    assert.equal(Q.hantera(w, chatt('!quiz', S, { isModerator: true })), 'start');
    const fore = visad(rita(dom, w)), ratt = rattBokstav(Q, w, S);
    assert.equal(Q.hantera(w, chatt(ratt, S + 500)), 'svar');
    Object.assign(w, { qzPaket: 'egna', qzEgna: 'Ny? | x | y | z | C', qzAntal: 2 });
    assert.deepEqual(visad(rita(dom, w)), fore, 'frågan på skärmen byttes vid paketbytet');
    assert.equal(Q.fas(w, S, S + 30000).fas, 'fraga', 'omgången tog slut för att det nya paketet var kortare');
    const p = Q.poang(w, S + 21000);
    assert.equal(p.length, 1, 'poängen försvann vid paketbytet');
    assert.equal(p[0].p, 100);
  } finally { dom.window.close(); }
});

test('två OBS-källor med samma !quiz visar samma fråga', () => {
  const a = sida(), b = sida();
  try {
    const S = Date.now() - 1000, wa = ny({ qzPaket: 'allmansvar' }), wb = Object.assign({}, wa);
    a.window.state.widgets.push(wa); b.window.state.widgets.push(wb);
    a.window.VyraQuiz.hantera(wa, chatt('!quiz', S, { isModerator: true }));
    b.window.VyraQuiz.hantera(wb, chatt('!quiz', S, { isModerator: true }));
    assert.deepEqual(visad(rita(a, wa)), visad(rita(b, wb)));
  } finally { a.window.close(); b.window.close(); }
});

// 2026-12-14, uppmätt på skrivbordskedjan: VYRA Desktops rader bär ingen `at`, så studion och OBS-källan tog var sin
// klocka och startade 3,6 s isär — och visade olika första fråga. Samma rad har samma nyckel i varje källa.
test('studion och OBS visar samma fråga fast samma !quiz-rad kom fram vid olika tider', () => {
  const a = sida(), b = sida();
  try {
    for (const nyckel of [{ id: 1797269167239 }, { eventKey: 'tt-chat-abc' }]) {
      const S = Date.now() - 4000, wa = ny({ qzPaket: 'allman' }), wb = Object.assign({}, wa);
      a.window.state.widgets.push(wa); b.window.state.widgets.push(wb);
      a.window.VyraQuiz.hantera(wa, chatt('!quiz', S + 3626, Object.assign({ isModerator: true }, nyckel)));
      b.window.VyraQuiz.hantera(wb, chatt('!quiz', S, Object.assign({ isModerator: true }, nyckel)));
      assert.equal(a.window.VyraQuiz.lage(wa).fragor.map(f => f[0]).join(), b.window.VyraQuiz.lage(wb).fragor.map(f => f[0]).join());
      assert.deepEqual(visad(rita(a, wa)), visad(rita(b, wb)));
    }
  } finally { a.window.close(); b.window.close(); }
});

test('egna frågor utan giltiga rader: !quiz startar ingen omgång', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: 'bara skräp\nF | a | b' });
  try {
    assert.equal(Q.hantera(w, chatt('!quiz', T0, { isModerator: true })), null, 'en tom omgång startades');
    assert.equal(Q.lage(w).start, 0);
    assert.equal(Q.fas(w, Q.lage(w).start, T0 + 1).fas, 'vila');
  } finally { dom.window.close(); }
});

test('"Inga frågor ännu" visas i studion men aldrig i OBS', () => {
  const obs = sida(), studio = sida(STUDIO), w = ny({ qzPaket: 'egna', qzEgna: '' });
  try {
    obs.window.state.widgets.push(w);
    assert.doesNotMatch(rita(obs, w).textContent, /Inga frågor|Välj ett paket|panelen/, 'studiotexten syns i OBS i vila');
    obs.window.VyraQuiz.lage(w).start = Date.now() - 1000;   // ett gammalt sparat läge med en startad tom omgång
    const box = rita(obs, w);
    assert.doesNotMatch(box.textContent, /Inga frågor|Välj ett paket|panelen/, 'studiotexten syns i OBS efter start');
    assert.ok(box.querySelector('.vyra-quiz.qz-dold'), 'ett quiz utan frågor ska vara dolt i OBS');
    studio.window.state.widgets.push(w);
    const t = rita(studio, w).textContent;
    assert.match(t, /Inga frågor ännu/);
    assert.match(t, /Välj ett paket eller skriv egna frågor i panelen/);
  } finally { obs.window.close(); studio.window.close(); }
});

const panel = (dom, w) => { dom.window.state.widgets.push(w); dom.window.selected = w.id; const b = dom.window.document.createElement('div'); b.innerHTML = dom.window.props(); return b; };

test('panelen visar vilka egna rader som hoppades över och varför', () => {
  const dom = sida(STUDIO);
  try {
    const text = ['Bra? | a | b | c | A', 'Trasig rad | bara | två', 'F? | a | b | c | D', 'F? | a |  | c | B', 'F? | Ja | ja | Nej | A', '', 'Bra igen? | d | e | f | c'].join('\n');
    const b = panel(dom, ny({ qzPaket: 'egna', qzEgna: text }));
    const t = b.textContent.replace(/\s+/g, ' ');
    assert.match(t, /2 frågor i omgången/);
    assert.match(t, /Rad 2: ska ha 5 delar: Fråga \| A \| B \| C \| rätt bokstav/);
    assert.match(t, /Rad 3: rätt svar ska vara A, B eller C/);
    assert.match(t, /Rad 4: tomt svar/);
    assert.match(t, /Rad 5: två likadana svar/);
    assert.doesNotMatch(t, /Rad (1|6|7):/, 'giltiga och tomma rader ska inte listas');
    const manga = Array.from({ length: 9 }, (_, i) => 'Trasig ' + i).join('\n');
    const t2 = panel(dom, ny({ qzPaket: 'egna', qzEgna: manga })).textContent.replace(/\s+/g, ' ');
    assert.equal((t2.match(/Rad \d+:/g) || []).length, 4, 'högst fyra rader listas');
    assert.match(t2, /och 5 till/);
    assert.doesNotMatch(panel(dom, ny({ qzPaket: 'egna', qzEgna: 'Bra? | a | b | c | A' })).textContent, /hoppades över/i);
  } finally { dom.window.close(); }
});

test('egna frågor: två likadana svar avvisas, som i paketen', () => {
  const dom = sida(), Q = dom.window.VyraQuiz;
  try {
    assert.equal(Q.egnaFragor('F? | Ja | Ja | Nej | A').length, 0);
    assert.equal(Q.egnaFragor('F? | Ja |  ja  | Nej | A').length, 0, 'skiftläge och mellanslag ska inte göra två svar olika');
    assert.equal(Q.egnaFragor('F? | Ja | Nej | Kanske | A').length, 1);
  } finally { dom.window.close(); }
});

test('egna frågor: radbrytningar med bara CR, CRLF och LF fungerar', () => {
  const dom = sida(), Q = dom.window.VyraQuiz;
  try {
    assert.equal(Q.egnaFragor('F1? | a | b | c | A\rF2? | d | e | f | C').length, 2);
    assert.equal(Q.egnaFragor('F1? | a | b | c | A\r\nF2? | d | e | f | C\r\n').length, 2);
    assert.equal(Q.egnaFragor('F1? | a | b | c | A\nF2? | d | e | f | C').length, 2);
  } finally { dom.window.close(); }
});

test('egna frågor: rätt bokstav i gemener godtas, tomma svar avvisas', () => {
  const dom = sida(), Q = dom.window.VyraQuiz;
  try {
    assert.equal(Q.egnaFragor('F? | a | b | c | b')[0][3], 1);
    assert.equal(Q.egnaFragor('F? | a | b | c | c')[0][3], 2);
    for (const rad of ['F? |  | b | c | A', 'F? | a |  | c | A', 'F? | a | b |  | A', ' | a | b | c | A']) assert.equal(Q.egnaFragor(rad).length, 0, rad);
  } finally { dom.window.close(); }
});

const ELAK = '<img src=x onerror=window.__x=1>';
test('tittarnamn blir aldrig HTML: "Leder" och slutställningen', () => {
  const dom = sida(), Q = dom.window.VyraQuiz;
  try {
    const w = ny({ qzPaket: 'egna', qzEgna: 'F? | a | b | c | A\nG? | d | e | f | A' });
    dom.window.state.widgets.push(w);
    const S = Date.now() - 22000;                               // fråga 1 rättas
    Q.hantera(w, chatt('!quiz', S, { isModerator: true }));
    Q.hantera(w, chatt(rattBokstav(Q, w, S), S + 500, { nickname: ELAK }));
    // Under rättningen står topp 3 under svaren (förut: "Leder").
    let box = rita(dom, w);
    assert.ok(box.querySelector('.qz-topp li'), 'ingen topplista visades — provet mäter ingenting');
    assert.equal(box.querySelector('.qz-topp img, [onerror]'), null, 'namnet i topplistan blev HTML');
    assert.equal(box.querySelector('.qz-topp li span').textContent, ELAK);
    // Under nästa fråga står ledaren i "Leder".
    const S1 = Date.now() - 27000, u = ny({ qzPaket: 'egna', qzEgna: 'F? | a | b | c | A\nG? | d | e | f | A' });
    dom.window.state.widgets.push(u);
    Q.hantera(u, chatt('!quiz', S1, { isModerator: true }));
    Q.hantera(u, chatt(rattBokstav(Q, u, S1), S1 + 500, { nickname: ELAK }));
    box = rita(dom, u);
    assert.ok(box.querySelector('.qz-ledare'), 'ingen ledare visades — provet mäter ingenting');
    assert.equal(box.querySelector('.qz-ledare img, [onerror]'), null, 'namnet i "Leder" blev HTML');
    assert.match(box.querySelector('.qz-ledare').textContent, /<img src=x/);
    const v = ny({ qzPaket: 'egna', qzEgna: 'F? | a | b | c | A' }), S2 = Date.now() - 30000;   // en fråga, omgången är slut
    dom.window.state.widgets.push(v);
    Q.hantera(v, chatt('!quiz', S2, { isModerator: true }));
    Q.hantera(v, chatt(rattBokstav(Q, v, S2), S2 + 500, { nickname: ELAK }));
    box = rita(dom, v);
    assert.ok(box.querySelector('.qz-topp li'), 'ingen slutställning visades — provet mäter ingenting');
    assert.equal(box.querySelector('.qz-topp img, [onerror]'), null, 'namnet i slutställningen blev HTML');
    assert.equal(box.querySelector('.qz-topp li span').textContent, ELAK);
  } finally { dom.window.close(); }
});

test('panelens textruta: egna frågor blir aldrig HTML', () => {
  const dom = sida(STUDIO);
  try {
    const elak = '</textarea>' + ELAK;
    const b = panel(dom, ny({ qzPaket: 'egna', qzEgna: elak }));
    assert.equal(b.querySelector('[onerror]'), null, 'textrutans innehåll bröt sig ut');
    assert.equal(b.querySelector('#qzEgna').value, elak);
  } finally { dom.window.close(); }
});

test('en dold widget ignorerar chatten', () => {
  const dom = sida(), Q = dom.window.VyraQuiz;
  try {
    const dold = ny({ hidden: true }), synlig = ny();
    dom.window.state.widgets.push(dold, synlig);
    dom.window.dispatchEvent(new dom.window.CustomEvent('vyra-live-event', { detail: chatt('!quiz', Date.now(), { isModerator: true }) }));
    assert.ok(Q.lage(synlig).start > 0, 'den synliga startade inte — provet mäter ingenting');
    assert.equal(Q.lage(dold).start, 0, 'den dolda widgeten startade en omgång');
  } finally { dom.window.close(); }
});

// 2026-12-14: VYRA Desktops rader har timestamp som tal och ingen `at`. Date.parse(tal) är NaN, så en gammal !quiz ur
// historiken släpptes igenom när OBS-källan laddades om, och startade ett eget quiz där.
test('skrivbordsrader: gammal !quiz ur historiken startar inget, en färsk startar på radens tid', () => {
  const dom = sida(), Q = dom.window.VyraQuiz;
  try {
    const w = ny();
    dom.window.state.widgets.push(w);
    const skicka = d => dom.window.dispatchEvent(new dom.window.CustomEvent('vyra-live-event', { detail: d }));
    const gammal = Date.now() - 3 * 3600000;
    skicka({ type: 'chatcommand', id: gammal, timestamp: gammal, name: '!quiz', comment: '!quiz', userId: 'm', isModerator: true });
    assert.equal(Q.lage(w).start, 0, 'en flera timmar gammal !quiz startade quizet');
    const farsk = Date.now() - 2000;
    skicka({ type: 'chatcommand', id: farsk, timestamp: farsk, name: '!quiz', comment: '!quiz', userId: 'm', isModerator: true });
    assert.equal(Q.lage(w).start, farsk, 'omgången startade inte på radens egen tid');
  } finally { dom.window.close(); }
});

// ---------- !nästa och !lösning (David 2026-12-01) ----------
// Värd och moderatorer styr quizet i chatten med samma ord som Ordjakten. Hoppen räknas ur händelsens egen `at`,
// så två OBS-källor som får samma händelser hamnar på samma fas och fråga. s.start ändras aldrig.
const MOD = { isModerator: true };
const EGNA_HOPP = 'F1? | a1 | b1 | c1 | A\nF2? | a2 | b2 | c2 | A\nF3? | a3 | b3 | c3 | A';
const rattI = (Q, w, start, i) => 'ABC'[Q.alternativ(Q.omgang(w, start)[i], start).findIndex(a => a.ratt)];
const felI = (Q, w, start, i) => 'ABC'[Q.alternativ(Q.omgang(w, start)[i], start).findIndex(a => !a.ratt)];
const fasen = (Q, w, nu) => { const f = Q.fas(w, Q.lage(w).start, nu); return f.fas + ':' + f.i; };

test('!nästa och !lösning från en tittare gör ingenting', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: EGNA_HOPP });
  try {
    Q.hantera(w, chatt('!quiz', T0, MOD));
    for (const ord of ['!nästa', '!lösning', '!next', '!solution', 'nasta', 'losning']) assert.equal(Q.hantera(w, chatt(ord, T0 + 2000)), null, ord);
    assert.equal(fasen(Q, w, T0 + 2000), 'fraga:0');
    assert.equal(Q.lage(w).start, T0);
  } finally { dom.window.close(); }
});

test('!nästa under svarsfasen: nästa fråga direkt, den överhoppade frågan ger inga poäng', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: EGNA_HOPP });
  try {
    Q.hantera(w, chatt('!quiz', T0, MOD));
    assert.equal(Q.hantera(w, chatt(rattI(Q, w, T0, 0), T0 + 1000)), 'svar');
    assert.equal(Q.hantera(w, chatt('!nästa', T0 + 5000, MOD)), 'nasta');
    assert.deepEqual(kort(Q.fas(w, T0, T0 + 5000)), { fas: 'fraga', i: 1, kvar: 20 }, 'nästa fråga visades inte direkt med full tid');
    assert.equal(Q.lage(w).start, T0, 's.start får aldrig ändras');
    assert.equal(fasen(Q, w, T0 + 5000 + 26000), 'fraga:2', 'tidslinjen fortsätter inte från hoppet');
    assert.equal(JSON.stringify(Q.poang(w, T0 + 5000 + 21000)), '[]', 'den överhoppade frågan gav poäng');
    assert.equal(JSON.stringify(Q.poang(w, T0 + 600000)), '[]', 'den överhoppade frågan gav poäng i slutställningen');
    // Ett svar efter hoppet gäller den nya frågan.
    assert.equal(Q.hantera(w, chatt(rattI(Q, w, T0, 1), T0 + 6000)), 'svar');
    assert.equal(Q.poang(w, T0 + 5000 + 21000)[0].p, 100);
  } finally { dom.window.close(); }
});

test('!nästa under rättningsfasen: nästa fråga, och den rättade frågans poäng står kvar', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: EGNA_HOPP });
  try {
    Q.hantera(w, chatt('!quiz', T0, MOD));
    Q.hantera(w, chatt(rattI(Q, w, T0, 0), T0 + 1000));
    assert.equal(fasen(Q, w, T0 + 22000), 'svar:0');
    assert.equal(Q.hantera(w, chatt('!nästa', T0 + 22000, { isHost: true })), 'nasta', 'värden ska kunna skriva !nästa');
    assert.deepEqual(kort(Q.fas(w, T0, T0 + 22000)), { fas: 'fraga', i: 1, kvar: 20 });
    const p = Q.poang(w, T0 + 22000);
    assert.equal(p.length, 1, 'poängen för den rättade frågan försvann');
    assert.equal(p[0].p, 100);
  } finally { dom.window.close(); }
});

test('!nästa på sista frågan ger slutställningen; i vila och slutställning gör kommandona ingenting', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: 'F1? | a | b | c | A\nF2? | d | e | f | B' });
  try {
    assert.equal(Q.hantera(w, chatt('!nästa', T0 - 5000, MOD)), null, '!nästa i vila');
    assert.equal(Q.hantera(w, chatt('!lösning', T0 - 4000, MOD)), null, '!lösning i vila');
    Q.hantera(w, chatt('!quiz', T0, MOD));
    assert.equal(Q.hantera(w, chatt('!next', T0 + 1000, MOD)), 'nasta');
    assert.equal(fasen(Q, w, T0 + 1000), 'fraga:1');
    assert.equal(Q.hantera(w, chatt(rattI(Q, w, T0, 1), T0 + 2000)), 'svar');
    assert.equal(Q.hantera(w, chatt('!NASTA', T0 + 3000, MOD)), 'nasta');
    assert.equal(Q.fas(w, T0, T0 + 3000).fas, 'slut', 'sista frågan gav inte slutställningen');
    assert.equal(JSON.stringify(Q.poang(w, T0 + 3000)), '[]', 'en överhoppad sista fråga gav poäng');
    const skift = Q.lage(w).skift;
    assert.equal(Q.hantera(w, chatt('!nästa', T0 + 4000, MOD)), null, '!nästa i slutställningen');
    assert.equal(Q.hantera(w, chatt('!lösning', T0 + 4000, MOD)), null, '!lösning i slutställningen');
    assert.equal(Q.lage(w).skift, skift);
    // Slutställningen gör att en ny omgång kan startas, och den nollställer hoppen.
    assert.equal(Q.hantera(w, chatt('!quiz', T0 + 5000, MOD)), 'start');
    assert.equal(Q.lage(w).skift, 0);
    assert.deepEqual([...Q.lage(w).hoppade], []);
    assert.equal(fasen(Q, w, T0 + 6000), 'fraga:0');
  } finally { dom.window.close(); }
});

test('!lösning under svarsfasen: rättningen direkt, ett svar före ger poäng, ett svar efter tas inte emot', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: EGNA_HOPP });
  try {
    Q.hantera(w, chatt('!quiz', T0, MOD));
    Q.hantera(w, chatt(rattI(Q, w, T0, 0), T0 + 1000));
    assert.equal(Q.hantera(w, chatt('!lösning', T0 + 3000, MOD)), 'losning');
    assert.equal(fasen(Q, w, T0 + 3000), 'svar:0', 'rättningen visades inte direkt');
    assert.equal(Q.hantera(w, chatt(rattI(Q, w, T0, 0), T0 + 3500, { userId: 'u2', nickname: 'Leo' })), null, 'ett svar efter !lösning togs emot');
    const p = Q.poang(w, T0 + 3000);
    assert.equal(p.length, 1);
    assert.equal(p[0].uid, 'u1');
    const skift = Q.lage(w).skift;
    assert.equal(Q.hantera(w, chatt('!lösning', T0 + 4000, MOD)), null, '!lösning i rättningsfasen ska inte göra något');
    assert.equal(Q.lage(w).skift, skift);
    assert.equal(fasen(Q, w, T0 + 3000 + 5999), 'svar:0', 'pausen efter rättningen kortades');
    assert.equal(fasen(Q, w, T0 + 3000 + 6000), 'fraga:1', 'nästa fråga kom inte efter pausen');
  } finally { dom.window.close(); }
});

test('hopp: två OBS-källor med samma händelser hamnar på samma fas och fråga, oavsett när de tar emot dem', () => {
  const a = sida(), b = sida();
  try {
    const wa = ny({ qzPaket: 'allmansvar' }), wb = Object.assign({}, wa);
    const handelser = [chatt('!quiz', T0, MOD), chatt('B', T0 + 1500), chatt('!nästa', T0 + 4000, MOD), chatt('A', T0 + 4200, { userId: 'u2' }),
      chatt('!lösning', T0 + 9000, MOD), chatt('!nästa', T0 + 11000, MOD), chatt('C', T0 + 11500, { userId: 'u3' })];
    for (const e of handelser) a.window.VyraQuiz.hantera(wa, e, T0 + 7);
    for (const e of handelser) b.window.VyraQuiz.hantera(wb, e, T0 + 99999);   // källa B får dem mycket senare
    for (const nu of [T0 + 11000, T0 + 20000, T0 + 40000, T0 + 120000]) {
      assert.equal(fasen(a.window.VyraQuiz, wa, nu), fasen(b.window.VyraQuiz, wb, nu), 'olika fas vid ' + (nu - T0));
      assert.equal(JSON.stringify(a.window.VyraQuiz.poang(wa, nu)), JSON.stringify(b.window.VyraQuiz.poang(wb, nu)));
    }
    assert.equal(fasen(a.window.VyraQuiz, wa, T0 + 11000), 'fraga:2');
  } finally { a.window.close(); b.window.close(); }
});

test('hopp: låset gäller efter ett hopp, och hoppen överlever en omladdning', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny({ qzPaket: 'egna', qzEgna: EGNA_HOPP });
  try {
    dom.window.state.widgets.push(w);
    const S = Date.now() - 3000;
    Q.hantera(w, chatt('!quiz', S, MOD));
    Q.hantera(w, chatt(rattI(Q, w, S, 0), S + 500));
    Q.hantera(w, chatt('!nästa', S + 1000, MOD));
    const fore = visad(rita(dom, w));
    assert.equal(fore.fraga, Q.omgang(w, S)[1][1], 'studion visar inte fråga 2 efter !nästa');
    assert.equal(rita(dom, w).querySelector('.qz-topprad span').textContent, 'FRÅGA 2 / 3');
    w.qzEgna = 'Ny? | x | y | z | C\n' + EGNA_HOPP.replace(/\| A/g, '| B');
    assert.deepEqual(visad(rita(dom, w)), fore, 'frågan byttes när panelen ändrades efter ett hopp');
    assert.equal(Q.omgang(w, S).length, 3);
    Q._lage.delete(String(w.id));
    assert.deepEqual(visad(rita(dom, w)), fore, 'efter omladdning glömdes hoppet');
    assert.deepEqual([...Q.lage(w).hoppade], [0]);
    assert.equal(Q.lage(w).start, S);
    assert.deepEqual(kort(Q.fas(w, S + 1, S + 1001)), { fas: 'fraga', i: 0, kvar: 19 }, 'förskjutningen gäller bara den start den hör till');
    Q.nollstall(w);
    assert.equal(Q.lage(w).skift, 0);
    assert.deepEqual([...Q.lage(w).hoppade], []);
  } finally { dom.window.close(); }
});

test('panelen förklarar !nästa och !lösning där !quiz förklaras', () => {
  const dom = sida(STUDIO);
  try {
    const t = panel(dom, ny()).textContent.replace(/\s+/g, ' ');
    assert.match(t, /!quiz[^.]*\.[^]*!nästa[^]*!lösning/);
    assert.match(t, /!nästa/);
    assert.match(t, /!lösning/);
  } finally { dom.window.close(); }
});

// ---------- formatinstruktionen för egna frågor ----------
test('panelen visar formatet för egna frågor före textrutan, med två exempelrader', () => {
  const dom = sida(STUDIO);
  try {
    const b = panel(dom, ny({ qzPaket: 'egna' }));
    const hjalp = b.querySelector('.qz-format');
    assert.ok(hjalp, 'formatinstruktionen saknas');
    const ta = b.querySelector('#qzEgna');
    assert.ok(hjalp.compareDocumentPosition(ta) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, 'instruktionen ska stå före textrutan');
    const t = hjalp.textContent.replace(/\s+/g, ' ');
    assert.match(t, /En fråga per rad: Fråga \| svar A \| svar B \| svar C \| rätt bokstav/);
    const ex = [...hjalp.querySelectorAll('code')].map(c => c.textContent);
    assert.deepEqual(ex, ['Vilken färg har himlen? | Grön | Blå | Röd | B', 'Hur många ben har en spindel? | 6 | 8 | 10 | B']);
    for (const rad of ex) assert.equal(dom.window.VyraQuiz.egnaFragor(rad).length, 1, 'exemplet är självt ingen giltig fråga: ' + rad);
    assert.match(t, /tre olika svar/i);
    assert.match(t, /A, B eller C/);
    assert.match(t, /Egna frågor/);
    // Exemplen står en gång, i formatrutan — inte en gång till som platshållare (granskningen 2026-12-04).
    assert.equal(ta.getAttribute('placeholder'), null);
    assert.doesNotMatch(b.textContent, /Innehåll \d/, 'innehållsfilens interna version ska inte synas');
    // Instruktionen syns oavsett vilket paket som är valt.
    assert.ok(panel(dom, ny({ qzPaket: 'sport' })).querySelector('.qz-format'));
  } finally { dom.window.close(); }
});

test('formatinstruktionens siffror är desamma som granskaEgna använder', () => {
  const dom = sida(STUDIO), Q = dom.window.VyraQuiz;
  try {
    const G = Q.GRANSER;
    assert.ok(G && G.fraga && G.svar && G.antal, 'gränserna ska vara namngivna och exponerade');
    assert.deepEqual([G.fraga, G.svar, G.antal], [140, 60, 50]);
    const t = panel(dom, ny({ qzPaket: 'egna' })).querySelector('.qz-format').textContent.replace(/\s+/g, ' ');
    assert.match(t, new RegExp('frågan högst ' + G.fraga + ' tecken'));
    assert.match(t, new RegExp('varje svar högst ' + G.svar + '\\b'));
    assert.match(t, new RegExp('högst ' + G.antal + ' frågor'));
    // Och koden gör det texten säger.
    const lang = 'x'.repeat(G.fraga + 20) + ' | ' + 'y'.repeat(G.svar + 9) + ' | b | c | A';
    const f = Q.egnaFragor(lang)[0];
    assert.equal(f[1].length, G.fraga);
    assert.equal(f[2][0].length, G.svar);
    const manga = Array.from({ length: G.antal + 3 }, (_, i) => 'F' + i + '? | a | b | c | A').join('\n');
    const g = Q.granskaEgna(manga);
    assert.equal(g.fragor.length, G.antal);
    assert.equal(g.over, 3);
  } finally { dom.window.close(); }
});

test('panelen säger att egna frågor blandas i ny ordning varje omgång (det gör de: rotationen gäller även egna)', () => {
  const dom = sida(STUDIO), Q = dom.window.VyraQuiz;
  try {
    const w = ny({ qzPaket: 'egna', qzEgna: EGNA_HOPP });
    assert.notEqual(Q.fragor(w, T0).map(f => f[0]).join(), Q.fragor(w, 0).map(f => f[0]).join(), 'egna frågor blandas inte längre — ändra texten');
    assert.match(panel(dom, w).textContent.replace(/\s+/g, ' '), /3 frågor i omgången\. De blandas i en ny ordning varje omgång\./);
  } finally { dom.window.close(); }
});

// ---------- TRE RUNDOR (David 2026-12-11: "spelet tar slut snabbt … folk ska stanna") ----------
const ratt = (Q, w, start, i) => 'ABC'[Q.alternativ(Q.omgang(w, start)[i], start).findIndex(a => a.ratt)];
const fel = (Q, w, start, i) => 'ABC'[Q.alternativ(Q.omgang(w, start)[i], start).findIndex(a => !a.ratt)];
const VARV = 26000;

test('rundorna: fabriken ger tre rundor om fem, lätta frågor först och sedan det svåra paketet i samma ämne', () => {
  const dom = sida(), Q = dom.window.VyraQuiz;
  try {
    const f = F.create('catalog:vyrapaket:quiz:fragerad');
    assert.deepEqual([f.qzRundor, f.qzPerRunda, f.qzAuto], [3, 5, true]);
    const pl = Q.plan(ny3(), T0), latta = Q.PAKET.allman.fragor.map(x => x[0]), svara = new Set(Q.PAKET.allmansvar.fragor.map(x => x[0]));
    assert.deepEqual([...pl.rundor], [5, 5, 5]); assert.equal(pl.svarare, true);
    assert.deepEqual(pl.fragor.slice(0, 3).map(x => x[0]).sort(), latta.slice().sort(), 'runda 1 börjar med paketets lätta frågor');
    assert.ok(pl.fragor.slice(3).every(x => svara.has(x[0])), 'resten kommer ur Allmänbildning · svår');
    assert.equal(new Set(pl.fragor.map(x => x[0])).size, 15, 'ingen fråga två gånger i samma quiz');
    // Ett svårt paket utan lätt syster: tre rundor ur det, inget "svårare".
    const h = Q.plan(ny3({ qzPaket: 'historiasvar' }), T0);
    assert.deepEqual([...h.rundor], [5, 5, 5]); assert.equal(h.svarare, false);
    // Färre frågor per runda, egna frågor i tre delar, och för få egna för tre rundor.
    assert.deepEqual([...Q.plan(ny3({ qzPerRunda: 3 }), T0).rundor], [3, 3, 3]);
    const sju = Array.from({ length: 7 }, (_, k) => `F${k}? | a | b | c | A`).join('\n');
    assert.deepEqual([...Q.plan(ny3({ qzPaket: 'egna', qzEgna: sju }), T0).rundor], [2, 2, 3]);
    assert.deepEqual([...Q.plan(ny3({ qzPaket: 'egna', qzEgna: 'F? | a | b | c | A\nG? | a | b | c | A' }), T0).rundor], [2]);
    // En runda som förut.
    assert.deepEqual([...Q.plan(ny3({ qzRundor: 1 }), T0).rundor], [3]);
    // Ett quiz som sparats före rundorna (inget qzRundor) får tre rundor.
    const gammal = ny3(); delete gammal.qzRundor; delete gammal.qzPerRunda; delete gammal.qzAuto;
    assert.deepEqual([...Q.plan(gammal, T0).rundor], [5, 5, 5]);
  } finally { dom.window.close(); }
});

test('rundorna: tidslinjen har mellanställning före runda 2 och finalen, och quizet tar knappt sju minuter', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny3();
  try {
    const T = Q.tidslinje(w, T0);
    assert.equal(T.off[5], 5 * VARV + Q.MELLAN_MS); assert.equal(T.off[10], 10 * VARV + 2 * Q.MELLAN_MS);
    assert.equal(T.total, 15 * VARV + 2 * Q.MELLAN_MS); assert.equal(T.total, 410000, '6 min 50 s – förut 78 s');
    const f = (ms) => Q.fas(w, T0, T0 + ms);
    assert.deepEqual([f(1000).fas, f(1000).runda, f(1000).nr, f(1000).storlek], ['fraga', 0, 0, 5]);
    assert.deepEqual([f(5 * VARV + 1000).fas, f(5 * VARV + 1000).i, f(5 * VARV + 1000).runda, f(5 * VARV + 1000).kvar], ['mellan', 5, 1, 9]);
    assert.deepEqual([f(T.off[5] + 500).fas, f(T.off[5] + 500).nr, f(T.off[5] + 500).kvar], ['fraga', 0, 20]);
    assert.deepEqual([f(T.off[10] - 1).fas, f(T.off[10] - 1).runda], ['mellan', 2]);
    assert.deepEqual([f(T.off[14] + 21000).fas, f(T.off[14] + 21000).i], ['svar', 14]);
    assert.equal(f(T.total).fas, 'slut');
    // Mellanställningen tar inga svar, och !quiz kan inte starta om mitt i den.
    Q.hantera(w, chatt('!quiz', T0, { isModerator: true }));
    assert.equal(Q.hantera(w, chatt('A', T0 + 5 * VARV + 2000)), null);
    assert.equal(Q.hantera(w, chatt('!quiz', T0 + 5 * VARV + 2000, { isModerator: true })), null);
  } finally { dom.window.close(); }
});

test('rundorna: finalen ger dubbla poäng', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny3({ qzPerRunda: 2 });
  try {
    Q.hantera(w, chatt('!quiz', T0, { isModerator: true }));
    const T = Q.tidslinje(w, T0);
    assert.deepEqual([...T.pl.rundor], [2, 2, 2]);
    Q.hantera(w, chatt(ratt(Q, w, T0, 0), T0 + 1000));
    Q.hantera(w, chatt(ratt(Q, w, T0, 2), T0 + T.off[2] + 1000));
    Q.hantera(w, chatt(ratt(Q, w, T0, 4), T0 + T.off[4] + 1000));
    assert.deepEqual([...Q.poang(w, T0 + T.total).map(x => x.p)], [100 + 100 + 2 * 100]);
  } finally { dom.window.close(); }
});

test('rundorna i bild: rubriken säger rundan, rättningen visar topp 3 med pilar, mellan rundorna topp 5', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny3({ qzPerRunda: 3 });
  try {
    dom.window.state.widgets.push(w);
    const T = Q.tidslinje(w, 1), nu = Date.now();
    // Starten väljs så att "nu" hamnar i rättningen av fråga 3 (sista frågan i runda 1).
    const S = nu - (T.off[2] + 22000);
    Q.hantera(w, chatt('!quiz', S, { isModerator: true }));
    const svara = (i, uid, namn, ok) => Q.hantera(w, chatt((ok ? ratt : fel)(Q, w, S, i), S + Q.tidslinje(w, S).off[i] + 1000, { userId: uid, nickname: namn }));
    svara(0, 'a', 'Anna', true); svara(0, 'b', 'Bo', false);
    svara(1, 'a', 'Anna', false); svara(1, 'b', 'Bo', true);
    svara(2, 'a', 'Anna', false); svara(2, 'b', 'Bo', true); svara(2, 'c', 'Cilla', true);
    let box = rita(dom, w);
    assert.equal(box.querySelector('.qz-topprad span').textContent, 'RUNDA 1 · FRÅGA 3 / 3');
    const rader = [...box.querySelectorAll('.qz-topp li')].map(li => li.querySelector('span').textContent + (li.querySelector('.qz-upp') ? '▲' : li.querySelector('.qz-ner') ? '▼' : ''));
    assert.deepEqual(rader, ['Bo▲', 'Anna▼', 'Cilla▲'], 'Bo gick om Anna, Cilla är ny på listan');
    // Mellanställningen före runda 2.
    const m = Date.now(); Q.lage(w).skift = (m - S) < Q.tidslinje(w, S).off[3] - 5000 ? Q.tidslinje(w, S).off[3] - 5000 - (m - S) : 0;
    box = rita(dom, w);
    assert.equal(box.querySelector('.qz-fraga').textContent, 'Efter runda 1');
    assert.equal(box.querySelectorAll('.qz-topp li').length, 3);
    assert.equal(box.querySelector('.qz-nasta').textContent, 'Runda 2: svårare frågor');
    assert.match(box.querySelector('.qz-klocka').textContent, /^RUNDA 2 OM \d+ S$/);
    // Finalen.
    Q.lage(w).skift = Q.tidslinje(w, S).off[6] + 1000 - (Date.now() - S);
    box = rita(dom, w);
    assert.equal(box.querySelector('.qz-topprad span').textContent, 'FINAL · FRÅGA 1 / 3');
    assert.ok(box.querySelector('.vyra-quiz').classList.contains('qz-final'));
    assert.match(box.querySelector('.qz-tips').textContent, /dubbla poäng/);
    Q.lage(w).skift = Q.tidslinje(w, S).off[6] - 3000 - (Date.now() - S);
    assert.equal(rita(dom, w).querySelector('.qz-nasta').textContent, 'Finalen: dubbla poäng på varje fråga');
  } finally { dom.window.close(); }
});

test('rundorna: !nästa i slutet av en runda går till mellanställningen, och därifrån till rundans första fråga', () => {
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny3({ qzPerRunda: 2 });
  try {
    Q.hantera(w, chatt('!quiz', T0, { isModerator: true }));
    const T = Q.tidslinje(w, T0), mod = { isModerator: true };
    const at1 = T0 + T.off[1] + 21000;                    // rättningen av runda 1:s sista fråga
    assert.equal(Q.hantera(w, chatt('!nästa', at1, mod)), 'nasta');
    assert.deepEqual([Q.fas(w, T0, at1).fas, Q.fas(w, T0, at1).i, Q.fas(w, T0, at1).kvar], ['mellan', 2, 10]);
    assert.equal(Q.hantera(w, chatt('!nästa', at1 + 1000, mod)), 'nasta');
    assert.deepEqual(kort(Q.fas(w, T0, at1 + 1000)), { fas: 'fraga', i: 2, kvar: 20 });
    assert.deepEqual([...Q.lage(w).hoppade], [], 'ingen fråga hoppades över innan den rättades');
  } finally { dom.window.close(); }
});

test('nytt quiz av sig självt: 15 s efter slutställningen, samma start i varje källa, men inte efter ett tyst quiz', () => {
  const a = sida(), b = sida(), Qa = a.window.VyraQuiz, Qb = b.window.VyraQuiz;
  try {
    const wa = ny3({ id: 'auto', qzPerRunda: 2 }), wb = Object.assign({}, wa);
    for (const [Q, w] of [[Qa, wa], [Qb, wb]]) { Q.hantera(w, chatt('!quiz', T0, { isModerator: true })); Q.hantera(w, chatt('A', T0 + 1000)); }
    const T = Qa.tidslinje(wa, T0), ny_ = T0 + T.total + Qa.SLUT_MS;
    assert.deepEqual([Qa.fas(wa, T0, T0 + T.total + 1000).fas, Qa.fas(wa, T0, T0 + T.total + 1000).kvar], ['slut', 14]);
    assert.equal(Qa.fortsatt(wa, ny_ - 1), false);
    // Källa A märker det på klockan, källa B först när nästa chattrad kommer – en halv minut senare.
    assert.equal(Qa.fortsatt(wa, ny_ + 200), true);
    Qb.hantera(wb, chatt('B', ny_ + 30000));
    assert.equal(Qa.lage(wa).start, ny_); assert.equal(Qb.lage(wb).start, ny_);
    assert.deepEqual([...Qa.omgang(wa, ny_).map(x => x[0])], [...Qb.omgang(wb, ny_).map(x => x[0])], 'samma frågor i samma ordning');
    // Ingen svarade i det nya quizet utom B:s rad i källa B — i källa A är det tyst: inget tredje quiz.
    const T2 = Qa.tidslinje(wa, ny_);
    assert.equal(Qa.fortsatt(wa, ny_ + T2.total + Qa.SLUT_MS + 1), false);
    assert.equal(Qa.fas(wa, ny_, ny_ + T2.total + Qa.SLUT_MS + 1).kvar, 0, 'slutställningen lovar inget nytt quiz');
    // Avslaget: inget nytt quiz.
    const av = ny3({ qzAuto: false, qzPerRunda: 2 });
    Qa.hantera(av, chatt('!quiz', T0, { isModerator: true })); Qa.hantera(av, chatt('A', T0 + 1000));
    assert.equal(Qa.fortsatt(av, T0 + T.total + Qa.SLUT_MS + 1), false);
  } finally { a.window.close(); b.window.close(); }
});

test('ett quiz som låstes före rundorna spelas som en runda', () => {
  const lagring = { start: T0, svar: {}, namn: {}, fragor: [['x1', 'F?', ['a', 'b', 'c'], 0, ''], ['x2', 'G?', ['d', 'e', 'f'], 1, '']], lastStart: T0, skift: 0, hoppade: [] };
  const dom = sida(), Q = dom.window.VyraQuiz, w = ny3({ id: 'gammal' });
  try {
    dom.window.localStorage.setItem('vyra-quiz-gammal', JSON.stringify(lagring));
    assert.deepEqual([...Q.tidslinje(w, T0).pl.rundor], [2]);
    assert.equal(Q.fas(w, T0, T0 + 2 * VARV).fas, 'slut');
  } finally { dom.window.close(); }
});

test('panelen: rundor, frågor per runda, nytt quiz av sig självt, och hur länge en omgång tar', () => {
  const dom = sida(STUDIO);
  try {
    const box = panel(dom, ny3());
    for (const id of ['qzRundor', 'qzPerRunda', 'qzAuto']) assert.ok(box.querySelector('#' + id), id + ' saknas');
    assert.equal(box.querySelector('#qzAntal'), null, 'med tre rundor styr "Frågor per runda" antalet');
    assert.match(box.textContent, /ungefär 7 minuter/);
    assert.match(box.textContent, /Allmänbildning · svår/);
    const en = panel(dom, ny3({ qzRundor: 1 }));
    assert.ok(en.querySelector('#qzAntal')); assert.equal(en.querySelector('#qzPerRunda'), null);
  } finally { dom.window.close(); }
});
