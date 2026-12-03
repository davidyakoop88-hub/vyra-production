'use strict';
// Delad filserver for browser-proven, med OPT-IN mock-backend (Etapp 6B).
//
// De 23 befintliga provfilerna bar var sin egen kopia av den har servern och forutsatter att
// /api/* svarar 404. Den har modulen andrar ingenting for dem: utan { backend: true } beter den
// sig exakt likadant. Nya prov kan anvanda den delade versionen; gamla behover inte roras.
//
//   servera()                                   filserver, /api/* -> 404 (som i dag)
//   servera({ backend: true })                  mock-backenden monterad
//   servera({ backend: true, fel: {...} })      felsimulering, se tests/fixtures/api-fel.js
//   servera({ backend: true, logg: [] })        varje /api-anrop loggas i arrayen
//   servera({ brommade: {'x.js': 1200} })       fordrojer enskilda filer, i millisekunder
//
// BROMSEN finns for att kunna prova KAPPLOPNINGAR mellan skript. Studion laddar ett trettiotal
// filer, och flera av dem lyssnar pa handelser som en tidigare fil kan hinna avfyra. Sadana fel
// syns bara nar laddningen ar langsam — de var osynliga lokalt och slog till slumpvis i CI.

// RANGE som i produktionen (2026-12-03). Utan 206 holl Chrome varje videohamtning oppen, och Hem-vyns
// demotelefon (fem x2.webm) plus en SSE-strom fyllde de sex HTTP/1.1-anslutningarna per vard: PUT
// /overlays och POST /api/auth/logout koades i webblasaren och nadde aldrig riggen. Se
// tests/rigg-intervall.test.js.

const http = require('http'), fs = require('fs'), path = require('path');
const { skapaMock } = require('./mock-backend.js');

const ROT = path.join(__dirname, '..', '..');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

function servera(opts = {}) {
  const mock = opts.backend ? skapaMock({ fel: opts.fel, logg: opts.logg }) : null;
  const brommade = opts.brommade || {};

  const server = http.createServer(async (req, res) => {
    const sokvag = decodeURIComponent(req.url.split('?')[0]);

    if (sokvag.startsWith('/api/')) {
      if (mock && mock(req, res)) return;
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end('{"error":"ingen backend i riggen"}');
      return;
    }

    const fil = path.join(ROT, sokvag.replace(/^\/+/, ''));
    if (!fil.startsWith(ROT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) {
      res.writeHead(404); res.end('nej'); return;
    }
    const broms = brommade[path.basename(sokvag)];
    if (broms > 0) await new Promise(r => setTimeout(r, broms));
    const typ = MIME[path.extname(fil)] || 'application/octet-stream', storlek = fs.statSync(fil).size;
    const intervall = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (intervall && (intervall[1] || intervall[2])) {
      let start = intervall[1] ? Number(intervall[1]) : Math.max(0, storlek - Number(intervall[2]));
      let slut = intervall[1] && intervall[2] ? Math.min(Number(intervall[2]), storlek - 1) : storlek - 1;
      if (start >= storlek || start > slut) {
        res.writeHead(416, { 'content-range': `bytes */${storlek}` }); res.end(); return;
      }
      res.writeHead(206, { 'content-type': typ, 'accept-ranges': 'bytes',
        'content-range': `bytes ${start}-${slut}/${storlek}`, 'content-length': slut - start + 1 });
      fs.createReadStream(fil, { start, end: slut }).pipe(res);
      return;
    }
    res.writeHead(200, { 'content-type': typ, 'accept-ranges': 'bytes', 'content-length': storlek });
    fs.createReadStream(fil).pipe(res);
  });

  return new Promise(klar => server.listen(0, '127.0.0.1', () => klar({
    server,
    bas: `http://127.0.0.1:${server.address().port}`,
    stang: () => new Promise(r => server.close(r)),
  })));
}

module.exports = { servera };
