'use strict';
// ARENAN (arenan.js + arenan-modell.js + spelmotor.js, David 2026-12-08). Proven vaktar kontraktet:
//   * gåvans värde per styck avgör utmanaren (Löpare, Krigare, Jätte, Titan) och en gåvoserie ger en utmanare per gåva,
//   * samma händelser ger samma kamp, hur stegen än delas upp och även när en händelse kommer sent (två OBS-källor
//     visar samma fall och samma vinnare),
//   * balansen: några rosor fäller aldrig hjälten, men en riktig våg gör det; den som gav sista slaget vinner,
//     hjälten reser sig med fullt liv och en ny omgång börjar,
//   * likes och följ räcker för att vara med (ingen gåva krävs), en delning läker,
//   * kampen avslutas bara ur tidsstämplar, och liv, omgång och rekord följer med till nästa kamp och över en omladdning,
//   * bara vyra-live-event räknas, en dold widget ritas aldrig i OBS, och inga ljud eller Math.random finns.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const M = require(path.join(ROOT, 'arenan-modell.js'));
const F = require(path.join(ROOT, 'widget-factory.js'));

const T0 = 1765000000000;   // fast "servertid", så att proven inte beror på klockan
let nr = 0;
const ny = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:arenan'), { id: 'ar-' + (++nr) }, extra);
const vem = n => ({ userId: 'u' + n, username: 'tittare' + n, nickname: 'Tittare ' + n });
const gava = (n, at, pris, antal, extra = {}) => Object.assign({ type: 'gift', giftName: 'G', diamonds: pris * antal, count: antal, at }, vem(n), extra);

function sida(url = 'https://vyralive.app/studio.html?overlay=1', lagring) {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url, runScripts: 'dangerously' });
  const w = dom.window;
  if (lagring) for (const [k, v] of Object.entries(lagring)) w.localStorage.setItem(k, v);
  w.eval('var wh=function(){return ""};var render=function(){window.__renders=(window.__renders||0)+1};var props=function(){return ""};var bind=function(){};var selected=null;var view="editor";');
  w.state = { widgets: [] };
  w.eval(fs.readFileSync(path.join(ROOT, 'overlay-sanitize.js'), 'utf8'));
  for (const f of ['spelmotor.js', 'arenan-modell.js', 'arenan.js']) w.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  return dom;
}
// Det som avgör vad tittarna ser: hjälten, utmanarna, räknarna och fallen.
const ren = x => JSON.parse(JSON.stringify(x));   // arrayer ur en annan jsdom-värld jämförs som data
const bild = k => JSON.stringify({ h: k.hjalte, u: k.utmanare, b: k.besegrade, r: k.rekord, o: k.omgang, f: k.fallna, ko: k.ko.length, s: k.steg });

// ---------------------------------------------------------------- modellen
test('nivåerna: Ros = Löpare, Finger Heart = Krigare, Hand Heart = Jätte, Galaxy = Titan, och de blir starkare uppåt', () => {
  assert.deepEqual([0, 1, 4, 5, 99, 100, 999, 1000, 30000].map(M.nivaFor), [1, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(M.NIVAER.slice(1).map(n => n.namn), ['Löpare', 'Krigare', 'Jätte', 'Titan']);
  for (let n = 2; n <= 4; n++) {
    assert.ok(M.NIVAER[n].hp > M.NIVAER[n - 1].hp && M.NIVAER[n].storlek > M.NIVAER[n - 1].storlek, 'nivå ' + n);
    assert.ok(M.NIVAER[n].skada >= M.NIVAER[n - 1].skada && M.NIVAER[n].fart < M.NIVAER[n - 1].fart, 'nivå ' + n);
  }
});

const VAG = [
  { s: 30, k: 0, t: 'u', v: 1, n: 6 }, { s: 75, k: 1, t: 'u', v: 2, n: 5 }, { s: 140, k: 2, t: 'u', v: 3, n: 2 },
  { s: 200, k: 3, t: 'h', v: 0, n: 1 }, { s: 260, k: 4, t: 'u', v: 4, n: 1 }, { s: 300, k: 1, t: 'u', v: 2, n: 4 },
];
test('samma händelser ger exakt samma kamp, hur stegen än delas upp (bildfrekvensen)', () => {
  const a = M.skapaKamp({ fro: 42 }), b = M.skapaKamp({ fro: 42 });
  for (const h of VAG) { M.laggTill(a, h); M.laggTill(b, h); }
  M.stega(a, 1800);
  for (let s = 7; s <= 1800; s += 7) M.stega(b, s);
  M.stega(b, 1800);
  assert.equal(bild(a), bild(b));
});

test('en händelse som kommer sent spolar tillbaka kampen: resultatet blir som om den funnits från början', () => {
  const i = M.skapaKamp({ fro: 9 }), sen = M.skapaKamp({ fro: 9 });
  for (const h of VAG) M.laggTill(i, h);
  M.stega(i, 1500);
  for (const h of VAG.slice(0, 3)) M.laggTill(sen, h);
  M.stega(sen, 400);                                  // händelserna 4–6 hör till steg 200–300, men kommer först nu
  for (const h of VAG.slice(3)) M.laggTill(sen, h);
  M.stega(sen, 1500);
  assert.equal(bild(sen), bild(i));
});

test('balansen: tio rosor fäller inte hjälten, men en våg med Jättar och en Titan gör det', () => {
  const lugn = M.skapaKamp({ fro: 1, maxHp: 20 });
  M.laggTill(lugn, { s: 30, k: 0, t: 'u', v: 1, n: 10 });
  M.stega(lugn, 60 * M.HZ);
  assert.equal(lugn.fallna.length, 0, 'tio Löpare fällde hjälten');
  assert.equal(lugn.besegrade, 10);
  assert.ok(lugn.hjalte.hp > 10, 'hjälten har ' + lugn.hjalte.hp + ' liv kvar');
  assert.ok(lugn.vilar > 0, 'arenan blev aldrig lugn');

  const k = M.skapaKamp({ fro: 2, maxHp: 20 });
  for (const h of VAG) M.laggTill(k, h);
  M.stega(k, 90 * M.HZ);
  assert.ok(k.fallna.length >= 1, 'vågen fällde inte hjälten');
  const f = k.fallna[0];
  assert.ok(Number.isInteger(f.segrare) && f.segrare >= 0 && f.segrare <= 4, 'vinnaren är en av deltagarna');
  assert.ok((f.topp.find(x => x[0] === f.segrare) || [0, 0])[1] > 0, 'vinnaren har skadat hjälten');
  for (let n = 1; n < f.topp.length; n++) assert.ok(f.topp[n - 1][1] >= f.topp[n][1], 'topplistan är sorterad');
});

test('garden: ett slag rakt framifrån från en Krigare tas av armarna, en Jätte slår igenom, och från sidan går slaget in', () => {
  // En utmanare som står i räckhåll och slår i nästa steg, med hjälten i vakt vänd åt `rikt`.
  const slag = (niva, rikt) => {
    const k = M.skapaKamp({ fro: 5, maxHp: 20 }), N = M.NIVAER[niva], d = M.HJALTE.radie + M.radieAv({ niva }) + N.rack * 0.9;
    k.hjalte.rikt = rikt;
    k.utmanare.push({ id: 1, k: 0, niva, x: 0, z: d, px: 0, pz: d, vx: 0, vz: 0, rikt: Math.PI, hp: 99, till: 'laddar', tStart: -N.laddning, klar: 0, anfall: 1 });
    k.nastaId = 2;
    M.stega(k, 1);
    return { hp: k.hjalte.hp, till: k.hjalte.till, fx: k.fx.map(f => f.typ) };
  };
  const krigare = slag(2, 0);
  assert.equal(krigare.hp, 20, 'garden släppte igenom Krigarens slag');
  assert.equal(krigare.till, 'block');
  assert.ok(krigare.fx.includes('block'));
  const jatte = slag(3, 0);
  assert.equal(jatte.hp, 20 - M.NIVAER[3].skada, 'Jätten ska slå igenom garden');
  assert.ok(jatte.fx.includes('hjalteTraff'));
  const sidan = slag(2, Math.PI / 2);
  assert.equal(sidan.hp, 19, 'ett slag från sidan ska gå in');
  // Garden släpper efter BLOCK_STEG, och hjälten går tillbaka i vakt.
  const k = M.skapaKamp({ fro: 5 });
  k.hjalte.till = 'block'; k.hjalte.tStart = 0;
  M.stega(k, M.BLOCK_STEG + 1);
  assert.equal(k.hjalte.till, 'vila');
});

test('en laddande Löpare eller Krigare bryts bara av jabben; raka slaget och sparken tar han emot och slår ändå', () => {
  // Hjälten slår `namn` i nästa steg mot en utmanare som laddar rakt framför honom.
  const tal = (niva, namn) => {
    const k = M.skapaKamp({ fro: 5, maxHp: 20 }), S = M.SLAG.findIndex(s => s.namn === namn), d = M.HJALTE.radie + M.radieAv({ niva }) + 0.3;
    Object.assign(k.hjalte, { till: 'slag', slag: S, tStart: -M.SLAG[S].traff, rikt: 0 });
    k.utmanare.push({ id: 1, k: 0, niva, x: 0, z: d, px: 0, pz: d, vx: 0, vz: 0, rikt: Math.PI, hp: 99, till: 'laddar', tStart: -2, klar: 0, anfall: 1, ryckt: -1e9 });
    k.nastaId = 2;
    M.stega(k, 1);
    return k.utmanare[0];
  };
  for (const niva of [1, 2]) {
    assert.equal(tal(niva, 'jabb').till, 'traff', 'jabben bryter laddningen');
    for (const namn of ['rak', 'spark']) {
      const u = tal(niva, namn);
      assert.equal(u.till, 'laddar', namn + ' ska inte bryta en nivå ' + niva + ':s laddning');
      assert.equal(u.ryckt, 0, 'träffen syns som ett ryck');
      assert.ok(u.hp < 99, 'träffen tar ändå');
    }
  }
  for (const niva of [3, 4]) assert.equal(tal(niva, 'rak').till, 'traff', 'Jättar och Titaner avbryts som förr');
  // I en duel mot en Krigare hinner han slå minst en gång (förr: aldrig), och garden tar slaget.
  let anfall = 0;
  for (let fro = 1; fro <= 10; fro++) {
    const k = M.skapaKamp({ fro, maxHp: 20 });
    M.laggTill(k, { s: 10, k: 0, t: 'u', v: 2, n: 1 });
    const sett = new Set();
    for (let s = 1; s < 1500; s++) { M.stega(k, s); for (const f of k.fx) if (f.typ === 'block' && !sett.has(f.s)) { sett.add(f.s); anfall++; } }
    assert.equal(k.hjalte.hp, 20, 'garden tar Krigarens slag');
  }
  assert.ok(anfall >= 10, 'Krigaren ska få slå i varje duel, fick ' + anfall + ' på 10');
});

test('hjälten faller, ligger fem sekunder, reser sig med fullt liv, och en ny omgång börjar med tom kö', () => {
  const k = M.skapaKamp({ fro: 3, maxHp: 5, hp: 1 });
  M.laggTill(k, { s: 30, k: 0, t: 'u', v: 3, n: 1 });
  M.laggTill(k, { s: 31, k: 1, t: 'u', v: 1, n: 30 });
  let fallSteg = 0;
  while (k.steg < 40 * M.HZ && !fallSteg) { M.stega(k, k.steg + 1); if (k.hjalte.till === 'fall') fallSteg = k.steg; }
  assert.ok(fallSteg, 'hjälten föll aldrig');
  assert.equal(k.omgang, 2); assert.equal(k.besegrade, 0); assert.equal(k.ko.length, 0, 'kön töms när hjälten faller');
  assert.equal(k.fallna[0].omgang, 1);
  M.stega(k, fallSteg + M.FALL_STEG - 2);
  assert.equal(k.hjalte.till, 'fall', 'hjälten reste sig för tidigt');
  M.stega(k, fallSteg + M.FALL_STEG + M.RES_STEG + 2);
  assert.notEqual(k.hjalte.till, 'fall');
  assert.equal(k.hjalte.hp, k.maxHp, 'hjälten reser sig med fullt liv');
});

test('köns tak och gåvoseriens tak: en jättelik serie blir högst 60 utmanare, och golvet rymmer högst 16 åt gången', () => {
  const k = M.skapaKamp({ fro: 4 });
  M.laggTill(k, { s: 30, k: 0, t: 'u', v: 1, n: 9999 });
  M.stega(k, 31);
  assert.equal(k.ko.length + k.utmanare.length, M.MAX_PER_HANDELSE, 'serien blev inte 60 utmanare');
  let mest = 0;
  for (let s = 31; s < 40 * M.HZ; s++) { M.stega(k, s); mest = Math.max(mest, k.utmanare.filter(u => u.till !== 'bort' && u.till !== 'dod').length); }
  assert.ok(mest <= M.MAX_LEVANDE, 'på golvet samtidigt: ' + mest);
  assert.ok(mest >= 10, 'golvet fylldes aldrig: ' + mest);
});

test('ingen Math.random och inga ljud i spelet; bara vyra-live-event räknas', () => {
  for (const f of ['arenan-modell.js', 'arenan.js', 'spelmotor.js']) {
    const kod = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.random/.test(kod), f + ' använder Math.random');
    assert.ok(!/\bnew Audio\b|AudioContext|\.play\(/.test(kod), f + ' spelar ljud');
  }
  const kod = fs.readFileSync(path.join(ROOT, 'arenan.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.ok(/addEventListener\('vyra-live-event'/.test(kod));
  assert.ok(!/routeLiveBattleEvent|triggerGiftFireworks/.test(kod), 'Arenan får inte lyssna på båda vägarna');
});

// ---------------------------------------------------------------- widgeten
test('fabriken: Arenan i stående 9:16, med liv, likes, följ och delning påslagna', () => {
  const w = F.create('catalog:vyrapaket:arenan');
  assert.equal(w.type, 'templateArena');
  assert.equal(w.width, 360);
  assert.equal(w.arLiv, 20); assert.equal(w.arLikes, 100);
  assert.notEqual(w.arFolj, false); assert.notEqual(w.arDela, false);
});

test('tolkningen: en gåvoserie ger en utmanare per gåva, värdet per styck avgör sorten', () => {
  const win = sida().window, A = win.VyraArenan, w = ny();
  assert.equal(A.hantera(w, gava(1, T0, 5, 3), T0), 'utmanare');            // 3 Finger Heart = 15 diamanter
  assert.equal(A.hantera(w, gava(2, T0 + 100, 1000, 1), T0 + 100), 'utmanare');
  assert.equal(A.hantera(w, gava(3, T0 + 200, 1, 500), T0 + 200), 'utmanare');
  const h = A.lage(w).handelser;
  assert.deepEqual(ren(h.map(x => [x.t, x.v, x.n])), [['u', 2, 3], ['u', 4, 1], ['u', 1, M.MAX_PER_HANDELSE]]);
  assert.equal(A.lage(w).deltagare.length, 3);
  // Samma tittare igen är samma deltagare.
  A.hantera(w, gava(1, T0 + 300, 1, 1), T0 + 300);
  assert.equal(A.lage(w).deltagare.length, 3);
  assert.equal(A.hantera(w, Object.assign({ type: 'chat', comment: 'hej', at: T0 }, vem(9)), T0), null, 'chatten skickar ingen');
});

test('likes och följ räcker för att vara med: var hundrade like och varje följ skickar en Löpare, en delning läker', () => {
  const win = sida().window, A = win.VyraArenan, w = ny();
  assert.equal(A.hantera(w, Object.assign({ type: 'like', count: 60, at: T0 }, vem(1)), T0), 'like');
  assert.equal(A.lage(w).handelser.length, 0);
  assert.equal(A.hantera(w, Object.assign({ type: 'like', count: 55, at: T0 + 50 }, vem(2)), T0 + 50), 'utmanare');
  assert.equal(A.lage(w).likeRest, 15);
  assert.equal(A.hantera(w, Object.assign({ type: 'follow', at: T0 + 80 }, vem(3)), T0 + 80), 'utmanare');
  assert.equal(A.hantera(w, Object.assign({ type: 'share', at: T0 + 90 }, vem(4)), T0 + 90), 'lak');
  assert.deepEqual(ren(A.lage(w).handelser.map(x => [x.t, x.v, x.n])), [['u', 1, 1], ['u', 1, 1], ['h', 0, 1]]);
  // Avstängt i panelen: ingenting.
  const av = ny({ arLikes: 0, arFolj: false, arDela: false });
  assert.equal(A.hantera(av, Object.assign({ type: 'like', count: 500, at: T0 }, vem(1)), T0), null);
  assert.equal(A.hantera(av, Object.assign({ type: 'follow', at: T0 }, vem(1)), T0), null);
  assert.equal(A.hantera(av, Object.assign({ type: 'share', at: T0 }, vem(1)), T0), null);
});

test('två OBS-källor med samma händelser visar samma kamp, även när den ena får en gåva sent', () => {
  const a = sida().window, b = sida().window, wa = ny(), wb = Object.assign({}, wa);
  const strom = [gava(1, T0, 1, 5), gava(2, T0 + 900, 5, 4), gava(3, T0 + 2600, 100, 2), gava(4, T0 + 4000, 1000, 1), gava(5, T0 + 5200, 5, 3)];
  for (const e of strom) a.VyraArenan.hantera(wa, e, e.at);
  // Källa B ligger efter: den sista gåvan kommer först när B redan ritat en bit förbi den.
  for (const e of strom.slice(0, 4)) b.VyraArenan.hantera(wb, e, e.at);
  b.VyraArenan.vyFor(wb, T0 + 9000);
  b.VyraArenan.hantera(wb, strom[4], T0 + 9000);
  for (const t of [T0 + 10000, T0 + 16000, T0 + 22000]) {
    const va = a.VyraArenan.vyFor(wa, t), vb = b.VyraArenan.vyFor(wb, t);
    assert.ok(va.k && vb.k, 'kampen slutade för tidigt');
    assert.equal(bild(va.k), bild(vb.k), 'skiljer vid ' + (t - T0) + ' ms');
  }
});

test('kampen avslutas ur tidsstämplar och liv, omgång och rekord följer med till nästa kamp', () => {
  const win = sida().window, A = win.VyraArenan, w = ny();
  A.hantera(w, gava(1, T0, 1, 3), T0);
  let v = A.vyFor(w, T0 + 9000);
  assert.ok(v.k && v.k.vilar > 0, 'arenan blev inte lugn');
  const hp = v.k.hjalte.hp, besegrade = v.k.besegrade;
  assert.equal(besegrade, 3);
  // Lugn i två sekunder + 15 s där en sen händelse ännu kan höra till kampen → den arkiveras.
  const slut = A.lage(w).t0 + (v.k.vilar + M.VILA_STEG) * M.STEG_MS;
  assert.ok(A.vyFor(w, slut + 14000).k, 'kampen avslutades innan en sen händelse hunnit fram');
  v = A.vyFor(w, slut + 15500);
  assert.equal(v.k, null);
  assert.equal(A.lage(w).t0, 0);
  assert.deepEqual(ren([A.lage(w).start.hp, A.lage(w).start.besegrade, A.lage(w).start.omgang]), [hp, 3, 1]);
  // Nästa gåva börjar en ny kamp på sin egen tidsstämpel, med samma räknare.
  A.hantera(w, gava(2, T0 + 60000, 5, 1), T0 + 60000);
  assert.equal(A.lage(w).t0, T0 + 60000);
  v = A.vyFor(w, T0 + 61000);
  assert.equal(v.besegrade, 3); assert.equal(v.k.hjalte.hp, hp);
});

test('läget överlever en omladdning: samma kamp ritas efter att sidan laddats om', () => {
  const win = sida().window, w = ny();
  win.state.widgets.push(w);
  for (const e of [gava(1, T0, 1, 4), gava(2, T0 + 700, 5, 2), Object.assign({ type: 'share', at: T0 + 900 }, vem(3))]) win.VyraArenan.hantera(w, e, e.at);
  const fore = win.VyraArenan.vyFor(w, T0 + 8000);
  const lagring = { ['vyra-arenan-' + w.id]: win.localStorage.getItem('vyra-arenan-' + w.id) };
  assert.ok(lagring['vyra-arenan-' + w.id], 'inget sparades');
  const om = sida(undefined, lagring).window;
  const efter = om.VyraArenan.vyFor(w, T0 + 8000);
  assert.equal(bild(efter.k), bild(fore.k));
  assert.equal(efter.s.deltagare.length, 3);
});

test('en kamp som sparats mitt i och laddas ett år senare avslutas direkt, utan att räkna fram året steg för steg', () => {
  const win = sida().window, w = ny();
  win.state.widgets.push(w);
  for (const e of [gava(1, T0, 5, 3), gava(2, T0 + 400, 100, 1)]) win.VyraArenan.hantera(w, e, e.at);
  win.VyraArenan.vyFor(w, T0 + 3000);   // mitt i striden: utmanare på golvet
  const nyckel = 'vyra-arenan-' + w.id, lagring = { [nyckel]: win.localStorage.getItem(nyckel) };
  assert.ok(JSON.parse(lagring[nyckel]).t0 > 0, 'kampen sparades inte som pågående');
  const om = sida(undefined, lagring).window, A = om.VyraArenan, ett = 365 * 24 * 3600 * 1000;
  const fore = Date.now();
  const v = A.vyFor(w, T0 + ett);
  assert.ok(Date.now() - fore < 3000, 'omladdningen tog ' + (Date.now() - fore) + ' ms');
  assert.equal(v.k, null, 'kampen avslutades inte');
  assert.equal(A.lage(w).t0, 0);
  assert.ok(A.lage(w).start.besegrade >= 4, 'utmanarna räknades inte: ' + A.lage(w).start.besegrade);
  // En ny gåva ett år senare startar en ny kamp som vanligt.
  assert.equal(A.hantera(w, gava(3, T0 + ett + 10, 1, 1), T0 + ett + 10), 'utmanare');
  assert.equal(A.lage(w).t0, T0 + ett + 10);
});

test('testet i studion sparas aldrig', () => {
  const win = sida('https://vyralive.app/studio.html').window, w = ny();
  win.state.widgets.push(w);
  win.VyraArenan.testa(w);
  assert.equal(win.VyraArenan.lage(w).test, true);
  win.VyraArenan.hantera(w, Object.assign(gava(1, Date.now(), 1, 1), { userId: 'test-1' }), Date.now());
  assert.equal(win.localStorage.getItem('vyra-arenan-' + w.id), null);
  win.VyraArenan.nollstall(w);
});

test('vyra-live-event räknas en gång; gamla händelser (historik vid omladdning) räknas inte', () => {
  const win = sida().window, w = ny();
  win.state.widgets.push(w);
  const nu = Date.now();
  win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: gava(1, nu, 5, 2) }));
  win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: gava(2, nu - 60000, 5, 2) }));
  assert.deepEqual(ren(win.VyraArenan.lage(w).handelser.map(x => [x.v, x.n])), [[2, 2]]);
  // En dold widget tar inte emot något.
  const dold = ny({ hidden: true });
  win.state.widgets.push(dold);
  win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: gava(3, nu, 1, 1) }));
  assert.equal(win.VyraArenan.lage(dold).handelser.length, 0);
});

test('renderaren: en låda i 9:16 för scenen; en dold widget ritas aldrig i OBS och får ingen scen', () => {
  const win = sida().window, w = ny({ width: 360 }), dold = ny({ hidden: true });
  const html = win.wh(w);
  assert.match(html, /class="widget vyra-arenan/);
  assert.match(html, /width:360px;height:640px/);
  assert.match(html, new RegExp(`class="vs-vard" data-vs="${w.id}"`));
  assert.ok(win.VyraSpelmotor._scener.has(String(w.id)), 'ingen scen för den synliga');
  assert.equal(win.wh(dold), '');
  assert.ok(!win.VyraSpelmotor._scener.has(String(dold.id)), 'den dolda fick en scen');
  // Stillbilden för pixelvakten: affischen i stället för WebGL.
  win.VyraArenan.stilla();
  assert.match(win.wh(w), /assets\/arenan\/affisch\.webp/);
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/arenan/affisch.webp')), 'affischen saknas');
});

test('tolka i spelmotorn: en gåvoserie, likes, följ, delning och chatt', () => {
  const win = sida().window, S = win.VyraSpelmotor;
  const g = S.tolka(gava(1, T0, 5, 3));
  assert.deepEqual([g.typ, g.antal, g.styckVarde], ['gava', 3, 5]);
  assert.deepEqual(ren(g.nyck), ['id:u1', 'u:tittare1']);
  assert.equal(S.tolka({ type: 'like', count: 7 }).antal, 7);
  assert.equal(S.tolka({ type: 'follow' }).typ, 'folj');
  assert.equal(S.tolka({ type: 'share' }).typ, 'dela');
  assert.equal(S.tolka({ type: 'chat', comment: ' hej ' }).text, 'hej');
  assert.equal(S.tolka({ type: 'okand' }), null);
  assert.equal(S.sakerBild('javascript:alert(1)'), '');
});

test('hjältens jabb och raka slag är inspelade rörelser: en ruta per 1/60 s över hela slaget, kontakten på modellens träffsteg', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'arenan.js'), 'utf8');
  const block = /\/\/ <rorelser>[\s\S]*?\/\/ <\/rorelser>/.exec(kod);
  assert.ok(block, 'blocket <rorelser> saknas i arenan.js');
  const R = new Function(block[0] + '\n; return { RORELSE_NYCKLAR, RORELSE_HZ, RORELSER };')();
  assert.equal(R.RORELSE_HZ, 60);
  assert.deepEqual(Object.keys(R.RORELSER).sort(), ['fall', 'ga', 'hugg', 'jabb', 'jogg', 'rak', 'res', 'spring', 'vakt', 'vakt2', 'vakt3', 'vakt4'], 'rundsparken är handgjord: ingen inspelning av en rundspark finns');
  // Looparna (vakt, gång, jogg, löpning): minst en halv sekund, inga hopp mellan rutorna och inget hopp i skarven från
  // sista rutan till första.
  const N0 = R.RORELSE_NYCKLAR.indexOf.bind(R.RORELSE_NYCKLAR);
  for (const namn of ['vakt', 'vakt2', 'vakt3', 'vakt4', 'ga', 'jogg', 'spring']) {
    const V = R.RORELSER[namn];
    assert.equal(V.loop, true, namn + ' är en loop');
    assert.ok(V.rutor.length >= 30, namn + ': minst en halv sekund');
    for (let i = 0; i < V.rutor.length; i++) {
      const a = V.rutor[i], c = V.rutor[(i + 1) % V.rutor.length];
      assert.ok(a.every(Number.isFinite));
      for (let k = 0; k < R.RORELSE_NYCKLAR.length; k++) assert.ok(Math.abs(c[k] - a[k]) < 0.3, `${namn}: ${R.RORELSE_NYCKLAR[k]} hoppar ${i === V.rutor.length - 1 ? 'i skarven' : 'i ruta ' + i}`);
    }
  }
  // Vakten: händerna uppe vid ansiktet, båda armbågarna kraftigt böjda i varje ruta.
  for (const v of ['vakt', 'vakt2', 'vakt3', 'vakt4']) assert.ok(R.RORELSER[v].rutor.every(r => r[N0('eL')] < -1.5 && r[N0('eR')] < -1.5), `${v}: båda händerna uppe`);
  // Gång, jogg och löpning: farten står i blocket och stiger i den ordningen, och båda knäna böjs och sträcks under
  // cykeln (det är steg, inte glid).
  assert.ok(0.7 < R.RORELSER.ga.fart && R.RORELSER.ga.fart < R.RORELSER.jogg.fart && R.RORELSER.jogg.fart < R.RORELSER.spring.fart, 'farterna: gång < jogg < löpning');
  // Jättens hugg: toppen före kontakten, båda armarna över huvudet i toppen och nere framför kroppen i kontakten,
  // och inga hopp mellan rutorna (hugget självt är snabbt: armbågen sträcks upp till 0,4 rad på en sextiondels sekund).
  const H = R.RORELSER.hugg;
  assert.ok(0 < H.topp && H.topp < H.kontakt && H.kontakt < H.rutor.length - 1, 'hugg: topp före kontakt');
  assert.ok(H.rutor[H.topp][N0('sLx')] < -1.7 && H.rutor[H.topp][N0('sRx')] < -1.7, 'hugg: armarna över huvudet i toppen');
  assert.ok(H.rutor[H.kontakt][N0('sLx')] > -1.2 && H.rutor[H.kontakt][N0('sRx')] > -1.2, 'hugg: armarna nere i kontakten');
  for (let i = 1; i < H.rutor.length; i++) for (let k = 0; k < R.RORELSE_NYCKLAR.length; k++) assert.ok(Math.abs(H.rutor[i][k] - H.rutor[i - 1][k]) < 0.5, `hugg: ${R.RORELSE_NYCKLAR[k]} hoppar i ruta ${i}`);
  // Fallet och att resa sig: hela kroppen tippar (rx, rz) och flyttas (lx, ly, lz). Fallet börjar stående och slutar
  // plant på rygg med höften nära golvet; uppresningen börjar där fallet slutade och slutar upprätt på figurens plats
  // (spelet har den kvar där), utan hopp på vägen (armarna slår i golvet med upp till 0,4 rad på en sextiondels sekund).
  const F = R.RORELSER.fall, Rs = R.RORELSER.res, v = (K, i, n) => K.rutor[i][K.nycklar.indexOf(n)];
  for (const K of [F, Rs]) for (const n of ['rx', 'rz', 'lx', 'ly', 'lz']) assert.ok(K.nycklar.includes(n));
  assert.ok(Math.abs(v(F, 0, 'rx')) < 0.2, 'fallet börjar upprätt');
  const fsl = F.rutor.length - 1;
  assert.ok(v(F, fsl, 'rx') < -1.2, 'fallet slutar på rygg');
  const hoftH = (K, i) => v(K, i, 'ly') + v(K, i, 'hy') * Math.cos(v(K, i, 'rx')) * Math.cos(v(K, i, 'rz'));
  assert.ok(hoftH(F, fsl) > 0.05 && hoftH(F, fsl) < 0.3, 'liggande: höften strax ovanför golvet');
  for (const n of ['vr', 'rx', 'lx', 'lz']) assert.ok(Math.abs(v(Rs, 0, n) - v(F, fsl, n)) < 0.3, `uppresningen börjar där fallet slutade (${n})`);
  const rs = Rs.rutor.length - 1;
  // Höftens läge i golvplanet: kroppsledens förflyttning plus höften (hy upp) vriden med Rz · Rx.
  const hx = v(Rs, rs, 'lx') - Math.sin(v(Rs, rs, 'rz')) * Math.cos(v(Rs, rs, 'rx')) * v(Rs, rs, 'hy'), hz = v(Rs, rs, 'lz') + Math.sin(v(Rs, rs, 'rx')) * v(Rs, rs, 'hy');
  assert.ok(Math.hypot(hx, hz) < 0.03, 'uppresningen slutar med höften på figurens plats');
  assert.ok(Math.abs(v(Rs, rs, 'vr')) < 0.05, 'uppresningen slutar vänd som figuren');
  assert.ok(hoftH(Rs, rs) > 0.75, 'uppresningen slutar stående');
  for (const K of [F, Rs]) for (let i = 1; i < K.rutor.length; i++) for (let k = 0; k < K.nycklar.length; k++) assert.ok(Math.abs(K.rutor[i][k] - K.rutor[i - 1][k]) < 0.45, `${K === F ? 'fall' : 'res'}: ${K.nycklar[k]} hoppar i ruta ${i}`);
  // Gångcyklerna börjar i samma ögonblick av steget (vänster lår längst fram), så att spelet kan blanda dem i samma
  // fas, och löpningen har en svävfas: höften följer inspelningens höjd i stället för att den lägsta foten alltid står
  // på golvet (då släpades foten som svingar fram längs golvet).
  for (const namn of ['ga', 'jogg', 'spring']) {
    const K = R.RORELSER[namn], k = R.RORELSE_NYCKLAR.indexOf('hLx');
    assert.ok(K.rutor.every(r => r[k] >= K.rutor[0][k]), `${namn}: börjar med vänster lår längst fram`);
  }
  const hyS = R.RORELSER.spring.rutor.map(r => r[R.RORELSE_NYCKLAR.indexOf('hy')]);
  assert.ok(Math.max(...hyS) - Math.min(...hyS) > 0.04, 'löpningen lyfter och sjunker med steget');
  for (const namn of ['ga', 'jogg', 'spring']) for (const kna of ['kL', 'kR']) {
    const v = R.RORELSER[namn].rutor.map(r => r[N0(kna)]);
    assert.ok(Math.max(...v) - Math.min(...v) > 0.5, `${namn}: ${kna} böjs och sträcks i varje steg`);
  }
  for (const S of M.SLAG.filter(s => s.namn !== 'spark')) {
    const r = R.RORELSER[S.namn];
    assert.ok(r, S.namn + ' saknar inspelning');
    assert.equal(r.rutor.length, Math.round(S.langd / M.HZ * 60) + 1, S.namn + ': en ruta per 1/60 s över slagets längd');
    for (const ruta of r.rutor) {
      assert.equal(ruta.length, R.RORELSE_NYCKLAR.length);
      assert.ok(ruta.every(Number.isFinite), S.namn + ': bara ändliga vinklar');
    }
    // Ingen led hoppar mer än 0,6 rad mellan två rutor (1/60 s): en vinkel som slår runt ±π skulle synas som ett ryck.
    for (let i = 1; i < r.rutor.length; i++) for (let k = 0; k < R.RORELSE_NYCKLAR.length; k++) if (!r.vakt.includes(R.RORELSE_NYCKLAR[k]))
      assert.ok(Math.abs(r.rutor[i][k] - r.rutor[i - 1][k]) < 0.6, `${S.namn}: ${R.RORELSE_NYCKLAR[k]} hoppar i ruta ${i}`);
    const kontakt = r.rutor[S.traff * 2], N = R.RORELSE_NYCKLAR.indexOf.bind(R.RORELSE_NYCKLAR);
    if (S.namn === 'jabb') assert.ok(kontakt[N('eL')] > -0.6 && r.vakt.includes('eR'), 'jabben: vänster arm nästan rak i kontakten, bakre handen kvar i garden');
    if (S.namn === 'rak') assert.ok(kontakt[N('eR')] > -0.6, 'raka slaget: höger arm nästan rak i kontakten');
  }
});

test('figurerna: fem MakeHuman-modeller med skelettet som poserna styr, små nog för OBS', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'arenan.js'), 'utf8');
  const fil = JSON.parse(/const MODELLFIL = (\{[^}]*\})/.exec(kod)[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"'));
  const styrda = [...kod.matchAll(/\['(\w+)', '(?:hoft|rygg|brost|nacke|sL|eL|sR|eR|hL|kL|hR|kR)', '(\w+)'/g)].flatMap(m => [m[1], m[2]]);
  assert.deepEqual(Object.keys(fil).sort(), ['1', '2', '3', '4', 'hjalte']);
  assert.equal(styrda.length, 24, 'tolv styrda ben, var och en med sitt riktningsben');
  let total = 0;
  for (const namn of Object.values(fil)) {
    const p = path.join(ROOT, 'assets/arenan/figurer', namn + '.glb');
    assert.ok(fs.existsSync(p), namn + '.glb saknas');
    const b = fs.readFileSync(p);
    total += b.length;
    assert.equal(b.readUInt32LE(0), 0x46546c67, namn + ' är ingen GLB');
    assert.ok(b.length < 2 * 1024 * 1024, namn + ' är över 2 MB');
    const json = JSON.parse(b.slice(20, 20 + b.readUInt32LE(12)).toString('utf8'));
    const noder = new Set(json.nodes.map(n => n.name));
    for (const ben of styrda) assert.ok(noder.has(ben), namn + ' saknar benet ' + ben);
    assert.equal((json.skins || []).length > 0, true, namn + ' saknar skelett');
    // Hår och ögonfransar behöver alfa: inga texturer får ha blivit JPEG.
    assert.ok((json.images || []).every(i => i.mimeType === 'image/webp'), namn + ': alla texturer ska vara WEBP');
  }
  assert.ok(total < 8 * 1024 * 1024, 'alla figurer tillsammans ska under 8 MB, är ' + total);
});

test('fotlåsningens benräkning når varje punkt dockan själv kan nå, och kroppen vänder mjukt mot ett nytt mål', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'arenan.js'), 'utf8');
  const fn = namn => { const i = kod.indexOf('  function ' + namn + '('); assert.ok(i > 0, namn + ' saknas'); const j = kod.indexOf('\n  }\n', i); return kod.slice(i, j + 4); };
  const { benIK, vand } = new Function(fn('benIK') + fn('vand') + '\nreturn { benIK, vand };')();
  // Dockans eget ben, ordningen 'XYZ' med y = 0: R = Rx(x) · Rz(z), knät Rx(k) under låret.
  const ben = (x, z, k) => {
    const kn = [0, -0.44 - 0.45 * Math.cos(k), -0.45 * Math.sin(k)];
    const a = [kn[0] * Math.cos(z) - kn[1] * Math.sin(z), kn[0] * Math.sin(z) + kn[1] * Math.cos(z), kn[2]];
    return [a[0], a[1] * Math.cos(x) - a[2] * Math.sin(x), a[1] * Math.sin(x) + a[2] * Math.cos(x)];
  };
  let s = 7;
  const slump = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 300; i++) {
    const x = -1.2 + 2.0 * slump(), z = -0.5 + 1.0 * slump(), k = 0.05 + 1.8 * slump();
    const mal = ben(x, z, k), v = benIK(...mal), fot = ben(v.x, v.z, v.k);
    assert.ok(Math.hypot(fot[0] - mal[0], fot[1] - mal[1], fot[2] - mal[2]) < 1e-6, `foten hamnar där den låstes (${x.toFixed(2)}, ${z.toFixed(2)}, ${k.toFixed(2)})`);
    assert.ok(v.k >= 0, 'knät böjs bara framåt');
  }
  // Utom räckhåll: benet sträcks rakt mot punkten i stället för att ge upp.
  const rakt = benIK(0, -2, 0);
  assert.ok(Math.abs(rakt.x) < 0.03 && Math.abs(rakt.z) < 1e-6 && rakt.k < 0.05, 'nästan rakt ben mot punkten');
  // Vändningen: aldrig mer än 14 rad/s, den kortaste vägen runt, och en halv vändning klar inom en halv sekund.
  const f = { riktVis: 0 };
  let forra = 0;
  for (let n = 0; n < 30; n++) { const r = vand(f, -3, 1 / 60); assert.ok(Math.abs(r - forra) <= 14 / 60 + 1e-9, 'högst 14 rad/s'); forra = r; }
  assert.ok(Math.abs(f.riktVis - -3) < 0.05, 'en halv vändning (3 rad) är klar inom en halv sekund');
  const g = { riktVis: 3.1 }; vand(g, -3.1, 1 / 60);
  assert.ok(g.riktVis > 3.1, 'kortaste vägen runt: från 3,1 till -3,1 är 0,08 rad, inte ett helt varv');
});

test('vakten: varje figur rör sig på sitt eget sätt och samma rörelse kommer aldrig tillbaka exakt', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'arenan.js'), 'utf8');
  const fn = namn => { const i = kod.indexOf('  function ' + namn + '('); assert.ok(i > 0, namn + ' saknas'); const j = kod.indexOf('\n  }\n', i); return kod.slice(i, j + 4); };
  const block = kod.match(/  const RORELSE_NYCKLAR[\s\S]*?\/\/ <\/rorelser>/)[0];
  const konst = namn => kod.match(new RegExp('  const ' + namn + ' = [^\n]*'))[0];
  const { vakt, N } = new Function(block + '\n' + konst('VAKTER') + '\n' + konst('frakt') +
    '\nconst NYCKLAR = RORELSE_NYCKLAR, POSE0 = {};\n' + fn('rorelse') + fn('bland') + fn('vakt') + '\nreturn { vakt, N: RORELSE_NYCKLAR };')();
  // Utmanarna får fas = id · 1,7 (utmanarePose), hjälten 0.
  const figurer = [0, 1, 2, 3, 4, 5, 6].map(id => id * 1.7);
  const skill = (a, b) => N.reduce((s, n) => s + Math.abs(a[n] - b[n]), 0) / N.length;
  for (let t = 0; t < 12; t += 0.1) for (const f of figurer) { const q = vakt(t, f); assert.ok(N.every(n => Number.isFinite(q[n]))); assert.ok(q.eL < -1.4 && q.eR < -1.4, 'händerna uppe i garden'); }
  // Inga två figurer är kloner: deras gard i medel över 20 s skiljer sig minst 0,03 rad per led. (Med en enda vakt i
  // olika fas var skillnaden 0.)
  const medel = figurer.map(f => { const m = {}; let c = 0; N.forEach(n => { m[n] = 0; }); for (let t = 0; t < 20; t += 0.05) { const q = vakt(t, f); N.forEach(n => { m[n] += q[n]; }); c++; } N.forEach(n => { m[n] /= c; }); return m; });
  for (let a = 0; a < medel.length; a++) for (let b = a + 1; b < medel.length; b++) assert.ok(skill(medel[a], medel[b]) > 0.03, `figur ${a} och ${b} står som kloner`);
  // Den gamla vakten gick igen var 0,77:e s; nu kommer ingen figur tillbaka till samma läge efter en loops längd.
  for (const f of figurer) {
    let sum = 0, n = 0;
    for (let t = 0; t < 10; t += 0.13) for (const L of [0.77, 0.9, 0.93]) { sum += skill(vakt(t, f), vakt(t + L, f)); n++; }
    assert.ok(sum / n > 0.02, 'figur med fas ' + f + ' upprepar sig');
  }
});

test('träffen: kroppen fjädrar led för led, olika varje gång, och är borta efter en dryg sekund', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'arenan.js'), 'utf8');
  const fn = namn => { const i = kod.indexOf('  function ' + namn + '('); assert.ok(i > 0, namn + ' saknas'); const j = kod.indexOf('\n  }\n', i); return kod.slice(i, j + 4); };
  const konst = namn => kod.match(new RegExp('  const ' + namn + ' = [^\n]*'))[0];
  const typ = kod.match(/  const TRAFF_TYP = \{[\s\S]*?\n  \};/)[0];
  const { fjader, traffLager, traffSteg, traffa } = new Function(konst('POSE0') + '\n' + konst('frakt') + '\n' + typ + '\n' +
    fn('fjader') + fn('traffLager') + fn('traffSteg') + fn('traffa') + '\nreturn { fjader, traffLager, traffSteg, traffa };')();
  // Fjädern: tyst före stöten, toppen 1, över målet tillbaka och sedan i vila.
  assert.equal(fjader(-0.1, 13, 0.5), 0);
  let topp = 0, minst = 0; for (let t = 0; t < 1; t += 0.002) { const v = fjader(t, 13, 0.5); topp = Math.max(topp, v); minst = Math.min(minst, v); }
  assert.ok(Math.abs(topp - 1) < 0.01 && minst < -0.05, 'toppen 1 och ett svar förbi utgångsläget');
  assert.ok(Math.abs(fjader(1.0, 13, 0.5)) < 0.02);
  // Riktningen: rakt bakåt bort från slaget ger fram = 1, åt figurens höger sida = 1.
  const r = 0.7, f = {};
  traffa(f, 'rak', -Math.sin(r), -Math.cos(r), r, 1, 1);
  assert.ok(Math.abs(f.rk.fram - 1) < 1e-9 && Math.abs(f.rk.sida) < 1e-9);
  const g = {}; traffa(g, 'spark', -Math.cos(r), Math.sin(r), r, 1, 1);
  assert.ok(Math.abs(g.rk.sida - 1) < 1e-9 && Math.abs(g.rk.fram) < 1e-9);
  // Lederna följer inte samma kurva: huvudet når sin topp efter bålen, och bålen fjädrar förbi garden innan den vilar.
  const bas = { lean: 0.1, hd: -0.06, sLz: 0.2, sRz: -0.22, eL: -1.95, eR: -2.15, sLx: -0.95, sRx: -0.7, kL: 0.5, kR: 0.42, hy: 0.9, tw: 0, sz: 0 };
  const lager = (rk, t) => traffLager(Object.assign({}, bas), Object.assign({}, rk, { t }));
  let tBal = 0, tHuv = 0, mB = 0, mH = 0, framat = false;
  for (let t = 0; t < 1.2; t += 1 / 120) {
    const p = lager(f.rk, t), b = bas.lean - p.lean, h = p.hd - bas.hd;
    if (b > mB) { mB = b; tBal = t; } if (h > mH) { mH = h; tHuv = t; }
    if (b < -0.02) framat = true;
  }
  assert.ok(mB > 0.2 && mH > 0.25, 'kroppen viker bakåt och huvudet slår bakåt');
  assert.ok(tHuv > tBal, 'huvudet släpar efter bålen');
  assert.ok(framat, 'bålen fjädrar förbi garden');
  assert.deepEqual(lager(f.rk, 1.25), bas, 'efter 1,2 s finns inget kvar av träffen');
  // Två träffar i rad på samma figur ser inte likadana ut, och en Titan rör sig mindre än en Krigare.
  const f1 = f.rk; traffa(f, 'rak', -Math.sin(r), -Math.cos(r), r, 1, 1);
  const skill = Object.keys(bas).reduce((s, n) => s + Math.abs(lager(f1, 0.12)[n] - lager(f.rk, 0.12)[n]), 0);
  assert.ok(skill > 0.05, 'två träffar blev identiska');
  const tung = {}; traffa(tung, 'rak', -Math.sin(r), -Math.cos(r), r, 1, 2.05);
  let mT = 0; for (let t = 0; t < 1.2; t += 1 / 120) mT = Math.max(mT, bas.lean - lager(tung.rk, t).lean);
  assert.ok(mT < mB * 0.7, 'Titanen viker lika mycket som en Krigare');
  // Ett slag i magen på en stor figur viker överkroppen framåt, inte bakåt.
  const mg = {}; traffa(mg, 'mage', -Math.sin(r), -Math.cos(r), r, 1, 1.38);
  let fram = 0; for (let t = 0; t < 0.5; t += 1 / 120) fram = Math.max(fram, lager(mg.rk, t).lean - bas.lean);
  assert.ok(fram > 0.1, 'magslaget viker inte kroppen framåt');
  // Steget bort från slaget börjar från stillastående (ingen kropp som rycks iväg i första bildrutan) och återtas.
  assert.ok(traffSteg(Object.assign({}, f.rk, { t: 1 / 60 }), 0.17) < 0.01);
  let s = 0; for (let t = 0; t < 1.2; t += 1 / 120) s = Math.max(s, traffSteg(Object.assign({}, f.rk, { t }), 0.17));
  assert.ok(s > 0.08 && s < 0.25);
  assert.equal(traffSteg(Object.assign({}, f.rk, { t: 1.3 }), 0.17), 0);
});
