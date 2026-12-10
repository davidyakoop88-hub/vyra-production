# Sanningens karta · widgetkatalogen

<!-- AUTO-GENERERAD. Redigera inte for hand. Kor `npm run karta`. -->

Genererad ur den **korande** katalogen i en riktig webblasare, inte ur kallkoden.
Det ar sjalva poangen: rubriker som pastod fel antal, knappar utan katalognyckel och
tva sektioner som aldrig byggdes sag alla korrekta ut i koden. Det syns bara nar man
startar sidan och raknar.

Commit: `a7b89938`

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
| Kort totalt | **206** |
| Sektioner | 36 |
| Med katalognyckel | 206 / 206 |
| Med shadow DOM-miniatyr | 168 / 206  ⚠️ |
| Ritar sin design | 206 / 206 |
| Tandningsregel i dokumentet | 0  (ska vara 0) |
| Layout rord av katalogen | 0 i minnet, 0 pa disk  (ska vara 0/0) |

Tandningsregeln for alerts bor i en shadow root och far inte finnas i
`document.styleSheets` — dar kunde den na overlayen. Se `tests/browser/thumb-leak.browser.test.js`.

## Per sektion

| Sektion | Kort | Nyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|---|
| TOPPLISTA · SAMMA DESIGN FÖR FLEST HJÄRTAN, FLEST MYNT OCH FLEST POÄNG | 20 | 20/20 | 20/20 | 20/20 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| VYRA TOPPCOMBO | 4 | 4/4 | 0/4 ⚠️ | 4/4 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| FÖLJAR-, HJÄRT- OCH DIAMANTMÅL · 18 RÖRLIGA DESIGNER | 18 | 18/18 | 9/18 ⚠️ | 18/18 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| FANNIVÅ 50 · MILSTOLPE | 1 | 1/1 | 1/1 | 1/1 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| FYRVERKERI & BUBBLOR · 4 DESIGNER | 4 | 4/4 | 4/4 | 4/4 | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| EGET INNEHÅLL | 3 | 3/3 | 3/3 | 3/3 | 2026-11-07 | [#739](https://github.com/davidyakoop88-hub/vyra-production/pull/739) |
| SENASTE HÄNDELSEN · VARJE DESIGN SEPARAT | 11 | 11/11 | 11/11 | 11/11 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| GÅVOBURK · VARJE MODELL SEPARAT | 5 | 5/5 | 5/5 | 5/5 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| GUARDIAN-EMBLEM | 2 | 2/2 | 2/2 | 2/2 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| GÅVOKAMPANJ · LJUS OCH RÖRELSE | 9 | 9/9 | 9/9 | 9/9 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| GÅVOKAMPANJ · EN GÅVA I FOKUS | 9 | 9/9 | 9/9 | 9/9 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| HJÄRTFONTÄN | 6 | 6/6 | 6/6 | 6/6 | 2026-12-06 | — |
| MATCHENS MVP · 6 DESIGNER | 6 | 6/6 | 6/6 | 6/6 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| MATCHENS MVP · FIRANDE · 9 KOREOGRAFIER | 9 | 9/9 | 9/9 | 9/9 | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Matchpaket · videoeffekter · 9 paket | 9 | 9/9 | 0/9 ⚠️ | 9/9 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| NY FÖLJARE · 3 TEMAN | 3 | 3/3 | 3/3 | 3/3 | 2026-10-19 | [#657](https://github.com/davidyakoop88-hub/vyra-production/pull/657) |
| NY GÅVONIVÅ · VARJE MODELL SEPARAT | 9 | 9/9 | 9/9 | 9/9 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| NY FANNIVÅ · 14 MODELLER | 14 | 14/14 | 14/14 | 14/14 | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| HEART ME-MÅL · VARJE TEMA SEPARAT | 12 | 12/12 | 12/12 | 12/12 | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| TOPPGÅVA · DESIGNVAL | 4 | 4/4 | 1/4 ⚠️ | 4/4 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| GIVARPALLEN · VARJE RAM SEPARAT | 13 | 13/13 | 0/13 ⚠️ | 13/13 | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| BOXGAME | 1 | 1/1 | 1/1 | 1/1 | 2026-10-25 | [#706](https://github.com/davidyakoop88-hub/vyra-production/pull/706) |
| HJÄRTAN & MOLN | 9 | 9/9 | 9/9 | 9/9 | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| BERTIL PAKET | 1 | 1/1 | 1/1 | 1/1 | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| CHATTAVATAR | 4 | 4/4 | 4/4 | 4/4 | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| TITTARFOKUS | 3 | 3/3 | 3/3 | 3/3 | 2026-11-08 | [#742](https://github.com/davidyakoop88-hub/vyra-production/pull/742) |
| ENERGIMÄTARE | 3 | 3/3 | 3/3 | 3/3 | 2026-11-08 | [#744](https://github.com/davidyakoop88-hub/vyra-production/pull/744) |
| ORDJAKTEN | 1 | 1/1 | 1/1 | 1/1 | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| KULRACE | 1 | 1/1 | 1/1 | 1/1 | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| DRAGKAMP | 1 | 1/1 | 1/1 | 1/1 | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| RINGKUNGEN | 1 | 1/1 | 1/1 | 1/1 | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| FISKA | 1 | 1/1 | 1/1 | 1/1 | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| QUIZ | 3 | 3/3 | 3/3 | 3/3 | 2026-11-08 | [#744](https://github.com/davidyakoop88-hub/vyra-production/pull/744) |
| SOCIALA KONTON | 2 | 2/2 | 2/2 | 2/2 | 2026-10-25 | [#707](https://github.com/davidyakoop88-hub/vyra-production/pull/707) |
| SKATTKISTA · LIVE | 2 | 2/2 | 2/2 | 2/2 | 2026-10-21 | [#676](https://github.com/davidyakoop88-hub/vyra-production/pull/676) |
| LÅTÖNSKNINGAR · LIVE | 2 | 2/2 | 2/2 | 2/2 | 2026-10-21 | [#676](https://github.com/davidyakoop88-hub/vyra-production/pull/676) |

## Varje kort

### TOPPLISTA · SAMMA DESIGN FÖR FLEST HJÄRTAN, FLEST MYNT OCH FLEST POÄNG

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Flest hjärtan | `catalog:toplike:voltage` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest mynt | `catalog:ranking:templateTopCoins:voltage` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest poäng | `catalog:ranking:templateTopPoints:voltage` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest hjärtan | `catalog:toplike:basic-v2` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest mynt | `catalog:ranking:templateTopCoins:basic-v2` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest poäng | `catalog:ranking:templateTopPoints:basic-v2` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest hjärtan | `catalog:toplike:prism-vertical` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest mynt | `catalog:ranking:templateTopCoins:prism-vertical` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest poäng | `catalog:ranking:templateTopPoints:prism-vertical` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest hjärtan | `catalog:toplike:prism-horizontal` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest mynt | `catalog:ranking:templateTopCoins:prism-horizontal` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest poäng | `catalog:ranking:templateTopPoints:prism-horizontal` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest hjärtan | `catalog:toplike:metall` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest mynt | `catalog:ranking:templateTopCoins:metall` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest poäng | `catalog:ranking:templateTopPoints:metall` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Flest hjärtan | `catalog:toplike:ljusring` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest hjärtan | `catalog:toplike:ljusring:liggande` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest hjärtan | `catalog:toplike:ljusring:staende` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest hjärtan | `catalog:toplike:ljusring:vanster` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Flest hjärtan | `catalog:toplike:ljusring:hoger` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### VYRA TOPPCOMBO

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Vändkort | `catalog:topstreak` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Toppcombo · Design 1 | `catalog:topstreak:design:1` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Toppcombo · Design 2 | `catalog:topstreak:design:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Toppcombo · Design 3 | `catalog:topstreak:design:3` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### FÖLJAR-, HJÄRT- OCH DIAMANTMÅL · 18 RÖRLIGA DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Kronring | `catalog:socialgoal:followers:crown-orbit:circle` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Kronskena | `catalog:socialgoal:followers:crown-rail:landscape` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Krontorn | `catalog:socialgoal:followers:crown-tower:portrait` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Hjärtring | `catalog:socialgoal:likes:heart-orbit:circle` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Hjärtskena | `catalog:socialgoal:likes:heart-rail:landscape` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Hjärttorn | `catalog:socialgoal:likes:heart-tower:portrait` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Diamantring | `catalog:socialgoal:diamonds:diamond-orbit:circle` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Diamantskena | `catalog:socialgoal:diamonds:diamond-rail:landscape` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Diamanttorn | `catalog:socialgoal:diamonds:diamond-tower:portrait` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Mål Pro · Rak stapel | `catalog:pggoal:1` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |
| Mål Pro · Kapsel | `catalog:pggoal:2` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |
| Mål Pro · Ring | `catalog:pggoal:3` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |
| Mål Pro · Mätare | `catalog:pggoal:4` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |
| Mål Pro · Steg | `catalog:pggoal:5` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |
| Mål Pro · Bara siffra | `catalog:pggoal:6` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |
| Mål Pro · Stående | `catalog:pggoal:7` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |
| Mål Pro · Smal med pil | `catalog:pggoal:8` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |
| Mål Pro · Stående kapsel | `catalog:pggoal:9` | — ⚠️ | ✓ | 2026-10-19 | [#662](https://github.com/davidyakoop88-hub/vyra-production/pull/662) |

### FANNIVÅ 50 · MILSTOLPE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fannivå 50 | `catalog:fanlevel50:royal` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### FYRVERKERI & BUBBLOR · 4 DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Supernova | `catalog:giftfireworks:supernova` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| November | `catalog:giftfireworks:november` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| Gåvoraketer | `catalog:giftfireworks:raketer` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| Gåvobubblor | `catalog:giftbubbles` | ✓ | ✓ | 2026-10-20 | [#663](https://github.com/davidyakoop88-hub/vyra-production/pull/663) |

### EGET INNEHÅLL

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Text | `catalog:custom:text` | ✓ | ✓ | 2026-11-07 | [#739](https://github.com/davidyakoop88-hub/vyra-production/pull/739) |
| Bild | `catalog:custom:image` | ✓ | ✓ | 2026-11-07 | [#739](https://github.com/davidyakoop88-hub/vyra-production/pull/739) |
| Video | `catalog:custom:video` | ✓ | ✓ | 2026-11-07 | [#739](https://github.com/davidyakoop88-hub/vyra-production/pull/739) |

### SENASTE HÄNDELSEN · VARJE DESIGN SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Senaste händelsen · Kort | `catalog:lastx:card` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Stapel | `catalog:lastx:stack` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Snett | `catalog:lastx:skew` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Bricka | `catalog:lastx:badge` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Kröningen | `catalog:lastx:royal` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Kronbanderoll | `catalog:lastx:crownBanner` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Kunglig ametist | `catalog:lastx:royalAmethyst` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Iskungen | `catalog:lastx:iceKing` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Neoncyber | `catalog:lastx:neonCyber` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Drakflamma | `catalog:lastx:dragonFlame` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Senaste händelsen · Ängelguld | `catalog:lastx:angelGold` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### GÅVOBURK · VARJE MODELL SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Kungligt lejon | `catalog:giftjar:lion` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Glöddraken | `catalog:giftjar:dragon` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Stigande fenix | `catalog:giftjar:phoenix` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Midnattspantern | `catalog:giftjar:panther` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Safirpåfågeln | `catalog:giftjar:peacock` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### GUARDIAN-EMBLEM

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Blå kristall | `catalog:guardianemblem:model:sapphire` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Grön aura | `catalog:guardianemblem:model:emerald` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### GÅVOKAMPANJ · LJUS OCH RÖRELSE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fokus | `catalog:giftcampaign:fokus:landscape` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Fokus | `catalog:giftcampaign:fokus:portrait` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Klassisk | `catalog:giftcampaign:classic:landscape` | ✓ | ✓ | 2026-12-06 | — |
| Klassisk | `catalog:giftcampaign:classic:portrait` | ✓ | ✓ | 2026-12-06 | — |
| Gåvoflöde | `catalog:giftcampaign:flode:landscape` | ✓ | ✓ | 2026-12-06 | — |
| Gåvoflöde | `catalog:giftcampaign:flode:portrait` | ✓ | ✓ | 2026-12-06 | — |
| Gåvokarusell | `catalog:giftcampaign:karusell:landscape` | ✓ | ✓ | 2026-12-06 | — |
| Guldrad | `catalog:giftcampaign:guldrad:landscape` | ✓ | ✓ | 2026-12-06 | — |
| Neonraden | `catalog:giftcampaign:neonrad:landscape` | ✓ | ✓ | 2026-12-06 | — |

### GÅVOKAMPANJ · EN GÅVA I FOKUS

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fokus | `catalog:giftcampaign:fokus:landscape` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Fokus | `catalog:giftcampaign:fokus:portrait` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Klassisk | `catalog:giftcampaign:classic:landscape` | ✓ | ✓ | 2026-12-06 | — |
| Klassisk | `catalog:giftcampaign:classic:portrait` | ✓ | ✓ | 2026-12-06 | — |
| Gåvoflöde | `catalog:giftcampaign:flode:landscape` | ✓ | ✓ | 2026-12-06 | — |
| Gåvoflöde | `catalog:giftcampaign:flode:portrait` | ✓ | ✓ | 2026-12-06 | — |
| Gåvokarusell | `catalog:giftcampaign:karusell:landscape` | ✓ | ✓ | 2026-12-06 | — |
| Guldrad | `catalog:giftcampaign:guldrad:landscape` | ✓ | ✓ | 2026-12-06 | — |
| Neonraden | `catalog:giftcampaign:neonrad:landscape` | ✓ | ✓ | 2026-12-06 | — |

### HJÄRTFONTÄN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Hjärtfontän | `catalog:likefountain` | ✓ | ✓ | 2026-12-06 | — |
| Hjärtfontän · Glansigt glas | `catalog:likefountain:portal:modell:glass` | ✓ | ✓ | 2026-12-06 | — |
| Hjärtfontän · Neonkontur | `catalog:likefountain:portal:modell:neon` | ✓ | ✓ | 2026-12-06 | — |
| Hjärtfontän · Seriehjärta | `catalog:likefountain:portal:modell:comic` | ✓ | ✓ | 2026-12-06 | — |
| Hjärtfontän · Tvåtonat hjärta | `catalog:likefountain:portal:modell:split` | ✓ | ✓ | 2026-12-06 | — |
| Hjärtfontän · Kromhjärta | `catalog:likefountain:portal:modell:chrome` | ✓ | ✓ | 2026-12-06 | — |

### MATCHENS MVP · 6 DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Inferno | `catalog:battlemvp:inferno` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Kunglig | `catalog:battlemvp:royal` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Cyber | `catalog:battlemvp:cyber` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Storm | `catalog:battlemvp:storm` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Aurora | `catalog:battlemvp:aurora` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Samuraj | `catalog:battlemvp:samurai` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### MATCHENS MVP · FIRANDE · 9 KOREOGRAFIER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Guldkrona | `catalog:battlemvp:celebration:gold-ribbon` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Lejonstriden | `catalog:battlemvp:celebration:lion-clash` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Kunglig | `catalog:battlemvp:celebration:ram-royal` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Inferno | `catalog:battlemvp:celebration:ram-inferno` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Is | `catalog:battlemvp:celebration:ram-ice` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Cyber | `catalog:battlemvp:celebration:ram-cyber` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Storm | `catalog:battlemvp:celebration:ram-storm` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Aurora | `catalog:battlemvp:celebration:ram-aurora` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |
| Samuraj | `catalog:battlemvp:celebration:ram-samurai` | ✓ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |

### Matchpaket · videoeffekter · 9 paket

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Rosa prinsessa · hela paketet | `catalog:glovesnipe:pinkPrincess:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Kunglig rubin · hela paketet | `catalog:glovesnipe:royalRuby:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Molnräven · hela paketet | `catalog:glovesnipe:cloudFox:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Neon Miami · hela paketet | `catalog:glovesnipe:neonMiami:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Samurajstorm · hela paketet | `catalog:glovesnipe:samuraiStorm:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Gatukonst · hela paketet | `catalog:glovesnipe:streetArt:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Isfrost · hela paketet | `catalog:glovesnipe:iceFrost:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Djungelanden · hela paketet | `catalog:glovesnipe:jungleSpirit:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Gyllene helg · hela paketet | `catalog:glovesnipe:goldenHoliday:pack:2` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### NY FÖLJARE · 3 TEMAN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ny följare · Guld | `catalog:followeralert:gold` | ✓ | ✓ | 2026-10-19 | [#657](https://github.com/davidyakoop88-hub/vyra-production/pull/657) |
| Ny följare · Hav | `catalog:followeralert:ocean` | ✓ | ✓ | 2026-10-19 | [#657](https://github.com/davidyakoop88-hub/vyra-production/pull/657) |
| Ny följare · Rodnad | `catalog:followeralert:blush` | ✓ | ✓ | 2026-10-19 | [#657](https://github.com/davidyakoop88-hub/vyra-production/pull/657) |

### NY GÅVONIVÅ · VARJE MODELL SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Modell 1 · Profil i orbit | `catalog:gifterlevel:profile` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Modell 2 · Stort nivånummer | `catalog:gifterlevel:number` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Modell 3 · Diamantstapel | `catalog:gifterlevel:stack` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Modell 4 · Sidobadge | `catalog:gifterlevel:sidebadge` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Modell 5 · Diamantreveal | `catalog:gifterlevel:reveal` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Modell 6 · Orbitnivå | `catalog:gifterlevel:orbitlevel` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Modell 7 · Stigande nivåer | `catalog:gifterlevel:risingtier` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Modell 8 · Myntvändning | `catalog:gifterlevel:flip` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Modell 9 · Kompakt duo | `catalog:gifterlevel:duo` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### NY FANNIVÅ · 14 MODELLER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ny fannivå · Hjältekort | `catalog:fanlevel:layout:hero` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Fanstapel | `catalog:fanlevel:layout:stack` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Hjärtslag | `catalog:fanlevel:layout:heartbeat` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Fanmärket | `catalog:fanlevel:layout:badgereveal` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Lojalitetsring | `catalog:fanlevel:layout:loyalty` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Stigande hjärtan | `catalog:fanlevel:layout:hearts` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Välkomstband | `catalog:fanlevel:layout:ribbon` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Fanduo | `catalog:fanlevel:layout:duo` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Uppstigning | `catalog:fanlevel:layout:ascend` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Hjärtat öppnas | `catalog:fanlevel:layout:heartreveal` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Hjärtats gåva | `catalog:fanlevel:layout:heartgift` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Guldscenen | `catalog:fanlevel:layout:goldenstage` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Hjärtlyft | `catalog:fanlevel:layout:heartlift` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Ny fannivå · Lysande | `catalog:fanlevel:layout:luminous` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |

### HEART ME-MÅL · VARJE TEMA SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Heart Me-mål · Klassisk | `catalog:heartgoal:classic` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Mörk | `catalog:heartgoal:dark` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Smaragd | `catalog:heartgoal:emerald` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Galaxy | `catalog:heartgoal:galaxy` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Gyllene | `catalog:heartgoal:golden` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Is | `catalog:heartgoal:ice` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Neon | `catalog:heartgoal:neon` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Hav | `catalog:heartgoal:ocean` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Sakura | `catalog:heartgoal:sakura` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Frost | `catalog:heartgoal:frost` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Midnatt | `catalog:heartgoal:midnight` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |
| Heart Me-mål · Citrus | `catalog:heartgoal:citrus` | ✓ | ✓ | 2026-10-19 | [#660](https://github.com/davidyakoop88-hub/vyra-production/pull/660) |

### TOPPGÅVA · DESIGNVAL

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Toppgåva · Design 1 | `catalog:topgift:premium:neon` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Toppgåva · Design 2 | `catalog:topgift:premium:royal` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Toppgåva · Design 3 | `catalog:topgift:premium:fokus` | ✓ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Toppgåva · Design 4 | `catalog:ranking:templateTopCoins:signal-orbit` | — ⚠️ | ✓ | 2026-11-04 | [#727](https://github.com/davidyakoop88-hub/vyra-production/pull/727) |

### GIVARPALLEN · VARJE RAM SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Givarpallen · Kodad ram | `catalog:pgpodium:none` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Kunglig fenix | `catalog:pgpodium:royal-phoenix` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Obsidiandrake | `catalog:pgpodium:obsidian-dragon` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Förgyllt lejon | `catalog:pgpodium:gilded-lion` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Frosteldskrona | `catalog:pgpodium:frostfire-crown` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Diamantgloria | `catalog:pgpodium:diamond-halo` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Midnattsfjäril | `catalog:pgpodium:midnight-butterfly` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Åskväktaren | `catalog:pgpodium:thunder-warden` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Stjärnkejsaren | `catalog:pgpodium:stellar-emperor` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Havsoraklet | `catalog:pgpodium:ocean-oracle` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Sakura i månsken | `catalog:pgpodium:moonlit-sakura` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Himmelsk orm | `catalog:pgpodium:celestial-serpent` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |
| Givarpallen · Neonvalkyria | `catalog:pgpodium:neon-valkyrie` | — ⚠️ | ✓ | 2026-12-03 | [#879](https://github.com/davidyakoop88-hub/vyra-production/pull/879) |

### BOXGAME

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Boxgame-klocka | `catalog:boxgame` | ✓ | ✓ | 2026-10-25 | [#706](https://github.com/davidyakoop88-hub/vyra-production/pull/706) |

### HJÄRTAN & MOLN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Profilhjärtan | `catalog:heartcloud:profilhjartan` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| Fallande hjärtan | `catalog:heartcloud:fallande` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| Hjärtmoln | `catalog:heartcloud:hjartmoln` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| Glödande hjärtmoln | `catalog:heartcloud:glodande` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| Kristallhjärtan | `catalog:heartcloud:kristall` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| Stjärnstoft | `catalog:heartcloud:stjarnstoft` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| Blixtmoln | `catalog:heartcloud:blixt` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| Organiskt moln | `catalog:heartcloud:organiskt` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |
| Levande moln | `catalog:heartcloud:levande` | ✓ | ✓ | 2026-10-25 | [#709](https://github.com/davidyakoop88-hub/vyra-production/pull/709) |

### BERTIL PAKET

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Bertil paket | `catalog:vyrapaket:bertil` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |

### CHATTAVATAR

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Chattavatar | `catalog:vyrapaket:chattavatar` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |
| Chattavatar 2 · helkropp | `catalog:vyrapaket:chattavatar:2` | ✓ | ✓ | 2026-12-04 | [#886](https://github.com/davidyakoop88-hub/vyra-production/pull/886) |
| Chattavatar 3 · flanell | `catalog:vyrapaket:chattavatar:3` | ✓ | ✓ | 2026-12-04 | [#886](https://github.com/davidyakoop88-hub/vyra-production/pull/886) |
| Chattavatar 4 · svart klänning | `catalog:vyrapaket:chattavatar:4` | ✓ | ✓ | 2026-12-04 | [#886](https://github.com/davidyakoop88-hub/vyra-production/pull/886) |

### TITTARFOKUS

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Stort namn | `catalog:vyrapaket:showcase:takeover` | ✓ | ✓ | 2026-11-08 | [#742](https://github.com/davidyakoop88-hub/vyra-production/pull/742) |
| Ljusgloria | `catalog:vyrapaket:showcase:halo` | ✓ | ✓ | 2026-11-08 | [#742](https://github.com/davidyakoop88-hub/vyra-production/pull/742) |
| Strålkastare | `catalog:vyrapaket:showcase:spotlight` | ✓ | ✓ | 2026-11-08 | [#742](https://github.com/davidyakoop88-hub/vyra-production/pull/742) |

### ENERGIMÄTARE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Vital | `catalog:vyrapaket:energi:vital` | ✓ | ✓ | 2026-11-08 | [#744](https://github.com/davidyakoop88-hub/vyra-production/pull/744) |
| Arcade | `catalog:vyrapaket:energi:arcade` | ✓ | ✓ | 2026-11-08 | [#744](https://github.com/davidyakoop88-hub/vyra-production/pull/744) |
| Minimal | `catalog:vyrapaket:energi:minimal` | ✓ | ✓ | 2026-11-08 | [#744](https://github.com/davidyakoop88-hub/vyra-production/pull/744) |

### ORDJAKTEN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ordjakten | `catalog:vyrapaket:ordjakten` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |

### KULRACE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Kulrace | `catalog:vyrapaket:kulrace` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |

### DRAGKAMP

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Dragkamp | `catalog:vyrapaket:dragkamp` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |

### RINGKUNGEN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ringkungen | `catalog:vyrapaket:ringkung` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |

### FISKA

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fiska | `catalog:vyrapaket:fiska` | ✓ | ✓ | 2026-12-09 | [#901](https://github.com/davidyakoop88-hub/vyra-production/pull/901) |

### QUIZ

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Quiz · Frågerad | `catalog:vyrapaket:quiz:fragerad` | ✓ | ✓ | 2026-11-08 | [#744](https://github.com/davidyakoop88-hub/vyra-production/pull/744) |
| Quiz · Spelkort | `catalog:vyrapaket:quiz:spelkort` | ✓ | ✓ | 2026-11-08 | [#744](https://github.com/davidyakoop88-hub/vyra-production/pull/744) |
| Quiz · Frågesport | `catalog:vyrapaket:quiz:quizshow` | ✓ | ✓ | 2026-11-08 | [#744](https://github.com/davidyakoop88-hub/vyra-production/pull/744) |

### SOCIALA KONTON

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Sociala konton · 1 · Glanskort | `catalog:socialalert:glans` | ✓ | ✓ | 2026-10-25 | [#707](https://github.com/davidyakoop88-hub/vyra-production/pull/707) |
| Sociala konton · 2 · Ikon som öppnas | `catalog:socialalert:kapsel` | ✓ | ✓ | 2026-10-25 | [#707](https://github.com/davidyakoop88-hub/vyra-production/pull/707) |

### SKATTKISTA · LIVE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Skattkista | `catalog:skattkista:kista` | ✓ | ✓ | 2026-10-21 | [#676](https://github.com/davidyakoop88-hub/vyra-production/pull/676) |
| Skattkista · rad | `catalog:skattkista:pill` | ✓ | ✓ | 2026-10-21 | [#676](https://github.com/davidyakoop88-hub/vyra-production/pull/676) |

### LÅTÖNSKNINGAR · LIVE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Låtönskningar · YouTube | `catalog:latonskningar:youtube` | ✓ | ✓ | 2026-10-21 | [#676](https://github.com/davidyakoop88-hub/vyra-production/pull/676) |
| Låtönskningar · Spotify | `catalog:latonskningar:spotify` | ✓ | ✓ | 2026-10-21 | [#676](https://github.com/davidyakoop88-hub/vyra-production/pull/676) |

