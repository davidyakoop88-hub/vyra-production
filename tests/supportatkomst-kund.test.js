'use strict';
// SUPPORTÅTKOMST i kundens studio (support-client.js, server/kundhjalp.js). Kunden ger supporten
// rätt att rätta layouten i 24 timmar under Support, ser vad supporten ändrat och kan ta bort
// tillgången både där och i banderollen som visas överst så länge tillgången gäller.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const ROT=path.join(__dirname,'..'),KLIENT=fs.readFileSync(path.join(ROT,'support-client.js'),'utf8');
const VAG='/api/workspaces/ws1/support-access';
const vanta=(ms=20)=>new Promise(r=>setTimeout(r,ms));
function studio({roll='owner',url='https://vyralive.app/studio.html',lage={aktiv:null,andringar:[]}}={}){
  const dom=new JSDOM('<!doctype html><body><aside><button data-extra="support">Support</button></aside><h1 id="title"></h1><main id="view"></main></body>',{runScripts:'outside-only',url});
  const w=dom.window,anrop=[];let nu=lage;
  w.VyraAuth={currentUser:()=>({id:'u1'}),lastDetail:()=>({workspaces:[{id:'ws1',role:roll}]}),
    api:async(p,o={})=>{const m=o.method||'GET';anrop.push(m+' '+p);
      if(p===VAG&&m==='POST'){nu={aktiv:{till:'2026-12-19T12:00:00Z',sedan:'2026-12-18T12:00:00Z'},andringar:[]};return{ok:true,...nu}}
      if(p===VAG&&m==='DELETE'){nu={aktiv:null,andringar:[]};return{ok:true,borttagen:true}}
      if(p===VAG)return{ok:true,...nu};
      if(p==='/api/support/tickets')return{ok:true,tickets:[]};return{ok:true}}};
  w.toast=()=>{};w.eval(KLIENT);
  const $=s=>w.document.querySelector(s);
  return{w,$,anrop,oppna:async()=>{$('[data-extra="support"]').click();await vanta()}};
}

test('utan tillgång: ingen banderoll, och ägaren kan ge supporten tillgång i 24 timmar',async()=>{
  const{$,anrop,oppna}=studio();await vanta();
  assert.ok(anrop.includes('GET '+VAG));assert.equal($('.support-banderoll'),null);
  await oppna();assert.match($('.support-tillgang').textContent,/Låt supporten rätta din layout.*ett dygn/);
  $('.support-tillgang-knapp').click();await vanta();
  assert.ok(anrop.includes('POST '+VAG));
  assert.match($('.support-tillgang').textContent,/Supporten har tillgång till din layout.*Tillgången gäller fram till/);
  assert.match($('.support-banderoll').textContent,/VYRA-supporten har tillgång till din layout fram till/);
});
test('med tillgång: ändringarna listas som text, och banderollens knapp tar bort tillgången',async()=>{
  const{$,anrop,oppna,w}=studio({lage:{aktiv:{till:'2026-12-19T12:00:00Z',sedan:'2026-12-18T12:00:00Z'},andringar:[{atgard:'flytta',widget:'<img src=x onerror=1>',created_at:'2026-12-18T13:00:00Z'},{atgard:'visa',widget:'Heart Me Goal',created_at:'2026-12-18T12:30:00Z'}]}});
  await vanta();assert.ok($('.support-banderoll'),'banderollen visas inte medan tillgången gäller');
  await oppna();const rader=[...w.document.querySelectorAll('.support-andringar li > span')].map(s=>s.textContent);
  assert.deepEqual(rader,['Flyttade in i bilden <img src=x onerror=1>','Visade Heart Me Goal']);assert.equal($('.support-andringar img'),null);
  $('.support-banderoll button').click();await vanta();
  assert.ok(anrop.includes('DELETE '+VAG));assert.equal($('.support-banderoll'),null);
  assert.match($('.support-tillgang').textContent,/Låt supporten rätta din layout/);
});
test('den som inte är ägare ser läget men kan inte ge tillgång',async()=>{
  const{$,oppna}=studio({roll:'viewer'});await vanta();await oppna();
  assert.equal($('.support-tillgang-knapp'),null);assert.match($('.support-tillgang').textContent,/Bara kontots ägare/);
});
test('i OBS-läget frågar sidan aldrig efter tillgången och ritar ingen banderoll',async()=>{
  const{$,anrop}=studio({url:'https://vyralive.app/studio.html?overlay=1&access=x',lage:{aktiv:{till:'2026-12-19T12:00:00Z'},andringar:[]}});await vanta();
  assert.ok(!anrop.some(a=>a.includes('support-access')));assert.equal($('.support-banderoll'),null);
});
