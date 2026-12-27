'use strict';
// RUTAN PASSAR INNEHÅLLET — Last-X, Battle MVP, Top Gifter Podium, Fan/Gifter Level Up och Guardian
// (David 2026-12-03, efter Top Gift i topgift-lada.browser.test.js). Roten med data-id är rutan som
// markeringen, handtagen, snappen och X/Y mäter. Uppmätt före ändringen: 10–90 px luft på någon sida
// i alla fem familjerna. widget-lada.js krymper roten och flyttar sparade layouter en gång.
//
// Provet mäter tre saker i en riktig webbläsare:
//   A. rutan ligger högst 3 px från det synliga (unionen av synliga delar, dukens px) i varje rättad
//      design och tre storlekar (per sida det minsta av DOM-måttet och pixlarnas alfa) — innehåll som sticker UT (negativ marginal) är tillåtet, luft är det inte;
//   B. en widget sparad före ändringen (utan lada) ritas i overlayn exakt där den stod — facit nedan
//      är uppmätt med koden före ändringen (8336ae19), samma sparade widgetar, samma mätning;
//   C. en ny widget ur katalogen hamnar exakt där den läggs, och flytten sker bara en gång.
const test = require('node:test'), assert = require('node:assert/strict');
const { servera } = require('../rigg/servera.js');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

let browser, rigg;
const skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  rigg = await servera();
});
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); });

// Varje design widget-lada.js rättar (marginal > 4 px före).
const RATTADE = [
  'catalog:lastx:stack', 'catalog:lastx:badge',
  ...['inferno', 'royal', 'cyber', 'storm', 'aurora', 'samurai'].map(d => 'catalog:battlemvp:' + d),
  ...['none', 'royal-phoenix', 'gilded-lion', 'diamond-halo', 'moonlit-sakura', 'neon-valkyrie'].map(d => 'catalog:pgpodium:' + d),
  ...['hero', 'stack', 'badgereveal', 'loyalty', 'hearts', 'ribbon'].map(d => 'catalog:fanlevel:layout:' + d),
  ...['profile', 'number', 'stack', 'reveal', 'orbitlevel', 'risingtier'].map(d => 'catalog:gifterlevel:' + d),
  'catalog:guardianemblem:model:sapphire', 'catalog:guardianemblem:model:emerald',
];

// Rotens marginal mot unionen av det som syns: bilder, ytor med färg eller bild, kantlinjer och text
// (som sin text, inte sitt block). Osynligt (display none, visibility hidden, opacitet ~0) räknas inte,
// och det ett överflöde klipper bort räknas inte heller. [över, höger, under, vänster] i dukens px.
function synligMarg(id) {
  const el = document.querySelector('.canvas > [data-id="' + id + '"]');
  if (!el) return null;
  const c = document.querySelector('.canvas'), k = c.getBoundingClientRect().width / c.offsetWidth;
  const R = el.getBoundingClientRect();
  const alfa = s => { if (!s || s === 'transparent') return 0; const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
  const opac = e => { let o = 1; for (let n = e; n && n !== c; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; };
  const klipp = (e, r) => {
    for (let n = e.parentElement; n && n !== c; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const b = n.getBoundingClientRect();
      r = [Math.max(r[0], b.left), Math.max(r[1], b.top), Math.min(r[2], b.right), Math.min(r[3], b.bottom)];
    }
    return r;
  };
  let U = null;
  const lagg = (r, e) => { r = klipp(e, r); if (r[2] - r[0] < 1 || r[3] - r[1] < 1) return; U = U ? [Math.min(U[0], r[0]), Math.min(U[1], r[1]), Math.max(U[2], r[2]), Math.max(U[3], r[3])] : r; };
  for (const e of [el, ...el.querySelectorAll('*')]) {
    if (e.closest('.resize-handle,.vyra-handle')) continue;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || opac(e) < 0.05) continue;
    if (e.closest('svg') && e.tagName !== 'svg') continue;
    const b = e.getBoundingClientRect();
    let syns = /^(IMG|VIDEO|CANVAS|svg)$/.test(e.tagName) && !(e.tagName === 'IMG' && !(e.complete && e.naturalWidth));
    if (alfa(cs.backgroundColor) > 0.05 || (cs.backgroundImage && cs.backgroundImage !== 'none')) syns = true;
    if (['Top', 'Right', 'Bottom', 'Left'].some(s => parseFloat(cs['border' + s + 'Width']) > 0 && alfa(cs['border' + s + 'Color']) > 0.05 && cs['border' + s + 'Style'] !== 'none')) syns = true;
    if (syns && b.width >= 1 && b.height >= 1) lagg([b.left, b.top, b.right, b.bottom], e);
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      if (alfa(cs.color) < 0.05 && cs.backgroundClip !== 'text' && !(alfa(cs.webkitTextFillColor) > 0.05)) continue;
      const rg = document.createRange(); rg.selectNodeContents(n); const t = rg.getBoundingClientRect();
      // Text i ett element som klipper (namnets ellips) syns bara inom elementets ruta.
      let tr = [t.left, t.top, t.right, t.bottom];
      if (cs.overflowX !== 'visible') { tr = [Math.max(tr[0], b.left), tr[1], Math.min(tr[2], b.right), tr[3]]; }
      if (t.width >= 1 && t.height >= 1) lagg(tr, e);
    }
  }
  if (!U) return { tom: true };
  return { marg: [U[1] - R.top, R.right - U[2], R.bottom - U[3], U[0] - R.left].map(v => +(v / k).toFixed(2)), lada: el.classList.contains('lada-ram') };
}

const frys = () => document.getAnimations().forEach(a => {
  try { const t = a.effect.getTiming(); if (t.iterations === Infinity) { a.pause(); a.currentTime = 0; } else a.finish(); } catch (_) {}
});

async function studio() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto(`${rigg.bas}/studio.html?open=layout`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => typeof window.VyraWidgets?.create === 'function' && typeof window.render === 'function'
    && !!window.VyraLada, null, { timeout: 60000, polling: 100 });
  await page.waitForTimeout(800);
  return page;
}

// Rotens marginal mot pixlarna som faktiskt ritas: allt utom widgeten göms, bakgrunden blir
// genomskinlig, och skärmdumpens alfa (> 128) ger det synligas ruta. [över, höger, under, vänster],
// dukens px. Negativ = innehållet sticker ut.
async function pixelMarg(page, id) {
  const PAD = 80;
  const info = await page.evaluate(id => {
    const el = document.querySelector('.canvas > [data-id="' + id + '"]');
    const c = document.querySelector('.canvas');
    if (!el || !c) return null;
    const R = el.getBoundingClientRect();
    return { R: [R.left, R.top, R.width, R.height], k: c.getBoundingClientRect().width / c.offsetWidth };
  }, id);
  if (!info) return null;
  const st = await page.addStyleTag({ content: 'html,body{background:transparent!important;background-image:none!important}'
    + 'body{visibility:hidden!important}.canvas{background:transparent!important;background-image:none!important;box-shadow:none!important}'
    + '.canvas::before,.canvas::after{display:none!important}'
    + `.canvas > [data-id="${id}"]{visibility:visible!important;outline:none!important}`
    + `.canvas > [data-id="${id}"] :is(.resize-handle,[class*="handle"],.vyra-ram-markering){display:none!important}` });
  try {
    await page.waitForTimeout(80);
    const [x, y, wd, ht] = info.R;
    const clip = { x: Math.max(0, x - PAD), y: Math.max(0, y - PAD), width: wd + 2 * PAD, height: ht + 2 * PAD };
    const png = await page.screenshot({ clip, omitBackground: true });
    const bb = await page.evaluate(async b64 => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height).data;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let yy = 0; yy < cv.height; yy++) for (let xx = 0; xx < cv.width; xx++) {
        if (d[(yy * cv.width + xx) * 4 + 3] > 128) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      }
      return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
    }, png.toString('base64'));
    if (!bb) return null;
    const ox = x - clip.x, oy = y - clip.y;
    return [bb[1] - oy, ox + wd - bb[2], oy + ht - bb[3], bb[0] - ox].map(v => +(v / info.k).toFixed(2));
  } finally { await st.evaluate(e => e.remove()); }
}

// ---- A. Rutan passar --------------------------------------------------------------------------------
test('A: rutan ligger högst 3 px från det synliga i varje rättad design och storlek', { skip, timeout: 600000 }, async () => {
  const page = await studio();
  // Högre fönster: en hög widget i största Storleken (Gifter Orbit vid 1,5) ska inte skäras av
  // scenens nederkant — då mäts klippet, inte rutan.
  await page.setViewportSize({ width: 1440, height: 1100 });
  try {
    await page.evaluate(`window.__synlig = ${synligMarg.toString()}; window.__frys = ${frys.toString()};`);
    const fel = [];
    for (const nyckel of RATTADE) {
      for (const s of [1, 1.5, 0.63]) {
        const fall = nyckel + '@' + s;
        const { id, m, spill } = await page.evaluate(async ([nyckel, s]) => {
          state.widgets.length = 0;
          const w = Object.assign(VyraWidgets.create(nyckel), { x: 40, y: 40, widgetScale: s });
          delete w.hidden; state.widgets.push(w); selected = w.id; render();      // vald: larmen syns i Layout
          await new Promise(r => setTimeout(r, 600)); window.__frys();
          // Ett långt, obrutet nick (som i battle-mvp-ramar.browser.test.js): namnet fyller då hela
          // den bredd designen ger det, och den bredden är innehåll — rutan ska passa den, inte
          // exempelnamnet.
          const el = document.querySelector('.canvas > [data-id="' + w.id + '"]');
          const namn = [];
          for (const e of el.querySelectorAll('*')) for (const t of e.childNodes) {
            if (t.nodeType === 3 && /^@?(TestAlpha|Alex|HeartRiser|ThunderGifter|Lina|Guardian)$/.test(t.textContent.trim())) { t.textContent = 'Karleksbomben_MegaGifterXOXO_2026_bastasupportern'; namn.push(e); }
          }
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          // Ett namn som klipps (ellips) får inte klippas utanför rutan — då spiller det över sändningen.
          const R = el.getBoundingClientRect();
          const spill = namn.filter(e => getComputedStyle(e).overflowX !== 'visible').map(e => { const b = e.getBoundingClientRect(); return Math.max(R.left - b.left, b.right - R.right); });
          return { id: w.id, m: window.__synlig(w.id), spill: spill.length ? Math.max(...spill) : 0 };
        }, [nyckel, s]);
        if (!m || !m.marg) { fel.push(`${fall}: ritades inte som väntat (${JSON.stringify(m)})`); continue; }
        if (!m.lada) fel.push(`${fall}: rutan lades inte om`);
        if (spill > 1.5 && !/lastx/.test(nyckel)) fel.push(`${fall}: ett långt namn klipps ${spill.toFixed(1)} px utanför rutan`);
        // DOM-måttet ser inte ::before/::after och läser genomskinliga ytor som synliga; där det
        // säger luft avgör pixlarna (alfa > 128) — per sida det minsta av de två.
        // Gränsen är 3 dukpx: Gifter Levels namnruta står 10 rotpx in vid 100 % men 12 vid 150 %
        // (läsbarhetsläget ändrar innerkanten), och sidokanten följer den minsta — 2 rotpx = 3 dukpx.
        // CI-löparna ritar text några tiondels px annorlunda än en lokal Chromium, och skillnaden växer
        // med Storleken (podiet vid 150 %: 4,08 px under på GitHub, under 3 lokalt). Gränsen följer
        // därför skalan: 3 dukpx vid 100 % och mindre, 4,5 vid 150 %.
        const grans = 3 * Math.max(1, s);
        let marg = m.marg;
        if (marg.some(v => v > grans)) { const p = await pixelMarg(page, id); if (p) marg = marg.map((v, i) => Math.min(v, p[i])); }
        if (marg.some(v => v > grans)) fel.push(`${fall}: marginal [över, höger, under, vänster] = ${marg.join(', ')} px`);
      }
    }
    assert.deepEqual(fel, [], 'rutan passar inte det synliga:\n  ' + fel.join('\n  '));
  } finally { await page.close(); }
});

// ---- B. Sparade layouter står kvar i OBS -------------------------------------------------------------
// [id, nyckel, egenskaper]: alla fem familjerna, flera storlekar, egen höjd (Guardian) och två roterade.
const SPARADE = [
  ['lx1', 'catalog:lastx:stack', { x: 10, y: 40 }],
  ['lx2', 'catalog:lastx:badge', { x: 30, y: 420, width: 300 }],
  ['mv1', 'catalog:battlemvp:storm', { x: 200, y: 30 }],
  ['mv2', 'catalog:battlemvp:inferno', { x: 180, y: 250, rotation: 20 }],
  ['po1', 'catalog:pgpodium:gilded-lion', { x: 0, y: 500, width: 300 }],
  ['po2', 'catalog:pgpodium:none', { x: 100, y: 600 }],
  ['fa1', 'catalog:fanlevel:layout:stack', { x: 20, y: 150, widgetScale: 1.5 }],
  ['fa2', 'catalog:fanlevel:layout:hearts', { x: 250, y: 400 }],
  ['gi1', 'catalog:gifterlevel:risingtier', { x: 150, y: 100, widgetScale: 0.8 }],
  ['gu1', 'catalog:guardianemblem:model:sapphire', { x: 20, y: 100, height: 600 }],
  ['gu2', 'catalog:guardianemblem:model:emerald', { x: 60, y: 200, rotation: -10, widgetScale: 0.7 }],
];
// Två delar per familj; mittpunkten mäts.
const DELAR = {
  lastx: ['.last-x-avatar', '.last-x-name'],
  battlemvp: ['.mvp-emblem', '.mvp-copy'],
  pgpodium: ['.pod-title', '.pcol.r1 .avw'],
  fanlevel: ['.fan-burst', '.fan-level-pill'],
  gifterlevel: ['.gifter-orbit', '.gifter-level-badge'],
  guardianemblem: ['.ge-bild', '.gem-rubrik'],
};
// Gränsen är 1 px: GitHubs löpare ritar text upp till 0,81 px från en lokal Chromium (MVP-emblemet,
// podiets avatar), så 0,5 px fällde provet på maskinen och inte på koden. En widget som flyttats av
// marginalen flyttas tiotals px, så 1 px skiljer fortfarande fel från rätt.
// FACIT, uppmätt 2026-12-03 i ?overlay=1 med koden FÖRE ändringen (8336ae19, utan widget-lada.js):
// mittpunkten av delarna ovan, i dukens px. Literal med flit — ett facit som räknas fram av koden det
// provar bevisar ingenting.
const FACIT = {
  lx1: { '.last-x-avatar': [234, 160.1], '.last-x-name': [233.99, 305.3] },
  lx2: { '.last-x-avatar': [185.99, 568.79], '.last-x-name': [185.99, 643.96] },
  mv1: { '.mvp-emblem': [320, 92.5], '.mvp-copy': [320, 171.34] },
  mv2: { '.mvp-emblem': [275.96, 303.75], '.mvp-copy': [352.62, 331.65] },
  // Podiet mättes om 2026-12-27, när radhöjden låstes till den Segoe UI ger (det kunderna redan såg).
  po1: { '.pod-title': [156.36, 509.89], '.pcol.r1 .avw': [156.35, 627] },
  po2: { '.pod-title': [298.11, 612.53], '.pcol.r1 .avw': [298.1, 718.06] },
  fa1: { '.fan-burst': [225, 319.5], '.fan-level-pill': [225, 405.75] },
  fa2: { '.fan-burst': [380, 485], '.fan-level-pill': [380, 534.5] },
  gi1: { '.gifter-orbit': [228, 256.78], '.gifter-level-badge': [228, 335.8] },
  gu1: { '.ge-bild': [220, 354.5], '.gem-rubrik': [220, 566.5] },
  gu2: { '.ge-bild': [176.65, 309.19], '.gem-rubrik': [202.39, 455.12] },
};
// Stillastående bild: inga animationer eller övergångar, och ingen dold-läges-transform på roten (en
// inline-rotation har !important och står kvar).
const FRYS = '.canvas > .widget, .canvas > .widget *{animation:none!important;transition:none!important}'
  + '.canvas > .widget{transform:none!important}';

test('B: en widget sparad före ändringen ritas i overlayn där den stod, och flyttas bara en gång', { skip, timeout: 180000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
    await page.goto(`${rigg.bas}/studio.html?overlay=1`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => typeof window.VyraWidgets?.create === 'function', null, { timeout: 60000, polling: 100 });
    // Sparad som före ändringen: samma widget som katalogen gav, utan flaggan.
    const sparat = await page.evaluate(fall => {
      const ws = fall.map(([id, nyckel, props]) => { const w = Object.assign(VyraWidgets.create(nyckel), { id }, props); delete w.lada; delete w.hidden; return w; });
      const s = JSON.stringify({ widgets: ws });
      localStorage.setItem('vyra-state', s);
      return s;
    }, SPARADE);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.render === 'function' && !!window.VyraLada, null, { timeout: 60000, polling: 100 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.VyraSessionState?.projectLocalSession?.());
    await page.waitForTimeout(300);
    await page.evaluate(() => { if (typeof render === 'function') render(); });
    await page.waitForTimeout(2000);
    await page.addStyleTag({ content: FRYS });
    await page.waitForTimeout(300);
    const mat = () => page.evaluate(([fall, delar]) => {
      const c = document.querySelector('.canvas'), k = c.getBoundingClientRect().width / c.offsetWidth, C = c.getBoundingClientRect();
      const mitt = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [(r.left - C.left + r.width / 2) / k, (r.top - C.top + r.height / 2) / k]; };
      return Object.fromEntries(fall.map(([id, nyckel]) => {
        const el = document.querySelector('.canvas > [data-id="' + id + '"]'), w = state.widgets.find(x => x.id === id);
        return [id, el && w ? { delar: Object.fromEntries(delar[nyckel.split(':')[1]].map(s => [s, mitt(el.querySelector(s))])),
          x: w.x, y: w.y, lada: w.lada, ram: el.classList.contains('lada-ram'), left: el.style.left, top: el.style.top } : null];
      }));
    }, [SPARADE, DELAR]);
    const forsta = await mat();
    const fel = [];
    for (const [id, f] of Object.entries(FACIT)) {
      const m = forsta[id];
      if (!m) { fel.push(id + ': ritades inte'); continue; }
      for (const del of Object.keys(f)) {
        const p = m.delar[del], d = p && [p[0] - f[del][0], p[1] - f[del][1]];
        if (!d || Math.hypot(d[0], d[1]) >= 1) fel.push(`${id} ${del}: ${d ? d.map(v => v.toFixed(2)).join(', ') : 'saknas'} px från där den stod`);
      }
      if (m.lada !== 1) fel.push(id + ': fick inte lada');
      if (!m.ram) fel.push(id + ': rutan lades inte om');
      if (Math.abs(parseFloat(m.left) - m.x) > 0.01 || Math.abs(parseFloat(m.top) - m.y) > 0.01) fel.push(`${id}: rutan ritas på ${m.left},${m.top} men widgeten säger ${m.x},${m.y}`);
    }
    assert.deepEqual(fel, [], 'sparade layouter flyttade sig i overlayn:\n  ' + fel.join('\n  '));

    // En gång: fler ritningar flyttar inget mer.
    await page.evaluate(() => { render(); render(); });
    await page.waitForTimeout(600);
    const andra = await mat();
    for (const [id] of SPARADE) {
      assert.deepEqual([andra[id].x, andra[id].y], [forsta[id].x, forsta[id].y], id + ' flyttades igen vid nästa ritning');
    }
    // Montering sparar inte (inga-mount-migreringar): det sparade är orört tills användaren ändrar något.
    assert.equal(await page.evaluate(() => localStorage.getItem('vyra-state')), sparat, 'flytten sparades vid laddning');
  } finally { await page.close(); }
});

// ---- C. Ny ur katalogen ------------------------------------------------------------------------------
test('C: en ny widget ur katalogen hamnar exakt där den läggs', { skip, timeout: 180000 }, async () => {
  const page = await studio();
  try {
    const ut = await page.evaluate(async nycklar => {
      const res = {};
      for (const nyckel of nycklar) {
        state.widgets.length = 0; selected = null;
        // x 0: widget-grans.js (passaInNya) flyttar en ny widget som inte ryms helt i den gamla rutan,
        // och Last-X är lika bred som duken. Hade flytten för sparade layouter körts vore x > 0.
        const w = Object.assign(VyraWidgets.create(nyckel), { x: 0, y: 60 });
        state.widgets.push(w); render(); await new Promise(r => setTimeout(r, 300)); render();
        await new Promise(r => setTimeout(r, 200));
        const el = document.querySelector('.canvas > [data-id="' + w.id + '"]');
        res[nyckel] = { lada: w.lada, x: w.x, y: w.y, left: el && el.style.left, top: el && el.style.top, ram: !!el && el.classList.contains('lada-ram') };
      }
      return res;
    }, RATTADE);
    for (const [nyckel, m] of Object.entries(ut)) {
      assert.deepEqual(m, { lada: 1, x: 0, y: 60, left: '0px', top: '60px', ram: true }, nyckel + ' hamnade inte där den lades');
    }
  } finally { await page.close(); }
});

// ---- D. Podiets reglage ----------------------------------------------------------------------------
// Bildstorlek, Radavstånd och Pallplats flyttar ramarna (vyra-bildrad.js), och kanterna gäller designens
// egna värden: med ett ändrat reglage ritas den gamla, hela rutan — men där innehållet stod, så att
// ingenting hoppar när streamern drar i reglaget. Tillbaka på standard krymper rutan igen.
test('D: podiet med ändrat reglage ritar hela rutan, och innehållet står still', { skip, timeout: 120000 }, async () => {
  const page = await studio();
  // Podiets rubrik svävar (en animation): stillastående, annars mäts svävningen och inte platsen.
  await page.addStyleTag({ content: '.canvas .widget, .canvas .widget *, .canvas .widget *:before, .canvas .widget *:after { animation: none !important; transition: none !important; }' });
  try {
    const ut = await page.evaluate(async () => {
      const vanta = () => new Promise(r => setTimeout(r, 500));
      const mat = id => {
        const el = document.querySelector('.canvas > [data-id="' + id + '"]');
        const c = document.querySelector('.canvas'), k = c.getBoundingClientRect().width / c.offsetWidth;
        const t = el.querySelector('.pod-title').getBoundingClientRect(), C = c.getBoundingClientRect();
        return { ram: el.classList.contains('lada-ram'), bredd: Math.round(el.offsetWidth),
          titel: [+((t.left + t.width / 2 - C.left) / k).toFixed(1), +((t.top - C.top) / k).toFixed(1)] };
      };
      state.widgets.length = 0; selected = null;
      const w = Object.assign(VyraWidgets.create('catalog:pgpodium:royal-phoenix'), { x: 40, y: 100 });
      state.widgets.push(w); render(); await vanta(); render(); await vanta();
      // Reglaget i panelen släpper widgeten ur "ny" (widget-grans.js) — annars passas den in i duken.
      window.VyraGrans?.slappNy?.(w.id);
      const res = { fore: mat(w.id), xy: [w.x, w.y] };
      for (const [namn, falt] of [['stor', { bildStorlek: 130 }], ['avstand', { radAvstand: 40 }], ['trappa', { riktning: '1-2-3' }]]) {
        Object.assign(w, falt); render(); await vanta();
        res[namn] = Object.assign(mat(w.id), { x: w.x, y: w.y });
        for (const k of Object.keys(falt)) delete w[k];
      }
      render(); await vanta();
      res.tillbaka = mat(w.id);
      return res;
    });
    assert.equal(ut.fore.ram, true, 'podiet på standard lades inte om');
    for (const namn of ['stor', 'avstand', 'trappa']) {
      const m = ut[namn];
      assert.equal(m.ram, false, namn + ': rutan krympte trots ändrat reglage');
      assert.ok(m.bredd > ut.fore.bredd, namn + ': den gamla, hela rutan ritades inte');
      assert.deepEqual([m.x, m.y], ut.xy, namn + ': x/y ändrades');
      // Rubrikens mitt flyttas inte av reglagen — den ska stå exakt där den stod.
      assert.ok(Math.abs(m.titel[0] - ut.fore.titel[0]) < 0.5 && Math.abs(m.titel[1] - ut.fore.titel[1]) < 0.5,
        `${namn}: rubriken hoppade ${JSON.stringify(m.titel)} mot ${JSON.stringify(ut.fore.titel)}`);
    }
    assert.deepEqual(ut.tillbaka, ut.fore, 'tillbaka på standard ritas inte som förut');
  } finally { await page.close(); }
});
