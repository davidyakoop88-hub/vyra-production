// SMALT FÖNSTER OCH SERVERPRICKEN (David live 2026-12-24). Appen står ofta smal bredvid LIVE Studio.
//   1. Fördröjningen låg ovanpå rubriken och språkvalet i sidhuvudet.
//   2. Datumen och talen i "Aktivitet per livedag" låg på varandra.
//   3. LIVE-kontroll visade "Online" med grå prick, och det lästes som att servern var av.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const las = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

function diagram(bredd, dagar) {
  const kod = las('statistics-live.js').match(/ {2}function chart\(days\)\{.*\n/)[0];
  const d = new JSDOM('<main><div data-stats-chart></div></main>').window.document;
  const host = d.querySelector('[data-stats-chart]');
  Object.defineProperty(host, 'clientWidth', { value: bredd });
  const rader = Array.from({ length: dagar }, (_, i) => ({ dag: `2026-12-${String(i + 1).padStart(2, '0')}`, diamonds: i ? 1000 * i : 135345, gifts: 1, likes: 1 }));
  new Function('mounted', 'document', 'number', 'table', kod + ';return chart')(d.querySelector('main'), d, n => String(n), () => {})(rader);
  return { host, datum: host.querySelectorAll('.statistics-bar>span').length, staplar: host.querySelectorAll('.statistics-bar').length };
}

test('smalt diagram: varje datum får minst 40 px, och talen visas först vid pekning', () => {
  const { host, datum, staplar } = diagram(345, 14);
  assert.equal(staplar, 14, 'alla dagar ska ritas även när datumen glesas ut');
  assert.ok(datum >= 2 && datum * 40 <= 345, `${datum} datum på 345 px`);
  assert.ok(host.classList.contains('many'));
});

test('brett diagram: alla datum och tal syns som förut', () => {
  const { host, datum } = diagram(1100, 14);
  assert.equal(datum, 14);
  assert.equal(host.classList.contains('many'), false);
});

test('okänd bredd (dold vy) följer den gamla regeln', () => {
  assert.equal(diagram(0, 14).datum, 14);
  assert.equal(diagram(0, 30).datum, 10);
});

test('sidhuvudet har ett eget läge för smala fönster', () => {
  const css = las('studio-natt.css');
  const del = css.slice(css.indexOf('/* SMALT FÖNSTER'));
  assert.match(del, /@media \(min-width: 768px\) and \(max-width: 1180px\) \{[^@]*h1#title \{ position: absolute/);
  assert.match(del, /@media \(min-width: 768px\) and \(max-width: 960px\)[^@]*font-size: 0 !important/);
});

test('serverpricken: grön när appens server är igång, orange när den inte svarar, molnet aldrig grönt', () => {
  const klient = las('live-client.js'), kontroll = las('live-control.js');
  assert.match(klient, /namn:'SERVER'[^\n]*gron:!!online/);
  assert.doesNotMatch(klient.match(/namn:'MOLNET'[^\n]*/)[0], /gron/);
  assert.match(kontroll, /lt\.server\.varning\?'warn':lt\.server\.gron\?'ok':''/);
});

test('notisen visas inte för händelser utan namn och gåva', () => {
  const kod = las('studio-live.js').match(/addEventListener\('vyra-live-event',(e=>\{let x=e\.detail[\s\S]*?\|\|''\)\)\})\)/)[1];
  const visat = [];
  const lyssna = new Function('note', 'return ' + kod)(t => visat.push(t));
  lyssna({ detail: { type: 'viewer', value: 42 } });
  lyssna({ detail: { type: 'like', username: 'mira' } });
  lyssna({ detail: { type: 'gift', giftName: 'Rose' } });
  assert.deepEqual(visat, ['LIVE: mira · like', 'LIVE: Event · Rose']);
});

test('länkfältet i Layout får krympa i smalt fönster', () => {
  assert.match(las('studio-natt.css'), /max-width: 1399px\)[^@]*\.overlay-link-bar :is\(div, input, select\) \{ min-width: 0 !important/);
});
