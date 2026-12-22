// TIKTOK-LAGRET (David 2026-12-22).
//
// VARFÖR. Studion visar en tom 9:16-duk, men tittarna ser sändningen med TikToks eget gränssnitt
// ovanpå. Lagret visar de ytorna, så att streamern ser vad som kan hamna under dem.
//
// EN GUIDE, INGET TVÅNG. Rekommenderade platser ligger som svaga, namngivna rutor BAKOM widgetarna.
// Davids ord: "platsen vi rekommenderar kan vara i bakgrunden som en guide men inte måste". Ingen
// widget markeras som fel, ingen knapp flyttar den och ingen rad säger till: en tidigare version
// hade "Flytta hit" och "Placera rätt", och det kändes som ett tvång. Platserna är Davids egna:
// topplistan (som växlar mellan hjärtan och mynt) till vänster, Top Gift till höger, Top Streak
// under den och likemålet längst ned till höger, bredvid kommentarerna.
//
// YTORNA ÄR TTLIVES EGNA TAL, lästa i deras studio 2026-12-22 (ritningen är 900 × 1600): profilraden
// ned till 192, kommentarerna 992–1448 från 81 till 541, raden längst ned från 1448, och 81 på var
// sida som telefoner med annan form skär bort. Bara Mobil 9:16.
//
// ALDRIG I SÄNDNINGEN. Lagret och guiden finns bara i editorn (.editor-shell, och inte när sidan är
// overlay-utdata).
(function (root) {
  'use strict';

  var ZONER = [
    { id: 'topp', namn: 'Profil, tittare och topplistor', x: 0, y: 0, b: 1, h: 0.12 },
    { id: 'kant-v', namn: 'Skärs av i vissa telefoner', x: 0, y: 0.12, b: 0.09, h: 0.785 },
    { id: 'kant-h', namn: 'Skärs av i vissa telefoner', x: 0.91, y: 0.12, b: 0.09, h: 0.785 },
    { id: 'kommentarer', namn: 'Kommentarer', x: 0.09, y: 0.62, b: 0.511, h: 0.285 },
    { id: 'botten', namn: 'Kommentarsfält och gåvoknapp', x: 0, y: 0.905, b: 1, h: 0.095 }
  ];
  var GUIDE = [
    { id: 'topplista', namn: 'Top Like + Top Coins', x: 0.10, y: 0.13, b: 0.38, h: 0.40 },
    { id: 'toppgava', namn: 'Top Gift', x: 0.63, y: 0.13, b: 0.27, h: 0.27 },
    { id: 'streak', namn: 'Top Streak', x: 0.63, y: 0.41, b: 0.27, h: 0.15 },
    { id: 'likemal', namn: 'Likemål', x: 0.63, y: 0.63, b: 0.27, h: 0.26 }
  ];
  var NYCKEL = 'vyra-editor-tiktok-lager';

  function zonerI(duk) {
    return ZONER.map(function (z) {
      return { id: z.id, namn: z.namn, x: z.x * duk.bredd, y: z.y * duk.hojd, b: z.b * duk.bredd, h: z.h * duk.hojd };
    });
  }

  var api = { ZONER: ZONER, GUIDE: GUIDE, zonerI: zonerI };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.VyraTikTokLager = api;
  if (typeof document === 'undefined') return;

  var t = function (s) { return root.VyraLang && typeof root.VyraLang.t === 'function' ? root.VyraLang.t(s) : s; };
  function lasPa() { try { return localStorage.getItem(NYCKEL) !== 'false'; } catch (e) { return true; } }
  var pa = lasPa();

  function iEditorn() {
    return !document.documentElement.classList.contains('overlay-output') &&
      typeof view !== 'undefined' && view === 'editor';
  }
  function duken() { return document.querySelector('.editor-shell .canvas'); }
  function mobil(c) { return !c || (c.dataset.layoutFormat || 'mobile') === 'mobile'; }
  function lage(r) {
    return 'left:' + (r.x * 100) + '%;top:' + (r.y * 100) + '%;width:' + (r.b * 100) + '%;height:' + (r.h * 100) + '%';
  }
  // Ett lager med namngivna rutor: TikToks ytor ovanpå widgetarna, guiden bakom dem.
  function rita(c, attribut, klass, rutor, forst) {
    var lager = c.querySelector(':scope > [' + attribut + ']');
    if (!lager) {
      lager = document.createElement('div');
      lager.className = klass;
      lager.setAttribute(attribut, '');
      lager.setAttribute('aria-hidden', 'true');
      lager.innerHTML = rutor.map(function (r) {
        return '<div class="' + klass + '-ruta ' + klass + '-' + r.id + '" style="' + lage(r) + '"><span></span></div>';
      }).join('');
      if (forst) c.prepend(lager); else c.append(lager);
    }
    lager.querySelectorAll('span').forEach(function (s, i) {
      var text = t(rutor[i].namn);
      if (s.textContent !== text) s.textContent = text;
    });
  }

  function uppdatera() {
    var c = duken();
    monteraVaxel(c);
    if (!c || !iEditorn()) return;
    if (!pa || !mobil(c)) {
      c.querySelectorAll(':scope > [data-tiktok-lager], :scope > [data-tiktok-guide]').forEach(function (n) { n.remove(); });
      return;
    }
    rita(c, 'data-tiktok-guide', 'tiktok-guide', GUIDE, true);
    rita(c, 'data-tiktok-lager', 'tiktok-zon', ZONER, false);
  }

  var IKON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/>' +
    '<path d="M9 6.5h6M9 15.5h4M9 18h3"/></svg>';

  var SMAL_RAD = 450;  // px: verktygsraden är 364 vid 1024 och 510 vid 1280
  function placeraVaxel(plats, box) {
    var rad = box.parentNode;
    if (!rad || !plats) return;
    if (rad.clientWidth && rad.clientWidth < SMAL_RAD) { if (plats.parentNode !== box) box.append(plats); }
    else if (plats.parentNode !== rad || plats.nextElementSibling !== box) rad.insertBefore(plats, box);
  }

  function monteraVaxel(c) {
    // PLATSEN FÖLJER VERKTYGSRADENS BREDD (slutgranskning N-C-003: högst två rader vid 1280 och
    // 1440, tre vid 1024). Bred rad: efter Bakgrund och Testevent — i zoomrutan bröt den raden till
    // tre vid 1280. Smal rad (1024): i zoomrutan, som där står ensam på sin rad med plats över.
    var box = document.querySelector('.editor-shell .editor-toolbar [data-vy-kontroll]');
    if (!box) return;
    var knapp = document.querySelector('.editor-shell .editor-toolbar [data-tiktok-vaxel]');
    if (!knapp) {
      knapp = document.createElement('button');
      knapp.type = 'button';
      knapp.className = 'tiktok-vaxel';
      knapp.setAttribute('data-tiktok-vaxel', '');
      knapp.innerHTML = IKON;
      knapp.onclick = function () {
        pa = !pa;
        try { localStorage.setItem(NYCKEL, String(pa)); } catch (e) {}
        uppdatera();
      };
      var plats = document.createElement('span');
      plats.className = 'tiktok-vaxel-plats';
      plats.append(knapp);
    }
    placeraVaxel(knapp.parentNode, box);
    var ok = mobil(c);
    knapp.disabled = !ok;
    knapp.setAttribute('aria-pressed', String(pa && ok));
    knapp.classList.toggle('av', !pa || !ok);
    var titel = !ok ? t('TikTok-lagret finns för Mobil 9:16')
      : pa ? t('Dölj TikToks knappar och kommentarer') : t('Visa TikToks knappar och kommentarer');
    if (knapp.title !== titel) knapp.title = titel;
    knapp.setAttribute('aria-label', titel);
  }

  // Efter varje render (noderna byts ut) och efter observerarna som sätter formatet.
  var koad = false;
  function senare() {
    if (koad) return;
    koad = true;
    setTimeout(function () { koad = false; try { uppdatera(); } catch (e) {} }, 0);
  }
  if (typeof root.render === 'function') {
    var forra = root.render;
    root.render = function () { var r = forra.apply(this, arguments); senare(); return r; };
  }
  root.addEventListener('vyra:layout-format', senare);
  // Verktygsraden bryts om när fönstret ändrar bredd: knappen följer med (se placeraVaxel).
  root.addEventListener('resize', function () {
    var box = document.querySelector('.editor-shell .editor-toolbar [data-vy-kontroll]');
    var k = document.querySelector('.editor-shell .editor-toolbar [data-tiktok-vaxel]');
    if (box && k) placeraVaxel(k.parentNode, box);
  });
  var vy = document.getElementById('view');
  if (vy) new MutationObserver(function () { if (!document.querySelector('.editor-toolbar [data-tiktok-vaxel]')) senare(); })
    .observe(vy, { childList: true, subtree: true });

  root.VyraTikTokLager.uppdatera = uppdatera;
})(typeof window !== 'undefined' ? window : globalThis);
