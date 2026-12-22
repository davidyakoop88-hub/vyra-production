// TIKTOK-LAGRET OCH "PLACERA RÄTT" (David 2026-12-22).
//
// VARFÖR. Studion visar en tom 9:16-duk, men tittarna ser sändningen med TikToks eget gränssnitt
// ovanpå: profilraden och tittarna överst, gåvobanderoller och kommentarer längst ned till vänster,
// kommentarsfältet och gåvoknappen allra längst ned. En widget kunde se perfekt ut i studion och
// ändå ligga under kommentarerna i LIVE. TTLive löser det med fasta platser per widget. Davids val
// sedan 2026-09-26 är fri placering ("att man stoppar widget flytta vart man vill är problem"), så
// här stoppas ingenting: lagret VISAR vad som skyms, och förslaget är bara ett förslag.
//
// SOM TTLIVE (David 2026-12-22: "placera inte allt över allt … tänk på hur ttlive har placerat
// dem, så gör vi samma"). TTLive visar sina widgetar i en telefonram (ttlive.app/widgetkarten.php
// och "Phone view" på ttlive.app, hämtade 2026-12-22) och varje sorts widget har sin plats:
//   - topplistorna (Most Popular) uppe till vänster, direkt under profilraden
//   - Top Gift uppe till höger
//   - Battle Board och MVP uppe i mitten
//   - Goal och Daily Goals längs högerkanten
//   - Like Hearts i högra spalten ned mot botten, bredvid kommentarerna
//   - aviseringar (Interaction, Level Up) i mitten
// Samma platser används här. Förslaget för en widget som skyms är dess plats enligt listan
// (HEMMA), och är den upptagen den närmaste fria. En widget som inte får plats någonstans står
// kvar och raden säger det — den packas aldrig in någon annanstans.
//
// YTORNA ÄR UPPMÄTTA ur TTLives telefonvy, som andelar av duken: profilraden de översta 12 %,
// kommentarerna 61–91 % från 9 % in till 58 % av bredden, raden längst ned från 91 %, och 9 % på
// var sida som TTLive streckar som "Cut off on phones (edge)" — telefoner med annan form skär bort
// kanterna. Bara Mobil 9:16: i Dator 16:9 ligger tittarens gränssnitt annorlunda.
//
// ALDRIG I SÄNDNINGEN. Lagret och förslagen finns bara i editorn (.editor-shell, och inte när
// sidan är overlay-utdata), samma regel som widget-grans.js markering.
(function (root) {
  'use strict';

  var ZONER = [
    { id: 'topp', namn: 'Profil, tittare och topplistor', x: 0, y: 0, b: 1, h: 0.12 },
    { id: 'kant-v', namn: 'Skärs av i vissa telefoner', x: 0, y: 0.12, b: 0.09, h: 0.79 },
    { id: 'kant-h', namn: 'Skärs av i vissa telefoner', x: 0.91, y: 0.12, b: 0.09, h: 0.79 },
    { id: 'kommentarer', namn: 'Kommentarer', x: 0.09, y: 0.61, b: 0.49, h: 0.30 },
    { id: 'botten', namn: 'Kommentarsfält och gåvoknapp', x: 0, y: 0.91, b: 1, h: 0.09 }
  ];
  // HEMMA: var varje sorts widget hör hemma, som hos TTLive. ax/ay är en punkt på duken (andelar),
  // jx/jy vilken punkt på widgeten som ska ligga där (0 vänster/över, 0.5 mitten, 1 höger/under).
  var SAKER = { v: 0.09, h: 0.91, u: 0.12, n: 0.91 };  // insidan av kanterna, profilraden och botten
  var HEMMA = [
    { namn: 'topplista', ax: SAKER.v, ay: SAKER.u, jx: 0, jy: 0,
      typer: /^template(TopLike|TopCoins|TopPoints|TopStreak|TopShare|TopGifter|PgPodium|LastX|MostPopular)/ },
    { namn: 'toppgava', ax: SAKER.h, ay: SAKER.u, jx: 1, jy: 0, typer: /^template(TopGift|GiftJar)/ },
    { namn: 'battle', ax: 0.5, ay: SAKER.u, jx: 0.5, jy: 0, typer: /^template(Battle|Mvp|Pk)/ },
    { namn: 'mal', ax: SAKER.h, ay: 0.25, jx: 1, jy: 0,
      typer: /^template(HeartGoal|PgGoal|SocialGoal|EnergyBar|GiftCampaign|DailyGoal|Goal)/ },
    { namn: 'hjartan', ax: SAKER.h, ay: SAKER.n, jx: 1, jy: 1, typer: /^template(LikeFountain|HeartCloud|LikeHearts)/ },
    { namn: 'avisering', ax: 0.5, ay: 0.36, jx: 0.5, jy: 0.5,
      typer: /^template(FollowerAlert|FanLevel|GifterLevel|GuardianEmblem|LevelUp|Interaction)/ }
  ];
  function hemFor(typ) {
    for (var i = 0; i < HEMMA.length; i++) if (HEMMA[i].typer.test(String(typ || ''))) return HEMMA[i];
    return null;
  }
  var STEG = 8;             // samma rutnät som snappen
  var MARGINAL = 4;         // luft mellan en flyttad widget och det den undviker
  var TOLERANS = 4;         // så mycket får en widget röra en yta innan den räknas som skymd
  var HELSKARM = 0.7;       // täcker en widget så här mycket av duken är den en effekt, inte en ruta
  var NYCKEL = 'vyra-editor-tiktok-lager';
  // NÅGOT MINDRE FÖR ATT FÅ PLATS, INTE MYCKET. En widget som inte får plats provas i 90 och 80 %. Lägre går vi inte (kvalitetskontrollen 2026-12-22): katalogens text är redan 12 px på
  // duken, 30 px i 1080-bilden — mindre än TikToks egna kommentarer — och i 70 % blev en topplista
  // med fem rader svår att läsa i telefonen. Får den inte plats ändå är svaret en kompaktare design
  // eller färre widgetar, inte en mindre. Bara färdiga kompositioner (klass 'fast') krymps.
  var SKALOR = [1, 0.9, 0.8];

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

  // REN RÄKNING, provas utan DOM. `widgetar` är [{id, typ, x, y, b, h, skalbar}] i dukens pixlar (det som
  // syns). Svarar med ett förslag per widget som skyms: {id, x, y, skala, skyms: [zonnamn], trangt,
  // ingenPlats}. `skala` < 1 betyder att widgeten också ska bli så mycket mindre.
  function forslag(widgetar, duk) {
    var zoner = zonerI(duk), ut = [];
    var skymda = [], hinder = [];
    widgetar.forEach(function (w) {
      if (!(w.b > 0 && w.h > 0) || arHelskarm(w, duk)) return;
      // Några pixlar glöd över kanten är inte "skymd": de synliga rutorna rör sig med animationerna,
      // och utan marginalen bytte en widget mellan skymd och fri för varje ritning.
      var traff = zoner.filter(function (z) { return overlapp(w, utvidga(z, -TOLERANS)) > 0; });
      if (traff.length) skymda.push({ w: w, traff: traff }); else hinder.push(w);
    });
    // Bästa platsen för en widget i en viss storlek, givet de hinder som finns just nu.
    function bastaPlats(w, sk) {
      var bast = null, b = w.b * sk, h = w.h * sk;
      // Målet: widgetens hemmaplats om den sorten har en, annars där streamern själv lade den.
      var hem = hemFor(w.typ);
      var mx = hem ? hem.ax * duk.bredd - hem.jx * b : w.x, my = hem ? hem.ay * duk.hojd - hem.jy * h : w.y;
      var maxX = Math.max(0, duk.bredd - b), maxY = Math.max(0, duk.hojd - h);
      for (var y = 0; y <= maxY + 0.01; y += STEG) {
        for (var x = 0; x <= maxX + 0.01; x += STEG) {
          var r = { x: Math.min(x, maxX), y: Math.min(y, maxY), b: b, h: h };
          var stra = 0;
          for (var i = 0; i < zoner.length; i++) stra += overlapp(r, zoner[i]);
          for (var j = 0; j < hinder.length; j++) stra += overlapp(r, utvidga(hinder[j], MARGINAL));
          // Skymd yta väger alltid tyngre än avståndet: en fri plats långt bort slår en nära som skyms.
          var poang = stra * 1e6 + Math.hypot(r.x - mx, r.y - my);
          if (!bast || poang < bast.poang) bast = { x: r.x, y: r.y, b: b, h: h, poang: poang, stra: stra, skala: sk };
        }
      }
      return bast;
    }
    // Största storleken som får en helt fri plats; annars den minsta, där minst skyms.
    function bastaForslag(w, tak) {
      var skalor = w.skalbar === false ? [1] : SKALOR.filter(function (k) { return k <= (tak || 1); }), sista = null;
      for (var i = 0; i < skalor.length; i++) {
        sista = bastaPlats(w, skalor[i]);
        if (sista && sista.stra === 0) return sista;
      }
      return sista;
    }
    function skymd(r) { var n = 0; for (var k = 0; k < zoner.length; k++) n += overlapp(r, zoner[k]); return n; }
    function namnFor(s) { return s.traff.map(function (z) { return z.namn; }); }

    // FÖRSTA VARVET: de som inte får plats någonstans, ens i minsta storleken, står kvar. De blir
    // hinder innan någon annan flyttas, annars kunde en flyttad widget hamna rakt ovanpå en som inte
    // går att flytta. "Ingen plats" = bästa platsen skyms nästan lika mycket som den nuvarande.
    var flyttas = [];
    skymda.forEach(function (s) {
      var b = bastaForslag(s.w);
      if (b && b.stra > 0 && b.stra > skymd(s.w) * 0.6) {
        hinder.push(s.w);
        ut.push({ id: s.w.id, x: s.w.x, y: s.w.y, skala: 1, skyms: namnFor(s), trangt: true, ingenPlats: true });
      } else flyttas.push(s);
    });
    // ANDRA VARVET, störst först: den stora har minst val, den lilla får plats i det som blir över.
    // TRÄNGT = ALLA LITE MINDRE, INTE NÅGRA MYCKET MINDRE. Varvet körs med ett tak för storleken,
    // 100 % först. Får inte alla en fri plats provas taket 90 och 80 %. Annars fick de första
    // full storlek och de sista blev för små eller fick ingen plats alls — en ojämn layout som inte
    // ser gjord ut. Det största tak där alla får plats vinner; går det inte, det med flest fria.
    flyttas.sort(function (a, b) { return b.w.b * b.w.h - a.w.b * a.w.h; });
    // FÅR DEN INTE EN FRI PLATS STÅR DEN KVAR. Ett "minst skymt" läge ovanpå en annan widget var
    // värre än att lämna den: två widgetar i varandra syns sämre än en under kommentarerna.
    var fasta = hinder.slice(), bastVarv = null;
    // Ett varv med ett givet tak. De som blir kvar står där de står, och då får ingen annan ha
    // landat där: varvet körs om med dem som hinder från början, tills inga nya blir kvar.
    function ettVarv(tak) {
      var kvarId = {}, varv;
      for (var forsok = 0; forsok < 6; forsok++) {
        hinder = fasta.slice();
        flyttas.forEach(function (s) { if (kvarId[s.w.id]) hinder.push(s.w); });
        varv = [];
        var nya = 0;
        flyttas.forEach(function (s) {
          var w = s.w, bast = kvarId[w.id] ? null : bastaForslag(w, tak);
          if (!bast || bast.stra > 0) {
            if (!kvarId[w.id]) { kvarId[w.id] = 1; nya++; }
            varv.push({ id: w.id, x: w.x, y: w.y, skala: 1, skyms: namnFor(s), trangt: true, ingenPlats: true });
            return;
          }
          var fx = Math.round(bast.x), fy = Math.round(bast.y);
          hinder.push({ id: w.id, x: fx, y: fy, b: bast.b, h: bast.h });
          varv.push({ id: w.id, x: fx, y: fy, skala: bast.skala, skyms: namnFor(s), trangt: false });
        });
        if (!nya) break;
      }
      return { kvar: Object.keys(kvarId).length, varv: varv };
    }
    // Full storlek först, sedan 90 och 80 %. Det som vinner: flest fria, sedan störst storlek. Ingen
    // packning: får en widget inte plats står den kvar (David: "placera inte allt över allt").
    SKALOR.forEach(function (tak) {
      if (bastVarv && bastVarv.kvar === 0) return;
      var v = ettVarv(tak);
      if (!bastVarv || v.kvar < bastVarv.kvar) bastVarv = v;
    });
    if (bastVarv) ut = ut.concat(bastVarv.varv);
    return ut;
  }

  var api = { ZONER: ZONER, HEMMA: HEMMA, hemFor: hemFor, SKALOR: SKALOR, zonerI: zonerI, overlapp: overlapp, skymsAv: skymsAv, forslag: forslag, arHelskarm: arHelskarm };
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

  // Vad som SYNS av varje widget, i dukens pixlar. Roten är inte måttet: Top Like har tom luft runt
  // listan, och Top Coins namnruta ritas UTANFÖR sin rot (uppmätt 2026-12-22 med fem widgetar: rotarna
  // krockade inte, men MAYA-rutan låg ovanpå Toppgåva). Därför unionen av barnens rutor som syns,
  // utan handtagen. `ox/oy` är var det synliga börjar i förhållande till rotens läge; den förskjutningen
  // skalas med widgeten när den krymps.
  function synligRuta(el, c, skalaDuk) {
    var cr = c.getBoundingClientRect(), u = null;
    el.querySelectorAll('*').forEach(function (n) {
      if (n.closest('[data-vyra-handle]')) return;
      var r = n.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      var cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'contents') return;
      if (!u) u = { l: r.left, t: r.top, r: r.right, b: r.bottom };
      else { u.l = Math.min(u.l, r.left); u.t = Math.min(u.t, r.top); u.r = Math.max(u.r, r.right); u.b = Math.max(u.b, r.bottom); }
    });
    if (!u) { var rr = el.getBoundingClientRect(); u = { l: rr.left, t: rr.top, r: rr.right, b: rr.bottom }; }
    return { x: (u.l - cr.left - c.clientLeft) / skalaDuk, y: (u.t - cr.top - c.clientTop) / skalaDuk,
      b: (u.r - u.l) / skalaDuk, h: (u.b - u.t) / skalaDuk };
  }

  function matWidgetar() {
    var ut = [], c = duken();
    if (!c) return ut;
    var sd = typeof getEditorCanvasScale === 'function' ? (getEditorCanvasScale() || 1) : 1;
    document.querySelectorAll('.editor-shell .canvas .widget[data-id]').forEach(function (el) {
      var z = skala(el), x = parseFloat(el.style.left), y = parseFloat(el.style.top);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !el.offsetWidth) return;
      var w = typeof state !== 'undefined' && Array.isArray(state.widgets) ? state.widgets.filter(function (x) { return x.id === el.dataset.id; })[0] : null;
      var T = root.VyraTransform;
      var skalbar = !!w && !!T && typeof T.klass === 'function' && T.klass(w) === 'fast';
      var v = synligRuta(el, c, sd);
      ut.push({ id: el.dataset.id, typ: w ? w.type : null, x: v.x, y: v.y, b: v.b, h: v.h, ox: v.x - x * z, oy: v.y - y * z, z: z, skalbar: skalbar });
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
    var valda = lista.filter(function (f) { return !f.ingenPlats; }), n = 0;
    // Först storleken. Krympningen går genom w.widgetScale, samma fält som Storlek-reglaget och
    // hörnhandtagen. Alla widgetar skalar inte läget likadant (de flesta med zoom på roten, några
    // inuti), så läget räknas inte ut i förväg: storleken ritas, sedan mäts var det SYNLIGA hamnade.
    var skalade = false;
    valda.forEach(function (f) {
      var w = state.widgets.filter(function (x) { return x.id === f.id; })[0];
      if (!w || !(f.skala > 0 && f.skala < 1)) return;
      var s0 = Number(w.widgetScale) > 0 ? Number(w.widgetScale) : 1;
      w.widgetScale = Math.round(s0 * f.skala * 1000) / 1000;
      skalade = true;
    });
    if (skalade && typeof render === 'function') render();
    var mat = {};
    matWidgetar().forEach(function (m) { mat[m.id] = m; });
    valda.forEach(function (f) {
      var w = state.widgets.filter(function (x) { return x.id === f.id; })[0], m = mat[f.id];
      if (!w || !m) return;
      // Flytta så att det synliga börjar i f.x/f.y. Hur mycket det synliga rör sig per enhet x mäts
      // i stället för att antas: zoom på roten ger m.z, en widget som skalar inuti flyttas 1:1.
      var x0 = Number(w.x) || 0, y0 = Number(w.y) || 0, per = m.z > 0 ? m.z : 1;
      w.x = Math.round(x0 + (f.x - m.x) / per);
      w.y = Math.round(y0 + (f.y - m.y) / per);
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
      var sk = f.skala > 0 ? f.skala : 1;
      g.style.width = (m.b * sk) + 'px'; g.style.height = (m.h * sk) + 'px';
      var procent = sk < 1 ? ' · ' + Math.round(sk * 100) + ' %' : '';
      var etikett = (f.trangt ? t('Får inte plats helt — här skyms minst') : t('Flytta hit')) + procent;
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
    var mindre = flyttbara.filter(function (f) { return f.skala < 1; }).length;
    if (mindre) text += ' · ' + mindre + ' ' + t(mindre === 1 ? 'blir mindre för att få plats' : 'blir mindre för att få plats');
    if (fasta) text += ' · ' + fasta + ' ' + t(fasta === 1 ? 'får inte plats – välj en mindre design eller dölj den' : 'får inte plats – välj mindre designer eller färre widgetar');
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
  // Verktygsraden bryts om när fönstret ändrar bredd: knappen följer med (se placeraVaxel).
  root.addEventListener('resize', function () {
    var box = document.querySelector('.editor-shell .editor-toolbar [data-vy-kontroll]');
    var k = document.querySelector('.editor-shell .editor-toolbar [data-tiktok-vaxel]');
    if (box && k) placeraVaxel(k.parentNode, box);
  });
  // Draget flyttar noden utan render: räkna om när det släpps.
  document.addEventListener('pointerup', function (e) {
    if (e.target && e.target.closest && e.target.closest('.editor-shell .canvas')) setTimeout(senare, 50);
  }, true);
  var vy = document.getElementById('view');
  if (vy) new MutationObserver(function () { if (!document.querySelector('.editor-toolbar [data-tiktok-vaxel]')) senare(); })
    .observe(vy, { childList: true, subtree: true });

  root.VyraTikTokLager.uppdatera = uppdatera;
  root.VyraTikTokLager.tillamp = tillamp;
  root.VyraTikTokLager.aktuella = function () { return senaste.slice(); };
})(typeof window !== 'undefined' ? window : globalThis);
