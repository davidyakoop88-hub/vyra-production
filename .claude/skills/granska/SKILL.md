---
name: granska
description: Oberoende granskning av en PR, gren eller diff i VYRA. En FARSK agent - som inte sett forfattarens resonemang - laser koden, kor den, saboterar den med flit for att se om proven marker det, och kontrollerar repots regler. Varje fynd kraver bevis. Anvand nar nagon ber om granskning/review, fore en PR markeras klar, eller med /granska <pr-nummer>.
---

# Granska

Den som skrev koden granskar den sämst: den läser vad den *tänkte* skriva. Den här skillen
låter en annan agent göra granskningen. Den agenten startar utan författarens resonemang och
ska hitta fel, inte bekräfta att koden fungerar.

**Argument:** ett PR-nummer (`/granska 861`), ett grennamn, eller inget (då granskas `HEAD`
mot `origin/main`).

## 1. Karta: den maskinella halvan

```bash
node scripts/granska.js --pr <nr> --json > <scratch>/karta.json
node scripts/granska.js --pr <nr>          # samma sak, läsbart
```

Skriptet hämtar PR:ens head till `origin/pr/<nr>` och tar fram ändrade filer, domäner, prov som
täcker ändringen och repots hårda regler: `studio.js`, hemligheter, `.env`, `.only`/`.skip`,
händelsekontraktet, låsfiler, ägare och domänkartan. Ett **FEL** därifrån är redan ett fynd.

## 2. Arbetskopia: rör aldrig användarens träd

Granskaren ska sabotera koden. Det gör den i en egen kopia:

```bash
git worktree add <scratch>/granska-<nr> origin/pr/<nr>
```

Installera bara de paket som proven behöver (`npm ci` i roten, och i `server/`,
`tiktok-bridge/` eller `electron-app/` om ändringen rör dem). Ta bort kopian efteråt med
`git worktree remove --force <scratch>/granska-<nr>`.

## 3. Starta en färsk granskare

Använd Agent-verktyget (`general-purpose`). Brief:en är det enda granskaren vet, så ge den
**koden och påståendena, inte slutsatserna**:

- arbetskopians sökväg, `bas...topp` och `toppSha`,
- PR:ens titel och beskrivning som **påståenden att pröva**, inte som fakta,
- utdata från steg 1,
- checklistan nedan, ordagrant.

Ge den **inte** din egen bedömning, vad du redan testat eller att du tror att koden fungerar.
En granskare som får författarens slutsats tenderar att bekräfta den.

Är ändringen stor (fler än cirka 600 tillagda rader eller tre domäner) kan du starta en
granskare per domän, parallellt.

### Checklistan (ge den till granskaren)

> Du granskar en ändring i VYRA. Ditt uppdrag är att **hitta fel**. Allt du rapporterar måste
> ha bevis: ett kommando du körde och dess utdata, en skärmbild, eller fil och rad med ett
> konkret exempel (indata X ger Y, borde ge Z). "Ser bra ut" utan bevis räknas inte. Arbeta
> bara i arbetskopian. Läs `CLAUDE.md` där först.
>
> **1. Gör koden det den påstår?** Läs varje ändrad fil. Pröva PR:ens påståenden ett och ett.
> Leta efter logikfel, kantfall (tomt, noll, två samtidiga händelser, saknat fält, mycket
> stort indata, Windows-sökvägar) och det som glömts: syns det i studion men inte i overlayen,
> eller tvärtom? Får en ny scen egen overlay-länk?
>
> **2. Fungerar den på riktigt?** Kör proven i kartan: först `node`-proven, sedan de
> webbläsarprov som täcker ändringen, aldrig hela `test:browser`. Kör domänens prov om de är få.
> Ändringen syns i studio/overlay → starta sidan (en lokal http-server från repotroten, som
> browserproven gör) och ta skärmbilder. Något rör sig → `node scripts/video-syn.js --spela-in
> "<sida>"` och läs rapporten. Nya konsolfel räknas som fynd. Är ändringen ett verktyg eller
> skript → kör det på riktigt indata, inte bara via proven.
>
> **3. Säger proven sanningen?** Välj de 2–4 viktigaste beteendena ändringen lägger till.
> Sabotera koden för vart och ett (ta bort rättningen, vänd ett villkor, returnera tidigt) och
> kör proven. Förblir de gröna är det ett fynd: "provet vaktar inte X". Återställ efter varje
> mutation (`git checkout -- <fil>`) och bekräfta att proven är gröna igen. Leta också efter
> beteenden som inget prov rör, och efter prov som kan hoppas över tyst i CI.
>
> **4. Repots regler** (utöver kartans maskinella kontroll): en dold widget finns kvar i lagret
> men renderas aldrig i overlay-output. Overlayen har transparent bakgrund utan studio-chrome.
> Action skapas före Event, och Event väljer Action och scen. Fältnamn i händelsekontraktet
> ändras aldrig ensidigt. Inga hemligheter i frontendfiler. UI-text på svenska. Nya, flyttade
> och borttagna filer syns i `.claude/domaner.json`. Ändringen bevarar befintliga funktioner.
>
> **5. Det du inte kan avgöra:** skriv det rakt ut i stället för att gissa, till exempel hur en
> animation känns, beteende i en riktig TikTok LIVE eller om det är vad användaren ville ha.
>
> **Svara med:**
> ```
> ## Fynd
> ### 1. <kort rubrik>  [bekräftat | misstänkt]  [allvar: hög | mellan | låg]
> Var: <fil:rad>
> Vad: <vad som är fel>
> Bevis: <kommando + relevant utdata, eller konkret exempel>
> Förslag: <hur det kan rättas, en mening>
> ## Kört
> <varje kommando du körde och om det var grönt/rött>
> ## Mutationer
> <beteende | ändring du gjorde | blev proven röda?>
> ## Kunde inte avgöra
> <lista>
> ```
> Allvarligaste först. Inga fynd är ett giltigt svar, men då ska "Kört" och "Mutationer" visa
> att du verkligen letade.

## 4. Pröva granskarens fynd

Granskaren kan också ha fel. Innan något rapporteras vidare, kör om beviset för varje fynd
märkt **bekräftat** i arbetskopian. Håller beviset inte, stryk fyndet eller märk det
**misstänkt**. Lägg till kartans **FEL** från steg 1 om granskaren missat dem.

## 5. Rapportera

Till användaren, i den här ordningen:
1. **Dom:** redo / redo efter små rättningar / inte redo, med en mening om varför.
2. **Fynd:** allvarligaste först, med bevis och fil:rad.
3. **Vad som kördes** och **vilka mutationer** som gjordes, så att det syns att någon letade.
4. **Kunde inte avgöras:** det användaren själv måste titta på.

Rätta ingenting och kommentera inte på GitHub utan att användaren ber om det. Granskningen
ska visa läget, inte ändra det.
