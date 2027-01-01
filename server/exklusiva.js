'use strict';
// Widgetar som bara en kund får se i katalogen. Kunden pekas ut med SHA-256 av e-postadressen
// (gemener, utan mellanslag), så adressen står aldrig i koden eller i den publika klientkoden.
// /api/auth/me skickar den inloggades nycklar som `exklusiva`; katalogen visar bara de korten
// för det kontot. Widgeten i sig (fabriken, overlayn, OBS-länken) fungerar som vanligt, så en
// kunds sparade layout ritas likadant överallt.
const crypto = require('crypto');

const AGARE = Object.freeze([
  // Chattavatar 5 (hörlurar) är gjord för en kund, 2027-01-01.
  Object.freeze({ epost: '1890fba4d4b50aebf2e62b53ade2c6eaef206b19d4805a26aa882107749f44a0', nycklar: Object.freeze(['catalog:vyrapaket:chattavatar:5']) })
]);

const ALLA = Object.freeze([...new Set(AGARE.flatMap(a => a.nycklar))]);

function fingeravtryck(epost) {
  return crypto.createHash('sha256').update(String(epost || '').trim().toLowerCase()).digest('hex');
}

// Plattformsadmin ser alla exklusiva kort, så de kan provas och läggas in åt kunden.
function for_({ email, isPlatformAdmin } = {}) {
  if (isPlatformAdmin) return [...ALLA];
  if (!email) return [];
  const fa = fingeravtryck(email);
  return [...new Set(AGARE.filter(a => a.epost === fa).flatMap(a => a.nycklar))];
}

module.exports = { for: for_, ALLA, fingeravtryck };
