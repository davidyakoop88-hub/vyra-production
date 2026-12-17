'use strict';
// Jämförelsen i scripts/synka-paypal.js, utan databas och nätverk så att den går att prova.
// Returnerar det raden BORDE säga, eller null när den redan stämmer.
function skillnad(rad, sub, { prenumerationsfalt, localStatus, planFromPlanId }) {
  const f = prenumerationsfalt(sub);
  const status = localStatus(f, !!rad.cancel_at_period_end);
  const plan = status === 'canceled' ? 'free' : planFromPlanId(f.planId);
  const iso = sek => (sek ? new Date(sek * 1000).toISOString() : null);
  const nu = v => (v ? new Date(v).toISOString() : null);
  // Saknar PayPal nästa dragning (pausat eller avslutat) behåller upsertFromPaypal radens datum.
  const periodEnd = iso(f.periodEnd) || nu(rad.current_period_end);
  const trialEnd = iso(f.trialEnd);
  const lika = status === rad.status && plan === rad.plan && periodEnd === nu(rad.current_period_end) && trialEnd === nu(rad.trial_end);
  return lika ? null : { plan, status, periodEnd, trialEnd };
}
module.exports = { skillnad };
