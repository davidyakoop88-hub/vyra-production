// ordjakten.js — ORDJAKTEN / WORD SCRAMBLE (David 2026-11-07, sparad prototyp "Ordjakten"). En egen widgettyp,
// templateWordHunt: ett ord med blandade bokstäver och en ledtråd. Tittarna skriver hela ordet i TikTok-chatten;
// den som först skriver rätt får poäng. Inga gåvokrav och inga priser.
//
// SAMMA VINNARE I VARJE OBS-KÄLLA. Varje källa räknar själv, men på samma händelseström i samma ordning (servern
// skickar den likadant till alla). Därför är bokstavsblandningen bestämd av ordet och rundan (ett frö, aldrig
// Math.random) och "först" är den första rätta chattraden i strömmen — inte klockan i en viss webbläsare.
//
// LÖSTA ORD KOMMER INTE IGEN (David 2026-11-23: "om folk har svarat på de frågor kommer nya"). Ett ord som en tittare
// har löst hoppas över i alla senare rundor, så nästa ord är alltid ett som ingen har svarat på. Först när ALLA ord är
// lösta töms listan och allt börjar om. Bara lösta ord räknas — ett ord som visats med !lösning kan komma igen.
// Listan över lösta ord byggs av samma händelseström i varje OBS-källa, så alla källor hoppar likadant.
//
// MODERATORERNA STYR I CHATTEN: !nästa (nytt ord) och !lösning (visa ordet, inga poäng). Bara chattrader med
// isModerator räknas, så kommandot når alla OBS-källor utan en egen servertransport. Efter ett löst eller visat
// ord kommer nästa automatiskt efter en paus (standard 8 s). Ordlistan börjar om när den tar slut.
//
// Poängen nycklas på tittarens userId (visningsnamn är inte unika). Läget överlever en omladdning (localStorage).
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraOrdjakten) return;

  const TYP = 'templateWordHunt';
  const OVERLAY = (() => { try { return document.documentElement.classList.contains('overlay-output') || new URLSearchParams(location.search).has('overlay'); } catch (_) { return false; } })();
  const FARSKT_MS = 15000, LAGRING = 'vyra-ordjakten-', MAX_ORD = 200;
  // NÖDLISTA: de 32 första orden, vardagliga svenska ord med en ledtråd. Resten av orden ligger i spelinnehall.js.
  const NODORD = [
    ['BANAN', 'En frukt'], ['KATT', 'Ett husdjur'], ['LAMPA', 'Lyser upp rummet'], ['CYKEL', 'Ett fordon med två hjul'],
    ['VINTER', 'En årstid'], ['GITARR', 'Ett instrument med strängar'], ['KAFFE', 'En varm dryck'], ['SOFFA', 'Man sitter i den framför tv:n'],
    ['PIZZA', 'Italiensk mat'], ['REGN', 'Faller från himlen'], ['MOLN', 'Vitt eller grått på himlen'], ['FOTBOLL', 'En sport med boll och mål'],
    ['TELEFON', 'Man ringer med den'], ['SNÖGUBBE', 'Byggs på vintern'], ['STRAND', 'Sand vid havet'], ['BIBLIOTEK', 'Fullt av böcker'],
    ['KANIN', 'Ett djur med långa öron'], ['JORDGUBBE', 'Ett rött bär'], ['TÅRTA', 'Äts på födelsedagar'], ['FJÄRIL', 'En insekt med färgglada vingar'],
    ['SKOLA', 'Där barn lär sig'], ['GLASS', 'Kall och söt'], ['MÅNE', 'Lyser på natten'], ['STJÄRNA', 'Blinkar på himlen'],
    ['PENNA', 'Man skriver med den'], ['SPEGEL', 'Man ser sig själv i den'], ['TRÄD', 'Har stam och blad'], ['BLOMMA', 'Växer i trädgården'],
    ['DATOR', 'Man spelar och arbetar på den'], ['MUSIK', 'Något man lyssnar på'], ['KUDDE', 'Man sover på den'], ['TOFFEL', 'Varm sko inomhus']
  ];
  // INNEHÅLLET kommer från spelinnehall.js (laddas före den här filen) och läggs SIST, efter nödlistan. Ogiltiga ord och
  // dubbletter hoppas över — ett trasigt ord får aldrig stoppa en sändning.
  const INNEHALL = (typeof window !== 'undefined' && window.VyraSpelinnehall) || {};
  const INNEHALLSVERSION = typeof INNEHALL.version === 'string' ? INNEHALL.version.slice(0, 20) : '';
  const giltigtOrd = o => Array.isArray(o) && typeof o[0] === 'string' && /^[\p{Lu}]{4,14}$/u.test(o[0]) && typeof o[1] === 'string' && o[1].length <= 60 && !o[1].toUpperCase().includes(o[0]);
  const ORD = (() => {
    const ut = NODORD.slice(), sett = new Set(ut.map(o => o[0])), data = INNEHALL.ordjakt && INNEHALL.ordjakt.ord;
    if (Array.isArray(data)) for (const o of data) if (giltigtOrd(o) && !sett.has(o[0])) { sett.add(o[0]); ut.push([o[0], o[1]]); }
    return ut;
  })();

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const norm = s => String(s == null ? '' : s).normalize('NFC').trim().replace(/^[!#]+/, '').replace(/\s+/g, ' ').toLocaleUpperCase('sv-SE');

  // ---------- ren logik (provas utan DOM i tests/ordjakten.test.js) ----------
  // Streamerns egna ord: en rad per ord, "ORD; ledtråd". Bara bokstäver (även åäö), 2–20 tecken.
  // GRANSKNINGEN (2026-12-01): bara FÖRSTA semikolonet delar (ledtråden får innehålla ";"), samma ord två gånger
  // räknas en gång (första raden och dess ledtråd gäller), och varje rad som hoppas över får ett radnummer och ett
  // kort skäl som panelen visar. Tomma rader hoppas över utan att nämnas.
  const MAX_LEDTRAD = 60, MAX_TEXT = 8000, MIN_ORDLANGD = 2, MAX_ORDLANGD = 20;
  const EGET_ORD = new RegExp('^[\\p{L}]{' + MIN_ORDLANGD + ',' + MAX_ORDLANGD + '}$', 'u');
  // KOMMANDONA (David 2026-12-01). tolka() och granskaEgna() läser SAMMA lista, så ett eget ord som är ett kommando
  // alltid avvisas — annars skulle moderatorns rätta svar byta ord i stället för att räknas, och tittarna aldrig vinna.
  const KOMMANDON = Object.freeze({ nasta: Object.freeze(['NÄSTA', 'NASTA', 'NEXT']), losning: Object.freeze(['LÖSNING', 'LOSNING', 'SOLUTION']) });
  const KOMMANDONAMN = { nasta: '!nästa', losning: '!lösning' };
  const kommando = text => Object.keys(KOMMANDON).find(k => KOMMANDON[k].includes(text)) || null;
  // Samma regel som de inbyggda orden (giltigtOrd): ledtråden får inte innehålla ordet. Jämförs efter samma
  // normalisering som ordet (NFC, versaler), så "Banan är gul" avslöjar BANAN.
  const avslojar = (ord, ledtrad) => !!ledtrad && ledtrad.normalize('NFC').toLocaleUpperCase('sv-SE').includes(ord);
  // Kapa på hela tecken (grafem), aldrig mitt i ett surrogatpar eller en emoji-sekvens.
  const DELARE = (() => { try { return new Intl.Segmenter('sv', { granularity: 'grapheme' }); } catch (_) { return null; } })();
  function kapaTecken(s, max) {
    const delar = DELARE ? Array.from(DELARE.segment(s), d => d.segment) : Array.from(s);
    return delar.length <= max ? s : delar.slice(0, max).join('');
  }
  // Panelens textruta sparas högst MAX_TEXT tecken. Kapat vid en radgräns, så att en halv rad aldrig blir ett ord.
  function kapaText(text) {
    const t = String(text || '');
    if (t.length <= MAX_TEXT) return t;
    const radslut = t.lastIndexOf('\n', MAX_TEXT);
    if (radslut >= 0) return t.slice(0, radslut).replace(/\r$/, '');
    const k = t.slice(0, MAX_TEXT);
    return /[\uD800-\uDBFF]$/.test(k) ? k.slice(0, -1) : k;
  }
  function skal(o) {
    if (!o) return 'ord saknas';
    const fel = [];
    if (/\s/u.test(o)) fel.push('mellanslag');
    if (/[-‐-―]/u.test(o)) fel.push('bindestreck');
    if (/\p{N}/u.test(o)) fel.push('siffror');
    if (/[^\p{L}\p{N}\s\-‐-―]/u.test(o)) fel.push('andra tecken än bokstäver');
    if (fel.length) return fel.join(', ');
    return Array.from(o).length < MIN_ORDLANGD ? 'för kort' : 'för långt';
  }
  function granskaEgna(text) {
    const ord = [], hoppade = [], forst = new Map();
    String(text || '').split(/\r?\n/).forEach((rad, i) => {
      if (!rad.trim()) return;
      const nr = i + 1, del = rad.indexOf(';');
      const o = norm(del < 0 ? rad : rad.slice(0, del)), l = kapaTecken(del < 0 ? '' : rad.slice(del + 1).trim(), MAX_LEDTRAD);
      if (!EGET_ORD.test(o)) { hoppade.push({ rad: nr, skal: skal(o) }); return; }
      const k = kommando(o);
      if (k) { hoppade.push({ rad: nr, skal: 'krockar med kommandot ' + KOMMANDONAMN[k] }); return; }
      if (avslojar(o, l)) { hoppade.push({ rad: nr, skal: 'ledtråden avslöjar ordet' }); return; }
      if (forst.has(o)) { hoppade.push({ rad: nr, skal: 'dubblett av rad ' + forst.get(o) }); return; }
      if (ord.length >= MAX_ORD) { hoppade.push({ rad: nr, skal: 'fler än ' + MAX_ORD + ' ord' }); return; }
      forst.set(o, nr); ord.push([o, l]);
    });
    return { ord, hoppade };
  }
  function egnaOrd(text) { return granskaEgna(text).ord; }
  // Ett eget ord som också är inbyggt finns en gång: det egna, med streamerns ledtråd.
  // Reserven: "bara egna" utan ett enda giltigt eget ord använder de inbyggda — en tom lista vore en trasig widget.
  function ordlista(w) {
    const egna = egnaOrd(w && w.ojOrd);
    if (w && w.ojBaraEgna && egna.length) return egna;
    const sett = new Set(egna.map(o => o[0]));
    return egna.concat(ORD.filter(o => !sett.has(o[0])));
  }
  // Ett frö ur text (FNV-1a) och en liten deterministisk slumpgenerator (mulberry32).
  function fro(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function slump(f) { let a = f >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function blanda(ord, runda) {
    const b = Array.from(ord);
    if (b.length < 2) return ord;
    const r = slump(fro(ord + '#' + runda));
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    const ut = b.join('');
    return ut === ord ? b.slice(1).concat(b[0]).join('') : ut;
  }
  // En runda: vilket ord, vilken blandning.
  // ROTATION (2026-11-23): varv 1 går i listans egen ordning (lätta ord först, som listan är skriven). Från varv 2
  // blandas ordningen, så den som tittar länge inte får samma ord i samma följd igen. Blandningen är bestämd av
  // varvnumret och listans längd — aldrig Math.random eller lokalt minne — så alla OBS-källor får samma ord. Ett nytt
  // varv börjar aldrig med det ord som var sist i varvet innan.
  function varvOrdning(langd, varv) {
    let fore = Array.from({ length: langd }, (_, i) => i);
    for (let k = 1; k <= varv; k++) {
      const r = slump(fro('ordjakten-varv#' + k + '#' + langd)), a = fore.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      if (a.length > 1 && a[0] === fore[fore.length - 1]) [a[0], a[1]] = [a[1], a[0]];
      fore = a;
    }
    return fore;
  }
  function runda(w, nr) {
    const lista = ordlista(w), n = lista.length, pos = ((nr % n) + n) % n, varv = Math.max(0, Math.floor(nr / n));
    const [ord, ledtrad] = lista[varv === 0 ? pos : varvOrdning(n, varv)[pos]];
    return { nr, ord, ledtrad, blandat: blanda(ord, nr) };
  }
  // Vad en chattrad betyder: 'ratt' (gissningen), 'nasta'/'losning' (moderator) eller null.
  function tolka(e, ord) {
    const text = norm(e && (e.comment || e.text || ''));
    if (!text) return null;
    const mod = !!(e.isModerator || e.isHost);
    if (mod) { const k = kommando(text); if (k) return k; }
    return text === ord ? 'ratt' : null;
  }

  // ---------- läget per widget ----------
  const LAGE = new Map();   // id → { nr, runda: {nr, ord, ledtrad}, lost: null | {namn, sjalv}, poang: {uid: {namn, p}}, timer }
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  function lage(w) {
    const id = String(w.id);
    let s = LAGE.get(id);
    if (!s) {
      s = { nr: 0, runda: null, lost: null, poang: {}, losta: [], timer: 0 };
      try { const sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null'); if (sp && Number.isInteger(sp.nr)) { s.nr = sp.nr; s.lost = sp.lost || null; s.poang = sp.poang || {}; s.losta = Array.isArray(sp.losta) ? sp.losta.filter(o => typeof o === 'string').slice(0, 2000) : []; s.runda = giltigRunda(sp.runda, sp.nr); } } catch (_) {}
      LAGE.set(id, s);
      if (!s.runda) { starta(w, s); spara(w); }
      if (s.lost) planeraNasta(w);
    }
    return s;
  }
  function spara(w) { const s = LAGE.get(String(w.id)); if (!s) return; try { localStorage.setItem(LAGRING + w.id, JSON.stringify({ nr: s.nr, runda: s.runda, lost: s.lost, poang: s.poang, losta: s.losta })); } catch (_) {} }
  // RUNDANS ORD LIGGER I LÄGET (2026-12-01). Förut sparades bara rundans nummer och ordet slogs upp i den lista som
  // gällde JUST NU: lade streamern till ett eget ord mitt i en runda byttes ordet, och en löst runda visade "Ordet var"
  // ett annat, ospelat ord. Nu tas ordet och ledtråden ur listan när rundan startar och ligger kvar rundan ut (även
  // över en omladdning). Panelens ändringar gäller från nästa runda.
  function giltigRunda(r, nr) { return r && r.nr === nr && typeof r.ord === 'string' && EGET_ORD.test(r.ord) && typeof r.ledtrad === 'string' ? { nr, ord: r.ord, ledtrad: r.ledtrad.slice(0, 200) } : null; }
  function starta(w, s) { const r = runda(w, s.nr); s.runda = { nr: s.nr, ord: r.ord, ledtrad: r.ledtrad }; }
  function aktuellRunda(w) {
    const s = lage(w);
    if (!s.runda || s.runda.nr !== s.nr) { starta(w, s); spara(w); }
    const { nr, ord, ledtrad } = s.runda;
    return { nr, ord, ledtrad, blandat: blanda(ord, nr) };
  }
  // I OBS RITAS BARA DEN HÄR WIDGETENS EGNA NODER OM — ALDRIG HELA LAYOUTEN (2026-11-09).
  // render() bygger om varje widget i layouten. Under en sändning rev det allt annat som just spelade
  // (uppmätt med Match 1 vs 1, som gjorde samma sak varje sekund: Battle MVP syntes 0,8 s i stället
  // för 10 s och Top Gifts gåvovideo kom aldrig igång). I overlayn finns ingen panel att bygga om, så
  // där skrivs widgetens egen nod om med wh() — samma mönster som triggerBattleMvp i media.js.
  // I studion är det render() som förut: där ska panelen och katalogen följa med.
  function ritaEgna() {
    if (typeof wh !== 'function') return false;
    const noder = [...document.querySelectorAll('.widget[data-id]')];
    let alla = true;
    for (const w of widgetar()) {
      if (w.hidden) continue;
      const mina = noder.filter(n => n.dataset.id === String(w.id));
      if (!mina.length) { alla = false; continue; }
      const html = wh(w);
      for (const n of mina) n.outerHTML = html;
    }
    return alla;
  }
  const ritaOm = () => { try { if (OVERLAY && ritaEgna()) return; if (typeof render === 'function') render(); } catch (_) {} };
  // RUNDORNA RITAR BARA ORDJAKTENS EGNA NODER — ÄVEN I STUDION (2026-11-24). Ett löst ord, en lösning och nästa
  // ord anropade förut render() i studion: två hela omritningar per löst ord, och avataren och resten av layouten
  // revs och hoppade (samma fel som quizets klocka). Panelen visar ingenting som rundan ändrar. Panelens
  // inställningar och Börja om använder fortfarande ritaOm().
  const ritaLevande = () => { try { if (ritaEgna()) return; if (typeof render === 'function') render(); } catch (_) {} };
  function planeraNasta(w) {
    const s = lage(w);
    clearTimeout(s.timer);
    s.timer = setTimeout(() => { const lw = hitta(w.id); if (lw) nasta(lw); }, klamp(w.ojPaus, 2, 60, 8) * 1000);
  }
  // Nästa runda vars ord ingen har löst. Är alla ord lösta börjar listan om: de lösta töms och nästa runda tas som den är.
  function nastaOlosta(w, s) {
    const lista = ordlista(w), losta = new Set(s.losta);
    if (lista.every(([o]) => losta.has(o))) { s.losta = []; return s.nr + 1; }
    let nr = s.nr + 1;
    for (let i = 0; i < lista.length * 2 && losta.has(runda(w, nr).ord); i++) nr += 1;
    return nr;
  }
  function nasta(w) { const s = lage(w); clearTimeout(s.timer); s.nr = nastaOlosta(w, s); s.lost = null; starta(w, s); spara(w); ritaLevande(); }
  function losning(w) { const s = lage(w); if (s.lost) return; s.lost = { namn: '', sjalv: true }; spara(w); ritaLevande(); planeraNasta(w); }
  function vinnare(w, uid, namn) {
    const s = lage(w);
    if (s.lost) return false;
    const p = klamp(w.ojPoang, 1, 1000, 100);
    const rad = s.poang[uid] || (s.poang[uid] = { namn, p: 0 });
    rad.namn = namn; rad.p += p;
    s.lost = { namn, sjalv: false, p };
    const ord = aktuellRunda(w).ord;
    if (!s.losta.includes(ord)) s.losta.push(ord);
    spara(w); ritaLevande(); planeraNasta(w);
    return true;
  }
  function nollstall(w) { const s = lage(w); clearTimeout(s.timer); s.nr = 0; s.lost = null; s.poang = {}; s.losta = []; starta(w, s); spara(w); ritaOm(); }
  // En chattrad mot en widget. Returnerar vad som hände (för proven).
  function hantera(w, e) {
    const s = lage(w), r = aktuellRunda(w), vad = tolka(e, r.ord);
    if (vad === 'nasta') { nasta(w); return 'nasta'; }
    if (vad === 'losning') { losning(w); return 'losning'; }
    if (vad === 'ratt' && !s.lost) {
      const uid = String(e.userId || e.username || '');
      if (!uid) return null;
      const namn = String(e.nickname || e.username || 'Tittare').slice(0, 40);
      return vinnare(w, uid, namn) ? 'vinst' : null;
    }
    return null;
  }

  // ---------- render ----------
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const s = lage(w), r = aktuellRunda(w), lista = ordlista(w);
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const skala = klamp(w.widgetScale, 0.1, 5, 1) * (klamp(w.width, 160, 900, 300) / 300);
    const bokstaver = Array.from(s.lost ? r.ord : r.blandat).map(c => `<span class="oj-bokstav">${esc(c)}</span>`).join('');
    const topp = Object.values(s.poang).sort((a, b) => b.p - a.p).slice(0, klamp(w.ojTopp, 0, 5, 3));
    const besked = !s.lost ? '' : s.lost.sjalv ? `Lösning: ${esc(r.ord)} · inga poäng` : `${esc(s.lost.namn)} löste ordet! +${s.lost.p}`;
    return `<div class="widget vyra-ordjakten${s.lost ? ' oj-lost' : ''}${valt ? ' selected' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${Number(w.layer) || 1}">`
      + `<div class="oj-kort"><div class="oj-meta"><span>${esc(String(w.ojRubrik == null ? 'ORDJAKTEN' : w.ojRubrik).slice(0, 24) || 'ORDJAKTEN')}</span><span>${(s.nr % lista.length) + 1} / ${lista.length}</span></div>`
      + `<div class="oj-titel">${s.lost ? 'Ordet var' : 'Ordna bokstäverna'}</div><div class="oj-bokstaver${Array.from(r.ord).length > 7 ? ' oj-langt' : ''}">${bokstaver}</div>`
      + `<div class="oj-tips">${esc(r.ledtrad)}${r.ledtrad ? ' · ' : ''}${Array.from(r.ord).length} bokstäver</div>`
      + `<div class="oj-besked">${besked || 'Skriv hela ordet i chatten'}</div>`
      + (topp.length ? `<ol class="oj-topp">${topp.map(t => `<li><span>${esc(t.namn)}</span><b>${t.p}</b></li>`).join('')}</ol>` : '')
      + `</div>` + (valt ? '<span class="resize-handle">↘</span>' : '') + '</div>';
  };

  // ---------- chatten ----------
  window.addEventListener('vyra-live-event', ev => {
    const e = ev && ev.detail;
    if (!e || String(e.type || '').toLowerCase().replace(/[\s_-]/g, '') !== 'chat' && String(e.type || '').toLowerCase() !== 'chatcommand') return;
    const at = Number(e.at || (e.timestamp && Date.parse(e.timestamp)));
    if (Number.isFinite(at) && at > 0 && Date.now() - at > FARSKT_MS) return;
    for (const w of widgetar()) if (!w.hidden) { try { hantera(w, e); } catch (_) {} }
  });

  // ---------- panelen ----------
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const g = granskaEgna(w.ojOrd), egna = g.ord.length, baraEgna = !!w.ojBaraEgna;
    // Innehållsfilens version är intern och visas inte (granskningen 2026-12-04); bara att filen saknas sägs.
    const innehall = INNEHALLSVERSION ? '' : 'Innehållsfilen saknas — bara de första orden finns.';
    // Vad panelen säger om orden följer vad widgeten faktiskt använder (granskningen 2026-12-01).
    const ordrad = baraEgna && egna ? `${egna} egna ord. Bara dina egna ord används.`
      : baraEgna ? `<b class="oj-varning">Inga giltiga egna ord — de inbyggda orden används tills du lägger till egna.</b> ${ORD.length} inbyggda svenska ord.${innehall ? ' ' + innehall : ''}`
      : `${egna ? egna + ' egna ord.' : 'Inga egna ord ännu.'} ${ORD.length} inbyggda svenska ord finns också.${innehall ? ' ' + innehall : ''}`;
    const VISA = 5, h = g.hoppade;
    const hoppade = !h.length ? '' : `<small class="oj-hoppade">${h.length === 1 ? '1 rad hoppades' : h.length + ' rader hoppades'} över: `
      + h.slice(0, VISA).map(x => `rad ${x.rad} (${esc(x.skal)})`).join(', ') + (h.length > VISA ? ` och ${h.length - VISA} till` : '')
      + `. Se reglerna ovanför rutan.</small>`;
    return `<h3>ORDJAKTEN</h3><div class="template-badge">CHATTEN GISSAR · LIVE</div><div hidden><input id="pt" value="Ordjakten"><input id="pv" value=""></div>`
      // SÅ FUNKAR DET (David 2026-11-12): överst i panelen, så att den som just lagt widgeten i layouten ser hur den används.
      // Panelramen (vyra-paket-panel.js) flyttar blocken och raderna till sina sektioner med id:t; .pk-under syns bara i ramen.
      + `<div class="property-group oj-hjalp"><h4>SÅ FUNKAR DET</h4><div id="ojBlockHjalp" class="oj-hjalp"><small class="pk-under">Så funkar det</small><ol>`
      + `<li>Ställ widgeten där den syns i bilden. Den startar direkt med första ordet.</li>`
      + `<li>Tittarna skriver hela ordet i chatten. Bara ordet – inga emojis eller utropstecken efter.</li>`
      + `<li>Först med rätt svar får poängen. Vinnaren och topplistan visas i widgeten. Ett löst ord kommer inte igen – nästa ord är alltid nytt, och först när alla är lösta börjar listan om.</li>`
      + `<li>Du och dina moderatorer skriver !nästa för nytt ord och !lösning för att visa ordet utan poäng.</li>`
      + `<li>Poängen ligger kvar mellan sändningar. Börja om här nedanför nollställer förhandsvisningen i studion – poängen i OBS ligger kvar.</li>`
      + `</ol></div></div>`
      // FORMATET (David 2026-12-01): förklaringen står före rutan, och siffrorna kommer ur samma konstanter som granskaEgna.
      + `<div class="property-group"><h4>ORDEN</h4><div id="ojBlockOrd"><small class="pk-under">Orden</small><div class="oj-format"><p>Ett ord per rad: <b>ORD; ledtråd</b></p>`
      + `<pre class="oj-exempel">KATT; Ett husdjur som jamar\nREGNBÅGE; Syns när sol och regn möts</pre>`
      + `<small>Ordet är ${MIN_ORDLANGD}–${MAX_ORDLANGD} bokstäver (åäö går bra), utan mellanslag, siffror eller bindestreck. Ledtråden är frivillig, högst ${MAX_LEDTRAD} tecken (längre kortas) och får inte innehålla ordet. NÄSTA och LÖSNING går inte att använda eftersom de är kommandon. Högst ${MAX_ORD} ord.</small></div>`
      + `<label>Egna ord<textarea id="ojOrd" rows="5">${esc(w.ojOrd || '')}</textarea></label>`
      + hoppade + `<small>${ordrad}</small>`
      + `<label><input id="ojBaraEgna" type="checkbox"${w.ojBaraEgna ? ' checked' : ''}> Använd bara mina egna ord</label></div></div>`
      + `<div class="property-group"><h4>REGLER</h4><div id="ojBlockRegler"><small class="pk-under">Regler</small><label>Poäng för rätt svar<input id="ojPoang" type="number" min="1" max="1000" value="${klamp(w.ojPoang, 1, 1000, 100)}"></label>`
      + `<label>Paus före nästa ord (sekunder)<input id="ojPaus" type="number" min="2" max="60" value="${klamp(w.ojPaus, 2, 60, 8)}"></label>`
      + `<label>Visa topplista (antal)<input id="ojTopp" type="number" min="0" max="5" value="${klamp(w.ojTopp, 0, 5, 3)}"></label>`
      + `<small>Inga gåvokrav, inga priser.</small></div></div>`
      + `<div class="property-group"><h4>TEXT</h4><label>Rubrik<input id="ojRubrik" maxlength="24" value="${esc(w.ojRubrik == null ? 'ORDJAKTEN' : w.ojRubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="ojBlockTesta"><small class="pk-under">Testa här i studion</small><button type="button" id="ojTestaRatt">Låt en testtittare svara rätt</button> <button type="button" id="ojNasta">Nästa ord</button> <button type="button" id="ojLosning">Visa lösning</button> <button type="button" id="ojNoll">Börja om</button><small>Bara här i studion. OBS styrs av chatten.</small></div></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${klamp(w.width, 160, 900, 300)}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`
      + `<button class="delete" id="del">Ta bort</button>`;
  };

  // ---------- katalogen ----------
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-oj-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'oj-katalog';
    sek.innerHTML = '<h4>ORDJAKTEN</h4>';
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.ojSkapa = '1'; b.dataset.catalogKey = 'catalog:vyrapaket:ordjakten';
    b.innerHTML = '<span><b>Ordjakten</b><small>Chatten gissar det blandade ordet – först rätt får poäng</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create('catalog:vyrapaket:ordjakten');
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save(); ritaOm();
      if (typeof toast === 'function') toast('Ordjakten tillagd · se Så funkar det i panelen');
    };
    sek.append(b);
    cat.append(sek);
  }

  const oldBind = bind;
  bind = function () {
    oldBind();
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    katalog();
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return;
    const q = s => document.querySelector(s);
    const satt = (falt, v) => { w[falt] = v; if (typeof save === 'function') save(); ritaOm(); };
    let el;
    if ((el = q('#ojOrd'))) el.onchange = e => satt('ojOrd', kapaText(e.target.value));
    if ((el = q('#ojBaraEgna'))) el.onchange = e => satt('ojBaraEgna', e.target.checked);
    if ((el = q('#ojPoang'))) el.onchange = e => satt('ojPoang', klamp(Math.round(+e.target.value), 1, 1000, 100));
    if ((el = q('#ojPaus'))) el.onchange = e => satt('ojPaus', klamp(Math.round(+e.target.value), 2, 60, 8));
    if ((el = q('#ojTopp'))) el.onchange = e => satt('ojTopp', klamp(Math.round(+e.target.value), 0, 5, 3));
    if ((el = q('#ojRubrik'))) el.onchange = e => satt('ojRubrik', String(e.target.value || '').slice(0, 24));
    if ((el = q('#ojTestaRatt'))) el.onclick = () => { const r = aktuellRunda(w); hantera(w, { type: 'chat', userId: 'test-1', username: 'testtittare', nickname: 'Testtittare', comment: r.ord }); };
    if ((el = q('#ojNasta'))) el.onclick = () => nasta(w);
    if ((el = q('#ojLosning'))) el.onclick = () => losning(w);
    if ((el = q('#ojNoll'))) el.onclick = () => nollstall(w);
  };

  // Stillbild för pixelvakten: första rundan, olöst, ingen topplista.
  function stilla() { for (const w of widgetar()) { const s = lage(w); clearTimeout(s.timer); s.nr = 0; s.lost = null; s.poang = {}; s.losta = []; starta(w, s); } ritaOm(); return document.querySelectorAll('.vyra-ordjakten').length; }

  window.VyraOrdjakten = Object.freeze({ typ: TYP, ORD, INNEHALLSVERSION, norm, egnaOrd, granskaEgna, kapaText, KOMMANDON, GRANSER: Object.freeze({ minOrd: MIN_ORDLANGD, maxOrd: MAX_ORDLANGD, maxLedtrad: MAX_LEDTRAD, maxAntal: MAX_ORD }), ordlista, blanda, varvOrdning, runda, aktuellRunda, tolka, hantera, lage, nasta, losning, nollstall, stilla, _lage: LAGE });
  ritaOm();
})();
