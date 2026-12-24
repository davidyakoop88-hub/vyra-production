'use strict';
// CHATTBOTEN (David 2026-12-25: "Välkommen ... Tack för ros @batbotiii", "allt kommer från mitt konto",
// "bara en gång"). VYRA skriver i kundens egen TikTok-chatt, från kundens eget konto.
//
// Den här filen bestämmer VAD som skrivs och NÄR. Själva skrivandet ligger i tiktok-chatt.js. Inget nät och
// inget Electron här, så att reglerna går att prova med en egen klocka.
//
// REGLERNA:
//   1. AVSTÄNGD FRÅN BÖRJAN. Ingen får meddelanden skrivna i sitt namn utan att ha slagit på det.
//   2. BARA RIKTIGA HÄNDELSER. Ett testevent från Studion får aldrig bli ett meddelande i en riktig chatt.
//   3. VARJE PERSON VÄLKOMNAS EN GÅNG PER LIVE, även efter en omstart av appen.
//   4. HÖGST ETT MEDDELANDE VAR 30:E SEKUND. De som kommer samtidigt delar på ett meddelande. Tack går före.
//   5. TVÅ MEDDELANDEN I RAD SOM INTE SYNS I CHATTEN, eller en robotkontroll: stanna och säg det.
const MAX_TECKEN = 100, VILA_MS = 30000, SAMLA_MS = 3000, LIVE_SLUT_MS = 30 * 60000;
const VALKOMMEN_GAMMAL_MS = 180000, GAVA_GAMMAL_MS = 300000, GAMMAL_HANDELSE_MS = 120000, SYNS_MS = 12000;
const STANDARD = Object.freeze({ pa: false, valkommen: true, tack: true,
  valkommenText: 'Välkommen {namn}!', tackText: 'Tack för {gåva} {namn}!', sprak: 'sv' });
// En kund med engelsk Studio får engelska standardtexter. En egen text byts aldrig.
const TEXTER = { sv: { valkommenText: STANDARD.valkommenText, tackText: STANDARD.tackText }, en: { valkommenText: 'Welcome {name}!', tackText: 'Thanks for {gift} {name}!' } };

const kontonamn = v => { const n = String(v || '').trim().replace(/^@/, ''); return /^[\w.]{2,24}$/.test(n) ? n : ''; };
// Mallen är kundens egen text. Länkar tas bort (TikTok döljer dem) och radbrytningar blir mellanslag.
function rensaMall(v, reserv) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/https?:\S*|www\.\S*/gi, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return /\{(namn|name)\}/i.test(s) ? s : reserv;
}
function rensaInstallningar(v, gammal = STANDARD) {
  const s = v && typeof v === 'object' ? v : {}, val = k => (typeof s[k] === 'boolean' ? s[k] : gammal[k]);
  const sprak = s.sprak === 'en' || s.sprak === 'sv' ? s.sprak : gammal.sprak;
  if (sprak !== gammal.sprak) { gammal = { ...gammal }; for (const k of ['valkommenText', 'tackText']) if (gammal[k] === TEXTER[gammal.sprak][k]) gammal[k] = TEXTER[sprak][k]; }
  return { pa: val('pa'), valkommen: val('valkommen'), tack: val('tack'),
    valkommenText: s.valkommenText === undefined ? gammal.valkommenText : rensaMall(s.valkommenText, gammal.valkommenText),
    tackText: s.tackText === undefined ? gammal.tackText : rensaMall(s.tackText, gammal.tackText),
    sprak };
}
function gavoord(namn, antal, sprak) {
  const g = String(namn || '').replace(/[^\p{L}\p{M}\p{N} .'&-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
  if (!g) return sprak === 'en' ? 'the gift' : 'gåvan';
  if (sprak !== 'en' && /^rose$/i.test(g)) return antal > 1 ? `${antal} rosor` : 'rosen';
  return antal > 1 ? `${antal} ${g}` : g;
}
const fyll = (mall, namn, gava = '') => mall.replace(/\{(namn|name)\}/gi, () => namn).replace(/\{(g[åa]va|gift)\}/gi, () => gava).replace(/\s+/g, ' ').trim();
// Så många namn som ryms. Resten står kvar i kön till nästa meddelande.
function packa(namn, bygg) {
  let n = 0, text = '';
  while (n < namn.length) { const t = bygg(namn.slice(0, n + 1).map(x => '@' + x).join(' '), n + 1); if ([...t].length > MAX_TECKEN) break; text = t; n += 1; }
  return { n, text };
}

function skapaChattbot({ chatt, las = () => null, spara = () => {}, nu = Date.now, log = () => {}, synsMs = SYNS_MS }) {
  const sparat = las() || {};
  let inst = rensaInstallningar(sparat.installningar), konto = kontonamn(sparat.konto);
  let live = { rum: '', senast: 0, halsade: new Set() };
  if (sparat.live && Array.isArray(sparat.live.halsade)) live = { rum: String(sparat.live.rum || ''), senast: Number(sparat.live.senast) || 0, halsade: new Set(sparat.live.halsade.map(String)) };
  let nya = [], gavor = [], senastSkrev = 0, upptagen = false, missar = 0, stopp = '', vantar = null, sist = null, lage = '', loggarIn = false;
  const sedda = new Map();
  const lagra = () => { try { spara({ installningar: inst, konto, live: { rum: live.rum, senast: live.senast, halsade: [...live.halsade].slice(-5000) } }); } catch (e) { log('chattbot: kunde inte spara', e.message); } };

  function nyLive(rum) { live = { rum, senast: nu(), halsade: new Set() }; nya = []; gavor = []; }
  function handelse(e, rum = '') {
    if (!e || !e.type || e.__simulerad || e.__test) return;
    const t = nu(), typ = String(e.type).toLowerCase();
    // Matchningen mot det vi nyss skrev: TikTok skickar tillbaka vår egen rad som en vanlig chattrad.
    if (/^chat/.test(typ)) {
      if (vantar && String(e.comment || e.name || '').trim() === vantar.text && (!e.username || kontonamn(e.username).toLowerCase() === konto.toLowerCase())) vantar.klar(true);
    }
    if ((rum && live.rum && rum !== live.rum) || (live.senast && t - live.senast > LIVE_SLUT_MS)) nyLive(rum || live.rum);
    if (rum) live.rum = rum;
    live.senast = t;
    if (!inst.pa || stopp || !konto) return;
    // En återanslutning spelar upp gamla händelser. Ingen ska få ett tack för en gåva från en timme sedan.
    if (Number(e.tiktokAt) > 0 && t - Number(e.tiktokAt) > GAMMAL_HANDELSE_MS) return;
    const nyckel = String(e.eventKey || '');
    if (nyckel) { if (sedda.has(nyckel)) return; sedda.set(nyckel, t); if (sedda.size > 4000) for (const k of sedda.keys()) { sedda.delete(k); if (sedda.size <= 3000) break; } }
    const vem = kontonamn(e.username);
    if (!vem || e.isAnonymous || e.isHost || vem.toLowerCase() === konto.toLowerCase()) return;
    if (typ === 'member' && inst.valkommen) {
      const id = vem.toLowerCase();
      if (live.halsade.has(id)) return;
      live.halsade.add(id); nya.push({ vem, at: t });
    } else if (typ === 'gift' && inst.tack && e.tillVarden !== false && e.repeatEnd !== false) {
      gavor.push({ vem, at: t, gava: String(e.giftName || ''), antal: Math.max(1, Math.round(Number(e.count) || 1)) });
    }
  }

  // Nästa rad att skriva, eller null. `ta()` tar bort det som skrivs ur kön.
  function nasta() {
    const t = nu();
    nya = nya.filter(x => t - x.at < VALKOMMEN_GAMMAL_MS); gavor = gavor.filter(x => t - x.at < GAVA_GAMMAL_MS);
    if (!inst.tack) gavor = [];
    if (!inst.valkommen) nya = [];
    if (gavor.length && t - gavor[0].at >= SAMLA_MS) {
      const per = new Map();
      for (const g of gavor) { const k = g.vem.toLowerCase(), p = per.get(k) || { vem: g.vem, sorter: new Map() }; p.sorter.set(g.gava, (p.sorter.get(g.gava) || 0) + g.antal); per.set(k, p); }
      const alla = [...per.values()], flera = inst.sprak === 'en' ? 'the gifts' : 'gåvorna';
      const ord = a => { const sorter = new Set(a.flatMap(p => [...p.sorter.keys()])); if (a.length > 1 || sorter.size > 1) return flera; const [g, n] = [...a[0].sorter][0]; return gavoord(g, n, inst.sprak); };
      const { n, text } = packa(alla.map(p => p.vem), (namn, antal) => fyll(inst.tackText, namn, ord(alla.slice(0, antal))));
      const med = new Set(alla.slice(0, Math.max(1, n)).map(p => p.vem.toLowerCase()));
      return { text, ta: () => { gavor = gavor.filter(g => !med.has(g.vem.toLowerCase())); } };
    }
    if (!gavor.length && nya.length && t - nya[0].at >= SAMLA_MS) {
      const { n, text } = packa(nya.map(x => x.vem), namn => fyll(inst.valkommenText, namn));
      const med = new Set(nya.slice(0, Math.max(1, n)));
      return { text, ta: () => { nya = nya.filter(x => !med.has(x)); } };
    }
    return null;
  }
  const syns = text => new Promise(klart => {
    const klar = v => { if (!vantar) return; clearTimeout(vantar.timer); vantar = null; klart(v); };
    vantar = { text, klar, timer: setTimeout(() => klar(false), synsMs) };
  });
  const aktiv = () => inst.pa && !stopp && !!konto && live.senast > 0 && nu() - live.senast < 90000;
  async function puls() {
    if (upptagen) return;
    if (!aktiv()) { if (!inst.pa || !live.senast || nu() - live.senast > 600000) await chatt.stang?.(); return; }
    upptagen = true;
    try {
      const redo = await chatt.oppna(konto);           // öppnar kundens egen sändning osynligt, en gång
      if (redo.kontroll) { stoppa('robotkontroll'); return; }
      lage = redo.ok ? '' : redo.fel || 'vantar';
      if (redo.fel === 'utloggad') { stoppa('utloggad'); return; }
      if (!redo.ok || nu() - senastSkrev < VILA_MS) return;
      const n = nasta();
      if (!n) return;
      n.ta(); if (!n.text) return;
      senastSkrev = nu();
      const vantan = syns(n.text), svar = await chatt.skriv(n.text);
      if (!svar.ok) { vantar?.klar(false); await vantan; sist = { text: n.text, at: nu(), framme: false }; if (svar.kontroll) stoppa('robotkontroll'); else miss(); return; }
      const framme = await vantan;
      sist = { text: n.text, at: nu(), framme };
      if (framme) missar = 0; else miss();
    } catch (e) { log('chattbot:', e.message); lage = 'fel'; }
    finally { upptagen = false; lagra(); }
  }
  function miss() { missar += 1; if (missar >= 2) stoppa('syns-inte'); }
  function stoppa(varfor) { stopp = varfor; nya = []; gavor = []; log('chattbot stannade:', varfor); }

  return {
    handelse, puls, nasta,
    status: () => ({ ...inst, konto, aktiv: aktiv() && !lage, lage, stopp, sist, loggarIn, ko: nya.length + gavor.length }),
    stall(v) {
      const pa = inst.pa; inst = rensaInstallningar(v, inst);
      if (inst.pa && (!pa || (v && v.pa === true))) { stopp = ''; missar = 0; }
      if (!inst.pa) { nya = []; gavor = []; }
      lagra(); return this.status();
    },
    async loggaIn() {
      loggarIn = true;
      try { const n = kontonamn(await chatt.loggaIn()); if (n) { konto = n; stopp = ''; missar = 0; lagra(); } } finally { loggarIn = false; }
      return this.status();
    },
    async loggaUt() { await chatt.loggaUt(); konto = ''; inst = { ...inst, pa: false }; nya = []; gavor = []; stopp = ''; sist = null; lagra(); return this.status(); },
  };
}
module.exports = { skapaChattbot, rensaInstallningar, gavoord, STANDARD, VILA_MS, SAMLA_MS };
