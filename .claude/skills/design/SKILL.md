---
name: design
description: Regler för all frontenddesign i VYRA - hemsidan, studion, paneler, katalogkort och nya vyer. Sidan ska se ut som att en designer gjort den med avsikt, inte som att den är AI-genererad ("vibecodad"). Innehåller listan över AI-spår som aldrig får finnas, hur VYRA:s egna tokens och bilder används, och en granskning med skärmdump och färsk agent innan något kallas klart. Använd INNAN du skriver HTML/CSS för en ny sida, sektion, panel eller komponent, och när någon ber om design, layout, startsida eller "snyggare".
---

# Design utan AI-spår

**Kravet (David, 2026-12-01):** ingen som besöker en VYRA-sida ska kunna märka att den är
vibecodad. Det betyder inte "fler effekter" — AI-genererade sidor känns igen på att de har *för
mycket av det vanliga* och *för lite av det specifika*. En sida ser gjord ut när varje val går att
förklara med VYRA:s innehåll, inte med att det brukar se ut så.

Den här skillen gäller allt som syns: `index.html` och de publika sidorna, studion, paneler,
katalogkort och nya widgets. Overlayn i OBS har egna regler (`vyra-overlay`) men samma smak.

## 1. Innan du skriver en rad

1. **Läs vad som redan finns.** `design-tokens.css` (färger, radier, skuggor), `design-system.css`
   och sidan du ändrar. Ny design ska se ut som *samma produkt*, inte som en ny mall.
2. **Bestäm vad sidan ska få någon att göra** — en sak. Den saken får störst vikt på sidan.
   Allt annat är underordnat, och det ska synas i storlek, kontrast och placering.
3. **Samla det äkta materialet först.** VYRA har riktiga widgetbilder, galleribilder
   (`assets/galleri/`), riktiga gåvor och riktiga skärmar ur studion. Det är det bästa
   designmaterial vi har — en riktig skärmdump slår alltid en ikon eller en illustration.

## 2. AI-spåren — får aldrig finnas

Varje punkt är något som avslöjar en genererad sida. Hittar granskningen en av dem är designen
inte klar.

**Layout**
- Mallordningen hero → tre kort med ikon + rubrik + två rader → "Så funkar det 1-2-3" →
  testimonials → FAQ → CTA-band. Bygg ordningen efter vad *den här* sidan måste säga.
- Rader med exakt tre likadana kort i samma storlek. Olika innehåll får olika vikt och form.
- Allt centrerat. Centrering är ett val för en sak, inte standard för hela sidan.
- Samma luft överallt. Rytm kommer av att en del är tät och en annan får andas.
- Sektioner som alla ser ut som rundade lådor med tunn kant och svag glöd.

**Ytor och effekter**
- Lila→rosa/blå gradient som standardsvar på "premium", och gradient i rubrikens sista ord.
  VYRA:s accentfärger (`--accent-purple`, `--accent-pink`) används för det som ska väcka
  uppmärksamhet — inte som tapet.
- Glassmorphism (`backdrop-filter: blur` på halvgenomskinliga kort) överallt.
- Glödande skuggor och "neon"-ramar på allt. En glöd betyder något bara om resten inte glöder.
- Rutnät, prickmönster eller bokehbubblor i bakgrunden utan anledning.
- Animationer på allt som scrollar in (fade-up på varje block). Rörelse ska visa vad produkten
  gör — en gåva som landar, en topplista som byter plats — inte dekorera.

**Text** (svenska, `tests/sprak-vakt.test.js`)
- Floskler: "Lyft din stream till nästa nivå", "Allt du behöver på ett ställe",
  "Sömlöst", "Kraftfull", "Revolutionerande", "Ta kontroll över…", "Frigör din potential".
- Tre adjektiv i rad. Rubriker som är tomma utan underrubriken.
- Emojis som punkter eller rubrikikoner (🚀 ✨ 🔥 ⚡).
- Engelska mönster översatta rakt av ("Kom igång idag!", "Redo att ta nästa steg?").
- Påhittade siffror och recensioner ("10 000+ nöjda streamers", "★★★★★ — Anna, streamer").
  Finns ingen riktig siffra står det ingen siffra. Detta är också ett ärlighetskrav.
- Skriv som en människa som kan TikTok LIVE: konkret, kort, med riktiga namn på saker
  (gåvan Lion, Fan Level Up, OBS-länken) i stället för kategorier ("engagerande widgets").

**Detaljer**
- Generiska ikonset (Lucide/Heroicons-stil) som ersätter innehåll. En ikon får förtydliga en
  etikett, aldrig stå i stället för en bild av den riktiga saken.
- Typsnittet som "alla" AI-sidor använder i samma vikter överallt. Använd sajtens typsnitt och
  låt rubriker och brödtext skilja sig tydligt i storlek och vikt.
- Pill-knappar och pill-badges på allt. Knappform följer tokens (`--radius-*`).
- Platshållare: lorem ipsum, "Bild här", grå rutor, `example.com`, stockfoto-personer.
- Hovereffekter som lyfter varje kort (`translateY(-4px)` + större skugga) oavsett om det går
  att klicka.

## 3. Vad som gör en sida gjord

- **Riktigt innehåll bär sidan.** Visa widgeten, inte en beskrivning av den. En skärmdump ur
  studion, en riktig gåvoanimation, ett riktigt katalogkort.
- **Tydlig hierarki.** Man ska kunna blunda, öppna ögonen och veta var man ska titta först.
- **Färre element, större beslut.** Ta bort tills det gör ont, sedan en sak till.
- **Asymmetri med avsikt.** Bild och text får väga olika. Ett element får bryta rutnätet om det
  är det viktigaste.
- **Konsekvens via tokens.** Nya värden blir tokens först (`vyra-ui-design`). Hårdkodade färger
  och radier i en ny fil är både skuld och ett AI-spår — de ser ut som "nästan" sajtens färger.
- **Små avsiktliga detaljer** som bara VYRA har: gåvornas riktiga namn, TikTok-språket, en
  siffra som räknar som i en riktig LIVE.
- **Mobil först på riktigt.** De flesta som kommer från TikTok är på telefonen. 16 px marginal,
  ingen horisontell scroll, knappar man träffar med tummen.

## 4. Innan du kallar det klart

1. **Skärmdump i riktig webbläsare**, dator (1440×900) och telefon (`iPhone 14` i Playwright),
   både första skärmen och hela sidan. Titta på bilderna själv — läs dem, gissa inte.
   Rörelse: `node scripts/video-syn.js --spela-in <sida> --sekunder 6` (se `/video-syn`).
2. **Gå igenom listan i avsnitt 2** punkt för punkt mot bilderna. Skriv ner varje träff och rätta.
3. **Färsk blick.** Starta en ny agent som inte sett ditt arbete, ge den BARA skärmdumparna (inte
   koden, inte din motivering) och frågan: *"Ser den här sidan AI-genererad ut? Peka på exakt vad
   som avslöjar det."* Samma princip som `/granska`: den som byggt sidan ser den sämst.
   Rätta det den hittar, eller förklara konkret varför det är ett avsiktligt val.
4. **Domänens tester**: `node scripts/domaner.js test <domän>` för den domän som äger filerna
   (`node scripts/domaner.js agare <fil>`), plus sprakvakten.
5. I PR:en: lägg med skärmdumparna (dator + telefon) och listan över AI-spår du hittade och
   tog bort. Påstå inte att något "ser professionellt ut" — visa bilderna.

## Gränser

- Ändra inte en fungerande sida på eget initiativ för att den bryter mot listan. Notera det och
  fråga — en ändring i taget (CLAUDE.md).
- `studio.js` rörs aldrig direkt, även inte för design (se CLAUDE.md).
- Den här skillen ersätter inte ägarskapet: tokens och gemensam CSS ägs av `vyra-ui-design`,
  widgetutseende av `vyra-widgets`, overlayn av `vyra-overlay`.
