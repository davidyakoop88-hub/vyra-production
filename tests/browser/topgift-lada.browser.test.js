'use strict';
// RUTAN RUNT TOP GIFT PASSAR PROFILSIDAN (David 2026-12-02: "rutan runt Top Gift i Layout ska passa
// profilbilden"). Roten med data-id är rutan som markeringen, handtagen, snappen och X/Y mäter. Förut
// var den ett fast kort med luft runt innehållet: 18–52 px på någon sida i alla fyra designerna.
// topgift-designer.js (LÅDAN) gör roten till innehållet och flyttar sparade layouter en gång.
//
// Provet mäter tre saker i en riktig webbläsare:
//   A. rutan ligger högst 2 px från profilsidans synliga delar, i alla fyra designerna och tre storlekar;
//   B. en Top Gift sparad före ändringen (utan tgdLada) ritas i overlayn exakt där den stod — facit
//      nedan är uppmätt med koden före ändringen (28189720), samma sparade widgetar, samma mätning;
//   C. en ny Top Gift ur katalogen hamnar där den läggs, och flytten sker bara en gång.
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

const NYCKLAR = {
  neon: 'catalog:topgift:premium:neon',
  royal: 'catalog:topgift:premium:royal',
  fokus: 'catalog:topgift:premium:fokus',
  orbit: 'catalog:ranking:templateTopCoins:signal-orbit',
};

// Profilsidans synliga delar per design. En ring som ritas av ::before räknas med sin inset
// (Design 2:s färgring ligger 2 px innanför .pw, Design 3:s regnbågsring 5 px utanför .bw), och en
// textrad mäts som sin text, inte som sitt block.
function ladaMarg(id) {
  const DELAR = {
    tgd1: ['.tgd-krona', '.vyra-profile-face', '.topgift-copy'],
    tgd2: [['.pw', '::before'], '.vyra-gift-face', 'text:.topgift-copy strong', 'text:.topgift-copy em'],
    tgd3: ['.ruta', ['.bw', '::before'], 'text:.topgift-copy strong', '.topgift-copy em'],
    'topcoins-signal-orbit': ['.tc-portrait', '.tc-copy'],
  };
  const el = document.querySelector('.canvas > [data-id="' + id + '"]');
  if (!el) return null;
  const typ = Object.keys(DELAR).find(k => el.classList.contains(k));
  if (!typ) return { typ: el.className };
  const c = document.querySelector('.canvas'), k = c.getBoundingClientRect().width / c.offsetWidth;
  const R = el.getBoundingClientRect();
  let U = null;
  for (const d of DELAR[typ]) {
    const [sel, pseudo] = Array.isArray(d) ? d : [d];
    const text = sel.startsWith('text:'), e = el.querySelector(text ? sel.slice(5) : sel);
    if (!e || getComputedStyle(e).display === 'none') continue;
    let b;
    if (text) { const rg = document.createRange(); rg.selectNodeContents(e); b = rg.getBoundingClientRect(); } else b = e.getBoundingClientRect();
    let r = [b.left, b.top, b.right, b.bottom];
    if (pseudo) {
      const cs = getComputedStyle(e, pseudo), f = (r[2] - r[0]) / (e.offsetWidth || 1), px = v => parseFloat(v) || 0;
      r = [r[0] + px(cs.left) * f, r[1] + px(cs.top) * f, r[2] - px(cs.right) * f, r[3] - px(cs.bottom) * f];
    }
    U = U ? [Math.min(U[0], r[0]), Math.min(U[1], r[1]), Math.max(U[2], r[2]), Math.max(U[3], r[3])] : r;
  }
  if (!U) return { typ, tom: true };
  return { typ, marg: [U[0] - R.left, U[1] - R.top, R.right - U[2], R.bottom - U[3]].map(v => +(v / k).toFixed(2)) };
}

const frys = () => document.getAnimations().forEach(a => {
  try { const t = a.effect.getTiming(); if (t.iterations === Infinity) { a.pause(); a.currentTime = 0; } else a.finish(); } catch (_) {}
});

async function studio() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto(`${rigg.bas}/studio.html?open=layout`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => typeof window.VyraWidgets?.create === 'function' && typeof window.render === 'function'
    && !!window.VyraTopGiftLada, null, { timeout: 60000, polling: 100 });
  return page;
}

// ---- A. Rutan passar --------------------------------------------------------------------------------
test('A: rutan ligger högst 2 px från profilsidan i alla fyra designerna och storlekarna', { skip, timeout: 180000 }, async () => {
  const page = await studio();
  try {
    await page.evaluate(`window.__ladaMarg = ${ladaMarg.toString()}; window.__frys = ${frys.toString()};`);
    const ut = await page.evaluate(async nycklar => {
      const res = {};
      for (const [design, nyckel] of Object.entries(nycklar)) {
        for (const s of [1, 1.5, 0.63]) {
          state.widgets.length = 0; selected = null;
          const w = Object.assign(VyraWidgets.create(nyckel), { x: 40, y: 40, widgetScale: s });
          delete w.hidden; state.widgets.push(w); render();
          await new Promise(r => setTimeout(r, 500)); window.__frys();
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          res[design + '@' + s] = window.__ladaMarg(w.id);
        }
      }
      return res;
    }, NYCKLAR);
    const fel = [];
    for (const [fall, m] of Object.entries(ut)) {
      if (!m || !m.marg) { fel.push(`${fall}: ritades inte som väntat (${JSON.stringify(m)})`); continue; }
      if (m.marg.some(v => Math.abs(v) > 2)) fel.push(`${fall}: marginal [vänster, över, höger, under] = ${m.marg.join(', ')} px`);
    }
    assert.deepEqual(fel, [], 'rutan passar inte profilsidan:\n  ' + fel.join('\n  '));
  } finally { await page.close(); }
});

// ---- B. Sparade layouter står kvar i OBS -------------------------------------------------------------
// [id, nyckel, egenskaper]: alla fyra designerna, Storlek 1 och 1,5 (Design 1 även 0,63) och två roterade.
const SPARADE = [
  ['n100', 'neon', { x: 60, y: 60 }],
  ['n150', 'neon', { x: 400, y: 40, widgetScale: 1.5 }],
  ['n63', 'neon', { x: 820, y: 60, widgetScale: 0.63 }],
  ['nrot', 'neon', { x: 1000, y: 300, rotation: 15 }],
  ['r100', 'royal', { x: 60, y: 420 }],
  ['r150', 'royal', { x: 400, y: 420, widgetScale: 1.5 }],
  ['rrot', 'royal', { x: 820, y: 420, rotation: 30, widgetScale: 0.8 }],
  ['f100', 'fokus', { x: 60, y: 760 }],
  ['f150', 'fokus', { x: 400, y: 760, widgetScale: 1.5 }],
  ['o100', 'orbit', { x: 1100, y: 700 }],
  ['o150', 'orbit', { x: 1350, y: 40, widgetScale: 1.5 }],
];
// FACIT, uppmätt 2026-12-02 i ?overlay=1 med koden FÖRE ändringen (28189720): mittpunkten av
// profilbilden, kronan (Design 1) och värdet, i dukens px. Literal med flit — ett facit som räknas
// fram av koden det provar bevisar ingenting.
const FACIT = {
  n100: { profil: [165, 166.11], krona: [165, 58.81], varde: [164.99, 290.61] },
  n150: { profil: [757.5, 218.92], krona: [757.5, 57.96], varde: [757.49, 405.92] },
  n63: { profil: [582.73, 103.97], krona: [582.73, 36.39], varde: [582.73, 183] },
  nrot: { profil: [1112.38, 407.08], krona: [1140.15, 303.44], varde: [1080.15, 527.34] },
  r100: { profil: [162.24, 491.45], varde: [229.99, 628.67] },
  r150: { profil: [753.35, 737.16], varde: [855, 942.81] },
  rrot: { profil: [763.49, 370.98], varde: [755.41, 493.35] },
  f100: { profil: [323.09, 982.77], varde: [229.99, 1123.56] },
  f150: { profil: [994.64, 1474.17], varde: [854.98, 1685.7] },
  o100: { profil: [1216.98, 781.34], varde: [1216.99, 912.89] },
  o150: { profil: [1525.48, 162.02], varde: [1525.49, 359.34] },
};

test('B: en Top Gift sparad före ändringen ritas i overlayn där den stod, och flyttas bara en gång', { skip, timeout: 180000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
    await page.goto(`${rigg.bas}/studio.html?overlay=1`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => typeof window.VyraWidgets?.create === 'function', null, { timeout: 60000, polling: 100 });
    // Sparad som före ändringen: samma widget som katalogen gav, utan flaggan.
    const sparat = await page.evaluate(([fall, nycklar]) => {
      const ws = fall.map(([id, design, props]) => {
        const w = Object.assign(VyraWidgets.create(nycklar[design]), { id, dataName: '@Linnea', dataValue: '12 450' }, props);
        delete w.tgdLada; delete w.hidden; return w;
      });
      const s = JSON.stringify({ widgets: ws });
      localStorage.setItem('vyra-state', s);
      return s;
    }, [SPARADE, NYCKLAR]);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.render === 'function' && !!window.VyraTopGiftLada, null, { timeout: 60000, polling: 100 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.VyraSessionState?.projectLocalSession?.());
    await page.waitForTimeout(300);
    await page.evaluate(() => { if (typeof render === 'function') render(); });
    await page.waitForTimeout(1500);
    const mat = () => page.evaluate(fall => {
      const c = document.querySelector('.canvas'), k = c.getBoundingClientRect().width / c.offsetWidth, C = c.getBoundingClientRect();
      const mitt = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [(r.left - C.left + r.width / 2) / k, (r.top - C.top + r.height / 2) / k]; };
      return Object.fromEntries(fall.map(([id]) => {
        const el = document.querySelector('.canvas > [data-id="' + id + '"]'), w = state.widgets.find(x => x.id === id);
        return [id, el && w ? { profil: mitt(el.querySelector('.vyra-profile-face img, .tc-portrait img')), krona: mitt(el.querySelector('.tgd-krona')),
          varde: mitt(el.querySelector('.topgift-copy em, .tc-copy em')), x: w.x, y: w.y, lada: w.tgdLada, left: el.style.left, top: el.style.top } : null];
      }));
    }, SPARADE);
    const forsta = await mat();
    const fel = [];
    for (const [id, f] of Object.entries(FACIT)) {
      const m = forsta[id];
      if (!m) { fel.push(id + ': ritades inte'); continue; }
      for (const del of Object.keys(f)) {
        const d = m[del] && [m[del][0] - f[del][0], m[del][1] - f[del][1]];
        if (!d || Math.hypot(d[0], d[1]) >= 0.5) fel.push(`${id} ${del}: ${d ? d.map(v => v.toFixed(2)).join(', ') : 'saknas'} px från där den stod`);
      }
      if (m.lada !== 1) fel.push(id + ': fick inte tgdLada');
      if (Math.abs(parseFloat(m.left) - m.x) > 0.01 || Math.abs(parseFloat(m.top) - m.y) > 0.01) fel.push(`${id}: rutan ritas på ${m.left},${m.top} men widgeten säger ${m.x},${m.y}`);
    }
    assert.deepEqual(fel, [], 'sparade layouter flyttade sig i overlayn:\n  ' + fel.join('\n  '));

    // En gång: fler ritningar flyttar inget mer.
    await page.evaluate(() => { render(); render(); });
    await page.waitForTimeout(400);
    const andra = await mat();
    for (const [id] of SPARADE) {
      assert.deepEqual([andra[id].x, andra[id].y], [forsta[id].x, forsta[id].y], id + ' flyttades igen vid nästa ritning');
    }
    // Montering sparar inte (inga-mount-migreringar): det sparade är orört tills användaren ändrar något.
    assert.equal(await page.evaluate(() => localStorage.getItem('vyra-state')), sparat, 'flytten sparades vid laddning');
  } finally { await page.close(); }
});

// ---- C. Ny ur katalogen ------------------------------------------------------------------------------
test('C: en ny Top Gift ur katalogen hamnar exakt där den läggs', { skip, timeout: 120000 }, async () => {
  const page = await studio();
  try {
    const ut = await page.evaluate(async nycklar => {
      const res = {};
      for (const [design, nyckel] of Object.entries(nycklar)) {
        state.widgets.length = 0; selected = null;
        const w = Object.assign(VyraWidgets.create(nyckel), { x: 100, y: 120 });
        state.widgets.push(w); render(); await new Promise(r => setTimeout(r, 300)); render();
        await new Promise(r => setTimeout(r, 200));
        const el = document.querySelector('.canvas > [data-id="' + w.id + '"]');
        res[design] = { lada: w.tgdLada, x: w.x, y: w.y, left: el && el.style.left, top: el && el.style.top };
      }
      return res;
    }, NYCKLAR);
    for (const [design, m] of Object.entries(ut)) {
      assert.deepEqual(m, { lada: 1, x: 100, y: 120, left: '100px', top: '120px' }, design + ' hamnade inte där den lades');
    }
  } finally { await page.close(); }
});
