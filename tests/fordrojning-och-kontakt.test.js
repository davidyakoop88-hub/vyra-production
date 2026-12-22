'use strict';
// FÖRDRÖJNINGEN OCH KONTAKTEN I STUDIONS SIDHUVUD (David 2026-12-21: "bygg fördröjningsmåttet och
// anslutningsstatusen").
//
// Förut fanns båda bara som data: latency-probe.js skrev ett snitt i konsolen en gång i minuten, och
// när molnets händelseström föll blev studion tyst utan att säga varför. Nu:
//   * latency-probe.js håller medianen av de senaste händelserna, per sträcka (VyraFordrojning.nu).
//   * live-client.js rapporterar strömmens läge (VyraLive.strom, händelsen vyra-strom).
//   * studio-natt.js ritar båda i lägesraden: siffran, en ruta med sträckorna, och en varning när
//     kontakten tappats längre än ett nätverksblink.
const test = require('node:test'), assert = require('node:assert/strict');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
const { createBrowser } = require('./helpers/browser-harness.js');

test.after(closeAll);

// ---- latency-probe.js: läget just nu -------------------------------------------------------------
function sond() {
  const h = createDom({ state: { widgets: [], projectName: 'fordrojning-nu' } });
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(`window.VyraAlertQueue={push(run){return run()}};window.routeLiveBattleEvent=()=>{};`);
  h.load('latency-probe.js');
  const nu = () => JSON.parse(JSON.stringify(h.window.VyraFordrojning.nu()));
  return { h, run, nu };
}
// En gåva som tog `tiktok` ms till bryggan, `moln` ms genom molnet och `ut` ms hit.
function gava(h, { tiktok, moln, ut, type = 'gift' }) {
  const nu = h.window.Date.now(), serverAt = nu - ut, bryggaAt = serverAt - moln;
  h.window.routeLiveBattleEvent({ type, at: bryggaAt, tiktokAt: bryggaAt - tiktok, bryggaAt, serverAt });
}

test('ingen siffra innan något mätts', () => {
  const { nu } = sond();
  const f = nu();
  assert.equal(f.antal, 0);
  assert.equal(f.ms, null, 'en fördröjning utan mätning vore påhittad');
});

test('medianen av de senaste händelserna, sträcka för sträcka', () => {
  const { h, nu } = sond();
  gava(h, { tiktok: 300, moln: 50, ut: 200 });
  gava(h, { tiktok: 320, moln: 60, ut: 220 });
  gava(h, { tiktok: 9000, moln: 70, ut: 240 }); // en gåva som fastnade hos TikTok
  const f = nu();
  assert.equal(f.antal, 3);
  assert.ok(Math.abs(f.delar.tiktok - 320) <= 30, `TikTok-sträckan ${f.delar.tiktok}`);
  assert.ok(Math.abs(f.delar.moln - 60) <= 30, `molnet ${f.delar.moln}`);
  assert.ok(Math.abs(f.ms - 600) <= 60, `totalen ${f.ms} ms — medianen ska inte dras upp av en enda fast gåva`);
});

test('fönstret glömmer gamla händelser: läget gäller nu, inte hela sändningen', () => {
  const { h, nu } = sond();
  for (let i = 0; i < 20; i++) gava(h, { tiktok: 4000, moln: 50, ut: 200 });
  for (let i = 0; i < 20; i++) gava(h, { tiktok: 200, moln: 50, ut: 200 });
  const f = nu();
  assert.equal(f.antal, 20);
  assert.ok(f.ms < 1000, `${f.ms} ms — de långsamma gåvorna för en stund sedan räknades fortfarande`);
});

test('glove räknas inte (bryggan håller den med flit) och kön hålls isär från nätet', () => {
  const { h, nu } = sond();
  gava(h, { tiktok: 120000, moln: 50, ut: 200, type: 'glove' });
  assert.equal(nu().antal, 0, 'glove drog in sin avsiktliga väntan i fördröjningen');
  h.window.VyraAlertQueue.push(() => {}, 1000);
  const f = nu();
  assert.equal(f.koAntal, 1);
  assert.equal(f.antal, 0, 'kön räknades som en nätfördröjning');
});

test('appens genväg mäts som en egen sträcka', () => {
  const { h, nu } = sond();
  const t = h.window.Date.now();
  h.window.routeLiveBattleEvent({ type: 'gift', viaLokal: true, at: t, tiktokAt: t - 400, bryggaAt: t - 30 });
  const f = nu();
  assert.equal(f.antal, 1);
  assert.ok(f.delar.lokal != null && f.delar.lokal < 500, `lokal ${f.delar.lokal}`);
  assert.equal(f.delar.moln, null, 'appens väg går inte genom molnet');
});

test('sidhuvudet får veta när läget ändrats, och sessionens slut glömmer allt', async () => {
  const { h, nu } = sond();
  let fick = 0;
  h.window.addEventListener('vyra-fordrojning', () => { fick += 1 });
  gava(h, { tiktok: 100, moln: 50, ut: 100 });
  gava(h, { tiktok: 100, moln: 50, ut: 100 });
  await new Promise(r => setTimeout(r, 400));
  assert.equal(fick, 1, `${fick} händelser för en skur — högst en var 250:e ms`);
  h.window.dispatchEvent(new h.window.Event('vyra-session-ended'));
  assert.equal(nu().antal, 0, 'nästa konto ärvde förra sessionens fördröjning');
});

// ---- live-client.js: strömmens läge ------------------------------------------------------------
function live() {
  const b = createBrowser({ hostname: 'vyralive.app' });
  b.load('session-state.js');
  b.sandbox.VyraAuth = { lastDetail: () => ({ workspaces: [{ id: 'ws-A' }] }) };
  b.load('live-client.js');
  return b;
}
const oppna = b => b.openStreams.filter(s => !s.closed);
const oppnad = s => (s.handlers.get('open') || []).forEach(fn => fn({}));

test('strömmen säger ansluten, återansluter och avbruten, i den ordningen det händer', async () => {
  const b = live();
  b.emit('vyra-auth-ready', { workspaces: [{ id: 'ws-A' }] });
  await b.settle();
  const s = oppna(b)[0];
  assert.equal(b.sandbox.VyraLive.strom().lage, 'ingen', 'ansluten innan strömmen öppnats');
  oppnad(s);
  assert.equal(b.sandbox.VyraLive.strom().lage, 'ansluten');
  // Nätet blinkar: webbläsaren försöker själv (readyState CONNECTING).
  s.readyState = 0; s.onerror();
  assert.equal(b.sandbox.VyraLive.strom().lage, 'ateransluter');
  oppnad(s);
  assert.equal(b.sandbox.VyraLive.strom().lage, 'ansluten');
  // Servern svarar 502: webbläsaren ger upp, och vår backoff väntar.
  s.readyState = 2; s.onerror();
  const st = b.sandbox.VyraLive.strom();
  assert.equal(st.lage, 'avbruten');
  assert.ok(st.nasta > Date.now(), 'nästa försök saknas');
  assert.ok(b.dispatched.includes('vyra-strom'), 'sidhuvudet fick aldrig veta');
});

// ---- studio-natt.js: lägesraden --------------------------------------------------------------
function sidhuvud({ live = true, fordrojning = null, strom = null } = {}) {
  const h = createDom({ url: 'https://vyralive.app/studio.html', state: { widgets: [], projectName: 'lage' } });
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(`document.body.insertAdjacentHTML('afterbegin','<main><header><div><h1 id="title">Hem</h1></div></header></main>');
       window.VyraLive={tillstand:()=>({live:${live ? "'aktiv'" : "'inte aktiv'"}}),strom:()=>window.__strom};
       window.__strom=${JSON.stringify(strom)};
       window.VyraFordrojning={nu:()=>window.__f};window.__f=${JSON.stringify(fordrojning)};`);
  h.load('studio-natt.js');
  // Harnessens dokument står kvar i 'loading'; studio-natt.js startar på DOMContentLoaded.
  if (h.document.readyState === 'loading') h.document.dispatchEvent(new h.window.Event('DOMContentLoaded'));
  const rad = () => h.document.querySelector('[data-natt-lage]');
  return { h, run, rad, rita: () => h.window.VyraNatt.lagesrad() };
}
const SNABB = { antal: 14, ms: 620, delar: { tiktok: 310, moln: 70, ut: 240, lokal: null }, ko: 1800, koAntal: 9 };

test('under LIVE utan mätning står ingen siffra, bara att den kommer', () => {
  const { rad } = sidhuvud();
  assert.equal(rad().querySelector('[data-natt-fordrojning]'), null);
  assert.match(rad().textContent, /Fördröjning mäts vid första gåvan/);
});

test('siffran, nivån och rutan med sträckorna', () => {
  const { h, rad } = sidhuvud({ fordrojning: SNABB });
  const knapp = rad().querySelector('[data-natt-fordrojning]');
  assert.ok(knapp, 'ingen fördröjning i sidhuvudet');
  assert.equal(knapp.querySelector('b').textContent, '0,6 s');
  assert.ok(knapp.classList.contains('natt-niva-snabb'));
  assert.equal(knapp.getAttribute('aria-expanded'), 'false');
  assert.equal(rad().querySelector('.natt-fordrojning-ruta').hidden, true);

  knapp.click();
  const ruta = rad().querySelector('.natt-fordrojning-ruta');
  assert.equal(ruta.hidden, false, 'trycket öppnade inte rutan');
  assert.equal(rad().querySelector('[data-natt-fordrojning]').getAttribute('aria-expanded'), 'true');
  assert.deepEqual([...ruta.querySelectorAll('li')].map(li => li.textContent),
    ['TikTok → VYRA0,3 s', 'Genom VYRA-molnet<0,1 s', 'Molnet → den här datorn0,2 s']);
  assert.match(ruta.textContent, /Gåvan når VYRA efter0,6 s/);
  // Kön läggs PÅ: siffran i sidhuvudet är nätet, och rutan säger att kön kommer ovanpå.
  assert.match(ruta.textContent, /Väntar sedan i widgetarnas kö\+1,8 s/);
  assert.match(ruta.querySelector('ol').title, /senaste 14 händelserna/);

  h.document.dispatchEvent(new h.window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(rad().querySelector('.natt-fordrojning-ruta').hidden, true, 'Escape stängde inte rutan');
});

test('långsamt pekar ut den största sträckan och vad man kan göra', () => {
  const { rad } = sidhuvud({ fordrojning: { antal: 20, ms: 5300, delar: { tiktok: 420, moln: 90, ut: 4790, lokal: null }, ko: null, koAntal: 0 } });
  const knapp = rad().querySelector('[data-natt-fordrojning]');
  assert.ok(knapp.classList.contains('natt-niva-langsam'));
  knapp.click();
  const ruta = rad().querySelector('.natt-fordrojning-ruta');
  assert.match(ruta.querySelector('li.storst').textContent, /Molnet → den här datorn/);
  assert.match(ruta.textContent, /VYRA Desktop på samma dator som OBS/);
  assert.ok(ruta.querySelector('[data-ladda-desktop]'), 'rådet ska gå att följa med ett tryck');
});

test('ett kort nätverksblink syns inte; ett riktigt tapp gör det', () => {
  const nu = Date.now();
  const blink = sidhuvud({ fordrojning: SNABB, strom: { lage: 'ateransluter', sedan: nu, forsok: 0 } });
  assert.equal(blink.rad().querySelector('.natt-lage-tapp'), null, 'ett blink under 2 s varnade');
  const tapp = sidhuvud({ fordrojning: SNABB, strom: { lage: 'avbruten', sedan: nu - 5000, forsok: 3 } });
  const v = tapp.rad().querySelector('.natt-lage-tapp');
  assert.ok(v, 'ett tapp på 5 s syntes inte');
  assert.equal(v.getAttribute('role'), 'alert');
  assert.match(v.textContent, /Kontakten med VYRA tappad · försök 3/);
  assert.equal(tapp.rad().querySelector('[data-natt-fordrojning]'), null, 'en gammal fördröjning visades fast inget kommer fram');
});

test('offline och utan mätning: lägesraden är som förut', () => {
  const { rad } = sidhuvud({ live: false });
  assert.equal(rad().querySelector('.natt-lage-fordrojning'), null);
  assert.match(rad().textContent, /OFFLINE/);
});
