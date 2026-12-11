// fiska.js — FISKA (David 2026-12-08). En egen widgettyp, templateFishing: ett chattspel vid en sjö i skymningen.
// En tittare skriver !fiska och flöten flyger ut med tittarens profilbild och namn. Efter några sekunder nappar det,
// fångsten plaskar upp och visas vid flöten. Sällsynta och legendariska fångster får ett eget kort mitt i bild.
//
// REGLERNA, ODDSEN OCH KVÄLLENS LÄGE LIGGER I fiska-modell.js (utan DOM, provas med node:test). Den här filen håller
// kvällen per widget, tar emot chatten, ritar på en canvas och bygger panelen och katalogkortet. Mönstret är Kulraces
// och Dragkamps: samma tidslinje ur tidsstämplar, samma lagring, samma bildruteslinga.
//
// GRATIS ATT VARA MED. !fiska räcker, och ett kast utan gåva kan bli legendariskt. Likes fyller tittarens bettmätare
// och en gåva ger ett guldbete till nästa kast — båda begränsade, se fiska-modell.js. Inga ljud (Davids regel 2026-12-02).
//
// SAMMA KVÄLL I VARJE OBS-KÄLLA. Kvällen är en vikning av händelserna på sina egna tidsstämplar (servertid). Panelens
// val (väntetid, väntan på napp, likes, gåvor, sjön öppen) blir händelser med den tid de ändrades, så att en källa som
// laddar om räknar fram samma kväll som en som stått på hela tiden. Kvällens frö och nollställningen ligger i widgeten.
//
// LÄNGRE KVÄLL (David 2026-12-11): fisketävlingar, fiskealbumet, storfisken och kvällens fisk. Reglerna ligger i
// fiska-modell.js; här ritas tävlingens ställning i topplistans hörn, dess vinnarkort, albumets "Ny art 7/24" vid
// flöten, storfiskens skugga i sjön och dragmätaren på bryggan, och kvällens fisk i raden under rubriken.
//
// RITNINGEN. En canvas per widget, en gemensam bildruteslinga. Himlen, trädraden och stugan ritas en gång till en egen
// bild per storlek; vattnet, flötena och texten varje bildruta. Slingan ritar inte när sidan eller OBS-källan är dold,
// och den står still helt när ingen fiskewidget finns. DOM:en skrivs aldrig om när chatten fiskar.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraFiska) return;
  const M = window.VyraFiskaModell;
  if (!M) { console.error('fiska-modell.js saknas — Fiska kan inte ritas'); return; }

  const TYP = 'templateFishing';
  const OVERLAY = (() => { try { return document.documentElement.classList.contains('overlay-output') || new URLSearchParams(location.search).has('overlay'); } catch (_) { return false; } })();
  const FARSKT_MS = 15000, LAGRING = 'vyra-fiska-';
  // Världen: 400 × 520, samma som widgetens bredd i en 432 bred TikTok-duk. En pixel i världen är en pixel i widgeten
  // vid standardstorleken, så att minsta text (16) är 16 px i sändningen. Uppifrån: himlen med rubriken och kvällens
  // topp, sjön med åtta platser, och bryggan längst ner med sjöns bettmätare och kön.
  const B = 400, H = 520, BAS_BREDD = 400, BAS_HOJD = 520, RADIE = 24, HORISONT = 150, BRYGGA = 474;
  // Åtta platser i tre rader: tre längst bort, två i mitten mellan dem och tre närmast. Varje plats äger en ruta under
  // flöten där dess etikett står (ETIKETT_B bred, högst tre rader). Rutorna överlappar aldrig varandra eller någon
  // annan plats flöte, oavsett vad som står i dem: de är bestämda i förväg, inte efter texten.
  const PLATS = Object.freeze([
    { x: 68, y: 176, s: 0.86 }, { x: 200, y: 176, s: 0.86 }, { x: 332, y: 176, s: 0.86 },
    { x: 134, y: 280, s: 0.93 }, { x: 266, y: 280, s: 0.93 },
    { x: 68, y: 384, s: 1 }, { x: 200, y: 384, s: 1 }, { x: 332, y: 384, s: 1 },
  ]);
  const KANT = 8, ETIKETT_B = 126, ETIKETT_TEXT = 114, RAD_H = 17, ETIKETT_RADER = 3, ETIKETT_DY = 21;
  const ETIKETT_H = ETIKETT_RADER * RAD_H + 6;
  // Etikettens ruta för en plats: centrerad under flöten, men aldrig ut över kortets kant.
  const etikettRuta = p => { const x = Math.max(KANT + ETIKETT_B / 2, Math.min(B - KANT - ETIKETT_B / 2, p.x)); return { x0: x - ETIKETT_B / 2, y0: p.y + ETIKETT_DY, x1: x + ETIKETT_B / 2, y1: p.y + ETIKETT_DY + ETIKETT_H, x }; };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  // Samma säkra bildhantering som kulrace.js och dragkamp.js: VyraSafe när den finns, annars bara http(s), assets/ och /api/.
  const MAX_BILD = 4096;
  const sakerBild = s => { try { return window.VyraSafe && window.VyraSafe.src ? window.VyraSafe.src(String(s || ''), '') : (/^(https?:|assets\/|\/api\/)/.test(String(s || '')) ? String(s) : ''); } catch (_) { return ''; } };
  const kortBild = s => { const b = sakerBild(s); return b.length <= MAX_BILD ? b : ''; };
  const namnAv = e => String((e && (e.nickname || e.displayName || e.username || e.uniqueId)) || 'Tittare').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || 'Tittare';
  const inst = w => {
    const nappMin = Math.round(klamp(w && w.fsNappMin, 2, 29, 4));
    return {
      rubrik: String(w && w.fsRubrik != null ? w.fsRubrik : 'FISKA').slice(0, 20),
      vila: Math.round(klamp(w && w.fsVila, 10, 600, 30)) * 1000,
      nappMin: nappMin * 1000,
      nappMax: Math.round(klamp(w && w.fsNappMax, nappMin + 1, 30, Math.max(nappMin + 1, 8))) * 1000,
      likes: !(w && w.fsLikes === false),
      gavor: !(w && w.fsGavor === false),
      tavling: [0, 3, 5, 10].includes(Number(w && w.fsTavling)) ? Number(w.fsTavling) * 60000 : 300000,
      stor: !(w && w.fsStor === false),
      kvallens: !(w && w.fsKvallens === false),
      oppen: !(w && w.fsOppen === false),
      fro: String(w && w.fsFro != null && w.fsFro !== '' ? w.fsFro : 'kväll-1').slice(0, 40),
      nollAt: Math.max(0, Number(w && w.fsNollAt) || 0),
      instAt: Math.max(0, Number(w && w.fsInstAt) || 0),
      oppenAt: Math.max(0, Number(w && w.fsOppenAt) || 0),
    };
  };
  const modellInst = i => M.rensaInst({ vila: i.vila, nappMin: i.nappMin, nappMax: i.nappMax, likes: i.likes, gavor: i.gavor, tavling: i.tavling, stor: i.stor, kvallens: i.kvallens });

  // ---------- kvällen per widget ----------
  // { nyckel: frö|nollställning, kv: kvällen, folk: Map(u -> { namn, bild }), alias: Map('u:handtag' -> 'id:…'),
  //   test: { kv, folk, slut } | null, sig: panelvalen som senast synkats }
  const STAT = new Map();
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  const MAX_FOLK = 3000;
  function lasFolk(lista) {
    const m = new Map();
    for (const x of Array.isArray(lista) ? lista.slice(-MAX_FOLK) : []) if (Array.isArray(x) && typeof x[0] === 'string') m.set(x[0].slice(0, 70), { namn: String(x[1] || 'Tittare').slice(0, 24), bild: kortBild(x[2]) });
    return m;
  }
  function stat(w) {
    const id = String(w.id), i = inst(w), nyckel = i.fro + '|' + i.nollAt;
    let st = STAT.get(id);
    if (!st || st.nyckel !== nyckel) {
      let sp = null;
      try { sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null'); } catch (_) {}
      const fran = sp && sp.nyckel === nyckel && sp.data ? sp.data : null;
      st = { nyckel, kv: M.skapaKvall(Object.assign({ fro: i.fro, nollAt: i.nollAt }, fran || {})), folk: fran ? lasFolk(sp.folk) : new Map(), alias: new Map(), test: st && st.test, sig: '' };
      if (!fran) { try { localStorage.removeItem(LAGRING + id); } catch (_) {} }
      STAT.set(id, st);
    }
    synka(w, st, i);
    return st;
  }
  // Panelens val in i kvällen som händelser på den tid de ändrades. Alla källor har samma widgetfält, så alla lägger in
  // samma händelse.
  function synka(w, st, i) {
    const sig = [i.vila, i.nappMin, i.nappMax, i.likes, i.gavor, i.tavling, i.stor, i.kvallens, i.instAt, i.oppen, i.oppenAt].join('|');
    if (st.sig === sig) return;
    st.sig = sig;
    const kv = st.kv, mi = modellInst(i), golv = Math.max(1, kv.nollAt);
    if (!M.sammaInst(kv.s.inst, mi)) {
      const at = Math.max(i.instAt, golv);
      if (!kv.handelser.some(h => h.t === 'i' && h.at === at && M.sammaInst(h.inst, mi))) M.laggTill(kv, { at, t: 'i', inst: mi });
    }
    if (i.oppenAt || !i.oppen) {
      const at = Math.max(i.oppenAt, golv), t = i.oppen ? 'o' : 's';
      if (!kv.handelser.some(h => h.t === t && h.at === at && h.u === '#panel')) M.laggTill(kv, { at, t, u: '#panel' });
    }
  }
  let sparTimer = 0;
  const sparaKo = new Set();
  function spara(w, direkt) {
    sparaKo.add(String(w.id));
    const gor = () => {
      sparTimer = 0;
      for (const id of sparaKo) {
        const st = STAT.get(id);
        if (!st) continue;
        const folk = [...st.folk.entries()].slice(-MAX_FOLK).map(([u, f]) => [u, f.namn, f.bild]);
        try { localStorage.setItem(LAGRING + id, JSON.stringify({ nyckel: st.nyckel, data: M.tillLagring(st.kv), folk })); } catch (_) {}
      }
      sparaKo.clear();
    };
    if (direkt) { clearTimeout(sparTimer); gor(); } else if (!sparTimer) sparTimer = setTimeout(gor, 1000);
  }
  // Tittarens id i kvällen: userId när händelsen har det (det är vad kastets frö bygger på), annars handtaget — eller
  // det id handtaget hört till tidigare under kvällen.
  function kanon(st, e) {
    const k = M.nycklar(e);
    if (!k.length) return '';
    if (k[0].startsWith('id:')) { if (k[1]) st.alias.set(k[1], k[0]); return k[0]; }
    return st.alias.get(k[0]) || k[0];
  }
  function minns(folk, u, e) {
    const har = folk.get(u), bild = kortBild(e.profileImage || e.profileUrl || e.avatarUrl || e.profilePictureUrl);
    const namn = (e.nickname || e.displayName || e.username || e.uniqueId) ? namnAv(e) : (har ? har.namn : 'Tittare');
    if (har && har.namn === namn && (har.bild === bild || !bild)) return;
    if (!har && folk.size >= MAX_FOLK) folk.delete(folk.keys().next().value);
    folk.set(u, { namn, bild: bild || (har ? har.bild : '') });
  }

  // En livehändelse mot en kväll, på sin egen tidsstämpel. Returnerar vad modellen sa (för proven).
  function tillKvall(st, kv, folk, e, nu) {
    const t = M.tolka(e);
    if (!t) return null;
    const at = Number(e && e.at) || (e && e.timestamp && Date.parse(e.timestamp)) || nu || Date.now();
    const u = kanon(st, e);
    if (t.start || t.stopp) return M.laggTill(kv, { at, t: t.start ? 'o' : 's', u: u || '#chatt' });
    if (!u) return null;
    if (t.kast || t.visa || e.nickname || e.profileImage || e.profileUrl) minns(folk, u, e);
    return M.laggTill(kv, t.kast ? { at, t: 'k', u } : t.visa ? { at, t: 'v', u } : t.like ? { at, t: 'l', u, n: t.antal } : { at, t: 'g', u });
  }
  function hantera(w, e, nu) {
    const st = stat(w), r = tillKvall(st, st.kv, st.folk, e, nu);
    if (r) spara(w, r === 'oppnad' || r === 'stangd-sjo');
    return r;
  }

  // ---------- bilder ----------
  const BILDER = new Map();   // url -> { img, ok, fel }
  function bild(url) {
    if (!url || typeof Image === 'undefined') return null;
    let b = BILDER.get(url);
    if (!b) {
      if (BILDER.size > 200) BILDER.delete(BILDER.keys().next().value);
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
    text: '#f3efe6', dampad: '#a9b7c4', mork: 'rgba(6,11,18,0.86)', kort: 'rgba(8,13,20,0.96)',
    flote: '#e9eef2', guld: '#ffc94a', bett: '#6fe0c2', linje: 'rgba(214,226,236,0.42)',
  };
  // Sällsyntheternas färger: silver, grön, blå och guld — samma ordning som i spel man redan känner igen, och samma i
  // etiketten, korten, samlingen och panelens oddstabell. Silvret är gråare än textens vita, så att en vanlig fångst
  // inte ser ut som ett namn.
  const SF = ['#b9c5cf', '#5fd68f', '#5aaeff', '#ffc94a'];
  const SORD = ['Vanlig', 'Ovanlig', 'Sällsynt', 'Legendarisk'];
  const FONT = 'Inter, "Segoe UI", Arial, sans-serif';
  const hex = f => [parseInt(f.slice(1, 3), 16), parseInt(f.slice(3, 5), 16), parseInt(f.slice(5, 7), 16)];
  const rgba = (f, a) => { const [r, g, b] = hex(f); return `rgba(${r},${g},${b},${a})`; };
  const blanda = (f, m, t) => { const a = hex(f), b = hex(m); return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * t).toString(16).padStart(2, '0')).join(''); };
  const nyDuk = (b, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, b); c.height = Math.max(1, h); return c; };
  function rundRekt(g, x, y, b, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath(); }
  // SÄNDNINGENS SPRÅK (vyra-sprak-sandning.js). Duken översätter varje fillText som hel sträng, men en text som
  // kortas med … eller bryts på rader här hade då bara blivit svenska bitar. Texten översätts därför FÖRE
  // mätningen, och kortningen och radbrytningen sker på engelskan. Fångsternas namn har en egen engelsk lista
  // (NAMN_EN): i den gemensamma ordlistan hade "Lake" eller "Lax" översatts också i en tittares namn.
  function sandning() { try { const S = window.VyraSandningSprak; return S && typeof S.t === 'function' ? S : null; } catch (_) { return null; } }
  const tr = text => { const S = sandning(); return S ? S.t(text) : text; };
  const NAMN_EN = {
    abborre: 'Perch', mort: 'Roach', braxen: 'Bream', gadda: 'Pike', sarv: 'Rudd', gars: 'Ruffe', loja: 'Bleak',
    stovel: 'Old boot', gos: 'Zander', sik: 'Whitefish', lake: 'Burbot', id: 'Ide', al: 'Eel', glasogon: "Bertil's glasses",
    cykel: 'Rusty bike', lax: 'Salmon', oring: 'Trout', roding: 'Char', sutare: 'Tench', kraftbur: 'Full crayfish trap',
    mal: 'Giant catfish', stor: 'Sturgeon', gaddkung: 'The Pike King', odjur: 'The Storsjö Monster'
  };
  const fnamn = f => { const S = sandning(); return S && S.current && S.current() === 'en' && NAMN_EN[f.id] ? NAMN_EN[f.id] : f.namn; };
  function passa(g, text, max) {
    text = tr(String(text));
    if (g.measureText(text).width <= max) return text;
    const t = Array.from(text);
    while (t.length > 1 && g.measureText(t.join('') + '…').width > max) t.pop();
    return t.join('') + '…';
  }
  // Radbrytning på ord, högst `rader` rader; sista raden kortas med … om texten inte ryms.
  function bryt(g, text, max, rader) {
    const ord = tr(String(text)).split(/\s+/), ut = [];
    let rad = '';
    for (let n = 0; n < ord.length; n++) {
      const prov = rad ? rad + ' ' + ord[n] : ord[n];
      if (g.measureText(prov).width <= max || !rad) { rad = prov; continue; }
      ut.push(rad); rad = ord[n];
      if (ut.length === rader - 1) { rad = ord.slice(n).join(' '); break; }
    }
    if (rad) ut.push(rad);
    return ut.slice(0, rader).map((r, n) => n === rader - 1 ? passa(g, r, max) : passa(g, r, max));
  }
  const initial = namn => Array.from(String(namn || '').replace(/^[@_.\s]+/, '') || '?')[0].toLocaleUpperCase('sv-SE');
  const hash = s => M.fro(s);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ut3 = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  const folkNamn = (folk, u) => { const f = folk && folk.get(u); return f ? f.namn : (String(u || '').replace(/^(id|u):/, '') || 'Tittare'); };
  const ordning = n => n + (n % 10 <= 2 && n % 10 >= 1 && (n % 100 < 11 || n % 100 > 12) ? ':a' : ':e');
  const PLURAL = [['vanlig', 'vanliga'], ['ovanlig', 'ovanliga'], ['sällsynt', 'sällsynta'], ['legendarisk', 'legendariska']];

  // ---------- den fasta bilden: himmel, trädrad, stuga och vattnets grund ----------
  const BAKGRUNDER = new Map();
  function ritaBakgrund(g) {
    g.save(); rundRekt(g, 0, 0, B, H, RADIE); g.clip();
    const himmel = g.createLinearGradient(0, 0, 0, HORISONT);
    himmel.addColorStop(0, '#0c1528'); himmel.addColorStop(0.5, '#1a2742'); himmel.addColorStop(0.82, '#4a4356'); himmel.addColorStop(1, '#c97a4c');
    g.fillStyle = himmel; g.fillRect(0, 0, B, HORISONT);
    // Skymningens glöd där solen nyss gått ner, bakom trädraden till höger om stugan.
    const glod = g.createRadialGradient(272, HORISONT, 4, 272, HORISONT, 190);
    glod.addColorStop(0, 'rgba(255,178,104,0.55)'); glod.addColorStop(0.35, 'rgba(232,128,84,0.22)'); glod.addColorStop(1, 'rgba(232,128,84,0)');
    g.fillStyle = glod; g.fillRect(0, 0, B, HORISONT);
    // Bortre åsen och trädraden: granar i olika höjd, bestämda av ett frö.
    const r = M.slump(M.fro('fiska-strand'));
    g.fillStyle = '#18222f';
    g.beginPath(); g.moveTo(0, HORISONT);
    for (let x = 0; x <= B; x += 20) g.lineTo(x, HORISONT - 26 - 10 * Math.sin(x / 70) - r() * 6);
    g.lineTo(B, HORISONT); g.closePath(); g.fill();
    g.fillStyle = '#0a1217';
    g.beginPath(); g.moveTo(0, HORISONT);
    for (let x = -6; x <= B + 6;) {
      const hojd = 12 + r() * 26 + (x > 90 && x < 150 ? -8 : 0), bredd = 7 + r() * 7;
      g.lineTo(x, HORISONT - 4); g.lineTo(x + bredd / 2, HORISONT - 4 - hojd); g.lineTo(x + bredd, HORISONT - 4);
      x += bredd * (0.55 + r() * 0.5);
    }
    g.lineTo(B, HORISONT); g.closePath(); g.fill();
    // Stugan: falurött med vita knutar och ett tänt fönster, nere vid strandkanten.
    const sx = 112, sy = HORISONT - 3;
    g.fillStyle = '#5a2019'; g.fillRect(sx, sy - 15, 28, 15);
    g.fillStyle = '#d9d2c4'; g.fillRect(sx, sy - 15, 2, 15); g.fillRect(sx + 26, sy - 15, 2, 15);
    g.fillStyle = '#141113'; g.beginPath(); g.moveTo(sx - 3, sy - 14); g.lineTo(sx + 14, sy - 26); g.lineTo(sx + 31, sy - 14); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,196,110,0.35)'; g.beginPath(); g.arc(sx + 18, sy - 8, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd486'; g.fillRect(sx + 15, sy - 11, 6, 5);
    g.fillStyle = '#3a2a1e'; g.fillRect(sx + 30, sy - 2, 26, 2);   // bryggan
    // Vattnet: himlens färg speglad vid horisonten, mörkare närmare.
    const vatten = g.createLinearGradient(0, HORISONT, 0, BRYGGA);
    vatten.addColorStop(0, '#3c3a4a'); vatten.addColorStop(0.08, '#22304a'); vatten.addColorStop(0.45, '#142235'); vatten.addColorStop(1, '#0a131f');
    g.fillStyle = vatten; g.fillRect(0, HORISONT, B, BRYGGA - HORISONT);
    const spegel = g.createRadialGradient(272, HORISONT, 2, 272, HORISONT, 150);
    spegel.addColorStop(0, 'rgba(255,170,100,0.32)'); spegel.addColorStop(1, 'rgba(255,170,100,0)');
    g.fillStyle = spegel; g.fillRect(0, HORISONT, B, 120);
    g.fillStyle = 'rgba(255,220,170,0.22)'; g.fillRect(0, HORISONT, B, 1.5);
    // En svag vinjett längst ner, så att etiketterna närmast har mörkt vatten bakom sig.
    const vinj = g.createLinearGradient(0, BRYGGA - 90, 0, BRYGGA);
    vinj.addColorStop(0, 'rgba(3,7,12,0)'); vinj.addColorStop(1, 'rgba(3,7,12,0.5)');
    g.fillStyle = vinj; g.fillRect(0, BRYGGA - 90, B, 90);
    // Bryggan som man fiskar från: mörka plankor tvärs över, med en ljus kant mot vattnet. Här står bettmätaren och kön.
    const bry = g.createLinearGradient(0, BRYGGA, 0, H);
    bry.addColorStop(0, '#3a2b20'); bry.addColorStop(0.18, '#2b2018'); bry.addColorStop(1, '#17110c');
    g.fillStyle = bry; g.fillRect(0, BRYGGA, B, H - BRYGGA);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 22, n = 0; x < B; x += 44 + (n++ % 3) * 9) g.fillRect(x, BRYGGA + 4, 1.5, H - BRYGGA - 4);
    g.fillStyle = 'rgba(255,214,160,0.28)'; g.fillRect(0, BRYGGA, B, 1.5);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, BRYGGA + 1.5, B, 2.5);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1.5; rundRekt(g, 0.75, 0.75, B - 1.5, H - 1.5, RADIE - 0.5); g.stroke();
  }
  function bakgrund(pxB, pxH) {
    const nyckel = pxB + 'x' + pxH;
    let b = BAKGRUNDER.get(nyckel);
    if (!b) {
      if (BAKGRUNDER.size > 4) BAKGRUNDER.clear();
      b = nyDuk(pxB, pxH);
      const g = b.getContext('2d');
      if (g) { g.scale(pxB / B, pxH / H); ritaBakgrund(g); }
      BAKGRUNDER.set(nyckel, b);
    }
    return b;
  }

  // ---------- profilbilder ----------
  const HUVUD = new Map();
  function huvudBild(u, folk, rpx, ring) {
    const f = folk && folk.get(u), img = f && bild(f.bild), nyckel = u + '|' + rpx + '|' + ring + '|' + (img ? 1 : 0);
    let s = HUVUD.get(nyckel);
    if (s) return s;
    if (HUVUD.size > 300) HUVUD.clear();
    const st = Math.ceil(rpx * 2 + 2), c = st / 2;
    s = nyDuk(st, st);
    const g = s.getContext('2d');
    if (!g) return s;
    g.save(); g.beginPath(); g.arc(c, c, rpx, 0, Math.PI * 2); g.clip();
    // Utan profilbild: initialen på en dämpad färg som är tittarens egen (bestämd av id:t).
    const ton = hash(u) % 360;
    g.fillStyle = `hsl(${ton},28%,42%)`; g.fillRect(0, 0, st, st);
    if (img) {
      const kv = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height) || 1;
      try { g.drawImage(img, ((img.naturalWidth || img.width) - kv) / 2, ((img.naturalHeight || img.height) - kv) / 2, kv, kv, c - rpx, c - rpx, rpx * 2, rpx * 2); } catch (_) {}
    } else {
      g.fillStyle = '#f4efe6'; g.font = `800 ${Math.round(rpx * 1.05)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(initial(f ? f.namn : u.replace(/^(id|u):/, '')), c, c + rpx * 0.06);
    }
    g.restore();
    g.lineWidth = Math.max(1, rpx * 0.2); g.strokeStyle = ring; g.beginPath(); g.arc(c, c, rpx - g.lineWidth / 2, 0, Math.PI * 2); g.stroke();
    HUVUD.set(nyckel, s);
    return s;
  }
  function huvud(g, u, folk, x, y, r, skala, ring) {
    const rpx = Math.max(3, Math.round(r * skala)), sp = huvudBild(u, folk, rpx, ring || C.flote), st = sp.width / skala;
    g.drawImage(sp, x - st / 2, y - st / 2, st, st);
  }

  // ---------- fångsterna ----------
  // Ritas i en ruta med mitten (cx, cy), bredden b och höjden h, med huvudet åt vänster.
  function fiskKropp(g, f, cx, cy, b, h) {
    const hl = b / 2, kh = h / 2 * (f.hog ? 1 : f.lang ? 0.62 : f.smal ? 0.55 : 0.8), sv = cx + hl * 0.62;
    const kropp = () => { g.beginPath(); g.moveTo(cx - hl, cy); g.bezierCurveTo(cx - hl * 0.7, cy - kh * 1.15, cx + hl * 0.25, cy - kh * 1.1, sv, cy - kh * 0.18); g.lineTo(sv, cy + kh * 0.18); g.bezierCurveTo(cx + hl * 0.25, cy + kh * 1.1, cx - hl * 0.7, cy + kh * 1.1, cx - hl, cy); g.closePath(); };
    // Stjärtfenan och ryggfenan bakom kroppen.
    g.fillStyle = blanda(f.farg, '#000000', 0.25);
    g.beginPath(); g.moveTo(sv - 2, cy); g.lineTo(cx + hl, cy - kh * 0.95); g.quadraticCurveTo(cx + hl * 0.86, cy, cx + hl, cy + kh * 0.95); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx - hl * 0.15, cy - kh * 0.9); g.quadraticCurveTo(cx + hl * 0.05, cy - kh * 1.55, cx + hl * 0.32, cy - kh * 0.7); g.closePath(); g.fill();
    const kr = g.createLinearGradient(0, cy - kh, 0, cy + kh);
    kr.addColorStop(0, blanda(f.farg, '#000000', 0.18)); kr.addColorStop(0.55, f.farg); kr.addColorStop(1, blanda(f.farg, '#ffffff', 0.45));
    g.fillStyle = kr; kropp(); g.fill();
    g.save(); kropp(); g.clip();
    if (f.rand) { g.fillStyle = 'rgba(20,24,12,0.38)'; for (let n = 0; n < 5; n++) { const x = cx - hl * 0.35 + n * hl * 0.2; g.fillRect(x, cy - kh, hl * 0.07, kh * 1.3); } }
    if (f.prick) { g.fillStyle = f.id === 'roding' || f.id === 'oring' ? 'rgba(255,214,170,0.7)' : 'rgba(18,20,12,0.4)'; const r = M.slump(M.fro(f.id)); for (let n = 0; n < 9; n++) { g.beginPath(); g.arc(cx - hl * 0.4 + r() * hl, cy - kh * 0.6 + r() * kh * 0.9, Math.max(0.8, kh * 0.09), 0, Math.PI * 2); g.fill(); } }
    g.restore();
    g.fillStyle = '#f4efe6'; g.beginPath(); g.arc(cx - hl * 0.72, cy - kh * 0.2, Math.max(1.2, kh * 0.16), 0, Math.PI * 2); g.fill();
    g.fillStyle = '#121212'; g.beginPath(); g.arc(cx - hl * 0.73, cy - kh * 0.2, Math.max(0.7, kh * 0.09), 0, Math.PI * 2); g.fill();
    return { hl, kh };
  }
  function ritaFangst(g, f, cx, cy, b, h) {
    if (!f) return;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    if (f.form === 'fisk' || f.form === 'krona' || f.form === 'mal') {
      const { hl, kh } = fiskKropp(g, f, cx, cy, b, h);
      if (f.form === 'mal') { g.strokeStyle = blanda(f.farg, '#000000', 0.4); g.lineWidth = Math.max(1, kh * 0.08); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx - hl * 0.92, cy + kh * 0.1); g.quadraticCurveTo(cx - hl * 1.0, cy + d * kh * 0.9, cx - hl * 0.78, cy + d * kh * 1.25); g.stroke(); } }
      if (f.form === 'krona') {
        const x0 = cx - hl * 0.82, y0 = cy - kh * 0.82, kb = hl * 0.42, kh2 = kh * 0.75;
        g.fillStyle = C.guld; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + kb, y0); g.lineTo(x0 + kb, y0 - kh2); g.lineTo(x0 + kb * 0.75, y0 - kh2 * 0.45); g.lineTo(x0 + kb * 0.5, y0 - kh2); g.lineTo(x0 + kb * 0.25, y0 - kh2 * 0.45); g.lineTo(x0, y0 - kh2); g.closePath(); g.fill();
      }
    } else if (f.form === 'al') {
      g.strokeStyle = blanda(f.farg, '#000000', 0.3); g.lineWidth = h * 0.42;
      const v = () => { g.beginPath(); for (let n = 0; n <= 24; n++) { const x = cx - b / 2 + (b * n) / 24, y = cy + Math.sin(n / 24 * Math.PI * 2.2) * h * 0.22; if (n) g.lineTo(x, y); else g.moveTo(x, y); } };
      v(); g.stroke(); g.strokeStyle = f.farg; g.lineWidth = h * 0.3; v(); g.stroke();
      g.fillStyle = '#f4efe6'; g.beginPath(); g.arc(cx - b / 2 + h * 0.18, cy - h * 0.06, Math.max(1, h * 0.07), 0, Math.PI * 2); g.fill();
    } else if (f.form === 'stovel') {
      // En gammal läderkänga: skaft, häl, tå och sula, snörning, och ett sjögräs som hänger kvar. Ritas så hög som rutan
      // och så att formen går att känna igen också i etikettens storlek.
      const sh = h * 1.15, sb = Math.min(b * 0.62, sh * 1.15), x0 = cx - sb / 2, y0 = cy - sh / 2, sk = sb * 0.46;
      g.fillStyle = f.farg;
      g.beginPath(); g.moveTo(x0 + sb * 0.04, y0); g.lineTo(x0 + sk, y0); g.lineTo(x0 + sk + sb * 0.02, y0 + sh * 0.55);
      g.quadraticCurveTo(x0 + sb * 0.78, y0 + sh * 0.56, x0 + sb * 0.97, y0 + sh * 0.78); g.quadraticCurveTo(x0 + sb * 1.02, y0 + sh * 0.88, x0 + sb, y0 + sh * 0.9);
      g.lineTo(x0, y0 + sh * 0.9); g.closePath(); g.fill();
      g.fillStyle = blanda(f.farg, '#000000', 0.3); g.fillRect(x0 + sb * 0.02, y0, sk - sb * 0.02, sh * 0.12);   // skaftets kant
      g.fillStyle = '#1d1510'; g.fillRect(x0 - sb * 0.01, y0 + sh * 0.86, sb * 1.02, sh * 0.14);           // sulan
      g.fillRect(x0 - sb * 0.01, y0 + sh * 0.8, sb * 0.22, sh * 0.2);                                       // klacken
      g.strokeStyle = 'rgba(236,222,190,0.85)'; g.lineWidth = Math.max(1, sh * 0.05);
      for (let n = 0; n < 3; n++) { const y = y0 + sh * (0.24 + n * 0.12); g.beginPath(); g.moveTo(x0 + sk * 0.55, y); g.lineTo(x0 + sk * 1.05, y + sh * 0.05); g.stroke(); }
      g.strokeStyle = 'rgba(96,150,84,0.95)'; g.lineWidth = Math.max(1, sh * 0.06);
      g.beginPath(); g.moveTo(x0 + sk * 0.4, y0 + sh * 0.02); g.quadraticCurveTo(x0 + sk * 0.1, y0 + sh * 0.3, x0 - sb * 0.06, y0 + sh * 0.42); g.stroke();
    } else if (f.form === 'glasogon') {
      const r = Math.min(b * 0.2, h * 0.42);
      g.strokeStyle = '#1b1b1b'; g.lineWidth = Math.max(1.5, r * 0.28);
      for (const d of [-1, 1]) { g.fillStyle = 'rgba(190,220,240,0.35)'; g.beginPath(); g.arc(cx + d * r * 1.25, cy, r, 0, Math.PI * 2); g.fill(); g.stroke(); }
      g.beginPath(); g.moveTo(cx - r * 0.3, cy - r * 0.2); g.quadraticCurveTo(cx, cy - r * 0.55, cx + r * 0.3, cy - r * 0.2); g.stroke();
      g.beginPath(); g.moveTo(cx - r * 2.2, cy - r * 0.3); g.lineTo(cx - r * 2.6, cy - r * 0.1); g.moveTo(cx + r * 2.2, cy - r * 0.3); g.lineTo(cx + r * 2.6, cy - r * 0.1); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = Math.max(1, r * 0.12); for (const d of [-1, 1]) { g.beginPath(); g.arc(cx + d * r * 1.25, cy, r * 0.62, -2.4, -1.7); g.stroke(); }
    } else if (f.form === 'cykel') {
      const r = Math.min(b * 0.2, h * 0.45);
      g.strokeStyle = blanda(f.farg, '#000000', 0.2); g.lineWidth = Math.max(1.5, r * 0.16);
      for (const d of [-1, 1]) { g.beginPath(); g.arc(cx + d * r * 1.35, cy + r * 0.1, r, 0, Math.PI * 2); g.stroke(); }
      g.strokeStyle = f.farg; g.lineWidth = Math.max(1.5, r * 0.2);
      g.beginPath(); g.moveTo(cx - r * 1.35, cy + r * 0.1); g.lineTo(cx - r * 0.2, cy - r * 0.7); g.lineTo(cx + r * 0.9, cy - r * 0.7); g.lineTo(cx + r * 1.35, cy + r * 0.1); g.moveTo(cx - r * 0.2, cy - r * 0.7); g.lineTo(cx + r * 0.1, cy + r * 0.1); g.lineTo(cx + r * 0.9, cy - r * 0.7); g.stroke();
      g.beginPath(); g.moveTo(cx - r * 0.35, cy - r * 0.95); g.lineTo(cx - r * 0.0, cy - r * 0.95); g.stroke();
    } else if (f.form === 'bur') {
      const x0 = cx - b * 0.36, y0 = cy - h * 0.44, bb = b * 0.72, bh = h * 0.88;
      g.fillStyle = 'rgba(30,40,34,0.55)'; rundRekt(g, x0, y0, bb, bh, bh * 0.3); g.fill();
      g.fillStyle = f.farg;
      for (const [dx, dy] of [[0.3, 0.55], [0.62, 0.42], [0.48, 0.72]]) { g.beginPath(); g.ellipse(x0 + bb * dx, y0 + bh * dy, bb * 0.11, bh * 0.12, 0.4, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(200,190,150,0.75)'; g.lineWidth = Math.max(1, h * 0.035);
      rundRekt(g, x0, y0, bb, bh, bh * 0.3); g.stroke();
      g.save(); rundRekt(g, x0, y0, bb, bh, bh * 0.3); g.clip();
      for (let x = x0 + bb / 7; x < x0 + bb; x += bb / 7) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + bh); g.stroke(); }
      for (let y = y0 + bh / 4; y < y0 + bh; y += bh / 4) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + bb, y); g.stroke(); }
      g.restore();
    } else if (f.form === 'odjur') {
      // Storsjöodjuret: tre pucklar och ett huvud ovanför vattenytan.
      const yb = cy + h * 0.32;
      g.fillStyle = f.farg;
      for (const [dx, r] of [[0.08, 0.17], [0.32, 0.14], [0.52, 0.1]]) { g.beginPath(); g.arc(cx - b / 2 + b * (0.25 + dx), yb, b * r * 0.5, Math.PI, 0); g.fill(); }
      g.beginPath(); g.moveTo(cx - b * 0.4, yb); g.quadraticCurveTo(cx - b * 0.46, cy - h * 0.45, cx - b * 0.32, cy - h * 0.42); g.quadraticCurveTo(cx - b * 0.22, cy - h * 0.4, cx - b * 0.27, cy - h * 0.28); g.quadraticCurveTo(cx - b * 0.33, cy - h * 0.2, cx - b * 0.3, yb); g.closePath(); g.fill();
      g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(cx - b * 0.34, cy - h * 0.36, Math.max(1, h * 0.04), 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(200,230,255,0.45)'; g.lineWidth = Math.max(1, h * 0.03); g.beginPath(); g.moveTo(cx - b / 2, yb); g.lineTo(cx + b / 2, yb); g.stroke();
    }
    g.restore();
  }

  // ---------- vattnet och livet på sjön ----------
  // Allt här rör sig av klockan (t i sekunder), samma i alla källor. Sjön ska leva också när ingen fiskar: dyningen
  // rullar, glittret driver, dimman glider, en fisk vänder eller hoppar var tredje sekund och en fågel flyger förbi.
  function ritaVatten(g, t, ljus) {
    // Dyningen: breda, svaga ljusband som rullar in från horisonten mot bryggan, glesare och bredare närmare.
    const DJUP = BRYGGA - HORISONT - 4;
    for (let k = 0; k < 6; k++) {
      const p = (t * 0.085 + k / 6) % 1, d = Math.pow(p, 1.7);
      const y = HORISONT + 2 + d * DJUP, h = 8 + 46 * d, a = 0.09 * Math.sin(Math.PI * p);
      if (a < 0.004) continue;
      const y0 = Math.max(HORISONT + 1, y - h / 2), y1 = Math.min(BRYGGA, y + h / 2);
      if (y1 <= y0) continue;
      const band = g.createLinearGradient(0, y0, 0, y1);
      band.addColorStop(0, 'rgba(170,196,224,0)'); band.addColorStop(0.5, `rgba(170,196,224,${a})`); band.addColorStop(1, 'rgba(170,196,224,0)');
      g.fillStyle = band; g.fillRect(0, y0, B, y1 - y0);
    }
    // Glittret: korta streck som driver och andas, tätare och kortare mot horisonten. Varma nära solens spegling.
    for (let n = 0; n < 40; n++) {
      const d = Math.pow((n + 0.5) / 40, 1.35), y = HORISONT + 5 + d * (BRYGGA - HORISONT - 14);
      const bas = (hash('glitter' + n) % 1000) / 1000, x = 14 + bas * (B - 28) + Math.sin(t * 0.42 + n * 1.7) * (5 + 13 * d);
      const l = 6 + 26 * d, a = 0.05 + 0.13 * (0.5 + 0.5 * Math.sin(t * 0.9 + n * 2.3));
      const varm = Math.max(0, 1 - Math.abs(x - 272) / 110) * (1 - d);
      g.strokeStyle = varm > 0.15 ? `rgba(255,196,140,${a + 0.12 * varm})` : `rgba(196,214,232,${a})`;
      g.lineWidth = 1 + d * 1.2;
      g.beginPath(); g.moveTo(Math.max(KANT, x - l / 2), y); g.lineTo(Math.min(B - KANT, x + l / 2), y); g.stroke();
    }
    // Stugfönstrets spegling: en darrande varm strimma rakt under stugan.
    for (let n = 0; n < 6; n++) {
      const y = HORISONT + 4 + n * 7, a = 0.22 - n * 0.032, x = 130 + Math.sin(t * 1.3 + n) * 1.5;
      g.fillStyle = `rgba(255,206,130,${Math.max(0, a)})`; g.fillRect(x - 3 + n * 0.2, y, 6 - n * 0.5, 2);
    }
    // Stjärnorna tänds en efter en i skymningen och blinkar långsamt.
    for (let n = 0; n < 40; n++) {
      const x = 12 + (hash('stjarna' + n) % 376), y = 8 + (hash('hojd' + n) % 74);
      if ((x > 214 && y < 108) || (x < 214 && y > 12 && y < 90)) continue;   // aldrig bland rubrikens eller topplistans text
      const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * (0.4 + (n % 5) * 0.13) + n));
      g.fillStyle = `rgba(240,236,220,${a})`; g.fillRect(x, y, 1.6, 1.6);
    }
    if (ljus > 0) {
      const glans = g.createLinearGradient(0, HORISONT - 60, 0, BRYGGA);
      glans.addColorStop(0, `rgba(255,201,74,${0.10 * ljus})`); glans.addColorStop(0.3, `rgba(255,201,74,${0.22 * ljus})`); glans.addColorStop(1, `rgba(255,201,74,${0.06 * ljus})`);
      g.fillStyle = glans; g.fillRect(0, HORISONT - 60, B, BRYGGA - HORISONT + 60);
    }
  }
  // Dimstråk: fyra svaga, breda slöjor som glider sakta i sidled över den bortre delen av sjön, i olika fart.
  function ritaDimma(g, t) {
    for (let k = 0; k < 4; k++) {
      const fart = 7 + k * 3.5, bredd = 150 + k * 30, y = HORISONT + 10 + k * 34 + Math.sin(t * 0.2 + k) * 4;
      const x = ((t * fart + hash('dimma' + k) % 600) % (B + bredd * 2)) - bredd;
      const a = 0.07 + 0.03 * Math.sin(t * 0.3 + k * 1.9);
      g.save(); g.translate(0, y); g.scale(1, 0.11);
      const d = g.createRadialGradient(x, 0, 0, x, 0, bredd);
      d.addColorStop(0, `rgba(200,212,226,${a})`); d.addColorStop(1, 'rgba(200,212,226,0)');
      g.fillStyle = d; g.fillRect(0, -bredd, B, bredd * 2);
      g.restore();
    }
  }
  // En fågel flyger över trädraden var sjuttonde sekund, i sju sekunder, med vingslag. Under rubriken och topplistan.
  function ritaFagel(g, t) {
    const period = 17, varar = 7, n = Math.floor(t / period), e = (t - n * period) / varar;
    if (e >= 1) return;
    const h = hash('fagel' + n), hoger = h % 2 === 0;
    const x = hoger ? lerp(-10, B + 10, e) : lerp(B + 10, -10, e), y = 112 + (h >>> 4) % 14 + Math.sin(e * 9) * 3;
    if (x < 24 || x > B - 24) return;
    const slag = Math.sin(t * 9 + n), v = 7, a = 0.85 * Math.min(1, (x - 24) / 30, (B - 24 - x) / 30);
    g.strokeStyle = `rgba(14,18,26,${a})`; g.lineWidth = 1.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - v, y - slag * 4); g.quadraticCurveTo(x - v * 0.4, y - 2 - slag * 2, x, y); g.quadraticCurveTo(x + v * 0.4, y - 2 - slag * 2, x + v, y - slag * 4); g.stroke();
  }
  // Vak: en fisk vänder i ytan var tredje sekund någonstans på sjön, och var tredje gång hoppar den först. Bestämt av
  // klockan, samma i alla källor.
  function ritaVak(g, t, alfa) {
    const steg = 2.8;
    g.globalAlpha = alfa;
    for (let n = Math.floor(t / steg) - 1; n <= Math.floor(t / steg) + 1; n++) {
      const h = hash('vak' + n), alder = (t - n * steg) * 1000 - (h % 900);   // ojämn takt, som en riktig sjö
      const x = 50 + (h % 300), y = HORISONT + 24 + ((h >>> 10) % (BRYGGA - HORISONT - 70));
      if (h % 3 === 0 && alder > -650 && alder < 0) {
        // Hoppet: en liten mörk fisk i en båge ut ur vattnet, ned där ringen sedan breder ut sig.
        const e = 1 + alder / 650, hx = x - 22 * (1 - e), hy = y - 26 * Math.sin(Math.PI * e), vinkel = -Math.cos(Math.PI * e) * 0.9;
        g.save(); g.translate(hx, hy); g.rotate(vinkel);
        g.fillStyle = 'rgba(16,24,32,0.9)'; g.beginPath(); g.ellipse(0, 0, 9, 3.2, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(8, 0); g.lineTo(13, -3.5); g.lineTo(13, 3.5); g.closePath(); g.fill();
        g.restore();
      }
      if (alder < 0) continue;
      ring(g, x, y, alder, 3000, 30, '#c6d6e4', 1.5);
      ring(g, x, y, alder - 500, 3000, 18, '#c6d6e4', 1.2);
    }
    g.globalAlpha = 1;
  }
  function ring(g, x, y, alder, varaktighet, max, farg, bredd) {
    const e = alder / varaktighet;
    if (e < 0 || e >= 1) return;
    // Ringen växer aldrig ut över sjöns kant: nära kanten blir den mindre i stället för att klippas.
    max = Math.max(0, Math.min(max + 4, x - KANT, B - KANT - x, (BRYGGA - 2 - y) / 0.32, (y - HORISONT) / 0.32) - 4);
    g.strokeStyle = rgba(farg, 0.75 * (1 - e)); g.lineWidth = (bredd || 1.6) * (1 - e * 0.6);
    g.beginPath(); g.ellipse(x, y, 4 + max * ut3(e), (4 + max * ut3(e)) * 0.32, 0, 0, Math.PI * 2); g.stroke();
  }
  // Stänket: droppar i en båge från vattenytan, bestämda av kastets id.
  function stank(g, c, x, y, alder, s) {
    const varaktighet = 850, e = alder / varaktighet;
    if (e < 0 || e >= 1) return;
    const antal = [8, 12, 16, 22][c.sall], r = M.slump(M.fro('stank' + c.id)), hojd = [26, 32, 40, 56][c.sall] * s;
    g.fillStyle = `rgba(226,238,248,${0.85 * (1 - e)})`;
    for (let n = 0; n < antal; n++) {
      const vx = (r() - 0.5) * 2 * (18 + 14 * c.sall) * s, vy = (0.6 + r() * 0.6) * hojd, st = (1.2 + r() * 1.6) * s;
      const dx = vx * e, dy = -vy * 4 * e * (1 - e);
      const px = Math.max(KANT + 3, Math.min(B - KANT - 3, x + dx));
      g.beginPath(); g.arc(px, Math.max(HORISONT - 50, y + dy), st * (1 - e * 0.4), 0, Math.PI * 2); g.fill();
    }
  }

  // ---------- en linje: flöten, etiketten och fångsten ----------
  function floteLage(c, nu, t) {
    const p = PLATS[c.plats], bob = Math.sin(t * 2.3 + c.plats * 1.37) * 1.6;
    const tc = nu - c.start;
    if (tc < M.KAST_MS) {
      // Kastet: från bryggan i en båge ut till platsen.
      const e = ut3(tc / M.KAST_MS), fx = lerp(B / 2 + (p.x - B / 2) * 0.35, p.x, e), fy = lerp(BRYGGA + 4, p.y, e) - Math.sin(Math.PI * Math.min(1, tc / M.KAST_MS)) * 46;
      return { p, x: fx, y: fy, s: p.s * (0.7 + 0.3 * e), fas: 'kast', luft: true };
    }
    if (nu < c.napp) return { p, x: p.x, y: p.y + bob, s: p.s, fas: 'vanta' };
    if (nu < c.upp) {
      const k = (nu - c.napp) / M.NAPP_MS, dopp = Math.abs(Math.sin(k * Math.PI * 3)) * 7 * (1 - k * 0.3);
      return { p, x: p.x + Math.sin(k * 40) * 1.2, y: p.y + dopp, s: p.s, fas: 'napp' };
    }
    const k = nu - c.upp, lyft = ut3(k / 320) * 8 * p.s;
    const fade = Math.max(0, Math.min(1, (c.slut - nu) / 400));
    return { p, x: p.x, y: p.y - lyft + Math.sin(t * 2.1 + c.plats) * 1.2, s: p.s, fas: 'upp', alfa: fade };
  }
  // Linan syns i kastet: den följer flöten ut från bryggan och bleknar när flöten landat. Den ritas aldrig genom en
  // etikett: etiketternas rutor är urklippta (se ritaScen).
  function ritaLinje(g, c, l, nu) {
    const tc = nu - c.start, synlig = tc < M.KAST_MS ? 1 : 1 - (tc - M.KAST_MS) / 600;
    if (synlig <= 0) return;
    const ax = B / 2 + (l.p.x - B / 2) * 0.35, ay = BRYGGA + 6, slak = 10;
    g.strokeStyle = C.linje; g.lineWidth = 1.2;
    g.globalAlpha = synlig * (l.dampa == null ? 1 : l.dampa);
    g.beginPath(); g.moveTo(l.x, l.y + 6 * l.s); g.quadraticCurveTo((l.x + ax) / 2 + slak * 0.4, (l.y + ay) / 2 + slak, ax, ay); g.stroke();
    g.globalAlpha = 1;
  }
  // Fångsten vid flöten: dubbelt så stor när den lyfts upp, i AVSLOJ_MS, och sedan i vanlig storlek bredvid flöten.
  const AVSLOJ_MS = 1600;
  function fangstStorlek(c, nu) {
    const k = nu - c.upp;
    return k < AVSLOJ_MS ? 1 + ut3(k / 220) : 1 + Math.max(0, 1 - (k - AVSLOJ_MS) / 320);
  }
  function ritaFlote(g, c, l, sc, skala, nu) {
    const folk = sc.folk, s = l.s, r = 13 * s, alfa = (l.alfa == null ? 1 : l.alfa) * (l.dampa == null ? 1 : l.dampa);
    if (alfa < 0.01) return;
    g.globalAlpha = alfa;
    if (!l.luft && l.fas !== 'upp') {
      // Spegling och vattenlinje under flöten.
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(l.x, l.p.y + r * 0.95, r * 1.05, r * 0.28, 0, 0, Math.PI * 2); g.fill();
    }
    // Flötens kropp under huvudet: vit, med en röd spets som en riktig flöte.
    g.fillStyle = '#f0ebe0'; g.beginPath(); g.ellipse(l.x, l.y + r * 0.95, r * 0.42, r * 0.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d8412f'; g.beginPath(); g.ellipse(l.x, l.y + r * 1.3, r * 0.26, r * 0.16, 0, 0, Math.PI * 2); g.fill();
    if (l.fas === 'upp') {
      // Fångsten hänger bredvid flöten med huvudet mot den, på den sida där det finns plats, och svänger lite.
      const f = M.FANGST[c.f], st = fangstStorlek(c, nu), fb = 34 * s * st, fh = 14 * s * st, sida = l.p.x > B * 0.7 ? -1 : 1;
      if (nu - c.upp < AVSLOJ_MS) {
        // Ett sken i sällsynthetens färg bakom den nyss uppdragna fångsten.
        const sken = g.createRadialGradient(l.x + sida * (r + 5 + fb / 2), l.y + 4 * s, 2, l.x + sida * (r + 5 + fb / 2), l.y + 4 * s, fb * 0.62);
        sken.addColorStop(0, rgba(SF[c.sall], 0.32)); sken.addColorStop(1, rgba(SF[c.sall], 0));
        g.fillStyle = sken; g.beginPath(); g.arc(l.x + sida * (r + 5 + fb / 2), l.y + 4 * s, fb * 0.62, 0, Math.PI * 2); g.fill();
      }
      g.save(); g.translate(l.x + sida * (r + 5 + fb / 2), l.y + 4 * s); g.rotate(Math.sin(nu / 260) * 0.1); g.scale(sida, 1);
      ritaFangst(g, f, 0, 0, fb, fh); g.restore();
    }
    if (c.bete) {
      // Guldbetet glimmar runt flöten.
      const p = 0.5 + 0.5 * Math.sin(nu / 300);
      g.strokeStyle = rgba(C.guld, 0.3 + 0.4 * p); g.lineWidth = 2; g.beginPath(); g.arc(l.x, l.y, r + 6 + p * 2, 0, Math.PI * 2); g.stroke();
    }
    huvud(g, c.u, folk, l.x, l.y, r, skala, c.bete ? C.guld : C.flote);
    g.globalAlpha = 1;
  }
  // Etiketten under flöten: namnet, och under det det som händer just nu. En rad är en eller flera delar i var sin stil
  // som centreras tillsammans. Högst tre rader, högst ETIKETT_TEXT bred: den ryms alltid i platsens ruta.
  const del = (text, vikt, farg) => ({ text, font: `${vikt} 16px ${FONT}`, farg });
  function etikettRader(g, c, l, sc, nu) {
    const rader = [[del(folkNamn(sc.folk, c.u), 700, C.text)]];
    const p = sc.kv.s.folk[c.u];
    if (p && nu - p.tAt < 2200 && nu >= p.tAt && l.fas !== 'upp') {
      rader.push([del('vänta ' + Math.max(1, Math.ceil((p.tKvar - (nu - p.tAt)) / 1000)) + ' s', 600, C.dampad)]);
    } else if (l.fas === 'napp') rader.push([del('Napp!', 800, C.text)]);
    else if (l.fas === 'upp') {
      // Avslöjandet: först sällsyntheten i sitt eget ord medan fångsten visas stor, sedan fångsten och vikten.
      if (nu - c.upp < AVSLOJ_MS) {
        const ord = del(SORD[c.sall] + (c.sall ? '!' : ''), 800, SF[c.sall]);
        rader.push(c.x2 ? [ord, del(' ×2', 800, C.guld)] : [ord]);
        // Albumet: en art man inte haft förut märks medan fångsten visas stor.
        // Den allra första fångsten är alltid ny: märkningen börjar med den andra arten, där den betyder något.
        if (M.nyArt(sc.kv, c)) { const n = M.albumEfter(sc.kv, c); if (n >= 2) rader.push([del('Ny art ' + n + '/' + M.FANGSTER.length, 700, C.guld)]); }
      } else {
        rader.push(...fangstRader(g, fnamn(M.FANGST[c.f]), M.viktText(c.vikt), SF[c.sall]));
        if (c.x2 && rader.length < ETIKETT_RADER) rader.push([del('dubbla poäng', 700, C.guld)]);
      }
    } else if (c.bete) rader.push([del('guldbete', 700, C.guld)]);
    return rader;
  }
  // Fångstens namn och vikt på en rad när de ryms ("Abborre 808 g"), annars namnet på en rad och vikten på nästa, och
  // är namnet för långt bryts det mellan orden ("Bertils" / "glasögon 30 g").
  function fangstRader(g, namn, vikt, farg) {
    const n = t => del(t, 700, farg), v = t => del(t, 600, C.dampad), ryms = rad => bredd(g, rad) <= ETIKETT_TEXT || (harKnip(g) && bredd(g, rad.map(d => Object.assign({}, d, { knip: '-0.4px' }))) <= ETIKETT_TEXT);
    if (ryms([n(namn), v(' ' + vikt)])) return [[n(namn), v(' ' + vikt)]];
    if (ryms([n(namn)])) return [[n(namn)], [v(vikt)]];
    const ord = namn.split(' ');
    for (let k = ord.length - 1; k >= 1; k--) {
      const forst = ord.slice(0, k).join(' '), sen = ord.slice(k).join(' ');
      if (!ryms([n(forst)])) continue;
      return ryms([n(sen), v(' ' + vikt)]) ? [[n(forst)], [n(sen), v(' ' + vikt)]] : [[n(forst)], [n(sen)]];
    }
    return [[n(namn)], [v(vikt)]];
  }
  // Bredden på en rad. Får den inte plats knips teckenavståndet lite (högst 0,4 px per tecken) innan texten kortas.
  const harKnip = g => typeof g.letterSpacing === 'string';
  function bredd(g, rad) { let b = 0; for (const d of rad) { g.font = d.font; if (harKnip(g)) g.letterSpacing = d.knip || '0px'; b += g.measureText(d.text).width; } if (harKnip(g)) g.letterSpacing = '0px'; return b; }
  function passaRad(g, rad) {
    if (bredd(g, rad) <= ETIKETT_TEXT) return rad;
    if (harKnip(g)) { for (const d of rad) d.knip = '-0.4px'; if (bredd(g, rad) <= ETIKETT_TEXT) return rad; for (const d of rad) d.knip = ''; }
    // Ryms den ändå inte: sista delen kortas med … tills raden ryms.
    for (let i = rad.length - 1; i >= 0 && bredd(g, rad) > ETIKETT_TEXT; i--) {
      g.font = rad[i].font;
      const ovrigt = bredd(g, rad) - g.measureText(rad[i].text).width;
      rad[i].text = passa(g, rad[i].text, Math.max(12, ETIKETT_TEXT - ovrigt));
    }
    return rad;
  }
  // Etikettens läge: alltid inne i platsens ruta (etikettRuta), som bara den här platsen använder.
  function etikettYta(g, c, l, sc, nu) {
    if (l.fas === 'kast' && nu - c.start < M.KAST_MS * 0.6) return null;
    const rader = etikettRader(g, c, l, sc, nu).slice(0, ETIKETT_RADER).map(r => passaRad(g, r));
    const bredder = rader.map(r => bredd(g, r)), b = Math.min(ETIKETT_B, Math.max(...bredder) + 12);
    const ruta = etikettRuta(l.p), h = rader.length * RAD_H + 6;
    return { x0: ruta.x - b / 2, y0: ruta.y0, b, h, x: ruta.x, rader, bredder };
  }
  function ritaEtikett(g, e, c, l, nu) {
    const alfa = (l.alfa == null ? 1 : l.alfa) * (l.dampa == null ? 1 : l.dampa) * (l.fas === 'kast' ? Math.min(1, (nu - c.start - M.KAST_MS * 0.6) / (M.KAST_MS * 0.4)) : 1);
    if (alfa < 0.01) return;
    g.globalAlpha = alfa;
    g.fillStyle = C.mork; rundRekt(g, e.x0, e.y0, e.b, e.h, 7); g.fill();
    // Sällsyntheten som kant runt etiketten så länge fångsten syns: samma färg som ordet och fångstens namn.
    if (l.fas === 'upp') { g.strokeStyle = rgba(SF[c.sall], 0.85); g.lineWidth = 1.6; rundRekt(g, e.x0 + 0.8, e.y0 + 0.8, e.b - 1.6, e.h - 1.6, 6.5); g.stroke(); }
    else if (c.bete) { g.strokeStyle = rgba(C.guld, 0.55); g.lineWidth = 1.2; rundRekt(g, e.x0 + 0.6, e.y0 + 0.6, e.b - 1.2, e.h - 1.2, 6.5); g.stroke(); }
    g.textAlign = 'left'; g.textBaseline = 'middle';
    e.rader.forEach((r, n) => {
      let xx = e.x - e.bredder[n] / 2;
      for (const d of r) {
        g.font = d.font; if (harKnip(g)) g.letterSpacing = d.knip || '0px';
        g.fillStyle = d.farg; g.fillText(d.text, xx, e.y0 + 3 + RAD_H / 2 + n * RAD_H + 0.5);
        xx += g.measureText(d.text).width;
      }
    });
    if (harKnip(g)) g.letterSpacing = '0px';
    g.globalAlpha = 1;
  }

  // ---------- rubriken, raden under och topplistan ----------
  const kfText = (kv, nu) => 'Kvällens fisk: ' + fnamn(M.FANGST[M.kvallensFisk(kv.fro, nu)]) + ' ger dubbla poäng';
  function regler(i, kv, nu) {
    if (!kv.s.oppen) return ['Sjön är stängd just nu', 'Streamern öppnar sjön med !fiskestart'];
    const mi = kv.s.inst, kf = mi.kvallens ? kfText(kv, nu) : null;
    const r = ['Skriv !fiska i chatten för att kasta'];
    if (kf) r.push(kf);
    if (mi.tavling) r.push(M.tavlingNu(kv, nu) ? 'Tävling pågår – flest poäng vinner' : 'Nästa !fiska startar en tävling');
    if (i.likes) r.push('Likes fyller sjöns bettmätare');
    if (i.gavor) r.push('En gåva ger guldbete till nästa kast');
    r.push('Gåvor behövs aldrig för att fiska');
    if (kf) r.push(kf);
    if (mi.stor && mi.likes) r.push('Storfisken: tappa tillsammans när den nappar');
    r.push('!album visar dina arter av ' + M.FANGSTER.length, 'Ett kast var ' + Math.round(mi.vila / 1000) + ':e sekund per person');
    return r;
  }
  function medText(g, m, folk) {
    if (m.typ === 'bete') return passa(g, folkNamn(folk, m.u), 110) + ' har guldbete till nästa kast';
    if (m.typ === 'oppen') return 'Sjön är öppen – skriv !fiska';
    if (m.typ === 'stangd') return 'Sjön är stängd';
    if (m.typ === 'full') return 'Sjön är full – vänta en stund';
    if (m.typ === 'album') return passa(g, folkNamn(folk, m.u), 110) + (m.x === 'alla' ? ' har hela albumet!' : ' har alla ' + PLURAL[m.x][1] + '!');
    return '';
  }
  const BYTE_MS = 170;   // en rad tonar ut på 170 ms och nästa in på 170 ms: kort, och aldrig två rader på varandra
  function ritaRubrik(g, sc, nu, legend) {
    const i = sc.inst, kv = sc.kv;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = C.text; g.font = `900 26px ${FONT}`; g.fillText(passa(g, i.rubrik || 'FISKA', 180), 20, 38);
    // Raden under rubriken: upptakten till en legendarisk fångst, ett meddelande när något händer, annars en regel i
    // taget som byts var sjätte sekund.
    g.font = `600 16px ${FONT}`;
    const m = M.meddelandeVid(kv, nu);
    let text, alfa = 1, farg = '#dfe7ee';
    const st = M.storNu(kv, nu), kfDel = nu - Math.floor(nu / M.KF_MS) * M.KF_MS;
    if (legend && legend.fore) { text = 'Något stort nappar!'; farg = C.guld; alfa = Math.min(1, (nu - legend.c.napp) / BYTE_MS); }
    else if (st) { text = nu < st.at ? 'Storfisken nappar!' : 'Storfisken! Tappa på skärmen – alla drar'; farg = C.guld; alfa = Math.min(1, (nu - st.at + M.STOR_UPPTAKT) / BYTE_MS); }
    else if (m) { text = medText(g, m, sc.folk); farg = m.typ === 'bete' || m.typ === 'album' ? C.guld : C.text; alfa = Math.min(1, (nu - m.start) / BYTE_MS, (m.start + M.MED_MS - nu) / BYTE_MS); }
    else if (kv.s.inst.kvallens && kv.s.oppen && kfDel < 8000) { text = 'Ny kvällens fisk: ' + fnamn(M.FANGST[M.kvallensFisk(kv.fro, nu)]) + ' ×2'; farg = C.guld; alfa = Math.min(1, kfDel / BYTE_MS, (8000 - kfDel) / BYTE_MS); }
    else {
      const r = regler(i, kv, nu), steg = 6000, n = Math.floor(nu / steg), del = nu - n * steg;
      text = r[n % r.length]; alfa = Math.min(1, del / BYTE_MS, (steg - del) / BYTE_MS);
    }
    if (alfa <= 0.01) return;
    const bas = g.globalAlpha;
    g.globalAlpha = bas * Math.min(1, alfa); g.fillStyle = farg;
    bryt(g, text, 190, 2).forEach((rad, n) => g.fillText(rad, 20, 62 + n * 19));
    g.globalAlpha = bas;
  }
  const TOPP_X = 230;
  const klockText = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function ritaTopp(g, sc, nu) {
    // Under en tävling står tävlingens ställning här, med tiden kvar; annars kvällens topp.
    const tv = sc.topp ? null : M.tavlingNu(sc.kv, nu);
    const lista = sc.topp || (tv ? M.tavlingTopp(sc.kv, tv, nu, 3) : M.topp(sc.kv, nu, 3)), h = B - 20;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'right'; g.font = `700 16px ${FONT}`;
    if (tv) { g.fillStyle = C.guld; g.fillText('Tävling ' + tv.nr + ' · ' + klockText(tv.slut - nu), h, 30); }
    else { g.fillStyle = '#a9b9c7'; g.fillText('Kvällens topp', h, 30); }
    if (!lista.length) { g.fillStyle = 'rgba(196,208,219,0.8)'; g.font = `600 16px ${FONT}`; g.fillText('Ingen fångst än', h, 54); return; }
    const medaljer = ['#ffc94a', '#d5dde4', '#d39a6a'];
    lista.forEach((x, n) => {
      const y = 54 + n * 22;
      g.textAlign = 'right'; g.fillStyle = C.text; g.font = `700 16px ${FONT}`;
      const pt = x.p + ' p', bp = g.measureText(pt).width; g.fillText(pt, h, y);
      g.textAlign = 'left'; g.fillStyle = medaljer[n]; g.font = `800 16px ${FONT}`; g.fillText(String(n + 1), TOPP_X, y);
      g.fillStyle = '#e6ecf1'; g.font = `600 16px ${FONT}`; g.fillText(passa(g, folkNamn(sc.folk, x.u), h - bp - 10 - (TOPP_X + 16)), TOPP_X + 16, y);
    });
  }

  // ---------- bryggan: sjöns bettmätare och kön ----------
  // Bettmätaren är gemensam: varje like i chatten fyller den, och den pulserar när likes kommer in. Kön står till vänster.
  function likePuls(kv, nu) {
    const h = kv.handelser;
    let puls = 0, antal = 0;
    for (let i = h.length - 1; i >= 0; i--) {
      const x = h[i];
      if (x.at > nu) continue;
      if (nu - x.at > 900) break;
      if (x.t === 'l') { puls = Math.max(puls, 1 - (nu - x.at) / 900); antal += x.n || 1; }
    }
    return { puls, antal };
  }
  function ritaBrygga(g, sc, nu, t) {
    const kv = sc.kv, y = BRYGGA + (H - BRYGGA) / 2 + 1;
    let x = 18;
    g.textBaseline = 'middle';
    const ko = M.iKo(kv, nu);
    if (ko > 0) {
      g.font = `800 16px ${FONT}`;
      const text = ko + ' i kö', tb = g.measureText(text).width + 18;
      g.fillStyle = 'rgba(255,240,220,0.13)'; rundRekt(g, x, y - 13, tb, 26, 8); g.fill();
      g.fillStyle = C.text; g.textAlign = 'left'; g.fillText(text, x + 9, y);
      x += tb + 14;
    }
    if (!sc.inst.likes) {
      if (!ko) { g.font = `700 16px ${FONT}`; g.fillStyle = '#dfe7ee'; g.textAlign = 'center'; g.fillText(sc.kv.s.oppen ? 'Skriv !fiska i chatten' : 'Sjön är stängd', B / 2, y); }
      return;
    }
    const st = M.storNu(kv, nu);
    if (st) { ritaStorMatare(g, st, nu, t, x, y); return; }
    const bett = M.bettVid(kv, nu), { puls } = likePuls(kv, nu);
    g.font = `700 16px ${FONT}`; g.fillStyle = '#e6edf2'; g.textAlign = 'left';
    const etikett = 'Bett i sjön';
    g.fillText(etikett, x, y); x += g.measureText(etikett).width + 12;
    g.font = `800 18px ${FONT}`;
    const pb = g.measureText('100 %').width, bx0 = x, bx1 = B - 18 - pb - 10, bh = 12 + 4 * puls;
    // Röret: ett mörkt spår, och vattnet som fyller det.
    g.fillStyle = 'rgba(255,255,255,0.10)'; rundRekt(g, bx0, y - bh / 2, bx1 - bx0, bh, bh / 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1; rundRekt(g, bx0 + 0.5, y - bh / 2 + 0.5, bx1 - bx0 - 1, bh - 1, bh / 2); g.stroke();
    const fb = (bx1 - bx0) * bett;
    if (fb > 0.5) {
      const fyll = g.createLinearGradient(bx0, 0, bx0 + fb, 0);
      fyll.addColorStop(0, '#2fa58a'); fyll.addColorStop(1, C.bett);
      g.save();
      if (puls > 0) { g.shadowColor = rgba(C.bett, 0.8); g.shadowBlur = 14 * puls; }
      g.fillStyle = fyll; rundRekt(g, bx0, y - bh / 2, Math.max(bh, fb), bh, bh / 2); g.fill();
      g.shadowBlur = 0; g.shadowColor = 'transparent';
      // Strömmen: ljusa streck som glider genom fyllningen, så att mätaren lever.
      rundRekt(g, bx0, y - bh / 2, Math.max(bh, fb), bh, bh / 2); g.clip();
      g.fillStyle = 'rgba(255,255,255,0.28)';
      for (let k = 0; k < 4; k++) { const sx = bx0 + ((t * 46 + k * 37) % Math.max(20, fb + 10)) - 8; g.fillRect(Math.max(bx0, sx), y - bh / 2, 5, bh); }
      g.restore();
    }
    // Bubblor som stiger ur mätaren när likes kommer in.
    if (puls > 0) {
      const r = M.slump(M.fro('likebubbla' + Math.floor(nu / 900)));
      for (let k = 0; k < 5; k++) {
        const e = 1 - puls, bx = bx0 + Math.min(Math.max(fb, 8), bx1 - bx0) * r(), by = y - bh / 2 - 2 - e * 14 * (0.6 + r() * 0.6);
        g.fillStyle = `rgba(200,250,236,${0.8 * puls})`; g.beginPath(); g.arc(bx, Math.max(BRYGGA + 4, by), 1.8, 0, Math.PI * 2); g.fill();
      }
    }
    g.save(); g.translate(B - 18, y); g.scale(1 + 0.14 * puls, 1 + 0.14 * puls);
    g.textAlign = 'right'; g.font = `800 18px ${FONT}`; g.fillStyle = bett > 0.005 ? C.bett : '#9fb0bf';
    g.fillText(Math.round(bett * 100) + ' %', 0, 0);
    g.restore();
  }

  // Storfiskens dragmätare: ersätter bettmätaren medan storfisken drar. Likes fyller den mot målet; tiden står till höger.
  function ritaStorMatare(g, st, nu, t, x, y) {
    const drag = Math.min(st.mal, st.drag), andel = drag / st.mal;
    g.font = `800 16px ${FONT}`; g.fillStyle = C.guld; g.textAlign = 'left';
    const etikett = 'Storfisken';
    g.fillText(etikett, x, y); x += g.measureText(etikett).width + 12;
    g.font = `800 18px ${FONT}`;
    const tid = nu < st.at ? '' : Math.max(0, Math.ceil((st.slut - nu) / 1000)) + ' s';
    const pb = g.measureText('30 s').width, bx0 = x, bx1 = B - 18 - pb - 10, bh = 14;
    g.fillStyle = 'rgba(255,255,255,0.10)'; rundRekt(g, bx0, y - bh / 2, bx1 - bx0, bh, bh / 2); g.fill();
    g.strokeStyle = rgba(C.guld, 0.5); g.lineWidth = 1; rundRekt(g, bx0 + 0.5, y - bh / 2 + 0.5, bx1 - bx0 - 1, bh - 1, bh / 2); g.stroke();
    const fb = (bx1 - bx0) * andel;
    if (fb > 0.5) {
      const fyll = g.createLinearGradient(bx0, 0, bx0 + fb, 0);
      fyll.addColorStop(0, '#d9932c'); fyll.addColorStop(1, C.guld);
      g.fillStyle = fyll; rundRekt(g, bx0, y - bh / 2, Math.max(bh, fb), bh, bh / 2); g.fill();
    }
    g.textAlign = 'center'; g.font = `800 16px ${FONT}`; g.fillStyle = C.text;
    g.fillText(nu < st.at ? 'Den nappar…' : drag + ' / ' + st.mal, (bx0 + bx1) / 2, y - 18);
    g.textAlign = 'right'; g.font = `800 18px ${FONT}`; g.fillStyle = C.guld; g.fillText(tid, B - 18, y);
  }
  // Storfiskens skugga: en stor mörk fisk som cirklar under ytan mitt i sjön, närmare ytan ju mer chatten dragit.
  function ritaStorfisk(g, st, nu, t) {
    const in_ = Math.min(1, (nu - st.at + M.STOR_UPPTAKT) / M.STOR_UPPTAKT), andel = Math.min(1, st.drag / st.mal);
    const cx = B / 2, cy = 300, v = t * 0.9, rx = 70 - 30 * andel, ry = 22 - 8 * andel;
    const fx = cx + Math.cos(v) * rx, fy = cy + Math.sin(v) * ry;
    g.save();
    g.globalAlpha = in_ * (0.35 + 0.35 * andel);
    g.translate(fx, fy); g.rotate(v + Math.PI / 2); g.scale(Math.sin(v) < 0 ? -1 : 1, 1);
    g.fillStyle = '#03080d';
    g.beginPath(); g.ellipse(0, 0, 46 + 14 * andel, 13 + 4 * andel, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-44 - 14 * andel, 0); g.lineTo(-66 - 16 * andel, -12); g.lineTo(-66 - 16 * andel, 12); g.closePath(); g.fill();
    g.restore();
    for (let n = 0; n < 3; n++) ring(g, cx, cy, ((nu - st.at + M.STOR_UPPTAKT) + n * 700) % 2100, 2100, 90, '#e6eef5', 1.6);
  }

  // ---------- inbjudan när sjön är tom ----------
  // Ingen flöte i vattnet: en ensam flöte guppar mitt på sjön och texten säger vad man gör. Den tonar in när den sista
  // flöten försvunnit och ut när nästa kast landar.
  function inbjudanAlfa(kv, nu) {
    const k = kv.s.kast;
    let senast = 0;
    for (let i = k.length - 1, stopp = Math.max(0, k.length - 120); i >= stopp; i--) {
      const c = k[i];
      if (c.start <= nu && nu < c.slut) return 0;
      if (c.slut <= nu) senast = Math.max(senast, c.slut);
    }
    return senast ? Math.min(1, (nu - senast) / 600) : 1;
  }
  function ritaInbjudan(g, sc, t, alfa) {
    if (alfa <= 0.01) return;
    const cx = B / 2, fy = 262 + Math.sin(t * 2.1) * 2.2, puls = 0.5 + 0.5 * Math.sin(t * 2.2);
    g.globalAlpha = alfa;
    // Ringar som breder ut sig från den ensamma flöten.
    for (let n = 0; n < 2; n++) ring(g, cx, 274, ((t * 1000) + n * 1100) % 2200, 2200, 44, '#d4e2ee', 1.4);
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(cx, 276, 14, 3.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d8412f'; g.beginPath(); g.ellipse(cx, fy - 4, 7, 9, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f0ebe0'; g.beginPath(); g.ellipse(cx, fy + 7, 7, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f0ebe0'; g.fillRect(cx - 1, fy - 20, 2, 9);
    const oppen = sc.kv.s.oppen;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.save(); g.translate(cx, 326); const sk = 1 + 0.03 * puls; g.scale(sk, sk);
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 10;
    g.fillStyle = C.text; g.font = `900 32px ${FONT}`; g.fillText(oppen ? 'Skriv !fiska' : 'Sjön är stängd', 0, 0);
    g.restore();
    g.fillStyle = '#c9d5df'; g.font = `600 17px ${FONT}`; g.textAlign = 'center';
    g.fillText(oppen ? 'i chatten för att kasta' : 'Streamern öppnar med !fiskestart', cx, 352);
    g.globalAlpha = 1;
  }

  // ---------- den legendariska upptakten ----------
  // Från nappet: sjön mörknar och vattnet virvlar kring flöten. När fångsten kommer upp bryter den ytan, stor, med stänk
  // och ett ljus ur vattnet. Kortet kommer UPPTAKT_MS senare. Under tiden släcks alla andra flöten och etiketter helt.
  const ATER_MS = 450;
  function legendVid(kv, nu) {
    const k = kv.s.kast, plan = M.kortplan(kv).lista;
    for (let i = k.length - 1, stopp = Math.max(0, k.length - 120); i >= stopp; i--) {
      const c = k[i];
      if (c.sall !== 3 || nu < c.napp - 200) continue;
      const kort = plan.find(x => x.id === c.id) || null, slut = kort ? kort.slut : c.upp + M.UPPTAKT_MS + 800;
      // Efter kortet tonar mörkret bort och de andra kommer tillbaka — först när kortet är helt borta.
      if (nu >= slut + ATER_MS) continue;
      const in_ = Math.min(1, Math.max(0, (nu - c.napp) / 600)), ut_ = Math.min(1, Math.max(0, (slut + ATER_MS - nu) / ATER_MS));
      return { c, kort, slut, skym: Math.min(in_, ut_), fore: !kort || nu < kort.start };
    }
    return null;
  }
  function ritaUpptakt(g, L, nu, t) {
    const c = L.c, p = PLATS[c.plats], f = M.FANGST[c.f];
    // Mörkret över sjön och himlen.
    g.fillStyle = `rgba(2,4,10,${0.5 * L.skym})`; g.fillRect(0, HORISONT, B, BRYGGA - HORISONT);
    g.fillStyle = `rgba(2,4,10,${0.28 * L.skym})`; g.fillRect(0, 0, B, HORISONT);
    // Virveln kring flöten, från nappet tills fångsten är uppe.
    const v = Math.min(1, Math.max(0, (nu - c.napp) / 700)) * Math.min(1, Math.max(0, (c.upp + 900 - nu) / 500));
    if (v > 0.01) {
      const rmax = Math.min(70, p.x - KANT - 4, B - KANT - 4 - p.x), y0 = p.y + 10;
      for (let a = 0; a < 3; a++) {
        g.strokeStyle = a === 0 ? rgba(C.guld, 0.55 * v) : `rgba(214,228,240,${0.45 * v})`; g.lineWidth = 1.6;
        g.beginPath();
        for (let k = 0; k <= 28; k++) {
          const e = k / 28, vinkel = t * 5 + a * 2.09 + e * 5.2, rr = (6 + e * (rmax - 6)) * (0.6 + 0.4 * v);
          const x = p.x + Math.cos(vinkel) * rr, y = y0 + Math.sin(vinkel) * rr * 0.3;
          if (k) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      }
    }
    // Fångsten bryter ytan.
    const e = (nu - c.upp) / 1100;
    if (e >= 0 && (!L.kort || nu < L.kort.start + 450)) {
      const px = Math.max(114, Math.min(B - 114, p.x)), yv = p.y + 12, lyft = ut3(e);
      // Ljuset ur vattnet: en mjuk, avlång glöd bakom fångsten, starkast vid ytan.
      g.save(); g.translate(px, yv); g.scale(1, 0.62);
      const glod = g.createRadialGradient(0, 0, 4, 0, 0, 150);
      glod.addColorStop(0, `rgba(255,206,96,${0.42 * Math.min(1, e * 2)})`); glod.addColorStop(1, 'rgba(255,206,96,0)');
      const gx0 = Math.max(-px, -150), gx1 = Math.min(B - px, 150), gy0 = -Math.min(150, (yv - KANT) / 0.62);
      g.fillStyle = glod; g.fillRect(gx0, gy0, gx1 - gx0, -gy0 + Math.min(150, (BRYGGA - yv) / 0.62));
      g.restore();
      for (const d of [0, 260, 520]) ring(g, px, yv, nu - c.upp - d, 1500, 90, C.guld, 2.2);
      g.save();
      g.beginPath(); g.rect(KANT, Math.max(KANT, yv - 140), B - 2 * KANT, Math.min(140, yv - KANT)); g.clip();
      const fb = 210, fh = 74, gupp = Math.sin(nu / 420) * 2.5;
      g.translate(px, yv + (1 - lyft) * 46 - fh * 0.32 + gupp);
      if (f.form !== 'odjur') g.rotate(-0.28 * lyft);
      ritaFangst(g, f, 0, 0, fb, fh);
      g.restore();
      stank(g, Object.assign({}, c, { sall: 3 }), px, yv, nu - c.upp, 1.5);
    }
  }

  // ---------- korten ----------
  function kortRam(g, x, y, b, h, farg, tjock) {
    g.fillStyle = C.kort; rundRekt(g, x, y, b, h, 16); g.fill();
    g.strokeStyle = farg; g.lineWidth = tjock || 2; rundRekt(g, x + 1, y + 1, b - 2, h - 2, 15); g.stroke();
  }
  // Sällsynt glider in i himlen över rubriken och topplistan; !fångst tar bara rubrikens halva, så att kvällens topp
  // syns bredvid. Sjön och flötena syns under tiden. Den legendariska tar över sjön efter sin upptakt.
  const HIMMEL = { x: 10, y: 12, b: B - 20, h: 112 }, FRAGA = { x: 8, y: 10, b: TOPP_X - 16, h: 128 };
  const LEGEND = { b: 344, h: 214, y: 204 };
  function ritaKort(g, sc, k, nu, skala, t) {
    const folk = sc.folk, alder = nu - k.start, kvar = k.slut - nu;
    const in_ = ut3(alder / 450), ut_ = Math.max(0, Math.min(1, kvar / 300));
    g.save(); g.globalAlpha = Math.max(0, Math.min(in_, ut_));
    if (k.typ === 'samling') { ritaSamling(g, sc, k.f, in_, ut_, skala); g.restore(); return; }
    if (k.typ === 'tavling') { ritaTavlingKort(g, sc, k.tv, in_, ut_, skala); g.restore(); return; }
    if (k.typ === 'stor') { ritaStorKort(g, sc, k.st, in_, ut_, alder); g.restore(); return; }
    const c = k.c, f = M.FANGST[c.f];
    if (k.typ === 'sallsynt') {
      const { x, b, h } = HIMMEL, y = HIMMEL.y - 4 * (1 - in_) + 4 * (1 - ut_);
      kortRam(g, x, y, b, h, SF[2]);
      ritaFangst(g, f, x + 66, y + 58 + 2 * Math.sin(alder / 420), 100, 40);
      const tx = x + 132;
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillStyle = SF[2]; g.font = `800 16px ${FONT}`; g.fillText('SÄLLSYNT FÅNGST', tx, y + 28);
      g.textAlign = 'right'; g.fillText('+' + c.poang + ' p', x + b - 16, y + 28);
      g.textAlign = 'left'; g.fillStyle = C.text; g.font = `900 26px ${FONT}`; g.fillText(passa(g, fnamn(f), b - 148), tx, y + 60);
      huvud(g, c.u, folk, tx + 10, y + 88, 10, skala, SF[2]);
      g.textBaseline = 'middle';
      g.font = `600 16px ${FONT}`; const vikt = ' · ' + M.viktText(c.vikt), vb = g.measureText(vikt).width;
      g.font = `700 16px ${FONT}`;
      const namn = passa(g, folkNamn(folk, c.u), b - 148 - 26 - vb), nb = g.measureText(namn).width;
      g.fillStyle = C.text; g.fillText(namn, tx + 26, y + 89);
      g.fillStyle = C.dampad; g.font = `600 16px ${FONT}`; g.fillText(vikt, tx + 26 + nb, y + 89);
    } else {
      const { b, h } = LEGEND, x = (B - b) / 2, y = LEGEND.y + (1 - in_) * 14 + (1 - ut_) * 10;
      const puls = 0.5 + 0.5 * Math.sin(alder / 260);
      g.shadowColor = rgba(C.guld, 0.55); g.shadowBlur = 18 + 10 * puls;
      kortRam(g, x, y, b, h, C.guld, 3);
      g.shadowBlur = 0; g.shadowColor = 'transparent';
      // Strålar som vrider sig sakta bakom fångsten, och gnistor som stiger: kortet står aldrig still.
      g.save(); rundRekt(g, x + 3, y + 3, b - 6, h - 6, 13); g.clip();
      const mx = B / 2, my = y + 80;
      for (let n = 0; n < 10; n++) {
        const v = t * 0.35 + n * Math.PI / 5;
        g.fillStyle = 'rgba(255,201,74,0.04)';
        g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(v - 0.12) * 170, my + Math.sin(v - 0.12) * 170); g.lineTo(mx + Math.cos(v + 0.12) * 170, my + Math.sin(v + 0.12) * 170); g.closePath(); g.fill();
      }
      for (let n = 0; n < 16; n++) {
        const gx = x + 16 + (hash('gnista' + n) % (b - 32)), fas = ((t * (18 + n % 5 * 6) + n * 37) % (h - 20)), gy = y + h - 10 - fas;
        g.fillStyle = `rgba(255,220,140,${0.6 * Math.sin(Math.PI * fas / (h - 20))})`; g.fillRect(gx, gy, 2, 2);
      }
      g.restore();
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillStyle = C.guld; g.font = `900 18px ${FONT}`; g.fillText('LEGENDARISK FÅNGST', B / 2, y + 32);
      ritaFangst(g, f, B / 2, y + 80 + 3 * Math.sin(alder / 520), 176, 62);   // den simmar: guppar sakta i ytan
      g.fillStyle = C.text; g.font = `900 30px ${FONT}`; g.fillText(passa(g, fnamn(f), b - 36), B / 2, y + 146);
      g.fillStyle = '#f2dfae'; g.font = `700 17px ${FONT}`; g.fillText(M.viktText(c.vikt) + ' · ' + c.poang + ' poäng', B / 2, y + 170);
      g.font = `700 17px ${FONT}`;
      const namn = passa(g, folkNamn(folk, c.u), b - 90), nb = g.measureText(namn).width, x0 = B / 2 - (nb + 30) / 2;
      huvud(g, c.u, folk, x0 + 11, y + 193, 11, skala, C.guld);
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = C.text; g.fillText(namn, x0 + 30, y + 194);
    }
    g.restore();
  }
  // Tävlingens slutsignal: vinnaren stort med bild och poäng, tvåan och trean under, i himlen över rubriken och toppen.
  function ritaTavlingKort(g, sc, tv, in_, ut_, skala) {
    const folk = sc.folk, { x, b, h } = HIMMEL, y = HIMMEL.y - 4 * (1 - in_) + 4 * (1 - ut_);
    const lista = M.tavlingTopp(sc.kv, tv, tv.slut, 3);
    kortRam(g, x, y, b, h, C.guld, 2);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = C.guld; g.font = `800 16px ${FONT}`; g.fillText('TÄVLING ' + tv.nr + ' · SLUTSIGNAL', x + 16, y + 28);
    if (!lista.length) {
      g.fillStyle = C.text; g.font = `900 22px ${FONT}`; g.fillText(passa(g, 'Ingen hann få upp något', b - 32), x + 16, y + 64);
      g.fillStyle = C.dampad; g.font = `600 16px ${FONT}`; g.fillText(passa(g, 'Nästa tävling börjar med nästa !fiska', b - 32), x + 16, y + 94);
      return;
    }
    const v = lista[0];
    g.font = `800 20px ${FONT}`; const pt = v.p + ' p', pb = g.measureText(pt).width;
    g.textAlign = 'right'; g.fillStyle = C.guld; g.fillText(pt, x + b - 16, y + 66);
    huvud(g, v.u, folk, x + 32, y + 59, 16, skala, C.guld);
    g.textAlign = 'left'; g.fillStyle = C.text; g.font = `900 24px ${FONT}`;
    g.fillText(passa(g, folkNamn(folk, v.u), b - 72 - pb - 14), x + 56, y + 67);
    g.font = `600 16px ${FONT}`; g.fillStyle = C.dampad;
    const resten = lista.slice(1).map((x_, n) => (n + 2) + '. ' + passa(g, folkNamn(folk, x_.u), 110) + ' ' + x_.p + ' p').join('  ·  ');
    g.fillText(passa(g, resten || 'Nästa tävling börjar med nästa !fiska', b - 32), x + 16, y + 98);
  }
  // Storfisken: uppe (alla som tappade får bonusen) eller sliten.
  function ritaStorKort(g, sc, st, in_, ut_, alder) {
    const { x, b, h } = HIMMEL, y = HIMMEL.y - 4 * (1 - in_) + 4 * (1 - ut_), uppe = !!st.klar;
    const farg = uppe ? C.guld : '#ff8f73', n = Object.keys(st.hjalp).length;
    kortRam(g, x, y, b, h, farg, 2);
    ritaFangst(g, M.FANGST.mal, x + 66, y + 60 + 2 * Math.sin(alder / 420), 104, 40);
    const tx = x + 132;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = farg; g.font = `800 16px ${FONT}`; g.fillText(uppe ? 'STORFISKEN ÄR UPPE!' : 'STORFISKEN SLET SIG', tx, y + 28);
    g.fillStyle = C.text; g.font = `900 24px ${FONT}`;
    g.fillText(passa(g, uppe ? '+' + M.STOR_BONUS + ' p var' : 'Så nära!', b - 148), tx, y + 62);
    g.fillStyle = C.dampad; g.font = `600 16px ${FONT}`;
    g.fillText(passa(g, uppe ? 'till ' + (n === 1 ? 'den som tappade' : 'alla ' + n + ' som tappade') : 'Chatten drog ' + Math.min(st.drag, st.mal) + ' av ' + st.mal, b - 148), tx, y + 90);
  }
  // !fångst: tittarens samling — namn, poäng och plats, en liten fångst per sällsynthet med antalet bredvid, och den
  // bästa fångsten. Till vänster i himlen, så att kvällens topp syns bredvid.
  const IKON_FOR = ['abborre', 'gos', 'lax', 'odjur'];
  function ritaSamling(g, sc, x_, in_, ut_, skala) {
    const folk = sc.folk, { x, b, h } = FRAGA, y = FRAGA.y - 4 * (1 - in_) + 4 * (1 - ut_);
    kortRam(g, x, y, b, h, 'rgba(196,214,232,0.55)', 1.5);
    huvud(g, x_.u, folk, x + 26, y + 26, 14, skala, '#c4d0db');
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = C.text; g.font = `800 18px ${FONT}`; g.fillText(passa(g, folkNamn(folk, x_.u), b - 62), x + 48, y + 32);
    g.fillStyle = C.dampad; g.font = `600 16px ${FONT}`;
    if (!x_.antal) { g.fillText(passa(g, x_.p ? x_.p + ' p från storfisken' : 'Ingen fångst än', b - 28), x + 14, y + 64); g.fillStyle = C.text; g.fillText(passa(g, 'Skriv !fiska för att kasta', b - 28), x + 14, y + 92); return; }
    g.fillText(passa(g, x_.p + ' p · ' + ordning(x_.plats) + ' ikväll', b - 28), x + 14, y + 56);
    // En fångst per sällsynthet: den största av den sorten som tittaren fått, med antalet i sällsynthetens färg.
    const egna = sc.kv.s.kast.filter(c => c.u === x_.u && c.upp <= x_.at);
    const grupper = [3, 2, 1, 0].filter(s => x_.n[s] > 0);
    g.font = `800 16px ${FONT}`;
    // Antalet med ord ("2 vanliga") när det ryms, annars bara talet. Alla sällsyntheter som tittaren har ska få plats:
    // rutan krymper (aldrig under 24) när de är många.
    const ordText = grupper.map(s => x_.n[s] + ' ' + PLURAL[s][x_.n[s] === 1 ? 0 : 1]);
    const medOrd = b - 26 - grupper.length * 46 - ordText.reduce((a, t) => a + g.measureText(t).width, 0) >= 0;
    const texter = medOrd ? ordText : grupper.map(s => String(x_.n[s]));
    const textB = texter.map(t => g.measureText(t).width), ledigt = b - 26 - grupper.length * 12 - textB.reduce((a, v) => a + v, 0);
    const ruta = Math.max(24, Math.min(34, ledigt / Math.max(1, grupper.length)));
    let xx = x + 14;
    grupper.forEach((s, i) => {
      const bast = egna.filter(c => c.sall === s).sort((a, c) => c.poang - a.poang)[0];
      const f = M.FANGST[bast ? bast.f : (x_.bast && x_.bast.sall === s ? x_.bast.f : IKON_FOR[s])];
      if (xx + ruta + 4 + textB[i] > x + b - 12) return;
      g.fillStyle = rgba(SF[s], 0.2); rundRekt(g, xx, y + 64, ruta, 26, 7); g.fill();
      ritaFangst(g, f, xx + ruta / 2, y + 77, ruta - 4, 13);
      g.font = `800 16px ${FONT}`; g.fillStyle = SF[s]; g.textBaseline = 'middle'; g.fillText(texter[i], xx + ruta + 4, y + 78);
      g.textBaseline = 'alphabetic';
      xx += ruta + 4 + textB[i] + 8;
    });
    // Albumet till höger på sista raden, bästa fångsten till vänster om det.
    g.font = `700 16px ${FONT}`; g.fillStyle = C.guld; g.textAlign = 'right';
    const album = (x_.album || 0) + '/' + M.FANGSTER.length + ' arter', ab = g.measureText(album).width;
    g.fillText(album, x + b - 14, y + 114); g.textAlign = 'left';
    const f = x_.bast && M.FANGST[x_.bast.f];
    if (f) {
      g.fillStyle = C.dampad; g.font = `600 16px ${FONT}`; g.fillText('Bäst:', x + 14, y + 114);
      const bb = g.measureText('Bäst: ').width;
      g.fillStyle = SF[x_.bast.sall]; g.font = `800 16px ${FONT}`; g.fillText(passa(g, fnamn(f), b - 28 - bb - ab - 10), x + 14 + bb, y + 114);
    }
  }

  // Rubriken och topplistan ger plats åt korten i himlen i tur och ordning, aldrig genom varandra: de bleknar bort innan
  // kortet kommer och kommer tillbaka först när kortet är borta. `typer` säger vilka kort som tar platsen.
  function himmelAlfa(kv, nu, typer) {
    const l = M.kortplan(kv).lista;
    for (let i = l.length - 1; i >= 0; i--) {
      const k = l[i];
      if (!typer.includes(k.typ) || k.start > nu + 200) continue;
      if (nu < k.slut) return Math.max(0, (k.start - nu) / 200);   // strax före och under kortet
      return Math.min(1, (nu - k.slut) / 300);                       // efter kortet
    }
    return 1;
  }

  // ---------- scenen ----------
  function ritaScen(g, pxB, pxH, sc) {
    const skala = pxB / B, kv = sc.kv, nu = sc.nu, t = (sc.klocka || 0) / 1000;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pxB, pxH);
    g.drawImage(bakgrund(pxB, pxH), 0, 0);
    g.setTransform(skala, 0, 0, pxH / H, 0, 0);
    g.save(); rundRekt(g, 0, 0, B, H, RADIE); g.clip();
    const kort = M.kortVid(kv, nu), L = legendVid(kv, nu);
    // Det legendariska kortet: hela sjön lyser upp i guld, starkast i början.
    const lk = kort && kort.typ === 'legendarisk' ? kort : null;
    const ljus = lk ? Math.min(1, (nu - lk.start) / 300) * (0.55 + 0.45 * Math.max(0, 1 - (nu - lk.start) / 1600)) * Math.min(1, (lk.slut - nu) / 500) : 0;
    const dampa = L ? 1 - L.skym : 1;
    ritaVatten(g, t, ljus);
    ritaDimma(g, t);
    ritaFagel(g, t);
    ritaVak(g, t, dampa);
    const stor = M.storNu(kv, nu);
    if (stor) ritaStorfisk(g, stor, nu, t);
    const aktiva = M.aktiva(kv, nu), lagen = aktiva.map(c => {
      const l = floteLage(c, nu, t);
      // Under en legendarisk upptakt och dess kort släcks alla andra helt, och den legendariska flöten själv när
      // fångsten bryter ytan.
      l.dampa = L ? (L.c.id === c.id ? (nu < c.upp ? 1 : 0) : dampa) : 1;
      return l;
    });
    // Ringar på vattnet: när flöten landar, vid napp och när fångsten kommer upp.
    aktiva.forEach((c, n) => {
      const p = lagen[n].p, s = p.s;
      if (lagen[n].dampa < 0.05) return;
      g.globalAlpha = lagen[n].dampa;
      ring(g, p.x, p.y + 10 * s, nu - c.start - M.KAST_MS, 1400, 26 * s, '#d4e2ee');
      for (const d of [0, 380, 760]) ring(g, p.x, p.y + 10 * s, nu - c.napp - d, 1300, 34 * s, '#e6eef5', 1.8);
      ring(g, p.x, p.y + 10 * s, nu - c.upp, 1600, (40 + 18 * c.sall) * s, c.sall ? SF[c.sall] : '#e6eef5', 2.2);
      if (c.sall >= 2) ring(g, p.x, p.y + 10 * s, nu - c.upp - 300, 1700, (56 + 20 * c.sall) * s, SF[c.sall], 2);
      g.globalAlpha = 1;
    });
    ritaGavor(g, sc, nu, aktiva, lagen, dampa);
    if (L) ritaUpptakt(g, L, nu, t);
    // Etiketternas rutor räknas först, så att linan kan klippas runt dem.
    const ytor = aktiva.map((c, n) => lagen[n].dampa * (lagen[n].alfa == null ? 1 : lagen[n].alfa) > 0.01 ? etikettYta(g, c, lagen[n], sc, nu) : null);
    g.save();
    g.beginPath(); g.rect(0, 0, B, H);
    for (const e of ytor) if (e) g.rect(e.x0, e.y0, e.b, e.h);
    g.clip('evenodd');
    aktiva.forEach((c, n) => ritaLinje(g, c, lagen[n], nu));
    g.restore();
    aktiva.forEach((c, n) => {
      const l = lagen[n];
      if (l.fas === 'upp' && l.dampa > 0.05) { g.globalAlpha = l.dampa; stank(g, c, l.p.x, l.p.y + 6 * l.s, nu - c.upp, l.s); g.globalAlpha = 1; }
      ritaFlote(g, c, l, sc, skala, nu);
    });
    aktiva.forEach((c, n) => {
      const e = ytor[n];
      if (!e) return;
      ritaEtikett(g, e, c, lagen[n], nu);
      if (Array.isArray(sc.ytor)) sc.ytor.push({ typ: 'etikett', u: c.u, plats: c.plats, box: [e.x0, e.y0, e.x0 + e.b, e.y0 + e.h] });
    });
    ritaInbjudan(g, sc, t, L ? 0 : inbjudanAlfa(kv, nu));
    ritaBrygga(g, sc, nu, t);
    // Ett kort i himlen tar rubrikens (och för sällsynt också topplistans) plats, i tur och ordning.
    const rubrikAlfa = himmelAlfa(kv, nu, ['sallsynt', 'samling', 'tavling', 'stor']), toppAlfa = himmelAlfa(kv, nu, ['sallsynt', 'tavling', 'stor']);
    if (rubrikAlfa > 0) { g.globalAlpha = rubrikAlfa; ritaRubrik(g, sc, nu, L); g.globalAlpha = 1; }
    if (toppAlfa > 0) { g.globalAlpha = toppAlfa; ritaTopp(g, sc, nu); g.globalAlpha = 1; }
    if (sc.exempel) ritaExempel(g);
    if (kort) ritaKort(g, sc, kort, nu, skala, t);
    g.restore();
  }
  // I studion innan något hänt: förhandsbildens flöten, tydligt märkta, så att streamern ser hur det kommer att se ut.
  // Syns aldrig i OBS.
  function ritaExempel(g) {
    const text = 'EXEMPEL · syns inte i sändningen';
    g.font = `800 16px ${FONT}`;
    const tb = g.measureText(text).width + 24, x = (B - tb) / 2, y = 112;
    g.fillStyle = 'rgba(20,14,34,0.9)'; rundRekt(g, x, y, tb, 28, 9); g.fill();
    g.strokeStyle = 'rgba(196,160,255,0.85)'; g.lineWidth = 1.5; rundRekt(g, x + 0.75, y + 0.75, tb - 1.5, 26.5, 8.5); g.stroke();
    g.fillStyle = '#efe6ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, B / 2, y + 14.5);
  }
  // Gåvor syns där de hör hemma: guldbubblor vid flöten för den som fiskar, annars en guldring någonstans på sjön.
  function ritaGavor(g, sc, nu, aktiva, lagen, dampa) {
    if (!sc.inst.gavor) return;
    const h = sc.kv.handelser, perU = new Map(aktiva.map((c, n) => [c.u, lagen[n]]));
    let visade = 0;
    g.globalAlpha = dampa;
    for (let n = h.length - 1; n >= 0 && visade < 8; n--) {
      const x = h[n];
      if (x.at > nu) continue;
      if (nu - x.at > 2600) break;
      if (x.t !== 'g') continue;
      visade++;
      const alder = nu - x.at, l = perU.get(x.u);
      if (l && l.fas !== 'upp') {
        const r = M.slump(M.fro('bubbla' + x.u + x.at));
        for (let k = 0; k < 7; k++) {
          const e = Math.min(1, alder / (900 + r() * 700));
          if (e >= 1) continue;
          const bx = l.x + (r() - 0.5) * 22 * l.s, by = l.y - 4 - e * 34 * l.s;
          g.fillStyle = rgba(C.guld, 0.9 * (1 - e));
          g.beginPath(); g.arc(bx, by, 2.6 * l.s, 0, Math.PI * 2); g.fill();
        }
      } else {
        const hh = hash(x.u + '|' + x.at), px = 40 + (hh % 320), py = HORISONT + 20 + ((hh >>> 9) % 240);
        ring(g, px, py, alder, 2200, 30, C.guld, 2);
      }
    }
    g.globalAlpha = 1;
  }

  // ---------- förhandsbilden ----------
  // En bestämd kväll vid ett bestämt ögonblick: sex linjer i olika skeden — en med guldbete, en som nappar, en ovanlig
  // fångst nyss uppe — en bettmätare som chatten fyllt till mer än hälften och en topplista. Alltid samma bild
  // (katalogen, pixelvakten, studions exempel).
  const DEMO_NAMN = [['Alva', 'id:d1'], ['Elias', 'id:d2'], ['Maja', 'id:d3'], ['Noah', 'id:d4'], ['Saga', 'id:d5'], ['Hugo', 'id:d6'], ['Freja', 'id:d7'], ['Bertil', 'id:d8']];
  let DEMO = null;
  const DEMO_T0 = 1765000000000;
  // Kasten i förhandsbilden, sökta en gång ur modellen (provet vaktar utfallet): [tittare, ms efter start].
  const DEMO_KAST = [['id:d1', 220], ['id:d2', 1320], ['id:d3', 2130], ['id:d4', 3000], ['id:d5', 3500], ['id:d6', 5000]];
  function demo() {
    if (DEMO) return DEMO;
    const kv = M.skapaKvall({ fro: 'fiska-demo', rel: DEMO_T0 });
    const folk = new Map(DEMO_NAMN.map(([n, u]) => [u, { namn: n, bild: '' }]));
    // En tidigare runda som fyller topplistan.
    const fore = DEMO_T0 - 60000;
    [['id:d7', 0], ['id:d8', 400], ['id:d2', 900], ['id:d3', 1300]].forEach(([u, ms]) => M.laggTill(kv, { at: fore + ms, t: 'k', u }));
    M.laggTill(kv, { at: DEMO_T0 - 200, t: 'g', u: 'id:d4' });
    for (const [u, ms] of DEMO_KAST) M.laggTill(kv, { at: DEMO_T0 + ms, t: 'k', u });
    // Likes efter kasten (de påverkar alltså inga utfall): mätaren står på ungefär två tredjedelar i bilden.
    M.laggTill(kv, { at: DEMO_T0 + 5400, t: 'l', u: 'id:d5', n: 20 });
    M.laggTill(kv, { at: DEMO_T0 + 5900, t: 'l', u: 'id:d6', n: 16 });
    DEMO = { kv, folk, nu: DEMO_T0 + DEMO_NU, klocka: 3200 };
    return DEMO;
  }
  const DEMO_NU = 10500;

  // ---------- bildruteslingan ----------
  let STILLA = false, obsSynlig = true, raf = 0, senast = 0, tomma = 0;
  try { window.addEventListener('obsSourceVisibleChanged', e => { obsSynlig = !!(e && e.detail && e.detail.visible); if (obsSynlig) starta(); }); } catch (_) {}
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) starta(); }); } catch (_) {}
  const tomKvall = kv => !kv.bas && !kv.handelser.some(h => h.t === 'k' || h.t === 'l' || h.t === 'g' || h.t === 'v');
  function scenFor(canvas, nu) { return scenWidget(hitta(canvas.dataset.fs), nu); }
  function scenWidget(w, nu) {
    if (!w || STILLA) return Object.assign({ inst: inst(w || {}), stilla: true }, demo());
    const st = stat(w), test = st.test && nu < st.test.slut ? st.test : null;
    if (st.test && !test) st.test = null;
    // I studion, innan kvällen fått sin första händelse: förhandsbildens flöten, märkta som exempel. Aldrig i OBS.
    if (!OVERLAY && !test && tomKvall(st.kv)) return Object.assign({ inst: inst(w), exempel: true }, demo(), { klocka: nu });
    return { inst: inst(w), kv: test ? test.kv : st.kv, folk: test ? test.folk : st.folk, nu, klocka: nu };
  }
  function ritaDuk(canvas, nu, alltid) {
    const rekt = canvas.getBoundingClientRect();
    if (!rekt.width || !rekt.height) return false;
    if (!alltid && (rekt.bottom < 0 || rekt.right < 0 || rekt.top > (window.innerHeight || 1e5) || rekt.left > (window.innerWidth || 1e5))) return true;
    const dpr = Math.min(3, window.devicePixelRatio || 1), pxB = Math.round(rekt.width * dpr), pxH = Math.round(rekt.height * dpr);
    if (canvas.width !== pxB || canvas.height !== pxH) { canvas.width = pxB; canvas.height = pxH; canvas.__fs = 0; }
    const sc = scenFor(canvas, nu);
    if (sc.stilla && canvas.__fs === 'stilla') return true;   // en stillbild ritas en gång
    const g = canvas.getContext('2d');
    if (!g) return false;
    ritaScen(g, pxB, pxH, sc);
    canvas.__fs = sc.stilla ? 'stilla' : 1;
    return true;
  }
  // Katalogens miniatyr ligger i en shadow root (overlay-preview.js), dit document.querySelectorAll inte når. Den
  // ritas som stillbild en gång när den dykt upp.
  function ritaMiniatyrer() {
    try {
      for (const t of document.querySelectorAll('.owg-thumb')) {
        const rot = t.shadowRoot || t;
        for (const c of rot.querySelectorAll('canvas.fs-duk')) if (c.__fs !== 'stilla' && !hitta(c.dataset.fs)) { try { ritaDuk(c, 0, true); } catch (_) {} }
      }
    } catch (_) {}
  }
  function bildruta(ts) {
    raf = 0;
    if ((typeof document !== 'undefined' && document.hidden) || !obsSynlig) return;
    const dukar = document.querySelectorAll('canvas.fs-duk');
    if (!dukar.length) { if (++tomma > 120) return; raf = requestAnimationFrame(bildruta); return; }
    tomma = 0;
    raf = requestAnimationFrame(bildruta);
    // Utan linjer i vattnet räcker 30 bilder i sekunden: bara vattnet och stjärnorna rör sig, lugnt.
    const nu = Date.now();
    let lugnt = true;
    for (const c of dukar) {
      const w = hitta(c.dataset.fs);
      if (!w) continue;
      const st = stat(w), kv = st.test ? st.test.kv : st.kv;
      if (M.aktiva(kv, nu).length || M.kortVid(kv, nu)) { lugnt = false; break; }
    }
    if (lugnt && ts - senast < 30) return;
    senast = ts;
    for (const c of dukar) { try { ritaDuk(c, nu); } catch (e) { if (!c.__fsFel) { c.__fsFel = 1; console.error('[Fiska]', e); } } }
  }
  function starta() { if (!raf && typeof requestAnimationFrame === 'function') { tomma = 0; raf = requestAnimationFrame(bildruta); } }

  // ---------- render ----------
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const skala = klamp(w.widgetScale, 0.1, 5, 1) * (klamp(w.width, 200, 1080, BAS_BREDD) / BAS_BREDD);
    // En dold widget finns kvar i lagret men ritas aldrig: ingen duk, ingen bildruta.
    const dold = !!w.hidden;
    starta();
    // Inte i lagret: en förhandsbild (katalogens miniatyr). Den hamnar i sidan strax efter att den här strängen byggts,
    // och får sin storlek först när den lagts ut — därför några försök.
    if (!dold && !hitta(w.id) && typeof setTimeout === 'function') for (const ms of [0, 200, 900]) setTimeout(ritaMiniatyrer, ms);
    return `<div class="widget vyra-fiska${valt ? ' selected' : ''}${dold ? ' widget-hidden' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${Number(w.layer) || 1}${dold ? ';display:none' : ''}">`
      + (dold ? '' : `<canvas class="fs-duk" data-fs="${esc(w.id)}" width="${BAS_BREDD}" height="${BAS_HOJD}" role="img" aria-label="Fiska"></canvas>`)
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
  // 15 testtittare på en egen kväll i minnet (den riktiga kvällen rörs inte). Utfallen är bestämda: testkvällen har ett
  // eget frö och räknar kastens tid från testets start, så att samma manus ger samma fångster varje gång — alla fyra
  // sällsyntheter, en legendarisk utan gåva, ett guldbete, en full sjö med kö och en !fångst på slutet.
  const TEST_NAMN = ['Alva', 'Elias', 'Maja', 'Noah', 'Ella', 'Hugo', 'Saga', 'Leo', 'Freja', 'Oscar', 'Selma', 'Vide', 'Tyra', 'Isak', 'Bertil'];
  const TEST_MS = 62000, TEST_FRO = 'fiska-test', TEST_TAVLING = 40000, TEST_STOR_EFTER = 15;
  // [tittare, ms]: kasten. Tiderna är valda ur modellen så att utfallen blir de som beskrivs ovan (provet vaktar dem).
  // Bertil kastar sist, när det legendariska kortet just gått: hans glasögon kommer upp i en lugn sjö och syns. Freja
  // kastar innan någon gillat något, så att den legendariska fångsten kommer helt utan gåva och utan likes.
  // Bertils kast är det femtonde: storfisken nappar tre sekunder efter det, och chatten drar upp den.
  const TEST_KAST = [[0, 430], [1, 730], [2, 1310], [3, 1800], [4, 2460], [5, 2910], [6, 3880], [7, 4160], [9, 5600], [10, 6330], [11, 7000], [8, 7140], [13, 8500], [12, 10090], [14, 28000]];
  function testManus() {
    const ut = [], e = (n, extra) => Object.assign({ userId: 'test-' + n, username: 'test' + n, nickname: TEST_NAMN[n] }, extra);
    // Guldbetet: Maja skickar en gåva innan hon kastar.
    ut.push({ ms: 200, e: e(2, { type: 'gift', giftName: 'Rose' }) });
    // Likes fyller sjöns bettmätare i omgångar, så att den syns pulsera och sjunka under testet.
    for (const [n, ms, antal] of TEST_LIKES) ut.push({ ms, e: e(n, { type: 'like', count: antal }) });
    for (const [n, ms] of TEST_KAST) ut.push({ ms, e: e(n, { type: 'chat', comment: '!fiska' }) });
    // Alva försöker igen för tidigt: ingen ny flöte, bara en diskret rad vid hennes namn.
    ut.push({ ms: 3000, e: e(0, { type: 'chat', comment: '!fiska' }) });
    // !fångst på slutet: två tittare visar sin samling.
    ut.push({ ms: TEST_SAMLING[0][1], e: e(TEST_SAMLING[0][0], { type: 'chat', comment: '!fångst' }) });
    ut.push({ ms: TEST_SAMLING[1][1], e: e(TEST_SAMLING[1][0], { type: 'chat', comment: '!fiskar' }) });
    return ut.sort((a, b) => a.ms - b.ms);
  }
  const TEST_SAMLING = [[8, 49000], [2, 54500]];
  // Likes i omgångar för bettmätaren, och sedan hela chatten som drar upp storfisken.
  const TEST_LIKES = [[3, 7400, 15], [3, 8000, 15], [5, 12500, 10], [11, 26000, 15]].concat([0, 1, 2, 3, 4, 5, 6, 7, 9, 10].map((n, k) => [n, 31500 + k * 500, 100]));
  const TESTER = new Map();
  function stoppaTest(w) { const t = TESTER.get(String(w.id)); if (t) { t.forEach(clearTimeout); TESTER.delete(String(w.id)); } }
  // Testkvällen för ett givet starttid: samma manus, samma utfall.
  function testKvall(w, t0) {
    const i = inst(w);
    // Testkvällen visar allt på en minut: en tävling på 40 s med slutsignal och storfisken efter fjorton kast.
    const mi = Object.assign(modellInst(i), { vila: Math.max(i.vila, 20000), tavling: i.tavling ? TEST_TAVLING : 0, storEfter: TEST_STOR_EFTER });
    return M.skapaKvall({ fro: TEST_FRO, rel: t0, handelser: [{ at: t0, t: 'i', inst: M.rensaInst(mi) }] });
  }
  function testa(w) {
    stoppaTest(w);
    const st = stat(w), t0 = Date.now(), tider = [];
    const test = { kv: testKvall(w, t0), folk: new Map(), slut: t0 + TEST_MS };
    st.test = test;
    for (const { ms, e } of testManus()) tider.push(setTimeout(() => { if (st.test === test) { try { tillKvall(st, test.kv, test.folk, Object.assign({ at: t0 + ms }, e), Date.now()); } catch (_) {} } }, ms));
    TESTER.set(String(w.id), tider);
    starta();
    return test;
  }
  // Nollställ kvällen: nytt frö och en ny starttid, sparat i widgeten så att varje OBS-källa börjar om samtidigt.
  function nyttFro(nu) { const d = new Date(nu), t = n => String(n).padStart(2, '0'); return 'kväll-' + d.getFullYear() + '-' + t(d.getMonth() + 1) + '-' + t(d.getDate()) + '-' + t(d.getHours()) + t(d.getMinutes()) + t(d.getSeconds()); }
  function nollstall(w) {
    stoppaTest(w);
    const nu = Date.now();
    w.fsFro = nyttFro(nu); w.fsNollAt = nu;
    const st = STAT.get(String(w.id));
    if (st) st.test = null;
    try { localStorage.removeItem(LAGRING + w.id); } catch (_) {}
    stat(w);
    starta();
  }

  // ---------- panelen ----------
  const ritaOm = () => { try { if (typeof render === 'function') render(); } catch (_) {} };
  const pct = v => (v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10).replace('.', ',')) + ' %';
  function oddsTabell(i) {
    const rader = [['Kast utan gåva', 0]];
    if (i.likes) rader.push(['Full bettmätare', M.TUR_LIKES]);
    if (i.gavor) rader.push(['Med guldbete', M.TUR_BETE]);
    if (i.likes && i.gavor) rader.push(['Båda', M.TUR_LIKES + M.TUR_BETE]);
    return `<table class="fs-odds"><thead><tr><th></th>${M.SALL_NAMN.map((n, s) => `<th class="fs-s${s}">${n[0].toLocaleUpperCase('sv-SE') + n.slice(1)}</th>`).join('')}</tr></thead><tbody>`
      + rader.map(([namn, tur]) => `<tr><th>${namn}</th>${M.odds(tur).map(v => `<td>${pct(v)}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
  }
  function oddsMening(i) {
    const s = ['Legendarisk kommer ungefär i ' + M.enAv(M.odds(0)[3]) + ' kast, också helt utan gåva.'];
    if (i.gavor) s.push('Med guldbete blir det ' + M.enAv(M.odds(M.TUR_BETE)[3]) + (i.likes ? ', och aldrig bättre än ' + M.enAv(M.odds(M.TUR_BETE + M.TUR_LIKES)[3]) : '') + '.');
    else if (i.likes) s.push('Med full bettmätare blir det ' + M.enAv(M.odds(M.TUR_LIKES)[3]) + '.');
    return s.join(' ');
  }
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const i = inst(w), sek = ms => Math.round(ms / 1000);
    const kryss = (id, pa, text) => `<label><input id="${id}" type="checkbox"${pa ? ' checked' : ''}> ${text}</label>`;
    return `<h3>FISKA</h3><div class="template-badge">CHATTEN SKRIVER !FISKA · LIVE</div><div hidden><input id="pt" value="Fiska"><input id="pv" value=""></div>`
      // Panelramen (vyra-paket-panel.js) flyttar blocken och raderna till sina sektioner med id:t; .pk-under syns bara i ramen.
      + `<div class="property-group fs-hjalp"><h4>SÅ FUNKAR DET</h4><div id="fsBlockHjalp" class="fs-hjalp"><small class="pk-under">Så funkar det</small><ol>`
      + `<li>En tittare skriver <b>!fiska</b> i chatten. Flöten med tittarens bild och namn landar i sjön.</li>`
      + `<li>Efter ${sek(i.nappMin)}–${sek(i.nappMax)} sekunder nappar det. Fångsten kommer upp: vanlig, ovanlig, sällsynt eller legendarisk.</li>`
      + `<li>Varje tittare kan kasta en gång var ${sek(i.vila)}:e sekund. Den som skriver för tidigt får inget kast.</li>`
      + `<li><b>!fångst</b>, <b>!fiskar</b> eller <b>!album</b> visar tittarens samling: bästa fångsten, antal av varje sort och hur många av de ${M.FANGSTER.length} arterna i albumet man har.</li>`
      + `<li>Kvällens topplista räknar poäng. Högre sällsynthet ger alltid mer, och en stor fisk av sin art mer än en liten.</li>`
      + (i.likes || i.gavor ? `<li>${i.likes ? 'Likes fyller sjöns gemensamma bettmätare, och alla som kastar har nytta av den. ' : ''}${i.gavor ? 'En gåva, vilken som helst, ger ett guldbete till nästa kast. ' : ''}Ingen behöver skicka något för att fiska.</li>` : '')
      + (i.tavling ? `<li><b>Fisketävling:</b> första !fiska startar en tävling på ${i.tavling / 60000} minuter. Fångster som kommer upp före slutsignalen räknas, och vinnaren visas på ett kort. Nästa tävling startar med första !fiska ${M.TAV_PAUS / 1000} sekunder efter slutsignalen — på en tom sändning står allt still.</li>` : '')
      + (i.stor && i.likes ? `<li><b>Storfisken:</b> ungefär var ${M.STOR_VAR}:e kast (högst var ${M.STOR_MELLAN / 60000}:e minut) nappar en storfisk. Hela chatten drar upp den med likes på ${M.STOR_MS / 1000} sekunder, och alla som tappade får ${M.STOR_BONUS} poäng — också den som aldrig kastat.</li>` : '')
      + (i.kvallens ? `<li><b>Kvällens fisk:</b> en art i taget ger dubbla poäng. Den byts var ${M.KF_MS / 60000}:e minut och står under rubriken.</li>` : '')
      + `<li>Du eller en moderator stänger sjön med <b>!fiskestopp</b> och öppnar den med <b>!fiskestart</b>.</li>`
      + `</ol></div></div>`
      + `<div class="property-group"><h4>SJÖN</h4><div id="fsBlockSjo"><small class="pk-under">Sjön</small>`
      + kryss('fsOppen', i.oppen, 'Sjön är öppen')
      + `<small>Samma sak som !fiskestart och !fiskestopp i chatten. Den som ändrades senast gäller.</small></div></div>`
      + `<div class="property-group"><h4>KASTEN</h4><div id="fsBlockKast"><small class="pk-under">Kasten</small>`
      + `<label>Väntetid mellan kast per person (sekunder)<input id="fsVila" type="number" min="10" max="600" value="${sek(i.vila)}"></label>`
      + `<div class="fs-par"><label>Napp tidigast efter (s)<input id="fsNappMin" type="number" min="2" max="29" value="${sek(i.nappMin)}"></label>`
      + `<label>senast efter (s)<input id="fsNappMax" type="number" min="3" max="30" value="${sek(i.nappMax)}"></label></div>`
      + `<small>Högst ${M.PLATSER} flöten ligger i vattnet samtidigt. Fler som vill fiska står i kö och får en plats i tur och ordning.</small></div></div>`
      + `<div class="property-group"><h4>LIKES, GÅVOR OCH ODDS</h4><div id="fsBlockTur"><small class="pk-under">Likes, gåvor och odds</small>`
      + kryss('fsLikes', i.likes, 'Likes fyller bettmätaren') + kryss('fsGavor', i.gavor, 'Gåvor ger guldbete')
      + `<small>Mätaren är gemensam och står på bryggan längst ner. En like fyller den 2 %, och den töms på 90 sekunder. Varje kast får tur efter hur full den är när man kastar. Alla gåvor ger samma guldbete – en Rose lika mycket som en Lion – och man kan bara ha ett bete åt gången.</small>`
      + `<div id="fsOdds" class="fs-oddsruta">${oddsTabell(i)}<p>${esc(oddsMening(i))}</p></div></div></div>`
      + `<div class="property-group"><h4>TÄVLING, STORFISK OCH KVÄLLENS FISK</h4><div id="fsBlockJakt"><small class="pk-under">Tävling, storfisk och kvällens fisk</small>`
      + `<label>Fisketävling<select id="fsTavling">${[[0, 'Av'], [3, '3 minuter'], [5, '5 minuter'], [10, '10 minuter']].map(([v, t]) => `<option value="${v}"${i.tavling === v * 60000 ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
      + kryss('fsStor', i.stor, 'Storfisken – hela chatten drar med likes') + kryss('fsKvallens', i.kvallens, 'Kvällens fisk ger dubbla poäng')
      + `<small>Kvällens topplista och albumet räknas alltid. Tävlingen visar sin egen ställning i topplistans hörn medan den pågår. Storfisken kräver att likes är påslaget.</small></div></div>`
      + `<div class="property-group"><h4>KVÄLLEN</h4><div id="fsBlockKvall"><small class="pk-under">Kvällen</small>`
      + `<label>Kvällens frö<input id="fsFro" maxlength="40" value="${esc(i.fro)}"></label>`
      + `<button type="button" id="fsNoll">Nollställ kvällen</button>`
      + `<small>Fröet bestämmer kvällens fångster. Samma frö och samma chatt ger samma fångster i varje OBS-källa. Nollställ tömmer samlingarna och topplistan och ger ett nytt frö.</small></div></div>`
      + `<div class="property-group"><h4>TEXT</h4><label>Rubrik<input id="fsRubrik" maxlength="20" value="${esc(i.rubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="fsBlockTesta"><small class="pk-under">Testa här i studion</small><button type="button" id="fsTesta">▶ Testa</button><small>Testet låter ${TEST_NAMN.length} testtittare fiska i ${Math.round(TEST_MS / 1000)} sekunder på en egen testkväll: alla fyra sällsyntheter, ett guldbete, kö, en storfisk som chatten drar upp och en kort tävling på ${TEST_TAVLING / 1000} sekunder med slutsignal. Kvällens riktiga samlingar rörs inte. Bara här i studion – i OBS styrs sjön av chatten.</small></div></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${klamp(w.width, 200, 1080, BAS_BREDD)}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`
      + `<button class="delete" id="del">Ta bort</button>`;
  };

  // ---------- katalogen ----------
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-fs-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'fs-katalog';
    sek.innerHTML = '<h4>FISKA</h4>';
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.fsSkapa = '1'; b.dataset.catalogKey = 'catalog:vyrapaket:fiska';
    b.innerHTML = '<span><b>Fiska</b><small>Chatten skriver !fiska och drar upp abborrar, gäddor och ibland något legendariskt</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create('catalog:vyrapaket:fiska');
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save(); ritaOm();
      if (typeof toast === 'function') toast('Fiska tillagd · se Så funkar det i panelen');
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
    const satt = (falt, v, instAndring) => { w[falt] = v; if (instAndring) w.fsInstAt = Date.now(); if (typeof save === 'function') save(); ritaOm(); };
    let el;
    if ((el = q('#fsVila'))) el.onchange = e => satt('fsVila', Math.round(klamp(+e.target.value, 10, 600, 30)), true);
    if ((el = q('#fsNappMin'))) el.onchange = e => {
      const v = Math.round(klamp(+e.target.value, 2, 29, 4));
      if (Number(w.fsNappMax) <= v) w.fsNappMax = v + 1;
      satt('fsNappMin', v, true);
    };
    if ((el = q('#fsNappMax'))) el.onchange = e => satt('fsNappMax', Math.round(klamp(+e.target.value, Math.round(klamp(w.fsNappMin, 2, 29, 4)) + 1, 30, 8)), true);
    if ((el = q('#fsLikes'))) el.onchange = e => satt('fsLikes', !!e.target.checked, true);
    if ((el = q('#fsGavor'))) el.onchange = e => satt('fsGavor', !!e.target.checked, true);
    if ((el = q('#fsTavling'))) el.onchange = e => satt('fsTavling', [0, 3, 5, 10].includes(+e.target.value) ? +e.target.value : 5, true);
    if ((el = q('#fsStor'))) el.onchange = e => satt('fsStor', !!e.target.checked, true);
    if ((el = q('#fsKvallens'))) el.onchange = e => satt('fsKvallens', !!e.target.checked, true);
    if ((el = q('#fsOppen'))) el.onchange = e => { w.fsOppenAt = Date.now(); satt('fsOppen', !!e.target.checked); };
    if ((el = q('#fsRubrik'))) el.onchange = e => satt('fsRubrik', String(e.target.value || '').slice(0, 20));
    if ((el = q('#fsFro'))) el.onchange = e => { const v = String(e.target.value || '').trim().slice(0, 40); if (!v || v === inst(w).fro) return; w.fsNollAt = Date.now(); satt('fsFro', v); };
    if ((el = q('#fsTesta'))) el.onclick = () => testa(w);
    if ((el = q('#fsNoll'))) el.onclick = () => {
      if (typeof confirm === 'function' && !confirm('Nollställ kvällen? Alla samlingar och topplistan töms.')) return;
      nollstall(w); if (typeof save === 'function') save(); ritaOm();
      if (typeof toast === 'function') toast('Kvällen är nollställd');
    };
  };

  // Stillbild för pixelvakten och katalogen: förhandsbildens kväll, ritad en gång.
  function stilla() {
    STILLA = true;
    const dukar = document.querySelectorAll('canvas.fs-duk');
    dukar.forEach(c => { c.__fs = 0; try { ritaDuk(c, 0); } catch (_) {} });
    return document.querySelectorAll('.vyra-fiska').length;
  }

  window.VyraFiska = Object.freeze({
    typ: TYP, inst, stat, hantera, testa, testKvall, testManus, nollstall, stilla, ritaScen, scenWidget, demo, oddsTabell, oddsMening, etikettRuta,
    B, H, BRYGGA, HORISONT, PLATS, ETIKETT_B, ETIKETT_H, TEST_MS, TEST_NAMN, TEST_KAST, TEST_SAMLING, TEST_LIKES, DEMO_KAST, DEMO_T0, DEMO_NU, NAMN_EN, _stat: STAT,
  });
  starta();
})();
