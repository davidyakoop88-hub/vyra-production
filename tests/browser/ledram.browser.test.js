'use strict';
// LED-KAMERARAMEN I EN RIKTIG CHROME (ledram.js): OBS-läget med alla sju ramar, och panelen i studion.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver(), MAPP = process.env.BILDMAPP;

// Andelen tända pixlar i en ruta (i procent av ramen) på en av dukarna.
const tant = ([sel, x, y, b, h]) => [...document.querySelectorAll('.vyra-ledram')].map(r => {
  const c = r.querySelector(sel), d = c.getContext('2d').getImageData(c.width * x, c.height * y, c.width * b, c.height * h).data;
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n / (d.length / 4);
});
const vanta = (sida, antal) => sida.waitForFunction(n => window.VyraLedram && document.querySelectorAll('.vyra-ledram .lr-ljus').length === n && [...document.querySelectorAll('.vyra-ledram')].every(r => r.querySelector('img').naturalWidth === 1200 && r.querySelector('.lr-ljus').width >= 360), antal, { timeout: 60000 });

test('sändningen: ljuset rör sig, kameran syns igenom och namnet ryms på skylten', { skip, timeout: 150000 }, async () => {
  const rigg = await servera(), browser = await startaWebblasare();
  try {
    const sida = await browser.newPage({ viewport: { width: 900, height: 1080 } }), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.goto(`${rigg.bas}/studio.html?desktop=1`, { waitUntil: 'load', timeout: 90000 });
    await sida.waitForFunction(() => window.VyraLedram && window.VyraSessionState, null, { timeout: 60000 });
    await sida.evaluate(() => {
      const namn = ['Chefen', '', 'WWWWWWWWWWWWWWWWWW', 'Åsa', 'WWWWWWWWWWWWWWWWWW', 'Drottningen', ''], stil = ['guld', 'guld', 'ljus', 'stal', 'guld', 'ljus', 'stal'];
      document.body.innerHTML = window.VyraLedram.modeller.map((m, i) => window.wh({ ...window.VyraWidgets.create('catalog:vyrapaket:ledram'), id: 'r' + i, lrModell: m, lrNamn: namn[i], lrStil: stil[i], x: 20 + i % 2 * 430, y: 20 + (i >> 1) * 260 })).join('');
      document.body.style.background = '#5a4f66';
    });
    await vanta(sida, 7); await sida.waitForTimeout(1500);
    if (MAPP) await sida.screenshot({ path: path.join(MAPP, 'ramar.png') });
    assert.deepEqual(await sida.evaluate(tant, ['.lr-ljus', .2, .3, .6, .4]), Array(7).fill(0), 'mitten är fri för kameran');
    for (const n of await sida.evaluate(tant, ['.lr-ljus', 0, 0, 1, 1])) assert.ok(n > .02, 'ljuset ritas: ' + n);
    for (const n of await sida.evaluate(tant, ['.lr-namn', .3, .8, .4, .2])) assert.ok(n > .01, 'namnet ritas: ' + n);
    const bild = () => sida.evaluate(() => [...document.querySelectorAll('.lr-ljus')].map(c => c.toDataURL().length + c.toDataURL().slice(-400)));
    const ett = await bild(); await sida.waitForTimeout(400); (await bild()).forEach((b, i) => assert.notEqual(b, ett[i], 'ram ' + i + ' rör sig'));
    // Pixelvakten: fryst betyder fryst.
    assert.equal(await sida.evaluate(() => window.VyraLedram.stilla()), 7); const still = await bild(); await sida.waitForTimeout(300); assert.deepEqual(await bild(), still);
    assert.deepEqual(fel, []);
  } finally { await browser.close(); await rigg.stang?.(); }
});

test('studion: lägg till ur galleriet, skriv namn, byt ram, ljus och färg', { skip, timeout: 180000 }, async () => {
  const rigg = await servera(), browser = await startaWebblasare();
  try {
    const sida = await browser.newPage({ viewport: { width: 1440, height: 900 } }), fel = [];
    sida.on('pageerror', e => fel.push(e.message));
    await sida.addInitScript(() => localStorage.setItem('vyra-katalog-vy', 'lista'));
    await sida.goto(`${rigg.bas}/studio.html?desktop=1`, { waitUntil: 'load', timeout: 90000 });
    await sida.waitForFunction(() => window.VyraLedram && window.VyraPanelregister && window.VyraSessionState, null, { timeout: 60000 });
    await sida.evaluate(() => { state.widgets = []; view = 'overlay'; selected = null; window.render(); }); await sida.waitForTimeout(1500);
    assert.equal(await sida.evaluate(() => document.querySelectorAll('[data-lr-skapa]').length), 1);
    await sida.evaluate(() => document.querySelector('[data-lr-skapa]').scrollIntoView({ block: 'center' }));
    await sida.waitForFunction(() => { const r = document.querySelector('[data-lr-skapa] .owg-thumb'), c = r && (r.shadowRoot || r).querySelector('.lr-ljus'); return c && c.width === 480; }, null, { timeout: 20000 });
    if (MAPP) await sida.locator('[data-lr-skapa]').screenshot({ path: path.join(MAPP, 'kort.png') });
    await sida.evaluate(() => document.querySelector('[data-lr-skapa]').click());
    assert.equal(await sida.evaluate(() => state.widgets.map(w => w.type).join()), 'templateLedFrame');
    await sida.evaluate(() => { view = 'editor'; selected = state.widgets[0].id; window.render(); });
    await sida.waitForSelector('#lrNamn', { state: 'attached', timeout: 20000 }); await sida.waitForTimeout(1500);
    assert.deepEqual(await sida.evaluate(() => [...document.querySelectorAll('.property-group')].filter(g => g.offsetHeight && !g.querySelector('input,button,select,small')).map(g => g.textContent.trim())), [], 'inga tomma rubriker');
    await sida.fill('#lrNamn', 'Drottningen');
    assert.deepEqual(await sida.evaluate(() => [state.widgets[0].lrNamn, document.querySelector('.vyra-ledram').dataset.lrNamn, document.activeElement.id]), ['Drottningen', 'Drottningen', 'lrNamn'], 'namnet syns medan man skriver');
    const valj = (id, v) => sida.evaluate(([id, v]) => { const e = document.querySelector(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
    await valj('#lrModell', 'eld'); await valj('#lrLjus', 'blink'); await valj('#lrStil', 'ljus'); await valj('#lrFarg', 'gron');
    assert.deepEqual(await sida.evaluate(() => { const d = document.querySelector('.vyra-ledram').dataset; return [d.lrModell, d.lrLjus, d.lrStil, d.lrF1, d.lrNamn]; }), ['eld', 'blink', 'ljus', '#19ff7c', 'Drottningen']);
    await sida.evaluate(() => { const f = document.querySelector('#lrF1'); f.value = '#ff00aa'; f.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.deepEqual(await sida.evaluate(() => { const w = state.widgets[0], d = document.querySelector('.vyra-ledram').dataset; return [w.lrFarg, w.lrF1, w.lrF2, d.lrF1, document.querySelector('#lrFarg').value]; }), ['egen', '#ff00aa', '#b6ff2e', '#ff00aa', 'egen']);
    await sida.waitForTimeout(400); if (MAPP) await sida.screenshot({ path: path.join(MAPP, 'studion.png') });
    assert.deepEqual(fel, []);
  } finally { await browser.close(); await rigg.stang?.(); }
});
