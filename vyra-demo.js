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
    ['catalog:pgpodium:none', { x: 14, y: 168, width: 200 }],
    ['catalog:giftcampaign:fokus:portrait', { x: 232, y: 170, width: 192 }],
    ['catalog:lastx:card', { x: 16, y: 404, width: 400 }],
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
  }

  // NOLLSTÄLL: startsidans kvällssteg visar ett facit (landing-telefon.js), inte en summa av allt
  // som skickats sedan sidan öppnades. Samma väg som en ny sändning (`live:start` på
  // vyra-live-session): topplistan, podiet och kampanjens egen räkning börjar om. Målet och
  // kampanjens fack bor på widgetarna i demon och nollas här.
  function nollstall() {
    // Ett pågående Fan Level Up-firande (steget före) avslutas, och Senaste gåvogivare kommer
    // tillbaka: annars låg firandet över topplistan som steget handlar om.
    clearTimeout(HANDELSER.niva.t);
    state.widgets.forEach(function (w) {
      if (w.type === 'templateLastX') w.hidden = false;
      if (w.type !== 'templateFanLevel') return;
      var box = root.document.querySelector('[data-id="' + w.id + '"]');
      if (!box) return;
      clearTimeout(box._fanTimer); clearTimeout(box._fanExitTimer);
      box.classList.remove('fan-active', 'fan-exit', 'playing-level-video');
    });
    state.widgets.forEach(function (w) {
      if (w.type === 'templateSocialGoal' && w.goalKind === 'diamonds') w.goalCurrent = 0;
      if (w.type === 'templateGiftCampaign') for (var i = 0; i < 6; i++) w['giftCurrent' + i] = 0;
    });
    root.dispatchEvent(new CustomEvent('vyra-live-session', { detail: { event: 'live:start', at: Date.now() } }));
    root.render();
  }

  var HANDELSER = {
    nollstall: function () { nollstall(); },
    gava: function (d) { gava(d.namn || 'sara', d.gava || 'Lion', d.antal); },
    niva: function (d) {
      if (typeof root.triggerFanLevelUp !== 'function') return;
      // Fan Level Up firas över mitten av skärmen. I telefonens lilla yta skulle det ligga ovanpå
      // Senaste gåvogivare, så den döljs under firandet (samma `hidden` som studion använder) och
      // kommer tillbaka efteråt.
      var senaste = state.widgets.filter(function (w) { return w.type === 'templateLastX'; });
      senaste.forEach(function (w) { w.hidden = true; }); root.render();
      clearTimeout(HANDELSER.niva.t);
      HANDELSER.niva.t = root.setTimeout(function () { senaste.forEach(function (w) { w.hidden = false; }); root.render(); }, 7600);
      root.triggerFanLevelUp({ name: d.namn || 'HeartRiser', level: d.niva || 12, fromLevel: (d.niva || 12) - 1, isTeamMember: true });
    }
  };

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
    root.render();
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
