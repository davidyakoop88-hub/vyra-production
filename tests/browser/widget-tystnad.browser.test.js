'use strict';
// INGEN WIDGET HAR LJUD (David 2026-12-02: "ingen av widget ska ha ljud, bara boxgame klocka ska läsa
// sista 10 sekunderna").
//
// Provet går igenom VARJE katalognyckel (tests/helpers/katalognycklar.js) i en riktig webbläsare, två
// gånger:
//   studio  — widgeten väljs och ▶ Testa widget spelas (VyraTestspel), plus widgetens egna
//             ▶ Testa-knappar i panelen där sådana finns;
//   overlay — widgeten står ensam i OBS-läget och får livehändelser: en battle som börjar, gåvor
//             (en liten, en stor och widgetens egna valda gåvor), likes, följ, delning, chatt, familjens
//             alert-trigger, och battlens slut.
// Widgeten bär dessutom alla ljudfält en ÄLDRE layout kan ha sparat (fwSound, campaignSound, bpVolym …)
// — de ska inte längre ge ljud.
//
// Före sidans skript läggs en lyssnare på varje väg ett ljud kan ta:
//   * HTMLMediaElement.play() på ett element som inte är muted (video, audio, new Audio)
//   * new Audio(...)
//   * AudioScheduledSourceNode.start() — en oscillator eller buffertkälla som startas i en AudioContext
//   * speechSynthesis.speak()
// och efter varje nyckel kontrolleras att varje <video>/<audio> i duken är muted.
//
// UNDANTAG: Box Game-klockan (läser upp 10 … 1, tests/boxgame-klocka.test.js), Låtönskningar
// (YouTube/Spotify — att spela musik är widgetens uppgift), Bertil paket (talet i klippen är scenen,
// David 2026-12-09; tests/bertil-paket.test.js) och Gift Fireworks (uppskjutning och smäll, David
// 2026-12-09: "fyrverkeri ska göra ljud"; tests/gift-fireworks-sound.test.js).
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { kravNycklar, ALERTS } = require('../helpers/katalognycklar.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.gif': 'image/gif' };

function servera() {
  const server = http.createServer((req, res) => {
    const u = String(req.url || '').split('?')[0];
    if (u.startsWith('/api/')) { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{}'); return; }
    const fil = path.join(ROOT, decodeURIComponent(u).replace(/^\/+/, ''));
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end('nej'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

const UNDANTAG = k => k === 'catalog:boxgame' || k.startsWith('catalog:latonskningar') || k === 'catalog:vyrapaket:bertil'
  || k.startsWith('catalog:giftfireworks');
// UTANFÖR KATALOGEN, MEN I GAMLA LAYOUTER. Gift Fireworks dukteman (festival …) och Gift Campaigns
// aura-teman (gold/platinum/emerald) har inget kort i katalogen längre, men fabriken bygger dem och en
// sparad layout kan bära dem. Det var just de som hade ljud (uppskjutning och smäll, klangen vid gåva).
// (Gift Fireworks dukteman har ljud igen sedan 2026-12-09 och provas inte här.)
const GAMLA_NYCKLAR = ['catalog:giftcampaign:gold:landscape', 'catalog:giftcampaign:emerald:portrait'];
const NYCKLAR = [...new Set([...kravNycklar(), ...GAMLA_NYCKLAR])].filter(k => !UNDANTAG(k))
  .filter(k => !process.env.TYST_FILTER || k.includes(process.env.TYST_FILTER));

// Det en äldre layout kan ha sparat. Inget av det får ge ljud längre.
const GAMLA_LJUDFALT = { campaignSound: true, campaignVolume: 100 };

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

// Lyssnarna, installerade före varje skript på sidan.
function lyssnare() {
  const logg = window.__ljud = [];
  const notera = (vag, kalla) => logg.push({ vag, kalla: String(kalla || '').slice(-80), nyckel: window.__ljudNyckel || '',
    stack: String(new Error().stack || '').split('\n').slice(2, 5).map(s => s.trim()).join(' < ') });
  const P = HTMLMediaElement.prototype, play = P.play;
  P.play = function () {
    if (!this.muted && this.volume > 0) notera('play() på omutat ' + this.tagName.toLowerCase(), this.currentSrc || this.src);
    return play.apply(this, arguments);
  };
  const A = window.Audio;
  if (typeof A === 'function') {
    const Ljud = function (src) { notera('new Audio', src); return new A(src); };
    Ljud.prototype = A.prototype;
    window.Audio = Ljud;
  }
  if (window.AudioScheduledSourceNode) {
    const S = AudioScheduledSourceNode.prototype, start = S.start;
    S.start = function () { notera('AudioContext ' + this.constructor.name + '.start', ''); return start.apply(this, arguments); };
  }
  if (window.speechSynthesis) {
    const tala = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = u => { notera('speechSynthesis.speak', u && u.text); return tala(u); };
  }
}

async function oppna(url) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, locale: 'sv-SE' });
  const fel = []; page.on('pageerror', e => fel.push(String(e && e.message || e)));
  await page.addInitScript(lyssnare);
  await page.goto(`${bas}/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.VyraWidgets && typeof render === 'function' && !!window.VyraTestspel
    && typeof window.routeLiveBattleEvent === 'function' && !!window.VyraBattleMvp && !!window.VyraBoxgame && !!window.VyraBertilPaket,
  null, { timeout: 60000, polling: 100 });
  await page.waitForTimeout(2500);
  return { page, fel };
}

// Körs i sidan, en nyckel i taget.
const KOR = async ([nycklar, falt, alerts, studio]) => {
  const vanta = ms => new Promise(r => setTimeout(r, ms));
  const omutade = () => [...document.querySelectorAll('.canvas video, .canvas audio')]
    .filter(m => !m.muted).map(m => 'omutat ' + m.tagName.toLowerCase() + ' i duken: ' + String(m.currentSrc || m.src).slice(-60));
  const ut = [];
  let n = 0;
  for (const k of nycklar) {
    window.__ljudNyckel = k;
    const fore = window.__ljud.length;
    const r = { k, spelad: false, handelser: 0 };
    try {
      const w = Object.assign(VyraWidgets.create(k), falt, { id: 'tyst', x: 20, y: 20 });
      state.widgets = [w]; selected = studio ? 'tyst' : null; render();
      await vanta(60);
      r.ritad = !!document.querySelector('.canvas [data-id="tyst"]');
      if (studio) {
        if (window.VyraTestspel.kan(w)) {
          r.spelad = window.VyraTestspel.spela(w) !== false;
          // Låt testet spela tills det är klart, högst 1,6 s: kampanjens bidrag kommer var 0,6 s.
          for (let t = 0; t < 1600 && window.VyraTestspel.status().aktiv; t += 100) await vanta(100);
          window.VyraTestspel.stoppa();
        }
        const knappar = [...document.querySelectorAll('.properties [data-bp-testa]')];
        for (const b of knappar) { b.click(); r.spelad = true; await vanta(150); }
      } else {
        const id = s => 'tyst-' + (++n) + '-' + s;
        const ingest = e => { try { window.VyraLive.ingest(Object.assign({ id: id(e.type), at: Date.now(), timestamp: Date.now() }, e)); r.handelser++; } catch (_) {} };
        const anvandare = { username: 'ljudvakt', name: 'Ljudvakt', uniqueId: 'ljudvakt', profileImage: 'assets/images/test-profile.svg' };
        window.routeLiveBattleEvent({ type: 'battle', battleStatus: 'start', battleId: 'b' + n });
        ingest(Object.assign({ type: 'gift', giftName: 'Rose', giftId: '5655', diamonds: 1, coins: 1, count: 1, repeatEnd: true }, anvandare));
        ingest(Object.assign({ type: 'gift', giftName: 'Lion', giftId: '6369', diamonds: 29999, coins: 29999, count: 3, repeatEnd: true }, anvandare));
        // Widgetens egna valda gåvor: Bertil paket väljer sina kast med giftId, en kampanj räknar giftName0–5.
        const val = w.bpGavor && typeof w.bpGavor === 'object' ? Object.values(w.bpGavor).map(l => Array.isArray(l) ? l[0] : null).filter(Boolean) : [];
        for (let i = 0; i < 6; i++) if (w['giftName' + i]) val.push({ name: w['giftName' + i], giftId: w['giftId' + i] || '' });
        for (const g of val) ingest(Object.assign({ type: 'gift', giftName: g.name, giftId: String(g.giftId || ''), diamonds: 10, coins: 10, count: 1, repeatEnd: true }, anvandare));
        ingest(Object.assign({ type: 'like', count: 30, totalLikes: 5000 }, anvandare));
        ingest(Object.assign({ type: 'follow' }, anvandare));
        ingest(Object.assign({ type: 'share' }, anvandare));
        ingest(Object.assign({ type: 'chat', comment: 'hej hej', message: 'hej hej' }, anvandare));
        const a = alerts[w.type];
        if (a && typeof window[a[0]] === 'function') { try { window[a[0]](...a.slice(1)); r.handelser++; } catch (_) {} }
        await vanta(200);
        window.routeLiveBattleEvent({ type: 'battle', battleStatus: 'end', battleId: 'b' + n });
        await vanta(500);
      }
      r.omutade = omutade();
    } catch (e) { r.fel = String(e && e.message || e); }
    r.ljud = window.__ljud.slice(fore);
    window.dispatchEvent(new Event('vyra-session-ended'));
    ut.push(r);
  }
  state.widgets = []; render();
  return ut;
};

for (const [lage, url, studio] of [['studio', 'studio.html?open=layout', true], ['overlay', 'studio.html?overlay=1', false]]) {
  test(`${lage}: ingen katalogwidget spelar ljud${studio ? ' under ▶ Testa' : ' när livehändelserna kommer'} (utom Box Game, Låtönskningar, Bertil paket och Gift Fireworks)`,
    { skip, timeout: 900000 }, async () => {
      const { page, fel } = await oppna(url);
      try {
        const svar = await page.evaluate(KOR, [NYCKLAR, GAMLA_LJUDFALT, ALERTS, studio]);
        assert.equal(svar.length, NYCKLAR.length);
        const brott = [];
        for (const r of svar) {
          if (r.fel) brott.push(`${r.k}: körningen kastade: ${r.fel}`);
          for (const l of r.ljud) brott.push(`${r.k}: ${l.vag} ${l.kalla} (${l.stack})`);
          for (const m of r.omutade || []) brott.push(`${r.k}: ${m}`);
        }
        // Kontrollmätning: provet mätte något. Utan ritade widgetar eller spelade tester är tystnaden gratis.
        const ritade = svar.filter(r => r.ritad).length;
        assert.ok(ritade >= NYCKLAR.length * 0.9, `bara ${ritade} av ${NYCKLAR.length} nycklar ritades`);
        if (studio) {
          const spelade = svar.filter(r => r.spelad).length;
          assert.ok(spelade >= 60, `bara ${spelade} nycklar spelade ▶ Testa`);
          for (const k of GAMLA_NYCKLAR)
            assert.ok(svar.find(r => r.k === k)?.spelad, `${k} spelade inte ▶ Testa — tystnaden vore omätt`);
        } else {
          // Sex händelser via VyraLive.ingest (två gåvor, like, följ, delning, chatt) för varje nyckel.
          const utan = svar.filter(r => r.handelser < 6).map(r => `${r.k} (${r.handelser})`);
          assert.deepEqual(utan, [], 'livehändelserna nådde inte fram');
        }
        assert.deepEqual(brott, [], `${lage}: widgetar som gav ljud`);
      } finally { await page.close() }
    });
}

// Kontrollmätningen av själva lyssnarna: en omutad video, ett new Audio, en oscillator och speak()
// noteras alla. Utan den här vore provet ovan grönt även om en lyssnare tappat sitt fäste.
test('lyssnarna fångar varje ljudväg', { skip, timeout: 120000 }, async () => {
  const { page } = await oppna('studio.html?overlay=1');
  try {
    const vagar = await page.evaluate(async () => {
      const fore = window.__ljud.length;
      const v = document.createElement('video'); v.src = 'assets/gift-scene/egg-v4.mp4'; v.play().catch(() => {});
      const m = document.createElement('video'); m.muted = true; m.src = 'assets/gift-scene/egg-v4.mp4'; m.play().catch(() => {});
      new Audio('assets/sounds/boxgame/nedrakning-jack.mp3').play().catch(() => {});
      const c = new AudioContext(), o = c.createOscillator(); o.connect(c.destination); o.start(); o.stop(c.currentTime + 0.01);
      if (window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance('test'));
      await new Promise(r => setTimeout(r, 50));
      try { c.close(); } catch (_) {}
      try { speechSynthesis.cancel(); } catch (_) {}
      return window.__ljud.slice(fore).map(l => l.vag);
    });
    assert.ok(vagar.includes('play() på omutat video'), 'en omutad video noterades inte: ' + vagar.join(', '));
    assert.ok(vagar.includes('new Audio'), 'new Audio noterades inte');
    assert.ok(vagar.includes('play() på omutat audio'), 'Audio.play() noterades inte');
    assert.ok(vagar.some(v => /^AudioContext OscillatorNode\.start$/.test(v)), 'oscillatorn noterades inte');
    assert.ok(vagar.includes('speechSynthesis.speak'), 'speak() noterades inte');
    assert.equal(vagar.filter(v => v === 'play() på omutat video').length, 1, 'den mutade videon räknades som ljud');
  } finally { await page.close() }
});
