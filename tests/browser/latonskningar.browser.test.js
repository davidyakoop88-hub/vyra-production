'use strict';
// LÅTÖNSKNINGAR i en riktig webbläsare (latonskningar.js).
//
// Chattraderna skickas som `vyra-live-event`, precis som live-client.js gör. YouTube-sökningen och
// YouTube-spelaren byts mot stubbar (window.VyraLatSok / VyraLatSpela) — provmiljön når inte
// YouTube, och det som provas här är köns regler, inte Googles API. Spotify byts på samma sätt.
// Serverns sökning har egna prov: server/test/musik.test.js.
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

async function sida(overlay) {
  const page = await browser.newPage({ viewport: { width: 1300, height: 950 } });
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  await page.addInitScript(() => {
    window.__sokt = []; window.__spelat = []; window.__spotify = [];
    window.VyraLatSok = (u, q) => { window.__sokt.push(q); return Promise.resolve(/lång/.test(q) ? { videoId: 'langlanglan', titel: 'Lång', sekunder: 1200 } : { videoId: 'abcdefghijk', titel: q.toUpperCase(), kanal: 'Artist', sekunder: 200 }); };
    window.VyraLatSpela = id => window.__spelat.push(id);
  });
  await page.goto(`${bas}/studio.html${overlay ? '?overlay=1' : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.render === 'function' && !!window.VyraSessionState && !!window.VyraLatonskningar, null, { timeout: 30000, polling: 100 });
  await page.evaluate(async () => { await window.VyraSessionState.projectLocalSession(); window.toast = () => {}; state.widgets.length = 0; });
  return { page, fel };
}
const chatt = (page, d) => page.evaluate(d => dispatchEvent(new CustomEvent('vyra-live-event', { detail: Object.assign({ type: 'chat', id: 'e' + Math.random(), at: Date.now() }, d) })), d);
const ko = page => page.evaluate(() => VyraLatonskningar.ko());

test('YouTube i OBS: !önska köar och spelar, med väntetid, maxlängd, historik och !skip', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(true);
  try {
    await page.evaluate(() => { const w = VyraWidgets.create('catalog:latonskningar:youtube'); state.widgets.push(w); render(); bind(); });
    await chatt(page, { username: 'gammal', comment: '!önska historik', at: Date.now() - 5 * 60000 });
    await chatt(page, { username: 'lina', comment: '!önska blinding lights' });
    await chatt(page, { username: 'lina', comment: '!önska en till direkt' });          // väntetid
    await chatt(page, { username: 'omar', type: 'chatcommand', name: '!sr levitating', comment: '' });  // lokala vägens form
    await chatt(page, { username: 'sara', comment: '!önska en lång låt' });             // för lång
    await chatt(page, { username: 'kim', comment: 'hej alla' });                       // inget kommando
    await page.waitForTimeout(500);
    const k = await ko(page);
    assert.deepEqual(k.map(x => [x.av, x.status]), [['lina', 'spelar'], ['omar', 'redo'], ['sara', 'fel']]);
    assert.match(k[2].fel, /För lång/);
    assert.deepEqual(await page.evaluate(() => window.__sokt), ['blinding lights', 'levitating', 'en lång låt'], 'historik eller väntetid gav en sökning');
    assert.equal((await page.evaluate(() => window.__spelat)).length, 1, 'två låtar spelas samtidigt');
    assert.match(await page.evaluate(() => document.querySelector('.widget.latonskningar').textContent), /BLINDING LIGHTS[\s\S]*LEVITATING/);

    await chatt(page, { username: 'tittare', comment: '!skip' });                       // inte moderator
    await page.waitForTimeout(200);
    assert.equal((await ko(page))[0].status, 'spelar', 'en vanlig tittare kunde hoppa över låten');
    await chatt(page, { username: 'moddan', comment: '!skip', isModerator: true });
    await page.waitForTimeout(200);
    assert.deepEqual((await ko(page)).slice(0, 2).map(x => x.status), ['spelad', 'spelar'], '!skip från en moderator startade inte nästa låt');

    await page.evaluate(() => VyraLatKlar());                                            // låten tog slut
    await page.waitForTimeout(200);
    assert.equal((await ko(page))[1].status, 'spelad');
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

test('Spotify i studion: varje önskning läggs i Spotify-kön exakt en gång', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(false);
  try {
    await page.evaluate(() => {
      window.VyraSpotify = Object.assign({}, window.VyraSpotify, { queue: q => { window.__spotify.push(q); return Promise.resolve({ uri: 'spotify:track:x', titel: q, artist: 'A' }); } });
      const w = VyraWidgets.create('catalog:latonskningar:spotify'); state.widgets.push(w); view = 'editor'; render(); bind();
    });
    await chatt(page, { username: 'lina', comment: '!önska blinding lights', id: 'samma' });
    await chatt(page, { username: 'lina', comment: '!önska blinding lights', id: 'samma' });   // samma event två gånger
    await chatt(page, { username: 'omar', comment: '!önska Blinding Lights' });                // samma låt nyss önskad
    await chatt(page, { username: 'sara', comment: '!önska as it was' });
    await page.waitForTimeout(500);
    assert.deepEqual(await page.evaluate(() => window.__spotify), ['blinding lights', 'as it was']);
    assert.deepEqual((await ko(page)).map(x => x.status), ['skickad', 'skickad']);
    assert.deepEqual(await page.evaluate(() => window.__spelat), [], 'studion spelade upp något själv');
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

// "Spotify funkar inte" (David 2026-10-23, vyralive.app, widgeten med källan Spotify i lagret):
// önskelistan på Spotify-sidan var tom, för widgeten äger !önska och noterade ingenting där — och
// ett fel från Spotify stannade i widgeten, som bara ritar de som lyckats. Streamerns eget !skip
// gjorde heller ingenting: widgeten krävde `arVard`, som ingen del av kedjan sätter.
test('Spotify i studion: önskningen och Spotifys felorsak syns i önskelistan, och streamern kan !skip', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(false);
  try {
    await page.evaluate(() => {
      window.__nasta = 0;
      window.VyraSpotify = Object.assign({}, window.VyraSpotify, {
        queue: q => /premium/.test(q) ? Promise.reject(new Error('Uppspelning kräver Spotify Premium.')) : Promise.resolve({ uri: 'spotify:track:x', titel: 'Blinding Lights', artist: 'The Weeknd' }),
        next: () => { window.__nasta++; return Promise.resolve(); }
      });
      const t = VyraLive.tillstand; VyraLive.tillstand = () => Object.assign({}, t && t(), { konto: '@Jokero' });
      VyraSpotifyKommandon.rensa();
      const w = VyraWidgets.create('catalog:latonskningar:spotify'); state.widgets.push(w); view = 'editor'; render(); bind();
    });
    await chatt(page, { username: 'lina', comment: '!önska blinding lights' });
    await chatt(page, { username: 'omar', comment: '!önska premium-låten' });
    await page.waitForTimeout(500);
    const lista = await page.evaluate(() => VyraSpotifyKommandon.onskningar());
    assert.deepEqual(lista.map(o => [o.av, o.status]), [['omar', 'fel'], ['lina', 'ko']], 'önskelistan på Spotify-sidan visar inte widgetens önskningar');
    assert.match(lista[0].orsak, /Premium/, 'Spotifys felorsak når inte önskelistan');
    assert.equal(lista[1].titel, 'Blinding Lights');

    await chatt(page, { username: 'tittare', comment: '!skip' });
    await chatt(page, { username: 'jokero', comment: '!skip' });
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => window.__nasta), 1, 'streamerns eget !skip hoppade inte över (eller en tittare kunde)');
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

test('i studion: Spotify finns i katalogen och skapas hel på duken, YouTube är borttagen', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(false);
  try {
    const m = await page.evaluate(async () => {
      const ut = {};
      for (const nyckel of ['catalog:latonskningar:spotify']) {
        let k = null;
        for (let t = 0; t < 40 && !k; t++) { view = 'overlay'; render(); bind(); k = document.querySelector(`[data-catalog-key="${nyckel}"]`); if (!k) await new Promise(r => setTimeout(r, 250)); }
        if (!k) return { fel: 'katalogkortet saknas: ' + nyckel };
        k.click();
        const w = state.widgets[state.widgets.length - 1];
        view = 'editor'; selected = null; render(); bind();
        await new Promise(r => setTimeout(r, 300));
        const el = document.querySelector(`.editor-shell .canvas .widget[data-id="${w.id}"]`);
        ut[nyckel] = { kalla: w.latKalla, utanfor: window.VyraGrans.stickerUt(w.x, w.y, el.offsetWidth, el.offsetHeight, window.VyraGrans.dukFor(el)), b: el.offsetWidth, h: el.offsetHeight };
      }
      return Object.assign(ut, document.querySelector('[data-catalog-key="catalog:latonskningar:youtube"]') ? { fel: 'YouTube-kortet finns kvar' } : {});
    });
    assert.ok(!m.fel, m.fel);
    assert.equal(m['catalog:latonskningar:spotify'].kalla, 'spotify');
    for (const k of Object.keys(m)) assert.equal(m[k].utanfor, false, `${k} skapas utanför duken (${m[k].b}x${m[k].h})`);
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

// "När man väljer Spotify eller YouTube ska namnet synas där widgetens namn står" (David 2026-09-27).
test('namnet i lagerlistan följer källan, men en egen titel rörs inte', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(false);
  try {
    const m = await page.evaluate(async () => {
      const byt = async (w, kalla) => {
        selected = w.id; view = 'editor'; render(); bind();
        const sel = document.querySelector('#latKalla'); sel.value = kalla; sel.dispatchEvent(new Event('change'));
        await new Promise(r => setTimeout(r, 150));
        const rad = document.querySelector(`.lagerlista-rader .lagerrad[data-layer-id="${w.id}"]`);
        // liveWidget, inte w: en sparning byter objektet i state (docs/tech-debt.md #16).
        return { titel: liveWidget(w.id).title, rad: rad ? rad.textContent : '' };
      };
      const w = VyraWidgets.create('catalog:latonskningar:youtube'); state.widgets.push(w);
      const tillSpotify = await byt(w, 'spotify'), tillbaka = await byt(w, 'youtube');
      const egen = VyraWidgets.create('catalog:latonskningar:youtube'); egen.title = 'Min musik'; state.widgets.push(egen);
      const egenEfter = await byt(egen, 'spotify');
      return { tillSpotify, tillbaka, egenEfter };
    });
    assert.equal(m.tillSpotify.titel, 'Låtönskningar · Spotify');
    assert.match(m.tillSpotify.rad, /Låtönskningar · Spotify/, 'lagerraden visar inte den nya källan');
    assert.equal(m.tillbaka.titel, 'Låtönskningar · YouTube');
    assert.equal(m.egenEfter.titel, 'Min musik', 'en titel streamern skrivit själv skrevs över');
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

// "Där de blå jag vill den ska stå YouTube, och jag vill man ska lägga som alternativ om man vill listan
// ska visas i layout eller inte" (David 2026-09-27, med en skärmbild av menyn MEDIA).
test('menyn har YouTube under Spotify, och sidan visar kopplingens status', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(false);
  try {
    await page.route('**/api/musik/status', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"youtube":"fungerar","text":"YouTube-nyckeln fungerar"}' }));
    const ordning = await page.evaluate(() => [...document.querySelectorAll('aside nav button')].map(b => b.textContent.trim()));
    assert.equal(ordning[ordning.indexOf('Spotify') + 1], 'YouTube', `YouTube står inte direkt under Spotify: ${ordning.join(', ')}`);
    await page.click('[data-extra="youtube"]');
    await page.waitForFunction(() => /fungerar/.test(document.querySelector('#ytStatus')?.textContent || ''), null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.querySelector('#title').textContent), 'YouTube');
    await page.click('#ytLaggTill');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => state.widgets.filter(w => w.type === 'templateSongRequests' && w.latKalla === 'youtube').length), 1, 'knappen skapade ingen widget');
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

test('kön kan döljas i widgeten', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(false);
  try {
    const m = await page.evaluate(async () => {
      const w = VyraWidgets.create('catalog:latonskningar:youtube'); state.widgets.push(w);
      selected = w.id; view = 'editor'; render(); bind();
      const fore = document.querySelectorAll(`.widget[data-id="${w.id}"] li`).length;
      const ruta = document.querySelector('#latVisaKo'); ruta.checked = false; ruta.dispatchEvent(new Event('change'));
      await new Promise(r => setTimeout(r, 200));
      return { fore, efter: document.querySelectorAll(`.widget[data-id="${w.id}"] li`).length, varde: liveWidget(w.id).latVisaKo };
    });
    assert.ok(m.fore > 0, 'förhandsbilden visar ingen kö');
    assert.equal(m.efter, 0, 'kön syns fast den är avstängd');
    assert.equal(m.varde, false);
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

// EJ ANSLUTET ÄR INTE ETT FEL (2026-12-01). Utan Spotify-koppling visar widgeten exempelbilden
// "EXEMPEL · SPOTIFY INTE ANSLUTET". Var tionde sekund frågade den ändå Spotify om kön; frågan
// kastade (ingen token) och widgeten bytte till "Spotify kunde inte uppdateras" — höjden föll från
// 304 till 193 px mitt framför streamern. Det fällde också storlek-proportioner.browser.test.js
// slumpvis, när tickningen hamnade mellan provets två mätningar (Y 0,935 i stället för 1,5).
// Här används den RIKTIGA Spotify-klienten utan token, precis som hos en streamer som inte anslutit.
test('Spotify utan koppling: exempelbilden står kvar, inget felmeddelande och ingen höjdändring', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(false);
  try {
    const m = await page.evaluate(async () => {
      const w = VyraWidgets.create('catalog:latonskningar:spotify'); w.id = 'sp1'; state.widgets.push(w);
      view = 'editor'; render(); bind();
      const el = () => document.querySelector('.canvas [data-id="sp1"]');
      await new Promise(r => setTimeout(r, 300));
      const fore = { h: Math.round(el().getBoundingClientRect().height), text: el().innerText };
      // Samma väg som tioSekunderstickningen och en ändrad koppling tar.
      dispatchEvent(new Event('vyra:spotify-changed'));
      await new Promise(r => setTimeout(r, 800));
      return { fore, efter: { h: Math.round(el().getBoundingClientRect().height), text: el().innerText }, ansluten: (await VyraSpotify.status()).connected };
    });
    assert.equal(m.ansluten, false, 'provet förutsätter att Spotify inte är anslutet');
    assert.match(m.fore.text, /INTE ANSLUTET/i);
    assert.doesNotMatch(m.efter.text, /kunde inte uppdateras/i, 'ett ej anslutet Spotify visas som ett fel');
    assert.match(m.efter.text, /INTE ANSLUTET/i, 'exempelbilden försvann');
    assert.equal(m.efter.h, m.fore.h, `höjden ändrades från ${m.fore.h} till ${m.efter.h}`);
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});

test('Spotify anslutet men Spotify svarar inte: felmeddelandet visas fortfarande', { skip, timeout: 90000 }, async () => {
  const { page, fel } = await sida(false);
  try {
    const text = await page.evaluate(async () => {
      window.VyraSpotify = Object.assign({}, window.VyraSpotify, {
        status: () => Promise.resolve({ connected: true, profile: {} }),
        current: () => Promise.reject(new Error('Spotify svarade 503')),
        readQueue: () => Promise.reject(new Error('Spotify svarade 503')),
      });
      const w = VyraWidgets.create('catalog:latonskningar:spotify'); w.id = 'sp2'; state.widgets.push(w);
      view = 'editor'; render(); bind();
      dispatchEvent(new Event('vyra:spotify-changed'));
      await new Promise(r => setTimeout(r, 800));
      return document.querySelector('.canvas [data-id="sp2"]').innerText;
    });
    assert.match(text, /kunde inte uppdateras/i, 'ett riktigt fel från ett anslutet Spotify ska synas');
    assert.deepEqual(fel, []);
  } finally { await page.close(); }
});
