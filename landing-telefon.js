// landing-telefon.js — startsidans telefon (2026-12-01, Davids beslut: "lägger vi våra widget i den
// video ska förklara allt där").
//
// Telefonen är en TikTok LIVE i miniatyr. Två lager:
//   1. VYRA — de RIKTIGA widgetarna, i en inbäddad ram med studio.html?overlay=1&demo=1. Demoläget
//      (vyra-demo-lage.js) stänger lagring och nätverk där, så besökarens egen layout aldrig rörs.
//      Den här filen skickar händelser dit med postMessage, bara till samma adress.
//   2. TikTok — det tittarna ser oavsett VYRA: tittarantal, chatt, hjärtan och gåvans egen
//      helskärmsanimation (Lion-gåvan spelas från TikToks server med gavovideo.js, samma spelare som
//      studion använder). Allt här är exempel, och sidan säger det.
//
// Tre sätt att få saker att hända: heron spelar av sig själv, kvällens steg spelas när man scrollar
// förbi dem, och "Prova själv"-knapparna skickar gåvan direkt.
//
// Ramen laddas först när sidan är klar (studion är tung), och vid reducerad rörelse spelar heron inte
// av sig själv och inga hjärtan stiger — knapparna och stegen fungerar som vanligt.
(function (root) {
  'use strict';
  var doc = root.document;
  var telefon = doc.querySelector('[data-telefon]');
  if (!telefon) return;

  var LEJON_VIDEO = 'https://sf16-webcast.tiktokcdn.com/obj/maliva/webcast-va/resource/0a7c24a91de2bd8356a6c0f6496feb43.zip';
  var lugn = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel) { return telefon.querySelector(sel); };
  var ram = $('[data-telefon-ram]'), chatt = $('[data-telefon-chatt]'), hjartan = $('[data-telefon-hjartan]');
  var tittareEl = $('[data-telefon-tittare]'), gavaDuk = $('[data-telefon-gava]');
  var figur = $('.telefon'), statusEl = $('[data-telefon-status]'), lageEl = $('[data-telefon-lage]');
  var redo = false, ko = [], stillbild = false;

  // ---- VYRA-lagret ---------------------------------------------------------------------------------
  function skicka(handelse, data) {
    var m = Object.assign({ vyraDemo: handelse }, data || {});
    if (!redo) { ko.push(m); return; }
    ram.contentWindow.postMessage(m, root.location.origin);
  }
  root.addEventListener('message', function (e) {
    if (e.origin !== root.location.origin || e.source !== (ram && ram.contentWindow) || !e.data) return;
    if (e.data.vyraDemoLive) { liveSvar(e.data.vyraDemoLive); return; }
    if (!e.data.vyraDemoRedo) return;
    redo = true;
    telefon.classList.add('telefon-redo');
    while (ko.length) ram.contentWindow.postMessage(ko.shift(), root.location.origin);
    // Heronslingan börjar först nu, i 19:55-läget, så att hela uppbyggnaden syns i telefonen.
    if (!lugn) heroBorja();
    // REDUCERAD RÖRELSE. Overlayn visar en widget först när den fått sin första händelse
    // (overlay-aktivering.js), och utan slingan kommer ingen — telefonen blev en tom silhuett. Tre
    // gåvor en gång, så att widgetarna står där stilla. Samma Lion från @sara som heron annars
    // spelar: topplistan visar 29 999 + 3 000 + 1 000, och diamantmålet (som börjar på 0 i demon)
    // visar summan, 33 999.
    if (lugn && !stillbild) {
      stillbild = true;
      gaLive([{ namn: 'sara', gava: 'Lion', antal: 1 }, { namn: 'leo', gava: 'Galaxy', antal: 3 }, { namn: 'mira', gava: 'Galaxy', antal: 1 }]);
    }
  });
  function laddaRam() { if (ram && !ram.src) ram.src = ram.getAttribute('data-src'); }
  if (doc.readyState === 'complete') setTimeout(laddaRam, 300);
  else root.addEventListener('load', function () { setTimeout(laddaRam, 300); });

  // ---- TikTok-lagret ---------------------------------------------------------------------------------
  var NAMN = ['sara', 'leo', 'mira', 'alex', 'noah', 'ella', 'kim', 'omar', 'lina', 'theo'];
  // Chatten skrivs på besökarens språk (vyra-sprak.js översätter bara text som står på sidan från början).
  var en = function () { return !!(root.VyraLang && root.VyraLang.current && root.VyraLang.current() === 'en'); };
  // CHATTEN (granskningen 2026-12-03, femte varvet). Åtta repliker roterade, så "första gången här"
  // kom från två personer efter varandra och "hej från Göteborg" syntes om och om. Nu ett större
  // set, och väljaren (nastaRad/nastaNamn nedan) tar aldrig en replik som syntes nyss eller samma
  // person två gånger i rad. Varje replik ryms på en rad i telefonens chatt (sjunde varvet: en
  // replik på två rader sköt upp chatten mot Fan Level Up-ytan).
  var RADER = {
    sv: ['Vilken grym stream!', 'hej från Göteborg', 'kör en battle!', 'första gången här', 'den effekten alltså',
      'mål ikväll?', 'snyggt!', 'god kväll allihop', 'kom precis hem, vad har hänt?', 'haha', 'hej från Umeå',
      'ljudet är perfekt ikväll', 'hur länge kör du ikväll?', 'mysig stämning här', 'följer nu!', 'tog med en kompis hit',
      'när är nästa battle?', 'snygg overlay', 'kollar från bussen', 'hälsningar från Malmö', 'vilken låt är det här?',
      'vi fixar målet', 'skickar en ros snart', 'har saknat dina streams', 'hej från Luleå, minus tolv här', 'okej det där var snyggt',
      'säg hej till min lillebror!', 'äntligen fredag', 'du låter glad ikväll', 'äntligen hann jag hit'],
    en: ['What a stream!', 'hi from London', 'start a battle!', 'first time here', 'that effect though', 'goal tonight?',
      'nice!', 'evening everyone', 'just got home, what did I miss?', 'haha', 'hi from Dublin', 'the sound is perfect tonight',
      'how long are you live tonight?', 'cosy vibe in here', 'following now!', 'brought a friend along', 'when is the next battle?',
      'nice overlay', 'watching from the bus', 'greetings from Leeds', 'what song is this?', "we'll make the goal",
      'sending a rose soon', 'missed your streams', 'okay that was smooth', 'say hi to my little brother!',
      'finally friday', 'you sound happy tonight', 'finally made it in time']
  };
  var T = {
    skickade: { sv: 'skickade', en: 'sent' },
    niva: { sv: 'nådde nivå 12', en: 'reached level 12' },
    hej: { sv: 'hej hej!', en: 'hey hey!' },
    liveNu: { sv: 'LIVE nu', en: 'LIVE now' },
    inteLive: { sv: 'Inte live än', en: 'Not live yet' },
    lage: { sv: 'Overlay-länken ligger i OBS. Inget syns förrän något händer i din LIVE.', en: 'The overlay link is in OBS. Nothing shows until something happens in your LIVE.' },
    kor: { sv: 'Nu kör vi', en: "Let's go" }
  };
  var t = function (k) { return T[k][en() ? 'en' : 'sv']; };
  var slump = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  // Senast använda repliker och namn. En replik kommer tillbaka först när tolv andra syntes; ett namn
  // står aldrig två gånger i rad (även systemrader som "@sara skickade Lion" räknas).
  var nyssRader = [], nyssNamn = [];
  function nastaRad() {
    var alla = RADER[en() ? 'en' : 'sv'];
    var fria = alla.filter(function (r) { return nyssRader.indexOf(r) < 0; });
    var r = slump(fria.length ? fria : alla);
    nyssRader.push(r); while (nyssRader.length > 12) nyssRader.shift();
    return r;
  }
  function nastaNamn() {
    var fria = NAMN.filter(function (n) { return nyssNamn.indexOf('@' + n) < 0; });
    return '@' + slump(fria.length ? fria : NAMN);
  }
  function chattrad(vem, text, system) {
    if (!chatt) return;
    nyssNamn.push(vem); while (nyssNamn.length > 3) nyssNamn.shift();
    var li = doc.createElement('li'); if (system) li.className = 'system';
    var b = doc.createElement('b'); b.textContent = vem;
    li.append(b, doc.createTextNode(' ' + text));
    chatt.append(li);
    while (chatt.children.length > 4) chatt.firstChild.remove();
  }
  // LIVE ELLER INTE (granskningen 2026-12-03, fjärde varvet). Vid 19:55 är man inte live än: ingen
  // LIVE-bricka, inga tittare, ingen chatt, inga hjärtan — och overlayn är tom. Allt annat är live.
  var live = true;
  function sattLive(pa) {
    if (live === pa) return;
    live = pa;
    if (figur) figur.classList.toggle('telefon-fore', !pa);
    // Prova själv döljs medan telefonen säger "Inte live än" (landing-natt.css).
    telefon.classList.toggle('telefon-scen-fore', !pa);
    if (statusEl) statusEl.textContent = t(pa ? 'liveNu' : 'inteLive');
    if (lageEl) { lageEl.textContent = t('lage'); lageEl.hidden = pa; }
    if (!pa && chatt) chatt.textContent = '';
    if (!pa && hjartan) hjartan.textContent = '';
    if (pa) fyllChatt();
  }
  // ALDRIG LIVE MED TOM OVERLAY (granskningen 2026-12-03, nionde varvet). Heron sa "LIVE nu" i 1,2 s
  // innan Lionen kom, och overlayn visar en widget först vid dess första händelse — telefonen stod
  // LIVE med en tom skärm mellan EXEMPEL och chatten. Nu går telefonen live i ett enda steg: demon
  // nollställer och tar emot gåvorna i samma uppgift ('live', vyra-demo.js) och svarar när
  // widgetarna är ritade. Först på svaret byter telefonen till "LIVE nu" (och sedan körs `sedan`,
  // t.ex. Lionens helskärm och chattraden). Ett senare steg som hinner före svaret tar över
  // (vantarLive töms), så ett gammalt svar aldrig gör telefonen live i fel steg.
  var vantarLive = null, liveNr = 0;
  function gaLive(gavor, sedan) {
    var id = ++liveNr;
    vantarLive = { id: id, sedan: sedan };
    skicka('live', { id: id, gavor: gavor });
  }
  function liveSvar(id) {
    if (!vantarLive || vantarLive.id !== id) return;
    var f = vantarLive.sedan; vantarLive = null;
    sattLive(true);
    if (typeof f === 'function') f();
  }
  // CHATTEN BÖRJAR INTE TOM (granskningen 2026-12-03, sjunde varvet). När telefonen gick live stod
  // en eller två rader längst ned och ett hål ovanför dem i 20:14. En LIVE som pågått en stund har
  // redan en chatt: tre vanliga rader (samma väljare, inga upprepningar) står där från början.
  function fyllChatt() {
    if (!chatt) return;
    while (chatt.children.length < 3) chattrad(nastaNamn(), nastaRad());
  }
  function hjarta() {
    if (lugn || !hjartan) return;
    if (!live) return;
    var i = doc.createElement('i'); i.textContent = '♥';
    i.style.color = slump(['#ff2e63', '#ff7aa0', '#ffb02e', '#3fb8ff']);
    i.style.setProperty('--x', (Math.random() * 40 - 20) + 'px');
    hjartan.append(i); setTimeout(function () { i.remove(); }, 2700);
  }
  var gavaSpelar = null;
  function stoppaGava() {
    try { if (gavaSpelar) gavaSpelar.stoppa(); } catch (e) {}
    gavaSpelar = null;
    if (gavaDuk) gavaDuk.classList.remove('spelar');
  }
  function helskarm(url) {
    if (!gavaDuk || !root.VyraGavovideo || lugn) return;
    try { if (gavaSpelar) gavaSpelar.stoppa(); } catch (e) {}
    gavaDuk.classList.add('spelar');
    root.VyraGavovideo.spela(gavaDuk, url, { loopa: false, klar: function () { gavaDuk.classList.remove('spelar'); } })
      .then(function (s) { gavaSpelar = s; })
      .catch(function () { gavaDuk.classList.remove('spelar'); });
  }

  // ---- Händelserna -----------------------------------------------------------------------------------
  var GAVOR = {
    Rose: function (vem) { skicka('gava', { namn: vem, gava: 'Rose', antal: 5 }); chattrad('@' + vem, t('skickade') + ' Rose ×5', true); },
    Lion: function (vem) { helskarm(LEJON_VIDEO); skicka('gava', { namn: vem, gava: 'Lion' }); chattrad('@' + vem, t('skickade') + ' Lion', true); },
    Galaxy: function (vem) { skicka('gava', { namn: vem, gava: 'Galaxy' }); chattrad('@' + vem, t('skickade') + ' Galaxy', true); }
  };
  // KVÄLLEN ÄR ETT FACIT, INTE EN SUMMA (granskningen 2026-12-03, tredje varvet). Varje steg
  // nollställer demon och spelar upp kvällen fram till sig självt, så att telefonen visar exakt det
  // texten säger — och inget av det som kommer senare (fjärde varvet: vid 19:55 stod redan Lionen från
  // 20:14 där). 19:55 tom overlay och inte live, 20:14 @sara 29 999 (ett Lion), 20:31 samma läge och
  // Fan Level Up ensam i mitten, 21:05 @leo 31 000 (31 Galaxy à 1 000) före @sara 29 999. Priserna
  // står i vyra-demo.js.
  var provat = false;
  function nivaUpp() {
    skicka('niva', { namn: 'HeartRiser', niva: 12 }); chattrad('@HeartRiser', t('niva'), true);
  }
  var LEJON = { namn: 'sara', gava: 'Lion' };
  // Lionens helskärm och chattrad, efter att demon redan räknat gåvan (gaLive).
  var lejonSyns = function () { helskarm(LEJON_VIDEO); chattrad('@sara', t('skickade') + ' Lion', true); };
  var STEG = {
    obs: function () { vantarLive = null; stoppaGava(); sattLive(false); skicka('tom'); },
    lion: function () { gaLive([LEJON], lejonSyns); },
    niva: function () { stoppaGava(); gaLive([LEJON], nivaUpp); },
    topp: function () {
      stoppaGava();
      gaLive([LEJON, { namn: 'leo', gava: 'Galaxy', antal: 31 }], function () { chattrad('@leo', t('skickade') + ' Galaxy ×31', true); });
    }
  };
  telefon.querySelectorAll('[data-telefon-gava-knapp]').forEach(function (b) {
    b.addEventListener('click', function () {
      var g = GAVOR[b.getAttribute('data-telefon-gava-knapp')]; if (!g) return;
      provat = true; sattLive(true); g('du'); for (var k = 0; k < 6; k++) setTimeout(hjarta, k * 90);
    });
  });

  // Bakgrundsliv i TikTok-lagret.
  var tittare = 1284;
  setInterval(function () { tittare = Math.max(900, tittare + Math.round(Math.random() * 14 - 5)); if (tittareEl) tittareEl.textContent = tittare.toLocaleString('sv-SE'); }, 1300);
  setInterval(function () { if (live) chattrad(nastaNamn(), nastaRad()); }, 1900);
  setInterval(function () { for (var k = 0; k < 1 + Math.random() * 3; k++) setTimeout(hjarta, k * 140); }, 800);

  // HERON SPELAR EN EGEN SLINGA SOM BÖRJAR FÖRE SÄNDNINGEN (granskningen 2026-12-03, sjätte varvet).
  // Förut stod heron redan i 20:14-läget (LIVE, Lion) när sidan öppnades, och när man rullade till
  // 19:55 blev telefonen "Inte live än" — tiden såg ut att gå baklänges. Nu börjar heron i 19:55-läget
  // (tom overlay, inte live), går live efter ett ögonblick och bygger upp: "Nu kör vi", Lion, Fan Level
  // Up. Varje följande varv börjar om från en tom overlay (live), och kommer man tillbaka till heron
  // från kvällen börjar slingan om från 19:55.
  //
  // HERON RÄKNAS SOM SYNLIG när minst 35 % av den syns — förut räckte en pixel (isIntersecting är sant
  // vid all överlappning, oavsett tröskel), så slingan spelade Lion över kvällens 19:55 så länge
  // heron skymtade ovanför. På telefon slutar heron dessutom gälla när kvällen börjat (kvallMobil).
  var hero = doc.querySelector('[data-telefon-hero]'), heroSyns = true, kvallMobil = false;
  var iHero = function () { return heroSyns && !kvallMobil; };
  var varv = 0, varvTimers = [];
  function heroVarv(fran) {
    // Ett nytt varv avbryter det förra; fran = 'fore' börjar i 19:55-läget.
    varvTimers.forEach(clearTimeout); varvTimers = [];
    var mitt = ++varv;
    var sen = function (ms, f) { varvTimers.push(setTimeout(function () { if (mitt === varv && iHero() && !lugn) f(); }, ms)); };
    var start = 0;
    if (!provat && fran === 'fore') { STEG.obs(); start = 1800; }
    // Telefonen går live MED Lionen (gaLive): ingen stund med "LIVE nu" och tom overlay.
    sen(start, function () {
      if (provat) { sattLive(true); GAVOR.Lion('sara'); return; }
      gaLive([LEJON], function () { chattrad('@leo', t('kor')); lejonSyns(); });
    });
    sen(start + 9600, function () { nivaUpp(); });
    sen(start + 13800, function () { heroVarv('live'); });
  }
  function heroBorja() { if (iHero() && !lugn) heroVarv('fore'); }
  if (hero && root.IntersectionObserver) new root.IntersectionObserver(function (e) {
    var forr = iHero(); heroSyns = e[0].isIntersecting && e[0].intersectionRatio >= 0.34;
    if (iHero() && !forr) heroBorja();
  }, { threshold: [0, 0.35] }).observe(hero);
  // Tills demon är redo står telefonen i 19:55-läget; slingan startar när den svarat (se ovan).
  // Gäller även vid reducerad rörelse: stillbildens tre gåvor gör telefonen live (gaLive ovan).
  sattLive(false);

  // Kvällens steg styr telefonen.
  //   Dator: stegen står under varandra och telefonen följer med bredvid. Ett steg spelas när det
  //   passerar mitten av skärmen.
  //   Telefon: telefonen står still och stegen ligger i en rad under den som man sveper mellan
  //   (landing-natt.css). Ett steg spelas när det står först i raden OCH kvällen har börjat, alltså
  //   när rubriken "En kväll med VYRA" nått skärmens övre halva medan telefonen syns — annars hade
  //   19:55 tömt telefonen redan när sidan öppnades. Förut krävdes att halva stegraden syntes, så
  //   telefonen hann synas under rubriken med heron Lion medan 19:55 stod direkt under
  //   (granskningen 2026-12-03, femte varvet).
  var steg = doc.querySelectorAll('[data-steg]');
  var smal = root.matchMedia && root.matchMedia('(max-width: 900px)').matches;
  var spelat = null;
  function spela(x) {
    if (!x) return;
    steg.forEach(function (y) { y.classList.toggle('aktiv', y === x); });
    if (spelat === x) return;
    spelat = x;
    var f = STEG[x.getAttribute('data-steg')]; if (f) f();
  }
  var rad = doc.querySelector('[data-steg-rad]');
  if (root.IntersectionObserver && smal && rad) {
    var iRad = null;
    // Stegindikatorn över raden (fyra prickar) visar vilket steg som står i raden, och kortet som
    // sticker in från kanten visar bara sin tid (klassen i-raden, landing-natt.css) — förut lästes
    // det som klippt text, "20:" och "Fan L" (granskningen 2026-12-03, sjunde varvet).
    var prickar = doc.querySelectorAll('[data-steg-prickar] i');
    var visaPrick = function () {
      var n = Array.prototype.indexOf.call(steg, iRad || steg[0]);
      prickar.forEach(function (p, i) { p.classList.toggle('aktiv', i === n); });
      steg.forEach(function (x, i) { x.classList.toggle('i-raden', i === n); });
    };
    var iRaden = new root.IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) iRad = e.target; });
      visaPrick();
      if (kvallMobil) spela(iRad);
    }, { root: rad, threshold: 0.6 });
    visaPrick();
    steg.forEach(function (x) { iRaden.observe(x); });
    var rubrik = doc.getElementById('kvallen'), skarm = $('.hero-mobil') || telefon, vantar = false;
    var kollaKvall = function () {
      vantar = false;
      var r = (rubrik || rad).getBoundingClientRect(), t = skarm.getBoundingClientRect();
      var nu = r.top < root.innerHeight * 0.5 && t.bottom > root.innerHeight * 0.2;
      if (nu === kvallMobil) return;
      var forr = iHero();
      kvallMobil = nu;
      if (kvallMobil) { spelat = null; spela(iRad || steg[0]); }
      else if (iHero() && !forr) heroBorja();
    };
    root.addEventListener('scroll', function () { if (!vantar) { vantar = true; root.requestAnimationFrame(kollaKvall); } }, { passive: true });
    root.addEventListener('resize', kollaKvall);
    kollaKvall();
    // Ett tryck på ett steg som sticker in från kanten rullar fram det.
    steg.forEach(function (x) { x.addEventListener('click', function () { x.scrollIntoView({ behavior: lugn ? 'auto' : 'smooth', block: 'nearest', inline: 'start' }); }); });
  } else if (root.IntersectionObserver) {
    var obs = new root.IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { spelat = null; spela(e.target); } });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steg.forEach(function (x) { obs.observe(x); });
  }

  // Bakgrundsljuset: starkt i heron, dämpat där man läser.
  var ljus = doc.querySelector('.ljus');
  if (ljus) {
    var dampa = function () { var t = Math.min(root.scrollY / root.innerHeight, 1); ljus.style.opacity = (1 - t * 0.72).toFixed(3); };
    root.addEventListener('scroll', dampa, { passive: true }); dampa();
  }
})(window);
