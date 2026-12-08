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
