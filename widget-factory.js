// Every widget the catalog can create used to have its default configuration written inline in the
// button's own click handler — twenty object literals in media.js, several inside theme and frame
// loops. Nothing else could create a widget, which is why "Kopiera widgetlänk" could not make one
// without a placed widget to copy from.
//
// This is that configuration, once, addressed by catalog key:
//
//     VyraWidgets.create('catalog:topgift:neon', { placement: 'standalone' })
//
// The caller supplies no accent, no width, no title. Variant tables (theme colours, frame accents,
// boost packs) are registered here by whoever owns them for rendering — media.js registers the three
// frame tables it already needs for drawing, and the short colour tables live here outright. Either
// way there is exactly one copy of every value, and it is reachable as metadata:
// VyraWidgets.variants('topgift') lists what the catalog can build.
(function (root) {
  'use strict';

  // Namnen pa de designer vars renderare laser andra falt an likeTheme - se byggarna nedan.
  // Ranking-sixpack (2026-09-24): approved-rankings.js/topcoins-v2.js atersatter alltid dessa falt
  // efter VyraWidgets.create() for sina egna katalogknappar, sa dessa tva listor blockerar inte
  // den vagen - men andra anropare av samma fabriksnyckel (t.ex. widgetlank-kopiering) far INGEN
  // sadan efterhandsratt, sa listorna maste anda halla samma sex nya ID:n som de tva filerna ovan.
  // Neonramarnas lägen (toplike-ljusring-panel.js LAGEN). Står här också, eftersom fabriken ska kunna
  // avvisa en okänd nyckel utan att panelfilen är laddad; tests/toplike-ljusring.test.js håller dem lika.
  const NEONRAM_LAGEN = new Set(['pall', 'vanster', 'hoger']);
  // Liggande och Stående är borttagna (David 2026-12-19). Deras gamla nycklar ger pall i stället för ett fel,
  // så att en sparad länk eller ett äldre anrop fortfarande skapar en Neonramar.
  const NEONRAM_PENSION = Object.freeze({ liggande: 'pall', staende: 'pall' });
  // Var sidolägena läggs på den 432 px breda duken. Sidorna är 248 px breda: vänster sida 20 px från
  // vänsterkanten, höger sida 20 px från högerkanten (164 + 248 = 412). Övriga lägen behåller x 40.
  // Bredden står med: designen ritas i sin egen bredd (max-content), och de 350 px som pall har stämmer
  // inte för en sida — tests/katalog-inom-duken.test.js räknar högerkanten på x + width.
  const NEONRAM_SIDA = Object.freeze({ vanster: { x: 20, width: 248 }, hoger: { x: 164, width: 248 } });
  const LIKE_SKINN = new Set(['clean-bar', 'soft-stack', 'mini-podium', 'side-rank', 'voltage', 'basic-v2', 'prism-vertical', 'prism-horizontal', 'celestial', 'royal-rose', 'metall', 'ljusring']);
  // PENSIONERADE RANKINGDESIGNER (2026-09-24, Davids beslut). Fabriken skapar ALDRIG en ny widget
  // med någon av dem: en gammal nyckel (catalog:toplike:clean-bar, catalog:ranking:templateTopPoints:
  // podium ...) bygger i stället närmaste nya design, så inget gammalt val sparas i state eller molnet.
  // Samma val som ranking-sixpack.js:s PENSION, som tar hand om widgetar som redan var sparade.
  // Två tabeller, inte en: för Top Like är 'clean'/'center' LAYOUTVÄRDEN (likeTheme) som även de nya
  // designernas presets sätter, inte designer — bara de fyra skinnen är pensionerade där.
  const TOPLIKE_PENSION = { 'clean-bar': 'voltage', 'soft-stack': 'voltage', 'side-rank': 'voltage', 'mini-podium': 'prism-horizontal' };
  const TOPPOINTS_PENSION = { clean: 'voltage', neon: 'voltage', center: 'prism-horizontal', podium: 'prism-horizontal' };
  const RAD_DESIGNER = new Set(['prism-horizontal', 'celestial', 'royal-rose']);
  const RAD_X = 20;
  const TOPCOINS_V2 = new Set(['halo', 'signal-orbit', 'voltage', 'basic-v2', 'prism-vertical', 'prism-horizontal', 'celestial', 'royal-rose', 'metall']);

  // Battle MVP-stilar med egen fasmaskin. De sju aldre stilarna har ingen entre alls och behaller
  // sin 7-sekundersvisning; de har kor 0,9 s entre, 5 s hall och 0,9 s exit, och renderas med ett
  // rorelseomslag (.mvp-plate) som de gamla inte far — se battleMvpHtml i media.js.
  const PREMIUM_MVP_STYLES = new Set(['royal-purple', 'neon-cyber', 'diamond-elite']);

  // A widget id is a link that has to stay valid, so it needs real entropy — Date.now() alone
  // collides whenever two widgets are created in the same millisecond. There is deliberately no
  // Math.random() fallback: a weak id would be a link that silently points at someone else's widget
  // after a collision, so a browser without crypto gets a clear failure instead.
  function token() {
    const crypto = root.crypto;
    if (crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    }
    if (crypto && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(2);
      crypto.getRandomValues(buf);
      return buf[0].toString(36) + buf[1].toString(36);
    }
    throw new Error('Kan inte skapa widget: webbläsaren saknar crypto.randomUUID och crypto.getRandomValues');
  }

  function newId(type) { return String(type) + '-' + Date.now().toString(36) + '-' + token(); }

  // ---- variant tables ---------------------------------------------------------------------------
  // Short tables live here. The three frame tables are registered by media.js, which owns them for
  // rendering; duplicating 73 frame definitions to satisfy a lookup would be the same mistake this
  // file exists to undo.
  // Guardian Emblem-matten, EN gang. BUILD bygger ur den, och panelen laser samma tabell via
  // `VyraWidgets.variants('guardianemblem.matt')` nar praktsteget byts — en widget vars hojd star
  // pa tva stallen far forr eller senare tva olika varden. Bredden ar 400 i varje steg: det ar
  // familjens format, inte en installning per niva.
  const GE_MATT = { 1: [400, 450], 2: [400, 535], 3: [400, 560], 4: [400, 570] };
  // Gift Campaign · Fokus, Classic, Gåvoflöde: prototypernas bredd (gift-campaign-modeller.js DESIGN).
  const GCM_BREDD = { fokus: { landscape: 270, portrait: 172 }, classic: { landscape: 290, portrait: 172 }, flode: { landscape: 420, portrait: 140 },
    // Gåvokarusellen (gift-campaign-karusell.js) har ett format: tre kort i rad, samma i båda orienteringarna.
    karusell: { landscape: 360, portrait: 360 },
    // Guldraden (gift-campaign-guldrad.js): fem stillastående guldkort, ett format.
    guldrad: { landscape: 360, portrait: 360 },
    // Neonraden (gift-campaign-neonrad.js): fem neonkort som stegar åt vänster, ett format.
    neonrad: { landscape: 420, portrait: 420 } };
  // Fan Level Up:s hjärtmodeller (fan-hjarta.js): förvald visningstid i sekunder, så att hela
  // tidslinjen — hjärtat landar vid nivåsiffran — hinns med innan uttoningen. Samma tal som
  // modellfilernas `visning` (vaktat av tests/fan-hjarta.test.js).
  const FAN_HJARTA_VISNING = { ascend: 7, heartreveal: 13, heartgift: 13, goldenstage: 7, heartlift: 7, luminous: 11 };

  const TABLES = {
    // Spellayoutens teman. Konsten ligger i assets/spellayout/<tema>/, geometrin i spellayout.js.
    // Etikett och förvalda bredder per tema. Konsten har olika proportioner (Fortnites lista är hög och
    // smal, Emerald Queens nästan kvadratisk), så bredden räknas så att listan blir ~200 px hög och Top
    // Gifter ~127 px — samma storlek på raderna och fotot i alla teman. Målet blir högst ~44 px och
    // centreras på kamerans nederkant (y 230), oavsett hur hög temats målkonst är.
    'spellayout.tema': {
      'fortnite': { label: 'Battle Royale', lista: 136, gifter: 110, mal: 432 },
      'call-of-duty': { label: 'Militär', lista: 119, gifter: 96, mal: 432 },
      'cyber-cherry': { label: 'Cyberkörsbär', lista: 182, gifter: 122, mal: 432 },
      'emerald-queen': { label: 'Smaragddrottning', lista: 187, gifter: 107, mal: 432 },
      'gta-v': { label: 'Storstad', lista: 145, gifter: 116, mal: 432 },
      'ice-pearl': { label: 'Ispärla', lista: 134, gifter: 120, mal: 203 },
      'minecraft': { label: 'Pixelvärld', lista: 119, gifter: 99, mal: 203 },
      'moonlight-silver': { label: 'Månsilver', lista: 179, gifter: 117, mal: 301 },
      'peach-bloom': { label: 'Persikoblom', lista: 137, gifter: 121, mal: 181 },
      'rose-gold': { label: 'Roséguld', lista: 145, gifter: 123, mal: 211 },
      'ruby-eclipse': { label: 'Rubinförmörkelse', lista: 188, gifter: 108, mal: 432 },
      'sakura': { label: 'Sakura', lista: 124, gifter: 136, mal: 259 },
      'solar-butterfly': { label: 'Solfjäril', lista: 152, gifter: 114, mal: 381 }
    },
    // ETT KORT PER MODELL (Davids beslut 2026-10-11). Fem samlingskort bar sina modeller som ett val
    // inuti Anpassa (Top Streak Flip 12, Top Gifter Podium 12 HD-ramar + kodad ram, Goal Pro 8,
    // Like Fountain · Portal 9 paletter, Follower Spotlight 3 teman). Nu har varje modell en egen
    // katalognyckel: basnyckeln + ':<modell>'. Basnyckeln utan modell finns kvar for sparade
    // layouter och ger exakt samma widget som forut. Id:n och namn speglar playground-assets.js
    // (streak, frames), playground-widgets.js (goal), like-fountain-portal.js (paletter) och
    // media.js (followerAlertThemes) — tests/ett-kort-per-modell.test.js vaktar att listorna ar samma.
    // David 2026-10-17: Inferno Ruby och de sex med gåvan i en egen liten cirkel (Royal Gold, Frost
    // Crystal, Inferno, Emerald Grove, Neon Circuit, Violet Orchid) togs bort. En sparad widget med
    // någon av dem ritas som Royal Amethyst: playground-widgets.js faller tillbaka på första modellen.
    'pgstreak.model': {
      'royal-wings': { label: 'Kunglig ametist' }, 'frost-wings': { label: 'Frostsafir' },
      'emerald-wings': { label: 'Smaragdlöv' }, 'neon-wings': { label: 'Neonkristall' },
      'rose-wings': { label: 'Rosenpärla' }
    },
    'pgpodium.frame': {
      none: { label: 'Kodad ram' },
      'royal-phoenix': { label: 'Kunglig fenix' }, 'obsidian-dragon': { label: 'Obsidiandrake' },
      'gilded-lion': { label: 'Förgyllt lejon' }, 'frostfire-crown': { label: 'Frosteldskrona' },
      'diamond-halo': { label: 'Diamantgloria' }, 'midnight-butterfly': { label: 'Midnattsfjäril' },
      'thunder-warden': { label: 'Åskväktaren' }, 'stellar-emperor': { label: 'Stjärnkejsaren' },
      'ocean-oracle': { label: 'Havsoraklet' }, 'moonlit-sakura': { label: 'Sakura i månsken' },
      'celestial-serpent': { label: 'Himmelsk orm' }, 'neon-valkyrie': { label: 'Neonvalkyria' }
    },
    'pggoal.design': {
      '1': { label: 'Rak stapel' }, '2': { label: 'Kapsel' }, '3': { label: 'Ring' }, '4': { label: 'Mätare' },
      '5': { label: 'Steg' }, '6': { label: 'Bara siffra' }, '7': { label: 'Stående' }, '8': { label: 'Smal med pil' }, '9': { label: 'Stående kapsel' }
    },
    'likefountain.palette': {
      portal: { label: 'Rosa & lila' }, rainbow: { label: 'Regnbåge' }, neon: { label: 'Neon' },
      fire: { label: 'Eld' }, ice: { label: 'Is' }, gold: { label: 'Guld' }, aurora: { label: 'Norrsken' },
      pastel: { label: 'Pastell' }, mono: { label: 'Enfärgad' }
    },
    // HJÄRTMODELLERNA (David 2026-11-30: "den nya modeller ska visas varje modell för sig själv"): ett
    // katalogkort per modell, catalog:likefountain:portal:modell:<id>. Samma id som MODELLER i like-fountain-portal.js.
    'likefountain.hjarta': {
      glass: { label: 'Glansigt glas' }, neon: { label: 'Neonkontur' }, comic: { label: 'Seriehjärta' },
      split: { label: 'Tvåtonat hjärta' }, chrome: { label: 'Kromhjärta' }
    },
    'followeralert.theme': {
      gold: { label: 'Guld', color: '#ffd35d' }, ocean: { label: 'Hav', color: '#4fc3ff' }, blush: { label: 'Rodnad', color: '#ff6f9c' }
    },
    // Short colour tables, verbatim from the catalog they came from.
    // Premiumdesignerna ar en EGEN familj, inte fler rader i topgift.theme ovan: de delar bara
    // namn, inte defaults - premium ar 340 px bred mot temats 280, och bar giftSize och glow.
    // Accenten ar densamma for alla 21; tabellen bar etiketten sa den sager nagot mer an att
    // namnet finns.
    // De tre sista katalogsektionerna. Etiketterna ar desamma som knapparna visar, sa tabellen
    // bar nagot mer an att namnet finns - en okand variant kastar med giltiga alternativ i texten.
    'lastx.design': { card: 'Kort', stack: 'Stapel', skew: 'Snett', badge: 'Bricka',
      royal: 'Kröningen', crownBanner: 'Kronbanderoll', royalAmethyst: 'Kunglig ametist',
      iceKing: 'Iskungen', neonCyber: 'Neoncyber', dragonFlame: 'Drakflamma',
      angelGold: 'Ängelguld' },
    'custom.kind': { text: 'templateCustomText', image: 'templateCustomImage',
      video: 'templateCustomVideo' },
    'giftfireworks.motion': { magnetic: 'Magnetic Return', spiral: 'Spiral Recall',
      bloom: 'Crystal Bloom' },
    'giftfireworks.theme': {
      // Festival (2026-10-17): hjärtfyrverkerier runt en guldsol, alla färger (gift-festival-engine.js).
      festival: {label:'Festival · alla färger',primary:'#ffd99a',secondary:'#1f6bff',motion:'bloom'},
      royal: {label:'Lila & guld',primary:'#ffd06b',secondary:'#a764ff',motion:'magnetic'},
      ice: {label:'Isblå & silver',primary:'#dcecff',secondary:'#49cfff',motion:'bloom'},
      rose: {label:'Roséguld',primary:'#edb98b',secondary:'#ff7cc8',motion:'bloom'},
      comet: {label:'Kometspiral',primary:'#45e1d1',secondary:'#ff806c',motion:'spiral'},
      supernova: {label:'Supernova',primary:'#ffd06b',secondary:'#a764ff',motion:'supernova'}
    },
    // TVA DESIGNER KVAR (David 2026-09-23: "behall neon, royal o ta bort resten"). De nitton andra
    // var omformningar av samma tre <i>-lador i `.topgift-ornament` — renderaren ar EN for hela
    // familjen, sa hela designutrymmet var tre tomma lador plus en accentfarg. Fem av dem bar en
    // enda CSS-regel var. Se docs/topgift-gallringen.md; topgift-pension.js pekar de nitton pa
    // royal sa sparade layouter laser.
    //
    // `royal` far ALDRIG tas bort utan att defaulten i premium-final.js (`w.theme||'royal'`) andras
    // i samma andetag — prov P3 i tests/topgift-pension.test.js vaktar det.
    'topgift.premium': { neon: 'Toppgåva · Design 1', royal: 'Toppgåva · Design 2', fokus: 'Toppgåva · Design 3' },
    'topstreak.theme': {"inferno":"#ff671f","neon":"#cf45ff","ice":"#65ddff","royal":"#ffc13b","sakura-rail":"#ff8fc7","cyber-grid":"#3ddcff","storm":"#8fa6ff"},
    // Samma skal som topgift.premium: eget bord, egna defaults. Har bar tabellen accentfargen,
    // som skiljer sig per design.
    'topstreak.premium': { liquid: '#d9a441', momentum: '#d8dee9', tier: '#c68cff',
      thread: '#e7bc63', chrono: '#9db7d0', chain: '#d2d5da', thermo: '#ff8a36' },
    // Top Streak · Design 1–3 (topstreak-designer.js, David 2026-10-17). Bredden är designens egen.
    'topstreak.design': {
      1: { label: 'Toppcombo · Design 1', width: 210, accent: '#ff4fa3' },
      2: { label: 'Toppcombo · Design 2', width: 276, accent: '#d9a441' },
      3: { label: 'Toppcombo · Design 3', width: 236, accent: '#19d3ff' }
    },
    'topstreak.width': {neon:235,'sakura-rail':235,'cyber-grid':330,storm:310},
    'ranking.kind': {templateTopCoins:{title:'FLEST MYNT',icon:'●',label:'Flest mynt'},templateTopPoints:{title:'FLEST POÄNG',icon:'◆',label:'Flest poäng'}},
    'heartgoal.theme': {classic:['#ff447d','#ffffff'],dark:['#ff4a1c','#ffe4d9'],emerald:['#37ed8a','#d8ffe9'],galaxy:['#a764ff','#efddff'],golden:['#ffbd2e','#fff1bb'],ice:['#42d8ff','#dff9ff'],neon:['#ff3bc8','#ffffff'],ocean:['#14c8b4','#d6fff9'],sakura:['#ff78b7','#fff0f7'],frost:['#8fd4ff','#eaf8ff'],midnight:['#2f6bff','#dbe5ff'],citrus:['#b8e62e','#f6ffd9']},
    'fanlevel.theme': {gold:['#ff8a20','#ffd36b'],neon:['#ff3ac8','#a74cff'],ice:['#29cfff','#b9f5ff'],emerald:['#35e783','#baffd4'],fire:['#ff3c24','#ffb52d'],sakura:['#ff6fa8','#ffd9e8'],storm:['#6d7bff','#d6dbff'],royal:['#c79bff','#f0e2ff']},
    // The eight layouts from the Fan Level reference board. Theme remains an editor choice;
    // layout controls structure and motion, so a created catalog widget is never just a recolour.
    // 'hero' star forst for att den ar STANDARDEN: fanLevelHtml renderar fan-layout-${fanLayout
    // ||'hero'}, sa en widget utan vald modell ar redan en hero. Den saknade bara sin plats i
    // registret, vilket gjorde att katalogen inte kunde skapa den och provet inte kunde mata den.
    // De sex sista är hjärtmodellerna (fan-hjarta.js, David 2026-11-05): fristående scener med eget
    // guldhjärta som flyger till nivåsiffran. Deras förvalda visningstid står i FAN_HJARTA_VISNING.
    'fanlevel.layout': {hero:'Hjältekort',stack:'Fanstapel',heartbeat:'Hjärtslag',badgereveal:'Fanmärket',loyalty:'Lojalitetsring',hearts:'Stigande hjärtan',ribbon:'Välkomstband',duo:'Fanduo',ascend:'Uppstigning',heartreveal:'Hjärtat öppnas',heartgift:'Hjärtats gåva',goldenstage:'Guldscenen',heartlift:'Hjärtlyft',luminous:'Lysande'},
    // Fan Level 50 — en milstolpe-tavla. Varje design ar en fardig kort-mall (bakgrundsbild) vars
    // niva ar inbrand; bara fans som natt den nivan visas. Fler mallar (level 40, 100) blir fler
    // rader har. Geometrin (foto/namn/lag) bor i fan-level-50.css, en mall = en uppsattning matt.
    'fanlevel50.design': {royal:'Fly Love',zeus:'Zeus',ornen:'Örnen',lejon:'Lejonkungen'},
    // Guardian Emblem. Praktsteget ar familjens ENDA katalogingang — sprak, namn och egen text ar
    // panelval, eftersom ett emblem alltid ser likadant ut och bara bar olika mycket guld. Matten
    // star i GE_MATT nedan, inte har, sa etiketten och mattet aldrig kan glida isar utan att ett
    // prov ser det. Namnen ar desamma som STEG-registret i guardian-emblem-fas.js bar.
    'guardianemblem.matt': GE_MATT,
    'guardianemblem.step': {1:'Ram',2:'Hjort',3:'Krona',4:'Kungakrona'},
    'guardianemblem.model': {classic:'Guld',sapphire:'Blå kristall',emerald:'Grön aura'},
    'battlemvp.celebration': {'gold-ribbon':{photo:{left:24,top:28.8,width:53.3,height:53.3},label:'Guldkrona',accent:'#eec875',asset:'gold-ribbon.png',width:280,duration:10,raster:true},'lion-clash':{photo:{left:29.7,top:31.5,width:40.6,height:40.6},label:'Lejonstriden',accent:'#eec875',asset:'lion-clash.png',width:320,duration:10,bespoke:'lion-clash'},
'ram-royal':{label:'Kunglig',accent:'#ffd76a',asset:'ram/royal-a.webp',width:400,duration:10,bespoke:'rambild',modell:'royal',ramar:{a:'Lejon',b:'Krona',c:'Två lejon',d:'Spira'}},
'ram-inferno':{label:'Inferno',accent:'#ff8a3c',asset:'ram/inferno-a.webp',width:400,duration:10,bespoke:'rambild',modell:'inferno',ramar:{a:'Fenix',b:'Drake',c:'Horn',d:'Eldsvärd'}},
'ram-ice':{label:'Is',accent:'#8fd8ff',asset:'ram/ice-a.webp',width:400,duration:10,bespoke:'rambild',modell:'ice',ramar:{a:'Snöuggla',b:'Isdrake',c:'Snöflinga',d:'Issvärd'}},
'ram-cyber':{label:'Cyber',accent:'#5cf0ff',asset:'ram/cyber-a.webp',width:400,duration:10,bespoke:'rambild',modell:'cyber',ramar:{a:'Neonvingar',b:'Panter',c:'Sexkant',d:'Ljusspår'}},
'ram-storm':{label:'Storm',accent:'#6fb6ff',asset:'ram/storm-a.webp',width:400,duration:10,bespoke:'rambild',modell:'storm',ramar:{a:'Örn',b:'Varg',c:'Sköld',d:'Hammare'}},
'ram-aurora':{label:'Aurora',accent:'#6ff0d0',asset:'ram/aurora-a.webp',width:400,duration:10,bespoke:'rambild',modell:'aurora',ramar:{a:'Fenix',b:'Hjort',c:'Måne',d:'Kristallvinge'}},
'ram-samurai':{label:'Samuraj',accent:'#ff6a4d',asset:'ram/samurai-a.webp',width:400,duration:10,bespoke:'rambild',modell:'samurai',ramar:{a:'Hjälm',b:'Drake',c:'Svärd',d:'Katana'}},coronation:{photo:{left:24.085,top:28.305,width:51.83,height:47.05},label:'Kröningen',accent:'#f5ce70'},wings:{photo:{left:21.93,top:20.815,width:56.14,height:54.23},label:'Vingar',accent:'#cbb4ff'},portal:{photo:{left:24.32,top:20.5,width:51.36,height:49.6},label:'Energiportalen',accent:'#67eff0'},rosegold:{photo:{left:12.44,top:10.29,width:74.16,height:67.94},label:'Roséguld',accent:'#efb6ae'},pearl:{photo:{left:17.705,top:14.75,width:64.59,height:61.4},label:'Pärlvingar',accent:'#f2dcdb'},moon:{photo:{left:16.905,top:13.395,width:72.57,height:65.39},label:'Lavendelmåne',accent:'#c4b4ff'}},
    'battlemvp.style': {inferno:'#ff8b16',royal:'#ff8b16',ice:'#52d9ff',cyber:'#cb46ff',storm:'#6d7bff',aurora:'#4fd8c4',samurai:'#ff3355','royal-purple':'#f5cf6b','neon-cyber':'#3ff5ff','diamond-elite':'#e8edf3'},
    'glovesnipe.pack': {koiPearl:['Tjej','#3ecdd6','#e8c37a','ice','koi'],masquerade:['Tjej','#7a1128','#d4af37','fire','masquerade'],pinkPrincess:['Tjej','#ff4fd8','#ffd1f3','neon','luxury'],royalRuby:['Tjej','#c1122f','#f5c96b','fire','luxury'],cloudFox:['Tjej','#f5b942','#7fd8ff','impact','luxury'],neonMiami:['Tjej','#ff3fb4','#3ff4ff','neon','luxury','helbild'],samuraiStorm:['Tjej','#d0102a','#ff9fc0','fire','luxury','helbild'],streetArt:['Tjej','#ff2fb4','#ffd23f','neon','luxury','helbild'],iceFrost:['Tjej','#3fc8ff','#e8f8ff','ice','luxury','helbild'],jungleSpirit:['Tjej','#2fbf5a','#ffc94a','impact','luxury','helbild'],goldenHoliday:['Tjej','#d4202c','#ffd36a','fire','luxury','helbild'],goldenCrown:['Tjej','#f5c04a','#2a2118','impact','luxury','helbild']},
    'glovesnipe.detail': {koiPearl:['Koilagunen','🐟','KOI-ATTACK'],masquerade:['Maskeradbalen','🎭','MASKERAD ATTACK'],pinkPrincess:['Rosa prinsessa','💎','PRINSESSATTACK'],royalRuby:['Kunglig rubin','👑','KUNGLIG ATTACK'],cloudFox:['Molnräven','🦊','RÄVATTACK'],neonMiami:['Neon Miami','🌴','MIAMI-ATTACK'],samuraiStorm:['Samurajstorm','🌸','SAMURAJATTACK'],streetArt:['Gatukonst','🎨','GRAFFITIATTACK'],iceFrost:['Isfrost','❄️','FROSTATTACK'],jungleSpirit:['Djungelanden','🐯','DJUNGELVRÅL'],goldenHoliday:['Gyllene helg','🎁','GÅVOSMÄLL'],goldenCrown:['Guldkronan','👑','KRONATTACK']},
    // Gift Jar. Till skillnad fran temaregistren ovan bar varje modell bade farg OCH symbol:
    // burken ritas ur dem — accent ar glaset, light ar innehallet, symbol ar markningen.
    'giftjar.model': {
      lion:{label:'Kungligt lejon',accent:'#f4c971',light:'#fff0a8',symbol:'♛'},
      dragon:{label:'Glöddraken',accent:'#ff9c58',light:'#ffd896',symbol:'◆'},
      phoenix:{label:'Stigande fenix',accent:'#ffc4a1',light:'#ffe1ba',symbol:'✦'},
      panther:{label:'Midnattspantern',accent:'#a0f2d1',light:'#dcfbff',symbol:'◆'},
      peacock:{label:'Safirpåfågeln',accent:'#8fdded',light:'#f4cb7e',symbol:'✦'}
    },
    // The frame tables. media.js reads these back through VyraWidgets.variants() for rendering —
    // they are geometry as much as colour, and one copy is the whole point.
    'topstreak.frame': {'amethyst-heart':{label:'Ametisthjärta',accent:'#c07bff',aspect:0.9143,circle:{left:28.9,top:27.65,width:42.19,height:36.38},plate:{left:16.57,top:70.15,width:66.58,height:16.58}},'crystal-spire':{label:'Kristallspira',accent:'#b083ff',aspect:0.7871,circle:{left:28.13,top:32.66,width:43.43,height:33.73},plate:{left:12.81,top:72.71,width:77.11,height:14.87}},'gold-wings':{label:'Guldvingar',accent:'#ffc13b',aspect:0.8717,circle:{left:28.85,top:27.29,width:42.3,height:35.73},plate:{left:16.66,top:70.03,width:66.97,height:15.86}},'rose-heart':{label:'Roshjärta',accent:'#ff8fc8',aspect:0.8947,circle:{left:30.68,top:22.04,width:39.81,height:39.33},plate:{left:23.29,top:70.2,width:53.12,height:15.92}},'luna-stars':{label:'Månstjärnor',accent:'#ffd57f',aspect:0.7673,circle:{left:25.27,top:25.97,width:50.13,height:36.54},plate:{left:19.89,top:68.68,width:61.88,height:14.82}},'crystal-tiara':{label:'Kristalltiara',accent:'#b083ff',aspect:0.899,circle:{left:29.56,top:27.64,width:41.18,height:37.99},plate:{left:20.32,top:71.36,width:59.07,height:14.8}},'violet-wings':{label:'Violetta vingar',accent:'#a866ff',aspect:0.9644,circle:{left:29.18,top:24.79,width:41.93,height:38.37},plate:{left:15.87,top:67.95,width:68.25,height:17.26}},'star-crown':{label:'Stjärnkrona',accent:'#e8c25a',aspect:0.8042,circle:{left:26.18,top:26.88,width:47.31,height:38.05},plate:{left:15.7,top:70.49,width:71.57,height:15.11}}},
    'battlemvp.frame': {'gold-crown':{label:'Guldkronan',accent:'#ffc13b',aspect:0.8906,circle:{left:23.98,top:22.92,width:53.8,height:47.92},plate:{left:20.44,top:80.83,width:60.58,height:13.33}},'royal-ribbon':{label:'Kungligt band',accent:'#e8c25a',aspect:0.8125,circle:{left:18.74,top:23.04,width:62.51,height:50.79},plate:{left:15.16,top:80.52,width:70.0,height:12.92}},'laurel-star':{label:'Lagerstjärna',accent:'#ffd166',aspect:0.8229,circle:{left:17.63,top:20.24,width:63.47,height:52.23},plate:{left:13.29,top:83.1,width:73.42,height:12.71}},'dark-wings':{label:'Mörka vingar',accent:'#c9d2e0',aspect:0.9728,circle:{left:21.97,top:22.46,width:55.51,height:54.0},plate:{left:17.21,top:81.66,width:66.15,height:14.13}},'dragon-fire':{label:'Drakeld',accent:'#ff5230',aspect:0.8639,circle:{left:16.19,top:15.56,width:65.79,height:56.84},plate:{left:13.48,top:78.66,width:73.94,height:15.71}},'nautical-helm':{label:'Skeppsratten',accent:'#d9a05b',aspect:0.8717,circle:{left:20.01,top:16.92,width:59.68,height:52.02},plate:{left:16.76,top:80.37,width:66.79,height:14.66}},'shadow-star':{label:'Skuggstjärna',accent:'#e8b64d',aspect:0.9124,circle:{left:19.96,top:12.56,width:60.38,height:55.1},plate:{left:15.7,top:80.56,width:68.61,height:11.75}}}
  };

  // Tables are the production source; nothing registers them from outside, so create() works the
  // moment this file has loaded. media.js reads them back through variants() for rendering.
  // Frozen at load and handed out as a copy: media.js reads these back for rendering, and a caller
  // that mutated what it got would be editing the production source of every future widget.
  // The catalog and the renderer disagreed on the name for the same goal: the renderer defaults to
  // followers, the catalog snapshot said follows. follows is canonical; followers is accepted as a
  // legacy alias and normalised, so one variant can never produce two standalone instances with two
  // different links. Exported because whatever reads a saved widget later — the goal runtime — has
  // to agree with the catalog about what it means.
  // diamonds tillkom 2026-09-07 (#367): motorn matade redan metriken, men ingen widget kunde
  // valja den. Andras den har raden maste server/goal-metrics.js andras i SAMMA commit —
  // tests/goal-metric-parity.test.js ar det som gor det omojligt att glomma.
  const GOAL_KINDS = { follows: 'follows', followers: 'follows', likes: 'likes', diamonds: 'diamonds' };
  function goalKind(value) {
    const raw = value === undefined || value === null || value === '' ? 'follows' : String(value);
    const canonical = GOAL_KINDS[raw];
    if (!canonical) {
      throw new Error('Okänd måltyp "' + raw + '" — giltiga: ' + Object.keys(GOAL_KINDS).join(', '));
    }
    return canonical;
  }

  const deepFreeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.keys(value).forEach(k => deepFreeze(value[k]));
    }
    return value;
  };
  Object.keys(TABLES).forEach(name => deepFreeze(TABLES[name]));
  const table = name => TABLES[name] || {};

  // A missing or misspelled variant must never quietly resolve to another design — an unknown theme
  // that fell through to undefined would build a widget with no accent, and an unknown frame would
  // build one with no artwork. Both look like a rendering bug rather than a typo in a catalog key.
  function pick(name, key, label) {
    const found = table(name)[key];
    if (found === undefined) {
      throw new Error('Okänd ' + (label || 'variant') + ' "' + key + '" — giltiga: ' +
        Object.keys(table(name)).join(', '));
    }
    return found;
  }

  // ---- the defaults -----------------------------------------------------------------------------
  // One builder per catalog family. `v` holds the values resolved from the tables above — the
  // builders never read a table themselves, which keeps the defaults readable next to each other.
  const GOAL_MOTION_MATT = {
    circle: { x: 70, y: 120, width: 360 },
    landscape: { x: 16, y: 120, width: 400 },
    portrait: { x: 151, y: 30, width: 130 },
  };

  // SPELLAYOUT (2026-10-15). Ett tema = en hel scen: kameraram överst, spelram under, bakgrund
  // nederst, och i kameraytan topplistan (likes → coins → poäng), Top Gifter och följarmålet, plus
  // Gift Campaign under spelet. Varje del är en egen widget så att den kan döljas och flyttas för
  // sig. Delarna som har data bygger på de befintliga familjerna (samma typ, samma livevägar) och
  // bär `spelTema` + `spelDel`; spellayout.js ritar dem i temats konst. Ramarna och bakgrunden är
  // en egen typ, templateSpelram, eftersom ingen befintlig widget ritar en ren bildram.
  //
  // Placeringarna är uppmätta ur temats scen-referens (941 × 1671) omräknad till duken 432 × 768.
  // Lager: bakgrund 1 längst bak, ramarna 2, allt med data 6 — ramen får aldrig täcka ett namn.
  const SPEL_DELAR = {
    bakgrund:  { type: 'templateSpelram', x: 0, y: 0, width: 432, layer: 1, title: 'Bakgrund' },
    kameraram: { type: 'templateSpelram', x: 0, y: 0, width: 432, layer: 2, title: 'Kameraram' },
    spelram:   { type: 'templateSpelram', x: 0, y: 236, width: 432, layer: 2, title: 'Spelram' },
    lista:     { type: 'templateTopLike', x: 10, y: 16, width: 136, layer: 6, title: 'Topplista',
                 templateTitle: 'FLEST HJÄRTAN', likeCount: 5, useLiveData: true, rankingCycle: true,
                 cycleLikes: true, cycleCoins: true, cyclePoints: true, cycleSeconds: 6 },
    gifter:    { type: 'templateTopGift', x: 312, y: 34, width: 110, layer: 6, title: 'Toppgivare',
                 templateTitle: 'TOPPGIVARE', theme: 'royal', dataName: '@StreamQueen', dataValue: '44 999' },
    mal:       { type: 'templateSocialGoal', x: 0, y: 214, width: 432, layer: 6, title: 'Följarmål',
                 goalKind: 'follows', goalTitle: 'FÖLJARE', goalCurrent: 0, goalTarget: 1000, goalNyLive: 'fortsatt' },
    kampanj4:  { type: 'templateGiftCampaign', x: 36, y: 492, width: 360, layer: 6, title: 'Gåvokampanj',
                 templateTitle: 'GÅVOKAMPANJ', giftCount: 4 },
    kampanj6:  { type: 'templateGiftCampaign', x: 16, y: 496, width: 400, layer: 6, title: 'Gåvokampanj',
                 templateTitle: 'GÅVOKAMPANJ', giftCount: 6 }
  };

  const TEMA_DELAR = {
    topplista: { type: 'templateTopLike', x: 28, y: 94, width: 173, title: 'Topplista · Grekisk neon', templateTitle: 'FLEST HJÄRTAN',
      likeCount: 3, likePosition: 'left', accent: '#ffae14', layer: 3, rankingCycle: true, cycleLikes: true, cycleCoins: true, cyclePoints: false, cycleSeconds: 15 },
    toppgava: { type: 'templateTopGift', x: 262, y: 112, width: 134, title: 'Top Gift · Grekisk neon', templateTitle: 'TOPPGIVARE',
      dataName: '@StreamQueen', dataValue: '44 999', accent: '#ffae14', layer: 3 },
    streak: { type: 'templateTopStreak', x: 262, y: 292, width: 134, title: 'Toppcombo · Grekisk neon', templateTitle: 'TOPPCOMBO',
      dataName: '@StreamQueen', dataValue: 18, accent: '#2fa2ff', layer: 3 },
    mvp: { type: 'templateBattleMvp', x: 259, y: 470, width: 140, title: 'MVP · Grekisk neon', mvpLabel: 'MVP', mvpName: 'TestAlpha', mvpScore: 1500,
      mvpShowLabel: true, mvpShowName: true, mvpShowCoins: false, mvpColor: '#ffae14', mvpColor2: '#ffffff', mvpDuration: 5.5, layer: 4 },
    fyrverkeri: { type: 'templateGiftFireworks', x: 0, y: 0, width: 432, title: 'Gåvofyrverkeri · Grekisk neon', fwTheme: 'raketer', fwMin: 1, layer: 5 },
    fontan: { type: 'templateLikeFountain', x: 0, y: 480, width: 432, title: 'Hjärtfontän · Grekisk neon', layer: 1 }
  };
  // Kungligt blå: samma delar och platser, utom det här. Ramarna är större, så Top Gift och Top Streak ligger högre och MVP lägre.
  const KUNG_DELAR = {
    topplista: { accent: '#e2ab3a' }, toppgava: { y: 96, accent: '#e2ab3a' }, streak: { y: 262, accent: '#e2ab3a' },
    mvp: { y: 498, mvpColor: '#e2ab3a' }, fyrverkeri: {}, fontan: {}
  };
  const BUILD = {
    'video': v => ({ type: 'video', x: 40, y: 180, title: v.title, value: v.value, src: v.src }),
    'spellayout': v => {
      const del = SPEL_DELAR[v.del];
      // Listan och Top Gifter får temats bredd; Top Gifter ligger kvar mot kamerans högerkant.
      const matt = v.del === 'lista' ? { width: v.storlek.lista }
        : v.del === 'gifter' ? { width: v.storlek.gifter, x: 422 - v.storlek.gifter }
        : v.del === 'mal' && v.storlek.mal < 432 ? { width: v.storlek.mal, x: Math.round((432 - v.storlek.mal) / 2), y: 230 - 22 } : {};
      // Titeln bär temat, så lagerlistan säger vilken scen en del hör till.
      return Object.assign({}, del, matt, { title: v.label + ' · ' + del.title, spelTema: v.tema,
        spelDel: v.del.startsWith('kampanj') ? 'kampanj' : v.del });
    },

    'topgift': () => ({
      type: 'templateTopGift', x: 70, y: 180, width: 280, title: 'VYRA Toppgåva', value: '',
      dataName: '@StreamQueen', dataValue: '44 999', accent: '#ff9d28', dataColor: '#ffffff',
      valueColor: '#ff9d28', dataSize: 18, showDataValue: true
    }),
    // Falt for falt det som premium-final.js:s knapp byggde for hand. Avviker nagot har byter
    // varje befintlig anvandare utseende nasta gang de lagger till en design, sa det finns ett
    // test som jamfor mot den gamla formen.
    'lastx.design': v => ({
      // INOM DUKEN (F02, 2026-10-18): de fem aldre designerna var 500 breda pa x 100 i en 432-duk.
      // 432 pa x 0 ar exakt vad passaInNya (widget-grans.js) redan gav dem i editorn - nu far aven
      // forhandsbilden och den fristaende lanken samma matt.
      type: 'templateLastX', x: ['crownBanner','royalAmethyst','iceKing','neonCyber','dragonFlame','angelGold'].includes(v.design) ? 16 : 0, y: 80,
      width: ['crownBanner','royalAmethyst','iceKing','neonCyber','dragonFlame','angelGold'].includes(v.design) ? 400 : 432,
      title: 'Senaste händelsen',
      lastXType: 'all', lastXDesign: v.design, lastXEntrance: 'slide-left', followDuration: 5
    }),
    // Text har egen bredd och en starttext; bild och video delar allt utom hojden. Formen ar
    // hamtad falt for falt fran custom-widgets.js sa befintliga anvandare far samma sak.
    'custom.kind': v => Object.assign(
      // Textraden (David 2026-11-07, playgroundens text.html): Överst över dukens bredd med 2,5 %
      // marginal (x 11, bredd 410 i 432-duken, F02), 40 hög (handtagens minsta höjd), rubrik och meddelande, Broadcast och Normal.
      { type: v.type, x: v.kind === 'text' ? 11 : 60, y: v.kind === 'text' ? 91 : 120 },
      v.kind === 'text' ? { width: 410, height: 40, textFontSize: 15, textLabel: 'VÄLKOMMEN',
                            customText: 'Välkommen till liven! Följ och bli en del av teamet · Tack för alla gåvor!',
                            textStyle: 'broadcast', textSpeed: 'normal' }
                        : { width: 300, height: v.kind === 'video' ? 450 : 300 }
    ),
    'giftfireworks.motion': v => ({
      // y 950 lag helt nedanfor 768-duken och x 80 + 360 gick 8 px forbi hogerkanten (F02). Samma
      // start som temanycklarna nedan: centrerad, 36 px pa var sida.
      type: 'templateGiftFireworks', x: 36, y: 120, width: 360, title: 'Gåvofyrverkeri',
      fwMotion: v.motion, fwMin: 1, fwSpeed: 0.6, fwDuration: 5, fwGiftSize: 110,
      fwExplosion: 100, fwDensity: 70, fwColor: '#ff4fa3', fwColor2: '#ffd45b', fwSound: true
    }),
    // HELA FYRVERKERIET PÅ DUKEN (2026-09-26). 540 px bredd i en 432 px duk gick inte att dra i
    // sidled så länge widget-grans.js krävde att hela widgeten rymdes. 360 bred ger 300 hög
    // (samma 6:5 som motorn ritar i), centrerad med 36 px på var sida - en bra START; sedan
    // 2026-09-26 får användaren göra den större och dra den delvis utanför.
    'giftfireworks.theme': v => ({
      type: 'templateGiftFireworks', x: 36, y: 120, width: 360, title: 'Gåvofyrverkeri · '+v.label,
      fwTheme: v.theme, fwMotion: v.motion, fwMin: 1, fwSpeed: 0.6, fwDuration: 5, fwGiftSize: 110,
      fwExplosion: 100, fwDensity: 70, fwColor: v.primary, fwColor2: v.secondary, fwSound: true,
      ...(v.theme==='supernova'?{fwNovaStyle:'classic'}:{})
    }),
    // NOVEMBER-FYRVERKERIET (2026-11-12): en EGEN design bredvid Supernova, inte en ersättare. Den ritas av
    // en inbäddad sida (assets/gift-fireworks-november/) med egna fasta färger och utan namn, så den ärver
    // inget färgschema och har inga färg-, typsnitts- eller palettfält. Temat står med flit INTE i
    // tabellen 'giftfireworks.theme': de sex där är duksteman med gemensam panel och gemensam motor.
    // Stående ruta 360 x 640 som animationen; y 64 centrerar den i 768-duken.
    'giftfireworks.november': () => ({
      type: 'templateGiftFireworks', x: 36, y: 64, width: 360, title: 'Gåvofyrverkeri · November',
      fwTheme: 'november', fwNovaStyle: 'classic', fwMin: 1, fwSound: true
    }),
    // GÅVORAKETERNA (2026-12-08): gåvan själv är raketen, och efter smällen blir glittret avsändarens
    // profilbild med namnet under. Inbäddad sida (assets/gift-fireworks-raketer/) som November, och av
    // samma skäl inte i 'giftfireworks.theme'. Stående ruta 360 x 640 som animationen.
    // TEMAT GREKISK NEON (2026-12-24, vyra-tema-neon.js): sex widgetar med samma utseende. Vanliga typer med
    // vyraTema; läggs in tillsammans från "Färdigt upplägg" (vyra-upplagg.js), på de platser David godkänt.
    'tema.grekisk': v => Object.assign({}, TEMA_DELAR[v.del], { vyraTema: 'grekisk' }),
    'tema.kung': v => Object.assign({}, TEMA_DELAR[v.del], KUNG_DELAR[v.del], { title: TEMA_DELAR[v.del].title.replace('Grekisk neon', 'Kungligt blå'), vyraTema: 'kung' }),
    'giftfireworks.raketer': () => ({
      type: 'templateGiftFireworks', x: 36, y: 64, width: 360, title: 'Gåvofyrverkeri · Gåvoraketer',
      fwTheme: 'raketer', fwMin: 1
    }),
    // Gift Bubbles - systerwidget. En design; storleken foljer combo + gbSize-valjaren.
    'giftbubbles': () => ({
      type: 'templateGiftBubbles', x: 36, y: 120, width: 320, title: 'Gåvobubblor',
      gbSize: 'm', gbMin: 1, gbGiftIn: true, gbHearts: true, gbShowCombo: true, gbDuration: 5
    }),
    // Playground-widgetar (2026-10): Top Gifter Podium, Top Streak Flip och Goal Pro. Egen renderare i
    // playground-widgets.js; designval och färger ligger i pg-objektet och fylls från standardvärdena där.
    // Med modell i nyckeln forvaljs den i pg (samma falt som Anpassa skriver); utan modell ar
    // widgeten exakt den gamla — pg tomt, titeln utan tillagg.
    'pgpodium': v => ({ type: 'templatePgPodium', x: 26, y: 90, width: 380, title: v.frame ? 'Givarpallen · ' + v.frame.label : 'Givarpallen', pg: v.frame ? { frameImg: v.frameId } : {} }),
    'pgstreak': v => ({ type: 'templatePgStreak', x: 66, y: 90, width: 300, title: v.model ? 'Toppcombo · vändkort · ' + v.model.label : 'Toppcombo · vändkort', pg: v.model ? { x: { model: v.modelId } } : {} }),
    'pggoal': v => ({ type: 'templatePgGoal', x: 26, y: 90, width: 380, title: v.design ? 'Mål Pro · ' + v.design.label : 'Mål Pro', pg: v.design ? { x: { design: v.designId } } : {} }),
    // Heart Fireworks - modell 2. Skotten formar hjartan; guldskott vid hogre combo.
    'heartfireworks': () => ({
      type: 'templateHeartFireworks', x: 36, y: 120, width: 320, title: 'Hjärtfyrverkeri',
      hfMin: 1, hfGold: true, hfShowCombo: true, hfDuration: 6
    }),
    // Boxgame-klocka (boxgame-klocka.js): rondtimer, 5 minuter, står still tills streamern startar.
    'boxgame': () => ({
      type: 'templateBoxgameClock', x: 40, y: 60, width: 340, title: 'Boxgame-klocka',
      boxMinuter: 5, boxKvarMs: 300000, boxKor: false, boxSlut: 0, boxRond: 1,
      boxVolym: 70, boxRost: true, boxRostFran: 10, boxKlocka: true, boxVisaKlocka: true, boxAlertSkala: 100
    }),
    // Gåvotimer (gavotimer.js): nedräkning som gåvor förlänger. Står still tills streamern startar.
    'gavotimer': v => ({
      type: 'templateGiftTimer', x: 66, y: 60, width: 300, title: 'Gåvotimer · ' + v.label,
      gtModell: v.modell, gtFarg: '', gtStartMin: 60, gtSekPerMynt: 1, gtMaxTim: 0,
      gtAktiv: false, gtKor: false, gtSlut: 0, gtKvarMs: 0, gtTillagtMs: 0, gtBasEpok: null, gtBasMynt: 0, gtAnkare: 0
    }),
    // Namnskylt (namnskylt.js): en skylt när någon kommer in. Vanliga tittare är av från början.
    'namnskylt': () => ({
      type: 'templateNameplate', x: 22, y: 354, width: 330, title: 'Namnskylt',
      nspSuperfan: true, nspPren: true, nspMod: true, nspFan: true, nspAlla: false,
      nspSekunder: 5, nspPaus: '30', nspText: '', nspEffekter: true
    }),
    // Matchpoäng (battle-poang.js): din poäng, tiden och motståndarens poäng på en rad. Syns i OBS bara under en match.
    'matchpoang': () => ({
      type: 'templateBattleScore', x: 66, y: 60, width: 300, title: 'Matchpoäng',
      bpfVisa: 'bada', bpfTidStil: 'mork', bpfVi: '', bpfDe: '', bpfTid: ''
    }),
    // Lagtavla (lagtavla.js): matchens ställning som en tv-tavla, 1 mot 1 och 2 mot 2. Syns i OBS bara under en match.
    'lagtavla': () => ({
      type: 'templateTeamScore', x: 16, y: 60, width: 400, title: 'Lagtavla',
      ltVisa: 'bada', ltBilder: true, ltBakgrund: true, ltVi: '', ltDe: ''
    }),
    // LED-kameraram (ledram.js): ram runt kameran med rörligt ljus och streamerns namn. Mitten är genomskinlig.
    'ledram': () => ({
      type: 'templateLedFrame', x: 16, y: 40, width: 400, title: 'LED-kameraram',
      lrModell: 'cyber', lrNamn: '', lrStil: 'guld', lrFarg: 'ram', lrF1: '', lrF2: '', lrLjus: 'varv'
    }),
    // Bertil paket (bertil-paket.js): gåvoscen över hela duken (432 × 768). Davids förval (2026-11-02):
    // Munk kastar ägg, Mishka Bear glass, Twinkling Star vattenmelon och Corgi allt på en gång. Id:n
    // uppmätta i inspelade sändningar (Mishka Bear och Twinkling Star finns i flera versioner); Munk
    // träffar på namnet. Streamern kan byta eller ta bort varje val i panelen.
    'bertilpaket': () => ({
      type: 'templateBertilPaket', x: 0, y: 0, width: 432, title: 'Bertil paket',
      bpRost: 'en', bpVolym: 65, bpPausad: false, bpGavor: {
        egg: [{ name: 'Munk', giftId: '', giftIds: [], alias: ['Doughnut', 'Donut'], image: 'assets/gifts/events/7422_Doughnut.png' }],
        icecream: [{ name: 'Mishka Bear', giftId: '', giftIds: ['5465', '5486', '5566', '7264'], alias: [], image: 'assets/gifts/events/7489_Mishka_Bear.png' }],
        melon: [{ name: 'Twinkling Star', giftId: '', giftIds: ['13453', '14242'], alias: [], image: 'assets/gifts/events/7568_Twinkling_Star.png' }],
        finale: [{ name: 'Corgi', giftId: '6267', giftIds: [], alias: [], image: 'assets/gifts/events/7670_Corgi.png' }]
      }
    }),
    // Chattavatar (chattavatar.js): streamerns avatar, styrd från chatten. 72 bred i duken = 180 px i en
    // 1080 bred OBS-bild, samma storlek som paketets fristående källa. Till höger, där TikTok-chatten
    // inte ligger. Moderatorstyrd från början; hälsning och tack är påslagna.
    // Varje avatar är en EGEN widget i katalogen (David 2026-11-08: "jag vill varje avatar ska vara för
    // sig själv") — catalog:vyrapaket:chattavatar är avatar 1, …:chattavatar:2 avatar 2 (helkropp),
    // …:chattavatar:3 avatar 3 (flanell), …:chattavatar:4 avatar 4 (svart klänning), …:chattavatar:5 avatar 5 (hörlurar). Avataren bärs av caModell (chattavatar.js MODELLER) och väljs
    // inte i panelen.
    'chattavatar': v => ({
      type: 'templateChatAvatar', x: 350, y: 400, width: 72, title: 'Chattavatar',
      caPublik: 'mod', caHalsa: true, caTacka: true,
      ...(v && v.modell === 'nr2' ? { title: 'Chattavatar 2 · helkropp', caModell: 'nr2' } : {}),
      ...(v && v.modell === 'nr3' ? { title: 'Chattavatar 3 · flanell', caModell: 'nr3' } : {}),
      ...(v && v.modell === 'nr4' ? { title: 'Chattavatar 4 · svart klänning', caModell: 'nr4' } : {}),
      ...(v && v.modell === 'nr5' ? { title: 'Chattavatar 5 · hörlurar', caModell: 'nr5' } : {})
    }),
    // Viewer Showcase (viewer-showcase.js, David 2026-11-07): streamern eller en moderator väljer en tittare
    // som lyfts fram i 8 sekunder. 300 bred, centrerad i den 432 breda duken, i övre tredjedelen.
    // Energimätaren (energimatare.js, David 2026-11-07): fylls av tittarna, töms över tid. 270 bred
    // liggande, centrerad i den 432 breda duken, högt upp där TikToks egna knappar inte ligger.
    // Ordjakten (ordjakten.js, David 2026-11-07): chatten gissar det blandade ordet. 300 bred, centrerad.
    // Quiz (quiz.js, David 2026-11-07): chatten svarar A, B eller C. Gratis anmälan, inga priser.
    'quiz': v => ({
      type: 'templateQuiz', x: 66, y: 110, width: 300, title: 'Quiz · ' + v.label,
      qzDesign: v.design, qzRubrik: 'QUIZ', qzPaket: 'allman', qzEgna: '', qzTid: 20, qzPaus: 6, qzPoang: 100, qzRundor: 3, qzPerRunda: 5, qzAuto: true
    }),
    'ordjakten': () => ({
      type: 'templateWordHunt', x: 66, y: 120, width: 300, title: 'Ordjakten',
      ojRubrik: 'ORDJAKTEN', ojOrd: '', ojBaraEgna: false, ojPoang: 100, ojPaus: 8, ojTopp: 3, ojMatch: 10
    }),
    // Kulrace (kulrace.js, David 2026-12-08): chatten skriver !med och tävlar med sina profilbilder. 300 bred och
    // 533 hög (banan är 9:16), centrerad i den 432 breda duken med botten ovanför TikToks chattfält.
    'kulrace': () => ({
      type: 'templateMarbleRace', x: 66, y: 40, width: 300, title: 'Kulrace',
      krRubrik: 'KULRACE', krAnmalan: 30, krPaus: 12, krAuto: true, krLikes: true, krGavor: true
    }),
    // Dragkamp (dragkamp.js, David 2026-12-08): två lag drar i ett rep, chatten väljer lag med 1 eller 2. 400 bred och
    // 422 hög (tavlan är 720 × 760), centrerad i den 432 breda duken, under TikToks övre rad och ovanför chattfältet.
    'dragkamp': () => ({
      type: 'templateTugOfWar', x: 16, y: 110, width: 400, title: 'Dragkamp',
      dkRubrik: 'DRAGKAMP', dkNamn1: 'Röda', dkNamn2: 'Blå', dkFarg1: '#ff5a4e', dkFarg2: '#3fa7ff',
      dkAnmalan: 20, dkLangd: 60, dkPaus: 12, dkAuto: true, dkLikes: true, dkGavor: true
    }),
    // Fiska (fiska.js, David 2026-12-08): chatten skriver !fiska och fiskar i en sjö i skymningen. 400 bred och 520 hög,
    // en pixel i widgeten per pixel i världen, under TikToks övre rad i den 432 breda duken.
    'fiska': () => ({
      type: 'templateFishing', x: 16, y: 96, width: 400, title: 'Fiska',
      fsRubrik: 'FISKA', fsVila: 30, fsNappMin: 4, fsNappMax: 8, fsLikes: true, fsGavor: true, fsOppen: true, fsTavling: 5, fsStor: true, fsKvallens: true,
      fsFro: 'kväll-1', fsNollAt: 0, fsInstAt: 0, fsOppenAt: 0
    }),
    // Ringkungen (ringkung.js, David 2026-12-10): tittarna boxas om tronen, !med tjej / !med kille ställer dem i kö.
    // 360 bred och 547 hög (arenan är 540 × 820), under TikToks övre rad i den 432 breda duken.
    'ringkung': () => ({
      type: 'templateBoxingRing', x: 36, y: 92, width: 360, title: 'Ringkungen',
      rkRubrik: 'RINGKUNGEN', rkLage: 'en', rkLangd: 30, rkAuto: true, rkLikes: true, rkGavor: true,
      rkGrans1: 5, rkGrans2: 99, rkGrans3: 300, rkGrans4: 1000, rkRonder: 3, rkRevansch: true, rkPublik: true
    }),
    'energi': v => ({
      type: 'templateEnergyBar', x: 81, y: 60, width: 270, title: 'Energimätare · ' + v.label,
      emModell: v.modell, emRiktning: 'liggande', emNamn: 'LIVE-ENERGI', emFarg: '#74ddb5',
      emStart: 50, emLikes: 1, emGavor: 0.5, emDelning: 5, emFoljare: 5, emChatt: 0, emChattPaus: 10, emTomning: 6,
      emNivaer: true, emSvarare: 15, emBoss: true
    }),
    'viewershowcase': v => ({
      type: 'templateViewerShowcase', x: 66, y: 110, width: 300, title: 'Tittarfokus · ' + v.label,
      vsDesign: v.design, vsRubrik: 'VÄLKOMMEN', vsMeddelande: 'Kul att du är här!', vsSek: 8
    }),
    // Hjärtan & moln (hjartmoln.js): en transparent 9:16-effekt över hela duken (432 × 768) som
    // spelas vid likes tills streamern väljer annat. Profilhjärtan har porträttlagret påslaget.
    'heartcloud': v => ({
      type: 'templateHeartCloud', x: 0, y: 0, width: 432, title: 'Hjärtan & moln · ' + v.label,
      hmVariant: v.variant, hmLage: 'likes', hmMinLikes: 1, hmHall: 8, hmProfiler: v.variant === 'profilhjartan',
      hmOpacitet: 100, hmHastighet: 1, hmSpegla: false
    }),
    // Social-alert (social-alert.js): växlar mellan streamerns sociala konton. Två designer.
    'socialalert': v => ({
      type: 'templateSocialAlert', x: 40, y: 80, width: 260, title: 'Sociala konton',
      saDesign: v.design, saSekunder: 5, saRotera: true, saStart: 0, saIndex: 0,
      saKonton: [
        { id: 'k1', plattform: 'Instagram', namn: '@dittnamn', lank: '', aktiv: true },
        { id: 'k2', plattform: 'TikTok', namn: '@dittnamn', lank: '', aktiv: true },
        { id: 'k3', plattform: 'YouTube', namn: '@dinkanal', lank: '', aktiv: true }
      ]
    }),
    'topgift.premium': v => ({
      type: 'templateTopGift', theme: v.theme, x: 70, y: 140, width: 340, title: 'Toppgivare',
      templateTitle: 'TOPPGIVARE', dataName: '@StreamQueen', dataValue: '44 999',
      accent: '#d9a441', giftSize: 110, dataSize: 20, topGiftFlipSpeed: 1, topGiftGlow: 55,
      // Design 3 (fokus) är ljusblått glas. Färg 2 har inget fält här: standardvärdet ligger i
      // topgift-designer.js, så att royal och neon sparas exakt som knappen byggde dem förut.
      ...(v.theme === 'fokus' ? { accent: '#19d3ff' } : {}),
      // tgdLada: x/y är rutan runt profilsidan (topgift-designer.js, LÅDAN). En sparad widget utan
      // flaggan flyttas en gång när den ritas, så att innehållet står kvar där det stod.
      tgdLada: 1
    }),
    'topstreak.premium': v => ({
      type: 'templateTopStreak', streakTheme: v.theme, x: 65, y: 170, width: 520,
      title: 'Toppcombo', templateTitle: 'TOPPCOMBO', dataName: '@StreamQueen', dataValue: 18,
      accent: v.accent, giftSize: 64, streakSpeed: 1, streakGlow: 50
    }),

    'topstreak': () => ({
      type: 'templateTopStreak', x: 76, y: 180, width: 280, title: 'Toppcombo',
      templateTitle: 'TOPPCOMBO', dataName: '@StreamQueen', dataValue: 18, accent: '#22d3ee',
      dataColor: '#fff', giftSize: 110, streakSpeed: 1, streakGlow: 45
    }),
    'topstreak.theme': v => ({
      type: 'templateTopStreak', streakTheme: v.theme, x: 65, y: 220, width: v.width,
      title: 'Toppcombo', templateTitle: 'TOPPCOMBO', dataName: '@StreamQueen', dataValue: 18,
      accent: v.accent, dataColor: '#fff'
    }),
    // Samma grund som Clean Flip (createCleanStreak i approved-rankings.js): demonamnet MAYA, streak 18,
    // ingen bakgrund. streakDesign väljer renderaren; Design 3 börjar i stilen Is.
    'topstreak.design': v => ({
      type: 'templateTopStreak', streakTheme: 'approved-clean', streakFrame: null, streakDesign: v.n,
      x: 76, y: 180, width: v.design.width, title: v.design.label, templateTitle: 'TOPPCOMBO',
      dataName: 'MAYA', dataValue: 18, showBackground: false, accent: v.design.accent,
      ...(v.n === 1 ? { streakFlipSeconds: 7 } : {}), ...(v.n === 3 ? { streakStil: 'is', accent2: '#1f6bff' } : {})
    }),
    'topstreak.frame': v => ({
      type: 'templateTopStreak', streakFrame: v.frame, x: 65, y: 180, width: 300,
      title: 'Toppcombo', templateTitle: 'TOPPCOMBO', dataName: '@StreamQueen', dataValue: 18,
      accent: v.accent, dataColor: '#fff'
    }),

    // RADDESIGNERNA ÄR 380-390 PX BREDA (ranking-sixpack.css) på en 432 px bred duk. Från x 70/80
    // hamnade plats 5 utanför kanten (uppmätt 2026-10-12, Prism horisontal 420 px från x 80 = 500).
    // De läggs därför nästan kant i kant från början; listorna behåller sitt läge.
    'toplike.theme': v => {
      if (TOPLIKE_PENSION[v.theme]) v = { ...v, theme: TOPLIKE_PENSION[v.theme] };
      const w = {
        type: 'templateTopLike', x: 70, y: 100, width: 220, title: 'Flest hjärtan',
        templateTitle: 'FLEST HJÄRTAN', likeCount: 5, likeTheme: v.theme, likePosition: 'left',
        accent: '#ff4da6'
      };
      // DE FYRA GODKANDA SKINNEN (approved-rankings.js) LASER `skin`, INTE likeTheme. Uppmatt
      // 2026-09-20: via fabriken renderades alla fyra som clean-bar - fyra byte-identiska
      // referensbilder - medan katalogknappen satte skin och lat toplike-design.js:s preset ge
      // layout, ram och bredd. Presetet ags av toplike-design.js (en kalla, en tabell); fabriken
      // garanterar `skin` och delegerar resten dit nar modulen finns - i webblasaren alltid, i
      // nodproven bara nar riggen lagger den pa window.
      if (LIKE_SKINN.has(v.theme)) {
        w.skin = v.theme;
        if (typeof root.applyVyraTopLikeStyle === 'function') root.applyVyraTopLikeStyle(w, v.theme);
      }
      if (RAD_DESIGNER.has(v.theme)) w.x = RAD_X;
      // NEONRAMAR (toplike-ljusring.js): det David valde på lekplatsen 2026-11-10. Rubriken syns, topp 3 på pall.
      if (v.theme === 'ljusring') Object.assign(w, { showTitle: true, templateTitle: 'FLEST HJÄRTAN', likeCount: 3, profileFrame: 'none', x: 40, width: 350,
        tlnLage: NEONRAM_LAGEN.has(v.lage) ? v.lage : 'pall', tlnRam: 'bla', tlnForm: 'rund', tlnLevande: 'ljus', tlnGlans: 'glans', tlnNamnstil: 'skugga' });
      if (v.theme === 'ljusring' && NEONRAM_SIDA[v.lage]) Object.assign(w, NEONRAM_SIDA[v.lage]);
      return w;
    },
    'ranking.theme': v => {
      const pensionerad = v.type === 'templateTopPoints' && TOPPOINTS_PENSION[v.theme];
      if (pensionerad) v = { ...v, theme: pensionerad };
      const w = {
        type: v.type, x: 80, y: 110, width: 300, title: v.label, templateTitle: v.title,
        likeCount: 5, likeTheme: v.theme,
        accent: v.type === 'templateTopCoins' ? '#ffbd32' : '#9b5cff', profileFrame: 'none'
      };
      // TOP COINS V2 (topcoins-v2.js) LASER `topCoinsDesign`/`skin` OCH DESIGNENS EGEN ACCENT.
      // Samma fynd samma dag: halo och signal-orbit blev byte-identiska via fabriken, for
      // renderaren foll tillbaka pa halo utan faltet. createTopCoins satter design, bredd och
      // accent ur VyraTopCoins.designs; fabriken laser samma tabell nar modulen finns.
      if (v.type === 'templateTopCoins' && TOPCOINS_V2.has(v.theme)) {
        const designer = root.VyraTopCoins && root.VyraTopCoins.designs;
        const meta = designer && designer[v.theme];
        Object.assign(w, { topCoinsDesign: v.theme, skin: v.theme, likeCount: 1,
          width: meta && meta.width ? meta.width : 230, useLiveData: true, liveMetric: 'coins' });
        if (meta && meta.accent) w.accent = meta.accent;
        // Top Gift · Design 4: x/y är rutan runt porträttet (topgift-designer.js, LÅDAN).
        if (v.theme === 'signal-orbit') w.tgdLada = 1;
      }
      if (pensionerad) Object.assign(w, { topPointsDesign: v.theme, skin: v.theme });
      if (RAD_DESIGNER.has(v.theme)) w.x = RAD_X;
      return w;
    },

    'heartgoal.theme': v => ({
      type: 'templateHeartGoal', x: 80, y: 120, width: 310, title: 'Heart Me-mål',
      templateTitle: 'HEART ME-MÅL', heartCurrent: 0, heartTarget: 50, heartTheme: v.theme,
      heartColor: v.color, heartTextColor: '#ffffff', heartNumberColor: v.color
    }),
    // De nio goal-motion-designerna (#525) far samma matt har som katalogknappen i goal-motion.js
    // ger dem, sa att forhandsvisningen, den fristaende lanken och "Lagg till" visar samma widget.
    // Alla ryms pa en 432 x 768-duk. Aldre modeller behaller sina matt.
    'socialgoal.kind': v => ({
      type: 'templateSocialGoal', goalKind: v.kind,
      ...(GOAL_MOTION_MATT[v.orientation] && /^(crown|heart|diamond)-(orbit|rail|tower)$/.test(v.model)
        ? GOAL_MOTION_MATT[v.orientation]
        // Liggande 440 pa x 70 gav hogerkant 510 (F02): 432 pa x 0, som passaInNya redan gav.
        : v.orientation === 'portrait' ? { x: 70, y: 120, width: 220 } : { x: 0, y: 120, width: 432 }),
      // Heart Tower 100 px (2026-10-11, Davids ord "smalare på bredden"): likes-tornets konst är 247 px
      // bred av 313 (följar-/diamanttornen 186/192), så vid 130 såg det bredast ut av de tre. Samma
      // tal som DESIGNS i goal-motion.js, så katalogknapp och fabrik ger samma widget.
      ...(v.model === 'heart-tower' ? { width: 100 } : {}),
      title: ({likes:'Hjärtmål',diamonds:'Diamantmål'})[v.kind] || 'Följarmål',
      goalTitle: ({likes:'LIKEMÅL',diamonds:'DIAMANTMÅL'})[v.kind] || 'FÖLJARMÅL',
      goalCurrent: 0, goalTarget: 1000, goalModel: v.model, goalOrientation: v.orientation,
      // Nya följarmål räknar vidare till nästa sändning; hjärtan och diamanter börjar om (2026-12-26).
      ...(v.kind === 'likes' || v.kind === 'diamonds' ? {} : { goalNyLive: 'fortsatt' }),
      goalColor: ({1:'#ff4f9f',2:'#ff82c8',3:'#49c8ff',4:'#4d8dff','pulse-rail':'#b629ff','pulse-tower':'#b629ff','prism-core':'#38d9ff','prism-spine':'#38d9ff','signal-ribbon':'#ff3d91','heart-column':'#ff3d91'})[v.model] || '#b629ff',
      goalColor2: ({1:'#ffb1dc',2:'#9d4dff',3:'#d9f6ff',4:'#67dcff','pulse-rail':'#20d9ff','pulse-tower':'#20d9ff','prism-core':'#8768ff','prism-spine':'#8768ff','signal-ribbon':'#ff765e','heart-column':'#ff765e'})[v.model] || '#20d9ff'
    }),

    'fanlevel.theme': v => ({
      type: 'templateFanLevel', x: 100, y: 80, width: 260, title: 'Ny fannivå',
      fanHeadline: 'NY NIVÅ', fanLevelLabel: 'FANNIVÅ', fanLevel: 12, fanName: 'HeartRiser',
      fanMessage: 'Fan level up!', fanTheme: v.theme, fanColor: v.color, fanLight: v.light,
      // Lådan står absolut på x/y. Utan markeringen mäter guardian-emblem-models.js (migreraPlats)
      // om en sparad heartbeat låg i flödet (före 2026-10-20) och flyttar x/y dit den syntes.
      levelPlacering: 'absolut'
    }),
    'fanlevel.layout': v => ({
      type: 'templateFanLevel', x: 100, y: 80, width: FAN_HJARTA_VISNING[v.layout] ? 300 : v.layout === 'heartbeat' || v.layout === 'duo' ? 300 : 260,
      ...(FAN_HJARTA_VISNING[v.layout] ? { fanDuration: FAN_HJARTA_VISNING[v.layout] } : {}),
      title: 'Ny fannivå', fanHeadline: 'NY FANNIVÅ', fanLevelLabel: 'LV.', fanLevel: 12,
      fanName: 'HeartRiser', fanMessage: 'TROGEN SUPPORTER', fanTheme: 'gold',
      fanColor: '#ff8a20', fanLight: '#ffd36b', fanLayout: v.layout,
      levelPlacering: 'absolut'
    }),
    // Fan Level 50-tavlan. Rostern (vilka fans som natt niva 50) lever i minnet och kommer fran
    // fan-level-50-session.js; fanl50Manual ar den handtaggade listan som SPARAS. fanl50Source
    // 'both' = auto (live) + manuellt. Team ar ett konfigfalt (TikTok skickar inget lagnamn).
    'fanlevel50.design': v => ({
      type: 'templateFanLevel50', x: 100, y: 80, width: 300, title: 'Fannivå 50',
      fanl50Design: v.design, fanl50Team: 'FANKLUBB', fanl50Mode: 'band',
      fanl50Interval: 6, fanl50Source: 'both', fanl50Manual: []
    }),
    // Guardian Emblem. Bredden ar 400 i VARJE steg — det ar familjens format, inte en installning
    // per niva. Hojden ar det praktnivan betalar med, och den vaxer monotont. En widget vars hojd
    // star pa tva stallen far forr eller senare tva olika varden, sa GE_MATT ar det enda stallet.
    'guardianemblem.step': v => ({
      // INOM DUKEN (F02, 2026-10-18): x 100 + 400 gav hogerkant 500 i en 432-duk - 68 enheter,
      // 170 px i 1080-utgangen, beskars utan att nagon sa det. x centrerar bredden (16). Modellerna
      // arver lage och matt harifran.
      type: 'templateGuardianEmblem', x: (432 - GE_MATT[v.step][0]) / 2, y: 80,
      width: GE_MATT[v.step][0], height: GE_MATT[v.step][1],
      title: 'Guardian-emblem', guardianStep: Number(v.step),
      // 'auto' som default: en streamer som inte rort valet ska fa sitt eget sprak, inte vart.
      guardianLang: 'auto', guardianShowUsername: true, guardianCustomText: '',
      guardianUsername: '@Guardian',
      // Lådan står absolut på x/y. Utan markeringen mäter guardian-emblem-models.js om var ett
      // sparat emblem syntes när CSS:en lade det i flödet (före 2026-10-20) och flyttar x/y dit.
      guardianPlacering: 'absolut'
    }),
    'guardianemblem.model': v => Object.assign(BUILD['guardianemblem.step']({step:4}), {
      guardianModel: v.model,
      title: v.model === 'classic' ? 'Guardian-emblem' : 'Guardian · ' + TABLES['guardianemblem.model'][v.model]
    }),
    'gifterlevel.layout': v => ({
      type: 'templateGifterLevel', x: 100, y: 70, width: 270, title: 'Ny gåvonivå',
      gifterHeadline: 'NY NIVÅ', gifterLabel: 'GÅVONIVÅ', gifterLevel: 15,
      gifterName: 'ThunderGifter', gifterMessage: 'NY NIVÅ UPPLÅST', gifterLayout: v.layout,
      gifterColor: '#9965ff', gifterLight: '#e2d6ff',
      // Se fanlevel.theme: orbitlevel låg i flödet före 2026-10-20.
      levelPlacering: 'absolut'
    }),
    // Med tema i nyckeln satts followTheme + temats farg (samma som panelens temaval skriver).
    // Basnyckeln ger exakt det gamla objektet, utan followTheme — snapshotprovet jamfor det.
    'followeralert': v => Object.assign({
      type: 'templateFollowerAlert', x: 100, y: 80, width: 300, title: v.theme ? 'Ny följare · ' + v.theme.label : 'Ny följare',
      followLabel: 'NY FÖLJARE', followName: 'Aurora Vale', followMessage: 'TAR SCENEN',
      followColor: v.theme ? v.theme.color : '#ffd35d', followDuration: 6
    }, v.theme ? { followTheme: v.themeId } : {}),

    // HELA PAKETET (kind 'pack', 2026-10-10): en widget per paket, lika bred som duken (432) och
    // 16:9 hel — y 480 lägger filmens underkant ~45 px över dukens nederkant (768). Klippet väljs
    // av eventet i media.js/battle-fx-auto.js, så varken multiplikator eller etikett är ett val.
    // gloveDuration är här TAKET för en uppspelning (klippen är 10 s och stänger sig själva).
    'glovesnipe.pack': v => v.kind === 'pack' ? ({
      type: 'templateGloveSnipe', x: 0, y: v.helbild ? 0 : 480, width: 432, title: v.title, boostPack: v.pack,
      battleEventKind: 'pack', gloveIcon: v.icon, gloveMultiplier: 2,
      gloveLabel: v.label, gloveName: v.name, gloveStyle: v.style, gloveColor: v.color,
      gloveColor2: v.color2, gloveDuration: 20, layer: 20, battleVideoMode: true
    }) : ({
      type: 'templateGloveSnipe', x: 0, y: 460, width: 432, title: v.title, boostPack: v.pack,
      battleEventKind: v.kind, gloveIcon: v.icon, gloveMultiplier: v.multiplier,
      gloveLabel: v.label, gloveName: v.name, gloveStyle: v.style, gloveColor: v.color,
      gloveColor2: v.color2, gloveDuration: 6, layer: 20, battleVideoMode: true
    }),
    // De tre premiumstilarna bar sin egen fasmaskin: 0,9 s entre, 5 s hall, 0,9 s exit. De sju
    // aldre har ingen entre alls och behaller sin 7-sekundersvisning oforandrad.
    'battlemvp.style': v => ({
      type: 'templateBattleMvp', x: 100, y: 90,
      width: PREMIUM_MVP_STYLES.has(v.style) ? 300 : 240, title: 'Matchens MVP',
      mvpLabel: 'MVP', mvpName: 'TestAlpha', mvpScore: 1500, mvpStyle: v.style,
      // NAMNET PA, som for ramarna. Fram till 2026-09-03 stod det `false` har, och de tio
      // stilmodellerna visade darfor bara ordet MVP — aldrig vem som faktiskt vann. Skillnaden
      // mot ramarna (som star `true` sedan 195fc8a) var inte ett renderarfel utan just den har
      // raden: vardet ar UTTRYCKLIGT, sa ett andrat standardvarde i media.js hade inte gjort
      // nagon skillnad alls. Coins ar kvar avstangda — det ar en annan fraga.
      mvpShowLabel: true, mvpShowName: true, mvpShowCoins: false,
      mvpColor: v.color,
      mvpColor2: v.style === 'neon-cyber' ? '#ff3fd0' : v.style === 'diamond-elite' ? '#8d96a2' : '#ffe239',
      mvpDuration: 10
    }),
    'battlemvp.celebration': v => ({
      // Centrerad: x 100 + 400 gav hogerkant 500 (F02). Guldkrona 280 och Lion Clash 320 hamnar 76 och 56 in.
      type: 'templateBattleMvp', x: (432 - (v.width || 400)) / 2, y: 90, width: v.width || 400, title: 'MVP · '+v.label,
      mvpStyle: v.style, mvpLabel: 'MVP', mvpName: 'TestAlpha', mvpScore: 1500,
      mvpShowLabel: true, mvpShowName: true, mvpShowCoins: false,
      mvpColor: v.accent, mvpColor2: '#ffffff', mvpDuration: v.duration || 10,
      // Rambilderna (bespoke:'rambild') har fyra ramar per modell; a ar den forsta.
      ...(v.bespoke === 'rambild' ? { mvpRam: 'a' } : {})
    }),
    'battlemvp.frame': v => ({
      type: 'templateBattleMvp', mvpFrame: v.frame, x: 100, y: 90, width: 300, title: 'Matchens MVP',
      mvpLabel: 'MVP', mvpName: 'TestAlpha', mvpScore: 1500, mvpLabelSize: 18, mvpNameSize: 14,
      mvpShowLabel: true, mvpShowName: true, mvpShowCoins: false,
      mvpColor: v.accent, mvpColor2: '#ffe239', mvpDuration: 10
    }),

    // LÅTÖNSKNINGAR (latonskningar.js). 340 bred, ungefär 250 hög — nere till vänster på duken.
    'latonskningar': v => ({
      type: 'templateSongRequests', latKalla: v.kalla, x: 46, y: 470, width: 340,
      title: v.kalla === 'spotify' ? 'Låtönskningar · Spotify' : 'Låtönskningar · YouTube',
      latKommando: '!play', latCooldown: 60, latMaxKo: 10, latMaxMinuter: 8, latVisa: 3, latVolym: 70,
      latFarg: v.kalla === 'spotify' ? '#1db954' : '#ff3b7a', layer: 25
    }),

    // SKATTKISTAN (skattkista.js). Kistan är 220 bred och ungefär 260 hög, raden 340 × 56 — båda
    // skapas hela på duken (432 × 768), kistan mitt i övre delen och raden högst upp.
    'skattkista': v => v.design === 'pill'
      ? { type: 'templateTreasureChest', kistaDesign: 'pill', x: 46, y: 24, width: 340, title: 'Skattkista · rad',
          kistaFarg: '#ffc94d', kistaVisaAvsandare: true, kistaEfterOppning: 8, layer: 30 }
      : { type: 'templateTreasureChest', kistaDesign: 'kista', x: 106, y: 90, width: 220, title: 'Skattkista',
          kistaFarg: '#ffc94d', kistaVisaAvsandare: true, kistaEfterOppning: 8, layer: 30 },

    // PORTALEN: 360 bred ger 640 hög (designens 9:16), och x/y lägger hela fontänen på duken.
    'likefountain.portal': v => ({
      type: 'templateLikeFountain', fountainDesign: 'portal', x: 36, y: 64, width: 360,
      title: v.hjarta ? 'Hjärtfontän · ' + v.hjarta.label : v.palette ? 'Hjärtfontän · Portal · ' + v.palette.label : 'Hjärtfontän · Portal',
      fountainPalette: v.paletteId || 'portal', fountainPerLike: 6,
      fountainAvatarHearts: true, fountainPopEvery: 0, fountainHeartStyle: v.hjartaId || 'glass'
    }),
    'likefountain': () => ({
      type: 'templateLikeFountain', x: 6, y: 150, width: 420, title: 'Hjärtfontän',
      fountainCount: 18, fountainSize: 32, fountainSpeed: 6, fountainHeight: 600,
      fountainColor: '#ff3c88', fountainColor2: '#b94cff'
    }),
    // Undertexten är temats egen röst. Alla teman utom Crystal Garden delar 'PUSH THE EVENT';
    // kristallträdgården växer i stället för att pushas, och namnger det själv.
    // FOKUS, CLASSIC OCH GÅVOFLÖDE (gift-campaign-modeller.js, 2026-11-06): designens egen bredd,
    // centrerad i den 432 breda duken, sex gåvor. Modellerna har ingen rubrik.
    'giftcampaign.theme': v => GCM_BREDD[v.theme] ? ({
      type: 'templateGiftCampaign',
      x: Math.round((432 - GCM_BREDD[v.theme][v.orientation]) / 2), y: 110,
      width: GCM_BREDD[v.theme][v.orientation], title: 'Gåvokampanj',
      templateTitle: 'GÅVOKAMPANJ', campaignSubtitle: '',
      campaignTheme: v.theme, campaignOrientation: v.orientation,
      giftCount: v.theme === 'guldrad' || v.theme === 'neonrad' ? 5 : 6, accent: '#e8c17d'
    }) : ({
      // Liggande var 608 (guld, platina, smaragd) och 430 (ovriga) pa x 70 - hogerkant 678 och 500 i en
      // 432-duk (F02). Guldtrion far 432 pa x 0, samma som passaInNya redan gav i editorn; de ovriga
      // behaller 430 och centreras. Staende ar oforandrade.
      type: 'templateGiftCampaign',
      x: v.orientation === 'portrait' ? 70 : ['gold','platinum','emerald'].includes(v.theme) ? 0 : 1, y: 110,
      width: ['gold','platinum','emerald'].includes(v.theme) ? (v.orientation === 'portrait' ? 245 : 432) : (v.orientation === 'portrait' ? 260 : 430), title: 'Gåvokampanj',
      templateTitle: 'GÅVOKAMPANJ',
      campaignSubtitle: ['gold','platinum','emerald'].includes(v.theme) ? 'Hjälp oss nå kvällens mål' : v.theme === 'crystal-garden' ? 'LÅT KRISTALLTRÄDGÅRDEN VÄXA' : 'HJÄLP OSS I MÅL',
      ...(['gold','platinum','emerald'].includes(v.theme) ? { campaignMotion: 'lift', campaignDirection: -1, campaignSound: false, campaignVolume: 30 } : {}),
      campaignTheme: v.theme,
      campaignOrientation: v.orientation,
      accent: v.theme === 'crystal-garden' ? '#ff6ec7' : '#ff3fa4'
    }),
    // jarCount startar pa 0 och stannar dar: antalet ar LIVE-data och bor i en runtime-Map i
    // media.js, aldrig pa widgetobjektet. Skrevs det hit hamnade varje gava i den sparade
    // layouten — se docs/tech-debt.md punkt 3, skulden som inte ska aterskapas.
    'giftjar.model': v => ({
      type: 'templateGiftJar', x: 90, y: 150, width: 250, title: v.label ? 'Gåvoburk · ' + v.label : 'Gåvoburk',  // B-034: mallnamnet bär modellen
      jarModel: v.model, jarAccent: v.accent, jarLight: v.light, jarSymbol: v.symbol,
      jarCount: 0, jarCapacity: 50, jarShowCounter: false, jarAutoResetMs: 0
    })
  };

  // ---- catalog keys -----------------------------------------------------------------------------
  // 'catalog:<family>[:<variant>…]'. Each resolver turns the key's own segments into the values its
  // builder needs, reading the tables so the caller never has to.
  const RESOLVE = {
    'video': (parts, extra) => ['video', extra || {}],
    // catalog:spellayout:<tema>:<del>. Okänt tema eller okänd del kastar med giltiga alternativ.
    'spellayout': parts => {
      const tema = pick('spellayout.tema', parts[0], 'spellayout-tema');
      if (!Object.hasOwn(SPEL_DELAR, parts[1] || '')) {
        throw new Error('Okänd spellayout-del "' + parts[1] + '" — giltiga: ' + Object.keys(SPEL_DELAR).join(', '));
      }
      return ['spellayout', { tema: parts[0], del: parts[1], label: tema.label, storlek: tema }];
    },
    'topgift': parts => {
      if (!parts.length) return ['topgift', {}];
      if (parts[0] === 'premium') { pick('topgift.premium', parts[1], 'premiumdesign'); return ['topgift.premium', { theme: parts[1] }] }
      // `topgift.theme` och `topgift.extra` pensionerades 2026-09-23. De var DUBBLETTER: uppmatt
      // gav `catalog:topgift:royal` och `catalog:topgift:premium:royal` exakt samma `theme`, alltsa
      // samma skinn `topgift-royal`. Det enda som skilde var forvald bredd, rubriktext och
      // accentfarg. Katalogen visade samma design tva ganger, och David bad om farre.
      //
      // En gammal nyckel far darfor peka pa sin TVILLING i premiumtabellen. Det bryter inte mot
      // regeln ovan — "never quietly resolve to another design" — eftersom det inte ar en annan
      // design: det ar samma skinn med andra forvalda matt. Ett namn utan tvilling (coronation var
      // det enda) kastar med en lasbar lista, precis som forut.
      pick('topgift.premium', parts[0], 'premiumdesign');
      return ['topgift.premium', { theme: parts[0] }];
    },
    'topstreak': parts => {
      if (!parts.length) return ['topstreak', {}];
      if (parts[0] === 'design') return ['topstreak.design', { n: Number(parts[1]), design: pick('topstreak.design', parts[1], 'Toppcombo-design') }];
      if (parts[0] === 'frame') return ['topstreak.frame', { frame: parts[1], accent: pick('topstreak.frame', parts[1], 'streakram').accent }];
      if (parts[0] === 'premium') return ['topstreak.premium', { theme: parts[1], accent: pick('topstreak.premium', parts[1], 'premiumdesign') }];
      return ['topstreak.theme', { theme: parts[0], accent: pick('topstreak.theme', parts[0], 'streaktema'), width: table('topstreak.width')[parts[0]] || 310 }];
    },
    'toplike': parts => {
      if (!parts[0]) throw new Error('catalog:toplike kräver ett tema');
      // NEONRAMAR har ett kort per läge: catalog:toplike:ljusring (pall, den ursprungliga nyckeln) och
      // catalog:toplike:ljusring:<läge>. Inget annat Top Like-tema tar ett andra led.
      if (parts[1] !== undefined) {
        const lage = parts[0] === 'ljusring' ? (NEONRAM_PENSION[parts[1]] || parts[1]) : null;
        if (!NEONRAM_LAGEN.has(lage)) throw new Error('catalog:toplike:' + parts.join(':') + ' — okänt led "' + parts[1] + '"');
        return ['toplike.theme', { theme: parts[0], lage }];
      }
      return ['toplike.theme', { theme: parts[0] }];
    },
    'ranking': parts => {
      const kind = pick('ranking.kind', parts[0], 'rankingtyp');
      if (!parts[1]) throw new Error('catalog:ranking kräver ett tema');
      return ['ranking.theme', { type: parts[0], theme: parts[1], label: kind.label, title: kind.title }];
    },
    'heartgoal': parts => ['heartgoal.theme', { theme: parts[0], color: pick('heartgoal.theme', parts[0], 'hjärttema')[0] }],
    'socialgoal': parts => {
      // goalKind() throws on anything else, and normalises the legacy alias so both spellings
      // resolve to one canonical key — the third return value below.
      const kind = goalKind(parts[0]), rawModel = parts[1], frameModels = new Set(['pulse-rail','pulse-tower','prism-core','prism-spine','signal-ribbon','heart-column','crown-orbit','crown-rail','crown-tower','heart-orbit','heart-rail','heart-tower','diamond-orbit','diamond-rail','diamond-tower']), model = frameModels.has(rawModel) ? rawModel : Number(rawModel), orientation = parts[2];
      if (!(frameModels.has(rawModel) || Number.isFinite(model))) throw new Error('catalog:socialgoal kräver en giltig modell');
      if (!['portrait','landscape','circle'].includes(orientation)) throw new Error('Okänd orientering "' + orientation + '" — giltiga: portrait, landscape, circle');
      return ['socialgoal.kind', { kind, model, orientation }, 'catalog:socialgoal:' + kind + ':' + model + ':' + orientation];
    },
    'fanlevel': parts => {
      if (parts[0] === 'layout') {
        if (!parts[1]) throw new Error('catalog:fanlevel:layout kräver en modell');
        pick('fanlevel.layout', parts[1], 'fan level-modell');
        return ['fanlevel.layout', { layout: parts[1] }];
      }
      const c = pick('fanlevel.theme', parts[0], 'fan level-tema');
      return ['fanlevel.theme', { theme: parts[0], color: c[0], light: c[1] }];
    },
    'fanlevel50': parts => {
      if (!parts[0]) throw new Error('catalog:fanlevel50 kräver en design');
      pick('fanlevel50.design', parts[0], 'Fannivå 50-design');
      return ['fanlevel50.design', { design: parts[0] }];
    },
    'guardianemblem': parts => {
      if (parts[0] === 'model') {
        pick('guardianemblem.model', parts[1], 'Guardian-modell');
        return ['guardianemblem.model', { model: parts[1] }];
      }
      if (!parts[0]) throw new Error('catalog:guardianemblem kraver ett praktsteg');
      pick('guardianemblem.step', parts[0], 'Guardian-praktsteg');
      return ['guardianemblem.step', { step: parts[0] }];
    },
    'gifterlevel': parts => {
      if (!parts[0]) throw new Error('catalog:gifterlevel kräver en layout');
      return ['gifterlevel.layout', { layout: parts[0] }];
    },
    'followeralert': parts => parts[0] ? ['followeralert', { themeId: parts[0], theme: pick('followeralert.theme', parts[0], 'tema för Ny följare') }] : ['followeralert', {}],
    'giftbubbles': () => ['giftbubbles', {}],
    'heartfireworks': () => ['heartfireworks', {}],
    'boxgame': () => ['boxgame', {}],
    // Familjen vyrapaket: gåvoscener i paketform, en variant per paket (idag bara bertil). Nyckeln
    // sorteras sist bland katalognycklarna, så webbläsarvakterna som delar upp dem med index % 6 behåller
    // sina grupper.
    'vyrapaket': parts => {
      if (parts[0] === 'chattavatar') {
        if (parts[1] === undefined) return ['chattavatar', {}];
        if (parts[1] === '2') return ['chattavatar', { modell: 'nr2' }];
        if (parts[1] === '3') return ['chattavatar', { modell: 'nr3' }];
        if (parts[1] === '4') return ['chattavatar', { modell: 'nr4' }];
        if (parts[1] === '5') return ['chattavatar', { modell: 'nr5' }];
        throw new Error('Okänd chattavatar "' + parts[1] + '" — finns: 1 (utan suffix), 2, 3, 4 och 5');
      }
      if (parts[0] === 'quiz') {
        const namn = { fragerad: 'Frågerad', spelkort: 'Spelkort', quizshow: 'Frågesport' };
        if (!namn[parts[1]]) throw new Error('Okänd design för Quiz "' + parts[1] + '" — giltiga: fragerad, spelkort, quizshow');
        return ['quiz', { design: parts[1], label: namn[parts[1]] }];
      }
      if (parts[0] === 'ordjakten') return ['ordjakten', {}];
      if (parts[0] === 'kulrace') return ['kulrace', {}];
      if (parts[0] === 'dragkamp') return ['dragkamp', {}];
      if (parts[0] === 'fiska') return ['fiska', {}];
      if (parts[0] === 'ringkung') return ['ringkung', {}];
      if (parts[0] === 'matchpoang') return ['matchpoang', {}];
      if (parts[0] === 'lagtavla') return ['lagtavla', {}];
      if (parts[0] === 'ledram') return ['ledram', {}];
      if (parts[0] === 'namnskylt') return ['namnskylt', {}];
      if (parts[0] === 'timer') {
        const namn = { led: 'Klassisk röd', flip: 'Bläddersiffror', ren: 'Bara siffror' };
        if (!namn[parts[1]]) throw new Error('Okänt utseende för Gåvotimern "' + parts[1] + '" — giltiga: led, flip, ren');
        return ['gavotimer', { modell: parts[1], label: namn[parts[1]] }];
      }
      if (parts[0] === 'energi') {
        const namn = { vital: 'Vital', arcade: 'Arcade', minimal: 'Minimal' };
        if (!namn[parts[1]]) throw new Error('Okänd modell för Energimätaren "' + parts[1] + '" — giltiga: vital, arcade, minimal');
        return ['energi', { modell: parts[1], label: namn[parts[1]] }];
      }
      if (parts[0] === 'showcase') {
        const namn = { takeover: 'Stort namn', halo: 'Ljusgloria', spotlight: 'Strålkastare' };
        if (!namn[parts[1]]) throw new Error('Okänd design för Tittarfokus "' + parts[1] + '" — giltiga: takeover, halo, spotlight');
        return ['viewershowcase', { design: parts[1], label: namn[parts[1]] }];
      }
      if (parts[0] !== 'bertil') throw new Error('Okänt paket: ' + parts[0]);
      return ['bertilpaket', {}];
    },
    'heartcloud': parts => {
      const namn = { profilhjartan: 'Profilhjärtan', fallande: 'Fallande hjärtan', hjartmoln: 'Hjärtmoln', glodande: 'Glödande hjärtmoln',
        kristall: 'Kristallhjärtan', stjarnstoft: 'Stjärnstoft', blixt: 'Blixtmoln', organiskt: 'Organiskt moln', levande: 'Levande moln' };
      if (!namn[parts[0]]) throw new Error('Okänd variant för Hjärtan & moln: ' + parts[0]);
      return ['heartcloud', { variant: parts[0], label: namn[parts[0]] }];
    },
    'socialalert': parts => {
      const design = parts[0] || 'kapsel';
      if (design !== 'glans' && design !== 'kapsel') throw new Error('Okänd design för Sociala konton "' + design + '" — giltiga: glans, kapsel');
      return ['socialalert', { design }];
    },
    'pgpodium': parts => parts[0] ? ['pgpodium', { frameId: parts[0], frame: pick('pgpodium.frame', parts[0], 'HD-ram för Givarpallen') }] : ['pgpodium', {}],
    'pgstreak': parts => parts[0] ? ['pgstreak', { modelId: parts[0], model: pick('pgstreak.model', parts[0], 'modell för Toppcombo · vändkort') }] : ['pgstreak', {}],
    'pggoal': parts => parts[0] ? ['pggoal', { designId: parts[0], design: pick('pggoal.design', parts[0], 'design för Mål Pro') }] : ['pggoal', {}],
    'glovesnipe': parts => {
      // catalog:glovesnipe:<pack>:<kind>[:<multiplier>] — the labels, icon and name are derived from
      // kind and multiplier exactly as addBoostPack() derived them.
      const pack = parts[0], kind = parts[1] || 'boost', multiplier = Number(parts[2] || 2);
      const p = pick('glovesnipe.pack', pack, 'boostpaket');
      const d = pick('glovesnipe.detail', pack, 'boostpaket');
      const labels = { boost: multiplier === 3 ? 'TRIPLE BOOST' : 'MATCHBOOST', glove: 'GLOVE POWER', tap: 'TAP TAP', snipe: 'SNIPE ATTACK', pack: 'HELA PAKETET' };
      if (!(kind in labels)) throw new Error('Okänd battle-typ "' + kind + '" — giltiga: ' + Object.keys(labels).join(', '));
      const icons = { boost: d[1], glove: '🥊', tap: '👆', snipe: '🎯', pack: d[1] };
      return ['glovesnipe.pack', {
        title: kind === 'pack' ? d[0] + ' · Videoeffekter' : d[0] + ' ' + labels[kind], pack, kind, icon: icons[kind], multiplier,
        label: labels[kind],
        name: kind === 'tap' ? 'KEEP TAPPING' : kind === 'snipe' ? 'FINAL SNIPE' : kind === 'glove' ? 'POWER GLOVE' : d[2],
        style: p[3], color: p[1], color2: p[2], helbild: p[5] === 'helbild'
      }];
    },
    'battlemvp': parts => {
      if (parts[0] === 'celebration') return ['battlemvp.celebration', {style:parts[1], ...pick('battlemvp.celebration', parts[1], 'MVP-firande')}];
      if (parts[0] === 'frame') return ['battlemvp.frame', { frame: parts[1], accent: pick('battlemvp.frame', parts[1], 'MVP-ram').accent }];
      return ['battlemvp.style', { style: parts[0], color: pick('battlemvp.style', parts[0], 'MVP-stil') }];
    },
    // `catalog:likefountain:portal` är den live-drivna fontänen (like-fountain-portal.js). Utan
    // del är det den klassiska, som förut - sparade layouter och katalogkortet oförändrade.
    // `catalog:likefountain:portal:modell:<id>` är ett kort per hjärtmodell (2026-11-30); `:portal:<palett>` finns kvar
    // för sparade layouter och kartan från oktober.
    'likefountain': parts => parts[0] !== 'portal' ? ['likefountain', {}]
      : parts[1] === 'modell' ? ['likefountain.portal', { hjartaId: parts[2], hjarta: pick('likefountain.hjarta', parts[2], 'hjärtmodell för Hjärtfontän') }]
      : ['likefountain.portal', parts[1] ? { paletteId: parts[1], palette: pick('likefountain.palette', parts[1], 'palett för Hjärtfontän · Portal') } : {}],
    // catalog:latonskningar:youtube och catalog:latonskningar:spotify — källan är nyckelns enda led.
    'latonskningar': parts => {
      if (parts[0] !== 'youtube' && parts[0] !== 'spotify') throw new Error(`Okänd källa för låtönskningar: ${parts[0]}`);
      return ['latonskningar', { kalla: parts[0] }];
    },
    // catalog:skattkista:kista och catalog:skattkista:pill. Okänd design är ett fel, inte en tyst kista.
    'tema': parts => {
      if (parts[0] !== 'grekisk' && parts[0] !== 'kung') throw new Error(`Okänt tema: ${parts[0]}`);
      if (!Object.hasOwn(TEMA_DELAR, parts[1] || '')) throw new Error(`Okänd temadel: ${parts[1]}`);
      return ['tema.' + parts[0], { del: parts[1] }];
    },
    'skattkista': parts => {
      if (parts[0] !== 'kista' && parts[0] !== 'pill') throw new Error(`Okänd skattkistedesign: ${parts[0]}`);
      return ['skattkista', { design: parts[0] }];
    },
    'lastx': parts => {
      pick('lastx.design', parts[0], 'Senaste händelsen-design');
      return ['lastx.design', { design: parts[0] }];
    },
    'custom': parts => ['custom.kind', { kind: parts[0], type: pick('custom.kind', parts[0], 'innehållstyp') }],
    'giftfireworks': parts => {
      if (parts[0] === 'november') return ['giftfireworks.november', {}];
      if (parts[0] === 'raketer') return ['giftfireworks.raketer', {}];
      if (Object.hasOwn(TABLES['giftfireworks.theme'], parts[0]))
        return ['giftfireworks.theme', {theme:parts[0], ...pick('giftfireworks.theme', parts[0], 'fyrverkeridesign')}];
      pick('giftfireworks.motion', parts[0], 'fyrverkerirörelse');
      return ['giftfireworks.motion', { motion: parts[0] }];
    },
    'giftcampaign': parts => {
      const orientation = parts[1];
      if (!parts[0]) throw new Error('catalog:giftcampaign kräver ett tema');
      if (orientation !== 'portrait' && orientation !== 'landscape') throw new Error('Okänd orientering "' + orientation + '" — giltiga: portrait, landscape');
      return ['giftcampaign.theme', { theme: parts[0], orientation }];
    },
    'giftjar': parts => {
      if (!parts[0]) throw new Error('catalog:giftjar kräver en modell');
      const model = pick('giftjar.model', parts[0], 'gift jar-modell');
      return ['giftjar.model', { model: parts[0], label: model.label, accent: model.accent, light: model.light, symbol: model.symbol }];
    }
  };


  // A resolver may return a third value: the canonical form of the key it was given. Legacy
  // aliases resolve to the same one, so createdFrom identifies the variant rather than the spelling.
  function resolve(catalogKey, extra) {
    const segments = String(catalogKey || '').split(':');
    if (segments.shift() !== 'catalog') throw new Error('Katalognyckel måste börja med "catalog:": ' + catalogKey);
    const family = segments.shift();
    const resolver = RESOLVE[family];
    if (!resolver) throw new Error('Okänd katalogfamilj: ' + family);
    return resolver(segments, extra);
  }

  // `placement` decides which link a widget answers to. A widget without the field is a layout
  // widget — every layout saved before this existed has to keep working, so absence means layout and
  // never the other way round.
  // Familjerna vars ruta krymps till innehållet av widget-lada.js (2026-12-03).
  const LADA_TYPER = new Set(['templateLastX', 'templateBattleMvp', 'templatePgPodium', 'templateFanLevel',
    'templateGifterLevel', 'templateGuardianEmblem']);
  function create(catalogKey, options) {
    const opts = options || {};
    const [builderName, values, canonicalKey] = resolve(catalogKey, opts.values);
    const build = BUILD[builderName];
    if (!build) throw new Error('Okänd widgetvariant: ' + builderName);
    const defaults = build(values);
    if (!defaults.type) throw new Error('Katalogvarianten gav ingen widgettyp: ' + catalogKey);
    // id first so a caller cannot shadow it; createdFrom and placement last so they are never
    // mistaken for part of the shipped default configuration.
    const widget = Object.assign({ id: newId(defaults.type) }, defaults, { createdFrom: canonicalKey || catalogKey });
    // lada: x/y är rutan runt det som syns (widget-lada.js). En sparad widget utan flaggan flyttas en
    // gång när den ritas, så att innehållet står kvar där det stod.
    if (LADA_TYPER.has(widget.type)) widget.lada = 1;
    if (opts.placement === 'standalone') widget.placement = 'standalone';
    return widget;
  }

  const isStandalone = w => !!w && w.placement === 'standalone';
  const isLayout = w => !isStandalone(w);          // missing placement means layout

  // ---- what gets rendered -----------------------------------------------------------------------
  // One decision, used by the canvas, the layer list and the overlay alike. Standalone instances
  // exist in the same state.widgets array as everything else, so without this they would be drawn
  // into the Layout the streamer is editing. They are filtered out of the list before it is mapped
  // to markup rather than hidden afterwards: a hidden widget is still built, still animated, and
  // still in the DOM for anything that queries it.
  //
  // `hidden` stays a separate concept from placement: it decides whether a widget is DRAWN, not
  // whether it is SELECTED. A hidden standalone instance is still selected for its own link (so the
  // link resolves instead of showing the missing-widget view), but it is never drawn — dold betyder
  // dold, also on its own link (beslut 2026-10-18; overlay-dolda.js enforces it after every renderer).
  function selectForRender(widgets, options) {
    const list = Array.isArray(widgets) ? widgets : [];
    const wanted = options && options.widgetId ? String(options.widgetId) : '';
    if (wanted) {
      // Exact string identity, never a pattern: the id comes from a URL and must not be able to
      // reach a selector or any markup.
      const match = list.filter(w => w && String(w.id) === wanted);
      return match.length ? { widgets: match, error: null } : { widgets: [], error: 'missing-widget' };
    }
    return { widgets: list.filter(isLayout), error: null };
  }

  // The layer list is the Layout's own inspector — a standalone instance has no place on the stage.
  const layoutOnly = widgets => (Array.isArray(widgets) ? widgets : []).filter(isLayout);

  root.VyraWidgets = {
    create, newId, isStandalone, isLayout, selectForRender, layoutOnly, goalKind,
    families: () => Object.keys(RESOLVE),
    builders: () => Object.keys(BUILD),
    // A copy, so adding or replacing a key touches the caller's object and not the registry.
    variants: name => Object.assign({}, table(name))
  };

  if (typeof module === 'object' && module.exports) module.exports = root.VyraWidgets;
})(typeof window !== 'undefined' ? window : globalThis);
