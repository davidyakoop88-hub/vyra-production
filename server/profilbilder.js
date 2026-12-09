'use strict';
// EGNA KOPIOR AV GIVARNAS PROFILBILDER (David 2026-12-09: "vart e profilbilderna?").
//
// TikTok skickar en länk till profilbilden med varje gåva. Länken är signerad och slutar gälla efter
// några dagar. VYRA sparade bara länken, så topplistan "sedan start" visade en tom ruta för varje
// givare som inte gett något på ett tag — alltså för just de största och äldsta givarna.
//
// Nu hämtas bilden medan länken fortfarande gäller och sparas i Postgres (tabellen profilbilder).
// Listorna pekar på /api/profilbild/<givarens id>, som serverar kopian. En givare som dyker upp igen
// får en färsk kopia, högst en gång per FARSK_MS.
//
// Skydd, eftersom adressen kommer utifrån:
//   · bara https och bara TikToks bildvärdar (VARDAR) — ingen begäran mot interna adresser
//   · ingen omdirigering följs
//   · högst MAX_BYTE, och innehållet måste vara en riktig bild (sniffType läser de första byten)
//   · tidsgräns TIDSGRANS_MS och högst SAMTIDIGA hämtningar samtidigt
// Inget här får fälla en sändning: fanga() väntas aldrig in och sväljer sina egna fel.

const { sniffType } = require('./media-storage');

const VARDAR = ['tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokcdn-eu.com', 'ibyteimg.com', 'byteimg.com', 'muscdn.com'];
const MAX_BYTE = 512 * 1024;
const TIDSGRANS_MS = 6000;
const FARSK_MS = 3 * 24 * 3600 * 1000;
const SAMTIDIGA = 4;
const MINNE = 5000;
const BILDTYPER = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function tillatenAdress(url) {
  let u;
  try { u = new URL(String(url || '')); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return false;
  const host = u.hostname.toLowerCase();
  return VARDAR.some(v => host === v || host.endsWith('.' + v));
}

function giltigtId(id) { return typeof id === 'string' && id.length > 0 && id.length <= 80 && !/[\u0000-\u001f]/.test(id); }

function createProfilbilder(pool, options = {}) {
  const log = options.log || (() => {});
  const hamtaUrl = options.fetch || ((url, o) => fetch(url, o));
  const nu = options.nu || (() => Date.now());
  // Vilka givare den här processen nyss kontrollerat: annars blev varje gåva en databasfråga.
  const sett = new Map();
  let pagar = 0;

  async function hamtaBild(url) {
    const svar = await hamtaUrl(url, { redirect: 'error', signal: AbortSignal.timeout(TIDSGRANS_MS), headers: { accept: 'image/*' } });
    if (!svar.ok) throw new Error('status ' + svar.status);
    const angiven = Number(svar.headers.get('content-length'));
    if (angiven > MAX_BYTE) throw new Error('för stor');
    const bitar = []; let antal = 0;
    for await (const bit of svar.body) {
      antal += bit.length;
      if (antal > MAX_BYTE) throw new Error('för stor');
      bitar.push(Buffer.from(bit));
    }
    const bild = Buffer.concat(bitar), mime = sniffType(bild);
    if (!BILDTYPER.has(mime)) throw new Error('inte en bild');
    return { bild, mime };
  }

  // Anropas för varje gåva som räknats (inte för dubbletter). Väntas aldrig in.
  async function fanga(viewerId, url) {
    try {
      if (!giltigtId(viewerId) || !tillatenAdress(url)) return false;
      const t = nu(), senast = sett.get(viewerId);
      if (senast && t - senast < FARSK_MS) return false;
      if (pagar >= SAMTIDIGA) return false;          // nästa gåva från samma givare försöker igen
      sett.delete(viewerId); sett.set(viewerId, t);
      if (sett.size > MINNE) sett.delete(sett.keys().next().value);
      pagar++;
      try {
        const rad = await pool.query('SELECT hamtad FROM profilbilder WHERE viewer_id=$1', [viewerId]);
        const hamtad = rad.rows[0] && new Date(rad.rows[0].hamtad).getTime();
        if (hamtad && t - hamtad < FARSK_MS) return false;
        let hamtat;
        try { hamtat = await hamtaBild(url); }
        catch (error) {
          // Nytt försök tidigast om tio minuter, inte vid varje gåva i en lång rad.
          sett.set(viewerId, t - FARSK_MS + 10 * 60 * 1000);
          throw error;
        }
        const { bild, mime } = hamtat;
        await pool.query(
          `INSERT INTO profilbilder (viewer_id, bild, mime, hamtad) VALUES ($1,$2,$3,now())
           ON CONFLICT (viewer_id) DO UPDATE SET bild=EXCLUDED.bild, mime=EXCLUDED.mime, hamtad=now()`,
          [viewerId, bild, mime]);
        return true;
      } finally { pagar--; }
    } catch (error) {
      // En misslyckad hämtning försöks igen vid en senare gåva från samma givare.
      log('profilbild kunde inte sparas', error && error.message);
      return false;
    }
  }

  async function lasa(viewerId) {
    if (!giltigtId(viewerId)) return null;
    const rad = await pool.query('SELECT bild, mime, hamtad FROM profilbilder WHERE viewer_id=$1', [viewerId]);
    return rad.rows[0] || null;
  }

  return { fanga, lasa };
}

// Adressen klienten ska använda för en givare som har en sparad kopia.
const profilbildAdress = viewerId => '/api/profilbild/' + encodeURIComponent(String(viewerId));

module.exports = { createProfilbilder, profilbildAdress, tillatenAdress, VARDAR, MAX_BYTE, FARSK_MS };
