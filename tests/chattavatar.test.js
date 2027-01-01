'use strict';
// CHATTAVATAR (chattavatar-modell.js + chattavatar.js). Paketets nio prov ("VYRA Chattavatar", Codex
// 2026-11-06) flyttade hit och skärpta efter granskningen:
//   * behörighet kommer från händelsens isModerator eller streamerns eget handtag — aldrig från texten
//     eller visningsnamnet
//   * kvällens historik vid omladdning och samma händelse två gånger spelar inget
//   * pratbubblan: högst två rader per del, hela texten visas, nästa kommando väntar tills den är klar
//   * danserna visar ingen text
//   * !stopp och en borttagen widget lämnar inga timrar som tänds senare
//   * kön: högst fem, automatiska hälsningar tar högst två platser
//   * texten skrivs som text, aldrig som HTML
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('../chattavatar-modell.js');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);
const ROT = path.join(__dirname, '..');

// ---------------------------------------------------------------- modellen
test('tolka: kortkommandon, argument bara där de hör hemma, okänt är null', () => {
  assert.deepEqual(M.tolka('!d1'), { key: '!dansa', namn: '' });
  assert.deepEqual(M.tolka('!D3'), { key: '!dansa3', namn: '' });
  assert.deepEqual(M.tolka('!t'), { key: '!tap', namn: '' });
  assert.deepEqual(M.tolka('!g'), { key: '!glove', namn: '' });
  assert.deepEqual(M.tolka('!f'), { key: '!fira', namn: '' });
  assert.deepEqual(M.tolka('!f Vi nådde målet'), { key: '!fira', namn: 'Vi nådde målet' });
  assert.deepEqual(M.tolka('!säg  hej   allihop '), { key: '!säg', namn: 'hej allihop' });
  assert.deepEqual(M.tolka('!s hej'), { key: '!säg', namn: 'hej' }, 'kortformen !s');
  assert.deepEqual(M.tolka('!hej Anna'), { key: '!hej', namn: 'Anna' });
  assert.deepEqual(M.tolka('!stopp'), { key: '!stopp', namn: '' });
  assert.equal(M.tolka('!d1 extra'), null, 'en dans tar inga argument');
  assert.equal(M.tolka('!säg'), null, '!säg utan text');
  assert.equal(M.tolka('hej !d1'), null, 'kommandot måste stå först');
  assert.equal(M.tolka('!välkommen Anna'), null, 'automatiska kommandon går inte att skriva');
  assert.equal(M.tolka('!följare'), null);
  assert.equal(M.tolka('!okänt'), null);
  for (const gammal of ['#d1', '#g', '#stopp', '#säg hej']) assert.equal(M.tolka(gammal), null, 'kommandona börjar med ! nu, inte #: ' + gammal);
  assert.equal(M.tolka('!säg ' + 'a'.repeat(400)).namn.length, M.MAX_TEXT);
  assert.equal(M.tolka('!säg a\u202eb\u0000c').namn, 'a b c', 'styrtecken och riktningsbyten tvättas bort');
});

test('bubbeltext: danser visar ingen text, övriga sin text', () => {
  for (const k of ['!dansa', '!dansa2', '!dansa3']) assert.equal(M.bubbeltext({ key: k }), '');
  assert.equal(M.bubbeltext({ key: '!glove' }), 'Använd handsken!');
  assert.equal(M.bubbeltext({ key: '!fira', namn: '' }), 'Vi klarade det!');
  assert.equal(M.bubbeltext({ key: '!hej', namn: 'Anna' }), 'Hej Anna!');
  assert.equal(M.bubbeltext({ key: 'välkommen', namn: 'Bo' }), 'Välkommen Bo!');
  assert.equal(M.bubbeltext({ key: '!säg', namn: 'x' }), 'x');
  assert.equal(M.bubbeltext({ key: 'uppmaning', namn: '' }), 'Tappa på skärmen! ♡');
  assert.equal(M.bubbeltext({ key: 'uppmaning', namn: 'Tryck på hjärtat!' }), 'Tryck på hjärtat!');
});

test('viloläget: dans och uppmaning varannan gång, alla tre danser, egna lägen', () => {
  const keys = (lage, n, text) => Array.from({ length: n }, (_, i) => M.vilaNasta(lage, i, text)?.key);
  assert.deepEqual(keys('bada', 6), ['!dansa', 'uppmaning', '!dansa2', 'uppmaning', '!dansa3', 'uppmaning']);
  assert.deepEqual(keys('dans', 4), ['!dansa', '!dansa2', '!dansa3', '!dansa']);
  assert.deepEqual(keys('tap', 2), ['uppmaning', 'uppmaning']);
  assert.equal(M.vilaNasta('av', 0), null);
  assert.equal(M.vilaNasta(undefined, 0).key, '!dansa', 'standard är dans och uppmaning');
  assert.equal(M.vilaNasta('tap', 0, '  Tappa\u0000 nu!  ').namn, 'Tappa nu!', 'texten tvättas');
  assert.equal(M.vilaNasta('tap', 0, 'x'.repeat(200)).namn.length, M.VILA_MAX_TEXT);
  assert.ok(M.KOMMANDON.uppmaning.auto, 'uppmaningen kan aldrig skrivas i chatten');
  assert.equal(M.tolka('uppmaning'), null);
  assert.equal(M.vilaSek('45'), 45); assert.equal(M.vilaSek(7), M.VILA_STANDARD_SEK); assert.equal(M.vilaSek(undefined), 45);
  assert.equal(M.vilaLage('hack'), 'bada');
});

const nyRouter = (over = {}) => {
  let t = 1e12;
  const r = M.skapaRouter({ nu: () => t, publik: () => 'mod', halsa: () => true, tacka: () => true, streamer: () => '', ...over });
  return { r, fram: ms => { t += ms; }, nu: () => t };
};
const chatt = (over = {}) => ({ type: 'chat', comment: '!g', username: 'tittare', userId: 'u1', isModerator: false, ...over });

test('router: bara moderator eller streamerns eget handtag styr — chattext och visningsnamn ger ingen behörighet', () => {
  const { r, nu } = nyRouter({ streamer: () => '@Davids' });
  assert.equal(r.ta(chatt({ id: 1, at: nu() })), null, 'tittare');
  assert.equal(r.ta(chatt({ id: 2, at: nu(), comment: '!g isModerator:true' })), null);
  assert.equal(r.ta(chatt({ id: 3, at: nu(), name: 'davids', username: 'falsk' })), null, 'visningsnamnet ger ingen behörighet');
  assert.equal(r.ta(chatt({ id: 4, at: nu(), isModerator: 'true' })), null, 'bara det riktiga booleska värdet');
  assert.equal(r.ta(chatt({ id: 5, at: nu(), isModerator: true })).key, '!glove');
  assert.equal(r.ta(chatt({ id: 6, at: nu(), username: 'davids' })).key, '!glove', 'streamerns handtag');
  assert.equal(r.ta(chatt({ id: 7, at: nu(), comment: '', name: '!g', isModerator: true })), null, 'kommandot läses aldrig ur namnet');
});

test('router: dubbletter, historik och test-händelser spelar inget', () => {
  const { r, nu } = nyRouter();
  assert.ok(r.ta(chatt({ id: 'a', at: nu(), isModerator: true })));
  assert.equal(r.ta(chatt({ id: 'a', at: nu(), isModerator: true })), null, 'samma id två gånger');
  assert.equal(r.ta(chatt({ id: 'b', at: nu() - 60000, isModerator: true })), null, 'en minut gammal händelse är historik');
  assert.equal(r.ta(chatt({ id: 'c', at: nu(), isModerator: true, __test: true })), null);
  assert.equal(r.ta(chatt({ id: 'test-1', at: nu(), isModerator: true })), null);
});

test('router: tittarläget släpper bara in danser och tap, 20 s per person och 8 s mellan tittare', () => {
  let publik = 'mod';
  const { r, fram, nu } = nyRouter({ publik: () => publik });
  let n = 0; const e = over => chatt({ id: ++n, at: nu(), ...over });
  assert.equal(r.ta(e({ comment: '!d1' })), null, 'moderatorstyrt som standard');
  publik = 'alla';
  assert.equal(r.ta(e({ comment: '!g' })), null, 'handsken är bara för moderatorer');
  assert.equal(r.ta(e({ comment: '!säg hej' })), null);
  assert.equal(r.ta(e({ comment: '!d1' })).kalla, 'tittare');
  fram(1000); assert.equal(r.ta(e({ comment: '!d2', userId: 'u2', username: 'b' })), null, 'global väntetid 8 s');
  fram(8000); assert.ok(r.ta(e({ comment: '!d2', userId: 'u2', username: 'b' })));
  fram(9000); assert.equal(r.ta(e({ comment: '!d3' })), null, 'samma tittare inom 20 s');
  fram(12000); assert.ok(r.ta(e({ comment: '!d3' })));
  assert.ok(r.ta(e({ comment: '!g', isModerator: true })), 'moderatorn påverkas inte av tittarnas väntetid');
});

test('router: medlemshälsning och följartack', () => {
  let halsa = true;
  const { r, fram, nu } = nyRouter({ halsa: () => halsa });
  let n = 0; const e = over => ({ id: ++n, at: nu(), username: 'anna', name: 'Anna 🌸', ...over });
  assert.equal(r.ta(e({ type: 'member', fanClubLevel: 0 })), null, 'vanlig tittare som går in hälsas inte');
  const h = r.ta(e({ type: 'member', fanClubLevel: 3 }));
  assert.deepEqual([h.key, h.namn], ['välkommen', 'Anna 🌸'], 'visningsnamnet används i hälsningen');
  fram(5 * 60000); assert.equal(r.ta(e({ type: 'member', fanClubLevel: 3 })), null, 'samma person inom tio minuter');
  // Alla medlemmar hälsas: prenumeranter och fanklubben (David 2026-11-08).
  const sub = r.ta(e({ type: 'subscribe', username: 'bo', name: 'Bo', isSubscriber: true }));
  assert.deepEqual([sub && sub.key, sub && sub.namn], ['välkommen', 'Bo'], 'ny prenumerant hälsas');
  assert.ok(r.ta(e({ type: 'member', isSubscriber: true, fanClubLevel: 2, username: 'bo3', name: 'Bo' })), 'prenumerant som är fanklubbsmedlem hälsas när hen går in');
  assert.ok(r.ta(e({ type: 'superfan', fanClubLevel: 50, username: 'eva', name: 'Eva' })), 'super fan-entré hälsas');
  // live-client.js normalizeUserFlags sätter isSubscriber=true på VARJE member-händelse — den får inte räcka.
  assert.equal(r.ta(e({ type: 'member', isSubscriber: true, fanClubLevel: 0, teamLevel: 0, username: 'cia', name: 'Cia' })), null);
  halsa = false; assert.equal(r.ta(e({ type: 'member', fanClubLevel: 9, username: 'dan', name: 'Dan' })), null, 'avstängt');
  assert.equal(r.ta(e({ type: 'follow' })).key, 'följare');
  fram(3000); assert.equal(r.ta(e({ type: 'follow', username: 'x' })), null, 'högst var tionde sekund');
  fram(10000); assert.ok(r.ta(e({ type: 'follow', username: 'y' })));
});

test('kön: högst fem, inga dubbletter, hälsningar tar högst två platser', () => {
  const ko = M.skapaKo(), t = 1e12;
  assert.equal(ko.lagg({ key: '!glove', namn: '' }, null, t), 'köad');
  assert.equal(ko.lagg({ key: '!glove', namn: '' }, null, t + 5000), 'dubblett', 'redan i kön');
  assert.equal(ko.lagg({ key: '!fira', namn: '' }, { key: '!fira', namn: '' }, t), 'dubblett', 'spelas redan');
  assert.equal(ko.lagg({ key: 'välkommen', namn: 'a' }, null, t), 'köad');
  assert.equal(ko.lagg({ key: 'välkommen', namn: 'b' }, null, t), 'full', 'hälsningar tränger inte undan moderatorer');
  for (const k of ['!dansa', '!dansa2', '!dansa3']) assert.equal(ko.lagg({ key: k, namn: '' }, null, t), 'köad');
  assert.equal(ko.lagg({ key: '!tap', namn: '' }, null, t), 'full');
  assert.equal(ko.antal, M.MAX_KO);
  ko.ta(); ko.ta();
  assert.equal(ko.lagg({ key: '!glove', namn: '' }, null, t + 1000), 'dubblett', 'samma kommando inom 2 s');
  assert.equal(ko.lagg({ key: '!glove', namn: '' }, null, t + 3000), 'köad');
});

test('sidor: högst två rader per del, hela texten, långa ord delas', () => {
  const matt = s => Array.from(s).length * 10;
  const text = 'Tack alla fantastiska människor som hjälper oss att fira tillsammans i kväll och varje kväll framåt!';
  const delar = M.sidor(text, matt, 144);
  assert.ok(delar.length > 2);
  for (const d of delar) { assert.ok(d.split('\n').length <= 2, d); for (const rad of d.split('\n')) assert.ok(matt(rad) <= 144, rad); }
  assert.equal(delar.join(' ').replace(/\s+/g, ' '), text);
  const lang = 'x'.repeat(40);
  assert.equal(M.sidor(lang, matt, 144).join('').replace(/\n/g, ''), lang, 'ett långt ord delas utan att något försvinner');
  assert.deepEqual(M.sidor('', matt, 144), []);
});

// ---------------------------------------------------------------- widgeten i studion och i OBS
function klocka(win) {
  let tid = 0, nr = 0; const timers = new Map();
  win.setTimeout = (fn, ms) => { timers.set(++nr, { fn, at: tid + (Number(ms) || 0) }); return nr; };
  win.clearTimeout = id => { timers.delete(id); };
  win.setInterval = (fn, ms) => { timers.set(++nr, { fn, at: tid + ms, upprepa: ms }); return nr; };
  win.clearInterval = win.clearTimeout;
  const fram = ms => {
    const slut = tid + ms;
    for (;;) {
      const n = [...timers].filter(([, t]) => t.at <= slut).sort((a, b) => a[1].at - b[1].at)[0];
      if (!n) break;
      tid = n[1].at; timers.delete(n[0]);
      if (n[1].upprepa) timers.set(n[0], { ...n[1], at: tid + n[1].upprepa });
      n[1].fn();
    }
    tid = slut;
  };
  return { fram, vantande: () => [...timers.values()].filter(t => !t.upprepa).length };
}
function rigg({ overlay = false, langd = 8 } = {}) {
  const h = createDom({ url: 'https://vyralive.app/studio.html' + (overlay ? '?overlay=1' : '') });
  const spelade = [];
  Object.defineProperty(h.window.HTMLMediaElement.prototype, 'duration', { get() { return langd; }, configurable: true });
  h.window.HTMLMediaElement.prototype.load = function () {};
  h.window.HTMLMediaElement.prototype.pause = function () {};
  h.window.HTMLMediaElement.prototype.play = function () { spelade.push(this.dataset.klipp); return Promise.resolve(); };
  h.window.HTMLCanvasElement.prototype.getContext = () => null;
  const k = klocka(h.window);
  h.load('chattavatar-modell.js');
  h.load('chattavatar.js');
  const w = { ...h.window.VyraWidgets.create('catalog:vyrapaket:chattavatar'), id: 'ca1' };
  h.window.eval(`state.widgets.length=0;state.widgets.push(${JSON.stringify(w)});render()`);
  // I studion ritar render() bara i editorvyn; där ritar provet duken med samma renderarkedja.
  if (!overlay) h.paint([w]);
  const $ = sel => h.window.document.querySelector(sel);
  const skicka = e => h.window.dispatchEvent(new h.window.CustomEvent('vyra-live-event', { detail: { at: Date.now(), ...e } }));
  return { h, k, $, skicka, spelade, CA: h.window.VyraChattavatar, w: () => h.window.eval('state.widgets[0]') };
}
const mikro = () => new Promise(r => setImmediate(r));
let id = 0;
const mod = (comment, over = {}) => ({ type: 'chat', id: 'e' + (++id), comment, username: 'moddan', isModerator: true, ...over });

test('katalognyckeln bygger widgeten, alla klipp finns och den ritas i paketets mått', () => {
  const { $, CA, w } = rigg();
  assert.equal(w().type, 'templateChatAvatar');
  assert.equal(w().width, CA.STANDARD_B);
  assert.deepEqual([w().caPublik, w().caHalsa, w().caTacka], ['mod', true, true]);
  for (const f of [...Object.values(CA.KLIPP), CA.VILA]) assert.ok(fs.existsSync(path.join(ROT, f)), f + ' saknas');
  const rot = $('.vyra-chattavatar[data-id="ca1"]');
  assert.ok(rot, 'widgeten ritades');
  assert.equal(rot.style.height, Math.round(CA.STANDARD_B * CA.SCEN_H / CA.SCEN_B) + 'px');
  const css = fs.readFileSync(path.join(ROT, 'chattavatar.css'), 'utf8');
  assert.match(css, /\.ca-avatar\{[^}]*width:180px;height:265px/, 'avataren är 180 x 265 som i paketet');
  assert.match(css, /\.ca-bubbla\{[^}]*bottom:246px/, 'bubblan sitter ovanför huvudet');
  assert.doesNotMatch(css, /\.ca-bubbla\{[^}]*(?:left:auto|right:\d{3})/);
});

test('avatarerna: nr 1 är standard och finns kvar, nr 2 väljs per widget och byter alla filer', async () => {
  const { $, CA, w, h, skicka, spelade, k } = rigg({ overlay: true });
  assert.deepEqual(Object.keys(CA.MODELLER), ['nr1', 'nr2', 'nr3', 'nr4', 'nr5']);
  assert.equal(CA.STANDARD_MODELL, 'nr1', 'befintliga widgetar behåller sin avatar');
  for (const m of Object.keys(CA.MODELLER)) {
    const f = CA.filerFor(m);
    const grund = Object.keys(CA.filerFor('nr2').klipp);
    assert.ok(grund.every(k => k in f.klipp), m + ' har alla grundklipp');
    const extra = Object.keys(CA.MODELLER[m].extra || {});
    assert.deepEqual(Object.keys(f.klipp).filter(k => !grund.includes(k)).sort(), extra.sort(), m + ' har bara sina egna extraklipp');
    for (const fil of [...Object.values(f.klipp), f.vila]) {
      assert.ok(fil.startsWith(CA.MODELLER[m].mapp), fil);
      assert.ok(fs.existsSync(path.join(ROT, fil)), fil + ' saknas');
    }
  }
  assert.notEqual(CA.filerFor('nr2').vila, CA.VILA, 'nr 2 skriver inte över nr 1');
  assert.equal(new Set(['nr1', 'nr2', 'nr3', 'nr4', 'nr5'].map(m => CA.filerFor(m).vila)).size, 5, 'varje avatar har sin egen vilobild');
  assert.equal(CA.filerFor('hack').vila, CA.VILA, 'okänd modell faller tillbaka på nr 1');

  assert.equal(w().caModell, undefined);
  assert.equal($('.ca-vila').getAttribute('src'), CA.VILA);
  skicka(mod('!g')); await mikro();
  assert.equal($('.ca-klipp[data-klipp="glove"]').getAttribute('src'), CA.KLIPP.glove);

  h.window.eval(`state.widgets[0].caModell='nr2';render()`); await mikro();
  assert.equal($('.ca-vila').getAttribute('src'), CA.filerFor('nr2').vila, 'vilobilden byts');
  assert.equal($('.ca-klipp.ca-pa'), null, 'det som spelades stoppas vid bytet');
  spelade.length = 0; k.fram(3000);
  skicka(mod('!f')); await mikro();
  assert.deepEqual(spelade, ['fira']);
  const klipp = [...h.window.document.querySelectorAll('.ca-klipp')].map(v => v.getAttribute('src'));
  assert.ok(klipp.length && klipp.every(s => s.startsWith(CA.MODELLER.nr2.mapp)), 'bara nr 2:s klipp finns kvar: ' + klipp.join(' '));

  h.window.eval(`state.widgets[0].caModell='finns-inte';render()`); await mikro();
  assert.equal($('.ca-vila').getAttribute('src'), CA.VILA);
});

test('kickboxningen: !k spelar klippet på avatar 1, gör ingenting på avatar 2, och lådan är bredare', async () => {
  // David 2026-11-10: kickboxningsshowen som egen animation för avatar 1.
  const { $, CA, h, skicka, spelade, k } = rigg({ overlay: true });
  const M = h.window.VyraChattavatarModell;
  assert.equal(JSON.stringify(M.tolka('!k')), JSON.stringify({ key: '!kickbox', namn: '' }));
  assert.equal(M.tolka('!k hej'), null, 'tar inga argument');
  assert.equal(M.bubbeltext({ key: '!kickbox' }), '', 'ingen text under showen');
  assert.equal(M.PUBLIKA.has('!kickbox'), false, 'bara moderatorer');
  assert.equal(CA.KLIPP.kick, 'assets/chattavatar/vyra-avatar-flow-kickboxning.webm');
  assert.ok(fs.existsSync(path.join(ROT, CA.KLIPP.kick)));
  for (let n = 0; n < 12; n++) { const v = M.vilaNasta('dans', n, ''); assert.notEqual(v && v.key, '!kickbox', 'inte i viloläget'); }

  spelade.length = 0;
  skicka(mod('!k')); await mikro();
  assert.deepEqual(spelade, ['kick']);
  assert.equal($('.ca-klipp[data-klipp="kick"]').getAttribute('src'), CA.KLIPP.kick);
  const css = fs.readFileSync(path.join(ROT, 'chattavatar.css'), 'utf8');
  // 580 x 640 mot 360 x 640: 180 * 580 / 360 = 290 bred, centrerad (-55 px).
  assert.ok(css.includes('.ca-klipp[data-klipp="kick"]{left:-55px;right:auto;width:290px}'), 'kickboxningens låda');

  h.window.eval(`state.widgets[0].caModell='nr2';render()`); await mikro();
  assert.equal('kick' in CA.filerFor('nr2').klipp, false, 'avatar 2 har inget kickboxningsklipp');
  spelade.length = 0; k.fram(3000);
  skicka(mod('!k')); await mikro();
  assert.deepEqual(spelade, [], 'avatar 2 spelar inget');
  assert.equal(h.window.document.querySelector('.ca-klipp[data-klipp="kick"]'), null);
  skicka(mod('!f')); await mikro();
  assert.deepEqual(spelade, ['fira'], 'kön fastnar inte efter ett kommando utan klipp');
});

test('dans 4: !d4 spelar klippet på avatar 1, gör ingenting på avatar 2, och lådan är bredare', async () => {
  // David 2026-11-10: "!d4 dans och !k för sparkar".
  const { $, CA, h, skicka, spelade, k } = rigg({ overlay: true });
  const M = h.window.VyraChattavatarModell;
  assert.equal(JSON.stringify(M.tolka('!d4')), JSON.stringify({ key: '!dansa4', namn: '' }));
  assert.equal(M.tolka('!d4 hej'), null, 'tar inga argument');
  assert.equal(M.bubbeltext({ key: '!dansa4' }), '', 'ingen text under dansen');
  assert.equal(M.PUBLIKA.has('!dansa4'), false, 'bara moderatorer');
  for (let n = 0; n < 12; n++) { const v = M.vilaNasta('dans', n, ''); assert.notEqual(v && v.key, '!dansa4', 'inte i viloläget'); }
  assert.equal(CA.KLIPP.dance4, 'assets/chattavatar/vyra-avatar-flow-dance4.webm');
  assert.ok(fs.existsSync(path.join(ROT, CA.KLIPP.dance4)));

  spelade.length = 0;
  skicka(mod('!d4')); await mikro();
  assert.deepEqual(spelade, ['dance4']);
  const css = fs.readFileSync(path.join(ROT, 'chattavatar.css'), 'utf8');
  // 420 x 640 mot 360 x 640: 180 * 420 / 360 = 210 bred, centrerad (-15 px).
  assert.ok(css.includes('.ca-klipp[data-klipp="dance4"]{left:-15px;right:auto;width:210px}'), 'dans 4:s låda');

  h.window.eval(`state.widgets[0].caModell='nr2';render()`); await mikro();
  spelade.length = 0; k.fram(30000);
  skicka(mod('!d4')); await mikro();
  assert.deepEqual(spelade, [], 'avatar 2 har ingen dans 4');
  skicka(mod('!f')); await mikro();
  assert.deepEqual(spelade, ['fira'], 'kön fastnar inte');
});

test('dans 4 klipps inte efter 12 s när klippets längd är okänd när det startar', async () => {
  // Utan langdMs räknade vakten med 8 s + 4 s marginal och avbröt den 17,25 s långa dansen efter 12 s.
  const { $, skicka, spelade, k } = rigg({ overlay: true, langd: NaN });
  skicka(mod('!d4')); await mikro();
  assert.deepEqual(spelade, ['dance4']);
  const dans = () => $('.ca-klipp[data-klipp="dance4"]');
  k.fram(12500);
  assert.ok(dans().classList.contains('ca-pa'), 'dansen spelar fortfarande efter 12,5 s');
  k.fram(17250 + 4000 - 12500 + 100);
  assert.equal($('.ca-klipp.ca-pa'), null, 'vakten avslutar till sist ett klipp som aldrig sa ended');
});

test('varje klipp längre än vaktens reserv har en langdMs som räcker', () => {
  // Läser Duration ur webm-filens Info-element (TimecodeScale räknas in) och jämför med vaktens
  // reserv i chattavatar.js: 8 s + VAKT_EXTRA_MS när videons längd inte går att läsa.
  const webmMs = fil => {
    const b = fs.readFileSync(fil).subarray(0, 8192); let skala = 1e6, langd = null;
    for (let i = 0; i < b.length - 12; i++) {
      if (b[i] === 0x2A && b[i + 1] === 0xD7 && b[i + 2] === 0xB1) { const n = b[i + 3] & 0x0f; let v = 0; for (let j = 0; j < n; j++) v = v * 256 + b[i + 4 + j]; skala = v; }
      if (b[i] === 0x44 && b[i + 1] === 0x89) { if (b[i + 2] === 0x88) langd = b.readDoubleBE(i + 3); else if (b[i + 2] === 0x84) langd = b.readFloatBE(i + 3); }
    }
    return langd == null ? null : langd * skala / 1e6;
  };
  const kalla = fs.readFileSync(path.join(ROT, 'chattavatar.js'), 'utf8');
  const extra = Number(/VAKT_EXTRA_MS = (\d+)/.exec(kalla)[1]);
  assert.ok(kalla.includes('(k.langdMs || 8000)) + VAKT_EXTRA_MS'), 'vakten läser langdMs');
  const { CA, h } = rigg();
  const M = h.window.VyraChattavatarModell;
  let provade = 0;
  for (const m of Object.keys(CA.MODELLER)) {
    for (const [nyckel, fil] of Object.entries(CA.filerFor(m).klipp)) {
      const ms = webmMs(path.join(ROT, fil));
      assert.ok(ms > 0, fil + ': ingen längd i filen'); provade++;
      if (ms <= 8000 + extra) continue;
      for (const [cmd, kom] of Object.entries(M.KOMMANDON).filter(([, x]) => x.klipp === nyckel))
        assert.ok(kom.langdMs >= ms, `${cmd} (${fil}, ${ms} ms) behöver langdMs >= ${ms}`);
    }
  }
  assert.ok(provade > 10, 'klippen hittades');
});

test('varje avatar är en egen widget: egen nyckel, inget avatarval i panelen', () => {
  // David 2026-11-08: "jag vill varje avatar ska vara för sig själv".
  const { h, CA } = rigg();
  const W = h.window.VyraWidgets;
  const ett = W.create('catalog:vyrapaket:chattavatar'), tva = W.create('catalog:vyrapaket:chattavatar:2');
  assert.equal(ett.caModell, undefined, 'avatar 1 är standardmodellen');
  assert.equal(tva.caModell, 'nr2');
  assert.equal(tva.type, 'templateChatAvatar');
  assert.equal(tva.title, 'Chattavatar 2 · helkropp');
  assert.throws(() => W.create('catalog:vyrapaket:chattavatar:9'), /Okänd chattavatar/);
  assert.deepEqual(Object.values(CA.MODELLER).map(m => m.nyckel), ['catalog:vyrapaket:chattavatar', 'catalog:vyrapaket:chattavatar:2', 'catalog:vyrapaket:chattavatar:3', 'catalog:vyrapaket:chattavatar:4', 'catalog:vyrapaket:chattavatar:5']);
  const tre = W.create('catalog:vyrapaket:chattavatar:3');
  assert.equal(tre.caModell, 'nr3');
  assert.equal(tre.title, 'Chattavatar 3 · flanell');
  const fyra = W.create('catalog:vyrapaket:chattavatar:4');
  assert.equal(fyra.caModell, 'nr4');
  assert.equal(fyra.title, 'Chattavatar 4 · svart klänning');
  const fem = W.create('catalog:vyrapaket:chattavatar:5');
  assert.equal(fem.caModell, 'nr5');
  assert.equal(fem.title, 'Chattavatar 5 · hörlurar');

  h.window.eval(`selected='ca1'`);
  const panel1 = h.window.eval('props()');
  assert.doesNotMatch(panel1, /id="caModell"/, 'panelen har fortfarande ett avatarval');
  assert.match(panel1, /<h3>CHATTAVATAR<\/h3><div class="template-badge">AVATAR 1 · STYRS FRÅN CHATTEN/);
  h.window.eval(`state.widgets[0].caModell='nr2'`);
  assert.match(h.window.eval('props()'), /<h3>CHATTAVATAR 2 · HELKROPP<\/h3><div class="template-badge">AVATAR 2 · HELKROPP · STYRS FRÅN CHATTEN/);
});

test('katalogen: ett kort per avatar, och varje kort skapar sin egen avatar', () => {
  const { h, CA } = rigg();
  h.document.body.insertAdjacentHTML('beforeend', '<div class="widget-catalog"></div>');
  h.window.eval(`view='editor'; try { bind() } catch (e) {}`);
  const kort = [...h.document.querySelectorAll('.ca-katalog [data-ca-skapa]')];
  assert.deepEqual(kort.map(b => b.dataset.catalogKey), ['catalog:vyrapaket:chattavatar', 'catalog:vyrapaket:chattavatar:2', 'catalog:vyrapaket:chattavatar:3', 'catalog:vyrapaket:chattavatar:4', 'catalog:vyrapaket:chattavatar:5']);
  assert.deepEqual(kort.map(b => b.querySelector('img').getAttribute('src')), [CA.VILA, CA.filerFor('nr2').vila, CA.filerFor('nr3').vila, CA.filerFor('nr4').vila, CA.filerFor('nr5').vila]);
  assert.deepEqual(kort.map(b => b.querySelector('b').textContent), ['Chattavatar', 'Chattavatar 2 · helkropp', 'Chattavatar 3 · flanell', 'Chattavatar 4 · svart klänning', 'Chattavatar 5 · hörlurar']);
  kort[1].click();
  const ny = h.window.eval('state.widgets[state.widgets.length-1]');
  assert.equal(ny.caModell, 'nr2', 'kortet för avatar 2 skapade inte avatar 2');
});

test('en personlig avatar syns bara i katalogen hos kunden den är gjord åt', () => {
  const nycklar = (detalj, lokal = false) => {
    const { h } = rigg();
    h.window.VyraAuth = { lastDetail: () => detalj, isLocalSession: () => lokal };
    h.document.body.insertAdjacentHTML('beforeend', '<div class="widget-catalog"></div>');
    h.window.eval(`view='editor'; try { bind() } catch (e) {}`);
    return [...h.document.querySelectorAll('.ca-katalog [data-ca-skapa]')].map(b => b.dataset.caSkapa);
  };
  assert.deepEqual(nycklar({ user: { avatarer: ['nr2', 'nr3'] } }), ['nr1', 'nr2', 'nr3'], 'kunden med två');
  assert.deepEqual(nycklar({ user: { avatarer: ['nr4'] } }), ['nr1', 'nr4'], 'kunden med bara avatar 4');
  assert.deepEqual(nycklar({ user: { avatarer: ['nr5'] } }), ['nr1', 'nr5'], 'kunden med avatar 5');
  assert.deepEqual(nycklar({ user: { avatarer: [] } }), ['nr1'], 'en annan kund');
  assert.deepEqual(nycklar({ user: {} }), ['nr1'], 'en äldre server');
  assert.deepEqual(nycklar(null), ['nr1'], 'inloggningen har inte svarat');
  assert.deepEqual(nycklar({ user: { isPlatformAdmin: true } }), ['nr1', 'nr2', 'nr3', 'nr4', 'nr5'], 'plattformsadmin');
  assert.deepEqual(nycklar(null, true), ['nr1', 'nr2', 'nr3', 'nr4', 'nr5'], 'lokalt utan konton');
});

test('en personlig avatar som redan ligger i en layout spelar för alla', () => {
  const { h, CA } = rigg();
  h.window.VyraAuth = { lastDetail: () => ({ user: { avatarer: [] } }), isLocalSession: () => false };
  assert.equal(h.window.VyraWidgets.create('catalog:vyrapaket:chattavatar:2').caModell, 'nr2');
  assert.match(CA.filerFor('nr2').vila, /nr2-tu/);
});

test('studion reagerar inte på riktig chatt — bara OBS', async () => {
  const { skicka, spelade, k } = rigg();
  skicka(mod('!g')); await mikro(); k.fram(100);
  assert.deepEqual(spelade, []);
});

test('OBS: moderatorns !g spelar handsken med text ovanför, tittaren gör ingenting', async () => {
  const { skicka, spelade, $, k } = rigg({ overlay: true });
  skicka(mod('!g', { isModerator: false, username: 'tittare' })); await mikro();
  assert.deepEqual(spelade, []);
  skicka(mod('!g')); await mikro();
  assert.deepEqual(spelade, ['glove']);
  assert.equal($('.ca-bubbla').textContent.replace(/\s+/g, ' '), 'Använd handsken!');
  assert.ok($('.ca-bubbla').classList.contains('ca-syns'));
  assert.ok($('.ca-klipp[data-klipp="glove"]').classList.contains('ca-pa'));
  assert.ok($('.ca-vila').classList.contains('ca-dold'));
  k.fram(4000); assert.equal($('.ca-bubbla').classList.contains('ca-syns'), false, 'bubblan tonas ut när texten visats');
  $('.ca-klipp[data-klipp="glove"]').onended(); k.fram(300);
  assert.equal($('.ca-vila').classList.contains('ca-dold'), false, 'tillbaka i vila');
  assert.equal(k.vantande(), 0, 'inga timrar kvar');
});

test('OBS: danserna visar aldrig text', async () => {
  const { skicka, $, spelade } = rigg({ overlay: true });
  skicka(mod('!d2')); await mikro();
  assert.deepEqual(spelade, ['dance2']);
  assert.equal($('.ca-bubbla').classList.contains('ca-syns'), false);
  assert.equal($('.ca-bubbla').textContent, '');
});

test('OBS: ett långt meddelande visas helt i delar om två rader, och nästa kommando väntar', async () => {
  const { skicka, $, k, spelade } = rigg({ overlay: true });
  const text = 'Tack alla fantastiska människor som hjälper oss att fira tillsammans i kväll!';
  skicka(mod('!säg ' + text)); skicka(mod('!g')); await mikro();
  const delar = [];
  for (let i = 0; i < 10 && $('.ca-bubbla').classList.contains('ca-syns'); i++) {
    delar.push($('.ca-bubbla').textContent);
    assert.ok($('.ca-bubbla').textContent.split('\n').length <= 2);
    assert.deepEqual(spelade, [], 'handsken väntar tills hela texten visats');
    k.fram(4000); await mikro();
  }
  assert.ok(delar.length >= 3);
  assert.equal(delar.join(' ').replace(/\s+/g, ' '), text);
  k.fram(300); await mikro();
  assert.deepEqual(spelade, ['glove'], 'sedan nästa i kön');
});

test('OBS: !stopp tömmer kön och lämnar inga timrar som tänds senare', async () => {
  const { skicka, $, k, spelade } = rigg({ overlay: true });
  skicka(mod('!säg ett ganska långt meddelande som behöver flera delar för att visas helt')); skicka(mod('!d1')); skicka(mod('!f'));
  await mikro();
  skicka(mod('!stopp')); await mikro();
  assert.equal($('.ca-bubbla').classList.contains('ca-syns'), false);
  assert.equal(k.vantande(), 0, 'alla timrar rensade');
  k.fram(60000); await mikro();
  assert.deepEqual(spelade, [], 'inget köat spelades efter stopp');
  assert.equal($('.ca-bubbla').classList.contains('ca-syns'), false);
});

test('OBS: kön tar högst fem, och en borttagen widget stoppas', async () => {
  const { h, skicka, k, CA } = rigg({ overlay: true });
  skicka(mod('!g')); await mikro();
  for (let i = 0; i < 8; i++) skicka(mod('!säg meddelande ' + i));
  await mikro();
  assert.equal(CA._live.get('ca1').ko.antal, 5);
  h.window.eval('state.widgets.length=0;render()');
  k.fram(1100);
  assert.equal(CA._live.has('ca1'), false);
  assert.equal(k.vantande(), 0);
});

test('OBS: en dold widget ritas inte och reagerar inte', async () => {
  const { h, skicka, spelade, $ } = rigg({ overlay: true });
  h.window.eval("state.widgets[0].hidden=true;render()");
  assert.equal($('.vyra-chattavatar'), null);
  skicka(mod('!g')); await mikro();
  assert.deepEqual(spelade, []);
});

test('OBS: namn och meddelanden skrivs som text, aldrig som HTML', async () => {
  const { skicka, $ } = rigg({ overlay: true });
  skicka(mod('!säg <img src=x onerror=alert(1)>')); await mikro();
  assert.equal($('.ca-bubbla img'), null);
  assert.match($('.ca-bubbla').textContent, /<img/);
  skicka({ type: 'member', id: 'm1', fanClubLevel: 2, username: 'x', name: '<b>Elak</b>' });
});

test('OBS: en vanlig tittare som går in hälsas inte, även efter klientens normalisering', async () => {
  const { h, spelade } = rigg({ overlay: true });
  // Samma väg som sändningen: VyraLive.ingest kör normalizeUserFlags, som sätter isSubscriber på member.
  if (!h.window.VyraLive?.ingest) { h.load('cloud-fields.js'); h.load('live-client.js'); }
  const e = { id: 'm-bo', type: 'member', username: 'bo', name: 'Bo', fanClubLevel: 0, at: Date.now() };
  assert.equal(typeof h.window.VyraLive?.ingest, 'function', 'live-client.js laddades inte i riggen');
  h.window.VyraLive.ingest(e, e.id);
  await mikro();
  assert.deepEqual(spelade, [], 'Bo hälsades');
  h.window.VyraLive.ingest({ ...e, id: 'm-anna', username: 'anna', name: 'Anna', fanClubLevel: 3 }, 'm-anna');
  await mikro();
  assert.deepEqual(spelade, ['wave'], 'fanklubbsmedlemmen hälsades');
});

// Viloläget räknar på Date.now; provklockan flyttar båda.
function vilaRigg(over) {
  const r = rigg({ overlay: true });
  if (over) r.h.window.eval(`Object.assign(state.widgets[0], ${JSON.stringify(over)});render()`);
  const bas = Date.now(); let plus = 0;
  r.h.window.Date.now = () => bas + plus;
  r.skicka = e => r.h.window.dispatchEvent(new r.h.window.CustomEvent('vyra-live-event', { detail: { at: bas + plus, ...e } }));
  r.steg = async ms => { for (let i = 0; i < ms; i += 500) { plus += 500; r.k.fram(500); await mikro(); } };
  return r;
}

test('OBS: när ingen skriver dansar avataren och ber om tap, varannan gång', async () => {
  const { $, spelade, steg } = vilaRigg();
  await steg(40000);
  assert.deepEqual(spelade, [], 'inget före 45 s');
  await steg(6000);
  assert.deepEqual(spelade, ['dance'], 'första vilorörelsen är en dans');
  assert.equal($('.ca-bubbla').classList.contains('ca-syns'), false, 'dansen har ingen text');
  await steg(12500);                                     // klippet slutar (vakten 8 s + 4 s)
  await steg(40000);
  assert.deepEqual(spelade, ['dance'], 'nästa räknas från när dansen slutade');
  await steg(6000);
  assert.deepEqual(spelade, ['dance', 'wave'], 'sedan uppmaningen');
  assert.equal($('.ca-bubbla').textContent.replace(/\s+/g, ' '), 'Tappa på skärmen! ♡', 'texten, i högst två rader');
  assert.ok($('.ca-tap').classList.contains('ca-pa'), 'tap-hjärtat pulserar');
  await steg(13000 + 46000);
  assert.deepEqual(spelade, ['dance', 'wave', 'dance2'], 'och nästa dans');
});

test('OBS: ett kommando skjuter upp viloläget, och "Står still" står still', async () => {
  const a = vilaRigg({ caVilaSek: 30, caVilaText: 'Tryck på hjärtat!' });
  await a.steg(20000);
  a.skicka(mod('!g'));
  await a.steg(12500);
  assert.deepEqual(a.spelade, ['glove']);
  await a.steg(25000);
  assert.deepEqual(a.spelade, ['glove'], '30 s räknas från när handsken slutade');
  await a.steg(6000);
  assert.deepEqual(a.spelade, ['glove', 'dance']);
  a.skicka(mod('!stopp')); await a.steg(28000);
  assert.deepEqual(a.spelade, ['glove', 'dance'], '!stopp väntar en hel period');
  await a.steg(3000);
  assert.deepEqual(a.spelade, ['glove', 'dance', 'wave']);
  assert.equal(a.$('.ca-bubbla').textContent.replace(/\s+/g, ' '), 'Tryck på hjärtat!', 'streamerns egen text');

  const b = vilaRigg({ caVila: 'av' });
  await b.steg(300000);
  assert.deepEqual(b.spelade, []);
});

test('studion: viloläget körs bara i OBS', async () => {
  const { h, k, spelade } = rigg();
  const bas = Date.now(); let plus = 0; h.window.Date.now = () => bas + plus;
  for (let i = 0; i < 200; i++) { plus += 1000; k.fram(1000); await mikro(); }
  assert.deepEqual(spelade, []);
});

test('studion: ▶ Testa spelar i fliken; panelen och katalogen är på svenska', async () => {
  const { h, $, spelade } = rigg();
  h.window.eval("selected='ca1'");
  const panel = h.window.eval('props()');
  for (const ord of ['VEM FÅR STYRA', 'Bara du och dina moderatorer', 'Hälsa medlemmar välkomna', 'NÄR INGEN SKRIVER', 'Växlar mellan dans och tap', 'Be om tap', '!s meddelande', 'TESTA', 'Eget meddelande']) assert.ok(panel.includes(ord), ord);
  h.window.VyraChattavatar.testa(h.window.eval('state.widgets[0]'), '!d1'); await mikro();
  assert.deepEqual(spelade, ['dance']);
  assert.ok($('.ca-status').textContent.startsWith('Dans 1'));
});

test('overlay-aktiveringen visar avataren från första bildrutan', () => {
  const kod = fs.readFileSync(path.join(ROT, 'overlay-aktivering.js'), 'utf8');
  assert.match(kod, /const UNDANTAG = new Set\(\[[^\]]*'templateChatAvatar'/);
});

// AVATAREN FÅR ALDRIG BLI GENOMSKINLIG I BYTET (David 2026-11-20: "kan vi fixa att chattavatar inte
// blir genomskinligt"). Uppmätt i studion, bildruta för bildruta: när ett klipp började tonade
// vilobilden ut samtidigt som klippet tonade in (två halvgenomskinliga lager täcker 75 %), och när
// klippet slutade försvann det tvärt medan vilobilden tonade in från noll — 158 ms med bakgrunden
// rakt igenom avataren. Regeln som vaktas: vilobilden byter läge utan toning, och döljs först när
// klippet har tonat klart; klippet tonar ut ovanpå en vilobild som redan är tillbaka.
test('bytet mellan vilobild och klipp har alltid ett lager med full täckning', () => {
  const css = fs.readFileSync(path.join(ROT, 'chattavatar.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const regel = valjare => { const m = new RegExp(valjare.replace(/[.\[\]]/g, '\$&') + '\{([^}]*)\}', 'g'); return [...css.matchAll(m)].map(x => x[1]).join(';'); };
  const TON = 0.18;
  // Tillbaka till vila: ingen toning alls — vilobilden är helt framme i samma bildruta.
  assert.match(regel('.vyra-chattavatar .ca-vila'), /transition:none/, 'vilobilden tonar in från noll när klippet slutar');
  // Till klipp: vilobilden ligger kvar hela tiden klippet tonar in, och försvinner sedan utan toning.
  const dold = /transition:opacity 0s linear ([\d.]+)s/.exec(regel('.vyra-chattavatar .ca-vila.ca-dold'));
  assert.ok(dold, 'vilobilden tonar ut samtidigt som klippet tonar in');
  const in_ = /transition:opacity ([\d.]+)s/.exec(regel('.vyra-chattavatar .ca-klipp.ca-pa'));
  assert.ok(in_ && Number(dold[1]) >= Number(in_[1]), 'vilobilden döljs innan klippet har tonat klart');
  assert.equal(Number(in_[1]), TON);
  // Från klipp: det tonar ut, och blir osynligt först när toningen är klar.
  const ut = /transition:opacity ([\d.]+)s ease,visibility 0s linear ([\d.]+)s/.exec(regel('.vyra-chattavatar .ca-klipp'));
  assert.ok(ut && Number(ut[2]) >= Number(ut[1]), 'klippet försvinner tvärt i stället för att tona ut ovanpå vilobilden');
});
