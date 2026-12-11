// ringkung-modell.js — RINGKUNGENS REGLER, utan DOM. Provas i tests/ringkung.test.js.
//
// Ringkungen (arbetsnamn, David 2026-12-10): tittarna ställer sig i kö med !med och boxas om tronen. Kungen möter
// nästa utmanare, vinnaren blir kung och får uppgraderingar ju fler vinster i rad. Här ligger allt som avgör VAD som
// händer; widgeten (PR 2) avgör HUR det ritas. Inget här rör DOM, klockan eller Math.random.
//
//   tolka(e)                  en livehändelse -> { start } | { stopp } | { ut, namn } | { lamna } | { med, figur? } | { chatt, val }
//                             | { tap, antal } | { gava, pris, antal } | null.
//   nycklar(e)                tittarens nycklar ('id:…', 'u:…'), samma som Kulrace och Dragkamp.
//
//   SESSIONEN (kön, kungen, vinstsviten och uppgraderingarna — bara under sändningen):
//   nySession()               tom session.
//   anmal(s, p)               { u, namn, bild, figur } ställer sig sist i kön (figur 'tjej' | 'kille'; utan val
//                             väljer figurFor efter namnet). false om personen redan står i kön eller i
//                             ringen, eller om kön är full.
//   taBort(s, u)              tar bort ur kön (moderatorns !ut).
//   nastaMatch(s, lage)       vilka som möts nu: { lag: [[…], […]], boss, lage } eller null om det är för få.
//   avslutaMatch(s, m, r, o)  för in matchens resultat: ny kung, vinstsvit, rekord, kvällens topplista och vad som
//                             hände ([{ typ: 'kung' | 'uppgradering' | 'foll' | 'forsvar' | 'revansch', … }]).
//                             o.revansch: förlorarna som var aktiva ställs sist i kön igen.
//   publikMatch(s, lage)      kungen mot publiken när kön är tom: { publik: true, lag: [kungen, [Publiken]] } | null.
//   topplista(s, n)           kvällens topplista: [{ u, namn, v (vinster), basta (längsta svit) }].
//   stallning(ronder, antal)  bäst av tre: { vunna: [a, b], klar, vinnare, kravs }.
//
//   MATCHEN (fast tidssteg, samma utfall i varje OBS-källa):
//   skapaMatch(m)             { fro, langd, lag: [[kämpe…], […]], boss, granser, handelser } -> körningen.
//   stega(k, tillSteg)        stegar matchen fram till ett steg (1/60 s).
//   laggTill(k, h)            en händelse mitt i matchen. Kommer den till ett steg som redan räknats spolas körningen
//                             tillbaka till närmaste sparpunkt och räknas om.
//   resultat(k)               { klar, vinnare: 0 | 1 (lagets index), satt: 'ko' | 'tid', steg, liv, aktiva }.
//
// LÄNGRE SPEL (David 2026-12-11: "spelet ska ta lite tid så folk stannar"):
//   * BÄST AV TRE RONDER. En match är upp till tre ronder; först till två rondvinster. Varje rond är en egen körning
//     som börjar med matchens liv. Widgeten håller ronderna; modellen säger ställningen (stallning).
//   * REVANSCH. Den som förlorar och var aktiv i matchen (tappade, chattade eller gav en gåva) ställs sist i kön av
//     sig själv. Två tittare kan boxas hur länge som helst; den som gått från sändningen faller bort av sig själv.
//   * KUNGEN MOT PUBLIKEN. När kön är för kort möter kungen Publiken: alla tittares taps är Publikens slag och all
//     chatt Publikens garde, med samma tak som en kämpe (4 slag i sekunden). Taps över taket laddar Publikens kraft
//     bara en femtiondel så fort — annars slår hundra tittare kraftslag i varje slag. Uppmätt (30 s, varje tittare
//     tappar 3 i sekunden): en kung som tappar 4 i sekunden faller för 20 tittare, 6 i sekunden för 50 och 8 i sekunden
//     först för 100. En kung som inte tappar alls faller för en enda. Vinner Publiken blir tronen ledig; vinner kungen räknas det som ett försvar.
//   * KVÄLLENS TOPPLISTA. Vinster och längsta svit per tittare under sändningen.
//
// SÅ BOXAS DE (David 2026-12-10):
//   * TAPS = SLAG. Varje tap från en kämpe är ett slag på motståndaren, högst SLAG_PER_S i sekunden. Taps över taket
//     går inte förlorade: de fyller kraftmätaren, och när den är full blir nästa slag ett kraftslag (KRAFTSLAG skada).
//   * INGEN TAP PÅ 3 SEKUNDER: kämpen slår ett svagt slag av sig själv varje sekund, så matchen aldrig står still.
//   * CHATT = GARDE. En chattrad från en kämpe höjer gardet: nästa slag mot den gör halv skada. Högst en gång var
//     5:e sekund.
//   * PUBLIKEN väljer sida med 1 eller 2. Deras taps fyller sidans hejarmätare, och var HEJAR_GRANS:e tap ger sidan
//     ett hejarslag.
//   * GÅVOR HJÄLPER — de är aldrig ett krav för att vara med (TikToks LIVE-regler, se quiz.js). En kämpes gåva hjälper
//     kämpen själv, en åskådares gåva den sida åskådaren valt. Priset per gåva avgör vad den gör (GAVOR nedan).
//
// RÄTTVISAN:
//   * Ett enda slag tar aldrig mer än MAX_TRAFF (80) liv, så den som har fullt liv överlever alltid ett knockout-slag.
//   * Comeback: under 25 % liv laddas kraftmätaren dubbelt så fort.
//   * Kungen behåller sitt liv mellan matcherna och får bara KUNG_LAKNING tillbaka efter en vinst.
//   * Uppgraderingarnas fördelar har ett tak: +10 maxliv, 10 % snabbare kraftmätare och ett garde som räcker två slag.
//   * Tiden ute: den sida som har mest liv kvar i procent vinner. Lika: kungens sida (försvararen) vinner.
//
// SAMMA MATCH I VARJE OBS-KÄLLA. Fast tidssteg, och händelserna sorteras på (steg, tittare, slag) — aldrig på i vilken
// ordning de råkade komma fram. En händelse som kommer sent spolar tillbaka till närmaste sparpunkt (som Dragkamp).
(function (root) {
  'use strict';

  const HZ = 60, STEG_MS = 1000 / HZ;
  const MAX_KO = 50;
  const BAS_LIV = 100;
  const SLAG_PER_S = 4, SLAG_VILA = HZ / SLAG_PER_S;   // 15 steg mellan två slag från samma kämpe
  const SLAG = 1.5;                  // ett vanligt slag
  const KRAFTSLAG = 12;              // när kraftmätaren är full
  const AUTO_SLAG = 0.5, AUTO_EFTER = 3 * HZ, AUTO_VILA = HZ;
  const SLAG_BUFFERT = SLAG_PER_S;   // högst en sekunds slag i kö; resten blir kraft
  const KRAFT_MAX = 100, KRAFT_PER_TAP = 5, KRAFT_PER_SLAG = 2;
  const COMEBACK = 0.25;             // under 25 % liv laddas kraften dubbelt
  const GARDE_VILA = 5 * HZ, GARDE_FAKTOR = 0.5;
  const HEJAR_GRANS = 100, HEJARSLAG = 6;
  const MAX_TRAFF = 80;
  const HANDSKAR_STEG = 5 * HZ, HANDSKAR_MAX = 15 * HZ, HANDSKAR_FAKTOR = 2;
  const SKOLD_SLAG = 3, SKOLD_MAX = 3;
  const LIV_GAVA = 5, SPECIAL = 40, KNOCKOUT = 80;
  const MAX_GAVOR_PER_HANDELSE = 20;
  const MAX_TAPS_PER_HANDELSE = 100;
  const KUNG_LAKNING = 20;
  const BOSS_LIV = 1.6, BOSS_SKADA = 1.2, BOSS_VAR = 5;
  const LATENS_STEG = 30, SPAR_VAR = HZ;
  const MIN_LANGD = 15 * HZ, MAX_LANGD = 120 * HZ, STD_LANGD = 30 * HZ;
  const MAX_HANDELSER = 20000;
  // Gränserna i mynt per gåva (inte combons summa): [handskar, sköld, special, knockout]. Under den första: +5 liv.
  const STD_GRANSER = Object.freeze([5, 99, 300, 1000]);
  const PUBLIK = '\u0000publik', PUBLIK_KRAFT = 0.02;
  const MAX_TOPP = 500;
  const GAVOR = Object.freeze(['liv', 'handskar', 'skold', 'special', 'knockout']);

  // UPPGRADERINGARNA, efter vinster i rad. Bara under sändningen.
  const NIVAER = Object.freeze([
    Object.freeze({ vinster: 1, id: 'krona', namn: 'Krona' }),
    Object.freeze({ vinster: 3, id: 'brons', namn: 'Bronshandskar', maxLiv: 10 }),
    Object.freeze({ vinster: 5, id: 'silver', namn: 'Silverbälte', kraft: 1.1 }),
    Object.freeze({ vinster: 10, id: 'guld', namn: 'Guldkrona och guldhandskar', garde: 2 }),
    Object.freeze({ vinster: 15, id: 'aura', namn: 'Legendarisk aura' }),
  ]);
  // Allt en vinstsvit ger: de uppnådda nivåerna lagt ovanpå varandra.
  function forman(svit) {
    const ut = { niva: -1, id: '', namn: '', maxLiv: 0, kraft: 1, garde: 1 };
    NIVAER.forEach((n, i) => {
      if (svit < n.vinster) return;
      ut.niva = i; ut.id = n.id; ut.namn = n.namn;
      if (n.maxLiv) ut.maxLiv += n.maxLiv;
      if (n.kraft) ut.kraft = n.kraft;
      if (n.garde) ut.garde = n.garde;
    });
    return ut;
  }
  const maxLivFor = svit => BAS_LIV + forman(svit).maxLiv;

  // ---------- frö och slump (samma som kulrace-modell.js och dragkamp-modell.js) ----------
  function fro(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------- figuren ----------
  // Tittaren väljer själv med "!med tjej" eller "!med kille" (David 2026-12-10). Utan val bestämmer namnet, så samma
  // tittare alltid får samma figur — och varje OBS-källa ritar samma.
  const FIGURER = Object.freeze(['tjej', 'kille']);
  function figurFor(p) {
    if (p && FIGURER.includes(p.figur)) return p.figur;
    return FIGURER[fro('figur#' + (p && p.u)) & 1];
  }

  // ---------- livehändelserna ----------
  const norm = s => String(s == null ? '' : s).normalize('NFC').trim();
  const typAv = e => String((e && (e.type || e.event)) || '').toLowerCase().replace(/[\s_-]/g, '');
  // På chat/chatcommand bär `name` kommentaren (tiktok-bridge/normalizer.js), annars avsändaren.
  const chattText = e => norm(e.comment != null && e.comment !== '' ? e.comment : e.text != null && e.text !== '' ? e.text : e.name);
  const heltal = (v, min, max, f) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  function tolka(e) {
    if (!e || typeof e !== 'object') return null;
    const typ = typAv(e);
    if (typ === 'chat' || typ === 'chatcommand' || typ === 'comment') {
      const text = chattText(e);
      if (!text) return null;
      const t = text.toLocaleLowerCase('sv-SE');
      const mod = !!(e.isModerator || e.isHost);
      if (/^!\s*ring\s+stopp\s*$/.test(t)) return mod ? { stopp: true } : { chatt: true, val: 0 };
      if (/^!\s*ring\s*$/.test(t)) return mod ? { start: true } : { chatt: true, val: 0 };
      // "!ut" utan namn: tittaren går själv ur kön (efter en revansch står man där utan att ha bett om det).
      if (/^!\s*ut\s*$/.test(t)) return { lamna: true };
      const ut = /^!\s*ut\s+@?(\S+)\s*$/.exec(t);
      if (ut) return mod ? { ut: true, namn: ut[1].slice(0, 64) } : { chatt: true, val: 0 };
      const med = /^!\s*med(?:\s+(tjej|kille))?\s*$/.exec(t);
      if (med) return med[1] ? { med: true, figur: med[1] } : { med: true };
      const v = t.replace(/[\s.!?,:;]+$/u, '');
      return { chatt: true, val: v === '1' ? 1 : v === '2' ? 2 : 0 };
    }
    if (typ === 'like' || typ === 'likes') return { tap: true, antal: heltal(e.count || e.likeCount || 1, 1, MAX_TAPS_PER_HANDELSE, 1) };
    if (typ === 'gift') {
      // Bryggan skickar diamonds = pris × antal och count = antal (normalizer.js giftFields, live-client.js:249).
      const antal = heltal(e.count != null ? e.count : e.repeatCount, 1, 100000, 1);
      const summa = [e.diamonds, e.coins, e.diamondCount, e.value].map(Number).find(n => Number.isFinite(n) && n > 0) || 0;
      return { gava: true, pris: Math.max(1, Math.round(summa / antal)), antal: Math.min(antal, MAX_GAVOR_PER_HANDELSE) };
    }
    return null;
  }
  function nycklar(e) {
    const ut = [];
    if (e && e.userId != null && String(e.userId)) ut.push('id:' + String(e.userId).slice(0, 64));
    const u = e && (e.username || e.uniqueId);
    if (u) ut.push('u:' + String(u).toLocaleLowerCase('sv-SE').slice(0, 64));
    return ut;
  }
  // Vad en gåva till ett visst pris gör, med streamerns gränser.
  function gavaFor(pris, granser) {
    const g = giltigaGranser(granser);
    let i = 0;
    while (i < g.length && pris >= g[i]) i++;
    return GAVOR[i];
  }
  function giltigaGranser(granser) {
    if (!Array.isArray(granser) || granser.length !== 4) return STD_GRANSER;
    const g = granser.map(n => Math.floor(Number(n)));
    for (let i = 0; i < 4; i++) if (!Number.isFinite(g[i]) || g[i] < 2 || (i && g[i] <= g[i - 1])) return STD_GRANSER;
    return g;
  }

  // ---------- sessionen ----------
  function nySession() { return { ko: [], kung: [], svit: 0, liv: {}, rekord: null, matcher: 0, topp: {} }; }
  const iRingen = (s, u) => s.kung.some(p => p.u === u);
  function anmal(s, p) {
    if (!p || typeof p.u !== 'string' || !p.u) return false;
    const figur = FIGURER.includes(p.figur) ? p.figur : '';
    const star = s.ko.find(x => x.u === p.u);
    if (star) { if (figur) star.figur = figur; return false; }   // byta figur får man, men inte en plats till
    if (s.ko.length >= MAX_KO || iRingen(s, p.u) || p.u === PUBLIK) return false;
    s.ko.push({ u: p.u.slice(0, 70), namn: norm(p.namn || p.u).slice(0, 40), bild: String(p.bild || '').slice(0, 4096), figur });
    return true;
  }
  function taBort(s, u) {
    const i = s.ko.findIndex(x => x.u === u || x.namn.toLocaleLowerCase('sv-SE') === String(u).toLocaleLowerCase('sv-SE'));
    if (i < 0) return false;
    s.ko.splice(i, 1);
    return true;
  }
  // Lägena: 'en' (en mot en), 'tva' (två mot två), 'blandat' (en mot en, var 5:e vinst bossmatch två mot en).
  const LAGEN = ['en', 'tva', 'blandat'];
  function lagStorlek(lage) { return lage === 'tva' ? 2 : 1; }
  function arBoss(s, lage) { return lage === 'blandat' && s.kung.length === 1 && s.svit > 0 && s.svit % BOSS_VAR === 0; }
  // Vilka som möts nu. Kungens lag är alltid lag 0 (vänster). Kön töms inte här: avslutaMatch tar bort de som gick
  // upp, så en match som aldrig spelades färdigt lämnar kön orörd.
  function nastaMatch(s, lage) {
    lage = LAGEN.includes(lage) ? lage : 'en';
    const storlek = lagStorlek(lage), boss = arBoss(s, lage);
    const kung = s.kung.slice(0, storlek);
    const behov = (storlek - kung.length) + (boss ? 2 : storlek);
    if (s.ko.length < behov) return null;
    const ko = s.ko.slice(0, behov);
    const lag0 = kung.concat(ko.splice(0, storlek - kung.length));
    const lag1 = ko;
    const kamp = (p, iKung) => {
      const max = iKung ? maxLivFor(s.svit) : BAS_LIV;
      const liv = iKung && s.liv[p.u] != null ? Math.min(max, s.liv[p.u]) : max;
      // Uppgraderingens fält heter annat än kämpens: forman().namn är uppgraderingens namn, inte tittarens.
      const f = forman(iKung ? s.svit : 0);
      return { u: p.u, namn: p.namn, bild: p.bild, figur: figurFor(p), maxLiv: max, liv, kung: !!iKung, niva: f.niva, uppgradering: f.id, kraft: f.kraft, garde: f.garde };
    };
    return { lage, boss, lag: [lag0.map(p => kamp(p, iRingen(s, p.u))), lag1.map(p => kamp(p, false))], fran: s.ko.slice(0, behov).map(p => p.u) };
  }
  // KUNGEN MOT PUBLIKEN: bara när det finns en kung och kön inte räcker till en vanlig match. Publiken har lika
  // mycket liv som kungens lag har maxliv.
  function publikMatch(s, lage) {
    lage = LAGEN.includes(lage) ? lage : 'en';
    if (!s.kung.length || nastaMatch(s, lage)) return null;
    const kung = s.kung.slice(0, lagStorlek(lage)), f = forman(s.svit), max = maxLivFor(s.svit);
    const lag0 = kung.map(p => ({ u: p.u, namn: p.namn, bild: p.bild, figur: figurFor(p), maxLiv: max, liv: s.liv[p.u] != null ? Math.min(max, s.liv[p.u]) : max,
      kung: true, niva: f.niva, uppgradering: f.id, kraft: f.kraft, garde: f.garde }));
    const publik = { u: PUBLIK, namn: 'Publiken', bild: '', figur: figurFor({ u: PUBLIK }), maxLiv: BAS_LIV * lag0.length, liv: BAS_LIV * lag0.length,
      kung: false, niva: -1, uppgradering: '', kraft: 1, garde: 1, publik: true };
    return { lage, boss: false, publik: true, lag: [lag0, [publik]], fran: [] };
  }
  // BÄST AV TRE: ställningen efter ronderna ([{ vinnare }]). Först till kravs rondvinster vinner matchen.
  function stallning(ronder, antal) {
    const n = antal === 3 ? 3 : 1, kravs = Math.floor(n / 2) + 1, vunna = [0, 0];
    for (const r of ronder || []) if (r && (r.vinnare === 0 || r.vinnare === 1)) vunna[r.vinnare]++;
    const vinnare = vunna[0] >= kravs ? 0 : vunna[1] >= kravs ? 1 : -1;
    return { vunna, kravs, antal: n, klar: vinnare >= 0, vinnare };
  }
  // KVÄLLENS TOPPLISTA: flest vinster, sedan längsta svit, sedan namnet.
  function topplista(s, n) {
    return Object.entries((s && s.topp) || {}).map(([u, x]) => ({ u, namn: x.namn, v: x.v, basta: x.basta }))
      .sort((a, b) => b.v - a.v || b.basta - a.basta || a.namn.localeCompare(b.namn, 'sv')).slice(0, n == null ? 10 : n);
  }
  // För in resultatet. Den sida som vann blir kung (eller förblir det); de som förlorade lämnar ringen.
  function avslutaMatch(s, m, r, o) {
    const handelser = [];
    if (!m || !r || !r.klar) return handelser;
    s.ko = s.ko.filter(p => !(m.fran || []).includes(p.u));
    s.matcher++;
    if (!s.topp) s.topp = {};
    const vinnare = m.lag[r.vinnare], forlorare = m.lag[1 - r.vinnare];
    const forsvar = vinnare.some(p => p.kung);
    if (!forsvar && s.kung.length) {
      handelser.push({ typ: 'foll', u: s.kung.map(p => p.u), namn: s.kung.map(p => p.namn), svit: s.svit, publik: !!m.publik });
      if (!s.rekord || s.svit > s.rekord.svit) s.rekord = { svit: s.svit, namn: s.kung.map(p => p.namn) };
    }
    // REVANSCH: de förlorare som var aktiva ställer sig sist i kön igen (aldrig Publiken, aldrig två gånger).
    if (o && o.revansch) {
      const aktiva = new Set(r.aktiva || []), igen = [];
      for (const p of forlorare) {
        if (p.publik || p.u === PUBLIK || !aktiva.has(p.u) || s.ko.some(x => x.u === p.u) || s.ko.length >= MAX_KO) continue;
        s.ko.push({ u: p.u, namn: p.namn, bild: p.bild || '', figur: figurFor(p) });
        igen.push(p);
      }
      if (igen.length) handelser.push({ typ: 'revansch', u: igen.map(p => p.u), namn: igen.map(p => p.namn) });
    }
    // PUBLIKEN VANN: tronen blir ledig, ingen blir kung.
    if (vinnare.some(p => p.publik || p.u === PUBLIK)) {
      s.kung = []; s.svit = 0; s.liv = {};
      handelser.push({ typ: 'publik', svit: 0 });
      return handelser;
    }
    const fore = forsvar ? s.svit : 0;
    s.svit = fore + 1;
    s.kung = vinnare.map(p => ({ u: p.u, namn: p.namn, bild: p.bild, figur: figurFor(p) }));
    // Livet följer med, med lite läkning. En bossmatch räknades på ×1,6 liv: tillbaka till vanlig skala.
    const nyttMax = maxLivFor(s.svit);
    s.liv = {};
    vinnare.forEach(p => {
      const kvar = (r.liv && r.liv[p.u] != null ? r.liv[p.u] : 0) / (m.boss && p.kung ? BOSS_LIV : 1);
      s.liv[p.u] = Math.min(nyttMax, Math.max(1, Math.round(kvar + KUNG_LAKNING)));
    });
    handelser.push({ typ: forsvar ? 'forsvar' : 'kung', u: s.kung.map(p => p.u), namn: s.kung.map(p => p.namn), svit: s.svit });
    const fo = forman(fore), ef = forman(s.svit);
    if (ef.niva > fo.niva) handelser.push({ typ: 'uppgradering', u: s.kung.map(p => p.u), namn: s.kung.map(p => p.namn), niva: ef.niva, id: ef.id, uppgradering: ef.namn });
    if (!s.rekord || s.svit > s.rekord.svit) s.rekord = { svit: s.svit, namn: s.kung.map(p => p.namn) };
    // Kvällens topplista: en vinst till och längsta svit för var och en i det vinnande laget.
    for (const p of vinnare) {
      if (!s.topp[p.u] && Object.keys(s.topp).length >= MAX_TOPP) continue;
      const t = s.topp[p.u] || (s.topp[p.u] = { namn: p.namn, v: 0, basta: 0 });
      t.namn = p.namn; t.v++; t.basta = Math.max(t.basta, s.svit);
    }
    return handelser;
  }

  // ---------- matchen ----------
  // En händelse: { s: steg, t: 'v' (välj sida) | 'c' (chatt) | 't' (taps) | 'g' (gåva), u, val (v), n (t, g), pris (g) }.
  const ORDNING = { v: 0, c: 1, t: 2, g: 3 };
  function jamfor(a, b) { return a.s - b.s || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0) || ORDNING[a.t] - ORDNING[b.t] || (a.n || 0) - (b.n || 0) || (a.pris || 0) - (b.pris || 0) || (a.val || 0) - (b.val || 0); }
  function giltig(h) {
    if (!h || !Number.isFinite(Number(h.s)) || typeof h.u !== 'string' || !h.u || !(h.t in ORDNING)) return null;
    const ut = { s: Math.max(0, Math.floor(Number(h.s))), t: h.t, u: h.u.slice(0, 70) };
    if (h.t === 'v') { if (h.val !== 1 && h.val !== 2) return null; ut.val = h.val; }
    if (h.t === 't') ut.n = heltal(h.n, 1, MAX_TAPS_PER_HANDELSE, 1);
    if (h.t === 'g') { ut.n = heltal(h.n, 1, MAX_GAVOR_PER_HANDELSE, 1); ut.pris = heltal(h.pris, 1, 1e7, 1); }
    return ut;
  }
  function skapaMatch(m) {
    const langd = heltal(m && m.langd, MIN_LANGD, MAX_LANGD, STD_LANGD);
    const boss = !!(m && m.boss);
    const kampar = [];
    ((m && m.lag) || [[], []]).forEach((lag, li) => (lag || []).forEach(p => {
      const bossKung = boss && li === 0;
      const max = (Number(p.maxLiv) || BAS_LIV) * (bossKung ? BOSS_LIV : 1);
      const liv = Math.min(max, Math.max(1, (Number(p.liv) || Number(p.maxLiv) || BAS_LIV) * (bossKung ? BOSS_LIV : 1)));
      kampar.push({ u: String(p.u), lag: li, max, liv, skada: bossKung ? BOSS_SKADA : 1,
        kraftFaktor: Number(p.kraft) || 1, gardeSlag: Number(p.garde) || 1,
        buffert: 0, senast: -1e9, aktiv: 0, autoVid: -1e9, kraft: 0, garde: 0, gardeVid: -1e9,
        handskarTill: -1, skold: 0, slag: 0, skadaUt: 0, publik: !!p.publik || String(p.u) === PUBLIK });
    }));
    const k = {
      fro: (Number(m && m.fro) >>> 0) || 1, langd, boss, granser: giltigaGranser(m && m.granser),
      steg: 0, slut: 0, vinnare: -1, satt: '',
      kampar, hejar: [0, 0], sida: new Map(),
      logg: [], handelser: [], sparpunkter: [],
    };
    for (const h of (m && m.handelser) || []) laggIn(k, h);
    spara(k);
    return k;
  }
  const kopiaKamp = p => Object.assign({}, p);
  function spara(k) {
    k.sparpunkter.push({ steg: k.steg, slut: k.slut, vinnare: k.vinnare, satt: k.satt, kampar: k.kampar.map(kopiaKamp),
      hejar: k.hejar.slice(), sida: new Map(k.sida), logg: k.logg.length });
  }
  function aterstall(k, p) {
    k.steg = p.steg; k.slut = p.slut; k.vinnare = p.vinnare; k.satt = p.satt;
    k.kampar = p.kampar.map(kopiaKamp); k.hejar = p.hejar.slice(); k.sida = new Map(p.sida); k.logg.length = p.logg;
  }
  function laggIn(k, h) {
    const ny = giltig(h);
    if (!ny || k.handelser.length >= MAX_HANDELSER) return null;
    let i = k.handelser.length;
    while (i > 0 && jamfor(k.handelser[i - 1], ny) > 0) i--;
    k.handelser.splice(i, 0, ny);
    return ny;
  }
  function laggTill(k, h) {
    if (k.slut && h && Number(h.s) > k.slut) return false;
    const ny = laggIn(k, h);
    if (!ny) return false;
    if (ny.s < k.steg) {
      let p = null;
      for (let i = k.sparpunkter.length - 1; i >= 0; i--) if (k.sparpunkter[i].steg <= ny.s) { p = k.sparpunkter[i]; k.sparpunkter.length = i + 1; break; }
      const mal = k.steg;
      aterstall(k, p || k.sparpunkter[0]);
      stega(k, mal);
    }
    return true;
  }

  const kampFor = (k, u) => k.kampar.find(p => p.u === u);
  const levande = (k, lag) => k.kampar.filter(p => p.lag === lag && p.liv > 0);
  // Målet: motståndaren med minst liv kvar (lika: först i laget). Laget samlar sig utan att tittarna behöver sikta.
  function mal(k, lag) {
    let b = null;
    for (const p of k.kampar) if (p.lag !== lag && p.liv > 0 && (!b || p.liv < b.liv)) b = p;
    return b;
  }
  // Den i laget som en åskådares gåva hjälper: den med minst liv kvar.
  function svagast(k, lag) {
    let b = null;
    for (const p of k.kampar) if (p.lag === lag && p.liv > 0 && (!b || p.liv < b.liv)) b = p;
    return b;
  }
  function traffa(k, fran, till, skada, typ) {
    if (!till || till.liv <= 0) return 0;
    let d = Math.min(MAX_TRAFF, skada * (fran ? fran.skada : 1) * (fran && k.steg < fran.handskarTill ? HANDSKAR_FAKTOR : 1));
    let skyddat = '';
    if (till.skold > 0) { till.skold--; d = 0; skyddat = 'skold'; }
    else if (till.garde > 0) { till.garde--; d *= GARDE_FAKTOR; skyddat = 'garde'; }
    d = Math.min(MAX_TRAFF, d);
    till.liv = Math.max(0, till.liv - d);
    if (fran) { fran.slag++; fran.skadaUt += d; }
    k.logg.push({ s: k.steg, typ, fran: fran ? fran.u : '', till: till.u, skada: d, skyddat, liv: till.liv });
    return d;
  }
  function laddaKraft(p, mangd) {
    const faktor = (p.liv < p.max * COMEBACK ? 2 : 1) * p.kraftFaktor;
    p.kraft = Math.min(KRAFT_MAX, p.kraft + mangd * faktor);
  }
  // I en match mot publiken är varje åskådare en del av Publiken: taps slår, chatt håller garde, gåvor hjälper.
  const publikI = k => k.kampar.find(p => p.publik) || null;
  function tillampa(k, h) {
    const egen = kampFor(k, h.u);
    const p = egen || (h.t !== 'v' ? publikI(k) : null);
    if (h.t === 'v') { if (!p) k.sida.set(h.u, h.val - 1); return; }
    if (h.t === 'c') {
      if (!p || p.liv <= 0 || k.steg - p.gardeVid < GARDE_VILA) return;
      p.gardeVid = k.steg; p.garde = p.gardeSlag;
      k.logg.push({ s: k.steg, typ: 'garde', fran: p.u, till: p.u, skada: 0 });
      return;
    }
    if (h.t === 't') {
      if (p) {
        if (p.liv <= 0) return;
        p.aktiv = k.steg;
        const plats = Math.max(0, SLAG_BUFFERT - p.buffert), iKo = Math.min(plats, h.n);
        p.buffert += iKo;
        if (h.n > iKo) laddaKraft(p, (h.n - iKo) * KRAFT_PER_TAP * (p.publik ? PUBLIK_KRAFT : 1));
        return;
      }
      const lag = k.sida.get(h.u);
      if (lag == null) return;                       // åskådare som inte valt sida: inget händer
      k.hejar[lag] += h.n;
      while (k.hejar[lag] >= HEJAR_GRANS) {
        k.hejar[lag] -= HEJAR_GRANS;
        const fran = svagast(k, lag);
        if (!fran) break;
        traffa(k, null, mal(k, lag), HEJARSLAG * (fran.skada || 1), 'hejar');
      }
      return;
    }
    if (h.t === 'g') {
      const lag = p ? p.lag : k.sida.get(h.u);
      if (lag == null) return;
      const vem = p && p.liv > 0 ? p : svagast(k, lag);
      if (!vem) return;
      const typ = gavaFor(h.pris, k.granser);
      for (let i = 0; i < h.n; i++) {
        if (k.slut || levande(k, 1 - lag).length === 0) break;
        if (typ === 'liv') { const fore = vem.liv; vem.liv = Math.min(vem.max, vem.liv + LIV_GAVA); k.logg.push({ s: k.steg, typ: 'liv', fran: h.u, till: vem.u, skada: -(vem.liv - fore) }); }
        else if (typ === 'handskar') { vem.handskarTill = Math.min(k.steg + HANDSKAR_MAX, Math.max(k.steg, vem.handskarTill) + HANDSKAR_STEG); k.logg.push({ s: k.steg, typ: 'handskar', fran: h.u, till: vem.u, skada: 0 }); }
        else if (typ === 'skold') { vem.skold = Math.min(SKOLD_MAX, vem.skold + SKOLD_SLAG); k.logg.push({ s: k.steg, typ: 'skold', fran: h.u, till: vem.u, skada: 0 }); }
        else traffa(k, vem, mal(k, lag), typ === 'special' ? SPECIAL : KNOCKOUT, typ);
      }
    }
  }
  function avsluta(k, vinnare, satt) { k.slut = k.steg || 1; k.vinnare = vinnare; k.satt = satt; }
  function kollaKo(k) {
    const a = levande(k, 0).length, b = levande(k, 1).length;
    if (!b && a) avsluta(k, 0, 'ko');
    else if (!a && b) avsluta(k, 1, 'ko');
    else if (!a && !b) avsluta(k, 0, 'ko');      // samtidigt utslagna: försvararen vinner
  }
  // Livet i procent per lag (summan av lagets liv / summan av lagets max).
  function andel(k, lag) {
    let liv = 0, max = 0;
    for (const p of k.kampar) if (p.lag === lag) { liv += p.liv; max += p.max; }
    return max ? liv / max : 0;
  }
  // Kämparna slår i fast ordning (kungens lag först). Slås båda ut på samma steg vinner därför försvararen —
  // samma regel som när tiden tar slut på lika.
  function ettSteg(k) {
    for (const h of k.handelser) { if (h.s > k.steg) break; if (h.s === k.steg) { tillampa(k, h); kollaKo(k); if (k.slut) return; } }
    for (const p of k.kampar) {
      if (p.liv <= 0) continue;
      const till = mal(k, p.lag);
      if (!till) break;
      if (p.buffert > 0 && k.steg - p.senast >= SLAG_VILA) {
        p.buffert--; p.senast = k.steg;
        if (p.kraft >= KRAFT_MAX) { p.kraft = 0; traffa(k, p, till, KRAFTSLAG, 'kraft'); }
        else { laddaKraft(p, KRAFT_PER_SLAG); traffa(k, p, till, SLAG, 'slag'); }
      } else if (k.steg - Math.max(p.aktiv, p.senast) >= AUTO_EFTER && k.steg - p.autoVid >= AUTO_VILA) {
        p.autoVid = k.steg;
        traffa(k, p, till, AUTO_SLAG, 'auto');
      }
      kollaKo(k);
      if (k.slut) return;
    }
    k.steg++;
    if (k.steg >= k.langd) { const a = andel(k, 0), b = andel(k, 1); avsluta(k, b > a + 1e-9 ? 1 : 0, 'tid'); }
    if (k.steg % SPAR_VAR === 0) spara(k);
  }
  function stega(k, tillSteg) {
    const malSteg = Math.min(Math.floor(tillSteg), k.langd);
    while (k.steg < malSteg && !k.slut) ettSteg(k);
    return k;
  }
  function resultat(k) {
    const liv = {};
    for (const p of k.kampar) liv[p.u] = p.liv;
    // Aktiva: kämpar som själva tappade, chattade eller gav en gåva i matchen (fram till slutet).
    const slut = k.slut || k.steg, kampar = new Set(k.kampar.map(p => p.u)), aktiva = [];
    for (const h of k.handelser) if (h.s <= slut && h.t !== 'v' && kampar.has(h.u) && !aktiva.includes(h.u)) aktiva.push(h.u);
    return { klar: !!k.slut, vinnare: k.slut ? k.vinnare : -1, satt: k.satt, steg: slut, liv, aktiva: aktiva.sort() };
  }
  function korHelt(m) { const k = skapaMatch(m); stega(k, k.langd); return Object.assign({ korning: k }, resultat(k)); }
  function matchFro(t0) { return fro('ringkung#' + Math.floor(Number(t0) || 0)); }
  function stegFor(start, at) { return at < start ? 0 : Math.floor((at - start) * HZ / 1000) + LATENS_STEG; }

  const api = Object.freeze({
    HZ, STEG_MS, MAX_KO, BAS_LIV, SLAG_PER_S, SLAG_VILA, SLAG, KRAFTSLAG, AUTO_SLAG, AUTO_EFTER, AUTO_VILA, SLAG_BUFFERT,
    KRAFT_MAX, KRAFT_PER_TAP, KRAFT_PER_SLAG, COMEBACK, GARDE_VILA, GARDE_FAKTOR, HEJAR_GRANS, HEJARSLAG, MAX_TRAFF,
    HANDSKAR_STEG, HANDSKAR_MAX, HANDSKAR_FAKTOR, SKOLD_SLAG, SKOLD_MAX, LIV_GAVA, SPECIAL, KNOCKOUT,
    MAX_GAVOR_PER_HANDELSE, KUNG_LAKNING, BOSS_LIV, BOSS_SKADA, BOSS_VAR, LATENS_STEG, MIN_LANGD, MAX_LANGD, STD_LANGD,
    STD_GRANSER, GAVOR, NIVAER, LAGEN, FIGURER, PUBLIK, PUBLIK_KRAFT,
    fro, figurFor, tolka, nycklar, gavaFor, giltigaGranser, forman, maxLivFor,
    nySession, anmal, taBort, nastaMatch, avslutaMatch, arBoss, publikMatch, stallning, topplista,
    skapaMatch, stega, laggTill, resultat, korHelt, matchFro, stegFor, andel, jamfor,
  });
  root.VyraRingkungModell = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
