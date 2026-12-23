'use strict';
// ALLT I EN FIL (2026-12-23). "Exportera fil" bar layouten men inte kundens egna ljud, bilder, videor och
// typsnitt (IndexedDB). Provet är ett datorbyte: spara i en webbläsarprofil, läs in i en helt tom, och
// kontrollera att filerna finns och är byte för byte desamma.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
let rigg, browser, mapp;
test.before(async () => { if (skip) return; rigg = await servera(); browser = await startaWebblasare(); mapp = fs.mkdtempSync(path.join(os.tmpdir(), 'vyra-backup-')); });
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); if (mapp) fs.rmSync(mapp, { recursive: true, force: true }); });

async function dator() {
  const profil = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const sida = await profil.newPage(), fel = [];
  sida.on('pageerror', e => fel.push(e.message));
  // Appens lokala server (electron-app/local-server.js) finns inte i riggen: importen sparar en version där först.
  await sida.route('**/api/state**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"versions":[]}' }));
  await sida.goto(rigg.bas + '/studio.html?desktop=1', { waitUntil: 'load', timeout: 60000 });
  await sida.waitForFunction(() => window.VyraBackup && window.VyraSessionState, null, { timeout: 40000 });
  await sida.evaluate(() => window.VyraSessionState.projectLocalSession());
  return { profil, sida, fel };
}
const innehall = sida => sida.evaluate(async () => {
  const ut = {};
  for (const id of ['media-1-bild', 'media-2-ljud', 'media-3-alert', 'font-4']) {
    const b = await window.VyraBackup.files.las(id);
    ut[id] = b ? [b.type, [...new Uint8Array(await b.arrayBuffer())].join()] : null;
  }
  return ut;
});

test('datorbyte: egna filer, automatik och mallar följer med, poäng som redan finns skrivs inte över', { skip, timeout: 120000 }, async () => {
  const a = await dator();
  await a.sida.evaluate(async () => {
    const F = window.VyraBackup.files, B = (n, t) => new Blob([new Uint8Array([n, 0, 255, 128, 13, 10])], { type: t });
    await F.skriv('media-1-bild', B(1, 'image/png')); await F.skriv('media-2-ljud', B(2, 'audio/mpeg'));
    await F.skriv('media-3-alert', B(3, 'audio/wav')); await F.skriv('font-4', B(4, 'font/woff2'));
    await F.skriv('media-9-oanvand', B(9, 'image/png'));
    const S = window.VyraSessionState;
    await S.writeActive('vyra-state', JSON.stringify({ widgets: [
      { id: 'w1', type: 'templateCustomImage', x: 10, y: 10, title: 'Min bild', customMedia: { id: 'media-1-bild' }, customFontId: 'font-4' }] }));
    await S.writeActive('vyra-action-event-v2', JSON.stringify({ actions: [{ id: 'a1', name: 'Pling', audioMedia: { id: 'media-2-ljud' } }], events: [], timers: [] }));
    await S.writeActive('vyra-extras', JSON.stringify({ soundAlerts: { library: [{ id: 's1', media: { id: 'media-3-alert' } }] } }));
    localStorage.setItem('vyra-points-v1', '{"fran":"A"}'); localStorage.setItem('vyra-widget-presets-v1', '[{"namn":"min"}]');
  });
  const fore = await innehall(a.sida);
  const [ned] = await Promise.all([a.sida.waitForEvent('download'), a.sida.evaluate(() => window.VyraBackup.download())]);
  const fil = path.join(mapp, 'allt.json'); await ned.saveAs(fil);
  const data = JSON.parse(fs.readFileSync(fil, 'utf8'));
  assert.deepEqual(Object.keys(data.__vyraBackup.media).sort(), ['font-4', 'media-1-bild', 'media-2-ljud', 'media-3-alert'], 'bara filer som används följer med');

  const b = await dator();
  assert.deepEqual(Object.values(await innehall(b.sida)), [null, null, null, null], 'den nya datorn är tom från början');
  await b.sida.evaluate(() => localStorage.setItem('vyra-points-v1', '{"fran":"B"}'));
  await b.sida.evaluate(t => window.VyraBackup.importFile(new File([t], 'allt.json')), fs.readFileSync(fil, 'utf8'));
  await b.sida.waitForFunction(() => /Min bild/.test(localStorage.getItem('vyra-state') || '') && localStorage.getItem('vyra-widget-presets-v1'), null, { timeout: 15000 });
  assert.deepEqual(await innehall(b.sida), fore);
  const lokalt = await b.sida.evaluate(() => ({ ae: localStorage.getItem('vyra-action-event-v2'), ex: localStorage.getItem('vyra-extras'), po: localStorage.getItem('vyra-points-v1'), st: localStorage.getItem('vyra-state') }));
  assert.match(lokalt.ae, /Pling/); assert.match(lokalt.ex, /media-3-alert/);
  assert.equal(lokalt.po, '{"fran":"B"}', 'tittarnas poäng får inte backas');
  assert.ok(!lokalt.st.includes('__vyraBackup'), 'filerna får inte hamna i layouten som synkas');
  assert.deepEqual([...a.fel, ...b.fel], []);
  await a.profil.close(); await b.profil.close();
});

test('en gammal fil utan egna filer går att läsa in som förut, och ett främmande id skrivs inte', { skip, timeout: 60000 }, async () => {
  const d = await dator();
  const ut = await d.sida.evaluate(async () => {
    const r = await window.VyraBackup.restoreFiles({ media: { '../x': { data: 'AA==' }, 'media-ok': { data: '%%%' } } });
    window.VyraBackup.importFile(new File([JSON.stringify({ widgets: [{ id: 'g', type: 'goal', x: 1, y: 1, title: 'Gammal' }] })], 'g.json'));
    return r;
  });
  await d.sida.waitForFunction(() => /Gammal/.test(localStorage.getItem('vyra-state') || ''), null, { timeout: 15000 });
  assert.deepEqual(ut, { skrivna: 0, fel: 1 });
  await d.profil.close();
});
