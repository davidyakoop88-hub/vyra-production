'use strict';
// GRANSKNINGEN 2026-10-17, steg 1: inloggningssidans YTA (index.html + styles.css).
//
// Tre fynd som bara går att mäta i en riktig motor. Ett prov per fynd, alla RÖDA FÖRST mot main.
//
//   F28  små klickytor: "Glömt lösenord?" ~14 px, butikslänken 16 px, sidfotens länkar ~15 px
//        (WCAG 2.2 · 2.5.8 målstorlek minst 24 × 24 px; på mobil 44 px för kortets knappar)
//   F29  10,5–12 px finstilt bar etiketter, hjälprader och förnyelsevillkoret
//   F30  registreringskortet låg över introduktionstexten, prisraden över kortet, och
//        illustrationen nuddade underrubriken
//
// Kortets beteende (flikar, tvåsteg, glömt) har egna prov i tests/framsida-konto-granskning.test.js.
// API:t är en attrapp via page.route — inga riktiga konton, ingen produktion.
const test = require('node:test'), assert = require('node:assert/strict');
const { servera } = require('../rigg/servera.js');
const { KONTRAST } = require('../fixtures/synlighet.js');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

let browser, rigg;
const skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  rigg = await servera();
});
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang() });

// reducedMotion: 'reduce' med flit — mobilens sväv och gåvobanan står då still, så mätningen
// gäller layouten och inte en bildruta i en animation.
async function sidan(vy) {
  const context = await browser.newContext({ viewport: vy, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.route('**/api/auth/**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ ok: true, csrfToken: 'prov', mfaRequired: true }),
  }));
  await page.goto(`${rigg.bas}/index.html`, { waitUntil: 'load' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => new Promise(r => setTimeout(r, 400)));
  return { context, page };
}

// Kortets fyra lägen, i samma ordning som en besökare når dem.
async function lage(page, namn) {
  // STARTSIDAN 2026-11-22: kortet bor i ett stängt lager. Öppna det som en besökare gör.
  // Vänta ut lagrets eget fokussteg (en bildruta efter öppningen) i stället för att gissa en tid:
  // kom bildrutan mitt i ifyllningen hoppade markören och lösenordet hamnade i e-posten
  // (tests/browser/login-slapp-in, "en SEN bildruta").
  if (await page.$('[data-konto-lager][hidden]')) {
    await page.click('[data-konto-oppna="login"]');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'loginEmail');
  }
  if (namn === 'register') await page.click('[data-login-flik="register"]');
  if (namn === 'forgot') await page.click('[data-login-glomt]');
  if (namn === 'mfa') {
    await page.fill('#loginEmail', 'prov@example.test');
    await page.fill('#loginPassword', 'provlosenord123');
    await page.click('[data-login] form button[type="submit"]');
    await page.waitForSelector('[data-login-mfa]:not([hidden])');
  }
  await page.evaluate(() => new Promise(r => setTimeout(r, 250)));
}

const YTA = `(sel) => [...document.querySelectorAll(sel)].filter(el => {
  for (let e = el; e; e = e.parentElement) if (e.hidden) return false;
  return getComputedStyle(el).display !== 'none';
}).map(el => { const r = el.getBoundingClientRect();
  return { text: el.textContent.trim().slice(0, 40), b: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 } })`;

test('F28 · viktiga länkar och knappar har minst 24 × 24 px klickyta, 44 px på mobil',
  { skip, timeout: 90000 }, async () => {
  const brott = [];
  for (const [vy, kort] of [[{ width: 1440, height: 900 }, 24], [{ width: 390, height: 844 }, 44]]) {
    for (const l of ['login', 'register', 'forgot', 'mfa']) {
      const { context, page } = await sidan(vy);
      try {
        // Butikslänken döljs tills servern svarat med en version — riggen har ingen server, så
        // den tänds här för att mätas som den ser ut i produktion.
        await page.evaluate(() => document.querySelectorAll('[data-hamta-desktop]').forEach(a => { a.hidden = false }));
        await lage(page, l);
        const mal = [
          ['[data-login-glomt]', kort], ['[data-login-tillbaka]', kort], ['[data-login-visa]', kort],
          ['[data-login-mfa-avbryt]', kort], ['[data-login-reserv]', kort],
          ['[data-login-flik]', kort],
          ['[data-hamta-desktop]', 24], ['[data-mini-sidfot] a', 24],
        ];
        for (const [sel, min] of mal) {
          for (const y of await page.evaluate(`(${YTA})(${JSON.stringify(sel)})`)) {
            if (y.h < min || y.b < 24) brott.push(`${vy.width}px ${l}: "${y.text}" ${y.b}×${y.h} px (krav ${min} px hög, 24 px bred)`);
          }
        }
      } finally { await context.close() }
    }
  }
  assert.deepEqual([...new Set(brott)], [], 'för små klickytor:\n  ' + [...new Set(brott)].join('\n  '));
});

test('F29 · etiketter, hjälprader och förnyelsevillkoret är läsbara',
  { skip, timeout: 90000 }, async () => {
  const brott = [];
  for (const vy of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const l of ['login', 'register', 'mfa']) {
      const { context, page } = await sidan(vy);
      try {
        await lage(page, l);
        const m = await page.evaluate(`(() => {
          const kontrast = ${KONTRAST};
          const ut = [];
          const synlig = el => { for (let e = el; e; e = e.parentElement) if (e.hidden) return false;
            const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 };
          // Varje element som självt bär text, i kortet och i prisraden.
          for (const rot of document.querySelectorAll('[data-login], [data-hero-pris]')) {
            for (const el of rot.querySelectorAll('*')) {
              if (!synlig(el) || el.matches('input, svg *, .login-dorr *')) continue;
              const egen = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);
              if (!egen) continue;
              const cs = getComputedStyle(el);
              ut.push({ text: el.textContent.trim().replace(/\\s+/g, ' ').slice(0, 50), px: parseFloat(cs.fontSize) });
            }
          }
          const fin = document.querySelector('.price-fineprint');
          return { ut, fin: fin ? { px: parseFloat(getComputedStyle(fin).fontSize), k: kontrast(fin) } : null };
        })()`);
        for (const t of m.ut) if (t.px < 13) brott.push(`${vy.width}px ${l}: ${t.px} px "${t.text}"`);
        assert.ok(m.fin, 'kontrollmätning: .price-fineprint saknas');
        // Förnyelsevillkoret är det enda som kvalificerar "3 dagar gratis" — det ska vara större än
        // resten av finstilten, inte lika litet.
        if (m.fin.px < 14) brott.push(`${vy.width}px: förnyelsevillkoret är ${m.fin.px} px (krav 14)`);
        if (!m.fin.k.klararAA) brott.push(`${vy.width}px: förnyelsevillkoret har kontrast ${m.fin.k.kvot}:1`);
      } finally { await context.close() }
    }
  }
  assert.deepEqual([...new Set(brott)], [], 'för liten text:\n  ' + [...new Set(brott)].join('\n  '));
});

// STARTSIDAN 2026-11-22: kortet flyttade ur hjälten till ett lager som Logga in öppnar, så det kan
// inte längre krocka med rubriken eller bilden — det ligger över dem med avsikt, som en ruta. Kvar
// av F30: hjältens egna delar har var sin yta (rubriken, underrubriken, erbjudandet och bilden), och
// den öppna rutan får plats i fönstret i alla fyra lägen, eller går att rulla till.
test('F30 · rubriken, underrubriken, erbjudandet och bilden har var sin yta, och rutan får plats i alla lägen',
  { skip, timeout: 180000 }, async () => {
  const brott = [];
  const vyer = [{ width: 1145, height: 720 }, { width: 1280, height: 800 }, { width: 1366, height: 768 },
    { width: 1440, height: 900 }, { width: 1920, height: 1080 }];
  for (const vy of vyer) {
    const { context, page } = await sidan(vy);
    try {
      const hjalte = await page.evaluate(() => {
        const ruta = el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } };
        const rader = el => { const rg = document.createRange(); rg.selectNodeContents(el);
          return [...rg.getClientRects()].filter(r => r.width > 2).map(r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })) };
        const krock = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
        const ut = [];
        const pris = ruta(document.querySelector('[data-hero-pris]'));
        const mobil = ruta(document.querySelector('.hero-mobil'));
        for (const [namn, sel] of [['rubriken', '.hero h1'], ['underrubriken', '.hero .lead']]) {
          if (rader(document.querySelector(sel)).some(r => krock(pris, r))) ut.push(`erbjudandet ligger över ${namn}`);
        }
        if (krock(pris, mobil)) ut.push('erbjudandet ligger över mobilbilden');
        // STARTSIDAN 2026-12-01 (David valde förslag 7): telefonen står BREDVID texten på datorn, inte
        // under den. Kravet blir att den aldrig ligger över rubriken eller underrubriken.
        for (const [namn, sel] of [['rubriken', '.hero h1'], ['underrubriken', '.hero .lead']]) {
          if (rader(document.querySelector(sel)).some(r => krock(mobil, r))) ut.push(`telefonen ligger över ${namn}`);
        }
        return ut;
      });
      for (const b of hjalte) brott.push(`${vy.width}×${vy.height}: ${b}`);
    } finally { await context.close() }
    for (const l of ['login', 'register', 'forgot', 'mfa']) {
      const { context, page } = await sidan(vy);
      try {
        await lage(page, l);
        const m = await page.evaluate(() => {
          const lager = document.querySelector('[data-konto-lager]');
          const r = document.querySelector('[data-login]').getBoundingClientRect();
          const ut = [];
          if (r.left < 0 || r.right > innerWidth) ut.push(`rutan går utanför fönstret i sidled (${Math.round(r.left)}–${Math.round(r.right)})`);
          const ryms = r.top >= 0 && r.bottom <= innerHeight;
          const rullar = lager.scrollHeight > lager.clientHeight && /auto|scroll/.test(getComputedStyle(lager).overflowY);
          if (!ryms && !rullar) ut.push(`rutan (y=${Math.round(r.top)}–${Math.round(r.bottom)}) får inte plats och går inte att rulla`);
          return ut;
        });
        for (const b of m) brott.push(`${vy.width}×${vy.height} ${l}: ${b}`);
      } finally { await context.close() }
    }
  }
  assert.deepEqual(brott, [], 'ytor som konkurrerar:\n  ' + brott.join('\n  '));
});

// GRANSKNINGEN 2026-11-09 (David: "fixa alla tre"): på en telefon var första skärmen rubrik och
// inloggningsformulär — produkten syntes inte. STARTSIDAN 2026-11-22: inloggningen ligger i ett
// stängt lager, och på telefon kommer knappen först och sedan bilden. Kravet står kvar: bilden är
// minst 200 px bred och BÖRJAR på första skärmen (knappen och villkoren står över den med avsikt),
// rubriken har telefonens storlek, och
// ingenting från inloggningen täcker produkten innan besökaren tryckt.
test('F33 · på telefon visar första skärmen produkten — bilden börjar på första skärmen, och inloggningen stängd',
  { skip, timeout: 120000 }, async () => {
  const brott = [];
  for (const vy of [{ width: 390, height: 844 }, { width: 360, height: 740 }, { width: 414, height: 896 }]) {
    const { context, page } = await sidan(vy);
    try {
      const m = await page.evaluate(() => {
        const r = sel => document.querySelector(sel).getBoundingClientRect();
        const bild = r('.hero-mobil'), knapp = r('.hero [data-prova-gratis]');
        const lager = document.querySelector('[data-konto-lager]');
        return { bildB: Math.round(bild.width), bildT: Math.round(bild.top), bildBotten: Math.round(bild.bottom),
          knappT: Math.round(knapp.top), lagerStangt: !lager || lager.hidden,
          h1: parseFloat(getComputedStyle(document.querySelector('.hero h1')).fontSize) };
      });
      const vid = `${vy.width}×${vy.height}`;
      if (m.bildB < 200) brott.push(`${vid}: bilden är ${m.bildB} px bred (minst 200)`);
      if (!m.lagerStangt) brott.push(`${vid}: inloggningen är öppen innan besökaren tryckt`);
      if (m.knappT >= m.bildT) brott.push(`${vid}: knappen (y=${m.knappT}) kommer efter bilden (y=${m.bildT})`);
      if (m.bildT >= vy.height) brott.push(`${vid}: bilden börjar på y=${m.bildT}, under första skärmen (${vy.height})`);
      if (m.h1 > 42) brott.push(`${vid}: rubriken är ${m.h1} px — datorns storlek, inte telefonens 42`);
    } finally { await context.close() }
  }
  assert.deepEqual(brott, [], 'första skärmen på telefon:\n  ' + brott.join('\n  '));
});

// DAVID 2026-12-03 ("fixa så de syns"): på iPhone 14 (390 × 664) började telefonen under första
// skärmen — man såg rubrik och text men aldrig en widget utan att rulla. Rubriken, knappen
// "Testa 3 dagar gratis" och telefonen med en widget ska stå på första skärmen.
// DAVID 2026-12-22 ("Stillbild tills tryck"): demon låste en strypt mobil i 1,2–1,6 s medan
// besökaren försökte trycka på knappen. På telefon visar den därför en stillbild av Top Like och
// laddar demon först vid tryck. Provet kräver nu: stillbildens topplista på första skärmen, ingen
// begäran från demoramen före trycket, och en widget som spelar efter trycket.
test('F33b · på 390 × 664 och 360 × 740 syns rubriken, Testa 3 dagar gratis och Top Like i telefonen; demon spelar efter tryck',
  { skip, timeout: 150000 }, async () => {
  const brott = [];
  for (const vy of [{ width: 390, height: 664 }, { width: 360, height: 740 }]) {
    const context = await browser.newContext({ viewport: vy, hasTouch: true });
    const page = await context.newPage();
    const vid = `${vy.width}×${vy.height}`;
    try {
      let demoAnrop = 0;
      page.on('request', r => { if (r.frame() !== page.mainFrame()) demoAnrop++; });
      await page.route(/tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
      await page.goto(`${rigg.bas}/index.html`, { waitUntil: 'load' });
      await page.waitForFunction(() => { const b = document.querySelector('[data-telefon-stillbild]'); return b && !b.hidden && b.complete && b.naturalWidth > 0; }, null, { timeout: 20000 });
      await page.waitForTimeout(1500);
      const m = await page.evaluate(() => {
        const r = s => document.querySelector(s).getBoundingClientRect();
        const b = r('[data-telefon-stillbild]');
        // Topplistan i stillbilden (assets/startsida/telefon-stillbild-*.webp) slutar vid 65 % av bildens höjd.
        return { y: scrollY, h1: Math.round(r('.hero h1').bottom), knapp: Math.round(r('.hero [data-prova-gratis]').bottom),
          bildT: Math.round(r('.hero-mobil').top), bildB: Math.round(r('.hero-mobil').width),
          lista: Math.round(b.top + b.height * 0.65), live: document.querySelector('[data-telefon-status]').textContent };
      });
      if (m.y !== 0) brott.push(`${vid}: sidan rullade av sig själv (${m.y})`);
      if (m.h1 > vy.height) brott.push(`${vid}: rubriken slutar på y=${m.h1}, under första skärmen`);
      if (m.knapp > vy.height) brott.push(`${vid}: Testa 3 dagar gratis slutar på y=${m.knapp}, under första skärmen`);
      if (m.bildB < 200) brott.push(`${vid}: telefonen är ${m.bildB} px bred (minst 200)`);
      if (m.lista > vy.height) brott.push(`${vid}: topplistan i stillbilden slutar på y=${m.lista}, under första skärmen`);
      if (!/LIVE/.test(m.live)) brott.push(`${vid}: telefonen står "${m.live}" i stället för LIVE med stillbilden`);
      if (demoAnrop) brott.push(`${vid}: demoramen gjorde ${demoAnrop} anrop före trycket`);

      await page.tap('.hero-mobil');
      const spelar = await page.waitForFunction(() => {
        const ram = document.querySelector('[data-telefon-ram]'), d = ram.contentDocument;
        return !!(d && [...d.querySelectorAll('.canvas > .widget')].find(x => x.getClientRects().length && getComputedStyle(x).display !== 'none' && +getComputedStyle(x).opacity > 0.5));
      }, null, { timeout: 60000, polling: 200 }).then(() => true, () => false);
      if (!spelar) brott.push(`${vid}: ingen widget spelar i telefonen efter trycket`);
    } finally { await context.close() }
  }
  assert.deepEqual(brott, [], 'första skärmen på telefon:\n  ' + brott.join('\n  '));
});

// DAVID 2026-12-03: sidhuvudet på telefon har loggan och en menyknapp som öppnar samma länkar som
// på dator (Widgetar, Gaming, Action & Event, Pris), med tumvänliga träffytor. Logga in är orörd.
test('F33c · menyn på telefon: samma länkar som på dator, tumvänliga, och den stänger sig', { skip, timeout: 120000 }, async () => {
  const dator = await sidan({ width: 1440, height: 900 });
  let lankarDator;
  try {
    lankarDator = await dator.page.evaluate(() => [...document.querySelectorAll('.natt-nav a')].filter(a => a.getClientRects().length).map(a => [a.getAttribute('href'), a.textContent]));
    assert.deepEqual(lankarDator.map(l => l[0]), ['#kvallen', '#gaming', '#kedja', '#pris']);
    assert.equal(await dator.page.locator('[data-natt-meny]').isVisible(), false, 'menyknappen syns på dator');
  } finally { await dator.context.close() }

  for (const vy of [{ width: 390, height: 664 }, { width: 360, height: 740 }]) {
    const { context, page } = await sidan(vy);
    const vid = `${vy.width}×${vy.height}`;
    try {
      const knapp = page.locator('[data-natt-meny]');
      assert.ok(await knapp.isVisible(), `${vid}: menyknappen syns inte`);
      assert.ok(await page.locator('.natt-logga img').isVisible(), `${vid}: loggan syns inte i sidhuvudet`);
      assert.ok(await page.locator('.natt-topp .topp-logga-in').isVisible(), `${vid}: Logga in syns inte i sidhuvudet`);
      const kb = await knapp.boundingBox();
      assert.ok(kb.width >= 44 && kb.height >= 44, `${vid}: menyknappen är ${kb.width} × ${kb.height} px`);
      assert.equal(await knapp.getAttribute('aria-expanded'), 'false');
      assert.equal(await page.locator('#natt-meny a').first().isVisible(), false, `${vid}: länkarna syns innan menyn öppnats`);

      const ikon = () => page.evaluate(() => ({ streck: !!document.querySelector('.natt-meny-streck').getClientRects().length,
        kryss: !!document.querySelector('.natt-meny-kryss').getClientRects().length }));
      assert.deepEqual(await ikon(), { streck: true, kryss: false }, `${vid}: stängd meny ska visa tre streck`);
      await knapp.click();
      assert.equal(await knapp.getAttribute('aria-expanded'), 'true');
      // Öppen meny: knappen blir ett kryss (trettonde varvet).
      assert.deepEqual(await ikon(), { streck: false, kryss: true }, `${vid}: öppen meny ska visa ett kryss`);
      const m = await page.evaluate(() => ({
        lankar: [...document.querySelectorAll('#natt-meny a')].filter(a => a.getClientRects().length).map(a => {
          const b = a.getBoundingClientRect(); return { href: a.getAttribute('href'), text: a.textContent, h: b.height, w: b.width, inne: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth };
        }),
        sprak: [...document.querySelectorAll('#natt-meny [data-sprakval] button')].filter(b => b.getClientRects().length).map(b => b.getBoundingClientRect().height)
      }));
      assert.deepEqual(m.lankar.map(l => [l.href, l.text]), lankarDator, `${vid}: menyn har andra länkar än datorns`);
      for (const l of m.lankar) {
        assert.ok(l.h >= 44 && l.w >= 200, `${vid}: "${l.text}" är ${l.w} × ${l.h} px — för litet för en tumme`);
        assert.ok(l.inne, `${vid}: "${l.text}" står utanför skärmen`);
      }
      assert.equal(m.sprak.length, 1, `${vid}: språkknappen saknas i menyn, eller listan står öppen`);
      assert.ok(m.sprak.every(h => h >= 44), `${vid}: språkknappen är ${m.sprak.join(' och ')} px hög`);

      // Esc stänger och lämnar markören på knappen.
      await page.keyboard.press('Escape');
      assert.equal(await knapp.getAttribute('aria-expanded'), 'false', `${vid}: Esc stängde inte menyn`);
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-natt-meny')), true);
      // Ett tryck på en länk tar en dit och stänger menyn.
      await knapp.click();
      await page.click('#natt-meny a[href="#pris"]');
      // Sidan rullar mjukt (styles.css scroll-behavior): vänta tills Pris står still.
      await page.waitForFunction(() => Math.abs(document.querySelector('#pris').getBoundingClientRect().top) < 80, null, { timeout: 8000, polling: 100 }).catch(() => {});
      const efter = await page.evaluate(() => ({ oppen: document.querySelector('[data-natt-meny]').getAttribute('aria-expanded'), hash: location.hash,
        pris: Math.round(document.querySelector('#pris').getBoundingClientRect().top) }));
      assert.equal(efter.oppen, 'false', `${vid}: menyn stod kvar efter ett tryck på Pris`);
      assert.equal(efter.hash, '#pris');
      assert.ok(Math.abs(efter.pris) < 80, `${vid}: Pris står på y=${efter.pris} efter trycket`);
      // Logga in öppnar fortfarande inloggningen.
      await page.evaluate(() => scrollTo(0, 0));
      await page.click('.natt-topp .topp-logga-in');
      await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'loginEmail', null, { timeout: 5000 });
    } finally { await context.close() }
  }
});

// GRANSKNINGEN 2026-11-09: sidans enda stora knapp var "Logga in" — "Skapa konto" en flik bredvid,
// "3 dagar gratis" bara text, och efter exemplen längst ner fanns ingen knapp alls. Två knappar
// "Skapa konto — 3 dagar gratis" (prisrutan och sidans slut) går genom SAMMA kort: de byter till
// fliken Skapa konto, tar kortet i bild och lägger markören i första fältet. Inget nytt flöde.
// STARTSIDAN 2026-11-22: knapparna heter "Testa 3 dagar gratis" och öppnar kontolagret på fliken
// Skapa konto — samma kort, samma flöde.
test('F34 · "Testa 3 dagar gratis" i erbjudandet och längst ner leder till registreringen',
  { skip, timeout: 120000 }, async () => {
  for (const vy of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const vilken of ['forsta', 'sista']) {
      const { context, page } = await sidan(vy);
      try {
        const knappar = await page.$$('[data-prova-gratis]');
        assert.ok(knappar.length >= 2, `${vy.width}: ${knappar.length} knappar — en i prisrutan och en längst ner`);
        assert.ok(await page.$('[data-hero-pris] [data-prova-gratis]'), 'prisrutan saknar knappen');
        // Den första SYNLIGA: på telefon står knappen i heron, inte i sidhuvudet (David 2026-12-03).
        const synliga = [];
        for (const k of knappar) if (await k.isVisible()) synliga.push(k);
        const knapp = vilken === 'forsta' ? synliga[0] : knappar[knappar.length - 1];
        await knapp.scrollIntoViewIfNeeded();
        assert.match(await knapp.innerText(), /3 dagar gratis/);
        await knapp.click();
        await page.waitForTimeout(700);
        const m = await page.evaluate(() => {
          const kort = document.querySelector('[data-login]').getBoundingClientRect();
          return {
            flik: document.querySelector('[data-login-flik="register"]').getAttribute('aria-selected'),
            fokus: document.activeElement && document.activeElement.id,
            kortSyns: kort.top < innerHeight && kort.bottom > 0,
          };
        });
        const vid = `${vy.width} ${vilken}`;
        assert.equal(m.flik, 'true', `${vid}: fliken Skapa konto valdes inte`);
        assert.equal(m.fokus, 'loginName', `${vid}: markören står i ${m.fokus}, inte i första fältet`);
        assert.ok(m.kortSyns, `${vid}: kortet syns inte efter klicket`);
      } finally { await context.close() }
    }
  }
});
