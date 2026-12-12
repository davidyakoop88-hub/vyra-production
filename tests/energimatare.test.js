'use strict';
// ENERGIMÄTAREN / HEALTH BAR (energimatare.js, David 2026-11-07). Proven vaktar det som skiljer den från ett
// mål: streamerns egna regler fyller på, nivån töms över tid, chatten har spamskydd, bara färska händelser
// räknas, nivån överlever en omladdning, och nivån stannar alltid inom 0–100.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const F = require(path.join(ROOT, 'widget-factory.js'));

function sida(url = 'https://vyralive.app/studio.html?overlay=1', lagring) {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url, runScripts: 'dangerously' });
  const w = dom.window;
  if (lagring) for (const [k, v] of Object.entries(lagring)) w.localStorage.setItem(k, v);
  w.eval('var wh=function(){return ""};var render=function(){};var props=function(){return ""};var bind=function(){};var selected=null;var view="editor";');
  w.state = { widgets: [] };
  w.setInterval = () => 0;
  w.eval(fs.readFileSync(path.join(ROOT, 'energimatare.js'), 'utf8'));
  return dom;
}
const ny = (m = 'vital', id = 'em1', extra = {}) => Object.assign(F.create('catalog:vyrapaket:energi:' + m), { id }, extra);

test('fabriken: tre modeller, liggande inom duken, chatten avslagen från början', () => {
  for (const m of ['vital', 'arcade', 'minimal']) {
    const w = F.create('catalog:vyrapaket:energi:' + m);
    assert.equal(w.type, 'templateEnergyBar');
    assert.equal(w.emModell, m);
    assert.equal(w.emChatt, 0);
    assert.ok(w.x >= 0 && w.x + w.width <= 432);
  }
  assert.throws(() => F.create('catalog:vyrapaket:energi:neon'), /vital, arcade, minimal/);
});

test('reglerna: likes per tio, gåvor per diamant med tak, delning och följare', () => {
  const dom = sida(), E = dom.window.VyraEnergimatare;
  try {
    const r = E.regler(ny());
    assert.equal(E.poang(r, { type: 'like', count: 20 }, 0, {}), 2);
    assert.equal(E.poang(r, { type: 'gift', diamonds: 10 }, 0, {}), 5);
    assert.equal(E.poang(r, { type: 'gift', diamonds: 30000 }, 0, {}), E.MAX_PER_GAVA, 'en jättegåva får inte fylla allt');
    assert.equal(E.poang(r, { type: 'share' }, 0, {}), 5);
    assert.equal(E.poang(r, { type: 'follow' }, 0, {}), 5);
    assert.equal(E.poang(r, { type: 'chat', username: 'a' }, 0, {}), 0, 'chatten är avslagen från början');
    assert.equal(E.poang(r, { type: 'member', username: 'a' }, 0, {}), 0);
  } finally { dom.window.close(); }
});

test('chattens spamskydd: samma tittare räknas en gång per paus, andra räknas', () => {
  const dom = sida(), E = dom.window.VyraEnergimatare;
  try {
    const r = E.regler(ny('vital', 'em1', { emChatt: 2, emChattPaus: 10 })), senast = {};
    assert.equal(E.poang(r, { type: 'chat', userId: 'u1' }, 1000, senast), 2);
    assert.equal(E.poang(r, { type: 'chat', userId: 'u1' }, 5000, senast), 0);
    assert.equal(E.poang(r, { type: 'chat', userId: 'u2' }, 5000, senast), 2);
    assert.equal(E.poang(r, { type: 'chat', userId: 'u1' }, 12000, senast), 2);
  } finally { dom.window.close(); }
});

test('tömningen: poäng per minut, aldrig under noll', () => {
  const dom = sida(), E = dom.window.VyraEnergimatare;
  try {
    const r = E.regler(ny());
    assert.equal(E.tomt(50, r, 60000), 44);
    assert.equal(E.tomt(3, r, 600000), 0);
    assert.equal(E.tomt(50, E.regler(ny('vital', 'x', { emTomning: 0 })), 3600000), 50);
  } finally { dom.window.close(); }
});

test('livehändelser fyller mätaren; gamla händelser och dolda widgetar räknas inte; utan nivåer är taket 100', () => {
  // Egna id: nivån sparas per id i localStorage, och ett annat provs sparade nivå får inte läcka hit.
  const dom = sida(), E = dom.window.VyraEnergimatare, w = ny('vital', 'fyll-' + Date.now(), { emNivaer: false }), dold = ny('arcade', 'fyll-dold-' + Date.now(), { hidden: true });
  try {
    dom.window.state.widgets.push(w, dold);
    const skicka = e => dom.window.dispatchEvent(new dom.window.CustomEvent('vyra-live-event', { detail: e }));
    skicka({ type: 'follow', at: Date.now() });
    assert.ok(Math.abs(E.lage(w).niva - 55) < 0.1);
    skicka({ type: 'follow', at: Date.now() - 60000 });
    assert.ok(Math.abs(E.lage(w).niva - 55) < 0.1, 'en gammal händelse fyllde på');
    for (let i = 0; i < 20; i++) skicka({ type: 'gift', diamonds: 1000, at: Date.now() });
    // Taket: aldrig över 100. Mätaren töms medan provet kör, så en millisekund mellan sista gåvan och
    // avläsningen kan ge 99,9999 (CI 2026-11-17, PR 796) — samma marginal som raderna ovan.
    const full = E.lage(w).niva;
    assert.ok(full <= 100 && full > 99.9, 'taket är 100, fick ' + full);
    assert.ok(Math.abs(E.lage(dold).niva - 50) < 0.1, 'en dold widget räknade');
  } finally { dom.window.close(); }
});

test('nivån överlever en omladdning, med tömningen för tiden som gått', () => {
  const sparat = { 'vyra-energi-em1': JSON.stringify({ niva: 80, at: Date.now() - 60000 }) };
  const dom = sida(undefined, sparat), E = dom.window.VyraEnergimatare, w = ny();
  try {
    dom.window.state.widgets.push(w);
    const n = E.lage(w).niva;
    assert.ok(n > 73.5 && n < 74.5, 'väntade cirka 74, fick ' + n);
  } finally { dom.window.close(); }
});

test('renderingen: modell, stående, tom är röd, namnet escapas', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const w = ny('arcade', 'em1', { emRiktning: 'staende', emNamn: '<b>X</b>' });
    dom.window.state.widgets.push(w);
    dom.window.VyraEnergimatare.satt(w, 0);
    const box = dom.window.document.createElement('div'); box.innerHTML = dom.window.wh(w);
    const rot = box.querySelector('.vyra-energi');
    assert.ok(rot.classList.contains('em-arcade') && rot.classList.contains('em-staende') && rot.classList.contains('em-tom'));
    assert.equal(box.querySelector('b'), null);
    assert.equal(box.querySelector('.em-varde').textContent, '0%');
    assert.equal(box.querySelector('.em-tips').textContent, 'Energin är slut');
    assert.match(rot.getAttribute('style'), /--niva:0%/);
  } finally { dom.window.close(); }
});

test('CSS: stående fylls uppåt, kortramen kommer inte från studion, overlayn väntar inte på en händelse', () => {
  const css = fs.readFileSync(path.join(ROOT, 'energimatare.css'), 'utf8');
  assert.match(css, /\.em-staende \.em-fyll\{top:auto;right:0;width:100%;height:var\(--niva,50%\)\}/);
  assert.match(css, /\.widget\.vyra-energi\{background:transparent!important/);
  assert.match(fs.readFileSync(path.join(ROOT, 'overlay-aktivering.js'), 'utf8'), /const UNDANTAG = new Set\(\[[^\]]*'templateEnergyBar'/);
  assert.match(fs.readFileSync(path.join(ROOT, 'media.js'), 'utf8'), /energimatare\.js\?v=\d{8}-\d+/);
});

test('pixelvaktens stillbild: startnivån utan tömning och utan händelser', () => {
  const sparat = { 'vyra-energi-em1': JSON.stringify({ niva: 12, at: Date.now() - 60000 }) };
  const dom = sida(undefined, sparat), E = dom.window.VyraEnergimatare, w = ny();
  try {
    dom.window.state.widgets.push(w);
    E.stilla();
    assert.equal(E.lage(w, Date.now() + 600000).niva, 50);
    dom.window.dispatchEvent(new dom.window.CustomEvent('vyra-live-event', { detail: { type: 'follow', at: Date.now() } }));
    assert.equal(E.lage(w).niva, 50);
  } finally { dom.window.close(); }
});

// ---------- NIVÅER (2026-12-11): mätaren håller hela kvällen ----------
const MIN = 60000;
const lageAv = (E, extra = {}) => Object.assign(E.nyKvall(50, 0), extra);

test('nivåer: full mätare lyfter kvällen en nivå, överskottet följer med, rekordet och firandet', () => {
  const dom = sida(), E = dom.window.VyraEnergimatare;
  try {
    const r = E.regler(ny()), s = lageAv(E, { niva: 90 });
    assert.equal(r.nivaer, true, 'nivåerna är på från början');
    E.fyll(s, r, 5, 1000, { id: 'a', namn: 'Ada' });
    assert.equal(s.steg, 1); assert.equal(s.niva, 95);
    E.fyll(s, r, 12, 2000, { id: 'b', namn: 'Bo' });
    assert.equal(s.steg, 2, 'full mätare gav ingen ny nivå');
    assert.equal(s.niva, E.LYFT_NIVA + 7, 'överskottet följer med');
    assert.equal(s.rekord, 2);
    assert.deepEqual({ ...s.hand }, { typ: 'upp', steg: 2, at: 2000, hjalte: 'Bo' }, 'den som fyllt mest på nivån firas');
    assert.deepEqual({ ...s.bidrag }, {}, 'bidragen börjar om på nya nivån');
    // En enda jättehändelse lyfter högst en nivå.
    E.fyll(s, r, 500, 3000, null);
    assert.equal(s.steg, 3); assert.equal(s.niva, 99);
    // Negativt (testknappen −20) sänker bara.
    E.fyll(s, r, -20, 4000, null);
    assert.equal(s.steg, 3); assert.equal(s.niva, 79);
    // Utan nivåer: taket 100, ingen ny nivå.
    const r0 = E.regler(ny('vital', 'x', { emNivaer: false })), s0 = lageAv(E, { niva: 95 });
    E.fyll(s0, r0, 30, 0, null);
    assert.equal(s0.niva, 100); assert.equal(s0.steg, 1); assert.equal(s0.hand, null);
  } finally { dom.window.close(); }
});

test('nivåer: tömningen ökar per nivå med ett tak, var femte nivå är en boss', () => {
  const dom = sida(), E = dom.window.VyraEnergimatare;
  try {
    const r = E.regler(ny());
    assert.equal(E.takt(r, 1), 6);
    assert.ok(Math.abs(E.takt(r, 2) - 6 * 1.15) < 1e-9);
    assert.ok(Math.abs(E.takt(r, 4) - 6 * 1.45) < 1e-9);
    assert.equal(E.arBoss(r, 5), true); assert.equal(E.arBoss(r, 4), false); assert.equal(E.arBoss(r, 10), true);
    assert.ok(Math.abs(E.takt(r, 5) - 6 * 1.6 * E.BOSS_FAKTOR) < 1e-9, 'bossen töms fortare');
    assert.equal(E.takt(r, 99), 6 * E.MAX_FAKTOR, 'taket för tömningen');
    assert.equal(E.takt(r, 100), 6 * E.MAX_FAKTOR * E.BOSS_FAKTOR);
    const utanBoss = E.regler(ny('vital', 'x', { emBoss: false }));
    assert.equal(E.arBoss(utanBoss, 5), false);
    const utan = E.regler(ny('vital', 'x', { emNivaer: false }));
    assert.equal(E.takt(utan, 7), 6, 'utan nivåer töms den som förut');
    assert.equal(E.arBoss(utan, 5), false);
    // En besegrad boss firas som en boss.
    const s = lageAv(E, { steg: 5, niva: 99 });
    E.fyll(s, r, 5, 100, null);
    assert.equal(s.hand.typ, 'boss'); assert.equal(s.steg, 6);
    // Panelens tal klampas.
    assert.equal(E.regler(ny('vital', 'x', { emSvarare: 900 })).svarare, 50);
    assert.equal(E.regler(ny('vital', 'x', { emSvarare: 'x' })).svarare, 15);
  } finally { dom.window.close(); }
});

test('nivåer: tar energin slut faller mätaren en nivå i taget, i rätt ögonblick, aldrig under nivå 1', () => {
  const dom = sida(), E = dom.window.VyraEnergimatare;
  try {
    const r = E.regler(ny());
    // Nivå 3: takt 6 × 1,3 = 7,8/min. 39 poäng räcker exakt 5 min.
    const s = lageAv(E, { steg: 3, niva: 39, at: 0 });
    E.tomTill(s, r, 4 * MIN);
    assert.equal(s.steg, 3); assert.ok(Math.abs(s.niva - 7.8) < 1e-9);
    E.tomTill(s, r, 5 * MIN + 1000);
    assert.equal(s.steg, 2, 'tom mätare föll inte');
    assert.equal(s.hand.typ, 'fall'); assert.equal(s.hand.at, 5 * MIN, 'fallet räknas från ögonblicket den blev tom');
    assert.ok(Math.abs(s.niva - (E.FALL_NIVA - 6.9 / 60)) < 1e-9, 'tömningen efter fallet går i nivå 2:s takt');
    // Lat och oberoende av hur ofta den räknas: en gång eller tusen gånger ger samma läge.
    const a = lageAv(E, { steg: 4, niva: 20, at: 0 }), b = lageAv(E, { steg: 4, niva: 20, at: 0 });
    E.tomTill(a, r, 40 * MIN);
    for (let t = 0; t <= 40 * MIN; t += 997) E.tomTill(b, r, t);
    E.tomTill(b, r, 40 * MIN);
    assert.equal(a.steg, b.steg); assert.ok(Math.abs(a.niva - b.niva) < 1e-6, a.niva + ' mot ' + b.niva);
    assert.equal(a.steg, 1, 'efter fyrtio minuter utan påfyllning är den nere på nivå 1');
    assert.equal(a.niva, 0, 'och tom där');
    assert.equal(a.rekord, 1, 'ett fall rör inte rekordet (det sattes av fyll)');
    // Utan tömning faller ingenting.
    const still = lageAv(E, { steg: 4, niva: 3, at: 0 });
    E.tomTill(still, E.regler(ny('vital', 'x', { emTomning: 0 })), 600 * MIN);
    assert.equal(still.steg, 4); assert.equal(still.niva, 3);
  } finally { dom.window.close(); }
});

test('nivåer: tipsraden firar, larmar och roterar mellan påfyllning, bossen, mest energi och rekordet', () => {
  const dom = sida(), E = dom.window.VyraEnergimatare;
  try {
    const w = ny(), r = E.regler(w), s = lageAv(E, { niva: 98 });
    E.fyll(s, r, 4, 10000, { id: 'u1', namn: 'Ada' });
    assert.deepEqual({ ...E.rad(w, s, 10000) }, { text: 'Nivå 2! · mest energi: Ada', klass: 'em-fira' });
    assert.equal(E.rad(w, s, 10000 + E.FIRA_MS).klass, '', 'firandet slutar');
    // Rotationen: fyra rader när det finns ett bidrag och ett rekord.
    E.fyll(s, r, 3, 20000, { id: 'u2', namn: 'Bo' });
    const texter = new Set();
    for (let t = 0; t < 4 * E.ROTERA_MS; t += E.ROTERA_MS) texter.add(E.rad(w, s, 120000 + t).text);
    assert.deepEqual([...texter].sort(), ['Full mätare tar er till nivå 3', 'Hjärtan, gåvor, delningar och följare fyller på', 'Kvällens rekord: nivå 2', 'Mest energi på nivån: Bo'].sort());
    // Bossnivån säger det.
    const boss = lageAv(E, { steg: 5, niva: 60 }), bt = new Set();
    for (let t = 0; t < 4 * E.ROTERA_MS; t += E.ROTERA_MS) bt.add(E.rad(w, boss, 500000 + t).text);
    assert.ok(bt.has('Bossnivå – fyll den för att besegra bossen'));
    // Larmet under LAG_NIVA, och fallet.
    assert.deepEqual({ ...E.rad(w, lageAv(E, { steg: 3, niva: 12 }), 0) }, { text: 'Fyll på – annars faller nivå 3', klass: 'em-lag' });
    assert.deepEqual({ ...E.rad(w, lageAv(E, { niva: 12 }), 0) }, { text: 'Fyll på innan energin tar slut', klass: 'em-lag' });
    const f = lageAv(E, { steg: 2, niva: 0.1, at: 0 }); E.tomTill(f, r, MIN);
    assert.equal(f.steg, 1);
    assert.deepEqual({ ...E.rad(w, f, f.hand.at + 100) }, { text: 'Energin tog slut – tillbaka till nivå 1', klass: 'em-fall' });
    // Utan nivåer: den gamla tipsraden.
    assert.deepEqual({ ...E.rad(ny('vital', 'x', { emNivaer: false }), lageAv(E, { niva: 40 }), 0) }, { text: 'Hjärtan, gåvor, delningar och följare fyller på', klass: '' });
  } finally { dom.window.close(); }
});

test('nivåer: livehändelserna räknar vem som fyller, kvällen överlever en omladdning, en gammal kväll börjar om', () => {
  const id = 'niva-' + Date.now();
  const dom = sida(), E = dom.window.VyraEnergimatare, w = ny('vital', id);
  try {
    dom.window.state.widgets.push(w);
    const skicka = e => dom.window.dispatchEvent(new dom.window.CustomEvent('vyra-live-event', { detail: Object.assign({ at: Date.now() }, e) }));
    skicka({ type: 'gift', diamonds: 40, userId: 'u1', nickname: 'Ada' });
    skicka({ type: 'like', count: 100, userId: 'u2', nickname: 'Bo' });
    skicka({ type: 'follow', nickname: 'Utan id' });
    assert.deepEqual(Object.fromEntries(Object.entries(E.lage(w).bidrag).map(([k, v]) => [k, [v.namn, v.p]])), { u1: ['Ada', 20], u2: ['Bo', 10] });
    skicka({ type: 'gift', diamonds: 40, userId: 'u3', nickname: '<b>Cy</b>' });
    const s = E.lage(w);
    assert.equal(s.steg, 2); assert.equal(s.hand.hjalte, 'Ada', 'Ada fyllde mest (20 som Cy, men först)');
    // Omladdning: nivån, rekordet och bidragen följer med.
    const sparat = dom.window.localStorage.getItem('vyra-energi-' + id);
    const dom2 = sida(undefined, { ['vyra-energi-' + id]: sparat }), E2 = dom2.window.VyraEnergimatare;
    try {
      const s2 = E2.lage(w);
      assert.equal(s2.steg, 2); assert.equal(s2.rekord, 2);
      assert.ok(Math.abs(s2.niva - s.niva) < 0.1);
      // Namnet escapas i kortet.
      E2.fyll(s2, E2.regler(w), 1, Date.now(), { id: 'u3', namn: '<b>Cy</b>' });
      const box = dom2.window.document.createElement('div'); box.innerHTML = dom2.window.wh(w);
      assert.equal(box.querySelector('.em-tips b'), null);
      assert.equal(box.querySelector('.em-steg').textContent, 'NIVÅ 2');
    } finally { dom2.window.close(); }
    // Förra kvällen (äldre än KVALL_GLAPP): nivå 1 och startnivån.
    const gammal = JSON.stringify({ niva: 70, at: Date.now() - E.KVALL_GLAPP - 1000, steg: 6, rekord: 8 });
    const dom3 = sida(undefined, { 'vyra-energi-em1': gammal }), E3 = dom3.window.VyraEnergimatare;
    try { const s3 = E3.lage(ny()); assert.equal(s3.steg, 1); assert.equal(s3.rekord, 1); assert.equal(s3.niva, 50); } finally { dom3.window.close(); }
    // Ett trasigt sparat läge ger nivå 1, inte ett fel.
    const dom4 = sida(undefined, { 'vyra-energi-em1': JSON.stringify({ niva: 40, at: Date.now(), steg: 'x', rekord: -3, bidrag: 7 }) });
    try { const s4 = dom4.window.VyraEnergimatare.lage(ny()); assert.equal(s4.steg, 1); assert.equal(s4.rekord, 1); assert.ok(Math.abs(s4.niva - 40) < 0.1); } finally { dom4.window.close(); }
  } finally { dom.window.close(); }
});

test('nivåer: kortet visar nivån och bossen, nollställ börjar om kvällen, panelen har blocket', () => {
  const dom = sida('https://vyralive.app/studio.html');
  try {
    const W = dom.window, E = W.VyraEnergimatare, w = ny('arcade', 'kort-' + Date.now());
    W.state.widgets.push(w);
    const kort = () => { const b = W.document.createElement('div'); b.innerHTML = W.wh(w); return b; };
    assert.equal(kort().querySelector('.em-steg').textContent, 'NIVÅ 1');
    Object.assign(E.lage(w), { steg: 5, rekord: 5 });
    const b = kort();
    assert.equal(b.querySelector('.em-steg').textContent, 'BOSS · 5');
    assert.ok(b.querySelector('.vyra-energi').classList.contains('em-boss'));
    E.nollstall(w);
    assert.equal(E.lage(w).steg, 1); assert.equal(E.lage(w).rekord, 1); assert.ok(Math.abs(E.lage(w).niva - 50) < 0.1);
    w.emNivaer = false;
    assert.equal(kort().querySelector('.em-steg'), null, 'utan nivåer inget märke');
    w.emNivaer = true;
    W.selected = w.id; W.liveWidget = () => w;
    const panel = W.document.createElement('div'); panel.innerHTML = W.props();
    assert.ok(panel.querySelector('#emBlockNivaer #emNivaer').checked);
    assert.ok(panel.querySelector('#emBlockNivaer #emBoss').checked);
    assert.equal(panel.querySelector('#emSvarare').value, '15');
    assert.match(fs.readFileSync(path.join(ROOT, 'vyra-paket-panel.js'), 'utf8'), /block\(2, 'emBlockNivaer'\)/);
  } finally { dom.window.close(); }
});

test('nivåer: pixelvaktens stillbild visar nivå 1 utan firande, larm eller rotation', () => {
  const dom = sida(undefined, { 'vyra-energi-em1': JSON.stringify({ niva: 12, at: Date.now() - 1000, steg: 5, rekord: 7 }) });
  try {
    const W = dom.window, E = W.VyraEnergimatare, w = ny();
    W.state.widgets.push(w);
    E.stilla();
    const s = E.lage(w);
    assert.equal(s.steg, 1); assert.equal(s.rekord, 1);
    for (let t = 0; t < 30000; t += 1000) assert.deepEqual({ ...E.rad(w, s, Date.now() + t) }, { text: 'Hjärtan, gåvor, delningar och följare fyller på', klass: '' });
  } finally { dom.window.close(); }
});
