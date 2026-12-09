# Arenans figurer

Fem människor byggda med MakeHuman via MPFB 2.0.18 i Blender 4.5, headless, av `bygg-figurer.py` i den här mappen.

| fil | roll | kläder |
|---|---|---|
| `hjalte.glb` | hjälten | kostym, svarta skor |
| `lopare.glb` | Löpare | t-shirt och jeans, hästsvans |
| `krigare.glb` | Krigare | grön jacka, jeans, kängor |
| `jatte.glb` | Jätte | snickarbyxor |
| `titan.glb` | Titan | randig skjorta, hatt |

Alla tillgångar (kropp, hud, ögon, bryn, hår, kläder, skor) kommer ur MakeHumans systemtillgångar, som är CC0. Skelettet
är MPFB:s `game_engine` (53 ben). Texturerna är nerskalade till 512 px och sparade som WEBP, så att hår och fransar
behåller sin alfa.

Bygga om:

1. Packa upp Blender 4.5 (portabel) och lägg MPFB:s `src/mpfb` i `portable/extensions/user_default/mpfb`.
2. Lägg systemtillgångarna (`makehuman_system_assets_cc0.zip`) i `portable/extensions/.user/user_default/mpfb/data`.
3. `blender.exe -b --factory-startup -noaudio --python bygg-figurer.py -- <utmapp> [namn …]`

`arenan.js` laddar filerna och styr skelettet från dockans leder. `tests/arenan.test.js` kontrollerar att varje fil har
de styrda benen, att texturerna är WEBP och att storleken håller sig under taket.

## Rörelser: riktiga rörelseinspelningar

Jabben, det raka slaget, vakten, gången, löpningen, Jättens hugg, fallet och uppresningen kommer ur CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), i
Bruce Hahnes BVH-konvertering (hämtad från github.com/una-dinosauria/cmu-mocap). CMU: "This data is free for use in
research and commercial projects worldwide"; konverteringen lägger inga ytterligare villkor. The data used in this
project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

| attack | klipp | kontakt |
|---|---|---|
| jabb | `14_01.bvh` (boxning) | 41,22 s, vänster hand, vänster fot fram (bakre armen i dockans gard) |
| rakt slag | `14_01.bvh` (boxning) | 27,70 s, höger hand ur samma gard |
| vakt (loop, alla figurer) | `14_01.bvh` (boxning) | 28,15–29,17 s, vänstergard mellan två slag; sista 0,25 s tonas in i början |
| vakt2–vakt4 (loopar) | `14_01.bvh`, `13_17.bvh` (boxning, två boxare) | 35,84–36,74 s, 44,99–45,89 s och 25,38–26,31 s; varje figur blandar två vakter i egen takt och med egen hållning |
| gång (loop) | `82_11.bvh` (normal gång) | en hel cykel 2,73–3,97 s, 1,04 m/s i dockans skala |
| jogg (loop) | `16_35.bvh` (jogg) | en hel cykel, 3,1 m/s |
| löpning (loop) | `09_01.bvh` (löpning) | en hel cykel, 3,7 m/s |
| hugg (Jätte, Titan) | `79_01.bvh` (vedhuggning) | 0,45–1,50 s: lyftet till toppen 0,90 s, kontakt 1,08 s |
| fall (hjälten, utmanarnas död) | `90_18.bvh` (RugPullFall) | 0,55–2,20 s: fötterna sveps undan, faller på rygg |
| resa sig | `140_08.bvh` (upp från rygg) | 1,40–5,60 s, börjar där fallet slutade |

`bygg-rorelser.js` översätter klippen till dockans vinklar, sträcker om tiden så att kontakten ligger på modellens
träffsteg och skriver in resultatet mellan markörerna `<rorelser>` i `arenan.js`:

    node assets/arenan/figurer/bygg-rorelser.js <mapp med BVH-filerna> --skriv

BVH-filerna ligger inte i repot. Gång och löpning väljs efter figurens fart och spelas i den takt som får stegen att täcka marken. Benen räknas ut så att foten står där inspelningens fot står, med dockans benlängder. Fall och uppresning tippar och flyttar hela kroppen. 141_20 (väntande) prövades för viloläget men var för otåligt och är inte med. 90_16 (fall på ansiktet) är en stuntdykning och är inte heller med. Rundsparken är handgjord i `arenan.js`: sparkarna i de nedladdade klippen
(74_03, 74_04, 111_19, 113_13) är framsparkar och fotbollssparkar, där foten går rakt fram i stället för att svepa in
från sidan.
