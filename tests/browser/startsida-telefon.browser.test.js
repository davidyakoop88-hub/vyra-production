'use strict';
// STARTSIDANS TELEFON (landing-telefon.js, David 2026-12-01: "lägger vi våra widget i den video ska
// förklara allt där").
//
// Telefonen laddar VYRA:s riktiga overlay i demoläge och skickar händelser dit. Provet kör det som en
// besökare gör: öppnar startsidan, väntar tills telefonen är redo, rullar till ett steg i kvällen — och
// läser sedan i demoramen att stegets händelse tände just den widgeten (20:14: @sara skickar Lion, och
// Top Gift tänds med hennes namn), och ingen annan (David 2026-12-03: "jag vill inte alla ska synas
// samtigt"). Det finns ingen provgåva-knapp. Dessutom: chatten skriver på besökarens språk, och vid
// reducerad rörelse stiger inga hjärtan.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..'), { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.mp4': 'video/mp4', '.ico': 'image/x-icon' };
function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html', fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end('nej'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}
let server, browser, bas, skip = hoppaOver();
test.before(async () => { if (skip) return; browser = await startaWebblasare(); if (!browser) throw new Error('webblasaren kunde inte starta'); server = await servera(); bas = `http://127.0.0.1:${server.address().port}`; });
test.after(async () => { if (browser) await browser.close(); if (server) await new Promise(r => server.close(r)); });

async function oppna(opt = {}) {
  const ctx = await (opt.webblasare || browser).newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: opt.lugn ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  // Ingen riktig server bakom: inloggningskollen och TikToks video får svara tomt.
  await page.route(/\/api\/|tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto(`${bas}/index.html${opt.sok || ''}`, { waitUntil: 'load' });
  await page.waitForSelector('[data-telefon].telefon-redo', { timeout: 40000 });
  return { ctx, page, fel };
}

// Widgetarna som syns i demoramen just nu (overlayns duk), med sin text.
const synligaWidgetar = demo => demo.evaluate(() => [...document.querySelectorAll('.canvas > .widget')].filter(w => {
  const cs = getComputedStyle(w), r = w.getBoundingClientRect();
  return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.5 && r.width > 4 && r.height > 4 && !w.classList.contains('widget-hidden');
}).map(w => ({ klass: w.className, text: w.textContent.replace(/\s+/g, ' ') })));
const tillSteg = (page, s) => page.evaluate(s => { const e = document.querySelector(`[data-steg="${s}"]`); const b = e.getBoundingClientRect(); scrollBy(0, b.top + b.height / 2 - innerHeight / 2); }, s);

test('20:14 i kvällen: Lion från @sara tänder Top Gift med hennes namn, och bara den', { skip, timeout: 90000 }, async () => {
  const { ctx, page, fel } = await oppna({ lugn: true });
  try {
    assert.equal(await page.locator('[data-telefon-gava-knapp], .telefon-prova').count(), 0, 'en provgåva-knapp står kvar');
    const gavovideo = []; page.on('request', r => { if (/tiktokcdn\.com/.test(r.url())) gavovideo.push(r.url()); });
    await tillSteg(page, 'topgift');
    const demo = page.frame({ url: /demo=1/ });
    assert.ok(demo, 'demoramen laddades inte');
    await demo.waitForFunction(() => /sara/.test(document.querySelector('.vyra-topgift')?.textContent || ''), null, { timeout: 15000, polling: 100 });
    await page.waitForFunction(() => /@sara skickade Lion/.test(document.querySelector('[data-telefon-chatt]').textContent), null, { timeout: 8000 });
    const syns = await synligaWidgetar(demo);
    assert.equal(syns.length, 1, `fler än Top Gift syns i telefonen: ${syns.map(w => w.klass).join(' | ')}`);
    assert.match(syns[0].klass, /vyra-topgift/);
    assert.match(syns[0].text, /sara/);
    assert.match(await page.evaluate(() => document.querySelector('[data-telefon-status]').textContent), /LIVE/);
    // Widgetens namn står bredvid EXEMPEL (designen har en krona i stället för rubriken), och
    // stegets chattrad står kvar medan vanliga repliker rullar förbi (granskningen, tionde varvet).
    assert.equal(await page.evaluate(() => document.querySelector('[data-telefon-widget]').textContent), 'Top Gift');
    // Lion visas med TikToks gåvoikon, inte med gåvovideons beskurna lejonhuvud (David 2026-12-03).
    assert.deepEqual(await demo.evaluate(() => ({
      ikon: [...document.querySelectorAll('.vyra-topgift img')].some(i => /8371_Lion\.png/.test(i.getAttribute('src') || '')),
      video: !!document.querySelector('.vyra-topgift .vyra-topgift-video') })), { ikon: true, video: false });
    assert.deepEqual(gavovideo, [], 'telefonen hämtade Lion-gåvans video');
    // Chatten rymmer fyra rader och får en ny var 1,9:e sekund: efter 10 s har raden passerat toppen.
    await page.waitForTimeout(10000);
    assert.match(await page.evaluate(() => document.querySelector('[data-telefon-chatt]').textContent), /@sara skickade Lion/,
      'raden om Lion rullade bort under Lion-steget');
    assert.deepEqual(fel, []);
  } finally { await ctx.close() }
});

// 20:35: matchen är slut när MVP tänds. TikToks matchstapel (TikTok-lagret i telefonen) visar
// slutresultatet med båda sidorna, och Battle MVP tänds med leo.
test('20:35 i kvällen: matchstapeln säger "Matchen slut" och Battle MVP tänds för leo', { skip, timeout: 90000 }, async () => {
  const { ctx, page, fel } = await oppna({ lugn: true });
  try {
    await tillSteg(page, 'mvp');
    const demo = page.frame({ url: /demo=1/ });
    await demo.waitForFunction(() => /leo/.test(document.querySelector('.battle-mvp')?.textContent || ''), null, { timeout: 15000, polling: 100 });
    // Telefonen skriver widgetens namn när demon svarat att MVP syns (liveSvar).
    await page.waitForFunction(() => document.querySelector('[data-telefon-widget]').textContent === 'Battle MVP', null, { timeout: 10000 });
    const m = await page.evaluate(() => {
      const el = document.querySelector('[data-telefon-match]');
      return { syns: !el.hidden && el.getBoundingClientRect().height > 0, text: el.textContent, namn: document.querySelector('[data-telefon-widget]').textContent };
    });
    assert.ok(m.syns, 'matchstapeln syns inte när MVP tänds');
    assert.match(m.text, /Matchen slut/);
    assert.match(m.text, /3\s005/);
    const syns = await synligaWidgetar(demo);
    assert.equal(syns.length, 1, `fler än Battle MVP syns: ${syns.map(w => w.klass).join(' | ')}`);
    assert.match(syns[0].klass, /battle-mvp/);
    // Stapeln hör till matchen: i nästa steg är den borta.
    await tillSteg(page, 'fl50');
    await page.waitForFunction(() => document.querySelector('[data-telefon-match]').hidden, null, { timeout: 10000 });
    assert.deepEqual(fel, []);
  } finally { await ctx.close() }
});

test('vid reducerad rörelse stiger inga hjärtan och heron spelar inte av sig själv', { skip, timeout: 60000 }, async () => {
  const { ctx, page } = await oppna({ lugn: true });
  try {
    await page.waitForTimeout(3500);
    const m = await page.evaluate(() => ({ hjartan: document.querySelectorAll('[data-telefon-hjartan] i').length,
      lejon: /skickade Lion/.test(document.querySelector('[data-telefon-chatt]').textContent) }));
    assert.equal(m.hjartan, 0, 'hjärtan stiger trots reducerad rörelse');
    assert.equal(m.lejon, false, 'heron spelade av sig själv trots reducerad rörelse');
  } finally { await ctx.close() }
});

test('chatten i telefonen skriver på engelska när sidan är på engelska', { skip, timeout: 60000 }, async () => {
  const { ctx, page } = await oppna({ lugn: true, sok: '?lang=en' });
  try {
    await tillSteg(page, 'streak');
    await page.waitForFunction(() => /@leo sent Rose ×18/.test(document.querySelector('[data-telefon-chatt]').textContent), null, { timeout: 10000 });
    const chatt = await page.evaluate(() => document.querySelector('[data-telefon-chatt]').textContent);
    assert.doesNotMatch(chatt, /[åäöÅÄÖ]/, `svensk text i den engelska chatten: ${chatt}`);
  } finally { await ctx.close() }
});

// GRANSKNINGEN 2026-12-03, åttonde varvet: på 390 × 664 tog telefon, Prova själv, prickarna och
// stegraden 669 px (Prova själv är borttagen sedan 2026-12-03; kravet gäller fortfarande), så när raden stod i nederkant låg telefonens överkant (@dinkanal, LIVE) mot
// skärmkanten. Allt ska rymmas med minst 16 px luft ovanför telefonen och 8 px under raden, och
// telefonen får inte bli smalare än 200 px för det (F33 i framsida-konto-yta).
test('telefon: telefonen, prickarna och stegraden ryms på 390 × 664 med luft ovanför', { skip, timeout: 60000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  try {
    const page = await ctx.newPage();
    await page.route(/\/api\/|tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
    await page.goto(`${bas}/index.html`, { waitUntil: 'load' });
    await page.waitForSelector('[data-telefon].telefon-redo', { timeout: 40000 });
    const m = await page.evaluate(() => {
      const tel = document.querySelector('.hero-mobil').getBoundingClientRect();
      const rad = document.querySelector('[data-steg-rad]').getBoundingClientRect();
      const prickar = document.querySelector('[data-steg-prickar]').getBoundingClientRect();
      return { hojd: Math.ceil(rad.bottom - tel.top), bredd: Math.round(tel.width),
        prickarSyns: prickar.height > 0 && prickar.top > tel.bottom && prickar.bottom < rad.top };
    });
    assert.ok(m.hojd <= 664 - 16 - 8, `telefon + knappar + prickar + stegrad är ${m.hojd} px — ryms inte med 16 px ovanför och 8 px under på 664`);
    assert.ok(m.bredd >= 200, `telefonen är ${m.bredd} px bred (minst 200)`);
    assert.ok(m.prickarSyns, 'prickarna står inte mellan telefonen och stegraden');
  } finally { await ctx.close() }
});

// GRANSKNINGEN 2026-12-03, tolfte varvet: i 20:30/20:35 stod telefonen 40–60 px högre än i de andra
// stegen. Felet låg i sidan, inte i skärmdumparna: ingressen står först i DOM:en men under stegraden
// på skärmen, webbläsarens rullningsankare valde den, och när raden bytte höjd mellan stegen höll
// webbläsaren ingressen still och flyttade telefonen. Sidan får aldrig rulla av sig själv när man
// sveper mellan stegen.
test('telefon: telefonen står still medan man sveper mellan kvällens steg', { skip, timeout: 120000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  try {
    const page = await ctx.newPage();
    await page.route(/\/api\/|tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
    await page.goto(`${bas}/index.html`, { waitUntil: 'load' });
    await page.waitForSelector('[data-telefon].telefon-redo', { timeout: 40000 });
    await page.evaluate(() => { const r = document.querySelector('.hero-mobil').getBoundingClientRect(); scrollBy({ top: r.top - 12, behavior: 'instant' }); });
    await page.waitForTimeout(600);
    const lagen = [];
    for (const s of ['toplike', 'paket', 'mvp', 'obs', 'guardian', 'streak']) {
      await page.evaluate(s => { const rad = document.querySelector('[data-steg-rad]'), e = document.querySelector(`[data-steg="${s}"]`); rad.scrollTo({ left: e.offsetLeft - rad.offsetLeft - 16, behavior: 'instant' }); }, s);
      await page.waitForTimeout(900);
      lagen.push([s, await page.evaluate(() => Math.round(document.querySelector('.hero-mobil').getBoundingClientRect().top))]);
    }
    assert.deepEqual(lagen.filter(([, y]) => y !== 12), [], `telefonens överkant flyttade sig: ${JSON.stringify(lagen)}`);
  } finally { await ctx.close() }
});

// GRANSKNINGEN 2026-12-03, nionde varvet: heron gick från "Inte live än" till "LIVE nu" 1,2 s innan
// Lionen kom, och overlayn visar en widget först vid dess första händelse — telefonen stod LIVE med
// en tom skärm mellan EXEMPEL och chatten. Provet mäter varje bildruta i heron och vid 19:55 → 20:14
// i kvällen. Sedan 2026-12-03 visar telefonen en widget i taget: så fort telefonen säger LIVE ska
// exakt en widget synas i overlayn — aldrig ingen, och aldrig flera samtidigt.
// Webblasaren startas med { aktivering: true }: provriggens utväg visar annars widgetarna utan
// händelser, och då syns inte den tomma skärmen.
test('telefonen säger aldrig LIVE med en tom overlay — varken i heron eller vid 20:14', { skip, timeout: 90000 }, async () => {
  const webblasare = await startaWebblasare({ aktivering: true });
  const { ctx, page } = await oppna({ webblasare });
  try {
    const matning = () => page.evaluate(() => {
      window.__tomLive = [];
      window.__liveRutor = 0;
      const ram = document.querySelector('[data-telefon-ram]'), status = document.querySelector('[data-telefon-status]');
      const fig = document.querySelector('.hero-mobil');
      const syns = () => {
        const d = ram.contentDocument; if (!d) return [];
        return [...d.querySelectorAll('.canvas > .widget')].filter(box => {
          const cs = d.defaultView.getComputedStyle(box), r = box.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.5 && r.height > 4 && !box.classList.contains('widget-hidden');
        }).map(box => box.className.split(' ')[1]);
      };
      const varv = () => {
        if (!window.__tomLive) return;
        if (/LIVE/.test(status.textContent) && !fig.classList.contains('telefon-fore')) {
          window.__liveRutor++;
          const s = syns(); if (s.length !== 1) window.__tomLive.push(Math.round(performance.now()) + ': ' + (s.join(', ') || 'inget'));
        }
        requestAnimationFrame(varv);
      };
      requestAnimationFrame(varv);
    });
    const resultat = () => page.evaluate(() => { const r = { tomma: window.__tomLive.slice(0, 5), antal: window.__tomLive.length, live: window.__liveRutor }; window.__tomLive = null; return r; });

    // Heron: från "Inte live än" genom Top Like.
    await matning();
    await page.waitForTimeout(5000);
    let r = await resultat();
    assert.ok(r.live > 0, 'telefonen gick aldrig live i heron');
    assert.equal(r.antal, 0, `heron: telefonen sa LIVE med tom eller full overlay i ${r.antal} bildrutor: ${r.tomma.join(' | ')}`);

    // Kvällen: 19:55 (inte live) och sedan 20:14 (Lion).
    const till = s => page.evaluate(s => { const e = document.querySelector(`[data-steg="${s}"]`); const b = e.getBoundingClientRect(); scrollBy(0, b.top + b.height / 2 - innerHeight / 2); }, s);
    await till('obs');
    await page.waitForFunction(() => document.querySelector('.hero-mobil').classList.contains('telefon-fore'), null, { timeout: 8000 });
    await matning();
    await till('topgift');
    await page.waitForFunction(() => !document.querySelector('.hero-mobil').classList.contains('telefon-fore'), null, { timeout: 8000 });
    await page.waitForTimeout(1500);
    r = await resultat();
    assert.ok(r.live > 0, 'telefonen gick aldrig live vid 20:14');
    assert.equal(r.antal, 0, `20:14: telefonen sa LIVE med tom eller full overlay i ${r.antal} bildrutor: ${r.tomma.join(' | ')}`);
  } finally { await ctx.close(); await webblasare.close() }
});
