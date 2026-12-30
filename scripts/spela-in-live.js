#!/usr/bin/env node
'use strict';
// SPELAR IN EN RIKTIG LIVE SOM APPEN SER DEN (2026-12-30).
//
//   node scripts/spela-in-live.js <TikTok-namn> [--minuter 10] [--katalog <mapp>]
//
// Läser rummet som en vanlig tittare med appens eget TikTok-bibliotek. Skriver aldrig i chatten och skickar inget
// till VYRA. Tittarnas namn, id och kommentarer byts ut innan något når disken (tiktok-bridge/inspelare.js maskera).
// Spela upp filen genom appen med scripts/prova-live.js.
const path = require('path'), { createRequire } = require('module');
const Inspelare = require('../tiktok-bridge/inspelare');

const TYPER = ['GIFT', 'LIKE', 'CHAT', 'MEMBER', 'FOLLOW', 'SHARE', 'SUB_NOTIFY', 'ROOM_USER', 'EMOTE', 'BARRAGE', 'ENVELOPE',
  'LINK_MIC_BATTLE', 'LINK_MIC_ARMIES', 'LINK_MIC_BATTLE_TASK', 'LINK_MIC_BATTLE_ITEM_CARD'];

function ladda() {
  try { return createRequire(path.join(__dirname, '..', 'electron-app', 'package.json'))('tiktok-live-connector'); }
  catch { return require('tiktok-live-connector'); }
}

function version() {
  try { return createRequire(path.join(__dirname, '..', 'electron-app', 'package.json'))('tiktok-live-connector/package.json').version; }
  catch { return 'okand'; }
}

async function spelaIn({ namn, minuter = 10, katalog, bibliotek = ladda(), logg = console.log, maxByte = 100 * 1024 * 1024 }) {
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = bibliotek;
  const inspelare = Inspelare.skapa({ pa: true, katalog, anvandare: namn, typer: null, logg, maxByte });
  inspelare.metarad({ bibliotek: version(), anvandarhash: Inspelare.hash(namn) });   // utan den nekar maskeringsvakt.test.js filen
  const antal = {};
  const c = new TikTokLiveConnection(namn, {});
  let klar;
  const slut = new Promise(r => { klar = r; });
  for (const typ of TYPER) if (WebcastEvent[typ]) c.on(WebcastEvent[typ], data => {
    antal[typ] = (antal[typ] || 0) + 1;
    inspelare.raa(typ, data);
  });
  c.on(WebcastEvent.STREAM_END, () => klar('sändningen tog slut'));
  c.on(ControlEvent.DISCONNECTED, () => klar('TikTok kopplade från'));
  c.on(ControlEvent.ERROR, () => {});
  await c.connect();
  const timer = setTimeout(() => klar('tiden är ute'), minuter * 60000);
  const skal = await slut;
  clearTimeout(timer);
  await Promise.resolve().then(() => c.disconnect?.()).catch(() => {});
  const fil = inspelare.vag;
  await inspelare.stang();
  return { fil, antal, skal };
}

module.exports = { spelaIn, TYPER };

if (require.main === module) {
  const arg = process.argv.slice(2), namn = String(arg.find(a => !a.startsWith('--')) || '').replace(/^@/, '');
  const flagga = (n, s) => { const i = arg.indexOf('--' + n); return i >= 0 && arg[i + 1] ? arg[i + 1] : s; };
  if (!/^[a-z0-9._]{2,24}$/i.test(namn)) { console.error('Skriv TikTok-namnet: node scripts/spela-in-live.js <namn> [--minuter 10]'); process.exit(2); }
  spelaIn({ namn, minuter: Number(flagga('minuter', 10)) || 10, katalog: path.resolve(flagga('katalog', path.join(__dirname, '..', 'tiktok-bridge', 'inspelningar'))) })
    .then(r => { console.log(`Klart, ${r.skal}: ${r.fil || 'inget kom'}\n${JSON.stringify(r.antal)}`); process.exit(0); })
    .catch(e => { console.error('Det gick inte att ansluta:', e.message); process.exit(1); });
}
