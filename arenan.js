// arenan.js — ARENAN (David 2026-12-08): det första spelet på VYRA:s spelmotor (spelmotor.js). En egen widgettyp,
// templateArena. Streamerns hjälte står i en rund arena i 3D, och tittarnas gåvor skickar in utmanare: en per gåva i
// serien, och gåvans värde avgör vilken sort (Löpare, Krigare, Jätte, Titan). Var hundrade like (inställbart) och
// varje nytt följ skickar in en Löpare, och en delning läker hjälten. Hjälten slåss av sig själv. Faller hjälten är
// det den som gav sista slaget som vinner omgången, och hjälten reser sig efter fem sekunder. Inga priser.
//
// REGLERNA LIGGER I arenan-modell.js (utan DOM, provas med node:test). Den här filen håller läget per widget, tar emot
// livehändelserna, ritar arenan i 3D med three.js och bygger HUD, panel och katalogkort.
//
// ATT DELTA KOSTAR INGET. Likes och följ räcker för att skicka in en utmanare, och ingen gåva krävs för att vara med
// (ett gåvokrav kan bryta mot reglerna för LIVE Streaming, se quiz.js). Inga ljud (Davids regel 2026-12-02).
//
// SAMMA KAMP I VARJE OBS-KÄLLA. En kamp börjar på den första händelsens tidsstämpel (servertid) och slutar när arenan
// varit tom och lugn i två sekunder. Händelserna läggs på steget de hör till, och modellen stegas med fast tidssteg och
// fröad slump. Två källor som får samma ström visar alltså samma kamp, samma fall och samma vinnare. Hjältens liv,
// omgången och rekordet följer med till nästa kamp. Läget överlever en omladdning (localStorage).
//
// SCENEN ÄR BESTÄNDIG. Studion bygger om DOM:en vid varje render; spelmotorn flyttar in samma duk, samma WebGL och
// samma HUD i widgetens nya låda (se spelmotor.js), så att en omritning aldrig startar om spelet eller tappar en bildruta.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraArenan) return;
  const M = window.VyraArenanModell, S = window.VyraSpelmotor;
  if (!M || !S) { console.error('arenan-modell.js eller spelmotor.js saknas — Arenan kan inte ritas'); return; }

  const TYP = 'templateArena', LAGRING = 'vyra-arenan-', OVERLAY = S.OVERLAY;
  const BAS_B = 360, FORHALLANDE = 16 / 9, MAX_DELTAGARE = 500, MAX_HANDELSER = 20000;
  const esc = S.esc;
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const inst = w => ({
    rubrik: String(w && w.arRubrik != null ? w.arRubrik : 'ARENAN').slice(0, 20),
    hjalte: String(w && w.arHjalte != null ? w.arHjalte : 'Hjälten').slice(0, 24) || 'Hjälten',
    liv: Math.round(klamp(w && w.arLiv, 5, 60, 20)),
    likes: Math.round(klamp(w && w.arLikes, 0, 1000, 100)),
    folj: !(w && w.arFolj === false),
    dela: !(w && w.arDela === false),
    tavla: !(w && w.arTavla === false),
  });
  // Utmanarnas färger: dämpade, en accent per nivå (silverblå, kricka, ametist, glöd).
  const FARG = [null, '#9db8d8', '#6cc6b6', '#ae94dc', '#e0805f'];
  const GAVOBILD = [null, 'assets/gifts/events/0001_Rose.png', 'assets/gifts/events/7312_Finger_Heart.png', 'assets/gifts/events/7490_Hand_Heart.png', 'assets/gifts/events/7973_Galaxy.png'];
  const tusen = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  // ---------- läget per widget ----------
  // { t0, start: { hp, maxHp, besegrade, rekord, omgang }, deltagare: [{ id, nyck, namn, bild }], handelser: [...],
  //   likeRest, senaste: { namn, bild, niva, omgang } | null, totalt, test }
  const LAGE = new Map(), KAMP = new Map();
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  const tomt = () => ({ t0: 0, start: null, deltagare: [], handelser: [], likeRest: 0, senaste: null, totalt: 0, test: false });
  const giltigDeltagare = d => d && typeof d.id === 'string' && Array.isArray(d.nyck)
    ? { id: d.id.slice(0, 70), nyck: d.nyck.filter(x => typeof x === 'string').slice(0, 2), namn: String(d.namn || 'Tittare').slice(0, 24), bild: S.sakerBild(d.bild) } : null;
  const giltigStart = st => st && Number.isFinite(st.hp) ? {
    hp: Math.max(1, Math.floor(st.hp)), maxHp: Math.max(1, Math.floor(Number(st.maxHp) || st.hp)),
    besegrade: Math.max(0, Math.floor(Number(st.besegrade) || 0)), rekord: Math.max(0, Math.floor(Number(st.rekord) || 0)), omgang: Math.max(1, Math.floor(Number(st.omgang) || 1)),
  } : null;
  function lage(w) {
    const id = String(w.id);
    let s = LAGE.get(id);
    if (!s) {
      s = tomt();
      try {
        const sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null');
        if (sp && typeof sp === 'object') {
          s.start = giltigStart(sp.start);
          s.senaste = sp.senaste && typeof sp.senaste.namn === 'string' ? { namn: sp.senaste.namn.slice(0, 24), bild: S.sakerBild(sp.senaste.bild), niva: Math.round(klamp(sp.senaste.niva, 1, 4, 1)), omgang: Math.round(klamp(sp.senaste.omgang, 1, 1e6, 1)) } : null;
          s.totalt = Math.max(0, Math.floor(Number(sp.totalt) || 0));
          s.likeRest = Math.max(0, Math.floor(Number(sp.likeRest) || 0));
          if (Number.isFinite(sp.t0) && sp.t0 > 0 && s.start) {
            s.t0 = sp.t0;
            s.deltagare = (Array.isArray(sp.deltagare) ? sp.deltagare : []).map(giltigDeltagare).filter(Boolean).slice(0, MAX_DELTAGARE);
            s.handelser = (Array.isArray(sp.handelser) ? sp.handelser : []).filter(h => h && Number.isInteger(h.s) && Number.isInteger(h.k) && h.k < s.deltagare.length).slice(0, MAX_HANDELSER);
          }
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
    sparaKo.add(String(w.id));
    const gor = () => {
      sparTimer = 0;
      for (const id of sparaKo) {
        const l = LAGE.get(id);
        if (!l || l.test) continue;
        try { localStorage.setItem(LAGRING + id, JSON.stringify({ t0: l.t0, start: l.start, deltagare: l.deltagare, handelser: l.handelser, likeRest: l.likeRest, senaste: l.senaste, totalt: l.totalt })); } catch (_) {}
      }
      sparaKo.clear();
    };
    if (direkt) { clearTimeout(sparTimer); gor(); } else if (!sparTimer) sparTimer = setTimeout(gor, 1000);
  }
  // Kampen byggs ur läget och hålls i minnet; nya händelser läggs till med laggTill (spolar tillbaka om de kommer sent).
  function kamp(w, s) {
    const id = String(w.id);
    let k = KAMP.get(id);
    if (!k || k.__t0 !== s.t0) {
      const st = s.start || { hp: inst(w).liv, maxHp: inst(w).liv, besegrade: 0, rekord: 0, omgang: 1 };
      k = M.skapaKamp({ fro: M.fro('arenan#' + s.t0), maxHp: st.maxHp, hp: st.hp, besegrade: st.besegrade, rekord: st.rekord, omgang: st.omgang });
      for (const h of s.handelser) M.laggTill(k, h);
      k.__t0 = s.t0;
      KAMP.set(id, k);
    }
    return k;
  }
  const slutAt = (s, k) => k.vilar ? s.t0 + (k.vilar + M.VILA_STEG) * M.STEG_MS : Infinity;
  // Kampen är slut: hjältens liv, omgången och rekordet följer med till nästa kamp.
  function arkivera(w, s, k) {
    const H = k.hjalte;
    s.start = { hp: H.hp, maxHp: k.maxHp, besegrade: k.besegrade, rekord: k.rekord, omgang: k.omgang };
    const f = k.fallna[k.fallna.length - 1], d = f && s.deltagare[f.segrare];
    if (d) s.senaste = { namn: d.namn, bild: d.bild, niva: f.niva, omgang: f.omgang };
    s.totalt += k.totalt;
    s.t0 = 0; s.deltagare = []; s.handelser = [];
    KAMP.delete(String(w.id));
    if (s.test) { s.test = false; LAGE.delete(String(w.id)); return; }   // efter ett test i studion: tillbaka till det sparade
    spara(w);
  }
  // Tidslinjen framåt, bara ur tidsstämplar. En kamp som varit lugn i två sekunder avslutas först när ingen sen händelse
  // längre kan höra till den (FARSKT_MS), så att alla källor avslutar den på samma ställe.
  // Räknar i bitar och slutar så fort kampen kan avslutas: en kamp som sparats mitt i och laddas långt senare (OBS
  // stängdes, datorn sov) ska inte räkna fram dagar eller år steg för steg innan den arkiveras.
  // Avslutas bara när ingen händelse längre ligger framför: annars kan den väcka kampen igen, och då måste alla källor
  // räkna den.
  const kanSluta = (s, k, nu) => nu >= slutAt(s, k) + S.FARSKT_MS && !s.handelser.some(h => h.s >= k.steg);
  function hinnIkapp(w, s, k, mal, nu) {
    while (k.steg < mal) {
      M.stega(k, Math.min(mal, k.steg + 600));
      if (kanSluta(s, k, nu)) { arkivera(w, s, k); return true; }
    }
    if (nu >= slutAt(s, k) + S.FARSKT_MS) { arkivera(w, s, k); return true; }
    return false;
  }
  function framat(w, s, nu) {
    if (!s.t0) return null;
    const k = kamp(w, s);
    return hinnIkapp(w, s, k, Math.floor((nu - s.t0) / M.STEG_MS), nu) ? null : k;
  }
  const hittaDeltagare = (s, nyck) => s.deltagare.findIndex(d => d.nyck.some(n => nyck.includes(n)));

  // En livehändelse mot en widget, bedömd på sin egen tidsstämpel. Returnerar vad som hände (för proven och testet).
  function hantera(w, e, nu) {
    const t = S.tolka(e);
    if (!t || t.typ === 'chatt') return null;
    const i = inst(w), s = lage(w), at = t.at || nu || S.serverNu();
    let h;
    if (t.typ === 'gava') h = { t: 'u', v: M.nivaFor(t.styckVarde), n: Math.min(M.MAX_PER_HANDELSE, t.antal) };
    else if (t.typ === 'folj') { if (!i.folj) return null; h = { t: 'u', v: 1, n: 1 }; }
    else if (t.typ === 'dela') { if (!i.dela) return null; h = { t: 'h', v: 0, n: 1 }; }
    else if (t.typ === 'like') {
      if (!i.likes) return null;
      // Var i:e like i strömmen skickar en Löpare, och den som likar när gränsen passeras skickar den.
      s.likeRest += t.antal;
      const n = Math.floor(s.likeRest / i.likes);
      s.likeRest %= i.likes;
      if (!n) { spara(w); return 'like'; }
      h = { t: 'u', v: 1, n: Math.min(M.MAX_PER_HANDELSE, n) };
    } else return null;
    if (!t.nyck.length) return null;
    // Hör händelsen till kampen som pågår, eller är den slut sedan länge nog?
    if (s.t0) {
      const k = kamp(w, s);
      const mal = Math.max(k.steg, Math.floor((at - s.t0) / M.STEG_MS));
      while (k.steg < mal && !(at >= slutAt(s, k) && !s.handelser.some(h => h.s >= k.steg))) M.stega(k, Math.min(mal, k.steg + 600));
      if (at >= slutAt(s, k)) arkivera(w, s, k);
    }
    if (!s.t0) {
      s.t0 = at;
      const st = s.start || { hp: i.liv, besegrade: 0, rekord: 0, omgang: 1 };
      s.start = { hp: Math.min(i.liv, st.hp >= (st.maxHp || i.liv) ? i.liv : st.hp), maxHp: i.liv, besegrade: st.besegrade, rekord: st.rekord, omgang: st.omgang };
      s.deltagare = []; s.handelser = [];
      KAMP.delete(String(w.id));
    }
    let idx = hittaDeltagare(s, t.nyck);
    if (idx < 0) {
      if (s.deltagare.length >= MAX_DELTAGARE) return null;
      idx = s.deltagare.push({ id: t.nyck[0], nyck: t.nyck.slice(0, 2), namn: t.namn, bild: t.bild }) - 1;
    } else if (t.bild && !s.deltagare[idx].bild) s.deltagare[idx].bild = t.bild;
    if (s.handelser.length >= MAX_HANDELSER) return null;
    const ut = Object.assign({ s: M.stegFor(s.t0, at), k: idx }, h);
    if (!M.laggTill(kamp(w, s), ut)) return null;
    s.handelser.push(ut);
    spara(w, true);
    return h.t === 'h' ? 'lak' : 'utmanare';
  }

  // Vad ska ritas just nu? Hjälten, utmanarna (med tid i sitt tillstånd), effekterna och HUD:ens siffror.
  function vyFor(w, nu) {
    const s = lage(w), i = inst(w), k = framat(w, s, nu);
    if (!k) {
      const st = s.start || { hp: i.liv, maxHp: i.liv, besegrade: 0, rekord: 0, omgang: 1 };
      const tid = (nu % 1e7) / 1000;
      return { k: null, s, i, steg: 0, frac: 0, hjalte: { x: 0, z: 0, rikt: 0, till: 'vila', t: tid, hp: Math.min(st.hp, st.maxHp || i.liv), traffad: 1e9 }, maxHp: st.maxHp || i.liv, utmanare: [], fx: [], besegrade: st.besegrade, rekord: st.rekord, omgang: st.omgang, ko: 0, fall: null };
    }
    const exakt = (nu - s.t0) / M.STEG_MS, frac = Math.max(0, Math.min(1, exakt - Math.floor(exakt))), nuSteg = k.steg - 1 + frac;
    const lerp = (a, b) => a + (b - a) * frac;
    const H = k.hjalte;
    return {
      k, s, i, steg: nuSteg, frac,
      hjalte: { x: lerp(H.px, H.x), z: lerp(H.pz, H.z), rikt: H.rikt, till: H.till, t: (nuSteg - H.tStart) / M.HZ, start: H.tStart, hp: H.hp, slag: H.slag, slagNr: H.slagNr, mal: H.mal, traffad: (nuSteg - H.traffad) / M.HZ },
      maxHp: k.maxHp,
      utmanare: k.utmanare.map(u => ({ id: u.id, d: u.k, niva: u.niva, x: lerp(u.px, u.x), z: lerp(u.pz, u.z), rikt: u.rikt, till: u.till, t: (nuSteg - u.tStart) / M.HZ, hp: u.hp, anfall: u.anfall, ryckt: (nuSteg - (u.ryckt == null ? -1e9 : u.ryckt)) / M.HZ })),
      fx: k.fx, besegrade: k.besegrade, rekord: k.rekord, omgang: k.omgang, ko: k.ko.length, fall: k.fall,
    };
  }

  // ======================================================================================== 3D
  // Leder: höft → rygg → bröst → nacke → huvud; bröst → axel → armbåge → hand; höft → lår → knä → fot. Figuren står
  // med fötterna i origo och tittar längs +z. En pose är vinklar i radianer (x framåt/bakåt, z ut från kroppen); vr vrider
  // hela kroppen kring höjdaxeln (rundsparkens piruett), och huvudet vrids tillbaka så att blicken stannar på målet.
  const POSE0 = { hy: 0.95, ly: 0, rx: 0, vr: 0, lean: 0, tw: 0, sz: 0, hd: 0, sLx: 0, sLz: 0.12, eL: -0.2, sRx: 0, sRz: -0.12, eR: -0.2, hLx: 0, hLz: 0.04, kL: 0.05, hRx: 0, hRz: -0.04, kR: 0.05 };
  const NYCKLAR = Object.keys(POSE0);
  const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const utIn = x => { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
  // Mjukt 0 → 1 mellan tiderna a och b (sekunder): en fas i en rörelse.
  const spann = (t, a, b) => ease((t - a) / Math.max(1e-3, b - a));
  // Ett slags kurva: upp till 1 vid `traff`, kvar en stund, sedan tillbaka till 0 vid `slut` (sekunder).
  const kurva = (t, traff, slut) => t < traff ? utIn(t / traff) : t < traff + 0.06 ? 1 : 1 - ease((t - traff - 0.06) / Math.max(0.05, slut - traff - 0.06));
  // Vakten är en riktig boxares gard ur en rörelseinspelning (blocket <rorelser>, loopen `vakt`): snett mot
  // motståndaren, knäna böjda, händerna vid ansiktet, studsar och små steg. `fas` förskjuter loopen så att två figurer
  // inte rör sig i takt; `djup` sänker kroppen.
  // Rörelserna som utgår från vakten (blockering, seger, laddning, träffreaktioner …) är skrivna som vinklar kring den
  // gamla handgjorda gardens medelpose. `avvik` lägger på dem som avvikelser från den inspelade vakten i stället:
  // värde − medel, så att en rörelse som står still i sitt utgångsläge visar den riktiga garden. Leder som vakten inte
  // har (ly, rx) sätts som de står.
  const VAKT_MEDEL = { hy: 0.9, vr: 0, lean: 0.1, tw: 0.08, sz: 0, hd: -0.06, sLx: -0.95, sLz: 0.2, eL: -1.95, sRx: -0.7, sRz: -0.22, eR: -2.15, hLx: -0.32, hLz: 0.1, kL: 0.5, hRx: 0.22, hRz: -0.1, kR: 0.42 };
  function avvik(p, mal) {
    for (const n in mal) p[n] = n in VAKT_MEDEL && p[n] != null ? p[n] + mal[n] - VAKT_MEDEL[n] : mal[n];
    return p;
  }
  function vakt(t, fas, djup) {
    const p = rorelse('vakt', t + (fas || 0) * 0.37);
    if (djup) p.hy -= djup;
    return p;
  }
  // Gång och löpning efter farten v (m/s). Stegtakten följer farten som hos en människa (1,7 steg/s i lugn gång,
  // 2,7 i jogg) så att varje steg täcker rätt sträcka: förr gick figuren i halva takten med dubbelt så långa kliv och
  // ett fast framåtlut på 11°, vilket såg ut som en framåtlutad zombie. Nu är kroppen upprätt i gång och lutar bara
  // lätt (högst 6°) i full fart; knälyftet och armpendeln växer med farten.
  function spring(t, v, fas, vaktArmar) {
    const takt = 1.2 + 0.45 * v, f = t * Math.PI * takt + fas, s = Math.sin(f), jogg = Math.max(0, Math.min(1, (v - 1.2) / 2));
    const kliv = Math.min(0.55, 0.12 + 0.13 * v), lyft = 0.35 + 0.65 * jogg;
    const p = { hy: 0.95 - 0.04 * jogg + Math.abs(Math.cos(f)) * (0.012 + 0.03 * jogg), lean: 0.02 + 0.08 * jogg, tw: s * (0.05 + 0.06 * jogg), hd: -0.04 - 0.04 * jogg,
      hLx: -kliv * s, hRx: kliv * s, hLz: 0.05, hRz: -0.05,
      kL: 0.1 + 0.15 * jogg + (0.35 + 0.6 * jogg) * lyft * Math.max(0, Math.sin(f + 1.3)), kR: 0.1 + 0.15 * jogg + (0.35 + 0.6 * jogg) * lyft * Math.max(0, Math.sin(f + 1.3 + Math.PI)) };
    if (vaktArmar) Object.assign(p, { sLx: -0.9 + s * 0.1, sLz: 0.2, eL: -1.9, sRx: -0.7 - s * 0.1, sRz: -0.2, eR: -2.1 });
    else { const pend = 0.25 + 0.4 * jogg; Object.assign(p, { sLx: pend * s - 0.05 - 0.15 * jogg, sLz: 0.1, eL: -0.35 - 1.0 * jogg, sRx: -pend * s - 0.05 - 0.15 * jogg, sRz: -0.1, eR: -0.35 - 1.0 * jogg }); }
    return p;
  }
  // Lugn: ingen att slåss mot. Armarna hänger med lätt böjda armbågar, vikten vandrar långsamt mellan benen och
  // bröstet andas. Utan den här stod hjälten med knytnävarna vid hakan även på en tom arena.
  function lugn(t, fas) {
    const f = t * 1.3 + fas, vikt = Math.sin(f * 0.5), andas = Math.sin(f * 1.6);
    return { hy: 0.95 + 0.004 * andas, lean: 0.03 + 0.008 * andas, tw: 0.04 * vikt, sz: 0.02 * vikt, hd: -0.02,
      sLx: 0.04 + 0.03 * vikt, sLz: 0.1, eL: -0.28 - 0.04 * andas, sRx: 0.02 - 0.03 * vikt, sRz: -0.1, eR: -0.3 - 0.04 * andas,
      hLx: -0.03 + 0.03 * vikt, hLz: 0.05, kL: 0.07 + 0.05 * Math.max(0, -vikt), hRx: 0.03 - 0.03 * vikt, hRz: -0.05, kR: 0.07 + 0.05 * Math.max(0, vikt) };
  }
  // Blandar två poser: w = 0 ger a, w = 1 ger b.
  function bland(a, b, w) {
    if (w <= 0) return a; if (w >= 1) return b;
    const p = {};
    for (const n of NYCKLAR) { const x = a[n] == null ? POSE0[n] : a[n], y = b[n] == null ? POSE0[n] : b[n]; p[n] = x + (y - x) * w; }
    return p;
  }
  // Korta steg i gard: nära målet springer en kämpe inte, han flyttar fötterna med händerna uppe och vikten låg.
  function smyg(t) {
    const f = t * 11, s = Math.sin(f), l = Math.max(0, Math.sin(f)), r = Math.max(0, -Math.sin(f));
    return avvik(vakt(t, 0, 0.02), { hLx: -0.38 - 0.16 * s, hRx: 0.26 - 0.16 * s, kL: 0.52 + 0.35 * l, kR: 0.44 + 0.35 * r, lean: 0.08, hy: 0.89 + 0.012 * Math.abs(Math.cos(f)) });
  }
  // Hjältens jabb och raka slag är riktiga rörelseinspelningar (se blocket nedan), samplade 60 gånger per sekund i spelets
  // tid och redan omsträckta så att inspelningens kontakt ligger på modellens träffsteg.
  // <rorelser> — genererad av assets/arenan/figurer/bygg-rorelser.js ur CMU:s rörelseinspelningar, ändra inte för hand.
  const RORELSE_NYCKLAR = ["hy","vr","lean","tw","sz","hd","sLx","sLz","eL","sRx","sRz","eR","hLx","hLz","kL","hRx","hRz","kR"], RORELSE_HZ = 60;
  const RORELSER = {
    jabb: { kalla: '14_01.bvh 41.22 s', vakt: ['sRx','sRz','eR'], rutor: [[0.805,-0.413,0.294,0.362,-0.124,-0.133,-0.568,0.136,-2.178,-0.897,-0.243,-1.782,-0.783,0.007,0.806,0.231,-0.144,0.807],[0.806,-0.474,0.284,0.345,-0.131,-0.136,-0.712,0.194,-2.092,-0.76,-0.163,-1.888,-0.78,0.036,0.825,0.207,-0.175,0.828],[0.806,-0.528,0.283,0.315,-0.14,-0.149,-0.884,0.26,-1.949,-0.631,-0.099,-1.977,-0.776,0.058,0.841,0.175,-0.204,0.86],[0.806,-0.586,0.282,0.286,-0.151,-0.167,-1.06,0.317,-1.742,-0.511,-0.066,-2.052,-0.771,0.081,0.857,0.131,-0.231,0.903],[0.804,-0.634,0.281,0.242,-0.154,-0.183,-1.237,0.365,-1.458,-0.408,-0.054,-2.11,-0.77,0.097,0.877,0.083,-0.252,0.949],[0.802,-0.666,0.279,0.164,-0.153,-0.192,-1.43,0.43,-1.083,-0.334,-0.055,-2.146,-0.774,0.106,0.897,0.04,-0.263,0.991],[0.801,-0.686,0.272,0.073,-0.151,-0.189,-1.634,0.486,-0.702,-0.288,-0.067,-2.188,-0.776,0.108,0.909,0.011,-0.268,1.022],[0.801,-0.7,0.277,-0.007,-0.155,-0.201,-1.777,0.549,-0.517,-0.283,-0.085,-2.242,-0.774,0.106,0.913,-0.01,-0.267,1.041],[0.8,-0.726,0.278,-0.066,-0.157,-0.217,-1.782,0.615,-0.516,-0.297,-0.103,-2.303,-0.774,0.112,0.92,-0.028,-0.263,1.051],[0.8,-0.752,0.271,-0.073,-0.154,-0.22,-1.739,0.656,-0.6,-0.301,-0.118,-2.349,-0.771,0.122,0.927,-0.035,-0.26,1.049],[0.799,-0.776,0.263,-0.066,-0.148,-0.219,-1.665,0.674,-0.71,-0.299,-0.132,-2.396,-0.769,0.132,0.934,-0.035,-0.259,1.041],[0.799,-0.794,0.255,-0.05,-0.14,-0.212,-1.575,0.658,-0.818,-0.296,-0.144,-2.449,-0.767,0.138,0.94,-0.027,-0.26,1.028],[0.798,-0.803,0.248,-0.028,-0.134,-0.202,-1.484,0.618,-0.93,-0.297,-0.153,-2.505,-0.768,0.139,0.945,-0.014,-0.26,1.013],[0.798,-0.801,0.243,-0.007,-0.128,-0.191,-1.393,0.568,-1.049,-0.308,-0.161,-2.557,-0.771,0.136,0.946,0.002,-0.259,0.997],[0.797,-0.788,0.24,0.002,-0.122,-0.183,-1.301,0.519,-1.173,-0.34,-0.165,-2.597,-0.776,0.127,0.944,0.018,-0.255,0.984],[0.797,-0.771,0.237,0.007,-0.115,-0.178,-1.21,0.468,-1.289,-0.392,-0.169,-2.62,-0.781,0.116,0.938,0.032,-0.251,0.974],[0.797,-0.754,0.237,0.023,-0.106,-0.177,-1.127,0.404,-1.396,-0.456,-0.179,-2.629,-0.785,0.105,0.929,0.042,-0.245,0.968],[0.798,-0.736,0.237,0.044,-0.099,-0.179,-1.047,0.336,-1.501,-0.53,-0.193,-2.627,-0.787,0.097,0.918,0.049,-0.24,0.964],[0.799,-0.721,0.235,0.062,-0.092,-0.181,-0.97,0.276,-1.602,-0.616,-0.206,-2.607,-0.785,0.089,0.905,0.055,-0.236,0.96],[0.802,-0.709,0.232,0.084,-0.083,-0.185,-0.892,0.212,-1.689,-0.704,-0.222,-2.562,-0.781,0.083,0.889,0.057,-0.234,0.958],[0.804,-0.7,0.228,0.112,-0.073,-0.188,-0.819,0.149,-1.767,-0.789,-0.239,-2.497,-0.776,0.077,0.872,0.058,-0.233,0.956]] },
    rak: { kalla: '14_01.bvh 27.70 s', vakt: [], rutor: [[0.821,-0.275,0.166,0.054,-0.017,-0.222,-0.559,0.168,-2.233,-0.15,-0.143,-2.355,-0.644,0.16,0.921,0.051,-0.155,0.914],[0.828,-0.193,0.172,0.042,-0.031,-0.229,-0.549,0.165,-2.227,-0.174,-0.162,-2.389,-0.642,0.114,0.898,0.076,-0.142,0.898],[0.832,-0.109,0.181,0.05,-0.044,-0.234,-0.564,0.159,-2.217,-0.218,-0.203,-2.429,-0.642,0.065,0.88,0.098,-0.127,0.89],[0.834,-0.025,0.2,0.076,-0.056,-0.237,-0.604,0.145,-2.205,-0.302,-0.276,-2.471,-0.646,0.017,0.867,0.114,-0.108,0.897],[0.834,0.054,0.22,0.122,-0.068,-0.235,-0.668,0.113,-2.187,-0.439,-0.381,-2.486,-0.653,-0.027,0.855,0.122,-0.087,0.921],[0.832,0.126,0.242,0.173,-0.073,-0.222,-0.738,0.064,-2.17,-0.642,-0.531,-2.438,-0.661,-0.063,0.851,0.126,-0.066,0.954],[0.827,0.176,0.267,0.23,-0.064,-0.213,-0.798,0.01,-2.164,-0.966,-0.657,-2.235,-0.674,-0.084,0.865,0.13,-0.042,0.975],[0.82,0.208,0.287,0.273,-0.044,-0.201,-0.823,-0.033,-2.181,-1.355,-0.675,-1.857,-0.696,-0.094,0.897,0.139,-0.024,0.974],[0.811,0.219,0.297,0.312,-0.027,-0.179,-0.827,-0.066,-2.198,-1.698,-0.562,-1.307,-0.725,-0.081,0.941,0.154,-0.009,0.941],[0.804,0.225,0.293,0.341,-0.023,-0.165,-0.799,-0.08,-2.216,-1.895,-0.443,-0.779,-0.745,-0.063,0.98,0.184,0.001,0.876],[0.798,0.258,0.286,0.348,-0.024,-0.172,-0.767,-0.088,-2.219,-1.943,-0.431,-0.591,-0.758,-0.063,1.006,0.223,0.015,0.827],[0.792,0.339,0.283,0.329,-0.04,-0.195,-0.727,-0.083,-2.226,-1.831,-0.519,-0.774,-0.774,-0.092,1.028,0.258,0.042,0.797],[0.787,0.381,0.288,0.297,-0.048,-0.2,-0.693,-0.055,-2.244,-1.604,-0.535,-1.078,-0.783,-0.114,1.043,0.263,0.045,0.799],[0.791,0.329,0.295,0.325,-0.071,-0.21,-0.671,-0.022,-2.248,-1.324,-0.49,-1.38,-0.768,-0.095,1.04,0.247,0.008,0.822],[0.799,0.268,0.308,0.349,-0.099,-0.229,-0.659,-0.003,-2.244,-1.068,-0.416,-1.611,-0.744,-0.079,1.021,0.226,-0.034,0.841],[0.804,0.224,0.32,0.357,-0.118,-0.242,-0.654,0.002,-2.235,-0.827,-0.338,-1.779,-0.726,-0.07,1.002,0.208,-0.065,0.85],[0.81,0.183,0.331,0.342,-0.128,-0.253,-0.652,0.014,-2.234,-0.612,-0.252,-1.875,-0.708,-0.061,0.979,0.193,-0.093,0.858],[0.816,0.133,0.338,0.318,-0.131,-0.254,-0.643,0.041,-2.238,-0.42,-0.17,-1.943,-0.692,-0.043,0.957,0.17,-0.117,0.869],[0.822,0.066,0.344,0.289,-0.127,-0.255,-0.626,0.081,-2.245,-0.279,-0.107,-2.004,-0.677,-0.014,0.932,0.135,-0.135,0.883],[0.829,0.003,0.344,0.243,-0.128,-0.242,-0.591,0.131,-2.254,-0.197,-0.064,-2.079,-0.656,0.005,0.898,0.102,-0.159,0.904],[0.835,-0.065,0.34,0.197,-0.123,-0.217,-0.556,0.161,-2.249,-0.19,-0.054,-2.163,-0.638,0.025,0.868,0.067,-0.175,0.926],[0.837,-0.134,0.33,0.156,-0.114,-0.178,-0.522,0.168,-2.233,-0.236,-0.068,-2.253,-0.63,0.052,0.851,0.032,-0.186,0.952],[0.838,-0.197,0.317,0.13,-0.105,-0.13,-0.506,0.158,-2.211,-0.315,-0.083,-2.324,-0.626,0.076,0.84,0.004,-0.196,0.978],[0.836,-0.254,0.311,0.117,-0.095,-0.097,-0.52,0.137,-2.197,-0.412,-0.102,-2.372,-0.63,0.098,0.842,-0.017,-0.199,0.997],[0.831,-0.309,0.303,0.102,-0.08,-0.071,-0.539,0.119,-2.193,-0.489,-0.11,-2.395,-0.642,0.122,0.854,-0.031,-0.2,1.003]] },
    vakt: { kalla: '14_01.bvh 28.15–29.17 s', loop: true, vakt: [], rutor: [[0.819,-1.229,0.274,0.129,0.074,-0.112,-0.535,0.062,-2.265,-0.317,-0.172,-2.289,-0.602,0.327,1.003,-0.201,-0.199,0.851],[0.817,-1.24,0.285,0.12,0.084,-0.107,-0.508,0.058,-2.27,-0.303,-0.172,-2.284,-0.604,0.329,0.951,-0.207,-0.204,0.862],[0.814,-1.22,0.296,0.109,0.092,-0.1,-0.477,0.044,-2.274,-0.301,-0.173,-2.276,-0.608,0.318,0.89,-0.203,-0.212,0.873],[0.814,-1.22,0.305,0.136,0.083,-0.089,-0.438,0.033,-2.279,-0.284,-0.162,-2.278,-0.598,0.327,0.831,-0.206,-0.208,0.88],[0.817,-1.16,0.311,0.114,0.089,-0.083,-0.408,0.024,-2.285,-0.281,-0.156,-2.285,-0.608,0.308,0.783,-0.19,-0.217,0.885],[0.819,-1.121,0.315,0.122,0.082,-0.076,-0.385,0.029,-2.292,-0.28,-0.144,-2.284,-0.609,0.305,0.752,-0.182,-0.217,0.888],[0.818,-1.078,0.316,0.131,0.075,-0.07,-0.374,0.038,-2.299,-0.284,-0.132,-2.285,-0.611,0.302,0.742,-0.174,-0.215,0.887],[0.818,-1.028,0.317,0.131,0.071,-0.068,-0.378,0.056,-2.306,-0.292,-0.115,-2.286,-0.614,0.296,0.749,-0.162,-0.215,0.883],[0.818,-0.977,0.314,0.129,0.069,-0.063,-0.394,0.074,-2.311,-0.301,-0.1,-2.286,-0.616,0.289,0.767,-0.15,-0.212,0.876],[0.819,-0.937,0.313,0.13,0.062,-0.06,-0.425,0.098,-2.312,-0.312,-0.083,-2.291,-0.61,0.287,0.785,-0.145,-0.204,0.869],[0.821,-0.895,0.309,0.123,0.058,-0.056,-0.459,0.111,-2.302,-0.323,-0.066,-2.295,-0.601,0.281,0.797,-0.138,-0.195,0.862],[0.825,-0.854,0.303,0.109,0.06,-0.05,-0.494,0.115,-2.279,-0.333,-0.049,-2.299,-0.591,0.271,0.801,-0.131,-0.186,0.855],[0.83,-0.816,0.296,0.081,0.066,-0.041,-0.521,0.113,-2.255,-0.34,-0.036,-2.302,-0.579,0.259,0.793,-0.123,-0.175,0.846],[0.835,-0.792,0.288,0.078,0.067,-0.032,-0.535,0.097,-2.238,-0.332,-0.031,-2.314,-0.562,0.25,0.774,-0.115,-0.166,0.832],[0.842,-0.77,0.283,0.058,0.072,-0.027,-0.537,0.079,-2.234,-0.329,-0.023,-2.319,-0.546,0.237,0.75,-0.103,-0.16,0.812],[0.846,-0.773,0.274,0.057,0.077,-0.023,-0.531,0.067,-2.235,-0.318,-0.017,-2.322,-0.531,0.233,0.727,-0.093,-0.156,0.792],[0.85,-0.788,0.268,0.068,0.075,-0.024,-0.532,0.067,-2.235,-0.303,-0.015,-2.33,-0.515,0.233,0.708,-0.085,-0.152,0.777],[0.853,-0.798,0.264,0.079,0.071,-0.029,-0.531,0.067,-2.239,-0.293,-0.012,-2.331,-0.5,0.231,0.693,-0.08,-0.148,0.767],[0.855,-0.805,0.26,0.089,0.066,-0.034,-0.529,0.067,-2.246,-0.289,-0.011,-2.341,-0.486,0.231,0.684,-0.076,-0.147,0.762],[0.856,-0.804,0.256,0.092,0.063,-0.043,-0.533,0.068,-2.25,-0.285,-0.016,-2.347,-0.482,0.23,0.681,-0.072,-0.145,0.761],[0.855,-0.802,0.254,0.09,0.054,-0.052,-0.533,0.076,-2.255,-0.288,-0.013,-2.341,-0.482,0.233,0.684,-0.073,-0.142,0.768],[0.854,-0.786,0.254,0.097,0.045,-0.061,-0.544,0.078,-2.254,-0.293,-0.01,-2.339,-0.492,0.232,0.69,-0.074,-0.14,0.783],[0.852,-0.763,0.258,0.109,0.036,-0.072,-0.556,0.074,-2.253,-0.309,-0.005,-2.333,-0.507,0.228,0.7,-0.078,-0.137,0.803],[0.849,-0.75,0.26,0.084,0.028,-0.079,-0.554,0.084,-2.256,-0.316,-0.005,-2.328,-0.519,0.23,0.712,-0.085,-0.132,0.825],[0.846,-0.737,0.266,0.139,0.012,-0.089,-0.574,0.067,-2.249,-0.318,-0.012,-2.327,-0.533,0.234,0.725,-0.094,-0.127,0.849],[0.843,-0.725,0.27,0.152,0.001,-0.094,-0.583,0.062,-2.246,-0.325,-0.017,-2.32,-0.546,0.235,0.739,-0.103,-0.121,0.873],[0.84,-0.717,0.272,0.168,-0.011,-0.096,-0.585,0.058,-2.242,-0.33,-0.023,-2.312,-0.557,0.237,0.751,-0.11,-0.116,0.892],[0.839,-0.709,0.271,0.181,-0.024,-0.095,-0.578,0.053,-2.242,-0.333,-0.027,-2.302,-0.564,0.236,0.76,-0.111,-0.115,0.904],[0.838,-0.7,0.268,0.19,-0.035,-0.096,-0.567,0.046,-2.244,-0.333,-0.034,-2.294,-0.568,0.233,0.765,-0.107,-0.114,0.908],[0.838,-0.695,0.265,0.194,-0.043,-0.097,-0.552,0.036,-2.248,-0.331,-0.045,-2.286,-0.571,0.233,0.77,-0.1,-0.112,0.902],[0.837,-0.698,0.26,0.203,-0.05,-0.098,-0.539,0.028,-2.249,-0.329,-0.055,-2.283,-0.568,0.235,0.772,-0.095,-0.114,0.896],[0.838,-0.71,0.253,0.215,-0.057,-0.098,-0.523,0.017,-2.255,-0.323,-0.063,-2.287,-0.559,0.239,0.769,-0.094,-0.118,0.892],[0.839,-0.735,0.247,0.227,-0.061,-0.101,-0.511,0.011,-2.257,-0.318,-0.07,-2.283,-0.543,0.246,0.766,-0.095,-0.125,0.885],[0.841,-0.765,0.238,0.235,-0.064,-0.106,-0.49,0.007,-2.268,-0.313,-0.075,-2.284,-0.524,0.25,0.763,-0.094,-0.131,0.871],[0.842,-0.8,0.233,0.25,-0.065,-0.113,-0.489,-0.001,-2.27,-0.313,-0.078,-2.294,-0.503,0.255,0.763,-0.09,-0.138,0.852],[0.843,-0.837,0.219,0.246,-0.057,-0.109,-0.467,0,-2.277,-0.307,-0.085,-2.296,-0.485,0.258,0.768,-0.089,-0.147,0.833],[0.841,-0.878,0.21,0.242,-0.053,-0.108,-0.46,0.003,-2.281,-0.306,-0.085,-2.297,-0.473,0.261,0.784,-0.09,-0.152,0.816],[0.836,-0.918,0.204,0.236,-0.046,-0.109,-0.467,0.01,-2.282,-0.302,-0.093,-2.303,-0.47,0.264,0.813,-0.091,-0.156,0.798],[0.829,-0.962,0.205,0.23,-0.039,-0.114,-0.481,0.021,-2.28,-0.305,-0.099,-2.311,-0.475,0.269,0.855,-0.095,-0.157,0.785],[0.823,-0.999,0.206,0.206,-0.026,-0.115,-0.486,0.027,-2.275,-0.315,-0.096,-2.302,-0.492,0.272,0.905,-0.101,-0.161,0.776],[0.825,-1.035,0.21,0.193,-0.014,-0.118,-0.504,0.042,-2.269,-0.324,-0.104,-2.299,-0.515,0.278,0.96,-0.108,-0.164,0.772],[0.826,-1.074,0.217,0.172,0,-0.12,-0.518,0.059,-2.268,-0.336,-0.11,-2.301,-0.536,0.284,1.007,-0.121,-0.169,0.776],[0.826,-1.11,0.225,0.165,0.017,-0.119,-0.538,0.069,-2.266,-0.336,-0.125,-2.308,-0.556,0.293,1.04,-0.136,-0.176,0.787],[0.825,-1.146,0.234,0.156,0.03,-0.117,-0.542,0.067,-2.264,-0.332,-0.138,-2.298,-0.572,0.305,1.057,-0.155,-0.182,0.803],[0.823,-1.179,0.245,0.136,0.047,-0.113,-0.542,0.071,-2.264,-0.334,-0.149,-2.298,-0.585,0.315,1.057,-0.173,-0.188,0.822],[0.821,-1.208,0.259,0.133,0.061,-0.113,-0.544,0.07,-2.264,-0.331,-0.162,-2.294,-0.594,0.323,1.039,-0.189,-0.194,0.838]] },
  };
  // </rorelser>
  function rorelse(namn, t) {
    const R = RORELSER[namn], r = R.rutor, n = r.length, p = {};
    let i, j, a;
    if (R.loop) { const x = ((t * RORELSE_HZ) % n + n) % n; i = Math.floor(x); j = (i + 1) % n; a = x - i; }
    else { const x = Math.max(0, Math.min(n - 1, t * RORELSE_HZ)); i = Math.min(n - 2, Math.floor(x)); j = i + 1; a = x - i; }
    for (let k = 0; k < RORELSE_NYCKLAR.length; k++) p[RORELSE_NYCKLAR[k]] = r[i][k] + (r[j][k] - r[i][k]) * a;
    return p;
  }
  // gard (0–1): hur nära striden är. Hjälten tar upp händerna först när en utmanare är på väg mot honom.
  function hjaltePose(h, naraMal, gard) {
    const t = h.t;
    if (h.till === 'ga') return naraMal ? smyg(t) : spring(t, M.HJALTE.fart, 0, false);   // springer med löparmar, garden först nära målet
    if (h.till === 'slag') {
      const S0 = M.SLAG[h.slag] || M.SLAG[0], tr = S0.traff / M.HZ, sl = S0.langd / M.HZ, p = vakt(t, 0);
      if (RORELSER[S0.namn]) {
        // Jabben och det raka slaget: ansats, kontakt, följd och återgång kommer ur inspelningen. Kontakten (tr) är
        // samma steg som modellen räknar skadan på. Vakten tonas över i inspelningen under ansatsens första del och
        // tillbaka under återgångens sista, så att själva kontakten och följden alltid är den riktiga rörelsen. Leder i
        // `vakt` stannar i dockans gard (jabbens bakre hand vid hakan).
        const m = rorelse(S0.namn, t), w = spann(t, 0, tr * 0.5) * (1 - spann(t, tr + (sl - tr) * 0.5, sl)), hall = RORELSER[S0.namn].vakt;
        for (const n of RORELSE_NYCKLAR) if (!hall.includes(n)) p[n] = (p[n] == null ? POSE0[n] : p[n]) + (m[n] - (p[n] == null ? POSE0[n] : p[n])) * w;
        return p;
      }
      // Rundspark med bakre benet (handgjord: CMU-samlingen har ingen inspelad rundspark, bara framsparkar): vikten
      // över stödfoten, knät lyfts böjt, höften vrids och stödfoten pivoterar på plats (vr), benet sträcks i träffen,
      // knät böjs tillbaka och foten sätts ner innan figuren går tillbaka i gard.
      const vikt = spann(t, 0, 0.08), kam = spann(t, 0.03, 0.15), piv = spann(t, 0.05, tr), ut = spann(t, tr - 0.09, tr);
      const tillbaka = spann(t, tr + 0.04, tr + 0.13), ner = spann(t, tr + 0.11, tr + 0.21), gard = spann(t, tr + 0.18, sl);
      const ben = ut * (1 - tillbaka), kn = kam * (1 - ner), w = vikt * (1 - gard);
      return avvik(p, { vr: 1.15 * piv * (1 - gard), tw: 0.08 - 0.32 * piv * (1 - gard), sz: -0.1 * w - 0.42 * ben, lean: 0.1 - 0.22 * ben - 0.05 * kn, hy: 0.9 + 0.03 * w, hd: -0.06 + 0.1 * ben,
        hRx: 0.22 - 1.4 * kn + 0.95 * ben, hRz: -0.1 - 0.2 * kn - 1.05 * ben, kR: 0.42 + 1.55 * kn - 1.8 * ben,
        hLx: -0.32 + 0.28 * w, hLz: 0.1 - 0.06 * w, kL: 0.5 - 0.22 * w,
        sRx: -0.7 + 0.85 * ben, sRz: -0.22 - 0.45 * ben, eR: -2.15 + 1.1 * ben, sLx: -1.0, eL: -2.05, sLz: 0.26 });
    }
    if (h.till === 'block') {
      // Garden tar slaget: underarmarna upp framför ansiktet, hakan ner, och kroppen ger efter en aning bakåt.
      const k = utIn(t / 0.06) * (1 - spann(t, 0.18, M.BLOCK_STEG / M.HZ)), stot = Math.sin(Math.PI * Math.min(1, t / 0.2));
      return avvik(vakt(t, 0), { sLx: -0.95 - 0.55 * k, eL: -1.95 - 0.4 * k, sLz: 0.2 + 0.12 * k, sRx: -0.7 - 0.75 * k, eR: -2.15 - 0.25 * k, sRz: -0.22 - 0.12 * k,
        hd: -0.06 - 0.2 * k, lean: 0.1 + 0.12 * k - 0.12 * stot, hy: 0.9 - 0.05 * k, kL: 0.5 + 0.1 * k, kR: 0.42 + 0.12 * k });
    }
    if (h.till === 'knuffad') { const k = 1 - ease(t / 0.45); return avvik(vakt(t, 0), { lean: 0.1 - 0.55 * k, hd: 0.3 * k, sLx: -0.95 + 0.9 * k, sLz: 0.2 + 0.8 * k, sRx: -0.7 + 0.8 * k, sRz: -0.22 - 0.8 * k, eL: -1.95 + 1.3 * k, eR: -2.15 + 1.4 * k }); }
    if (h.till === 'seger') { const k = utIn(t / 0.35), b = Math.sin(t * 5) * 0.03 * k; return avvik(vakt(t, 0), { hy: 0.94 + b, lean: -0.06 * k, hd: -0.22 * k, sRx: -0.7 - 2.25 * k, sRz: -0.22 + 0.1 * k, eR: -2.15 + 1.75 * k, sLx: -0.95 + 0.85 * k, eL: -1.95 + 1.6 * k, sLz: 0.2, hLx: -0.32 + 0.2 * k, kL: 0.5 - 0.35 * k, hRx: 0.22 - 0.12 * k, kR: 0.42 - 0.3 * k }); }
    if (h.till === 'fall') {
      const kna = utIn(t / 0.5), ner = ease((t - 0.45) / 0.65);
      return { hy: 0.95 - 0.42 * kna, ly: 0.14 * ner, rx: 1.42 * ner, lean: 0.45 * kna - 0.2 * ner, tw: 0, sz: 0.1 * ner, hd: 0.35 * kna - 0.4 * ner, sLx: -0.3 * kna + 2.6 * ner, sLz: 0.3 + 0.4 * ner, eL: -0.4, sRx: -0.3 * kna + 2.4 * ner, sRz: -0.3 - 0.4 * ner, eR: -0.5, hLx: -0.9 * kna + 0.8 * ner, hLz: 0.1, kL: 1.7 * kna - 1.4 * ner, hRx: -0.2 * kna + 0.2 * ner, hRz: -0.1, kR: 1.5 * kna - 1.3 * ner };
    }
    if (h.till === 'res') {
      const upp = ease(t / 0.75), sta = ease((t - 0.7) / 0.7);
      const p = { hy: 0.53 + 0.37 * sta, ly: 0.14 * (1 - upp), rx: 1.42 * (1 - upp), lean: 0.3 * upp * (1 - sta) + 0.1 * sta, tw: 0.08 * sta, sz: 0, hd: -0.06 * sta, sLx: 2.6 * (1 - upp) - 0.95 * sta, sLz: 0.2, eL: -0.4 - 1.55 * sta, sRx: 2.4 * (1 - upp) - 0.7 * sta, sRz: -0.22, eR: -0.5 - 1.65 * sta, hLx: -0.9 * (1 - sta) - 0.32 * sta, hLz: 0.1, kL: 1.7 * (1 - sta) + 0.5 * sta, hRx: -0.2 * (1 - sta) + 0.22 * sta, hRz: -0.1, kR: 1.5 * (1 - sta) + 0.42 * sta };
      return p;
    }
    if (h.till === 'vila') return bland(lugn(t, 0), vakt(t, 0), gard);
    return vakt(t, 0);
  }
  function utmanarePose(u, reakt) {
    const t = u.t, N = M.NIVAER[u.niva], fas = u.id * 1.7;
    if (u.till === 'in') return avvik(vakt(t, fas, 0.05 * (1 - utIn(t / 0.8))), { ly: -2.1 * N.storlek * (1 - utIn(t / (M.IN_STEG / M.HZ))) });
    // På väg in mot hjälten: löpning i nivåns fart. Väntar på sin tur: korta sidsteg i gard.
    if (u.till === 'ga') return u.anfall ? spring(t, N.fart, fas, false) : spring(t, 0.9, fas, true);
    if (u.till === 'laddar') {
      const k = utIn(t / (N.laddning / M.HZ));
      // Träffad mitt i laddningen (raka slaget eller sparken): ett kort ryck åt slagets håll ovanpå laddningen.
      if (u.ryckt >= 0 && u.ryckt < 0.3) {
        const p = utmanarePose(Object.assign({}, u, { till: 'laddar', ryckt: 1e9 }), reakt), r = utmanarePose(Object.assign({}, u, { till: 'traff', t: u.ryckt }), reakt), a = 0.6;
        for (const n of NYCKLAR) if (r[n] != null) p[n] = (p[n] == null ? POSE0[n] : p[n]) + (r[n] - (p[n] == null ? POSE0[n] : p[n])) * a;
        return p;
      }
      if (N.niva >= 3) return avvik(vakt(t, fas), { sLx: -0.95 - 1.9 * k, sLz: 0.2 + 0.1 * k, eL: -1.95 + 1.2 * k, sRx: -0.7 - 2.15 * k, sRz: -0.22 - 0.1 * k, eR: -2.15 + 1.4 * k, lean: 0.1 - 0.28 * k, hd: -0.2 * k, hy: 0.9 + 0.03 * k });
      return avvik(vakt(t, fas), { sRx: -0.7 - 1.95 * k, sRz: -0.22 - 0.25 * k, eR: -2.15 + 1.2 * k, tw: 0.08 - 0.45 * k, lean: 0.1 - 0.12 * k });
    }
    if (u.till === 'aterhamt') {
      const sla = 1 - ease(t / 0.42), slag = utIn(t / 0.1);
      if (N.niva >= 3) return avvik(vakt(t, fas), { sLx: -0.95 - 1.9 * (1 - slag) + 0.55 * slag * sla, sRx: -0.7 - 2.15 * (1 - slag) + 0.45 * slag * sla, eL: -0.75 * sla - 1.95 * (1 - sla), eR: -0.75 * sla - 2.15 * (1 - sla), lean: 0.1 + 0.5 * sla * slag, hy: 0.9 - 0.12 * sla * slag, kL: 0.5 + 0.4 * sla, kR: 0.42 + 0.4 * sla });
      return avvik(vakt(t, fas), { sRx: -0.7 - 1.95 * (1 - slag) - 0.9 * slag * sla, eR: -0.95 * (1 - slag) - 0.1 * slag * sla - 2.15 * (1 - sla) * slag, tw: 0.08 + 0.5 * sla * slag, lean: 0.1 + 0.3 * sla * slag });
    }
    if (u.till === 'traff') {
      // Reaktionen börjar i träffens bildruta och går åt samma håll som slaget.
      const k = (1 - ease(t / 0.3)) * utIn(t / 0.05);
      if (reakt === 'spark') return avvik(vakt(t, fas), { sz: 0.5 * k, tw: -0.35 * k, lean: 0.1 + 0.08 * k, hd: 0.2 * k, hy: 0.9 - 0.05 * k, sLz: 0.2 + 0.7 * k, sRz: -0.22 - 0.3 * k, eL: -1.95 + 1.0 * k, eR: -2.15 + 0.6 * k, kL: 0.5 + 0.2 * k, kR: 0.42 + 0.25 * k });
      if (reakt === 'jabb') return avvik(vakt(t, fas), { hd: 0.55 * k, lean: 0.1 - 0.22 * k, sLz: 0.2 + 0.25 * k, sRz: -0.22 - 0.25 * k, eL: -1.95 + 0.5 * k, eR: -2.15 + 0.5 * k });
      return avvik(vakt(t, fas), { lean: 0.1 - 0.5 * k, hd: 0.45 * k, tw: 0.08 + 0.25 * k, sLz: 0.2 + 0.6 * k, sRz: -0.22 - 0.6 * k, eL: -1.95 + 1.2 * k, eR: -2.15 + 1.3 * k, hy: 0.9 - 0.05 * k });
    }
    if (u.till === 'dod') {
      const slag = utIn(t / 0.25), ner = ease((t - 0.12) / 0.55);
      return { hy: 0.92 - 0.1 * ner, ly: 0.13 * ner, rx: -1.45 * ner, lean: -0.5 * slag + 0.2 * ner, tw: 0, sz: 0, hd: 0.5 * slag, sLx: -0.4 - 1.4 * ner, sLz: 0.7 + 0.4 * ner, eL: -0.3, sRx: -0.3 - 1.5 * ner, sRz: -0.7 - 0.4 * ner, eR: -0.3, hLx: -0.4 * ner, hLz: 0.12, kL: 0.3, hRx: -0.2 * ner, hRz: -0.12, kR: 0.5 };
    }
    if (u.till === 'jubel' || u.till === 'bort') { const k = utIn(t / 0.3), b = Math.sin(t * 7 + fas); return avvik(vakt(t, fas), { hy: 0.93 + 0.04 * Math.max(0, b), lean: -0.08, hd: -0.25, sLx: -2.7 * k + 0.25 * b, sLz: 0.3, eL: -0.35, sRx: -2.7 * k - 0.25 * b, sRz: -0.3, eR: -0.35, kL: 0.2, kR: 0.2 }); }
    return vakt(t, fas);
  }

  // Ett mjukt runt glödande prickmönster till partiklarna och ljuspelarna.
  function glodTextur(T) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  // Dansgolvet: mörkt glas i rutor med smala fogar. Ljuset i plattorna ritas ovanpå (se golvljus i bygg3d).
  const PLATTA = 0.8;
  function golvTextur(T, R, yttre) {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), m = N / 2, skala = m / yttre;
    g.fillStyle = '#05070c'; g.fillRect(0, 0, N, N);
    g.save(); g.beginPath(); g.arc(m, m, R * skala, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#0d1018'; g.fillRect(0, 0, N, N);
    g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = Math.max(2, 0.05 * skala);
    for (let v = -Math.ceil(R / PLATTA) * PLATTA; v <= R + 0.01; v += PLATTA) {
      g.beginPath(); g.moveTo(m + v * skala, 0); g.lineTo(m + v * skala, N); g.stroke();
      g.beginPath(); g.moveTo(0, m + v * skala); g.lineTo(N, m + v * skala); g.stroke();
    }
    g.restore();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  // Ljuset i en platta: starkast i mitten, mjukt mot kanten, som en lampa under frostat glas.
  function plattTextur(T) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 40);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0.12)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }

  function bygg3d(V, sc, id) {
    const T = V.THREE, R = M.ARENA_R;
    const duk = sc.el.querySelector('.ar-duk');
    const renderer = new T.WebGLRenderer({ canvas: duk, antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(OVERLAY ? 1.25 : 1.5, window.devicePixelRatio || 1));
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
    const scene = new T.Scene();
    scene.background = new T.Color(0x05070d);
    scene.fog = new T.Fog(0x05070d, 15, 34);
    const kamera = new T.PerspectiveCamera(46, 9 / 16, 0.1, 90);
    const glod = glodTextur(T);
    const att = [];   // allt som ska frigöras
    const halla = x => { att.push(x); return x; };

    // Ljus: ett svagt himmelsljus, ett varmt huvudljus med skugga, ett kallt motljus och en ljuskägla över mitten.
    scene.add(new T.HemisphereLight(0x9aaad0, 0x0b0e16, 0.75));
    const huvud = new T.DirectionalLight(0xffe7c8, 2.3);
    huvud.position.set(4.5, 11, 7); huvud.castShadow = true;
    huvud.shadow.mapSize.set(1024, 1024); huvud.shadow.camera.left = -R - 1; huvud.shadow.camera.right = R + 1; huvud.shadow.camera.top = R + 1; huvud.shadow.camera.bottom = -R - 1;
    huvud.shadow.camera.near = 2; huvud.shadow.camera.far = 30; huvud.shadow.bias = -0.0006; huvud.shadow.normalBias = 0.02; huvud.shadow.radius = 4;
    scene.add(huvud);
    const mot = new T.DirectionalLight(0x6f8fe0, 1.6); mot.position.set(-4, 6, -9); scene.add(mot);
    const kagla = new T.SpotLight(0xfff0d8, 40, 24, 0.5, 0.85, 1.4); kagla.position.set(0, 10, 1.5); scene.add(kagla); scene.add(kagla.target);

    // Golvet och arenans markeringar.
    const yttre = R + 7;
    const golv = new T.Mesh(halla(new T.CircleGeometry(yttre, 128)), halla(new T.MeshStandardMaterial({ map: halla(golvTextur(T, R, yttre)), roughness: 0.5, metalness: 0.12 })));
    golv.rotation.x = -Math.PI / 2; golv.receiveShadow = true; scene.add(golv);
    const linje = (r, bredd, farg, opac) => {
      const m = new T.Mesh(halla(new T.RingGeometry(r - bredd / 2, r + bredd / 2, 160)), halla(new T.MeshBasicMaterial({ color: farg, transparent: true, opacity: opac, depthWrite: false, toneMapped: false })));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.004; scene.add(m); return m;
    };
    linje(R, 0.03, 0xd9e0ef, 0.7); linje(R + 0.22, 0.012, 0xd9e0ef, 0.25);
    // Golvljuset: en platta per ruta inom arenan, färgen och styrkan sätts i varje bildruta (golvljus nedan).
    const PL = [];
    for (let i = -Math.ceil(R / PLATTA); i < Math.ceil(R / PLATTA); i++) for (let j = -Math.ceil(R / PLATTA); j < Math.ceil(R / PLATTA); j++) {
      const x = (i + 0.5) * PLATTA, z = (j + 0.5) * PLATTA;
      if (Math.hypot(x, z) < R - PLATTA * 0.45) PL.push({ x, z, i, j, d: Math.hypot(x, z) });
    }
    const plattor = new T.InstancedMesh(halla(new T.PlaneGeometry(PLATTA * 0.9, PLATTA * 0.9)), halla(new T.MeshBasicMaterial({ map: halla(plattTextur(T)), transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })), PL.length);
    {
      const m = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)), en = new T.Vector3(1, 1, 1);
      PL.forEach((p, n) => { plattor.setMatrixAt(n, m.compose(new T.Vector3(p.x, 0.004, p.z), q, en)); plattor.setColorAt(n, new T.Color(0)); });
      plattor.frustumCulled = false; scene.add(plattor);
    }
    // Fyra dämpade färger: bärnsten, rosé, violett och kricka. Pulserna kommer från träffarna i kampen.
    const GOLVFARG = ['#d79a4e', '#c45e80', '#7c66d8', '#38a3a0'].map(f => new T.Color(f));
    const PULSER = [];
    const plattFarg = new T.Color(), VARM = new T.Color(0xe7c27a).multiplyScalar(0.32);
    function golvljus(tid, hx, hz) {
      for (let n = PULSER.length - 1; n >= 0; n--) if (tid - PULSER[n].t > 1.6) PULSER.splice(n, 1);
      const byte = Math.floor(tid / 3.2);
      PL.forEach((p, n) => {
        // En långsam våg utåt från mitten, och ett rutmönster som byter färg var tredje sekund.
        const vag = 0.5 + 0.5 * Math.sin(p.d * 1.05 - tid * 1.9);
        let styrka = 0.03 + 0.085 * vag * vag;
        const f = GOLVFARG[(((p.i + p.j) & 1) * 2 + byte + ((p.i * 7 + p.j * 3) & 1)) % 4];
        plattFarg.copy(f).multiplyScalar(styrka);
        for (const q of PULSER) {
          const age = tid - q.t, r = age * q.fart, avst = Math.hypot(p.x - q.x, p.z - q.z);
          const k = Math.exp(-((avst - r) * (avst - r)) / 0.35) * Math.max(0, 1 - age / 1.6) * q.styrka * 0.6;
          if (k > 0.004) plattFarg.r += q.farg.r * k, plattFarg.g += q.farg.g * k, plattFarg.b += q.farg.b * k;
        }
        // Plattan under hjälten lyser varmt.
        if (Math.abs(p.x - hx) < PLATTA * 0.5 && Math.abs(p.z - hz) < PLATTA * 0.5) plattFarg.lerp(VARM, 0.4);
        plattor.setColorAt(n, plattFarg);
      });
      plattor.instanceColor.needsUpdate = true;
    }
    // Gradmarkeringar runt kanten, var tionde grad, längre var fyrtiofemte.
    {
      const pos = [];
      for (let a = 0; a < 36; a++) { const v = a / 36 * Math.PI * 2, l = a % 9 === 0 ? 0.5 : 0.2; pos.push(Math.sin(v) * (R - l), 0.006, Math.cos(v) * (R - l), Math.sin(v) * (R - 0.04), 0.006, Math.cos(v) * (R - 0.04)); }
      const geo = halla(new T.BufferGeometry()); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      scene.add(new T.LineSegments(geo, halla(new T.LineBasicMaterial({ color: 0xd9e0ef, transparent: true, opacity: 0.5, toneMapped: false }))));
    }
    // Pelare med en liten lampa i toppen, jämnt runt arenan.
    const pelarGeo = halla(new T.CylinderGeometry(0.035, 0.05, 2.6, 10)), pelarMat = halla(new T.MeshStandardMaterial({ color: 0x1b2130, roughness: 0.3, metalness: 0.85 }));
    const lampGeo = halla(new T.SphereGeometry(0.06, 12, 8)), lampMat = halla(new T.MeshBasicMaterial({ color: new T.Color(0xe8ecf7).multiplyScalar(1.6), toneMapped: false }));
    const PELARE = [];
    for (let a = 0; a < 16; a++) {
      const v = (a + 0.5) / 16 * Math.PI * 2, x = Math.sin(v) * (R + 0.9), z = Math.cos(v) * (R + 0.9);
      const pm = halla(pelarMat.clone()), lm = halla(lampMat.clone());
      pm.transparent = lm.transparent = true;
      const p = new T.Mesh(pelarGeo, pm); p.position.set(x, 1.3, z); p.castShadow = true; scene.add(p);
      const l = new T.Mesh(lampGeo, lm); l.position.set(x, 2.66, z); scene.add(l);
      PELARE.push({ x, z, stolpe: p, lampa: l });
    }
    // Långt bort: stilla ljuspunkter i mörkret, som en publik man bara anar.
    {
      const pos = [], fa = [];
      let a = S.fro('arenan-publik');
      const r = () => { a = (Math.imul(a ^ (a >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return a / 4294967296; };
      for (let n = 0; n < 220; n++) {
        const v = r() * Math.PI * 2, d = 13 + r() * 12;
        pos.push(Math.sin(v) * d, 0.4 + r() * 7, Math.cos(v) * d);
        const varm = r() < 0.35, l = 0.25 + r() * 0.5;
        fa.push(varm ? l : l * 0.75, varm ? l * 0.82 : l * 0.85, varm ? l * 0.6 : l);
      }
      const geo = halla(new T.BufferGeometry()); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(fa, 3));
      scene.add(new T.Points(geo, halla(new T.PointsMaterial({ size: 0.22, map: glod, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }))));
    }

    // ---------- figurerna ----------
    // Dockan: lederna som poserna styr (höft → rygg → bröst → nacke → huvud, axel → armbåge, lår → knä). Den ritas bara
    // tills den riktiga figuren (MakeHuman, se "riktiga människor" nedan) har laddats, eller om den inte går att ladda;
    // annars står den osynlig kvar och styr figurens skelett. Varje sort har egen klädsel och kroppsbyggnad även här.
    const GEO = (() => {
      const lathe = (pts, seg) => halla(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg || 28));
      const cyl = (a, b, h) => halla(new T.CylinderGeometry(a, b, h, 18, 1));
      return {
        // Överkroppen: midja, bröstkorg och axlar i en enda svarvad form, tillplattad framifrån och bakifrån.
        torso: lathe([[0.001, -0.24], [0.128, -0.23], [0.134, -0.12], [0.148, 0], [0.172, 0.13], [0.19, 0.25], [0.186, 0.31], [0.15, 0.37], [0.085, 0.41], [0.05, 0.43]]),
        bal: lathe([[0.001, -0.17], [0.11, -0.16], [0.152, -0.08], [0.16, 0.0], [0.145, 0.07], [0.001, 0.08]]),
        mage: halla(new T.SphereGeometry(0.16, 22, 16)),
        hals: cyl(0.048, 0.055, 0.12),
        huvud: halla(new T.SphereGeometry(0.1, 28, 20)),
        har: halla(new T.SphereGeometry(0.108, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        skagg: halla(new T.SphereGeometry(0.075, 18, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58)),
        oga: halla(new T.SphereGeometry(0.0125, 8, 6)),
        nasa: halla(new T.ConeGeometry(0.014, 0.04, 8)),
        ora: halla(new T.SphereGeometry(0.022, 10, 8)),
        luva: halla(new T.TorusGeometry(0.1, 0.04, 10, 24, Math.PI * 1.3)),
        axel: halla(new T.SphereGeometry(0.062, 16, 12)),
        overarm: cyl(0.058, 0.047, 0.27), underarm: cyl(0.046, 0.036, 0.25),
        hand: halla(new T.SphereGeometry(0.052, 16, 12)), armbage: halla(new T.SphereGeometry(0.049, 14, 10)),
        lar: cyl(0.088, 0.064, 0.44), kna: halla(new T.SphereGeometry(0.064, 14, 10)), smalben: cyl(0.062, 0.045, 0.42),
        sko: halla(new T.CapsuleGeometry(0.05, 0.13, 6, 12)),
        rock: halla(new T.CylinderGeometry(0.19, 0.3, 0.62, 28, 1, true)),
        balte: halla(new T.TorusGeometry(0.148, 0.016, 8, 40)),
        band: halla(new T.TorusGeometry(0.104, 0.012, 8, 32)),
        krona: halla(new T.ConeGeometry(0.022, 0.1, 6)),
        skugga: halla(new T.CircleGeometry(0.42, 32)),
      };
    })();
    // Hudtoner och hårfärger: utmanaren får sin ur sitt id, så att samma utmanare ser likadan ut i alla källor.
    const HUD = ['#f1c9a8', '#e2b590', '#c99069', '#a8714c', '#7d4d31', '#5b3722'];
    const HAR = ['#1d1511', '#3a2618', '#5e3c22', '#a57d4a', '#2b2b2e', '#6b2c1c'];
    const KLADER = {
      hjalte: { troja: '#ebe3d2', byxor: '#17191f', sko: '#0d0d10', armar: 'lang', har: 1, skuldra: 1.04, arm: 1, ben: 1, hud: 1, harFarg: 0, krage: true },
      1: { troja: '#3c5576', byxor: '#262a33', sko: '#d9dce3', armar: 'lang', har: 1, luva: true, skuldra: 0.94, arm: 0.92, ben: 0.95 },
      2: { troja: '#2b766c', byxor: '#3a3326', sko: '#1c1915', armar: 'bar', har: 1, pannband: true, skuldra: 1.12, arm: 1.16, ben: 1.05 },
      3: { troja: '#4a3866', byxor: '#1f1f27', sko: '#151417', armar: 'bar', har: 0, skagg: true, mage: true, skuldra: 1.22, arm: 1.3, ben: 1.18 },
      4: { troja: '#2c1813', byxor: '#16110f', sko: '#0e0b0a', armar: 'lang', har: 1, skagg: true, rock: true, krona: true, skuldra: 1.26, arm: 1.22, ben: 1.15 },
    };
    // ---------- riktiga människor ----------
    // Fem MakeHuman-figurer (CC0-tillgångar, byggda av assets/arenan/figurer/bygg-figurer.py) med skelettet
    // "game_engine". Dockan nedan finns kvar som osynliga styrleder: varje bildruta vrids modellens ben så att de pekar
    // som dockans lemmar, så att alla poser (vakt, slag, fall, resning) gäller oförändrade. Tills modellen laddats —
    // eller om den inte går att ladda — syns dockan själv.
    const MODELLFIL = { hjalte: 'hjalte', 1: 'lopare', 2: 'krigare', 3: 'jatte', 4: 'titan' };
    // Modellens ben → dockans led, benet som anger lemmens riktning, och åt vilket håll dockans lem pekar i vila.
    const UPP = new T.Vector3(0, 1, 0), NER = new T.Vector3(0, -1, 0);
    const KOPPLING = [
      ['pelvis', 'hoft', 'spine_01', UPP], ['spine_01', 'rygg', 'spine_02', UPP], ['spine_02', 'brost', 'spine_03', UPP], ['neck_01', 'nacke', 'head', UPP],
      ['upperarm_l', 'sL', 'lowerarm_l', NER], ['lowerarm_l', 'eL', 'hand_l', NER], ['upperarm_r', 'sR', 'lowerarm_r', NER], ['lowerarm_r', 'eR', 'hand_r', NER],
      ['thigh_l', 'hL', 'calf_l', NER], ['calf_l', 'kL', 'foot_l', NER], ['thigh_r', 'hR', 'calf_r', NER], ['calf_r', 'kR', 'foot_r', NER],
    ];
    const MODELL = {}, vantar = new Set();
    let stangd = false;
    const HAR_RE = /eyebrow|eyelash|short0|long0|ponytail|bob0|braid|afro/;
    // Mallen förbereds en gång: materialen får rätt lägen (glTF-exporten gör allt halvgenomskinligt, vilket sorterar
    // fel), och för varje styrt ben räknas den vridning ut som lägger lemmen längs dockans vilolem.
    function forbered(scen) {
      scen.updateMatrixWorld(true);
      const ben = {};
      scen.traverse(o => {
        if (o.isBone) ben[o.name] = o;
        if (!o.isMesh) return;
        for (const m of [].concat(o.material)) {
          const har = HAR_RE.test(m.name);
          m.transparent = false; m.depthWrite = true; m.alphaTest = har ? 0.4 : 0.5; m.side = har ? T.DoubleSide : T.FrontSide;
          m.metalness = 0; m.roughness = /body/.test(m.name) ? 0.58 : har ? 0.75 : 0.86;
        }
      });
      const p = n => ben[n].getWorldPosition(new T.Vector3());
      const vrid = {};
      for (const [b, , barn, dir] of KOPPLING) {
        if (!ben[b] || !ben[barn]) return null;
        const d = p(barn).sub(p(b)).normalize();
        vrid[b] = new T.Quaternion().setFromUnitVectors(d, dir).multiply(ben[b].getWorldQuaternion(new T.Quaternion()));
      }
      // Skalan: lårens fäste på samma höjd som dockans (0,93 över fötterna), så att alla modeller får dockans mått.
      const skala = 0.93 / p('thigh_l').y;
      return { scen, vrid, skala };
    }
    const kasta = scen => scen.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of [].concat(o.material)) { for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap']) m[k] && m[k].dispose(); m.dispose(); }
    });
    const laddare = new V.GLTFLoader();
    for (const [nyckel, fil] of Object.entries(MODELLFIL)) {
      laddare.load('assets/arenan/figurer/' + fil + '.glb?v=1', g => {
        if (stangd) { kasta(g.scene); return; }
        const m = forbered(g.scene);
        if (!m) { console.warn('[arenan] figuren ' + fil + ' saknar ben, dockan står kvar'); kasta(g.scene); return; }
        MODELL[nyckel] = m;
        for (const f of [...vantar]) if (f.nyckel === nyckel) { vantar.delete(f); f.kladIn(m); }
      }, undefined, e => console.warn('[arenan] figuren ' + fil + ' kunde inte laddas, dockan står kvar', e && e.message));
    }
    // En kantglöd i figurens egen färg (nivåns färg hos utmanarna, guld hos hjälten): tunn i vila, stark när ett slag
    // laddas. Den läggs till varje material som ett ljus från kanten, så att kläder och hud behåller sina texturer.
    const kantMaterial = (m, kant) => {
      const k = m.clone();
      k.onBeforeCompile = s => {
        s.uniforms.kantFarg = kant;
        s.fragmentShader = 'uniform vec3 kantFarg;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n  float kantV = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));\n  totalEmissiveRadiance += kantFarg * (kantV * kantV * kantV);');
      };
      k.customProgramCacheKey = () => 'vyra-kant';
      return k;
    };

    function figur(o) {
      const K = o.hjalte ? KLADER.hjalte : KLADER[o.niva];
      const slump = S.fro('figur#' + (o.id || 0));
      const hudFarg = o.hjalte ? HUD[K.hud] : HUD[slump % HUD.length], harFarg = o.hjalte ? HAR[K.harFarg] : HAR[(slump >>> 4) % HAR.length];
      const std = (farg, r, extra) => new T.MeshStandardMaterial(Object.assign({ color: farg, roughness: r == null ? 0.7 : r, metalness: 0 }, extra));
      const hud = std(hudFarg, 0.5), har = std(harFarg, 0.85), troja = std(K.troja, o.niva === 3 ? 0.45 : 0.78), byxor = std(K.byxor, 0.85), sko = std(K.sko, 0.4);
      // Accenten: hjältens guld, och hos utmanarna en smal sak i nivåns färg (bältet, pannbandet) som glöder när de laddar.
      const accentFarg = new T.Color(o.accent);
      const accent = o.hjalte ? std(0xc9a463, 0.3, { metalness: 1 }) : new T.MeshBasicMaterial({ color: accentFarg.clone().multiplyScalar(1.3), toneMapped: false });
      const mork = new T.MeshBasicMaterial({ color: 0x111111 });
      const mats = [hud, har, troja, byxor, sko, accent, mork];
      const mesh = (geo, mat, x, y, z, skugga) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = skugga !== false; return m; };
      const grupp = (x, y, z) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); return g; };
      const sk = K.skuldra, A = K.arm, B = K.ben;
      const root = grupp(), hoft = grupp(0, 0.95, 0), rygg = grupp(0, 0.04, 0), brost = grupp(0, 0.2, 0), nacke = grupp(0, 0.41, 0), huvud = grupp(0, 0.07, 0);
      root.add(hoft); hoft.add(rygg); rygg.add(brost); brost.add(nacke); nacke.add(huvud);
      // Bäcken och överkropp.
      const bal = mesh(GEO.bal, byxor, 0, 0.02, 0); bal.scale.set(sk * 0.98, 1, 0.72); hoft.add(bal);
      const torso = mesh(GEO.torso, troja, 0, 0, 0); torso.scale.set(sk, 1, 0.66); brost.add(torso);
      if (K.mage) { const m = mesh(GEO.mage, troja, 0, -0.1, 0.035); m.scale.set(0.98, 0.82, 0.62); brost.add(m); }
      const balte = mesh(GEO.balte, accent, 0, 0.07, 0, false); balte.rotation.x = Math.PI / 2; balte.scale.set(sk, 0.72, 1); hoft.add(balte);
      if (K.rock) { const r = mesh(GEO.rock, troja, 0, -0.3, 0); r.scale.set(sk, 1, 0.78); r.material = troja; hoft.add(r); troja.side = T.DoubleSide; }
      if (K.krage) { const k = mesh(GEO.band, accent, 0, 0.4, 0, false); k.rotation.x = Math.PI / 2; k.scale.set(0.62, 0.48, 1); brost.add(k); }
      // Hals och huvud: hår, ögon, näsa och öron, så att huvudet läses som ett ansikte och inte ett klot.
      nacke.add(mesh(GEO.hals, hud, 0, 0.03, 0));
      const skalle = mesh(GEO.huvud, hud, 0, 0.1, 0.005); skalle.scale.set(0.95, 1.12, 1.02); huvud.add(skalle);
      if (K.har) { const h = mesh(GEO.har, har, 0, 0.115, -0.008, false); h.scale.set(0.96, 1.05, 1.04); h.rotation.x = -0.28; huvud.add(h); }
      for (const s of [1, -1]) {
        huvud.add(mesh(GEO.oga, mork, s * 0.034, 0.118, 0.093, false));
        const ora = mesh(GEO.ora, hud, s * 0.094, 0.1, -0.005, false); ora.scale.set(0.5, 1, 0.8); huvud.add(ora);
      }
      const nasa = mesh(GEO.nasa, hud, 0, 0.09, 0.106, false); nasa.rotation.x = Math.PI / 2 - 0.25; huvud.add(nasa);
      if (K.skagg) { const s = mesh(GEO.skagg, har, 0, 0.085, 0.012, false); s.scale.set(1.18, 1.25, 1.2); huvud.add(s); }
      if (K.pannband) { const p = mesh(GEO.band, accent, 0, 0.145, 0, false); p.rotation.x = Math.PI / 2 - 0.12; p.scale.set(0.98, 1.06, 1); huvud.add(p); }
      if (K.luva) { const l = mesh(GEO.luva, troja, 0, 0.36, -0.07, false); l.rotation.set(Math.PI * 0.35, 0, Math.PI * 1.35); l.scale.set(1.15, 1, 0.9); brost.add(l); }
      if (K.krona) for (let n = 0; n < 7; n++) { const v = (n - 3) * 0.36, c = mesh(GEO.krona, accent, Math.sin(v) * 0.1, 0.23, Math.cos(v) * 0.1 - 0.01, false); c.rotation.x = Math.cos(v) * 0.22; c.rotation.z = -Math.sin(v) * 0.22; huvud.add(c); }
      // Armarna: ärmar eller bar hud, och knutna händer.
      const arm = sida => {
        const axel = grupp(sida * 0.205 * sk, 0.31, 0), armb = grupp(0, -0.285 * Math.min(1.08, A), 0);
        const arml = K.armar === 'lang' ? troja : hud;
        axel.add(mesh(GEO.axel, K.armar === 'bar' ? hud : troja, 0, -0.01, 0));
        const ov = mesh(GEO.overarm, arml, 0, -0.14, 0); ov.scale.set(A, 1, A); axel.add(ov); axel.add(armb);
        const un = mesh(GEO.underarm, K.armar === 'lang' ? troja : hud, 0, -0.125, 0); un.scale.set(A, 1, A); armb.add(un);
        const ab = mesh(GEO.armbage, K.armar === 'lang' ? troja : hud, 0, 0, 0); ab.scale.setScalar(A); armb.add(ab);
        const hand = mesh(GEO.hand, hud, 0, -0.272, 0.008); hand.scale.set(0.95 * A, 1.1, 0.9 * A); armb.add(hand);
        brost.add(axel); return [axel, armb];
      };
      const ben = sida => {
        const lar = grupp(sida * 0.092 * sk, -0.02, 0), kna = grupp(0, -0.44, 0), fot = grupp(0, -0.45, 0);
        const l = mesh(GEO.lar, byxor, 0, -0.22, 0); l.scale.set(B, 1, B); lar.add(l); lar.add(kna);
        kna.add(mesh(GEO.kna, byxor, 0, 0, 0));
        const s = mesh(GEO.smalben, byxor, 0, -0.215, 0); s.scale.set(B, 1, B); kna.add(s); kna.add(fot);
        const so = mesh(GEO.sko, sko, 0, -0.01, 0.045); so.rotation.x = Math.PI / 2; so.scale.set(1.05 * B, 1, 0.75); fot.add(so);
        hoft.add(lar); return [lar, kna];
      };
      const [sL, eL] = arm(1), [sR, eR] = arm(-1), [hL, kL] = ben(1), [hR, kR] = ben(-1);
      root.scale.setScalar(o.skala);
      root.traverse(m => { if (m.isMesh) m.receiveShadow = false; });
      // Skugga på golvet: en mjuk mörk fläck (huvudljusets skugga ligger ovanpå).
      const flack = new T.Mesh(GEO.skugga, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, alphaMap: glod, depthWrite: false }));
      flack.rotation.x = -Math.PI / 2; flack.position.y = 0.012;
      mats.push(flack.material);
      const f = { root, hoft, rygg, brost, nacke, sL, eL, sR, eR, hL, kL, hR, kR, las: null, lasD: new T.Vector3(), mats, kropp: troja, accent, accentFarg, flack, pose: Object.assign({}, POSE0), opac: 1, ljus: 0, modell: null, kant: null };
      f.nyckel = o.hjalte ? 'hjalte' : String(o.niva);
      const qa = new T.Quaternion(), qb = new T.Quaternion();
      // Modellens ben följer dockans leder: världsvridningen = ledens vridning × benets vilovridning längs lemmen.
      const driv = () => {
        const md = f.modell;
        md.del.position.y = f.pose.hy - POSE0.hy;
        root.updateMatrixWorld(true);
        for (const [b, led] of KOPPLING) {
          const bn = md.ben[b];
          f[led].getWorldQuaternion(qa).multiply(md.vrid[b]);
          bn.parent.getWorldQuaternion(qb);
          bn.quaternion.copy(qb.invert().multiply(qa));
          bn.updateMatrixWorld(true);
        }
      };
      f.satt = p => {
        hoft.position.y = p.hy; root.position.y = p.ly; root.rotation.x = p.rx;
        rygg.rotation.set(p.lean * 0.55, p.tw * 0.5, p.sz); brost.rotation.set(p.lean * 0.45, p.tw * 0.5, 0); nacke.rotation.set(p.hd - p.lean * 0.6, -p.tw * 0.4 - p.vr * 0.75, 0);
        sL.rotation.set(p.sLx, 0, p.sLz); eL.rotation.set(p.eL, 0, 0); sR.rotation.set(p.sRx, 0, p.sRz); eR.rotation.set(p.eR, 0, 0);
        hL.rotation.set(p.hLx, 0, p.hLz); kL.rotation.set(p.kL, 0, 0); hR.rotation.set(p.hRx, 0, p.hRz); kR.rotation.set(p.kR, 0, 0);
        if (f.modell) driv();
      };
      f.kladIn = m => {
        const del = V.klonaSkelett(m.scen), ben = {}, egna = [];
        f.kant = new T.Color(0, 0, 0);
        const kant = { value: f.kant };
        del.traverse(x => {
          if (x.isBone) ben[x.name] = x;
          if (!x.isMesh) return;
          x.material = Array.isArray(x.material) ? x.material.map(mm => kantMaterial(mm, kant)) : kantMaterial(x.material, kant);
          for (const mm of [].concat(x.material)) { mm.userData.alfa = mm.alphaTest; egna.push(mm); }
          x.castShadow = true; x.receiveShadow = false; x.frustumCulled = false;
        });
        del.scale.setScalar(m.skala);
        // Knutna nävar: fingrarna böjs in kring sin egen tvärled en gång (poserna styr inte fingrarna).
        const bojning = new T.Quaternion(), tvar = new T.Vector3(1, 0, 0);
        for (const [n, b] of Object.entries(ben)) {
          const fm = /^(index|middle|ring|pinky)_0([123])_/.exec(n), tm = /^thumb_0([23])_/.exec(n);
          if (fm) b.quaternion.multiply(bojning.setFromAxisAngle(tvar, [1.3, 1.45, 1.1][fm[2] - 1]));
          else if (tm) b.quaternion.multiply(bojning.setFromAxisAngle(tvar, 0.55));
        }
        // Dockan blir osynlig men står kvar som styrleder.
        root.traverse(x => { if (x.isMesh) x.visible = false; });
        root.add(del);
        f.modell = { del, ben, vrid: m.vrid, mats: egna };
        const a = f.opac; f.opac = -1; f.genomskinlig(a);
        driv();
      };
      f.genomskinlig = a => {
        if (Math.abs(a - f.opac) < 0.002) return;
        f.opac = a;
        for (const m of mats) { if (m === flack.material) continue; m.transparent = a < 0.999; m.opacity = a; m.depthWrite = a > 0.5; }
        if (f.modell) for (const m of f.modell.mats) { m.transparent = a < 0.999; m.opacity = a; m.depthWrite = a > 0.5; m.alphaTest = a < 0.999 ? Math.min(m.userData.alfa, 0.05) : m.userData.alfa; }
        f.flack.material.opacity = 0.42 * a;
      };
      f.slapp = () => { vantar.delete(f); for (const m of mats) m.dispose(); if (f.modell) for (const m of f.modell.mats) m.dispose(); };
      f.satt(f.pose);
      if (MODELL[f.nyckel]) f.kladIn(MODELL[f.nyckel]); else vantar.add(f);
      return f;
    }

    const hjalte = figur({ hjalte: true, accent: 0xf2d39a, skala: 1.0 });
    scene.add(hjalte.root); scene.add(hjalte.flack);
    // Hjältens liv som en tunn guldbåge på golvet runt fötterna. Bågen byggs om bara när livet ändras.
    const livMat = halla(new T.MeshBasicMaterial({ color: new T.Color(0xe7c27a).multiplyScalar(1.5), transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
    const livSpar = new T.Mesh(halla(new T.RingGeometry(0.74, 0.755, 96)), halla(new T.MeshBasicMaterial({ color: 0xd9e0ef, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false })));
    livSpar.rotation.x = -Math.PI / 2; scene.add(livSpar);
    let livBage = null, livAndel = -1;
    const satLiv = andel => {
      if (Math.abs(andel - livAndel) < 1e-4) return;
      livAndel = andel;
      if (livBage) { scene.remove(livBage); livBage.geometry.dispose(); livBage = null; }
      if (andel <= 0) return;
      livBage = new T.Mesh(new T.RingGeometry(0.72, 0.775, 96, 1, Math.PI / 2, Math.PI * 2 * andel), livMat);
      livBage.rotation.x = -Math.PI / 2; scene.add(livBage);
    };

    const FIG = new Map();   // utmanarens id → figur
    const figurFor = u => {
      let f = FIG.get(u.id);
      if (!f) {
        const N = M.NIVAER[u.niva];
        f = figur({ hjalte: false, niva: u.niva, id: u.id, accent: FARG[u.niva], skala: N.storlek * 0.92 });
        f.id = u.id;
        scene.add(f.root); scene.add(f.flack);
        FIG.set(u.id, f);
      }
      return f;
    };
    const slappFigur = f => { scene.remove(f.root); scene.remove(f.flack); f.slapp(); FIG.delete(f.id); };

    // ---------- effekterna ----------
    // Partiklar: en enda Points med plats för 1 400 gnistor, var och en med färg, storlek och livslängd.
    const PMAX = 1400, ppos = new Float32Array(PMAX * 3), pfarg = new Float32Array(PMAX * 3), pstor = new Float32Array(PMAX), palfa = new Float32Array(PMAX);
    const pdata = Array.from({ length: PMAX }, () => ({ liv: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, s: 0, r: 1, gr: 1, b: 1 }));
    const pgeo = halla(new T.BufferGeometry());
    pgeo.setAttribute('position', new T.BufferAttribute(ppos, 3)); pgeo.setAttribute('farg', new T.BufferAttribute(pfarg, 3));
    pgeo.setAttribute('stor', new T.BufferAttribute(pstor, 1)); pgeo.setAttribute('alfa', new T.BufferAttribute(palfa, 1));
    const pmat = halla(new T.ShaderMaterial({
      uniforms: { karta: { value: glod }, skala: { value: 300 } },
      vertexShader: 'attribute vec3 farg; attribute float stor; attribute float alfa; varying vec3 vF; varying float vA; uniform float skala; void main(){ vF=farg; vA=alfa; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=stor*skala/-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D karta; varying vec3 vF; varying float vA; void main(){ vec4 t=texture2D(karta, gl_PointCoord); gl_FragColor=vec4(vF*t.rgb*1.6, t.a*vA); }',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    }));
    const partiklar = new T.Points(pgeo, pmat); partiklar.frustumCulled = false; scene.add(partiklar);
    let pNasta = 0;
    // Damm i luften: långsamma, nästan osynliga korn i ljuskäglan.
    const DAMM = 90;
    const gnista = (x, y, z, vx, vy, vz, liv, stor, farg, g) => {
      const i = pNasta; pNasta = (pNasta + 1) % (PMAX - DAMM);
      const p = pdata[i];
      Object.assign(p, { liv, max: liv, vx, vy, vz, g: g == null ? -6 : g, s: stor, r: farg.r, gr: farg.g, b: farg.b });
      ppos[i * 3] = x; ppos[i * 3 + 1] = y; ppos[i * 3 + 2] = z;
    };
    {
      let a = S.fro('arenan-damm');
      const r = () => { a = (Math.imul(a ^ (a >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return a / 4294967296; };
      for (let n = 0; n < DAMM; n++) {
        const i = PMAX - DAMM + n, v = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
        Object.assign(pdata[i], { liv: 1e9, max: 1e9, vx: (r() - 0.5) * 0.08, vy: 0.03 + r() * 0.05, vz: (r() - 0.5) * 0.08, g: 0, s: 0.05 + r() * 0.05, r: 0.8, gr: 0.82, b: 0.9, damm: 1 });
        ppos[i * 3] = Math.sin(v) * d; ppos[i * 3 + 1] = r() * 5; ppos[i * 3 + 2] = Math.cos(v) * d;
      }
    }
    // Ringar och ljuspelare: en liten pool, återanvänds.
    const ringGeo = halla(new T.RingGeometry(0.9, 1, 96)), pelGeo = halla(new T.CylinderGeometry(1, 1, 1, 40, 1, true));
    const pelTextur = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0.9)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return halla(t); })();
    const FORMER = [];
    const form = (typ, x, z, farg, varar, stor) => {
      let f = FORMER.find(q => q.liv <= 0 && q.typ === typ);
      if (!f) {
        if (FORMER.length > 40) return;
        const mat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide, map: typ === 'pelare' ? pelTextur : null });
        const m = new T.Mesh(typ === 'pelare' ? pelGeo : ringGeo, mat);
        if (typ === 'ring') m.rotation.x = -Math.PI / 2;
        scene.add(m);
        f = { typ, m, liv: 0 };
        FORMER.push(f);
      }
      f.m.material.color.copy(farg).multiplyScalar(1.4);
      f.liv = varar; f.max = varar; f.stor = stor; f.m.position.set(x, typ === 'pelare' ? 0 : 0.02, z); f.m.visible = true;
    };
    const FX_FARG = { traff: new T.Color(0xfff1d6), traffStor: new T.Color(0xffe2b0), hjalteTraff: new T.Color(0xe87c6a), lak: new T.Color(0xbfe8b6), res: new T.Color(0xf2d39a), fall: new T.Color(0xe7c27a), stot: new T.Color(0xe0805f), block: new T.Color(0xdbe6ff) };
    const nivaFarg = FARG.map(f => f && new T.Color(f));
    let slumpA = 1;
    const sl = () => { slumpA = (Math.imul(slumpA ^ (slumpA >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return slumpA / 4294967296; };
    function utlos(e, punkt) {
      slumpA = S.fro(e.s + e.typ + e.x.toFixed(2)) || 1;
      const x = punkt ? punkt.x : e.x, z = punkt ? punkt.z : e.z, y = punkt ? punkt.y : 1.15, f = FX_FARG[e.typ] || nivaFarg[e.v] || FX_FARG.traff;
      if ((e.typ === 'traffStor' || e.typ === 'stot' || (e.typ === 'hjalteTraff' && e.r >= 1.38)) && KAM.skak <= 0) KAM.skak = 0.16;
      const PULS = { traffStor: [0.3, 5], dod: [0.35, 4], port: [0.35, 3], stot: [0.8, 6], fall: [0.9, 5], res: [0.8, 4], lak: [0.4, 3] }[e.typ];
      if (PULS && PULSER.length < 24) PULSER.push({ x, z, t: senastTid, farg: f, styrka: PULS[0], fart: PULS[1] });
      const spray = (n, y, fart, liv, stor, farg, upp, g) => { for (let i = 0; i < n; i++) { const v = sl() * Math.PI * 2, h = sl() * fart; gnista(x, y, z, Math.sin(v) * h, (upp || 0.5) * fart * (0.4 + sl()), Math.cos(v) * h, liv * (0.6 + sl() * 0.6), stor * (0.6 + sl() * 0.8), farg, g); } };
      // En blixt i kontaktpunkten: en enda kort, stor gnista utan fart.
      const blixt = (stor, liv) => gnista(x, y, z, 0, 0, 0, liv, stor, f, 0);
      if (e.typ === 'traff') { blixt(0.42, 0.07); spray(9, y, 2.0, 0.2, 0.1, f); }
      else if (e.typ === 'traffStor') { blixt(0.6, 0.09); spray(14, y, 2.6, 0.26, 0.12, f); }
      else if (e.typ === 'block') { gnista(x, 1.4, z, 0, 0, 0, 0.08, 0.38, f, 0); for (let i = 0; i < 8; i++) gnista(x, 1.4, z, (sl() - 0.5) * 2.4, sl() * 1.2, (sl() - 0.5) * 2.4, 0.18, 0.08, f, -4); }
      else if (e.typ === 'hjalteTraff') { spray(8 + e.r * 4, 1.25, 2.2, 0.3, 0.12, f); }
      // Döden: ett kort stänk i nivåns färg som faller till golvet (inte ett moln som svävar kvar), och en låg ring.
      else if (e.typ === 'dod') { spray(8 + e.r * 4, 0.9 * e.r, 1.6, 0.5, 0.11, f, 0.9, -5); form('ring', x, z, f, 0.4, 0.8 * e.r); }
      else if (e.typ === 'port') { form('pelare', x, z, f, 1.1, 0.55 * e.r); form('ring', x, z, f, 0.9, 1.2 * e.r); spray(18, 0.1, 0.8, 0.9, 0.14, f, 2.4, 0.4); }
      else if (e.typ === 'stot') { form('ring', x, z, f, 0.8, 3.2); spray(40, 0.1, 4, 0.6, 0.2, f, 0.35, -3); }
      else if (e.typ === 'lak') { for (let i = 0; i < 24 * Math.max(1, e.r); i++) { const v = sl() * Math.PI * 2, d = 0.3 + sl() * 0.5; gnista(x + Math.sin(v) * d, sl() * 0.4, z + Math.cos(v) * d, 0, 0.9 + sl() * 0.8, 0, 1.2, 0.14, f, 0.2); } form('ring', x, z, f, 0.9, 1.1); }
      else if (e.typ === 'fall') { form('ring', x, z, f, 1.4, 3.6); spray(40, 0.2, 2.2, 1.2, 0.18, f, 0.6, -1); }
      else if (e.typ === 'res') { form('pelare', x, z, f, 1.6, 0.8); form('ring', x, z, f, 1.2, 2); spray(50, 0.1, 0.9, 1.5, 0.16, f, 2.6, 0.3); }
    }
    // Var slagets kontakt sitter: främre handen i jabben, bakre i raka slaget, vristen i sparken.
    const lemPunkt = namn => (namn === 'jabb' ? hjalte.eL : namn === 'rak' ? hjalte.eR : hjalte.kR).localToWorld(lem.set(0, namn === 'spark' ? -0.47 : -0.3, namn === 'spark' ? 0.05 : 0.01));
    const sedda = new Set();
    const sedda_ordning = [];

    // ---------- efterbehandling: mjuk glöd på det som lyser ----------
    const mal = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    const komp = new V.EffectComposer(renderer, mal);
    komp.addPass(new V.RenderPass(scene, kamera));
    const bloom = new V.UnrealBloomPass(new T.Vector2(4, 4), 0.55, 0.55, 0.86);
    komp.addPass(bloom);
    komp.addPass(new V.OutputPass());

    let B = 4, Hh = 4;
    const kamMal = new T.Vector3(0, 0.9, 0), kamPos = new T.Vector3(), tmp = new T.Vector3(), lem = new T.Vector3();
    // Kamerans läge: vridning runt arenan (0 = söderifrån), avstånd, det låsta målet och en kort skakning.
    const KAM = { yaw: 0, avst: 6.4, lasId: -1, byt: 0, skak: 0, hx: 0, hz: 0, vx: 0, vz: 0, hot: 0, hotId: -1 };
    const vinkel = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    const daempa = (dt, fart) => 1 - Math.exp(-dt * fart);   // samma rörelse vid 30, 60 och 144 bilder per sekund
    function storlek(b, h) {
      B = b; Hh = h;
      renderer.setSize(b, h, false);
      komp.setSize(b, h);
      const pr = renderer.getPixelRatio();
      bloom.resolution.set(b * pr, h * pr);
      kamera.aspect = b / h;
      // Fast vertikalt synfält: 48° i stående format, 40° i liggande. Avståndet sätts i rita efter hur mycket som ska
      // synas i bredd.
      kamera.fov = kamera.aspect < 1 ? 48 : 40;
      kamera.updateProjectionMatrix();
      pmat.uniforms.skala.value = h * pr * 0.5 / Math.tan(kamera.fov * Math.PI / 360);
    }

    const proj = new T.Vector3();
    let senasteSteg = -1, senastTid = 0;
    function rita(vy, dt, vid) {
      const tid = (vid % 1e7) / 1000;
      senastTid = tid;
      // Kameran: en mjuk tredjepersonskamera i duellen. Den siktar 65 % mot hjälten och 35 % mot målet han slåss med,
      // står lågt (cirka 24° nedåt) snett bakom hjälten så att båda syns, och har hjälten en bit under bildens mitt.
      // Målet hålls genom hela slagserien. När fler utmanare kommer nära backar den och vrider sig mot översikten,
      // och går sedan gradvis tillbaka in. Alla rörelser dämpas exponentiellt mot tiden, inte mot bildrutorna.
      // Sista slaget som fäller den sista utmanaren gör hjälten segrande i samma steg. Rörelsen spelas ändå färdigt
      // (följd och återgång) innan han firar.
      let H = vy.hjalte;
      if (H.till === 'seger' && H.slag >= 0) {
        const Sx = M.SLAG[H.slag], kvar = (Sx.langd - Sx.traff) / M.HZ;
        if (H.t < kvar) H = Object.assign({}, H, { till: 'slag', t: H.t + Sx.traff / M.HZ, start: H.start - Sx.traff });
        else H = Object.assign({}, H, { t: H.t - kvar });
      }
      const hx = H.x, hz = H.z;
      const iStrid = u => u.till !== 'in' && u.till !== 'dod' && u.till !== 'bort' && u.till !== 'jubel';
      let mal = vy.utmanare.find(u => u.id === KAM.lasId && iStrid(u) && Math.hypot(u.x - hx, u.z - hz) < 4) || null;
      const modellMal = vy.utmanare.find(u => u.id === H.mal && iStrid(u));
      if (modellMal && modellMal !== mal) {
        KAM.byt += dt;
        const iSerie = H.till === 'slag' || H.slagNr > 0;
        if (!mal || (!iSerie && KAM.byt > 0.35) || Math.hypot(mal.x - hx, mal.z - hz) > 2.4) { mal = modellMal; KAM.byt = 0; }
      } else KAM.byt = 0;
      KAM.lasId = mal ? mal.id : -1;
      // Hjältens fart (utjämnad): siktet ligger lite före honom när han förflyttar sig, så att kameran inte släpar.
      if (dt > 0) { const fk = daempa(dt, 6); KAM.vx += ((hx - KAM.hx) / dt - KAM.vx) * fk; KAM.vz += ((hz - KAM.hz) / dt - KAM.vz) * fk; }
      KAM.hx = hx; KAM.hz = hz;
      const fore = Math.min(1, Math.hypot(KAM.vx, KAM.vz) * 0.3) / (Math.hypot(KAM.vx, KAM.vz) * 0.3 || 1);
      // Ett slag på väg mot hjälten: den närmaste utmanaren som laddar intill honom. Kameran vrider sig då ut åt sidan
      // under laddningen (en Krigare laddar 0,6 s), så att garden syns framifrån-sidan när slaget kommer, och siktar
      // mitt emellan de två.
      let hot = null;
      for (const u of vy.utmanare) if (u.till === 'laddar' && Math.hypot(u.x - hx, u.z - hz) < 2.6 && (!hot || Math.hypot(u.x - hx, u.z - hz) < Math.hypot(hot.x - hx, hot.z - hz))) hot = u;
      if (hot || H.till === 'block') KAM.hot = Math.min(1, (KAM.hot || 0) + dt / 0.25); else KAM.hot = Math.max(0, (KAM.hot || 0) - dt / 0.6);
      if (hot) KAM.hotId = hot.id;
      const hotU = hot || vy.utmanare.find(u => u.id === KAM.hotId && iStrid(u)) || null, hv = hotU ? KAM.hot : 0;
      // Trängseln: hur många fler än målet som slåss inom 3 m (tre eller fler = full trängsel).
      const trangsel = Math.min(1, vy.utmanare.filter(u => u !== mal && iStrid(u) && Math.hypot(u.x - hx, u.z - hz) <= 3).length / 3);
      const andel = 0.35 + 0.15 * hv, sikt = hotU && hv > 0 ? hotU : mal;
      let ax = (sikt ? hx * (1 - andel) + sikt.x * andel : hx) + KAM.vx * 0.3 * fore, az = (sikt ? hz * (1 - andel) + sikt.z * andel : hz) + KAM.vz * 0.3 * fore;
      // I trängsel flyttas siktet mot mitten av gruppen runt hjälten (lådan kring alla inom 3 m), så att kameran kan
      // stå närmare och ändå få med dem på båda sidor.
      if (trangsel > 0) {
        let x0 = hx, x1 = hx, z0 = hz, z1 = hz;
        for (const u of vy.utmanare) if (iStrid(u) && Math.hypot(u.x - hx, u.z - hz) <= 3) { x0 = Math.min(x0, u.x); x1 = Math.max(x1, u.x); z0 = Math.min(z0, u.z); z1 = Math.max(z1, u.z); }
        const v = trangsel * (1 - 0.5 * hv);
        ax += ((x0 + x1) / 2 - ax) * v; az += ((z0 + z1) / 2 - az) * v;
      }
      // Avståndet: det kortaste där alla som slåss intill hjälten (inom 3 m) ryms i bild med marginal, räknat i
      // kamerans egen ram med dess vridning och lutning: varje figur som fötter och huvud, med kroppens bredd åt
      // sidorna. En figur på kamerans sida om hjälten hamnar annars under bildkanten fast den är nära i meter. Aldrig
      // närmare än duellens 5 m, aldrig längre än 11 m.
      const tanH = Math.tan(kamera.fov * Math.PI / 360) * kamera.aspect, tanV = Math.tan(kamera.fov * Math.PI / 360), marg = 0.86;
      const lut0 = 0.4 + 0.14 * Math.max(0, Math.min(1, (KAM.avst - 5.0) / 5.5)), cl = Math.cos(lut0), slt = Math.sin(lut0);
      const fx = -Math.sin(KAM.yaw), fz = -Math.cos(KAM.yaw), rx = -fz, rz = fx;   // framåt (bort från kameran) och höger i golvplanet
      let avstMal = 5.0;
      const rym = (px, pz, r, hojd) => {
        const dx = px - ax, dz = pz - az, lat = Math.abs(dx * rx + dz * rz) + r, dep = dx * fx + dz * fz;
        for (const h of [0.05 - 1.15, hojd - 1.15]) {
          const yv = Math.abs(h * cl + dep * slt) + 0.1;
          avstMal = Math.max(avstMal, lat / (tanH * marg) - dep * cl + h * slt, yv / (tanV * marg) - dep * cl + h * slt);
        }
      };
      rym(hx, hz, 0.45, 1.85);
      for (const u of vy.utmanare) {
        if (!iStrid(u) || (u !== mal && u !== sikt && Math.hypot(u.x - hx, u.z - hz) > 3)) continue;
        const st = M.NIVAER[u.niva].storlek;
        rym(u.x, u.z, 0.45 * st, 1.85 * st);
      }
      avstMal = Math.min(11, avstMal);
      KAM.avst += (avstMal - KAM.avst) * daempa(dt, avstMal > KAM.avst ? 4 : 0.7);
      kamMal.x += (ax - kamMal.x) * daempa(dt, 4); kamMal.z += (az - kamMal.z) * daempa(dt, 4);
      // Vridningen: snett bakom hjälten, bort från målet (axeln ± 35°, den sida som ligger närmast), högst 63° från
      // söder. I trängsel en bit tillbaka mot söder.
      // När ett slag är på väg mot honom vrids kameran ut till nästan rakt från sidan (±85° från axeln), så att
      // anfallaren och garden syns i profil framifrån i stället för hjältens rygg.
      let yawMal = 0;
      const axelMot = sikt || mal;
      if (axelMot) {
        const hvt = hv * (1 - 0.7 * trangsel), ut = 0.62 + (1.48 - 0.62) * hvt, grans = 1.1 + 0.5 * hvt;
        const axel = Math.atan2(hx - axelMot.x, hz - axelMot.z), a1 = vinkel(axel + ut), a2 = vinkel(axel - ut);
        yawMal = Math.max(-grans, Math.min(grans, Math.abs(vinkel(a1 - KAM.yaw)) < Math.abs(vinkel(a2 - KAM.yaw)) ? a1 : a2));
      }
      KAM.yaw += vinkel(yawMal * (1 - 0.6 * trangsel * (1 - hv)) - KAM.yaw) * daempa(dt, 0.9 + 2.6 * hv);
      // Lutningen: 23° i duellen (5 m), upp mot 31° på 10,5 m där trängseln behöver överblick.
      const lut = 0.4 + 0.14 * Math.max(0, Math.min(1, (KAM.avst - 5.0) / 5.5)), titta = 1.15, d = KAM.avst;
      kamPos.set(kamMal.x + Math.sin(KAM.yaw) * Math.cos(lut) * d, titta + Math.sin(lut) * d, kamMal.z + Math.cos(KAM.yaw) * Math.cos(lut) * d);
      // En kraftig träff ger en enda kort, liten skakning.
      if (KAM.skak > 0) { const a = 0.03 * Math.pow(KAM.skak / 0.16, 2); kamPos.x += Math.sin(tid * 91) * a; kamPos.y += Math.cos(tid * 77) * a * 0.6; KAM.skak = Math.max(0, KAM.skak - dt); }
      kamera.position.copy(kamPos); kamera.lookAt(kamMal.x, titta, kamMal.z);
      // Pelarna mellan kameran och striden tonas bort, så att de aldrig skymmer figurerna.
      for (const p of PELARE) {
        const d = Math.hypot(p.x - kamPos.x, p.z - kamPos.z), a = Math.max(0, Math.min(1, (d - Math.hypot(kamMal.x - kamPos.x, kamMal.z - kamPos.z) * 0.8) / 1.2));
        p.stolpe.visible = p.lampa.visible = a > 0.02;
        p.stolpe.material.opacity = p.lampa.material.opacity = a;
      }
      kagla.position.set(hx * 0.6, 10, hz * 0.6 + 1.5); kagla.target.position.set(hx, 0, hz);

      // Hjälten. Kampen räknar räckvidd mellan kropparnas mitt, så här tar hjälten ett synligt steg mot den han slår,
      // lagom långt för att näven (eller foten) ska nå kroppen i kontaktögonblicket, och kliver sedan tillbaka.
      // Steget bärs av främre foten på vägen in och av bakre foten på vägen ut. I rundsparken glider han in före
      // sparken och stödfoten står sedan kvar på samma punkt på golvet tills sparkfoten är nere igen.
      let ux = 0, uz = 0, lyftF = 0, lyftB = 0;
      const S0 = H.till === 'slag' ? M.SLAG[H.slag] || M.SLAG[0] : null, tr = S0 ? S0.traff / M.HZ : 0, slT = S0 ? S0.langd / M.HZ : 0;
      if (S0) {
        const vx = Math.sin(H.rikt), vz = Math.cos(H.rikt);
        let bast = null, bd = 1e9;
        for (const u of vy.utmanare) {
          if (u.till === 'in' || u.till === 'dod' || u.till === 'bort') continue;
          const dx = u.x - hx, dz = u.z - hz, dd = Math.hypot(dx, dz);
          if (dd < 2.6 && dx * vx + dz * vz > dd * 0.5 && dd < bd) { bd = dd; bast = u; }
        }
        if (bast) {
          const spark = S0.namn === 'spark', rack = spark ? 0.95 : 0.66, langd = Math.max(0, Math.min(0.55, bd - 0.2 * M.NIVAER[bast.niva].storlek - rack));
          const t = H.t, sk = spark ? spann(t, 0, 0.08) * (1 - spann(t, tr + 0.2, slT)) : utIn(t / tr) * (1 - spann(t, tr + 0.06, slT));
          ux = (bast.x - hx) / bd * langd * sk; uz = (bast.z - hz) / bd * langd * sk;
          if (!spark) {
            lyftF = Math.sin(Math.PI * Math.min(1, t / tr)) * langd / 0.55;
            lyftB = t > tr + 0.06 ? Math.sin(Math.PI * spann(t, tr + 0.06, slT)) * langd / 0.55 : 0;
          }
        }
      }
      const k = 1 - Math.exp(-dt * (H.till === 'slag' ? 50 : H.till === 'block' ? 34 : 14));
      // Garden kommer upp på en tredjedels sekund när en utmanare som slåss är inom 5 m, och sjunker på en sekund när
      // arenan är tom igen.
      const hot5 = vy.utmanare.some(u => iStrid(u) && Math.hypot(u.x - hx, u.z - hz) < 5);
      hjalte.gard = hot5 ? Math.min(1, (hjalte.gard || 0) + dt / 0.3) : Math.max(0, (hjalte.gard || 0) - dt / 1.0);
      const mal0 = hjaltePose(H, !!mal && Math.hypot(mal.x - hx, mal.z - hz) < 2.4, ease(hjalte.gard));
      if (lyftF || lyftB) { mal0.kL += 0.55 * lyftF; mal0.hLx -= 0.25 * lyftF; mal0.kR += 0.5 * lyftB; mal0.hRx += 0.15 * lyftB; }
      for (const n of NYCKLAR) { const v = mal0[n] == null ? POSE0[n] : mal0[n]; hjalte.pose[n] += (v - hjalte.pose[n]) * k; }
      hjalte.satt(hjalte.pose);
      hjalte.root.position.set(hx + ux, hjalte.root.position.y, hz + uz); hjalte.root.rotation.y = H.rikt + hjalte.pose.vr;
      if (S0 && S0.namn === 'spark' && H.t >= 0.07 && H.t <= tr + 0.2) {
        hjalte.root.updateMatrixWorld(true);
        const fot = hjalte.kL.localToWorld(tmp.set(0, -0.45, 0)), nyckel = H.start;
        if (!hjalte.las || hjalte.las.n !== nyckel) hjalte.las = { n: nyckel, x: fot.x, z: fot.z };
        hjalte.lasD.set(hjalte.las.x - fot.x, 0, hjalte.las.z - fot.z);
      } else hjalte.lasD.multiplyScalar(1 - daempa(dt, 14));
      hjalte.root.position.x += hjalte.lasD.x; hjalte.root.position.z += hjalte.lasD.z;
      hjalte.flack.position.set(hjalte.root.position.x, 0.008, hjalte.root.position.z);
      hjalte.root.updateMatrixWorld(true);
      // Träffad: en kort rodnad i kroppen.
      const rod = vy.hjalte.traffad >= 0 ? Math.max(0, 1 - vy.hjalte.traffad / 0.25) : 0, gard = H.till === 'block' ? Math.max(0, 1 - H.t / 0.18) : 0;
      hjalte.kropp.emissive.setRGB(0.55 * rod, 0.12 * rod, 0.08 * rod);
      if (hjalte.kant) hjalte.kant.setRGB(0.16 + 0.9 * rod + 0.5 * gard, 0.12 + 0.12 * rod + 0.6 * gard, 0.06 + 0.08 * rod + 0.8 * gard);
      livSpar.position.set(hx, 0.01, hz);
      satLiv(vy.hjalte.till === 'fall' ? 0 : Math.max(0, Math.min(1, vy.hjalte.hp / vy.maxHp)));
      if (livBage) livBage.position.set(hx, 0.012, hz);

      // Utmanarna.
      const synliga = new Set();
      for (const u of vy.utmanare) {
        const f = figurFor(u);
        synliga.add(u.id);
        const kk = 1 - Math.exp(-dt * (u.till === 'aterhamt' || u.till === 'traff' || u.ryckt < 0.3 ? 26 : 12));
        // Ett nytt ryck syns som att tiden sedan rycket börjar om från noll.
        const nyttRyck = u.ryckt < (f.sistaRyck == null ? 1e9 : f.sistaRyck);
        f.sistaRyck = u.ryckt;
        if ((u.till === 'traff' && f.sistaTill !== 'traff') || nyttRyck) {
          // Samma träffhändelse som skadan: slaget hjälten slår just nu avgör hur och åt vilket håll kroppen viker.
          f.reakt = H.till === 'slag' ? (M.SLAG[H.slag] || M.SLAG[0]).namn : 'rak';
          f.reaktX = Math.cos(H.rikt); f.reaktZ = -Math.sin(H.rikt);   // hjältens vänstra sida: dit sparken sveper
        }
        f.sistaTill = u.till;
        const p = utmanarePose(u, f.reakt);
        for (const n of NYCKLAR) { const v = p[n] == null ? POSE0[n] : p[n]; f.pose[n] += (v - f.pose[n]) * kk; }
        // Ur golvet: ingen utjämning, figuren ska stiga exakt med porten.
        if (u.till === 'in') f.pose.ly = p.ly;
        f.satt(f.pose);
        // Samma sak åt andra hållet: när utmanaren laddar backar den en aning, när slaget går tar den steget in mot
        // hjälten så att slaget når honom.
        let ox = 0, oz = 0;
        if (u.till === 'traff') {
          // Träffad: kroppen viker bakåt, bort från hjälten, och fjädrar tillbaka.
          const dx = u.x - hx, dz = u.z - hz, d = Math.hypot(dx, dz) || 1, steg = (1 - ease(u.t / 0.3)) * utIn(u.t / 0.05);
          const bak = f.reakt === 'jabb' ? 0.12 : f.reakt === 'spark' ? 0.18 : 0.24, sida = f.reakt === 'spark' ? 0.22 : 0;
          ox = (dx / d * bak + (f.reaktX || 0) * sida) * steg; oz = (dz / d * bak + (f.reaktZ || 0) * sida) * steg;
        } else if (u.till === 'aterhamt' || u.till === 'laddar') {
          const N = M.NIVAER[u.niva], dx = hx - u.x, dz = hz - u.z, d = Math.hypot(dx, dz) || 1;
          const steg = u.till === 'laddar' ? -0.12 * N.storlek * utIn(u.t / (N.laddning / M.HZ))
            : Math.max(0, Math.min(0.8 * N.storlek, d - 0.2 - 0.62 * N.storlek * 0.92)) * utIn(u.t / 0.1) * (1 - ease((u.t - 0.08) / 0.4));
          ox = dx / d * steg; oz = dz / d * steg;
        }
        f.root.position.x = u.x + ox; f.root.position.z = u.z + oz; f.root.rotation.y = u.rikt;
        f.flack.position.set(u.x + ox, 0.008, u.z + oz); f.flack.scale.setScalar(M.NIVAER[u.niva].storlek);
        const a = u.till === 'dod' ? 1 - ease((u.t - 0.75) / 0.7) : u.till === 'bort' ? 1 - ease(u.t / 0.9) : u.till === 'in' ? ease(u.t / 0.35) : 1;
        f.genomskinlig(a);
        // Laddar ett slag: accenten glöder upp, och vid döden flammar den en sista gång.
        const ladd = u.till === 'laddar' ? ease(u.t / (M.NIVAER[u.niva].laddning / M.HZ)) : 0, dod = u.till === 'dod' ? Math.max(0, 1 - u.t / 0.4) : 0;
        f.accent.color.copy(f.accentFarg).multiplyScalar(1.05 + 2.4 * ladd + 3 * dod);
        // Förvarningen syns bara på den som faktiskt laddar: kanten tänds upp mot slaget.
        if (f.kant) f.kant.copy(f.accentFarg).multiplyScalar(0.3 + 2.4 * ladd * ladd + 2.2 * dod);
      }
      for (const f of [...FIG.values()]) if (!synliga.has(f.id)) slappFigur(f);

      // Effekterna som hänt sedan förra bildrutan (och inte är äldre än en halv sekund — ingen eftersläpning efter en
      // omladdning). Varje effekt utlöses en gång, även om kampen spolats tillbaka och räknat om.
      if (vy.k) {
        for (const e of vy.fx) {
          if (e.s > vy.steg || vy.steg - e.s > 15) continue;
          const nyckel = e.s + '|' + e.typ + '|' + e.x.toFixed(3) + '|' + e.z.toFixed(3);
          if (sedda.has(nyckel)) continue;
          sedda.add(nyckel); sedda_ordning.push(nyckel);
          if (sedda_ordning.length > 300) sedda.delete(sedda_ordning.shift());
          utlos(e, (e.typ === 'traff' || e.typ === 'traffStor') && S0 ? lemPunkt(S0.namn) : null);
        }
        senasteSteg = vy.steg;
      }
      // Partiklarna.
      for (let i = 0; i < PMAX; i++) {
        const p = pdata[i];
        if (p.liv <= 0) { if (palfa[i]) { palfa[i] = 0; pstor[i] = 0; } continue; }
        if (p.damm) {
          ppos[i * 3] += p.vx * dt; ppos[i * 3 + 1] += p.vy * dt; ppos[i * 3 + 2] += p.vz * dt;
          if (ppos[i * 3 + 1] > 5) ppos[i * 3 + 1] = 0;
          palfa[i] = 0.16 * Math.min(1, ppos[i * 3 + 1]) * Math.min(1, 5 - ppos[i * 3 + 1]); pstor[i] = p.s * 0.6;
          pfarg[i * 3] = p.r; pfarg[i * 3 + 1] = p.gr; pfarg[i * 3 + 2] = p.b;
          continue;
        }
        p.liv -= dt; p.vy += p.g * dt; p.vx *= 0.97; p.vz *= 0.97;
        ppos[i * 3] += p.vx * dt; ppos[i * 3 + 1] = Math.max(0.02, ppos[i * 3 + 1] + p.vy * dt); ppos[i * 3 + 2] += p.vz * dt;
        const a = Math.max(0, p.liv / p.max);
        palfa[i] = a; pstor[i] = p.s * (0.5 + 0.5 * a);
        pfarg[i * 3] = p.r; pfarg[i * 3 + 1] = p.gr; pfarg[i * 3 + 2] = p.b;
      }
      pgeo.attributes.position.needsUpdate = true; pgeo.attributes.farg.needsUpdate = true; pgeo.attributes.stor.needsUpdate = true; pgeo.attributes.alfa.needsUpdate = true;
      for (const f of FORMER) {
        if (f.liv <= 0) { f.m.visible = false; continue; }
        f.liv -= dt;
        const g = 1 - Math.max(0, f.liv / f.max), a = Math.max(0, f.liv / f.max);
        if (f.typ === 'ring') { const r = f.stor * (0.2 + 0.8 * utIn(g)); f.m.scale.set(r, r, 1); f.m.material.opacity = a * 0.85; }
        else { f.m.scale.set(f.stor * (1 - 0.3 * g), 3.6, f.stor * (1 - 0.3 * g)); f.m.position.y = 1.8; f.m.material.opacity = Math.sin(Math.PI * Math.min(1, g * 1.4)) * 0.24; }
      }
      golvljus(tid, hx, hz);
      komp.render(dt);
    }
    // Skärmposition för en punkt i arenan (för namnskyltarna), i lådans pixlar. null bakom kameran.
    function skarm(x, y, z) {
      proj.set(x, y, z).project(kamera);
      if (proj.z > 1) return null;
      return [(proj.x + 1) / 2 * B, (1 - proj.y) / 2 * Hh];
    }
    function slapp() {
      stangd = true;
      for (const m of Object.values(MODELL)) kasta(m.scen);
      for (const f of [...FIG.values()]) slappFigur(f);
      hjalte.slapp();
      for (const f of FORMER) f.m.material.dispose();
      for (const x of att) { try { x.dispose(); } catch (_) {} }
      try { mal.dispose(); komp.dispose && komp.dispose(); } catch (_) {}
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (_) {}
    }
    return { rita, storlek, skarm, slapp, renderer, scene, kamera, komp, figur, hjalte, lemPunkt, get kam() { return KAM; }, get senasteSteg() { return senasteSteg; } };
  }

  // ======================================================================================== HUD
  function hudHtml() {
    return '<canvas class="ar-duk"></canvas><div class="ar-namnlager"></div>'
      + '<div class="ar-hud">'
      + '<div class="ar-topp"><div class="ar-rad1"><span class="ar-rubrik"></span><span class="ar-omgang"></span></div>'
      + '<div class="ar-rad2"><span class="ar-hnamn"></span><span class="ar-hp"></span></div><div class="ar-liv"></div>'
      + '<div class="ar-stat"></div><div class="ar-utrop"></div></div>'
      + '<div class="ar-mitt"></div>'
      + '<div class="ar-tavla"><div class="ar-nivaer"></div><div class="ar-regel"></div></div>'
      + '<div class="ar-laddar">Arenan laddas</div>'
      + '</div>';
  }
  const bildHtml = (bild, namn, klass) => bild
    ? `<img class="${klass}" src="${esc(bild)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${klass} ar-initial',textContent:${esc(JSON.stringify(Array.from(String(namn).replace(/^[@_.\s]+/, '') || '?')[0].toLocaleUpperCase('sv-SE')))}}))">`
    : `<span class="${klass} ar-initial">${esc(Array.from(String(namn).replace(/^[@_.\s]+/, '') || '?')[0].toLocaleUpperCase('sv-SE'))}</span>`;
  // Sätter bara det som ändrats: HUD:en skrivs i varje bildruta men rör DOM:en sällan.
  const satt = (el, nyckel, html) => { if (el && el.__v !== nyckel) { el.__v = nyckel; el.innerHTML = html; } };
  const sattText = (el, text) => { if (el && el.__v !== text) { el.__v = text; el.textContent = text; } };
  function ritaHud(sc, vy) {
    const q = c => sc.q[c] || (sc.q[c] = sc.el.querySelector(c));
    const i = vy.i, d = vy.s.deltagare;
    sattText(q('.ar-rubrik'), i.rubrik);
    sattText(q('.ar-omgang'), 'Omgång ' + vy.omgang);
    sattText(q('.ar-hnamn'), i.hjalte);
    const hp = vy.hjalte.till === 'fall' ? 0 : vy.hjalte.hp;
    sattText(q('.ar-hp'), hp + ' / ' + vy.maxHp);
    const segs = Math.min(60, vy.maxHp);
    satt(q('.ar-liv'), segs + '|' + hp + '|' + vy.maxHp, Array.from({ length: segs }, (_, n) => `<i${n < Math.ceil(hp / vy.maxHp * segs) ? ' class="pa"' : ''}></i>`).join(''));
    sattText(q('.ar-stat'), 'Besegrade ' + vy.besegrade + '  ·  Rekord ' + vy.rekord + (vy.ko ? '  ·  ' + vy.ko + ' i kön' : ''));
    // Utrop: en Jätte eller Titan kliver in.
    let utrop = '';
    if (vy.k) for (let n = vy.fx.length - 1; n >= 0; n--) {
      const e = vy.fx[n];
      if (e.typ !== 'port' || e.v < 3) continue;
      if (vy.steg - e.s > 2.6 * M.HZ) break;
      if (e.s <= vy.steg && d[e.d]) { utrop = `<b>${esc(d[e.d].namn)}</b> skickar en ${M.NIVAER[e.v].namn.toLowerCase()}`; break; }
    }
    satt(q('.ar-utrop'), utrop, utrop);
    q('.ar-utrop').classList.toggle('syns', !!utrop);
    // Mitten: hjälten föll (vinnaren), hjälten reser sig, eller en inbjudan när arenan väntar.
    let mitt = '', mittNyckel = '';
    const H = vy.hjalte;
    if (vy.fall && (H.till === 'fall' || H.till === 'res') && d[vy.fall.segrare]) {
      const v = d[vy.fall.segrare], N = M.NIVAER[vy.fall.niva];
      mittNyckel = 'fall|' + vy.fall.steg + '|' + (H.till === 'res' ? 1 : 0);
      const topp = vy.fall.topp.filter(x => d[x[0]]).map((x, n) => `<li><span>${n + 1}</span>${esc(d[x[0]].namn)}<em>${x[1]}</em></li>`).join('');
      mitt = `<div class="ar-kort ar-fall${H.till === 'res' ? ' ut' : ''}" style="--ar-a:${FARG[vy.fall.niva]}"><small>Hjälten föll · omgång ${vy.fall.omgang}</small>`
        + `${bildHtml(v.bild, v.namn, 'ar-medalj')}<strong>${esc(v.namn)}</strong><p>gav sista slaget som ${N.namn.toLowerCase()}</p>`
        + `<div class="ar-sammanfatt">${vy.fall.besegrade} besegrade i omgången</div>${topp ? `<small class="ar-skada">mest skada på hjälten</small><ol>${topp}</ol>` : ''}</div>`;
    } else if (!vy.k && !vy.besegrade && vy.omgang === 1 && !vy.s.senaste) {
      mittNyckel = 'vantar';
      mitt = '<div class="ar-kort ar-vantar"><small>Arenan väntar</small><strong>Utmana hjälten</strong><p>Varje gåva skickar in en utmanare</p></div>';
    }
    satt(q('.ar-mitt'), mittNyckel, mitt);
    // Tavlan: vilken gåva som ger vilken utmanare.
    const tavla = q('.ar-tavla');
    tavla.style.display = i.tavla ? '' : 'none';
    if (i.tavla) {
      satt(q('.ar-nivaer'), 'n', [1, 2, 3, 4].map(n => `<div class="ar-niva" style="--ar-a:${FARG[n]}"><img src="${GAVOBILD[n]}" alt=""><b>${M.NIVAER[n].namn}</b><span>${n === 1 ? 'från 1' : 'från ' + tusen(M.GRANSER[n - 2])}</span></div>`).join(''));
      const regler = [];
      if (i.likes) regler.push('var ' + tusen(i.likes) + ':e like');
      if (i.folj) regler.push('varje nytt följ');
      const rad = (regler.length ? regler.join(' och ').replace(/^./, c => c.toUpperCase()) + ': en löpare' : '') + (i.dela ? (regler.length ? '  ·  ' : '') + 'En delning: +1 liv' : '');
      sattText(q('.ar-regel'), rad);
    }
    // Namnskyltar över utmanarna.
    const lager = q('.ar-namnlager');
    const g = sc.g;
    const fore = lager.__skyltar || (lager.__skyltar = new Map());
    const nu = new Set();
    if (g) for (const u of vy.utmanare) {
      const del = d[u.d];
      if (!del || u.till === 'bort') continue;
      const N = M.NIVAER[u.niva], p = g.skarm(u.x, (u.till === 'in' ? 0 : 1.95) * N.storlek + 0.28, u.z);
      if (!p) continue;
      nu.add(u.id);
      let el = fore.get(u.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'ar-skylt';
        el.style.setProperty('--ar-a', FARG[u.niva]);
        el.innerHTML = bildHtml(del.bild, del.namn, 'ar-pb') + `<span>${esc(del.namn)}</span>`;
        lager.append(el); fore.set(u.id, el);
      }
      const a = u.till === 'dod' ? Math.max(0, 1 - u.t / 0.6) : u.till === 'in' ? Math.min(1, u.t / 0.4) : u.anfall || u.niva >= 3 ? 1 : 0.62;
      el.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`;
      el.style.opacity = a.toFixed(2);
    }
    for (const [id, el] of fore) if (!nu.has(id)) { el.remove(); fore.delete(id); }
  }

  // ======================================================================================== scenen i widgeten
  let STILLA = false;
  const AFFISCH = 'assets/arenan/affisch.webp';
  function byggScen(sc, id) {
    sc.q = {};
    sc.el.classList.add('ar-scen');
    sc.el.innerHTML = hudHtml();
    sc.rita = (nu, dt) => {
      const w = hitta(id);
      if (!w || STILLA) return;
      const vy = vyFor(w, nu);
      if (sc.g) sc.g.rita(vy, dt || 1 / 60, nu);
      ritaHud(sc, vy);
    };
    sc.storlek = (b, h) => {
      sc.el.style.setProperty('--ar-s', (b / BAS_B).toFixed(4));
      if (sc.g) sc.g.storlek(b, h);
    };
    sc.slapp = () => { if (sc.g) sc.g.slapp(); sc.g = null; };
    S.laddaThree().then(V => {
      if (!SCENER_LEVER(sc)) return;
      const duk = sc.el.querySelector('.ar-duk');
      duk.addEventListener('webglcontextlost', e => { e.preventDefault(); if (sc.g) { try { sc.g.slapp(); } catch (_) {} sc.g = null; } }, false);
      duk.addEventListener('webglcontextrestored', () => { try { sc.g = bygg3d(V, sc, id); if (sc.b) sc.g.storlek(sc.b, sc.h); } catch (err) { console.error('[Arenan]', err); } }, false);
      sc.g = bygg3d(V, sc, id);
      if (sc.b) sc.g.storlek(sc.b, sc.h);
      sc.el.classList.add('ar-klar');
      S.starta();
    }).catch(err => {
      console.error('[Arenan] three.js kunde inte laddas', err);
      const l = sc.el.querySelector('.ar-laddar'); if (l) l.textContent = 'Arenan kunde inte laddas';
    });
  }
  const SCENER_LEVER = sc => S._scener.get(sc.id) === sc;

  // ---------- render ----------
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    if (OVERLAY && w.hidden) return '';
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const b = Math.round(klamp(w.width, 200, 1080, BAS_B)), h = Math.round(b * FORHALLANDE);
    const dold = !!w.hidden;
    if (!dold && !STILLA) S.scen(w.id, TYP, sc => byggScen(sc, String(w.id)));
    return `<div class="widget vyra-arenan${valt ? ' selected' : ''}${dold ? ' widget-hidden' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;width:${b}px;height:${h}px;z-index:${Number(w.layer) || 1}${dold ? ';display:none' : ''}">`
      + (dold ? '' : `<div class="vs-vard" data-vs="${esc(w.id)}">${STILLA ? `<img class="ar-affisch" src="${AFFISCH}" alt="Arenan">` : ''}</div>`)
      + (valt ? '<span class="resize-handle">↘</span>' : '') + '</div>';
  };

  // ---------- livehändelserna ----------
  // Bara vyra-live-event: live-client.js skickar också varje händelse genom routeLiveBattleEvent, och lyssnade vi på
  // båda räknades allt två gånger (PROJECT_STATE, checkpoint 58).
  window.addEventListener('vyra-live-event', ev => {
    const e = ev && ev.detail;
    if (!e || !S.farsk(e)) return;
    for (const w of widgetar()) if (!w.hidden) { try { hantera(w, e, S.serverNu()); } catch (err) { console.warn('[Arenan]', err); } }
    S.starta();
  });

  // ---------- testet i studion ----------
  const TESTARE = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Liam', 'Saga', 'Hugo', 'Wilma', 'Leo', 'Freja', 'Oscar'];
  const TESTER = new Map();
  function stoppaTest(w) { const t = TESTER.get(String(w.id)); if (t) { t.forEach(clearTimeout); TESTER.delete(String(w.id)); } }
  // En hel omgång på en halv minut: rosor, några Finger Heart, två Hand Heart, en Galaxy, likes och en delning.
  function testa(w) {
    stoppaTest(w);
    const id = String(w.id), s = lage(w), tider = [];
    const sparat = { start: s.start, senaste: s.senaste, totalt: s.totalt };
    LAGE.set(id, Object.assign(tomt(), { test: true, start: sparat.start ? Object.assign({}, sparat.start, { hp: inst(w).liv, maxHp: inst(w).liv }) : null }));
    KAMP.delete(id);
    const skicka = (ms, e) => tider.push(setTimeout(() => { try { hantera(w, Object.assign({ at: S.serverNu() }, e), S.serverNu()); } catch (_) {} S.starta(); }, ms));
    const vem = n => ({ userId: 'test-' + n, username: 'test' + n, nickname: TESTARE[n % TESTARE.length] });
    const gava = (ms, n, giftName, pris, antal) => skicka(ms, Object.assign({ type: 'gift', giftName, diamonds: pris * antal, count: antal }, vem(n)));
    gava(200, 0, 'Rose', 1, 1); gava(900, 1, 'Rose', 1, 3); gava(1800, 2, 'Rose', 1, 2);
    gava(3200, 3, 'Finger Heart', 5, 2); gava(4600, 4, 'Rose', 1, 4);
    for (let n = 0; n < 10; n++) skicka(2500 + n * 700, Object.assign({ type: 'like', count: 15 }, vem(5 + (n % 3))));
    gava(7000, 5, 'Finger Heart', 5, 3); gava(9500, 6, 'Hand Heart', 100, 1);
    skicka(11000, Object.assign({ type: 'share' }, vem(7)));
    gava(12500, 8, 'Hand Heart', 100, 1); gava(15000, 9, 'Galaxy', 1000, 1); gava(17500, 10, 'Finger Heart', 5, 4);
    TESTER.set(id, tider);
    S.starta();
  }
  function nollstall(w) {
    stoppaTest(w);
    const id = String(w.id);
    LAGE.set(id, tomt()); KAMP.delete(id);
    try { localStorage.removeItem(LAGRING + id); } catch (_) {}
    S.starta();
  }

  // ---------- panelen ----------
  const ritaOm = () => { try { if (typeof render === 'function') render(); } catch (_) {} };
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const i = inst(w);
    const kryss = (id, pa, text) => `<label><input id="${id}" type="checkbox"${pa ? ' checked' : ''}> ${text}</label>`;
    return `<h3>ARENAN</h3><div class="template-badge">GÅVOR SKICKAR UTMANARE · LIVE</div><div hidden><input id="pt" value="Arenan"><input id="pv" value=""></div>`
      + `<div class="property-group ar-hjalp"><h4>SÅ FUNKAR DET</h4><div id="arBlockHjalp" class="ar-hjalp"><small class="pk-under">Så funkar det</small><ol>`
      + `<li>Din hjälte står i arenan och slåss av sig själv.</li>`
      + `<li>Varje gåva skickar in utmanare, en per gåva i serien. Gåvans värde avgör sorten: <b>Löpare</b> (från 1 diamant), <b>Krigare</b> (från 5), <b>Jätte</b> (från 100) och <b>Titan</b> (från 1 000).</li>`
      + `<li>Likes och nya följare skickar in en löpare, så alla kan vara med utan att skicka gåvor. En delning ger hjälten ett liv tillbaka.</li>`
      + `<li>Faller hjälten vinner den som gav sista slaget. Hjälten reser sig efter fem sekunder med fullt liv, och en ny omgång börjar.</li>`
      + `</ol></div></div>`
      + `<div class="property-group"><h4>HJÄLTEN</h4><div id="arBlockHjalte"><small class="pk-under">Hjälten</small>`
      + `<label>Hjältens namn<input id="arHjalte" maxlength="24" value="${esc(i.hjalte)}"></label>`
      + `<label>Liv (5–60)<input id="arLiv" type="number" min="5" max="60" value="${i.liv}"></label>`
      + `<small>Fler liv ger längre omgångar. Ändringen gäller från nästa kamp.</small></div></div>`
      + `<div class="property-group"><h4>UTMANARE</h4><div id="arBlockUtmanare"><small class="pk-under">Utmanare</small>`
      + `<label>Likes per löpare (0 = av)<input id="arLikes" type="number" min="0" max="1000" step="10" value="${i.likes}"></label>`
      + kryss('arFolj', i.folj, 'Nya följare skickar en löpare') + kryss('arDela', i.dela, 'En delning ger hjälten +1 liv') + kryss('arTavla', i.tavla, 'Visa vilken gåva som ger vilken utmanare')
      + `</div></div>`
      + `<div class="property-group"><h4>TEXT</h4><label>Rubrik<input id="arRubrik" maxlength="20" value="${esc(i.rubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="arBlockTesta"><small class="pk-under">Testa här i studion</small><button type="button" id="arTesta">▶ Testa en omgång</button> <button type="button" id="arNoll">Nollställ arenan</button><small>Testet skickar rosor, Finger Heart, Hand Heart, en Galaxy, likes och en delning från testtittare. Bara här i studion, och det sparas inte. Nollställ tar bort omgångar och rekord.</small></div></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${Math.round(klamp(w.width, 200, 1080, BAS_B))}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`
      + `<button class="delete" id="del">Ta bort</button>`;
  };

  // ---------- katalogen ----------
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-ar-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'ar-katalog';
    sek.innerHTML = '<h4>ARENAN</h4>';
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.arSkapa = '1'; b.dataset.catalogKey = 'catalog:vyrapaket:arenan';
    b.innerHTML = '<span><b>Arenan</b><small>Gåvor skickar utmanare mot din hjälte i 3D</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create('catalog:vyrapaket:arenan');
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save(); ritaOm();
      if (typeof toast === 'function') toast('Arenan tillagd · se Så funkar det i panelen');
    };
    sek.append(b);
    cat.append(sek);
  }

  const oldBind = bind;
  bind = function () {
    oldBind();
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    katalog();
    S.koppla();
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return;
    const q = s => document.querySelector(s);
    const satt_ = (falt, v) => { w[falt] = v; if (typeof save === 'function') save(); ritaOm(); };
    let el;
    if ((el = q('#arHjalte'))) el.onchange = e => satt_('arHjalte', String(e.target.value || '').slice(0, 24));
    if ((el = q('#arLiv'))) el.onchange = e => satt_('arLiv', Math.round(klamp(e.target.value, 5, 60, 20)));
    if ((el = q('#arLikes'))) el.onchange = e => satt_('arLikes', Math.round(klamp(e.target.value, 0, 1000, 100)));
    if ((el = q('#arFolj'))) el.onchange = e => satt_('arFolj', !!e.target.checked);
    if ((el = q('#arDela'))) el.onchange = e => satt_('arDela', !!e.target.checked);
    if ((el = q('#arTavla'))) el.onchange = e => satt_('arTavla', !!e.target.checked);
    if ((el = q('#arRubrik'))) el.onchange = e => satt_('arRubrik', String(e.target.value || '').slice(0, 20));
    if ((el = q('#arTesta'))) el.onclick = () => testa(w);
    if ((el = q('#arNoll'))) el.onclick = () => nollstall(w);
  };

  // Stillbild för pixelvakten och katalogen: en färdigritad bild av arenan mitt i en omgång. WebGL ritar inte
  // pixelidentiskt på två maskiner, så den levande scenen kan inte jämföras med en referens.
  function stilla() {
    STILLA = true;
    for (const w of widgetar()) S.slapp(w.id);
    ritaOm();
    return document.querySelectorAll('.vyra-arenan').length;
  }

  window.VyraArenan = Object.freeze({ typ: TYP, inst, lage, kamp, vyFor, hantera, testa, nollstall, stilla, AFFISCH, _lage: LAGE, _kamp: KAMP });
})();
