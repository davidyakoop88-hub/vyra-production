'use strict';
// Framsidan som inloggningssida — Davids beslut 2026-08-19 (skärmbildsskiss): bara översta
// delen av sidan används, inloggningskortet synligt direkt till vänster, sakerna där uppe
// omflyttade och tydliga knappar. Skrivet RÖTT FÖRST.
//
// Inloggningen återanvänder det RIKTIGA kontosystemet (auth-client.js:s endpoints):
// POST /api/auth/login|register → csrfToken, ev. mfaRequired → /api/auth/mfa/challenge.
// Framsidans kort duplicerar inte gaten — det talar samma API och landar i studio.html.
//
// Vakterna nedan håller tre löften:
//   1. Kortet finns och talar rätt API — annars är det en attrapp.
//   2. Sektionerna under vecket är DOLDA men KVAR (agency-prejudikatet: hidden, inte raderade)
//      och [hidden] backas av display:none!important — author-display slår annars attributet
//      (scenbakgrundens uppmätta läxa 2026-08-18).
//   3. studio.html rör aldrig framsidans loginmodul, och de gamla navlänkarna som pekade in i
//      det dolda innehållet är borta.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');

const las = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('framsidan bär inloggningskortet och det talar det riktiga kontosystemet', () => {
  const index = las('index.html');
  assert.match(index, /data-login/, 'inloggningskortet (data-login) saknas på framsidan');
  assert.match(index, /id="loginEmail"[^>]*type="email"/, 'e-postfältet saknas');
  assert.match(index, /id="loginPassword"[^>]*type="password"[^>]*minlength="12"/,
    'lösenordsfältet saknas eller har fel golv — kontosystemets minsta längd är 12');
  assert.match(index, /landing-login\.js\?v=/, 'framsidan laddar aldrig landing-login.js');
  const js = las('landing-login.js');
  assert.match(js, /\/api\/auth\/'\s*\+\s*|\/api\/auth\/(login|register)/,
    'landing-login.js talar inte /api/auth/login|register — då är kortet en attrapp');
  assert.match(js, /\/api\/auth\/mfa\/challenge/,
    'MFA-utmaningen saknas — ett konto med tvåsteg kan aldrig logga in från framsidan');
  assert.match(js, /studio\.html/, 'lyckad inloggning ska landa i studio.html');
  assert.match(js, /X-VYRA-CSRF/, 'CSRF-huvudet saknas — registrering/MFA faller utan det');
});

test('glömt lösenord finns på kortet och talar återställningsflödet', () => {
  // Återställningen är redan byggd (auth-security.js): POST /api/auth/password/request {email}
  // skickar engångslänken, och länken landar i studio.html?reset-password där recover() tar vid.
  // Kortet behöver alltså bara BEGÄRAN — aldrig ett eget resetformulär.
  const index = las('index.html');
  assert.match(index, /data-login-glomt/, 'Glömt lösenord-länken saknas på kortet');
  assert.match(index, /data-login-forgot/, 'glömt-steget (data-login-forgot) saknas i kortet');
  const js = las('landing-login.js');
  assert.match(js, /\/api\/auth\/password\/request/,
    'glömt-steget talar inte /api/auth/password/request — då skickas aldrig länken');
});

test('innehållet under vecket är dolt men kvar, och inga navlänkar pekar in i det', () => {
  const index = las('index.html');
  assert.match(index, /class="product"[^>]*\bhidden\b|id="product"[^>]*\bhidden\b/,
    'produktsektionen ska bära hidden — framsidan är bara översta delen nu');
  assert.match(index, /class="logos"[^>]*\bhidden\b/, 'logosektionen ska bära hidden');
  assert.ok(!/href="#product"/.test(index),
    'Produkt-länken pekar in i dolt innehåll — den skulle scrolla ingenstans');
  const css = las('styles.css');
  assert.match(css, /\[hidden\]\{display:none!important\}/,
    'hidden-attributet saknar display-ryggrad — author-display slår det annars (scenbakgrundens läxa)');
});

test('toppraden och skyltfönstret är borta — texten äger toppen, kortet står under', () => {
  // Davids skiss 2026-08-20 i två steg: först bort med headern, de stora knapparna och
  // OBS-demokortet; sedan (samma kväll) bort med ÄVEN nedladdningsknappen — skrivbordsappen
  // laddas ner EFTER kontoskapandet, inne i Studio ([data-ladda-desktop], egen provsvit som
  // kör mot studio.html direkt). Med noll knappar kvar är startmodalen onåbar och rivs enligt
  // borttagnings-prejudikatet (de sju sektionerna): dolda påståenden kan tändas igen av misstag.
  // Texten äger toppen: rubriken kommer FÖRE inloggningskortet i DOM.
  const index = las('index.html');
  assert.ok(!index.includes('site-header'), 'toppraden ska vara borta');
  assert.ok(!index.includes('obs-demo'), 'OBS-demokortet ska vara borta');
  assert.ok(!index.includes('hero3d') && !index.includes('home-3d.js'),
    'hero-3D:n följer demokortet ut — en osynlig Three.js-scen är bara vikt');
  assert.ok(!index.includes('data-open-start') && !index.includes('startModal'),
    'nedladdningsknappen och startmodalen ska vara HELT borta — nedladdning sker i Studio');
  assert.ok(!index.includes('download-client.js'),
    'download-client.js band redan ingenting på framsidan — utan modalen är den bara vikt');
  assert.ok(index.indexOf('<h1') > -1 && index.indexOf('<h1') < index.indexOf('data-login'),
    'texten äger toppen — rubriken ska komma före inloggningskortet i DOM');
});

test('telefonen kör VYRA:s riktiga widgetar — och den AI-genererade bilden är borta', () => {
  // Davids beslut 2026-12-01 ersätter mobilmockupen från 2026-08-20: telefonen i hjälten är en
  // TikTok LIVE i miniatyr där VYRA:s RIKTIGA widgetar körs (studio.html?overlay=1&demo=1, se
  // vyra-demo-lage.js) — inte en bild av dem. Och: "jag vill inte någon ska se att den är skapad av
  // ai" — den AI-genererade streamerbilden och de svävande gåvorna runt den används inte längre.
  const index = las('index.html');
  assert.match(index, /class="hero-mobil telefon"/, 'telefonen (figure.hero-mobil) saknas');
  assert.match(index, /<iframe[^>]+data-telefon-ram[^>]+data-src="studio\.html\?overlay=1&amp;demo=1"/,
    'telefonen kör inte demoläget — då är widgetarna i den inte VYRA:s riktiga');
  assert.doesNotMatch(index, /<iframe[^>]+data-telefon-ram[^>]+\ssrc=/,
    'ramen ska laddas av landing-telefon.js efter sidan, inte direkt — studion är tung');
  assert.doesNotMatch(index, /vyralive-live-lejon/, 'den AI-genererade bilden står kvar');
  assert.doesNotMatch(index, /class="hero-gava/, 'gåvoringen runt den gamla bilden står kvar');
  // 2026-12-03: ingen provgåva. Telefonen visar en widget i taget när kvällens händelse kommer.
  assert.doesNotMatch(index, /data-telefon-gava-knapp/, 'en provgåva-knapp står kvar');
  assert.doesNotMatch(index, /Prova själv/, '"Prova själv" står kvar');
  assert.match(index, /<script src="landing-telefon\.js\?v=\d{8}-\d+" defer><\/script>/);
  assert.match(index, /<script src="gavovideo\.js\?v=\d{8}-\d+" defer><\/script>/,
    'gåvans egen animation spelas med gavovideo.js — samma spelare som studion');
});

test('telefonen och ljuset står stilla för den som bett om det', () => {
  const css = las('landing-telefon.css'), js = las('landing-telefon.js');
  assert.match(css, /prefers-reduced-motion:reduce\)\{[^@]*\.ljus i[^@]*\.telefon-person\{animation:none\}/,
    'reduced-motion-vakten saknas för ljuset och telefonen');
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /if \(lugn \|\| !hjartan\) return;/, 'hjärtan stiger trots reducerad rörelse');
});

test('studio.html rör aldrig framsidans loginmodul', () => {
  const studio = las('studio.html');
  assert.ok(!studio.includes('landing-login'),
    'studio.html refererar landing-login — gaten (auth-client.js) äger inloggningen där');
});
