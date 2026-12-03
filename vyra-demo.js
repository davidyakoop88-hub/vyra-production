// DEMOLAYOUTEN för startsidans telefon. Laddas bara av vyra-demo-lage.js, alltså bara när
// studio.html?overlay=1&demo=1 — och först när lagring och nätverk redan är avstängda.
//
// DAVIDS LAYOUT, EN WIDGET I TAGET (David 2026-12-02: "kolla på layout widget jag har sparat de ska du
// vissa ut en och en placering hur de funkar", "jag vill inte alla ska lyssa samtidigt"). Sju
// widgetar ur hans sparade layout, i hans ordning: Top Like, Top Gift (med Lion-gåvans video och bild),
// Top Streak, Fan Level 50, Guardian, Gifter Level Up och Fan Level Up. Diamantmålet, podiet,
// kampanjen och Senaste gåvogivare som stod här förut var inte hans val (2026-12-03: "start sidan sa
// jag inte vi använder de widget jag ville").
//
// Widgetarna är VYRA:s riktiga, skapade ur katalogen med VyraWidgets.create, och händelserna går
// samma väg som i en sändning: allt går in genom VyraLive.ingest, som bryggan och servern levererar
// det. Likes och gåvor räknas av topplistorna. Fan Level 50, Guardian, Gifter Level Up och Fan Level
// Up når sina widgetar genom sina egna sessioner och triggers: fan-level-50-session.js →
// VyraFanLevel50.addAuto, guardian-session.js → triggerGuardianEmblem, gifter-level-session.js →
// triggerGifterLevelUp och fan-level-session.js → triggerFanLevelUp. Att gå via ingest och inte
// anropa triggern direkt är också det som tänder widgeten i overlayn (overlay-aktivering.js visar en
// widget först när en riktig händelse av rätt slag kommit). Ingen provgåva, inget __test.
//
// INZOOMNINGEN. `fokus` zoomar overlayn mot en widget och tonar ned resten, så att bara den widget som
// visas just nu syns i full styrka. Zoomen och nedtoningen är demons egen stil (demoStil) och gäller
// bara i den här ramen — widgetarna i studion och i OBS rörs inte.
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
  // till vänster och Guardian i mitten. Level up-firandena står mitt i bild och syns bara när de händer.
  // Widgetarna ligger mellan TikToks översta rad (namn och LIVE) och chatten längst ned i telefonen.
  var LAYOUT = [
    ['toplike', 'catalog:toplike:ljusring:vanster', { x: 14, y: 78, width: 210, widgetScale: 0.64, tlnRam: 'lila', tlnTextStorlek: 100 }],
    ['topgift', 'catalog:topgift:premium:neon', { x: 262, y: 64, widgetScale: 0.56 }],
    ['streak', 'catalog:topstreak:design:2', { x: 296, y: 262, width: 116 }],
    ['fl50', 'catalog:fanlevel50:royal', { x: 18, y: 318, width: 156, fanl50Design: 'zeus', fanl50Mode: 'slideshow', fanl50Source: 'auto' }],
    ['guardian', 'catalog:guardianemblem:model:emerald', { x: 190, y: 380, width: 160, height: 228 }],
    ['gifter', 'catalog:gifterlevel:profile', { x: 80, y: 220, width: 270 }],
    ['fan', 'catalog:fanlevel:layout:ascend', { x: 66, y: 200 }]
  ];
  // Alerts har ingen ruta förrän de spelar, och byts mot nya vid nollställning så att inget firande
  // ligger kvar över nästa steg.
  var ALERT = { guardian: 1, gifter: 1, fan: 1 };
  var GAVOR = {
    Rose: { giftId: 5655, diamondCount: 1 },
    Lion: { giftId: 6369, diamondCount: 29999 },
    Galaxy: { giftId: 11046, diamondCount: 1000 }
  };
  // Lion-gåvans egen animation från TikToks server, samma länk som bryggan skickar med gåvan. Top Gift
  // spelar den på kortets gåvosida (topgift-video.js).
  var LEJON_VIDEO = 'https://sf16-webcast.tiktokcdn.com/obj/maliva/webcast-va/resource/0a7c24a91de2bd8356a6c0f6496feb43.zip';
  var lopnr = 0;

  // Guardian-emblemet skriver sin banderoll och undertext på svenska eller engelska. I telefonen
  // följer det startsidans språk, inte webbläsarens.
  function sprak() {
    try { var L = root.parent && root.parent.VyraLang; return L && typeof L.current === 'function' && L.current() === 'en' ? 'en' : 'sv'; } catch (e) { return 'sv'; }
  }
  function skapa(rad) {
    var w = Object.assign(root.VyraWidgets.create(rad[1]), rad[2]);
    if (w.type === 'templateGuardianEmblem') w.guardianLang = sprak();
    w.vyraDemo = rad[0];
    // Ingen widget i telefonen har ljud (startsidan spelar aldrig upp ljud för en besökare).
    ['sound', 'soundUrl', 'soundEnabled', 'audio', 'ljud'].forEach(function (k) { if (k in w) w[k] = typeof w[k] === 'boolean' ? false : ''; });
    return w;
  }
  function widget(nyckel) { return state.widgets.filter(function (w) { return w.vyraDemo === nyckel; })[0]; }
  function nod(nyckel) {
    var w = widget(nyckel);
    return w ? root.document.querySelector('.canvas [data-id="' + w.id + '"]') : null;
  }

  function person(namn) { return { uniqueId: namn, username: namn, nickname: namn }; }
  function ingest(o) {
    root.VyraLive.ingest(Object.assign({ id: 'demo-' + (++lopnr) + '-' + Date.now(), timestamp: new Date().toISOString() }, o));
  }
  function likes(lista) {
    (lista || []).forEach(function (r) { ingest(Object.assign(person(r[0]), { type: 'like', count: r[1], likeCount: r[1] })); });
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

  // ---- inzoomningen --------------------------------------------------------------------------------
  // Ytan i telefonen där en widget får stå: under TikToks översta rad och ovanför chatten, i overlayns
  // koordinater (432 × 768). Uppmätt mot startsidans telefon.
  var YTA = { x: 14, y: 70, w: 404, h: 560 };
  var MAX_ZOOM = 2.1;
  // Guardian-emblemets banderoll och namn är bredare än widgetens ruta; med full zoom klipptes
  // "BESKYDDARE" vid telefonens kanter.
  var MAX_ZOOM_FOR = { guardian: 1.4 };
  var fokusNyckel = null, fokusTimers = [];
  function sattZoom(s, x, y) {
    var h = root.document.documentElement.style;
    h.setProperty('--vyra-demo-s', String(s));
    h.setProperty('--vyra-demo-x', x + 'px');
    h.setProperty('--vyra-demo-y', y + 'px');
  }
  function rikta() {
    var html = root.document.documentElement, stil = root.document.querySelector('style[data-vyra-demo-fokus]');
    var w = fokusNyckel && widget(fokusNyckel), el = fokusNyckel && nod(fokusNyckel);
    if (stil) stil.textContent = w ? '.canvas>.widget:not([data-id="' + w.id + '"]){opacity:.18!important}' +
      '.canvas>[data-id="' + w.id + '"]{opacity:1!important}' : '';
    html.classList.toggle('vyra-demo-fokus', !!w);
    if (!el || !el.getClientRects().length) { sattZoom(1, 0, 0); return; }
    // Rutan mäts med zoomen på och räknas tillbaka till overlayns koordinater.
    var k = root.innerWidth / 432, cs = root.getComputedStyle(html);
    var s0 = parseFloat(cs.getPropertyValue('--vyra-demo-s')) || 1, x0 = parseFloat(cs.getPropertyValue('--vyra-demo-x')) || 0, y0 = parseFloat(cs.getPropertyValue('--vyra-demo-y')) || 0;
    var b = el.getBoundingClientRect();
    var r = { x: (b.left - x0) / s0 / k, y: (b.top - y0) / s0 / k, w: b.width / s0 / k, h: b.height / s0 / k };
    if (r.w < 4 || r.h < 4) { sattZoom(1, 0, 0); return; }
    var s = Math.max(1, Math.min(MAX_ZOOM_FOR[fokusNyckel] || MAX_ZOOM, YTA.w / r.w, YTA.h / r.h));
    var cx = YTA.x + YTA.w / 2, cy = YTA.y + YTA.h / 2;
    sattZoom(+s.toFixed(3), Math.round((cx - (r.x + r.w / 2) * s) * k), Math.round((cy - (r.y + r.h / 2) * s) * k));
  }
  function fokus(nyckel) {
    fokusTimers.forEach(clearTimeout); fokusTimers = [];
    fokusNyckel = nyckel && widget(nyckel) ? nyckel : null;
    rikta();
    // En widget som just fått sin första händelse (eller ett firande som just börjat) har ingen ruta
    // förrän den ritats; sikta om när den finns.
    [120, 500, 1300].forEach(function (ms) { fokusTimers.push(root.setTimeout(rikta, ms)); });
  }

  // NOLLSTÄLL: varje steg på startsidan visar ett facit, inte en summa av allt som skickats sedan sidan
  // öppnades. Samma väg som en ny sändning (`live:start` på vyra-live-session): topplistorna och
  // rekordet börjar om. Fan Level 50-tavlans lista töms med tavlans egen ingång, och firandena byts mot
  // nya widgetar så att inget av dem (video, nivåtext, utgångsanimation) ligger kvar.
  function nollstall() {
    fokus(null);
    var F = root.VyraFanLevel50;
    if (F && typeof F.roster === 'function') F.roster().forEach(function (m) { F.remove(m.name); });
    state.widgets = state.widgets.map(function (w) {
      if (!ALERT[w.vyraDemo]) return w;
      var rad = LAYOUT.filter(function (r) { return r[0] === w.vyraDemo; })[0];
      return skapa(rad);
    });
    state.widgets.forEach(function (w) { w.hidden = false; });
    if (root.VyraDemo) root.VyraDemo.widgets = state.widgets;
    // Förra stegets firanden i alertkön (runtime-controls.js) kastas, så att nästa steg inte väntar
    // bakom ett firande som inte syns längre. Samma signal som när en sändning tar slut.
    root.dispatchEvent(new CustomEvent('vyra-session-ended', { detail: { orsak: 'demo' } }));
    root.dispatchEvent(new CustomEvent('vyra-live-session', { detail: { event: 'live:start', at: Date.now() } }));
    root.render();
  }

  var HANDELSER = {
    nollstall: function () { nollstall(); },
    // INNAN LIVE (19:55): overlayn är tom — länken ligger i OBS, men inget har hänt än.
    tom: function () {
      nollstall();
      state.widgets.forEach(function (w) { w.hidden = true; });
      root.render();
    },
    likes: function (d) { likes(d.lista); },
    gava: function (d) { gava(d.namn || 'sara', d.gava || 'Lion', d.antal, !!d.video); },
    // Fan Level 50: TikTok skickar fanklubbsnivån på tittarens händelser. Nivå 50 lägger tittaren på
    // tavlan (fan-level-50-session.js → VyraFanLevel50.addAuto).
    fl50: function (d) {
      ingest(Object.assign(person(d.namn || 'leo'), { type: 'chat', comment: d.text || 'hej!', teamLevel: 50, fanClubLevel: 50, isTeamMember: true }));
    },
    // Guardian: händelsen av typen guardian (guardian-session.js → triggerGuardianEmblem).
    guardian: function (d) { ingest(Object.assign(person(d.namn || 'elin'), { type: 'guardian' })); },
    // Gifter Level Up och Fan Level Up: servern stämplar händelsen med {from,to} när nivån stigit
    // (viewer-levels.js), och sessionerna (gifter-level-session.js, fan-level-session.js) tänder
    // widgetens egen trigger (triggerGifterLevelUp, triggerFanLevelUp). Gåvonivån stiger av gåvor,
    // så höjningen kommer på en gåva — som i en sändning, där den också räknas i topplistorna.
    gifter: function (d) {
      var niva = d.niva || 25;
      gava(d.namn || 'leo', d.gava || 'Galaxy', 1, false, { gifterLevel: niva, gifterLevelUp: { from: niva - 1, to: niva } });
    },
    fan: function (d) {
      var niva = d.niva || 12;
      ingest(Object.assign(person(d.namn || 'sara'), { type: 'chat', comment: d.text || 'yes!', teamLevel: niva, fanClubLevel: niva, isTeamMember: true, fanLevelUp: { from: niva - 1, to: niva } }));
    },
    fokus: function (d) { fokus(d.widget || null); }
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
      // De andra widgetarna tonas ned medan en står i fokus (regeln per widget skrivs av rikta()).
      'html.vyra-demo-fokus .canvas>.widget{transition:opacity .5s ease}' +
      // Fan Level Up: introhjärtat flyger inte över namnet; märket står vid nivåsiffran från början
      // (samma slutbild som widgeten visar vid reducerad rörelse), och golvets glödlinje ritas inte.
      '.fan-level-up .fa-mark-golv{display:none!important}' +
      '.fan-level-up.fhm .fhm-hjarta{visibility:hidden!important}' +
      '.fan-level-up.fhm .fhm-markhjarta{visibility:visible!important}' +
      '@media (prefers-reduced-motion:reduce){html.overlay-output .workarea{transition:none}}';
    (d.head || d.documentElement).appendChild(s);
    var f = d.createElement('style');
    f.setAttribute('data-vyra-demo-fokus', '');
    (d.head || d.documentElement).appendChild(f);
  }

  function klar() {
    return typeof root.render === 'function' && root.VyraWidgets && root.VyraLive && typeof root.VyraLive.ingest === 'function';
  }

  function starta() {
    root.toast = function () {};
    // Ingen widget spelar ljud i telefonen, oavsett vad modellen har som standard.
    var mediaProto = root.HTMLMediaElement && root.HTMLMediaElement.prototype;
    if (mediaProto) {
      var spela = mediaProto.play;
      mediaProto.play = function () { this.muted = true; return spela.apply(this, arguments); };
    }
    var widgets = LAYOUT.map(skapa);
    // `state` är studions egen (const i studio.js). I demoläget finns ingen sparad layout att ta
    // hänsyn till — lagringen är tom och i minnet.
    state.widgets = widgets;
    demoStil();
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
