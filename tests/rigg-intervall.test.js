'use strict';
// Riggens filserver maste svara pa Range som produktionens Caddy gor (206 + Content-Range).
//
// Uppmatt 2026-12-03 (cef44b4a, CI-delarna 2 och 5): Studions Hem-vy baddar in demotelefonen
// (studio.html?overlay=1&demo=1), och dess battle-widget laddar pink-princess/x2.webm fem ganger.
// Riggen svarade 200 med hela filen och ingen Accept-Ranges. Da haller Chrome varje videohamtning
// oppen medan mediebufferten ar full, och fem videor plus overlayns SSE-strom ar exakt de sex
// HTTP/1.1-anslutningar Chrome tillater per vard. Allt darefter koades i webblasaren och nadde
// aldrig servern: PUT /overlays (mock-backend, prov 7) och POST /api/auth/logout (C-004). Molnsynken
// valde inte bort skrivningen — skicka() lag och vantade pa en anslutning, darav 'busy' fran push().
//
// Produktionen gar via HTTP/2 och en filserver med Range-stod, sa felet fanns bara i riggen.
// Det har provet ser till att riggen inte tappar Range-stodet igen.
const test = require('node:test'), assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { servera } = require('./rigg/servera.js');

const VIDEO = 'assets/videos/battle/pink-princess/x2.webm';
const STORLEK = fs.statSync(path.join(__dirname, '..', VIDEO)).size;

function hamta(bas, sokvag, headers = {}) {
  return new Promise((klar, fel) => {
    http.get(bas + '/' + sokvag, { headers }, res => {
      let n = 0;
      res.on('data', c => { n += c.length });
      res.on('end', () => klar({ status: res.statusCode, headers: res.headers, byte: n }));
    }).on('error', fel);
  });
}

test('riggen svarar 206 med Content-Range pa en Range-begaran', async () => {
  const rigg = await servera();
  try {
    const r = await hamta(rigg.bas, VIDEO, { range: 'bytes=0-1023' });
    assert.equal(r.status, 206, 'utan 206 laddar Chrome hela videon pa en anslutning den inte slapper');
    assert.equal(r.headers['content-range'], `bytes 0-1023/${STORLEK}`);
    assert.equal(r.byte, 1024);
  } finally { await rigg.stang() }
});

test('riggen svarar pa oppna och avslutande intervall, och 416 utanfor filen', async () => {
  const rigg = await servera();
  try {
    const oppen = await hamta(rigg.bas, VIDEO, { range: `bytes=${STORLEK - 10}-` });
    assert.equal(oppen.status, 206);
    assert.equal(oppen.byte, 10);
    const sista = await hamta(rigg.bas, VIDEO, { range: 'bytes=-20' });
    assert.equal(sista.status, 206);
    assert.equal(sista.headers['content-range'], `bytes ${STORLEK - 20}-${STORLEK - 1}/${STORLEK}`);
    const utanfor = await hamta(rigg.bas, VIDEO, { range: `bytes=${STORLEK}-` });
    assert.equal(utanfor.status, 416);
  } finally { await rigg.stang() }
});

test('utan Range ar svaret oforandrat: 200, hela filen, och Accept-Ranges talar om stodet', async () => {
  const rigg = await servera();
  try {
    const r = await hamta(rigg.bas, VIDEO);
    assert.equal(r.status, 200);
    assert.equal(r.byte, STORLEK);
    assert.equal(r.headers['accept-ranges'], 'bytes');
  } finally { await rigg.stang() }
});
