'use strict';
// BATTLE PÅ SKÄRM 2 (David 2026-12-27). Ett fönster som bara streamern ser: poängen, tiden, de som stöttar båda
// sidor, motståndarens chatt, dimma/handske och vilka som kan ha en booster kvar. Sidan heter battle.html och
// frågar /api/battle en gång i sekunden.
//
// TVÅ RUM, EN MATCH. Under dimma döljer TikTok motståndarens poäng för VÅRT rum, men inte för deras eget. När
// fönstret är öppet och en match pågår lyssnar appen därför även på motståndarens offentliga LIVE, som en vanlig
// tittare. Chatten kommer därifrån. Poängen går bara uppåt i en match, så det högsta talet från de två rummen gäller.
//
// ANSLUTER BARA NÄR DET BEHÖVS: fönstret öppet (frågat de senaste 8 s) och match pågår. Högst tre försök per match.
// Den vanliga anslutningen till streamerns eget rum rörs aldrig. Går sändningen via molnet har appen inga
// matchmeddelanden, och då öppnar den en egen lyssnare till streamerns rum så länge fönstret är öppet.
//
// GISSA INTE SIDAN. Utan streamerns eget id, eller med fler än två sidor, visas ingen poäng.
const { text, number, avatarOf } = require('./tiktok-fields');
const { lasPoang, tvaLag } = require('./matchpuls');

const OPPET_MS = 8000, EFTER_MATCH_MS = 120000, MAX_FORSOK = 3, VANTA_MS = 20000, EGEN_VANTA_MS = 30000;
const BEHOV_MS = 180000;     // Studion säger till var 30:e sekund; tre minuter tål en trög flik
const BOOSTER_MS = 5 * 86400000, AKTIV_MS = 600000, CHATT_MAX = 60, VARNING_MS = 60000, VARNING_ANTAL = 3;
// Ord för Boosting Glove och för att spara till slutet, på de språk VYRA möter mest.
const HANDSKE = /🧤|\b(handske\w*|gloves?|guantes?|luvas?|gants?|handschuh\w*|eldiven\w*)\b|قفاز|\b(spara|sparar)\b.{0,25}\b(slutet|sista)\b|\bsave\b.{0,25}\b(end|last)\b/i;

const karta = v => !v || typeof v !== 'object' ? []
  : Array.isArray(v) ? v.map(p => [String((p && p.key) ?? '').trim(), (p && p.value) || p || {}])
    : Object.keys(v).map(k => [k.trim(), v[k] || {}]);
const armelista = lag => Array.isArray(lag && lag.userArmies) ? lag.userArmies
  : Array.isArray(lag && lag.userArmies && lag.userArmies.userArmies) ? lag.userArmies.userArmies : [];
const bild = v => { const u = String(v || ''); return /^https:\/\//i.test(u) ? text(u, 1200) : ''; };
const bildAv = m => bild(m && ((m.urlList || m.url_list || m.urlListList || [])[0]));

// Kortet som används just nu. sida: vems poäng det hjälper. start och langd i TikToks klocka (sekunder).
const KORT = { 2: ['handske', 'useCriticalStrikeCard'], 12: ['handske', 'useVaultGloveCard'], 3: ['dimma', 'useSmokeCard'], 5: ['tid', 'useExtraTimeCard'] };
function lasKort(data) {
  const [typ, falt] = KORT[Number(data && data.msgType)] || [];
  const k = typ && data[falt];
  if (!k) return null;
  const info = k.cardInfo || {}, v = info.common || {};
  const start = Number(info.effectTimeSec ?? v.effectTimeSec) || 0, nu = Number(data.common && data.common.createTime) || 0;
  const avsandare = info.sendUser || v.sendUser;
  return {
    typ, battleId: text(data.battleId, 160),
    ankare: text(k.anchorId || info.toAnchorIdStr || info.toAnchorId || v.toAnchorIdStr || v.toAnchorId, 80).trim(),
    vantaMs: start && nu ? Math.min(600000, Math.max(0, start * 1000 - nu)) : 0,
    langdMs: Math.min(600, Math.max(1, number(info.effectLastDuration ?? v.effectLastDuration, 600) || 30)) * 1000,
    multipel: typ === 'handske' ? number(info.multiple ?? v.multiple, 100) : 0,
    userId: text(avsandare?.user?.userId || avsandare?.userId, 80), start
  };
}

function skapaBattle({ anslut, las = () => null, spara = () => {}, log = () => {}, nu = Date.now }) {
  let m = null, mitt = '', mittNamn = '', senastFragad = 0, behovTill = 0;
  const personer = new Map();   // ankar-id → {namn, visning, bild}
  const sedda = new Map();      // tittare i vårt rum → när de senast syntes
  let boosters = (() => { try { const b = las(); return Array.isArray(b && b.boosters) ? b.boosters : []; } catch (_) { return []; } })();
  const egen = { rum: null, namn: '', oppnar: false, nasta: 0 };
  const mot = { rum: null, matchId: '', oppnar: false, nasta: 0, forsok: 0, lage: 'av' };

  // Öppet: fönstret frågar varje sekund, eller så har Studion nyss sagt att Matchpoäng ska visa poängen under dimma.
  const oppet = () => nu() - senastFragad < OPPET_MS || nu() < behovTill;
  function sparaBoosters() { try { spara({ boosters }); } catch (e) { log('battle: kunde inte spara boosters:', e.message); } }

  function nyMatch(id) {
    m = { id, us: null, them: null, deSettAt: 0, slutAt: 0, klarAt: 0, flera: false, deId: '', vi: new Map(), de: new Map(), effekter: [], chatt: [], chattNr: 0, setta: new Set(), handskord: new Map(), varningAt: 0, belonad: false };
    stangMot();
    Object.assign(mot, { matchId: id, nasta: 0, forsok: 0 });
  }

  // Namnen på streamerna ligger på olika ställen i olika meddelanden. Allt som bär både id och användarnamn sparas,
  // och motståndaren slås sedan upp på sitt id — aldrig på ordningen.
  function samlaPersoner(o, djup = 0) {
    if (!o || typeof o !== 'object' || djup > 9) return;
    const namn = o.displayId || o.uniqueId, id = o.userId || o.idStr || o.id;
    if (typeof namn === 'string' && /^[\w.]{2,30}$/.test(namn) && id) {
      personer.set(String(id).trim(), { namn, visning: text(o.nickName || o.nickname, 120), bild: bildAv(o.avatarThumb) });
      if (personer.size > 300) personer.delete(personer.keys().next().value);
    }
    for (const v of Object.values(o)) if (v && typeof v === 'object') samlaPersoner(v, djup + 1);
  }

  function stod(tabell, lag) {
    for (const g of armelista(lag)) {
      const id = text(g && (g.userIdStr || g.userId), 80), poang = Math.floor(Number(g && g.score) || 0);
      if (!id || !(poang > 0)) continue;
      const anonym = !!g.isEnigma, forr = tabell.get(id);
      if (forr && forr.poang > poang) continue;
      tabell.set(id, { id, namn: anonym ? '' : text(g.nickname, 120), bild: anonym ? '' : bildAv(g.avatarThumb), poang, anonym });
    }
  }
  const topp = tabell => [...tabell.values()].sort((a, b) => b.poang - a.poang || (a.id < b.id ? -1 : 1));

  function taMatch(data) {
    if (!mitt) return;
    const id = text(data && (data.battleId || (data.battleSettings && data.battleSettings.battleId)), 160);
    if (!id) return;
    const sidor = karta(data.armies).filter(([k]) => k);
    const tv = tvaLag(data, mitt);
    if (!tv && sidor.length > 2) { if (!m || m.id !== id) nyMatch(id); m.flera = true; return; }
    const p = lasPoang(data, mitt);
    if (!p) return;
    // Ett sent meddelande från förra matchen får inte öppna den igen.
    if (!m || m.id !== id) { if (m && m.forra === id) return; const forra = m && m.id; nyMatch(id); m.forra = forra; }
    if (p.us != null) m.us = Math.max(m.us || 0, p.us);
    if (p.them != null) {
      if (p.them > 0 && p.them >= (m.them || 0)) m.deSettAt = nu();
      m.them = Math.max(m.them || 0, p.them);
    }
    if (p.kvar && !m.klarAt) m.slutAt = nu() + p.kvar * 1000;
    if (tv) {
      stod(m.vi, tv.vi); stod(m.de, tv.de);
      const mot0 = (tv.de.teamUser || [])[0];
      m.deId = text(mot0 && (mot0.userIdStr || mot0.userId), 80).trim();
    } else for (const [k, lag] of sidor) {
      if (k === mitt) stod(m.vi, lag);
      else { m.deId = k; stod(m.de, lag); }
    }
    if ((Number(data.triggerReason) === 2 || [5, 6].includes(Number(data.action))) && !m.klarAt) { m.klarAt = nu(); m.slutAt = 0; }
    // Boostern delas ut till de tre som gav mest åt den som vann. Bara slutlistan räknas.
    if (Number(data.triggerReason) === 2 && !m.belonad && m.us > (m.them || 0)) {
      m.belonad = true;
      for (const g of topp(m.vi).filter(x => !x.anonym).slice(0, 3)) laggBooster(g, false);
      sparaBoosters();
    }
  }
  function laggBooster(g, saker) {
    const matchId = m ? m.id : '', fanns = boosters.find(b => b.id === g.id && b.matchId === matchId);
    if (fanns) { fanns.saker = fanns.saker || saker; return; }
    boosters.push({ id: g.id, namn: g.namn, bild: g.bild, matchId, till: nu() + BOOSTER_MS, saker });
    if (boosters.length > 200) boosters.shift();
  }

  function taKort(data) {
    if (Number(data && data.msgType) === 4) {   // AWARD_CARD_NOTICE: TikTok säger ibland själv vem som fick
      let nya = 0;
      for (const a of (data.awardCardNotice && data.awardCardNotice.awardedUsers) || []) {
        const u = a && a.user; if (!u || !u.userId || (m && m.de.has(String(u.userId)))) continue;
        laggBooster({ id: text(u.userId, 80), namn: text(u.nickName || u.displayId, 120), bild: bildAv(u.avatarThumb) }, true); nya++;
      }
      log('battle: TikTok delade ut boosters, namn i meddelandet:', nya);
      if (nya) sparaBoosters();
      return;
    }
    const k = lasKort(data);
    if (!k || !m || k.battleId !== m.id || !mitt || !k.ankare) return;
    const nyckel = `${k.typ}:${k.ankare}:${k.start}:${k.userId}`;
    if (m.setta.has(nyckel)) return;   // samma kort kommer från båda rummen
    m.setta.add(nyckel);
    const start = nu() + k.vantaMs;
    if (k.ankare === mitt && k.userId) {
      const i = boosters.findIndex(b => b.id === k.userId);
      if (i >= 0) { boosters.splice(i, 1); sparaBoosters(); }
    }
    if (k.typ !== 'tid') m.effekter.push({ typ: k.typ, sida: k.ankare === mitt ? 'vi' : 'de', start, slut: start + k.langdMs, multipel: k.multipel });
  }

  const PERSONTYPER = new Set(['LINK_MIC_BATTLE', 'LINK_MIC_ARMIES', 'LINK_LAYER', 'LINK_MIC_METHOD', 'LINK_MESSAGE', 'LINK_STATE']);
  // Ett meddelande ur streamerns eget rum. ankarId: streamerns id, tomt tills rummet svarat.
  function taEmot(typ, data, ankarId) {
    try {
      if (ankarId) mitt = String(ankarId).trim();
      if (PERSONTYPER.has(typ)) samlaPersoner(data);
      if (typ === 'LINK_MIC_BATTLE' || typ === 'LINK_MIC_ARMIES') taMatch(data);
      else if (typ === 'LINK_MIC_BATTLE_ITEM_CARD') taKort(data);
      else if (!PERSONTYPER.has(typ)) {
        const id = String((data && data.user && (data.user.userId || data.user.id || data.user.idStr)) || '').trim();
        if (id) { sedda.delete(id); sedda.set(id, nu()); if (sedda.size > 5000) sedda.delete(sedda.keys().next().value); }
      }
    } catch (e) { log('battle: meddelande kunde inte läsas:', typ, e.message); }
  }
  // Ett meddelande ur motståndarens rum: bara match, kort och chatt. Tittarna där räknas aldrig som våra.
  function taEmotMot(typ, data, matchId) {
    if (!m || m.id !== matchId) return;
    try {
      if (typ === 'CHAT') return taChatt(data);
      const id = text(data && (data.battleId || (data.battleSettings && data.battleSettings.battleId)), 160);
      if (id !== m.id) return;
      if (typ === 'LINK_MIC_BATTLE' || typ === 'LINK_MIC_ARMIES') taMatch(data);
      else if (typ === 'LINK_MIC_BATTLE_ITEM_CARD' && Number(data.msgType) !== 4) taKort(data);
    } catch (e) { log('battle: motståndarens meddelande kunde inte läsas:', typ, e.message); }
  }
  function taChatt(data) {
    const rad = text(data && (data.content ?? data.comment), 300).trim();
    if (!rad) return;
    const u = data.user || {}, vem = text(u.nickname || u.nickName || u.uniqueId || u.displayId, 80);
    m.chatt.push({ id: ++m.chattNr, namn: vem, bild: bild(avatarOf(data)), text: rad });
    if (m.chatt.length > CHATT_MAX) m.chatt.shift();
    if (!HANDSKE.test(rad)) return;
    const t = nu();
    m.handskord.set(String(u.userId || u.id || vem), t);
    for (const [k, at] of m.handskord) if (t - at > VARNING_MS) m.handskord.delete(k);
    if (m.handskord.size >= VARNING_ANTAL) m.varningAt = t;
  }

  function stangMot() { const r = mot.rum; mot.rum = null; mot.lage = 'av'; try { r && r.stang(); } catch (_) {} }
  function stangEgen() { const r = egen.rum; egen.rum = null; try { r && r.stang(); } catch (_) {} }

  // Körs en gång i sekunden. sandning: { konto, egenAnslutning } — se local-server.js.
  async function puls(sandning) {
    const t = nu(), konto = text(sandning && sandning.konto, 100).trim().replace(/^@+/, '');
    if (konto && konto !== mittNamn) { if (mittNamn) { stangEgen(); stangMot(); m = null; mitt = ''; sedda.clear(); egen.nasta = 0; } mittNamn = konto; }
    // Streamerns eget rum, bara när appens vanliga anslutning inte redan lyssnar där.
    if (egen.rum && (sandning.egenAnslutning || !oppet())) stangEgen();
    if (!egen.rum && !egen.oppnar && oppet() && konto && sandning.live && !sandning.egenAnslutning && t >= egen.nasta) {
      egen.oppnar = true; egen.nasta = t + EGEN_VANTA_MS;
      let rum = null;
      try {
        rum = await anslut(konto, { eget: true, pa: (typ, d, ankarId) => { if (egen.rum === rum || !rum) taEmot(typ, d, ankarId); }, slut: () => { if (egen.rum === rum) egen.rum = null; } });
        if (konto === mittNamn && oppet()) egen.rum = rum; else rum.stang();
      } catch (e) { log('battle: kunde inte lyssna på eget rum:', e && e.message); }
      egen.oppnar = false;
    }
    // Motståndarens rum.
    const igang = m && !m.flera && (!m.klarAt || nu() - m.klarAt < EFTER_MATCH_MS);
    if (mot.rum && (!oppet() || !igang)) stangMot();
    const de = m && m.deId ? personer.get(m.deId) : null;
    if (igang && !m.klarAt && oppet() && de && !mot.rum && !mot.oppnar && mot.forsok < MAX_FORSOK && nu() >= mot.nasta) {
      const matchId = m.id;
      mot.oppnar = true; mot.forsok++; mot.nasta = nu() + VANTA_MS; mot.lage = 'ansluter';
      let rum = null;
      try {
        rum = await anslut(de.namn, { eget: false, pa: (typ, d) => taEmotMot(typ, d, matchId), slut: () => { if (mot.rum === rum) { mot.rum = null; mot.lage = 'av'; } } });
        if (m && m.id === matchId && oppet()) { mot.rum = rum; mot.lage = 'pa'; } else rum.stang();
      } catch (e) {
        log('battle: kunde inte lyssna på motståndaren:', e && e.message);
        if (m && m.id === matchId) mot.lage = mot.forsok >= MAX_FORSOK ? 'gick-inte' : 'ansluter';
      }
      mot.oppnar = false;
    }
  }

  function status() {
    senastFragad = nu();
    const t = nu(), ut = { boosters: [] };
    const kvarande = boosters.filter(b => b.till > t);
    if (kvarande.length !== boosters.length) { boosters = kvarande; sparaBoosters(); }
    const perPerson = new Map();
    for (const b of boosters) {
      const p = perPerson.get(b.id);
      if (p) { p.antal++; p.kvarMs = Math.min(p.kvarMs, b.till - t); p.saker = p.saker || !!b.saker; }
      else perPerson.set(b.id, { namn: b.namn, bild: b.bild, saker: !!b.saker, antal: 1, kvarMs: b.till - t, aktiv: t - (sedda.get(b.id) || 0) < AKTIV_MS });
    }
    ut.boosters = [...perPerson.values()].sort((a, b) => b.aktiv - a.aktiv || a.kvarMs - b.kvarMs).slice(0, 30);
    if (!m) return { lage: 'vantar', ...ut };
    if (m.flera) return { lage: 'flera', ...ut };
    const effekter = m.klarAt ? [] : m.effekter.filter(e => e.start <= t && e.slut > t)
      .map(e => ({ typ: e.typ, sida: e.sida, kvar: Math.ceil((e.slut - t) / 1000), multipel: e.multipel }));
    const dimma = !m.klarAt && m.effekter.find(e => e.typ === 'dimma' && e.sida === 'de' && e.start <= t && e.slut > t);
    const de = personer.get(m.deId);
    const rad = g => ({ namn: g.namn, bild: g.bild, poang: g.poang, anonym: g.anonym });
    return {
      lage: m.klarAt ? 'klar' : 'match', id: m.id, us: m.us || 0, them: m.them || 0,
      kvar: m.slutAt > t ? Math.ceil((m.slutAt - t) / 1000) : 0,
      // Under dimman utan en enda ny siffra: talet är det senast kända, inte det rätta.
      osaker: !!dimma && m.deSettAt < dimma.start,
      effekter, vi: topp(m.vi).slice(0, 8).map(rad), de: topp(m.de).slice(0, 8).map(rad),
      motstandare: de ? { namn: de.visning || de.namn, bild: de.bild } : null,
      chatt: { lage: mot.lage, rader: m.chatt },
      varning: !m.klarAt && t - m.varningAt < VARNING_MS, ...ut
    };
  }
  // POÄNGEN UNDER DIMMA till widgeten Matchpoäng (David 2026-12-27). Egna fält: scoreThem är 0 så att en widget
  // utan reglaget aldrig får den dolda siffran, för widgeten tar alltid det högsta talet.
  function behovs() { behovTill = nu() + BEHOV_MS; }
  function dimmaPoang() {
    const t = nu();
    if (!m || m.flera || m.klarAt || t >= behovTill) return null;
    const d = m.effekter.find(e => e.typ === 'dimma' && e.sida === 'de' && e.start <= t && e.slut > t);
    if (!d || m.them == null) return null;
    const kvar = m.slutAt > t ? Math.ceil((m.slutAt - t) / 1000) : 0;
    return { battleId: m.id, scoreUs: m.us || 0, scoreThem: 0, ...(kvar ? { remainingSec: kvar } : {}),
      mistSec: Math.ceil((d.slut - t) / 1000), mistScore: m.them, mistOld: m.deSettAt < d.start };
  }
  function stang() { stangEgen(); stangMot(); }
  return { taEmot, puls, status, behovs, dimmaPoang, stang };
}

module.exports = { skapaBattle, lasKort, HANDSKE };
