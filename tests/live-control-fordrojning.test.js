'use strict';
// VAR TIDEN GÅR (2026-12-09, David: "hemsidan visar 7 sekunder efter", "vi måste bli bättre och bättre").
// latency-probe.js mätte redan TikTok → bryggan, bryggan → molnet och molnet → sidan, men skrev bara i
// konsolen. Proven vaktar att LIVE-kontroll visar sträckorna, summan och vilken sträcka som är långsammast.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');

function oppna(rapport) {
  const dom = new JSDOM('<!doctype html><aside></aside><h1 id="title"></h1><main id="view"></main>', { runScripts: 'outside-only' });
  const w = dom.window;
  w.VyraFordrojning = { rapport: () => rapport };
  w.eval(fs.readFileSync(path.join(ROOT, 'live-control.js'), 'utf8'));
  w.VyraLiveControl.render();
  return w;
}
const m = (antal, snitt, max) => ({ antal, snitt, max });

test('LIVE-kontroll visar var tiden går och pekar ut den långsammaste sträckan', () => {
  const w = oppna({ nat: m(12, 7400, 9100), ko: m(12, 300, 900),
    strackor: { tiktok: m(12, 900, 1500), moln: m(12, 400, 800), ut: m(12, 5900, 8000) } });
  const d = w.document;
  assert.ok(d.querySelector('.lc-fordrojning'), 'rutan Var tiden går saknas');
  assert.equal(d.querySelector('[data-lc-fordrojning-total]').textContent, '≈ 7,2 s från TikTok till skärmen');
  assert.match(d.querySelector('[data-lc-fordrojning-rad]').textContent, /Mest tid går i vägen från VYRA till din skärm eller OBS \(5,9 s\)/);
  assert.match(d.querySelector('[data-lc-strackan="tiktok"]').textContent, /TIKTOK → VYRA\s*0,9 s\s*max 1,5 s/);
  assert.match(d.querySelector('[data-lc-strackan="ko"]').textContent, /ALERT-KÖN\s*0,3 s/);
});

test('utan mätningar står det att det mäts när första händelsen kommer, inga påhittade tal', () => {
  const w = oppna(null);
  const d = w.document;
  assert.equal(d.querySelector('[data-lc-fordrojning-total]').textContent, 'Mäts när första händelsen kommer');
  assert.deepEqual([...d.querySelectorAll('[data-lc-strackan] b')].map(b => b.textContent), ['—', '—', '—', '—']);
});

test('i appen (inga sträckor, bara hela vägen) visas hela tiden ändå', () => {
  const w = oppna({ nat: m(4, 350, 600), ko: m(0, 0, 0), strackor: { tiktok: m(0, 0, 0), moln: m(0, 0, 0), ut: m(0, 0, 0) } });
  assert.equal(w.document.querySelector('[data-lc-fordrojning-total]').textContent, '≈ 0,4 s från TikTok till skärmen');
});
