'use strict';
// Skrivbordsappen gick inte att na inifran Studion.
//
// Uppmatt 2026-08-09, fore det har arbetet:
//   - Tva tomma tillstand sager "Anslut VYRA Desktop sa visas..." (oversikt-puls,
//     statistik-tillvaxt). Guiden sager "Kraver VYRA Desktop" pa OBS-kortet och i FAQ.
//   - Ingen av de fyra namnena ar en lank.
//   - download-client.js laddas BARA pa index.html, och binder .desktop-download EN gang vid
//     laddning — den kan darfor aldrig betjana en vy som ritas om.
//   - Enda mekanismen ar studio.html?intent=download, och enda platsen som producerar den
//     lanken ar startmodalen pa landningssidan.
//   - Sidonavigeringens fjorton poster har ingen nedladdning.
//
// Produktionen ar mott samma dag: /api/downloads/windows?meta=1 svarar
// {"ok":true,"version":"1.2.3","sizeBytes":281005462,...}. Nedladdningen ar publicerad — det
// som saknas ar vagen dit, inte filen.
//
// Rutten kraver session (401), verifierad e-post (403) och premium (402), och svarar 302 till
// filen. Handlingen ar darfor en riktig <a href> — vanlig hogerklick-och-spara fungerar — med
// en delegerad lyssnare som stoppar klicket och sager varfor nar anvandaren inte far ladda ner.
//
// PROVEN NAVIGERAR ALDRIG. En 268 MB-nedladdning i en testrigg ar ingen matning, det ar en
// vantetid. Behorigheten mats genom VyraDesktop.kanLaddaNer(), lanken genom href, och
// avvisningen genom att klicket blir defaultPrevented.
const test = require('node:test'), assert = require('node:assert/strict');
const { servera } = require('../rigg/servera.js');
const { SYNLIG } = require('../fixtures/synlighet.js');

const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

let browser;
let skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
});
test.after(async () => { if (browser) await browser.close() });

// Formen ar UPPMATT ur produktionen 2026-08-09, inte pahittad.
const META = { status: 200, kropp: { ok: true, version: '1.2.3',
  sha256: '592261d4940d723bb09d3d3078f97e43b3c1b5c69a7699613f5a570927f3f3cd',
  sizeBytes: 281005462, platform: 'Windows 10/11', format: 'EXE installer' } };

const VERIFIERAD = { status: 200, kropp: { ok: true, csrfToken: 'mock-csrf-token',
  user: { id: 'u-mock', email: 'mock@vyra.test', display_name: 'Mock Streamer',
    emailVerified: true, email_verified_at: '2026-08-01T00:00:00.000Z' },
  workspaces: [{ id: 'ws-mock', name: 'Mock-arbetsyta', slug: 'mock' }] } };

async function studion({ fel = {}, verifierad = true, logg = null } = {}) {
  // 'svar' lamnas ut sa att ett prov kan byta ett svar mitt i (mocken laser kartan vid varje anrop).
  const svar = Object.assign(
    { 'GET /api/downloads/windows': META },
    verifierad ? { 'GET /api/auth/me': VERIFIERAD } : {},
    fel);
  const rigg = await servera({ backend: true, logg, fel: svar });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load' });
  await page.evaluate(() => new Promise(r => setTimeout(r, 2600)));
  return { rigg, svar, context, page, stang: async () => { await context.close(); await rigg.stang() } };
}

// Sidonavigeringen ar <button data-view> och <button data-extra> — inte lankar. Forsta
// versionen av det har provet sokte 'aside a' och fann tva traffar (loggan och Layout), sa
// varje klick blev en tyst nullhandling och alla prov foll av fel skal.
// Installningssidan ar hogre an fonstret: auth-security.js lagger till MFA, sessioner,
// sakerhetshandelser och integritet, sa nedladdningsraden hamnar runt y=1075. Att krava att
// den ligger ovanfor vikningen ar fel krav — kravet ar att den GAR ATT NA. Samma miss som
// sidfoten i #172.
//
// Rullningen sker i SAMMA evaluate som matningen. Ett separat anrop foll: auth-security.js
// hann lagga till ytterligare sektioner mellan rullningen och matningen, och raden knuffades
// tillbaka under vikningen.
const RULLA = "el.scrollIntoView({ block: 'center' });";

async function tillVy(page, nyckel) {
  const traffade = await page.evaluate(n => {
    const knapp = document.querySelector(`aside [data-view="${n}"], aside [data-extra="${n}"]`);
    if (!knapp) return false;
    knapp.click();
    return true;
  }, nyckel);
  assert.equal(traffade, true, `kontrollmatning: sidonavigeringen har ingen "${nyckel}"`);
  await page.waitForTimeout(1300);
}

// Klickar utan att navigera. Handelsen skickas med cancelable:true och vi laser
// defaultPrevented efterat — blev den stoppad hade ingen navigering skett, sa vi behover
// aldrig utfora den.
//
// Detta ar en RIKTIG funktion, inte en strang. page.evaluate() med en strang behandlar den som
// ett UTTRYCK och skickar inga argument — forsta versionen returnerade darfor sjalva
// pilfunktionen, som inte gar att serialisera, och `m` blev undefined.
async function klickaUtanNavigering(page, valjare) {
  return page.evaluate(async v => {
    const el = document.querySelector(v);
    if (!el) return { saknas: true };
    const handelse = new MouseEvent('click', { bubbles: true, cancelable: true });
    el.dispatchEvent(handelse);
    await new Promise(r => setTimeout(r, 500));
    const t = document.querySelector('.toast');
    return { stoppad: handelse.defaultPrevented, besked: t ? t.textContent.trim() : '' };
  }, valjare);
}

// ---- Prov 1 · en permanent vag finns -----------------------------------------------------------
test('Installningar visar en nedladdningsrad for VYRA Desktop', { skip, timeout: 90000 }, async () => {
  const s = await studion();
  try {
    await tillVy(s.page, 'settings');
    const m = await s.page.evaluate(`(() => {
      const el = document.querySelector('[data-desktop-nedladdning]');
      if (!el) return { saknas: true };
      ${RULLA}
      const k = el.querySelector('[data-ladda-desktop]');
      return { text: el.textContent.replace(/\\s+/g, ' ').trim(),
        synlig: (${SYNLIG})(el), handling: !!k, handlingSynlig: k ? (${SYNLIG})(k) : null };
    })()`);
    assert.ok(!m.saknas, '[data-desktop-nedladdning] saknas i Installningar');
    assert.equal(m.synlig.ok, true, `raden syns inte (${m.synlig.skal})`);
    assert.equal(m.handling, true, 'raden ska ha en handling, inte bara text');
    assert.equal(m.handlingSynlig.ok, true, `handlingen syns inte (${m.handlingSynlig.skal})`);
  } finally { await s.stang() }
});

// ---- Prov 2 · den sager vilken version och hur stor den ar -------------------------------------
test('raden anger version och storlek ur det riktiga svaret', { skip, timeout: 90000 }, async () => {
  const s = await studion();
  try {
    await tillVy(s.page, 'settings');
    const text = await s.page.evaluate(() =>
      ((document.querySelector('[data-desktop-nedladdning]') || {}).textContent || '')
        .replace(/\s+/g, ' ').trim());
    assert.match(text, /1\.2\.3/, 'versionen ska komma fran ?meta=1, inte vara hardkodad');
    // 281005462 byte = 268 MiB. En anvandare pa mobilt bredband ska veta det fore klicket.
    assert.match(text, /268\s*MB/, `storleken saknas — "${text.slice(0, 140)}"`);
  } finally { await s.stang() }
});

// ---- Prov 3 · den ritas inte om till dubbletter -------------------------------------------------
test('raden laggs till en gang, inte en per omritning', { skip, timeout: 120000 }, async () => {
  const s = await studion();
  try {
    // MutationObserver-monstret utan idempotensvakt ger en rad per besok — och auth-security.js
    // observerar hela documentElement, sa varje tillagg triggar en ny omgang.
    for (let i = 0; i < 3; i++) {
      await tillVy(s.page, 'settings');
      await tillVy(s.page, 'home');
    }
    await tillVy(s.page, 'settings');
    const antal = await s.page.evaluate(() =>
      document.querySelectorAll('[data-desktop-nedladdning]').length);
    assert.equal(antal, 1, `${antal} nedladdningsrader efter fyra besok i Installningar`);
  } finally { await s.stang() }
});

// ---- Prov 4 · handlingen ar en riktig lank ------------------------------------------------------
test('handlingen ar en lank till /api/downloads/windows', { skip, timeout: 90000 }, async () => {
  const s = await studion();
  try {
    await tillVy(s.page, 'settings');
    const m = await s.page.evaluate(() => {
      const el = document.querySelector('[data-ladda-desktop]');
      if (!el) return { saknas: true };
      return { tagg: el.tagName, href: el.getAttribute('href'),
        behorig: window.VyraDesktop && window.VyraDesktop.kanLaddaNer() };
    });
    assert.ok(!m.saknas, 'handlingen saknas');
    assert.equal(m.tagg, 'A',
      'en <a href> gar att hogerklicka och spara, och fungerar utan JavaScript — en <button> inte');
    assert.equal(m.href, '/api/downloads/windows', 'lanken ska peka pa rutten som svarar 302');
    assert.equal(m.behorig?.ok, true,
      `en verifierad premiumanvandare ska fa ladda ner — fick "${m.behorig?.skal}"`);
  } finally { await s.stang() }
});

// ---- Prov 5 · overifierad e-post far ett besked, inte ra JSON -----------------------------------
test('overifierad anvandare stoppas med ett begripligt besked', { skip, timeout: 90000 }, async () => {
  // Mockens grundlage ar overifierat — precis som ett nyss skapat konto. Rutten hade svarat
  // 403 med JSON rakt i webblasarfonstret.
  const s = await studion({ verifierad: false });
  try {
    await tillVy(s.page, 'settings');
    const behorig = await s.page.evaluate(() =>
      window.VyraDesktop && window.VyraDesktop.kanLaddaNer());
    assert.equal(behorig?.ok, false, 'en overifierad anvandare far inte ladda ner');
    const m = await klickaUtanNavigering(s.page, '[data-ladda-desktop]');
    assert.ok(!m.saknas, 'handlingen saknas');
    assert.equal(m.stoppad, true, 'klicket ska stoppas innan det blir en 403-sida');
    assert.match(m.besked, /[Vv]erifiera/, `beskedet ska saga vad som saknas — fick "${m.besked}"`);
  } finally { await s.stang() }
});

// ---- Prov 6 · utan premium ----------------------------------------------------------------------
test('utan premium stoppas nedladdningen med skalet', { skip, timeout: 90000 }, async () => {
  const s = await studion({ fel: { 'GET /api/workspaces/:ws/billing': { status: 200,
    kropp: { ok: true, plan: 'free', subscription: null } } } });
  try {
    // Grinden ligger over Studion i det har laget, sa raden i Installningar gar inte att na.
    // Behorighetsbeslutet gar anda att mata — det ar det som ska stamma.
    const behorig = await s.page.evaluate(() =>
      window.VyraDesktop && window.VyraDesktop.kanLaddaNer());
    assert.equal(behorig?.ok, false, 'utan premium far man inte ladda ner');
    assert.match(String(behorig?.skal), /[Pp]remium/,
      `skalet ska namna premium — fick "${behorig?.skal}"`);
  } finally { await s.stang() }
});

// ---- Prov 7 · nar metadatan inte gar att hamta -------------------------------------------------
// FORE 2026-12-03 kravde provet motsatsen: raden skulle saga "publiceras snart" och knappen vara
// inaktiv. Davids beslut: "VYRA Desktop finns att ladda ner." Utan metadata (inget natverk,
// provriggen, en server som svarar 503) motsade "publiceras snart" sidhuvudets knapp och
// startsidan. Det nya kontraktet ar lika strangt men omvant:
//   * ingenstans i Installningar, Hem eller sidhuvudet beskrivs Desktop som kommande,
//   * handlingen star kvar som "Ladda ner" och ser inte inaktiv ut,
//   * ett klick som fortfarande inte nar servern stoppas och far ETT arligt besked, exakt
//     FEL_SVARAR — inte serverns "inte publicerad", inte tystnad, ingen navigering.
const FEL_SVARAR = 'Nedladdningen svarar inte just nu — försök igen om en stund';
const KOMMER_SNART = /snart|kommer|publicera|inte publicerad|ännu inte/i;
const NERE = { status: 503, kropp: { ok: false, error: 'Desktopversionen är inte publicerad ännu' } };

test('utan metadata erbjuder Installningar och sidhuvudet Ladda ner, och ingenting sager "kommer snart"', { skip, timeout: 120000 }, async () => {
  const s = await studion({ fel: { 'GET /api/downloads/windows': NERE } });
  try {
    await tillVy(s.page, 'settings');
    const m = await s.page.evaluate(`(() => {
      const el = document.querySelector('[data-desktop-nedladdning]');
      if (!el) return { saknas: true };
      ${RULLA}
      const k = el.querySelector('[data-ladda-desktop]');
      const h = document.querySelector('header .head-actions [data-ladda-desktop]');
      return { text: el.textContent.replace(/\\s+/g, ' ').trim(), synlig: (${SYNLIG})(el),
        knapp: k ? k.textContent.trim() : null,
        inaktiv: k ? k.getAttribute('aria-disabled') === 'true' : null,
        huvudInaktiv: h ? h.getAttribute('aria-disabled') === 'true' : null,
        huvudTitel: h ? h.title : null };
    })()`);
    assert.ok(!m.saknas, 'raden ska finnas aven nar metadata inte gar att hamta');
    assert.equal(m.synlig.ok, true, `raden syns inte (${m.synlig.skal})`);
    assert.equal(m.knapp, 'Ladda ner för Windows');
    assert.equal(m.inaktiv, false, 'Desktop finns — knappen ska inte se inaktiv ut');
    assert.equal(m.huvudInaktiv, false, 'sidhuvudets knapp ska inte heller se inaktiv ut');
    assert.doesNotMatch(m.text, KOMMER_SNART, `raden beskriver Desktop som kommande: "${m.text.slice(0, 140)}"`);
    assert.doesNotMatch(String(m.huvudTitel), KOMMER_SNART, `verktygstipset: "${m.huvudTitel}"`);
    assert.match(m.text, /Windows 10\/11/, `raden ska fortfarande saga vad den ar — "${m.text.slice(0, 140)}"`);

    // Klicket: fortfarande nere -> stoppat, ett arligt besked, ingen navigering. Bade raden och
    // sidhuvudet, eftersom de ar samma vag.
    for (const valjare of ['[data-desktop-nedladdning] [data-ladda-desktop]', 'header .head-actions [data-ladda-desktop]']) {
      const fore = await s.page.evaluate(() => location.href);
      const k = await klickaUtanNavigering(s.page, valjare);
      assert.ok(!k.saknas, `${valjare} saknas`);
      assert.equal(k.stoppad, true, `${valjare}: klicket ska stoppas nar servern inte svarar`);
      assert.equal(k.besked, FEL_SVARAR, `${valjare}: fel besked — fick "${k.besked}"`);
      assert.equal(await s.page.evaluate(() => location.href), fore, `${valjare}: sidan navigerade`);
    }
  } finally { await s.stang() }
});

// ---- Prov 7c · Hem utan natverk ----------------------------------------------------------------
// Det var Hem som bytte knappen mot "publiceras snart" (studio-natt.js desktopPaHem). Mocken ovan
// rapporterar Desktop som igang, sa Hem visar ingen knapp dar — har kors studion utan backend
// (alla /api/ svarar 404), precis som utan natverk.
test('Hem utan natverk erbjuder Ladda ner och sager arligt nar nedladdningen inte svarar', { skip, timeout: 120000 }, async () => {
  const rigg = await servera();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  try {
    await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 90000 });
    await page.evaluate(() => new Promise(r => setTimeout(r, 3200)));
    const hem = await page.evaluate(() => {
      const rad = document.querySelector('#view .hem-koppl');
      if (!rad) return { saknas: true };
      const k = rad.querySelector('[data-ladda-desktop]');
      return { text: rad.textContent.replace(/\s+/g, ' ').trim(), knapp: k ? k.textContent.trim() : null };
    });
    assert.ok(!hem.saknas, 'kontrollmatning: Hem ska ha kopplingsraden');
    assert.equal(hem.knapp, 'Ladda ner', `Hem ska erbjuda "Ladda ner" — raden: "${hem.text.slice(0, 160)}"`);
    assert.doesNotMatch(hem.text, KOMMER_SNART, `Hem beskriver Desktop som kommande: "${hem.text.slice(0, 160)}"`);
    const fore = await page.evaluate(() => location.href);
    const k = await klickaUtanNavigering(page, '#view .hem-koppl [data-ladda-desktop]');
    assert.equal(k.stoppad, true, 'klicket ska stoppas nar servern inte svarar');
    assert.equal(k.besked, FEL_SVARAR, `fel besked — fick "${k.besked}"`);
    assert.equal(await page.evaluate(() => location.href), fore, 'sidan navigerade');
    // Raden ritas om efter klicket (vybyte) — knappen ska fortfarande sta kvar.
    const efter = await page.evaluate(() => {
      const k = document.querySelector('#view .hem-koppl [data-ladda-desktop]');
      return k ? k.textContent.trim() : null;
    });
    assert.equal(efter, 'Ladda ner', 'knappen forsvann efter ett misslyckat forsok');
  } finally { await context.close(); await rigg.stang() }
});

// ---- Prov 7d · beskedet syns, och sidan star still -----------------------------------------------
// Granskningen 2026-12-03 (beslut 2, bara skarmdumpar): pa iPhone 14 lag toasten bakom flikraden
// (y 594–644 av 664, flikraden fran 605), och pa datorn sag sidan ut att ha rullat 32 px efter
// klicket. Det andra var granskningsskriptets egen scrollIntoView({ block: 'center' }) — klicket
// rullar ingenting, och provet haller det sant. Ett riktigt musklick, inte ett syntetiskt event:
// det ar musklicket som flyttar fokus.
// iPhone 14 som Playwright beskriver den, utskriven: tests/browser-rigg.test.js kraver att
// webblasaren bara nas via tests/helpers/webblasare.js (samma som lagerlista.browser.test.js).
const IPHONE_14 = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1',
  viewport: { width: 390, height: 664 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
for (const [enhet, opt] of [
  ['dator', { viewport: { width: 1440, height: 900 } }],
  ['iPhone 14', IPHONE_14],
]) {
  test(`Hem: beskedet efter Ladda ner syns helt och sidan rullar inte (${enhet})`, { skip, timeout: 120000 }, async () => {
    const rigg = await servera();
    const context = await browser.newContext(opt);
    const page = await context.newPage();
    try {
      await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 90000 });
      await page.evaluate(() => new Promise(r => setTimeout(r, 3200)));
      const rullat = () => page.evaluate(() => [document.scrollingElement, ...document.querySelectorAll('main, #view')]
        .map(el => el.scrollTop).join(','));
      const fore = await rullat();
      await page.click('#view .hem-koppl [data-ladda-desktop]');
      await page.waitForFunction(() => document.querySelector('.toast.show'), null, { timeout: 10000 });
      await page.waitForTimeout(400);   // toastens overgang (.25 s) ar klar
      assert.equal(await rullat(), fore, 'sidan rullade av klicket');
      const m = await page.evaluate(() => {
        const t = document.querySelector('.toast').getBoundingClientRect();
        const f = document.querySelector('.natt-flikar');
        const fr = f && getComputedStyle(f).display !== 'none' ? f.getBoundingClientRect() : null;
        const cs = getComputedStyle(document.querySelector('.toast'));
        const [r, g, b] = cs.color.match(/\d+/g).map(Number);
        return { text: document.querySelector('.toast').textContent.trim(), topp: t.top, botten: t.bottom,
          vanster: t.left, hoger: t.right, B: innerWidth, H: innerHeight, flikTopp: fr ? fr.top : null,
          ljus: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, yta: cs.backgroundColor, gradient: cs.backgroundImage,
          skugga: cs.boxShadow, radie: cs.borderRadius, ikon: getComputedStyle(document.querySelector('.toast'), '::before').maskImage
            || getComputedStyle(document.querySelector('.toast'), '::before').webkitMaskImage,
          knappRadie: getComputedStyle(document.querySelector('#view .hem-koppl [data-ladda-desktop]')).borderRadius,
          sidhuvud: document.querySelector('main > header').getBoundingClientRect().bottom };
      });
      assert.equal(m.text, FEL_SVARAR);
      assert.ok(m.topp >= 0 && m.botten <= m.H && m.vanster >= 0 && m.hoger <= m.B,
        `toasten star utanfor fonstret: ${JSON.stringify(m)}`);
      // Beslut 3: ljusgra text pa mork botten lastes som en del av ett kort. Vit text, egen yta.
      assert.ok(m.ljus > 0.9, `toastens text ar for dov (ljushet ${m.ljus.toFixed(2)})`);
      assert.notEqual(m.yta, 'rgba(0, 0, 0, 0)', 'toasten ska ha en egen yta (--natt-toast-yta)');
      // Beslut 4: toasten sag ut som en knapp — samma gra gradient, radie och skugga. Nu ett meddelande:
      // platt yta, smal vansterkant (inset 3px), en statusikon och inte knapparnas radie.
      assert.equal(m.gradient, 'none', `toasten har knapparnas gradient: ${m.gradient}`);
      assert.match(m.skugga, /inset 3px 0px 0px|3px 0px 0px 0px inset/, `toasten saknar sin vansterkant: ${m.skugga}`);
      assert.match(String(m.ikon), /^url\(/, `toasten saknar statusikon: ${m.ikon}`);
      assert.notEqual(m.radie, m.knappRadie, `toasten har samma radie som knapparna (${m.radie})`);
      // Den ska forsvinna av sig sjalv inom ca 3 s (studio.js: 1,7 s).
      const borta = await page.waitForFunction(() => !document.querySelector('.toast.show'), null, { timeout: 3000 })
        .then(() => true, () => false);
      assert.equal(borta, true, 'toasten stod kvar mer an 3 s');
      if (enhet === 'dator') {
        // Nere till hoger lag den over kortens raknebrickor (Korloggens "0"). Nu overst i mitten, under sidhuvudet.
        assert.ok(Math.abs((m.vanster + m.hoger) / 2 - m.B / 2) <= 2,
          `toasten ska sta i mitten pa datorn: ${Math.round(m.vanster)}–${Math.round(m.hoger)} av ${m.B}`);
        assert.ok(m.topp >= m.sidhuvud, `toasten (${m.topp}) ska sta under sidhuvudet (${m.sidhuvud})`);
      }
      if (enhet !== 'dator') {
        assert.notEqual(m.flikTopp, null, 'kontrollmatning: flikraden ska synas pa telefon');
        assert.ok(m.botten <= m.flikTopp - 8,
          `toastens nederkant (${m.botten}) ska ligga ovanfor flikradens overkant (${m.flikTopp})`);
      }
    } finally { await context.close(); await rigg.stang() }
  });
}

// ---- Prov 7e · samma atgard ser likadan ut overallt ---------------------------------------------
// Beslut 3: "Ladda ner för Windows" i Installningar var forst lila-rosa (auth-client.css), sedan
// rosa — en tredje rosa knapp pa sidan, 34 px hog mot 38 i "Aktivera". Pa Hem ar samma nedladdning
// en gra sekundar knapp. Nu: sekundar, och samma hojd och radie som sidans andra knappar.
for (const [enhet, opt, minHojd] of [['dator', { viewport: { width: 1440, height: 900 } }, 38], ['iPhone 14', IPHONE_14, 44]]) {
  test(`Installningar: Ladda ner for Windows ar en sekundar knapp i sidans storlek (${enhet})`, { skip, timeout: 120000 }, async () => {
    const rigg = await servera();
    const context = await browser.newContext(opt);
    const page = await context.newPage();
    try {
      await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 90000 });
      await page.evaluate(() => new Promise(r => setTimeout(r, 3200)));
      await tillVy(page, 'settings');
      await page.waitForTimeout(800);
      const m = await page.evaluate(() => {
        const k = document.querySelector('.settings-page .desktop-nedladdning-knapp');
        // Spara står sedan 2026-12-03 i namnraden (#ss, "Spara namn"), inte längre direkt under sidan.
        const spara = document.querySelector('.settings-page #ss');
        if (!k || !spara) return { saknas: true };
        const a = getComputedStyle(k), s = getComputedStyle(spara);
        const ab = document.querySelector('#hanteraAbonnemang');
        const vikter = [...document.querySelectorAll('.settings-page button:not(.primary), .settings-page a.desktop-nedladdning-knapp')]
          .filter(el => el.offsetWidth).map(el => [el.textContent.trim(), getComputedStyle(el).fontWeight]);
        return { yta: a.backgroundImage, hojd: k.getBoundingClientRect().height, radie: a.borderRadius, sparaRadie: s.borderRadius,
          sparaHojd: spara.getBoundingClientRect().height, abVikt: ab ? getComputedStyle(ab).fontWeight : null, vikter };
      });
      // Beslut 4: "Hantera abonnemang" var den enda sekundarknappen i normal vikt (400 mot 600).
      assert.notEqual(m.abVikt, null, 'kontrollmatning: Hantera abonnemang ska finnas');
      // I Desktop-läget (riggen kör på 127.0.0.1) heter backupraden "Hantera backup", i webben "Exportera fil".
      const export_ = m.vikter.find(([t]) => /^(Exportera|Hantera backup)/.test(t));
      assert.ok(export_, 'kontrollmatning: Exportera-knappen ska synas: ' + JSON.stringify(m.vikter));
      assert.equal(m.abVikt, export_[1], `Hantera abonnemang har vikt ${m.abVikt}, ${export_[0]} ${export_[1]}`);
      assert.ok(!m.saknas, 'kontrollmatning: raden och Spara ska finnas');
      assert.doesNotMatch(m.yta, /255, 46, 99|146, 53, 237/, `knappen ar rosa eller lila: ${m.yta}`);
      assert.match(m.yta, /58, 50, 65/, `knappen ska ha --natt-knapp som Hems Ladda ner: ${m.yta}`);
      assert.ok(m.hojd >= minHojd && m.hojd >= m.sparaHojd, `knappen ar ${m.hojd} px hog — Spara ar ${m.sparaHojd}, kravet ${minHojd}`);
      assert.equal(m.radie, m.sparaRadie, 'samma radie som Spara');
    } finally { await context.close(); await rigg.stang() }
  });
}

// ---- Prov 7b · klicket forsoker igen ------------------------------------------------------------
// En knapp som bara visar ett felbesked vore samma dod knapp i ny dräkt. Kravet: klicket hamtar
// metadatan pa nytt, och kommer servern tillbaka galler de vanliga grindarna. Overifierad med
// flit — da stoppas klicket med verifieringsbeskedet i stallet for att navigera (PROVEN
// NAVIGERAR ALDRIG), och det beskedet kan bara komma om omforsoket lyckades.
test('klick nar metadatan saknades hamtar den igen och foljer sedan grindarna', { skip, timeout: 120000 }, async () => {
  const logg = [];
  const s = await studion({ verifierad: false, logg, fel: { 'GET /api/downloads/windows': NERE } });
  try {
    await tillVy(s.page, 'settings');
    const meta = () => logg.filter(r => /\/api\/downloads\/windows/.test(r.sokvag || r.url || r.path || '')).length;
    const fore = meta();
    assert.ok(fore >= 1, 'kontrollmatning: metadata ska ha hamtats en gang');
    s.svar['GET /api/downloads/windows'] = META;
    const k = await klickaUtanNavigering(s.page, '[data-desktop-nedladdning] [data-ladda-desktop]');
    assert.equal(k.stoppad, true);
    assert.equal(meta(), fore + 1, 'klicket ska ha hamtat metadatan pa nytt — exakt en gang');
    assert.match(k.besked, /[Vv]erifiera/, `efter omforsoket galler grindarna — fick "${k.besked}"`);
    const efter = await s.page.evaluate(() => {
      const k = document.querySelector('[data-desktop-nedladdning] [data-ladda-desktop]');
      return { forsok: k.hasAttribute('data-desktop-forsok'), inaktiv: k.getAttribute('aria-disabled') };
    });
    assert.equal(efter.forsok, false, 'nar servern svarat ar handlingen en vanlig lank igen');
    assert.equal(efter.inaktiv, null);
  } finally { await s.stang() }
});

// ---- Prov 8 · guiden lovar Desktop och maste kunna halla loftet ---------------------------------
test('guidens OBS-kort bar en riktig handling, inte bara ordet Desktop', { skip, timeout: 90000 }, async () => {
  const s = await studion();
  try {
    await tillVy(s.page, 'guide');
    const m = await s.page.evaluate(`(() => {
      const kort = [...document.querySelectorAll('#view .guide-feature')]
        .find(el => /OBS-koppling/.test(el.textContent));
      if (!kort) return { saknas: true };
      const h = kort.querySelector('[data-ladda-desktop]');
      // Guiden ar en lang sida — kortet ligger langt ner. Kravet ar att handlingen gar att na,
      // inte att den rakar ligga ovanfor vikningen.
      if (h) h.scrollIntoView({ block: 'center' });
      const s = h && getComputedStyle(h);
      return { handling: !!h, synlig: h ? (${SYNLIG})(h) : null,
        bakgrund: s && s.backgroundColor, display: s && s.display };
    })()`);
    assert.ok(!m.saknas, 'kontrollmatning: OBS-kortet ska finnas i guiden');
    assert.equal(m.handling, true,
      'kortet sager "Kraver VYRA Desktop" — da ska det ga att skaffa den harifran');
    assert.equal(m.synlig.ok, true, `handlingen syns inte (${m.synlig.skal})`);
    // Synlig racker inte. Forsta versionen av regeln hamnade i styles.css — landningssidans
    // stilmall, som studio.html inte laddar — och lanken renderades som en naken blaa
    // webblasarlank tvars over platsraden. Provet var gront hela tiden, for SYNLIG mater
    // geometri, inte utseende. Samma sort som §8: syns ar inte samma sak som ser ratt ut.
    assert.notEqual(m.bakgrund, 'rgba(0, 0, 0, 0)',
      'handlingen ar ostylad — bor regeln i en stilmall som studio.html faktiskt laddar?');
    assert.notEqual(m.display, 'inline',
      'en handling ska vara en knappyta, inte inline-text mitt i kortet');
  } finally { await s.stang() }
});

// ---- Prov 8b · den syns direkt efter inloggning -------------------------------------------------
// Davids beslut: raden i Installningar racker inte. Den som precis loggat in ska kunna hamta
// skrivbordsappen utan att leta i menyn — och det ar ocksa svaret pa varfor de tomma tillstanden
// INTE ska ha var sin nedladdningsknapp. En plats hogt upp, inte fem utspridda.
test('nedladdningen finns i sidhuvudet, synlig direkt efter inloggning', { skip, timeout: 90000 }, async () => {
  const s = await studion();
  try {
    const m = await s.page.evaluate(`(() => {
      const el = document.querySelector('header .head-actions [data-ladda-desktop]');
      if (!el) return { saknas: true };
      const s2 = getComputedStyle(el);
      return { text: el.textContent.replace(/\\s+/g, ' ').trim(), synlig: (${SYNLIG})(el),
        href: el.getAttribute('href'), bakgrund: s2.backgroundColor };
    })()`);
    assert.ok(!m.saknas,
      'ingen nedladdning i sidhuvudet — den som precis loggat in ska inte behova leta');
    assert.equal(m.synlig.ok, true, `den syns inte (${m.synlig.skal})`);
    assert.equal(m.href, '/api/downloads/windows', 'samma rutt som overallt annars');
    assert.match(m.text, /Desktop/i, `texten ska namna Desktop — fick "${m.text}"`);
    assert.notEqual(m.bakgrund, 'rgba(0, 0, 0, 0)', 'ostylad — bor regeln i ratt stilmall?');
  } finally { await s.stang() }
});

// Sidhuvudet ar tranger: Fargschema, Anslut TikTok och provperiodens nedrakning (#174) bor
// redan dar. En fjarde knapp far inte trycka ut nagon av dem ur fonstret.
test('sidhuvudets ovriga knappar ryms fortfarande', { skip, timeout: 90000 }, async () => {
  const s = await studion();
  try {
    const m = await s.page.evaluate(`(() => {
      const rad = document.querySelector('header .head-actions');
      if (!rad) return { saknas: true };
      return [...rad.children].filter(el => !el.hidden).map(el => ({
        namn: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 22) || el.id || el.tagName,
        synlig: (${SYNLIG})(el),
      }));
    })()`);
    assert.ok(!m.saknas, 'kontrollmatning: .head-actions ska finnas');
    const osynliga = m.filter(x => !x.synlig.ok).map(x => `${x.namn} (${x.synlig.skal})`);
    assert.deepEqual(osynliga, [], 'knappar som trangts ut ur sidhuvudet: ' + osynliga.join(', '));
  } finally { await s.stang() }
});

// ---- Prov 9 · mekanismen tal att vyn ritas om ---------------------------------------------------
test('handlingen fungerar aven pa noder som skapats efter sidladdningen', { skip, timeout: 90000 }, async () => {
  // Hela orsaken till att download-client.js inte gick att ateranvanda: den binder
  // querySelectorAll('.desktop-download') EN gang i sin IIFE. En delegerad lyssnare maste
  // klara en nod som skapats efter det — annars kan de tomma tillstanden aldrig bara
  // handlingen, och det ar hela poangen med nasta PR.
  const s = await studion({ verifierad: false });
  try {
    const m = await s.page.evaluate(async () => {
      const ny = document.createElement('a');
      ny.setAttribute('data-ladda-desktop', '');
      ny.setAttribute('href', '/api/downloads/windows');
      ny.textContent = 'Ladda ner';
      document.body.append(ny);
      const handelse = new MouseEvent('click', { bubbles: true, cancelable: true });
      ny.dispatchEvent(handelse);
      await new Promise(r => setTimeout(r, 500));
      const t = document.querySelector('.toast');
      ny.remove();
      return { stoppad: handelse.defaultPrevented, besked: t ? t.textContent.trim() : '' };
    });
    assert.equal(m.stoppad, true,
      'en nod som skapats efter laddningen maste ocksa na lyssnaren');
    assert.match(m.besked, /[Vv]erifiera/, `beskedet ska na fram — fick "${m.besked}"`);
  } finally { await s.stang() }
});

// ---- Prov 10 · inget av det har skriver till sessionen ------------------------------------------
test('nedladdningsvagen ror inte skrivmonopolet', { skip, timeout: 90000 }, async () => {
  const s = await studion({ verifierad: false });
  try {
    await tillVy(s.page, 'settings');
    const m = await s.page.evaluate(async () => {
      let skrivningar = 0;
      const inre = window.VyraSessionState.writeActive;
      window.VyraSessionState.writeActive = function () {
        skrivningar++; return inre.apply(this, arguments);
      };
      const el = document.querySelector('[data-ladda-desktop]');
      el && el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise(r => setTimeout(r, 500));
      window.VyraSessionState.writeActive = inre;
      return { skrivningar, fanns: !!el };
    });
    assert.equal(m.fanns, true, 'kontrollmatning: handlingen ska ha funnits och klickats');
    assert.equal(m.skrivningar, 0,
      'att ladda ner en app ar ingen layoutandring och far inte bli ett angra-steg');
  } finally { await s.stang() }
});

// ---- Prov 11 · metadata hamtas en gang ----------------------------------------------------------
test('metadata hamtas en gang och ateranvands', { skip, timeout: 120000 }, async () => {
  const logg = [];
  const s = await studion({ logg });
  try {
    for (let i = 0; i < 3; i++) { await tillVy(s.page, 'settings'); await tillVy(s.page, 'guide') }
    const anrop = logg.filter(r => /\/api\/downloads\/windows/.test(r.sokvag || r.url || r.path || ''));
    assert.ok(anrop.length >= 1, 'kontrollmatning: metadata ska ha hamtats minst en gang');
    assert.ok(anrop.length <= 2,
      `${anrop.length} anrop till nedladdningsmetadata — versionen andras inte mellan vybyten`);
  } finally { await s.stang() }
});

// ---- Prov 11 · butiken: nar servern bar en storeUrl pekar ALLT pa Microsoft Store ------------------
// Uppmatt 2026-09-03: den publicerade .exe-filen (v1.2.3) ar helt osignerad, och SmartScreen
// varnar for den pa varje dator. Store-paketet signeras av Microsoft. Nar produktionen far
// DESKTOP_STORE_URL ska knapparna darfor leda dit — utan grind, for butikssidan ar publik — och
// .exe-rutten ska sta kvar orord for den som inte har storeUrl (proven ovan).
const BUTIK = 'https://apps.microsoft.com/detail/9PPKZN2SCJM2';
const META_BUTIK = { status: 200, kropp: Object.assign({}, META.kropp, { storeUrl: BUTIK }) };

test('med storeUrl pekar raden, sidhuvudet och senare skapade handlingar pa Microsoft Store', { skip, timeout: 90000 }, async () => {
  // Overifierad med flit: .exe-grinden hade stoppat klicket. Butiken far den inte stoppa.
  const s = await studion({ verifierad: false, fel: { 'GET /api/downloads/windows': META_BUTIK } });
  try {
    await tillVy(s.page, 'settings');
    const m = await s.page.evaluate(async () => {
      const rad = document.querySelector('[data-desktop-nedladdning]');
      const knapp = rad && rad.querySelector('[data-ladda-desktop]');
      const huvud = document.querySelector('header .head-actions [data-ladda-desktop]');
      // En nod skapad EFTER laddningen, med 302-rutten som href — sa som guidens OBS-kort gor.
      const ny = document.createElement('a');
      ny.setAttribute('data-ladda-desktop', '');
      ny.setAttribute('href', '/api/downloads/windows');
      ny.textContent = 'Ladda ner';
      document.body.append(ny);
      await new Promise(r => setTimeout(r, 300));
      const handelse = new MouseEvent('click', { bubbles: true, cancelable: true });
      // Sidans lyssnare sitter pa document i bubbelfas och registrerades vid laddningen. En
      // lyssnare som registreras NU pa samma nod kor efter den — dar lases svaret av, och forst
      // DAREFTER stoppas klicket sa att provet inte navigerar. Ett preventDefault pa noden sjalv
      // hade kort i malfasen, fore document, och gjort matningen meningslos.
      const stoppadAvSidan = (() => {
        let stoppad = null;
        const koll = e => { stoppad = e.defaultPrevented; e.preventDefault() };
        document.addEventListener('click', koll, { once: true });
        ny.dispatchEvent(handelse);
        document.removeEventListener('click', koll);
        return stoppad;
      })();
      const ut = {
        radHref: knapp && knapp.getAttribute('href'),
        radText: knapp && knapp.textContent.trim(),
        radInaktiv: knapp && knapp.getAttribute('aria-disabled'),
        info: rad && (rad.querySelector('[data-desktop-info]') || {}).textContent,
        huvudHref: huvud && huvud.getAttribute('href'),
        huvudTitel: huvud && huvud.title,
        nyHref: ny.getAttribute('href'),
        stoppadAvSidan,
        toast: (document.querySelector('.toast') || {}).textContent || '',
      };
      ny.remove();
      return ut;
    });
    assert.equal(m.radHref, BUTIK, 'raden i Installningar ska leda till butiken');
    assert.match(m.radText, /Microsoft Store/, `knappen ska saga vart den leder — fick "${m.radText}"`);
    assert.equal(m.radInaktiv, null, 'butikslanken ar aktiv sa fort metadata kommit');
    assert.match(m.info, /Microsoft Store/, `versionsraden ska namna butiken — fick "${m.info}"`);
    assert.equal(m.huvudHref, BUTIK, 'sidhuvudets knapp ska leda till butiken');
    assert.match(m.huvudTitel, /Microsoft Store/, `verktygstipset ska namna butiken — fick "${m.huvudTitel}"`);
    assert.equal(m.nyHref, BUTIK, 'en handling skapad efter laddningen ska ocksa pekas om');
    assert.equal(m.stoppadAvSidan, false,
      `butikssidan ar publik — sidans lyssnare far inte stoppa klicket (toast: "${m.toast}")`);
  } finally { await s.stang() }
});

test('utan storeUrl ar ingenting ompekat — .exe-vagen ar exakt som forut', { skip, timeout: 90000 }, async () => {
  const s = await studion();
  try {
    await tillVy(s.page, 'settings');
    const m = await s.page.evaluate(() => [...document.querySelectorAll('[data-ladda-desktop]')]
      .map(el => ({ href: el.getAttribute('href'), butik: el.hasAttribute('data-butik') })));
    assert.ok(m.length >= 2, 'kontrollmatning: raden och sidhuvudet ska finnas');
    for (const el of m) {
      assert.equal(el.href, '/api/downloads/windows');
      assert.equal(el.butik, false);
    }
  } finally { await s.stang() }
});
