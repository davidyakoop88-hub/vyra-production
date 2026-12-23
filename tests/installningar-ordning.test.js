'use strict';
// INSTÄLLNINGAR: EN EXPORT/IMPORT, EN ORDNING, SPARA I NAMNRADEN — och PANELTEXT VIA TOKENS (2026-12-03).
//
// Källvakter för det som en riktig webbläsare mäter i tests/browser/installningar-och-paneltext.
// De här faller på sekunder i stället för minuter, och pekar ut vilken fil som ändrats.
//
//   1. vyra-state-sync.js ritar ingen egen rad i Inställningar längre. Två export/import-rader i samma
//      vy (den och state-backup.js) var granskningens första fynd.
//   2. Filer i det äldre formatet "vyra-state" går fortfarande att läsa in — state-backup.js lämnar
//      över dem. Utan det hade en användares gamla exportfil blivit "Ogiltig VYRA-fil".
//   3. vyra-installningar.js laddas av media.js, aldrig i overlay-läget, och kedjar bind().
//   4. Panelens textstorlekar kommer från tokens i design-tokens.css, och etikett/gruppnamn har
//      !important — annars vinner toplike-studio.css (9px!important / 8px!important) igen.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('vyra-state-sync.js ritar ingen rad i Inställningar, men importen finns kvar som gränssnitt', () => {
  const js = las('vyra-state-sync.js');
  assert.doesNotMatch(js, /settings-page/, 'state-sync letar fortfarande upp Inställningar');
  assert.doesNotMatch(js, /function injectSettings/, 'state-sync har kvar sin egen rad');
  assert.match(js, /window\.VyraStateSync\s*=\s*\{[\s\S]*importFromFile/, 'importen för det äldre formatet är borta');
});

test('state-backup.js lämnar filer i formatet "vyra-state" till VyraStateSync', () => {
  const js = las('state-backup.js');
  const i = js.indexOf('function importFile');
  assert.ok(i > 0);
  const kropp = js.slice(i, js.indexOf('\n', i));
  assert.match(kropp, /VyraStateSync\?\.isSnapshot\(data\)/, 'importFile känner inte igen det äldre formatet');
  assert.ok(kropp.indexOf('isSnapshot') < kropp.indexOf('importData(data)'),
    'formatkollen måste komma före validate(), annars blir den gamla filen "Ogiltig VYRA-fil"');
});

test('state-backup.js webbrad heter Exportera och importera studion', () => {
  const js = las('state-backup.js');
  assert.match(js, /<b>Exportera och importera studion<\/b>/);
  assert.match(js, /id="vbExport">Exportera fil</);
});

test('media.js laddar vyra-installningar.js utom i overlay-läget', () => {
  const m = las('media.js').split('\n').find(r => r.includes("vyra-installningar.js?v="));
  assert.ok(m, 'media.js laddar inte vyra-installningar.js');
  assert.match(m, /has\('overlay'\)\)return/, 'filen laddas även i overlay-läget');
  const js = las('vyra-installningar.js');
  assert.match(js, /has\('overlay'\)\) return/);
  assert.match(js, /const forraBind = bind;[\s\S]*forraBind\.apply\(this, arguments\)/, 'bind() kedjas inte');
});

test('panelens text kommer från tokens och slår toplike-studio.css', () => {
  const tokens = las('design-tokens.css');
  for (const t of ['etikett', 'falt', 'hjalp', 'grupp', 'markor', 'sektion']) {
    assert.match(tokens, new RegExp(`--panel-text-${t}:\\s*\\d+(\\.\\d+)?px`), `token --panel-text-${t} saknas`);
  }
  const px = n => parseFloat(tokens.match(new RegExp(`--panel-text-${n}:\\s*([\\d.]+)px`))[1]);
  assert.ok(px('etikett') >= 12 && px('falt') >= 13 && px('grupp') >= 11, 'panelens grundstorlekar är små igen');
  const css = las('studio.css');
  assert.match(css, /\.editor-shell \.properties label\{font-size:var\(--panel-text-etikett\)!important/);
  assert.match(css, /\.editor-shell \.property-group h4\{font-size:var\(--panel-text-grupp\)!important/);
  assert.doesNotMatch(css, /#vyra-state-sync/, 'studio.css stylar en rad som inte längre ritas');
});
