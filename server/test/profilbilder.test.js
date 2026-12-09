'use strict';
// EGNA KOPIOR AV GIVARNAS PROFILBILDER (David 2026-12-09: "vart e profilbilderna?"). TikToks
// bildlänkar slutar gälla efter några dagar, så "Dina toppgivare sedan start" visade en tom ruta för
// varje givare som inte varit med på ett tag. Proven låser: bilden sparas medan länken gäller, bara
// från TikToks bildvärdar och bara om det är en bild, högst en gång per givare och period, och
// listorna pekar på kopian när den finns.
const test = require('node:test'), assert = require('node:assert/strict');
const { createProfilbilder, tillatenAdress, profilbildAdress, MAX_BYTE } = require('../profilbilder');
const { createStatsReader } = require('../stats-read');

const JPEG = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(200, 7)]);
const URL_OK = 'https://p16-sign-va.tiktokcdn.com/tos-maliva-avt-0068/abc~c5_100x100.jpeg?x-expires=1&x-signature=y';

function falskPool() {
  const rader = new Map(), anrop = [];
  return {
    rader, anrop,
    query: async (sql, params) => {
      anrop.push(sql);
      if (/^\s*SELECT hamtad FROM profilbilder/.test(sql)) { const r = rader.get(params[0]); return { rows: r ? [{ hamtad: r.hamtad }] : [] }; }
      if (/SELECT bild, mime, hamtad FROM profilbilder/.test(sql)) { const r = rader.get(params[0]); return { rows: r ? [r] : [] }; }
      if (/INSERT INTO profilbilder/.test(sql)) { rader.set(params[0], { bild: params[1], mime: params[2], hamtad: new Date() }); return { rows: [] }; }
      return { rows: [] };
    }
  };
}
function svar(bild, status = 200) {
  return { ok: status === 200, status, headers: { get: () => String(bild.length) }, body: (async function* () { yield bild; })() };
}

test('bara https från TikToks bildvärdar släpps igenom', () => {
  assert.equal(tillatenAdress(URL_OK), true);
  assert.equal(tillatenAdress('https://p77.ibyteimg.com/a.webp'), true);
  for (const fel of ['http://p16.tiktokcdn.com/a.jpg', 'https://tiktokcdn.com.ond.se/a.jpg', 'https://ond.se/tiktokcdn.com/a.jpg',
    'https://169.254.169.254/latest', 'https://localhost/a.jpg', 'https://u:p@p16.tiktokcdn.com/a.jpg', 'https://p16.tiktokcdn.com:8443/a.jpg',
    'javascript:alert(1)', '', null]) {
    assert.equal(tillatenAdress(fel), false, String(fel));
  }
});

test('bilden sparas medan länken gäller, och servern serverar kopian', async () => {
  const pool = falskPool(), hamtade = [];
  const pb = createProfilbilder(pool, { fetch: async (url, o) => { hamtade.push({ url, o }); return svar(JPEG); } });
  assert.equal(await pb.fanga('7012345', URL_OK), true);
  assert.equal(hamtade[0].o.redirect, 'error', 'en omdirigering får aldrig följas');
  const rad = await pb.lasa('7012345');
  assert.equal(rad.mime, 'image/jpeg');
  assert.deepEqual(rad.bild, JPEG);
});

test('samma givare hämtas inte igen vid varje gåva', async () => {
  const pool = falskPool(); let antal = 0;
  const pb = createProfilbilder(pool, { fetch: async () => { antal++; return svar(JPEG); } });
  await pb.fanga('a', URL_OK); await pb.fanga('a', URL_OK); await pb.fanga('a', URL_OK);
  assert.equal(antal, 1);
});

test('det som inte är en bild, eller är för stort, sparas inte', async () => {
  const html = Buffer.from('<!doctype html><script>alert(1)</script>'.padEnd(64, ' '));
  for (const [namn, kropp] of [['html', html], ['för stor', Buffer.concat([JPEG, Buffer.alloc(MAX_BYTE)])]]) {
    const pool = falskPool();
    const pb = createProfilbilder(pool, { fetch: async () => svar(kropp) });
    assert.equal(await pb.fanga('x', URL_OK), false, namn);
    assert.equal(pool.rader.size, 0, namn + ' sparades');
  }
});

test('en död länk eller en främmande värd hämtas aldrig och fäller ingenting', async () => {
  const pool = falskPool(); let antal = 0;
  const pb = createProfilbilder(pool, { fetch: async () => { antal++; return svar(Buffer.alloc(0), 403); } });
  assert.equal(await pb.fanga('d', URL_OK), false);
  assert.equal(await pb.fanga('e', 'https://ond.se/bild.jpg'), false);
  assert.equal(antal, 1, 'den främmande värden kontaktades');
});

test('topplistan pekar på kopian när den finns, annars på TikToks länk', async () => {
  const pool = { query: async sql => {
    if (/FROM tiktok_connections/.test(sql)) return { rowCount: 1, rows: [{ tiktok_username: 'konto' }] };
    if (/FROM gifter_totals/.test(sql)) return { rows: [
      { viewer_id: '70 1/2', display_name: 'Piiikaboom', avatar_url: URL_OK, diamonds: '9', gifts: '1', har_profilbild: true },
      { viewer_id: 'b', display_name: 'Batbouti', avatar_url: URL_OK, diamonds: '8', gifts: '1', har_profilbild: false },
    ] };
    return { rows: [] };
  } };
  const ut = await createStatsReader(pool).sammanfattning('ws', 'all');
  assert.equal(ut.toppGivare[0].avatar, '/api/profilbild/70%201%2F2');
  assert.equal(ut.toppGivare[0].avatar, profilbildAdress('70 1/2'));
  assert.equal(ut.toppGivare[1].avatar, URL_OK);
});
