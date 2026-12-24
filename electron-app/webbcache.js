/*! VYRA — Copyright © 2026 VYRA. Alla rättigheter förbehållna / All rights reserved.
 * Proprietär kod, inte öppen källkod — se LICENSE. Proprietary code, not open source — see LICENSE. */
'use strict';
// SPARAR DET KUNDEN FAKTISKT ANVÄNDER (David 2026-12-22: "folk vill inte ladda en app som är så stort").
//
// Förr låg hela webben som en kopia i appen: 529 MB av 904. Appen hämtade ändå allt från molnet och
// använde kopian bara när molnet inte svarade. Nu sparas varje fil på disk när den hämtats, och den
// sparade filen är reserven. Ligger i userData, så en uppdatering av appen behåller den.
//
// En fil per SÖKVÄG, inte per version: en ny ?v= ersätter den gamla. Innehållet kontrolleras mot sin
// kontrollsumma när det läses, så en avbruten skrivning aldrig serveras. Ingenting här får kasta: en
// trasig cache betyder bara att filen hämtas igen.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TAK = 500 * 1024 * 1024;
const summa = data => crypto.createHash('sha1').update(data).digest('hex');

function skapaWebbcache(katalog, { tak = TAK } = {}) {
  const fil = (p, andelse) => path.join(katalog, summa(p) + andelse);

  async function las(p) {
    try {
      const meta = JSON.parse(await fs.promises.readFile(fil(p, '.json'), 'utf8'));
      const body = await fs.promises.readFile(fil(p, '.bin'));
      if (meta.p !== p || meta.summa !== summa(body)) return null;
      const nu = new Date();
      fs.promises.utimes(fil(p, '.bin'), nu, nu).catch(() => {});   // senast använd, se stada()
      return { type: meta.type, etag: meta.etag, search: meta.search, t: meta.t || 0, klar: !!meta.klar, body };
    } catch { return null; }
  }

  let ordning = Promise.resolve();
  function spara(p, search, { type, etag, body, klar = false }) {
    // I tur och ordning: två skrivningar av samma fil får inte blanda ihop innehåll och uppgifter.
    ordning = ordning.then(async () => {
      await fs.promises.mkdir(katalog, { recursive: true });
      const uppgifter = JSON.stringify({ p, search, type, etag: etag || '', klar, t: Date.now(), summa: summa(body) });
      for (const [andelse, data] of [['.bin', body], ['.json', uppgifter]]) {
        await fs.promises.writeFile(fil(p, andelse) + '.tmp', data);
        await fs.promises.rename(fil(p, andelse) + '.tmp', fil(p, andelse));
      }
    }).catch(() => {});
    return ordning;
  }

  // Håller mappen under taket: det som inte använts på längst tid tas bort först.
  async function stada() {
    try {
      const poster = [];
      for (const namn of await fs.promises.readdir(katalog)) {
        if (!namn.endsWith('.bin')) continue;
        const s = await fs.promises.stat(path.join(katalog, namn));
        poster.push({ namn, t: s.mtimeMs, storlek: s.size });
      }
      let total = poster.reduce((n, x) => n + x.storlek, 0);
      for (const x of poster.sort((a, b) => a.t - b.t)) {
        if (total <= tak) break;
        await fs.promises.rm(path.join(katalog, x.namn), { force: true });
        await fs.promises.rm(path.join(katalog, x.namn.replace(/bin$/, 'json')), { force: true });
        total -= x.storlek;
      }
      return total;
    } catch { return 0; }
  }

  return { las, spara, stada };
}

module.exports = { skapaWebbcache };
