// DEMOLAYOUTEN för startsidans telefon. Laddas bara av vyra-demo-lage.js, alltså bara när
// studio.html?overlay=1&demo=1 — och först när lagring och nätverk redan är avstängda.
//
// Widgetarna är VYRA:s riktiga, skapade ur katalogen med VyraWidgets.create, och händelserna går
// samma väg som i en sändning: gåvor genom VyraLive.ingest (topplista, kampanj, mål och alert räknar
// som vanligt — i minnet), fan level genom widgetens egen ingång.
//
// Startsidan styr med postMessage({ vyraDemo: '<händelse>', namn }) från samma adress. Demon svarar
// { vyraDemoRedo: true } när den är redo. Okända händelser och meddelanden från andra adresser
// ignoreras.
(function (root) {
  'use strict';
  if (!root.VyraDemoLage || !root.VyraDemoLage.aktiv) return;

  // Overlayns koordinater är 432 × 768 (9:16, som en TikTok-skärm); i en 540 × 960-ruta ritas allt
  // 1,25 gånger större. Startsidan skalar ner rutan till telefonen. Uppmätt med skärmdumpar.
  //
  // SIFFRORNA GÅR IHOP (granskningen 2026-12-03). Diamantmålet börjar på 0, inte på en påhittad
  // startsumma: då är målet exakt summan av gåvorna som topplistan visar, även i stillbilden vid
  // reducerad rörelse. Podiet ligger 14 px in (förut 2, så tvåans pall gick utanför telefonen) och
  // kampanjen fick 192 i stället för 160 i bredd, så att dess rader går att läsa i telefonen.
  var LAYOUT = [
    ['catalog:socialgoal:diamonds:diamond-rail:landscape', { x: 16, y: 64, width: 400, goalTarget: 500000, goalCurrent: 0 }],
    // Podiet är lägre än kampanjens tre rader. Det stod överst, och under det stod ett tomt fält
    // till vänster om Galaxy-raden (granskningen 2026-12-03, sjunde varvet). Nu lite större och
    // centrerat mot kampanjen, så att luften fördelas jämnt ovanför och under.
    ['catalog:pgpodium:none', { x: 10, y: 218, width: 218 }],
    // Kampanjen har tre gåvor som står still hela kvällen (granskningen 2026-12-03, fjärde varvet:
    // raderna roterade, så Rose dök upp mellan två steg utan att någon skickat den). Lion står i
    // mitten, Galaxy under och Rose över — samma tre gåvor som "Prova själv" skickar.
    ['catalog:giftcampaign:fokus:portrait', { x: 232, y: 170, width: 192, giftCount: 3,
      giftName0: 'Lion', giftImage0: 'assets/gifts/events/8371_Lion.png', giftTarget0: 50, giftCurrent0: 0,
      giftName1: 'Galaxy', giftImage1: 'assets/gifts/events/7973_Galaxy.png', giftTarget1: 100, giftCurrent1: 0,
      giftName2: 'Rose', giftImage2: 'assets/gifts/events/0001_Rose.png', giftTarget2: 250, giftCurrent2: 0 }],
    // Senaste gåvogivare 16 längre ned (sjunde varvet): luften över och under kortet blir lika, i stället
    // för ett tomt band mellan kortet och chatten.
    ['catalog:lastx:card', { x: 16, y: 420, width: 400 }],
    ['catalog:fanlevel:layout:ascend', { x: 66, y: 220 }]
  ];
  var GAVOR = {
    Rose: { giftId: 5655, diamondCount: 1 },
    Lion: { giftId: 6369, diamondCount: 29999 },
    Galaxy: { giftId: 11046, diamondCount: 1000 }
  };
  var lopnr = 0;

  // Målen räknas på servern i en riktig sändning (goal-runtime). Demon når inte servern, så den
  // räknar upp diamantmålet här, i minnet, med samma summa som servern hade lagt till. Servern
  // stannar inte vid målet, och det gör inte demon heller — annars skulle målet efter ett antal
  // lejon visa mindre än topplistan.
  function maletUpp(diamanter) {
    var andrat = false;
    state.widgets.forEach(function (w) {
      if (w.type === 'templateSocialGoal' && w.goalKind === 'diamonds') { w.goalCurrent = (+w.goalCurrent || 0) + diamanter; andrat = true; }
    });
    if (andrat) root.render();
  }

  function gava(namn, giftName, antal) {
    var g = GAVOR[giftName]; if (!g) return;
    maletUpp(g.diamondCount * (antal || 1));
    var nu = new Date().toISOString();
    root.VyraLive.ingest({
      type: 'gift', id: 'demo-' + (++lopnr) + '-' + Date.now(), uniqueId: namn, username: namn, nickname: namn,
      // `count` som bryggan skickar (tiktok-bridge/normalizer.js): kampanjen räknar på det, och utan
      // det räknades tolv rosor som en.
      giftName: giftName, giftId: g.giftId, repeatCount: antal || 1, count: antal || 1, diamondCount: g.diamondCount,
      coins: g.diamondCount * (antal || 1), timestamp: nu
    });
    // Kampanjens räknare skrivs av gift-event-images.js; den stillastående kampanjen ritas om med dem.
    root.setTimeout(stillKampanj, 0); root.setTimeout(stillKampanj, 400);
  }

  // STILLASTÅENDE KAMPANJ. Fokus-modellen roterar sina gåvor var 9,3:e sekund och flyttar fokus till
  // den gåva som kom in. I telefonen ska raderna stå kvar, så demon använder modellens egen stillbild
  // (VyraKampanjModeller.vila, samma som pixelvakten): utgångsläget med aktuella räknare, ingen video.
  function stillKampanj() {
    var M = root.VyraKampanjModeller;
    if (!M || typeof M.vila !== 'function') return;
    root.document.querySelectorAll('.vyra-gcm').forEach(function (nod) { M.vila(nod); });
  }

  // NOLLSTÄLL: startsidans kvällssteg visar ett facit (landing-telefon.js), inte en summa av allt
  // som skickats sedan sidan öppnades. Samma väg som en ny sändning (`live:start` på
  // vyra-live-session): topplistan, podiet och kampanjens egen räkning börjar om. Målet och
  // kampanjens fack bor på widgetarna i demon och nollas här.
  function nollstall() {
    // Ett pågående Fan Level Up-firande (steget före) avslutas. Widgeten byts mot en ny, så att
    // ingenting av firandet (video, nivåtext, utgångsanimation) ligger kvar över nästa steg — förut
    // stod "LEVEL UP 12" kvar ovanpå Senaste gåvogivare vid 21:05.
    clearTimeout(HANDELSER.niva.t);
    root.document.documentElement.classList.remove('vyra-demo-niva');
    state.widgets = state.widgets.map(function (w) {
      if (w.type !== 'templateFanLevel') return w;
      var rad = LAYOUT.filter(function (r) { return /^catalog:fanlevel:/.test(r[0]); })[0];
      return Object.assign(root.VyraWidgets.create(rad[0]), rad[1]);
    });
    state.widgets.forEach(function (w) {
      w.hidden = false;
      if (w.type === 'templateSocialGoal' && w.goalKind === 'diamonds') w.goalCurrent = 0;
      if (w.type === 'templateGiftCampaign') for (var i = 0; i < 6; i++) w['giftCurrent' + i] = 0;
    });
    if (root.VyraDemo) root.VyraDemo.widgets = state.widgets;
    root.dispatchEvent(new CustomEvent('vyra-live-session', { detail: { event: 'live:start', at: Date.now() } }));
    root.render();
    stillKampanj();
  }

  // TELEFONENS SKÄRM BAKOM YTAN (nionde varvet). Ramen ligger ovanpå telefonens skärm i startsidan
  // (figure.hero-mobil, kameran .telefon-kamera) och på Hem (.hem-skarm). Skärmen har en radiell
  // gradient (`ellipse at 50% 30%`, två färger). Ytan bakom Fan Level Up får samma gradient, flyttad
  // och skalad till ytans egna koordinater, så att den inte syns som en ruta. Utan förälder (demon
  // öppnad direkt) står ytan i skärmens mörka färg.
  function skarmBotten() {
    var html = root.document.documentElement, ram = root.frameElement;
    if (!ram || !ram.parentElement) return;
    var kandidater = [ram.parentElement].concat([].slice.call(ram.parentElement.children));
    var pw = ram.ownerDocument.defaultView, skarm = null, bild = '';
    for (var i = 0; i < kandidater.length; i++) {
      var b = pw.getComputedStyle(kandidater[i]).backgroundImage || '';
      if (/radial-gradient/.test(b)) { skarm = kandidater[i]; bild = b; break; }
    }
    var farger = bild.match(/rgba?\([^)]*\)/g);
    if (!skarm || !farger || farger.length < 2) return;
    var S = skarm.getBoundingClientRect(), F = ram.getBoundingClientRect();
    var duk = root.document.querySelector('.canvas'); if (!duk || !duk.offsetWidth) return;
    var C = duk.getBoundingClientRect(), k = C.width / duk.offsetWidth;
    var f = F.width / root.innerWidth;                    // förälderns px per px i ramen
    // Punkt i förälderns koordinater -> ytans koordinater (dukens, före skalningen, minus ytans hörn).
    var x = function (px) { return ((px - F.left) / f - C.left) / k - 4; };
    var y = function (py) { return ((py - F.top) / f - C.top) / k - 163; };
    // `ellipse at 50% 30%` utan storlek är farthest-corner: radierna √2 · bredden/2 och √2 · 70 % av höjden.
    var rx = Math.SQRT2 * 0.5 * S.width / f / k, ry = Math.SQRT2 * 0.7 * S.height / f / k;
    var stopp = (bild.match(/\)\s+([\d.]+%)\s*\)?\s*$/) || [, '62%'])[1];
    html.style.setProperty('--vyra-demo-skarm-farg', farger[farger.length - 1]);
    html.style.setProperty('--vyra-demo-skarm', 'radial-gradient(' + rx.toFixed(1) + 'px ' + ry.toFixed(1) + 'px at ' +
      x(S.left + S.width * 0.5).toFixed(1) + 'px ' + y(S.top + S.height * 0.3).toFixed(1) + 'px, ' + farger[0] + ' 0, ' + farger[farger.length - 1] + ' ' + stopp + ')');
  }

  var HANDELSER = {
    nollstall: function () { nollstall(); },
    // INNAN LIVE (19:55): overlayn är tom — länken ligger i OBS, men inget har hänt än.
    tom: function () {
      nollstall();
      state.widgets.forEach(function (w) { w.hidden = true; });
      root.render();
    },
    gava: function (d) { gava(d.namn || 'sara', d.gava || 'Lion', d.antal); },
    // TELEFONEN GÅR LIVE (granskningen 2026-12-03, nionde varvet). Startsidan nollställde först och
    // skickade Lion 1,2 s senare, och overlayn visar en widget först vid dess första händelse
    // (overlay-aktivering.js) — så telefonen stod "LIVE nu" med en tom skärm mellan EXEMPEL och
    // chatten. Nu nollställs och spelas gåvorna i SAMMA uppgift, och demon svarar { vyraDemoLive }
    // först när widgetarna är ritade. Startsidan byter till "LIVE nu" på det svaret, aldrig före.
    live: function (d) {
      nollstall();
      (Array.isArray(d.gavor) ? d.gavor : []).forEach(function (g) { gava(g.namn || 'sara', g.gava || 'Lion', g.antal); });
      root.render();
      if (root.parent && root.parent !== root) root.parent.postMessage({ vyraDemoLive: d.id || true }, root.location.origin);
    },
    niva: function (d) {
      if (typeof root.triggerFanLevelUp !== 'function') return;
      // Fan Level Up firas över mitten av skärmen, ovanpå topplistan, kampanjen och Senaste
      // gåvogivare. De doldes förut under firandet, och att de försvann såg ut som en krasch
      // (granskningen 2026-12-03, femte varvet). Nu står de kvar, tonas ned till 30 % och täcks
      // helt av en solid yta mellan målet och chatten (klassen vyra-demo-niva, demoStil nedan) —
      // inget halvt täckt kort längre (sjunde varvet). Firandet står ensamt på ytan. Målet överst
      // står kvar i full styrka; det ligger ovanför ytan.
      var html = root.document.documentElement;
      skarmBotten();
      html.classList.add('vyra-demo-niva');
      clearTimeout(HANDELSER.niva.t);
      HANDELSER.niva.t = root.setTimeout(function () { html.classList.remove('vyra-demo-niva'); stillKampanj(); }, 7600);
      // Nivån visas som den nya, utan övergången från förra nivån: övergången lämnade en
      // halvgenomskinlig "LV. 11" i bilden.
      var niva = d.niva || 12;
      root.triggerFanLevelUp({ name: d.namn || 'HeartRiser', level: niva, fromLevel: niva, isTeamMember: true });
    }
  };

  // Demons egen stil, bara i den här ramen (overlay=1&demo=1). Diamantmålets konst lyser längs hela
  // spåret, så det såg fullt ut vid 6 %. I telefonen släcks den tomma delen av spåret och glödpulsen
  // stängs av. Den riktiga widgetens utseende i en sändning rörs inte.
  function demoStil() {
    var d = root.document, s = d.createElement('style');
    s.setAttribute('data-vyra-demo-stil', '');
    s.textContent =
      '.goal-diamond-rail.goal-motion-landscape .goal-motion-art{animation:none!important;filter:none!important}' +
      // Granskningen 2026-12-03, sjunde varvet: fyllnaden var ett 4 px tunt vitt streck längst ned i
      // spåret och syntes knappt vid 6 %, och konstens vågiga mönster inne i spåret såg ut som brus.
      // Nu täcker en mörk botten HELA spåret (mönstret dämpas även i den fyllda delen), och
      // fyllnaden är en egen stapel i sajtens rosa ovanpå, med en minsta bredd så att den syns från
      // första gåvan. Spårets ram och ändarna står kvar.
      '.goal-diamond-rail.goal-motion-landscape .goal-motion-dim{display:block;position:absolute;z-index:2;pointer-events:none;' +
      'left:7%;right:6%;top:27%;bottom:27%;border-radius:999px;background:rgba(10,8,16,.94)}' +
      '.goal-diamond-rail.goal-motion-landscape .goal-motion-livefill{z-index:3;left:7.6%;top:33%;bottom:33%;height:auto;' +
      'width:max(calc(var(--goal-fill) * .854),12px);border-radius:999px;opacity:1;box-shadow:none;' +
      'background:linear-gradient(90deg,var(--natt-neon-djup,#c40f3d),var(--natt-neon,#ff2e63));transition:width .6s ease}' +
      // Senaste gåvogivare: guldglöden runt kortet, bilden och stjärnan blir en vanlig skugga och en
      // guldkant. I telefonen på startsidan och Hem var det det enda som lyste.
      '.last-x-tilt{box-shadow:0 10px 26px -10px rgba(3,1,4,.7)!important}' +
      '.last-x-avatar{box-shadow:0 0 0 2px rgba(255,211,93,.85)!important}' +
      '.last-x-emblem{filter:none!important;animation:none!important}' +
      // Kortets långsamma 3D-lutning flyttade bilden utanför telefonens kant (Hem, granskningen
      // 2026-12-03 fjärde varvet). I den lilla telefonen står kortet rakt.
      '.last-x-tilt{animation:none!important;transform:none!important}' +
      // Kortets inglidning från vänster (entrance-slide-left, 48 px) flyttade det utanför telefonens
      // skärm på Hem, och fotot fångade avataren avklippt (granskningen 2026-12-03, femte varvet).
      // I demon tonar kortet bara in, utan förflyttning.
      '.widget.last-x-widget.last-x-widget.last-x-widget{transform:none!important}' +
      // Fan Level Up (se HANDELSER.niva): övriga widgetar tonas ned under firandet, och firandet får
      // en mörk botten bakom namn och nivå. Introhjärtat flyger inte över namnet; märket står vid
      // nivåsiffran från början (samma slutbild som widgeten visar vid reducerad rörelse).
      '.vyra-demo-niva .widget:not(.fan-level-up):not(.social-goal){opacity:.3!important;transition:opacity .4s ease!important}' +
      // TÄCKNINGEN (granskningen 2026-12-03, sjunde varvet). Kortet bakom firandet var lika stort som
      // firandet, så topplistans rubrik, kronan och kampanjens Rose-rad stack upp ovanför det och
      // pallens tvåa syntes vid kanten — halvt täckt. Nu täcker en hel yta ALLT mellan målet och
      // chatten, kant till kant: duken (overlayns 432 × 768) får en solid botten från 163 (målet
      // slutar vid 160) till 644 (startsidans chatt börjar vid ~660), och Fan Level Up ligger
      // ovanpå den. Overlay-utgången döljer annars dukens ::after (studio.css); här, och bara medan
      // firandet pågår, visas den. tests/browser/demo-lage.browser.test.js kräver att varje widget
      // utom målet ligger helt inom ytan.
      'html.overlay-output.vyra-demo-niva .canvas::after{content:"";display:block!important;position:absolute;z-index:2;pointer-events:none;' +
      // Nionde varvet: ytan syntes som en egen ruta — mörkare än telefonens skärm och med en ljus
      // kant — och gick nästan ut till skärmkanten, bredare än alla widgetar. Nu ingen kant, och samma
      // botten som skärmen bakom ramen (skarmBotten ovan räknar om telefonens gradient till ytans
      // koordinater), så att ytan inte syns som något eget. Den är fortfarande helt ogenomskinlig.
      'left:4px;right:4px;top:163px;bottom:124px;padding:0;border:0;border-radius:26px;' +
      'background-color:var(--vyra-demo-skarm-farg,rgb(11,9,13));background-image:var(--vyra-demo-skarm,none);' +
      // Nederkanten tonar ut på 26 px: där börjar kamerans siluett (startsidan), som ytan annars skar
      // av i en rak linje. Senaste gåvogivare slutar 32 px ovanför nederkanten, alltså helt täckt.
      'box-shadow:none;-webkit-mask-image:linear-gradient(#000 calc(100% - 26px),transparent);mask-image:linear-gradient(#000 calc(100% - 26px),transparent);' +
      'animation:vyraDemoTackning .4s ease both}' +
      '@keyframes vyraDemoTackning{from{opacity:0}}' +
      '.vyra-demo-niva .widget.fan-level-up{z-index:3!important}' +
      // Golvet under märket (en lila glödlinje, fa-mark-golv) stod som ett lysande streck mot
      // täckningens nederkant i den lilla telefonen (granskningen 2026-12-03, åttonde varvet). Bara
      // i demon; widgeten i studion och i OBS ritar sitt golv som förut.
      '.fan-level-up .fa-mark-golv{display:none!important}' +
      // Pallen med bara en givare: plats 2 och 3 (tomma, klassen dim) såg ut som platshållare. I
      // demon syns de bara som en svag kontur av pallen, utan bild, namn och siffra.
      '.templatePgPodium .pcol.dim :is(.avw,.nm,.cn,.crown){visibility:hidden!important}' +
      '.templatePgPodium .pcol.dim{opacity:.22!important}' +
      // Nionde varvet: rubriken TOP GIFTERS, namnen, siffrorna och pallens 1-2-3 hade guldglöd och
      // kronan ett guldsken — det enda som lyste i telefonen. I demon står de med en vanlig mörk
      // skugga för läsbarheten; widgeten i studion och i OBS lyser som förut.
      '.templatePgPodium *{text-shadow:0 1px 2px rgba(0,0,0,.85)!important}' +
      '.templatePgPodium .crown{filter:none!important}' +
      '.fan-level-up.fhm .fhm-hjarta{visibility:hidden!important}' +
      '.fan-level-up.fhm .fhm-markhjarta{visibility:visible!important}';
    (d.head || d.documentElement).appendChild(s);
  }

  function klar() {
    return typeof root.render === 'function' && root.VyraWidgets && root.VyraLive && typeof root.VyraLive.ingest === 'function';
  }

  function starta() {
    root.toast = function () {};
    var widgets = LAYOUT.map(function (rad) {
      return Object.assign(root.VyraWidgets.create(rad[0]), rad[1]);
    });
    // `state` är studions egen (const i studio.js). I demoläget finns ingen sparad layout att ta
    // hänsyn till — lagringen är tom och i minnet.
    state.widgets = widgets;
    demoStil();
    root.render();
    stillKampanj();
    // Ritar studion om kampanjen (en ny nod) står den still igen.
    if (typeof root.MutationObserver === 'function') {
      new root.MutationObserver(function () {
        if (root.document.querySelector('.vyra-gcm:not([data-gcm-vila])')) stillKampanj();
      }).observe(root.document.body, { childList: true, subtree: true });
    }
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
