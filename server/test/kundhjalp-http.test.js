'use strict';
// FELSÖK EN KUND över HTTP mot riktig Postgres och Redis: spärren, sökningen, hela vägen från en
// inskickad händelse till diagnosen, och omstarten som admin gör åt kunden.
const test=require('node:test'),assert=require('node:assert/strict'),net=require('node:net');
const DB_URL=process.env.TEST_DATABASE_URL||'',REDIS_URL=process.env.REDIS_URL||'redis://127.0.0.1:6379';
if(DB_URL)process.env.DATABASE_URL=DB_URL;
// Egen nyckel, minst 32 tecken som maskinAuth() kräver. En kortare godtas aldrig, och en ärvd från miljön
// gjorde att provet gick lokalt men inte i CI.
process.env.TIKTOK_INGEST_TOKEN='kundhjalp-prov-ingest-0123456789abcdef';
process.env.APP_ENCRYPTION_KEY=process.env.APP_ENCRYPTION_KEY||Buffer.alloc(32,13).toString('base64url');
let BLOCKED=DB_URL?null:'BLOCKERAT: ingen isolerad Postgres.';
async function blockerad(){
  if(BLOCKED!==null)return BLOCKED;
  const u=new URL(REDIS_URL);
  return BLOCKED=await new Promise(klar=>{const s=net.connect({host:u.hostname,port:Number(u.port)||6379}),av=x=>{s.destroy();klar(x)};
    s.once('connect',()=>av(''));s.once('error',()=>av('BLOCKERAT: ingen Redis.'));s.setTimeout(1500,()=>av('BLOCKERAT: Redis svarade inte.'))});
}
const ADMIN='beef0000-0000-4000-8000-0000000000e1',KUND='beef0000-0000-4000-8000-0000000000e2',WS='beef0000-0000-4000-8000-0000000000e3',OV='beef0000-0000-4000-8000-0000000000e4';
let server,eventBus,pool,S,bas,admin,vanlig;
async function session(anv){const ra=S.token(),csrf=S.token();
  await pool.query("INSERT INTO sessions(user_id,token_hash,csrf_hash,expires_at,mfa_verified_at) VALUES($1,$2,$3,now()+interval '1 hour',now())",[anv,S.digest(ra),S.digest(csrf)]);
  return{cookie:'vyra_session='+ra,'x-vyra-csrf':csrf}}
async function anrop(metod,vag,vem,kropp){const r=await fetch(bas+vag,{method:metod,headers:{'content-type':'application/json',...vem},body:kropp?JSON.stringify(kropp):undefined});
  return{status:r.status,d:await r.json().catch(()=>null)}}
const prov=(namn,fn)=>test('kundhjalp: '+namn,{timeout:60000},async t=>{const skal=await blockerad();if(skal){t.skip(skal);return}await fn()});

test.before(async()=>{
  if(await blockerad())return;
  S=require('../security');({pool}=require('../db'));({server,eventBus}=require('../index'));
  for(const[id,epost,ar]of[[ADMIN,'admin-kh@t.invalid',true],[KUND,'Felsok_Kund@t.invalid',false]])
    await pool.query("INSERT INTO users(id,email,password_hash,display_name,email_verified_at,is_platform_admin) VALUES($1,$2,'x','Felsökprov',now(),$3) ON CONFLICT(id) DO NOTHING",[id,epost,ar]);
  await pool.query("INSERT INTO workspaces(id,name,owner_user_id) VALUES($1,'kh',$2) ON CONFLICT DO NOTHING",[WS,KUND]);
  await pool.query("INSERT INTO workspace_members(workspace_id,user_id,role) VALUES($1,$2,'owner') ON CONFLICT DO NOTHING",[WS,KUND]);
  await pool.query("INSERT INTO subscriptions(workspace_id,provider,plan,status,current_period_end) VALUES($1,'paypal','premium','active',now()+interval '20 days') ON CONFLICT DO NOTHING",[WS]);
  await pool.query("INSERT INTO tiktok_connections(workspace_id,tiktok_username,active) VALUES($1,'felsok_handtag',true) ON CONFLICT DO NOTHING",[WS]);
  await pool.query("INSERT INTO overlays(id,workspace_id,name,state) VALUES($1,$2,'kh',$3) ON CONFLICT DO NOTHING",[OV,WS,JSON.stringify({widgets:[{id:'a'},{id:'b'}]})]);
  await pool.query("INSERT INTO stream_sessions(workspace_id,room_id,account_key,started_at) VALUES($1,'kh-rum','felsok_handtag',now()-interval '30 minutes')",[WS]);
  await new Promise(k=>server.listen(0,'127.0.0.1',k));bas='http://127.0.0.1:'+server.address().port;
  admin=await session(ADMIN);vanlig=await session(KUND);
  await(await eventBus.connect()).del('vyra:puls:'+WS);
});
test.after(async()=>{
  if(await blockerad())return;
  await(await eventBus.connect()).del('vyra:puls:'+WS);
  await pool.query('DELETE FROM audit_log WHERE actor_user_id=$1',[ADMIN]);
  await pool.query('DELETE FROM workspaces WHERE id=$1',[WS]);await pool.query('DELETE FROM users WHERE id=ANY($1::uuid[])',[[ADMIN,KUND]]);
  await new Promise(k=>{server.close(k);server.closeAllConnections?.()});
  await eventBus.close().catch(()=>{});await pool.end();
});

prov('bara plattformsadmin släpps in på alla tre vägarna',async()=>{
  assert.equal((await anrop('POST','/api/admin/kunder/sok',vanlig,{q:'felsok'})).status,403);
  assert.equal((await anrop('GET','/api/admin/kunder/'+WS,vanlig)).status,403);
  assert.equal((await anrop('POST',`/api/admin/kunder/${WS}/starta-om`,vanlig,{})).status,403);
  assert.equal((await pool.query('SELECT omstart_begard_at o FROM tiktok_connections WHERE workspace_id=$1',[WS])).rows[0].o,null);
});
prov('sökning på e-post, @namn och jokertecken som vanlig text',async()=>{
  const hitta=async q=>(await anrop('POST','/api/admin/kunder/sok',admin,{q})).d.kunder.map(k=>k.id);
  assert.deepEqual(await hitta('felsok_kund@t.invalid'),[WS]);assert.deepEqual(await hitta('@Felsok_Handtag'),[WS]);
  assert.deepEqual(await hitta('felsok%handtag'),[]);assert.deepEqual(await hitta('f'),[]);
});
prov('tyst sändning ger fel, en inskickad like gör den frisk',async()=>{
  const hamta=async()=>(await anrop('GET','/api/admin/kunder/'+WS,admin)).d;
  let d=await hamta();
  assert.equal(d.punkter.find(x=>x.id==='sandning').niva,'fel');assert.match(d.punkter.find(x=>x.id==='layout').text,/^2 widgetar/);
  const r=await anrop('POST',`/api/events/tiktok/${WS}`,{authorization:'Bearer '+process.env.TIKTOK_INGEST_TOKEN},{id:'kh-'+Date.now(),type:'like',username:'tittare',count:5});
  assert.ok(r.status<300,'händelsen togs inte emot: '+r.status+' '+JSON.stringify(r.d));
  for(let i=0;i<40;i++){d=await hamta();if(d.punkter.find(x=>x.id==='sandning').niva==='ok')break;await new Promise(k=>setTimeout(k,50))}
  assert.equal(d.punkter.find(x=>x.id==='sandning').niva,'ok');assert.match(d.punkter.find(x=>x.id==='handelser').text,/likes för \d+ sekund/);
  assert.equal(JSON.stringify(d).includes('tittare'),false,'tittarnamn får aldrig följa med');
});
prov('omstarten stämplar kopplingen, loggas, och stryps',async()=>{
  assert.equal((await anrop('POST',`/api/admin/kunder/${WS}/starta-om`,admin,{})).status,202);
  assert.ok((await pool.query('SELECT omstart_begard_at o FROM tiktok_connections WHERE workspace_id=$1',[WS])).rows[0].o);
  assert.equal((await pool.query("SELECT count(*)::int n FROM audit_log WHERE action='tiktok_omstart_av_admin' AND actor_user_id=$1 AND target_id=$2",[ADMIN,WS])).rows[0].n,1);
  assert.equal((await anrop('POST',`/api/admin/kunder/${WS}/starta-om`,admin,{})).status,429);
});
prov('utan Premium, utan koppling och okänt konto',async()=>{
  await pool.query("UPDATE subscriptions SET plan='free',status='canceled' WHERE workspace_id=$1",[WS]);
  assert.equal((await anrop('POST',`/api/admin/kunder/${WS}/starta-om`,admin,{})).status,409);
  await pool.query('UPDATE tiktok_connections SET active=false WHERE workspace_id=$1',[WS]);
  assert.match((await anrop('POST',`/api/admin/kunder/${WS}/starta-om`,admin,{})).d.error,/Inget TikTok-konto/);
  assert.equal((await anrop('GET','/api/admin/kunder/beef0000-0000-4000-8000-00000000ffff',admin)).status,404);
});

// VISA LAYOUT: bara läsning, bara plattformsadmin, varje visning loggas, och en annan kunds layout
// går inte att nå genom att byta ?overlay= mot ett id från ett annat konto.
prov('visa layout: bara admin, samma form som OBS-länken, dolda widgetar märkta och visningen loggad',async()=>{
  const ANNAN='beef0000-0000-4000-8000-0000000000e5',ANNAN_OV='beef0000-0000-4000-8000-0000000000e6';
  const state={widgets:[{id:'w1',type:'templateTopLike',title:'Flest hjärtan',x:10,y:20},{id:'w2',type:'templateLastX',hidden:true},{id:'w3',type:'templateCustomText'}],__vyraCloud:{schema:1,storage:{}}};
  await pool.query('UPDATE overlays SET state=$1::jsonb WHERE id=$2',[JSON.stringify(state),OV]);
  await pool.query("INSERT INTO workspaces(id,name,owner_user_id) VALUES($1,'annan',$2) ON CONFLICT DO NOTHING",[ANNAN,ADMIN]);
  await pool.query("INSERT INTO overlays(id,workspace_id,name,state) VALUES($1,$2,'annan','{\"widgets\":[]}') ON CONFLICT DO NOTHING",[ANNAN_OV,ANNAN]);
  try{
    assert.equal((await anrop('GET',`/api/admin/kunder/${WS}/layout`,vanlig)).status,403);
    assert.equal((await anrop('GET',`/api/admin/kunder/${WS}/layout`,{})).status,401);
    const fore=Number((await pool.query("SELECT count(*) n FROM audit_log WHERE action='layout_visad_av_admin' AND target_id=$1",[WS])).rows[0].n);
    const r=await anrop('GET',`/api/admin/kunder/${WS}/layout`,admin);
    assert.equal(r.status,200);
    assert.equal(r.d.overlay.id,OV);assert.deepEqual(r.d.overlay.state,state);
    assert.deepEqual(r.d.overlays.map(o=>[o.id,o.antal]),[[OV,3]]);
    assert.deepEqual(r.d.widgetar,[{id:'w1',typ:'templateTopLike',namn:'Flest hjärtan',dold:false},{id:'w2',typ:'templateLastX',namn:null,dold:true},{id:'w3',typ:'templateCustomText',namn:null,dold:false}]);
    assert.equal(Number((await pool.query("SELECT count(*) n FROM audit_log WHERE action='layout_visad_av_admin' AND target_id=$1 AND actor_user_id=$2",[WS,ADMIN])).rows[0].n),fore+1);
    assert.equal((await anrop('GET',`/api/admin/kunder/${WS}/layout?overlay=${ANNAN_OV}`,admin)).status,404);
    assert.equal((await anrop('GET',`/api/admin/kunder/${WS}/layout?overlay=inte-ett-id`,admin)).status,400);
    assert.equal((await anrop('POST',`/api/admin/kunder/${WS}/layout`,admin,{})).status,405);
    assert.equal((await anrop('GET','/api/admin/kunder/beef0000-0000-4000-8000-0000000000ff/layout',admin)).status,404);
    // Ingenting ändrades av att admin tittade.
    const efter=(await pool.query('SELECT state,version FROM overlays WHERE id=$1',[OV])).rows[0];
    assert.deepEqual(efter.state,state);
  }finally{await pool.query('DELETE FROM workspaces WHERE id=$1',[ANNAN])}
});
