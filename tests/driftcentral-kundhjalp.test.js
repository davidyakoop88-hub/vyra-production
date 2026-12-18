'use strict';
// Driftcentralens ruta "Felsök en kund" (operations.html + operations.js, server/kundhjalp.js).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const ROT=path.join(__dirname,'..');
const diagnos=(over={})=>({kund:{id:'a',epost:'k@t.invalid',namn:'K',tiktok:'@k'},live:true,kanStartaOm:true,kollat:'2026-12-17T20:00:00Z',
  sammanfattning:{niva:'fel',text:'Inget har kommit in på 20 minuter',gor:'Starta om'},punkter:[{id:'sandning',niva:'fel',rubrik:'Sändningen',text:'Tyst',gor:'Starta om'}],...over});
function sida(svar){
  const dom=new JSDOM(fs.readFileSync(path.join(ROT,'operations.html'),'utf8').replace(/<script[^>]*><\/script>/g,''),{runScripts:'outside-only',url:'https://vyralive.app/operations.html'});
  const w=dom.window,anrop=[];w.confirm=()=>true;
  w.VyraAuth={api:async(p,o)=>{anrop.push((o?.method||'GET')+' '+p);const s=svar[p];if(s instanceof Error)throw s;return typeof s==='function'?s():s||{tickets:[],verifieringar:[]}}};
  w.eval(fs.readFileSync(path.join(ROT,'operations.js'),'utf8'));
  const $=s=>w.document.querySelector(s);
  return{w,$,anrop,sok:async q=>{$('#kundSok [name=q]').value=q;$('#kundSok').dispatchEvent(new w.Event('submit',{cancelable:true}));await vanta()}};
}
const vanta=(ms=20)=>new Promise(r=>setTimeout(r,ms));
const SOK='/api/admin/kunder/sok',k=(id,tiktok)=>({id,epost:id+'@t.invalid',namn:id,tiktok});

test('en träff öppnas direkt, och sökordet hamnar aldrig i adressen',async()=>{
  const{$,anrop,sok,w}=sida({[SOK]:{kunder:[k('a','k')]},'/api/admin/kunder/a':diagnos()});await sok('k@t.invalid');
  assert.deepEqual(anrop,['POST '+SOK,'GET /api/admin/kunder/a']);assert.match($('.kund-dom.fel').textContent,/20 minuter/);assert.equal($('.kund-lista .niva').textContent,'Fel');w.close();
});
test('flera träffar väljs, och ett långsamt svar för förra kunden ritar inte över',async()=>{
  const{$,sok,w}=sida({[SOK]:{kunder:[k('a','ett'),k('b',null)]},'/api/admin/kunder/a':()=>vanta(80).then(()=>diagnos({kund:{tiktok:'@ett',epost:'a'}})),'/api/admin/kunder/b':diagnos({kund:{tiktok:'@tva',epost:'b'}})});
  await sok('kund');const knappar=w.document.querySelectorAll('.kund-traff');assert.equal(knappar.length,2);
  knappar[0].click();knappar[1].click();await vanta(120);assert.equal($('.kund-huvud h3').textContent,'@tva');assert.deepEqual([...knappar].map(b=>b.getAttribute('aria-pressed')),['false','true']);w.close();
});
test('omstarten frågar när kunden är live, och ett nej skickar inget',async()=>{
  const{$,sok,anrop,w}=sida({[SOK]:{kunder:[k('a','k')]},'/api/admin/kunder/a':diagnos()});await sok('kund');
  w.confirm=()=>false;$('#kundOmstart').click();await vanta();assert.ok(!anrop.some(x=>x.includes('starta-om')));
  w.confirm=()=>true;$('#kundOmstart').click();await vanta();assert.ok(anrop.includes('POST /api/admin/kunder/a/starta-om'));assert.match($('#kundNot').textContent,/Omstarten är begärd/);w.close();
});
test('omstarten är avstängd när servern säger det, och fel visas som text, aldrig HTML',async()=>{
  const a=sida({[SOK]:{kunder:[k('a','<img src=x>'),k('b','b')]},'/api/admin/kunder/a':diagnos({kanStartaOm:false,sammanfattning:{niva:'fel',text:'<img src=x onerror=1>'}})});
  await a.sok('kund');a.w.document.querySelector('.kund-traff').click();await vanta();
  assert.equal(a.$('#kundOmstart').disabled,true);assert.equal(a.$('.kundhjalp img'),null);a.w.close();
  const b=sida({[SOK]:{kunder:[]}});await b.sok('finns ej');assert.match(b.$('#kundTraffar').textContent,/Ingen kund hittades/);b.w.close();
});

// VISA LAYOUT: kundens layout i en ram, ritad av OBS-sidan i kundvyläge. Ramen pekar på rätt konto
// och rätt layout, dolda widgetar märks, namnen visas som text och knappen stänger igen.
const LAYOUT='/api/admin/kunder/a/layout',OV1='11111111-1111-4111-8111-111111111111',OV2='22222222-2222-4222-8222-222222222222';
const layout=(id,widgetar)=>({overlays:[{id:OV1,name:'Huvud',antal:2,updated_at:'2026-12-17T20:00:00Z'},{id:OV2,name:'Battle',antal:1,updated_at:'2026-12-16T20:00:00Z'}],
  overlay:{id,name:id===OV1?'Huvud':'Battle',state:{widgets:[]},version:3,updated_at:'2026-12-17T20:00:00Z'},widgetar});
test('visa layout ritar kundens layout i en ram och märker dolda widgetar',async()=>{
  const{$,sok,anrop,w}=sida({[SOK]:{kunder:[k('a','k')]},'/api/admin/kunder/a':diagnos(),
    [LAYOUT]:layout(OV1,[{id:'1',typ:'templateTopLike',namn:'<img src=x onerror=1>',dold:false},{id:'2',typ:'templateLastX',namn:null,dold:true}]),
    [LAYOUT+'?overlay='+OV2]:layout(OV2,[{id:'3',typ:'templateTopGift',namn:null,dold:false}])});
  await sok('kund');assert.equal($('#kundVisaLayout').getAttribute('aria-expanded'),'false');
  $('#kundVisaLayout').click();await vanta();
  const src=new URL($('.kund-ram iframe').getAttribute('src'),'https://vyralive.app/');
  assert.equal(src.pathname,'/studio.html');assert.equal(src.searchParams.get('overlay'),'1');assert.equal(src.searchParams.get('kundvy'),'a');assert.equal(src.searchParams.get('kundlayout'),OV1);
  assert.equal(src.searchParams.has('access'),false);
  assert.match($('.kund-layouthuvud').textContent,/2 widgetar · 1 dold/);
  const rader=[...w.document.querySelectorAll('.kund-widgetar li')];
  assert.equal(rader.length,2);assert.equal($('.kund-widgetar img'),null);assert.equal(rader[0].querySelector('span').textContent,'<img src=x onerror=1>');
  assert.equal(rader[1].className,'dold');assert.match(rader[1].textContent,/Last X.*Dold, syns inte i OBS/);
  const val=$('#kundLayoutVal');val.value=OV2;val.dispatchEvent(new w.Event('change'));await vanta();
  assert.ok(anrop.includes('GET '+LAYOUT+'?overlay='+OV2));assert.equal(new URL($('.kund-ram iframe').getAttribute('src'),'https://x/').searchParams.get('kundlayout'),OV2);
  $('#kundVisaLayout').click();assert.equal($('.kund-ram'),null);assert.equal($('#kundVisaLayout').getAttribute('aria-expanded'),'false');assert.equal($('#kundVisaLayout').textContent,'Visa layout');w.close();
});
test('visa layout utan sparad layout säger det, och ett fel visas som text',async()=>{
  const a=sida({[SOK]:{kunder:[k('a','k')]},'/api/admin/kunder/a':diagnos(),[LAYOUT]:{overlays:[],overlay:null,widgetar:[]}});
  await a.sok('kund');a.$('#kundVisaLayout').click();await vanta();assert.match(a.$('#kundLayout').textContent,/ingen sparad layout/);assert.equal(a.$('.kund-ram'),null);a.w.close();
  const b=sida({[SOK]:{kunder:[k('a','k')]},'/api/admin/kunder/a':diagnos(),[LAYOUT]:new Error('<b>Plattformsadministratör krävs</b>')});
  await b.sok('kund');b.$('#kundVisaLayout').click();await vanta();assert.equal(b.$('#kundLayout b'),null);assert.match(b.$('#kundLayout').textContent,/Plattformsadministratör krävs/);b.w.close();
});

// FORMATET FÖLJER LAYOUTEN (2026-12-18). De flesta kör stående 1080 × 1920; en ram i 1920 × 1080
// visade en stående layout som en remsa i mitten. Ramen och texten följer nu layoutens format.
test('visa layout ritar stående layouter i 1080 × 1920 och liggande i 1920 × 1080',async()=>{
  const{$,sok,w}=sida({[SOK]:{kunder:[k('a','k')]},'/api/admin/kunder/a':diagnos(),
    [LAYOUT]:{...layout(OV1,[{id:'1',typ:'templateTopLike',namn:null,dold:false}]),format:'mobile'},
    [LAYOUT+'?overlay='+OV2]:{...layout(OV2,[{id:'3',typ:'templateTopGift',namn:null,dold:false}]),format:'widescreen'}});
  await sok('kund');$('#kundVisaLayout').click();await vanta();
  const ram=()=>{const f=$('.kund-ram iframe');return[f.getAttribute('width'),f.getAttribute('height')]};
  assert.deepEqual(ram(),['1080','1920']);assert.match($('#kundLayout .kund-forklaring').textContent,/1080 × 1920/);assert.match($('.kund-layouthuvud').textContent,/Stående/);
  const val=$('#kundLayoutVal');val.value=OV2;val.dispatchEvent(new w.Event('change'));await vanta();
  assert.deepEqual(ram(),['1920','1080']);assert.match($('#kundLayout .kund-forklaring').textContent,/1920 × 1080/);assert.match($('.kund-layouthuvud').textContent,/Liggande/);w.close();
});

// SUPPORTÅTKOMST: utan kundens samtycke finns inga knappar, bara en förklaring. Med samtycke får varje
// widget Visa i OBS eller Dölj, anropet bär layoutens version, och vyn hämtas igen efteråt.
test('utan supportåtkomst finns inga ändringsknappar, bara hur kunden ger tillgång',async()=>{
  const{$,sok,w}=sida({[SOK]:{kunder:[k('a','k')]},'/api/admin/kunder/a':diagnos(),
    [LAYOUT]:{...layout(OV1,[{id:'1',typ:'templateTopLike',namn:null,dold:false},{id:'2',typ:'templateLastX',namn:null,dold:true}]),supportAtkomst:null}});
  await sok('kund');$('#kundVisaLayout').click();await vanta();
  assert.equal(w.document.querySelectorAll('.kund-atgarder button').length,0);
  assert.match($('.kund-tillgang').textContent,/bara titta.*Ge supporten tillgång i ett dygn/);w.close();
});
test('med supportåtkomst visas och döljs widgetar, med layoutens version, och fel visas som text',async()=>{
  const s=sida({[SOK]:{kunder:[k('a','k')]},'/api/admin/kunder/a':diagnos(),
    [LAYOUT]:{...layout(OV1,[{id:'1',typ:'templateTopLike',namn:null,dold:false},{id:'2',typ:'templateLastX',namn:null,dold:true}]),supportAtkomst:{till:'2026-12-19T12:00:00Z'}},
    [LAYOUT+'?overlay='+OV1]:{...layout(OV1,[{id:'1',typ:'templateTopLike',namn:null,dold:false},{id:'2',typ:'templateLastX',namn:null,dold:false}]),supportAtkomst:{till:'2026-12-19T12:00:00Z'}}});
  const{$,sok,anrop,w}=s,kroppar=[],orig=w.VyraAuth.api;let svar=null;
  w.VyraAuth.api=async(p,o)=>{if(p.endsWith('/layout/andra')){anrop.push('POST '+p);kroppar.push(JSON.parse(o.body));if(svar)throw svar;return{ok:true,version:4}}return orig(p,o)};
  await sok('kund');$('#kundVisaLayout').click();await vanta();
  assert.match($('.kund-tillgang').textContent,/gett supporten tillgång/);
  const knappar=()=>[...w.document.querySelectorAll('.kund-widgetar li')].map(li=>[...li.querySelectorAll('.kund-atgarder button')].map(b=>b.textContent));
  assert.deepEqual(knappar(),[['Dölj'],['Visa i OBS']]);
  w.document.querySelector('li[data-id="2"] [data-atgard="visa"]').click();await vanta(40);
  assert.deepEqual(kroppar[0],{overlayId:OV1,version:3,widgetId:'2',atgard:'visa'});
  assert.ok(anrop.includes('GET '+LAYOUT+'?overlay='+OV1),'vyn hämtades inte igen efter ändringen');
  assert.deepEqual(knappar(),[['Dölj'],['Dölj']]);
  svar=new Error('<b>Layouten har ändrats</b>');
  w.document.querySelector('li[data-id="1"] [data-atgard="dolj"]').click();await vanta(40);
  assert.equal($('.kund-andrafel').textContent,'<b>Layouten har ändrats</b>');assert.equal($('.kund-andrafel b'),null);
  assert.equal(w.document.querySelector('li[data-id="1"] [data-atgard="dolj"]').disabled,false);w.close();
});

// LEDIG PLATS: "Flytta in i bilden" lägger inte widgeten ovanpå en annan widget.
const overlappar=(a,o,m=0)=>Math.min(a.x+a.b+m,o.x+o.b)-Math.max(a.x-m,o.x)>0&&Math.min(a.y+a.h+m,o.y+o.h)-Math.max(a.y-m,o.y)>0;
test('ledig plats: utan hinder läggs widgeten på närmaste plats inom bilden',()=>{
  const{w}=sida({});const p=w.VyraLedigPlats({mal:{x:-50,y:800,b:100,h:60},hinder:[],yta:{b:432,h:768}});
  assert.deepEqual({x:p.x,y:p.y,fri:p.fri},{x:0,y:708,fri:true});w.close();
});
test('ledig plats: står en annan widget där väljs närmaste lediga plats',()=>{
  const{w}=sida({});const yta={b:432,h:768},hinder=[{x:0,y:0,b:200,h:200},{x:180,y:40,b:120,h:120}];
  const mal={x:150,y:-30,b:100,h:80},p=w.VyraLedigPlats({mal,hinder,yta});
  const ny={x:p.x,y:p.y,b:mal.b,h:mal.h};assert.equal(p.fri,true);
  for(const o of hinder)assert.ok(!overlappar(ny,o),`hamnade ovanpå ${JSON.stringify(o)}: ${JSON.stringify(ny)}`);
  assert.ok(ny.x>=0&&ny.y>=0&&ny.x+ny.b<=yta.b&&ny.y+ny.h<=yta.h,'utanför bilden');
  // Närmast: ingen ledig plats på rutnätet ligger närmare målet (klämt in i bilden: 150,0).
  const avst=Math.hypot(p.x-150,p.y-0);
  for(let y=0;y<=yta.h-mal.h;y+=4)for(let x=0;x<=yta.b-mal.b;x+=4){if(Math.hypot(x-150,y)>=avst)continue;assert.ok(hinder.some(o=>overlappar({x,y,b:mal.b,h:mal.h},o)),`${x},${y} var ledig och närmare`)}
  w.close();
});
test('ledig plats: kant i kant med en annan widget är ledigt',()=>{
  const{w}=sida({});const p=w.VyraLedigPlats({mal:{x:22,y:800,b:410,h:40},hinder:[{x:60,y:420,b:159,h:308}],yta:{b:432,h:768}});
  assert.deepEqual({x:p.x,y:p.y,fri:p.fri},{x:22,y:728,fri:true});w.close();
});
test('ledig plats: är bilden full väljs platsen som överlappar minst',()=>{
  const{w}=sida({});const yta={b:432,h:768},hinder=[{x:0,y:0,b:432,h:700},{x:0,y:700,b:380,h:68}];
  const p=w.VyraLedigPlats({mal:{x:100,y:100,b:100,h:50},hinder,yta});
  assert.equal(p.fri,false);assert.ok(p.x>=300&&p.y>=690,`valde inte den minst täckta hörnan: ${p.x},${p.y}`);w.close();
});
