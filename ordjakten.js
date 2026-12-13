// ordjakten.js — ORDJAKTEN / WORD SCRAMBLE (David 2026-11-07, sparad prototyp "Ordjakten"). En egen widgettyp,
// templateWordHunt: ett ord med blandade bokstäver och en ledtråd. Tittarna skriver hela ordet i TikTok-chatten;
// den som först skriver rätt får poäng. Inga gåvokrav och inga priser.
//
// SAMMA VINNARE I VARJE OBS-KÄLLA. Varje källa räknar själv, men på samma händelseström i samma ordning (servern
// skickar den likadant till alla). Därför är bokstavsblandningen bestämd av ordet och rundan (ett frö, aldrig
// Math.random) och "först" är den första rätta chattraden i strömmen — inte klockan i en viss webbläsare.
//
// LÖSTA ORD KOMMER INTE IGEN (David 2026-11-23: "om folk har svarat på de frågor kommer nya"). Ett ord som en tittare
// har löst väljs inte i senare matcher, så nästa match har bara ord som ingen har svarat på. Först när de olösta inte
// räcker till en match töms listan och allt börjar om. Bara lösta ord räknas — ett ord som visats med !lösning kan komma igen.
// Listan över lösta ord byggs av samma händelseström i varje OBS-källa, så alla källor hoppar likadant.
//
// MODERATORERNA STYR I CHATTEN: !nästa (nytt ord) och !lösning (visa ordet, inga poäng). Bara chattrader med
// isModerator räknas, så kommandot når alla OBS-källor utan en egen servertransport. Efter ett löst eller visat
// ord kommer nästa automatiskt efter en paus (standard 8 s). Spelet går i matcher om 10 ord med ledtrådar över tid,
// svit-bonus och topplista med pilar — se "matcher" nedan (David 2026-12-11).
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
  // ---------- matcher (David 2026-12-11) ----------
  // MATCHER OM 10 ORD. Förut kom ett ord i taget utan slut och poängen räknades för evigt: ingen vann någonsin, och en
  // ny tittare kunde aldrig komma ikapp. Nu är en match ojMatch ord (standard 10), från korta till långa. Efter det
  // sista ordet visas vinnaren och topp 5 i SLUT_MS, och sedan börjar nästa match med nya ord och poängen från noll.
  // LÖSTA ORD KOMMER INTE IGEN (David 2026-11-23): en match väljer bara ord som ingen har löst; först när alla är lösta
  // börjar listan om. Bara lösta ord räknas — ett ord som visats med !lösning eller som ingen löste kan komma igen.
  //
  // LEDTRÅDAR ÖVER TID. Löser ingen ordet visas en bokstav på rätt plats var HINT_MS, högst MAX_HINT och aldrig så
  // många att färre än två bokstäver är dolda. Ett ord som löses tidigt ger mer: full poäng, sedan 75, 50 och 25 %.
  // Har ingen löst det när alla ledtrådar visats och ytterligare en period gått, visas ordet utan poäng.
  // Klockan börjar inte när ordet visas utan vid den första chattraden efter det: på en tom sändning står ordet still
  // i stället för att snurra vidare ensamt.
  //
  // SVIT. Den som löser flera ord i rad (ingen annan löste något emellan, och inget ord visades utan vinnare) får 25 %
  // extra per ord i sviten utöver det första, högst dubbelt. Sviten syns i beskedet och i topplistan ("3 i rad").
  //
  // SAMMA I VARJE OBS-KÄLLA. Alla tider räknas ur chattradernas egna tidsstämplar (servertid): när ordet löstes, när
  // klockan startade. Klockan i webbläsaren avgör bara NÄR en källa ritar nästa läge, aldrig VAD läget blir.
  const HINT_MS = 10000, MAX_HINT = 4, SLUT_MS = 15000, STANDARD_MATCH = 10, SVIT_STEG = 0.25, SVIT_MAX = 2;
  const matchLangd = w => klamp(w && w.ojMatch, 3, 30, STANDARD_MATCH);
  const paus = w => klamp(w && w.ojPaus, 2, 60, 8) * 1000;
  const maxHint = ord => Math.max(0, Math.min(MAX_HINT, Array.from(ord).length - 2));
  // Ledtrådarnas ordning: vilka positioner som visas först, bestämt av ordet (samma i varje källa).
  function hintOrdning(ord) {
    const r = slump(fro('ordjakten-hint#' + ord)), a = Array.from(ord).map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Andelen av poängen efter h ledtrådar: 100, 75, 50, 25, 25 %.
  const poangAndel = h => Math.max(0.25, 1 - 0.25 * h);
  const svitFaktor = n => Math.min(SVIT_MAX, 1 + SVIT_STEG * Math.max(0, n - 1));
  // MATCHENS ORD: streamerns egna olösta ord först. Bland de inbyggda olösta orden väljs ungefär 40 % korta (högst 5 bokstäver), 30 % mellan (6–7) och 30 % långa,
  // blandade ur matchens nummer, och sorteras sedan på längd — korta först. Räcker inte en sort fylls det på med andra.
  function valjOrd(w, m, losta) {
    const lista = ordlista(w), sett = new Set(losta || []), egna = new Set(egnaOrd(w && w.ojOrd).map(o => o[0]));
    let pool = lista.filter(o => !sett.has(o[0]));
    const olosta = new Set(pool.map(o => o[0]));
    let nollstall = false;
    // Räcker de olösta inte till en hel match börjar listan om — men de sista olösta orden kommer med först.
    if (pool.length < Math.min(matchLangd(w), lista.length)) { pool = lista.slice(); nollstall = true; }
    const r = slump(fro('ordjakten-match#' + m + '#' + lista.length));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const n = Math.min(matchLangd(w), pool.length), len = o => Array.from(o[0]).length;
    const vilja = [[o => len(o) <= 5, Math.round(n * 0.4)], [o => len(o) >= 6 && len(o) <= 7, Math.round(n * 0.3)], [o => len(o) >= 8, n]];
    // Streamerns egna olösta ord kommer först, före fördelningen på längd: de är skälet att skriva egna ord.
    const valda = pool.filter(o => olosta.has(o[0]) && (nollstall || egna.has(o[0]))).slice(0, n);
    for (const [passar, antal] of vilja) for (const o of pool) { if (valda.length >= n || valda.filter(passar).length >= antal) break; if (passar(o) && !valda.includes(o)) valda.push(o); }
    for (const o of pool) { if (valda.length >= n) break; if (!valda.includes(o)) valda.push(o); }
    const ordning = new Map(pool.map((o, i) => [o, i]));
    return { ord: valda.sort((a, b) => len(a) - len(b) || ordning.get(a) - ordning.get(b)).map(o => [o[0], o[1]]), nollstall };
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
  // { m: matchnummer, ord: matchens ord [[ord, ledtråd]], i: ordets plats i matchen, nr: löpnummer för blandningen,
  //   tillg: när ordet visades, t0: när klockan startade (första chattraden därefter) eller null,
  //   lost: null | { namn, uid, sjalv, auto, p, h, svit, at }, slut: null | { at }, poang: {uid: {namn, p}},
  //   fore: topplistans uid före det senaste lösta ordet (för pilarna), svit: { uid, n } | null, losta: [ord] }
  const LAGE = new Map();
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const hitta = id => widgetar().find(w => String(w.id) === String(id)) || null;
  const giltigaOrd = l => Array.isArray(l) && l.length > 0 && l.every(o => Array.isArray(o) && typeof o[0] === 'string' && EGET_ORD.test(o[0]) && typeof o[1] === 'string');
  function nyMatch(w, s, m, tillg) {
    const v = valjOrd(w, m, s.losta);
    if (v.nollstall) s.losta = [];
    s.m = m; s.ord = v.ord.map(o => [o[0], o[1].slice(0, 200)]); s.i = 0; s.tillg = tillg; s.t0 = null;
    s.lost = null; s.slut = null; s.poang = {}; s.fore = []; s.svit = null; s.nr += 1;
  }
  const AVTRYCK = new Map();   // widget-id → [text, bara egna, avtryck]: granskningen körs bara när texten ändras
  function egnaAvtryck(w) {
    const text = String((w && w.ojOrd) || ''), bara = !!(w && w.ojBaraEgna), id = String(w && w.id), c = AVTRYCK.get(id);
    if (c && c[0] === text && c[1] === bara) return c[2];
    const v = fro(egnaOrd(text).map(o => o[0]).join('\n') + '|' + (bara ? 1 : 0));
    AVTRYCK.set(id, [text, bara, v]);
    return v;
  }
  function lage(w) {
    const id = String(w.id);
    let s = LAGE.get(id);
    if (!s) {
      s = { m: 0, ord: [], i: 0, nr: -1, tillg: 0, t0: null, lost: null, slut: null, poang: {}, fore: [], svit: null, losta: [] };
      try {
        const sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null');
        if (sp && Number.isInteger(sp.m) && giltigaOrd(sp.ord) && Number.isInteger(sp.i) && sp.i >= 0 && sp.i < sp.ord.length) {
          Object.assign(s, { m: sp.m, ord: sp.ord, i: sp.i, nr: Number.isInteger(sp.nr) ? sp.nr : 0, tillg: Number(sp.tillg) || 0, t0: Number.isFinite(sp.t0) ? sp.t0 : null,
            lost: sp.lost && typeof sp.lost === 'object' ? sp.lost : null, slut: sp.slut && Number.isFinite(sp.slut.at) ? { at: sp.slut.at } : null,
            poang: sp.poang && typeof sp.poang === 'object' ? sp.poang : {}, fore: Array.isArray(sp.fore) ? sp.fore.map(String) : [],
            svit: sp.svit && typeof sp.svit.uid === 'string' && Number.isInteger(sp.svit.n) ? sp.svit : null });
        }
        if (sp && Array.isArray(sp.losta)) s.losta = sp.losta.filter(o => typeof o === 'string').slice(0, 2000);
        if (sp && Number.isInteger(sp.lista)) s.lista = sp.lista;
      } catch (_) {}
      LAGE.set(id, s);
      if (!s.ord.length) { nyMatch(w, s, 1, 0); s.lista = egnaAvtryck(w); spara(w); }
    }
    // NYA EGNA ORD GÄLLER DIREKT (David 2026-12-13: "när jag lägger mina egna ord det funkar inte"). Matchens ord
    // väljs när matchen börjar, så inklistrade ord syntes först i nästa match — flera minuter senare. Nu bär läget ett
    // fingeravtryck av streamerns egna ord och "bara egna"; ändras det börjar en ny match direkt, med de egna orden
    // först. Tittarnas poäng följer med. Varje OBS-källa ser samma inställning och gör samma sak. Ett läge utan
    // avtryck (sparat före ändringen) får bara avtrycket: en uppdatering startar aldrig om en pågående match, och
    // de inbyggda orden ingår inte, så en ny innehållsfil gör det inte heller.
    const avtryck = egnaAvtryck(w);
    if (s.lista == null) s.lista = avtryck;
    else if (s.lista !== avtryck) { const p = s.poang; nyMatch(w, s, s.m + 1, 0); s.poang = p; s.lista = avtryck; spara(w); }
    return s;
  }
  function spara(w) {
    const s = LAGE.get(String(w.id)); if (!s) return;
    try { localStorage.setItem(LAGRING + w.id, JSON.stringify({ m: s.m, ord: s.ord, i: s.i, nr: s.nr, tillg: s.tillg, t0: s.t0, lost: s.lost, slut: s.slut, poang: s.poang, fore: s.fore, svit: s.svit, losta: s.losta, lista: s.lista })); } catch (_) {}
  }
  // MATCHENS ORD LIGGER I LÄGET (som rundans ord 2026-12-01): orden väljs när matchen börjar och ligger kvar matchen
  // ut, även över en omladdning. Panelens ändringar gäller från nästa match — utom egna ord, som startar en ny match direkt.
  function aktuellRunda(w) {
    const s = lage(w), [ord, ledtrad] = s.ord[s.i];
    return { nr: s.nr, ord, ledtrad, blandat: blanda(ord, s.nr) };
  }
  // Hur många ledtrådar som visas vid tiden nu (0 innan klockan startat).
  const ledtradar = (s, nu) => (s.t0 == null || s.lost ? (s.lost ? s.lost.h || 0 : 0) : Math.min(maxHint(s.ord[s.i][0]), Math.floor(Math.max(0, nu - s.t0) / HINT_MS)));
  const avslojasVid = s => s.t0 == null ? Infinity : s.t0 + (maxHint(s.ord[s.i][0]) + 1) * HINT_MS;
  // Topplistan i ordning: poäng, sedan namn.
  const ordnad = s => Object.entries(s.poang).map(([uid, x]) => ({ uid, namn: x.namn, p: x.p })).sort((a, b) => b.p - a.p || a.namn.localeCompare(b.namn, 'sv'));
  // FRAMÅT: för läget fram till tiden nu — ett ord som ingen löste visas, efter pausen kommer nästa ord, efter det sista
  // ordet slutställningen och därefter en ny match. Allt räknas ur de sparade tiderna. Returnerar om något ändrades.
  function framat(w, nu) {
    const s = lage(w);
    let andrat = false;
    for (let varv = 0; varv < 50; varv++) {
      if (s.slut) {
        if (nu < s.slut.at + SLUT_MS) break;
        nyMatch(w, s, s.m + 1, s.slut.at + SLUT_MS);
      } else if (s.lost) {
        const nasta_ = s.lost.at + (s.lost.hoppad ? 0 : paus(w));
        if (nu < nasta_) break;
        if (s.i + 1 >= s.ord.length) s.slut = { at: nasta_ };
        else { s.i += 1; s.nr += 1; s.tillg = nasta_; s.t0 = null; s.lost = null; }
      } else if (nu >= avslojasVid(s)) {
        s.lost = { namn: '', sjalv: true, auto: true, p: 0, h: maxHint(s.ord[s.i][0]), at: avslojasVid(s) }; s.svit = null;
      } else break;
      andrat = true;
    }
    if (andrat) spara(w);
    return andrat;
  }
  // !nästa: nästa ord direkt (i slutställningen: nästa match direkt). !lösning: visa ordet, inga poäng.
  function nasta(w, at) {
    const s = lage(w), nu = Number(at) || Date.now();
    framat(w, nu);
    if (s.slut) s.slut.at = nu - SLUT_MS;
    else { if (!s.lost) s.svit = null; s.lost = { namn: '', sjalv: true, hoppad: true, p: 0, h: ledtradar(s, nu), at: nu }; }
    framat(w, nu); spara(w); ritaLevande();
  }
  function losning(w, at) {
    const s = lage(w), nu = Number(at) || Date.now();
    framat(w, nu);
    if (s.lost || s.slut) return;
    s.lost = { namn: '', sjalv: true, p: 0, h: ledtradar(s, nu), at: nu }; s.svit = null;
    spara(w); ritaLevande();
  }
  function vinnare(w, uid, namn, at) {
    const s = lage(w);
    if (s.lost || s.slut) return false;
    const h = ledtradar(s, at), n = s.svit && s.svit.uid === uid ? s.svit.n + 1 : 1;
    const p = Math.round(klamp(w.ojPoang, 1, 1000, 100) * poangAndel(h) * svitFaktor(n));
    s.fore = ordnad(s).map(x => x.uid);
    const rad = s.poang[uid] || (s.poang[uid] = { namn, p: 0 });
    rad.namn = namn; rad.p += p;
    s.svit = { uid, n };
    s.lost = { namn, uid, sjalv: false, p, h, svit: n, at };
    const ord = s.ord[s.i][0];
    if (!s.losta.includes(ord)) s.losta.push(ord);
    spara(w); ritaLevande();
    return true;
  }
  function nollstall(w) { const s = lage(w); s.losta = []; s.nr = -1; nyMatch(w, s, 1, 0); spara(w); ritaOm(); }
  // En chattrad mot en widget, bedömd på radens egen tid. Returnerar vad som hände (för proven).
  function hantera(w, e, nu) {
    const at = Number(e && e.at) || nu || Date.now(), s = lage(w);
    if (framat(w, at)) ritaLevande();
    if (!s.slut && !s.lost && s.t0 == null && at >= s.tillg) { s.t0 = at; spara(w); }
    const r = aktuellRunda(w), vad = tolka(e, r.ord);
    if (vad === 'nasta') { nasta(w, at); return 'nasta'; }
    if (vad === 'losning') { losning(w, at); return 'losning'; }
    if (vad === 'ratt' && !s.lost && !s.slut) {
      const uid = String(e.userId || e.username || '');
      if (!uid) return null;
      const namn = String(e.nickname || e.username || 'Tittare').slice(0, 40);
      return vinnare(w, uid, namn, at) ? 'vinst' : null;
    }
    return null;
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

  // KLOCKAN: rita om när något syns ändras (ledtråd, nedräkning, nästa ord, slutställning) — bara Ordjaktens egna noder.
  let senast = '';
  setInterval(() => {
    const nu = Date.now();
    let andrat = false;
    for (const w of widgetar()) if (!w.hidden) { try { andrat = framat(w, nu) || andrat; } catch (_) {} }
    const nyckel = widgetar().filter(w => !w.hidden).map(w => { const s = lage(w); return [w.id, s.m, s.i, !!s.lost, !!s.slut, ledtradar(s, nu), sekunderKvar(s, w, nu)].join(':'); }).join('|');
    if (andrat || nyckel !== senast) { senast = nyckel; if (widgetar().length) ritaLevande(); }
  }, 500);
  // Sekunder till nästa sak som händer: ny bokstav, ordet visas, nästa ord eller nästa match.
  function sekunderKvar(s, w, nu) {
    const till = s.slut ? s.slut.at + SLUT_MS : s.lost ? s.lost.at + (s.lost.hoppad ? 0 : paus(w)) : s.t0 == null ? Infinity
      : ledtradar(s, nu) < maxHint(s.ord[s.i][0]) ? s.t0 + (ledtradar(s, nu) + 1) * HINT_MS : avslojasVid(s);
    return Number.isFinite(till) ? Math.max(0, Math.ceil((till - nu) / 1000)) : -1;
  }

  // ---------- render ----------
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const s = lage(w), nu = Date.now(), r = aktuellRunda(w);
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const skala = klamp(w.widgetScale, 0.1, 5, 1) * (klamp(w.width, 160, 900, 300) / 300);
    const rubrik = esc(String(w.ojRubrik == null ? 'ORDJAKTEN' : w.ojRubrik).slice(0, 24) || 'ORDJAKTEN');
    const kvar = sekunderKvar(s, w, nu), visaTopp = klamp(w.ojTopp, 0, 5, 3);
    const pil = x => x > 0 ? '<i class="oj-upp">▲</i>' : x < 0 ? '<i class="oj-ner">▼</i>' : '<i></i>';
    const svitAv = uid => s.svit && s.svit.uid === uid && s.svit.n >= 2 ? `<small class="oj-svit">${s.svit.n} i rad</small>` : '';
    const lista = (rader, pilar) => `<ol class="oj-topp${pilar ? ' oj-pilar' : ''}">${rader.map((t, k) => `<li><em>${k + 1}</em><span>${esc(t.namn)}</span>${svitAv(t.uid)}${pilar ? pil(t.rorelse) : ''}<b>${t.p}</b></li>`).join('')}</ol>`;
    const huvud = (hoger, extra) => `<div class="widget vyra-ordjakten${extra}${valt ? ' selected' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${Number(w.layer) || 1}">`
      + `<div class="oj-kort"><div class="oj-meta"><span>${rubrik}</span><span>${hoger}</span></div>`;
    const fot = `</div>` + (valt ? '<span class="resize-handle">↘</span>' : '') + '</div>';
    if (s.slut) {
      const topp = ordnad(s).slice(0, 5), etta = topp[0];
      return huvud('MATCH ' + s.m + ' · KLAR', ' oj-slut')
        + `<div class="oj-titel">Matchen är slut</div>`
        + (etta ? `<div class="oj-vinnare">${esc(etta.namn)} vann matchen!</div>` + lista(topp, false) : '<div class="oj-besked">Ingen löste ett ord den här matchen</div>')
        + `<div class="oj-tips oj-nasta">Ny match om ${kvar} s · alla börjar från noll</div>` + fot;
    }
    const h = ledtradar(s, nu), ordning = hintOrdning(r.ord).slice(0, h), tecken = Array.from(r.ord);
    const bokstaver = Array.from(s.lost ? r.ord : r.blandat).map(c => `<span class="oj-bokstav">${esc(c)}</span>`).join('');
    const ledrad = !s.lost && h > 0 ? `<div class="oj-ledrad">${tecken.map((c, k) => `<span${ordning.includes(k) ? '' : ' class="oj-dold"'}>${ordning.includes(k) ? esc(c) : ''}</span>`).join('')}</div>` : '';
    const vardeNu = Math.round(klamp(w.ojPoang, 1, 1000, 100) * poangAndel(h));
    const besked = s.lost ? (s.lost.sjalv ? (s.lost.auto ? `Ingen löste det · inga poäng` : s.lost.hoppad ? 'Hoppade över ordet' : `Lösning: ${esc(r.ord)} · inga poäng`)
      : `${esc(s.lost.namn)} löste ordet! +${s.lost.p}${s.lost.svit >= 2 ? ' · ' + s.lost.svit + ' i rad' : ''}`)
      : s.t0 == null ? 'Skriv hela ordet i chatten'
      : h < maxHint(r.ord) ? `${vardeNu} poäng · ny bokstav om ${kvar} s` : `${vardeNu} poäng · ordet visas om ${kvar} s`;
    // Efter ett löst ord: pilar för den som klättrat (eller är ny på listan) och den som tappat, mot listan före ordet.
    const pilar = !!(s.lost && !s.lost.sjalv);
    const topp = ordnad(s).slice(0, visaTopp).map((x, plats) => { const f = s.fore.indexOf(x.uid); return Object.assign({ rorelse: !pilar ? 0 : f < 0 || f > plats ? 1 : f < plats ? -1 : 0 }, x); });
    return huvud('ORD ' + (s.i + 1) + ' / ' + s.ord.length, s.lost ? ' oj-lost' : '')
      + `<div class="oj-titel">${s.lost ? 'Ordet var' : 'Ordna bokstäverna'}</div><div class="oj-bokstaver${tecken.length > 7 ? ' oj-langt' : ''}">${bokstaver}</div>` + ledrad
      + `<div class="oj-tips">${esc(r.ledtrad)}${r.ledtrad ? ' · ' : ''}${tecken.length} bokstäver</div>`
      + `<div class="oj-besked">${besked}</div>`
      + (topp.length ? lista(topp, pilar) : '') + fot;
  };

  // ---------- chatten ----------
  window.addEventListener('vyra-live-event', ev => {
    const e = ev && ev.detail;
    if (!e || String(e.type || '').toLowerCase().replace(/[\s_-]/g, '') !== 'chat' && String(e.type || '').toLowerCase() !== 'chatcommand') return;
    const at = Number(e.at || (e.timestamp && Date.parse(e.timestamp)));
    if (Number.isFinite(at) && at > 0 && Date.now() - at > FARSKT_MS) return;
    for (const w of widgetar()) if (!w.hidden) { try { hantera(w, e, Date.now()); } catch (_) {} }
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
      + `<li>Ställ widgeten där den syns i bilden. En match är ${matchLangd(w)} ord, från korta till långa, och den startar direkt med första ordet.</li>`
      + `<li>Tittarna skriver hela ordet i chatten. Bara ordet – inga emojis eller utropstecken efter. Klockan börjar vid den första chattraden.</li>`
      + `<li>Först med rätt svar får poängen. Löser ingen ordet visas en bokstav på rätt plats var 10:e sekund, och ordet ger mindre ju fler bokstäver som visats: 100, 75, 50 och sedan 25 %. Den som löser flera ord i rad får 25 % extra per ord i sviten, högst dubbelt.</li>`
      + `<li>Efter sista ordet visas vinnaren och topp 5, och 15 sekunder senare börjar en ny match med nya ord och poängen från noll. Ett löst ord kommer inte igen förrän alla är lösta. Du och dina moderatorer skriver !nästa för nytt ord och !lösning för att visa ordet utan poäng.</li>`
      + `<li>Matchen ligger kvar mellan sändningar. Börja om här nedanför nollställer förhandsvisningen i studion – matchen i OBS ligger kvar.</li>`
      + `</ol></div></div>`
      // FORMATET (David 2026-12-01): förklaringen står före rutan, och siffrorna kommer ur samma konstanter som granskaEgna.
      + `<div class="property-group"><h4>ORDEN</h4><div id="ojBlockOrd"><small class="pk-under">Orden</small><div class="oj-format"><p>Ett ord per rad: <b>ORD; ledtråd</b></p>`
      + `<pre class="oj-exempel">KATT; Ett husdjur som jamar\nREGNBÅGE; Syns när sol och regn möts</pre>`
      + `<small>Ordet är ${MIN_ORDLANGD}–${MAX_ORDLANGD} bokstäver (åäö går bra), utan mellanslag, siffror eller bindestreck. Ledtråden är frivillig, högst ${MAX_LEDTRAD} tecken (längre kortas) och får inte innehålla ordet. NÄSTA och LÖSNING går inte att använda eftersom de är kommandon. Högst ${MAX_ORD} ord.</small></div>`
      + `<label>Egna ord<textarea id="ojOrd" rows="5">${esc(w.ojOrd || '')}</textarea></label>`
      + hoppade + `<small>${ordrad}</small>`
      + `<label><input id="ojBaraEgna" type="checkbox"${w.ojBaraEgna ? ' checked' : ''}> Använd bara mina egna ord</label></div></div>`
      + `<div class="property-group"><h4>REGLER</h4><div id="ojBlockRegler"><small class="pk-under">Regler</small><label>Poäng för rätt svar<input id="ojPoang" type="number" min="1" max="1000" value="${klamp(w.ojPoang, 1, 1000, 100)}"></label>`
      + `<label>Ord per match<input id="ojMatch" type="number" min="3" max="30" value="${matchLangd(w)}"></label>`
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
    if ((el = q('#ojMatch'))) el.onchange = e => satt('ojMatch', klamp(Math.round(+e.target.value), 3, 30, STANDARD_MATCH));
    if ((el = q('#ojPaus'))) el.onchange = e => satt('ojPaus', klamp(Math.round(+e.target.value), 2, 60, 8));
    if ((el = q('#ojTopp'))) el.onchange = e => satt('ojTopp', klamp(Math.round(+e.target.value), 0, 5, 3));
    if ((el = q('#ojRubrik'))) el.onchange = e => satt('ojRubrik', String(e.target.value || '').slice(0, 24));
    if ((el = q('#ojTestaRatt'))) el.onclick = () => { const r = aktuellRunda(w); hantera(w, { type: 'chat', userId: 'test-1', username: 'testtittare', nickname: 'Testtittare', comment: r.ord, at: Date.now() }, Date.now()); };
    if ((el = q('#ojNasta'))) el.onclick = () => nasta(w);
    if ((el = q('#ojLosning'))) el.onclick = () => losning(w);
    if ((el = q('#ojNoll'))) el.onclick = () => nollstall(w);
  };

  // Stillbild för pixelvakten: första rundan, olöst, ingen topplista.
  function stilla() { for (const w of widgetar()) { const s = lage(w); s.losta = []; s.nr = -1; nyMatch(w, s, 1, 0); } ritaOm(); return document.querySelectorAll('.vyra-ordjakten').length; }

  window.VyraOrdjakten = Object.freeze({ typ: TYP, ORD, INNEHALLSVERSION, norm, egnaOrd, granskaEgna, kapaText, KOMMANDON, GRANSER: Object.freeze({ minOrd: MIN_ORDLANGD, maxOrd: MAX_ORDLANGD, maxLedtrad: MAX_LEDTRAD, maxAntal: MAX_ORD }), ordlista, blanda, valjOrd, hintOrdning, poangAndel, svitFaktor, aktuellRunda, tolka, hantera, framat, lage, nasta, losning, nollstall, stilla, HINT_MS, MAX_HINT, SLUT_MS, _lage: LAGE });
  ritaOm();
})();
