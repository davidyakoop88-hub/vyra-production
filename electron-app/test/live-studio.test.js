'use strict';
// KNAPPEN "TILL LIVE STUDIO" (David 2026-12-28): appen startar LIVE Studio via genvägen, och säger ärligt nej när det inte går.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { hittaLiveStudio, skapaLiveStudio } = require('../live-studio');
const { startLocalServer } = require('../local-server');

const ENV = { ProgramData: path.join('C:', 'PD'), APPDATA: path.join('C:', 'AD'), ProgramFiles: path.join('C:', 'PF'), LOCALAPPDATA: path.join('C:', 'LAD') };

test('genvägen i Start-menyn går före programfilen, och utan LIVE Studio blir svaret tomt', () => {
  const alla = []; assert.equal(hittaLiveStudio(ENV, f => { alla.push(f); return false; }), '');
  assert.equal(alla.length, 4);
  assert.equal(hittaLiveStudio(ENV, () => true), alla[0]);
  assert.match(alla[0], /TikTok LIVE Studio\.lnk$/);
  assert.equal(hittaLiveStudio(ENV, f => /\.exe$/.test(f)), path.join('C:', 'PF', 'TikTok LIVE Studio', 'TikTok LIVE Studio Launcher.exe'));
  assert.equal(hittaLiveStudio({}, () => true), '', 'saknade mappar gissas inte');
});

test('svarar ja när programmet startar, nej vid fel, och väntar inte på Windows fråga', async () => {
  const oppnade = [], kor = (oppna, hitta = () => 'x.lnk') => skapaLiveStudio({ oppna, hitta, vanta: 30 })();
  assert.equal(await kor(async f => { oppnade.push(f); return ''; }), true);
  assert.deepEqual(oppnade, ['x.lnk']);
  assert.equal(await kor(async () => 'hittades inte'), false);
  assert.equal(await kor(async () => { throw new Error('nej'); }), false);
  assert.equal(await kor(() => new Promise(() => {})), true);
  assert.equal(await kor(async () => assert.fail('inget att öppna'), () => ''), false);
});

test('vägen i appen: bara POST från Studion öppnar programmet', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vyra-live-studio-')); let antal = 0;
  const server = await startLocalServer(path.resolve(__dirname, '../..'), 0, { dataDir, oppnaLiveStudio: async () => { antal++; return true; } });
  const { port } = server.address(), bas = `http://127.0.0.1:${port}/api/lokal/live-studio`;
  try {
    assert.equal((await fetch(bas)).status, 405);
    assert.equal((await fetch(bas, { method: 'POST', headers: { origin: 'https://annan.test' } })).status, 403);
    assert.equal(antal, 0);
    assert.deepEqual(await (await fetch(bas, { method: 'POST' })).json(), { ok: true });
    assert.equal(antal, 1);
  } finally { server.closeAllConnections?.(); await new Promise(r => server.close(r)); fs.rmSync(dataDir, { recursive: true, force: true }); }
});
