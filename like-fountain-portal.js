// LIKE FOUNTAIN · PORTAL — hjärtan som stiger ur en portal NÄR TITTARNA TAPPAR.
//
// Davids mål 2026-09-26: "När folk börjar tappa på skärmen så stiger hjärtan upp — den ska inte
// spela upp som video", och "den ska funka som Top Like". Designen togs fram i Figma (VYRA · Like
// Fountain, "6 · Mål-looken (sparad)"): glashjärtan i V-form ur en glödande portal, en ljusstråle
// och en glitterström i mitten, och en milstolpe där hjärtana samlas till ett stort hjärta som
// poppar.
//
// KÄLLAN ÄR SAMMA SOM TOP LIKES. Likes kommer redan hela vägen TikTok -> bryggan -> servern ->
// live-client.js, som skickar `vyra-live-event` för varje paket (live-client.js ingest()). Top Like
// lyssnar på den (live-leaderboard.js:380), och det gör den här också. Den gamla fontänen gjorde
// det inte: den rörde sig bara om streamern själv byggt en Action + Event för likes.
//
// ETT PAKET, INTE ETT TAPP. TikTok skickar "Sara tappade 12 gånger" som ETT event med `count`
// (tiktok-bridge/normalizer.js likeFields). Ett paket ger därför en skur: fler hjärtan ju fler
// tappar, med ett tak, och en kö som släpper högst ~12 i sekunden så att en våg blir en ström.
//
// HISTORIKEN FÅR INTE SPRUTA. live-leaderboard.js hämtar /api/events vid sidladdning och skickar
// dem genom samma ingest(), alltså genom samma `vyra-live-event`. Ett event äldre än FARSKT_MS
// (serverns `at`) är historik och ignoreras här — annars sprutade varje omladdning hela kvällens
// likes på en gång.
//
// INGA HJÄRTAN PÅ VARANDRA. Hjärtana landar på PLATSER som räknats ut i förväg utan överlapp (V:et,
// nerifrån och upp), och en plats är upptagen tills hjärtat tonat bort. Är alla platser tagna
// väntar hjärtat i kön.
//
// STUDION OCH OBS: samma sida i två lägen. I studion visas en fast förhandsbild när ingen tappar,
// så streamern ser vad widgeten är. I overlay-utgången är den genomskinlig tills någon tappar.
// Förhandsbilden är inline-SVG och byggs av samma platser och samma frö varje gång — pixelvakten
// (tests/visual) fotograferar den via VyraLikePortal.stilla(), se REGI i tests/helpers/katalognycklar.js.
(function (root) {
  'use strict';

  var BAS_B = 432, BAS_H = 768;                 // designens rum; ritas skalat till widgetens box
  var SPETS = 690, TOPP = 40, CX = 216;          // V:et
  var PLATSER = 88, MARG = 6, STORA = 14, BILD_R = 20, STJARN_R = 28;   // STORA: profilbildsplatser, BILD_R: minsta radie för en sådan
  var FARSKT_MS = 15000;
  var HJARTA_CX = 216, HJARTA_CY = 250, HJARTA_S = 10.5;

  var PALETTER = {
    portal: ['#ff4fa3', '#a45cff', '#ff3cd0', '#ffb347', '#4d8dff', '#ff5a7a', '#c86bff'],
    rainbow: ['#ff2f7d', '#ff9d21', '#ffe52b', '#3cff8d', '#35d7ff', '#8957ff'],
    neon: ['#ff38ca', '#8c45ff', '#22e5ff', '#ffffff'],
    fire: ['#ff2d2d', '#ff6b18', '#ffc928', '#fff1a8'],
    ice: ['#24cfff', '#82eeff', '#d9fbff', '#789cff'],
    gold: ['#ff9d16', '#ffc928', '#fff0a3', '#ffffff'],
    aurora: ['#4fd8c4', '#7fe7ff', '#a78bff', '#ffffff'],
    pastel: ['#ffb3d1', '#c9b3ff', '#b3e0ff', '#b3ffd9'],
    mono: ['#ffffff', '#d8d8e0', '#a0a0ac', '#e8e8f0']
  };
  var PALETTNAMN = { portal: 'Rosa & lila', rainbow: 'Regnbåge', neon: 'Neon', fire: 'Eld', ice: 'Is',
    gold: 'Guld', aurora: 'Norrsken', pastel: 'Pastell', mono: 'Enfärgad', custom: 'Egna färger' };
  var RINGAR = ['#b36bff', '#ffb347', '#ff4fa3', '#4d8dff', '#ff7ae0'];
  // HJÄRTMODELLERNA (2026-11-29, Davids testade förhandsvisning): fem sätt att rita samma hjärta. Fältet
  // fountainHeartStyle väljer; ett okänt eller saknat värde (äldre layouter) ger Glansigt glas som förut.
  var MODELLER = { glass: 'Glansigt glas', neon: 'Neonkontur', comic: 'Seriehjärta', split: 'Tvåtonat hjärta', chrome: 'Kromhjärta' };
  var modell = function (w) { var m = w && w.fountainHeartStyle; return Object.prototype.hasOwnProperty.call(MODELLER, m) ? m : 'glass'; };
  // TIO PLATSER (2026-11-29): upp till fem samtidiga tittare får fem breda banor, fler än fem ger tio smalare.
  // Platsen och färgen hör till tittaren medan den är aktiv och lämnas tillbaka när den varit tyst en stund,
  // så en lång sändning inte samlar på sig hundratals tittare som delar banor.
  var TYST_S = 6;

  // ---- REN RÄKNING (provas utan DOM, tests/like-fountain-portal.test.js) ----------------------
  function slump(frö) {
    var s = frö % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  // Platserna i V:et: raka kanter från spetsen, tre av fyra längs armarna så att formen syns, och
  // ingen plats närmare en annan än summan av radierna plus MARG. Sorterade nerifrån och upp.
  // PROFILBILDERNA HAR EGNA PLATSER (2026-10-05). Förut var ingen plats större än r 14,9 medan
  // bubblan ritades med r 15 och 12 px glöd på platser ner till r 11, så den låg alltid på grannarna.
  // De STORA första platserna (r ≈ 22) läggs ut först och är bara till för profilbilder.
  function platser(frö) {
    var rnd = slump(frö || 47), ut = [];
    for (var i = 0; i < PLATSER; i++) {
      var storlek = (i === 0 ? 1.3 : i < STORA ? 0.92 : i % 9 === 0 ? 0.62 : 0.25 + rnd() * 0.35) * 48, r = storlek / 2, ok = false, x = 0, y = 0;
      for (var k = 0; k < 900 && !ok; k++) {
        var t = i < 58 ? 0.06 + rnd() * 0.94 : 0.6 + rnd() * 0.4;
        y = SPETS - (SPETS - TOPP) * t;
        var halv = 10 + 205 * t, inne = rnd() < 0.75 ? 0.62 + rnd() * 0.38 : rnd() * 0.6;
        x = CX + ((i + k) % 2 ? 1 : -1) * halv * inne;
        if (x - r < 4 || x + r > BAS_B - 4 || y - r < 4) continue;
        ok = ut.every(function (p) { return Math.hypot(p.x - x, p.y - y) > p.r + r + MARG; });
      }
      if (ok) ut.push({ x: x, y: y, r: r, s: storlek, farg: i });
    }
    return ut.sort(function (a, b) { return b.y - a.y; });
  }

  // Det stora hjärtat: 46 på konturen, resten inuti. Ett mål per plats i formationen.
  function hjartform(antal, frö) {
    var rnd = slump(frö || 71), mal = [], kontur = Math.min(46, antal);
    var kurva = function (t) {
      return { x: HJARTA_CX + HJARTA_S * 16 * Math.pow(Math.sin(t), 3),
        y: HJARTA_CY - HJARTA_S * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) };
    };
    var inne = function (x, y) {
      var X = (x - HJARTA_CX) / (HJARTA_S * 16) * 1.15, Y = -(y - HJARTA_CY) / (HJARTA_S * 16) * 1.15 + 0.1;
      return Math.pow(X * X + Y * Y - 1, 3) - X * X * Y * Y * Y <= 0;
    };
    for (var i = 0; i < kontur; i++) { var p = kurva(i / kontur * Math.PI * 2); mal.push({ x: p.x, y: p.y, r: 10 }); }
    for (var k = 0; k < 4000 && mal.length < antal; k++) {
      var x = HJARTA_CX + (rnd() * 2 - 1) * HJARTA_S * 15, y = HJARTA_CY + (rnd() * 2 - 1) * HJARTA_S * 15;
      if (inne(x, y) && mal.every(function (q) { return Math.hypot(q.x - x, q.y - y) > q.r + 10 + 3; })) mal.push({ x: x, y: y, r: 10 });
    }
    return { mal: mal, kurva: kurva };
  }

  // Ett paket likes -> hur många hjärtan. Taket gör att en tittare som spammar 15 ger en skur,
  // inte en klump som tar alla platser.
  function hjartanFor(antalTappar, tak) {
    var n = Math.max(1, Math.floor(Number(antalTappar) || 1));
    var max = Math.max(1, Math.min(15, Number(tak) || 6));
    return Math.min(max, Math.ceil(Math.sqrt(n) * 1.6));
  }

  // "Nu" i SERVERNS tid. `at` stämplas av bryggan/servern; PC-klockan kan gå fel (LIVE 2026-10-17:
  // +20 s, och varje like kastades som historik). live-client.js mäter skillnaden; utan den
  // (node, eller innan första mätningen) blir det Date.now() som förut.
  function serverNu() {
    try {
      var L = typeof window !== 'undefined' && window.VyraLive;
      var n = L && typeof L.serverNu === 'function' ? Number(L.serverNu()) : NaN;
      if (n > 0) return n;
    } catch (err) {}
    return Date.now();
  }

  // Är det här ett like-paket som ska ge hjärtan just nu? Historik och andra eventtyper nej.
  function arFarskLike(e, nu) {
    if (!e) return false;
    var typ = String(e.type || e.event || '').toLowerCase();
    if (typ !== 'like' && typ !== 'likes') return false;
    var at = Number(e.at || e.timestamp && Date.parse(e.timestamp));
    if (Number.isFinite(at) && at > 0 && (nu || serverNu()) - at > FARSKT_MS) return false;
    return true;
  }

  var ARIT = { platser: platser, hjartform: hjartform, hjartanFor: hjartanFor, arFarskLike: arFarskLike,
    PALETTER: PALETTER, PLATSER: PLATSER, BILD_R: BILD_R, STJARN_R: STJARN_R, FARSKT_MS: FARSKT_MS, BAS_B: BAS_B, BAS_H: BAS_H };
  if (typeof module === 'object' && module.exports) { module.exports = ARIT; return; }

  // ---- WEBBLÄSAREN -------------------------------------------------------------------------------
  var PLATS = platser(47), FORM = hjartform(72, 71);
  var arPortal = function (w) { return !!w && w.type === 'templateLikeFountain' && w.fountainDesign === 'portal'; };
  var iOverlay = function () { try { return document.documentElement.classList.contains('overlay-output') || /[?&]overlay=/.test(location.search); } catch (e) { return false; } };
  // EGNA FÄRGER (2026-10-19, panelspec 5.15/4.2): paletten "Egna färger" har Färg 1–3 i panelen. Förut gav den
  // fasta standardfärger som inte gick att ändra. Med Ärv färgschema tar Färg 1 accentfärgen och Färg 2 den andra
  // färgen (bk() i media.js) — bara i "Egna färger"; de färdiga paletterna är fasta och ärver inte.
  var farger = function (w) {
    if (w.fountainPalette !== 'custom') return PALETTER[w.fountainPalette] || PALETTER.portal;
    var p = (w.fountainCustomPalette && w.fountainCustomPalette.length ? w.fountainCustomPalette : ['#ff3c88', '#b94cff', '#ff86bd']).slice();
    var arv = function (eget, falt, reserv) { try { return typeof bk === 'function' ? bk(w, eget, falt, reserv) : (eget || reserv); } catch (e) { return eget || reserv; } };
    p[0] = arv(w.fountainColor || p[0], 'highlight', p[0]);
    p[1] = arv(w.fountainColor2 || p[1], 'secondaryText', p[1]);
    p[2] = w.fountainColor3 || p[2] || '#ff86bd';
    return p;
  };
  var hexRgb = function (h) { h = String(h || '#ffffff').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0]; };
  var blanda = function (h, m, t) { var a = hexRgb(h), b = hexRgb(m); return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')'; };
  var saker = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };

  // ---- FÖRHANDSBILDEN (SVG, deterministisk) -----------------------------------------------------
  var HJARTSTIG = 'M12 21.5S1.5 15.2 1.5 7.6C1.5 4 4.1 1.3 7.4 1.3c2 0 3.6 1 4.6 2.6 1-1.6 2.6-2.6 4.6-2.6 3.3 0 5.9 2.7 5.9 6.3 0 7.6-10.5 13.9-10.5 13.9z';
  function stillSvg(w) {
    var id = String(w.id).replace(/[^a-zA-Z0-9]/g, ''), f = farger(w), defs = '', kropp = '';
    f.forEach(function (c, i) {
      defs += '<linearGradient id="lfpg' + id + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + blanda(c, '#ffffff', 0.7) + '"/><stop offset=".45" stop-color="' + saker(c) + '"/><stop offset="1" stop-color="' + blanda(c, '#000000', 0.45) + '"/></linearGradient>';
    });
    defs += '<filter id="lfpf' + id + '" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
    PLATS.forEach(function (p) { if (p.r < BILD_R || p.y > 560 || p.y < 120 || Math.round(p.x) % 3) return;
      kropp += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (p.r - 2.5).toFixed(1) + '" fill="#120a1f" stroke="' + saker(RINGAR[Math.round(p.y) % RINGAR.length]) + '" stroke-width="2.5"/>'
        + '<circle cx="' + p.x.toFixed(1) + '" cy="' + (p.y - p.r * 0.22).toFixed(1) + '" r="' + (p.r * 0.24).toFixed(1) + '" fill="#d9c6e8"/><path d="M' + (p.x - p.r * 0.42).toFixed(1) + ' ' + (p.y + p.r * 0.45).toFixed(1) + 'a' + (p.r * 0.42).toFixed(1) + ' ' + (p.r * 0.36).toFixed(1) + ' 0 0 1 ' + (p.r * 0.84).toFixed(1) + ' 0z" fill="#d9c6e8"/>';
    });
    // Hjärtmodellen syns redan i förhandsbilden (2026-11-30): katalogen har ett kort per modell, och fem kort
    // med samma glashjärtan hade inte gått att skilja åt. Samma recept som sprite() på duken, i SVG.
    var stil = modell(w);
    if (stil === 'split') defs += '<clipPath id="lfpc' + id + '"><path d="' + HJARTSTIG + '"/></clipPath>';
    if (stil === 'chrome') f.forEach(function (c, i) {
      defs += '<linearGradient id="lfpk' + id + i + '" x1="0" y1="1" x2="0" y2="21.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="' + blanda(c, '#000000', 0.42) + '"/><stop offset=".38" stop-color="#fff4ff"/>'
        + '<stop offset=".47" stop-color="' + blanda(c, '#ffffff', 0.55) + '"/><stop offset=".49" stop-color="' + blanda(c, '#000000', 0.65) + '"/>'
        + '<stop offset=".83" stop-color="' + saker(c) + '"/><stop offset="1" stop-color="' + blanda(c, '#ffffff', 0.6) + '"/></linearGradient>';
    });
    var hjarta = function (c, n) {
      var col = saker(c);
      if (stil === 'neon') return '<path d="' + HJARTSTIG + '" fill="none" stroke="' + col + '" stroke-width="1.65"/>'
        + '<path d="' + HJARTSTIG + '" fill="none" stroke="' + blanda(c, '#ffffff', 0.66) + '" stroke-width=".58"/>';
      if (stil === 'comic') return '<path d="' + HJARTSTIG + '" fill="' + col + '" stroke="#221128" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>'
        + '<path d="M4 8Q4 4 8 4" fill="none" stroke="#fff4ff" stroke-width="1.6" stroke-linecap="round"/>';
      if (stil === 'split') return '<g clip-path="url(#lfpc' + id + ')"><rect x="0" y="0" width="12" height="24" fill="' + col + '"/>'
        + '<rect x="12" y="0" width="12" height="24" fill="' + blanda(c, '#000000', 0.53) + '"/><rect x="11" y="0" width="1.6" height="24" fill="' + blanda(c, '#ffffff', 0.8) + '"/></g>'
        + '<path d="' + HJARTSTIG + '" fill="none" stroke="#fff4ff" stroke-width=".9"/>';
      if (stil === 'chrome') return '<path d="' + HJARTSTIG + '" fill="url(#lfpk' + id + n + ')" stroke="#fff4ff" stroke-width=".85"/>';
      return '<path d="' + HJARTSTIG + '" fill="url(#lfpg' + id + n + ')" stroke="rgba(255,255,255,.55)" stroke-width=".5"/>'
        + '<ellipse cx="7.5" cy="6" rx="2.6" ry="1.5" transform="rotate(-28 7.5 6)" fill="#fff" opacity=".75"/>';
    };
    PLATS.filter(function (p) { return p.r < BILD_R; }).slice(0, 64).forEach(function (p, i) {
      var k = p.s / 24, c = i % f.length;
      kropp += '<g transform="translate(' + (p.x - p.s / 2).toFixed(1) + ' ' + (p.y - p.s * 0.48).toFixed(1) + ') scale(' + k.toFixed(3) + ')" filter="url(#lfpf' + id + ')">'
        + hjarta(f[c], c) + '</g>';
    });
    return '<svg class="lfp-still" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none" viewBox="0 0 ' + BAS_B + ' ' + BAS_H + '" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs>' + defs + '</defs>' + kropp + '</svg>';
  }

  // ---- LIVE-TILLSTÅND, per widget ---------------------------------------------------------------
  // Utanför DOM:en med flit: render() byter ut widgetens noder hela tiden, och en fontän mitt i en
  // skur ska inte börja om för att någon flyttade en annan widget.
  var TILL = {};
  function till(id) {
    return TILL[id] || (TILL[id] = { hj: [], bubblor: [], glitter: [], ko: [], tittarfarger: new Map(), tio: false, koBubblor: [], tempo: 0, sedan: 0,
      likesSedanPop: 0, form: null, senast: {}, aktiv: false });
  }
  var BILDER = {};
  function bild(src) {
    if (!src) return null;
    if (BILDER[src]) return BILDER[src];
    var im = new Image(); im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.src = src; BILDER[src] = im;
    var nycklar = Object.keys(BILDER); if (nycklar.length > 60) delete BILDER[nycklar[0]];
    return im;
  }
  var sakerSrc = function (s) { try { return root.VyraSafe && root.VyraSafe.src ? root.VyraSafe.src(s) : (/^(https?:|data:image\/|assets\/)/.test(String(s)) ? String(s) : ''); } catch (e) { return ''; } };

  function widgetar() { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(arPortal) : []; } catch (e) { return []; } }
  // ▶ TESTA WIDGET (2026-10-19, panelspec 2.4 adaptern 'portal'): testets KLON finns aldrig i state.widgets, så
  // klockan ritar den bara medan den står här. Livevägen (vyra-live-event nedan) går fortfarande bara till
  // widgetar() — en riktig like mitt i ett test når de riktiga fontänerna, aldrig klonen.
  var PROV = {};
  // GALLERIETS SCEN (David 2026-12-09: "varför en rör på sig och de andra still"). Den klassiska fontänen rör sig
  // av egen CSS, portalmodellerna var en stillbild tills man tryckte ▶ Testa widget. Scenens fontän ligger i en
  // shadow root (overlay-preview.js), dit klockans document.querySelector inte når: dess duk står här.
  var SCEN = {}, scenNr = 0;
  function provade() { return Object.keys(PROV).map(function (id) { return PROV[id]; }); }

  function tappa(w, antal, e) {
    var t = till(w.id), nu = performance.now() / 1000;
    var tittare = e && (e.userId || e.uniqueId || e.username || e.name);
    var nyckel = tittare == null ? '' : String(tittare).trim().toLowerCase();
    var namn = e && (e.username || e.uniqueId || e.name), pic = e && sakerSrc(e.profileImage || e.profileUrl || e.avatar);
    var profil = null;
    if (nyckel) {
      profil = t.tittarfarger.get(nyckel);
      if (!profil) { profil = nyTittare(t, nu); t.tittarfarger.set(nyckel, profil); }
      profil.sist = nu;
      if (pic) profil.bild = pic;
    }
    var onskade = e && e.__exaktaTesthjartan ? Math.max(0, Math.floor(Number(antal) || 0)) : hjartanFor(antal, w.fountainPerLike);
    // KÖNS TAK: tolv väntande hjärtan per tittare och 120 totalt (tio banor × tolv). Förut 40 totalt, och då
    // fick tittare sju till tio i en skur från tio tittare inga hjärtan alls. Taket per tittare gör att en som
    // spammar inte bygger en kö i sin egen bana som tar en halv minut att tömma.
    var egna = profil ? t.ko.filter(function (p) { return p === profil; }).length : 0;
    var hjartan = Math.max(0, Math.min(onskade, 120 - t.ko.length, profil ? 12 - egna : 12));
    for (var i = 0; i < hjartan; i++) t.ko.push(profil);
    t.tempo = Math.min(1, t.tempo + 0.12 * Math.min(Number(antal) || 1, 5));
    t.sedan = nu; t.aktiv = true;
    t.likesSedanPop += Math.max(1, Number(antal) || 1);
    // STJÄRNLÄGET (2026-10-05): ett paket på fountainStarLikes (25) eller fler från en tittare ger
    // tittarens bild på STJÄRNPLATSEN (r ≈ 31, guldring) först i kön, och bilden kommer igen två
    // gånger till som en serie. Serien går förbi taket för profilbilder samtidigt.
    var stjarna = !!pic && !!namn && Number(antal) >= Math.max(5, Number(w.fountainStarLikes) || 25);
    if (w.fountainAvatarHearts !== false && stjarna) {
      t.senast[namn] = nu;
      t.koBubblor.unshift({ src: pic, stjarna: true, profil: profil });
      t.koBubblor.splice(1, 0, { src: pic, serie: true, profil: profil }, { src: pic, serie: true, profil: profil });
    } else if (w.fountainAvatarHearts !== false && pic && namn && !(t.senast[namn] > nu - 2.5)) { t.senast[namn] = nu; t.koBubblor.push({ src: pic, profil: profil, tidigast: nu + Math.random() * 2.8 }); if (t.koBubblor.length > (t.tio ? 12 : 6)) { var bort = t.koBubblor.findIndex(function (b) { return !b.milstolpe && !b.stjarna && !b.serie; }); if (bort >= 0) t.koBubblor.splice(bort, 1); } }
    // DET STORA SAMLINGSHJÄRTAT ÄR AVSTÄNGT i den här modellen (2026-11-29): likes bygger aldrig formationen,
    // oavsett fountainPopEvery i äldre layouter. Banorna och glitterpoppen är finalen nu.
    starta();
  }
  // En tittare som varit tyst i TYST_S s (inget i kön, i luften eller väntande) lämnar plats och färg.
  function aktiva(t, nu) {
    var lever = new Set();
    t.ko.forEach(function (p) { if (p) lever.add(p); });
    t.hj.concat(t.bubblor, t.koBubblor).forEach(function (o) { if (o.profil) lever.add(o.profil); });
    t.tittarfarger.forEach(function (p, k) { if (!lever.has(p) && !(nu - p.sist < TYST_S)) t.tittarfarger.delete(k); });
    return Array.from(t.tittarfarger.values());
  }
  function nyTittare(t, nu) {
    var andra = aktiva(t, nu);
    if (!andra.length) t.tio = false;
    // Sjätte tittaren: över till tio banor. De fem som redan flyger flyttar till varannan plats, och färgen följer
    // med dem, så ingen byter färg mitt i skuren.
    if (!t.tio && andra.length >= 5) { t.tio = true; andra.forEach(function (p) { p.plats = Math.min(9, p.plats * 2); }); }
    var antal = t.tio ? 10 : 5, tagna = new Set(andra.map(function (p) { return p.plats; })), plats = -1, basta = -1;
    for (var i = 0; i < antal; i++) {
      if (tagna.has(i)) continue;
      var avst = andra.reduce(function (m, p) { return Math.min(m, Math.abs(p.plats - i)); }, 99);
      if (!t.tio) { plats = i; break; }                  // fem banor: i tur och ordning, som i förhandsvisningen
      if (avst > basta) { basta = avst; plats = i; }     // tio banor: den lediga platsen längst från de andra
    }
    if (plats < 0) plats = andra.length % antal;           // fler än tio samtidigt: delar bana
    var fargerTagna = new Set(andra.map(function (p) { return p.fnr; })), fnr = 0;
    while (fargerTagna.has(fnr)) fnr++;
    return { plats: plats, fnr: fnr, hjartan: 0, bild: '', sist: nu };
  }
  // Tittarens färg: paletten i tur och ordning, och när den tar slut samma färger ljusare och sedan mörkare —
  // tio tittare får tio olika färger även i en palett med fyra.
  function tittarFarg(f, n) {
    if (n < f.length) return f[n];
    var varv = Math.floor(n / f.length);
    return blanda(f[n % f.length], varv % 2 ? '#ffffff' : '#000000', varv % 2 ? 0.42 : 0.34);
  }
  function nyGlitter(x, y, vx, vy, liv) { return { x: x, y: y, vx: vx, vy: vy, liv: liv, c: ['#ffb3ea', '#ff4fd8', '#c9a0ff', '#ffffff', '#ffb347', '#7fb2ff'][Math.floor(Math.random() * 6)], sz: 0.8 + Math.random() * 1.8 }; }


  // ---- RITNINGEN (canvas, sprites med inbakad glöd) --------------------------------------------
  // STIL sätts av rita() för den widget som ritas just nu, så alla sprite()-anrop i en bildruta får dess modell.
  var SPRITES = {}, STIL = 'glass';
  function sprite(c) {
    var key = STIL + ':' + c;
    if (SPRITES[key]) return SPRITES[key];
    var s = 96, cv = document.createElement('canvas'); cv.width = cv.height = s; var x = cv.getContext('2d');
    x.translate(s / 2, s / 2); x.scale(2.2, 2.2); x.translate(-12, -11.5);
    var p = new Path2D(HJARTSTIG), g = x.createLinearGradient(0, 1, 0, 21.5);
    if (STIL === 'neon') {
      x.strokeStyle = c; x.lineWidth = 1.65; x.shadowColor = c; x.shadowBlur = 7; x.stroke(p);
      x.shadowBlur = 0; x.strokeStyle = blanda(c, '#ffffff', 0.66); x.lineWidth = 0.58; x.stroke(p);
    } else if (STIL === 'comic') {
      x.lineJoin = 'round';
      x.strokeStyle = '#221128'; x.lineWidth = 3; x.stroke(p);
      x.fillStyle = c; x.fill(p);
      x.strokeStyle = '#fff4ff'; x.lineWidth = 1.6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(4, 8); x.quadraticCurveTo(4, 4, 8, 4); x.stroke();
    } else if (STIL === 'split') {
      x.save(); x.clip(p);
      x.fillStyle = c; x.fillRect(0, 0, 12, 24);
      x.fillStyle = blanda(c, '#000000', 0.53); x.fillRect(12, 0, 12, 24);
      x.fillStyle = blanda(c, '#ffffff', 0.8); x.fillRect(11, 0, 1.6, 24);
      x.restore(); x.lineWidth = 0.9; x.strokeStyle = '#fff4ff'; x.stroke(p);
    } else if (STIL === 'chrome') {
      g.addColorStop(0, blanda(c, '#000000', 0.42)); g.addColorStop(0.38, '#fff4ff');
      g.addColorStop(0.47, blanda(c, '#ffffff', 0.55)); g.addColorStop(0.49, blanda(c, '#000000', 0.65));
      g.addColorStop(0.83, c); g.addColorStop(1, blanda(c, '#ffffff', 0.6));
      x.fillStyle = g; x.fill(p);
      x.strokeStyle = '#fff4ff'; x.lineWidth = 0.85; x.stroke(p);
    } else {
      g.addColorStop(0, blanda(c, '#ffffff', 0.7)); g.addColorStop(0.45, c); g.addColorStop(1, blanda(c, '#000000', 0.45));
      x.shadowColor = c; x.shadowBlur = 2; x.fillStyle = g; x.fill(p); x.shadowBlur = 0;
      x.lineWidth = 0.65; x.strokeStyle = 'rgba(255,255,255,.72)'; x.stroke(p);
      x.globalAlpha = 0.75; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(7.5, 6, 2.6, 1.5, -0.5, 0, 6.28); x.fill();
    }
    var nycklar = Object.keys(SPRITES); if (nycklar.length > 400) delete SPRITES[nycklar[0]];
    return (SPRITES[key] = cv);
  }
  var ease = function (t) { return t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3); };
  var io = function (t) { return t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  // EN TITTARES BANA: hjärtan och profilbild följer varandra i samma bana. Två saker höll dem isär för
  // dåligt (CI 2026-11-29, "2 hjärtan/profilbilder ligger på varandra"): 0,38 s mellanrum är bara ~17 px
  // med den lugna stigningen, och varje hjärta fick egen fart och egen gungning, så ett bakre kunde köra
  // ikapp ett främre. Nu ärver den som följer efter banans senaste sin gungning (wob) och sin fart, och
  // släpps först när avståndet räcker även där stigningen är som långsammast och den främre poppar.
  var hjartR = function (s) { return s * 0.55 * 1.04; };   // ritad radie när hjärtat andas ut
  function bildRadie(t, b) { return b.profil ? (t.tio ? 12 : b.stjarna ? 20 : 18) : (b.stjarna ? 30 : 21); }
  function sistIBana(t, bb) {
    var sist = null;
    t.hj.concat(t.bubblor).forEach(function (o) { if (o.fastBana && Math.abs(o.bana - bb) < 0.05 && (!sist || o.start > sist.start)) sist = o; });
    return sist;
  }
  function banaKlar(t, bb, rNy, nu) {
    var s = sistIBana(t, bb); if (!s) return true;
    var rS = s.r ? s.r + 1.25 : hjartR(s.s);
    // Den som följer efter går exakt samma kurva, förskjuten i tid. Kurvans långsammaste fart är
    // medelfarten gånger (1 − π·|avvikelsen|), där avvikelsen kommer av gungningen (stigLage, flyt).
    var medel = (SPETS - TOPP_Y) * s.stigandel / s.dur, avv = Math.abs(s.wob / 6.28 - 0.5) * 0.18;
    return nu - s.start >= (rS + rNy + 2) / (medel * (1 - Math.PI * avv));
  }

  function steg(w, t, nu, dt) {
    var f = farger(w);
    // KÖN: släpp hjärtan och profilbilder med varierat mellanrum. Profilbilder går före när
    // taket tillåter; stjärnans serie väntar en sekund mellan bilderna.
    t.utslapp = (t.utslapp || 0) + dt;
    var vanliga = t.bubblor.filter(function (b) { return !b.stjarna && !b.serie; }).length, tak = Math.max(t.tio ? 10 : 1, Number(w.fountainMaxAvatars) || 5);
    // PROFILBILDERNA ÄR DUBBELT SÅ BREDA SOM HJÄRTANA, och alla kvarvarande överlapp låg hos dem
    // (uppmätt: hjärta–hjärta 0). Därför: minst 0,6 s mellan två bilder, en bild tar den bana som
    // ligger längst från bilderna i luften, och hjärtan som släpps strax efter en bild håller sig
    // minst tre banor ifrån den.
    var nara = function (b, grans) { return t.bubblor.some(function (o) { return nu - o.start < grans * o.dur && Math.abs(o.bana - b) < 0.3; }); };
    var paus = t.utslappsPaus || 0.18;
    while (t.utslapp > paus && !t.form && (t.ko.length || t.koBubblor.length)) {
      var n = t.slot = (t.slot || 0) + 1;
      // En tittares profilbild delar bana med tittarens hjärtan. Släpps bilden direkt efter ett hjärta i
      // samma bana startar de på samma punkt och ligger på varandra (CI 2026-11-29, "2 hjärtan/profilbilder
      // ligger på varandra"), så bilden väntar tills banans senaste hjärta har hunnit en bit upp.
      var bildIndex = t.koBubblor.findIndex(function (bild) {
        return nu >= (bild.tidigast || 0) && (!bild.profil || banaKlar(t, tittarBana(t, bild.profil), bildRadie(t, bild) + 1.25, nu))
          && (bild.stjarna || (bild.serie ? nu - (t.serieTid || 0) > 1.1 : vanliga < tak));
      });
      var bildOk = bildIndex >= 0 && nu - (t.bildTid || 0) > (t.bildPaus || 0);
      t.utslapp = 0;
      // Tio banor släpper nästan dubbelt så tätt totalt; varje bana har ändå sitt eget mellanrum (0,38 s +) nedan.
      t.utslappsPaus = (0.14 + Math.random() * 0.16) * (t.tio ? 0.55 : 1);
      if (bildOk) {
        var nasta = t.koBubblor.splice(bildIndex, 1)[0];
        if (nasta.milstolpe) { nasta.profil.pausTill = nu + 1.05; t.studsar = (t.studsar || 0) + 1; }
        var bb = nasta.profil ? tittarBana(t, nasta.profil) : 0, basta = -1;
        if (!nasta.profil && !nasta.stjarna) for (var k = 0; k < BANOR; k++) {
          var kand = bana(n + k), avst = t.bubblor.reduce(function (m, o) { return nu - o.start < o.dur * 0.9 ? Math.min(m, Math.abs(o.bana - kand)) : m; }, 9);
          if (avst > basta) { basta = avst; bb = kand; }
        }
        t.bildTid = nu; t.bildPaus = 0.22 + Math.random() * 0.43;
        if (!nasta.stjarna && !nasta.serie) vanliga++; else t.serieTid = nu;
        var tio = !!(nasta.profil && t.tio), radie = bildRadie(t, nasta);
        var foljB = nasta.profil ? sistIBana(t, bb) : null;
        t.bubblor.push({ bana: bb, fastBana: !!nasta.profil, tio: tio, profil: nasta.profil || null, start: nu,
          dur: foljB ? foljB.dur * PROFILERNAS_STIG / foljB.stigandel : STIG * PROFILERNAS_STIG * (nasta.profil ? 0.94 + Math.random() * 0.12 : nasta.stjarna ? 1.3 : 1.08), stigandel: PROFILERNAS_STIG, r: radie,
          src: nasta.src, stjarna: !!nasta.stjarna, serie: !!nasta.serie, milstolpe: !!nasta.milstolpe, wob: foljB ? foljB.wob : Math.random() * 6.28,
          ring: nasta.profil ? tittarFarg(f, nasta.profil.fnr) : nasta.stjarna ? '#ffd34d' : RINGAR[Math.floor(Math.random() * RINGAR.length)] });
      } else if (t.ko.length) {
        var reservbana = bana(n);
        var senaste = new Map();
        t.hj.forEach(function (h) { senaste.set(h.bana, h); });
        var seddaBanor = new Set(), hogstaVikt = -Infinity, plats = -1;
        t.ko.forEach(function (profil, index) {
          if (profil && nu < profil.pausTill) return;
          var bana = profil ? tittarBana(t, profil) : reservbana;
          if (seddaBanor.has(bana)) return;
          seddaBanor.add(bana);
          var forra = senaste.get(bana);
          var vantat = forra ? nu - forra.start : 2;
          if (profil ? !banaKlar(t, bana, hjartR(14 + ((n * 7) % 5) * 3.5), nu) : (vantat < (forra ? 0.38 + forra.wob * 0.065 : 0) || nara(bana, 0.25))) return;
          var vikt = Math.random() + Math.min(vantat, 2) * 0.23;
          if (vikt > hogstaVikt) {
            hogstaVikt = vikt;
            plats = index;
          }
        });
        if (plats < 0) continue;
        var profil = t.ko.splice(plats, 1)[0];
        var farg = profil ? tittarFarg(f, profil.fnr) : f[n % f.length];
        var hb = profil ? tittarBana(t, profil) : reservbana;
        var foljH = profil ? sistIBana(t, hb) : null;
        t.hj.push({ bana: hb, fastBana: !!profil, tio: !!(profil && t.tio), profil: profil, start: nu, stigandel: HJARTANS_STIG, farg: farg, s: 14 + ((n * 7) % 5) * 3.5,
          dur: foljH ? foljH.dur * HJARTANS_STIG / foljH.stigandel : STIG * HJARTANS_STIG * (0.96 + Math.random() * 0.08),
          wob: foljH ? foljH.wob : Math.random() * 6.28 });
        if (profil && ++profil.hjartan % 10 === 0 && profil.bild && w.fountainAvatarHearts !== false) {
          profil.pausTill = Infinity;
          t.koBubblor.push({ src: profil.bild, profil: profil, milstolpe: true, tidigast: nu + Math.random() * 0.7 });
        }
      } else break;
    }
    t.hj = t.hj.filter(function (h) { return nu - h.start < h.dur; });
    t.bubblor = t.bubblor.filter(function (b) { return nu - b.start < b.dur; });
    t.tempo = Math.max(0, t.tempo - dt * 0.3);
    t.glitter.forEach(function (g) { g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 40 * dt; g.liv -= dt * 0.7; });
    t.glitter = t.glitter.filter(function (g) { return g.liv > 0; });
    // milstolpen: hjärtan flyger ur portalen in i det stora hjärtat, det poppar, allt tonar ut
    if (t.form) {
      var ft = nu - t.form.start;
      while (t.form.hj.length < FORM.mal.length && t.form.hj.length < ft * 70) { var i = t.form.hj.length; t.form.hj.push({ i: i, start: t.form.start + i / 70, farg: f[i % f.length] }); }
      if (!t.form.pop && ft > FORM.mal.length / 70 + 1.2) {
        t.form.pop = nu;
      }
      if (t.form.pop && nu - t.form.pop > 2.2) t.form = null;
    }
    t.aktiv = !!(t.hj.length || t.bubblor.length || t.glitter.length || t.ko.length || t.form || t.tempo > 0.02);
  }

  // STIGNINGEN (2026-10-05, Davids "rörelse gillar inte jag"). Förut flög ett hjärta till en plats i
  // V:et och stod still där i drygt tre sekunder — en parkering, inte en fontän. Nu stiger varje
  // like HELA VÄGEN ur portalen och tonar bort högst upp, i fyra faser:
  //   snabb start (de första 10 %: växer in från en prick), allt lugnare stigning (1 − (1 − p)^1,8),
  //   svävning med egen gungning och lutning som växer med höjden, mjuk uttoning de sista 20 %.
  // BANORNA: nio, som breder ut sig i V:ets form. Den n:te som släpps tar bana (4n mod 9), så två
  // som släpps efter varandra hamnar fyra banor isär; samma bana återkommer först nio utsläpp senare.
  var STIG = 14, TOPP_Y = 70, BANOR = 9;
  // Ge hjärtat och poppgnistorna plats under höjdgränsen.
  var HJARTANS_STIG = (SPETS - (BAS_H * 0.6 + 36)) / (SPETS - TOPP_Y);
  var PROFILERNAS_STIG = (SPETS - (BAS_H * 0.6 + 56)) / (SPETS - TOPP_Y);
  function bana(n) { return (((n * 4) % BANOR) - (BANOR - 1) / 2) / ((BANOR - 1) / 2); }
  // Banans mitt = CX + bana · 122. Fem banor: 61 px isär. Tio banor: 40 px isär.
  function tittarBana(t, p) { return t.tio ? (p.plats % 10 - 4.5) * (40 / 122) : (p.plats % 5 - 2) / 2; }
  function stigLage(o, nu) {
    var p = (nu - o.start) / o.dur; if (p < 0 || p >= 1) return null;
    var flyt = p + Math.sin(p * Math.PI) * (o.wob / 6.28 - 0.5) * 0.18;
    var f = flyt * (o.stigandel || 1), y = SPETS - (SPETS - TOPP_Y) * f;
    var hojd = Math.min(1, (SPETS - y) / (SPETS - TOPP)), halv = 8 + 188 * hojd;
    var fas = nu * (1.1 + (o.wob % 1) * 0.7) + o.wob;
    var startbredd = 185 * (1 - hojd);
    var mitt = CX + o.bana * (o.fastBana ? 122 : halv * 0.9 + startbredd);
    var inn = Math.min(1, p / 0.1);
    var pop = Math.max(0, (nu - o.start - o.dur + 0.65) / 0.65);
    // Vågen varierar lite inom tittarens bana och dämpas när bubblan växer vid poppen.
    var vag = Math.sin(p * Math.PI * (2.8 + o.wob * 0.33) + o.bana * Math.PI / 2 + o.wob * 0.2) * (o.tio ? 4 : 6 + o.wob / 2) * (1 - ease(pop / 0.27));
    var x = mitt + (o.fastBana ? vag : Math.sin(fas) * (1.5 + 4.5 * hojd));
    var ut = 1 - ease(Math.max(0, (pop - 0.27) / 0.38));
    var popSkala = pop < 0.27 ? 1 + 0.32 * ease(pop / 0.27) : 1.32 * (0.45 + 0.55 * ut);
    return { x: x, y: y, banmitt: o.fastBana ? mitt : null, hojd: hojd, inn: inn, pop: pop, alfa: Math.min(1, inn * 2.5) * ut, vaxt: 0.3 + 0.7 * ease(inn), krymp: popSkala,
      rot: Math.sin(fas + 0.6) * 0.16 * Math.min(1, hojd * 3), andas: 1 + Math.sin(nu * 2.1 + o.wob * 3) * 0.04 };
  }
  function hjartLage(t, h, nu) {
    var L = stigLage(h, nu); if (!L) return { x: 0, y: 0, sz: 0, r: 0, alfa: 0, u: 1, rot: 0 };
    var sz = h.s * L.vaxt * L.krymp * L.andas, alfa = L.alfa;
    if (t.form) alfa *= Math.max(0, 1 - (nu - t.form.start) / 0.6);
    var svaj = h.fastBana ? 0 : Math.sin(nu * 1.3 + h.wob) * 9 * L.hojd;
    return { x: L.x + svaj, y: L.y, banmitt: L.banmitt, sz: sz, r: sz * 0.55, alfa: alfa, u: L.inn, rot: L.rot, pop: t.form ? 0 : L.pop };
  }
  function bubblaLage(t, b, nu) {
    var L = stigLage(b, nu); if (!L) return null;
    var alfa = L.alfa;
    if (t.form) alfa *= Math.max(0, 1 - (nu - t.form.start) / 0.6);
    return { x: L.x, y: L.y, banmitt: L.banmitt, r: b.r * L.vaxt * L.krymp, alfa: alfa, u: L.inn, pop: t.form ? 0 : L.pop };
  }

  function ritaGnistor(x, lage, farg, fas) {
    var intro = lage.u < 0.45;
    var tid = intro ? lage.u / 0.45 : (lage.pop - 0.25) / 0.75;
    if (!(tid > 0 && tid < 1)) return;
    var avstand = lage.r + 5 + ease(tid) * (intro ? 12 : 27);
    x.save();
    x.globalAlpha = (1 - tid) * (intro ? 0.45 : 0.95);
    for (var i = 0; i < (intro ? 3 : 6); i++) {
      var vinkel = fas + i * Math.PI / 3;
      var gx = lage.x + Math.cos(vinkel) * avstand, gy = lage.y + Math.sin(vinkel) * avstand;
      var storlek = (i % 2 ? 2.3 : 4) * (1 - tid * 0.55);
      if (lage.banmitt != null && Math.abs(gx - lage.banmitt) + storlek > 30) continue;
      x.fillStyle = i % 2 ? farg : '#fff2fa';
      x.beginPath();
      x.moveTo(gx, gy - storlek); x.lineTo(gx + storlek * 0.55, gy);
      x.lineTo(gx, gy + storlek); x.lineTo(gx - storlek * 0.55, gy);
      x.closePath(); x.fill();
    }
    x.restore();
  }

  function rita(w, t, cv, nu) {
    var box = cv.parentElement; if (!box) return;
    var W = box.offsetWidth || 1, H = box.offsetHeight || 1, dpr = Math.min(2, root.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
    box.classList.toggle('lfp-live', t.aktiv);
    STIL = modell(w);
    var still = box.querySelector('.lfp-still'); if (still) still.style.opacity = t.aktiv ? '0' : '';
    if (!t.aktiv) return;
    // designens rum -> boxen: bredden styr, nederkanten ligger kvar i botten (portalen)
    var k = W / BAS_B; x.setTransform(k * dpr, 0, 0, k * dpr, 0, (H - BAS_H * k) * dpr);
    t.glitter.forEach(function (g) { x.globalAlpha = Math.max(0, Math.min(1, g.liv)); x.fillStyle = g.c; x.beginPath(); x.arc(g.x, g.y, g.sz, 0, 6.28); x.fill(); });
    // Flygande hjärtan ritas FÖRST, alltså bakom de som landat: ett hjärta på väg ut passerar bakom
    // grannarna i stället för över dem (förut ritades det nyaste överst).
    t.hj.map(function (h) { return { h: h, L: hjartLage(t, h, nu) }; }).sort(function (p, q) { return (p.L.u < 1 ? 0 : 1) - (q.L.u < 1 ? 0 : 1); }).forEach(function (o) {
      var h = o.h, L = o.L;
      ritaGnistor(x, L, h.farg, h.wob);
      if (L.alfa <= 0.01) return;
      x.globalAlpha = L.alfa; x.save(); x.translate(L.x, L.y); x.rotate(L.rot); x.drawImage(sprite(h.farg), -L.sz, -L.sz, L.sz * 2, L.sz * 2); x.restore();
    });
    t.bubblor.forEach(function (b) {
      var L = bubblaLage(t, b, nu); if (!L) return;
      ritaGnistor(x, L, b.ring, b.wob);
      if (L.alfa <= 0.01) return;
      // r växer från ~3 px: alla radier nedan golvas, för arc() KASTAR på negativ radie och stoppar
      // då hela ritloopen (fontänen frös med kön växande, uppmätt 2026-10-05).
      var px = L.x, py = L.y, r = Math.max(5, L.r), alfa = L.alfa, rr = function (v) { return Math.max(0.5, v); };
      var alder = nu - b.start;
      if (b.milstolpe && alder < 1.6) {
        var studs = Math.sin(Math.PI * Math.min(1, alder / 0.75));
        py -= 5 * studs;
        r *= 1 + 0.16 * studs;
        var mitt = L.banmitt ?? L.x;
        var sida = b.tio ? 15 : 18 + 5 * ease(alder / 0.75), hh = b.tio ? 8 : 13;
        var liten = sprite(b.ring);
        x.save();
        x.globalAlpha = alfa * Math.min(1, alder / 0.18, (1.6 - alder) / 0.45);
        for (var riktning = -1; riktning <= 1; riktning += 2) {
          var hx = mitt + riktning * sida, hy = py + 7 + riktning * Math.sin(alder * 5) * 4;
          x.drawImage(liten, hx - hh, hy - hh, hh * 2, hh * 2);
        }
        x.restore();
      }
      var ringB = b.stjarna ? 3.5 : 2.5;
      x.globalAlpha = alfa; x.save(); x.shadowColor = b.ring; x.shadowBlur = b.stjarna ? 12 : 5; x.strokeStyle = b.ring; x.lineWidth = ringB; x.beginPath(); x.arc(px, py, rr(r - ringB / 2), 0, 6.28); x.stroke(); x.shadowBlur = 0;
      x.fillStyle = '#120a1f'; x.beginPath(); x.arc(px, py, rr(r - 2.5), 0, 6.28); x.fill();
      x.beginPath(); x.arc(px, py, rr(r - 4.5), 0, 6.28); x.clip(); var im = bild(b.src);
      if (im && im.complete && im.naturalWidth) x.drawImage(im, px - rr(r - 4.5), py - rr(r - 4.5), rr(r - 4.5) * 2, rr(r - 4.5) * 2); else { x.fillStyle = '#d9c6e8'; x.fill(); }
      x.restore();
    });
    if (t.form) {
      var ft = nu - t.form.start, pop = t.form.pop ? nu - t.form.pop : -1;
      // POPPEN (2026-10-05): glittret som sprack ut är borta, så hjärtat spricker i stället själv —
      // efter studsen glider formationens hjärtan utåt från mitten medan de tonar.
      var sk = pop >= 0 && pop < 0.45 ? 1 + 0.14 * Math.sin(pop / 0.45 * Math.PI) : 1, ut = pop > 1.2 ? Math.max(0, 1 - (pop - 1.2)) : 1;
      if (pop > 0.9) sk *= 1 + ease(Math.min(1, (pop - 0.9) / 1.3)) * 0.9;
      if (pop >= 0) { var kk = Math.sin(Math.min(1, pop / 0.8) * Math.PI), gl = x.createRadialGradient(HJARTA_CX, HJARTA_CY, 0, HJARTA_CX, HJARTA_CY, 230); gl.addColorStop(0, 'rgba(255,79,216,' + (0.5 * kk * ut) + ')'); gl.addColorStop(1, 'rgba(7,3,15,0)'); x.globalAlpha = 1; x.fillStyle = gl; x.fillRect(0, 0, BAS_B, BAS_H); }
      t.form.hj.forEach(function (h) {
        var m = FORM.mal[h.i], u = io((nu - h.start) / 1.1); if (u <= 0) return;
        var px = CX + (m.x - CX) * u, py = SPETS + (m.y - SPETS) * u; px = HJARTA_CX + (px - HJARTA_CX) * sk; py = HJARTA_CY + (py - HJARTA_CY) * sk;
        var sz = m.r * (0.5 + 0.5 * u) * 1.2; x.globalAlpha = Math.min(1, u * 1.5) * ut; x.drawImage(sprite(h.farg), px - sz, py - sz, sz * 2, sz * 2);
      });
      void ft;
    }
    x.globalAlpha = 1;
  }

  // ---- KLOCKAN: går bara när något lever --------------------------------------------------------
  var gar = false, forra = 0, fryst = false;
  function starta() { if (gar || fryst) return; gar = true; forra = performance.now() / 1000; requestAnimationFrame(tick); }
  function tick() {
    if (fryst) { gar = false; return; }
    var nu = performance.now() / 1000, dt = Math.min(0.05, nu - forra), nagot = false; forra = nu;
    // ETT FEL FÅR INTE FRYSA FONTÄNEN. Ett kast i steg/rita avbröt tick innan nästa
    // requestAnimationFrame, och då stod fontänen still resten av sändningen medan kön växte.
    // Varje widget ritas därför för sig, och klockan går vidare även om en bildruta kastar.
    widgetar().concat(provade()).forEach(function (w) {
      var t = till(w.id);
      try {
        steg(w, t, nu, dt);
        var cv = SCEN[w.id] || document.querySelector('.widget[data-id="' + cssId(w.id) + '"] canvas.lfp-duk');
        // En fontän i vila rörs inte (2026-10-19): förut ritades VARJE portal i varje bildruta så fort någon
        // levde, och en vilande grannes duk fick nya mått och förhandsbilden en omskriven stil — dess DOM
        // ändrades av en annan fontäns likes (eller av ▶ Testa widget på en klon). Nu ritas den som lever, och
        // en gång till när den somnat, så att duken töms och förhandsbilden kommer tillbaka.
        var vilar = !t.aktiv && !t.ritad; t.ritad = t.aktiv;
        if (cv && !(w.hidden && iOverlay()) && !vilar) rita(w, t, cv, nu);
      } catch (e) { if (!t.loggat) { t.loggat = true; try { console.warn('[vyra] Hjärtfontän Portal: bildrutan kastade', e); } catch (x) {} } }
      if (t.aktiv) nagot = true;
    });
    if (nagot) requestAnimationFrame(tick); else gar = false;
  }
  var cssId = function (s) { return String(s).replace(/["\\]/g, '\\$&'); };

  // ---- KOPPLINGEN: samma ström som Top Like ----------------------------------------------------
  // DEN KLASSISKA FONTÄNEN OCKSÅ. Davids regel 2026-09-26: "Top Like, Like Fountain och Like Goal
  // går på likes". Top Like (live-leaderboard.js) och Like Goal (server/goal-runtime.js) gjorde
  // det redan; den klassiska fontänen rörde sig bara via en Action. Nu får den samma like-paket,
  // genom sin egen trigger (media.js triggerLikeFountainPop), märkt __auto.
  var klassiska = function () { try { return state.widgets.filter(function (w) { return w.type === 'templateLikeFountain' && !arPortal(w) && !w.vyraTema; }); } catch (x) { return []; } };
  root.addEventListener('vyra-live-event', function (ev) {
    var e = ev && ev.detail; if (!arFarskLike(e)) return;
    var antal = Number(e.count || e.likeCount || e.value || 1) || 1;
    widgetar().forEach(function (w) { if (!(w.hidden && iOverlay())) tappa(w, antal, e); });
    if (klassiska().length && typeof root.triggerLikeFountainPop === 'function') {
      root.triggerLikeFountainPop(Object.assign({}, e, { count: antal, __auto: true }));
      // HANTERAT (2026-11-19). live-client.js skickar samma like två vägar: emit('vyra-live-event') hit, och sedan
      // routeLiveBattleEvent(e) (media.js), som också ropar triggerLikeFountainPop. Utan markeringen fick den
      // klassiska fontänen varje like två gånger: dubbel likesumma, dubbla pop och två skrivningar. Det är
      // samma objekt i båda vägarna, så en markering på det räcker; routern hoppar över markerade event.
      try { e.__fontanKlar = true; } catch (x) {}
    }
  });

  // ---- RENDERING, PANEL OCH KATALOG (monkeypatch, studio.js rörs aldrig) ------------------------
  if (typeof wh === 'function') {
    var forraWh = wh;
    wh = function (w) {
      if (!arPortal(w)) return forraWh(w);
      var W = w.width || 360, H = Math.round(W * BAS_H / BAS_B);
      return '<div class="widget like-fountain-portal' + (fryst ? ' lfp-still-vald' : '') + (typeof selected !== 'undefined' && selected === w.id ? ' selected' : '') + '" data-id="' + saker(w.id) + '" style="left:' + (w.x || 0) + 'px;top:' + (w.y || 0) + 'px;width:' + W + 'px;height:' + H + 'px;zoom:' + (w.widgetScale || 1) + '">'
        + stillSvg(w) + '<canvas class="lfp-duk" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>'
        + (typeof selected !== 'undefined' && selected === w.id ? '<span class="resize-handle">↘</span>' : '') + '</div>';
    };
  }

  // Testknappen, Actions och pixelriggens ALERTS går via triggerLikeFountainPop. Portalen tar
  // BARA __test-event därifrån (ett tryck i panelen ska synas). Fontänerna svarar på LIKES och
  // inget annat (Davids beslut 2026-09-26) - de kommer via `vyra-live-event` ovan. Actions har
  // ingen koppling till fontänerna alls (action-runtime.js/action-options.js).
  if (typeof root.triggerLikeFountainPop === 'function') {
    var forraPop = root.triggerLikeFountainPop;
    var nyPop = function (event) {
      var e = event || {};
      if (e.__test) widgetar().forEach(function (w) { if (!e.__id || e.__id === w.id) tappa(w, Number(e.count) || 15, e); });
      return forraPop.apply(this, arguments);
    };
    root.triggerLikeFountainPop = nyPop;
    try { triggerLikeFountainPop = nyPop; } catch (x) {}
  }

  if (typeof props === 'function') {
    var forraProps = props;
    props = function () {
      var w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
      if (!arPortal(w)) return forraProps();
      var pal = w.fountainPalette || 'portal', per = w.fountainPerLike || 6, stil = modell(w);
      var sektion = function (rubrik, html) { return typeof pgSection === 'function' ? pgSection(rubrik, html, true) : '<div class="property-group"><h4>' + rubrik + '</h4>' + html + '</div>'; };
      var innehall = '<label>Färgpalett<select id="lfpPalett">' + Object.keys(PALETTNAMN).map(function (k) { return '<option value="' + k + '"' + (k === pal ? ' selected' : '') + '>' + PALETTNAMN[k] + '</option>'; }).join('') + '</select></label>'
        + '<label class="range-label">Hjärtan per paket (max) <b>' + per + '</b><input id="lfpPer" type="range" min="1" max="15" value="' + per + '"></label>'
        // Rutan till vänster om texten, som alla andra kryssrutor i panelen (granskningen 2026-12-04).
        + '<label><input id="lfpBubblor" type="checkbox"' + (w.fountainAvatarHearts === false ? '' : ' checked') + '> Tittarens profilbild stiger med</label>'
        + '<label>Hjärtmodell<select id="lfpModell">' + Object.keys(MODELLER).map(function (k) { return '<option value="' + k + '"' + (k === stil ? ' selected' : '') + '>' + MODELLER[k] + '</option>'; }).join('') + '</select></label>'
        + '<div class="switch-row"><button id="lfpTest" type="button">♥ Testa (15 likes)</button></div>';
      return '<h3>HJÄRTFONTÄN · PORTAL</h3><div class="template-badge">LIVE · STIGER NÄR TITTARNA TAPPAR</div><div hidden><input id="pt" value="' + saker(w.title || '') + '"><input id="pv" value=""></div>'
        + sektion('INNEHÅLL', innehall)
        + '<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="' + (w.x || 0) + '"></label><label>Y<input id="propY" type="number" value="' + (w.y || 0) + '"></label><label>Bredd<input id="propWidth" type="number" value="' + (w.width || 360) + '"></label><label>Lager<input id="propLayer" type="number" value="' + (w.layer || 1) + '"></label></div></div><button class="delete" id="del">Ta bort</button>';
    };
  }

  if (typeof bind === 'function') {
    var forraBind = bind;
    bind = function () {
      forraBind.apply(this, arguments);
      try { bindPanel(); bindKatalog(); } catch (e) {}
      if (widgetar().some(function (w) { return till(w.id).aktiv; })) starta();
    };
  }
  function bindPanel() {
    if (typeof view === 'undefined' || view !== 'editor') return;
    var w = typeof liveWidget === 'function' ? liveWidget(selected) : null; if (!arPortal(w)) return;
    var q = function (s) { return document.querySelector('.properties ' + s) || document.querySelector(s); };
    var spara = function () { if (typeof save === 'function') save(); if (typeof render === 'function') render(); if (typeof bind === 'function') bind(); };
    var el;
    if ((el = q('#lfpPalett'))) el.onchange = function (e) { w.fountainPalette = e.target.value; spara(); };
    // Enheten i <b> står kvar medan reglaget dras ("6 st" i panelramen): bara siffran byts.
    if ((el = q('#lfpPer'))) el.oninput = function (e) { w.fountainPerLike = Number(e.target.value) || 6; var b = e.target.parentElement.querySelector('b'); if (b) b.textContent = w.fountainPerLike + String(b.textContent || '').replace(/^[\d.,-]+/, ''); if (typeof save === 'function') save(); };
    if ((el = q('#lfpBubblor'))) el.onchange = function (e) { w.fountainAvatarHearts = e.target.checked; if (typeof save === 'function') save(); };
    if ((el = q('#lfpModell'))) el.onchange = function (e) { w.fountainHeartStyle = MODELLER[e.target.value] ? e.target.value : 'glass'; spara(); };
    if ((el = q('#lfpTest'))) el.onclick = function () { tappa(w, 15, { username: 'Testtittare', profileImage: 'assets/images/test-profile.svg', __exaktaTesthjartan: true }); };
  }
  function bindKatalog() {
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    var sektion = document.querySelector('.widget-catalog [data-like-fountain]');
    if (!sektion) return;
    // ETT KORT PER HJÄRTMODELL (David 2026-11-30: "den nya modeller ska visas varje modell för sig själv").
    // Nyckeln är catalog:likefountain:portal:modell:<id> (widget-factory.js 'likefountain.hjarta'). Paletten väljs
    // i panelen på vilket kort som helst. Palettkorten från oktober (catalog:likefountain:portal:<palett>) ritas
    // inte längre; nycklarna finns kvar för sparade layouter.
    Object.keys(MODELLER).forEach(function (m) {
      var key = 'catalog:likefountain:portal:modell:' + m;
      if (sektion.querySelector('[data-catalog-key="' + key + '"]')) return;
      var knapp = document.createElement('button');
      knapp.type = 'button'; knapp.dataset.catalogKey = key;
      knapp.innerHTML = '<i>♥</i><span><b></b><small>Stiger när tittarna tappar · live</small></span>';
      knapp.querySelector('b').textContent = 'Hjärtfontän · ' + MODELLER[m];
      knapp.onclick = function () {
        var w = root.VyraWidgets.create(key);
        state.widgets.push(w); selected = w.id; if (typeof save === 'function') save(); if (typeof render === 'function') render();
        if (typeof toast === 'function') toast(w.title + ' skapad');
      };
      sektion.appendChild(knapp);
    });
  }

  // Stil: förhandsbilden syns i studion, aldrig i sändningen, och inte medan fontänen lever.
  if (!document.getElementById('lfp-stil')) {
    var st = document.createElement('style'); st.id = 'lfp-stil';
    st.textContent = '.like-fountain-portal{position:absolute;overflow:visible;background:transparent}'
      + '.like-fountain-portal .lfp-still,.like-fountain-portal .lfp-duk{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}'
      + '.like-fountain-portal.lfp-live .lfp-still{opacity:0}'
      + '.overlay-output .like-fountain-portal:not(.lfp-still-vald) .lfp-still{display:none}';
    document.head.appendChild(st);
  }

  // PIXELVAKTENS REGI: stoppa klockan, töm dukarna och visa förhandsbilden även i overlay-läget.
  // Bilden är då helt bestämd av koden (samma platser, samma frö).
  root.VyraLikePortal = {
    stilla: function () {
      fryst = true; Object.keys(TILL).forEach(function (k) { delete TILL[k]; });
      var n = 0;
      document.querySelectorAll('.like-fountain-portal').forEach(function (b) {
        b.classList.remove('lfp-live'); b.classList.add('lfp-still-vald');
        var sv = b.querySelector('.lfp-still'); if (sv) sv.style.opacity = '';
        var cv = b.querySelector('canvas.lfp-duk'); if (cv) { var cx2 = cv.getContext('2d'); cx2.setTransform(1, 0, 0, 1, 0, 0); cx2.clearRect(0, 0, cv.width, cv.height); }
        n++;
      });
      return n;
    },
    tappa: function (id, antal, e) { var w = widgetar().filter(function (x) { return x.id === id; })[0]; if (w) tappa(w, antal, e); return !!w; },
    tillstand: function (id) { var t = TILL[id]; return t ? { hjartan: t.hj.length, bubblor: t.bubblor.length, ko: t.ko.length, form: !!t.form, aktiv: t.aktiv, tio: t.tio, studsar: t.studsar || 0,
      tittare: Array.from(t.tittarfarger.values()).map(function (p) { return { plats: p.plats, fnr: p.fnr, hjartan: p.hjartan, pausad: performance.now() / 1000 < (p.pausTill || 0) }; }), banor: t.hj.map(function (h) { return h.bana; }).concat(t.bubblor.map(function (b) { return b.bana; })) } : null; },
    platser: function () { return PLATS.map(function (p) { return { x: p.x, y: p.y, r: p.r }; }); },
    // ▶ Testa widget på klonen (vyra-fontan-panel.js). spelaPa ställer klonen i klockans lista, tappaPa och
    // stortHjarta gör det knapparna ♥ Testa och ✦ Testa stora hjärtat gjorde — men på klonens id, och glom tar
    // bort klonen och allt dess tillstånd. Inget av det skriver på widgeten eller sparar.
    spelaPa: function (nod, k) {
      if (!arPortal(k) || !nod || !nod.querySelector('canvas.lfp-duk')) return false;
      PROV[k.id] = k; delete TILL[k.id];
      return true;
    },
    tappaPa: function (k, antal, e) { if (!PROV[k.id]) return false; tappa(PROV[k.id], antal, e); return true; },
    // Samlingshjärtat är avstängt i den här modellen (2026-11-29): finns kvar i API:t för äldre anropare.
    stortHjarta: function () { return false; },
    MODELLER: MODELLER, modell: modell,
    glom: function (id) { delete PROV[id]; delete TILL[id]; delete SCEN[id]; },
    // Galleriets scen (katalog-scen.js): en kopia av designen (aldrig i state, aldrig sparad) får tittare som likar i
    // en lugn takt, tills scenen byter design eller duken lämnar sidan. Returnerar stoppet, eller null om rot inte
    // håller en portalfontän. Vid reducerad rörelse står förhandsbilden kvar.
    scenStart: function (rot, k) {
      var cv = rot && rot.querySelector && rot.querySelector('canvas.lfp-duk');
      if (!arPortal(k) || !cv || fryst) return null;
      try { if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return null; } catch (x) {}
      var id = 'katscen-' + (++scenNr), w = Object.assign({}, k, { id: id }), n = 0, timer = 0;
      var NAMN = ['mira', 'sara', 'leo', 'noah', 'elin', 'ali', 'nora'];
      PROV[id] = w; SCEN[id] = cv; delete TILL[id];
      function stopp() { clearInterval(timer); delete PROV[id]; delete TILL[id]; delete SCEN[id]; }
      function tryck() {
        if (!cv.isConnected) return stopp();
        var i = n++ % NAMN.length;
        tappa(w, 6 + (n % 5) * 5, { userId: 'scen-' + i, username: NAMN[i] });
      }
      tryck(); tryck();
      timer = setInterval(tryck, 420);
      return stopp;
    },
    provade: function () { return Object.keys(PROV); },
    // Det stora hjärtats hela förlopp i ms: hjärtana samlas (70 i sekunden), 1,2 s till poppen, 2,2 s uttoning.
    formMs: function () { return Math.round((FORM.mal.length / 70 + 1.2 + 2.2) * 1000); },
    // Längsta stigningen: hjärtan (1,04) och profilbilder (1,06) under höjdgränsen.
    stigMs: function () { return Math.round(STIG * Math.max(HJARTANS_STIG * 1.04, PROFILERNAS_STIG * 1.06) * 1000); },
    // Exakt det som ritas just nu (designens rum 432×768): för prov och mätning av överlapp.
    ritat: function (id) { var t = TILL[id], nu = performance.now() / 1000; if (!t) return [];
      return t.hj.map(function (h) { var L = hjartLage(t, h, nu); return { typ: 'hjarta', x: L.x, y: L.y, r: L.r, alfa: L.alfa, flyger: L.u < 1 }; })
        .concat(t.bubblor.map(function (b) { var L = bubblaLage(t, b, nu); return L && { typ: 'bild', x: L.x, y: L.y, r: L.r + 1.25, alfa: L.alfa, flyger: L.u < 1, stjarna: !!b.stjarna }; }).filter(Boolean)); },
    ARIT: ARIT
  };
  if (typeof render === 'function' && typeof view !== 'undefined') { try { render(); bind(); } catch (e) {} }
})(typeof window !== 'undefined' ? window : globalThis);
