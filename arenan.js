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
  const POSE0 = { hy: 0.95, ly: 0, lx: 0, lz: 0, rx: 0, rz: 0, vr: 0, lean: 0, tw: 0, sz: 0, hd: 0, sLx: 0, sLz: 0.12, eL: -0.2, sRx: 0, sRz: -0.12, eR: -0.2, hLx: 0, hLz: 0.04, kL: 0.05, hRx: 0, hRz: -0.04, kR: 0.05 };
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
  // En dämpad fjäders svar på en stöt (t sekunder efter stöten, w rad/s, dämpning z < 1), skalat så att toppen är 1:
  // upp, över målet tillbaka åt andra hållet och in i vila. 0 före stöten.
  function fjader(t, w, z) {
    if (t <= 0) return 0;
    const r = Math.sqrt(1 - z * z), wd = w * r, tp = Math.atan2(r, z) / wd;
    return Math.exp(-z * w * (t - tp)) * Math.sin(wd * t) / Math.sin(wd * tp);
  }
  // Träffreaktionen, ett lager ovanpå vad figuren än gör (gard, laddning, slag, fall). CMU-samlingen har inga
  // inspelade träffar, så reaktionen räknas som en kropp av fjädrar i stället för en kurva som alla leder följer i takt
  // (det var den som såg ut som en robot): bålen viker först, huvudet slår efter en bråkdel senare, längre och snabbare,
  // och studsar tillbaka förbi utgångsläget, garden slås upp och armarna kommer tillbaka sist, knäna sviktar. Allt åt
  // det håll stöten går (fram = bakåt bort från slaget, sida = åt figurens höger), tyngre figurer rör sig mindre och
  // långsammare, och varje träff får sin egen styrka per led (`fro`), så att två träffar aldrig ser likadana ut.
  // r: { t, fram, sida, styrka, slag, fro, massa }. Lagret är tomt efter 1,2 s.
  const TRAFF_TYP = {   // bål, huvud, armar, knän, vridning, håll (1 = viker bakåt, −1 = viker sig framåt runt slaget)
    jabb: [0.35, 1, 0.45, 0.35, -0.12, 1], rak: [1, 1, 1, 1, 0.25, 1], spark: [0.75, 0.55, 0.8, 1.2, -0.3, 1], hugg: [1.25, 0.9, 1.2, 1.5, 0.1, 1],
    // Ett slag i bröstet/magen på en stor figur: överkroppen viker sig framåt runt slaget, huvudet faller fram.
    mage: [0.9, 0.55, 0.7, 1.3, 0.15, -1],
  };
  function traffLager(p, r) {
    if (!r || r.t > 1.2) return p;
    const W = 1 / Math.sqrt(r.massa), a = r.styrka / Math.pow(r.massa, 0.8), T = TRAFF_TYP[r.slag] || TRAFF_TYP.rak;
    const v = k => 0.75 + 0.5 * frakt(r.fro * (0.618 + 0.137 * k) + 0.29 * k);
    const bal = a * T[0] * v(0) * fjader(r.t, 13 * W, 0.5), huv = a * T[1] * v(1) * fjader(r.t - 0.03, 18 * W, 0.33);
    const arm = a * T[2] * v(2) * fjader(r.t - 0.035, 9 * W, 0.42), kna = a * T[3] * v(3) * fjader(r.t - 0.05, 10 * W, 0.6);
    const fr = r.fram, si = r.sida, vr = T[4] * (0.6 + 0.8 * frakt(r.fro * 0.83)), hall = T[5];
    const val = (n, d) => { p[n] = (p[n] == null ? POSE0[n] : p[n]) + d; };
    val('lean', -0.42 * bal * fr * hall); val('sz', 0.45 * bal * si); val('tw', (vr * fr - 0.3 * si) * bal);
    val('hd', 0.5 * huv * fr * hall); val('hy', -0.05 * kna);
    val('sLz', 0.55 * arm); val('sRz', -0.55 * arm); val('eL', 1.0 * arm); val('eR', 1.1 * arm);
    val('sLx', 0.35 * arm * (1 + 0.6 * si)); val('sRx', 0.35 * arm * (1 - 0.6 * si));
    val('kL', 0.2 * kna * (1 + 0.5 * si)); val('kR', 0.2 * kna * (1 - 0.5 * si));
    return p;
  }
  // Hur långt kroppen förs bort av stöten (meter, i stötens riktning). Benen tar upp stöten: farten byggs upp från
  // noll (t² e^(−wt), toppen efter 0,2 s för en vanlig figur), annars rycks hela kroppen iväg i 3–4 m/s i första
  // bildrutan. Fötterna står kvar eller tar ett steg (fotlåsningen), och avståndet återtas på knappt en sekund.
  function traffSteg(r, bak) {
    if (!r || r.t > 1.2) return 0;
    const w = 10 / Math.sqrt(r.massa), x = r.t * w / 2;
    return bak * r.styrka / Math.pow(r.massa, 0.8) * x * x * Math.exp(2 - r.t * w);
  }
  // Ny träff på figuren f: stöten D (världen, dit kroppen knuffas) i figurens egen ram, figuren vänd åt `rikt`.
  function traffa(f, slag, Dx, Dz, rikt, styrka, massa) {
    const d = Math.hypot(Dx, Dz) || 1;
    f.traffNr = (f.traffNr || 0) + 1;
    f.rk = { t: 0, slag, styrka, massa, Dx: Dx / d, Dz: Dz / d,
      fram: -(Dx * Math.sin(rikt) + Dz * Math.cos(rikt)) / d, sida: (-Dx * Math.cos(rikt) + Dz * Math.sin(rikt)) / d,
      fro: f.traffNr * 1.37 + (f.fro || 0) };
  }
  // Fyra inspelade vakter (blocket <rorelser>: `vakt`–`vakt4`, två boxare). Med en enda kort vakt i samma takt stod en
  // grupp utmanare som kloner och samma studs gick igen var 0,8:e sekund. Nu blandar varje figur två av dem, med en vikt
  // som glider fram och tillbaka på 15–25 s, i sin egen takt (±12 %): rörelsen upprepar sig aldrig och två figurer rör
  // sig aldrig likadant. Ovanpå ligger långsamma, små förskjutningar av bålen och huvudet (vikten flyttas, blicken
  // vandrar), också de med egna perioder per figur. `fas` väljer figuren: 0 är hjälten.
  const VAKTER = ['vakt', 'vakt2', 'vakt3', 'vakt4'];
  const frakt = x => x - Math.floor(x);
  function vakt(t, fas, djup) {
    fas = fas || 0;
    const n = VAKTER.length, i = Math.floor(frakt(fas * 0.618) * n), j = (i + 1 + Math.floor(frakt(fas * 0.382) * (n - 1))) % n;
    const takt = 0.88 + 0.24 * frakt(fas * 0.7549), tt = t * takt + fas * 0.37;
    const w = 0.5 - 0.5 * Math.cos(t * (0.25 + 0.17 * frakt(fas * 0.5698)) + fas * 2.1);
    const p = bland(rorelse(VAKTER[i], tt), rorelse(VAKTER[j], tt * 1.07 + 0.31), w);
    const s = k => Math.sin(t * (0.3 + 0.6 * frakt(fas * 0.31 + k * 0.29)) * Math.PI + fas * 1.3 + k * 2.4);
    p.tw += 0.05 * s(0); p.lean += 0.025 * s(1); p.hd += 0.05 * s(2); p.sz += 0.02 * s(3); p.vr += 0.06 * s(4);
    p.eL += 0.06 * s(5); p.eR += 0.06 * s(6);
    // Och var och en har sitt eget kroppsspråk: lite högre eller lägre gard, djupare eller rakare i knäna, huvudet mer
    // eller mindre nedböjt, bålen mer eller mindre vriden bort.
    {
      const e = k => 2 * frakt(fas * (0.4142 + 0.1 * k) + 0.37 * k) - 1;
      p.sLx += 0.18 * e(0); p.sRx += 0.18 * e(1); p.eL += 0.15 * e(2); p.eR += 0.15 * e(3);
      p.hy += 0.025 * e(4); p.kL -= 0.08 * e(4); p.kR -= 0.08 * e(4);
      p.hd += 0.1 * e(5); p.lean += 0.05 * e(6); p.tw += 0.1 * e(7);
    }
    if (djup) p.hy -= djup;
    return p;
  }
  // Gång, jogg och löpning är riktiga rörelseinspelningar (blocket <rorelser>: `ga`, `jogg`, `spring`), en hel cykel
  // var, alla med början i samma ögonblick av steget. Vilken som spelas avgörs av figurens VERKLIGA fart (uppmätt ur
  // hur den flyttar sig, i dess egen skala, så att en Titan med dubbelt så långa ben går där en Löpare springer), och
  // mellan dem blandas de i samma fas. Bålen i jogg- och löpklippen lutar 18° framåt; på dockan ser det ut som ett fall
  // framåt, så den lutningen tas ner till hälften.
  const GANG = [['ga', 0, 1.6], ['jogg', 2.2, 3.2], ['spring', 3.7, 1e9]];
  function gangVikter(v) {
    if (v <= 1.6) return [[0, 1]];
    if (v < 2.2) { const w = ease((v - 1.6) / 0.6); return [[0, 1 - w], [1, w]]; }
    if (v <= 3.2) return [[1, 1]];
    if (v < 3.7) { const w = ease((v - 3.2) / 0.5); return [[1, 1 - w], [2, w]]; }
    return [[2, 1]];
  }
  // Hur långt (m, figurens skala) en hel cykel tar en, för klippet eller blandningen.
  const cykelLangd = i => { const R = RORELSER[GANG[i][0]]; return R.fart * R.rutor.length / RORELSE_HZ; };
  function gangPose(fas, v) {
    let p = null, w0 = 0;
    for (const [i, w] of gangVikter(v)) {
      const R = RORELSER[GANG[i][0]], q = rorelse(GANG[i][0], fas * R.rutor.length / RORELSE_HZ);
      if (i > 0) q.lean *= 0.55;
      p = p ? bland(p, q, w / (w0 + w)) : q; w0 += w;
    }
    return p;
  }
  // Figurens förflyttning sedan förra bildrutan, jämnad: fart och riktning i figurens egen ram, stegfasen som löper
  // vidare utan avbrott (den börjar inte om när figuren byter läge), och hur mycket gången ska synas (0–1).
  // `hel`: hela kroppen går eller springer och vänds mot färdriktningen; annars går bara benen och överkroppen står kvar
  // i sitt läge (garden). Bakåt spelas gången baklänges. `aktiv`: i ett läge där figuren går (inte under slag, träff
  // eller fall, där förflyttningen hör till rörelsen själv); gången tonas in på 0,15 s och ut på 0,2.
  function forflyttning(f, x, z, rikt, skala, dt, hel, aktiv) {
    const m = f.mv || (f.mv = { x, z, vx: 0, vz: 0, fas: 0, w: 0, vrid: 0, hel: hel ? 1 : 0 });
    let vx = 0, vz = 0;
    if (dt > 0 && Math.hypot(x - m.x, z - m.z) < 0.6) { vx = (x - m.x) / dt; vz = (z - m.z) / dt; }
    m.x = x; m.z = z;
    const a = 1 - Math.exp(-dt / 0.1); m.vx += (vx - m.vx) * a; m.vz += (vz - m.vz) * a;
    const fram = (m.vx * Math.sin(rikt) + m.vz * Math.cos(rikt)) / skala, sida = (m.vx * Math.cos(rikt) - m.vz * Math.sin(rikt)) / skala;
    const v = Math.min(6, Math.hypot(fram, sida));
    // Vridningen mot färdriktningen (bara när hela kroppen går): högst 70° åt sidan; bakåt går figuren baklänges.
    let rel = Math.atan2(sida, fram), bak = false;
    if (Math.abs(rel) > 2.0) { bak = true; rel -= Math.sign(rel) * Math.PI; }
    const vridMal = hel && v > 0.3 ? Math.max(-1.2, Math.min(1.2, rel)) : 0;
    m.vrid += (vridMal - m.vrid) * (1 - Math.exp(-dt / 0.15));
    if (!hel && fram < -0.15) bak = true;
    // Vilket klipp som spelas följer farten upp direkt men ner med en tredjedels sekunds eftersläpning, och bara medan
    // figuren rör sig:
    // när den stannar tonas löpningen ut som löpning, i stället för att benen och armarna byts mot gångens mitt i steget.
    if (m.vk == null) m.vk = v;
    if (v > 0.25) m.vk += (v - m.vk) * (1 - Math.exp(-dt / (v > m.vk ? 0.08 : 0.3)));
    const vikt = gangVikter(m.vk);
    let langd = 0; for (const [i, w] of vikt) langd += w * cykelLangd(i);
    m.fas += (bak ? -1 : 1) * v * dt / langd;
    m.fas -= Math.floor(m.fas);
    const wMal = aktiv ? Math.max(0, Math.min(1, (v - 0.25) / 0.4)) : 0;
    // In på 0,15 s, ut på 0,2: en fot i luften när figuren stannar landar i garden i stället för att slå ner.
    m.w += (wMal - m.w) * (1 - Math.exp(-dt / (wMal > m.w ? 0.15 : 0.2)));
    // Bytet mellan hela kroppen och bara benen (hjälten når målet, en utmanare får sin tur) tonas på 0,2 s: armarna
    // går från löpningens sving upp i garden i stället för att hoppa dit.
    m.hel += ((hel ? 1 : 0) - m.hel) * (1 - Math.exp(-dt / 0.2));
    return { w: ease(m.w), vrid: m.vrid * ease(m.w), pose: gangPose(m.fas, m.vk), hel: m.hel };
  }
  // Kroppens riktning på skärmen följer spelets riktning mjukt: kampen vänder en figur mot ett nytt mål på en enda
  // bildruta (upp till 1 400° per sekund), vilket kastade runt armarna. Här vänder den mjukt, högst 14 rad/s (en halv
  // vändning på drygt 0,3 s), den kortaste vägen runt.
  function vand(f, mal, dt) {
    if (f.riktVis == null || !isFinite(f.riktVis)) f.riktVis = mal;
    let d = mal - f.riktVis; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    const steg = d * (1 - Math.exp(-dt / 0.05)), max = 14 * dt;
    f.riktVis += Math.max(-max, Math.min(max, steg));
    return f.riktVis;
  }
  // Lägger gången över grundposen: hela kroppen, eller bara benen och höftens vridning (gard i rörelse).
  const BEN = ['hy', 'vr', 'hLx', 'hLz', 'kL', 'hRx', 'hRz', 'kR'];
  const ARM = ['sLx', 'sLz', 'eL', 'sRx', 'sRz', 'eR'];
  function medGang(p, g) {
    if (!g || g.w <= 0) return p;
    const ut = Object.assign({}, p);
    for (const n of NYCKLAR) { if (g.pose[n] == null) continue; const x = p[n] == null ? POSE0[n] : p[n]; ut[n] = x + (g.pose[n] - x) * g.w * (BEN.includes(n) ? 1 : g.hel); }
    return ut;
  }
  // Lugn: ingen att slåss mot. Armarna hänger med lätt böjda armbågar, vikten vandrar långsamt mellan benen och
  // bröstet andas. Utan den här stod hjälten med knytnävarna vid hakan även på en tom arena.
  function lugn(t, fas) {
    const f = t * 1.3 + fas, vikt = Math.sin(f * 0.5), andas = Math.sin(f * 1.6);
    return { hy: 0.95 + 0.004 * andas, lean: 0.03 + 0.008 * andas, tw: 0.04 * vikt, sz: 0.02 * vikt, hd: -0.02,
      sLx: 0.04 + 0.03 * vikt, sLz: 0.1, eL: -0.28 - 0.04 * andas, sRx: 0.02 - 0.03 * vikt, sRz: -0.1, eR: -0.3 - 0.04 * andas,
      hLx: -0.03 + 0.03 * vikt, hLz: 0.05, kL: 0.07 + 0.05 * Math.max(0, -vikt), hRx: 0.03 - 0.03 * vikt, hRz: -0.05, kR: 0.07 + 0.05 * Math.max(0, vikt) };
  }
  // Benet till en punkt (höftens ram, dockans mått): lår 0,44 och smalben 0,45, knät böjs bara framåt, vinklarna i
  // samma ordning som dockans led ('XYZ', y = 0). Samma räkning som bygg-rorelser.js gör när inspelningarna översätts.
  function benIK(dx, dy, dz) {
    const a = 0.44, b = 0.45, D = Math.hypot(dx, dy, dz) || 1e-6, L = Math.max(0.05, Math.min(a + b - 1e-4, D));
    const k = Math.acos(Math.max(-1, Math.min(1, (L * L - a * a - b * b) / (2 * a * b))));
    const nx = dx / D, ny = dy / D, nz = dz / D, fy = -(a + b * Math.cos(k)) / L, fz = -b * Math.sin(k) / L;
    const z = Math.asin(Math.max(-1, Math.min(1, nx / -fy))), gy = fy * Math.cos(z);   // sin z = nx / -fy
    let x = Math.atan2(nz, ny) - Math.atan2(fz, gy);
    while (x > Math.PI) x -= 2 * Math.PI; while (x <= -Math.PI) x += 2 * Math.PI;
    return { x, z, k };
  }
  // Blandar två poser: w = 0 ger a, w = 1 ger b.
  function bland(a, b, w) {
    if (w <= 0) return a; if (w >= 1) return b;
    const p = {};
    for (const n of NYCKLAR) { const x = a[n] == null ? POSE0[n] : a[n], y = b[n] == null ? POSE0[n] : b[n]; p[n] = x + (y - x) * w; }
    return p;
  }
  // Korta steg i gard: nära målet springer en kämpe inte, han flyttar fötterna med händerna uppe och vikten låg.
  // Hjältens jabb och raka slag är riktiga rörelseinspelningar (se blocket nedan), samplade 60 gånger per sekund i spelets
  // tid och redan omsträckta så att inspelningens kontakt ligger på modellens träffsteg.
  // <rorelser> — genererad av assets/arenan/figurer/bygg-rorelser.js ur CMU:s rörelseinspelningar, ändra inte för hand.
  const RORELSE_NYCKLAR = ["hy","vr","lean","tw","sz","hd","sLx","sLz","eL","sRx","sRz","eR","hLx","hLz","kL","hRx","hRz","kR"], RORELSE_HZ = 60;
  const RORELSER = {
    jabb: { kalla: '14_01.bvh 41.22 s', vakt: ['sRx','sRz','eR'], rutor: [[0.793,-0.413,0.294,0.362,-0.124,-0.133,-0.568,0.136,-2.178,-0.897,-0.243,-1.782,-0.809,0.126,0.806,0.255,-0.061,0.721],[0.792,-0.474,0.284,0.345,-0.131,-0.136,-0.712,0.194,-2.092,-0.76,-0.163,-1.888,-0.805,0.152,0.825,0.232,-0.105,0.744],[0.792,-0.528,0.283,0.315,-0.14,-0.149,-0.884,0.26,-1.949,-0.631,-0.099,-1.977,-0.801,0.173,0.841,0.199,-0.145,0.781],[0.791,-0.586,0.282,0.286,-0.151,-0.167,-1.06,0.317,-1.742,-0.511,-0.066,-2.052,-0.795,0.194,0.857,0.154,-0.186,0.828],[0.789,-0.634,0.281,0.242,-0.154,-0.183,-1.237,0.365,-1.458,-0.408,-0.054,-2.11,-0.794,0.211,0.877,0.104,-0.22,0.879],[0.786,-0.666,0.279,0.164,-0.153,-0.192,-1.43,0.43,-1.083,-0.334,-0.055,-2.146,-0.799,0.22,0.897,0.06,-0.244,0.925],[0.785,-0.686,0.272,0.073,-0.151,-0.189,-1.634,0.486,-0.702,-0.288,-0.067,-2.188,-0.8,0.222,0.909,0.028,-0.263,0.958],[0.786,-0.7,0.277,-0.007,-0.155,-0.201,-1.777,0.549,-0.517,-0.283,-0.085,-2.242,-0.798,0.221,0.913,0.007,-0.279,0.979],[0.784,-0.726,0.278,-0.066,-0.157,-0.217,-1.782,0.615,-0.516,-0.297,-0.103,-2.303,-0.798,0.228,0.92,-0.014,-0.301,0.989],[0.784,-0.752,0.271,-0.073,-0.154,-0.22,-1.739,0.656,-0.6,-0.301,-0.118,-2.349,-0.796,0.238,0.927,-0.022,-0.319,0.986],[0.783,-0.776,0.263,-0.066,-0.148,-0.219,-1.665,0.674,-0.71,-0.299,-0.132,-2.396,-0.793,0.247,0.934,-0.023,-0.334,0.978],[0.782,-0.794,0.255,-0.05,-0.14,-0.212,-1.575,0.658,-0.818,-0.296,-0.144,-2.449,-0.792,0.254,0.94,-0.017,-0.345,0.964],[0.781,-0.803,0.248,-0.028,-0.134,-0.202,-1.484,0.618,-0.93,-0.297,-0.153,-2.505,-0.793,0.257,0.945,-0.004,-0.35,0.948],[0.78,-0.801,0.243,-0.007,-0.128,-0.191,-1.393,0.568,-1.049,-0.308,-0.161,-2.557,-0.796,0.257,0.946,0.014,-0.346,0.931],[0.779,-0.788,0.24,0.002,-0.122,-0.183,-1.301,0.519,-1.173,-0.34,-0.165,-2.597,-0.802,0.253,0.944,0.032,-0.333,0.917],[0.778,-0.771,0.237,0.007,-0.115,-0.178,-1.21,0.468,-1.289,-0.392,-0.169,-2.62,-0.81,0.248,0.938,0.048,-0.318,0.906],[0.778,-0.754,0.237,0.023,-0.106,-0.177,-1.127,0.404,-1.396,-0.456,-0.179,-2.629,-0.815,0.242,0.929,0.06,-0.301,0.899],[0.779,-0.736,0.237,0.044,-0.099,-0.179,-1.047,0.336,-1.501,-0.53,-0.193,-2.627,-0.818,0.236,0.918,0.069,-0.283,0.894],[0.78,-0.721,0.235,0.062,-0.092,-0.181,-0.97,0.276,-1.602,-0.616,-0.206,-2.607,-0.817,0.23,0.905,0.075,-0.268,0.891],[0.782,-0.709,0.232,0.084,-0.083,-0.185,-0.892,0.212,-1.689,-0.704,-0.222,-2.562,-0.813,0.223,0.889,0.078,-0.255,0.888],[0.785,-0.7,0.228,0.112,-0.073,-0.188,-0.819,0.149,-1.767,-0.789,-0.239,-2.497,-0.808,0.217,0.872,0.079,-0.244,0.887]] },
    rak: { kalla: '14_01.bvh 27.70 s', vakt: [], rutor: [[0.817,-0.275,0.166,0.054,-0.017,-0.222,-0.559,0.168,-2.233,-0.15,-0.143,-2.355,-0.655,0.187,0.921,0.074,-0.124,0.84],[0.822,-0.193,0.172,0.042,-0.031,-0.229,-0.549,0.165,-2.227,-0.174,-0.162,-2.389,-0.655,0.16,0.898,0.099,-0.095,0.822],[0.826,-0.109,0.181,0.05,-0.044,-0.234,-0.564,0.159,-2.217,-0.218,-0.203,-2.429,-0.657,0.131,0.88,0.12,-0.066,0.814],[0.828,-0.025,0.2,0.076,-0.056,-0.237,-0.604,0.145,-2.205,-0.302,-0.276,-2.471,-0.663,0.102,0.867,0.132,-0.032,0.821],[0.829,0.054,0.22,0.122,-0.068,-0.235,-0.668,0.113,-2.187,-0.439,-0.381,-2.486,-0.673,0.069,0.856,0.136,0.007,0.848],[0.828,0.126,0.242,0.173,-0.073,-0.222,-0.738,0.064,-2.17,-0.642,-0.531,-2.438,-0.682,0.036,0.851,0.134,0.046,0.884],[0.825,0.176,0.267,0.23,-0.064,-0.213,-0.798,0.01,-2.164,-0.966,-0.657,-2.235,-0.694,0.015,0.865,0.135,0.077,0.907],[0.818,0.208,0.287,0.273,-0.044,-0.201,-0.823,-0.033,-2.181,-1.355,-0.675,-1.857,-0.718,0.009,0.897,0.145,0.096,0.906],[0.809,0.219,0.297,0.312,-0.027,-0.179,-0.827,-0.066,-2.198,-1.698,-0.562,-1.307,-0.744,0.006,0.941,0.164,0.1,0.87],[0.801,0.225,0.293,0.341,-0.023,-0.165,-0.799,-0.08,-2.216,-1.895,-0.443,-0.779,-0.761,0.004,0.98,0.2,0.097,0.799],[0.796,0.258,0.286,0.348,-0.024,-0.172,-0.767,-0.088,-2.219,-1.943,-0.431,-0.591,-0.773,-0.007,1.006,0.242,0.113,0.743],[0.791,0.339,0.283,0.329,-0.04,-0.195,-0.727,-0.083,-2.226,-1.831,-0.519,-0.774,-0.789,-0.031,1.028,0.276,0.152,0.71],[0.787,0.381,0.288,0.297,-0.048,-0.2,-0.693,-0.055,-2.244,-1.604,-0.535,-1.078,-0.8,-0.04,1.043,0.279,0.161,0.711],[0.79,0.329,0.295,0.325,-0.071,-0.21,-0.671,-0.022,-2.248,-1.324,-0.49,-1.38,-0.785,-0.024,1.04,0.264,0.112,0.738],[0.797,0.268,0.308,0.349,-0.099,-0.229,-0.659,-0.003,-2.244,-1.068,-0.416,-1.611,-0.761,-0.01,1.021,0.243,0.068,0.759],[0.803,0.224,0.32,0.357,-0.118,-0.242,-0.654,0.002,-2.235,-0.827,-0.338,-1.779,-0.743,0,1.002,0.223,0.043,0.769],[0.809,0.183,0.331,0.342,-0.128,-0.253,-0.652,0.014,-2.234,-0.612,-0.252,-1.875,-0.724,0.007,0.979,0.205,0.023,0.778],[0.814,0.133,0.338,0.318,-0.131,-0.254,-0.643,0.041,-2.238,-0.42,-0.17,-1.943,-0.706,0.017,0.957,0.182,0,0.79],[0.82,0.066,0.344,0.289,-0.127,-0.255,-0.626,0.081,-2.245,-0.279,-0.107,-2.004,-0.69,0.032,0.932,0.15,-0.032,0.806],[0.827,0.003,0.344,0.243,-0.128,-0.242,-0.591,0.131,-2.254,-0.197,-0.064,-2.079,-0.667,0.04,0.898,0.117,-0.064,0.829],[0.833,-0.065,0.34,0.197,-0.123,-0.217,-0.556,0.161,-2.249,-0.19,-0.054,-2.163,-0.649,0.051,0.868,0.083,-0.092,0.853],[0.835,-0.134,0.33,0.156,-0.114,-0.178,-0.522,0.168,-2.233,-0.236,-0.068,-2.253,-0.64,0.066,0.851,0.048,-0.108,0.882],[0.836,-0.197,0.317,0.13,-0.105,-0.13,-0.506,0.158,-2.211,-0.315,-0.083,-2.324,-0.635,0.082,0.84,0.018,-0.116,0.91],[0.834,-0.254,0.311,0.117,-0.095,-0.097,-0.52,0.137,-2.197,-0.412,-0.102,-2.372,-0.64,0.099,0.842,-0.005,-0.116,0.931],[0.83,-0.309,0.303,0.102,-0.08,-0.071,-0.539,0.119,-2.193,-0.489,-0.11,-2.395,-0.652,0.119,0.854,-0.02,-0.112,0.937]] },
    vakt: { kalla: '14_01.bvh 28.15–28.92 s', loop: true, fart: 0.065, vakt: [], rutor: [[0.824,-1.229,0.274,0.129,0.074,-0.112,-0.535,0.062,-2.265,-0.317,-0.172,-2.289,-0.617,0.383,1.003,-0.177,-0.263,0.77],[0.82,-1.24,0.285,0.12,0.084,-0.107,-0.508,0.058,-2.27,-0.303,-0.172,-2.284,-0.618,0.381,0.951,-0.185,-0.276,0.783],[0.815,-1.22,0.296,0.109,0.092,-0.1,-0.477,0.044,-2.274,-0.301,-0.173,-2.276,-0.623,0.373,0.89,-0.183,-0.283,0.794],[0.813,-1.22,0.305,0.136,0.083,-0.089,-0.438,0.033,-2.279,-0.284,-0.162,-2.278,-0.611,0.373,0.831,-0.19,-0.289,0.803],[0.808,-1.16,0.311,0.114,0.089,-0.083,-0.408,0.024,-2.285,-0.281,-0.156,-2.285,-0.622,0.361,0.783,-0.172,-0.285,0.808],[0.806,-1.121,0.315,0.122,0.082,-0.076,-0.385,0.029,-2.292,-0.28,-0.144,-2.284,-0.622,0.358,0.752,-0.165,-0.282,0.812],[0.805,-1.078,0.316,0.131,0.075,-0.07,-0.374,0.038,-2.299,-0.284,-0.132,-2.285,-0.624,0.353,0.742,-0.157,-0.274,0.811],[0.805,-1.028,0.317,0.131,0.071,-0.068,-0.378,0.056,-2.306,-0.292,-0.115,-2.286,-0.628,0.345,0.749,-0.144,-0.264,0.805],[0.806,-0.977,0.314,0.129,0.069,-0.063,-0.394,0.074,-2.311,-0.301,-0.1,-2.286,-0.629,0.333,0.767,-0.13,-0.252,0.799],[0.809,-0.937,0.313,0.13,0.062,-0.06,-0.425,0.098,-2.312,-0.312,-0.083,-2.291,-0.622,0.324,0.785,-0.123,-0.24,0.791],[0.813,-0.895,0.309,0.123,0.058,-0.056,-0.459,0.111,-2.302,-0.323,-0.066,-2.295,-0.613,0.312,0.797,-0.115,-0.228,0.783],[0.818,-0.854,0.303,0.109,0.06,-0.05,-0.494,0.115,-2.279,-0.333,-0.049,-2.299,-0.602,0.297,0.801,-0.106,-0.215,0.775],[0.824,-0.816,0.296,0.081,0.066,-0.041,-0.521,0.113,-2.255,-0.34,-0.036,-2.302,-0.589,0.284,0.793,-0.096,-0.202,0.764],[0.83,-0.792,0.288,0.078,0.067,-0.032,-0.535,0.097,-2.238,-0.332,-0.031,-2.314,-0.572,0.276,0.774,-0.086,-0.192,0.749],[0.836,-0.77,0.283,0.058,0.072,-0.027,-0.537,0.079,-2.234,-0.329,-0.023,-2.319,-0.556,0.265,0.75,-0.072,-0.182,0.727],[0.84,-0.773,0.274,0.057,0.077,-0.023,-0.531,0.067,-2.235,-0.318,-0.017,-2.322,-0.54,0.263,0.727,-0.06,-0.181,0.704],[0.843,-0.788,0.268,0.068,0.075,-0.024,-0.532,0.067,-2.235,-0.303,-0.015,-2.33,-0.524,0.265,0.708,-0.052,-0.184,0.687],[0.846,-0.798,0.264,0.079,0.071,-0.029,-0.531,0.067,-2.239,-0.293,-0.012,-2.331,-0.51,0.267,0.693,-0.046,-0.186,0.676],[0.848,-0.805,0.26,0.089,0.066,-0.034,-0.529,0.067,-2.246,-0.289,-0.011,-2.341,-0.496,0.269,0.684,-0.042,-0.188,0.67],[0.848,-0.804,0.256,0.092,0.063,-0.043,-0.533,0.068,-2.25,-0.285,-0.016,-2.347,-0.492,0.269,0.681,-0.037,-0.186,0.668],[0.848,-0.802,0.254,0.09,0.054,-0.052,-0.533,0.076,-2.255,-0.288,-0.013,-2.341,-0.492,0.271,0.684,-0.039,-0.181,0.676],[0.846,-0.786,0.254,0.097,0.045,-0.061,-0.544,0.078,-2.254,-0.293,-0.01,-2.339,-0.502,0.272,0.69,-0.041,-0.171,0.694],[0.843,-0.763,0.258,0.109,0.036,-0.072,-0.556,0.074,-2.253,-0.309,-0.005,-2.333,-0.518,0.272,0.7,-0.046,-0.156,0.717],[0.84,-0.75,0.26,0.084,0.028,-0.079,-0.554,0.084,-2.256,-0.316,-0.005,-2.328,-0.53,0.275,0.712,-0.055,-0.142,0.742],[0.837,-0.737,0.266,0.139,0.012,-0.089,-0.574,0.067,-2.249,-0.318,-0.012,-2.327,-0.544,0.279,0.725,-0.065,-0.129,0.768],[0.834,-0.725,0.27,0.152,0.001,-0.094,-0.583,0.062,-2.246,-0.325,-0.017,-2.32,-0.558,0.283,0.739,-0.076,-0.117,0.795],[0.83,-0.717,0.272,0.168,-0.011,-0.096,-0.585,0.058,-2.242,-0.33,-0.023,-2.312,-0.569,0.287,0.751,-0.084,-0.11,0.816],[0.828,-0.709,0.271,0.181,-0.024,-0.095,-0.578,0.053,-2.242,-0.333,-0.027,-2.302,-0.577,0.291,0.76,-0.087,-0.105,0.829],[0.826,-0.7,0.268,0.19,-0.035,-0.096,-0.567,0.046,-2.244,-0.333,-0.034,-2.294,-0.582,0.293,0.765,-0.083,-0.102,0.833],[0.825,-0.695,0.265,0.194,-0.043,-0.097,-0.552,0.036,-2.248,-0.331,-0.045,-2.286,-0.586,0.298,0.77,-0.076,-0.098,0.827],[0.824,-0.698,0.26,0.203,-0.05,-0.098,-0.539,0.028,-2.249,-0.329,-0.055,-2.283,-0.583,0.304,0.772,-0.07,-0.095,0.821],[0.824,-0.71,0.253,0.215,-0.057,-0.098,-0.523,0.017,-2.255,-0.323,-0.063,-2.287,-0.574,0.309,0.769,-0.069,-0.095,0.816],[0.825,-0.735,0.247,0.227,-0.061,-0.101,-0.511,0.011,-2.257,-0.318,-0.07,-2.283,-0.559,0.316,0.766,-0.07,-0.099,0.808],[0.826,-0.765,0.238,0.235,-0.064,-0.106,-0.49,0.007,-2.268,-0.313,-0.075,-2.284,-0.539,0.322,0.763,-0.067,-0.108,0.793],[0.827,-0.8,0.233,0.25,-0.065,-0.113,-0.489,-0.001,-2.27,-0.313,-0.078,-2.294,-0.519,0.327,0.763,-0.062,-0.119,0.771],[0.827,-0.837,0.219,0.246,-0.057,-0.109,-0.467,0,-2.277,-0.307,-0.085,-2.296,-0.501,0.331,0.768,-0.059,-0.131,0.75],[0.827,-0.878,0.21,0.242,-0.053,-0.108,-0.46,0.003,-2.281,-0.306,-0.085,-2.297,-0.489,0.336,0.784,-0.059,-0.142,0.731],[0.831,-0.918,0.204,0.236,-0.046,-0.109,-0.467,0.01,-2.282,-0.302,-0.093,-2.303,-0.487,0.342,0.813,-0.058,-0.154,0.711],[0.835,-0.962,0.205,0.23,-0.039,-0.114,-0.481,0.021,-2.28,-0.305,-0.099,-2.311,-0.493,0.352,0.855,-0.061,-0.165,0.696],[0.837,-0.999,0.206,0.206,-0.026,-0.115,-0.486,0.027,-2.275,-0.315,-0.096,-2.302,-0.511,0.359,0.905,-0.066,-0.177,0.686],[0.838,-1.035,0.21,0.193,-0.014,-0.118,-0.504,0.042,-2.269,-0.324,-0.104,-2.299,-0.535,0.366,0.96,-0.073,-0.188,0.681],[0.838,-1.074,0.217,0.172,0,-0.12,-0.518,0.059,-2.268,-0.336,-0.11,-2.301,-0.556,0.373,1.007,-0.087,-0.2,0.685],[0.836,-1.11,0.225,0.165,0.017,-0.119,-0.538,0.069,-2.266,-0.336,-0.125,-2.308,-0.576,0.38,1.04,-0.104,-0.213,0.698],[0.834,-1.146,0.234,0.156,0.03,-0.117,-0.542,0.067,-2.264,-0.332,-0.138,-2.298,-0.591,0.383,1.057,-0.125,-0.226,0.717],[0.831,-1.179,0.245,0.136,0.047,-0.113,-0.542,0.071,-2.264,-0.334,-0.149,-2.298,-0.602,0.383,1.057,-0.145,-0.239,0.737],[0.827,-1.208,0.259,0.133,0.061,-0.113,-0.544,0.07,-2.264,-0.331,-0.162,-2.294,-0.61,0.382,1.039,-0.163,-0.252,0.756]] },
    vakt2: { kalla: '14_01.bvh 35.84–36.74 s', loop: true, fart: 0.064, vakt: [], rutor: [[0.831,-0.847,0.242,0.244,0.03,-0.14,-0.25,0.08,-2.224,-0.305,-0.225,-2.238,-0.553,0.309,0.715,0.011,-0.163,0.702],[0.825,-0.825,0.243,0.251,0.029,-0.138,-0.215,0.051,-2.222,-0.298,-0.245,-2.248,-0.569,0.315,0.743,0.022,-0.164,0.701],[0.82,-0.793,0.244,0.265,0.029,-0.133,-0.208,0.028,-2.219,-0.318,-0.266,-2.262,-0.584,0.31,0.781,0.023,-0.174,0.704],[0.821,-0.752,0.246,0.307,0.023,-0.121,-0.231,0.016,-2.22,-0.356,-0.276,-2.274,-0.59,0.293,0.808,0.016,-0.184,0.704],[0.826,-0.704,0.249,0.331,0.019,-0.102,-0.282,0.013,-2.226,-0.421,-0.278,-2.284,-0.585,0.267,0.831,0.006,-0.191,0.697],[0.831,-0.641,0.254,0.333,0.023,-0.081,-0.358,0.024,-2.232,-0.506,-0.274,-2.292,-0.577,0.238,0.855,-0.005,-0.188,0.687],[0.835,-0.575,0.262,0.321,0.03,-0.06,-0.447,0.044,-2.237,-0.603,-0.259,-2.301,-0.569,0.208,0.882,-0.027,-0.181,0.687],[0.836,-0.518,0.271,0.317,0.032,-0.045,-0.543,0.066,-2.246,-0.695,-0.241,-2.31,-0.556,0.177,0.908,-0.062,-0.173,0.71],[0.832,-0.47,0.284,0.314,0.027,-0.039,-0.646,0.095,-2.248,-0.778,-0.223,-2.31,-0.542,0.146,0.927,-0.106,-0.158,0.757],[0.832,-0.434,0.289,0.31,0.019,-0.028,-0.73,0.116,-2.24,-0.836,-0.204,-2.305,-0.519,0.115,0.931,-0.152,-0.144,0.824],[0.837,-0.413,0.285,0.306,0.012,-0.016,-0.793,0.133,-2.227,-0.87,-0.186,-2.298,-0.491,0.087,0.921,-0.191,-0.13,0.898],[0.842,-0.406,0.277,0.295,0.009,-0.008,-0.826,0.143,-2.213,-0.881,-0.171,-2.282,-0.462,0.065,0.906,-0.213,-0.122,0.962],[0.845,-0.418,0.267,0.288,0.008,-0.005,-0.821,0.14,-2.209,-0.863,-0.168,-2.27,-0.434,0.051,0.897,-0.216,-0.124,1.001],[0.844,-0.44,0.258,0.278,0.01,-0.011,-0.801,0.134,-2.206,-0.84,-0.163,-2.254,-0.42,0.043,0.898,-0.204,-0.131,1.012],[0.842,-0.452,0.25,0.255,0.013,-0.018,-0.782,0.13,-2.206,-0.805,-0.162,-2.259,-0.42,0.035,0.91,-0.181,-0.135,1],[0.838,-0.457,0.245,0.234,0.009,-0.028,-0.769,0.129,-2.208,-0.775,-0.16,-2.268,-0.429,0.031,0.932,-0.15,-0.135,0.965],[0.833,-0.465,0.242,0.222,0.001,-0.04,-0.758,0.127,-2.213,-0.745,-0.158,-2.278,-0.443,0.032,0.956,-0.119,-0.129,0.92],[0.829,-0.478,0.239,0.213,-0.006,-0.052,-0.742,0.125,-2.216,-0.719,-0.15,-2.291,-0.453,0.036,0.974,-0.087,-0.125,0.879],[0.825,-0.5,0.24,0.237,-0.01,-0.072,-0.736,0.109,-2.213,-0.69,-0.152,-2.313,-0.46,0.044,0.99,-0.066,-0.124,0.84],[0.822,-0.528,0.237,0.251,-0.007,-0.079,-0.72,0.1,-2.212,-0.671,-0.153,-2.315,-0.465,0.053,1.004,-0.059,-0.118,0.806],[0.82,-0.559,0.235,0.261,-0.004,-0.082,-0.701,0.099,-2.214,-0.663,-0.146,-2.309,-0.466,0.057,1.011,-0.059,-0.116,0.786],[0.821,-0.589,0.236,0.27,-0.003,-0.086,-0.685,0.095,-2.215,-0.656,-0.14,-2.308,-0.463,0.06,1.009,-0.069,-0.12,0.778],[0.822,-0.62,0.237,0.285,-0.001,-0.085,-0.667,0.094,-2.219,-0.648,-0.134,-2.309,-0.459,0.065,1.002,-0.079,-0.128,0.774],[0.826,-0.646,0.239,0.295,0.002,-0.082,-0.656,0.1,-2.221,-0.642,-0.133,-2.3,-0.459,0.074,0.997,-0.089,-0.137,0.766],[0.83,-0.664,0.239,0.293,0.011,-0.076,-0.643,0.106,-2.217,-0.636,-0.135,-2.29,-0.466,0.092,0.999,-0.094,-0.14,0.753],[0.833,-0.676,0.242,0.288,0.013,-0.072,-0.634,0.116,-2.219,-0.63,-0.134,-2.278,-0.478,0.103,0.999,-0.099,-0.149,0.742],[0.835,-0.681,0.244,0.282,0.016,-0.069,-0.631,0.128,-2.22,-0.624,-0.136,-2.269,-0.495,0.115,0.998,-0.102,-0.155,0.733],[0.836,-0.675,0.243,0.267,0.02,-0.069,-0.626,0.136,-2.219,-0.613,-0.139,-2.26,-0.511,0.13,0.994,-0.095,-0.153,0.724],[0.837,-0.67,0.241,0.26,0.019,-0.07,-0.628,0.141,-2.215,-0.604,-0.144,-2.26,-0.521,0.14,0.982,-0.088,-0.151,0.717],[0.837,-0.663,0.235,0.252,0.024,-0.07,-0.624,0.137,-2.213,-0.59,-0.167,-2.264,-0.526,0.15,0.958,-0.074,-0.148,0.707],[0.836,-0.659,0.233,0.25,0.021,-0.072,-0.624,0.132,-2.211,-0.584,-0.174,-2.264,-0.527,0.156,0.925,-0.063,-0.151,0.698],[0.837,-0.659,0.231,0.246,0.019,-0.076,-0.623,0.127,-2.211,-0.581,-0.177,-2.261,-0.529,0.163,0.892,-0.055,-0.152,0.688],[0.837,-0.656,0.229,0.243,0.021,-0.083,-0.621,0.119,-2.214,-0.578,-0.179,-2.256,-0.536,0.174,0.876,-0.046,-0.146,0.684],[0.835,-0.657,0.228,0.241,0.026,-0.091,-0.62,0.112,-2.221,-0.576,-0.184,-2.252,-0.546,0.184,0.885,-0.043,-0.141,0.687],[0.835,-0.662,0.228,0.242,0.034,-0.097,-0.617,0.1,-2.225,-0.577,-0.19,-2.247,-0.556,0.192,0.918,-0.047,-0.134,0.696],[0.833,-0.671,0.23,0.241,0.042,-0.104,-0.612,0.091,-2.231,-0.576,-0.196,-2.241,-0.571,0.197,0.953,-0.057,-0.129,0.713],[0.832,-0.688,0.232,0.245,0.046,-0.113,-0.607,0.089,-2.239,-0.571,-0.192,-2.235,-0.583,0.198,0.979,-0.074,-0.13,0.732],[0.83,-0.708,0.234,0.251,0.048,-0.123,-0.602,0.092,-2.246,-0.565,-0.187,-2.23,-0.588,0.199,0.995,-0.084,-0.135,0.744],[0.83,-0.725,0.231,0.252,0.053,-0.127,-0.595,0.1,-2.253,-0.552,-0.181,-2.225,-0.587,0.203,1.005,-0.084,-0.14,0.742],[0.832,-0.746,0.228,0.253,0.058,-0.128,-0.588,0.108,-2.257,-0.54,-0.177,-2.224,-0.58,0.205,1.007,-0.081,-0.15,0.729],[0.834,-0.766,0.225,0.253,0.067,-0.128,-0.583,0.11,-2.258,-0.528,-0.174,-2.222,-0.571,0.208,1.005,-0.076,-0.16,0.711],[0.836,-0.786,0.224,0.252,0.075,-0.126,-0.572,0.11,-2.261,-0.521,-0.174,-2.215,-0.56,0.206,0.998,-0.07,-0.172,0.693],[0.838,-0.805,0.226,0.253,0.08,-0.124,-0.573,0.114,-2.258,-0.514,-0.166,-2.206,-0.551,0.204,0.99,-0.066,-0.187,0.676],[0.839,-0.823,0.227,0.256,0.089,-0.122,-0.573,0.111,-2.254,-0.496,-0.17,-2.209,-0.549,0.204,0.984,-0.065,-0.202,0.662],[0.839,-0.839,0.234,0.252,0.097,-0.123,-0.568,0.118,-2.251,-0.485,-0.187,-2.21,-0.552,0.207,0.975,-0.067,-0.217,0.652],[0.84,-0.853,0.24,0.25,0.103,-0.126,-0.56,0.126,-2.249,-0.474,-0.194,-2.208,-0.55,0.211,0.957,-0.07,-0.229,0.643],[0.84,-0.866,0.245,0.252,0.106,-0.135,-0.549,0.131,-2.243,-0.462,-0.195,-2.21,-0.546,0.218,0.932,-0.074,-0.237,0.64],[0.838,-0.877,0.252,0.247,0.103,-0.14,-0.536,0.14,-2.233,-0.449,-0.192,-2.215,-0.54,0.227,0.902,-0.083,-0.242,0.653],[0.832,-0.891,0.256,0.251,0.095,-0.139,-0.516,0.148,-2.229,-0.429,-0.196,-2.213,-0.531,0.238,0.871,-0.095,-0.245,0.684],[0.832,-0.899,0.259,0.256,0.083,-0.143,-0.492,0.149,-2.226,-0.413,-0.2,-2.212,-0.527,0.252,0.84,-0.103,-0.243,0.72],[0.834,-0.9,0.259,0.254,0.069,-0.143,-0.454,0.149,-2.227,-0.398,-0.199,-2.216,-0.526,0.264,0.809,-0.101,-0.233,0.749],[0.834,-0.891,0.256,0.25,0.058,-0.141,-0.409,0.138,-2.227,-0.377,-0.201,-2.22,-0.532,0.277,0.779,-0.081,-0.213,0.754],[0.834,-0.877,0.251,0.246,0.046,-0.141,-0.358,0.124,-2.227,-0.354,-0.203,-2.227,-0.539,0.287,0.748,-0.05,-0.191,0.736],[0.834,-0.861,0.245,0.244,0.035,-0.138,-0.302,0.106,-2.227,-0.33,-0.208,-2.231,-0.546,0.297,0.72,-0.014,-0.172,0.714]] },
    vakt3: { kalla: '14_01.bvh 44.99–45.89 s', loop: true, fart: 0.165, vakt: [], rutor: [[0.834,-1.248,0.147,0.327,0.073,-0.131,-0.009,0.074,-2.165,-0.21,-0.141,-2.149,-0.487,0.225,0.873,0.021,-0.167,0.615],[0.832,-1.257,0.15,0.328,0.085,-0.133,-0.007,0.061,-2.173,-0.212,-0.165,-2.156,-0.481,0.213,0.884,0.027,-0.18,0.609],[0.833,-1.262,0.158,0.338,0.086,-0.134,-0.001,0.06,-2.178,-0.214,-0.176,-2.156,-0.473,0.202,0.882,0.038,-0.199,0.593],[0.833,-1.262,0.176,0.35,0.083,-0.132,0.003,0.063,-2.18,-0.214,-0.183,-2.154,-0.476,0.197,0.887,0.045,-0.218,0.576],[0.832,-1.252,0.204,0.349,0.077,-0.129,-0.007,0.069,-2.177,-0.215,-0.186,-2.159,-0.49,0.196,0.904,0.049,-0.234,0.569],[0.831,-1.235,0.238,0.346,0.065,-0.122,-0.037,0.079,-2.17,-0.214,-0.183,-2.164,-0.509,0.195,0.931,0.048,-0.245,0.571],[0.828,-1.211,0.27,0.337,0.049,-0.11,-0.087,0.097,-2.161,-0.21,-0.181,-2.174,-0.529,0.192,0.962,0.049,-0.249,0.574],[0.823,-1.178,0.296,0.319,0.031,-0.096,-0.154,0.118,-2.151,-0.206,-0.171,-2.177,-0.546,0.184,0.992,0.057,-0.246,0.573],[0.819,-1.141,0.314,0.291,0.008,-0.079,-0.226,0.146,-2.143,-0.203,-0.155,-2.179,-0.556,0.17,1.013,0.073,-0.235,0.568],[0.818,-1.105,0.326,0.253,-0.015,-0.064,-0.299,0.176,-2.137,-0.203,-0.136,-2.179,-0.556,0.158,1.018,0.092,-0.217,0.568],[0.817,-1.072,0.334,0.214,-0.035,-0.055,-0.365,0.2,-2.133,-0.215,-0.112,-2.17,-0.554,0.153,1.014,0.099,-0.199,0.581],[0.814,-1.049,0.342,0.188,-0.045,-0.052,-0.421,0.205,-2.127,-0.236,-0.091,-2.153,-0.559,0.156,1.014,0.091,-0.183,0.61],[0.812,-1.046,0.35,0.171,-0.048,-0.056,-0.449,0.201,-2.127,-0.254,-0.078,-2.143,-0.566,0.166,1.016,0.064,-0.174,0.654],[0.811,-1.058,0.356,0.162,-0.047,-0.06,-0.454,0.193,-2.131,-0.266,-0.07,-2.14,-0.573,0.179,1.017,0.03,-0.161,0.698],[0.81,-1.081,0.357,0.175,-0.055,-0.06,-0.453,0.183,-2.133,-0.261,-0.062,-2.141,-0.572,0.19,1.016,0.005,-0.16,0.725],[0.811,-1.107,0.354,0.19,-0.061,-0.058,-0.446,0.174,-2.132,-0.247,-0.054,-2.145,-0.564,0.201,1.01,-0.005,-0.162,0.726],[0.815,-1.113,0.344,0.188,-0.053,-0.048,-0.434,0.159,-2.128,-0.224,-0.055,-2.155,-0.561,0.208,1,0.005,-0.159,0.703],[0.821,-1.109,0.332,0.181,-0.041,-0.034,-0.412,0.142,-2.13,-0.199,-0.059,-2.164,-0.559,0.212,0.989,0.023,-0.152,0.669],[0.826,-1.105,0.321,0.174,-0.03,-0.025,-0.383,0.128,-2.132,-0.177,-0.064,-2.173,-0.555,0.218,0.973,0.04,-0.145,0.636],[0.83,-1.105,0.311,0.174,-0.021,-0.02,-0.353,0.119,-2.136,-0.158,-0.072,-2.186,-0.546,0.222,0.949,0.053,-0.143,0.608],[0.832,-1.106,0.3,0.172,-0.008,-0.018,-0.319,0.111,-2.14,-0.135,-0.088,-2.202,-0.533,0.222,0.918,0.059,-0.147,0.591],[0.834,-1.111,0.29,0.179,0.001,-0.018,-0.287,0.108,-2.142,-0.115,-0.099,-2.217,-0.514,0.219,0.884,0.056,-0.155,0.585],[0.838,-1.117,0.281,0.197,0.011,-0.019,-0.256,0.106,-2.143,-0.093,-0.113,-2.236,-0.495,0.213,0.852,0.044,-0.165,0.592],[0.843,-1.126,0.274,0.202,0.021,-0.025,-0.229,0.108,-2.141,-0.078,-0.132,-2.25,-0.479,0.207,0.825,0.025,-0.174,0.61],[0.849,-1.138,0.267,0.21,0.026,-0.032,-0.206,0.119,-2.144,-0.07,-0.142,-2.264,-0.462,0.2,0.8,0.004,-0.182,0.632],[0.854,-1.149,0.263,0.22,0.027,-0.044,-0.192,0.133,-2.15,-0.068,-0.147,-2.274,-0.446,0.193,0.775,-0.013,-0.187,0.648],[0.857,-1.152,0.259,0.229,0.028,-0.054,-0.187,0.147,-2.158,-0.069,-0.148,-2.281,-0.436,0.19,0.755,-0.023,-0.186,0.649],[0.859,-1.144,0.255,0.225,0.03,-0.064,-0.185,0.156,-2.167,-0.077,-0.144,-2.283,-0.433,0.188,0.743,-0.024,-0.182,0.633],[0.859,-1.132,0.247,0.217,0.037,-0.071,-0.186,0.16,-2.176,-0.085,-0.141,-2.28,-0.436,0.187,0.744,-0.021,-0.177,0.613],[0.857,-1.118,0.238,0.21,0.043,-0.074,-0.19,0.161,-2.182,-0.093,-0.139,-2.276,-0.441,0.186,0.756,-0.016,-0.17,0.614],[0.855,-1.104,0.231,0.207,0.046,-0.08,-0.207,0.159,-2.183,-0.103,-0.134,-2.27,-0.446,0.186,0.773,-0.011,-0.163,0.635],[0.853,-1.091,0.227,0.204,0.05,-0.087,-0.223,0.151,-2.186,-0.118,-0.129,-2.262,-0.451,0.186,0.788,-0.012,-0.156,0.655],[0.851,-1.079,0.226,0.205,0.052,-0.094,-0.241,0.139,-2.186,-0.133,-0.124,-2.257,-0.454,0.184,0.797,-0.012,-0.149,0.671],[0.85,-1.067,0.221,0.204,0.054,-0.099,-0.255,0.128,-2.187,-0.146,-0.121,-2.249,-0.456,0.181,0.806,-0.01,-0.14,0.683],[0.85,-1.055,0.214,0.198,0.056,-0.103,-0.258,0.121,-2.189,-0.158,-0.117,-2.242,-0.458,0.175,0.815,-0.005,-0.131,0.689],[0.85,-1.05,0.206,0.202,0.054,-0.109,-0.253,0.118,-2.189,-0.166,-0.109,-2.239,-0.456,0.17,0.819,-0.002,-0.127,0.694],[0.851,-1.049,0.2,0.209,0.052,-0.115,-0.245,0.123,-2.189,-0.17,-0.103,-2.239,-0.449,0.167,0.817,0,-0.127,0.699],[0.852,-1.054,0.195,0.219,0.051,-0.122,-0.231,0.131,-2.19,-0.171,-0.102,-2.239,-0.439,0.167,0.809,0.002,-0.132,0.697],[0.853,-1.063,0.189,0.229,0.053,-0.125,-0.208,0.138,-2.188,-0.17,-0.1,-2.243,-0.428,0.169,0.801,0.007,-0.14,0.687],[0.854,-1.075,0.182,0.241,0.056,-0.125,-0.18,0.144,-2.184,-0.167,-0.1,-2.245,-0.419,0.17,0.796,0.015,-0.149,0.667],[0.854,-1.09,0.174,0.256,0.059,-0.122,-0.144,0.148,-2.176,-0.161,-0.108,-2.249,-0.415,0.169,0.797,0.026,-0.159,0.638],[0.853,-1.102,0.167,0.268,0.06,-0.121,-0.11,0.156,-2.163,-0.157,-0.111,-2.246,-0.417,0.171,0.802,0.037,-0.166,0.605],[0.851,-1.118,0.163,0.282,0.059,-0.121,-0.081,0.165,-2.15,-0.155,-0.109,-2.238,-0.424,0.175,0.809,0.048,-0.173,0.57],[0.849,-1.135,0.156,0.299,0.058,-0.117,-0.05,0.175,-2.139,-0.148,-0.11,-2.231,-0.434,0.182,0.818,0.058,-0.177,0.538],[0.846,-1.149,0.153,0.309,0.057,-0.114,-0.021,0.179,-2.133,-0.146,-0.112,-2.223,-0.449,0.192,0.831,0.065,-0.178,0.515],[0.848,-1.162,0.149,0.318,0.057,-0.111,0.006,0.181,-2.132,-0.147,-0.115,-2.213,-0.466,0.203,0.847,0.067,-0.174,0.506],[0.849,-1.175,0.147,0.323,0.056,-0.108,0.026,0.177,-2.133,-0.155,-0.119,-2.2,-0.477,0.212,0.861,0.062,-0.171,0.509],[0.85,-1.185,0.145,0.328,0.057,-0.106,0.041,0.167,-2.138,-0.166,-0.122,-2.184,-0.487,0.221,0.869,0.054,-0.166,0.517],[0.851,-1.193,0.143,0.326,0.056,-0.105,0.047,0.156,-2.142,-0.178,-0.121,-2.17,-0.493,0.228,0.866,0.047,-0.163,0.524],[0.852,-1.204,0.142,0.327,0.051,-0.108,0.046,0.146,-2.147,-0.187,-0.114,-2.156,-0.495,0.234,0.854,0.037,-0.161,0.531],[0.85,-1.212,0.144,0.326,0.048,-0.111,0.04,0.134,-2.156,-0.196,-0.107,-2.145,-0.494,0.238,0.835,0.026,-0.157,0.552],[0.844,-1.221,0.145,0.327,0.045,-0.116,0.026,0.123,-2.156,-0.199,-0.108,-2.144,-0.492,0.239,0.817,0.022,-0.155,0.584],[0.84,-1.232,0.147,0.332,0.049,-0.122,0.013,0.11,-2.164,-0.2,-0.119,-2.147,-0.486,0.237,0.818,0.017,-0.155,0.603],[0.837,-1.24,0.147,0.33,0.059,-0.127,-0.001,0.093,-2.165,-0.203,-0.132,-2.148,-0.485,0.232,0.844,0.019,-0.159,0.611]] },
    vakt4: { kalla: '13_17.bvh 25.38–26.31 s', loop: true, fart: 0.062, vakt: [], rutor: [[0.757,-0.737,0.191,0.118,0.052,0.116,-0.505,0.131,-2.276,-0.704,-0.043,-2.106,-0.601,0.382,1.134,-0.381,-0.435,1.092],[0.756,-0.733,0.165,0.114,0.055,0.121,-0.523,0.143,-2.272,-0.731,-0.035,-2.082,-0.607,0.393,1.128,-0.374,-0.443,1.076],[0.755,-0.736,0.135,0.111,0.059,0.125,-0.534,0.154,-2.263,-0.752,-0.038,-2.061,-0.609,0.408,1.115,-0.357,-0.441,1.059],[0.755,-0.756,0.099,0.117,0.059,0.122,-0.535,0.16,-2.253,-0.762,-0.046,-2.042,-0.602,0.426,1.088,-0.339,-0.436,1.051],[0.757,-0.793,0.057,0.133,0.058,0.113,-0.524,0.158,-2.241,-0.76,-0.052,-2.024,-0.581,0.445,1.051,-0.318,-0.428,1.061],[0.758,-0.841,0.004,0.157,0.058,0.1,-0.502,0.15,-2.229,-0.742,-0.063,-2.009,-0.55,0.465,1.016,-0.292,-0.413,1.085],[0.755,-0.89,-0.058,0.179,0.057,0.082,-0.478,0.137,-2.217,-0.712,-0.074,-1.996,-0.519,0.482,1.003,-0.258,-0.39,1.105],[0.75,-0.933,-0.126,0.196,0.052,0.066,-0.463,0.122,-2.197,-0.677,-0.081,-1.983,-0.501,0.493,1.015,-0.222,-0.36,1.123],[0.744,-0.967,-0.2,0.219,0.034,0.052,-0.465,0.106,-2.168,-0.638,-0.083,-1.974,-0.499,0.494,1.048,-0.19,-0.33,1.147],[0.734,-0.992,-0.282,0.239,0.016,0.039,-0.471,0.086,-2.137,-0.596,-0.086,-1.973,-0.51,0.497,1.096,-0.165,-0.301,1.174],[0.721,-1.014,-0.37,0.267,0.008,0.026,-0.47,0.064,-2.117,-0.558,-0.1,-1.986,-0.529,0.51,1.149,-0.151,-0.277,1.2],[0.707,-1.026,-0.444,0.286,0.002,0.006,-0.469,0.049,-2.113,-0.54,-0.107,-2.006,-0.555,0.534,1.193,-0.148,-0.259,1.224],[0.697,-1.028,-0.489,0.295,-0.006,-0.013,-0.485,0.046,-2.124,-0.554,-0.104,-2.03,-0.58,0.56,1.219,-0.152,-0.248,1.239],[0.689,-1.031,-0.508,0.303,-0.015,-0.027,-0.516,0.056,-2.147,-0.588,-0.097,-2.059,-0.606,0.588,1.231,-0.165,-0.243,1.25],[0.683,-1.027,-0.513,0.302,-0.034,-0.042,-0.542,0.056,-2.175,-0.627,-0.09,-2.093,-0.634,0.611,1.235,-0.173,-0.235,1.261],[0.68,-1.024,-0.504,0.3,-0.044,-0.051,-0.57,0.054,-2.199,-0.667,-0.093,-2.132,-0.658,0.628,1.233,-0.175,-0.231,1.268],[0.678,-1.021,-0.484,0.304,-0.055,-0.051,-0.596,0.049,-2.218,-0.702,-0.099,-2.168,-0.68,0.642,1.231,-0.172,-0.23,1.271],[0.675,-1.015,-0.45,0.311,-0.068,-0.042,-0.618,0.04,-2.229,-0.732,-0.111,-2.2,-0.703,0.655,1.231,-0.165,-0.233,1.27],[0.671,-1.006,-0.406,0.309,-0.081,-0.028,-0.629,0.036,-2.238,-0.756,-0.118,-2.226,-0.724,0.669,1.234,-0.157,-0.238,1.27],[0.667,-0.998,-0.353,0.309,-0.089,-0.007,-0.634,0.029,-2.243,-0.773,-0.127,-2.243,-0.746,0.678,1.243,-0.153,-0.243,1.27],[0.665,-0.99,-0.292,0.312,-0.09,0.017,-0.629,0.015,-2.242,-0.777,-0.135,-2.251,-0.764,0.678,1.257,-0.153,-0.249,1.272],[0.666,-0.977,-0.224,0.294,-0.093,0.037,-0.619,0.01,-2.238,-0.781,-0.132,-2.252,-0.779,0.665,1.275,-0.154,-0.254,1.276],[0.669,-0.964,-0.15,0.289,-0.099,0.058,-0.606,0.002,-2.232,-0.772,-0.131,-2.25,-0.792,0.642,1.293,-0.16,-0.259,1.282],[0.674,-0.951,-0.07,0.281,-0.1,0.077,-0.596,0.001,-2.225,-0.76,-0.132,-2.241,-0.801,0.609,1.305,-0.174,-0.269,1.294],[0.681,-0.941,0.013,0.269,-0.096,0.09,-0.581,-0.005,-2.218,-0.746,-0.125,-2.224,-0.803,0.575,1.304,-0.194,-0.277,1.31],[0.693,-0.924,0.098,0.257,-0.101,0.094,-0.564,-0.002,-2.21,-0.73,-0.115,-2.206,-0.8,0.534,1.286,-0.219,-0.283,1.333],[0.707,-0.905,0.179,0.244,-0.103,0.103,-0.542,0.005,-2.209,-0.713,-0.105,-2.183,-0.791,0.49,1.256,-0.25,-0.29,1.36],[0.721,-0.878,0.245,0.224,-0.096,0.117,-0.517,0.013,-2.205,-0.691,-0.091,-2.157,-0.786,0.454,1.216,-0.276,-0.287,1.382],[0.735,-0.848,0.296,0.203,-0.087,0.135,-0.49,0.024,-2.196,-0.663,-0.077,-2.131,-0.775,0.424,1.166,-0.291,-0.284,1.392],[0.747,-0.83,0.335,0.196,-0.076,0.154,-0.473,0.034,-2.187,-0.633,-0.064,-2.106,-0.756,0.41,1.112,-0.299,-0.287,1.391],[0.757,-0.828,0.368,0.209,-0.069,0.174,-0.467,0.044,-2.181,-0.616,-0.066,-2.079,-0.735,0.404,1.062,-0.3,-0.297,1.375],[0.767,-0.836,0.387,0.241,-0.07,0.196,-0.467,0.048,-2.176,-0.592,-0.052,-2.069,-0.702,0.399,1.011,-0.293,-0.305,1.347],[0.779,-0.84,0.393,0.239,-0.066,0.217,-0.459,0.063,-2.186,-0.574,-0.029,-2.069,-0.666,0.394,0.956,-0.286,-0.315,1.317],[0.789,-0.841,0.394,0.249,-0.063,0.234,-0.453,0.075,-2.203,-0.556,-0.017,-2.082,-0.631,0.388,0.899,-0.282,-0.319,1.288],[0.8,-0.838,0.394,0.237,-0.055,0.24,-0.454,0.088,-2.224,-0.549,-0.001,-2.105,-0.599,0.382,0.842,-0.28,-0.322,1.262],[0.809,-0.831,0.396,0.232,-0.05,0.239,-0.469,0.105,-2.247,-0.552,0.009,-2.126,-0.569,0.376,0.784,-0.282,-0.327,1.24],[0.816,-0.824,0.397,0.224,-0.047,0.23,-0.489,0.127,-2.271,-0.566,0.014,-2.147,-0.546,0.374,0.73,-0.292,-0.333,1.227],[0.821,-0.817,0.396,0.213,-0.045,0.215,-0.505,0.144,-2.294,-0.581,0.015,-2.167,-0.529,0.373,0.69,-0.303,-0.338,1.216],[0.823,-0.813,0.395,0.206,-0.043,0.195,-0.52,0.159,-2.315,-0.6,0.009,-2.187,-0.521,0.372,0.677,-0.312,-0.346,1.205],[0.821,-0.809,0.393,0.201,-0.038,0.173,-0.532,0.168,-2.331,-0.622,-0.004,-2.204,-0.524,0.372,0.702,-0.322,-0.354,1.192],[0.815,-0.804,0.389,0.192,-0.027,0.153,-0.538,0.171,-2.338,-0.646,-0.02,-2.214,-0.539,0.373,0.764,-0.33,-0.361,1.171],[0.803,-0.802,0.386,0.183,-0.016,0.133,-0.536,0.169,-2.34,-0.67,-0.033,-2.213,-0.559,0.375,0.858,-0.334,-0.366,1.138],[0.789,-0.803,0.379,0.175,-0.007,0.115,-0.526,0.164,-2.337,-0.687,-0.047,-2.209,-0.578,0.375,0.962,-0.333,-0.366,1.088],[0.774,-0.805,0.371,0.168,0,0.097,-0.509,0.157,-2.329,-0.697,-0.058,-2.195,-0.587,0.369,1.055,-0.325,-0.367,1.022],[0.777,-0.809,0.358,0.166,0.006,0.085,-0.483,0.144,-2.319,-0.695,-0.067,-2.179,-0.581,0.36,1.118,-0.312,-0.365,0.961],[0.779,-0.818,0.341,0.172,-0.001,0.077,-0.455,0.144,-2.309,-0.685,-0.068,-2.162,-0.553,0.34,1.135,-0.302,-0.368,0.946],[0.775,-0.826,0.321,0.175,-0.003,0.071,-0.426,0.139,-2.299,-0.668,-0.064,-2.142,-0.512,0.316,1.116,-0.292,-0.371,0.951],[0.779,-0.825,0.301,0.162,0.003,0.066,-0.396,0.129,-2.298,-0.65,-0.06,-2.128,-0.472,0.296,1.084,-0.277,-0.37,0.942],[0.782,-0.808,0.284,0.138,0.02,0.062,-0.372,0.112,-2.3,-0.634,-0.068,-2.119,-0.458,0.296,1.066,-0.259,-0.359,0.935],[0.779,-0.782,0.273,0.107,0.034,0.055,-0.359,0.102,-2.305,-0.624,-0.071,-2.117,-0.474,0.311,1.073,-0.253,-0.346,0.946],[0.772,-0.756,0.266,0.084,0.04,0.05,-0.359,0.094,-2.307,-0.618,-0.071,-2.122,-0.505,0.33,1.095,-0.258,-0.338,0.973],[0.766,-0.736,0.262,0.074,0.034,0.051,-0.377,0.098,-2.307,-0.618,-0.063,-2.13,-0.543,0.345,1.119,-0.276,-0.34,1.007],[0.762,-0.73,0.254,0.081,0.029,0.062,-0.402,0.103,-2.301,-0.621,-0.054,-2.133,-0.566,0.353,1.133,-0.295,-0.356,1.037],[0.76,-0.734,0.243,0.095,0.035,0.079,-0.431,0.105,-2.294,-0.629,-0.052,-2.133,-0.58,0.359,1.139,-0.319,-0.377,1.06],[0.758,-0.738,0.23,0.108,0.042,0.096,-0.459,0.109,-2.286,-0.647,-0.051,-2.128,-0.591,0.366,1.139,-0.349,-0.399,1.081],[0.758,-0.74,0.212,0.112,0.048,0.108,-0.482,0.12,-2.279,-0.674,-0.045,-2.12,-0.597,0.374,1.137,-0.373,-0.42,1.095]] },
    ga: { kalla: '82_11.bvh 2.73–3.97 s', loop: true, fart: 1.014, vakt: [], rutor: [[0.906,-0.025,0.09,0.119,-0.062,0.074,0.102,0.13,-0.063,-0.096,-0.057,-0.596,-0.542,-0.007,0.41,0.307,0.052,0.03],[0.904,-0.028,0.093,0.12,-0.066,0.064,0.099,0.136,-0.057,-0.096,-0.052,-0.603,-0.542,-0.004,0.407,0.325,0.051,0.03],[0.902,-0.036,0.093,0.122,-0.07,0.058,0.096,0.139,-0.048,-0.092,-0.046,-0.609,-0.534,0.001,0.411,0.344,0.046,0.03],[0.903,-0.039,0.091,0.125,-0.074,0.05,0.09,0.142,-0.041,-0.084,-0.04,-0.611,-0.52,0.007,0.42,0.364,0.045,0.03],[0.901,-0.042,0.086,0.118,-0.079,0.047,0.09,0.142,-0.039,-0.073,-0.029,-0.604,-0.503,0.006,0.435,0.386,0.041,0.03],[0.903,-0.051,0.076,0.123,-0.087,0.045,0.095,0.145,-0.043,-0.062,-0.015,-0.591,-0.496,0.006,0.452,0.407,0.035,0.03],[0.905,-0.063,0.066,0.127,-0.093,0.045,0.095,0.145,-0.045,-0.052,-0.002,-0.562,-0.486,0.008,0.463,0.427,0.027,0.03],[0.908,-0.065,0.048,0.12,-0.103,0.059,0.109,0.147,-0.056,-0.03,0.017,-0.55,-0.467,0.005,0.461,0.445,0.023,0.03],[0.911,-0.068,0.038,0.116,-0.114,0.054,0.11,0.151,-0.067,-0.011,0.039,-0.533,-0.443,0,0.457,0.464,0.019,0.03],[0.914,-0.063,0.024,0.098,-0.121,0.061,0.116,0.15,-0.082,0.003,0.056,-0.496,-0.426,-0.008,0.464,0.487,0.017,0.03],[0.916,-0.053,0.018,0.079,-0.125,0.057,0.111,0.146,-0.095,0.002,0.067,-0.445,-0.411,-0.015,0.477,0.439,0.021,0.156],[0.919,-0.04,0.015,0.057,-0.127,0.058,0.098,0.144,-0.102,0,0.076,-0.39,-0.394,-0.022,0.484,0.345,0.025,0.359],[0.922,-0.032,0.008,0.043,-0.133,0.061,0.09,0.146,-0.116,0.005,0.089,-0.347,-0.372,-0.028,0.479,0.279,0.024,0.506],[0.925,-0.029,0.006,0.033,-0.137,0.057,0.073,0.149,-0.126,0.018,0.101,-0.326,-0.347,-0.033,0.467,0.216,0.021,0.635],[0.928,-0.031,0.007,0.027,-0.14,0.048,0.051,0.152,-0.139,0.025,0.109,-0.306,-0.32,-0.036,0.452,0.156,0.016,0.749],[0.931,-0.034,0.011,0.02,-0.143,0.04,0.031,0.156,-0.159,0.032,0.118,-0.292,-0.294,-0.04,0.435,0.1,0.009,0.848],[0.933,-0.037,0.011,0.017,-0.144,0.036,0.006,0.156,-0.172,0.03,0.124,-0.26,-0.266,-0.045,0.42,0.045,0.002,0.93],[0.935,-0.033,0.012,0.006,-0.142,0.035,-0.011,0.159,-0.193,0.037,0.127,-0.244,-0.245,-0.05,0.41,-0.003,0.003,0.997],[0.936,-0.034,0.016,0.004,-0.137,0.035,-0.039,0.156,-0.216,0.037,0.126,-0.229,-0.226,-0.054,0.411,-0.052,0.002,1.048],[0.935,-0.025,0.015,-0.017,-0.132,0.037,-0.058,0.154,-0.239,0.043,0.124,-0.216,-0.212,-0.058,0.419,-0.097,0.006,1.084],[0.934,-0.024,0.016,-0.024,-0.128,0.04,-0.079,0.154,-0.267,0.054,0.123,-0.222,-0.198,-0.061,0.428,-0.143,0.008,1.108],[0.933,-0.019,0.016,-0.036,-0.124,0.042,-0.1,0.154,-0.295,0.061,0.118,-0.218,-0.189,-0.064,0.441,-0.187,0.011,1.118],[0.93,-0.01,0.015,-0.053,-0.121,0.043,-0.124,0.152,-0.317,0.068,0.117,-0.215,-0.181,-0.066,0.459,-0.226,0.016,1.114],[0.928,0,0.014,-0.069,-0.118,0.052,-0.147,0.154,-0.34,0.083,0.112,-0.23,-0.174,-0.068,0.481,-0.262,0.02,1.095],[0.925,-0.001,0.015,-0.07,-0.114,0.047,-0.172,0.151,-0.36,0.095,0.108,-0.24,-0.168,-0.07,0.502,-0.297,0.021,1.064],[0.922,0.002,0.013,-0.077,-0.111,0.056,-0.192,0.151,-0.384,0.106,0.105,-0.249,-0.158,-0.073,0.517,-0.327,0.021,1.022],[0.921,0.002,0.014,-0.081,-0.109,0.049,-0.211,0.152,-0.415,0.114,0.103,-0.259,-0.143,-0.075,0.523,-0.354,0.022,0.966],[0.919,0.002,0.012,-0.084,-0.106,0.05,-0.23,0.15,-0.433,0.123,0.098,-0.263,-0.125,-0.076,0.524,-0.373,0.022,0.896],[0.917,0,0.011,-0.089,-0.103,0.056,-0.244,0.151,-0.456,0.128,0.093,-0.27,-0.102,-0.077,0.514,-0.386,0.023,0.813],[0.918,-0.004,0.009,-0.086,-0.104,0.047,-0.258,0.153,-0.478,0.134,0.094,-0.275,-0.071,-0.079,0.489,-0.395,0.021,0.718],[0.911,-0.007,0.009,-0.087,-0.102,0.053,-0.272,0.153,-0.498,0.141,0.091,-0.284,-0.038,-0.079,0.455,-0.396,0.023,0.613],[0.909,-0.009,0.007,-0.091,-0.103,0.041,-0.283,0.156,-0.514,0.141,0.093,-0.281,-0.004,-0.079,0.423,-0.389,0.024,0.499],[0.909,-0.005,0.005,-0.096,-0.102,0.039,-0.289,0.156,-0.53,0.142,0.094,-0.281,0.032,-0.077,0.385,-0.375,0.025,0.381],[0.909,-0.002,0.001,-0.102,-0.103,0.036,-0.291,0.156,-0.547,0.141,0.096,-0.273,0.071,-0.076,0.339,-0.355,0.024,0.262],[0.909,0.001,-0.001,-0.111,-0.104,0.033,-0.295,0.158,-0.557,0.138,0.098,-0.267,0.112,-0.074,0.292,-0.322,0.022,0.132],[0.907,0.006,-0.003,-0.117,-0.104,0.032,-0.296,0.156,-0.566,0.141,0.102,-0.276,0.149,-0.071,0.25,-0.296,0.021,0.03],[0.904,0.011,-0.002,-0.119,-0.105,0.023,-0.303,0.155,-0.569,0.135,0.105,-0.272,0.183,-0.068,0.217,-0.312,0.023,0.03],[0.901,0.008,-0.001,-0.117,-0.105,0.022,-0.306,0.153,-0.566,0.137,0.106,-0.275,0.209,-0.067,0.197,-0.319,0.028,0.03],[0.899,0.009,0.002,-0.112,-0.102,0.012,-0.313,0.144,-0.558,0.14,0.108,-0.288,0.231,-0.065,0.191,-0.315,0.03,0.03],[0.898,0.009,0.001,-0.111,-0.101,0.007,-0.311,0.138,-0.548,0.124,0.11,-0.263,0.256,-0.063,0.179,-0.302,0.034,0.03],[0.899,0.008,-0.001,-0.113,-0.102,0.008,-0.303,0.133,-0.536,0.121,0.111,-0.251,0.291,-0.06,0.144,-0.337,0.039,0.132],[0.9,0.007,-0.004,-0.112,-0.1,0.01,-0.295,0.125,-0.515,0.119,0.11,-0.246,0.331,-0.056,0.098,-0.372,0.044,0.226],[0.901,0.004,-0.009,-0.108,-0.094,0.011,-0.28,0.111,-0.496,0.116,0.106,-0.233,0.357,-0.051,0.089,-0.381,0.048,0.275],[0.901,0.003,-0.014,-0.105,-0.089,0.013,-0.265,0.098,-0.471,0.116,0.102,-0.233,0.359,-0.047,0.128,-0.383,0.053,0.309],[0.903,0.001,-0.018,-0.109,-0.086,0.014,-0.245,0.087,-0.445,0.111,0.099,-0.23,0.352,-0.041,0.177,-0.379,0.056,0.337],[0.905,0.004,-0.025,-0.112,-0.086,0.017,-0.222,0.079,-0.419,0.111,0.102,-0.23,0.341,-0.034,0.233,-0.37,0.059,0.361],[0.906,0.013,-0.03,-0.122,-0.086,0.02,-0.2,0.069,-0.391,0.115,0.103,-0.241,0.323,-0.025,0.3,-0.357,0.059,0.377],[0.91,0.025,-0.033,-0.13,-0.083,0.019,-0.181,0.058,-0.356,0.109,0.104,-0.239,0.295,-0.013,0.379,-0.333,0.062,0.38],[0.913,0.035,-0.033,-0.135,-0.081,0.017,-0.164,0.049,-0.325,0.105,0.104,-0.245,0.259,-0.004,0.464,-0.308,0.065,0.372],[0.917,0.045,-0.035,-0.138,-0.076,0.015,-0.155,0.038,-0.282,0.107,0.101,-0.26,0.219,0.005,0.551,-0.278,0.068,0.356],[0.92,0.05,-0.033,-0.133,-0.069,0.012,-0.148,0.027,-0.241,0.107,0.096,-0.281,0.177,0.012,0.64,-0.244,0.073,0.33],[0.924,0.048,-0.032,-0.117,-0.062,0.007,-0.144,0.016,-0.198,0.107,0.087,-0.292,0.136,0.014,0.726,-0.207,0.076,0.298],[0.927,0.046,-0.032,-0.098,-0.057,0.011,-0.142,0.01,-0.163,0.112,0.08,-0.316,0.096,0.015,0.805,-0.172,0.08,0.266],[0.929,0.044,-0.029,-0.083,-0.049,0.008,-0.145,0.002,-0.122,0.105,0.07,-0.325,0.056,0.013,0.88,-0.129,0.082,0.217],[0.932,0.036,-0.026,-0.066,-0.042,0.013,-0.144,-0.002,-0.091,0.094,0.057,-0.331,0.013,0.01,0.946,-0.08,0.086,0.153],[0.935,0.033,-0.025,-0.05,-0.04,0.02,-0.139,0.001,-0.063,0.088,0.049,-0.339,-0.028,0.008,0.998,-0.026,0.089,0.081],[0.935,0.025,-0.027,-0.033,-0.039,0.028,-0.132,0.009,-0.035,0.073,0.042,-0.331,-0.073,0.003,1.041,0.016,0.09,0.03],[0.933,0.021,-0.027,-0.015,-0.036,0.035,-0.121,0.012,-0.024,0.065,0.033,-0.341,-0.117,0.002,1.073,0.038,0.096,0.03],[0.933,0.017,-0.027,-0.003,-0.039,0.044,-0.096,0.019,-0.041,0.047,0.03,-0.335,-0.159,0.001,1.093,0.052,0.095,0.03],[0.932,0.014,-0.005,0.008,-0.038,0.059,-0.07,0.023,-0.056,0.028,0.022,-0.344,-0.203,0.005,1.116,0.067,0.088,0.03],[0.931,-0.001,0.044,0.039,-0.038,0.084,-0.055,0.024,-0.057,0.005,0.008,-0.374,-0.252,0.004,1.144,0.065,0.07,0.049],[0.93,-0.008,0.087,0.067,-0.039,0.1,-0.042,0.03,-0.062,-0.014,-0.009,-0.411,-0.3,0,1.162,0.08,0.053,0.038],[0.928,-0.008,0.096,0.078,-0.04,0.109,-0.024,0.04,-0.071,-0.026,-0.022,-0.426,-0.346,-0.006,1.154,0.061,0.05,0.11],[0.926,-0.009,0.098,0.09,-0.041,0.108,-0.008,0.048,-0.082,-0.04,-0.032,-0.436,-0.387,-0.011,1.129,0.066,0.052,0.135],[0.924,-0.007,0.098,0.097,-0.04,0.108,0.01,0.056,-0.093,-0.048,-0.041,-0.459,-0.423,-0.016,1.087,0.08,0.054,0.136],[0.923,-0.006,0.101,0.105,-0.041,0.104,0.021,0.064,-0.096,-0.057,-0.048,-0.478,-0.452,-0.021,1.028,0.116,0.056,0.106],[0.922,-0.006,0.101,0.11,-0.042,0.103,0.034,0.073,-0.099,-0.067,-0.056,-0.499,-0.475,-0.025,0.954,0.168,0.057,0.04],[0.919,-0.009,0.102,0.118,-0.046,0.102,0.043,0.085,-0.096,-0.079,-0.058,-0.506,-0.49,-0.026,0.867,0.19,0.057,0.03],[0.917,-0.006,0.099,0.119,-0.049,0.104,0.057,0.093,-0.097,-0.083,-0.06,-0.517,-0.502,-0.027,0.771,0.207,0.059,0.03],[0.913,-0.01,0.102,0.121,-0.051,0.097,0.062,0.101,-0.091,-0.092,-0.062,-0.533,-0.508,-0.026,0.673,0.222,0.059,0.03],[0.91,-0.01,0.099,0.121,-0.056,0.092,0.073,0.113,-0.085,-0.094,-0.06,-0.547,-0.513,-0.024,0.58,0.239,0.059,0.03],[0.907,-0.014,0.097,0.126,-0.06,0.093,0.082,0.123,-0.08,-0.096,-0.058,-0.558,-0.517,-0.019,0.503,0.252,0.058,0.03],[0.907,-0.019,0.098,0.125,-0.06,0.08,0.087,0.124,-0.078,-0.102,-0.059,-0.566,-0.526,-0.014,0.45,0.269,0.056,0.03],[0.907,-0.022,0.092,0.123,-0.062,0.079,0.099,0.129,-0.072,-0.096,-0.058,-0.585,-0.534,-0.01,0.421,0.288,0.054,0.03]] },
    jogg: { kalla: '16_35.bvh 0.08–0.88 s', loop: true, fart: 2.972, vakt: [], rutor: [[0.944,0.005,0.29,0.171,0.108,-0.207,0.476,0.049,-1.796,0.063,-0.084,-2.161,-0.59,-0.018,1.284,0.332,0.066,0.326],[0.951,0.011,0.273,0.179,0.107,-0.199,0.506,0.045,-1.808,0.084,-0.088,-2.147,-0.579,-0.024,1.137,0.384,0.056,0.284],[0.949,0.019,0.256,0.189,0.107,-0.192,0.528,0.047,-1.819,0.102,-0.096,-2.129,-0.561,-0.027,0.982,0.423,0.047,0.276],[0.953,0.025,0.246,0.194,0.106,-0.189,0.543,0.052,-1.834,0.119,-0.103,-2.118,-0.542,-0.026,0.829,0.45,0.041,0.295],[0.953,0.029,0.242,0.2,0.105,-0.191,0.547,0.057,-1.849,0.127,-0.111,-2.102,-0.524,-0.023,0.692,0.463,0.036,0.342],[0.951,0.028,0.238,0.204,0.099,-0.189,0.546,0.06,-1.857,0.135,-0.115,-2.084,-0.505,-0.021,0.582,0.46,0.027,0.42],[0.946,0.029,0.235,0.199,0.091,-0.195,0.545,0.067,-1.871,0.135,-0.119,-2.059,-0.491,-0.019,0.508,0.439,0.02,0.523],[0.939,0.031,0.233,0.19,0.08,-0.2,0.541,0.078,-1.885,0.132,-0.112,-2.027,-0.481,-0.019,0.474,0.405,0.015,0.647],[0.928,0.038,0.23,0.179,0.07,-0.196,0.531,0.09,-1.893,0.139,-0.102,-1.989,-0.475,-0.02,0.476,0.362,0.015,0.786],[0.916,0.044,0.235,0.163,0.056,-0.2,0.507,0.106,-1.898,0.14,-0.085,-1.955,-0.472,-0.023,0.511,0.315,0.015,0.933],[0.901,0.048,0.237,0.148,0.038,-0.199,0.488,0.127,-1.917,0.139,-0.064,-1.915,-0.475,-0.023,0.586,0.26,0.022,1.085],[0.885,0.054,0.242,0.125,0.028,-0.2,0.461,0.143,-1.931,0.148,-0.044,-1.877,-0.474,-0.026,0.687,0.194,0.031,1.238],[0.873,0.055,0.252,0.101,0.012,-0.206,0.414,0.157,-1.933,0.15,-0.015,-1.824,-0.459,-0.033,0.767,0.124,0.036,1.385],[0.868,0.043,0.267,0.095,-0.011,-0.197,0.333,0.173,-1.915,0.171,0.016,-1.818,-0.411,-0.054,0.8,0.009,0.019,1.529],[0.864,0.029,0.304,0.095,-0.03,-0.177,0.22,0.17,-1.914,0.205,0.017,-1.899,-0.365,-0.073,0.826,-0.141,0.002,1.647],[0.855,0.016,0.332,0.095,-0.035,-0.174,0.118,0.158,-1.935,0.237,0.014,-1.94,-0.327,-0.079,0.85,-0.268,-0.003,1.732],[0.85,0.018,0.33,0.082,-0.039,-0.164,0.067,0.153,-1.955,0.28,0.025,-1.928,-0.277,-0.078,0.852,-0.356,0.011,1.789],[0.85,0.034,0.333,0.041,-0.039,-0.163,0.025,0.146,-1.978,0.313,0.031,-1.925,-0.217,-0.075,0.835,-0.434,0.031,1.818],[0.854,0.04,0.341,0.006,-0.038,-0.166,-0.009,0.133,-2.01,0.342,0.032,-1.935,-0.153,-0.074,0.801,-0.508,0.043,1.815],[0.862,0.059,0.341,-0.045,-0.031,-0.171,-0.03,0.123,-2.037,0.373,0.028,-1.947,-0.086,-0.064,0.758,-0.566,0.062,1.774],[0.873,0.06,0.342,-0.074,-0.03,-0.179,-0.041,0.123,-2.057,0.404,0.028,-1.963,-0.017,-0.058,0.712,-0.609,0.068,1.706],[0.886,0.052,0.343,-0.09,-0.03,-0.189,-0.043,0.127,-2.065,0.431,0.032,-1.974,0.049,-0.053,0.665,-0.641,0.07,1.614],[0.9,0.042,0.345,-0.101,-0.031,-0.199,-0.041,0.136,-2.063,0.452,0.04,-1.98,0.109,-0.048,0.614,-0.656,0.072,1.498],[0.913,0.022,0.339,-0.104,-0.033,-0.204,-0.027,0.145,-2.048,0.479,0.047,-1.986,0.168,-0.047,0.555,-0.657,0.071,1.367],[0.924,0.002,0.332,-0.098,-0.031,-0.214,-0.013,0.154,-2.022,0.503,0.054,-1.991,0.225,-0.045,0.494,-0.647,0.071,1.223],[0.927,-0.014,0.323,-0.094,-0.028,-0.216,0.005,0.165,-1.991,0.53,0.06,-2.002,0.276,-0.043,0.445,-0.625,0.071,1.068],[0.936,-0.023,0.31,-0.093,-0.022,-0.211,0.031,0.175,-1.963,0.557,0.065,-2.015,0.317,-0.038,0.424,-0.594,0.069,0.906],[0.942,-0.029,0.307,-0.093,-0.015,-0.214,0.048,0.184,-1.932,0.568,0.066,-2.029,0.345,-0.037,0.431,-0.558,0.067,0.747],[0.945,-0.032,0.301,-0.092,-0.015,-0.211,0.067,0.198,-1.906,0.578,0.075,-2.041,0.364,-0.035,0.461,-0.518,0.063,0.598],[0.946,-0.035,0.285,-0.21,-0.017,-0.168,0.136,0.179,-1.891,0.592,-0.003,-2.052,0.373,-0.032,0.513,-0.476,0.063,0.471],[0.945,-0.035,0.296,-0.121,-0.01,-0.197,0.115,0.207,-1.858,0.569,0.059,-2.053,0.368,-0.026,0.586,-0.439,0.065,0.378],[0.942,-0.032,0.304,-0.088,-0.003,-0.21,0.113,0.219,-1.828,0.541,0.079,-2.051,0.35,-0.016,0.68,-0.407,0.069,0.325],[0.937,-0.035,0.303,-0.094,0.006,-0.209,0.137,0.21,-1.804,0.516,0.063,-2.045,0.323,-0.011,0.791,-0.386,0.075,0.317],[0.929,-0.039,0.305,-0.09,0.016,-0.212,0.153,0.203,-1.777,0.479,0.047,-2.034,0.286,-0.004,0.92,-0.374,0.086,0.351],[0.917,-0.044,0.312,-0.078,0.019,-0.212,0.165,0.203,-1.748,0.433,0.039,-2.023,0.237,0.004,1.065,-0.376,0.098,0.433],[0.904,-0.045,0.317,-0.072,0.024,-0.209,0.183,0.198,-1.727,0.388,0.027,-2.015,0.174,0.012,1.21,-0.374,0.109,0.538],[0.892,-0.05,0.325,-0.058,0.028,-0.212,0.198,0.189,-1.704,0.328,0.016,-2.001,0.111,0.018,1.346,-0.367,0.116,0.631],[0.882,-0.056,0.338,-0.039,0.039,-0.219,0.203,0.171,-1.677,0.26,-0.003,-1.994,0.04,0.029,1.481,-0.347,0.128,0.694],[0.877,-0.055,0.352,-0.03,0.056,-0.223,0.211,0.145,-1.652,0.187,-0.033,-1.99,-0.049,0.051,1.607,-0.315,0.138,0.728],[0.871,-0.053,0.359,-0.017,0.06,-0.227,0.233,0.129,-1.648,0.11,-0.052,-1.98,-0.142,0.058,1.702,-0.268,0.137,0.735],[0.871,-0.055,0.364,0.011,0.058,-0.229,0.26,0.125,-1.658,0.063,-0.051,-1.997,-0.232,0.055,1.761,-0.209,0.132,0.721],[0.873,-0.054,0.365,0.042,0.061,-0.225,0.284,0.122,-1.681,0.043,-0.047,-2.043,-0.319,0.057,1.798,-0.14,0.127,0.686],[0.879,-0.053,0.364,0.077,0.067,-0.225,0.306,0.117,-1.713,0.028,-0.046,-2.088,-0.395,0.053,1.806,-0.063,0.121,0.645],[0.886,-0.05,0.357,0.111,0.075,-0.223,0.332,0.111,-1.743,0.024,-0.05,-2.132,-0.459,0.044,1.789,0.009,0.113,0.603],[0.898,-0.049,0.348,0.142,0.081,-0.22,0.359,0.103,-1.763,0.02,-0.057,-2.161,-0.506,0.028,1.732,0.08,0.102,0.555],[0.913,-0.036,0.338,0.157,0.091,-0.219,0.386,0.089,-1.776,0.024,-0.063,-2.177,-0.555,0.016,1.642,0.147,0.093,0.501],[0.925,-0.022,0.325,0.164,0.097,-0.219,0.415,0.075,-1.785,0.03,-0.071,-2.179,-0.577,0.003,1.537,0.209,0.085,0.447],[0.935,-0.008,0.31,0.167,0.103,-0.213,0.443,0.059,-1.789,0.041,-0.078,-2.173,-0.589,-0.007,1.418,0.27,0.076,0.387]] },
    spring: { kalla: '09_01.bvh 0.13–0.85 s', loop: true, fart: 3.75, vakt: [], rutor: [[0.926,-0.041,0.309,0.092,0.054,-0.069,0.472,0.061,-1.78,-0.163,-0.279,-1.84,-0.73,0.013,1.522,0.387,0.057,0.315],[0.934,-0.037,0.283,0.103,0.052,-0.06,0.515,0.048,-1.795,-0.126,-0.294,-1.858,-0.72,0.012,1.359,0.493,0.04,0.187],[0.925,-0.016,0.263,0.1,0.052,-0.049,0.545,0.042,-1.813,-0.094,-0.305,-1.877,-0.704,0.012,1.183,0.54,0.036,0.172],[0.931,-0.015,0.26,0.106,0.044,-0.053,0.554,0.034,-1.835,-0.084,-0.31,-1.875,-0.682,0.012,0.995,0.577,0.029,0.175],[0.931,-0.012,0.265,0.11,0.038,-0.062,0.541,0.026,-1.851,-0.073,-0.312,-1.868,-0.649,0.012,0.81,0.545,0.027,0.323],[0.93,-0.053,0.273,0.15,0.022,-0.08,0.514,0.017,-1.858,-0.058,-0.31,-1.851,-0.603,0.024,0.643,0.508,-0.007,0.461],[0.925,0.017,0.267,0.078,0.032,-0.087,0.488,0.008,-1.856,-0.033,-0.309,-1.818,-0.568,-0.006,0.521,0.487,0.035,0.602],[0.921,0.023,0.27,0.069,0.018,-0.096,0.449,0.015,-1.858,-0.007,-0.292,-1.781,-0.53,-0.014,0.443,0.435,0.04,0.758],[0.915,0.009,0.274,0.08,0.005,-0.096,0.397,0.023,-1.857,0.014,-0.281,-1.725,-0.485,-0.021,0.396,0.369,0.027,0.93],[0.906,0.013,0.275,0.069,-0.01,-0.095,0.342,0.041,-1.864,0.035,-0.263,-1.665,-0.458,-0.036,0.403,0.302,0.032,1.101],[0.895,0.027,0.275,0.045,-0.02,-0.087,0.276,0.059,-1.875,0.051,-0.248,-1.601,-0.444,-0.052,0.488,0.234,0.052,1.26],[0.886,0.047,0.279,0.013,-0.023,-0.085,0.198,0.074,-1.891,0.073,-0.227,-1.543,-0.436,-0.068,0.602,0.157,0.077,1.408],[0.882,0.05,0.298,0,-0.037,-0.094,0.091,0.096,-1.904,0.09,-0.191,-1.498,-0.411,-0.079,0.679,0.068,0.082,1.55],[0.882,0.027,0.316,0.024,-0.067,-0.112,-0.025,0.135,-1.911,0.121,-0.144,-1.462,-0.365,-0.082,0.713,-0.058,0.05,1.687],[0.877,0.019,0.325,0.022,-0.06,-0.121,-0.132,0.137,-1.909,0.159,-0.131,-1.432,-0.305,-0.079,0.723,-0.174,0.048,1.775],[0.878,0.008,0.329,0.013,-0.058,-0.123,-0.22,0.138,-1.915,0.195,-0.12,-1.424,-0.237,-0.079,0.716,-0.283,0.041,1.824],[0.882,-0.012,0.333,0.002,-0.058,-0.125,-0.282,0.139,-1.937,0.223,-0.118,-1.43,-0.153,-0.083,0.687,-0.38,0.021,1.837],[0.892,-0.004,0.334,-0.04,-0.06,-0.123,-0.325,0.149,-1.966,0.251,-0.111,-1.442,-0.066,-0.081,0.637,-0.47,0.022,1.817],[0.904,0.019,0.332,-0.09,-0.053,-0.117,-0.355,0.154,-1.997,0.285,-0.11,-1.455,0.027,-0.072,0.573,-0.537,0.028,1.756],[0.913,0.041,0.333,-0.157,-0.05,-0.114,-0.364,0.184,-2.027,0.318,-0.109,-1.41,0.124,-0.062,0.508,-0.605,0.024,1.667],[0.919,0.061,0.345,-0.21,-0.045,-0.117,-0.361,0.237,-2.044,0.364,-0.091,-1.333,0.241,-0.051,0.42,-0.672,0.008,1.537],[0.925,0.063,0.347,-0.247,-0.032,-0.116,-0.338,0.278,-2.06,0.4,-0.091,-1.29,0.352,-0.039,0.306,-0.702,0,1.383],[0.934,0.039,0.333,-0.234,-0.031,-0.11,-0.318,0.299,-2.079,0.445,-0.087,-1.308,0.455,-0.042,0.181,-0.702,-0.003,1.225],[0.937,0.02,0.325,-0.219,-0.027,-0.107,-0.301,0.316,-2.087,0.48,-0.08,-1.329,0.574,-0.041,0.03,-0.684,-0.001,1.05],[0.942,0.016,0.32,-0.223,-0.02,-0.108,-0.275,0.329,-2.094,0.501,-0.076,-1.344,0.619,-0.039,0.03,-0.655,-0.002,0.872],[0.944,0.012,0.318,-0.219,-0.017,-0.11,-0.246,0.338,-2.093,0.508,-0.066,-1.357,0.592,-0.046,0.173,-0.62,0,0.705],[0.942,0.005,0.32,-0.212,-0.013,-0.121,-0.211,0.339,-2.089,0.504,-0.057,-1.37,0.558,-0.046,0.334,-0.585,0.007,0.571],[0.938,0.006,0.319,-0.214,-0.007,-0.127,-0.163,0.33,-2.071,0.489,-0.057,-1.369,0.505,-0.044,0.517,-0.551,0.013,0.478],[0.935,-0.014,0.318,-0.197,0.003,-0.131,-0.113,0.308,-2.039,0.463,-0.07,-1.369,0.442,-0.053,0.71,-0.515,0.037,0.417],[0.93,-0.026,0.316,-0.193,0.017,-0.126,-0.054,0.279,-1.999,0.433,-0.096,-1.378,0.381,-0.062,0.907,-0.471,0.055,0.381],[0.922,-0.032,0.32,-0.181,0.028,-0.125,-0.021,0.256,-1.945,0.393,-0.114,-1.395,0.308,-0.069,1.101,-0.432,0.075,0.39],[0.917,-0.045,0.322,-0.163,0.038,-0.114,0.02,0.229,-1.887,0.341,-0.136,-1.433,0.228,-0.085,1.293,-0.403,0.096,0.454],[0.903,-0.063,0.33,-0.109,0.032,-0.106,0.055,0.221,-1.835,0.278,-0.131,-1.465,0.142,-0.102,1.486,-0.394,0.117,0.559],[0.893,-0.078,0.35,-0.085,0.03,-0.114,0.088,0.201,-1.788,0.19,-0.141,-1.499,0.042,-0.121,1.657,-0.392,0.128,0.671],[0.883,-0.089,0.362,-0.073,0.04,-0.122,0.137,0.165,-1.754,0.102,-0.166,-1.532,-0.069,-0.125,1.811,-0.363,0.135,0.738],[0.88,-0.089,0.371,-0.07,0.05,-0.129,0.189,0.131,-1.728,0.005,-0.186,-1.547,-0.174,-0.109,1.921,-0.301,0.131,0.755],[0.876,-0.069,0.376,-0.075,0.053,-0.124,0.233,0.114,-1.704,-0.072,-0.189,-1.575,-0.301,-0.069,1.997,-0.238,0.13,0.751],[0.877,-0.052,0.377,-0.06,0.055,-0.118,0.266,0.107,-1.697,-0.124,-0.195,-1.618,-0.419,-0.029,2.03,-0.161,0.13,0.731],[0.88,-0.043,0.375,-0.033,0.059,-0.108,0.296,0.103,-1.703,-0.164,-0.209,-1.66,-0.517,-0.015,2.018,-0.075,0.124,0.696],[0.888,-0.097,0.366,0.059,0.038,-0.087,0.328,0.107,-1.715,-0.184,-0.22,-1.713,-0.584,-0.033,1.97,0.013,0.1,0.645],[0.898,-0.105,0.35,0.097,0.041,-0.073,0.367,0.101,-1.733,-0.18,-0.233,-1.759,-0.64,-0.025,1.892,0.107,0.082,0.58],[0.907,-0.094,0.333,0.11,0.048,-0.07,0.403,0.089,-1.747,-0.171,-0.249,-1.797,-0.685,-0.011,1.79,0.197,0.067,0.512],[0.916,-0.07,0.322,0.105,0.053,-0.07,0.438,0.073,-1.765,-0.171,-0.266,-1.824,-0.709,0.002,1.67,0.286,0.059,0.428]] },
    hugg: { kalla: '79_01.bvh 0.45–1.50 s', topp: 27, kontakt: 38, vakt: [], rutor: [[0.917,-0.01,0.171,-0.153,0.228,-0.128,-0.6,0.006,-0.918,-0.311,0.032,-0.914,0.034,0.081,0.246,0.009,-0.133,0.189],[0.915,-0.027,0.189,-0.173,0.258,-0.147,-0.606,-0.013,-0.915,-0.313,0.029,-0.915,0.019,0.074,0.279,-0.016,-0.14,0.227],[0.912,-0.049,0.205,-0.192,0.282,-0.165,-0.609,-0.028,-0.919,-0.311,0.031,-0.926,0.006,0.066,0.312,-0.042,-0.148,0.267],[0.909,-0.071,0.219,-0.215,0.303,-0.182,-0.608,-0.043,-0.921,-0.301,0.033,-0.957,-0.005,0.058,0.339,-0.072,-0.155,0.311],[0.905,-0.095,0.234,-0.237,0.318,-0.2,-0.611,-0.059,-0.932,-0.292,0.041,-1.005,-0.013,0.049,0.365,-0.103,-0.163,0.358],[0.902,-0.124,0.251,-0.252,0.33,-0.217,-0.621,-0.077,-0.951,-0.277,0.051,-1.078,-0.021,0.039,0.391,-0.137,-0.172,0.406],[0.899,-0.15,0.261,-0.269,0.337,-0.23,-0.635,-0.093,-0.973,-0.254,0.065,-1.176,-0.031,0.03,0.42,-0.165,-0.18,0.449],[0.896,-0.167,0.261,-0.29,0.345,-0.238,-0.654,-0.11,-1.011,-0.225,0.076,-1.294,-0.042,0.022,0.451,-0.189,-0.187,0.485],[0.892,-0.183,0.257,-0.309,0.348,-0.243,-0.685,-0.126,-1.057,-0.202,0.082,-1.422,-0.053,0.016,0.482,-0.207,-0.192,0.518],[0.888,-0.197,0.248,-0.324,0.346,-0.247,-0.729,-0.141,-1.112,-0.179,0.077,-1.57,-0.061,0.011,0.51,-0.224,-0.197,0.546],[0.884,-0.209,0.236,-0.333,0.342,-0.251,-0.787,-0.155,-1.173,-0.202,0.07,-1.703,-0.069,0.005,0.536,-0.235,-0.2,0.568],[0.881,-0.217,0.218,-0.339,0.336,-0.253,-0.857,-0.167,-1.24,-0.239,0.049,-1.845,-0.074,0.001,0.556,-0.242,-0.203,0.584],[0.878,-0.222,0.194,-0.34,0.322,-0.254,-0.937,-0.179,-1.304,-0.296,0.007,-1.973,-0.076,-0.002,0.57,-0.244,-0.205,0.594],[0.877,-0.223,0.166,-0.345,0.306,-0.255,-1.027,-0.179,-1.371,-0.389,-0.054,-2.062,-0.075,-0.002,0.577,-0.241,-0.206,0.597],[0.877,-0.214,0.134,-0.353,0.284,-0.254,-1.124,-0.177,-1.425,-0.5,-0.13,-2.108,-0.069,0.001,0.575,-0.228,-0.204,0.589],[0.879,-0.205,0.101,-0.354,0.259,-0.253,-1.225,-0.169,-1.469,-0.63,-0.213,-2.123,-0.058,0.004,0.561,-0.21,-0.201,0.572],[0.882,-0.198,0.07,-0.35,0.233,-0.257,-1.325,-0.154,-1.501,-0.781,-0.301,-2.119,-0.041,0.008,0.537,-0.188,-0.196,0.547],[0.885,-0.19,0.037,-0.338,0.203,-0.257,-1.418,-0.141,-1.526,-0.94,-0.387,-2.093,-0.018,0.013,0.501,-0.163,-0.191,0.514],[0.89,-0.183,0.005,-0.319,0.173,-0.254,-1.498,-0.125,-1.545,-1.105,-0.467,-2.055,0.011,0.018,0.455,-0.132,-0.185,0.472],[0.895,-0.177,-0.024,-0.299,0.147,-0.249,-1.567,-0.105,-1.559,-1.279,-0.535,-2.009,0.044,0.023,0.403,-0.097,-0.179,0.42],[0.899,-0.172,-0.043,-0.276,0.125,-0.253,-1.636,-0.084,-1.567,-1.464,-0.581,-1.956,0.078,0.028,0.347,-0.06,-0.173,0.364],[0.903,-0.167,-0.055,-0.249,0.103,-0.254,-1.697,-0.066,-1.572,-1.626,-0.627,-1.901,0.11,0.032,0.295,-0.025,-0.167,0.312],[0.906,-0.163,-0.061,-0.217,0.082,-0.257,-1.749,-0.052,-1.583,-1.792,-0.648,-1.845,0.135,0.037,0.254,0.003,-0.162,0.266],[0.908,-0.156,-0.058,-0.191,0.062,-0.252,-1.799,-0.036,-1.591,-1.93,-0.655,-1.81,0.149,0.043,0.228,0.028,-0.157,0.226],[0.91,-0.144,-0.048,-0.173,0.04,-0.241,-1.842,-0.015,-1.601,-2.046,-0.648,-1.774,0.156,0.05,0.212,0.047,-0.152,0.194],[0.911,-0.128,-0.029,-0.161,0.021,-0.221,-1.881,0.014,-1.621,-2.141,-0.63,-1.745,0.155,0.057,0.205,0.063,-0.146,0.169],[0.913,-0.113,-0.007,-0.149,0.001,-0.19,-1.914,0.041,-1.633,-2.202,-0.61,-1.73,0.149,0.064,0.207,0.078,-0.141,0.141],[0.915,-0.096,0.023,-0.135,-0.019,-0.16,-1.938,0.062,-1.646,-2.237,-0.593,-1.724,0.136,0.071,0.215,0.094,-0.135,0.106],[0.916,-0.074,0.064,-0.127,-0.041,-0.133,-1.958,0.073,-1.66,-2.248,-0.578,-1.724,0.118,0.08,0.227,0.115,-0.129,0.06],[0.918,-0.047,0.116,-0.121,-0.064,-0.11,-1.964,0.071,-1.675,-2.23,-0.568,-1.731,0.095,0.088,0.239,0.125,-0.123,0.03],[0.92,-0.018,0.183,-0.115,-0.087,-0.101,-1.957,0.059,-1.695,-2.191,-0.556,-1.741,0.067,0.097,0.252,0.117,-0.115,0.03],[0.922,0.012,0.257,-0.112,-0.106,-0.111,-1.923,0.043,-1.713,-2.104,-0.514,-1.767,0.034,0.106,0.265,0.105,-0.108,0.03],[0.924,0.038,0.337,-0.107,-0.124,-0.137,-1.849,0.016,-1.736,-1.961,-0.427,-1.8,-0.002,0.114,0.28,0.087,-0.101,0.03],[0.926,0.062,0.424,-0.093,-0.135,-0.175,-1.721,-0.03,-1.749,-1.769,-0.308,-1.856,-0.043,0.12,0.299,0.068,-0.096,0.03],[0.928,0.081,0.503,-0.064,-0.136,-0.217,-1.539,-0.091,-1.72,-1.518,-0.154,-1.874,-0.083,0.125,0.321,0.049,-0.092,0.03],[0.929,0.098,0.564,-0.026,-0.13,-0.244,-1.315,-0.17,-1.606,-1.222,0.006,-1.797,-0.114,0.128,0.336,0.034,-0.092,0.03],[0.929,0.117,0.613,0.01,-0.119,-0.25,-1.099,-0.251,-1.368,-0.981,0.121,-1.563,-0.136,0.129,0.345,0.005,-0.091,0.073],[0.928,0.137,0.664,0.023,-0.107,-0.248,-0.93,-0.276,-1.104,-0.919,0.134,-1.155,-0.155,0.13,0.355,-0.025,-0.091,0.124],[0.926,0.156,0.727,0.033,-0.09,-0.225,-0.812,-0.159,-1.142,-0.831,-0.008,-1.112,-0.171,0.13,0.365,-0.051,-0.092,0.171],[0.924,0.172,0.786,0.055,-0.073,-0.192,-0.733,-0.142,-1.247,-0.754,-0.056,-1.219,-0.185,0.13,0.372,-0.075,-0.093,0.211],[0.923,0.179,0.816,0.064,-0.063,-0.145,-0.737,-0.191,-1.214,-0.75,-0.013,-1.225,-0.196,0.129,0.376,-0.098,-0.094,0.246],[0.921,0.184,0.833,0.061,-0.055,-0.122,-0.77,-0.201,-1.201,-0.786,0.037,-1.193,-0.206,0.128,0.382,-0.116,-0.095,0.272],[0.92,0.185,0.842,0.051,-0.046,-0.116,-0.796,-0.19,-1.22,-0.821,0.038,-1.18,-0.212,0.127,0.387,-0.126,-0.096,0.286],[0.92,0.178,0.842,0.059,-0.041,-0.111,-0.817,-0.185,-1.215,-0.844,-0.001,-1.187,-0.209,0.126,0.389,-0.128,-0.098,0.29],[0.92,0.172,0.831,0.059,-0.041,-0.104,-0.814,-0.186,-1.214,-0.842,-0.012,-1.196,-0.204,0.125,0.388,-0.125,-0.099,0.287],[0.92,0.169,0.813,0.048,-0.043,-0.096,-0.798,-0.179,-1.221,-0.833,-0.007,-1.193,-0.201,0.125,0.389,-0.12,-0.099,0.283],[0.92,0.166,0.799,0.042,-0.043,-0.092,-0.787,-0.178,-1.221,-0.827,-0.01,-1.19,-0.2,0.124,0.392,-0.119,-0.1,0.282],[0.92,0.161,0.789,0.04,-0.046,-0.093,-0.778,-0.179,-1.221,-0.825,-0.008,-1.183,-0.198,0.123,0.395,-0.118,-0.1,0.282],[0.92,0.152,0.781,0.044,-0.052,-0.098,-0.768,-0.18,-1.221,-0.82,-0.007,-1.176,-0.196,0.122,0.398,-0.118,-0.101,0.28],[0.92,0.146,0.776,0.047,-0.056,-0.102,-0.759,-0.177,-1.218,-0.814,-0.006,-1.169,-0.195,0.122,0.399,-0.118,-0.101,0.279],[0.92,0.144,0.775,0.047,-0.058,-0.11,-0.753,-0.173,-1.219,-0.808,-0.005,-1.162,-0.195,0.121,0.399,-0.117,-0.102,0.276],[0.921,0.145,0.776,0.047,-0.061,-0.124,-0.749,-0.167,-1.217,-0.804,-0.002,-1.154,-0.194,0.121,0.398,-0.117,-0.102,0.274],[0.921,0.145,0.778,0.048,-0.064,-0.15,-0.743,-0.156,-1.217,-0.801,-0.003,-1.133,-0.193,0.12,0.396,-0.116,-0.103,0.272],[0.921,0.147,0.78,0.05,-0.068,-0.185,-0.744,-0.15,-1.212,-0.8,-0.011,-1.123,-0.192,0.12,0.392,-0.114,-0.103,0.269],[0.921,0.15,0.78,0.052,-0.071,-0.221,-0.748,-0.143,-1.208,-0.802,-0.022,-1.108,-0.191,0.119,0.389,-0.11,-0.103,0.263],[0.921,0.151,0.776,0.053,-0.076,-0.247,-0.754,-0.132,-1.205,-0.807,-0.03,-1.091,-0.189,0.119,0.385,-0.105,-0.103,0.255],[0.922,0.152,0.767,0.053,-0.082,-0.263,-0.76,-0.122,-1.205,-0.817,-0.037,-1.073,-0.185,0.119,0.381,-0.097,-0.103,0.244],[0.923,0.153,0.755,0.051,-0.089,-0.271,-0.773,-0.114,-1.198,-0.833,-0.044,-1.049,-0.18,0.119,0.377,-0.087,-0.103,0.232],[0.923,0.151,0.737,0.052,-0.097,-0.274,-0.787,-0.107,-1.184,-0.852,-0.06,-1.031,-0.174,0.119,0.373,-0.078,-0.103,0.219],[0.924,0.153,0.718,0.048,-0.105,-0.277,-0.805,-0.101,-1.172,-0.879,-0.07,-1.006,-0.168,0.119,0.368,-0.065,-0.102,0.203],[0.925,0.156,0.698,0.045,-0.109,-0.276,-0.833,-0.105,-1.149,-0.909,-0.083,-0.982,-0.161,0.119,0.363,-0.048,-0.101,0.18],[0.926,0.154,0.676,0.043,-0.116,-0.274,-0.852,-0.107,-1.135,-0.94,-0.094,-0.959,-0.154,0.119,0.357,-0.028,-0.1,0.148],[0.927,0.154,0.655,0.042,-0.119,-0.27,-0.874,-0.113,-1.122,-0.971,-0.107,-0.938,-0.146,0.119,0.351,-0.003,-0.1,0.108],[0.927,0.151,0.631,0.041,-0.125,-0.262,-0.894,-0.111,-1.113,-0.996,-0.108,-0.922,-0.136,0.119,0.343,0.027,-0.1,0.059]] },
    fall: { kalla: '90_18.bvh 0.55–2.20 s', nycklar: ["hy","vr","lean","tw","sz","hd","sLx","sLz","eL","sRx","sRz","eR","hLx","hLz","kL","hRx","hRz","kR","rx","rz","lx","ly","lz"], vakt: [], rutor: [[0.95,0,-0.038,0.049,0.018,0.158,0.02,0.041,-0.349,0.161,-0.057,-0.463,-0.388,0.132,0.543,-0.301,-0.001,0.476,0.024,-0.043,-0.041,-0.046,-0.023],[0.95,0.011,-0.004,0.037,0.032,0.154,-0.005,0.036,-0.351,0.134,-0.067,-0.466,-0.436,0.138,0.539,-0.345,0.007,0.474,0.018,-0.052,-0.049,-0.044,-0.024],[0.95,0.019,0.034,0.028,0.045,0.157,-0.028,0.034,-0.353,0.113,-0.077,-0.474,-0.481,0.139,0.543,-0.382,0.008,0.466,0.004,-0.058,-0.054,-0.043,-0.019],[0.95,0.024,0.075,0.027,0.073,0.175,-0.046,0.028,-0.359,0.101,-0.095,-0.488,-0.515,0.15,0.55,-0.408,0.018,0.459,-0.021,-0.075,-0.069,-0.042,-0.002],[0.95,0.028,0.114,0.02,0.068,0.207,-0.057,0.031,-0.367,0.098,-0.107,-0.512,-0.541,0.131,0.555,-0.433,-0.001,0.457,-0.051,-0.066,-0.06,-0.043,0.021],[0.95,0.028,0.157,0.014,0.062,0.255,-0.061,0.037,-0.385,0.1,-0.125,-0.546,-0.551,0.116,0.556,-0.45,-0.019,0.464,-0.092,-0.06,-0.052,-0.045,0.058],[0.95,0.024,0.201,0.015,0.064,0.298,-0.061,0.048,-0.418,0.1,-0.14,-0.579,-0.559,0.109,0.558,-0.466,-0.03,0.472,-0.138,-0.059,-0.052,-0.046,0.099],[0.95,0.023,0.242,0.014,0.059,0.335,-0.047,0.067,-0.483,0.102,-0.159,-0.615,-0.569,0.092,0.561,-0.48,-0.053,0.476,-0.185,-0.051,-0.043,-0.046,0.142],[0.95,0.017,0.273,0.02,0.067,0.361,-0.019,0.085,-0.565,0.114,-0.17,-0.644,-0.574,0.089,0.568,-0.49,-0.063,0.48,-0.232,-0.053,-0.043,-0.046,0.187],[0.95,0.024,0.293,0.02,0.058,0.38,0.02,0.115,-0.675,0.134,-0.171,-0.679,-0.585,0.067,0.581,-0.5,-0.091,0.484,-0.274,-0.042,-0.032,-0.05,0.227],[0.95,0.018,0.301,0.021,0.087,0.399,0.07,0.143,-0.774,0.166,-0.176,-0.714,-0.586,0.084,0.583,-0.512,-0.083,0.506,-0.319,-0.061,-0.048,-0.052,0.272],[0.95,0.039,0.303,0.008,0.031,0.421,0.123,0.186,-0.863,0.214,-0.161,-0.763,-0.578,0.023,0.59,-0.513,-0.155,0.508,-0.366,-0.019,-0.009,-0.054,0.32],[0.95,-0.009,0.314,0.037,0.116,0.444,0.172,0.205,-0.943,0.258,-0.174,-0.8,-0.571,0.121,0.596,-0.494,-0.07,0.499,-0.425,-0.085,-0.067,-0.046,0.378],[0.95,-0.013,0.323,0.037,0.092,0.472,0.211,0.235,-0.987,0.292,-0.172,-0.814,-0.541,0.104,0.588,-0.476,-0.098,0.49,-0.486,-0.066,-0.049,-0.041,0.438],[0.95,-0.023,0.327,0.034,0.089,0.496,0.252,0.254,-1.018,0.322,-0.18,-0.814,-0.511,0.106,0.572,-0.463,-0.109,0.483,-0.545,-0.062,-0.043,-0.034,0.494],[0.95,-0.029,0.32,0.034,0.078,0.516,0.286,0.27,-1.03,0.345,-0.185,-0.794,-0.495,0.101,0.563,-0.459,-0.125,0.469,-0.594,-0.051,-0.032,-0.034,0.541],[0.95,-0.05,0.308,0.031,0.092,0.524,0.322,0.273,-1.031,0.366,-0.197,-0.775,-0.491,0.124,0.558,-0.46,-0.114,0.453,-0.637,-0.057,-0.035,-0.037,0.582],[0.95,-0.061,0.292,0.03,0.089,0.523,0.353,0.274,-1.02,0.381,-0.208,-0.75,-0.495,0.13,0.551,-0.473,-0.12,0.439,-0.674,-0.05,-0.028,-0.047,0.616],[0.95,-0.071,0.283,0.03,0.079,0.52,0.377,0.275,-1.006,0.394,-0.218,-0.727,-0.493,0.134,0.539,-0.489,-0.126,0.436,-0.713,-0.039,-0.018,-0.057,0.652],[0.95,-0.068,0.284,0.023,0.054,0.517,0.402,0.281,-0.993,0.41,-0.228,-0.713,-0.483,0.119,0.524,-0.503,-0.154,0.437,-0.759,-0.019,-0.002,-0.064,0.691],[0.95,-0.073,0.286,0.018,0.05,0.511,0.417,0.282,-0.971,0.421,-0.243,-0.696,-0.486,0.123,0.517,-0.518,-0.163,0.431,-0.8,-0.012,0.004,-0.076,0.724],[0.95,-0.089,0.292,0.017,0.069,0.504,0.425,0.282,-0.949,0.43,-0.26,-0.677,-0.491,0.142,0.517,-0.529,-0.157,0.415,-0.84,-0.017,0.002,-0.09,0.754],[0.95,-0.087,0.304,0.013,0.063,0.497,0.417,0.289,-0.905,0.438,-0.271,-0.659,-0.492,0.148,0.51,-0.546,-0.18,0.412,-0.882,-0.01,0.007,-0.105,0.783],[0.95,-0.089,0.32,0.012,0.063,0.497,0.402,0.293,-0.854,0.445,-0.283,-0.641,-0.501,0.16,0.489,-0.566,-0.191,0.412,-0.925,-0.008,0.009,-0.122,0.813],[0.95,-0.077,0.343,0.007,0.046,0.499,0.378,0.299,-0.795,0.446,-0.29,-0.623,-0.503,0.155,0.466,-0.587,-0.215,0.413,-0.97,0,0.013,-0.14,0.843],[0.95,-0.075,0.363,0.004,0.037,0.507,0.355,0.304,-0.74,0.454,-0.304,-0.62,-0.515,0.164,0.449,-0.617,-0.232,0.413,-1.01,0.008,0.017,-0.164,0.868],[0.95,-0.054,0.391,-0.009,0.007,0.511,0.328,0.309,-0.691,0.452,-0.315,-0.622,-0.529,0.148,0.434,-0.65,-0.272,0.412,-1.053,0.021,0.022,-0.189,0.893],[0.95,-0.027,0.422,-0.012,-0.031,0.513,0.293,0.323,-0.643,0.453,-0.319,-0.634,-0.548,0.127,0.415,-0.692,-0.312,0.412,-1.093,0.034,0.025,-0.218,0.915],[0.95,-0.034,0.434,-0.009,-0.023,0.507,0.265,0.322,-0.607,0.468,-0.334,-0.727,-0.607,0.149,0.414,-0.749,-0.307,0.412,-1.114,0.031,0.023,-0.269,0.927],[0.95,-0.048,0.365,0.003,-0.017,0.489,0.288,0.318,-0.68,0.598,-0.341,-1.103,-0.712,0.174,0.427,-0.847,-0.298,0.412,-1.089,0.034,0.026,-0.356,0.918],[0.95,-0.054,0.326,0.013,-0.027,0.502,0.386,0.343,-1.029,0.667,-0.366,-1.409,-0.786,0.194,0.439,-0.903,-0.293,0.412,-1.095,0.039,0.026,-0.41,0.926],[0.95,-0.05,0.304,0.022,-0.041,0.593,0.439,0.367,-1.293,0.639,-0.432,-1.484,-0.776,0.201,0.447,-0.872,-0.307,0.412,-1.153,0.042,0.026,-0.394,0.954],[0.95,-0.044,0.335,0.055,-0.053,0.726,0.328,0.402,-1.28,0.539,-0.472,-1.344,-0.68,0.195,0.443,-0.743,-0.324,0.412,-1.27,0.048,0.025,-0.302,0.998],[0.95,-0.039,0.332,0.075,-0.053,0.834,0.155,0.387,-1.037,0.422,-0.504,-1.152,-0.581,0.186,0.427,-0.607,-0.339,0.412,-1.373,0.04,0.02,-0.201,1.024],[0.95,-0.043,0.337,0.064,-0.046,0.869,-0.015,0.342,-0.748,0.289,-0.538,-0.998,-0.484,0.182,0.408,-0.453,-0.333,0.412,-1.467,0.018,0.015,-0.098,1.035],[0.95,-0.042,0.373,0.015,-0.06,0.841,-0.073,0.322,-0.654,0.181,-0.563,-0.933,-0.366,0.171,0.394,-0.278,-0.33,0.412,-1.574,-0.008,0.014,0.027,1.039],[0.95,-0.03,0.432,-0.015,-0.089,0.742,-0.08,0.313,-0.711,0.118,-0.548,-0.91,-0.247,0.15,0.388,-0.126,-0.335,0.441,-1.678,-0.025,0.017,0.15,1.033],[0.95,-0.036,0.444,-0.012,-0.089,0.573,-0.074,0.3,-0.81,0.122,-0.525,-0.934,-0.197,0.151,0.389,-0.055,-0.323,0.458,-1.722,-0.033,0.021,0.21,1.023],[0.95,-0.044,0.402,0.003,-0.082,0.387,-0.06,0.289,-0.908,0.159,-0.504,-0.979,-0.212,0.157,0.393,-0.059,-0.311,0.454,-1.706,-0.041,0.023,0.207,1.016],[0.95,-0.053,0.388,0.006,-0.083,0.237,-0.061,0.282,-0.996,0.181,-0.489,-1.041,-0.21,0.165,0.401,-0.048,-0.298,0.437,-1.706,-0.042,0.024,0.218,1.008],[0.95,-0.058,0.331,0.032,-0.082,0.112,-0.057,0.28,-1.081,0.219,-0.473,-1.1,-0.241,0.171,0.41,-0.08,-0.293,0.416,-1.671,-0.033,0.024,0.195,1],[0.95,-0.072,0.263,0.058,-0.07,0.014,-0.052,0.274,-1.142,0.245,-0.462,-1.143,-0.273,0.188,0.413,-0.132,-0.281,0.412,-1.631,-0.014,0.024,0.164,0.992],[0.95,-0.073,0.236,0.066,-0.077,-0.044,-0.06,0.284,-1.18,0.247,-0.448,-1.172,-0.271,0.193,0.415,-0.144,-0.281,0.412,-1.623,-0.003,0.024,0.164,0.984],[0.95,-0.073,0.242,0.081,-0.082,-0.075,-0.088,0.302,-1.195,0.243,-0.428,-1.199,-0.244,0.195,0.418,-0.124,-0.281,0.412,-1.639,0.003,0.024,0.187,0.976],[0.95,-0.074,0.227,0.085,-0.088,-0.103,-0.102,0.328,-1.218,0.237,-0.412,-1.229,-0.231,0.197,0.421,-0.114,-0.282,0.412,-1.642,0.006,0.023,0.195,0.969],[0.95,-0.075,0.228,0.096,-0.09,-0.104,-0.131,0.357,-1.232,0.221,-0.397,-1.253,-0.206,0.2,0.423,-0.09,-0.28,0.412,-1.654,0.007,0.023,0.212,0.963],[0.95,-0.077,0.234,0.105,-0.09,-0.101,-0.154,0.383,-1.248,0.208,-0.391,-1.281,-0.173,0.205,0.428,-0.058,-0.278,0.412,-1.672,0.01,0.022,0.234,0.958],[0.95,-0.077,0.242,0.111,-0.092,-0.094,-0.168,0.411,-1.276,0.202,-0.386,-1.315,-0.136,0.208,0.431,-0.02,-0.278,0.412,-1.692,0.009,0.021,0.256,0.953],[0.95,-0.076,0.264,0.114,-0.097,-0.084,-0.195,0.443,-1.295,0.196,-0.383,-1.358,-0.086,0.209,0.433,0.028,-0.28,0.412,-1.721,0.008,0.02,0.286,0.948],[0.95,-0.073,0.285,0.11,-0.103,-0.084,-0.196,0.477,-1.355,0.19,-0.39,-1.414,-0.039,0.209,0.435,0.067,-0.285,0.412,-1.745,0.006,0.02,0.31,0.944],[0.95,-0.076,0.298,0.115,-0.098,-0.083,-0.189,0.509,-1.42,0.201,-0.397,-1.482,0.006,0.216,0.435,0.083,-0.285,0.412,-1.761,0.007,0.019,0.325,0.941],[0.95,-0.081,0.298,0.112,-0.091,-0.098,-0.164,0.541,-1.497,0.208,-0.407,-1.556,0.042,0.226,0.429,0.076,-0.285,0.412,-1.762,0.009,0.019,0.325,0.941],[0.95,-0.089,0.302,0.115,-0.076,-0.122,-0.137,0.564,-1.571,0.215,-0.416,-1.62,0.083,0.241,0.416,0.066,-0.281,0.412,-1.763,0.013,0.019,0.322,0.94],[0.95,-0.099,0.311,0.104,-0.063,-0.121,-0.113,0.579,-1.639,0.203,-0.426,-1.671,0.103,0.259,0.4,0.06,-0.274,0.412,-1.764,0.014,0.019,0.321,0.943],[0.95,-0.102,0.303,0.088,-0.064,-0.121,-0.112,0.593,-1.696,0.195,-0.433,-1.72,0.077,0.27,0.395,0.045,-0.276,0.412,-1.752,0.011,0.019,0.308,0.945],[0.95,-0.097,0.27,0.068,-0.077,-0.118,-0.108,0.611,-1.743,0.194,-0.441,-1.771,0.02,0.27,0.399,0.008,-0.287,0.412,-1.722,0.004,0.019,0.276,0.947],[0.95,-0.097,0.257,0.052,-0.082,-0.115,-0.109,0.629,-1.784,0.192,-0.447,-1.824,-0.012,0.278,0.398,-0.001,-0.291,0.412,-1.707,-0.001,0.019,0.261,0.95],[0.95,-0.097,0.244,0.043,-0.086,-0.109,-0.101,0.643,-1.824,0.193,-0.456,-1.87,-0.029,0.287,0.399,-0.01,-0.296,0.412,-1.697,-0.001,0.018,0.251,0.953],[0.95,-0.093,0.242,0.036,-0.094,-0.103,-0.096,0.66,-1.85,0.195,-0.477,-1.902,-0.029,0.285,0.403,-0.004,-0.305,0.412,-1.697,0.001,0.018,0.252,0.956],[0.95,-0.094,0.243,0.034,-0.093,-0.098,-0.083,0.672,-1.872,0.201,-0.491,-1.934,-0.016,0.29,0.401,0.007,-0.306,0.412,-1.703,0.006,0.018,0.259,0.957],[0.95,-0.097,0.252,0.021,-0.093,-0.076,-0.062,0.676,-1.891,0.192,-0.499,-1.956,0.011,0.297,0.395,0.029,-0.305,0.412,-1.717,0.008,0.018,0.275,0.96],[0.95,-0.096,0.258,0.017,-0.093,-0.07,-0.063,0.688,-1.894,0.189,-0.515,-1.96,0.031,0.302,0.393,0.044,-0.308,0.412,-1.726,0.005,0.018,0.285,0.962],[0.95,-0.099,0.265,0.02,-0.085,-0.067,-0.076,0.703,-1.884,0.191,-0.502,-1.996,0.051,0.308,0.394,0.056,-0.306,0.412,-1.735,0.002,0.019,0.296,0.964],[0.95,-0.101,0.258,0.022,-0.079,-0.065,-0.094,0.717,-1.868,0.195,-0.508,-2.012,0.057,0.313,0.392,0.055,-0.305,0.412,-1.733,0,0.02,0.294,0.966],[0.95,-0.104,0.253,0.023,-0.071,-0.06,-0.108,0.729,-1.853,0.202,-0.517,-2.027,0.059,0.318,0.39,0.056,-0.303,0.412,-1.732,-0.003,0.021,0.293,0.967],[0.95,-0.103,0.254,0.03,-0.069,-0.058,-0.128,0.745,-1.835,0.209,-0.521,-2.04,0.056,0.32,0.388,0.058,-0.306,0.412,-1.732,-0.005,0.021,0.293,0.968],[0.95,-0.105,0.259,0.03,-0.065,-0.049,-0.146,0.76,-1.819,0.209,-0.523,-2.051,0.054,0.325,0.391,0.061,-0.307,0.412,-1.734,-0.009,0.022,0.294,0.968],[0.95,-0.106,0.271,0.042,-0.061,-0.046,-0.199,0.783,-1.786,0.223,-0.522,-2.063,0.057,0.33,0.396,0.072,-0.304,0.412,-1.741,-0.013,0.022,0.3,0.968],[0.95,-0.111,0.273,0.053,-0.054,-0.046,-0.259,0.786,-1.748,0.235,-0.525,-2.068,0.058,0.335,0.398,0.07,-0.299,0.412,-1.741,-0.013,0.022,0.3,0.967],[0.95,-0.114,0.283,0.06,-0.05,-0.042,-0.28,0.783,-1.738,0.236,-0.533,-2.066,0.065,0.338,0.398,0.074,-0.296,0.412,-1.746,-0.01,0.022,0.304,0.966],[0.95,-0.114,0.284,0.071,-0.047,-0.05,-0.293,0.779,-1.736,0.246,-0.54,-2.066,0.068,0.338,0.398,0.073,-0.295,0.412,-1.746,-0.008,0.022,0.304,0.966],[0.95,-0.114,0.29,0.078,-0.046,-0.053,-0.289,0.772,-1.745,0.249,-0.547,-2.064,0.074,0.338,0.398,0.078,-0.293,0.412,-1.751,-0.006,0.022,0.309,0.965],[0.95,-0.114,0.292,0.084,-0.044,-0.063,-0.279,0.764,-1.751,0.247,-0.553,-2.058,0.075,0.337,0.398,0.077,-0.293,0.412,-1.751,-0.005,0.022,0.31,0.965],[0.95,-0.114,0.295,0.085,-0.04,-0.067,-0.27,0.752,-1.752,0.242,-0.556,-2.055,0.077,0.337,0.401,0.079,-0.292,0.412,-1.754,-0.006,0.022,0.312,0.964],[0.95,-0.115,0.302,0.082,-0.036,-0.071,-0.259,0.734,-1.746,0.23,-0.559,-2.052,0.084,0.338,0.399,0.084,-0.291,0.412,-1.759,-0.005,0.023,0.317,0.963],[0.95,-0.118,0.312,0.075,-0.032,-0.075,-0.225,0.714,-1.751,0.216,-0.562,-2.049,0.094,0.341,0.396,0.091,-0.289,0.412,-1.766,-0.004,0.023,0.324,0.961],[0.95,-0.119,0.313,0.071,-0.03,-0.079,-0.207,0.705,-1.754,0.209,-0.57,-2.044,0.095,0.341,0.394,0.092,-0.287,0.412,-1.766,-0.004,0.023,0.325,0.961],[0.95,-0.119,0.315,0.071,-0.028,-0.077,-0.207,0.701,-1.746,0.208,-0.572,-2.044,0.095,0.341,0.394,0.093,-0.286,0.412,-1.767,-0.006,0.023,0.325,0.96],[0.95,-0.118,0.314,0.072,-0.028,-0.08,-0.203,0.695,-1.74,0.21,-0.573,-2.047,0.089,0.339,0.394,0.091,-0.288,0.412,-1.764,-0.008,0.024,0.322,0.96],[0.95,-0.117,0.308,0.075,-0.027,-0.083,-0.194,0.686,-1.738,0.217,-0.571,-2.051,0.082,0.337,0.392,0.084,-0.289,0.412,-1.758,-0.008,0.024,0.315,0.959],[0.95,-0.117,0.307,0.075,-0.027,-0.084,-0.183,0.676,-1.738,0.215,-0.568,-2.053,0.082,0.337,0.39,0.081,-0.289,0.412,-1.757,-0.007,0.023,0.313,0.959],[0.95,-0.116,0.307,0.073,-0.03,-0.086,-0.167,0.668,-1.74,0.213,-0.566,-2.054,0.078,0.333,0.395,0.081,-0.29,0.412,-1.756,-0.007,0.023,0.313,0.958],[0.95,-0.119,0.317,0.075,-0.025,-0.082,-0.17,0.664,-1.732,0.213,-0.566,-2.056,0.084,0.339,0.401,0.089,-0.285,0.412,-1.764,-0.006,0.022,0.321,0.959],[0.95,-0.118,0.312,0.074,-0.026,-0.073,-0.159,0.666,-1.727,0.216,-0.569,-2.053,0.08,0.337,0.402,0.085,-0.287,0.412,-1.761,-0.005,0.022,0.318,0.96],[0.95,-0.119,0.307,0.072,-0.026,-0.08,-0.15,0.666,-1.722,0.216,-0.57,-2.052,0.077,0.339,0.4,0.081,-0.285,0.412,-1.757,-0.005,0.022,0.314,0.96],[0.95,-0.121,0.304,0.076,-0.023,-0.081,-0.143,0.669,-1.718,0.219,-0.571,-2.05,0.076,0.341,0.4,0.079,-0.283,0.412,-1.755,-0.003,0.021,0.312,0.961],[0.95,-0.121,0.296,0.077,-0.023,-0.086,-0.14,0.67,-1.713,0.223,-0.565,-2.05,0.07,0.342,0.399,0.074,-0.282,0.412,-1.75,-0.003,0.021,0.307,0.961],[0.95,-0.122,0.289,0.082,-0.02,-0.082,-0.141,0.671,-1.71,0.228,-0.561,-2.051,0.064,0.344,0.397,0.068,-0.282,0.412,-1.745,-0.003,0.021,0.302,0.962],[0.95,-0.123,0.288,0.084,-0.019,-0.08,-0.14,0.673,-1.708,0.234,-0.56,-2.049,0.063,0.345,0.397,0.068,-0.28,0.412,-1.744,-0.003,0.021,0.302,0.962],[0.95,-0.124,0.289,0.085,-0.019,-0.077,-0.14,0.675,-1.706,0.233,-0.561,-2.044,0.062,0.347,0.398,0.068,-0.279,0.412,-1.744,-0.003,0.02,0.302,0.963],[0.95,-0.126,0.29,0.086,-0.017,-0.074,-0.142,0.675,-1.706,0.234,-0.562,-2.04,0.065,0.35,0.399,0.069,-0.277,0.412,-1.746,-0.003,0.02,0.303,0.963],[0.95,-0.127,0.289,0.086,-0.015,-0.075,-0.148,0.677,-1.706,0.235,-0.563,-2.038,0.063,0.351,0.398,0.068,-0.275,0.412,-1.744,-0.003,0.02,0.302,0.963],[0.95,-0.127,0.29,0.085,-0.018,-0.075,-0.149,0.679,-1.708,0.234,-0.563,-2.034,0.062,0.352,0.401,0.069,-0.276,0.412,-1.745,-0.003,0.02,0.302,0.964],[0.95,-0.128,0.293,0.083,-0.017,-0.074,-0.149,0.679,-1.711,0.23,-0.563,-2.032,0.065,0.354,0.4,0.074,-0.273,0.412,-1.747,-0.004,0.02,0.305,0.964],[0.95,-0.128,0.287,0.084,-0.018,-0.074,-0.15,0.682,-1.714,0.234,-0.56,-2.03,0.061,0.353,0.399,0.069,-0.274,0.412,-1.743,-0.004,0.02,0.301,0.964],[0.95,-0.13,0.283,0.083,-0.017,-0.078,-0.15,0.682,-1.718,0.233,-0.56,-2.028,0.058,0.353,0.398,0.065,-0.273,0.412,-1.74,-0.004,0.02,0.298,0.963],[0.95,-0.13,0.282,0.082,-0.017,-0.083,-0.156,0.684,-1.72,0.233,-0.558,-2.027,0.054,0.354,0.398,0.064,-0.273,0.412,-1.738,-0.005,0.021,0.296,0.963],[0.95,-0.129,0.284,0.081,-0.017,-0.082,-0.159,0.686,-1.723,0.231,-0.557,-2.024,0.056,0.354,0.399,0.066,-0.273,0.412,-1.74,-0.006,0.021,0.298,0.963],[0.95,-0.13,0.289,0.083,-0.015,-0.084,-0.171,0.688,-1.725,0.229,-0.556,-2.022,0.059,0.355,0.4,0.07,-0.272,0.412,-1.744,-0.006,0.021,0.301,0.963],[0.95,-0.131,0.292,0.083,-0.013,-0.084,-0.182,0.692,-1.727,0.228,-0.555,-2.019,0.061,0.356,0.403,0.074,-0.271,0.412,-1.746,-0.007,0.022,0.304,0.962]] },
    res: { kalla: '140_08.bvh 1.40–5.60 s', nycklar: ["hy","vr","lean","tw","sz","hd","sLx","sLz","eL","sRx","sRz","eR","hLx","hLz","kL","hRx","hRz","kR","rx","rz","lx","ly","lz"], vakt: [], rutor: [[0.95,-0.131,0.392,-0.051,0.222,0.49,0.017,1.153,-0.61,-0.381,-0.972,-0.622,-0.348,0.339,1.338,-0.101,0.001,0.77,-1.715,0.148,0,0.287,0.967],[0.95,-0.134,0.387,-0.05,0.225,0.501,-0.033,1.142,-0.606,-0.383,-0.961,-0.614,-0.357,0.343,1.34,-0.109,0.004,0.77,-1.707,0.147,0.002,0.279,0.968],[0.95,-0.136,0.385,-0.044,0.229,0.521,-0.089,1.132,-0.606,-0.407,-0.954,-0.6,-0.365,0.347,1.343,-0.113,0.008,0.77,-1.703,0.146,0.003,0.275,0.967],[0.95,-0.138,0.383,-0.04,0.232,0.533,-0.14,1.118,-0.603,-0.413,-0.94,-0.587,-0.375,0.349,1.344,-0.123,0.01,0.772,-1.695,0.146,0.004,0.267,0.968],[0.95,-0.14,0.381,-0.039,0.233,0.552,-0.187,1.103,-0.598,-0.426,-0.923,-0.574,-0.384,0.351,1.346,-0.131,0.012,0.773,-1.687,0.145,0.005,0.259,0.968],[0.95,-0.144,0.384,-0.05,0.234,0.568,-0.215,1.077,-0.579,-0.455,-0.899,-0.561,-0.394,0.357,1.347,-0.139,0.017,0.772,-1.679,0.143,0.007,0.252,0.968],[0.95,-0.145,0.39,-0.059,0.232,0.7,-0.242,1.057,-0.567,-0.479,-0.877,-0.55,-0.401,0.359,1.348,-0.144,0.019,0.772,-1.674,0.143,0.008,0.247,0.968],[0.95,-0.146,0.399,-0.061,0.231,0.726,-0.275,1.037,-0.558,-0.496,-0.854,-0.538,-0.403,0.36,1.347,-0.147,0.02,0.771,-1.671,0.144,0.008,0.243,0.967],[0.95,-0.149,0.412,-0.065,0.232,0.75,-0.299,1.015,-0.55,-0.517,-0.829,-0.525,-0.407,0.364,1.348,-0.151,0.023,0.77,-1.666,0.145,0.009,0.239,0.967],[0.95,-0.151,0.428,-0.068,0.234,0.777,-0.318,0.992,-0.544,-0.533,-0.805,-0.515,-0.408,0.367,1.346,-0.153,0.026,0.77,-1.664,0.147,0.009,0.237,0.965],[0.95,-0.153,0.447,-0.069,0.231,0.807,-0.342,0.963,-0.529,-0.54,-0.787,-0.518,-0.41,0.369,1.345,-0.157,0.028,0.772,-1.661,0.147,0.01,0.234,0.965],[0.95,-0.154,0.467,-0.071,0.226,0.835,-0.356,0.939,-0.52,-0.552,-0.762,-0.512,-0.414,0.371,1.346,-0.164,0.028,0.777,-1.658,0.15,0.011,0.23,0.965],[0.95,-0.156,0.495,-0.071,0.225,0.856,-0.383,0.92,-0.51,-0.564,-0.738,-0.505,-0.412,0.374,1.345,-0.162,0.03,0.779,-1.66,0.15,0.011,0.232,0.964],[0.95,-0.157,0.523,-0.071,0.221,0.89,-0.404,0.902,-0.505,-0.579,-0.711,-0.494,-0.408,0.376,1.343,-0.16,0.031,0.779,-1.662,0.151,0.01,0.234,0.963],[0.95,-0.163,0.554,-0.089,0.218,0.915,-0.411,0.882,-0.487,-0.602,-0.679,-0.493,-0.41,0.386,1.343,-0.16,0.039,0.779,-1.662,0.149,0.01,0.234,0.963],[0.95,-0.168,0.587,-0.082,0.215,0.937,-0.442,0.877,-0.492,-0.619,-0.657,-0.488,-0.409,0.396,1.343,-0.159,0.047,0.781,-1.665,0.152,0.009,0.236,0.962],[0.95,-0.176,0.615,-0.087,0.216,0.982,-0.441,0.855,-0.482,-0.627,-0.624,-0.483,-0.403,0.407,1.343,-0.157,0.055,0.784,-1.668,0.159,0.008,0.238,0.961],[0.95,-0.18,0.637,-0.083,0.217,0.985,-0.484,0.84,-0.478,-0.644,-0.599,-0.474,-0.415,0.418,1.34,-0.168,0.061,0.789,-1.659,0.154,0.009,0.23,0.961],[0.95,-0.178,0.648,-0.084,0.21,0.998,-0.504,0.82,-0.476,-0.647,-0.559,-0.451,-0.424,0.417,1.334,-0.188,0.056,0.798,-1.649,0.15,0.009,0.22,0.958],[0.95,-0.18,0.663,-0.078,0.211,0.995,-0.532,0.792,-0.464,-0.652,-0.544,-0.448,-0.438,0.427,1.337,-0.197,0.062,0.803,-1.643,0.144,0.01,0.214,0.959],[0.95,-0.181,0.698,-0.053,0.208,1.015,-0.569,0.767,-0.468,-0.659,-0.531,-0.441,-0.426,0.428,1.34,-0.193,0.063,0.807,-1.65,0.153,0.009,0.22,0.961],[0.95,-0.185,0.715,-0.066,0.201,1.031,-0.57,0.754,-0.459,-0.682,-0.497,-0.437,-0.439,0.436,1.346,-0.206,0.067,0.812,-1.641,0.157,0.011,0.21,0.962],[0.95,-0.204,0.723,-0.061,0.216,1.042,-0.583,0.728,-0.451,-0.689,-0.472,-0.428,-0.463,0.471,1.354,-0.218,0.09,0.812,-1.626,0.154,0.012,0.196,0.963],[0.95,-0.209,0.743,-0.06,0.218,1.05,-0.601,0.696,-0.434,-0.702,-0.454,-0.424,-0.473,0.486,1.356,-0.221,0.098,0.809,-1.622,0.149,0.011,0.193,0.963],[0.95,-0.207,0.766,-0.07,0.211,1.06,-0.623,0.683,-0.428,-0.719,-0.423,-0.416,-0.48,0.491,1.357,-0.22,0.098,0.809,-1.623,0.136,0.011,0.194,0.963],[0.95,-0.206,0.792,-0.069,0.199,1.077,-0.636,0.67,-0.421,-0.729,-0.397,-0.411,-0.475,0.495,1.364,-0.215,0.1,0.814,-1.63,0.138,0.009,0.202,0.966],[0.95,-0.196,0.825,-0.067,0.179,1.093,-0.654,0.648,-0.408,-0.739,-0.372,-0.407,-0.458,0.481,1.369,-0.203,0.088,0.819,-1.644,0.139,0.007,0.216,0.967],[0.95,-0.198,0.845,-0.06,0.177,1.099,-0.674,0.635,-0.41,-0.752,-0.354,-0.404,-0.466,0.486,1.373,-0.21,0.091,0.825,-1.64,0.14,0.007,0.212,0.968],[0.95,-0.192,0.894,-0.063,0.162,1.108,-0.7,0.625,-0.405,-0.78,-0.331,-0.406,-0.455,0.481,1.378,-0.201,0.085,0.829,-1.653,0.14,0.005,0.223,0.968],[0.95,-0.231,0.829,-0.057,0.207,1.093,-0.676,0.597,-0.399,-0.769,-0.329,-0.411,-0.547,0.549,1.396,-0.264,0.128,0.829,-1.587,0.134,0.014,0.162,0.968],[0.95,-0.234,0.835,-0.051,0.208,1.101,-0.686,0.594,-0.412,-0.775,-0.32,-0.416,-0.563,0.558,1.407,-0.275,0.132,0.832,-1.578,0.132,0.015,0.153,0.967],[0.95,-0.221,0.854,-0.054,0.183,1.108,-0.699,0.598,-0.421,-0.788,-0.304,-0.425,-0.561,0.539,1.41,-0.283,0.119,0.845,-1.577,0.134,0.014,0.152,0.968],[0.95,-0.216,0.864,-0.055,0.167,1.108,-0.705,0.596,-0.424,-0.797,-0.291,-0.439,-0.565,0.531,1.411,-0.306,0.112,0.863,-1.568,0.137,0.014,0.143,0.965],[0.95,-0.219,0.89,-0.055,0.164,1.112,-0.721,0.593,-0.43,-0.813,-0.284,-0.45,-0.574,0.542,1.417,-0.309,0.119,0.871,-1.568,0.134,0.013,0.143,0.965],[0.95,-0.217,0.936,-0.057,0.155,1.124,-0.732,0.596,-0.442,-0.827,-0.28,-0.465,-0.552,0.537,1.422,-0.287,0.116,0.875,-1.589,0.133,0.011,0.165,0.966],[0.95,-0.223,0.953,-0.056,0.158,1.134,-0.738,0.598,-0.454,-0.833,-0.279,-0.477,-0.561,0.552,1.428,-0.289,0.122,0.877,-1.587,0.129,0.011,0.163,0.965],[0.95,-0.231,0.965,-0.047,0.163,1.137,-0.745,0.594,-0.462,-0.839,-0.283,-0.493,-0.574,0.567,1.434,-0.298,0.134,0.882,-1.578,0.127,0.011,0.156,0.962],[0.95,-0.231,0.973,-0.048,0.165,1.136,-0.76,0.594,-0.472,-0.845,-0.291,-0.511,-0.604,0.578,1.445,-0.317,0.133,0.893,-1.568,0.114,0.011,0.145,0.963],[0.95,-0.236,0.984,-0.047,0.17,1.136,-0.769,0.596,-0.479,-0.852,-0.298,-0.528,-0.629,0.594,1.451,-0.329,0.141,0.9,-1.559,0.106,0.011,0.137,0.96],[0.95,-0.24,0.983,-0.052,0.174,1.139,-0.766,0.6,-0.484,-0.852,-0.303,-0.548,-0.657,0.606,1.454,-0.352,0.146,0.905,-1.543,0.095,0.011,0.121,0.955],[0.95,-0.244,1.008,-0.056,0.179,1.152,-0.774,0.61,-0.498,-0.86,-0.309,-0.56,-0.671,0.621,1.462,-0.354,0.153,0.915,-1.548,0.084,0.009,0.125,0.955],[0.95,-0.241,1.132,-0.042,0.172,1.19,-0.821,0.612,-0.506,-0.889,-0.326,-0.577,-0.589,0.613,1.46,-0.279,0.147,0.92,-1.624,0.082,0.002,0.197,0.955],[0.95,-0.236,1.169,-0.055,0.164,1.2,-0.827,0.62,-0.504,-0.902,-0.33,-0.593,-0.582,0.606,1.458,-0.27,0.141,0.924,-1.636,0.072,0.001,0.208,0.953],[0.95,-0.244,1.193,-0.047,0.167,1.211,-0.833,0.626,-0.511,-0.908,-0.339,-0.601,-0.584,0.622,1.46,-0.27,0.151,0.93,-1.64,0.07,-0.001,0.213,0.95],[0.95,-0.235,1.102,-0.07,0.181,1.178,-0.811,0.631,-0.515,-0.893,-0.353,-0.61,-0.708,0.621,1.471,-0.375,0.143,0.945,-1.554,0.041,0.003,0.129,0.946],[0.95,-0.239,1.103,-0.068,0.184,1.176,-0.811,0.636,-0.514,-0.897,-0.36,-0.613,-0.735,0.632,1.475,-0.401,0.153,0.956,-1.538,0.036,0.003,0.113,0.943],[0.95,-0.249,1.142,-0.061,0.184,1.192,-0.814,0.643,-0.512,-0.909,-0.366,-0.616,-0.726,0.65,1.478,-0.386,0.159,0.955,-1.552,0.037,0.001,0.127,0.942],[0.95,-0.251,1.177,-0.047,0.183,1.211,-0.823,0.646,-0.516,-0.91,-0.379,-0.616,-0.714,0.656,1.478,-0.372,0.164,0.957,-1.568,0.037,0,0.143,0.942],[0.95,-0.255,1.197,-0.044,0.183,1.221,-0.821,0.649,-0.513,-0.917,-0.384,-0.61,-0.718,0.665,1.477,-0.378,0.169,0.963,-1.569,0.033,-0.002,0.144,0.938],[0.95,-0.254,1.139,-0.043,0.196,1.199,-0.809,0.65,-0.516,-0.903,-0.396,-0.603,-0.803,0.675,1.484,-0.449,0.17,0.971,-1.511,0.017,-0.002,0.087,0.933],[0.95,-0.265,1.147,-0.024,0.201,1.2,-0.808,0.647,-0.516,-0.904,-0.405,-0.596,-0.822,0.696,1.486,-0.46,0.183,0.971,-1.501,0.02,-0.003,0.078,0.93],[0.95,-0.287,1.233,0.009,0.192,1.24,-0.813,0.655,-0.522,-0.921,-0.41,-0.588,-0.754,0.729,1.481,-0.399,0.208,0.958,-1.553,0.045,-0.004,0.129,0.93],[0.95,-0.292,1.259,0.011,0.192,1.248,-0.809,0.659,-0.522,-0.925,-0.413,-0.585,-0.753,0.74,1.482,-0.395,0.211,0.955,-1.56,0.043,-0.005,0.136,0.929],[0.95,-0.284,1.225,0.003,0.197,1.234,-0.795,0.661,-0.526,-0.913,-0.422,-0.581,-0.81,0.739,1.489,-0.445,0.204,0.968,-1.523,0.028,-0.005,0.1,0.926],[0.95,-0.284,1.174,-0.005,0.207,1.21,-0.777,0.667,-0.528,-0.9,-0.427,-0.581,-0.89,0.75,1.497,-0.515,0.209,0.985,-1.469,0.011,-0.007,0.046,0.919],[0.95,-0.287,1.086,-0.022,0.233,1.172,-0.745,0.671,-0.535,-0.881,-0.426,-0.574,-1.022,0.774,1.51,-0.613,0.215,0.997,-1.386,-0.018,-0.012,-0.034,0.905],[0.95,-0.295,1.097,-0.012,0.235,1.176,-0.736,0.676,-0.546,-0.875,-0.429,-0.574,-1.037,0.797,1.515,-0.613,0.226,0.998,-1.383,-0.016,-0.012,-0.037,0.904],[0.95,-0.284,1.145,-0.014,0.221,1.196,-0.734,0.685,-0.559,-0.873,-0.43,-0.572,-0.988,0.774,1.511,-0.58,0.207,1.002,-1.412,-0.014,-0.012,-0.009,0.908],[0.95,-0.285,1.139,-0.006,0.218,1.195,-0.724,0.695,-0.579,-0.853,-0.445,-0.587,-1.006,0.781,1.507,-0.602,0.211,1.021,-1.398,-0.015,-0.013,-0.022,0.904],[0.95,-0.171,0.992,-0.017,0.054,1.141,-0.694,0.732,-0.599,-0.791,-0.431,-0.602,-0.977,0.553,1.483,-0.734,0.062,1.05,-1.279,0.059,0.005,-0.13,0.868],[0.95,-0.167,1.009,-0.017,0.044,1.146,-0.685,0.747,-0.625,-0.776,-0.435,-0.615,-0.975,0.551,1.48,-0.731,0.058,1.063,-1.281,0.058,0.004,-0.129,0.867],[0.95,-0.178,0.988,-0.015,0.06,1.135,-0.662,0.757,-0.653,-0.752,-0.445,-0.636,-1.023,0.58,1.483,-0.765,0.07,1.067,-1.25,0.047,0.001,-0.158,0.857],[0.95,-0.169,0.996,-0.02,0.053,1.137,-0.647,0.776,-0.689,-0.73,-0.45,-0.657,-1.032,0.57,1.487,-0.769,0.055,1.074,-1.243,0.042,-0.001,-0.166,0.854],[0.95,-0.168,1,-0.014,0.05,1.138,-0.631,0.786,-0.723,-0.704,-0.463,-0.683,-1.04,0.571,1.487,-0.782,0.051,1.081,-1.233,0.044,0,-0.175,0.848],[0.95,-0.167,1.008,-0.015,0.051,1.14,-0.612,0.801,-0.758,-0.676,-0.471,-0.712,-1.052,0.572,1.487,-0.792,0.051,1.086,-1.225,0.038,-0.002,-0.182,0.843],[0.95,-0.171,1.007,-0.015,0.058,1.136,-0.582,0.815,-0.796,-0.643,-0.481,-0.745,-1.08,0.584,1.495,-0.809,0.053,1.092,-1.208,0.032,-0.004,-0.198,0.837],[0.95,-0.174,0.996,-0.012,0.065,1.128,-0.559,0.831,-0.841,-0.598,-0.494,-0.787,-1.121,0.595,1.504,-0.84,0.057,1.101,-1.182,0.024,-0.007,-0.222,0.826],[0.95,-0.15,1.005,-0.014,0.043,1.127,-0.552,0.854,-0.89,-0.554,-0.502,-0.833,-1.118,0.553,1.501,-0.856,0.024,1.11,-1.169,0.028,-0.004,-0.233,0.817],[0.95,-0.126,1.019,-0.019,0.017,1.126,-0.537,0.878,-0.932,-0.509,-0.504,-0.88,-1.112,0.508,1.498,-0.871,-0.009,1.119,-1.158,0.033,-0.002,-0.241,0.809],[0.95,-0.112,1.029,-0.019,0.003,1.122,-0.518,0.898,-0.974,-0.461,-0.509,-0.927,-1.119,0.483,1.497,-0.891,-0.029,1.128,-1.144,0.033,-0.001,-0.252,0.8],[0.95,-0.104,1.031,-0.017,-0.003,1.121,-0.486,0.912,-1.016,-0.405,-0.517,-0.977,-1.14,0.472,1.501,-0.919,-0.041,1.14,-1.125,0.032,-0.001,-0.269,0.79],[0.95,-0.089,1.042,-0.02,-0.015,1.117,-0.449,0.927,-1.053,-0.35,-0.519,-1.03,-1.149,0.445,1.504,-0.939,-0.062,1.151,-1.11,0.033,0.001,-0.281,0.78],[0.95,-0.085,1.038,-0.023,-0.014,1.112,-0.395,0.938,-1.089,-0.292,-0.521,-1.079,-1.183,0.444,1.513,-0.97,-0.068,1.159,-1.085,0.029,-0.001,-0.303,0.768],[0.95,-0.09,1.069,-0.018,-0.017,1.114,-0.34,0.944,-1.123,-0.244,-0.525,-1.133,-1.189,0.454,1.523,-0.972,-0.064,1.163,-1.082,0.031,0,-0.303,0.765],[0.95,-0.08,1.078,-0.02,-0.027,1.119,-0.28,0.951,-1.158,-0.183,-0.52,-1.182,-1.195,0.437,1.528,-0.989,-0.078,1.171,-1.069,0.035,0.003,-0.313,0.756],[0.95,-0.104,1.049,-0.008,0.017,1.098,-0.209,0.939,-1.184,-0.105,-0.527,-1.234,-1.292,0.499,1.549,-1.04,-0.043,1.184,-1.025,0.003,-0.013,-0.355,0.736],[0.95,-0.098,1.047,-0.009,0.015,1.091,-0.14,0.939,-1.214,-0.041,-0.518,-1.28,-1.319,0.495,1.559,-1.071,-0.051,1.195,-1,0.001,-0.014,-0.375,0.723],[0.95,-0.096,1.057,-0.004,0.014,1.078,-0.085,0.933,-1.237,0.027,-0.508,-1.334,-1.343,0.496,1.562,-1.095,-0.055,1.204,-0.98,-0.001,-0.015,-0.391,0.71],[0.95,-0.081,1.06,-0.013,0.01,1.064,-0.032,0.926,-1.256,0.089,-0.493,-1.384,-1.368,0.472,1.565,-1.13,-0.078,1.218,-0.956,-0.006,-0.017,-0.41,0.696],[0.95,-0.062,1.045,-0.022,0.005,1.056,0.029,0.924,-1.279,0.162,-0.475,-1.426,-1.394,0.437,1.566,-1.171,-0.106,1.234,-0.926,-0.008,-0.017,-0.434,0.678],[0.95,-0.052,1.051,-0.033,0.01,1.05,0.081,0.911,-1.295,0.219,-0.462,-1.462,-1.418,0.425,1.573,-1.19,-0.12,1.246,-0.91,-0.015,-0.02,-0.447,0.669],[0.95,-0.044,1.042,-0.034,0.007,1.055,0.128,0.903,-1.306,0.282,-0.445,-1.492,-1.434,0.414,1.582,-1.217,-0.133,1.257,-0.89,-0.014,-0.019,-0.461,0.656],[0.95,-0.038,1.039,-0.035,0.006,1.041,0.156,0.894,-1.311,0.329,-0.428,-1.521,-1.465,0.409,1.591,-1.245,-0.139,1.266,-0.864,-0.016,-0.021,-0.481,0.64],[0.95,-0.017,1.051,-0.048,-0.008,1.036,0.185,0.888,-1.32,0.37,-0.41,-1.544,-1.465,0.37,1.592,-1.263,-0.176,1.274,-0.853,-0.011,-0.016,-0.489,0.632],[0.95,-0.013,1.059,-0.044,-0.02,1.03,0.21,0.88,-1.329,0.4,-0.395,-1.558,-1.475,0.364,1.595,-1.282,-0.184,1.284,-0.84,-0.005,-0.012,-0.498,0.622],[0.95,0.003,1.048,-0.066,-0.019,1.015,0.245,0.867,-1.339,0.424,-0.39,-1.565,-1.508,0.34,1.6,-1.321,-0.21,1.296,-0.81,-0.01,-0.015,-0.52,0.601],[0.95,-0.004,1.017,-0.064,-0.002,0.993,0.262,0.852,-1.345,0.454,-0.391,-1.572,-1.577,0.362,1.611,-1.372,-0.197,1.305,-0.763,-0.026,-0.027,-0.554,0.57],[0.95,0.011,1.012,-0.056,-0.017,0.96,0.25,0.854,-1.353,0.472,-0.376,-1.582,-1.611,0.334,1.619,-1.423,-0.226,1.318,-0.728,-0.019,-0.021,-0.578,0.546],[0.95,0.007,1.019,-0.05,-0.036,0.958,0.248,0.851,-1.356,0.472,-0.375,-1.571,-1.618,0.336,1.62,-1.444,-0.225,1.326,-0.714,-0.003,-0.01,-0.587,0.535],[0.95,0.005,1.026,-0.057,-0.031,0.96,0.25,0.844,-1.36,0.473,-0.383,-1.558,-1.632,0.341,1.622,-1.454,-0.224,1.33,-0.704,-0.008,-0.013,-0.592,0.526],[0.95,0.023,1.009,-0.067,-0.116,0.936,0.239,0.857,-1.36,0.46,-0.375,-1.548,-1.638,0.289,1.627,-1.526,-0.268,1.335,-0.665,0.06,0.041,-0.616,0.494],[0.95,0.009,1.011,-0.054,-0.1,0.921,0.222,0.856,-1.36,0.453,-0.38,-1.532,-1.678,0.324,1.64,-1.544,-0.246,1.345,-0.645,0.044,0.029,-0.63,0.479],[0.95,0.011,0.992,-0.057,-0.105,0.908,0.218,0.86,-1.362,0.449,-0.38,-1.515,-1.715,0.322,1.651,-1.584,-0.253,1.356,-0.617,0.047,0.032,-0.648,0.457],[0.95,0.016,0.983,-0.058,-0.109,0.887,0.195,0.865,-1.357,0.435,-0.377,-1.496,-1.748,0.313,1.658,-1.625,-0.265,1.367,-0.588,0.051,0.036,-0.666,0.435],[0.95,0.018,0.982,-0.056,-0.114,0.87,0.175,0.871,-1.353,0.422,-0.372,-1.484,-1.772,0.309,1.665,-1.655,-0.272,1.377,-0.567,0.054,0.04,-0.678,0.417],[0.95,0.017,0.968,-0.056,-0.115,0.867,0.169,0.874,-1.346,0.409,-0.369,-1.46,-1.799,0.314,1.674,-1.683,-0.274,1.388,-0.547,0.055,0.041,-0.69,0.4],[0.95,0.018,0.924,-0.054,-0.128,0.842,0.175,0.878,-1.343,0.402,-0.357,-1.444,-1.858,0.317,1.688,-1.751,-0.279,1.403,-0.499,0.065,0.05,-0.717,0.364],[0.95,0.014,0.915,-0.046,-0.12,0.823,0.161,0.876,-1.334,0.38,-0.347,-1.427,-1.901,0.331,1.698,-1.783,-0.274,1.412,-0.472,0.057,0.043,-0.732,0.341],[0.95,0.011,0.904,-0.048,-0.111,0.82,0.172,0.871,-1.329,0.361,-0.341,-1.407,-1.926,0.342,1.706,-1.801,-0.27,1.419,-0.456,0.051,0.038,-0.74,0.325],[0.95,0.016,0.907,-0.052,-0.118,0.791,0.161,0.869,-1.318,0.333,-0.329,-1.391,-1.954,0.335,1.711,-1.837,-0.281,1.427,-0.43,0.056,0.043,-0.752,0.303],[0.95,0.017,0.881,-0.054,-0.116,0.788,0.168,0.866,-1.306,0.323,-0.325,-1.36,-1.988,0.339,1.718,-1.87,-0.283,1.434,-0.404,0.055,0.042,-0.765,0.279],[0.95,0.016,0.866,-0.054,-0.11,0.783,0.168,0.859,-1.287,0.312,-0.329,-1.325,-2.012,0.345,1.722,-1.89,-0.282,1.44,-0.386,0.049,0.036,-0.772,0.262],[0.95,0.02,0.857,-0.058,-0.117,0.768,0.159,0.853,-1.267,0.29,-0.328,-1.289,-2.035,0.34,1.725,-1.919,-0.288,1.446,-0.363,0.053,0.039,-0.781,0.24],[0.95,0.025,0.854,-0.059,-0.113,0.756,0.143,0.844,-1.247,0.272,-0.327,-1.258,-2.053,0.335,1.727,-1.939,-0.296,1.452,-0.347,0.05,0.037,-0.786,0.223],[0.95,0.033,0.842,-0.065,-0.107,0.753,0.142,0.833,-1.225,0.253,-0.324,-1.22,-2.065,0.322,1.727,-1.954,-0.308,1.456,-0.333,0.047,0.035,-0.79,0.209],[0.95,0.037,0.838,-0.064,-0.105,0.735,0.137,0.824,-1.208,0.232,-0.315,-1.186,-2.084,0.32,1.729,-1.973,-0.311,1.46,-0.316,0.045,0.032,-0.796,0.19],[0.95,0.043,0.832,-0.061,-0.097,0.723,0.131,0.811,-1.192,0.23,-0.309,-1.167,-2.096,0.313,1.732,-1.987,-0.32,1.465,-0.304,0.041,0.028,-0.798,0.177],[0.95,0.048,0.835,-0.058,-0.088,0.718,0.123,0.8,-1.181,0.228,-0.307,-1.146,-2.098,0.308,1.735,-1.988,-0.328,1.469,-0.301,0.036,0.023,-0.797,0.171],[0.95,0.048,0.835,-0.052,-0.077,0.709,0.105,0.791,-1.164,0.222,-0.308,-1.125,-2.107,0.316,1.74,-1.988,-0.325,1.473,-0.296,0.027,0.014,-0.797,0.164],[0.95,0.056,0.852,-0.053,-0.082,0.706,0.082,0.784,-1.143,0.208,-0.304,-1.105,-2.089,0.302,1.745,-1.981,-0.339,1.479,-0.306,0.033,0.02,-0.79,0.169],[0.95,0.06,0.859,-0.054,-0.086,0.715,0.076,0.773,-1.12,0.2,-0.3,-1.082,-2.072,0.297,1.752,-1.972,-0.348,1.486,-0.317,0.037,0.023,-0.783,0.176],[0.95,0.063,0.88,-0.051,-0.095,0.717,0.065,0.762,-1.101,0.185,-0.289,-1.054,-2.049,0.293,1.76,-1.957,-0.354,1.493,-0.332,0.044,0.029,-0.773,0.187],[0.95,0.066,0.88,-0.053,-0.112,0.718,0.062,0.749,-1.076,0.18,-0.278,-1.025,-2.035,0.287,1.77,-1.956,-0.363,1.502,-0.338,0.058,0.04,-0.766,0.19],[0.95,0.064,0.877,-0.048,-0.119,0.723,0.066,0.734,-1.055,0.177,-0.265,-1.006,-2.026,0.299,1.784,-1.948,-0.359,1.512,-0.345,0.062,0.041,-0.759,0.195],[0.95,0.063,0.867,-0.046,-0.126,0.729,0.073,0.719,-1.035,0.178,-0.253,-0.979,-2.019,0.308,1.8,-1.944,-0.36,1.526,-0.351,0.066,0.043,-0.753,0.2],[0.95,0.06,0.859,-0.041,-0.13,0.732,0.07,0.707,-1.012,0.176,-0.238,-0.946,-2.013,0.322,1.816,-1.938,-0.354,1.542,-0.357,0.069,0.044,-0.746,0.204],[0.95,0.057,0.855,-0.033,-0.129,0.738,0.067,0.692,-0.984,0.175,-0.223,-0.914,-1.999,0.338,1.827,-1.928,-0.35,1.559,-0.367,0.067,0.039,-0.737,0.212],[0.95,0.054,0.856,-0.028,-0.13,0.743,0.067,0.675,-0.959,0.169,-0.21,-0.885,-1.986,0.358,1.84,-1.912,-0.343,1.575,-0.378,0.066,0.035,-0.727,0.22],[0.95,0.051,0.849,-0.025,-0.139,0.748,0.081,0.66,-0.935,0.161,-0.194,-0.847,-1.974,0.378,1.853,-1.904,-0.337,1.596,-0.386,0.068,0.034,-0.718,0.228],[0.95,0.049,0.853,-0.026,-0.147,0.754,0.088,0.645,-0.91,0.15,-0.18,-0.815,-1.953,0.389,1.862,-1.893,-0.334,1.621,-0.4,0.071,0.033,-0.707,0.239],[0.95,0.047,0.854,-0.027,-0.154,0.763,0.098,0.629,-0.884,0.143,-0.164,-0.783,-1.934,0.402,1.872,-1.881,-0.332,1.644,-0.412,0.073,0.032,-0.696,0.25],[0.95,0.039,0.863,-0.025,-0.163,0.769,0.105,0.615,-0.86,0.129,-0.149,-0.751,-1.912,0.429,1.883,-1.864,-0.317,1.668,-0.427,0.075,0.029,-0.683,0.264],[0.95,0.031,0.876,-0.021,-0.17,0.782,0.11,0.601,-0.832,0.116,-0.133,-0.713,-1.881,0.452,1.892,-1.84,-0.302,1.694,-0.448,0.078,0.027,-0.667,0.281],[0.95,0.019,0.884,-0.007,-0.184,0.803,0.109,0.588,-0.797,0.112,-0.117,-0.682,-1.845,0.484,1.898,-1.818,-0.283,1.724,-0.47,0.086,0.027,-0.649,0.3],[0.95,0.008,0.891,-0.001,-0.193,0.816,0.111,0.572,-0.765,0.101,-0.105,-0.645,-1.818,0.514,1.906,-1.807,-0.265,1.76,-0.484,0.092,0.028,-0.634,0.312],[0.95,-0.002,0.884,0.005,-0.204,0.827,0.116,0.554,-0.726,0.096,-0.092,-0.61,-1.804,0.547,1.919,-1.812,-0.251,1.803,-0.49,0.103,0.032,-0.624,0.32],[0.95,-0.013,0.894,0.008,-0.213,0.842,0.115,0.534,-0.68,0.086,-0.082,-0.577,-1.775,0.577,1.929,-1.8,-0.232,1.847,-0.507,0.112,0.033,-0.608,0.336],[0.95,-0.025,0.896,0.012,-0.224,0.855,0.113,0.51,-0.63,0.077,-0.069,-0.542,-1.749,0.607,1.937,-1.796,-0.213,1.893,-0.517,0.124,0.037,-0.595,0.346],[0.95,-0.038,0.892,0.013,-0.24,0.863,0.111,0.485,-0.575,0.072,-0.054,-0.509,-1.728,0.635,1.948,-1.804,-0.197,1.942,-0.521,0.143,0.047,-0.585,0.352],[0.95,-0.054,0.895,0.017,-0.24,0.871,0.101,0.456,-0.511,0.064,-0.043,-0.475,-1.709,0.68,1.952,-1.799,-0.163,1.989,-0.527,0.149,0.046,-0.574,0.359],[0.95,-0.068,0.896,0.025,-0.257,0.882,0.084,0.434,-0.438,0.057,-0.025,-0.439,-1.678,0.704,1.958,-1.795,-0.138,2.036,-0.533,0.167,0.054,-0.563,0.368],[0.95,-0.085,0.907,0.041,-0.271,0.895,0.06,0.413,-0.368,0.043,-0.006,-0.397,-1.64,0.737,1.962,-1.78,-0.105,2.079,-0.545,0.184,0.06,-0.547,0.379],[0.95,-0.097,0.925,0.04,-0.285,0.903,0.022,0.389,-0.281,0.026,0.008,-0.366,-1.592,0.748,1.962,-1.762,-0.079,2.119,-0.558,0.2,0.065,-0.53,0.392],[0.95,-0.104,0.923,0.024,-0.295,0.906,-0.017,0.373,-0.193,0.013,0.018,-0.331,-1.572,0.76,1.967,-1.764,-0.062,2.157,-0.559,0.213,0.069,-0.522,0.395],[0.95,-0.107,0.933,0.006,-0.301,0.908,-0.033,0.365,-0.171,-0.004,0.028,-0.293,-1.534,0.751,1.968,-1.753,-0.058,2.188,-0.567,0.225,0.074,-0.51,0.403],[0.95,-0.109,0.935,-0.012,-0.309,0.908,-0.051,0.363,-0.152,-0.017,0.035,-0.265,-1.512,0.75,1.972,-1.75,-0.053,2.215,-0.569,0.236,0.078,-0.502,0.407],[0.95,-0.115,0.944,-0.04,-0.308,0.911,-0.063,0.364,-0.143,-0.03,0.038,-0.243,-1.489,0.766,1.974,-1.73,-0.032,2.231,-0.577,0.238,0.074,-0.493,0.416],[0.95,-0.12,0.96,-0.042,-0.301,0.909,-0.097,0.376,-0.13,-0.054,0.049,-0.204,-1.471,0.788,1.976,-1.712,-0.024,2.242,-0.585,0.238,0.068,-0.484,0.423],[0.95,-0.12,0.936,-0.078,-0.308,0.912,-0.087,0.393,-0.147,-0.046,0.051,-0.19,-1.475,0.801,1.985,-1.723,-0.039,2.256,-0.576,0.246,0.071,-0.486,0.42],[0.95,-0.119,0.928,-0.111,-0.311,0.922,-0.086,0.421,-0.162,-0.042,0.052,-0.171,-1.458,0.805,1.992,-1.714,-0.047,2.263,-0.581,0.251,0.071,-0.481,0.426],[0.95,-0.122,0.943,-0.086,-0.296,0.919,-0.138,0.458,-0.174,-0.05,0.057,-0.155,-1.447,0.83,2,-1.7,-0.038,2.27,-0.586,0.252,0.067,-0.475,0.433],[0.95,-0.119,0.93,-0.136,-0.307,0.93,-0.13,0.496,-0.199,-0.043,0.05,-0.139,-1.417,0.815,2.004,-1.69,-0.058,2.276,-0.591,0.264,0.072,-0.467,0.439],[0.95,-0.113,0.937,-0.139,-0.306,0.929,-0.164,0.54,-0.226,-0.045,0.049,-0.128,-1.385,0.786,2.011,-1.679,-0.084,2.284,-0.598,0.275,0.078,-0.457,0.446],[0.95,-0.107,0.94,-0.138,-0.3,0.933,-0.196,0.587,-0.266,-0.045,0.045,-0.115,-1.357,0.762,2.018,-1.669,-0.112,2.296,-0.604,0.285,0.083,-0.449,0.453],[0.95,-0.108,0.932,-0.134,-0.284,0.932,-0.236,0.628,-0.29,-0.039,0.036,-0.108,-1.356,0.778,2.03,-1.664,-0.111,2.308,-0.601,0.289,0.084,-0.448,0.454],[0.95,-0.109,0.937,-0.132,-0.278,0.933,-0.283,0.673,-0.309,-0.035,0.03,-0.102,-1.327,0.766,2.037,-1.651,-0.114,2.317,-0.605,0.298,0.089,-0.44,0.46],[0.95,-0.114,0.934,-0.131,-0.271,0.935,-0.326,0.712,-0.328,-0.029,0.022,-0.092,-1.301,0.755,2.045,-1.637,-0.121,2.326,-0.605,0.309,0.096,-0.434,0.464],[0.95,-0.105,0.942,-0.143,-0.265,0.939,-0.369,0.757,-0.354,-0.026,0.015,-0.087,-1.258,0.701,2.053,-1.623,-0.189,2.338,-0.616,0.323,0.105,-0.42,0.474],[0.95,-0.101,0.947,-0.15,-0.257,0.942,-0.41,0.806,-0.388,-0.022,0.003,-0.087,-1.214,0.647,2.062,-1.618,-0.261,2.353,-0.622,0.337,0.115,-0.408,0.482],[0.95,-0.101,0.94,-0.16,-0.25,0.944,-0.446,0.847,-0.41,-0.015,-0.011,-0.085,-1.192,0.612,2.072,-1.619,-0.299,2.364,-0.621,0.352,0.127,-0.402,0.485],[0.95,-0.104,0.945,-0.167,-0.244,0.945,-0.487,0.881,-0.422,-0.008,-0.029,-0.087,-1.158,0.567,2.078,-1.606,-0.327,2.369,-0.625,0.368,0.138,-0.39,0.492],[0.95,-0.108,0.957,-0.172,-0.232,0.95,-0.532,0.906,-0.422,-0.009,-0.048,-0.085,-1.126,0.55,2.092,-1.583,-0.378,2.381,-0.633,0.377,0.146,-0.379,0.505],[0.95,-0.112,0.97,-0.177,-0.224,0.952,-0.58,0.935,-0.426,-0.01,-0.065,-0.084,-1.078,0.506,2.1,-1.561,-0.41,2.385,-0.64,0.389,0.154,-0.366,0.514],[0.95,-0.128,0.981,-0.179,-0.189,0.952,-0.618,0.961,-0.435,-0.015,-0.093,-0.083,-1.063,0.53,2.119,-1.535,-0.372,2.392,-0.639,0.383,0.152,-0.365,0.52],[0.95,-0.133,0.985,-0.189,-0.178,0.954,-0.654,0.989,-0.444,-0.019,-0.115,-0.082,-1.03,0.48,2.133,-1.524,-0.432,2.402,-0.64,0.395,0.164,-0.356,0.528],[0.95,-0.141,0.971,-0.203,-0.165,0.953,-0.666,1.01,-0.447,-0.014,-0.142,-0.084,-1.01,0.439,2.147,-1.53,-0.478,2.41,-0.629,0.406,0.178,-0.355,0.529],[0.95,-0.15,0.954,-0.213,-0.144,0.949,-0.677,1.014,-0.437,-0.001,-0.171,-0.085,-0.999,0.414,2.163,-1.541,-0.54,2.425,-0.614,0.412,0.19,-0.358,0.526],[0.95,-0.154,0.953,-0.223,-0.133,0.952,-0.695,1.023,-0.436,0.004,-0.198,-0.084,-0.966,0.357,2.171,-1.55,-0.658,2.439,-0.611,0.423,0.203,-0.351,0.533],[0.95,-0.163,0.95,-0.237,-0.11,0.95,-0.696,1.036,-0.443,0.012,-0.231,-0.081,-0.946,0.335,2.182,-1.559,-0.744,2.453,-0.603,0.426,0.211,-0.35,0.537],[0.95,-0.172,0.951,-0.245,-0.099,0.948,-0.703,1.044,-0.445,0.018,-0.261,-0.075,-0.917,0.289,2.193,-1.579,-0.891,2.465,-0.599,0.436,0.224,-0.345,0.542],[0.95,-0.176,0.94,-0.266,-0.079,0.944,-0.69,1.051,-0.451,0.016,-0.296,-0.074,-0.902,0.256,2.207,-1.629,-1.108,2.479,-0.588,0.439,0.235,-0.346,0.544],[0.95,-0.191,0.941,-0.273,-0.068,0.944,-0.68,1.058,-0.456,0.014,-0.327,-0.076,-0.874,0.226,2.221,-1.694,-1.386,2.494,-0.583,0.446,0.246,-0.343,0.551],[0.95,-0.192,0.923,-0.33,-0.066,0.93,-0.605,1.073,-0.443,-0.002,-0.365,-0.076,-0.866,0.183,2.237,-1.744,-1.571,2.516,-0.571,0.454,0.26,-0.343,0.551],[0.95,-0.204,0.94,-0.33,-0.052,0.933,-0.619,1.078,-0.449,-0.017,-0.389,-0.087,-0.835,0.181,2.255,-1.715,-1.571,2.532,-0.575,0.454,0.265,-0.34,0.564],[0.95,-0.212,0.94,-0.335,-0.04,0.927,-0.626,1.081,-0.453,-0.04,-0.414,-0.111,-0.822,0.179,2.275,-1.709,-1.571,2.541,-0.565,0.456,0.274,-0.343,0.567],[0.95,-0.22,0.937,-0.332,-0.023,0.923,-0.645,1.084,-0.465,-0.053,-0.438,-0.133,-0.815,0.201,2.298,-1.696,-1.571,2.558,-0.555,0.454,0.281,-0.349,0.569],[0.95,-0.221,0.91,-0.356,-0.009,0.906,-0.622,1.089,-0.466,-0.07,-0.467,-0.159,-0.829,0.229,2.326,-1.707,-1.571,2.579,-0.532,0.451,0.29,-0.363,0.561],[0.95,-0.231,0.92,-0.393,-0.009,0.892,-0.581,1.095,-0.446,-0.116,-0.492,-0.181,-0.814,0.268,2.347,-1.694,-1.571,2.594,-0.528,0.447,0.294,-0.366,0.567],[0.95,-0.235,0.924,-0.384,0.008,0.88,-0.635,1.09,-0.447,-0.126,-0.511,-0.203,-0.817,0.327,2.372,-1.684,-1.571,2.611,-0.519,0.44,0.297,-0.38,0.568],[0.95,-0.241,0.934,-0.376,0.023,0.873,-0.676,1.087,-0.451,-0.137,-0.533,-0.23,-0.809,0.39,2.395,-1.665,-1.571,2.629,-0.516,0.432,0.297,-0.39,0.574],[0.95,-0.246,0.934,-0.411,0.027,0.858,-0.642,1.097,-0.441,-0.173,-0.553,-0.248,-0.808,0.441,2.418,-1.66,-1.571,2.645,-0.507,0.425,0.299,-0.402,0.575],[0.95,-0.252,0.95,-0.424,0.023,0.848,-0.649,1.1,-0.433,-0.198,-0.563,-0.26,-0.792,0.459,2.436,-1.639,-1.571,2.658,-0.509,0.424,0.302,-0.407,0.583],[0.95,-0.26,0.968,-0.413,0.032,0.842,-0.701,1.092,-0.429,-0.212,-0.573,-0.276,-0.783,0.515,2.457,-1.615,-1.571,2.664,-0.507,0.412,0.299,-0.418,0.588],[0.95,-0.251,0.983,-0.41,0.046,0.84,-0.756,1.09,-0.44,-0.22,-0.577,-0.292,-0.789,0.571,2.479,-1.592,-1.571,2.676,-0.511,0.401,0.293,-0.424,0.595],[0.95,-0.259,0.996,-0.391,0.05,0.829,-0.81,1.073,-0.43,-0.235,-0.578,-0.302,-0.792,0.634,2.497,-1.58,-1.571,2.684,-0.502,0.39,0.29,-0.433,0.593],[0.95,-0.264,0.994,-0.383,0.055,0.819,-0.841,1.062,-0.427,-0.248,-0.578,-0.311,-0.785,0.689,2.514,-1.574,-1.571,2.689,-0.488,0.38,0.29,-0.442,0.586],[0.95,-0.274,0.996,-0.375,0.058,0.807,-0.859,1.055,-0.428,-0.251,-0.567,-0.299,-0.784,0.762,2.525,-1.567,-1.571,2.692,-0.475,0.369,0.288,-0.45,0.579],[0.95,-0.284,0.995,-0.365,0.059,0.798,-0.877,1.052,-0.434,-0.268,-0.563,-0.3,-0.784,0.821,2.531,-1.565,-1.571,2.694,-0.461,0.36,0.287,-0.457,0.571],[0.95,-0.27,1.01,-0.369,0.064,0.784,-0.922,1.047,-0.434,-0.286,-0.541,-0.282,-0.831,0.962,2.541,-1.549,-1.571,2.695,-0.456,0.345,0.276,-0.462,0.565],[0.95,-0.27,1.02,-0.342,0.081,0.779,-0.971,1.035,-0.458,-0.283,-0.528,-0.257,-0.875,1.124,2.55,-1.541,-1.571,2.691,-0.449,0.328,0.265,-0.467,0.559],[0.95,-0.272,1.024,-0.331,0.069,0.768,-0.996,1.034,-0.469,-0.29,-0.512,-0.228,-0.858,1.033,2.549,-1.537,-1.571,2.686,-0.439,0.327,0.27,-0.466,0.551],[0.95,-0.274,1.02,-0.319,0.071,0.753,-1.015,1.038,-0.492,-0.275,-0.506,-0.178,-0.872,1.06,2.55,-1.539,-1.571,2.678,-0.424,0.317,0.266,-0.47,0.538],[0.95,-0.256,0.983,-0.317,0.039,0.726,-1.06,1.047,-0.524,-0.256,-0.491,-0.152,-0.86,0.767,2.545,-1.581,-1.571,2.666,-0.394,0.345,0.292,-0.469,0.51],[0.95,-0.254,0.973,-0.32,0.025,0.692,-1.073,1.063,-0.542,-0.269,-0.488,-0.13,-0.879,0.767,2.543,-1.593,-1.571,2.657,-0.372,0.341,0.294,-0.472,0.489],[0.95,-0.266,0.98,-0.272,0.043,0.677,-1.125,1.059,-0.585,-0.257,-0.5,-0.12,-0.896,0.924,2.536,-1.593,-1.571,2.641,-0.362,0.316,0.278,-0.476,0.479],[0.95,-0.275,0.989,-0.258,0.051,0.657,-1.134,1.078,-0.62,-0.276,-0.51,-0.116,-0.923,1.101,2.528,-1.577,-1.571,2.629,-0.355,0.292,0.262,-0.479,0.472],[0.95,-0.281,0.987,-0.236,0.05,0.631,-1.159,1.09,-0.663,-0.292,-0.521,-0.12,-0.931,1.15,2.517,-1.58,-1.571,2.613,-0.344,0.278,0.254,-0.479,0.46],[0.95,-0.288,0.994,-0.204,0.062,0.609,-1.188,1.098,-0.709,-0.309,-0.535,-0.132,-0.961,1.279,2.504,-1.572,-1.571,2.593,-0.337,0.254,0.236,-0.479,0.451],[0.95,-0.29,0.997,-0.184,0.06,0.583,-1.207,1.111,-0.753,-0.337,-0.543,-0.148,-0.949,1.242,2.492,-1.568,-1.571,2.572,-0.329,0.24,0.226,-0.477,0.442],[0.95,-0.299,0.997,-0.162,0.065,0.558,-1.213,1.127,-0.801,-0.377,-0.551,-0.155,-0.978,1.341,2.478,-1.576,-1.571,2.548,-0.319,0.219,0.209,-0.477,0.43],[0.95,-0.304,0.997,-0.149,0.068,0.537,-1.2,1.145,-0.848,-0.404,-0.562,-0.171,-0.967,1.323,2.464,-1.567,-1.571,2.526,-0.312,0.201,0.195,-0.474,0.421],[0.95,-0.294,0.968,-0.144,0.041,0.499,-1.217,1.158,-0.892,-0.432,-0.559,-0.174,-0.916,1.004,2.447,-1.593,-1.571,2.508,-0.282,0.213,0.207,-0.472,0.391],[0.95,-0.293,0.946,-0.147,0.021,0.467,-1.195,1.186,-0.939,-0.465,-0.555,-0.187,-0.908,0.883,2.428,-1.61,-1.571,2.486,-0.258,0.213,0.208,-0.468,0.365],[0.95,-0.295,0.939,-0.111,0.022,0.444,-1.214,1.179,-0.985,-0.479,-0.566,-0.206,-0.91,0.857,2.41,-1.609,-1.571,2.462,-0.244,0.198,0.196,-0.465,0.349],[0.95,-0.295,0.923,-0.099,0.003,0.419,-1.199,1.188,-1.029,-0.505,-0.562,-0.216,-0.895,0.729,2.387,-1.619,-1.571,2.438,-0.225,0.199,0.197,-0.459,0.329],[0.95,-0.274,0.921,-0.089,0.009,0.393,-1.217,1.186,-1.071,-0.534,-0.561,-0.224,-0.926,0.727,2.369,-1.616,-1.571,2.412,-0.212,0.184,0.18,-0.455,0.311],[0.95,-0.271,0.914,-0.073,-0.003,0.37,-1.202,1.19,-1.113,-0.55,-0.559,-0.242,-0.914,0.661,2.343,-1.62,-1.571,2.382,-0.198,0.176,0.171,-0.449,0.296],[0.95,-0.26,0.903,-0.075,-0.013,0.346,-1.168,1.201,-1.152,-0.574,-0.556,-0.261,-0.922,0.609,2.317,-1.625,-1.571,2.354,-0.18,0.17,0.163,-0.444,0.275],[0.95,-0.253,0.887,-0.07,-0.02,0.322,-1.127,1.205,-1.186,-0.59,-0.554,-0.285,-0.93,0.568,2.291,-1.636,-1.571,2.325,-0.159,0.162,0.154,-0.439,0.251],[0.95,-0.244,0.878,-0.064,-0.025,0.302,-1.084,1.209,-1.22,-0.608,-0.552,-0.307,-0.934,0.532,2.26,-1.639,-1.571,2.291,-0.142,0.151,0.142,-0.432,0.232],[0.95,-0.236,0.872,-0.047,-0.028,0.276,-1.063,1.198,-1.246,-0.618,-0.554,-0.336,-0.939,0.503,2.23,-1.646,-1.571,2.256,-0.124,0.14,0.129,-0.426,0.211],[0.95,-0.228,0.865,-0.025,-0.031,0.244,-1.058,1.181,-1.262,-0.624,-0.55,-0.362,-0.949,0.483,2.199,-1.501,-1.22,2.223,-0.103,0.129,0.116,-0.418,0.188],[0.95,-0.209,0.854,-0.042,-0.034,0.231,-0.982,1.182,-1.276,-0.636,-0.543,-0.389,-0.953,0.447,2.167,-1.434,-1.088,2.188,-0.09,0.122,0.107,-0.406,0.171],[0.95,-0.199,0.843,-0.038,-0.039,0.215,-0.919,1.172,-1.285,-0.646,-0.536,-0.411,-0.953,0.432,2.133,-1.373,-0.958,2.154,-0.075,0.111,0.095,-0.396,0.155],[0.95,-0.188,0.83,-0.037,-0.049,0.2,-0.871,1.159,-1.284,-0.652,-0.521,-0.434,-0.952,0.404,2.092,-1.332,-0.862,2.119,-0.059,0.106,0.087,-0.384,0.137],[0.95,-0.178,0.818,-0.041,-0.058,0.187,-0.82,1.154,-1.283,-0.652,-0.509,-0.465,-0.954,0.39,2.056,-1.289,-0.764,2.081,-0.043,0.098,0.078,-0.372,0.119],[0.95,-0.166,0.805,-0.042,-0.067,0.174,-0.777,1.145,-1.281,-0.651,-0.497,-0.487,-0.955,0.372,2.022,-1.256,-0.701,2.047,-0.029,0.094,0.072,-0.36,0.103],[0.95,-0.157,0.792,-0.036,-0.069,0.164,-0.729,1.124,-1.276,-0.647,-0.49,-0.512,-0.951,0.362,1.986,-1.22,-0.628,2.011,-0.016,0.086,0.063,-0.348,0.089],[0.95,-0.151,0.778,-0.025,-0.082,0.149,-0.689,1.092,-1.273,-0.646,-0.487,-0.53,-0.948,0.332,1.949,-1.208,-0.599,1.977,0.001,0.087,0.062,-0.336,0.071],[0.95,-0.142,0.764,-0.027,-0.092,0.134,-0.629,1.066,-1.27,-0.645,-0.476,-0.552,-0.946,0.311,1.913,-1.192,-0.572,1.942,0.017,0.086,0.061,-0.324,0.054],[0.95,-0.131,0.755,-0.031,-0.095,0.127,-0.564,1.041,-1.27,-0.64,-0.463,-0.57,-0.93,0.306,1.875,-1.155,-0.525,1.904,0.022,0.078,0.051,-0.311,0.048],[0.95,-0.118,0.743,-0.03,-0.099,0.12,-0.508,1.01,-1.277,-0.636,-0.454,-0.582,-0.923,0.288,1.838,-1.128,-0.491,1.865,0.032,0.073,0.046,-0.298,0.037],[0.95,-0.113,0.735,-0.021,-0.103,0.11,-0.461,0.973,-1.285,-0.629,-0.448,-0.601,-0.913,0.276,1.804,-1.105,-0.451,1.828,0.04,0.065,0.039,-0.287,0.028],[0.95,-0.103,0.725,-0.015,-0.097,0.098,-0.412,0.931,-1.294,-0.62,-0.442,-0.618,-0.909,0.274,1.771,-1.077,-0.403,1.792,0.05,0.052,0.026,-0.276,0.018],[0.95,-0.093,0.714,-0.016,-0.106,0.093,-0.362,0.891,-1.305,-0.609,-0.433,-0.635,-0.896,0.241,1.733,-1.055,-0.387,1.755,0.058,0.052,0.026,-0.264,0.009],[0.95,-0.086,0.705,-0.01,-0.108,0.081,-0.32,0.85,-1.314,-0.598,-0.424,-0.651,-0.883,0.227,1.697,-1.029,-0.357,1.717,0.064,0.043,0.018,-0.252,0.002],[0.95,-0.077,0.694,-0.006,-0.11,0.071,-0.279,0.806,-1.324,-0.584,-0.417,-0.665,-0.877,0.216,1.664,-1.011,-0.335,1.681,0.074,0.036,0.011,-0.241,-0.008],[0.95,-0.07,0.687,-0.003,-0.115,0.06,-0.251,0.768,-1.331,-0.576,-0.409,-0.677,-0.866,0.203,1.626,-0.992,-0.318,1.642,0.082,0.032,0.009,-0.229,-0.017],[0.95,-0.064,0.679,0.004,-0.125,0.05,-0.224,0.727,-1.335,-0.562,-0.4,-0.689,-0.851,0.186,1.588,-0.971,-0.309,1.601,0.088,0.032,0.01,-0.218,-0.024],[0.95,-0.057,0.669,0.011,-0.129,0.038,-0.2,0.688,-1.338,-0.55,-0.392,-0.699,-0.84,0.182,1.552,-0.95,-0.29,1.56,0.097,0.025,0.005,-0.207,-0.033],[0.95,-0.047,0.662,0.013,-0.13,0.029,-0.179,0.654,-1.339,-0.536,-0.382,-0.713,-0.829,0.18,1.515,-0.925,-0.273,1.519,0.102,0.019,0,-0.196,-0.039],[0.95,-0.038,0.655,0.015,-0.13,0.027,-0.156,0.622,-1.336,-0.524,-0.369,-0.722,-0.815,0.183,1.477,-0.897,-0.249,1.477,0.106,0.009,-0.009,-0.185,-0.044],[0.95,-0.034,0.646,0.024,-0.128,0.021,-0.139,0.586,-1.326,-0.509,-0.364,-0.732,-0.8,0.183,1.441,-0.874,-0.233,1.434,0.112,0.001,-0.014,-0.175,-0.05],[0.95,-0.029,0.637,0.025,-0.132,0.013,-0.124,0.551,-1.318,-0.498,-0.354,-0.745,-0.787,0.177,1.404,-0.852,-0.225,1.392,0.118,-0.002,-0.015,-0.164,-0.057],[0.95,-0.024,0.628,0.027,-0.141,0.009,-0.115,0.522,-1.31,-0.483,-0.341,-0.758,-0.774,0.166,1.365,-0.837,-0.223,1.351,0.127,-0.002,-0.013,-0.153,-0.066],[0.95,-0.022,0.62,0.029,-0.148,0.001,-0.105,0.492,-1.303,-0.472,-0.33,-0.774,-0.762,0.161,1.328,-0.821,-0.216,1.311,0.134,-0.005,-0.013,-0.143,-0.074],[0.95,-0.016,0.614,0.029,-0.153,-0.006,-0.101,0.47,-1.289,-0.461,-0.319,-0.785,-0.751,0.151,1.29,-0.805,-0.211,1.268,0.141,-0.006,-0.011,-0.132,-0.083],[0.95,-0.01,0.605,0.03,-0.149,-0.016,-0.097,0.448,-1.278,-0.45,-0.311,-0.798,-0.744,0.155,1.253,-0.789,-0.195,1.226,0.151,-0.015,-0.017,-0.122,-0.094],[0.95,-0.005,0.599,0.033,-0.15,-0.025,-0.097,0.426,-1.272,-0.437,-0.306,-0.813,-0.734,0.147,1.216,-0.776,-0.194,1.187,0.16,-0.016,-0.015,-0.112,-0.103],[0.95,0,0.591,0.031,-0.154,-0.031,-0.095,0.41,-1.266,-0.425,-0.296,-0.824,-0.725,0.137,1.179,-0.767,-0.194,1.151,0.17,-0.016,-0.012,-0.102,-0.114],[0.95,0.003,0.588,0.037,-0.14,-0.047,-0.101,0.392,-1.259,-0.421,-0.29,-0.836,-0.73,0.154,1.148,-0.763,-0.169,1.117,0.182,-0.033,-0.024,-0.094,-0.129],[0.95,0.001,0.576,0.04,-0.145,-0.059,-0.102,0.383,-1.253,-0.415,-0.281,-0.848,-0.73,0.149,1.116,-0.765,-0.168,1.086,0.196,-0.035,-0.023,-0.085,-0.145],[0.95,-0.002,0.569,0.041,-0.146,-0.063,-0.105,0.375,-1.24,-0.402,-0.275,-0.863,-0.715,0.141,1.077,-0.757,-0.168,1.055,0.203,-0.038,-0.021,-0.076,-0.153],[0.95,-0.001,0.566,0.035,-0.156,-0.073,-0.109,0.374,-1.232,-0.395,-0.265,-0.875,-0.701,0.123,1.037,-0.754,-0.181,1.03,0.211,-0.03,-0.011,-0.068,-0.162],[0.95,-0.003,0.561,0.032,-0.165,-0.078,-0.117,0.376,-1.222,-0.388,-0.253,-0.886,-0.687,0.112,0.995,-0.753,-0.193,1.008,0.219,-0.026,-0.003,-0.06,-0.171],[0.95,-0.007,0.555,0.03,-0.175,-0.083,-0.123,0.385,-1.218,-0.38,-0.246,-0.893,-0.672,0.098,0.956,-0.754,-0.207,0.989,0.226,-0.02,0.006,-0.052,-0.179],[0.95,-0.01,0.547,0.028,-0.182,-0.092,-0.133,0.396,-1.208,-0.369,-0.236,-0.911,-0.666,0.088,0.922,-0.76,-0.217,0.971,0.237,-0.017,0.011,-0.043,-0.192],[0.95,-0.015,0.545,0.03,-0.193,-0.095,-0.15,0.413,-1.202,-0.362,-0.228,-0.922,-0.657,0.079,0.892,-0.763,-0.231,0.953,0.243,-0.013,0.018,-0.038,-0.2],[0.95,-0.022,0.541,0.034,-0.201,-0.101,-0.166,0.432,-1.199,-0.354,-0.22,-0.93,-0.648,0.071,0.862,-0.763,-0.242,0.931,0.25,-0.01,0.023,-0.031,-0.208],[0.95,-0.024,0.538,0.031,-0.205,-0.106,-0.184,0.456,-1.198,-0.348,-0.21,-0.943,-0.644,0.07,0.839,-0.761,-0.248,0.905,0.257,-0.01,0.023,-0.026,-0.217],[0.95,-0.024,0.536,0.031,-0.206,-0.111,-0.207,0.483,-1.2,-0.339,-0.202,-0.959,-0.642,0.072,0.819,-0.757,-0.252,0.877,0.264,-0.012,0.022,-0.021,-0.225],[0.95,-0.02,0.537,0.033,-0.192,-0.121,-0.24,0.505,-1.197,-0.338,-0.197,-0.968,-0.648,0.088,0.801,-0.757,-0.24,0.851,0.273,-0.024,0.011,-0.016,-0.238],[0.95,-0.016,0.536,0.029,-0.193,-0.124,-0.273,0.535,-1.193,-0.331,-0.189,-0.98,-0.651,0.087,0.786,-0.756,-0.246,0.828,0.281,-0.023,0.011,-0.012,-0.247],[0.95,-0.015,0.536,0.026,-0.194,-0.129,-0.304,0.567,-1.195,-0.323,-0.181,-0.993,-0.649,0.089,0.769,-0.752,-0.249,0.806,0.286,-0.024,0.009,-0.008,-0.253],[0.95,-0.015,0.535,0.024,-0.196,-0.132,-0.336,0.599,-1.194,-0.316,-0.174,-1.006,-0.648,0.091,0.754,-0.748,-0.251,0.787,0.291,-0.025,0.007,-0.004,-0.26],[0.95,-0.011,0.536,0.023,-0.192,-0.136,-0.372,0.629,-1.196,-0.31,-0.165,-1.017,-0.651,0.1,0.743,-0.744,-0.248,0.769,0.295,-0.031,-0.001,-0.002,-0.266],[0.95,-0.005,0.532,0.012,-0.192,-0.135,-0.399,0.658,-1.197,-0.303,-0.159,-1.024,-0.649,0.101,0.729,-0.739,-0.252,0.753,0.3,-0.03,-0.002,0.002,-0.271],[0.95,-0.003,0.537,0.008,-0.197,-0.136,-0.438,0.686,-1.198,-0.299,-0.151,-1.037,-0.643,0.1,0.716,-0.732,-0.257,0.74,0.299,-0.027,-0.003,0.003,-0.272],[0.95,-0.001,0.534,0.005,-0.196,-0.143,-0.477,0.714,-1.203,-0.294,-0.145,-1.049,-0.651,0.109,0.708,-0.737,-0.253,0.731,0.307,-0.031,-0.01,0.006,-0.282],[0.95,-0.002,0.534,0.004,-0.204,-0.143,-0.517,0.739,-1.208,-0.286,-0.136,-1.067,-0.651,0.11,0.7,-0.74,-0.255,0.724,0.311,-0.028,-0.011,0.008,-0.287],[0.95,-0.001,0.537,-0.001,-0.209,-0.149,-0.558,0.762,-1.21,-0.283,-0.131,-1.077,-0.652,0.112,0.693,-0.741,-0.256,0.72,0.313,-0.025,-0.013,0.008,-0.291],[0.95,-0.002,0.536,-0.003,-0.211,-0.15,-0.595,0.78,-1.213,-0.28,-0.126,-1.089,-0.656,0.118,0.689,-0.743,-0.252,0.717,0.318,-0.025,-0.018,0.009,-0.296],[0.95,0,0.536,-0.006,-0.213,-0.154,-0.631,0.795,-1.216,-0.277,-0.123,-1.099,-0.659,0.121,0.687,-0.745,-0.252,0.719,0.321,-0.023,-0.02,0.009,-0.3]] },
  };
  // </rorelser>
  function rorelse(namn, t) {
    const R = RORELSER[namn], r = R.rutor, n = r.length, p = {};
    let i, j, a;
    if (R.loop) { const x = ((t * RORELSE_HZ) % n + n) % n; i = Math.floor(x); j = (i + 1) % n; a = x - i; }
    else { const x = Math.max(0, Math.min(n - 1, t * RORELSE_HZ)); i = Math.min(n - 2, Math.floor(x)); j = i + 1; a = x - i; }
    const N = R.nycklar || RORELSE_NYCKLAR;
    for (let k = 0; k < N.length; k++) p[N[k]] = r[i][k] + (r[j][k] - r[i][k]) * a;
    return p;
  }
  // Fallet ur garden. Inspelningen (90_18) börjar stående med armarna nere, så en figur som fälls i garden rätade först
  // på sig och släppte händerna innan den föll. Nu ligger gardens avvikelse från inspelningens första ruta kvar ovanpå
  // fallet och tonas bort under den första halva sekunden: händerna är kvar vid ansiktet och knäna böjda när kroppen
  // börjar falla, och garden faller ihop i stället för att resa sig.
  function fallUrGard(t, fas) {
    const p = rorelse('fall', t);
    if (t >= 0.5) return p;
    const b = 1 - ease(t / 0.5), g = vakt(t, fas), s = rorelse('fall', 0);
    for (const n of RORELSE_NYCKLAR) p[n] += (g[n] - s[n]) * b;
    return p;
  }
  // gard (0–1): hur nära striden är. Hjälten tar upp händerna först när en utmanare är på väg mot honom.
  function hjaltePose(h, naraMal, gard) {
    const t = h.t;
    // På väg: grundposen är garden nära målet, annars vilan; gången läggs över i rita efter den verkliga farten.
    if (h.till === 'ga') return naraMal ? vakt(t, 0) : bland(lugn(t, 0), vakt(t, 0), gard);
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
    // Knuffad av Titanen: modellen skjuter hjälten bakåt; kroppens reaktion är träfflagret (traffLager).
    if (h.till === 'knuffad') return vakt(t, 0);
    if (h.till === 'seger') { const k = utIn(t / 0.35), b = Math.sin(t * 5) * 0.03 * k; return avvik(vakt(t, 0), { hy: 0.94 + b, lean: -0.06 * k, hd: -0.22 * k, sRx: -0.7 - 2.25 * k, sRz: -0.22 + 0.1 * k, eR: -2.15 + 1.75 * k, sLx: -0.95 + 0.85 * k, eL: -1.95 + 1.6 * k, sLz: 0.2, hLx: -0.32 + 0.2 * k, kL: 0.5 - 0.35 * k, hRx: 0.22 - 0.12 * k, kR: 0.42 - 0.3 * k }); }
    // Fallet och att resa sig är inspelningar (blocket <rorelser>: `fall`, `res`): fötterna sveps undan och kroppen
    // faller bakåt på rygg, ligger, och reser sig via sittande och huk. Uppresningen tar längre tid än spelets 1,5 s, så
    // den börjar RES_FORE sekunder före fallets slut, medan hjälten ännu räknas som fallen.
    if (h.till === 'fall') return t > M.FALL_STEG / M.HZ - RES_FORE ? resPose(t - (M.FALL_STEG / M.HZ - RES_FORE)) : fallUrGard(t, 0);
    if (h.till === 'res') return resPose(RES_FORE + t);
    if (h.till === 'vila') return bland(lugn(t, 0), vakt(t, 0), gard);
    return vakt(t, 0);
  }
  const RES_FORE = 2.4;
  function resPose(x) {
    const R = RORELSER.res, langd = (R.rutor.length - 1) / RORELSE_HZ, tid = RES_FORE + M.RES_STEG / M.HZ;
    const p = rorelse('res', x * langd / tid);
    // Fallets sista ruta och uppresningens första ligger nästan lika; skarven tonas över på en halv sekund.
    return x < 0.5 ? bland(rorelse('fall', 1e3), p, ease(x / 0.5)) : p;
  }
  function ladda(p, k) {
    return avvik(p, { tw: 0.08 - 0.4 * k, sRx: -0.7 - 0.25 * k, sRz: -0.22 - 0.2 * k, eR: -2.15 - 0.25 * k, lean: 0.1 - 0.1 * k, hd: -0.06 + 0.05 * k, kR: 0.42 + 0.18 * k, hy: 0.9 - 0.03 * k });
  }
  function utmanarePose(u, reakt) {
    const t = u.t, N = M.NIVAER[u.niva], fas = u.id * 1.7;
    if (u.till === 'in') return avvik(vakt(t, fas, 0.05 * (1 - utIn(t / 0.8))), { ly: -2.1 * N.storlek * (1 - utIn(t / (M.IN_STEG / M.HZ))) });
    // På väg: garden som grund; gången (eller löpningen, för den som anfaller) läggs över i rita efter den verkliga farten.
    if (u.till === 'ga') return vakt(t, fas);
    if (u.till === 'laddar') {
      const k = utIn(t / (N.laddning / M.HZ));
      // (Träffad mitt i laddningen: rycket är träfflagret ovanpå, se traffLager.)
      // Jätten och Titanen lyfter båda händerna över huvudet som en vedhuggare (inspelningen `hugg`): laddningen spelar
      // lyftet fram till toppen, där de står när slaget går.
      if (N.niva >= 3) { const H = RORELSER.hugg; return bland(vakt(t, fas), rorelse('hugg', ease(Math.min(1, t / (N.laddning / M.HZ))) * H.topp / RORELSE_HZ), utIn(k / 0.35)); }
      // Övriga laddar ett rakt slag med bakre handen: axeln vrids bort, handen dras tillbaka till kinden och vikten läggs
      // på bakre benet, tydligt nog att se som en förvarning.
      return ladda(vakt(t, fas), k);
    }
    if (u.till === 'aterhamt') {
      const sla = 1 - ease(t / 0.42), slag = utIn(t / 0.1);
      // Hugget: från toppen ner till kontakten på 0,1 s (då träffen räknas), sedan resten av inspelningen i dess egen takt
      // och tillbaka i garden.
      if (N.niva >= 3) {
        const H = RORELSER.hugg, slut = H.rutor.length - 1, efter = (slut - H.kontakt) / RORELSE_HZ;
        const ruta = t < 0.1 ? H.topp + (H.kontakt - H.topp) * (t / 0.1) : Math.min(slut, H.kontakt + (t - 0.1) * RORELSE_HZ);
        return bland(rorelse('hugg', ruta / RORELSE_HZ), vakt(t, fas), ease((t - 0.1 - efter) / 0.5));
      }
      // Slaget är hjältens inspelade raka slag (`rak`, kontakten på hjältens träffsteg), från strax före utsträckningen
      // till kontakten på 0,1 s, sedan resten av inspelningen i dess egen takt och tillbaka i garden. Första 40 ms
      // tonas slaget ut ur laddningens läge.
      const R = RORELSER.rak, kontakt = Math.round(M.SLAG[1].traff / M.HZ * RORELSE_HZ), start = Math.max(0, kontakt - 7), slut = R.rutor.length - 1;
      const ruta = t < 0.1 ? start + (kontakt - start) * (t / 0.1) : Math.min(slut, kontakt + (t - 0.1) * RORELSE_HZ);
      const efter = (slut - kontakt) / RORELSE_HZ;
      const p = bland(ladda(vakt(t, fas), 1), rorelse('rak', ruta / RORELSE_HZ), utIn(t / 0.04));
      return bland(p, vakt(t, fas), ease((t - 0.1 - efter) / 0.35));
    }
    // Träffad: garden är grunden, själva reaktionen är träfflagret ovanpå (traffLager), som fortsätter fjädra när
    // modellen redan släppt figuren tillbaka till 'ga' efter TRAFF_STEG.
    if (u.till === 'traff') return vakt(t, fas);
    // Döden: samma inspelade fall bakåt som hjältens, bort från hjälten som utmanaren vänder sig mot.
    if (u.till === 'dod') return fallUrGard(t, fas);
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
      // kropp: leden mellan figurens plats och höften, som tippar och flyttar hela kroppen när den faller och reser sig
      // (rx framåt/bakåt, rz åt sidan, lx/ly/lz i figurens vridna ram). Ordningen Rz · Rx som i bygg-rorelser.js.
      const root = grupp(), kropp = grupp(), hoft = grupp(0, 0.95, 0), rygg = grupp(0, 0.04, 0), brost = grupp(0, 0.2, 0), nacke = grupp(0, 0.41, 0), huvud = grupp(0, 0.07, 0);
      kropp.rotation.order = 'ZXY'; root.add(kropp); kropp.add(hoft); hoft.add(rygg); rygg.add(brost); brost.add(nacke); nacke.add(huvud);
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
      f.satt = (p, utanModell) => {
        hoft.position.y = p.hy; kropp.position.set(p.lx, p.ly, p.lz); kropp.rotation.set(p.rx, 0, p.rz);
        rygg.rotation.set(p.lean * 0.55, p.tw * 0.5, p.sz); brost.rotation.set(p.lean * 0.45, p.tw * 0.5, 0); nacke.rotation.set(p.hd - p.lean * 0.6, -p.tw * 0.4 - p.vr * 0.75, 0);
        sL.rotation.set(p.sLx, 0, p.sLz); eL.rotation.set(p.eL, 0, 0); sR.rotation.set(p.sRx, 0, p.sRz); eR.rotation.set(p.eR, 0, 0);
        hL.rotation.set(p.hLx, 0, p.hLz); kL.rotation.set(p.kL, 0, 0); hR.rotation.set(p.hRx, 0, p.hRz); kR.rotation.set(p.kR, 0, 0);
        if (f.modell && !utanModell) driv();
      };
      // Fotlåsning, som i en spelmotor: en fot som når golvet låses där den satte ned, och benet räknas om (två leder,
      // dockans längder, knät böjs bara framåt) så att foten står kvar medan kroppen rör sig över den. Rörelserna ensamma
      // kan aldrig få fötterna att stå still: kroppen flyttas av spelet (gång, slagets steg in, träffens knuff), inte av
      // inspelningen. Foten släpps när rörelsen lyfter den, eller när benet inte når längre; låsets vikt tonas in på
      // 30 ms och ut på 80 ms, och ett nytt lås tar vid där foten faktiskt står, så att ingenting hoppar.
      const fl = { L: { w: 0, las: false, slappt: false, x: 0, z: 0, tx: 0, tz: 0 }, R: { w: 0, las: false, slappt: false, x: 0, z: 0, tx: 0, tz: 0 } };
      const fv = new T.Vector3(), hv = new T.Vector3(), tv = new T.Vector3(), mi = new T.Matrix4();
      f.fotlas = (dt, aktiv) => {
        root.updateMatrixWorld(true);
        const s = root.scale.x;
        for (const [sid, lar, kna] of [['L', hL, kL], ['R', hR, kR]]) {
          const st = fl[sid];
          kna.localToWorld(fv.set(0, -0.45, 0));
          const nere = aktiv && fv.y < 0.05 * s;
          if (!nere) { st.las = false; st.slappt = false; }
          else if (!st.las && !st.slappt) { st.las = true; st.x = st.w > 0.01 ? st.tx : fv.x; st.z = st.w > 0.01 ? st.tz : fv.z; }
          // Benet når inte längre (kroppen knuffad, ett steg in i slaget): foten tar ett steg. Den lyfts i en båge från
          // där den stod till där rörelsen vill ha den på 0,2 s och låses där igen. Förut släpptes foten bara, och
          // eftersom den aldrig lämnade golvet gled den med kroppen tills inspelningen råkade lyfta den.
          if (st.las && Math.hypot(st.x - fv.x, st.z - fv.z) > 0.26 * s) { st.las = false; st.slappt = true; st.sx = st.x; st.sz = st.z; st.sp = 0; }
          const steg = st.slappt && nere;
          if (steg) {
            st.sp = Math.min(1, st.sp + dt / 0.2);
            const e = ease(st.sp);
            st.x = st.sx + (fv.x - st.sx) * e; st.z = st.sz + (fv.z - st.sz) * e;
          }
          st.w += ((st.las || steg ? 1 : 0) - st.w) * (1 - Math.exp(-dt / (st.las || steg ? 0.03 : 0.08)));
          // (Utan låsning tonas foten ut på 80 ms som vid ett lyft, så att fallets början inte rycker benen.)
          if (st.w < 0.01) { st.w = 0; continue; }
          st.tx = fv.x + (st.x - fv.x) * st.w; st.tz = fv.z + (st.z - fv.z) * st.w;
          const lyft = steg ? 0.09 * Math.sin(Math.PI * st.sp) * s : 0;
          if (steg && st.sp >= 1) { st.slappt = false; st.las = true; }
          // Målet och höftleden i höftens ram (där benets vinklar gäller, i dockans mått).
          mi.copy(lar.parent.matrixWorld).invert();
          tv.set(st.tx, fv.y + lyft, st.tz).applyMatrix4(mi);
          lar.getWorldPosition(hv).applyMatrix4(mi);
          const v = benIK(tv.x - hv.x, tv.y - hv.y, tv.z - hv.z);
          lar.rotation.set(v.x, 0, v.z); kna.rotation.set(v.k, 0, 0);
        }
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
        kropp.add(del);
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
      // Små och korta: det är kropparna som ska visa smällen (träffstoppet, reaktionen), inte ett ljusmoln över dem.
      if (e.typ === 'traff') { blixt(0.24, 0.05); spray(5, y, 1.5, 0.16, 0.07, f); }
      else if (e.typ === 'traffStor') { blixt(0.34, 0.07); spray(7, y, 1.9, 0.2, 0.08, f); }
      else if (e.typ === 'block') { gnista(x, 1.4, z, 0, 0, 0, 0.08, 0.38, f, 0); for (let i = 0; i < 8; i++) gnista(x, 1.4, z, (sl() - 0.5) * 2.4, sl() * 1.2, (sl() - 0.5) * 2.4, 0.18, 0.08, f, -4); }
      else if (e.typ === 'hjalteTraff') { spray(4 + e.r * 2, 1.25, 1.6, 0.22, 0.08, f); }
      // Döden: ett kort stänk i nivåns färg som faller till golvet (inte ett moln som svävar kvar), och en låg ring.
      else if (e.typ === 'dod') { spray(8 + e.r * 4, 0.9 * e.r, 1.6, 0.5, 0.11, f, 0.9, -5); form('ring', x, z, f, 0.4, 0.8 * e.r); }
      else if (e.typ === 'port') { form('pelare', x, z, f, 1.1, 0.55 * e.r); form('ring', x, z, f, 0.9, 1.2 * e.r); spray(18, 0.1, 0.8, 0.9, 0.14, f, 2.4, 0.4); }
      else if (e.typ === 'stot') { form('ring', x, z, f, 0.8, 3.2); spray(40, 0.1, 4, 0.6, 0.2, f, 0.35, -3); }
      else if (e.typ === 'lak') { for (let i = 0; i < 24 * Math.max(1, e.r); i++) { const v = sl() * Math.PI * 2, d = 0.3 + sl() * 0.5; gnista(x + Math.sin(v) * d, sl() * 0.4, z + Math.cos(v) * d, 0, 0.9 + sl() * 0.8, 0, 1.2, 0.14, f, 0.2); } form('ring', x, z, f, 0.9, 1.1); }
      else if (e.typ === 'fall') { form('ring', x, z, f, 1.4, 3.6); spray(40, 0.2, 2.2, 1.2, 0.18, f, 0.6, -1); }
      else if (e.typ === 'res') { form('pelare', x, z, f, 1.6, 0.8); form('ring', x, z, f, 1.2, 2); spray(50, 0.1, 0.9, 1.5, 0.16, f, 2.6, 0.3); }
    }
    // Slaget landar på kroppen: i kontaktögonblicket vrids axeln så att näven pekar mot motståndarens huvud (mot bröstet
    // på en Jätte eller Titan, vars huvud sitter för högt). Inspelningen bestämmer slagets form och takt; det här
    // flyttar bara riktningen, högst 0,55 rad, med vikten w (0–1) kring kontakten. Förut gick slaget dit inspelningen
    // råkade peka, ofta förbi huvudet, och träffen syntes bara som en ljusblixt.
    const sa = new T.Vector3(), sb = new T.Vector3(), sc3 = new T.Vector3(), sq = new T.Quaternion(), sq2 = new T.Quaternion(), sq3 = new T.Quaternion();
    function traffPunkt(f, storlek, ut) {
      return storlek >= 1.3 ? f.brost.localToWorld(ut.set(0, 0.12, 0.08)) : f.nacke.localToWorld(ut.set(0, 0.13, 0.04));
    }
    function sikta(f, sida, mal, w) {
      if (!(w > 0.01) || !mal) return;
      const axel = sida === 'L' ? f.sL : f.sR, armb = sida === 'L' ? f.eL : f.eR;
      f.root.updateMatrixWorld(true);
      axel.getWorldPosition(sa);
      armb.localToWorld(sb.set(0, -0.272, 0)).sub(sa);
      sc3.copy(mal).sub(sa);
      if (sb.lengthSq() < 1e-6 || sc3.lengthSq() < 1e-6) return;
      sq.setFromUnitVectors(sb.normalize(), sc3.normalize());
      const vinkelQ = 2 * Math.acos(Math.min(1, Math.abs(sq.w)));
      const andel = Math.min(1, 0.55 / Math.max(1e-6, vinkelQ)) * Math.min(1, w);
      sq.slerp(sq3.identity(), 1 - andel);
      axel.getWorldQuaternion(sq2);
      axel.parent.getWorldQuaternion(sq3);
      axel.quaternion.copy(sq3.invert().multiply(sq.multiply(sq2)));
      axel.updateMatrixWorld(true);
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
      let ux = 0, uz = 0, lyftF = 0, lyftB = 0, slagMal = null;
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
          slagMal = bast;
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
      const naraMal = !!mal && Math.hypot(mal.x - hx, mal.z - hz) < 2.4;
      const mal0 = hjaltePose(H, naraMal, ease(hjalte.gard));
      if (lyftF || lyftB) { mal0.kL += 0.55 * lyftF; mal0.hLx -= 0.25 * lyftF; mal0.kR += 0.5 * lyftB; mal0.hRx += 0.15 * lyftB; }
      for (const n of NYCKLAR) { const v = mal0[n] == null ? POSE0[n] : mal0[n]; hjalte.pose[n] += (v - hjalte.pose[n]) * k; }
      // Gången efter den verkliga farten: långt från målet springer hjälten med hela kroppen, nära det flyttar han
      // fötterna under garden.
      const riktH = vand(hjalte, H.rikt, dt);
      const gH = forflyttning(hjalte, hx, hz, riktH, 1, dt, !naraMal, H.till === 'ga' || H.till === 'vila');
      // Träffad (och inte i garden): samma fjädrande träfflager som utmanarna, stöten bort från den som slog. Förut
      // syntes träffen bara som en rodnad, kroppen stod orörd. Titanens knuff är en tyngre stöt av samma slag.
      const trH = vy.hjalte.traffad;
      if (trH >= 0 && trH < (hjalte.sistaTraffad == null ? 1e9 : hjalte.sistaTraffad) - 1e-6 && H.till !== 'block') {
        let av = null, ad = 1e9;
        for (const u of vy.utmanare) { const d = Math.hypot(u.x - hx, u.z - hz); if (u.till === 'aterhamt' && d < ad) { ad = d; av = u; } }
        const Dx = av ? hx - av.x : -Math.sin(H.rikt), Dz = av ? hz - av.z : -Math.cos(H.rikt), niva = av ? av.niva : 1;
        traffa(hjalte, niva >= 3 ? 'hugg' : 'rak', Dx, Dz, hjalte.root.rotation.y, 0.75 + 0.25 * M.NIVAER[niva].skada, 1);
      }
      hjalte.sistaTraffad = trH;
      if (hjalte.rk) hjalte.rk.t += dt;
      const utH = traffLager(medGang(hjalte.pose, gH), H.till === 'block' ? null : hjalte.rk);
      hjalte.satt(utH, true);
      const sH = hjalte.rk && H.till !== 'knuffad' ? traffSteg(hjalte.rk, 0.18) : 0;
      if (sH) { ux += hjalte.rk.Dx * sH; uz += hjalte.rk.Dz * sH; }
      hjalte.root.position.set(hx + ux, hjalte.root.position.y, hz + uz); hjalte.root.rotation.y = riktH + utH.vr + gH.vrid;
      if (S0 && S0.namn === 'spark' && H.t >= 0.07 && H.t <= tr + 0.2) {
        hjalte.root.updateMatrixWorld(true);
        const fot = hjalte.kL.localToWorld(tmp.set(0, -0.45, 0)), nyckel = H.start;
        if (!hjalte.las || hjalte.las.n !== nyckel) hjalte.las = { n: nyckel, x: fot.x, z: fot.z };
        hjalte.lasD.set(hjalte.las.x - fot.x, 0, hjalte.las.z - fot.z);
      } else hjalte.lasD.multiplyScalar(1 - daempa(dt, 14));
      hjalte.root.position.x += hjalte.lasD.x; hjalte.root.position.z += hjalte.lasD.z;
      hjalte.flack.position.set(hjalte.root.position.x, 0.008, hjalte.root.position.z);
      if (S0 && slagMal && S0.namn !== 'spark') {
        const fm = FIG.get(slagMal.id);
        if (fm) sikta(hjalte, S0.namn === 'jabb' ? 'L' : 'R', traffPunkt(fm, M.NIVAER[slagMal.niva].storlek, tmp), spann(H.t, tr * 0.35, tr) * (1 - spann(H.t, tr + 0.04, tr + 0.22)));
      }
      hjalte.fotlas(dt, (H.till !== 'fall' || H.t < 0.7) && H.till !== 'res');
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
        const kk = 1 - Math.exp(-dt * (u.till === 'aterhamt' ? 26 : 12));
        if (f.fro == null) f.fro = u.id * 0.7071;
        // Ett nytt ryck syns som att tiden sedan rycket börjar om från noll; en ny träff i samma vacklande som att
        // tiden i 'traff' börjar om.
        const nyttRyck = u.ryckt < (f.sistaRyck == null ? 1e9 : f.sistaRyck);
        f.sistaRyck = u.ryckt;
        const nyTraff = u.till === 'traff' && (f.sistaTill !== 'traff' || u.t < f.sistaT);
        const dodsslag = u.till === 'dod' && f.sistaTill !== 'dod' && f.sistaTill != null;
        if (nyTraff || nyttRyck || dodsslag) {
          // Samma träffhändelse som skadan: slaget hjälten slår just nu avgör hur och åt vilket håll kroppen viker. Raka
          // slag knuffar rakt bort från hjälten, sparken sveper åt hjältens vänstra sida.
          f.reakt = H.till === 'slag' ? (M.SLAG[H.slag] || M.SLAG[0]).namn : 'rak';
          const dx = u.x - hx, dz = u.z - hz, d = Math.hypot(dx, dz) || 1, sv = f.reakt === 'spark' ? 0.8 : 0;
          const Dx = dx / d * (1 - 0.4 * sv / 0.8) + Math.cos(H.rikt) * sv, Dz = dz / d * (1 - 0.4 * sv / 0.8) - Math.sin(H.rikt) * sv;
          const stor = M.NIVAER[u.niva].storlek, slagTyp = stor >= 1.3 && f.reakt !== 'spark' ? 'mage' : f.reakt;
          traffa(f, slagTyp, Dx, Dz, u.rikt, (f.reakt === 'jabb' ? 0.8 : 1) * (nyttRyck && !nyTraff ? 0.7 : 1) * (dodsslag ? 1.15 : 1), stor);
          f.rk.ko = dodsslag;
        }
        if (f.rk) f.rk.t += dt;
        f.sistaTill = u.till; f.sistaT = u.t;
        const p = utmanarePose(u, f.reakt);
        for (const n of NYCKLAR) { const v = p[n] == null ? POSE0[n] : p[n]; f.pose[n] += (v - f.pose[n]) * kk; }
        // Ur golvet: ingen utjämning, figuren ska stiga exakt med porten.
        if (u.till === 'in') f.pose.ly = p.ly;
        // Gången: den som anfaller springer med hela kroppen, den som väntar på sin tur flyttar fötterna i garden.
        const riktU = vand(f, u.rikt, dt);
        const gU = forflyttning(f, u.x, u.z, riktU, M.NIVAER[u.niva].storlek, dt, !!u.anfall, u.till === 'ga');
        // Träfflagret läggs på efter utjämningen, så att fjädrarnas snabba knyck syns som de räknas.
        f.satt(traffLager(medGang(f.pose, gU), f.rk), true);
        // Träffad: kroppen förs bort i stötens riktning och tar sig tillbaka (fötterna står kvar tills benet inte når,
        // då tas ett steg). Samma sak åt andra hållet: när utmanaren laddar backar den en aning, när slaget går tar den
        // steget in mot hjälten så att slaget når honom.
        let ox = 0, oz = 0;
        if (f.rk) {
          // Dödsslaget slår omkull: kroppen kastas bakåt (0,7 m för en Krigare, mindre för de tunga) medan den faller, och
          // fötterna lämnar golvet efter kontakten.
          const s = u.till === 'dod' && f.rk.ko ? 0.7 * f.rk.styrka / Math.pow(f.rk.massa, 0.8) * utIn(f.rk.t / 0.5) : traffSteg(f.rk, f.rk.slag === 'jabb' ? 0.08 : 0.17);
          ox = f.rk.Dx * s; oz = f.rk.Dz * s;
        }
        if (u.till === 'aterhamt' || u.till === 'laddar') {
          const N = M.NIVAER[u.niva], dx = hx - u.x, dz = hz - u.z, d = Math.hypot(dx, dz) || 1;
          const steg = u.till === 'laddar' ? -0.12 * N.storlek * utIn(u.t / (N.laddning / M.HZ))
            : Math.max(0, Math.min(0.8 * N.storlek, d - 0.2 - 0.62 * N.storlek * 0.92)) * ease(u.t / 0.1) * (1 - ease((u.t - 0.12) / 0.45));
          ox += dx / d * steg; oz += dz / d * steg;
        }
        f.root.position.x = u.x + ox; f.root.position.z = u.z + oz; f.root.rotation.y = riktU + gU.vrid;
        f.flack.position.set(u.x + ox, 0.008, u.z + oz); f.flack.scale.setScalar(M.NIVAER[u.niva].storlek);
        // I fallet står fötterna kvar där de stod tills inspelningen lyfter dem (benen viker sig under kroppen i stället för
        // att glida iväg längs golvet); när kroppen väl ligger släpps de.
        if (u.till === 'aterhamt' && M.NIVAER[u.niva].niva < 3) sikta(f, 'R', traffPunkt(hjalte, 1, tmp), spann(u.t, 0, 0.09) * (1 - spann(u.t, 0.14, 0.4)));
        f.fotlas(dt, u.till !== 'in' && u.till !== 'bort' && (u.till !== 'dod' || u.t < 0.08));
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
    return { rita, storlek, skarm, slapp, renderer, scene, kamera, komp, figur, hjalte, lemPunkt, figurer: FIG, get kam() { return KAM; }, get senasteSteg() { return senasteSteg; } };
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
  // Träffstoppets längd per händelse (sekunder): jabben kort, raka slaget och sparken längre, dödsslaget längst.
  const STOPP = { traff: 0.07, traffStor: 0.1, hjalteTraff: 0.08, dod: 0.13 };
  const AFFISCH = 'assets/arenan/affisch.webp';
  function byggScen(sc, id) {
    sc.q = {};
    sc.el.classList.add('ar-scen');
    sc.el.innerHTML = hudHtml();
    sc.rita = (nu, dt) => {
      const w = hitta(id);
      if (!w || STILLA) return;
      dt = dt || 1 / 60;
      // Träffstopp, som i ett fightingspel: när ett slag tar stannar bilden ett par hundradelar (kameran skakar vidare),
      // så att smällen syns och känns. Spelet visas sedan en aning efter kampen och tar igen det i 1,4 × fart på en
      // knapp halv sekund; kampen själv räknas som förut, bara bilden ligger högst 0,3 s efter.
      const st = sc.stopp || (sc.stopp = { lag: 0, kvar: 0, steg: -1, nu: 0 });
      if (nu < st.nu - 1) { st.lag = 0; st.kvar = 0; st.steg = -1; }
      st.nu = nu;
      let dtBild = dt;
      if (st.kvar > 0) { const d = Math.min(dt, st.kvar); st.kvar -= d; st.lag = Math.min(0.3, st.lag + d); dtBild = dt - d; }
      else if (st.lag > 0) { const d = Math.min(st.lag, dt * 0.4); st.lag -= d; dtBild = dt + d; }
      const vy = vyFor(w, nu - st.lag * 1000);
      if (vy.k) {
        if (vy.steg < st.steg - 1) st.steg = -1;
        for (const e of vy.fx) {
          if (e.s <= st.steg || e.s > vy.steg) continue;
          const langd = STOPP[e.typ];
          if (langd && st.lag < 0.24) st.kvar = Math.max(st.kvar, langd);
        }
        st.steg = Math.floor(vy.steg);
      }
      if (sc.g) sc.g.rita(vy, dtBild, nu);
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
