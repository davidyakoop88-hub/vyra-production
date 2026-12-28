/*! VYRA — Copyright © 2026 VYRA. Alla rättigheter förbehållna / All rights reserved.
 * Proprietär kod, inte öppen källkod — se LICENSE. Proprietary code, not open source — see LICENSE. */
'use strict';
// ÖPPNAR TIKTOK LIVE STUDIO (David 2026-12-28), åt knappen "Till LIVE Studio" i Layout. Programmet startas precis
// som när kunden själv klickar på genvägen; frågar Windows om lov får kunden frågan. Inget i LIVE Studio läses eller ändras.
const fs = require('fs');
const path = require('path');

const NAMN = 'TikTok LIVE Studio';
// Startar inte programmet hinner Windows säga det. Annars väntar svaret inte på kunden (Windows fråga om lov).
const VANTA_MS = 1500;

function hittaLiveStudio(env = process.env, finns = fs.existsSync) {
  const start = rot => rot && path.join(rot, 'Microsoft', 'Windows', 'Start Menu', 'Programs', `${NAMN}.lnk`);
  const program = rot => rot && path.join(rot, NAMN, `${NAMN} Launcher.exe`);
  return [start(env.ProgramData), start(env.APPDATA), program(env.ProgramFiles), program(env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs'))]
    .find(f => f && finns(f)) || '';
}

// oppna = Electrons shell.openPath: svarar med tom text när det gick, annars med felet.
function skapaLiveStudio({ oppna, hitta = hittaLiveStudio, vanta = VANTA_MS, log = () => {} }) {
  return async () => {
    const fil = hitta();
    if (!fil) return false;
    let klocka;
    try {
      const fel = await Promise.race([oppna(fil), new Promise(r => { klocka = setTimeout(() => r(''), vanta); })]);
      if (fel) log('LIVE Studio gick inte att öppna:', fel);
      return !fel;
    } catch (err) { log('LIVE Studio gick inte att öppna:', err.message); return false; } finally { clearTimeout(klocka); }
  };
}

module.exports = { hittaLiveStudio, skapaLiveStudio };
