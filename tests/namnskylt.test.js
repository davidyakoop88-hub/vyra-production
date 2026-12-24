'use strict';
// NAMNSKYLT (namnskylt.js): vem som får en skylt, i vilken ordning och hur ofta.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);

function rigg({ overlay = true, extra = {} } = {}) {
  const h = createDom({ url: 'https://vyralive.app/studio.html' + (overlay ? '?overlay=1' : ''), state: { widgets: [], projectName: 'skylt' } });
  h.load('namnskylt.js');
  const { state } = h.window.eval('({ state })');
  const w = Object.assign(h.window.VyraWidgets.create('catalog:vyrapaket:namnskylt'), { id: 'n1' }, extra);
  state.widgets.push(w);
  const host = h.document.createElement('div'); host.innerHTML = h.window.wh(w); h.document.body.append(host);
  const K = h.window.VyraNamnskylt; let klocka = Date.now();
  const kom = (username, d = {}, typ = 'member') => K.taHandelse({ type: typ, username, name: username, ...d }, klocka);
  const lage = () => K.lage(w, klocka);
  // Kör klockan framåt och samla skyltarna i den ordning de visas.
  const kor = (sek = 60) => { const ut = []; for (let i = 0; i < sek * 10; i++) { const l = lage(); if (l && ut.at(-1)?.nr !== l.nr) ut.push({ nr: l.nr, namn: l.namn, roll: l.roll, tid: l.slut - l.start }); klocka += 100; } return ut; };
  return { h, w, K, host, kom, lage, kor, fram: ms => { klocka += ms; } };
}
const kort = l => l.map(x => x.namn + ':' + x.roll).join(' ');

test('OBS är tomt tills någon kommer in, och tomt igen efteråt', () => {
  const r = rigg();
  assert.equal(r.lage(), null);
  r.kom('lina', { fanClubLevel: 4 });
  assert.equal(kort(r.kor(12)), 'lina:fan');
  assert.equal(r.lage(), null);
});

test('vanliga tittare är av från början och kan slås på', () => {
  let r = rigg(); assert.equal(r.kom('sam'), false); assert.equal(kort(r.kor(5)), '');
  r = rigg({ extra: { nspAlla: true } }); r.kom('sam'); assert.equal(kort(r.kor(8)), 'sam:alla');
});

test('varje sort känns igen, och en avstängd sort får ingen skylt', () => {
  const r = rigg();
  r.kom('mo', { isModerator: true, fanClubLevel: 9 }); r.kom('fa', { fanClubLevel: 2 }); r.kom('su', {}, 'superfan');
  assert.equal(kort(r.kor(40)), 'su:superfan mo:mod fa:fan', 'viktigast först');
  const a = rigg({ extra: { nspMod: false, nspFan: false } });
  a.kom('mo', { isModerator: true, fanClubLevel: 9 }); a.kom('su', {}, 'superfan');
  assert.equal(kort(a.kor(20)), 'su:superfan');
});

test('superfan-händelsen kommer strax efter inträdet: en skylt, som superfan', () => {
  const r = rigg();
  r.kom('lina', { fanClubLevel: 30 }); r.fram(300); r.kom('lina', { fanClubLevel: 30 }, 'superfan');
  assert.equal(kort(r.kor(30)), 'lina:superfan');
});

test('en prenumerant känns igen sedan hen skrivit, inte av själva inträdet', () => {
  const r = rigg();
  assert.equal(r.kom('kim'), false, 'okänd prenumerant är en vanlig tittare');
  r.K.taHandelse({ type: 'chat', username: 'kim', comment: 'hej', isSubscriber: true });
  r.kom('kim'); assert.equal(kort(r.kor(8)), 'kim:pren');
});

test('samma person får inte ny skylt förrän pausen gått ut', () => {
  const r = rigg({ extra: { nspPaus: '10' } });
  r.kom('lina', { fanClubLevel: 4 }); r.kor(10);
  r.fram(5 * 60000); assert.equal(r.kom('lina', { fanClubLevel: 4 }), false);
  r.fram(6 * 60000); assert.equal(r.kom('lina', { fanClubLevel: 4 }), true);
  const en = rigg({ extra: { nspPaus: '0' } });
  en.kom('lina', { fanClubLevel: 4 }); en.kor(10); en.fram(5 * 3600000);
  assert.equal(en.kom('lina', { fanClubLevel: 4 }), false, 'en gång per sändning');
});

test('en rusning: kön är kort och de viktigaste blir aldrig bortträngda', () => {
  const r = rigg({ extra: { nspAlla: true } });
  r.kom('su', {}, 'superfan');
  for (let i = 0; i < 200; i++) r.kom('t' + i);
  r.kom('mo', { isModerator: true });
  const ut = r.kor(120);
  assert.equal(kort(ut.slice(0, 2)), 'su:superfan mo:mod');
  assert.ok(ut.length <= 8, 'gamla inträden visas inte långt efteråt: ' + ut.length);
});

test('tiden följer inställningen, och en superfan stannar längre', () => {
  const r = rigg({ extra: { nspSekunder: 4 } });
  r.kom('mo', { isModerator: true }); r.kom('su', {}, 'superfan');
  const ut = r.kor(30);
  assert.equal(ut[1].tid, 4000); assert.ok(ut[0].tid > 4000);
});

test('anonyma, namnlösa och gamla händelser ger ingen skylt', () => {
  const r = rigg({ extra: { nspAlla: true } });
  assert.equal(r.kom('x', { isAnonymous: true }), false);
  assert.equal(r.K.taHandelse({ type: 'member', userId: '77' }), false);
  assert.equal(r.kom('y', { at: Date.now() - 60000 }), false);
  assert.equal(r.K.taHandelse({ type: 'viewer', count: 12 }), false);
});

test('ett elakt namn, en elak text och en elak bildadress blir aldrig kod', () => {
  const r = rigg({ extra: { nspAlla: true, nspText: '<img src=x onerror=1>' } });
  r.K.taHandelse({ type: 'member', username: 'e', name: '<script>1</script>"', profileImage: 'javascript:alert(1)' }, Date.now() - 2000);
  r.K.tick();
  const scen = r.host.querySelector('.ns-scen');
  assert.ok(scen.querySelector('.ns-alla')); assert.equal(scen.querySelector('script,img'), null);
  assert.equal(scen.querySelector('.ns-namn').textContent, '<script>1</script>"');
  assert.equal(scen.querySelector('.ns-roll').textContent, '<img src=x onerror=1>');
  assert.equal(scen.querySelector('.ns-foto').textContent, 'S', 'utan bild visas första bokstaven');
});

test('kronramen är superfans, fjärilsringen de andras, och ingen ruta ligger bakom texten', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'namnskylt.css'), 'utf8');
  assert.match(css, /\.ns-skylt\{[^}]*ring-2\.webp/); assert.match(css, /\.ns-superfan\{--ram:url\(assets\/tema\/kung\/ring-1\.webp\)/);
  for (const m of css.matchAll(/url\((assets\/[^)]+)\)/g)) assert.ok(fs.existsSync(path.join(__dirname, '..', m[1])), m[1]);
  assert.doesNotMatch(css.match(/\.ns-ord\{[^}]*\}/)[0], /background|border/);
  const visa = (d, typ) => { const r = rigg({ extra: { nspAlla: true } }); r.K.taHandelse({ type: typ || 'member', username: 'a', name: 'Ada', ...d }, Date.now() - 2000); r.K.tick(); return r.host.querySelector('.ns-scen'); };
  const s = visa({}, 'superfan'), f = visa({ fanClubLevel: 3 }), v = visa({});
  assert.equal(s.querySelectorAll('.ns-gnista').length, 9); assert.equal(s.querySelector('.ns-fjaril'), null);
  assert.ok(f.querySelector('.ns-fjaril')); assert.ok(f.querySelector('.ns-symbol')); assert.equal(f.querySelector('.ns-roll').textContent, 'Fan Club');
  assert.equal(v.querySelector('.ns-fjaril,.ns-gnista,.ns-symbol'), null); assert.equal(v.querySelector('.ns-roll').textContent, 'är här');
});

test('studion visar ett exempel, och liveinträden rör inte studion', () => {
  const r = rigg({ overlay: false });
  assert.equal(r.lage().stilla, true);
  r.h.window.dispatchEvent(new r.h.window.CustomEvent('vyra-live-event', { detail: { type: 'member', username: 'a', name: 'a', fanClubLevel: 3 } }));
  assert.equal(r.lage().stilla, true);
  r.K.testa(r.w); assert.equal(kort([r.lage()]), 'Lina:superfan');
});
