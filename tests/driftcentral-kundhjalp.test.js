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
