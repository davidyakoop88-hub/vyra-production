'use strict';
// BYGGER STORE-PAKETET — utan att röra NSIS-konfigurationen.
//
// electron-builder läser `build` ur package.json. Ett eget config-FILNAMN
// (electron-builder.config.js) hade TAGIT ÖVER helt och tyst slagit ut hela NSIS-uppsättningen, så
// identiteten matas i stället in som `-c.appx.*`-överskrivningar. De läggs ovanpå package.json:s
// `build`, inte i stället för den.
//
// FORMATET. electron-builder 26 har målet `appx`, som producerar en `.appx`. Partner Center tar
// emot .appx likaväl som .msix — det är samma paketfamilj. Skulle en strikt .msix krävas är det
// `makeappxArgs` som ska ändras, inte den här filen.
//
// UPPDATERAREN. Store-versionen laddar aldrig ner något själv; Microsoft Store gör det. VYRA ber butiken
// om det vid start genom uppdaterare.exe, som byggs här och läggs i resources/. .exe-vägens avstängning
// sitter i main.js på `process.windowsStore` — ett RUNTIME-villkor, inte en byggflagga. Skälet är
// att en byggflagga kan sättas fel eller glömmas, medan process.windowsStore är sant exakt när
// appen kör ur ett Store-paket och falskt annars. `electronUpdaterAware: false` nedan säger samma
// sak till electron-builder.

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const Identitet = require('./store-identitet');
const Uppdaterare = require('./bygg-uppdaterare');

function main() {
  let identitet;
  try {
    identitet = Identitet.krav();
  } catch (fel) {
    // Ett tydligt stopp, inte en stack trace. Den som kör det här ska veta vad som ska hämtas var.
    console.error('\n' + fel.message + '\n');
    process.exit(1);
  }

  const args = [
    '--win', 'appx',
    `-c.appx.identityName=${identitet.identityName}`,
    `-c.appx.publisher=${identitet.publisher}`,
    `-c.appx.publisherDisplayName=${identitet.publisherDisplayName}`,
    // Store sköter uppdateringarna. Se main.js.
    '-c.appx.electronUpdaterAware=false',
    '-c.win.extraResources.from=store-uppdaterare/uppdaterare.exe',
    '-c.win.extraResources.to=uppdaterare.exe'
  ];

  // Identiteten skrivs ALDRIG ut. publisher innehåller organisationens namn och GUID, och en
  // byggloggg är inte rätt ställe för den. Att bygget kom igång räcker som kvittens.
  console.log('Bygger Store-paket med identitet från Partner Center (värdena loggas inte).');

  Uppdaterare.bygg();
  const kor = spawnSync('npx', ['electron-builder', ...args],
    { stdio: 'inherit', shell: process.platform === 'win32' });
  if (kor.status !== 0) process.exit(kor.status === null ? 1 : kor.status);
  // electron-builder varnar bara när en extra fil saknas. Utan den här slutar appen tyst att uppdatera sig.
  if (!fs.existsSync(path.join(__dirname, 'dist2', 'win-unpacked', 'resources', 'uppdaterare.exe'))) {
    console.error('uppdaterare.exe följde inte med i Store-paketet.');
    process.exit(1);
  }
}

if (require.main === module) main();

module.exports = { main };
