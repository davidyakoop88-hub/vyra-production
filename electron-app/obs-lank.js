/*! VYRA — Copyright © 2026 VYRA. Alla rättigheter förbehållna / All rights reserved.
 * Proprietär kod, inte öppen källkod — se LICENSE. Proprietary code, not open source — see LICENSE. */
'use strict';
// OBS-LÄNKEN FRÅN KUNDENS EGEN DATOR (David 2026-12-27: "folk ska bara använda appen", så att en kund
// till inte kostar en öppen anslutning per OBS-källa hos oss).
//
// Samma hemliga nyckel som i internetlänken, men adressen är datorn själv:
//   https://vyralive.app/overlay.html?access=NYCKEL   →   http://127.0.0.1:4174/overlay.html?access=NYCKEL
// Spärras nyckeln i Studion slutar alltså båda att gälla.
//
// EGEN PORT, INTE 4173. Appens egen server skickar kundens inloggning med varje /api/-anrop. En OBS-källa ska
// bara nå det en OBS-länk får läsa: här skickas aldrig någon kaka, och allt annat under /api/ får 404.
//
//   layouten     hämtas från molnet och sparas på disk. Svarar molnet inte används den sparade.
//   strömmen     EN anslutning mot molnet per nyckel, som delas av alla källor. Den är öppen mot OBS även
//                när molnet är nere, så källan tappar aldrig sin koppling för att nätet hackar.
//   händelserna  från TikTok går inte här utan direkt från appen (/api/lokal/handelser i local-server.js).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = 4174;
const NYCKEL = /^[\w-]{32,200}$/;
// Svar som betyder att länken inte får användas. Allt annat (nät, 5xx, 429) är ett tillfälligt fel.
const NEJ = new Set([401, 402, 403, 404]);
const SPARAD_MAX_MS = 7 * 86400000;

// Startas OBS före VYRA finns ingen som svarar, och OBS laddar aldrig om en källa själv. Den här
// arbetaren ligger kvar i OBS från förra gången och laddar sidan så fort appen är uppe.
// Genomskinlig, så att en källa som väntar inte syns i sändningen.
const VANTA_SIDA = '<!doctype html><style>html{background:transparent}</style><script>setInterval(()=>fetch(location.href,{cache:"no-store"}).then(r=>{if(r.ok)location.reload()}).catch(()=>{}),2000)</script>';
const VANTA_SW = `self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.mode!=='navigate')return;
e.respondWith(fetch(e.request).catch(()=>new Response(${JSON.stringify(VANTA_SIDA).replace(/</g, '\\u003c')},{headers:{'content-type':'text/html; charset=utf-8'}})))});`;

function startaObsLank({ port = PORT, cloudOrigin, dataDir, hamtaStatisk, versionerad = () => false, appPort = 4173, log = () => {} }) {
  const mapp = path.join(dataDir, 'obs-lank');
  const fil = nyckel => path.join(mapp, crypto.createHash('sha256').update(nyckel).digest('hex') + '.json');
  const moln = (nyckel, rest) => `${cloudOrigin}/api/overlay-access/${encodeURIComponent(nyckel)}${rest}`;

  function json(res, obj, status = 200) {
    const body = Buffer.from(JSON.stringify(obj), 'utf8');
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length });
    res.end(body);
  }
  async function las(req, max) {
    const bitar = []; let storlek = 0;
    for await (const bit of req) { storlek += bit.length; if (storlek > max) throw Object.assign(new Error('För stor kropp'), { statusCode: 413 }); bitar.push(bit); }
    return Buffer.concat(bitar);
  }

  // ---- LAYOUTEN --------------------------------------------------------------------------------
  function sparad(nyckel) {
    try {
      const d = JSON.parse(fs.readFileSync(fil(nyckel), 'utf8'));
      return Date.now() - d.t < SPARAD_MAX_MS ? { ok: true, overlay: d.overlay } : null;
    } catch { return null; }
  }
  function spara(nyckel, overlay) {
    try {
      fs.mkdirSync(mapp, { recursive: true });
      fs.writeFileSync(fil(nyckel) + '.ny', JSON.stringify({ t: Date.now(), overlay }));
      fs.renameSync(fil(nyckel) + '.ny', fil(nyckel));
    } catch (error) { log('obs-länk: kunde inte spara layouten:', error.message); }
  }
  async function layout(nyckel, res) {
    try {
      const svar = await fetch(moln(nyckel, ''), { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (NEJ.has(svar.status)) { fs.rmSync(fil(nyckel), { force: true }); return json(res, await svar.json().catch(() => ({ ok: false })), svar.status); }
      if (!svar.ok) throw new Error('molnet svarade ' + svar.status);
      const data = await svar.json();
      if (!data || !data.overlay) throw new Error('svaret saknar layout');
      spara(nyckel, data.overlay);
      return json(res, data);
    } catch (error) {
      // Sändningen och gåvoräkningen följer inte med den sparade kopian: de gäller en annan stund.
      const kopia = sparad(nyckel);
      log('obs-länk: molnet nås inte,', kopia ? 'visar sparad layout' : 'ingen sparad layout', error.message);
      return kopia ? json(res, kopia) : json(res, { ok: false, error: 'Kunde inte nå VYRA-molnet' }, 502);
    }
  }

  // ---- STRÖMMEN --------------------------------------------------------------------------------
  const nav = new Map();   // nyckel -> { kallor, avbryt, timer, senaste, forsok, varUppe }
  const nekade = new Map();
  function stangNav(nyckel) {
    const n = nav.get(nyckel); if (!n) return;
    nav.delete(nyckel); clearTimeout(n.timer); n.avbryt?.abort();
    for (const res of n.kallor) { try { res.end(); } catch { /* redan stängd */ } }
  }
  async function lasMolnet(nyckel, n) {
    n.avbryt = new AbortController();
    let vakt; const levande = () => { clearTimeout(vakt); vakt = setTimeout(() => n.avbryt.abort(), 75000); };   // molnet slår var 30:e s
    try {
      levande();
      const svar = await fetch(moln(nyckel, '/events/stream'), {
        headers: { accept: 'text/event-stream', ...(n.senaste ? { 'last-event-id': n.senaste } : {}) }, signal: n.avbryt.signal });
      if (NEJ.has(svar.status)) { nekade.set(nyckel, { status: svar.status, t: Date.now() }); return stangNav(nyckel); }
      if (!svar.ok || !svar.body) throw new Error('molnet svarade ' + svar.status);
      n.forsok = 0;
      // Efter ett avbrott kan en sparad ändring ha missats. Källorna frågar efter den när de ansluter på nytt,
      // så de får göra det — efter en stund, så att det molnet spelar upp hinner fram först.
      if (n.varUppe) setTimeout(() => { if (nav.get(nyckel) === n) for (const res of [...n.kallor]) res.end(); }, 1000).unref();
      n.varUppe = true;
      const avkoda = new TextDecoder(); let buffert = '';
      for await (const bit of svar.body) {
        levande();
        buffert += avkoda.decode(bit, { stream: true }).replace(/\r\n/g, '\n');
        const slut = buffert.lastIndexOf('\n\n'); if (slut < 0) { if (buffert.length > 1048576) buffert = ''; continue; }
        const block = buffert.slice(0, slut + 2); buffert = buffert.slice(slut + 2);
        for (const m of block.matchAll(/^id: ?(.+)$/gm)) n.senaste = m[1].trim();
        for (const res of [...n.kallor]) {
          // En fryst källa får inte köa i appens minne. Den ansluter igen själv.
          if (res.writableLength > 4194304) res.destroy(); else res.write(block);
        }
      }
    } catch { /* nätfel: nytt försök nedan */ } finally { clearTimeout(vakt); }
    if (nav.get(nyckel) !== n) return;
    n.timer = setTimeout(() => lasMolnet(nyckel, n), Math.min(15000, 1000 * 2 ** n.forsok++));
    n.timer.unref?.();
  }
  function strom(nyckel, req, res) {
    const nej = nekade.get(nyckel);
    if (nej && Date.now() - nej.t < 30000) return json(res, { ok: false }, nej.status);
    nekade.delete(nyckel);
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' });
    res.write('retry: 1000\n\n');
    let n = nav.get(nyckel);
    if (!n) { n = { kallor: new Set(), avbryt: null, timer: null, senaste: '', forsok: 0, varUppe: false }; nav.set(nyckel, n); lasMolnet(nyckel, n); }
    n.kallor.add(res);
    // Molnströmmen ligger kvar en stund efter sista källan, så en omladdning i OBS inte öppnar en ny.
    res.on('close', () => { n.kallor.delete(res); if (!n.kallor.size) setTimeout(() => { if (!n.kallor.size && nav.get(nyckel) === n) stangNav(nyckel); }, 10000).unref(); });
  }

  async function vidare(nyckel, rest, req, res) {
    const post = req.method === 'POST';
    const kropp = post ? await las(req, 65536) : undefined;
    try {
      const svar = await fetch(moln(nyckel, rest), { method: req.method, signal: AbortSignal.timeout(15000),
        headers: { accept: 'application/json', ...(post ? { 'content-type': 'application/json' } : {}) }, body: kropp });
      const body = Buffer.from(await svar.arrayBuffer());
      res.writeHead(svar.status, { 'Content-Type': svar.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store', 'Content-Length': body.length });
      res.end(body);
    } catch { json(res, { ok: false, error: 'Kunde inte nå VYRA-molnet' }, 502); }
  }

  const server = http.createServer(async (req, res) => {
    try {
      // En webbplats kan peka sitt eget namn mot 127.0.0.1. Då står det namnet här, och svaret är nej.
      const vard = String(req.headers.host || '');
      const ursprung = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
      if (!ursprung.includes('http://' + vard) || (req.headers.origin && !ursprung.includes(req.headers.origin))) return json(res, { ok: false }, 403);
      const url = new URL(req.url, ursprung[0]), p = url.pathname;
      res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Content-Security-Policy', `frame-ancestors 'self' http://127.0.0.1:${appPort} http://localhost:${appPort}`);
      const m = p.match(/^\/api\/overlay-access\/([^/]+)(\/.*)?$/);
      if (m) {
        const nyckel = decodeURIComponent(m[1]), rest = m[2] || '';
        if (!NYCKEL.test(nyckel)) return json(res, { ok: false, error: 'Overlay-länken är ogiltig' }, 401);
        if (req.method !== 'GET' && !(req.method === 'POST' && rest === '/matning')) return json(res, { ok: false }, 405);
        if (!rest) return await layout(nyckel, res);
        if (rest === '/events/stream') return strom(nyckel, req, res);
        return await vidare(nyckel, rest + url.search, req, res);
      }
      if (p.startsWith('/api/')) return json(res, { ok: false, error: 'Hittades inte' }, p.startsWith('/api/auth/') ? 401 : 404);
      if (req.method !== 'GET') return json(res, { ok: false }, 405);
      if (p === '/obs-vanta.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(VANTA_SW); }
      // Sidan ställer sin klocka efter Date-huvudet här. Det ska vara molnets tid, aldrig datorns: går den fel
      // blir timern och matchtiden fel i sändningen.
      if (p === '/health/live') {
        const svar = await fetch(cloudOrigin + p, { method: 'GET', signal: AbortSignal.timeout(5000) }).catch(() => null);
        res.sendDate = false;
        if (svar && svar.headers.get('date')) res.setHeader('Date', svar.headers.get('date'));
        await svar?.arrayBuffer().catch(() => {});
        return json(res, { ok: !!svar }, svar ? 200 : 502);
      }
      let sida;
      try { sida = await hamtaStatisk(p, url.search); } catch (error) {
        // En sida som inte kan hämtas just nu får vänta i OBS. 404 och 410 betyder att den är borttagen.
        if (!/\.html$/i.test(p) || error.status === 404 || error.status === 410) throw error;
        res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(VANTA_SIDA);
      }
      const { type, body } = sida;
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length,
        'Cache-Control': versionerad(p, url.search) ? 'public, max-age=31536000, immutable' : 'no-store' });
      res.end(body);
    } catch (error) {
      if (!res.headersSent) json(res, { ok: false, error: 'Hittades inte' }, error.statusCode || 404); else res.end();
    }
  });
  const urClose = server.close.bind(server);
  server.close = cb => { for (const nyckel of [...nav.keys()]) stangNav(nyckel); return urClose(cb); };
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', () => resolve(server)); });
}

module.exports = { startaObsLank, OBS_PORT: PORT };
