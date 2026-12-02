'use strict';
// TEXTKONTUR I OVERLAY-UTGÅNGEN (overlay-textkontur.js).
//
// Kravet: användarnamn och siffror ligger över streamarens kamera eller spel och ska gå att läsa
// mot BÅDE vit och svart bakgrund. Uppmätt 2026-10-15: Battle MVP Auroras namn var vitt med en
// ensam mjuk skugga (0 1px 4px) och nästan osynligt mot ljus bakgrund.
//
// Tre påståenden:
//   1. I overlay-läget får namnet en tät kontur, och designens egen skugga ligger kvar efter den.
//   2. I studion rörs ingenting — samma widget, samma skugga som stilmallen ger.
//   3. En design som uttryckligen släckt skuggan (`none !important`, ranking-sixpack.css #604,
//      siffror på egna plattor) får behålla det.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4', '.webm': 'video/webm' };

function servera() {
  const server = http.createServer((req, res) => {
    const fil = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''));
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
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den');
  server = await servera();
  bas = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});

async function oppna(url) {
  const sida = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await sida.goto(`${bas}/${url}`, { waitUntil: 'load' });
  await sida.waitForFunction(() => !!window.VyraWidgets && typeof window.render === 'function',
    null, { timeout: 30000, polling: 100 });
  await sida.waitForTimeout(3000);
  return sida;
}

// Bygger widgeten, utlöser larmet och läser namnet medan det syns.
async function battleMvpNamn(sida) {
  return sida.evaluate(async () => {
    state.widgets.length = 0;
    const w = window.VyraWidgets.create('catalog:battlemvp:aurora');
    w.x = 40; w.y = 30; state.widgets.push(w); selected = null; render();
    await new Promise(r => setTimeout(r, 400));
    window.triggerBattleMvp({ username: '@Kontur', __test: true });
    const t0 = Date.now();
    let h;
    while (Date.now() - t0 < 6000) {
      h = document.querySelector('.battle-mvp h2');
      if (h && h.textContent.includes('@Kontur') && h.dataset.vyraKontur) break;
      await new Promise(r => setTimeout(r, 100));
    }
    h = document.querySelector('.battle-mvp h2');
    return { txt: h && h.textContent, skugga: h && getComputedStyle(h).textShadow,
             flagga: h && h.dataset.vyraKontur || null,
             laddad: !!window.VyraTextKontur };
  });
}

test('overlay: Battle MVP-namnet får en tät kontur och behåller sin egen skugga', { skip }, async () => {
  const sida = await oppna('studio.html?overlay=1');
  const m = await battleMvpNamn(sida);
  await sida.close();
  assert.ok(m.laddad, 'overlay-textkontur.js laddades inte — saknas raden i media.js skript-svans?');
  assert.equal(m.txt, '@Kontur');
  assert.equal(m.flagga, '1', `namnet fick ingen kontur: ${m.skugga}`);
  // Fyra täta skuggor (blur 0) åt fyra håll = konturen.
  const tata = (m.skugga.match(/-?[\d.]+px -?[\d.]+px 0px/g) || []).length;
  assert.ok(tata >= 4, `väntade minst fyra täta skuggor, fick: ${m.skugga}`);
  assert.match(m.skugga, /0px 1px 4px$/, `designens egen skugga ska ligga kvar sist: ${m.skugga}`);
});

test('studio: samma widget rörs inte', { skip }, async () => {
  const sida = await oppna('studio.html');
  const m = await sida.evaluate(async () => {
    state.widgets.length = 0;
    const w = window.VyraWidgets.create('catalog:battlemvp:aurora');
    w.x = 40; w.y = 30; state.widgets.push(w); selected = null; render();
    await new Promise(r => setTimeout(r, 400));
    // Utlös larmet även här, så att namnet faktiskt finns att jämföra.
    window.triggerBattleMvp({ username: '@Kontur', __test: true });
    await new Promise(r => setTimeout(r, 2500));
    const h = document.querySelector('.battle-mvp h2');
    return { overlay: document.documentElement.classList.contains('overlay-output'),
             flaggor: document.querySelectorAll('[data-vyra-kontur]').length,
             inline: h ? h.style.textShadow : null };
  });
  await sida.close();
  assert.equal(m.overlay, false, 'kontrollmätning: sidan ska vara i studioläge');
  assert.equal(m.flaggor, 0, 'studion fick konturer — ska bara ske i overlay-utgången');
  assert.ok(!m.inline, `studions namn fick en inline-skugga: ${m.inline}`);
});

test('overlay: `text-shadow: none !important` i designen respekteras', { skip }, async () => {
  const sida = await oppna('studio.html?overlay=1');
  const m = await sida.evaluate(async () => {
    state.widgets.length = 0;
    const w = window.VyraWidgets.create('catalog:ranking:templateTopCoins:basic-v2');
    w.x = 40; w.y = 30; state.widgets.push(w); selected = null; render();
    await new Promise(r => setTimeout(r, 1200));
    const em = document.querySelector('.rk6 .toplike-row > em');
    return em && { skugga: getComputedStyle(em).textShadow, flagga: em.dataset.vyraKontur || null,
                   inline: em.style.textShadow };
  });
  await sida.close();
  assert.ok(m, 'kontrollmätning: rk6-raden renderades inte');
  assert.equal(m.skugga, 'none');
  assert.equal(m.flagga, null, 'flaggan sattes fast konturen aldrig slog igenom');
  assert.equal(m.inline, '', 'en verkningslös inline-skugga lämnades kvar');
});

test('kontrastkvoten räknas som WCAG', { skip }, async () => {
  const sida = await oppna('studio.html?overlay=1');
  const k = await sida.evaluate(() => [
    window.VyraTextKontur.kvot([255, 255, 255], [0, 0, 0]),
    window.VyraTextKontur.kvot([255, 255, 255], [255, 255, 255]),
  ]);
  await sida.close();
  assert.equal(Math.round(k[0]), 21);
  assert.equal(k[1], 1);
});

// ÄRVD GRADIENT (2026-12-02). Top Streak Design 2 skriver räknaren som `<em>×<b>18</b>
// <small>STREAK</small></em>`, där <em> har background-clip:text. Barnen ärver den genomskinliga
// fyllningen men inte klippet. De fick därför en mörk text-shadow, och eftersom fyllningen är
// genomskinlig var skuggan det enda som målades: siffran blev en svart klump i OBS.
// Konturen ska i stället ligga som drop-shadow på <em>, som målar gradienten.
test('overlay: Top Streak-räknaren i gradient blir ingen svart klump', { skip }, async () => {
  const sida = await oppna('studio.html?overlay=1');
  const m = await sida.evaluate(async () => {
    state.widgets.length = 0;
    const w = window.VyraWidgets.create('catalog:topstreak:design:2');
    w.x = 40; w.y = 30; state.widgets.push(w); selected = null; render();
    await new Promise(r => setTimeout(r, 400));
    // En riktig gåva (inget __test): den aktiverar widgeten i overlayn och sätter streaken.
    window.VyraLive.ingest({ type: 'gift', id: 'kontur-streak-1', uniqueId: 'maya', username: 'maya', nickname: 'maya',
      giftName: 'Rose', giftId: 5655, repeatCount: 18, diamondCount: 1, coins: 18, timestamp: new Date().toISOString() });
    const t0 = Date.now();
    let em;
    while (Date.now() - t0 < 6000) {
      em = document.querySelector('.vyra-streak.tsd2 .approved-streak-copy em');
      if (em && /18/.test(em.textContent) && em.dataset.vyraKontur) break;
      await new Promise(r => setTimeout(r, 100));
    }
    em = document.querySelector('.vyra-streak.tsd2 .approved-streak-copy em');
    if (!em) return { finns: false };
    const cs = getComputedStyle(em);
    return {
      finns: true, txt: em.textContent.replace(/\s+/g, ' ').trim(),
      klipp: cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text',
      filter: cs.filter, flagga: em.dataset.vyraKontur || null,
      barn: [...em.querySelectorAll('*')].map(b => ({ tagg: b.tagName, skugga: getComputedStyle(b).textShadow }))
    };
  });
  await sida.close();
  assert.ok(m.finns, 'räknaren renderades inte');
  assert.match(m.txt, /×\s*18/, `fel text i räknaren: ${m.txt}`);
  assert.ok(m.klipp, 'kontrollmätning: räknaren ska vara gradientklippt — annars mäter provet inget');
  // Barnen målas av förälderns gradient. En text-shadow på dem är det enda som syns.
  const skuggade = m.barn.filter(b => b.skugga && b.skugga !== 'none');
  assert.deepEqual(skuggade, [], `barn i gradienttexten fick text-shadow (svart klump i OBS): ${JSON.stringify(skuggade)}`);
  assert.equal(m.flagga, '1', 'räknaren fick ingen kontur alls');
  assert.match(m.filter, /drop-shadow/, `konturen ska ligga som drop-shadow på gradienten: ${m.filter}`);
});

// SKYDDSNÄTET (2026-12-02). Top Streak-felet ovan kom från vår egen kontur, men samma klump uppstår
// om en STILMALL ger ett barn i gradienttext en skugga — då ser harKontur() en "kontur" och lämnar
// elementet. Provet bygger mönstret själv (ingen katalognyckel har det idag) så att nästa widget
// som skrivs så fångas av overlayn i stället för i en sändning: barnet ska tappa skuggan, även
// barnbarnet, och gradienten ska få konturen.
test('overlay: skugga från stilmall på text i ärvd gradient släcks automatiskt', { skip }, async () => {
  const sida = await oppna('studio.html?overlay=1');
  const m = await sida.evaluate(async () => {
    state.widgets.length = 0;
    const w = window.VyraWidgets.create('catalog:battlemvp:aurora');
    w.x = 40; w.y = 30; state.widgets.push(w); selected = null; render();
    await new Promise(r => setTimeout(r, 400));
    const rot = document.querySelector('[data-id="' + w.id + '"]');
    const stil = document.createElement('style');
    stil.textContent = '.klumpprov{background:linear-gradient(#fff,#ff7a9c);-webkit-background-clip:text;background-clip:text;color:transparent;font:800 40px sans-serif}'
      + '.klumpprov span{color:inherit;-webkit-text-fill-color:inherit}.klumpprov .kb,.klumpprov .ki{text-shadow:0 2px 6px #000}';
    document.head.append(stil);
    const g = document.createElement('div');
    g.className = 'klumpprov';
    g.innerHTML = '×<span class="kb">42</span> <span><span class="ki">STREAK</span></span>';
    rot.append(g);
    await new Promise(r => setTimeout(r, 300));
    const skugga = s => getComputedStyle(g.querySelector(s)).textShadow;
    const fyll = s => getComputedStyle(g.querySelector(s)).webkitTextFillColor;
    return { fyll: [fyll('.kb'), fyll('.ki')], b: skugga('.kb'), i: skugga('.ki'), filter: getComputedStyle(g).filter, flagga: g.dataset.vyraKontur || null };
  });
  await sida.close();
  assert.deepEqual(m.fyll, ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'], 'kontrollmätning: barnen ska ärva den genomskinliga fyllningen');
  assert.equal(m.b, 'none', `barnet behöll sin skugga — svart klump: ${m.b}`);
  assert.equal(m.i, 'none', `barnbarnet behöll sin skugga — svart klump: ${m.i}`);
  assert.equal(m.flagga, '1', 'gradienten fick ingen kontur');
  assert.match(m.filter, /drop-shadow/, `konturen ska ligga på gradienten: ${m.filter}`);
});

test('studio: skyddsnätet rör inte studion', { skip }, async () => {
  const sida = await oppna('studio.html');
  const n = await sida.evaluate(async () => {
    const g = document.createElement('div');
    g.setAttribute('data-id', 'klumpprov-studio');
    g.innerHTML = '<div style="-webkit-background-clip:text;background-clip:text;color:transparent;background:linear-gradient(#fff,#f0f)"><b style="text-shadow:0 2px 6px #000">7</b></div>';
    document.body.append(g);
    await new Promise(r => setTimeout(r, 300));
    return { skugga: getComputedStyle(g.querySelector('b')).textShadow, klump: document.querySelectorAll('[data-vyra-klump]').length };
  });
  await sida.close();
  assert.equal(n.klump, 0, 'skyddsnätet körde i studion');
  assert.notEqual(n.skugga, 'none', 'studions skugga släcktes');
});
