'use strict';
// Rutan "Skriv i TikTok-chatten" syns bara när appen har en chattbot. I webben och äldre appar svarar
// /api/chattbot 404, och då får kunden inte se knappar som inget gör.
const test = require('node:test'), assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const ROOT = path.join(__dirname, '..', '..');
const skip = hoppaOver();
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };

test('rutan visas med chattbot, är borta utan, och på/av når appen', { skip, timeout: 120000 }, async () => {
  let inloggad = '', finns = true, bot = { ok: true, pa: false, valkommen: true, tack: true, valkommenText: 'Välkommen {namn}!', tackText: 'Tack för {gåva} {namn}!', niva: false, nivaText: 'Grattis {namn}!', sprak: 'sv', konto: 'jag.live', aktiv: false, lage: '', stopp: '', sist: null, loggarIn: false, ko: 0 };
  const server = http.createServer((q, s) => {
    const u = q.url.split('?')[0];
    if (u === '/api/chattbot' && finns) { let b = ''; q.on('data', d => { b += d; }).on('end', () => { if (b) bot = { ...bot, ...JSON.parse(b) }; s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(bot)); }); return; }
    // En äldre app: inloggningen tar en stund och slår inte på boten.
    if (u === '/api/chattbot/logga-in') { bot = { ...bot, loggarIn: true }; setTimeout(() => { bot = { ...bot, loggarIn: false, konto: inloggad }; }, 2500); s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify(bot)); }
    const fil = path.join(ROOT, decodeURIComponent(u));
    if (u.startsWith('/api/') || !fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { s.writeHead(404); return s.end('{}'); }
    s.writeHead(200, { 'content-type': TYP[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(s);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await startaWebblasare();
  if (!b) throw new Error('hittade en webbläsare men kunde inte starta den - se tests/helpers/webblasare.js');
  try {
    const p = await b.newPage(), adress = `http://127.0.0.1:${server.address().port}/studio.html`;
    await p.goto(adress, { waitUntil: 'load' }); await p.waitForFunction(() => typeof showExtra === 'function' && window.VyraChattbot);
    await p.evaluate(() => showExtra('chatbot')); await p.waitForSelector('#cbtPa', { state: 'visible' });
    await p.evaluate(() => document.querySelector('#cbtPa').click());
    await p.waitForFunction(() => document.querySelector('#cbtPa').getAttribute('aria-checked') === 'true'); assert.equal(bot.pa, true);
    // Ett nytt val går att slå på, och ett val som appen inte har (vinst saknas i svaret) visas inte.
    await p.evaluate(() => document.querySelector('#cbtNiva').click());
    await p.waitForFunction(() => document.querySelector('#cbtNiva').getAttribute('aria-checked') === 'true'); assert.equal(bot.niva, true);
    assert.equal(await p.evaluate(() => document.querySelector('#cbtVinst')), null);
    // "Logga in och slå på" gör båda sakerna även i en app som bara loggar in; en avbruten inloggning slår inte på.
    for (const [konto, pa] of [['', false], ['jag.live', true]]) {
      inloggad = konto; bot = { ...bot, konto: '', pa: false }; await p.waitForSelector('#cbtIn'); await p.evaluate(() => document.querySelector('#cbtIn').click());
      await p.waitForSelector('.cbt-vantar'); await p.waitForSelector('.cbt-vantar', { state: 'detached' }); await p.waitForTimeout(1000); assert.equal(bot.pa, pa);
    }
    finns = false; await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => typeof showExtra === 'function' && window.VyraChattbot);
    await p.evaluate(() => showExtra('chatbot')); await p.waitForSelector('#saveCmd', { state: 'visible' }); await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => document.querySelector('#cbtRuta').getClientRects().length), 0);
  } finally { await b.close(); await new Promise(r => { server.closeAllConnections?.(); server.close(r); }); }
});
