'use strict';
// DE ENGELSKA GUIDESIDORNA (2026-12-28): tiktok-overlay.html, tiktok-overlay-obs.html och
// tiktok-live-studio-overlay.html. De finns för Google, så kraven är de som en sökrobot utan JavaScript ser:
//   * hela texten i HTML:en, inget skript, lang="en", en enda h1, egen titel och beskrivning,
//   * canonical pekar på sidan själv och ingen hreflang (de är inte översättningar av startsidan),
//   * sitemapen listar dem, robots.txt spärrar dem inte och startsidorna länkar till dem,
//   * varje intern länk och bild finns,
//   * texten håller sig till sanningen: inget pris (det ändras), VYRA kallas inte gratis, och studion
//     sägs ligga i appen. Måtten är samma som studion visar (OVERLAY_FORMAT i media.js).
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SIDOR = ['tiktok-overlay.html', 'tiktok-overlay-obs.html', 'tiktok-live-studio-overlay.html'];
const doc = f => new JSDOM(las(f)).window.document;

for (const f of SIDOR) test(f, () => {
  const d = doc(f), text = d.body.textContent.replace(/\s+/g, ' ');
  assert.equal(d.documentElement.lang, 'en');
  assert.equal(d.querySelectorAll('script').length, 0);
  assert.equal(d.querySelectorAll('h1').length, 1);
  assert.ok(d.title.length <= 60, d.title);
  const besk = d.querySelector('meta[name=description]').content;
  assert.ok(besk.length > 100 && besk.length <= 160, String(besk.length));
  assert.equal(d.querySelector('link[rel=canonical]').href, 'https://vyralive.app/' + f);
  assert.equal(d.querySelectorAll('[hreflang]').length, 0);
  assert.equal(d.querySelector('meta[name=robots]'), null);
  assert.ok(las('sitemap.xml').includes('<loc>https://vyralive.app/' + f + '</loc>'));
  assert.ok(!las('robots.txt').includes('Disallow: /' + f));
  for (const start of ['index.html', 'en.html']) assert.ok(doc(start).querySelector(`a[href="${f}"]`), start);
  for (const annan of SIDOR) if (annan !== f) assert.ok(d.querySelector(`main a[href="${annan}"]`), annan);
  for (const el of d.querySelectorAll('a[href], img[src], link[rel=stylesheet]')) {
    const mal = el.getAttribute('href') || el.getAttribute('src');
    if (/^(https:|mailto:)/.test(mal)) continue;
    const [fil, id] = mal.split('#');
    assert.ok(fs.existsSync(path.join(ROOT, fil.split('?')[0])), mal);
    if (id) assert.ok(doc(fil.split('?')[0]).getElementById(id), mal);
  }
  assert.doesNotMatch(text, /[åäö]|\d+\s?USD|\$\s?\d/i);
  assert.doesNotMatch(text, /VYRA (is|for) free/i);
  assert.doesNotMatch(text, /VYRA[^.]*(in|run in) (your|the) browser/i);
  assert.match(text, /not affiliated with TikTok/);
});

test('guidernas mått är de studion visar för overlaylänken', () => {
  assert.match(las('media.js'), /OVERLAY_FORMAT=\{mobile:\[1080,1920\],widescreen:\[1920,1080\]\}/);
  for (const f of SIDOR.slice(1)) {
    assert.deepEqual([...doc(f).querySelectorAll('.matt tbody tr')].map(r => [...r.cells].map(c => c.textContent)),
      [['Vertical', '1080', '1920'], ['Horizontal', '1920', '1080']], f);
  }
});
