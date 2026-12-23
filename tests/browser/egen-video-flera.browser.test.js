'use strict';
// FLERA VIDEOR I EGEN VIDEO (custom-widgets.js, 2026-12-23): byter när en är slut, börjar inte om vid omritning,
// hoppar över en trasig fil, och en ensam video går i loop precis som förut. Riktiga små filmer spelas in i sidan.
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();
let rigg, browser;
test.before(async () => { if (skip) return; rigg = await servera(); browser = await startaWebblasare(); });
test.after(async () => { if (browser) await browser.close(); if (rigg) await rigg.stang(); });
const redo = p => p.waitForFunction(() => typeof customVideoHtml === 'function' && window.VyraSessionState, null, { timeout: 40000 });
async function studio(context, antal) {
  const p = await context.newPage(), fel = [];
  p.on('pageerror', e => fel.push(e.message));
  await p.goto(rigg.bas + '/studio.html', { waitUntil: 'load', timeout: 60000 });
  await redo(p);
  const filer = await p.evaluate(async antal => {
    await window.VyraSessionState.projectLocalSession(); window.toast = () => {};
    const film = async farg => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
      const r = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' }), delar = [];
      r.ondataavailable = e => delar.push(e.data);
      const klar = new Promise(ok => { r.onstop = ok }); r.start();
      const t = setInterval(() => { g.fillStyle = farg; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.fillRect(Math.random() * 60, 0, 4, 4) }, 30);
      await new Promise(ok => setTimeout(ok, 900)); clearInterval(t); r.stop(); await klar;
      const blob = new Blob(delar, { type: 'video/webm' });
      if (blob.size < 1000) return film(farg);   // kodaren är kall första gången och ger då en tom film
      return cwStore(new File([blob], farg + '.webm', { type: 'video/webm' }));
    };
    const ut = []; for (const f of ['red', 'lime', 'blue'].slice(0, antal)) ut.push(await film(f));
    return ut;
  }, antal);
  return { p, fel, filer };
}
const lagg = (p, w) => p.evaluate(w => { state.widgets = [Object.assign({ id: 'v', type: 'templateCustomVideo', x: 60, y: 120, width: 300, height: 300, title: 'Egen video' }, w)]; selected = 'v'; go('editor') }, w);
// Följer vilka filer som verkligen spelar, och om lådan någonsin står utan synlig video.
const folj = (p, ms) => p.evaluate(async ms => {
  const namn = u => Object.keys(cwUrlCache).find(k => cwUrlCache[k] === u), spel = []; let glipp = 0;
  const t0 = performance.now(); let borjat = false;
  while (performance.now() - t0 < ms) {
    await new Promise(r => requestAnimationFrame(r));
    const v = [...document.querySelectorAll('.custom-video-widget[data-id="v"] video')].find(x => x.style.visibility !== 'hidden' && x.readyState >= 2);
    if (!v) { if (borjat) glipp++; continue; }
    borjat = true; const n = namn(v.src); if (spel[spel.length - 1] !== n) spel.push(n);
  }
  return { spel, glipp };
}, ms);

test('tre videor går i tur och ordning, utan glipp, och en omritning börjar inte om från den första', { skip, timeout: 120000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const { p, fel, filer: [a, b, c] } = await studio(context, 3);
  const matning = folj(p, 7000);   // mätningen är igång innan filmerna läggs in, så den första syns också
  await lagg(p, { mediaMeta: a, mediaMeta2: b, mediaMeta3: c });
  const m = await matning;
  assert.deepEqual(m.spel.slice(0, 4), [a.id, b.id, c.id, a.id]);
  assert.equal(m.glipp, 0, 'lådan stod tom mellan två videor');
  await p.waitForFunction(id => cvLage.v.nyckel === id && cvLage.v.tid > 0.2, b.id, { timeout: 15000, polling: 20 });
  assert.equal(await p.evaluate(() => { render(); return Object.keys(cwUrlCache).find(k => cwUrlCache[k] === document.querySelector('.custom-video-widget[data-id="v"] video').src) }), b.id, 'omritningen hoppade till en annan video');
  assert.deepEqual(fel, []);
  await context.close();
});
test('en video som inte hunnit läsas in väntas in, den hoppas inte över', { skip, timeout: 120000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const { p, filer: [a, b, c] } = await studio(context, 3);
  // Filen b läses långsamt: 1,2 sekunder, längre än flera nya försök.
  await p.evaluate(id => { const las = cwRead; cwRead = window.cwRead = async m => { if (m.id === id) await new Promise(r => setTimeout(r, 1200)); return las(m) } }, b.id);
  const matning = folj(p, 6000);
  await p.evaluate(w => { state.widgets = [Object.assign({ id: 'v', type: 'templateCustomVideo', x: 60, y: 120, width: 300, height: 300 }, w)]; selected = null; go('editor') }, { mediaMeta: a, mediaMeta2: b, mediaMeta3: c });
  assert.deepEqual((await matning).spel.slice(0, 3), [a.id, b.id, c.id]);
  await context.close();
});
test('en trasig fil hoppas över, och slumpad ordning tar aldrig samma två gånger i rad', { skip, timeout: 120000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const { p, fel, filer: [a, b, c] } = await studio(context, 3);
  const trasig = await p.evaluate(() => cwStore(new File(['inte en film'], 'x.webm', { type: 'video/webm' })));
  await lagg(p, { mediaMeta: a, mediaMeta2: trasig, mediaMeta3: b });
  const m = await folj(p, 4500);
  assert.ok(m.spel.includes(a.id) && m.spel.includes(b.id) && !m.spel.includes(trasig.id), JSON.stringify(m.spel));
  assert.ok(m.spel.length >= 3, 'växlingen stannade vid den trasiga filen');
  const rad = await p.evaluate(([a, b, c]) => { const w = { id: 'slump', mediaMeta: a, mediaMeta2: b, mediaMeta3: c, videoOrdning: 'slump' }; cvNu(w); return Array.from({ length: 200 }, () => cvNasta(w).id) }, [a, b, c]);
  assert.ok(rad.every((x, i) => !i || x !== rad[i - 1]) && new Set(rad).size === 3);
  assert.deepEqual(fel, []);
  await context.close();
});
test('en ensam video går i loop som förut; panelen visar en ny rad i taget', { skip, timeout: 120000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1400 } });
  const { p, fel, filer: [a, b, c] } = await studio(context, 3);
  await lagg(p, { mediaMeta: a });
  await p.waitForSelector('.custom-video-widget[data-id="v"] video', { state: 'attached', timeout: 10000 });
  assert.deepEqual(await p.evaluate(() => { const v = document.querySelector('.custom-video-widget[data-id="v"] video'); return [v.loop, v.hasAttribute('data-cv-lista')] }), [true, false]);
  const rader = () => p.evaluate(() => [2, 3, 4, 10].map(n => !!document.querySelector(`#pr-mediaMeta${n}-valj`)).concat(!!document.querySelector('.properties select[id*="videoOrdning"]')));
  assert.deepEqual(await rader(), [true, false, false, false, false]);
  await lagg(p, { mediaMeta: a, mediaMeta2: b, mediaMeta3: c });
  await p.waitForTimeout(500);
  assert.deepEqual(await rader(), [true, true, true, false, true]);
  if (process.env.VIDEO_BILD) { await p.waitForTimeout(600); await p.screenshot({ path: process.env.VIDEO_BILD }); }
  assert.deepEqual(fel, []);
  await context.close();
});
