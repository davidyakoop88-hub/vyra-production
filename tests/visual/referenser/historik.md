# Historik för de visuella referenserna

Varje rad är en gång någon medvetet bytte ut hur en widget får se ut.

## 2026-08-19 — 166 referenser skrivna

- **Motiv:** Initial visuell baslinje for 166 katalognycklar
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-08-20 — 36 referenser skrivna

- **Motiv:** Fyra nya Top Gift-nycklar (cyber, glass, neon, royal) kom in i katalogen med PR #241, som lade tillbaka femton knappar premium-final.js tidigare skrev over. De har aldrig haft referensbilder.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-08-20 — 170 referenser skrivna

- **Motiv:** Ta om ALLA referenser i en korning: fyra nya Top Gift-nycklar kom in med PR 241, och ranking:templateTopPoints:neon foll pa textrendering (all text markerad, kanalskillnad 255, avatarer och plattor identiska) vilket tyder pa typsnittsdrift mellan tva CI-tillfallen. En gemensam omtagning pa samma binar tar bort driften mellan gamla och nya bilder.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-08-21 — 170 referenser skrivna

- **Motiv:** Lankraden flyttade upp i arbetsytan (Davids beslut): duken gar darmed fran top=0 till top=153 i riggens sida, som kor med view=editor. Uppmatt: widgetarnas berakande stilar ar IDENTISKA — samma storlek, typsnitt, vikt, teckenavstand och farg — bara Y-laget skiljer, vilket rasteriserar texten pa ett annat subpixellage. 44 nycklar, identisk lista i tre CI-varv, diffbilder med enbart text markerad.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-08-22 — 170 referenser skrivna

- **Motiv:** Overlay-fixen (PR 264) tar bort lankraden ur OBS-utdata. Riggen laddar studio.html?overlay=1, sa duken gar fran canvasTop 153 till 0 och varje widgets rasterlage flyttas. UPPMATT: sex nycklar fotograferade med gamla koden och med fixen plus duken tvingad tillbaka till 153 blev BYTEIDENTISKA, 6 av 6 - fixen andrar alltsa varken farg, storlek, text eller geometri, bara var duken borjar. KANDIDATGREN: skriver INTE over referenserna i PR 264.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-02 — 7 referenser skrivna

- **Motiv:** Battle MVP-ramarna visade TOM namnplatta: riggen triggar med {username} och gamla triggerBattleMvp laste bara event.name, sa namnet slangdes tyst. #313 laser bada faltnamnen, och de sju ramarna visar nu vinnarens namn i stallet for en tom platta. A/B pa samma binar: exakt 1064 pixlar i 54x32 vid (124,254) - bara namnraden, inget annat. De tio designstilarna ar byteidentiska; de doljer namnet som standard.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-03 — 17 referenser skrivna

- **Motiv:** De tio Battle MVP-stilmodellerna visar nu vinnarens namn, klippt med ellips som ramarna redan gjorde. Aterstaller det d0a7156 slackte 2026-08-11 (vid forsta releasen visades namnet alltid; 195fc8a aterstallde det bara for de sju ramarna). Uppmatt i riktig Chromium: sju av tio stilnycklar byter mått, tre (inferno, cyber, samurai) byter bara pixlar.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-03 — 1 referenser skrivna

- **Motiv:** Tas om med fonts-noto-cjk explicit installerat i badaflodena, sa bilderna slutar bero pa vilken runner-avbildning GitHub tilldelar. Uppmatt: gron korning hade image 20260819.586, rod hade 20260828.587, och de fyra nycklar som foll ritar de enda tva tecknen utanfor Inter och Manrope (U+5200 och U+FF0B).
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-03 — 8 referenser skrivna

- **Motiv:** Tas om med fonts-noto-cjk explicit installerat i badaflodena, sa bilderna slutar bero pa vilken runner-avbildning GitHub tilldelar. Uppmatt: gron korning hade image 20260819.586, rod hade 20260828.587, och de fyra nycklar som foll ritar de enda tva tecknen utanfor Inter och Manrope (U+5200 och U+FF0B).
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-04 — 9 referenser skrivna

- **Motiv:** Samuraiemblemet och foljarmalets ikon ritas numera som inline-SVG i stallet for U+5200 och U+FF0B ur ett systemtypsnitt. Uppmatt i #322: fc-match valde WenQuanYi Zen Hei, inte det Noto vi installerade, sa glyferna berodde pa runner-avbildningen — och pa varje anvandarmaskin utan CJK-tackning blev de tofu. Nu beror de inte pa nagot typsnitt alls.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-07 — 8 referenser skrivna

- **Motiv:** Diamantmalet (#367 del 1, PR #375) lade till atta katalognycklar utan referensbilder, sa vakten gjorde main rod vid mergen. Forsta forsoket fotograferade noll: generatorn laser nycklarna ur docs/katalogkarta.md, och kartan hade annu inte regenererats. Grenen star nu pa 84272fb dar boten lagt in dem. Bara nya bilder, inga befintliga byts.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-08 — 178 referenser skrivna

- **Motiv:** Namnplattan i gåvoramen: två rader, namnet skalat efter plattan [referenser]
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-08 — 3 referenser skrivna

- **Motiv:** Bågpodiet (PR #387): like-center är fem platser i en båge vars scen skalas efter ramen — 340 px utan ram. Gäller alla tre :center-nycklar (toplike, TopCoins, TopPoints delar layouten).
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-08 — 12 referenser skrivna

- **Motiv:** Entrén vid första rendern (#387) ändrar 20–57 kantpixlar deterministiskt på tolv rankingnycklar utan ram (identiska tal i två CI-körningar, lokal A/B på annan Chrome gav 0). Alla tolv i EN körning: toplike + ranking:templateTop, så efterkontrollen går grön.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-11 — 1 referenser skrivna

- **Motiv:** Lägg till godkänd grön Guardian-ram med transparent avatarhål
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-11 — 1 referenser skrivna

- **Motiv:** Lägg till godkända originalet Blå kristall efter kontroll av profilbild och liveentré
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-12 — 12 referenser skrivna

- **Motiv:** Record approved campaign aura designs and add missing references for existing approved MVP designs; no runtime changes.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-14 — 5 referenser skrivna

- **Motiv:** Referensbilder for de fem djurburkarna efter regenererad katalogkarta (PR #413)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-14 — 6 referenser skrivna

- **Motiv:** REGI-stilla for battlemvp-celebration (#418, 6 nycklar)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-20 — 17 referenser skrivna

- **Motiv:** Tolv nya nycklar utan bild (2026-09-19), Top Points i nattens Top Like-layout och Top Streak som Clean Flip med synligt nollage - riggen neutraliserar passformen (#487)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-20 — 6 referenser skrivna

- **Motiv:** Sex nycklar vars fabriksvag saknade skin/topCoinsDesign - nu de riktiga designerna (#487)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-21 — 70 referenser raderade

- **Motiv:** Föräldralösa bilder. Ingen av de 70 nycklarna finns i docs/katalogkarta.md, så varken vakten eller riggen läser dem: de låg kvar och såg ut som täckning, samma mönster som giftjar-bilderna i 58a80fa (2026-09-14). Fyra borttagningsvågor: giftcampaign 16 (åtta gamla teman, ersatta av gold/platinum/emerald i 4403ff9, 2026-09-12), socialgoal 24 (1–4 och azure/heart/rose/sapphire-frame för followers/likes/diamonds, ersatta av sex VYRA-designer i PR #475), topstreak 22 (alla varianter, ersatta av en enda Clean Flip i PR #476), toplike 4 och ranking:templateTopCoins 4 (center/clean/neon/podium, ersatta av clean-bar/soft-stack/mini-podium/side-rank respektive halo/signal-orbit i ba916de–5a96741). Inga bilder ritas om: den här raden TAR BORT, den skriver inte. Efter #487:s två referenskörningar (17 + 6 bilder, som bland annat gav de 12 nya nycklarna deras första bild) har manifestet 203 poster, varav 70 föräldralösa — kvar blir 133, lika många som png på disk, och lika många som kartans 149 nycklar minus de 16 som undantagslistan i katalognycklar.js täcker.
- **Motor:** oförändrad, ingen ny fotografering
- **Nycklar:** 70 raderade (se manifestets diff), 133 kvar

## 2026-09-21 — 4 referenser skrivna

- **Motiv:** Top Points fyra designer: podium och neon ritades som samma lista, nu trappsteg respektive neonglod (fyra nycklar)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-21 — 4 referenser skrivna

- **Motiv:** Top Points om igen efter specificitets- och accentfixen: podium fick rutnat och neon lila brickor i forra korningen
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-21 — 2 referenser skrivna

- **Motiv:** Top Coins ritades som en clean-bar-stapel 250x42 i stallet for sin egen design 230x193 — skinnet ar scopat och bilderna visar nu Halo och Signal Orbit
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-22 — 4 referenser skrivna

- **Motiv:** Top Points blir 300 px bred nar skin-clean-bar inte langre stamplas pa familjen (#498)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla

## 2026-09-23 — 95 referenser skrivna

- **Motiv:** Hela referensuppsattningen har glidit fran runnern: 95 av 95 nycklar foll i ci.yml och 93 av 96 i den har workflowen, med identiskt fingeravtryck over tva korningar. Bilderna tas om i sin helhet pa dagens pinnade Chromium.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 95

## 2026-09-24 — 18 referenser skrivna

- **Motiv:** Nya referensbilder for de 18 nya ranking-sixpack-nycklarna, efter fix av bade ReferenceError och for tidig browser.close()
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 18 av 113 (filter: voltage,basic-v2,prism-vertical,prism-horizontal,celestial,royal-rose) — catalog:ranking:templateTopCoins:basic-v2, catalog:ranking:templateTopCoins:celestial, catalog:ranking:templateTopCoins:prism-horizontal, catalog:ranking:templateTopCoins:prism-vertical, catalog:ranking:templateTopCoins:royal-rose, catalog:ranking:templateTopCoins:voltage, catalog:ranking:templateTopPoints:basic-v2, catalog:ranking:templateTopPoints:celestial, catalog:ranking:templateTopPoints:prism-horizontal, catalog:ranking:templateTopPoints:prism-vertical, catalog:ranking:templateTopPoints:royal-rose, catalog:ranking:templateTopPoints:voltage, catalog:toplike:basic-v2, catalog:toplike:celestial, catalog:toplike:prism-horizontal, catalog:toplike:prism-vertical, catalog:toplike:royal-rose, catalog:toplike:voltage

## 2026-09-24 — 18 referenser skrivna

- **Motiv:** Ranking-sixpack omgjord till prototypernas design: riktiga ramar, en gemensam markup for Top Like/Coins/Points
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 18 av 113 (filter: voltage,basic-v2,prism-vertical,prism-horizontal,celestial,royal-rose) — catalog:ranking:templateTopCoins:basic-v2, catalog:ranking:templateTopCoins:celestial, catalog:ranking:templateTopCoins:prism-horizontal, catalog:ranking:templateTopCoins:prism-vertical, catalog:ranking:templateTopCoins:royal-rose, catalog:ranking:templateTopCoins:voltage, catalog:ranking:templateTopPoints:basic-v2, catalog:ranking:templateTopPoints:celestial, catalog:ranking:templateTopPoints:prism-horizontal, catalog:ranking:templateTopPoints:prism-vertical, catalog:ranking:templateTopPoints:royal-rose, catalog:ranking:templateTopPoints:voltage, catalog:toplike:basic-v2, catalog:toplike:celestial, catalog:toplike:prism-horizontal, catalog:toplike:prism-vertical, catalog:toplike:royal-rose, catalog:toplike:voltage

## 2026-09-24 — 8 referenser borttagna

- **Motiv:** Davids beslut: de gamla rankingdesignerna tas bort helt. Top Like Clean Bar, Soft Stack, Mini Podium och Side Rank, och Top Points Lista, Tre i mitten, Podium och Neon, finns inte längre i katalogen. Sparade widgetar ritas som närmaste nya design (ranking-sixpack.js PENSION).
- **Nycklar:** 8 borttagna, 105 kvar — catalog:toplike:clean-bar, catalog:toplike:soft-stack, catalog:toplike:mini-podium, catalog:toplike:side-rank, catalog:ranking:templateTopPoints:clean, catalog:ranking:templateTopPoints:center, catalog:ranking:templateTopPoints:podium, catalog:ranking:templateTopPoints:neon

## 2026-09-24 — 3 referenser skrivna

- **Motiv:** Prism horisontal fick fasta kolumnbredder sa podiet ryms pa den 432 px breda mobilduken
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 105 (filter: prism-horizontal) — catalog:ranking:templateTopCoins:prism-horizontal, catalog:ranking:templateTopPoints:prism-horizontal, catalog:toplike:prism-horizontal

## 2026-09-26 — 9 referenser skrivna

- **Motiv:** #525 ersatte social goals med nio goal-motion-designer; #528 gav Rail/Tower mått som ryms på duken
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 9 av 108 (filter: socialgoal) — catalog:socialgoal:diamonds:diamond-orbit:circle, catalog:socialgoal:diamonds:diamond-rail:landscape, catalog:socialgoal:diamonds:diamond-tower:portrait, catalog:socialgoal:followers:crown-orbit:circle, catalog:socialgoal:followers:crown-rail:landscape, catalog:socialgoal:followers:crown-tower:portrait, catalog:socialgoal:likes:heart-orbit:circle, catalog:socialgoal:likes:heart-rail:landscape, catalog:socialgoal:likes:heart-tower:portrait

## 2026-09-26 — 9 referenser skrivna

- **Motiv:** Rail fick luft ovan och under ramen så att rubrik och procent ryms i boxen (#528)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 9 av 108 (filter: socialgoal) — catalog:socialgoal:diamonds:diamond-orbit:circle, catalog:socialgoal:diamonds:diamond-rail:landscape, catalog:socialgoal:diamonds:diamond-tower:portrait, catalog:socialgoal:followers:crown-orbit:circle, catalog:socialgoal:followers:crown-rail:landscape, catalog:socialgoal:followers:crown-tower:portrait, catalog:socialgoal:likes:heart-orbit:circle, catalog:socialgoal:likes:heart-rail:landscape, catalog:socialgoal:likes:heart-tower:portrait

## 2026-09-26 — 9 referenser skrivna

- **Motiv:** Fabriken ger de nio goal-motion-designerna katalogknappens mått (Orbit 360, Rail 400, Tower 130) — #528
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 9 av 108 (filter: socialgoal) — catalog:socialgoal:diamonds:diamond-orbit:circle, catalog:socialgoal:diamonds:diamond-rail:landscape, catalog:socialgoal:diamonds:diamond-tower:portrait, catalog:socialgoal:followers:crown-orbit:circle, catalog:socialgoal:followers:crown-rail:landscape, catalog:socialgoal:followers:crown-tower:portrait, catalog:socialgoal:likes:heart-orbit:circle, catalog:socialgoal:likes:heart-rail:landscape, catalog:socialgoal:likes:heart-tower:portrait

## 2026-09-26 — 1 referenser skrivna

- **Motiv:** Nytt katalogkort Like Fountain · Portal (#531): förhandsbilden i fryst regi
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 109 (filter: likefountain:portal) — catalog:likefountain:portal

## 2026-09-27 — 2 referenser skrivna

- **Motiv:** Ny widget Skattkista (catalog:skattkista:kista och :pill) — första referensen, fryst kista med 00:42 kvar
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 111 (filter: skattkista) — catalog:skattkista:kista, catalog:skattkista:pill

## 2026-09-27 — 2 referenser skrivna

- **Motiv:** Ny widget Låtönskningar (catalog:latonskningar:youtube och :spotify) — första referensen, tom kö i OBS-läget
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 113 (filter: latonskningar) — catalog:latonskningar:spotify, catalog:latonskningar:youtube

## 2026-09-29 — 115 referenser skrivna

- **Motiv:** Nya katalognycklar giftbubbles och heartfireworks saknar referensbilder sedan #547
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 115

## 2026-09-29 — 1 referenser skrivna

- **Motiv:** Ny widget Fan Level 50 (catalog:fanlevel50:flylove) behover sin referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 116 (filter: fanlevel50) — catalog:fanlevel50:flylove

## 2026-09-29 — 1 referenser skrivna

- **Motiv:** Ny design Royal (Fly Love + kront banderoll) — baslinje for catalog:fanlevel50:royal, PR #550
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 116 (filter: fanlevel50) — catalog:fanlevel50:flylove

## 2026-09-29 — 2 referenser skrivna

- **Motiv:** Baslinje for catalog:fanlevel50:royal (ny design), royal nu i katalogkartan, PR #550
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 117 (filter: fanlevel50) — catalog:fanlevel50:flylove, catalog:fanlevel50:royal

## 2026-09-30 — 112 referenser skrivna

- **Motiv:** MVP-firanden: Codex omdesign av battle-mvp-kort (firanden/stilar/ramar) samt ombaslinjering av fanlevel50:royal mot aktuell pinnad Chromium
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 112

## 2026-09-30 — 1 referenser skrivna

- **Motiv:** Lion Clash-referens: mvp-celebration-klass sa regin hittar firandet
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 113 (filter: lion-clash) — catalog:battlemvp:celebration:lion-clash

## 2026-10-05 — 1 referenser skrivna

- **Motiv:** Like Fountain: tio modeller, centrerad på duken, bara hjärtan och profilbilder (PR #566)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 113 (filter: likefountain) — catalog:likefountain:portal

## 2026-10-05 — 1 referenser skrivna

- **Motiv:** Like Fountain Portal: egna profilbildsplatser i förhandsbilden (PR #566)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 113 (filter: likefountain) — catalog:likefountain:portal

## 2026-10-05 — 1 referenser skrivna

- **Motiv:** Like Fountain Portal: stjärnplats flyttar platserna i förhandsbilden (PR #566)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 113 (filter: likefountain) — catalog:likefountain:portal

## 2026-10-05 — 1 referenser skrivna

- **Motiv:** Like Fountain Portal: förhandsbilden efter stjärnplatsen (PR #566)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 113 (filter: likefountain) — catalog:likefountain:portal

## 2026-10-08 — 15 referenser skrivna

- **Motiv:** Pink Princess, Royal Ruby och Cloud Fox (WebM) i Glove Snipe-katalogen far sina forsta referenser
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 15 av 128 (filter: glovesnipe) — catalog:glovesnipe:cloudFox:boost:2, catalog:glovesnipe:cloudFox:boost:3, catalog:glovesnipe:cloudFox:glove:2, catalog:glovesnipe:cloudFox:snipe:2, catalog:glovesnipe:cloudFox:tap:2, catalog:glovesnipe:pinkPrincess:boost:2, catalog:glovesnipe:pinkPrincess:boost:3, catalog:glovesnipe:pinkPrincess:glove:2, catalog:glovesnipe:pinkPrincess:snipe:2, catalog:glovesnipe:pinkPrincess:tap:2, catalog:glovesnipe:royalRuby:boost:2, catalog:glovesnipe:royalRuby:boost:3, catalog:glovesnipe:royalRuby:glove:2, catalog:glovesnipe:royalRuby:snipe:2, catalog:glovesnipe:royalRuby:tap:2

## 2026-10-08 — 15 referenser skrivna

- **Motiv:** WebM-paketen i Glove Snipe fotograferas om nar riggen kan soka i videon (HTTP Range) - forra omgangen var tomma plattor
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 15 av 128 (filter: glovesnipe) — catalog:glovesnipe:cloudFox:boost:2, catalog:glovesnipe:cloudFox:boost:3, catalog:glovesnipe:cloudFox:glove:2, catalog:glovesnipe:cloudFox:snipe:2, catalog:glovesnipe:cloudFox:tap:2, catalog:glovesnipe:pinkPrincess:boost:2, catalog:glovesnipe:pinkPrincess:boost:3, catalog:glovesnipe:pinkPrincess:glove:2, catalog:glovesnipe:pinkPrincess:snipe:2, catalog:glovesnipe:pinkPrincess:tap:2, catalog:glovesnipe:royalRuby:boost:2, catalog:glovesnipe:royalRuby:boost:3, catalog:glovesnipe:royalRuby:glove:2, catalog:glovesnipe:royalRuby:snipe:2, catalog:glovesnipe:royalRuby:tap:2

## 2026-10-08 — 5 referenser skrivna

- **Motiv:** Nya katalognycklar pgpodium, pgstreak, pggoal saknar baslinjer
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 5 av 131 (filter: pg) — catalog:pggoal, catalog:pgpodium, catalog:pgstreak, catalog:topgift:premium:neon, catalog:topgift:premium:royal

## 2026-10-08 — 6 referenser skrivna

- **Motiv:** Sex nya Last-X bannerdesigner behöver referensbilder
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 6 av 137 (filter: catalog:lastx:angelGold,catalog:lastx:crownBanner,catalog:lastx:dragonFlame,catalog:lastx:iceKing,catalog:lastx:neonCyber,catalog:lastx:royalAmethyst) — catalog:lastx:angelGold, catalog:lastx:crownBanner, catalog:lastx:dragonFlame, catalog:lastx:iceKing, catalog:lastx:neonCyber, catalog:lastx:royalAmethyst

## 2026-10-09 — 3 referenser skrivna

- **Motiv:** Video FX som helt paket (#580): fem nya catalog:glovesnipe:<paket>:pack-nycklar ersatter de 23 per-klipp-nycklarna
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 125 (filter: glovesnipe) — catalog:glovesnipe:cloudFox:pack:2, catalog:glovesnipe:pinkPrincess:pack:2, catalog:glovesnipe:royalRuby:pack:2

## 2026-10-11 — 165 referenser skrivna

- **Motiv:** Ett kort per modell (#587): 45 nya katalognycklar, omkorning efter att katalogkartan uppdaterats till 175 nycklar
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 165

## 2026-10-11 — 165 referenser skrivna

- **Motiv:** En testavatar för alla familjer och demopersoner i editorn för podium/streak-flip, PR #595
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 165

## 2026-10-11 — 8 referenser skrivna

- **Motiv:** Goal Pro design 7 Stående delad i två modeller (7 Stående, 9 Stående pill), PR #592
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 8 av 165 (filter: pggoal) — catalog:pggoal:1, catalog:pggoal:2, catalog:pggoal:3, catalog:pggoal:4, catalog:pggoal:5, catalog:pggoal:6, catalog:pggoal:7, catalog:pggoal:8

## 2026-10-11 — 3 referenser skrivna

- **Motiv:** Heart Tower: smalare rör, emblemet som markör, mörkt lager ovanför nivån (PR #593) — bara tornen
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 165 (filter: tower) — catalog:socialgoal:diamonds:diamond-tower:portrait, catalog:socialgoal:followers:crown-tower:portrait, catalog:socialgoal:likes:heart-tower:portrait

## 2026-10-12 — 1 referenser skrivna

- **Motiv:** Ny Goal Pro-modell Stående pill (pggoal:9) från #592 saknade referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 166 (filter: pggoal:9) — catalog:pggoal:9

## 2026-10-12 — 1 referenser skrivna

- **Motiv:** Heart Tower smalare med hjärtmarkör och tydlig fyllnadsnivå (#593)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 166 (filter: heart-tower) — catalog:socialgoal:likes:heart-tower:portrait

## 2026-10-12 — 12 referenser skrivna

- **Motiv:** Top Streak Flip läsbar i liten storlek: platta, textgolv och kompakt ring (PR #601)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 12 av 166 (filter: pgstreak) — catalog:pgstreak:emerald-grove, catalog:pgstreak:emerald-wings, catalog:pgstreak:frost-crystal, catalog:pgstreak:frost-wings, catalog:pgstreak:inferno, catalog:pgstreak:inferno-wings, catalog:pgstreak:neon-circuit, catalog:pgstreak:neon-wings, catalog:pgstreak:rose-wings, catalog:pgstreak:royal-gold, catalog:pgstreak:royal-wings, catalog:pgstreak:violet-orchid

## 2026-10-12 — 20 referenser skrivna

- **Motiv:** Battle MVP-ramar läsbara i litet format: platta, minsta namnstorlek, kompakt läge (PR #603)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 20 av 166 (filter: battlemvp) — catalog:battlemvp:aurora, catalog:battlemvp:celebration:coronation, catalog:battlemvp:celebration:gold-ribbon, catalog:battlemvp:celebration:lion-clash, catalog:battlemvp:celebration:moon, catalog:battlemvp:celebration:pearl, catalog:battlemvp:celebration:portal, catalog:battlemvp:celebration:rosegold, catalog:battlemvp:celebration:wings, catalog:battlemvp:cyber, catalog:battlemvp:frame:dark-wings, catalog:battlemvp:frame:dragon-fire, catalog:battlemvp:frame:laurel-star, catalog:battlemvp:frame:nautical-helm, catalog:battlemvp:frame:royal-ribbon, catalog:battlemvp:frame:shadow-star, catalog:battlemvp:inferno, catalog:battlemvp:royal, catalog:battlemvp:samurai, catalog:battlemvp:storm

## 2026-10-12 — 166 referenser skrivna

- **Motiv:** Topplistorna läsbara i liten storlek: platta, 12 px-golv, kompaktläge, ett mynt (PR #604) — Top Like, Top Coins, Top Points och Top Gift
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 166

## 2026-10-14 — 1 referenser skrivna

- **Motiv:** Fan Level 50: fyra nya mallar (Fly Love, Zeus, Örnen, Lejonkungen), gamla bilden borttagen
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 166 (filter: fanlevel50) — catalog:fanlevel50:royal

## 2026-10-14 — 1 referenser skrivna

- **Motiv:** Fan Level 50: Fly Love i samma 2:3-format som de andra tre mallarna
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 166 (filter: fanlevel50) — catalog:fanlevel50:royal

## 2026-10-14 — 4 referenser skrivna

- **Motiv:** Fan Level 50: referenser för de nya mallarna Zeus, Örnen och Lejonkungen (#607)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 4 av 169 (filter: fanlevel50) — catalog:fanlevel50:lejon, catalog:fanlevel50:ornen, catalog:fanlevel50:royal, catalog:fanlevel50:zeus

## 2026-10-12 — 18 referenser skrivna

- **Motiv:** Gifter/Fan Level Up läsbara i liten storlek, duo-layouterna lagade (PR #605)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 18 av 166 (filter: level) — catalog:fanlevel50:royal, catalog:fanlevel:layout:badgereveal, catalog:fanlevel:layout:duo, catalog:fanlevel:layout:heartbeat, catalog:fanlevel:layout:hearts, catalog:fanlevel:layout:hero, catalog:fanlevel:layout:loyalty, catalog:fanlevel:layout:ribbon, catalog:fanlevel:layout:stack, catalog:gifterlevel:duo, catalog:gifterlevel:flip, catalog:gifterlevel:number, catalog:gifterlevel:orbitlevel, catalog:gifterlevel:profile, catalog:gifterlevel:reveal, catalog:gifterlevel:risingtier, catalog:gifterlevel:sidebadge, catalog:gifterlevel:stack

## 2026-10-15 — 99 referenser skrivna

- **Motiv:** Textkontur i overlay-utgangen (#608): namn och siffror far tat kontur dar kontrasten mot vit eller svart inte racker
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 99 av 169 (filter: catalog:battlemvp:,catalog:fanlevel,catalog:followeralert,catalog:gifterlevel,catalog:guardianemblem,catalog:lastx,catalog:pggoal,catalog:pgpodium,prism-vertical,catalog:skattkista,catalog:topgift:premium:royal,catalog:topstreak,catalog:socialgoal) — catalog:battlemvp:aurora, catalog:battlemvp:celebration:coronation, catalog:battlemvp:celebration:gold-ribbon, catalog:battlemvp:celebration:lion-clash, catalog:battlemvp:celebration:moon, catalog:battlemvp:celebration:pearl, catalog:battlemvp:celebration:portal, catalog:battlemvp:celebration:rosegold, catalog:battlemvp:celebration:wings, catalog:battlemvp:cyber, catalog:battlemvp:frame:dark-wings, catalog:battlemvp:frame:dragon-fire, catalog:battlemvp:frame:laurel-star, catalog:battlemvp:frame:nautical-helm, catalog:battlemvp:frame:royal-ribbon, catalog:battlemvp:frame:shadow-star, catalog:battlemvp:inferno, catalog:battlemvp:royal, catalog:battlemvp:samurai, catalog:battlemvp:storm, catalog:fanlevel50:lejon, catalog:fanlevel50:ornen, catalog:fanlevel50:royal, catalog:fanlevel50:zeus, catalog:fanlevel:layout:badgereveal, catalog:fanlevel:layout:duo, catalog:fanlevel:layout:heartbeat, catalog:fanlevel:layout:hearts, catalog:fanlevel:layout:hero, catalog:fanlevel:layout:loyalty, catalog:fanlevel:layout:ribbon, catalog:fanlevel:layout:stack, catalog:followeralert:blush, catalog:followeralert:gold, catalog:followeralert:ocean, catalog:gifterlevel:duo, catalog:gifterlevel:flip, catalog:gifterlevel:number, catalog:gifterlevel:orbitlevel, catalog:gifterlevel:profile, catalog:gifterlevel:reveal, catalog:gifterlevel:risingtier, catalog:gifterlevel:sidebadge, catalog:gifterlevel:stack, catalog:guardianemblem:1, catalog:guardianemblem:2, catalog:guardianemblem:3, catalog:guardianemblem:4, catalog:guardianemblem:model:emerald, catalog:guardianemblem:model:sapphire, catalog:lastx:angelGold, catalog:lastx:badge, catalog:lastx:card, catalog:lastx:crownBanner, catalog:lastx:dragonFlame, catalog:lastx:iceKing, catalog:lastx:neonCyber, catalog:lastx:royal, catalog:lastx:royalAmethyst, catalog:lastx:skew, catalog:lastx:stack, catalog:pggoal:1, catalog:pggoal:2, catalog:pggoal:3, catalog:pggoal:4, catalog:pggoal:5, catalog:pggoal:6, catalog:pggoal:7, catalog:pggoal:8, catalog:pggoal:9, catalog:pgpodium:celestial-serpent, catalog:pgpodium:diamond-halo, catalog:pgpodium:frostfire-crown, catalog:pgpodium:gilded-lion, catalog:pgpodium:midnight-butterfly, catalog:pgpodium:moonlit-sakura, catalog:pgpodium:neon-valkyrie, catalog:pgpodium:none, catalog:pgpodium:obsidian-dragon, catalog:pgpodium:ocean-oracle, catalog:pgpodium:royal-phoenix, catalog:pgpodium:stellar-emperor, catalog:pgpodium:thunder-warden, catalog:ranking:templateTopCoins:prism-vertical, catalog:ranking:templateTopPoints:prism-vertical, catalog:skattkista:kista, catalog:skattkista:pill, catalog:socialgoal:diamonds:diamond-orbit:circle, catalog:socialgoal:diamonds:diamond-rail:landscape, catalog:socialgoal:diamonds:diamond-tower:portrait, catalog:socialgoal:followers:crown-orbit:circle, catalog:socialgoal:followers:crown-rail:landscape, catalog:socialgoal:followers:crown-tower:portrait, catalog:socialgoal:likes:heart-orbit:circle, catalog:socialgoal:likes:heart-rail:landscape, catalog:socialgoal:likes:heart-tower:portrait, catalog:topgift:premium:royal, catalog:toplike:prism-vertical, catalog:topstreak

## 2026-10-15 — 21 referenser skrivna

- **Motiv:** Kontur (#608) ovanpå läsbara level-widgetar (#605): level-bilderna tas om efter sammanslagningen
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 21 av 169 (filter: level) — catalog:fanlevel50:lejon, catalog:fanlevel50:ornen, catalog:fanlevel50:royal, catalog:fanlevel50:zeus, catalog:fanlevel:layout:badgereveal, catalog:fanlevel:layout:duo, catalog:fanlevel:layout:heartbeat, catalog:fanlevel:layout:hearts, catalog:fanlevel:layout:hero, catalog:fanlevel:layout:loyalty, catalog:fanlevel:layout:ribbon, catalog:fanlevel:layout:stack, catalog:gifterlevel:duo, catalog:gifterlevel:flip, catalog:gifterlevel:number, catalog:gifterlevel:orbitlevel, catalog:gifterlevel:profile, catalog:gifterlevel:reveal, catalog:gifterlevel:risingtier, catalog:gifterlevel:sidebadge, catalog:gifterlevel:stack

## 2026-10-16 — 4 referenser skrivna

- **Motiv:** Fan Level 50: will-change borttaget fran bandet (suddigt nar overlayen skalas upp i OBS) - kortet rastreras skarpare, PR #614
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 4 av 169 (filter: fanlevel50) — catalog:fanlevel50:lejon, catalog:fanlevel50:ornen, catalog:fanlevel50:royal, catalog:fanlevel50:zeus

## 2026-10-16 — 9 referenser skrivna

- **Motiv:** Goals: svart skiva och etikettplatta bortnyckade ur circle-like/-follower/-diamond.png, PR #615
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 9 av 169 (filter: socialgoal) — catalog:socialgoal:diamonds:diamond-orbit:circle, catalog:socialgoal:diamonds:diamond-rail:landscape, catalog:socialgoal:diamonds:diamond-tower:portrait, catalog:socialgoal:followers:crown-orbit:circle, catalog:socialgoal:followers:crown-rail:landscape, catalog:socialgoal:followers:crown-tower:portrait, catalog:socialgoal:likes:heart-orbit:circle, catalog:socialgoal:likes:heart-rail:landscape, catalog:socialgoal:likes:heart-tower:portrait

## 2026-10-17 — 13 referenser skrivna

- **Motiv:** Top Gifter Podium omdesignat (PR 618): tätare platser, neontext, krona i ramens färg, siffror 1 2 3, inga pulser, läsbart mot ljus bakgrund
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 13 av 166 (filter: pgpodium) — catalog:pgpodium:celestial-serpent, catalog:pgpodium:diamond-halo, catalog:pgpodium:frostfire-crown, catalog:pgpodium:gilded-lion, catalog:pgpodium:midnight-butterfly, catalog:pgpodium:moonlit-sakura, catalog:pgpodium:neon-valkyrie, catalog:pgpodium:none, catalog:pgpodium:obsidian-dragon, catalog:pgpodium:ocean-oracle, catalog:pgpodium:royal-phoenix, catalog:pgpodium:stellar-emperor, catalog:pgpodium:thunder-warden

## 2026-10-17 — 2 referenser skrivna

- **Motiv:** Top Gift Design 1-3 (PR 622): kronan och strålarna i Design 1, ny markup i Design 2, nytt tema fokus
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 166 (filter: topgift:premium) — catalog:topgift:premium:neon, catalog:topgift:premium:royal

## 2026-10-17 — 1 referenser skrivna

- **Motiv:** Ny referens för Top Gift Design 3 (fokus, #622) — nyckeln fanns inte i kartan när #622 togs
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 159 (filter: topgift:premium:fokus) — catalog:topgift:premium:fokus

## 2026-10-17 — 3 referenser skrivna

- **Motiv:** Nya referenser för Top Streak · Design 1–3 (#628)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 162 (filter: topstreak:design) — catalog:topstreak:design:1, catalog:topstreak:design:2, catalog:topstreak:design:3

## 2026-10-18 — 162 referenser skrivna

- **Motiv:** F02: katalogen skapar widgetar inom 432-duken — Last X, liggande giftcampaign och äldre socialgoal fick ny standardbredd
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-19 — 162 referenser skrivna

- **Motiv:** Storleksrättningen 2026-10-18: Guardians profilcirkel, Battle MVP-porträtt och Pro-podiets rot ändrades när förvrängningen togs bort
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-19 — 162 referenser skrivna

- **Motiv:** Top Gift/Signal Orbit i panelramen (showGift, färgarv)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-19 — 162 referenser skrivna

- **Motiv:** Last-X: svenska rubriker i panelflytten
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-19 — 162 referenser skrivna

- **Motiv:** Follower-etiketten läsbar (12 px i accentfärg) i alertflytten
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-19 — 162 referenser skrivna

- **Motiv:** Mål och kampanj i panelflytten (goal-motion, Heart Me, kampanjarv)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-19 — 162 referenser skrivna

- **Motiv:** Top Streak i panelflytten (färgarv i renderarna)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-19 — 162 referenser skrivna

- **Motiv:** Playground-sandlåda (ctx i renderaren)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-20 — 162 referenser skrivna

- **Motiv:** Last-X standardtexter på svenska
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-20 — 162 referenser skrivna

- **Motiv:** Slutgranskningen: nollägen, Goal Pro-text, Heart Me-glöd, Social Goal, Top Streak-vila, Last-X svenska
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-20 — 162 referenser skrivna

- **Motiv:** Slutgranskningens andra omgång, Guardian/Fan/Gifter på sin plats, ranking i nolläge, utan bildväljare, Gift Campaign-flikar
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-20 — 162 referenser skrivna

- **Motiv:** Slutgranskningen efter ihopslagning med main
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-21 — 162 referenser skrivna

- **Motiv:** Enheten mynt blir coins (Signal Orbit, Top Gift Fokus)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-21 — 162 referenser skrivna

- **Motiv:** Top Streak Design 1-3: talet lika stort som texten
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 162

## 2026-10-22 — 6 referenser skrivna

- **Motiv:** Heart Me-teman dark/ocean/midnight/citrus fick egna färger och Last-X Royal visar namnet
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 6 av 162 (filter: catalog:heartgoal:dark,catalog:heartgoal:ocean,catalog:heartgoal:midnight,catalog:heartgoal:citrus,catalog:lastx:royal) — catalog:heartgoal:citrus, catalog:heartgoal:dark, catalog:heartgoal:midnight, catalog:heartgoal:ocean, catalog:lastx:royal, catalog:lastx:royalAmethyst

## 2026-10-22 — 2 referenser skrivna

- **Motiv:** Koi Pearl och Masquerade tillbaka i katalogen som WebM med alfa (B-001/B-002 åtgärdat)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 164 (filter: koiPearl,masquerade) — catalog:glovesnipe:koiPearl:pack:2, catalog:glovesnipe:masquerade:pack:2

## 2026-10-23 — 2 referenser skrivna

- **Motiv:** Koi Pearl och Masquerade: ny silhuettnyckel, inget grått dis eller grå kantglöd
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 164 (filter: koiPearl,masquerade) — catalog:glovesnipe:koiPearl:pack:2, catalog:glovesnipe:masquerade:pack:2

## 2026-10-25 — 2 referenser skrivna

- **Motiv:** Låtönskningar: kommandot visas som !play i stället för !önska (#704)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 164 (filter: latonskningar) — catalog:latonskningar:spotify, catalog:latonskningar:youtube

## 2026-10-25 — 3 referenser skrivna

- **Motiv:** Guld · Silver · Brons (design nr 4): tre nya katalognycklar för Top Like, Top Coins och Top Points (#705)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 167 (filter: metall) — catalog:ranking:templateTopCoins:metall, catalog:ranking:templateTopPoints:metall, catalog:toplike:metall

## 2026-10-25 — 4 referenser skrivna

- **Motiv:** Boxgame-klocka (ny katalognyckel) och Guld · Silver · Brons med minsta namnbredd
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 4 av 168 (filter: metall,boxgame) — catalog:boxgame, catalog:ranking:templateTopCoins:metall, catalog:ranking:templateTopPoints:metall, catalog:toplike:metall

## 2026-10-25 — 1 referenser skrivna

- **Motiv:** Boxgame-klocka utan studions standardlåda (12 px padding flyttade och klippte klockan)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 168 (filter: boxgame) — catalog:boxgame

## 2026-10-25 — 9 referenser skrivna

- **Motiv:** Hjärtan & moln: nio nya katalognycklar (heartcloud) behöver referensbilder
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 9 av 177 (filter: heartcloud) — catalog:heartcloud:blixt, catalog:heartcloud:fallande, catalog:heartcloud:glodande, catalog:heartcloud:hjartmoln, catalog:heartcloud:kristall, catalog:heartcloud:levande, catalog:heartcloud:organiskt, catalog:heartcloud:profilhjartan, catalog:heartcloud:stjarnstoft

## 2026-10-25 — 2 referenser skrivna

- **Motiv:** Social-alert: två nya katalognycklar (Glanskort och Ikon som öppnas)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 170 (filter: socialalert) — catalog:socialalert:glans, catalog:socialalert:kapsel

## 2026-11-02 — 1 referenser skrivna

- **Motiv:** Bertil paket: katalognyckeln catalog:vyrapaket:bertil behöver referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 180 (filter: vyrapaket) — catalog:vyrapaket:bertil

## 2026-11-04 — 3 referenser skrivna

- **Motiv:** Voltage visar värdet under namnet som standard (David 2026-11-04: Ja, som standard) — tre Voltage-nycklar får ny bild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 143 (filter: voltage) — catalog:ranking:templateTopCoins:voltage, catalog:ranking:templateTopPoints:voltage, catalog:toplike:voltage

## 2026-11-05 — 6 referenser skrivna

- **Motiv:** Fan Level Up: sex nya hjärtmodeller (PR 732)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 6 av 149 (filter: catalog:fanlevel:layout:ascend,catalog:fanlevel:layout:heartreveal,catalog:fanlevel:layout:heartgift,catalog:fanlevel:layout:goldenstage,catalog:fanlevel:layout:heartlift,catalog:fanlevel:layout:luminous) — catalog:fanlevel:layout:ascend, catalog:fanlevel:layout:goldenstage, catalog:fanlevel:layout:heartgift, catalog:fanlevel:layout:heartlift, catalog:fanlevel:layout:heartreveal, catalog:fanlevel:layout:luminous

## 2026-11-06 — 12 referenser skrivna

- **Motiv:** Sex nya katalognycklar: Gift Campaign Fokus, Classic och Gåvoflöde (PR 733)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 12 av 149 (filter: giftcampaign) — catalog:giftcampaign:classic:landscape, catalog:giftcampaign:classic:portrait, catalog:giftcampaign:emerald:landscape, catalog:giftcampaign:emerald:portrait, catalog:giftcampaign:flode:landscape, catalog:giftcampaign:flode:portrait, catalog:giftcampaign:fokus:landscape, catalog:giftcampaign:fokus:portrait, catalog:giftcampaign:gold:landscape, catalog:giftcampaign:gold:portrait, catalog:giftcampaign:platinum:landscape, catalog:giftcampaign:platinum:portrait

## 2026-11-06 — 12 referenser skrivna

- **Motiv:** Gift Campaign-modellerna utan studioram (marginalen kapade gåvoraden)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 12 av 155 (filter: giftcampaign) — catalog:giftcampaign:classic:landscape, catalog:giftcampaign:classic:portrait, catalog:giftcampaign:emerald:landscape, catalog:giftcampaign:emerald:portrait, catalog:giftcampaign:flode:landscape, catalog:giftcampaign:flode:portrait, catalog:giftcampaign:fokus:landscape, catalog:giftcampaign:fokus:portrait, catalog:giftcampaign:gold:landscape, catalog:giftcampaign:gold:portrait, catalog:giftcampaign:platinum:landscape, catalog:giftcampaign:platinum:portrait

## 2026-11-06 — 1 referenser skrivna

- **Motiv:** Chattavatar: katalognyckeln catalog:vyrapaket:chattavatar behöver referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 156 (filter: vyrapaket:chattavatar) — catalog:vyrapaket:chattavatar

## 2026-11-07 — 1 referenser skrivna

- **Motiv:** Textraden ersätter Egen text (catalog:custom:text): ny modell med rubrik, stil och nya standardmått, David 2026-11-07
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 148 (filter: custom:text) — catalog:custom:text

## 2026-11-07 — 1 referenser skrivna

- **Motiv:** Låtönskningar · Spotify får två designer i mörk VYRA-lila (Spotifykö, Ren musikrad) med Spotifys kö och ett märkt exempel i studion, David 2026-11-07
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 148 (filter: latonskningar:spotify) — catalog:latonskningar:spotify

## 2026-11-08 — 3 referenser skrivna

- **Motiv:** Viewer Showcase: tre nya katalognycklar (takeover, halo, spotlight), David 2026-11-07
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 151 (filter: vyrapaket:showcase) — catalog:vyrapaket:showcase:halo, catalog:vyrapaket:showcase:spotlight, catalog:vyrapaket:showcase:takeover

## 2026-11-08 — 3 referenser skrivna

- **Motiv:** Energimätaren (Health Bar): tre nya katalognycklar (vital, arcade, minimal), David 2026-11-07
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 154 (filter: vyrapaket:energi) — catalog:vyrapaket:energi:arcade, catalog:vyrapaket:energi:minimal, catalog:vyrapaket:energi:vital

## 2026-11-08 — 5 referenser skrivna

- **Motiv:** Ordjakten, Quiz (tre designer) och Match 1 vs 1: fem nya katalognycklar, David 2026-11-07
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 5 av 159 (filter: vyrapaket:ordjakten,vyrapaket:quiz,vyrapaket:match) — catalog:vyrapaket:match:1v1, catalog:vyrapaket:ordjakten, catalog:vyrapaket:quiz:fragerad, catalog:vyrapaket:quiz:quizshow, catalog:vyrapaket:quiz:spelkort

## 2026-11-08 — 6 referenser skrivna

- **Motiv:** Quiz och Energimätaren: fasta radhöjder och kanter som inre skuggor (likformig storlek), David 2026-11-08
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 6 av 159 (filter: vyrapaket:quiz,vyrapaket:energi) — catalog:vyrapaket:energi:arcade, catalog:vyrapaket:energi:minimal, catalog:vyrapaket:energi:vital, catalog:vyrapaket:quiz:fragerad, catalog:vyrapaket:quiz:quizshow, catalog:vyrapaket:quiz:spelkort

## 2026-11-09 — 160 referenser skrivna

- **Motiv:** Ny katalognyckel catalog:vyrapaket:chattavatar:2 (PR #750) — förra körningen tog bilden men pushen studsade
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 160

## 2026-11-10 — 1 referenser skrivna

- **Motiv:** Ny katalognyckel catalog:toplike:ljusring (Top Like Neonramar) behöver referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 160 (filter: toplike:ljusring) — catalog:toplike:ljusring

## 2026-11-11 — 5 referenser skrivna

- **Motiv:** Neonramar har ett katalogkort per läge: fyra nya nycklar catalog:toplike:ljusring:<läge> behöver referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 5 av 164 (filter: toplike:ljusring) — catalog:toplike:ljusring, catalog:toplike:ljusring:hoger, catalog:toplike:ljusring:liggande, catalog:toplike:ljusring:staende, catalog:toplike:ljusring:vanster

## 2026-11-12 — 7 referenser skrivna

- **Motiv:** Sju nya Battle MVP-firanden (ram-*) från #769 saknar referensbild och håller main röd
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 7 av 171 (filter: battlemvp:celebration:ram-) — catalog:battlemvp:celebration:ram-aurora, catalog:battlemvp:celebration:ram-cyber, catalog:battlemvp:celebration:ram-ice, catalog:battlemvp:celebration:ram-inferno, catalog:battlemvp:celebration:ram-royal, catalog:battlemvp:celebration:ram-samurai, catalog:battlemvp:celebration:ram-storm

## 2026-11-14 — 1 referenser skrivna

- **Motiv:** Nytt battle-paket Neon Miami (helbild 9:16) - ny katalognyckel
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 172 (filter: neonMiami) — catalog:glovesnipe:neonMiami:pack:2

## 2026-11-14 — 1 referenser skrivna

- **Motiv:** Nytt helbildspaket Samurai Storm: referens för katalogkortet
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 173 (filter: samuraiStorm) — catalog:glovesnipe:samuraiStorm:pack:2

## 2026-11-15 — 1 referenser skrivna

- **Motiv:** Nytt battle-paket Street Art (helbild 9:16)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 174 (filter: streetArt) — catalog:glovesnipe:streetArt:pack:2

## 2026-11-15 — 1 referenser skrivna

- **Motiv:** Nytt battle-paket Ice Frost (helbild 9:16)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 175 (filter: iceFrost) — catalog:glovesnipe:iceFrost:pack:2

## 2026-11-15 — 1 referenser skrivna

- **Motiv:** Nytt battle-paket Jungle Spirit (helbild 9:16)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 176 (filter: jungleSpirit) — catalog:glovesnipe:jungleSpirit:pack:2

## 2026-11-15 — 1 referenser skrivna

- **Motiv:** Nytt battle-paket Golden Holiday (helbild 9:16)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 177 (filter: goldenHoliday) — catalog:glovesnipe:goldenHoliday:pack:2

## 2026-11-22 — 6 referenser skrivna

- **Motiv:** Gift Campaign: gåvoraden syns fullt, stående rader klipps inte, Gåvoflödets kanter tonas mjukt (PR 827)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 6 av 177 (filter: giftcampaign:fokus,giftcampaign:classic,giftcampaign:flode) — catalog:giftcampaign:classic:landscape, catalog:giftcampaign:classic:portrait, catalog:giftcampaign:flode:landscape, catalog:giftcampaign:flode:portrait, catalog:giftcampaign:fokus:landscape, catalog:giftcampaign:fokus:portrait

## 2026-11-23 — 1 referenser skrivna

- **Motiv:** Ny widget Chattavatar 3 (flanell) i katalogen (PR 830/832)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 178 (filter: chattavatar:3) — catalog:vyrapaket:chattavatar:3

## 2026-11-23 — 1 referenser skrivna

- **Motiv:** Ordjaktens räknare uppe till höger går från 1 / 32 till 1 / 93 eftersom ordlistan växte med svåra ord. Avsedd ändring.
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 178 (filter: ordjakten) — catalog:vyrapaket:ordjakten

## 2026-11-23 — 1 referenser skrivna

- **Motiv:** Ordjakten: nya svåra ord i #833/#834 ändrade widgetens text, referensen var från förra ordlistan
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 178 (filter: ordjakten) — catalog:vyrapaket:ordjakten

## 2026-11-29 — 3 referenser skrivna

- **Motiv:** Nya Gift Campaign-modeller: Gåvokarusell, Guldrad och Neonraden
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 181 (filter: giftcampaign:karusell,giftcampaign:guldrad,giftcampaign:neonrad) — catalog:giftcampaign:guldrad:landscape, catalog:giftcampaign:karusell:landscape, catalog:giftcampaign:neonrad:landscape

## 2026-11-30 — 5 referenser skrivna

- **Motiv:** Like Fountain: fem nya katalogkort, ett per hjärtmodell (#859)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 5 av 186 (filter: likefountain:portal:modell) — catalog:likefountain:portal:modell:chrome, catalog:likefountain:portal:modell:comic, catalog:likefountain:portal:modell:glass, catalog:likefountain:portal:modell:neon, catalog:likefountain:portal:modell:split

## 2026-12-03 — 4 referenser skrivna

- **Motiv:** Top Gift-rutan följer profilsidan: lådan krymper till innehållet (b9ad52ab), Signal Orbit-roten 184 px
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 4 av 186 (filter: catalog:topgift:premium:,catalog:ranking:templateTopCoins:signal-orbit) — catalog:ranking:templateTopCoins:signal-orbit, catalog:topgift:premium:fokus, catalog:topgift:premium:neon, catalog:topgift:premium:royal

## 2026-12-03 — 2 referenser skrivna

- **Motiv:** Gifter Level Ups diamantmärke utan fyrkantig bakgrund (genomskinlig PNG)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 186 (filter: gifterlevel:number,gifterlevel:profile) — catalog:gifterlevel:number, catalog:gifterlevel:profile

## 2026-12-03 — 15 referenser skrivna

- **Motiv:** Battle MVP: MVP och namnet i studions typsnitt Archivo, upprätt i stället för kursiv Georgia (David 2026-12-03)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 15 av 186 (filter: battlemvp) — catalog:battlemvp:aurora, catalog:battlemvp:celebration:gold-ribbon, catalog:battlemvp:celebration:lion-clash, catalog:battlemvp:celebration:ram-aurora, catalog:battlemvp:celebration:ram-cyber, catalog:battlemvp:celebration:ram-ice, catalog:battlemvp:celebration:ram-inferno, catalog:battlemvp:celebration:ram-royal, catalog:battlemvp:celebration:ram-samurai, catalog:battlemvp:celebration:ram-storm, catalog:battlemvp:cyber, catalog:battlemvp:inferno, catalog:battlemvp:royal, catalog:battlemvp:samurai, catalog:battlemvp:storm

## 2026-12-03 — 65 referenser skrivna

- **Motiv:** Rutan krymper till innehallet (widget-lada.js): Last-X, Battle MVP, podiet, Fan/Gifter Level, Guardian
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 65 av 186 (filter: lastx,battlemvp,pgpodium,fanlevel,gifterlevel,guardianemblem) — catalog:battlemvp:aurora, catalog:battlemvp:celebration:gold-ribbon, catalog:battlemvp:celebration:lion-clash, catalog:battlemvp:celebration:ram-aurora, catalog:battlemvp:celebration:ram-cyber, catalog:battlemvp:celebration:ram-ice, catalog:battlemvp:celebration:ram-inferno, catalog:battlemvp:celebration:ram-royal, catalog:battlemvp:celebration:ram-samurai, catalog:battlemvp:celebration:ram-storm, catalog:battlemvp:cyber, catalog:battlemvp:inferno, catalog:battlemvp:royal, catalog:battlemvp:samurai, catalog:battlemvp:storm, catalog:fanlevel50:royal, catalog:fanlevel:layout:ascend, catalog:fanlevel:layout:badgereveal, catalog:fanlevel:layout:duo, catalog:fanlevel:layout:goldenstage, catalog:fanlevel:layout:heartbeat, catalog:fanlevel:layout:heartgift, catalog:fanlevel:layout:heartlift, catalog:fanlevel:layout:heartreveal, catalog:fanlevel:layout:hearts, catalog:fanlevel:layout:hero, catalog:fanlevel:layout:loyalty, catalog:fanlevel:layout:luminous, catalog:fanlevel:layout:ribbon, catalog:fanlevel:layout:stack, catalog:gifterlevel:duo, catalog:gifterlevel:flip, catalog:gifterlevel:number, catalog:gifterlevel:orbitlevel, catalog:gifterlevel:profile, catalog:gifterlevel:reveal, catalog:gifterlevel:risingtier, catalog:gifterlevel:sidebadge, catalog:gifterlevel:stack, catalog:guardianemblem:model:emerald, catalog:guardianemblem:model:sapphire, catalog:lastx:angelGold, catalog:lastx:badge, catalog:lastx:card, catalog:lastx:crownBanner, catalog:lastx:dragonFlame, catalog:lastx:iceKing, catalog:lastx:neonCyber, catalog:lastx:royal, catalog:lastx:royalAmethyst, catalog:lastx:skew, catalog:lastx:stack, catalog:pgpodium:celestial-serpent, catalog:pgpodium:diamond-halo, catalog:pgpodium:frostfire-crown, catalog:pgpodium:gilded-lion, catalog:pgpodium:midnight-butterfly, catalog:pgpodium:moonlit-sakura, catalog:pgpodium:neon-valkyrie, catalog:pgpodium:none, catalog:pgpodium:obsidian-dragon, catalog:pgpodium:ocean-oracle, catalog:pgpodium:royal-phoenix, catalog:pgpodium:stellar-emperor, catalog:pgpodium:thunder-warden

## 2026-12-04 — 15 referenser skrivna

- **Motiv:** Battle MVP: MVP rak i Inferno, Storm och Dragon Fire
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 15 av 186 (filter: battlemvp) — catalog:battlemvp:aurora, catalog:battlemvp:celebration:gold-ribbon, catalog:battlemvp:celebration:lion-clash, catalog:battlemvp:celebration:ram-aurora, catalog:battlemvp:celebration:ram-cyber, catalog:battlemvp:celebration:ram-ice, catalog:battlemvp:celebration:ram-inferno, catalog:battlemvp:celebration:ram-royal, catalog:battlemvp:celebration:ram-samurai, catalog:battlemvp:celebration:ram-storm, catalog:battlemvp:cyber, catalog:battlemvp:inferno, catalog:battlemvp:royal, catalog:battlemvp:samurai, catalog:battlemvp:storm

## 2026-12-04 — 186 referenser skrivna

- **Motiv:** Widgetar på svenska (namn, designnamn, standardtexter) och Egen text utan emoji
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** alla 186

## 2026-12-05 — 6 referenser skrivna

- **Motiv:** Chattavatar 4 (#886) saknade referens; likemålen heter nu LIKEMÅL (#887)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 6 av 186 (filter: chattavatar,socialgoal:likes) — catalog:socialgoal:likes:heart-orbit:circle, catalog:socialgoal:likes:heart-rail:landscape, catalog:socialgoal:likes:heart-tower:portrait, catalog:vyrapaket:chattavatar, catalog:vyrapaket:chattavatar:2, catalog:vyrapaket:chattavatar:3

## 2026-12-05 — 4 referenser skrivna

- **Motiv:** Chattavatar 4 (#886) saknade referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 4 av 187 (filter: chattavatar) — catalog:vyrapaket:chattavatar, catalog:vyrapaket:chattavatar:2, catalog:vyrapaket:chattavatar:3, catalog:vyrapaket:chattavatar:4

## 2026-12-08 — 1 referenser skrivna

- **Motiv:** Ny widget Kulrace (catalog:vyrapaket:kulrace) saknar referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 188 (filter: kulrace) — catalog:vyrapaket:kulrace

## 2026-12-08 — 1 referenser skrivna

- **Motiv:** Ny widget Dragkamp (catalog:vyrapaket:dragkamp) saknar referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 189 (filter: dragkamp) — catalog:vyrapaket:dragkamp

## 2026-12-09 — 1 referenser skrivna

- **Motiv:** Ny widget Fiska (catalog:vyrapaket:fiska) saknar referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 190 (filter: fiska) — catalog:vyrapaket:fiska

## 2026-12-10 — 1 referenser skrivna

- **Motiv:** Ringkungen: ny katalognyckel catalog:vyrapaket:ringkung
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: ringkung) — catalog:vyrapaket:ringkung

## 2026-12-10 — 1 referenser skrivna

- **Motiv:** Chattavatar 2: nya kläder (TU-tröjan)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: chattavatar:2) — catalog:vyrapaket:chattavatar:2

## 2026-12-11 — 1 referenser skrivna

- **Motiv:** Kulrace: ny grafik i förhandsbilden (lampor, rörskenor, turbo och jordskalvsmätare), #913
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: kulrace) — catalog:vyrapaket:kulrace

## 2026-12-11 — 1 referenser skrivna

- **Motiv:** Kulrace: lång bana med kamera ändrar förhandsbilden
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: kulrace) — catalog:vyrapaket:kulrace

## 2026-12-11 — 1 referenser skrivna

- **Motiv:** Kulrace: kartan visar starten
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: kulrace) — catalog:vyrapaket:kulrace

## 2026-12-11 — 1 referenser skrivna

- **Motiv:** Dragkamp: vid lika många drag står den först som nådde siffran först, så förhandsbildens topp 3 byter ordning
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: dragkamp) — catalog:vyrapaket:dragkamp

## 2026-12-11 — 1 referenser skrivna

- **Motiv:** Dragkamp utan tid: forhandsbildens klocka visar 0:40 till x3 i stallet for nedrakningen
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: dragkamp) — catalog:vyrapaket:dragkamp

## 2026-12-11 — 3 referenser skrivna

- **Motiv:** Quiz i tre rundor: rubriken visar RUNDA 1 · FRÅGA 1 / 5 i stallet for FRÅGA 1 / 3
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 191 (filter: quiz) — catalog:vyrapaket:quiz:fragerad, catalog:vyrapaket:quiz:quizshow, catalog:vyrapaket:quiz:spelkort

## 2026-12-11 — 1 referenser skrivna

- **Motiv:** Ordjakten: matcher om 10 ord, huvudet visar ORD 1 / 10
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: ordjakten) — catalog:vyrapaket:ordjakten

## 2026-12-11 — 1 referenser skrivna

- **Motiv:** Fiska: testkvällen utökad med tävling, storfisk och album
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: fiska) — catalog:vyrapaket:fiska

## 2026-12-11 — 2 referenser skrivna

- **Motiv:** Guardian-emblemets banderoll följer nu sändningens språk (vyra-sprak-sandning.js): svensk layout ger BESKYDDARE i stället för OBS-webbläsarens navigator.language (en-US gav GUARDIAN).
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 2 av 191 (filter: guardianemblem) — catalog:guardianemblem:model:emerald, catalog:guardianemblem:model:sapphire

## 2026-12-11 — 3 referenser skrivna

- **Motiv:** Energimätaren: kortet visar NIVÅ 1 bredvid rubriken
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 191 (filter: energi) — catalog:vyrapaket:energi:arcade, catalog:vyrapaket:energi:minimal, catalog:vyrapaket:energi:vital

## 2026-12-12 — 1 referenser skrivna

- **Motiv:** Bertil-paketet bytte scen från strandkaféet till ett gamer-rum med neonljus (ny grundbild och katalogbild)
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 191 (filter: vyrapaket:bertil) — catalog:vyrapaket:bertil

## 2026-12-23 — 3 referenser skrivna

- **Motiv:** Gåvotimer: tre nya katalognycklar catalog:vyrapaket:timer
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 3 av 192 (filter: vyrapaket:timer) — catalog:vyrapaket:timer:flip, catalog:vyrapaket:timer:led, catalog:vyrapaket:timer:ren

## 2026-12-23 — 1 referenser skrivna

- **Motiv:** Matchpoäng (catalog:vyrapaket:matchpoang) saknar referensbild och håller alla PR röda
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 193 (filter: matchpoang) — catalog:vyrapaket:matchpoang

## 2026-12-24 — 1 referenser skrivna

- **Motiv:** Namnskylt: ny katalognyckel catalog:vyrapaket:namnskylt saknar referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 194 (filter: vyrapaket:namnskylt) — catalog:vyrapaket:namnskylt

## 2026-12-27 — 13 referenser skrivna

- **Motiv:** Podiets radhöjd låst till Segoe UI, så att höjden är lika på alla datorer
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 13 av 194 (filter: pgpodium) — catalog:pgpodium:celestial-serpent, catalog:pgpodium:diamond-halo, catalog:pgpodium:frostfire-crown, catalog:pgpodium:gilded-lion, catalog:pgpodium:midnight-butterfly, catalog:pgpodium:moonlit-sakura, catalog:pgpodium:neon-valkyrie, catalog:pgpodium:none, catalog:pgpodium:obsidian-dragon, catalog:pgpodium:ocean-oracle, catalog:pgpodium:royal-phoenix, catalog:pgpodium:stellar-emperor, catalog:pgpodium:thunder-warden

## 2026-12-29 — 1 referenser skrivna

- **Motiv:** Nytt battle-paket Golden Crown saknar referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 195 (filter: glovesnipe:goldenCrown) — catalog:glovesnipe:goldenCrown:pack:2

## 2026-12-29 — 1 referenser skrivna

- **Motiv:** Ny widget Lagtavla saknar referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 196 (filter: lagtavla) — catalog:vyrapaket:lagtavla

## 2026-12-29 — 1 referenser skrivna

- **Motiv:** Lagtavlan visar exemplet i stallet for en tom yta
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 196 (filter: lagtavla) — catalog:vyrapaket:lagtavla

## 2026-12-31 — 1 referenser skrivna

- **Motiv:** Ny widget: LED-kameraram
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 173 (filter: ledram) — catalog:vyrapaket:ledram

## 2026-12-31 — 1 referenser skrivna

- **Motiv:** Ny katalognyckel catalog:vyrapaket:chattavatar:5 (PR #1015) behöver referensbild
- **Motor:** Google Chrome for Testing 151.0.7922.34
- **Nycklar:** 1 av 174 (filter: chattavatar:5) — catalog:vyrapaket:chattavatar:5
