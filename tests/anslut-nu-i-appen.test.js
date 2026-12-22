'use strict';
// WINDOWS-APPENS "ANSLUT NU" OCH VERIFIERING (2026-12-22). Appens studio kör på 127.0.0.1, där live-client.js
// bygger ett eget VyraLive. Det saknade anslutNu ("is not a function"), och väntan på TikToks verifiering
// läste appens egen status, som aldrig säger något om verifieringen. Här körs de riktiga filerna.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const las = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const vanta = ms => new Promise(r => setTimeout(r, ms));

function appen(t, konto) {
  const dom = new JSDOM(`<!doctype html><body><button class="connect connection"><i></i><span></span></button>
    <dialog id="connectModal" open><button id="verifieraTikTok">Verifiera med TikTok</button>
    <div id="tikAnslutNu"><button id="anslutNu">Anslut nu</button></div><div id="tikFritext"></div></dialog></body>`,
    { runScripts: 'outside-only', url: 'http://127.0.0.1:4173/studio.html' });
  const w = dom.window, anrop = [], toasts = [], riktig = w.setTimeout.bind(w);
  t.after(() => w.close());
  Object.defineProperty(w.navigator, 'userAgent', { value: 'Chrome/150 Electron/43.0.0' });
  w.setTimeout = (f, ms) => riktig(f, ms >= 3000 ? 20 : ms);     // 3 s mellan frågorna blir 20 ms
  w.HTMLDialogElement.prototype.close = function () { this.open = false; };
  w.open = () => null; w.state = {}; w.save = () => {}; w.toast = x => toasts.push(String(x));
  // Precis det appens lokala server svarar: ingen uppgift om verifieringen.
  w.fetch = async () => ({ ok: true, headers: { get: () => null }, json: async () => ({ ok: true, events: [], connection: { connected: false, username: 'mitt', state: 'idle', viaMoln: true } }) });
  w.VyraAuth = { lastDetail: () => ({ user: { emailVerified: true }, workspaces: [{ id: 'w1' }] }),
    api: async (p, o) => { anrop.push(o.method + ' ' + p);
      if (p.endsWith('/tiktok-verifiering')) return { ok: true, url: 'https://www.tiktok.com/x' };
      return { ok: true, connection: { tiktok_username: 'mitt', active: true, verifierad_at: konto.stampel } }; } };
  w.eval(las('live-client.js')); w.eval(las('studio-live.js'));
  return { d: w.document, anrop, toasts };
}

test('appen: "Anslut nu" når molnet', async t => {
  const { d, anrop, toasts } = appen(t, { stampel: null });
  d.querySelector('#anslutNu').click(); await vanta(15);
  assert.ok(anrop.includes('POST /api/workspaces/w1/tiktok-connection/anslut-nu'), JSON.stringify({ anrop, toasts }));
  assert.match(toasts.join('|'), /Ansluter till TikTok/);
});

for (const [namn, fore] of [['ett nytt konto', null], ['ett konto som redan var verifierat', '2026-01-01']]) {
  test(`appen: verifieringen syns som klar först när den är gjord — ${namn}`, async t => {
    const konto = { stampel: fore }, { d, toasts } = appen(t, konto);
    d.querySelector('#verifieraTikTok').click(); await vanta(150);
    assert.doesNotMatch(toasts.join('|'), /verifierat och kopplat/, 'påstår att det är klart för tidigt');
    assert.equal(d.querySelector('#connectModal').open, true);
    konto.stampel = '2026-12-22'; await vanta(150);
    assert.match(toasts.join('|'), /@mitt är verifierat och kopplat/);
    assert.equal(d.querySelector('#connectModal').open, false);
  });
}
