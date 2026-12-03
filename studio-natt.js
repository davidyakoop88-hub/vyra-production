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
    const html = `<span class="natt-lage-markor"><i></i>${live ? 'LIVE' : 'OFFLINE'}</span>`
      + `<span class="natt-lage-text">${live ? 'Du sänder nu' : 'Du är inte live just nu'}</span>`
      + (scenText ? `<span class="natt-lage-scen"><i></i>${esc(scenText)}</span>` : '');
    if (html !== senastRad) { rad.innerHTML = html; senastRad = html; }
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
  let parkering = null, skarmObs = null, laddTimer = 0;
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
  function behallTelefonGenomRender() {
    if (!FLYTTA || typeof render !== 'function' || render.vyraNattTelefon) return;
    const tidigare = render;
    const ny = function () {
      const ram = document.querySelector('#view [data-hem-ram][data-laddad]');
      let skarm = ram && ram.parentElement, src = ram && ram.dataset.src;
      if (skarm) { try { parkera().moveBefore(skarm, null); } catch (_) { skarm = null; } }
      try { return tidigare.apply(this, arguments); }
      finally {
        if (skarm) {
          const plats = document.querySelector('#view [data-hem-ram]:not([data-laddad])');
          const nySkarm = plats && plats.dataset.src === src ? plats.parentElement : null;
          let insatt = false;
          if (nySkarm && nySkarm.parentElement) {
            try { nySkarm.parentElement.moveBefore(skarm, nySkarm); nySkarm.remove(); insatt = true; } catch (_) {}
          }
          if (!insatt) slappTelefon(skarm);
        }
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
    if (ram.dataset.laddad) return;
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
  // Demon ritar sina widgetar tomma tills något händer. Tre provgåvor när den är redo, så att
  // exemplet visar vad widgetarna gör — samma demo och samma händelser som startsidans telefon.
  // De går bara in i iframens minne (demoläget stänger lagring och nätverk).
  //
  // Telefonens översta rad (@dinkanal, LIVE) som i startsidans telefon (granskningen 2026-12-03,
  // nionde varvet). Den syns först när demon svarat att den första gåvan är ritad ({ vyraDemoLive }):
  // telefonen säger aldrig LIVE med en tom overlay.
  addEventListener('message', e => {
    const ram = document.querySelector('#view [data-hem-ram]');
    if (!ram || e.origin !== location.origin || e.source !== ram.contentWindow || !e.data) return;
    if (e.data.vyraDemoLive) {
      const topp = document.querySelector('#view [data-hem-topp]'); if (topp) topp.hidden = false;
      return;
    }
    if (!e.data.vyraDemoRedo) return;
    // Telefonens nedre del var tom och svart (granskningen 2026-12-03, sjätte varvet). Varje gåva får
    // en rad i en chatt längst ner, som i startsidans telefon.
    const chattrad = d => {
      const ul = document.querySelector('#view [data-hem-chatt]'); if (!ul) return;
      const li = document.createElement('li'), b = document.createElement('b');
      b.textContent = '@' + d.namn;
      li.append(b, document.createTextNode(' skickade ' + d.gava + (d.antal > 1 ? ' ×' + d.antal : '')));
      ul.append(li);
    };
    const skicka = (d, ms) => setTimeout(() => { if (ram.isConnected) { ram.contentWindow.postMessage(Object.assign({ vyraDemo: 'gava' }, d), location.origin); chattrad(d); } }, ms);
    // Samma tre gåvor som startsidans stillbild: topplistan 29 999 + 3 000 + 1 000 och diamantmålet
    // (som börjar på 0 i demon) 33 999 — siffrorna går ihop.
    // Den första gåvan gör telefonen live ('live' i vyra-demo.js: nollställ och gåva i samma steg).
    setTimeout(() => { if (ram.isConnected) { ram.contentWindow.postMessage({ vyraDemo: 'live', id: 1, gavor: [{ namn: 'sara', gava: 'Lion', antal: 1 }] }, location.origin); chattrad({ namn: 'sara', gava: 'Lion', antal: 1 }); } }, 300);
    skicka({ namn: 'leo', gava: 'Galaxy', antal: 3 }, 1400);
    skicka({ namn: 'mira', gava: 'Galaxy', antal: 1 }, 2600);
  });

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
    setTimeout(kontoRad, 6000);
    setInterval(() => { if (!document.hidden) liveAndrat(); }, 5000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  window.VyraNatt = { lagesrad, flikVal, oppnaScener };
})();
