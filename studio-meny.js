// studio-meny.js — sidomenyns ordning, Hitta (Ctrl/Cmd K) och Nytt i VYRA (2026-12-02).
//
// Godkänt av David i en mockup. Tre saker, alla i studions ram och ingen i overlay-utgången:
//
//   1. ORDNINGEN. Menyn byggs dels i studio.html, dels av syskonfiler som klickar sig in med egna
//      hanterare. Den här filen ritar INGA nya menyval: den FLYTTAR de befintliga knapparna (DOM-
//      noderna, så att onclick och alla delegerade lyssnare följer med) in i nya grupper:
//        överst  Hitta · Översikt · Nytt
//        Sändning        LIVE-kontroll · Overlay · Layout · Gaming overlay
//        Automatik       Action & Event · Stream Deck · Chatbot · Vip-widget (· Automationer, dold)
//        Ljud och media  Sound Alerts · TTS Chat · Spotify · YouTube
//        Insikter        Statistik · Händelser
//        Verktyg         Prestandakontroll · Agencies TEST
//        nederst         Guide läggs i .aside-bottom, ovanför Inställningar
//      Etiketterna byts inte: prov och andra filer hittar knapparna på texten ("Sound Alerts").
//      Svenska namn och gamla namn hittas i stället i sökningen.
//      En knapp som saknas hoppas över. En knapp som kommer sent fångas av en MutationObserver på
//      <aside>; ordna() är idempotent och rör bara DOM:en när ordningen faktiskt skiljer sig, så
//      observatören somnar efter sitt eget svep. Okända knappar som någon annan fil lägger i navet
//      blir kvar, efter de nya grupperna.
//
//   2. HITTA. En dialog som söker bland sidor, åtgärder och katalogwidgetar. Rangordningen är en ren
//      funktion (sok) som exporteras för node-proven i tests/studio-meny.test.js.
//      Gör nu använder bara funktioner som redan finns: overlayShareUrl() i media.js (samma länk och
//      samma tokenkrav som Kopiera länk i Layout) och VyraLive.ingest() med `__simulerad` (samma väg
//      som Event Simulator i action-simulator.js, som live-client.js aldrig lär in).
//      DAVIDS REGEL: provgåvor finns bara när man inte sänder. Sändningsläget läses som
//      overlay-testspel.js läser det (aktiv livesession, eller VyraLive.tillstand()).
//
//   3. NYTT. En siffra för nyheter användaren inte sett, och en panel med dem. Vad som är sett står
//      i localStorage per post, så siffran kommer tillbaka först när listan får en ny post.
//
// I OVERLAY-LÄGET (?overlay=1) gör filen ingenting: media.js laddar den inte där, och filen
// avslutar ändå direkt om den skulle laddas. OBS ska aldrig få sidomeny, dialog eller kvitto.
(function () {
  'use strict';

  // ---- DATA ------------------------------------------------------------------------------------
  // mal: vilket menyval posten öppnar. view = [data-view], extra = [data-extra], href = <a href>.
  // ord: synonymer, svenska namn och gamla namn. galleriOrd: träffar som ska säga var galleriet är.
  const SIDOR = [
    { id: 'home', namn: 'Översikt', besk: 'Startsidan med toppgivare och din historik', ord: ['hem', 'start', 'startsida'], mal: { view: 'home' } },
    { id: 'liveControl', namn: 'LIVE-kontroll', besk: 'Det som händer i sändningen just nu', ord: ['händelser', 'händelselogg', 'historik', 'logg', 'sändning', 'status', 'anslutning'], mal: { extra: 'liveControl' } },
    { id: 'overlay', namn: 'Overlay', besk: 'Scenen, widgetarna och galleriet', ord: ['scen', 'scener', 'obs', 'layout', 'galleri', 'katalog', 'widgetar', 'widget'],
      galleriOrd: ['galleri', 'katalog', 'widgetar', 'widget'], galleriBesk: 'Galleriet ligger i Overlay', mal: { view: 'overlay' } },
    { id: 'layout', namn: 'Layout', besk: 'Flytta och ändra widgetarna på duken', ord: ['redigera', 'placera', 'scen', 'duk', 'flytta', 'editor'], mal: { href: 'layout.html' } },
    { id: 'gaming', namn: 'Gaming overlay', besk: 'Kameraram, spelram och widgetar i ett tema', ord: ['spel', 'tema', 'teman', 'battle royale', 'militär', 'storstad', 'pixelvärld'], mal: { extra: 'gaming' } },
    { id: 'actions', namn: 'Action & Event', besk: 'Vad som händer när en gåva kommer in', ord: ['regel', 'regler', 'automation', 'automatik', 'trigger', 'scen'], mal: { extra: 'actions' } },
    { id: 'streamdeck', namn: 'Stream Deck', besk: 'Dina actions på fysiska knappar', ord: ['knappar', 'elgato'], mal: { extra: 'streamdeck' } },
    { id: 'chatbot', namn: 'Chatbot', besk: 'Kommandon i chatten, svar i overlayn', ord: ['bot', 'kommandon', 'kommando', 'chatt'], mal: { extra: 'chatbot' } },
    { id: 'packages', namn: 'Vip-widget', besk: 'Färdiga paket med videoeffekter', ord: ['vip-paket', 'paket', 'vip', 'effekter'], mal: { view: 'packages' } },
    { id: 'soundAlerts', namn: 'Sound Alerts', besk: 'Ljud som spelas när något händer', ord: ['ljudeffekter', 'ljud', 'larm'], mal: { extra: 'soundAlerts' } },
    { id: 'ttsChat', namn: 'TTS Chat', besk: 'Läser upp chatten med en röst', ord: ['uppläsning', 'tts', 'röst', 'röster', 'läs upp'], mal: { extra: 'ttsChat' } },
    { id: 'spotify', namn: 'Spotify', besk: 'Musik och låtönskningar från Spotify', ord: ['musik', 'låt', 'låtar', 'låtönskningar'], mal: { extra: 'spotify' } },
    { id: 'youtube', namn: 'YouTube', besk: 'Låtönskningar från YouTube', ord: ['musik', 'låt', 'låtar', 'video'], mal: { extra: 'youtube' } },
    { id: 'analytics', namn: 'Statistik', besk: 'Sändningar, givare och diamanter', ord: ['insikter', 'siffror', 'diamanter'], mal: { view: 'analytics' } },
    { id: 'guide', namn: 'Guide', besk: 'Kom igång steg för steg', ord: ['hjälp', 'instruktioner', 'manual'], mal: { extra: 'guide' } },
    { id: 'settings', namn: 'Inställningar', besk: 'Konto, TikTok och abonnemang', ord: ['konto', 'abonnemang', 'profil'], mal: { view: 'settings' } },
    { id: 'performanceWizard', namn: 'Prestandakontroll', besk: 'Hur tung din overlay är för datorn', ord: ['prestanda', 'fps', 'dator'], mal: { extra: 'performanceWizard' } },
    { id: 'agencies', namn: 'Agencies TEST', besk: 'Agenturer, med testdata', ord: ['agentur', 'agenturer'], mal: { extra: 'agencies' } },
  ].map(p => Object.assign({ grupp: 'Sidor' }, p));

  // Katalogwidgetar. familj = galleriets familjenamn (katalog-scen.js familjenamn()); bilderna är
  // repots egna, samma som galleriet och startsidan visar.
  const WIDGETAR = [
    { id: 'w-likefountain', namn: 'Like Fountain', besk: 'Hjärtan för varje like · fem utseenden', ord: ['fontän', 'hjärtan', 'likes'], familj: 'Hjärtfontän', bild: 'assets/galleri/likefontan-neon.webp' },
    { id: 'w-giftcampaign', namn: 'Gift Campaign', besk: 'Gåvokarusell, Guldrad och Neonraden', ord: ['gåvor', 'kampanj', 'gåvokarusell', 'guldrad', 'neonraden'], familj: 'Gåvokampanj', bild: 'assets/giftcampaign/hemsida/fokus.webp' },
    { id: 'w-toplike', namn: 'Top Like', besk: 'Flest likes överst, i rankingens designer', ord: ['topplista', 'ranking', 'top coins', 'top points'], familj: 'Topplista', bild: 'assets/images/toplike-ljusring/ram-1.png', passa: true },
    { id: 'w-battlemvp', namn: 'Battle MVP', besk: 'Den som gav mest i battlen', ord: ['mvp', 'battle'], familj: 'Matchens MVP', bild: 'assets/mvp-frames/gold-crown.png', passa: true },
    { id: 'w-fanlevel50', namn: 'Fan Level 50', besk: 'Firar nivå 50 i fanklubben', ord: ['fanklubb', 'nivå', 'milstolpe'], familj: 'Fannivå 50', bild: 'assets/galleri/fanlevel50-lejon.webp' },
    { id: 'w-kulrace', namn: 'Kulrace', besk: 'Chattspel: varje tittare får en kula och tävlar nedför banan', ord: ['spel', 'chattspel', 'lopp', 'kula', 'kulor', 'race'], familj: 'Kulrace', bild: 'assets/galleri/kulrace.webp' },
    { id: 'w-dragkamp', namn: 'Dragkamp', besk: 'Chattspel i två lag: varje rad i chatten drar repet', ord: ['spel', 'chattspel', 'lag', 'rep', 'tävling'], familj: 'Dragkamp', bild: 'assets/galleri/dragkamp.webp' },
    { id: 'w-fyrverkeri', namn: 'Gift Fireworks', besk: 'Gåvoraketer och fyrverkerier för gåvor', ord: ['fyrverkeri', 'gåvoraketer', 'raketer', 'raket', 'gåvofyrverkeri'], familj: 'Fyrverkeri & bubblor' },
    { id: 'w-chattavatar', namn: 'Chattavatar', besk: 'En avatar som gör det chatten skriver', ord: ['avatar', 'chatt'], familj: 'Chattavatar', bild: 'assets/chattavatar/vyra-avatar-idle.png', passa: true },
  ].map(p => Object.assign({ grupp: 'Widgetar', mal: { view: 'overlay' } }, p));

  const GOR = [
    ...(typeof window !== 'undefined' && window.VyraIWebblasaren ? [] : [{ id: 'g-kopiera', namn: 'Kopiera OBS-länken', besk: 'Hela overlayn, som webbläsarkälla i OBS', ord: ['länk', 'obs-länk', 'overlaylänk', 'webbläsarkälla', 'kopiera'], gor: 'kopiera' }]), // bara i appen, studio-i-appen.js
    // baraUtanLive: Davids regel — under en LIVE skulle tittarna se provet.
    { id: 'g-provgava', namn: 'Skicka en provgåva', besk: 'En Rose genom hela kedjan, som Event Simulator', ord: ['prov', 'test', 'testa', 'testgåva', 'simulera', 'simulator', 'rose'], gor: 'provgava', baraUtanLive: true },
  ].map(p => Object.assign({ grupp: 'Gör nu' }, p));

  const ALLA = [...SIDOR, ...GOR, ...WIDGETAR];
  const SNABBVAL = ['liveControl', 'overlay', 'actions', 'analytics'];
  const GRUPPORDNING = ['Sidor', 'Gör nu', 'Widgetar'];
  const LIVE_NOTIS = 'Provgåvor går bara när du inte sänder. Under en LIVE skulle tittarna se dem.';

  // Nytt i VYRA. Datumen är commitdatumen i git log (verifierade 2026-12-02 och 2026-12-09):
  //   604a82d6 2026-11-30 Like Fountain: fem hjärtmodeller          a93c99fa 2026-11-29 Gift Campaign
  //   550fa172 2026-12-02 TTS Chat: röster för det valda språket    74bd70a3 2026-12-02 Gaming-temana
  //   38a57bde 2026-12-08 Kulrace                                   d9176301 2026-12-08 Dragkamp
  //   e5b0d5c9 2026-12-08 Gåvoraketer                               de313231 2026-12-04 Chattavatar 4 (#886)
  //   4f8aa8c3 2026-12-04 Mål Pro: tak 500 000 och höj automatiskt
  // `demo` är nyhetens levande exempel på Hem (vyra-demo.js VISNINGAR), och Hem visar de tre senaste som har ett.
  // `visas` är hur länge Hem står kvar på nyheten (studio-natt.js), när den behöver mer än 9 s: ett helt lopp.
  // En ny post får ett nytt id. Siffran räknar poster vars id inte finns i den sparade listan.
  const NYTT = [
    { id: '2026-12-08-gavoraketer', datum: '2026-12-08', namn: 'Gåvoraketer', text: 'Gåvan skjuts upp som en raket och slår ut i givarens profilbild och namn.', post: 'w-fyrverkeri', demo: 'gavoraketer', visas: 14000 },
    { id: '2026-12-08-kulrace', datum: '2026-12-08', namn: 'Kulrace', text: 'Tittarna skriver !med och tävlar med varsin kula nedför banan. Likes och gåvor ger fart.', post: 'w-kulrace', demo: 'kulrace', visas: 32000, bild: 'assets/galleri/kulrace.webp' },
    { id: '2026-12-08-dragkamp', datum: '2026-12-08', namn: 'Dragkamp', text: 'Två lag i chatten: tittarna väljer 1 eller 2, och varje rad drar repet åt sitt lag.', post: 'w-dragkamp', demo: 'dragkamp', visas: 42000, bild: 'assets/galleri/dragkamp.webp' },
    { id: '2026-12-04-chattavatar4', datum: '2026-12-04', namn: 'Chattavatar', text: 'Chattavatar 4 i svart klänning: avataren från startsidan som egen widget i din LIVE.', post: 'w-chattavatar', bild: 'assets/chattavatar/nr4/vyra-avatar-idle.png' },
    { id: '2026-12-04-mal', datum: '2026-12-04', namn: 'Mål Pro', text: 'Målet går upp till 500 000 och kan höjas av sig självt varje gång det nås.', post: 'overlay' },
    { id: '2026-12-02-tts-sprak', datum: '2026-12-02', namn: 'TTS Chat', text: 'Röstlistan visar bara röster för språket du valt.', mal: { extra: 'ttsChat' }, post: 'ttsChat' },
    { id: '2026-12-02-gaming-namn', datum: '2026-12-02', namn: 'Gaming overlay', text: 'Ett tema klär hela skärmen: kameraram överst, spelet under och dina widgetar i samma stil.', mal: { extra: 'gaming' }, post: 'gaming', demo: 'gaming', bild: 'assets/spellayout/fortnite/forhandsvisning.webp' },
    { id: '2026-11-30-likefountain', datum: '2026-11-30', namn: 'Like Fountain', text: 'Fem utseenden, och varje tittare får en egen bana och färg.', post: 'w-likefountain', demo: 'likefountain', bild: 'assets/galleri/likefontan-neon.webp' },
    { id: '2026-11-29-giftcampaign', datum: '2026-11-29', namn: 'Gift Campaign', text: 'Nya utseenden: Gåvokarusell, Guldrad och Neonraden.', post: 'w-giftcampaign', demo: 'giftcampaign', bild: 'assets/giftcampaign/hemsida/fokus.webp' },
  ];
  const MANADER = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const datumText = iso => { const [, m, d] = String(iso).split('-').map(Number); return d + ' ' + (MANADER[m - 1] || ''); };

  // ---- SÖKNINGEN (ren, provas i node) -----------------------------------------------------------
  // Gemener utan diakritiska tecken: "hjalp" hittar Guide via "hjälp", "lat" hittar "låt".
  // NFD + bortplockade kombinationstecken ger en bokstav per bokstav för å/ä/ö/é, så index i den
  // normaliserade texten pekar rätt i originalet (lys() bygger på det).
  const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ordI = t => norm(t).split(/[\s&·\-/]+/).filter(Boolean);

  // 0 namnet börjar på frågan · 1 ett ord i namnet börjar på frågan · 2 synonym eller gammalt namn
  // (minst 2 tecken) · 3 beskrivningen innehåller frågan (minst 3 tecken) · -1 ingen träff.
  function poang(post, q) {
    q = norm(q).trim();
    if (!q) return -1;
    const n = norm(post.namn);
    if (n.startsWith(q)) return 0;
    if (ordI(post.namn).some(w => w.startsWith(q))) return 1;
    if (q.length >= 2) {
      if ((post.ord || []).some(o => norm(o).startsWith(q) || ordI(o).some(w => w.startsWith(q)))) return 2;
      if (n.includes(q)) return 2;
    }
    if (q.length >= 3 && norm(post.besk).includes(q)) return 3;
    return -1;
  }

  // Träffens egen beskrivning: söker man "galleri" ska Overlay säga var galleriet ligger.
  function beskFor(post, q) {
    q = norm(q).trim();
    if (q.length >= 2 && post.galleriOrd && poang(post, q) === 2 && post.galleriOrd.some(o => norm(o).startsWith(q))) return post.galleriBesk;
    return post.besk;
  }

  // sok(fraga, { live, senast }) -> { grupper: [{ rubrik, poster }], notis }
  //   live    sänder man just nu (provgåvor tas bort och notisen visas vid "prov"/"test")
  //   senast  id:n i ordningen de senast öppnades, max tre används
  function sok(fraga, { live = false, senast = [], nyaPoster = [] } = {}) {
    const q = norm(fraga).trim();
    const poster = ALLA.filter(p => !(live && p.baraUtanLive));
    const per = id => poster.find(p => p.id === id);
    const grupper = [];
    let notis = null;
    if (!q) {
      const sen = (Array.isArray(senast) ? senast : []).map(per).filter(p => p && p.grupp !== 'Gör nu').slice(0, 3);
      if (sen.length) grupper.push({ rubrik: 'Senast öppnade', poster: sen });
      const snabb = SNABBVAL.filter(id => !sen.some(p => p.id === id)).map(per).filter(Boolean);
      if (snabb.length) grupper.push({ rubrik: 'Snabbval', poster: snabb });
      const gor = poster.filter(p => p.grupp === 'Gör nu');
      if (gor.length) grupper.push({ rubrik: 'Gör nu', poster: gor });
      const nya = (nyaPoster.length ? nyaPoster : NYTT.map(n => n.post)).map(per).filter(Boolean);
      if (nya.length) grupper.push({ rubrik: 'Nytt', poster: nya, ny: true });
      return { grupper, notis };
    }
    const max = q.length === 1 ? 3 : 4;
    GRUPPORDNING.forEach(g => {
      const traffar = poster.filter(p => p.grupp === g)
        .map((p, i) => ({ p, s: poang(p, q), i }))
        .filter(x => x.s >= 0)
        .sort((a, b) => a.s - b.s || a.i - b.i)
        .slice(0, max)
        .map(x => x.p);
      if (traffar.length) grupper.push({ rubrik: g, poster: traffar });
    });
    if (live && q.length >= 2 && ALLA.some(p => p.baraUtanLive && poang(p, q) >= 0)) notis = LIVE_NOTIS;
    return { grupper, notis };
  }

  // Osedda nyheter: poster vars id inte finns i den sparade listan.
  const osedda = sett => NYTT.filter(n => !(Array.isArray(sett) ? sett : []).includes(n.id));

  const LOGIK = { sok, poang, beskFor, norm, osedda, ALLA, NYTT, SNABBVAL, LIVE_NOTIS, datumText };
  if (typeof module === 'object' && module.exports) module.exports = LOGIK;

  // ---- WEBBLÄSAREN ------------------------------------------------------------------------------
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (new URLSearchParams(location.search).has('overlay')) return;
  if (window.VyraMeny) return;

  const SENAST_NYCKEL = 'vyra-meny-senast';
  const NYTT_NYCKEL = 'vyra-meny-nytt-sett';
  const las = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return Array.isArray(v) ? v : f; } catch (_) { return f; } };
  const skriv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MAC = /Mac|iPhone|iPad/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');
  const IKON_SOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const IKON_NYTT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v3"/><path d="M12 18v3"/><path d="M3 12h3"/><path d="M18 12h3"/><path d="m12 8 1.2 2.8L16 12l-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2Z"/></svg>';

  // ---- Sändningsläget: samma läsning som overlay-testspel.js lage() ------------------------------
  function aktivSession() { try { return window.VyraLiveSession?.runtime?.().aktivSession() || null; } catch (_) { return null; } }
  function tillstand() { try { return window.VyraLive?.tillstand?.() || null; } catch (_) { return null; } }
  // Röd prick: en sändning pågår (livesession, eller TikTok ansluten/pausad mitt i en LIVE).
  function sander() {
    if (aktivSession()) return true;
    const m = tillstand();
    return !!(m && (m.live === 'aktiv' || m.connector === 'ansluten' || m.connector === 'pausad'));
  }
  // Provgåvor spärras även medan anslutningen pågår: hellre en spärr för mycket än ett prov i bild.
  function provSparrad() {
    if (sander()) return true;
    const m = tillstand();
    return !!(m && m.connector === 'ansluter');
  }
  // Spotify: kopplad när kopplingens token finns (spotify-client.js TOKEN_KEY). Ingen nätverksfråga.
  function spotifyKopplad() { try { return !!localStorage.getItem('vyra-spotify-token-v1'); } catch (_) { return true; } }

  // ---- 1. ORDNINGEN --------------------------------------------------------------------------
  const GRUPPER = [
    { id: 'topp', rubrik: null, poster: ['hitta', 'view:home', 'nytt'] },
    { id: 'sandning', rubrik: 'Sändning', poster: ['extra:liveControl', 'view:overlay', 'href:layout.html', 'extra:gaming'] },
    { id: 'automatik', rubrik: 'Automatik', poster: ['extra:actions', 'extra:streamdeck', 'extra:chatbot', 'view:packages', 'view:flows'] },
    { id: 'ljud', rubrik: 'Ljud och media', poster: ['extra:soundAlerts', 'extra:ttsChat', 'extra:spotify', 'extra:youtube'] },
    { id: 'insikter', rubrik: 'Insikter', poster: ['view:analytics'] },
    { id: 'verktyg', rubrik: 'Verktyg', poster: ['extra:performanceWizard', 'extra:agencies'] },
  ];
  const aside = () => document.querySelector('body > aside') || document.querySelector('aside');

  let hittaKnapp = null, nyttKnapp = null;
  function egnaKnappar() {
    if (!hittaKnapp) {
      hittaKnapp = document.createElement('button');
      hittaKnapp.type = 'button';
      hittaKnapp.className = 'meny-hitta';
      hittaKnapp.dataset.menyHitta = '';
      hittaKnapp.setAttribute('aria-haspopup', 'dialog');
      hittaKnapp.setAttribute('aria-keyshortcuts', MAC ? 'Meta+K' : 'Control+K');
      hittaKnapp.innerHTML = IKON_SOK + '<span>Hitta</span><kbd>' + (MAC ? '⌘K' : 'Ctrl K') + '</kbd>';
      hittaKnapp.addEventListener('click', () => oppnaHitta());
    }
    if (!nyttKnapp) {
      nyttKnapp = document.createElement('button');
      nyttKnapp.type = 'button';
      nyttKnapp.className = 'meny-nytt';
      nyttKnapp.dataset.menyNytt = '';
      nyttKnapp.setAttribute('aria-haspopup', 'dialog');
      nyttKnapp.innerHTML = IKON_NYTT + '<span>Nytt</span><b class="meny-antal" data-meny-antal hidden></b>';
      nyttKnapp.addEventListener('click', () => oppnaNytt());
    }
  }

  function nodFor(nyckel, rot) {
    if (nyckel === 'hitta') return hittaKnapp;
    if (nyckel === 'nytt') return nyttKnapp;
    const [typ, varde] = nyckel.split(':');
    const sel = typ === 'view' ? `[data-view="${varde}"]` : typ === 'extra' ? `[data-extra="${varde}"]` : `a[href="${varde}"]`;
    return rot.querySelector(sel);
  }

  const sammaLista = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  function ordna() {
    const a = aside(), nav = a && a.querySelector(':scope > nav');
    if (!nav) return;
    egnaKnappar();
    const mina = GRUPPER.map(g => {
      let sek = nav.querySelector(`:scope > [data-meny-grupp="${g.id}"]`);
      if (!sek) {
        sek = document.createElement('div');
        sek.className = 'nav-section meny-grupp';
        sek.dataset.menyGrupp = g.id;
        if (g.rubrik) { const l = document.createElement('span'); l.className = 'nav-section-label'; l.textContent = g.rubrik; sek.append(l); }
      }
      const rubrik = sek.querySelector(':scope > .nav-section-label');
      const onskat = [rubrik, ...g.poster.map(k => nodFor(k, a))].filter(Boolean);
      if (!sammaLista([...sek.children], onskat)) sek.replaceChildren(...onskat);
      return sek;
    });
    // Guide nederst, ovanför Inställningar. Före städningen nedan: Kärna är tom först när Guide flyttats.
    const botten = a.querySelector(':scope > .aside-bottom');
    const guide = a.querySelector('[data-extra="guide"]');
    const installningar = botten && botten.querySelector(':scope > [data-view="settings"]');
    if (botten && guide && installningar && guide.nextElementSibling !== installningar) botten.insertBefore(guide, installningar);
    // Gamla sektioner som tömts tas bort; har någon annan fil lagt något kvar i dem står de kvar.
    [...nav.querySelectorAll(':scope > .nav-section:not([data-meny-grupp])')].forEach(s => {
      if (![...s.children].some(c => !c.classList.contains('nav-section-label'))) s.remove();
    });
    const ovriga = [...nav.children].filter(c => !mina.includes(c));
    const navOnskat = [...mina, ...ovriga];
    if (!sammaLista([...nav.children], navOnskat)) nav.replaceChildren(...navOnskat);
    prickar();
    rakna();
  }

  let vantar = false;
  function snart() {
    if (vantar) return;
    vantar = true;
    Promise.resolve().then(() => { vantar = false; ordna(); });
  }

  // ---- 4. STATUSPRICKAR ------------------------------------------------------------------------
  function prick(knapp, klass, pa, etikett) {
    if (!knapp) return;
    let p = knapp.querySelector(':scope > .' + klass);
    if (pa && !p) {
      p = document.createElement('i');
      p.className = 'meny-prick ' + klass;
      p.setAttribute('role', 'img');
      p.setAttribute('aria-label', etikett);
      p.title = etikett;
      knapp.append(p);
    } else if (!pa && p) p.remove();
  }
  function prickar() {
    const a = aside();
    if (!a) return;
    prick(a.querySelector('[data-extra="liveControl"]'), 'meny-prick-live', sander(), 'Du sänder');
    prick(a.querySelector('[data-extra="spotify"]'), 'meny-prick-vant', !spotifyKopplad(), 'Spotify är inte kopplat');
  }

  // ---- 3. NYTT ---------------------------------------------------------------------------------
  function rakna() {
    if (!nyttKnapp) return;
    const n = osedda(las(NYTT_NYCKEL, [])).length;
    const b = nyttKnapp.querySelector('[data-meny-antal]');
    const text = n ? String(n) : '';
    if (b.textContent !== text) b.textContent = text;
    if (b.hidden !== !n) b.hidden = !n;
    const etikett = n ? `Nytt i VYRA, ${n} ${n === 1 ? 'nyhet' : 'nyheter'} du inte sett` : 'Nytt i VYRA';
    if (nyttKnapp.getAttribute('aria-label') !== etikett) nyttKnapp.setAttribute('aria-label', etikett);
  }

  // ---- NAVIGERING ------------------------------------------------------------------------------
  function knappFor(mal) {
    const a = aside();
    if (!a || !mal) return null;
    if (mal.view) return a.querySelector(`[data-view="${mal.view}"]`);
    if (mal.extra) return a.querySelector(`[data-extra="${mal.extra}"]`);
    if (mal.href) return a.querySelector(`a[href="${mal.href}"]`);
    return null;
  }
  const postFor = id => ALLA.find(p => p.id === id) || null;

  function minns(id) {
    if (!postFor(id) || postFor(id).grupp === 'Gör nu') return;
    skriv(SENAST_NYCKEL, [id, ...las(SENAST_NYCKEL, []).filter(x => x !== id)].slice(0, 3));
  }

  // Galleriets familj väljs med familjelistans egna knappar (katalog-scen.js), när galleriet är på.
  // Familjelistan byggs av ett tjugotal skript efter vybytet, så vi tittar en stund efter den.
  function valjFamilj(familj) {
    const KS = window.VyraKatalogScen;
    if (!familj || !KS || typeof KS.familjenamn !== 'function') return;
    const slut = Date.now() + 4000;
    const prova = () => {
      document.querySelector('[data-kat-flik="alla"][aria-selected="false"]')?.click();
      const b = [...document.querySelectorAll('[data-kat-familj]')].find(x => KS.familjenamn(x.dataset.katFamilj) === familj);
      if (b) { b.click(); (document.querySelector('.overlay-widget-gallery') || b).scrollIntoView?.({ block: 'start' }); return; }
      if (Date.now() < slut) setTimeout(prova, 120);
    };
    setTimeout(prova, 60);
  }

  // Hjälprutan på Översikt: öppna galleriet med just den designen på scenen. Katalogen byggs efter vybytet.
  function oppnaWidget(nyckel) {
    const knapp = knappFor({ view: 'overlay' });
    if (!knapp) return;
    knapp.click();
    const slut = Date.now() + 4000;
    const prova = () => { if (!window.VyraKatalogScen?.visa?.(nyckel) && Date.now() < slut) setTimeout(prova, 120); };
    setTimeout(prova, 60);
  }

  function oppnaPost(post) {
    if (!post) return;
    const knapp = knappFor(post.mal);
    if (!knapp) { kvitto(`<b>${esc(post.namn)}</b> finns inte i menyn just nu.`); return; }
    minns(post.id);
    knapp.click();
    if (post.familj) valjFamilj(post.familj);
  }

  // Menyklick räknas också som "öppnat".
  document.addEventListener('click', e => {
    const k = e.target && e.target.closest && e.target.closest('aside [data-view], aside [data-extra], aside a[href="layout.html"]');
    if (!k || !e.isTrusted) return;
    const id = k.dataset.view || k.dataset.extra || (k.getAttribute('href') === 'layout.html' ? 'layout' : '');
    minns(id);
  }, true);

  // ---- KVITTO ----------------------------------------------------------------------------------
  let kvittoEl = null, kvittoT = 0;
  function kvitto(html) {
    if (!kvittoEl) {
      kvittoEl = document.createElement('div');
      kvittoEl.className = 'meny-kvitto';
      kvittoEl.setAttribute('role', 'status');
      kvittoEl.setAttribute('aria-live', 'polite');
      document.body.append(kvittoEl);
    }
    kvittoEl.innerHTML = html;
    // Mitt över arbetsytan, inte över hela fönstret: menyn till vänster är inte en del av sidan.
    const m = document.querySelector('body > main');
    const r = m && m.getBoundingClientRect();
    kvittoEl.style.left = r && r.width ? Math.round(r.left + r.width / 2) + 'px' : '50%';
    kvittoEl.classList.add('syns');
    clearTimeout(kvittoT);
    kvittoT = setTimeout(() => kvittoEl.classList.remove('syns'), 3200);
  }

  // ---- GÖR NU ----------------------------------------------------------------------------------
  async function kopieraLank() {
    // overlayShareUrl() är media.js egen: samma adress som Kopiera länk i Layout. Utan access-token
    // finns ingen länk som fungerar i OBS, och då gör vi som den knappen: öppnar tokenhanteraren.
    if (typeof window.overlayShareUrl !== 'function') { kvitto('Overlaylänken går inte att läsa ännu. Prova igen om en stund.'); return; }
    let url = '';
    try { url = window.overlayShareUrl(''); } catch (_) { url = ''; }
    let harToken = false;
    try { harToken = !!new URL(url).searchParams.get('access'); } catch (_) {}
    if (!harToken) {
      document.querySelector('.oa-open')?.click();
      kvitto('<b>Skapa en säker OBS-länk först.</b> Sedan går den att kopiera härifrån.');
      return;
    }
    try { await navigator.clipboard.writeText(url); kvitto('<b>Overlaylänken är kopierad.</b> Klistra in den som webbläsarkälla i OBS.'); }
    catch (_) { kvitto('Kunde inte kopiera. Öppna <b>Layout</b> och kopiera länken där.'); }
  }

  function provgava() {
    // Kollas igen här: en sändning kan ha startat medan dialogen var öppen.
    if (provSparrad()) { kvitto(esc(LIVE_NOTIS)); return; }
    const ingest = window.VyraLive && window.VyraLive.ingest;
    if (typeof ingest !== 'function') { kvitto('Livekedjan är inte igång än. Vänta några sekunder.'); return; }
    // Samma form som Event Simulator i action-simulator.js. `__simulerad` gör att live-client.js
    // inte lär in TestGifter eller gåvan i dina listor.
    ingest({ type: 'gift', username: 'TestGifter', name: 'TestGifter', giftName: 'Rose', gift: 'Rose', coins: 1, diamonds: 1, count: 1, __simulerad: true });
    kvitto('<b>Provgåvan Rose är skickad.</b> Den lärs inte in i dina gåvo- och användarlistor.');
  }

  // ---- 2. HITTA-DIALOGEN -----------------------------------------------------------------------
  let lager = null, falt = null, lista = null, tips = null;
  let traffar = [], vald = 0, aterFokus = null;

  function byggHitta() {
    if (lager) return;
    lager = document.createElement('div');
    lager.className = 'meny-lager';
    lager.dataset.menyHittaLager = '';
    lager.hidden = true;
    lager.innerHTML = `<div class="meny-ruta" role="dialog" aria-modal="true" aria-label="Hitta">
      <div class="meny-falt">${IKON_SOK}<input type="text" data-meny-falt role="combobox" aria-expanded="true" aria-controls="menyHittaLista" aria-autocomplete="list" aria-label="Hitta" placeholder="Hitta en sida, widget eller inställning" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div>
      <div class="meny-lista" id="menyHittaLista" role="listbox" aria-label="Träffar" data-meny-lista></div>
      <div class="meny-fot"><span class="meny-tangent">↑ ↓ för att välja</span><span class="meny-tangent">Enter för att öppna</span><span data-meny-tips>Svenska ord fungerar också, som uppläsning</span></div>
    </div>`;
    document.body.append(lager);
    falt = lager.querySelector('[data-meny-falt]');
    lista = lager.querySelector('[data-meny-lista]');
    tips = lager.querySelector('[data-meny-tips]');
    falt.addEventListener('input', () => { vald = 0; rita(); });
    lager.addEventListener('mousedown', e => { if (e.target === lager) stangHitta(); });
    lista.addEventListener('click', e => { const r = e.target.closest('[data-i]'); if (r) valj(+r.dataset.i); });
    lista.addEventListener('mousemove', e => { const r = e.target.closest('[data-i]'); if (r && +r.dataset.i !== vald) { vald = +r.dataset.i; markera(); } });
  }

  // Markera matchande bokstäver. Index i den normaliserade texten gäller i originalet (se norm).
  function lys(text, q) {
    const i = q ? norm(text).indexOf(q) : -1;
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  function rita() {
    const q = norm(falt.value).trim();
    const nyaOsedda = osedda(las(NYTT_NYCKEL, [])).map(n => n.post);
    const { grupper, notis } = sok(q, { live: provSparrad(), senast: las(SENAST_NYCKEL, []), nyaPoster: nyaOsedda.length ? nyaOsedda : NYTT.map(n => n.post) });
    traffar = grupper.flatMap(g => g.poster);
    vald = Math.min(vald, Math.max(0, traffar.length - 1));
    let html = notis ? `<div class="meny-notis" role="note">${esc(notis)}</div>` : '';
    if (!traffar.length) {
      lista.innerHTML = html || '<div class="meny-tom">Inget heter så. Prova en widget som Top Like eller ett ord som ljud.</div>';
      tips.hidden = true;
      falt.removeAttribute('aria-activedescendant');
      return;
    }
    let i = 0;
    grupper.forEach(g => {
      html += `<div class="meny-rub" role="presentation">${esc(g.rubrik)}</div>`;
      g.poster.forEach(p => {
        const ny = g.ny || (q && NYTT.some(n => n.post === p.id) && nyaOsedda.includes(p.id));
        const tum = p.bild ? `<span class="meny-tum${p.passa ? ' passa' : ''}"><img src="${esc(p.bild)}" alt="" loading="lazy" decoding="async"></span>` : '';
        html += `<div class="meny-rad${p.bild ? '' : ' utan'}" role="option" id="menyRad${i}" data-i="${i}" aria-selected="${i === vald}">${tum}`
          + `<div><b>${lys(p.namn, q)}${ny ? '<span class="meny-ny">NY</span>' : ''}</b><small>${esc(beskFor(p, q))}</small></div>`
          + `<em>${p.grupp === 'Gör nu' ? 'Gör' : 'Öppna'}</em></div>`;
        i++;
      });
    });
    lista.innerHTML = html;
    tips.hidden = !!q;
    markera();
  }

  function markera() {
    lista.querySelectorAll('[data-i]').forEach(r => {
      const pa = +r.dataset.i === vald;
      r.classList.toggle('vald', pa);
      r.setAttribute('aria-selected', String(pa));
      if (pa) { falt.setAttribute('aria-activedescendant', r.id); r.scrollIntoView?.({ block: 'nearest' }); }
    });
  }

  function valj(i) {
    const p = traffar[i];
    if (!p) return;
    stangHitta(false);
    if (p.gor === 'kopiera') kopieraLank();
    else if (p.gor === 'provgava') provgava();
    else oppnaPost(p);
  }

  function oppnaHitta(fraga) {
    byggHitta();
    stangNytt(false);
    if (lager.hidden) aterFokus = document.activeElement;
    lager.hidden = false;
    document.documentElement.classList.add('meny-dialog-oppen');
    falt.value = fraga || '';
    vald = 0;
    rita();
    falt.focus();
  }
  function stangHitta(tillbaka = true) {
    if (!lager || lager.hidden) return;
    lager.hidden = true;
    document.documentElement.classList.remove('meny-dialog-oppen');
    if (tillbaka && aterFokus && aterFokus.focus) aterFokus.focus();
  }

  // ---- 3. NYTT-PANELEN -------------------------------------------------------------------------
  let nyttLager = null;
  function byggNytt() {
    if (nyttLager) return;
    nyttLager = document.createElement('div');
    nyttLager.className = 'meny-lager meny-nytt-lager';
    nyttLager.dataset.menyNyttLager = '';
    nyttLager.hidden = true;
    nyttLager.innerHTML = `<div class="meny-ruta meny-nytt-ruta" role="dialog" aria-modal="true" aria-labelledby="menyNyttRubrik">
      <header><h2 id="menyNyttRubrik">Nytt i VYRA</h2><button type="button" class="meny-stang" data-meny-stang>Stäng</button></header>
      <ol>${NYTT.map(n => `<li data-nytt-id="${esc(n.id)}">${n.bild ? `<span class="meny-tum stor"><img src="${esc(n.bild)}" alt="" loading="lazy" decoding="async"></span>` : '<span class="meny-tum stor tom" aria-hidden="true"></span>'}
        <div><small><time datetime="${esc(n.datum)}">${esc(datumText(n.datum))}</time></small><b>${esc(n.namn)}</b><p>${esc(n.text)}</p></div>
        <button type="button" data-nytt-oppna="${esc(n.id)}" aria-label="Öppna ${esc(n.namn)}">Öppna</button></li>`).join('')}</ol></div>`;
    document.body.append(nyttLager);
    nyttLager.addEventListener('mousedown', e => { if (e.target === nyttLager) stangNytt(); });
    nyttLager.querySelector('[data-meny-stang]').addEventListener('click', () => stangNytt());
    nyttLager.querySelectorAll('[data-nytt-oppna]').forEach(b => b.addEventListener('click', () => {
      const n = NYTT.find(x => x.id === b.dataset.nyttOppna);
      stangNytt(false);
      if (n) oppnaPost(postFor(n.post));
    }));
  }
  function oppnaNytt() {
    byggNytt();
    stangHitta(false);
    // Osedda markeras innan de räknas som sedda, så att man ser vilka som var nya den här gången.
    const nya = osedda(las(NYTT_NYCKEL, [])).map(n => n.id);
    nyttLager.querySelectorAll('[data-nytt-id]').forEach(li => li.classList.toggle('osedd', nya.includes(li.dataset.nyttId)));
    if (nyttLager.hidden) aterFokus = document.activeElement;
    nyttLager.hidden = false;
    document.documentElement.classList.add('meny-dialog-oppen');
    skriv(NYTT_NYCKEL, NYTT.map(n => n.id));
    rakna();
    nyttLager.querySelector('[data-nytt-oppna]')?.focus();
  }
  function stangNytt(tillbaka = true) {
    if (!nyttLager || nyttLager.hidden) return;
    nyttLager.hidden = true;
    document.documentElement.classList.remove('meny-dialog-oppen');
    if (tillbaka && aterFokus && aterFokus.focus) aterFokus.focus();
  }

  // ---- TANGENTBORDET ---------------------------------------------------------------------------
  // Ctrl+K / Cmd+K var oanvänt i studion och i skrivbordsappen (electron-app/main.js sätter ingen
  // applikationsmeny alls: Menu.setApplicationMenu(null)).
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'k') {
      e.preventDefault();
      if (lager && !lager.hidden) stangHitta(); else oppnaHitta();
      return;
    }
    if (nyttLager && !nyttLager.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); stangNytt(); }
      else if (e.key === 'Tab') fanga(e, nyttLager);
      return;
    }
    if (!lager || lager.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); stangHitta(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); vald = Math.min(traffar.length - 1, vald + 1); markera(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); vald = Math.max(0, vald - 1); markera(); }
    else if (e.key === 'Enter') { e.preventDefault(); valj(vald); }
    else if (e.key === 'Tab') { e.preventDefault(); falt.focus(); }
  }, true);
  function fanga(e, rot) {
    const f = [...rot.querySelectorAll('button')];
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }

  // ---- START -----------------------------------------------------------------------------------
  function start() {
    // Observatören först: ordna() flyttar noder, och det första svepet ska också synas för den.
    const a = aside();
    if (a) new MutationObserver(snart).observe(a, { childList: true, subtree: true });
    ordna();
    addEventListener('vyra-live-tillstand', prickar);
    addEventListener('vyra-live-session', prickar);
    addEventListener('vyra:spotify-changed', prickar);
    addEventListener('storage', e => { if (!e.key || e.key === 'vyra-spotify-token-v1') prickar(); if (!e.key || e.key === NYTT_NYCKEL) rakna(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  window.VyraMeny = Object.assign({ ordna, oppnaHitta, stangHitta, oppnaWidget, oppnaNytt, stangNytt, sander, provSparrad }, LOGIK);
})();
