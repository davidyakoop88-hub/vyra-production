'use strict';
// LÄNKEN TILL APPEN I MEJLEN (kontosidan på mobil och Mac, konto.js).
//
// Mejlet får bara gå till kontots EGEN adress, vad än kroppen säger, och högst tre gånger i timmen.
// Rutten provas mot riktig Postgres och Redis, mejltexten utan dem.
const test = require('node:test'), assert = require('node:assert/strict');
const net = require('node:net');
const { message } = require('../notifications');

test('mejlet leder till butiken när länken finns, annars till kontosidan', () => {
  const fore = process.env.DESKTOP_STORE_URL;
  try {
    process.env.DESKTOP_STORE_URL = 'https://apps.microsoft.com/detail/ABCDEFGHIJKL';
    assert.ok(message('app_link').text.includes('https://apps.microsoft.com/detail/ABCDEFGHIJKL'));
    assert.match(message('app_link').html, /Ladda ner appen/);
    delete process.env.DESKTOP_STORE_URL;
    assert.match(message('app_link').text, /\/konto\.html/);
    process.env.DESKTOP_STORE_URL = 'https://exempel.invalid/app';
    assert.doesNotMatch(message('app_link').text, /exempel\.invalid/);
  } finally { if (fore === undefined) delete process.env.DESKTOP_STORE_URL; else process.env.DESKTOP_STORE_URL = fore }
});

const DB_URL = process.env.TEST_DATABASE_URL || '', REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
if (DB_URL) process.env.DATABASE_URL = DB_URL;
process.env.TIKTOK_INGEST_TOKEN = process.env.TIKTOK_INGEST_TOKEN || 'prov-ingest-token-0123456789';
process.env.APP_ENCRYPTION_KEY = process.env.APP_ENCRYPTION_KEY || Buffer.alloc(32, 13).toString('base64url');
const redisSvarar = () => new Promise(klar => {
  const u = new URL(REDIS_URL), s = net.connect({ host: u.hostname, port: Number(u.port) || 6379 });
  const av = svar => { s.destroy(); klar(svar) };
  s.once('connect', () => av(true)); s.once('error', () => av(false)); s.setTimeout(1500, () => av(false));
});

test('rutten mejlar kontots egen adress, högst tre gånger i timmen', { timeout: 30000 }, async t => {
  if (!DB_URL || !await redisSvarar()) { t.skip('BLOCKERAT: ingen isolerad Postgres eller Redis.'); return }
  const S = require('../security'), { pool } = require('../db'), { server, eventBus } = require('../index');
  const id = require('crypto').randomUUID(), epost = id + '@t.invalid', ra = S.token(), csrf = S.token();
  try {
    await pool.query("INSERT INTO users (id,email,password_hash,display_name,email_verified_at) VALUES ($1,$2,$3,'applank',now())", [id, epost, S.hashPassword('Prov-Losenord-9134!')]);
    await pool.query("INSERT INTO sessions (user_id,token_hash,csrf_hash,expires_at,mfa_verified_at) VALUES ($1,$2,$3,now()+interval '1 hour',now())", [id, S.digest(ra), S.digest(csrf)]);
    await new Promise(klar => server.listen(0, '127.0.0.1', klar));
    const anrop = cookie => fetch(`http://127.0.0.1:${server.address().port}/api/auth/app-lank`, { method: 'POST', headers: { 'content-type': 'application/json', cookie, 'x-vyra-csrf': csrf }, body: JSON.stringify({ email: 'nagon-annan@t.invalid' }) }).then(async r => { await r.text(); return r.status });
    assert.equal(await anrop(''), 401);
    const svar = []; for (let i = 0; i < 4; i++) svar.push(await anrop('vyra_session=' + ra));
    assert.deepEqual(svar, [202, 202, 202, 429]);
    const rader = (await pool.query("SELECT recipient FROM notification_outbox WHERE template='app_link' AND dedupe_key LIKE $1", [`app-link:${id}:%`])).rows;
    assert.deepEqual(rader.map(r => r.recipient), [epost, epost, epost]);
  } finally {
    await pool.query('DELETE FROM notification_outbox WHERE dedupe_key LIKE $1', [`app-link:${id}:%`]);
    await pool.query('DELETE FROM sessions WHERE user_id=$1', [id]); await pool.query('DELETE FROM users WHERE id=$1', [id]);
    await new Promise(klar => { server.close(klar); server.closeAllConnections() });
    await eventBus.close().catch(() => {}); await pool.end();
  }
});
