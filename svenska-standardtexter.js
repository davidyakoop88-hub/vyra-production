/* SPARADE LAYOUTER FÅR DE SVENSKA STANDARDTEXTERNA — en gång per widget (David 2026-12-04).
 *
 * PR #883 (64d07d72) översatte widgetarnas standardtexter, men bara för nya widgetar: fabriken
 * (widget-factory.js) skriver texten på widgeten när den skapas, så en widget som redan låg i en
 * sparad scen bar kvar "Top Likes", "FAN LEVEL UP", "PUSH THE EVENT" … Här döps de om när de ritas.
 *
 * REGELN: ett fält byts bara när värdet är EXAKT den engelska text fabriken skrev för just den
 * widgettypen före #883. Tabellen nedan är uppmätt, inte gissad: varje katalognyckel skapades med
 * fabriken från 64d07d72^ och från #883, och varje strängfält som skilde sig står här (utom
 * customText, där #831 tog bort emojis — det är ingen översättning). En text streamern skrivit
 * själv är aldrig exakt lika och rörs inte. Id, katalognycklar, variant-id, w.group, fältnamn och
 * händelsekontraktet rörs inte heller — bara de textfält som står i tabellen.
 *
 * EN GÅNG: en widget som faktiskt döptes om får `svDop: 1`; döper streamern tillbaka till "Top Likes"
 * efteråt står det kvar. En widget där inget behövde bytas flaggas INTE vid ritning — en ritning får
 * aldrig ändra state (testspel-isolering.browser.test). Den minns i stället i en WeakSet för sessionen,
 * och skriver streamern senare själv in en gammal standardtext i den flaggas den just då, så att
 * texten står kvar även efter nästa laddning.
 *
 * SPELLAYOUTEN: delarna heter "<tema> · Top Gifter". Temaprefixet döps om av spellayout.js dopOm
 * (samma regel, bara exakt det gamla namnet), så dopOm körs först och här byts bara suffixet när
 * prefixet är temats nuvarande namn. Finns inte spellayout.js än väntar en sådan widget utan
 * flagga till nästa ritning — annars kunde "Fortnite · Top Gifter" flaggas innan prefixet bytts.
 *
 * Inget sparas här: ändringen följer med nästa sparning streamern gör, och tills dess räknar
 * overlayn likadant när den läser samma layout. Rör inte studio.js — render() lindas från svansen
 * i media.js. Laddas i både studio- och overlay-läget. */
(function (root) {
  'use strict';

  // typ -> fält -> [[gammal standardtext, ny]]
  const TABELL = {
    templateBattleMvp: {
      title: [['Battle MVP', 'Matchens MVP'], ['MVP · Ice', 'MVP · Is'],
        ['MVP · Lion Clash', 'MVP · Lejonstriden'], ['MVP · Royal', 'MVP · Kunglig'],
        ['MVP · Samurai', 'MVP · Samuraj']],
    },
    templateFanLevel: {
      fanHeadline: [['FAN LEVEL UP', 'NY FANNIVÅ'], ['LEVEL UP', 'NY NIVÅ']],
      fanLevelLabel: [['FAN LEVEL', 'FANNIVÅ']],
      title: [['Fan Level Up', 'Ny fannivå']],
    },
    templateFanLevel50: {
      fanl50Team: [['FANCLUB', 'FANKLUBB']],
      title: [['Fan Level 50', 'Fannivå 50']],
    },
    templateFollowerAlert: {
      title: [['New Follower Alert · Blush', 'Ny följare · Rodnad'],
        ['New Follower Alert · Gold', 'Ny följare · Guld'],
        ['New Follower Alert · Ocean', 'Ny följare · Hav'], ['New Follower Alert', 'Ny följare']],
    },
    templateGiftBubbles: {
      title: [['Gift Bubbles', 'Gåvobubblor']],
    },
    templateGiftCampaign: {
      campaignSubtitle: [['GROW THE CRYSTAL GARDEN', 'LÅT KRISTALLTRÄDGÅRDEN VÄXA'],
        ['PUSH THE EVENT', 'HJÄLP OSS I MÅL']],
      templateTitle: [['GIFT CAMPAIGN', 'GÅVOKAMPANJ']],
      title: [['Gift Campaign', 'Gåvokampanj']],
    },
    templateGiftFireworks: {
      title: [['Gift Fireworks · Festival · alla färger', 'Gåvofyrverkeri · Festival · alla färger'],
        ['Gift Fireworks · Isblå & silver', 'Gåvofyrverkeri · Isblå & silver'],
        ['Gift Fireworks · Kometspiral', 'Gåvofyrverkeri · Kometspiral'],
        ['Gift Fireworks · Lila & guld', 'Gåvofyrverkeri · Lila & guld'],
        ['Gift Fireworks · November', 'Gåvofyrverkeri · November'],
        ['Gift Fireworks · Roséguld', 'Gåvofyrverkeri · Roséguld'],
        ['Gift Fireworks · Supernova', 'Gåvofyrverkeri · Supernova'], ['Gift Fireworks', 'Gåvofyrverkeri']],
    },
    templateGiftJar: {
      title: [['Gift Jar · Ember Dragon', 'Gåvoburk · Glöddraken'],
        ['Gift Jar · Midnight Panther', 'Gåvoburk · Midnattspantern'],
        ['Gift Jar · Phoenix Rise', 'Gåvoburk · Stigande fenix'],
        ['Gift Jar · Royal Lion', 'Gåvoburk · Kungligt lejon'],
        ['Gift Jar · Sapphire Peacock', 'Gåvoburk · Safirpåfågeln']],
    },
    templateGifterLevel: {
      gifterHeadline: [['LEVEL UP', 'NY NIVÅ']],
      gifterLabel: [['GIFTER LEVEL', 'GÅVONIVÅ']],
      title: [['Gifter Level Up', 'Ny gåvonivå']],
    },
    templateGloveSnipe: {
      gloveLabel: [['BATTLE BOOST', 'MATCHBOOST']],
      gloveName: [['CROWN STRIKE', 'KRONATTACK'], ['FOX STRIKE', 'RÄVATTACK'], ['FROST STRIKE', 'FROSTATTACK'], ['GIFT BLAST', 'GÅVOSMÄLL'],
        ['GRAFFITI STRIKE', 'GRAFFITIATTACK'], ['JUNGLE ROAR', 'DJUNGELVRÅL'], ['KOI STRIKE', 'KOI-ATTACK'],
        ['MASKED STRIKE', 'MASKERAD ATTACK'], ['MIAMI STRIKE', 'MIAMI-ATTACK'],
        ['PRINCESS STRIKE', 'PRINSESSATTACK'], ['ROYAL STRIKE', 'KUNGLIG ATTACK'],
        ['SAMURAI STRIKE', 'SAMURAJATTACK']],
    },
    templateGuardianEmblem: {
      title: [['Guardian Emblem', 'Guardian-emblem']],
    },
    templateHeartFireworks: {
      title: [['Heart Fireworks', 'Hjärtfyrverkeri']],
    },
    templateHeartGoal: {
      templateTitle: [['HEART ME GOAL', 'HEART ME-MÅL']],
      title: [['Heart Me Goal', 'Heart Me-mål']],
    },
    templateLastX: {
      title: [['Last-X Alerts', 'Senaste händelsen']],
    },
    templateLikeFountain: {
      title: [['Like Fountain · Glansigt glas', 'Hjärtfontän · Glansigt glas'],
        ['Like Fountain · Kromhjärta', 'Hjärtfontän · Kromhjärta'],
        ['Like Fountain · Neonkontur', 'Hjärtfontän · Neonkontur'],
        ['Like Fountain · Portal · Eld', 'Hjärtfontän · Portal · Eld'],
        ['Like Fountain · Portal · Enfärgad', 'Hjärtfontän · Portal · Enfärgad'],
        ['Like Fountain · Portal · Guld', 'Hjärtfontän · Portal · Guld'],
        ['Like Fountain · Portal · Is', 'Hjärtfontän · Portal · Is'],
        ['Like Fountain · Portal · Neon', 'Hjärtfontän · Portal · Neon'],
        ['Like Fountain · Portal · Norrsken', 'Hjärtfontän · Portal · Norrsken'],
        ['Like Fountain · Portal · Pastell', 'Hjärtfontän · Portal · Pastell'],
        ['Like Fountain · Portal · Regnbåge', 'Hjärtfontän · Portal · Regnbåge'],
        ['Like Fountain · Portal · Rosa & lila', 'Hjärtfontän · Portal · Rosa & lila'],
        ['Like Fountain · Portal', 'Hjärtfontän · Portal'],
        ['Like Fountain · Seriehjärta', 'Hjärtfontän · Seriehjärta'],
        ['Like Fountain · Tvåtonat hjärta', 'Hjärtfontän · Tvåtonat hjärta'],
        ['Like Fountain', 'Hjärtfontän']],
    },
    templatePgGoal: {
      title: [['Goal Pro · Bara siffra', 'Mål Pro · Bara siffra'], ['Goal Pro · Mätare', 'Mål Pro · Mätare'],
        ['Goal Pro · Pill', 'Mål Pro · Kapsel'], ['Goal Pro · Rak bar', 'Mål Pro · Rak stapel'],
        ['Goal Pro · Ring', 'Mål Pro · Ring'], ['Goal Pro · Smal med pil', 'Mål Pro · Smal med pil'],
        ['Goal Pro · Steg', 'Mål Pro · Steg'], ['Goal Pro · Stående pill', 'Mål Pro · Stående kapsel'],
        ['Goal Pro · Stående', 'Mål Pro · Stående'], ['Goal Pro', 'Mål Pro']],
    },
    templatePgPodium: {
      title: [['Top Gifter Podium · Celestial Serpent', 'Givarpallen · Himmelsk orm'],
        ['Top Gifter Podium · Diamond Halo', 'Givarpallen · Diamantgloria'],
        ['Top Gifter Podium · Frostfire Crown', 'Givarpallen · Frosteldskrona'],
        ['Top Gifter Podium · Gilded Lion', 'Givarpallen · Förgyllt lejon'],
        ['Top Gifter Podium · Kodad ram', 'Givarpallen · Kodad ram'],
        ['Top Gifter Podium · Midnight Butterfly', 'Givarpallen · Midnattsfjäril'],
        ['Top Gifter Podium · Moonlit Sakura', 'Givarpallen · Sakura i månsken'],
        ['Top Gifter Podium · Neon Valkyrie', 'Givarpallen · Neonvalkyria'],
        ['Top Gifter Podium · Obsidian Dragon', 'Givarpallen · Obsidiandrake'],
        ['Top Gifter Podium · Ocean Oracle', 'Givarpallen · Havsoraklet'],
        ['Top Gifter Podium · Royal Phoenix', 'Givarpallen · Kunglig fenix'],
        ['Top Gifter Podium · Stellar Emperor', 'Givarpallen · Stjärnkejsaren'],
        ['Top Gifter Podium · Thunder Warden', 'Givarpallen · Åskväktaren'],
        ['Top Gifter Podium', 'Givarpallen']],
    },
    templatePgStreak: {
      title: [['Top Streak Flip · Emerald Leaf', 'Toppcombo · vändkort · Smaragdlöv'],
        ['Top Streak Flip · Frost Sapphire', 'Toppcombo · vändkort · Frostsafir'],
        ['Top Streak Flip · Neon Crystal', 'Toppcombo · vändkort · Neonkristall'],
        ['Top Streak Flip · Rose Pearl', 'Toppcombo · vändkort · Rosenpärla'],
        ['Top Streak Flip · Royal Amethyst', 'Toppcombo · vändkort · Kunglig ametist'],
        ['Top Streak Flip', 'Toppcombo · vändkort']],
    },
    templateQuiz: {
      title: [['Quiz · Quiz Show', 'Quiz · Frågesport']],
    },
    templateSocialAlert: {
      title: [['Social-alert', 'Sociala konton']],
    },
    templateSocialGoal: {
      goalTitle: [['DIAMOND GOAL', 'DIAMANTMÅL'], ['FOLLOWER GOAL', 'FÖLJARMÅL'], ['LIKE GOAL', 'LIKEMÅL']],
      title: [['Diamond Goal', 'Diamantmål'], ['Follower Goal', 'Följarmål'], ['Like Goal', 'Hjärtmål']],
    },
    templateTopCoins: {
      templateTitle: [['TOP COINS', 'FLEST MYNT']],
      title: [['Top Coins', 'Flest mynt']],
    },
    templateTopGift: {
      templateTitle: [['TOP GIFTER', 'TOPPGIVARE']],
      title: [['Top Gifter', 'Toppgivare'], ['VYRA Top Gift', 'VYRA Toppgåva']],
    },
    templateTopLike: {
      templateTitle: [['TOP LIKE', 'FLEST HJÄRTAN'], ['TOP LIKES', 'FLEST HJÄRTAN']],
      title: [['Top Likes', 'Flest hjärtan']],
    },
    templateTopPoints: {
      templateTitle: [['TOP POINTS', 'FLEST POÄNG']],
      title: [['Top Points', 'Flest poäng']],
    },
    templateTopStreak: {
      templateTitle: [['TOP STREAK', 'TOPPCOMBO']],
      title: [['Top Streak · Design 1', 'Toppcombo · Design 1'],
        ['Top Streak · Design 2', 'Toppcombo · Design 2'], ['Top Streak · Design 3', 'Toppcombo · Design 3'],
        ['Top Streak', 'Toppcombo']],
    },
    templateViewerShowcase: {
      title: [['Viewer Showcase · Halo Reveal', 'Tittarfokus · Ljusgloria'],
        ['Viewer Showcase · Name Takeover', 'Tittarfokus · Stort namn'],
        ['Viewer Showcase · Spotlight Slide', 'Tittarfokus · Strålkastare']],
    }
  };

  // Battle-paketen (templateGloveSnipe): titeln var "<paket> <etikett>" eller "<paket> · Video FX"
  // för varje paket och etikett, så den byggs ur sina två led i stället för att skrivas ut 56 gånger.
  const PAKET = { 'Koi Pearl Lagoon': 'Koilagunen', 'Masquerade Ball': 'Maskeradbalen', 'Pink Princess': 'Rosa prinsessa',
    'Royal Ruby': 'Kunglig rubin', 'Cloud Fox': 'Molnräven', 'Neon Miami': 'Neon Miami', 'Samurai Storm': 'Samurajstorm',
    'Street Art': 'Gatukonst', 'Ice Frost': 'Isfrost', 'Jungle Spirit': 'Djungelanden', 'Golden Holiday': 'Gyllene helg', 'Golden Crown': 'Guldkronan' };
  const PAKETLED = { ' BATTLE BOOST': ' MATCHBOOST', ' TRIPLE BOOST': ' TRIPLE BOOST', ' GLOVE POWER': ' GLOVE POWER',
    ' TAP TAP': ' TAP TAP', ' SNIPE ATTACK': ' SNIPE ATTACK', ' · Video FX': ' · Videoeffekter' };
  const paket = TABELL.templateGloveSnipe.title = [];
  for (const p of Object.keys(PAKET)) for (const l of Object.keys(PAKETLED)) {
    if (p + l !== PAKET[p] + PAKETLED[l]) paket.push([p + l, PAKET[p] + PAKETLED[l]]);
  }

  // Spellayoutens delar: suffixet efter temanamnet.
  const SPELDEL = { templateTopGift: ['Top Gifter', 'Toppgivare'], templateGiftCampaign: ['Gift Campaign', 'Gåvokampanj'] };

  const SEDDA = new WeakSet();
  const KARTA = {};
  for (const typ of Object.keys(TABELL)) {
    KARTA[typ] = {};
    for (const falt of Object.keys(TABELL[typ])) KARTA[typ][falt] = new Map(TABELL[typ][falt]);
  }

  // Döper om en widget. `spel` är spellayout.js (dopOm + teman); utan den lämnas spellayoutens delar
  // oflaggade. Returnerar true om något fält byttes.
  function dop(w, spel) {
    if (!w || typeof w !== 'object' || w.svDop === 1) return false;
    const falten = KARTA[w.type];
    if (!falten) return false;
    if (w.spelTema && !(spel && typeof spel.dopOm === 'function' && spel.teman)) return false;
    if (SEDDA.has(w)) {
      // Redan sedd och inte omdöpt: en gammal standardtext nu har streamern skrivit in själv.
      for (const falt of Object.keys(falten)) {
        const v = w[falt];
        if (typeof v === 'string' && falten[falt].has(v)) { w.svDop = 1; break; }
      }
      return false;
    }
    SEDDA.add(w);
    let andrat = false;
    if (w.spelTema) {
      const fore = w.title;
      spel.dopOm(w);
      andrat = w.title !== fore;
      const del = SPELDEL[w.type], tema = spel.teman[w.spelTema];
      if (del && tema && w.title === tema.label + ' · ' + del[0]) { w.title = tema.label + ' · ' + del[1]; andrat = true; }
    }
    for (const falt of Object.keys(falten)) {
      const v = w[falt];
      if (typeof v === 'string' && falten[falt].has(v)) { w[falt] = falten[falt].get(v); andrat = true; }
    }
    if (andrat) w.svDop = 1;
    return andrat;
  }

  function dopAlla(lista, spel) {
    let andrat = false;
    if (Array.isArray(lista)) for (const w of lista) if (dop(w, spel)) andrat = true;
    return andrat;
  }

  const api = { TABELL, dop, dopAlla };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.VyraSvenskaDop = api;

  // ---- i sidan: före varje ritning, på samma sätt som spellayout.js dopOm ------------------------
  const svep = () => {
    try { return typeof state !== 'undefined' && state ? dopAlla(state.widgets, root.VyraSpellayout || null) : false; }
    catch (_) { return false; }
  };
  try {
    if (typeof render === 'function' && !render.__vyraSvDop) {
      const forra = render;
      render = function () { svep(); return forra.apply(this, arguments); };
      render.__vyraSvDop = true;
    }
  } catch (_) {}
  // Det som redan ritats innan filen laddades ritas om en gång om något döptes.
  if (svep()) {
    try { if (root.VyraRitaSnart) root.VyraRitaSnart(); else if (typeof render === 'function') render(); } catch (_) {}
  }
})(typeof window !== 'undefined' ? window : globalThis);
