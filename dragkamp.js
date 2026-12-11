// dragkamp.js — DRAGKAMP (David 2026-12-08). En egen widgettyp, templateTugOfWar: två lag drar i ett rep, och
// TikTok-chatten är lagen. Tittarna väljer lag med 1 eller 2 (eller lagets namn), och varje chattrad från en
// lagmedlem drar repet åt lagets håll. Laget som drar knuten över sin linje vinner — det finns ingen klocka som
// avgör (David 2026-12-11). Inga priser.
//
// REGLERNA OCH REPETS RÖRELSE LIGGER I dragkamp-modell.js (utan DOM, provas med node:test). Den här filen håller
// läget per widget, tar emot chatten, ritar på en canvas och bygger panelen och katalogkortet. Mönstret är Kulraces
// (kulrace.js): samma tidslinje ur tidsstämplar, samma lagring, samma bildruteslinga.
//
// GRATIS ATT VARA MED. Alla som skriver 1 eller 2 är med, högst 50 per lag, och första valet gäller hela rundan.
// Likes drar lite och en gåva ger ett ryck — bara för den som redan valt lag. En gåva får aldrig vara ett villkor för
// att delta: det kan bryta mot TikToks LIVE-regler (se quiz.js). Inga ljud (Davids regel 2026-12-02).
//
// FASERNA: vila → anmälan (nedräkning) → runda (ingen klocka: den slutar när knuten dras över en linje; efter 45 s
// räknas varje drag dubbelt och efter 90 s tredubbelt, och då glider knuten mot laget som leder) → avgjort → vinnarkortet med lagets topp 3 → paus → ny anmälan. Streamern eller en moderator öppnar anmälan med
// !dragkamp (samma regel som !kulrace: isModerator || isHost); skrivs !dragkamp igen under anmälan startar rundan
// direkt. Streamern kan också starta med knapparna i panelen (bara studion). Med "Tittarna startar själva" påslaget
// öppnar den första 1:an eller 2:an anmälan, och en ny anmälan öppnas av sig själv efter pausen (eller direkt när
// någon väljer lag under pausen). Den som kommer under rundan kan också välja lag och dra direkt.
//
// SAMMA RUNDA I VARJE OBS-KÄLLA. Tidslinjen räknas ur händelsernas egna tidsstämplar (servertid), aldrig ur när en
// viss webbläsare råkade få dem. Modellen sorterar händelserna och stegar med fast tidssteg, så två källor som får
// samma händelser visar samma runda och samma vinnare. Läget överlever en omladdning (localStorage).
//
// RITNINGEN. En canvas per widget, en gemensam bildruteslinga. Tavlans fasta delar (bakgrund, mark, linjer) ritas en
// gång till en egen bild per storlek. Slingan ritar inte när sidan eller OBS-källan är dold, när duken inte syns, och
// den står still helt när ingen dragkampswidget finns. DOM:en skrivs aldrig om under en runda.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraDragkamp) return;
  const M = window.VyraDragkampModell;
  if (!M) { console.error('dragkamp-modell.js saknas — Dragkamp kan inte ritas'); return; }

  const TYP = 'templateTugOfWar';
  const OVERLAY = (() => { try { return document.documentElement.classList.contains('overlay-output') || new URLSearchParams(location.search).has('overlay'); } catch (_) { return false; } })();
  const FARSKT_MS = 15000, LAGRING = 'vyra-dragkamp-';
  const AVGJORT_MS = 2800, VINNARE_MS = 8000, DRA_MS = 900, STALLNING_MS = 7000, MELLAN_MS = 8000;
  // Världen: 720 × 940. Tavlan är högre än bred så att den ryms bredvid TikToks chatt i en stående bild, och texten
  // kan vara stor nog att läsas i en telefon.
  const B = 720, H = 940, BAS_BREDD = 360, BAS_HOJD = BAS_BREDD * H / B;
  const MITT = B / 2, MARK = 640, MARK_H = 52, REP_Y = 540;
  // Kameran: lagens linjer står RESA från mitten i världen, knuten rör sig SKARM_RESA på skärmen, gungningen syns med
  // GUNG_SKALA. KANT är kortets inre marginal och SKAK_MAX den största skakningen; ingen figur når närmare kanten än så.
  const RESA = 250, SKARM_RESA = 48, GUNG_SKALA = 150, KANT = 12, SKAK_MAX = 12, ZOOM_AVGOR = 0.07;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };

  // SPELET ÖVERST (live 2026-12-09, David: "lägg den under"). Ett nytt spel fick lager 1 och hamnade
  // under widgetar som redan låg i layouten: i inspelningen täckte topplistans krona (BATBOUTI) och
  // combo-rutan spelplanen. Ett SYNLIGT spel ritas därför ovanför alla andra widgetar i layouten,
  // oavsett sitt sparade lager. Ett dolt spel och en katalogminiatyr rörs inte, och det sparade
  // lagret ändras aldrig — döljs spelet är ordningen exakt som förut.
  const spelLager = (w, dold) => {
    const eget = Number(w && w.layer) || 1;
    const lista = typeof state !== 'undefined' && state && Array.isArray(state.widgets) ? state.widgets : [];
    if (dold || !lista.includes(w)) return eget;
    return Math.max(eget, 1 + Math.max(0, ...lista.filter(x => x && x !== w && !x.hidden).map(x => Number(x.layer) || 1)));
  };
  // Samma säkra bildhantering som kulrace.js: VyraSafe när den finns, annars bara http(s), assets/ och /api/.
  const MAX_BILD = 4096;
  const sakerBild = s => { try { return window.VyraSafe && window.VyraSafe.src ? window.VyraSafe.src(String(s || ''), '') : (/^(https?:|assets\/|\/api\/)/.test(String(s || '')) ? String(s) : ''); } catch (_) { return ''; } };
  const kortBild = s => { const b = sakerBild(s); return b.length <= MAX_BILD ? b : ''; };
  const STD = Object.freeze({ namn1: 'Röda', namn2: 'Blå', farg1: '#ff5a4e', farg2: '#3fa7ff' });
  const farg = (v, f) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : f;
  const lagNamn = (v, f) => { const t = String(v == null ? '' : v).normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 14); return t || f; };
  const inst = w => ({
    anmalan: klamp(w && w.dkAnmalan, 10, 120, 20) * 1000,
    paus: klamp(w && w.dkPaus, 5, 120, 12) * 1000,
    rundor: [1, 3, 5].includes(Number(w && w.dkRundor)) ? Number(w.dkRundor) : 3,
    auto: !(w && w.dkAuto === false),
    likes: !(w && w.dkLikes === false),
    gavor: !(w && w.dkGavor === false),
    rubrik: String(w && w.dkRubrik != null ? w.dkRubrik : 'DRAGKAMP').slice(0, 20),
    namn: [null, lagNamn(w && w.dkNamn1, STD.namn1), lagNamn(w && w.dkNamn2, STD.namn2)],
    farg: [null, farg(w && w.dkFarg1, STD.farg1), farg(w && w.dkFarg2, STD.farg2)],
  });
  const namnAv = e => String((e && (e.nickname || e.displayName || e.username || e.uniqueId)) || 'Tittare').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || 'Tittare';

  // ---------- läget per widget ----------
  // { t0: anmälan öppnade, t1: rundan startar, langd: rundans längd i ms (låst när anmälan öppnar),
  //   deltagare: [{ id, nyck, namn, bild, lag }], handelser: [{ s, t, u, lag? }], senaste: { vinnare, namn, farg, ställning } | null,
  //   test, runda: rundans nummer i matchen (1…), bastAv: matchens längd (1, 3 eller 5), resultat: [vinnare 0|1|2 per färdig runda],
  //   mvp: Map u -> { u, lag, drag, vid, r } — de färdiga rundornas drag per tittare (vid: tidsstämpeln för det
  //   senaste räknade draget, r: rundor med minst ett drag) }
  //
  // BÄST AV TRE (David 2026-12-11: "spelet tar slut snabbt, jag vill att det tar lite tid så folk stannar — gäller alla
  // våra spel"). En match är flera rundor: först till två vunna rundor vinner (dkRundor, 3 som standard; 1 är en enda
  // runda som förut). Lagen står kvar mellan rundorna, och nya kan välja lag under den korta anmälan före varje runda.
  // Efter varje runda visas ställningen. En oavgjord runda ger ingen vinst; efter två extra rundor avgör ledningen.
  // Allt räknas ur rundornas bestämda resultat, så varje OBS-källa visar samma match.
  const LAGE = new Map(), KORNING = new Map();
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  // RUNDAN HAR INGEN TID (David 2026-12-11): den slutar när knuten dras över en linje. langd är bara modellens tak,
  // och tystnaden (TYST) avslutar en runda där ingen drar längre — i studiotestet efter några sekunder.
  const LANGD = M.MAX_LANGD * M.STEG_MS, TEST_TYST = 6 * M.HZ;
  const tomt = () => ({ t0: 0, t1: 0, langd: LANGD, deltagare: [], handelser: [], senaste: null, test: false, runda: 1, bastAv: 1, resultat: [], mvp: new Map() });
  // Rundorna som krävs för att vinna matchen, och hur många rundor som högst spelas (två extra för oavgjorda).
  const krav = s => Math.ceil((s.bastAv || 1) / 2);
  // Ställningen: vunna rundor per lag, med den pågående om den är avgjord. [0, lag 1, lag 2].
  function stallning(s, k) {
    const ut = [0, 0, 0];
    for (const v of s.resultat) if (v) ut[v]++;
    if (k && k.slut && k.vinnare) ut[k.vinnare]++;
    return ut;
  }
  // Matchens vinnare när den är avgjord (1, 2 eller 0 för oavgjort), annars null. Gäller efter rundan k.
  function matchVinnare(s, k) {
    if (!k || !k.slut) return null;
    const st = stallning(s, k), spelade = s.resultat.length + 1;
    if (st[1] >= krav(s)) return 1;
    if (st[2] >= krav(s)) return 2;
    if (spelade >= (s.bastAv || 1) + 2 || (s.bastAv || 1) === 1) return st[1] > st[2] ? 1 : st[2] > st[1] ? 2 : 0;
    return null;
  }
  // RUNDANS REGEL ur ställningen före rundan (se dragkamp-modell.js): laget som ligger under får en vändningschans,
  // och står det lika när båda är en runda från att vinna — eller när de oavgjorda rundorna ätit upp matchen — blir
  // rundan avgörande. Första rundan och en enda runda är alltid vanliga.
  function regelFor(bastAv, resultat) {
    if ((bastAv || 1) === 1) return { typ: 'vanlig' };
    const st = [0, 0, 0];
    for (const v of resultat) if (v) st[v]++;
    if (st[1] !== st[2]) return { typ: 'vandning', lag: st[1] < st[2] ? 1 : 2 };
    return st[1] === Math.ceil(bastAv / 2) - 1 || resultat.length >= bastAv ? { typ: 'avgorande' } : { typ: 'vanlig' };
  }
  // MATCHENS DRAG per tittare: de färdiga rundorna (s.mvp) plus den pågående. Vid lika många drag står den först som
  // nådde siffran först — vars senaste räknade drag kom tidigast.
  function summa(s, k) {
    const ut = new Map();
    for (const [u, x] of s.mvp) ut.set(u, Object.assign({}, x));
    if (k) for (const [u, p] of k.folk) {
      if (!(p.drag > 0)) continue;
      const x = ut.get(u) || { u, lag: p.lag, drag: 0, vid: 0, r: 0 };
      x.drag += p.drag; x.vid = s.t1 + p.sist * M.STEG_MS; x.r++; x.lag = p.lag;
      ut.set(u, x);
    }
    return ut;
  }
  const iOrdning = (a, b) => b.drag - a.drag || a.vid - b.vid || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0);
  function giltigDeltagare(d) {
    return d && typeof d.id === 'string' && Array.isArray(d.nyck) && (d.lag === 1 || d.lag === 2)
      ? { id: d.id.slice(0, 70), nyck: d.nyck.filter(x => typeof x === 'string').slice(0, 2), namn: String(d.namn || 'Tittare').slice(0, 24), bild: kortBild(d.bild), lag: d.lag } : null;
  }
  function lage(w) {
    const id = String(w.id);
    let s = LAGE.get(id);
    if (!s) {
      s = tomt();
      try {
        const sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null');
        if (sp && Number.isFinite(sp.t0) && Number.isFinite(sp.t1)) {
          s.t0 = sp.t0; s.t1 = sp.t1; s.langd = LANGD;
          s.deltagare = (Array.isArray(sp.deltagare) ? sp.deltagare : []).map(giltigDeltagare).filter(Boolean).slice(0, 2 * M.MAX_PER_LAG);
          s.handelser = (Array.isArray(sp.handelser) ? sp.handelser : []).filter(h => h && Number.isInteger(h.s) && typeof h.u === 'string' && /^[mdlg]$/.test(h.t)).slice(0, M.MAX_HANDELSER);
          s.senaste = sp.senaste && typeof sp.senaste.namn === 'string' ? { vinnare: [0, 1, 2].includes(sp.senaste.vinnare) ? sp.senaste.vinnare : 0, namn: sp.senaste.namn.slice(0, 14), farg: farg(sp.senaste.farg, '#e9dfc8'), stallning: /^\d–\d$/.test(sp.senaste.stallning) ? sp.senaste.stallning : '' } : null;
          s.bastAv = [1, 3, 5].includes(sp.bastAv) ? sp.bastAv : 1;
          s.resultat = (Array.isArray(sp.resultat) ? sp.resultat : []).filter(v => v === 0 || v === 1 || v === 2).slice(0, s.bastAv + 1);
          s.runda = s.resultat.length + 1;
          for (const x of (Array.isArray(sp.mvp) ? sp.mvp : []).slice(0, 2 * M.MAX_PER_LAG)) {
            if (!Array.isArray(x) || typeof x[0] !== 'string' || (x[1] !== 1 && x[1] !== 2) || !(Number.isInteger(x[2]) && x[2] > 0) || !Number.isFinite(x[3])) continue;
            s.mvp.set(x[0].slice(0, 70), { u: x[0].slice(0, 70), lag: x[1], drag: x[2], vid: x[3], r: klamp(x[4], 1, 9, 1) });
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
    sparaKo.add(w);
    const gor = () => { sparTimer = 0; for (const x of sparaKo) { const l = LAGE.get(String(x.id)); if (!l || l.test) continue; try { localStorage.setItem(LAGRING + x.id, JSON.stringify({ t0: l.t0, t1: l.t1, langd: l.langd, deltagare: l.deltagare, handelser: l.handelser, senaste: l.senaste, bastAv: l.bastAv, resultat: l.resultat, mvp: [...l.mvp.values()].map(x => [x.u, x.lag, x.drag, x.vid, x.r]) })); } catch (_) {} } sparaKo.clear(); };
    if (direkt) { clearTimeout(sparTimer); gor(); } else if (!sparTimer) sparTimer = setTimeout(gor, 1000);
  }
  // Körningen byggs när rundan startat och hålls i minnet. Den byggs om om starten flyttats (!dragkamp under anmälan).
  function korning(w, s) {
    const id = String(w.id), nyckel = s.t0 + '|' + s.t1 + '|' + s.langd + '|' + s.runda;
    let k = KORNING.get(id);
    if (!k || k.__nyckel !== nyckel) {
      k = M.skapaKorning({ fro: M.rundFro(s.t0), langd: M.MAX_LANGD, utanTid: true, tyst: s.test ? TEST_TYST : M.TYST_STEG, handelser: s.handelser, regel: regelFor(s.bastAv, s.resultat) });
      k.__nyckel = nyckel;
      KORNING.set(id, k);
    }
    return k;
  }
  // En avslutad match lämnar sitt resultat kvar till nästa vila ("Förra matchen"). En match som avbröts mitt i
  // lämnar inget.
  function arkivera(w, s) {
    const k = s.t0 && s.deltagare.length ? KORNING.get(String(w.id)) : null;
    const v = matchVinnare(s, k);
    if (v == null) return;
    const i = inst(w), st = stallning(s, k);
    s.senaste = { vinnare: v, namn: v ? i.namn[v] : 'Oavgjort', farg: v ? i.farg[v] : '#e9dfc8', stallning: s.bastAv > 1 ? st[1] + '–' + st[2] : '' };
  }
  function oppna(w, s, at) {
    const i = inst(w);
    arkivera(w, s);
    s.t0 = at; s.t1 = at + i.anmalan; s.langd = LANGD; s.deltagare = []; s.handelser = [];
    s.runda = 1; s.bastAv = i.rundor; s.resultat = []; s.mvp = new Map();
    KORNING.delete(String(w.id));
  }
  // Nästa runda i matchen: samma lag står kvar (deras val läggs in på steg 0), och en kort anmälan låter nya välja lag.
  function nyRunda(w, s, at) {
    const k = KORNING.get(String(w.id));
    if (!k || !k.slut || matchVinnare(s, k) != null) return false;
    s.mvp = summa(s, k);
    s.resultat.push(k.vinnare);
    s.runda = s.resultat.length + 1;
    s.t0 = at; s.t1 = at + (s.test ? 4000 : MELLAN_MS);
    s.handelser = s.deltagare.map(d => ({ s: 0, t: 'm', u: d.id, lag: d.lag }));
    KORNING.delete(String(w.id));
    return true;
  }
  // Tidslinjen framåt, bara ur tidsstämplar: en tom anmälan som löpt ut blir vila, och efter pausen öppnas nästa
  // anmälan (om tittarna startar själva) på exakt den tid rundan bestämmer — samma i varje källa.
  function framat(w, s, nu) {
    for (let varv = 0; varv < 4; varv++) {
      if (!s.t0) return;
      if (nu >= s.t1 && !s.deltagare.length) { s.t0 = 0; s.t1 = 0; spara(w); return; }
      if (nu < s.t1) return;
      const k = korning(w, s);
      M.stega(k, Math.floor((nu - s.t1) / M.STEG_MS));
      if (!k.slut) return;
      const slutAt = s.t1 + k.slut * M.STEG_MS;
      if (matchVinnare(s, k) == null) {
        // Mitt i matchen: efter ställningen startar nästa runda av sig själv, även utan "Tittarna startar själva".
        const ny = slutAt + AVGJORT_MS + STALLNING_MS;
        if (nu < ny) return;
        nyRunda(w, s, ny); spara(w);
        continue;
      }
      const nasta = slutAt + AVGJORT_MS + VINNARE_MS + inst(w).paus;
      if (nu < nasta) return;
      arkivera(w, s);
      s.test = false;   // efter ett test i studion är nästa omgång en riktig
      if (inst(w).auto) oppna(w, s, nasta); else { s.t0 = 0; s.t1 = 0; s.deltagare = []; s.handelser = []; KORNING.delete(String(w.id)); }
      spara(w);
    }
  }
  // Var i tidslinjen är vi? { fas: 'vila'|'anmalan'|'runda'|'avgjort'|'stallning'|'vinnare'|'paus', ... }
  function fas(w, nu) {
    const s = lage(w);
    framat(w, s, nu);
    if (!s.t0) return { fas: 'vila' };
    if (nu < s.t1) return { fas: 'anmalan', kvar: s.t1 - nu };
    const k = korning(w, s), steg = (nu - s.t1) / M.STEG_MS;
    M.stega(k, Math.floor(steg));
    if (!k.slut || steg < k.slut) return { fas: 'runda', steg, k, spelat: nu - s.t1 };
    const efter = nu - (s.t1 + k.slut * M.STEG_MS);
    if (efter < AVGJORT_MS) return { fas: 'avgjort', k, efter, steg: k.slut };
    if (matchVinnare(s, k) == null) return { fas: 'stallning', k, efter: efter - AVGJORT_MS, kvar: AVGJORT_MS + STALLNING_MS - efter, steg: k.slut };
    if (efter < AVGJORT_MS + VINNARE_MS) return { fas: 'vinnare', k, efter: efter - AVGJORT_MS, steg: k.slut };
    return { fas: 'paus', k, kvar: AVGJORT_MS + VINNARE_MS + inst(w).paus - efter, steg: k.slut };
  }
  const hittaDeltagare = (s, nyck) => s.deltagare.findIndex(d => d.nyck.some(n => nyck.includes(n)));
  const iLaget = (s, lag) => s.deltagare.reduce((n, d) => n + (d.lag === lag ? 1 : 0), 0);

  // En livehändelse mot en widget, bedömd på sin egen tidsstämpel. Returnerar vad som hände (för proven).
  function hantera(w, e, nu) {
    const i = inst(w), t = M.tolka(e, i.namn[1], i.namn[2]);
    if (!t) return null;
    const at = Number(e && e.at) || (e && e.timestamp && Date.parse(e.timestamp)) || nu || Date.now();
    const s = lage(w);
    let f = fas(w, at);
    if (t.start) {
      if (f.fas === 'anmalan') {
        if (!s.deltagare.length) return null;
        s.t1 = at; spara(w, true); return 'startad';
      }
      if (f.fas === 'runda') return null;
      if ((f.fas === 'avgjort' || f.fas === 'stallning') && nyRunda(w, s, at)) { spara(w, true); return 'nasta'; }
      oppna(w, s, at); spara(w, true); return 'oppnad';
    }
    const nyck = M.nycklar(e);
    if (!nyck.length) return null;
    let idx = hittaDeltagare(s, nyck);
    // I pausen efter en runda öppnar ett lagval nästa anmälan direkt (när tittarna startar själva): det är vad
    // "Skriv 1 eller 2 för nästa runda" lovar. Förra rundans lag gäller inte längre.
    if (t.chatt && t.val && f.fas === 'paus' && i.auto) { oppna(w, s, at); f = { fas: 'anmalan' }; idx = -1; }
    // Lägg en händelse i rundan: under anmälan på steg 0, under rundan på sitt eget steg (modellen spolar tillbaka
    // om den kommer sent).
    const lagg = h => {
      if (f.fas === 'runda') { if (!M.laggTill(korning(w, s), h)) return false; }
      else if (s.handelser.length >= M.MAX_HANDELSER) return false;
      s.handelser.push(h);
      return true;
    };
    if (t.chatt) {
      if (idx >= 0) {
        if (f.fas !== 'runda') return f.fas === 'anmalan' ? 'redan' : null;
        if (!lagg({ s: M.stegFor(s.t1, at), t: 'd', u: s.deltagare[idx].id })) return null;
        spara(w);
        return 'drag';
      }
      if (!t.val) return null;
      if (f.fas === 'vila') { if (!i.auto) return null; oppna(w, s, at); f = { fas: 'anmalan' }; }
      else if (f.fas !== 'anmalan' && f.fas !== 'runda') return null;
      if (iLaget(s, t.val) >= M.MAX_PER_LAG) return 'fullt';
      const d = { id: nyck[0], nyck, namn: namnAv(e), bild: kortBild(e.profileImage || e.avatarUrl || e.profilePictureUrl), lag: t.val };
      const steg = f.fas === 'runda' ? M.stegFor(s.t1, at) : 0;
      if (!lagg({ s: steg, t: 'm', u: d.id, lag: t.val })) return null;
      s.deltagare.push(d);
      // Den som väljer lag mitt i rundan drar direkt med samma rad.
      if (f.fas === 'runda') lagg({ s: steg, t: 'd', u: d.id });
      spara(w, true);
      return 'med';
    }
    if ((t.like && i.likes) || (t.gava && i.gavor)) {
      if (f.fas !== 'runda' || idx < 0) return null;
      if (!lagg({ s: M.stegFor(s.t1, at), t: t.gava ? 'g' : 'l', u: s.deltagare[idx].id })) return null;
      spara(w);
      return t.gava ? 'ryck' : 'like';
    }
    return null;
  }

  // ---------- bilder ----------
  const BILDER = new Map();   // url -> { img, ok, fel }
  function bild(url) {
    if (!url || typeof Image === 'undefined') return null;
    let b = BILDER.get(url);
    if (!b) {
      if (BILDER.size > 200) { const forst = BILDER.keys().next().value; BILDER.delete(forst); }
      b = { img: new Image(), ok: false, fel: false };
      b.img.decoding = 'async';
      b.img.onload = () => { b.ok = true; HUVUD.clear(); };
      b.img.onerror = () => { b.fel = true; };
      b.img.src = url;
      BILDER.set(url, b);
    }
    return b.ok ? b.img : null;
  }

  // ---------- färger och text ----------
  const C = {
    tavla1: '#161c24', tavla2: '#0c1015', kant: '#2b3440', mark1: '#1b2129', mark2: '#11151a', markKant: 'rgba(244,236,220,0.14)',
    rep: '#c29a5c', repMork: '#6f5230', repLjus: '#ecd29c', knut: '#7a5730', band: '#ffc24a', byxor: '#4a5463', skor: '#1a1e25',
    text: '#f4ecdc', dampad: '#a8b0ba', guld: '#ffc24a', mork: 'rgba(10,13,18,0.88)', kort: 'rgba(8,10,14,0.96)', oavgjort: '#e9dfc8'
  };
  const FONT = 'Inter, "Segoe UI", Arial, sans-serif';
  const hex = f => [parseInt(f.slice(1, 3), 16), parseInt(f.slice(3, 5), 16), parseInt(f.slice(5, 7), 16)];
  const rgba = (f, a) => { const [r, g, b] = hex(f); return `rgba(${r},${g},${b},${a})`; };
  const blanda = (f, m, t) => { const a = hex(f), b = hex(m); return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * t).toString(16).padStart(2, '0')).join(''); };
  // Text på en yta i lagfärgen: mörk på ljusa färger (gul, ljusgrön), annars vit.
  const ljus = f => { const [r, g, b] = hex(f).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.42; };
  const textPa = f => ljus(f) ? '#14100c' : '#ffffff';
  const nyDuk = (b, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, b); c.height = Math.max(1, h); return c; };
  function rundRekt(g, x, y, b, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath(); }
  function passa(g, text, max) {
    if (g.measureText(text).width <= max) return text;
    const t = Array.from(text);
    while (t.length > 1 && g.measureText(t.join('') + '…').width > max) t.pop();
    return t.join('') + '…';
  }
  const tid = ms => { const s = Math.ceil(Math.max(0, ms) / 1000), m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };
  const initial = namn => Array.from(String(namn || '').replace(/^[@_.\s]+/, '') || '?')[0].toLocaleUpperCase('sv-SE');

  // ---------- tavlans fasta delar ----------
  // Kortet och markens grund ritas en gång per storlek. Det som hör till världen — linjerna, zonerna, stenarna — ritas
  // per bildruta och glider med kameran, så att marken rör sig under figurerna när knuten flyttar sig.
  const TAVLOR = new Map();   // pixelstorlek -> offscreen-bild
  function ritaTavla(g, y0, h) {
    const bg = g.createLinearGradient(0, y0, 0, y0 + h);
    bg.addColorStop(0, C.tavla1); bg.addColorStop(1, C.tavla2);
    g.fillStyle = bg; rundRekt(g, 4, y0 + 4, B - 8, h - 8, 34); g.fill();
    g.strokeStyle = C.kant; g.lineWidth = 3; rundRekt(g, 5.5, y0 + 5.5, B - 11, h - 11, 33); g.stroke();
    const mk = g.createLinearGradient(0, MARK, 0, MARK + MARK_H);
    mk.addColorStop(0, C.mark1); mk.addColorStop(1, C.mark2);
    g.fillStyle = mk; g.fillRect(8, MARK, B - 16, MARK_H);
    g.fillStyle = C.markKant; g.fillRect(8, MARK, B - 16, 2);
  }
  function tavla(pxB, pxH) {
    const nyckel = pxB + 'x' + pxH;
    let b = TAVLOR.get(nyckel);
    if (!b) {
      if (TAVLOR.size > 4) TAVLOR.clear();
      b = nyDuk(pxB, pxH);
      const g = b.getContext('2d');
      if (g) { g.scale(pxB / B, pxH / H); ritaTavla(g, 0, H); }
      TAVLOR.set(nyckel, b);
    }
    return b;
  }
  // Stenarna ligger i världen och upprepas var B:e enhet, så att marken aldrig tar slut när kameran glider.
  const STENAR = (() => { const r = M.slump(M.fro('dragkamp-mark')), ut = []; for (let n = 0; n < 46; n++) ut.push([r() * B, MARK + 9 + r() * (MARK_H - 16), 1 + r() * 2.2]); return ut; })();
  // En punkt i världen (0 = mittlinjen, ±RESA = lagens linjer) på skärmen: MITT + v − kam.
  function ritaMark(g, i, kam, zon) {
    g.save(); g.beginPath(); g.rect(8, MARK - 10, B - 16, MARK_H + 10); g.clip();
    g.fillStyle = 'rgba(244,236,220,0.07)';
    for (const [vx, y, s] of STENAR) { const x = (((vx - kam) % B) + B) % B; g.beginPath(); g.ellipse(x, y, s * 1.4, s, 0, 0, Math.PI * 2); g.fill(); }
    for (const lag of [1, 2]) {
      const r0 = lag === 1 ? -1 : 1, x1 = MITT + r0 * RESA * M.VARNING - kam, x2 = MITT + r0 * RESA - kam;
      const v = Math.min(x1, x2), b = Math.abs(x2 - x1);
      const puls = zon && zon.lag === lag ? zon.djup * (0.5 + 0.5 * Math.sin(zon.t * 14)) : 0;
      // Varningszonen: snedstreck i färgen hos laget som vinner på den sidan; den pulserar när knuten är där.
      g.save(); g.beginPath(); g.rect(v, MARK + 2, b, MARK_H); g.clip();
      g.fillStyle = rgba(i.farg[lag], 0.12 + 0.3 * puls); g.fillRect(v, MARK + 2, b, MARK_H);
      g.strokeStyle = rgba(i.farg[lag], 0.3); g.lineWidth = 3;
      for (let x = v - 60; x < v + b + 12; x += 12) { g.beginPath(); g.moveTo(x, MARK + MARK_H + 2); g.lineTo(x + 48, MARK + 2); g.stroke(); }
      g.restore();
      // Mållinjen i lagets färg, med siffran man skriver bredvid.
      g.fillStyle = i.farg[lag]; g.fillRect(x2 - 3 - 2 * puls, MARK - 6, 6 + 4 * puls, MARK_H + 6);
      const sx = x2 + r0 * 30;
      g.fillStyle = i.farg[lag]; rundRekt(g, sx - 19, MARK + 8, 38, 36, 7); g.fill();
      g.fillStyle = textPa(i.farg[lag]); g.font = `900 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(lag), sx, MARK + 27);
    }
    g.fillStyle = 'rgba(244,236,220,0.55)';
    for (let y = MARK - 2; y < MARK + MARK_H; y += 9) g.fillRect(MITT - kam - 1.5, y, 3, 5);
    g.restore();
  }

  // ---------- huvuden: profilbild eller initial ----------
  const HUVUD = new Map();
  function huvudBild(d, lagFarg, rpx) {
    const img = d && bild(d.bild), nyckel = (d ? d.id : '-') + '|' + rpx + '|' + lagFarg + '|' + (img ? 1 : 0);
    let s = HUVUD.get(nyckel);
    if (s) return s;
    if (HUVUD.size > 300) HUVUD.clear();
    const st = Math.ceil(rpx * 2 + 2), c = st / 2;
    s = nyDuk(st, st);
    const g = s.getContext('2d');
    if (!g) return s;
    g.save(); g.beginPath(); g.arc(c, c, rpx, 0, Math.PI * 2); g.clip();
    g.fillStyle = blanda(lagFarg, '#ffffff', 0.55); g.fillRect(0, 0, st, st);
    if (img) {
      const kv = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height) || 1;
      try { g.drawImage(img, ((img.naturalWidth || img.width) - kv) / 2, ((img.naturalHeight || img.height) - kv) / 2, kv, kv, c - rpx, c - rpx, rpx * 2, rpx * 2); } catch (_) {}
    } else if (d) {
      g.fillStyle = blanda(lagFarg, '#000000', 0.45); g.font = `900 ${Math.round(rpx * 1.1)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(initial(d.namn), c, c + rpx * 0.08);
    }
    g.restore();
    g.lineWidth = Math.max(1, rpx * 0.14); g.strokeStyle = lagFarg; g.beginPath(); g.arc(c, c, rpx - g.lineWidth / 2, 0, Math.PI * 2); g.stroke();
    HUVUD.set(nyckel, s);
    return s;
  }
  function huvud(g, d, lagFarg, x, y, r, skala) {
    const rpx = Math.max(3, Math.round(r * skala)), sp = huvudBild(d, lagFarg, rpx), st = sp.width / skala;
    g.drawImage(sp, x - st / 2, y - st / 2, st, st);
  }

  // ---------- uppställningen: ren geometri, utan duk (provas i tests/dragkamp.test.js) ----------
  // Kameran följer knuten. I världen står lagens linjer RESA från mitten; på skärmen flyttar sig knuten bara
  // SKARM_RESA, och resten av färden syns som att marken glider under figurerna. Gungningen (modellens g) läggs på
  // knuten oförminskad, så att varje drag syns som ett ryck. Laget som backar mot kanten trängs ihop i stället för att
  // kliva ut ur bild: avståndet mellan dragarna räknas fram ur hur mycket plats som finns kvar till kortets kant.
  const BEN = 74, KROPP = 66, HALS = 32, HUVUD_R = 24, ARM = 31, LAR = 40, RACK = 46, SKO = 14;
  const D0 = 70, SP_MAX = 60, SKJUT = 7, PULS_MAX = 1.5, LUT_MIN = -0.3, LUT_MAX = 0.68, SVAJ_MAX = 0.08, STUDS_MAX = 12;
  const kl = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
  const knutSkarm = (x, g) => MITT + kl(x, -1, 1) * SKARM_RESA + kl(g, -M.GUNG_MAX, M.GUNG_MAX) * GUNG_SKALA;
  const kamera = x => kl(x, -1, 1) * (RESA - SKARM_RESA);
  // Mittleden (knä, armbåge) mellan a och b med två lika långa delar, böjd åt hållet `rikt`.
  function led(a, b, len, rikt) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const h = d < 2 * len ? Math.sqrt(len * len - d * d / 4) : 0;
    let nx = -dy / d, ny = dx / d;
    if (nx * rikt[0] + ny * rikt[1] < 0) { nx = -nx; ny = -ny; }
    return [(a[0] + b[0]) / 2 + nx * h, (a[1] + b[1]) / 2 + ny * h];
  }
  // En dragare. hx, hy: den främre handen på repet. bort: −1 för laget till vänster. lut: kroppens lutning bakåt i
  // radianer (negativ = dras framåt). jubel 0–1: armarna i luften. Axeln ligger RACK bakom handen, och fötterna
  // placeras så att kroppen hänger bakåt från dem — fötterna står alltid på marken.
  function figurForm(hx, hy, bort, lut, jubel, studs) {
    lut = kl(lut, LUT_MIN, LUT_MAX); jubel = kl(jubel, 0, 1); studs = kl(studs, 0, STUDS_MAX);
    const lb = lut * 0.7, lh = lut * 0.8;
    const ax = hx + bort * RACK, fx = ax - bort * (Math.sin(lb) * BEN + Math.sin(lut) * KROPP);
    const fotF = [fx - bort * 16, MARK - 6], fotB = [fx + bort * 12, MARK - 6];
    const hoft = [fx + bort * Math.sin(lb) * BEN, MARK - 6 - Math.cos(lb) * BEN];
    const axel = [ax, hoft[1] - Math.cos(lut) * KROPP];
    const huv = [ax + bort * Math.sin(lh) * HALS, axel[1] - Math.cos(lh) * HALS];
    const mix = (p, q) => [p[0] + (q[0] - p[0]) * jubel, p[1] + (q[1] - p[1]) * jubel];
    const handF = mix([hx, hy], [ax - bort * 18, axel[1] - 64 - studs]), handB = mix([hx + bort * 16, hy], [ax + bort * 20, axel[1] - 60 - studs]);
    const upp = jubel > 0.5;
    const armbF = led(axel, handF, ARM, upp ? [-bort, 0] : [0, 1]), armbB = led(axel, handB, ARM, upp ? [bort, 0] : [0, 1]);
    const knaF = led(hoft, fotF, LAR, [-bort, -0.3]), knaB = led(hoft, fotB, LAR, [-bort, -0.3]);
    // Lådan runt allt som ritas: leder med halva linjebredden, skor, handskar och huvudet med sin ring.
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const ta = (p, r) => { x0 = Math.min(x0, p[0] - r); y0 = Math.min(y0, p[1] - r); x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r); };
    for (const p of [hoft, knaF, knaB, armbF, armbB]) ta(p, 8);
    ta(axel, 17); ta(handF, 9); ta(handB, 9); ta(huv, HUVUD_R + 2);
    for (const f of [fotF, fotB]) { ta([f[0] - bort * 5 - SKO, MARK + 2], 0); ta([f[0] - bort * 5 + SKO, MARK - 12], 0); }
    return { bort, fotF, fotB, knaF, knaB, hoft, axel, huv, handF, handB, armbF, armbB, box: [x0, y0, x1, y1] };
  }
  // Båda lagens figurer för ett läge. o: { x, g, antal:[,n1,n2], lut:[,l1,l2], puls:[,p1,p2], jubel:[,j1,j2], studs,
  // svaj, klocka }. Varje värde kläms till sitt tillåtna intervall, så provet över hela intervallen gäller allt som ritas.
  function uppstallning(o) {
    const kx = knutSkarm(o.x, o.g), lag = [null, [], []], svans = [0, 0, 0];
    for (const l of [1, 2]) {
      const bort = l === 1 ? -1 : 1, n = Math.max(1, Math.min(3, (o.antal && o.antal[l]) | 0));
      const lut = kl(o.lut ? o.lut[l] : 0.4, LUT_MIN, LUT_MAX), jubel = kl(o.jubel ? o.jubel[l] : 0, 0, 1);
      const skjut = SKJUT * kl(o.puls ? o.puls[l] : 0, 0, PULS_MAX), svaj = kl(o.svaj, 0, SVAJ_MAX), studs = kl(o.studs, 0, STUDS_MAX);
      const lutF = f => kl(lut - f * 0.03 + svaj * Math.sin((Number(o.klocka) || 0) * 1.6 + f * 0.9 + l * 2), LUT_MIN, LUT_MAX);
      // Hur långt bakom sin hand varje figur når, och hur mycket plats det finns kvar till kanten (med skakningen).
      let bak = 58;   // repets svans
      for (let f = 0; f < n; f++) bak = Math.max(bak, figurForm(0, REP_Y, 1, lutF(f), jubel, studs).box[2]);
      const fri = bort < 0 ? kx - KANT - SKAK_MAX : B - KANT - SKAK_MAX - kx;
      const d0 = Math.max(24, Math.min(D0, fri - skjut - bak));
      const sp = n > 1 ? Math.max(0, Math.min(SP_MAX, (fri - d0 - skjut - bak) / (n - 1))) : 0;
      for (let f = 0; f < n; f++) {
        const hx = kx + bort * (d0 + skjut + f * sp);
        lag[l].push({ f, hx, lut: lutF(f), form: figurForm(hx, REP_Y, bort, lutF(f), jubel, studs) });
      }
      svans[l] = lag[l][n - 1].hx + bort * 58;
    }
    return { knutX: kx, lag, svans };
  }
  // Det som rört sig de senaste ögonblicken: lagets tag (figurerna rycker bakåt), senaste gåvan och repets våg.
  function rorelse(k, steg) {
    const puls = [0, 0, 0];
    let ryck = null, vag = { a: 0, fas: 0 };
    for (let n = k.logg.length - 1; n >= 0; n--) {
      const h = k.logg[n], age = (steg - h.s) / M.HZ;
      if (age < 0) continue;
      if (age > 1.2) break;
      puls[h.lag] += (h.t === 'g' ? 2 : h.t === 'l' ? 0.35 : 1) * Math.exp(-age / 0.13);
      if (h.t === 'g' && !ryck) ryck = { age, lag: h.lag, u: h.u };
      const a = (h.t === 'g' ? 10 : 3) * Math.exp(-age / (h.t === 'g' ? 0.32 : 0.15));
      if (a > vag.a) vag = { a, fas: age * 24 };
    }
    puls[1] = Math.min(PULS_MAX, puls[1]); puls[2] = Math.min(PULS_MAX, puls[2]);
    return { puls, ryck, vag };
  }

  // ---------- att rita en figur ----------
  const HANDSKE = '#ece4d2';
  function ritaKropp(g, p, lf, alfa) {
    const bort = p.bort;
    g.save(); g.globalAlpha *= alfa; g.lineCap = 'round'; g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,0.38)'; g.beginPath(); g.ellipse((p.fotF[0] + p.fotB[0]) / 2, MARK + 2, 34, 5, 0, 0, Math.PI * 2); g.fill();
    // Benen med knä, bakre benet mörkare. Skorna står plant på marken.
    for (const [fot, kna, mork] of [[p.fotB, p.knaB, 0.3], [p.fotF, p.knaF, 0]]) {
      g.strokeStyle = blanda(C.byxor, '#000000', mork); g.lineWidth = 15;
      g.beginPath(); g.moveTo(p.hoft[0], p.hoft[1]); g.lineTo(kna[0], kna[1]); g.lineTo(fot[0], fot[1]); g.stroke();
      g.fillStyle = C.skor; g.beginPath(); g.ellipse(fot[0] - bort * 5, MARK - 5, SKO, 6.5, 0, 0, Math.PI * 2); g.fill();
    }
    // Bakre armen bakom kroppen.
    arm(g, p.axel, p.armbB, p.handB, blanda(lf, '#000000', 0.55));
    // Bålen: smal vid höften, bred över axlarna, i lagets tröja med mörkare kant.
    const dx = p.axel[0] - p.hoft[0], dy = p.axel[1] - p.hoft[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    const kropp = () => { g.beginPath(); g.moveTo(p.hoft[0] + nx * 12, p.hoft[1] + ny * 12); g.lineTo(p.axel[0] + nx * 16, p.axel[1] + ny * 16); g.lineTo(p.axel[0] - nx * 16, p.axel[1] - ny * 16); g.lineTo(p.hoft[0] - nx * 12, p.hoft[1] - ny * 12); g.closePath(); };
    g.fillStyle = lf; g.strokeStyle = blanda(lf, '#000000', 0.35); g.lineWidth = 5; kropp(); g.stroke(); g.fill();
    // Bältet: en mörk rand där tröjan möter byxorna.
    g.strokeStyle = C.byxor; g.lineWidth = 6; g.beginPath(); g.moveTo(p.hoft[0] + nx * 12, p.hoft[1] + ny * 12); g.lineTo(p.hoft[0] - nx * 12, p.hoft[1] - ny * 12); g.stroke();
    // Halsen.
    g.strokeStyle = blanda(lf, '#000000', 0.5); g.lineWidth = 11; g.beginPath(); g.moveTo(p.axel[0], p.axel[1]); g.lineTo(p.axel[0] + (p.huv[0] - p.axel[0]) * 0.5, p.axel[1] + (p.huv[1] - p.axel[1]) * 0.5); g.stroke();
    g.restore();
  }
  function arm(g, axel, armb, hand_, farg_) {
    g.strokeStyle = farg_; g.lineWidth = 12;
    g.beginPath(); g.moveTo(axel[0], axel[1]); g.lineTo(armb[0], armb[1]); g.lineTo(hand_[0], hand_[1]); g.stroke();
  }
  function ritaFramarm(g, p, lf, alfa) {
    g.save(); g.globalAlpha *= alfa; g.lineCap = 'round'; g.lineJoin = 'round';
    arm(g, p.axel, p.armbF, p.handF, blanda(lf, '#000000', 0.3));
    for (const h of [p.handB, p.handF]) {
      g.fillStyle = blanda(HANDSKE, '#000000', 0.45); g.beginPath(); g.arc(h[0], h[1], 8.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = HANDSKE; g.beginPath(); g.arc(h[0], h[1] - 0.5, 6.5, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  // ---------- repet ----------
  // Rakt och spänt mellan de yttersta händerna. Det sjunker bara lite vid knuten, och en kort våg löper ut från knuten
  // efter ett drag.
  function ritaRep(g, y, x1, x2, fas_) {
    const pts = [];
    for (let x = x1; x < x2; x += 8) pts.push([x, y(x)]);
    pts.push([x2, y(x2)]);
    const linje = () => { g.beginPath(); pts.forEach(([x, yy], n) => n ? g.lineTo(x, yy) : g.moveTo(x, yy)); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 15; g.save(); g.translate(2, 6); linje(); g.stroke(); g.restore();
    g.strokeStyle = C.repMork; g.lineWidth = 14; linje(); g.stroke();
    g.strokeStyle = C.rep; g.lineWidth = 10.5; linje(); g.stroke();
    // Slagningen: korta snedstreck som följer med repet när det dras (fasen är knutens läge).
    g.lineWidth = 2.6; g.strokeStyle = C.repMork;
    const steg = 9, start = x1 + (((fas_ % steg) + steg) % steg);
    g.beginPath();
    for (let x = start; x < x2; x += steg) { const yy = y(x); g.moveTo(x - 3, yy - 4.6); g.lineTo(x + 3, yy + 4.6); }
    g.stroke();
    g.lineWidth = 1.4; g.strokeStyle = 'rgba(236,210,156,0.75)';
    g.beginPath();
    for (let x = start + 4; x < x2; x += steg) { const yy = y(x); g.moveTo(x - 2.4, yy - 3.6); g.lineTo(x + 0.6, yy + 0.6); }
    g.stroke();
  }
  // Repets svans bakom sista dragaren: rakt bakåt i repets linje, sedan en kort ände som hänger ner med en fransig tamp.
  function repSvans(g, x, y, bort) {
    const ex = x + bort * 34, ey = y + 34;
    const vag = () => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + bort * 18, y); g.quadraticCurveTo(x + bort * 32, y + 1, ex, ey); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = C.repMork; g.lineWidth = 14; vag(); g.stroke();
    g.strokeStyle = C.rep; g.lineWidth = 10.5; vag(); g.stroke();
    g.strokeStyle = C.repLjus; g.lineWidth = 2;
    for (let n = -1; n <= 1; n++) { g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + n * 3, ey + 8); g.stroke(); }
  }
  function ritaKnut(g, x, y, vinkel) {
    // Bandet hänger under knuten och svänger åt motsatt håll mot rörelsen.
    g.save(); g.translate(x, y); g.rotate(vinkel);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(-6, 4); g.lineTo(9, 4); g.lineTo(10, 50); g.lineTo(2, 43); g.lineTo(-6, 50); g.closePath(); g.fill();
    g.fillStyle = C.band; g.beginPath(); g.moveTo(-8, 2); g.lineTo(8, 2); g.lineTo(8, 46); g.lineTo(0, 39); g.lineTo(-8, 46); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(-8, 2, 4, 40);
    g.restore();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x + 1.5, y + 4, 13, 11, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.knut; g.beginPath(); g.ellipse(x, y, 13, 11.5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.repMork; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x - 6, y - 10); g.quadraticCurveTo(x - 1, y, x - 6, y + 10); g.stroke();
    g.beginPath(); g.moveTo(x + 5, y - 10); g.quadraticCurveTo(x + 10, y, x + 5, y + 10); g.stroke();
    g.fillStyle = 'rgba(236,210,156,0.6)'; g.beginPath(); g.ellipse(x - 3, y - 5, 4, 2.4, -0.4, 0, Math.PI * 2); g.fill();
  }

  // ---------- scenen ----------
  // Vad som syns: fas, lag, deltagare, körning och steg. Förhandsbilden (katalogen, pixelvakten) har en egen scen.
  function scenData(sc) {
    const i = sc.inst, d = sc.deltagare || [], k = sc.k;
    const perId = sc.perId || new Map(d.map(x => [x.id, x]));
    const lag = [null, d.filter(x => x.lag === 1), d.filter(x => x.lag === 2)];
    const antal = [0, k ? k.n[1] : lag[1].length, k ? k.n[2] : lag[2].length];
    // Lagens bästa dragare: i en match räknat över hela matchen (så att den som stannar alla rundor syns), annars i
    // rundan. Före första draget de senast anmälda.
    const igang = sc.fas === 'runda' || sc.fas === 'avgjort' || sc.fas === 'stallning' || sc.fas === 'vinnare' || sc.fas === 'paus';
    const ut = x => Object.assign({ drag: x.drag, r: x.r || 1, lag: x.lag }, perId.get(x.u) || { id: x.u, namn: 'Tittare', bild: '' });
    const rang = (n, antal_) => sc.summa ? [...sc.summa.values()].filter(x => x.drag > 0 && (!n || x.lag === n)).sort(iOrdning).slice(0, antal_).map(ut)
      : k && igang ? M.topp(k, n, antal_).map(x => ut(Object.assign({ lag: (k.folk.get(x.u) || {}).lag }, x))) : [];
    const basta = [null, 1, 2].map(n => {
      if (!n) return null;
      const t = sc.fas !== 'vila' ? rang(n, 3) : [];
      return t.length ? t : lag[n].slice(-3).reverse().map(x => Object.assign({ drag: 0 }, x));
    });
    const mvp = sc.fas === 'vinnare' ? rang(0, 1)[0] || null : null;
    const matchDrag = sc.summa ? [...sc.summa.values()].reduce((n, x) => n + x.drag, 0) : k ? k.drag[1] + k.drag[2] : 0;
    return { i, d, k, perId, lag, antal, basta, mvp, matchDrag, summa: !!sc.summa };
  }
  const mjuk = e => 1 - Math.pow(1 - Math.max(0, Math.min(1, e)), 3);
  function ritaScen(g, pxB, pxH, sc) {
    const i = sc.inst, sd = scenData(sc), k = sc.k, u = sc.utsnitt || null;
    const y0 = u ? u.y0 : 0, hojd = u ? u.h : H, skala = pxB / B, sy = pxH / hojd;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pxB, pxH);
    if (u) { g.setTransform(skala, 0, 0, sy, 0, -y0 * sy); ritaTavla(g, y0, hojd); }
    else { g.drawImage(tavla(pxB, pxH), 0, 0); g.setTransform(skala, 0, 0, sy, 0, 0); }
    const steg = sc.steg || 0, frac = steg - Math.floor(steg), sek = steg / M.HZ;
    const klocka = (sc.klocka || 0) / 1000;   // väggklockan i sekunder, för vänteläget
    const fas_ = sc.fas, iRunda = fas_ === 'runda' || fas_ === 'avgjort';
    // Vinnarkortet täcker arenan: den ritas inte alls bakom kortet.
    if (fas_ === 'vinnare') { ritaHud(g, sc, sd, skala, { x: 0, djup: 0, zonLag: 1, t: 0 }); return; }

    // Knutens läge och gungning, mellan två steg. Efter rundan står knuten kvar där den hamnade.
    let x = 0, gung = 0, fart = 0;
    if (k && fas_ !== 'anmalan' && fas_ !== 'vila') {
      if (fas_ === 'runda') { x = k.x + k.v * frac * M.DT; gung = k.g + k.gv * frac * M.DT; fart = k.v; }
      else { x = k.x; gung = fas_ === 'avgjort' ? k.g * Math.exp(-sc.efter / 350) : 0; }
    }
    const t = fas_ === 'runda' ? sek : klocka;
    const djup = iRunda ? Math.max(0, (Math.abs(x) - M.VARNING) / (1 - M.VARNING)) : 0, zonLag = x < 0 ? 1 : 2;
    const rr = k && fas_ === 'runda' ? rorelse(k, steg) : { puls: [0, 0, 0], ryck: null, vag: { a: 0, fas: 0 } };
    // Skakningen: i varningszonen och efter ett ryck. Bestämd av klockan, ingen slump.
    const ryckAge = rr.ryck ? rr.ryck.age : 9;
    const skak = Math.min(SKAK_MAX, (djup > 0 ? 1 + 2.5 * djup : 0) + (ryckAge < 0.4 ? 9 * (1 - ryckAge / 0.4) : 0));
    const sx = skak * (Math.sin(t * 57) * 0.6 + Math.sin(t * 31 + 1) * 0.4), syk = skak * 0.6 * Math.sin(t * 43 + 2);

    // Figurernas hållning. Under rundan: lagets tag lutar dem bakåt, och laget som dras framåt rätar på sig. När
    // rundan är avgjord släpper vinnarna repet och jublar, förlorarna snubblar framåt. Före och efter: de väntar och
    // gungar lätt.
    const v = k ? k.vinnare : 0, efter = sc.efter || 0;
    const lut = [0, 0, 0], jubel = [0, 0, 0];
    for (const lag of [1, 2]) {
      if (fas_ === 'avgjort') {
        const e = mjuk(efter / 600);
        if (!v) lut[lag] = 0.45 - 0.25 * e;
        else if (v === lag) { lut[lag] = 0.5 - 0.45 * e; jubel[lag] = mjuk((efter - 250) / 450); }
        else lut[lag] = 0.5 - 0.78 * e;
      } else if (fas_ === 'runda') {
        const mot = Math.max(0, lag === 1 ? fart : -fart);
        lut[lag] = 0.46 + 0.1 * rr.puls[lag] - 0.55 * Math.min(1, mot * 1.6);
      } else lut[lag] = 0.16;
    }
    const studs = fas_ === 'avgjort' ? 10 * Math.abs(Math.sin(efter / 1000 * Math.PI * 1.8)) : 0;
    const upp = uppstallning({ x, g: gung, antal: sd.antal, lut, puls: rr.puls, jubel, studs, svaj: iRunda ? 0 : 0.07, klocka });
    const knutX = upp.knutX, kam = kamera(x);

    ritaMark(g, i, kam, iRunda && djup > 0 ? { lag: zonLag, djup, t } : null);

    // Arenan klipps mot kortet; uppställningen håller sig redan innanför (provet), klippet är bara ett skyddsnät.
    g.save(); rundRekt(g, 8, 8, B - 16, H - 16, 30); g.clip(); g.translate(sx, syk);
    // Den avgörande rundan: kameran går närmare (7 %) kring knuten, så att det känns trängre. Marken ligger kvar.
    if (k && k.regel && k.regel.typ === 'avgorande' && iRunda) {
      const zm = 1 + ZOOM_AVGOR * (fas_ === 'runda' ? mjuk(sek / 1.2) : 1);
      g.translate(knutX, MARK); g.scale(zm, zm); g.translate(-knutX, -MARK);
    }
    const sag = iRunda ? 3 : 7, jubelSida = fas_ === 'avgjort' && v ? (v === 1 ? -1 : 1) : 0, jb = jubelSida ? jubel[v] : 0;
    const ry = xx => {
      const dx = xx - knutX;
      let yy = REP_Y + sag * Math.exp(-(dx * dx) / 9800);
      if (rr.vag.a > 0.05) yy += rr.vag.a * Math.sin(Math.abs(dx) / 30 - rr.vag.fas) * Math.max(0, 1 - Math.abs(dx) / 320);
      // Vinnarna har släppt repet: deras halva sjunker mot marken.
      if (jb && Math.sign(dx) === jubelSida) yy += (MARK - 12 - yy) * jb * Math.min(1, Math.abs(dx) / 90);
      return yy;
    };
    const alfa = [0, sd.antal[1] ? 1 : 0.35, sd.antal[2] ? 1 : 0.35];
    const former = [];
    for (const lag of [1, 2]) {
      const bort = lag === 1 ? -1 : 1, lista = upp.lag[lag], sist = lista[lista.length - 1];
      g.save(); g.globalAlpha = alfa[lag];
      repSvans(g, sist.hx + bort * 16, ry(sist.hx + bort * 16), bort);
      g.restore();
      // Bakifrån och fram, så att den främsta ritas överst. Handen sitter där repet faktiskt är.
      for (let f = lista.length - 1; f >= 0; f--) {
        const s = lista[f], p = figurForm(s.hx, ry(s.hx), bort, s.lut, jubel[lag], studs);
        ritaKropp(g, p, i.farg[lag], alfa[lag]);
        former.push({ p, lag, f });
      }
    }
    const v1 = upp.lag[1][upp.lag[1].length - 1].hx - 16, v2 = upp.lag[2][upp.lag[2].length - 1].hx + 16;
    ritaRep(g, ry, v1, v2, knutX - kam);
    for (const { p, lag } of former) ritaFramarm(g, p, i.farg[lag], alfa[lag]);
    for (const { p, lag, f } of former) {
      g.globalAlpha = alfa[lag];
      huvud(g, (sd.basta[lag] || [])[f] || null, i.farg[lag], p.huv[0], p.huv[1], HUVUD_R, skala);
      g.globalAlpha = 1;
    }
    const bandVinkel = Math.max(-0.7, Math.min(0.7, -(fart * 0.9 + (k ? k.gv : 0) * 0.5)));
    ritaKnut(g, knutX, ry(knutX), fas_ === 'runda' ? bandVinkel + 0.05 * Math.sin(t * 3) : 0.05 * Math.sin(klocka * 2));
    // Rycket: två ringar slår ut från knuten och "RYCK!" stiger över den.
    if (ryckAge < 1) {
      const ky = ry(knutX);
      // Ringarna stannar i arenan: de går inte in över blixtarna eller listorna.
      g.save(); g.beginPath(); g.rect(8, BLIXT_Y + 26, B - 16, MARK + MARK_H - BLIXT_Y - 26); g.clip();
      for (const d of [0, 0.14]) {
        const e = (ryckAge - d) / 0.66;
        if (e <= 0 || e >= 1) continue;
        g.strokeStyle = `rgba(255,194,74,${0.9 * (1 - e)})`; g.lineWidth = 8 * (1 - e) + 1.5;
        g.beginPath(); g.arc(knutX, ky, 20 + 170 * mjuk(e), 0, Math.PI * 2); g.stroke();
      }
      g.restore();
      const e = ryckAge, s_ = 1 + 0.35 * Math.max(0, 1 - e / 0.15);
      g.save(); g.globalAlpha = Math.max(0, 1 - e * e * e); g.translate(knutX, ky - 54 - 20 * mjuk(e)); g.scale(s_, s_);
      g.font = `900 48px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(10,13,18,0.9)'; g.lineWidth = 8; g.strokeText('RYCK!', 0, 0);
      g.fillStyle = C.guld; g.fillText('RYCK!', 0, 0);
      g.restore();
    }
    g.restore();

    if (k && fas_ === 'runda') ritaBlixtar(g, sd, steg, skala);
    ritaHud(g, sc, sd, skala, { x, djup, zonLag, t });
  }

  // "@namn drog!" — på lagets sida, mellan regelbandet och huvudena. Den senaste står längst ner och den äldre glider
  // upp en rad när en ny kommer. Högst två per lag, så att texten kan vara stor nog att läsas i en telefon.
  const BLIXT_Y = 392, BLIXT_RAD = 52;
  function ritaBlixtar(g, sd, steg, skala) {
    const k = sd.k, i = sd.i, lag = [null, [], []], visade = [null, new Set(), new Set()];
    for (let n = k.logg.length - 1; n >= 0; n--) {
      const h = k.logg[n], age = (steg - h.s) / M.HZ;
      if (age < 0) continue;
      if (age > 1.4) break;
      if (visade[h.lag].has(h.u) || lag[h.lag].length >= 2) continue;
      visade[h.lag].add(h.u);
      lag[h.lag].push({ h, age });
    }
    g.textBaseline = 'middle';
    for (const l of [1, 2]) {
      const lista = lag[l];
      if (!lista.length) continue;
      const glid = mjuk(lista[0].age / 0.16);
      for (let rank = lista.length - 1; rank >= 0; rank--) {
        const { h, age } = lista[rank], d = sd.perId.get(h.u), ryck = h.t === 'g';
        const alfa = (rank === 0 ? glid : 1) * (age > 1.0 ? Math.max(0, 1 - (age - 1.0) / 0.4) : 1);
        if (alfa <= 0) continue;
        g.font = `${ryck ? 900 : 700} 32px ${FONT}`;
        const ord = ryck ? ' RYCK!' : ' drog!', textN = passa(g, '@' + (d ? d.namn : 'tittare'), 190);
        const bN = g.measureText(textN).width, bO = g.measureText(ord).width, b = 52 + bN + bO + 16, hh = 44;
        const yc = BLIXT_Y - rank * BLIXT_RAD + BLIXT_RAD * (1 - glid), x0 = l === 1 ? 24 : B - 24 - b;
        g.globalAlpha = alfa;
        g.fillStyle = ryck ? C.guld : C.mork; rundRekt(g, x0, yc - hh / 2, b, hh, 14); g.fill();
        if (!ryck) { g.fillStyle = i.farg[l]; rundRekt(g, l === 1 ? x0 : x0 + b - 5, yc - hh / 2, 5, hh, 2); g.fill(); }
        huvud(g, d || null, i.farg[l], x0 + 26, yc, 16, skala);
        g.textAlign = 'left';
        g.fillStyle = ryck ? '#14100c' : C.text; g.fillText(textN, x0 + 50, yc + 1);
        g.fillStyle = ryck ? '#14100c' : blanda(i.farg[l], '#ffffff', 0.35); g.fillText(ord, x0 + 50 + bN, yc + 1);
        g.globalAlpha = 1;
      }
    }
  }

  // ---------- rubriken, lagen och topplistorna ----------
  // All text är minst 32 enheter: 16 px när widgeten är 360 px bred, och lika stor som TikToks egen chatt i en telefon.
  function rubrik(g, i, under, klockText, klockLiten, accent) {
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = C.text; g.font = `900 44px ${FONT}`; g.fillText(passa(g, i.rubrik || 'DRAGKAMP', klockText ? 420 : 660), 30, 62);
    g.fillStyle = C.dampad; g.font = `600 32px ${FONT}`; g.fillText(passa(g, under, klockLiten ? 470 : 660), 30, 106);
    if (klockText) { g.textAlign = 'right'; g.fillStyle = accent || C.text; g.font = `900 60px ${FONT}`; g.fillText(klockText, B - 30, 66); }
    if (klockLiten) { g.textAlign = 'right'; g.fillStyle = C.dampad; g.font = `600 32px ${FONT}`; g.fillText(klockLiten, B - 30, 106); }
  }
  // Lagets skylt: siffran man skriver för att gå med, namnet och antalet dragare. Inget mer.
  function lagSkylt(g, i, lag, n, framhav, vunna, kravet) {
    const v = lag === 1, x0 = v ? 30 : 366, b = 324, y0 = 124, h = 92, f = i.farg[lag];
    g.fillStyle = rgba(f, framhav ? 0.3 : 0.13); rundRekt(g, x0, y0, b, h, 16); g.fill();
    if (framhav) { g.strokeStyle = f; g.lineWidth = 3; rundRekt(g, x0 + 1.5, y0 + 1.5, b - 3, h - 3, 15); g.stroke(); }
    g.fillStyle = f; rundRekt(g, v ? x0 + 14 : x0 + b - 74, y0 + 16, 60, 60, 12); g.fill();
    g.fillStyle = textPa(f); g.font = `900 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(lag), v ? x0 + 44 : x0 + b - 44, y0 + 48);
    g.textAlign = v ? 'left' : 'right'; g.textBaseline = 'alphabetic';
    const tx = v ? x0 + 90 : x0 + b - 90;
    // Vunna rundor i matchen står som prickar på namnraden, vid kanten: på dragarraden krockade de med "12 dragare".
    // Namnet får det som blir kvar.
    const pr = kravet > 1 ? kravet * 30 + 10 : 0;
    g.fillStyle = C.text; g.font = `900 36px ${FONT}`; g.fillText(passa(g, i.namn[lag].toLocaleUpperCase('sv-SE'), 220 - pr + (pr ? 6 : 0)), tx, y0 + 44);
    g.fillStyle = C.dampad; g.font = `600 32px ${FONT}`; g.fillText(n === 1 ? '1 dragare' : n + ' dragare', tx, y0 + 80);
    // En prick per runda som krävs, fylld när den är vunnen.
    if (kravet > 1) {
      for (let p = 0; p < kravet; p++) {
        const cx = v ? x0 + b - 24 - p * 30 : x0 + 24 + p * 30, cy = y0 + 31;
        g.beginPath(); g.arc(cx, cy, 11, 0, Math.PI * 2);
        if (p < vunna) { g.fillStyle = C.guld; g.fill(); } else { g.strokeStyle = 'rgba(244,236,220,0.45)'; g.lineWidth = 2.5; g.stroke(); }
      }
    }
  }
  const LISTA_Y = 742;
  function topplista(g, sd, lag, rubrikText, skala) {
    const v = lag === 1, i = sd.i, f = i.farg[lag], lista = sd.basta[lag] || [];
    const kant = v ? 30 : B - 30;
    g.textBaseline = 'alphabetic'; g.textAlign = v ? 'left' : 'right';
    g.fillStyle = C.dampad; g.font = `800 32px ${FONT}`; g.fillText(passa(g, rubrikText, 320), kant, LISTA_Y);
    g.fillStyle = rgba(f, 0.55); g.fillRect(v ? 30 : B - 30 - 320, LISTA_Y + 14, 320, 3);
    g.textBaseline = 'middle';
    if (!lista.length) {
      g.fillStyle = 'rgba(168,176,186,0.75)'; g.font = `600 32px ${FONT}`;
      g.fillText(passa(g, 'Skriv ' + lag + ' för ' + i.namn[lag], 320), kant, LISTA_Y + 54);
      return;
    }
    // Bara namnen under rundan: antalet drag syns först på vinnarkortet.
    lista.slice(0, 3).forEach((d, p) => {
      const ry = LISTA_Y + 54 + p * 50;
      huvud(g, d, f, v ? 50 : B - 50, ry, 19, skala);
      g.fillStyle = C.text; g.font = `${p === 0 ? 800 : 600} 32px ${FONT}`;
      g.fillText(passa(g, d.namn, 250), v ? 82 : B - 82, ry + 1);
    });
  }
  function kort(g, x, y, b, h) { g.fillStyle = C.kort; rundRekt(g, x, y, b, h, 22); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2; rundRekt(g, x + 1, y + 1, b - 2, h - 2, 21); g.stroke(); }
  // Regelbandet: en rad i taget, mitt över arenan. `puls` 0–1 andas bandet (vänteläget).
  const BAND_Y = 236, BAND_H = 50;
  function band(g, text, farg_, kantFarg, puls) {
    g.font = `800 32px ${FONT}`;
    const t = passa(g, text, B - 110), b = g.measureText(t).width + 52;
    g.save();
    if (puls != null) { const s_ = 1 + 0.025 * puls; g.translate(MITT, BAND_Y + BAND_H / 2); g.scale(s_, s_); g.translate(-MITT, -(BAND_Y + BAND_H / 2)); }
    g.fillStyle = C.mork; rundRekt(g, MITT - b / 2, BAND_Y, b, BAND_H, 16); g.fill();
    if (kantFarg) { g.strokeStyle = kantFarg; g.lineWidth = 3; rundRekt(g, MITT - b / 2, BAND_Y, b, BAND_H, 16); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = farg_ || C.text;
    g.fillText(t, MITT, BAND_Y + BAND_H / 2 + 1);
    g.restore();
  }
  // Komebacken i klartext: laget med färre dragare väger mer per drag (√ av storleksskillnaden).
  function farreLag(sd) {
    const a = sd.antal[1], b = sd.antal[2];
    if (!a || !b || a === b) return 0;
    const l = a < b ? 1 : 2;
    return Math.sqrt(sd.antal[3 - l] / sd.antal[l]) >= 1.15 ? l : 0;
  }
  const ganger = x => '×' + String(Math.round(x * 10) / 10).replace('.', ',');
  // Rundans regel i klartext, för rubriken.
  // Kort nog för rubrikraden bredvid klockan.
  const regelText = (i, rg, runda) => rg && rg.typ === 'vandning' ? i.namn[rg.lag] + ' får vändningschans' : rg && rg.typ === 'avgorande' ? 'Runda ' + runda + ' avgör matchen' : '';
  const langTid = s => s < 60 ? s + ' s' : Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '');
  function ritaHud(g, sc, sd, skala, z) {
    const i = sd.i, k = sd.k, fas_ = sc.fas, n1 = sd.antal[1], n2 = sd.antal[2];
    const match = (sc.bastAv || 1) > 1, runda = sc.runda || 1, st = sc.st || [0, 0, 0], kravet = Math.ceil((sc.bastAv || 1) / 2);
    if (fas_ === 'vinnare') { rubrik(g, i, match ? 'Matchen är slut' : 'Rundan är slut', '', ''); vinnarkort(g, sc, sd, skala); return; }
    const andas = 0.5 + 0.5 * Math.sin(z.t * 3.2);
    const v = k ? k.vinnare : 0, mv = sc.matchVinnare != null ? sc.matchVinnare : v;
    const sen = sc.senaste, ord = sen && sen.stallning ? 'matchen ' + sen.stallning : 'rundan';
    const forra = fas_ === 'paus' ? (mv ? i.namn[mv] + (match ? ' vann matchen ' + st[1] + '–' + st[2] : ' vann förra rundan') : match ? 'Matchen blev oavgjord' : 'Förra rundan blev oavgjord')
      : sen ? (sen.vinnare ? sen.namn + ' vann förra ' + ord : 'Förra ' + (sen.stallning ? 'matchen' : 'rundan') + ' blev oavgjord') : 'Ingen runda pågår';
    // Rubrikraden.
    if (fas_ === 'vila') rubrik(g, i, forra, '', '');
    else if (fas_ === 'anmalan') rubrik(g, i, runda > 1 ? regelText(i, sc.regel, runda) || 'Runda ' + runda + ' · lagen står kvar' : 'Välj lag – första valet gäller', tid(sc.kvar), 'till start');
    else if (fas_ === 'runda') {
      // Ingen klocka som räknar ner rundan: klockan räknar ner till nästa höjning (×2, sedan ×3), och därefter hur länge
      // rundan pågått.
      const h = M.hetta(k, Math.floor(sc.steg)), gr = M.hettaGrans(k), ms = sc.steg * M.STEG_MS;
      const klock = h < 3 ? tid(gr[h - 1] * M.STEG_MS - ms) : tid(ms), klockSmall = h < 3 ? 'till ×' + (h + 1) : 'spelat';
      const avgor = k.regel && k.regel.typ === 'avgorande';
      rubrik(g, i, z.djup > 0 ? i.namn[z.zonLag] + ' är nära linjen' : match ? (avgor ? 'Avgörande runda · ' : 'Runda ' + runda + ' · ställning ') + st[1] + '–' + st[2] : 'Dra knuten över linjen', klock, klockSmall, h > 1 ? C.guld : null);
    } else if (fas_ === 'avgjort') rubrik(g, i, match ? 'Runda ' + runda + ' är avgjord' : 'Rundan är avgjord', '', '');
    else if (fas_ === 'stallning') {
      // Ställningskortet säger redan vem som tog rundan; rubriken berättar vad som väntar i nästa.
      const nr = sc.nastaRegel;
      rubrik(g, i, nr && nr.typ !== 'vanlig' ? regelText(i, nr, runda + 1) : v ? i.namn[v] + ' vann runda ' + runda : 'Runda ' + runda + ' blev oavgjord', tid(sc.kvar), 'till runda ' + (runda + 1));
    }
    else rubrik(g, i, forra, i.auto ? tid(sc.kvar) : '', i.auto ? 'till anmälan' : '');
    // Lagskyltarna. Laget som leder in mot linjen, och efter rundan vinnaren, lyfts fram. I en match står de vunna
    // rundorna som prickar.
    const fram = lag => (fas_ === 'runda' && z.djup > 0 && z.zonLag === lag) || ((fas_ === 'avgjort' || fas_ === 'stallning') && v === lag) || (fas_ === 'paus' && mv === lag);
    const prickar = match && fas_ !== 'vila' ? kravet : 0;
    lagSkylt(g, i, 1, n1, fram(1), st[1], prickar);
    lagSkylt(g, i, 2, n2, fram(2), st[2], prickar);
    if (fas_ === 'stallning') stallningsKort(g, sc, sd, st, kravet);
    // Regelbandet: en sak i taget.
    if (fas_ === 'vila') band(g, i.auto ? 'Skriv 1 eller 2 så börjar det' : 'Streamern startar med !dragkamp', i.auto ? C.text : C.dampad, i.auto ? `rgba(255,194,74,${0.35 + 0.6 * andas})` : null, i.auto ? andas : null);
    else if (fas_ === 'anmalan') {
      if (sc.kvar <= 3000) {
        // De sista tre sekunderna: en siffra som slår in.
        const sekund = Math.ceil(sc.kvar / 1000), del = 1 - ((sc.kvar % 1000) / 1000), s_ = 1.25 - 0.25 * Math.min(1, del * 3);
        g.save(); g.translate(MITT, 330); g.scale(s_, s_);
        g.globalAlpha = Math.min(1, 1.3 - del);
        g.fillStyle = C.text; g.font = `900 96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(sekund), 0, 0);
        g.restore(); g.globalAlpha = 1;
      } else if (runda > 1) band(g, i.namn[1] + ' ' + st[1] + '–' + st[2] + ' ' + i.namn[2] + ' · skriv 1 eller 2', C.text, `rgba(255,194,74,${0.35 + 0.6 * andas})`, andas);
      else band(g, match ? 'Skriv 1 eller 2 · bäst av ' + sc.bastAv : 'Skriv 1 eller 2 i chatten', C.text, `rgba(255,194,74,${0.35 + 0.6 * andas})`, andas);
    } else if (fas_ === 'runda') {
      const ms = sc.steg * M.STEG_MS, farre = farreLag(sd);
      if (ms < DRA_MS) {
        const e = ms / DRA_MS;
        g.save(); g.globalAlpha = 1 - e * e; g.translate(MITT, 330); g.scale(1 + 0.25 * e, 1 + 0.25 * e);
        g.fillStyle = C.guld; g.font = `900 96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DRA!', 0, 0);
        g.restore();
      } else {
        const st_ = Math.floor(sc.steg), rg = k.regel || { typ: 'vanlig' }, ul = rg.typ === 'vandning' ? rg.lag : 0, blink = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(z.t * 8));
        const h = M.hetta(k, st_), tystMs = (st_ - k.senast) * M.STEG_MS, tystKvar = k.tyst * M.STEG_MS - tystMs;
        const ord = h === 3 ? 'TREDUBBELT' : 'DUBBELT';
        // Ingen drar: säg när rundan slutar av sig själv (den sista minuten av tystnaden).
        if (tystKvar <= 60000) band(g, 'Ingen drar – rundan slutar om ' + tid(tystKvar), C.text, 'rgba(255,194,74,0.8)');
        // Utan tid glider knuten från ×3 mot den sida den står på: säg det, annars ser det ut som att den rör sig av sig själv.
        else if (h > 1) band(g, ul && M.vandning(k, ul, st_) ? ord + ' – ' + i.namn[ul] + ' drar ' + ganger(h * M.vandningGanger(k)) + ', ' + i.namn[3 - ul] + ' ' + ganger(h) : h === 3 && k.utanTid ? 'TREDUBBELT – knuten glider' : ord + ' – varje drag räknas ' + ganger(h), C.guld, `rgba(255,194,74,${blink})`);
        else if (z.djup > 0) { const mot = 3 - z.zonLag; band(g, i.namn[mot] + ' kämpar emot!', blanda(i.farg[mot], '#ffffff', 0.3), i.farg[mot]); }
        else if (farre) band(g, i.namn[farre] + ' är färre – deras drag väger mer', C.text, rgba(i.farg[farre], 0.8));
        else if (ul) band(g, i.namn[ul] + ' drar ' + ganger(M.vandningGanger(k)) + ' när det blir dubbelt', C.text, rgba(i.farg[ul], 0.8));
        else if (rg.typ === 'avgorande') band(g, 'AVGÖRANDE RUNDA – tyngre drag', C.guld, 'rgba(255,194,74,0.8)');
      }
    } else if (fas_ === 'avgjort') {
      const e = mjuk(sc.efter / 300);
      g.save(); g.globalAlpha = e;
      band(g, k.satt === 'kant' && v ? 'Över linjen!' : k.satt === 'tyst' ? 'Chatten tystnade' : 'Rundan är slut', C.text, v ? i.farg[v] : null);
      g.restore();
    } else if (fas_ === 'paus') band(g, i.auto ? (match ? 'Skriv 1 eller 2 för nästa match' : 'Skriv 1 eller 2 för nästa runda') : 'Streamern startar med !dragkamp', i.auto ? C.text : C.dampad, i.auto ? `rgba(255,194,74,${0.35 + 0.6 * andas})` : null, i.auto ? andas : null);
    // Topplistorna under marken.
    const rub = lag => (sd.basta[lag] || [])[0] && sd.basta[lag][0].drag > 0 ? (sd.summa ? 'BÄSTA I MATCHEN' : 'BÄSTA DRAGARE') : fas_ === 'vila' || fas_ === 'anmalan' ? 'NYSS MED' : 'BÄSTA DRAGARE';
    topplista(g, sd, 1, rub(1), skala);
    topplista(g, sd, 2, rub(2), skala);
    g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(MITT - 1, LISTA_Y - 28, 2, 180);
  }
  // Ställningen mellan rundorna: lagen och de vunna rundorna, stort mitt över arenan.
  function stallningsKort(g, sc, sd, st, kravet) {
    const i = sd.i, k = sd.k, v = k ? k.vinnare : 0, e = mjuk((sc.efter || 0) / 350), y0 = 232, h = 196;
    g.save(); g.globalAlpha = e;
    kort(g, 60, y0, B - 120, h);
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    g.fillStyle = C.dampad; g.font = `800 28px ${FONT}`; g.fillText('STÄLLNING · FÖRST TILL ' + kravet, MITT, y0 + 46);
    const sy = y0 + 124;
    g.font = `900 84px ${FONT}`; g.fillStyle = C.text; g.fillText(st[1] + '–' + st[2], MITT, sy);
    g.font = `900 40px ${FONT}`;
    g.textAlign = 'right'; g.fillStyle = blanda(i.farg[1], '#ffffff', 0.25); g.fillText(passa(g, i.namn[1].toLocaleUpperCase('sv-SE'), 170), MITT - 90, sy - 14);
    g.textAlign = 'left'; g.fillStyle = blanda(i.farg[2], '#ffffff', 0.25); g.fillText(passa(g, i.namn[2].toLocaleUpperCase('sv-SE'), 170), MITT + 90, sy - 14);
    g.textAlign = 'center'; g.fillStyle = C.dampad; g.font = `600 28px ${FONT}`;
    const sek = k ? Math.max(1, Math.round(k.slut / M.HZ)) : 0;
    g.fillText(passa(g, !v ? 'Knuten stod på mitten – ingen fick den' : k.satt === 'kant' ? i.namn[v] + ' drog över linjen efter ' + langTid(sek) : i.namn[v] + ' ledde när chatten tystnade', B - 160), MITT, y0 + 172);
    g.restore();
  }
  // Vinnarkortet: det enda stället där segraren skrivs ut och där antalet drag syns. Överst den som dragit mest av alla
  // (i en match: under hela matchen, så att den som stannat alla rundor får sin stund), under det båda lagens tre
  // bästa sida vid sida — förlorarlagets tittare syns också.
  function vinnarkort(g, sc, sd, skala) {
    const i = sd.i, k = sd.k, match = (sc.bastAv || 1) > 1, v = match && sc.matchVinnare != null ? sc.matchVinnare : k.vinnare, f = v ? i.farg[v] : C.oavgjort, st = sc.st || [0, 0, 0];
    const e = mjuk(sc.efter / 450), y0 = 124, h = H - y0 - 24, spelade = Math.max(1, sc.spelade || 1);
    g.save(); g.globalAlpha = e;
    g.fillStyle = '#0b0e13'; rundRekt(g, 30, y0, B - 60, h, 22); g.fill();
    kort(g, 30, y0, B - 60, h);
    g.save(); rundRekt(g, 30, y0, B - 60, h, 22); g.clip(); g.fillStyle = f; g.fillRect(30, y0, B - 60, 140); g.restore();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = textPa(f); g.font = `900 60px ${FONT}`;
    g.fillText(passa(g, v ? i.namn[v].toLocaleUpperCase('sv-SE') + ' VANN' : 'OAVGJORT', B - 120), MITT, y0 + 76);
    g.font = `700 32px ${FONT}`; g.globalAlpha = e * 0.85;
    const sek = Math.max(1, Math.round(k.slut / M.HZ));
    g.fillText(passa(g, match ? (v ? 'Vann med ' + st[v] + '–' + st[3 - v] + ' i rundor' : 'Matchen slutade ' + st[1] + '–' + st[2]) : !v ? 'Knuten stod på mitten' : k.satt === 'kant' ? 'Drog knuten över linjen efter ' + langTid(sek) : 'Ledde när chatten tystnade', B - 120), MITT, y0 + 122);
    g.globalAlpha = e;
    const dragText = n => n === 1 ? '1 drag' : n + ' drag';
    // MVP:n.
    g.fillStyle = C.dampad; g.font = `800 32px ${FONT}`; g.fillText(match ? 'MATCHENS MVP' : 'RUNDANS MVP', MITT, 312);
    const mvp = sd.mvp;
    if (mvp) {
      const lf = i.farg[mvp.lag] || f, up = 1 - mjuk((sc.efter - 200) / 400), cy = 388 + up * 12;
      g.strokeStyle = C.guld; g.lineWidth = 5; g.beginPath(); g.arc(MITT, cy, 58, 0, Math.PI * 2); g.stroke();
      huvud(g, mvp, lf, MITT, cy, 53, skala);
      g.fillStyle = C.text; g.font = `900 40px ${FONT}`; g.fillText(passa(g, mvp.namn, B - 160), MITT, 490);
      g.fillStyle = C.guld; g.font = `700 32px ${FONT}`;
      g.fillText(passa(g, dragText(mvp.drag) + (match ? (mvp.r >= spelade ? ' · med i alla ' + spelade + ' rundorna' : ' · ' + mvp.r + ' av ' + spelade + ' rundor') : ' · ' + i.namn[mvp.lag]), B - 120), MITT, 532);
    } else { g.fillStyle = C.dampad; g.font = `600 32px ${FONT}`; g.fillText('Ingen hann dra', MITT, 400); }
    // Båda lagens tre bästa.
    [1, 2].forEach(lag => {
      const x0 = lag === 1 ? 60 : MITT + 15, bb = MITT - 75, lista = (sd.basta[lag] || []).filter(d => d.drag > 0);
      g.textAlign = 'left'; g.fillStyle = blanda(i.farg[lag], '#ffffff', 0.25); g.font = `800 32px ${FONT}`;
      g.fillText(passa(g, i.namn[lag].toLocaleUpperCase('sv-SE'), bb), x0, 604);
      g.fillStyle = rgba(i.farg[lag], 0.55); g.fillRect(x0, 618, bb, 3);
      g.textBaseline = 'middle';
      if (!lista.length) { g.fillStyle = C.dampad; g.font = `600 32px ${FONT}`; g.fillText('Ingen drog', x0, 662); }
      lista.slice(0, 3).forEach((d, p) => {
        const yy = 662 + p * 48, syn = mjuk((sc.efter - 350 - p * 150) / 350);
        g.globalAlpha = e * syn;
        huvud(g, d, i.farg[lag], x0 + 18, yy, 18, skala);
        g.textAlign = 'right'; g.fillStyle = C.dampad; g.font = `700 32px ${FONT}`; g.fillText(String(d.drag), x0 + bb, yy + 1);
        const bn = g.measureText(String(d.drag)).width;
        g.textAlign = 'left'; g.fillStyle = C.text; g.font = `${p === 0 ? 800 : 600} 32px ${FONT}`; g.fillText(passa(g, d.namn, bb - 58 - bn), x0 + 46, yy + 1);
      });
      g.globalAlpha = e; g.textBaseline = 'alphabetic';
    });
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(70, 806, B - 140, 2);
    g.fillStyle = C.dampad; g.font = `600 32px ${FONT}`;
    g.fillText(passa(g, sd.antal[1] + ' mot ' + sd.antal[2] + (match ? ' · ' + spelade + ' rundor · ' : ' dragare · ') + dragText(sd.matchDrag), B - 120), MITT, 862);
    g.restore();
  }

  // Förhandsbilden: en runda som blivit dubbel (efter 45 s) med knuten i Blås varningszon, alltid samma bild (katalogen, pixelvakten).
  const DEMO_NAMN = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Liam', 'Saga', 'Hugo', 'Wilma', 'Leo', 'Freja', 'Oscar', 'Alice', 'Lucas', 'Selma', 'Adam', 'Ines', 'Vide', 'Stella', 'Melvin', 'Tyra', 'Isak'];
  let DEMO = null;
  function demo() {
    if (DEMO) return DEMO;
    const deltagare = DEMO_NAMN.map((n, x) => ({ id: 'demo-' + x, nyck: ['demo-' + x], namn: n, bild: '', lag: x % 9 < 5 ? 1 : 2 }));
    const handelser = deltagare.map(d => ({ s: 0, t: 'm', u: d.id, lag: d.lag }));
    const r = M.slump(M.fro('dragkamp-demo#0'));
    // Jämnt i början, Blå tar över i mitten, Röda svarar när det blivit dubbelt: vid 50,8 s står knuten i varningszonen nära
    // Rödas linje och rundan pågår (provet i tests/dragkamp.test.js vaktar att den inte redan är avgjord).
    for (let s = 0; s < 52; s++) {
      const a1 = s < 20 ? 0.5 : s < 34 ? 0.3 : 0.55, a2 = s < 20 ? 0.5 : s < 34 ? 0.75 : 0.4;
      for (const d of deltagare) if (r() < (d.lag === 1 ? a1 : a2)) handelser.push({ s: Math.floor((s + r()) * M.HZ), t: 'd', u: d.id });
    }
    handelser.push({ s: Math.floor(49.75 * M.HZ), t: 'g', u: 'demo-2' });
    const k = M.skapaKorning({ fro: M.fro('dragkamp-demo'), langd: M.MAX_LANGD, utanTid: true, handelser });
    const steg = 50.8 * M.HZ;
    M.stega(k, steg);
    DEMO = { fas: 'runda', k, steg, deltagare, klocka: 0 };
    return DEMO;
  }

  // ---------- bildruteslingan ----------
  let STILLA = false, obsSynlig = true, raf = 0, senast = 0, tomma = 0;
  try { window.addEventListener('obsSourceVisibleChanged', e => { obsSynlig = !!(e && e.detail && e.detail.visible); if (obsSynlig) starta(); }); } catch (_) {}
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) starta(); }); } catch (_) {}
  const PER_ID = new WeakMap();
  function perIdFor(s) {
    let p = PER_ID.get(s);
    if (!p || p.n !== s.deltagare.length || p.lista !== s.deltagare) { p = { n: s.deltagare.length, lista: s.deltagare, map: new Map(s.deltagare.map(d => [d.id, d])) }; PER_ID.set(s, p); }
    return p.map;
  }
  function scenFor(canvas, nu) {
    const w = hitta(canvas.dataset.dk);
    if (!w || STILLA) return Object.assign({ inst: inst(w || {}), stilla: true, utsnitt: canvas.dataset.dkUtsnitt ? UTSNITT : null }, demo());
    return scen(w, nu);
  }
  function scen(w, nu) {
    const s = lage(w), f = fas(w, nu), i = inst(w), match = !!s.t0 && s.bastAv > 1;
    return Object.assign({
      inst: i, deltagare: s.deltagare, perId: perIdFor(s), senaste: s.senaste, klocka: nu, runda: s.runda, bastAv: s.t0 ? s.bastAv : 1,
      st: stallning(s, f.k), matchVinnare: matchVinnare(s, f.k),
      // Rundans regel (den pågående eller den som väntar), och efter en runda nästa rundas.
      regel: f.k ? f.k.regel : regelFor(s.bastAv, s.resultat),
      nastaRegel: f.fas === 'stallning' ? regelFor(s.bastAv, s.resultat.concat([f.k.vinnare])) : null,
      // Matchens drag per tittare (bara i en match) och hur många rundor som spelats.
      summa: match ? summa(s, f.k) : null, spelade: s.resultat.length + (f.k && f.k.slut ? 1 : 0),
    }, f);
  }
  function ritaDuk(canvas, nu, alltid) {
    const rekt = canvas.getBoundingClientRect();
    if (!rekt.width || !rekt.height) return false;
    if (!alltid && rekt.bottom < 0 || rekt.right < 0 || rekt.top > (window.innerHeight || 1e5) || rekt.left > (window.innerWidth || 1e5)) return true;
    const dpr = Math.min(3, window.devicePixelRatio || 1), pxB = Math.round(rekt.width * dpr), pxH = Math.round(rekt.height * dpr);
    if (canvas.width !== pxB || canvas.height !== pxH) { canvas.width = pxB; canvas.height = pxH; canvas.__dk = 0; }
    const sc = scenFor(canvas, nu);
    if (sc.stilla && canvas.__dk === 'stilla') return true;   // en stillbild ritas en gång
    const g = canvas.getContext('2d');
    if (!g) return false;
    ritaScen(g, pxB, pxH, sc);
    canvas.__dk = sc.stilla ? 'stilla' : 1;
    return true;
  }
  // Katalogens miniatyr ligger i en shadow root (overlay-preview.js), dit document.querySelectorAll inte når. Den
  // ritas som stillbild en gång när den dykt upp.
  function ritaMiniatyrer() {
    try {
      for (const t of document.querySelectorAll('.owg-thumb')) {
        const rot = t.shadowRoot || t;
        for (const c of rot.querySelectorAll('canvas.dk-duk')) if (c.__dk !== 'stilla' && !hitta(c.dataset.dk)) { try { ritaDuk(c, 0, true); } catch (_) {} }
      }
    } catch (_) {}
  }
  function bildruta(ts) {
    raf = 0;
    if ((typeof document !== 'undefined' && document.hidden) || !obsSynlig) return;
    const dukar = document.querySelectorAll('canvas.dk-duk');
    if (!dukar.length) { if (++tomma > 120) return; raf = requestAnimationFrame(bildruta); return; }
    tomma = 0;
    raf = requestAnimationFrame(bildruta);
    // I vila och paus räcker 30 bilder i sekunden: bara figurernas andning rör sig.
    const nu = Date.now();
    let lugnt = true;
    for (const c of dukar) { const w = hitta(c.dataset.dk); if (w) { const s = lage(w); const k = KORNING.get(String(w.id)); if (s.t0 && (nu < s.t1 + 500 || !k || !k.slut || nu < s.t1 + (k.slut * M.STEG_MS) + AVGJORT_MS + VINNARE_MS)) lugnt = false; } }
    if (lugnt && ts - senast < 30) return;
    senast = ts;
    for (const c of dukar) { try { ritaDuk(c, nu); } catch (e) { if (!c.__dkFel) { c.__dkFel = 1; console.error('[Dragkamp]', e); } } }
  }
  function starta() { if (!raf && typeof requestAnimationFrame === 'function') { tomma = 0; raf = requestAnimationFrame(bildruta); } }

  // ---------- render ----------
  // Katalogens förhandsbild är ett utsnitt av arenan: regelbandet, blixtarna, repet och figurerna — inte hela tavlan.
  const UTSNITT = Object.freeze({ y0: 226, h: 480 });
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const skala = klamp(w.widgetScale, 0.1, 5, 1) * (klamp(w.width, 180, 1080, BAS_BREDD) / BAS_BREDD);
    // En dold widget finns kvar i lagret men ritas aldrig: ingen duk, ingen bildruta.
    const dold = !!w.hidden;
    starta();
    // Inte i lagret: en förhandsbild (katalogens miniatyr). Den hamnar i sidan strax efter att den här strängen byggts,
    // och får sin storlek först när den lagts ut — därför några försök.
    const forhand = !dold && !hitta(w.id);
    if (forhand && typeof setTimeout === 'function') for (const ms of [0, 200, 900]) setTimeout(ritaMiniatyrer, ms);
    const hojd = Math.round(forhand ? BAS_BREDD * UTSNITT.h / B : BAS_HOJD);
    return `<div class="widget vyra-dragkamp${forhand ? ' dk-utsnitt' : ''}${valt ? ' selected' : ''}${dold ? ' widget-hidden' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${spelLager(w, dold)}${dold ? ';display:none' : ''}">`
      + (dold ? '' : `<canvas class="dk-duk" data-dk="${esc(w.id)}"${forhand ? ' data-dk-utsnitt="1"' : ''} width="${BAS_BREDD}" height="${hojd}" role="img" aria-label="Dragkamp"></canvas>`)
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
    for (const w of widgetar()) if (!w.hidden) { try { hantera(w, e, Date.now()); } catch (_) {} }
    starta();
  });

  // ---------- testet i studion ----------
  // En runda med 22 testtittare i 30 s: Röda drar ifrån och når varningszonen, en gåva från Blå ger ett ryck,
  // Blå tar spjärn och vänder, och Röda tar tillbaka. Testtittarna drar i vågor som en riktig chatt.
  const TEST_NAMN = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Liam', 'Saga', 'Hugo', 'Wilma', 'Leo', 'Freja', 'Oscar', 'Alice', 'Lucas', 'Selma', 'Adam', 'Ines', 'Vide', 'Stella', 'Melvin', 'Tyra', 'Isak'];
  const TEST_ANMALAN = 5000;
  const TESTER = new Map();
  function stoppaTest(w) { const t = TESTER.get(String(w.id)); if (t) { t.forEach(clearTimeout); TESTER.delete(String(w.id)); } }
  // byt: lagen byter aktivitet, så att det andra laget tar rundan (testmatchens runda 2).
  function testManus(fro_, byt) {
    const r = M.slump(fro_), ut = [];
    const lag = n => n % 2 === 0 || n === 7 ? 1 : 2;    // 12 Röda och 10 Blå
    TEST_NAMN.forEach((namn, n) => ut.push({ ms: 250 + n * 190, e: { type: 'chat', userId: 'test-' + n, username: 'test' + n, nickname: namn, comment: String(lag(n)) } }));
    // Aktivitet per sekund och lag: [Röda, Blå].
    const vag = s => s < 7 ? [0.85, 0.3] : s < 10 ? [0.45, 0.55] : s < 19 ? [0.08, 1] : s < 20 ? [0.5, 0.5] : [0.97, 0.35];
    for (let s = 0; s < 30; s++) {
      const [b1, b2] = vag(s), a1 = byt ? b2 : b1, a2 = byt ? b1 : b2;
      TEST_NAMN.forEach((namn, n) => {
        if (r() < (lag(n) === 1 ? a1 : a2)) ut.push({ ms: TEST_ANMALAN + (s + r()) * 1000, e: { type: 'chat', userId: 'test-' + n, username: 'test' + n, nickname: namn, comment: 'dra' } });
      });
      if (s % 3 === 1) { const n = Math.floor(r() * TEST_NAMN.length); ut.push({ ms: TEST_ANMALAN + (s + 0.5) * 1000, e: { type: 'like', userId: 'test-' + n, username: 'test' + n, count: 6 } }); }
    }
    ut.push({ ms: TEST_ANMALAN + 9200, e: { type: 'gift', userId: 'test-3', username: 'test3', giftName: 'Rose' } });
    ut.push({ ms: TEST_ANMALAN + 21500, e: { type: 'gift', userId: 'test-0', username: 'test0', giftName: 'Rose' } });
    return ut;
  }
  function testa(w) {
    stoppaTest(w);
    const s = lage(w), nu = Date.now(), tider = [];
    Object.assign(s, tomt(), { test: true, senaste: s.senaste });
    oppna(w, s, nu);
    s.t1 = nu + TEST_ANMALAN;
    const skicka = (manus, forskjut) => { for (const { ms, e } of manus) tider.push(setTimeout(() => { try { hantera(w, Object.assign({ at: Date.now() }, e), Date.now()); } catch (_) {} }, Math.max(0, ms + forskjut))); };
    skicka(testManus(M.fro('dragkamp-test#' + nu)), 0);
    // Matchens senare rundor: när en ny runda öppnar drar testtittarna igen, varannan runda med lagen i omvänd takt.
    let sedd = 1;
    tider.push(setInterval(() => {
      const t = Date.now(), f = fas(w, t);
      if (!s.test || f.fas === 'vinnare' || f.fas === 'paus' || f.fas === 'vila') { stoppaTest(w); return; }
      if (s.runda > sedd && f.fas === 'anmalan') {
        sedd = s.runda;
        skicka(testManus(M.fro('dragkamp-test#' + nu + '#' + sedd), sedd % 2 === 0).filter(x => x.ms >= TEST_ANMALAN), s.t1 - t - TEST_ANMALAN);
      }
    }, 250));
    TESTER.set(String(w.id), tider);
    starta();
  }
  function starta_(w) {
    stoppaTest(w);
    const s = lage(w), f = fas(w, Date.now());
    if (s.test) Object.assign(s, tomt());
    if (f.fas === 'anmalan' && s.deltagare.length) { s.t1 = Date.now(); spara(w, true); return 'startad'; }
    if (f.fas === 'runda') return null;
    if (!s.test && (f.fas === 'avgjort' || f.fas === 'stallning') && nyRunda(w, s, Date.now())) { spara(w, true); starta(); return 'nasta'; }
    oppna(w, s, Date.now()); spara(w, true); starta();
    return 'oppnad';
  }
  function nollstall(w) { stoppaTest(w); const s = lage(w), senaste = s.test ? null : s.senaste; Object.assign(s, tomt(), { senaste }); KORNING.delete(String(w.id)); spara(w, true); starta(); }

  // ---------- panelen ----------
  const ritaOm = () => { try { if (typeof render === 'function') render(); } catch (_) {} };
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const i = inst(w);
    const kryss = (id, pa, text) => `<label><input id="${id}" type="checkbox"${pa ? ' checked' : ''}> ${text}</label>`;
    const lagRad = n => `<div class="dk-lagrad"><label>Lag ${n}<input id="dkNamn${n}" maxlength="14" value="${esc(i.namn[n])}"></label><label class="dk-farg"><span>Färg</span><input id="dkFarg${n}" type="color" value="${esc(i.farg[n])}"></label></div>`;
    return `<h3>DRAGKAMP</h3><div class="template-badge">CHATTEN SKRIVER 1 ELLER 2</div><div hidden><input id="pt" value="Dragkamp"><input id="pv" value=""></div>`
      // Panelramen (vyra-paket-panel.js) flyttar blocken och raderna till sina sektioner med id:t; .pk-under syns bara i ramen.
      + `<div class="property-group dk-hjalp"><h4>SÅ FUNKAR DET</h4><div id="dkBlockHjalp" class="dk-hjalp"><small class="pk-under">Så funkar det</small><ol>`
      + `<li>Du eller en moderator skriver <b>!dragkamp</b> i chatten. Då öppnar anmälan och nedräkningen börjar.</li>`
      + `<li>Tittarna skriver <b>1</b> för ${esc(i.namn[1])} eller <b>2</b> för ${esc(i.namn[2])} (lagnamnet går också). Första valet gäller hela rundan, högst ${M.MAX_PER_LAG} per lag.</li>`
      + `<li>Varje chattrad drar repet åt lagets håll, en gång i sekunden per tittare. Likes drar lite, och en gåva ger ett ryck. Ingen behöver skicka gåvor för att vara med.</li>`
      + `<li>Ett litet lag drar hårdare per person, och laget som är nära att förlora tar spjärn.</li>`
      + `<li>Det finns ingen tid: laget som drar knuten över linjen vinner rundan. Efter 45 sekunder räknas varje drag dubbelt. Efter 90 sekunder räknas det tredubbelt och knuten börjar glida mot laget som leder, så även jämna lag får ett slut. Drar ingen på två minuter slutar rundan, och laget som leder vinner.</li>`
      + `<li>En match är <b>bäst av ${i.rundor}</b>${i.rundor > 1 ? ': först till ' + Math.ceil(i.rundor / 2) + ' vunna rundor vinner. Lagen står kvar mellan rundorna, ställningen visas efter varje runda, och nya kan välja lag före nästa' : ', en enda runda'}.</li>`
      + (i.rundor > 1 ? `<li>Rundorna är inte likadana. Laget som ligger under i matchen får en <b>vändningschans</b>: dess drag väger ×1,3 så länge det är dubbelt. Står det lika när båda är en runda från segern blir det en <b>avgörande runda</b>: varje drag väger mer, och det blir dubbelt redan efter 30 sekunder.</li>` : '')
      + `<li>Vinnaren visas med ${i.rundor > 1 ? 'matchens MVP – den som dragit mest under alla rundorna –' : 'rundans MVP'} och båda lagens tre bästa dragare, och efter pausen öppnar nästa anmälan – eller direkt när någon skriver 1 eller 2.</li>`
      + `</ol></div></div>`
      + `<div class="property-group"><h4>LAGEN</h4><div id="dkBlockLag"><small class="pk-under">Lagen</small>${lagRad(1)}${lagRad(2)}<small>Tittarna kan skriva siffran eller lagnamnet. Har lagen samma namn gäller bara siffrorna.</small></div></div>`
      + `<div class="property-group"><h4>RUNDAN</h4><div id="dkBlockRunda"><small class="pk-under">Rundan</small>`
      + `<label>Anmälningstid (sekunder)<input id="dkAnmalan" type="number" min="10" max="120" value="${i.anmalan / 1000}"></label>`
      + `<label>Rundor i matchen<select id="dkRundor">${[[1, 'En runda'], [3, 'Bäst av 3'], [5, 'Bäst av 5']].map(([n, t]) => `<option value="${n}"${i.rundor === n ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
      + `<label>Paus efter matchen (sekunder)<input id="dkPaus" type="number" min="5" max="120" value="${i.paus / 1000}"></label>`
      + kryss('dkAuto', i.auto, 'Tittarna startar själva')
      + `<small>En jämn runda tar ungefär två minuter och en ojämn under en minut, så bäst av 3 tar oftast fem till åtta minuter. Mellan rundorna startar nästa av sig själv. Påslaget öppnar den första 1:an eller 2:an anmälan, och en ny anmälan öppnar av sig själv efter pausen. Avslaget öppnar bara !dragkamp från dig eller en moderator.</small></div></div>`
      + `<div class="property-group"><h4>LIKES OCH GÅVOR</h4><div id="dkBlockDrag"><small class="pk-under">Likes och gåvor</small>`
      + kryss('dkLikes', i.likes, 'Likes drar lite') + kryss('dkGavor', i.gavor, 'Gåvor ger ett ryck')
      + `<small>Gäller bara den som redan valt lag. Alla gåvor ger samma ryck – en Rose lika mycket som en Lion – högst ett var tredje sekund. Alla som skriver 1 eller 2 är med; en gåva är aldrig ett krav.</small></div></div>`
      + `<div class="property-group"><h4>TEXT</h4><label>Rubrik<input id="dkRubrik" maxlength="20" value="${esc(i.rubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="dkBlockTesta"><small class="pk-under">Testa här i studion</small><div class="dk-knappar"><button type="button" id="dkTesta">▶ Testa en match</button><button type="button" id="dkStarta">Öppna anmälan</button><button type="button" id="dkNoll">Nollställ</button></div><small>Testet låter 22 testtittare välja lag och dra i en hel match, med en gåva till varje lag i varje runda. Slutar testtittarna dra innan knuten är över linjen avgörs rundan efter några sekunder. Bara här i studion – i OBS styrs rundan av chatten.</small></div></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${klamp(w.width, 180, 1080, BAS_BREDD)}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`
      + `<button class="delete" id="del">Ta bort</button>`;
  };

  // ---------- katalogen ----------
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-dk-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'dk-katalog';
    sek.innerHTML = '<h4>DRAGKAMP</h4>';
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.dkSkapa = '1'; b.dataset.catalogKey = 'catalog:vyrapaket:dragkamp';
    b.innerHTML = '<span><b>Dragkamp</b><small>Chatten väljer lag med 1 eller 2 och drar i&nbsp;repet</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create('catalog:vyrapaket:dragkamp');
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save(); ritaOm();
      if (typeof toast === 'function') toast('Dragkamp tillagd · se Så funkar det i panelen');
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
    if ((el = q('#dkAnmalan'))) el.onchange = e => satt('dkAnmalan', klamp(Math.round(+e.target.value), 10, 120, 20));
    if ((el = q('#dkPaus'))) el.onchange = e => satt('dkPaus', klamp(Math.round(+e.target.value), 5, 120, 12));
    if ((el = q('#dkRundor'))) el.onchange = e => satt('dkRundor', [1, 3, 5].includes(+e.target.value) ? +e.target.value : 3);
    if ((el = q('#dkAuto'))) el.onchange = e => satt('dkAuto', !!e.target.checked);
    if ((el = q('#dkLikes'))) el.onchange = e => satt('dkLikes', !!e.target.checked);
    if ((el = q('#dkGavor'))) el.onchange = e => satt('dkGavor', !!e.target.checked);
    if ((el = q('#dkRubrik'))) el.onchange = e => satt('dkRubrik', String(e.target.value || '').slice(0, 20));
    for (const n of [1, 2]) {
      if ((el = q('#dkNamn' + n))) el.onchange = e => satt('dkNamn' + n, lagNamn(e.target.value, STD['namn' + n]));
      // Färgen ritas om direkt medan väljaren är öppen (duken läser fältet varje bildruta); sparas när den stängs.
      if ((el = q('#dkFarg' + n))) { el.oninput = e => { w['dkFarg' + n] = farg(e.target.value, STD['farg' + n]); }; el.onchange = e => satt('dkFarg' + n, farg(e.target.value, STD['farg' + n])); }
    }
    if ((el = q('#dkTesta'))) el.onclick = () => testa(w);
    if ((el = q('#dkStarta'))) el.onclick = () => { if (!starta_(w) && typeof toast === 'function') toast('En runda pågår redan'); };
    if ((el = q('#dkNoll'))) el.onclick = () => nollstall(w);
  };

  // Stillbild för pixelvakten och katalogen: en runda som blivit dubbel, ritas en gång och står still.
  function stilla() {
    STILLA = true;
    const dukar = document.querySelectorAll('canvas.dk-duk');
    dukar.forEach(c => { c.__dk = 0; try { ritaDuk(c, 0); } catch (_) {} });
    return document.querySelectorAll('.vyra-dragkamp').length;
  }

  window.VyraDragkamp = Object.freeze({ typ: TYP, inst, lage, fas, hantera, regelFor, testa, starta: starta_, nollstall, stilla, ritaScen, scen, demo, testManus, uppstallning, figurForm, rorelse, knutSkarm, kamera, KANT, SKAK_MAX, UTSNITT, AVGJORT_MS, VINNARE_MS, STALLNING_MS, MELLAN_MS, TEST_ANMALAN, TEST_TYST, LANGD, B, H, _lage: LAGE, _korning: KORNING });
  starta();
})();
