// DEMOLAYOUTEN för startsidans telefon. Laddas bara av vyra-demo-lage.js, alltså bara när
// studio.html?overlay=1&demo=1 — och först när lagring och nätverk redan är avstängda.
//
// DAVIDS LAYOUT, EN WIDGET I TAGET. David 2026-12-02: "kolla på layout widget jag har sparat de ska du
// vissa ut en och en placering hur de funkar", och 2026-12-03: "jag vill inte alla ska synas samtigt
// som den gör kao skicka lion så kommer top gift med lion spelar upp och vem som skickar den, matchen
// tar slut mvp lyser upp och om de levlar ska du lyssa upp gardian kommer in den ska lyssa upp top
// like ska vissa hur ramarna snurrar och alternativ och det som är viktigt att vi har battel paket
// också". Widgetarna ur hans sparade layout plus Battle MVP och ett battle-paket. Diamantmålet,
// podiet, kampanjen och Senaste gåvogivare som stod här förut var inte hans val.
//
// EN HÄNDELSE TÄNDER EN WIDGET. Varje steg på startsidan skickar `live` med stegets händelser och
// vilken widget som är i fokus. Demon nollställer, låter händelserna gå in, och visar BARA den widget
// som händelsen gäller: zoomad, i full styrka. Resten syns inte (demoStil). Svaret { vyraDemoLive }
// kommer först när fokuswidgeten faktiskt syns, så att telefonen aldrig säger LIVE med en tom skärm
// (granskningen 2026-12-03, nionde varvet).
//
// RIKTIGA VÄGAR. Widgetarna är VYRA:s riktiga, skapade ur katalogen med VyraWidgets.create, och allt
// går in genom VyraLive.ingest, så som bryggan och servern levererar det:
//   likes och gåvor      → topplistorna, Top Gift och Top Streak räknar som i en sändning
//   battle start         → battle-fx-auto.js spelar battle-paketets Tap Tap-klipp i paketwidgeten
//   battle start/slut    → battle-mvp-session.js räknar matchens gåvor och tänder triggerBattleMvp
//   fanklubbsnivå 50     → fan-level-50-session.js → VyraFanLevel50.addAuto
//   gåvonivå {from,to}   → gifter-level-session.js → triggerGifterLevelUp
//   fanklubbsnivå {from,to} → fan-level-session.js → triggerFanLevelUp
//   guardian             → guardian-session.js → triggerGuardianEmblem
// Att gå via ingest och inte anropa triggern direkt är också det som tänder widgeten i overlayn
// (overlay-aktivering.js visar en widget först när en riktig händelse av rätt slag kommit). Ingen
// provgåva, inget __test. Inget ljud: all media i ramen spelas utan ljud.
//
// Zoomen, döljandet och ljudspärren är demons egna och gäller bara i den här ramen — widgetarna i
// studion och i OBS rörs inte.
//
// Startsidan styr med postMessage({ vyraDemo: '<händelse>', … }) från samma adress. Demon svarar
// { vyraDemoRedo: true } när den är redo. Okända händelser och meddelanden från andra adresser
// ignoreras.
(function (root) {
  'use strict';
  if (!root.VyraDemoLage || !root.VyraDemoLage.aktiv) return;

  // Overlayns koordinater är 432 × 768 (9:16, som en TikTok-skärm); i en 540 × 960-ruta ritas allt
  // 1,25 gånger större. Startsidan skalar ner rutan till telefonen. Placeringen följer Davids sparade
  // layout: topplistan uppe till vänster, Top Gift uppe till höger med Top Streak under, Fan Level 50
  // till vänster och Guardian i mitten. Battle-paketet är ett band i layoutens bredd, och firandena
  // (MVP, level up) står mitt i bild.
  var LAYOUT = [
    ['toplike', 'catalog:toplike:ljusring:vanster', { x: 64, y: 78, width: 210, widgetScale: 0.64, tlnRam: 'guld', tlnLevande: 'snurra', tlnTextStorlek: 100 }],
    ['topgift', 'catalog:topgift:premium:neon', { x: 262, y: 64, widgetScale: 0.56 }],
    ['streak', 'catalog:topstreak:design:2', { x: 296, y: 262, width: 116 }],
    ['paket', 'catalog:glovesnipe:pinkPrincess:pack:2', { x: 0, y: 300, width: 432 }],
    ['mvp', 'catalog:battlemvp:royal', { x: 76, y: 200 }],
    ['fl50', 'catalog:fanlevel50:royal', { x: 18, y: 318, width: 156, fanl50Design: 'royal', fanl50Mode: 'slideshow', fanl50Source: 'auto' }],
    ['gifter', 'catalog:gifterlevel:profile', { x: 80, y: 220, width: 270 }],
    ['fan', 'catalog:fanlevel:layout:ascend', { x: 66, y: 200 }],
    ['guardian', 'catalog:guardianemblem:1', { x: 136, y: 280, width: 160, height: 228 }]
  ];
  // BILDERNA I DEMON (David 2026-12-03, "byt ut"): Fan Level 50 visar Fly Love-kortet, den enda av
  // katalogens fyra designer utan en målad figur (Zeus, örnen och lejonen har en). Guardian visar
  // guldmodellens första praktsteg, "Ram": vingar och ram utan hjorten och kristallerna. Bara demons
  // val ändras; widgetarna och katalogen är desamma i studion.
  // Firanden och klipp byts mot nya widgetar vid nollställning, så att inget av dem (video, nivåtext,
  // utgångsanimation) ligger kvar över nästa steg.
  var NYA = { paket: 1, mvp: 1, gifter: 1, fan: 1, guardian: 1 };
  // Battle-paketet som spelas: Pink Princess. Startsidan skriver paketets namn i telefonen
  // (granskningen 2026-12-03, tionde varvet: ett paket som byttes mellan varven gick inte att namnge).
  var PAKET = 'pinkPrincess';
  var GAVOR = {
    Rose: { giftId: 5655, diamondCount: 1 },
    Lion: { giftId: 6369, diamondCount: 29999 },
    Galaxy: { giftId: 11046, diamondCount: 1000 }
  };
  // Lion-gåvans egen animation från TikToks server, samma länk som bryggan skickar med gåvan. Top Gift
  // spelar den på kortets gåvosida (topgift-video.js).
  var LEJON_VIDEO = 'https://sf16-webcast.tiktokcdn.com/obj/maliva/webcast-va/resource/0a7c24a91de2bd8356a6c0f6496feb43.zip';
  var lopnr = 0, ramTimer = null;
  // Avatar 1: den enda profilbild exemplet använder (Davids regel).
  var AVATAR_1 = 'assets/images/test-profile.svg';

  // Guardian-emblemet skriver sin banderoll och undertext på svenska eller engelska. I telefonen
  // följer det startsidans språk, inte webbläsarens.
  function sprak() {
    try { var L = root.parent && root.parent.VyraLang; return L && typeof L.current === 'function' && L.current() === 'en' ? 'en' : 'sv'; } catch (e) { return 'sv'; }
  }
  function skapa(rad) {
    var w = Object.assign(root.VyraWidgets.create(rad[1]), rad[2]);
    w.vyraDemo = rad[0];
    if (w.type === 'templateGuardianEmblem') w.guardianLang = sprak();
    if (rad[0] === 'paket') w.boostPack = PAKET;
    return w;
  }
  function widget(nyckel) { return state.widgets.filter(function (w) { return w.vyraDemo === nyckel; })[0]; }
  function nod(nyckel) {
    var w = widget(nyckel);
    return w ? root.document.querySelector('.canvas [data-id="' + w.id + '"]') : null;
  }
  function syns(el) {
    if (!el || !el.getClientRects().length) return false;
    var cs = root.getComputedStyle(el), b = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.5 && b.width > 4 && b.height > 4 && !el.classList.contains('widget-hidden');
  }

  function person(namn) { return { uniqueId: namn, username: namn, nickname: namn }; }
  function ingest(o) {
    root.VyraLive.ingest(Object.assign({ id: 'demo-' + (++lopnr) + '-' + Date.now(), timestamp: new Date().toISOString() }, o));
  }
  function gava(namn, giftName, antal, video, extra) {
    var g = GAVOR[giftName]; if (!g) return;
    antal = antal || 1;
    // `count` som bryggan skickar (tiktok-bridge/normalizer.js); `giftVideo` är länken bryggan lägger
    // på gåvor som har en egen animation.
    ingest(Object.assign(person(namn), {
      type: 'gift', giftName: giftName, giftId: g.giftId, repeatCount: antal, count: antal,
      diamondCount: g.diamondCount, coins: g.diamondCount * antal
    }, video ? { giftVideo: LEJON_VIDEO } : {}, extra || {}));
  }

  // ---- fokus och inzoomning ------------------------------------------------------------------------
  // Ytan i telefonen där en widget får stå: under EXEMPEL-etiketten och ovanför chatten, i overlayns
  // koordinater (bredden 432). Uppmätt mot startsidans telefon på dator och iPhone 14: EXEMPEL slutar
  // vid ~115, matchstapeln vid ~214 och chatten börjar vid ~732 (granskningen 2026-12-03, tionde
  // varvet: Gifter Level Ups ring gick in i EXEMPEL). Under en match står stapeln överst, så ytan
  // börjar under den.
  var YTA = { x: 14, y: 132, w: 404, h: 590 };
  var YTA_MATCH = { x: 14, y: 222, w: 404, h: 500 };
  var MAX_ZOOM = 2.1;
  // Guardian-emblemets banderoll och namn är bredare än widgetens ruta; med full zoom klipptes
  // "BESKYDDARE" vid telefonens kanter. Battle-paketets band ska stå i hela bredden.
  // Gifter Level Up fyllde allt från EXEMPEL till chatten (tolfte varvet); den står nu fritt med luft.
  var MAX_ZOOM_FOR = { guardian: 1.4, paket: 1.25, streak: 3, gifter: 1.25 };
  var fokusNyckel = null, fokusTimers = [];
  function sattZoom(s, x, y) {
    var h = root.document.documentElement.style;
    h.setProperty('--vyra-demo-s', String(s));
    h.setProperty('--vyra-demo-x', x + 'px');
    h.setProperty('--vyra-demo-y', y + 'px');
  }
  // VAD SOM SYNS AV WIDGETEN, inte dess ruta (granskningen 2026-12-03, elfte varvet). Top Like och
  // Top Streak stod till vänster om telefonens mitt: rutan är bredare än det som ritas (namnkolumnen
  // är ett block i hela bredden, streakens ruta har tom yta till höger). Zoomen centreras nu på det
  // som faktiskt syns — text mäts med sina tecken (Range), bilder, video och dekor med sina rutor.
  // Det som sticker ut ur rutan (Top Likes placeringssiffror) räknas med, men bara måttligt
  // utstickande delar, så att ett helskärmslager inte drar ut ytan. Hittas inget används rutan.
  function innehall(el) {
    var b0 = el.getBoundingClientRect(), mx = b0.width * 0.25, my = b0.height * 0.25;
    var b = null, doc = root.document;
    function ta(q) {
      if (!q || q.width < 1 || q.height < 1) return;
      if (q.left < b0.left - mx || q.right > b0.right + mx || q.top < b0.top - my || q.bottom > b0.bottom + my) return;
      if (!b) b = { left: q.left, top: q.top, right: q.right, bottom: q.bottom };
      else { b.left = Math.min(b.left, q.left); b.top = Math.min(b.top, q.top); b.right = Math.max(b.right, q.right); b.bottom = Math.max(b.bottom, q.bottom); }
    }
    function synlig(d) {
      for (var n = d; n && n !== el.parentNode; n = n.parentElement) {
        var cs = root.getComputedStyle(n);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
      }
      return true;
    }
    Array.prototype.forEach.call(el.querySelectorAll('*'), function (d) {
      if (!d.getClientRects().length) return;
      var media = /^(IMG|VIDEO|CANVAS|SVG|svg)$/.test(d.tagName);
      var harText = Array.prototype.some.call(d.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
      var ledig = !d.children.length && !harText;   // dekor: ringar, glöd, linjer
      if (!media && !harText && !ledig) return;
      if (!synlig(d)) return;
      if (harText) {
        Array.prototype.forEach.call(d.childNodes, function (n) {
          if (n.nodeType !== 3 || !n.nodeValue.trim()) return;
          var r = doc.createRange(); r.selectNodeContents(n); ta(r.getBoundingClientRect());
        });
      } else ta(d.getBoundingClientRect());
    });
    b = b || { left: b0.left, top: b0.top, right: b0.right, bottom: b0.bottom };
    b.width = b.right - b.left; b.height = b.bottom - b.top;
    return b;
  }
  function rikta() {
    var html = root.document.documentElement, stil = root.document.querySelector('style[data-vyra-demo-fokus]');
    var w = fokusNyckel && widget(fokusNyckel), el = fokusNyckel && nod(fokusNyckel);
    // Bara widgeten i fokus syns. Regeln skrivs per id: studion ritar om duken, men id:t står kvar.
    if (stil) stil.textContent = w ? '.canvas>.widget:not([data-id="' + w.id + '"]){opacity:0!important;visibility:hidden!important}' : '';
    html.classList.toggle('vyra-demo-fokus', !!w);
    if (!syns(el)) { sattZoom(1, 0, 0); return; }
    // Rutan mäts med zoomen på och räknas tillbaka till overlayns koordinater. Zoomen glider (0,9 s),
    // så rutan räknas tillbaka med den zoom som RITAS just nu, inte med målet i variablerna
    // (femtonde varvet: en mätning mitt i glidningen satte Top Like ~50 px till höger på första skärmen).
    var k = root.innerWidth / 432, cs = root.getComputedStyle(html);
    var s0 = parseFloat(cs.getPropertyValue('--vyra-demo-s')) || 1, x0 = parseFloat(cs.getPropertyValue('--vyra-demo-x')) || 0, y0 = parseFloat(cs.getPropertyValue('--vyra-demo-y')) || 0;
    var yta = root.document.querySelector('.workarea'), m = yta && /^matrix\(([^)]+)\)$/.exec(root.getComputedStyle(yta).transform);
    if (m) { m = m[1].split(',').map(parseFloat); if (m[0] > 0) { s0 = m[0]; x0 = m[4]; y0 = m[5]; } }
    var b = innehall(el);
    var r = { x: (b.left - x0) / s0 / k, y: (b.top - y0) / s0 / k, w: b.width / s0 / k, h: b.height / s0 / k };
    var Y = fokusNyckel === 'paket' || fokusNyckel === 'mvp' ? YTA_MATCH : YTA;
    var s = Math.max(1, Math.min(MAX_ZOOM_FOR[fokusNyckel] || MAX_ZOOM, Y.w / r.w, Y.h / r.h));
    var cx = Y.x + Y.w / 2, cy = Y.y + Y.h / 2;
    sattZoom(+s.toFixed(3), Math.round((cx - (r.x + r.w / 2) * s) * k), Math.round((cy - (r.y + r.h / 2) * s) * k));
  }
  function fokus(nyckel) {
    fokusTimers.forEach(clearTimeout); fokusTimers = [];
    fokusNyckel = nyckel && widget(nyckel) ? nyckel : null;
    rikta();
    // En widget som just fått sin första händelse (eller ett firande som just börjat) har ingen ruta
    // förrän den ritats; sikta om när den finns.
    [120, 500, 1300, 2600].forEach(function (ms) { fokusTimers.push(root.setTimeout(rikta, ms)); });
  }

  // TOP LIKE: RAMEN SNURRAR. Ramen snurrar med widgetens eget läge "Ramen snurrar" (tlnLevande).
  // Tionde varvet bytte ram var 1,6:e sekund för att visa alternativen; tolfte varvet: då såg heron
  // och kvällens 20:02 olika ut beroende på när man tittade. Nu står guldramen hela steget, och
  // stegets text säger att studion har 21 ramar.
  function ramar() {
    clearInterval(ramTimer); ramTimer = null;
    var w = widget('toplike'); if (w) w.tlnRam = 'guld';
  }


  // TOP GIFT VISAR GÅVAN FÖRST (elfte varvet). Kortet vänder sig för alltid mellan profilen och
  // gåvan (studio.css vyraFlipSmooth: profilen 0–43 % av varvet, gåvan 50–93 %), och varvet börjar på
  // profilen. I telefonen ska Lion synas när steget börjar, så demon lägger vändningens fas mitt i
  // varvet. Telefonen skickar Lion utan gåvovideo (David 2026-12-03: gåvans ikon, inte videons
  // beskurna lejonhuvud), så varvet är kortets egna 10 s och gåvosidan stod bara drygt 4 s. Demon
  // ger varvet 16 s, så att varje sida står i ungefär 7 s. VyraFlip skriver sin egen fas på noden
  // vid varje gåva, därför en regel i demons stil. Kortet fortsätter att vända efteråt, och regeln
  // tas bort vid nästa steg.
  var GAVA_VARV = 16;
  function gavaStil() {
    var d = root.document, s = d.querySelector('style[data-vyra-demo-gava]');
    if (!s) { s = d.createElement('style'); s.setAttribute('data-vyra-demo-gava', ''); (d.head || d.documentElement).appendChild(s); }
    return s;
  }
  function gavosidanForst() {
    var w = widget('topgift'); if (!w) return;
    var nod = '.vyra-topgift[data-id="' + w.id + '"].play ';
    // Kronan står ovanför kortet och svävade över Lion-ikonen på gåvosidan (fjortonde varvet). Den
    // följer vändningen: syns över profilbilden (0–43 %), tonar bort medan kortet vänder till gåvan
    // och är borta medan gåvan syns (50–93 %). Samma längd och fas som vändningen.
    gavaStil().textContent = nod + '.vyra-flip{animation-duration:' + GAVA_VARV +
      's!important;animation-delay:-' + (GAVA_VARV / 2) + 's!important}' +
      nod + '.tgd-kronfaste{animation:vyraDemoKrona ' + GAVA_VARV + 's linear -' + (GAVA_VARV / 2) + 's infinite}' +
      '@keyframes vyraDemoKrona{0%,43%{opacity:1}47%,93%{opacity:0}97%,100%{opacity:1}}';
  }

  // NOLLSTÄLL: varje steg på startsidan visar ett facit, inte en summa av allt som skickats sedan sidan
  // öppnades. Samma väg som en sändning som tar slut och en ny som börjar (`vyra-session-ended`, sedan
  // `live:start` på vyra-live-session): alertkön (runtime-controls.js) och battle-sessionen töms,
  // topplistorna och rekordet börjar om, och overlay-aktivering.js döljer allt igen tills nästa
  // händelse. Fan Level 50-tavlans lista töms med tavlans egen ingång.
  function nollstall() {
    fokus(null); ramar(false);
    gavaStil().textContent = '';
    var F = root.VyraFanLevel50, tavla = F && typeof F.roster === 'function' ? F.roster() : [];
    tavla.forEach(function (m) { F.remove(m.name); });
    state.widgets = state.widgets.map(function (w) {
      if (!NYA[w.vyraDemo]) return w;
      return skapa(LAYOUT.filter(function (r) { return r[0] === w.vyraDemo; })[0]);
    });
    state.widgets.forEach(function (w) { w.hidden = false; });
    if (root.VyraDemo) root.VyraDemo.widgets = state.widgets;
    root.dispatchEvent(new CustomEvent('vyra-session-ended', { detail: { orsak: 'demo' } }));
    // SAMMA SIFFROR VARJE GÅNG (elfte varvet: Gifter visade 25→26 på dator och 24→25 på mobil).
    // Nivåsessionerna minns vilka höjningar de visat (samma namn och nivå visas en gång per sida).
    // Demon glömmer dem vid varje steg med sessionernas egen ingång, så att startsidan kan skicka
    // samma nivå varje gång. Fan Level-sessionen lyssnar inte på vyra-session-ended.
    ['VyraGifterLevel', 'VyraFanLevel'].forEach(function (n) { var S = root[n]; if (S && typeof S.glom === 'function') S.glom(); });
    root.dispatchEvent(new CustomEvent('vyra-live-session', { detail: { event: 'live:start', at: Date.now() } }));
    root.render();
    // Tavlan ritar om duken 300 ms efter att listan ändrats (fan-level-50.js schedule). Den
    // omritningen byter ut noderna, så ett firande som tänts innan dess försvinner.
    return tavla.length ? 400 : 0;
  }

  // En händelse från startsidan: [typ, data].
  var SLAG = {
    likes: function (d) { (d.lista || []).forEach(function (r) { ingest(Object.assign(person(r[0]), { type: 'like', count: r[1], likeCount: r[1] })); }); },
    gava: function (d) { gava(d.namn || 'sara', d.gava || 'Lion', d.antal, !!d.video); },
    // Matchen: bryggan skickar battle med battleStatus när en match börjar och slutar. Gåvorna mellan
    // start och slut avgör MVP (battle-mvp-session.js), och när matchen börjar spelar battle-paketet
    // sitt Tap Tap-klipp (battle-fx-auto.js; paketwidgeten i layouten är paketvalet). `kvar` är
    // TikToks återstående sekunder: en match som redan pågått en stund får inget Tap Tap i efterhand.
    battle: function (d) {
      var e = { type: 'battle', battleStatus: d.status || 'start', battleId: d.id || 'demo-match' };
      if (d.kvar) e.remainingSec = d.kvar;
      // Slutresultatet, med bryggans fältnamn (normalizer.js battleFields).
      if (d.oss != null) { e.scoreUs = d.oss; e.scoreThem = d.dem || 0; }
      ingest(e);
    },
    // Fan Level 50: TikTok skickar fanklubbsnivån på tittarens händelser. Nivå 50 lägger tittaren på
    // tavlan.
    fl50: function (d) { ingest(Object.assign(person(d.namn || 'noah'), { type: 'chat', comment: d.text || 'hej!', teamLevel: 50, fanClubLevel: 50, isTeamMember: true })); },
    // Gåvonivån stiger av gåvor, så höjningen kommer på en gåva — som i en sändning. Servern stämplar
    // höjningen med {from,to} (viewer-levels.js).
    gifter: function (d) {
      var niva = d.niva || 25;
      gava(d.namn || 'leo', d.gava || 'Galaxy', 1, false, { gifterLevel: niva, gifterLevelUp: { from: niva - 1, to: niva } });
    },
    fan: function (d) {
      var niva = d.niva || 12;
      ingest(Object.assign(person(d.namn || 'mira'), { type: 'chat', comment: d.text || 'yes!', teamLevel: niva, fanClubLevel: niva, isTeamMember: true, fanLevelUp: { from: niva - 1, to: niva } }));
    },
    // Guardian ritar en grå siluett när händelsen saknar bild, medan de andra widgetarna faller
    // tillbaka på avatar 1. I telefonen får elin avatar 1 som alla andra (trettonde varvet).
    // En ny följare (följarmålet i spellayouten).
    folj: function (d) { ingest(Object.assign(person(d.namn || 'noah'), { type: 'follow' })); },
    guardian: function (d) { ingest(Object.assign(person(d.namn || 'elin'), { type: 'guardian', profileImage: AVATAR_1 })); }
  };
  function spela(lista) {
    (Array.isArray(lista) ? lista : []).forEach(function (h) {
      if (Array.isArray(h) && SLAG[h[0]]) SLAG[h[0]](h[1] || {});
    });
  }

  // NYTT PÅ HEM (David 2026-12-06: "widget där nere ska de inte vara bild, de ska vara fungerande").
  // Studions Hem visade nyheterna (Like Fountain, Gift Campaign, Gaming overlay) som stillbilder. Nu
  // står nyheten levande i en ram: studio.html?overlay=1&demo=1&nytt=1 börjar tom, och Hem skickar
  // { vyraDemo: 'visa', vad } för den nyhet som ska synas. Demon bygger nyhetens widgetar ur katalogen
  // (samma nycklar som studion) och låter händelser droppa in i en lugn takt, genom samma ingest som
  // telefonens steg. Placeringen är i overlayns koordinater (432 × 768). När widgetarna ritats mäter
  // demon ytan de tar och skickar den till Hem ({ vyraDemoRuta: [x, y, b, h] }), som zoomar in på den.
  var VISNINGAR = {
    likefountain: {
      // David 2026-12-09: rutan såg tom ut. Neonkonturens tunna hjärtan i en lugn takt syntes knappt när
      // hela den 740 px höga widgeten skalades ner i rutan, och mellan skurarna var den helt tom. Nu:
      // Glansigt glas (fyllda hjärtan), sju tittare som trycker i tät takt, och rutan zoomar in på den
      // nedre delen av fontänen där hjärtana faktiskt syns (`underdel`).
      // En tittare som trycker många gånger i rad ger fler hjärtan (like-fountain-portal.js hjartanFor).
      layout: [['nytt', 'catalog:likefountain:portal:modell:glass', { fountainPerLike: 15 }]],
      takt: 140,
      underdel: 0.5,
      h: function (n) { var namn = ['mira', 'sara', 'leo', 'noah', 'elin', 'ali', 'nora'][n % 7]; return [['likes', { lista: [[namn, 30 + (n % 5) * 12]] }]]; }
    },
    // Gåvoraketerna (2026-12-08): gåvan skjuts upp som en raket och slår ut i givarens bild och namn.
    gavoraketer: {
      layout: [['nytt', 'catalog:giftfireworks:raketer', {}]],
      // En gåva i taget med 3–5 raketer (antalet är styrkan), så att nästa skjuts när den förra visat sitt namn.
      takt: 5000,
      enIBorjan: true,
      // Widgeten fyller hela duken, men raketerna slår ut i dess övre mitt: rutan visar den delen.
      ruta: [16, 100, 400, 420],
      h: function (n) { var g = ['Rose', 'Galaxy', 'Lion', 'Rose'][n % 4]; return [['gava', { namn: ['sara', 'leo', 'mira', 'noah'][n % 4], gava: g, antal: 3 + (n % 3) }]]; }
    },
    // Chattspelen (2026-12-08) har ett eget provlopp med testtittare (kulrace.js / dragkamp.js `testa`): samma
    // lopp som streamern ser när hen trycker ▶ Testa i panelen. Det körs på nytt var `takt` ms.
    kulrace: {
      layout: [['nytt', 'catalog:vyrapaket:kulrace', {}]],
      takt: 45000,
      kor: function (w) { if (root.VyraKulrace) root.VyraKulrace.testa(w); }
    },
    dragkamp: {
      layout: [['nytt', 'catalog:vyrapaket:dragkamp', {}]],
      takt: 55000,
      kor: function (w) { if (root.VyraDragkamp) root.VyraDragkamp.testa(w); }
    },
    giftcampaign: {
      layout: [['nytt', 'catalog:giftcampaign:karusell:landscape', { y: 300 }]],
      takt: 2200,
      h: function (n) { var g = ['Rose', 'Galaxy', 'Rose', 'Lion'][n % 4]; return [['gava', { namn: ['sara', 'leo', 'mira', 'noah'][n % 4], gava: g, antal: g === 'Rose' ? 5 : 1 }]]; }
    },
    gaming: {
      layout: ['bakgrund', 'kameraram', 'spelram', 'lista', 'gifter', 'mal', 'kampanj4'].map(function (del) {
        return ['spel-' + del, 'catalog:spellayout:fortnite:' + del, {}];
      }),
      takt: 1400,
      h: function (n) {
        var namn = ['mira', 'sara', 'leo', 'noah', 'elin'][n % 5];
        if (n % 3 === 2) return [['gava', { namn: namn, gava: n % 6 === 5 ? 'Galaxy' : 'Rose', antal: 1 + (n % 4) }]];
        if (n % 3 === 1) return [['folj', { namn: namn }]];
        return [['likes', { lista: [[namn, 10 + n * 3]] }]];
      }
    }
  };
  var visaTimer = null, visaVad = null;
  function visa(vad) {
    var v = VISNINGAR[vad];
    clearInterval(visaTimer); visaTimer = null;
    if (!v) return;
    visaVad = vad;
    fokus(null);
    root.dispatchEvent(new CustomEvent('vyra-session-ended', { detail: { orsak: 'demo' } }));
    state.widgets = v.layout.map(skapa);
    if (root.VyraDemo) root.VyraDemo.widgets = state.widgets;
    root.dispatchEvent(new CustomEvent('vyra-live-session', { detail: { event: 'live:start', at: Date.now() } }));
    root.render();
    var n = 0;
    var droppa = v.kor
      // Spelet tar emot chatten direkt (hantera), förbi ingest. En vanlig chattrad först låter widgeten tändas
      // (overlay-aktivering.js), som i en sändning där någon skrivit i chatten.
      ? function () {
        if (visaVad !== vad) return;
        ingest(Object.assign(person('mira'), { type: 'chat', comment: 'hej!' }));
        state.widgets.forEach(function (w) { v.kor(w); });
      }
      : function () { if (visaVad === vad) spela(v.h(n++)); };
    // Några händelser direkt, så att nyheten inte står tom (overlay-aktivering.js visar en widget först
    // när den fått sin första händelse), sedan en i taget. Ett chattspel startar sitt provlopp en gång.
    root.setTimeout(function () { droppa(); if (!v.kor && !v.enIBorjan) { droppa(); droppa(); } }, 350);
    visaTimer = root.setInterval(droppa, v.takt);
    // Widgetarna syns först efter sin första händelse, och firanden växer en stund; mät två gånger.
    [900, 2200].forEach(function (ms) { root.setTimeout(function () { if (visaVad === vad) ruta(vad); }, ms); });
  }
  function ruta(vad) {
    var fast = VISNINGAR[vad] && VISNINGAR[vad].ruta;
    if (fast) { if (root.parent && root.parent !== root) root.parent.postMessage({ vyraDemoRuta: fast.slice(), vad: vad }, root.location.origin); return; }
    var k = root.innerWidth / 432, r = null;
    root.document.querySelectorAll('.canvas > .widget').forEach(function (el) {
      if (!syns(el)) return;
      var b = el.getBoundingClientRect();
      r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom };
    });
    if (!r || !root.parent || root.parent === root) return;
    var del = VISNINGAR[vad] && VISNINGAR[vad].underdel;
    if (del) r.t = r.b - (r.b - r.t) * del;
    var luft = 12;
    root.parent.postMessage({ vyraDemoRuta: [r.l / k - luft, r.t / k - luft, (r.r - r.l) / k + 2 * luft, (r.b - r.t) / k + 2 * luft].map(Math.round), vad: vad }, root.location.origin);
  }

  var HANDELSER = {
    nollstall: function () { nollstall(); },
    // INNAN LIVE (19:55): overlayn är tom — länken ligger i OBS, men inget har hänt än.
    tom: function () {
      nollstall();
      state.widgets.forEach(function (w) { w.hidden = true; });
      root.render();
    },
    // TELEFONEN GÅR LIVE MED SIN HÄNDELSE (granskningen 2026-12-03, nionde varvet). Nollställningen,
    // händelserna och fokus sker i samma uppgift, och svaret { vyraDemoLive } går först när widgeten
    // i fokus syns. Startsidan byter till "LIVE nu" på det svaret, aldrig före. `gavor` är den äldre
    // formen (bara gåvor) och fungerar som förut.
    live: function (d) {
      var vila = nollstall();
      if (d.widget) fokus(d.widget);
      if (d.widget === 'toplike') ramar(true);
      var svar = function () { if (root.parent && root.parent !== root) root.parent.postMessage({ vyraDemoLive: d.id || true }, root.location.origin); };
      // Händelserna går in EFTER att duken ritats om: en omritning efteråt byter ut noderna, och då
      // försvinner ett firande som redan tänts på den gamla noden (fan-active, ge-active, mvp-active).
      var spelaNu = function () {
        (Array.isArray(d.gavor) ? d.gavor : []).forEach(function (g) { gava(g.namn || 'sara', g.gava || 'Lion', g.antal); });
        spela(d.handelser);
        // Fan Level 50-tavlan ritar sin nya lista först 300 ms efter att listan ändrats, men tänds
        // (overlay-aktivering.js) direkt av händelsen — och utan lista visar den sina exempelnamn.
        // Den ritas om här, med den nya listan. Den är inget firande, så inget går förlorat.
        if (!d.widget || d.widget === 'fl50') root.render();
        if (d.widget === 'topgift') gavosidanForst();
        if (!d.widget) return svar();
        // Firandena går genom alertkön och ritas en stund efter händelsen. Svara när widgeten syns,
        // och senast efter 3 s (då är något fel, och telefonen ska ändå inte stå kvar i "Inte live än").
        var forsok = 0;
        (function vanta() {
          if (syns(nod(d.widget)) || ++forsok > 60) { rikta(); return svar(); }
          root.setTimeout(vanta, 50);
        })();
      };
      if (vila) root.setTimeout(spelaNu, vila); else spelaNu();
    },
    // Fler händelser i samma steg (likes som räknar upp, en streak som växer).
    handelser: function (d) { spela(d.lista); },
    fokus: function (d) { fokus(d.widget || null); },
    // En nyhet på studions Hem (VISNINGAR ovan).
    visa: function (d) { visa(d.vad); }
  };

  // Demons egen stil, bara i den här ramen (overlay=1&demo=1). Den riktiga widgetens utseende i en
  // sändning rörs inte.
  function demoStil() {
    var d = root.document, s = d.createElement('style');
    s.setAttribute('data-vyra-demo-stil', '');
    s.textContent =
      // Zoomen: arbetsytan (som håller den skalade duken) flyttas och förstoras mot widgeten i fokus.
      // Variablerna står på <html> och överlever att studion ritar om duken.
      'html.overlay-output .workarea{transform-origin:0 0;transform:translate(var(--vyra-demo-x,0px),var(--vyra-demo-y,0px)) scale(var(--vyra-demo-s,1));' +
      'transition:transform .9s cubic-bezier(.3,.7,.2,1)}' +
      'html.vyra-demo-fokus .canvas>.widget{transition:opacity .4s ease}' +
      // Fan Level Up: introhjärtat flyger inte över namnet; märket står vid nivåsiffran från början
      // (samma slutbild som widgeten visar vid reducerad rörelse), och golvets glödlinje ritas inte.
      '.fan-level-up .fa-mark-golv{display:none!important}' +
      // Battle-paketets klipp: röken går ut till videons nederkant och slutade i en rak linje
      // (elfte varvet). I telefonen tonar klippets nedersta del ut.
      '.battle-pack-full .pack-fx-video,.battle-pack-full .pack-fx-poster{-webkit-mask-image:linear-gradient(#000 70%,transparent);mask-image:linear-gradient(#000 70%,transparent)}' +
      '.fan-level-up.fhm .fhm-hjarta{visibility:hidden!important}' +
      '.fan-level-up.fhm .fhm-markhjarta{visibility:visible!important}' +
      // LÄSBAR I TELEFONEN (trettonde varvet). Telefonen ritar overlayn i ungefär en tredjedel av
      // dess storlek, så widgetarnas småtext blev 5–10 px på en datorskärm. Uppmätt (smatext-mätningen
      // på 1440 × 900) och förstorat till minst ~12 px, bara i demon: Top Streaks STREAK, Gifter Level
      // Ups NY NIVÅ UPPLÅST och nivåbricka, Fan Level Ups LEVEL UP och Guardians namn och undertext.
      // Top Likes banderoll (NY ETTA!) och klätterpil blev 5 px och står inte kvar länge nog att läsas
      // i ett exempel; de visas inte i telefonen.
      '.vyra-toplike :is(.tl-banderoll,.tl-pil){display:none!important}' +
      '.vyra-streak .approved-streak-copy em small{font-size:.78em!important}' +
      '.gifter-level-up>p{zoom:1.6}' +
      '.gifter-level-up .gifter-level-badge{zoom:1.15}' +
      '.fan-level-up .fa-ny .fa-etikett{zoom:1.45}' +
      // Guardian: Cinzel med 78 % opacitet blev en grå antikva på 10 px. I telefonen står namnet och
      // undertexten i sidans typsnitt och full färg, med samma skugga som chatten.
      '.guardian-emblem :is(.ge-namn,.ge-undertext){font-family:var(--natt-font,system-ui,sans-serif);letter-spacing:0;text-shadow:0 1px 3px #000}' +
      '.guardian-emblem .ge-namn{font-weight:700}' +
      '.guardian-emblem .ge-undertext{zoom:1.25;color:#f5f0e6;font-weight:550}' +
      '@media (prefers-reduced-motion:reduce){html.overlay-output .workarea{transition:none}}';
    (d.head || d.documentElement).appendChild(s);
    var f = d.createElement('style');
    f.setAttribute('data-vyra-demo-fokus', '');
    (d.head || d.documentElement).appendChild(f);
  }

  // INGET LJUD. Startsidan spelar aldrig upp ljud för en besökare: video och ljud i ramen spelas
  // utan ljud, ljudmotorer startar pausade och ingenting läses upp.
  function tyst() {
    var M = root.HTMLMediaElement && root.HTMLMediaElement.prototype;
    if (M && !M.__vyraDemoTyst) {
      var spela = M.play;
      M.play = function () { this.muted = true; this.volume = 0; return spela.apply(this, arguments); };
      M.__vyraDemoTyst = true;
    }
    ['AudioContext', 'webkitAudioContext'].forEach(function (n) {
      var A = root[n]; if (typeof A !== 'function') return;
      A.prototype.resume = function () { return Promise.resolve(); };
      var Tyst = function (o) { var c = new A(o); try { c.suspend(); } catch (e) {} return c; };
      Tyst.prototype = A.prototype;
      try { root[n] = Tyst; } catch (e) {}
    });
    if (root.speechSynthesis) { try { root.speechSynthesis.speak = function () {}; } catch (e) {} }
  }

  // NAMNEN UTAN @ (fjortonde varvet). Fan Level Up skriver "@mira" (media.js fanNamnHtml), medan alla
  // andra widgetar i telefonen skriver namnet utan @. I demon tas snabel-a:t bort när namnet ritas.
  function utanSnabel() {
    var d = root.document;
    var fixa = function () {
      d.querySelectorAll('.fan-level-up .fa-namn, .fan-level-up [data-fhm="namn"]').forEach(function (n) {
        if (n.children.length === 0 && /^\s*@/.test(n.textContent)) n.textContent = n.textContent.replace(/^\s*@/, '');
      });
    };
    new root.MutationObserver(fixa).observe(d.body || d.documentElement, { subtree: true, childList: true, characterData: true });
    fixa();
  }

  function klar() {
    return typeof root.render === 'function' && root.VyraWidgets && root.VyraLive && typeof root.VyraLive.ingest === 'function';
  }

  function starta() {
    root.toast = function () {};
    tyst();
    // nytt=1: ramen på studions Hem som visar en nyhet. Den börjar tom och får sina widgetar av 'visa'.
    var widgets = /[?&]nytt=1(&|$)/.test(root.location.search) ? [] : LAYOUT.map(skapa);
    // `state` är studions egen (const i studio.js). I demoläget finns ingen sparad layout att ta
    // hänsyn till — lagringen är tom och i minnet.
    state.widgets = widgets;
    demoStil();
    utanSnabel();
    root.render();
    root.addEventListener('resize', function () { if (fokusNyckel) rikta(); });
    root.VyraDemo = {
      widgets: widgets,
      skicka: function (namn, d) { var f = HANDELSER[namn]; if (f) f(d || {}); return !!f; }
    };
    root.addEventListener('message', function (e) {
      if (e.origin !== root.location.origin || !e.data || typeof e.data.vyraDemo !== 'string') return;
      root.VyraDemo.skicka(e.data.vyraDemo, e.data);
    });
    if (root.parent && root.parent !== root) root.parent.postMessage({ vyraDemoRedo: true }, root.location.origin);
  }

  (function vanta(forsok) {
    if (klar()) return starta();
    if (forsok > 300) return;   // 30 s utan studio — ge upp tyst
    root.setTimeout(function () { vanta(forsok + 1); }, 100);
  })(0);
})(window);
