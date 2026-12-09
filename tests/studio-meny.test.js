'use strict';
// Hitta i studions sidomeny (studio-meny.js, 2026-12-02): rangordningen, synonymerna och Davids
// regel att provgåvor bara finns när man inte sänder. Sökningen är en ren funktion som filen
// exporterar när den laddas utan webbläsare; DOM-delen provas i
// tests/browser/studio-meny.browser.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path');
const M = require(path.join(__dirname, '..', 'studio-meny.js'));

const namn = (fraga, opt) => M.sok(fraga, opt).grupper.flatMap(g => g.poster.map(p => p.namn));
const grupp = (fraga, rubrik, opt) => (M.sok(fraga, opt).grupper.find(g => g.rubrik === rubrik) || { poster: [] }).poster.map(p => p.namn);

test('namn som börjar på frågan kommer före ord som börjar på den', () => {
  // "l": LIVE-kontroll och Layout börjar på l, Sound Alerts har bara ett ord som gör det.
  const sidor = grupp('l', 'Sidor');
  assert.deepEqual(sidor.slice(0, 2), ['LIVE-kontroll', 'Layout']);
  // "like": Like Fountain (namnet börjar) före Top Like (ett ord börjar).
  const w = grupp('like', 'Widgetar');
  assert.ok(w.indexOf('Like Fountain') < w.indexOf('Top Like'), w.join(', '));
});

test('synonymer räknas först från två tecken, beskrivningen från tre', () => {
  const sound = M.ALLA.find(p => p.namn === 'Sound Alerts');
  assert.equal(M.poang(sound, 'l'), -1, 'ett tecken ska inte nå synonymen "ljud"');
  assert.equal(M.poang(sound, 'lj'), 2);
  const tts = M.ALLA.find(p => p.namn === 'TTS Chat');
  assert.equal(M.poang(tts, 'tts'), 0);
  assert.equal(M.poang(tts, 'chatten'), 3, 'beskrivningen "Läser upp chatten…"');
  assert.equal(M.poang(tts, 'ch'), 1);
  const statistik = M.ALLA.find(p => p.namn === 'Statistik');
  assert.equal(M.poang(statistik, 'gi'), -1, 'beskrivningen nås inte med två tecken');
  assert.equal(M.poang(statistik, 'giv'), 3);
});

test('max tre träffar per grupp vid ett tecken, annars fyra', () => {
  for (const g of M.sok('s').grupper) assert.ok(g.poster.length <= 3, `${g.rubrik}: ${g.poster.length}`);
  assert.equal(grupp('s', 'Sidor').length, 3);
  assert.ok(M.sok('mu').grupper.every(g => g.poster.length <= 4));
});

test('svenska och gamla namn hittar rätt sida', () => {
  const fall = {
    ljudeffekter: 'Sound Alerts', ljud: 'Sound Alerts',
    uppläsning: 'TTS Chat', upplasning: 'TTS Chat', tts: 'TTS Chat',
    'vip-paket': 'Vip-widget', paket: 'Vip-widget',
    regel: 'Action & Event', automation: 'Action & Event',
    hjälp: 'Guide', hjalp: 'Guide',
    scen: 'Overlay', obs: 'Overlay',
    galleri: 'Overlay', katalog: 'Overlay', widgetar: 'Overlay',
    redigera: 'Layout', placera: 'Layout',
  };
  for (const [fraga, mal] of Object.entries(fall)) {
    assert.ok(grupp(fraga, 'Sidor').includes(mal), `"${fraga}" hittar inte ${mal}: ${grupp(fraga, 'Sidor').join(', ')}`);
  }
  assert.deepEqual(grupp('musik', 'Sidor').sort(), ['Spotify', 'YouTube']);
  assert.ok(grupp('layout', 'Sidor').includes('Overlay') && grupp('layout', 'Sidor').includes('Layout'));
  assert.ok(grupp('scen', 'Sidor').includes('Layout'));
});

test('galleriet säger var det ligger', () => {
  const overlay = M.ALLA.find(p => p.namn === 'Overlay');
  assert.equal(M.beskFor(overlay, 'galleri'), 'Galleriet ligger i Overlay');
  assert.equal(M.beskFor(overlay, 'katalog'), 'Galleriet ligger i Overlay');
  assert.equal(M.beskFor(overlay, 'over'), overlay.besk);
});

test('katalogwidgetarna går att söka och har riktiga bilder ur repot', () => {
  const fs = require('fs');
  for (const n of ['Like Fountain', 'Gift Campaign', 'Top Like', 'Battle MVP', 'Fan Level 50', 'Chattavatar']) {
    assert.ok(grupp(n, 'Widgetar').includes(n), n);
    const p = M.ALLA.find(x => x.namn === n && x.grupp === 'Widgetar');
    assert.ok(p.bild && fs.existsSync(path.join(__dirname, '..', p.bild)), `${n}: bilden ${p.bild} finns inte`);
  }
});

test('DAVIDS REGEL: provgåvan finns bara när man inte sänder', () => {
  assert.ok(namn('prov').includes('Skicka en provgåva'));
  assert.ok(namn('test').includes('Skicka en provgåva'));
  assert.equal(M.sok('prov').notis, null);
  for (const fraga of ['prov', 'test', 'provgåva', 'simulera']) {
    const r = M.sok(fraga, { live: true });
    assert.ok(!r.grupper.flatMap(g => g.poster).some(p => p.baraUtanLive), `"${fraga}" visar provgåvan under en LIVE`);
    assert.equal(r.notis, 'Provgåvor går bara när du inte sänder. Under en LIVE skulle tittarna se dem.');
  }
  // Tom fråga under en LIVE: Gör nu utan provgåvan.
  assert.deepEqual(M.sok('', { live: true }).grupper.find(g => g.rubrik === 'Gör nu').poster.map(p => p.namn), ['Kopiera OBS-länken']);
  // Notisen visas inte för något som inte har med prov att göra.
  assert.equal(M.sok('tts', { live: true }).notis, null);
});

test('tom fråga: senast öppnade (max tre, bara sådant som öppnats), snabbval, gör nu, nytt', () => {
  const tom = M.sok('');
  assert.deepEqual(tom.grupper.map(g => g.rubrik), ['Snabbval', 'Gör nu', 'Nytt'], 'utan historik ska Senast öppnade inte synas');
  assert.deepEqual(tom.grupper[0].poster.map(p => p.namn), ['LIVE-kontroll', 'Overlay', 'Action & Event', 'Statistik']);
  const med = M.sok('', { senast: ['ttsChat', 'overlay', 'w-likefountain', 'spotify', 'finns-inte'] });
  assert.equal(med.grupper[0].rubrik, 'Senast öppnade');
  assert.deepEqual(med.grupper[0].poster.map(p => p.namn), ['TTS Chat', 'Overlay', 'Like Fountain']);
  assert.ok(!med.grupper[1].poster.some(p => p.namn === 'Overlay'), 'Overlay står redan under Senast öppnade');
});

test('Nytt: datumen är commitdatumen, och siffran räknar bara osedda poster', () => {
  const datum = Object.fromEntries(M.NYTT.map(n => [n.namn, n.datum]));
  assert.deepEqual(datum, { 'Gåvoraketer': '2026-12-08', 'Kulrace': '2026-12-08', 'Dragkamp': '2026-12-08', 'Chattavatar': '2026-12-04', 'Mål Pro': '2026-12-04',
    'TTS Chat': '2026-12-02', 'Gaming overlay': '2026-12-02', 'Like Fountain': '2026-11-30', 'Gift Campaign': '2026-11-29' });
  assert.equal(M.osedda([]).length, 9);
  // Nyast först: Hem visar de tre första som har ett levande exempel.
  assert.deepEqual(M.NYTT.map(n => n.datum), [...M.NYTT.map(n => n.datum)].sort().reverse());
  for (const n of M.NYTT) if (n.visas != null) assert.ok(n.visas >= 9000 && n.visas <= 60000, n.namn + ': visas ' + n.visas);
  assert.equal(M.osedda(M.NYTT.map(n => n.id)).length, 0);
  assert.equal(M.osedda(M.NYTT.slice(1).map(n => n.id)).length, 1, 'en ny post ger siffran 1');
  for (const n of M.NYTT) assert.ok(M.ALLA.some(p => p.id === n.post), `${n.namn} pekar på en post som inte finns`);
  assert.equal(M.datumText('2026-11-30'), '30 nov');
});
