'use strict';
// FISKA (fiska.js + fiska-modell.js, David 2026-12-08). Proven vaktar kontraktet:
//   * samma händelser ger samma kväll — oavsett ankomstordning, hur ofta den ritas, en omladdning, en händelse som
//     kommer sent, basen som långa kvällar viks in i, och två OBS-källor som får samma ström,
//   * oddsen: 70 / 22 / 7 / 1 över många kast, och turen flyttar dem så som panelen säger,
//   * gåvor krävs aldrig: ett kast utan gåva och utan likes kan bli legendariskt,
//   * guldbetet: samma för alla gåvor, ett åt gången, går åt i kastet,
//   * likes-taket: sjöns gemensamma bettmätare stannar på 100 % och töms,
//   * väntetiden mot spam, samlingen och topplistan (som aldrig avslöjar en fångst innan den syns), moderatorkommandona,
//   * en dold widget ritas aldrig, panelen och förhandsbilden, testmanuset,
//   * ritningen: inget utanför kortet, ingen text under 16 px, inga etiketter på varandra (också över många slumpade
//     kvällar), sjön rör sig också när den är tom, den legendariska upptakten släcker allt annat, studions exempel.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const M = require(path.join(ROOT, 'fiska-modell.js'));
const F = require(path.join(ROOT, 'widget-factory.js'));

const T0 = 1765000000000;   // fast "servertid" för händelserna, så att proven inte beror på klockan
let nr = 0;
const ny = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:fiska'), { id: 'fs-' + (++nr) }, extra);
const chatt = (i, comment, at, extra = {}) => Object.assign({ type: 'chat', userId: 'u' + i, username: 'tittare' + i, nickname: 'Tittare ' + i, comment, at }, extra);

function sida(url = 'https://vyralive.app/studio.html?overlay=1', lagring) {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url, runScripts: 'dangerously' });
  const w = dom.window;
  if (lagring) for (const [k, v] of Object.entries(lagring)) w.localStorage.setItem(k, v);
  w.eval('var wh=function(){return ""};var render=function(){window.__renders=(window.__renders||0)+1};var props=function(){return ""};var bind=function(){};var selected=null;var view="editor";');
  w.state = { widgets: [] };
  w.eval(fs.readFileSync(path.join(ROOT, 'overlay-sanitize.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'fiska-modell.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'fiska.js'), 'utf8'));
  return dom;
}

// En simulerad kväll: `antal` tittare som skriver !fiska ungefär var `takt`:e sekund, med likes och gåvor.
function kvall(fro, { antal = 30, sek = 600, takt = 35, likes = 0, gavor = 0 } = {}) {
  const r = M.slump(M.fro('sim#' + fro)), h = [];
  for (let s = 0; s < sek; s++) {
    for (let i = 0; i < antal; i++) if (r() < 1 / takt) h.push({ at: T0 + s * 1000 + Math.floor(r() * 1000), t: 'k', u: 'id:' + i });
    if (r() < likes) h.push({ at: T0 + s * 1000 + Math.floor(r() * 1000), t: 'l', u: 'id:' + Math.floor(r() * antal), n: 1 + Math.floor(r() * 15) });
    if (r() < gavor) h.push({ at: T0 + s * 1000 + Math.floor(r() * 1000), t: 'g', u: 'id:' + Math.floor(r() * antal) });
  }
  return h;
}
const signatur = kv => JSON.stringify({ kast: kv.s.kast.map(c => [c.id, c.plats, c.start, c.napp, c.sall, c.f, c.vikt, c.poang, c.bete, c.bett]), folk: Object.keys(kv.s.folk).sort().map(u => [u, kv.s.folk[u].p, kv.s.folk[u].n.join(), kv.s.folk[u].bete]), med: kv.s.med.length, fragor: kv.s.fragor.length });
const blanda = (lista, fro) => { const a = lista.slice(), r = M.slump(fro); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------------------------------------------------------------- determinism
test('ankomstordningen spelar ingen roll: blandade händelser ger exakt samma kväll', () => {
  const h = kvall('ordning', { likes: 0.5, gavor: 0.05 });
  const a = M.skapaKvall({ fro: 'x' }), b = M.skapaKvall({ fro: 'x' });
  for (const x of h) M.laggTill(a, x);
  for (const x of blanda(h, 7)) M.laggTill(b, x);
  assert.ok(a.s.kast.length > 200, 'kvällen fiskade för lite för att provet ska mäta något');
  assert.equal(signatur(b), signatur(a));
  assert.deepEqual(M.topp(b, T0 + 1e7, 5), M.topp(a, T0 + 1e7, 5));
});

test('bildfrekvensen spelar ingen roll: att rita kvällen ofta eller sällan ändrar den inte', () => {
  const h = kvall('bild', { antal: 14, sek: 240, likes: 0.4, gavor: 0.04 });
  const a = M.skapaKvall({ fro: 'x' }), b = M.skapaKvall({ fro: 'x' });
  let i = 0;
  // A ritas 60 gånger i sekunden mellan händelserna, B aldrig.
  for (let nu = T0; nu < T0 + 245000; nu += 1000 / 60) {
    while (i < h.length && h[i].at <= nu) M.laggTill(a, h[i++]);
    M.aktiva(a, nu); M.topp(a, nu, 3); M.kortVid(a, nu); M.iKo(a, nu); M.meddelandeVid(a, nu);
  }
  for (const x of h) M.laggTill(b, x);
  assert.equal(signatur(a), signatur(b));
});

test('en händelse som kommer sent räknas på sin tidsstämpel: kvällen blir som om den funnits från början', () => {
  const h = kvall('sen', { antal: 10, sek: 120, likes: 0.5, gavor: 0.1 });
  const facit = M.skapaKvall({ fro: 'x', handelser: h });
  const kv = M.skapaKvall({ fro: 'x' });
  // Var femte händelse kommer fyra sekunder sent, efter händelser som redan räknats.
  const sena = [];
  for (const [n, x] of h.entries()) {
    if (n % 5 === 0) { sena.push(x); continue; }
    while (sena.length && sena[0].at + 4000 <= x.at) M.laggTill(kv, sena.shift());
    M.laggTill(kv, x);
  }
  for (const x of sena) M.laggTill(kv, x);
  assert.equal(signatur(kv), signatur(facit));
  // Ett guldbete som kommer sent men före kastet följer med i kastet.
  const k2 = M.skapaKvall({ fro: 'y' });
  M.laggTill(k2, { at: T0 + 2000, t: 'k', u: 'id:a' });
  M.laggTill(k2, { at: T0 + 1000, t: 'g', u: 'id:a' });
  assert.equal(k2.s.kast[0].bete, true);
});

test('långa kvällar viks in i en bas, och basen ger samma kväll som hela listan och som en omladdning', () => {
  const h = kvall('bas', { antal: 60, sek: 1500, takt: 31, likes: 2, gavor: 0.2 });
  assert.ok(h.length > M.BAS_GRANS + 500, 'för få händelser för att basen ska användas');
  const kv = M.skapaKvall({ fro: 'x' });
  for (const x of h) M.laggTill(kv, x);
  assert.ok(kv.bas && kv.basAt > T0, 'basen användes aldrig');
  assert.ok(kv.handelser.length <= M.BAS_GRANS, 'händelselistan växer utan gräns');
  const hel = M.skapaKvall({ fro: 'x', handelser: h });
  const omladdad = M.skapaKvall(Object.assign({ fro: 'x' }, JSON.parse(JSON.stringify(M.tillLagring(kv)))));
  const nu = T0 + 2e6;
  assert.deepEqual(M.topp(kv, nu, 10), M.topp(hel, nu, 10));
  assert.deepEqual(M.topp(omladdad, nu, 10), M.topp(hel, nu, 10));
  for (const u of ['id:1', 'id:17', 'id:42']) assert.deepEqual(M.samling(omladdad, u, nu), M.samling(hel, u, nu));
});

test('ingen Math.random, ingen klocka i modellen, inga ljud', () => {
  for (const f of ['fiska-modell.js', 'fiska.js']) {
    const kod = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.random/.test(kod), f + ' använder Math.random');
    assert.ok(!/new Audio|AudioContext|\.play\(|<audio/.test(kod), f + ' spelar ljud');
  }
  assert.ok(!/Date\.now|new Date/.test(fs.readFileSync(path.join(ROOT, 'fiska-modell.js'), 'utf8')), 'modellen läser klockan');
});

test('två OBS-källor med samma ström visar samma kväll, även när den ena får allt sent och i oordning', () => {
  const a = sida(), b = sida();
  try {
    const wa = ny({ id: 'samma' }), wb = Object.assign({}, wa);
    a.window.state.widgets.push(wa); b.window.state.widgets.push(wb);
    const strom = [], r = M.slump(3);
    for (let j = 0; j < 400; j++) {
      const i = Math.floor(r() * 20), at = T0 + j * 450;
      const x = r();
      strom.push(x < 0.55 ? chatt(i, '!fiska', at) : x < 0.85 ? { type: 'like', userId: 'u' + i, username: 'tittare' + i, count: 1 + Math.floor(r() * 12), at } : x < 0.95 ? { type: 'gift', userId: 'u' + i, giftName: 'Rose', at } : chatt(i, '!fångst', at));
    }
    for (const e of strom) a.window.VyraFiska.hantera(wa, e, e.at);
    // B ritar och får händelserna i klumpar om fem, baklänges inom klumpen.
    for (let n = 0; n < strom.length; n += 5) for (const e of strom.slice(n, n + 5).reverse()) b.window.VyraFiska.hantera(wb, e, e.at + 3000);
    const ka = a.window.VyraFiska.stat(wa).kv, kb = b.window.VyraFiska.stat(wb).kv;
    assert.ok(ka.s.kast.length > 50);
    assert.equal(signatur(kb), signatur(ka));
    assert.equal(JSON.stringify(M.topp(kb, T0 + 1e6, 5)), JSON.stringify(M.topp(ka, T0 + 1e6, 5)));
  } finally { a.window.close(); b.window.close(); }
});

test('kvällen överlever en omladdning, och en osäker profilbild sparas aldrig', async () => {
  const a = sida();
  let lagring, fore;
  try {
    const D = a.window.VyraFiska, w = ny({ id: 'ladda' });
    a.window.state.widgets.push(w);
    D.hantera(w, chatt(1, '!fiska', T0, { profileImage: 'https://p16-sign.tiktokcdn.com/bild.jpeg' }), T0);
    D.hantera(w, chatt(2, '!fiska', T0 + 5, { profileImage: 'javascript:alert(1)', nickname: '<b onclick=x>Ö</b>' }), T0 + 5);
    for (let j = 0; j < 40; j++) D.hantera(w, chatt(3 + (j % 9), '!fiska', T0 + 1000 + j * 1700), T0 + 1000 + j * 1700);
    D.hantera(w, { type: 'gift', userId: 'u4', giftName: 'Lion', at: T0 + 20000 }, T0 + 20000);
    const st = D.stat(w);
    assert.equal(st.folk.get('id:u1').bild, 'https://p16-sign.tiktokcdn.com/bild.jpeg');
    assert.equal(st.folk.get('id:u2').bild, '', 'javascript: får aldrig bli en bild');
    fore = signatur(st.kv);
    await new Promise(r => setTimeout(r, 1200));   // kvällen sparas samlat, högst en gång i sekunden
    lagring = { 'vyra-fiska-ladda': a.window.localStorage.getItem('vyra-fiska-ladda') };
  } finally { a.window.close(); }
  assert.ok(lagring['vyra-fiska-ladda'], 'inget sparades');
  const b = sida(undefined, lagring);
  try {
    const D = b.window.VyraFiska, w = ny({ id: 'ladda' });
    b.window.state.widgets.push(w);
    const st = D.stat(w);
    assert.equal(signatur(st.kv), fore, 'omladdningen räknade fram en annan kväll');
    assert.equal(st.folk.get('id:u2').namn, '<b onclick=x>Ö</b>', 'namnet sparas som text');
    // Ett nytt frö är en ny kväll: inget följer med.
    const w2 = Object.assign({}, w, { fsFro: 'kväll-2', fsNollAt: T0 + 50000 });
    b.window.state.widgets.splice(0, 1, w2);
    assert.equal(D.stat(w2).kv.s.kast.length, 0);
  } finally { b.window.close(); }
});

// ---------------------------------------------------------------- oddsen
test('oddsen: 70 / 22 / 7 / 1 över 200 000 kast utan gåva, och guldbetet flyttar dem som panelen säger', () => {
  const kvFro = M.fro('odds'), n = 200000;
  const raknat = tur => { const c = [0, 0, 0, 0]; for (let i = 0; i < n; i++) c[M.utfall(kvFro, 0, 'id:' + (i % 1013), T0 + i * 37, tur).sall]++; return c.map(x => 100 * x / n); };
  const utan = raknat(0), med = raknat(M.TUR_BETE);
  console.log(`[Fiska] utan gåva ${utan.map(x => x.toFixed(2)).join(' / ')} %, med guldbete ${med.map(x => x.toFixed(2)).join(' / ')} %`);
  const tol = [0.5, 0.45, 0.25, 0.1];
  M.odds(0).forEach((p, s) => assert.ok(Math.abs(utan[s] - p) < tol[s], `${M.SALL_NAMN[s]}: ${utan[s].toFixed(2)} % mot ${p} %`));
  M.odds(M.TUR_BETE).forEach((p, s) => assert.ok(Math.abs(med[s] - p) < tol[s] + 0.1, `med guldbete ${M.SALL_NAMN[s]}: ${med[s].toFixed(2)} % mot ${p} %`));
  assert.deepEqual(M.odds(0), [70, 22, 7, 1]);
  // Hela kvällen, inte bara utfallet: tusentals kast genom vikningen följer samma fördelning.
  const kv = M.skapaKvall({ fro: 'odds-kvall', handelser: kvall('odds', { antal: 40, sek: 4000, takt: 31 }) });
  const c = [0, 0, 0, 0]; for (const k of kv.s.kast) c[k.sall]++;
  const tot = kv.s.kast.length;
  console.log(`[Fiska] en kväll med ${tot} kast: ${c.join(' / ')}`);
  assert.ok(tot > 2000);
  assert.ok(Math.abs(100 * c[0] / tot - 70) < 2.7 && Math.abs(100 * c[3] / tot - 1) < 0.65 && c[3] > 0, `kvällen gav ${c.join('/')} av ${tot}`);
});

test('poängen: högre sällsynthet slår alltid lägre, storleken avgör inom sällsyntheten', () => {
  for (let s = 0; s < 3; s++) assert.ok(M.poangFor(s + 1, 0) > M.poangFor(s, 1), `minsta ${M.SALL_NAMN[s + 1]} slår inte största ${M.SALL_NAMN[s]}`);
  assert.ok(M.poangFor(0, 1) > M.poangFor(0, 0));
  for (const f of M.FANGSTER) {
    assert.ok(f.min > 0 && f.max > f.min, f.id);
    assert.ok(Array.from(f.namn).length <= 16, f.namn + ' är för långt för etiketten');
  }
  assert.deepEqual(M.PER_SALL.map(l => l.length > 0), [true, true, true, true]);
  assert.equal(M.viktText(0.42), '420 g'); assert.equal(M.viktText(2.44), '2,4 kg'); assert.equal(M.viktText(612.3), '612 kg');
});

// ---------------------------------------------------------------- gåvor är aldrig ett krav
test('gåvor krävs aldrig: kast utan gåva och utan likes blir legendariska', () => {
  assert.ok(M.odds(0)[3] >= 1);
  const kv = M.skapaKvall({ fro: 'utan-gava', handelser: kvall('utan', { antal: 50, sek: 1500, takt: 31 }) });
  const leg = kv.s.kast.filter(c => c.sall === 3);
  assert.ok(leg.length >= 5, `bara ${leg.length} legendariska på ${kv.s.kast.length} kast`);
  assert.ok(leg.every(c => !c.bete && c.bett === 0));
});

test('guldbetet: alla gåvor ger samma bete, man har ett åt gången, och det går åt i kastet', () => {
  const t = e => M.tolka(Object.assign({ type: 'gift', userId: 'a' }, e));
  assert.deepEqual(t({ giftName: 'Rose', diamonds: 1 }), t({ giftName: 'Lion', diamonds: 29999, count: 99, repeatCount: 99 }));
  const kv = M.skapaKvall({ fro: 'bete' });
  assert.equal(M.laggTill(kv, { at: T0, t: 'g', u: 'id:liten' }), 'bete');
  for (let i = 0; i < 50; i++) assert.equal(M.laggTill(kv, { at: T0 + 10 + i, t: 'g', u: 'id:stor' }), i ? 'har-bete' : 'bete');
  assert.equal(kv.s.folk['id:stor'].bete, 1, 'femtio gåvor ska ge ett bete');
  M.laggTill(kv, { at: T0 + 1000, t: 'k', u: 'id:liten' });
  M.laggTill(kv, { at: T0 + 1000, t: 'k', u: 'id:stor' });
  const [a, b] = kv.s.kast;
  assert.equal(a.bete, true); assert.equal(b.bete, true);
  // Nästa kast efter väntetiden: inget bete kvar, trots femtio gåvor.
  M.laggTill(kv, { at: T0 + 40000, t: 'k', u: 'id:stor' });
  assert.equal(kv.s.kast[2].bete, false);
  // Taket: den bästa turen som finns (bete + full mätare) ger högst 4 % legendarisk.
  assert.deepEqual(M.odds(99), M.odds(M.TUR_BETE + M.TUR_LIKES));
  assert.ok(M.odds(99)[3] <= 4);
  // Avslagna gåvor ger inget bete.
  const av = M.skapaKvall({ fro: 'av' });
  M.laggTill(av, { at: T0, t: 'i', inst: { gavor: false } });
  assert.equal(M.laggTill(av, { at: T0 + 1, t: 'g', u: 'id:a' }), null);
});

// ---------------------------------------------------------------- likes
test('likes-taket: sjöns gemensamma bettmätare stannar på 100 %, ger högst halva guldbetets tur och töms på 90 sekunder', () => {
  const kv = M.skapaKvall({ fro: 'likes' });
  for (let i = 0; i < 200; i++) M.laggTill(kv, { at: T0 + i * 10, t: 'l', u: 'id:' + (i % 7), n: 100 });
  assert.equal(M.bettVid(kv, T0 + 1990), 1);
  assert.ok(Math.abs(M.bettVid(kv, T0 + 1990 + 45000) - 0.5) < 1e-9, 'mätaren ska vara halvtom efter 45 s');
  assert.equal(M.bettVid(kv, T0 + 1990 + M.BETT_TOM_MS), 0);
  // Mätaren är gemensam: den som kastar har nytta av andras likes, och kastar man två samtidigt får båda samma tur.
  M.laggTill(kv, { at: T0 + 2000, t: 'k', u: 'id:a' });
  M.laggTill(kv, { at: T0 + 2000, t: 'k', u: 'id:inte-gillat' });
  assert.deepEqual(kv.s.kast.map(c => c.bett), [100, 100]);
  // Turen från en full mätare är TUR_LIKES = halva guldbetet.
  assert.equal(M.TUR_LIKES * 2, M.TUR_BETE);
  // En like är 2 %: 25 likes ger halv mätare, från vem som helst.
  const k2 = M.skapaKvall({ fro: 'likes2' });
  M.laggTill(k2, { at: T0, t: 'l', u: 'id:b', n: 10 });
  M.laggTill(k2, { at: T0, t: 'l', u: 'id:c', n: 15 });
  assert.ok(Math.abs(M.bettVid(k2, T0) - 0.5) < 1e-9);
  // Avslagna likes fyller ingenting.
  const av = M.skapaKvall({ fro: 'av' });
  M.laggTill(av, { at: T0, t: 'i', inst: { likes: false } });
  assert.equal(M.laggTill(av, { at: T0 + 1, t: 'l', u: 'id:a', n: 50 }), null);
  assert.equal(M.bettVid(av, T0 + 2), 0);
});

// ---------------------------------------------------------------- väntetiden
test('väntetiden: den som spammar !fiska tio gånger i sekunden kastar en gång per väntetid, och aldrig två flöten', () => {
  const kv = M.skapaKvall({ fro: 'spam' });
  const svar = [];
  for (let ms = 0; ms < 60000; ms += 100) svar.push(M.laggTill(kv, { at: T0 + ms, t: 'k', u: 'id:spam' }));
  const kast = kv.s.kast.filter(c => c.u === 'id:spam');
  assert.equal(kast.length, 2, `spammaren fick ${kast.length} kast på en minut med 30 s väntetid`);
  assert.equal(kast[1].at - kast[0].at, 30000);
  assert.equal(svar.filter(s => s === 'tidigt').length, 598);
  assert.ok(kast[1].start >= kast[0].slut || kast[1].at >= kast[0].slut, 'två flöten för samma tittare samtidigt');
  // Väntetiden från panelen gäller från den tid den ändrades.
  const k2 = M.skapaKvall({ fro: 'spam2' });
  M.laggTill(k2, { at: T0, t: 'i', inst: { vila: 60000 } });
  M.laggTill(k2, { at: T0 + 10, t: 'k', u: 'id:a' });
  assert.equal(M.laggTill(k2, { at: T0 + 40000, t: 'k', u: 'id:a' }), 'tidigt');
  assert.equal(M.laggTill(k2, { at: T0 + 60010, t: 'k', u: 'id:a' }), 'kast');
});

test('många samtidigt: högst åtta flöten i vattnet, resten i kö i tidsordning, och en full sjö tar inte emot fler', () => {
  const kv = M.skapaKvall({ fro: 'ko' });
  for (let i = 0; i < 40; i++) M.laggTill(kv, { at: T0 + i * 50, t: 'k', u: 'id:' + i });
  const nu = T0 + 2100;
  assert.equal(M.aktiva(kv, nu).length, 8);
  assert.equal(new Set(M.aktiva(kv, nu).map(c => c.plats)).size, 8, 'två flöten på samma plats');
  assert.equal(M.iKo(kv, nu), M.MAX_KO);
  assert.equal(kv.s.kast.length, 8 + M.MAX_KO, 'den fulla sjön tog emot fler än kön rymmer');
  // Ingen plats används av två kast samtidigt, någonsin.
  for (const a of kv.s.kast) for (const b of kv.s.kast) if (a !== b && a.plats === b.plats) assert.ok(a.slut <= b.start || b.slut <= a.start, `${a.id} och ${b.id} på samma plats`);
  // Kön går i tidsordning.
  const koade = kv.s.kast.slice(8);
  for (let i = 1; i < koade.length; i++) assert.ok(koade[i].start >= koade[i - 1].start);
  assert.equal(kv.s.med.filter(m => m.typ === 'full').length, 1, 'meddelandet om full sjö ska komma en gång, inte en gång per kast');
});

// ---------------------------------------------------------------- samlingen och topplistan
test('samlingen och topplistan: summan av poängen, flest poäng först, och ingen fångst avslöjas innan den syns', () => {
  const kv = M.skapaKvall({ fro: 'topp', handelser: kvall('topp', { antal: 25, sek: 400 }) });
  const nu = T0 + 1e6;
  const lista = M.topp(kv, nu, 25);
  assert.ok(lista.length >= 20);
  for (let i = 1; i < lista.length; i++) assert.ok(lista[i - 1].p >= lista[i].p, 'topplistan är inte sorterad');
  for (const x of lista) {
    const egna = kv.s.kast.filter(c => c.u === x.u);
    assert.equal(x.p, egna.reduce((s, c) => s + c.poang, 0));
    assert.equal(x.antal, egna.length);
    assert.deepEqual(x.n, [0, 1, 2, 3].map(s => egna.filter(c => c.sall === s).length));
    assert.equal(x.bast.poang, Math.max(...egna.map(c => c.poang)));
  }
  // En fångst syns i samlingen först när den kommer upp ur vattnet.
  const k2 = M.skapaKvall({ fro: 'spoiler' });
  M.laggTill(k2, { at: T0, t: 'k', u: 'id:a' });
  const c = k2.s.kast[0];
  assert.equal(M.samling(k2, 'id:a', c.upp - 1).antal, 0);
  assert.deepEqual(M.topp(k2, c.upp - 1, 3), []);
  assert.equal(M.samling(k2, 'id:a', c.upp).antal, 1);
  assert.equal(M.topp(k2, c.upp, 3)[0].p, c.poang);
  // !fångst före fångsten: ingenting att visa än. Efter: samma som samlingen.
  M.laggTill(k2, { at: c.upp - 10, t: 'v', u: 'id:a' });
  assert.equal(k2.s.fragor[0].antal, 0);
  M.laggTill(k2, { at: c.upp + 30000, t: 'v', u: 'id:a' });
  assert.equal(k2.s.fragor[1].antal, 1);
  assert.equal(k2.s.fragor[1].plats, 1);
  // !fångst högst var 20:e sekund per tittare.
  assert.equal(M.laggTill(k2, { at: c.upp + 31000, t: 'v', u: 'id:a' }), null);
});

test('lika poäng: den som nådde dit först står först', () => {
  const kv = M.skapaKvall({ fro: 'lika' });
  kv.s.folk['id:b'] = Object.assign({}, { sk: 0, slut: 0, m: 0, mAt: 0, bete: 0, n: [1, 0, 0, 0], p: 10, pAt: T0 + 5, antal: 1, bast: null, vAt: 0, tAt: 0, tKvar: 0 });
  kv.s.folk['id:a'] = Object.assign({}, kv.s.folk['id:b'], { pAt: T0 + 9 });
  kv.s.toppVer++;
  assert.deepEqual(M.topp(kv, T0 + 10, 2).map(x => x.u), ['id:b', 'id:a']);
});

// ---------------------------------------------------------------- chatten och moderatorerna
test('tolka: !fiska, !fångst och !fiskar; !fiskestart och !fiskestopp bara från värd och moderator', () => {
  const t = (c, extra) => M.tolka(chatt(1, c, 1, extra));
  assert.deepEqual(t('!fiska'), { kast: true });
  assert.deepEqual(t('!Fiska nu!'), { kast: true });
  assert.deepEqual(t('! fiska'), { kast: true });
  assert.equal(t('fiska'), null, 'utan ! är det en vanlig rad');
  assert.equal(t('!fiskafiska'), null);
  assert.deepEqual(t('!fångst'), { visa: true });
  assert.deepEqual(t('!fangst'), { visa: true });
  assert.deepEqual(t('!FISKAR'), { visa: true });
  assert.equal(t('!fiskestart'), null, 'en tittare kan inte öppna sjön');
  assert.equal(t('!fiskestopp'), null, 'en tittare kan inte stänga sjön');
  assert.deepEqual(t('!fiskestart', { isModerator: true }), { start: true });
  assert.deepEqual(t('!fiskestopp', { isHost: true }), { stopp: true });
  assert.deepEqual(M.tolka({ type: 'chatcommand', name: '!fiska' }), { kast: true }, 'på chattyper bär name kommentaren');
  assert.deepEqual(M.tolka({ type: 'like', count: 15 }), { like: true, antal: 15 });
  assert.deepEqual(M.tolka({ type: 'like', count: 5000 }), { like: true, antal: 100 });
  assert.equal(M.tolka({ type: 'follow' }), null);
  assert.equal(M.tolka(null), null);
});

test('moderatorn stänger och öppnar sjön; stängd sjö tar inga kast men låter flötena i vattnet bli klara', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraFiska, w = ny();
    dom.window.state.widgets.push(w);
    assert.equal(D.hantera(w, chatt(1, '!fiska', T0), T0), 'kast');
    assert.equal(D.hantera(w, chatt(9, '!fiskestopp', T0 + 100), T0 + 100), null, 'en tittare stängde sjön');
    assert.equal(D.hantera(w, chatt(9, '!fiskestopp', T0 + 200, { isModerator: true }), T0 + 200), 'stangd-sjo');
    assert.equal(D.hantera(w, chatt(2, '!fiska', T0 + 300), T0 + 300), 'stangd');
    const kv = D.stat(w).kv;
    assert.equal(M.aktiva(kv, T0 + 3000).length, 1, 'flöten som redan låg i vattnet försvann');
    assert.equal(M.meddelandeVid(kv, T0 + 400).typ, 'stangd');
    assert.equal(D.hantera(w, chatt(9, '!fiskestart', T0 + 5000, { isHost: true }), T0 + 5000), 'oppnad');
    assert.equal(D.hantera(w, chatt(2, '!fiska', T0 + 5100), T0 + 5100), 'kast');
    // Panelens kryss är samma sak, på den tid det ändrades.
    w.fsOppen = false; w.fsOppenAt = T0 + 6000;
    assert.equal(D.hantera(w, chatt(3, '!fiska', T0 + 6500), T0 + 6500), 'stangd');
    assert.equal(D.hantera(w, chatt(3, '!fiska', T0 + 5900), T0 + 5900), 'kast', 'ett kast före stängningen räknas');
  } finally { dom.window.close(); }
});

test('panelens val blir händelser på sin tid: samma kväll i en källa som laddar om efteråt', () => {
  const dom = sida();
  try {
    const D = dom.window.VyraFiska, w = ny({ id: 'inst' });
    dom.window.state.widgets.push(w);
    D.hantera(w, chatt(1, '!fiska', T0), T0);
    Object.assign(w, { fsVila: 90, fsInstAt: T0 + 1000 });
    assert.equal(D.hantera(w, chatt(1, '!fiska', T0 + 40000), T0 + 40000), 'tidigt', 'den nya väntetiden gäller');
    const kv = D.stat(w).kv;
    const fresh = M.skapaKvall({ fro: 'kväll-1', handelser: kv.handelser });
    assert.equal(signatur(fresh), signatur(kv));
    assert.equal(kv.handelser.filter(h => h.t === 'i').length, 1, 'samma ändring lades in mer än en gång');
  } finally { dom.window.close(); }
});

// ---------------------------------------------------------------- render
test('renderaren: en duk i en transparent låda; en dold widget ritas aldrig och tar inte emot chatten', () => {
  const dom = sida();
  try {
    const win = dom.window, w = ny({ id: 'r"1' }), dold = ny({ id: 'dold', hidden: true });
    win.state.widgets.push(w, dold);
    const html = win.wh(w);
    assert.match(html, /class="widget vyra-fiska/);
    assert.match(html, /<canvas class="fs-duk" data-fs="r&quot;1"/, 'id:t ska vara escapat');
    const d = win.wh(dold);
    assert.doesNotMatch(d, /<canvas/, 'en dold widget fick en duk');
    assert.match(d, /display:none/);
    assert.equal(win.wh({ type: 'annat' }), '', 'andra typer går vidare i kedjan');
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: chatt(1, '!fiska', Date.now()) }));
    assert.equal(win.VyraFiska.stat(dold).kv.s.kast.length, 0, 'den dolda widgeten fiskade');
    assert.equal(win.VyraFiska.stat(w).kv.s.kast.length, 1, 'chatten nådde inte den synliga');
    const css = fs.readFileSync(path.join(ROOT, 'fiska.css'), 'utf8');
    assert.match(css, /\.widget\.vyra-fiska\{background:transparent!important/);
  } finally { dom.window.close(); }
});

test('i OBS skrivs noden aldrig om och render() anropas aldrig när chatten fiskar', () => {
  const dom = sida();
  try {
    const win = dom.window, w = ny({ id: 'obs' });
    win.state.widgets.push(w);
    win.document.body.insertAdjacentHTML('beforeend', win.wh(w));
    const nod = win.document.querySelector('.widget[data-id="obs"]');
    win.__renders = 0;
    const nu = Date.now();
    for (let i = 0; i < 8; i++) win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: chatt(i, '!fiska', nu + i) }));
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: { type: 'gift', userId: 'u1', at: nu + 50 } }));
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: { type: 'like', userId: 'u2', count: 9, at: nu + 60 } }));
    assert.equal(win.VyraFiska.stat(w).kv.s.kast.length, 8);
    assert.equal(win.__renders, 0, 'hela layouten ritades om');
    assert.equal(win.document.querySelector('.widget[data-id="obs"]'), nod, 'noden byttes ut');
    // En gammal händelse (mer än 15 s) räknas inte.
    win.dispatchEvent(new win.CustomEvent('vyra-live-event', { detail: chatt(20, '!fiska', nu - 60000) }));
    assert.equal(win.VyraFiska.stat(w).kv.s.kast.length, 8);
  } finally { dom.window.close(); }
});

// ---------------------------------------------------------------- ritningen, mätt
// En 2D-kontext som ritar ingenting men mäter allt: varje punkt, båge, rektangel och textruta i världens koordinater
// (transformen följs), och varje teckenstorlek. Textbredden räknas som 0,58 × storleken per tecken.
function matKontext() {
  const ut = { punkter: [], texter: [], fonter: [] };
  let T = [1, 0, 0, 1, 0, 0], font = '10px sans-serif', px = 10, align = 'start', base = 'alphabetic';
  const stack = [];
  const p = (x, y) => [T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]];
  const sk = () => Math.hypot(T[0], T[1]);
  const pkt = (x, y, r = 0) => { const [a, b] = p(x, y), s = sk() * r; ut.punkter.push([a - s, b - s, a + s, b + s]); };
  const gr = () => ({ addColorStop() {} });
  const g = {
    globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '', shadowColor: '', shadowBlur: 0,
    get font() { return font; }, set font(v) { font = v; const m = /(\d+(?:\.\d+)?)px/.exec(v); px = m ? +m[1] : 10; },
    get textAlign() { return align; }, set textAlign(v) { align = v; },
    get textBaseline() { return base; }, set textBaseline(v) { base = v; },
    save() { stack.push([T.slice(), font, px, align, base]); }, restore() { const s = stack.pop(); if (s) [T, font, px, align, base] = s; },
    setTransform(a, b, c, d, e, f) { T = [a, b, c, d, e, f]; },
    translate(x, y) { T[4] += T[0] * x + T[2] * y; T[5] += T[1] * x + T[3] * y; },
    scale(a, b) { T[0] *= a; T[1] *= a; T[2] *= b; T[3] *= b; },
    rotate(v) { const c = Math.cos(v), s = Math.sin(v), [a, b, cc, d] = T; T[0] = a * c + cc * s; T[1] = b * c + d * s; T[2] = -a * s + cc * c; T[3] = -b * s + d * c; },
    clearRect() {}, beginPath() {}, closePath() {}, fill() {}, stroke() {}, clip() {},
    moveTo: (x, y) => pkt(x, y), lineTo: (x, y) => pkt(x, y),
    quadraticCurveTo: (a, b, x, y) => pkt(x, y), bezierCurveTo: (a, b, c, d, x, y) => pkt(x, y), arcTo: (a, b, x, y) => pkt(a, b),
    arc: (x, y, r) => pkt(x, y, r), ellipse: (x, y, rx, ry) => { const [a, b] = p(x, y), s = sk(); ut.punkter.push([a - rx * s, b - ry * s, a + rx * s, b + ry * s]); },
    rect: (x, y, w, h) => { pkt(x, y); pkt(x + w, y + h); }, fillRect: (x, y, w, h) => { pkt(x, y); pkt(x + w, y + h); },
    drawImage(img, ...a) { const [x, y, w, h] = a.length >= 8 ? a.slice(4) : a.length === 4 ? a : [a[0], a[1], img.width, img.height]; pkt(x, y); pkt(x + w, y + h); },
    measureText: t => ({ width: Array.from(String(t)).length * px * 0.58 }),
    fillText(t, x, y) {
      const w = Array.from(String(t)).length * px * 0.58;
      const x0 = align === 'center' ? x - w / 2 : align === 'right' || align === 'end' ? x - w : x;
      const y0 = base === 'middle' ? y - px * 0.5 : base === 'top' ? y : y - px * 0.8, y1 = y0 + px * (base === 'middle' ? 1 : 1.05);
      const [a, b] = p(x0, y0), [c, d] = p(x0 + w, y1);
      ut.texter.push({ t: String(t), box: [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)], px: px * sk(), alfa: g.globalAlpha });
      ut.fonter.push(px * sk());
    },
    createLinearGradient: gr, createRadialGradient: gr,
  };
  return { g, ut };
}
function rita(D, sc) {
  const { g, ut } = matKontext();
  D.ritaScen(g, D.B, D.H, sc);
  return ut;
}
const LANGA = ['Wilhelmina Wåhlström_W', 'MMMMMMMMMMMMMMMMMMMMMMMM', 'Åsa-Märta Östergren', 'Ludvig', 'Bo', 'Ödön Wäståberg', 'WWWWWWWWWW', 'Mohammed Al-Rashidi', 'Kim'];
function testScen(win, w, t0, nu) {
  const D = win.VyraFiska, kv = D.testKvall(w, t0), folk = new Map();
  const st = D.stat(w);
  for (const { ms, e } of D.testManus()) {
    if (t0 + ms > nu) continue;
    const e2 = Object.assign({ at: t0 + ms }, e, { nickname: LANGA[Number(String(e.userId).slice(5)) % LANGA.length] });
    const t = M.tolka(e2), u = 'id:' + e2.userId;
    folk.set(u, { namn: e2.nickname, bild: '' });
    M.laggTill(kv, t.kast ? { at: e2.at, t: 'k', u } : t.visa ? { at: e2.at, t: 'v', u } : t.like ? { at: e2.at, t: 'l', u, n: t.antal } : { at: e2.at, t: 'g', u });
  }
  void st;
  return { inst: D.inst(w), kv, folk, nu, klocka: nu };
}

test('inget ritas utanför kortet och ingen text är mindre än 16 px — i varje skede av testet och i förhandsbilden', () => {
  const dom = sida();
  try {
    const win = dom.window, D = win.VyraFiska, w = ny({ id: 'mat' });
    win.state.widgets.push(w);
    const t0 = T0, scener = [Object.assign({ inst: D.inst(w) }, D.demo())];
    for (let ms = 0; ms <= D.TEST_MS; ms += 125) scener.push(testScen(win, w, t0, t0 + ms));
    let texter = 0, minsta = 99;
    const kort = new Set();
    for (const sc of scener) {
      const k = M.kortVid(sc.kv, sc.nu); if (k) kort.add(k.typ);
      const ut = rita(D, sc);
      for (const [x0, y0, x1, y1] of ut.punkter) assert.ok(x0 >= -0.01 && y0 >= -0.01 && x1 <= D.B + 0.01 && y1 <= D.H + 0.01, `ritat utanför kortet vid ${sc.nu - t0} ms: ${[x0, y0, x1, y1].map(v => v.toFixed(1))}`);
      for (const x of ut.texter) {
        assert.ok(x.box[0] >= 7.99 && x.box[2] <= D.B - 7.99 && x.box[1] >= 0 && x.box[3] <= D.H, `texten "${x.t}" går ut till kanten vid ${sc.nu - t0} ms: ${x.box.map(v => v.toFixed(1))}`);
        texter++;
      }
      for (const f of ut.fonter) minsta = Math.min(minsta, f);
    }
    assert.ok(texter > 2000, 'nästan ingen text ritades — provet mäter för lite');
    assert.ok(minsta >= 16, `minsta text är ${minsta} px`);
    assert.deepEqual([...kort].sort(), ['legendarisk', 'sallsynt', 'samling', 'stor', 'tavling'], 'testet visar inte alla fem korten');
  } finally { dom.window.close(); }
});

test('etiketterna står aldrig på varandra: åtta flöten med långa namn, kö, topplista och rubrik', () => {
  const dom = sida();
  try {
    const win = dom.window, D = win.VyraFiska, w = ny({ id: 'krock' });
    win.state.widgets.push(w);
    let provade = 0;
    for (let ms = 0; ms <= D.TEST_MS; ms += 125) {
      const sc = testScen(win, w, T0, T0 + ms);
      if (M.kortVid(sc.kv, sc.nu)) continue;   // ett kort täcker med flit det som står under
      const tx = rita(D, sc).texter.filter(x => x.alfa > 0.05);
      for (let a = 0; a < tx.length; a++) for (let b = a + 1; b < tx.length; b++) {
        const p = tx[a].box, q = tx[b].box;
        const over = Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 1 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 1;
        assert.ok(!over, `"${tx[a].t}" och "${tx[b].t}" krockar vid ${ms} ms`);
      }
      if (M.aktiva(sc.kv, sc.nu).length === 8) provade++;
    }
    assert.ok(provade > 10, 'provet såg aldrig åtta flöten samtidigt');
  } finally { dom.window.close(); }
});

const overlappar = (p, q, marg = 0) => Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > marg && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > marg;
// En slumpad kväll (seedad, samma varje körning): tittare med långa namn som fiskar, gillar, ger gåvor och frågar.
function slumpScen(win, w, fro, nu) {
  const D = win.VyraFiska, r = M.slump(M.fro('slump#' + fro)), antal = 6 + Math.floor(r() * 40), takt = 4 + Math.floor(r() * 40);
  const h = kvall('slump' + fro, { antal, sek: 120, takt, likes: r() * 0.8, gavor: r() * 0.2 });
  for (let i = 0; i < 6; i++) h.push({ at: T0 + Math.floor(r() * 120000), t: 'v', u: 'id:' + Math.floor(r() * antal) });
  const kv = M.skapaKvall({ fro: 'slumpkväll-' + fro, handelser: h.filter(x => x.at <= nu) });
  const folk = new Map();
  for (let i = 0; i < antal; i++) folk.set('id:' + i, { namn: LANGA[(i * 7 + fro) % LANGA.length], bild: '' });
  return { inst: D.inst(w), kv, folk, nu, klocka: nu, ytor: [] };
}

test('reserverade ytor: etiketterna överlappar aldrig varandra, någon annans flöte eller någon text — över 1 200 slumpade lägen', () => {
  const dom = sida();
  try {
    const win = dom.window, D = win.VyraFiska, w = ny({ id: 'slump' });
    win.state.widgets.push(w);
    // Rutorna själva: ingen ruta överlappar en annan, eller en annan plats flöte (med guldbetets ring).
    const rutor = D.PLATS.map(p => D.etikettRuta(p)), huvuden = D.PLATS.map(p => { const r = 13 * p.s + 9; return [p.x - r, p.y - r, p.x + r, p.y + r]; });
    rutor.forEach((a, i) => {
      assert.ok(a.x0 >= 8 && a.x1 <= D.B - 8 && a.y1 <= D.BRYGGA, `plats ${i}: rutan går utanför sjön`);
      rutor.forEach((b, j) => { if (i !== j) assert.ok(!overlappar([a.x0, a.y0, a.x1, a.y1], [b.x0, b.y0, b.x1, b.y1]), `rutorna för plats ${i} och ${j} överlappar`); });
      huvuden.forEach((h, j) => { if (i !== j) assert.ok(!overlappar([a.x0, a.y0, a.x1, a.y1], h), `plats ${i}s ruta täcker plats ${j}s flöte`); });
      // Och den egna flöten (huvudet och kroppen under det) står ovanför rutan, också när den dyker vid nappet.
      const p = D.PLATS[i];
      assert.ok(a.y0 >= p.y + 13 * p.s * 1.45, `plats ${i}s etikett ligger över sin egen flöte`);
    });
    let etiketter = 0, fulla = 0;
    for (let fro = 1; fro <= 60; fro++) {
      for (let k = 0; k < 20; k++) {
        const nu = T0 + 2000 + Math.floor(M.slump(M.fro(fro + ':' + k))() * 118000);
        const sc = slumpScen(win, w, fro, nu), ut = rita(D, sc);
        const ytor = sc.ytor.filter(y => y.typ === 'etikett');
        etiketter += ytor.length; if (ytor.length >= 7) fulla++;
        for (let a = 0; a < ytor.length; a++) {
          const ruta = rutor[ytor[a].plats], b = ytor[a].box;
          assert.ok(b[0] >= ruta.x0 - 0.01 && b[2] <= ruta.x1 + 0.01 && b[1] >= ruta.y0 - 0.01 && b[3] <= ruta.y1 + 0.01, `etiketten för plats ${ytor[a].plats} gick utanför sin ruta (kväll ${fro}, ${nu - T0} ms)`);
          for (let c = a + 1; c < ytor.length; c++) assert.ok(!overlappar(b, ytor[c].box), `två etiketter överlappar (kväll ${fro}, ${nu - T0} ms)`);
        }
        const tx = ut.texter.filter(x => x.alfa > 0.05);
        for (let a = 0; a < tx.length; a++) for (let c = a + 1; c < tx.length; c++) assert.ok(!overlappar(tx[a].box, tx[c].box, 1), `"${tx[a].t}" och "${tx[c].t}" krockar (kväll ${fro}, ${nu - T0} ms)`);
      }
    }
    assert.ok(etiketter > 3000 && fulla > 100, `provet såg för få etiketter (${etiketter}) eller för få fulla sjöar (${fulla})`);
  } finally { dom.window.close(); }
});

test('sjön lever också när den är tom: varje halv sekund rör sig något, och en inbjudan står mitt på sjön', () => {
  const dom = sida();
  try {
    const win = dom.window, D = win.VyraFiska, w = ny({ id: 'tom' });
    win.state.widgets.push(w);
    const tom = M.skapaKvall({ fro: 'tom' });
    const bild = nu => { const ut = rita(D, { inst: D.inst(w), kv: tom, folk: new Map(), nu, klocka: nu }); return { ut, sig: new Set(ut.punkter.map(p => p.map(v => Math.round(v)).join())) }; };
    let minst = Infinity;
    for (let n = 0; n < 120; n++) {
      const nu = T0 + n * 997, a = bild(nu), b = bild(nu + 500);
      let andrat = 0; for (const x of a.sig) if (!b.sig.has(x)) andrat++;
      minst = Math.min(minst, andrat);
      assert.ok(a.ut.texter.some(x => x.t === 'Skriv !fiska' && x.px >= 30), 'ingen inbjudan på den tomma sjön');
    }
    assert.ok(minst >= 40, `en halv sekund där nästan inget rörde sig (${minst} punkter)`);
    // När någon fiskar försvinner inbjudan.
    const kv = M.skapaKvall({ fro: 'en' });
    M.laggTill(kv, { at: T0, t: 'k', u: 'id:a' });
    const ut = rita(D, { inst: D.inst(w), kv, folk: new Map(), nu: T0 + 2000, klocka: T0 + 2000 });
    assert.ok(!ut.texter.some(x => x.t === 'Skriv !fiska'), 'inbjudan står kvar fast någon fiskar');
  } finally { dom.window.close(); }
});

test('den legendariska upptakten: sjön mörknar, allt annat släcks helt, kortet kommer efter upptakten och står aldrig still', () => {
  const dom = sida();
  try {
    const win = dom.window, D = win.VyraFiska, w = ny({ id: 'leg' });
    win.state.widgets.push(w);
    const sc0 = testScen(win, w, T0, T0 + D.TEST_MS), kv = sc0.kv;
    const leg = kv.s.kast.find(c => c.sall === 3), kort = M.kortplan(kv).lista.find(k => k.typ === 'legendarisk');
    assert.equal(kort.start, leg.upp + M.UPPTAKT_MS);
    const namn = new Set([...sc0.folk.values()].map(f => f.namn));
    const andras = kv.s.kast.filter(c => c !== leg);
    // Från strax efter nappet till efter kortet: ingen annans etikett eller namn syns.
    for (let nu = leg.napp + 700; nu < kort.slut; nu += 250) {
      const sc = testScen(win, w, T0, nu); sc.ytor = [];
      const ut = rita(D, sc);
      assert.equal(sc.ytor.filter(y => y.u !== leg.u).length, 0, `en annan etikett syns under upptakten vid ${nu - leg.napp} ms efter nappet`);
      const synliga = ut.texter.filter(x => x.alfa > 0.01 && x.box[1] > D.HORISONT && x.box[3] < D.BRYGGA && namn.has(x.t) && x.t !== sc.folk.get(leg.u).namn && andras.some(c => sc.folk.get(c.u).namn === x.t));
      assert.deepEqual(synliga.map(x => x.t), [], 'ett namn lyser igenom på sjön under det legendariska');
      if (nu < kort.start) assert.ok(ut.texter.some(x => /Något stort nappar/.test(x.t)), 'rubriken säger inget om upptakten');
    }
    // Kortet rör sig: inom kortets yta ändras bilden varje halv sekund.
    const inne = p => p[0] >= 28 && p[2] <= 372 && p[1] >= 204 && p[3] <= 418;
    for (let nu = kort.start + 600; nu < kort.slut - 800; nu += 500) {
      const a = new Set(rita(D, testScen(win, w, T0, nu)).punkter.filter(inne).map(p => p.map(v => Math.round(v)).join()));
      const b = rita(D, testScen(win, w, T0, nu + 500)).punkter.filter(inne).map(p => p.map(v => Math.round(v)).join());
      assert.ok(b.filter(x => !a.has(x)).length >= 20, `kortet stod still vid ${nu - kort.start} ms`);
    }
  } finally { dom.window.close(); }
});

test('studion visar märkta exempelflöten tills första händelsen; OBS visar aldrig exemplet', () => {
  const studio = sida('https://vyralive.app/studio.html'), obs = sida();
  try {
    const ws = ny({ id: 'ex' }), wo = ny({ id: 'ex' });
    studio.window.state.widgets.push(ws); obs.window.state.widgets.push(wo);
    const nu = Date.now();
    const s1 = studio.window.VyraFiska.scenWidget(ws, nu);
    assert.equal(s1.exempel, true, 'studion visar inget exempel på en tom kväll');
    assert.ok(M.aktiva(s1.kv, s1.nu).length >= 5, 'exemplet har för få flöten');
    assert.ok(rita(studio.window.VyraFiska, s1).texter.some(x => /EXEMPEL/.test(x.t)), 'exemplet är inte märkt');
    assert.ok(!obs.window.VyraFiska.scenWidget(wo, nu).exempel, 'OBS visar exemplet');
    // Första riktiga händelsen: exemplet går bort.
    studio.window.VyraFiska.hantera(ws, chatt(1, '!fiska', nu), nu);
    const s2 = studio.window.VyraFiska.scenWidget(ws, nu + 10);
    assert.ok(!s2.exempel);
    assert.ok(!rita(studio.window.VyraFiska, s2).texter.some(x => /EXEMPEL/.test(x.t)));
  } finally { studio.window.close(); obs.window.close(); }
});

// ---------------------------------------------------------------- testet, förhandsbilden, panelen
test('▶ Testa: 15 testtittare, alla fyra sällsyntheter, en legendarisk utan gåva, ett guldbete, kö, och allt klart i tid', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const win = dom.window, D = win.VyraFiska, w = ny({ id: 'test' });
    win.state.widgets.push(w);
    for (const t0 of [T0, T0 + 123457, 1800000000000]) {
      const sc = testScen(win, w, t0, t0 + D.TEST_MS), kv = sc.kv;
      assert.equal(new Set(kv.s.kast.map(c => c.u)).size, 15);
      assert.deepEqual([0, 1, 2, 3].map(s => kv.s.kast.some(c => c.sall === s)), [true, true, true, true], 'någon sällsynthet saknas');
      const leg = kv.s.kast.filter(c => c.sall === 3);
      assert.equal(leg.length, 1);
      assert.ok(!leg[0].bete && leg[0].bett === 0, 'den legendariska ska komma utan gåva och utan likes');
      assert.equal(kv.s.kast.filter(c => c.bete).length, 1, 'ett guldbete');
      assert.ok(kv.s.kast.every(c => c.slut < t0 + D.TEST_MS - 1000), 'ett kast blev inte klart före testets slut');
      assert.ok(kv.s.kast.some(c => c.start > c.at), 'ingen stod i kö');
      assert.equal(kv.handelser.filter(h => h.t === 'k').length, 16, 'det för tidiga kastet saknas i manuset');
      assert.equal(M.topp(kv, t0 + D.TEST_MS, 3).length, 3);
      const plan = M.kortplan(kv).lista;
      assert.ok(plan.some(k => k.typ === 'legendarisk') && plan.filter(k => k.typ === 'samling').length === 2);
      assert.ok(plan.every(k => k.slut <= t0 + D.TEST_MS), 'ett kort visas efter testets slut');
      // Skämtet ska synas: Bertils glasögon kommer inte upp under den legendariska upptakten eller kortet.
      const glas = kv.s.kast.find(c => c.f === 'glasogon'), legK = plan.find(k => k.typ === 'legendarisk');
      assert.ok(glas && (glas.start >= legK.slut || glas.slut <= leg[0].napp), 'glasögonen avslöjas när den legendariska fångsten släcker sjön');
      // Upptakten får vara ifred: inget annat kort under den.
      assert.equal(legK.start, leg[0].upp + M.UPPTAKT_MS);
      assert.ok(plan.every(k => k === legK || k.slut <= leg[0].napp || k.start >= legK.slut), 'ett annat kort under den legendariska upptakten');
      // Likes kommer in i omgångar under testet, så att mätaren syns fyllas och pulsera.
      assert.ok(M.bettVid(kv, t0 + 9000) > 0.5 && M.bettVid(kv, t0 + 34000) > 0.5);
    }
    // Testet rör inte den riktiga kvällen.
    D.testa(w);
    assert.equal(D.stat(w).kv.s.kast.length, 0);
    assert.ok(D.stat(w).test);
  } finally { dom.window.close(); }
});

test('förhandsbilden: sex linjer i olika skeden, guldbete, bettmätaren över hälften, napp, en fångst uppe och en topplista', () => {
  const dom = sida();
  try {
    const d = dom.window.VyraFiska.demo(), kv = d.kv, nu = d.nu;
    const akt = M.aktiva(kv, nu);
    assert.equal(akt.length, 6);
    const fas = c => nu < c.start + M.KAST_MS ? 'kast' : nu < c.napp ? 'vanta' : nu < c.upp ? 'napp' : 'upp';
    const faser = new Set(akt.map(fas));
    assert.ok(faser.has('vanta') && faser.has('napp') && faser.has('upp'), [...faser].join());
    assert.ok(akt.some(c => c.bete), 'inget guldbete syns');
    assert.ok(M.bettVid(kv, nu) > 0.5, 'bettmätaren står inte över hälften');
    // En fångst nyss uppe (sällsyntheten och den stora fångsten) och en med namn och vikt.
    assert.ok(akt.some(c => fas(c) === 'upp' && nu - c.upp < 1600) && akt.some(c => fas(c) === 'upp' && nu - c.upp > 1700));
    assert.ok(akt.some(c => fas(c) === 'upp' && c.sall === 1), 'ingen ovanlig fångst syns vid flöten');
    assert.equal(M.topp(kv, nu, 3).length, 3);
    assert.equal(M.kortVid(kv, nu), null, 'förhandsbilden ska inte täckas av ett kort');
  } finally { dom.window.close(); }
});

test('panelen: svenska, förklarar !fiska, väntetiden, oddsen i klartext, gåvor aldrig krav, frö och nollställ', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const win = dom.window, w = ny({ fsVila: 45 });
    win.state.widgets.push(w);
    win.eval('var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})}');
    win.eval(`selected=${JSON.stringify(w.id)}`);
    const html = win.props();
    for (const id of ['fsBlockHjalp', 'fsBlockSjo', 'fsBlockKast', 'fsBlockTur', 'fsBlockKvall', 'fsBlockTesta', 'fsRubrik', 'fsVila', 'fsNappMin', 'fsNappMax', 'fsLikes', 'fsGavor', 'fsOppen', 'fsFro', 'fsNoll', 'fsTesta', 'fsOdds']) assert.match(html, new RegExp('id="' + id + '"'), id + ' saknas');
    assert.match(html, /<b>!fiska<\/b>/); assert.match(html, /!fiskestopp/); assert.match(html, /!fiskestart/); assert.match(html, /!fångst/);
    assert.match(html, /var 45:e sekund/);
    assert.match(html, /<td>70 %<\/td><td>22 %<\/td><td>7 %<\/td><td>1 %<\/td>/, 'oddsen utan gåva saknas');
    assert.match(html, /<td>3 %<\/td><\/tr>/, 'oddsen med guldbete saknas');
    assert.match(html, /1 av 100 kast, också helt utan gåva/);
    assert.match(html, /aldrig bättre än 1 av 25/);
    assert.match(html, /Ingen behöver skicka något för att fiska/);
    assert.doesNotMatch(html, /×\d/, 'jargong som ×1,3 i panelen');
    // Utan gåvor försvinner guldbetets rader.
    w.fsGavor = false;
    const utan = win.props();
    assert.doesNotMatch(utan, /Med guldbete/);
  } finally { dom.window.close(); }
});

test('nollställ kvällen: nytt frö och ny starttid i widgeten, samlingarna töms, och gamla händelser räknas inte', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const D = dom.window.VyraFiska, w = ny({ id: 'noll' });
    dom.window.state.widgets.push(w);
    const nu = Date.now();
    D.hantera(w, chatt(1, '!fiska', nu), nu);
    assert.equal(D.stat(w).kv.s.kast.length, 1);
    D.nollstall(w);
    assert.notEqual(w.fsFro, 'kväll-1');
    assert.ok(w.fsNollAt >= nu);
    assert.equal(D.stat(w).kv.s.kast.length, 0);
    assert.equal(D.hantera(w, chatt(2, '!fiska', nu - 5000), nu), null, 'en händelse från före nollställningen räknades');
  } finally { dom.window.close(); }
});

test('fabriken: inom duken, ett pixel per pixel i världen, allt påslaget och sjön öppen', () => {
  const w = F.create('catalog:vyrapaket:fiska');
  assert.equal(w.type, 'templateFishing');
  assert.ok(w.x >= 0 && w.x + w.width <= 432);
  assert.ok(w.y + w.width * 520 / 400 <= 768, 'nederkanten hamnar utanför duken');
  assert.deepEqual([w.fsVila, w.fsNappMin, w.fsNappMax, w.fsLikes, w.fsGavor, w.fsOppen], [30, 4, 8, true, true, true]);
  assert.deepEqual(M.rensaInst({ vila: w.fsVila * 1000, nappMin: w.fsNappMin * 1000, nappMax: w.fsNappMax * 1000 }), M.STD_INST, 'widgetens standard och modellens standard skiljer sig');
});

// ---------------------------------------------------------------- längre kväll (David 2026-12-11)
// En kväll med egna inställningar från början. `inst` läggs ovanpå standard.
const kvallMed = (fro, inst, handelser = []) => M.skapaKvall({ fro, handelser: [{ at: T0 - 1, t: 'i', inst: Object.assign({}, M.STD_INST, inst) }].concat(handelser) });
// Lägg till allt och ge ett frö som inte beror på kvällens fisk: dubbla poäng stängs av där proven räknar poäng.
const UTAN_KF = { kvallens: false };

test('fisketävlingen: första kastet startar den, bara det som kommer upp före slutsignalen räknas, och nästa startar först med ett kast efter pausen', () => {
  const kv = kvallMed('tavling', Object.assign({ tavling: 180000 }, UTAN_KF));
  assert.equal(M.tavlingNu(kv, T0 + 10000), null, 'en tävling startade av klockan');
  M.laggTill(kv, { at: T0 + 5000, t: 'k', u: 'id:a' });
  const tv = M.senasteTavling(kv), a = kv.s.kast[0];
  assert.deepEqual([tv.nr, tv.start, tv.slut], [1, T0 + 5000, T0 + 185000]);
  // Ingen fångst syns i tävlingens topp innan den kommit upp.
  assert.deepEqual(M.tavlingTopp(kv, tv, a.upp - 1, 3), []);
  assert.deepEqual(M.tavlingTopp(kv, tv, a.upp, 3).map(x => x.u), ['id:a']);
  // Ett kast strax före slutsignalen vars fångst kommer upp efter den räknas i kvällen, inte i tävlingen.
  M.laggTill(kv, { at: T0 + 183000, t: 'k', u: 'id:b' });
  const sen = kv.s.kast[1];
  assert.equal(sen.tav, 1);
  assert.ok(sen.upp > tv.slut);
  assert.deepEqual(M.tavlingTopp(kv, tv, T0 + 200000, 3).map(x => [x.u, x.p]), [['id:a', a.poang]]);
  assert.equal(M.samling(kv, 'id:b', T0 + 200000).p, sen.poang, 'kvällen räknar fångsten');
  // Pausen: ett kast före slutsignal + paus startar ingen tävling.
  M.laggTill(kv, { at: tv.slut + M.TAV_PAUS - 1, t: 'k', u: 'id:c' });
  assert.equal(M.senasteTavling(kv).nr, 1);
  assert.equal(kv.s.kast[2].tav, undefined);
  M.laggTill(kv, { at: tv.slut + M.TAV_PAUS, t: 'k', u: 'id:d' });
  assert.equal(M.senasteTavling(kv).nr, 2);
  // Också när den sena fångsten landat i samlingen räknas den inte i tävlingen.
  assert.ok(sen.ny != null, 'den sena fångsten har inte landat — provet mäter för lite');
  assert.deepEqual(M.tavlingTopp(kv, tv, T0 + 400000, 3).map(x => [x.u, x.p]), [['id:a', a.poang]]);
  // Slutsignalen blir ett kort i kortplanen, på slutsignalens tid.
  const kort = M.kortplan(kv).lista.find(k => k.typ === 'tavling');
  assert.equal(kort.start, tv.slut);
  // Av: inga tävlingar.
  const av = kvallMed('tavling-av', { tavling: 0 });
  M.laggTill(av, { at: T0, t: 'k', u: 'id:a' });
  assert.equal(M.senasteTavling(av), null);
});

test('fisketävlingen räknas lika i varje källa: blandad ordning och sena händelser ger samma tävlingar och samma ställning', () => {
  const h = kvall('tav-sync', { antal: 25, sek: 900, takt: 30, likes: 0.4 }).map(x => x);
  const inst = { at: T0 - 1, t: 'i', inst: Object.assign({}, M.STD_INST, { tavling: 180000 }) };
  const a = M.skapaKvall({ fro: 'tav-sync', handelser: [inst].concat(h) });
  const b = M.skapaKvall({ fro: 'tav-sync' });
  for (const x of blanda([inst].concat(h), 7)) M.laggTill(b, x);
  const tav = kv => JSON.stringify(kv.s.tavlingar.map(tv => [tv.nr, tv.start, tv.slut, tv.kast]));
  assert.ok(a.s.tavlingar.length >= 3, 'för få tävlingar på en kvart');
  assert.equal(tav(b), tav(a));
  const slut = T0 + 900000;
  for (const tv of a.s.tavlingar) assert.deepEqual(M.tavlingTopp(b, b.s.tavlingar.find(x => x.nr === tv.nr) || tv, slut, 5), M.tavlingTopp(a, tv, slut, 5));
});

test('kvällens fisk: en riktig fisk som inte är legendarisk, byts var tionde minut, aldrig samma två gånger i rad, och ger dubbla poäng', () => {
  const fro = M.fro('kf');
  let forra = null;
  const sedda = new Set();
  for (let n = 0; n < 300; n++) {
    const at = n * M.KF_MS + 12345, f = M.kvallensFisk(fro, at);
    assert.ok(M.KF_LISTA.includes(f));
    assert.ok(M.FANGST[f].sall <= 2 && ['fisk', 'al'].includes(M.FANGST[f].form), f);
    assert.notEqual(f, forra, 'samma kvällens fisk två gånger i rad');
    assert.equal(M.kvallensFisk(fro, n * M.KF_MS), f, 'fönstret följer klockslaget');
    assert.equal(M.kvallensFisk(fro, (n + 1) * M.KF_MS - 1), f);
    forra = f; sedda.add(f);
  }
  assert.ok(sedda.size >= 12, 'kvällens fisk varierar för lite');
  // Fångsten av kvällens fisk får dubbla poäng; samma kast med kvällens fisk av får vanliga.
  const h = kvall('kf-kast', { antal: 30, sek: 3000, takt: 31 });
  const pa = kvallMed('kf-kast', {}, h), av = kvallMed('kf-kast', UTAN_KF, h);
  const dubbla = pa.s.kast.filter(c => c.x2);
  assert.ok(dubbla.length > 10, 'kvällens fisk nappade nästan aldrig');
  for (const c of pa.s.kast) {
    const d = av.s.kast.find(x => x.id === c.id);
    assert.equal(c.f, d.f, 'kvällens fisk ändrade en fångst');
    assert.equal(c.poang, d.poang * (c.f === M.kvallensFisk(pa.fro, c.at) ? 2 : 1));
    assert.equal(!!c.x2, c.f === M.kvallensFisk(pa.fro, c.at));
  }
  assert.ok(!av.s.kast.some(c => c.x2));
});

test('fiskealbumet: en ny art märks i samma ögonblick som den syns, albumet räknas rätt, och hela sällsyntheter och hela albumet får en rad', () => {
  // En tittare som fiskar var tionde sekund i en natt: alla arter kommer till slut.
  const h = [];
  for (let i = 0; i < 9000; i++) h.push({ at: T0 + i * 10000, t: 'k', u: 'id:flitig' });
  const kv = kvallMed('album', { vila: 10000, tavling: 0, stor: false });
  // Innan fångsten landat säger nyArt och albumEfter vad den kommer att bli; facit räknas i landningsordning.
  const gissat = new Map(), sett = new Set();
  let kollade = 0;
  const kolla = () => {
    const landade = kv.s.kast.filter(c => c.ny != null && !c.__koll).sort((a, b) => a.upp - b.upp);
    for (const c of landade) {
      c.__koll = 1;
      const facit = [!sett.has(c.f), sett.add(c.f).size];
      assert.equal(!!c.ny, facit[0]);
      if (gissat.has(c.id)) { assert.deepEqual(gissat.get(c.id), facit, 'nyArt före landning skiljer sig från facit för ' + c.id); kollade++; }
    }
  };
  const med = new Map();
  for (const x of h) {
    M.laggTill(kv, x);
    kolla();
    for (const m of kv.s.med) if (m.typ === 'album') med.set(m.at + '|' + m.x, m);
    for (const c of kv.s.vantande) if (!gissat.has(c.id)) gissat.set(c.id, [M.nyArt(kv, c), M.albumEfter(kv, c)]);
  }
  M.laggTill(kv, { at: T0 + 9000 * 10000 + 60000, t: 'o', u: '#slut' });
  kolla();
  assert.ok(kollade > 5000);
  const sam = M.samling(kv, 'id:flitig', T0 + 9000 * 10000 + 60000);
  assert.equal(sam.album, sett.size);
  const rader = [...med.values()].sort((a, b) => a.at - b.at);
  assert.equal(sett.size, M.FANGSTER.length, 'en natts fiske gav inte hela albumet — provet mäter för lite');
  assert.equal(rader[rader.length - 1].x, 'alla', 'hela albumet fick ingen rad');
  assert.ok(rader.some(m => m.x === 0), 'alla vanliga fick ingen rad');
  assert.ok(rader.filter(m => m.x !== 'alla').length <= 3, 'en sällsynthet fick två rader, eller den sista fick en egen rad utöver hela albumet');
  // !album visar samlingen, med albumet.
  assert.deepEqual(M.tolka({ type: 'chat', comment: '!album' }), { visa: true });
  M.laggTill(kv, { at: T0 + 9000 * 10000 + 70000, t: 'v', u: 'id:flitig' });
  assert.equal(kv.s.fragor[kv.s.fragor.length - 1].album, sett.size);
});

// Storfisken: `n` fiskare kastar en gång var, så att storfisken nappar efter det sista.
function storKvall(fro, n = 30, inst = {}) {
  const kv = kvallMed(fro, Object.assign({ tavling: 0, storEfter: n }, UTAN_KF, inst));
  for (let i = 0; i < n; i++) M.laggTill(kv, { at: T0 + i * 100, t: 'k', u: 'id:f' + i });
  return kv;
}
test('storfisken: nappar efter rätt antal kast, målet växer med antalet fiskare, och chatten drar upp den med likes', () => {
  const kv = storKvall('stor', 30);
  assert.equal(kv.s.storar.length, 1);
  const st = kv.s.storar[0], sist = T0 + 29 * 100;
  assert.deepEqual([st.at, st.slut, st.mal], [sist + M.STOR_UPPTAKT, sist + M.STOR_UPPTAKT + M.STOR_MS, Math.min(M.STOR_MAX, Math.max(M.STOR_MIN, M.STOR_PER * 30))]);
  // Likes innan den nappat räknas inte.
  assert.equal(M.laggTill(kv, { at: st.at - 1, t: 'l', u: 'id:tidig', n: 100 }), 'like');
  // Tittare som aldrig kastat drar också, och får bonusen.
  let svar;
  for (let i = 0; svar !== 'stor-uppe'; i++) svar = M.laggTill(kv, { at: st.at + 100 + i * 50, t: 'l', u: 'id:t' + (i % 20), n: 50 });
  assert.ok(st.klar > 0);
  const tappare = Object.keys(st.hjalp);
  assert.equal(tappare.length, 20);
  for (const u of tappare) assert.equal(M.samling(kv, u, st.klar).p, M.STOR_BONUS);
  assert.equal(M.samling(kv, 'id:tidig', st.klar).p, 0, 'den som tappade för tidigt fick bonus');
  assert.ok(M.topp(kv, st.klar, 50).some(x => x.u === 'id:t0'), 'en som bara tappat syns inte i topplistan');
  assert.equal(M.laggTill(kv, { at: st.klar + 10, t: 'l', u: 'id:sen', n: 100 }), 'like', 'storfisken drog efter att den var uppe');
  assert.equal(M.kortplan(kv).lista.find(k => k.typ === 'stor').tid, st.klar);
  // Ingen ny storfisk förrän STOR_MELLAN gått, hur många kast det än blir.
  for (let i = 0; i < 60; i++) M.laggTill(kv, { at: T0 + 40000 + i * 1000, t: 'k', u: 'id:g' + i });
  assert.equal(kv.s.storar.length, 1);
  for (let i = 0; i < 30; i++) M.laggTill(kv, { at: sist + M.STOR_MELLAN + i * 1000, t: 'k', u: 'id:h' + i });
  assert.equal(kv.s.storar.length, 2);
});

test('storfisken: slits loss om chatten inte når målet, går att stänga av, kräver likes, och bonusen räknas i tävlingen', () => {
  const kv = storKvall('stor-slit', 30);
  const st = kv.s.storar[0];
  M.laggTill(kv, { at: st.at + 10, t: 'l', u: 'id:x', n: 10 });
  M.laggTill(kv, { at: st.slut + 10, t: 'l', u: 'id:x', n: 100 });
  assert.deepEqual([st.klar, st.drag], [0, 10]);
  assert.equal(M.samling(kv, 'id:x', st.slut + 100).p, 0);
  assert.equal(M.kortplan(kv).lista.find(k => k.typ === 'stor').tid, st.slut);
  assert.equal(storKvall('stor-av', 30, { stor: false }).s.storar.length, 0);
  assert.equal(storKvall('stor-utan-likes', 30, { likes: false }).s.storar.length, 0);
  // Med en tävling igång: bonusen räknas i tävlingen också.
  const tv = storKvall('stor-tav', 30, { tavling: 600000 });
  const s2 = tv.s.storar[0];
  let svar;
  for (let i = 0; svar !== 'stor-uppe'; i++) svar = M.laggTill(tv, { at: s2.at + i * 20, t: 'l', u: 'id:hjalp', n: 100 });
  const tavling = M.senasteTavling(tv);
  assert.deepEqual(M.tavlingTopp(tv, tavling, s2.klar, 50).find(x => x.u === 'id:hjalp').p, M.STOR_BONUS);
});

test('storfisken och tävlingen överlever en omladdning och en komprimerad bas: samma läge som hela listan', () => {
  const h = kvall('lang-stor', { antal: 30, sek: 2700, takt: 31, likes: 0.9 });
  const inst = { at: T0 - 1, t: 'i', inst: Object.assign({}, M.STD_INST, { tavling: 180000, storEfter: 20 }) };
  const hel = M.skapaKvall({ fro: 'lang-stor', handelser: [inst].concat(h) });
  const lopande = M.skapaKvall({ fro: 'lang-stor' });
  for (const x of [inst].concat(h)) M.laggTill(lopande, x);
  assert.ok(lopande.bas, 'kvällen komprimerades aldrig — provet mäter för lite');
  assert.ok(hel.s.storar.length >= 2 && hel.s.tavlingar.length >= 5);
  const om = M.skapaKvall(Object.assign({ fro: 'lang-stor' }, JSON.parse(JSON.stringify(M.tillLagring(lopande)))));
  const nu = T0 + 2700000 + 60000;
  for (const kv of [lopande, om]) {
    assert.deepEqual(M.topp(kv, nu, 10), M.topp(hel, nu, 10));
    const sist = M.senasteTavling(kv), hs = M.senasteTavling(hel);
    assert.deepEqual([sist.nr, sist.start], [hs.nr, hs.start]);
    assert.deepEqual(M.tavlingTopp(kv, sist, nu, 5), M.tavlingTopp(hel, hs, nu, 5));
    const ks = kv.s.storar[kv.s.storar.length - 1], hs2 = hel.s.storar[hel.s.storar.length - 1];
    assert.deepEqual([ks.nr, ks.at, ks.drag, ks.klar], [hs2.nr, hs2.at, hs2.drag, hs2.klar]);
  }
  // En bas sparad före tävlingarna och storfisken laddas utan fel.
  const gammal = JSON.parse(JSON.stringify(M.tillLagring(lopande)));
  for (const f of ['tavlingar', 'storar', 'kastN', 'storKastN', 'storSen']) delete gammal.bas[f];
  const g = M.skapaKvall(Object.assign({ fro: 'lang-stor' }, gammal));
  assert.ok(Array.isArray(g.s.tavlingar) && Array.isArray(g.s.storar));
});

test('inställningarna: tävlingens längd, storfisken och kvällens fisk, och en gammal sparad inställning får allt påslaget', () => {
  assert.deepEqual(M.rensaInst({}), M.STD_INST);
  assert.equal(M.rensaInst({ vila: 30000 }).tavling, 300000, 'en gammal inställning utan tävling');
  assert.equal(M.rensaInst({ tavling: 0 }).tavling, 0);
  assert.equal(M.rensaInst({ tavling: 600000 }).tavling, 600000);
  assert.equal(M.rensaInst({ tavling: 5 }).tavling, 30000, 'för kort tävling');
  assert.ok(!M.sammaInst(M.rensaInst({}), M.rensaInst({ stor: false })));
  assert.ok(!M.sammaInst(M.rensaInst({}), M.rensaInst({ kvallens: false })));
  assert.ok(!M.sammaInst(M.rensaInst({}), M.rensaInst({ tavling: 180000 })));
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const win = dom.window, D = win.VyraFiska, w = ny({ fsTavling: 10, fsStor: false, fsKvallens: false });
    win.state.widgets.push(w);
    assert.deepEqual([D.inst(w).tavling, D.inst(w).stor, D.inst(w).kvallens], [600000, false, false]);
    assert.deepEqual([D.stat(w).kv.s.inst.tavling, D.stat(w).kv.s.inst.stor, D.stat(w).kv.s.inst.kvallens], [600000, false, false]);
    win.eval('var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})}');
    win.eval(`selected=${JSON.stringify(w.id)}`);
    let html = win.props();
    for (const id of ['fsTavling', 'fsStor', 'fsKvallens', 'fsBlockJakt']) assert.match(html, new RegExp('id="' + id + '"'), id + ' saknas');
    assert.match(html, /<option value="10" selected>10 minuter<\/option>/);
    assert.match(html, /Fisketävling:<\/b> första !fiska startar en tävling på 10 minuter/);
    assert.doesNotMatch(html, /Storfisken:<\/b>/);
    assert.match(html, /!album/);
    w.fsStor = true; w.fsKvallens = true;
    html = win.props();
    assert.match(html, /Storfisken:<\/b>.*också den som aldrig kastat/);
    assert.match(html, /Kvällens fisk:<\/b> en art i taget ger dubbla poäng/);
  } finally { dom.window.close(); }
  const f = F.create('catalog:vyrapaket:fiska');
  assert.deepEqual([f.fsTavling, f.fsStor, f.fsKvallens], [5, true, true]);
});

test('ritningen: tävlingens ställning och tid i hörnet, slutsignalens kort, storfiskens mätare och kort, och kvällens fisk under rubriken', () => {
  const dom = sida();
  try {
    const win = dom.window, D = win.VyraFiska, w = ny({ id: 'ritlang' });
    win.state.widgets.push(w);
    const texter = sc => rita(D, sc).texter.map(x => x.t).join(' | ');
    const t0 = T0;
    const vid = ms => testScen(win, w, t0, t0 + ms);
    assert.match(texter(vid(20000)), /Tävling 1 · 0:2\d/);
    assert.match(texter(vid(33500)), /Storfisken/);
    assert.match(texter(vid(33500)), /\d+ \/ 900/);
    const storKort = texter(vid(37000));
    assert.match(storKort, /STORFISKEN ÄR UPPE!/);
    assert.match(storKort, /till alla \d+ som tappade/);
    const slut = texter(vid(44000));
    assert.match(slut, /TÄVLING 1 · SLUTSIGNAL/);
    assert.match(slut, /2\. .+ \d+ p/);
    assert.match(texter(vid(52000)), /\d+\/24 arter/);
    // Albumet vid flöten: den första fångsten märks aldrig, en andra art med "Ny art 2/24".
    for (let ms = 0; ms <= D.TEST_MS; ms += 500) assert.doesNotMatch(texter(vid(ms)), /Ny art 1\//, 'den första fångsten märktes som ny art');
    const kv2 = M.skapaKvall({ fro: 'ny-art', handelser: [{ at: T0 - 1, t: 'i', inst: Object.assign({}, M.STD_INST, { vila: 10000 }) }] });
    let c2 = null;
    for (let i = 0; i < 40 && !c2; i++) {
      M.laggTill(kv2, { at: T0 + i * 20000, t: 'k', u: 'id:x' });
      const c = kv2.s.kast[kv2.s.kast.length - 1];
      if (M.nyArt(kv2, c) && M.albumEfter(kv2, c) === 2) c2 = c;
    }
    assert.ok(c2, 'ingen andra art på fyrtio kast');
    const nu2 = c2.upp + 300;
    assert.match(texter({ inst: D.inst(w), kv: kv2, folk: new Map([['id:x', { namn: 'Ada', bild: '' }]]), nu: nu2, klocka: nu2 }), /Ny art 2\/24/);
    // Kvällens fisk byts på klockslaget: raden under rubriken säger det de första sekunderna.
    const byte = Math.ceil((t0 + 60000) / M.KF_MS) * M.KF_MS;
    const sc = Object.assign(vid(D.TEST_MS), { nu: byte + 2000, klocka: byte + 2000 });
    assert.match(texter(sc), new RegExp('Ny kvällens fisk:[^]*' + M.FANGST[M.kvallensFisk(sc.kv.fro, byte)].namn + ' ×2'));
  } finally { dom.window.close(); }
});
