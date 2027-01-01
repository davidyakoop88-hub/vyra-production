'use strict';
// Personliga avatarer som pekas ut med kundens e-post i stället för kundnummer (se personligaAvatarer
// i support.js). Kunden står som SHA-256 av adressen (gemener, utan mellanslag), så adressen finns
// aldrig i koden. /api/auth/me lägger modellerna i user.avatarer, samma lista som kundnumren ger;
// katalogen i chattavatar.js visar en personlig avatar bara för den kunden och för plattformsadmin.
const crypto = require('crypto');

const AGARE = Object.freeze([
  // Chattavatar 5 (hörlurar) är gjord för en kund, 2027-01-01.
  Object.freeze({ epost: '1890fba4d4b50aebf2e62b53ade2c6eaef206b19d4805a26aa882107749f44a0', modeller: Object.freeze(['nr5']) })
]);

const ALLA = Object.freeze([...new Set(AGARE.flatMap(a => a.modeller))]);

function fingeravtryck(epost) {
  return crypto.createHash('sha256').update(String(epost || '').trim().toLowerCase()).digest('hex');
}

function for_({ email } = {}) {
  if (!email) return [];
  const fa = fingeravtryck(email);
  return [...new Set(AGARE.filter(a => a.epost === fa).flatMap(a => a.modeller))];
}

module.exports = { for: for_, ALLA, fingeravtryck };
