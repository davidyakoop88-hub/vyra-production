'use strict';
// SIDOMENYNS GRUPPER, HITTA OCH NYTT (studio-meny.js, 2026-12-02) i en riktig webbläsare.
//
// Varför browser och inte jsdom: grupperingen sker efter att ett tjugotal skript i media.js svans
// har kört, och provet ska se den färdiga menyn så som användaren ser den — med de knappar som
// faktiskt finns, i den ordning de faktiskt står, och med samma klickhanterare som förut.
//
// Proven:
//   1. menyn är grupperad i godkänd ordning, och knapparna är DE GAMLA noderna (klick byter vy)
//   2. Ctrl+K öppnar Hitta, Enter väljer, Esc stänger
//   3. hela menyn ryms utan rullning vid 1440x900
//   4. i overlay-läget laddas varken skriptet eller stilmallen, och inget av det ritas
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp' };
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

async function studio(q = '', b = 1440, h = 900) {
  const page = await browser.newPage({ viewport: { width: b, height: h } });
  const fel = [];
  page.on('pageerror', e => fel.push(e.message));
  await page.goto(`${bas}/studio.html${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.VyraMeny && !!document.querySelector('aside [data-meny-grupp="verktyg"] [data-extra="agencies"]'), null, { timeout: 30000, polling: 100 });
  await page.waitForTimeout(800);
  return { page, fel };
}

test('menyn är grupperad i godkänd ordning, med de gamla knapparna', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await studio();
  try {
    const m = await page.evaluate(() => ({
      grupper: [...document.querySelectorAll('aside nav > .nav-section')].map(s => [
        s.querySelector(':scope > .nav-section-label')?.textContent || '',
        ...[...s.querySelectorAll(':scope > :is(button, a)')].filter(e => e.getBoundingClientRect().height > 0)
          .map(e => (e.querySelector('span') || e).textContent.trim())]),
      botten: [...document.querySelectorAll('aside .aside-bottom > button')].map(e => (e.querySelector('span') || e).textContent.trim()),
    }));
    assert.deepEqual(m.grupper, [
      ['', 'Hitta', 'Översikt', 'Nytt'],
      ['Sändning', 'LIVE-kontroll', 'Overlay', 'Layout', 'Gaming overlay'],
      ['Automatik', 'Action & Event', 'Stream Deck', 'Chatbot', 'Vip-widget'],
      ['Ljud och media', 'Sound Alerts', 'TTS Chat', 'Spotify', 'YouTube'],
      ['Insikter', 'Statistik', 'Händelser'],
      ['Verktyg', 'Prestandakontroll', 'Agencies TEST'],
    ]);
    assert.deepEqual(m.botten, ['Support', 'Guide', 'Inställningar']);
    // Samma noder som förut: klickhanterarna följde med flytten.
    await page.click('aside [data-extra="soundAlerts"]');
    await page.waitForFunction(() => document.querySelector('#title').textContent.trim() === 'Sound Alerts', null, { timeout: 10000 });
    await page.click('aside [data-view="analytics"]');
    await page.waitForFunction(() => document.querySelector('[data-view="analytics"]').classList.contains('active'), null, { timeout: 10000 });
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

test('Ctrl+K öppnar Hitta, sökningen hittar svenska namn och Enter byter vy', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await studio();
  try {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('[data-meny-hitta-lager]:not([hidden])', { timeout: 5000 });
    assert.equal(await page.evaluate(() => document.activeElement.matches('[data-meny-falt]')), true, 'fältet har inte fokus');
    await page.keyboard.type('uppläsning');
    assert.equal(await page.evaluate(() => document.querySelector('.meny-rad.vald b').firstChild.textContent), 'TTS Chat');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#title').textContent.trim() === 'TTS Chat', null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.querySelector('[data-meny-hitta-lager]').hidden), true, 'dialogen stängdes inte');
    // Knappen öppnar också, och Esc stänger.
    await page.click('aside [data-meny-hitta]');
    await page.waitForSelector('[data-meny-hitta-lager]:not([hidden])', { timeout: 5000 });
    assert.match(await page.evaluate(() => document.querySelector('[data-meny-lista]').textContent), /Senast öppnade.*TTS Chat/);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.querySelector('[data-meny-hitta-lager]').hidden), true);
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

test('under en LIVE finns ingen provgåva i Hitta, och LIVE-kontroll får en röd prick', { skip, timeout: 90000 }, async () => {
  const { page } = await studio();
  try {
    await page.evaluate(() => {
      const t = window.VyraLive.tillstand;
      window.VyraLive.tillstand = () => Object.assign({}, t(), { live: 'aktiv', connector: 'ansluten' });
      dispatchEvent(new Event('vyra-live-tillstand'));
    });
    await page.keyboard.press('Control+k');
    await page.keyboard.type('prov');
    const r = await page.evaluate(() => ({
      lista: document.querySelector('[data-meny-lista]').textContent,
      prick: !!document.querySelector('aside [data-extra="liveControl"] .meny-prick-live'),
    }));
    assert.match(r.lista, /Provgåvor går bara när du inte sänder/);
    assert.doesNotMatch(r.lista, /Skicka en provgåva/);
    assert.equal(r.prick, true);
  } finally { await page.close(); }
});

test('hela menyn ryms utan rullning vid 1440x900', { skip, timeout: 90000 }, async () => {
  const { page } = await studio();
  try {
    const m = await page.evaluate(() => {
      const nav = document.querySelector('aside nav');
      return { overskott: nav.scrollHeight - nav.clientHeight, botten: document.querySelector('aside').lastElementChild.getBoundingClientRect().bottom, h: innerHeight };
    });
    assert.ok(m.overskott <= 2, `menyn rullar, ${m.overskott}px för hög`);
    assert.ok(m.botten <= m.h + 2, `nedersta raden slutar på ${m.botten}`);
  } finally { await page.close(); }
});

test('overlay-läget laddar och ritar ingenting av menyn', { skip, timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  try {
    await page.goto(`${bas}/studio.html?overlay=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.render === 'function', null, { timeout: 30000 });
    await page.waitForTimeout(2500);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({
      api: typeof window.VyraMeny,
      skript: !!document.querySelector('script[src*="studio-meny"]'),
      stil: !!document.querySelector('link[href*="studio-meny"]'),
      dom: document.querySelectorAll('.meny-lager, .meny-grupp, .meny-hitta, .meny-nytt, .meny-kvitto, .meny-prick').length,
    }));
    assert.deepEqual(r, { api: 'undefined', skript: false, stil: false, dom: 0 });
  } finally { await page.close(); }
});
