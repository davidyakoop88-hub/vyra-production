'use strict';
// LIKE FOUNTAIN · PORTAL: hjärtmodellerna och tittarnas banor (2026-11-29, Davids testade förhandsvisning).
//
// Kraven som provas i en riktig webbläsare:
//   - fem modeller (Glansigt glas, Neonkontur, Seriehjärta, Tvåtonat hjärta, Kromhjärta) väljs i panelen och ritas
//   - fem och tio samtidiga tittare: varsin bana och varsin färg, samma hjärtstorlek i båda fallen
//   - hjärtan och profilbilder håller sig i nedersta 40 % av widgeten
//   - efter var tionde hjärta pausar bara den tittarens bana medan profilbilden studsar, sedan går banan vidare
//   - det stora samlingshjärtat startar aldrig
//   - en befintlig layout utan modellfält visar widgeten som förut (Glansigt glas)
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..'), { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp' };
function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''), fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end('nej'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}
let server, browser, bas, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webblasaren kunde inte starta'); server = await servera(); bas = `http://127.0.0.1:${server.address().port}`; });
test.after(async () => { if (browser) await browser.close(); if (server) await new Promise(r => server.close(r)); });

async function sida() {
  const page = await browser.newPage({ viewport: { width: 1300, height: 950 } });
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  await page.goto(`${bas}/studio.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.render === 'function' && !!window.VyraSessionState && !!window.VyraLikePortal, null, { timeout: 30000, polling: 100 });
  await page.evaluate(async () => { await window.VyraSessionState.projectLocalSession(); window.toast = () => {}; state.widgets.length = 0; });
  return { page, fel };
}
const BILD = 'assets/images/test-profile.svg';
const MODELLER = ['glass', 'neon', 'comic', 'split', 'chrome'];
const malad = (page, id) => page.evaluate(id => {
  const cv = document.querySelector(`.widget[data-id="${id}"] canvas.lfp-duk`); if (!cv || !cv.width) return 0;
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0;
  for (let i = 3; i < d.length; i += 16) if (d[i] > 20) n++;
  return n;
}, id);
async function ny(page, falt) {
  return page.evaluate(f => {
    const w = Object.assign(VyraWidgets.create('catalog:likefountain:portal'), f || {});
    state.widgets.push(w); selected = w.id; view = 'editor'; render(); bind(); return w.id;
  }, falt);
}
// Tittarna skickar sina likes samtidigt, som i förhandsvisningen ("Spela tio tittare").
const skur = (page, id, antal, likes) => page.evaluate(([id, antal, likes, bild]) => {
  for (let i = 0; i < antal; i++) VyraLikePortal.tappa(id, likes, { username: 'Testtittare ' + (i + 1), profileImage: bild, __exaktaTesthjartan: true });
}, [id, antal, likes, BILD]);

// Följ skuren tills den är slut: alla ritade hjärtan och bilder, tittarnas pauser och hur många hjärtan var och en fått.
async function folj(page, id, sekunder) {
  return page.evaluate(([id, ms]) => new Promise(klar => {
    const ut = { hjartR: [], toppY: Infinity, pausade: new Set(), sist: null, tio: false, studsar: 0, form: false };
    const start = performance.now();
    (function varv() {
      const t = VyraLikePortal.tillstand(id);
      if (t) {
        ut.sist = t.tittare; ut.ko = t.ko; ut.ms = Math.round(performance.now() - start); ut.bubblor = t.bubblor; ut.tio = ut.tio || t.tio; ut.studsar = Math.max(ut.studsar, t.studsar); ut.form = ut.form || t.form;
        t.tittare.forEach(p => { if (p.pausad) ut.pausade.add(p.plats); });
        VyraLikePortal.ritat(id).forEach(o => {
          if (o.alfa < 0.05) return;
          ut.toppY = Math.min(ut.toppY, o.y - o.r);
          if (o.typ === 'hjarta' && !o.flyger) ut.hjartR.push(o.r);
        });
      }
      if (performance.now() - start > ms || (t && !t.aktiv && performance.now() - start > 1500)) { ut.pausade = Array.from(ut.pausade); klar(ut); return; }
      requestAnimationFrame(varv);
    })();
  }), [id, sekunder * 1000]);
}

test('panelen väljer bland de fem hjärtmodellerna och varje modell ritar', { skip, timeout: 120000 }, async () => {
  const { page, fel } = await sida();
  try {
    const id = await ny(page);
    await page.waitForTimeout(300);
    const val = await page.evaluate(() => Array.from(document.querySelectorAll('.properties select')).map(s => Array.from(s.options).map(o => o.textContent)).find(o => o.includes('Neonkontur')));
    assert.deepEqual(val, ['Glansigt glas', 'Neonkontur', 'Seriehjärta', 'Tvåtonat hjärta', 'Kromhjärta'], 'modellväljaren saknas i panelen');
    assert.equal(await page.evaluate(id => VyraLikePortal.modell(liveWidget(id)), id), 'glass', 'standard är Glansigt glas');
    assert.equal(await page.$('.properties #lfpPop, .properties [data-falt="fountainPopEvery"], #pr-fountainPopEvery'), null, 'fältet för det stora hjärtat ska vara borta');
    for (const m of MODELLER) {
      // Välj i panelen som streamern gör: select-elementet i panelen, inte fältet direkt.
      await page.evaluate(m => {
        const s = Array.from(document.querySelectorAll('.properties select')).find(x => Array.from(x.options).some(o => o.value === 'chrome'));
        s.value = m; s.dispatchEvent(new Event('change', { bubbles: true })); s.dispatchEvent(new Event('input', { bubbles: true }));
      }, m);
      await page.waitForTimeout(150);
      assert.equal(await page.evaluate(id => liveWidget(id).fountainHeartStyle, id), m, `panelen sparade inte modellen ${m}`);
      await page.evaluate(id => VyraLikePortal.glom(id), id);
      await skur(page, id, 5, 4);
      await page.waitForTimeout(1600);
      assert.ok(await malad(page, id) > 50, `modellen ${m} ritade inga hjärtan`);
    }
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

for (const [antal, likes] of [[5, 10], [10, 12]]) {
  test(`${antal} samtidiga tittare × ${likes} likes: varsin bana och färg, höjdgräns, studs och paus per tittare`, { skip, timeout: 120000 }, async () => {
    const { page, fel } = await sida();
    try {
      // En äldre layout med Stort hjärta var 30 ska ändå aldrig få samlingshjärtat.
      const id = await ny(page, { fountainPopEvery: 30, fountainHeartStyle: 'neon' });
      await page.waitForTimeout(300);
      await skur(page, id, antal, likes);
      const t0 = await page.evaluate(id => VyraLikePortal.tillstand(id), id);
      assert.equal(t0.tittare.length, antal);
      assert.equal(new Set(t0.tittare.map(p => p.plats)).size, antal, 'två tittare delar bana');
      assert.equal(new Set(t0.tittare.map(p => p.fnr)).size, antal, 'två tittare delar färg');
      assert.equal(t0.tio, antal > 5, 'fel antal banor');
      const ut = await folj(page, id, 26);
      assert.equal(ut.form, false, 'det stora samlingshjärtat startade');
      // Var och en fick alla sina hjärtan: banan fortsatte efter pausen.
      assert.deepEqual(ut.sist.map(p => p.hjartan), Array(antal).fill(likes), "någon bana fortsatte inte efter pausen " + JSON.stringify({ ko: ut.ko, ms: ut.ms, b: ut.bubblor, st: ut.studsar, p: ut.sist }));
      assert.equal(ut.studsar, antal, 'en profilstuds per tittare efter tionde hjärtat');
      assert.equal(ut.pausade.length, antal, 'varje tittares bana ska pausa vid sin studs');
      // Nedersta 40 %: designens rum är 768 högt, gränsen går vid 0,6 · 768.
      assert.ok(ut.toppY >= 768 * 0.6, `något steg över höjdgränsen: överkant ${ut.toppY.toFixed(1)}`);
      // Samma hjärtstorlek vid fem och tio tittare: storleken beror inte på antalet (lagras per prov nedan).
      const max = Math.max(...ut.hjartR);
      STORLEK[antal] = max;
      assert.ok(max > 5 && max < 30, `orimlig hjärtstorlek ${max}`);
      assert.deepEqual(fel, []);
    } finally { await page.close(); }
  });
}
const STORLEK = {};
test('hjärtstorleken är densamma vid fem och tio tittare', { skip }, () => {
  assert.ok(STORLEK[5] && STORLEK[10], 'proven ovan kördes inte');
  // Hjärtana har fem storlekar (14–28) och andas ±4 %; största ritade radien ska ligga inom det.
  assert.ok(Math.abs(STORLEK[5] - STORLEK[10]) / STORLEK[5] < 0.1, `5 tittare: ${STORLEK[5].toFixed(1)}, 10 tittare: ${STORLEK[10].toFixed(1)}`);
});

test('en befintlig layout utan modellfält visar widgeten som förut', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida();
  try {
    // Så som portalen sparades före modellerna: ingen fountainHeartStyle, Stort hjärta var 1000.
    // Widgeten skapas som en sparad layout: katalogens post med modellfältet borttaget och det gamla Stort hjärta var 1000.
    const id = await page.evaluate(() => {
      const w = VyraWidgets.create('catalog:likefountain:portal');
      delete w.fountainHeartStyle; w.fountainPopEvery = 1000;
      state.widgets.push(w); view = 'editor'; selected = null; render(); bind(); return w.id;
    });
    await page.waitForTimeout(400);
    const still = await page.evaluate(id => { const el = document.querySelector(`.editor-shell .canvas .widget[data-id="${id}"] .lfp-still`); return el ? getComputedStyle(el).display : null; }, id);
    assert.ok(still && still !== 'none', 'förhandsbilden syns inte för den gamla layouten');
    assert.equal(await page.evaluate(id => VyraLikePortal.modell(liveWidget(id)), id), 'glass');
    await page.evaluate(() => dispatchEvent(new CustomEvent('vyra-live-event', { detail: { type: 'like', at: Date.now(), count: 12, username: 'Sara', profileImage: 'assets/images/test-profile.svg' } })));
    await page.waitForTimeout(1200);
    assert.ok(await malad(page, id) > 50, 'riktiga likes gav inga hjärtan i den gamla layouten');
    assert.equal((await page.evaluate(id => VyraLikePortal.tillstand(id), id)).form, false);
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});
