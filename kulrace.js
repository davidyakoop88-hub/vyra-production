// kulrace.js — KULRACE (David 2026-12-08). En egen widgettyp, templateMarbleRace: tittarna skriver !med i TikTok-chatten
// och får varsin kula med sin profilbild. Kulorna tävlar nedför en bana med tratt, kvarnar, studsplattor, en delning
// (snabb och riskabel eller säker och lång), ett hopp och ett upplopp. Först i mål vinner. Inga priser.
//
// REGLERNA OCH FYSIKEN LIGGER I kulrace-modell.js (utan DOM, provas med node:test). Den här filen håller läget per
// widget, tar emot chatten, ritar på en canvas och bygger panelen och katalogkortet.
//
// GRATIS ANMÄLAN. Alla som skriver !med är med, en kula per tittare, högst 50. En like ger den som likar en liten
// fartknuff och en gåva en raketknuff — bara för den som redan har en kula. En gåva får aldrig vara ett villkor för att
// delta: det kan bryta mot TikToks LIVE-regler (se quiz.js). Inga ljud (Davids regel 2026-12-02).
//
// FASERNA: vila → anmälan (nedräkning) → lopp → mål (placeringarna) → vinnaren → paus → ny anmälan. Streamern eller en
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
  const MAL_MS = 4500, VINNARE_MS = 7000, STANG_MS = 1000;
  const BAS_BREDD = 300, BAS_HOJD = BAS_BREDD * M.H / M.B;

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
    rubrik: String(w && w.krRubrik != null ? w.krRubrik : 'KULRACE').slice(0, 20),
  });
  // Kulornas färger: varma och klara, och ingen av dem nära tavlans mörka botten.
  const PALETT = ['#ff5d5d', '#ffb13b', '#ffd84a', '#7ed957', '#2ec4b6', '#3fa7ff', '#6f86ff', '#c77dff', '#ff6fb5', '#ff8a3d', '#a8e063', '#5ce1e6'];
  const fargFor = id => PALETT[M.fro('farg#' + id) % PALETT.length];
  const namnAv = e => String((e && (e.nickname || e.displayName || e.username || e.uniqueId)) || 'Tittare').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || 'Tittare';

  // ---------- läget per widget ----------
  // { t0: anmälan öppnade, t1: loppet startar, deltagare: [{ id, nyck, namn, bild, farg }], handelser: [{ s, k, t, n }],
  //   senaste: { namn, bild, farg, ms, antal } | null, test }
  const LAGE = new Map(), KORNING = new Map();
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  const tomt = () => ({ t0: 0, t1: 0, deltagare: [], handelser: [], senaste: null, test: false });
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
          s.handelser = (Array.isArray(sp.handelser) ? sp.handelser : []).filter(h => h && Number.isInteger(h.s) && Number.isInteger(h.k) && h.k < s.deltagare.length).slice(0, 5000);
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
    const gor = () => { sparTimer = 0; for (const x of sparaKo) { const l = LAGE.get(String(x.id)); if (!l || l.test) continue; try { localStorage.setItem(LAGRING + x.id, JSON.stringify({ t0: l.t0, t1: l.t1, deltagare: l.deltagare, handelser: l.handelser, senaste: l.senaste })); } catch (_) {} } sparaKo.clear(); };
    if (direkt) { clearTimeout(sparTimer); gor(); } else if (!sparTimer) sparTimer = setTimeout(gor, 1000);
  }
  // Körningen byggs när loppet startat och hålls i minnet. Den byggs om om anmälningarna ändrats (en sen !med).
  function korning(w, s) {
    const id = String(w.id), nyckel = s.t0 + '|' + s.deltagare.length;
    let k = KORNING.get(id);
    if (!k || k.__nyckel !== nyckel) {
      k = M.skapaKorning({ fro: M.loppFro(s.t0, s.deltagare), platsFro: M.platsFro(s.t0), antal: s.deltagare.length, handelser: s.handelser });
      k.__nyckel = nyckel;
      KORNING.set(id, k);
    }
    return k;
  }
  // Ett avslutat lopp lämnar sin vinnare kvar till nästa vila ("Förra vinnaren").
  function arkivera(w, s) {
    const k = s.t0 && s.deltagare.length ? KORNING.get(String(w.id)) : null;
    if (!k || !k.slut) return;
    const n = M.malordning(k)[0], v = s.deltagare[n];
    if (v) s.senaste = { namn: v.namn, bild: v.bild, farg: v.farg, ms: Math.round(k.malSteg[n] * M.STEG_MS), antal: s.deltagare.length };
  }
  function oppna(w, s, at) {
    const i = inst(w);
    arkivera(w, s);
    s.t0 = at; s.t1 = at + i.anmalan; s.deltagare = []; s.handelser = [];
    KORNING.delete(String(w.id));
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
      const slutAt = s.t1 + k.slut * M.STEG_MS, nasta = slutAt + MAL_MS + VINNARE_MS + inst(w).paus;
      if (nu < nasta) return;
      arkivera(w, s);
      s.test = false;   // efter ett test i studion är nästa omgång en riktig
      if (inst(w).auto) oppna(w, s, nasta); else { s.t0 = 0; s.t1 = 0; s.deltagare = []; s.handelser = []; KORNING.delete(String(w.id)); }
      spara(w);
    }
  }
  // Var i tidslinjen är vi? { fas: 'vila'|'anmalan'|'lopp'|'mal'|'vinnare'|'paus', ... }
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
      oppna(w, s, at); spara(w, true); return 'oppnad';
    }
    if (t.med) {
      if (f.fas === 'vila') { if (!i.auto) return null; oppna(w, s, at); }
      else if (f.fas !== 'anmalan') return null;
      if (at > s.t1 - STANG_MS && s.deltagare.length) return 'stangd';
      const nyck = M.nycklar(e);
      if (!nyck.length) return null;
      if (hittaDeltagare(s, nyck) >= 0) return 'redan';
      if (s.deltagare.length >= M.MAX_KULOR) return 'fullt';
      s.deltagare.push({ id: nyck[0], nyck, namn: namnAv(e), bild: kortBild(e.profileImage || e.avatarUrl || e.profilePictureUrl), farg: fargFor(nyck[0]) });
      KORNING.delete(String(w.id));
      spara(w, true);
      return 'med';
    }
    if ((t.like && i.likes) || (t.gava && i.gavor)) {
      if (f.fas !== 'lopp') return null;
      const k = korning(w, s), idx = hittaDeltagare(s, M.nycklar(e));
      if (idx < 0) return null;
      const h = { s: M.stegFor(s.t1, at), k: idx, t: t.gava ? 'g' : 'l', n: t.antal || 1 };
      if (!M.laggTill(k, h)) return null;
      s.handelser.push(h);
      spara(w);
      return t.gava ? 'raket' : 'like';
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
  const C = {
    tavla1: '#161c24', tavla2: '#0c1015', kant: '#2b3440', skena: '#eadcc0', skenaSkugga: '#8c7a5a', vagg: '#323c49',
    studs: '#ff5a4e', studsRing: '#ffe7c2', studsBlixt: '#ffd27a', pigg: '#c9d2dc', snurra: '#ffb21e', nav: '#2a2118',
    text: '#f4ecdc', dampad: '#a8b0ba', guld: '#ffc24a', mork: 'rgba(10,13,18,0.86)'
  };
  const FONT = 'Inter, "Segoe UI", Arial, sans-serif';
  const BANOR = new Map();   // pixelbredd -> offscreen-bild av banans fasta delar
  const SPRITES = new Map(); // id|radie|bild -> kulans bild
  const nyDuk = (b, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, b); c.height = Math.max(1, h); return c; };
  function rundRekt(g, x, y, b, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath(); }
  function skena(g, x1, y1, x2, y2, tjock, farg, skugga) {
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = tjock + 4; g.beginPath(); g.moveTo(x1 + 2, y1 + 5); g.lineTo(x2 + 2, y2 + 5); g.stroke();
    g.strokeStyle = skugga; g.lineWidth = tjock; g.beginPath(); g.moveTo(x1, y1 + 2); g.lineTo(x2, y2 + 2); g.stroke();
    g.strokeStyle = farg; g.lineWidth = tjock - 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }
  // Banans fasta delar i världens koordinater (720 × 1280); anroparen skalar.
  function ritaBana(g) {
    const Bn = M.BANA;
    const bg = g.createLinearGradient(0, 0, 0, M.H);
    bg.addColorStop(0, C.tavla1); bg.addColorStop(1, C.tavla2);
    g.fillStyle = bg; rundRekt(g, 4, 4, M.B - 8, M.H - 8, 34); g.fill();
    g.strokeStyle = C.kant; g.lineWidth = 3; rundRekt(g, 5.5, 5.5, M.B - 11, M.H - 11, 33); g.stroke();
    // Fållan: en svag ruta där kulorna väntar.
    const F = Bn.fallan;
    g.fillStyle = 'rgba(255,255,255,0.03)'; rundRekt(g, F.x1 - 12, F.y1 - 4, F.x2 - F.x1 + 24, F.y2 - F.y1 + 14, 14); g.fill();
    // Målet: rutig stolpe från upploppet ner till golvet, flagga överst.
    const mx = Bn.mal.x, rut = 12;
    for (let y = Bn.mal.yMin + 12, r = 0; y < 1250; y += rut, r++) for (let c = 0; c < 2; c++) { g.fillStyle = (r + c) % 2 ? '#f4ecdc' : '#151515'; g.fillRect(mx - rut + c * rut, y, rut, rut); }
    g.fillStyle = '#d9d2c4'; g.fillRect(mx - 2, Bn.mal.yMin - 40, 4, 56);
    g.save(); g.translate(mx + 2, Bn.mal.yMin - 40);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? '#f4ecdc' : '#151515'; g.fillRect(c * 9, r * 8, 9, 8); }
    g.restore();
    g.fillStyle = C.text; g.font = `800 26px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('MÅL', mx + 44, Bn.mal.yMin - 20);
    // Vägvisarna vid delningen.
    // Vägvisarna vid delningen: SNABB längs vänsterväggen ovanför snurrdörren, SÄKER under den säkra vägens början.
    g.font = `800 16px ${FONT}`; g.fillStyle = 'rgba(255,190,80,0.8)';
    g.save(); g.translate(36, 694); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SNABB', 0, 0); g.restore();
    g.fillStyle = 'rgba(244,236,220,0.5)'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('SÄKER', 136, 742);
    // Trattkroppen: ytan mellan trattens väggar och undersidor är massiv, så att tratten ser byggd ut och inte som två
    // pinnar i luften.
    const tratt = Bn.linjer.filter(l => l[4] === 'tratt');
    const ovan = Bn.linjer.filter(l => l[4] === 'skena' && l[1] === 216);
    for (let n = 0; n < 2 && tratt[n] && ovan[n]; n++) {
      const o = ovan[n], u = tratt[n], yt = g.createLinearGradient(0, 216, 0, 440);
      yt.addColorStop(0, '#2a3340'); yt.addColorStop(1, '#1d242e');
      g.fillStyle = yt; g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(o[2], o[3]); g.lineTo(u[2], u[3]); g.lineTo(o[0], u[3] + 4); g.closePath(); g.fill();
      // Ränder i trattkroppen, parallella med väggen.
      g.save(); g.clip();
      g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 2;
      for (let d = 18; d < 260; d += 18) { g.beginPath(); g.moveTo(o[0], o[1] + d); g.lineTo(o[2], o[3] + d); g.stroke(); }
      g.restore();
    }
    // Skenorna.
    for (const l of Bn.linjer) {
      if (l[4] === 'vagg') { g.strokeStyle = C.vagg; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); continue; }
      if (l[4] === 'golv') { g.strokeStyle = C.vagg; g.lineWidth = 6; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); continue; }
      skena(g, l[0], l[1], l[2], l[3], 13, l[4] === 'stolpe' ? '#d8cdb6' : C.skena, C.skenaSkugga);
    }
    for (const p of Bn.piggar) {
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(p[0] + 1.5, p[1] + 3, p[2] + 1, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.pigg; g.beginPath(); g.arc(p[0], p[1], p[2], 0, Math.PI * 2); g.fill();
    }
  }
  function banBild(pxB, pxH) {
    const nyckel = pxB + 'x' + pxH;
    let b = BANOR.get(nyckel);
    if (!b) {
      if (BANOR.size > 3) BANOR.clear();
      b = nyDuk(pxB, pxH);
      const g = b.getContext('2d');
      if (g) { g.scale(pxB / M.B, pxH / M.H); ritaBana(g); }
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
  function studsplatta(g, b, blixt) {
    const [x, y, r] = b, puls = blixt > 0 ? 1 + 0.18 * blixt : 1;
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(x + 2, y + 4, r + 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = blixt > 0 ? C.studsBlixt : C.studs; g.beginPath(); g.arc(x, y, r * puls, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.studsRing; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r * puls - 2, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, Math.PI * 2); g.fill();
    if (blixt > 0) { g.strokeStyle = `rgba(255,210,122,${0.6 * blixt})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 10 * (1 - blixt) + 6, 0, Math.PI * 2); g.stroke(); }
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
    g.font = `700 22px ${FONT}`;
    const t = passa(g, text, 170), b = g.measureText(t).width + 40, h = 30, x0 = Math.max(26, Math.min(M.B - 26 - b, x - b / 2));
    let y0 = y - 52;
    for (let v = 0; v < 4; v++) {
      const krock = (lagda || []).find(r => x0 < r.x + r.b + 4 && x0 + b + 4 > r.x && y0 < r.y + r.h + 4 && y0 + h + 4 > r.y);
      if (!krock) break;
      y0 = krock.y - h - 6;
    }
    g.fillStyle = C.mork; rundRekt(g, x0, y0, b, h, 8); g.fill();
    g.fillStyle = plats === 1 ? C.guld : C.text; g.font = `900 20px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(String(plats), x0 + 10, y0 + h / 2 + 1);
    g.fillStyle = C.text; g.font = `700 22px ${FONT}`; g.fillText(t, x0 + 30, y0 + h / 2 + 1);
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
  function kort(g, x, y, b, h) { g.fillStyle = 'rgba(8,10,14,0.96)'; rundRekt(g, x, y, b, h, 22); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2; rundRekt(g, x + 1, y + 1, b - 2, h - 2, 21); g.stroke(); }

  // Scenen som ska ritas: fas, deltagare, körning och steg. Förhandsbilden (katalogen, pixelvakten) har en egen.
  function ritaScen(g, pxB, pxH, sc) {
    const skala = pxB / M.B, i = sc.inst;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pxB, pxH);
    g.drawImage(banBild(pxB, pxH), 0, 0);
    g.setTransform(skala, 0, 0, pxH / M.H, 0, 0);
    const k = sc.k, steg = sc.steg || 0, hel = Math.floor(steg), frac = steg - hel, Bn = M.BANA;
    // Grinden: stängd under anmälan, glider undan när loppet startar.
    const grindOppen = sc.fas === 'lopp' || sc.fas === 'mal' ? Math.min(1, steg / M.GRIND_STEG) : sc.fas === 'anmalan' ? 0 : 1;
    if (grindOppen < 1) {
      const gr = Bn.grind, halv = (gr[2] - gr[0]) / 2, kvar = halv * (1 - grindOppen);
      skena(g, gr[0], gr[1], gr[0] + kvar, gr[3], 11, '#9fd8cf', '#4f7d77');
      skena(g, gr[2] - kvar, gr[1], gr[2], gr[3], 11, '#9fd8cf', '#4f7d77');
    }
    const klocka = k ? hel : sc.tomgang || 0;
    Bn.snurror.forEach((sn, n) => snurra(g, sn, M.snurrVinkel(sn, klocka + frac, k ? k.snurrFas[n] : 0)));
    for (let s = 0; s < Bn.studs.length; s++) {
      const sedan = k ? hel - k.studsVid[s] : 1e9;
      studsplatta(g, Bn.studs[s], sedan >= 0 && sedan < 18 ? 1 - sedan / 18 : 0);
    }
    const d = sc.deltagare || [];
    if (sc.fas === 'anmalan' || sc.fas === 'vila') {
      const platser = M.startplatser(d.length, sc.platsFro || 1);
      d.forEach((x, n) => kula(g, x, platser[n][0], platser[n][1], M.R, null, skala));
    } else if (k) {
      // I mål: i fångsten under upploppet, i ordning från vänster.
      const ordning = M.placeringar(k);
      let iMal = 0;
      for (const n of ordning) {
        if (!k.klar[n] || !d[n]) continue;
        if (iMal < 21) kula(g, d[n], 44 + iMal * 31, 1232, 13.5, null, skala);
        iMal++;
      }
      // Raketerna under kulorna, sedan kulorna (de sista först så att ledarna ligger överst).
      for (let n = 0; n < k.antal; n++) {
        if (k.klar[n] || !(k.raketTill[n] > hel)) continue;
        const f = Math.sqrt(k.vx[n] * k.vx[n] + k.vy[n] * k.vy[n]) || 1, ux = k.vx[n] / f, uy = k.vy[n] / f, x = k.x[n] + k.vx[n] * frac * M.DT, y = k.y[n] + k.vy[n] * frac * M.DT;
        const lang = 34 + 12 * Math.sin(hel * 0.9 + n);
        const lg = g.createLinearGradient(x, y, x - ux * lang, y - uy * lang);
        lg.addColorStop(0, 'rgba(255,240,180,0.95)'); lg.addColorStop(0.4, 'rgba(255,140,40,0.8)'); lg.addColorStop(1, 'rgba(255,60,20,0)');
        g.fillStyle = lg; g.beginPath(); g.moveTo(x - uy * 11, y + ux * 11); g.lineTo(x - ux * lang, y - uy * lang); g.lineTo(x + uy * 11, y - ux * 11); g.closePath(); g.fill();
      }
      for (let p = ordning.length - 1; p >= 0; p--) {
        const n = ordning[p];
        if (k.klar[n] || !d[n]) continue;
        kula(g, d[n], k.x[n] + k.vx[n] * frac * M.DT, k.y[n] + k.vy[n] * frac * M.DT, M.R, k.vinkel[n] + k.vx[n] * frac * M.DT / M.R, skala);
      }
      if (sc.fas === 'lopp') {
        // Namnskyltar på de tre främsta som är kvar på banan. En skylt som skulle hamna på en annan flyttas uppåt.
        const lagda = [];
        for (let p = 0; p < ordning.length && lagda.length < 3; p++) {
          const n = ordning[p];
          if (k.klar[n] || !d[n]) continue;
          lagda.push(namnskylt(g, d[n].namn, k.x[n] + k.vx[n] * frac * M.DT, k.y[n] + k.vy[n] * frac * M.DT, p + 1, lagda));
        }
      }
    }
    ritaHud(g, sc, skala);
  }
  // Ledarna under loppet: fyra i rad i den tomma startfållan, där inget annat händer när grinden gått upp.
  function topplista(g, sc, skala) {
    const k = sc.k, d = sc.deltagare, ordning = M.placeringar(k).slice(0, Math.min(4, k.antal)), x0 = 40, b = (M.B - 80) / 4, y = 154;
    g.fillStyle = C.mork; rundRekt(g, 30, 108, M.B - 60, 92, 16); g.fill();
    g.textBaseline = 'middle';
    ordning.forEach((n, p) => {
      const x = x0 + p * b;
      g.fillStyle = p === 0 ? C.guld : C.dampad; g.font = `900 ${p === 0 ? 30 : 24}px ${FONT}`; g.textAlign = 'left'; g.fillText(String(p + 1), x + 4, y + 1);
      kula(g, d[n], x + 50, y, p === 0 ? 20 : 17, null, skala);
      g.fillStyle = p === 0 ? C.text : 'rgba(244,236,220,0.88)'; g.font = `${p === 0 ? 800 : 600} 21px ${FONT}`;
      g.fillText(passa(g, d[n].namn, b - 80), x + 76, y + 1);
    });
  }
  function ritaHud(g, sc, skala) {
    const i = sc.inst, d = sc.deltagare || [], k = sc.k;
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
    if (sc.fas === 'anmalan') {
      rubrik(g, i, sc.stanger ? 'Anmälan stänger' : 'Skriv !med i chatten för att vara med', tid(sc.kvar + 999), d.length + ' av ' + M.MAX_KULOR + ' med', true);
      if (!d.length) {
        kort(g, 80, 560, M.B - 160, 150);
        g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        g.fillStyle = C.text; g.font = `900 46px ${FONT}`; g.fillText('Skriv !med', M.B / 2, 630);
        g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`; g.fillText('en kula per tittare, med din profilbild', M.B / 2, 672);
      }
      return;
    }
    if (sc.fas === 'lopp') {
      rubrik(g, i, k.antal + (k.antal === 1 ? ' kula i loppet' : ' kulor i loppet'), tid(sc.steg * M.STEG_MS), k.klara ? 'i mål ' + k.klara + ' av ' + k.antal : '');
      topplista(g, sc, skala);
      return;
    }
    const ordning = M.malordning(k), vinnare = d[ordning[0]];
    if (sc.fas === 'mal') {
      rubrik(g, i, k.stangd ? 'Tiden är ute · resten efter hur långt de kom' : 'Alla i mål', '', '');
      const rader = Math.min(8, ordning.length), h = 88 + rader * 46, y0 = 330;
      kort(g, 70, y0, M.B - 140, h);
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = C.dampad; g.font = `800 17px ${FONT}`; g.fillText('RESULTAT', 100, y0 + 36);
      for (let p = 0; p < rader; p++) {
        const n = ordning[p], ry = y0 + 80 + p * 46, synlig = Math.min(1, Math.max(0, (sc.efter - p * 180) / 300));
        if (synlig <= 0) continue;
        g.globalAlpha = synlig;
        g.fillStyle = p === 0 ? C.guld : C.text; g.font = `900 26px ${FONT}`; g.textAlign = 'right'; g.fillText(String(p + 1), 130, ry);
        kula(g, d[n], 162, ry, 17, null, skala);
        g.textAlign = 'left'; g.fillStyle = C.text; g.font = `${p === 0 ? 800 : 600} 25px ${FONT}`; g.fillText(passa(g, d[n].namn, 300), 192, ry);
        g.textAlign = 'right'; g.fillStyle = C.dampad; g.font = `600 21px ${FONT}`; g.fillText(tidDec(k.malSteg[n] * M.STEG_MS), M.B - 100, ry);
        g.globalAlpha = 1;
      }
      return;
    }
    if (sc.fas === 'vinnare' && vinnare) {
      rubrik(g, i, 'Vinnare', '', '');
      const in_ = Math.min(1, sc.efter / 450), e = 1 - Math.pow(1 - in_, 3), cy = 560;
      g.globalAlpha = e;
      kort(g, 60, 330, M.B - 120, 470);
      g.strokeStyle = C.guld; g.lineWidth = 6; g.beginPath(); g.arc(M.B / 2, cy - 40, 112 * (0.85 + 0.15 * e), 0, Math.PI * 2); g.stroke();
      kula(g, vinnare, M.B / 2, cy - 40, 100 * (0.85 + 0.15 * e), null, skala);
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = C.guld; g.font = `900 24px ${FONT}`; g.fillText('VINNARE', M.B / 2, cy + 112);
      g.fillStyle = C.text; g.font = `900 46px ${FONT}`; g.fillText(passa(g, vinnare.namn, M.B - 180), M.B / 2, cy + 164);
      g.fillStyle = C.dampad; g.font = `600 22px ${FONT}`; g.fillText('i mål på ' + tidDec(k.malSteg[ordning[0]] * M.STEG_MS) + ' av ' + k.antal + (k.antal === 1 ? ' kula' : ' kulor'), M.B / 2, cy + 204);
      g.globalAlpha = 1;
      return;
    }
    // Paus: nästa anmälan om …, och vinnaren kvar i rubriken.
    rubrik(g, i, vinnare ? 'Vinnare: ' + vinnare.namn : 'Klart', i.auto ? tid(sc.kvar + 999) : '', i.auto ? 'till nästa anmälan' : '!kulrace startar nytt');
  }
  // Förhandsbilden: sexton kulor mitt i ett lopp, alltid samma bild (katalogen och pixelvakten).
  const DEMO_NAMN = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Liam', 'Saga', 'Hugo', 'Wilma', 'Leo', 'Freja', 'Oscar', 'Alice', 'Lucas', 'Selma', 'Adam'];
  let DEMO = null;
  function demo() {
    if (DEMO) return DEMO;
    const deltagare = DEMO_NAMN.map((n, i) => ({ id: 'demo-' + i, nyck: ['demo-' + i], namn: n, bild: '', farg: PALETT[i % PALETT.length] }));
    const k = M.skapaKorning({ fro: M.fro('kulrace-demo'), platsFro: M.fro('kulrace-demo-plats'), antal: deltagare.length });
    M.stega(k, 8.6 * M.HZ);
    DEMO = { fas: 'lopp', k, steg: k.steg, deltagare };
    return DEMO;
  }

  // ---------- bildruteslingan ----------
  let STILLA = false, obsSynlig = true, raf = 0, senast = 0, tomma = 0;
  try { window.addEventListener('obsSourceVisibleChanged', e => { obsSynlig = !!(e && e.detail && e.detail.visible); if (obsSynlig) starta(); }); } catch (_) {}
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) starta(); }); } catch (_) {}
  function scenFor(canvas, nu) {
    const w = hitta(canvas.dataset.kr);
    if (!w || STILLA) return Object.assign({ inst: inst(w || {}), stilla: true }, demo());
    const s = lage(w), f = fas(w, nu), i = inst(w);
    return Object.assign({ inst: i, deltagare: s.deltagare, platsFro: M.platsFro(s.t0), senaste: s.senaste, tomgang: Math.floor(nu / M.STEG_MS) % 1e7 }, f);
  }
  function ritaDuk(canvas, nu, alltid) {
    const rekt = canvas.getBoundingClientRect();
    if (!rekt.width || !rekt.height) return false;
    if (!alltid && (rekt.bottom < 0 || rekt.right < 0 || rekt.top > (window.innerHeight || 1e5) || rekt.left > (window.innerWidth || 1e5))) return true;
    const dpr = Math.min(3, window.devicePixelRatio || 1), pxB = Math.round(rekt.width * dpr), pxH = Math.round(rekt.height * dpr);
    if (canvas.width !== pxB || canvas.height !== pxH) { canvas.width = pxB; canvas.height = pxH; canvas.__kr = 0; }
    const sc = scenFor(canvas, nu);
    if (sc.stilla && canvas.__kr === 'stilla') return true;   // en stillbild ritas en gång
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
  // Ett helt lopp på några sekunder: tjugo testtittare anmäler sig, sedan likar några och en skickar en gåva.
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
    skicka(11500, { type: 'gift', userId: 'test-3', username: 'test3', giftName: 'Rose' });
    TESTER.set(String(w.id), tider);
    starta();
  }
  function starta_(w) {
    stoppaTest(w);
    const s = lage(w), f = fas(w, Date.now());
    if (s.test) Object.assign(s, tomt());
    if (f.fas === 'anmalan' && s.deltagare.length) { s.t1 = Date.now(); spara(w, true); return 'startad'; }
    if (f.fas === 'lopp') return null;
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
      + `<li>Den som likar under loppet får en liten fartknuff, och en gåva ger en raketknuff. Ingen behöver skicka gåvor för att vara med.</li>`
      + `<li>Först i mål vinner. Placeringarna och vinnaren visas, och efter pausen öppnar nästa anmälan.</li>`
      + `</ol></div></div>`
      + `<div class="property-group"><h4>ANMÄLAN</h4><div id="krBlockAnmalan"><small class="pk-under">Anmälan</small>`
      + `<label>Anmälningstid (sekunder)<input id="krAnmalan" type="number" min="10" max="120" value="${i.anmalan / 1000}"></label>`
      + `<label>Paus efter loppet (sekunder)<input id="krPaus" type="number" min="5" max="120" value="${i.paus / 1000}"></label>`
      + kryss('krAuto', i.auto, 'Tittarna startar själva')
      + `<small>Påslaget öppnar den första !med anmälan, och en ny anmälan öppnar av sig själv efter pausen. Avslaget öppnar bara !kulrace från dig eller en moderator.</small></div></div>`
      + `<div class="property-group"><h4>KNUFFAR</h4><div id="krBlockKnuffar"><small class="pk-under">Knuffar</small>`
      + kryss('krLikes', i.likes, 'Likes ger en liten fartknuff') + kryss('krGavor', i.gavor, 'Gåvor ger en raketknuff')
      + `<small>Gäller bara den som redan har en kula. Alla som skriver !med är med – en gåva är aldrig ett krav.</small></div></div>`
      + `<div class="property-group"><h4>TEXT</h4><label>Rubrik<input id="krRubrik" maxlength="20" value="${esc(i.rubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="krBlockTesta"><small class="pk-under">Testa här i studion</small><button type="button" id="krTesta">▶ Testa ett lopp</button> <button type="button" id="krStarta">Öppna anmälan</button> <button type="button" id="krNoll">Nollställ</button><small>Testet låter 20 testtittare anmäla sig, lika och skicka en gåva. Bara här i studion – i OBS styrs loppet av chatten.</small></div></div>`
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
    if ((el = q('#krPaus'))) el.onchange = e => satt('krPaus', klamp(Math.round(+e.target.value), 5, 120, 12));
    if ((el = q('#krAuto'))) el.onchange = e => satt('krAuto', !!e.target.checked);
    if ((el = q('#krLikes'))) el.onchange = e => satt('krLikes', !!e.target.checked);
    if ((el = q('#krGavor'))) el.onchange = e => satt('krGavor', !!e.target.checked);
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

  window.VyraKulrace = Object.freeze({ typ: TYP, inst, lage, fas, hantera, testa, starta: starta_, nollstall, stilla, ritaScen, demo, MAL_MS, VINNARE_MS, STANG_MS, _lage: LAGE, _korning: KORNING });
  starta();
})();
