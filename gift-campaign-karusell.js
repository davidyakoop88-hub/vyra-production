// GIFT CAMPAIGN · GÅVOKARUSELL (2026-11-28).
//
// Figma-referensen "Gift Campaign Playground" (nod 12-280): tre gåvokort framtill med ett större
// mittenkort. Korten vandrar ett steg åt vänster i taget, och de som inte står framtill passerar
// BAKOM på väg runt. Varje steg är 1,8 s paus och 0,8 s övergång. Ytan är genomskinlig och har
// ingen rubrik. Rose, Galaxy och Lion i Figma är bara exempel: korten är kampanjens egna gåvor
// (VyraCampaignItems, valda i flikraden i vyra-kampanj-gavoval.js).
//
// LJUSREFLEXEN är CSS, inte en GIF: ett koniskt ljus som snurrar runt kortets kant, maskat till
// en ring. Färgen är en egen inställning (karusellRing) och påverkar bara reflexen. Ramen har sin
// egen färg (karusellRam). Båda är vanliga färgfält i panelen (vyra-mal-panel.js).
//
// Widgettypen är densamma som övriga Gift Campaigns (templateGiftCampaign). Modellen väljs med
// campaignTheme = karusell. Räknaren skrivs som förut av gift-event-images.js i giftCurrent<i>;
// den här filen läser värdet en gång per steg och ritar mätaren på gåvans eget kort.
(function (root) {
  'use strict';
  if (root.VyraKampanjKarusell) return;

  var MODELL = 'karusell', NAMN = 'Gåvokarusell';
  var DW = 360, DH = 190;                 // designens egna mått, som modellernas DESIGN
  var PAUS_MS = 1800, OVERGANG_MS = 800;  // Figma: 1,8 s paus och 0,8 s övergång
  var RING = '#e9d5ff', RAM = '#b98cff';  // standardfärger, ljuslila reflex och lila ram

  // Platserna runt varvet. d = kortets avstånd från mitten (0 = mittenkortet, -1 = vänster, +1 =
  // höger, ±2 = bakom vid sidorna). Längre bort ligger kortet gömt bakom mitten.
  var PLATS = {
    '0': { x: 0, s: 1, z: 6, o: 1 },
    '1': { x: 104, s: 0.8, z: 4, o: 1 }, '-1': { x: -104, s: 0.8, z: 4, o: 1 },
    '2': { x: 138, s: 0.62, z: 2, o: 0.55 }, '-2': { x: -138, s: 0.62, z: 2, o: 0.55 },
    bakom: { x: 0, s: 0.5, z: 1, o: 0 }
  };

  function arKarusell(w) { return !!(w && w.type === 'templateGiftCampaign' && w.campaignTheme === MODELL); }
  function tal(v, f) { v = Number(v); return Number.isFinite(v) ? v : f; }
  function T(v) { var s = String(v == null ? '' : v); return root.VyraSafe ? root.VyraSafe.text(s) : s.replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function U(v) { return root.VyraSafe ? root.VyraSafe.url(String(v || '')) : String(v || ''); }
  function farg(v, f) { return /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : f; }

  function poster(w) {
    var items = typeof root.VyraCampaignItems === 'function' ? root.VyraCampaignItems(w) : [];
    return items.map(function (g) {
      return { namn: g.name, bild: g.image, nu: Math.max(0, Math.round(tal(g.current, 0))), mal: Math.max(1, Math.round(tal(g.target, 1))) };
    });
  }
  function procent(p) { return Math.min(100, p.nu / p.mal * 100); }

  // Avståndet från mitten, i (-n/2, n/2]. Med ett jämnt antal hamnar det mittemot mitten bakom.
  function avstand(i, aktiv, n) {
    var d = ((i - aktiv) % n + n) % n;
    if (d > n / 2) d -= n;
    return d;
  }
  function platsFor(d, n) {
    if (n === 2 && d === 1) return PLATS['1'];
    if (n % 2 === 0 && Math.abs(d) === n / 2 && n > 2) return PLATS.bakom;
    return PLATS[String(d)] || PLATS.bakom;
  }
  function stil(i, aktiv, n) {
    var p = platsFor(avstand(i, aktiv, n), n);
    return 'transform:translate(-50%,-50%) translateX(' + p.x + 'px) scale(' + p.s + ');z-index:' + p.z + ';opacity:' + p.o;
  }

  // Vilken gåva som står i mitten överlever omritningar (render bygger om noden).
  var tillstand = new Map();
  function aktivFor(nyckel, n) { var a = tillstand.get(nyckel) || 0; return n ? ((a % n) + n) % n : 0; }

  function kort(p, i, aktiv, n) {
    return '<div class="gck-kort' + (i === aktiv ? ' gck-mitt' : '') + '" data-i="' + i + '" style="' + stil(i, aktiv, n) + '">' +
      '<i class="gck-reflex" aria-hidden="true"></i>' +
      '<div class="gck-art"><img src="' + U(p.bild) + '" alt="' + T(p.namn) + '" data-fallback-applied="1" onerror="this.style.visibility=\'hidden\'"></div>' +
      '<div class="gck-namn">' + T(p.namn) + '</div>' +
      '<div class="gck-bar"><i style="width:' + procent(p) + '%"></i></div></div>';
  }

  function html(w) {
    var ps = poster(w), n = ps.length, a = aktivFor(w.id, n);
    var bredd = Math.max(80, tal(w.width, DW)), skala = bredd / DW;
    var vald = typeof selected !== 'undefined' && selected === w.id;
    var farger = '--gck-ring:' + farg(w.karusellRing, RING) + ';--gck-ram:' + farg(w.karusellRam, RAM) +
      ';--gck-overgang:' + OVERGANG_MS + 'ms';
    return '<div class="widget vyra-gck' + (vald ? ' selected' : '') + '" data-id="' + T(w.id) + '" data-gcm="' + MODELL + '" style="left:' + tal(w.x, 0) + 'px;top:' + tal(w.y, 0) +
      'px;width:' + bredd + 'px;height:' + Math.round(DH * skala) + 'px;zoom:' + Math.max(0.1, tal(w.widgetScale, 1)) + ';' + farger + '">' +
      '<div class="gck-yta" style="width:' + DW + 'px;height:' + DH + 'px;zoom:' + skala + '">' +
      ps.map(function (p, i) { return kort(p, i, a, n); }).join('') + '</div>' +
      (vald ? '<span class="resize-handle">↘</span>' : '') + '</div>';
  }

  // ---- körning: ett steg var 2,6 s per synlig widgetnod -------------------------------------------
  var reducerad = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var korningar = new Map();   // nod -> { w, timer }

  function synlig(nod, w) {
    return !w.hidden && nod.isConnected && !(root.document && root.document.hidden) &&
      !nod.closest('.widget-hidden,[hidden],.widget-catalog,.catalog-card') && nod.getClientRects().length > 0;
  }
  function ritaPlatser(nod, w, nyckel) {
    var ps = poster(w), n = ps.length, a = aktivFor(nyckel, n);
    nod.querySelectorAll('.gck-kort').forEach(function (k, i) {
      var fore = Number(k.dataset.d), d = avstand(i, a, n);
      // Ett kort som byter sida går bakom mitten: z-index faller direkt, inte efter övergången.
      if (Number.isFinite(fore) && Math.abs(d - fore) > 1) k.classList.add('gck-runt'); else k.classList.remove('gck-runt');
      k.dataset.d = String(d);
      k.setAttribute('style', stil(i, a, n));
      k.classList.toggle('gck-mitt', i === a);
      var p = ps[i], bar = k.querySelector('.gck-bar i');
      if (p && bar) bar.style.width = procent(p) + '%';
    });
  }
  function steg(nod, w, nyckel) {
    if (!nod.isConnected) return false;
    var n = poster(w).length;
    if (n !== nod.querySelectorAll('.gck-kort').length) return false;   // antal gåvor ändrat: noden ritas om
    if (n > 1 && synlig(nod, w)) {
      tillstand.set(nyckel, (aktivFor(nyckel, n) + 1) % n);
      ritaPlatser(nod, w, nyckel);
    }
    return true;
  }
  function widgets() { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets : []; } catch (e) { return []; } }
  function stoppa(nod) { var k = korningar.get(nod); if (k) { clearInterval(k.timer); clearInterval(k.matare); if (k.klonId) tillstand.delete(k.klonId); korningar.delete(nod); } }
  function skrivMatare(nod, w) {
    var ps = poster(w);
    nod.querySelectorAll('.gck-kort').forEach(function (k, i) {
      var bar = k.querySelector('.gck-bar i'), p = ps[i];
      if (bar && p) { var v = procent(p) + '%'; if (bar.style.width !== v) bar.style.width = v; }
    });
  }
  function sync() {
    if (!root.document) return;
    var lista = widgets();
    korningar.forEach(function (k, nod) { if (!nod.isConnected || lista.indexOf(k.w) < 0 || !arKarusell(k.w)) stoppa(nod); });
    root.document.querySelectorAll('.vyra-gck').forEach(function (nod) {
      if (korningar.has(nod) || nod.dataset.gckVila || nod.closest('.widget-catalog,.catalog-card')) return;
      // ▶ Testa widget ritar en klon med id + suffix (vyra-testspel.js); den roterar som originalet.
      var id = nod.dataset.id || '', klon = !!nod.dataset.testspelKlon;
      var w = lista.find(function (x) { return x && arKarusell(x) && (x.id === id || (klon && id.indexOf(x.id) === 0)); });
      if (!w) return;
      // Klonen ritades från originalets läge; den fortsätter därifrån med ett eget läge.
      if (klon && !tillstand.has(id)) tillstand.set(id, aktivFor(w.id, poster(w).length));
      nod.querySelectorAll('.gck-kort').forEach(function (k, i) { k.dataset.d = String(avstand(i, aktivFor(id, poster(w).length), poster(w).length)); });
      var post = { w: w, timer: 0, matare: 0, klonId: klon ? id : null };
      post.timer = setInterval(function () {
        var kvar = false;
        try { kvar = steg(nod, w, id); } catch (e) { console.error('[VyraKampanjKarusell]', e); }
        if (!kvar) stoppa(nod);
      }, PAUS_MS + OVERGANG_MS);
      // Mätarna följer räknaren (gift-event-images.js skriver giftCurrent<i>) utan att vänta på nästa steg.
      post.matare = setInterval(function () { try { skrivMatare(nod, w); } catch (e) { console.error('[VyraKampanjKarusell]', e); } }, 400);
      korningar.set(nod, post);
    });
  }

  // ---- inkoppling i studio.js-kedjan -----------------------------------------------------------------
  if (typeof wh === 'function') {
    var forraWh = wh;
    wh = function (w) { return arKarusell(w) ? html(w) : forraWh.apply(this, arguments); };
  }
  // Katalogen: ett kort sist i Gift Campaign-sektionen, efter Fokus, Classic och Gåvoflöde.
  function katalog() {
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    var sektion = root.document.querySelector('[data-campaign-template]');
    if (!sektion || sektion.querySelector('[data-gck-katalog]')) return;
    var knapp = root.document.createElement('button'), nyckel = 'catalog:giftcampaign:' + MODELL + ':landscape';
    knapp.dataset.gckKatalog = '1'; knapp.dataset.campaignTheme = MODELL; knapp.dataset.catalogKey = nyckel;
    knapp.innerHTML = '<i>✧</i><span><b>' + NAMN + '</b><small>Tre kort framtill · ljusreflex</small></span>';
    knapp.onclick = function () {
      var w = root.VyraWidgets.create(nyckel);
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save();
      render();
    };
    sektion.appendChild(knapp);
  }
  // Panelens Design-väljare: Aura och modellerna har lagt sina val — karusellen läggs till sist.
  if (typeof props === 'function') {
    var forraProps = props;
    props = function () {
      var ut = forraProps.apply(this, arguments), w = typeof liveWidget === 'function' && typeof selected !== 'undefined' ? liveWidget(selected) : null;
      if (!w || w.type !== 'templateGiftCampaign' || typeof ut !== 'string') return ut;
      var ar = arKarusell(w);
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
      try { katalog(); } catch (e) { console.error('[VyraKampanjKarusell]', e); }
      var w = typeof liveWidget === 'function' && typeof selected !== 'undefined' ? liveWidget(selected) : null, val = root.document.querySelector('#campaignTheme');
      if (w && arKarusell(w) && val) val.value = MODELL;
      sync();
      return r;
    };
  }
  if (typeof MutationObserver === 'function' && root.document) {
    new MutationObserver(function (poster) {
      if (poster.some(function (r) { return Array.prototype.some.call(r.addedNodes, function (x) { return x.nodeType === 1; }) || Array.prototype.some.call(r.removedNodes, function (x) { return x.nodeType === 1; }); })) sync();
    }).observe(root.document.documentElement, { childList: true, subtree: true });
  }

  root.VyraKampanjKarusell = {
    MODELL: MODELL, NAMN: NAMN, DESIGN: [DW, DH], PAUS_MS: PAUS_MS, OVERGANG_MS: OVERGANG_MS, RING: RING, RAM: RAM,
    PLATS: PLATS, arKarusell: arKarusell, html: html, avstand: avstand, sync: sync, reducerad: reducerad,
    // Stillbild för pixelvakten: körningen stoppas och noden ritas om med första gåvan i mitten.
    vila: function (nod) {
      if (!nod) return false;
      nod.dataset.gckVila = '1';
      stoppa(nod);
      var w = widgets().find(function (x) { return x && x.id === nod.dataset.id; });
      if (!w || !arKarusell(w)) return false;
      tillstand.delete(w.id);
      var tmp = root.document.createElement('div');
      tmp.innerHTML = html(w);
      var ny = tmp.firstChild, yta = nod.querySelector('.gck-yta');
      if (yta && ny) yta.replaceWith(ny.querySelector('.gck-yta'));
      return true;
    },
    aktiv: function (id) { return tillstand.has(id) ? tillstand.get(id) : 0; },
    antal: function () { return korningar.size; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
