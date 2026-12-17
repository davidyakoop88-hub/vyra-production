#!/usr/bin/env node
// RÄTTAR ABONNEMANG DÄR VYRA:S RAD SKILJER SIG FRÅN PAYPAL.
//
// Fram till 2026-12-17 uppdaterades inte slutdatumet när PayPal drog en förnyelse (server/billing.js,
// PAYMENT.SALE.COMPLETED). Rader från den tiden kan stå kvar på provperiodens slut fast kunden betalat.
// Skriptet jämför varje PayPal-rad med PayPal och visar skillnaderna. Det skriver bara med --skriv,
// och ändrar aldrig något hos PayPal.
//
// Kräver databasen OCH PayPal-nycklarna i miljön. I Railway ligger de i varsin tjänst:
//   railway run -s Postgres -- railway run -s Api -- node scripts/synka-paypal.js
//
//   node scripts/synka-paypal.js            visa listan, ändra ingenting
//   node scripts/synka-paypal.js --skriv    rätta raderna i listan
'use strict';
const { skillnad } = require('./synka-paypal-jamfor');
const SKRIV = process.argv.includes('--skriv');

const dag = v => (v ? new Date(v).toISOString().slice(0, 10) : '–');

async function kor() {
  // Railways interna adress nås inte utifrån. Den publika proxyn har ett självsignerat certifikat.
  if (process.env.DATABASE_PUBLIC_URL) {
    process.env.DATABASE_URL = process.env.DATABASE_PUBLIC_URL;
    process.env.DATABASE_SSL = 'no-verify';
  }
  const Billing = require('../server/billing');
  const planer = Billing.planIds();
  // Utan plan-id:n tolkas varje abonnemang som "free", och --skriv hade stängt av betalande kunder.
  if (!planer.trial || !planer.regular) throw new Error('PAYPAL_PLAN_MONTHLY och PAYPAL_PLAN_MONTHLY_TRIAL saknas i miljön');
  const { pool } = require('../server/db');
  try {
    const { rows } = await pool.query(
      `SELECT s.workspace_id, s.stripe_subscription_id, s.plan, s.status, s.current_period_end, s.trial_end,
              s.cancel_at_period_end, u.email
       FROM subscriptions s JOIN workspaces w ON w.id=s.workspace_id JOIN users u ON u.id=w.owner_user_id
       WHERE s.provider='paypal' AND s.stripe_subscription_id IS NOT NULL
         AND s.status IN ('active','trialing','past_due') ORDER BY s.updated_at`);
    let fel = 0, rattade = 0, olasta = 0;
    for (const rad of rows) {
      let sub;
      try { sub = await Billing.hamtaPrenumeration(rad.stripe_subscription_id); }
      catch (e) { olasta++; console.log(`?  ${rad.email}: PayPal svarade inte (${e.message})`); continue; }
      const nytt = skillnad(rad, sub, Billing);
      if (!nytt) { console.log(`ok ${rad.email}: ${rad.status}, till ${dag(rad.current_period_end)}`); continue; }
      fel++;
      console.log(`!  ${rad.email}: ${rad.plan}/${rad.status}, till ${dag(rad.current_period_end)}  ->  ${nytt.plan}/${nytt.status}, till ${dag(nytt.periodEnd)}`);
      if (!SKRIV) continue;
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        // Raden kan ha hunnit ändras sedan listan lästes. Då gäller den nya, inte vår gamla läsning.
        const las = await c.query('SELECT stripe_subscription_id FROM subscriptions WHERE workspace_id=$1 FOR UPDATE', [rad.workspace_id]);
        if (las.rows[0]?.stripe_subscription_id !== rad.stripe_subscription_id) { await c.query('ROLLBACK'); console.log('   hoppad: abonnemanget byttes under tiden'); continue; }
        await Billing.upsertFromPaypal(c, rad.workspace_id, sub);
        await c.query(
          `INSERT INTO audit_log(workspace_id, actor_user_id, action, target_type, target_id, metadata)
           VALUES($1, NULL, 'billing.synced_from_paypal', 'subscription', $2, $3)`,
          [rad.workspace_id, String(rad.workspace_id), { fore: { status: rad.status, periodEnd: rad.current_period_end }, efter: nytt }]);
        await c.query('COMMIT');
        rattade++;
      } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
    }
    console.log(`\n${rows.length} abonnemang, ${fel} skiljer sig, ${olasta} gick inte att läsa. ${SKRIV ? `${rattade} rättade.` : 'Inget ändrat.'}`);
  } finally { await pool.end(); }
}

kor().catch(e => { console.error('Avbrutet:', String(e.message).replace(/postgres(ql)?:\/\/\S+/g, '[databas]')); process.exitCode = 1; });
