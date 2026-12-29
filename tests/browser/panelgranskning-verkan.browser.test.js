'use strict';
// PANELGRANSKNINGEN 2026-12-02: KONTROLLER SOM ÄNDRADE FÄLTET MEN INTE WIDGETEN.
//
// Granskningen gick igenom varje kontroll i Egenskaper för varje katalognyckel: värdet ändrades,
// och widgetens state och ritade DOM jämfördes före och efter. De här kontrollerna ändrade state men
// widgeten stod still ("STATE-ONLY"). Varje prov nedan sätter fältet som kontrollen skriver, ritar om
// och kräver att det syns i widgetens DOM — utan lagningen faller det.
//
//   * Top Gift · Design 1: Visa gåva, Visa profilbild, Visa namn och Textstil. premium-final.js ritar
//     Design 1 och läste aldrig de fälten; topgift-designer.js lägger nu samma utan-klasser som i
//     Design 2 och 3, och topgift-designer.css döljer delen (vändkortet står stilla på den andra sidan).
//   * Guld · Silver · Brons (metall): Spegla riktningen. ranking-sixpack.css vände bara voltage,
//     basic-v2 och prism-vertical.
//   * Top Like · Neonramar: Ärv färgschema. toplike-ljusring.js läste aldrig arvet.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
    const fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end('nej'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

let server, browser, bas, sida;
const skip = hoppaOver();
test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den');
  server = await servera();
  bas = `http://127.0.0.1:${server.address().port}`;
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  sida = await ctx.newPage();
  sida.__fel = [];
  sida.on('pageerror', e => sida.__fel.push(String(e && e.message).slice(0, 160)));
  await sida.route(/tiktokcdn/, r => r.fulfill({ status: 404, body: '' }));
  await sida.goto(`${bas}/studio.html?open=layout`, { waitUntil: 'load', timeout: 90000 });
  await sida.waitForFunction(() => typeof render === 'function' && !!window.VyraWidgets && !!window.VyraTopGiftKronor
    && !!window.VyraTopLikeLjusringTabeller, null, { timeout: 60000, polling: 100 });
  await sida.evaluate(async () => { await window.VyraSessionState.projectLocalSession(); view = 'editor'; render(); });
  await sida.waitForTimeout(1500);
});
test.after(async () => { if (browser) await browser.close(); if (server) await new Promise(r => server.close(r)); });

// Ritar nyckeln med fälten satta och läser det provet frågar efter ur widgetens nod.
// Läsningen väntar en kort stund: flera renderare kör ett andra pass efter render() (synk, omkörning).
async function rita(nyckel, falt, las) {
  await sida.evaluate(([nyckel, falt]) => {
    const w = Object.assign(VyraWidgets.create(nyckel), { id: 'pgv', x: 40, y: 40 }, falt);
    state.widgets.length = 0; state.widgets.push(w); selected = null; render();
  }, [nyckel, falt]);
  await sida.waitForTimeout(200);
  return sida.evaluate(([las]) => {
    const rot = document.querySelector('.canvas [data-id="pgv"]');
    return rot ? new Function('rot', 'cs', 'return (' + las + ')(rot, cs)')(rot, (el, p) => el ? getComputedStyle(el).getPropertyValue(p) : null) : null;
  }, [las.toString()]);
}

test('Top Gift · Design 1: Visa gåva, Visa profilbild, Visa namn och Textstil syns i widgeten', { skip, timeout: 120000 }, async () => {
  const N = 'catalog:topgift:premium:neon';
  const las = String((rot, cs) => ({
    gava: cs(rot.querySelector('.vyra-gift-face'), 'display'), profil: cs(rot.querySelector('.vyra-profile-face'), 'display'),
    vand: cs(rot.querySelector('.vyra-flip'), 'display'), namn: cs(rot.querySelector('.topgift-copy strong'), 'display'),
    stil: cs(rot.querySelector('.topgift-copy strong'), 'font-style'),
    gavaVand: cs(rot.querySelector('.vyra-gift-face'), 'transform'), profilVand: cs(rot.querySelector('.vyra-profile-face'), 'transform'),
  }));
  const fore = await rita(N, {}, las);
  assert.notEqual(fore.gava, 'none'); assert.notEqual(fore.profil, 'none'); assert.notEqual(fore.namn, 'none');
  assert.equal(fore.stil, 'normal');

  const utanGava = await rita(N, { showGift: false }, las);
  assert.equal(utanGava.gava, 'none', 'Visa gåva av: gåvan ska bort');
  assert.notEqual(utanGava.profil, 'none', 'profilbilden står kvar');
  assert.equal(utanGava.profilVand, 'none', 'vändkortet står stilla med profilbilden framåt');

  const utanProfil = await rita(N, { showProfile: false }, las);
  assert.equal(utanProfil.profil, 'none', 'Visa profilbild av: profilbilden ska bort');
  assert.notEqual(utanProfil.gava, 'none', 'gåvan står kvar');
  assert.equal(utanProfil.gavaVand, 'none', 'vändkortet står stilla med gåvan framåt');

  const utanBada = await rita(N, { showGift: false, showProfile: false }, las);
  assert.equal(utanBada.vand, 'none', 'utan gåva och profilbild försvinner vändkortet');

  assert.equal((await rita(N, { showDataName: false }, las)).namn, 'none', 'Visa namn av: namnet ska bort');
  assert.equal((await rita(N, { fontStyle: 'italic' }, las)).stil, 'italic', 'Textstil Kursiv ska synas');
  assert.deepEqual(sida.__fel, []);
});

test('Topplistan Enkel: Spegla riktningen vänder raderna', { skip, timeout: 120000 }, async () => {
  const las = String((rot, cs) => cs(rot.querySelector('.toplike-row'), 'direction'));
  for (const nyckel of ['catalog:toplike:basic-v2', 'catalog:ranking:templateTopCoins:basic-v2', 'catalog:ranking:templateTopPoints:basic-v2']) {
    assert.equal(await rita(nyckel, { rankingMirror: false }, las), 'ltr', nyckel);
    assert.equal(await rita(nyckel, { rankingMirror: true }, las), 'rtl', nyckel + ': Spegla riktningen ska vända raden');
  }
});

test('Top Like · Neonramar: Ärv färgschema tar namnfärg, antalsfärg och typsnitt från schemat', { skip, timeout: 120000 }, async () => {
  const las = String(rot => { const e = rot.querySelector('[style*="--tl-namnfarg"]'); const s = e ? e.style : null;
    return s ? { namn: s.getPropertyValue('--tl-namnfarg').trim(), antal: s.getPropertyValue('--tl-antalfarg').trim(), font: s.getPropertyValue('--tl-font').trim() } : null; });
  await sida.evaluate(() => { state.brandKit = Object.assign({}, state.brandKit, { highlight: '#12ab34', text: '#fe9a01', fontFamily: 'Georgia' }); });
  for (const nyckel of ['catalog:toplike:ljusring', 'catalog:toplike:ljusring:vanster']) {
    const egen = await rita(nyckel, { inheritBrandKit: false }, las);
    assert.ok(egen, nyckel + ': ingen ram med --tl-namnfarg');
    assert.notEqual(egen.namn, '#fe9a01');
    const arv = await rita(nyckel, { inheritBrandKit: true }, las);
    assert.equal(arv.namn, '#fe9a01', nyckel + ': namnet ska ta schemats textfärg');
    assert.equal(arv.antal, '#12ab34', nyckel + ': antalet ska ta schemats accent');
    assert.match(arv.font, /^'Georgia'/, nyckel + ': texten ska ta schemats typsnitt');
  }
});

// Spara mall kastade och sparade ingenting (150 BUGG-rader i granskningen, en orsak): vyra-panelram.js
// flyttar Mallnamn-fältet ut ur runtime-controls lådan, och knappen läste fältet via lådan.
test('Spara mall sparar mallen med namnet i fältet', { skip, timeout: 120000 }, async () => {
  await sida.evaluate(() => {
    localStorage.removeItem('vyra-widget-presets-v1');
    const w = Object.assign(VyraWidgets.create('catalog:topgift:premium:neon'), { id: 'pgv', x: 40, y: 40 });
    state.widgets.length = 0; state.widgets.push(w); selected = 'pgv'; render();
  });
  await sida.waitForSelector('#runtimeSavePreset', { state: 'attached', timeout: 15000 });
  const fore = sida.__fel.length;
  const sparat = await sida.evaluate(() => {
    document.getElementById('runtimePresetName').value = 'Min Top Gift';
    document.getElementById('runtimeSavePreset').click();
    const alla = JSON.parse(localStorage.getItem('vyra-widget-presets-v1') || '{}');
    const p = Object.values(alla)[0];
    return p ? { namn: p.name, harData: !!p.data } : null;
  });
  assert.deepEqual(sparat, { namn: 'Min Top Gift', harData: true });
  assert.deepEqual(sida.__fel.slice(fore), []);
});
