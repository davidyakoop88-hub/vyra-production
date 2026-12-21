'use strict';
// SVENSKA + ENGELSKA PÅ DE PUBLIKA SIDORNA (vyra-sprak.js, steg 1 — Davids beslut 2026-10-21).
//
// Kraven:
//   * svenska är standard utan val, även i en engelsk webbläsare (inga svenska prov ska bero på
//     maskinens språk),
//   * ?lang=en och SV/EN-väljaren byter allt synligt till engelska — texter, attribut och titel —
//     och valet sparas,
//   * text som skripten skriver efteråt (inloggningskortets knapp, felrader) översätts också,
//   * tillbaka till svenska återställer originalet exakt, titeln inräknad,
//   * varje publik sida laddar språkfilerna och har en plats för väljaren.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
// spotify-hjalp.html och galleri.html sedan 2026-12-11 ("allt i hemsidan ska ändras till engelska").
const SIDOR = ['index.html', 'privacy.html', 'terms.html', 'status.html', 'spotify-hjalp.html', 'galleri.html'];

function sida(fil, sok = '', lagrat = null) {
  const html = las(fil).replace(/<script\b[^>]*src="[^"]*"[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/' + fil + sok, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  Object.defineProperty(w.navigator, 'language', { value: 'en-US', configurable: true });
  if (lagrat) w.localStorage.setItem('vyra-sprak', lagrat);
  w.eval(las('vyra-sprak-en.js'));
  w.eval(las('vyra-sprak.js'));
  return w;
}
const vanta = w => new Promise(r => w.setTimeout(r, 0));
// <noscript> syns bara utan JavaScript, och då går inget språk att välja: den står kvar på svenska.
const synligText = d => { const c = d.body.cloneNode(true); c.querySelectorAll('script,style,noscript').forEach(n => n.remove()); return c.textContent.replace(/\s+/g, ' '); };

test('varje publik sida laddar språkfilerna och har en SV/EN-plats', () => {
  for (const f of SIDOR) {
    const html = las(f);
    assert.match(html, /<script src="vyra-sprak-en\.js\?v=\d{8}-\d+"><\/script><script src="vyra-sprak\.js\?v=\d{8}-\d+"><\/script>/, f);
    assert.match(html, /data-sprakval/, f + ' saknar plats för språkväljaren');
  }
});

test('svenska är standard, även i en engelsk webbläsare', async () => {
  const w = sida('index.html');
  await vanta(w);
  assert.equal(w.VyraLang.current(), 'sv');
  assert.equal(w.document.documentElement.lang, 'sv');
  assert.match(w.document.querySelector('h1').textContent, /När gåvan landar/);   // startsidan 2026-12-01: ny hjälterubrik
  assert.equal(w.document.title, 'VYRA — overlays och gåvoeffekter för TikTok LIVE');
});

test('?lang=en översätter text, attribut och titel och sparar valet', async () => {
  for (const f of SIDOR) {
    const w = sida(f, '?lang=en');
    await vanta(w);
    const d = w.document;
    assert.equal(d.documentElement.lang, 'en', f);
    assert.equal(w.localStorage.getItem('vyra-sprak'), 'en', f);
    const text = synligText(d);
    const kvar = text.match(/[^.!?]*[åäöÅÄÖ][^.!?]*/g) || [];
    assert.deepEqual(kvar, [], f + ' har svensk text kvar på engelska');
    assert.doesNotMatch(d.title, /[åäö]/, f + ' titel');
    const beskrivning = d.querySelector('meta[name=description]');
    if (beskrivning) assert.doesNotMatch(beskrivning.content, /[åäö]/i, f + ' metabeskrivning');
    const alt = [...d.querySelectorAll('[alt],[aria-label],[title],[placeholder]')]
      .flatMap(el => ['alt', 'aria-label', 'title', 'placeholder'].map(a => el.getAttribute(a)).filter(v => v && /[åäö]/i.test(v)));
    assert.deepEqual(alt, [], f + ' har attribut kvar på svenska');
  }
  const w = sida('index.html', '?lang=en');
  await vanta(w);
  assert.equal(w.document.querySelector('h1').textContent.replace(/\s+/g, ' ').trim(), 'When the gift lands your whole LIVE sees it');
  assert.equal(w.document.querySelector('[data-login] input[type=password]').getAttribute('placeholder') == null
    || !/[åäö]/.test(w.document.querySelector('[data-login] input[type=password]').getAttribute('placeholder')), true);
});

test('text som ett skript skriver efteråt översätts, och svenska återställs exakt', async () => {
  const w = sida('index.html', '', 'en');
  await vanta(w);
  const d = w.document;
  const p = d.createElement('p');
  d.body.append(p);
  p.textContent = 'Fel e-post eller lösenord';
  await vanta(w);
  assert.equal(p.textContent, 'Wrong email or password');
  const h1Sv = 'När gåvan landar ser hela LIVE:n det';
  w.VyraLang.set('sv');
  assert.equal(d.querySelector('h1').textContent.replace(/\s+/g, ' ').trim(), h1Sv);
  assert.equal(d.title, 'VYRA — overlays och gåvoeffekter för TikTok LIVE');
  assert.equal(p.textContent, 'Fel e-post eller lösenord');
  w.VyraLang.set('en');
  assert.equal(d.title, 'VYRA — overlays and gift alerts for TikTok LIVE');
  assert.equal(w.localStorage.getItem('vyra-sprak'), 'en');
});

test('mönster: tider i statusraden', async () => {
  const w = sida('status.html', '?lang=en');
  await vanta(w);
  assert.equal(w.VyraLang.t('Senast kontrollerad 12:04 · statusen är inte färsk'), 'Last checked 12:04 · the status is not fresh');
  assert.equal(w.VyraLang.t('Okänd text'), 'Okänd text');
});

// Galleriet ritas av galleri.js: kortens namn och beskrivningar finns inte i HTML:en, så det här
// provet kör skriptet och läser det som faktiskt står på sidan.
test('galleriet på engelska: inga svenska namn eller beskrivningar kvar', async () => {
  const html = las('galleri.html').replace(/<script\b[^>]*src="[^"]*"[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/galleri.html?lang=en', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.HTMLMediaElement.prototype.play = () => Promise.resolve();
  w.HTMLMediaElement.prototype.pause = () => {};
  w.eval(las('vyra-sprak-en.js'));
  w.eval(las('vyra-sprak.js'));
  w.eval(las('galleri.js'));
  await vanta(w);
  const kvar = (synligText(w.document).match(/[^.!?]*[åäöÅÄÖ][^.!?]*/g) || []).map(t => t.trim());
  assert.deepEqual(kvar, [], 'galleriet har svensk text kvar på engelska');
  assert.match(synligText(w.document), /Comic heart/);
  w.close();
});

// 404-sidan är fristående (inga externa skript): den engelska texten står i sidans eget skript och
// följer samma val som resten av sajten.
function felsida(sok = '', lagrat = null) {
  const dom = new JSDOM(las('404.html'), { url: 'http://localhost/finns-inte' + sok, runScripts: 'dangerously',
    beforeParse(w) { if (lagrat) w.localStorage.setItem('vyra-sprak', lagrat); } });
  return dom.window;
}
test('404-sidan: svenska utan val, engelska med ?lang=en eller sparat val', () => {
  const sv = felsida();
  assert.equal(sv.document.querySelector('h1').textContent, 'Sidan finns inte');
  assert.equal(sv.document.documentElement.lang, 'sv');
  for (const w of [felsida('?lang=en'), felsida('', 'en')]) {
    const d = w.document;
    assert.equal(d.documentElement.lang, 'en');
    assert.equal(d.querySelector('h1').textContent, 'Page not found');
    assert.equal(d.title, 'Page not found · VYRA');
    assert.doesNotMatch(synligText(d), /[åäöÅÄÖ]/);
    assert.equal(d.querySelector('nav').getAttribute('aria-label'), 'Continue');
  }
  assert.equal(felsida('?lang=sv', 'en').document.querySelector('h1').textContent, 'Sidan finns inte', '?lang=sv går före det sparade valet');
  assert.doesNotMatch(las('404.html'), /<script\b[^>]*\bsrc=/, '404-sidan laddar inga andra filer');
});
