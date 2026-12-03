'use strict';
// Handtag pa ALLA sidor, inte bara sydostra hornet.
//
// LAGET FORE: varje renderare sander ut ETT `<span class="resize-handle">` (30 stallen i sex
// filer) och studio.css:88 satter det i `right:-9px;bottom:-9px`. Draget andrar `w.widgetScale`
// for nastan alla widgetar — likformig skalning, inte bredd eller hojd.
//
// KONTRAKTET som det har provet later:
//   * atta handtag pa den valda widgeten, markta `data-vyra-handle` med vaderstrecken
//   * alla handtag skalar en fast komposition LIKFORMIGT (`w.widgetScale`) sedan 2026-10-18 —
//     aldrig `w.width` per axel och aldrig `w.widgetScaleY` (transform:scaleY)
//   * hoger haller vansterkanten stilla, vanster hogerkanten, ned overkanten, upp underkanten
//   * rorelsen delas med kanvasskalan — samma dragning ska ge samma resultat vid zoom 1 och 0.5
//
// VARFOR RIKTIG WEBBLASARE: allt harinne ar getBoundingClientRect och riktiga pekarhandelser.
// jsdom saknar layout och svarar 0, sa provet hade varit gront aven utan implementation.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
    const fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) {
      res.writeHead(404); res.end('nej'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

let server, browser, bas;
let skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  server = await servera();
  bas = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});

const RIKTNINGAR = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

// `?open=layout` gar direkt till editorn. Att vaxla vy med go() efterat lamnar sidopaneler kvar.
async function editorMedWidget(skala = 1) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(`${bas}/studio.html?open=layout`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!document.querySelector('.editor-shell'), null,
    { timeout: 30000, polling: 100 });
  await page.waitForTimeout(2500);
  const id = await page.evaluate(s => {
    state.widgets.length = 0;
    const w = window.VyraWidgets.create('catalog:topgift');
    w.x = 60; w.y = 90;
    state.widgets.push(w);
    selected = w.id;              // markering ar det som far handtagen att sandas ut
    render();
    return w.id;
  }, skala);
  await page.waitForTimeout(600);
  // Kanvasskalan MASTE sattas efter render(): uppmatt 2026-08-13 byter render() ut hela
  // .canvas-elementet, sa en transform satt innan forsvinner med det gamla elementet.
  if (skala !== 1) {
    // GENOM ZOOMMODULEN, inte en egen transform pa .canvas. vyra-zoom.js ager transformen och
    // skriver tillbaka sin niva vid varje DOM-andring i #view. Uppmatt 2026-12-03: lagerlistan
    // ritar en markering i duken nar musen nar widgeten, och en transform satt bakom modulens
    // rygg var da tillbaka pa scale(1) innan draget borjade — provet matte zoom 1 tva ganger.
    const aktiv = await page.evaluate(s => {
      if (window.VyraZoom && typeof window.VyraZoom.satt === 'function') window.VyraZoom.satt(s);
      else document.querySelector('.canvas').style.transform = `scale(${s})`;
      return getEditorCanvasScale();
    }, skala);
    assert.equal(aktiv, skala, `kanvasskalan gick inte att satta till ${skala}, fick ${aktiv}`);
    await page.waitForTimeout(200);
  }
  await lugnaKoreografin(page);
  return { page, id };
}

// GEOMETRI FAR INTE MATAS MITT I EN KOREOGRAFI.
//
// UPPMATT 2026-08-21, orsaken till att de har proven flackat i CI (−2, −4 och −8 px pa tre
// korningar av samma commit, alltid gront lokalt):
//
//   vyraAppear       duration 3600 ms   iterations 1          <- entren
//   vyraFlipSmooth   duration 10000 ms  iterations Infinity   <- Top Gifts flip
//   pfFront/pfBack   duration 1300 ms   iterations 1
//
// Fixturen vantade 2500 + 600 = 3100 ms. Entren hade alltsa 500 ms kvar nar draget borjade, och
// bade `fore`- och `efter`-matningen lastes ur en widget som rorde sig av EGEN kraft. Lokalt
// landade faserna likadant bada gangerna; pa en langsammare CI-lopare gjorde de inte det, och
// skillnaden dok upp som "overkanten flyttade sig N px".
//
// En langre waitForTimeout ar fel svar — den flyttar bara gransen till nasta langsammare maskin,
// och `vyraFlipSmooth` tar ANDA aldrig slut. Vi vantar darfor ut de andliga animationerna och
// FRYSER de eviga. Provet handlar om geometri, inte om rorelse.
async function lugnaKoreografin(page) {
  await page.evaluate(async () => {
    const widget = document.querySelector('.widget.selected');
    if (!widget) return;
    const andliga = widget.getAnimations({ subtree: true })
      .filter(a => a.effect?.getTiming?.().iterations !== Infinity);
    // `.finished` avvisas om animationen avbryts av en omritning — det ar inte ett fel har.
    await Promise.all(andliga.map(a => a.finished.catch(() => {})));
    for (const a of widget.getAnimations({ subtree: true })) a.pause();
  });
  // En bildruta sa den frysta stallningen hunnit malas innan nagot mats.
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const box = (page, sel) => page.evaluate(s => {
  const e = document.querySelector(s); if (!e) return null;
  const r = e.getBoundingClientRect();
  return { v: r.left, h: r.right, o: r.top, u: r.bottom, bredd: r.width, hojd: r.height,
           mx: r.left + r.width / 2, my: r.top + r.height / 2 };
}, sel);

async function dra(page, riktning, dx, dy) {
  const h = await box(page, `[data-vyra-handle="${riktning}"]`);
  assert.ok(h, `handtaget ${riktning} saknas`);
  await page.mouse.move(h.mx, h.my);
  await page.mouse.down();
  await page.mouse.move(h.mx + dx / 2, h.my + dy / 2, { steps: 4 });
  await page.mouse.move(h.mx + dx, h.my + dy, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(350);
}

// VAKTEN FOR ALLA ANDRA PROV I FILEN. Tas lugnaKoreografin() bort, eller slutar den bita for en
// ny widgettyp, borjar geometriproven mata en widget i rorelse igen — och de faller da inte har
// och nu, utan slumpvis i CI om nagra veckor. Det ar exakt sa den har flackningen levde: tre
// korningar av samma commit gav −2, −4 och −8 px, och alla var grona lokalt.
test('inga animationer loper nar geometrin mats', { skip }, async () => {
  const { page } = await editorMedWidget();
  const kvar = await page.evaluate(() => {
    const w = document.querySelector('.widget.selected');
    if (!w) return { saknas: true };
    const alla = w.getAnimations({ subtree: true });
    return {
      lopande: alla.filter(a => a.playState === 'running')
        .map(a => (a.animationName || 'okand') + ':' + a.playState),
      totalt: alla.length
    };
  });
  await page.close();
  assert.ok(!kvar.saknas, 'ingen vald widget att mata');
  assert.deepEqual(kvar.lopande, [],
    `${kvar.lopande.length} av ${kvar.totalt} animationer loper fortfarande nar proven mater `
    + `geometri: ${kvar.lopande.join(', ')}. En widget som ror sig av egen kraft gor varje `
    + 'kantmatning till en tidsfraga, och det syns bara som slumpvisa fall i CI.');
});

test('den valda widgeten har handtag i alla atta lagen plus rotationens', { skip }, async () => {
  // Kontraktet vaxte 2026-08-18: atta vaderstreck + rotationslollipopen ('rot') ur
  // feat/rotation-ui. Rotationens beteende provas i widget-rotation.browser.test.js —
  // har pinnas bara UPPSATTNINGEN, sa ett tappat eller paketerat handtag syns direkt.
  const { page } = await editorMedWidget();
  const funna = await page.evaluate(() =>
    [...document.querySelectorAll('[data-vyra-handle]')].map(e => e.dataset.vyraHandle).sort());
  await page.close();
  assert.deepEqual(funna, [...RIKTNINGAR, 'rot'].sort(),
    `hittade ${funna.length} handtag (${funna.join(',')}) — kontraktet ar atta vaderstreck + rot`);
});

test('handtagen sitter pa widgetens kanter och horn', { skip }, async () => {
  const { page } = await editorMedWidget();
  const w = await box(page, '.widget.selected');
  const fel = [];
  for (const r of RIKTNINGAR) {
    const h = await box(page, `[data-vyra-handle="${r}"]`);
    if (!h) { fel.push(`${r} saknas`); continue }
    const vantadX = r.includes('w') ? w.v : r.includes('e') ? w.h : (w.v + w.h) / 2;
    const vantadY = r.startsWith('n') ? w.o : r.startsWith('s') ? w.u : (w.o + w.u) / 2;
    if (Math.abs(h.mx - vantadX) > 14) fel.push(`${r}: x ${Math.round(h.mx)} mot vantat ${Math.round(vantadX)}`);
    if (Math.abs(h.my - vantadY) > 14) fel.push(`${r}: y ${Math.round(h.my)} mot vantat ${Math.round(vantadY)}`);
  }
  await page.close();
  assert.equal(fel.length, 0, 'handtag pa fel plats: ' + fel.join(' | '));
});

// ÄNDRAT 2026-10-18 — SIDHANDTAGEN SKALAR LIKFORMIGT. Proven nedan krävde förr att höger/vänster
// ändrade `w.width` och att upp/ned skrev `w.widgetScaleY` (transform:scaleY). Det var avsiktligt
// då (Davids beslut 2026-08-13: sträckning hellre än riktig höjd i 30 renderare). Davids beslut
// 2026-10-18 är det motsatta: inget innehåll får sträckas av misstag — granskningen mätte 173 av 173
// katalogmodeller som kunde få skilda X/Y-skalor, även med låset på. Top Gift är en fast komposition,
// så varje handtag skalar nu hela widgeten likformigt (w.widgetScale). KANTKONTRAKTET ÄR DETSAMMA:
// höger håller vänsterkanten, vänster högerkanten, ned överkanten, upp underkanten.
const visning = (page, i) => page.evaluate(id => {
  const w = state.widgets.find(x => x.id === id), r = document.querySelector('.widget.selected').getBoundingClientRect();
  return { skala: w.widgetScale || 1, bredd: w.width, sy: w.widgetScaleY, v: r.left, h: r.right, o: r.top, u: r.bottom,
    rb: r.width, rh: r.height, transform: getComputedStyle(document.querySelector('.widget.selected')).transform };
}, i);

function likformig(fore, efter) {
  assert.equal(efter.sy, undefined, `widgetScaleY skrevs (${efter.sy}) — sträckningen är tillbaka`);
  assert.ok(!/matrix\((?!1, 0, 0, 1)/.test(efter.transform), `roten fick en transform: ${efter.transform}`);
  assert.equal(efter.bredd, fore.bredd, `w.width ändrades ${fore.bredd} -> ${efter.bredd} — handtaget ska skala, inte bredda`);
  const k0 = fore.rb / fore.rh, k1 = efter.rb / efter.rh;
  assert.ok(Math.abs(k1 / k0 - 1) < 0.02, `formen ändrades: ${k0.toFixed(3)} -> ${k1.toFixed(3)}`);
}

test('hoger handtag skalar hela widgeten och haller vansterkanten stilla', { skip }, async () => {
  const { page, id } = await editorMedWidget();
  const fore = await visning(page, id);
  await dra(page, 'e', 70, 0);
  const efter = await visning(page, id);
  await page.close();
  assert.ok(efter.skala > fore.skala + 0.1, `skalan gick fran ${fore.skala} till ${efter.skala} — dragningen pa 70 px bet inte`);
  likformig(fore, efter);
  // TOLERANSEN 5 PX (2026-08-13): draget ar en RIKTIG pekarsekvens och var den landar pa
  // subpixelniva varierar mellan maskiner. En verklig regression flyttar kanten tiotals pixlar.
  assert.ok(Math.abs(efter.v - fore.v) <= 5,
    `vansterkanten flyttade sig ${Math.round(efter.v - fore.v)} px, den ska sta stilla`);
});

// STORRE AN DUKEN AR TILLATET sedan 2026-09-26. Davids ord: "om jag vill gora den stor widget
// och lite hamnar utanfor den ska inte vara problem". Matt i synliga pixlar mot dukens kant.
test('hoger handtag kan gora widgeten storre an duken', { skip }, async () => {
  const { page } = await editorMedWidget();
  await dra(page, 'e', 700, 0);
  const m = await page.evaluate(() => ({
    hoger: document.querySelector('.widget.selected').getBoundingClientRect().right,
    duk: document.querySelector('.editor-shell .canvas').getBoundingClientRect().right }));
  await page.close();
  assert.ok(m.hoger > m.duk + 50,
    `hogerkanten stannade pa ${Math.round(m.hoger)} mot dukens ${Math.round(m.duk)} — handtaget klampar fortfarande`);
});

test('vanster handtag skalar hela widgeten och haller hogerkanten stilla', { skip }, async () => {
  const { page, id } = await editorMedWidget();
  const fore = await visning(page, id);
  await dra(page, 'w', -70, 0);
  const efter = await visning(page, id);
  await page.close();
  assert.ok(efter.skala > fore.skala + 0.1, `skalan gick fran ${fore.skala} till ${efter.skala} vid drag at vanster`);
  likformig(fore, efter);
  assert.ok(Math.abs(efter.h - fore.h) <= 3,
    `hogerkanten flyttade sig ${Math.round(efter.h - fore.h)} px, den ska sta stilla`);
});

test('nedre handtag skalar likformigt — ingen widgetScaleY — och haller overkanten stilla', { skip }, async () => {
  const { page, id } = await editorMedWidget();
  const fore = await visning(page, id);
  await dra(page, 's', 0, 60);
  const efter = await visning(page, id);
  await page.close();
  assert.ok(efter.skala > fore.skala + 0.1, `skalan gick fran ${fore.skala} till ${efter.skala} — draget bet inte`);
  likformig(fore, efter);
  assert.ok(Math.abs(efter.o - fore.o) <= 2,
    `overkanten flyttade sig ${Math.round(efter.o - fore.o)} px, den ska sta stilla`);
});

test('ovre handtag skalar likformigt — ingen widgetScaleY — och haller underkanten stilla', { skip }, async () => {
  const { page, id } = await editorMedWidget();
  const fore = await visning(page, id);
  await dra(page, 'n', 0, -60);
  const efter = await visning(page, id);
  await page.close();
  assert.ok(efter.skala > fore.skala + 0.1, `skalan gick fran ${fore.skala} till ${efter.skala} vid drag uppat`);
  likformig(fore, efter);
  assert.ok(Math.abs(efter.u - fore.u) <= 3,
    `underkanten flyttade sig ${Math.round(efter.u - fore.u)} px, den ska sta stilla`);
});

// Fallan fran PR #158–#163: en hanterare som glommer kanvasskalan ger olika resultat vid olika
// zoom. Uppmatt da: 1.45 vid skala 1 mot 1.56 vid 0.5. Samma dragning maste ge samma skala.
test('samma dragning ger samma skala vid kanvasskala 1 och 0.5', { skip }, async () => {
  const matt = [];
  for (const skala of [1, 0.5]) {
    const { page, id } = await editorMedWidget(skala);
    const fore = await page.evaluate(i => state.widgets.find(w => w.id === i).widgetScale || 1, id);
    assert.equal(await page.evaluate(() => getEditorCanvasScale()), skala,
      `kanvasskalan var inte ${skala} nar draget borjade`);
    await dra(page, 'e', 80 * skala, 0);   // lika lang rorelse i DUKENS koordinater
    const efter = await page.evaluate(i => state.widgets.find(w => w.id === i).widgetScale || 1, id);
    await page.close();
    matt.push({ skala, delta: efter - fore });
  }
  const [a, b] = matt;
  assert.ok(a.delta > 0.1, `kontrollmatning: draget bet inte vid skala 1 (${a.delta})`);
  assert.ok(Math.abs(a.delta - b.delta) <= 0.02,
    `skalandringen blev ${a.delta.toFixed(3)} vid skala 1 men ${b.delta.toFixed(3)} vid 0.5 — `
    + 'hanteraren delar inte rorelsen med kanvasskalan');
});
