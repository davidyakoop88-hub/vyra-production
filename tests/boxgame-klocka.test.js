'use strict';
// BOXGAME-KLOCKA (boxgame-klocka.js) — rondtimern med 10→1-alert, engelska sifferutrop och slutklocka.
// Provet vaktar det som inte får gå sönder i en sändning: att studion och OBS räknar fram samma sekund
// ur samma fält, att alerten och TIME’S UP! kommer på rätt sekund, att ljudet bara spelas i overlayn
// (aldrig dubbelt), och att klockan syns i OBS utan att vänta på en live-händelse.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);

function rigg(overlay = false) {
  const h = createDom({ url: 'https://vyralive.app/studio.html' + (overlay ? '?overlay=1' : ''), state: { widgets: [], projectName: 'boxgame' } });
  h.load('boxgame-klocka.js');
  return h;
}
const B = h => h.window.VyraBoxgame;
// state och render bor i studions globala scope (let i studio.js), inte på window.
const sida = h => h.window.eval('({ state, render })');
function rita(h, w, t) {
  const host = h.document.createElement('div');
  host.innerHTML = h.window.wh(w);
  h.document.body.append(host);
  const rot = host.querySelector('.vyra-boxgame');
  assert.ok(rot, 'Boxgame-klockan renderades inte');
  B(h).visa(rot, w, t);
  return rot;
}
const text = (rot, sel) => (rot.querySelector(sel)?.textContent || '').replace(/\s+/g, ' ').trim();

test('katalognyckeln ger en klocka på fem minuter som står still tills streamern startar', () => {
  const h = rigg();
  const w = h.window.VyraWidgets.create('catalog:boxgame');
  assert.equal(w.type, 'templateBoxgameClock');
  assert.equal(w.boxMinuter, 5);
  assert.equal(w.boxKvarMs, 300000);
  assert.equal(w.boxKor, false);
  assert.equal(w.boxRostFran, 10, 'sifferutropen ska som standard gälla sista 10 sekunderna');
  const rot = rita(h, w, Date.now());
  assert.equal(text(rot, '.bgx-tid'), '05:00');
  assert.equal(text(rot, '.bgx-alertlager'), '');
});

test('samma fält ger samma sekund: tiden räknas ur ett absolut slut, inte en räknare', () => {
  const h = rigg();
  const slut = 1_800_000_000_000;
  const w = { ...h.window.VyraWidgets.create('catalog:boxgame'), id: 'b1', boxKor: true, boxSlut: slut };
  const l = t => B(h).lage(w, t);
  assert.equal(Math.ceil(l(slut - 125_000).kvarMs / 1000), 125);
  assert.equal(B(h).tidText(125), '02:05');
  assert.equal(B(h).tidText(20), '20', 'sista 20 sekunderna visas som två siffror, som designen');
  assert.equal(B(h).tidText(7), '07');
  assert.ok(l(slut - 1).kor && !l(slut - 1).slut);
  assert.ok(!l(slut).kor && l(slut).slut, 'vid noll är ronden slut, inte pausad');
  assert.equal(l(slut + 5000).kvarMs, 0, 'tiden går aldrig under noll');
});

test('alerten: 10→1 de sista tio sekunderna, TIDEN ÄR UTE! vid noll, borta efter 3,2 s', () => {
  const h = rigg();
  const slut = 1_800_000_000_000;
  const w = { ...h.window.VyraWidgets.create('catalog:boxgame'), id: 'b2', boxKor: true, boxSlut: slut };
  assert.equal(text(rita(h, w, slut - 10_500), '.bgx-alertlager'), '', 'ingen alert vid 11 sekunder kvar');
  for (const n of [10, 5, 1]) {
    const rot = rita(h, w, slut - n * 1000 + 1);
    assert.equal(text(rot, '.bgx-alertlager strong'), String(n), `alerten visar inte ${n}`);
    assert.ok(rot.classList.contains('bgx-alert-pa'), 'klockan ska tonas bort under alerten');
  }
  const noll = rita(h, w, slut + 100);
  assert.equal(text(noll, '.bgx-alertlager strong'), 'TIDENÄR UTE!');
  assert.match(noll.querySelector('.bgx-alertlager').innerHTML, /TIDEN<br>ÄR UTE!/, 'TIDEN ÄR UTE! på två rader');
  assert.equal(text(rita(h, w, slut + 3300), '.bgx-alertlager'), '', 'TIDEN ÄR UTE! ska vara borta efter 3,2 s');
});

test('ljudet spelas bara i overlayn — studion är tyst, så det hörs en gång', () => {
  const studio = rigg(false);
  const w = { ...studio.window.VyraWidgets.create('catalog:boxgame'), id: 'b3', boxKor: true, boxSlut: Date.now() + 5000 };
  sida(studio).state.widgets.push(w);
  sida(studio).render();
  assert.equal(B(studio).ljudagare(), null, 'studion får aldrig äga ljudet');
  const obs = rigg(true);
  const a = { ...obs.window.VyraWidgets.create('catalog:boxgame'), id: 'a', boxKor: true, boxSlut: Date.now() + 5000 };
  const b = { ...a, id: 'b' };
  sida(obs).state.widgets.push(a, b);
  sida(obs).render();
  assert.equal(B(obs).ljudagare()?.id, 'a', 'med två klockor på samma sida spelar bara den första');
  a.hidden = true;
  sida(obs).render();
  assert.equal(B(obs).ljudagare()?.id, 'b', 'en dold klocka spelar inget ljud');
});

test('Start, Paus och Återställ skickas direkt till molnet — de väntar inte på debouncen', async () => {
  const h = rigg();
  const w = { ...h.window.VyraWidgets.create('catalog:boxgame'), id: 'b4' };
  sida(h).state.widgets.push(w);
  // save() skriver asynkront (Web Locks). push() läser localStorage och måste vänta på skrivningen,
  // annars skickas det gamla läget — uppmätt så mot riktiga servern 2026-10-29.
  const sess = h.window.VyraSessionState, orig = sess.writeActive;
  sess.writeActive = () => new Promise(r => { h.window.__slapp = () => { h.window.__sparat = true; r({ ok: true }); }; });
  const skickat = [];
  h.window.VyraCloudSync = { push: () => { skickat.push(h.window.__sparat === true); return Promise.resolve({ ok: false, reason: 'busy' }); } };
  B(h).styr(w, 'start');
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(skickat, [], 'push() får inte gå före sparningen');
  h.window.__slapp();
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(skickat, [true], 'knapptrycket ska skickas direkt efter sparningen, inte efter 1,8 s debounce');
  // Utan molnsynk (desktopappen utan konto, provriggar) eller med nätfel får styrningen inte kasta.
  sess.writeActive = orig;
  h.window.VyraCloudSync = { push: () => Promise.reject(new Error('nät')) };
  assert.doesNotThrow(() => B(h).styr(w, 'paus'));
  delete h.window.VyraCloudSync;
  assert.doesNotThrow(() => B(h).styr(w, 'nollstall'));
  await new Promise(r => setTimeout(r, 0));
});

test('klockan syns i OBS från första bildrutan — den väntar inte på en live-händelse', () => {
  const kod = fs.readFileSync('overlay-aktivering.js', 'utf8');
  assert.match(kod, /const UNDANTAG = new Set\(\[[^\]]*'templateBoxgameClock'/);
});

// Storlek-reglaget förankrar mitten mot lådan DIREKT efter render. Med en tom tidsrad var den 106 px
// lägre än när tickern fyllt i tiden, och klockan gled nedåt 53 px × skalan (storlek-matning,
// 2026-11-02). Markupen ska därför redan bära samma texter som visa() skriver.
test('en nyss ritad klocka har sina texter innan tickern hunnit — lådan har sin höjd från början', () => {
  const h = rigg();
  const w = h.window.VyraWidgets.create('catalog:boxgame');
  const host = h.document.createElement('div');
  host.innerHTML = h.window.wh(w);
  const rot = host.querySelector('.vyra-boxgame');
  assert.equal(text(rot, '.bgx-tid'), '05:00');
  assert.equal(text(rot, '.bgx-status'), 'Redo för nästa rond');
  assert.equal(text(rot, '.bgx-motto'), 'KÄMPA FÖR VARJE SEKUND');
  assert.equal(text(rot, '.bgx-lage'), 'STANDBY');
  const fore = rot.innerHTML;
  B(h).visa(rot, w, Date.now());
  assert.equal(text(rot, '.bgx-tid'), '05:00', 'visa() skrev en annan tid än markupen');
  assert.equal(rot.innerHTML.replace(/ style="[^"]*"/g, ''), fore.replace(/ style="[^"]*"/g, ''), 'visa() ändrade texterna i en nyss ritad klocka');
});

test('ljudfilen finns, är liten, och det finns inga knackljud', () => {
  for (const [f, max] of [['nedrakning-jack.mp3', 220]]) {
    const kb = fs.statSync('assets/sounds/boxgame/' + f).size / 1024;
    assert.ok(kb < max, `${f} är ${kb.toFixed(0)} kB`);
  }
  const kod = fs.readFileSync('boxgame-klocka.js', 'utf8').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(kod, /createBiquadFilter|createOscillator|Math\.random\(\)\s*\*\s*2\s*-\s*1/, 'knackljudet från playgrounden får inte följa med');
  assert.match(kod, /20 - n, 0\.98/, 'varje sifferutrop är en egen skiva ur röstklippet');
});

// BARA SISTA 10 SEKUNDERNA (David 2026-12-02: "ingen av widget ska ha ljud, bara boxgame klocka ska
// läsa sista 10 sekunderna"). Klockan körs i overlayn med en styrd klocka och en AudioContext som
// noterar varje källa som startas. Widgeten bär det en äldre layout kan ha sparat — boxRostFran: 20
// och boxKlocka: true — och ska ändå bara läsa TEN … ONE, aldrig 20 … 11, och aldrig slutklockan.
test('uppläsningen är bara 10 … 1 — aldrig 20 … 11 och ingen slutklocka vid noll', async () => {
  const obs = rigg(true);
  const win = obs.window;
  let klocka = 1_800_000_000_000;
  win.Date.now = () => klocka;
  const startade = [], hamtade = [];
  win.fetch = url => { hamtade.push(String(url)); return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }); };
  win.AudioContext = class {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    resume() {}
    decodeAudioData(b, ok) { ok({ langd: 20 }); }
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
    createBufferSource() {
      return { connect() {}, disconnect() {}, stop() {}, start: (nar, offset, langd) => startade.push({ siffra: 20 - offset, offset, langd }) };
    }
  };
  const slut = klocka + 25_000;
  const w = { ...win.VyraWidgets.create('catalog:boxgame'), id: 'bx', boxKor: true, boxSlut: slut, boxRostFran: 20, boxKlocka: true, boxVolym: 80 };
  sida(obs).state.widgets.push(w);
  sida(obs).render();
  assert.equal(B(obs).ljudagare()?.id, 'bx', 'kontrollmätning: klockan äger ljudet i overlayn');
  assert.equal(B(obs).UPPLASNING_FRAN, 10);
  const vanta = ms => new Promise(r => setTimeout(r, ms));
  // 100 ms före varje hel sekund från 22 ner till 0, och en stund efter noll.
  for (let n = 22; n >= 0; n--) { klocka = slut - n * 1000 - 100; await vanta(90); }
  for (const efter of [50, 300, 900, 2000]) { klocka = slut + efter; await vanta(90); }
  const siffror = startade.map(s => s.siffra).sort((a, b) => b - a);
  assert.deepEqual(siffror, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 'fel siffror lästes upp: ' + siffror.join(', '));
  assert.ok(startade.every(s => s.langd === 0.98), 'varje utrop är en skiva ur röstklippet');
  assert.ok(hamtade.every(u => /nedrakning-jack\.mp3$/.test(u)), 'något annat än röstklippet hämtades: ' + hamtade.join(', '));
  assert.ok(!hamtade.some(u => /slutklocka/.test(u)), 'slutklockan hämtades');
});

test('panelen: bara Volym, sifferutropet och ▶ Testa widget (sista 10 sekunderna) — inget 20 s-val, ingen slutklocka', () => {
  const h = rigg();
  const w = { ...h.window.VyraWidgets.create('catalog:boxgame'), id: 'bp', boxRostFran: 20, boxKlocka: true };
  sida(h).state.widgets.push(w);
  h.window.eval("selected = 'bp'");
  const panel = h.window.eval('props()');
  assert.match(panel, /id="bgxVolym"/, 'Volym ska finnas kvar');
  assert.match(panel, /id="bgxRost"/, 'sifferutropet ska finnas kvar');
  // 2026-12-04: knappen heter som i alla paneler; vad den spelar står i raden under.
  assert.match(panel, /id="bgxProv10"[^>]*>▶ Testa widget</, '▶ Testa widget ska finnas kvar');
  assert.match(panel, /id="bgxProv10Info"[^>]*>Spelar de sista 10 sekunderna/, 'infon säger att testet spelar de sista 10 sekunderna');
  for (const bort of [/id="bgxProv20"/, /id="bgxRostFran"/, /id="bgxKlocka"/, /Sista 20 sekunderna|sista 20 sekunderna/, /Slutklocka/i])
    assert.doesNotMatch(panel, bort, 'panelen har kvar ' + bort);
});
