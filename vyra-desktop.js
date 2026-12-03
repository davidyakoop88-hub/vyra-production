// Vagen till skrivbordsappen inifran Studion.
//
// Fore den har filen fanns ingen. Fyra stallen namnde VYRA Desktop — tva tomma tillstand
// ("Anslut VYRA Desktop sa visas riktiga TikTok-handelser"), guidens OBS-kort och guidens FAQ —
// och inget av dem var en lank. Enda mekanismen var studio.html?intent=download, och enda
// platsen som producerade den lanken var startmodalen pa landningssidan. En inloggad anvandare
// som last lofte om Desktop hade ingenstans att ga.
//
// VARFOR INTE download-client.js: den binder querySelectorAll('.desktop-download') EN gang i
// sin IIFE och laddas bara pa index.html. Studions vyer ritas om vid varje vybyte, sa en
// engangsbindning kan aldrig na dem. Har ar lyssnaren DELEGERAD pa document — da fungerar aven
// noder som skapas senare, vilket ar forutsattningen for att de tomma tillstanden ska kunna
// bara samma handling.
//
// VARFOR <a href> OCH INTE <button>: rutten svarar 302 till filen. En riktig lank gar att
// hogerklicka och spara, visar malet i statusraden, och fungerar om JavaScript fallerar. Den
// delegerade lyssnaren stoppar klicket bara nar anvandaren anda hade fatt 401/402/403.
//
// BUTIKSVAGEN (2026-09-03): den publicerade .exe-filen ar osignerad, och Windows SmartScreen
// varnar for den pa varje dator. Store-paketet signeras av Microsoft. Nar servern bar en
// storeUrl i metadatan (miljovariabeln DESKTOP_STORE_URL) pekar DARFOR varje [data-ladda-desktop]
// pa Microsofts produktsida i stallet for pa 302-rutten. Butikssidan ar publik, sa de tre
// grindarna (401/402/403) galler inte den — de galler .exe-rutten, som star kvar orord bredvid.
// Utan storeUrl ar allt exakt som forut.
//
// DESKTOP FINNS (Davids beslut 2026-12-03): VYRA Desktop beskrivs aldrig som "kommer snart".
// Tidigare sa Installningar "Windows-installationen publiceras snart" och Hem bytte ut knappen mot
// "publiceras snart" sa fort metadatan inte gick att hamta — utan natverk, i provriggen — medan
// sidhuvudets knapp och startsidan sa att appen gick att ladda ner. Nu erbjuds "Ladda ner" anda.
// Handlingen bar da data-desktop-forsok: ett klick hamtar metadatan pa nytt, och forst om den
// fortfarande inte svarar far anvandaren ett arligt besked (FEL_SVARAR) i stallet for en dod knapp.
(function () {
  'use strict';
  const root = window;
  const RUTT = '/api/downloads/windows';
  const FEL_SVARAR = 'Nedladdningen svarar inte just nu — försök igen om en stund';
  // Raden i Installningar nar versionen inte gick att lasa: samma fakta som annars, utan version.
  const INFO_UTAN_VERSION = 'Windows 10/11 · behövs för OBS-scenstyrning';

  let metadata = null;      // { version, sizeBytes, ... } eller { fel: '...' }
  let hamtning = null;      // pagaende lofte, sa tre vybyten inte ger tre anrop
  // null = inget svar an. Grinden sager numera bade ja och nej, sa tystnad betyder verkligen
  // tystnad — och da far lanken sta oppen och servern avgora. Att neka pa okant lage hade gett
  // fel besked at alla under de forsta sekunderna.
  let behorig = null;

  addEventListener('vyra-entitlement-ok', e => {
    behorig = { ok: true, billing: e.detail && e.detail.billing };
  });
  addEventListener('vyra-entitlement-blocked', e => {
    behorig = { ok: false, billing: e.detail && e.detail.billing };
  });
  addEventListener('vyra-session-ended', () => { behorig = null });

  function megabyte(byte) {
    return Number.isFinite(byte) && byte > 0 ? Math.round(byte / 1048576) + ' MB' : null;
  }

  // Behorigheten speglar serverns tre grindar i server/index.js: session (401), verifierad
  // e-post (403), premium (402). Klienten vet redan alla tre, sa den kan saga skalet i stallet
  // for att skicka anvandaren till en sida med ra JSON.
  function kanLaddaNer() {
    const detalj = root.VyraAuth && root.VyraAuth.lastDetail && root.VyraAuth.lastDetail();
    const anvandare = detalj && detalj.user;
    if (!anvandare) {
      return { ok: false, skal: 'Logga in för att ladda ner VYRA Desktop.' };
    }
    if (anvandare.emailVerified === false || anvandare.email_verified_at === null) {
      return { ok: false, skal: 'Verifiera din e-post innan du laddar ner VYRA Desktop.' };
    }
    if (behorig && behorig.ok === false) {
      return { ok: false, skal: 'VYRA Premium krävs för att ladda ner VYRA Desktop.' };
    }
    return { ok: true };
  }

  function hamtaMetadata() {
    if (metadata) return Promise.resolve(metadata);
    if (hamtning) return hamtning;
    hamtning = fetch(RUTT + '?meta=1', { headers: { accept: 'application/json' } })
      .then(async svar => {
        const data = await svar.json().catch(() => ({}));
        if (!svar.ok || !data.ok) throw Error(data.error || FEL_SVARAR);
        return data;
      })
      // 'fel' ar till for felsokning. Det som visas for anvandaren ar FEL_SVARAR — serverns
      // formulering ("inte publicerad") motsager att appen finns.
      .catch(err => ({ fel: (err && err.message) || FEL_SVARAR }))
      .then(data => { metadata = data; hamtning = null; return data });
    return hamtning;
  }

  function besked(text) {
    if (typeof root.toast === 'function') { root.toast(text); return }
    const t = document.querySelector('.toast');
    if (!t) return;
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(root._vyraToastTimer);
    root._vyraToastTimer = setTimeout(() => t.classList.remove('show'), 5000);
  }

  // Dit en handling utan egen href (Hem-radens <button>) ska. En <a> navigerar sjalv.
  function ga(el) {
    const mal = butiken(metadata) || (el && el.getAttribute('href')) || RUTT;
    root.location.assign(mal);
  }

  // Metadatan saknas eller ar inte framme an: forsok igen nu, nar anvandaren faktiskt vill ha
  // filen. Svarar den — ga dit (via grindarna for .exe-rutten). Svarar den inte — sag det.
  let forsoker = false;
  function forsokIgen(el) {
    if (forsoker) return;
    forsoker = true;
    if (metadata && metadata.fel) metadata = null;
    hamtaMetadata().then(data => {
      forsoker = false;
      // Svarar inte servern ar DET hindret — att logga in eller verifiera hjalper inte da.
      if (data.fel) { besked(FEL_SVARAR); return }
      uppdateraHandlingar();
      pekaOm();
      if (!butiken(data)) {
        const svar = kanLaddaNer();
        if (!svar.ok) { besked(svar.skal); return }
      }
      ga(el);
    });
  }

  // Delegerad, i bubbelfas: en lyssnare i capture-fas hade kort fore sidans egna hanterare och
  // gjort ordningen svar att resonera om. Bubbelfasen racker — inget stoppar klicket pa vagen.
  document.addEventListener('click', e => {
    const el = e.target && e.target.closest && e.target.closest('[data-ladda-desktop]');
    if (!el) return;
    if (el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-desktop-forsok') ||
        !metadata || metadata.fel) {
      e.preventDefault();
      forsokIgen(el);
      return;
    }
    const lank = el.tagName === 'A' && el.hasAttribute('href');
    if (el.hasAttribute('data-butik')) { if (!lank) ga(el); return }   // publik butikssida — ingen grind
    const svar = kanLaddaNer();
    if (svar.ok) { if (!lank) ga(el); return }   // lat lanken gora sitt jobb
    e.preventDefault();
    besked(svar.skal);
  });

  // ---- butiken: alla handlingar pekas om nar servern sager att den finns ---------------------
  // Guidens OBS-kort och de tomma tillstanden skapar egna [data-ladda-desktop] med 302-rutten som
  // href. De ska inte behova kanna till butiken — MutationObservern nedan kor rita() vid varje
  // omritning, och rita() pekar om det som fatt fel mal. Idempotent: en redan ompekad nod hoppas.
  function butiken(data) {
    return data && !data.fel && typeof data.storeUrl === 'string' &&
      /^https:\/\/apps\.microsoft\.com\//.test(data.storeUrl) ? data.storeUrl : null;
  }
  function pekaOm() {
    const mal = butiken(metadata);
    if (!mal) return;
    document.querySelectorAll('[data-ladda-desktop]:not([data-butik])').forEach(el => {
      el.setAttribute('href', mal);
      el.setAttribute('data-butik', '');
      el.removeAttribute('aria-disabled');
    });
  }

  // ---- alla handlingar efter metadatan -------------------------------------------------------
  // Svar: handlingen blir aktiv. Inget svar: handlingen blir OCKSA aktiv men bar
  // data-desktop-forsok, sa att klicket provar igen och sager FEL_SVARAR om det fortfarande inte
  // gar (se klicklyssnaren). aria-disabled finns bara medan forsta svaret vantas.
  function uppdateraHandlingar() {
    if (!metadata) return;
    document.querySelectorAll('[data-ladda-desktop]').forEach(el => {
      if (metadata.fel) el.setAttribute('data-desktop-forsok', '');
      else el.removeAttribute('data-desktop-forsok');
      el.removeAttribute('aria-disabled');
    });
  }

  // ---- raden i Installningar ---------------------------------------------------------------
  // Samma monster som auth-security.js addPrivacySettings(): MutationObserver pa
  // documentElement plus en idempotensvakt. Vyn ritas om av studio.js go(), och ett statiskt
  // skript kan inte lagga sig ytterst i den kedjan (tech-debt-kandidat §9).
  function ritaInstallningsrad() {
    const sida = document.querySelector('.settings-page');
    if (!sida || sida.querySelector('[data-desktop-nedladdning]')) return;

    const box = document.createElement('section');
    box.className = 'desktop-nedladdning';
    box.setAttribute('data-desktop-nedladdning', '');
    box.innerHTML =
      '<header><div><b>VYRA Desktop</b>' +
      '<small data-desktop-info>Hämtar versionsinformation…</small></div></header>' +
      '<a class="desktop-nedladdning-knapp" data-ladda-desktop href="' + RUTT + '"' +
      ' aria-disabled="true">Ladda ner för Windows</a>';
    sida.append(box);

    hamtaMetadata().then(data => {
      // Vyn kan ha bytts under hamtningen. Sok pa nytt i stallet for att skriva till en nod
      // som inte langre sitter i dokumentet.
      const info = document.querySelector('[data-desktop-nedladdning] [data-desktop-info]');
      const knapp = document.querySelector('[data-desktop-nedladdning] [data-ladda-desktop]');
      if (!info || !knapp) return;
      if (data.fel) {
        // Ingen version att visa — men appen finns, sa raden sager vad den ar och knappen star
        // kvar som "Ladda ner för Windows". Ett klick provar igen (uppdateraHandlingar).
        info.textContent = INFO_UTAN_VERSION;
        uppdateraHandlingar();
        return;
      }
      const storlek = megabyte(data.sizeBytes);
      if (butiken(data)) {
        info.textContent = 'Version ' + data.version + ' · ' + (data.platform || 'Windows 10/11') +
          ' · Microsoft Store · signerad av Microsoft · behövs för OBS-scenstyrning';
        knapp.textContent = 'Hämta i Microsoft Store';
        pekaOm();
        return;
      }
      info.textContent = 'Version ' + data.version + ' · ' + (data.platform || 'Windows 10/11') +
        (storlek ? ' · ' + storlek : '') + ' · behövs för OBS-scenstyrning';
      knapp.removeAttribute('aria-disabled');
    });
  }

  // ---- knappen i sidhuvudet -----------------------------------------------------------------
  // Raden i Installningar ar den utforliga hemvisten, men den som PRECIS loggat in ska inte
  // behova leta i menyn for att hitta skrivbordsappen. Darfor ocksa en plats hogst upp.
  //
  // Det ar samtidigt skalet att de tomma tillstanden INTE far var sin nedladdningsknapp: da
  // hade "Ladda ner VYRA Desktop" statt pa fem stallen, tva av dem bredvid varandra i
  // Statistik-vyn. En plats hogt upp slar fem utspridda.
  function ritaSidhuvud() {
    // OBS-utgången har ingen rubrikrad att visa knappen i. Utan vakten hämtade overlayen ändå
    // skrivbordsappens metadata och fick en onödig 401 i konsolen (slutgranskning 2026-10-20 C-037).
    if (new URLSearchParams(location.search).has('overlay') || document.documentElement.classList.contains('overlay-output')) return;
    const rad = document.querySelector('header .head-actions');
    if (!rad || rad.querySelector('[data-ladda-desktop]')) return;

    const el = document.createElement('a');
    el.className = 'head-desktop';
    el.setAttribute('data-ladda-desktop', '');
    el.setAttribute('href', RUTT);
    el.setAttribute('aria-disabled', 'true');
    // Linjeikon i stället för emojin ⬇, så att sidhuvudets ikoner talar samma språk som
    // sidomenyns (granskning 2026-11-12, fynd 22). Texten ligger i en egen nod så att
    // språkbytet fortfarande hittar den.
    el.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>';
    el.append(document.createTextNode('VYRA Desktop'));
    // Fore Fargschema: nedrakningen fran #174 lagger sig forst i raden, sa ordningen blir
    // provperiod, nedladdning, fargschema, anslut.
    const fore = rad.querySelector('#openBrandKit');
    if (fore) rad.insertBefore(el, fore); else rad.prepend(el);

    hamtaMetadata().then(data => {
      const knapp = document.querySelector('header .head-actions [data-ladda-desktop]');
      if (!knapp) return;
      if (data.fel) { knapp.title = 'VYRA Desktop · Windows 10/11'; uppdateraHandlingar(); return }
      const storlek = megabyte(data.sizeBytes);
      // Versionen far inte plats i sidhuvudet men ska ga att se — den bor i verktygstipset.
      if (butiken(data)) {
        knapp.title = 'VYRA Desktop ' + data.version + ' · Microsoft Store · signerad av Microsoft';
        pekaOm();
        return;
      }
      knapp.title = 'VYRA Desktop ' + data.version + (storlek ? ' · ' + storlek : '') +
        ' · behövs för OBS-scenstyrning';
      knapp.removeAttribute('aria-disabled');
    });
  }

  // Bara noder som annu inte fatt sitt lage — sa observern inte skriver attribut i en evig loop.
  function rita() {
    ritaInstallningsrad(); ritaSidhuvud(); pekaOm();
    if (metadata && document.querySelector(metadata.fel
      ? '[data-ladda-desktop]:not([data-desktop-forsok])'
      : '[data-ladda-desktop][data-desktop-forsok], [data-ladda-desktop][aria-disabled="true"]')) uppdateraHandlingar();
  }

  new MutationObserver(rita).observe(document.documentElement,
    { childList: true, subtree: true });
  rita();

  root.VyraDesktop = { kanLaddaNer, hamtaMetadata, butiken, RUTT };
})();
