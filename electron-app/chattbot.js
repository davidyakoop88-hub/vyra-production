'use strict';
// CHATTBOTEN (David 2026-12-25: "Välkommen ... Tack för ros @batbotiii", "allt kommer från mitt konto",
// "bara en gång"). VYRA skriver i kundens egen TikTok-chatt, från kundens eget konto.
//
// Den här filen bestämmer VAD som skrivs och NÄR. Själva skrivandet ligger i tiktok-chatt.js. Inget nät och
// inget Electron här, så att reglerna går att prova med en egen klocka.
//
// REGLERNA:
//   1. AVSTÄNGD FRÅN BÖRJAN. Ingen får meddelanden skrivna i sitt namn utan att ha slagit på det. Knappen
//      "Logga in och slå på" gör båda delarna: förr stod boten kvar avstängd efter inloggningen, och
//      kunden trodde att den var igång (2026-12-28).
//   2. BARA RIKTIGA HÄNDELSER. Ett testevent från Studion får aldrig bli ett meddelande i en riktig chatt.
//   3. VARJE PERSON VÄLKOMNAS EN GÅNG PER LIVE, även efter en omstart av appen.
//   4. HÖGST ETT MEDDELANDE VAR 30:E SEKUND, för tack var 15:e. De som kommer samtidigt delar på ett meddelande. Tack går före.
//      Ordningen: vunnen match, gåvor, nivå, prenumerant, följare, välkomst.
//   5. TVÅ MEDDELANDEN I RAD SOM INTE SYNS I CHATTEN, eller en robotkontroll: stanna och säg det.
const MAX_TECKEN = 100, VILA_MS = 30000, TACK_VILA_MS = 15000, SAMLA_MS = 3000, LIVE_SLUT_MS = 30 * 60000;
const VALKOMMEN_GAMMAL_MS = 180000, GAVA_GAMMAL_MS = 300000, GAMMAL_HANDELSE_MS = 120000, SYNS_MS = 12000;
// De fyra sista är avstängda från början (David 2026-12-25: "Bygg alla fyra").
const TEXTER = {
  sv: { valkommenText: 'Välkommen {namn}!', tackText: 'Tack för {gåva} {namn}!', nivaText: 'Grattis {namn} till nivå {nivå}!',
    foljText: 'Tack för att du följer {namn}!', prenText: 'Välkommen som prenumerant {namn}!', vinstText: 'Vi vann! MVP: {namn}' },
  en: { valkommenText: 'Welcome {name}!', tackText: 'Thanks for {gift} {name}!', nivaText: 'Congrats {name} on level {level}!',
    foljText: 'Thanks for the follow {name}!', prenText: 'Welcome as a subscriber {name}!', vinstText: 'We won! MVP: {name}' },
  es: { valkommenText: '¡Hola {name}, qué bueno verte!', tackText: '¡Gracias por {gift} {name}!', nivaText: '¡Felicidades {name} por el nivel {level}!',
    foljText: '¡Gracias por seguirme {name}!', prenText: '¡Gracias por suscribirte {name}!', vinstText: '¡Ganamos! MVP: {name}' },
  pt: { valkommenText: 'Que bom ver você aqui {name}!', tackText: 'Valeu por {gift} {name}!', nivaText: 'Parabéns {name} pelo nível {level}!',
    foljText: 'Valeu por me seguir {name}!', prenText: 'Valeu pela assinatura {name}!', vinstText: 'Ganhamos! MVP: {name}' },
  de: { valkommenText: 'Willkommen {name}!', tackText: 'Danke für {gift} {name}!', nivaText: 'Glückwunsch {name} zu Level {level}!',
    foljText: 'Danke fürs Folgen {name}!', prenText: 'Danke für dein Abo {name}!', vinstText: 'Gewonnen! MVP: {name}' },
  tr: { valkommenText: 'Hoş geldin {name}!', tackText: '{gift} için teşekkürler {name}!', nivaText: 'Tebrikler {name}, seviye {level}!',
    foljText: 'Takip için teşekkürler {name}!', prenText: 'Abone olduğun için teşekkürler {name}!', vinstText: 'Kazandık! MVP: {name}' },
  no: { valkommenText: 'Velkommen {name}!', tackText: 'Takk for {gift} {name}!', nivaText: 'Gratulerer {name} med nivå {level}!',
    foljText: 'Takk for at du følger {name}!', prenText: 'Velkommen som abonnent {name}!', vinstText: 'Vi vant! MVP: {name}' },
  fi: { valkommenText: 'Tervetuloa {name}!', tackText: 'Kiitos {name}: {gift}!', nivaText: 'Onnea {name}, taso {level}!',
    foljText: 'Kiitos seuraamisesta {name}!', prenText: 'Kiitos tilauksesta {name}!', vinstText: 'Voitimme! MVP: {name}' },
  el: { valkommenText: 'Καλώς ήρθες {name}!', tackText: 'Ευχαριστώ για {gift} {name}!', nivaText: 'Συγχαρητήρια {name} για το επίπεδο {level}!',
    foljText: 'Ευχαριστώ για το follow {name}!', prenText: 'Ευχαριστώ για τη συνδρομή {name}!', vinstText: 'Νικήσαμε! MVP: {name}' },
};
// [gåvan utan namn, flera olika gåvor, en givare utan namn]
const ORD = { sv: ['gåvan', 'gåvorna', 'Anonym'], en: ['the gift', 'the gifts', 'Anonymous'], es: ['el regalo', 'los regalos', 'Anónimo'], pt: ['o presente', 'os presentes', 'Anônimo'],
  de: ['das Geschenk', 'die Geschenke', 'Anonym'], tr: ['hediye', 'hediyeler', 'Anonim'], no: ['gaven', 'gavene', 'Anonym'], fi: ['lahja', 'lahjat', 'Nimetön'], el: ['το δώρο', 'τα δώρα', 'Ανώνυμος'] };
const ord3 = sprak => ORD[sprak] || ORD.en;
const VAL = ['pa', 'valkommen', 'tack', 'niva', 'folj', 'pren', 'vinst'], MALLAR = Object.keys(TEXTER.sv);
const STANDARD = Object.freeze({ pa: false, valkommen: true, tack: true, niva: false, folj: false, pren: false, vinst: false, ...TEXTER.sv, sprak: 'sv' });

const kontonamn = v => { const n = String(v || '').trim().replace(/^@/, ''); return /^[\w.]{2,24}$/.test(n) ? n : ''; };
// Mallen är kundens egen text. Länkar tas bort (TikTok döljer dem) och radbrytningar blir mellanslag.
function rensaMall(v, reserv) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/https?:\S*|www\.\S*/gi, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return /\{(namn|name)\}/i.test(s) ? s : reserv;
}
function rensaInstallningar(v, gammal = STANDARD) {
  const s = v && typeof v === 'object' ? v : {}, val = k => (typeof s[k] === 'boolean' ? s[k] : gammal[k]);
  const sprak = Object.hasOwn(TEXTER, String(s.sprak)) ? s.sprak : gammal.sprak;
  // Standardtexterna följer språket i Studion. En egen text byts aldrig.
  if (sprak !== gammal.sprak) { gammal = { ...gammal }; for (const k of MALLAR) if (gammal[k] === TEXTER[gammal.sprak][k]) gammal[k] = TEXTER[sprak][k]; }
  return { ...Object.fromEntries(VAL.map(k => [k, val(k)])),
    ...Object.fromEntries(MALLAR.map(k => [k, s[k] === undefined ? gammal[k] : rensaMall(s[k], gammal[k])])), sprak };
}
function gavoord(namn, antal, sprak) {
  const g = String(namn || '').replace(/[^\p{L}\p{M}\p{N} .'&-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
  if (!g) return ord3(sprak)[0];
  if ((!sprak || sprak === 'sv') && /^rose$/i.test(g)) return antal > 1 ? `${antal} rosor` : 'rosen';
  return antal > 1 ? `${antal} ${g}` : g;
}
const fyll = (mall, namn, gava = '', niva = '') => mall.replace(/\{(namn|name)\}/gi, () => namn).replace(/\{(g[åa]va|gift)\}/gi, () => gava).replace(/\{(niv[åa]|level)\}/gi, () => niva).replace(/\s+/g, ' ').trim();
// Visningsnamnet när @namnet är okänt. Tittaren väljer det själv, så länkar och @ får inte följa med.
const visningsnamn = v => String(v || '').replace(/https?:\S*|www\.\S*/gi, '').replace(/[\u0000-\u001f\u007f@{}<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24).trim();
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
  let nya = [], gavor = [], nivaer = [], prenar = [], foljare = [], vinster = [], senastSkrev = 0, upptagen = false, missar = 0, stopp = '', vantar = null, sist = null, lage = '', loggarIn = false;
  const sedda = new Map(), kanda = new Map();   // kanda: visningsnamn -> @namn, '' om två personer heter lika
  const tom = () => { nya = []; gavor = []; nivaer = []; prenar = []; foljare = []; vinster = []; };
  const lagra = () => { try { spara({ installningar: inst, konto, live: { rum: live.rum, senast: live.senast, halsade: [...live.halsade].slice(-5000) } }); } catch (e) { log('chattbot: kunde inte spara', e.message); } };

  function nyLive(rum) { live = { rum, senast: nu(), halsade: new Set() }; tom(); kanda.clear(); }
  function handelse(e, rum = '') {
    if (!e || !e.type || e.__simulerad || e.__test) return;
    const t = nu(), typ = String(e.type).toLowerCase();
    // Matchningen mot det vi nyss skrev: TikTok skickar tillbaka vår egen rad som en vanlig chattrad.
    if (/^chat/.test(typ)) {
      if (vantar && String(e.comment || e.name || '').trim() === vantar.text && (!e.username || kontonamn(e.username).toLowerCase() === konto.toLowerCase())) vantar.klar(true);
    }
    if ((rum && live.rum && rum !== live.rum) || (live.senast && t - live.senast > LIVE_SLUT_MS)) nyLive(rum);   // utan känt rum: förra livens rum får inte se ut som ett byte när rummet blir känt
    if (rum) live.rum = rum;
    live.senast = t;
    // Matchens givarlista bär bara visningsnamn. @namnet lärs in ur det personen gjort under sändningen.
    const kand = kontonamn(e.username), visat = /^chat/.test(typ) || typ === 'battle_mvp' || e.isAnonymous ? '' : String(e.name || '').trim();
    if (kand && visat) { const f = kanda.get(visat); if (f === undefined) { if (kanda.size > 20000) kanda.clear(); kanda.set(visat, kand); } else if (f && f.toLowerCase() !== kand.toLowerCase()) kanda.set(visat, ''); }
    if (!inst.pa || stopp || !konto) return;
    // En återanslutning spelar upp gamla händelser. Ingen ska få ett tack för en gåva från en timme sedan.
    if (Number(e.tiktokAt) > 0 && t - Number(e.tiktokAt) > GAMMAL_HANDELSE_MS) return;
    const nyckel = String(e.eventKey || '');
    if (nyckel) { if (sedda.has(nyckel)) return; sedda.set(nyckel, t); if (sedda.size > 4000) for (const k of sedda.keys()) { sedda.delete(k); if (sedda.size <= 3000) break; } }
    if (typ === 'battle_mvp') {
      const m = e.match || {}, id = String(m.id || e.battleId || '');
      // Utan båda sidornas poäng, eller utan matchens id, går det inte att veta. Då skrivs inget.
      if (!inst.vinst || !id || m.us == null || m.them == null || !(m.us > m.them) || live.halsade.has('match:' + id)) return;
      const topp = (Array.isArray(m.topp) ? m.topp : []).slice(0, 3).map(p => { const n = String((p && p.namn) || '').trim(), u = kanda.get(n); return u ? '@' + u : visningsnamn(n) || ord3(inst.sprak)[2]; });
      if (!topp.length) return;
      live.halsade.add('match:' + id); vinster = [{ topp, at: t }];
      return;
    }
    const vem = kand, engang = sort => { const id = sort + ':' + vem.toLowerCase(); if (live.halsade.has(id)) return false; live.halsade.add(id); return true; };
    if (!vem || e.isAnonymous || e.isHost || vem.toLowerCase() === konto.toLowerCase()) return;
    if (typ === 'member' && inst.valkommen) {
      const id = vem.toLowerCase();
      if (live.halsade.has(id)) return;
      live.halsade.add(id); nya.push({ vem, at: t });
    } else if (typ === 'gift' && inst.tack && e.tillVarden !== false && e.repeatEnd !== false) {
      gavor.push({ vem, at: t, gava: String(e.giftName || ''), antal: Math.max(1, Math.round(Number(e.count) || 1)) });
    } else if (typ === 'fanlevelup' && inst.niva) {
      const till = Math.round(Number(e.fanLevelUp && e.fanLevelUp.to) || 0);
      if (till > 0 && engang('niva' + till)) nivaer.push({ vem, at: t, niva: till });
    } else if (typ === 'subscribe' && inst.pren) { if (engang('pren')) prenar.push({ vem, at: t }); }
    else if (typ === 'follow' && inst.folj) { if (engang('folj')) foljare.push({ vem, at: t }); }
  }

  // Nästa rad att skriva, eller null. `ta()` tar bort det som skrivs ur kön.
  function nasta() {
    const t = nu();
    nya = nya.filter(x => t - x.at < VALKOMMEN_GAMMAL_MS); gavor = gavor.filter(x => t - x.at < GAVA_GAMMAL_MS);
    const farska = (lista, pa) => (pa ? lista.filter(x => t - x.at < GAVA_GAMMAL_MS) : []);
    vinster = farska(vinster, inst.vinst); nivaer = farska(nivaer, inst.niva); prenar = farska(prenar, inst.pren); foljare = farska(foljare, inst.folj);
    if (!inst.tack) gavor = [];
    if (!inst.valkommen) nya = [];
    if (vinster.length) {
      const topp = vinster[0].topp; let text = '';
      for (let n = topp.length; n > 0; n -= 1) { text = fyll(inst.vinstText, topp.slice(0, n).map((x, i) => `${i + 1}. ${x}`).join(' ')); if ([...text].length <= MAX_TECKEN) break; text = ''; }
      return { text, ta: () => { vinster = []; } };
    }
    if (gavor.length && t - gavor[0].at >= SAMLA_MS) {
      const per = new Map();
      for (const g of gavor) { const k = g.vem.toLowerCase(), p = per.get(k) || { vem: g.vem, sorter: new Map() }; p.sorter.set(g.gava, (p.sorter.get(g.gava) || 0) + g.antal); per.set(k, p); }
      const alla = [...per.values()], flera = ord3(inst.sprak)[1];
      const ord = a => { const sorter = new Set(a.flatMap(p => [...p.sorter.keys()])); if (a.length > 1 || sorter.size > 1) return flera; const [g, n] = [...a[0].sorter][0]; return gavoord(g, n, inst.sprak); };
      const { n, text } = packa(alla.map(p => p.vem), (namn, antal) => fyll(inst.tackText, namn, ord(alla.slice(0, antal))));
      const med = new Set(alla.slice(0, Math.max(1, n)).map(p => p.vem.toLowerCase()));
      return { text, tack: true, ta: () => { gavor = gavor.filter(g => !med.has(g.vem.toLowerCase())); } };
    }
    if (gavor.length) return null;
    // En lista i taget, i ordning. En som just fyllts får samla ihop sig innan nästa får gå före.
    for (const [lista, mall] of [[nivaer, 'nivaText'], [prenar, 'prenText'], [foljare, 'foljText'], [nya, 'valkommenText']]) {
      if (!lista.length) continue;
      if (t - lista[0].at < SAMLA_MS) return null;
      const lika = lista.filter(x => x.niva === lista[0].niva);   // bara samma nivå får dela på ett grattis
      const { n, text } = packa(lika.map(x => x.vem), namn => fyll(inst[mall], namn, '', lista[0].niva || ''));
      const med = new Set(lika.slice(0, Math.max(1, n)));
      return { text, ta: () => { const kvar = l => l.filter(x => !med.has(x)); nivaer = kvar(nivaer); prenar = kvar(prenar); foljare = kvar(foljare); nya = kvar(nya); } };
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
      const sedan = nu() - senastSkrev;
      if (!redo.ok || sedan < TACK_VILA_MS) return;
      const n = nasta();
      if (!n || (sedan < VILA_MS && !n.tack)) return;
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
  function stoppa(varfor) { stopp = varfor; tom(); log('chattbot stannade:', varfor); }

  return {
    handelse, puls, nasta,
    status: () => ({ ...inst, konto, aktiv: aktiv() && !lage, lage, stopp, sist, loggarIn, ko: nya.length + gavor.length + nivaer.length + prenar.length + foljare.length + vinster.length }),
    stall(v) {
      const pa = inst.pa; inst = rensaInstallningar(v, inst);
      if (inst.pa && (!pa || (v && v.pa === true))) { stopp = ''; missar = 0; }
      if (!inst.pa) tom();
      lagra(); return this.status();
    },
    async loggaIn() {
      loggarIn = true;
      try { const n = kontonamn(await chatt.loggaIn()); if (n) { konto = n; inst = { ...inst, pa: true }; stopp = ''; missar = 0; lagra(); } } finally { loggarIn = false; }
      return this.status();
    },
    async loggaUt() { await chatt.loggaUt(); konto = ''; inst = { ...inst, pa: false }; tom(); stopp = ''; sist = null; lagra(); return this.status(); },
  };
}
module.exports = { skapaChattbot, rensaInstallningar, gavoord, STANDARD, TEXTER, VILA_MS, TACK_VILA_MS, SAMLA_MS };
