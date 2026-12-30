'use strict';
// LAGERLISTAN I LAYOUT (lagerlista.js, 2026-12-02). Davids godkända mockup i en riktig webbläsare.
//
// VAD PROVEN MÄTER, punkt för punkt ur uppdraget:
//   * "Visa alla" finns inte (den gjorde alla dolda widgetar synliga i sändningen med ett klick).
//   * Rubriken räknar rätt ("6 widgetar · 1 dold"), två av samma sort heter "Top Gift" / "Top Gift 2",
//     och underraden finns bara när något avviker. Inga ▲/▼ eller papperskorg på raden.
//   * Ta bort sätter __vyraUserRemovedWidget (annars svarar serverns krympvakt 409 på varje sparning,
//     uppmätt 2026-10-10) och __vyraUserEmptiedWidgets när listan blir tom.
//   * Ångra återställer GENOM vyra-historik.js: samma widget-id tillbaka och historikens version
//     ändras av en angra(), inte av en egen kopia.
//   * Delete tar bort den valda widgeten, men aldrig när man skriver i ett fält.
//   * ⋯-menyn går att använda med tangentbordet och stängs med Esc och med klick utanför.
//   * Sökfältet finns först vid fler än 8 widgetar.
//   * Duken: hover på en rad ramar in widgeten, den valda har en vit ram, en dold widget får ett
//     spöke med etiketten Dold - och i overlay-läget finns INGET av det, och den dolda widgeten syns inte.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
// iPhone 14 som Playwright beskriver den. Utskriven här: tests/browser-rigg.test.js kräver att
// webbläsaren bara nås via tests/helpers/webblasare.js, inte via playwright-core direkt.
const IPHONE_14 = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1',
  viewport: { width: 390, height: 664 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const { seedaStudioState } = require('../helpers/seed-studio-state.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
    const fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) {
      res.writeHead(404); res.end('nej'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

let server, browser, bas;
const skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  server = await servera();
  bas = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});

const SEX = ['catalog:giftcampaign:karusell:landscape', 'catalog:topgift:premium:neon', 'catalog:toplike:basic-v2',
  'catalog:topgift:premium:neon', 'catalog:fanlevel50:royal', 'catalog:guardianemblem:model:emerald'];

async function oppnaLayout(page, nycklar = SEX) {
  await page.goto(`${bas}/studio.html?open=layout`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!document.querySelector('.editor-shell'), null, { timeout: 30000, polling: 100 });
  await page.waitForFunction(() => !!window.VyraLagerlista && !!window.VyraLagerlista.montera, null, { timeout: 30000, polling: 100 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.VyraSessionState?.projectLocalSession?.());
  const ids = await seedaStudioState(page, nycklar, {
    placering: nycklar.map((_, i) => ({ x: 20 + (i % 2) * 220, y: 20 + Math.floor(i / 2) * 300 }))
  });
  await page.evaluate(async () => {
    state.widgets.forEach((w, i) => { w.layer = i + 1 });
    state.widgets[state.widgets.length - 1].hidden = true;
    await save(); render();
  });
  await page.waitForFunction(n => document.querySelectorAll('.lagerlista-rader .lagerrad').length === n,
    nycklar.length, { timeout: 15000, polling: 100 });
  return ids;
}

test('raderna: rubrik, namn, underrad, inga gamla knappar och ingen "Visa alla"', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const ids = await oppnaLayout(page);
    const ut = await page.evaluate(() => ({
      text: document.body.innerText,
      visaAlla: !!document.querySelector('#showAllLiveLayers'),
      rubrik: document.querySelector('.lagerlista-huvud').innerText.replace(/\s+/g, ' ').trim(),
      rader: [...document.querySelectorAll('.lagerlista-rader .lagerrad')].map(r => ({
        id: r.dataset.layerId,
        namn: r.querySelector('.lagerrad-namn b').textContent,
        under: [...r.querySelectorAll('.lagerrad-namn small')].map(s => s.textContent),
        knappar: [...r.querySelectorAll(':scope>button')].map(b => b.className.split(' ').pop())
      })),
      gamla: document.querySelectorAll('.lagerlista .layer-delete, .lagerlista .layer-ordning, .lagerlista .layer-fram').length,
      lagg: document.querySelectorAll('.elements>#toggleWidgetCatalog').length
    }));
    assert.equal(ut.visaAlla, false, 'knappen Visa alla får inte finnas');
    assert.ok(!/Visa alla/.test(ut.text), '"Visa alla" står fortfarande på sidan');
    assert.equal(ut.rubrik, 'Lager 6 widgetar · 1 dold');
    // Översta lagret först: den dolda (sist skapad, högst lager) står överst.
    assert.deepEqual(ut.rader.map(r => r.id), ids.slice().reverse());
    assert.deepEqual(ut.rader.map(r => r.namn), ['Guardian · Grön aura', 'Fannivå 50', 'Toppgåva 2', 'Flest hjärtan', 'Toppgåva', 'Gåvokampanj']);
    assert.deepEqual(ut.rader[0].under, ['Dold för publiken']);
    assert.ok(ut.rader.slice(1).every(r => r.under.length === 0), 'synliga rader ska inte ha någon underrad');
    assert.deepEqual(ut.rader[1].knappar, ['lagerrad-val', 'lagerrad-las', 'lagerrad-oga', 'lagerrad-mer']);
    assert.equal(ut.gamla, 0);
    assert.equal(ut.lagg, 1, '+ Lägg till widget ska finnas kvar, en gång');

    // Låset: underraden "Låst på plats" och w.locked via widget-las.js.
    await page.click(`.lagerrad[data-layer-id="${ids[0]}"] .lagerrad-las`);
    await page.waitForFunction(id => state.widgets.find(w => w.id === id).locked === true, ids[0], { timeout: 5000 });
    assert.equal(await page.locator(`.lagerrad[data-layer-id="${ids[0]}"] .lagerrad-namn small`).innerText(), 'Låst på plats');
    assert.equal(await page.locator(`.canvas .widget[data-id="${ids[0]}"].widget-last`).count(), 1, 'låset ska nå duken');
  } finally { await page.close(); }
});

test('Ta bort sätter avsiktsflaggan, och Ångra återställer genom vyra-historik', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const ids = await oppnaLayout(page);
    await page.evaluate(() => { delete window.__vyraUserRemovedWidget; delete window.__vyraUserEmptiedWidgets });
    const v0 = await page.evaluate(() => VyraHistorik.version());
    const offer = ids[2];
    await page.click(`.lagerrad[data-layer-id="${offer}"] .lagerrad-mer`);
    await page.click('.lagerlista-meny [data-m="bort"]');
    await page.waitForFunction(id => !state.widgets.some(w => w.id === id), offer, { timeout: 5000 });
    const efter = await page.evaluate(() => ({
      flagga: window.__vyraUserRemovedWidget, tom: window.__vyraUserEmptiedWidgets,
      rad: document.querySelector('.lagerlista-angra')?.innerText.replace(/\s+/g, ' ').trim(), v: VyraHistorik.version(), stack: VyraHistorik.length(),
      dialog: !!document.querySelector('dialog[open]')
    }));
    assert.equal(efter.flagga, true, 'Ta bort måste sätta __vyraUserRemovedWidget, annars 409 från krympvakten');
    assert.equal(efter.tom, undefined, 'listan är inte tom');
    assert.equal(efter.rad, 'Flest hjärtan togs bort Ångra');
    assert.equal(efter.dialog, false, 'ingen fråga före borttagningen');
    assert.ok(efter.v > v0, 'borttagningen ska ha blivit en post i historiken');

    await page.click('.lagerlista-angra-knapp');
    // Ångra ritar om listan efter att historiken lagt tillbaka läget; på en tungt lastad maskin
    // kan raden komma ett par hundra ms efter state, så båda inväntas.
    await page.waitForFunction(id => state.widgets.some(w => w.id === id) && !!document.querySelector(`.lagerrad[data-layer-id="${id}"]`)
      && !document.querySelector('.lagerlista-angra-knapp'), offer, { timeout: 15000 });
    const tillbaka = await page.evaluate(id => ({
      v: VyraHistorik.version(), stack: VyraHistorik.length(), antal: state.widgets.length, ordning: state.widgets.map(w => w.id),
      rad: !!document.querySelector(`.lagerrad[data-layer-id="${id}"]`), angra: document.querySelector('.lagerlista-angra').innerText.trim()
    }), offer);
    assert.deepEqual(tillbaka.ordning, ids, 'samma widgetar i samma ordning, med samma id');
    // angra() tar översta posten ur ångra-stacken; en egen kopia + save() hade lagt till en.
    assert.equal(tillbaka.stack, efter.stack - 1, 'Ångra ska gå genom vyra-historik, inte lägga tillbaka en egen kopia');
    assert.ok(tillbaka.v > efter.v);
    assert.equal(tillbaka.rad, true);
    assert.equal(tillbaka.angra, '');
  } finally { await page.close(); }
});

test('Ångra försvinner om något annat hunnit hända i historiken', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const ids = await oppnaLayout(page);
    await page.evaluate(id => VyraLagerlista.taBort(id), ids[1]);
    await page.waitForSelector('.lagerlista-angra-knapp', { timeout: 5000 });
    // En annan ändring efteråt: nu är borttagningen inte längre den senaste posten.
    await page.evaluate(async () => { state.widgets[0].x += 40; await save(); render(); });
    await page.waitForFunction(() => !document.querySelector('.lagerlista-angra-knapp'), null, { timeout: 5000 });
    assert.equal(await page.evaluate(id => state.widgets.some(w => w.id === id), ids[1]), false);
  } finally { await page.close(); }
});

test('Delete tar bort den valda, men inte när man skriver; den sista sätter tom-flaggan', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const ids = await oppnaLayout(page, ['catalog:topgift:premium:neon']);
    await page.evaluate(() => { delete window.__vyraUserRemovedWidget; delete window.__vyraUserEmptiedWidgets });
    await page.evaluate(id => { selected = id; render() }, ids[0]);
    // I ett textfält är Backspace text, inte borttagning.
    await page.evaluate(() => {
      const f = document.createElement('input'); f.id = 'provfalt'; document.body.append(f); f.focus();
    });
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Delete');
    assert.equal(await page.evaluate(() => state.widgets.length), 1, 'Delete i ett fält tog bort widgeten');
    await page.evaluate(() => { document.querySelector('#provfalt').remove(); document.activeElement?.blur?.() });
    await page.keyboard.press('Delete');
    await page.waitForFunction(() => state.widgets.length === 0, null, { timeout: 5000 });
    const ut = await page.evaluate(() => ({ a: window.__vyraUserRemovedWidget, b: window.__vyraUserEmptiedWidgets, tom: document.querySelector('.lagerlista-tom')?.textContent }));
    assert.equal(ut.a, true);
    assert.equal(ut.b, true, 'när listan blir tom måste __vyraUserEmptiedWidgets sättas');
    assert.equal(ut.tom, 'Inga widgetar ännu.');
  } finally { await page.close(); }
});

test('⋯-menyn: tangentbord, Esc och klick utanför', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const ids = await oppnaLayout(page);
    const mer = `.lagerrad[data-layer-id="${ids[1]}"] .lagerrad-mer`;
    await page.focus(mer);
    await page.keyboard.press('Enter');
    await page.waitForSelector('.lagerlista-meny');
    const fokus = () => page.evaluate(() => document.activeElement?.dataset?.m || document.activeElement?.className);
    assert.equal(await fokus(), 'topp', 'första valet får fokus');
    assert.equal(await page.getAttribute(mer, 'aria-expanded'), 'true');
    await page.keyboard.press('ArrowDown');
    assert.equal(await fokus(), 'upp');
    await page.keyboard.press('End');
    assert.equal(await fokus(), 'bort');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.lagerlista-meny').count(), 0, 'Esc stänger');
    assert.match(await fokus(), /lagerrad-mer/, 'fokus tillbaka på ⋯');

    await page.click(mer);
    await page.waitForSelector('.lagerlista-meny');
    await page.mouse.click(900, 860);
    assert.equal(await page.locator('.lagerlista-meny').count(), 0, 'klick utanför stänger');
    assert.equal(await page.evaluate(n => state.widgets.length, 0), 6, 'klicket utanför gjorde inget annat');

    // Flytta ner med tangentbordet går genom flytta(): widgeten byter plats i stapeln.
    await page.focus(mer);
    await page.keyboard.press('Enter');
    await page.waitForSelector('.lagerlista-meny');
    const forut = await page.evaluate(id => state.widgets.find(w => w.id === id).layer, ids[1]);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForFunction(([id, l]) => state.widgets.find(w => w.id === id).layer < l, [ids[1], forut], { timeout: 5000 });
  } finally { await page.close(); }
});

test('sökfältet finns först vid fler än 8 widgetar och filtrerar raderna', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await oppnaLayout(page, Array(8).fill('catalog:topgift:premium:neon'));
    assert.equal(await page.locator('.lagerlista-sok').count(), 0, 'inget sökfält vid 8');
    await page.evaluate(async () => {
      state.widgets.push(Object.assign(VyraWidgets.create('catalog:fanlevel50:royal'), { x: 40, y: 40 }));
      await save(); render();
    });
    await page.waitForSelector('.lagerlista-sok', { timeout: 5000 });
    await page.fill('.lagerlista-sok', 'fan');
    // Mät det som syns (en låda med höjd), inte attributet: en display-regel kan slå ut hidden.
    const synliga = await page.evaluate(() => [...document.querySelectorAll('.lagerlista-rader .lagerrad')].filter(r => r.getBoundingClientRect().height > 0).map(r => r.querySelector('b').textContent));
    assert.deepEqual(synliga, ['Fannivå 50']);
  } finally { await page.close(); }
});

test('duken: hover-ram, vit ram på den valda och ett spöke för den dolda', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const ids = await oppnaLayout(page);
    await page.evaluate(id => { selected = id; render() }, ids[0]);
    await page.hover(`.lagerrad[data-layer-id="${ids[1]}"]`);
    const ut = await page.evaluate(([a, dold]) => {
      const box = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round) };
      const hov = document.querySelector('.lager-markor .lager-hover');
      const vald = document.querySelector('.lager-markor .lager-vald');
      const spoke = document.querySelector(`.lager-markor .lager-spoke[data-spoke="${dold}"]`);
      const widget = document.querySelector(`.canvas .widget[data-id="${a}"]`);
      return {
        hov: !!hov, vald: vald && box(vald), widget: widget && box(widget),
        valdFarg: vald && getComputedStyle(vald).outlineColor,
        spoke: !!spoke, etikett: spoke && getComputedStyle(spoke.querySelector('i'), '::after').content,
        doldVisas: getComputedStyle(document.querySelector(`.canvas [data-id="${dold}"]`)).display
      };
    }, [ids[0], ids[5]]);
    assert.equal(ut.hov, true, 'hover på raden ska rama in widgeten');
    assert.deepEqual(ut.vald, ut.widget, 'den vita ramen ska ligga på den valda widgeten');
    assert.equal(ut.valdFarg, 'rgb(255, 255, 255)');
    assert.equal(ut.spoke, true);
    assert.equal(ut.etikett, '"Dold"');
    assert.equal(ut.doldVisas, 'none', 'den dolda widgeten själv ska fortfarande vara dold');
  } finally { await page.close(); }
});

test('overlay-läget: ingen lagerlista, inga markeringar och den dolda widgeten syns inte', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  try {
    await page.goto(`${bas}/studio.html?overlay=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof render === 'function' && !!window.VyraWidgets, null, { timeout: 30000, polling: 100 });
    // Skriptsvansen laddas i parallella kedjor: vänta in den, annars mäter provet före lagerlista.js.
    await page.waitForFunction(() => !!window.VyraDoldaWidgetar || performance.now() > 9000, null, { timeout: 30000, polling: 200 });
    await page.waitForTimeout(2500);
    const ids = await seedaStudioState(page, SEX, { spara: false, valj: 0, vantaPaDuken: false,
      placering: SEX.map((_, i) => ({ x: 20 + (i % 2) * 220, y: 20 + Math.floor(i / 2) * 300 })) });
    await page.evaluate(() => { state.widgets[state.widgets.length - 1].hidden = true; render(); bind() });
    await page.waitForFunction(id => !!document.querySelector(`.canvas [data-id="${id}"]`), ids[5], { timeout: 15000, polling: 100 });
    await page.waitForTimeout(800);
    assert.match(await page.evaluate(() => document.documentElement.className), /overlay-output/, 'sidan är inte i overlay-läge');
    const ut = await page.evaluate(dold => ({
      skript: [...document.scripts].some(s => /lagerlista\.js/.test(s.src)),
      css: [...document.querySelectorAll('link')].some(l => /lagerlista\.css/.test(l.href)),
      lista: document.querySelectorAll('.lagerlista, .lager-markor, .lager-spoke, .lager-vald, .lager-hover, .lagerlista-meny').length,
      api: !!window.VyraLagerlista,
      dold: [...document.querySelectorAll(`[data-id="${dold}"]`)].map(el => {
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        return cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0;
      })
    }), ids[5]);
    assert.equal(ut.skript, false, 'lagerlista.js laddas i overlay-läget');
    assert.equal(ut.css, false, 'lagerlista.css laddas i overlay-läget');
    assert.equal(ut.api, false);
    assert.equal(ut.lista, 0, 'lagerlistans delar finns i OBS-utgången');
    assert.ok(ut.dold.length > 0 && ut.dold.every(Boolean), 'den dolda widgeten syns i overlayn');
  } finally { await page.close(); }
});

// ---- Granskningen av bilderna (2026-12-02, andra varvet) ------------------------------------------
// Svarta miniatyrer, knappen under listan på telefon, Ångra som såg ut som en rad, låset som såg
// avstängt ut, inget som visade att raderna går att dra, och en vald rad som liknade en fokusring.

test('miniatyren: en stilla klon av widgeten utan id, gjord om bara när widgetens state ändras', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const ids = await oppnaLayout(page);
    const topLikes = ids[2];
    const sel = `.lagerrad[data-layer-id="${topLikes}"] .lagerrad-tumme`;
    await page.waitForSelector(`${sel} .lagerrad-klon`, { timeout: 10000 });
    const fore = await page.evaluate(([sel, n]) => {
      const t = document.querySelector(sel), ram = t.querySelector('.lagerrad-klon'), k = ram.shadowRoot || ram, r = ram.getBoundingClientRect(), tr = t.getBoundingClientRect();
      return {
        // Skuggroten: widgetskript som letar med document.querySelector ska aldrig hitta miniatyren.
        iSkugga: !!ram.shadowRoot,
        idIListan: document.querySelectorAll('.lagerlista [id]').length,
        dataIdIListan: document.querySelectorAll('.lagerlista [data-id]').length,
        widgetarPaDuken: document.querySelectorAll('.canvas .widget[data-id]').length,
        inert: k.firstElementChild.hasAttribute('inert'),
        spelar: [...k.querySelectorAll('*')].map(n => getComputedStyle(n)).filter(cs => cs.animationName !== 'none' && cs.animationPlayState.split(',').some(x => x.trim() === 'running')).length,
        animerade: [...k.querySelectorAll('*')].filter(n => getComputedStyle(n).animationName !== 'none').length,
        // Klonen fyller rutan någorlunda - inte en prick mitt i det svarta.
        tackning: Math.min(r.width, tr.width) * Math.min(r.height, tr.height) / (tr.width * tr.height),
        n
      };
    }, [sel, ids.length]);
    assert.equal(fore.iSkugga, true, 'klonen ska ligga i en skuggrot: annars hittar widgetskriptens document.querySelector miniatyren före duken');
    assert.equal(fore.idIListan, 0, 'klonen får inte ta med id-attribut');
    assert.equal(fore.dataIdIListan, 0, 'klonen får inte ta med data-id: skript som letar efter widgetens nod hade hittat den');
    assert.equal(fore.widgetarPaDuken, fore.n);
    assert.equal(fore.inert, true);
    assert.equal(fore.spelar, 0, 'inga animationer ska gå i miniatyren');
    assert.ok(fore.tackning > 0.4, `miniatyren täcker bara ${Math.round(fore.tackning * 100)} % av rutan`);

    // Samma state: samma nod flyttas in i den nya raden.
    // Den fördröjda stillbilden (senare() i lagerlista.js, 1,5 s efter en render) byter noden en gång.
    // Vänta ut den, annars mäter provet den och inte en ny kloning.
    await page.waitForTimeout(2000);
    await page.evaluate(s => { window.__klon = document.querySelector(s + ' .lagerrad-klon'); render() }, sel);
    await page.waitForFunction(s => !!document.querySelector(s + ' .lagerrad-klon'), sel, { timeout: 5000 });
    assert.equal(await page.evaluate(s => document.querySelector(s + ' .lagerrad-klon') === window.__klon, sel), true,
      'render() utan ändring ska inte klona widgeten igen');
    // Flytt på duken ändrar inte utseendet: fortfarande samma nod.
    await page.evaluate(id => { state.widgets.find(w => w.id === id).x += 30; render() }, topLikes);
    assert.equal(await page.evaluate(s => document.querySelector(s + ' .lagerrad-klon') === window.__klon, sel), true);
    // Storleken ändrar utseendet: ny klon.
    await page.evaluate(id => { const w = state.widgets.find(w => w.id === id); w.widgetScale = (Number(w.widgetScale) || 1) * 0.8; render() }, topLikes);
    await page.waitForFunction(s => !!document.querySelector(s + ' .lagerrad-klon'), sel, { timeout: 5000 });
    assert.equal(await page.evaluate(s => document.querySelector(s + ' .lagerrad-klon') === window.__klon, sel), false,
      'en ändrad widget ska få en ny miniatyr');
  } finally { await page.close(); }
});

test('raden: lås med text, draghandtag, vald rad utan lila och Ångra med egen yta och nedräkning', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const ids = await oppnaLayout(page);
    await page.evaluate(id => { selected = id; render() }, ids[1]);
    await page.waitForSelector(`.lagerrad.vald[data-layer-id="${ids[1]}"]`, { timeout: 5000 });
    await page.mouse.move(700, 880);
    const rad = await page.evaluate(id => {
      const r = document.querySelector(`.lagerrad[data-layer-id="${id}"]`), l = r.querySelector('.lagerrad-las'), g = r.querySelector('.lagerrad-grepp');
      const bg = getComputedStyle(r).backgroundColor.match(/[\d.]+/g).map(Number);
      return { titel: l.title, aria: l.getAttribute('aria-label'), las: Number(getComputedStyle(l).opacity), grepp: g && g.title, bg };
    }, ids[1]);
    assert.equal(rad.titel, 'Lås position');
    assert.equal(rad.aria, 'Lås position');
    assert.ok(rad.las >= 0.7, `olåst lås har opacitet ${rad.las}: det ser avstängt ut`);
    assert.equal(rad.grepp, 'Dra för att ändra ordning');
    const [r, g, b, a = 1] = rad.bg;
    assert.ok(a > 0.05, 'vald rad ska ha en egen yta');
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 12, `vald rad ska vara neutral, inte lila: rgb(${r},${g},${b})`);

    await page.click(`.lagerrad[data-layer-id="${ids[1]}"] .lagerrad-las`);
    await page.waitForFunction(id => document.querySelector(`.lagerrad[data-layer-id="${id}"] .lagerrad-las`)?.title === 'Lås upp', ids[1], { timeout: 5000 });

    await page.mouse.move(700, 880);
    await page.evaluate(id => VyraLagerlista.taBort(id), ids[2]);
    await page.waitForFunction(() => document.querySelector('.lagerlista-angra.syns.gar'), null, { timeout: 5000 });
    const angra = await page.evaluate(() => {
      const ruta = document.querySelector('.lagerlista-angra'), tid = ruta.querySelector('.lagerlista-angra-tid');
      const rad = document.querySelector('.lagerlista-rader .lagerrad:not(.vald)');
      return {
        anim: getComputedStyle(tid).animationName, langd: getComputedStyle(tid).animationDuration,
        hojd: tid.getBoundingClientRect().height,
        rutaBg: getComputedStyle(ruta).backgroundColor, radBg: getComputedStyle(rad).backgroundColor,
        skugga: getComputedStyle(ruta).boxShadow
      };
    });
    assert.equal(angra.anim, 'lagerlista-angra-tid');
    assert.equal(angra.langd, '5s');
    assert.ok(angra.hojd > 0 && angra.hojd <= 4, 'nedräkningen är en tunn stapel');
    assert.notEqual(angra.rutaBg, angra.radBg, 'Ångra-rutan ska ha en annan yta än raderna');
    assert.notEqual(angra.skugga, 'none');
  } finally { await page.close(); }
});

test('telefon: "+ Lägg till widget" syns och går att trycka på, rubriken står en gång, menyn är ett ark', { skip, timeout: 120000 }, async () => {
  const context = await browser.newContext(IPHONE_14);
  const page = await context.newPage();
  try {
    const ids = await oppnaLayout(page);
    await page.locator('.vy-mobilflikar button', { hasText: 'Lager' }).first().click();
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => {
      const k = document.querySelector('#toggleWidgetCatalog'), r = k.getBoundingClientRect();
      const traff = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const grepp = document.querySelector('.lagerrad-grepp');
      return {
        botten: r.bottom, hojd: innerHeight, traffad: !!traff && (traff === k || k.contains(traff)),
        rubrik: getComputedStyle(document.querySelector('.lagerlista-huvud h2')).display,
        rullning: document.documentElement.scrollWidth - innerWidth,
        knappar: [...document.querySelectorAll('.lagerrad:first-child .lagerrad-ik')].map(b => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)),
        grepp: grepp && Number(getComputedStyle(grepp).opacity), greppBredd: grepp && grepp.getBoundingClientRect().width
      };
    });
    assert.ok(m.botten <= m.hojd, `knappen slutar ${Math.round(m.botten)} px ner, skärmen är ${m.hojd}`);
    assert.equal(m.traffad, true, 'ett tryck mitt på knappen ska träffa knappen');
    assert.equal(m.rubrik, 'none', 'fliken heter redan Lager - panelen ska inte säga det igen');
    assert.equal(m.rullning, 0);
    assert.ok(m.knappar.every(x => x >= 36), `knapparna ${m.knappar} ska vara minst 36 px`);
    assert.equal(m.grepp, 1, 'draghandtaget syns alltid på pekskärm');
    assert.ok(m.greppBredd >= 24);

    await page.locator(`.lagerrad[data-layer-id="${ids[1]}"] .lagerrad-mer`).tap();
    await page.waitForSelector('.lagerlista-meny.ark', { timeout: 5000 });
    const ark = await page.evaluate(() => {
      const r = document.querySelector('.lagerlista-meny').getBoundingClientRect();
      return { botten: Math.round(r.bottom), hojd: innerHeight, vanster: Math.round(r.left), bredd: Math.round(r.width), vb: innerWidth,
        namn: document.querySelector('.lagerlista-meny-namn')?.textContent };
    });
    assert.equal(ark.botten, ark.hojd, 'arket ligger mot skärmens underkant');
    assert.equal(ark.vanster, 0);
    assert.equal(ark.bredd, ark.vb);
    assert.equal(ark.namn, 'Toppgåva');
    await page.mouse.click(10, 10);
    await page.waitForFunction(() => !document.querySelector('.lagerlista-meny'), null, { timeout: 5000 });

    await page.locator('.vy-mobilflikar button', { hasText: 'Lager' }).first().click();
    await page.locator('#toggleWidgetCatalog').tap();
    await page.waitForFunction(() => typeof view !== 'undefined' && view === 'overlay', null, { timeout: 5000 });
  } finally { await context.close(); }
});

test('telefon: draghandtaget flyttar raden med fingret', { skip, timeout: 120000 }, async () => {
  const context = await browser.newContext(IPHONE_14);
  const page = await context.newPage();
  try {
    const ids = await oppnaLayout(page);
    await page.locator('.vy-mobilflikar button', { hasText: 'Lager' }).first().click();
    await page.waitForTimeout(400);
    // Översta synliga raden efter den dolda är Fan Level 50 (ids[4]); dra den under Gift Campaign (ids[0], underst).
    const fore = await page.evaluate(() => [...document.querySelectorAll('.lagerlista-rader .lagerrad')].map(r => r.dataset.layerId));
    const pos = await page.evaluate(([a, b]) => {
      const g = document.querySelector(`.lagerrad[data-layer-id="${a}"] .lagerrad-grepp`).getBoundingClientRect();
      const m = document.querySelector(`.lagerrad[data-layer-id="${b}"]`).getBoundingClientRect();
      return { x: g.left + g.width / 2, y: g.top + g.height / 2, ty: m.bottom - 4 };
    }, [ids[4], ids[0]]);
    await page.evaluate(({ x, y, ty, id }) => {
      const g = document.querySelector(`.lagerrad[data-layer-id="${id}"] .lagerrad-grepp`);
      const ev = (typ, cy) => g.dispatchEvent(new PointerEvent(typ, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: cy, isPrimary: true }));
      ev('pointerdown', y);
      for (let i = 1; i <= 6; i++) ev('pointermove', y + (ty - y) * i / 6);
      ev('pointerup', ty);
    }, { ...pos, id: ids[4] });
    await page.waitForFunction(id => {
      const r = [...document.querySelectorAll('.lagerlista-rader .lagerrad')].map(r => r.dataset.layerId);
      return r[r.length - 1] === id;
    }, ids[4], { timeout: 5000 });
    const efter = await page.evaluate(() => [...document.querySelectorAll('.lagerlista-rader .lagerrad')].map(r => r.dataset.layerId));
    assert.deepEqual(efter, fore.filter(x => x !== ids[4]).concat(ids[4]), 'raden ska hamna underst, resten i samma ordning');
  } finally { await context.close(); }
});
