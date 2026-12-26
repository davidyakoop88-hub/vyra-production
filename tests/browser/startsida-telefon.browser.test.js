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

// STILLBILD TILLS TRYCK (David 2026-12-22): på smal skärm laddas demon först när någon trycker på
// telefonen. Prov som gäller layouten väntar på stillbilden; prov som gäller demon trycker igång den.
async function stillbildRedo(page) {
  await page.waitForFunction(() => { const b = document.querySelector('[data-telefon-stillbild]'); return b && !b.hidden && b.complete && b.naturalWidth > 0; }, null, { timeout: 20000 });
}
async function tryckIgangDemon(page) {
  await stillbildRedo(page);
  await page.tap('.hero-mobil');
  await page.waitForSelector('[data-telefon].telefon-redo', { timeout: 40000 });
}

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
    await stillbildRedo(page);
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
    await tryckIgangDemon(page);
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

// GRANSKNINGEN 2026-12-03, trettonde varvet: heron visade sara 420 / leo 380 / mira 320 i Top Like
// medan chatten redan sa "@mira tryckte 480 likes", och en ny chattrad kunde fångas halvgenomskinlig
// mitt i sin inglidning. Varje bildruta ska stämma: står raden om miras 480 likes i chatten är mira
// etta med 480 i listan, och ingen chattrad är på väg in.
test('heron: chatten och Top Like-listan stämmer i varje bildruta, och ingen chattrad glider in', { skip, timeout: 90000 }, async () => {
  // Med overlayns riktiga aktivering: provriggens utväg visar annars widgetar som inte fått händelser.
  const webblasare = await startaWebblasare({ aktivering: true });
  const { ctx, page, fel } = await oppna({ webblasare });
  try {
    const m = await page.evaluate(() => new Promise(klar => {
      const ut = [], slut = Date.now() + 9000;
      let sett = false;
      (function prov() {
        const chatt = document.querySelector('[data-telefon-chatt]');
        const d = document.querySelector('[data-telefon-ram]').contentDocument;
        const etta = d && d.querySelector('.vyra-toplike .tl-plats.p1');
        const lista = etta ? etta.querySelector('.tl-namn').textContent.trim() + ' ' + etta.querySelector('.tl-antal').textContent.replace(/\D/g, '') : '';
        if (/@mira tryckte 480 likes/.test(chatt.textContent)) { sett = true; if (lista !== 'mira 480') ut.push(`chatten säger 480 medan listans etta är "${lista}"`); }
        // Fjortonde varvet: samma slutläge i varje bild — syns Top Like är mira etta med 480.
        const tl = d && d.querySelector('.canvas > .vyra-toplike');
        if (tl && tl.getClientRects().length && +getComputedStyle(tl).opacity > 0.5 && lista !== 'mira 480') ut.push(`Top Like syns med "${lista}" som etta`);
        for (const li of chatt.children) {
          const cs = getComputedStyle(li);
          if (+cs.opacity < 1 || cs.transform !== 'none') ut.push(`"${li.textContent}" ritas med opacitet ${cs.opacity} och ${cs.transform}`);
        }
        if (Date.now() < slut) setTimeout(prov, 40); else klar({ brott: [...new Set(ut)], sett });
      })();
    }));
    assert.ok(m.sett, 'heron kom aldrig fram till miras 480 likes');
    assert.deepEqual(m.brott, []);
    assert.deepEqual(fel, []);
  } finally { await ctx.close(); await webblasare.close() }
});

// FJORTONDE VARVET: chatten ska låta som tittare och passa stunden, och händelser står som händelser.
// "@noah tack för gåvan" och "@lina tack alla som skickade" lät som streamern, "@lina mira tar
// ledningen snart" stod när mira redan ledde, och matchstarten stod som en tittares rad ("@leo matchen
// börjar!"). Fan Level Up skrev "@mira" medan alla andra widgetar skriver namnet utan @.
test('dator: chatten låter som tittare, matchstarten är en händelse och Fan Level Up skriver mira utan @', { skip, timeout: 150000 }, async () => {
  const { ctx, page, fel } = await oppna();
  try {
    const rader = {}, brott = [];
    for (const steg of ['toplike', 'paket', 'mvp', 'gifter', 'fan']) {
      await tillSteg(page, steg);
      rader[steg] = new Set();
      for (let i = 0; i < 14; i++) {
        await page.waitForTimeout(500);
        const lis = await page.evaluate(() => [...document.querySelectorAll('[data-telefon-chatt] li')].map(li => ({
          text: li.textContent, system: li.classList.contains('system'), namn: !!li.querySelector('b') })));
        lis.forEach(l => rader[steg].add(JSON.stringify(l)));
        if (steg === 'paket') {
          const sist = lis[lis.length - 1];
          if (i > 4 && !(sist && sist.system && !sist.namn)) brott.push(`20:30: sista raden är inte matchstarten som händelse: ${JSON.stringify(sist)}`);
        }
        if (steg === 'fan') {
          const namn = await page.frame({ url: /demo=1/ }).evaluate(() => { const n = document.querySelector('.fan-level-up .fa-namn'); return n && n.getClientRects().length ? n.textContent : null; });
          if (namn && /@/.test(namn)) brott.push(`Fan Level Up skriver "${namn}"`);
        }
      }
    }
    for (const [steg, set] of Object.entries(rader)) {
      for (const l of [...set].map(JSON.parse)) {
        if (!l.system && /tack[^!]*(gåv|skickade)/i.test(l.text)) brott.push(`${steg}: tittaren låter som streamern: "${l.text}"`);
        if (steg === 'toplike' && /tar ledningen/.test(l.text)) brott.push(`20:02: "${l.text}" när mira redan leder`);
      }
    }
    assert.ok([...rader.paket].some(s => /Matchen har börjat/.test(s)), 'matchstarten kom aldrig i chatten');
    assert.deepEqual([...new Set(brott)], []);
    assert.deepEqual(fel, []);
  } finally { await ctx.close() }
});

// FJORTONDE VARVET: på telefonens första skärm stod "19:55 Innan du går live" med första pricken tänd
// under telefonen medan heron visade LIVE och Top Like. Raden och prickarna syns inte medan heron
// spelar, och när kvällen tagit över säger raden samma steg som telefonen.
test('telefon: stegraden säger aldrig något annat än telefonen', { skip, timeout: 90000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  try {
    const page = await ctx.newPage();
    await page.route(/\/api\/|tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
    await page.goto(`${bas}/index.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => /LIVE/.test(document.querySelector('[data-telefon-status]').textContent), null, { timeout: 60000, polling: 200 });
    const syns = () => page.evaluate(() => ({
      rad: getComputedStyle(document.querySelector('[data-steg-rad]')).visibility !== 'hidden' && +getComputedStyle(document.querySelector('[data-steg-rad]')).opacity > 0.1,
      prickar: getComputedStyle(document.querySelector('[data-steg-prickar]')).visibility !== 'hidden',
      widget: document.querySelector('[data-telefon-widget]').textContent }));
    // Raden tonas bort på .3s när sidan öppnas. Sidan är dold medan sessionen kollas (vyra-kollar-session); gick
    // den kollen fort mätte provet mitt i toningen (CI 2026-12-26). Vänta ut den: raden ska bli dold och förbli det.
    await page.waitForFunction(() => ['[data-steg-rad]', '[data-steg-prickar]'].every(v => getComputedStyle(document.querySelector(v)).visibility === 'hidden'), null, { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(400);
    assert.deepEqual(await syns().then(s => [s.rad, s.prickar]), [false, false], 'stegraden syns under heron');
    // Kvällen: telefonen rullas upp, raden kommer fram och 20:02 sveps in — telefonen visar Top Like.
    await page.evaluate(() => { const r = document.querySelector('.hero-mobil').getBoundingClientRect(); scrollBy({ top: r.top - 12, behavior: 'instant' }); });
    await page.evaluate(() => { const rad = document.querySelector('[data-steg-rad]'), e = document.querySelector('[data-steg="toplike"]'); rad.scrollTo({ left: e.offsetLeft - rad.offsetLeft - 16, behavior: 'instant' }); });
    await page.waitForFunction(() => document.querySelector('[data-telefon-widget]').textContent === 'Top Like', null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const s = await syns();
    assert.deepEqual([s.rad, s.prickar], [true, true], 'stegraden kom aldrig fram när kvällen tog över');
  } finally { await ctx.close() }
});

// Trettonde varvet: widgetarnas småtext (STREAK, NY NIVÅ UPPLÅST, LV. 24 → 25, LEVEL UP, Guardians
// undertext, Top Likes NY ETTA!) ritades 5–10 px på en datorskärm. All text med bokstäver eller
// siffror i widgeten som syns ska vara minst 11 px hög på skärmen, Guardians namn står inte i
// antikva, och Guardian visar avatar 1 som de andra stegen.
test('dator: texten i telefonens widgetar är minst 11 px, och Guardian har avatar 1', { skip, timeout: 150000 }, async () => {
  const { ctx, page, fel } = await oppna();
  try {
    const brott = [];
    for (const [steg, vanta] of [['toplike', 3400], ['streak', 3200], ['gifter', 3000], ['fan', 3000], ['guardian', 2600]]) {
      await page.evaluate(s => { const e = document.querySelector(`[data-steg="${s}"]`); const b = e.getBoundingClientRect(); scrollBy({ top: b.top + b.height / 2 - innerHeight / 2, behavior: 'instant' }); }, steg);
      await page.waitForTimeout(vanta);
      const m = await page.evaluate(() => {
        const ram = document.querySelector('[data-telefon-ram]'), d = ram.contentDocument, k = ram.getBoundingClientRect().width / d.documentElement.clientWidth;
        const ut = [];
        let typsnitt = null, avatar = null;
        for (const w of d.querySelectorAll('.canvas > .widget')) {
          const ws = getComputedStyle(w);
          if (!w.getClientRects().length || ws.display === 'none' || +ws.opacity < 0.5) continue;
          const tw = d.createTreeWalker(w, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = tw.nextNode())) {
            const text = n.textContent.trim();
            if (!/[\p{L}\p{N}]{2,}|[\p{L}\p{N}]\s*[.!→]/u.test(text)) continue;
            const el = n.parentElement, cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const r = d.createRange(); r.selectNodeContents(n); const bb = r.getBoundingClientRect();
            if (!bb.width) continue;
            // Teckenhöjden på skärmen: fontstorleken gånger all skalning (zoom, transform, ramen).
            const skala = bb.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2);
            const px = parseFloat(cs.fontSize) * (isFinite(skala) && skala > 0 ? skala : 1) * k;
            if (px < 11) ut.push(`"${text.slice(0, 24)}" ${px.toFixed(1)} px`);
          }
          const namn = w.querySelector('.ge-namn'); if (namn) typsnitt = getComputedStyle(namn).fontFamily;
          if (w.matches('.guardian-emblem')) { const bild = w.querySelector('.ge-avatar img'); avatar = bild ? bild.getAttribute('src') : ''; }
        }
        return { ut, typsnitt, avatar };
      });
      m.ut.forEach(t => brott.push(`${steg}: ${t}`));
      if (steg === 'guardian') {
        assert.match(m.avatar || '', /test-profile\.svg/, `Guardian visar inte avatar 1 (${m.avatar})`);
        assert.doesNotMatch(m.typsnitt || '', /Cinzel/, 'Guardians namn står fortfarande i Cinzel');
      }
    }
    assert.deepEqual(brott, [], 'för liten text i telefonen:\n  ' + brott.join('\n  '));
    assert.deepEqual(fel, []);
  } finally { await ctx.close() }
});

// FEMTONDE VARVET: Top Like stod ~50 px till höger om telefonens mitt på första skärmen. Zoomen
// glider 0,9 s, och demon mätte widgeten mitt i glidningen men räknade tillbaka med glidningens mål
// — första siktet blev fel och rättades först vid nästa mätning (1,3 s). Nu ska siktet sättas rätt
// från början: zoomens förskjutning får inte flytta sig efter att Top Like syns, och när glidningen
// är klar står listans text mitt i telefonen.
for (const [namn, vy] of [['dator', { viewport: { width: 1440, height: 900 } }], ['telefon', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
  test(`${namn}: heron riktar Top Like en gång, mitt i telefonen`, { skip, timeout: 90000 }, async () => {
    const webblasare = await startaWebblasare({ aktivering: true });
    const ctx = await webblasare.newContext(vy);
    try {
      const page = await ctx.newPage();
      await page.route(/\/api\/|tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
      await page.goto(`${bas}/index.html`, { waitUntil: 'load' });
        if (namn === 'telefon') await tryckIgangDemon(page);
      else await page.waitForSelector('[data-telefon].telefon-redo', { timeout: 40000 });
      const demo = page.frame({ url: /overlay=1/ });
      await demo.waitForFunction(() => { const tl = document.querySelector('.canvas > .vyra-toplike'); return tl && tl.getClientRects().length && +getComputedStyle(tl).opacity > 0.5 && document.documentElement.classList.contains('vyra-demo-fokus'); }, null, { timeout: 30000, polling: 20 });
      const m = await demo.evaluate(() => new Promise(klar => {
        const lagen = new Set(), slut = Date.now() + 2800;
        (function prov() {
          lagen.add(getComputedStyle(document.documentElement).getPropertyValue('--vyra-demo-x').trim());
          if (Date.now() < slut) return setTimeout(prov, 30);
          const tl = document.querySelector('.canvas > .vyra-toplike');
          const tecken = [...tl.querySelectorAll('*')].flatMap(n => [...n.childNodes].filter(t => t.nodeType === 3 && t.nodeValue.trim()).map(t => { const r = document.createRange(); r.selectNodeContents(t); return r.getBoundingClientRect(); })).filter(r => r.width);
          const v = Math.min(...tecken.map(r => r.left)), h = Math.max(...tecken.map(r => r.right));
          klar({ lagen: [...lagen], mitt: Math.round((v + h) / 2 - innerWidth / 2), bredd: innerWidth });
        })();
      }));
      assert.ok(m.lagen.length <= 2, `zoomen siktade om efter att Top Like syntes: ${m.lagen.join(' → ')}`);
      assert.ok(Math.abs(m.mitt) <= m.bredd * 0.02, `Top Likes text står ${m.mitt} px från telefonens mitt (ramen är ${m.bredd} px)`);
    } finally { await ctx.close(); await webblasare.close() }
  });
}

// FEMTONDE VARVET: menyns "Widgetar" landade med telefonen 22 px ner och villkorslänkens
// nederkant ("Så fungerar provperioden") och understrykning kvar överst — en lös grå linje.
test('telefon: menyns Widgetar visar telefonen överst utan en bit av villkorslänken ovanför', { skip, timeout: 60000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  try {
    const page = await ctx.newPage();
    await page.route(/\/api\/|tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
    await page.goto(`${bas}/index.html`, { waitUntil: 'load' });
    await stillbildRedo(page);
    await page.click('[data-natt-meny]');
    // Vänta tills glidningen är KLAR (scrollend). Förut lämnade villkoret ett löfte till
    // waitForFunction med polling, och ett löfte räknas som sant direkt: provet väntade bara 250 ms
    // och mätte ibland vid 267 px i stället för 271 ("länken sticker ner 0.4 px"). Uppmätt på GitHub.
    await page.evaluate(() => { window.__glidningKlar = false; addEventListener('scrollend', () => { if (scrollY > 0) window.__glidningKlar = true; }); });
    await page.click('#natt-meny a[href="#kvallen"]');
    await page.waitForFunction(() => window.__glidningKlar, null, { timeout: 8000 });
    const m = await page.evaluate(() => ({ lank: document.querySelector('.hero-villkor a').getBoundingClientRect().bottom, telefon: document.querySelector('.hero-mobil').getBoundingClientRect().top, ankare: document.querySelector('#kvallen').getBoundingClientRect().top, y: scrollY, rader: [...document.querySelectorAll('.hero-text p.lead, .hero-villkor')].map(e => Math.round(e.getBoundingClientRect().height)).join('/') }));
    assert.ok(m.lank <= 0, `villkorslänken sticker ner ${m.lank.toFixed(1)} px på skärmen ovanför telefonen (ankaret ${m.ankare.toFixed(1)}, telefonen ${m.telefon.toFixed(1)}, scrollY ${m.y}, höjder ${m.rader})`);
    assert.ok(m.telefon >= 0 && m.telefon <= 16, `telefonens överkant står ${m.telefon.toFixed(1)} px ner`);
  } finally { await ctx.close() }
});

// FEMTONDE VARVET: upp till tre hjärtan var 0,8:e sekund från samma punkt blev en grumlig klump
// ovanför hjärtknappen (nio på en gång, två hjärtan 2 px från varandra). Högst fyra åt gången, och
// inga två får täcka varandra.
test('hjärtana stiger utspridda, högst fyra åt gången', { skip, timeout: 60000 }, async () => {
  const { ctx, page } = await oppna();
  try {
    await page.waitForFunction(() => document.querySelectorAll('[data-telefon-hjartan] i').length > 0, null, { timeout: 30000, polling: 200 });
    const m = await page.evaluate(() => new Promise(klar => {
      let flest = 0; const nara = [], slut = Date.now() + 5000;
      (function prov() {
        const h = [...document.querySelectorAll('[data-telefon-hjartan] i')].filter(i => +getComputedStyle(i).opacity > 0.3).map(i => { const r = i.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; });
        flest = Math.max(flest, h.length);
        for (let a = 0; a < h.length; a++) for (let c = a + 1; c < h.length; c++) { const d = Math.hypot(h[a][0] - h[c][0], h[a][1] - h[c][1]); if (d < h[a][2] * 0.5) nara.push(d.toFixed(1)); }
        if (Date.now() < slut) setTimeout(prov, 50); else klar({ flest, nara });
      })();
    }));
    assert.ok(m.flest <= 4, `${m.flest} hjärtan samtidigt`);
    assert.deepEqual(m.nara, [], 'hjärtan ovanpå varandra (avstånd mellan mittpunkterna i px)');
  } finally { await ctx.close() }
});
