'use strict';
// MATCHPOÄNGEN UNDER MATCHEN (2026-12-23) — till widgeten Matchpoäng (battle-poang.js).
//
// `battle` kommer vid matchens start och slut och bär poängen som den var då. Under matchen ligger
// den löpande poängen i LINK_MIC_ARMIES, som fyrar hundratals gånger per match (docs/live-verifiering.md
// punkt 4: armies[<ankar-id>].hostscore). Den får INTE skickas som `battle`: battle-mvp-session.js hade
// öppnat och stängt sin session varje varv. Därför en egen typ, `matchscore`, som bara widgeten läser.
//
// HÖGST FYRA GÅNGER I SEKUNDEN (en gång före 2026-12-29: var tionde poäng väntade 0,4–1 s i onödan, och
// fyra gånger ger bara 223 utskick i stället för 220 på samma matcher), och det senaste talet kommer alltid fram: ett tal som hölls tillbaka
// skickas när kvarten gått. Oförändrad poäng skickas om var 10:e sekund, så att en OBS-källa som
// laddas om mitt i matchen får rätt siffror.
//
// GISSA INTE SIDAN. Utan streamerns eget id, utan vår sida i kartan eller med fler än två sidor skickas
// ingenting. Hellre en tyst widget än motståndarens poäng som vår.
//
// SAMMA FIL FINNS I electron-app/matchpuls.js. Paketen byggs var för sig och kan inte dela kod;
// tiktok-bridge/test/matchpuls.test.js kräver att de två är identiska.
//
// LAGMATCHER, 2 MOT 2 (uppmätt 2026-12-29, två matcher, 109 meddelanden): lagen står i teamArmies, med lagets
// poäng i teamTotalScore och var och ens i teamUser[].score. `armies` duger inte där: kartan bär ibland en
// LAGKOMPIS id med MOTSTÅNDARNAS poäng, så den som inte var lagets första fick poängen ombytt (23 av 23).
// Därför läses teamArmies först. Bilderna står bara i LINK_MIC_BATTLE (anchorsInfo), vid start och slut, och
// skickas högst var 10:e sekund: adresserna är långa och widgeten minns dem.
const MELLAN_MS = 250, OM_MS = 10000, BILD_MS = 10000;

const karta = v => !v || typeof v !== 'object' ? []
  : Array.isArray(v) ? v.map(p => [String((p && p.key) ?? ''), (p && p.value) || p || {}])
    : Object.keys(v).map(k => [k, v[k] || {}]);

function kvarSek(data) {
  const s = (data && data.battleSettings) || {};
  const start = Number(s.startTimeMs), langd = Number(s.duration), nu = Number(data && data.common && data.common.createTime);
  if (!(start > 1e12 && langd > 0 && langd <= 3600 && nu > 1e12)) return null;
  const kvar = Math.round((start + langd * 1000 - nu) / 1000);
  return kvar > 0 && kvar <= 3600 ? kvar : null;
}

const heltal = v => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) || n < 0 ? null : Math.min(1e12, Math.floor(n)); };
const idAv = u => String((u && (u.userIdStr || u.userId)) || '').trim();

// 2 MOT 2 (uppmätt 2026-12-29). `armies` har två sidor även då, men nyckeln är någon av de fyra värdarna och byts
// mellan meddelanden: lagkompisens id har stått på MOTSTÅNDARNAS poäng (792–156 i stället för 156–792). `teamArmies`
// säger vilka som är i vilket lag. Svaret är {vi, de}, eller null i 1 mot 1, där allt läses som förut.
function tvaLag(data, mittAnkarId) {
  const ankare = String(mittAnkarId || '').trim();
  const lag = karta(data && data.teamArmies).map(p => p[1]);
  const har = l => (Array.isArray(l.teamUser) ? l.teamUser : []).some(u => String((u && (u.userIdStr || u.userId)) || '').trim() === ankare);
  if (!ankare || lag.length !== 2 || !lag.some(l => Array.isArray(l.teamUser) && l.teamUser.length > 1)) return null;
  const vi = lag.find(har), de = lag.find(l => l !== vi);
  return vi && !har(de) ? { vi, de } : null;
}

// Lagens spelare i 2 mot 2: {us: [{id, poang}], them: […]}. Null i 1 mot 1.
function lasLag(data, mittAnkarId) {
  const tv = tvaLag(data, mittAnkarId);
  if (!tv) return null;
  const spelare = t => (Array.isArray(t.teamUser) ? t.teamUser : []).map(u => ({ id: idAv(u), poang: heltal(u && u.score) || 0 })).filter(u => u.id).slice(0, 4);
  return { us: spelare(tv.vi), them: spelare(tv.de) };
}

// Deltagarnas bilder: [[ankar-id, adress]].
function lasBilder(data) {
  return karta(data && data.anchorsInfo).map(([id, v]) => {
    const u = (v && v.user) || {}, b = u.avatarThumb || {}, adress = String((b.urlList || b.url_list || [])[0] || '');
    return [String(id || u.userId || '').trim(), adress];
  }).filter(([id, a]) => id && /^https:\/\//i.test(a) && a.length <= 1200);
}

// {battleId, us, them, kvar} — us/them är null när sidan inte står i just den här nyttolasten.
function lasPoang(data, mittAnkarId) {
  const ankare = String(mittAnkarId || '').trim();
  const battleId = String((data && (data.battleId ?? (data.battleSettings && data.battleSettings.battleId))) || '').slice(0, 160);
  if (!ankare || !battleId) return null;
  const tv = tvaLag(data, ankare);
  if (tv) return { battleId, us: heltal(tv.vi.teamTotalScore), them: heltal(tv.de.teamTotalScore), kvar: kvarSek(data) };
  // Lagmatch där vi inte hittar vårt eget lag: hellre tyst än fel sida.
  if (karta(data.teamArmies).some(([, t]) => Array.isArray(t.teamUser) && t.teamUser.length > 1)) return null;
  const lag = karta(data.armies).filter(([id]) => id.trim());
  if (!lag.length || lag.length > 2) return null;
  const vart = lag.find(([id]) => id.trim() === ankare), andra = lag.find(p => p !== vart);
  if (lag.length === 2 && !vart) return null;
  const tal = p => heltal(p && p[1].hostscore);
  return { battleId, us: tal(vart), them: tal(andra), kvar: kvarSek(data) };
}

function skapaMatchpuls({ skicka, nu = Date.now, vanta = setTimeout, avbryt = clearTimeout }) {
  let match = null, timer = null;
  const bilder = new Map();                                // ankar-id → adress; samma folk möts ofta flera gånger
  function lagUt() {
    if (!match.lag) return {};
    const med = nu() - match.bildAt >= BILD_MS || match.nyBild;
    if (med) { match.bildAt = nu(); match.nyBild = false; }
    const sida = s => s.map(p => ({ id: p.id, score: p.poang, ...(med && bilder.has(p.id) ? { image: bilder.get(p.id) } : {}) }));
    return { teams: { us: sida(match.lag.us), them: sida(match.lag.them) } };
  }
  function ut() {
    if (timer) { avbryt(timer); timer = null; }
    if (!match || match.us == null) return;
    match.at = nu(); match.skickat = match.us + '/' + match.them;
    const kvar = match.slutAt ? Math.round((match.slutAt - nu()) / 1000) : 0;
    skicka({ battleId: match.id, scoreUs: match.us, scoreThem: match.them, ...(kvar > 0 ? { remainingSec: kvar } : {}), ...lagUt() }, match.data);
  }
  function taEmot(data, mittAnkarId) {
    let nyBild = false;
    for (const [id, a] of lasBilder(data)) { if (!bilder.has(id)) nyBild = true; bilder.delete(id); bilder.set(id, a); }
    while (bilder.size > 40) bilder.delete(bilder.keys().next().value);
    const p = lasPoang(data, mittAnkarId);
    if (!p) return;
    if (!match || match.id !== p.battleId) {
      if (timer) { avbryt(timer); timer = null; }
      match = { id: p.battleId, us: null, them: 0, at: 0, skickat: '', slutAt: 0, data: null, lag: null, bildAt: -Infinity, nyBild: false };
    }
    if (nyBild) match.nyBild = true;
    const lag = lasLag(data, mittAnkarId);
    if (lag) match.lag = lag;
    // 1 mot 1: sidorna står i armies, en spelare på varje.
    else if (!match.lag) {
      const id = String(mittAnkarId).trim(), andra = karta(data.armies).map(([k]) => k.trim()).filter(k => k && k !== id);
      if (andra.length === 1) match.lag = { us: [{ id, poang: 0 }], them: [{ id: andra[0], poang: 0 }] };
    }
    if (p.us != null) match.us = p.us;
    if (p.them != null) match.them = p.them;
    if (p.kvar) match.slutAt = nu() + p.kvar * 1000;
    match.data = data;
    if (match.us == null) return;
    const sedan = nu() - match.at;
    // triggerReason 2 = matchen är slut: slutställningen väntar inte.
    if (Number(data.triggerReason) === 2) return ut();
    if (match.skickat === match.us + '/' + match.them && sedan < OM_MS) return;
    if (sedan >= MELLAN_MS) return ut();
    if (!timer) { timer = vanta(ut, MELLAN_MS - sedan); if (timer && typeof timer.unref === 'function') timer.unref(); }
  }
  function stoppa() { if (timer) avbryt(timer); timer = null; match = null; }
  return { taEmot, stoppa };
}

module.exports = { lasPoang, tvaLag, lasLag, lasBilder, skapaMatchpuls, MELLAN_MS, OM_MS };
