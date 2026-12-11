# VYRA Project State

## Checkpoint 59 — Engelska hela vägen: studions SV/EN styr också sändningen (2026-12-11)

PR #917. Två steg: först panelen i Layout, flikarna på telefon och katalogens vyer (de stod kvar på
svenska efter EN), sedan texten **i** widgetarna — på duken och i OBS-källan.

### Hur det hänger ihop

- `vyra-sprak.js` (VyraLang) översätter studions ram och hoppar fortfarande över allt under
  `data-sprak-utom` (duken, widgetarna, katalogens förhandsvisningar). Den går ur i overlay-läge.
- `vyra-sprak-sandning.js` översätter widgettexten — i studion **och** i overlay-läge. Språket kommer
  från `VyraLang.current()` i studion och från layoutfältet `state.sandningsSprak` i OBS. Studion skriver
  fältet (`'en'`, eller tar bort det för svenska) via `VyraSessionState.writeActive` — inte `save()`, så ett
  språkbyte hamnar inte i ångra-historiken. Fältet följer layouten genom molnsynken; servern validerar
  bara widgetarna.
- Ordlistan är `vyra-sprak-widget-en.js` (`VyraSprakWidgetEn`): hela strängar och mönster, aldrig ord
  för ord. Namn, egna titlar och chattrader översätts inte — bara strängar som står i ordlistan.
- Text på canvas går via en patch av `fillText`/`strokeText`/`measureText` (flagga `__vyraSandning`).
- Guardian-emblemets banderoll läser `VyraSandningSprak` före `VyraLang`, så den följer sändningen.

### Invarianter

- En ny widgettext som ska bli engelsk måste stå i `vyra-sprak-widget-en.js` (eller panelens
  `vyra-sprak-panel-en.js` för studions ram). `tests/browser/sandning-sprak.browser.test.js` går igenom
  hela katalogen med events i EN och faller på varje kvarvarande å/ä/ö.
- Duken visar alltid samma språk som tittarna ser. Det finns ingen separat växel för sändningen.
- De visuella referenserna ritas på svenska: Guardian-emblemets två modeller togs om (`historik.md`)
  när banderollen slutade följa webbläsarens språk.

### Känt, inte rättat

Provperiodens påminnelse ("Provperioden slutar imorgon", `vyra-trial-onboarding.js`) saknar vakt mot
overlay-läge och kan ritas över OBS-utgången för ett inloggat konto. Hör till betalningsdomänen.

## Checkpoint 58 — Efter sändningen: fyra fel till, och mätning där orsaken saknas (2026-11-19)

Fyra PR:er mergade efter #798 (checkpoint 57): #799, #800, #801 och #802, och ett femte fel (`repeatEnd` i skrivbordsappen) rättat i den PR som bär den här checkpointen. Två felsökningar låg bakom, en
egen genomläsning av koden och en oberoende granskning av samma commit; där de pekade ut samma rad
verifierades den mot koden innan något ändrades. **#800 är inte provad av den här sessionen** — siffrorna
för den kommer från PR-beskrivningen.

### Vad som rättades

| PR | Fel | Rättning |
|---|---|---|
| #799 | `cloudEvent()` (`tiktok-bridge/normalizer.js`) listar sina fält uttryckligen och tappade `streakId` och `repeatEnd`, som bryggan sätter. På molnvägen visades streaken aldrig tidigt (`live-client.js` kräver `streakId`), och Goal Pro/Podium såg inte att en gåva var avslutad: två avslutade gåvor inom 12 s räknades 2 + 1 i stället för 2 + 3 | Båda fälten bärs villkorligt i `cloudEvent()` och serverns `cleanEvent()`. Ett event från en äldre brygga ser ut som förut |
| #800 | Top Like Neonramar (`toplike-ljusring.js`): passningen skrev `font-size` och bevakaren lyssnade på sina egna skrivningar, så ett namn som måste krympas startade en synk varje bildruta. OBS-källan frös 20–120 s. Dessutom köade `server/index.js` utan tak åt mottagare som slutat läsa (heap out of memory vid 4 GB) | Passning en gång per namn och bredd; servern stänger anslutningen över 1 MB väntande data och EventSource kopplar upp igen med Last-Event-ID. Enligt PR-beskrivningen: bildrutor per fyrverkeri 2 → 137–181 i OBS:s egen webbläsare, största släp 54,6 s → 0,33 s |
| #801 | Like Fountain: `live-client.js` skickar varje like två vägar (`emit('vyra-live-event')` och `routeLiveBattleEvent`) och båda ropade `triggerLikeFountainPop` — fem likes räknades som tio. `lfPopPa` ropade dessutom `save()` per like, alltså en molnsparning per like | Lyssnaren i `like-fountain-portal.js` markerar eventet (`__fontanKlar`), routern i `media.js` hoppar över markerade. `lfPopPa` sparar inte längre |
| #802 | Sound Alerts kastade händelser över 30 s, men loggen sa inte var tiden försvann | Ingen rättning — **mätning**, se nedan |
| denna PR | Skrivbordsappen skickade aldrig `repeatEnd`, så samma felräkning i Goal Pro/Podium som #799 rättade på molnvägen fanns kvar över desktopvägen | `electron-app/tiktok-service.js` sätter `repeatEnd: true` på varje gåva som skickas (mellanframes returneras redan tidigare), och `local-server.js` `cleanEvent()` bär fältet villkorligt, som `server/event-bus.js` |

### Mätningen vid ljudgrinden (#802)

Orsaken till de 30 s-kastade ljudlarmen är **inte fastställd**. Åldern i grinden är `at` (satt av bryggan i
`cloudEvent`) mot serverns klocka, alltså summan av TikTok → brygga → server → klient plus varje klockas fel
mot de andra. En brygga vars klocka går fel mot servern ser ut som en fördröjning utan att något är långsamt.

`saNotera()` i `sound-alerts.js` sparar i `window.VyraLjudgrind`: för de 20 senaste kastade händelserna alla
tider och de tre sträckorna var för sig (`steg.tiktokTillBryggaMs`, `bryggaTillServerMs`,
`serverTillKlientMs`, `null` när fältet saknas), PC-klockans fel mot servern och en markering för historik vid
laddning; dessutom åldern på de 50 senaste händelserna som nådde grinden (`aldrar`). Bara mätvärden: inget
beslut ändras, inget går genom händelsebussen. **Sound Alerts spelar aldrig i OBS-källan**
(`sound-alerts.js`: `saIOverlay()` ger `return`) — avläsningen görs i studiofliken eller VYRA Desktop.

### Invarianter som gäller efter de här ändringarna

- `streakId` och `repeatEnd` bärs genom hela kedjan brygga → server → klient. Ändras något av leden, ändra alla tre (`tests/streak-molnvagen.test.js` kör hela kedjan).
- En like ändrar aldrig layouten. Like Fountains livevärden (`fountainUser`, `profileImage`, `fountainLikeCount`) ligger på widgeten i minnet och följer med nästa riktiga sparning. Efter en omladdning visar etiketten tittaren från nästa like.
- `live-client.js` skickar varje event två vägar. En ny widgettrigger som lyssnar på `vyra-live-event` **och** anropas av `routeLiveBattleEvent` räknar varje event två gånger om den inte markerar eventet.

### Goal Pro och Podium sparar inte layouten (mätt 2026-11-19)

De sex sparningarna på 15 s i provet från #798 kom inte från Goal Pro eller Podium. `tests/browser/pg-sparar-inte.browser.test.js`
kör en layout med bara de två widgetarna, tolv gåvor, tolv likes och följare genom `VyraLive.ingest`, och räknar skrivningar av
`vyra-state`: **0**. En kontroll i samma prov anropar `save()` och kräver minst en skrivning, så noll kan inte bero på att
mätningen är blind. Like Fountain (#801) var den som skrev.

**Lärdom om att mäta sparningar i webbläsarprov:** `save` är en `const` i det globala lexikala scopet. Den ligger inte på `window` och
går inte att skriva över, så en spion på `window.save` fångar aldrig något och ger noll vad som än händer. Första versionen av
fontänprovet i #801 gjorde så. Räkna i stället skrivningar av nyckeln `vyra-state` (`Storage.prototype.setItem`), vänta in
`writeActive` (asynkron), och lägg alltid in en kontroll som visar att mätningen kan ge något annat än noll. Fontänprovet är
rättat och faller nu på gamla koden (`3 !== 0` när `save()` läggs tillbaka i `lfPopPa`).

### Tvingad layout i Goal Pro (rättat)

Mätt i Chromium med en layout med Like Fountain, Last X, Goal Pro och Podium och trafik genom `VyraLive.ingest` (30 händelser):
läsningar av `clientWidth`/`offsetParent`/`getBoundingClientRect`/`getComputedStyle`, tidtagna per anropsplats.

| | anrop | tid i tvingade layouter |
|---|---|---|
| före | 957 | 1 129 ms, **1 102 ms på en enda rad** (`paintSteps`, `playground-widgets.js`) |
| efter | 24 | 0,0 ms |

**Orsak:** Goal Pro bygger alla nio designer och döljer de som inte är valda med `display:none` på kortet (`.gvc`). Varje
bildruta (`paintText`, via `loop`) skrev text och staplar för alla designer och läste sedan `clientWidth`/`offsetParent` på
raderna. Läsningen tvingar webbläsaren att räkna ut hela layouten efter skrivningarna.

**Rättning, två steg (i `playground-widgets.js`):**
1. `gomd(el)` svarar ur kortets egen inline-stil om designen är dold, utan layout, och `cwOf(el)` ger då 0 — samma svar som
   `clientWidth` gav för en dold design. Bara att vakten ensam räckte inte: kostnaden flyttade till nästa läsning, i den synliga designen.
2. Bredden på en synlig design cachas i en `ResizeObserver` (`cwOf`), så bildrutan inte läser den. Utan `ResizeObserver` (jsdom) läses
   bredden direkt som förut. `offsetParent`-kontrollerna på raderna ersattes av bredden (`clientWidth > 0` betyder renderad).
   `ring` och `g4` (SVG, där `clientWidth` är 0) behåller `offsetParent`, men bara för synliga designer.

**Likhet mot förut:** alla nio designer jämfördes före och efter med slutvärdet nått (40 %, 799 mynt): texter, markörens
position (t.ex. `351.56px`) och stapelbredder är identiska för 9 av 9. Före rättningen gick räkneverket också märkbart
långsammare (787 mot 793 efter 9 s), vilket är samma kostnad sedd från andra hållet.

**Prov:** `tests/browser/pg-tvingad-layout.browser.test.js` räknar läsningar av `clientWidth` som kostar en layout (över 3 ms).
Gamla koden: 270 av 2 950. Nya koden: 0. Provet har en kontroll att mätningen kan se en läsning.

### Tvingad layout i Like Fountain (rättat, andra försöket)

Mätt i Chromium, 30 likes genom `VyraLive.ingest`, **utan vald widget** (OBS-likt: `vyra-proportioner.js` läser bara layout i editorn):

| | tvingad layout | tid |
|---|---|---|
| före | 60 läsningar | 368 ms (12 ms per like): `lfPulsPa` (`media.js`, `void root.offsetWidth`) och `lfPopPa` (`void el.offsetWidth` direkt efter `innerHTML` med upp till 60 nya element) |
| efter | 0 | 0,1 ms |

**Rättning:** klassen läggs tillbaka två bildrutor senare (`lfNastaRuta`, två `requestAnimationFrame`) i stället för efter en
tvingad läsning. Två, inte en: en enda rAF körs i samma bildruta som händelsen, före stilberäkningen, och då ser webbläsaren
aldrig att klassen togs bort. Utan `requestAnimationFrame` (jsdom) körs det direkt.

**Mätfel jag gjorde först:** instrumenteringen lade getter-omslaget för `offsetWidth` på fel prototyp (`Element` i stället för
`HTMLElement`) och såg därför ingenting från Like Fountain eller Last X. Mät alltid med en kontroll att instrumenteringen kan se en
känd läsning.

### Prov

| Prov | Resultat |
|---|---|
| `tests/streak-molnvagen.test.js` (nytt, 5) | 4 av 5 faller på gamla koden, alla går på nya |
| `fontan-livevag.browser.test.js`, nytt prov genom `VyraLive.ingest` | gamla koden `10 !== 5`, nya går |
| `tests/ljudgrind-matning.test.js` (nytt, 4) | 0 av 4 på gamla koden, 4 av 4 på nya |
| `electron-app/test/larlage-paritet.test.js`, två nya prov för `repeatEnd` (tjänsten och hela vägen genom `cleanEvent`) | båda faller på gamla koden, går på nya |
| `electron-app npm test` | 171 / 171 |
| rot `npm test` efter #802 | 3192 godkända, 0 fel, 3 överhoppade |
| CI på #799, #801, #802 | alla 14 kontroller gröna (`katalogkarta` överhoppad) |

### Inte provat — står kvar

- **Riktig TikTok-trafik** och **OBS:s egen webbläsare** (#800 provades mot inspelad trafik i OBS, men inte de här rättningarna).
- **Tvingad layout i Last X** är mätt men inte rättad (se "Tvingad layout i Like Fountain" nedan). **Rättelse:** den här checkpointens första version påstod att Like Fountain och Last X inte bidrog märkbart. Det var fel — mätningen läste `offsetWidth` via fel prototyp och var blind för den. Like Fountain kostade ungefär 12 ms per like.
- Bryggans retry vid misslyckad leverans, ordning och återanslutning med SSE-ID, och antaganden om TikToks payloads är **inte granskade av den här sessionen**; de kommer från den oberoende granskningen och är inte verifierade.

### Nästa steg

1. Efter nästa sändning: läs `VyraLjudgrind.stoppade` och `VyraLjudgrind.aldrar` i studiofliken, och `docs/live-verifiering.md`. Fyll i den efteråt.
2. Last X: `void box.offsetWidth` i `enterLX` (en gång per alert) och `applyLX` som sparar layouten 700 ms efter varje alert (`w.lastXLatest`, medvetet, så kortet minns senaste personen). Mät `enterLX` separat; `legacyShowLastX` (gamla mallar) ropar `save()` per händelse.

## Checkpoint 57 — Sändningen: fördröjning över tid, alertkön, omritning och mätning i OBS (2026-11-19)

PR #798 mergad till `main` (`a92cbc2`, vanlig merge-commit, åtta commits). Underlag: Davids rapport
2026-11-18 — inspelningen av sändningen (2 h, granskad i sin helhet), LIVE-kontrollens sparade fil
och "Problem i sändningen". Allt nedan är **mätt** genom en riktig kedja lokalt: VYRA-servern mot
Postgres 18 och Redis-kompatibel Memurai, en riktig OBS-länk (`?access=`), händelser genom samma
intag som TikTok-bryggan använder. Gammal kod = `main` före PR:en.

### Fel och mätning

| fel | gammal kod | ny kod |
|---|---|---|
| MVP släcks av omritningen när studion sparar vinnarens namn | synlig 1 s | synlig 10 s |
| Sidan halkar efter under belastning (6 000 tittare, 90 händelser/s) | släp upp till 17,5 s | under 0,45 s |
| Fan Level Up väntar bakom alerter som saknar widget (följare, Guardian) | tänds 15 s för sent | tänds direkt |
| Samma level-up stämplas på flera samtidiga händelser | flera visningar i rad | en stämpel av fem händelser |
| Flyttad widget når OBS | upp till 2,8 s (timrar i koden) | 0,94 s uppmätt |

### Vad som ändrades

1. **Fördröjning över tid** — `live-leaderboard.js` minns topplistan per mått i stället för att
   sortera alla tittare vid varje händelse. `action-runtime.js` håller poängreskontran i minnet och
   skriver ner den högst fyra gånger i sekunden.
2. **Alertkön** — `runtime-controls.js`: en alert utan synlig widget av sin typ tar ingen plats i kön.
3. **Omritning** — OBS-källan väntar med omritningen tills pågående effekter spelat klart (högst
   12 s). MVP tänds igen efter en omritning.
4. **Level-up en gång** — `server/viewer-levels.js` köar per tittare; klienten köar samma
   namn+nivå en gång.
5. **Snabbare sparning** — `cloud-sync.js` köar ändringen direkt och skickar efter 0,5 s.
6. **Mätning i OBS** — `overlay-matning.js` → `server/obs-matning.js` → "Problem i sändningen":
   tidtagning, bildrutor, lagring, fyrverkeriets bildrutor, filer som inte gick att spela.
   **Går aldrig genom händelsebussen** — händelsekontraktet är orört. Nya prov:
   `server/test/obs-matning.test.js`, `tests/overlay-matning.test.js`.

### Alla widgetar

Alla 182 katalognycklar kördes genom den riktiga kedjan med en hel provsändning per omgång: 182
skapades och ritades, 0 JavaScript-fel, 0 exempelnamn i OBS, 0 alerter som fastnade, 176 syntes. De
sex som inte syntes är Quiz och Viewer Showcase, som kräver att streamern startar dem.

### CI vid merge

Alla 15 kontroller klara: 14 gröna, `katalogkarta` överhoppad. Bland de gröna: alla sex
webbläsardelar, `test-visuell`, `test-client`, `test`, `test-tiktok-bridge`, `goal-runtime`,
`windows-installer`.

### Inte provat — står kvar

- **Riktig TikTok-trafik:** händelserna är inmatade genom intaget, inte från TikTok.
- **OBS:s egen webbläsare:** provat i Chrome.
- **TTS och Sound Alerts:** inte provade. Loggen från sändningen visar att ljudlarm ströps för
  händelser som kom över 30 s för sent.
- **Layoutsparning vid händelser:** Goal Pro, Podium och Like Fountain får studion att spara
  layouten vid händelser (sex sparningar på 15 s i provet). Inte ändrat här — på tur.

### Nästa steg

1. Läs `docs/live-verifiering.md` före nästa sändning och fyll i den efteråt; läs av de nya
   mätraderna i "Problem i sändningen" mot siffrorna ovan.
2. Titta på varför Goal Pro, Podium och Like Fountain sparar layouten vid händelser.
3. Prova TTS och Sound Alerts mot sen leverans (över 30 s).

## Checkpoint 56 — TikTok-event borta: kedjan som aldrig publicerade ett event (2026-09-24)

**TikTok-event finns inte längre.** David och Codex byggde den, men den blev aldrig färdig, och den
togs bort i sin helhet (#516). Den som letar efter den i koden ska veta att den är borttagen med
avsikt och inte försvunnen av misstag.

### Vad den var — en kedja i två ändar, inte två funktioner

| led | fil | vad den gjorde |
|---|---|---|
| avläsaren (Desktop) | `electron-app/tiktok-event-service.js` + `tiktok-event-connector.js/.css` | öppnade ett TikTok-fönster, skrapade eventsidan, stoppade ofullständig information |
| publiceringen (framsidan) | `tiktok-events-data.js` + `landing-events.js/.css` | renderade det som blivit verifierat |

Den avgörande mätningen: `tiktok-events-data.js` stod med `events: Object.freeze([])`. **Kedjan
publicerade aldrig ett enda event** — framsidan visade platshållaren "Vi verifierar veckans event"
från den dag den lades in till den dag den togs bort. Båda leden var alltså värdelösa var för sig
och tillsammans, vilket är skälet till att hela kedjan gick och inte bara ena änden.

Borttaget: åtta filer, alla referenser i `index.html` och `studio.html`, de fyra
`/api/tiktok-events/*`-rutterna i Desktop, `main.js`-kopplingen, paketlistan och fem rader i
`.claude/domaner.json`. Filerna och kartan **måste** gå i samma commit —
`tests/domankarta.test.js` jämför kartan mot git-spårade filer, så vilken ordning som helst ger ett
rött mellanläge.

### Tre saker som bär namnet men inte hörde dit

Det här är checkpointens viktigaste rad, för nästa gång någon söker på "tiktok-event" och tror sig
hitta rester:

1. **`tiktok-fields.js` och `tiktok-service.js`** är den riktiga LIVE-bryggan. Orörda.
2. **Allt som heter "TikTok-event" i `docs/`** syftar på LIVE-*händelseströmmen* (gåvor, likes) —
   inte kalendern. Bland annat live-verifiering punkt 6. Står kvar.
3. **Versionen 1.2.5** i `electron-app/package.json` är appens versionsnummer, inte funktionens.

### Den kvarleva som hade blivit farlig

Avläsaren loggade in användaren på TikTok i en **beständig** session, `persist:vyra-tiktok-events`.
Tas koden bort utan mer blir riktiga TikTok-inloggningskakor kvar i `userData` på varje maskin som
provade funktionen — utan att något längre kan nå eller rensa dem. `main.js` tvättar nu den
partitionen vid start: gratis no-op när mappen är tom, inlindad i try/catch så den aldrig hindrar
appen från att starta.

**Lagren står utskrivna med flit.** Ett argumentlöst anrop får inte finnas i `main.js` —
`test/clean-update.test.js` förbjuder det, av gott skäl: på `defaultSession` hade det raderat
kontots kakor och sparade layouter. Vakten läser källan som **text**, så formen får inte ens stå i
en kommentar i filen. Det tog två försök att lära sig.

### Mätt efter borttagningen

| svit | resultat |
|---|---|
| rot `npm test` | 1989 godkända, 0 fel, 3 överhoppade |
| `npm run test:skript` | 28 / 28 |
| `electron-app npm test` | 156 / 156 |
| `tests/domankarta.test.js` | 7 / 7 — alla 294 filer i roten har exakt en ägare |
| `tests/browser-skarvning.test.js` | 7 / 7 |
| browser-prov mot studions sidopanel och landningssidan | 78 / 78, noll överhoppade |
| kvarvarande referenser i repot | noll |

Landningssidan väntar nu **fyra** delar i stället för fem
(`tests/browser/landningssida.browser.test.js`).

**En anteckning om browserproven:** de hoppas inte över i den här sandlådan. Chromium finns
förinstallerad, och `VYRA_CHROMIUM=/opt/pw-browsers/chromium-1194/chrome-linux/chrome` får
`tests/helpers/webblasare.js` att hitta den. Utan den variabeln rapporteras sviten som överhoppad
— grön av tomhet, precis det som helpern själv varnar för i sin kommentar.

---

## Checkpoint 55 — Dagen då vakterna gick sönder, och vad de lärde oss (2026-09-23/24)

Ett dygns arbete i fem spår. Fyra PR:er in, två stängda, och tre vakter som visade sig mäta något
annat än de påstod. **Det sista är den viktigaste delen av checkpointen** — de tre misstagen nedan
kostade mest tid, och alla tre hade samma form: en medveten design lästes som ett slarvfel.

### Vad som gick in

| | |
|---|---|
| `c8d7f3d0` | **Top Gift: 40 designer → 2.** Sju gåvoramar, tolv VYRA ORIGINAL och nitton premiumdesigner pensionerade. `topgift-pension.js` lindar sparade layouter så ingen widget går sönder. Elva av tolv ORIGINAL-kort var dubbletter — identiskt tema, två bredder. |
| `1b9a0c01` | Inloggningsprovets race vid redirect (Codex) |
| `746a242d` | **Poängmotorn + Ranking-widget.** `server/points-runtime.js`, tre orörda rankningar, token-skopade läsrutter. Verifierad mot riktig Postgres. |
| `d564d015` | 95 omskrivna referensbilder, de två tyngsta browserproven, Like Fountains CSS |

Stängda: **#511** (överspelad av #506 — hade gjort två gröna prov röda) och **#513** (samma två
rader som redan låg inne).

### De tre vakterna som mätte fel sak

**1. `premium-final.css` bar tio pensionerade designer.** Gallringen städade `studio.css` och
katalogen. Kvar låg 32 selektorer och fyra keyframes som *såg ut som* fungerande designer när man
läste filen. Nytt prov läser namnen ur pensionstabellen och söker dem i **alla** CSS-filer i roten
— inte bara den fil någon råkade tänka på.

**2. En lös CSS-selektor slukade partikelklassen.** När Like Fountains canvas togs bort lämnades
`.lf-stream canvas` utan block. Parsern slog ihop den med nästa regel över en mellanliggande
kommentar, så `.lf-p` blev `.lf-stream canvas .lf-p` och matchade ingenting. **Partiklarna stod
utan grundstil i skarpt läge.** Tre vakter missade det: klammerbalansen går jämnt ut, browserprovet
räknar noder och inte stil, och `catalog:likefountain` står i `UTAN_REFERENS`. Ingen av dem läser
CSS:en som en **parser** gör. Codex hittade den; fixen ligger i `b2fb5077` + `9f45123d`.

**3. Overlaylänkens fält hade noll marginal vid alla fyra fönsterbredder.** Etikettkolumnen var
fasta 170 px och fältet fick resten. I CI klipptes adressen (fält 375 px, adress 389). Uppmätt
samma maskin, samma kod, två körningar: fältet blev 382 px den ena gången och 439 den andra — det
är inte tre maskiner, det är tre ögonblick i samma omflöde. Etiketten krymper nu först
(`minmax(0,170px)`) och fältet har ett golv i `ch`, som skalar med typsnittet där `px` inte gör det.

### Referensuppsättningen hade glidit från runnern

95 av 95 nycklar föll i `ci.yml`, 93 av 96 i referensworkflowen. **Beviset att det var miljön:**
alla tolv `heartgoal`-teman skilde på exakt 36711 av 60720 pixlar. Tolv teman som skiljer sig i
färg kan inte ge identiskt tal av en kodändring.

Full omkörning av `visuell-referenser.yml` på pinnad Chromium löste det, och de nya bilderna höll
på två andra runners. **Referensbilder rörs aldrig för hand.**

Nytt sedan dess: `rastreringsAvtryck()` skriver ett textavtryck i manifestet, och vakten säger nu
rakt ut när maskinen ritat annorlunda — i stället för att lämna 95 widgetar att misstänka.

### CI: 70 minuter → ungefär 10

Uppmätt, inte gissat. `test:browser` var **82 %** av jobbet; den visuella vakten som alla trodde var
tyngst var åtta minuter. `test-client` är nu tre parallella jobb, och browsersviten skarvas i fyra
viktade delar. De två tyngsta provfilerna gick från 11 min 44 s till 1 min 6 s — `mat()` anropades
66 gånger för 9 layouter, och tre sömner var 9–64× längre än vad mätningen visade att de behövde.

### Invarianter som inte får brytas

- **Referensbilder skrivs bara av `visuell-referenser.yml`**, aldrig för hand. Full omkörning utan
  filter är botemedlet mot en glidande uppsättning — workflowen är inte trasig.
- **Pixelvaktens tröskel är en avrundning, inte en budget.** 6/255 per kanal kommer ur CI:s
  uppmätta brusgolv. En pixel som skiljer 7 ska fälla provet. Höj den inte.
- **Full verifiering efter en delvis referensskrivning är avsiktlig** — den fångar en nyckel som
  utelämnats ur filtret men påverkats av ändringen.
- **Den visuella vakten skarvas aldrig** över flera runners. Läckagevakten får det, för den frågar
  om en widget syns, inte om den ser likadan ut.
- Ett prov som filtrerar över namn som inte finns är **grönt av tomhet** och vaktar ingenting.

### Nästa steg

1. **Live-verifiering.** `docs/live-verifiering.md` punkt 6 och 8 är obesvarade, och checkpoint 54:s
   tre lagningar plus Top Streaks koreografi har aldrig körts i en riktig sändning.
2. Rastreringsavtryckets känslighet för olika **typsnitt** är oprövad — sandlådan når inte Google
   Fonts. Mutera vikten i ett jobb där typsnittsprovet är grönt.
3. Roadmapens Phase 6 — Top Gifter Widget.

## Checkpoint 54 — Tre fynd ur livetestet, alla i samma familj (2026-09-22)

Kvallens livetest 2026-09-21 gav tre fel, och de visade sig vara tre ansikten pa samma sak:
**widgetar som visar fel eller ingenting nar de saknar historik.** Alla tre ar lagade, var och en med
egna prov och egen mutationskontroll.

### 1. Rakarna nollstalldes av en sidladdning, inte av sandningsstarten

Tva raknare bar "den har sandningen" i klienten och bada lag i vanliga variabler:

| Raknare | Fil | Vad en omladdning gjorde |
|---|---|---|
| `totals` | `live-leaderboard.js` | "Denna stream" tomdes; tillbaka kom bara serverns rullande buffert (max 250 handelser) |
| `records` | `gift-event-images.js` | Hogvattenmarkena gick till 0, sa nasta **enkrona** rakades som nytt rekord och skrev over den gava som ledde |

Regeln stod redan i koden — raknarna nollstalls nar SANDNINGEN borjar om — men den hall bara for
`live:start`, aldrig for laddningen. Bada far nu en ogonblicksbild i **sessionStorage**, nycklad pa
aktivt `sessionId`.

**Lagringsvalet ar hela sakerheten.** `event-dedupe.js` lagger sin grind i samma lagring och darmed
samma livslangd: overlever grinden en omladdning dedupas backfyllnaden bort och raknaren dubbleras
inte; rivs kontexten (OBS forstor kallan vid scenbyte) forsvinner bada. En delad `localStorage` hade
gett ogonblicksbild **plus** oderdupad backfyllnad — alltsa dubbelraknat mitt i en sandning, varre an
buggen som lagades.

### 2. Cykeln visade en tom mall nar den bytte till en metrik utan data

`visaRankingSteg` faller tillbaka pa demorostern nar ett steg saknar data. I editorn ar det ratt. I
overlay nollar `live-zero-state.js` demoraderna direkt, sa framfor publiken stod rubriken
"TOP POINTS" over fem namnlosa rader med "◆ 0", fyra sekunder per varv, hela sandningen.

Steget valjs nu bland de metriker som faktiskt har data, **och bara i overlay** — i editorn maste en
nyss ikryssad cykel ga att se utan att nagon forst ger en gava. Har ingen metrik data star valet
orort; att widgeten da inte ska synas alls ar punkt 3:s regel.

Steget identifieras dessutom av sin **metrik** i stallet for sitt index: listan kan vaxa mitt i en
sandning (forsta gavan lagger till TOP COINS), och med index betydde samma siffra plotsligt en annan
lista, sa koreografin uteblev vid just det bytet.

### 3. Regeln om osynliga tomma widgetar gallde tva av sex

"En tom widget syns inte i sandningen" var byggd for Top Gift och Top Streak, dar tomheten star i
state och `wh()`-haken racker. De fyra ovriga — **Top Like, Top Coins, Top Points och Battle MVP** —
stod kvar som tomma skal hela sandningen.

De far sitt innehall av livedatans riktade DOM-patchar och av `live-zero-state.js` nollning, sa vid
render-tillfallet bar de fortfarande demoraderna: `wh()` kan omojligt veta om de ar tomma. Fragan
stalls darfor till DOM:en, efter att bade renderaren och nollningen kort — en MutationObserver, ingen
timer, eftersom allt som kan andra svaret ar en DOM-mutation och ett intervall dessutom hade hallit
sidan vaken for den visuella riggen.

De sex ar exakt de familjer `live-zero-state.js` nollar i overlay. Ett sanningsprov vaktar antalet,
sa nasta gang listan vaxer pa ena stallet maste den vaxa pa det andra.

### Invarianter som inte far brytas

- Raknarnas ogonblicksbilder ligger i `sessionStorage`, aldrig i `localStorage` (se skalet ovan).
- Cykelfiltret och doljandet av tomma widgetar galler **bara overlay**. Editorn ska alltid visa allt.
- Ingen av de tre vagarna far skriva tillbaka ett varde som redan star dar: en identisk skrivning ar
  anda en DOM-mutation, och den vacker observatoren som kallade hit.

### Nasta steg: gavororelsen — BESLUTET OMFATTAT 2026-09-22

**Vad som ska byggas.** En **koreografi pa Top Gift och Top Streak**: en ny art pa fasmotorns
fabrik (`widget-fas.js`), som koreograferar den flipp `VyraFlip` redan ager. Alltsa rorelse pa
plats, i de widgetar som finns — INTE flygande ikoner eller partiklar over duken.

**Varfor beslutet fattades om.** Den forsta versionen av den har raden sa bara att gavororelsen
var "beslutad och blir billigare an vantat". Sjalva beslutet fattades i en session vars kontext ar
borta, och det stod ingenstans — varken har, i `VYRA_MASTER_ROADMAP.md` (som fortfarande beskriver
faser fran juli) eller nagon annanstans i repot. En anteckning som sager ATT nagot ar beslutat men
inte VAD ar inget beslut; den ar en fralla for nasta person. Darfor togs det om medvetet.

**Skalet, och det ar strukturellt och inte en tolkning av ordval:**

| Familj | Koreografi | Flipp |
|---|---|---|
| Fan Level Up | `fan-fas.js` | — |
| Gifter Level Up | `gifter-fas.js` | — |
| Guardian Emblem | `guardian-emblem-fas.js` | — |
| **Top Gift** | **ingen** | `VyraFlip` |
| **Top Streak** | **ingen** | `VyraFlip` |

Tre familjer har var sin fassekvens. De tva gavofamiljerna har ingen — bara vandningen mellan
gavobild och profilbild. Uppmatt 2026-09-22: `vyra-topgift` och `vyra-streak` forekommer inte pa ett
enda stalle i nagon `*fas*.js`. Halet ar exakt, och "gavororelsen" namnger det.

`widget-fas.js` ar dessutom uttryckligen en FABRIK. Dess egen huvudkommentar motiverar varfor den
finns: nar Gifter Level Up skulle fa samma motorform vore en kopierad fil "tva motorer som glider
isar". Att lagga till en fjarde art ar precis det den ar byggd for.

**Och det ar det enda som gor pastaendet sant.** "Billigare an vantat, eftersom bade fasmotorn och
flippen finns redan" haller bara om arbetet ar en ny art pa fabriken runt en flipp som redan
fungerar. Alternativet — gavor som flyger over duken — kraver en ny renderare, en budget for
samtidiga element, kohantering vid gavostormar och en bana som inte konkurrerar med
`vfx-engine.js` egna kvalitetsnivaer och FPS-tak. Ingenting av det blir billigare av fasmotorn.

**Specifikationen ar skriven: `docs/gavororelsen.md` (2026-09-22).** Faser, tider, trigger och
vad som hander nar en ny gava landar mitt i en pagaende sekvens star dar. Tva fynd ur den andrar
formen pa arbetet:

- **Fabriken kan inte koppla sig sjalv har.** `koppla()` lindar sig runt en global triggerfunktion
  och laser ett timerspar per tand lada. Top Gift och Top Streak ar permanenta widgetar utan bade
  trigger och spar. Koreografin anropas i stallet explicit fran `live-leaderboard.js:armFlip()` och
  `gift-event-images.js:arma()` — alltsa exakt dar `mark()` redan anropas, efter patchen och efter
  rekordgrinden.
- **`VyraFlip`:s regel haller, och den kostar ingenting.** En flipp ager sin widget tills den spelat
  klart, och en ombyggd nod tar upp animationen vid samma offset. Koreografin rar darfor ALDRIG
  nagon av flippens sex noder (`VyraFlip.PARTS`); den animerar ramen, platen, namnet och talet. En
  omstartad koreografi spolar alltsa inte tillbaka nagon rotation.

**Kvar att besluta innan kod:** avbryter en ny gava en pagaende koreografi (A) eller spelar den
klart (B)? Rekommendationen i specen ar B, med skalet att A:s fellage i en gavostorm ar exakt det
`VyraFlip` byggdes for att forhindra, en vaning upp.

## Checkpoint 53 — Reservbilderna ligger inte framme (2026-09-10)

David, om Profilbild och Gåvobild i INNEHÅLL: *"måste de vara synliga?"*

Nej, och mätningen säger varför:

| | |
|---|---|
| Vid första gåvan | TikTok skriver över båda — `person.profileImage \|\| w.profileImage` |
| Med tomma fält | Widgeten renderar **exakt samma bilder**: `safeImg(w.profileImage, fallbackProfile)` |
| I studion | Bilderna visas ändå, utan att fälten är ifyllda |

Kvar finns ett enda syfte: att välja en EGEN reservbild som visas innan första gåvan. Sällsynt, men
inte värdelöst — därför göms fälten i en hopfälld **BILDER**-grupp i stället för att tas bort. Samma
val som "Töm widget" fick i checkpoint 52.

### Regeln är snävare än den först såg ut

Första utkastet läste "bild" eller "url" i etiketten och fångade tre fält som måste stanna:

- **Egen bild-widgetens "Bild"** — widgetens *hela innehåll*, inte en reserv
- **"Video-URL"** under VIDEO PER NIVÅ — en egen funktion i en egen grupp
- **kryssrutan "Profil"** och **reglaget "Profil/gåva"** — de visar och skalar, de pekar inte ut
  någon sökväg alls

Regeln kräver därför att etiketten **börjar med** "Profilbild" eller "Gåvobild", och att fältet är en
textinmatning. Tre av provets nio fall mäter just att de skyddade fälten INTE flyttas.

Ett fjärde prov mäter grunden för hela beslutet: att en tom profilbild ger samma renderade bilder som
en ifylld. Skulle renderarens fallback försvinna vore det rätt att visa fälten igen, och då faller
det provet.

### Minnesbristen är tillbaka

Tre browserprovfiler i samma körning gav `FATAL ERROR: Zone Allocation failed - process out of
memory` efter 25 minuter. Var för sig tar de under en minut och är gröna. Datorn har 2,3 GB ledigt
RAM av 7,9. **En provfil i taget** gäller fortfarande, och CI är den som dömer hela sviten.

## Checkpoint 52 — Två saker David sa nej till (2026-09-10)

Panelen såg annorlunda ut i verkligheten än i mätningarna, och David tittade på den: *"detta gillade
inte jag när jag sa att widget startar som töm det behövs inte synas samt de andra tiktory de har
inte de i inställningar som syns"*.

### "Töm widget" hamnade överst i panelen

Knappen skulle ligga bredvid "Återställ widget" i PRESET-gruppen. Den föll tillbaka på
`panel.append()` när grannen ännu inte fanns — runtime-controls.js bygger sin grupp i en **senare**
bindare, och laddordningen varierar. Ett löst element räknas av vyra-panelordning.js som "huvud" och
hamnade därför högst upp, bredvid rubriken och märket.

Rättat: knappen läggs aldrig löst. Två försök, ett direkt och ett i en mikrotask efter att alla
bindare kört — samma mönster som panelordningen använder, och av exakt samma skäl. Utan det andra
försöket försvann knappen helt de gånger grannen kom sent.

**Widgeten töms automatiskt vid varje sändningsstart**, så knappen är en nödutgång man sällan
behöver. Den bor nu inne i den hopfällda gruppen: den finns, men ligger inte framme.

### Prestandavalet är borttaget

Det låg först i varje widgets panel, flyttade till Inställningar i checkpoint 49, och togs nu bort
helt. Davids skäl: konkurrenten har inget sådant val. Tre lägen som ingen ställer in är tre lägen som
bara kan bli fel.

**Läget låses till standard och den sparade nyckeln rensas.** Utan den raden hade den som en gång
valde "Låg" suttit fast i ett läge som släcker skuggor och partiklar, utan något sätt att ta sig ur
det. `runtime-controls.css` behåller sina `[data-performance]`-regler — de är ofarliga när inget
matchar, och sparar arbetet om läget någon gång behövs igen.

Provet `prestanda-ur-panelen` vaktar nu frånvaron i **båda** vyerna, plus att ett gammalt lågläge
inte låser in någon. Hälften av proven mäter fortfarande att preset och Återställ widget står kvar —
en bortstädning som tar med sig fel saker är lika mycket ett fel som ingen bortstädning alls.

### Lärdomen

Två av nio steg såg rätt ut i mätningarna och fel på skärmen. Panelhöjd och gruppordning fångar inte
allt: **en knapp kan ligga på rätt plats i DOM-trädet och ändå se malplacerad ut**, och en funktion
kan fungera perfekt och ändå vara en funktion ingen vill ha. Det är därför David tittar på resultatet
innan något räknas som klart.

## Checkpoint 51 — Emoji i textfälten, och panelplanen är slut (2026-09-09)

David: *"lägga till emoji som man skriver på sms"*. Windows-tangenten och punkt öppnar redan
systemets emoji-väljare i vilket textfält som helst — men det vet nästan ingen, och en funktion som
kräver ett okänt kortkommando finns i praktiken inte.

### Vilka fält, och varför inte alla

Uppmätt över fem widgets bär panelerna tre sorters textfält:

| | Exempel | Knapp? |
|---|---|---|
| text tittarna ser | `ctwText`, `heartTitle`, `followLabel`, `followName`, `followMessage` | ja |
| sökvägar till bilder | `pfTopGiftProfile`, `pfTopGiftGift`, `followProfile` | nej — en emoji ger en trasig bild |
| interna namn | `runtimePresetName`, de dolda `pt`/`pv` | nej — ett filnamn ingen kan söka på |

Regeln läser **etiketten**, inte fält-id. En vitlista över id hade blivit fel så fort någon lägger
till ett fält, och den nya widgeten är just den som skulle sakna knappen utan att någon märker det.
Etiketten säger vad fältet *är*, och den skriver panelbyggaren ändå.

Tre av de tio proven mäter frånvaron — att sökvägar och interna namn INTE får knappen.

### Markören, igen

Emojin infogas vid markören, inte sist; att alltid lägga sist hade gjort knappen oanvändbar mitt i
en mening, vilket är precis där man vill ha en emoji. Uppmätt: markören hamnade ändå på 0, eftersom
`change` får flera panelbyggare att rita om och noden vi just skrev i är utbytt. Fältet slås därför
upp på nytt via sitt id, och en gång till i en mikrotask.

Samma familj av fel som checkpoint 46–47: **efter en händelse som ritar om panelen är referensen du
höll i inte längre den nod som visas.**

### Panelplanen, nio steg

Ordning och hopfällning · töm widget · gemensam textgrupp · gemensam bakgrundsgrupp · dra texter ·
enhetliga namn · prestanda ur panelen · ramväljarens rubrik · emoji. Top Gift gick från **3,6
skärmar till 2,8**, med 41 kontroller mot 31 — tio fler funktioner på mindre plats.

## Checkpoint 50 — Ramväljaren får en rubrik och en plats (2026-09-09)

Steg 8 hette "avatar-ramen blir en knapp som öppnar väljaren". **Mätningen sa att det inte behövdes.**
Gruppen fälldes redan ihop i checkpoint 44 och är 57 px i panelen; en knapp hade sparat noll. Öppnad
är den 540 px med 30 ramar i rutnät, vilket är rimligt för en väljare man faktiskt tittar i.

Samma mätning pekade i stället ut tre saker som var värda att göra.

### Den dubbla rubriken, från den allra första granskningen

Gruppen bar `<h4>AVATAR-RAM</h4>` och direkt under den `<span>AVATAR-RAMAR · VÄLJ RAM</span>`.
Orsaken var **två monteringsvägar** för samma väljare: `gift-alert-frames.js` bygger en egen grupp
med rubrik, medan `media.js:499` la väljaren i panelens FÖRSTA property-group utan någon. Spannet
fanns för den andra vägens skull.

Att bara ta bort spannet hade lämnat rankingens väljare helt utan rubrik, inne i en grupp om något
annat. Båda vägarna bygger nu en egen AVATAR-RAM-grupp, så rubriken ägs av gruppen.

### Rankingens ramväljare låg fel

Inbakad i första gruppen låg 30 ramar alltid synliga, mitt bland innehållsfälten. Nu är den en egen
grupp på vikt 60 — bland tilläggen, hopfälld som de andra. Top Coins gick från 2344 px till 2272.

### Min egen textgrupp hade blivit panelens största post

TEXT från checkpoint 46 var 586 px, alltså samma sorts svällning som grupperna byggdes för att råda
bot på: Top Gift gick 1980 → 2576 när den tillkom. Skugga och kontur är par av tal som läses
tillsammans och delar nu rad i `.property-grid`, som Tiktory gör med sin "Text Shadow: X, Y, BLUR,
Color". Typsnitt och textstorlek behåller egna rader — de ändras oftast och ett reglage behöver
bredden. **586 px → 404 px**, och panelen 2576 → 2394.

Vakt: `tests/browser/ramvaljarens-rubrik.browser.test.js`, 6 prov över de två monteringsvägarna.

## Checkpoint 49 — Prestandaläget hör till studion, inte till widgeten (2026-09-09)

Steg 7 i Davids plan hette "flytta ut preset och prestanda ur panelen". **Bara hälften av det var
rätt, och den mätning som låg bakom var för grov.**

Mätningen i checkpoint 44 visade att gruppens kontroller inte skrev något till widgeten, och jag drog
slutsatsen att hela gruppen gällde scenen. En närläsning av `runtime-controls.js` visar något annat:

| Kontroll | Vad den gör | Var den hör hemma |
|---|---|---|
| Prestanda | `data-performance` på roten + `vyra-performance-mode` i localStorage | **studion** — ett värde, upprepat i 271 widgetpaneler |
| Spara preset | tar en kopia av widgeten, lagrad under `w.type` | widgeten |
| Ladda senaste | hämtar tillbaka den | widgeten |
| Återställ widget | nollställer skala, opacitet, dolt-läge, lager | widgeten |
| Presetnamn | skriver inte till `w`, men **läses** när presetet sparas | widgeten |

Presetnamnet är förklaringen till varför mätningen blev fel: ett fält som bara läses vid en knapptryck
ser dött ut för ett prov som skriver i det och tittar på `w`. Bara prestandaväljaren flyttade;
gruppen heter numera **PRESET**.

Väljaren bor nu i Inställningar, tillagd med en **DOM-patch** — `settings()` ligger i studio.js, som
är minifierad handkod och aldrig får ändras. `runtime-controls.js` äger både gruppen och
prestandaläget, så patchen ligger i samma fil som allt annat den gör.

**CI fångade en sak lokala prov missade.** Väljaren saknade `flex:1`, som sidans `input` har,
så raden slutade vid x=440 medan dess hårlinje gick till 915 — `layout-integritet` provet
"A9: harlinjen slutar dar formraden slutar" föll på det. Ett prov som fanns hela tiden, i en fil jag
inte körde lokalt. Det är precis vad hela sviten är till för.

Vakt: `tests/browser/prestanda-ur-panelen.browser.test.js`, 7 prov. Tre av dem mäter **motsatsen** —
att preset och Återställ widget står kvar i panelen. En utflyttning som tar med sig fel saker är lika
mycket ett fel som ingen utflyttning alls.

Panelordningens mönster bär både `^PRESET$` och det gamla `PRESET & PRESTANDA`, så en layout som
ännu inte laddats om hamnar rätt.

## Checkpoint 48 — Samma sak heter samma sak i panelen (2026-09-09)

Sista delen av Davids *"vi har mer men ändå ser kaos ut"*: panelens grupper hette olika saker i
olika widgets, så ett block man känner igen bar ett namn man inte kände igen.

| Var | Hette | Heter | Varför |
|---|---|---|---|
| media.js (Gift Jar) | POSITION OCH STORLEK | POSITION & STORLEK | 23 filer mot en; samma fält |
| layout-standalone.js | POSITION + STORLEK, två grupper | POSITION & STORLEK, en | X/Y och bredd/höjd hör ihop överallt annars |
| media.js (Like Fountain) | GENERAL | INNEHÅLL | engelska i ett svenskt gränssnitt |
| gift-fireworks.js | STORLEK | SKALA | gruppen bär ETT reglage för hela widgetens skala — namnet sa fel sak, och filen har redan en riktig POSITION & STORLEK |

Det sista fallet är det intressanta: provet hittade det som en namnavvikelse, men rätt åtgärd var inte
att döpa om det till POSITION & STORLEK utan att ge det ett namn som stämmer. **En namnregel får inte
tvinga fram en lögn.** SKALA lades samtidigt in i panelordningens trappa bredvid positionen, dit den
hör.

Widgetspecifika rubriker rörs inte. "VIDEO PER NIVÅ (1-50)" och "GIFT EDITOR · VISA / TA BORT" säger
något eget om just den widgeten; att tvinga in dem under ett gemensamt ord hade gjort panelen
fattigare, inte tydligare.

Vakt: `tests/panelgruppernas-namn.test.js` — ett **källkodsprov**, inte ett browserprov. En rubrik är
en sträng i en fil, så att starta en webbläsare för att läsa den hade tagit fyrtio minuter och inte
mätt mer. Den engelska listan är dessutom snäv med flit: en allmän ordlista hade fällt "TOP GIFTER",
"LIVE-DATA" och "PRESET", som alla är etablerade i produkten.

`panel-controls.browser.test.js` pekar nu på `vtOutline` i stället för `wsOutlineWidth` — samma fält
`textOutlineWidth`, bara den kontroll som blev kvar efter att dubbletten från checkpoint 47 togs bort.

## Checkpoint 47 — Rubrik, namn och värde dras på duken (2026-09-09)

David om Top Likes sex nummerfält: *"det jag tycker om man göra bättre"*, och efter demon:
*"jag tycker om känslan jag vill den ska funka på top liks och top strake också"*.

Top Like kunde flytta sina tre textdelar, men bara genom att skriva sex tal i en grupp på 285 px
utan att se resultatet förrän efteråt. Top Gift och Top Streak kunde inte flytta något alls.

**Samma fält som nummerrutorna.** Draget skriver till `titleOffsetX/Y`, `nameOffsetX/Y` och
`valueOffsetX/Y` — precis de fält Top Likes panel redan använder. Därför fungerar ångra, därför
visar nummerrutorna rätt värde, och därför behövde ingen renderare skrivas om.

Selektorerna är uppmätta i webbläsaren, en tabell per familj, eftersom markupen skiljer sig helt:

| | rubrik | namn | värde |
|---|---|---|---|
| Top Gift | `.vyra-gift-title` | `.topgift-copy > strong` | `.topgift-copy > em` |
| Top Streak | `.streak-copy > small` | `.streak-copy > strong` | `.streak-score` |
| Top Like | `h3` | `.toplike-row > span` | `.toplike-row > em` |

Top Like är en **lista**: namn och värde matchar fem element, ett per rad, och offseten gäller alla
fem samtidigt — precis vad nummerrutorna gör i dag.

Två saker som draget måste göra rätt: det får **inte** starta förrän widgeten är vald (annars flyttar
man text i en widget man inte tittar på), och det måste stoppa dukens egen dragning med
`stopPropagation` (annars rör sig widgeten och texten samtidigt). Skift stänger av snappen mot
mittlinjen, samma tangent som vid vanligt drag.

### Dubbletten som provet fångade

Den gemensamma TEXT-gruppen från checkpoint 46 och Top Likes egen TEXTEFFEKTER styrde **samma fem
fält** — skugga, skugg-XY, skuggfärg och konturfärg. Alltså exakt det problem grupperna byggdes för
att lösa, återskapat en nivå upp. `panel-inga-dubbletter.browser.test.js` fällde det.

Rättat genom att TEXT-gruppen bytte `textOutline` mot Top Likes `textOutlineWidth` och de fem
dubblerade kontrollerna togs bort ur toplike-studio.js. Kvar där är bara uppladdning av eget
typsnitt, och gruppen heter nu EGET TYPSNITT. Fälten är oförändrade, så sparade layouter ser
likadana ut.

### En tredje inline-ägarfälla

Textskalan nollade elementets `font-size` för att läsa CSS-värdet — och raderade då den inline-
storlek renderarna själva skriver (`.ctw-text` sätter `font-size:${w.textFontSize||32}px`). "Skriv
din text" gick 32 px → 12 av en skala på 1,5, eftersom 8 px lästes som grund. Tredje gången samma
mönster i det här arbetet: **man måste veta vem som äger en inline-stil innan man tar bort den.**

Skillnaden mot den cachning som var fel i checkpoint 46: ett CSS-värde ändras när en stilmall laddas
senare och får aldrig cachas, medan en inline-stil från renderaren är stabil och ska sparas.

Vakt: `dra-textdelar.browser.test.js`, 15 prov över tre familjer. Muterat — utan filen faller alla 15.

## Checkpoint 46 — En textgrupp och en bakgrundsgrupp för alla widgets (2026-09-09)

David, efter att ha jämfört med Tiktory: *"vi har mer men ändå ser kaos ut"*. Konkurrenten har
SAMMA TEXT-grupp i varje widget. VYRA hade en annan i varje — av 21 familjer kunde 8 byta typsnitt,
8 textstorlek, 3 skugga, 2 kontur och 1 regnbåge. Kan man byta typsnitt i Top Like men inte i
Top Gift går systemet inte att lära sig.

### Vad grupperna styr, och vad de medvetet låter bli

Förekomsterna i CSS avgjorde vad som var säkert att göra gemensamt:

| | Regler i CSS | Beslut |
|---|---|---|
| `-webkit-text-stroke` | 8 | kontur — gemensam |
| `font-family` | 21 | typsnitt — gemensamt |
| `text-shadow` | 136 | skugga — gemensam, den är additiv |
| `font-size` | 646 | **multiplikator**, inte absolut tal — de bär varje widgets proportioner |
| `color` | 935 | **lämnad hos familjerna** — guld för värdet, vitt för namnet; en gemensam färg hade suddat ut designen i alla 21 på en gång |

Bakgrundsgruppen fanns redan men kunde bara välja hur SVART plattan skulle vara. Den har nu färg,
hörnradie och innerkant. `bgStrength` betyder fortfarande samma sak och sparade layouter påverkas
inte: utan `bgColor` blir plattan svart precis som förut.

### Fem fällor, alla uppmätta

**props()-kedjan bryts.** Textgruppen låg först sist i props()-strängen och kom aldrig fram i
Top Gift: `premium-final.js` returnerar sin egen HTML för den typen och anropar aldrig kedjan under
sig. Grupperna byggs nu i DOM i bind(), som widget-background.js redan gjorde.

**Grundstorleken låstes för tidigt.** Textskalan cachade elementets storlek — men media.js injicerar
premium-final.css asynkront, så ett namn CSS:en säger 13 px mättes till 20 innan stilmallen kommit
fram. Storleken läses nu om varje gång, med inline-värdet nollat först.

**Främmande inline-stilar nollades.** Bakgrundens första version körde villkorslöst
`removeProperty('padding')` och tog då bort den padding widgetarnas egna renderare sätter. Gåvoramen
tappade sina mått. En markör på elementet säger nu vem som äger värdet.

**Panelen hoppade.** Sorteringen från checkpoint 44 låg i en mikrotask, så panelen ritades utfälld
(3815 px) och krympte efteråt (2576) — webbläsaren klippte scrollen däremellan. Felet fanns redan då
men syntes först när textgruppen la till en grupp som faktiskt flyttades. Sorteringen sker nu
synkront i samma pass som bygget, och `vyra-panelordning.js` laddas sist av de tre.

**Prestanda.** Textgruppen gick igenom varje textelement i varje widget vid varje bind(). Ett
browserprov drog iväg till 432 sekunder. Den har nu en snabb utgång för det normala fallet, där
inget är inställt.

Vakter: `text-grupp.browser.test.js` (35 prov, 7 familjer) och `bakgrundsgrupp.browser.test.js`
(21 prov, 5 familjer).

### Om maskinen, inte om koden

Hela `npm run test:browser` gick inte att lita på lokalt under det här arbetet: 2,2 GB ledigt RAM av
7,9, med 22 Chrome- och 14 node-processer igång. Nio prov föll på 30-sekunders timeout, och en
omkörning fällde *andra* prov i samma filer. Panelens egna 65 prov och hela node-sviten är
deterministiskt gröna; helhetsbedömningen får CI göra på en ren maskin.

## Checkpoint 45 — Töm widget, och en tom widget syns inte i sändningen (2026-09-09)

David: *"vi ska ha töma widget och profilbild och använder namn kommer när första giften kommer."*
På följdfrågan valde han: töm automatiskt när en ny sändning startar, och en tom widget ska vara
**helt osynlig** i OBS.

### Hålet som täpptes

Två skrivare fyller Top Gift och Top Streak med riktiga tittare — `live-leaderboard.js`
(`w.dataName = person.name`) och `gift-event-images.js` (samma för streaken) — och båda kallar
sedan `save()`. Efter en sändning stod alltså en riktig persons namn och avatar kvar i layouten.
Nästa gång studion öppnades stod deras namn i panelen i stället för "@StreamQueen".

Gåvorekordet (`records.giftCoins`, `records.streakCoins`) nollställdes redan vid `live:start`, just
för att en ny sändnings första gåva ska räknas som rekord. **Widgetens data hade ingen sådan
nollställare alls.** `vyra-tom-widget.js` är den saknade halvan av samma regel.

Fälten som töms: `dataName`, `dataValue`, `profileImage`, `giftImage`, `giftName`. Bara för
`templateTopGift` och `templateTopStreak` — en widget vars innehåll streamern själv skrivit
(Egen text, Heart Goal) får aldrig tömmas av en sändningsstart.

`live:start` men aldrig `live:end`, samma regel som gift-event-images.js och goal-client.js redan
följer: ett avslut ska lämna sista resultatet kvar på skärmen.

### Två fällor som mätningen visade

**`view` är "editor" även i overlayen.** Första villkoret var `view === 'overlay'` och slog aldrig
till: den globalen följer studions vy-knappar, inte hur sidan öppnades. `layout-safe.js`
`iOverlayLage()` hade redan löst samma sak genom att läsa URL:en, med motiveringen "det gor
funktionen oberoende av laddningsordningen". Samma väg används nu.

**Inline `display:none` förlorar mot temaklasserna.** Stilen hamnade rätt i style-attributet men
datorn räknade ändå fram `display:flex`, eftersom `.premium-topgift{display:flex!important}` och
`.topgift-cyber{display:grid!important}` deklarerar sin layout med `!important`. Döljningen skriver
därför `display:none!important`.

**Elementet stannar i DOM**, det döljs bara. `live-leaderboard.js` uppdaterar widgeten genom att slå
upp `[data-id]` och returnerar tyst när noden saknas — hade widgeten inte renderats alls skulle
första gåvan skriva till state men aldrig nå skärmen, och widgeten förbli borta hela sändningen.

Vakt: `tests/browser/tom-widget.browser.test.js`, sex prov över två familjer. Det tredje provet
mäter åt båda hållen i samma test — osynlig i overlay, **synlig i editorn**, eftersom en widget man
inte ser inte går att placera.

## Checkpoint 44 — Egenskapspanelen har en ordning (2026-09-09)

David: *"just nu hur jag ser layout EGENSKAPER gör mig förvirrad och vet inte om allt funkar."*

### Först mättes "vet inte om allt funkar"

Varje kontroll i panelen ändrades och widgetens state lästes av, i sex widgets. **187 av 196 skriver
till widgeten.** De nio som inte gör det är avsiktliga: Presetnamn och Prestanda gäller scenen, och
`propHeight` är skrivskyddad för aspect-styrda widgets. Panelen *fungerar* alltså. Förvirringen kom
från något annat.

### Tre inställningar hade två kontroller var

| Fält | Kontroll A | Kontroll B | Följd |
|---|---|---|---|
| `streakSpeed` | "Rörelse" 0,5–2 **gånger** (`#pfStreakSpeed`) | "Animation" 1,5–7 **sekunder** (`#streakSpeed`) | Olika enhet för samma fält. Renderarna räknar också olika: klassisk sätter `--speed:3.8s`, premium `--speed:1` som delare i `calc(1.1s / var(--speed))`. |
| `streakTheme` | "Stil" (`#pfStreakStyle`), 7 premiumdesigner | "Stil" (`#streakTheme`), 14 designer + skrev över accenten | Två menyer med **samma etikett** som drog åt olika håll. |
| `giftSize` | "Profil/gåva" 48–220 / 36–130 | "Giftstorlek" 24–140 | Drog man premiumreglaget till 170 stod det 140 i det andra — det slog i sitt eget tak och visade en siffra som inte var widgetens. |

Rättat så att **premium-panelens kontroll vinner** (den matchar den renderare som faktiskt ritar), och
media.js bygger sin bara när premiums saknas. Stilmenyn slogs ihop: premium-panelens meny *fylls* nu
med alla fjorton designerna i stället för att en andra meny byggs bredvid. Bäraren märks
`data-vyra-stilar`, och `tests/streak-style-menu.test.js` slår upp menyn på den markören.

### Sedan ordningen: ett ställe äger den

`vyra-panelordning.js` (Studio Core) sorterar panelen **efter** att alla elva panelbyggare kört, i en
mikrotask så att den inte beror på laddordning. Trappan: innehåll → widgetens egen grupp → design →
live/test → position → ram → animation → bakgrund → verktyg. En rubrik som inte står i listan får
vikten mellan innehåll och design, så en ny grupp hamnar rätt utan att listan rörs.

Grupper från och med *live/test* och nedåt fälls ihop — **utom grundpositionen**. Strukturen
(`.collapsible` + `.pg-toggle` + `.pg-body`) fanns redan i studio.css och användes av `pgSection()` —
den återanvänds i stället för att en andra sorts hopfällbar grupp uppfinns. Vad användaren öppnat
minns per rubrik, annars hade varje klick i studion fällt ihop det man just öppnade.

**Varför POSITION & STORLEK står öppen.** Första försöket fällde allt från live/test och nedåt. Då
föll nio browserprov i CI: "TOP GIFT · Bredd: fokus stannar på kontrollen", "Egen text · Bredd:
fältet finns och tar emot fokus", "kedjelaset visas for lasbara widgets" och sex till. Alla nio
letade efter breddfältet, som ligger i den gruppen. Proven hade rätt: bredd, höjd och
proportionslåset hör till det man ändrar ofta, och det får inte kräva ett klick först. De sex
offsetfälten under `POSITION · TEXTELEMENT` är däremot finjustering och fälls (vikt 45).

Lärdomen är metodisk, inte teknisk: fyra browserprov kördes lokalt före den första pushen, inte hela
sviten. Hela `npm run test:browser` tar ~45 min lokalt och lika länge i CI, men den är enda sättet
att se en regression i en panel elva filer bygger.

| Widget | Panelhöjd före | Efter |
|---|---|---|
| Top Streak premium | 3620 px (4,2 skärmar) | 2400 px (2,8) |
| Top Like | 3428 px (4,0) | 2643 px (3,1) |
| Fan Level | 3129 px (3,7) | 1877 px (2,2) |
| Top Gift premium | 3041 px (3,6) | 1980 px (2,3) |

"POSITION & STORLEK" låg förut på plats 3, 4 eller 8 beroende på widget. Nu står den på samma plats
i alla.

### Fällan som muteringen hittade

Första sorteringen flyttade bara grupperna, med `append()`. Då hamnade de sist av panelens alla barn
och den **röda Ta bort-knappen sköts upp till toppen** — precis där handen är på väg när man byter
inställning. Hela barnlistan byggs nu om: rubrik/märke/flikrad överst, grupper i mitten, radera och
åtgärdsrad sist. Provet vaktar det.

Vakter: `tests/browser/panel-inga-dubbletter.browser.test.js` (10 widgets, en dubblett är två
kontroller med identisk fältmängd, eller delmängd av samma sort — kryssrutor undantagna eftersom
Last-X flerval är rätt mönster) och `tests/browser/panel-ordning.browser.test.js` (9 widgets).
Ordningsprovet muterades: med sorteringen avstängd faller det på exakt den röran som mättes upp.

## Checkpoint 43 — Profilramen rör inte bildens mått (2026-09-08)

Kravet från David, ordagrant: "jag vill inte bildstorlek och gift storlek ska ändras när man lägger
ramen runtom" — och det gäller Top Gift, Top Streak och Top Like-listan.

### Vad som var fel, uppmätt i riktig webbläsare

| Widget | Utan ram | Med ram (Ocean Oracle, fit 0,47) | Orsak |
|---|---|---|---|
| Top Gift (tema) profil | 106 px | 50 px | `profile-frames-premium.css` skalade fotot med `scale(fit)` — regeln var skriven för Top Likes rader men saknade prefix |
| Top Gift gåva | 110 px | 110 px | rördes inte → profil och gåva olika stora, hoppade vid varje flip |
| Top Like (clean) foto | 58 px | 25 px | samma regel, plus ett fyrtiotal `:has(>.pro-avatar-frame)`-regler som byggde om raden (68→54 px) |
| Top Gift, ramens plats | — | inuti profilsidan | sidan har `backface-visibility:hidden`, ramen flippade bort när gåvan visades |

### Kontraktet nu

Fotot ligger kvar på 100 % av sin ruta med och utan ram. Ramkonsten skalas i stället **utåt** med
`1/fit` (kvadratisk, styrd av bredden) och flyttas `−dx/−dy` så att öppningen hamnar exakt runt fotot.

| Del | Hur |
|---|---|
| Top Gift / Top Streak | `gift-alert-frames.js` lägger ramen runt **hela flippen**: ett omslag med flippens klass + inline-stil tar flippens plats i alla teman, flippen fyller omslaget med `inset:0`, konsten ligger sist och står stilla medan profil/gåva byter plats. |
| Top Like | `media.js` renderar konsten som **syskon** till fotot (`img.tl-frame-art`) så raden matchar exakt samma regler som utan ram. Läget mäts efter render (`vyraPlaceraTopLikeRamar`, MutationObserver + ResizeObserver) och sätts i procent av raden. Raden får **marginaler** så att ramen ryms i dess marginalbox; ramar som ändå kolliderar (like-center: plats 1 ligger diagonalt över 2 och 3, i samma grid-spår med `align-items:end`) knuffar nästa rad nedåt sedan den tidigare radens höjd frysts och fästs i spårets start. Rangbricka, namn och värde lyfts över konsten. Fotot står stilla i sin rad. |
| Fasta fotorutor (Follower, Fan Level, Gifter Level) | samma formel i `gift-alert-frames.css`; fotot är 100 %, oskalat. Omslaget ligger **i flödet**, inte absolut: rutorna har 3–4 px padding och ett `inset:0`-omslag la sig över paddingen så fotot växte (137→145, 46→52 px). Uppmätt och rättat i uppföljningen samma dag. Last-X har ingen profilram alls — de fyra gamla typerna i `ANCHORS` (templateLastGifter m.fl.) är ersatta av `templateLastX`, som inte ingår i ramfamiljen. |
| Gåvoramsvarianterna (`topgift:frame:*`, `topstreak:frame:*`) | får **ingen** profilram: gåvoramens konst ligger på z 3 ovanpå flippen (z 2), så en profilram hamnade bakom den och syntes aldrig. Pickern visas inte där. |
| Medaljringar (autoMedal) | oförändrade — den gamla scale-regeln gäller nu bara dem. |

Vakt: `tests/browser/ram-ror-inte-bildmatt.browser.test.js` mäter sjutton katalogfall (fem Top Gift,
tre Top Streak, fyra Top Like-layouter, Top Like med `widgetScale` 1,5, Follower, Fan Level, två
Gifter Level-layouter) med de två ramarna i ändarna
av öppningsspannet: bildens bredd, höjd och läge oförändrade inom 0,5 px, konsten = ruta/fit,
öppningen på bildens mitt, ingen förfader klipper konsten, ramen utanför profilsidan, ramen i radens
marginalbox, inga två ramar i varandra, och bilden tillbaka exakt när ramen tas bort. Animationer
stängs av i provsidan — premium-streaken flippar oavbrutet och en bredd mätt mitt i en `rotateY` är
godtycklig.

### Två latenta fel i gåvoramsvarianterna, rättade på köpet (studio.css)

Båda från 578e85b (2026-08-02), trasiga från dag ett och osynliga eftersom det första dolde det andra:

- `.topgift-framed .vyra-flip{width:auto!important;height:auto!important}` slog ut flippens
  inline-procent från `media.js:121` → flippen 0×0, varken profil eller gåva syntes. `width/height`
  borttagna ur regeln.
- `.vyra-gift-face>img{width:var(--gift-size)!important}` utan `--gift-size` (gåvoramarna sätter ingen)
  blir `width:auto` → gåvobilden i naturlig storlek, 195 px i ett 100 px-fönster. Gåvoramarnas egna
  64 %/70 %-regler har fått `!important` så de vinner.
- Namnplattan (`.tgf-plate`, 94–131 px bred) hade namn och värde på en rad med `gap:8px`; namnet
  avkortades till "@…". Nu två rader, och namnet skalas efter plattans bredd och namnets längd
  (`min(dataSize, max(8px, 150/len cqw))`, plattan är `container-type:inline-size`). Värdet får mörk
  färg på de ljusa plattorna (`tf-dark-name`: angel-heart, rose-garden) — accentrosa på rosa syntes inte.

**Visuella referenser:** gåvoramarnas referensbilder togs på det trasiga läget (0×0-flip, naturlig
gåvobild). De regenereras av workflowen "Visuella referenser" (push med `[referenser]` till
`visuell-referenser/**`, eller Run workflow), aldrig lokalt — se `.github/workflows/visuell-referenser.yml`.

## Checkpoint 42 — Betalningen bytte till PayPal Subscriptions (2026-09-07)

Beslut: PayPal ersätter Stripe. Skälet är ägarformen, inte tekniken: PayPal öppnar företagskonto för en
enskild näringsidkare utan organisationsnummer, med billing@vyralive.app som handlaradress, och kunderna
kan betala med PayPal-saldo. Stripe-kedjan **fungerade** (två riktiga betalningar, se docs/lansering.md);
bytet är ett val.

### Vad som är gjort utanför repot

- PayPal-företagskonto (enskild firma, offentligt namn VYRA). Produkt `vyra-premium`.
- Två aktiva planer: `P-7UY349153P1818424NKPKG2A` (0 USD i 3 dagar, sedan 15 USD/månad) och
  `P-1N359441EG117004VNKPKILY` (15 USD/månad utan provperiod).
- Live-webhook `7VL31387MH8558935` → `https://vyralive.app/api/billing/webhook`, elva händelser.
- Client-ID i Default App (publikt). Hemligheten sätts av David på Railway-tjänsten Api.

### Vad som är ändrat i repot

| Del | Ändring |
|---|---|
| `server/billing.js` | Omskriven mot PayPals REST-API utan SDK. Samma fem endpoints och samma svarsform utåt. "Säg upp" = suspend hos PayPal + `cancel_at_period_end`; "Ångra" = activate. `entitlement()` synkar en `pending`-rad mot PayPal (återkomst före webhook) och stänger en uppsagd rad när perioden passerat. |
| `server/index.js` | Webhook-rutten skickar hela `req.headers` i stället för ett Stripe-huvud. Enda ändringen. |
| `server/schema.sql` | `subscriptions.provider` ('stripe' | 'paypal'), `billing_customers.stripe_customer_id` får vara NULL. Kolumnnamnen `stripe_*` behålls som arv och bär PayPals id:n — ett namnbyte hade dragit in tre andra domäner. |
| `server/production-config.js` | `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV` (live/sandbox bundet till APP_ENV, nekat åt båda håll), `PAYPAL_WEBHOOK_ID`, `PAYPAL_PLAN_MONTHLY`, `PAYPAL_PLAN_MONTHLY_TRIAL` (måste vara två olika). STRIPE_* borta. |
| Prov | `server/test/billing.test.js`, `prenumerationsfalt.test.js`, `production-config.test.js` omskrivna; `webhookHeaders()` och `localStatus()` är rena funktioner och provas utan nätverk. 397 gröna i server/, 1648 i roten. |
| Text | terms.html, privacy.html, .env-exempel, docker-compose, docs, release-gate: Stripe → PayPal. |

### Vad som INTE finns, med flit

- Inget `trial_ending`-mejl: PayPal har ingen händelse för "provperioden slutar snart". Nedräkningen i
  Studion (`vyra-trial-onboarding.js`) bär den varningen.
- Ingen kundportal: PayPal saknar handlarhostad portal. "Fakturor & betalmetod" länkar till kundens
  egen autopay-sida hos PayPal.

### Före deploy — i ordning

1. Railway Api: sätt de sex PAYPAL_*-variablerna. Starten faller annars på production-config.
2. Avsluta den Stripe-prenumeration som finns på Davids workspace `8826f6d1` i Stripes panel och kompa
   om raden (`scripts/certifieringskonto.js`). Annars fortsätter Stripe dra medan webhooken nekas.
3. Kör migreringen (`npm run migrate` mot produktion) — den är idempotent.
4. Gör om gate 1 i docs/lansering.md för PayPal: nytt konto, 15 USD, samma fem kontroller.
5. Ta bort STRIPE_*-variablerna först när PayPal-köpet är avläst i produktion.

## Checkpoint 41 — Visuell regressionsvakt: 167 nycklar fotograferade pixel för pixel (2026-08-19)

Checkpoint 40 skrev ut den största kvarvarande luckan i klartext: **"målas" är inte "är korrekt"**.
Overlay-revisionen bevisade att varje widget renderas, har yta och ärvd opacitet över noll — men en
avklippt kant, två rader text ovanpå varandra eller en etikett som spiller ut ur sin platta passerar
den utan ett ljud. Den här checkpointen stänger den luckan för 167 av 181 katalognycklar.

### Vad vakten gör

`tests/visual/visuell-regression.browser.test.js` bygger varje katalognyckel i riktigt overlay-läge,
väcker den om den är en alert, ställer den still, fotograferar den med transparent bakgrund och
jämför **pixel för pixel** mot en incheckad referens. **Ingen procenttolerans.**

Nolltoleransen är mätt, inte vald av principskäl: samma widget fotograferad två gånger i samma
session gav 0 olika pixlar av 224 000, och 0 igen efter en helt ny webbläsarstart. Determinismen
finns — en tolerans hade bara dolt exakt de förskjutningar vakten är till för att hitta.

Priset är att bilderna bara gäller på **samma Chromium-build**. Referenserna bär därför ett manifest
med binärens versionssträng, och vakten vägrar jämföra någon annanstans i stället för att skylla
167 fel på widgetarna. CI installerar den build `package-lock.json` pinnar.

### Att ställa en widget still var hela arbetet

Fyra fel i mätriggen hittades och rättades, vart och ett med en mätning:

| Fel | Hur det såg ut | Vad det var |
|---|---|---|
| Mätt före första bildrutan | 2 av 100 foton gav 221×221 och opacitet 0, olika nyckel varje gång | en CSS-animation skapas i bildrutans *update animations*-steg — dessförinnan är `getAnimations()` tom och basstilen gäller |
| Fryst utifrån en klassdriven koreografi | Guardian Emblem: 0 % målat vid alla nio tidpunkter, 66–82 % levande | JS-klockan byter fasklasser; att spola animationerna till en annan tidpunkt ger en omöjlig kombination |
| Pseudoelementen missades | 6 nycklar rörde sig efter frysningen; diffen var ett 302×6 px band | `getAnimations()` tar inte med `::before`/`::after` — bara `{subtree: true}` gör det |
| Kön svalde andra triggern | widgeten blev 0×0 vid ombyggnad | `clear()` tömmer de väntande men nollställer inte `busy` — riggen väntar nu ut `spelar` innan den triggar |

Rad 1 och 3 är skrivna som §12 och §13 i `docs/tech-debt.md`, eftersom de gäller **alla**
browserprov och inte bara den här vakten.

En femte misstänkt — JS-drivna räknare och progressmätare — byggdes bort och **togs sedan bort
igen**: ett maskineri som lindade `setTimeout`/`setInterval`/`requestAnimationFrame` och släckte
widgetens egna timrar. Mätt med och utan efter att pseudoelementen kommit med i frysningen: 27
fotograferingar av 27 lyckades i båda fallen. Det löste alltså ingenting, och det rev kön som
bieffekt. Kod som inte kan visa vad den räddar ska inte ligga kvar.

### Vad som är uppmätt

| | Antal | |
|---|---|---|
| Katalognycklar totalt | 181 | |
| Fotograferade och jämförda | **166** | 0 trasiga, 0 tomma i den sista körningen |
| Undantagna med utskrivet skäl | 15 | se tabellen nedan |

| Undantag | Nycklar | Uppmätt skäl |
|---|---|---|
| `catalog:custom:image` / `:video` | 2 | tomma behållare som väntar på användarens egen fil (0,4 % / 0,2 % målat) |
| `catalog:giftfireworks:` | 3 | partiklar på en Pixi-duk med egen ticker; duken är tom vid varje fast tidpunkt |
| `catalog:glovesnipe:` | 8 | effekten är **H.264-video**, och provets Chromium saknar kodeken |
| `catalog:likefountain` | 1 | ständig rörelse: 22 olika bildrutor på 12 s, ingen kom igen |
| `catalog:giftjar:heart` | 1 | orsak **inte fastställd** — se nedan |

### Den enda posten utan fastställd orsak

`catalog:giftjar:heart` är undantagen med ett skäl som ärligt talat inte är ett skäl utan en
mätning: nyckeln växlar **på CI** mellan exakt två renderingar som skiljer 115 av 87000 pixlar,
alltid inom exakt samma 232×34 px vid (13,254), alltid med största kanalskillnad 18 av 255 — samma
siffror i fyra körningar. **Lokalt är den helt stabil:** tio ombyggnader gav en enda bild, två
skilda webbläsarsessioner gav 0 av 87000, och hundra sekunders väntan ändrade ingenting. De övriga
sex Gift Jar-varianterna reproducerar.

Bandet ligger vid burkens fyllnadsnivå. En hypotes är att nivån speglar hopsamlat gåvotillstånd från
de alerts som triggats tidigare i körningen, och därmed beror på ordningen — men det är en
**hypotes, inte en mätning**, och den står som en sådan i `UTAN_REFERENS`. Nyckeln är undantagen
tills någon visat vad som faktiskt skiljer. Fyra CI-cykler lades på den innan den lades åt sidan.

Guardian Emblem hörde först hit men gör det inte längre: familjen fotograferas nu genom sin **egen
utbytbara klocka** (`REGI` i `tests/helpers/katalognycklar.js`), som stoppar klockan, ställer lådan
i fasen `hyllning` och fryser animationerna 900 ms in i just den fasen. 20 fotograferingar av 20
lyckades, 72–81 % målat.

### Ett fynd som ingen vakt kan stänga

Glove Snipes åtta varianter går **inte** att verifiera automatiskt alls. Effekten är en H.264-MP4,
och playwright-core:s Chromium svarar tomt på `canPlayType('video/mp4; codecs="avc1.42E01E")` och
faller med `DEMUXER_ERROR_NO_SUPPORTED_STREAMS`. I vanlig Chrome och i OBS finns kodeken — så
mätningen säger ingenting om huruvida de spelar där. Det är nu **punkt 7 i
`docs/live-verifiering.md`**, att läsa av i OBS före sändning.

### Invarianter som inte får brytas

- **Referenserna görs bara på den pinnade Chromium-binären**, alltså i CI
  (`.github/workflows/visuell-referenser.yml`). En bild tagen på en annan build är obrukbar.
- **En referens uppdateras aldrig utan motivering.** `VYRA_VISUELL_MOTIV` är obligatorisk och
  skrivs till `historik.md`. Utan det kravet blir den snabbaste vägen till grönt att skriva om
  bilden — och då har vi bytt ett larm mot en tystnad.
- **En bild som målar under 3 % skrivs aldrig som referens.** En tom referens matchar allt.
- **Varje undantag ska bära en mätning**, inte ett "gick inte". Listan har ett tak i provet.
- **Provet ligger i `tests/visual/`, inte i `tests/browser/`**, så `npm run test:browser` inte kör
  det på runnerns Google Chrome. `tests/browser-rigg.test.js` vaktar båda katalogerna.

### Baslinjen ligger — och vad den kostade

**166 referensbilder, 12 MB, tagna på `Google Chrome for Testing 151.0.7922.34` (chromium-1234)**,
den build `package-lock.json` pinnar. De genererades av
`.github/workflows/visuell-referenser.yml`, som är det **enda** stället de kan göras: binären finns
inte på en godtycklig utvecklarmaskin, och en bild tagen någon annanstans är obrukbar.

Vägen dit tog sex CI-cykler, och **varje cykel hittade ett verkligt fel** — ingen var en omkörning:

| Cykel | Vad som föll ut |
|---|---|
| 1 | uppdateringsskriptet satte exitkod 1 för de undantagna nycklarna → jobbet dog efter att ha gjort hela arbetet, bilderna committades aldrig |
| 2 | `playwright install --with-deps` hängde 33 min utan ett ord i loggen |
| 3 | uppdelat steg + tak gav hängningen ett namn: apt hämtade 21 MB typsnitt på 9 min från en trög spegel |
| 4 | en referens reproducerade inte — 1 px kolumn, kanalskillnad 1 → tröskeln 1/255 infördes med egen kontroll |
| 5 | typsnitt som inte hunnit laddas gav en textrad två utseenden → `document.fonts.ready` |
| 6 | `catalog:giftjar:heart` växlar mellan två renderingar på CI, stabil lokalt → undantagen, orsak ofastställd |

Två strukturella lärdomar sitter kvar i koden:

- **Uppdateringsskriptet skriver bara referenser det bevisat kan ta om.** Tre sessioner: den första är
  uppvärmning och röstar inte, referensen tas ur den andra och måste reproduceras av den tredje. En
  referens är per definition en bild som går att ta om; att skriva den efter ett enda foto är att
  anta det.
- **Siffrorna reser i loggen, inte bara i bilden.** Felmeddelandet bär avgränsning och största
  kanalskillnad, och diffbilderna laddas upp som artefakt. Diffkatalogen försvinner med löparen, så
  i CI — det enda stället vakten normalt faller — pekade meddelandet annars på en fil ingen kunde
  öppna.

### ÖPPET: brusgolvet på CI är inte 1/255 utan uppemot 6

Första körningen av vakten mot de incheckade referenserna (CI-körning 692, commit `45070c5`) föll på
**tre** nycklar — alla mikroskopiska:

| Nyckel | Pixlar | Område | Största kanalskillnad |
|---|---|---|---|
| `catalog:lastx:badge` | 1 av 196500 | 1×1 px vid (241,359) | 2 av 255 |
| `catalog:lastx:stack` | 6 av 212925 | 203×246 px vid (142,75) | 6 av 255 |
| `catalog:topstreak:frame:crystal-spire` | 1 av 114600 | 1×1 px vid (197,232) | 5 av 255 |

Läs det rätt: referensjobbet krävde att session 2 och 3 var **exakt** identiska, och det var de för
alla 166. Men en **fjärde** session — vakten i ett annat jobb, på en annan löpare — skiljer sig på
enstaka pixlar. Tröskeln 1/255 kalibrerades på en enda observation (hårstrecket i `rose-heart`), och
den siffran var för snäv.

**Beslutet är inte tekniskt utan ägarens:** höj `KANALTROSKEL` i `tests/helpers/visuell.js` till 6,
med kontrollprovet uppdaterat så att det fäller vid 7, och skriv ner mätningen ovan som skälet.
Alternativet — att undanta tre nycklar till — är sämre: hålen växer och orsaken är densamma.

Tröskeln är fortfarande ingen procenttolerans. Den säger att färger inom 6/255 är samma färg, inte
att en andel av bilden får skilja sig. En flyttad kant eller överlappande text ändrar kanaler med
tiotal eller hundratal.


### Nästa steg

1. **Mutationsprov fas 3.** Ändra en CSS-regel (t.ex. `.topgift-sakura` ramfärg i `studio.css`),
   pusha, och verifiera att **exakt** de nycklar som använder regeln faller — med diffbild och
   siffror — och att de övriga förblir gröna. Återställ sedan.
2. **Mutationsprov fas 4.** Mutera `JAMFOR` åt båda hållen: alltid "olika" ska fälla alla 166
   (bevisar att varje nyckel verkligen jämförs), alltid "identisk" ska släppa igenom en verklig
   CSS-ändring (bevisar att det är jämförelsen som fångar den).
3. **Ta PR #235 ur utkastläge** när båda mutationerna är gjorda.

Båda mutationerna måste köras **i CI** — referenserna gäller bara där. Räkna ~20 min per varv.

---

## Checkpoint 40 — Hela katalogen mätt i overlay, och vakten som håller den där (2026-08-19)

Frågan som startade det: *"kan vi säkert säga att allt funkar i overlay?"* Svaret var **nej**, och
det gick inte att svara på utan att mäta — allt som testats på emblemet dittills kördes på
`studio.html?open=layout`, alltså **editorn**.

**Vad som redan fanns, korrekt räknat:** tio provfiler öppnar `?overlay=1`, tre av dem i
browserlanen (`scenbakgrund`, `widget-rotation`, `thumb-leak`). De provar var sin avgränsade sak.
`widget-frameless-output.test.js` provar frameless-utgången för **en** typ, `templateTopGift`.
Luckan var alltså inte att overlay-läget var oprovat, utan att **ingen vakt svepte hela katalogen,
och ingen provade att en alert tänds och slocknar.**

### Vad som mättes

**181 katalognycklar**, var och en skapad och renderad i riktigt overlay-läge:

| Utfall | Före lagningen | Efter |
|---|---|---|
| Synliga i vila (mål, listor, leaderboards) | 133 | **129** |
| Triggas, spelar koreografin och slocknar | 48 | **52** |
| Renderingsfel · trasiga bilder · kast | 0 · 0 · 0 | **0 · 0 · 0** |

De fyra som flyttade är Guardian Emblems praktsteg — se buggen nedan. **Före-kolumnen är inte
historia utan bevis:** revisionen räknade emblemet bland de 133 friska, och det är exakt så felet
kunde passera.

Overlay-läget självt kontrollmättes först: `html.overlay-output`, `body` helt genomskinlig, inget
studio-chrome synligt, widget-wrappern utan kant, bakgrund eller skugga.

### Buggen som revisionen missade och vakten hittade

**Guardian Emblem syntes redan i vila i overlay** och hade legat **kvar permanent på skärmen** i
stället för att dyka upp när en Guardian anländer. Widgeten gjorde motsatsen till vad den är till
för.

Vad som är **mätt**: alla 52 alert-nycklar är släckta i vila och tänds av sin trigger — inklusive
Battle MVP, Last-X, Follower Alert, Gifter Level Up och Fan Level Up, var och en verifierad i
webbläsaren. Vad som **inte** är kartlagt: hur var och en döljer sig. Fan Level Up bär `opacity:0`
i en vanlig regel och emblemet gör det nu också, men de övriga familjernas mekanism är inte
undersökt — beteendet är mätt, inte tekniken bakom.

Revisionen såg det inte, eftersom den frågade *"syns widgeten i overlay?"* — och **det är fel fråga
för en alert**. Rätt fråga är *"är den släckt i vila **och** tänds den av sin trigger?"*. Vakten
ställer båda, och föll på emblemet första gången den kördes.

Lagningen är scopad till overlay: Fan Level Up döljer sig i båda lägena och syns bara när den är
vald, så i editorn ser man ingenting förrän man klickar. Här gäller regeln bara i sändningen, så
layoutläget behåller sin förhandsvisning. Inget `!important` — två klasser slår en på specificitet.

### Tre falska larm, alla mina egna

Värt att skriva ut, eftersom alla tre först såg ut som repo-buggar:

1. **Nyckeluttrycket klippte vid versaler.** `catalog:glovesnipe:koiPearl` blev `koi` och
   rapporterades som en katalognyckel fabriken inte kunde bygga.
2. **`triggerLastXAlert(typeKey, event)` anropades med ett objekt** där en typnyckel skulle stå, så
   filtret matchade ingen widget — och fem friska Last-X-varianter rapporterades som *"tänds
   aldrig"*.
3. **CI föll på `steg-2.png`** medan filen bevisligen var hel. Vakten pollade `img.complete` med
   åtta sekunders tak och **svalde timeouten**; på en lastad löpare hann 1,2 MB inte fram och provet
   drog slutsatsen "trasig" av sin egen otålighet. Bytt mot `img.decode()`, som löser när bilden är
   avkodad och **avvisar** vid riktigt fel — skillnaden mellan långsam och trasig blir ett svar från
   webbläsaren i stället för en gissning från en klocka.

**Tre av fyra "fel" i en handmätning var mätfel.** Det är hela argumentet för att en mätning ska
bli ett prov: provet körs om, granskas och muteras — en handmätning gör ingetdera.

### Vakten

`tests/browser/overlay-alla-widgets.browser.test.js`:

- overlay-läget är verkligen påslaget — kontrollmätning för hela filen
- varje katalognyckel renderas utan kast och utan bild som inte går att avkoda
- en representant per alert-familj tänds av sin trigger och slocknar igen

Nycklarna läses ur den **genererade** katalogkartan, inte ur en handskriven lista, så en ny familj
hamnar där av sig själv. Koreografipasset provar **sex** nycklar, en per alert-familj, i stället för
alla 52: hela revisionen tog omkring tio minuter i vägguret, och den kostnaden i varje CI-körning
köper inget utöver vad sex representanter redan visar. Skiljer sig två nycklar i samma familj åt är
det designdata, och det vaktas av familjens egen provfil.

### Vad som fortfarande INTE är verifierat

Det här är gränsen, och den flyttas bara av en riktig sändning:

- **Att widgetarna ser rätt ut.** Mätningen säger "målas", inte "är korrekt". Överlappande text,
  avklippta kanter och fel färg är osynliga för den.
- **Riktiga data genom hela kedjan** brygga → moln-API → live-client → trigger. Proven sköt in
  `__test`-nyttolaster direkt på `window.trigger*`.
- **Flera widgets samtidigt**, med kö, z-index och partiklar som slåss om samma bildrutor.
- **OBS självt** — browser source, verklig scen, GPU-komposition.
- **Vilket TikTok-event som bär Guardian-status** — `docs/live-verifiering.md` punkt 6.

### Sviter

Node **1317/1317** gröna. Overlay-vakten fyra av fyra. Mergad som `a928e70` (PR #233).

## Checkpoint 39 — Guardian Emblem är konstverket, inte en teckning av det (2026-08-18)

Checkpoint 38 byggde om kompositionen för hand i SVG efter referensbilderna. Det var fortfarande fel
svar på fel fråga: **konstverket var levererat som PNG och skulle aldrig ha ritats om.** Familjen är
nu byggd på samma mönster som Battle MVP redan använder — en bild per steg plus en geometritabell.

### Vad som gjordes

| | Före | Nu |
|---|---|---|
| Emblemet | 21 handritade delar i SVG | **fyra bilder**, en per praktsteg |
| Delregistret | 10/12/16/21 delar per steg | `['bild','avatar','namn','undertext']` — samma fyra i alla steg |
| Progressionen | vilka delar som finns | **`aspect`**: 0,98 → 1,21 → 1,26 → 1,29 |
| Avatarhålet | en CSS-position | **mätt ur bilden**, i procent, som `'battlemvp.frame'` bär sina |
| CSS-filen | 430 rader | 210 rader |
| Paletten | skogsgrönt och smaragd | guld, vitt och **isblått** — läst ur bilderna |

### Hur bilderna kom hit

Fyra försök innan filerna nådde containern, och varje misslyckande var samma sak i en ny form:
**sessionen kör i molnet och når varken din disk eller dina bilagor.** UUID:n, en Windows-sökväg och
en GitHub-kommentar gav alla samma vägg — kommentarsbilagor ligger på `user-attachments`, som
proxyn nekar. Det som fungerade var att committa bilderna **i repot**.

Originalarken ligger kvar som `kalla-ark-a.png` och `kalla-ark-b.png`. Utan dem hade en ny mätning
krävt en ny leverans.

### Mätningarna

**Bakgrunden** är en jämn guldgradient som ligger nära ornamentets guld — en färgnyckel hade ätit hål
i emblemet. Flood fill från bildkanten som jämför mot **grannen** i stället för mot ett globalt
frövärde följer gradienten och stannar vid varje hård kant.

**Avatarhålet** mättes som största sammanhängande yta av omättade mörka pixlar. Första försöket tog
bounding box över alla sådana pixlar och fick 87 % bredd — den ramade in varje skugga mellan
guldbladen. Alla fyra ger nu fyllnadsgrad **0,78**, alltså π/4. Det är exakt vad en cirkel ger:
mätningen hittade en skiva i varje bild, inte en skugga.

### Vaktnätet följde designen

Delregistret krympte från 21 till 4, så `G-STEG-PROGRESSION` mäter inte längre *vilka delar som
tillkommer* — det påståendet är inte längre sant om designen. Den mäter nu i stället:

- varje steg har sin **egen** bildfil, och alla fyra finns på disk med rimlig storlek
- inga två steg delar bild
- `aspect` växer strikt med steget
- hålet är **runt** (bredd/höjd inom 0,86–1,16 efter omräkning via `aspect`) och ligger inne i bilden
- `media.js` reservtabell är **identisk** med registret, fält för fält

Plus en helt ny vakt i webbläsaren som jsdom aldrig kan ersätta:

**`G-BILD`** — bilden laddades på riktigt (`naturalWidth > 0`), och avatarhålets mitt landar på en
**mörk, omättad pixel i själva konstverket**. En felstavad sökväg ger markup som ser perfekt ut i
jsdom; bara en riktig webbläsare säger om bilden finns. Kontrollmätningen tar en **ring** av tolv
punkter runt hålet — en enda punkt landade i en genomskinlig lucka mellan två guldblad i steg 2 och
rapporterade svart, och ett prov vars kontroll beror på var i ornamentet man råkar peka mäter
ornamentet, inte påståendet.

**9 av 9 mutationer** fällde rätt vakt.

### Två fel som bara fotot kunde se

1. **Avataren låg bakom konstverket.** Bilden bär sin egen platshållare i hålet — en ogenomskinlig
   svart skiva. En avatar under den hade aldrig synts, i någon sändning, någonsin. Den ligger nu
   över, med genomskinlig botten så platshållaren syns tills en Guardian anländer.
2. **Höjdförhållandet måste bo i `padding-top`, inte i pixlar.** Annars räcker det att ett steg byts
   mot en bild med annan proportion för att emblemet ska bli utdraget.

### Lärdomen

**Ritade om något som redan var ritat.** Referensen fanns, den var levererad som färdig grafik, och
jag byggde två hela omgångar SVG innan frågan "ska det här vara en bild?" ställdes. Repot hade redan
svaret — `assets/mvp-frames/` med `'battlemvp.frame'` bredvid — och mönstret var en `grep` bort.
**Leta efter det befintliga mönstret innan du bygger ett nytt.**

### Sviter

Node 1302/1302 gröna. Emblemets fem browservakter gröna.

## Checkpoint 38 — Guardian Emblem byggd om mot referensbilderna (2026-08-18)

Checkpoint 37:s emblem var **tekniskt rätt och visuellt fel**: en sköld med en hjort i, när
referensen är en **rund avatarram med en hjort över**. 1300 gröna prov, 18 mutationer och åtta
foton — och ingen av dem kunde se att det var fel widget.

### Varför det blev fel

Referensbilderna kom som bilagor i chatten. Innan bygget började tog sessionen slut på kontext och
samtalet sammanfattades: **text överlever en sammanfattning, bilagor gör det inte.** Kvar fanns en
ordlista över vilka delar som skulle finnas — hjort, lövverk, voluter, smaragder, banderoll — och
den listan byggde jag efter. Delarna stämde. Kompositionen var en annan widget.

**Felet var inte att bygga ur texten. Felet var att inte säga att jag byggde blint.** Ett
meddelande hade kostat mindre än en hel designomgång.

Åtgärden är `docs/referens/guardian-emblem.md`: bilderna kan inte sparas i repot, men beskrivningen
kan — komposition uppifrån och ner, vad varje praktsteg visar, paletten, och de regler som följer av
bilderna. **Läs den innan du rör `guardian-emblem.css`.**

### Vad som ändrades

| | Före | Efter |
|---|---|---|
| Centrum | sköld med hjort i | **rund guldram** med grön innerring och avatar |
| Hjorten | liten, inuti skölden | **ovanför ramen**, gevir som breder ut sig över hela bredden |
| Sidorna | smala lagerkvistar | guldplymer som spretar som flammor, mörkgröna blad bakom |
| Nedtill | rak sockel | voluter som rullar ut i spiraler + stor bottendiamant |
| Sköldar | ingen | **två sidosköldar** med guldhjorthuvud, plus en kronsköld i steg 2 |
| Praktsteg | inget märke | **diamantbricka med siffran** överst |
| Rubriken | `BESKYDDAREN HAR ANLÄNT` | utgår — banderollen är emblemets namnskylt |
| Delar | 6/9/12/15 | 10/12/16/21 |
| Mått | 260–440 | 330–585 |

### Tre fel som bara fotot kunde se

1. **Hjorten blev en mus.** Rund skalle, stora runda öron, ingen mule. Skillnaden mot en hjort är
   avsmalningen — ett långt ansikte från hög panna till mörk nos.
2. **Kronspetsen låg över mulen.** Hjortens negativa undermarginal är en **mätning**, inte en smak.
3. **Bottendiamanten kunde inte nå över banderollen.** Den låg inuti ramen, och **en absolut
   placerad del inuti en förälder med eget `z-index` kan aldrig nå över en granne till föräldern**,
   hur högt dess eget `z-index` än är. Diamanten ligger nu i flödet.

### Vad vaktnätet gjorde och inte gjorde

Alla tolv vakter höll genom hela ombyggnaden och behövde inte mjukas upp en enda gång. Registret
byttes ut, fjorton delar bytte namn, koreografin skrevs om — och `G1`, `G-SLUT` och
`G-STEG-PROGRESSION` fångade varje glapp direkt: fyra föräldralösa CSS-regler (`rubrik`, `krona`,
`skold`, `sockel`) hittades i samma sekund de blev döda.

Men **inget prov kunde se att det var fel widget.** Vaktnätet svarar på *hänger delarna ihop*, inte
på *ser det ut som referensen*. Det är inte en brist i näten — det är gränsen för vad ett prov kan
veta, och därför finns referensfilen.

### Sviter

Node 1302/1302 gröna. Browser: emblemets fyra gröna; svitens enda röda är `ovre handtag strackar
lodratt` i `widget-handtag.browser.test.js`, grön i isolering och orörd av den här ändringen.

## Checkpoint 37 — Guardian Emblem: familjen skrotad, byggd om, och vaktnätet slöt sig (2026-08-18)

Guardian Welcome revs helt (1943 rader) och ersattes av **`templateGuardianEmblem`** — ett
heraldiskt vapen i fyra praktsteg. 56 prov skrivna före en rad implementation, röd baslinje
committad och pushad, sedan kod tills allt var grönt. 18 mutationsprov, 8 foton.

### Vad som finns nu

| | |
|---|---|
| Typ | `templateGuardianEmblem`, katalognyckel `catalog:guardianemblem:1–4` |
| Format | **400 px brett i varje steg** — höjden är det praktnivån betalar med (260/320/380/440) |
| Koreografi | "Vapenskölden": `ljus` 600 → `oppna` 1200 → `hyllning` 3500 → `upplosning` 800 = 6100 ms |
| Delar | 6 → 9 → 12 → 15, strikt kumulativa (steg N bär steg N−1 som **prefix**) |
| Filer | `guardian-emblem-fas.js`, `guardian-emblem.css` + tre provfiler |
| Kö | `triggerGuardianEmblem:[8000,5]` i `runtime-controls.js` |
| Brygga | förberedd men **inte aktiverad** — se `docs/live-verifiering.md` punkt 6 |

### Vaktnätet: tolv vakter, och varför de är slutna

`G1` kräver att varje registrerat steg och varje registrerad DEL har CSS. `G-SLUT` kräver det
omvända: att varje steg som går att **skapa** finns i registret — och den jämför **fyra** källor,
inte två (fabriken, panelväljaren, katalogsektionen, registret). `G-STEG-PROGRESSION` kräver
prefixlikhet mellan stegen, och `G-STEG-HÖJD` mäter i en riktig webbläsare att det syns.

De fyra frånvarovakterna (`G-PREFIX-ISOLATION`, `G-IMPORTANT`, `G-DÖD-CSS`, `G-VILOLAGER`) bär
`kravCss()` **inne i sin egen kropp**. Det är §7 i sin skarpaste form och kom direkt ur PR #222:s
fas 0, där tre vakter var gröna mot en fil som inte fanns. Ett grönt prov säger ingenting om vad
grannen mätte.

### Fem lärdomar

**1. En cachebust-sträng får inte namnge det den bustar.** `20260818-guardian` överlevde sin egen
familj. Strängen ska svara på NÄR filen byttes, inte på VAD som låg i den — annars blir den ett
arkeologiskt spår efter kod som inte finns, och nästa läsare söker på namnet, hittar en
versionsträng och ingen implementation. Nu vaktat, med en svartlista över familjenamn i stället för
en generisk ordregel: ett datum är precis vad vi vill ha. Strängen här heter `20260818-2`. Vakten
hittade direkt en ärvd överträdelse (`20260807-topgift`) som står i en uttryckligen **krympande**
lista — att döpa om den nu vore en bump utan ändring.

**2. Ett prov som jämför tomma listor är grönt av frånvaro.** `G-STEG-HÖJD` skulle ha varit grön vid
den röda baslinjen: fyra steg som inte renderas ger fyra tomma mätningar som jämför lika. Varje
mätning börjar därför med `assert.ok(!fel)` som bär renderingsfelet i texten.

**3. Ett prov får inte bevisa sin egen fixtur.** Fabriken bestämmer höjden per steg. Att mäta den i
webbläsaren hade läst tillbaka en siffra jsdom redan vaktar. Alla fyra sidorna sätter därför **samma
lådhöjd**, och det som mäts är delarnas gemensamma omfång — bara delar med yta och ärvd opacitet
över noll räknas. Mutation M17 visade varför det behövs tre prov och inte ett: när steg 4:s tre nya
delar doldes fortsatte omfånget att växa (skalan växer också), men *antalet målade delar* och *varje
ny del vid namn* föll direkt. **En enskild geometrisk mätning är inte ett semantiskt bevis.**

**4. En egenskap som en animation skriver över måste animationen bära med sig.** Diamanten är en
kvadrat roterad 45°. Entréanimationen skrev `transform` och rotationen försvann — den var en grön
**kvadrat** under hela `oppna`. Samma lärdom som `--gw-spacing`, en nivå djupare: det gäller varje
egenskap i samma `transform`-sträng, inte bara de som råkar vara inställningar. **Inget prov i
vaktnätet kunde se det** — delen fanns, var målad, hade yta. Ögat är mätinstrumentet för form.

**5. Registrets ordning är inte placeringen.** `STEG[n].delar` är sorterad efter NÄR delarna
tillkom — det är den ordningen `G-STEG-PROGRESSION` kräver prefixlikhet i. Renderaren följer
registret rakt av, så utan `order` i CSS blev DOM-ordningen också den visuella: kronan hamnade
**under** skölden. JS bestämmer VAD och NÄR, CSS bestämmer VAR och HUR.

### Oväntade fynd, rapporterade och lagade

- **`docs/katalogkarta.md` hade systematiskt fel proveniens.** Datum- och PR-kolumnerna kommer ur
  `git log` per fil, och kartan hade genererats i en **shallow clone** — 20 sektioner stod som
  ändrade 2026-08-18 i PR #221 när de inte rörts sedan 5 augusti och PR #92. Kartan är omgenererad
  på full historik, och generatorn varnar nu när `.git/shallow` finns.
- **`G1`:s delcensus var blind för versaler.** `.ge-kronaX` lästes som `krona`, så en felstavning
  med versal hade varit osynlig för **båda** halvorna av G1. Upptäckt av mutation M1, som inte föll.
  Teckenklassen är nu `[A-Za-z0-9-]`.
- **Censusen i `catalog-rewiring` gick till 23 i stället för 22.** Det andra `VyraWidgets.create(`
  var ingen katalogplats utan en panel som skapade en kastad widget bara för att läsa dess mått.
  Uppslagningen går nu genom `VyraWidgets.variants('guardianemblem.matt')`. **Vakten gjorde rätt:**
  en måttläsning som smyger in bland katalogställena gör siffran obegriplig för nästa läsare.
- **`G-KLOCKA`:s urklippning matchade inte den kod den skulle undanta.** Mönstret var skrivet mot en
  form jag ännu inte författat. Regionidentifieringen lagades — inte källan — och vakten fick en
  egen kontroll som kräver att urklippningen både hittar blocket och tar bort **mindre än 400
  tecken**: ett girigt mönster som svalde halva filen hade annars gjort provet grönt av tomhet.

### Invarianter som inte får brytas

- `klocka` i `guardian-emblem-fas.js` **måste vara flerradig** och sluta med `};` på egen rad —
  `G-KLOCKA` lyfter bort just det blocket innan den letar direktanrop till `setTimeout`. Det är en
  formkoppling, inte en beteendekoppling: bryts den blir provet **rött**, aldrig tyst grönt.
- Praktsteget är ett **studioval**. Bryggan ska aldrig skicka något steg — ett steg utifrån hade
  tyst skrivit över streamerns val.
- Varje `ge-`-klass måste vara en registrerad DEL. Grafik inuti SVG:erna använder därför utskrivna
  färgattribut, inte klasser.

### Nästa steg

1. **Visuell finjustering** (fas 11) om fotona motiverar det — avatarens medaljong är tom utan bild,
   och steg 1 har gott om luft.
2. **Live-verifiering punkt 6** — vilket TikTok-event bär Guardian-status. Widgeten är klar och
   väntar bara på ett fältnamn.
3. `20260807-topgift` byts nästa gång `gift-event-images.js` eller `live-leaderboard.js` ändras.

## Checkpoint 36 — Guardian Welcome, en ny familj byggd bakifrån (2026-08-18)

Första familjen i repot där **varenda rad prov skrevs innan en rad implementation**. 53 prov, röd
baslinje fotograferad, sedan kod tills allt var grönt.

### Vad som byggdes

`templateGuardianWelcome` — en egen widgetfamilj för TikToks Guardians. Inte en variant av Fan
Level Up: samma mönster, inga delade data.

| Fil | Roll |
|---|---|
| `guardian-fas.js` | koreografin "Beskyddet", registret `FASER`/`STORLEKAR`, och `sprak()` |
| `guardian-welcome.css` | temat och koreografins VAD |
| `tests/guardian-fas.test.js` | 35 prov — vaktnätet, tiderna, språket, kön, markupen |
| `tests/browser/guardian-welcome.browser.test.js` | 18 prov — vad tittaren faktiskt ser |
| `tests/helpers/guardian-fas-register.js` | registret utan en hel sida |

Ändrat: `widget-factory.js` (familjen + måtten på ett ställe), `media.js` (renderare, panel,
katalogsektion, trigger), `runtime-controls.js` (kön), `studio.html`, `tiktok-bridge/bridge.js`
(förberedd trigger), tre fixtures och tre dokument.

### Koreografin "Beskyddet"

| Fas | ms | Vad |
|---|---|---|
| `ljus` | 500 | auroran tonar in på **tom scen** — inget annat syns |
| `oppna` | 900 | skölden glider in från vänster, rubriken stämplas fram (teckenavstånd .5em → .15em), namn +200 ms, underrubrik +400 ms |
| `hyllning` | 1200/1600/2000 | sköldens glöd pulserar, auroran andas, inget annat rör sig |
| `upplosning` | 600 | omvänd ordning, **auroran sist** |

Bara hyllningen varierar med storleken. Tre storlekar: banner 270×180, kort 300×280, full 400×300.

### Vaktnätet, matematiskt slutet

`G1` kräver att varje storlek i `FASER` har CSS och att varje fas har en regel. `G-SLUT` vänder på
beroendet och kräver att fabriken, panelväljaren och `FASER` är **exakt samma mängd**. Utan båda
hållen kan en fjärde storlek läggas till utan koreografi — det var precis så `card` levde i Fan
Level Ups CSS ett helt repo-liv utan att finnas i fabriken.

Dessutom `G-IMPORTANT` (ingen `!important` på transform/opacity/clip-path), `G-DÖD-CSS` (ingen
döljning som en senare regel med samma specificitet motsäger) och `G-VILOLAGER` (ingen `infinite`
på en fas som tas bort).

**Mutationsprovat: 9 av 9 dödade av rätt vakt**, körda om mot koden MED ramen inbyggd — en
visuell omgång kan flytta det en vakt tittar på, och ett gammalt mutationsresultat är inget bevis
om koden hunnit ändras sedan dess.

| Mutation | Vakt som föll |
|---|---|
| fjärde storlek utan koreografi | `G-SLUT` |
| `!important` på transform | `G-IMPORTANT` |
| `infinite` flyttad till öppnandet | `G-VILOLAGER` |
| död `display:none` | `G-DÖD-CSS` |
| testknappen tänder DOM direkt | båda köproven |
| Guardian ur `configs` | köprovet |
| omkastad fasordning | tre fasprov |
| symmetrisk språkfallback | språkprovet |
| reservtexten glider från syskonfilen | reservtextprovet (ny i ramomgången) |

### Kön är mätt i beteende, inte bara i källkod

Källvakten läser text: står `triggerGuardianWelcome` i `configs`, och anropar knappen det globala
namnet? Det är en stavningskontroll. Den kan inte se om kön FAKTISKT håller tillbaka, och det är
det enda som gör §2:s lärdom sann. Uppmätt i Chromium, tre klick i följd:

| | vantande | spelar | `gw-active` |
|---|---|---|---|
| före klick | 0 | false | false |
| ett klick | 0 | **true** | true (fas `gw-fas-ljus`) |
| tre klick | **2** | true | — |

De två extra hölls alltså i kön i stället för att spela ovanpå den första. Provet bär också
kontrollmätningen: utan att klicket bevisligen startade något vore "kön höll tillbaka" trivialt
sant för en knapp som inte gör någonting alls.

### Tre fynd som kostade något

**1. §7-fällan, fångad medan den byggdes.** Första körningen av den röda baslinjen gav fem gröna,
inte två. `G-IMPORTANT`, `G-DÖD-CSS` och `G-VILOLAGER` var alla gröna — **mot en fil som inte
fanns**. Matcharna fungerade (deras positiva kontroller bevisade det), men de kördes mot en tom
sträng: *"ingen `!important` i CSS:en"* är trivialt sant om det inte finns någon CSS. Att luta sig
mot att `G0` fångar det räcker inte — G0 är ett **annat** prov, och ett grönt prov säger ingenting
om vad grannen mätte. Kontrollmätningen `kravCss()` ligger nu inne i varje frånvaroprov.

**2. En pausad animation överlever att dess CSS-regel slutar gälla.** Browsersviten pinnar varje
fas med Web Animations API. Efter att öppnandet pinnats och klassen bytts mot upplösningen bar
rubriken **båda** — `gwFadeOut@0` och `gwStamp@0` — och `gwStamp` med fill-mode `both` höll den på
opacity 0. Mätningen sa alltså att upplösningen började från en släckt rubrik, och hade fått mig
att "laga" en design som fungerade. En körande CSS-animation tas bort när regeln försvinner; en
pausad gör det inte, för pausningen ger den en hold-time och den räknas inte längre som idle.

`cancel()` löste det men lämnade animationen detachad — nästa klassbyte återuppväckte den inte.
`play()` före klassbytet gav i stället **dubbletter**: tre `gwStamp` på samma element. Slutsatsen
är enklare än alla tre: **en mätning som muterar sitt eget mätobjekt behöver ett nytt mätobjekt
varje gång.** `render()` bygger en ny nod utan en enda animation.

**3. En kommentar som citerar kod fäller en källkodsvakt — tredje gången i repot.** Det förberedda
bryggblocket innehåller en utkommenterad `sendEvent('guardian', …)`. `battle-probe.test.js` skannar
**rå** källkod från `battle-sond ---` till `STREAM_END` och förbjuder `sendEvent(` där. Blocket
flyttades utanför regionen i stället för att vakten gjordes blindare.

### Vad som medvetet INTE gjordes

**Bryggans fyra listor rörs inte.** `docs/live-verifiering.md` punkt 6 beskriver vad som ska läsas
av under en riktig sändning: vilken `WebcastEvent` som bär Guardian-status, vilket fält som skiljer
en Guardian från en vanlig medlem, och om payloaden bär TikToks egen veckosiffra. Att namnge typen
`guardian` i kontraktet innan någon kod skickar den vore en död kontraktspost — samma sorts lögn
som §3 kostade en hel ansats för.

### Nästa steg

1. **Testa via panelens knapp** — "Testa Guardian-välkomnande" spelar samma väg som en riktig
   Guardian, genom kön, inte snabbare.
2. **Kör en sändning med inspelaren på** (`set VYRA_INSPELNING_TYPER=alla`) och vänta på att en
   Guardian går in. Skicka payload-loggen tillbaka.
3. Då aktiveras triggern och de fyra listorna i samma ändring.

Oförändrat sedan checkpoint 34–35: §5 väntar på en deploy, battle-kedjan på samma sändning, och
`VYRA_MASTER_ROADMAP.md` har fortfarande driftat från verkligheten.


## Checkpoint 35 — panelens live-väg, ett tecken av åtta (2026-08-18)

Rapporterat av David: *"när man skriver text måste man klicka hela tiden på rutan."* Mätt visade
det sig vara värre än så.

### Felet, uppmätt

`render()` i `studio.js` är `viewRoot.innerHTML = m[view]()` — den river hela vyn, inklusive
egenskapspanelen. Två panelfiler anropade den från en `oninput`-handler, alltså vid **varje
tangenttryck**. Uppmätt i riktig Chrome, åtta tecken skrivna i följd utan att klicka om:

| panel | fält | tecken fram | fokus kvar | samma nod |
|---|---|---|---|---|
| `custom-widgets.js` | `#ctwText` | **1/8** | nej | nej |
| `gift-fireworks.js` | `#followName` | **1/8** | nej | nej |
| `gift-fireworks.js` | `#followMessage` | **1/8** | nej | nej |
| `media.js` (advancedPropertyBind) | `#propWidth` | 5/5 | ja | ja | ← kontroll |

Efter första tecknet blev `document.activeElement` **`BODY`**. Kontrollen står i *samma panel* som
`#ctwText` men ägs av den delade live-vägen och klarar sig helt — det är den raden som gör
mätningen till ett mått på panelen och inte på webbläsaren.

### Vakten fanns redan. Den tittade bara åt fel håll.

`tests/panel-live-path.test.js` bar regeln sedan tidigare — *render() får inte anropas från en
oninput-handler* — men listade **sex filnamn skrivna för hand**. `custom-widgets.js` och
`gift-fireworks.js` tillkom efteråt och stod inte med.

Listan härleds nu ur klientens egen monkey-patch-konvention: en fil som binder egenskapskontroller
skriver `props=function` eller `bind=function`. Det ger 15 filer i stället för 6, och en nionde
panelfil ärver regeln utan att någon behöver komma ihåg den. Samma princip som `F1`/`23g` i
fan-fas-provet, där uppräkningen byttes mot ett register.

### Lagningen

Alla tre lades på den mall `giftFieldBind` i `media.js` redan följer:

```js
el.oninput  = e => vyraLivePatch(w, el, key, las(e));          // live, rör aldrig panelen
el.onchange = e => { w[key] = las(e); save(); vyraRenderKeepingPanel() };   // commit
```

`gift-fireworks.js` behåller sina billigare stilputtar för `x`/`y`/`width` (de rör inte ens
canvasnoden) och byter bara ut `else render()`. Efter lagningen: **8/8 tecken, fokus kvar, samma
nod** för alla tre.

### Vakterna

| Vakt | Var | Vad |
|---|---|---|
| statisk | `tests/panel-live-path.test.js` | härledd fillista + golv på 12 filer, så en trasig härledning inte kan skanna noll |
| `fältet finns och tar emot fokus` | `tests/browser/panel-controls.browser.test.js` | positiv kontroll |
| `hela meningen kommer fram` | samma fil | alla tecken måste nå fram |
| `elementet byts inte ut` | samma fil | nodidentitet och fokus genom hela skrivandet |

Röd baslinje: den statiska vakten namngav tre brott; browserproven föll 6 av 12 för de tre trasiga
fälten medan kontrollen och den positiva kontrollen stod gröna. Mutationsprovat åt båda hållen —
med koden återställd faller exakt samma sex.

### Ett prov ströks, med flit

Ett fjärde browserprov skulle mäta att panelens `scrollTop` överlever skrivandet. Det föll fint —
men på `el.focus()`, som själv drar in elementet i en scrollbar behållare, inte på omrenderingen.
Med baslinjen tagen efter fokus blev det grönt i **båda** tillstånden. **Ett prov som inte kan falla
på felet det påstår sig vakta är en lögnare**, så det togs bort i stället för att behållas som
utfyllnad. Panelens scroll under en *dragning* mäts fortfarande av fallen längre upp i filen.

### Vad som inte gick att mäta här

Commit-vägen anropar samma `save()` som varje annat panelfält, i samma ögonblick (`change`). Om
skrivningen verkligen når disk går **inte** att avgöra i riggen: utan en inloggad, skrivägande
session svarar `save()` `{ok:false, reason:"not-writable"}`. Det gäller alla fält, inte bara dessa
— en pre-existerande egenskap hos riggen, inte något den här ändringen infört.

### Nästa steg

Oförändrat sedan checkpoint 34: §5 väntar på en deploy, battle-kedjan på en inspelad sändning, och
`VYRA_MASTER_ROADMAP.md` har driftat från verkligheten (fas 6–9 står som `not-started` fast Top
Gifter, Battle MVP och Like Fountain finns byggda och testade).


## Checkpoint 34 — loyaltys uttoning, den sista designskulden (2026-08-18)

En ändring, en rad CSS. Arbetsordningen densamma: **mät först → röd vakt → implementera →
mutationsprova → fotografera**.

### Felet, uppmätt

`studio.css` lät loyaltys uttoning ligga på **ankaret** i stället för på **behållaren**:

```css
.fan-layout-loyalty.fan-exit .fan-profile img{animation:fbProfilePop var(--fed) ease-in reverse both}
```

`.fan-profile` bär `linear-gradient(145deg,var(--fan-light),var(--fan))` och
`box-shadow:0 0 13px var(--fan)` — en glödande orange skiva på 80×80 px. Krymper man bara ankaret
släcks ansiktet medan skivan står kvar. Effektiv (ärvd) opacitet i Chromium, `--fed` = 500 ms:

| ms | behållare | ankare | ring |
|---|---|---|---|
| 0 | 1.00 s1.00 | 1.00 s1.00 | 1.00 |
| 125 | **1.00 s1.00** | 0.62 s0.85 | 0.62 |
| 250 | **1.00 s1.00** | 0.32 s0.73 | 0.32 |
| 480 | **1.00 s1.00** | 0.00 s0.60 | 0.00 |

Fotograferat vid 490 ms: en tom lysande orange skiva över texten. En halv sekund, i varje alert.

Det är **samma fälla som fas 1 hade, spegelvänd** (#212, "Inringningen"). Regeln är densamma åt
båda hållen: **rör behållaren, aldrig ankaret. Ankaret rider med.**

### Lagningen

Selektorn flyttad från `.fan-profile img` till `.fan-profile`. Efteråt, samma mätning:

| ms | behållare | ankare (ärver) | ring |
|---|---|---|---|
| 0 | 1.00 s1.00 | 1.00 | 1.00 |
| 250 | 0.32 s0.73 | 0.32 | 0.32 |
| 480 | 0.00 s0.60 | 0.00 | 0.00 |

Loyalty gör nu som `stack`, `heartbeat`, `badgereveal`, `ribbon` och `duo` redan gjorde.
Cachebust: bara `studio.css` (`20260818-fan-loyalty-uttoning`). `media.js`, `widget-factory.js`,
`fan-fas.js` och premium-bundlens version är orörda och behåller sina strängar — andra gången
strängarna går isär, av samma skäl som första.

### Vakterna

| Vakt | Var | Vad |
|---|---|---|
| `19h` | `tests/fan-fas.test.js` | snabb grind: exit-regelns selektor måste sluta på `.fan-profile`, och ingen exit-regel får nämna `.fan-profile img` |
| `U1` | `tests/browser/fan-fas-loyalty.browser.test.js` | positiv kontroll — sockeln är fullt målad när uttoningen börjar |
| `U2`–`U3` | samma fil | behållaren måste nå ≤ 0.15 opacitet och < 0.9 skala vid 96 % av `--fed` |
| `U4` | samma fil | **sockelvakten**: behållaren får aldrig vara mer målad än ankaret den bär |
| `U5` | samma fil | uttoningen går bara nedåt |
| `U6` | samma fil | samma krav på alla sex modeller vars profilbehållare tonar ut |

Röd baslinje före lagningen: `19h` föll, och 4 av 11 browserprov föll. `U1` och `U5` var gröna,
alltså kalibrerade — och `U6` var grön för alla fem grannarna. Måttet är därför bevisat rätt av
fem modeller som redan gjorde rätt, och rött bara för den som inte gjorde det.

### Mutationsprov

| Mutation | `19h` | Browser |
|---|---|---|
| tillbaka till `.fan-profile img` | faller | 4 faller |
| `.fan-profile>img` (barnkombinator) | faller | 4 faller |
| `reverse` borttaget (tonar in i stället) | **grön** | 5 faller, inkl. `U1` och `U5` |
| regeln helt borttagen | faller | 3 faller |

Den tredje raden är hela poängen med att ha båda: `19h` mäter stavning, browserprovet mäter
rörelse. Ingen av dem räcker ensam.

### Invarianten som tillkom

**Ett prov som mäter ett elements EGNA opacitet mäter inte vad som är målat.** Efter lagningen
läser `.fan-profile img` `opacity: 1` — ankaret har ingen egen animation längre, det ärver
behållarens. Ett prov som krävt att *ankaret* tonar ut hade alltså varit grönt före lagningen och
rött efter: det hade vaktat buggen. Samma fälla som `hearts`-provet gick i (lärdom 1, checkpoint
33). Måttet som bär är **produkten av `opacity` och transformskalan hela vägen upp till
widgetlådan** — den effektiva, ärvda synligheten. Den bryr sig inte om vilket element som råkar
bära animationen.

### Två modeller står med flit utanför familjevakten

`hearts` döljer profilbilden helt (`display:none`), och `hero` har **ingen uttoningskoreografi
alls** — där tonar hela lådan ut samlat via rotens transition. Det är symmetriskt, alltså inte
samma fel, och därför beskrivet i stället för lagat. `U6` räknar upp exakt vilka modeller som
omfattas, så en nionde modell kan inte glida in i undantaget utan att någon skriver ut den.

### Nästa steg

**Bordet är rent på designsidan.** Kvar står bara det som inte går att avgöra härifrån:

1. **§5** — synkkonflikt-banderollen. Lagad i koden, vaktad av fyra browser-prov, kräver en deploy.
2. **§1:s sista fråga** — vilket steg i `LINK_MIC_BATTLE_TASK` som ska tända overlayn.
3. **Battle MVP och det inspelade TikTok-materialet.** `tiktok-bridge/inspelare.js` (#206) finns och
   är av som default. `docs/live-verifiering.md` listar de fyra ställena i battle-kedjan där koden
   gissar, med exakt vad som ska läsas av i loggen och i konsolen. Läs den före sändningen, fyll i
   den efteråt.


## Checkpoint 33 — Fan Level Up stängd, skuldregistret nollat (2026-08-17, kväll)

Fortsättningen på checkpoint 32, samma dag. Elva PR:er till, samma arbetsordning varje gång:
**mät först → lägg fram planen → bygg den röda testkartan → implementera → fotografera →
mutationsprova → PR**. Ingen koreografi byggdes innan modellen var uppmätt.

### Fan Level Up: alla åtta modeller har en klocka

`fan-fas.js` är förarens hela idé: **JS bestämmer NÄR, CSS bestämmer VAD.** Drivrutinen sätter
fasklasser (`fan-fas-<namn>`) i tur och ordning och tar bort dem sist. Klockan är utbytbar
(`VyraFanFas.klocka`), så fasproven är exakta och omedelbara i stället för att sova.

| Modell | Dramaturgi | Faser (ms) | PR | Merge |
|---|---|---|---|---|
| `hero` | Samlingen | hjarta 420 · samling 560 · vila 270 | #208 | `6bd462b` |
| `stack` | Mottagandet | fall 300 · pop 260 · stigning 340 | #210 | `172fcc3` |
| `ribbon` | Välkomnandet | pop 320 · utrullning 420 · text 340 | #211 | `9d5de2b` |
| `loyalty` | Inringningen | pop 320 · ring 440 · stampel 340 | #212 | `cac5e35` |
| `badgereveal` | Uppenbarelsen | vingar 340 · avtackning 360 · hyllning 340 | #213 | `7d920a7` |
| `hearts` | Uppstigningen | nedslag 300 · uppstigning 320 · hyllning 340 | #214 | `0256cf3` |
| `heartbeat` | Pulsslaget | sidorna 340 · pulsen 320 · avlasning 340 | #215 | `8a370bd` |
| `duo` | Mötet | parterna 340 · linjen 320 · avlasning 340 | #216 | `1ff1656` |

**Vaktnätet är matematiskt slutet.** `F1` kräver att varje registrerad modell finns i CSS:en;
`23g` (SLUTVAKTEN) kräver att varje modell i modellregistret finns i `FASER`. En nionde layout
kan därför inte läggas till utan klocka — provet faller innan någon hinner se den snäppa fram.
70 prov i `tests/fan-fas.test.js`, från 0.

### Skuldregistret: allt lokalt lösbart är stängt

| § | Vad | PR | Merge |
|---|---|---|---|
| 2 | Testknappen för fyrverkerier kringgick alertkön | #217 | `f4013b0` |
| 6 | Sex laddningsgrindar hängde på en UI-sträng | #218 | `74160e7` |
| 14 (rest) | Tre fristående ljudkällor duckade inte för rösten | #218 | `74160e7` |
| — | `BroadcastChannel('vyra-action-run')` utan prenumerant | #218 | `74160e7` |

**Kvar i registret, och inget av det går att lösa här:**

- **§5** — synkkonflikt-banderollen. Koden är lagad och vaktad av fyra browser-prov. Bara en riktig
  deploy kan stänga den.
- **§1:s sista fråga** — vilket steg i `LINK_MIC_BATTLE_TASK` som ska tända overlayn. Kräver en
  riktig TikTok LIVE. Står i `docs/live-verifiering.md` med de andra tre gissningarna i battle-kedjan.
- **§7–§11** är regler, inte skuld. De uppstår på nytt varje gång någon skriver ett prov.

### Den enda öppna designskulden

**Loyaltys asymmetriska uttoning.** `studio.css:716` lyder:

```css
.fan-layout-loyalty.fan-exit .fan-profile img{animation:fbProfilePop var(--fed) ease-in reverse both}
```

Regeln träffar `.fan-profile img` — **ankaret** — inte behållaren. Bilden krymper alltså bort medan
den orangea sockeln står kvar i full styrka tills rotens transition tonar ut hela widgeten. Grannarna
`ribbon` (rad 726) och `badgereveal` (rad 711) animerar `.fan-profile` direkt och har inte problemet.
Medvetet sparad till en egen omgång. Ingen krasch — en halv sekund med sockel utan ansikte, per alert.

Badgereveals geometri (−70/+256 i en 260 px-box) är också uppmätt och medvetet lämnad.

### Invarianter som tillkom (utöver checkpoint 32:s)

- **`!important` i en vanlig regel slår en CSS-animation.** Tre separata döda animationer hade samma
  rot: loyaltys sockel, badgereveals transform, hearts opacitet. Ser fullkomligt harmlöst ut i källan.
- **`display:none` i ett grid kollapsar spåret.** Faser måste dölja med `opacity`, aldrig `display`.
  Vaktat av gridvakten `22g` över både `heartbeat` och `duo`.
- **Ett vilolager kan varken bo på en fasklass eller på `.fan-active`.** Fasklassen tas bort när
  sekvensen slutar; `.fan-active` bryter mot `F4`. Det hänger på modellklassen.
- **Badgereveals vänstra vinge ska förbli ospeglad.** Att ta bort dess `!important` väcker en död
  `.fan-wing.left{transform:scaleX(-1)}` och bryter omfamningen. Fotograferat åt båda håll.
- **Cachebust-strängar följer filerna, inte varandra.** #218 är första gången de går isär: sex filer
  bumpades, `studio.css`/`widget-factory.js`/`fan-fas.js` behöll sina.

### Fem lärdomar som kostade något

1. **Ett referensprov kan skydda buggen det tror sig vakta.** `hearts`-provet krävde att alla tre
   hjärtan lyste samtidigt — sant *bara för att* `opacity:1!important` dödat uttoningen. Provet var
   grönt på grund av felet. Omskrivet till att mäta över ett tidsfönster: 26 prov över 2,6 s, där
   varje hjärta måste nå full styrka **och** gå under 0.2.
2. **Ett frånvaroprov utan positiv kontroll är grönt innan koden finns.** §6:s avbrottsprov blockerade
   modulen och krävde att markören uteblev — lika sant för ett attribut som inte finns i koden alls.
   Det *kändes* som en kontrollmätning. Nu öppnar det en oblockerad sida i samma kropp.
3. **Ett prov som mäter markup mäter inte beteende.** Mutationen "markören flyttad först + sista
   IIFE:n kastar" gav fyra gröna prov, eftersom `[data-alltime]`-noden renderas av `home()`, inte av
   IIFE:n. Bara siffran i raden kommer därifrån.
4. **Leta efter vakten innan du skriver en.** Tre gånger på en dag fanns ägaren redan:
   `tech-debt-aktuell.test.js` för §6, `duckaMedan` i `action-runtime.js` för §14, och båda gångerna
   var jag på väg att lägga en andra bredvid. Registret ljög dessutom om `media.js` — noll `new Audio`,
   varje videoelement `muted`. Samma sorts fel som §3 kostade en hel ansats för 2026-08-10.
5. **Ett fotobevis kan ljuga på tre sätt.** Summerade `waitForTimeout` ignorerar att en skärmdump
   kostar 100–300 ms; `locator.screenshot()` väntar på att elementet står stilla och fångar därför
   den färdiga widgeten; och att trigga om mellan bilderna köar i stället för att spela. Lösningen är
   Web Animations API — pinna varje animation till **sin egen** origo, inte till fasens.

### Nästa steg

Bordet är rent. Två saker väntar, och den andra är den som styr:

1. **Loyaltys uttoning** — den enda kvarvarande designskulden, uppmätt och beskriven ovan.
2. **Battle MVP och det inspelade TikTok-materialet.** `tiktok-bridge/inspelare.js` (#206) finns och
   är av som default. `docs/live-verifiering.md` listar de fyra ställena i battle-kedjan där koden
   gissar, med exakt vad som ska läsas av i loggen och i konsolen. Läs den före sändningen, fyll i
   den efteråt.


## Checkpoint 32 — poängekonomin, talutrymmet, inspelaren och Fan Level Up (2026-08-17)

En hel dags arbete i sju steg, varje steg en egen PR mot `main`. Alla mätta före och efter.
Skrivet på svenska till skillnad från checkpoint 26–31 — det är språket resten av dagens
dokumentation och kod-kommentarer håller.

### Vad som stängdes

| § | Felet | Lagningen | PR | Merge |
|---|---|---|---|---|
| 13 | Poäng drogs innan något visste om actionen skulle spela. Fem försök under cooldown kostade 500 i stället för 100. | Check-Then-Act: `kanKora(action, payload)` svarar `{ok, skal, scen, kvar}` **utan att skriva**. `runAction` frågar först. | #202 | `602fcf3` |
| 15a | Varje öppen flik drog sin egen kostnad och spelade sin egen kopia. | `action-master.js` — tvånivåval av en förare per lagerrymd. | #202 | `602fcf3` |
| 15b | Cooldown-stämplarna låg i en nyckel bara en skrivbar flik kunde spara, så cooldown var verkningslös i overlayn. | Egen nyckel `vyra-action-cooldowns` + `EPHEMERAL_KEYS` i `session-state.js` (används, torkas, synkas aldrig). | #203 | `04c0875` |
| 15c | En full scenkö tog betalt för uppspelningar som aldrig hände. | Återbetalningsväg: `VyraPoints.refund`, spegelvänd returbrygga, kvitto per köp. | #204 | `b7d095d` |
| 14 | Actions och TTS-chatt var två skilda talsystem, och tre flikar läste samma chattrad högt. | `vyra-tal.js` (delad kö + duckning) och `VyraRostMaster` (omvänt val: overlay är nivå 1, studion nivå 2). | #205 | `bc9aea5` |
| — | `LINK_MIC_ARMIES` gick bara att studera live, mitt i ett femminuters battle. | `tiktok-bridge/inspelare.js` — maskerade råa payloads till fil. Av som default, stänger av sig själv vid fel. | #206 | `bfd3e38` |
| — | `card` fanns i CSS men i inget register; `hero` renderades hela tiden men fanns i inget register. | `card` raderad, `hero` formellt registrerad som modell 8. | #207 | `26b04b4` |

**I luften:** PR #208 — `fan-fas.js`, vakterna F1–F3 och hero-koreografin "Samlingen".

### Invarianter som inte får brytas

- **Poäng dras aldrig före ett `kanKora`-svar.** Kontrollen skriver inte, och får aldrig börja göra det.
- **Vem som betalar och vem som låter är två olika frågor.** Automationsmastern avgör *om* en rad ska
  läsas och drar kostnaden — en gång. Röstmastern talar. Actions TTS gateas **inte** på röstmastern:
  `allowed()` routar dem redan till rätt scens overlay, och en grind ovanpå hade tystat scen 1:s
  action så fort scen 2:s overlay råkade hålla röstplatsen.
- **`strypt(runId)` har ingen master-grind.** Kvittot är grinden. En grind där hade tystat en flik som
  hunnit betala och sedan förlorat sätet.
- **Röstmastern är nivå 1 i overlayn, inte i studion.** En streamer fångar ljudet via browser source i
  OBS; en röst som bara talar i Studion försvinner ur sändningen.
- **En inspelad typ når aldrig molnet.** Inspelaren prenumererar bredare än bryggan skickar. Vaktat av
  `tiktok-bridge/test/inspelare.test.js` prov 6, som läser prenumerationsblocket ur källan.
- **Ny CSS hör inte hemma sist i `studio.css`.** Filen har en obalanserad klammer (issue #126) och allt
  efter rad 787 hamnar i ett oavslutat block — reglerna ser korrekta ut och biter aldrig.
- **Koreografins koppling måste sitta innanför alertkön.** `runtime-controls.js` byter 500 ms efter
  start ut triggern mot en köad variant. Lägger sig något utanför den startar rörelsen när alerten
  *köas* i stället för när den *spelas*.

### Tre lärdomar som kostade något att lära sig

1. **Mutationsprovet, inte testkörningen, avslöjar ett värdelöst prov.** Fem gånger under dagen var en
   svit grön medan ett av proven inte kunde falla: poängprov 5 låg i en oskrivbar flik, returprov 7
   läste `earned` före återbetalningen, returprov 4b behövde en *sen* dubblett, talutrymmesprov 8 lät
   actionkön göra jobbet, och F2 i fan-fas fångade bara om-kopplingen efter att en mutation lagts till.
2. **Bevisa varför kod ska raderas, inte bara att den kan raderas.** `card` antogs vara trasigt skräp.
   Uppmätt renderade den en sammanhängande ruta på 280×295 px med varje del synlig — men med 12 skilda
   egenskaper mot 15 identiska mot `hero`. Den föll på `PREMIUM_WIDGET_SPEC` ("inga omfärgade
   rektanglar"), inte på att vara trasig. Det ger en starkare `git blame` om ett år.
3. **Inget arbete får ligga lokalt utan en PR som ankarplats.** Ett tidigare Fan Level Up-arbete gick
   förlorat med sin container. Git-forensik visade att de fyra påstådda commitarna aldrig funnits i
   det här repot och att reflogen är oavbruten från containerstart. Oåterkalleligt.

### Nästa steg: `stack` · "Mottagandet"

Koreografi nummer två, byggd på `fan-fas.js` som redan finns. Formen: **fall → pop → stigning**.
Byt ut klockan, behåll de befintliga keyframesen — `stack` har redan 13 egna `fan-layout-stack`-regler
i `studio.css` som rörelsen ska hänga på, och basens `fanLevelPop`/`fanRing` ska inte startas om.

Arbetsgången som fungerat hela dagen: plan först, godkännande, bygg, mät, mutationsprova, PR.

## Checkpoint 31 — full bug and duplicate cleanup (2026-07-23)

The browser entry points now have automated resource coverage and the Electron local server is
tested against the landing page, Studio, overlay redirect, gift manifest, widget fallbacks,
missing assets, traversal attempts and a complete test LIVE event round trip. The broken
gift-manifest path and missing default-profile references were repaired. Missing optional gift
art now degrades to a branded transparent-safe placeholder rather than a broken image icon.
Exact duplicate root frame images, Blender autosaves and obsolete one-off review/extraction
files with broken or machine-specific paths were removed after checkpoint 30 was backed up.

## Checkpoint 30 — final release gate (2026-07-23)

VYRA now has one fail-closed release command, `node scripts/release-gate.js`, which validates
JavaScript syntax, server, desktop and TikTok normalization tests, the server dependency audit
and the public web artifact contract. It writes a machine-readable evidence report and clearly
separates failed checks from external checks that cannot be approved without staging, Stripe,
a signed Windows build and a real OBS/TikTok LIVE session. The release cannot be marked ready
while any external evidence remains blocked or pending.
Current dry run: 6 local gates passed, 0 failed and 5 external gates were correctly blocked.
The machine-readable result is stored in `.deploy/release-gate-report.json`.

## Checkpoint 29 — production deployment safety (2026-07-23)

Production startup is fail-closed through `production-config.js`; it requires HTTPS, external
TLS PostgreSQL/Redis, independent strong secrets, malware scanning, live Stripe/Resend settings,
complete desktop metadata and an alert destination. The web image now contains only 226 public
assets and excludes every internal source tree. Production compose runs read-only, drops
capabilities, uses immutable images and starts two API replicas. Deployment includes preflight,
checksummed database backup, migrations, readiness gate and previous-image rollback. Verification:
45/45 server tests pass, shell scripts parse, dependency audit is clean, and the locally simulated
public artifact contains no internal trees. Docker image execution remains a hosting/CI check
because Docker is unavailable in this workspace.

## Checkpoint 28 — signed desktop delivery and updates (2026-07-23)

The Windows delivery path is complete in code: the website only exposes a release with complete
HTTPS/version/SHA-256/size metadata; the packaged desktop app checks semantic versions, asks before
download, enforces a 500 MB ceiling, verifies exact length and SHA-256, asks again before opening
the installer, and leaves no executable after a failed verification. Tagged CI releases now require
an Authenticode certificate and verify the final signature. Verification: 42/42 server tests and
6/6 updater tests pass; server and desktop dependency audits report zero known vulnerabilities.
Producing the final EXE requires the production update origin and signing certificate in CI.

## Checkpoint 27 — TikTok LIVE integration (2026-07-23)

The complete live chain is wired: connector control events now use the correct `ControlEvent`
contract; gift images, user identity, subscriptions, viewer counts and battle fields survive
local/cloud transport; the browser adapter drives the Premium Gift Widget and gift-owner
replacement; Top Likes expires inactive users after ten minutes. Verification: 42/42 server
tests plus 3/3 connector tests pass, event contracts match connector 2.4.0, and both dependency
audits report zero known vulnerabilities. A real broadcast remains the final external test.

## Checkpoint 26 — capacity and load (2026-07-23)

Production capacity work is complete: protected capacity snapshots, database-pool and queue
gauges, periodic pressure alerts, query indexes for high-traffic paths, k6 load profiles for
public API/live ingest/overlay reads, and a Kubernetes autoscaling policy for 2–20 API
instances. Server verification: 37/37 tests pass and production dependency audit reports
zero known vulnerabilities. See `CAPACITY_AND_LOAD.md`.

Last updated: 2026-07-22 (Phase 5 — Premium Gift Widget).

**2026-07-22 re-prioritization**: the user redirected the roadmap's Phase 4 onward away from
TikTok/overlay-runtime/SaaS work toward the premium live overlay widget system (see
`VYRA_MASTER_ROADMAP.md`'s reprioritization note and "Deferred" section). Phases 0-3 below are
unaffected. The commit `e670003` (Phase 3) is the last commit under the old ordering; every
commit after it follows the new Phase 4-12 sequence.

## Current branch

`main`. Arbetet går i en gren per steg (`claude/<vad-det-gäller>`), som mergas till `main` via
en egen PR så fort dess sviter är gröna. Öppet just nu: `claude/fan-hero-koreografi` (PR #208).

Sektionerna nedan om `feature/vyra-vfx-engine` och Phase 0–12 hör till en äldre roadmap och
beskriver inte dagens arbetsordning. De står kvar som historik — se checkpoint 32 överst för
var arbetet faktiskt står.

## Latest verified commit

`26b04b4` — Fan Level Up: raderade döda `card` och registrerade `hero` som åttonde modellen
(PR #207). Alla sviter gröna vid mergen: `npm test` 1156/0 fel, `test:contract` + `test:fuzz`
16/16, `domaner test widgets` 647/0, `domaner test studio-core` 81/0, referensprovet i webbläsare
30/30, `domaner luckor` 233/233 med exakt en ägare.

Tidigare verifierade merges den här dagen: `bfd3e38` (#206 inspelaren), `bc9aea5` (#205
talutrymmet), `b7d095d` (#204 återbetalningen), `04c0875` (#203 cooldown-lagret), `602fcf3`
(#202 §13 + §15a).

## Completed systems

- **Widget/theme catalog** (12 widget families, multiple themes/skins each) — shipped prior
  to this roadmap, verified end-to-end in browser this session's predecessor work.
- **Design system migration** (`design-tokens.css`, `design-system.css`, semantic classes
  across all studio.js pages) — shipped prior to this roadmap.
- **VFX Engine M1 + M2 + M2 hardening + M2 visual QA** — particle/fountain system built on
  vendored PixiJS + GSAP, one owning ticker, hardened lifecycle, visually QA'd across
  resolutions/quality levels/reduced-motion. Loaded only behind `?vfxdemo=1`/`?vfxdemo=2`,
  not yet wired to real semantic events (that's Phase 8 of this roadmap).
- **Recognition Engine, Steg 1-8** (Types, Rules, Normalizer, Merge, Queue, Controller, Card
  Mapper, Card UI) — commits `a6d451c`, `c5f5af0`, `0e213f1`, `4ee4f4c`, `17f659b`, `6ec8327`.
- **Recognition Engine, Steg 9 = this roadmap's Phase 1 (Standalone Recognition Runtime)** —
  commit `540eaac`. `recognition-runtime.js` composes Merge → Queue → Controller → Card
  Mapper → Card behind `window.VyraRecognitionRuntime = {mount, start, stop, pause, resume,
  push, tick, flush, clear, destroy, getState, getStats, subscribe}`. Dev demo
  `recognition-runtime-demo.html` covers every required button (Join/Like/Like burst/Share/
  Follow/Small-Medium-Large Gift/Mixed/Stress, plus lifecycle + time-advance controls).
  **Verified this session**: 242/242 automated cases pass (Node + browser), plus a full
  manual demo pass — join→tick, tick-to-presentation-end, 50-event stress (no crash/no
  console errors), Like-burst-10 aggregation (`mergedCount:10` confirmed), Mixed-10 priority
  ordering (large gift sorts to the front of the queue), pause blocks new presentations while
  ticking, resume restores progression, stop/clear/destroy all behave and destroy is
  idempotent with safe rejected results after.

## Partially completed / not yet started (per this roadmap)

- **Phase 0 — Repository audit**: done this pass (see Baseline findings below).
- **Phase 2 — Runtime hardening**: done. Full checklist reviewed (see
  `docs/recognition-runtime-report.md`); 4 new stress/lifecycle test cases added
  (`Hardening 1-4`: 500 mixed events, repeated start/stop cycles, repeated mount/clear
  cycles, duplicate-subscription check) — 246/246 passing in Node and browser, zero console
  errors. No Runtime defects found; `?recognitiondebug=1` diagnostics mode already existed
  from earlier steps and was confirmed inert-by-default and correctly wired into every
  caught-error path.
- **Phase 3 — Generic adapter contract**: done. `recognition-adapter-types.js` +
  `recognition-adapter.js` implement a provider-agnostic, FACTORY-style contract (unlike
  every other Recognition Engine file, `create()` returns a fresh, independent instance each
  call — no shared singleton). Public API: `window.VyraRecognitionAdapter = {create,
  registerProvider, getProviders}`; each instance exposes `{connect, disconnect, isConnected,
  getState, getStats, subscribe, destroy}`. Zero TikTok-specific logic anywhere in either
  file — confirmed by construction (payload is always treated as opaque). Bounded, cancellable
  reconnect backoff is opt-in per instance (`options.reconnect = {enabled, baseDelayMs,
  maxDelayMs, maxAttempts}`, disabled by default), implemented with a single stored
  `setTimeout` handle cleared on `disconnect()`/`destroy()` — the one legitimate timer in this
  module, unlike the Runtime pipeline which has none at all.
  `recognition-adapter-demo.html` registers ONE generic "demo-fake-provider" (zero
  platform-specific logic — the only provider-specific code lives in the demo page's own
  script, not in `recognition-adapter.js`) and demonstrates the intended Phase 4 integration
  pattern: raw provider event → adapter envelope → demo-only translation into a
  NormalizedEvent → `window.VyraRecognitionRuntime.push(...)`. **Verified this session**:
  16 new automated cases (`Adapter 1-16`) — connection lifecycle, duplicate connect/
  disconnect, malformed provider events, subscriber error isolation, bounded reconnect with
  successful re-connection, cancellable reconnect, async provider connect failure, synchronous
  provider connect() that throws, destroy idempotency/permanence, and a structural boundary
  check proving a raw adapter envelope is never itself acceptable as a NormalizedEvent (a
  caller must always normalize it first). 262/262 total cases pass (Node + browser), zero
  console errors. Manual demo pass confirmed: connect → emit join → normalize → Runtime push
  (`queued`) → tick → presentation starts → Card renders ("David Yakoop joined the live") →
  tick-to-end → clean completion; malformed event rejected without crash; unexpected
  disconnect handled cleanly with no auto-reconnect (demo's reconnect policy left disabled).
- **Phase 4 — Premium Widget Design System (re-prioritized, this pass)**: done. Built
  `premium-widget-core.js` (lifecycle: mount/show/hide/update/preview/setPerformanceMode/
  destroy/getState/subscribe), `premium-widget-tokens.css` (shared tokens + all 4
  family/tier CSS blocks), `premium-widget-assets.js` (image sanitization, initials,
  hand-authored inline SVG glyphs), `premium-widget-demo.html`, and
  `docs/PREMIUM_WIDGET_SPEC.md` (written before the implementation, per the user's
  instruction — every constant in the CSS/JS traces back to a value named in the spec). Four
  visually distinct families built: Crystal Halo, Royal Crown, Legendary Portal, Elite
  Minimal — verified genuinely different silhouettes (not recolored rectangles) by direct
  bounding-box measurement, not just class names. Separate, additive system from
  `recognition-card.js`/`recognition-card.css` — zero dependency either direction, different
  root z-index band (999998 vs. Recognition Card's 999999). See `VYRA_ARCHITECTURE.md` §10
  for the full architectural writeup.
  **Verified this session** (see "Manual visual verification" below for the full breakdown):
  mount/show/hide/replay lifecycle across all 4 families and all 3 tiers; missing-avatar and
  missing-gift-image fallback (initials / SVG glyph, never a broken `<img>`); long name
  ellipsis truncation; emoji and non-Latin (Japanese/Arabic) name rendering; 4 families shown
  simultaneously side-by-side (flex-wrap layout, no extra code needed); low-performance mode
  (particles/glow hidden); forced reduced-motion (all transitions collapse to 1ms); a 100x
  rapid-replay stress test leaving zero leaked DOM nodes/instances afterward; zero console
  errors throughout. Geometry-verified at exactly 1080×1920 (portrait), 1920×1080 (landscape),
  and 1080×1080 (square) via `getBoundingClientRect()`: every family stayed within the
  viewport and within the documented safe zone at every resolution, every avatar frame
  computed `border-radius: 50%` (circular), and bounding-box dimensions differed meaningfully
  per family (e.g. at 1080×1920 legendary tier: Crystal Halo 313×105, Royal Crown 359×132,
  Legendary Portal 313×233 — the tallest, ~12% of viewport height as the spec predicted —
  Elite Minimal 276×63 — the slimmest), confirming distinct silhouettes, not just distinct
  colors.
  **Verification gap, disclosed**: automated pixel screenshots
  (`computer{action:"screenshot"}`/`zoom`) timed out consistently in this session's
  environment regardless of viewport size — a known recurring tool issue in this session, not
  specific to this feature. Geometry/computed-style inspection substituted for pixel review
  (see above); a genuine pixel-level visual pass is still recommended once screenshot tooling
  is available, flagged in `VYRA_ARCHITECTURE.md` §10.

- **Phase 4 refinement pass (2026-07-22, same day)**: the initial 4 families shared generic
  enter/exit transitions (only Legendary Portal had a distinct animation). Per stricter review,
  `premium-widget-tokens.css` was extended with a genuinely distinct animation LANGUAGE per
  family (different CSS mechanisms, not the same keyframes retimed) — see
  `docs/PREMIUM_WIDGET_SPEC.md` → "Per-family animation language" for the full breakdown:
  Crystal Halo (blur-scale materialize + particle-based "crystal segments" assembling in/
  dispersing out + breathing glow hold), Royal Crown (rise-and-lock frame + weighted crown
  "thud" landing + one-shot gold sweep hold + clean vertical retract exit), Legendary Portal
  (3-stage layered entrance: rings→avatar→text, each independently delayed + energy-mote/
  ring-pulse hold + portal-closes-after-composition exit), Elite Minimal (`clip-path` wipe
  entrance — a fundamentally different mechanism from the other three, zero transform/blur/
  keyframes — deliberately static hold, compact slide exit). `premium-widget-core.js` was
  **not** modified — every family difference is pure CSS reacting to the same 4 phase classes
  the JS already toggled. Reduced-motion overrides were extended to cover the new per-family
  anticipation-phase states (added at end of stylesheet to win the cascade over the
  lower-specificity generic reset).
  **Verified**: zero console errors across ~400 total show/hide cycles (100 per family, direct
  API); each family's immediate (synchronous, throttle-immune) anticipation-phase state
  confirmed distinct (Crystal Halo: `scale(1.08) blur(10px)`; Royal Crown: `translateY(46px)`,
  no blur; Legendary Portal: `scale(.92) translateY(9.2px) blur(4px)`; Elite Minimal:
  `clip-path: inset(0 100% 0 0 round 999px)`, no transform/blur — four distinct starting
  states, confirming genuinely different mechanisms); one full real-time lifecycle (Crystal
  Halo, sampled every ~400ms over 20 real seconds) confirmed opacity correctly reaches and
  holds at 1 through reveal→settled, phases transition correctly, DOM is cleanly removed after
  exit; destroy()/mount() re-cycle confirmed safe; long-name (46-char + emoji) confirmed to
  render its full text via `textContent` with `text-overflow:ellipsis` while the widget's own
  bounding-box width stayed fixed at its family's silhouette width (260px for Elite Minimal) —
  "long names must not change the widget silhouette" confirmed, not just assumed; missing
  avatar/gift fallback re-confirmed unaffected by the animation changes across all 4 families;
  root background confirmed `rgba(0,0,0,0)` (transparent, browser-source-ready).
  **Verification methodology note**: this session's browser environment exhibits significant,
  variable (~2×-10×) `setTimeout` throttling on the automation tab, discovered mid-verification
  when early multi-step polling checks showed implausible results (opacity apparently stuck at
  0 well past a widget's `enterMs`) — root-caused via a continuous single-script timeline
  (avoids inter-call round-trip gaps) proving the CSS was correct all along and the earlier
  readings were a measurement artifact, not a defect. Documented in
  `docs/PREMIUM_WIDGET_SPEC.md` so a future session doesn't waste time rediscovering this.
  **Screenshots**: retried (per explicit instruction) at the exact filenames requested — still
  timed out consistently, confirmed unrelated to this pass's CSS changes (the tool already
  failed identically before these changes existed). No screenshot files were created —
  fabricating placeholder images was rejected as dishonest; this gap remains disclosed rather
  than papered over.
  Committed separately from the Phase 4 foundation commit, per instruction — see commit list.
- **Phase 5 — Premium Gift Widget**: done. Built `premium-gift-widget.js`
  (`window.VyraPremiumGiftWidget = {mount, show, hide, update, complete, skip, clear, destroy,
  getState, getStats, subscribe}`), `premium-gift-widget-demo.html`, and
  `docs/PREMIUM_GIFT_WIDGET_SPEC.md`. No new CSS file — reuses `premium-widget-tokens.css`
  entirely (no gift-specific styling was needed). This module never renders DOM itself; it
  owns a priority queue (small=10/medium=20/large=30/legendary=40 ordinal, capped at 20,
  replace-lowest-if-better when full) and calls `window.VyraPremiumWidget.show/hide/update`
  (Phase 4) to render whichever presentation is active. **Documented integration decision**:
  gift events do NOT flow through `window.VyraRecognitionRuntime.push()` — reasoning fully
  written up in `docs/PREMIUM_GIFT_WIDGET_SPEC.md` "Integration decision" (short version:
  avoids any risk to the already-passing 262/262 Recognition Engine suite; gift-streak merge
  semantics don't fit Recognition Merge's generic mechanism anyway). `recognition-runtime.js`
  and `recognition-card.js` were **not modified** — join/follow/share/like recognition is
  completely unaffected.
  **Verified this session** (browser, `premium-gift-widget-demo.html`): tier→family mapping
  confirmed correct via isolated checks (small→Elite Minimal, medium→Crystal Halo,
  large→Royal Crown at legendary size — 390px width, legendary→Legendary Portal); full
  priority-preemption lifecycle confirmed end-to-end (medium shown → small queued → legendary
  preempts medium (medium marked skipped) → legendary auto-completes on timeout → queued small
  automatically becomes active → small auto-completes → state cleanly drains to
  `active:null, queueLength:0`); streak update confirmed to update the **same** underlying
  widget instance in place (`repeatCount` 1→5, badge text `"×5 · 2,500 coins"`) without any
  phase-class change (proving no re-entry animation); malformed model (`tier:
  'not-a-real-tier'`) rejected with a clear reason, no throw; missing-avatar and
  missing-gift-image fallbacks confirmed present via `.vyra-pw-avatar-fallback`/
  `.vyra-pw-gift-fallback` classes (an initial check briefly hit a stale-element query
  artifact — same category of issue as Phase 4's throttling findings, resolved by re-testing
  in isolation); long name (46-char + emoji) confirmed `text-overflow:ellipsis` with the
  family's fixed width preserved; 500-event mixed-tier stress test processed in **2ms**
  synchronously with zero page freeze, zero console errors, `dropped:454` (queue-cap policy
  correctly enforced), and the system fully drained to a clean idle state within seconds after
  (`active:null, queueLength:0, widgetDomCount:0`); subscriber error isolation confirmed (a
  throwing subscriber does not stop `show()` or block a second, working subscriber);
  `destroy()` confirmed idempotent (called twice, no throw) and non-permanent
  (`mount()`/`show()` work immediately after). Node load-check: `premium-gift-widget.js`
  loads cleanly alongside `premium-widget-assets.js`/`premium-widget-core.js` with the exact
  11-method API surface.
- **Phase 6 — Top Gifter Widget**: not started.
- **Phase 7 — MVP Reveal Widget**: not started.
- **Phase 8 — Natural Like Fountain**: not started.
- **Phase 9 — Match Widgets (X2/X3/Glove/Booster)**: not started.
- **Phase 10 — Premium Widget Overlay Integration**: not started.
- **Phase 11 — TikTok LIVE Adapter** (formerly Phase 4 before re-prioritization): not
  started. The **transport** already exists and works (`tiktok-bridge/bridge.js` →
  `tiktok-live-connector` → `server.ps1` → `live-client.js`); the Phase 3 generic adapter
  contract is ready for a `tiktok-live-adapter.js` provider registration to build on whenever
  this phase starts.
- **Phase 12 — OBS and TikTok LIVE Studio Validation**: not started.
- Billing/analytics/campaigns/AI/account/workspace/general-SaaS-expansion phases: explicitly
  **deferred** per the user's 2026-07-22 instruction, not started, not currently in scope —
  see `VYRA_MASTER_ROADMAP.md`'s "Deferred" section for their preserved acceptance criteria.

## Failing tests

None. `recognition-verify.js` (Recognition Engine only — the Premium Widget system has no
automated test harness yet, see "Known gaps" below) still reports 262/262 in both Node and
browser, unchanged by this pass since no `recognition-*.js` file was touched. One
test-authoring bug was found and fixed during Phase 3 (not an adapter defect, see prior
entries in git history) — not relevant to this pass.

## Known gaps for the Premium Widget system

- **No automated test harness yet** (unlike the Recognition Engine's 262-case
  `recognition-verify.js`). Everything verified this pass was manual (DOM/console/geometry
  inspection in the browser). Adding a Node+browser test harness for
  `premium-widget-core.js` (mirroring the Recognition Engine's `runCase`/thunk pattern) is a
  reasonable candidate for early in Phase 5, once there's real event-driven usage to test
  against, rather than adding tests against the foundation in isolation.
- **No pixel-level screenshot verification** — see the disclosed gap above.

## Baseline audit findings (Phase 0 — recorded, not fixed, per audit rule "record first")

Found via targeted `grep` across the repository (not an exhaustive line-by-line read of every
file — flagged as a methodology limit):

| Finding | Where | Note |
|---|---|---|
| `setInterval` usage | `media.js`, `app.js`, `action-options.js`, `state-backup.js`, `live-leaderboard.js`, `action-event-advanced.js`, `action-scenes.js` | Legacy widget/UI polling timers — pre-existing, out of scope for the Recognition/VFX rules (those explicitly forbid *their own* hidden timers, not the whole app). Not yet individually audited for cleanup-on-teardown. |
| `requestAnimationFrame` usage | `media.js`, `vfx-ticker.js`, `vfx-fountain-demo.js`, `action-options.js`, `chatbot-overlay.js`, `action-runtime.js`, vendored `gsap.min.js`/`pixi.min.js` | `vfx-ticker.js` is the one confirmed, intentional single owner for the VFX system (hardened in M2 pass). The others are legacy UI code, not yet individually audited. |
| `recognition-*.js` mentions of `setInterval`/`requestAnimationFrame` | `recognition-runtime.js`, `recognition-controller.js`, `recognition-queue.js` | **False positives** — confirmed by direct read: these are code *comments* documenting the "no hidden timers" rule, not actual timer calls. Recognition pipeline is clean. |
| Raw `.innerHTML =` assignment | 22 files, incl. `media.js`, `extras.js`, `action-event.js`, `studio.js`, most widget/feature files | Established, repo-wide rendering convention (template-literal HTML strings). Several of these interpolate user-influenced strings (usernames, gift names, chat text) without escaping — a real latent XSS surface in the **legacy widget layer**. Contrast: `recognition-card.js` (the new pipeline) uses `textContent` exclusively for untrusted text and a dedicated `sanitizeImageUrl()` for all external images — already meets the roadmap's security bar. Full remediation of the legacy layer is out of scope for Phase 0 and should be scheduled explicitly (candidate: Phase 19 security review, or sooner if a specific widget is touched). |
| `TODO`/`FIXME`/`XXX` comments | `wishlist.js`, `gifts-manifest.js` | Only 2 files, low volume — not investigated further this pass; low priority. |
| `addEventListener`/`removeEventListener` balance | 38 `addEventListener` occurrences across 18 files vs. only 5 `removeEventListener` occurrences across 3 files (2 of which are vendored `pixi.min.js`/`gsap.min.js`) | Imbalance is expected for one-time, page-lifetime listeners (e.g. top-level nav bindings that live as long as the SPA does) but is a real risk for anything bound/unbound per-widget-instance or per-modal-open. Not yet audited per-file for actual leaks — flagged for the Phase 18 performance audit (DOM node accumulation / event subscription cleanup checks) rather than guessed at here. |
| No root `package.json` | repository root | Confirmed: this is a build-free static app. `electron-app/` and `tiktok-bridge/` are the only two real Node projects, each self-contained with their own `package.json`. Any future lint/test tooling (Phase 22's "run lint" step) needs a real decision on where that config lives — none exists today. |
| No auth on any `/api/*` endpoint in `server.ps1` | `server.ps1` | By design for a local single-user dev server; a real gap relative to the SaaS/multi-tenant vision in later roadmap phases — see the architecture conflict note in `VYRA_ARCHITECTURE.md` §9. |
| `overlay.html` is a bare redirect | `overlay.html` | `location.replace('studio.html?overlay=1')` — no overlay ID, no access token, no signed public token exists yet. Phase 7 (browser-source delivery) starts from zero here, not from a partial implementation. |
| TikTok connection method already exists | `tiktok-bridge/bridge.js` + `server.ps1` + `live-client.js` | Uses the unofficial `tiktok-live-connector` npm package in a separate local Node process, forwarding into the same `/api/events` endpoint the in-app demo button uses. Phase 4 must build on this transport, not invent a new one (per working rule #2/#18) — recorded here so it is not rediscovered/reinvented later. |

No blocking correctness bugs were found in the Recognition Engine or VFX Engine during this
audit pass — both were already hardened/verified in prior session work referenced above.

## Current blockers

None for Phases 4-12 (all buildable within the current local-first architecture, and none
require the deferred billing/analytics/account/SaaS work). The local-first-vs-SaaS product
decision (see `VYRA_ARCHITECTURE.md` §9) remains open but is now irrelevant to the near-term
roadmap entirely (Account/Workspace is in the explicitly deferred section).

## Exact next action

**Bygg `stack` · "Mottagandet"** — koreografi nummer två på `fan-fas.js`. Se checkpoint 32 överst
för formen (fall → pop → stigning), vilka keyframes som ska återanvändas och varför klockan byts
ut i stället för att skrivas om. Vänta tills PR #208 är mergad; `fan-fas.js` och vakterna F1–F3
kommer därifrån.

Avsnittet nedan tillhör den äldre roadmapen och är inte nästa steg.

### (historik) Phase 6 — Top Gifter Widget: session-based gift ranking display (configurable time
window, total coins, total gifts, streak info, profile+gift imagery as one composition, no
requirement to show the gift name), built on the Phase 4 visual families, with its own
ranking engine **separate from Card Mapper** (per the original roadmap prompt). Consider
whether it should also be separate from `premium-gift-widget.js`'s presentation queue (likely
yes — Top Gifter is a **persistent** display, not a transient preempt-able presentation like
Phase 5's gifts) or share only the underlying `window.VyraPremiumWidget` render layer. Does
not touch `recognition-card.js`/`media.js`/`premium-gift-widget.js`. Commit as
`feat(widgets): add top gifter widget`.
