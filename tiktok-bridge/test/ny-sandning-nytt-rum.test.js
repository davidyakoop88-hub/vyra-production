'use strict';
// RUMSVAKTEN, på den verkliga entrypointen (`node bridge.js <konto>`).
//
// Uppmätt 2026-12-17: bryggan satt kvar i gårdagens rum medan sändaren var live i ett nytt. Inget
// i TikToks ström berättade det, så overlayn fick inga likes, gåvor eller chattrader på två timmar.
const test = require('node:test'), assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');
const { arNyareRum } = require('../bridge');

const RUM = '7719955105063111446', NYTT = '7720340266151250710';

async function kor(lage) {
  const anrop = [];
  const server = http.createServer((req, res) => {
    let b = ''; req.on('data', d => { b += d; });
    req.on('end', () => { anrop.push({ url: req.url, body: JSON.parse(b || '{}') }); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true,"accepted":true}'); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const env = { ...process.env, FEJK_LAGE: lage,
    VYRA_CLOUD_URL: `http://127.0.0.1:${server.address().port}`, VYRA_WORKSPACE_ID: 'ws-rumsvakt',
    VYRA_INGEST_TOKEN: 'rumsvakt-' + 'x'.repeat(33), VYRA_SANDNINGSIDENTITET: '1',
    VYRA_RUMSVAKT_TYST_MS: '300', VYRA_RUMSVAKT_INTERVALL_MS: '100' };
  delete env.VYRA_SERVER_URL;
  const barn = fork(path.join(__dirname, '..', 'bridge.js'), ['provkonto060'], {
    env, execArgv: ['-r', path.join(__dirname, 'hjalp', 'fejk-rum-preload.js')], silent: true });
  let ut = '', fel = '';
  barn.stdout.on('data', d => { ut += d; }); barn.stderr.on('data', d => { fel += d; });
  const kod = await new Promise(r => barn.on('exit', r));
  await new Promise(r => server.close(r));
  assert.equal(kod, 0, fel.slice(0, 500));
  return { ut, anrop, anslutningar: (ut.match(/\[fejk\] anslutning/g) || []).length, fragor: (ut.match(/\[fejk\] fraga/g) || []).length };
}

test('en ny sändning i ett nytt rum hittas fast den gamla anslutningen inget säger', { timeout: 30000 }, async () => {
  const r = await kor('nytt');
  assert.equal(r.anslutningar, 2, r.ut);
  const besked = r.anrop.filter(a => a.url.startsWith('/api/live-sessions')).map(a => [a.url.endsWith('/end') ? 'slut' : 'start', a.body.roomId]);
  // Exakt så här och inte mer: den gamla anslutningens sena STREAM_END får inte avsluta den nya.
  assert.deepEqual(besked, [['start', RUM], ['start', NYTT]]);
  assert.ok(r.anrop.some(a => a.url.startsWith('/api/events/') && a.body.type === 'follow'), 'händelsen i det nya rummet nådde aldrig molnet');
});

for (const lage of ['samma', 'gammalt', 'fel']) {
  test(`en tyst sändning rörs inte när TikTok svarar: ${lage}`, { timeout: 30000 }, async () => {
    const r = await kor(lage);
    assert.ok(r.fragor > 0, 'vakten frågade aldrig');
    assert.equal(r.anslutningar, 1, r.ut);
  });
}

test('en sändning med aktiv publik frågar aldrig TikTok', { timeout: 30000 }, async () => {
  const r = await kor('pratar');
  assert.equal(r.fragor, 0);
  assert.equal(r.anslutningar, 1);
});

test('arNyareRum jämför hela id:t, inte ett avrundat tal', () => {
  assert.equal(arNyareRum('7719955105063111447', RUM), true);
  assert.equal(arNyareRum(RUM, RUM), false);
  assert.equal(arNyareRum('7719955105063111445', RUM), false);
  for (const skrap of ['', null, undefined, 'abc', {}]) assert.equal(arNyareRum(skrap, RUM), false);
  assert.equal(arNyareRum(NYTT, ''), false);
});
