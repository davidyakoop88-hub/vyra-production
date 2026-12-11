// kulrace.js — KULRACE (David 2026-12-08). En egen widgettyp, templateMarbleRace: tittarna skriver !med i TikTok-chatten
// och får varsin kula med sin profilbild. Kulorna tävlar nedför en bana med tratt, kvarnar, studsplattor, en delning
// (snabb och riskabel eller säker och lång), ett hopp och ett upplopp. Först i mål vinner. Inga priser.
//
// REGLERNA OCH FYSIKEN LIGGER I kulrace-modell.js (utan DOM, provas med node:test). Den här filen håller läget per
// widget, tar emot chatten, ritar på en canvas och bygger panelen och katalogkortet.
//
// GRATIS ANMÄLAN. Alla som skriver !med är med, en kula per tittare, högst 50. En like ger den som likar en liten
// fartknuff och en gåva en raketknuff — bara för den som redan har en kula. !turbo ger en kraftig knuff en gång per
// lopp, och varje like (även från den som inte har en kula) fyller publikens mätare till ett jordskalv. En gåva får aldrig vara ett villkor för att
// delta: det kan bryta mot TikToks LIVE-regler (se quiz.js). Inga ljud (Davids regel 2026-12-02).
//
// FASERNA: vila → anmälan (nedräkning) → lopp → mål (placeringarna) → vidare (före finalen: tillbaka till en kort
// presentation och nästa lopp på nästa bana) → vinnaren → paus → ny anmälan. Streamern eller en
// moderator öppnar anmälan med !kulrace (samma regel som !quiz: isModerator || isHost); skrivs !kulrace igen under
// anmälan startar loppet direkt. Streamern kan också starta med ▶ i panelen (bara studion). Med "Tittarna startar
// själva" påslaget öppnar den första !med anmälan, och en ny anmälan öppnas av sig själv efter pausen.
//
// SAMMA LOPP I VARJE OBS-KÄLLA. Tidslinjen räknas ur händelsernas egna tidsstämplar (servertid), aldrig ur när en
// viss webbläsare råkade få dem. Loppet fröas ur anmälningarna och stegas med fast tidssteg i modellen, så två källor
// som får samma händelser visar samma lopp och samma vinnare. Läget överlever en omladdning (localStorage).
//
// RITNINGEN. En canvas per widget, en gemensam bildruteslinga. Banans fasta delar ritas en gång till en egen bild per
// storlek; varje bildruta ritar bara det som rör sig. Slingan ritar inte när sidan eller OBS-källan är dold, när duken
// inte syns, och den står still helt när ingen kulracewidget finns. DOM:en skrivs aldrig om under ett lopp.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraKulrace) return;
  const M = window.VyraKulraceModell;
  if (!M) { console.error('kulrace-modell.js saknas — Kulrace kan inte ritas'); return; }

  const TYP = 'templateMarbleRace';
  const OVERLAY = (() => { try { return document.documentElement.classList.contains('overlay-output') || new URLSearchParams(location.search).has('overlay'); } catch (_) { return false; } })();
  const FARSKT_MS = 15000, LAGRING = 'vyra-kulrace-';
  const MAL_MS = 4500, VINNARE_MS = 7000, STANG_MS = 1000, VIDARE_MS = 8000, PRESENTATION_MS = 6000;
  // Duken visar en bild av banan (720 × 1280). Banan själv är flera bilder hög; kameran följer ledaren nedåt.
  const VH = M.SKARM_H || 1280;
  const BAS_BREDD = 300, BAS_HOJD = BAS_BREDD * VH / M.B;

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
  // Samma säkra bildhantering som bertil-paket.js: VyraSafe när den finns, annars bara http(s), assets/ och /api/.
  // En profilbild är en adress, inte en bild: längre än så här är den inte en TikTok-länk, och den sparas i localStorage.
  const MAX_BILD = 4096;
  const sakerBild = s => { try { return window.VyraSafe && window.VyraSafe.src ? window.VyraSafe.src(String(s || ''), '') : (/^(https?:|assets\/|\/api\/)/.test(String(s || '')) ? String(s) : ''); } catch (_) { return ''; } };
  const kortBild = s => { const b = sakerBild(s); return b.length <= MAX_BILD ? b : ''; };
  const inst = w => ({
    anmalan: klamp(w && w.krAnmalan, 10, 120, 30) * 1000,
    paus: klamp(w && w.krPaus, 5, 120, 12) * 1000,
    auto: !(w && w.krAuto === false),
    likes: !(w && w.krLikes === false),
    gavor: !(w && w.krGavor === false),
    turbo: !(w && w.krTurbo === false),
    skalv: !(w && w.krSkalv === false),
    rubrik: String(w && w.krRubrik != null ? w.krRubrik : 'KULRACE').slice(0, 20),
    lopp: Math.round(klamp(w && w.krLopp, 1, 3, 3)),
  });
  // Kulornas färger: varma och klara, och ingen av dem nära tavlans mörka botten.
  const PALETT = ['#ff5d5d', '#ffb13b', '#ffd84a', '#7ed957', '#2ec4b6', '#3fa7ff', '#6f86ff', '#c77dff', '#ff6fb5', '#ff8a3d', '#a8e063', '#5ce1e6'];
  const fargFor = id => PALETT[M.fro('farg#' + id) % PALETT.length];
  const namnAv = e => String((e && (e.nickname || e.displayName || e.username || e.uniqueId)) || 'Tittare').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || 'Tittare';

  // ---------- läget per widget ----------
  // { t0: anmälan öppnade, t1: loppet startar, deltagare: [{ id, nyck, namn, bild, farg }], handelser: [{ s, k, t, n }],
  //   senaste: { namn, bild, farg, ms, antal } | null, test,
  //   heat: omgångens nummer (1…), cupLangd: antal omgångar, resultat: [[id i målordning], …] för färdiga omgångar }
  //
  // UTSLAGSTURNERINGEN (David 2026-12-11: "1 2 3 går till nästa banan och lite svårare, och sen flyttar 1 2 till
  // sista runda och då har vi en vinnare"). Omgång 1 körs på Bana 1 med alla som skrev !med. De tre första går
  // vidare till semifinalen på Trappbanan, som är svårare, och de två första där möts i finalen på Finalbanan. Finalens
  // vinnare är mästaren. Ingen ny kan ansluta efter omgång 1. Med för få kulor för att en omgång ska betyda något
  // blir turneringen kortare (LANGD_FOR). Allt räknas ur loppens målordning, som är bestämd, så varje OBS-källa
  // visar samma turnering.
  const LAGE = new Map(), KORNING = new Map();
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  // Semifinalen kräver minst fyra kulor (tre går vidare) och finalen minst tre (två går vidare).
  const LANGD_FOR = n => n >= 4 ? 3 : n === 3 ? 2 : 1;
  // Turneringens längd: i omgång 1 bestäms den av fältet (inställningen är taket), sedan ligger den fast.
  const langd = s => s.heat > 1 ? s.cupLangd : Math.min(s.cupLangd, LANGD_FOR(s.deltagare.length));
  // Banan: omgång 1 på Bana 1, semifinalen på Trappbanan, finalen alltid på Finalbanan. Ett ensamt lopp på Bana 1.
  const banaFor = s => { const L = langd(s), h = s.heat || 1; return L <= 1 ? 0 : h >= L ? 2 : h - 1; };
  // Hur många som går vidare ur den här omgången: två till finalen, annars tre.
  const vidareAntal = s => (s.heat || 1) + 1 >= langd(s) ? 2 : 3;
  const omgangNamn = s => { const L = langd(s), h = s.heat || 1; return L <= 1 ? 'Loppet' : h >= L ? 'Final' : h === 1 ? 'Omgång 1' : 'Semifinal'; };
  const tomt = () => ({ t0: 0, t1: 0, deltagare: [], handelser: [], senaste: null, test: false, heat: 0, cupLangd: 1, resultat: [] });
  function giltigDeltagare(d) {
    return d && typeof d.id === 'string' && Array.isArray(d.nyck) ? { id: d.id.slice(0, 70), nyck: d.nyck.filter(x => typeof x === 'string').slice(0, 2), namn: String(d.namn || 'Tittare').slice(0, 24), bild: kortBild(d.bild), farg: PALETT.includes(d.farg) ? d.farg : fargFor(d.id) } : null;
  }
  function lage(w) {
    const id = String(w.id);
    let s = LAGE.get(id);
    if (!s) {
      s = tomt();
      try {
        const sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null');
        if (sp && Number.isFinite(sp.t0) && Number.isFinite(sp.t1)) {
          s.t0 = sp.t0; s.t1 = sp.t1;
          s.deltagare = (Array.isArray(sp.deltagare) ? sp.deltagare : []).map(giltigDeltagare).filter(Boolean).slice(0, M.MAX_KULOR);
          s.handelser = (Array.isArray(sp.handelser) ? sp.handelser : []).filter(h => h && Number.isInteger(h.s) && Number.isInteger(h.k) && h.k < s.deltagare.length && (h.k >= 0 || h.t === 'p')).slice(0, 5000);
          s.cupLangd = Math.round(klamp(sp.cupLangd, 1, 3, 1));
          s.heat = Math.round(klamp(sp.heat, 1, s.cupLangd, 1));
          s.resultat = (Array.isArray(sp.resultat) ? sp.resultat : []).slice(0, s.heat - 1).map(r => (Array.isArray(r) ? r : []).filter(x => typeof x === 'string').slice(0, M.MAX_KULOR));
          s.senaste = sp.senaste && typeof sp.senaste.namn === 'string' ? { namn: sp.senaste.namn.slice(0, 24), bild: sakerBild(sp.senaste.bild), farg: fargFor(sp.senaste.namn), ms: Number(sp.senaste.ms) || 0, antal: Number(sp.senaste.antal) || 0 } : null;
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
    const gor = () => { sparTimer = 0; for (const x of sparaKo) { const l = LAGE.get(String(x.id)); if (!l || l.test) continue; try { localStorage.setItem(LAGRING + x.id, JSON.stringify({ t0: l.t0, t1: l.t1, deltagare: l.deltagare, handelser: l.handelser, senaste: l.senaste, heat: l.heat, cupLangd: l.cupLangd, resultat: l.resultat })); } catch (_) {} } sparaKo.clear(); };
    if (direkt) { clearTimeout(sparTimer); gor(); } else if (!sparTimer) sparTimer = setTimeout(gor, 1000);
  }
  // Körningen byggs när loppet startat och hålls i minnet. Den byggs om om anmälningarna ändrats (en sen !med).
  function korning(w, s) {
    const id = String(w.id), skalv = inst(w).skalv, bana = banaFor(s), nyckel = s.t0 + '|' + s.heat + '|' + bana + '|' + s.deltagare.length + '|' + skalv;
    let k = KORNING.get(id);
    if (!k || k.__nyckel !== nyckel) {
      k = M.skapaKorning({ fro: M.loppFro(s.t0, s.deltagare), platsFro: M.platsFro(s.t0), antal: s.deltagare.length, handelser: s.handelser, skalv, bana });
      k.__nyckel = nyckel;
      KORNING.set(id, k);
    }
    return k;
  }
  // De som går vidare ur en färdig omgång, i målordning, och hur många som är ute.
  function vidare(s, k) {
    if (!k || !k.slut || s.heat >= langd(s)) return null;
    const ordning = M.malordning(k), antal = Math.min(vidareAntal(s), ordning.length);
    return { till: s.heat + 1 >= langd(s) ? 'Final' : 'Semifinal', bana: M.BANOR[s.heat + 1 >= langd(s) ? 2 : s.heat].namn, kulor: ordning.slice(0, antal).map(n => s.deltagare[n]).filter(Boolean), ute: ordning.length - antal };
  }
  // En avslutad turnering lämnar sin mästare kvar till nästa vila ("Förra vinnaren"): finalens vinnare, eller
  // loppets när turneringen bara är ett lopp. En turnering som avbröts före finalen har ingen mästare.
  function arkivera(w, s) {
    const k = s.t0 && s.deltagare.length ? KORNING.get(String(w.id)) : null;
    if (!k || !k.slut || s.heat < langd(s)) return;
    const n = M.malordning(k)[0], v = s.deltagare[n];
    if (v) s.senaste = { namn: v.namn, bild: v.bild, farg: v.farg, ms: Math.round(k.malSteg[n] * M.STEG_MS), antal: s.resultat.length ? s.resultat[0].length : s.deltagare.length };
  }
  // En ny turnering: tom fålla, omgång 1.
  function oppna(w, s, at) {
    const i = inst(w);
    arkivera(w, s);
    s.t0 = at; s.t1 = at + i.anmalan; s.deltagare = []; s.handelser = [];
    s.heat = 1; s.cupLangd = i.lopp; s.resultat = [];
    KORNING.delete(String(w.id));
  }
  // Nästa omgång: bara de som gick vidare står i fållan, på nästa bana. En kort presentation, sedan går grinden upp.
  function nyttHeat(w, s, at) {
    const k = KORNING.get(String(w.id));
    if (!k || !k.slut || s.heat >= langd(s)) return false;
    const ordning = M.malordning(k), L = langd(s), antal = vidareAntal(s);
    s.resultat.push(ordning.map(n => s.deltagare[n] && s.deltagare[n].id).filter(Boolean));
    s.cupLangd = L;
    s.deltagare = ordning.slice(0, antal).map(n => s.deltagare[n]).filter(Boolean);
    s.heat = Math.min(L, s.heat + 1);
    s.t0 = at; s.t1 = at + (s.test ? 4000 : PRESENTATION_MS); s.handelser = [];
    KORNING.delete(String(w.id));
    return true;
  }
  // Tidslinjen framåt, bara ur tidsstämplar: en tom anmälan som löpt ut blir vila, och efter pausen öppnas nästa
  // anmälan (om tittarna startar själva) på exakt den tid loppet bestämmer — samma i varje källa.
  function framat(w, s, nu) {
    for (let varv = 0; varv < 4; varv++) {
      if (!s.t0) return;
      if (nu >= s.t1 && !s.deltagare.length) { s.t0 = 0; s.t1 = 0; spara(w); return; }
      if (nu < s.t1) return;
      const k = korning(w, s);
      M.stega(k, Math.floor((nu - s.t1) / M.STEG_MS));
      if (!k.slut) return;
      const slutAt = s.t1 + k.slut * M.STEG_MS;
      if (s.heat < langd(s)) {
        // Mitt i turneringen: efter målet och vilka som gick vidare startar nästa omgång av sig själv, även utan
        // "Tittarna startar själva".
        const nasta = slutAt + MAL_MS + VIDARE_MS;
        if (nu < nasta) return;
        nyttHeat(w, s, nasta); spara(w);
        continue;
      }
      const nasta = slutAt + MAL_MS + VINNARE_MS + inst(w).paus;
      if (nu < nasta) return;
      arkivera(w, s);
      s.test = false;   // efter ett test i studion är nästa omgång en riktig
      if (inst(w).auto) oppna(w, s, nasta); else { s.t0 = 0; s.t1 = 0; s.deltagare = []; s.handelser = []; KORNING.delete(String(w.id)); }
      spara(w);
    }
  }
  // Var i tidslinjen är vi? { fas: 'vila'|'anmalan'|'lopp'|'mal'|'vidare'|'vinnare'|'paus', ... }
  function fas(w, nu) {
    const s = lage(w);
    framat(w, s, nu);
    if (!s.t0) return { fas: 'vila' };
    if (nu < s.t1) return { fas: 'anmalan', kvar: s.t1 - nu, stanger: s.t1 - nu <= STANG_MS };
    const k = korning(w, s), steg = (nu - s.t1) / M.STEG_MS;
    M.stega(k, Math.floor(steg));
    if (!k.slut || steg < k.slut) return { fas: 'lopp', steg, k };
    const efter = nu - (s.t1 + k.slut * M.STEG_MS);
    if (efter < MAL_MS) return { fas: 'mal', k, efter };
    if (s.heat < langd(s)) return { fas: 'vidare', k, efter: efter - MAL_MS, kvar: MAL_MS + VIDARE_MS - efter };
    if (efter < MAL_MS + VINNARE_MS) return { fas: 'vinnare', k, efter: efter - MAL_MS };
    return { fas: 'paus', k, kvar: MAL_MS + VINNARE_MS + inst(w).paus - efter };
  }
  const hittaDeltagare = (s, nyck) => s.deltagare.findIndex(d => d.nyck.some(n => nyck.includes(n)));

  // En livehändelse mot en widget, bedömd på sin egen tidsstämpel. Returnerar vad som hände (för proven).
  function hantera(w, e, nu) {
    const t = M.tolka(e);
    if (!t) return null;
    const at = Number(e && e.at) || (e && e.timestamp && Date.parse(e.timestamp)) || nu || Date.now();
    const s = lage(w), i = inst(w);
    const f = fas(w, at);
    if (t.start) {
      if (f.fas === 'anmalan') {
        if (!s.deltagare.length) return null;
        s.t1 = at; spara(w, true); return 'startad';
      }
      if (f.fas === 'lopp') return null;
      if (f.fas === 'mal' && s.heat < langd(s) || f.fas === 'vidare') { nyttHeat(w, s, at); spara(w, true); return 'nasta'; }
      oppna(w, s, at); spara(w, true); return 'oppnad';
    }
    if (t.med) {
      if (f.fas === 'vila') { if (!i.auto) return null; oppna(w, s, at); }
      else if (f.fas !== 'anmalan') return null;
      // Efter omgång 1 är fältet bestämt: bara de som gick vidare kör.
      if (s.heat > 1 || at > s.t1 - STANG_MS && s.deltagare.length) return 'stangd';
      const nyck = M.nycklar(e);
      if (!nyck.length) return null;
      if (hittaDeltagare(s, nyck) >= 0) return 'redan';
      if (s.deltagare.length >= M.MAX_KULOR) return 'fullt';
      s.deltagare.push({ id: nyck[0], nyck, namn: namnAv(e), bild: kortBild(e.profileImage || e.avatarUrl || e.profilePictureUrl), farg: fargFor(nyck[0]) });
      KORNING.delete(String(w.id));
      spara(w, true);
      return 'med';
    }
    if (t.turbo) {
      if (!i.turbo || f.fas !== 'lopp') return null;
      const k = korning(w, s), idx = hittaDeltagare(s, M.nycklar(e));
      if (idx < 0) return null;
      if (s.handelser.some(h => h.k === idx && h.t === 't')) return 'redan';
      const h = { s: M.stegFor(s.t1, at), k: idx, t: 't', n: 1 };
      if (!M.laggTill(k, h)) return null;
      s.handelser.push(h); spara(w);
      return 'turbo';
    }
    if (t.like || (t.gava && i.gavor)) {
      if (f.fas !== 'lopp') return null;
      const k = korning(w, s), idx = hittaDeltagare(s, M.nycklar(e));
      let h;
      if (t.gava) { if (idx < 0) return null; h = { s: M.stegFor(s.t1, at), k: idx, t: 'g', n: 1 }; }
      else if (idx >= 0 && i.likes) h = { s: M.stegFor(s.t1, at), k: idx, t: 'l', n: t.antal || 1 };
      else {
        // Publikens like: fyller bara mätaren. Utan skalv, eller när listan redan är lång, behövs den inte.
        if (!i.skalv || s.handelser.length >= 4000) return null;
        h = { s: M.stegFor(s.t1, at), k: -1, t: 'p', n: t.antal || 1 };
      }
      if (!M.laggTill(k, h)) return null;
      s.handelser.push(h);
      spara(w);
      return h.t === 'g' ? 'raket' : h.t === 'l' ? 'like' : 'publik';
    }
    return null;
  }

  // ---------- bilder ----------
  const BILDER = new Map();   // url -> { img, ok, fel }
  function bild(url) {
    if (!url || typeof Image === 'undefined') return null;
    let b = BILDER.get(url);
    if (!b) {
      if (BILDER.size > 160) { const forst = BILDER.keys().next().value; BILDER.delete(forst); }
      b = { img: new Image(), ok: false, fel: false };
      b.img.decoding = 'async';
      b.img.onload = () => { b.ok = true; SPRITES.clear(); };
      b.img.onerror = () => { b.fel = true; };
      b.img.src = url;
      BILDER.set(url, b);
    }
    return b.ok ? b.img : null;
  }

  // ---------- ritningen ----------
  const FONT = 'Inter, "Segoe UI", Arial, sans-serif';
  const BANOR = new Map();   // pixelbredd -> offscreen-bild av banans fasta delar
  const SPRITES = new Map(); // id|radie|bild -> kulans bild
  const nyDuk = (b, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, b); c.height = Math.max(1, h); return c; };
  function rundRekt(g, x, y, b, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath(); }
  const C = {
    tavla1: '#18202d', tavla2: '#0a0d13', kant: '#2e3846', skena: '#eadcc0', skenaSkugga: '#7d6a4a', skenaLjus: '#fff8e8', vagg: '#323c49',
    studs: '#ff5a4e', studsRing: '#ffe7c2', studsBlixt: '#ffd27a', pigg: '#c9d2dc', snurra: '#ffb21e', nav: '#2a2118',
    text: '#f4ecdc', dampad: '#a8b0ba', guld: '#ffc24a', vidare: '#7ed957', mork: 'rgba(10,13,18,0.86)',
    lampa: '#ffd27a', lampaAv: '#3b3326', turbo: '#6fdcff', raket: '#ff9a3d', like: '#ff6fb5', skalv: '#ff7a45'
  };
  // Skenan som ett rör: skugga, mörk undersida, ytan och en ljus kant ovanpå, så att ljuset kommer uppifrån.
  function skena(g, x1, y1, x2, y2, tjock, farg, skugga) {
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = tjock + 5; g.beginPath(); g.moveTo(x1 + 3, y1 + 7); g.lineTo(x2 + 3, y2 + 7); g.stroke();
    g.strokeStyle = skugga; g.lineWidth = tjock; g.beginPath(); g.moveTo(x1, y1 + 2); g.lineTo(x2, y2 + 2); g.stroke();
    g.strokeStyle = farg; g.lineWidth = tjock - 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    // Ljuskanten ligger på skenans översida: normalen som pekar uppåt.
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    let nx = -dy / L, ny = dx / L;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const o = (tjock - 3) * 0.26;
    g.strokeStyle = C.skenaLjus; g.globalAlpha = 0.75; g.lineWidth = Math.max(1.5, tjock * 0.18);
    g.beginPath(); g.moveTo(x1 + nx * o, y1 + ny * o); g.lineTo(x2 + nx * o, y2 + ny * o); g.stroke();
    g.globalAlpha = 1;
  }
  // Banans fasta delar i världens koordinater (720 × banans höjd); anroparen skalar. Ramen och vinjetten hör till
  // bilden och ritas av ramBild, ovanpå banan.
  function ritaBana(g, Bn) {
    // Tavlan mörknar och skiftar lite i ton nedåt, så att det syns att kulorna kommer djupare ner.
    const bg = g.createLinearGradient(0, 0, 0, Bn.H);
    bg.addColorStop(0, C.tavla1); bg.addColorStop(0.32, '#141c28'); bg.addColorStop(0.62, '#171a26'); bg.addColorStop(1, C.tavla2);
    g.fillStyle = bg; g.fillRect(0, 0, M.B, Bn.H);
    // Ljuset: varmt över tratten, en strålkastare på varje del och en svag på målet.
    const ljus = (x, y, r, farg) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, farg); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); };
    ljus(360, 300, 420, 'rgba(255,196,110,0.10)');
    ljus(360, 760, 300, 'rgba(120,170,255,0.04)');
    Bn.delar.forEach((d, n) => { if (d.y > 1200) ljus(n % 2 ? 470 : 250, d.y + 140, 380, n % 3 === 0 ? 'rgba(255,196,110,0.07)' : n % 3 === 1 ? 'rgba(120,170,255,0.06)' : 'rgba(255,120,170,0.045)'); });
    ljus(150, Bn.mal.yMin + 90, 260, 'rgba(255,214,140,0.09)');
    // Delarnas namn står stort och svagt målade på tavlan, så att tittarna ser var på banan loppet är.
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 74px ${FONT}`; g.fillStyle = 'rgba(244,236,220,0.045)';
    for (const d of Bn.delar) if (d.y > 1200 && d.namn !== 'Upploppet') g.fillText(d.namn.replace(/\s*\d+$/, '').toLocaleUpperCase('sv-SE'), M.B / 2, d.y + 120);
    // Djupmärken längs vänsterväggen: ett streck var tionde procent av banan.
    g.strokeStyle = 'rgba(244,236,220,0.12)'; g.lineWidth = 2;
    for (let p = 1; p < 10; p++) { const y = Bn.fallan.y2 + (Bn.mal.yMin - Bn.fallan.y2) * p / 10; g.beginPath(); g.moveTo(24, y); g.lineTo(34, y); g.stroke(); }
    // Fållan: en svag ruta där kulorna väntar.
    const F = Bn.fallan;
    g.fillStyle = 'rgba(255,255,255,0.035)'; rundRekt(g, F.x1 - 12, F.y1 - 4, F.x2 - F.x1 + 24, F.y2 - F.y1 + 14, 14); g.fill();
    // Målet: rutig stolpe från upploppet ner till golvet, flagga överst.
    const mx = Bn.mal.x, rut = 12;
    for (let y = Bn.mal.yMin + 12, r = 0; y < Bn.golv; y += rut, r++) for (let c = 0; c < 2; c++) { g.fillStyle = (r + c) % 2 ? '#f4ecdc' : '#151515'; g.fillRect(mx - rut + c * rut, y, rut, rut); }
    g.fillStyle = '#d9d2c4'; g.fillRect(mx - 2, Bn.mal.yMin - 40, 4, 56);
    g.save(); g.translate(mx + 2, Bn.mal.yMin - 40);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? '#f4ecdc' : '#151515'; g.fillRect(c * 9, r * 8, 9, 8); }
    g.restore();
    g.fillStyle = C.text; g.font = `800 26px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('MÅL', mx + 44, Bn.mal.yMin - 20);
    // Vägvisarna vid delningen: SNABB längs vänsterväggen ovanför snurrdörren, SÄKER under den säkra vägens början.
    const del = Bn.delar.find(d => d.namn === 'Delningen');
    if (del) {
      g.font = `800 16px ${FONT}`; g.fillStyle = 'rgba(255,190,80,0.8)';
      g.save(); g.translate(36, del.y + 44); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SNABB', 0, 0); g.restore();
      g.fillStyle = 'rgba(244,236,220,0.5)'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('SÄKER', 136, del.y + 92);
    }
    // Trattkroppen: ytan mellan trattens väggar och undersidor är massiv, så att tratten ser byggd ut och inte som två
    // pinnar i luften.
    for (const u of Bn.linjer) {
      if (u[4] !== 'tratt') continue;
      const o = Bn.linjer.find(l => l[4] === 'skena' && l[2] === u[0] && l[3] === u[1]);
      if (!o) continue;
      const yt = g.createLinearGradient(0, o[1], 0, u[3]);
      yt.addColorStop(0, '#2e3846'); yt.addColorStop(1, '#1a2029');
      g.fillStyle = yt; g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(o[2], o[3]); g.lineTo(u[2], u[3]); g.lineTo(o[0], u[3] + 4); g.closePath(); g.fill();
      // Ränder i trattkroppen, parallella med väggen.
      g.save(); g.clip();
      g.strokeStyle = 'rgba(255,255,255,0.04)'; g.lineWidth = 2;
      for (let d = 18; d < 260; d += 18) { g.beginPath(); g.moveTo(o[0], o[1] + d); g.lineTo(o[2], o[3] + d); g.stroke(); }
      g.restore();
    }
    // Skenorna.
    for (const l of Bn.linjer) {
      if (l[4] === 'vagg') { g.strokeStyle = C.vagg; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); continue; }
      if (l[4] === 'golv') { g.strokeStyle = C.vagg; g.lineWidth = 6; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); continue; }
      skena(g, l[0], l[1], l[2], l[3], 14, l[4] === 'stolpe' ? '#d8cdb6' : C.skena, C.skenaSkugga);
    }
    for (const p of Bn.piggar) {
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(p[0] + 2, p[1] + 4, p[2] + 1, 0, Math.PI * 2); g.fill();
      const pg = g.createRadialGradient(p[0] - 2, p[1] - 2, 0, p[0], p[1], p[2]);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#8792a0');
      g.fillStyle = pg; g.beginPath(); g.arc(p[0], p[1], p[2], 0, Math.PI * 2); g.fill();
    }
  }
  // Hela banan som en bild, lika bred som duken. Kameran visar en bit av den i taget. En bild per bana och storlek.
  function banBild(pxB, Bn) {
    const nyckel = 'bana' + Bn.nr + '|' + pxB;
    let b = BANOR.get(nyckel);
    if (!b) {
      if (BANOR.size > 8) BANOR.clear();
      b = nyDuk(pxB, Math.ceil(pxB * Bn.H / M.B));
      const g = b.getContext('2d');
      if (g) { g.scale(pxB / M.B, pxB / M.B); ritaBana(g, Bn); }
      BANOR.set(nyckel, b);
    }
    return b;
  }
  // Bildens ram: vinjett och dubbel kant, i bildens koordinater. Lamporna ritas ovanpå i varje bildruta.
  function ramBild(pxB, pxH) {
    const nyckel = 'ram' + pxB + 'x' + pxH;
    let b = BANOR.get(nyckel);
    if (!b) {
      if (BANOR.size > 8) BANOR.clear();
      b = nyDuk(pxB, pxH);
      const g = b.getContext('2d');
      if (g) {
        g.scale(pxB / M.B, pxH / VH);
        // Utanför den rundade ramen är bilden genomskinlig, som förut.
        g.fillStyle = '#000'; g.fillRect(0, 0, M.B, VH);
        g.globalCompositeOperation = 'destination-out'; rundRekt(g, 4, 4, M.B - 8, VH - 8, 34); g.fill();
        g.globalCompositeOperation = 'source-over';
        g.save(); rundRekt(g, 4, 4, M.B - 8, VH - 8, 34); g.clip();
        const vin = g.createRadialGradient(M.B / 2, VH / 2, VH * 0.3, M.B / 2, VH / 2, VH * 0.72);
        vin.addColorStop(0, 'rgba(0,0,0,0)'); vin.addColorStop(1, 'rgba(0,0,0,0.42)');
        g.fillStyle = vin; g.fillRect(0, 0, M.B, VH);
        g.restore();
        g.strokeStyle = '#1c232d'; g.lineWidth = 12; rundRekt(g, 8, 8, M.B - 16, VH - 16, 30); g.stroke();
        g.strokeStyle = C.kant; g.lineWidth = 2.5; rundRekt(g, 2.5, 2.5, M.B - 5, VH - 5, 35); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 2; rundRekt(g, 15, 15, M.B - 30, VH - 30, 24); g.stroke();
      }
      BANOR.set(nyckel, b);
    }
    return b;
  }
  // Kulans bild: färg, profilbild eller initial, kant. Glansen läggs ovanpå vid ritningen så att den inte roterar.
  function sprite(d, rpx) {
    const img = bild(d.bild), nyckel = d.id + '|' + rpx + '|' + (img ? 1 : 0);
    let s = SPRITES.get(nyckel);
    if (s) return s;
    if (SPRITES.size > 400) SPRITES.clear();
    const st = Math.ceil(rpx * 2 + 2);
    s = nyDuk(st, st);
    const g = s.getContext('2d');
    if (!g) return s;
    const c = st / 2;
    g.save(); g.beginPath(); g.arc(c, c, rpx, 0, Math.PI * 2); g.clip();
    const gr = g.createRadialGradient(c - rpx * 0.4, c - rpx * 0.45, rpx * 0.1, c, c, rpx);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, d.farg); gr.addColorStop(1, '#14100c');
    g.fillStyle = gr; g.fillRect(0, 0, st, st);
    if (img) {
      const kv = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height) || 1;
      try { g.drawImage(img, ((img.naturalWidth || img.width) - kv) / 2, ((img.naturalHeight || img.height) - kv) / 2, kv, kv, c - rpx, c - rpx, rpx * 2, rpx * 2); } catch (_) {}
    } else {
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.font = `900 ${Math.round(rpx * 1.15)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const bokstav = Array.from(d.namn.replace(/^[@_.\s]+/, '') || '?')[0].toLocaleUpperCase('sv-SE');
      g.fillText(bokstav, c + rpx * 0.06, c + rpx * 0.12);
      g.fillStyle = '#ffffff'; g.fillText(bokstav, c, c + rpx * 0.06);
    }
    g.restore();
    g.lineWidth = Math.max(1, rpx * 0.16); g.strokeStyle = d.farg; g.beginPath(); g.arc(c, c, rpx - g.lineWidth / 2, 0, Math.PI * 2); g.stroke();
    g.lineWidth = Math.max(1, rpx * 0.06); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(c, c, rpx - 0.5, 0, Math.PI * 2); g.stroke();
    SPRITES.set(nyckel, s);
    return s;
  }
  function glans(rpx) {
    const nyckel = 'glans|' + rpx;
    let s = SPRITES.get(nyckel);
    if (s) return s;
    const st = Math.ceil(rpx * 2 + 2), c = st / 2;
    s = nyDuk(st, st);
    const g = s.getContext('2d');
    if (!g) return s;
    const h = g.createRadialGradient(c - rpx * 0.42, c - rpx * 0.48, 0, c - rpx * 0.42, c - rpx * 0.48, rpx * 0.42);
    h.addColorStop(0, 'rgba(255,255,255,0.75)'); h.addColorStop(0.4, 'rgba(255,255,255,0.18)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = h; g.beginPath(); g.arc(c, c, rpx, 0, Math.PI * 2); g.fill();
    const s2 = g.createRadialGradient(c, c, rpx * 0.55, c, c, rpx);
    s2.addColorStop(0, 'rgba(0,0,0,0)'); s2.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = s2; g.beginPath(); g.arc(c, c, rpx, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = Math.max(1, rpx * 0.07); g.beginPath(); g.arc(c, c, rpx * 0.78, Math.PI * 0.15, Math.PI * 0.55); g.stroke();
    SPRITES.set(nyckel, s);
    return s;
  }
  function kula(g, d, x, y, r, vinkel, skala) {
    const rpx = Math.max(3, Math.round(r * skala));
    const sp = sprite(d, rpx), gl = glans(rpx), st = sp.width / skala;
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(r * 0.15, r * 0.9, r * 0.85, r * 0.28, 0, 0, Math.PI * 2); g.fill();
    // Bilden står upprätt så att ansiktet eller bokstaven går att läsa; rullningen syns på en ljus båge i kanten.
    g.drawImage(sp, -st / 2, -st / 2, st, st);
    g.drawImage(gl, -st / 2, -st / 2, st, st);
    if (vinkel != null) { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = Math.max(1.2 / skala, r * 0.13); g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r * 0.84, vinkel, vinkel + 0.75); g.stroke(); }
    g.restore();
  }
  function snurra(g, sn, vinkel) {
    const armar = sn[4] / 2;
    g.save(); g.translate(sn[0], sn[1]);
    for (let a = 0; a < armar; a++) {
      const v = vinkel + a * Math.PI / armar, c = Math.cos(v) * sn[2], s = Math.sin(v) * sn[2];
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 16; g.beginPath(); g.moveTo(-c + 2, -s + 5); g.lineTo(c + 2, s + 5); g.stroke();
      g.strokeStyle = '#b87a0e'; g.lineWidth = 13; g.beginPath(); g.moveTo(-c, -s + 2); g.lineTo(c, s + 2); g.stroke();
      g.strokeStyle = C.snurra; g.lineWidth = 10; g.beginPath(); g.moveTo(-c, -s); g.lineTo(c, s); g.stroke();
    }
    g.fillStyle = C.nav; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.snurra; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
  // Studsplattan: röd kupol med ljus ring. När en kula träffar den lyser den upp, sväller och sprutar gnistor.
  function studsplatta(g, b, blixt, sedan, nr) {
    const [x, y, r] = b, puls = blixt > 0 ? 1 + 0.2 * blixt : 1;
    if (blixt > 0) { const rg = g.createRadialGradient(x, y, r * 0.5, x, y, r * 3.2); rg.addColorStop(0, `rgba(255,190,90,${0.45 * blixt})`); rg.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r * 3.2, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(x + 2, y + 5, r + 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7a1d18'; g.beginPath(); g.arc(x, y + 2, r * puls + 1, 0, Math.PI * 2); g.fill();
    const kg = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * puls);
    kg.addColorStop(0, blixt > 0 ? '#fff2c8' : '#ff9a8a'); kg.addColorStop(0.45, blixt > 0 ? C.studsBlixt : C.studs); kg.addColorStop(1, blixt > 0 ? '#e08a1e' : '#b8261d');
    g.fillStyle = kg; g.beginPath(); g.arc(x, y, r * puls, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.studsRing; g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, r * puls - 2, 0, Math.PI * 2); g.stroke();
    if (blixt > 0) {
      g.strokeStyle = `rgba(255,210,122,${0.7 * blixt})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 14 * (1 - blixt) + 6, 0, Math.PI * 2); g.stroke();
      // Gnistorna: tio stycken rakt ut, var och en med egen vinkel och fart ur plattans nummer.
      for (let j = 0; j < 10; j++) {
        const v = (j / 10) * Math.PI * 2 + hx(nr, j) * 0.6, d = r + 6 + sedan * (2 + hx(nr, j + 40) * 1.6), st = 3.4 * blixt;
        g.fillStyle = j % 3 ? C.studsBlixt : '#ffffff';
        g.fillRect(x + Math.cos(v) * d - st / 2, y + Math.sin(v) * d - st / 2, st, st);
      }
    }
  }
  // Bestämd "slump" för effekterna: samma bild i varje källa och i varje bildruta, ingen Math.random.
  function hx(a, b) { let x = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; return (x >>> 0) / 4294967296; }
  // Lamporna i ramen. De visar fasen: blinkar växelvis under anmälan, jagar runt under loppet och blixtrar i guld när
  // vinnaren är klar. I vila andas de långsamt.
  const LAMPOR = (() => {
    const ut = [], steg = 38;
    for (let x = 60; x <= M.B - 60; x += steg) ut.push([x, 8.5]);
    for (let y = 60; y <= VH - 60; y += steg) ut.push([M.B - 8.5, y]);
    for (let x = M.B - 60; x >= 60; x -= steg) ut.push([x, VH - 8.5]);
    for (let y = VH - 60; y >= 60; y -= steg) ut.push([8.5, y]);
    return ut;
  })();
  function lampor(g, sc, ms, skalv) {
    const f = sc.fas, n = LAMPOR.length;
    for (let i = 0; i < n; i++) {
      let ljus;
      if (skalv != null && skalv < M.SKALV_STEG) ljus = (i + Math.floor(ms / 60)) % 2 ? 1 : 0.25;
      else if (f === 'lopp') ljus = (i + Math.floor(ms / 65)) % 6 === 0 ? 1 : (i + Math.floor(ms / 65)) % 6 === 1 ? 0.55 : 0.12;
      else if (f === 'anmalan') ljus = (i + Math.floor(ms / 480)) % 2 ? 0.95 : 0.18;
      else if (f === 'mal' || f === 'vinnare') ljus = Math.floor(ms / 220) % 2 ? 1 : 0.35;
      else ljus = 0.28 + 0.2 * Math.sin(ms / 900 + i * 0.35);
      const [x, y] = LAMPOR[i], farg = skalv != null && skalv < M.SKALV_STEG ? C.skalv : C.lampa;
      if (ljus > 0.5) { g.globalAlpha = 0.22 * ljus; g.fillStyle = farg; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = C.lampaAv; g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill();
      g.globalAlpha = ljus; g.fillStyle = farg; g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
    }
  }
  // Text med mörk kontur, för de stora utropen mitt på banan.
  function utrop(g, text, x, y, storlek, farg, alfa, skal, platta) {
    g.save(); g.globalAlpha = Math.max(0, Math.min(1, alfa)); g.translate(x, y); g.scale(skal || 1, skal || 1);
    g.font = `900 ${storlek}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    // Plattan: en mörk skylt bakom de stora utropen, så att de går att läsa ovanpå skenor, skyltar och kulor.
    if (platta) { const b = g.measureText(text).width + storlek * 0.9, h = storlek * (platta > 1 ? platta : 1.35); g.fillStyle = 'rgba(8,10,14,0.88)'; rundRekt(g, -b / 2, -storlek * 0.68, b, h, storlek * 0.3); g.fill(); }
    g.strokeStyle = 'rgba(6,8,12,0.92)'; g.lineWidth = storlek * 0.2; g.strokeText(text, 0, 0);
    g.fillStyle = farg; g.fillText(text, 0, 0);
    g.restore();
  }
  // Konfetti: rektanglar som snurrar. tSek är tiden sedan smällen; fallande konfetti ritas med `regn`.
  const KONFETTI = ['#ffc24a', '#ff5d5d', '#3fa7ff', '#7ed957', '#ff6fb5', '#f4ecdc'];
  function konfetti(g, x, y, tSek, antal, fro, kraft) {
    for (let j = 0; j < antal; j++) {
      const v = -Math.PI / 2 + (hx(fro, j) - 0.5) * 2.4, f = (0.45 + hx(fro, j + 99) * 0.55) * kraft;
      const px = x + Math.cos(v) * f * tSek, py = y + Math.sin(v) * f * tSek + 700 * tSek * tSek, rot = tSek * (6 + hx(fro, j + 7) * 8);
      g.save(); g.globalAlpha = Math.max(0, 1 - tSek / 1.4); g.translate(px, py); g.rotate(rot);
      g.fillStyle = KONFETTI[j % KONFETTI.length]; g.fillRect(-5, -2.5, 10, 5); g.restore();
    }
    g.globalAlpha = 1;
  }
  function regn(g, ms, antal, alfa) {
    for (let j = 0; j < antal; j++) {
      const x = 30 + hx(j, 1) * (M.B - 60), fart = 110 + hx(j, 2) * 160, y = ((hx(j, 3) * VH + ms / 1000 * fart) % (VH + 40)) - 20;
      g.save(); g.globalAlpha = alfa; g.translate(x + Math.sin(ms / 400 + j) * 14, y); g.rotate(ms / 300 * (0.5 + hx(j, 4)) + j);
      g.fillStyle = KONFETTI[j % KONFETTI.length]; g.fillRect(-6, -3, 12, 6); g.restore();
    }
  }
  // Steg sedan det senaste jordskalvet, eller null.
  function sedanSkalv(k, hel) {
    if (!k || !k.skalvLista) return null;
    for (let i = k.skalvLista.length - 1; i >= 0; i--) if (k.skalvLista[i] <= hel) return hel - k.skalvLista[i];
    return null;
  }
  // Text som får plats: kortas med … tills den ryms.
  function passa(g, text, max) {
    if (g.measureText(text).width <= max) return text;
    const t = Array.from(text);
    while (t.length > 1 && g.measureText(t.join('') + '…').width > max) t.pop();
    return t.join('') + '…';
  }
  const tid = ms => { const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
  const tidDec = ms => { const s = Math.max(0, ms) / 1000; return (s >= 60 ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : Math.floor(s) + '') + ',' + Math.floor((s * 10) % 10) + ' s'; };
  function namnskylt(g, text, x, y, plats, lagda) {
    g.font = `900 20px ${FONT}`;
    const nb = g.measureText(String(plats)).width;   // platsens bredd: 19 och 20 är bredare än 1
    g.font = `700 22px ${FONT}`;
    const t = passa(g, text, 170), b = g.measureText(t).width + nb + 30, h = 30, x0 = Math.max(26, Math.min(M.B - 26 - b, x - b / 2));
    let y0 = y - 52;
    for (let v = 0; v < 4; v++) {
      const krock = (lagda || []).find(r => x0 < r.x + r.b + 4 && x0 + b + 4 > r.x && y0 < r.y + r.h + 4 && y0 + h + 4 > r.y);
      if (!krock) break;
      y0 = krock.y - h - 6;
    }
    g.fillStyle = C.mork; rundRekt(g, x0, y0, b, h, 8); g.fill();
    g.fillStyle = plats === 1 ? C.guld : C.text; g.font = `900 20px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(String(plats), x0 + 10, y0 + h / 2 + 1);
    g.fillStyle = C.text; g.font = `700 22px ${FONT}`; g.fillText(t, x0 + nb + 18, y0 + h / 2 + 1);
    if (y0 === y - 52) { g.fillStyle = C.mork; g.beginPath(); g.moveTo(x - 7, y0 + h); g.lineTo(x + 7, y0 + h); g.lineTo(x, y0 + h + 8); g.closePath(); g.fill(); }
    else { g.strokeStyle = C.mork; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.max(x0 + 8, Math.min(x0 + b - 8, x)), y0 + h); g.lineTo(x, y - 18); g.stroke(); }
    return { x: x0, y: y0, b, h };
  }
  function rubrik(g, i, vanster, hoger, hogerLiten, accent) {
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = C.text; g.font = `900 40px ${FONT}`; g.fillText(i.rubrik || 'KULRACE', 30, 56);
    g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`; g.fillText(passa(g, vanster, 380), 30, 84);
    if (hoger) { g.textAlign = 'right'; g.fillStyle = accent ? C.guld : C.text; g.font = `900 40px ${FONT}`; g.fillText(hoger, M.B - 30, 56); }
    if (hogerLiten) { g.textAlign = 'right'; g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`; g.fillText(hogerLiten, M.B - 30, 84); }
  }
  // Delen av banan där ledaren är, som rubriken visar under klockan.
  function delen(k) {
    const forst = M.placeringar(k).find(n => !k.klar[n]);
    if (forst == null) return '';
    let namn = '';
    for (const d of k.bn.delar) if (k.y[forst] >= d.y - 60) namn = d.namn;
    return namn.replace(/\s*\d+$/, '');
  }
  function kort(g, x, y, b, h) { g.fillStyle = 'rgba(8,10,14,0.96)'; rundRekt(g, x, y, b, h, 22); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2; rundRekt(g, x + 1, y + 1, b - 2, h - 2, 21); g.stroke(); }

  // Scenen som ska ritas: fas, deltagare, körning och steg. Förhandsbilden (katalogen, pixelvakten) har en egen.
  // Kameran: världens y överst i bilden. Under anmälan står den på fållan. Under loppet följer den den främsta kulan
  // som inte gått i mål, med kulan en bit ner i bilden så att tittarna ser vad som väntar. Efter loppet står den på
  // målet. ritaDuk mjukar upp rörelsen; utan minne (förhandsbilden, proven) står kameran direkt där den ska.
  const KAMERA_Y = 430;
  // Banan scenen visas på: körningens, annars den som omgången ska köras på (anmälan), annars den första.
  const banaAv = sc => (sc.k && sc.k.bn) || sc.bana || M.BANA;
  function kameraMal(sc) {
    const nere = banaAv(sc).H - VH, k = sc.k;
    if (sc.fas === 'anmalan' || sc.fas === 'vila' || !k) return 0;
    if (sc.fas !== 'lopp') return nere;
    const forst = M.placeringar(k).find(n => !k.klar[n]);
    if (forst == null) return nere;
    const frac = (sc.steg || 0) - Math.floor(sc.steg || 0), y = n => k.y[n] + k.vy[n] * frac * M.DT;
    // Ligger tvåan och trean en bit efter tar kameran med dem också, högst 200 enheter: ledaren hamnar då längre ner
    // i bilden, men har fortfarande banan framför sig.
    const jagare = M.placeringar(k).filter(n => !k.klar[n]).slice(1, 3);
    const efter = jagare.length ? Math.max(0, y(forst) - Math.min(...jagare.map(y))) : 0;
    return Math.max(0, Math.min(nere, y(forst) - KAMERA_Y - Math.min(200, efter * 0.5)));
  }
  function ritaScen(g, pxB, pxH, sc) {
    const skala = pxB / M.B, skalaY = pxH / VH, i = sc.inst, ms = sc.ms || 0;
    const k = sc.k, steg = sc.steg || 0, hel = Math.floor(steg), frac = steg - hel, Bn = banaAv(sc);
    const kam = Math.max(0, Math.min(Bn.H - VH, sc.kamera != null ? sc.kamera : kameraMal(sc)));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pxB, pxH);
    // Jordskalvet skakar banan (men inte rubriken och topplistan) en dryg tredjedels sekund.
    const skalv = sc.fas === 'lopp' ? sedanSkalv(k, hel) : null;
    let sx = 0, sy = 0;
    if (skalv != null && skalv < M.SKALV_STEG) { const a = 12 * (1 - skalv / M.SKALV_STEG); sx = Math.sin(hel * 1.9) * a; sy = Math.cos(hel * 2.7) * a * 0.7; }
    // Banan syns inom bildens rundade ram; utanför är duken genomskinlig. Ur banans bild tas biten kameran visar.
    g.save();
    g.setTransform(skala, 0, 0, skalaY, 0, 0); rundRekt(g, 4, 4, M.B - 8, VH - 8, 34); g.clip();
    const bana = banBild(pxB, Bn), per = bana.width / M.B, kalla = kam * per, hojd = Math.min(bana.height - kalla, VH * per);
    g.setTransform(1, 0, 0, 1, sx * skala, sy * skalaY);
    g.drawImage(bana, 0, kalla, bana.width, hojd, 0, 0, pxB, hojd / per * skalaY);
    g.setTransform(skala, 0, 0, skalaY, sx * skala, (sy - kam) * skalaY);
    // Grinden: stängd under anmälan, glider undan när loppet startar.
    // (Målfasen har inget steg: där är grinden uppe sedan länge.)
    const grindOppen = sc.fas === 'lopp' ? Math.min(1, steg / M.GRIND_STEG) : sc.fas === 'anmalan' ? 0 : 1;
    if (grindOppen < 1) {
      const gr = Bn.grind, halv = (gr[2] - gr[0]) / 2, kvar = halv * (1 - grindOppen);
      skena(g, gr[0], gr[1], gr[0] + kvar, gr[3], 11, '#9fd8cf', '#4f7d77');
      skena(g, gr[2] - kvar, gr[1], gr[2], gr[3], 11, '#9fd8cf', '#4f7d77');
    }
    const klocka = k ? hel : sc.tomgang || 0;
    Bn.snurror.forEach((sn, n) => snurra(g, sn, M.snurrVinkel(sn, klocka + frac, k ? k.snurrFas[n] : 0)));
    for (let s = 0; s < Bn.studs.length; s++) {
      const sedan = k ? hel - k.studsVid[s] : 1e9;
      studsplatta(g, Bn.studs[s], sedan >= 0 && sedan < 24 ? 1 - sedan / 24 : 0, sedan, s);
    }
    const d = sc.deltagare || [];
    const pos = n => [k.x[n] + k.vx[n] * frac * M.DT, k.y[n] + k.vy[n] * frac * M.DT];
    if (sc.fas === 'anmalan' || sc.fas === 'vila') {
      const platser = M.startplatser(d.length, sc.platsFro || 1);
      d.forEach((x, n) => kula(g, x, platser[n][0], platser[n][1], M.R, null, skala));
    } else if (k) {
      // I mål: i fångsten under upploppet, i ordning från vänster.
      const ordning = M.placeringar(k);
      let iMal = 0;
      for (const n of ordning) {
        if (!k.klar[n] || !d[n]) continue;
        if (iMal < 21) kula(g, d[n], 44 + iMal * 31, Bn.golv - 18, 13.5, null, skala);
        iMal++;
      }
      // Fartstrimmor: en kula som far fram drar en svans i sin egen färg.
      for (let n = 0; n < k.antal; n++) {
        if (k.klar[n] || !d[n]) continue;
        const f = Math.hypot(k.vx[n], k.vy[n]);
        if (f < 380) continue;
        const [x, y] = pos(n), lang = Math.min(95, 14 + (f - 380) * 0.1), ux = k.vx[n] / f, uy = k.vy[n] / f;
        const lg = g.createLinearGradient(x, y, x - ux * lang, y - uy * lang);
        lg.addColorStop(0, d[n].farg + 'aa'); lg.addColorStop(1, d[n].farg + '00');
        g.strokeStyle = lg; g.lineCap = 'round'; g.lineWidth = M.R * 1.5;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - ux * lang, y - uy * lang); g.stroke();
      }
      // Raketer (gåva) och turbo (!turbo) brinner bakom kulan.
      const flamma = (n, langd, bredd, farger) => {
        const f = Math.hypot(k.vx[n], k.vy[n]) || 1, ux = k.vx[n] / f, uy = k.vy[n] / f, [x, y] = pos(n);
        const lang = langd + 12 * Math.sin(hel * 0.9 + n);
        const lg = g.createLinearGradient(x, y, x - ux * lang, y - uy * lang);
        lg.addColorStop(0, farger[0]); lg.addColorStop(0.4, farger[1]); lg.addColorStop(1, farger[2]);
        g.fillStyle = lg; g.beginPath(); g.moveTo(x - uy * bredd, y + ux * bredd); g.lineTo(x - ux * lang, y - uy * lang); g.lineTo(x + uy * bredd, y - ux * bredd); g.closePath(); g.fill();
      };
      for (let n = 0; n < k.antal; n++) {
        if (k.klar[n]) continue;
        if (k.raketTill[n] > hel) flamma(n, 44, 12, ['rgba(255,240,180,0.95)', 'rgba(255,140,40,0.85)', 'rgba(255,60,20,0)']);
        if (k.turboTill && k.turboTill[n] > hel) flamma(n, 38, 11, ['rgba(230,252,255,0.95)', 'rgba(90,210,255,0.85)', 'rgba(40,110,255,0)']);
      }
      // Ledaren på banan får en gyllene ring som pulserar.
      const forst = ordning.find(n => !k.klar[n]);
      if (sc.fas === 'lopp' && forst != null && ordning[0] === forst && d[forst]) {
        const [x, y] = pos(forst), p = 0.5 + 0.5 * Math.sin(ms / 160);
        g.strokeStyle = `rgba(255,194,74,${0.45 + 0.35 * p})`; g.lineWidth = 4; g.beginPath(); g.arc(x, y, M.R + 6 + p * 3, 0, Math.PI * 2); g.stroke();
      }
      // Kulorna, de sista först så att ledarna ligger överst.
      for (let p = ordning.length - 1; p >= 0; p--) {
        const n = ordning[p];
        if (k.klar[n] || !d[n]) continue;
        const [x, y] = pos(n);
        kula(g, d[n], x, y, M.R, k.vinkel[n] + k.vx[n] * frac * M.DT / M.R, skala);
        // En like: en rosa ring som slår ut från kulan.
        const sl = hel - k.likeVid[n];
        if (sl >= 0 && sl < 22) { g.strokeStyle = `rgba(255,111,181,${1 - sl / 22})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, M.R + 3 + sl * 1.1, 0, Math.PI * 2); g.stroke(); }
      }
      // Målgångarna: konfetti vid mållinjen. Vinnaren får en större smäll.
      if (sc.fas === 'lopp') {
        for (let p = 0; p < ordning.length; p++) {
          const n = ordning[p];
          if (!k.klar[n] || (k.stangd && k.malSteg[n] >= k.stangd)) continue;
          const t = (hel - k.malSteg[n]) / M.HZ;
          if (t < 0 || t > 1.4) continue;
          konfetti(g, Bn.mal.x - 6, Bn.mal.yMin + 70, t, p === 0 ? 34 : 12, n + 1, p === 0 ? 720 : 480);
        }
      }
      if (sc.fas === 'lopp') {
        // Etiketterna TURBO och RAKET stiger upp från kulan när knuffen tänds.
        for (let n = 0; n < k.antal; n++) {
          if (k.klar[n] || !d[n]) continue;
          const [x0, y] = pos(n), x = Math.max(80, Math.min(M.B - 80, x0));   // etiketten håller sig inom ramen
          const st = k.turboVid ? hel - k.turboVid[n] : -1, sr = hel - k.raketVid[n];
          const tona = t => t < 70 ? 1 : (110 - t) / 40;
          if (k.turboVid && k.turboVid[n] >= 0 && st >= 0 && st < 110) utrop(g, 'TURBO', x, y - 36 - st * 0.3, 30, C.turbo, tona(st), 1 + 0.3 * Math.max(0, 1 - st / 12));
          else if (sr >= 0 && sr < 110) utrop(g, 'RAKET', x, y - 36 - sr * 0.3, 30, C.raket, tona(sr), 1 + 0.3 * Math.max(0, 1 - sr / 12));
        }
        // Namnskyltar på de tre främsta som är kvar på banan. En skylt som skulle hamna på en annan flyttas uppåt.
        const lagda = [];
        for (let p = 0; p < ordning.length && lagda.length < 3; p++) {
          const n = ordning[p];
          if (k.klar[n] || !d[n]) continue;
          const [x, y] = pos(n);
          lagda.push(namnskylt(g, d[n].namn, x, y, p + 1, lagda));
        }
      }
    }
    // När kameran lämnat fållan åker banan under rubriken och topplistan: en mörk skylt bakom dem tonar fram, så att
    // texten går att läsa och kulorna inte syns igenom den.
    const skylt = sc.fas === 'anmalan' || sc.fas === 'vila' ? 0 : Math.min(1, kam / 160);
    if (skylt > 0) {
      g.setTransform(skala, 0, 0, skalaY, 0, 0);
      const sg = g.createLinearGradient(0, 0, 0, 268);
      sg.addColorStop(0, `rgba(10,13,18,${0.96 * skylt})`); sg.addColorStop(0.82, `rgba(10,13,18,${0.94 * skylt})`); sg.addColorStop(1, 'rgba(10,13,18,0)');
      g.fillStyle = sg; g.fillRect(0, 0, M.B, 268);
    }
    g.restore();
    // Ramen, lamporna, kartan, rubriken och topplistan står still när banan skakar och kameran åker.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(ramBild(pxB, pxH), 0, 0);
    g.setTransform(skala, 0, 0, skalaY, 0, 0);
    lampor(g, sc, ms, skalv);
    karta(g, sc, kam);
    ritaHud(g, sc, skala);
    ritaUtrop(g, sc, skalv);
  }
  // Kartan längs högerkanten: hela banan i liten skala, med rutan kameran visar och en prick per kula. Så ser alla var
  // deras kula är, också när den är utanför bilden.
  const KARTA = { x: 680, b: 14, y0: 270, y1: 1232 };
  function karta(g, sc, kam) {
    const k = sc.k, d = sc.deltagare || [];
    if (!k || sc.fas !== 'lopp') return;
    const Bn = k.bn || M.BANA, { x, b, y0, y1 } = KARTA, s = (y1 - y0) / Bn.H, ky = y => y0 + Math.max(0, Math.min(Bn.H, y)) * s;
    g.fillStyle = 'rgba(6,8,12,0.78)'; rundRekt(g, x - 4, y0 - 6, b + 8, y1 - y0 + 12, 8); g.fill();
    g.fillStyle = 'rgba(244,236,220,0.2)'; rundRekt(g, x - 2, ky(kam), b + 4, VH * s, 4); g.fill();
    g.strokeStyle = 'rgba(244,236,220,0.45)'; g.lineWidth = 1.5; rundRekt(g, x - 2, ky(kam), b + 4, VH * s, 4); g.stroke();
    // Starten: ett grönt streck där fållan står. Målet: en liten rutig flagga längst ner.
    g.fillStyle = '#7ed957'; g.fillRect(x, ky(Bn.fallan.y2) - 1, b, 3);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? '#f4ecdc' : '#151515'; g.fillRect(x + c * 3, ky(Bn.mal.yMin) + r * 3, 3, 3); }
    const ordning = M.placeringar(k), frac = (sc.steg || 0) - Math.floor(sc.steg || 0);
    for (let p = ordning.length - 1; p >= 0; p--) {
      const n = ordning[p];
      if (k.klar[n] || !d[n]) continue;
      const y = ky(k.y[n] + k.vy[n] * frac * M.DT), r = p === 0 ? 5.4 : 3.8;
      if (p === 0) { g.fillStyle = C.guld; g.beginPath(); g.arc(x + b / 2, y, r + 2, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = d[n].farg; g.beginPath(); g.arc(x + b / 2, y, r, 0, Math.PI * 2); g.fill();
    }
  }
  // De stora utropen: nedräkningen, KÖR!, JORDSKALV! och den första målgången.
  function ritaUtrop(g, sc, skalv) {
    const cy = 680;
    if (sc.fas === 'anmalan' && (sc.deltagare || []).length && sc.kvar <= 3000) {
      const sek = Math.ceil(sc.kvar / 1000), del = 1 - ((sc.kvar % 1000) || 1000) / 1000;
      utrop(g, String(sek), M.B / 2, cy, 170, C.guld, 1 - del * 0.6, 1.25 - del * 0.35);
      return;
    }
    if (sc.fas !== 'lopp' || !sc.k) return;
    const msLopp = sc.steg * M.STEG_MS;
    if (msLopp < 1000) utrop(g, 'KÖR!', M.B / 2, cy, 150, '#7ed957', 1 - msLopp / 1000, 0.8 + 0.4 * Math.min(1, msLopp / 250));
    if (skalv != null && skalv < 1.4 * M.HZ) {
      const t = skalv / (1.4 * M.HZ);
      utrop(g, 'JORDSKALV!', M.B / 2, cy, 84, C.skalv, t < 0.75 ? 1 : (1 - t) * 4, 1 + 0.3 * Math.max(0, 1 - skalv / 10), 2.05);
      utrop(g, 'publiken skakade banan', M.B / 2, cy + 64, 28, C.text, t < 0.75 ? 1 : (1 - t) * 4, 1);
    }
    const k = sc.k;
    if (k.vinnarSteg && !(k.stangd && k.vinnarSteg >= k.stangd)) {
      const t = (sc.steg - k.vinnarSteg) / M.HZ;
      if (t >= 0 && t < 2) {
        const v = sc.deltagare[M.malordning(k)[0]];
        utrop(g, 'I MÅL!', M.B / 2, 985, 88, C.guld, t < 1.5 ? 1 : (2 - t) * 2, 1 + 0.3 * Math.max(0, 1 - t * 5), 2);
        if (v) { g.font = `800 30px ${FONT}`; utrop(g, passa(g, v.namn, M.B - 160), M.B / 2, 1043, 30, C.text, t < 1.5 ? 1 : (2 - t) * 2, 1); }
      }
    }
  }
  // Ledarna under loppet: fyra i rad i den tomma startfållan, där inget annat händer när grinden gått upp. Under dem
  // publikens mätare mot nästa jordskalv.
  function topplista(g, sc, skala) {
    const k = sc.k, d = sc.deltagare, i = sc.inst, ordning = M.placeringar(k).slice(0, Math.min(4, k.antal)), x0 = 40, b = (M.B - 80) / 4;
    const matare = i.skalv && k.skalv, y = matare ? 140 : 154, h = matare ? 108 : 92;
    g.fillStyle = C.mork; rundRekt(g, 30, 104, M.B - 60, h, 16); g.fill();
    // Ny ledare: platsen lyser upp i guld en stund.
    const ny = sc.nyLedare != null && sc.nyLedare < 1400 ? 1 - sc.nyLedare / 1400 : 0;
    if (ny > 0) { g.fillStyle = `rgba(255,194,74,${0.28 * ny})`; rundRekt(g, x0 - 4, y - 26, b - 4, 52, 12); g.fill(); }
    g.textBaseline = 'middle';
    ordning.forEach((n, p) => {
      const x = x0 + p * b;
      g.fillStyle = p === 0 ? C.guld : C.dampad; g.font = `900 ${p === 0 ? 30 : 24}px ${FONT}`; g.textAlign = 'left'; g.fillText(String(p + 1), x + 4, y + 1);
      kula(g, d[n], x + 50, y, p === 0 ? 20 : 17, null, skala);
      g.fillStyle = p === 0 ? C.text : 'rgba(244,236,220,0.88)'; g.font = `${p === 0 ? 800 : 600} 21px ${FONT}`;
      g.fillText(passa(g, d[n].namn, b - 80), x + 76, y + 1);
    });
    if (ny > 0) {
      g.font = `900 17px ${FONT}`; const tb = g.measureText('NY LEDARE').width + 20;
      g.fillStyle = C.guld; rundRekt(g, x0, 94, tb, 24, 8); g.fill();
      g.fillStyle = '#1a1206'; g.textAlign = 'left'; g.fillText('NY LEDARE', x0 + 10, 107);
    }
    if (!matare) return;
    const full = Math.min(1, k.matare / M.SKALV_LIKES), vila = k.steg - k.skalvVid < M.SKALV_VILA;
    const mx = 246, mb = M.B - 40 - mx - 96, my = 190;
    g.textAlign = 'left'; g.fillStyle = C.dampad; g.font = `800 17px ${FONT}`; g.fillText('JORDSKALV', 46, my + 1);
    g.fillStyle = 'rgba(255,255,255,0.08)'; rundRekt(g, mx, my - 7, mb, 14, 7); g.fill();
    if (full > 0) { g.fillStyle = full > 0.8 ? C.skalv : '#ffb13b'; rundRekt(g, mx, my - 7, Math.max(14, mb * full), 14, 7); g.fill(); }
    g.textAlign = 'right'; g.fillStyle = vila ? C.skalv : C.text; g.font = `700 17px ${FONT}`;
    g.fillText(vila ? 'skakar!' : Math.min(k.matare, M.SKALV_LIKES) + ' / ' + M.SKALV_LIKES, M.B - 46, my + 1);
  }
  function ritaHud(g, sc, skala) {
    const i = sc.inst, d = sc.deltagare || [], k = sc.k, ms = sc.ms || 0;
    if (sc.fas === 'vila') {
      rubrik(g, i, i.auto ? 'Väntar på första !med' : 'Väntar på start', '', '');
      kort(g, 80, 560, M.B - 160, 186);
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = C.text; g.font = `900 46px ${FONT}`; g.fillText('Skriv !med', M.B / 2, 632);
      g.fillStyle = C.text; g.font = `700 28px ${FONT}`; g.fillText('i chatten', M.B / 2, 672);
      g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`; g.fillText(i.auto ? 'så startar nästa lopp, och du får en kula' : 'när streamern öppnar anmälan', M.B / 2, 714);
      if (sc.senaste) { g.font = `600 19px ${FONT}`; g.fillText(passa(g, 'Förra vinnaren: ' + sc.senaste.namn, M.B - 200), M.B / 2, 736); }
      return;
    }
    const L = sc.cupLangd || 1, heat = sc.heat || 1, omgang = sc.omgang || 'Loppet', Bn = banaAv(sc);
    if (sc.fas === 'anmalan') {
      if (heat > 1) {
        // Nästa omgång: de som gick vidare står i fållan på den nya banan. Ingen ny kan ansluta.
        rubrik(g, i, sc.stanger ? 'Grinden går upp' : omgang + ' på ' + Bn.namn, tid(sc.kvar + 999), d.length + ' kulor kvar', true);
        if (sc.kvar > 3000) {
          kort(g, 70, 540, M.B - 140, 196);
          g.textAlign = 'center'; g.textBaseline = 'alphabetic';
          g.fillStyle = C.guld; g.font = `900 64px ${FONT}`; g.fillText(omgang.toLocaleUpperCase('sv-SE'), M.B / 2, 620);
          g.fillStyle = C.text; g.font = `800 26px ${FONT}`; g.fillText(passa(g, d.map(x => x.namn).join(' · '), M.B - 200), M.B / 2, 664);
          g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`; g.fillText(heat >= L ? Bn.namn + ' · vinnaren är mästare' : Bn.namn + ' · svårare · topp 2 till finalen', M.B / 2, 702);
        }
        return;
      }
      rubrik(g, i, sc.stanger ? 'Anmälan stänger' : 'Skriv !med i chatten för att vara med', tid(sc.kvar + 999), d.length + ' av ' + M.MAX_KULOR + ' med', true);
      // Uppmaningen står stort mitt på banan hela anmälan (rubrikens rad är för liten på en telefon), utom de sista
      // tre sekunderna, då nedräkningen tar platsen.
      if (!d.length || sc.kvar > 3000) {
        const plan = i.lopp >= 3 ? 'tre banor · topp 3 till semifinalen' : i.lopp === 2 ? 'två banor · topp 2 till finalen' : '';
        kort(g, 80, 560, M.B - 160, 150);
        g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        g.fillStyle = C.text; g.font = `900 46px ${FONT}`; g.fillText('Skriv !med', M.B / 2, 630);
        g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`; g.fillText(plan || (d.length ? d.length + (d.length === 1 ? ' kula' : ' kulor') + ' i fållan · en per tittare' : 'en kula per tittare, med din profilbild'), M.B / 2, 672);
      }
      return;
    }
    if (sc.fas === 'lopp') {
      // Underraden växlar mellan antalet och hur tittarna kan påverka loppet, så att reglerna syns i bild.
      // I en turnering står omgången alltid först, så att den som kommer in mitt i loppet ser vad det gäller.
      const rader = [k.antal + (k.antal === 1 ? ' kula' : ' kulor')];
      if (L > 1 && heat < L) rader.push(heat + 1 >= L ? 'topp 2 till finalen' : 'topp 3 till semifinalen');
      if (L > 1 && heat >= L) rader.push('vinnaren är mästare');
      if (i.turbo) rader.push(L > 1 ? 'har du en kula? skriv !turbo' : 'Har du en kula? Skriv !turbo en gång');
      if (i.skalv) rader.push(L > 1 ? 'likes ger jordskalv' : 'Likes fyller mätaren till ett jordskalv');
      const rad = rader[Math.floor(ms / 3500) % rader.length];
      rubrik(g, i, L > 1 ? omgang.toLocaleUpperCase('sv-SE') + ' · ' + rad : rad, tid(sc.steg * M.STEG_MS), k.klara ? 'i mål ' + k.klara + ' av ' + k.antal : delen(k));
      topplista(g, sc, skala);
      return;
    }
    const ordning = M.malordning(k), vinnare = d[ordning[0]];
    // I en omgång före finalen går de första vidare: deras rader lyser grönt.
    const vidareN = L > 1 && heat < L ? (heat + 1 >= L ? 2 : 3) : 0;
    if (sc.fas === 'mal') {
      const rad = k.stangd ? 'tiden är ute, resten efter hur långt de kom' : 'alla i mål';
      rubrik(g, i, L > 1 ? omgang + ' · ' + rad : rad[0].toUpperCase() + rad.slice(1), '', '');
      const rader = Math.min(8, ordning.length), h = 88 + rader * 46, y0 = 330;
      kort(g, 70, y0, M.B - 140, h);
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = C.dampad; g.font = `800 17px ${FONT}`; g.fillText('RESULTAT', 100, y0 + 36);
      if (vidareN) { g.textAlign = 'right'; g.fillStyle = C.vidare; g.fillText('TOPP ' + vidareN + ' VIDARE', M.B - 100, y0 + 36); }
      for (let p = 0; p < rader; p++) {
        const n = ordning[p], ry = y0 + 80 + p * 46, synlig = Math.min(1, Math.max(0, (sc.efter - p * 180) / 300));
        if (synlig <= 0) continue;
        g.globalAlpha = synlig;
        if (p < vidareN) { g.fillStyle = 'rgba(126,217,87,0.11)'; rundRekt(g, 86, ry - 21, M.B - 172, 42, 10); g.fill(); g.fillStyle = C.vidare; rundRekt(g, 86, ry - 21, 5, 42, 2); g.fill(); }
        else if (p === 0) { g.fillStyle = 'rgba(255,194,74,0.12)'; rundRekt(g, 86, ry - 21, M.B - 172, 42, 10); g.fill(); }
        g.fillStyle = p === 0 ? C.guld : C.text; g.font = `900 26px ${FONT}`; g.textAlign = 'right'; g.fillText(String(p + 1), 130, ry);
        kula(g, d[n], 162, ry, 17, null, skala);
        g.textAlign = 'left'; g.fillStyle = C.text; g.font = `${p === 0 ? 800 : 600} 25px ${FONT}`; g.fillText(passa(g, d[n].namn, 300), 192, ry);
        g.textAlign = 'right'; g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`; g.fillText(tidDec(k.malSteg[n] * M.STEG_MS), M.B - 100, ry);
        g.globalAlpha = 1;
      }
      return;
    }
    if (sc.fas === 'vidare' && sc.vidare) return ritaVidare(g, sc, skala);
    if (sc.fas === 'vinnare' && vinnare) {
      if (L > 1) return ritaVinnare(g, sc, skala, vinnare, 'MÄSTARE', 'vann finalen på ' + tidDec(k.malSteg[ordning[0]] * M.STEG_MS) + ' · bäst av ' + (sc.falt || k.antal) + ' kulor', 'Mästare');
      return ritaVinnare(g, sc, skala, vinnare, 'VINNARE', 'i mål på ' + tidDec(k.malSteg[ordning[0]] * M.STEG_MS) + ' av ' + k.antal + (k.antal === 1 ? ' kula' : ' kulor'), 'Vinnare');
    }
    // Paus: nästa anmälan om …, och vinnaren kvar i rubriken.
    const namn = vinnare ? (L > 1 ? 'Mästare: ' : 'Vinnare: ') + vinnare.namn : 'Klart';
    rubrik(g, i, namn, i.auto ? tid(sc.kvar + 999) : '', i.auto ? 'till nästa anmälan' : '!kulrace startar nytt');
  }
  // Vilka som gick vidare: stora kulor med namn, en i taget, och hur många som är ute. Nästa bana står under.
  function ritaVidare(g, sc, skala) {
    const v = sc.vidare, i = sc.inst, till = v.till === 'Final' ? 'finalen' : 'semifinalen';
    rubrik(g, i, 'Till ' + till + ' på ' + v.bana, tid(sc.kvar + 999), 'till nästa lopp');
    const n = v.kulor.length, h = 126 + n * 104, y0 = 340;
    kort(g, 70, y0, M.B - 140, h);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = C.vidare; g.font = `900 22px ${FONT}`; g.fillText('VIDARE TILL ' + till.toLocaleUpperCase('sv-SE'), M.B / 2, y0 + 52);
    v.kulor.forEach((x, p) => {
      const cy = y0 + 118 + p * 104, in_ = Math.min(1, Math.max(0, (sc.efter - 200 - p * 380) / 360)), e = 1 - Math.pow(1 - in_, 3);
      if (in_ <= 0) return;
      g.globalAlpha = e;
      const dx = (1 - e) * 60;
      g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = p === 0 ? C.guld : C.text; g.font = `900 34px ${FONT}`; g.fillText(String(p + 1), 140 + dx, cy);
      g.strokeStyle = p === 0 ? C.guld : 'rgba(244,236,220,0.35)'; g.lineWidth = 3; g.beginPath(); g.arc(196 + dx, cy, 38, 0, Math.PI * 2); g.stroke();
      kula(g, x, 196 + dx, cy, 34, null, skala);
      g.textAlign = 'left'; g.fillStyle = C.text; g.font = `800 34px ${FONT}`; g.fillText(passa(g, x.namn, M.B - 360), 250 + dx, cy);
      g.globalAlpha = 1;
    });
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`;
    g.fillText(v.ute ? v.ute + (v.ute === 1 ? ' kula är ute' : ' kulor är ute') : 'alla gick vidare', M.B / 2, y0 + h - 30);
  }
  function ritaVinnare(g, sc, skala, vinnare, titel, underrad, rubriken) {
    const i = sc.inst;
    rubrik(g, i, rubriken, '', '');
    {
      const in_ = Math.min(1, sc.efter / 450), e = 1 - Math.pow(1 - in_, 3), cy = 560, kx = M.B / 2, ky = cy - 40;
      // Konfettin faller bakom kortet, så att namnet alltid går att läsa.
      regn(g, sc.efter, 46, Math.min(1, sc.efter / 300) * (sc.efter > VINNARE_MS - 800 ? (VINNARE_MS - sc.efter) / 800 : 1));
      g.globalAlpha = e;
      kort(g, 60, 330, M.B - 120, 470);
      // Strålar bakom vinnaren, som vrider sig långsamt.
      g.save(); rundRekt(g, 62, 332, M.B - 124, 466, 20); g.clip();
      const v0 = sc.efter / 2600;
      for (let s = 0; s < 14; s++) {
        const v = v0 + s * Math.PI * 2 / 14, rg = g.createRadialGradient(kx, ky, 40, kx, ky, 330);
        rg.addColorStop(0, 'rgba(255,194,74,0.22)'); rg.addColorStop(1, 'rgba(255,194,74,0)');
        g.fillStyle = rg; g.beginPath(); g.moveTo(kx, ky); g.arc(kx, ky, 330, v, v + 0.13); g.closePath(); g.fill();
      }
      g.restore();
      g.globalAlpha = e;
      const r = 100 * (0.85 + 0.15 * e);
      g.strokeStyle = C.guld; g.lineWidth = 6; g.beginPath(); g.arc(kx, ky, r + 12, 0, Math.PI * 2); g.stroke();
      kula(g, vinnare, kx, ky, r, null, skala);
      krona(g, kx, ky - r - 30, 1 + 0.06 * Math.sin(sc.efter / 220));
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = C.guld; g.font = `900 24px ${FONT}`; g.fillText(titel, M.B / 2, cy + 112);
      g.fillStyle = C.text; g.font = `900 46px ${FONT}`; g.fillText(passa(g, vinnare.namn, M.B - 180), M.B / 2, cy + 164);
      g.fillStyle = C.dampad; g.font = `600 22px ${FONT}`; g.fillText(underrad, M.B / 2, cy + 204);
      g.globalAlpha = 1;
    }
  }
  // Kronan över vinnaren: tre uddar med kulor i spetsarna.
  function krona(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.moveTo(-44, 26); g.lineTo(-48, -14); g.lineTo(-20, 6); g.lineTo(0, -26); g.lineTo(20, 6); g.lineTo(48, -14); g.lineTo(44, 26); g.closePath(); g.translate(2, 4); g.fill(); g.translate(-2, -4);
    const kg = g.createLinearGradient(0, -26, 0, 26); kg.addColorStop(0, '#ffe39a'); kg.addColorStop(1, '#d98e12');
    g.fillStyle = kg; g.beginPath(); g.moveTo(-44, 26); g.lineTo(-48, -14); g.lineTo(-20, 6); g.lineTo(0, -26); g.lineTo(20, 6); g.lineTo(48, -14); g.lineTo(44, 26); g.closePath(); g.fill();
    g.fillStyle = '#fff4cf'; for (const [px, py] of [[-48, -14], [0, -26], [48, -14]]) { g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#b8261d'; g.beginPath(); g.arc(0, 12, 6, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // Förhandsbilden: sexton kulor mitt i ett lopp, alltid samma bild (katalogen och pixelvakten).
  const DEMO_NAMN = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Liam', 'Saga', 'Hugo', 'Wilma', 'Leo', 'Freja', 'Oscar', 'Alice', 'Lucas', 'Selma', 'Adam'];
  let DEMO = null;
  function demo() {
    if (DEMO) return DEMO;
    const deltagare = DEMO_NAMN.map((n, i) => ({ id: 'demo-' + i, nyck: ['demo-' + i], namn: n, bild: '', farg: PALETT[i % PALETT.length] }));
    // Förhandsbilden visar också det tittarna kan göra: en kula med turbo och publikens mätare på väg mot ett skalv.
    const slut = Math.round(8.6 * M.HZ), handelser = [{ s: slut - 30, k: 2, t: 't', n: 1 }];
    for (let j = 0; j < 8; j++) handelser.push({ s: 200 + j * 60, k: -1, t: 'p', n: 10 });
    const k = M.skapaKorning({ fro: M.fro('kulrace-demo'), platsFro: M.fro('kulrace-demo-plats'), antal: deltagare.length, handelser });
    M.stega(k, slut);
    DEMO = { fas: 'lopp', k, steg: k.steg, deltagare };
    return DEMO;
  }

  // ---------- bildruteslingan ----------
  let STILLA = false, obsSynlig = true, raf = 0, senast = 0, tomma = 0;
  try { window.addEventListener('obsSourceVisibleChanged', e => { obsSynlig = !!(e && e.detail && e.detail.visible); if (obsSynlig) starta(); }); } catch (_) {}
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) starta(); }); } catch (_) {}
  // Det scenen behöver veta om turneringen: omgång, längd, namn, bana och startfältets storlek.
  function scenLage(s) {
    return { deltagare: s.deltagare, platsFro: M.platsFro(s.t0), senaste: s.senaste, heat: s.heat || 1, cupLangd: s.t0 ? langd(s) : 1, omgang: omgangNamn(s), bana: M.BANOR[banaFor(s)], falt: s.resultat.length ? s.resultat[0].length : s.deltagare.length };
  }
  function scenFor(canvas, nu) {
    const w = hitta(canvas.dataset.kr);
    if (!w || STILLA) return Object.assign({ inst: inst(w || {}), stilla: true }, demo());
    return scen(w, nu);
  }
  function scen(w, nu) {
    const s = lage(w), f = fas(w, nu), i = inst(w);
    return Object.assign(scenLage(s), { inst: i, tomgang: Math.floor(nu / M.STEG_MS) % 1e7, ms: nu % 1e9 }, f, f.fas === 'vidare' ? { vidare: vidare(s, f.k) } : null);
  }
  function ritaDuk(canvas, nu, alltid) {
    const rekt = canvas.getBoundingClientRect();
    if (!rekt.width || !rekt.height) return false;
    if (!alltid && (rekt.bottom < 0 || rekt.right < 0 || rekt.top > (window.innerHeight || 1e5) || rekt.left > (window.innerWidth || 1e5))) return true;
    const dpr = Math.min(3, window.devicePixelRatio || 1), pxB = Math.round(rekt.width * dpr), pxH = Math.round(rekt.height * dpr);
    if (canvas.width !== pxB || canvas.height !== pxH) { canvas.width = pxB; canvas.height = pxH; canvas.__kr = 0; }
    const sc = scenFor(canvas, nu);
    if (sc.stilla && canvas.__kr === 'stilla') return true;   // en stillbild ritas en gång
    // Ny ledare: duken minns vem som ledde, och ett byte lyser upp topplistan. Bara ritningen — loppet påverkas inte.
    // De första tre sekunderna ur fållan räknas inte (då byter ledaren hela tiden), och högst ett blink per 2,5 s.
    if (sc.fas === 'lopp' && sc.k && !sc.stilla) {
      const ledare = M.placeringar(sc.k)[0];
      if (canvas.__ledare != null && ledare !== canvas.__ledare && sc.steg > 3 * M.HZ && !(nu - (canvas.__byttVid || 0) < 2500)) canvas.__byttVid = nu;
      canvas.__ledare = ledare;
      if (canvas.__byttVid) sc.nyLedare = nu - canvas.__byttVid;
    } else canvas.__ledare = null;
    // Kameran åker mjukt mot sitt mål. Duken minns var den stod; en ny anmälan börjar alltid högst upp.
    if (!sc.stilla) {
      const mal = kameraMal(sc), dt = Math.max(0, Math.min(0.25, (nu - (canvas.__kamVid || nu)) / 1000));
      canvas.__kam = canvas.__kam == null || sc.fas === 'anmalan' || sc.fas === 'vila' ? mal : canvas.__kam + (mal - canvas.__kam) * (1 - Math.exp(-dt * 3.2));
      canvas.__kamVid = nu;
      sc.kamera = canvas.__kam;
    }
    const g = canvas.getContext('2d');
    if (!g) return false;
    ritaScen(g, pxB, pxH, sc);
    canvas.__kr = sc.stilla ? 'stilla' : 1;
    return true;
  }
  // Katalogens miniatyr ligger i en shadow root (overlay-preview.js), dit document.querySelectorAll inte når — den
  // stod därför tom i galleriet (David 2026-12-09). Den ritas som stillbild (demo()) en gång när den dykt upp, som
  // Dragkampens.
  function ritaMiniatyrer() {
    try {
      for (const t of document.querySelectorAll('.owg-thumb')) {
        const rot = t.shadowRoot || t;
        for (const c of rot.querySelectorAll('canvas.kr-duk')) if (c.__kr !== 'stilla' && !hitta(c.dataset.kr)) { try { ritaDuk(c, 0, true); } catch (_) {} }
      }
    } catch (_) {}
  }
  function bildruta(ts) {
    raf = 0;
    if ((typeof document !== 'undefined' && document.hidden) || !obsSynlig) return;
    const dukar = document.querySelectorAll('canvas.kr-duk');
    if (!dukar.length) { if (++tomma > 120) return; raf = requestAnimationFrame(bildruta); return; }
    tomma = 0;
    raf = requestAnimationFrame(bildruta);
    // I vila och efter loppet räcker 30 bilder i sekunden: bara kvarnarna rör sig.
    const nu = Date.now();
    let lugnt = true;
    for (const c of dukar) { const w = hitta(c.dataset.kr); if (w) { const s = lage(w); if (s.t0 && (nu < s.t1 || !KORNING.get(String(w.id)) || !KORNING.get(String(w.id)).slut)) lugnt = false; } }
    if (lugnt && ts - senast < 30) return;
    senast = ts;
    for (const c of dukar) { try { ritaDuk(c, nu); } catch (e) { if (!c.__krFel) { c.__krFel = 1; console.error('[Kulrace]', e); } } }
  }
  function starta() { if (!raf && typeof requestAnimationFrame === 'function') { tomma = 0; raf = requestAnimationFrame(bildruta); } }

  // ---------- render ----------
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const skala = klamp(w.widgetScale, 0.1, 5, 1) * (klamp(w.width, 160, 1080, BAS_BREDD) / BAS_BREDD);
    // En dold widget finns kvar i lagret men ritas aldrig: ingen duk, ingen bildruta.
    const dold = !!w.hidden;
    starta();
    // Inte i lagret: en förhandsbild (katalogens miniatyr). Den hamnar i sidan strax efter att den här strängen byggts,
    // och får sin storlek först när den lagts ut — därför några försök.
    if (!dold && !hitta(w.id) && typeof setTimeout === 'function') for (const ms of [0, 200, 900]) setTimeout(ritaMiniatyrer, ms);
    return `<div class="widget vyra-kulrace${valt ? ' selected' : ''}${dold ? ' widget-hidden' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${spelLager(w, dold)}${dold ? ';display:none' : ''}">`
      + (dold ? '' : `<canvas class="kr-duk" data-kr="${esc(w.id)}" width="${BAS_BREDD}" height="${Math.round(BAS_HOJD)}" role="img" aria-label="Kulrace"></canvas>`)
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
  const TEST_NAMN = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Liam', 'Saga', 'Hugo', 'Wilma', 'Leo', 'Freja', 'Oscar', 'Alice', 'Lucas', 'Selma', 'Adam', 'Ines', 'Vide', 'Stella', 'Melvin'];
  const TESTER = new Map();
  function stoppaTest(w) { const t = TESTER.get(String(w.id)); if (t) { t.forEach(clearTimeout); TESTER.delete(String(w.id)); } }
  // En hel turnering: tjugo testtittare anmäler sig, likar, kör !turbo och en skickar en gåva i första omgången.
  // Sedan går de bästa vidare som i en riktig sändning, med kortare paus mellan omgångarna.
  function testa(w) {
    stoppaTest(w);
    const s = lage(w), nu = Date.now(), tider = [];
    Object.assign(s, tomt(), { test: true, senaste: s.senaste });
    oppna(w, s, nu);
    s.t1 = nu + 6500;
    const skicka = (ms, e) => tider.push(setTimeout(() => { try { hantera(w, Object.assign({ at: Date.now() }, e), Date.now()); } catch (_) {} }, ms));
    TEST_NAMN.forEach((n, i) => skicka(250 + i * 240, { type: 'chat', userId: 'test-' + i, username: 'test' + i, nickname: n, comment: '!med' }));
    const r = M.slump(M.fro('kulrace-test#' + nu));
    for (let t = 0; t < 26; t++) { const i = Math.floor(r() * TEST_NAMN.length); skicka(7200 + t * 650, { type: 'like', userId: 'test-' + i, username: 'test' + i, count: 5 }); }
    // Publiken utan kula likar också, och fyller mätaren till ett jordskalv mitt i loppet.
    for (let t = 0; t < 14; t++) skicka(7600 + t * 420, { type: 'like', userId: 'publik-' + (t % 5), username: 'publik' + (t % 5), count: 8 });
    for (const [ms, i] of [[8200, 7], [9400, 12], [10600, 1], [13000, 17]]) skicka(ms, { type: 'chat', userId: 'test-' + i, username: 'test' + i, nickname: TEST_NAMN[i], comment: '!turbo' });
    skicka(11500, { type: 'gift', userId: 'test-3', username: 'test3', giftName: 'Rose' });
    TESTER.set(String(w.id), tider);
    starta();
  }
  function starta_(w) {
    stoppaTest(w);
    const s = lage(w), f = fas(w, Date.now());
    if (s.test) { Object.assign(s, tomt()); KORNING.delete(String(w.id)); }
    if (!s.test && f.fas === 'anmalan' && s.deltagare.length) { s.t1 = Date.now(); spara(w, true); return 'startad'; }
    if (f.fas === 'lopp') return null;
    if (!s.test && (f.fas === 'vidare' || f.fas === 'mal' && s.heat < langd(s)) && nyttHeat(w, s, Date.now())) { spara(w, true); starta(); return 'nasta'; }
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
    return `<h3>KULRACE</h3><div class="template-badge">CHATTEN SKRIVER !MED · LIVE</div><div hidden><input id="pt" value="Kulrace"><input id="pv" value=""></div>`
      // Panelramen (vyra-paket-panel.js) flyttar blocken och raderna till sina sektioner med id:t; .pk-under syns bara i ramen.
      + `<div class="property-group kr-hjalp"><h4>SÅ FUNKAR DET</h4><div id="krBlockHjalp" class="kr-hjalp"><small class="pk-under">Så funkar det</small><ol>`
      + `<li>Du eller en moderator skriver <b>!kulrace</b> i chatten. Då öppnar anmälan och nedräkningen börjar.</li>`
      + `<li>Tittarna skriver <b>!med</b> och får varsin kula med sin profilbild. En kula per tittare, högst ${M.MAX_KULOR}.</li>`
      + `<li>När tiden är slut går grinden upp. Skriv <b>!kulrace</b> igen under anmälan för att starta direkt.</li>`
      + `<li>Banan är lång: tratt, delning, hopp, sicksack, plinko, en andra kvarn, snurrgatan och upploppet. Kameran följer ledaren nedåt, och kartan vid kanten visar var varje kula är. Ett lopp tar ungefär en minut.</li>`
      + `<li>Den som likar under loppet får en liten fartknuff, och en gåva ger en raketknuff. Ingen behöver skicka gåvor för att vara med.</li>`
      + `<li>Den som har en kula kan skriva <b>!turbo</b> en gång per lopp och får en kraftig knuff.</li>`
      + `<li>Alla likes under loppet, även från dem utan kula, fyller publikens mätare. Full mätare (${M.SKALV_LIKES} likes) ger ett <b>jordskalv</b> som skakar om alla kulor.</li>`
      + `<li>Det är en <b>utslagsturnering</b> på tre banor. Omgång 1 körs på Bana 1 med alla. De tre första går vidare till <b>semifinalen</b> på Trappbanan, som är svårare.</li>`
      + `<li>De två första i semifinalen möts i <b>finalen</b> på Finalbanan, och finalens vinnare är mästare. Efter omgång 1 kan ingen ny ansluta.</li>`
      + `<li>Med tre kulor blir det omgång 1 och final, med en eller två kulor ett enda lopp.</li>`
      + `</ol></div></div>`
      + `<div class="property-group"><h4>ANMÄLAN</h4><div id="krBlockAnmalan"><small class="pk-under">Anmälan</small>`
      + `<label>Anmälningstid (sekunder)<input id="krAnmalan" type="number" min="10" max="120" value="${i.anmalan / 1000}"></label>`
      + `<label>Omgångar<input id="krLopp" type="number" min="1" max="3" value="${i.lopp}"></label>`
      + `<label>Paus efter turneringen (sekunder)<input id="krPaus" type="number" min="5" max="120" value="${i.paus / 1000}"></label>`
      + kryss('krAuto', i.auto, 'Tittarna startar själva')
      + `<small>En hel turnering tar ungefär fyra minuter. 3 ger omgång 1, semifinal och final, 2 ger omgång 1 och final, 1 ger ett enda lopp. Mellan omgångarna startar nästa av sig själv. Påslaget öppnar den första !med anmälan, och en ny turnering öppnar av sig själv efter pausen. Avslaget öppnar bara !kulrace från dig eller en moderator.</small></div></div>`
      + `<div class="property-group"><h4>KNUFFAR</h4><div id="krBlockKnuffar"><small class="pk-under">Knuffar</small>`
      + kryss('krLikes', i.likes, 'Likes ger en liten fartknuff') + kryss('krGavor', i.gavor, 'Gåvor ger en raketknuff')
      + kryss('krTurbo', i.turbo, '!turbo ger en knuff, en gång per lopp') + kryss('krSkalv', i.skalv, 'Likes fyller mätaren till ett jordskalv')
      + `<small>Gäller bara den som redan har en kula. Alla som skriver !med är med – en gåva är aldrig ett krav.</small></div></div>`
      + `<div class="property-group"><h4>TEXT</h4><label>Rubrik<input id="krRubrik" maxlength="20" value="${esc(i.rubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="krBlockTesta"><small class="pk-under">Testa här i studion</small><button type="button" id="krTesta">▶ Testa en turnering</button> <button type="button" id="krStarta">Öppna anmälan</button> <button type="button" id="krNoll">Nollställ</button><small>Testet är en hel turnering: 20 testtittare anmäler sig, likar, kör !turbo och skickar en gåva, och publiken fyller mätaren till ett jordskalv. De bästa går vidare till semifinalen och finalen. Bara här i studion – i OBS styrs loppet av chatten.</small></div></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${klamp(w.width, 160, 1080, BAS_BREDD)}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`
      + `<button class="delete" id="del">Ta bort</button>`;
  };

  // ---------- katalogen ----------
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-kr-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'kr-katalog';
    sek.innerHTML = '<h4>KULRACE</h4>';
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.krSkapa = '1'; b.dataset.catalogKey = 'catalog:vyrapaket:kulrace';
    b.innerHTML = '<span><b>Kulrace</b><small>Chatten skriver !med och tävlar med sina profilbilder nedför banan</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create('catalog:vyrapaket:kulrace');
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save(); ritaOm();
      if (typeof toast === 'function') toast('Kulrace tillagd · se Så funkar det i panelen');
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
    if ((el = q('#krAnmalan'))) el.onchange = e => satt('krAnmalan', klamp(Math.round(+e.target.value), 10, 120, 30));
    if ((el = q('#krLopp'))) el.onchange = e => satt('krLopp', klamp(Math.round(+e.target.value), 1, 3, 3));
    if ((el = q('#krPaus'))) el.onchange = e => satt('krPaus', klamp(Math.round(+e.target.value), 5, 120, 12));
    if ((el = q('#krAuto'))) el.onchange = e => satt('krAuto', !!e.target.checked);
    if ((el = q('#krLikes'))) el.onchange = e => satt('krLikes', !!e.target.checked);
    if ((el = q('#krGavor'))) el.onchange = e => satt('krGavor', !!e.target.checked);
    if ((el = q('#krTurbo'))) el.onchange = e => satt('krTurbo', !!e.target.checked);
    if ((el = q('#krSkalv'))) el.onchange = e => satt('krSkalv', !!e.target.checked);
    if ((el = q('#krRubrik'))) el.onchange = e => satt('krRubrik', String(e.target.value || '').slice(0, 20));
    if ((el = q('#krTesta'))) el.onclick = () => testa(w);
    if ((el = q('#krStarta'))) el.onclick = () => { if (!starta_(w) && typeof toast === 'function') toast('Ett lopp pågår redan'); };
    if ((el = q('#krNoll'))) el.onclick = () => nollstall(w);
  };

  // Stillbild för pixelvakten och katalogen: sexton kulor mitt i loppet, ritas en gång och står still.
  function stilla() {
    STILLA = true;
    const dukar = document.querySelectorAll('canvas.kr-duk');
    dukar.forEach(c => { c.__kr = 0; try { ritaDuk(c, 0); } catch (_) {} });
    return document.querySelectorAll('.vyra-kulrace').length;
  }

  window.VyraKulrace = Object.freeze({ typ: TYP, inst, lage, fas, hantera, testa, starta: starta_, nollstall, stilla, ritaScen, kameraMal, demo, scen, vidare, langd, banaFor, MAL_MS, VINNARE_MS, STANG_MS, VIDARE_MS, PRESENTATION_MS, _lage: LAGE, _korning: KORNING });
  starta();
})();
