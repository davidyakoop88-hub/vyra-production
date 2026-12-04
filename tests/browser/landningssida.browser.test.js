'use strict';
// Landningssidan renodlad (Etapp 6C-mikro, PR 172).
//
// Beslut: Hero (med prisbadge) -> AGENCYPORTAL (dold tills en riktig annonsor finns) -> mini-sidfot.
//
// VARFOR SEKTIONERNA GAR BORT, inte gomms: tva av dem bar pastaenden som inte far sta kvar i
// kallkoden heller.
//
//   testimonials  tre PAHITTADE personer med citat, daribland "okade mina donationer med 40 %"
//   compare       jamforelsetabell mot BetterTok och TikFinity, med pastaenden jag inte kan verifiera
//
// Resten (features, how, pricing, faq, download) ar akta innehall, men beslutet ar en renodlad sida.
// Priset flyttar med till heron — det far inte forsvinna, och det ar det enda av innehallet som
// bar ett loften.
//
// TRE SAKER FICK INTE FORSVINNA MED SEKTIONERNA, och proven vaktar dem:
//   priset, med sin kvalificering
//   privacy.html och terms.html — de fanns BARA i den gamla sidfoten
//   support@vyralive.app — samma sak
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { servera } = require('../rigg/servera.js');
const { KONTRAST, SYNLIG } = require('../fixtures/synlighet.js');
const { FORBJUDNA_PASTAENDEN } = require('../fixtures/sprak-ordlista.js');

const ROT = path.join(__dirname, '..', '..');

const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

let browser, rigg;
let skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  rigg = await servera();
});
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang() });

async function sidan(vy = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport: vy });
  const page = await context.newPage();
  await page.goto(`${rigg.bas}/index.html`, { waitUntil: 'load' });
  await page.evaluate(() => new Promise(r => setTimeout(r, 600)));
  return { context, page };
}

const BORTTAGNA = ['features', 'how', 'compare', 'testimonials', 'pricing', 'faq', 'download'];

// ---- Prov 1 · prisbadgen finns i heron ---------------------------------------------------------
test('heron bar priset och dess kvalificering', { skip, timeout: 60000 }, async () => {
  const { context, page } = await sidan();
  try {
    const m = await page.evaluate(`(() => {
      const hero = document.querySelector('.hero');
      const badge = hero && hero.querySelector('[data-hero-pris]');
      if (!badge) return { saknas: true };
      const fin = badge.querySelector('.price-fineprint');
      return {
        text: badge.textContent.replace(/\\s+/g, ' ').trim(),
        finstilt: fin ? fin.textContent.replace(/\\s+/g, ' ').trim() : null,
        synlig: (${SYNLIG})(badge),
      };
    })()`);
    assert.ok(!m.saknas, '[data-hero-pris] saknas i heron');
    assert.equal(m.synlig.ok, true, `prisbadgen syns inte: ${m.synlig.skal}`);
    assert.match(m.text, /15 USD/, `badgen ska ange priset: "${m.text}"`);
    assert.match(m.text, /3 dagar/, `badgen ska ange provperioden: "${m.text}"`);
    assert.ok(m.finstilt, 'kvalificeringen ska ligga i .price-fineprint, som WCAG-vakten redan mater');
    assert.match(m.finstilt, /automatisk förnyelse/,
      `att abonnemanget fornyas av sig sjalvt maste sagas: "${m.finstilt}"`);
  } finally { await context.close() }
});

// ---- Prov 2 · prisbadgen ar lasbar --------------------------------------------------------------
test('prisbadgen klarar WCAG AA', { skip, timeout: 60000 }, async () => {
  const { context, page } = await sidan();
  try {
    const m = await page.evaluate(`(() => {
      const kontrast = ${KONTRAST};
      const badge = document.querySelector('[data-hero-pris]');
      return { pris: kontrast(badge.querySelector('[data-hero-pris-belopp]') || badge),
        fin: kontrast(badge.querySelector('.price-fineprint')) };
    })()`);
    assert.equal(m.pris.klararAA, true,
      `beloppet: ${m.pris.kvot}:1 mot ${m.pris.krav}:1 vid ${m.pris.px} px`);
    assert.equal(m.fin.klararAA, true,
      `finstilta: ${m.fin.kvot}:1 mot ${m.fin.krav}:1 vid ${m.fin.px} px`);
    assert.ok(m.fin.px >= 12, `finstilta ar ${m.fin.px} px`);
  } finally { await context.close() }
});

// ---- Prov 3 · sektionerna ar BORTA ur DOM ------------------------------------------------------
test('de sju sektionerna finns inte i DOM', { skip, timeout: 60000 }, async () => {
  const { context, page } = await sidan();
  try {
    const kvar = await page.evaluate(ider =>
      ider.filter(id => !!document.getElementById(id)), BORTTAGNA);
    assert.deepEqual(kvar, [],
      `sektionerna finns kvar: ${kvar.join(', ')}. Beslutet var borttagning, inte gomning — ` +
      'dolda pastaenden ar kvar i kallkoden och kan tandas igen av misstag.');
  } finally { await context.close() }
});

// ---- Prov 4 · AGENCYPORTAL ar dold, inte borta -------------------------------------------------
test('AGENCYPORTAL ligger kvar men dold', { skip, timeout: 60000 }, async () => {
  const { context, page } = await sidan();
  try {
    const m = await page.evaluate(`(() => {
      const sek = document.getElementById('premium');
      if (!sek) return { saknas: true };
      return { hidden: sek.hasAttribute('hidden'), synlig: (${SYNLIG})(sek) };
    })()`);
    assert.ok(!m.saknas, 'sektionen ska ligga kvar — den vantar pa en riktig annonsor');
    assert.equal(m.hidden, true, 'sektionen ska bara hidden-attributet');
    assert.equal(m.synlig.ok, false,
      'och den far inte synas: innehallet ar pahittade agencies tills en annonsor finns');
  } finally { await context.close() }
});

// ---- Prov 5 · mini-sidfoten bar det juridiska ---------------------------------------------------
test('mini-sidfoten bar integritetspolicy, villkor och kontakt', { skip, timeout: 60000 }, async () => {
  const { context, page } = await sidan();
  try {
    // En sidfot ligger langst ner. Att krava att den syns utan att man rullat vore att krava fel
    // sak. Rullningen sker i ett EGET anrop: sidan har scroll-behavior:smooth, sa en matning i
    // samma anrop laser rutan innan rullningen hunnit fram (uppmatt: y=1879 i ett 900px fonster).
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelector('[data-mini-sidfot]')?.scrollIntoView({ block: 'center' });
    });
    await page.evaluate(() => new Promise(r => setTimeout(r, 300)));
    const m = await page.evaluate(`(() => {
      const kontrast = ${KONTRAST};
      const fot = document.querySelector('[data-mini-sidfot]');
      if (!fot) return { saknas: true };
      const r = fot.getBoundingClientRect();
      return {
        hojd: Math.round(r.height),
        synlig: (${SYNLIG})(fot),
        lankar: [...fot.querySelectorAll('a[href]')].map(a => ({
          text: a.textContent.trim(), href: a.getAttribute('href'),
          kontrast: kontrast(a),
        })),
      };
    })()`);
    assert.ok(!m.saknas, '[data-mini-sidfot] saknas');
    assert.equal(m.synlig.ok, true, `sidfoten syns inte: ${m.synlig.skal}`);
    const mal = m.lankar.map(l => l.href);
    for (const kravd of ['privacy.html', 'terms.html', 'mailto:support@vyralive.app']) {
      assert.ok(mal.includes(kravd),
        `${kravd} saknas. Den fanns BARA i den gamla sidfoten — forsvinner den finns ingen vag ` +
        `till den fran landningssidan. Hittade: ${mal.join(', ')}`);
    }
    for (const l of m.lankar) {
      assert.equal(l.kontrast.klararAA, true,
        `"${l.text}" har kontrast ${l.kontrast.kvot}:1 mot kravet ${l.kontrast.krav}:1`);
    }
    assert.ok(m.hojd <= 64, `sidfoten ar ${m.hojd} px hog — den ska vara en rad, inte en sektion`);
  } finally { await context.close() }
});

// ---- Prov 6 · inga doda ankarlankar -------------------------------------------------------------
test('ingen navlank pekar pa nagot som inte finns', { skip, timeout: 60000 }, async () => {
  const { context, page } = await sidan();
  try {
    const doda = await page.evaluate(() =>
      [...document.querySelectorAll('a[href^="#"]')]
        .map(a => a.getAttribute('href'))
        .filter(h => h && h.length > 1 && !document.getElementById(h.slice(1)))
        .filter((v, i, l) => l.indexOf(v) === i));
    assert.deepEqual(doda, [],
      `doda ankare: ${doda.join(', ')}. En navpost som inte tar en nagonstans ar samma sorts ` +
      'lofte utan tackning som resten av arbetet stangt.');
  } finally { await context.close() }
});

// ---- Prov 7-8 · inga pahittade personer, inga konkurrentnamn -----------------------------------
test('inga pahittade personer nagonstans, inga konkurrentpastaenden i anvandarvand text',
  { skip: false }, () => {
  const { personer, konkurrenter, anvandarvandaFiler } = FORBJUDNA_PASTAENDEN;
  const brott = [];

  // De uppdiktade personerna har ingen legitim anvandning nagonstans — inte ens i en kommentar.
  const allaFiler = fs.readdirSync(ROT).filter(f => /\.(html|js|css)$/.test(f) && !/\.min\./.test(f));
  for (const fil of allaFiler) {
    const s = fs.readFileSync(path.join(ROT, fil), 'utf8');
    for (const ord of personer) if (s.includes(ord)) brott.push(`${fil}: ${ord} (uppdiktad person)`);
  }

  // Konkurrentnamnen forekommer legitimt i sex JS-filer som tekniska kommentarer. Det ar
  // PASTAENDENA mot en besokare som ska bort, inte kunskapen om marknaden.
  for (const fil of anvandarvandaFiler) {
    const full = path.join(ROT, fil);
    if (!fs.existsSync(full)) continue;
    const s = fs.readFileSync(full, 'utf8');
    for (const ord of konkurrenter) if (s.includes(ord)) brott.push(`${fil}: ${ord} (konkurrentpastaende)`);
  }

  assert.deepEqual(brott, [],
    'Uppdiktade personer och overifierbara pastaenden om namngivna konkurrenter ska inte kunna ' +
    'komma tillbaka:\n  ' + brott.join('\n  '));
});

// ---- Prov 9 · sidans ordning ---------------------------------------------------------------------
test('sidan har tre delar i ratt ordning', { skip, timeout: 60000 }, async () => {
  const { context, page } = await sidan();
  try {
    const m = await page.evaluate(() => {
      const namn = el => el ? (el.id || String(el.className).split(' ')[0]) : null;
      const delar = [...document.querySelectorAll('main > section, main > footer, body > footer')]
        .map(namn);
      return { delar, hero: !!document.querySelector('.hero') };
    });
    assert.ok(m.hero, 'heron ska finnas kvar');
    // Beslutet var tre delar; 0575522 (2026-09-20, "Visa veckans TikTok-event pa framsidan") lade
    // in en fjarde mellan heron och logotyperna. Den togs bort igen 2026-09-24 — kedjan bakom den
    // publicerade aldrig ett enda event. Ordningen lases i stallet for antalet, sa att en del som
    // byter plats eller en ny som smyger in syns i diffen.
    // 2026-10-20 (granskning F31/F32): "Från widget till OBS i tre steg" + provperiodens villkor
    // ligger direkt under heron, med avsikt — arbetsflödet ska synas före inloggning. Vaktas av
    // landning-floede-provperiod.browser.test.js.
    // 2026-11-05 (David): "Nytt i VYRA: Fan Level Up" — de sex hjärtmodellerna som videor — under
    // arbetsflödet. Vaktas av samma prov: en ny del syns här i diffen.
    // 2026-11-06 (David godkände OBS-provet): "Nytt i VYRA: Gift Campaign" — Fokus, Classic och Gåvoflöde
    // som videor inspelade i OBS — direkt under Fan Level Up.
    // 2026-11-09 (David: "fixa alla tre"): "Redo att få din LIVE att sticka ut?" med knappen "Skapa
    // konto — 3 dagar gratis" sist före sidfoten — efter exemplen fanns ingen knapp alls. Vaktas av
    // framsida-konto-yta.browser.test.js F34.
    // 2026-11-09 (David: "fixa bredden, visa fler widgetar" + "jag vill inte visa ut alla våra
    // widget så de inte blir kopierade"): "Över 150 widgetdesigner" efter Gift Campaign — familjerna
    // i sex grupper, som TEXT. Vaktas av provet nedan.
    // 2026-11-22 (startsidan, Webbdesignern): "Prova direkt · utan konto" direkt under heron, så att
    // en besökare kan skicka en gåva och se effekten före allt annat. "VYRA i korthet" och "Vanliga
    // frågor" före den sista knappen. Inloggningen flyttade till ett lager utanför <main>.
    // 2026-12-01 (David valde förslag 7, "jag gillar hur den är nu istället göra flera sidor längt ner"):
    // en kort sida. Hjälten bär både startbilden och "En kväll med VYRA", där telefonen följer med och
    // spelar upp kvällen med VYRA:s riktiga widgetar (vaktas av tests/browser/demo-lage.browser.test.js
    // och kvällsprovet nedan). Arbetsflödet till OBS är kvällens första steg. Pris, provperiodens
    // villkor och två frågor ligger i avslutningen (#pris). Prova-delen, Fan Level Up, Gift Campaign,
    // widgetlistan, faktaraden och frågelistan är borta — telefonen visar dem i stället.
    // 2026-12-02 (David godkände förslaget "start-l"): två avsnitt efter kvällen, med riktigt material.
    // #gaming visar studions egna temabilder (assets/spellayout/<tema>/forhandsvisning.webp) och
    // #kedja hur en gåva startar en Action, och Stream Deck-pluginets knappar.
    // 2026-12-03 (granskningen: slutet följde en mall): bilderna är skärmdumpar ur studion
    // (assets/startsida/). #gaming visar layoutvyn med temat lagt, #kedja actionen Galaxy och
    // valen för vad som startar ett Event (där Stream Deck står), och #kontot — nytt, före priset —
    // vad man ser efter registreringen. Ikonrutan för Stream Deck, den numrerade listan och de två
    // frågorna är borta; frågan om TikTok är en rad under villkoren.
    // 2026-12-04 (David, avatar-webbpaket): #avatar mellan #gaming och #kedja — avataren i stående
    // 9:16 med huvudklippet dans 3 + magdans och de separata klippen som knappar.
    assert.deepEqual(m.delar, ['hero', 'gaming', 'avatar', 'kedja', 'logos', 'premium', 'kontot', 'pris', 'mini-sidfot'],
      `sidans delar i ordning: ${m.delar.join(', ')}`);
  } finally { await context.close() }
});

// ---- Prov 10 · bredden utan designerna ----------------------------------------------------------
// David 2026-11-09: sidan visade två nyheter av ~170 designer, men han vill inte visa ut designerna
// "så de inte blir kopierade". Sektionen visar därför FAMILJERNA som text, i sex grupper — ingen
// bild, ingen video, ingen miniatyr, inget som går att kopiera av. Designerna finns i studion.
test('kvällen: tio steg som telefonen spelar upp, en widget i taget, och galleriet nås från sidfoten', { skip, timeout: 60000 }, async () => {
  // Ersätter widgetlistan (2026-11-09): i stället för en lista med namn visar telefonen VYRA:s riktiga
  // widgetar i en kväll som spelas upp medan man scrollar. Alla designer finns kvar i galleriet.
  const { context, page } = await sidan();
  try {
    const m = await page.evaluate(() => {
      // Stegen står sedan 2026-12-03 (fjärde varvet) i en egen rad efter rubriken: på telefon är raden
      // det man sveper i under telefonen. Sedan 2026-12-03 (widgetvalet) är det tio steg — ett per widget
      // efter 19:55 — i samma ordning som telefonen spelar dem, direkt efter rubriken.
      const steg = [...document.querySelectorAll('#kvallen + [data-steg-rad] > [data-steg]')];
      return {
        rubrik: (document.querySelector('#kvallen h2') || {}).textContent || '',
        steg: steg.map(s => [s.getAttribute('data-steg'), (s.querySelector('time') || {}).textContent]),
        synliga: steg.every(s => s.getBoundingClientRect().height > 0),
        galleri: !!document.querySelector('[data-mini-sidfot] a[href="galleri.html"]'),
        telefon: !!document.querySelector('.hero-mobil [data-telefon-ram]')
      };
    });
    assert.match(m.rubrik, /En kväll med VYRA/);
    assert.deepEqual(m.steg, [['obs', '19:55'], ['toplike', '20:02'], ['topgift', '20:14'], ['streak', '20:22'], ['paket', '20:30'],
      ['mvp', '20:35'], ['fl50', '20:41'], ['gifter', '20:52'], ['fan', '21:05'], ['guardian', '21:20']]);
    assert.ok(m.synliga, 'ett steg i kvällen syns inte');
    assert.ok(m.telefon, 'telefonen med demoläget saknas');
    assert.ok(m.galleri, 'galleriet går inte att nå från sidfoten');
  } finally { await context.close() }
});
