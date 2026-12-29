/*! VYRA — Copyright © 2026 VYRA. Alla rättigheter förbehållna / All rights reserved.
 * Proprietär kod, inte öppen källkod — se LICENSE. Proprietary code, not open source — see LICENSE. */
'use strict';
// KRYSSET UNDER EN LIVE (David 2026-12-27). OBS hämtar widgetarna från appen (obs-lank.js), så stängs den
// försvinner de ur sändningen. Då frågar appen först. Utan sändning stängs den direkt, som förut.
//
// Aldrig i vägen för datorn eller en uppdatering: stängs Windows av, eller avslutar appen sig själv, frågas inget.
const TEXT = {
  sv: ['Du är live', 'Stänger du VYRA slutar dina widgetar fungera i sändningen.', 'Minimera', 'Stäng ändå'],
  en: ['You are live', 'If you close VYRA, your widgets stop working in the stream.', 'Minimize', 'Close anyway'],
  es: ['Estás en directo', 'Si cierras VYRA, tus widgets dejarán de funcionar en el directo.', 'Minimizar', 'Cerrar igualmente'],
  pt: ['Você está ao vivo', 'Se você fechar o VYRA, seus widgets param de funcionar na live.', 'Minimizar', 'Fechar mesmo assim'],
  de: ['Du bist live', 'Wenn du VYRA schließt, funktionieren deine Widgets im Stream nicht mehr.', 'Minimieren', 'Trotzdem schließen'],
  tr: ['Yayındasın', 'VYRA\'yı kapatırsan widget\'ların yayında çalışmaz.', 'Simge durumuna küçült', 'Yine de kapat'],
  no: ['Du er live', 'Lukker du VYRA, slutter widgetene dine å virke i sendingen.', 'Minimer', 'Lukk likevel'],
  fi: ['Olet livenä', 'Jos suljet VYRAn, widgetisi lakkaavat toimimasta lähetyksessä.', 'Pienennä', 'Sulje silti'],
  el: ['Είσαι live', 'Αν κλείσεις το VYRA, τα widget σου θα σταματήσουν να λειτουργούν στη μετάδοση.', 'Ελαχιστοποίηση', 'Κλείσιμο έτσι κι αλλιώς'],
};
const sprakAv = v => { const s = String(v || '').slice(0, 2).toLowerCase(); return TEXT[s] ? s : 'en'; };

// arLive() är sann när TikTok-händelser kommer in. sprak() ger Studions valda språk (får vara ett löfte).
function vaktaKrysset({ fonster, app, arLive, sprak = () => 'sv', fraga, log = () => {} }) {
  let slapp = false, fragar = false;
  app.on('before-quit', () => { slapp = true; });
  fonster.on('query-session-end', () => { slapp = true; });
  fonster.on('session-end', () => { slapp = true; });
  fonster.on('close', handelse => {
    let live = false; try { live = !!arLive(); } catch { /* hellre stänga än fastna */ }
    if (slapp || !live) return;
    handelse.preventDefault();
    if (fragar) return;
    fragar = true;
    // Studion får aldrig hålla kvar fönstret: svarar den inte om språket på en sekund frågar vi ändå.
    Promise.race([Promise.resolve().then(sprak), new Promise(r => setTimeout(r, 1000))]).catch(() => '')
      .then(s => fraga(TEXT[sprakAv(s || 'sv')]))
      .then(stang => {
        fragar = false; if (fonster.isDestroyed()) return;
        log('krysset under live:', stang ? 'stäng ändå' : 'minimera');
        if (stang) { slapp = true; fonster.close(); } else fonster.minimize();
      }).catch(error => { fragar = false; log('krysset:', error.message); });
  });
}
module.exports = { vaktaKrysset, TEXT };
