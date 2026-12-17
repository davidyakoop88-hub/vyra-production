'use strict';
// EN FÖRNYELSE SKA FLYTTA FRAM PERIODEN (2026-12-17).
//
// Uppmätt i produktion: en kund vars provperiod tog slut i november hade betalat, men raden stod kvar
// som 'trialing' med provperiodens slutdatum. PAYMENT.SALE.COMPLETED köade bara kvittot. Hade kunden
// sagt upp hade Premium och OBS-länken stängts samma sekund, mitt i en betald månad.
//
// Uttalandena körs mot riktig Postgres, i TEMP-kopior av tabellerna (samma upplägg som
// supporter-postgres.test.js). PayPal är fejkat.
const test=require('node:test'),assert=require('node:assert/strict');
const Billing=require('../billing');
const {skillnad}=require('../../scripts/synka-paypal-jamfor');

const DB_URL=process.env.TEST_DATABASE_URL||'';
const BLOCKED=DB_URL?false:'BLOCKERAT: ingen isolerad Postgres (TEST_DATABASE_URL saknas).';
const WS='00000000-0000-4000-8000-0000000000b1',AGARE='00000000-0000-4000-8000-0000000000b2';
const MILJO={PAYPAL_CLIENT_ID:'id',PAYPAL_CLIENT_SECRET:'hemlig',PAYPAL_ENV:'sandbox',PAYPAL_PLAN_MONTHLY_TRIAL:'P-PROV',PAYPAL_PLAN_MONTHLY:'P-REGULJAR',PAYPAL_WEBHOOK_ID:'WH-1'};
const HUVUDEN={'paypal-transmission-id':'t-1','paypal-transmission-time':'2026-12-17T10:00:00Z','paypal-cert-url':'https://api.paypal.com/v1/notifications/certs/CERT-1','paypal-auth-algo':'SHA256withRSA','paypal-transmission-sig':'sig'};
const DAG=86400000,om=d=>new Date(Math.floor(Date.now()/1000)*1000+d*DAG);
const PROVSLUT=om(-24),NASTA=om(6);

const betald=(over={})=>({id:'I-1',custom_id:WS,plan_id:'P-PROV',status:'ACTIVE',billing_info:{next_billing_time:NASTA.toISOString(),cycle_executions:[{tenure_type:'TRIAL',cycles_completed:1,cycles_remaining:0,total_cycles:1},{tenure_type:'REGULAR',cycles_completed:1,cycles_remaining:0,total_cycles:0}]},...over});
const dragning=(id='WH-D1',avtal='I-1')=>JSON.stringify({id,event_type:'PAYMENT.SALE.COMPLETED',resource:{id:'S-1',billing_agreement_id:avtal,amount:{total:'15.00',currency:'USD'}}});

async function rigg(fn,{cape=false}={}){
  const {Client}=require('pg'),client=new Client({connectionString:DB_URL});await client.connect();
  const gammal={};for(const k of Object.keys(MILJO)){gammal[k]=process.env[k];process.env[k]=MILJO[k]}
  const gammalFetch=global.fetch,anrop=[],pp={sub:betald(),getSvar:200};
  global.fetch=async(url,init={})=>{
    const vag=String(url).replace(/^https:\/\/[^/]+/,''),svar=(data,status=200)=>({ok:status<400,status,text:async()=>JSON.stringify(data),json:async()=>data});
    if(vag==='/v1/oauth2/token')return svar({access_token:'tok',expires_in:3600});
    if(vag.endsWith('/verify-webhook-signature'))return svar({verification_status:'SUCCESS'});
    anrop.push(`${init.method} ${vag}`);
    if(init.method==='GET')return pp.getSvar===200?svar(pp.sub):svar({message:'nere'},pp.getSvar);
    // Efter en suspend har PayPal ingen nästa dragning att ange.
    if(vag.endsWith('/suspend')){pp.sub={...pp.sub,status:'SUSPENDED',billing_info:{...pp.sub.billing_info,next_billing_time:undefined}};return svar({})}
    throw new Error('oväntat anrop: '+vag);
  };
  try{
    for(const t of ['users','workspaces','subscriptions','billing_customers','billing_events','notification_outbox'])
      await client.query(`CREATE TEMP TABLE ${t} (LIKE public.${t} INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES)`);
    await client.query("INSERT INTO users(id,email,display_name,password_hash) VALUES($1,'prov@vyra.test','Prov','x')",[AGARE]);
    await client.query("INSERT INTO workspaces(id,name,owner_user_id) VALUES($1,'Prov',$2)",[WS,AGARE]);
    await client.query("INSERT INTO subscriptions(workspace_id,provider,stripe_subscription_id,stripe_price_id,plan,status,current_period_end,trial_end,cancel_at_period_end) VALUES($1,'paypal','I-1','P-PROV','premium','trialing',$2,$2,$3)",[WS,PROVSLUT,cape]);
    Billing.glomOverlayPlan(WS);
    const query=(s,p)=>client.query(s,p),pool={query,connect:async()=>({query,release(){}})};
    const rad=async()=>(await client.query('SELECT * FROM subscriptions WHERE workspace_id=$1',[WS])).rows[0];
    const antal=async t=>Number((await client.query(`SELECT count(*) n FROM ${t}`)).rows[0].n);
    await fn({pool,rad,antal,anrop,pp});
  }finally{global.fetch=gammalFetch;for(const k of Object.keys(MILJO)){if(gammal[k]===undefined)delete process.env[k];else process.env[k]=gammal[k]}Billing.glomOverlayPlan(WS);await client.end()}
}
const db=(namn,fn,val)=>test(`db: ${namn}`,{timeout:60000,skip:BLOCKED},()=>rigg(fn,val));

db('en dragning gör provkunden betalande och flyttar fram slutdatumet',async({pool,rad,antal})=>{
  await Billing.webhook(pool,dragning(),HUVUDEN);
  const r=await rad();
  assert.equal(r.status,'active');assert.equal(r.plan,'premium');assert.equal(r.trial_end,null);
  assert.equal(+r.current_period_end,+NASTA);
  assert.equal(await antal('notification_outbox'),1,'kvittot ska fortfarande köas');
});

db('en dragning ändrar inte en uppsägning som redan är gjord',async({pool,rad})=>{
  await Billing.webhook(pool,dragning(),HUVUDEN);
  const r=await rad();assert.equal(r.cancel_at_period_end,true);assert.equal(+r.current_period_end,+NASTA);
},{cape:true});

db('svarar PayPal inte sparas ingenting, så att PayPals nästa försök gör om allt',async({pool,rad,antal,pp})=>{
  pp.getSvar=500;
  await assert.rejects(()=>Billing.webhook(pool,dragning(),HUVUDEN));
  assert.equal(await antal('billing_events'),0,'händelsen får inte räknas som hanterad');
  assert.equal(+(await rad()).current_period_end,+PROVSLUT);
  pp.getSvar=200;
  const ut=await Billing.webhook(pool,dragning(),HUVUDEN);
  assert.equal(ut.duplicate,false);assert.equal(+(await rad()).current_period_end,+NASTA);assert.equal(await antal('notification_outbox'),1);
});

db('en dragning på ett okänt avtal rör ingen kund och frågar inte PayPal',async({pool,rad,anrop})=>{
  await Billing.webhook(pool,dragning('WH-D2','I-ANNAN'),HUVUDEN);
  assert.deepEqual(anrop,[]);assert.equal((await rad()).status,'trialing');
});

db('en uppsägning med gammalt datum behåller Premium och OBS-länken månaden ut',async({pool,rad,anrop})=>{
  const ut=await Billing.setCancellation(pool,WS,true);
  assert.deepEqual(anrop,['GET /v1/billing/subscriptions/I-1','POST /v1/billing/subscriptions/I-1/suspend'],'datumet måste läsas före suspend');
  assert.equal(+new Date(ut.currentPeriodEnd),+NASTA,'kunden ska få se rätt slutdatum');
  assert.equal(+(await rad()).current_period_end,+NASTA);
  assert.equal((await Billing.entitlement(pool,WS)).plan,'premium');
  assert.equal(await Billing.overlayPlan(pool,WS),'premium');
});

db('svarar PayPal inte avbryts uppsägningen innan något stängs av',async({pool,rad,anrop,pp})=>{
  pp.getSvar=500;
  await assert.rejects(()=>Billing.setCancellation(pool,WS,true),e=>e.status===502);
  assert.equal(anrop.some(a=>a.startsWith('POST')),false);
  assert.equal((await rad()).cancel_at_period_end,false);
});

db('när den betalda perioden är slut stängs Premium fortfarande',async({pool,pp})=>{
  pp.sub=betald({billing_info:{...betald().billing_info,next_billing_time:om(-1).toISOString()}});
  await Billing.setCancellation(pool,WS,true);
  assert.equal(await Billing.overlayPlan(pool,WS),'free');
});

test('rättningslistan hittar den gamla raden och lämnar en riktig i fred',()=>{
  const gammal={};for(const k of ['PAYPAL_PLAN_MONTHLY','PAYPAL_PLAN_MONTHLY_TRIAL']){gammal[k]=process.env[k];process.env[k]=MILJO[k]}
  try{
    const rad={plan:'premium',status:'trialing',current_period_end:PROVSLUT,trial_end:PROVSLUT,cancel_at_period_end:false};
    const ny=skillnad(rad,betald(),Billing);
    assert.deepEqual(ny,{plan:'premium',status:'active',periodEnd:NASTA.toISOString(),trialEnd:null});
    assert.equal(skillnad({...rad,status:'active',current_period_end:NASTA,trial_end:null},betald(),Billing),null);
    const uppsagd={...rad,status:'active',current_period_end:NASTA,trial_end:null,cancel_at_period_end:true};
    const pausad=betald({status:'SUSPENDED'});delete pausad.billing_info.next_billing_time;
    assert.equal(skillnad(uppsagd,pausad,Billing),null,'en uppsagd kund med tid kvar är inte fel');
  }finally{for(const k of Object.keys(gammal)){if(gammal[k]===undefined)delete process.env[k];else process.env[k]=gammal[k]}}
});
