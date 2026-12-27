'use strict';
// BATTLE PÅ SKÄRM 2 (battle.html, David 2026-12-27): poängen, dimman, chatten och varningen syns, allt ryms, inget
// tittarna skriver blir kod eller översätts, och knappen i LIVE-kontroll finns bara när VYRA Desktop svarar.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const g = (namn, poang, anonym = false) => ({ namn, bild: '', poang, anonym });
const MATCH = { ok: true, battle: true, live: true, lage: 'match', id: 'm1', us: 48250, them: 36900, kvar: 134, osaker: false,
  effekter: [{ typ: 'dimma', sida: 'de', kvar: 24, multipel: 0 }, { typ: 'handske', sida: 'vi', kvar: 12, multipel: 5 }],
  vi: [g('mira_live', 21400), g('leo.k', 12050), g('sara_h', 6300), g('noah88', 4100), g('elinab', 2900)], de: [g('viktor_x', 18700), g('', 9450, true)],
  boosters: [{ namn: 'mira_live', bild: '', saker: false, antal: 2, kvarMs: 4.5 * 864e5, aktiv: true }, { namn: 'jonas_t', bild: '', saker: true, antal: 1, kvarMs: 5 * 36e5, aktiv: false }],
  motstandare: { namn: 'Viktor', bild: '' }, varning: false,
  chatt: { lage: 'pa', rader: ['kom igen vi tar det här', '<img src=x onerror=window.kod=1>', 'Dimma', 'hur mycket ligger vi under?', 'tryck på skärmen allihop', 'heja heja'].map((text, i) => ({ id: i + 1, namn: ['viktor_x', 'amanda.r', 'tess_o'][i % 3], bild: '', text })) } };

const skip = hoppaOver();
test('battle-fönstret', { skip, timeout: 120000 }, async t => {
  const b = await startaWebblasare();
  const rigg = await servera({ backend: true });
  const oppna = async (svar, { sprak = 'sv', w = 1180, h = 780, vag = 'battle.html' } = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: h } }); const s = await c.newPage(); s.fel = [];
    s.svar = svar; s.on('pageerror', e => s.fel.push(e.message));
    await c.addInitScript(l => localStorage.setItem('vyra-sprak', l), sprak);
    await s.route('**/api/battle*', r => s.svar ? r.fulfill({ json: s.svar }) : r.fulfill({ status: 404, json: { ok: false } }));
    await s.goto(new URL(vag, rigg.bas).href, { waitUntil: 'domcontentloaded' }); return s;
  };
  const bild = async (s, namn) => { if (process.env.VYRA_BILDER) await s.screenshot({ path: path.join(process.env.VYRA_BILDER, namn + '.png') }); };
  try {
    await t.test('match: tal, dimma, handske, anonym och chatt', async () => {
      const s = await oppna(MATCH); await s.waitForSelector('#bf:not([hidden])');
      const v = await s.evaluate(() => ({ us: bfUs.textContent, them: bfThem.textContent, namn: bfDeNamn.textContent, de: bfDeEffekt.textContent, vi: bfViEffekt.textContent, lagg: bfLagg.textContent, anonym: document.querySelector('#bfDe li:nth-child(2) b').textContent,
        kod: window.kod, bilder: document.querySelectorAll('#bfChatt img').length, rader: bfChatt.children.length, varning: bfVarning.hidden, bred: document.documentElement.scrollWidth - innerWidth, hog: document.documentElement.scrollHeight - innerHeight, booster: bfBooster.innerText }));
      const n = x => x.replace(/\s/g, ' ');
      assert.deepEqual([n(v.us), n(v.them), v.namn, v.de, v.vi, n(v.lagg), v.anonym], ['48 250', '36 900', 'Viktor', 'Dimma 0:24', 'Handsken x5 · 0:12', 'Du leder med 11 350', 'Anonym']);
      assert.deepEqual([v.kod, v.bilder, v.rader, v.varning], [undefined, 0, 6, true]); assert.ok(v.bred <= 0 && v.hog <= 0, 'inget utanför fönstret');
      assert.match(v.booster, /Kan ha en ×2[\s\S]*4 d[\s\S]*Fick en booster[\s\S]*5 h/);
      await bild(s, 'match');
      s.svar = { ...MATCH, osaker: true, varning: true }; await s.waitForSelector('#bfVarning:not([hidden])');
      assert.ok(await s.evaluate(() => document.querySelector('.bf-sida.de').classList.contains('osaker') && /Senast kända/.test(bfDeEffekt.textContent))); await bild(s, 'varning');
      s.svar = { ...MATCH, lage: 'klar', effekter: [], kvar: 0 }; await s.waitForFunction(() => /Du vann med/.test(bfLagg.textContent)); assert.equal(await s.evaluate(() => bfTidText.textContent), 'Matchen är slut');
      assert.deepEqual(s.fel, []); await s.context().close();
    });
    await t.test('väntar, inte live, fler än två och utan appen', async () => {
      const s = await oppna({ ...MATCH, lage: 'vantar' }); const rubrik = x => s.waitForFunction(y => bfTomRubrik.textContent === y && !bfTom.hidden && bf.hidden, x);
      await rubrik('Väntar på din match'); s.svar = { ...MATCH, lage: 'vantar', live: false }; await rubrik('Du är inte live');
      s.svar = { ...MATCH, lage: 'flera' }; await rubrik('Matchen har fler än två streamers');
      s.svar = MATCH; await s.waitForSelector('#bf:not([hidden])'); s.svar = null; await s.waitForTimeout(1300);
      assert.equal(await s.evaluate(() => bf.hidden), false, 'en enstaka miss släcker inte matchen'); await rubrik('Öppna fönstret från VYRA Desktop'); await s.context().close();
    });
    await t.test('alla språk: ingen svenska kvar, chatten orörd, även i ett litet fönster', async () => {
      await Promise.all([['en', /Mist/, /You lead by/], ['es', /Niebla/, /Vas ganando por/], ['pt', /Névoa/, /Você está na frente por/]].map(async ([sprak, dimma, leder]) => {
        const s = await oppna({ ...MATCH, varning: true, osaker: true }, { sprak, w: 760, h: 700 }); await s.waitForSelector('#bf:not([hidden])');
        await s.waitForFunction(r => new RegExp(r).test(bfLagg.textContent), leder.source);
        const v = await s.evaluate(() => { const k = document.body.cloneNode(true); k.querySelectorAll('script,[data-sprak-orort]').forEach(e => e.remove()); return { de: bfDeEffekt.textContent, text: k.innerText || k.textContent, chatt: bfChatt.textContent, bred: document.documentElement.scrollWidth - innerWidth }; });
        assert.match(v.de, dimma); assert.match(v.chatt, /Dimma/, 'tittarnas ord översätts aldrig'); assert.ok(v.bred <= 0, sprak);
        assert.ok(await s.evaluate(() => document.querySelector('.bf-chattdel').getBoundingClientRect().top >= bfDe.getBoundingClientRect().bottom), 'chatten får inte ligga ovanpå listorna');
        assert.doesNotMatch(v.text, /\b(och|motståndar\w*|stöttar|Bara|Kan ha|Går ut|kvar av|Aktiv nyss|skriver)\b/, sprak); await bild(s, sprak); await s.context().close();
      }));
    });
    await t.test('knappen i LIVE-kontroll syns bara med appen', async () => {
      for (const med of [true, false]) {
        const s = await oppna(med ? { ok: true, battle: true } : null, { vag: 'studio.html', w: 1360, h: 860 });
        await s.waitForFunction(() => window.VyraLiveControl && window.VyraMeny); await s.waitForTimeout(1500);
        await s.evaluate(() => { window.open = (...a) => { window.oppnat = a; }; VyraLiveControl.render(); }); await s.waitForTimeout(500);
        const syns = await s.evaluate(() => { const k = document.querySelector('#lcBattle'); return !!k && k.offsetWidth > 0; });
        assert.equal(syns, med); if (med) { await bild(s, 'knapp'); await s.evaluate(() => document.querySelector('#lcBattle').click()); assert.equal((await s.evaluate(() => window.oppnat))[0], '/battle.html'); }
        await s.context().close();
      }
    });
  } finally { await b.close(); await rigg.stang(); }
});
