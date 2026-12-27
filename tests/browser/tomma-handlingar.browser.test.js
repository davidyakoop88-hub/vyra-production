'use strict';
// Etapp 6E: de tomma tillstanden fick en rost i Etapp 4 men aldrig hander.
//
// Uppmatt 2026-08-09, fore det har arbetet: tolv tillstand bar data-tom, ETT av dem hade en
// handling (automatik-scenlank). Resten sa "Skapa den forsta", "Lagg till en", "Anslut TikTok
// LIVE" utan att nagot gick att klicka pa.
//
// Fas A matte i korande app att varje mekanism finns OCH ar synlig i samma vy som sitt tomma
// tillstand, sa ingen ny knapp behover uppfinnas - de befintliga ska bara na fram dit ogat ar.
//
// HANDLINGEN AR ETT SYSKON till [data-tom]-noden, aldrig ett barn: rostprovet i
// tomma-tillstand.browser.test.js jamfor nodens textContent EXAKT mot fixturen, och en knapp
// inuti noden hade fallt det. Provet nedan vaktar bade det och att handlingen fungerar.
const test = require('node:test'), assert = require('node:assert/strict');
const { servera } = require('../rigg/servera.js');
// NABAR, inte SYNLIG: Automatik-vyn ar 2763 px hog och tillstanden ligger langt ner. Kravet ar
// att handlingen gar att na, inte att den rakar ligga ovanfor vikningen. Se fixturens kommentar
// - det har ar tredje gangen samma matning behovts, sa den bor numera dar.
const { NABAR } = require('../fixtures/synlighet.js');
const { TOMMA, PER_VY } = require('../fixtures/tomma-tillstand.js');

const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

let browser;
let skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
});
test.after(async () => { if (browser) await browser.close() });

// Vilken vy varje nyckel bor i, harlett ur PER_VY sa listan aldrig kan sara sig fran fixturen.
const VY_FOR = {};
for (const [vy, nycklar] of Object.entries(PER_VY)) for (const n of nycklar) VY_FOR[n] = vy;

const MED_HANDLING = Object.entries(TOMMA).filter(([, d]) => d.handling);

async function oppnaStudio() {
  const rigg = await servera();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  // 90 s: den lokala riggen laddar studio.html pa 15-25 s (121 forfragningar mot en
  // enkeltradad filserver). Uppmatt 2026-08-09 - CI ar snabbare, taket ar for marginalen.
  await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 90000 });
  await page.evaluate(() => new Promise(r => setTimeout(r, 3200)));
  return { rigg, context, page, stang: async () => { await context.close(); await rigg.stang() } };
}

async function tillVy(page, vy) {
  const traffade = await page.evaluate(v => {
    const knapp = document.querySelector(`aside [data-view="${v}"], aside [data-extra="${v}"]`);
    // Händelser har ingen menyknapp sedan 2026-12-27; vyn nås inifrån Action & Event.
    if (!knapp && v === 'events') { go(v); return true; }
    if (!knapp) return false;
    knapp.click();
    return true;
  }, vy);
  assert.equal(traffade, true, `kontrollmatning: sidonavigeringen har ingen "${vy}"`);
  await page.waitForTimeout(1600);
}

// Vyer med flikar: tillstandet kan bo pa en annan flik an den som ar aktiv nar vyn oppnas. TTS-vyn
// fick riktiga flikar 2026-09-23 och tittarreglerna hamnade pa den andra — utan det har klicket
// matte proven en pane med noll hojd och rapporterade en fungerande knapp som onabar.
async function oppnaFlik(page, nyckel) {
  const flik = TOMMA[nyckel] && TOMMA[nyckel].flik;
  if (!flik) return;
  const traffad = await page.evaluate(f => {
    const knapp = document.querySelector(`#view ${f}`);
    if (!knapp) return false;
    knapp.click();
    return true;
  }, flik);
  assert.equal(traffad, true, `kontrollmatning: fliken ${flik} finns inte for ${nyckel}`);
  await page.waitForTimeout(600);
}

// Vissa hjälpfunktioner hör hemma under Avancerat. När ett prov kontrollerar ett tomt tillstånd
// där ska det öppna samma yta som streamern öppnar med ett klick, innan synlighet mäts. Det är
// inte en genväg: en hopfälld detalj är avsiktligt dold i huvudflödet, men måste vara nåbar.
async function oppnaNarmasteDetalj(page, nyckel) {
  const oppnade = await page.evaluate(n => {
    const tom = document.querySelector(`[data-tom="${n}"]`);
    const detalj = tom?.closest('details');
    if (!detalj) return false;
    detalj.open = true;
    return true;
  }, nyckel);
  if (oppnade) await page.waitForTimeout(250);
}

// ---- Prov 1 - varje deklarerad handling finns, syns och ar ett syskon --------------------------
test('varje tomt tillstand med handling bar den som synligt syskon', { skip, timeout: 300000 }, async () => {
  const s = await oppnaStudio();
  try {
    const fel = [];
    for (const [nyckel, def] of MED_HANDLING) {
      const vy = VY_FOR[nyckel];
      assert.ok(vy, `${nyckel} saknas i PER_VY - fixturen ar osammanhangande`);
      await tillVy(s.page, vy);
      await oppnaFlik(s.page, nyckel);
      await oppnaNarmasteDetalj(s.page, nyckel);
      const m = await s.page.evaluate(`(() => {
        const tom = document.querySelector('[data-tom="${nyckel}"]');
        if (!tom) return { tomtSaknas: true };
        const inuti = tom.querySelector('[data-tom-handling]');
        const syskon = tom.parentElement &&
          [...tom.parentElement.children].find(el => el !== tom && el.matches('[data-tom-handling]'));
        if (!syskon) return { handlingSaknas: true, barnIStallet: !!inuti };
        return { mal: syskon.getAttribute('data-tom-handling'),
          etikett: syskon.textContent.replace(/\\s+/g, ' ').trim(),
          synlig: (${NABAR})(syskon), barnIStallet: !!inuti };
      })()`);

      if (m.tomtSaknas) { fel.push(`${nyckel}: det tomma tillstandet visas inte i vyn ${vy}`); continue }
      if (m.handlingSaknas) {
        fel.push(`${nyckel}: ingen handling` + (m.barnIStallet
          ? ' som syskon - den ligger INUTI [data-tom] och faller rostprovet' : ''));
        continue;
      }
      if (m.barnIStallet) fel.push(`${nyckel}: handling inuti [data-tom] - rostprovet kommer falla`);
      if (m.mal !== def.handling.mal) fel.push(`${nyckel}: pekar pa "${m.mal}", fixturen sager "${def.handling.mal}"`);
      if (m.etikett !== def.handling.etikett) fel.push(`${nyckel}: sager "${m.etikett}", fixturen sager "${def.handling.etikett}"`);
      if (!m.synlig.ok) fel.push(`${nyckel}: handlingen gar inte att na (${m.synlig.skal})`);
    }
    assert.deepEqual(fel, [], 'tomma tillstand utan fungerande handling:\n  ' + fel.join('\n  '));
  } finally { await s.stang() }
});

// ---- Prov 2 - malet finns och ar natt ----------------------------------------------------------
// En handling som pekar pa en selektor som inte finns i vyn ar en dod knapp - samma sort som de
// fyra doda panelkontrollerna i Gift Fireworks (PR #94).
test('varje handlings mal finns och gar att na i samma vy', { skip, timeout: 300000 }, async () => {
  const s = await oppnaStudio();
  try {
    const fel = [];
    for (const [nyckel, def] of MED_HANDLING) {
      await tillVy(s.page, VY_FOR[nyckel]);
      await oppnaFlik(s.page, nyckel);
      await oppnaNarmasteDetalj(s.page, nyckel);
      const m = await s.page.evaluate(`(() => {
        const mal = document.querySelector('${def.handling.mal}');
        if (!mal) return { saknas: true };
        return { synlig: (${NABAR})(mal) };
      })()`);
      if (m.saknas) { fel.push(`${nyckel}: malet ${def.handling.mal} finns inte i vyn`); continue }
      if (!m.synlig.ok) fel.push(`${nyckel}: malet ${def.handling.mal} gar inte att na (${m.synlig.skal})`);
    }
    assert.deepEqual(fel, [], 'handlingar som pekar pa ingenting:\n  ' + fel.join('\n  '));
  } finally { await s.stang() }
});

// ---- Prov 3 - klicket gor samma sak som malet --------------------------------------------------
test('klick pa handlingen utloser malet', { skip, timeout: 300000 }, async () => {
  const s = await oppnaStudio();
  try {
    const fel = [];
    for (const [nyckel, def] of MED_HANDLING) {
      await tillVy(s.page, VY_FOR[nyckel]);
      await oppnaFlik(s.page, nyckel);
      await oppnaNarmasteDetalj(s.page, nyckel);
      const m = await s.page.evaluate(`(async () => {
        const mal = document.querySelector('${def.handling.mal}');
        const tom = document.querySelector('[data-tom="${nyckel}"]');
        const knapp = tom && tom.parentElement &&
          [...tom.parentElement.children].find(el => el !== tom && el.matches('[data-tom-handling]'));
        if (!mal || !knapp) return { saknas: true };
        // Raknar klick PA MALET i stallet for att gissa vad malet gor. Vad knappen oppnar ar
        // malets ensak - det enda vi vaktar ar att den verkligen trycker pa den.
        let traffar = 0;
        const lyssnare = () => { traffar++ };
        mal.addEventListener('click', lyssnare);
        knapp.click();
        await new Promise(r => setTimeout(r, 350));
        mal.removeEventListener('click', lyssnare);
        return { traffar };
      })()`);
      if (m.saknas) { fel.push(`${nyckel}: handling eller mal saknas`); continue }
      if (m.traffar !== 1) fel.push(`${nyckel}: malet klickades ${m.traffar} ggr, forvantat 1`);
      // Stang det som eventuellt oppnades sa nasta varv startar rent.
      await s.page.keyboard.press('Escape').catch(() => {});
      await s.page.waitForTimeout(250);
    }
    assert.deepEqual(fel, [], 'handlingar som inte utloser sitt mal:\n  ' + fel.join('\n  '));
  } finally { await s.stang() }
});

// ---- Prov 4 - rosten ar orord ------------------------------------------------------------------
// Hela skalet att handlingen ar ett syskon. Provet duplicerar rostprovets krav med flit: om en
// framtida andring flyttar in knappen i noden ska DET har provet saga varfor.
test('handlingen andrar inte det tomma tillstandets text', { skip, timeout: 300000 }, async () => {
  const s = await oppnaStudio();
  try {
    const fel = [];
    for (const [nyckel, def] of MED_HANDLING) {
      await tillVy(s.page, VY_FOR[nyckel]);
      await oppnaFlik(s.page, nyckel);
      await oppnaNarmasteDetalj(s.page, nyckel);
      const text = await s.page.evaluate(n => {
        const el = document.querySelector(`[data-tom="${n}"]`);
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
      }, nyckel);
      if (text === null) { fel.push(`${nyckel}: saknas`); continue }
      if (text !== def.text) fel.push(`${nyckel}: "${text.slice(0, 80)}" - inte fixturens rost`);
    }
    assert.deepEqual(fel, [], 'roster som andrats av sin handling:\n  ' + fel.join('\n  '));
  } finally { await s.stang() }
});

// ---- Prov 5 - inga odeklarerade handlingar -----------------------------------------------------
// Vakten at andra hallet: en knapp som dykt upp utan att sta i fixturen ar en rost ingen beslutat.
test('ingen handling finns utan att vara deklarerad i fixturen', { skip, timeout: 300000 }, async () => {
  const s = await oppnaStudio();
  try {
    const odeklarerade = [];
    for (const [vy, nycklar] of Object.entries(PER_VY)) {
      await tillVy(s.page, vy);
      // Flikarna oppnas en i taget; knapparna injiceras per synlig [data-tom], sa en pane som
      // aldrig visats bidrar med noll och vakten hade missat en odeklarerad knapp dar.
      for (const n of nycklar) await oppnaFlik(s.page, n);
      const funna = await s.page.evaluate(() =>
        [...document.querySelectorAll('#view [data-tom-handling]')].map(el => {
          const syskon = el.parentElement &&
            [...el.parentElement.children].find(x => x.matches('[data-tom]'));
          return syskon ? syskon.getAttribute('data-tom') : '(utan tomt tillstand bredvid)';
        }));
      for (const n of funna) if (!TOMMA[n] || !TOMMA[n].handling) odeklarerade.push(`${vy}/${n}`);
    }
    assert.deepEqual(odeklarerade, [],
      'handlingar utan post i fixturen: ' + odeklarerade.join(', '));
  } finally { await s.stang() }
});

// ---- Prov 6 - en knapp per tomlage (Davids beslut 2026-12-03) ----------------------------------
// Actions-tomlaget bar tre knappar for samma sak ("+ Skapa Action", "Skapa din forsta Action",
// "Borja med ett startpaket") och Events tva. Beslutet: EN tydlig Skapa-knapp. Provet ersatter
// Prov 1-3 for de har tva nycklarna och ar lika strangt: knappen maste finnas, ga att na, bara
// fixturens etikett och vara den ENDA synliga knappen i kortet — och ingen [data-tom-handling]
// far ritas bredvid. Att en dubblett smyger tillbaka ar precis det provet ska fanga.
const MED_EN_KNAPP = Object.entries(TOMMA).filter(([, d]) => d.enKnapp);

test('tomlagen med en egen Skapa-knapp har exakt en knapp, och den gar att na', { skip, timeout: 300000 }, async () => {
  assert.ok(MED_EN_KNAPP.length >= 2, 'kontrollmatning: fixturen ska deklarera Actions och Events med enKnapp');
  const s = await oppnaStudio();
  try {
    const fel = [];
    for (const [nyckel, def] of MED_EN_KNAPP) {
      assert.ok(!def.handling, `${nyckel}: 'handling' och 'enKnapp' utesluter varandra`);
      await tillVy(s.page, VY_FOR[nyckel]);
      const m = await s.page.evaluate(`(() => {
        const tom = document.querySelector('[data-tom="${nyckel}"]');
        if (!tom) return { tomtSaknas: true };
        const kort = tom.closest('${def.enKnapp.kort}');
        if (!kort) return { kortSaknas: true };
        const mal = kort.querySelector('${def.enKnapp.mal}');
        const syns = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' };
        const knappar = [...kort.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"]')]
          .filter(syns).map(el => el.textContent.replace(/\\s+/g, ' ').trim() || el.value || el.id);
        return { malSaknas: !mal, etikett: mal ? mal.textContent.replace(/\\s+/g, ' ').trim() : '',
          synlig: mal ? (${NABAR})(mal) : null, knappar,
          tomHandling: kort.querySelectorAll('[data-tom-handling]').length };
      })()`);
      if (m.tomtSaknas) { fel.push(`${nyckel}: det tomma tillstandet visas inte`); continue }
      if (m.kortSaknas) { fel.push(`${nyckel}: ligger inte i ${def.enKnapp.kort}`); continue }
      if (m.malSaknas) { fel.push(`${nyckel}: ${def.enKnapp.mal} finns inte i kortet`); continue }
      if (m.etikett !== def.enKnapp.etikett) fel.push(`${nyckel}: knappen sager "${m.etikett}", fixturen "${def.enKnapp.etikett}"`);
      if (!m.synlig.ok) fel.push(`${nyckel}: knappen gar inte att na (${m.synlig.skal})`);
      if (m.tomHandling) fel.push(`${nyckel}: ${m.tomHandling} [data-tom-handling] ritad bredvid - en andra knapp for samma sak`);
      if (m.knappar.length !== 1) fel.push(`${nyckel}: ${m.knappar.length} synliga knappar i kortet, beslutet ar en: ${JSON.stringify(m.knappar)}`);
    }
    assert.deepEqual(fel, [], 'tomlagen bryter mot en-knapp-beslutet:\n  ' + fel.join('\n  '));
  } finally { await s.stang() }
});

// ---- Prov 7 - startpaketet nas via en textlank i tomlaget ---------------------------------------
// Startpaketet forsvann inte — det blev en lank. Provet kraver att den ar en <a> (inte en
// knapp), gar att na, bar fixturens etikett och att ett klick oppnar paketdialogen utan att
// navigera bort fran sidan.
const MED_LANK = Object.entries(TOMMA).filter(([, d]) => d.lank);

test('startpaketet nas via en textlank som oppnar dialogen', { skip, timeout: 300000 }, async () => {
  assert.ok(MED_LANK.length >= 1, 'kontrollmatning: fixturen ska deklarera startpaketets lank');
  const s = await oppnaStudio();
  try {
    const fel = [];
    for (const [nyckel, def] of MED_LANK) {
      await tillVy(s.page, VY_FOR[nyckel]);
      const fore = await s.page.evaluate(() => location.href);
      const m = await s.page.evaluate(`(async () => {
        const tom = document.querySelector('[data-tom="${nyckel}"]');
        const lankar = tom ? [...tom.parentElement.querySelectorAll('${def.lank.valjare}')] : [];
        if (lankar.length !== 1) return { antal: lankar.length };
        const a = lankar[0];
        const r = { antal: 1, tagg: a.tagName, href: a.getAttribute('href'),
          etikett: a.textContent.replace(/\\s+/g, ' ').trim(), synlig: (${NABAR})(a) };
        const h = new MouseEvent('click', { bubbles: true, cancelable: true });
        a.dispatchEvent(h);
        await new Promise(res => setTimeout(res, 350));
        r.stoppad = h.defaultPrevented;
        r.dialog = document.querySelectorAll('${def.lank.oppnar}').length;
        return r;
      })()`);
      const efter = await s.page.evaluate(() => location.href);
      if (m.antal !== 1) { fel.push(`${nyckel}: ${m.antal} startpaketlankar i tomlaget, forvantat 1`); continue }
      if (m.tagg !== 'A' || !m.href) fel.push(`${nyckel}: startpaketet ar <${m.tagg}> href=${m.href} - beslutet ar en textlank`);
      if (m.etikett !== def.lank.etikett) fel.push(`${nyckel}: lanken sager "${m.etikett}", fixturen "${def.lank.etikett}"`);
      if (!m.synlig.ok) fel.push(`${nyckel}: lanken gar inte att na (${m.synlig.skal})`);
      if (!m.stoppad) fel.push(`${nyckel}: klicket stoppades inte - lanken hade navigerat`);
      if (efter !== fore) fel.push(`${nyckel}: sidan bytte adress (${fore} -> ${efter})`);
      if (m.dialog < 1) fel.push(`${nyckel}: klicket oppnade ingen paketdialog (${def.lank.oppnar})`);
      await s.page.keyboard.press('Escape').catch(() => {});
    }
    assert.deepEqual(fel, [], 'startpaketets lank:\n  ' + fel.join('\n  '));
  } finally { await s.stang() }
});

// ---- Prov 8 - Action forst, och knappen star ihop med texten ------------------------------------
// Granskningen 2026-12-03 (beslut 2, bara skarmdumpar). (a) Med 0 Actions var "＋ Koppla Event" lika
// rosa som "＋ Skapa Action" — tva primarknappar, och den ena gick inte att anvanda an. Den ar nu
// sekundar men klickbar, och klicket svarar "Skapa en Action först" (action-event.js eventModal).
// (b) Knappen satt overst till vanster och texten centrerad 100–150 px under, i kort med ~300 px
// tom yta. Nu: meningen, exemplet, knappen — i den ordningen, och kortet ar inte hogre an sa.
test('Action & Event utan Actions: en primarknapp, och texten star fore knappen', { skip, timeout: 300000 }, async () => {
  const s = await oppnaStudio();
  try {
    await tillVy(s.page, 'actions');
    const m = await s.page.evaluate(() => {
      const ut = {};
      for (const [namn, kortSel, knappSel] of [['actions', '.ae-actions-card', '#newAeAction'], ['events', '.ae-events-card', '#newAeEventCard']]) {
        const kort = document.querySelector('#view ' + kortSel);
        const tom = kort && kort.querySelector('[data-tom]');
        const knapp = kort && kort.querySelector(knappSel);
        if (!tom || !knapp) { ut[namn] = { saknas: true }; continue }
        const k = kort.getBoundingClientRect(), t = tom.getBoundingClientRect(), b = knapp.getBoundingClientRect();
        const h = kort.querySelector(':scope > header').getBoundingClientRect();
        // Sista synliga innehallet i kortet (knappen eller startpaketets lank).
        const botten = Math.max(...[...kort.querySelectorAll('[data-tom], .ae-empty-exempel, button, a')]
          .filter(el => el.getBoundingClientRect().height).map(el => el.getBoundingClientRect().bottom));
        ut[namn] = { bakgrund: getComputedStyle(knapp).backgroundImage, tomBotten: t.bottom, knappTopp: b.top,
          tomVanster: t.left, knappVanster: b.left, luftUnder: k.bottom - botten, luftOver: t.top - h.bottom };
      }
      return ut;
    });
    assert.ok(!m.actions.saknas && !m.events.saknas, 'kontrollmatning: bada korten ska visa sitt tomlage: ' + JSON.stringify(m));
    assert.match(m.actions.bakgrund, /255, 46, 99/, '"＋ Skapa Action" ar sidans primarknapp (neonrosa)');
    assert.doesNotMatch(m.events.bakgrund, /255, 46, 99/,
      '"＋ Koppla Event" ar rosa fast det inte finns nagon Action — en primarknapp per sida');
    for (const namn of ['actions', 'events']) {
      const x = m[namn];
      assert.ok(x.knappTopp >= x.tomBotten, `${namn}: knappen (${x.knappTopp}) ska sta under texten (${x.tomBotten})`);
      assert.ok(x.knappTopp - x.tomBotten < 80, `${namn}: ${Math.round(x.knappTopp - x.tomBotten)} px mellan texten och knappen — de ska vara en grupp`);
      assert.ok(Math.abs(x.knappVanster - x.tomVanster) <= 2, `${namn}: texten och knappen ska dela vansterlinje (${x.tomVanster} / ${x.knappVanster})`);
      assert.ok(x.luftUnder <= 40 && x.luftOver <= 40, `${namn}: kortet har tom yta (${Math.round(x.luftOver)} px over, ${Math.round(x.luftUnder)} px under)`);
    }
    // Beslut 3: Korloggens tomtext star pa samma vansterlinje och i samma storlek som de andra.
    const logg = await s.page.evaluate(() => {
      const l = document.querySelector('#view .ae-logg-tom'), t = document.querySelector('#view [data-tom="automatik-actions"]');
      if (!l || !t) return { saknas: true };
      return { lv: l.getBoundingClientRect().left, tv: t.getBoundingClientRect().left,
        ls: getComputedStyle(l).fontSize, ts: getComputedStyle(t).fontSize };
    });
    assert.ok(!logg.saknas, 'kontrollmatning: Korloggens tomtext ska finnas');
    assert.ok(Math.abs(logg.lv - logg.tv) <= 1, `Korloggens tomtext star pa ${logg.lv}, de andra pa ${logg.tv}`);
    assert.equal(logg.ls, logg.ts, 'Korloggens tomtext ska ha samma storlek som de andra tomtexterna');
    // Riktigt musklick: musen star kvar over Events-kortet efterat, precis som for en anvandare.
    await s.page.click('#view #newAeEventCard');
    await s.page.waitForTimeout(300);
    const svar = await s.page.evaluate(() => ({ toast: (document.querySelector('.toast.show') || {}).textContent || '',
      modal: !!document.querySelector('#aeModal .ae-modal'),
      eventsKant: getComputedStyle(document.querySelector('#view .ae-events-card')).borderTopColor,
      pekar: document.querySelector('#view #newAeAction').hasAttribute('data-natt-pekar') }));
    assert.equal(svar.toast, 'Skapa en Action först', 'klicket ska svara tydligt');
    assert.equal(svar.modal, false, 'ingen Event-dialog utan Action att koppla');
    // Beslut 3: Events-kortet fick en rod ram (design-system.css .card:hover) fast svaret gallde Actions.
    assert.doesNotMatch(svar.eventsKant, /255, 46, 99/, `Events-kortet far en rod ram efter klicket: ${svar.eventsKant}`);
    assert.equal(svar.pekar, true, '"＋ Skapa Action" ska pekas ut — det ar dar svaret leder');
  } finally { await s.stang() }
});

// ---- Prov 9 - telefon: tomtexterna fyller raden och star pa korthuvudets linje -------------------
// Beslut 4. Pa iPhone 14 brot "Inga Events ännu. Koppla ett Event till en Action." en rad for tidigt
// (text-wrap: pretty), och tomtexterna stod 3 px innanfor "Actions"/"Events" (18 mot huvudets 15 px).
// Provet jamfor radantalet med vanlig radbrytning i stallet for att gissa ett antal rader: typsnittet
// ritar olika pa olika maskiner, men "inte fler rader an vanlig brytning" galler overallt.
// iPhone 14 utskriven: tests/browser-rigg.test.js forbjuder playwright-core direkt.
const IPHONE_14 = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1',
  viewport: { width: 390, height: 664 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
test('telefon: Action & Events tomtexter bryts inte i fortid och star pa korthuvudets vansterlinje', { skip, timeout: 300000 }, async () => {
  const rigg = await servera();
  const context = await browser.newContext(IPHONE_14);
  const page = await context.newPage();
  try {
    await page.goto(`${rigg.bas}/studio.html`, { waitUntil: 'load', timeout: 90000 });
    await page.evaluate(() => new Promise(r => setTimeout(r, 3200)));
    await tillVy(page, 'actions');
    const m = await page.evaluate(() => ['.ae-actions-card', '.ae-events-card', '.ae-logg'].map(sel => {
      const kort = document.querySelector('#view ' + sel);
      const h3 = kort && kort.querySelector(':scope > header h3');
      const t = kort && kort.querySelector('[data-tom], .ae-logg-tom');
      if (!h3 || !t) return { sel, saknas: true };
      const hojd = t.getBoundingClientRect().height;
      const fore = t.style.textWrap; t.style.textWrap = 'wrap';
      const vanlig = t.getBoundingClientRect().height; t.style.textWrap = fore;
      return { sel, h3: h3.getBoundingClientRect().left, tom: t.getBoundingClientRect().left, hojd, vanlig };
    }));
    const fel = [];
    for (const x of m) {
      if (x.saknas) { fel.push(`${x.sel}: tomlaget visas inte`); continue }
      if (Math.abs(x.h3 - x.tom) > 1) fel.push(`${x.sel}: tomtexten star pa ${x.tom}, korthuvudet pa ${x.h3}`);
      if (x.hojd > x.vanlig + 1) fel.push(`${x.sel}: tomtexten ar ${x.hojd} px hog, med vanlig radbrytning ${x.vanlig} — den bryts i fortid`);
    }
    assert.deepEqual(fel, [], 'tomtexterna pa telefon:\n  ' + fel.join('\n  '));
  } finally { await context.close(); await rigg.stang() }
});
