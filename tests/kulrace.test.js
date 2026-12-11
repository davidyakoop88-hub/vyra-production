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
test('banan: en lång bana i ett svep — tratt, delning, hopp, sicksack, plinko, en andra kvarn, snurrgatan och upplopp', () => {
  const B = M.BANA;
  assert.deepEqual(B.snurror.map(s => s[5]), ['kvarn', 'snurrdorr', 'kvarn2', 'snurra1', 'snurra2', 'slutkvarn']);
  assert.ok(B.studs.length >= 8, 'minst åtta studsplattor');
  assert.ok(B.piggar.length >= 60, 'plinkot saknas');
  assert.ok(B.linjer.some(l => l[4] === 'stolpe'), 'delningens mittstolpe saknas');
  assert.deepEqual(B.delar.map(d => d.namn), ['Startfållan', 'Tratten', 'Kvarnen', 'Delningen', 'Hoppet', 'Sicksacken', 'Plinkot', 'Kvarnen 2', 'Snurrgatan', 'Hoppet 2', 'Upploppet']);
  // David 2026-12-11: "banan är liten, de ska inte upp och ner". Banan är flera bilder hög och går bara nedåt:
  // delarna ligger i ordning uppifrån, målet längst ner, och inget lyfter en kula uppåt igen.
  assert.ok(M.H >= 2.4 * M.SKARM_H, `banan är bara ${M.H} hög`);
  for (let j = 1; j < B.delar.length; j++) assert.ok(B.delar[j].y > B.delar[j - 1].y, B.delar[j].namn + ' ligger inte under ' + B.delar[j - 1].namn);
  assert.ok(B.mal.yMin > M.H - M.SKARM_H, 'målet ligger inte i banans sista bild');
  for (let j = 1; j < B.raddning.length; j++) assert.ok(B.raddning[j][1] >= B.raddning[j - 1][1]);
  // Trattens hals släpper igenom två till tre kulor i bredd — en flaskhals, men aldrig stängd.
  const [v, h] = B.linjer.filter(l => l[1] === 216);
  const hals = (h[2] - v[2]) - 10;
  assert.ok(hals > 2 * 2 * M.R && hals < 3 * 2 * M.R, `halsen är ${hals} enheter`);
  // Snurrdörren är kinematisk och vrider sig hela tiden: samma vinkel ur klockan, oavsett kulorna.
  assert.notEqual(M.snurrVinkel(B.snurror[1], 0), M.snurrVinkel(B.snurror[1], 60));
});

// ---------------------------------------------------------------- ingen kula fastnar
// Davids krav: "Ingen kula får någonsin fastna". Proven kör loppen UTAN stängningen efter vinnaren, så att varje kula
// måste ta sig i mål av egen kraft. Gränsen är 120 s; taket (240 s) får aldrig nås.
const GRANS_S = 120;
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

// Turneringens två andra banor (David 2026-12-11: "1 2 3 går till nästa banan och lite svårare"): semifinalen på
// Trappbanan och finalen på Finalbanan. Samma krav — ingen kula fastnar — med de fält de faktiskt får (3 och 2 kulor),
// och med fullt fält för säkerhets skull.
test('banorna i turneringen: tre banor, var och en lång och bara nedåt, samma fålla och grind, och svårare efter hand', () => {
  assert.deepEqual(M.BANOR.map(b => b.namn), ['Bana 1', 'Trappbanan', 'Finalbanan']);
  assert.equal(M.BANOR[0], M.BANA);
  for (const B of M.BANOR) {
    assert.ok(B.H >= 2.4 * M.SKARM_H, `${B.namn} är bara ${B.H} hög`);
    for (let j = 1; j < B.delar.length; j++) assert.ok(B.delar[j].y > B.delar[j - 1].y, `${B.namn}: ${B.delar[j].namn} ligger inte under ${B.delar[j - 1].namn}`);
    assert.ok(B.mal.yMin > B.H - M.SKARM_H, `${B.namn}: målet ligger inte i banans sista bild`);
    for (let j = 1; j < B.raddning.length; j++) assert.ok(B.raddning[j][1] >= B.raddning[j - 1][1]);
    assert.deepEqual(B.fallan, M.BANA.fallan); assert.deepEqual(B.grind, M.BANA.grind);
    assert.equal(B.delar[B.delar.length - 1].namn, 'Upploppet');
  }
  assert.ok(M.BANOR[1].piggar.length > M.BANA.piggar.length, 'Trappbanan har ett större plinko');
  assert.ok(M.BANOR[2].studs.length > M.BANA.studs.length && M.BANOR[2].delar.some(d => d.namn === 'Plinkot 2'), 'Finalbanan har två plinkon och fler studsplattor');
  // Körningen väljer bana, och en okänd bana blir den första.
  assert.equal(M.skapaKorning({ fro: 1, antal: 2, bana: 2 }).bn, M.BANOR[2]);
  assert.equal(M.skapaKorning({ fro: 1, antal: 2, bana: 9 }).bn, M.BANOR[2]);
  assert.equal(M.skapaKorning({ fro: 1, antal: 2, bana: 'x' }).bn, M.BANA);
});
for (const [bana, antal, lopp] of [[1, 3, 60], [1, 16, 16], [2, 2, 80], [2, 16, 16]]) {
  test(`ingen kula fastnar på ${M.BANOR[bana].namn}: ${lopp} lopp med ${antal} kulor går alla i mål inom ${GRANS_S} s`, () => {
    let langst = 0, raddningar = 0;
    for (let s = 0; s < lopp; s++) {
      const handelser = s % 3 ? [] : Array.from({ length: Math.min(40, antal * 3) }, (_, j) => ({ s: 300 + j * 97, k: (j * 7) % antal, t: j % 9 === 4 ? 'g' : 'l', n: 1 + (j % 5) }));
      const r = M.korHelt({ fro: M.fro('bana' + bana + '#' + antal + '#' + s), platsFro: M.fro('plats#' + s), antal, stang: false, handelser, bana });
      assert.equal(r.tak, 0, `lopp ${s}: taket nåddes`);
      assert.equal(r.ordning.length, antal, `lopp ${s}: ${r.ordning.length} av ${antal} i mål`);
      assert.ok(r.slutSteg / M.HZ <= GRANS_S, `lopp ${s}: sista kulan i mål efter ${(r.slutSteg / M.HZ).toFixed(1)} s`);
      langst = Math.max(langst, r.slutSteg / M.HZ); raddningar += r.raddningar;
    }
    console.log(`[Kulrace] ${M.BANOR[bana].namn}, ${antal} kulor, ${lopp} lopp: längsta ${langst.toFixed(1)} s, ${(raddningar / lopp).toFixed(2)} räddningar per lopp`);
  });
}

test('vakten: en kula som ligger still knuffas efter 1,5 s, och flyttas vidare om knuffarna inte hjälper', () => {
  const k = M.skapaKorning({ fro: 7, antal: 1 });
  M.stega(k, M.GRIND_STEG + 1);
  // Lägg kulan på golvet under upploppet, till höger om målet: där finns ingen lutning som får den att rulla.
  k.x[0] = 620; k.y[0] = M.BANA.golv - 5 - M.R; k.vx[0] = 0; k.vy[0] = 0; k.ax[0] = k.x[0]; k.ay[0] = k.y[0]; k.as[0] = k.steg;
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
  M.stega(k, 110 * M.HZ);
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
    const likes = Array.from({ length: 160 }, (_, j) => ({ s: 60 + j * 40, k: 0, t: 'l', n: 5 }));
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
  assert.ok(w.y + w.width * M.SKARM_H / M.B <= 768, 'nederkanten hamnar utanför duken');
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
    const w2 = ny({ krGavor: false, krLikes: false, krSkalv: false }); dom.window.state.widgets.push(w2);
    K.hantera(w2, med(1, T0), T0);
    const s2 = K.lage(w2).t1;
    assert.equal(K.hantera(w2, { type: 'gift', userId: 'u1', at: s2 + 1000 }, s2 + 1000), null);
    assert.equal(K.hantera(w2, { type: 'like', userId: 'u1', at: s2 + 1000 }, s2 + 1000), null);
    // Med likes avslagna men skalvet på fyller likes bara publikens mätare: ingen fartknuff.
    const w3 = ny({ krLikes: false }); dom.window.state.widgets.push(w3);
    K.hantera(w3, med(1, T0), T0);
    assert.equal(K.hantera(w3, { type: 'like', userId: 'u1', at: K.lage(w3).t1 + 1000 }, K.lage(w3).t1 + 1000), 'publik');
  } finally { dom.window.close(); }
});

test('faserna följer tidsstämplarna: anmälan, lopp, mål, vinnare, paus, ny anmälan och vila igen', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny({ krAnmalan: 10, krPaus: 5, krLopp: 1 });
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
    const K = dom.window.VyraKulrace, w = ny({ krAnmalan: 10, krAuto: false, krLopp: 1 });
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

// ---------------------------------------------------------------- turbo och jordskalv (David 2026-12-11)
test('tolka: !turbo och !boost, även med text efter', () => {
  assert.deepEqual(M.tolka(chatt('!turbo', 1)), { turbo: true });
  assert.deepEqual(M.tolka(chatt('! Boost nu', 1)), { turbo: true });
  assert.equal(M.tolka(chatt('!turbos', 1)), null);
});

test('!turbo: en kraftig knuff en gång per lopp — en andra turbo gör ingenting, och den hjälper kulan fram', () => {
  const k = M.skapaKorning({ fro: 21, antal: 3, handelser: [{ s: 400, k: 1, t: 't', n: 1 }, { s: 900, k: 1, t: 't', n: 1 }] });
  M.stega(k, 401);
  assert.equal(k.turboVid[1], 400);
  assert.equal(k.turboTill[1], 400 + M.TURBO_STEG);
  M.stega(k, 1000);
  assert.equal(k.turboVid[1], 400, 'den andra turbon tändes');
  let fore = 0, efter = 0;
  for (let s = 0; s < 30; s++) {
    const bas = { fro: M.fro('turbo#' + s), platsFro: M.fro('tp#' + s), antal: 6, stang: false };
    fore += M.korHelt(bas).korning.malSteg[0];
    efter += M.korHelt(Object.assign({ handelser: [{ s: 300, k: 0, t: 't', n: 1 }] }, bas)).korning.malSteg[0];
  }
  assert.ok(efter < fore, `med turbo ${(efter / 30 / M.HZ).toFixed(1)} s, utan ${(fore / 30 / M.HZ).toFixed(1)} s`);
});

test('!turbo i widgeten: bara den som har en kula, bara under loppet, en gång, och aldrig när den är avslagen', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny({ krAnmalan: 10 });
    dom.window.state.widgets.push(w);
    for (let i = 0; i < 3; i++) K.hantera(w, med(i, T0 + i), T0 + i);
    const t1 = K.lage(w).t1, turbo = (i, at) => K.hantera(w, { type: 'chat', userId: 'u' + i, username: 'tittare' + i, comment: '!turbo', at }, at);
    assert.equal(turbo(1, T0 + 50), null, 'turbo under anmälan gör ingenting');
    assert.equal(turbo(1, t1 + 2000), 'turbo');
    assert.equal(turbo(1, t1 + 3000), 'redan');
    assert.equal(turbo(9, t1 + 3000), null, 'den som inte är med får ingen turbo');
    assert.equal(K.lage(w).handelser.filter(h => h.t === 't').length, 1);
    const w2 = ny({ krAnmalan: 10, krTurbo: false }); dom.window.state.widgets.push(w2);
    K.hantera(w2, med(1, T0), T0);
    const t2 = K.lage(w2).t1;
    assert.equal(K.hantera(w2, { type: 'chat', userId: 'u1', comment: '!turbo', at: t2 + 2000 }, t2 + 2000), null);
  } finally { dom.window.close(); }
});

test('jordskalvet: full mätare skakar alla kulor uppåt, mätaren börjar om, och likes under vilan räknas inte', () => {
  const h = [];
  for (let j = 0; j < 11; j++) h.push({ s: 300 + j, k: -1, t: 'p', n: 10 });     // 110 likes: inget skalv än
  h.push({ s: 320, k: 0, t: 'l', n: 10 });                                        // 120: skalv på steg 320
  h.push({ s: 330, k: -1, t: 'p', n: 100 }, { s: 340, k: -1, t: 'p', n: 100 });   // under vilan: räknas inte
  const k = M.skapaKorning({ fro: 5, antal: 8, handelser: h });
  M.stega(k, 319);
  assert.equal(k.matare, 110);
  assert.deepEqual(k.skalvLista, []);
  const vy = Array.from(k.vy);
  M.stega(k, 321);
  assert.deepEqual(k.skalvLista, [320]);
  assert.equal(k.matare, 0);
  for (let i = 0; i < 8; i++) assert.ok(k.vy[i] < Math.min(vy[i], 0), 'kula ' + i + ' hoppade inte');
  M.stega(k, 400);
  assert.equal(k.matare, 0, 'likes under vilan fyllde mätaren');
  const av = M.skapaKorning({ fro: 5, antal: 8, handelser: h, skalv: false });
  M.stega(av, 600);
  assert.deepEqual(av.skalvLista, [], 'skalvet är avslaget men banan skakade');
});

test('jordskalvet är bestämt: samma likes ger samma skalv och samma lopp, även när en like kommer sent', () => {
  const h = Array.from({ length: 40 }, (_, j) => ({ s: 200 + j * 30, k: j % 3 ? -1 : j % 6, t: j % 3 ? 'p' : 'l', n: 12 }));
  const bas = { fro: M.fro('skalv-best'), platsFro: M.fro('skalv-plats'), antal: 12 };
  const a = M.korHelt(Object.assign({ handelser: h }, bas));
  assert.ok(a.korning.skalvLista.length >= 2, 'proven behöver minst två skalv');
  const b = M.skapaKorning(Object.assign({ handelser: h.slice(0, 20) }, bas));
  M.stega(b, 1600);
  for (const x of h.slice(20)) M.laggTill(b, x);   // flera ligger på steg som redan räknats: spolas tillbaka
  M.stega(b, M.MAX_STEG);
  assert.deepEqual(Array.from(b.malSteg), Array.from(a.korning.malSteg));
  assert.deepEqual(b.skalvLista, a.korning.skalvLista);
});

test('ingen kula fastnar med jordskalv och turbo: 20 lopp med 16 kulor och ett skalv var fjärde sekund går alla i mål', () => {
  for (let s = 0; s < 20; s++) {
    const h = [];
    for (let t = 60; t < 80 * M.HZ; t += 60) h.push({ s: t, k: -1, t: 'p', n: 70 });
    for (let i = 0; i < 16; i += 3) h.push({ s: 200 + i * 37, k: i, t: 't', n: 1 });
    h.sort((x, y) => x.s - y.s);
    const r = korUtanStangning(16, 'skalv' + s, h);
    assert.ok(r.korning.skalvLista.length > 5);
    assert.equal(r.tak, 0, 'taket behövdes');
    assert.ok(r.slutSteg / M.HZ < GRANS_S, `lopp ${s}: ${(r.slutSteg / M.HZ).toFixed(1)} s`);
  }
});

// Ritningen mot en mätande duk: inga undantag i någon fas, och utropen kommer när de ska.
function matDuk() {
  const text = [];
  const grad = { addColorStop() {} };
  const g = new Proxy({ text, measureText: t => ({ width: String(t).length * 12 }), createLinearGradient: () => grad, createRadialGradient: () => grad,
    fillText: t => { text.push(String(t)); }, strokeText() {} }, { get: (o, n) => (n in o ? o[n] : () => {}), set: () => true });
  return { g, text };
}
test('ritningen: alla faser i en hel turnering ritas utan fel, och TURBO, JORDSKALV!, VIDARE, FINAL och MÄSTARE syns', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny({ krAnmalan: 10, krLopp: 3 });
    dom.window.state.widgets.push(w);
    for (let i = 0; i < 6; i++) K.hantera(w, med(i, T0 + i), T0 + i);
    const s = K.lage(w), sett = new Set(), faser = new Set(), banor = new Set();
    const rita = nu => { const sc = K.scen(w, nu), { g, text } = matDuk(); K.ritaScen(g, 300, 533, sc); text.forEach(t => sett.add(t)); faser.add(sc.fas); if (sc.k) banor.add(sc.k.bn.namn); return sc.fas; };
    assert.equal(rita(s.t1 - 1500), 'anmalan');
    assert.ok(sett.has('2'), 'nedräkningen syns inte');
    assert.equal(rita(s.t1 + 300), 'lopp');
    assert.ok(sett.has('KÖR!'));
    K.hantera(w, { type: 'chat', userId: 'u2', comment: '!turbo', at: s.t1 + 2000 }, s.t1 + 2000);
    for (let j = 0; j < 3; j++) K.hantera(w, { type: 'like', userId: 'p' + j, count: 50, at: s.t1 + 2000 + j }, s.t1 + 2000 + j);
    let nu = s.t1 + 3000, fas = '';
    for (; nu < s.t1 + 600000; nu += 250) { fas = rita(nu); if (fas === 'paus') break; }
    assert.equal(fas, 'paus');
    for (const t of ['TURBO', 'JORDSKALV!', 'publiken skakade banan', 'Sicksacken', 'Plinkot', 'Snurrgatan', 'Trappan', 'I MÅL!', 'RESULTAT', 'TOPP 3 VIDARE', 'TOPP 2 VIDARE',
      'VIDARE TILL SEMIFINALEN', 'VIDARE TILL FINALEN', '3 kulor är ute', '1 kula är ute', 'SEMIFINAL', 'FINAL', 'Semifinal på Trappbanan', 'Final på Finalbanan', 'MÄSTARE', 'Mästare'])
      assert.ok(sett.has(t), t + ' ritades aldrig');
    assert.ok([...sett].some(t => /^\d+ \/ 120$/.test(t)), 'mätaren ritades aldrig');
    assert.deepEqual([...banor].map(String), ['Bana 1', 'Trappbanan', 'Finalbanan'], 'varje omgång på sin bana');
    assert.ok(faser.has('vidare') && faser.has('vinnare'));
    // Förhandsbilden (pixelvakten) ritas också.
    const { g } = matDuk(); K.ritaScen(g, 300, 533, Object.assign({ inst: K.inst(w), stilla: true }, K.demo()));
  } finally { dom.window.close(); }
});

// ---------------------------------------------------------------- turneringen (David 2026-12-11: "1 2 3 går till nästa banan")
test('turneringen: omgång 1 på Bana 1 med alla, topp 3 till semifinalen på Trappbanan, topp 2 till finalen, finalens vinnare är mästare', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, w = ny({ krAnmalan: 20, krPaus: 5, krAuto: false });
    dom.window.state.widgets.push(w);
    assert.equal(K.inst(w).lopp, 3, 'standard är tre omgångar');
    K.hantera(w, chatt('!kulrace', T0, { isModerator: true }), T0);
    for (let i = 0; i < 8; i++) K.hantera(w, med(i, T0 + 10 + i), T0 + 10 + i);
    const s = K.lage(w);
    assert.equal(K.langd(s), 3); assert.equal(K.banaFor(s), 0);
    const tillMal = t => { while (['lopp', 'anmalan'].includes(K.fas(w, t).fas)) t += 250; return t; };
    // Omgång 1: alla åtta på Bana 1.
    let t = tillMal(s.t1);
    const f1 = K.fas(w, t);
    assert.equal(f1.fas, 'mal'); assert.equal(f1.k.bn.nr, 0); assert.equal(f1.k.antal, 8);
    const ordning1 = M.malordning(f1.k).map(n => s.deltagare[n].id);
    const v = K.fas(w, t + K.MAL_MS + 100);
    assert.equal(v.fas, 'vidare');
    const vid = K.vidare(s, v.k);
    assert.equal(vid.till, 'Semifinal'); assert.equal(vid.bana, 'Trappbanan'); assert.equal(vid.ute, 5);
    assert.deepEqual([...vid.kulor.map(d => d.id)], ordning1.slice(0, 3));
    // Semifinalen öppnar av sig själv (fast tittarna inte startar själva), med bara de tre, på Trappbanan.
    const t2 = t + K.MAL_MS + K.VIDARE_MS;
    assert.equal(K.fas(w, t2 + 10).fas, 'anmalan');
    assert.equal(s.heat, 2);
    assert.deepEqual([...s.deltagare.map(d => d.id)], ordning1.slice(0, 3), 'de tre första, i målordning');
    assert.equal(s.t1 - s.t0, K.PRESENTATION_MS, 'en kort presentation före semifinalen');
    assert.equal(K.banaFor(s), 1);
    assert.equal(K.hantera(w, med(20, t2 + 1000), t2 + 1000), 'stangd', 'ingen ny kan ansluta efter omgång 1');
    assert.equal(K.hantera(w, med(ordning1.length, t2 + 1000), t2 + 1000), 'stangd');
    assert.equal(s.deltagare.length, 3);
    t = tillMal(s.t1);
    const f2 = K.fas(w, t);
    assert.equal(f2.k.bn.nr, 1); assert.equal(f2.k.antal, 3);
    const ordning2 = M.malordning(f2.k).map(n => s.deltagare[n].id);
    assert.equal(K.vidare(s, K.fas(w, t + K.MAL_MS + 100).k).till, 'Final');
    // Finalen: de två första ur semifinalen, på Finalbanan.
    t = tillMal(t + K.MAL_MS + K.VIDARE_MS + 10);
    assert.equal(s.heat, 3);
    assert.deepEqual([...s.deltagare.map(d => d.id)], ordning2.slice(0, 2));
    const f3 = K.fas(w, t);
    assert.equal(f3.fas, 'mal'); assert.equal(f3.k.bn.nr, 2); assert.equal(f3.k.antal, 2);
    const mastare = s.deltagare[M.malordning(f3.k)[0]];
    assert.equal(K.fas(w, t + K.MAL_MS + 100).fas, 'vinnare', 'efter finalen kommer mästaren');
    assert.equal(K.vidare(s, f3.k), null, 'ingen går vidare ur finalen');
    assert.equal(K.fas(w, t + K.MAL_MS + K.VINNARE_MS + 100).fas, 'paus');
    assert.equal(K.fas(w, t + K.MAL_MS + K.VINNARE_MS + 6000).fas, 'vila', 'utan "tittarna startar själva" blir det vila efter turneringen');
    assert.equal(K.lage(w).senaste.namn, mastare.namn, 'förra vinnaren är finalens vinnare');
    assert.equal(K.lage(w).senaste.antal, 8, 'och hela startfältet räknas');
    assert.deepEqual([...s.resultat.map(r => r.length)], [8, 3]);
  } finally { dom.window.close(); }
});

test('turneringen: få kulor ger färre omgångar, och inställningen är taket', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace;
    const kor = (antal, lopp) => {
      const w = ny({ krAnmalan: 10, krAuto: false, krLopp: lopp });
      dom.window.state.widgets.push(w);
      K.hantera(w, chatt('!kulrace', T0 - 5, { isModerator: true }), T0 - 5);
      for (let i = 0; i < antal; i++) K.hantera(w, med(i, T0 + i), T0 + i);
      const s = K.lage(w), banor = [];
      let t = s.t1;
      for (let varv = 0; varv < 4000; varv++, t += 250) {
        const f = K.fas(w, t);
        if (f.fas === 'lopp' && banor[banor.length - 1] !== f.k.bn.nr + ':' + f.k.antal) banor.push(f.k.bn.nr + ':' + f.k.antal);
        if (f.fas === 'vila' || f.fas === 'paus') break;
      }
      return banor.join(' ');
    };
    assert.equal(kor(1, 3), '0:1', 'en kula: ett lopp');
    assert.equal(kor(2, 3), '0:2', 'två kulor: ett lopp');
    assert.equal(kor(3, 3), '0:3 2:2', 'tre kulor: omgång 1 och final');
    assert.equal(kor(4, 3), '0:4 1:3 2:2', 'fyra kulor: hela turneringen');
    assert.equal(kor(6, 2), '0:6 2:2', 'två omgångar: omgång 1 och final på Finalbanan');
    assert.equal(kor(6, 1), '0:6', 'en omgång: ett lopp');
    assert.equal(K.inst({ krLopp: 7 }).lopp, 3, 'högst tre omgångar');
  } finally { dom.window.close(); }
});

test('turneringen: !kulrace efter målet startar nästa omgång direkt, och turneringen överlever en omladdning', () => {
  let lagring, falt;
  const a = sida();
  try {
    const K = a.window.VyraKulrace, w = ny({ id: 'cup', krAnmalan: 10, krLopp: 3 });
    a.window.state.widgets.push(w);
    for (let i = 0; i < 5; i++) K.hantera(w, med(i, T0 + i), T0 + i);
    let t = K.lage(w).t1;
    while (K.fas(w, t).fas === 'lopp') t += 250;
    assert.equal(K.hantera(w, chatt('!kulrace', t + K.MAL_MS + 500, { isModerator: true }), t + K.MAL_MS + 500), 'nasta');
    assert.equal(K.lage(w).heat, 2);
    assert.equal(K.lage(w).resultat.length, 1);
    falt = [...K.lage(w).deltagare.map(d => d.id)];
    lagring = { 'vyra-kulrace-cup': a.window.localStorage.getItem('vyra-kulrace-cup') };
  } finally { a.window.close(); }
  const b = sida(undefined, lagring);
  try {
    const K = b.window.VyraKulrace, w = ny({ id: 'cup', krAnmalan: 10, krLopp: 3 });
    b.window.state.widgets.push(w);
    const s = K.lage(w);
    assert.equal(s.heat, 2); assert.equal(s.cupLangd, 3); assert.equal(s.resultat.length, 1);
    assert.deepEqual([...s.deltagare.map(d => d.id)], falt, 'samma tre i semifinalen efter omladdningen');
    assert.equal(K.banaFor(s), 1);
  } finally { b.window.close(); }
});

// ---------------------------------------------------------------- kameran (David 2026-12-11: "banan är liten")
test('kameran: står på fållan under anmälan, följer den främsta kulan nedför banan och står på målet efteråt', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace, VH = M.SKARM_H;
    const deltagare = Array.from({ length: 8 }, (_, i) => ({ id: 'd' + i, namn: 'D' + i, farg: '#ff0000', bild: '' }));
    assert.equal(K.kameraMal({ fas: 'anmalan', deltagare }), 0);
    assert.equal(K.kameraMal({ fas: 'vila' }), 0);
    const k = M.skapaKorning({ fro: M.fro('kamera'), platsFro: 2, antal: 8, stang: false });
    let hogst = 0, forra = -1;
    for (let steg = 60; !k.klara; steg += 60) {
      M.stega(k, steg);
      const kam = K.kameraMal({ fas: 'lopp', k, steg: k.steg, deltagare });
      assert.ok(kam >= 0 && kam <= M.H - VH, `kameran utanför banan: ${kam}`);
      if (k.klara) break;
      // Den främsta kulan på banan syns alltid, under rubriken och med banan framför sig.
      const forst = M.placeringar(k).find(n => !k.klar[n]), y = k.y[forst] - kam;
      assert.ok(y >= 0 && y <= (kam < M.H - VH ? VH * 0.6 : VH), `ledaren ${y.toFixed(0)} enheter ner i bilden`);
      hogst = Math.max(hogst, kam); forra = kam;
    }
    assert.ok(hogst > M.H - VH - 400, 'kameran kom aldrig ner mot målet');
    M.stega(k, M.MAX_STEG);
    assert.equal(K.kameraMal({ fas: 'lopp', k, steg: k.steg, deltagare }), M.H - VH, 'alla i mål: kameran står på målet');
    assert.equal(K.kameraMal({ fas: 'mal', k, steg: k.steg, deltagare }), M.H - VH);
    assert.ok(forra >= 0);
  } finally { dom.window.close(); }
});

test('ett lopp tar en knapp minut: vinnaren efter 35–60 s med 16 kulor', () => {
  const tider = [];
  for (let s = 0; s < 12; s++) {
    const r = M.korHelt({ fro: M.fro('langd#' + s), platsFro: M.fro('p#' + s), antal: 16, stang: false });
    tider.push(r.korning.malSteg[r.ordning[0]] / M.HZ);
  }
  for (const t of tider) assert.ok(t >= 35 && t <= 60, `vinnaren efter ${t.toFixed(1)} s`);
  console.log(`[Kulrace] vinnartider ${tider.map(t => t.toFixed(0)).join(', ')} s`);
});

test('kartan: syns bara under loppet, med start, mål, kamerans ruta och en prick per kula på banan', () => {
  const dom = sida();
  try {
    const K = dom.window.VyraKulrace;
    // En duk som minns fyllfärgen och var den fyllde, så att kartans delar går att hitta.
    const ritat = () => {
      const fyllt = [], bagar = [], grad = { addColorStop() {} };
      let farg = '';
      const g = new Proxy({ measureText: t => ({ width: String(t).length * 12 }), createLinearGradient: () => grad, createRadialGradient: () => grad,
        fillRect: (x, y, b, h) => fyllt.push({ x, y, b, h, farg }), arc: (x, y, r) => bagar.push({ x, y, r, farg }) },
      { get: (o, n) => (n in o ? o[n] : () => {}), set: (o, n, v) => { if (n === 'fillStyle') farg = v; return true; } });
      return { g, fyllt, bagar };
    };
    const deltagare = Array.from({ length: 6 }, (_, i) => ({ id: 'd' + i, namn: 'D' + i, farg: '#12345' + i, bild: '' }));
    const k = M.skapaKorning({ fro: M.fro('karta'), platsFro: 1, antal: 6 });
    M.stega(k, 20 * M.HZ);
    const inst = K.inst(ny());
    const lopp = ritat();
    K.ritaScen(lopp.g, 300, 533, { inst, fas: 'lopp', k, steg: k.steg, deltagare, ms: 0 });
    const iKartan = p => p.x >= 670 && p.x <= 700;
    assert.ok(lopp.fyllt.some(p => iKartan(p) && p.farg === '#7ed957'), 'starten saknas på kartan');
    assert.ok(lopp.fyllt.filter(p => iKartan(p) && (p.farg === '#151515' || p.farg === '#f4ecdc')).length >= 6, 'målflaggan saknas på kartan');
    const prickar = lopp.bagar.filter(p => iKartan(p) && /^#12345\d$/.test(p.farg));
    assert.equal(prickar.length, k.antal - k.klara, 'en prick per kula som är kvar på banan');
    // Ledaren har en guldring bakom sin prick.
    assert.ok(lopp.bagar.some(p => iKartan(p) && p.farg === '#ffc24a'));
    const anmalan = ritat();
    K.ritaScen(anmalan.g, 300, 533, { inst, fas: 'anmalan', kvar: 9000, deltagare, platsFro: 1, ms: 0 });
    assert.ok(!anmalan.fyllt.some(p => iKartan(p) && p.farg === '#7ed957'), 'kartan ska inte synas under anmälan');
  } finally { dom.window.close(); }
});
