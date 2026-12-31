'use strict';
// KATALOGENS NYCKLAR, EN KÄLLA.
//
// Listan läses ur `docs/katalogkarta.md`, som CI genererar ur de KÖRANDE katalogknapparna. Det är
// med flit inte en handskriven lista: en vakt som räknar upp vaktar bara det någon kom ihåg, och en
// ny widgetfamilj ska ärva täckningen utan att någon behöver minnas det.
//
// TECKENKLASSEN MÅSTE BÄRA A-Z. Uppmätt 2026-08-19: utan versaler klipptes
// `catalog:glovesnipe:koiPearl` till `koi` och `catalog:ranking:templateTopCoins` till `template`,
// och båda rapporterades som katalognycklar fabriken inte kunde bygga. Det var uttrycket som var
// trasigt, inte katalogen.
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const KARTA = path.join(ROOT, 'docs', 'katalogkarta.md');

function nycklar() {
  const text = fs.readFileSync(KARTA, 'utf8');
  return [...new Set(text.match(/catalog:[A-Za-z0-9:._-]+/g) || [])].sort();
}

// Golvet är en kontrollmätning, inte ett tak. En tom eller flyttad karta ger noll nycklar, och då
// blir varje vakt som itererar över dem grön av ingenting.
//
// Golvet var 150. Kartan gick från 151 till 149 nycklar 2026-09-19 22:20 (cffae80) när katalogen
// krympte med flit, och referensvakten föll då vid inläsning — före ett enda foto — med felet
// här nedanför. Vakten mot en FLYTTAD eller TOM karta är inte ett facit för antalet.
//
// 140 skrevs "med marginal för nästa avvecklinger". Den marginalen räckte inte: gallringen av Top
// Gifts designer 2026-09-23 tog bort 38 på en gång (sju gåvoramar, tolv VYRA ORIGINAL, nitton
// premium) och kartan står nu på 112 nycklar i 115 kort. Golvet föll alltså på en avveckling som
// var hela poängen med ändringen, inte på en karta som flyttat.
//
// 100 är det nya golvet, satt på samma sätt: långt under dagens 112 så att en normal avveckling
// får plats, långt över noll så att en tom eller flyttad karta fortfarande fångas. Siffran står på
// ETT ställe och overlay-alla-widgets läser den härifrån — annars glider de två isär, och det var
// precis vad som hände förra gången golvet ändrades.
const GOLV = 100;
function kravNycklar(minst = GOLV) {
  const lista = nycklar();
  if (lista.length < minst) {
    throw new Error(`hittade bara ${lista.length} katalognycklar i docs/katalogkarta.md `
      + `(väntade minst ${minst}) — har kartan flyttat eller inte regenererats?`);
  }
  return lista;
}

// Alert-familjerna kan inte fotograferas i vila: de är SLÄCKTA tills de utlösts, och Playwright
// vägrar fotografera en osynlig nod. Tabellen säger hur var och en väcks.
//
// ANROPSFORMEN STÅR UTSKRIVEN PER FAMILJ. `triggerLastXAlert(typeKey, event)` tar en TYPNYCKEL som
// första argument och inte ett event — en rigg som skickade ett objekt tystade fem friska widgets
// och rapporterade dem som trasiga.
const ALERTS = {
  templateBattleMvp:      ['triggerBattleMvp', { username: '@Vakt', __test: true }],
  templateFanLevel:       ['triggerFanLevelUp', { username: '@Vakt', level: 12, __test: true }],
  templateGifterLevel:    ['triggerGifterLevelUp', { username: '@Vakt', level: 9, __test: true }],
  templateFollowerAlert:  ['triggerNewFollower', { username: '@Vakt', __test: true }],
  templateLastX:          ['triggerLastXAlert', 'gifter', { username: '@Vakt', __test: true }],
  templateGuardianEmblem: ['triggerGuardianEmblem', { username: '@Vakt', __test: true }],
  templateGloveSnipe:     ['triggerGloveSnipe', { username: '@Vakt', __test: true }],
  templateLikeFountain:   ['triggerLikeFountainPop', { username: '@Vakt', __test: true }],
  templateGiftJar:        ['triggerGiftJarDrop', { username: '@Vakt', __test: true }],
  templateGiftFireworks:  ['triggerGiftFireworks', { username: '@Vakt', __test: true }],
};

// UTAN VISUELL REFERENS, MED SKÄL PER POST.
//
// Tröskeln sänks inte. En referens som är en tom ruta matchar allt, så att skriva en vore att tysta
// vakten för just den nyckeln — och den tystnaden upptäcks aldrig, eftersom provet är grönt. De här
// är i stället UNDANTAGNA, var och en för att det inte FINNS någon stillbild att jämföra.
//
// EN POST KAN VARA ETT PREFIX, och det är med flit: `giftfireworks` har tre varianter med exakt
// samma skäl. Att skriva tre rader hade fått undantagslistan att se dubbelt så stor ut som den är,
// och taket nedan finns för att listan ska göra ont att växa.
const UTAN_REFERENS = {
  'catalog:custom:image': 'en tom behållare som väntar på användarens egen bild — 0,4 % målad',
  'catalog:custom:video': 'samma, för video — 0,2 % målad',
  'catalog:giftfireworks:':
    'partiklarna ritas på en Pixi-duk med egen ticker, som animationsfrysningen inte styr. Vid '
    + 'varje fast tidpunkt är duken tom (0 % målad i alla tre varianterna), och en pixeljämförelse '
    + 'av ett partikelsystem säger ingenting även när den lyckas.',
  // MP4-PAKETEN (Koi Pearl Lagoon, Masquerade Ball) STOD HAR TILL 2026-10-20: H.264 som provets Chromium inte
  // kan avkoda. Slutgranskningen (B-001/B-002) tog bort dem ur katalogen — klippen var svarta rutor med
  // vattenstampel. Sedan 2026-10-23 ar de tillbaka som VP9-WebM med alfa, som provets Chromium spelar precis
  // som de tre andra paketen, sa de fotograferas och behover inget undantag.
  'catalog:likefountain':
    'en fontän av hjärtan i ständig rörelse. Uppmätt 2026-08-19: 22 olika bildrutor på 12 sekunder '
    + 'och ingen kom igen, i fyra körningar av fyra. Frysningen når inte heller rörelsen. Utan ett '
    + 'stillastående ögonblick finns ingen bild att jämföra mot.',
};

// PREFIX BARA FÖR POSTER SOM SLUTAR PÅ ':'. Övriga poster gäller EXAKT den nyckeln. Uppmätt
// 2026-09-26: 'catalog:likefountain' (den klassiska fontänen, alltid i rörelse) matchade som prefix
// även 'catalog:likefountain:portal' — en deterministisk förhandsbild med egen REGI — så det nya
// kortet fotograferades aldrig och pixelvakten var grön av ingenting.
const utanReferens = nyckel =>
  Object.keys(UTAN_REFERENS).some(p => nyckel === p || (p.endsWith(':') && nyckel.startsWith(p)));

// EGEN REGI FÖR DE WIDGETAR SOM INTE GÅR ATT FRYSA UTIFRÅN.
//
// Den generella riggen fryser CSS-animationer på en fast tidpunkt. Det räcker för nästan hela
// katalogen, men inte för en widget vars förlopp drivs av KLASSER som en JS-klocka byter över tid:
// spolar man animationerna till en tidpunkt medan klasserna står på en annan blir kombinationen
// omöjlig och bilden tom. Uppmätt på Guardian Emblem 2026-08-19: 0 % målad yta vid samtliga nio
// stegtidpunkter, mot 66–82 % levande.
//
// Att i stället fotografera den levande gick inte heller: koreografin är i ständig rörelse, och av
// ~20 bildrutor på 12 sekunder kom samma bild igen bara ibland — 2 av 4 körningar föll. En vakt med
// nolltolerans kan inte vila på det.
//
// Familjen har därför en egen regi här. Den använder krokan familjen själv lämnade: `klocka` i
// VyraGuardianEmblemFas är utbytbar MED FLIT, med orden "Provet ersätter den med en manuell klocka"
// i filhuvudet. Regin stoppar klockan, ställer lådan i den fas som ska fotograferas och fryser
// animationerna en fast tid in i just den fasen. Då är bilden bestämd av kod och inte av tajming.
const REGI = {
  // LIKE FOUNTAIN · PORTAL (like-fountain-portal.js). Den lever på en canvas som bara ritar när
  // tittarna tappar, och i overlay-läget är den genomskinlig i vila — ALERTS-triggern ovan startar
  // alltså ett slumpat förlopp. Regin fryser klockan, tömmer duken och visar förhandsbilden, som är
  // inline-SVG byggd av samma platser och samma frö varje gång. Bilden är då bestämd av kod.
  'catalog:likefountain:portal': {
    fas: 'forhandsbild', ms: 0,
    varfor: 'canvas-förloppet är slumpat och tomt i vila; förhandsbilden är deterministisk',
    regi: () => {
      if (!window.VyraLikePortal) return { fel: 'like-fountain-portal.js laddades inte' };
      const n = window.VyraLikePortal.stilla();
      if (!n) return { fel: 'portalen renderades inte — saknas .like-fountain-portal' };
      return { portaler: n, hjartan: document.querySelectorAll('.like-fountain-portal .lfp-still path').length };
    }
  },
  // SKATTKISTAN (skattkista.js). I OBS-läget är den osynlig i vila och syns bara medan en kista
  // räknar ned — en klocka, alltså aldrig samma bild två gånger. Regin stänger av klockan och alla
  // rörelser och visar en fast kista med 00:42 kvar. Bilden är då bestämd av kod.
  'catalog:skattkista:kista': {
    fas: 'fryst-kista', ms: 0,
    varfor: 'osynlig i OBS tills en kista kommer, och nedräkningen går; regin visar en fast kista med 00:42 kvar',
    regi: () => {
      if (!window.VyraSkattkista) return { fel: 'skattkista.js laddades inte' };
      const n = window.VyraSkattkista.stilla();
      if (!n) return { fel: 'kistan renderades inte — saknas .skattkista' };
      return { kistor: n, klocka: document.querySelector('.skattkista .sk-klocka')?.textContent };
    }
  },
  'catalog:skattkista:pill': {
    fas: 'fryst-kista', ms: 0,
    varfor: 'osynlig i OBS tills en kista kommer, och nedräkningen går; regin visar en fast kista med 00:42 kvar',
    regi: () => {
      if (!window.VyraSkattkista) return { fel: 'skattkista.js laddades inte' };
      const n = window.VyraSkattkista.stilla();
      if (!n) return { fel: 'kistan renderades inte — saknas .skattkista' };
      return { kistor: n, klocka: document.querySelector('.skattkista .sk-klocka')?.textContent };
    }
  },
  // LIKE FOUNTAIN. Den DOM-byggda fontanen har alltid kunnat fotograferas: dess hjartan ar
  // CSS-animationer som gar i loop och hamnar i samma lage igen.
  //
  // Regin kallade fram till 2026-09-23 VyraLikeFountainFx.still() for att ta bort canvas-lagrets
  // duk fore fotot — det lagret ritade slumpade partiklar, och samma RASTER kom aldrig tillbaka,
  // vilket ar exakt det `stilla()` letar efter. Lagret ar borttaget nu (det var redan urkopplat
  // fran triggern), sa det finns ingen duk att ta bort.
  //
  // Posten star kvar med SAMMA fas och ms, sa fotopipelinen beter sig precis som forut och
  // referensbilderna galler oforandrat. Regin har bytt roll: den frys ingenting langre, den
  // KONTROLLERAR att ingen duk kommit tillbaka. Gor den det ar fotot slumpat igen, och da ska det
  // sagas har och inte visa sig som en oforklarlig diff i en bild.
  'catalog:likefountain': {
    fas: 'duken-borttagen', ms: 0,
    varfor: 'DOM-fontanen loopar och kan fotograferas; canvas-lagret finns inte langre',
    regi: () => {
      const box = document.querySelector('.widget.like-fountain');
      if (!box) return { fel: 'fontanen renderades inte — saknas .widget.like-fountain' };
      const dukar = box.querySelectorAll('canvas.lf-duk').length;
      if (dukar) return { fel: `canvas-lagret ar tillbaka (${dukar} dukar) — fotot blir slumpat` };
      return { dukar: 0, partiklar: box.querySelectorAll('.lf-p').length };
    }
  },

  // EN POST PA NYCKELNIVA, inte pa typ. Alla 23 battlemvp-nycklar har typen templateBattleMvp,
  // men bara de sex firandena ar CSS-koreografier. De ovriga 17 antogs fotograferas korrekt av den
  // generella frysningen — det holl inte, se posten 'catalog:battlemvp:' nedan (2026-10-12).
  // Se uppslaget i tests/helpers/visuell.js.
  //
  // FORLAGAN AR GUARDIAN OCH GIFTJAR I FORENING. Fasen stalls som guardian gor, OCH en canvas
  // maste stoppas som giftjar gor.
  //
  // Posten sa tidigare att firandena varken hade canvas, requestAnimationFrame eller
  // renderarobjekt. Det slutade vara sant nar battle-mvp-particles.js lades till: tva dukar
  // per scen, ritade av en rAF-slinga med slumpade partiklar. Vakten foll pa exakt det --
  // 43 olika bildrutor pa 14 s och ingen som kom igen, for `stilla()` letar samma RASTER tva
  // ganger och slumpade partiklar ger aldrig det. De stillastaende rutorna i slutet raknades
  // inte heller: da har mvc-show redan tonat scenen under 3 % malad yta.
  //
  // Motorn lamnar darfor VyraMvpParticles.still(), precis som VyraAnimalGiftJars.still().
  //
  // MS AR VALT UR KEYFRAMES, inte pa kansla. Durationen ar 10 s for katalognycklarna
  // (widget-factory satter mvpDuration: 10, CSS laser var(--mvc-duration,10s)):
  //
  //   mvc-face (portrattet)  osynligt till 40 %, pa plats 48 %  -> 4800 ms
  //   mvc-copy (texten)      osynlig till 44 %, satt fran 54 %  -> 5400 ms
  //   mvc-show (hela scenen) opacity 1 till 96 %, DARIFRAN till 0 -> 9600 ms
  //
  // Hallfonstret ar alltsa 5400-9600 ms. 7500 ar mitten, med 2,1 s marginal at bada hallen.
  // Att frysa pa SLUTBILDEN hade gett opacity 0 och en tom referens — och en tom referens matchar
  // allt, vilket ar tystare an att sakna en.
  //
  // PARTIKLARNA TAS BORT, de vaktas inte. .mvc-finale ar 20 element med egna fordrojningar och
  // drift, och .mvc-charge ar ett laddningsglod — bada icke-deterministiska. Produkten doljer dem
  // redan sjalv for anvandare med prefers-reduced-motion, sa regin nedan replikerar exakt den
  // regeln i stallet for att hitta pa en egen. Vakten tacker komposition, konstverk, portratt och
  // text; inte partikeleffekten. Smalare an full tackning, men matbart och arligt.
  'catalog:battlemvp:celebration:': {
    fas: 'firande-stilla', ms: 7500,
    varfor: 'CSS/DOM-koreografi utan canvas eller ticker; produkten har redan ett stilla lage for reducerad rorelse',
    regi: ([fas, ms]) => {
      const box = document.querySelector('.battle-mvp.mvp-celebration');
      if (!box) return { fel: 'firandet renderades inte — saknas .battle-mvp.mvp-celebration' };
      if (!box.classList.contains('mvp-active')) {
        return { fel: 'firandet tandes aldrig — .mvp-active saknas, kordes triggerBattleMvp?' };
      }
      // Samma tva val som @media(prefers-reduced-motion:reduce) gor i battle-mvp-celebrations.css.
      box.querySelectorAll('.mvc-charge, .mvc-finale').forEach(n => n.remove());
      // Partikeldukarna ar samma sorts dekoration och doljs av samma media-regel.
      if (window.VyraMvpParticles) window.VyraMvpParticles.still();
      const alla = [...box.getAnimations({ subtree: true })];
      alla.forEach(a => { a.pause(); a.currentTime = ms });
      void box.offsetWidth;
      return { fas, ms, animationer: alla.length };
    },
  },
  // BASIC-DESIGNERNA OCH DE SJU RAMARNA (allt under catalog:battlemvp: utom firandena, som har
  // sitt eget, langre prefix ovan — langsta prefixet vinner, se tests/helpers/visuell.js).
  //
  // UPPMATT 2026-10-12: 12 av deras 17 referenser var tomma bilder pa 415-1075 byte, och
  // fyllnadsmattet sade 100 % for dem. Orsaken: battle-mvp-celebrations.js ger dem klassen
  // mvp-motion, och dess animationer (mvm-winner, mvm-basic-face, mvm-<ram>) har
  //   0-10 % osynligt, 16-19 % -> 91-93 % helt synligt, 97-100 % tonat till opacitet 0 (fill: both).
  // Den generella skanningen valjer den SENASTE bildrutan dar ROTENS arvda opacitet ar hogst — och
  // roten star pa opacitet 1 hela tiden medan barnen tonar ut. Slutbilden 999000 ms vann, och den
  // ar tom. Durationen ar 10 s (fabriken satter mvpDuration: 10), sa hallfonstret ar 1900-9100 ms.
  // 5000 ms ar mitten, med drygt 3 s marginal at bada hallen.
  'catalog:battlemvp:': {
    fas: 'mvp-tand-hall', ms: 5000,
    varfor: 'mvp-motion tonar ut barnen till opacitet 0 vid slutet medan roten star kvar synlig',
    regi: async ([fas, ms]) => {
      const t0 = Date.now();
      let box = document.querySelector('.battle-mvp');
      // Alertkon kan spela upp triggern en bildruta senare an anropet.
      while (box && !box.classList.contains('mvp-active') && Date.now() - t0 < 4000) {
        await new Promise(r => setTimeout(r, 50));
        box = document.querySelector('.battle-mvp');
      }
      if (!box) return { fel: 'Battle MVP renderades inte — saknas .battle-mvp' };
      if (!box.classList.contains('mvp-active')) {
        return { fel: 'Battle MVP tandes aldrig — .mvp-active saknas, kordes triggerBattleMvp?' };
      }
      // Triggern byter namnet, och for ramarna ritas noden da om (media.js triggerBattleMvp:
      // ramgrenen har inget h2 att patcha). De nya <img> maste vara avkodade fore fotot.
      await Promise.all([...box.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const alla = [...box.getAnimations({ subtree: true })];
      alla.forEach(a => { a.pause(); a.currentTime = ms });
      void box.offsetWidth;
      return { fas, ms, animationer: alla.length };
    },
  },
  templateGiftJar: {
    fas: 'tom djurburk', ms: 0,
    varfor: 'godkänd djurkonst fotograferas stilla; fallande gåvor verifieras separat i liveprovet',
    regi: async ([fas, ms]) => {
      const box = document.querySelector('.animal-gift-jar');
      const cv = box?.querySelector('canvas');
      const w = state.widgets.find(w => String(w.id) === box?.dataset.id);
      if (!cv || !w || !window.VyraAnimalGiftJars) return {fel: 'djurburkens renderare saknas'};
      cv.dataset.jarFrozen = '1';
      await window.VyraAnimalGiftJars.still(cv, w);
      return {fas, ms, animationer: 0};
    },
  },
  templateGiftCampaign: {
    fas: 'stilla aura', ms: 4000,
    varfor: 'canvas och perspektiv drivs av gemensam JS-ticker; katalogens frysta renderare ger en reproducerbar bild',
    regi: ([fas, ms]) => {
      const box = document.querySelector('.vyra-campaign-aura');
      const w = state.widgets.find(w => w.id === box?.dataset.id);
      if (!box || !w || !window.VyraCampaignAuraEngine) return { fel: 'kampanjens renderare saknas' };
      window.VyraCampaignAuraSession.clear();
      window.VyraCampaignAuraEngine.still(box, w);
      const alla = [...box.getAnimations({subtree:true})];
      alla.forEach(a => { a.pause(); a.currentTime = ms; });
      return {fas, ms, animationer: alla.length};
    },
  },
  templateGuardianEmblem: {
    // `hyllning` är hållfasen (3500 ms av totalt 6100) — det är den bilden tittaren minns.
    fas: 'hyllning',
    ms: 900,
    varfor: 'faskoreografi driven av en JS-klocka; fryst utifrån blir bilden tom',
    regi: ([fas, ms]) => {
      const F = window.VyraGuardianEmblemFas;
      if (!F) return { fel: 'VyraGuardianEmblemFas saknas — laddas inte skriptet i overlay?' };
      const box = document.querySelector('[data-id]');
      if (!box) return { fel: 'ingen widget' };
      if (F.FASER.indexOf(fas) < 0) return { fel: 'okänd fas ' + fas + ' av ' + F.FASER.join(',') };

      // Stoppa klockan INNAN spela() — annars hinner de riktiga timrarna läggas.
      // Bytet är permanent för sidan, och det är avsiktligt: varje emblem-nyckel fotograferas
      // under samma regi, och sidan används inte till något annat.
      F.klocka.satt = () => 0;
      F.klocka.rensa = () => {};
      if (!F.spela(box)) return { fel: 'spela() nekade steget ' + F.stegAv(box) };

      [...box.classList].forEach(k => { if (k.indexOf(F.PREFIX) === 0) box.classList.remove(k) });
      box.classList.add(F.PREFIX + fas);
      void box.offsetWidth;

      const alla = [...box.getAnimations({ subtree: true })];
      alla.forEach(a => { a.pause(); a.currentTime = ms });
      void box.offsetWidth;
      return { fas, ms, animationer: alla.length, klasser: [...box.classList].join(' ') };
    },
  },
};

// GIFT CAMPAIGN · FOKUS, CLASSIC OCH GÅVOFLÖDE (gift-campaign-modeller.js, 2026-11-06). Modellerna byter
// aktiv gåva var 9,3:e sekund och Gåvoflödet glider i requestAnimationFrame; räknarnas glöd andas i en
// oändlig loop. Regin använder modellens egen krok: VyraKampanjModeller.vila() stoppar körningen och
// ritar utgångsläget (första gåvan aktiv, flödet i fas 0, ingen video), och CSS-animationerna stoppas.
const GIFT_CAMPAIGN_REGI = {
  fas: 'utgangslage', ms: 0,
  varfor: 'rotation och flöde drivs av en JS-klocka; utgångsläget är deterministiskt',
  regi: () => {
    const M = window.VyraKampanjModeller;
    if (!M) return { fel: 'gift-campaign-modeller.js laddades inte' };
    const nod = document.querySelector('.vyra-gcm[data-id]');
    if (!nod) return { fel: 'ingen .vyra-gcm renderades' };
    M.vila(nod);
    const ny = document.querySelector('.vyra-gcm[data-id]');
    void ny.offsetWidth;
    ny.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch (_) { a.cancel(); } });
    return { modell: ny.dataset.gcm, orient: ny.dataset.orient, animationer: ny.getAnimations({ subtree: true }).length };
  },
};
for (const m of ['fokus', 'classic', 'flode']) for (const o of ['landscape', 'portrait']) REGI['catalog:giftcampaign:' + m + ':' + o] = GIFT_CAMPAIGN_REGI;

// GÅVOKARUSELLEN (gift-campaign-karusell.js, 2026-11-28). Korten byter plats var 2,6 s i en JS-klocka och
// ljusreflexen snurrar i en oändlig CSS-animation. VyraKampanjKarusell.vila() stoppar klockan och ritar
// utgångsläget (första gåvan i mitten); animationerna avslutas som i modellernas regi.
// GULDRADEN (gift-campaign-guldrad.js, 2026-11-29). Korten står still; bara texten rullar i en oändlig
// CSS-animation och räknarna läses i en JS-klocka. vila() stoppar klockan, och animationerna avslutas.
REGI['catalog:giftcampaign:guldrad:landscape'] = {
  fas: 'utgangslage', ms: 0,
  varfor: 'texten rullar i en loop och räknarna läses i en JS-klocka; utgångsläget är deterministiskt',
  regi: () => {
    const G = window.VyraKampanjGuldrad;
    if (!G) return { fel: 'gift-campaign-guldrad.js laddades inte' };
    const nod = document.querySelector('.vyra-gld[data-id]');
    if (!nod) return { fel: 'ingen .vyra-gld renderades' };
    G.vila(nod);
    void nod.offsetWidth;
    nod.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch (_) { a.cancel(); } });
    return { modell: nod.dataset.gcm, kort: nod.querySelectorAll('.gld-kort').length, animationer: nod.getAnimations({ subtree: true }).length };
  },
};
// NEONRADEN (gift-campaign-neonrad.js, 2026-11-29). Raden stegar var 2,3 s i en JS-klocka och mittenkortets
// ljussvep är en CSS-animation. vila() stoppar klockan och ritar utgångsläget (gåva 3 i mitten).
REGI['catalog:giftcampaign:neonrad:landscape'] = {
  fas: 'utgangslage', ms: 0,
  varfor: 'raden stegar i en JS-klocka och svepet är en CSS-animation; utgångsläget är deterministiskt',
  regi: () => {
    const N = window.VyraKampanjNeonrad;
    if (!N) return { fel: 'gift-campaign-neonrad.js laddades inte' };
    const nod = document.querySelector('.vyra-nr[data-id]');
    if (!nod) return { fel: 'ingen .vyra-nr renderades' };
    N.vila(nod);
    void nod.offsetWidth;
    nod.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch (_) { a.cancel(); } });
    return { modell: nod.dataset.gcm, kort: nod.querySelectorAll('.nr-gava').length, animationer: nod.getAnimations({ subtree: true }).length };
  },
};
REGI['catalog:giftcampaign:karusell:landscape'] = {
  fas: 'utgangslage', ms: 0,
  varfor: 'karusellen stegar i en JS-klocka och reflexen snurrar i en loop; utgångsläget är deterministiskt',
  regi: () => {
    const K = window.VyraKampanjKarusell;
    if (!K) return { fel: 'gift-campaign-karusell.js laddades inte' };
    const nod = document.querySelector('.vyra-gck[data-id]');
    if (!nod) return { fel: 'ingen .vyra-gck renderades' };
    K.vila(nod);
    void nod.offsetWidth;
    nod.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch (_) { a.cancel(); } });
    return { modell: nod.dataset.gcm, kort: nod.querySelectorAll('.gck-kort').length, animationer: nod.getAnimations({ subtree: true }).length };
  },
};

// ETT KORT PER PALETT (2026-10-11): portalens nio palettkort delar portalens regi — samma canvas,
// samma deterministiska forhandsbild, bara fargerna skiljer. Utan den har raden hade de nio
// fotograferats levande (slumpat) och vakten fallit pa brus.
for (const pal of ['portal', 'rainbow', 'neon', 'fire', 'ice', 'gold', 'aurora', 'pastel', 'mono']) {
  REGI['catalog:likefountain:portal:' + pal] = REGI['catalog:likefountain:portal'];
}
// ETT KORT PER HJÄRTMODELL (2026-11-30): samma regi — förhandsbilden ritar kortets modell.
for (const m of ['glass', 'neon', 'comic', 'split', 'chrome']) {
  REGI['catalog:likefountain:portal:modell:' + m] = REGI['catalog:likefountain:portal'];
}

// FAN LEVEL UP · HJÄRTMODELLERNA (fan-hjarta.js, 2026-11-05). Firandet är en tidslinje på 5–9 s med
// en partikelduk som ritas i requestAnimationFrame, och Golden Stage/Luminous andas i oändliga
// loopar medan de visas — den generella frysningen stoppar CSS men inte duken, och den levande
// fotograferingen fann aldrig två lika bildrutor (uppmätt i CI 2026-11-05: Golden Stage 7 och
// Heart Lift 8 olika bildrutor på 14 s). Regin använder motorns egen krok: VyraFanHjarta.vila()
// stoppar tidslinjen, duken och flygningen och lämnar lådan i slutbilden — samma bild som editorn
// visar — och media.js uttoningstimer stängs så att lådan står kvar tänd. Bilden är bestämd av kod.
const FAN_HJARTA_REGI = {
  fas: 'slutbild', ms: 0,
  varfor: 'tidslinje med partikelduk och oändliga andningsloopar; slutbilden är deterministisk',
  regi: () => {
    const M = window.VyraFanHjarta;
    if (!M) return { fel: 'fan-hjarta.js laddades inte' };
    const box = document.querySelector('.fhm[data-id]');
    if (!box) return { fel: 'ingen .fhm-låda renderades' };
    clearTimeout(box._fanTimer); clearTimeout(box._fanExitTimer);
    M.vila(box);
    box.classList.remove('fan-exit');
    box.classList.add('fan-active');
    // Klassbytet startar CSS-övergångar först vid nästa stilberäkning — tvinga den, annars fotograferas
    // lådan mitt i en övergång och bilden skiljer mellan körningar.
    void box.offsetWidth; getComputedStyle(box).opacity;
    box.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch (_) { a.cancel(); } });
    return { modell: box.dataset.fhmModell, animationer: box.getAnimations({ subtree: true }).length };
  },
};
for (const m of ['ascend', 'heartreveal', 'heartgift', 'goldenstage', 'heartlift', 'luminous']) {
  REGI['catalog:fanlevel:layout:' + m] = FAN_HJARTA_REGI;
}

// VIEWER SHOWCASE (viewer-showcase.js). I OBS är widgeten osynlig tills streamern väljer en tittare, och
// firandet är åtta sekunders rörelse. Regin använder widgetens egen krok: VyraViewerShowcase.stilla() visar
// exempelprofilen i slutläget utan animation. Bilden är bestämd av kod.
const SHOWCASE_REGI = {
  fas: 'stillbild', ms: 0,
  varfor: 'osynlig i OBS tills en tittare väljs, och firandet rör sig; stillbilden är deterministisk',
  regi: () => {
    const V = window.VyraViewerShowcase;
    if (!V) return { fel: 'viewer-showcase.js laddades inte' };
    const n = V.stilla();
    if (!n) return { fel: 'ingen .vyra-showcase renderades' };
    return { lador: n, stilla: document.querySelectorAll('.vyra-showcase.vs-stilla').length };
  },
};
for (const d of ['takeover', 'halo', 'spotlight']) REGI['catalog:vyrapaket:showcase:' + d] = SHOWCASE_REGI;

// ENERGIMÄTAREN (energimatare.js). Nivån töms varje sekund, så siffran och stapeln kan skilja en procent
// mellan två fotograferingar. Regin använder widgetens egen krok: VyraEnergimatare.stilla() låser varje
// mätare på startnivån utan tömning. Bilden är bestämd av kod.
const ENERGI_REGI = {
  fas: 'startniva', ms: 0,
  varfor: 'nivån töms över tid; startnivån utan tömning är deterministisk',
  regi: () => {
    const E = window.VyraEnergimatare;
    if (!E) return { fel: 'energimatare.js laddades inte' };
    const n = E.stilla();
    if (!n) return { fel: 'ingen .vyra-energi renderades' };
    return { matare: n, varde: document.querySelector('.vyra-energi .em-varde')?.textContent };
  },
};
for (const m of ['vital', 'arcade', 'minimal']) REGI['catalog:vyrapaket:energi:' + m] = ENERGI_REGI;

// ORDJAKTEN (ordjakten.js). Ett sparat läge (runda, vinnare, topplista) och en paus-klocka ändrar bilden.
// Regin använder widgetens egen krok: VyraOrdjakten.stilla() visar runda 1, olöst, utan topplista.
// NAMNSKYLTEN (namnskylt.js). I OBS är den osynlig tills någon kommer in, och skylten rör sig hela tiden den syns.
// Regin använder widgetens egen krok: VyraNamnskylt.stilla() visar exempelskylten utan rörelse.
REGI['catalog:vyrapaket:namnskylt'] = {
  fas: 'exempelskylt', ms: 0,
  varfor: 'osynlig i OBS tills någon kommer in; exempelskylten utan rörelse är deterministisk',
  regi: () => {
    const N = window.VyraNamnskylt;
    if (!N) return { fel: 'namnskylt.js laddades inte' };
    const n = N.stilla();
    if (!n) return { fel: 'ingen .vyra-namnskylt renderades' };
    return { skyltar: n, namn: document.querySelector('.vyra-namnskylt .ns-namn')?.textContent };
  },
};

// LAGTAVLAN (lagtavla.js). I OBS är den osynlig utanför en match. Regin visar exemplet: VyraLagtavla.stilla().
REGI['catalog:vyrapaket:lagtavla'] = {
  fas: 'exempel', ms: 0,
  varfor: 'osynlig i OBS utanför en match; exemplet är deterministiskt',
  regi: () => {
    const L = window.VyraLagtavla;
    if (!L) return { fel: 'lagtavla.js laddades inte' };
    const n = L.stilla();
    if (!n) return { fel: 'ingen .vyra-lagtavla syns' };
    return { tavlor: n, tal: [...document.querySelectorAll('.vyra-lagtavla .lt-tal')].map(e => e.textContent).join(' ') };
  },
};

// LED-KAMERARAMEN (ledram.js). Ljuset rör sig hela tiden. Regin fryser det mitt i ett varv: VyraLedram.stilla().
REGI['catalog:vyrapaket:ledram'] = {
  fas: 'fryst ljus', ms: 0,
  varfor: 'ljusslingan löper hela tiden; stilla() ritar samma ögonblick varje gång',
  regi: () => {
    const L = window.VyraLedram;
    if (!L) return { fel: 'ledram.js laddades inte' };
    const n = L.stilla();
    return n ? { ramar: n } : { fel: 'ingen .vyra-ledram syns' };
  },
};

// QUIZ (quiz.js). I OBS är den osynlig i vila, och en omgång går på en klocka. Regin använder widgetens egen
// krok: VyraQuiz.stilla() visar första frågan öppen med full tid kvar och inga svar.
const QUIZ_REGI = {
  fas: 'fraga-1', ms: 0,
  varfor: 'osynlig i vila och klockstyrd; första frågan öppen är deterministisk',
  regi: () => {
    const Q = window.VyraQuiz;
    if (!Q) return { fel: 'quiz.js laddades inte' };
    const n = Q.stilla();
    if (!n) return { fel: 'ingen .vyra-quiz renderades' };
    return { kort: n, rader: document.querySelectorAll('.vyra-quiz .qz-rad').length };
  },
};
for (const d of ['fragerad', 'spelkort', 'quizshow']) REGI['catalog:vyrapaket:quiz:' + d] = QUIZ_REGI;

REGI['catalog:vyrapaket:ordjakten'] = {
  fas: 'runda-1', ms: 0,
  varfor: 'sparat läge och paus-klocka; runda 1 olöst är deterministisk',
  regi: () => {
    const O = window.VyraOrdjakten;
    if (!O) return { fel: 'ordjakten.js laddades inte' };
    const n = O.stilla();
    if (!n) return { fel: 'ingen .vyra-ordjakten renderades' };
    return { kort: n, bokstaver: document.querySelectorAll('.vyra-ordjakten .oj-bokstav').length };
  },
};

// KULRACE (kulrace.js). Allt ritas på en canvas som rör sig, och ett sparat lopp eller en anmälan ändrar bilden.
// Regin använder widgetens egen krok: VyraKulrace.stilla() ritar sexton kulor mitt i ett förbestämt lopp, en gång.
REGI['catalog:vyrapaket:kulrace'] = {
  fas: 'lopp-stillbild', ms: 0,
  varfor: 'canvas i rörelse; ett förbestämt lopp vid 8,6 s ritat en gång är deterministiskt',
  regi: () => {
    const K = window.VyraKulrace;
    if (!K) return { fel: 'kulrace.js laddades inte' };
    const n = K.stilla();
    if (!n) return { fel: 'ingen .vyra-kulrace renderades' };
    return { lador: n, dukar: document.querySelectorAll('.vyra-kulrace canvas.kr-duk').length };
  },
};

// DRAGKAMP (dragkamp.js). Allt ritas på en canvas som rör sig, och en sparad runda ändrar bilden. Regin använder
// widgetens egen krok: VyraDragkamp.stilla() ritar en förbestämd runda i slutspurten, en gång.
REGI['catalog:vyrapaket:dragkamp'] = {
  fas: 'runda-stillbild', ms: 0,
  varfor: 'canvas i rörelse; en förbestämd runda vid 50,8 s ritad en gång är deterministisk',
  regi: () => {
    const D = window.VyraDragkamp;
    if (!D) return { fel: 'dragkamp.js laddades inte' };
    const n = D.stilla();
    if (!n) return { fel: 'ingen .vyra-dragkamp renderades' };
    return { lador: n, dukar: document.querySelectorAll('.vyra-dragkamp canvas.dk-duk').length };
  },
};

// RINGKUNGEN (ringkung.js). Allt ritas på en canvas som rör sig, och en sparad kö ändrar bilden. Regin använder
// widgetens egen krok: VyraRingkung.stilla() ritar en förbestämd match mitt i, en gång.
REGI['catalog:vyrapaket:ringkung'] = {
  fas: 'match-stillbild', ms: 0,
  varfor: 'canvas i rörelse; förhandsbildens match vid 9,85 s ritad en gång är deterministisk',
  regi: () => {
    const R = window.VyraRingkung;
    if (!R) return { fel: 'ringkung.js laddades inte' };
    const n = R.stilla();
    if (!n) return { fel: 'ingen .vyra-ringkung renderades' };
    return { lador: n, dukar: document.querySelectorAll('.vyra-ringkung canvas.rk-duk').length };
  },
};

// FISKA (fiska.js). Allt ritas på en canvas där vattnet rör sig, och en sparad kväll ändrar bilden. Regin använder
// widgetens egen krok: VyraFiska.stilla() ritar förhandsbildens bestämda kväll vid ett bestämt ögonblick, en gång.
REGI['catalog:vyrapaket:fiska'] = {
  fas: 'kvall-stillbild', ms: 0,
  varfor: 'canvas i rörelse; förhandsbildens kväll vid 9,6 s ritad en gång är deterministisk',
  regi: () => {
    const F = window.VyraFiska;
    if (!F) return { fel: 'fiska.js laddades inte' };
    const n = F.stilla();
    if (!n) return { fel: 'ingen .vyra-fiska renderades' };
    return { lador: n, dukar: document.querySelectorAll('.vyra-fiska canvas.fs-duk').length };
  },
};

// DESIGNER SOM MED FLIT INTE KRYMPER LIKFORMIGT, och panelvalet som stänger av det. Storleksproven
// (design-vid-storlek, storlek-matning) mäter kompositionen med valet AV, så att resten av designen
// fortfarande måste följa skalan. Att valet PÅ faktiskt växer texten vaktas i designens eget prov.
//
// Neonramar (2026-11-10, Davids val): "Texten krymper mindre än ramarna" — texten zoomas med
// 1/sqrt(skala), så att namnen går att läsa i liten storlek. Vid 50 % blir bredden 0,707 i stället
// för 0,5. Ett katalogkort per läge sedan 2026-11-11: samma val gäller alla. Liggande och Stående
// har inget kort sedan 2026-12-19, så de står inte i kartan och inte här.
//
// LISTAN BOR HÄR, INTE I PROVEN. storlek-matning tar var sjätte nyckel (index % 6), så vilka nycklar
// den mäter flyttar sig varje gång katalogen växer. När listan bara fanns i design-vid-storlek gick
// storlek-matning grön tills #769 och #770 sköt in Neonramars lägen i dess sjättedel — och föll då
// på main för en ändring som inte rörde Neonramar.
const LIKFORMIG_MED = Object.freeze(Object.fromEntries(['', ':vanster', ':hoger']
  .map(l => ['catalog:toplike:ljusring' + l, Object.freeze({ tlnTextVaxer: false })])));

module.exports = { nycklar, kravNycklar, GOLV, ALERTS, KARTA, UTAN_REFERENS, utanReferens, REGI, LIKFORMIG_MED };
