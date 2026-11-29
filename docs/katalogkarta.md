# Sanningens karta · widgetkatalogen

<!-- AUTO-GENERERAD. Redigera inte for hand. Kor `npm run karta`. -->

Genererad ur den **korande** katalogen i en riktig webblasare, inte ur kallkoden.
Det ar sjalva poangen: rubriker som pastod fel antal, knappar utan katalognyckel och
tva sektioner som aldrig byggdes sag alla korrekta ut i koden. Det syns bara nar man
startar sidan och raknar.

Commit: ``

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
| Kort totalt | **195** |
| Sektioner | 32 |
| Med katalognyckel | 195 / 195 |
| Med shadow DOM-miniatyr | 157 / 195  ⚠️ |
| Ritar sin design | 195 / 195 |
| Tandningsregel i dokumentet | 0  (ska vara 0) |
| Layout rord av katalogen | 0 i minnet, 0 pa disk  (ska vara 0/0) |

Tandningsregeln for alerts bor i en shadow root och far inte finnas i
`document.styleSheets` — dar kunde den na overlayen. Se `tests/browser/thumb-leak.browser.test.js`.

## Per sektion

| Sektion | Kort | Nyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|---|
| RANKING · SAMMA DESIGN FÖR TOP LIKE, TOP COINS OCH TOP POINTS | 20 | 20/20 | 20/20 | 20/20 | — | — |
| VYRA TOP STREAK | 4 | 4/4 | 0/4 ⚠️ | 4/4 | — | — |
| FOLLOWER, LIKE & DIAMOND GOALS · 18 RÖRLIGA DESIGNER | 18 | 18/18 | 9/18 ⚠️ | 18/18 | — | — |
| FAN LEVEL 50 · MILSTOLPE | 1 | 1/1 | 1/1 | 1/1 | — | — |
| FIREWORKS & BUBBLES · 3 DESIGNER | 3 | 3/3 | 3/3 | 3/3 | — | — |
| EGET INNEHÅLL | 3 | 3/3 | 3/3 | 3/3 | — | — |
| LAST-X ALERTS · VARJE DESIGN SEPARAT | 11 | 11/11 | 11/11 | 11/11 | — | — |
| GIFT JAR · VARJE MODELL SEPARAT | 5 | 5/5 | 5/5 | 5/5 | — | — |
| GUARDIAN EMBLEM | 2 | 2/2 | 2/2 | 2/2 | — | — |
| GIFT CAMPAIGN · LJUS OCH RÖRELSE | 9 | 9/9 | 9/9 | 9/9 | — | — |
| GIFT CAMPAIGN · EN GÅVA I FOKUS | 9 | 9/9 | 9/9 | 9/9 | — | — |
| LIKE FOUNTAIN | 1 | 1/1 | 1/1 | 1/1 | — | — |
| BATTLE MVP · 6 DESIGNER | 6 | 6/6 | 6/6 | 6/6 | — | — |
| BATTLE MVP · FIRANDE · 9 KOREOGRAFIER | 9 | 9/9 | 9/9 | 9/9 | — | — |
| Battle-paket · VIDEO FX · 9 paket | 9 | 9/9 | 0/9 ⚠️ | 9/9 | — | — |
| NEW FOLLOWER ALERT · 3 TEMAN | 3 | 3/3 | 3/3 | 3/3 | — | — |
| GIFTER LEVEL UP · VARJE MODELL SEPARAT | 9 | 9/9 | 9/9 | 9/9 | — | — |
| FAN LEVEL UP · 14 MODELLER | 14 | 14/14 | 14/14 | 14/14 | — | — |
| HEART ME GOAL · VARJE TEMA SEPARAT | 12 | 12/12 | 12/12 | 12/12 | — | — |
| TOP GIFT · DESIGNVAL | 4 | 4/4 | 1/4 ⚠️ | 4/4 | — | — |
| TOP GIFTERS PODIUM · VARJE RAM SEPARAT | 13 | 13/13 | 0/13 ⚠️ | 13/13 | — | — |
| BOXGAME | 1 | 1/1 | 1/1 | 1/1 | — | — |
| HJÄRTAN & MOLN | 9 | 9/9 | 9/9 | 9/9 | — | — |
| BERTIL PAKET | 1 | 1/1 | 1/1 | 1/1 | — | — |
| CHATTAVATAR | 3 | 3/3 | 3/3 | 3/3 | — | — |
| VIEWER SHOWCASE | 3 | 3/3 | 3/3 | 3/3 | — | — |
| ENERGIMÄTARE | 3 | 3/3 | 3/3 | 3/3 | — | — |
| ORDJAKTEN | 1 | 1/1 | 1/1 | 1/1 | — | — |
| QUIZ | 3 | 3/3 | 3/3 | 3/3 | — | — |
| SOCIAL-ALERT | 2 | 2/2 | 2/2 | 2/2 | — | — |
| SKATTKISTA · LIVE | 2 | 2/2 | 2/2 | 2/2 | — | — |
| LÅTÖNSKNINGAR · LIVE | 2 | 2/2 | 2/2 | 2/2 | — | — |

## Varje kort

### RANKING · SAMMA DESIGN FÖR TOP LIKE, TOP COINS OCH TOP POINTS

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Top Like | `catalog:toplike:voltage` | ✓ | ✓ | — | — |
| Top Coins | `catalog:ranking:templateTopCoins:voltage` | ✓ | ✓ | — | — |
| Top Points | `catalog:ranking:templateTopPoints:voltage` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:basic-v2` | ✓ | ✓ | — | — |
| Top Coins | `catalog:ranking:templateTopCoins:basic-v2` | ✓ | ✓ | — | — |
| Top Points | `catalog:ranking:templateTopPoints:basic-v2` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:prism-vertical` | ✓ | ✓ | — | — |
| Top Coins | `catalog:ranking:templateTopCoins:prism-vertical` | ✓ | ✓ | — | — |
| Top Points | `catalog:ranking:templateTopPoints:prism-vertical` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:prism-horizontal` | ✓ | ✓ | — | — |
| Top Coins | `catalog:ranking:templateTopCoins:prism-horizontal` | ✓ | ✓ | — | — |
| Top Points | `catalog:ranking:templateTopPoints:prism-horizontal` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:metall` | ✓ | ✓ | — | — |
| Top Coins | `catalog:ranking:templateTopCoins:metall` | ✓ | ✓ | — | — |
| Top Points | `catalog:ranking:templateTopPoints:metall` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:ljusring` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:ljusring:liggande` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:ljusring:staende` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:ljusring:vanster` | ✓ | ✓ | — | — |
| Top Like | `catalog:toplike:ljusring:hoger` | ✓ | ✓ | — | — |

### VYRA TOP STREAK

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Clean Flip | `catalog:topstreak` | — ⚠️ | ✓ | — | — |
| Top Streak · Design 1 | `catalog:topstreak:design:1` | — ⚠️ | ✓ | — | — |
| Top Streak · Design 2 | `catalog:topstreak:design:2` | — ⚠️ | ✓ | — | — |
| Top Streak · Design 3 | `catalog:topstreak:design:3` | — ⚠️ | ✓ | — | — |

### FOLLOWER, LIKE & DIAMOND GOALS · 18 RÖRLIGA DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Crown Orbit | `catalog:socialgoal:followers:crown-orbit:circle` | ✓ | ✓ | — | — |
| Crown Rail | `catalog:socialgoal:followers:crown-rail:landscape` | ✓ | ✓ | — | — |
| Crown Tower | `catalog:socialgoal:followers:crown-tower:portrait` | ✓ | ✓ | — | — |
| Heart Orbit | `catalog:socialgoal:likes:heart-orbit:circle` | ✓ | ✓ | — | — |
| Heart Rail | `catalog:socialgoal:likes:heart-rail:landscape` | ✓ | ✓ | — | — |
| Heart Tower | `catalog:socialgoal:likes:heart-tower:portrait` | ✓ | ✓ | — | — |
| Diamond Orbit | `catalog:socialgoal:diamonds:diamond-orbit:circle` | ✓ | ✓ | — | — |
| Diamond Rail | `catalog:socialgoal:diamonds:diamond-rail:landscape` | ✓ | ✓ | — | — |
| Diamond Tower | `catalog:socialgoal:diamonds:diamond-tower:portrait` | ✓ | ✓ | — | — |
| Goal Pro · Rak bar | `catalog:pggoal:1` | — ⚠️ | ✓ | — | — |
| Goal Pro · Pill | `catalog:pggoal:2` | — ⚠️ | ✓ | — | — |
| Goal Pro · Ring | `catalog:pggoal:3` | — ⚠️ | ✓ | — | — |
| Goal Pro · Mätare | `catalog:pggoal:4` | — ⚠️ | ✓ | — | — |
| Goal Pro · Steg | `catalog:pggoal:5` | — ⚠️ | ✓ | — | — |
| Goal Pro · Bara siffra | `catalog:pggoal:6` | — ⚠️ | ✓ | — | — |
| Goal Pro · Stående | `catalog:pggoal:7` | — ⚠️ | ✓ | — | — |
| Goal Pro · Smal med pil | `catalog:pggoal:8` | — ⚠️ | ✓ | — | — |
| Goal Pro · Stående pill | `catalog:pggoal:9` | — ⚠️ | ✓ | — | — |

### FAN LEVEL 50 · MILSTOLPE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fan Level 50 | `catalog:fanlevel50:royal` | ✓ | ✓ | — | — |

### FIREWORKS & BUBBLES · 3 DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Supernova | `catalog:giftfireworks:supernova` | ✓ | ✓ | — | — |
| November | `catalog:giftfireworks:november` | ✓ | ✓ | — | — |
| Gift Bubbles | `catalog:giftbubbles` | ✓ | ✓ | — | — |

### EGET INNEHÅLL

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Text | `catalog:custom:text` | ✓ | ✓ | — | — |
| Bild | `catalog:custom:image` | ✓ | ✓ | — | — |
| Video | `catalog:custom:video` | ✓ | ✓ | — | — |

### LAST-X ALERTS · VARJE DESIGN SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Last-X · Card | `catalog:lastx:card` | ✓ | ✓ | — | — |
| Last-X · Stack | `catalog:lastx:stack` | ✓ | ✓ | — | — |
| Last-X · Skew | `catalog:lastx:skew` | ✓ | ✓ | — | — |
| Last-X · Badge | `catalog:lastx:badge` | ✓ | ✓ | — | — |
| Last-X · Royal Coronation | `catalog:lastx:royal` | ✓ | ✓ | — | — |
| Last-X · Crown Banner | `catalog:lastx:crownBanner` | ✓ | ✓ | — | — |
| Last-X · Royal Amethyst | `catalog:lastx:royalAmethyst` | ✓ | ✓ | — | — |
| Last-X · Ice King | `catalog:lastx:iceKing` | ✓ | ✓ | — | — |
| Last-X · Neon Cyber | `catalog:lastx:neonCyber` | ✓ | ✓ | — | — |
| Last-X · Dragon Flame | `catalog:lastx:dragonFlame` | ✓ | ✓ | — | — |
| Last-X · Angel Gold | `catalog:lastx:angelGold` | ✓ | ✓ | — | — |

### GIFT JAR · VARJE MODELL SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Royal Lion | `catalog:giftjar:lion` | ✓ | ✓ | — | — |
| Ember Dragon | `catalog:giftjar:dragon` | ✓ | ✓ | — | — |
| Phoenix Rise | `catalog:giftjar:phoenix` | ✓ | ✓ | — | — |
| Midnight Panther | `catalog:giftjar:panther` | ✓ | ✓ | — | — |
| Sapphire Peacock | `catalog:giftjar:peacock` | ✓ | ✓ | — | — |

### GUARDIAN EMBLEM

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Blå kristall | `catalog:guardianemblem:model:sapphire` | ✓ | ✓ | — | — |
| Grön aura | `catalog:guardianemblem:model:emerald` | ✓ | ✓ | — | — |

### GIFT CAMPAIGN · LJUS OCH RÖRELSE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fokus | `catalog:giftcampaign:fokus:landscape` | ✓ | ✓ | — | — |
| Fokus | `catalog:giftcampaign:fokus:portrait` | ✓ | ✓ | — | — |
| Classic | `catalog:giftcampaign:classic:landscape` | ✓ | ✓ | — | — |
| Classic | `catalog:giftcampaign:classic:portrait` | ✓ | ✓ | — | — |
| Gåvoflöde | `catalog:giftcampaign:flode:landscape` | ✓ | ✓ | — | — |
| Gåvoflöde | `catalog:giftcampaign:flode:portrait` | ✓ | ✓ | — | — |
| Gåvokarusell | `catalog:giftcampaign:karusell:landscape` | ✓ | ✓ | — | — |
| Guldrad | `catalog:giftcampaign:guldrad:landscape` | ✓ | ✓ | — | — |
| Neonraden | `catalog:giftcampaign:neonrad:landscape` | ✓ | ✓ | — | — |

### GIFT CAMPAIGN · EN GÅVA I FOKUS

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fokus | `catalog:giftcampaign:fokus:landscape` | ✓ | ✓ | — | — |
| Fokus | `catalog:giftcampaign:fokus:portrait` | ✓ | ✓ | — | — |
| Classic | `catalog:giftcampaign:classic:landscape` | ✓ | ✓ | — | — |
| Classic | `catalog:giftcampaign:classic:portrait` | ✓ | ✓ | — | — |
| Gåvoflöde | `catalog:giftcampaign:flode:landscape` | ✓ | ✓ | — | — |
| Gåvoflöde | `catalog:giftcampaign:flode:portrait` | ✓ | ✓ | — | — |
| Gåvokarusell | `catalog:giftcampaign:karusell:landscape` | ✓ | ✓ | — | — |
| Guldrad | `catalog:giftcampaign:guldrad:landscape` | ✓ | ✓ | — | — |
| Neonraden | `catalog:giftcampaign:neonrad:landscape` | ✓ | ✓ | — | — |

### LIKE FOUNTAIN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Like Fountain | `catalog:likefountain` | ✓ | ✓ | — | — |

### BATTLE MVP · 6 DESIGNER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Inferno | `catalog:battlemvp:inferno` | ✓ | ✓ | — | — |
| Royal | `catalog:battlemvp:royal` | ✓ | ✓ | — | — |
| Cyber | `catalog:battlemvp:cyber` | ✓ | ✓ | — | — |
| Storm | `catalog:battlemvp:storm` | ✓ | ✓ | — | — |
| Aurora | `catalog:battlemvp:aurora` | ✓ | ✓ | — | — |
| Samurai | `catalog:battlemvp:samurai` | ✓ | ✓ | — | — |

### BATTLE MVP · FIRANDE · 9 KOREOGRAFIER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Guldkrona | `catalog:battlemvp:celebration:gold-ribbon` | ✓ | ✓ | — | — |
| Lion Clash | `catalog:battlemvp:celebration:lion-clash` | ✓ | ✓ | — | — |
| Royal | `catalog:battlemvp:celebration:ram-royal` | ✓ | ✓ | — | — |
| Inferno | `catalog:battlemvp:celebration:ram-inferno` | ✓ | ✓ | — | — |
| Ice | `catalog:battlemvp:celebration:ram-ice` | ✓ | ✓ | — | — |
| Cyber | `catalog:battlemvp:celebration:ram-cyber` | ✓ | ✓ | — | — |
| Storm | `catalog:battlemvp:celebration:ram-storm` | ✓ | ✓ | — | — |
| Aurora | `catalog:battlemvp:celebration:ram-aurora` | ✓ | ✓ | — | — |
| Samurai | `catalog:battlemvp:celebration:ram-samurai` | ✓ | ✓ | — | — |

### Battle-paket · VIDEO FX · 9 paket

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Pink Princess · hela paketet | `catalog:glovesnipe:pinkPrincess:pack:2` | — ⚠️ | ✓ | — | — |
| Royal Ruby · hela paketet | `catalog:glovesnipe:royalRuby:pack:2` | — ⚠️ | ✓ | — | — |
| Cloud Fox · hela paketet | `catalog:glovesnipe:cloudFox:pack:2` | — ⚠️ | ✓ | — | — |
| Neon Miami · hela paketet | `catalog:glovesnipe:neonMiami:pack:2` | — ⚠️ | ✓ | — | — |
| Samurai Storm · hela paketet | `catalog:glovesnipe:samuraiStorm:pack:2` | — ⚠️ | ✓ | — | — |
| Street Art · hela paketet | `catalog:glovesnipe:streetArt:pack:2` | — ⚠️ | ✓ | — | — |
| Ice Frost · hela paketet | `catalog:glovesnipe:iceFrost:pack:2` | — ⚠️ | ✓ | — | — |
| Jungle Spirit · hela paketet | `catalog:glovesnipe:jungleSpirit:pack:2` | — ⚠️ | ✓ | — | — |
| Golden Holiday · hela paketet | `catalog:glovesnipe:goldenHoliday:pack:2` | — ⚠️ | ✓ | — | — |

### NEW FOLLOWER ALERT · 3 TEMAN

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Follower Spotlight · Gold | `catalog:followeralert:gold` | ✓ | ✓ | — | — |
| Follower Spotlight · Ocean | `catalog:followeralert:ocean` | ✓ | ✓ | — | — |
| Follower Spotlight · Blush | `catalog:followeralert:blush` | ✓ | ✓ | — | — |

### GIFTER LEVEL UP · VARJE MODELL SEPARAT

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

### FAN LEVEL UP · 14 MODELLER

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Fan Level Up · Hero Card | `catalog:fanlevel:layout:hero` | ✓ | ✓ | — | — |
| Fan Level Up · Original Fan Stack | `catalog:fanlevel:layout:stack` | ✓ | ✓ | — | — |
| Fan Level Up · Heartbeat Side | `catalog:fanlevel:layout:heartbeat` | ✓ | ✓ | — | — |
| Fan Level Up · Fan Badge Reveal | `catalog:fanlevel:layout:badgereveal` | ✓ | ✓ | — | — |
| Fan Level Up · Loyalty Ring | `catalog:fanlevel:layout:loyalty` | ✓ | ✓ | — | — |
| Fan Level Up · Rising Hearts | `catalog:fanlevel:layout:hearts` | ✓ | ✓ | — | — |
| Fan Level Up · Welcome Ribbon | `catalog:fanlevel:layout:ribbon` | ✓ | ✓ | — | — |
| Fan Level Up · Community Duo | `catalog:fanlevel:layout:duo` | ✓ | ✓ | — | — |
| Fan Level Up · Ascend | `catalog:fanlevel:layout:ascend` | ✓ | ✓ | — | — |
| Fan Level Up · Heart Reveal | `catalog:fanlevel:layout:heartreveal` | ✓ | ✓ | — | — |
| Fan Level Up · Hjärtats gåva | `catalog:fanlevel:layout:heartgift` | ✓ | ✓ | — | — |
| Fan Level Up · Golden Stage | `catalog:fanlevel:layout:goldenstage` | ✓ | ✓ | — | — |
| Fan Level Up · Heart Lift | `catalog:fanlevel:layout:heartlift` | ✓ | ✓ | — | — |
| Fan Level Up · Luminous | `catalog:fanlevel:layout:luminous` | ✓ | ✓ | — | — |

### HEART ME GOAL · VARJE TEMA SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Heart Me Goal · Classic | `catalog:heartgoal:classic` | ✓ | ✓ | — | — |
| Heart Me Goal · Dark | `catalog:heartgoal:dark` | ✓ | ✓ | — | — |
| Heart Me Goal · Emerald | `catalog:heartgoal:emerald` | ✓ | ✓ | — | — |
| Heart Me Goal · Galaxy | `catalog:heartgoal:galaxy` | ✓ | ✓ | — | — |
| Heart Me Goal · Golden | `catalog:heartgoal:golden` | ✓ | ✓ | — | — |
| Heart Me Goal · Ice | `catalog:heartgoal:ice` | ✓ | ✓ | — | — |
| Heart Me Goal · Neon | `catalog:heartgoal:neon` | ✓ | ✓ | — | — |
| Heart Me Goal · Ocean | `catalog:heartgoal:ocean` | ✓ | ✓ | — | — |
| Heart Me Goal · Sakura | `catalog:heartgoal:sakura` | ✓ | ✓ | — | — |
| Heart Me Goal · Frost | `catalog:heartgoal:frost` | ✓ | ✓ | — | — |
| Heart Me Goal · Midnight | `catalog:heartgoal:midnight` | ✓ | ✓ | — | — |
| Heart Me Goal · Citrus | `catalog:heartgoal:citrus` | ✓ | ✓ | — | — |

### TOP GIFT · DESIGNVAL

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Top Gift · Design 1 | `catalog:topgift:premium:neon` | — ⚠️ | ✓ | — | — |
| Top Gift · Design 2 | `catalog:topgift:premium:royal` | — ⚠️ | ✓ | — | — |
| Top Gift · Design 3 | `catalog:topgift:premium:fokus` | ✓ | ✓ | — | — |
| Top Gift · Design 4 | `catalog:ranking:templateTopCoins:signal-orbit` | — ⚠️ | ✓ | — | — |

### TOP GIFTERS PODIUM · VARJE RAM SEPARAT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Top Gifter Podium · Kodad ram | `catalog:pgpodium:none` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Royal Phoenix | `catalog:pgpodium:royal-phoenix` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Obsidian Dragon | `catalog:pgpodium:obsidian-dragon` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Gilded Lion | `catalog:pgpodium:gilded-lion` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Frostfire Crown | `catalog:pgpodium:frostfire-crown` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Diamond Halo | `catalog:pgpodium:diamond-halo` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Midnight Butterfly | `catalog:pgpodium:midnight-butterfly` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Thunder Warden | `catalog:pgpodium:thunder-warden` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Stellar Emperor | `catalog:pgpodium:stellar-emperor` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Ocean Oracle | `catalog:pgpodium:ocean-oracle` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Moonlit Sakura | `catalog:pgpodium:moonlit-sakura` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Celestial Serpent | `catalog:pgpodium:celestial-serpent` | — ⚠️ | ✓ | — | — |
| Top Gifter Podium · Neon Valkyrie | `catalog:pgpodium:neon-valkyrie` | — ⚠️ | ✓ | — | — |

### BOXGAME

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Boxgame-klocka | `catalog:boxgame` | ✓ | ✓ | — | — |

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

### VIEWER SHOWCASE

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Name Takeover | `catalog:vyrapaket:showcase:takeover` | ✓ | ✓ | — | — |
| Halo Reveal | `catalog:vyrapaket:showcase:halo` | ✓ | ✓ | — | — |
| Spotlight Slide | `catalog:vyrapaket:showcase:spotlight` | ✓ | ✓ | — | — |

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

### QUIZ

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Quiz · Frågerad | `catalog:vyrapaket:quiz:fragerad` | ✓ | ✓ | — | — |
| Quiz · Spelkort | `catalog:vyrapaket:quiz:spelkort` | ✓ | ✓ | — | — |
| Quiz · Quiz Show | `catalog:vyrapaket:quiz:quizshow` | ✓ | ✓ | — | — |

### SOCIAL-ALERT

| Design | Katalognyckel | Shadow | Ritar | Senast andrad | PR |
|---|---|---|---|---|---|
| Social-alert · 1 · Glanskort | `catalog:socialalert:glans` | ✓ | ✓ | — | — |
| Social-alert · 2 · Ikon som öppnas | `catalog:socialalert:kapsel` | ✓ | ✓ | — | — |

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

