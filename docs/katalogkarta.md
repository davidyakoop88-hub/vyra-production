# Sanningens karta · widgetkatalogen

<!-- AUTO-GENERERAD. Redigera inte for hand. Kor `npm run karta`. -->

Genererad ur den **korande** katalogen i en riktig webblasare, inte ur kallkoden.
Det ar sjalva poangen: rubriker som pastod fel antal, knappar utan katalognyckel och
tva sektioner som aldrig byggdes sag alla korrekta ut i koden. Det syns bara nar man
startar sidan och raknar.

Commit: `769f03b2`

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
| Kort totalt | **200** |
| Sektioner | 32 |
| Med katalognyckel | 200 / 200 |
| Med shadow DOM-miniatyr | 162 / 200  ⚠️ |
| Ritar sin design | 200 / 200 |
| Tandningsregel i dokumentet | 0  (ska vara 0) |
| Layout rord av katalogen | 0 i minnet, 0 pa disk  (ska vara 0/0) |

Tandningsregeln for alerts bor i en shadow root och far inte finnas i
`document.styleSheets` — dar kunde den na overlayen. Se `tests/browser/thumb-leak.browser.test.js`.

## Per sektion

| Sektion | Kort | Nyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|---|
| RANKING · SAMMA DESIGN FÖR TOP LIKE, TOP COINS OCH TOP POINTS | 20 | 20/20 | 20/20 | 20/20 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| VYRA TOP STREAK | 4 | 4/4 | 0/4 ⚠️ | 4/4 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| FOLLOWER, LIKE & DIAMOND GOALS · 18 RÖRLIGA DESIGNER | 18 | 18/18 | 9/18 ⚠️ | 18/18 | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| FAN LEVEL 50 · MILSTOLPE | 1 | 1/1 | 1/1 | 1/1 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| FIREWORKS & BUBBLES · 3 DESIGNER | 3 | 3/3 | 3/3 | 3/3 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| EGET INNEHÅLL | 3 | 3/3 | 3/3 | 3/3 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| LAST-X ALERTS · VARJE DESIGN SEPARAT | 11 | 11/11 | 11/11 | 11/11 | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| GIFT JAR · VARJE MODELL SEPARAT | 5 | 5/5 | 5/5 | 5/5 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| GUARDIAN EMBLEM | 2 | 2/2 | 2/2 | 2/2 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| GIFT CAMPAIGN · LJUS OCH RÖRELSE | 9 | 9/9 | 9/9 | 9/9 | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| GIFT CAMPAIGN · EN GÅVA I FOKUS | 9 | 9/9 | 9/9 | 9/9 | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| LIKE FOUNTAIN | 6 | 6/6 | 6/6 | 6/6 | 2026-12-01 | [#859](https://github.com/davidyakoop88-hub/vyra-production/pull/859) |
| BATTLE MVP · 6 DESIGNER | 6 | 6/6 | 6/6 | 6/6 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| BATTLE MVP · FIRANDE · 9 KOREOGRAFIER | 9 | 9/9 | 9/9 | 9/9 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Battle-paket · VIDEO FX · 9 paket | 9 | 9/9 | 0/9 ⚠️ | 9/9 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| NEW FOLLOWER ALERT · 3 TEMAN | 3 | 3/3 | 3/3 | 3/3 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| GIFTER LEVEL UP · VARJE MODELL SEPARAT | 9 | 9/9 | 9/9 | 9/9 | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| FAN LEVEL UP · 14 MODELLER | 14 | 14/14 | 14/14 | 14/14 | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| HEART ME GOAL · VARJE TEMA SEPARAT | 12 | 12/12 | 12/12 | 12/12 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| TOP GIFT · DESIGNVAL | 4 | 4/4 | 1/4 ⚠️ | 4/4 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| TOP GIFTERS PODIUM · VARJE RAM SEPARAT | 13 | 13/13 | 0/13 ⚠️ | 13/13 | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| BOXGAME | 1 | 1/1 | 1/1 | 1/1 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| HJÄRTAN & MOLN | 9 | 9/9 | 9/9 | 9/9 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| BERTIL PAKET | 1 | 1/1 | 1/1 | 1/1 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| CHATTAVATAR | 3 | 3/3 | 3/3 | 3/3 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| VIEWER SHOWCASE | 3 | 3/3 | 3/3 | 3/3 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| ENERGIMÄTARE | 3 | 3/3 | 3/3 | 3/3 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| ORDJAKTEN | 1 | 1/1 | 1/1 | 1/1 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| QUIZ | 3 | 3/3 | 3/3 | 3/3 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| SOCIAL-ALERT | 2 | 2/2 | 2/2 | 2/2 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| SKATTKISTA · LIVE | 2 | 2/2 | 2/2 | 2/2 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| LÅTÖNSKNINGAR · LIVE | 2 | 2/2 | 2/2 | 2/2 | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

## Varje kort

### RANKING · SAMMA DESIGN FÖR TOP LIKE, TOP COINS OCH TOP POINTS

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Top Like | `catalog:toplike:voltage` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Coins | `catalog:ranking:templateTopCoins:voltage` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Points | `catalog:ranking:templateTopPoints:voltage` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:basic-v2` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Coins | `catalog:ranking:templateTopCoins:basic-v2` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Points | `catalog:ranking:templateTopPoints:basic-v2` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:prism-vertical` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Coins | `catalog:ranking:templateTopCoins:prism-vertical` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Points | `catalog:ranking:templateTopPoints:prism-vertical` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:prism-horizontal` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Coins | `catalog:ranking:templateTopCoins:prism-horizontal` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Points | `catalog:ranking:templateTopPoints:prism-horizontal` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:metall` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Coins | `catalog:ranking:templateTopCoins:metall` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Points | `catalog:ranking:templateTopPoints:metall` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:ljusring` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:ljusring:liggande` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:ljusring:staende` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:ljusring:vanster` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Like | `catalog:toplike:ljusring:hoger` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### VYRA TOP STREAK

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Clean Flip | `catalog:topstreak` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Streak · Design 1 | `catalog:topstreak:design:1` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Streak · Design 2 | `catalog:topstreak:design:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Streak · Design 3 | `catalog:topstreak:design:3` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### FOLLOWER, LIKE & DIAMOND GOALS · 18 RÖRLIGA DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Crown Orbit | `catalog:socialgoal:followers:crown-orbit:circle` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Crown Rail | `catalog:socialgoal:followers:crown-rail:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Crown Tower | `catalog:socialgoal:followers:crown-tower:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Heart Orbit | `catalog:socialgoal:likes:heart-orbit:circle` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Heart Rail | `catalog:socialgoal:likes:heart-rail:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Heart Tower | `catalog:socialgoal:likes:heart-tower:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Diamond Orbit | `catalog:socialgoal:diamonds:diamond-orbit:circle` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Diamond Rail | `catalog:socialgoal:diamonds:diamond-rail:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Diamond Tower | `catalog:socialgoal:diamonds:diamond-tower:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Goal Pro · Rak bar | `catalog:pggoal:1` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Goal Pro · Pill | `catalog:pggoal:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Goal Pro · Ring | `catalog:pggoal:3` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Goal Pro · Mätare | `catalog:pggoal:4` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Goal Pro · Steg | `catalog:pggoal:5` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Goal Pro · Bara siffra | `catalog:pggoal:6` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Goal Pro · Stående | `catalog:pggoal:7` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Goal Pro · Smal med pil | `catalog:pggoal:8` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Goal Pro · Stående pill | `catalog:pggoal:9` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### FAN LEVEL 50 · MILSTOLPE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fan Level 50 | `catalog:fanlevel50:royal` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### FIREWORKS & BUBBLES · 3 DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Supernova | `catalog:giftfireworks:supernova` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| November | `catalog:giftfireworks:november` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Gift Bubbles | `catalog:giftbubbles` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### EGET INNEHÅLL

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Text | `catalog:custom:text` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Bild | `catalog:custom:image` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Video | `catalog:custom:video` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### LAST-X ALERTS · VARJE DESIGN SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Last-X · Card | `catalog:lastx:card` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Stack | `catalog:lastx:stack` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Skew | `catalog:lastx:skew` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Badge | `catalog:lastx:badge` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Royal Coronation | `catalog:lastx:royal` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Crown Banner | `catalog:lastx:crownBanner` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Royal Amethyst | `catalog:lastx:royalAmethyst` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Ice King | `catalog:lastx:iceKing` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Neon Cyber | `catalog:lastx:neonCyber` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Dragon Flame | `catalog:lastx:dragonFlame` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Last-X · Angel Gold | `catalog:lastx:angelGold` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |

### GIFT JAR · VARJE MODELL SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Royal Lion | `catalog:giftjar:lion` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Ember Dragon | `catalog:giftjar:dragon` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Phoenix Rise | `catalog:giftjar:phoenix` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Midnight Panther | `catalog:giftjar:panther` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Sapphire Peacock | `catalog:giftjar:peacock` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### GUARDIAN EMBLEM

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Blå kristall | `catalog:guardianemblem:model:sapphire` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Grön aura | `catalog:guardianemblem:model:emerald` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### GIFT CAMPAIGN · LJUS OCH RÖRELSE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fokus | `catalog:giftcampaign:fokus:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fokus | `catalog:giftcampaign:fokus:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Classic | `catalog:giftcampaign:classic:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Classic | `catalog:giftcampaign:classic:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Gåvoflöde | `catalog:giftcampaign:flode:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Gåvoflöde | `catalog:giftcampaign:flode:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Gåvokarusell | `catalog:giftcampaign:karusell:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Guldrad | `catalog:giftcampaign:guldrad:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Neonraden | `catalog:giftcampaign:neonrad:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |

### GIFT CAMPAIGN · EN GÅVA I FOKUS

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fokus | `catalog:giftcampaign:fokus:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fokus | `catalog:giftcampaign:fokus:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Classic | `catalog:giftcampaign:classic:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Classic | `catalog:giftcampaign:classic:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Gåvoflöde | `catalog:giftcampaign:flode:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Gåvoflöde | `catalog:giftcampaign:flode:portrait` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Gåvokarusell | `catalog:giftcampaign:karusell:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Guldrad | `catalog:giftcampaign:guldrad:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Neonraden | `catalog:giftcampaign:neonrad:landscape` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |

### LIKE FOUNTAIN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Like Fountain | `catalog:likefountain` | ✓ | ✓ | 2026-12-01 | [#859](https://github.com/davidyakoop88-hub/vyra-production/pull/859) |
| Like Fountain · Glansigt glas | `catalog:likefountain:portal:modell:glass` | ✓ | ✓ | 2026-12-01 | [#859](https://github.com/davidyakoop88-hub/vyra-production/pull/859) |
| Like Fountain · Neonkontur | `catalog:likefountain:portal:modell:neon` | ✓ | ✓ | 2026-12-01 | [#859](https://github.com/davidyakoop88-hub/vyra-production/pull/859) |
| Like Fountain · Seriehjärta | `catalog:likefountain:portal:modell:comic` | ✓ | ✓ | 2026-12-01 | [#859](https://github.com/davidyakoop88-hub/vyra-production/pull/859) |
| Like Fountain · Tvåtonat hjärta | `catalog:likefountain:portal:modell:split` | ✓ | ✓ | 2026-12-01 | [#859](https://github.com/davidyakoop88-hub/vyra-production/pull/859) |
| Like Fountain · Kromhjärta | `catalog:likefountain:portal:modell:chrome` | ✓ | ✓ | 2026-12-01 | [#859](https://github.com/davidyakoop88-hub/vyra-production/pull/859) |

### BATTLE MVP · 6 DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Inferno | `catalog:battlemvp:inferno` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Royal | `catalog:battlemvp:royal` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Cyber | `catalog:battlemvp:cyber` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Storm | `catalog:battlemvp:storm` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Aurora | `catalog:battlemvp:aurora` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Samurai | `catalog:battlemvp:samurai` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### BATTLE MVP · FIRANDE · 9 KOREOGRAFIER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Guldkrona | `catalog:battlemvp:celebration:gold-ribbon` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Lion Clash | `catalog:battlemvp:celebration:lion-clash` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Royal | `catalog:battlemvp:celebration:ram-royal` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Inferno | `catalog:battlemvp:celebration:ram-inferno` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Ice | `catalog:battlemvp:celebration:ram-ice` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Cyber | `catalog:battlemvp:celebration:ram-cyber` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Storm | `catalog:battlemvp:celebration:ram-storm` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Aurora | `catalog:battlemvp:celebration:ram-aurora` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Samurai | `catalog:battlemvp:celebration:ram-samurai` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### Battle-paket · VIDEO FX · 9 paket

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Pink Princess · hela paketet | `catalog:glovesnipe:pinkPrincess:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Royal Ruby · hela paketet | `catalog:glovesnipe:royalRuby:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Cloud Fox · hela paketet | `catalog:glovesnipe:cloudFox:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Neon Miami · hela paketet | `catalog:glovesnipe:neonMiami:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Samurai Storm · hela paketet | `catalog:glovesnipe:samuraiStorm:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Street Art · hela paketet | `catalog:glovesnipe:streetArt:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Ice Frost · hela paketet | `catalog:glovesnipe:iceFrost:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Jungle Spirit · hela paketet | `catalog:glovesnipe:jungleSpirit:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Golden Holiday · hela paketet | `catalog:glovesnipe:goldenHoliday:pack:2` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### NEW FOLLOWER ALERT · 3 TEMAN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Follower Spotlight · Gold | `catalog:followeralert:gold` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Follower Spotlight · Ocean | `catalog:followeralert:ocean` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Follower Spotlight · Blush | `catalog:followeralert:blush` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### GIFTER LEVEL UP · VARJE MODELL SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Modell 1 · Profil i orbit | `catalog:gifterlevel:profile` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| Modell 2 · Stort nivånummer | `catalog:gifterlevel:number` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| Modell 3 · Diamantstapel | `catalog:gifterlevel:stack` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| Modell 4 · Sidobadge | `catalog:gifterlevel:sidebadge` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| Modell 5 · Diamantreveal | `catalog:gifterlevel:reveal` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| Modell 6 · Orbitnivå | `catalog:gifterlevel:orbitlevel` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| Modell 7 · Stigande nivåer | `catalog:gifterlevel:risingtier` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| Modell 8 · Myntvändning | `catalog:gifterlevel:flip` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |
| Modell 9 · Kompakt duo | `catalog:gifterlevel:duo` | ✓ | ✓ | 2026-11-26 | [#850](https://github.com/davidyakoop88-hub/vyra-production/pull/850) |

### FAN LEVEL UP · 14 MODELLER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fan Level Up · Hero Card | `catalog:fanlevel:layout:hero` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Original Fan Stack | `catalog:fanlevel:layout:stack` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Heartbeat Side | `catalog:fanlevel:layout:heartbeat` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Fan Badge Reveal | `catalog:fanlevel:layout:badgereveal` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Loyalty Ring | `catalog:fanlevel:layout:loyalty` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Rising Hearts | `catalog:fanlevel:layout:hearts` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Welcome Ribbon | `catalog:fanlevel:layout:ribbon` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Community Duo | `catalog:fanlevel:layout:duo` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Ascend | `catalog:fanlevel:layout:ascend` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Heart Reveal | `catalog:fanlevel:layout:heartreveal` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Hjärtats gåva | `catalog:fanlevel:layout:heartgift` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Golden Stage | `catalog:fanlevel:layout:goldenstage` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Heart Lift | `catalog:fanlevel:layout:heartlift` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Fan Level Up · Luminous | `catalog:fanlevel:layout:luminous` | ✓ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |

### HEART ME GOAL · VARJE TEMA SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Heart Me Goal · Classic | `catalog:heartgoal:classic` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Dark | `catalog:heartgoal:dark` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Emerald | `catalog:heartgoal:emerald` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Galaxy | `catalog:heartgoal:galaxy` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Golden | `catalog:heartgoal:golden` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Ice | `catalog:heartgoal:ice` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Neon | `catalog:heartgoal:neon` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Ocean | `catalog:heartgoal:ocean` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Sakura | `catalog:heartgoal:sakura` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Frost | `catalog:heartgoal:frost` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Midnight | `catalog:heartgoal:midnight` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Heart Me Goal · Citrus | `catalog:heartgoal:citrus` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### TOP GIFT · DESIGNVAL

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Top Gift · Design 1 | `catalog:topgift:premium:neon` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Gift · Design 2 | `catalog:topgift:premium:royal` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Gift · Design 3 | `catalog:topgift:premium:fokus` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Top Gift · Design 4 | `catalog:ranking:templateTopCoins:signal-orbit` | — ⚠️ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### TOP GIFTERS PODIUM · VARJE RAM SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Top Gifter Podium · Kodad ram | `catalog:pgpodium:none` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Royal Phoenix | `catalog:pgpodium:royal-phoenix` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Obsidian Dragon | `catalog:pgpodium:obsidian-dragon` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Gilded Lion | `catalog:pgpodium:gilded-lion` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Frostfire Crown | `catalog:pgpodium:frostfire-crown` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Diamond Halo | `catalog:pgpodium:diamond-halo` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Midnight Butterfly | `catalog:pgpodium:midnight-butterfly` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Thunder Warden | `catalog:pgpodium:thunder-warden` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Stellar Emperor | `catalog:pgpodium:stellar-emperor` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Ocean Oracle | `catalog:pgpodium:ocean-oracle` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Moonlit Sakura | `catalog:pgpodium:moonlit-sakura` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Celestial Serpent | `catalog:pgpodium:celestial-serpent` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |
| Top Gifter Podium · Neon Valkyrie | `catalog:pgpodium:neon-valkyrie` | — ⚠️ | ✓ | 2026-12-02 | [#874](https://github.com/davidyakoop88-hub/vyra-production/pull/874) |

### BOXGAME

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Boxgame-klocka | `catalog:boxgame` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### HJÄRTAN & MOLN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Profilhjärtan | `catalog:heartcloud:profilhjartan` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Fallande hjärtan | `catalog:heartcloud:fallande` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Hjärtmoln | `catalog:heartcloud:hjartmoln` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Glödande hjärtmoln | `catalog:heartcloud:glodande` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Kristallhjärtan | `catalog:heartcloud:kristall` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Stjärnstoft | `catalog:heartcloud:stjarnstoft` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Blixtmoln | `catalog:heartcloud:blixt` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Organiskt moln | `catalog:heartcloud:organiskt` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Levande moln | `catalog:heartcloud:levande` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### BERTIL PAKET

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Bertil paket | `catalog:vyrapaket:bertil` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### CHATTAVATAR

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Chattavatar | `catalog:vyrapaket:chattavatar` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Chattavatar 2 · helkropp | `catalog:vyrapaket:chattavatar:2` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Chattavatar 3 · flanell | `catalog:vyrapaket:chattavatar:3` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### VIEWER SHOWCASE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Name Takeover | `catalog:vyrapaket:showcase:takeover` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Halo Reveal | `catalog:vyrapaket:showcase:halo` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Spotlight Slide | `catalog:vyrapaket:showcase:spotlight` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### ENERGIMÄTARE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Vital | `catalog:vyrapaket:energi:vital` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Arcade | `catalog:vyrapaket:energi:arcade` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Minimal | `catalog:vyrapaket:energi:minimal` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### ORDJAKTEN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Ordjakten | `catalog:vyrapaket:ordjakten` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### QUIZ

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Quiz · Frågerad | `catalog:vyrapaket:quiz:fragerad` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Quiz · Spelkort | `catalog:vyrapaket:quiz:spelkort` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Quiz · Quiz Show | `catalog:vyrapaket:quiz:quizshow` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### SOCIAL-ALERT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Social-alert · 1 · Glanskort | `catalog:socialalert:glans` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Social-alert · 2 · Ikon som öppnas | `catalog:socialalert:kapsel` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### SKATTKISTA · LIVE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Skattkista | `catalog:skattkista:kista` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Skattkista · rad | `catalog:skattkista:pill` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

### LÅTÖNSKNINGAR · LIVE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Låtönskningar · YouTube | `catalog:latonskningar:youtube` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |
| Låtönskningar · Spotify | `catalog:latonskningar:spotify` | ✓ | ✓ | 2026-11-23 | [#831](https://github.com/davidyakoop88-hub/vyra-production/pull/831) |

