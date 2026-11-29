// GIFT CAMPAIGN · GULDRAD / GÅVORÄKNARE (2026-11-29).
//
// Figma "Gift Campaign Playground" (prototyp 27-182, redigerbar design 32-122): fem guldkort som står
// still på genomskinlig yta. Varje kort har en riktig gåvobild som sticker upp ovanför kortet, en räknare
// i en mörk pill och en fet text som rullar från höger till vänster i en loop inom kortet.
//
// GÅVORNA OCH RÄKNARNA är kampanjens egna: gåvan väljs i flikraden (vyra-kampanj-gavoval.js) ur VYRA:s
// gåvokatalog, och gift-event-images.js räknar varje gåvohändelse till giftCurrent<i> som för övriga
// Gift Campaigns. Den här filen läser räknarna och skriver om bara det kort vars värde ändrats.
//
// TEXTEN är redigerbar per kort (guldText0–4) och rullar med CSS, inte en GIF. Kortens bakgrund har ett
// gemensamt färgval (guldFarg) som gäller alla fem.
//
// Widgettypen är templateGiftCampaign med campaignTheme = guldrad.
(function (root) {
  'use strict';
  if (root.VyraKampanjGuldrad) return;

  var MODELL = 'guldrad', NAMN = 'Guldrad';
  var KORT = 5;
  var DW = 360, DH = 104;          // designens egna mått: fem kort à 64 px, 8 px mellanrum
  var FARG = '#e0a52c';            // standardguld
  var RULL_S = 6;                  // ett varv för texten

  function arGuldrad(w) { return !!(w && w.type === 'templateGiftCampaign' && w.campaignTheme === MODELL); }
  function tal(v, f) { v = Number(v); return Number.isFinite(v) ? v : f; }
  function T(v) { var s = String(v == null ? '' : v); return root.VyraSafe ? root.VyraSafe.text(s) : s.replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function U(v) { return root.VyraSafe ? root.VyraSafe.url(String(v || '')) : String(v || ''); }
  function farg(v) { return /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : FARG; }

  function poster(w) {
    var items = typeof root.VyraCampaignItems === 'function' ? root.VyraCampaignItems(w) : [];
    return items.slice(0, KORT).map(function (g) { return { namn: g.name, bild: g.image, nu: Math.max(0, Math.round(tal(g.current, 0))) }; });
  }
  // Kortets text: det användaren skrivit, annars gåvans namn. Tomt fält = gåvans namn.
  function text(w, i, p) {
    var t = w && w['guldText' + i];
    t = typeof t === 'string' ? t.trim() : '';
    return t || String(p && p.namn || '').toUpperCase();
  }

  function kort(w, p, i) {
    return '<div class="gld-kort" data-i="' + i + '">' +
      '<div class="gld-art"><img src="' + U(p.bild) + '" alt="' + T(p.namn) + '" data-fallback-applied="1" onerror="this.style.visibility=\'hidden\'"></div>' +
      '<div class="gld-num" data-nu="' + p.nu + '">' + p.nu + '</div>' +
      '<div class="gld-text"><span>' + T(text(w, i, p)) + '</span></div></div>';
  }
  function html(w) {
    var ps = poster(w);
    var bredd = Math.max(80, tal(w.width, DW)), skala = bredd / DW;
    var vald = typeof selected !== 'undefined' && selected === w.id;
    return '<div class="widget vyra-gld' + (vald ? ' selected' : '') + '" data-id="' + T(w.id) + '" data-gcm="' + MODELL + '" style="left:' + tal(w.x, 0) + 'px;top:' + tal(w.y, 0) +
      'px;width:' + bredd + 'px;height:' + Math.round(DH * skala) + 'px;zoom:' + Math.max(0.1, tal(w.widgetScale, 1)) + ';--gld-farg:' + farg(w.guldFarg) + ';--gld-rull:' + RULL_S + 's">' +
      '<div class="gld-yta" style="width:' + DW + 'px;height:' + DH + 'px;zoom:' + skala + '">' +
      ps.map(function (p, i) { return kort(w, p, i); }).join('') + '</div>' +
      (vald ? '<span class="resize-handle">↘</span>' : '') + '</div>';
  }

  // ---- räknarna: läs giftCurrent<i> och skriv om bara det kort som ändrats --------------------------
  var korningar = new Map();   // nod -> { w, timer }
  function widgets() { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets : []; } catch (e) { return []; } }
  function skrivRaknare(nod, w) {
    var ps = poster(w);
    nod.querySelectorAll('.gld-kort').forEach(function (k, i) {
      var num = k.querySelector('.gld-num'), p = ps[i];
      if (!num || !p) return;
      var fore = Number(num.dataset.nu);
      if (fore === p.nu) return;
      num.dataset.nu = String(p.nu);
      num.textContent = String(p.nu);
      if (p.nu > fore) { k.classList.remove('gld-traff'); void k.offsetWidth; k.classList.add('gld-traff'); }
    });
  }
  function stoppa(nod) { var k = korningar.get(nod); if (k) { clearInterval(k.timer); korningar.delete(nod); } }
  function sync() {
    if (!root.document) return;
    var lista = widgets();
    korningar.forEach(function (k, nod) { if (!nod.isConnected || lista.indexOf(k.w) < 0 || !arGuldrad(k.w)) stoppa(nod); });
    root.document.querySelectorAll('.vyra-gld').forEach(function (nod) {
      if (korningar.has(nod) || nod.dataset.gldVila || nod.closest('.widget-catalog,.catalog-card')) return;
      var id = nod.dataset.id || '', klon = !!nod.dataset.testspelKlon;
      var w = lista.find(function (x) { return x && arGuldrad(x) && (x.id === id || (klon && id.indexOf(x.id) === 0)); });
      if (!w) return;
      var post = { w: w, timer: 0 };
      post.timer = setInterval(function () {
        if (!nod.isConnected) { stoppa(nod); return; }
        try { skrivRaknare(nod, w); } catch (e) { console.error('[VyraKampanjGuldrad]', e); }
      }, 250);
      korningar.set(nod, post);
    });
  }

  // ---- inkoppling i studio.js-kedjan -----------------------------------------------------------------
  if (typeof wh === 'function') {
    var forraWh = wh;
    wh = function (w) { return arGuldrad(w) ? html(w) : forraWh.apply(this, arguments); };
  }
  // Katalogen: ett eget kort sist i Gift Campaign-sektionen, bredvid Gåvokarusellen.
  function katalog() {
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    var sektion = root.document.querySelector('[data-campaign-template]');
    if (!sektion || sektion.querySelector('[data-gld-katalog]')) return;
    var knapp = root.document.createElement('button'), nyckel = 'catalog:giftcampaign:' + MODELL + ':landscape';
    knapp.dataset.gldKatalog = '1'; knapp.dataset.campaignTheme = MODELL; knapp.dataset.catalogKey = nyckel;
    knapp.innerHTML = '<i>✧</i><span><b>' + NAMN + '</b><small>Gåvoräknare · fem guldkort</small></span>';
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
      var ar = arGuldrad(w);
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
      try { katalog(); } catch (e) { console.error('[VyraKampanjGuldrad]', e); }
      var w = typeof liveWidget === 'function' && typeof selected !== 'undefined' ? liveWidget(selected) : null, val = root.document.querySelector('#campaignTheme');
      if (w && arGuldrad(w) && val) val.value = MODELL;
      sync();
      return r;
    };
  }
  if (typeof MutationObserver === 'function' && root.document) {
    new MutationObserver(function (poster) {
      if (poster.some(function (r) { return Array.prototype.some.call(r.addedNodes, function (x) { return x.nodeType === 1; }) || Array.prototype.some.call(r.removedNodes, function (x) { return x.nodeType === 1; }); })) sync();
    }).observe(root.document.documentElement, { childList: true, subtree: true });
  }

  root.VyraKampanjGuldrad = {
    MODELL: MODELL, NAMN: NAMN, KORT: KORT, DESIGN: [DW, DH], FARG: FARG, RULL_S: RULL_S,
    arGuldrad: arGuldrad, html: html, text: text, sync: sync,
    // Stillbild för pixelvakten: räknarna stoppas och texten står still i utgångsläget.
    vila: function (nod) {
      if (!nod) return false;
      nod.dataset.gldVila = '1';
      stoppa(nod);
      return true;
    },
    antal: function () { return korningar.size; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
