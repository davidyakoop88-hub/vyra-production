'use strict';
// KUNDGENOMGÅNGEN 2026-12-09 — fel som en ny kund såg under sina första minuter i studion.
//
// Uppmätt på main 2d031abe med den riktiga lokala kedjan (Postgres, Redis, servern) och ett nytt
// konto som registrerades, verifierades och fick provperiod:
//
//  1. Översikt hälsade "God kväll, undefined" och rundeln visade "U". Inställningars namnfält stod
//     "undefined" — ett tryck på Spara namn döpte kontot till det. Orsak: account-profile.js sätter
//     state.user vid inloggningen, FÖRE molnprojektionen, och ett nytt kontos första molnlayout bar
//     bara {widgets: []} (cloud-sync.js tomLayout). Projektionen ersatte state och namnet försvann.
//  2. Chatbotens tre färdiga kommandon (!socials, !song, !points) syntes men hade ingen Action och
//     inget Event bakom sig: de svarade aldrig live, och Testa sa "Chatbotregeln saknas". Samma
//     ordning: extras.js kopplar dem vid laddningen när sessionen ännu vägrar skriva, och projektionen
//     laddade sedan om cachen med standardkommandona utan koppling.
//  3. YouTube-sidan visade Spotify: "Så ansluter du Spotify", "Använd din egen Spotify-app" och
//     Spotify-kommandon med "Anslut Spotify först". YouTube-kortet bär klassen spotify-card för
//     stilens skull, och spotify-eget-id.js / spotify-kommandon.js letade efter just den.
//  4. Efter Layout → Gaming overlay stod både Layout och Gaming overlay markerade i menyn, och fliken
//     hette kvar "Layout · VYRA": extras.js showExtra släckte bara knappar, och Layout är en länk.
//
// Proven projicerar en ny kunds tomma molnlayout genom den riktiga VyraSessionState, precis som
// cloud-sync.js gör efter inloggningen.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm' };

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
  if (!browser) throw new Error('hittade en webbläsare men kunde inte starta den - se tests/helpers/webblasare.js');
  server = await servera();
  bas = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});

async function oppnaStudio() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${bas}/studio.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!document.querySelector('[data-view],[data-extra]') && !!window.VyraSessionState,
    null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  return page;
}

// Ett nytt konto: inloggningen blir klar först (account-profile.js sätter namnet), sedan
// projiceras molnets första layout — {widgets: []}, inga extranycklar — som studio-committed.
async function nyKundsProjektion(page) {
  return page.evaluate(async () => {
    const detail = { user: { displayName: 'Kundprov', email: 'kund@vyra.test' }, workspaces: [] };
    if (window.VyraAuth) {
      try { window.VyraAuth.lastDetail = () => detail; } catch (_) {}
    } else window.VyraAuth = { lastDetail: () => detail };
    window.dispatchEvent(new CustomEvent('vyra-auth-ready', { detail }));
    await new Promise(r => setTimeout(r, 300));
    const S = window.VyraSessionState;
    const token = S.beginProjection();
    const ut = await S.projectActive(token, { mode: 'studio-committed', workspaceId: 'ws_ny', overlayId: 'ov_ny',
      state: { widgets: [] }, extras: {}, reason: 'projection' });
    await new Promise(r => setTimeout(r, 1200));
    return { ok: ut && ut.ok, mode: S.mode(), lastDetail: window.VyraAuth.lastDetail && window.VyraAuth.lastDetail() === detail };
  });
}

test('ny kund: namnet står kvar efter molnprojektionen — aldrig "undefined"', { skip }, async () => {
  const page = await oppnaStudio();
  try {
    const p = await nyKundsProjektion(page);
    assert.ok(p.ok && p.mode === 'studio-committed', `projektionen ska lyckas som för en riktig kund: ${JSON.stringify(p)}`);
    assert.ok(p.lastDetail, 'provet måste kunna ge account-profile.js kontots uppgifter');
    const ut = await page.evaluate(() => {
      if (typeof render === 'function') { view = 'home'; render(); }
      return { titel: document.querySelector('#title')?.textContent.trim(), user: String(state.user) };
    });
    assert.equal(ut.user, 'Kundprov', `state.user efter projektionen: ${ut.user}`);
    assert.doesNotMatch(ut.titel, /undefined/, `Översikt hälsade: "${ut.titel}"`);
  } finally { await page.close(); }
});

test('ny kund: Chatbotens färdiga kommandon har var sin Action och sitt Event efter projektionen', { skip }, async () => {
  const page = await oppnaStudio();
  try {
    const p = await nyKundsProjektion(page);
    assert.ok(p.ok, `projektionen ska lyckas: ${JSON.stringify(p)}`);
    await page.waitForTimeout(800);
    const ut = await page.evaluate(() => {
      const ae = JSON.parse(localStorage.getItem('vyra-action-event-v2') || '{"actions":[],"events":[]}');
      const cmds = (window.VyraExtras?.data?.commands || []);
      return {
        cmds: cmds.map(c => c.cmd),
        saknas: cmds.filter(c => !ae.actions.some(a => a.id === c.actionId) || !ae.events.some(e => e.id === c.eventId && e.trigger === 'chatCommand' && e.condition === c.cmd)).map(c => c.cmd),
        actions: ae.actions.map(a => a.name)
      };
    });
    assert.ok(ut.cmds.length >= 3, `standardkommandona ska finnas: ${ut.cmds}`);
    assert.deepEqual(ut.saknas, [], `kommandon utan Action/Event — de svarar aldrig live: ${ut.saknas.join(', ')} (Actions: ${ut.actions.join(' | ')})`);
  } finally { await page.close(); }
});

test('YouTube-sidan visar ingen Spotify-guide eller Spotify-kommandon', { skip }, async () => {
  const page = await oppnaStudio();
  try {
    await page.click('[data-extra="spotify"]');
    await page.waitForTimeout(600);
    await page.click('[data-extra="youtube"]');
    await page.waitForTimeout(1200);
    const ut = await page.evaluate(() => ({
      titel: document.querySelector('#title')?.textContent.trim(),
      yt: !!document.querySelector('#view .youtube-card'),
      spotifyBitar: [...document.querySelectorAll('#view [data-spotify-eget], #view [data-spotify-hjalp], #view [data-spotify-kommandon]')].length,
      text: document.querySelector('#view')?.innerText || ''
    }));
    assert.equal(ut.titel, 'YouTube');
    assert.ok(ut.yt, 'YouTube-kortet ska ritas');
    assert.equal(ut.spotifyBitar, 0, 'Spotify-delar hamnade på YouTube-sidan');
    assert.doesNotMatch(ut.text, /Spotify/, `YouTube-sidan nämner Spotify:\n${ut.text.slice(0, 400)}`);
  } finally { await page.close(); }
});

test('menyn: efter Layout → Gaming overlay är bara Gaming overlay markerad', { skip }, async () => {
  const page = await oppnaStudio();
  try {
    await page.click('aside nav a[href="layout.html"]');
    await page.waitForTimeout(800);
    await page.click('[data-extra="gaming"]');
    await page.waitForTimeout(800);
    const ut = await page.evaluate(() => ({
      aktiva: [...document.querySelectorAll('aside .active')].map(e => e.textContent.trim()),
      aktuell: [...document.querySelectorAll('aside [aria-current="page"]')].map(e => e.textContent.trim())
    }));
    assert.deepEqual(ut.aktiva, ['Gaming overlay'], `markerade i menyn: ${ut.aktiva.join(', ')}`);
    assert.ok(!ut.aktuell.includes('Layout'), `Layout bär fortfarande aria-current: ${ut.aktuell.join(', ')}`);
  } finally { await page.close(); }
});
