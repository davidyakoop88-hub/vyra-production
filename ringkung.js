// ringkung.js — RINGKUNGEN (David 2026-12-10). En egen widgettyp, templateBoxingRing: tittarna ställer sig i kö med
// "!med tjej" eller "!med kille" och boxas om tronen. Kämparna slår genom att tappa på skärmen och håller garde genom
// att skriva i chatten; publiken väljer sida med 1 eller 2 och hejar med sina taps. Vinnaren blir kung och möter
// nästa i kön, och en lång vinstsvit ger uppgraderingar — bara under sändningen.
//
// REGLERNA LIGGER I ringkung-modell.js (utan DOM, provas med node:test). Den här filen håller läget per widget
// (kön, kungen och matchen som pågår), tar emot livehändelserna, ritar på en canvas och bygger panelen och
// katalogkortet. Mönstret är Dragkamps (dragkamp.js): tidslinjen ur tidsstämplarna, lagringen, bildruteslingan.
//
// GRATIS ATT VARA MED. Alla som skriver !med ställer sig i kön; taps och chatt räcker för att vinna. Gåvor hjälper,
// men får aldrig vara ett villkor för att delta: det kan bryta mot TikToks LIVE-regler (se quiz.js). Inga ljud
// (Davids regel 2026-12-02).
//
// REGLERNA SYNS (David 2026-12-10: "glöm inte lägga tydligt spelregel"). I vila står "Så spelar du" mitt i ringen;
// före varje match visas matchkortet med reglerna för kämpar och publik; under matchen roterar en regelrad, och vid
// kämpen står vad som händer (GARDE, SKÖLD, KNOCKOUT …). Panelen har samma regler i "Så funkar det".
//
// FASERNA: vila (för få i kön) → matchkort (INTRO_MS, publiken kan välja sida) → match → avgjort (knockout eller
// tiden ute) → vinnarkortet → nästa matchkort direkt om kön räcker, annars vila. Streamern eller en moderator styr
// med !ring (starta nu / fortsätt), !ring stopp (pausa) och !ut @namn (ta bort ur kön eller av tronen).
//
// LÄNGRE SPEL (David 2026-12-11: "spelet ska ta lite tid så folk stannar"). Fyra delar, alla med av/på i panelen:
//   * BÄST AV TRE RONDER: matchen fortsätter med en rondpaus (RONDPAUS_MS) och ställningen tills någon vunnit två.
//   * REVANSCH: förloraren som var aktiv står sist i kön igen; "!ut" i chatten tar en själv ur kön.
//   * KUNGEN MOT PUBLIKEN: står kungen ensam kvar möter den Publiken, när någon tappar eller chattar minst
//     PUBLIK_VANTA_MS efter förra matchen. Startar på en händelse, aldrig av klockan: på en tom sändning står allt still.
//   * KVÄLLENS TOPPLISTA: vinster och längsta svit, i vila (växlar med reglerna) och på vinnarkortet.
//
// SAMMA MATCH I VARJE OBS-KÄLLA. Tidslinjen räknas ur händelsernas tidsstämplar (servertid). Matchen stegas med fast
// tidssteg och spolas tillbaka när en händelse kommer sent. Allt som ritas — slagen, träffarna, siffrorna som flyter
// upp — räknas ur matchens logg och steg, aldrig ur när en viss webbläsare råkade rita, så två källor visar samma bild.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraRingkung) return;
  const M = window.VyraRingkungModell;
  if (!M) { console.error('ringkung-modell.js saknas — Ringkungen kan inte ritas'); return; }

  const TYP = 'templateBoxingRing';
  const OVERLAY = (() => { try { return document.documentElement.classList.contains('overlay-output') || new URLSearchParams(location.search).has('overlay'); } catch (_) { return false; } })();
  const FARSKT_MS = 15000, LAGRING = 'vyra-ringkung-';
  const INTRO_MS = 6000, AVGJORT_MS = 2400, VINNARE_MS = 6500, RONDPAUS_MS = 5000, PUBLIK_VANTA_MS = 8000;
  // Kungen, kön och vinstsviten gäller bara under sändningen: efter tre timmar utan händelser börjar en ny.
  const SANDNING_MS = 3 * 3600 * 1000;
  // Världen: 540 × 820. Stående, så att den ryms bredvid TikToks chatt och texten kan vara stor nog för en telefon.
  const B = 540, H = 820, BAS_BREDD = 360, BAS_HOJD = Math.round(BAS_BREDD * H / B);

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };

  // Ett SYNLIGT spel ritas ovanför alla andra widgetar i layouten (samma regel som Dragkamp, live 2026-12-09).
  const spelLager = (w, dold) => {
    const eget = Number(w && w.layer) || 1;
    const lista = typeof state !== 'undefined' && state && Array.isArray(state.widgets) ? state.widgets : [];
    if (dold || !lista.includes(w)) return eget;
    return Math.max(eget, 1 + Math.max(0, ...lista.filter(x => x && x !== w && !x.hidden).map(x => Number(x.layer) || 1)));
  };
  const MAX_BILD = 4096;
  const sakerBild = s => { try { return window.VyraSafe && window.VyraSafe.src ? window.VyraSafe.src(String(s || ''), '') : (/^(https?:|assets\/|\/api\/)/.test(String(s || '')) ? String(s) : ''); } catch (_) { return ''; } };
  const kortBild = s => { const b = sakerBild(s); return b.length <= MAX_BILD ? b : ''; };
  const namnAv = e => String((e && (e.nickname || e.displayName || e.username || e.uniqueId)) || 'Tittare').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || 'Tittare';
  const handtag = e => String((e && (e.username || e.uniqueId)) || '').replace(/^@/, '').toLocaleLowerCase('sv-SE').slice(0, 64);
  const LAGEN_NAMN = { en: 'En mot en', tva: 'Två mot två', blandat: 'Blandat' };
  const inst = w => {
    const g = M.giltigaGranser([w && w.rkGrans1, w && w.rkGrans2, w && w.rkGrans3, w && w.rkGrans4]);
    return {
      rubrik: String(w && w.rkRubrik != null ? w.rkRubrik : 'RINGKUNGEN').slice(0, 20),
      lage: M.LAGEN.includes(w && w.rkLage) ? w.rkLage : 'en',
      langd: klamp(w && w.rkLangd, M.MIN_LANGD / M.HZ, M.MAX_LANGD / M.HZ, M.STD_LANGD / M.HZ) * 1000,
      auto: !(w && w.rkAuto === false),
      ronder: w && Number(w.rkRonder) === 1 ? 1 : 3,
      revansch: !(w && w.rkRevansch === false),
      publik: !(w && w.rkPublik === false),
      likes: !(w && w.rkLikes === false),
      gavor: !(w && w.rkGavor === false),
      granser: g,
    };
  };

  // ---------- läget per widget ----------
  // { sess: modellens session (kö, kung, svit, liv, rekord, topp), m: { t0, t1, langd, fro, match, handelser, antal,
  //   ronder: [{ vinnare, satt, steg, liv, aktiva }] } | null, sist: senaste händelsen (ms), vila: när vilan började
  //   (förra matchens slut), stopp, handtag: { u: '@namn' }, test }
  // t1 är den PÅGÅENDE rondens start; handelser är den pågående rondens (publikens val följer med till nästa rond).
  const LAGE = new Map(), KORNING = new Map(), UTFALL = new Map();
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  const tomt = () => ({ sess: M.nySession(), m: null, sist: 0, vila: 0, stopp: false, handtag: {}, test: false });
  const giltigPerson = p => p && typeof p.u === 'string' && p.u
    ? { u: p.u.slice(0, 70), namn: String(p.namn || 'Tittare').slice(0, 40), bild: kortBild(p.bild), figur: M.FIGURER.includes(p.figur) ? p.figur : '' } : null;
  function giltigSession(x) {
    const s = M.nySession();
    if (!x || typeof x !== 'object') return s;
    s.ko = (Array.isArray(x.ko) ? x.ko : []).map(giltigPerson).filter(Boolean).slice(0, M.MAX_KO);
    s.kung = (Array.isArray(x.kung) ? x.kung : []).map(giltigPerson).filter(Boolean).slice(0, 2);
    s.svit = klamp(x.svit, 0, 1e6, 0) | 0;
    s.matcher = klamp(x.matcher, 0, 1e7, 0) | 0;
    if (x.liv && typeof x.liv === 'object') for (const p of s.kung) if (Number.isFinite(x.liv[p.u])) s.liv[p.u] = klamp(x.liv[p.u], 1, 1000, 100);
    if (x.rekord && Number.isFinite(x.rekord.svit) && Array.isArray(x.rekord.namn)) s.rekord = { svit: x.rekord.svit | 0, namn: x.rekord.namn.slice(0, 2).map(n => String(n).slice(0, 40)) };
    if (x.topp && typeof x.topp === 'object') for (const [u, t] of Object.entries(x.topp).slice(0, 500)) {
      if (t && typeof t === 'object' && Number.isFinite(t.v) && Number.isFinite(t.basta)) s.topp[u.slice(0, 70)] = { namn: String(t.namn || 'Tittare').slice(0, 40), v: klamp(t.v, 0, 1e6, 0) | 0, basta: klamp(t.basta, 0, 1e6, 0) | 0 };
    }
    return s;
  }
  function giltigMatch(x) {
    if (!x || !Number.isFinite(x.t0) || !Number.isFinite(x.t1) || !x.match || !Array.isArray(x.match.lag) || x.match.lag.length !== 2) return null;
    const kamp = p => p && typeof p.u === 'string' ? {
      u: p.u.slice(0, 70), namn: String(p.namn || 'Tittare').slice(0, 40), bild: kortBild(p.bild), figur: M.FIGURER.includes(p.figur) ? p.figur : M.figurFor(p),
      maxLiv: klamp(p.maxLiv, 1, 1000, 100), liv: klamp(p.liv, 1, 1000, 100), kung: !!p.kung, niva: klamp(p.niva, 0, 9, 0) | 0,
      uppgradering: String(p.uppgradering || '').slice(0, 20), kraft: klamp(p.kraft, 1, 2, 1), garde: klamp(p.garde, 1, 3, 1),
      publik: p.u === M.PUBLIK,
    } : null;
    const lag = x.match.lag.map(l => (Array.isArray(l) ? l : []).map(kamp).filter(Boolean).slice(0, 2));
    if (!lag[0].length || !lag[1].length) return null;
    return {
      t0: x.t0, t1: x.t1, langd: klamp(x.langd, M.MIN_LANGD, M.MAX_LANGD, M.STD_LANGD) | 0, fro: x.fro >>> 0,
      granser: M.giltigaGranser(x.granser),
      match: { lage: M.LAGEN.includes(x.match.lage) ? x.match.lage : 'en', boss: !!x.match.boss, publik: lag[1].some(p => p.publik), lag, fran: (Array.isArray(x.match.fran) ? x.match.fran : []).filter(u => typeof u === 'string').slice(0, 4) },
      handelser: (Array.isArray(x.handelser) ? x.handelser : []).filter(h => h && Number.isInteger(h.s) && typeof h.u === 'string' && /^[vctg]$/.test(h.t)).slice(0, 20000),
      // En match sparad före ronderna är en match om en rond.
      antal: x.antal === 3 ? 3 : 1,
      ronder: (Array.isArray(x.ronder) ? x.ronder : []).filter(r => r && (r.vinnare === 0 || r.vinnare === 1)).slice(0, 2).map(r => ({
        vinnare: r.vinnare, satt: r.satt === 'ko' ? 'ko' : 'tid', steg: klamp(r.steg, 0, M.MAX_LANGD, 0) | 0,
        liv: r.liv && typeof r.liv === 'object' ? Object.fromEntries(Object.entries(r.liv).slice(0, 4).filter(([, v]) => Number.isFinite(v)).map(([u, v]) => [u.slice(0, 70), klamp(v, 0, 1000, 0)])) : {},
        aktiva: (Array.isArray(r.aktiva) ? r.aktiva : []).filter(u => typeof u === 'string').slice(0, 4).map(u => u.slice(0, 70)) })),
    };
  }
  function lage(w) {
    const id = String(w.id);
    let s = LAGE.get(id);
    if (!s) {
      s = tomt();
      try {
        const sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null');
        if (sp && typeof sp === 'object') {
          s.sess = giltigSession(sp.sess); s.m = giltigMatch(sp.m); s.sist = Number(sp.sist) || 0; s.vila = Number(sp.vila) || 0; s.stopp = !!sp.stopp;
          if (sp.handtag && typeof sp.handtag === 'object') for (const [u, h] of Object.entries(sp.handtag).slice(0, 200)) if (typeof h === 'string') s.handtag[u.slice(0, 70)] = h.slice(0, 64);
        }
      } catch (_) {}
      LAGE.set(id, s);
    }
    return s;
  }
  let sparTimer = 0;
  const sparaKo = new Set();
  function spara(w, direkt) {
    const s = LAGE.get(String(w.id));
    if (!s || s.test) return;
    sparaKo.add(w);
    const gor = () => {
      sparTimer = 0;
      for (const x of sparaKo) {
        const l = LAGE.get(String(x.id));
        if (!l || l.test) continue;
        try { localStorage.setItem(LAGRING + x.id, JSON.stringify({ sess: l.sess, m: l.m, sist: l.sist, vila: l.vila, stopp: l.stopp, handtag: l.handtag })); } catch (_) {}
      }
      sparaKo.clear();
    };
    if (direkt) { clearTimeout(sparTimer); gor(); } else if (!sparTimer) sparTimer = setTimeout(gor, 1000);
  }

  // Körningen byggs när matchen finns och hålls i minnet; nyckeln är matchens start.
  function korning(w, s) {
    const id = String(w.id), nyckel = s.m.t0 + '|' + s.m.t1;
    let k = KORNING.get(id);
    if (!k || k.__nyckel !== nyckel) {
      k = M.skapaMatch({ fro: s.m.fro, langd: s.m.langd, lag: s.m.match.lag, boss: s.m.match.boss, granser: s.m.granser, handelser: s.m.handelser });
      k.__nyckel = nyckel;
      KORNING.set(id, k);
    }
    return k;
  }
  // Vad matchen ger när den förs in: räknat på en kopia av sessionen, så att vinnarkortet kan visa det innan.
  // Med ronder är resultatet hela matchens: vinnaren av den avgörande ronden, dess liv, och alla som varit aktiva i
  // någon rond (för revanschen).
  function matchResultat(s, k) {
    const r = M.resultat(k);
    const aktiva = new Set(r.aktiva);
    for (const x of s.m.ronder || []) for (const u of x.aktiva || []) aktiva.add(u);
    return Object.assign({}, r, { aktiva: [...aktiva].sort(), ronder: (s.m.ronder || []).map(x => x.vinnare).concat([r.vinnare]) });
  }
  function utfall(w, s, k) {
    const id = String(w.id), nyckel = s.m.t0 + '|' + (s.m.ronder || []).length + '|' + k.slut + '|' + k.vinnare;
    let u = UTFALL.get(id);
    if (!u || u.nyckel !== nyckel) {
      const kopia = JSON.parse(JSON.stringify(s.sess));
      const r = matchResultat(s, k);
      u = { nyckel, r, handelser: M.avslutaMatch(kopia, s.m.match, r, { revansch: inst(w).revansch || s.test }), efter: kopia };
      UTFALL.set(id, u);
    }
    return u;
  }
  // Försöker starta nästa match vid tiden `at`: kön måste räcka för läget, och spelet får inte vara pausat.
  function forsokStarta(w, s, at) {
    if (s.m || s.stopp) return false;
    const i = inst(w), match = M.nastaMatch(s.sess, i.lage);
    if (!match) return false;
    s.m = { t0: at, t1: at + INTRO_MS, langd: Math.round(i.langd / M.STEG_MS), fro: M.matchFro(at), granser: i.granser, match, handelser: [], antal: i.ronder, ronder: [] };
    KORNING.delete(String(w.id));
    return true;
  }
  // KUNGEN MOT PUBLIKEN: en rond, och bara när kön inte räcker till en vanlig match.
  function startaPublik(w, s, at) {
    if (s.m || s.stopp) return false;
    const i = inst(w), match = M.publikMatch(s.sess, i.lage);
    if (!match) return false;
    s.m = { t0: at, t1: at + INTRO_MS, langd: Math.round(i.langd / M.STEG_MS), fro: M.matchFro(at), granser: i.granser, match, handelser: [], antal: 1, ronder: [] };
    KORNING.delete(String(w.id));
    return true;
  }
  const kanPublik = (w, s, at) => { const i = inst(w); return i.auto && i.publik && !s.stopp && !s.m && s.sess.kung.length > 0 && at >= (s.vila || 0) + PUBLIK_VANTA_MS; };
  // Tidslinjen framåt, bara ur tidsstämplar: en avgjord match förs in när vinnarkortet visats klart, och nästa match
  // börjar på exakt den tiden om kön räcker — samma i varje källa.
  function framat(w, s, nu) {
    if (!s.m && !s.test && s.sist && nu - s.sist > SANDNING_MS) { const handtag_ = {}; Object.assign(s, tomt(), { handtag: handtag_ }); spara(w); }
    for (let varv = 0; varv < 6; varv++) {
      if (!s.m || nu < s.m.t1) return;
      const k = korning(w, s);
      M.stega(k, Math.floor((nu - s.m.t1) / M.STEG_MS));
      if (!k.slut) return;
      const slutTid = s.m.t1 + k.slut * M.STEG_MS;
      const st = M.stallning((s.m.ronder || []).concat([{ vinnare: k.vinnare }]), s.m.antal);
      // En rond är slut men inte matchen: nästa rond börjar efter rondpausen, med publikens val kvar. Ronden förs in
      // först när pausen är slut (7,4 s), så att en händelse som kommer några sekunder sent fortfarande räknas i den.
      if (!st.klar) {
        const nyStart = slutTid + AVGJORT_MS + RONDPAUS_MS;
        if (nu < nyStart) return;
        const r = M.resultat(k);
        s.m.ronder.push({ vinnare: r.vinnare, satt: r.satt, steg: r.steg, liv: r.liv, aktiva: r.aktiva });
        s.m.t1 = nyStart;
        s.m.handelser = s.m.handelser.filter(h => h.t === 'v').map(h => Object.assign({}, h, { s: 0 }));
        KORNING.delete(String(w.id));
        spara(w, true); // en rondövergång är sällsynt och får inte gå förlorad vid en omladdning
        continue;
      }
      const nasta = slutTid + AVGJORT_MS + VINNARE_MS;
      if (nu < nasta) return;
      const r = matchResultat(s, k);
      s.forra = { handelser: M.avslutaMatch(s.sess, s.m.match, r, { revansch: inst(w).revansch || s.test }) };
      s.m = null; s.vila = nasta; KORNING.delete(String(w.id)); UTFALL.delete(String(w.id));
      if (inst(w).auto || s.test) forsokStarta(w, s, nasta);
      spara(w, true);
    }
  }
  // Var i tidslinjen är vi? { fas: 'vila' | 'intro' | 'match' | 'avgjort' | 'vinnare', … }
  function fas(w, nu) {
    const s = lage(w);
    framat(w, s, nu);
    if (!s.m) return { fas: 'vila' };
    const ronder = s.m.ronder || [], rond = ronder.length, st = M.stallning(ronder, s.m.antal);
    const omRond = { rond, antal: s.m.antal || 1, vunna: st.vunna };
    if (nu < s.m.t1) return rond
      ? Object.assign({ fas: 'rondpaus', kvar: s.m.t1 - nu, efter: nu - (s.m.t1 - RONDPAUS_MS), forra: ronder[rond - 1] }, omRond)   // bara för en sen händelse
      : { fas: 'intro', kvar: s.m.t1 - nu, efter: nu - s.m.t0 };
    const k = korning(w, s), steg = (nu - s.m.t1) / M.STEG_MS;
    M.stega(k, Math.floor(steg));
    if (!k.slut || steg < k.slut) return Object.assign({ fas: 'match', steg, k, kvar: Math.max(0, (s.m.langd - steg) * M.STEG_MS) }, omRond);
    const efter = nu - (s.m.t1 + k.slut * M.STEG_MS);
    const efterRond = M.stallning(ronder.concat([{ vinnare: k.vinnare }]), s.m.antal);
    if (efter >= AVGJORT_MS && !efterRond.klar) return { fas: 'rondpaus', k, rond: rond + 1, antal: s.m.antal, vunna: efterRond.vunna, forra: { vinnare: k.vinnare, satt: k.satt },
      kvar: AVGJORT_MS + RONDPAUS_MS - efter, efter: efter - AVGJORT_MS };
    if (efter < AVGJORT_MS || !efterRond.klar) return Object.assign({ fas: 'avgjort', k, efter, steg: k.slut }, omRond, { vunna: efterRond.vunna });
    return Object.assign({ fas: 'vinnare', k, efter: efter - AVGJORT_MS, steg: k.slut, utfall: utfall(w, s, k) }, omRond, { vunna: efterRond.vunna });
  }
  // Hur många till som behövs i kön innan nästa match kan börja i läget.
  function saknas(sess, lage_) {
    for (let n = 0; n <= 4; n++) {
      const prov = Object.assign({}, sess, { ko: sess.ko.concat(Array.from({ length: n }, (_, j) => ({ u: '\u0000prov' + j, namn: '' }))) });
      if (M.nastaMatch(prov, lage_)) return n;
    }
    return 4;
  }
  const kamparI = s => s.m ? s.m.match.lag[0].concat(s.m.match.lag[1]) : [];

  // En livehändelse mot en widget, bedömd på sin egen tidsstämpel. Returnerar vad som hände (för proven).
  function hantera(w, e, nu) {
    const t = M.tolka(e);
    if (!t) return null;
    const at = Number(e && e.at) || (e && e.timestamp && Date.parse(e.timestamp)) || nu || Date.now();
    const s = lage(w), i = inst(w);
    const f = fas(w, at);
    s.sist = Math.max(s.sist, at);
    if (t.stopp) {
      s.stopp = true;
      // En match som pågår avbryts utan resultat; kämparna står kvar först i kön.
      if (s.m) { s.m = null; KORNING.delete(String(w.id)); }
      spara(w, true); return 'pausad';
    }
    if (t.start) {
      s.stopp = false;
      const ok = forsokStarta(w, s, at);
      spara(w, true);
      return ok ? 'startad' : s.m ? null : 'for-fa';
    }
    if (t.ut) {
      const namn = t.namn.replace(/^@/, '');
      const iKo = s.sess.ko.find(p => p.namn.toLocaleLowerCase('sv-SE') === namn || s.handtag[p.u] === namn || p.u === 'u:' + namn);
      if (iKo && !kamparI(s).some(p => p.u === iKo.u)) { M.taBort(s.sess, iKo.u); spara(w, true); return 'ut'; }
      const kung = s.sess.kung.find(p => p.namn.toLocaleLowerCase('sv-SE') === namn || s.handtag[p.u] === namn || p.u === 'u:' + namn);
      if (kung && !s.m) { s.sess.kung = []; s.sess.svit = 0; s.sess.liv = {}; spara(w, true); return 'avsatt'; }
      return null;
    }
    const nyck = M.nycklar(e);
    if (!nyck.length) return null;
    if (t.lamna) {
      const iKo = s.sess.ko.find(p => nyck.includes(p.u));
      if (!iKo || kamparI(s).some(p => p.u === iKo.u)) return null;
      M.taBort(s.sess, iKo.u); spara(w, true); return 'lamnat';
    }
    // KUNGEN MOT PUBLIKEN börjar på en tittares tap, chatt eller gåva — aldrig av klockan.
    if (f.fas === 'vila' && !t.med && (t.tap || t.chatt || t.gava) && kanPublik(w, s, at) && !s.sess.kung.some(p => nyck.includes(p.u))) {
      if (startaPublik(w, s, at)) { spara(w, true); return 'publik-start'; }
    }
    if (t.med) {
      const vem = { u: nyck[0], namn: namnAv(e), bild: kortBild(e.profileImage || e.avatarUrl || e.profilePictureUrl), figur: t.figur };
      if (s.sess.ko.some(p => nyck.includes(p.u) && p.u !== vem.u)) return null;
      if (kamparI(s).some(p => nyck.includes(p.u)) && !s.sess.ko.some(p => p.u === vem.u)) return null;
      const ny = M.anmal(s.sess, vem);
      const h = handtag(e);
      if (ny && h) s.handtag[vem.u] = h;
      if (!ny) { spara(w); return t.figur ? 'figur' : null; }
      if (i.auto && f.fas === 'vila') forsokStarta(w, s, at);
      spara(w, true);
      return 'med';
    }
    if (f.fas !== 'intro' && f.fas !== 'match') return null;
    const kampe = kamparI(s).find(p => nyck.includes(p.u));
    const u = kampe ? kampe.u : nyck[0];
    const steg = f.fas === 'match' ? M.stegFor(s.m.t1, at) : 0;
    const lagg = h => {
      if (s.m.handelser.length >= 20000) return false;
      // Under matchkortet finns oftast ingen körning än; men en källa som redan ritat matchen (en sen händelse) har en,
      // och då måste valet in i den också — annars visar två OBS-källor olika publik.
      const finns = KORNING.get(String(w.id));
      const k = f.fas === 'match' ? korning(w, s) : finns && finns.__nyckel === s.m.t0 + '|' + s.m.t1 ? finns : null;
      if (k && !M.laggTill(k, h)) return false;
      s.m.handelser.push(h);
      return true;
    };
    const motPublik = !!s.m.match.publik;
    if (t.chatt) {
      if (kampe) { if (f.fas !== 'match' || !lagg({ s: steg, t: 'c', u })) return null; spara(w); return 'garde'; }
      // Mot publiken är all chatt från publiken Publikens garde.
      if (motPublik) { if (f.fas !== 'match' || !lagg({ s: steg, t: 'c', u })) return null; spara(w); return 'publik-garde'; }
      if (!t.val) return null;
      if (!lagg({ s: steg, t: 'v', u, val: t.val })) return null;
      spara(w); return 'sida';
    }
    if (f.fas !== 'match') return null;
    if (t.tap && i.likes) { if (!lagg({ s: steg, t: 't', u, n: t.antal })) return null; spara(w); return kampe ? 'slag' : motPublik ? 'publik-slag' : 'heja'; }
    if (t.gava && i.gavor) { if (!lagg({ s: steg, t: 'g', u, pris: t.pris, n: t.antal })) return null; spara(w); return 'gava'; }
    return null;
  }

  // ---------- färger och text ----------
  const FONT = 'Inter, "Segoe UI", Arial, sans-serif';
  const F = (vikt, px) => `${vikt} ${px}px ${FONT}`;
  const KONTUR = '#1a1320', GULD = '#ffd84a', TEXT = '#ffffff', DAMPAD = '#a3abbf';
  const FARGER = ['#ff6b4a', '#3fb6ff', '#b8f24a', '#ffc93c', '#ff5fa8', '#7de3d0', '#c08bff', '#ff9a3c'];
  const HUD = [['#f3c9a4', '#d99a70', '#a8694a'], ['#e2a878', '#bd7f52', '#8a5434'], ['#c98a5c', '#9e6238', '#6e3f22'], ['#8d5a3b', '#6b3f26', '#46261a']];
  const HAR = ['#2b1d18', '#6b3a1f', '#e0b04a', '#1d1512', '#8a4a22', '#b5562a'];
  const hash = t => M.fro('ringkung-utseende#' + t);
  const fargFor = u => FARGER[hash(u) % FARGER.length];
  function ljusare(hex, f) { const n = parseInt(hex.slice(1), 16); const k = c => Math.round(c + (255 - c) * f); return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`; }
  function morkare(hex, f) { const n = parseInt(hex.slice(1), 16); const k = c => Math.round(c * (1 - f)); return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`; }
  function rundRekt(g, x, y, b, h, r) { r = Math.min(r, b / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath(); }
  // Ett namn i en lista: högst 14 tecken, så att en rad med flera namn ryms.
  const passaNamn = (g, namn) => { const a = Array.from(String(namn)); return a.length > 14 ? a.slice(0, 13).join('') + '…' : a.join(''); };
  function passa(g, text, max) {
    text = String(text);
    if (g.measureText(text).width <= max) return text;
    const t = Array.from(text);
    while (t.length > 1 && g.measureText(t.join('') + '…').width > max) t.pop();
    return t.join('') + '…';
  }
  const mjuk = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const initial = namn => Array.from(String(namn || '').replace(/^[@_.\s]+/, '') || '?')[0].toLocaleUpperCase('sv-SE');
  const nyDuk = (b, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, b); c.height = Math.max(1, h); return c; };

  // ---------- profilbilder ----------
  const BILDER = new Map();
  function bild(url) {
    if (!url || typeof Image === 'undefined') return null;
    let b = BILDER.get(url);
    if (!b) {
      if (BILDER.size > 200) BILDER.delete(BILDER.keys().next().value);
      b = { img: new Image(), ok: false };
      b.img.decoding = 'async';
      b.img.onload = () => { b.ok = true; RUNDA.clear(); };
      b.img.src = url;
      BILDER.set(url, b);
    }
    return b.ok ? b.img : null;
  }
  const RUNDA = new Map();
  // En rund bricka: profilbilden, annars initialen på spelarens färg.
  function bricka(g, p, x, y, r, skala) {
    const img = p && bild(p.bild), rpx = Math.max(3, Math.round(r * skala)), nyckel = (p ? p.u : '-') + '|' + rpx + '|' + (img ? 1 : 0);
    let c = RUNDA.get(nyckel);
    if (!c) {
      if (RUNDA.size > 300) RUNDA.clear();
      const st = rpx * 2 + 2, m = st / 2, farg = fargFor(p ? p.u : '-');
      c = nyDuk(st, st);
      const h = c.getContext('2d');
      if (h) {
        h.save(); h.beginPath(); h.arc(m, m, rpx, 0, Math.PI * 2); h.clip();
        h.fillStyle = farg; h.fillRect(0, 0, st, st);
        if (img) { const kv = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height) || 1; try { h.drawImage(img, ((img.naturalWidth || img.width) - kv) / 2, ((img.naturalHeight || img.height) - kv) / 2, kv, kv, m - rpx, m - rpx, rpx * 2, rpx * 2); } catch (_) {} }
        else { h.fillStyle = '#10131b'; h.font = F(900, Math.round(rpx * 1.05)); h.textAlign = 'center'; h.textBaseline = 'middle'; h.fillText(initial(p && p.namn), m, m + rpx * 0.08); }
        h.restore();
      }
      RUNDA.set(nyckel, c);
    }
    const st = c.width / skala;
    g.drawImage(c, x - st / 2, y - st / 2, st, st);
  }

  // ---------- arenan ----------
  const DY = -60;   // ringen ligger 60 enheter högre än i förhandsvisningen, så att kön får plats under
  function arena(g) {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#141826'); bg.addColorStop(1, '#07080c');
    g.fillStyle = bg; rundRekt(g, 2, 2, B - 4, H - 4, 28); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2; rundRekt(g, 3, 3, B - 6, H - 6, 27); g.stroke();
    g.save(); g.translate(0, DY);
    const sl = g.createRadialGradient(B / 2, 520, 20, B / 2, 560, 360);
    sl.addColorStop(0, 'rgba(255,240,210,.20)'); sl.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = sl; g.fillRect(4, 240, B - 8, 520);
    g.fillStyle = '#20263a'; g.beginPath(); g.moveTo(60, 700); g.lineTo(480, 700); g.lineTo(430, 470); g.lineTo(110, 470); g.closePath(); g.fill();
    g.fillStyle = '#2a3150'; g.beginPath(); g.moveTo(60, 700); g.lineTo(480, 700); g.lineTo(492, 728); g.lineTo(48, 728); g.closePath(); g.fill();
    const stolpe = (x, y1, y2) => { const sg = g.createLinearGradient(x - 6, 0, x + 6, 0); sg.addColorStop(0, '#f2f3f7'); sg.addColorStop(1, '#8b8f9c'); g.fillStyle = sg; rundRekt(g, x - 6, y1, 12, y2 - y1, 4); g.fill(); };
    stolpe(110, 390, 472); stolpe(430, 390, 472); stolpe(60, 600, 702); stolpe(480, 600, 702);
    ['#e8473a', '#f1f1f1', '#3a7be8'].forEach((c, i) => {
      g.strokeStyle = c; g.lineWidth = 4;
      const dy = i * 26;
      g.beginPath(); g.moveTo(110, 400 + dy); g.lineTo(430, 400 + dy); g.stroke();
      g.beginPath(); g.moveTo(60, 612 + dy); g.lineTo(110, 400 + dy); g.moveTo(480, 612 + dy); g.lineTo(430, 400 + dy); g.stroke();
    });
    g.restore();
  }
  function framRep(g) {
    g.save(); g.translate(0, DY);
    ['#e8473a', '#f1f1f1', '#3a7be8'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.moveTo(60, 612 + i * 26); g.lineTo(480, 612 + i * 26); g.stroke(); });
    g.restore();
  }

  // ---------- kämpen: tecknad 3D-look ----------
  // Ljuset kommer från strålkastaren uppe till vänster; varje del har en skuggad sida, en ljus kant och en mörk kontur,
  // så figuren läser som rund även på en liten telefon. Tjej: hästsvans, sporttopp och ögonfransar. Kille: kort hår och
  // bar överkropp. Allt ritas som om kämpen tittar åt höger; laget till höger speglas.
  function ror(g, x1, y1, x2, y2, w, hud) {
    g.lineCap = 'round';
    g.strokeStyle = KONTUR; g.lineWidth = w + 6; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = hud[1]; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const nx = -(y2 - y1), ny = x2 - x1, l = Math.hypot(nx, ny) || 1, o = w * 0.18;
    g.strokeStyle = hud[0]; g.lineWidth = w * 0.45;
    g.beginPath(); g.moveTo(x1 - nx / l * o, y1 - ny / l * o); g.lineTo(x2 - nx / l * o, y2 - ny / l * o); g.stroke();
  }
  function handske(g, x, y, r, farg, vinkel) {
    g.save(); g.translate(x, y); g.rotate(vinkel);
    g.fillStyle = '#f4f4f6'; g.strokeStyle = KONTUR; g.lineWidth = 3;
    rundRekt(g, -r * 1.25, -r * 0.55, r * 0.6, r * 1.1, 5); g.fill(); g.stroke();
    const gr = g.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.15, 0, 0, r * 1.15);
    gr.addColorStop(0, ljusare(farg, 0.45)); gr.addColorStop(0.55, farg); gr.addColorStop(1, morkare(farg, 0.45));
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r * 1.05, r, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = morkare(farg, 0.15); g.beginPath(); g.ellipse(-r * 0.15, r * 0.62, r * 0.42, r * 0.28, 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-r * 0.2, -r * 0.5, r * 0.32, r * 0.14, -0.4, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function ansikte(g, min, farg, tjej) {
    const oga = (x, liten) => {
      if (min === 'ko') { g.strokeStyle = KONTUR; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x - 5, -6); g.lineTo(x + 5, 4); g.moveTo(x + 5, -6); g.lineTo(x - 5, 4); g.stroke(); return; }
      const h = min === 'ont' ? 2.5 : 7;
      g.fillStyle = '#fff'; g.strokeStyle = KONTUR; g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(x, -1, liten ? 5 : 6, h, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      if (tjej && min !== 'ont') { g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 4, -7); g.lineTo(x + 8, -10); g.stroke(); }
      if (min !== 'ont') { g.fillStyle = KONTUR; g.beginPath(); g.arc(x + 2, 0, 3.2, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 3, -2, 1.1, 0, Math.PI * 2); g.fill(); }
    };
    oga(10, true); oga(24, false);
    g.strokeStyle = KONTUR; g.lineWidth = 4; g.lineCap = 'round';
    const arg = min === 'slag' ? 4 : min === 'ont' ? -3 : 1.5;
    g.beginPath(); g.moveTo(4, -12 - arg); g.lineTo(14, -10 + arg); g.moveTo(19, -10 + arg); g.lineTo(30, -13 - arg); g.stroke();
    if (min === 'slag') { g.fillStyle = KONTUR; rundRekt(g, 12, 13, 16, 8, 3); g.fill(); g.fillStyle = farg; g.fillRect(14, 15, 12, 3); }
    else if (min === 'ont' || min === 'ko') { g.fillStyle = KONTUR; g.beginPath(); g.ellipse(20, 17, 5, 6, 0, 0, Math.PI * 2); g.fill(); }
    else if (min === 'glad') { g.strokeStyle = KONTUR; g.lineWidth = 3; g.beginPath(); g.arc(19, 11, 8, 0.2, Math.PI - 0.2); g.stroke(); }
    else { g.strokeStyle = KONTUR; g.lineWidth = 3; g.beginPath(); g.moveTo(13, 16); g.quadraticCurveTo(20, 13, 27, 15); g.stroke(); }
  }
  // o: { x, y (fötterna), rikt (1 = tittar åt höger), skala, sl 0–1 (slaget), hand (0/1), tr 0–1 (träffen), fall 0–1,
  //      ute, vann, t (sekunder), kung, boss, handskar, skold, garde }
  function kampe(g, p, o) {
    const rikt = o.rikt, farg = fargFor(p.u), hud = HUD[(hash(p.u) >>> 7) % HUD.length], har = HAR[(hash(p.u) >>> 11) % HAR.length];
    const tjej = p.figur === 'tjej', sl = o.sl, tr = o.tr, t = o.t, fall = o.fall;
    // Vinnaren hoppar av glädje med händerna i luften; den som ligger rör sig inte (stjärnorna snurrar).
    const studs = o.ute ? 0 : o.vann ? Math.abs(Math.sin(t * Math.PI * 1.5)) * 18 : Math.abs(Math.sin(t * Math.PI * 2.2)) * 7;
    const min = o.ute ? 'ko' : tr > 0.3 ? 'ont' : sl > 0.2 ? 'slag' : o.vann ? 'glad' : 'lugn';
    g.save();
    g.translate(o.x - rikt * tr * 16, o.y);
    g.scale(o.skala, o.skala);
    g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(rikt * fall * -30, 2, 70 + fall * 20, 13, 0, 0, Math.PI * 2); g.fill();
    if (o.ute) { g.translate(rikt * -fall * 12, fall * 38); g.rotate(rikt * -fall * 0.32); }   // segnar bakåt mot repen
    g.scale(rikt, 1);
    const lut = sl * 0.10 - tr * 0.18 + (o.vann ? -0.05 : 0.04);
    const hy = -86 + studs * 0.5;
    for (const [fx, bak] of [[-22, true], [26, false]]) {
      ror(g, fx * 0.4, hy, fx, -14, 20, bak ? [hud[1], hud[2]] : hud);
      g.fillStyle = bak ? '#2a2633' : '#3a3546'; g.strokeStyle = KONTUR; g.lineWidth = 3;
      rundRekt(g, fx - 14, -22, 34, 22, 9); g.fill(); g.stroke();
      g.fillStyle = '#e9e9ee'; g.fillRect(fx - 9, -17, 18, 3); g.fillRect(fx - 9, -11, 18, 3);
    }
    g.translate(0, -studs);
    g.rotate(lut);
    const handFarg = o.handskar ? '#ffbf1f' : '#d8262e';
    const axl = [-6, -150], axlF = [22, -146];
    const bakSlag = o.hand === 1 ? sl : 0, framSlag = o.hand === 0 ? sl : 0, upp = o.vann ? 1 : 0;
    const bH = upp ? [-10, -232] : [44 + bakSlag * 70, -150 - bakSlag * 4];
    const bA = upp ? [-20, -196] : [20 + bakSlag * 30, -118 - bakSlag * 20];
    ror(g, axl[0], axl[1], bA[0], bA[1], 19, [hud[1], hud[2]]); ror(g, bA[0], bA[1], bH[0], bH[1], 17, [hud[1], hud[2]]);
    handske(g, bH[0], bH[1], 21, morkare(handFarg, 0.12), upp ? -1.5 : 0);
    const by = g.createLinearGradient(-40, 0, 40, 0); by.addColorStop(0, ljusare(farg, 0.25)); by.addColorStop(1, morkare(farg, 0.35));
    g.fillStyle = by; g.strokeStyle = KONTUR; g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(-36, -112); g.lineTo(36, -112); g.lineTo(42, -70); g.lineTo(4, -64); g.lineTo(0, -76); g.lineTo(-4, -64); g.lineTo(-42, -70); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#f4f4f6'; rundRekt(g, -37, -120, 74, 12, 4); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(28, -106, 5, 36);
    const kropp = () => { g.beginPath(); g.moveTo(-34, -186); g.quadraticCurveTo(0, -196, 36, -184); g.quadraticCurveTo(42, -150, 30, -118); g.lineTo(-30, -118); g.quadraticCurveTo(-42, -150, -34, -186); g.closePath(); };
    const kr = g.createRadialGradient(-12, -175, 8, 0, -150, 62);
    kr.addColorStop(0, hud[0]); kr.addColorStop(0.65, hud[1]); kr.addColorStop(1, hud[2]);
    g.fillStyle = kr; g.lineWidth = 3.5; kropp(); g.fill(); g.stroke();
    if (tjej) {
      const tg = g.createLinearGradient(-36, 0, 38, 0); tg.addColorStop(0, ljusare(farg, 0.2)); tg.addColorStop(1, morkare(farg, 0.35));
      g.fillStyle = tg; g.strokeStyle = KONTUR; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(-30, -184); g.quadraticCurveTo(-18, -176, -12, -184); g.quadraticCurveTo(4, -170, 22, -184); g.quadraticCurveTo(28, -178, 36, -182);
      g.quadraticCurveTo(41, -160, 36, -144); g.quadraticCurveTo(0, -138, -36, -144); g.quadraticCurveTo(-41, -162, -30, -184); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-34, -150); g.quadraticCurveTo(0, -144, 36, -150); g.stroke();
      g.strokeStyle = 'rgba(60,25,15,.25)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(4, -132); g.lineTo(4, -122); g.stroke();
    } else {
      g.strokeStyle = 'rgba(60,25,15,.28)'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-18, -160); g.quadraticCurveTo(-4, -152, 2, -162); g.moveTo(6, -162); g.quadraticCurveTo(14, -152, 26, -160); g.moveTo(4, -146); g.lineTo(4, -124); g.stroke();
    }
    if (tr > 0.55) { g.globalAlpha = (tr - 0.55) * 1.1; g.fillStyle = '#ff6040'; kropp(); g.fill(); g.globalAlpha = 1; }
    if (tjej) {
      g.save(); g.translate(-22, -236);
      g.rotate(0.5 + Math.sin(t * 7) * 0.25 + tr * 0.6 - sl * 0.3);
      g.fillStyle = har; g.strokeStyle = KONTUR; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(-34, 4, -30, 52); g.quadraticCurveTo(-20, 40, -12, 46); g.quadraticCurveTo(-8, 18, 8, 6); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-24, 14, -22, 38); g.stroke();
      g.restore();
    }
    g.save(); g.translate(6, -222); g.rotate(-tr * 0.35 + sl * 0.06);
    const hg = g.createRadialGradient(-10, -14, 4, 0, 0, 40);
    hg.addColorStop(0, hud[0]); hg.addColorStop(0.7, hud[1]); hg.addColorStop(1, hud[2]);
    g.fillStyle = hg; g.strokeStyle = KONTUR; g.lineWidth = 3.5;
    g.beginPath(); g.ellipse(0, 0, 34, 36, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = hud[1]; g.beginPath(); g.ellipse(-20, 4, 7, 10, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = farg; g.beginPath(); g.moveTo(-34, -14); g.quadraticCurveTo(0, -26, 34, -14); g.lineTo(33, -4); g.quadraticCurveTo(0, -16, -34, -4); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-32, -10); g.quadraticCurveTo(-48, -14 + Math.sin(t * 9) * 4, -56, -2 + Math.sin(t * 9) * 5); g.lineTo(-52, 4); g.quadraticCurveTo(-44, -4, -32, -2); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = har;
    if (tjej) { g.beginPath(); g.moveTo(-34, -6); g.quadraticCurveTo(-34, -40, 0, -39); g.quadraticCurveTo(30, -40, 33, -20); g.quadraticCurveTo(0, -30, -26, -20); g.quadraticCurveTo(-30, -10, -34, -6); g.fill(); g.stroke(); }
    else { g.beginPath(); g.moveTo(-30, -20); g.quadraticCurveTo(-24, -40, 0, -37); g.quadraticCurveTo(26, -38, 30, -20); g.quadraticCurveTo(0, -30, -30, -20); g.fill(); g.stroke(); }
    g.translate(-4, 2); ansikte(g, min, farg, tjej);
    g.restore();
    if (o.ute && fall >= 1) {
      for (let i = 0; i < 3; i++) {
        const v = t * 4 + i * 2.1, sx = 6 + Math.cos(v) * 34, sy = -262 + Math.sin(v) * 9;
        g.fillStyle = GULD; g.strokeStyle = KONTUR; g.lineWidth = 2; g.beginPath();
        for (let j = 0; j < 10; j++) { const r = j % 2 ? 4 : 9, a = j * Math.PI / 5 - Math.PI / 2; g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
        g.closePath(); g.fill(); g.stroke();
      }
    }
    if (o.kung) {
      g.save(); g.translate(6, -268 - Math.sin(t * 4) * 2);
      const kg = g.createLinearGradient(0, -22, 0, 6); kg.addColorStop(0, '#fff3a6'); kg.addColorStop(0.5, '#ffcf3a'); kg.addColorStop(1, '#c48a12');
      g.fillStyle = kg; g.strokeStyle = KONTUR; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-22, 6); g.lineTo(-24, -16); g.lineTo(-11, -5); g.lineTo(0, -24); g.lineTo(11, -5); g.lineTo(24, -16); g.lineTo(22, 6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#e8473a'; g.beginPath(); g.arc(0, -2, 3.5, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // Uppgraderingarnas aura från 15 vinster: en gyllene glöd bakom figuren syns inte bakom kroppen, så den ligger som en ring.
    if (o.aura && !o.ute) { g.save(); g.globalAlpha = 0.35 + 0.15 * Math.sin(t * 5); g.strokeStyle = GULD; g.lineWidth = 6; g.shadowColor = GULD; g.shadowBlur = 18; g.beginPath(); g.ellipse(6, -140, 82, 150, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
    const fH = upp ? [40, -238] : [52 + framSlag * 88, -170 - framSlag * 2];
    const fA = upp ? [44, -196] : [42 + framSlag * 40, -128 - framSlag * 22];
    ror(g, axlF[0], axlF[1], fA[0], fA[1], 20, hud); ror(g, fA[0], fA[1], fH[0], fH[1], 18, hud);
    handske(g, fH[0], fH[1], 23, handFarg, upp ? -1.5 : 0);
    if (!o.ute && (o.skold > 0 || o.garde > 0)) {
      const sk = o.skold > 0;
      g.strokeStyle = sk ? 'rgba(120,205,255,.9)' : 'rgba(255,216,74,.85)'; g.lineWidth = 5;
      g.shadowColor = g.strokeStyle; g.shadowBlur = 14;
      g.beginPath(); g.arc(30, -160, 95, -1.0, 1.0); g.stroke(); g.shadowBlur = 0;
    }
    g.restore();
  }

  // ---------- uppställningen ----------
  // Var kämparna står: kungens sida till vänster. I två mot två står partnern snett bakom, lite mindre. Bossen är större.
  function platser(match) {
    const ut = new Map();
    match.lag.forEach((lag, li) => {
      const rikt = li === 0 ? 1 : -1;
      lag.forEach((p, j) => {
        const tva = lag.length > 1, bak = tva && j === 1;
        const x = li === 0 ? (tva ? (bak ? 108 : 190) : 178) : (tva ? (bak ? 432 : 350) : 362);
        const skala = (tva ? (bak ? 0.72 : 0.82) : 0.94) * (match.boss && li === 0 ? 1.12 : 1);
        ut.set(p.u, { x, y: 690 + DY - (bak ? 34 : 0), rikt, skala, bak });
      });
    });
    return ut;
  }
  // Vad loggen säger om en kämpe vid ett steg: senaste slaget, senaste träffen, och när den föll.
  function rorelse(k, steg) {
    const ut = new Map();
    for (const p of k.kampar) ut.set(p.u, { slagS: -1e9, slagNr: 0, traffS: -1e9, ute: -1 });
    for (const x of k.logg) {
      if (x.s > steg) break;
      const fran = ut.get(x.fran), till = ut.get(x.till);
      if (fran && (x.skada > 0 || x.skyddat) && x.typ !== 'liv') { fran.slagS = x.s; fran.slagNr++; }
      if (till && x.skada > 0) { till.traffS = x.s; if (x.liv <= 0 && till.ute < 0) till.ute = x.s; }
    }
    return ut;
  }
  const ETIKETT = { kraft: 'KRAFTSLAG', garde: 'GARDE', skold: 'SKÖLD', handskar: 'HANDSKAR ×2', special: 'SPECIAL', knockout: 'KNOCKOUT', hejar: 'PUBLIKEN!' };
  const STORA = new Set(['kraft', 'special', 'knockout']);
  // Det som flyter upp, räknat ur loggens senaste sekund (ingen slump, samma i varje källa). En siffra per kämpe: all
  // skada den tagit den senaste sekunden, så att fyra slag i sekunden blir en växande siffra och inte en hög.
  // En etikett per lag (KRAFTSLAG, GARDE, SKÖLD …), den senaste, mitt över laget — två lagkamrater delar på raden.
  function flytande(g, k, steg, plats) {
    const fran = Math.max(0, steg - M.HZ), kamp = new Map(), lagEt = [null, null];
    const lagAv = new Map(k.kampar.map(p => [p.u, p.lag]));
    for (const x of k.logg) {
      if (x.s > steg) break;
      if (x.s < fran || !plats.has(x.till)) continue;
      let f = kamp.get(x.till);
      if (!f) kamp.set(x.till, f = { skada: 0, sist: -1, stor: false });
      let et = null;
      if (x.typ === 'liv') et = ['+' + Math.round(-x.skada) + ' LIV', '#7dff9b'];
      else if (x.typ === 'skold' || x.typ === 'handskar' || x.typ === 'garde') et = [ETIKETT[x.typ], GULD];
      else if (x.skyddat === 'skold') et = ['BLOCKERAT', '#9fd8ff'];
      if (x.skada > 0) {
        f.skada += x.skada; f.sist = x.s; f.stor = f.stor || STORA.has(x.typ);
        if (ETIKETT[x.typ]) et = [ETIKETT[x.typ], STORA.has(x.typ) ? GULD : TEXT];
      }
      if (et) lagEt[lagAv.get(x.till)] = { text: et[0], farg: et[1], s: x.s, till: x.till };
    }
    for (const [u, f] of kamp) {
      if (!(f.skada > 0)) continue;
      const pl = plats.get(u), a = (steg - f.sist) / M.HZ;
      text1(g, '-' + Math.max(1, Math.round(f.skada)), pl.x, pl.y - 290 * pl.skala - a * 18, '#ff5a4a', f.stor ? 34 : 26, a);
    }
    lagEt.forEach((et, lag) => {
      if (!et) return;
      const mina = k.kampar.filter(p => p.lag === lag).map(p => plats.get(p.u)).filter(Boolean);
      const x = mina.reduce((n, p) => n + p.x, 0) / mina.length, y = Math.min(...mina.map(p => p.y - 362 * p.skala));
      text1(g, et.text, x, y - (steg - et.s) / M.HZ * 28, et.farg, 26, (steg - et.s) / M.HZ);
    });
  }
  function text1(g, text, x, y, farg, px, a) {
    g.globalAlpha = Math.max(0, 1 - a * a); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = F(900, px);
    g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(text, x, y);
    g.fillStyle = farg; g.fillText(text, x, y);
    g.globalAlpha = 1;
  }

  // ---------- skyltarna ----------
  function rubrik(g, i, under) {
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = F(900, 32); g.fillStyle = TEXT; g.fillText(passa(g, i.rubrik, B - 60), B / 2, 52);
    g.font = F(700, 17); g.fillStyle = GULD; g.fillText(passa(g, under, B - 60), B / 2, 80);
  }
  const kungText = sess => {
    if (!sess.kung.length) return 'Ingen kung än — vinn och ta tronen';
    const n = sess.kung.map(p => p.namn).join(' & ');
    return '♛ ' + n + ' · ' + (sess.svit === 1 ? '1 vinst' : sess.svit + ' vinster') + ' i rad';
  };
  // Livkorten: ett per sida, en rad per kämpe. Livet i spelarens färg, kraftmätaren gul under.
  function livKort(g, lag, k, hoger, y0) {
    const x = hoger ? 300 : 20, b = 220, rad = lag.length > 1 ? 46 : 64, h = 18 + rad * lag.length;
    g.fillStyle = 'rgba(10,12,18,.88)'; rundRekt(g, x, y0, b, h, 14); g.fill();
    lag.forEach((m, j) => {
      const p = k ? k.kampar.find(q => q.u === m.u) : null;
      const liv = p ? p.liv : m.liv, max = p ? p.max : m.maxLiv, kraft = p ? p.kraft : 0;
      const ry = y0 + 10 + j * rad, stor = lag.length === 1;
      g.textBaseline = 'alphabetic'; g.textAlign = hoger ? 'right' : 'left';
      // Livet först, så att namnet kortas till det som får plats bredvid.
      const livText = Math.ceil(liv) + ' / ' + Math.round(max);
      g.font = F(700, stor ? 16 : 15);
      const livB = g.measureText(livText).width;
      g.textAlign = hoger ? 'left' : 'right'; g.fillStyle = DAMPAD;
      g.fillText(livText, hoger ? x + 14 : x + b - 14, ry + (stor ? 23 : 16));
      g.textAlign = hoger ? 'right' : 'left'; g.fillStyle = TEXT; g.font = F(800, stor ? 22 : 17);
      const namn = (m.kung ? '♛ ' : '') + m.namn;
      g.fillText(passa(g, namn, b - 28 - livB - 10), hoger ? x + b - 14 : x + 14, ry + (stor ? 24 : 17));
      const bx = x + 12, bw = b - 24, by = ry + (stor ? 33 : 24), bh = stor ? 13 : 10, andel = Math.max(0, liv / max);
      g.fillStyle = '#2a2f3d'; rundRekt(g, bx, by, bw, bh, bh / 2); g.fill();
      const fw = bw * andel;
      if (fw > 1) { g.fillStyle = andel < M.COMEBACK ? '#ff4a3a' : fargFor(m.u); rundRekt(g, hoger ? bx + bw - fw : bx, by, fw, bh, bh / 2); g.fill(); }
      g.fillStyle = '#2a2f3d'; rundRekt(g, bx, by + bh + 4, bw, 5, 2.5); g.fill();
      const kw = bw * kraft / M.KRAFT_MAX;
      if (kw > 1) { g.fillStyle = kraft >= M.KRAFT_MAX ? '#ffffff' : GULD; rundRekt(g, hoger ? bx + bw - kw : bx, by + bh + 4, kw, 5, 2.5); g.fill(); }
    });
    return y0 + h;
  }
  function mot(g, y, boss) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F(900, boss ? 18 : 22); g.fillStyle = GULD;
    g.fillText(boss ? 'BOSS' : 'MOT', B / 2, y);
  }
  function klocka(g, ms, y) {
    const kvar = Math.max(0, Math.ceil(ms / 1000));
    g.fillStyle = 'rgba(10,12,18,.88)'; rundRekt(g, B / 2 - 36, y, 72, 40, 12); g.fill();
    g.fillStyle = kvar <= 5 ? '#ff5a4a' : TEXT; g.font = F(800, 22); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(kvar + ' s', B / 2, y + 21);
  }
  // Regelraden under ringen: en regel i taget, också gåvornas gränser som streamern satt.
  function regler(i) {
    const [a, b, c, d] = i.granser;
    const ut = ['Kämpe: tappa på skärmen = slå', 'Kämpe: skriv i chatten = garde, halv skada', 'Publiken: skriv 1 eller 2 och tappa för din sida'];
    if (i.gavor) ut.push(`Gåva under ${a} mynt: +5 liv`, `Gåva ${a}+ mynt: dubbel skada i 5 s`, `Gåva ${b}+ mynt: sköld mot 3 slag`, `Gåva ${c}+ mynt: specialslag`, `Gåva ${d}+ mynt: knockout-slag`, 'Gåvor hjälper — men du är med utan gåvor');
    if (i.ronder === 3) ut.push('Bäst av tre ronder: först till två vinner');
    if (i.revansch) ut.push('Förloraren står i kön igen — !ut går ur kön');
    ut.push('Skriv !med tjej eller !med kille för att boxas');
    return ut;
  }
  function regelrad(g, i, ms, y) {
    const lista = regler(i), period = 3400, n = Math.floor(ms / period) % lista.length, t = (ms % period) / period;
    g.globalAlpha = Math.max(0, Math.min(1, t * 8, (1 - t) * 8));
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F(700, 20); g.fillStyle = TEXT;
    g.fillText(passa(g, lista[n], B - 50), B / 2, y);
    g.globalAlpha = 1;
  }
  function kon(g, sess, iRingen, skala) {
    const y = 742;
    const lista = sess.ko.filter(p => !iRingen.has(p.u));
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = F(800, 16); g.fillStyle = DAMPAD;
    g.fillText(lista.length ? 'I KÖN · ' + lista.length : 'I KÖN', 26, y);
    g.textAlign = 'right'; g.fillText('!med tjej / !med kille', B - 26, y);
    let x = 26;
    lista.slice(0, 5).forEach((p, n) => {
      g.font = F(700, 17);
      const namn = passa(g, p.namn, 70), b = 44 + g.measureText(namn).width;
      if (x + b > B - 26) return;
      g.fillStyle = 'rgba(255,255,255,.08)'; rundRekt(g, x, y + 12, b, 40, 20); g.fill();
      bricka(g, p, x + 20, y + 32, 14, skala);
      g.fillStyle = n === 0 ? GULD : TEXT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(namn, x + 38, y + 33);
      x += b + 8;
    });
    if (!lista.length) { g.fillStyle = TEXT; g.font = F(600, 16); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Tom kö — skriv !med tjej eller !med kille', 26, y + 32); }
  }
  function kort(g, y0, rubrikText, rader, alfa, lyft) {
    const h = 96 + rader.length * 40;
    g.save(); g.globalAlpha = alfa; g.translate(0, (1 - alfa) * 24 + (lyft || 0));
    g.fillStyle = 'rgba(16,20,31,.96)'; rundRekt(g, 34, y0, B - 68, h, 22); g.fill();
    g.strokeStyle = GULD; g.lineWidth = 2; rundRekt(g, 35, y0 + 1, B - 70, h - 2, 21); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = GULD; g.font = F(900, 28);
    g.fillText(passa(g, rubrikText, B - 110), B / 2, y0 + 50);
    rader.forEach((r, n) => {
      const [text, vikt, farg] = Array.isArray(r) ? r : [r, 600, TEXT];
      g.font = F(vikt, 19); g.fillStyle = farg; g.fillText(passa(g, text, B - 100), B / 2, y0 + 96 + n * 40);
    });
    g.restore();
    return y0 + h;
  }

  // ---------- scenen ----------
  function ritaScen(g, pxB, pxH, sc) {
    const i = sc.inst, sess = sc.sess, skala = pxB / B;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pxB, pxH);
    g.setTransform(skala, 0, 0, pxH / H, 0, 0);
    arena(g);
    const t = (sc.klocka || 0) / 1000;
    const fas_ = sc.fas;
    if (fas_ === 'vila') {
      rubrik(g, i, kungText(sess));
      // Kungen väntar i ringen.
      const kung = sess.kung;
      kung.forEach((p, j) => kampe(g, p, { x: kung.length > 1 ? (j ? 340 : 200) : B / 2, y: 690 + DY, rikt: j ? -1 : 1, skala: 0.94, sl: 0, hand: 0, tr: 0, fall: 0, t, kung: true, aura: sess.svit >= 15, vann: false }));
      framRep(g);
      const fler = saknas(sess, i.lage);
      const publikOm = Math.ceil(((sc.vila || 0) + PUBLIK_VANTA_MS - (sc.klocka || 0)) / 1000);
      const motPublik = i.auto && i.publik && !sc.stopp && fler > 0 && kung.length > 0;
      const narhet = sc.stopp ? ['Pausad — streamern startar med !ring', 700, GULD]
        : !i.auto ? ['Streamern startar matchen med !ring', 700, DAMPAD]
        : fler === 0 ? ['Matchen börjar strax', 700, GULD]
        : motPublik ? (publikOm > 0 ? ['Kungen möter publiken om ' + publikOm + ' s', 800, GULD] : ['Tappa så möter kungen publiken!', 800, GULD])
        : fler === 1 ? ['En till i kön så börjar matchen', 700, GULD]
        : ['Matchen börjar när ' + fler + ' till står i kön', 700, DAMPAD];
      const andas = 0.5 + 0.5 * Math.sin(t * 3.2);
      // KVÄLLENS TOPPLISTA växlar med reglerna: tio sekunder regler, sex sekunder topplista.
      const topp = M.topplista(sess, 4);
      if (topp.length && (sc.klocka || 0) % 16000 >= 10000) {
        // Siffrorna är det som räknas: ett långt namn kortas, aldrig vinsterna eller sviten.
        const rader = topp.map((x, n) => {
          const vikt = n ? 600 : 800, fore = (n + 1) + '. ', efter = ' · ' + (x.v === 1 ? '1 vinst' : x.v + ' vinster') + (x.basta > 1 ? ' · ' + x.basta + ' i rad' : '');
          g.font = F(vikt, 19);
          const namn = passa(g, Array.from(String(x.namn)).slice(0, 24).join(''), B - 100 - g.measureText(fore + efter).width);
          return [fore + namn + efter, vikt, n ? TEXT : GULD];
        });
        if (sess.rekord && sess.rekord.svit > 1) rader.push(['Rekord i kväll: ' + sess.rekord.namn.join(' & ') + ', ' + sess.rekord.svit + ' i rad', 600, DAMPAD]);
        rader.push(narhet);
        kort(g, 120, 'KVÄLLENS TOPPLISTA', rader, 1, andas * 4);
      } else {
        kort(g, 120, 'SÅ SPELAR DU', [
          ['1. Skriv !med tjej eller !med kille', 800, TEXT],
          '2. Tappa på skärmen = slå',
          '3. Skriv i chatten = garde',
          '4. Publiken: skriv 1 eller 2 och tappa',
          i.gavor ? '5. Gåvor hjälper — men behövs aldrig' : '5. Vinnaren blir kung och möter nästa',
          i.ronder === 3 ? '6. Bäst av tre ronder — först till två' : '6. Förloraren kan ställa sig i kön igen',
          narhet,
        ], 1, andas * 4);
      }
      kon(g, sess, new Set(), skala);
      return;
    }
    const m = sc.m, match = m.match, plats = platser(match);
    const k = sc.k || null;
    const iRingen = new Set(match.lag[0].concat(match.lag[1]).map(p => p.u));
    if (fas_ === 'intro') {
      rubrik(g, i, match.boss ? 'BOSSMATCH — två utmanare mot kungen' : kungText(sess));
      for (const p of match.lag[0].concat(match.lag[1])) { const pl = plats.get(p.u); kampe(g, p, Object.assign({ sl: 0, hand: 0, tr: 0, fall: 0, t: t + pl.x * 0.01, kung: p.kung, aura: p.uppgradering === 'aura' }, pl)); }
      framRep(g);
      const e = mjuk(sc.efter / 400);
      const namn = l => l.map(p => (p.kung ? '♛ ' : '') + p.namn).join(' & ');
      const sek = Math.ceil(sc.kvar / 1000);
      if (match.publik) kort(g, 112, namn(match.lag[0]) + '  MOT  PUBLIKEN', [
        ['Kön är tom — kungen möter alla som tittar', 700, TEXT],
        ['Publiken: tappa = slå · chatta = garde', 700, TEXT],
        ['Slå ut kungen så blir tronen ledig', 600, DAMPAD],
        [`Matchen börjar om ${sek} s`, 900, GULD],
      ], e);
      else kort(g, 112, namn(match.lag[0]) + '  MOT  ' + namn(match.lag[1]), [
        ['Kämpar: tappa = slå · chatta = garde', 700, TEXT],
        ['Publiken: skriv 1 eller 2 och tappa för din sida', 600, TEXT],
        [(m.antal || 1) === 3 ? 'Bäst av tre ronder — först till två vinner' : i.gavor ? 'Gåvor hjälper — men du är med utan gåvor' : 'Knockout eller mest liv när tiden är ute vinner', 600, DAMPAD],
        [`Matchen börjar om ${sek} s`, 900, GULD],
      ], e);
      kon(g, sess, iRingen, skala);
      return;
    }
    // RONDPAUSEN: kämparna står i sina hörn, och kortet säger ställningen och när nästa rond börjar.
    if (fas_ === 'rondpaus') {
      const namn = l => l.map(p => (p.kung ? '♛ ' : '') + p.namn).join(' & ');
      rubrik(g, i, 'ROND ' + sc.rond + ' AV ' + sc.antal + ' KLAR');
      for (const p of match.lag[0].concat(match.lag[1])) { const pl = plats.get(p.u); kampe(g, p, Object.assign({ sl: 0, hand: 0, tr: 0, fall: 0, t: t + pl.x * 0.01, kung: p.kung, aura: p.uppgradering === 'aura', vann: false }, pl)); }
      framRep(g);
      const f = sc.forra || { vinnare: 0, satt: 'tid' }, e = mjuk(sc.efter / 400), sek = Math.ceil(sc.kvar / 1000);
      kort(g, 112, 'ROND ' + sc.rond + ' TILL ' + match.lag[f.vinnare].map(p => p.namn).join(' & '), [
        [(f.satt === 'ko' ? 'Knockout' : 'Mest liv när tiden tog slut'), 700, TEXT],
        [namn(match.lag[0]) + '  ' + sc.vunna[0] + ' – ' + sc.vunna[1] + '  ' + namn(match.lag[1]), 900, TEXT],
        ['Först till två rondvinster vinner matchen', 600, DAMPAD],
        [`Rond ${sc.rond + 1} börjar om ${sek} s`, 900, GULD],
      ], e);
      kon(g, sess, iRingen, skala);
      return;
    }
    // Matchen, avgjort och vinnarkortet.
    const steg = fas_ === 'match' ? sc.steg : k.slut + (sc.efter || 0) / M.STEG_MS + (fas_ === 'vinnare' ? AVGJORT_MS / M.STEG_MS : 0);
    const rr = rorelse(k, Math.min(steg, k.slut || steg));
    const vinnare = k.slut ? k.vinnare : -1;
    const ordning = k.kampar.slice().sort((a, b) => (plats.get(b.u).bak ? 1 : 0) - (plats.get(a.u).bak ? 1 : 0));
    for (const p of ordning) {
      const pl = plats.get(p.u), r = rr.get(p.u) || { slagS: -1e9, slagNr: 0, traffS: -1e9, ute: -1 };
      const slT = (steg - r.slagS) / (0.17 * M.HZ);
      const meta = match.lag[p.lag].find(q => q.u === p.u) || {};
      kampe(g, Object.assign({}, meta, p), Object.assign({}, pl, {
        sl: slT >= 0 && slT < 1 ? Math.sin(slT * Math.PI) : 0, hand: r.slagNr % 2,
        tr: Math.max(0, 1 - (steg - r.traffS) / (0.26 * M.HZ)),
        fall: r.ute >= 0 ? Math.min(1, (steg - r.ute) / (0.45 * M.HZ)) : 0, ute: p.liv <= 0,
        vann: vinnare === p.lag && fas_ !== 'match' && p.liv > 0, t: steg / M.HZ + pl.x * 0.01, kung: meta.kung, aura: meta.uppgradering === 'aura',
        handskar: k.steg < p.handskarTill && fas_ === 'match', skold: p.skold, garde: p.garde,
      }));
    }
    framRep(g);
    if (fas_ === 'vinnare') {
      rubrik(g, i, kungText(sc.utfall.efter));
      const u = sc.utfall, h = u.handelser, vl = match.lag[u.r.vinnare], fl = match.lag[1 - u.r.vinnare];
      const vn = vl.map(p => p.namn).join(' & '), fn = fl.map(p => p.namn).join(' & ');
      const foll = h.find(x => x.typ === 'foll'), upp = h.find(x => x.typ === 'uppgradering'), forsvar = h.find(x => x.typ === 'forsvar');
      const revansch = h.find(x => x.typ === 'revansch'), publikVann = h.some(x => x.typ === 'publik');
      const ronder = (sc.antal || 1) === 3 ? ' ' + sc.vunna[u.r.vinnare] + '–' + sc.vunna[1 - u.r.vinnare] : '';
      const rader = [[(u.r.satt === 'ko' ? 'KNOCKOUT! ' : 'Tiden ute — ') + vn + ' vinner' + ronder, 800, TEXT]];
      if (foll) rader.push([foll.namn.join(' & ') + ' föll efter ' + (foll.svit === 1 ? '1 vinst' : foll.svit + ' vinster'), 600, TEXT]);
      else if (forsvar) rader.push([u.efter.svit + ' vinster i rad' + (match.publik ? ' — publiken slagen' : ''), 700, GULD]);
      else rader.push([vn + (vl.length > 1 ? ' är nya kungar' : ' är ny kung'), 600, TEXT]);
      if (publikVann) rader.push(['Tronen är ledig — skriv !med och ta den', 800, GULD]);
      else if (upp) rader.push(['Uppgradering: ' + upp.uppgradering, 800, GULD]);
      else rader.push(['Liv kvar till nästa match: ' + vl.map(p => Math.round(u.efter.liv[p.u] || 0)).join(' & ') + ' av ' + M.maxLivFor(u.efter.svit), 600, DAMPAD]);
      if (revansch) rader.push([revansch.namn.join(' & ') + ' står i kön igen — revansch', 600, DAMPAD]);
      else if (!match.publik) rader.push([fn + ' kan ställa sig i kön igen med !med', 600, DAMPAD]);
      const topp = M.topplista(u.efter, 3);
      if (topp.length) {
        // Hela namn med siffran efter: hellre två i topp än tre där den sista är avklippt mitt i namnet.
        g.font = F(600, 19);
        let rad = 'Kvällens topp: ' + passaNamn(g, topp[0].namn) + ' ' + topp[0].v;
        for (const x of topp.slice(1)) { const ny = rad + ' · ' + passaNamn(g, x.namn) + ' ' + x.v; if (g.measureText(ny).width > B - 100) break; rad = ny; }
        rader.push([rad, 600, DAMPAD]);
      }
      kort(g, 150, publikVann ? 'PUBLIKEN VANN' : '♛ ' + vn, rader, mjuk(sc.efter / 400));
      kon(g, u.efter, new Set(), skala);
      return;
    }
    const rondText = (sc.antal || 1) === 3 ? 'ROND ' + Math.min(3, (sc.rond || 0) + 1) + ' AV 3 · ' + sc.vunna[0] + '–' + sc.vunna[1] : '';
    rubrik(g, i, match.publik ? 'KUNGEN MOT PUBLIKEN' : rondText ? (match.boss ? 'BOSSMATCH · ' : '') + rondText : match.boss ? 'BOSSMATCH' : kungText(sess));
    const y1 = livKort(g, match.lag[0], k, false, 100), y2 = livKort(g, match.lag[1], k, true, 100);
    mot(g, 141, match.boss);
    if (fas_ === 'match') klocka(g, sc.kvar, Math.max(y1, y2) + 10);
    else {
      const e = mjuk((sc.efter || 0) / 300);
      g.save(); g.globalAlpha = e; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F(900, 44); g.fillStyle = GULD;
      g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.6)';
      const txt = k.satt === 'ko' ? 'KNOCKOUT!' : 'TIDEN ÄR UTE';
      g.strokeText(txt, B / 2, Math.max(y1, y2) + 36); g.fillText(txt, B / 2, Math.max(y1, y2) + 36);
      g.restore();
    }
    flytande(g, k, Math.min(steg, k.slut || steg), plats);
    // Publiken: hur många som valt varje sida.
    const n = [0, 0];
    for (const v of k.sida.values()) n[v]++;
    const namn = l => l.map(p => p.namn).join(' & ');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F(700, 16); g.fillStyle = DAMPAD;
    g.fillText(passa(g, match.publik ? 'Alla som tappar slår för Publiken · chatta = garde' : `Publiken: ${n[0]} hejar på ${namn(match.lag[0])} (1) · ${n[1]} på ${namn(match.lag[1])} (2)`, B - 40), B / 2, 676);
    regelrad(g, i, (sc.klocka || 0), 708);
    kon(g, sess, iRingen, skala);
  }

  // ---------- förhandsbilden ----------
  // En match mitt i: Saga (tjej, kung) mot Elias (kille), med kraftslag, garde och publik. Alltid samma bild.
  let DEMO = null;
  function demo() {
    if (DEMO) return DEMO;
    const sess = M.nySession();
    for (const [u, namn, figur] of [['demo-1', 'Saga', 'tjej'], ['demo-2', 'Elias', 'kille'], ['demo-3', 'Maja', 'tjej'], ['demo-4', 'Noah', 'kille'], ['demo-5', 'Ella', 'tjej'], ['demo-6', 'Hugo', 'kille']]) M.anmal(sess, { u, namn, figur });
    sess.kung = [sess.ko.shift()]; sess.svit = 3; sess.liv = { 'demo-1': 96 };
    const match = M.nastaMatch(sess, 'en');
    const h = [];
    const r = M.fro('ringkung-demo');
    for (let s = 0; s < 12; s += 0.31) h.push({ s: Math.floor(s * M.HZ), t: 't', u: 'demo-1', n: 1 });
    for (let s = 0.2; s < 12; s += 0.27) h.push({ s: Math.floor(s * M.HZ), t: 't', u: 'demo-2', n: 1 });
    for (let n = 0; n < 9; n++) h.push({ s: 20, t: 'v', u: 'p' + n, val: n < 5 ? 1 : 2 });
    for (let s = 1; s < 12; s += 0.5) h.push({ s: Math.floor(s * M.HZ), t: 't', u: 'p' + ((r + Math.floor(s * 2)) % 9), n: 12 });
    h.push({ s: 4 * M.HZ, t: 'c', u: 'demo-2' }, { s: Math.floor(9.6 * M.HZ), t: 'g', u: 'p2', pris: 400, n: 1 });
    const k = M.skapaMatch({ fro: 7, langd: M.STD_LANGD, lag: match.lag, handelser: h });
    const steg = Math.floor(9.85 * M.HZ);
    M.stega(k, steg);
    DEMO = { fas: 'match', k, steg, kvar: (M.STD_LANGD - steg) * M.STEG_MS, sess, m: { match }, klocka: 2600 };
    return DEMO;
  }

  // ---------- bildruteslingan ----------
  let STILLA = false, obsSynlig = true, raf = 0, senast = 0, tomma = 0;
  try { window.addEventListener('obsSourceVisibleChanged', e => { obsSynlig = !!(e && e.detail && e.detail.visible); if (obsSynlig) starta(); }); } catch (_) {}
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) starta(); }); } catch (_) {}
  function scenFor(canvas, nu) {
    const w = hitta(canvas.dataset.rk);
    if (!w || STILLA) return Object.assign({ inst: inst(w || {}), stilla: true }, demo());
    const s = lage(w), f = fas(w, nu);
    return Object.assign({ inst: inst(w), sess: s.sess, m: s.m, stopp: s.stopp, vila: s.vila, klocka: nu }, f);
  }
  function ritaDuk(canvas, nu, alltid) {
    const rekt = canvas.getBoundingClientRect();
    if (!rekt.width || !rekt.height) return false;
    if (!alltid && (rekt.bottom < 0 || rekt.right < 0 || rekt.top > (window.innerHeight || 1e5) || rekt.left > (window.innerWidth || 1e5))) return true;
    const dpr = Math.min(3, window.devicePixelRatio || 1), pxB = Math.round(rekt.width * dpr), pxH = Math.round(rekt.height * dpr);
    if (canvas.width !== pxB || canvas.height !== pxH) { canvas.width = pxB; canvas.height = pxH; canvas.__rk = 0; }
    const sc = scenFor(canvas, nu);
    if (sc.stilla && canvas.__rk === 'stilla') return true;
    const g = canvas.getContext('2d');
    if (!g) return false;
    ritaScen(g, pxB, pxH, sc);
    canvas.__rk = sc.stilla ? 'stilla' : 1;
    return true;
  }
  function ritaMiniatyrer() {
    try {
      for (const t of document.querySelectorAll('.owg-thumb')) {
        const rot = t.shadowRoot || t;
        for (const c of rot.querySelectorAll('canvas.rk-duk')) if (c.__rk !== 'stilla' && !hitta(c.dataset.rk)) { try { ritaDuk(c, 0, true); } catch (_) {} }
      }
    } catch (_) {}
  }
  function bildruta(ts) {
    raf = 0;
    if ((typeof document !== 'undefined' && document.hidden) || !obsSynlig) return;
    const dukar = document.querySelectorAll('canvas.rk-duk');
    if (!dukar.length) { if (++tomma > 120) return; raf = requestAnimationFrame(bildruta); return; }
    tomma = 0;
    raf = requestAnimationFrame(bildruta);
    // I vila räcker 30 bilder i sekunden: bara kungens andning och kortets puls rör sig.
    const nu = Date.now();
    let lugnt = true;
    for (const c of dukar) { const w = hitta(c.dataset.rk); if (w && lage(w).m) lugnt = false; }
    if (lugnt && ts - senast < 30) return;
    senast = ts;
    for (const c of dukar) { try { ritaDuk(c, nu); } catch (e) { if (!c.__rkFel) { c.__rkFel = 1; console.error('[Ringkungen]', e); } } }
  }
  function starta() { if (!raf && typeof requestAnimationFrame === 'function') { tomma = 0; raf = requestAnimationFrame(bildruta); } }

  // ---------- render ----------
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const skala = klamp(w.widgetScale, 0.1, 5, 1) * (klamp(w.width, 180, 1080, BAS_BREDD) / BAS_BREDD);
    const dold = !!w.hidden;   // en dold widget finns kvar i lagret men ritas aldrig: ingen duk, ingen bildruta
    starta();
    const forhand = !dold && !hitta(w.id);
    if (forhand && typeof setTimeout === 'function') for (const ms of [0, 200, 900]) setTimeout(ritaMiniatyrer, ms);
    return `<div class="widget vyra-ringkung${valt ? ' selected' : ''}${dold ? ' widget-hidden' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${spelLager(w, dold)}${dold ? ';display:none' : ''}">`
      + (dold ? '' : `<canvas class="rk-duk" data-rk="${esc(w.id)}" width="${BAS_BREDD}" height="${BAS_HOJD}" role="img" aria-label="Ringkungen"></canvas>`)
      + (valt ? '<span class="resize-handle">↘</span>' : '') + '</div>';
  };

  // ---------- livehändelserna ----------
  window.addEventListener('vyra-live-event', ev => {
    const e = ev && ev.detail;
    if (!e) return;
    const typ = String(e.type || e.event || '').toLowerCase().replace(/[\s_-]/g, '');
    if (!['chat', 'chatcommand', 'comment', 'like', 'likes', 'gift'].includes(typ)) return;
    const at = Number(e.at || (e.timestamp && Date.parse(e.timestamp)));
    if (Number.isFinite(at) && at > 0 && Date.now() - at > FARSKT_MS) return;
    for (const w of widgetar()) if (!w.hidden && !lage(w).test) { try { hantera(w, e, Date.now()); } catch (_) {} }
    starta();
  });

  // ---------- testet i studion ----------
  // Sex testtittare ställer sig i kön (tre tjejer, tre killar), tolv i publiken väljer sida, och tre matcher spelas med
  // taps, garde och några gåvor. Bara i studion; den riktiga kön och kungen läggs tillbaka efteråt.
  const TEST_KAMPAR = [['Saga', 'tjej', 4.6], ['Elias', 'kille', 3.4], ['Maja', 'tjej', 5.2], ['Noah', 'kille', 4.2], ['Ella', 'tjej', 3.8], ['Hugo', 'kille', 4.8]];
  const TEST_MS = 150000;   // tre matcher bäst av tre ronder hinns med (uppmätt: klara vid 46, 76 och 139 s)
  const TESTER = new Map();
  function stoppaTest(w) { const t = TESTER.get(String(w.id)); if (t) { t.tider.forEach(clearTimeout); TESTER.delete(String(w.id)); return t; } return null; }
  function testManus(fro_) {
    let r = fro_ >>> 0 || 1;
    const slump = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
    const ut = [];
    TEST_KAMPAR.forEach(([namn, figur], n) => ut.push({ ms: 300 + n * 260, e: { type: 'chat', userId: 'test-' + n, username: 'test' + n, nickname: namn, comment: '!med ' + figur } }));
    // Kämparna tappar i sin egen takt hela testet; bara de som står i ringen slår.
    TEST_KAMPAR.forEach(([, , takt], n) => {
      for (let ms = 7000; ms < TEST_MS; ms += 1000 / takt * (0.7 + slump() * 0.6)) ut.push({ ms, e: { type: 'like', userId: 'test-' + n, username: 'test' + n, count: 1 } });
      for (let ms = 9000 + slump() * 6000; ms < TEST_MS; ms += 9000 + slump() * 7000) ut.push({ ms, e: { type: 'chat', userId: 'test-' + n, username: 'test' + n, comment: 'kom igen!' } });
    });
    // Publiken väljer sida i varje matchkort (chatten upprepar sig, men bara första valet per match räknas) och hejar.
    for (let p = 0; p < 12; p++) {
      const sida = p < 7 ? '1' : '2';
      for (let ms = 1500 + p * 150; ms < TEST_MS; ms += 6000) ut.push({ ms, e: { type: 'chat', userId: 'pub-' + p, username: 'pub' + p, nickname: 'Publik ' + (p + 1), comment: sida } });
      for (let ms = 8000 + slump() * 1000; ms < TEST_MS; ms += 700 + slump() * 900) ut.push({ ms, e: { type: 'like', userId: 'pub-' + p, username: 'pub' + p, count: 4 + Math.floor(slump() * 6) } });
    }
    for (const [ms, p, pris] of [[13000, 2, 30], [21000, 9, 150], [38000, 4, 1], [52000, 10, 400], [70000, 3, 1000]]) ut.push({ ms, e: { type: 'gift', userId: 'pub-' + p, username: 'pub' + p, diamonds: pris, count: 1 } });
    return ut.sort((a, b) => a.ms - b.ms);
  }
  function testa(w) {
    const forra = stoppaTest(w);
    const s = lage(w), nu = Date.now();
    const sparad = forra ? forra.sparad : { sess: s.sess, m: s.m, sist: s.sist, stopp: s.stopp, handtag: s.handtag };
    Object.assign(s, tomt(), { test: true });
    KORNING.delete(String(w.id));
    const tider = [];
    for (const { ms, e } of testManus(M.fro('ringkung-test#' + nu))) tider.push(setTimeout(() => { try { hantera(w, Object.assign({ at: Date.now() }, e), Date.now()); } catch (_) {} }, ms));
    // Testet slutar när sista vinnarkortet visats: den riktiga kön och kungen kommer tillbaka.
    tider.push(setTimeout(() => avslutaTest(w), TEST_MS + 16000));
    TESTER.set(String(w.id), { tider, sparad });
    starta();
  }
  function avslutaTest(w) {
    const t = stoppaTest(w), s = lage(w);
    if (!s.test) return;
    Object.assign(s, tomt(), t ? t.sparad : {}, { test: false });
    KORNING.delete(String(w.id)); UTFALL.delete(String(w.id));
    starta();
  }
  function startaNu(w) {
    if (lage(w).test) avslutaTest(w);
    const s = lage(w);
    s.stopp = false;
    const ok = forsokStarta(w, s, Date.now());
    spara(w, true); starta();
    return ok;
  }
  function nySandning(w) {
    if (lage(w).test) avslutaTest(w);
    const s = lage(w);
    Object.assign(s, tomt());
    KORNING.delete(String(w.id)); UTFALL.delete(String(w.id));
    spara(w, true); starta();
  }

  // ---------- panelen ----------
  const ritaOm = () => { try { if (typeof render === 'function') render(); } catch (_) {} };
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const i = inst(w), [a, b, c, d] = i.granser;
    const kryss = (id, pa, text) => `<label><input id="${id}" type="checkbox"${pa ? ' checked' : ''}> ${text}</label>`;
    const val = (v, text) => `<option value="${v}"${i.lage === v ? ' selected' : ''}>${text}</option>`;
    const s = lage(w);
    const lagesrad = s.test ? 'Ett test pågår.' : s.sess.kung.length ? `Kung just nu: ${esc(s.sess.kung.map(p => p.namn).join(' & '))}, ${s.sess.svit} ${s.sess.svit === 1 ? 'vinst' : 'vinster'} i rad. ${s.sess.ko.length} i kön.` : `Ingen kung än. ${s.sess.ko.length} i kön.`;
    return `<h3>RINGKUNGEN</h3><div class="template-badge">TITTARNA BOXAS OM TRONEN</div><div hidden><input id="pt" value="Ringkungen"><input id="pv" value=""></div>`
      + `<div class="property-group rk-hjalp"><h4>SÅ FUNKAR DET</h4><div id="rkBlockHjalp" class="rk-hjalp"><small class="pk-under">Så funkar det</small><ol>`
      + `<li>Tittarna skriver <b>!med tjej</b> eller <b>!med kille</b> i chatten och ställer sig i kön (högst ${M.MAX_KO}). Figuren blir en tjej eller en kille. Den som redan står i kön kan byta figur men får ingen plats till.</li>`
      + `<li>När två står i kön börjar matchen av sig själv. Först visas matchkortet med reglerna i ${INTRO_MS / 1000} sekunder.${i.ronder === 3 ? ` En match är <b>bäst av tre ronder</b>: först till två rondvinster vinner, med ${RONDPAUS_MS / 1000} sekunders paus och ställningen mellan ronderna.` : ''}</li>`
      + `<li><b>Kämparna tappar på skärmen för att slå</b> — högst 4 slag i sekunden. Taps över taket fyller kraftmätaren, och när den är full blir nästa slag ett kraftslag. Den som inte tappar på 3 sekunder slår ett svagt slag av sig själv.</li>`
      + `<li><b>Kämparna skriver i chatten för att hålla garde</b>: nästa slag mot dem gör halv skada, högst en gång var 5:e sekund.</li>`
      + `<li><b>Publiken skriver 1 eller 2</b> för att välja sida och tappar för att heja. Var 100:e tap från en sida blir ett extra slag.</li>`
      + `<li>Knockout vinner, annars den som har mest liv kvar när tiden är ute (lika: kungen). Vinnaren blir kung, behåller sitt liv och får 20 tillbaka, och möter nästa i kön.</li>`
      + (i.revansch ? `<li><b>Revansch:</b> den som förlorar och var med och tappade eller chattade står sist i kön igen av sig själv. Den som vill gå ur skriver <b>!ut</b>. Den som gått från sändningen faller bort av sig själv.</li>` : '')
      + (i.publik ? `<li><b>Kungen mot publiken:</b> står kungen ensam kvar möter den Publiken när någon tappar eller chattar, ${PUBLIK_VANTA_MS / 1000} sekunder efter förra matchen. Alla tittares taps är Publikens slag och chatten Publikens garde. Vinner Publiken blir tronen ledig. På en tom sändning står kungen still.</li>` : '')
      + `<li><b>Kvällens topplista</b> visar vinster och längsta svit under sändningen, i vila och på vinnarkortet.</li>`
      + `<li>Vinster i rad ger uppgraderingar: krona (1), bronshandskar +10 liv (3), silverbälte, snabbare kraft (5), guld, garde mot två slag (10) och aura (15). De gäller bara under sändningen.</li>`
      + `<li>Du och dina moderatorer styr med <b>!ring</b> (starta nu eller fortsätt), <b>!ring stopp</b> (pausa) och <b>!ut @namn</b> (ta bort ur kön eller av tronen).</li>`
      + `</ol><small>${lagesrad}</small></div></div>`
      + `<div class="property-group"><h4>MATCHEN</h4><div id="rkBlockMatch"><small class="pk-under">Matchen</small>`
      + `<label>Läge<select id="rkLage">${val('en', 'En mot en')}${val('tva', 'Två mot två')}${val('blandat', 'Blandat — bossmatch två mot en var 5:e vinst')}</select></label>`
      + `<label>Matchens längd (sekunder)<input id="rkLangd" type="number" min="${M.MIN_LANGD / M.HZ}" max="${M.MAX_LANGD / M.HZ}" value="${i.langd / 1000}"></label>`
      + `<label>Ronder<select id="rkRonder"><option value="3"${i.ronder === 3 ? ' selected' : ''}>Bäst av tre</option><option value="1"${i.ronder === 1 ? ' selected' : ''}>En rond</option></select></label>`
      + kryss('rkAuto', i.auto, 'Matchen börjar av sig själv när kön räcker')
      + kryss('rkRevansch', i.revansch, 'Revansch: förloraren står i kön igen')
      + kryss('rkPublik', i.publik, 'Kungen möter publiken när kön är tom')
      + `<small>Avslaget börjar en match bara när du eller en moderator skriver !ring, eller trycker Starta nu här.</small></div></div>`
      + `<div class="property-group"><h4>GÅVOR</h4><div id="rkBlockGavor"><small class="pk-under">Gåvor</small>`
      + kryss('rkLikes', i.likes, 'Taps slår och hejar') + kryss('rkGavor', i.gavor, 'Gåvor hjälper')
      + `<div class="rk-granser"><label>Handskar från (mynt)<input id="rkGrans1" type="number" min="2" value="${a}"></label><label>Sköld från<input id="rkGrans2" type="number" min="3" value="${b}"></label><label>Specialslag från<input id="rkGrans3" type="number" min="4" value="${c}"></label><label>Knockout-slag från<input id="rkGrans4" type="number" min="5" value="${d}"></label></div>`
      + `<table class="rk-tabell"><tr><td>Under ${a} mynt</td><td>+5 liv</td></tr><tr><td>${a}–${b - 1} mynt</td><td>Dubbel skada i 5 s</td></tr><tr><td>${b}–${c - 1} mynt</td><td>Sköld mot 3 slag</td></tr><tr><td>${c}–${d - 1} mynt</td><td>Specialslag, 40 skada</td></tr><tr><td>${d}+ mynt</td><td>Knockout-slag, 80 skada</td></tr></table>`
      + `<small>Priset per gåva räknas, inte combons summa. Ett slag tar aldrig mer än 80 liv, så den som har fullt liv överlever alltid ett knockout-slag. En åskådares gåva hjälper den sida den valt med 1 eller 2. Alla kan vara med utan gåvor; en gåva är aldrig ett krav.</small></div></div>`
      + `<div class="property-group"><h4>TEXT</h4><label>Rubrik<input id="rkRubrik" maxlength="20" value="${esc(i.rubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="rkBlockTesta"><small class="pk-under">Testa här i studion</small><div class="rk-knappar"><button type="button" id="rkTesta">▶ Testa tre matcher</button><button type="button" id="rkStarta">Starta nu</button><button type="button" id="rkNy">Ny sändning</button></div><small>Testet låter sex testtittare ställa sig i kön och boxas medan tolv i publiken hejar, med några gåvor. Bara här i studion — efteråt kommer den riktiga kön och kungen tillbaka. Ny sändning tömmer kön och tar bort kungen.</small></div></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${klamp(w.width, 180, 1080, BAS_BREDD)}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`
      + `<button class="delete" id="del">Ta bort</button>`;
  };

  // ---------- katalogen ----------
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-rk-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'rk-katalog';
    sek.innerHTML = '<h4>RINGKUNGEN</h4>';
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.rkSkapa = '1'; b.dataset.catalogKey = 'catalog:vyrapaket:ringkung';
    b.innerHTML = '<span><b>Ringkungen</b><small>Tittarna boxas om tronen: !med i chatten, tappa för att slå</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create('catalog:vyrapaket:ringkung');
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save(); ritaOm();
      if (typeof toast === 'function') toast('Ringkungen tillagd · se Så funkar det i panelen');
    };
    sek.append(b);
    cat.append(sek);
  }

  const oldBind = bind;
  bind = function () {
    oldBind();
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    katalog();
    starta();
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return;
    const q = s => document.querySelector(s);
    const satt = (falt, v) => { w[falt] = v; if (typeof save === 'function') save(); ritaOm(); };
    let el;
    if ((el = q('#rkLage'))) el.onchange = e => satt('rkLage', M.LAGEN.includes(e.target.value) ? e.target.value : 'en');
    if ((el = q('#rkLangd'))) el.onchange = e => satt('rkLangd', klamp(Math.round(+e.target.value), M.MIN_LANGD / M.HZ, M.MAX_LANGD / M.HZ, 30));
    if ((el = q('#rkAuto'))) el.onchange = e => satt('rkAuto', !!e.target.checked);
    if ((el = q('#rkRonder'))) el.onchange = e => satt('rkRonder', Number(e.target.value) === 1 ? 1 : 3);
    if ((el = q('#rkRevansch'))) el.onchange = e => satt('rkRevansch', !!e.target.checked);
    if ((el = q('#rkPublik'))) el.onchange = e => satt('rkPublik', !!e.target.checked);
    if ((el = q('#rkLikes'))) el.onchange = e => satt('rkLikes', !!e.target.checked);
    if ((el = q('#rkGavor'))) el.onchange = e => satt('rkGavor', !!e.target.checked);
    if ((el = q('#rkRubrik'))) el.onchange = e => satt('rkRubrik', String(e.target.value || '').slice(0, 20));
    // Gränserna måste stiga: en ogiltig rad läggs tillbaka till standard, och fältet visar vad som gäller.
    for (const n of [1, 2, 3, 4]) if ((el = q('#rkGrans' + n))) el.onchange = e => {
      const ny = [1, 2, 3, 4].map(m => m === n ? Math.round(+e.target.value) : inst(w).granser[m - 1]);
      const ok = M.giltigaGranser(ny);
      if (ok !== M.STD_GRANSER || ny.every((x, j) => x === M.STD_GRANSER[j])) { ok.forEach((x, j) => { w['rkGrans' + (j + 1)] = x; }); if (typeof save === 'function') save(); }
      else if (typeof toast === 'function') toast('Gränserna måste stiga: handskar < sköld < special < knockout');
      ritaOm();
    };
    if ((el = q('#rkTesta'))) el.onclick = () => testa(w);
    if ((el = q('#rkStarta'))) el.onclick = () => { if (!startaNu(w) && typeof toast === 'function') toast(lage(w).m ? 'En match pågår redan' : 'För få i kön — det behövs fler som skriver !med'); };
    if ((el = q('#rkNy'))) el.onclick = () => { nySandning(w); ritaOm(); if (typeof toast === 'function') toast('Ny sändning: kön är tom och tronen ledig'); };
  };

  // Stillbild för pixelvakten och katalogen: en match mitt i, ritas en gång och står still.
  function stilla() {
    STILLA = true;
    const dukar = document.querySelectorAll('canvas.rk-duk');
    dukar.forEach(c => { c.__rk = 0; try { ritaDuk(c, 0); } catch (_) {} });
    return document.querySelectorAll('.vyra-ringkung').length;
  }

  window.VyraRingkung = Object.freeze({ typ: TYP, inst, lage, fas, hantera, testa, avslutaTest, startaNu, nySandning, stilla, ritaScen, demo, testManus, platser, rorelse, regler, INTRO_MS, AVGJORT_MS, VINNARE_MS, RONDPAUS_MS, PUBLIK_VANTA_MS, TEST_MS, SANDNING_MS, B, H, BAS_BREDD, BAS_HOJD, _lage: LAGE, _korning: KORNING });
  starta();
})();
