// dragkamp.js — DRAGKAMP (David 2026-12-08). En egen widgettyp, templateTugOfWar: två lag drar i ett rep, och
// TikTok-chatten är lagen. Tittarna väljer lag med 1 eller 2 (eller lagets namn), och varje chattrad från en
// lagmedlem drar repet åt lagets håll. Knuten som når lagets linje vinner; annars vinner laget som leder när tiden
// tar slut. Inga priser.
//
// REGLERNA OCH REPETS RÖRELSE LIGGER I dragkamp-modell.js (utan DOM, provas med node:test). Den här filen håller
// läget per widget, tar emot chatten, ritar på en canvas och bygger panelen och katalogkortet. Mönstret är Kulraces
// (kulrace.js): samma tidslinje ur tidsstämplar, samma lagring, samma bildruteslinga.
//
// GRATIS ATT VARA MED. Alla som skriver 1 eller 2 är med, högst 50 per lag, och första valet gäller hela rundan.
// Likes drar lite och en gåva ger ett ryck — bara för den som redan valt lag. En gåva får aldrig vara ett villkor för
// att delta: det kan bryta mot TikToks LIVE-regler (se quiz.js). Inga ljud (Davids regel 2026-12-02).
//
// FASERNA: vila → anmälan (nedräkning) → runda (timer, slutspurt de sista 10 s) → avgjort (knuten över linjen eller
// tiden ute) → vinnarkortet med lagets topp 3 → paus → ny anmälan. Streamern eller en moderator öppnar anmälan med
// !dragkamp (samma regel som !kulrace: isModerator || isHost); skrivs !dragkamp igen under anmälan startar rundan
// direkt. Streamern kan också starta med knapparna i panelen (bara studion). Med "Tittarna startar själva" påslaget
// öppnar den första 1:an eller 2:an anmälan, och en ny anmälan öppnas av sig själv efter pausen. Den som kommer
// under rundan kan också välja lag och dra direkt.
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
  const AVGJORT_MS = 2800, VINNARE_MS = 8000, DRA_MS = 900;
  // Världen: 720 × 760. Tavlan är lite högre än bred så att den ryms bredvid TikToks chatt i en stående bild.
  const B = 720, H = 760, BAS_BREDD = 360, BAS_HOJD = BAS_BREDD * H / B;
  const MITT = B / 2, RESA = 120, MARK = 500, REP_Y = 452;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  // Samma säkra bildhantering som kulrace.js: VyraSafe när den finns, annars bara http(s), assets/ och /api/.
  const MAX_BILD = 4096;
  const sakerBild = s => { try { return window.VyraSafe && window.VyraSafe.src ? window.VyraSafe.src(String(s || ''), '') : (/^(https?:|assets\/|\/api\/)/.test(String(s || '')) ? String(s) : ''); } catch (_) { return ''; } };
  const kortBild = s => { const b = sakerBild(s); return b.length <= MAX_BILD ? b : ''; };
  const STD = Object.freeze({ namn1: 'Röda', namn2: 'Blå', farg1: '#ff5a4e', farg2: '#3fa7ff' });
  const farg = (v, f) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : f;
  const lagNamn = (v, f) => { const t = String(v == null ? '' : v).normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 14); return t || f; };
  const inst = w => ({
    anmalan: klamp(w && w.dkAnmalan, 10, 120, 20) * 1000,
    langd: klamp(w && w.dkLangd, 20, 300, 60) * 1000,
    paus: klamp(w && w.dkPaus, 5, 120, 12) * 1000,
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
  //   deltagare: [{ id, nyck, namn, bild, lag }], handelser: [{ s, t, u, lag? }], senaste: { vinnare, namn, farg } | null, test }
  const LAGE = new Map(), KORNING = new Map();
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  const tomt = () => ({ t0: 0, t1: 0, langd: 60000, deltagare: [], handelser: [], senaste: null, test: false });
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
          s.t0 = sp.t0; s.t1 = sp.t1; s.langd = klamp(sp.langd, 20000, 300000, 60000);
          s.deltagare = (Array.isArray(sp.deltagare) ? sp.deltagare : []).map(giltigDeltagare).filter(Boolean).slice(0, 2 * M.MAX_PER_LAG);
          s.handelser = (Array.isArray(sp.handelser) ? sp.handelser : []).filter(h => h && Number.isInteger(h.s) && typeof h.u === 'string' && /^[mdlg]$/.test(h.t)).slice(0, M.MAX_HANDELSER);
          s.senaste = sp.senaste && typeof sp.senaste.namn === 'string' ? { vinnare: [0, 1, 2].includes(sp.senaste.vinnare) ? sp.senaste.vinnare : 0, namn: sp.senaste.namn.slice(0, 14), farg: farg(sp.senaste.farg, '#e9dfc8') } : null;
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
    const gor = () => { sparTimer = 0; for (const x of sparaKo) { const l = LAGE.get(String(x.id)); if (!l || l.test) continue; try { localStorage.setItem(LAGRING + x.id, JSON.stringify({ t0: l.t0, t1: l.t1, langd: l.langd, deltagare: l.deltagare, handelser: l.handelser, senaste: l.senaste })); } catch (_) {} } sparaKo.clear(); };
    if (direkt) { clearTimeout(sparTimer); gor(); } else if (!sparTimer) sparTimer = setTimeout(gor, 1000);
  }
  // Körningen byggs när rundan startat och hålls i minnet. Den byggs om om starten flyttats (!dragkamp under anmälan).
  function korning(w, s) {
    const id = String(w.id), nyckel = s.t0 + '|' + s.t1 + '|' + s.langd;
    let k = KORNING.get(id);
    if (!k || k.__nyckel !== nyckel) {
      k = M.skapaKorning({ fro: M.rundFro(s.t0), langd: Math.round(s.langd / M.STEG_MS), handelser: s.handelser });
      k.__nyckel = nyckel;
      KORNING.set(id, k);
    }
    return k;
  }
  // En avslutad runda lämnar sitt resultat kvar till nästa vila ("Förra rundan").
  function arkivera(w, s) {
    const k = s.t0 && s.deltagare.length ? KORNING.get(String(w.id)) : null;
    if (!k || !k.slut) return;
    const i = inst(w), v = k.vinnare;
    s.senaste = { vinnare: v, namn: v ? i.namn[v] : 'Oavgjort', farg: v ? i.farg[v] : '#e9dfc8' };
  }
  function oppna(w, s, at) {
    const i = inst(w);
    arkivera(w, s);
    s.t0 = at; s.t1 = at + i.anmalan; s.langd = i.langd; s.deltagare = []; s.handelser = [];
    KORNING.delete(String(w.id));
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
      const slutAt = s.t1 + k.slut * M.STEG_MS, nasta = slutAt + AVGJORT_MS + VINNARE_MS + inst(w).paus;
      if (nu < nasta) return;
      arkivera(w, s);
      s.test = false;   // efter ett test i studion är nästa omgång en riktig
      if (inst(w).auto) oppna(w, s, nasta); else { s.t0 = 0; s.t1 = 0; s.deltagare = []; s.handelser = []; KORNING.delete(String(w.id)); }
      spara(w);
    }
  }
  // Var i tidslinjen är vi? { fas: 'vila'|'anmalan'|'runda'|'avgjort'|'vinnare'|'paus', ... }
  function fas(w, nu) {
    const s = lage(w);
    framat(w, s, nu);
    if (!s.t0) return { fas: 'vila' };
    if (nu < s.t1) return { fas: 'anmalan', kvar: s.t1 - nu };
    const k = korning(w, s), steg = (nu - s.t1) / M.STEG_MS;
    M.stega(k, Math.floor(steg));
    if (!k.slut || steg < k.slut) return { fas: 'runda', steg, k, kvar: Math.max(0, s.langd - (nu - s.t1)) };
    const efter = nu - (s.t1 + k.slut * M.STEG_MS);
    if (efter < AVGJORT_MS) return { fas: 'avgjort', k, efter, steg: k.slut };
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
      oppna(w, s, at); spara(w, true); return 'oppnad';
    }
    const nyck = M.nycklar(e);
    if (!nyck.length) return null;
    const idx = hittaDeltagare(s, nyck);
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
  const tal = n => String(Math.round(n * 10) / 10).replace('.', ',');
  const initial = namn => Array.from(String(namn || '').replace(/^[@_.\s]+/, '') || '?')[0].toLocaleUpperCase('sv-SE');
  // Ett heltal ur en sträng, för små bestämda variationer i ritningen (var en blixt hamnar i sidled).
  const hash = s => M.fro(s);

  // ---------- tavlans fasta delar ----------
  const TAVLOR = new Map();   // pixelstorlek + färger -> offscreen-bild
  function ritaTavla(g, i) {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, C.tavla1); bg.addColorStop(1, C.tavla2);
    g.fillStyle = bg; rundRekt(g, 4, 4, B - 8, H - 8, 34); g.fill();
    g.strokeStyle = C.kant; g.lineWidth = 3; rundRekt(g, 5.5, 5.5, B - 11, H - 11, 33); g.stroke();
    // Marken: en jordbank under figurerna, med små stenar som står still när repet rör sig.
    const mk = g.createLinearGradient(0, MARK, 0, MARK + 44);
    mk.addColorStop(0, C.mark1); mk.addColorStop(1, C.mark2);
    g.fillStyle = mk; g.fillRect(8, MARK, B - 16, 44);
    g.fillStyle = C.markKant; g.fillRect(8, MARK, B - 16, 2);
    const r = M.slump(M.fro('dragkamp-mark'));
    g.fillStyle = 'rgba(244,236,220,0.07)';
    for (let n = 0; n < 70; n++) { const x = 14 + r() * (B - 28), y = MARK + 7 + r() * 32, s = 1 + r() * 2.2; g.beginPath(); g.ellipse(x, y, s * 1.4, s, 0, 0, Math.PI * 2); g.fill(); }
    // Varningszonerna: snedstreck i färgen hos laget som vinner på den sidan. Pulsen ritas ovanpå per bildruta.
    for (const lag of [1, 2]) {
      const r0 = lag === 1 ? -1 : 1, x1 = MITT + r0 * RESA * M.VARNING, x2 = MITT + r0 * RESA;
      const v = Math.min(x1, x2), b = Math.abs(x2 - x1);
      g.save(); g.beginPath(); g.rect(v, MARK + 2, b, 42); g.clip();
      g.fillStyle = rgba(i.farg[lag], 0.12); g.fillRect(v, MARK + 2, b, 42);
      g.strokeStyle = rgba(i.farg[lag], 0.32); g.lineWidth = 3;
      for (let x = v - 50; x < v + b + 10; x += 11) { g.beginPath(); g.moveTo(x, MARK + 46); g.lineTo(x + 40, MARK + 2); g.stroke(); }
      g.restore();
      // Mållinjen: målad i lagets färg, med en skylt "1" eller "2" i marken.
      g.fillStyle = i.farg[lag]; g.fillRect(x2 - 3, MARK - 4, 6, 48);
      g.font = `900 17px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const sx = x2 + r0 * 22;
      g.fillStyle = i.farg[lag]; rundRekt(g, sx - 12, MARK + 12, 24, 22, 5); g.fill();
      g.fillStyle = textPa(i.farg[lag]); g.fillText(String(lag), sx, MARK + 24);
    }
    // Mittlinjen: streckad, i krita.
    g.fillStyle = 'rgba(244,236,220,0.55)';
    for (let y = MARK - 2; y < MARK + 44; y += 9) g.fillRect(MITT - 1.5, y, 3, 5);
  }
  function tavla(pxB, pxH, i) {
    const nyckel = pxB + 'x' + pxH + i.farg[1] + i.farg[2];
    let b = TAVLOR.get(nyckel);
    if (!b) {
      if (TAVLOR.size > 4) TAVLOR.clear();
      b = nyDuk(pxB, pxH);
      const g = b.getContext('2d');
      if (g) { g.scale(pxB / B, pxH / H); ritaTavla(g, i); }
      TAVLOR.set(nyckel, b);
    }
    return b;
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

  // ---------- repet ----------
  // Repets höjd i x: en svag båge mellan de yttersta händerna, plus en våg som löper ut från knuten efter ett ryck.
  function repForm(sc) {
    const half = 230, sag = sc.sag, vag = sc.vag;
    return x => {
      const dx = x - sc.knutX, u = Math.max(-1, Math.min(1, dx / half));
      let y = REP_Y + sag * (1 - u * u);
      if (vag.a > 0.05) y += vag.a * Math.sin(Math.abs(dx) / 34 - vag.fas) * Math.max(0, 1 - Math.abs(dx) / 330);
      return y;
    };
  }
  function ritaRep(g, y, x1, x2, fas_) {
    const pts = [];
    for (let x = x1; x < x2; x += 8) pts.push([x, y(x)]);
    pts.push([x2, y(x2)]);
    const linje = () => { g.beginPath(); pts.forEach(([x, yy], n) => n ? g.lineTo(x, yy) : g.moveTo(x, yy)); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 15; g.save(); g.translate(2, 6); linje(); g.stroke(); g.restore();
    g.strokeStyle = C.repMork; g.lineWidth = 14; linje(); g.stroke();
    g.strokeStyle = C.rep; g.lineWidth = 10.5; linje(); g.stroke();
    // Repets slagning: korta snedstreck som följer med repet när det dras (fasen är knutens läge).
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
  // Repänden bakom sista dragaren: hänger ner till marken och slutar i en fransig tamp.
  function repAnde(g, x, y, bort) {
    const ex = x + bort * 54, ey = MARK - 5;
    g.lineCap = 'round';
    g.strokeStyle = C.repMork; g.lineWidth = 14; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + bort * 34, y + 2, ex, ey); g.stroke();
    g.strokeStyle = C.rep; g.lineWidth = 10.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + bort * 34, y + 2, ex, ey); g.stroke();
    g.strokeStyle = C.repLjus; g.lineWidth = 2;
    for (let n = -1; n <= 1; n++) { g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + bort * 9, ey + 3 + n * 3); g.stroke(); }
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

  // ---------- figurerna ----------
  // En dragare: fötterna mot mitten, kroppen lutad bakåt, händerna på repet. `bort` är −1 för laget till vänster.
  // `lut` är kroppens lutning i radianer (0 = rak, negativ = dras framåt). `fot` är stegens fas.
  function figur(g, hx, hy, bort, lut, lagFarg, fot, alfa) {
    const BEN = 64, KROPP = 58, fx = hx - bort * 18;
    const sl = Math.sin(lut), cl = Math.cos(lut);
    const hoft = [fx + bort * sl * BEN, MARK - cl * BEN];
    const ax = Math.sin(lut + 0.12), ay = Math.cos(lut + 0.12);
    const axel = [hoft[0] + bort * ax * KROPP, hoft[1] - ay * KROPP];
    const hv = Math.sin(lut + 0.25), hh = Math.cos(lut + 0.25);
    const huv = [axel[0] + bort * hv * 27, axel[1] - hh * 27];
    g.save(); g.globalAlpha *= alfa;
    g.lineCap = 'round'; g.lineJoin = 'round';
    // Skugga på marken.
    g.fillStyle = 'rgba(0,0,0,0.38)'; g.beginPath(); g.ellipse(fx + bort * 10, MARK + 3, 34, 5, 0, 0, Math.PI * 2); g.fill();
    // Benen: främre foten längre fram (spjärnar), bakre under höften. Fötterna lyfts i takt när laget flyttar sig.
    const fotF = [fx - bort * 20, MARK - Math.max(0, Math.sin(fot)) * 7], fotB = [fx + bort * 6, MARK - Math.max(0, Math.sin(fot + Math.PI)) * 7];
    for (const [fp, n] of [[fotB, 0], [fotF, 1]]) {
      const kx = (hoft[0] + fp[0]) / 2 - bort * (n ? 9 : 4), ky = (hoft[1] + fp[1]) / 2 - 3;
      g.strokeStyle = n ? C.byxor : blanda(C.byxor, '#000000', 0.25); g.lineWidth = 13;
      g.beginPath(); g.moveTo(hoft[0], hoft[1]); g.lineTo(kx, ky); g.lineTo(fp[0], fp[1] - 5); g.stroke();
      g.fillStyle = C.skor; g.beginPath(); g.ellipse(fp[0] - bort * 5, fp[1] - 4, 11, 5.5, 0, 0, Math.PI * 2); g.fill();
    }
    // Bålen i lagets tröja, med en mörkare kant som ger form.
    g.strokeStyle = blanda(lagFarg, '#000000', 0.32); g.lineWidth = 25; g.beginPath(); g.moveTo(hoft[0], hoft[1]); g.lineTo(axel[0], axel[1]); g.stroke();
    g.strokeStyle = lagFarg; g.lineWidth = 19; g.beginPath(); g.moveTo(hoft[0] - bort * 2, hoft[1] - 2); g.lineTo(axel[0] - bort * 2, axel[1]); g.stroke();
    // Armarna: sträckta från axeln fram till repet, med en lätt böjd armbåge.
    const ex = (axel[0] + hx) / 2 + bort * 2, ey = (axel[1] + hy) / 2 + 6;
    g.strokeStyle = blanda(lagFarg, '#000000', 0.45); g.lineWidth = 11; g.beginPath(); g.moveTo(axel[0], axel[1]); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = blanda(lagFarg, '#000000', 0.12); g.lineWidth = 7.5; g.beginPath(); g.moveTo(axel[0], axel[1]); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
    g.restore();
    return { huv, hand: [hx, hy], alfa };
  }
  function hand(g, x, y, lagFarg, alfa) {
    g.globalAlpha = alfa;
    g.fillStyle = blanda(lagFarg, '#000000', 0.45); g.beginPath(); g.arc(x, y, 7.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = blanda(lagFarg, '#ffffff', 0.45); g.beginPath(); g.arc(x, y - 0.5, 5.5, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }

  // ---------- scenen ----------
  // Vad som syns: fas, lag, deltagare, körning och steg. Förhandsbilden (katalogen, pixelvakten) har en egen scen.
  function scenData(sc) {
    const i = sc.inst, d = sc.deltagare || [], k = sc.k;
    const perId = sc.perId || new Map(d.map(x => [x.id, x]));
    const lag = [null, d.filter(x => x.lag === 1), d.filter(x => x.lag === 2)];
    const antal = [0, k ? k.n[1] : lag[1].length, k ? k.n[2] : lag[2].length];
    // Lagens bästa dragare (under och efter rundan), annars de senast anmälda.
    const basta = [null, 1, 2].map(n => {
      if (!n) return null;
      if (k && (sc.fas === 'runda' || sc.fas === 'avgjort' || sc.fas === 'vinnare' || sc.fas === 'paus')) {
        const t = M.topp(k, n, 3).map(x => Object.assign({ drag: x.drag }, perId.get(x.u) || { id: x.u, namn: 'Tittare', bild: '' }));
        if (t.length) return t;
      }
      return lag[n].slice(-3).reverse().map(x => Object.assign({ drag: 0 }, x));
    });
    return { i, d, k, perId, lag, antal, basta };
  }
  function ritaScen(g, pxB, pxH, sc) {
    const skala = pxB / B, i = sc.inst, sd = scenData(sc), k = sc.k;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pxB, pxH);
    g.drawImage(tavla(pxB, pxH, i), 0, 0);
    g.setTransform(skala, 0, 0, pxH / H, 0, 0);
    const steg = sc.steg || 0, hel = Math.floor(steg), frac = steg - hel, sek = steg / M.HZ;
    const klocka = (sc.klocka || 0) / 1000;   // väggklockan i sekunder, för tomgångens små rörelser
    const iRunda = sc.fas === 'runda' || sc.fas === 'avgjort';
    // Vinnarkortet täcker arenan: den ritas inte alls bakom kortet.
    if (sc.fas === 'vinnare') { ritaHud(g, sc, scenData(sc), skala, { x: 0, djup: 0, zonLag: 1, t: 0 }); return; }

    // Knutens läge och gungning, mellan två steg.
    let x = 0, gung = 0, fart = 0;
    if (k && sc.fas !== 'anmalan' && sc.fas !== 'vila') {
      const tillbaka = sc.fas === 'runda' ? frac : 0;
      x = k.x + k.v * tillbaka * M.DT; gung = k.g + k.gv * tillbaka * M.DT; fart = k.v;
      if (sc.fas === 'paus' || sc.fas === 'vinnare') { gung = 0; fart = 0; }
    }
    const knutX = MITT + (x + gung * 0.9) * RESA;

    // Varningszonen: hur djupt in knuten är, 0–1, och på vilken sida.
    const djup = iRunda ? Math.max(0, (Math.abs(x) - M.VARNING) / (1 - M.VARNING)) : 0, zonLag = x < 0 ? 1 : 2;
    // Ryck och drag de senaste ögonblicken: figurernas tag, repets våg och skakningen.
    const tag = [0, 0, 0], sistaRyck = [null, null, null];
    let vag = { a: 0, fas: 0 };
    if (k && iRunda) {
      for (let n = k.logg.length - 1; n >= 0; n--) {
        const h = k.logg[n], age = (steg - h.s) / M.HZ;
        if (age < 0) continue;
        if (age > 0.9) break;
        tag[h.lag] += Math.exp(-age / 0.18) * (h.t === 'g' ? 2.5 : h.t === 'l' ? 0.4 : 1);
        if (h.t === 'g' && !sistaRyck[h.lag]) sistaRyck[h.lag] = { age, h };
        const a = (h.t === 'g' ? 9 : 2.2) * Math.exp(-age / (h.t === 'g' ? 0.3 : 0.14));
        if (a > vag.a) vag = { a, fas: age * 26 };
      }
    }
    // Skakningen: i varningszonen och efter ett ryck. Bestämd av klockan, ingen slump.
    const ryckAge = Math.min(sistaRyck[1] ? sistaRyck[1].age : 9, sistaRyck[2] ? sistaRyck[2].age : 9);
    const skak = (djup > 0 ? 1.2 + 2.6 * djup : 0) + (ryckAge < 0.35 ? 5 * (1 - ryckAge / 0.35) : 0);
    const t = sc.fas === 'runda' ? sek : klocka;
    const sx = skak * (Math.sin(t * 57) * 0.6 + Math.sin(t * 31 + 1) * 0.4), sy = skak * 0.6 * Math.sin(t * 43 + 2);

    // Zonens puls ovanpå den fasta målningen.
    if (djup > 0) {
      const v = zonLag === 1 ? -1 : 1, x1 = MITT + v * RESA * M.VARNING, x2 = MITT + v * RESA, puls = 0.5 + 0.5 * Math.sin(t * 14);
      g.fillStyle = rgba(i.farg[zonLag], 0.12 + 0.28 * djup * puls); g.fillRect(Math.min(x1, x2), MARK + 2, Math.abs(x2 - x1), 42);
      g.fillStyle = rgba(i.farg[zonLag], 0.35 + 0.5 * puls); g.fillRect(x2 - 4, MARK - 8, 8, 52);
    }

    // Arenan klipps mot tavlan: vid en vinst kliver de bakersta dragarna ut över kanten i stället för att rita utanför.
    g.save(); rundRekt(g, 8, 8, B - 16, H - 16, 30); g.clip(); g.translate(sx, sy);
    // Spänningen: slakt rep när ingen drar, sträckt under rundan.
    const span = iRunda ? Math.min(1, 0.35 + 0.25 * (tag[1] + tag[2])) : 0;
    const scen = { knutX, sag: iRunda ? 8 - 6 * span : 16, vag };
    const y = repForm(scen);

    // Figurernas lutning: lagets tag, minus det som drar dem framåt.
    const lutFor = lag => {
      if (sc.fas === 'avgjort') {
        const e = Math.min(1, sc.efter / 650), ease = 1 - Math.pow(1 - e, 3), v = k.vinnare;
        const fore = 0.55;
        if (!v) return fore - 0.1 * ease;
        return v === lag ? fore + (1.0 - fore) * ease : fore + (-0.32 - fore) * ease;
      }
      if (!iRunda) return 0.14 + 0.035 * Math.sin(klocka * 1.7 + lag * 2);
      const mot = Math.max(0, lag === 1 ? fart : -fart);
      return Math.max(-0.2, Math.min(0.92, 0.55 + 0.12 * Math.min(2.2, tag[lag]) - 0.6 * Math.min(1, mot * 1.6)));
    };
    // Laget som drar knuten mot sin linje backar mot tavlans kant: där trängs dragarna ihop i stället för att kliva ut
    // ur bild.
    const figurer = [], tryckt = [0, Math.max(0, -x), Math.max(0, x)];
    let avstand = f => 66 + 48 * f;
    for (const lag of [1, 2]) {
      avstand = f => 66 + 48 * f * (1 - 0.15 * tryckt[lag]);
      const bort = lag === 1 ? -1 : 1, n = sd.antal[lag], visa = Math.max(1, Math.min(3, n)), lut = lutFor(lag), lf = i.farg[lag];
      const ansikten = sd.basta[lag];
      // Bakifrån och fram, så att den främsta ritas överst.
      for (let f = visa - 1; f >= 0; f--) {
        const hx = knutX + bort * avstand(f), hy = y(hx);
        const fot = (knutX - MITT) * 0.22 + f * 1.9 + lag;
        const r = figur(g, hx, hy, bort, lut - f * 0.03, lf, fot, n ? 1 : 0.35);
        figurer.push({ huv: r.huv, hand: r.hand, d: ansikten[f] || null, lf, alfa: n ? 1 : 0.35 });
      }
      const ax = knutX + bort * avstand(visa - 1);
      repAnde(g, ax + bort * 4, y(ax), bort);
    }
    const ytter = lag => 66 + 48 * (Math.max(1, Math.min(3, sd.antal[lag])) - 1) * (1 - 0.15 * tryckt[lag]);
    ritaRep(g, y, knutX - ytter(1) - 4, knutX + ytter(2) + 4, knutX);
    // Händerna ovanpå repet, sedan huvudena.
    for (const f of figurer) hand(g, f.hand[0], f.hand[1], f.lf, f.alfa);
    for (const f of figurer) {
      g.globalAlpha = f.alfa;
      huvud(g, f.d, f.lf, f.huv[0], f.huv[1], 22, skala);
      g.globalAlpha = 1;
    }
    const bandVinkel = Math.max(-0.7, Math.min(0.7, -(fart * 0.9 + (k ? k.gv : 0) * 0.5)));
    ritaKnut(g, knutX, y(knutX), sc.fas === 'runda' ? bandVinkel + 0.05 * Math.sin(t * 3) : 0.05 * Math.sin(klocka * 2));
    // Rycket: en ring som slår ut från knuten.
    if (ryckAge < 0.5) {
      const e = ryckAge / 0.5;
      g.strokeStyle = `rgba(255,194,74,${0.9 * (1 - e)})`; g.lineWidth = 5 * (1 - e) + 1;
      g.beginPath(); g.arc(knutX, y(knutX), 16 + 70 * e, 0, Math.PI * 2); g.stroke();
    }
    g.restore();

    if (k && sc.fas === 'runda') ritaBlixtar(g, sd, steg, skala);
    ritaHud(g, sc, sd, skala, { x, djup, zonLag, t });
  }

  // "@namn drog!" — på lagets sida, ovanför huvudena och aldrig över repet. Den senaste står längst ner och de äldre
  // glider upp en rad när en ny kommer, så att två blixtar aldrig hamnar på varandra. Högst fyra per lag.
  function ritaBlixtar(g, sd, steg, skala) {
    // I slutspurten står bandet överst i arenan; då får blixtarna tre rader i stället för fyra.
    const k = sd.k, i = sd.i, lag = [null, [], []], visade = [null, new Set(), new Set()], rader = M.slutspurt(k, Math.floor(steg)) ? 3 : 4;
    for (let n = k.logg.length - 1; n >= 0; n--) {
      const h = k.logg[n], age = (steg - h.s) / M.HZ;
      if (age < 0) continue;
      if (age > 1.4) break;
      if (visade[h.lag].has(h.u) || lag[h.lag].length >= rader) continue;
      visade[h.lag].add(h.u);
      lag[h.lag].push({ h, age });
    }
    g.textBaseline = 'middle';
    for (const l of [1, 2]) {
      const lista = lag[l];
      if (!lista.length) continue;
      const glid = 1 - Math.pow(1 - Math.min(1, lista[0].age / 0.16), 3);
      for (let rank = lista.length - 1; rank >= 0; rank--) {
        const { h, age } = lista[rank], d = sd.perId.get(h.u), ryck = h.t === 'g';
        const alfa = (rank === 0 ? glid : 1) * (age > 1.0 ? Math.max(0, 1 - (age - 1.0) / 0.4) : 1);
        if (alfa <= 0) continue;
        g.font = `${ryck ? 900 : 700} ${ryck ? 20 : 18}px ${FONT}`;
        const ord = ryck ? ' RYCK!' : ' drog!', textN = passa(g, '@' + (d ? d.namn : 'tittare'), 170);
        const bN = g.measureText(textN).width, bO = g.measureText(ord).width, b = 34 + bN + bO + 14, hh = 28;
        const yc = 318 - rank * 33 + 33 * (1 - glid), x0 = l === 1 ? 26 + (rank % 2) * 14 : B - 26 - b - (rank % 2) * 14;
        g.globalAlpha = alfa;
        g.fillStyle = ryck ? C.guld : C.mork; rundRekt(g, x0, yc - hh / 2, b, hh, 12); g.fill();
        if (!ryck) { g.fillStyle = i.farg[l]; rundRekt(g, l === 1 ? x0 : x0 + b - 4, yc - hh / 2, 4, hh, 2); g.fill(); }
        huvud(g, d || null, i.farg[l], x0 + 18, yc, 11, skala);
        g.textAlign = 'left';
        g.fillStyle = ryck ? '#14100c' : C.text; g.fillText(textN, x0 + 34, yc + 1);
        g.fillStyle = ryck ? '#14100c' : blanda(i.farg[l], '#ffffff', 0.35); g.fillText(ord, x0 + 34 + bN, yc + 1);
        g.globalAlpha = 1;
      }
    }
  }

  // ---------- rubriken, lagen och topplistorna ----------
  function rubrik(g, i, vanster, hoger, hogerLiten, accent) {
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = C.text; g.font = `900 40px ${FONT}`; g.fillText(passa(g, i.rubrik || 'DRAGKAMP', 400), 30, 60);
    g.fillStyle = C.dampad; g.font = `600 20px ${FONT}`; g.fillText(passa(g, vanster, 440), 30, 90);
    if (hoger) { g.textAlign = 'right'; g.fillStyle = accent || C.text; g.font = `900 44px ${FONT}`; g.fillText(hoger, B - 30, 62); }
    if (hogerLiten) { g.textAlign = 'right'; g.fillStyle = accent || C.dampad; g.font = `${accent ? 800 : 600} 18px ${FONT}`; g.fillText(hogerLiten, B - 30, 90); }
  }
  // Lagets skylt: siffran man skriver för att gå med, namnet, antalet och — när det gäller — varför ett drag väger mer.
  function lagSkylt(g, i, lag, n, extra, framhav) {
    const v = lag === 1, x0 = v ? 30 : 366, b = 324, y0 = 110, h = 72, f = i.farg[lag];
    g.fillStyle = rgba(f, framhav ? 0.26 : 0.13); rundRekt(g, x0, y0, b, h, 14); g.fill();
    g.fillStyle = f; rundRekt(g, v ? x0 : x0 + b - 52, y0 + 12, 48, 48, 11); g.fill();
    g.fillStyle = textPa(f); g.font = `900 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(lag), v ? x0 + 24 : x0 + b - 28, y0 + 37);
    g.textAlign = v ? 'left' : 'right'; g.textBaseline = 'alphabetic';
    const tx = v ? x0 + 64 : x0 + b - 64;
    g.fillStyle = C.text; g.font = `900 28px ${FONT}`; g.fillText(passa(g, i.namn[lag].toLocaleUpperCase('sv-SE'), 240), tx, y0 + 34);
    g.font = `600 18px ${FONT}`;
    const bas = n === 1 ? '1 dragare' : n + ' dragare';
    if (extra) {
      // Läses alltid "12 dragare · ×1,4 per drag", också på högerskylten där texten står mot högerkanten.
      const bb = g.measureText(bas + ' · ').width;
      g.font = `800 18px ${FONT}`;
      const et = passa(g, extra, 240 - bb), be = g.measureText(et).width;
      g.textAlign = 'left';
      const x1 = v ? tx : tx - bb - be;
      g.fillStyle = C.dampad; g.font = `600 18px ${FONT}`; g.fillText(bas + ' · ', x1, y0 + 59);
      g.fillStyle = blanda(f, '#ffffff', 0.4); g.font = `800 18px ${FONT}`; g.fillText(et, x1 + bb, y0 + 59);
    } else { g.fillStyle = C.dampad; g.fillText(bas, tx, y0 + 59); }
  }
  function topplista(g, sd, lag, rubrikText, skala) {
    const v = lag === 1, i = sd.i, f = i.farg[lag], lista = sd.basta[lag] || [];
    const kant = v ? 30 : B - 30;
    g.textBaseline = 'alphabetic'; g.textAlign = v ? 'left' : 'right';
    g.fillStyle = C.dampad; g.font = `800 15px ${FONT}`; g.fillText(rubrikText, kant, 580);
    g.fillStyle = rgba(f, 0.5); g.fillRect(v ? 30 : B - 30 - 324, 590, 324, 2);
    if (!lista.length) {
      g.fillStyle = 'rgba(168,176,186,0.7)'; g.font = `600 18px ${FONT}`;
      g.fillText('Skriv ' + lag + ' för att dra för ' + i.namn[lag], kant, 630);
      return;
    }
    lista.slice(0, 3).forEach((d, p) => {
      const ry = 624 + p * 46;
      g.textBaseline = 'middle';
      g.fillStyle = p === 0 && d.drag ? C.guld : C.dampad; g.font = `900 22px ${FONT}`; g.textAlign = 'center';
      g.fillText(d.drag ? String(p + 1) : '·', v ? 42 : B - 42, ry + 1);
      huvud(g, d, f, v ? 78 : B - 78, ry, 17, skala);
      g.textAlign = v ? 'left' : 'right';
      g.fillStyle = C.text; g.font = `${p === 0 ? 800 : 600} 21px ${FONT}`;
      g.fillText(passa(g, d.namn, d.drag ? 150 : 210), v ? 104 : B - 104, ry + 1);
      if (d.drag) { g.textAlign = v ? 'right' : 'left'; g.fillStyle = C.dampad; g.font = `600 18px ${FONT}`; g.fillText(d.drag + ' drag', v ? 326 : B - 326, ry + 1); }
    });
  }
  function kort(g, x, y, b, h) { g.fillStyle = C.kort; rundRekt(g, x, y, b, h, 22); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2; rundRekt(g, x + 1, y + 1, b - 2, h - 2, 21); g.stroke(); }
  // En kort skylt mitt i arenan, ovanför figurerna.
  function arenaSkylt(g, stor, liten, farg_) {
    g.font = `900 34px ${FONT}`;
    const b = Math.max(g.measureText(stor).width, (g.font = `600 18px ${FONT}`, g.measureText(liten || '').width)) + 56;
    kort(g, MITT - b / 2, 210, b, liten ? 92 : 62);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = farg_ || C.text; g.font = `900 34px ${FONT}`; g.fillText(stor, MITT, 254);
    if (liten) { g.fillStyle = C.dampad; g.font = `600 18px ${FONT}`; g.fillText(liten, MITT, 284); }
  }
  // Komebackfaktorn som en kort text: hur mycket ett drag i det mindre laget väger mot ett i det större.
  function faktorText(sd, lag) {
    const a = sd.antal[lag], b = sd.antal[3 - lag];
    if (!a || !b || a >= b) return '';
    const f = Math.sqrt(b / a);
    return f >= 1.15 ? '×' + tal(f) + ' per drag' : '';
  }
  function ritaHud(g, sc, sd, skala, z) {
    const i = sd.i, k = sd.k, fas_ = sc.fas, n1 = sd.antal[1], n2 = sd.antal[2];
    if (fas_ === 'vinnare') { rubrik(g, i, 'Rundan är slut', '', ''); vinnarkort(g, sc, sd, skala); return; }
    // Rubrikraden.
    if (fas_ === 'vila') rubrik(g, i, i.auto ? 'Skriv 1 eller 2 i chatten så börjar det' : 'Väntar på !dragkamp', '', '');
    else if (fas_ === 'anmalan') rubrik(g, i, 'Välj lag: skriv 1 eller 2 i chatten', tid(sc.kvar), 'till start');
    else if (fas_ === 'runda') {
      const spurt = M.slutspurt(k, Math.floor(sc.steg));
      const status = z.djup > 0 ? i.namn[z.zonLag] + ' är nära linjen' : n1 + n2 === 1 ? '1 dragare' : n1 + ' mot ' + n2 + ' drar';
      rubrik(g, i, status, tid(sc.kvar), spurt ? 'SLUTSPURT' : 'kvar', spurt ? C.guld : null);
    } else if (fas_ === 'avgjort') rubrik(g, i, k.satt === 'kant' ? 'Över linjen' : 'Tiden är ute', '0:00', '', null);
    else rubrik(g, i, sc.senaste ? (sc.senaste.vinnare ? 'Förra rundan: ' + sc.senaste.namn + ' vann' : 'Förra rundan: oavgjort') : 'Rundan är slut', i.auto ? tid(sc.kvar) : '', i.auto ? 'till nästa anmälan' : '!dragkamp startar nästa');
    // Lagskyltarna.
    const spjarn = lag => fas_ === 'runda' && z.djup > 0 && z.zonLag !== lag ? 'spjärn ×' + tal(M.SPJARN) : '';
    lagSkylt(g, i, 1, n1, spjarn(1) || (fas_ === 'runda' || fas_ === 'anmalan' ? faktorText(sd, 1) : ''), fas_ === 'runda' && z.djup > 0 && z.zonLag === 1);
    lagSkylt(g, i, 2, n2, spjarn(2) || (fas_ === 'runda' || fas_ === 'anmalan' ? faktorText(sd, 2) : ''), fas_ === 'runda' && z.djup > 0 && z.zonLag === 2);
    // Arenans skyltar.
    if (fas_ === 'vila') arenaSkylt(g, 'Välj lag i chatten', i.auto ? 'skriv 1 eller 2 – första valet gäller hela rundan' : 'streamern startar med !dragkamp');
    else if (fas_ === 'anmalan') {
      if (sc.kvar <= 3000) {
        // Nedräkningen de sista tre sekunderna: en siffra som slår in.
        const sekund = Math.ceil(sc.kvar / 1000), del = 1 - ((sc.kvar % 1000) / 1000), s_ = 1.25 - 0.25 * Math.min(1, del * 3);
        g.save(); g.translate(MITT, 262); g.scale(s_, s_);
        g.globalAlpha = Math.min(1, 1.3 - del);
        g.fillStyle = C.text; g.font = `900 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(sekund), 0, 0);
        g.restore(); g.globalAlpha = 1;
      } else arenaSkylt(g, 'Skriv 1 eller 2', 'första valet gäller hela rundan');
    } else if (fas_ === 'runda') {
      const ms = sc.steg * M.STEG_MS;
      if (ms < DRA_MS) {
        const e = ms / DRA_MS;
        g.save(); g.globalAlpha = 1 - e * e; g.translate(MITT, 262); g.scale(1 + 0.25 * e, 1 + 0.25 * e);
        g.fillStyle = C.guld; g.font = `900 88px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DRA!', 0, 0);
        g.restore();
      } else if (M.slutspurt(k, Math.floor(sc.steg))) {
        // Slutspurten: ett smalt band överst i arenan, som pulserar svagt.
        const p = 0.5 + 0.5 * Math.sin(z.t * 8);
        g.font = `900 24px ${FONT}`;
        const t1 = 'SLUTSPURT', t2 = '  drag räknas dubbelt', b1 = g.measureText(t1).width;
        g.font = `700 17px ${FONT}`; const b2 = g.measureText(t2).width, b = b1 + b2 + 36;
        g.fillStyle = C.mork; rundRekt(g, MITT - b / 2, 196, b, 36, 12); g.fill();
        g.strokeStyle = `rgba(255,194,74,${0.55 + 0.45 * p})`; g.lineWidth = 2.5; rundRekt(g, MITT - b / 2, 196, b, 36, 12); g.stroke();
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillStyle = C.guld; g.font = `900 24px ${FONT}`; g.fillText(t1, MITT - b / 2 + 18, 215);
        g.fillStyle = C.text; g.font = `700 17px ${FONT}`; g.fillText(t2, MITT - b / 2 + 18 + b1, 215);
      }
    } else if (fas_ === 'avgjort') {
      const v = k.vinnare, e = Math.min(1, sc.efter / 380), ease = 1 - Math.pow(1 - e, 3);
      const f = v ? i.farg[v] : C.oavgjort, text = v ? i.namn[v].toLocaleUpperCase('sv-SE') + ' VINNER' : 'OAVGJORT';
      g.save(); g.globalAlpha = ease;
      g.fillStyle = f; g.fillRect(8, 216, (B - 16) * ease, 74);
      g.fillStyle = textPa(f); g.font = `900 46px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(passa(g, text, B - 80), MITT, 255);
      g.restore();
    } else if (fas_ === 'paus') arenaSkylt(g, i.auto ? 'Snart en ny runda' : 'Rundan är slut', i.auto ? 'skriv 1 eller 2 när anmälan öppnar' : 'streamern startar med !dragkamp');
    // Topplistorna under marken.
    const rub = fas_ === 'vila' || fas_ === 'anmalan' ? 'NYSS MED' : 'BÄSTA DRAGARE';
    topplista(g, sd, 1, rub, skala);
    topplista(g, sd, 2, rub, skala);
    g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(MITT - 1, 604, 2, 128);
  }
  function vinnarkort(g, sc, sd, skala) {
    const i = sd.i, k = sd.k, v = k.vinnare, f = v ? i.farg[v] : C.oavgjort;
    const in_ = Math.min(1, sc.efter / 450), e = 1 - Math.pow(1 - in_, 3);
    g.save(); g.globalAlpha = e;
    g.fillStyle = '#0b0e13'; rundRekt(g, 30, 110, B - 60, H - 140, 22); g.fill();
    kort(g, 30, 110, B - 60, H - 140);
    g.save(); rundRekt(g, 30, 110, B - 60, H - 140, 22); g.clip(); g.fillStyle = f; g.fillRect(30, 110, B - 60, 124); g.restore();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = textPa(f); g.font = `900 52px ${FONT}`;
    g.fillText(passa(g, v ? i.namn[v].toLocaleUpperCase('sv-SE') + ' VANN' : 'OAVGJORT', B - 120), MITT, 182);
    const tidText = tid(k.slut * M.STEG_MS);
    g.font = `700 20px ${FONT}`; g.globalAlpha = e * 0.85;
    g.fillText(!v ? 'knuten stod på mittlinjen när tiden tog slut' : k.satt === 'kant' ? 'drog knuten över linjen på ' + tidText : 'ledde när tiden tog slut', MITT, 216);
    g.globalAlpha = e;
    if (v) {
      const lista = sd.basta[v] || [];
      g.fillStyle = C.dampad; g.font = `800 16px ${FONT}`; g.fillText('LAGETS TOPP 3', MITT, 272);
      if (lista[0]) {
        const d = lista[0], up = 1 - Math.min(1, Math.max(0, (sc.efter - 200) / 400));
        g.strokeStyle = C.guld; g.lineWidth = 5; g.beginPath(); g.arc(MITT, 344 + up * 12, 50, 0, Math.PI * 2); g.stroke();
        huvud(g, d, f, MITT, 344 + up * 12, 46, skala);
        g.fillStyle = C.text; g.font = `900 34px ${FONT}`; g.fillText(passa(g, d.namn, B - 160), MITT, 434);
        g.fillStyle = C.guld; g.font = `700 20px ${FONT}`; g.fillText(d.drag + ' drag', MITT, 462);
      }
      [1, 2].forEach(p => {
        const d = lista[p];
        if (!d) return;
        const cx = p === 1 ? 210 : B - 210, syn = Math.min(1, Math.max(0, (sc.efter - 350 - p * 150) / 350));
        g.globalAlpha = e * syn;
        g.fillStyle = C.dampad; g.font = `900 22px ${FONT}`; g.fillText(String(p + 1), cx - 58, 530);
        huvud(g, d, f, cx, 522, 32, skala);
        g.fillStyle = C.text; g.font = `700 23px ${FONT}`; g.fillText(passa(g, d.namn, 230), cx, 584);
        g.fillStyle = C.dampad; g.font = `600 18px ${FONT}`; g.fillText(d.drag + ' drag', cx, 610);
      });
      g.globalAlpha = e;
    } else {
      // Oavgjort: båda lagens bästa dragare, sida vid sida.
      [1, 2].forEach(lag => {
        const d = (sd.basta[lag] || [])[0], cx = lag === 1 ? 210 : B - 210;
        g.fillStyle = i.farg[lag]; g.font = `800 16px ${FONT}`; g.fillText(i.namn[lag].toLocaleUpperCase('sv-SE'), cx, 300);
        if (!d) return;
        huvud(g, d, i.farg[lag], cx, 376, 44, skala);
        g.fillStyle = C.text; g.font = `800 26px ${FONT}`; g.fillText(passa(g, d.namn, 250), cx, 456);
        g.fillStyle = C.dampad; g.font = `600 18px ${FONT}`; g.fillText(d.drag + ' drag', cx, 482);
      });
    }
    g.fillStyle = C.dampad; g.font = `600 19px ${FONT}`;
    const totalt = k.drag[1] + k.drag[2];
    g.fillText(sd.antal[1] + ' mot ' + sd.antal[2] + ' dragare · ' + totalt + ' drag totalt', MITT, H - 62);
    g.restore();
  }

  // Förhandsbilden: en runda i slutspurten med knuten i Blås varningszon, alltid samma bild (katalogen, pixelvakten).
  const DEMO_NAMN = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Liam', 'Saga', 'Hugo', 'Wilma', 'Leo', 'Freja', 'Oscar', 'Alice', 'Lucas', 'Selma', 'Adam', 'Ines', 'Vide', 'Stella', 'Melvin', 'Tyra', 'Isak'];
  let DEMO = null;
  function demo() {
    if (DEMO) return DEMO;
    const deltagare = DEMO_NAMN.map((n, x) => ({ id: 'demo-' + x, nyck: ['demo-' + x], namn: n, bild: '', lag: x % 9 < 5 ? 1 : 2 }));
    const handelser = deltagare.map(d => ({ s: 0, t: 'm', u: d.id, lag: d.lag }));
    const r = M.slump(M.fro('dragkamp-demo#0'));
    // Jämnt i början, Blå tar över i mitten, Röda svarar i slutspurten: vid 50,8 s står knuten i varningszonen nära
    // Rödas linje och rundan pågår (provet i tests/dragkamp.test.js vaktar att den inte redan är avgjord).
    for (let s = 0; s < 52; s++) {
      const a1 = s < 20 ? 0.5 : s < 34 ? 0.3 : 0.55, a2 = s < 20 ? 0.5 : s < 34 ? 0.75 : 0.4;
      for (const d of deltagare) if (r() < (d.lag === 1 ? a1 : a2)) handelser.push({ s: Math.floor((s + r()) * M.HZ), t: 'd', u: d.id });
    }
    handelser.push({ s: Math.floor(50.6 * M.HZ), t: 'g', u: 'demo-2' });
    const k = M.skapaKorning({ fro: M.fro('dragkamp-demo'), langd: 60 * M.HZ, handelser });
    const steg = 50.8 * M.HZ;
    M.stega(k, steg);
    DEMO = { fas: 'runda', k, steg, kvar: 60000 - steg * M.STEG_MS, deltagare, klocka: 0 };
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
    if (!w || STILLA) return Object.assign({ inst: inst(w || {}), stilla: true }, demo());
    const s = lage(w), f = fas(w, nu), i = inst(w);
    return Object.assign({ inst: i, deltagare: s.deltagare, perId: perIdFor(s), senaste: s.senaste, klocka: nu }, f);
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
    if (!dold && !hitta(w.id) && typeof setTimeout === 'function') for (const ms of [0, 200, 900]) setTimeout(ritaMiniatyrer, ms);
    return `<div class="widget vyra-dragkamp${valt ? ' selected' : ''}${dold ? ' widget-hidden' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${Number(w.layer) || 1}${dold ? ';display:none' : ''}">`
      + (dold ? '' : `<canvas class="dk-duk" data-dk="${esc(w.id)}" width="${BAS_BREDD}" height="${Math.round(BAS_HOJD)}" role="img" aria-label="Dragkamp"></canvas>`)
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
  // En kort runda (30 s) med 22 testtittare: Röda drar ifrån och når varningszonen, en gåva från Blå ger ett ryck,
  // Blå tar spjärn och vänder, och slutspurten avgör. Testtittarna drar i vågor som en riktig chatt.
  const TEST_NAMN = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Liam', 'Saga', 'Hugo', 'Wilma', 'Leo', 'Freja', 'Oscar', 'Alice', 'Lucas', 'Selma', 'Adam', 'Ines', 'Vide', 'Stella', 'Melvin', 'Tyra', 'Isak'];
  const TEST_ANMALAN = 5000, TEST_LANGD = 30000;
  const TESTER = new Map();
  function stoppaTest(w) { const t = TESTER.get(String(w.id)); if (t) { t.forEach(clearTimeout); TESTER.delete(String(w.id)); } }
  function testManus(fro_) {
    const r = M.slump(fro_), ut = [];
    const lag = n => n % 2 === 0 || n === 7 ? 1 : 2;    // 12 Röda och 10 Blå
    TEST_NAMN.forEach((namn, n) => ut.push({ ms: 250 + n * 190, e: { type: 'chat', userId: 'test-' + n, username: 'test' + n, nickname: namn, comment: String(lag(n)) } }));
    // Aktivitet per sekund och lag: [Röda, Blå].
    const vag = s => s < 7 ? [0.85, 0.3] : s < 10 ? [0.45, 0.55] : s < 19 ? [0.08, 1] : s < 20 ? [0.5, 0.5] : [0.97, 0.35];
    for (let s = 0; s < 30; s++) {
      const [a1, a2] = vag(s);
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
    s.t1 = nu + TEST_ANMALAN; s.langd = TEST_LANGD;
    for (const { ms, e } of testManus(M.fro('dragkamp-test#' + nu))) tider.push(setTimeout(() => { try { hantera(w, Object.assign({ at: Date.now() }, e), Date.now()); } catch (_) {} }, ms));
    TESTER.set(String(w.id), tider);
    starta();
  }
  function starta_(w) {
    stoppaTest(w);
    const s = lage(w), f = fas(w, Date.now());
    if (s.test) Object.assign(s, tomt());
    if (f.fas === 'anmalan' && s.deltagare.length) { s.t1 = Date.now(); spara(w, true); return 'startad'; }
    if (f.fas === 'runda') return null;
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
    return `<h3>DRAGKAMP</h3><div class="template-badge">CHATTEN SKRIVER 1 ELLER 2 · LIVE</div><div hidden><input id="pt" value="Dragkamp"><input id="pv" value=""></div>`
      // Panelramen (vyra-paket-panel.js) flyttar blocken och raderna till sina sektioner med id:t; .pk-under syns bara i ramen.
      + `<div class="property-group dk-hjalp"><h4>SÅ FUNKAR DET</h4><div id="dkBlockHjalp" class="dk-hjalp"><small class="pk-under">Så funkar det</small><ol>`
      + `<li>Du eller en moderator skriver <b>!dragkamp</b> i chatten. Då öppnar anmälan och nedräkningen börjar.</li>`
      + `<li>Tittarna skriver <b>1</b> för ${esc(i.namn[1])} eller <b>2</b> för ${esc(i.namn[2])} (lagnamnet går också). Första valet gäller hela rundan, högst ${M.MAX_PER_LAG} per lag.</li>`
      + `<li>Varje chattrad drar repet åt lagets håll, en gång i sekunden per tittare. Likes drar lite, och en gåva ger ett ryck. Ingen behöver skicka gåvor för att vara med.</li>`
      + `<li>Ett litet lag drar hårdare per person, och laget som är nära att förlora tar spjärn. De sista 10 sekunderna räknas varje drag dubbelt.</li>`
      + `<li>Knuten över linjen vinner. Annars vinner laget som leder när tiden är slut. Vinnarlaget och dess tre bästa dragare visas, och efter pausen öppnar nästa anmälan.</li>`
      + `</ol></div></div>`
      + `<div class="property-group"><h4>LAGEN</h4><div id="dkBlockLag"><small class="pk-under">Lagen</small>${lagRad(1)}${lagRad(2)}<small>Tittarna kan skriva siffran eller lagnamnet. Har lagen samma namn gäller bara siffrorna.</small></div></div>`
      + `<div class="property-group"><h4>RUNDAN</h4><div id="dkBlockRunda"><small class="pk-under">Rundan</small>`
      + `<label>Anmälningstid (sekunder)<input id="dkAnmalan" type="number" min="10" max="120" value="${i.anmalan / 1000}"></label>`
      + `<label>Rundans längd (sekunder)<input id="dkLangd" type="number" min="20" max="300" value="${i.langd / 1000}"></label>`
      + `<label>Paus efter rundan (sekunder)<input id="dkPaus" type="number" min="5" max="120" value="${i.paus / 1000}"></label>`
      + kryss('dkAuto', i.auto, 'Tittarna startar själva')
      + `<small>Påslaget öppnar den första 1:an eller 2:an anmälan, och en ny anmälan öppnar av sig själv efter pausen. Avslaget öppnar bara !dragkamp från dig eller en moderator.</small></div></div>`
      + `<div class="property-group"><h4>LIKES OCH GÅVOR</h4><div id="dkBlockDrag"><small class="pk-under">Likes och gåvor</small>`
      + kryss('dkLikes', i.likes, 'Likes drar lite') + kryss('dkGavor', i.gavor, 'Gåvor ger ett ryck')
      + `<small>Gäller bara den som redan valt lag. Alla gåvor ger samma ryck – en Rose lika mycket som en Lion – högst ett var tredje sekund. Alla som skriver 1 eller 2 är med; en gåva är aldrig ett krav.</small></div></div>`
      + `<div class="property-group"><h4>TEXT</h4><label>Rubrik<input id="dkRubrik" maxlength="20" value="${esc(i.rubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="dkBlockTesta"><small class="pk-under">Testa här i studion</small><button type="button" id="dkTesta">▶ Testa en runda</button> <button type="button" id="dkStarta">Öppna anmälan</button> <button type="button" id="dkNoll">Nollställ</button><small>Testet låter 22 testtittare välja lag och dra i en kort runda på 30 sekunder, med en gåva till varje lag. Bara här i studion – i OBS styrs rundan av chatten.</small></div></div>`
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
    b.innerHTML = '<span><b>Dragkamp</b><small>Två lag drar i ett rep – chatten väljer lag med 1 eller 2 och drar med varje rad</small></span>';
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
    if ((el = q('#dkLangd'))) el.onchange = e => satt('dkLangd', klamp(Math.round(+e.target.value), 20, 300, 60));
    if ((el = q('#dkPaus'))) el.onchange = e => satt('dkPaus', klamp(Math.round(+e.target.value), 5, 120, 12));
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

  // Stillbild för pixelvakten och katalogen: en runda i slutspurten, ritas en gång och står still.
  function stilla() {
    STILLA = true;
    const dukar = document.querySelectorAll('canvas.dk-duk');
    dukar.forEach(c => { c.__dk = 0; try { ritaDuk(c, 0); } catch (_) {} });
    return document.querySelectorAll('.vyra-dragkamp').length;
  }

  window.VyraDragkamp = Object.freeze({ typ: TYP, inst, lage, fas, hantera, testa, starta: starta_, nollstall, stilla, ritaScen, demo, testManus, AVGJORT_MS, VINNARE_MS, TEST_ANMALAN, TEST_LANGD, B, H, _lage: LAGE, _korning: KORNING });
  starta();
})();
