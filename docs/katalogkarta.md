# Sanningens karta · widgetkatalogen

<!-- AUTO-GENERERAD. Redigera inte for hand. Kor `npm run karta`. -->

Genererad ur den **korande** katalogen i en riktig webblasare, inte ur kallkoden.
Det ar sjalva poangen: rubriker som pastod fel antal, knappar utan katalognyckel och
tva sektioner som aldrig byggdes sag alla korrekta ut i koden. Det syns bara nar man
startar sidan och raknar.

Commit: `093c9f49`

> **Vilken session kartan mott:** **utloggad**, utan konto och utan cloud-synk.
>
> Katalogen ser inte likadan ut inloggad och utloggad — kontobundna sektioner kan ha
> ett annat antal val. Kartan genereras i CI, dar ingen inloggning finns, sa siffrorna
> nedan ar den utloggade vyn. Kolumnerna Nyckel / Shadow / Ritar galler alla kort som
> faktiskt byggdes, och det ar de kolumnerna som ar vaktarna.

**Senast andrad / PR** letas med `git log -S` pa katalognyckeln, i koden — `docs/`,
`tests/` och `*.md` ar uteslutna, sa en fil som bara *namner* nyckeln kan inte vinna.
Ett tomt PR-falt betyder att andringen gick som en direktpush till main, inte att
proveniensen saknas: datumet bredvid ar anda matt.

## Sammanfattning

| | |
|---|---|
| Kort totalt | **208** |
| Sektioner | 38 |
| Med katalognyckel | 208 / 208 |
| Med shadow DOM-miniatyr | 170 / 208  ⚠️ |
| Ritar sin design | 208 / 208 |
| Tandningsregel i dokumentet | 0  (ska vara 0) |
| Layout rord av katalogen | 0 i minnet, 0 pa disk  (ska vara 0/0) |

Tandningsregeln for alerts bor i en shadow root och far inte finnas i
`document.styleSheets` — dar kunde den na overlayen. Se `tests/browser/thumb-leak.browser.test.js`.

## Per sektion

| Sektion | Kort | Nyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|---|
| TOPPLISTA · SAMMA DESIGN FÖR FLEST HJÄRTAN, FLEST MYNT OCH FLEST POÄNG | 18 | 18/18 | 18/18 | 18/18 | — | — |
| VYRA TOPPCOMBO | 4 | 4/4 | 0/4 ⚠️ | 4/4 | — | — |
| FÖLJAR-, HJÄRT- OCH DIAMANTMÅL · 18 RÖRLIGA DESIGNER | 18 | 18/18 | 9/18 ⚠️ | 18/18 | — | — |
| FANNIVÅ 50 · MILSTOLPE | 1 | 1/1 | 1/1 | 1/1 | — | — |
| FYRVERKERI & BUBBLOR · 4 DESIGNER | 4 | 4/4 | 4/4 | 4/4 | — | — |
| EGET INNEHÅLL | 3 | 3/3 | 3/3 | 3/3 | — | — |
| SENASTE HÄNDELSEN · VARJE DESIGN SEPARAT | 11 | 11/11 | 11/11 | 11/11 | — | — |
| GÅVOBURK · VARJE MODELL SEPARAT | 5 | 5/5 | 5/5 | 5/5 | — | — |
| GUARDIAN-EMBLEM | 2 | 2/2 | 2/2 | 2/2 | — | — |
| GÅVOKAMPANJ · LJUS OCH RÖRELSE | 9 | 9/9 | 9/9 | 9/9 | — | — |
| GÅVOKAMPANJ · EN GÅVA I FOKUS | 9 | 9/9 | 9/9 | 9/9 | — | — |
| HJÄRTFONTÄN | 6 | 6/6 | 6/6 | 6/6 | — | — |
| MATCHENS MVP · 6 DESIGNER | 6 | 6/6 | 6/6 | 6/6 | — | — |
| MATCHENS MVP · FIRANDE · 9 KOREOGRAFIER | 9 | 9/9 | 9/9 | 9/9 | — | — |
| Matchpaket · videoeffekter · 9 paket | 9 | 9/9 | 0/9 ⚠️ | 9/9 | — | — |
| NY FÖLJARE · 3 TEMAN | 3 | 3/3 | 3/3 | 3/3 | — | — |
| NY GÅVONIVÅ · VARJE MODELL SEPARAT | 9 | 9/9 | 9/9 | 9/9 | — | — |
| NY FANNIVÅ · 14 MODELLER | 14 | 14/14 | 14/14 | 14/14 | — | — |
| HEART ME-MÅL · VARJE TEMA SEPARAT | 12 | 12/12 | 12/12 | 12/12 | — | — |
| TOPPGÅVA · DESIGNVAL | 4 | 4/4 | 1/4 ⚠️ | 4/4 | — | — |
| GIVARPALLEN · VARJE RAM SEPARAT | 13 | 13/13 | 0/13 ⚠️ | 13/13 | — | — |
| BOXGAME | 1 | 1/1 | 1/1 | 1/1 | — | — |
| GÅVOTIMER | 3 | 3/3 | 3/3 | 3/3 | — | — |
| MATCHPOÄNG | 1 | 1/1 | 1/1 | 1/1 | — | — |
| HJÄRTAN & MOLN | 9 | 9/9 | 9/9 | 9/9 | — | — |
| BERTIL PAKET | 1 | 1/1 | 1/1 | 1/1 | — | — |
| CHATTAVATAR | 4 | 4/4 | 4/4 | 4/4 | — | — |
| TITTARFOKUS | 3 | 3/3 | 3/3 | 3/3 | — | — |
| ENERGIMÄTARE | 3 | 3/3 | 3/3 | 3/3 | — | — |
| ORDJAKTEN | 1 | 1/1 | 1/1 | 1/1 | — | — |
| KULRACE | 1 | 1/1 | 1/1 | 1/1 | — | — |
| DRAGKAMP | 1 | 1/1 | 1/1 | 1/1 | — | — |
| RINGKUNGEN | 1 | 1/1 | 1/1 | 1/1 | — | — |
| FISKA | 1 | 1/1 | 1/1 | 1/1 | — | — |
| QUIZ | 3 | 3/3 | 3/3 | 3/3 | — | — |
| SOCIALA KONTON | 2 | 2/2 | 2/2 | 2/2 | — | — |
| SKATTKISTA · LIVE | 2 | 2/2 | 2/2 | 2/2 | — | — |
| LÅTÖNSKNINGAR · LIVE | 2 | 2/2 | 2/2 | 2/2 | — | — |

## Varje kort

### TOPPLISTA · SAMMA DESIGN FÖR FLEST HJÄRTAN, FLEST MYNT OCH FLEST POÄNG

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Flest hjärtan | `catalog:toplike:voltage` | ✓ | ✓ | — | — |
| Flest mynt | `catalog:ranking:templateTopCoins:voltage` | ✓ | ✓ | — | — |
| Flest poäng | `catalog:ranking:templateTopPoints:voltage` | ✓ | ✓ | — | — |
| Flest hjärtan | `catalog:toplike:basic-v2` | ✓ | ✓ | — | — |
| Flest mynt | `catalog:ranking:templateTopCoins:basic-v2` | ✓ | ✓ | — | — |
| Flest poäng | `catalog:ranking:templateTopPoints:basic-v2` | ✓ | ✓ | — | — |
| Flest hjärtan | `catalog:toplike:prism-vertical` | ✓ | ✓ | — | — |
| Flest mynt | `catalog:ranking:templateTopCoins:prism-vertical` | ✓ | ✓ | — | — |
| Flest poäng | `catalog:ranking:templateTopPoints:prism-vertical` | ✓ | ✓ | — | — |
| Flest hjärtan | `catalog:toplike:prism-horizontal` | ✓ | ✓ | — | — |
| Flest mynt | `catalog:ranking:templateTopCoins:prism-horizontal` | ✓ | ✓ | — | — |
| Flest poäng | `catalog:ranking:templateTopPoints:prism-horizontal` | ✓ | ✓ | — | — |
| Flest hjärtan | `catalog:toplike:metall` | ✓ | ✓ | — | — |
| Flest mynt | `catalog:ranking:templateTopCoins:metall` | ✓ | ✓ | — | — |
| Flest poäng | `catalog:ranking:templateTopPoints:metall` | ✓ | ✓ | — | — |
| Flest hjärtan | `catalog:toplike:ljusring` | ✓ | ✓ | — | — |
| Flest hjärtan | `catalog:toplike:ljusring:vanster` | ✓ | ✓ | — | — |
| Flest hjärtan | `catalog:toplike:ljusring:hoger` | ✓ | ✓ | — | — |

### VYRA TOPPCOMBO

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Vändkort | `catalog:topstreak` | — ⚠️ | ✓ | — | — |
| Toppcombo · Design 1 | `catalog:topstreak:design:1` | — ⚠️ | ✓ | — | — |
| Toppcombo · Design 2 | `catalog:topstreak:design:2` | — ⚠️ | ✓ | — | — |
| Toppcombo · Design 3 | `catalog:topstreak:design:3` | — ⚠️ | ✓ | — | — |

### FÖLJAR-, HJÄRT- OCH DIAMANTMÅL · 18 RÖRLIGA DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Kronring | `catalog:socialgoal:followers:crown-orbit:circle` | ✓ | ✓ | — | — |
| Kronskena | `catalog:socialgoal:followers:crown-rail:landscape` | ✓ | ✓ | — | — |
| Krontorn | `catalog:socialgoal:followers:crown-tower:portrait` | ✓ | ✓ | — | — |
| Hjärtring | `catalog:socialgoal:likes:heart-orbit:circle` | ✓ | ✓ | — | — |
| Hjärtskena | `catalog:socialgoal:likes:heart-rail:landscape` | ✓ | ✓ | — | — |
| Hjärttorn | `catalog:socialgoal:likes:heart-tower:portrait` | ✓ | ✓ | — | — |
| Diamantring | `catalog:socialgoal:diamonds:diamond-orbit:circle` | ✓ | ✓ | — | — |
| Diamantskena | `catalog:socialgoal:diamonds:diamond-rail:landscape` | ✓ | ✓ | — | — |
| Diamanttorn | `catalog:socialgoal:diamonds:diamond-tower:portrait` | ✓ | ✓ | — | — |
| Mål Pro · Rak stapel | `catalog:pggoal:1` | — ⚠️ | ✓ | — | — |
| Mål Pro · Kapsel | `catalog:pggoal:2` | — ⚠️ | ✓ | — | — |
| Mål Pro · Ring | `catalog:pggoal:3` | — ⚠️ | ✓ | — | — |
| Mål Pro · Mätare | `catalog:pggoal:4` | — ⚠️ | ✓ | — | — |
| Mål Pro · Steg | `catalog:pggoal:5` | — ⚠️ | ✓ | — | — |
| Mål Pro · Bara siffra | `catalog:pggoal:6` | — ⚠️ | ✓ | — | — |
| Mål Pro · Stående | `catalog:pggoal:7` | — ⚠️ | ✓ | — | — |
| Mål Pro · Smal med pil | `catalog:pggoal:8` | — ⚠️ | ✓ | — | — |
| Mål Pro · Stående kapsel | `catalog:pggoal:9` | — ⚠️ | ✓ | — | — |

### FANNIVÅ 50 · MILSTOLPE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fannivå 50 | `catalog:fanlevel50:royal` | ✓ | ✓ | — | — |

### FYRVERKERI & BUBBLOR · 4 DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Supernova | `catalog:giftfireworks:supernova` | ✓ | ✓ | — | — |
| November | `catalog:giftfireworks:november` | ✓ | ✓ | — | — |
| Gåvoraketer | `catalog:giftfireworks:raketer` | ✓ | ✓ | — | — |
| Gåvobubblor | `catalog:giftbubbles` | ✓ | ✓ | — | — |

### EGET INNEHÅLL

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Text | `catalog:custom:text` | ✓ | ✓ | — | — |
| Bild | `catalog:custom:image` | ✓ | ✓ | — | — |
| Video | `catalog:custom:video` | ✓ | ✓ | — | — |

### SENASTE HÄNDELSEN · VARJE DESIGN SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Senaste händelsen · Kort | `catalog:lastx:card` | ✓ | ✓ | — | — |
| Senaste händelsen · Stapel | `catalog:lastx:stack` | ✓ | ✓ | — | — |
| Senaste händelsen · Snett | `catalog:lastx:skew` | ✓ | ✓ | — | — |
| Senaste händelsen · Bricka | `catalog:lastx:badge` | ✓ | ✓ | — | — |
| Senaste händelsen · Kröningen | `catalog:lastx:royal` | ✓ | ✓ | — | — |
| Senaste händelsen · Kronbanderoll | `catalog:lastx:crownBanner` | ✓ | ✓ | — | — |
| Senaste händelsen · Kunglig ametist | `catalog:lastx:royalAmethyst` | ✓ | ✓ | — | — |
| Senaste händelsen · Iskungen | `catalog:lastx:iceKing` | ✓ | ✓ | — | — |
| Senaste händelsen · Neoncyber | `catalog:lastx:neonCyber` | ✓ | ✓ | — | — |
| Senaste händelsen · Drakflamma | `catalog:lastx:dragonFlame` | ✓ | ✓ | — | — |
| Senaste händelsen · Ängelguld | `catalog:lastx:angelGold` | ✓ | ✓ | — | — |

### GÅVOBURK · VARJE MODELL SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Kungligt lejon | `catalog:giftjar:lion` | ✓ | ✓ | — | — |
| Glöddraken | `catalog:giftjar:dragon` | ✓ | ✓ | — | — |
| Stigande fenix | `catalog:giftjar:phoenix` | ✓ | ✓ | — | — |
| Midnattspantern | `catalog:giftjar:panther` | ✓ | ✓ | — | — |
| Safirpåfågeln | `catalog:giftjar:peacock` | ✓ | ✓ | — | — |

### GUARDIAN-EMBLEM

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Blå kristall | `catalog:guardianemblem:model:sapphire` | ✓ | ✓ | — | — |
| Grön aura | `catalog:guardianemblem:model:emerald` | ✓ | ✓ | — | — |

### GÅVOKAMPANJ · LJUS OCH RÖRELSE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fokus | `catalog:giftcampaign:fokus:landscape` | ✓ | ✓ | — | — |
| Fokus | `catalog:giftcampaign:fokus:portrait` | ✓ | ✓ | — | — |
| Klassisk | `catalog:giftcampaign:classic:landscape` | ✓ | ✓ | — | — |
| Klassisk | `catalog:giftcampaign:classic:portrait` | ✓ | ✓ | — | — |
| Gåvoflöde | `catalog:giftcampaign:flode:landscape` | ✓ | ✓ | — | — |
| Gåvoflöde | `catalog:giftcampaign:flode:portrait` | ✓ | ✓ | — | — |
| Gåvokarusell | `catalog:giftcampaign:karusell:landscape` | ✓ | ✓ | — | — |
| Guldrad | `catalog:giftcampaign:guldrad:landscape` | ✓ | ✓ | — | — |
| Neonraden | `catalog:giftcampaign:neonrad:landscape` | ✓ | ✓ | — | — |

### GÅVOKAMPANJ · EN GÅVA I FOKUS

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fokus | `catalog:giftcampaign:fokus:landscape` | ✓ | ✓ | — | — |
| Fokus | `catalog:giftcampaign:fokus:portrait` | ✓ | ✓ | — | — |
| Klassisk | `catalog:giftcampaign:classic:landscape` | ✓ | ✓ | — | — |
| Klassisk | `catalog:giftcampaign:classic:portrait` | ✓ | ✓ | — | — |
| Gåvoflöde | `catalog:giftcampaign:flode:landscape` | ✓ | ✓ | — | — |
| Gåvoflöde | `catalog:giftcampaign:flode:portrait` | ✓ | ✓ | — | — |
| Gåvokarusell | `catalog:giftcampaign:karusell:landscape` | ✓ | ✓ | — | — |
| Guldrad | `catalog:giftcampaign:guldrad:landscape` | ✓ | ✓ | — | — |
| Neonraden | `catalog:giftcampaign:neonrad:landscape` | ✓ | ✓ | — | — |

### HJÄRTFONTÄN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Hjärtfontän | `catalog:likefountain` | ✓ | ✓ | — | — |
| Hjärtfontän · Glansigt glas | `catalog:likefountain:portal:modell:glass` | ✓ | ✓ | — | — |
| Hjärtfontän · Neonkontur | `catalog:likefountain:portal:modell:neon` | ✓ | ✓ | — | — |
| Hjärtfontän · Seriehjärta | `catalog:likefountain:portal:modell:comic` | ✓ | ✓ | — | — |
| Hjärtfontän · Tvåtonat hjärta | `catalog:likefountain:portal:modell:split` | ✓ | ✓ | — | — |
| Hjärtfontän · Kromhjärta | `catalog:likefountain:portal:modell:chrome` | ✓ | ✓ | — | — |

### MATCHENS MVP · 6 DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Inferno | `catalog:battlemvp:inferno` | ✓ | ✓ | — | — |
| Kunglig | `catalog:battlemvp:royal` | ✓ | ✓ | — | — |
| Cyber | `catalog:battlemvp:cyber` | ✓ | ✓ | — | — |
| Storm | `catalog:battlemvp:storm` | ✓ | ✓ | — | — |
| Aurora | `catalog:battlemvp:aurora` | ✓ | ✓ | — | — |
| Samuraj | `catalog:battlemvp:samurai` | ✓ | ✓ | — | — |

### MATCHENS MVP · FIRANDE · 9 KOREOGRAFIER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Guldkrona | `catalog:battlemvp:celebration:gold-ribbon` | ✓ | ✓ | — | — |
| Lejonstriden | `catalog:battlemvp:celebration:lion-clash` | ✓ | ✓ | — | — |
| Kunglig | `catalog:battlemvp:celebration:ram-royal` | ✓ | ✓ | — | — |
| Inferno | `catalog:battlemvp:celebration:ram-inferno` | ✓ | ✓ | — | — |
| Is | `catalog:battlemvp:celebration:ram-ice` | ✓ | ✓ | — | — |
| Cyber | `catalog:battlemvp:celebration:ram-cyber` | ✓ | ✓ | — | — |
| Storm | `catalog:battlemvp:celebration:ram-storm` | ✓ | ✓ | — | — |
| Aurora | `catalog:battlemvp:celebration:ram-aurora` | ✓ | ✓ | — | — |
| Samuraj | `catalog:battlemvp:celebration:ram-samurai` | ✓ | ✓ | — | — |

### Matchpaket · videoeffekter · 9 paket

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Rosa prinsessa · hela paketet | `catalog:glovesnipe:pinkPrincess:pack:2` | — ⚠️ | ✓ | — | — |
| Kunglig rubin · hela paketet | `catalog:glovesnipe:royalRuby:pack:2` | — ⚠️ | ✓ | — | — |
| Molnräven · hela paketet | `catalog:glovesnipe:cloudFox:pack:2` | — ⚠️ | ✓ | — | — |
| Neon Miami · hela paketet | `catalog:glovesnipe:neonMiami:pack:2` | — ⚠️ | ✓ | — | — |
| Samurajstorm · hela paketet | `catalog:glovesnipe:samuraiStorm:pack:2` | — ⚠️ | ✓ | — | — |
| Gatukonst · hela paketet | `catalog:glovesnipe:streetArt:pack:2` | — ⚠️ | ✓ | — | — |
| Isfrost · hela paketet | `catalog:glovesnipe:iceFrost:pack:2` | — ⚠️ | ✓ | — | — |
| Djungelanden · hela paketet | `catalog:glovesnipe:jungleSpirit:pack:2` | — ⚠️ | ✓ | — | — |
| Gyllene helg · hela paketet | `catalog:glovesnipe:goldenHoliday:pack:2` | — ⚠️ | ✓ | — | — |

### NY FÖLJARE · 3 TEMAN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ny följare · Guld | `catalog:followeralert:gold` | ✓ | ✓ | — | — |
| Ny följare · Hav | `catalog:followeralert:ocean` | ✓ | ✓ | — | — |
| Ny följare · Rodnad | `catalog:followeralert:blush` | ✓ | ✓ | — | — |

### NY GÅVONIVÅ · VARJE MODELL SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Modell 1 · Profil i orbit | `catalog:gifterlevel:profile` | ✓ | ✓ | — | — |
| Modell 2 · Stort nivånummer | `catalog:gifterlevel:number` | ✓ | ✓ | — | — |
| Modell 3 · Diamantstapel | `catalog:gifterlevel:stack` | ✓ | ✓ | — | — |
| Modell 4 · Sidobadge | `catalog:gifterlevel:sidebadge` | ✓ | ✓ | — | — |
| Modell 5 · Diamantreveal | `catalog:gifterlevel:reveal` | ✓ | ✓ | — | — |
| Modell 6 · Orbitnivå | `catalog:gifterlevel:orbitlevel` | ✓ | ✓ | — | — |
| Modell 7 · Stigande nivåer | `catalog:gifterlevel:risingtier` | ✓ | ✓ | — | — |
| Modell 8 · Myntvändning | `catalog:gifterlevel:flip` | ✓ | ✓ | — | — |
| Modell 9 · Kompakt duo | `catalog:gifterlevel:duo` | ✓ | ✓ | — | — |

### NY FANNIVÅ · 14 MODELLER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ny fannivå · Hjältekort | `catalog:fanlevel:layout:hero` | ✓ | ✓ | — | — |
| Ny fannivå · Fanstapel | `catalog:fanlevel:layout:stack` | ✓ | ✓ | — | — |
| Ny fannivå · Hjärtslag | `catalog:fanlevel:layout:heartbeat` | ✓ | ✓ | — | — |
| Ny fannivå · Fanmärket | `catalog:fanlevel:layout:badgereveal` | ✓ | ✓ | — | — |
| Ny fannivå · Lojalitetsring | `catalog:fanlevel:layout:loyalty` | ✓ | ✓ | — | — |
| Ny fannivå · Stigande hjärtan | `catalog:fanlevel:layout:hearts` | ✓ | ✓ | — | — |
| Ny fannivå · Välkomstband | `catalog:fanlevel:layout:ribbon` | ✓ | ✓ | — | — |
| Ny fannivå · Fanduo | `catalog:fanlevel:layout:duo` | ✓ | ✓ | — | — |
| Ny fannivå · Uppstigning | `catalog:fanlevel:layout:ascend` | ✓ | ✓ | — | — |
| Ny fannivå · Hjärtat öppnas | `catalog:fanlevel:layout:heartreveal` | ✓ | ✓ | — | — |
| Ny fannivå · Hjärtats gåva | `catalog:fanlevel:layout:heartgift` | ✓ | ✓ | — | — |
| Ny fannivå · Guldscenen | `catalog:fanlevel:layout:goldenstage` | ✓ | ✓ | — | — |
| Ny fannivå · Hjärtlyft | `catalog:fanlevel:layout:heartlift` | ✓ | ✓ | — | — |
| Ny fannivå · Lysande | `catalog:fanlevel:layout:luminous` | ✓ | ✓ | — | — |

### HEART ME-MÅL · VARJE TEMA SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Heart Me-mål · Klassisk | `catalog:heartgoal:classic` | ✓ | ✓ | — | — |
| Heart Me-mål · Mörk | `catalog:heartgoal:dark` | ✓ | ✓ | — | — |
| Heart Me-mål · Smaragd | `catalog:heartgoal:emerald` | ✓ | ✓ | — | — |
| Heart Me-mål · Galaxy | `catalog:heartgoal:galaxy` | ✓ | ✓ | — | — |
| Heart Me-mål · Gyllene | `catalog:heartgoal:golden` | ✓ | ✓ | — | — |
| Heart Me-mål · Is | `catalog:heartgoal:ice` | ✓ | ✓ | — | — |
| Heart Me-mål · Neon | `catalog:heartgoal:neon` | ✓ | ✓ | — | — |
| Heart Me-mål · Hav | `catalog:heartgoal:ocean` | ✓ | ✓ | — | — |
| Heart Me-mål · Sakura | `catalog:heartgoal:sakura` | ✓ | ✓ | — | — |
| Heart Me-mål · Frost | `catalog:heartgoal:frost` | ✓ | ✓ | — | — |
| Heart Me-mål · Midnatt | `catalog:heartgoal:midnight` | ✓ | ✓ | — | — |
| Heart Me-mål · Citrus | `catalog:heartgoal:citrus` | ✓ | ✓ | — | — |

### TOPPGÅVA · DESIGNVAL

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Toppgåva · Design 1 | `catalog:topgift:premium:neon` | — ⚠️ | ✓ | — | — |
| Toppgåva · Design 2 | `catalog:topgift:premium:royal` | — ⚠️ | ✓ | — | — |
| Toppgåva · Design 3 | `catalog:topgift:premium:fokus` | ✓ | ✓ | — | — |
| Toppgåva · Design 4 | `catalog:ranking:templateTopCoins:signal-orbit` | — ⚠️ | ✓ | — | — |

### GIVARPALLEN · VARJE RAM SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Givarpallen · Kodad ram | `catalog:pgpodium:none` | — ⚠️ | ✓ | — | — |
| Givarpallen · Kunglig fenix | `catalog:pgpodium:royal-phoenix` | — ⚠️ | ✓ | — | — |
| Givarpallen · Obsidiandrake | `catalog:pgpodium:obsidian-dragon` | — ⚠️ | ✓ | — | — |
| Givarpallen · Förgyllt lejon | `catalog:pgpodium:gilded-lion` | — ⚠️ | ✓ | — | — |
| Givarpallen · Frosteldskrona | `catalog:pgpodium:frostfire-crown` | — ⚠️ | ✓ | — | — |
| Givarpallen · Diamantgloria | `catalog:pgpodium:diamond-halo` | — ⚠️ | ✓ | — | — |
| Givarpallen · Midnattsfjäril | `catalog:pgpodium:midnight-butterfly` | — ⚠️ | ✓ | — | — |
| Givarpallen · Åskväktaren | `catalog:pgpodium:thunder-warden` | — ⚠️ | ✓ | — | — |
| Givarpallen · Stjärnkejsaren | `catalog:pgpodium:stellar-emperor` | — ⚠️ | ✓ | — | — |
| Givarpallen · Havsoraklet | `catalog:pgpodium:ocean-oracle` | — ⚠️ | ✓ | — | — |
| Givarpallen · Sakura i månsken | `catalog:pgpodium:moonlit-sakura` | — ⚠️ | ✓ | — | — |
| Givarpallen · Himmelsk orm | `catalog:pgpodium:celestial-serpent` | — ⚠️ | ✓ | — | — |
| Givarpallen · Neonvalkyria | `catalog:pgpodium:neon-valkyrie` | — ⚠️ | ✓ | — | — |

### BOXGAME

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Boxgame-klocka | `catalog:boxgame` | ✓ | ✓ | — | — |

### GÅVOTIMER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Gåvotimer · Klassisk röd | `catalog:vyrapaket:timer:led` | ✓ | ✓ | — | — |
| Gåvotimer · Bläddersiffror | `catalog:vyrapaket:timer:flip` | ✓ | ✓ | — | — |
| Gåvotimer · Bara siffror | `catalog:vyrapaket:timer:ren` | ✓ | ✓ | — | — |

### MATCHPOÄNG

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Matchpoäng | `catalog:vyrapaket:matchpoang` | ✓ | ✓ | — | — |

### HJÄRTAN & MOLN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Profilhjärtan | `catalog:heartcloud:profilhjartan` | ✓ | ✓ | — | — |
| Fallande hjärtan | `catalog:heartcloud:fallande` | ✓ | ✓ | — | — |
| Hjärtmoln | `catalog:heartcloud:hjartmoln` | ✓ | ✓ | — | — |
| Glödande hjärtmoln | `catalog:heartcloud:glodande` | ✓ | ✓ | — | — |
| Kristallhjärtan | `catalog:heartcloud:kristall` | ✓ | ✓ | — | — |
| Stjärnstoft | `catalog:heartcloud:stjarnstoft` | ✓ | ✓ | — | — |
| Blixtmoln | `catalog:heartcloud:blixt` | ✓ | ✓ | — | — |
| Organiskt moln | `catalog:heartcloud:organiskt` | ✓ | ✓ | — | — |
| Levande moln | `catalog:heartcloud:levande` | ✓ | ✓ | — | — |

### BERTIL PAKET

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Bertil paket | `catalog:vyrapaket:bertil` | ✓ | ✓ | — | — |

### CHATTAVATAR

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Chattavatar | `catalog:vyrapaket:chattavatar` | ✓ | ✓ | — | — |
| Chattavatar 2 · helkropp | `catalog:vyrapaket:chattavatar:2` | ✓ | ✓ | — | — |
| Chattavatar 3 · flanell | `catalog:vyrapaket:chattavatar:3` | ✓ | ✓ | — | — |
| Chattavatar 4 · svart klänning | `catalog:vyrapaket:chattavatar:4` | ✓ | ✓ | — | — |

### TITTARFOKUS

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Stort namn | `catalog:vyrapaket:showcase:takeover` | ✓ | ✓ | — | — |
| Ljusgloria | `catalog:vyrapaket:showcase:halo` | ✓ | ✓ | — | — |
| Strålkastare | `catalog:vyrapaket:showcase:spotlight` | ✓ | ✓ | — | — |

### ENERGIMÄTARE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Vital | `catalog:vyrapaket:energi:vital` | ✓ | ✓ | — | — |
| Arcade | `catalog:vyrapaket:energi:arcade` | ✓ | ✓ | — | — |
| Minimal | `catalog:vyrapaket:energi:minimal` | ✓ | ✓ | — | — |

### ORDJAKTEN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ordjakten | `catalog:vyrapaket:ordjakten` | ✓ | ✓ | — | — |

### KULRACE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Kulrace | `catalog:vyrapaket:kulrace` | ✓ | ✓ | — | — |

### DRAGKAMP

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Dragkamp | `catalog:vyrapaket:dragkamp` | ✓ | ✓ | — | — |

### RINGKUNGEN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ringkungen | `catalog:vyrapaket:ringkung` | ✓ | ✓ | — | — |

### FISKA

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fiska | `catalog:vyrapaket:fiska` | ✓ | ✓ | — | — |

### QUIZ

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Quiz · Frågerad | `catalog:vyrapaket:quiz:fragerad` | ✓ | ✓ | — | — |
| Quiz · Spelkort | `catalog:vyrapaket:quiz:spelkort` | ✓ | ✓ | — | — |
| Quiz · Frågesport | `catalog:vyrapaket:quiz:quizshow` | ✓ | ✓ | — | — |

### SOCIALA KONTON

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Sociala konton · 1 · Glanskort | `catalog:socialalert:glans` | ✓ | ✓ | — | — |
| Sociala konton · 2 · Ikon som öppnas | `catalog:socialalert:kapsel` | ✓ | ✓ | — | — |

### SKATTKISTA · LIVE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Skattkista | `catalog:skattkista:kista` | ✓ | ✓ | — | — |
| Skattkista · rad | `catalog:skattkista:pill` | ✓ | ✓ | — | — |

### LÅTÖNSKNINGAR · LIVE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Låtönskningar · YouTube | `catalog:latonskningar:youtube` | ✓ | ✓ | — | — |
| Låtönskningar · Spotify | `catalog:latonskningar:spotify` | ✓ | ✓ | — | — |

