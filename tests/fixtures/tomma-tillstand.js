'use strict';
// EN kalla for alla tomma tillstand i Studion (Etapp 4, PR B). Formeln ar beslutad
// 2026-08-09: [vad som saknas/varfor] + [konkret nasta handling] — Automatik-vyns stil.
//
// Varje tomt tillstand i DOM bar data-tom="nyckel". DOM-provet kraver att den taggade
// nodens normaliserade text ar EXAKT fixturens — sa ingen ny rost kan smyga in — och att
// varje vy visar exakt de nycklar som forvantas. Nodprovet kraver att varje text foljer
// formeln: minst tva delar atskilda av punkt eller tankstreck.
//
// 'monster' i stallet for 'text' nar strangen bar dynamiska tal; 'exempel' ar da det
// formelprovet granskar.
// 'handling' ar Etapp 6E: texten sager "Skapa den forsta" — da ska det ga att gora harifran.
//
// Handlingen ar ett SYSKON till [data-tom]-noden, aldrig ett barn. Rostprovet jamfor nodens
// normaliserade textContent EXAKT mot 'text' nedan, sa en knapp inuti noden hade fallt det.
// automatik-scenlank har burit sin knapp som syskon sedan Etapp 4 — det ar monstret.
//
// 'mal' ar den befintliga mekanismen i samma vy, uppmatt som narvarande och synlig 2026-08-09.
// Tillstand UTAN handling har inget att klicka pa: tts-logg och statistik-topp beskriver en
// konsekvens, statistik-basta-tid en troskel, och statistik-tillvaxt pekar pa
// skrivbordsappen som sedan #175 bor i sidhuvudet — fem utspridda knappar slar en hogt upp.
const TOMMA = {
  // Oversikt
  // FLERA ROSTER PA SAMMA NYCKEL. [data-alltime-note] byter text beroende pa lage, och
  // testmiljon ar alltid utloggad — sa vakten har bara nagonsin sett den forsta. De tre andra
  // fanns i koden fran borjan utan att nagon matning natt dem.
  //
  // 'text' ar den DOM-provet moter. 'varianter' ar de ovriga som formelprovet och kallvakten
  // kraver. 'laddar' ar undantaget: "Hamtar din historik…" ar ett OVERGANGSLAGE, inte ett tomt
  // tillstand, och har darfor varken tva delar eller en handling.
  'oversikt-historik': {
    // Testmiljon har ingen kontakt med servern (alla /api/ svarar 404), sa DOM-provet moter det
    // neutrala laget. "Logga in" ar sedan granskningen 2026-12-03 en variant: den sags bara nar
    // servern bekraftat att inloggning kravs och ingen ar inloggad — inte till en inloggad
    // anvandare vars konto annu inte hunnit kontrolleras.
    text: 'Ingen historik att visa här ännu. Den visas när studion har kontakt med ditt VYRA-konto.',
    varianter: [
      'Ingen historik att visa ännu. Logga in så hämtas dina gåvor, diamanter och likes.',
      'Ingen historik ännu — den börjar byggas vid din nästa sändning.',
      'Ingen TikTok ansluten ännu. Historiken börjar när du sänder första gången.',
      'Kunde inte hämta historiken just nu. Siffrorna ovan är inte hela sanningen.',
    ],
    laddar: 'Hämtar din historik…',
    kalla: 'overview-premium.js',
  },
  // TOPPGIVARRADEN ritas ur servern sedan 2026-10-10 (samma /stats-svar som historiken) och har
  // darfor samma lagen: ingen kontakt med kontot (den DOM-provet moter), utloggad, inget konto,
  // inga gavor, fel —
  // plus laddtexten, som ar ett overgangslage och star i markupen tills forsta svaret.
  'oversikt-toppgivare': {
    text: 'Inga toppgivare att visa här ännu. De fem som gett dig mest hämtas tillsammans med din historik.',
    varianter: [
      'Inga toppgivare att visa ännu. Logga in så hämtas de fem som gett dig mest.',
      'Inga gåvor registrerade ännu — dina toppgivare visas här efter din första sändning.',
      'Ingen TikTok ansluten ännu. Toppgivarna börjar räknas när du sänder första gången.',
      'Kunde inte hämta toppgivarna just nu. Raden hämtas om vid nästa försök.',
    ],
    laddar: 'Hämtar dina toppgivare…',
    kalla: 'overview-premium.js',
  },
  // Hem-sidans två nya rutor (nattutseendet, 2026-12-02): Events som är igång och widgetarna på
  // overlayn. Båda ritas av overview-premium.js och syns i tomt läge.
  'hem-regler': {
    text: 'Inga Events ännu. Ett Event bestämmer vad en gåva, en följare eller en knapp ska starta.',
    kalla: 'overview-premium.js',
  },
  'hem-widgetar': {
    text: 'Här hamnar designerna du väljer i galleriet. Du ser också om var och en syns i sändningen.',
    kalla: 'overview-premium.js',
  },
  // 'oversikt-puls' STOD har till 2026-10-10: LIVE-PULS-kortet ar borttaget pa Davids ord.
  // Overlay (wrapper: rubrik + rad — bada raknas in i texten)
  'overlay-tom': { text: 'Inga widgets ännu. Lägg till en från katalogen nedan så visas den här direkt.' },
  // Automatik (mallen)
  'automatik-scenlank': { text: 'Ingen säker OBS-länk ännu — scenen kan inte öppnas i OBS förrän du skapat en.' },
  //
  // EN KNAPP PER TOMLÄGE (Davids beslut 2026-12-03). Fram till dess bar Actions-tomläget tre
  // knappar för samma sak — "+ Skapa Action", "Skapa din första Action" och "Börja med ett
  // startpaket" — och Events två ("+ Koppla Event", "Koppla ditt första Event"). 'handling' (en
  // egen knapp som syskon) är därför borttagen här; i stället säger 'enKnapp' vilken knapp som är
  // den enda: kortets egen, som sitter i samma kort och redan var den riktiga mekanismen.
  // tomma-handlingar.browser.test.js kräver att den går att nå, att den är den ENDA synliga
  // knappen i kortet och att ingen [data-tom-handling] ritas bredvid. 'lank' är startpaketet: en
  // <a>, inte en knapp, i tomläget, och ett klick ska öppna paketdialogen.
  'automatik-actions': { text: 'Inga Actions ännu. Skapa den första.',
    enKnapp: { mal: '#newAeAction', kort: '.ae-actions-card', etikett: '＋ Skapa Action' },
    lank: { valjare: '.ae-empty-state a[data-oppna-paket]', etikett: 'Börja med ett startpaket',
      oppnar: '#aeModal [data-paket]' } },
  'automatik-events': { text: 'Inga Events ännu. Koppla ett event till en Action.',
    enKnapp: { mal: '#newAeEventCard', kort: '.ae-events-card', etikett: '＋ Koppla Event' } },
  'automatik-timers': { text: 'Inga timers ännu. Skapa en som kör en Action på schema.',
    handling: { etikett: 'Skapa din första timer', mal: '#newAeTimer' } },
  // TTS Chat
  //
  // BADA ROSTERNA SKREVS OM 2026-09-23 nar TTS-vyn byggdes om, och fixturen fick veta forst nar
  // vakten foll. Har foljer fixturen koden och inte tvartom, av ett skal: vyn heter numera "Egna
  // regler for tittare" och knappen "Lagg till tittarregel", sa "specialanvandare" var inte langre
  // ett ord som stod nagonstans i granssnittet. En fixtur som kraver en term anvandaren aldrig ser
  // vaktar inte en rost, den vaktar ett minne. Bada nya texterna foljer formeln.
  //
  // 'flik' ar nytt: vyn fick riktiga flikar i samma ombyggnad, och tittarreglerna bor pa den andra.
  // Utan den klickar provet bara fram vyn och mater en pane som ligger kvar med noll hojd — vilket
  // ar precis vad som hande. Ett tomt tillstand bakom en flik ar fortfarande natt, bara ett klick
  // langre bort, och det ska vaktas dar det bor i stallet for att tas ur listan.
  'tts-special': { text: 'Inga tittarregler ännu. Lägg till en när någon ska ha en egen röst.',
    flik: '[data-tts-tab="viewers"]',
    handling: { etikett: 'Lägg till användare', mal: '#ttsAddSpecial' } },
  'tts-logg': { text: 'Inget uppläst ännu. Nästa godkända kommentar syns här.' },
  // Handelser
  'handelser-tom': { text: 'Inga händelser ännu. Anslut TikTok LIVE så fylls historiken på här i realtid.',
    handling: { etikett: 'Anslut TikTok LIVE', mal: '.connect' } },
  // Statistik
  'statistik-tillvaxt': { text: 'Ingen livedata ännu. Gå live med VYRA Desktop så ritas din tillväxt här dag för dag.' },
  'statistik-topp': { text: 'Inga supportrar att visa ännu. Efter din första livesändning listas dina största gåvogivare här.' },
  'statistik-basta-tid': {
    monster: /^Behöver minst \d+ dagars livedata \(har \d+ just nu\)\. Sänd \d+ dagar i rad så räknar VYRA ut din bästa sändningstid\.$/,
    exempel: 'Behöver minst 3 dagars livedata (har 0 just nu). Sänd 3 dagar i rad så räknar VYRA ut din bästa sändningstid.',
  },
};

// Vilka tillstand varje vy ska visa i TOMT lage (lokal server utan inloggning/livedata).
const PER_VY = {
  home: ['oversikt-toppgivare', 'oversikt-historik', 'hem-regler', 'hem-widgetar'],
  overlay: ['overlay-tom'],
  actions: ['automatik-scenlank', 'automatik-actions', 'automatik-events', 'automatik-timers'],
  ttsChat: ['tts-special', 'tts-logg'],
  events: ['handelser-tom'],
  analytics: ['statistik-tillvaxt', 'statistik-topp', 'statistik-basta-tid'],
};

module.exports = { TOMMA, PER_VY };
