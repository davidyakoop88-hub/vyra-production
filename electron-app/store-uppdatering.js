/*! VYRA — Copyright © 2026 VYRA. Alla rättigheter förbehållna / All rights reserved.
 * Proprietär kod, inte öppen källkod — se LICENSE. Proprietary code, not open source — see LICENSE. */
'use strict';
// STORE-APPEN UPPDATERAR SIG SJÄLV VID START (David 2026-12-25: "appen måste uppdatera själv").
//
// Windows byter Store-appar någon gång per dygn, och bara när appen är stängd. Davids egen dator misslyckades
// fem gånger i november med 0x80073D02 (appen är öppen). Här frågar VYRA butiken vid varje start, medan
// startrutan ändå visas, och låter Microsoft Store hämta och installera. Windows stänger VYRA, och
// uppdaterare.exe öppnar den nya versionen (se store-uppdaterare/uppdaterare.cs).
//
// ALDRIG I VÄGEN FÖR STARTEN: inget svar i tid, inget nät eller ett fel betyder att VYRA öppnas som vanligt.
const SVARSTID = 12000;            // butiken svarade på 0,7-4,9 s uppmätt; därefter öppnas VYRA ändå
const STILLA = 90000;              // så länge utan livstecken från hämtningen innan VYRA öppnas ändå
const INSTALLERAR = 5 * 60000;     // Windows byter paketet: kan ta tid på en långsam dator
const NYSS_LIVE = 20 * 60000;      // startas appen om mitt i en sändning ska den upp direkt
const MAX_FORSOK = 2;              // per version och dygn, så ett fel aldrig blir en omstartsslinga
const DYGN = 24 * 3600000;

/**
 * @param starta (args, vidRad) => {klar: Promise<void>, stoppa()}  kör uppdaterare.exe
 * @param las/spara  minnet mellan starterna: {live, version, forsok, tid}
 * @param visa (lage, procent)  texten på startrutan
 * @returns {Promise<string>} varför VYRA ska öppnas. 'klart' = bytt: VYRA ska avslutas om Windows inte redan gjort det.
 */
async function uppdateraVidStart({ starta, las, spara, version, visa = () => {}, log = () => {}, nu = Date.now, tider = {} }) {
  const t = { svarstid: SVARSTID, stilla: STILLA, installerar: INSTALLERAR, ...tider };
  const minne = las() || {};
  if (minne.live && nu() - minne.live >= 0 && nu() - minne.live < NYSS_LIVE) return 'nyss live';
  const sammaVersion = minne.version === version && nu() - (minne.tid || 0) < DYGN;
  const forsok = sammaVersion ? (minne.forsok || 0) : 0;
  if (forsok >= MAX_FORSOK) return 'redan försökt';

  const svar = await kor(starta, ['kolla'], () => t.svarstid);
  log('store-uppdatering: kolla ->', svar.sista || svar.slut);
  if (svar.sista !== 'finns') return svar.sista === 'ingen' ? 'ingen ny' : (svar.sista || svar.slut);

  // Skrivs FÖRE installationen: efteråt lever inte den här processen.
  spara({ ...minne, version, forsok: forsok + 1, tid: nu() });
  visa('hamtar', 0);
  let installerar = false;
  const utfall = await kor(starta, ['installera', 'starta'], () => (installerar ? t.installerar : t.stilla), rad => {
    const m = /^hamtar (\d+)$/.exec(rad);
    if (m) visa('hamtar', Number(m[1]));
    else if (rad === 'installerar') { installerar = true; visa('installerar'); }
    log('store-uppdatering:', rad);
  });
  if (utfall.sista !== 'klart') visa('startar');
  return utfall.sista || utfall.slut;
}

// Kör programmet tills det är klart eller har varit tyst för länge. Kastar aldrig.
function kor(starta, args, maxTyst, vidRad = () => {}) {
  return new Promise(klar => {
    let sista = '', timer, jobb, slut = false;
    const avsluta = varfor => { if (slut) return; slut = true; clearTimeout(timer); klar({ sista, slut: varfor }); };
    const vakta = () => {
      clearTimeout(timer);
      timer = setTimeout(() => { sista = ''; try { jobb.stoppa(); } catch { /* redan borta */ } avsluta('tog för lång tid'); }, maxTyst());
    };
    try {
      jobb = starta(args, rad => { if (slut) return; sista = rad; vidRad(rad); vakta(); });
      vakta();
      jobb.klar.then(() => avsluta('inget svar'), fel => { sista = ''; avsluta('fel ' + (fel && fel.code || '')); });
    } catch (fel) { sista = ''; avsluta('fel ' + (fel && fel.code || '')); }
  });
}

/** Startar den riktiga exe-filen och delar upp utskriften i rader. */
function skapaStartare({ spawn, exe, logg }) {
  return (args, vidRad) => {
    const p = spawn(exe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, VYRA_UPPDATERARE_LOGG: logg } });
    let rest = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => {
      const rader = (rest + d).split(/\r?\n/); rest = rader.pop();
      rader.map(r => r.trim()).filter(Boolean).forEach(vidRad);
    });
    return { klar: new Promise((ok, nej) => { p.on('error', nej); p.on('close', () => ok()); }), stoppa: () => p.kill() };
  };
}

module.exports = { uppdateraVidStart, skapaStartare, NYSS_LIVE, MAX_FORSOK };
