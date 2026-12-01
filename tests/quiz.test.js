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
const ny = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:quiz:fragerad'), { id: 'qz-' + (++nr) + '-' + Date.now() }, extra);
const T0 = 1_800_000_000_000;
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
    assert.deepEqual({ ...Q.fas(w, T0, T0 + 1000) }, { fas: 'fraga', i: 0, kvar: 19 });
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
    let box = rita(dom, w);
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
