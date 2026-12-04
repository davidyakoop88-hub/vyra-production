// quiz.js — QUIZ (David 2026-11-07, sparad prototyp "Quiz"). En egen widgettyp, templateQuiz, med tre designer:
// Frågerad, Spelkort och Quiz Show. Tre startpaket (Allmänbildning, Sport, Gaming) med källor, plus egna frågor.
//
// GRATIS ANMÄLAN. Alla som svarar A, B eller C i chatten är med. Prototypens gåvokrav byggs INTE: en gåva som
// villkor för att få delta kan bryta mot TikToks LIVE-regler, och det ska kontrolleras innan det övervägs.
// Inga priser och inga utbetalningar.
//
// EN MODERATOR STARTAR OMGÅNGEN med !quiz i chatten (eller streamern med ▶ i studion, bara studion). Sedan går
// frågorna av sig själva: svarsfönster (standard 20 s), rättning och paus (standard 6 s), till slutställningen.
// Ett svar per tittare och fråga — det första räknas, och poängen nycklas på userId. Värd och moderatorer kan
// skriva !nästa (nästa fråga direkt) och !lösning (rättningen direkt) — samma ord som Ordjakten, se hoppa().
//
// SAMMA RESULTAT I VARJE OBS-KÄLLA. Tidslinjen räknas från startkommandots tidsstämpel (servertid) och varje svar
// bedöms på sin egen tidsstämpel — inte på när en viss webbläsare råkade få det. Svarsalternativens ordning är
// bestämd av ett frö (frågans id + omgångens start), aldrig Math.random. Läget överlever en omladdning.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraQuiz) return;

  const TYP = 'templateQuiz';
  const OVERLAY = (() => { try { return document.documentElement.classList.contains('overlay-output') || new URLSearchParams(location.search).has('overlay'); } catch (_) { return false; } })();
  const DESIGNER = [['fragerad', 'Frågerad', 'Smal rad med turkos kant'], ['spelkort', 'Spelkort', 'Ljust kort som en spelbiljett'], ['quizshow', 'Frågesport', 'Blå tv-studio med runda svar']];
  const DESIGN = Object.fromEntries(DESIGNER.map(d => [d[0], d]));
  const FARSKT_MS = 15000, LAGRING = 'vyra-quiz-', BOKSTAVER = ['A', 'B', 'C'];
  // NÖDPAKET: prototypens tre startpaket, med källorna ordagrant. Resten av innehållet ligger i spelinnehall.js.
  const NODPAKET = {
    allman: { namn: 'Allmänbildning', fragor: [
      ['g1', 'Vilken planet kallas den röda planeten?', ['Venus', 'Mars', 'Jupiter'], 1, 'https://science.nasa.gov/mars/facts/'],
      ['g2', 'Vilken är solsystemets största planet?', ['Jorden', 'Saturnus', 'Jupiter'], 2, 'https://science.nasa.gov/jupiter/'],
      ['g3', 'Hur många sidor har en hexagon?', ['Fem', 'Sex', 'Åtta'], 1, 'Matematisk definition: hexagon är en sexhörning.']] },
    sport: { namn: 'Sport', fragor: [
      ['s1', 'Hur många spelare får ett lag högst ha på planen i vanlig elvamannafotboll?', ['Nio', 'Elva', 'Tretton'], 1, 'https://www.theifab.com/laws/latest/the-players/'],
      ['s2', 'Hur många spelare per lag är på planen i vanlig 5 mot 5-basket?', ['Fem', 'Sex', 'Sju'], 0, 'https://about.fiba.basketball/en/our-sport/official-basketball-rules'],
      ['s3', 'Vilken av dessa sporter spelas med en basketboll?', ['Badminton', 'Basket', 'Ishockey'], 1, 'https://about.fiba.basketball/en/our-sport/official-basketball-rules']] },
    gaming: { namn: 'Gaming', fragor: [
      ['v1', 'Vad heter Marios bror?', ['Wario', 'Toad', 'Luigi'], 2, 'https://mario.nintendo.com/ca/characters/'],
      ['v2', 'Vilken typ har Pikachu i Pokémon-spelen?', ['Eld', 'Elektrisk', 'Vatten'], 1, 'https://www.pokemon.com/uk/pokedex/pikachu'],
      ['v3', 'Vilken Minecraft-varelse är känd för att explodera?', ['Creeper', 'Ko', 'Bybo'], 0, 'https://www.minecraft.net/en-us/article/meet-creeper']] }
  };
  // INNEHÅLLET kommer från spelinnehall.js (laddas före den här filen). Poster som inte är giltiga hoppas över — en trasig
  // rad får aldrig stoppa en sändning — och ett paket kan inte ersätta ett startpaket eller heta 'egna'.
  const INNEHALL = (typeof window !== 'undefined' && window.VyraSpelinnehall) || {};
  const INNEHALLSVERSION = typeof INNEHALL.version === 'string' ? INNEHALL.version.slice(0, 20) : '';
  const giltigFraga = f => Array.isArray(f) && typeof f[0] === 'string' && f[0] && typeof f[1] === 'string' && f[1] && Array.isArray(f[2]) && f[2].length === 3
    && f[2].every(x => typeof x === 'string' && x) && new Set(f[2]).size === 3 && Number.isInteger(f[3]) && f[3] >= 0 && f[3] <= 2;
  const PAKET = (() => {
    const ut = Object.assign({}, NODPAKET), id = new Set(Object.values(NODPAKET).flatMap(p => p.fragor.map(f => f[0])));
    const data = INNEHALL.quiz && INNEHALL.quiz.paket;
    if (data && typeof data === 'object') for (const [k, p] of Object.entries(data)) {
      if (!/^[a-z0-9]+$/.test(k) || k === 'egna' || NODPAKET[k] || !p || typeof p.namn !== 'string' || !Array.isArray(p.fragor)) continue;
      const fragor = p.fragor.filter(f => giltigFraga(f) && !id.has(f[0]) && id.add(f[0])).map(f => [f[0], f[1], f[2].slice(), f[3], typeof f[4] === 'string' ? f[4] : '']);
      if (fragor.length) ut[k] = { namn: p.namn.slice(0, 40), fragor };
    }
    return ut;
  })();

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const norm = s => String(s == null ? '' : s).normalize('NFC').trim().replace(/^[!#]+/, '').replace(/\s+/g, ' ').toLocaleUpperCase('sv-SE');
  const design = w => DESIGN[w && w.qzDesign] ? w.qzDesign : 'fragerad';
  const tider = w => ({ svar: klamp(w && w.qzTid, 10, 60, 20) * 1000, paus: klamp(w && w.qzPaus, 3, 30, 6) * 1000 });

  // ---------- ren logik (provas utan DOM i tests/quiz.test.js) ----------
  // Egna frågor: en per rad, "Fråga | svar A | svar B | svar C | rätt bokstav".
  // GRANSKNINGEN (2026-12-01): varje rad som inte blir en fråga får ett skäl som panelen visar — förut försvann den
  // tyst. Tomma rader är inget fel. Samma krav som paketen (giltigFraga): tre olika svar. Två svar räknas som lika om
  // de bara skiljer sig i skiftläge eller mellanslag, för det är så tittaren ser dem. Rader med fler än fem delar
  // godtas som förut om de fem första är en giltig fråga; annars är det oftast ett "|" i texten, och skälet säger det.
  // GRÄNSERNA står med samma siffror i panelens formatinstruktion (provet läser panelen och jämför med GRANSER).
  // Längre fråga eller svar kortas av; rader efter den femtionde giltiga frågan hoppas över.
  const EGNA_MAX = 50, EGNA_FRAGA_MAX = 140, EGNA_SVAR_MAX = 60;
  const FEL_DELAR = 'ska ha 5 delar: Fråga | A | B | C | rätt bokstav', FEL_RATT = 'rätt svar ska vara A, B eller C';
  function granskaEgna(text) {
    const fragor = [], fel = [];
    let over = 0;
    String(text || '').split(/\r\n|\r|\n/).forEach((rad, i) => {
      if (!rad.trim()) return;
      const d = rad.split('|').map(x => x.trim()), avvisa = skal => { fel.push({ rad: i + 1, skal }); };
      if (d.length < 5) return avvisa(FEL_DELAR);
      const svar = [d[1], d[2], d[3]].map(x => x.slice(0, EGNA_SVAR_MAX)), ratt = BOKSTAVER.indexOf(norm(d[4]));
      const skal = !d[0] ? 'tom fråga' : svar.some(x => !x) ? 'tomt svar' : ratt < 0 ? FEL_RATT
        : new Set(svar.map(x => x.normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('sv-SE'))).size < 3 ? 'två likadana svar' : '';
      if (skal) return avvisa(d.length > 5 ? FEL_DELAR : skal);
      if (fragor.length >= EGNA_MAX) { over++; return; }
      fragor.push(['e' + i, d[0].slice(0, EGNA_FRAGA_MAX), svar, ratt, '']);
    });
    return { fragor, fel, over };
  }
  const egnaFragor = text => granskaEgna(text).fragor;
  // ROTATION (2026-11-23): varje omgång får en egen blandning av paketet och tar de första N frågorna. Blandningen
  // räknas ur omgångens starttid (samma för alla OBS-källor) — aldrig ur lokalt minne eller Math.random, så alla
  // källor visar samma frågor i samma ordning. Utan start (vila, studion) gäller paketets egen ordning.
  const STANDARD_ANTAL = 10;
  function ordna(lista, fraFro) {
    const r = slump(fro(fraFro)), a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function fragor(w, start) {
    const bland = (l, nyckel) => (start > 0 ? ordna(l, 'quiz#' + nyckel + '#' + start + '#' + l.length) : l);
    if (w && w.qzPaket === 'egna') return bland(egnaFragor(w && w.qzEgna), 'egna');
    const nyckel = PAKET[w && w.qzPaket] ? w.qzPaket : 'allman', p = PAKET[nyckel];
    return bland(p.fragor, nyckel).slice(0, klamp(w && w.qzAntal, 1, 50, Math.min(p.fragor.length, STANDARD_ANTAL)));
  }
  // OMGÅNGENS FRÅGOR ÄR LÅSTA (2026-12-01). När en omgång startar sparas dess frågor (text, svar, rätt bokstav) i
  // läget. Ändras egna frågor, paket eller antal i panelen mitt i en omgång byts alltså inte frågan på skärmen, och
  // svaren (nycklade på position i den låsta listan) rättas mot frågorna som faktiskt visades. Panelens ändringar
  // gäller från nästa omgång. Varje OBS-källa låser samma lista, för den räknas ur samma inställningar och samma
  // start. Ett läge utan låst lista (sparat före ändringen) faller tillbaka på inställningarna som förut, liksom ett läge
  // vars start satts direkt utan starta() (katalogens testadapter, stilla()): låset gäller bara den start det gjordes för.
  function omgang(w, start) {
    const s = start > 0 && w ? lage(w) : null;
    return s && s.start === start && s.lastStart === start && Array.isArray(s.fragor) ? s.fragor : fragor(w, start);
  }
  function fro(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function slump(f) { let a = f >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Svarsalternativen i en bestämd ordning för just den här omgången. Returnerar [{text, ratt}] i visningsordning.
  function alternativ(fraga, start) {
    const r = slump(fro(fraga[0] + '#' + start)), ordning = [0, 1, 2];
    for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ordning[i], ordning[j]] = [ordning[j], ordning[i]]; }
    return ordning.map(k => ({ text: fraga[2][k], ratt: k === fraga[3] }));
  }
  // Var i tidslinjen är vi? { fas: 'vila'|'fraga'|'svar'|'slut', i, kvar } — bara ur start, klockan och hoppen.
  // HOPPEN (!nästa, !lösning, 2026-12-01) är en förskjutning i ms som läggs på den förflutna tiden. Den räknas ur
  // kommandots egen tidsstämpel, så varje källa som får samma händelser får samma förskjutning. s.start ändras
  // aldrig (den är fröet för blandningen och nyckeln för låset), och förskjutningen gäller bara den start den hör till.
  const skiftFor = (w, start) => { if (!w || w.id == null) return 0; const s = lage(w); return s.start === start ? s.skift || 0 : 0; };
  function fas(w, start, nu) {
    if (!start) return { fas: 'vila', i: -1, kvar: 0 };
    const n = omgang(w, start).length, t = tider(w), varv = t.svar + t.paus, gatt = nu - start + skiftFor(w, start);
    if (gatt < 0) return { fas: 'vila', i: -1, kvar: 0 };
    const i = Math.floor(gatt / varv);
    if (i >= n) return { fas: 'slut', i: n - 1, kvar: 0 };
    const inne = gatt - i * varv;
    return inne < t.svar ? { fas: 'fraga', i, kvar: Math.ceil((t.svar - inne) / 1000) } : { fas: 'svar', i, kvar: 0 };
  }
  // Vad en chattrad betyder: { start } (moderatorns !quiz), { nasta } / { losning } (värd och moderatorer, samma
  // ord som Ordjakten), { svar: 0..2 } eller null.
  function tolka(e) {
    const text = norm(e && (e.comment || e.text || ''));
    if (!text) return null;
    const mod = !!(e.isModerator || e.isHost);
    if (mod && /^(QUIZ|STARTA QUIZ)$/.test(text)) return { start: true };
    if (mod && /^(NÄSTA|NASTA|NEXT)$/.test(text)) return { nasta: true };
    if (mod && /^(LÖSNING|LOSNING|SOLUTION)$/.test(text)) return { losning: true };
    const k = BOKSTAVER.indexOf(text);
    return k >= 0 ? { svar: k } : null;
  }

  // ---------- läget per widget ----------
  const LAGE = new Map();   // id → { start, svar: {i: {uid: k}}, namn: {uid: namn}, fragor, lastStart, skift: ms, hoppade: [i] }
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  function lage(w) {
    const id = String(w.id);
    let s = LAGE.get(id);
    if (!s) {
      s = { start: 0, svar: {}, namn: {}, fragor: null, lastStart: 0, skift: 0, hoppade: [] };
      try {
        const sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null');
        if (sp && Number.isFinite(sp.start)) {
          s.start = sp.start; s.svar = sp.svar || {}; s.namn = sp.namn || {};
          s.fragor = Array.isArray(sp.fragor) && sp.fragor.length && sp.fragor.every(giltigFraga) ? sp.fragor : null;
          s.lastStart = s.fragor && Number.isFinite(sp.lastStart) ? sp.lastStart : 0;
          s.skift = Number.isFinite(sp.skift) && sp.skift > 0 ? sp.skift : 0;
          s.hoppade = Array.isArray(sp.hoppade) ? sp.hoppade.filter(i => Number.isInteger(i) && i >= 0) : [];
        }
      } catch (_) {}
      LAGE.set(id, s);
    }
    return s;
  }
  function spara(w) { const s = LAGE.get(String(w.id)); if (!s) return; try { localStorage.setItem(LAGRING + w.id, JSON.stringify(s)); } catch (_) {} }
  // Poängen: frågor som är rättade (fas svar/slut efter dem), rätt svar ger qzPoang. En fråga som hoppades över med
  // !nästa innan den rättades ger inga poäng till någon.
  function poang(w, nu) {
    const s = lage(w), f = fas(w, s.start, nu), lista = omgang(w, s.start), p = klamp(w.qzPoang, 1, 1000, 100), ut = {};
    for (let i = 0; i < lista.length; i++) {
      const rattad = f.fas === 'slut' || i < f.i || (i === f.i && f.fas === 'svar');
      if (!rattad) break;
      if (s.hoppade.includes(i)) continue;
      const alt = alternativ(lista[i], s.start), rattK = alt.findIndex(a => a.ratt);
      for (const [uid, k] of Object.entries(s.svar[i] || {})) if (k === rattK) ut[uid] = (ut[uid] || 0) + p;
    }
    return Object.entries(ut).map(([uid, p]) => ({ uid, namn: s.namn[uid] || 'Tittare', p })).sort((a, b) => b.p - a.p || a.namn.localeCompare(b.namn, 'sv'));
  }
  // En omgång utan frågor startar aldrig: den skulle bara visa ett tomt quiz i OBS. Returnerar om den startade.
  function starta(w, at) {
    const start = Number(at) || Date.now(), lista = fragor(w, start);
    if (!lista.length) return false;
    const s = lage(w); s.start = start; s.svar = {}; s.namn = {}; s.fragor = lista.map(f => [f[0], f[1], f[2].slice(), f[3], f[4]]); s.lastStart = start; s.skift = 0; s.hoppade = []; spara(w); ritaOm();
    return true;
  }
  function nollstall(w) { const s = lage(w); s.start = 0; s.svar = {}; s.namn = {}; s.fragor = null; s.lastStart = 0; s.skift = 0; s.hoppade = []; spara(w); ritaOm(); }
  // !nästa: under frågan eller rättningen → nästa fråga direkt (efter sista: slutställningen). En fråga som hoppas
  // över innan den rättats hamnar i s.hoppade och ger inga poäng; en rättad fråga behåller sin rättning.
  // !lösning: under frågan → rättningen direkt (svaren som kommit in rättas, inga fler tas emot). Annars ingenting.
  // Hoppet räknas ur kommandots `at`, aldrig ur Date.now(), och läggs i s.skift — se fas().
  function hoppa(w, nasta, at) {
    const s = lage(w), f = fas(w, s.start, at);
    if (f.fas !== 'fraga' && !(nasta && f.fas === 'svar')) return null;
    const t = tider(w), gatt = at - s.start + (s.skift || 0), mal = nasta ? (f.i + 1) * (t.svar + t.paus) : f.i * (t.svar + t.paus) + t.svar;
    if (nasta && f.fas === 'fraga' && !s.hoppade.includes(f.i)) s.hoppade.push(f.i);
    s.skift = (s.skift || 0) + Math.max(0, mal - gatt);
    spara(w);
    return nasta ? 'nasta' : 'losning';
  }
  // En chattrad mot en widget, bedömd på radens egen tid. Returnerar vad som hände.
  function hantera(w, e, nu) {
    const t = tolka(e), at = Number(e && e.at) || nu || Date.now();
    if (!t) return null;
    if (t.start) { const f = fas(w, lage(w).start, at); if (f.fas === 'fraga' || f.fas === 'svar') return null; return starta(w, at) ? 'start' : null; }
    if (t.nasta || t.losning) return hoppa(w, !!t.nasta, at);
    const s = lage(w), f = fas(w, s.start, at);
    if (f.fas !== 'fraga') return null;
    const uid = String(e.userId || e.username || '');
    if (!uid) return null;
    const svar = s.svar[f.i] || (s.svar[f.i] = {});
    if (uid in svar) return 'redan';
    svar[uid] = t.svar;
    s.namn[uid] = String(e.nickname || e.username || 'Tittare').slice(0, 40);
    spara(w);
    return 'svar';
  }
  // I OBS RITAS BARA DEN HÄR WIDGETENS EGNA NODER OM — ALDRIG HELA LAYOUTEN (2026-11-09).
  // render() bygger om varje widget i layouten. Under en sändning rev det allt annat som just spelade
  // (uppmätt med Match 1 vs 1, som gjorde samma sak varje sekund: Battle MVP syntes 0,8 s i stället
  // för 10 s och Top Gifts gåvovideo kom aldrig igång). I overlayn finns ingen panel att bygga om, så
  // där skrivs widgetens egen nod om med wh() — samma mönster som triggerBattleMvp i media.js.
  // I studion är det render() bara för panelens knappar; klockan och chatten använder ritaLevande() nedan.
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
  // KLOCKAN OCH CHATTEN RITAR BARA QUIZETS EGNA NODER — ÄVEN I STUDION (David 2026-11-24, video: "varför min
  // layout glappar den så"). Förut anropade de render() i studion: en gång i sekunden under hela omgången och
  // en gång per chattsvar. Varje gång revs avataren, gåvoraden och allt annat och byggdes upp igen, och
  // layouten hoppade synligt. Panelen visar ingenting som klockan eller svaren ändrar, så den behöver inte
  // följa med. Panelens egna knappar (starta, nollställ, inställningar) använder fortfarande ritaOm().
  const ritaLevande = () => { try { if (ritaEgna()) return; if (typeof render === 'function') render(); } catch (_) {} };

  // ---------- render ----------
  let STILLA = false;
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const s = lage(w), nu = Date.now(), lista = STILLA ? fragor(w, 0) : omgang(w, s.start);
    let f = STILLA ? { fas: 'fraga', i: 0, kvar: tider(w).svar / 1000 } : fas(w, s.start, nu);
    // I OBS syns quizet bara under en omgång med frågor. "Inga frågor ännu" är en studiotext och får aldrig nå OBS.
    const visa = OVERLAY && !lista.length ? null : f.fas === 'vila' ? (OVERLAY ? null : { fas: 'vila', i: 0 }) : f;
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const skala = klamp(w.widgetScale, 0.1, 5, 1) * (klamp(w.width, 180, 900, 300) / 300);
    const kropp = (() => {
      if (!visa) return '';
      if (!lista.length) return '<div class="qz-fraga">Inga frågor ännu</div><div class="qz-tips">Välj ett paket eller skriv egna frågor i panelen.</div>';
      if (visa.fas === 'slut') {
        const topp = poang(w, nu).slice(0, 3);
        return `<div class="qz-fraga">Slutställning</div>` + (topp.length ? `<ol class="qz-topp">${topp.map(t => `<li><span>${esc(t.namn)}</span><b>${t.p}</b></li>`).join('')}</ol>` : '<div class="qz-tips">Ingen svarade rätt den här gången.</div>');
      }
      const fr = lista[Math.max(0, visa.i)], alt = alternativ(fr, s.start || 0), rattad = visa.fas === 'svar';
      const antal = Object.keys(s.svar[visa.i] || {}).length;
      return `<div class="qz-fraga">${esc(fr[1])}</div><div class="qz-alt">${alt.map((a, k) => `<div class="qz-rad${rattad ? (a.ratt ? ' qz-ratt' : ' qz-fel') : ''}"><b>${BOKSTAVER[k]}</b><span>${esc(a.text)}</span></div>`).join('')}</div>`
        + `<div class="qz-tips">${visa.fas === 'vila' ? 'En moderator skriver !quiz i chatten för att starta' : rattad ? 'Rätt svar: ' + BOKSTAVER[alt.findIndex(a => a.ratt)] : 'Skriv A, B eller C · ett svar per person'}${visa.fas !== 'vila' ? ' · ' + antal + ' svar' : ''}</div>`;
    })();
    const topp = visa && visa.fas !== 'slut' && visa.fas !== 'vila' ? poang(w, nu).slice(0, 1) : [];
    return `<div class="widget vyra-quiz qz-${design(w)}${visa ? '' : ' qz-dold'}${valt ? ' selected' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${Number(w.layer) || 1}">`
      + `<div class="qz-kort"><div class="qz-topprad"><span>${visa && visa.fas !== 'slut' && visa.fas !== 'vila' ? 'FRÅGA ' + (visa.i + 1) + ' / ' + lista.length : esc(String(w.qzRubrik == null ? 'QUIZ' : w.qzRubrik).slice(0, 24) || 'QUIZ')}</span>`
      + `<span class="qz-klocka">${visa && visa.fas === 'fraga' ? visa.kvar + ' s' : visa && visa.fas === 'svar' ? 'RÄTTNING' : visa && visa.fas === 'slut' ? 'KLART' : 'SVARA I CHATTEN'}</span></div>`
      + kropp + (topp.length ? `<div class="qz-ledare">Leder: ${esc(topp[0].namn)} · ${topp[0].p}</div>` : '') + `</div>`
      + (valt ? '<span class="resize-handle">↘</span>' : '') + '</div>';
  };
  // Klockan: rita om varje sekund medan en omgång pågår (bara då).
  let senastFas = '';
  setInterval(() => {
    if (STILLA) return;
    const nu = Date.now();
    const aktiv = widgetar().filter(w => !w.hidden && lage(w).start && fas(w, lage(w).start, nu).fas !== 'vila');
    const nyckel = aktiv.map(w => { const f = fas(w, lage(w).start, nu); return w.id + f.fas + f.i + f.kvar; }).join('|');
    if (nyckel !== senastFas) { senastFas = nyckel; if (aktiv.length) ritaLevande(); }
  }, 500);

  // ---------- chatten ----------
  window.addEventListener('vyra-live-event', ev => {
    const e = ev && ev.detail;
    if (!e) return;
    const typ = String(e.type || '').toLowerCase();
    if (typ !== 'chat' && typ !== 'chatcommand') return;
    const at = Number(e.at || (e.timestamp && Date.parse(e.timestamp)));
    if (Number.isFinite(at) && at > 0 && Date.now() - at > FARSKT_MS) return;
    for (const w of widgetar()) if (!w.hidden) { try { if (hantera(w, e, Date.now())) ritaLevande(); } catch (_) {} }
  });

  // ---------- panelen ----------
  // Rader i "Egna frågor" som inte blev frågor: radnummer och skäl, högst fyra, sedan "och N till".
  const VISA_FEL = 4;
  function hoppade(g) {
    if (!g.fel.length && !g.over) return '';
    const rader = g.fel.slice(0, VISA_FEL).map(f => `<li>Rad ${f.rad}: ${esc(f.skal)}</li>`).join('') + (g.fel.length > VISA_FEL ? `<li>och ${g.fel.length - VISA_FEL} till</li>` : '');
    const rubrik = [g.over ? 'Bara de första ' + EGNA_MAX + ' frågorna används, ' + g.over + ' till hoppades över.' : '', g.fel.length ? (g.fel.length === 1 ? 'En rad hoppades över:' : g.fel.length + ' rader hoppades över:') : ''].filter(Boolean).join(' ');
    return `<div class="qz-hoppade"><small>${rubrik}</small>${rader ? '<ul>' + rader + '</ul>' : ''}</div>`;
  }
  const EXEMPEL = ['Vilken färg har himlen? | Grön | Blå | Röd | B', 'Hur många ben har en spindel? | 6 | 8 | 10 | B'];
  const pagar = w => { const s = lage(w), f = fas(w, s.start, Date.now()); return f.fas === 'fraga' || f.fas === 'svar'; };
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const lista = fragor(w), d = design(w), granskat = granskaEgna(w.qzEgna);
    const paket = w.qzPaket === 'egna' ? 'egna' : PAKET[w.qzPaket] ? w.qzPaket : 'allman';
    return `<h3>QUIZ</h3><div class="template-badge">CHATTEN SVARAR A, B ELLER C · LIVE</div><div hidden><input id="pt" value="Quiz"><input id="pv" value=""></div>`
      // Panelramen (vyra-paket-panel.js) flyttar blocken och raderna till sina sektioner med id:t; .pk-under syns bara i ramen.
      + `<div class="property-group"><h4>FRÅGORNA</h4><div id="qzBlockFragor"><label>Paket<select id="qzPaket">${Object.entries(PAKET).map(([k, p]) => `<option value="${k}"${k === paket ? ' selected' : ''}>${esc(p.namn)} · ${p.fragor.length} frågor</option>`).join('')}<option value="egna"${paket === 'egna' ? ' selected' : ''}>Egna frågor</option></select></label>`
      + (paket !== 'egna' ? `<label>Frågor per omgång<input id="qzAntal" type="number" min="1" max="50" value="${klamp(w.qzAntal, 1, 50, Math.min(PAKET[paket].fragor.length, STANDARD_ANTAL))}"></label><small>Varje omgång får en egen blandning av paketet, så tittarna ser inte samma frågor i samma ordning varje gång.</small>` : '')
      + `<div class="qz-format"><small>En fråga per rad: <b>Fråga | svar A | svar B | svar C | rätt bokstav</b></small>`
      + EXEMPEL.map(x => `<code>${esc(x)}</code>`).join('')
      + `<small>Tre olika svar, rätt bokstav är A, B eller C, frågan högst ${EGNA_FRAGA_MAX} tecken och varje svar högst ${EGNA_SVAR_MAX} (längre text kortas av), högst ${EGNA_MAX} frågor. Välj paketet "Egna frågor" för att använda dem — de blandas inte med paketens frågor.</small></div>`
      + `<label>Egna frågor<textarea id="qzEgna" rows="4">${esc(w.qzEgna || '')}</textarea></label>`
      + hoppade(granskat)
      + `<small>${lista.length} frågor i omgången.${paket === 'egna' && lista.length > 1 ? ' De blandas i en ny ordning varje omgång.' : ''}${pagar(w) ? ' En omgång pågår — ändringar gäller från nästa omgång.' : ''}${paket !== 'egna' ? ' Källor finns för frågorna i paketen.' : ''}${INNEHALLSVERSION ? '' : ' Innehållsfilen saknas — bara startpaketen finns.'}</small></div></div>`
      + `<div class="property-group"><h4>OMGÅNGEN</h4><div id="qzBlockOmgang"><small class="pk-under">Omgången</small><label>Svarstid per fråga (sekunder)<input id="qzTid" type="number" min="10" max="60" value="${tider(w).svar / 1000}"></label>`
      + `<label>Paus efter rättningen (sekunder)<input id="qzPaus" type="number" min="3" max="30" value="${tider(w).paus / 1000}"></label>`
      + `<label>Poäng för rätt svar<input id="qzPoang" type="number" min="1" max="1000" value="${klamp(w.qzPoang, 1, 1000, 100)}"></label>`
      + `<small>En moderator startar med !quiz i chatten. Under omgången kan du och dina moderatorer skriva !nästa för att hoppa till nästa fråga (en fråga som hoppas över innan rättningen ger inga poäng) och !lösning för att visa rätt svar direkt. Alla som svarar A, B eller C är med — ingen gåva krävs, inga priser. Ett svar per person och fråga; det första räknas.</small></div></div>`
      + `<div class="property-group"><h4>DESIGN</h4><label>Design<select id="qzDesign">${DESIGNER.map(x => `<option value="${x[0]}"${x[0] === d ? ' selected' : ''}>${esc(x[1])}</option>`).join('')}</select></label><label>Rubrik<input id="qzRubrik" maxlength="24" value="${esc(w.qzRubrik == null ? 'QUIZ' : w.qzRubrik)}"></label></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="qzBlockTesta"><small class="pk-under">Testa här i studion</small><button type="button" id="qzStarta">Starta här</button> <button type="button" id="qzTestsvar">Låt testtittare svara</button> <button type="button" id="qzNoll">Nollställ</button><small>Bara här i studion. I OBS startar en moderator med !quiz.</small></div></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${klamp(w.width, 180, 900, 300)}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`
      + `<button class="delete" id="del">Ta bort</button>`;
  };

  // ---------- katalogen ----------
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-qz-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'qz-katalog';
    sek.innerHTML = '<h4>QUIZ</h4>';
    DESIGNER.forEach(([id, namn, text]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.qzSkapa = id; b.dataset.catalogKey = 'catalog:vyrapaket:quiz:' + id;
      b.innerHTML = `<span><b>Quiz · ${esc(namn)}</b><small>${esc(text)}</small></span>`;
      b.onclick = () => {
        if (!window.VyraWidgets || typeof state === 'undefined') return;
        const w = window.VyraWidgets.create('catalog:vyrapaket:quiz:' + id);
        state.widgets.push(w); selected = w.id;
        if (typeof save === 'function') save(); ritaOm();
        if (typeof toast === 'function') toast('Quiz · ' + namn + ' tillagd');
      };
      sek.append(b);
    });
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
    if ((el = q('#qzPaket'))) el.onchange = e => satt('qzPaket', e.target.value === 'egna' || PAKET[e.target.value] ? e.target.value : 'allman');
    if ((el = q('#qzAntal'))) el.onchange = e => satt('qzAntal', klamp(Math.round(+e.target.value), 1, 50, STANDARD_ANTAL));
    if ((el = q('#qzEgna'))) el.onchange = e => satt('qzEgna', String(e.target.value || '').slice(0, 10000));
    if ((el = q('#qzTid'))) el.onchange = e => satt('qzTid', klamp(Math.round(+e.target.value), 10, 60, 20));
    if ((el = q('#qzPaus'))) el.onchange = e => satt('qzPaus', klamp(Math.round(+e.target.value), 3, 30, 6));
    if ((el = q('#qzPoang'))) el.onchange = e => satt('qzPoang', klamp(Math.round(+e.target.value), 1, 1000, 100));
    if ((el = q('#qzDesign'))) el.onchange = e => satt('qzDesign', DESIGN[e.target.value] ? e.target.value : 'fragerad');
    if ((el = q('#qzRubrik'))) el.onchange = e => satt('qzRubrik', String(e.target.value || '').slice(0, 24));
    if ((el = q('#qzStarta'))) el.onclick = () => { if (!starta(w, Date.now()) && typeof toast === 'function') toast('Inga frågor att starta · välj ett paket eller skriv egna frågor'); };
    if ((el = q('#qzTestsvar'))) el.onclick = () => { ['A', 'B', 'C'].forEach((b, i) => hantera(w, { type: 'chat', userId: 'test-' + i, nickname: 'Testtittare ' + (i + 1), comment: b, at: Date.now() }, Date.now())); ritaOm(); };
    if ((el = q('#qzNoll'))) el.onclick = () => nollstall(w);
  };

  // Stillbild för pixelvakten: första frågan öppen, full tid kvar, inga svar.
  function stilla() { STILLA = true; for (const w of widgetar()) { const s = lage(w); s.start = 1; s.svar = {}; s.namn = {}; s.fragor = null; s.lastStart = 0; s.skift = 0; s.hoppade = []; } ritaOm(); return document.querySelectorAll('.vyra-quiz').length; }

  window.VyraQuiz = Object.freeze({ typ: TYP, DESIGNER, PAKET, INNEHALLSVERSION, GRANSER: Object.freeze({ fraga: EGNA_FRAGA_MAX, svar: EGNA_SVAR_MAX, antal: EGNA_MAX }), egnaFragor, granskaEgna, fragor, omgang, alternativ, fas, tolka, hantera, poang, lage, starta, nollstall, stilla, _lage: LAGE });
  ritaOm();
})();
