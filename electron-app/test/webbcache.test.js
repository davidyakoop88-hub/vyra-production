'use strict';
// APPEN UTAN WEBBKOPIA (webbcache.js): det kunden använt ska finnas kvar när nätet försvinner, även
// efter en omstart, och en stor fil på en långsam lina ska bli klar.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const { startLocalServer } = require('../local-server');
const { skapaWebbcache } = require('../webbcache');

const MOLN = 'https://vyra-cloud.invalid';
const PORT = 4291;
const temp = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vyra-webbcache-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const vanta = ms => new Promise(r => setTimeout(r, ms));

function moln(t) {
  const riktig = global.fetch, anrop = [], lage = { svara: null };
  t.after(() => { global.fetch = riktig; });
  global.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.origin !== MOLN) return riktig(url, init);
    anrop.push({ p: u.pathname + u.search, etag: (init.headers || {})['if-none-match'] });
    return lage.svara(u, init);
  };
  return { anrop, lage };
}
// Filen skrivs till disk efter att svaret gått. Vänta tills mappen stått still i 300 ms: en fast väntan på
// 150 ms räckte inte alltid på byggservern, och då såg det ut som att samma version hämtades två gånger.
async function skrivet(katalog) {
  const bild = () => { try { return fs.readdirSync(katalog).map(n => { const s = fs.statSync(path.join(katalog, n)); return n + s.size + ':' + s.mtimeMs; }).join(); } catch { return ''; } };
  let forra = bild(), stilla = 0;
  for (let i = 0; i < 100 && stilla < 6; i++) { await vanta(50); const nu = bild(); stilla = nu === forra && !nu.includes('.tmp') ? stilla + 1 : 0; forra = nu; }
}
async function korning(dir, kor, cacheKontrollMs) {   // en start av appen: ny server, tomt minne, samma disk
  const server = await startLocalServer(path.join(dir, 'tom'), PORT, { cloudOrigin: MOLN, dataDir: dir, cacheDir: path.join(dir, 'webbcache'), cacheKontrollMs });
  // node:http, inte fetch: varje korning ska få en egen anslutning.
  const hamta = p => new Promise((ok, fel) => http.get({ port: PORT, host: '127.0.0.1', path: p, agent: false }, r => {
    const b = []; r.on('data', x => b.push(x)); r.on('end', () => ok({ status: r.statusCode, text: Buffer.concat(b).toString() })); }).on('error', fel));
  try { return await kor(hamta); } finally { await skrivet(path.join(dir, 'webbcache')); await new Promise(r => server.close(r)); }
}
const svar = (text, etag) => new Response(text, { status: 200, headers: { 'content-type': 'text/plain', etag } });

test('nätet nere efter omstart: allt som använts serveras från disken', async t => {
  const dir = temp(t), { lage } = moln(t);
  lage.svara = u => svar('v1 ' + u.pathname, '"a"');
  const vagar = ['/studio.html?desktop=1&profile=hemlig', '/media.js?v=1', '/assets/videos/x.webm', '/assets/a.png'];
  await korning(dir, async h => { for (const p of vagar) assert.equal((await h(p)).status, 200); });
  lage.svara = () => { throw new Error('offline'); };
  await korning(dir, async h => {
    for (const p of vagar) assert.equal((await h(p)).text, 'v1 ' + p.split('?')[0], p);
    assert.equal((await h('/studio.html?profile=annan')).text, 'v1 /studio.html');
    assert.equal((await h('/assets/aldrig-anvand.png')).status, 404);
  });
  const allt = fs.readdirSync(path.join(dir, 'webbcache')).filter(n => n.endsWith('.json')).map(n => fs.readFileSync(path.join(dir, 'webbcache', n), 'utf8')).join('');
  assert.doesNotMatch(allt, /profile|hemlig/, 'kontot i adressen får inte sparas på disk');
});

test('en versionerad fil hämtas en gång, en ny version hämtas direkt', async t => {
  const dir = temp(t), { anrop, lage } = moln(t);
  lage.svara = u => svar('innehåll ' + u.search, '"x"');
  await korning(dir, h => h('/media.js?v=1'));
  await korning(dir, async h => assert.equal((await h('/media.js?v=1')).text, 'innehåll ?v=1'));
  assert.equal(anrop.length, 1, 'samma version ska inte hämtas igen');
  await korning(dir, async h => assert.equal((await h('/media.js?v=2')).text, 'innehåll ?v=2'));
  assert.equal(anrop.length, 2);
});

test('en oförändrad fil utan version kostar bara en fråga, en ändrad ersätts', async t => {
  const dir = temp(t), { anrop, lage } = moln(t);
  lage.svara = () => svar('gammal', '"1"');
  await korning(dir, h => h('/assets/v.webm'));
  lage.svara = (u, init) => init.headers['if-none-match'] === '"1"' ? new Response(null, { status: 304 }) : svar('fel', '"1"');
  await korning(dir, async h => assert.equal((await h('/assets/v.webm')).text, 'gammal'));
  assert.equal(anrop[1].etag, '"1"');
  lage.svara = () => svar('ny', '"2"');
  await korning(dir, async h => assert.equal((await h('/assets/v.webm')).text, 'ny'));
});

test('borttagen i molnet serveras inte från disken, men ett serverfel gör det', async t => {
  const dir = temp(t), { lage } = moln(t);
  lage.svara = () => svar('kvar', '"1"');
  await korning(dir, h => h('/assets/b.webm'));
  lage.svara = () => new Response('', { status: 503 });
  await korning(dir, async h => assert.equal((await h('/assets/b.webm')).text, 'kvar'));
  lage.svara = () => new Response('', { status: 404 });
  await korning(dir, async h => assert.equal((await h('/assets/b.webm')).status, 404));
});

test('en stor fil som tar längre än fem sekunder blir klar', { timeout: 20000 }, async t => {
  const dir = temp(t), { lage } = moln(t);
  lage.svara = (u, init) => new Response(new ReadableStream({ async start(c) {
    for (let i = 0; i < 7; i++) { await vanta(1000); if (init.signal.aborted) return c.error(new Error('avbruten')); c.enqueue(new TextEncoder().encode('x')); }
    c.close(); } }), { status: 200, headers: { etag: '"s"' } });
  await korning(dir, async h => assert.equal((await h('/assets/videos/stor.webm')).text, 'xxxxxxx'));
});

test('en skadad fil på disken serveras aldrig, och mappen hålls under taket', async t => {
  const dir = temp(t), c = skapaWebbcache(dir, { tak: 25 });
  for (const n of ['a', 'b', 'c']) { await c.spara('/' + n, '', { type: 't', etag: '', body: Buffer.from(n.repeat(10)) }); await vanta(30); }
  assert.ok(await c.las('/a')); await vanta(60);            // a är nu senast använd, b äldst
  await c.stada();
  assert.equal(await c.las('/b'), null); assert.ok(await c.las('/a')); assert.ok(await c.las('/c'));
  for (const n of fs.readdirSync(dir).filter(n => n.endsWith('.bin'))) fs.appendFileSync(path.join(dir, n), '!');
  assert.equal(await c.las('/a'), null);
});

// UTLÄGGNINGEN ÄR INTE ÖGONBLICKLIG: en ny ?v= kan besvaras av den gamla servern. I minnet försvann felet
// vid nästa start; på disk hade den gamla koden legat kvar under det nya numret tills nästa version.
test('fel innehåll som sparats under en ny version rättar sig själv, och frågas bara om en gång', async t => {
  const dir = temp(t), { anrop, lage } = moln(t);
  lage.svara = () => svar('gammal kod', '"1"');
  await korning(dir, h => h('/media.js?v=2'), 0);
  lage.svara = (u, init) => (init.headers || {})['if-none-match'] === '"2"' ? new Response(null, { status: 304 }) : svar('ny kod', '"2"');
  await korning(dir, async h => assert.equal((await h('/media.js?v=2')).text, 'gammal kod', 'sidan får aldrig vänta på kontrollen'), 0);
  for (let i = 0; i < 3; i++) await korning(dir, async h => assert.equal((await h('/media.js?v=2')).text, 'ny kod'), 0);
  assert.equal(anrop.length, 3, 'hämtning, rättning och en sista bekräftelse');
});
test('kontrollen stör inte den som är utan nät', async t => {
  const dir = temp(t), { lage } = moln(t);
  lage.svara = () => svar('kod', '"1"');
  await korning(dir, h => h('/media.js?v=1'), 0);
  lage.svara = () => { throw new Error('offline'); };
  for (let i = 0; i < 2; i++) await korning(dir, async h => assert.equal((await h('/media.js?v=1')).text, 'kod'), 0);
});
test('en webbsida i stället för filen sparas aldrig och ersätter aldrig den sparade', async t => {
  const dir = temp(t), { lage } = moln(t);
  const sida = () => new Response('<html>logga in på nätet</html>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
  lage.svara = sida;
  await korning(dir, async h => assert.notEqual((await h('/media.js?v=1')).status, 200));
  lage.svara = () => svar('kod', '"1"');
  await korning(dir, async h => assert.equal((await h('/media.js?v=1')).text, 'kod'));
  lage.svara = sida;
  await korning(dir, async h => assert.equal((await h('/media.js?v=2')).text, 'kod'));
});
test('en hämtning som bryts mitt i sparas inte och ger den hela filen från disken', async t => {
  const dir = temp(t), { lage } = moln(t);
  lage.svara = () => svar('hela filen', '"1"');
  await korning(dir, h => h('/assets/v.webm'));
  lage.svara = () => new Response(new ReadableStream({ async start(c) { c.enqueue(new TextEncoder().encode('hal')); await vanta(50); c.error(new Error('bröts')); } }), { status: 200 });
  for (let i = 0; i < 2; i++) await korning(dir, async h => assert.equal((await h('/assets/v.webm')).text, 'hela filen'));
});

// EN NY KUND PÅ ETT DÅLIGT NÄT har ingenting sparat, och det finns ingen kopia i appen: ett brutet anrop
// måste göras om. Uppmätt 2026-12-23 med vart tredje anrop brutet: studion startade inte alls.
test('en fil som aldrig sparats hämtas om när nätet bryts, men en borttagen fil frågas bara om en gång', async t => {
  const dir = temp(t), { anrop, lage } = moln(t);
  let kvar = 4;
  lage.svara = () => { if (kvar-- > 0) throw new Error('bruten'); return svar('kod', '"1"'); };
  await korning(dir, async h => assert.equal((await h('/media.js?v=1')).text, 'kod'));
  assert.equal(anrop.length, 5);
  lage.svara = () => new Response('', { status: 404 });
  await korning(dir, async h => assert.equal((await h('/assets/finns-inte.png')).status, 404));
  assert.equal(anrop.length, 6);
});
test('en ny version hämtas om innan den gamla används', async t => {
  const dir = temp(t), { lage } = moln(t);
  lage.svara = () => svar('ett', '"1"');
  await korning(dir, h => h('/media.js?v=1'));
  let kvar = 2; lage.svara = () => { if (kvar-- > 0) throw new Error('bruten'); return svar('två', '"2"'); };
  await korning(dir, async h => assert.equal((await h('/media.js?v=2')).text, 'två'));
});
