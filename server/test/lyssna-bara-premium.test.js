'use strict';
// TIKTOK-TJÄNSTEN LYSSNAR BARA PÅ KONTON MED PREMIUM (2026-12-17).
//
// Uppmätt i produktion: tre av sex bryggor gick till konton vars Premium tagit slut. Managern körs
// här på riktigt mot Postgres (TEMP-kopior av tabellerna, som supporter-postgres.test.js), med en
// fejkad bryggprocess. Svaret jämförs konto för konto med overlayPlan(), som styr OBS-länken.
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const Manager=require('../../tiktok-bridge/connection-manager'),Gate=require('../capacity-gate'),Billing=require('../billing');

const DB_URL=process.env.TEST_DATABASE_URL||'';
const BLOCKED=DB_URL?false:'BLOCKERAT: ingen isolerad Postgres (TEST_DATABASE_URL saknas).';
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;

// [namn, ska lyssnas på, abonnemang (null = ingen rad), admin]
const abo=(plan,status,dagar,uppsagd=false,provider='paypal')=>({plan,status,dagar,uppsagd,provider});
const KONTON=[
  ['betalar',true,abo('premium','active',20)],
  ['forfallen_men_ej_uppsagd',true,abo('premium','active',-3)],
  ['prov',true,abo('premium','trialing',2)],
  ['missad_dragning',true,abo('premium','past_due',-5)],
  ['uppsagd_tid_kvar',true,abo('premium','active',5,true)],
  ['gava_tid_kvar',true,abo('premium','active',5,true,'comp')],
  ['gava_utan_slut',true,abo('premium','active',null,true,'comp')],
  ['uppsagt_prov_slut',false,abo('premium','trialing',-30,true)],
  ['gava_slut',false,abo('premium','active',-30,true,'comp')],
  ['avslutad',false,abo('free','canceled',-30,true)],
  ['vantar_pa_paypal',false,abo('free','pending',null)],
  ['aldrig_haft',false,null],
  ['admin_utan_plan',true,null,true],
];

async function rigg(fn){
  const{Client}=require('pg'),c=new Client({connectionString:DB_URL});await c.connect();
  try{
    for(const t of['users','workspaces','subscriptions','tiktok_connections'])
      await c.query(`CREATE TEMP TABLE ${t} (LIKE public.${t} INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES)`);
    const id={};
    for(const[i,[namn,,a,admin]]of KONTON.entries()){
      const u=uuid(1000+i),w=id[namn]=uuid(2000+i);
      await c.query("INSERT INTO users(id,email,display_name,password_hash,is_platform_admin) VALUES($1,$2,'Prov','x',$3)",[u,namn+'@vyra.test',!!admin]);
      await c.query("INSERT INTO workspaces(id,name,owner_user_id) VALUES($1,'Prov',$2)",[w,u]);
      if(a)await c.query("INSERT INTO subscriptions(workspace_id,provider,plan,status,current_period_end,cancel_at_period_end) VALUES($1,$2,$3,$4,now()+make_interval(days=>$5::int),$6)",[w,a.provider,a.plan,a.status,a.dagar,a.uppsagd]);
      await c.query('INSERT INTO tiktok_connections(workspace_id,tiktok_username,active) VALUES($1,$2,true)',[w,namn]);
      Billing.glomOverlayPlan(w);
    }
    const pool={query:(s,p)=>c.query(s,p)};
    const manager=Manager.createConnectionManager({pool,staggerMs:0,sleepFn:async()=>{},maxBridges:50,
      spawnBridge:()=>Object.assign(new EventEmitter(),{kill(){}})});
    await fn({c,pool,id,manager,lyssnar:()=>manager.stats().bridges.map(b=>b.username).sort()});
  }finally{await c.end()}
}
const db=(namn,fn)=>test(`db: ${namn}`,{timeout:60000,skip:BLOCKED},()=>rigg(fn));
const VANTADE=KONTON.filter(k=>k[1]).map(k=>k[0]).sort();

db('bara konton med Premium, och admin, får en brygga',async({manager,lyssnar,pool,id})=>{
  await manager.syncOnce();
  assert.deepEqual(lyssnar(),VANTADE);
  assert.equal(manager.stats().waitingCount,0,'ett konto utan Premium ska inte stå i kö');
  for(const[namn,,,admin]of KONTON)if(!admin)
    assert.equal(lyssnar().includes(namn),await Billing.overlayPlan(pool,id[namn])==='premium',`${namn}: bryggan och OBS-länken måste vara överens`);
});

db('startAll följer samma regel',async({manager,lyssnar})=>{await manager.startAll();assert.deepEqual(lyssnar(),VANTADE)});

db('bryggan stannar när Premium tar slut, och startar igen när kunden betalar',async({c,manager,lyssnar,id})=>{
  await manager.syncOnce();
  await c.query("UPDATE subscriptions SET current_period_end=now()-interval '1 second' WHERE workspace_id=$1",[id.uppsagd_tid_kvar]);
  assert.equal((await manager.syncOnce()).stopped,1);assert.equal(lyssnar().includes('uppsagd_tid_kvar'),false);
  assert.equal((await c.query('SELECT active FROM tiktok_connections WHERE workspace_id=$1',[id.uppsagd_tid_kvar])).rows[0].active,true,'kopplingen ska ligga kvar');
  await c.query("UPDATE subscriptions SET cancel_at_period_end=false,current_period_end=now()+interval '30 days' WHERE workspace_id=$1",[id.uppsagd_tid_kvar]);
  const svar=await manager.syncOnce();
  assert.equal(svar.started,1);assert.equal(svar.stopped,0,'ingen annan sändning får störas');assert.deepEqual(lyssnar(),VANTADE);
});

db('ett konto utan Premium tar ingen plats från en betalande',async({c})=>{
  const ny=uuid(9001);
  const svar=await Gate.decideTikTokCapacity(c,{workspaceId:ny,username:'ny_kund',limit:VANTADE.length});
  assert.deepEqual([svar.refused,svar.inUse],['capacity',VANTADE.length]);
  const plats=await Gate.decideTikTokCapacity(c,{workspaceId:ny,username:'ny_kund',limit:VANTADE.length+1});
  assert.equal(plats.connection.tiktok_username,'ny_kund');
});

test('managern och platsgränsen bär ordagrant samma villkor',()=>{assert.equal(Manager.FAR_LYSSNA_SQL,Gate.FAR_LYSSNA_SQL)});
