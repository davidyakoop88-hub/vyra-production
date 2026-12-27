'use strict';
// MATCHPOÄNG (battle-poang.js): syns i OBS bara under en match, visar rätt tal på rätt sida och går bort
// efter slutet. Samma tal kommer två vägar (appen direkt, molnet senare) och får inte hoppa bakåt.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);
const ROOT = path.join(__dirname, '..');

function rigg({ overlay = true, extra = {} } = {}) {
  const h = createDom({ url: 'https://vyralive.app/studio.html' + (overlay ? '?overlay=1' : ''), state: { widgets: [], projectName: 'klot' } });
  h.load('battle-poang.js');
  const { state } = h.window.eval('({ state })');
  const w = Object.assign(h.window.VyraWidgets.create('catalog:vyrapaket:matchpoang'), { id: 'p1' }, extra);
  state.widgets.push(w);
  const host = h.document.createElement('div'); host.innerHTML = h.window.wh(w); h.document.body.append(host);
  const K = h.window.VyraBattlePoang, rot = host.firstElementChild;
  const poang = (us, them, id = 'm1', kvar) => { h.window.dispatchEvent(new h.window.CustomEvent('vyra-matchpoang', { detail: { battleId: id, scoreUs: us, scoreThem: them, remainingSec: kvar } })); for (let i = 0; i < 60; i++) K.tick(); };
  const handelse = d => { h.window.dispatchEvent(new h.window.CustomEvent('vyra-live-event', { detail: { at: Date.now(), ...d } })); K.tick(); };
  const tal = () => [...rot.querySelectorAll('.bp-tal')].map(e => e.textContent.replace(/\u00a0/g, ' '));
  return { h, w, K, rot, poang, handelse, tal, dold: () => rot.classList.contains('bp-dold') };
}

test('OBS: osynlig tills första poängen, sedan våra till vänster och deras till höger', () => {
  const r = rigg();
  r.K.tick(); assert.equal(r.dold(), true);
  r.handelse({ type: 'battle', battleId: 'm1', battleStatus: 'start' }); assert.equal(r.dold(), true, 'utan poäng visas inget');
  r.poang(12480, 9130);
  assert.equal(r.dold(), false);
  assert.deepEqual(r.tal(), ['12 480', '9 130']);
  assert.deepEqual([...r.rot.querySelector('.bp-rad').children].map(e => e.className), ['bp-tal bp-vi', 'bp-tid', 'bp-tal bp-de']);
});

test('en försenad kopia sänker aldrig poängen', () => {
  const r = rigg();
  r.poang(500, 400); r.poang(300, 390);
  assert.deepEqual(r.tal(), ['500', '400']);
});

test('slutet: resultatet står kvar en stund, sedan är widgeten borta och en sen kopia tänder den inte', () => {
  const r = rigg(); r.poang(900, 100, 'm1', 60);
  r.handelse({ type: 'battle', battleId: 'm1', battleStatus: 'ended' });
  const t = Date.now();
  assert.equal(r.K.lage(t + 5000).klar, true);
  assert.equal(r.K.lage(t + 9000), null);
  r.poang(10, 10, 'm2'); r.poang(950, 100, 'm1');
  assert.deepEqual(r.tal(), ['10', '10'], 'den gamla matchen får inte ta över');
});

test('slutsignalen uteblir: widgeten släcks ändå', () => {
  const r = rigg(); r.poang(1, 2, 'm1', 60);
  assert.ok(r.K.lage(Date.now() + 80000)); assert.equal(r.K.lage(Date.now() + 95000), null);
  const u = rigg(); u.poang(1, 2);
  assert.equal(u.K.lage(Date.now() + 1000).sek, null, 'okänd tid ger ingen klocka');
  assert.equal(u.K.lage(Date.now() + 361000), null);
});

test('uppspelad historik avslutar inte matchen', () => {
  const r = rigg(); r.poang(5, 5);
  r.handelse({ type: 'battle', battleId: 'm1', battleStatus: 'ended', at: Date.now() - 60000 });
  assert.equal(r.K.lage().klar, false);
});

test('tiden visas som minuter och sekunder', () => {
  const r = rigg(); r.poang(5, 5, 'm1', 204);
  assert.equal(r.rot.querySelector('.bp-tid').textContent, '3:24');
});

test('fyra utseenden på tiden, och poängen är densamma i alla', () => {
  for (const stil of ['mork', 'ljus', 'klocka', 'streck']) {
    const r = rigg({ extra: { bpfTidStil: stil } }); r.poang(12, 34, 'm1', 204);
    assert.equal(r.rot.classList.contains('bp-stil-' + stil), true);
    assert.equal(r.rot.querySelectorAll('.bp-tid svg').length, stil === 'klocka' ? 1 : 0);
    assert.equal(r.rot.querySelector('.bp-tid').textContent, '3:24');
    assert.deepEqual(r.tal(), ['12', '34']);
  }
  assert.equal(rigg({ extra: { bpfTidStil: '"><img>' } }).rot.classList.contains('bp-stil-mork'), true, 'okänt val blir standard');
});

test('bara motståndarens poäng: valet göms i stilen, och okänd tid lämnar ingen tom bricka', () => {
  const r = rigg({ extra: { bpfVisa: 'de' } }); r.poang(12, 34);
  assert.equal(r.rot.classList.contains('bp-bara-de'), true);
  assert.equal(r.rot.classList.contains('bp-utan-tid'), true);
  assert.equal(rigg().rot.classList.contains('bp-bara-de'), false);
});

test('texten på den ljusa brickan går att läsa på både ljus och mörk färg', () => {
  assert.equal(rigg({ extra: { bpfTidStil: 'ljus' } }).rot.style.getPropertyValue('--bp-tidtext'), '#07080d');
  assert.equal(rigg({ extra: { bpfTidStil: 'ljus', bpfTid: '#1a1a60' } }).rot.style.getPropertyValue('--bp-tidtext'), '#ffffff');
});

test('studion visar ett exempel, OBS gör det aldrig', () => {
  assert.equal(rigg({ overlay: false }).dold(), false);
  assert.equal(rigg().K.lage(), null);
});

test('en färg från lagrad data kan inte bryta sig ur stilen', () => {
  const r = rigg({ extra: { bpfVi: '"><img src=x>', bpfDe: '#00ff00', bpfTid: '#ffee00' } });
  assert.equal(r.rot.style.getPropertyValue('--bp-vi'), '#35bdff');
  assert.equal(r.rot.style.getPropertyValue('--bp-de'), '#00ff00');
  assert.equal(r.rot.style.getPropertyValue('--bp-tid'), '#ffee00');
});

test('poängen under dimma: bara med reglaget på, senast kända blir grå, och utan reglaget syns inget nytt', () => {
  for (const pa of [true, false]) {
    const r = rigg({ extra: { bpfVisa: 'de', bpfTidStil: 'ingen', bpfDimma: pa } }); r.poang(5000, 4000, 'm1', 60);
    const dimma = (dold, gammal, sek = 24) => { r.h.window.dispatchEvent(new r.h.window.CustomEvent('vyra-matchpoang', { detail: { battleId: 'm1', scoreUs: 5000, scoreThem: 0, remainingSec: 40, mistSec: sek, mistScore: dold, mistOld: gammal } })); for (let i = 0; i < 60; i++) r.K.tick(); };
    const har = k => r.rot.classList.contains(k);
    dimma(4000, true); assert.deepEqual([har('bp-i-dimma'), har('bp-gammal'), r.tal()[1]], [pa, pa, '4 000']);
    dimma(5200, false); assert.deepEqual([har('bp-i-dimma'), har('bp-gammal'), r.tal()[1]], [pa, false, pa ? '5 200' : '4 000']);
    assert.equal(r.K.lage(Date.now() + 25000).dimma, false, 'dimman tar slut');
    r.poang(5000, 5300); assert.equal(r.tal()[1], '5 300');
    r.poang(1, 1, 'm2'); assert.deepEqual([har('bp-i-dimma'), r.tal()[1]], [false, '1'], 'nästa match börjar rent');
  }
});

test('breda siffror: vita när bara motståndarens poäng syns, vald färg vinner, och de lutande är orörda', () => {
  const de = r => r.rot.style.getPropertyValue('--bp-de'), bred = r => r.rot.classList.contains('bp-bred');
  const r = rigg({ extra: { bpfSiffror: 'bred', bpfVisa: 'de' } }); r.poang(12, 24350);
  assert.deepEqual([bred(r), de(r), r.tal()[1]], [true, '#ffffff', '24 350']);
  assert.equal(r.h.document.querySelectorAll('link[data-bp-typsnitt]').length, 1);
  assert.equal(de(rigg({ extra: { bpfSiffror: 'bred', bpfVisa: 'de', bpfDe: '#00ff00' } })), '#00ff00');
  assert.equal(de(rigg({ extra: { bpfSiffror: 'bred' } })), '#ff4040', 'båda poängen behöver två färger');
  const l = rigg({ extra: { bpfVisa: 'de' } });
  assert.deepEqual([bred(l), de(l), l.h.document.querySelectorAll('link[data-bp-typsnitt]').length], [false, '#ff4040', 0]);
});

test('matchscore når bara widgeten, aldrig de vanliga livehändelserna', () => {
  const kod = fs.readFileSync(path.join(ROOT, 'live-client.js'), 'utf8');
  assert.match(kod, /if\(e&&e\.type==='matchscore'\)\{dispatchEvent\(new CustomEvent\('vyra-matchpoang',\{detail:e\}\)\);return\}/);
  assert.match(fs.readFileSync(path.join(ROOT, 'overlay-access.js'), 'utf8'), /addEventListener\('matchpoang'/);
});

test('tyst, utan egen bakgrund och undantagen från aktiveringen', () => {
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'battle-poang.js'), 'utf8'), /AudioContext|new Audio/);
  assert.match(fs.readFileSync(path.join(ROOT, 'battle-poang.css'), 'utf8'), /\.widget\.vyra-battlepoang\{padding:0!important;background:none!important/);
  assert.match(fs.readFileSync(path.join(ROOT, 'overlay-aktivering.js'), 'utf8'), /const UNDANTAG = new Set\(\[[^\]]*'templateBattleScore'/);
});
