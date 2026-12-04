'use strict';
// HÖGERPANELEN FÖR VARJE KATALOGNYCKEL: INGEN EMOJI, INGET SPILL, ALLTID RAMEN (granskningen 2026-12-04).
//
// Granskningen av alla katalognycklar hittade emojis som ikoner i panelerna (🔗/🔓 på proportionslåset,
// 🎨 på "Ärv färgschema", ⏭ ↔ ▶ ■ på knappar, ikoner i Bertils kast, ☺ på emojiknappen, en emoji i
// standardtexten för Egen text). Den hittade också text som gick ut över panelens kant. Dessutom stod
// en hel panelgeneration (Hjärtan & moln, Boxgame-klockan, Social Alert, Bertil, Chattavatar,
// Energimätaren, Ordjakten, Quiz, Viewer Showcase) utanför ramen. Provet går igenom alla nycklar i
// docs/katalogkarta.md och kräver att
//   * panelen är ramens (data-panelram="1"),
//   * ingen synlig text, inget alternativ i en meny, ingen platshållare och inget textfältsvärde
//     innehåller ett bildtecken (\p{Extended_Pictographic} eller flaggbokstäver),
//   * inget synligt element sticker ut över panelens vänster- eller högerkant.
//
// Undantag, och varför:
//   * ▶ är ramens tecken för "Testa widget" — en spela-pil, inte en emoji-ikon. ©®™ och pilarna ↔-↙
//     räknas också till Extended_Pictographic men är typografi.
//   * #heartIcon är tittarens eget val av tecken i Heart Me-målet (innehåll, inte panelens ikon), och
//     .lf-p är partiklarna i Like Fountains rörelseförhandsvisning (en bild av widgeten).
//   * Element med position:fixed (menyer och dialoger som hör till sidan) och ramens visuellt dolda
//     rubrik (clip, 1×1 px — den finns för skärmläsare) räknas inte som spill.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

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

const NYCKLAR = [...new Set(fs.readFileSync(path.join(ROOT, 'docs', 'katalogkarta.md'), 'utf8')
  .match(/catalog:[A-Za-z0-9:_.-]+/g) || [])].map(k => k.replace(/[.:]+$/, '')).sort();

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

test('katalogkartan listar nycklar att prova', () => {
  assert.ok(NYCKLAR.length >= 150, `bara ${NYCKLAR.length} nycklar i docs/katalogkarta.md`);
});

// Körs i sidan för en vald widget.
function granska() {
  const pn = document.querySelector('.properties');
  if (!pn) return { fel: 'ingen panel' };
  pn.querySelectorAll('.collapsible').forEach(g => g.classList.add('open'));
  pn.querySelectorAll('details').forEach(d => { d.open = true; });
  const syns = e => !e.closest('[hidden],[data-panelram-forvaring],[data-pr-dold-rubrik]')
    && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const undantag = e => !!e.closest('#heartIcon, .lf-p');
  const BILD = /(?![▶©®™↔-↙↩↪])[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u;
  const emoji = [];
  const tw = document.createTreeWalker(pn, NodeFilter.SHOW_TEXT);
  let t;
  while ((t = tw.nextNode())) {
    const e = t.parentElement;
    if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || !syns(e) || undantag(e)) continue;
    if (BILD.test(t.textContent)) emoji.push(t.textContent.trim().slice(0, 60));
  }
  pn.querySelectorAll('[placeholder]').forEach(e => { if (syns(e) && !undantag(e) && BILD.test(e.getAttribute('placeholder'))) emoji.push('platshållare: ' + e.getAttribute('placeholder')); });
  pn.querySelectorAll('select').forEach(s => { if (!syns(s)) return; for (const o of s.options) if (BILD.test(o.textContent)) emoji.push('alternativ: ' + o.textContent.trim()); });
  pn.querySelectorAll('input:not([type]), input[type=text], textarea').forEach(e => { if (syns(e) && !undantag(e) && BILD.test(e.value)) emoji.push('fält #' + e.id + ': ' + e.value.slice(0, 60)); });

  const P = pn.getBoundingClientRect();
  const spill = [...pn.querySelectorAll('*')].filter(e => {
    if (!syns(e)) return false;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || getComputedStyle(e).position === 'fixed') return false;
    return r.right > P.right + 1 || r.left < P.left - 1;
  }).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' "' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"');
  return { ram: pn.dataset.panelram === '1', emoji: [...new Set(emoji)], spill: spill.slice(0, 10) };
}

test('ingen panel har emoji eller spill, och alla står i ramen — alla katalognycklar', { skip, timeout: 900000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const sidfel = [];
  page.on('pageerror', e => sidfel.push(String(e && e.message || e)));
  await page.route(/tiktokcdn|youtube|spotify/, r => r.fulfill({ status: 404, body: '' }));
  try {
    await page.goto(`${bas}/studio.html?open=layout`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!document.querySelector('.editor-shell') && typeof window.VyraWidgets?.create === 'function'
      && !!window.VyraPanelregister, null, { timeout: 60000, polling: 100 });
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.VyraSessionState?.projectLocalSession?.());
    const brister = [];
    for (const n of NYCKLAR) {
      await page.evaluate(n => {
        state.widgets.length = 0;
        const w = window.VyraWidgets.create(n); w.id = 'granska'; w.x = 200; w.y = 200; delete w.hidden;
        state.widgets.push(w); selected = w.id; render();
      }, n);
      await page.waitForTimeout(500);
      const r = await page.evaluate(granska);
      if (r.fel) { brister.push(`${n}: ${r.fel}`); continue; }
      if (!r.ram) brister.push(`${n}: panelen står utanför ramen`);
      if (r.emoji.length) brister.push(`${n}: emoji i panelen: ${r.emoji.join(' | ')}`);
      if (r.spill.length) brister.push(`${n}: spiller utanför panelen: ${r.spill.join(', ')}`);
    }
    assert.deepEqual(brister, [], brister.join('\n'));
    assert.deepEqual(sidfel, [], 'sidfel: ' + sidfel.join(' | '));
  } finally {
    await page.close();
  }
});
