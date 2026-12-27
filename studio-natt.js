// studio-natt.js — studions skal i nattpaletten (2026-12-02, David godkände mockupen "studio-j").
//
// Tre saker, alla utanför #view så att ingen render() river dem:
//   1. LÄGESRADEN i sidhuvudet: OFFLINE eller LIVE, och hur många scener som är öppna i OBS.
//      Under en LIVE blir hela sidhuvudet neonrosa (html.natt-live) — det ska inte gå att missa.
//   2. HEM: knapparna på sidan (overview-premium.js ritar den), telefonens exempel-iframe, och en
//      omritning när LIVE startar eller slutar. "Just nu" uppdateras på plats, utan render().
//   3. FLIKRADEN på telefon: Hem · LIVE · Overlay · Mer. Fliken heter som sidan den öppnar. "Mer" öppnar samma meny som förut
//      (vyra-mobil.js lådan från vänster). Hamburgaren i
//      sidhuvudet öppnar samma låda (tests/browser/studio-mobil.browser.test.js vaktar den).
//
// Källorna är de som redan finns: VyraLive.tillstand() för LIVE, scenernas hjärtslag i localStorage
// (samma som action-scenes.js), VyraMeny för Nytt. Inget här räknar eller hittar på en siffra.
//
// Overlay-läget (?overlay=1) har ingen ram: filen gör ingenting där, och media.js laddar den inte.
(function () {
  'use strict';
  if (new URLSearchParams(location.search).has('overlay')) return;
  if (window.VyraNatt) return;

  const rot = document.documentElement;
  const SMAL = window.matchMedia ? window.matchMedia('(max-width: 767.98px)') : { matches: false, addEventListener() {} };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function liveNu() {
    try { const t = window.VyraLive && window.VyraLive.tillstand && window.VyraLive.tillstand(); return !!t && t.live === 'aktiv'; } catch (_) { return false; }
  }

  // Scenerna som Actions använder, och deras hjärtslag (< 6 s = öppen i OBS), som action-scenes.js.
  function oppnaScener() {
    let o = {};
    try { o = JSON.parse((window.VyraSessionState && window.VyraSessionState.readExtra && window.VyraSessionState.readExtra('vyra-action-event-v2')) || localStorage.getItem('vyra-action-event-v2') || '{}') || {}; } catch (_) {}
    const actions = Array.isArray(o.actions) ? o.actions : [];
    const nummer = [...new Set(actions.map(a => Number(a.scene && a.scene.number) || 1))];
    if (!nummer.length) nummer.push(1);
    return nummer.filter(n => { try { return Date.now() - Number(localStorage.getItem('vyra-scene-heartbeat-' + n) || 0) < 6000; } catch (_) { return false; } }).sort((a, b) => a - b);
  }

  /* ---- 1b. Fördröjning och kontakt (2026-12-21) ------------------------------------------------
     David: "bygg fördröjningsmåttet och anslutningsstatusen". Två saker i lägesraden:
       * Hur lång tid en gåva tar från TikTok hit, just nu: medianen av de senaste händelserna ur
         latency-probe.js (VyraFordrojning.nu). Ett tryck visar var tiden går, sträcka för sträcka,
         och vad man kan göra åt den största. Ingen siffra visas innan något faktiskt mätts.
       * Att kontakten med VYRA tappats (VyraLive.strom, molnets händelseström). Då kommer inga
         gåvor fram, och det ska stå i klartext i stället för att studion bara blir tyst. Ett kort
         nätverksblink (< 2 s) syns inte: EventSource tar sig tillbaka själv, och en varning som
         blinkar till lär en att sluta läsa den. */
  const TAPP_GRACE_MS = 2000, SNABB_MS = 1500, OKEJ_MS = 4000;
  let rutaOppen = false, tappTimer = 0;
  const sek = ms => {
    const s = ms / 1000;
    if (ms < 100) return '<0,1 s';
    return (s >= 10 ? s.toFixed(0) : s.toFixed(1)).replace('.', ',') + ' s';
  };
  function stromNu() {
    try { return window.VyraLive && typeof window.VyraLive.strom === 'function' ? window.VyraLive.strom() : null; } catch (_) { return null; }
  }
  function fordrojningNu() {
    try { return window.VyraFordrojning && typeof window.VyraFordrojning.nu === 'function' ? window.VyraFordrojning.nu() : null; } catch (_) { return null; }
  }
  function tappText(st) {
    if (!st || (st.lage !== 'ateransluter' && st.lage !== 'avbruten')) return '';
    if (Date.now() - Number(st.sedan || 0) < TAPP_GRACE_MS) return '';
    return st.forsok > 1 ? `Kontakten med VYRA tappad · försök ${st.forsok}` : 'Kontakten med VYRA tappad · försöker igen';
  }
  // Sträckorna i den ordning en gåva färdas. Desktop-vägen (lokal) har ingen molnsträcka.
  function strackor(f) {
    const d = f.delar || {}, ut = [];
    if (d.tiktok != null) ut.push(['tiktok', 'TikTok → VYRA', d.tiktok]);
    if (d.lokal != null) ut.push(['lokal', 'VYRA Desktop → studion', d.lokal]);
    else {
      if (d.moln != null) ut.push(['moln', 'Genom VYRA-molnet', d.moln]);
      if (d.ut != null) ut.push(['ut', 'Molnet → den här datorn', d.ut]);
    }
    return ut;
  }
  const RAD = {
    tiktok: 'Det mesta av tiden går innan gåvan når VYRA. Det är TikToks leverans eller nätet hos bryggan — inget i studion ändrar det.',
    moln: 'Molnet är långsamt just nu. Det brukar gå över av sig självt; håller det i sig, säg till oss.',
    ut: 'Det mesta av tiden går mellan molnet och den här datorn. Med VYRA Desktop på samma dator som OBS går gåvorna den kortaste vägen.',
    lokal: 'VYRA Desktop svarar långsamt. Starta om appen om det håller i sig.'
  };
  function fordrojningHtml(f, live) {
    if (!f || !f.antal || f.ms == null) {
      return live ? '<span class="natt-lage-fordrojning natt-lage-fordrojning-tom"><i></i>Fördröjning mäts vid första gåvan</span>' : '';
    }
    const niva = f.ms <= SNABB_MS ? 'snabb' : f.ms <= OKEJ_MS ? 'okej' : 'langsam';
    const ord = { snabb: 'snabbt', okej: 'okej', langsam: 'långsamt' }[niva];
    const delar = strackor(f);
    const storst = delar.length > 1 && niva !== 'snabb' ? delar.reduce((a, b) => (b[2] > a[2] ? b : a)) : null;
    const rader = delar.map(([k, namn, ms]) => `<li${storst && storst[0] === k ? ' class="storst"' : ''}><span>${namn}</span><b>${sek(ms)}</b></li>`).join('');
    const ko = f.ko != null && f.koAntal
      ? `<p class="natt-fordrojning-ko"><span>Väntar sedan i widgetarnas kö</span><b>+${sek(f.ko)}</b></p>`
        + '<p class="natt-fordrojning-not">Widgetar som visar en gåva i taget låter nästa vänta. Det är inte nätet.</p>'
      : '';
    const rad = storst ? `<p class="natt-fordrojning-rad">${RAD[storst[0]]}</p>`
      + (storst[0] === 'ut' ? '<button type="button" class="natt-fordrojning-knapp" data-ladda-desktop>Hämta VYRA Desktop</button>' : '') : '';
    const matt = f.antal === 1 ? 'Mätt på den första händelsen.' : `Median av de senaste ${f.antal} händelserna.`;
    return `<button type="button" class="natt-lage-fordrojning natt-niva-${niva}" data-natt-fordrojning aria-expanded="${rutaOppen}" aria-controls="nattFordrojningRuta"`
      + ` aria-label="Fördröjning ${sek(f.ms)}, ${ord}. Visa var tiden går"><i></i><b>${sek(f.ms)}</b><span class="natt-lage-fordrojning-ord">fördröjning</span></button>`
      + `<div class="natt-fordrojning-ruta" id="nattFordrojningRuta" role="dialog" aria-label="Var tiden går"${rutaOppen ? '' : ' hidden'}>`
      + `<p class="natt-fordrojning-rubrik"><span>Var tiden går</span><em class="natt-niva-${niva}">${ord[0].toUpperCase() + ord.slice(1)}</em></p>`
      + (rader ? `<ol title="${matt}">${rader}</ol>` : '')
      + `<p class="natt-fordrojning-total"><span>Gåvan når VYRA efter</span><b>${sek(f.ms)}</b></p>`
      + ko + rad
      + '</div>';
  }
  // Rutan hänger under siffran man tryckte på (dator), eller under hela sidhuvudet (telefon).
  function placeraRuta() {
    const ruta = document.querySelector('.natt-fordrojning-ruta'), knapp = document.querySelector('[data-natt-fordrojning]');
    if (!ruta || ruta.hidden || !knapp) return;
    if (SMAL.matches) {
      const h = document.querySelector('main>header');
      ruta.style.left = ''; ruta.style.top = (h ? Math.round(h.getBoundingClientRect().bottom) + 8 : 72) + 'px';
    } else { ruta.style.top = ''; ruta.style.left = Math.max(0, knapp.offsetLeft - 8) + 'px'; }
  }
  function planeraTapp() {
    clearTimeout(tappTimer);
    const st = stromNu();
    if (st && (st.lage === 'ateransluter' || st.lage === 'avbruten')) tappTimer = setTimeout(lagesrad, TAPP_GRACE_MS + 50);
    lagesrad();
  }

  /* ---- 1. Lägesraden ------------------------------------------------------------------------- */
  let senastRad = '';
  function lagesrad() {
    const header = document.querySelector('main>header');
    if (!header) return;
    let rad = header.querySelector('[data-natt-lage]');
    if (!rad) {
      rad = document.createElement('div');
      rad.className = 'natt-lage';
      rad.dataset.nattLage = '';
      rad.setAttribute('role', 'status');
      header.prepend(rad);
    }
    const live = liveNu();
    const scener = oppnaScener();
    const scenText = scener.length
      ? (scener.length === 1 ? `Scen ${scener[0]} öppen i OBS` : `Scen ${scener.slice(0, -1).join(', ')} och ${scener[scener.length - 1]} öppna i OBS`)
      : '';
    const tapp = tappText(stromNu());
    if (tapp) rutaOppen = false;
    const html = `<span class="natt-lage-markor"><i></i>${live ? 'LIVE' : 'OFFLINE'}</span>`
      + `<span class="natt-lage-text">${live ? 'Du sänder nu' : 'Du är inte live just nu'}</span>`
      + (tapp ? `<span class="natt-lage-tapp" role="alert" title="${esc(tapp)}"><i></i><span class="natt-lage-tapp-lang">${esc(tapp)}</span><span class="natt-lage-tapp-kort">Kontakten tappad</span></span>` : fordrojningHtml(fordrojningNu(), live))
      + (scenText ? `<span class="natt-lage-scen"><i></i>${esc(scenText)}</span>` : '');
    if (html !== senastRad) { rad.innerHTML = html; senastRad = html; placeraRuta(); }
    rot.classList.toggle('natt-live', live);
  }

  /* ---- 2. Hem -------------------------------------------------------------------------------- */
  let senastLive = null;
  function vyNu() { try { return typeof view !== 'undefined' ? view : ''; } catch (_) { return ''; } }

  function liveAndrat() {
    const live = liveNu();
    lagesrad();
    if (senastLive !== null && live !== senastLive && vyNu() === 'home' && document.querySelector('#view .hem-topp')) bytHemsLage();
    senastLive = live;
  }

  // Byter bara de delar av Hem som skiljer LIVE från offline: toppen, Nytt och "Just nu". Historiken
  // och toppgivarna står kvar orörda — en hel render() hade hämtat dem igen mitt i en gåvoskur
  // (tests/browser/command-center-toppgivare.browser.test.js räknar hämtningarna).
  function bytHemsLage() {
    if (typeof window.VyraPremiumHome !== 'function') return;
    const t = document.createElement('template');
    try { t.innerHTML = window.VyraPremiumHome(); } catch (_) { return; }
    const vy = document.getElementById('view');
    const gammalTopp = vy.querySelector('.hem-topp'), nyTopp = t.content.querySelector('.hem-topp');
    if (!gammalTopp || !nyTopp) return;
    gammalTopp.replaceWith(nyTopp);
    const gammaltNytt = vy.querySelector('.hem-nytt'), nyttNytt = t.content.querySelector('.hem-nytt');
    if (gammaltNytt) gammaltNytt.remove();
    if (nyttNytt) nyTopp.after(nyttNytt);
    // "Just nu" ligger sedan 2026-12-03 i toppen (bredvid hälsningen under LIVE), så det följer med
    // toppen ovan. Står det kvar en panel i rutnätet från en äldre ritning tas den bort.
    const gammalFlode = vy.querySelector('.hem-rutnat [data-hem-flode]');
    if (gammalFlode && gammalFlode.closest('.hem-panel')) gammalFlode.closest('.hem-panel').remove();
    telefon();
    nytt();
  }

  // EN LADDNING PER BESÖK PÅ HEM (2026-12-03). Studions render() bygger om hela #view, och när
  // studion startar körs den 20–30 gånger på två sekunder. Varje gång blev telefonens iframe en ny
  // nod med ny src: demon (studio.html?overlay=1&demo=1) laddades om lika många gånger, och de
  // laddningar som hann starta battle-widgetens video (pink-princess/x2.webm, ~4 MB) höll var sin
  // hämtning öppen — fem stycken i CI. En iframe som lyfts ur dokumentet förlorar sin sida, så den
  // kan inte bara flyttas tillbaka efteråt.
  //
  // Därför lyfts telefonens skärm (iframe, chatt och LIVE-rad) åt sidan MED moveBefore() precis
  // före render(), och sätts sedan in i stället för den nya, tomma skärmen. moveBefore flyttar
  // noden utan att den lämnar dokumentet, så iframen behåller sin sida. Ritar render() ingen telefon
  // (en annan vy, eller LIVE där "Just nu" tar platsen) tas skärmen bort: demon stängs när man
  // lämnar Hem och laddas på nytt när man kommer tillbaka.
  // Webbläsare utan moveBefore() får i stället vänta tills #view stått still en stund innan src sätts,
  // så att startens omritningar inte hinner ladda demon flera gånger.
  // tests/browser/hem-telefon-en-laddning.browser.test.js räknar laddningarna och videohämtningarna.
  const FLYTTA = typeof Element !== 'undefined' && typeof Element.prototype.moveBefore === 'function';
  let parkering = null, skarmObs = null, laddTimer = 0, vilar = false;
  function parkera() {
    if (!parkering || !parkering.isConnected) {
      parkering = document.createElement('div');
      parkering.dataset.hemParkering = '';
      parkering.hidden = true;
      document.body.append(parkering);
    }
    return parkering;
  }
  function slappTelefon(skarm) {
    if (skarmObs) { skarmObs.disconnect(); skarmObs = null; }
    skarm.remove();
  }
  // Samma sak för ramen med nyheten i Nytt: den behåller sin sida genom omritningarna.
  function behallTelefonGenomRender() {
    if (!FLYTTA || typeof render !== 'function' || render.vyraNattTelefon) return;
    const tidigare = render;
    const RAMAR = [['[data-hem-ram]', slappTelefon], ['[data-hem-nytt-ram]', slappNytt]];
    const ny = function () {
      const parkerade = RAMAR.map(([sel, slapp]) => {
        const ram = document.querySelector('#view ' + sel + '[data-laddad]');
        let skarm = ram && ram.parentElement;
        if (skarm) { try { parkera().moveBefore(skarm, null); } catch (_) { skarm = null; } }
        return skarm ? { sel, slapp, skarm, src: ram.dataset.src } : null;
      }).filter(Boolean);
      try { return tidigare.apply(this, arguments); }
      finally {
        parkerade.forEach(({ sel, slapp, skarm, src }) => {
          const plats = document.querySelector('#view ' + sel + ':not([data-laddad])');
          const nySkarm = plats && plats.dataset.src === src ? plats.parentElement : null;
          let insatt = false;
          if (nySkarm && nySkarm.parentElement) {
            try { nySkarm.parentElement.moveBefore(skarm, nySkarm); nySkarm.remove(); insatt = true; } catch (_) {}
          }
          if (!insatt) slapp(skarm);
        });
      }
    };
    ny.vyraNattTelefon = true;
    render = ny;
  }

  // Telefonen laddas först när den syns, och bara där den får plats (inte på telefon).
  function telefon() {
    const ram = document.querySelector('#view [data-hem-ram]');
    if (!ram || ram.dataset.laddad || SMAL.matches) return;
    if (!FLYTTA) {
      // Ingen moveBefore(): vänta tills omritningarna lagt sig, och ladda den ram som då står kvar.
      clearTimeout(laddTimer);
      laddTimer = setTimeout(() => { if (ram.isConnected) laddaTelefon(ram); }, 400);
      return;
    }
    laddaTelefon(ram);
  }
  function laddaTelefon(ram) {
    if (ram.dataset.laddad || vilar) return;
    ram.dataset.laddad = '1';
    const skarm = ram.parentElement;
    // Overlayn ritas i samma bredd som startsidans telefon (320 px, skalad upp till skärmen) och
    // lika hög som skärmen. I 540 px bredd ritades exemplets kort "Senaste gåvogivare" i en annan
    // proportion, och skärmens kant klippte avataren (granskningen 2026-12-03).
    const BREDD = 320;
    const skala = () => {
      if (!skarm || !skarm.clientWidth) return;
      const s = skarm.clientWidth / BREDD;
      ram.style.width = BREDD + 'px';
      ram.style.height = Math.round(skarm.clientHeight / s) + 'px';
      ram.style.transform = 'scale(' + s.toFixed(4) + ')';
    };
    skala();
    if (skarmObs) skarmObs.disconnect();
    skarmObs = window.ResizeObserver && skarm ? new ResizeObserver(skala) : null;
    if (skarmObs) skarmObs.observe(skarm);
    ram.src = ram.dataset.src;
  }
  // EN WIDGET I TAGET (David 2026-12-06: "mobilen där uppe ska visa våra widgetar en och en, men nu
  // visar den bara Top Gift"). Telefonen skickade tre gåvor utan att välja widget, så bara Top Gift
  // och diamantmålet fick något att visa. Nu går den igenom samma widgetar, i samma ordning och med
  // samma händelser som startsidans telefon (landing-telefon.js STEG): demon nollställer, låter
  // stegets händelser gå in och visar BARA den widget som är i fokus (vyra-demo.js `live`).
  // Händelserna går bara in i iframens minne (demoläget stänger lagring och nätverk).
  //
  // Telefonens översta rad (@dinkanal, LIVE) syns först när demon svarat att stegets widget syns
  // ({ vyraDemoLive }): telefonen säger aldrig LIVE med en tom overlay. Varje steg får en rad i
  // chatten längst ner, som i startsidans telefon (granskningen 2026-12-03, sjätte varvet).
  // Tiderna låter varje firande och klipp spela klart (samma som startsidans HERO_TIDER).
  let matchNr = 0;
  const HEM_STEG = [
    { widget: 'toplike', tid: 6200, rad: ['mira', 'tryckte 480 likes'],
      h: () => [['likes', { lista: [['mira', 480], ['sara', 420], ['leo', 380]] }]] },
    { widget: 'topgift', tid: 7000, rad: ['sara', 'skickade Lion'],
      h: () => [['gava', { namn: 'sara', gava: 'Lion' }]] },
    { widget: 'streak', tid: 4800, rad: ['leo', 'skickade Rose ×18'],
      h: () => [['gava', { namn: 'leo', gava: 'Rose', antal: 6 }]],
      // Streaken växer medan steget står: 6 → 10 → 14 → 18.
      sedan: skicka => [10, 14, 18].forEach((x, i) => skicka({ vyraDemo: 'handelser', lista: [['gava', { namn: 'leo', gava: 'Rose', antal: x }]] }, 700 * (i + 1))) },
    { widget: 'paket', tid: 7000, rad: [null, 'Matchen har börjat'],
      h: () => [['battle', { status: 'start', id: 'hem-match-' + (++matchNr) }]] },
    { widget: 'mvp', tid: 7600, rad: ['leo', 'blev matchens MVP'],
      h: () => { const id = 'hem-match-' + (++matchNr); return [['battle', { status: 'start', id, kvar: 20 }], ['gava', { namn: 'leo', gava: 'Galaxy', antal: 3 }],
        ['gava', { namn: 'sara', gava: 'Rose', antal: 5 }], ['battle', { status: 'end', id, oss: 3005, dem: 1860 }]]; } },
    { widget: 'fl50', tid: 5000, rad: ['noah', 'nådde nivå 50 i fanklubben'], h: () => [['fl50', { namn: 'noah' }]] },
    { widget: 'gifter', tid: 7400, rad: ['leo', 'gick upp en gåvonivå'], h: () => [['gifter', { namn: 'leo', niva: 25 }]] },
    { widget: 'fan', tid: 7800, rad: ['mira', 'gick upp en fanklubbsnivå'], h: () => [['fan', { namn: 'mira', niva: 12 }]] },
    { widget: 'guardian', tid: 7400, rad: ['elin', 'kom in som din Beskyddare'], h: () => [['guardian', { namn: 'elin' }]] }
  ];
  const HEM_CHATT_MAX = 4;
  let slingaTimers = [], slingaNr = 0, vantarSvar = null;
  function stoppaSlinga() { slingaTimers.forEach(clearTimeout); slingaTimers = []; vantarSvar = null; }
  function chattrad(vem, text) {
    const ul = document.querySelector('#view [data-hem-chatt]'); if (!ul) return;
    const li = document.createElement('li');
    if (vem) { const b = document.createElement('b'); b.textContent = '@' + vem; li.append(b, document.createTextNode(' ')); }
    li.append(document.createTextNode(text));
    ul.append(li);
    while (ul.children.length > HEM_CHATT_MAX) ul.firstElementChild.remove();
  }
  function hemSteg(ram, i) {
    const steg = HEM_STEG[i % HEM_STEG.length];
    const vid = (ms, f) => slingaTimers.push(setTimeout(() => { if (ram.isConnected) f(); }, ms));
    const skicka = (m, ms) => vid(ms || 0, () => ram.contentWindow.postMessage(m, location.origin));
    const id = ++slingaNr;
    vantarSvar = { id, steg, skicka };
    skicka({ vyraDemo: 'live', id, widget: steg.widget, handelser: steg.h() });
    // Lugn rörelse: första widgeten (Top Like) läggs dit en gång och står stilla.
    if (LUGN) return;
    vid(steg.tid, () => hemSteg(ram, i + 1));
  }
  const LUGN = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  addEventListener('message', e => {
    const ram = document.querySelector('#view [data-hem-ram]');
    if (!ram || e.origin !== location.origin || e.source !== ram.contentWindow || !e.data) return;
    if (e.data.vyraDemoLive) {
      const topp = document.querySelector('#view [data-hem-topp]'); if (topp) topp.hidden = false;
      const v = vantarSvar;
      if (v && v.id === e.data.vyraDemoLive) {
        vantarSvar = null;
        if (v.steg.rad) chattrad(v.steg.rad[0], v.steg.rad[1]);
        if (v.steg.sedan) v.steg.sedan(v.skicka);
      }
      return;
    }
    if (!e.data.vyraDemoRedo) return;
    // Demon är redo (första gången, eller efter att ramen laddats om): slingan börjar om från Top Like.
    stoppaSlinga();
    hemSteg(ram, 0);
  });

  // NYTT SOM LEVANDE WIDGETAR (David 2026-12-06: "widget där nere ska de inte vara bild, de ska vara
  // fungerande"). Ramen i Nytt kör demoläget med nytt=1 (vyra-demo.js VISNINGAR) och visar en nyhet i
  // taget: Hem säger vilken med { vyraDemo: 'visa', vad }, och demon låter händelser droppa in. Listan
  // bredvid väljer nyhet; utan klick går Hem vidare var 9:e sekund. EN ram för alla nyheter, laddad en
  // gång per besök på Hem (som telefonen): att byta nyhet laddar inte om den.
  //
  // Duken är 432 × 768 (9:16). Ramen ritas i den storleken och skalas så att ytan nyhetens widgetar tar
  // fyller rutan: demon mäter ytan och skickar den ({ vyraDemoRuta: [x, y, b, h] }). Tills den kommit
  // visas hela duken.
  const NYTT_BYT = 9000, DUK_B = 432, DUK_H = 768;
  const HELA_DUKEN = [0, 0, 432, 768], NYTT_MAX_ZOOM = 2.2;
  let nyttObs = null, nyttTimer = 0, nyttLaddTimer = 0, nyttRuta = HELA_DUKEN, nyttVad = null;
  const nyttRam = () => document.querySelector('#view [data-hem-nytt-ram]');
  function slappNytt(skarm) {
    if (nyttObs) { nyttObs.disconnect(); nyttObs = null; }
    clearTimeout(nyttTimer); nyttTimer = 0;
    skarm.remove();
  }
  function skalaNytt() {
    const ram = nyttRam(), skarm = ram && ram.parentElement;
    if (!skarm || !skarm.clientWidth) return;
    const W = skarm.clientWidth, H = skarm.clientHeight, [rx, ry, rb, rh] = nyttRuta;
    const s = Math.min(NYTT_MAX_ZOOM, W / rb, H / rh);
    const x = (W - rb * s) / 2 - rx * s, y = (H - rh * s) / 2 - ry * s;
    ram.style.width = DUK_B + 'px';
    ram.style.height = DUK_H + 'px';
    ram.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) scale(' + s.toFixed(4) + ')';
  }
  // Ramen laddas först när minst halva rutan syns: en andra demo laddas bara för den som tittar.
  let nyttSyn = null;
  function nytt() {
    const ram = nyttRam();
    if (!ram || ram.dataset.laddad) return;
    if (window.IntersectionObserver && !ram.dataset.syns) {
      if (nyttSyn && nyttSyn.ram === ram) return;
      if (nyttSyn) nyttSyn.obs.disconnect();
      const obs = new IntersectionObserver(e => {
        if (!e.some(x => x.isIntersecting && x.intersectionRatio >= 0.5)) return;
        obs.disconnect(); nyttSyn = null;
        ram.dataset.syns = '1';
        nytt();
      }, { threshold: [0, 0.5] });
      obs.observe(ram.parentElement);
      nyttSyn = { ram, obs };
      return;
    }
    if (!FLYTTA) {
      clearTimeout(nyttLaddTimer);
      nyttLaddTimer = setTimeout(() => { if (ram.isConnected) laddaNytt(ram); }, 400);
      return;
    }
    laddaNytt(ram);
  }
  function laddaNytt(ram) {
    if (ram.dataset.laddad || vilar) return;
    ram.dataset.laddad = '1';
    skalaNytt();
    if (nyttObs) nyttObs.disconnect();
    nyttObs = window.ResizeObserver ? new ResizeObserver(skalaNytt) : null;
    if (nyttObs) nyttObs.observe(ram.parentElement);
    ram.src = ram.dataset.src;
  }
  function visaNytt(i) {
    const lista = typeof window.hemNyttLista === 'function' ? window.hemNyttLista() : [];
    const ram = nyttRam();
    if (!lista.length || !ram) return;
    i = ((i % lista.length) + lista.length) % lista.length;
    const n = lista[i];
    window.VyraHemNytt = { i };
    const sek = ram.closest('.hem-nytt');
    nyttVad = n.demo; nyttRuta = HELA_DUKEN;
    skalaNytt();
    if (sek) {
      const satt = (sel, text) => { const el = sek.querySelector(sel); if (el) el.textContent = text; };
      satt('[data-hem-nytt-namn]', n.namn);
      satt('[data-hem-nytt-besk]', n.text);
      satt('[data-hem-nytt-datum]', 'Nytt · ' + (window.hemNyttDatum ? window.hemNyttDatum(n.datum) : n.datum));
      sek.querySelectorAll('[data-hem-nytt-val]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.hemNyttVal === i)));
    }
    if (ram.contentWindow) ram.contentWindow.postMessage({ vyraDemo: 'visa', vad: n.demo }, location.origin);
  }
  // En nyhet står kvar NYTT_BYT ms, eller sin egen `visas` (studio-meny.js NYTT): ett chattspel behöver ett helt
  // lopp på sig, annars hinner rutan bara visa anmälan innan nästa nyhet tar över.
  function nyttVidare() {
    clearTimeout(nyttTimer); nyttTimer = 0;
    if (LUGN) return;
    const lista = typeof window.hemNyttLista === 'function' ? window.hemNyttLista() : [];
    const nu = lista[((window.VyraHemNytt && window.VyraHemNytt.i) | 0) % (lista.length || 1)];
    const ms = nu && Number(nu.visas) > 0 ? Number(nu.visas) : NYTT_BYT;
    nyttTimer = setTimeout(() => {
      nyttTimer = 0;
      if (!nyttRam()) return;
      visaNytt(((window.VyraHemNytt && window.VyraHemNytt.i) | 0) + 1);
      nyttVidare();
    }, ms);
  }
  addEventListener('message', e => {
    const ram = nyttRam();
    if (!ram || e.origin !== location.origin || e.source !== ram.contentWindow || !e.data) return;
    const r = e.data.vyraDemoRuta;
    if (Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && r[2] > 0 && r[3] > 0) {
      if (e.data.vad === nyttVad) { nyttRuta = r; skalaNytt(); }
      return;
    }
    if (!e.data.vyraDemoRedo) return;
    visaNytt((window.VyraHemNytt && window.VyraHemNytt.i) | 0);
    nyttVidare();
  });
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('#view [data-hem-nytt-val]') : null;
    if (!b) return;
    e.preventDefault();
    visaNytt(+b.dataset.hemNyttVal);
    nyttVidare();
  });

  // DEMORNA VILAR NÄR INGEN TITTAR (David 2026-12-21: "bygg och mät minnesförbättringarna").
  // Uppmätt i VYRA Desktop, tre gåvoskurar à 90 s med vila emellan (2 650 gåvor):
  //   Inställningar, inga demor ............ webbläsardelen 183–187 MB, helt platt genom alla gåvor
  //   Hem med båda demorna, INGA gåvor ...... 246 → 300–352 MB, och den gungar så länge demorna går
  // Gåvorna kostar alltså ingenting – det är de två demorna på Hem som äter minne och processor. Och
  // under en sändning står appen ofta kvar på Hem bakom OBS, där ingen ser dem. När fönstret varit dolt
  // (minimerat, eller helt täckt på Windows) i VILA_MS stängs bägge ramarna; när det syns igen laddas
  // de på nytt och börjar om. Ett snabbt alt-tab laddar inget om. tests/browser/hem-demo-vilar.browser.test.js
  const VILA_MS = 20000;
  let vilaTimer = 0;
  function vila() {
    vilaTimer = 0;
    if (!document.hidden) return;
    const stang = (sel, stopp) => {
      const ram = document.querySelector('#view ' + sel + '[data-laddad]');
      if (!ram) return false;
      stopp();
      ram.src = 'about:blank';
      delete ram.dataset.laddad;
      return true;
    };
    const tel = stang('[data-hem-ram]', () => {
      stoppaSlinga();
      if (skarmObs) { skarmObs.disconnect(); skarmObs = null; }
      // Telefonen säger aldrig LIVE med en tom skärm: raden kommer tillbaka när demon svarat.
      const topp = document.querySelector('#view [data-hem-topp]'); if (topp) topp.hidden = true;
    });
    const ny = stang('[data-hem-nytt-ram]', () => {
      clearTimeout(nyttTimer); nyttTimer = 0;
      if (nyttObs) { nyttObs.disconnect(); nyttObs = null; }
    });
    vilar = tel || ny;
  }
  document.addEventListener('visibilitychange', () => {
    clearTimeout(vilaTimer); vilaTimer = 0;
    if (document.hidden) { vilaTimer = setTimeout(vila, VyraNattVilaMs()); return; }
    if (!vilar) return;
    vilar = false;
    telefon();
    nytt();
  });
  const VyraNattVilaMs = () => Number(window.VyraNatt && window.VyraNatt.vilaMs) > 0 ? Number(window.VyraNatt.vilaMs) : VILA_MS;

  function flode() {
    const nod = document.querySelector('#view [data-hem-flode]');
    if (!nod || typeof window.hemFlodeHtml !== 'function') return;
    const html = window.hemFlodeHtml();
    if (nod.innerHTML !== html) nod.innerHTML = html;
  }
  let flodeTimer = 0;
  addEventListener('vyra-live-event', () => {
    if (flodeTimer) return;
    flodeTimer = setTimeout(() => { flodeTimer = 0; flode(); }, 400);
  });

  function ga(mal) {
    if (mal === 'layout') {
      const a = document.querySelector('aside a[href="layout.html"]');
      if (a) a.click(); else location.href = 'layout.html';
      return;
    }
    if (mal.startsWith('widget:')) { window.VyraMeny?.oppnaWidget?.(mal.slice(7)); return; }
    if (mal === 'livestudio') {
      document.querySelector('aside [data-extra="guide"]')?.click();
      setTimeout(() => document.querySelector('#guideLiveStudio')?.scrollIntoView({ block: 'start' }), 60);
      return;
    }
    const [typ, namn] = String(mal).split(':');
    const knapp = document.querySelector(`aside [data-${typ}="${namn}"]`);
    if (knapp) knapp.click();
  }

  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const mal = t.closest('[data-hem-ga]');
    if (mal) { e.preventDefault(); ga(mal.dataset.hemGa); return; }
    if (t.closest('[data-hem-anslut]')) { e.preventDefault(); const k = document.querySelector('.head-actions .connect'); if (k) k.click(); return; }
    if (t.closest('[data-hem-nytt]')) { e.preventDefault(); if (window.VyraMeny && window.VyraMeny.oppnaNytt) window.VyraMeny.oppnaNytt(); return; }
    const flik = t.closest('[data-natt-flik]');
    if (flik) { e.preventDefault(); flikVal(flik.dataset.nattFlik); return; }
    if (t.closest('#newAeEventCard')) pekaPaSkapaAction();
  });

  // Action & Event: "＋ Koppla Event" utan Actions svarar "Skapa en Action först" (action-event.js
  // eventModal). Svaret gäller Actions-kortet, så det är "＋ Skapa Action" som pekas ut — en ring en
  // stund, och knappen rullas fram om den ligger utanför fönstret (på telefon står den en skärm upp).
  // Klicket i sig rörs inte: action-event.js bindning ger toasten som förut.
  let pekarTimer = 0;
  function pekaPaSkapaAction() {
    if (!document.querySelector('#view .ae-actions-card > .ae-empty-state')) return;
    const k = document.querySelector('#view .ae-actions-card #newAeAction');
    if (!k) return;
    k.setAttribute('data-natt-pekar', '');
    const r = k.getBoundingClientRect();
    if (r.top < 60 || r.bottom > innerHeight - 80) k.scrollIntoView({ block: 'center', behavior: 'smooth' });
    clearTimeout(pekarTimer);
    pekarTimer = setTimeout(() => k.removeAttribute('data-natt-pekar'), 2400);
  }

  /* ---- 3. Flikraden på telefon ----------------------------------------------------------------- */
  const FLIKAR = [['hem', 'Hem', 'view:home'], ['live', 'LIVE', 'extra:liveControl'], ['overlay', 'Overlay', 'view:overlay'], ['mer', 'Mer', '']];
  function flikrad() {
    let nav = document.querySelector('[data-natt-flikar]');
    if (nav) return nav;
    nav = document.createElement('nav');
    nav.className = 'natt-flikar';
    nav.dataset.nattFlikar = '';
    nav.setAttribute('aria-label', 'Snabbval');
    nav.innerHTML = FLIKAR.map(([id, namn]) => `<button type="button" data-natt-flik="${id}">${namn}${id === 'live' ? '<i class="natt-flik-prick" aria-hidden="true"></i>' : ''}</button>`).join('');
    document.body.append(nav);
    return nav;
  }
  function flikVal(id) {
    const rad = FLIKAR.find(f => f[0] === id);
    if (!rad) return;
    if (id === 'mer') {
      const k = document.getElementById('vyMenyKnapp');
      if (k) k.click();
      return;
    }
    if (rot.classList.contains('vy-meny-oppen')) { const k = document.getElementById('vyMenyKnapp'); if (k) k.click(); }
    ga(rad[2]);
  }
  function markeraFlik() {
    const nav = document.querySelector('[data-natt-flikar]');
    if (!nav) return;
    const aktiv = document.querySelector('aside nav .active, aside .aside-bottom .active');
    const vy = aktiv ? (aktiv.dataset.view ? 'view:' + aktiv.dataset.view : aktiv.dataset.extra ? 'extra:' + aktiv.dataset.extra : '') : '';
    const mer = rot.classList.contains('vy-meny-oppen');
    nav.querySelectorAll('[data-natt-flik]').forEach(b => {
      const f = FLIKAR.find(x => x[0] === b.dataset.nattFlik);
      const pa = mer ? f[0] === 'mer' : (f[2] && f[2] === vy) || (f[0] === 'mer' && !!vy && !FLIKAR.some(x => x[2] === vy));
      b.classList.toggle('pa', pa);
      if (pa) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  // VYRA Desktop på Hem: här bytte desktopPaHem() ut knappen "Ladda ner" mot "publiceras snart" när
  // metadatan inte gick att hämta. Davids beslut 2026-12-03: Desktop finns och beskrivs aldrig som
  // "kommer snart". Knappen står kvar; vyra-desktop.js tar klicket och försöker igen, och säger
  // "Nedladdningen svarar inte just nu — försök igen om en stund" om servern fortfarande inte svarar.

  // PROFILBOKSTAVEN i sidomenyn stod som "AV" ur studio.html och ändrades aldrig, medan Hem visade
  // första bokstaven i namnet ("S" för Streamer). Bägge läser nu samma namn: det som står i
  // #userName (studio.js och account-profile.js skriver det). Inloggningen rörs inte — bokstaven
  // följer bara texten som redan visas.
  // NAMNET I SIDOMENYN (granskningen 2026-12-03, femte varvet): utan konto stod studions
  // standardnamn "Streamer" där, som om det var användarens. Ett standardnamn (overview-premium.js,
  // VyraHemNamn) visas som "Ditt konto" och ger bokstaven V. Bara texten som visas ändras — state.user
  // och inloggningen rörs inte, och ett riktigt namn skrivs som vanligt av studio.js/account-profile.js.
  const DITT_KONTO = 'Ditt konto';
  function profilbokstav() {
    const namn = document.getElementById('userName');
    const ruta = document.querySelector('aside .user > i');
    if (!namn || !ruta) return;
    let t = (namn.textContent || '').trim();
    const riktigt = typeof window.VyraHemNamn === 'function' ? window.VyraHemNamn(t) : (['Streamer', 'Konto', 'VYRA-konto'].includes(t) ? '' : t);
    if (t && t !== DITT_KONTO && !riktigt) { namn.textContent = DITT_KONTO; t = DITT_KONTO; }
    const bokstav = (t && t !== DITT_KONTO && riktigt ? t : 'V').charAt(0).toUpperCase();
    if (ruta.textContent !== bokstav) ruta.textContent = bokstav;
    if (!ruta.hasAttribute('aria-hidden')) ruta.setAttribute('aria-hidden', 'true');
  }

  /* ---- Kontots rad i sidomenyns fot ---------------------------------------------------------- */
  // studio.html skriver "Kontrollerar konto…" och account-profile.js byter den när inloggningen är
  // klar. Kommer inget svar (ingen kontakt med servern, eller en lokal server utan konton) stod
  // texten kvar för evigt — granskningen 2026-12-03 såg den i varje bild. Bara VISNINGEN ändras
  // här: efter en stund utan inloggad användare töms raden, i stället för att lova en kontroll
  // som inte pågår. Svarar servern senare skriver account-profile.js sin rad som vanligt.
  const KONTROLLERAR = ['Kontrollerar konto…', 'Checking account…'];
  function kontoRad() {
    const plan = document.getElementById('accountPlan');
    if (!plan || !KONTROLLERAR.includes(plan.textContent.trim())) return;
    try { if (window.VyraAuth && window.VyraAuth.currentUser && window.VyraAuth.currentUser()) return; } catch (_) {}
    plan.textContent = '';
  }

  /* ---- Uppstart ------------------------------------------------------------------------------ */
  function efterRender() {
    lagesrad();
    profilbokstav();
    telefon();
    nytt();
    if (SMAL.matches) { flikrad(); markeraFlik(); }
  }
  function start() {
    behallTelefonGenomRender();
    efterRender();
    senastLive = liveNu();
    const vy = document.getElementById('view');
    if (vy && window.MutationObserver) new MutationObserver(() => efterRender()).observe(vy, { childList: true });
    new MutationObserver(markeraFlik).observe(rot, { attributes: true, attributeFilter: ['class'] });
    const aside = document.querySelector('body>aside');
    if (aside) new MutationObserver(markeraFlik).observe(aside, { attributes: true, subtree: true, attributeFilter: ['class'] });
    const anvandare = document.getElementById('userName');
    if (anvandare && window.MutationObserver) new MutationObserver(profilbokstav).observe(anvandare, { childList: true, characterData: true, subtree: true });
    if (SMAL.addEventListener) SMAL.addEventListener('change', efterRender);
    addEventListener('vyra-live-tillstand', liveAndrat);
    addEventListener('vyra-auth-local', kontoRad);
    addEventListener('vyra-fordrojning', lagesrad);
    addEventListener('vyra-strom', planeraTapp);
    addEventListener('vyra-session-ended', () => { rutaOppen = false; lagesrad(); });
    // Rutan med sträckorna: knappen växlar, Escape och ett klick utanför stänger.
    document.addEventListener('click', e => {
      const knapp = e.target.closest && e.target.closest('[data-natt-fordrojning]');
      if (knapp) {
        rutaOppen = !rutaOppen; senastRad = ''; lagesrad();
        const ny = document.querySelector('[data-natt-fordrojning]'); if (ny) ny.focus();
        return;
      }
      if (rutaOppen && !(e.target.closest && e.target.closest('.natt-fordrojning-ruta'))) { rutaOppen = false; senastRad = ''; lagesrad(); }
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !rutaOppen) return;
      rutaOppen = false; senastRad = ''; lagesrad();
      const k = document.querySelector('[data-natt-fordrojning]'); if (k) k.focus();
    });
    setTimeout(kontoRad, 6000);
    setInterval(() => { if (!document.hidden) liveAndrat(); }, 5000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  window.VyraNatt = { lagesrad, flikVal, oppnaScener };
})();
