// GIFT CAMPAIGN · NEONRADEN (2026-11-29).
//
// Referens: Canva (22eHffkYJThhHFT) och Davids korrigerade spelbara version "Neonraden-TikTok.html".
// Fem mörkblå gåvokort med neonkant och myntvärde. Raden stegar från höger till vänster i en loop:
// var 2,3:e sekund glider korten ett steg (0,5 s), kortet längst till vänster tonar ut och kommer in
// igen längst till höger. Kortet i mitten blir större (×1,14) och får en lysande kant och ett diagonalt
// ljussvep. Gåvobilden ligger FRAMFÖR ramen och ljussvepet och sticker upp ovanför kortet utan att
// klippas — svepet klipps inuti kortet, bilden ligger utanför klippet.
//
// Bilder och myntvärden kommer ur VYRA:s gåvokatalog: gåvan väljs i flikraden (vyra-kampanj-gavoval.js)
// och myntvärdet slås upp i VyraGavokatalog på gåvans namn, som gåvoväljaren gör, med giftCoins<i>
// som reserv. Ytan är genomskinlig och har ingen rubrik.
//
// Widgettypen är templateGiftCampaign med campaignTheme = neonrad.
(function (root) {
  'use strict';
  if (root.VyraKampanjNeonrad) return;

  var MODELL = 'neonrad', NAMN = 'Neonraden';
  var KORT = 5;
  var DW = 554, DH = 152;                       // referensens viewBox
  var MITTER = [55, 166, 277, 388, 499];        // kortens mittpunkter, plats 0–4
  var MITT_Y = 76, AKTIV = 2, STOR = 1.14;
  var UT_X = -62, IN_X = 616;                   // där kortet lämnar och kommer tillbaka
  var STEG_MS = 2300, GLID_MS = 500, ATER_MS = 520;

  function arNeonrad(w) { return !!(w && w.type === 'templateGiftCampaign' && w.campaignTheme === MODELL); }
  function tal(v, f) { v = Number(v); return Number.isFinite(v) ? v : f; }
  function T(v) { var s = String(v == null ? '' : v); return root.VyraSafe ? root.VyraSafe.text(s) : s.replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function U(v) { return root.VyraSafe ? root.VyraSafe.url(String(v || '')) : String(v || ''); }
  function tusental(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

  function katalogen() {
    var K = root.VyraGavokatalog;
    if (K && typeof K.lista === 'function') { try { var l = K.lista(); if (Array.isArray(l)) return l; } catch (e) { /* reserv nedan */ } }
    return [];
  }
  // Myntvärdet: katalogens pris på gåvans namn (samma regel som vyra-kampanj-gavoval.js slot()),
  // annars det som sparades när gåvan valdes.
  function mynt(w, i, namn) {
    var n = String(w['giftMatch' + i] || namn || '').toLowerCase(), lista = katalogen(), hit = null;
    for (var k = 0; n && k < lista.length; k += 1) { if (String(lista[k] && lista[k].name).toLowerCase() === n && Number(lista[k].coins) > 0) { hit = lista[k]; break; } }
    return Math.round((hit && Number(hit.coins)) || Number(w['giftCoins' + i]) || 0);
  }
  function poster(w) {
    var items = typeof root.VyraCampaignItems === 'function' ? root.VyraCampaignItems(w) : [];
    return items.slice(0, KORT).map(function (g, i) { return { namn: g.name, bild: g.image, mynt: mynt(w, i, g.name) }; });
  }

  function plats(i, forsta, n) { return ((i - forsta) % n + n) % n; }
  function transform(p) { return 'translate(' + MITTER[p] + 'px,' + MITT_Y + 'px) scale(' + (p === AKTIV ? STOR : 1) + ')'; }

  var tillstand = new Map();   // nyckel -> vilket kort som står först (längst till vänster)
  function forstaFor(nyckel, n) { var f = tillstand.get(nyckel) || 0; return n ? ((f % n) + n) % n : 0; }

  function kort(p, i, forsta, n) {
    var pl = plats(i, forsta, n), lang = String(p.namn || '').length > 13;
    return '<div class="nr-gava' + (pl === AKTIV ? ' nr-aktiv' : '') + '" data-i="' + i + '" style="transform:' + transform(pl) + '">' +
      '<div class="nr-kort">' +
        '<div class="nr-insida"><i class="nr-svep" aria-hidden="true"></i></div>' +
        '<div class="nr-namn' + (lang ? ' nr-lang' : '') + '">' + T(String(p.namn || '').toUpperCase()) + '</div>' +
        '<div class="nr-mynt"><i aria-hidden="true"></i><b>' + tusental(p.mynt) + '</b></div>' +
        '<i class="nr-fokus" aria-hidden="true"></i>' +
      '</div>' +
      '<img class="nr-bild" src="' + U(p.bild) + '" alt="' + T(p.namn) + '" data-fallback-applied="1" onerror="this.style.visibility=\'hidden\'">' +
      '</div>';
  }
  function html(w) {
    var ps = poster(w), n = ps.length, f = forstaFor(w.id, n);
    var bredd = Math.max(80, tal(w.width, DW)), skala = bredd / DW;
    var vald = typeof selected !== 'undefined' && selected === w.id;
    return '<div class="widget vyra-nr' + (vald ? ' selected' : '') + '" data-id="' + T(w.id) + '" data-gcm="' + MODELL + '" style="left:' + tal(w.x, 0) + 'px;top:' + tal(w.y, 0) +
      'px;width:' + bredd + 'px;height:' + Math.round(DH * skala) + 'px;zoom:' + Math.max(0.1, tal(w.widgetScale, 1)) + ';--nr-glid:' + GLID_MS + 'ms">' +
      '<div class="nr-yta" style="width:' + DW + 'px;height:' + DH + 'px;zoom:' + skala + '">' +
      ps.map(function (p, i) { return kort(p, i, f, n); }).join('') + '</div>' +
      (vald ? '<span class="resize-handle">↘</span>' : '') + '</div>';
  }

  // ---- körning ---------------------------------------------------------------------------------------
  var korningar = new Map();   // nod -> { w, nyckel, timer, ater }
  function widgets() { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets : []; } catch (e) { return []; } }
  function synlig(nod, w) {
    return !w.hidden && nod.isConnected && !(root.document && root.document.hidden) &&
      !nod.closest('.widget-hidden,[hidden],.widget-catalog,.catalog-card') && nod.getClientRects().length > 0;
  }
  // Ett steg, som referensen: kortet längst till vänster glider ut och tonas, de andra flyttar ett steg
  // åt vänster, och efter 0,52 s hoppar det utgångna kortet (utan övergång) till höger om raden och
  // glider in på sista platsen.
  function steg(nod, post) {
    var w = post.w, gavor = nod.querySelectorAll('.nr-gava'), n = gavor.length;
    if (n !== poster(w).length) return false;
    if (n < 2 || !synlig(nod, w)) return true;
    var f = forstaFor(post.nyckel, n), ut = gavor[f];
    ut.style.transform = 'translate(' + UT_X + 'px,' + MITT_Y + 'px) scale(1)';
    ut.style.opacity = '0';
    ut.classList.remove('nr-aktiv');
    f = (f + 1) % n;
    tillstand.set(post.nyckel, f);
    gavor.forEach(function (g, i) {
      if (g === ut) return;
      var p = plats(i, f, n);
      g.style.transform = transform(p);
      // Svepet ska spelas varje gång ett kort blir aktivt: klassen tas bort och sätts igen.
      if (p === AKTIV) { g.classList.remove('nr-aktiv'); void g.offsetWidth; g.classList.add('nr-aktiv'); } else g.classList.remove('nr-aktiv');
    });
    clearTimeout(post.ater);
    post.ater = setTimeout(function () {
      if (!ut.isConnected) return;
      ut.classList.add('nr-hopp');
      ut.style.transform = 'translate(' + IN_X + 'px,' + MITT_Y + 'px) scale(1)';
      void ut.offsetWidth;
      ut.classList.remove('nr-hopp');
      ut.style.opacity = '1';
      ut.style.transform = transform(n - 1);
    }, ATER_MS);
    return true;
  }
  function stoppa(nod) {
    var k = korningar.get(nod);
    if (!k) return;
    clearInterval(k.timer); clearTimeout(k.ater);
    if (k.klon) tillstand.delete(k.nyckel);
    korningar.delete(nod);
  }
  function sync() {
    if (!root.document) return;
    var lista = widgets();
    korningar.forEach(function (k, nod) { if (!nod.isConnected || lista.indexOf(k.w) < 0 || !arNeonrad(k.w)) stoppa(nod); });
    root.document.querySelectorAll('.vyra-nr').forEach(function (nod) {
      if (korningar.has(nod) || nod.dataset.nrVila || nod.closest('.widget-catalog,.catalog-card')) return;
      // ▶ Testa widget ritar en klon med id + suffix (vyra-testspel.js); den stegar med eget läge.
      var id = nod.dataset.id || '', klon = !!nod.dataset.testspelKlon;
      var w = lista.find(function (x) { return x && arNeonrad(x) && (x.id === id || (klon && id.indexOf(x.id) === 0)); });
      if (!w) return;
      if (klon && !tillstand.has(id)) tillstand.set(id, forstaFor(w.id, poster(w).length));
      var post = { w: w, nyckel: id, klon: klon, timer: 0, ater: 0 };
      post.timer = setInterval(function () {
        var kvar = false;
        try { kvar = steg(nod, post); } catch (e) { console.error('[VyraKampanjNeonrad]', e); }
        if (!kvar) stoppa(nod);
      }, STEG_MS);
      korningar.set(nod, post);
    });
  }

  // ---- inkoppling i studio.js-kedjan -----------------------------------------------------------------
  if (typeof wh === 'function') {
    var forraWh = wh;
    wh = function (w) { return arNeonrad(w) ? html(w) : forraWh.apply(this, arguments); };
  }
  // Katalogen: ett eget kort sist i Gift Campaign-sektionen, efter Gåvokarusell och Guldrad.
  function katalog() {
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    var sektion = root.document.querySelector('[data-campaign-template]');
    if (!sektion || sektion.querySelector('[data-nr-katalog]')) return;
    var knapp = root.document.createElement('button'), nyckel = 'catalog:giftcampaign:' + MODELL + ':landscape';
    knapp.dataset.nrKatalog = '1'; knapp.dataset.campaignTheme = MODELL; knapp.dataset.catalogKey = nyckel;
    knapp.innerHTML = '<i>✧</i><span><b>' + NAMN + '</b><small>Fem neonkort · myntvärden</small></span>';
    knapp.onclick = function () {
      var w = root.VyraWidgets.create(nyckel);
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save();
      render();
    };
    sektion.appendChild(knapp);
  }
  if (typeof props === 'function') {
    var forraProps = props;
    props = function () {
      var ut = forraProps.apply(this, arguments), w = typeof liveWidget === 'function' && typeof selected !== 'undefined' ? liveWidget(selected) : null;
      if (!w || w.type !== 'templateGiftCampaign' || typeof ut !== 'string') return ut;
      var ar = arNeonrad(w);
      return ut.replace(/(<select id="campaignTheme">[\s\S]*?)(<\/select>)/, function (_, a, b) {
        if (ar) a = a.replace(/ selected(?=[ >])/g, '');
        return a + '<option value="' + MODELL + '"' + (ar ? ' selected' : '') + '>' + NAMN + '</option>' + b;
      });
    };
  }
  if (typeof bind === 'function') {
    var forraBind = bind;
    bind = function () {
      var r = forraBind.apply(this, arguments);
      try { katalog(); } catch (e) { console.error('[VyraKampanjNeonrad]', e); }
      var w = typeof liveWidget === 'function' && typeof selected !== 'undefined' ? liveWidget(selected) : null, val = root.document.querySelector('#campaignTheme');
      if (w && arNeonrad(w) && val) val.value = MODELL;
      sync();
      return r;
    };
  }
  if (typeof MutationObserver === 'function' && root.document) {
    new MutationObserver(function (poster) {
      if (poster.some(function (r) { return Array.prototype.some.call(r.addedNodes, function (x) { return x.nodeType === 1; }) || Array.prototype.some.call(r.removedNodes, function (x) { return x.nodeType === 1; }); })) sync();
    }).observe(root.document.documentElement, { childList: true, subtree: true });
  }

  root.VyraKampanjNeonrad = {
    MODELL: MODELL, NAMN: NAMN, KORT: KORT, DESIGN: [DW, DH], MITTER: MITTER, STEG_MS: STEG_MS, GLID_MS: GLID_MS,
    arNeonrad: arNeonrad, html: html, mynt: mynt, sync: sync,
    // Stillbild för pixelvakten: klockan stoppas och noden ritas om i utgångsläget (gåva 3 i mitten).
    vila: function (nod) {
      if (!nod) return false;
      nod.dataset.nrVila = '1';
      stoppa(nod);
      var w = widgets().find(function (x) { return x && x.id === nod.dataset.id; });
      if (!w || !arNeonrad(w)) return false;
      tillstand.delete(w.id);
      var tmp = root.document.createElement('div');
      tmp.innerHTML = html(w);
      var ny = tmp.firstChild, yta = nod.querySelector('.nr-yta');
      if (yta && ny) yta.replaceWith(ny.querySelector('.nr-yta'));
      return true;
    },
    forsta: function (id) { return tillstand.has(id) ? tillstand.get(id) : 0; },
    antal: function () { return korningar.size; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
