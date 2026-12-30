#!/usr/bin/env node
'use strict';
// SPELAR UPP EN INSPELAD LIVE GENOM APPENS EGEN ANSLUTNING (2026-12-30).
//
//   node scripts/prova-live.js <inspelning.jsonl> [fler filer]
//
// David live 2026-12-30: appens anslutning läste 0 likes och gav varje gåva fel bild, fast alla prov var gröna.
// Proven använde påhittade meddelanden med de gamla fältnamnen. Här går TikToks riktiga meddelanden genom
// electron-app/tiktok-service.js, och svaret jämförs med det råa meddelandet och med servern (normalizer.js).
// Kör den mot en färsk inspelning (scripts/spela-in-live.js) före varje ny appversion.
const fs = require('fs'), path = require('path'), Module = require('module'), { EventEmitter } = require('events');
const N = require('../tiktok-bridge/normalizer.js');
const TJANST = path.join(__dirname, '..', 'electron-app', 'tiktok-service.js');

function lasInspelning(fil) {
  const rader = [];
  for (const rad of fs.readFileSync(fil, 'utf8').split('\n')) {
    if (!rad.trim()) continue;
    let r; try { r = JSON.parse(rad); } catch { continue; }
    if (r && r.typ && !String(r.typ).startsWith('_') && r.nyttolast) rader.push({ typ: r.typ, vid: Date.parse(r.vid) || 0, data: r.nyttolast });
  }
  return rader;
}

// Hela tjänsten, med ett bibliotek som skickar det vi säger åt det.
async function oppnaTjansten(tjanstFil) {
  let koppling;
  class TikTokLiveConnection extends EventEmitter {
    constructor() { super(); koppling = this; }
    async connect() { return { roomId: '1' }; }
    async disconnect() {}
  }
  const namn = new Proxy({}, { get: (_, k) => String(k) }), riktig = Module._load;
  Module._load = function (n, ...rest) {
    return n === 'tiktok-live-connector' ? { TikTokLiveConnection, WebcastEvent: namn, ControlEvent: namn } : riktig.call(this, n, ...rest);
  };
  let modul;
  try { delete require.cache[tjanstFil]; modul = require(tjanstFil); } finally { Module._load = riktig; delete require.cache[tjanstFil]; }
  const ut = [];
  const tjanst = modul.createTikTokService({ onEvent: e => ut.push(e), onStatus() {}, log() {} });
  await tjanst.connect('streamern');
  return { ut, skicka: (typ, data) => { const fran = ut.length; koppling.emit(typ, data); return ut.slice(fran); }, stang: () => tjanst.disconnect() };
}

async function provaLive(rader, { tjanstFil = TJANST } = {}) {
  const t = await oppnaTjansten(tjanstFil);
  const antal = {}, fel = new Map(), riktigNu = Date.now;
  const felet = (text, exempel) => { const f = fel.get(text) || { text, antal: 0, exempel }; f.antal++; fel.set(text, f); };
  const summa = { likes: 0 };
  try {
    for (const { typ, vid, data } of rader) {
      antal[typ] = (antal[typ] || 0) + 1;
      if (vid) Date.now = () => vid;                             // combons tidsgränser räknas i inspelningens tid
      let svar;
      try { svar = t.skicka(typ, data); } catch (e) { felet(`${typ}: appen kraschade (${e.message})`); continue; }
      if (typ === 'LIKE') {
        const l = svar.find(e => e.type === 'likes'), s = N.likeFields(data);
        if (!l) { felet('LIKE: kom inte fram'); continue; }
        summa.likes += l.count;
        if (!(l.count > 0)) felet('LIKE: antalet är 0', Object.keys(data).join(','));
        if (l.count !== s.count || l.points !== s.points) felet('LIKE: appen och servern räknar olika', `${l.count}/${l.points} mot ${s.count}/${s.points}`);
      }
      if (typ === 'GIFT') for (const g of svar.filter(e => e.type === 'gift' || e.type === 'streakstart')) {
        const s = N.giftFields(data);
        if (!g.giftImage) felet('GIFT: bilden saknas', g.giftName);
        if (!g.giftName) felet('GIFT: namnet saknas');
        if (!(g.diamonds > 0)) felet('GIFT: värdet är 0', g.giftName);
        for (const falt of ['giftId', 'giftName', 'giftImage', 'giftVideo', 'diamonds', 'count'])
          if (String(g[falt] ?? '') !== String(s[falt] ?? '')) felet(`GIFT: ${falt} skiljer mellan appen och servern`, `${g[falt]} mot ${s[falt]}`);
      }
      if (['GIFT', 'LIKE', 'CHAT', 'MEMBER', 'FOLLOW', 'SHARE'].includes(typ)) for (const e of svar)
        if (e.type !== 'subscriberemote' && !e.username && !e.isAnonymous) felet(`${typ}: tittarens namn saknas`);
      if (['CHAT', 'MEMBER', 'FOLLOW', 'SHARE'].includes(typ) && !svar.length) felet(`${typ}: kom inte fram`);
    }
  } finally { Date.now = riktigNu; await t.stang(); }
  return { antal, summa, fel: [...fel.values()] };
}

module.exports = { lasInspelning, provaLive };

if (require.main === module) (async () => {
  const filer = process.argv.slice(2);
  if (!filer.length) { console.error('Ange en inspelning: node scripts/prova-live.js <fil.jsonl>'); process.exit(2); }
  let rott = false;
  for (const fil of filer) {
    const r = await provaLive(lasInspelning(fil));
    console.log(`${path.basename(fil)}: ${JSON.stringify(r.antal)}, ${r.summa.likes} likes`);
    if (!r.antal.GIFT || !r.antal.LIKE) { console.log('  RÖTT: inspelningen saknar gåvor eller likes, så den bevisar inget'); rott = true; }
    for (const f of r.fel) { rott = true; console.log(`  RÖTT ${f.antal} st: ${f.text}${f.exempel ? ' (' + f.exempel + ')' : ''}`); }
  }
  console.log(rott ? 'Appen läser inte allt rätt.' : 'Allt stämmer.');
  process.exit(rott ? 1 : 0);
})();
