---
name: video-syn
description: Se en video - gor om en videofil eller en inspelning av en VYRA-sida (studio, overlay, widget) till kontaktark, nyckelrutor och en rapport om rorelse, frysningar, hack, svarta partier och ljud. Anvand nar en agent ska granska en animation, en VFX-effekt, en overlay i rorelse, ett klipp anvandaren skickat eller nar nagot "hackar", "fryser" eller "blinkar".
---

# Videosyn

En agent kan läsa bilder men inte spela upp video. `scripts/video-syn.js` översätter en video
till det agenten faktiskt kan granska:

| vad | fil | svarar på |
|---|---|---|
| kontaktark | `kontaktark.png` | hela förloppet på en bild, med tidsstämpel i varje ruta |
| nyckelrutor | `rutor/nyckel-*.png` | de ögonblick där bilden ändras mest, i full storlek |
| rapport | `rapport.md`, `rapport.json` | flyt, hack, frysningar, svarta partier, tappade rutor, fps, ljud |

## Gör så här

1. **Skaffa videon.**
   - Användaren har skickat ett klipp → analysera filen:
     ```bash
     node scripts/video-syn.js <fil.mp4|webm|mov>
     ```
   - Du vill se något du har byggt i rörelse → spela in sidan i Chromium:
     ```bash
     node scripts/video-syn.js --spela-in "studio.html?overlay=1" --sekunder 6
     ```
     Sökvägar i repot serveras över http från repotroten, som i browserproven. En full URL
     fungerar också. Hittas ingen Chromium: sätt `VYRA_CHROMIUM` till binären
     (i molnmiljön: `/opt/pw-browsers/chromium-1243/real/chrome-linux64/chrome`).
     Rotpaketen måste vara installerade (`npm ci`), annars saknas `playwright-core`.
2. **Läs `rapport.md` först.** Iakttagelserna överst är det viktigaste.
3. **Titta på `kontaktark.png` med Read.** Det visar vad som händer och när.
4. **Titta på nyckelrutorna** där rapporten eller kontaktarket pekar på något.
5. **Behöver du fler rutor i ett kort parti:** kör igen med fler `--rutor` (max 48), eller
   klipp ut partiet först:
   `ffmpeg -ss 2.0 -t 1.0 -i in.mp4 parti.mp4`.

Resultatet hamnar i `video-syn-ut/<namn>/` (ignoreras av git) eller i katalogen du anger med `--ut`.

## Läs siffrorna rätt

- **Stillbilder visar inte flyt.** Om något hackar ser du det inte på rutorna. Det står i
  `hackAndel` och `effektivFps`. En effektiv fps på 10 i en 30 fps-video betyder att animationen
  bara ritar var tredje ruta.
- **"Fryser" är inte alltid fel.** En studiovy där inget händer fryser per definition. Det är
  ett fel först när något *skulle* röra sig: en effekt som stannar, en räknare som hänger.
- **Inspelningens egen bildfrekvens är inte webbläsarens.** Inspelningen tar rutor ur Chromiums
  skärmström och kan tappa rutor under last. Ser du `tappadeGlapp` i en inspelning, mät FPS i sidan själv
  (VFX-motorns debug-overlay, `vyra-prestanda`) innan du kallar det ett fel i koden.
- **Alfa i en fil:** genomskinliga partier ritas på ett grått rutmönster, och halvgenomskinliga
  (glöd, skuggor, intoningar) blandas med det. Analysen ser samma sak: rörelse och svarta partier
  mäts på det betraktaren ser, inte på den svarta RGB:n under alfa 0. En overlay som syns svart i
  kontaktarket är alltså verkligen svart.
- **Alfa i en inspelning:** webbläsarens inspelning har ingen alfakanal. Är sidan genomskinlig
  (overlayen) läggs rutmönstret bakom den, och rapporten säger det. En sida med egen bakgrund
  (studion) spelas in som den ser ut.
- **Små widgetar räknas som rörelse.** Rörelse mäts både som medelförändring och som andel
  ändrade pixlar, så en liten alert som rör sig över en stor overlay räknas inte som stilla.
- **Konsolfel** under inspelningen listas i rapporten. `http 404: /api/...` är väntat när ingen
  backend kör. Andra fel är det inte.

## Säg vad du inte kan se

Rapportera bara det rutorna och siffrorna visar. Ett mjukt flöde, rätt känsla i en easing,
ljudets synk mot bilden och hur något upplevs i en riktig TikTok LIVE går inte att avgöra
härifrån. Säg det rakt ut och be användaren titta, eller hänvisa till `docs/live-verifiering.md`.

## Prov

```bash
node --test tests/video-syn.test.js
```
Provet tillverkar egna videor med kända fel (hack, frysning, svart parti, tyst ljud,
genomskinlighet) och kontrollerar att rapporten hittar just dem, och att en jämn video inte larmar.
