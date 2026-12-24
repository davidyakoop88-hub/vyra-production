'use strict';
// KUNDNUMMER (2026-12-23): sex siffror som kunden läser upp för supporten. Unika, hittas i driftcentralen
// och följer med supportmejlet. Databasdelen körs mot riktig Postgres.
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const DB_URL=process.env.TEST_DATABASE_URL||'';if(DB_URL)process.env.DATABASE_URL=DB_URL;
const Support=require('../support'),Kundhjalp=require('../kundhjalp'),Notifications=require('../notifications');

test('numret visas som VY-123456 och läses tillbaka så som en kund skriver det',()=>{
  assert.equal(Support.kundnummer(123456),'VY-123456');
  for(const fel of [null,undefined,99999,1000000,'123456'])assert.equal(Support.kundnummer(fel),null);
  for(const s of ['VY-123456','vy123456','123456','123 456',' VY 123-456 '])assert.equal(Support.lasKundnummer(s),123456,s);
  for(const s of ['','12345','1234567','012345','kund123456','a@b.se'])assert.equal(Support.lasKundnummer(s),null,s);
});
test('spridningen ger inga dubbletter bland de första 200 000 kunderna',()=>{
  const sedda=new Set();for(let i=1;i<=200000;i++)sedda.add(100000+(i*7368787)%900000);
  assert.equal(sedda.size,200000);assert.ok(Math.min(...[...sedda].slice(0,1000))>=100000);
});
test('supportmejlet har med kundnumret, och klarar sig utan',()=>{
  const p={ticketId:'x',category:'technical',subject:'Hjälp',message:'Det står still',email:'k@t.invalid'};
  const med=Notifications.message('support_ticket_new',{...p,kundnummer:'VY-123456'}),utan=Notifications.message('support_ticket_new',p);
  assert.match(JSON.stringify(med),/Kundnummer: VY-123456/);assert.doesNotMatch(JSON.stringify(utan),/Kundnummer/);
});
test('databasen ger varje konto ett eget nummer och sökningen hittar det',{timeout:60000},async t=>{
  if(!DB_URL)return t.skip('BLOCKERAT: ingen isolerad Postgres.');
  const {pool}=require('../db'),c=await pool.connect();
  try{
    await c.query('BEGIN');const nr=[];
    for(let i=0;i<5;i++){const u=crypto.randomUUID();
      nr.push((await c.query("INSERT INTO users(id,email,password_hash,display_name) VALUES($1,$2,'x','Kundnummerprov') RETURNING kundnummer",[u,`kn-${u}@t.invalid`])).rows[0].kundnummer);
      await c.query("INSERT INTO workspaces(name,owner_user_id) VALUES('kn',$1)",[u])}
    assert.equal(new Set(nr).size,5);assert.ok(nr.every(n=>n>=100000&&n<=999999));
    const traff=await Kundhjalp.sok(c,'VY-'+nr[2]);
    assert.equal(traff[0].kundnummer,'VY-'+nr[2]);
    await assert.rejects(c.query('UPDATE users SET kundnummer=$1 WHERE kundnummer=$2',[nr[0],nr[1]]),/users_kundnummer_idx/);
  }finally{await c.query('ROLLBACK').catch(()=>{});c.release();await pool.end()}
});
