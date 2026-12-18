'use strict';
// Diagnosen i driftcentralens "Felsök en kund": ren funktion, fakta in och klartext ut.
const test=require('node:test'),assert=require('node:assert/strict');
const K=require('../kundhjalp');
const NU=Date.parse('2026-12-17T20:00:00Z'),MIN=60000,for_=m=>new Date(NU-m*MIN);

// En kund där allt fungerar mitt i en sändning. Varje prov bryter en sak.
const frisk=()=>({
  konto:{id:'w',email:'kund@t.invalid',display_name:'Kund',is_platform_admin:false,disabled_at:null,deletion_requested_at:null,email_verified_at:for_(9999)},
  abonnemang:{plan:'premium',status:'active',current_period_end:new Date(NU+864e5),cancel_at_period_end:false},
  tiktok:{tiktok_username:'kund',active:true,verifierad_at:for_(9999),omstart_begard_at:null},
  sandning:{started_at:for_(60),ended_at:null},
  lank:{antal:1,giltiga:1,senast:for_(0.5)},layout:{antal:1,widgets:4,sparad:for_(90)},studiofel:{antal:0},
  puls:{senast:NU-5000,typer:{like:NU-5000,chat:NU-20000},ttsOk:NU-30000,ttsFel:null,ttsFelText:''},obs:[]
});
const kor=andra=>{const f=frisk();andra(f);const d=K.diagnos(f,NU);return{d,p:id=>d.punkter.find(x=>x.id===id)}};

test('en frisk sändning ger inget fel',()=>{
  const{d}=kor(()=>{});
  assert.equal(d.sammanfattning.niva,'ok');assert.equal(d.live,true);assert.equal(d.kanStartaOm,true);
  assert.deepEqual(d.punkter.filter(x=>x.niva==='fel'||x.niva==='varning'),[]);
});
test('tyst sändning: varning efter 2 minuter, fel efter 5, med omstart som råd',()=>{
  assert.equal(kor(f=>{f.puls.senast=NU-1.9*MIN}).p('sandning').niva,'ok');
  assert.equal(kor(f=>{f.puls.senast=NU-3*MIN}).p('sandning').niva,'varning');
  const{d,p}=kor(f=>{f.puls.senast=NU-20*MIN});
  assert.equal(p('sandning').niva,'fel');assert.match(p('sandning').text,/på 20 minuter/);
  assert.equal(d.sammanfattning.text,p('sandning').text);assert.equal(d.punkter[0].id,'sandning','felet ska stå först');assert.match(d.sammanfattning.gor,/starta om kopplingen/);
});
test('en sändning som just börjat är inte tyst bara för att förra slutade för länge sedan',()=>{
  assert.equal(kor(f=>{f.sandning.started_at=for_(1);f.puls.senast=NU-3000*MIN}).p('sandning').niva,'ok');
});
test('en begärd omstart syns tills något kommer in igen',()=>{
  const tyst=f=>{f.puls.senast=NU-20*MIN;f.tiktok.omstart_begard_at=for_(0.5)};
  assert.match(kor(tyst).p('sandning').text,/startas om just nu/);
  assert.equal(kor(f=>{tyst(f);f.tiktok.omstart_begard_at=for_(3)}).p('sandning').niva,'fel');
  assert.equal(kor(f=>{tyst(f);f.puls.senast=NU-1000}).p('sandning').niva,'ok');
});
test('Premium följer samma regel som OBS-länken, och ett avslutat Premium går före allt annat',async()=>{
  const lagen=[['premium','active',20,false],['premium','active',-3,false],['premium','past_due',-5,false],['premium','trialing',2,true],['premium','trialing',-30,true],['free','canceled',-30,true],['free','pending',null,false]];
  for(const[plan,status,dagar,uppsagd]of lagen){
    const rad={plan,status,cancel_at_period_end:uppsagd,current_period_end:dagar==null?null:new Date(Date.now()+dagar*864e5)},id='prov-'+plan+status+dagar;
    const overlay=await require('../billing').overlayPlan({query:async()=>({rows:[rad]})},id);
    assert.equal(K.harPremium(rad,Date.now()),overlay==='premium',`${plan}/${status}/${dagar}`);
  }
  const{d,p}=kor(f=>{f.abonnemang={plan:'premium',status:'trialing',cancel_at_period_end:true,current_period_end:for_(60*24*30)};f.puls.senast=NU-20*MIN});
  assert.match(d.sammanfattning.text,/^Premium tog slut 17 november 2026/);assert.equal(d.kanStartaOm,false);assert.equal(p('obs').niva,'info');
});
test('OBS-länken: aldrig skapad, återkallad, stängd under sändning, stängd utan sändning',()=>{
  assert.match(kor(f=>{f.lank={antal:0,giltiga:0,senast:null}}).p('obs').text,/aldrig skapat/);
  assert.match(kor(f=>{f.lank={antal:2,giltiga:0,senast:null}}).p('obs').text,/återkallade/);
  assert.equal(kor(f=>{f.lank.senast=for_(30)}).p('obs').niva,'fel');
  assert.equal(kor(f=>{f.lank.senast=for_(30);f.sandning.ended_at=for_(10)}).p('obs').niva,'info');
});
test('TTS: senaste försöket avgör, och felet skrivs ut',()=>{
  const{p}=kor(f=>{f.puls.ttsFel=NU-1000;f.puls.ttsFelText='Rösttjänsten svarade inte'});
  assert.equal(p('tts').niva,'varning');assert.match(p('tts').text,/Rösttjänsten svarade inte/);
  assert.equal(kor(f=>{f.puls.ttsFel=NU-60000}).p('tts').niva,'ok');
  assert.match(kor(f=>{f.puls.ttsOk=null}).p('tts').text,/Inget TTS-ljud/);
});
test('konto, TikTok, layout och OBS-mätning',()=>{
  assert.equal(kor(f=>{f.konto.disabled_at=for_(9)}).p('konto').niva,'fel');
  assert.equal(kor(f=>{f.konto.deletion_requested_at=for_(9)}).p('konto').niva,'fel');
  assert.equal(kor(f=>{f.tiktok=null}).p('tiktok').niva,'fel');
  assert.equal(kor(f=>{f.tiktok.active=false}).d.kanStartaOm,false);
  assert.equal(kor(f=>{f.layout.widgets=0}).p('layout').niva,'fel');
  assert.match(kor(f=>{f.obs=[{at:NU-5*MIN,niva:'varning',text:'OBS-källan hackar'}]}).p('obshalsa').text,/hackar/);
  assert.equal(kor(f=>{f.obs=[{at:NU-300*MIN,niva:'varning',text:'gammalt'}]}).p('obshalsa'),undefined);
});
test('utan Redis kommer resten av svaret ändå, och det sägs att något saknas',()=>{
  const{p}=kor(f=>{f.puls=null;f.obs=null});
  assert.match(p('sandning').text,/gick inte att läsa/);assert.equal(p('premium').niva,'ok');assert.equal(p('tts'),undefined);
});
test('pulsen skriver glest, sparar bara klockslag och kastar aldrig',async()=>{
  let t=1e6;const skrivet=[],klient={hSet:async(k,f)=>{skrivet.push(f)},expire:async()=>{}};
  const puls=K.skapaPuls(async()=>klient,()=>t);
  await puls.handelse('w','like');await puls.handelse('w','like');await puls.handelse('w','chat');t+=10000;await puls.handelse('w','like');
  assert.deepEqual(skrivet.map(f=>Object.keys(f)[0]),['typ:like','typ:chat','typ:like']);
  assert.ok(skrivet.every(f=>Object.values(f).every(v=>/^\d+$/.test(v))));
  assert.equal(await K.skapaPuls(async()=>{throw new Error('nere')}).handelse('w','like'),false);
});
