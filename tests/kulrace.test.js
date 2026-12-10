'use strict';
// KULRACE (kulrace.js + kulrace-modell.js, David 2026-12-08). Proven vaktar kontraktet:
//   * banan har de hinder David bad om: tratt, kvarnar, studsplattor, en delning i två vägar, ett hopp och ett upplopp,
//   * INGEN KULA FASTNAR: hundratals lopp med 1, 2, 16 och 50 kulor går alla i mål av egen kraft inom tidsgränsen,
//     utan att taket eller stängningen behövs, även med likes och gåvor i loppet,
//   * samma anmälningar och samma händelser ger samma lopp — oavsett hur stegen delas upp och om en händelse kommer
//     sent och körningen spolas tillbaka; två OBS-källor som får samma ström visar samma vinnare,
//   * !med är gratis och räcker: en kula per tittare, högst 50, gåvor ger bara en raketknuff till den som redan är med,
//   * bara streamern och moderatorer startar med !kulrace, faserna följer tidsstämplarna, och läget överlever en omladdning,
//   * en dold widget ritas aldrig, OBS-noden skrivs aldrig om under ett lopp, och inga ljud eller Math.random finns.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const M = require(path.join(ROOT, 'kulrace-modell.js'));
const F = require(path.join(ROOT, 'widget-factory.js'));

const T0 = 1765000000000;   // fast "servertid" för händelserna, så att proven inte beror på klockan
let nr = 0;
const ny = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:kulrace'), { id: 'kr-' + (++nr) }, extra);
const chatt = (comment, at, extra = {}) => Object.assign({ type: 'chat', userId: 'u' + comment.length, username: 'anna', nickname: 'Anna', comment, at }, extra);
const med = (i, at, extra = {}) => Object.assign({ type: 'chat', userId: 'u' + i, username: 'tittare' + i, nickname: 'Tittare ' + i, comment: '!med', at }, extra);

function sida(url = 'https://vyralive.app/studio.html?overlay=1', lagring) {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url, runScripts: 'dangerously' });
  const w = dom.window;
  if (lagring) for (const [k, v] of Object.entries(lagring)) w.localStorage.setItem(k, v);
  w.eval('var wh=function(){return ""};var render=function(){window.__renders=(window.__renders||0)+1};var props=function(){return ""};var bind=function(){};var selected=null;var view="editor";');
  w.state = { widgets: [] };
  w.eval(fs.readFileSync(path.join(ROOT, 'overlay-sanitize.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'kulrace-modell.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'kulrace.js'), 'utf8'));
  return dom;
}

// ---------------------------------------------------------------- banan
test('banan: tratt, tre snurror, studsplattor, delning, hopp, studsfält och upplopp mot målet', () => {
  const B = M.BANA;
  assert.deepEqual(B.snurror.map(s => s[5]), ['kvarn', 'snurrdorr', 'slutkvarn']);
  assert.ok(B.studs.length >= 4, 'minst fyra studsplattor');
  assert.ok(B.linjer.some(l => l[4] === 'stolpe'), 'delningens mittstolpe saknas');
  assert.deepEqual(B.delar.map(d => d.namn), ['Startfållan', 'Tratten', 'Kvarnen', 'Delningen', 'Hoppet', 'Studsfältet', 'Upploppet']);
  // Trattens hals släpper igenom två till tre kulor i bredd — en flaskhals, men aldrig stängd.
  const [v, h] = B.linjer.filter(l => l[1] === 216);
  const hals = (h[2] - v[2]) - 10;
  assert.ok(hals > 2 * 2 * M.R && hals < 3 * 2 * M.R, `halsen är ${hals} enheter`);
  // Snurrdörren är kinematisk och vrider sig hela tiden: samma vinkel ur klockan, oavsett kulorna.
  assert.notEqual(M.snurrVinkel(B.snurror[1], 0), M.snurrVinkel(B.snurror[1], 60));
});

// ---------------------------------------------------------------- ingen kula fastnar
// Davids krav: "Ingen kula får någonsin fastna". Proven kör loppen UTAN stängningen efter vinnaren, så att varje kula
// måste ta sig i mål av egen kraft. Gränsen är 90 s; taket (150 s) får aldrig nås.
const GRANS_S = 90;
function korUtanStangning(antal, s, handelser) {
  const r = M.korHelt({ fro: M.fro('vakt#' + antal + '#' + s), platsFro: M.fro('plats#' + s), antal, stang: false, handelser });
  return r;
}
for (const [antal, lopp] of [[1, 160], [2, 160], [16, 60], [50, 24]]) {
  test(`ingen kula fastnar: ${lopp} lopp med ${antal} ${antal === 1 ? 'kula' : 'kulor'} går alla i mål inom ${GRANS_S} s`, () => {
    let langst = 0, knuffar = 0, raddningar = 0;
    for (let s = 0; s < lopp; s++) {
      // Var tredje lopp har likes och en gåva, så att knuffarna också provas mot banan.
      const handelser = s % 3 ? [] : Array.from({ length: Math.min(40, antal * 3) }, (_, j) => ({ s: 300 + j * 97, k: (j * 7) % antal, t: j % 9 === 4 ? 'g' : 'l', n: 1 + (j % 5) }));
      const r = korUtanStangning(antal, s, handelser);
      assert.equal(r.tak, 0, `lopp ${s}: taket nåddes`);
      assert.equal(r.ordning.length, antal, `lopp ${s}: ${r.ordning.length} av ${antal} i mål`);
      assert.ok(r.slutSteg / M.HZ <= GRANS_S, `lopp ${s}: sista kulan i mål efter ${(r.slutSteg / M.HZ).toFixed(1)} s`);
      langst = Math.max(langst, r.slutSteg / M.HZ); knuffar += r.knuffar; raddningar += r.raddningar;
    }
    console.log(`[Kulrace] ${antal} kulor, ${lopp} lopp: längsta ${langst.toFixed(1)} s, ${(knuffar / lopp).toFixed(1)} knuffar och ${(raddningar / lopp).toFixed(2)} räddningar per lopp`);
  });
}

test('vakten: en kula som ligger still knuffas efter 1,5 s, och flyttas vidare om knuffarna inte hjälper', () => {
  const k = M.skapaKorning({ fro: 7, antal: 1 });
  M.stega(k, M.GRIND_STEG + 1);
  // Lägg kulan på golvet under upploppet, till höger om målet: där finns ingen lutning som får den att rulla.
  k.x[0] = 620; k.y[0] = 1250 - 5 - M.R; k.vx[0] = 0; k.vy[0] = 0; k.ax[0] = k.x[0]; k.ay[0] = k.y[0]; k.as[0] = k.steg;
  const fore = k.steg;
  M.stega(k, fore + M.VAKT_STEG + 2);
  assert.ok(k.raknat.knuffar >= 1, 'ingen knuff efter 1,5 s stillhet');
  M.stega(k, fore + 30 * M.HZ);
  assert.equal(k.klar[0], 1, 'kulan kom aldrig i mål');
  assert.ok(k.raknat.raddningar >= 1, 'kulan flyttades aldrig vidare');
});

test('en kula med ogiltiga tal eller utanför banan flyttas till en räddningspunkt och går i mål', () => {
  const k = M.skapaKorning({ fro: 9, antal: 2 });
  M.stega(k, 200);
  k.x[0] = NaN; k.vx[1] = Infinity;
  M.stega(k, 60 * M.HZ);
  assert.equal(k.klara, 2);
  assert.ok(k.raknat.raddningar >= 2);
});

test('stängningen: 20 s efter vinnaren placeras de som är kvar efter hur långt de kommit', () => {
  const r = M.korHelt({ fro: M.fro('stang'), platsFro: 3, antal: 50 });
  const k = r.korning, vinnare = k.malSteg[r.ordning[0]];
  assert.ok(k.slut <= vinnare + M.EFTER_VINNARE_STEG, 'loppet drog ut efter stängningen');
  assert.equal(r.ordning.length, 50);
  assert.equal(new Set(r.ordning).size, 50);
});

// ---------------------------------------------------------------- determinism
function signatur(k) { return Array.from({ length: k.antal }, (_, i) => [k.x[i], k.y[i], k.vx[i], k.vy[i], k.malSteg[i]].join(',')).join('|'); }
test('samma anmälningar och händelser ger exakt samma lopp, hur stegen än delas upp (bildfrekvensen)', () => {
  const lopp = { fro: M.fro('det'), platsFro: M.fro('det-plats'), antal: 24, handelser: [{ s: 400, k: 3, t: 'l', n: 4 }, { s: 900, k: 11, t: 'g', n: 1 }, { s: 1300, k: 3, t: 'l', n: 1 }] };
  const a = M.skapaKorning(lopp), b = M.skapaKorning(lopp), c = M.skapaKorning(lopp);
  M.stega(a, 3000);
  for (let s = 0; s < 3000; s++) M.stega(b, s + 1);                                // 120 bilder/s
  for (let s = 0, d = 1; s < 3000; s += d, d = (d % 7) + 1) M.stega(c, Math.min(3000, s + d)); // ojämn takt
  assert.equal(signatur(a), signatur(b));
  assert.equal(signatur(a), signatur(c));
  const x = M.korHelt(lopp), y = M.korHelt(lopp);
  assert.deepEqual(x.ordning, y.ordning);
  assert.equal(x.slutSteg, y.slutSteg);
  assert.notDeepEqual(M.korHelt(Object.assign({}, lopp, { fro: M.fro('annat') })).ordning, x.ordning, 'ett annat frö borde ge ett annat lopp');
});

test('en händelse som kommer sent spolar tillbaka körningen: resultatet blir som om den funnits från början', () => {
  const bas = { fro: M.fro('sen'), platsFro: 5, antal: 16 };
  const h = { s: 700, k: 5, t: 'g', n: 1 };
  const facit = M.skapaKorning(Object.assign({}, bas, { handelser: [h] }));
  M.stega(facit, 2400);
  const sen = M.skapaKorning(bas);
  M.stega(sen, 1500);                       // källan har redan räknat förbi steg 700
  assert.ok(M.laggTill(sen, h));
  assert.equal(sen.steg, 1500, 'körningen ska stå på samma steg efter omräkningen');
  M.stega(sen, 2400);
  assert.equal(signatur(sen), signatur(facit));
});

test('ingen Math.random, inga ljud: banan, fysiken och ritningen är bestämda', () => {
  for (const f of ['kulrace-modell.js', 'kulrace.js']) {
    const kod = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.random/.test(kod), f + ' använder Math.random');
    assert.ok(!/new Audio|AudioContext|\.play\(|<audio/.test(kod), f + ' spelar ljud');
  }
});

// ---------------------------------------------------------------- knuffar
test('likes ger fart: en kula som likas hela loppet kommer i mål tidigare än samma kula utan likes', () => {
  let fore = 0, efter = 0;
  for (let s = 0; s < 30; s++) {
    const bas = { fro: M.fro('like#' + s), platsFro: M.fro('lp#' + s), antal: 6 };
    const utan = M.korHelt(Object.assign({ stang: false }, bas)).korning;
    const likes = Array.from({ length: 60 }, (_, j) => ({ s: 60 + j * 40, k: 0, t: 'l', n: 5 }));
    const med_ = M.korHelt(Object.assign({ stang: false, handelser: likes }, bas)).korning;
    fore += utan.malSteg[0]; efter += med_.malSteg[0];
  }
  assert.ok(efter < fore * 0.92, `med likes ${(efter / 30 / M.HZ).toFixed(1)} s, utan ${(fore / 30 / M.HZ).toFixed(1)} s`);
});

test('gåvan tänder en raket som brinner en stund, och en ny gåva inom 3 s gör ingenting', () => {
  const k = M.skapaKorning({ fro: 11, antal: 3, handelser: [{ s: 500, k: 1, t: 'g', n: 1 }, { s: 600, k: 1, t: 'g', n: 1 }] });
  M.stega(k, 501);
  assert.equal(k.raketTill[1], 500 + M.RAKET_STEG);
  assert.equal(k.raketTill[0], 0);
  M.stega(k, 700);
  assert.equal(k.raketVid[1], 500, 'den andra gåvan inom väntetiden tände en ny raket');
});

// ---------------------------------------------------------------- chatten
test('tolka: !med (även med text efter), !kulrace bara från värd och moderator, likes och gåvor', () => {
  assert.deepEqual(M.tolka(chatt('!med', 1)), { med: true });
  assert.deepEqual(M.tolka(chatt('!MED  hej', 1)), { med: true });
  assert.deepEqual(M.tolka({ type: 'chatcommand', name: '!med' }), { med: true }, 'på chattyper bär name kommentaren');
  assert.equal(M.tolka(chatt('med', 1)), null, 'utan ! räknas det inte');
  assert.equal(M.tolka(chatt('!medlem', 1)), null);
  assert.deepEqual(M.tolka(chatt('!kulrace', 1, { isModerator: true })), { start: true });
  assert.deepEqual(M.tolka(chatt('!kulrace', 1, { isHost: true })), { start: true });
  assert.deepEqual(M.tolka(chatt('!kulrace', 1)), { med: true }, 'en tittare som skriver !kulrace anmäler sig, men startar inget');
  assert.deepEqual(M.tolka({ type: 'like', count: 15 }), { like: true, antal: 15 });
  assert.deepEqual(M.tolka({ type: 'likes', likeCount: 'x' }), { like: true, antal: 1 });
  assert.deepEqual(M.tolka({ type: 'gift', giftName: 'Rose' }), { gava: true });
  assert.equal(M.tolka({ type: 'follow' }), null);
  assert.equal(M.tolka(null), null);
});

test('fabriken: inom duken, transparent låda, gåvor och likes påslagna men aldrig krav', () => {
  const w = F.create('catalog:vyrapaket:kulrace');
  assert.equal(w.type, 'templateMarbleRace');
  assert.ok(w.x >= 0 && w.x + w.width <= 432);
  assert.ok(w.y + w.width * M.H / M.B <= 768, 'nederkanten hamnar utanför duken');
  assert.equal(w.krAuto, true);
});

test('anmälan: första !med öppnar, en kula per tittare, högst 50, stänger en sekund före start', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny();
    dom.window.state.widgets.push(w);
    assert.equal(K.fas(w, T0).fas, 'vila');
    assert.equal(K.hantera(w, med(0, T0), T0), 'med');
    const s = K.lage(w);
    assert.equal(s.t0, T0);
    assert.equal(s.t1, T0 + 30000);
    assert.equal(K.hantera(w, med(0, T0 + 10), T0 + 10), 'redan');
    assert.equal(K.hantera(w, med(0, T0 + 10, { userId: undefined, username: 'TITTARE0' }), T0 + 10), 'redan', 'samma handtag utan userId är samma tittare');
    for (let i = 1; i < 60; i++) K.hantera(w, med(i, T0 + 100 + i), T0 + 100 + i);
    assert.equal(s.deltagare.length, 50);
    assert.equal(K.hantera(w, med(99, T0 + 500), T0 + 500), 'fullt');
    // En anmälan med tidsstämpel i sista sekunden räknas inte: alla källor ska hinna få samma lista.
    const w2 = ny(); dom.window.state.widgets.push(w2);
    K.hantera(w2, med(1, T0), T0);
    assert.equal(K.hantera(w2, med(2, T0 + 29500), T0 + 29500), 'stangd');
    assert.equal(K.lage(w2).deltagare.length, 1);
  } finally { dom.window.close(); }
});

test('!kulrace: moderatorn öppnar anmälan, och samma kommando under anmälan startar loppet direkt', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny({ krAuto: false });
    dom.window.state.widgets.push(w);
    assert.equal(K.hantera(w, med(1, T0), T0), null, 'med Tittarna startar själva avslaget öppnar !med ingenting');
    assert.equal(K.hantera(w, chatt('!kulrace', T0, { userId: 'x' }), T0), null, 'en tittare kan inte öppna');
    assert.equal(K.hantera(w, chatt('!kulrace', T0 + 1000, { isModerator: true }), T0 + 1000), 'oppnad');
    assert.equal(K.hantera(w, chatt('!kulrace', T0 + 2000, { isModerator: true }), T0 + 2000), null, 'utan anmälda startar inget lopp');
    K.hantera(w, med(1, T0 + 3000), T0 + 3000);
    K.hantera(w, med(2, T0 + 3100), T0 + 3100);
    assert.equal(K.hantera(w, chatt('!kulrace', T0 + 5000, { isHost: true }), T0 + 5000), 'startad');
    assert.equal(K.fas(w, T0 + 5100).fas, 'lopp');
    assert.equal(K.hantera(w, chatt('!kulrace', T0 + 6000, { isModerator: true }), T0 + 6000), null, 'under loppet händer ingenting');
  } finally { dom.window.close(); }
});

test('gåvor är aldrig ett krav: alla som skriver !med är med, och en gåva ger bara en raket till den som redan har en kula', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny({ krAnmalan: 10 });
    dom.window.state.widgets.push(w);
    for (let i = 0; i < 5; i++) K.hantera(w, med(i, T0 + i), T0 + i);
    const start = K.lage(w).t1;
    assert.equal(K.hantera(w, { type: 'gift', userId: 'u9', username: 'utanfor', at: T0 + 100 }, T0 + 100), null, 'gåva under anmälan gör ingenting');
    assert.equal(K.lage(w).deltagare.length, 5, 'en gåva anmäler ingen');
    assert.equal(K.hantera(w, { type: 'gift', userId: 'u9', username: 'utanfor', at: start + 2000 }, start + 2000), null, 'den som inte är med får ingen raket');
    assert.equal(K.hantera(w, { type: 'gift', userId: 'u2', username: 'tittare2', at: start + 2000 }, start + 2000), 'raket');
    assert.equal(K.hantera(w, { type: 'like', username: 'tittare3', count: 3, at: start + 2500 }, start + 2500), 'like', 'en like utan userId hittar kulan på handtaget');
    const w2 = ny({ krGavor: false, krLikes: false }); dom.window.state.widgets.push(w2);
    K.hantera(w2, med(1, T0), T0);
    const s2 = K.lage(w2).t1;
    assert.equal(K.hantera(w2, { type: 'gift', userId: 'u1', at: s2 + 1000 }, s2 + 1000), null);
    assert.equal(K.hantera(w2, { type: 'like', userId: 'u1', at: s2 + 1000 }, s2 + 1000), null);
  } finally { dom.window.close(); }
});

test('faserna följer tidsstämplarna: anmälan, lopp, mål, vinnare, paus, ny anmälan och vila igen', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny({ krAnmalan: 10, krPaus: 5 });
    dom.window.state.widgets.push(w);
    for (let i = 0; i < 3; i++) K.hantera(w, med(i, T0 + i * 10), T0 + i * 10);
    const s = K.lage(w), t1 = s.t1;
    assert.equal(K.fas(w, t1 - 1).fas, 'anmalan');
    assert.equal(K.fas(w, t1 + 1000).fas, 'lopp');
    // Hitta målet: stega tills fasen byts.
    let t = t1 + 1000;
    while (K.fas(w, t).fas === 'lopp' && t < t1 + 200000) t += 500;
    assert.equal(K.fas(w, t).fas, 'mal');
    assert.equal(K.fas(w, t + K.MAL_MS).fas, 'vinnare');
    assert.equal(K.fas(w, t + K.MAL_MS + K.VINNARE_MS).fas, 'paus');
    const f = K.fas(w, t + K.MAL_MS + K.VINNARE_MS + 6000);
    assert.equal(f.fas, 'anmalan', 'efter pausen öppnar nästa anmälan av sig själv');
    assert.ok(K.lage(w).senaste && K.lage(w).senaste.namn.startsWith('Tittare'), 'förra vinnaren sparades');
    assert.equal(K.lage(w).deltagare.length, 0);
    assert.equal(K.fas(w, t + K.MAL_MS + K.VINNARE_MS + 6000 + 11000).fas, 'vila', 'en anmälan utan anmälda blir vila');
  } finally { dom.window.close(); }
});

test('två OBS-källor med samma händelser visar samma vinnare, även när den ena får likes sent', () => {
  const a = sida(), b = sida();
  try {
    const wa = ny({ id: 'samma', krAnmalan: 10 }), wb = Object.assign({}, wa);
    a.window.state.widgets.push(wa); b.window.state.widgets.push(wb);
    const strom = [];
    for (let i = 0; i < 12; i++) strom.push(med(i, T0 + i * 300, { profileImage: 'https://p16-sign.tiktokcdn.com/a' + i + '.jpeg' }));
    const t1 = T0 + 10000;
    for (let j = 0; j < 30; j++) strom.push({ type: 'like', userId: 'u' + (j % 12), username: 'tittare' + (j % 12), count: 2, at: t1 + 1500 + j * 410 });
    strom.push({ type: 'gift', userId: 'u4', username: 'tittare4', at: t1 + 6000 });
    // Källa A får varje händelse direkt. Källa B ritar först långt fram och får händelserna sent (en lagg på 4 s),
    // så att varje like hamnar på ett steg som B redan räknat — B måste spola tillbaka.
    for (const e of strom) a.window.VyraKulrace.hantera(wa, e, e.at);
    for (const e of strom) { b.window.VyraKulrace.fas(wb, e.at + 4000); b.window.VyraKulrace.hantera(wb, e, e.at + 4000); }
    let slut = t1 + 1000;
    while (a.window.VyraKulrace.fas(wa, slut).fas === 'lopp' && slut < t1 + 200000) slut += 250;
    const fa = a.window.VyraKulrace.fas(wa, slut), fb = b.window.VyraKulrace.fas(wb, slut);
    assert.equal(fa.fas, 'mal'); assert.equal(fb.fas, 'mal');
    const ordning = (f, s) => M.malordning(f.k).map(n => s.deltagare[n].id);
    assert.ok(fa.k && fb.k);
    assert.deepEqual(ordning(fb, b.window.VyraKulrace.lage(wb)), ordning(fa, a.window.VyraKulrace.lage(wa)));
    assert.equal(fa.k.slut, fb.k.slut);
  } finally { a.window.close(); b.window.close(); }
});

test('läget överlever en omladdning, och en osäker profilbild sparas aldrig', () => {
  const a = sida();
  let lagring;
  try {
    const K = a.window.VyraKulrace, w = ny({ id: 'ladda' });
    a.window.state.widgets.push(w);
    K.hantera(w, med(1, T0, { profileImage: 'https://p16-sign.tiktokcdn.com/bild.jpeg' }), T0);
    K.hantera(w, med(2, T0 + 5, { profileImage: 'javascript:alert(1)', nickname: '<b onclick=x>Ö</b>' }), T0 + 5);
    const d = K.lage(w).deltagare;
    assert.equal(d[0].bild, 'https://p16-sign.tiktokcdn.com/bild.jpeg');
    assert.equal(d[1].bild, '', 'javascript: får aldrig bli en bild');
    lagring = { 'vyra-kulrace-ladda': a.window.localStorage.getItem('vyra-kulrace-ladda') };
  } finally { a.window.close(); }
  const b = sida(undefined, lagring);
  try {
    const K = b.window.VyraKulrace, w = ny({ id: 'ladda' });
    b.window.state.widgets.push(w);
    const s = K.lage(w);
    assert.equal(s.t0, T0);
    assert.equal(s.deltagare.length, 2);
    assert.equal(s.deltagare[1].namn, '<b onclick=x>Ö</b>', 'namnet sparas som text');
  } finally { b.window.close(); }
});

// ---------------------------------------------------------------- render
test('ett synligt spel ritas ovanför topplistan och de andra widgetarna, ett dolt rör inte ordningen (live 2026-12-09)', () => {
  // Inspelningen från livet 2026-12-09: topplistans krona och combo-rutan låg ovanpå Kulraces spelplan, eftersom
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
    assert.match(html, /class="widget vyra-kulrace/);
    assert.match(html, /<canvas class="kr-duk" data-kr="r&quot;1"/, 'id:t ska vara escapat');
    const d = dom.window.wh(dold);
    assert.doesNotMatch(d, /<canvas/, 'en dold widget fick en duk');
    assert.match(d, /display:none/);
    assert.equal(dom.window.wh({ type: 'annat' }), '', 'andra typer går vidare i kedjan');
  } finally { dom.window.close(); }
});

test('i OBS skrivs noden aldrig om och render() anropas aldrig när chatten, likes och gåvor kommer', () => {
  const dom = sida();
  try {
    const win = dom.window, w = ny({ id: 'obs', krAnmalan: 10 });
    win.state.widgets.push(w);
    win.document.body.insertAdjacentHTML('beforeend', win.wh(w));
    const nod = win.document.querySelector('.widget[data-id="obs"]');
    win.__renders = 0;
    const nu = Date.now();
    for (let i = 0; i < 8; i++) win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: med(i, nu + i) }));
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: { type: 'like', userId: 'u1', at: nu + 50 } }));
    assert.equal(win.VyraKulrace.lage(w).deltagare.length, 8, 'chatten nådde inte widgeten');
    assert.equal(win.__renders, 0, 'hela layouten ritades om');
    assert.equal(win.document.querySelector('.widget[data-id="obs"]'), nod, 'noden byttes ut');
  } finally { dom.window.close(); }
});

test('panelen: svenska, förklarar !med och !kulrace och säger att gåvor aldrig krävs', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const win = dom.window, w = ny();
    win.state.widgets.push(w);
    win.eval('var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})}');
    win.eval(`selected=${JSON.stringify(w.id)}`);
    const html = win.props();
    for (const id of ['krBlockHjalp', 'krBlockAnmalan', 'krBlockKnuffar', 'krBlockTesta', 'krRubrik', 'krAnmalan', 'krPaus', 'krAuto', 'krLikes', 'krGavor', 'krTesta']) assert.match(html, new RegExp('id="' + id + '"'), id + ' saknas');
    assert.match(html, /!med/); assert.match(html, /!kulrace/); assert.match(html, /aldrig ett krav/);
  } finally { dom.window.close(); }
});

test('!kulrace direkt efter målgången öppnar nästa anmälan och behåller förra vinnaren', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny({ krAnmalan: 10, krAuto: false });
    dom.window.state.widgets.push(w);
    K.hantera(w, chatt('!kulrace', T0, { isModerator: true }), T0);
    for (let i = 0; i < 2; i++) K.hantera(w, med(i, T0 + 10 + i), T0 + 10 + i);
    let t = K.lage(w).t1 + 1000;
    while (K.fas(w, t).fas === 'lopp' && t < T0 + 200000) t += 500;
    const vinnare = K.lage(w).deltagare[M.malordning(K.fas(w, t).k)[0]].namn;
    assert.equal(K.hantera(w, chatt('!kulrace', t + 100, { isModerator: true }), t + 100), 'oppnad');
    assert.equal(K.lage(w).senaste.namn, vinnare);
    assert.equal(K.fas(w, t + 200).fas, 'anmalan');
  } finally { dom.window.close(); }
});
