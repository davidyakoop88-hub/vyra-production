'use strict';
// ENGELSKA STARTSIDAN, en.html (2026-12-21).
//
// Google indexerade bara den svenska startsidan: engelskan var JavaScript på samma adress. en.html
// genereras ur index.html (scripts/engelsk-startsida.js) och har egen kanonisk adress och hreflang.
//
// Kraven:
//   * en.html är aktuell: ändras index.html eller ordlistan utan att sidan genereras om, faller provet,
//   * Google ser engelska utan JavaScript: lang, titel, beskrivning, rubrik och brödtext i själva HTML:en,
//   * kanonisk adress, og:url och hreflang pekar rätt, åt båda hållen, och JSON-LD är giltig engelska,
//   * i webbläsaren förblir en.html engelsk även om svenska är sparat, och väljaren byter SIDA
//     (index.html ↔ en.html) i stället för att översätta på plats,
//   * sitemapen listar sidan.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { generera } = require('../scripts/engelsk-startsida');

const ROOT = path.join(__dirname, '..');
const las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const parse = f => new JSDOM(las(f)).window.document;
const synligText = d => { const c = d.body.cloneNode(true); c.querySelectorAll('script,style,noscript').forEach(n => n.remove()); return c.textContent.replace(/\s+/g, ' '); };

// Sidan körs med språkskripten som i tests/sprak-sv-en.test.js. Navigeringsförsök fångas: jsdom kan
// inte byta sida, men rapporterar försöket som ett "navigation"-fel i den virtuella konsolen.
function sida(fil, lagrat = null) {
  const navigering = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (/navigation/i.test(e.message)) navigering.push(e.message); });
  const html = las(fil).replace(/<script\b[^>]*src="[^"]*"[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/' + fil, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  if (lagrat) w.localStorage.setItem('vyra-sprak', lagrat);
  w.eval(las('vyra-sprak-en.js'));
  w.eval(las('vyra-sprak.js'));
  return { w, navigering };
}
const vanta = w => new Promise(r => w.setTimeout(r, 0));

test('en.html är genererad ur nuvarande index.html och ordlista', async () => {
  assert.equal(las('en.html'), await generera(), 'kör: node scripts/engelsk-startsida.js');
});

test('en.html är engelsk redan i HTML:en, utan JavaScript', () => {
  const d = parse('en.html');
  assert.equal(d.documentElement.lang, 'en');
  assert.equal(d.title, 'VYRA — overlays and gift alerts for TikTok LIVE');
  assert.match(d.querySelector('meta[name=description]').content, /^Gift alerts, leaderboards and goals .*TikTok LIVE/);
  assert.equal(d.querySelector('h1').textContent.replace(/\s+/g, ' ').trim(), 'When the gift lands your whole LIVE sees it');
  assert.deepEqual(synligText(d).match(/[^.!?]*[åäöÅÄÖ][^.!?]*/g) || [], [], 'svensk text kvar');
  for (const m of d.querySelectorAll('meta[name=description], meta[property^="og:"], meta[name^="twitter:"]')) {
    assert.doesNotMatch(m.content, /[åäö]/i, m.outerHTML);
  }
  // Språkväljaren ritas i webbläsaren; den bakas inte in.
  for (const p of d.querySelectorAll('[data-sprakval]')) assert.equal(p.innerHTML, '');
  assert.equal(d.getElementById('vyra-sprak-stil'), null);
});

test('kanonisk adress, og:url och hreflang pekar rätt på båda sidorna', () => {
  const lankar = d => Object.fromEntries([...d.querySelectorAll('link[rel=alternate][hreflang]')].map(l => [l.hreflang, l.href]));
  const forvantat = { sv: 'https://vyralive.app/', en: 'https://vyralive.app/en.html', 'x-default': 'https://vyralive.app/' };
  const sv = parse('index.html'), en = parse('en.html');
  assert.deepEqual(lankar(sv), forvantat);
  assert.deepEqual(lankar(en), forvantat);
  assert.equal(sv.querySelector('link[rel=canonical]').href, 'https://vyralive.app/');
  assert.equal(en.querySelector('link[rel=canonical]').href, 'https://vyralive.app/en.html');
  assert.equal(en.querySelector('meta[property="og:url"]').content, 'https://vyralive.app/en.html');
  assert.equal(en.querySelector('meta[property="og:locale"]').content, 'en_US');
  assert.equal(en.querySelector('meta[property="og:locale:alternate"]').content, 'sv_SE');
  assert.equal(sv.querySelector('meta[property="og:locale"]').content, 'sv_SE');
});

test('JSON-LD på en.html är giltig och engelsk', () => {
  const data = JSON.parse(parse('en.html').querySelector('script[type="application/ld+json"]').textContent);
  assert.equal(data['@type'], 'SoftwareApplication');
  assert.equal(data.url, 'https://vyralive.app/en.html');
  assert.equal(data.inLanguage, 'en');
  assert.doesNotMatch(JSON.stringify(data), /[åäö]/i);
  assert.equal(data.offers.price, '15');
});

test('en.html förblir engelsk i webbläsaren även när svenska är sparat', async () => {
  const { w } = sida('en.html', 'sv');
  await vanta(w);
  assert.equal(w.VyraLang.current(), 'en');
  assert.equal(w.document.documentElement.lang, 'en');
  assert.equal(w.localStorage.getItem('vyra-sprak'), 'en');
  // Text som ett skript skriver efteråt på svenska översätts fortfarande.
  const p = w.document.createElement('p');
  w.document.body.append(p);
  p.textContent = 'Fel e-post eller lösenord';
  await vanta(w);
  assert.equal(p.textContent, 'Wrong email or password');
});

test('väljaren byter sida mellan index.html och en.html i stället för att översätta på plats', async () => {
  const sv = sida('index.html');
  await vanta(sv.w);
  sv.w.document.querySelector('[data-sprakval] button[data-sprak="en"]').click();
  assert.equal(sv.navigering.length, 1, 'EN på svenska startsidan ska gå till en.html');
  assert.equal(sv.w.localStorage.getItem('vyra-sprak'), 'en');
  assert.equal(sv.w.VyraLang.current(), 'sv', 'sidan översätts inte på plats när den byts');

  const en = sida('en.html');
  await vanta(en.w);
  en.w.document.querySelector('[data-sprakval] button[data-sprak="sv"]').click();
  assert.equal(en.navigering.length, 1, 'SV på engelska startsidan ska gå till /');
  assert.equal(en.w.localStorage.getItem('vyra-sprak'), 'sv');

  // En sida utan egen engelsk adress översätter som förut, på plats.
  const g = sida('galleri.html');
  await vanta(g.w);
  g.w.document.querySelector('[data-sprakval] button[data-sprak="en"]').click();
  assert.equal(g.navigering.length, 0);
  assert.equal(g.w.VyraLang.current(), 'en');
});

test('sitemapen listar en.html och robots.txt släpper in den', () => {
  assert.match(las('sitemap.xml'), /<loc>https:\/\/vyralive\.app\/en\.html<\/loc>/);
  assert.doesNotMatch(las('robots.txt'), /Disallow: \/en\.html/);
});
