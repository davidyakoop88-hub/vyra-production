'use strict';
// Säkerhetskopian visar innehållet före inläsning, kan låsas med lösenord och går att ångra (state-backup.js).
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
let rigg, browser, mapp;
test.before(async () => { if (skip) return; rigg = await servera(); browser = await startaWebblasare(); mapp = fs.mkdtempSync(path.join(os.tmpdir(), 'vyra-las-')); });
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); if (mapp) fs.rmSync(mapp, { recursive: true, force: true }); });
const BILD = process.env.BACKUP_BILD; // mapp för skärmbilder

async function dator(titel) {
  const profil = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const sida = await profil.newPage(), fel = [];
  sida.on('pageerror', e => fel.push(e.message));
  await sida.route('**/api/state**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"versions":[]}' }));
  await sida.goto(rigg.bas + '/studio.html', { waitUntil: 'load', timeout: 60000 });
  await sida.waitForFunction(() => window.VyraBackup && window.VyraSessionState, null, { timeout: 40000 });
  await sida.evaluate(async titel => {
    await window.VyraSessionState.projectLocalSession();
    await window.VyraSessionState.writeActive('vyra-state', JSON.stringify({ widgets: [{ id: 'w1', type: 'goal', x: 10, y: 10, title: titel }] }));
  }, titel);
  return { profil, sida, fel };
}
const lagrat = sida => sida.evaluate(() => localStorage.getItem('vyra-state') || '');
const valj = (sida, fil) => sida.evaluate(t => { window.VyraBackup.valjImport(new File([t], 'x.json')) }, fs.readFileSync(fil, 'utf8'));

test('låst fil: inget syns utan lösenord, fel lösenord stoppas, rätt läser in', { skip, timeout: 120000 }, async () => {
  const a = await dator('Hemligt namn');
  await a.sida.evaluate(() => { window.VyraBackup.sparaRuta() });
  await a.sida.waitForSelector('.vb-fil [data-vb-losen]');
  if (BILD) await a.sida.screenshot({ path: path.join(BILD, 'spara.png') });
  await a.sida.fill('.vb-fil [data-vb-losen]', 'blå häst 42');
  const [ned] = await Promise.all([a.sida.waitForEvent('download'), a.sida.click('.vb-fil [type=submit]')]);
  const fil = path.join(mapp, 'last.json'); await ned.saveAs(fil);
  const text = fs.readFileSync(fil, 'utf8');
  assert.equal(JSON.parse(text).format, 'vyra-last');
  assert.ok(!/Hemligt|widgets/.test(text), 'innehållet syns i den låsta filen');

  const b = await dator('Min gamla');
  await valj(b.sida, fil);
  await b.sida.waitForSelector('.vb-fil [data-vb-losen]');
  await b.sida.fill('.vb-fil [data-vb-losen]', 'fel');
  await b.sida.click('.vb-fil [type=submit]');
  await b.sida.waitForFunction(() => /Fel lösenord/.test(document.querySelector('.vb-fel')?.textContent || ''));
  if (BILD) await b.sida.screenshot({ path: path.join(BILD, 'las-upp.png') });
  await b.sida.fill('.vb-fil [data-vb-losen]', 'blå häst 42');
  await b.sida.click('.vb-fil [type=submit]');
  await b.sida.waitForSelector('.vb-fil .vb-namn');
  assert.match(await b.sida.textContent('.vb-fil .vb-namn'), /Hemligt namn/);
  assert.match(await lagrat(b.sida), /Min gamla/, 'layouten ändrades före ja');
  if (BILD) await b.sida.screenshot({ path: path.join(BILD, 'las-in.png') });
  await b.sida.click('.vb-fil [type=submit]');
  await b.sida.waitForFunction(() => /Hemligt namn/.test(localStorage.getItem('vyra-state')), null, { timeout: 15000 });
  assert.deepEqual([...a.fel, ...b.fel], []);
  await a.profil.close(); await b.profil.close();
});

test('avbryt ändrar ingenting, och en trasig fil säger ifrån', { skip, timeout: 60000 }, async () => {
  const d = await dator('Orörd');
  const fil = path.join(mapp, 'annan.json');
  fs.writeFileSync(fil, JSON.stringify({ widgets: [{ id: 'z', type: 'goal', x: 1, y: 1, title: '<img src=x onerror=alert(1)>' }] }));
  await valj(d.sida, fil);
  await d.sida.waitForSelector('.vb-fil .vb-namn');
  assert.equal(await d.sida.locator('.vb-fil img').count(), 0, 'namn ur filen ritades som HTML');
  await d.sida.keyboard.press('Escape');
  await d.sida.waitForSelector('.vb-fil', { state: 'detached' });
  assert.match(await lagrat(d.sida), /Orörd/);
  fs.writeFileSync(fil, 'inte json');
  await valj(d.sida, fil);
  await d.sida.waitForFunction(() => /Ogiltig VYRA-fil/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 5000 });
  assert.match(await lagrat(d.sida), /Orörd/);
  await d.profil.close();
});
