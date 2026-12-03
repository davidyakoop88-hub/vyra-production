'use strict';
// DEMOLÄGET i en riktig webbläsare (vyra-demo-lage.js + vyra-demo.js, David 2026-12-01).
//
// Startsidans telefon ska köra VYRA:s RIKTIGA widgetar. Det här provet kör hela vägen som startsidan
// kommer att göra: en sida på samma adress bäddar in studio.html?overlay=1&demo=1, väntar på
// { vyraDemoRedo }, skickar gåvor och en fan level-händelse med postMessage — och läser sedan vad
// widgetarna visar. Samtidigt finns en "kundlayout" i den riktiga lagringen, och provet kräver:
//   * kundens localStorage och sessionStorage är byte för byte orörda efteråt,
//   * servern fick inte ett enda API-anrop (/api/… eller /events) — bara statiska filer,
//   * widgetarna reagerade: topplistan, senaste gåvogivare, kampanjen och diamantmålet.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..'), { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const anrop = [];
function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''), fil = path.join(ROOT, rel);
    anrop.push('/' + rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end('nej'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}
let server, browser, bas, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webblasaren kunde inte starta'); server = await servera(); bas = `http://127.0.0.1:${server.address().port}`; });
test.after(async () => { if (browser) await browser.close(); if (server) await new Promise(r => server.close(r)); });

const KUNDENS = { 'vyra-state': JSON.stringify({ widgets: [{ id: 'kundens-mal', type: 'templateSocialGoal', x: 7, y: 9 }] }), 'vyra-extras': '{"kund":true}', 'vyra-active-scene': 'scen-kund' };
const lagring = page => page.evaluate(() => JSON.stringify({ l: Object.entries(localStorage).sort(), s: Object.entries(sessionStorage).sort() }));

test('demon kör de riktiga widgetarna och rör varken kundens lagring eller API:t', { skip, timeout: 90000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 1100 } });
  const page = await ctx.newPage();
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  await page.goto(`${bas}/404.html`);
  await page.evaluate(k => { for (const [n, v] of Object.entries(k)) localStorage.setItem(n, v); sessionStorage.setItem('vyra-flik', 'kund'); }, KUNDENS);
  const fore = await lagring(page);
  anrop.length = 0;

  // Som startsidan: bädda in demon och vänta på att den säger att den är redo.
  await page.evaluate(() => new Promise((klar, fel) => {
    const f = document.createElement('iframe');
    f.id = 'demo'; f.style.cssText = 'width:540px;height:960px;border:0';
    addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.vyraDemoRedo) klar(); });
    setTimeout(() => fel(new Error('demon blev aldrig redo')), 40000);
    f.src = 'studio.html?overlay=1&demo=1'; document.body.appendChild(f);
  }));
  const skicka = (namn, d) => page.evaluate(([namn, d]) => document.getElementById('demo').contentWindow.postMessage(Object.assign({ vyraDemo: namn }, d), location.origin), [namn, d]);
  await skicka('gava', { namn: 'sara', gava: 'Lion' });
  await skicka('gava', { namn: 'kim', gava: 'Rose', antal: 5 });

  const demo = page.frame({ url: /demo=1/ });
  assert.ok(demo, 'hittade inte demoramen');
  await demo.waitForFunction(() => /sara/.test(document.querySelector('.templatePgPodium')?.textContent || '')
    && /kim/.test(document.querySelector('.last-x-widget')?.textContent || ''), null, { timeout: 15000, polling: 100 });
  const syns = await demo.evaluate(() => ({
    widgets: state.widgets.map(w => w.type),
    podium: document.querySelector('.templatePgPodium').textContent.replace(/\s+/g, ' '),
    senaste: document.querySelector('.last-x-widget').textContent.replace(/\s+/g, ' '),
    kampanj: document.querySelector('.vyra-gcm').textContent.replace(/\s+/g, ' '),
    mal: state.widgets.find(w => w.type === 'templateSocialGoal').goalCurrent,
    fan: !!document.querySelector('.fan-level-up'),
    senasteDold: state.widgets.find(w => w.type === 'templateLastX').hidden === true,
    stoppade: VyraDemoLage.stoppade.length,
    demoLagring: localStorage.getItem('vyra-state')
  }));
  assert.deepEqual(syns.widgets, ['templateSocialGoal', 'templatePgPodium', 'templateGiftCampaign', 'templateLastX', 'templateFanLevel']);
  assert.match(syns.podium, /sara/); assert.match(syns.podium, /29\s?999/);
  assert.match(syns.senaste, /kim/i); assert.match(syns.senaste, /rose/i);
  assert.match(syns.kampanj, /Lion/);
  assert.equal(syns.mal, 29999 + 5, 'diamantmålet räknades inte upp');
  assert.ok(syns.fan, 'Fan Level Up ritades inte');
  assert.equal(syns.senasteDold, false);

  // Fan Level Up firas över mitten. Senaste gåvogivare (och topplistan, kampanjen) står kvar men
  // tonas ned till 30 % under firandet — att de försvann såg ut som en krasch (granskningen
  // 2026-12-03, femte varvet) — och kommer tillbaka i full styrka efteråt. Målet överst tonas aldrig.
  const opak = () => demo.evaluate(() => ({
    senaste: +getComputedStyle(document.querySelector('.last-x-widget')).opacity,
    mal: +getComputedStyle(document.querySelector('.social-goal')).opacity,
    dold: state.widgets.find(w => w.type === 'templateLastX').hidden === true
  }));
  await skicka('niva', { namn: 'HeartRiser', niva: 12 });
  await demo.waitForFunction(() => document.documentElement.classList.contains('vyra-demo-niva')
    && /HeartRiser/.test(document.querySelector('.fan-level-up')?.textContent || ''), null, { timeout: 10000, polling: 100 });
  await demo.waitForTimeout(600);
  const under = await opak();
  assert.equal(under.dold, false, 'Senaste gåvogivare doldes under Fan Level Up i stället för att tonas ned');
  assert.ok(Math.abs(under.senaste - 0.3) < 0.05, `Senaste gåvogivare har opacitet ${under.senaste} under firandet, inte 0,3`);
  assert.equal(under.mal, 1, 'målet tonades ned under Fan Level Up');
  await demo.waitForFunction(() => !document.documentElement.classList.contains('vyra-demo-niva')
    && +getComputedStyle(document.querySelector('.last-x-widget')).opacity === 1, null, { timeout: 12000, polling: 200 });
  assert.ok(syns.stoppade > 0, 'demon försökte inte ens nå API:t — då prövas inte skyddet');
  assert.doesNotMatch(String(syns.demoLagring), /kundens-mal/, 'demon såg kundens layout');

  const api = anrop.filter(u => /^\/(api|events)\b/.test(u) || !/\.[a-z0-9]+$/i.test(u));
  assert.deepEqual(api, [], `servern fick API-anrop från demon: ${api.join(', ')}`);
  assert.equal(await lagring(page), fore, 'kundens lagring ändrades av demon');
  assert.deepEqual(fel, []);
  await ctx.close();
});

test('demon lyssnar inte på okända meddelanden', { skip, timeout: 60000 }, async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${bas}/studio.html?overlay=1&demo=1`);
  await page.waitForFunction(() => !!window.VyraDemo, null, { timeout: 40000, polling: 100 });
  const fore = await page.evaluate(() => JSON.stringify(state.widgets.map(w => [w.type, w.goalCurrent])));
  await page.evaluate(() => {
    postMessage({ vyraDemo: 'radera-allt' }, location.origin);
    postMessage({ annat: 'gava' }, location.origin);
    postMessage('gava', location.origin);
  });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => JSON.stringify(state.widgets.map(w => [w.type, w.goalCurrent]))), fore);
  assert.equal(await page.evaluate(() => VyraDemo.skicka('finns-inte')), false);
  await ctx.close();
});
