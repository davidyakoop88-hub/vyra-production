#!/usr/bin/env bash
# FFMPEG FÖR VIDEOSYNEN I CI — ur Actions-cachen, inte ur Ubuntus spegel varje gång.
#
# Varför ffmpeg alls installeras står i ci.yml vid steget 'Video · ffmpeg'. Den här filen svarar
# på samma fråga som scripts/cjk-typsnitt.sh: varför paketen inte längre hämtas varje körning.
#
# UPPMÄTT 2026-12-01: test-client-webblasare (4) på #861 (körning 46728808072, jobb 142934149866)
# föll med "ffmpeg gick inte att installera på tre försök" innan ett enda prov körts — spegeln
# svarade inte på något av försöken. Sju jobb hämtar ffmpeg i varje körning, så varje stannad spegel
# blir ett rött bygge någonstans.
#
# DÄRFÖR:
#   1. .deb-filerna ligger i Actions-cachen (~/.cache/vyra-ffmpeg). Nyckeln bär löparens avbild
#      (ImageOS + ImageVersion, se ci.yml), så cachen innehåller exakt de paket som saknas på just
#      den avbilden — och en ny avbild får en ny cache i stället för en som inte passar.
#   2. En cacheträff installeras med dpkg -i, INTE apt: apt-get install väljer samma version ur
#      Ubuntus källa i stället för den lokala filen (uppmätt för CJK-typsnittet, samma dag) och går
#      alltså till spegeln ändå. dpkg -i med hela uppsättningen löser beroendena mellan filerna.
#   3. Missar cachen — eller passar den inte — hämtas paketen som förut, med ett tak per försök, och
#      apt lägger dem i cachekatalogen så att nästa körning slipper spegeln.
set -eu

KAT="${VYRA_FFMPEG_KAT:-$HOME/.cache/vyra-ffmpeg}"
mkdir -p "$KAT/partial"

# En stannad spegel bryts efter 30 s och apt försöker själv igen (samma som cjk-typsnitt.sh).
echo 'Acquire::http::Timeout "30"; Acquire::https::Timeout "30"; Acquire::Retries "3";' \
  | sudo tee "${VYRA_APT_CONF:-/etc/apt/apt.conf.d/99vyra-natfel}" > /dev/null

giltig() {
  ls "$KAT"/*.deb > /dev/null 2>&1 || return 1
  for f in "$KAT"/*.deb; do dpkg-deb --info "$f" > /dev/null 2>&1 || return 1; done
}

klar() { ffmpeg -version > /dev/null 2>&1 && ffprobe -version > /dev/null 2>&1; }

if giltig && sudo dpkg -i "$KAT"/*.deb > /dev/null && klar; then
  echo "ffmpeg ur cachen ($(ls "$KAT"/*.deb | wc -l) paket, inget nätverk)"
else
  giltig && echo "::warning::cachen passade inte avbilden — hämtar från spegeln"
  rm -f "$KAT"/*.deb
  for i in 1 2 3; do
    if sudo timeout -k 10 90 apt-get update -qq \
      && sudo timeout -k 10 120 apt-get install -y -qq --no-install-recommends \
           -o Dir::Cache::Archives="$KAT" -o APT::Keep-Downloaded-Packages=true ffmpeg \
      && klar; then break; fi
    [ "$i" = 3 ] && { echo "::error::ffmpeg gick inte att installera på tre försök"; exit 1; }
    echo "::warning::apt stannade eller svarade inte (försök $i av 3) — provar igen"
    sudo dpkg --configure -a || true
    sleep $((i * 10))
  done
  # apt skrev som root: gör filerna sparbara för actions/cache och släng det som inte är paket.
  sudo rm -rf "$KAT/partial" "$KAT/lock"
  sudo chown -R "$(id -u):$(id -g)" "$KAT"
  echo "ffmpeg hämtat ($(ls "$KAT"/*.deb 2> /dev/null | wc -l) paket sparas i cachen)"
fi

ffmpeg -version | head -1
