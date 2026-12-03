'use strict';
// DEMOLÄGET i en riktig webbläsare (vyra-demo-lage.js + vyra-demo.js, David 2026-12-01).
//
// Startsidans telefon ska köra VYRA:s RIKTIGA widgetar. Det här provet kör hela vägen som startsidan
// gör: en sida på samma adress bäddar in studio.html?overlay=1&demo=1, väntar på { vyraDemoRedo },
// och spelar kvällens steg med `live` — en händelse per steg — och läser sedan vad overlayn visar.
// Samtidigt finns en "kundlayout" i den riktiga lagringen, och provet kräver:
//   * kundens localStorage och sessionStorage är byte för byte orörda efteråt,
//   * servern fick inte ett enda API-anrop (/api/… eller /events) — bara statiska filer,
//   * EN HÄNDELSE TÄNDER EN WIDGET (David 2026-12-03: "jag vill inte alla ska synas samtigt"): när
//     demon svarat { vyraDemoLive } syns exakt den widget som steget gäller, med stegets namn i sig,
//     och ingen annan. Webbläsaren körs med overlay-aktiveringen på, som OBS ser overlayn: en widget
//     syns först när en riktig händelse av rätt slag kommit.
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

// Kvällens steg som startsidan skickar dem (landing-telefon.js), vad som ska synas och vilket namn.
const STEG = [
  ['toplike', [['likes', { lista: [['sara', 420], ['leo', 380], ['elin', 300]] }]], '.vyra-toplike', /sara/],
  ['topgift', [['gava', { namn: 'sara', gava: 'Lion' }]], '.vyra-topgift', /sara/],
  ['streak', [['gava', { namn: 'leo', gava: 'Rose', antal: 18 }]], '.vyra-streak', /leo/],
  ['paket', [['battle', { status: 'start', id: 'prov-match-1' }]], '.battle-pack-full', null],
  ['mvp', [['battle', { status: 'start', id: 'prov-match-2', kvar: 20 }], ['gava', { namn: 'leo', gava: 'Galaxy', antal: 3 }],
    ['gava', { namn: 'sara', gava: 'Rose', antal: 5 }], ['battle', { status: 'end', id: 'prov-match-2' }]], '.battle-mvp', /leo/],
  ['fl50', [['fl50', { namn: 'noah' }]], '.fan-level-50', /noah/i],
  ['gifter', [['gifter', { namn: 'leo', niva: 25 }]], '.gifter-level-up', /leo/],
  ['fan', [['fan', { namn: 'mira', niva: 12 }]], '.fan-level-up', /mira/],
  ['guardian', [['guardian', { namn: 'elin' }]], '.guardian-emblem', /elin/]
];

test('demon tänder en widget per händelse och rör varken kundens lagring eller API:t', { skip, timeout: 150000 }, async () => {
  const webblasare = await startaWebblasare({ aktivering: true });
  const ctx = await webblasare.newContext({ viewport: { width: 900, height: 1100 } });
  const page = await ctx.newPage();
  const fel = []; page.on('pageerror', e => fel.push(e.message));
  // TikToks gåvovideo (Lion) svarar tomt: provet har ingen väg ut.
  await page.route(/tiktokcdn\.com/, r => r.fulfill({ status: 404, body: '' }));
  try {
    await page.goto(`${bas}/404.html`);
    await page.evaluate(k => { for (const [n, v] of Object.entries(k)) localStorage.setItem(n, v); sessionStorage.setItem('vyra-flik', 'kund'); }, KUNDENS);
    const fore = await lagring(page);
    anrop.length = 0;

    // Som startsidan: bädda in demon och vänta på att den säger att den är redo.
    await page.evaluate(() => new Promise((klar, fel) => {
      const f = document.createElement('iframe');
      f.id = 'demo'; f.style.cssText = 'width:540px;height:960px;border:0';
      window.__svar = [];
      addEventListener('message', e => { if (e.origin !== location.origin || !e.data) return; if (e.data.vyraDemoRedo) klar(); if (e.data.vyraDemoLive) window.__svar.push(e.data.vyraDemoLive); });
      setTimeout(() => fel(new Error('demon blev aldrig redo')), 40000);
      f.src = 'studio.html?overlay=1&demo=1'; document.body.appendChild(f);
    }));
    const demo = page.frame({ url: /demo=1/ });
    assert.ok(demo, 'hittade inte demoramen');
    assert.deepEqual(await demo.evaluate(() => state.widgets.map(w => w.type)),
      ['templateTopLike', 'templateTopGift', 'templateTopStreak', 'templateGloveSnipe', 'templateBattleMvp', 'templateFanLevel50',
        'templateGifterLevel', 'templateFanLevel', 'templateGuardianEmblem']);

    let id = 0;
    for (const [widget, handelser, sel, namn] of STEG) {
      id++;
      await page.evaluate(([widget, handelser, id]) => document.getElementById('demo').contentWindow.postMessage({ vyraDemo: 'live', id, widget, handelser }, location.origin), [widget, handelser, id]);
      await page.waitForFunction(id => window.__svar.includes(id), id, { timeout: 8000, polling: 50 });
      // Svaret kommer först när widgeten syns — mät direkt, och en gång till när firandet hunnit fram.
      for (const vanta of [0, 900]) {
        await demo.waitForTimeout(vanta);
        const m = await demo.evaluate(sel => {
          const synliga = [...document.querySelectorAll('.canvas > .widget')].filter(w => {
            const cs = getComputedStyle(w), r = w.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.5 && r.width > 4 && r.height > 4 && !w.classList.contains('widget-hidden');
          });
          return { synliga: synliga.map(w => w.className.split(' ').slice(0, 3).join('.')), ratt: synliga.length === 1 && synliga[0].matches(sel),
            text: synliga.map(w => w.textContent.replace(/\s+/g, ' ')).join(' | '),
            zoom: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vyra-demo-s')) || 1 };
        }, sel);
        assert.ok(m.ratt, `${widget}: ${sel} ska vara den enda widget som syns, men det syns: ${m.synliga.join(', ') || 'ingen'}`);
        if (namn) assert.match(m.text, namn, `${widget}: namnet syns inte i widgeten: ${m.text}`);
        assert.ok(m.zoom >= 1 && m.zoom <= 3, `${widget}: zoomen är ${m.zoom}`);
      }
      // Top Gift visar gåvosidan (Lion) när steget börjar, inte profilen (granskningen, elfte varvet).
      if (widget === 'topgift') {
        const fram = await demo.evaluate(() => { const f = document.querySelector('.vyra-topgift .vyra-flip'); return f ? new DOMMatrix(getComputedStyle(f).transform).m11 : null; });
        assert.ok(fram !== null && fram < -0.5, `Top Gift visar inte gåvosidan när Lion landat (m11 = ${fram})`);
        // Gåvosidan är TikToks Lion-ikon, inte gåvovideons beskurna lejonhuvud (David 2026-12-03).
        const sida = await demo.evaluate(() => ({ ikon: [...document.querySelectorAll('.vyra-topgift img')].map(i => i.getAttribute('src')).filter(s => /8371_Lion\.png/.test(s)).length,
          video: !!document.querySelector('.vyra-topgift.tgv-aktiv, .vyra-topgift .vyra-topgift-video') }));
        assert.equal(sida.ikon, 1, 'Top Gift visar inte Lion-ikonen');
        assert.equal(sida.video, false, 'Top Gift spelar gåvovideon i telefonen');
        // Kronan hör till profilsidan: den svävade över Lion-ikonen (fjortonde varvet).
        const krona = await demo.evaluate(() => { const k = document.querySelector('.vyra-topgift .tgd-kronfaste'); return k ? +getComputedStyle(k).opacity : null; });
        assert.ok(krona !== null && krona < 0.1, `kronan syns över gåvosidan (opacitet ${krona})`);
        // Varvet är 16 s i demon: gåvosidan står kvar en stund, inte drygt 4 s som kortets egna 10 s.
        await demo.waitForTimeout(4000);
        const kvar = await demo.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.vyra-topgift .vyra-flip')).transform).m11);
        assert.ok(kvar < -0.5, `Top Gift vände till profilen efter några sekunder (m11 = ${kvar})`);
      }
      // CENTRERAD (elfte varvet: Top Like och Top Streak stod till vänster om mitten). När zoomen
      // landat ska det som syns av widgeten — text, bilder, video — stå mitt i ramen i sidled.
      await demo.waitForTimeout(2000);
      const c = await demo.evaluate(sel => {
        const el = [...document.querySelectorAll('.canvas > .widget')].find(w => w.matches(sel) && getComputedStyle(w).visibility !== 'hidden');
        let v = Infinity, h = -Infinity; const b0 = el.getBoundingClientRect();
        const ta = r => { if (r.width < 1 || r.height < 1 || r.left < b0.left - b0.width / 4 || r.right > b0.right + b0.width / 4) return; v = Math.min(v, r.left); h = Math.max(h, r.right); };
        el.querySelectorAll('img, video, canvas, svg, *').forEach(d => {
          const cs = getComputedStyle(d); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return;
          if (/^(IMG|VIDEO|CANVAS)$/.test(d.tagName)) return ta(d.getBoundingClientRect());
          d.childNodes.forEach(n => { if (n.nodeType === 3 && n.nodeValue.trim()) { const r = document.createRange(); r.selectNodeContents(n); ta(r.getBoundingClientRect()); } });
        });
        return { mitt: (v + h) / 2, bredd: innerWidth };
      }, sel);
      assert.ok(Math.abs(c.mitt - c.bredd / 2) < c.bredd * 0.06, `${widget}: står inte mitt i ramen (mitten ${Math.round(c.mitt)} av ${c.bredd})`);
      // Battle-paketet: matchstarten spelar paketets Tap Tap-klipp i widgeten (battle-fx-auto.js).
      // Battle MVP och Guardian står i sidans typsnitt i demon, inte i kursiv antikva (fjortonde varvet).
      if (widget === 'mvp') assert.deepEqual(await demo.evaluate(() => [...document.querySelectorAll('.battle-mvp .mvp-copy :is(small,h2)')]
        .map(e => { const cs = getComputedStyle(e); return /Georgia|(^|,\s*)serif$/i.test(cs.fontFamily) || cs.fontStyle === 'italic'; })), [false, false], 'Battle MVP står i kursiv antikva');
      if (widget === 'paket') assert.match(await demo.evaluate(() => (document.querySelector('.battle-pack-full.pack-active video') || {}).src || ''), /\/tap\.webm$/, 'matchstarten spelade inte Tap Tap');
    }

    // SAMMA SIFFROR VARJE GÅNG (elfte varvet: Gifter visade 25 → 26 i en körning och 24 → 25 i en
    // annan). Samma steg en gång till ger samma nivåer.
    for (const [widget, handelser, sel, , vantat] of [['gifter', [['gifter', { namn: 'leo', niva: 25 }]], '.gifter-level-up', null, /24\s*→\s*25/],
      ['fan', [['fan', { namn: 'mira', niva: 12 }]], '.fan-level-up', null, /LEVEL UP\s*12/]]) {
      id++;
      await page.evaluate(([widget, handelser, id]) => document.getElementById('demo').contentWindow.postMessage({ vyraDemo: 'live', id, widget, handelser }, location.origin), [widget, handelser, id]);
      await page.waitForFunction(id => window.__svar.includes(id), id, { timeout: 8000, polling: 50 });
      await demo.waitForTimeout(900);
      const text = await demo.evaluate(sel => [...document.querySelectorAll(sel)].filter(w => getComputedStyle(w).visibility !== 'hidden').map(w => w.textContent.replace(/\s+/g, ' ')).join(' | '), sel);
      assert.match(text, vantat, `${widget} visade andra siffror andra gången: ${text}`);
    }

    // INGET LJUD: all media som spelas i ramen är tyst.
    const ljud = await demo.evaluate(() => [...document.querySelectorAll('audio, video')].filter(m => !m.paused && !m.muted).map(m => m.currentSrc));
    assert.deepEqual(ljud, [], 'media spelas med ljud i demon');

    const syns = await demo.evaluate(() => ({ stoppade: VyraDemoLage.stoppade.length, demoLagring: localStorage.getItem('vyra-state') }));
    assert.ok(syns.stoppade > 0, 'demon försökte inte ens nå API:t — då prövas inte skyddet');
    assert.doesNotMatch(String(syns.demoLagring), /kundens-mal/, 'demon såg kundens layout');

    const api = anrop.filter(u => /^\/(api|events)\b/.test(u) || !/\.[a-z0-9]+$/i.test(u));
    assert.deepEqual(api, [], `servern fick API-anrop från demon: ${api.join(', ')}`);
    assert.equal(await lagring(page), fore, 'kundens lagring ändrades av demon');
    assert.deepEqual(fel, []);
  } finally { await ctx.close(); await webblasare.close() }
});

test('demon lyssnar inte på okända meddelanden', { skip, timeout: 60000 }, async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${bas}/studio.html?overlay=1&demo=1`);
  await page.waitForFunction(() => !!window.VyraDemo, null, { timeout: 40000, polling: 100 });
  const fore = await page.evaluate(() => JSON.stringify(state.widgets.map(w => [w.type, w.id, w.hidden])));
  await page.evaluate(() => {
    postMessage({ vyraDemo: 'radera-allt' }, location.origin);
    postMessage({ annat: 'gava' }, location.origin);
    postMessage('gava', location.origin);
  });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => JSON.stringify(state.widgets.map(w => [w.type, w.id, w.hidden]))), fore);
  assert.equal(await page.evaluate(() => VyraDemo.skicka('finns-inte')), false);
  await ctx.close();
});
