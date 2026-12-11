// fiska-modell.js — FISKETS REGLER OCH KVÄLLENS LÄGE, utan DOM. Provas i tests/fiska.test.js.
//
// Fiska (David 2026-12-08): en tittare skriver !fiska och kastar ut sin flöte. Efter några sekunder nappar det och
// fångsten visas. Fångsterna har fyra sällsyntheter, varje tittare samlar på sig under kvällen och kvällens topplista
// räknar poäng. Här ligger allt som avgör VAD som händer; fiska.js avgör HUR det ritas.
//
//   tolka(e)                 en livehändelse -> { kast } | { visa } | { start } | { stopp } | { like, antal } | { gava } | null
//   skapaKvall(opt)          en kväll: { fro, nollAt, rel, bas, handelser } -> kvällen
//   laggTill(kv, h)          en händelse { at, t, u, n?, inst? } in i kvällen, på sin tidsstämpel. Kommer den efter en
//                            händelse som redan räknats räknas kvällen om från början (eller från basen, se nedan).
//   aktiva(kv, nu)           kasten som syns i vattnet just nu.        iKo(kv, nu)   hur många som väntar på en plats.
//   topp(kv, nu, n)          kvällens topplista.                       samling(kv, u, nu)   en tittares samling.
//   kortVid(kv, nu)          det stora kortet som visas (sällsynt, legendarisk eller !fångst), om något.
//   meddelandeVid(kv, nu)    raden under rubriken (guldbete, sjön öppnad/stängd, full sjö), om någon.
//   odds(tur)                chansen i procent för de fyra sällsyntheterna vid en viss tur.
//
// SAMMA FÅNGST I VARJE OBS-KÄLLA. Ingen Math.random och ingen klocka: kvällen är en vikning av händelserna sorterade på
// (tidsstämpel, slag, tittare). Varje kast slumpas med ett eget frö ur kvällens frö, tittarens id och kastets
// tidsstämpel (FNV-1a + mulberry32, samma som kulrace-modell.js och dragkamp-modell.js). Två källor som fått samma
// händelser — i vilken ordning som helst, när som helst — har samma kväll, och en omladdning räknar fram samma läge ur
// det som sparats. Platsen i vattnet, väntan på napp och kön räknas också ur tidsstämplarna, inte ur när en webbläsare
// råkade rita.
//
// RÄTTVISAN, och varför den ser ut så här:
//   * VÄNTETID PER PERSON. Ett kast räknas högst en gång per väntetid (30 s som standard) och aldrig medan ens egen
//     flöte ligger i vattnet. Den som skriver för tidigt får inget kast — tyst, eller en diskret markering vid sin flöte.
//   * GÅVOR KRÄVS ALDRIG. Ett kast utan gåva kan ge allt, också legendarisk (1 av 100). En gåva — vilken som helst, en
//     Rose lika mycket som en Lion — ger ett guldbete till nästa kast. Man kan bära ett bete åt gången, och det går åt
//     i kastet: den som skickar tio gåvor har fortfarande ett bete, och kastar fortfarande bara en gång per väntetid.
//   * LIKES fyller sjöns gemensamma bettmätare, 2 % per like upp till 100 %, och mätaren töms på 90 sekunder. Varje kast
//     som görs medan mätaren är full får hälften så mycket tur som ett guldbete. Mätaren är gemensam för att likes är det:
//     hela chatten trycker tillsammans, och alla som fiskar har nytta av det. Taket gör att likes hjälper men aldrig avgör.
//   * TUREN flyttar sannolikhet från vanlig till de tre ovanligare, mest till de sällsyntaste:
//         ovanlig 22 × (1 + 0,35·tur),  sällsynt 7 × (1 + tur),  legendarisk 1 × (1 + 2·tur),  vanlig = resten.
//     tur = 0,5 × bettmätaren + 1 om kastet har guldbete. Högsta möjliga tur är 1,5: legendarisk 4 %, alltså 1 av 25.
//   * POÄNGEN. sällsynthetens grundpoäng × (0,5 + storleken), där storleken är var vikten hamnar i artens eget spann
//     (0 = minsta, 1 = största). Grundpoängen är 10 / 35 / 120 / 500. Ren vikt × sällsynthet hade låtit en vanlig gädda
//     på sex kilo slå en sällsynt röding och gjort skämtfångsterna (Bertils glasögon väger 40 gram) värdelösa. Med
//     storleken inom arten är en stor abborre lika bra som en stor gädda, och en högre sällsynthet slår alltid en lägre:
//     den minsta legendariska (250) slår den största sällsynta (180), och så vidare nedåt.
//   * TOPPLISTAN är summan av tittarens poäng under kvällen. Den som är med länge och fiskar ofta klättrar, och en
//     legendarisk fångst är ett stort kliv (250–750 poäng, lika mycket som 15–50 vanliga). Lika poäng: den som nådde dit
//     först står först.
//
// LÄNGRE KVÄLL (David 2026-12-11): fyra saker att jaga mot, utöver kvällens topplista.
//   * FISKETÄVLINGAR. Första kastet efter en paus startar en tävling (5 minuter som standard, 3 eller 10 går också, eller
//     av). Fångster som kommer upp före slutsignalen räknas; vinnaren och pallen visas på ett kort, och nästa tävling
//     startar med första kastet minst TAV_PAUS efter slutsignalen. Tävlingen börjar alltså aldrig av klockan: på en tom
//     sändning står allt still. Kvällens topplista räknas som förut, vid sidan av.
//   * FISKEALBUMET. Var och en samlar de 24 fångsterna. En ny art märks vid flöten ("Ny art 7/24"), och den som får
//     alla av en sällsynthet eller hela albumet får en rad under rubriken. !album (och !fångst) visar hur långt man kommit.
//   * STORFISKEN. Efter STOR_VAR kast, och högst var fjärde minut, nappar storfisken STOR_UPPTAKT efter kastet. Hela
//     chatten drar upp den med likes inom STOR_MS. Målet växer med hur många som fiskat de senaste tio minuterna
//     (STOR_PER likes per fiskare, inom STOR_MIN–STOR_MAX). Lyckas de får alla som tappade STOR_BONUS poäng — i
//     kvällen och i tävlingen — också den som aldrig kastat. Gåvor och kast behövs inte: att tappa räcker.
//   * KVÄLLENS FISK. En art åt gången ger dubbla poäng. Den byts var tionde minut (på klockslag, KF_MS) ur kvällens
//     frö, aldrig samma två gånger i rad, och är alltid en riktig fisk som inte är legendarisk. Dubbla poäng gör att en
//     stor vanlig fisk ibland slår en liten ovanlig — med avsikt: det är något nytt att jaga varje tionde minut.
//
// KVÄLLENS BAS. En lång kväll kan få tusentals händelser. När listan blir lång viks allt som är äldre än två minuter in
// i en bas, och bara det nyare sparas som händelser. En händelse som kommer mer än två minuter sent räknas inte (fiska.js
// släpper redan händelser som är äldre än 15 sekunder).
(function (root) {
  'use strict';

  // ---------- konstanter ----------
  const SALL = Object.freeze(['vanlig', 'ovanlig', 'sallsynt', 'legendarisk']);
  const SALL_NAMN = Object.freeze(['vanlig', 'ovanlig', 'sällsynt', 'legendarisk']);
  const BAS_ODDS = Object.freeze([70, 22, 7, 1]);
  const TUR_FAKTOR = Object.freeze([0, 0.35, 1, 2]);   // hur mycket turen lyfter varje sällsynthet (vanlig får resten)
  const POANG_BAS = Object.freeze([10, 35, 120, 500]);
  const STORLEK_EXP = 1.6;                             // stora exemplar är ovanligare än små
  const BETT_PER_LIKE = 0.02;                          // 50 likes fyller mätaren
  const BETT_TOM_MS = 90000;                           // full mätare töms på 90 s
  const TUR_LIKES = 0.5, TUR_BETE = 1;
  const PLATSER = 8;                                   // linjer i vattnet samtidigt
  const MAX_KO = 24;                                   // fler som väntar än så: sjön är full
  const KAST_MS = 700;                                 // flötens flykt ut i vattnet
  const NAPP_MS = 1000;                                // flöten rycker innan fångsten kommer upp
  const VISA_MS = Object.freeze([3600, 4000, 3000, 3000]);   // fångsten hänger kvar vid flöten
  const PLATS_GLAPP = 300;                             // en ny flöte landar 0,3 s efter att den förra försvann
  const KO_KORT = 4;                                   // står fler än så i kö väntar alla bara den kortaste tiden
  const VISA_VILA = 20000;                             // !fångst högst var 20:e sekund per tittare
  const MED_MS = 3500, MED_MAX_VANT = 5000, FULL_VILA = 15000;
  const KORT_MS = Object.freeze({ sallsynt: 4200, legendarisk: 7500, samling: 5000, tavling: 8000, stor: 6000 });
  const KORT_MAX_VANT = Object.freeze({ sallsynt: 12000, legendarisk: 20000, samling: 6000, tavling: 20000, stor: 15000 });
  const KORT_GLAPP = 250;
  // Den legendariska fångsten får en upptakt innan kortet: sjön mörknar och virvlar vid nappet, och fångsten bryter
  // ytan när den kommer upp. Kortet kommer först när den syns, UPPTAKT_MS efter att den kom upp.
  const UPPTAKT_MS = 2200;
  const BAS_GRANS = 4000, BAS_ALDER = 120000, BAS_RENSA = 60000;
  // Fisketävlingar, storfisken och kvällens fisk.
  const TAVLING_VAL = Object.freeze([0, 180000, 300000, 600000]), TAV_PAUS = 30000;
  const KF_MS = 600000;
  const STOR_VAR = 30, STOR_MELLAN = 240000, STOR_UPPTAKT = 3000, STOR_MS = 30000, STOR_BONUS = 60;
  const STOR_PER = 60, STOR_MIN = 150, STOR_MAX = 1200, STOR_FISKARE_MS = 600000, STOR_MAX_HJALP = 2000;
  const STD_INST = Object.freeze({ vila: 30000, nappMin: 4000, nappMax: 8000, likes: true, gavor: true, tavling: 300000, stor: true, kvallens: true, storEfter: STOR_VAR });
  const MIN_VILA = 10000, MAX_VILA = 600000, MIN_NAPP = 2000, MAX_NAPP = 30000;

  // Fångsterna: svenska sjöfiskar och några skämt. min/max i kilo. `form` säger fiska.js hur fångsten ritas.
  const FANGSTER = Object.freeze([
    // vanliga
    { id: 'abborre', namn: 'Abborre', sall: 0, min: 0.08, max: 1.4, form: 'fisk', farg: '#8f9b45', rand: 1 },
    { id: 'mort', namn: 'Mört', sall: 0, min: 0.05, max: 0.7, form: 'fisk', farg: '#aeb8bd' },
    { id: 'braxen', namn: 'Braxen', sall: 0, min: 0.4, max: 4.5, form: 'fisk', farg: '#a3925f', hog: 1 },
    { id: 'gadda', namn: 'Gädda', sall: 0, min: 0.8, max: 7, form: 'fisk', farg: '#76823f', lang: 1, prick: 1 },
    { id: 'sarv', namn: 'Sarv', sall: 0, min: 0.1, max: 0.9, form: 'fisk', farg: '#b49a55' },
    { id: 'gars', namn: 'Gärs', sall: 0, min: 0.02, max: 0.2, form: 'fisk', farg: '#8d8a5c', prick: 1 },
    { id: 'loja', namn: 'Löja', sall: 0, min: 0.01, max: 0.04, form: 'fisk', farg: '#c9d2d8', smal: 1 },
    { id: 'stovel', namn: 'Gammal stövel', sall: 0, min: 0.6, max: 1.5, form: 'stovel', farg: '#5b4636' },
    // ovanliga
    { id: 'gos', namn: 'Gös', sall: 1, min: 0.8, max: 7, form: 'fisk', farg: '#9aa07a', rand: 1, lang: 1 },
    { id: 'sik', namn: 'Sik', sall: 1, min: 0.3, max: 2.5, form: 'fisk', farg: '#c3ccd2' },
    { id: 'lake', namn: 'Lake', sall: 1, min: 0.4, max: 3, form: 'fisk', farg: '#7a6c45', lang: 1, prick: 1 },
    { id: 'id', namn: 'Id', sall: 1, min: 0.5, max: 3.5, form: 'fisk', farg: '#b7b08a' },
    { id: 'al', namn: 'Ål', sall: 1, min: 0.4, max: 2.8, form: 'al', farg: '#4f5a3a' },
    { id: 'glasogon', namn: 'Bertils glasögon', sall: 1, min: 0.03, max: 0.06, form: 'glasogon', farg: '#2b2b2b' },
    { id: 'cykel', namn: 'Rostig cykel', sall: 1, min: 11, max: 17, form: 'cykel', farg: '#a2552d' },
    // sällsynta
    { id: 'lax', namn: 'Lax', sall: 2, min: 2, max: 15, form: 'fisk', farg: '#c7d0d8', lang: 1, prick: 1 },
    { id: 'oring', namn: 'Öring', sall: 2, min: 1, max: 9, form: 'fisk', farg: '#b9a77a', prick: 1 },
    { id: 'roding', namn: 'Röding', sall: 2, min: 0.5, max: 4, form: 'fisk', farg: '#c8664a', prick: 1 },
    { id: 'sutare', namn: 'Sutare', sall: 2, min: 0.5, max: 3.5, form: 'fisk', farg: '#7c8a3a', hog: 1 },
    { id: 'kraftbur', namn: 'Full kräftbur', sall: 2, min: 1.5, max: 4, form: 'bur', farg: '#b8432f' },
    // legendariska
    { id: 'mal', namn: 'Jättemal', sall: 3, min: 20, max: 60, form: 'mal', farg: '#4c4a3e', lang: 1 },
    { id: 'stor', namn: 'Stör', sall: 3, min: 15, max: 45, form: 'fisk', farg: '#6f7880', lang: 1 },
    { id: 'gaddkung', namn: 'Gäddkungen', sall: 3, min: 14, max: 22, form: 'krona', farg: '#76823f', lang: 1, prick: 1 },
    { id: 'odjur', namn: 'Storsjöodjuret', sall: 3, min: 300, max: 900, form: 'odjur', farg: '#3f5b55' },
  ].map(Object.freeze));
  const PER_SALL = [0, 1, 2, 3].map(s => FANGSTER.filter(f => f.sall === s));
  const FANGST = Object.fromEntries(FANGSTER.map(f => [f.id, f]));
  // Albumet: en bit per fångst. ALBUM_SALL[s] är alla bitar för sällsyntheten s, ALBUM_ALLA hela albumet.
  const FIDX = Object.fromEntries(FANGSTER.map((f, i) => [f.id, i]));
  const bit = id => 2 ** FIDX[id];
  const ALBUM_SALL = PER_SALL.map(l => l.reduce((a, f) => a + bit(f.id), 0));
  const ALBUM_ALLA = ALBUM_SALL.reduce((a, b) => a + b, 0);
  // Bitarna som tal (24 bitar ryms; bitoperatorer används inte så att det håller också över 31 arter).
  const harBit = (al, b) => Math.floor(al / b) % 2 === 1;
  const antalBitar = al => { let n = 0; for (const f of FANGSTER) if (harBit(al, bit(f.id))) n++; return n; };
  const allaI = (al, mask) => FANGSTER.every(f => !harBit(mask, bit(f.id)) || harBit(al, bit(f.id)));
  // Kvällens fisk väljs bland de riktiga fiskarna som inte är legendariska.
  const KF_LISTA = Object.freeze(FANGSTER.filter(f => f.sall <= 2 && (f.form === 'fisk' || f.form === 'al')).map(f => f.id));

  // ---------- frö och slump (samma som kulrace-modell.js och dragkamp-modell.js) ----------
  function fro(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function slump(f) { let a = f >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // Kvällens fisk i tio-minutersfönstret som tiden `at` ligger i. Fönstren är klockslag, så alla källor byter samtidigt.
  function kvallensFisk(kvFro, at) {
    const n = Math.floor(at / KF_MS), f = k => fro(kvFro + '|kvällens fisk|' + k) % KF_LISTA.length;
    let i = f(n);
    if (i === f(n - 1)) i = (i + 1) % KF_LISTA.length;
    return KF_LISTA[i];
  }
  const kfByte = at => (Math.floor(at / KF_MS) + 1) * KF_MS;

  // ---------- oddsen ----------
  // Chansen i procent för vanlig, ovanlig, sällsynt och legendarisk vid turen `tur` (0 – 1,5).
  function odds(tur) {
    const t = Math.max(0, Math.min(TUR_LIKES + TUR_BETE, Number(tur) || 0));
    const v = BAS_ODDS.map((b, i) => i ? b * (1 + TUR_FAKTOR[i] * t) : 0);
    v[0] = 100 - v[1] - v[2] - v[3];
    return v;
  }
  function valjSall(r, tur) {
    const o = odds(tur);
    let x = r * 100;
    for (let i = 3; i >= 1; i--) { if (x < o[i]) return i; x -= o[i]; }
    return 0;
  }
  // Poängen för en fångst av sällsyntheten `sall` med storleken `st` (0–1 i artens spann).
  const poangFor = (sall, st) => Math.round(POANG_BAS[sall] * (0.5 + Math.max(0, Math.min(1, st))));
  // Vikten avrundas till gram under 10 kg, till tiondels kilo över.
  const rundaVikt = kg => kg < 10 ? Math.round(kg * 1000) / 1000 : Math.round(kg * 10) / 10;

  // ---------- chatten ----------
  const norm = s => String(s == null ? '' : s).normalize('NFC').trim();
  const typAv = e => String((e && (e.type || e.event)) || '').toLowerCase().replace(/[\s_-]/g, '');
  // Chattradens text. På chat/chatcommand bär `name` kommentaren (tiktok-bridge/normalizer.js), annars avsändaren.
  const chattText = e => norm(e.comment != null && e.comment !== '' ? e.comment : e.text != null && e.text !== '' ? e.text : e.name);
  function tolka(e) {
    if (!e || typeof e !== 'object') return null;
    const typ = typAv(e);
    if (typ === 'chat' || typ === 'chatcommand' || typ === 'comment') {
      const t = chattText(e).toLocaleLowerCase('sv-SE');
      if (!t.startsWith('!')) return null;
      const ord = t.replace(/^!\s*/, '').split(/\s+/)[0].replace(/[.!?,:;]+$/u, '');
      const styr = !!(e.isModerator || e.isHost);
      if (ord === 'fiska') return { kast: true };
      if (ord === 'fångst' || ord === 'fangst' || ord === 'fiskar' || ord === 'album') return { visa: true };
      if (ord === 'fiskestart') return styr ? { start: true } : null;
      if (ord === 'fiskestopp') return styr ? { stopp: true } : null;
      return null;
    }
    if (typ === 'like' || typ === 'likes') return { like: true, antal: Math.max(1, Math.min(100, Math.floor(Number(e.count || e.likeCount || 1)) || 1)) };
    if (typ === 'gift') return { gava: true };
    return null;
  }
  // Tittarens nycklar: userId när det finns, annars handtaget (samma som Kulrace och Dragkamp).
  function nycklar(e) {
    const ut = [];
    if (e && e.userId != null && String(e.userId)) ut.push('id:' + String(e.userId).slice(0, 64));
    const u = e && (e.username || e.uniqueId);
    if (u) ut.push('u:' + String(u).toLocaleLowerCase('sv-SE').slice(0, 64));
    return ut;
  }

  // ---------- inställningarna ----------
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : f; };
  function rensaInst(i) {
    i = i || {};
    const vila = klamp(i.vila, MIN_VILA, MAX_VILA, STD_INST.vila);
    const nappMin = klamp(i.nappMin, MIN_NAPP, MAX_NAPP - 1000, STD_INST.nappMin);
    const nappMax = klamp(i.nappMax, nappMin + 1000, MAX_NAPP, Math.max(nappMin + 1000, STD_INST.nappMax));
    // Panelen erbjuder TAVLING_VAL; testet i studion kör en kortare tävling (minst 30 s) och en tidigare storfisk.
    const tv = Number(i.tavling), tavling = i.tavling == null || !Number.isFinite(tv) ? STD_INST.tavling : tv <= 0 ? 0 : klamp(tv, 30000, 3600000, STD_INST.tavling);
    const storEfter = klamp(i.storEfter, 5, 500, STOR_VAR);
    return { vila, nappMin, nappMax, likes: i.likes !== false, gavor: i.gavor !== false, tavling, stor: i.stor !== false, kvallens: i.kvallens !== false, storEfter };
  }
  const sammaInst = (a, b) => a.vila === b.vila && a.nappMin === b.nappMin && a.nappMax === b.nappMax && a.likes === b.likes && a.gavor === b.gavor
    && a.tavling === b.tavling && a.stor === b.stor && a.kvallens === b.kvallens && a.storEfter === b.storEfter;

  // ---------- händelserna ----------
  // { at, t: 'i' (inställningar) | 'o' (öppna) | 's' (stäng) | 'g' (gåva) | 'l' (likes) | 'k' (kast) | 'v' (visa samling),
  //   u: tittarens id, n: antal likes, inst: inställningarna }
  const SLAG = { i: 0, o: 1, s: 2, g: 3, l: 4, k: 5, v: 6 };
  function jamfor(a, b) { return a.at - b.at || SLAG[a.t] - SLAG[b.t] || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0) || (a.n || 0) - (b.n || 0); }
  function giltig(h) {
    if (!h || typeof h !== 'object' || !(h.t in SLAG) || !Number.isFinite(h.at) || h.at <= 0) return null;
    const ut = { at: Math.floor(h.at), t: h.t, u: typeof h.u === 'string' ? h.u.slice(0, 70) : '' };
    if ('lgkv'.includes(h.t) && !ut.u) return null;
    if (h.t === 'l') ut.n = Math.max(1, Math.min(100, Math.floor(Number(h.n) || 1)));
    if (h.t === 'i') ut.inst = rensaInst(h.inst);
    return ut;
  }

  // ---------- kvällens läge ----------
  const LANGT_BORT = -1e15;
  function tomtLage() {
    return { inst: Object.assign({}, STD_INST), oppen: true, bett: { m: 0, mAt: 0 }, folk: Object.create(null), kast: [], vantande: [], fri: new Array(PLATSER).fill(0), fragor: [], med: [], medSlut: 0, fullAt: LANGT_BORT, toppVer: 0,
      tavlingar: [], storar: [], kastN: 0, storKastN: 0, storSen: LANGT_BORT };
  }
  function person(s, u) {
    let p = s.folk[u];
    if (!p) p = s.folk[u] = { sk: LANGT_BORT, slut: 0, bete: 0, n: [0, 0, 0, 0], p: 0, pAt: 0, antal: 0, bast: null, vAt: LANGT_BORT, tAt: LANGT_BORT, tKvar: 0, al: 0, stor: 0 };
    return p;
  }
  // Bettmätaren vid tiden t: likes fyller den, och den töms linjärt på BETT_TOM_MS. `m` är sjöns mätare (kv.s.bett)
  // eller en hel kväll.
  function bettVid(m, t) {
    if (m && m.s) m = m.s.bett;
    return m ? Math.max(0, Math.min(1, m.m - Math.max(0, t - m.mAt) / BETT_TOM_MS)) : 0;
  }
  const mataren = s => s.bett || (s.bett = { m: 0, mAt: 0 });
  // En djup kopia som håller ihop kasten: kön av fångster som ska landa pekar på samma objekt som kastlistan.
  function klona(s) {
    const k = JSON.parse(JSON.stringify(s));
    const folk = Object.create(null);
    for (const u of Object.keys(k.folk || {})) folk[u] = k.folk[u];
    k.folk = folk;
    const perId = new Map(k.kast.map(c => [c.id, c]));
    k.vantande = (k.vantande || []).map(c => perId.get(c.id) || c);
    return k;
  }
  function meddela(s, at, typ, u, x) {
    const start = Math.max(at, s.medSlut);
    if (start - at > MED_MAX_VANT) return;
    s.med.push({ at, start, typ, u: u || '', x: x == null ? '' : x });
    s.medSlut = start + MED_MS;
  }
  // Fångster vars avslöjande passerats landar i tittarens samling. Först då: samlingen och topplistan avslöjar aldrig
  // en fångst innan den syns i vattnet.
  function landa(s, t) {
    while (s.vantande.length && s.vantande[0].upp <= t) {
      const c = s.vantande.shift(), p = person(s, c.u);
      p.n[c.sall]++; p.p += c.poang; p.antal++; p.pAt = c.upp;
      if (!p.bast || c.poang > p.bast.poang) p.bast = { f: c.f, vikt: c.vikt, poang: c.poang, sall: c.sall };
      // Tävlingen: bara det som kommer upp före slutsignalen.
      const tv = c.tav ? tavlingNr(s, c.tav) : null;
      if (tv && c.upp < tv.slut) tavPoang(tv, c.u, c.poang, c.upp);
      // Albumet: en ny art, och en rad när en sällsynthet eller hela albumet är komplett.
      const b = bit(c.f);
      c.ny = harBit(p.al || 0, b) ? 0 : 1;
      if (c.ny) {
        p.al = (p.al || 0) + b;
        if (allaI(p.al, ALBUM_ALLA)) meddela(s, c.upp, 'album', c.u, 'alla');
        else if (allaI(p.al, ALBUM_SALL[c.sall])) meddela(s, c.upp, 'album', c.u, c.sall);
      }
      s.toppVer++;
    }
  }
  const tavlingNr = (s, nr) => { for (let i = s.tavlingar.length - 1; i >= 0; i--) if (s.tavlingar[i].nr === nr) return s.tavlingar[i]; return null; };
  function tavPoang(tv, u, poang, at) {
    const x = tv.p[u] || (tv.p[u] = { p: 0, pAt: 0 });
    x.p += poang; x.pAt = at;
  }
  // Tävlingen som pågår vid tiden t, om någon.
  function tavlingVid(s, t) { const tv = s.tavlingar[s.tavlingar.length - 1]; return tv && tv.start <= t && t < tv.slut ? tv : null; }
  // Storfisken som drar vid tiden t (från nappet till att den är uppe eller slitit sig), om någon.
  function storVid(s, t) { const st = s.storar[s.storar.length - 1]; return st && st.at - STOR_UPPTAKT <= t && t < (st.klar || st.slut) ? st : null; }
  const koVid = (s, at) => { let n = 0; for (let i = s.kast.length - 1, stopp = Math.max(0, s.kast.length - 80); i >= stopp; i--) if (s.kast[i].start > at) n++; return n; };
  // Kastets utfall ur sitt eget frö. Ordningen på dragningen är fast: sällsynthet, fångst, storlek, väntan. Då beror
  // fångsten aldrig på inställningarna för väntan.
  function utfall(kvFro, rel, u, at, tur) {
    const r = slump(fro(kvFro + '|' + u + '|' + (at - rel)));
    const sall = valjSall(r(), tur), lista = PER_SALL[sall], f = lista[Math.floor(r() * lista.length) % lista.length];
    const st = Math.pow(r(), STORLEK_EXP), vikt = rundaVikt(f.min + st * (f.max - f.min));
    return { sall, f: f.id, vikt, poang: poangFor(sall, st), vantaR: r() };
  }
  function kasta(s, h, kv) {
    const at = h.at, u = h.u, i = s.inst;
    if (!s.oppen) return 'stangd';
    const p = person(s, u);
    if (p.slut > at || at - p.sk < i.vila) { p.tAt = at; p.tKvar = Math.max(p.slut - at, p.sk + i.vila - at); return 'tidigt'; }
    const ko = koVid(s, at);
    if (ko >= MAX_KO) { if (at - s.fullAt >= FULL_VILA) { s.fullAt = at; meddela(s, at, 'full'); } return 'full'; }
    const bett = i.likes ? bettVid(mataren(s), at) : 0, bete = !!p.bete;
    const tur = TUR_LIKES * bett + (bete ? TUR_BETE : 0);
    const x = utfall(kv.fro, kv.rel, u, at, tur);
    const dubbel = i.kvallens && x.f === kvallensFisk(kv.fro, at);
    if (dubbel) x.poang *= 2;
    // Platsen: bland de lediga en som bestäms av tittaren och tiden (så att flötena sprids), annars den som blir ledig
    // först — det är kön, i tidsordning.
    const lediga = [];
    for (let n = 0; n < PLATSER; n++) if (s.fri[n] <= at) lediga.push(n);
    let plats, start;
    if (lediga.length) { plats = lediga[fro(u + '#' + at) % lediga.length]; start = at; }
    else { plats = 0; for (let n = 1; n < PLATSER; n++) if (s.fri[n] < s.fri[plats]) plats = n; start = s.fri[plats] + PLATS_GLAPP; }
    const vanta = ko >= KO_KORT ? i.nappMin : Math.round((i.nappMin + x.vantaR * (i.nappMax - i.nappMin)) / 10) * 10;
    const napp = start + vanta, upp = napp + NAPP_MS, slut = upp + VISA_MS[x.sall];
    s.fri[plats] = slut;
    p.sk = at; p.slut = slut;
    if (bete) p.bete = 0;
    const c = { id: u + '@' + at, u, at, plats, start, napp, upp, slut, sall: x.sall, f: x.f, vikt: x.vikt, poang: x.poang, bete, bett: Math.round(bett * 100) };
    if (dubbel) c.x2 = 1;
    // FISKETÄVLINGEN: första kastet efter pausen startar nästa. Kastet räknas i den tävling som pågår när det görs.
    if (i.tavling) {
      let tv = s.tavlingar[s.tavlingar.length - 1];
      if (!tv || at >= tv.slut + TAV_PAUS) { tv = { nr: tv ? tv.nr + 1 : 1, start: at, slut: at + i.tavling, p: {}, kast: 0 }; s.tavlingar.push(tv); }
      if (tv.start <= at && at < tv.slut) { c.tav = tv.nr; tv.kast++; }
    }
    // STORFISKEN: efter STOR_VAR kast och minst STOR_MELLAN sedan förra. Målet ur hur många som fiskat på sistone.
    s.kastN++;
    if (i.stor && i.likes && !storVid(s, at) && s.kastN - s.storKastN >= (i.storEfter || STOR_VAR) && at - s.storSen >= STOR_MELLAN) {
      let fiskare = 0;
      for (const v of Object.keys(s.folk)) if (at - s.folk[v].sk <= STOR_FISKARE_MS) fiskare++;
      const nr = s.storar.length ? s.storar[s.storar.length - 1].nr + 1 : 1;
      s.storar.push({ nr, at: at + STOR_UPPTAKT, slut: at + STOR_UPPTAKT + STOR_MS, mal: Math.max(STOR_MIN, Math.min(STOR_MAX, STOR_PER * fiskare)), drag: 0, hjalp: {}, nHjalp: 0, klar: 0 });
      s.storKastN = s.kastN; s.storSen = at;
    }
    s.kast.push(c);
    let j = s.vantande.length;
    while (j > 0 && (s.vantande[j - 1].upp > upp || (s.vantande[j - 1].upp === upp && s.vantande[j - 1].id > c.id))) j--;
    s.vantande.splice(j, 0, c);
    return 'kast';
  }
  function tillampa(s, h, kv) {
    landa(s, h.at);
    switch (h.t) {
      case 'i': s.inst = Object.assign({}, h.inst); return 'inst';
      case 'o': if (s.oppen) return null; s.oppen = true; meddela(s, h.at, 'oppen'); return 'oppnad';
      case 's': if (!s.oppen) return null; s.oppen = false; meddela(s, h.at, 'stangd'); return 'stangd-sjo';
      case 'l': {
        if (!s.inst.likes) return null;
        const m = mataren(s);
        m.m = Math.min(1, bettVid(m, h.at) + h.n * BETT_PER_LIKE); m.mAt = h.at;
        // Storfisken: varje like drar. När målet nås får alla som drog bonusen, på en gång.
        const st = s.storar[s.storar.length - 1];
        if (st && !st.klar && st.at <= h.at && h.at < st.slut) {
          st.drag += h.n;
          if (st.hjalp[h.u] != null) st.hjalp[h.u] += h.n;
          else if (st.nHjalp < STOR_MAX_HJALP) { st.hjalp[h.u] = h.n; st.nHjalp++; }
          if (st.drag < st.mal) return 'stor-drag';
          st.klar = h.at;
          const tv = tavlingVid(s, h.at);
          for (const v of Object.keys(st.hjalp).sort()) {
            const p = person(s, v);
            p.p += STOR_BONUS; p.pAt = h.at; p.stor++;
            if (tv) tavPoang(tv, v, STOR_BONUS, h.at);
          }
          s.toppVer++;
          return 'stor-uppe';
        }
        return 'like';
      }
      case 'g': {
        if (!s.inst.gavor) return null;
        const p = person(s, h.u);
        if (p.bete) return 'har-bete';
        p.bete = 1;
        meddela(s, h.at, 'bete', h.u);
        return 'bete';
      }
      case 'k': return kasta(s, h, kv);
      case 'v': {
        const p = person(s, h.u);
        if (h.at - p.vAt < VISA_VILA) return null;
        p.vAt = h.at;
        s.fragor.push({ id: h.u + '?' + h.at, u: h.u, at: h.at, antal: p.antal, n: p.n.slice(), p: p.p, bast: p.bast ? Object.assign({}, p.bast) : null, plats: p.antal || p.p ? placering(s, h.u) : 0, album: antalBitar(p.al || 0) });
        return 'visa';
      }
    }
    return null;
  }
  const fore = (a, b) => b.p - a.p || a.pAt - b.pAt || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0);
  function placering(s, u) {
    const mig = Object.assign({ u }, s.folk[u]);
    let n = 1;
    for (const v of Object.keys(s.folk)) { if (v === u) continue; const q = s.folk[v]; if ((q.antal || q.p) && fore(Object.assign({ u: v }, q), mig) < 0) n++; }
    return n;
  }

  // ---------- kvällen ----------
  function skapaKvall(opt) {
    opt = opt || {};
    const kv = {
      fro: fro(String(opt.fro == null ? '' : opt.fro)), nollAt: Math.max(0, Number(opt.nollAt) || 0), rel: Number(opt.rel) || 0,
      bas: null, basAt: 0, handelser: [], s: null, sista: null, version: 0, omr: 0,
    };
    if (opt.bas && typeof opt.bas === 'object' && Array.isArray(opt.bas.kast) && opt.bas.folk) {
      try {
        kv.bas = klona(Object.assign(tomtLage(), opt.bas, { inst: rensaInst(opt.bas.inst) }));
        // En bas sparad före tävlingarna och storfisken.
        for (const f of ['tavlingar', 'storar']) if (!Array.isArray(kv.bas[f])) kv.bas[f] = [];
        for (const f of ['kastN', 'storKastN']) if (!Number.isFinite(kv.bas[f])) kv.bas[f] = 0;
        if (!Number.isFinite(kv.bas.storSen)) kv.bas.storSen = LANGT_BORT;
        kv.basAt = Math.max(0, Number(opt.basAt) || 0);
      } catch (_) { kv.bas = null; kv.basAt = 0; }
    }
    for (const h of opt.handelser || []) { const g = giltig(h); if (g && g.at >= kv.nollAt && g.at > kv.basAt) sattIn(kv, g); }
    omrakna(kv);
    return kv;
  }
  function sattIn(kv, ny) {
    let i = kv.handelser.length;
    while (i > 0 && jamfor(kv.handelser[i - 1], ny) > 0) i--;
    kv.handelser.splice(i, 0, ny);
  }
  function omrakna(kv, fanga) {
    const s = kv.bas ? klona(kv.bas) : tomtLage();
    let svar = null;
    for (const h of kv.handelser) { const r = tillampa(s, h, kv); if (h === fanga) svar = r; }
    kv.s = s; kv.sista = kv.handelser[kv.handelser.length - 1] || null; kv.omr++;
    return svar;
  }
  function laggTill(kv, h) {
    const ny = giltig(h);
    if (!ny || ny.at < kv.nollAt || (kv.basAt && ny.at <= kv.basAt)) return null;
    // Samma händelse två gånger (samma tid, slag, tittare och antal) räknas en gång.
    for (let i = kv.handelser.length - 1; i >= 0 && kv.handelser[i].at >= ny.at; i--) if (jamfor(kv.handelser[i], ny) === 0 && kv.handelser[i].t !== 'i') return null;
    sattIn(kv, ny);
    let svar;
    if (kv.sista && jamfor(ny, kv.sista) < 0) svar = omrakna(kv, ny);
    else { svar = tillampa(kv.s, ny, kv); kv.sista = ny; }
    kv.version++;
    if (kv.handelser.length > BAS_GRANS) komprimera(kv);
    return svar;
  }
  // Allt äldre än två minuter viks in i basen. Basen räknas fram ur den gamla basen och händelserna, och kvällen räknas
  // om ur den nya — så att en källa som komprimerat har exakt samma läge som en som laddar om från lagringen.
  function komprimera(kv) {
    const T = kv.handelser[kv.handelser.length - 1].at - BAS_ALDER;
    let n = 0;
    while (n < kv.handelser.length && kv.handelser[n].at <= T) n++;
    if (n < 200) return;
    const s = kv.bas ? klona(kv.bas) : tomtLage();
    for (let i = 0; i < n; i++) tillampa(s, kv.handelser[i], kv);
    landa(s, T);
    const kvar = new Set(s.vantande);
    s.kast = s.kast.filter(c => kvar.has(c) || c.slut >= T - BAS_RENSA);
    s.fragor = s.fragor.filter(f => f.at >= T - BAS_RENSA);
    s.med = s.med.filter(m => m.start >= T - BAS_RENSA);
    s.tavlingar = s.tavlingar.filter((tv, i, a) => i === a.length - 1 || tv.slut >= T - BAS_RENSA || s.vantande.some(c => c.tav === tv.nr));
    s.storar = s.storar.filter((st, i, a) => i === a.length - 1 || st.slut >= T - BAS_RENSA);
    kv.bas = klona(s); kv.basAt = T;
    kv.handelser = kv.handelser.slice(n);
    omrakna(kv);
  }
  // Det som sparas: basen och händelserna efter den.
  function tillLagring(kv) { return { bas: kv.bas, basAt: kv.basAt, handelser: kv.handelser }; }

  // ---------- det som syns ----------
  // Kasten i vattnet vid tiden nu: från att flöten kastas tills fångsten bleknat bort.
  function aktiva(kv, nu) {
    const ut = [], k = kv.s.kast;
    for (let i = k.length - 1, stopp = Math.max(0, k.length - 120); i >= stopp; i--) { const c = k[i]; if (c.start <= nu && nu < c.slut) ut.push(c); }
    return ut.sort((a, b) => a.plats - b.plats);
  }
  function iKo(kv, nu) { let n = 0; const k = kv.s.kast; for (let i = k.length - 1, stopp = Math.max(0, k.length - 120); i >= stopp; i--) if (k[i].at <= nu && nu < k[i].start) n++; return n; }
  // Samlingen med de fångster som hunnit landa vid tiden nu (utan att röra kvällen).
  function samling(kv, u, nu) {
    const p = kv.s.folk[u];
    if (!p) return { u, antal: 0, n: [0, 0, 0, 0], p: 0, pAt: 0, bast: null, album: 0 };
    const ut = { u, antal: p.antal, n: p.n.slice(), p: p.p, pAt: p.pAt, bast: p.bast };
    let al = p.al || 0;
    for (const c of kv.s.vantande) {
      if (c.upp > nu) break;
      if (c.u !== u) continue;
      if (!harBit(al, bit(c.f))) al += bit(c.f);
      ut.antal++; ut.n[c.sall]++; ut.p += c.poang; ut.pAt = c.upp;
      if (!ut.bast || c.poang > ut.bast.poang) ut.bast = { f: c.f, vikt: c.vikt, poang: c.poang, sall: c.sall };
    }
    ut.album = antalBitar(al);
    return ut;
  }
  // Är fångsten en ny art för tittaren? Avgjort när den landat; dessförinnan räknat ur samlingen, så att etiketten vet
  // det i samma ögonblick som fångsten syns. Tittarens förra fångst har alltid landat när nästa kast görs (en egen flöte
  // i vattnet stoppar kastet), så samlingen är hela svaret.
  function nyArt(kv, c) {
    if (c.ny != null) return !!c.ny;
    const p = kv.s.folk[c.u];
    return !harBit(p ? p.al || 0 : 0, bit(c.f));
  }
  // Albumets ställning efter fångsten c (antal arter, när den kommit upp).
  function albumEfter(kv, c) {
    const p = kv.s.folk[c.u], al = p ? p.al || 0 : 0;
    return antalBitar(al) + (c.ny == null && !harBit(al, bit(c.f)) ? 1 : 0);
  }
  // Tävlingens ställning vid tiden nu: poängen som kommit upp före slutsignalen. `tv` är en tävling ur kv.s.tavlingar.
  function tavlingTopp(kv, tv, nu, n) {
    const lista = new Map();
    for (const [u, x] of Object.entries(tv.p)) lista.set(u, { u, p: x.p, pAt: x.pAt });
    for (const c of kv.s.vantande) {
      if (c.upp > nu) break;
      if (c.tav !== tv.nr || c.upp >= tv.slut) continue;
      const x = lista.get(c.u) || { u: c.u, p: 0, pAt: 0 };
      x.p += c.poang; x.pAt = c.upp; lista.set(c.u, x);
    }
    return [...lista.values()].filter(x => x.p > 0).sort(fore).slice(0, n == null ? 3 : n);
  }
  const tavlingNu = (kv, nu) => tavlingVid(kv.s, nu);
  const storNu = (kv, nu) => storVid(kv.s, nu);
  const senasteTavling = kv => kv.s.tavlingar[kv.s.tavlingar.length - 1] || null;
  // Topplistan vid tiden nu. Samlingarna hålls sorterade (byggs om när en fångst landat), och de som har en fångst på
  // väg upp räknas in ovanpå de n + 10 första. Exakt: den som varken är bland dem eller har något på väg kan inte gå
  // förbi någon av dem, för fångster på väg upp lägger bara till poäng.
  function topp(kv, nu, n) {
    const s = kv.s, nyckel = s.toppVer + '|' + kv.omr;
    if (!kv.__topp || kv.__topp.nyckel !== nyckel) {
      const alla = [];
      for (const u of Object.keys(s.folk)) { const p = s.folk[u]; if (p.antal || p.p) alla.push({ u, p: p.p, pAt: p.pAt }); }
      kv.__topp = { nyckel, alla: alla.sort(fore).map(x => x.u) };
    }
    const n_ = n == null ? 3 : n, kand = new Set(kv.__topp.alla.slice(0, n_ + 10));
    for (const c of s.vantande) { if (c.upp > nu) break; kand.add(c.u); }
    const lista = [];
    for (const u of kand) { const x = samling(kv, u, nu); if (x.antal || x.p) lista.push(x); }
    return lista.sort(fore).slice(0, n_);
  }
  // Korten mitt i bild: sällsynta och legendariska fångster och !fångst-svaren, i tur och ordning efter när de begärdes.
  // Ett kort som skulle få vänta för länge visas inte (en sällsynt fångst syns då vid sin flöte i stället).
  function kortplan(kv) {
    const s = kv.s, sist = s.storar[s.storar.length - 1];
    const nyckel = s.kast.length + '|' + s.fragor.length + '|' + kv.omr + '|' + s.tavlingar.length + '|' + s.storar.length + '|' + (sist ? sist.klar : 0);
    if (kv.__plan && kv.__plan.nyckel === nyckel) return kv.__plan;
    const bud = [];
    for (const c of s.kast) if (c.sall >= 2) bud.push({ typ: SALL[c.sall], tid: c.upp + (c.sall === 3 ? UPPTAKT_MS : 0), id: c.id, c });
    for (const f of s.fragor) bud.push({ typ: 'samling', tid: f.at, id: f.id, f });
    for (const tv of s.tavlingar) bud.push({ typ: 'tavling', tid: tv.slut, id: 'tävling#' + tv.nr, tv });
    for (const st of s.storar) bud.push({ typ: 'stor', tid: st.klar || st.slut, id: 'stor#' + st.nr, st });
    bud.sort((a, b) => a.tid - b.tid || (a.typ === 'samling') - (b.typ === 'samling') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const lista = [], medKort = new Set();
    let slut = 0;
    for (const b of bud) {
      const start = Math.max(b.tid, slut ? slut + KORT_GLAPP : 0);
      if (start - b.tid > KORT_MAX_VANT[b.typ]) continue;
      const k = Object.assign({ start, slut: start + KORT_MS[b.typ] }, b);
      lista.push(k); slut = k.slut;
      if (b.c) medKort.add(b.c.id);
    }
    kv.__plan = { nyckel, lista, medKort };
    return kv.__plan;
  }
  function kortVid(kv, nu) {
    const l = kortplan(kv).lista;
    for (let i = l.length - 1; i >= 0; i--) { if (l[i].start <= nu && nu < l[i].slut) return l[i]; if (l[i].slut <= nu) break; }
    return null;
  }
  const harKort = (kv, c) => kortplan(kv).medKort.has(c.id);
  function meddelandeVid(kv, nu) {
    const m = kv.s.med;
    // Raderna står i startordning och överlappar aldrig: den sista som börjat är den enda som kan synas.
    for (let i = m.length - 1; i >= 0; i--) { if (m[i].start > nu) continue; return nu < m[i].start + MED_MS ? m[i] : null; }
    return null;
  }

  // ---------- visning ----------
  // "420 g", "2,4 kg", "612 kg".
  function viktText(kg) {
    if (!(kg > 0)) return '0 g';
    if (kg < 1) return Math.max(1, Math.round(kg * 1000)) + ' g';
    if (kg < 100) return String(Math.round(kg * 10) / 10).replace('.', ',') + ' kg';
    return Math.round(kg) + ' kg';
  }
  // "1 av 100" ur en procentsats, för panelen.
  const enAv = pct => '1 av ' + Math.round(100 / pct);

  const api = Object.freeze({
    SALL, SALL_NAMN, BAS_ODDS, TUR_FAKTOR, POANG_BAS, STORLEK_EXP, BETT_PER_LIKE, BETT_TOM_MS, TUR_LIKES, TUR_BETE, PLATSER, MAX_KO,
    KAST_MS, NAPP_MS, VISA_MS, UPPTAKT_MS, PLATS_GLAPP, KO_KORT, VISA_VILA, MED_MS, KORT_MS, KORT_MAX_VANT, BAS_GRANS, BAS_ALDER,
    STD_INST, MIN_VILA, MAX_VILA, MIN_NAPP, MAX_NAPP, FANGSTER, PER_SALL, FANGST,
    TAVLING_VAL, TAV_PAUS, KF_MS, KF_LISTA, STOR_VAR, STOR_MELLAN, STOR_UPPTAKT, STOR_MS, STOR_BONUS, STOR_PER, STOR_MIN, STOR_MAX,
    kvallensFisk, kfByte, nyArt, albumEfter, tavlingTopp, tavlingNu, storNu, senasteTavling,
    fro, slump, odds, valjSall, poangFor, rundaVikt, tolka, nycklar, chattText, rensaInst, sammaInst, jamfor, giltig,
    skapaKvall, laggTill, omrakna, tillLagring, bettVid, utfall,
    aktiva, iKo, samling, topp, kortplan, kortVid, harKort, meddelandeVid, placering, viktText, enAv,
  });
  root.VyraFiskaModell = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
