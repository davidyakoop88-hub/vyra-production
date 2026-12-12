'use strict';
// BERTIL PAKET (bertil-paket.js) — gåvoscenen som widget. Paketets egen modell (gift-scene.js) provas i
// tests/gift-scene.test.js; här provas det VYRA lägger till: inga förvalda gåvor, att streamerns val
// träffar på giftId och namn, att en gåva bara kastar en sak, att bara OBS reagerar på riktiga gåvor,
// att historik och dubbletter inte kastar igen, att en combo ger ett kast per gåva och att ett kast som
// inte kunde spelas ligger kvar i kön.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);

const ROT = path.join(__dirname, '..');
// En gåva är "färsk" i 15 s (FARSKT_MS). Stämpeln tas när gåvan skickas, inte när filen laddas: under
// full `npm test` kan filen ta längre än så, och då räknades provets gåvor som kvällens historik.
function rigg({ overlay = false, widgets = [] } = {}) {
  const h = createDom({ url: 'https://vyralive.app/studio.html' + (overlay ? '?overlay=1' : ''), state: { widgets, projectName: 'bp' } });
  const plays = [], vilor = [];
  // jsdom spelar ingen video: varje klipp är "laddat", och play() noteras. Vilo-loopen (.bp-vila) är
  // ingen kast och räknas för sig, så att plays bara innehåller kastklippen.
  Object.defineProperty(h.window.HTMLMediaElement.prototype, 'readyState', { get() { return 4; }, configurable: true });
  Object.defineProperty(h.window.HTMLMediaElement.prototype, 'paused', { get() { return this._spelar !== true; }, configurable: true });
  h.window.HTMLMediaElement.prototype.load = function () {};
  h.window.HTMLMediaElement.prototype.pause = function () { this._spelar = false; };
  h.window.HTMLMediaElement.prototype.play = function () {
    if (this.classList.contains('bp-vila')) { vilor.push({ v: this, tid: this.currentTime }); this._spelar = true; return Promise.resolve(); }
    plays.push(this);
    if (h.blockera) { h.blockera = false; return Promise.reject(new Error('autoplay')); }
    this._spelar = true; return Promise.resolve();
  };
  h.load('gift-scene.js');
  h.load('bertil-paket.js');
  return { h, plays, vilor, BP: h.window.VyraBertilPaket };
}
const ny = (h, over = {}) => ({ ...h.window.VyraWidgets.create('catalog:vyrapaket:bertil'), id: 'bp1', ...over });
const gava = (over = {}) => ({ type: 'gift', id: 'g' + Math.random(), giftName: 'Rose', giftId: '5655', username: 'alice', count: 1, at: Date.now(), ...over });
const tick = () => new Promise(r => setTimeout(r, 0));
const skicka = (h, e) => h.window.dispatchEvent(new h.window.CustomEvent('vyra-live-event', { detail: e }));
const rita = h => { h.window.eval('render()'); };

test('katalognyckeln skapar Bertil paket med Davids förval: Munk, Mishka Bear, Twinkling Star, Corgi', () => {
  const { h, BP } = rigg();
  const w = ny(h);
  assert.equal(w.type, 'templateBertilPaket');
  assert.equal(w.title, 'Bertil paket');
  assert.equal(BP.namn, 'Bertil paket');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Munk', giftId: '1' })), 'egg');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Doughnut', giftId: '1' })), 'egg');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Misja', giftId: '5465' })), 'icecream', 'Mishka Bear träffar på id även med annat namn');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Mishka Bear', giftId: '7264' })), 'icecream');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Blinkande stjärna', giftId: '14242' })), 'melon');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Corgi', giftId: '6267' })), 'finale');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Rose', giftId: '5655' })), undefined, 'en gåva utanför förvalen kastade');
  assert.equal(JSON.stringify([w.x, w.y, w.width]), '[0,0,432]', 'scenen fyller duken');
  for (const k of BP.KAST) for (const g of w.bpGavor[k]) assert.ok(fs.existsSync(path.join(ROT, g.image)), g.image + ' saknas');
});

test('streamern kan tömma ett kast, och ett tömt kast kastar inget', () => {
  const { h, BP } = rigg();
  const w = ny(h);
  w.bpGavor.egg = [];
  assert.equal(BP.kastFor(w, gava({ giftName: 'Munk', giftId: '1' })), undefined);
});

test('alla 24 klipp finns på disk och delas korrekt per språk', () => {
  const { BP } = rigg();
  const alla = new Set();
  for (const k of BP.KAST) {
    assert.equal(BP.klipp(k, 'en').length, 5, k + ': engelska ska ha fem repliker');
    assert.equal(BP.klipp(k, 'sv').length, 1, k + ': svenska ska ha en replik');
    [...BP.klipp(k, 'en'), ...BP.klipp(k, 'sv')].forEach(f => alla.add(f));
  }
  assert.equal(alla.size, 24);
  for (const f of alla) assert.ok(fs.existsSync(path.join(ROT, f)), f + ' saknas');
  assert.ok(fs.existsSync(path.join(ROT, 'assets/gift-scene/berra-neutral-v2.png')), 'grundbilden saknas');
  assert.ok(fs.existsSync(path.join(ROT, 'assets/gift-scene/bertil-paket-katalog.webp')), 'katalogbilden saknas');
});

test('valda gåvor träffar på giftId och namn, och en gåva hör bara till ett kast', () => {
  const { BP } = rigg();
  const w = { type: 'templateBertilPaket', bpGavor: {
    egg: [{ name: 'Rose', giftId: '5655' }, { name: 'Coffee', giftId: '' }],
    melon: [{ name: 'Rose', giftId: '5655' }, { name: 'Galaxy', giftId: '11046' }],
  } };
  assert.equal(BP.kastFor(w, gava()), 'egg');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Ros' })), 'egg', 'id:t träffar även när TikTok skickar namnet på svenska');
  assert.equal(BP.kastFor(w, gava({ giftName: 'coffee', giftId: '' })), 'egg');
  assert.equal(BP.kastFor(w, gava({ giftName: 'Galax', giftId: '11046' })), 'melon');
  assert.equal(BP.kastFor(w, gava({ giftName: 'GG', giftId: '6064' })), undefined);
  assert.equal(BP.kastFor(w, { ...gava(), type: 'like' }), undefined);
  assert.deepEqual(BP.gavor(w).melon.map(g => g.name), ['Galaxy'], 'Rose stod under två kast');
});

test('studion reagerar inte på riktiga gåvor — bara OBS gör det', async () => {
  const w = { id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpGavor: { egg: [{ name: 'Rose', giftId: '5655' }] } };
  const { h, plays } = rigg({ widgets: [w] });
  rita(h); skicka(h, gava()); await tick();
  assert.equal(plays.length, 0, 'studion spelade ett kast — streamern hade hört det två gånger');
});

test('en combo på 55 ger 55 kast, en upprepning och kvällens historik ger inga', async () => {
  const w = { id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpGavor: { egg: [{ name: 'Rose', giftId: '5655' }] } };
  const { h, plays, BP } = rigg({ overlay: true, widgets: [w] });
  rita(h);
  const combo = gava({ id: 'combo', count: 55 });
  skicka(h, combo); await tick();
  skicka(h, combo); await tick();
  skicka(h, gava({ id: 'gammal', at: Date.now() - 10 * 60000 })); await tick();
  assert.equal(plays.length, 1);
  assert.equal(BP.iKo(w), 54);
  for (let i = 0; i < 54; i++) { plays.at(-1).dispatchEvent(new h.window.Event('ended')); await tick(); }
  assert.equal(plays.length, 55);
  plays.at(-1).dispatchEvent(new h.window.Event('ended')); await tick();
  assert.equal(BP.iKo(w), 0);
  assert.equal(new Set(plays.slice(0, 5).map(v => v.src)).size, 5, 'samma engelska replik kom två gånger innan alla fem spelats');
});

test('Bertil lever mellan kasten: en tyst vilo-loop spelar, pausar under kastet och börjar om efteråt', async () => {
  assert.ok(fs.existsSync(path.join(ROT, 'assets/gift-scene/idle-loop.mp4')), 'vilo-loopen saknas på disk');
  const w = { id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpGavor: { egg: [{ name: 'Rose', giftId: '5655' }] } };
  const { h, plays, vilor } = rigg({ overlay: true, widgets: [w] });
  rita(h);
  const vila = h.document.querySelector('.vyra-bertil .bp-vard .bp-vila');
  assert.ok(vila, 'ingen vilo-loop i scenen');
  assert.equal(vila.parentNode.firstChild, vila, 'vilo-loopen ligger inte underst i lådan');
  assert.match(vila.src, /assets\/gift-scene\/idle-loop\.mp4$/);
  assert.equal(vila.muted, true, 'vilo-loopen har ljud');
  assert.equal(vila.loop, true, 'vilo-loopen loopar inte');
  assert.equal(vilor.length, 1, 'vilo-loopen startade inte');
  assert.equal(plays.length, 0, 'vilo-loopen räknades som ett kast');

  rita(h);
  assert.equal(h.document.querySelectorAll('.bp-vila').length, 1, 'en omritning gav två vilo-loopar');
  assert.equal(vilor.length, 1, 'en omritning startade om vilo-loopen');

  skicka(h, gava()); await tick();
  assert.equal(plays.length, 1, 'kastet spelades inte');
  assert.equal(vila.paused, true, 'vilo-loopen spelade vidare under kastet');
  vila.currentTime = 4;
  plays[0].dispatchEvent(new h.window.Event('ended')); await tick();
  assert.equal(vila.paused, false, 'vilo-loopen kom inte igång efter kastet');
  assert.equal(vilor.at(-1).tid, 0, 'vilo-loopen började inte om från grundbilden efter kastet');
});

test('ett klipp som inte startar lägger tillbaka kastet i kön i stället för att tappa det', async () => {
  const w = { id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpGavor: { finale: [{ name: 'Lion', giftId: '6369' }] } };
  const { h, plays, BP } = rigg({ overlay: true, widgets: [w] });
  rita(h); h.blockera = true;
  skicka(h, gava({ giftName: 'Lion', giftId: '6369' })); await tick(); await tick();
  assert.equal(plays.length, 1);
  assert.equal(BP.iKo(w), 1, 'det blockerade kastet försvann ur kön');
  assert.match(BP._live.get('bp1').status, /kunde inte starta/);
});

// BERTIL PRATAR (David 2026-12-09: "bertil paket säger inget ting när man skicka gift"). Undantaget från
// regeln att widgetar är tysta: klippen spelas med sitt inbakade tal och träffljud på bpVolym, och panelen
// har LJUD-sektionen (Tal, Volym) igen.
test('klippen spelas med ljud på widgetens volym, och panelen har Tal och Volym', async () => {
  const w = { id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpVolym: 80, bpRost: 'sv', bpGavor: { egg: [{ name: 'Rose', giftId: '5655' }] } };
  const { h, plays } = rigg({ overlay: true, widgets: [w] });
  rita(h); skicka(h, gava()); await tick(); await tick();
  assert.equal(plays.length, 1, 'kontrollmätning: kastet spelades');
  assert.equal(plays[0].muted, false, 'Bertil-klippet spelades utan ljud');
  assert.ok(!plays[0].hasAttribute('muted'), 'klippet har kvar muted-attributet');
  assert.ok(Math.abs(plays[0].volume - 0.8) < 1e-9, 'volymen följer inte bpVolym: ' + plays[0].volume);
  assert.match(plays[0].src, /egg-v4\.mp4$/, 'bpRost väljer klippserien (svenska ägg: egg-v4.mp4)');
  // Förladdade klipp som inte spelas ska vara tysta: bara det spelande klippet låter.
  const ovriga = [...h.document.querySelectorAll('.vyra-bertil video')].filter(v => v !== plays[0]);
  assert.ok(ovriga.length > 0 && ovriga.every(v => v.muted), 'ett förladdat klipp som inte spelas är omutat');
  // Klippet slutar: elementet tystas igen.
  plays[0].dispatchEvent(new h.window.Event('ended')); await tick();
  assert.equal(plays[0].muted, true, 'ett färdigspelat klipp lämnades omutat');
  const studio = rigg({ widgets: [{ ...w }] });
  studio.h.window.eval("selected = 'bp1'; render()");
  const panel = studio.h.window.eval('props()');
  assert.match(panel, /<h4>LJUD<\/h4>/, 'panelen saknar LJUD-sektionen');
  assert.match(panel, /id="bpVolym"[^>]*value="80"/, 'volymreglaget visar inte bpVolym');
  assert.match(panel, /<option value="sv" selected>/, 'Tal visar inte valt språk');
  assert.match(panel, /id="bpBlockLjud"/, 'panelramen hittar inte ljudblocket');
});

test('förvald volym är 65 %, och volym 0 spelar klippet tyst', async () => {
  const a = rigg({ overlay: true, widgets: [{ id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpGavor: { egg: [{ name: 'Rose', giftId: '5655' }] } }] });
  rita(a.h); skicka(a.h, gava()); await tick(); await tick();
  assert.equal(a.plays.length, 1);
  assert.ok(Math.abs(a.plays[0].volume - 0.65) < 1e-9, 'förvald volym: ' + a.plays[0].volume);
  assert.equal(a.plays[0].muted, false);
  const b = rigg({ overlay: true, widgets: [{ id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpVolym: 0, bpGavor: { egg: [{ name: 'Rose', giftId: '5655' }] } }] });
  rita(b.h); skicka(b.h, gava()); await tick(); await tick();
  assert.equal(b.plays.length, 1, 'volym 0 stoppade kastet');
  assert.equal(b.plays[0].muted, true, 'volym 0 spelade med ljud');
});

test('blockerar webbläsaren ljudet spelas kastet ändå, tyst, och statusraden säger varför', async () => {
  const w = { id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpGavor: { egg: [{ name: 'Rose', giftId: '5655' }] } };
  const { h, plays, BP } = rigg({ overlay: true, widgets: [w] });
  const spela = h.window.HTMLMediaElement.prototype.play;
  h.window.HTMLMediaElement.prototype.play = function () {
    if (!this.muted) { plays.push(this); const e = new Error('autoplay'); e.name = 'NotAllowedError'; return Promise.reject(e); }
    return spela.call(this);
  };
  rita(h); skicka(h, gava()); await tick(); await tick(); await tick();
  assert.equal(plays.length, 2, 'kastet försöktes inte igen utan ljud');
  assert.equal(plays[1].muted, true);
  assert.equal(BP.iKo(w), 0, 'kastet lades tillbaka i kön i stället för att spelas tyst');
  assert.ok(BP._live.get('bp1').spelar, 'inget klipp spelar');
  assert.match(BP._live.get('bp1').status, /Ljudet blockerades/);
});

test('dold widget kastar inget i OBS, och pausad kö väntar', async () => {
  const dold = { id: 'bp1', type: 'templateBertilPaket', hidden: true, x: 0, y: 0, width: 432, bpGavor: { egg: [{ name: 'Rose', giftId: '5655' }] } };
  const a = rigg({ overlay: true, widgets: [dold] });
  rita(a.h); skicka(a.h, gava()); await tick();
  assert.equal(a.plays.length, 0);
  assert.equal(a.h.document.querySelector('.vyra-bertil'), null, 'en dold widget renderades i OBS');

  const pausad = { ...dold, hidden: false, bpPausad: true };
  const b = rigg({ overlay: true, widgets: [pausad] });
  rita(b.h); skicka(b.h, gava({ count: 3 })); await tick();
  assert.equal(b.plays.length, 0);
  assert.equal(b.BP.iKo(pausad), 3);
});

test('OBS-scenen visar bara kast med valda gåvor, och märkningen syns alltid', () => {
  const w = { id: 'bp1', type: 'templateBertilPaket', x: 0, y: 0, width: 432, bpGavor: { melon: [{ name: 'Galaxy', giftId: '11046', image: 'https://p16-webcast.tiktokcdn.com/galaxy.png' }] } };
  const { h } = rigg({ overlay: true, widgets: [w] });
  rita(h);
  const rot = h.document.querySelector('.vyra-bertil');
  assert.ok(rot);
  assert.equal(rot.querySelectorAll('.bp-val').length, 1);
  assert.match(rot.querySelector('.bp-val').textContent, /Melonplask/);
  assert.match(rot.querySelector('.bp-ai').textContent, /AI-ANIMERAD/);
  assert.equal(rot.querySelector('.bp-status'), null, 'studions statusrad syns i OBS');
});
