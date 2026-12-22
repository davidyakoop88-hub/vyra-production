// TIKTOK-LAGRET OCH "PLACERA RÄTT" (David 2026-12-22).
//
// VARFÖR. Studion visar en tom 9:16-duk, men tittarna ser sändningen med TikToks eget gränssnitt
// ovanpå: profilraden och tittarna överst, gåvobanderoller och kommentarer längst ned till vänster,
// kommentarsfältet och gåvoknappen allra längst ned. En widget kunde se perfekt ut i studion och
// ändå ligga under kommentarerna i LIVE. TTLive löser det med fasta platser per widget. Davids val
// sedan 2026-09-26 är fri placering ("att man stoppar widget flytta vart man vill är problem"), så
// här stoppas ingenting: lagret VISAR vad som skyms, och förslaget är bara ett förslag.
//
// FÖRSLAGET ÄR NÄRMASTE FRIA PLATS, INTE EN FAST PLATS. För varje widget som skyms letas den plats
// upp som ligger närmast där streamern själv lade den, utan att röra TikToks ytor eller en annan
// widget. Den egna kompositionen står alltså kvar så långt det går. Får widgeten inte plats någon
// stans (för stor) föreslås platsen där minst av den skyms, och förslaget säger det.
//
// YTORNA ÄR UPPSKATTADE ur TikTok LIVE i telefonen (stående 1080 × 1920), som andelar av duken så
// att de gäller i alla upplösningar. De är inte uppmätta pixel för pixel och TikTok flyttar saker
// mellan versioner — justera ZONER här om något sitter fel. Bara Mobil 9:16: i Dator 16:9 ser
// tittaren bilden i liggande läge där gränssnittet ligger annorlunda.
//
// ALDRIG I SÄNDNINGEN. Lagret och förslagen finns bara i editorn (.editor-shell, och inte när
// sidan är overlay-utdata), samma regel som widget-grans.js markering.
(function (root) {
  'use strict';

  var ZONER = [
    { id: 'topp', namn: 'Profil, tittare och topplistor', x: 0, y: 0, b: 1, h: 0.13 },
    { id: 'gavor', namn: 'Gåvobanderoller', x: 0, y: 0.50, b: 0.62, h: 0.10 },
    { id: 'kommentarer', namn: 'Kommentarer', x: 0, y: 0.60, b: 0.72, h: 0.30 },
    { id: 'botten', namn: 'Kommentarsfält och gåvoknapp', x: 0, y: 0.90, b: 1, h: 0.10 }
  ];
  var STEG = 8;             // samma rutnät som snappen
  var MARGINAL = 4;         // luft mellan en flyttad widget och det den undviker
  var HELSKARM = 0.7;       // täcker en widget så här mycket av duken är den en effekt, inte en ruta
  var NYCKEL = 'vyra-editor-tiktok-lager';

  function zonerI(duk) {
    return ZONER.map(function (z) {
      return { id: z.id, namn: z.namn, x: z.x * duk.bredd, y: z.y * duk.hojd, b: z.b * duk.bredd, h: z.h * duk.hojd };
    });
  }

  function overlapp(a, b) {
    var bx = Math.min(a.x + a.b, b.x + b.b) - Math.max(a.x, b.x);
    var by = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return bx > 0 && by > 0 ? bx * by : 0;
  }

  function utvidga(r, m) { return { x: r.x - m, y: r.y - m, b: r.b + 2 * m, h: r.h + 2 * m }; }

  // Vilka TikTok-ytor en ruta hamnar under.
  function skymsAv(ruta, duk) {
    return zonerI(duk).filter(function (z) { return overlapp(ruta, z) > 0; });
  }

  function arHelskarm(ruta, duk) { return ruta.b * ruta.h >= HELSKARM * duk.bredd * duk.hojd; }

  // REN RÄKNING, provas utan DOM. `widgetar` är [{id, x, y, b, h}] i dukens pixlar (det som syns).
  // Svarar med ett förslag per widget som skyms: {id, x, y, skyms: [zonnamn], trangt}.
  function forslag(widgetar, duk) {
    var zoner = zonerI(duk), ut = [];
    var skymda = [], hinder = [];
    widgetar.forEach(function (w) {
      if (!(w.b > 0 && w.h > 0) || arHelskarm(w, duk)) return;
      var traff = zoner.filter(function (z) { return overlapp(w, z) > 0; });
      if (traff.length) skymda.push({ w: w, traff: traff }); else hinder.push(w);
    });
    // Bästa platsen för en widget, givet de hinder som finns just nu.
    function bastaPlats(w) {
      var bast = null;
      var maxX = Math.max(0, duk.bredd - w.b), maxY = Math.max(0, duk.hojd - w.h);
      for (var y = 0; y <= maxY + 0.01; y += STEG) {
        for (var x = 0; x <= maxX + 0.01; x += STEG) {
          var r = { x: Math.min(x, maxX), y: Math.min(y, maxY), b: w.b, h: w.h };
          var stra = 0;
          for (var i = 0; i < zoner.length; i++) stra += overlapp(r, zoner[i]);
          for (var j = 0; j < hinder.length; j++) stra += overlapp(r, utvidga(hinder[j], MARGINAL));
          // Skymd yta väger alltid tyngre än avståndet: en fri plats långt bort slår en nära som skyms.
          var poang = stra * 1e6 + Math.hypot(r.x - w.x, r.y - w.y);
          if (!bast || poang < bast.poang) bast = { x: r.x, y: r.y, poang: poang, stra: stra };
        }
      }
      return bast;
    }
    function skymd(r) { var n = 0; for (var k = 0; k < zoner.length; k++) n += overlapp(r, zoner[k]); return n; }
    function namnFor(s) { return s.traff.map(function (z) { return z.namn; }); }

    // FÖRSTA VARVET: de som inte får plats någonstans står kvar. De blir hinder innan någon annan
    // flyttas, annars kunde en flyttad widget hamna rakt ovanpå en som inte går att flytta.
    // "Ingen plats" = bästa platsen skyms nästan lika mycket som den nuvarande; att flytta den vore oro.
    var flyttas = [];
    skymda.forEach(function (s) {
      var b = bastaPlats(s.w);
      if (b && b.stra > 0 && b.stra > skymd(s.w) * 0.6) {
        hinder.push(s.w);
        ut.push({ id: s.w.id, x: s.w.x, y: s.w.y, skyms: namnFor(s), trangt: true, ingenPlats: true });
      } else flyttas.push(s);
    });
    // ANDRA VARVET, störst först: den stora har minst val, den lilla får plats i det som blir över.
    flyttas.sort(function (a, b) { return b.w.b * b.w.h - a.w.b * a.w.h; });
    flyttas.forEach(function (s) {
      var w = s.w, bast = bastaPlats(w);
      if (!bast) return;
      var fx = Math.round(bast.x), fy = Math.round(bast.y);
      hinder.push({ id: w.id, x: fx, y: fy, b: w.b, h: w.h });
      ut.push({ id: w.id, x: fx, y: fy, skyms: namnFor(s), trangt: bast.stra > 0 });
    });
    return ut;
  }

  var api = { ZONER: ZONER, zonerI: zonerI, overlapp: overlapp, skymsAv: skymsAv, forslag: forslag, arHelskarm: arHelskarm };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.VyraTikTokLager = api;
  if (typeof document === 'undefined') return;

  // ---- I STUDION ------------------------------------------------------------------------------
  var t = function (s) { return root.VyraLang && typeof root.VyraLang.t === 'function' ? root.VyraLang.t(s) : s; };
  function lasPa() { try { return localStorage.getItem(NYCKEL) !== 'false'; } catch (e) { return true; } }
  var pa = lasPa();

  function iEditorn() {
    return !document.documentElement.classList.contains('overlay-output') &&
      typeof view !== 'undefined' && view === 'editor';
  }
  function duken() { return document.querySelector('.editor-shell .canvas'); }
  function mobil(c) { return !c || (c.dataset.layoutFormat || 'mobile') === 'mobile'; }
  function dukmatt() {
    var G = root.VyraGrans;
    return G && typeof G.duken === 'function' ? G.duken() : { bredd: 432, hojd: 768 };
  }
  function skala(el) {
    var G = root.VyraGrans;
    return G && typeof G.skalanFor === 'function' ? G.skalanFor(el) : 1;
  }

  // Vad som SYNS av varje widget, i dukens pixlar. `zoom` skalar både läget och storleken
  // (se widget-grans.js skalanFor), så båda multipliceras med den.
  function matWidgetar() {
    var ut = [];
    document.querySelectorAll('.editor-shell .canvas .widget[data-id]').forEach(function (el) {
      var z = skala(el), x = parseFloat(el.style.left), y = parseFloat(el.style.top);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !el.offsetWidth) return;
      ut.push({ id: el.dataset.id, x: x * z, y: y * z, b: el.offsetWidth * z, h: el.offsetHeight * z, z: z });
    });
    return ut;
  }

  function ritaLager(c) {
    var lager = c.querySelector(':scope > [data-tiktok-lager]');
    if (!lager) {
      lager = document.createElement('div');
      lager.className = 'tiktok-lager';
      lager.setAttribute('data-tiktok-lager', '');
      lager.setAttribute('aria-hidden', 'true');
      lager.innerHTML = ZONER.map(function (z) {
        return '<div class="tiktok-zon tiktok-zon-' + z.id + '" style="left:' + (z.x * 100) + '%;top:' + (z.y * 100) +
          '%;width:' + (z.b * 100) + '%;height:' + (z.h * 100) + '%"><span></span></div>';
      }).join('');
      c.append(lager);
    }
    lager.querySelectorAll('.tiktok-zon').forEach(function (n, i) {
      var text = t(ZONER[i].namn);
      var s = n.querySelector('span');
      if (s.textContent !== text) s.textContent = text;
    });
    return lager;
  }

  var senaste = [];

  function tillamp(lista) {
    if (typeof state === 'undefined' || !Array.isArray(state.widgets) || !lista.length) return 0;
    var mat = {};
    matWidgetar().forEach(function (m) { mat[m.id] = m; });
    var n = 0;
    lista.forEach(function (f) {
      if (f.ingenPlats) return;
      var w = state.widgets.filter(function (x) { return x.id === f.id; })[0];
      var m = mat[f.id];
      if (!w || !m) return;
      w.x = Math.round(f.x / m.z);
      w.y = Math.round(f.y / m.z);
      n++;
    });
    if (n && typeof save === 'function') save();       // save() noterar i VyraHistorik: Ångra fungerar
    if (n && typeof render === 'function') render();
    return n;
  }

  function stada(c) {
    document.querySelectorAll('[data-tiktok-forslag],[data-tiktok-rad],[data-tiktok-skymd]').forEach(function (n) { n.remove(); });
    document.querySelectorAll('.editor-shell .canvas .widget[data-skyms-av-tiktok]').forEach(function (n) {
      delete n.dataset.skymsAvTiktok;
    });
    if (c && !pa) { var l = c.querySelector(':scope > [data-tiktok-lager]'); if (l) l.remove(); }
  }

  function uppdatera() {
    var c = duken();
    monteraVaxel(c);
    if (!c || !iEditorn()) { senaste = []; return; }
    stada(c);
    if (!pa || !mobil(c)) {
      var l = c.querySelector(':scope > [data-tiktok-lager]');
      if (l) l.remove();
      senaste = [];
      return;
    }
    ritaLager(c);
    senaste = forslag(matWidgetar(), dukmatt());
    senaste.forEach(function (f) {
      var el = c.querySelector('.widget[data-id="' + CSS.escape(f.id) + '"]');
      if (el) el.dataset.skymsAvTiktok = '1';
      var m = matWidgetar().filter(function (x) { return x.id === f.id; })[0];
      if (!m) return;
      // Ramen runt den som skyms ritas i lagret, inte på widgeten: widgetens egen outline bär
      // redan markeringen för "sticker ut" (widget-grans.js) och den får inte skrivas över.
      var ram = document.createElement('div');
      ram.className = 'tiktok-skymd';
      ram.setAttribute('data-tiktok-skymd', f.id);
      ram.style.left = m.x + 'px'; ram.style.top = m.y + 'px';
      ram.style.width = m.b + 'px'; ram.style.height = m.h + 'px';
      c.append(ram);
      if (f.ingenPlats) return;
      // Rutan tar inga klick, bara etiketten gör det: en widget som ligger där förslaget ritas
      // ska fortfarande gå att ta tag i.
      var g = document.createElement('div');
      g.className = 'tiktok-forslag' + (f.trangt ? ' trangt' : '');
      g.setAttribute('data-tiktok-forslag', f.id);
      g.style.left = f.x + 'px'; g.style.top = f.y + 'px';
      g.style.width = m.b + 'px'; g.style.height = m.h + 'px';
      var etikett = f.trangt ? t('Får inte plats helt — här skyms minst') : t('Flytta hit');
      g.innerHTML = '<button type="button"></button>';
      var b = g.querySelector('button');
      b.textContent = etikett;
      b.title = t('Skyms av') + ': ' + f.skyms.map(t).join(', ');
      b.onclick = function (e) { e.stopPropagation(); tillamp([f]); };
      c.append(g);
    });
    rad();
  }

  // Raden flyter längst ned i arbetsytan (sticky). Verktygsraden är full, och en rad ÖVANFÖR duken
  // hade knuffat ned allt och ändrat arbetsytans rullning efter varje render — raden ritas efter
  // att vyra-panelplats.js redan återställt rullningen. Längst ned flyttar den ingenting.
  function rad() {
    var yta = document.querySelector('.editor-shell .workarea');
    if (!yta || !senaste.length) return;
    var flyttbara = senaste.filter(function (f) { return !f.ingenPlats; });
    var fasta = senaste.length - flyttbara.length;
    var r = document.createElement('div');
    r.className = 'tiktok-rad';
    r.setAttribute('data-tiktok-rad', '');
    r.setAttribute('role', 'status');
    var n = senaste.length;
    r.innerHTML = '<p></p>' + (flyttbara.length ? '<button type="button" data-tiktok-placera></button>' : '');
    var text = n + ' ' + t(n === 1 ? 'widget skyms av TikTok i sändningen' : 'widgetar skyms av TikTok i sändningen');
    if (flyttbara.length) text += ' · ' + t('streckade rutor visar förslag');
    if (fasta) text += ' · ' + fasta + ' ' + t(fasta === 1 ? 'får inte plats fritt – gör den mindre' : 'får inte plats fritt – gör dem mindre');
    r.querySelector('p').textContent = text;
    var knapp = r.querySelector('button');
    if (knapp) {
      knapp.textContent = t(flyttbara.length === 1 ? 'Placera rätt' : 'Placera alla rätt');
      knapp.onclick = function () { tillamp(flyttbara); };
    }
    yta.append(r);
  }

  var IKON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/>' +
    '<path d="M9 6.5h6M9 15.5h4M9 18h3"/></svg>';

  function monteraVaxel(c) {
    var box = document.querySelector('[data-vy-kontroll]');
    if (!box) return;
    var knapp = box.querySelector('[data-tiktok-vaxel]');
    if (!knapp) {
      knapp = document.createElement('button');
      knapp.type = 'button';
      knapp.className = 'snapp-vaxel tiktok-vaxel';
      knapp.setAttribute('data-tiktok-vaxel', '');
      knapp.innerHTML = IKON;
      knapp.onclick = function () {
        pa = !pa;
        try { localStorage.setItem(NYCKEL, String(pa)); } catch (e) {}
        uppdatera();
      };
      box.append(knapp);
    }
    var ok = mobil(c);
    knapp.disabled = !ok;
    knapp.setAttribute('aria-pressed', String(pa && ok));
    knapp.classList.toggle('av', !pa || !ok);
    var titel = !ok ? t('TikTok-lagret finns för Mobil 9:16')
      : pa ? t('Dölj TikToks knappar och kommentarer') : t('Visa TikToks knappar och kommentarer');
    if (knapp.title !== titel) knapp.title = titel;
    knapp.setAttribute('aria-label', titel);
  }

  // Efter varje render (noderna byts ut) och efter observerarna som sätter formatet, samma skäl
  // som efterObservers i widget-grans.js.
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
  // Draget flyttar noden utan render: räkna om när det släpps.
  document.addEventListener('pointerup', function (e) {
    if (e.target && e.target.closest && e.target.closest('.editor-shell .canvas')) setTimeout(senare, 50);
  }, true);
  var vy = document.getElementById('view');
  if (vy) new MutationObserver(function () { if (!document.querySelector('[data-tiktok-vaxel]')) senare(); })
    .observe(vy, { childList: true, subtree: true });

  root.VyraTikTokLager.uppdatera = uppdatera;
  root.VyraTikTokLager.tillamp = tillamp;
  root.VyraTikTokLager.aktuella = function () { return senaste.slice(); };
})(typeof window !== 'undefined' ? window : globalThis);
