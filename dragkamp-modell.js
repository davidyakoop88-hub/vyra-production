// dragkamp-modell.js — DRAGKAMPENS REGLER OCH REPETS RÖRELSE, utan DOM. Provas i tests/dragkamp.test.js.
//
// Dragkamp (David 2026-12-08): två lag drar i ett rep. Tittarna väljer lag genom att skriva 1 eller 2 (eller lagets
// namn) i chatten, och varje chattrad från en lagmedlem drar repet åt lagets håll. Här ligger allt som avgör VAD som
// händer; dragkamp.js avgör HUR det ritas.
//
//   tolka(e, namn1, namn2)   en livehändelse -> { start } | { chatt, val } | { like, antal } | { gava } | null.
//   skapaKorning(runda)      en runda att stega: { fro, langd, handelser } -> körningen.
//   stega(k, tillSteg)       stegar repet fram till ett steg (fast tidssteg 1/60 s).
//   laggTill(k, h)           en händelse mitt i rundan. Kommer den till ett steg som redan räknats spolas körningen
//                            tillbaka till närmaste sparpunkt och räknas om.
//   resultat(k)              { klar, vinnare: 0 (oavgjort) | 1 | 2, satt: 'kant' | 'tid' | 'tyst', steg }.
//   topp(k, lag, n)          lagets bästa dragare: [{ u, drag, sist }], flest drag först; vid lika den som nådde
//                            siffran först (vars senaste räknade drag kom tidigast).
//   regel(r)                 rundans egen regel i en match: { typ: 'vanlig' } | { typ: 'vandning', lag } | { typ: 'avgorande' }.
//
// REPET. Knutens läge x går från −1 (lag 1 har dragit den över sin linje) till +1 (lag 2). Ett drag ger knuten en
// knuff (en impuls i farten v), och farten bromsas sedan av friktion: knuten glider en stund efter varje drag i stället
// för att hoppa. Ovanpå det ligger en gungning g — en dämpad fjäder som varje drag sätter i svängning — så att knuten
// kränger och gungar tillbaka. Gungningen är det man SER av varje enskilt drag: ett chattdrag ger ett utslag på omkring
// fyra procent av vägen, en gåva ett ryck på nästan en femtedel, och båda dör ut på under en sekund. Vinsten avgörs av x,
// aldrig av gungningen, så hur kraftigt det gungar ändrar ingenting i rättvisan.
//
// SAMMA RUNDA I VARJE OBS-KÄLLA. Ingen Math.random och inget som beror på bildfrekvensen: repet stegas med ett fast
// tidssteg, och händelserna sorteras på (steg, tittare, slag) — inte på i vilken ordning de råkade komma fram. Två
// källor som fått samma händelser visar alltså samma runda, och en händelse som kommer sent spolar tillbaka den källa
// som redan räknat förbi steget. Händelserna läggs på steget (tidsstämpel − rundans start) + LATENS, så att de nästan
// alltid kommer fram innan någon källa hunnit räkna förbi.
//
// RÄTTVISAN, och varför den ser ut så här:
//   * VÄNTETID PER PERSON. Ett drag räknas högst en gång i sekunden per tittare (likes har en egen sekund, gåvor tre).
//     Den som spammar tio rader i sekunden drar som den som skriver en: det är antalet aktiva som vinner, inte
//     tangentbordet.
//   * LAGSTORLEKEN RÄKNAS MED KVADRATROT. Ett drag flyttar knuten D0 / √n, där n är antalet i det egna laget. Ett lag
//     med n lika aktiva drar alltså √n gånger så hårt som en ensam. Alternativen var sämre åt varsitt håll:
//       – rakt (varje drag lika mycket) gör att det större laget nästan alltid vinner, och den som kommer sist väljer
//         det lag som redan är störst — ett litet lag är chanslöst innan rundan börjat,
//       – helt utjämnat (D0 / n) gör laget med flest i bara lika starkt som laget med färre, och då lönar det sig inte
//         att värva fler. Det är orättvist åt andra hållet.
//     Med roten väger antalet fortfarande (20 mot 10 lika aktiva vinner det större laget nästan alltid, se proven),
//     men ett litet lag som drar oftare kan vinna över ett större och slöare lag. Panelen visar faktorn öppet
//     (”×1,4 per drag”) så att det lilla laget ser varför det lönar sig att fortsätta.
//   * SPJÄRN. När knuten är i varningszonen nära ett lags mållinje tar laget som håller på att förlora spjärn: dess
//     drag räknas ×1,3. Det ger de sista sekunderna vid kanten en chans till vändning, men det ledande laget når ändå
//     fram om det fortsätter dra (proven kräver att ett större lag fortfarande vinner över kanten).
//   * SLUTSPURT. De sista 10 sekunderna räknas varje drag dubbelt, för båda lagen.
//
// UTAN TID (David 2026-12-11: "jag vill inte lägga tid — matchen är slut när den sidan som går över till andra sidan
// vinner"). Widgeten kör varje runda med utanTid: ingen klocka räknar ner, och rundan slutar när knuten dras över en
// linje. I stället för slutspurten blir det HETARE ju längre rundan pågår: efter 45 s räknas varje drag ×2, efter 90 s
// ×3. Hettan räcker inte ensam — den gör båda lagens drag större, och två jämna lag slet i 300 s utan att någon nådde
// linjen (uppmätt: 74 av 100 jämna 8 mot 8-rundor). Därför GLIDER knuten från ×3 mot den sida den redan står på, och
// glidet ökar ju längre det pågår (GLID, GLID_OKA). Uppmätt med 8 mot 8 lika aktiva: alla rundor når en linje, hälften
// inom drygt två minuter och den längsta efter drygt tre; ett lag som drar dubbelt så ofta vinner på en halv minut.
// Två skyddsnät, inga regler man spelar efter: drar ingen på TYST (2 min) slutar rundan och laget som leder vinner
// (satt 'tyst'), och MAX_LANGD (5 min) är ett tak som en riktig runda inte når. Utan utanTid gäller den gamla rundan
// med fast längd och slutspurt — proven mäter mekaniken i den också.
//
// RUNDORNA I EN MATCH ÄR INTE LIKADANA (David 2026-12-11: "är det bästa du kunde komma fram med?"). Bäst av tre gjorde
// matchen längre men inte roligare: runda 3 spelades exakt som runda 1. Därför har en runda en egen regel, som
// dragkamp.js väljer ur ställningen innan rundan börjar (samma i varje källa):
//   * VÄNDNINGSCHANS (laget som ligger under i matchen). Utan tid väger det lagets drag ×1,3 så länge det är dubbelt
//     (45–90 s); med tid ×1,5 de sista 15 sekunderna. Uppmätt (tests/dragkamp.test.js): två lika aktiva lag — då vinner
//     laget under nästan alltid; drar ledaren en tolftedel oftare vinner laget under de flesta; drar ledaren en
//     tredjedel oftare vinner ledaren nästan alltid. ×2 prövades först, men då behövde ledaren dra hälften oftare för
//     att vinna, och första rundan blev nästan betydelselös. Utan tid prövades ×1,5 från 45 s rundan ut: då vann laget
//     under 98 av 100 även när ledaren drog en tredjedel oftare.
//   * AVGÖRANDE RUNDA (båda lagen en runda från att vinna matchen). Varje drag väger ×1,4 för båda lagen, och utan tid
//     blir det dubbelt redan efter 30 s och tredubbelt efter 60 s: knuten far snabbare och rundan blir kortare.
//
// GÅVOR ÄR ALDRIG ETT KRAV. Alla som skriver 1 eller 2 är med och drar med varje chattrad. En gåva ger den som redan
// är med ett stort ryck — samma ryck för alla gåvor, en Rose lika mycket som en Lion, en gång var tredje sekund — och
// en like ett litet drag. Se kommentaren i quiz.js om TikToks LIVE-regler.
(function (root) {
  'use strict';

  const HZ = 60, DT = 1 / HZ, STEG_MS = 1000 / HZ;
  const MAX_PER_LAG = 50;
  const D0 = 0.07;                   // ett drag från en ensam dragare: 7 % av vägen från mitten till linjen
  const LIKE_ANDEL = 0.35;           // en like drar en tredjedel av ett chattdrag
  const GAVA_D = 0.10;               // gåvans ryck, oberoende av lagets storlek
  const FRIKTION = 2.2;              // per sekund: knuten glider ~0,45 s efter ett drag
  const GUNG_K = 60, GUNG_C = 4.2;   // gungningen: ~1,2 svängningar i sekunden, halverad på ~0,35 s
  const GUNG_DRAG = 0.5, GUNG_LIKE = 0.22, GUNG_GAVA = 2.2;   // stöten i gungningen per drag, like och gåva
  const GUNG_MAX = 0.3;              // taket: många drag åt samma håll får inte kasta knuten hur långt som helst
  const VARNING = 0.72;              // varningszonen börjar 72 % av vägen ut
  const SPJARN = 1.3;                // laget som håller på att förlora drar ×1,3 i varningszonen
  const SLUTSPURT_STEG = 10 * HZ;    // de sista 10 sekunderna
  const SLUTSPURT_GANGER = 2;
  const VANDNING_STEG = 15 * HZ;     // vändningschansen: de sista 15 sekunderna
  const VANDNING_GANGER = 1.5, VANDNING_UTAN = 1.3;   // med tid de sista 15 s; utan tid hela den dubbla fasen (45 s)
  const AVGOR_GANGER = 1.4;          // avgörande runda: varje drag väger ×1,4
  const HETTA = [45 * HZ, 90 * HZ], HETTA_AVGOR = [30 * HZ, 60 * HZ];   // utan tid: ×2 och ×3 från de här stegen
  const GLID = 0.05, GLID_OKA = 60 * HZ;  // utan tid, från ×3: knuten glider mot den sida den står på (se GLIDET ovan)
  const TYST_STEG = 120 * HZ;        // utan tid: två minuter utan ett enda räknat drag avslutar rundan
  const OAVGJORT = 0.005;            // knuten inom 0,5 % av mitten när tiden tar slut: på mittlinjen, oavgjort
  const DRAG_VILA = HZ, LIKE_VILA = HZ, GAVA_VILA = 3 * HZ;
  const LATENS_STEG = 30;            // händelser läggs 0,5 s efter sin tidsstämpel
  const SPAR_VAR = HZ;               // sparpunkt varje sekund
  const MIN_LANGD = 20 * HZ, MAX_LANGD = 300 * HZ;
  const MAX_HANDELSER = 12000;

  // ---------- frö och slump (samma som kulrace-modell.js, ordjakten.js och quiz.js) ----------
  function fro(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function slump(f) { let a = f >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- chatten ----------
  const norm = s => String(s == null ? '' : s).normalize('NFC').trim();
  const typAv = e => String((e && (e.type || e.event)) || '').toLowerCase().replace(/[\s_-]/g, '');
  // Chattradens text. På chat/chatcommand bär `name` kommentaren (tiktok-bridge/normalizer.js), annars avsändaren.
  const chattText = e => norm(e.comment != null && e.comment !== '' ? e.comment : e.text != null && e.text !== '' ? e.text : e.name);
  // Ett lagnamn jämförs utan skiftläge, utan inledande ! och utan skiljetecken runt omkring: "Röda!", "!röda" och
  // "RÖDA" är samma val.
  const nyckelText = s => norm(s).toLocaleLowerCase('sv-SE').replace(/^!+\s*/, '').replace(/^lag\s+/, '').replace(/[\s.!?,:;]+$/u, '').trim();
  function valAv(text, namn1, namn2) {
    const t = nyckelText(text);
    if (t === '1') return 1;
    if (t === '2') return 2;
    const a = nyckelText(namn1), b = nyckelText(namn2);
    if (a && a !== b && t === a) return 1;
    if (b && a !== b && t === b) return 2;
    return 0;
  }
  function tolka(e, namn1, namn2) {
    if (!e || typeof e !== 'object') return null;
    const typ = typAv(e);
    if (typ === 'chat' || typ === 'chatcommand' || typ === 'comment') {
      const text = chattText(e);
      if (!text) return null;
      const t = text.toLocaleLowerCase('sv-SE');
      if (/^!\s*dragkamp(\s|$)/.test(t) && (e.isModerator || e.isHost)) return { start: true };
      return { chatt: true, val: valAv(text, namn1, namn2) };
    }
    if (typ === 'like' || typ === 'likes') return { like: true, antal: Math.max(1, Math.min(100, Math.floor(Number(e.count || e.likeCount || 1)) || 1)) };
    if (typ === 'gift') return { gava: true };
    return null;
  }
  // Tittarens nycklar: userId när det finns, annars handtaget (samma som Kulrace). En like kan sakna userId fast
  // chattraden hade det, så båda sparas och en händelse matchar på vilken som helst av dem.
  function nycklar(e) {
    const ut = [];
    if (e && e.userId != null && String(e.userId)) ut.push('id:' + String(e.userId).slice(0, 64));
    const u = e && (e.username || e.uniqueId);
    if (u) ut.push('u:' + String(u).toLocaleLowerCase('sv-SE').slice(0, 64));
    return ut;
  }

  // ---------- körningen ----------
  // En händelse: { s: steg, t: 'm' (med) | 'd' (drag) | 'l' (like) | 'g' (gåva), u: tittarens id, lag: 1|2 (bara 'm') }.
  const SLAG = { m: 0, d: 1, l: 2, g: 3 };
  function jamfor(a, b) { return a.s - b.s || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0) || SLAG[a.t] - SLAG[b.t] || (a.lag || 0) - (b.lag || 0); }
  function giltig(h) {
    if (!h || !Number.isFinite(h.s) || typeof h.u !== 'string' || !h.u || !(h.t in SLAG)) return null;
    const ut = { s: Math.max(0, Math.floor(h.s)), t: h.t, u: h.u.slice(0, 70) };
    if (h.t === 'm') { if (h.lag !== 1 && h.lag !== 2) return null; ut.lag = h.lag; }
    return ut;
  }
  // Rundans regel, rensad: allt okänt blir en vanlig runda.
  function regel(r) {
    if (r && r.typ === 'avgorande') return { typ: 'avgorande' };
    if (r && r.typ === 'vandning' && (r.lag === 1 || r.lag === 2)) return { typ: 'vandning', lag: r.lag };
    return { typ: 'vanlig' };
  }
  function skapaKorning(runda) {
    const langd = Math.max(MIN_LANGD, Math.min(MAX_LANGD, Math.floor(Number(runda && runda.langd) || 60 * HZ)));
    const k = {
      fro: (Number(runda && runda.fro) >>> 0) || 1, langd, regel: regel(runda && runda.regel),
      utanTid: !!(runda && runda.utanTid), tyst: Math.max(HZ, Math.floor(Number(runda && runda.tyst) || TYST_STEG)), senast: 0,
      steg: 0, x: 0, v: 0, g: 0, gv: 0, slut: 0, vinnare: -1, satt: '',
      n: [0, 0, 0], drag: [0, 0, 0],     // index 1 och 2: antal i laget och räknade drag
      folk: new Map(),                   // u -> { lag, dVid, lVid, gVid, drag, sist: steget för senaste räknade drag }
      logg: [],                          // räknade drag: { s, u, lag, t, d } — ritningens blixtar och figurer
      handelser: [], sparpunkter: [],
    };
    for (const h of (runda && runda.handelser) || []) laggIn(k, h);
    spara(k);
    return k;
  }
  function spara(k) {
    const folk = new Map();
    for (const [u, p] of k.folk) folk.set(u, Object.assign({}, p));
    k.sparpunkter.push({ senast: k.senast, steg: k.steg, x: k.x, v: k.v, g: k.g, gv: k.gv, slut: k.slut, vinnare: k.vinnare, satt: k.satt, n: k.n.slice(), drag: k.drag.slice(), folk, logg: k.logg.length });
  }
  function aterstall(k, p) {
    k.senast = p.senast; k.steg = p.steg; k.x = p.x; k.v = p.v; k.g = p.g; k.gv = p.gv; k.slut = p.slut; k.vinnare = p.vinnare; k.satt = p.satt;
    k.n = p.n.slice(); k.drag = p.drag.slice(); k.logg.length = p.logg;
    k.folk = new Map(); for (const [u, q] of p.folk) k.folk.set(u, Object.assign({}, q));
  }
  // Sorterad insättning: händelserna ligger alltid i ordningen (steg, tittare, slag), oavsett ankomstordning.
  function laggIn(k, h) {
    const ny = giltig(h);
    if (!ny || k.handelser.length >= MAX_HANDELSER) return null;
    let i = k.handelser.length;
    while (i > 0 && jamfor(k.handelser[i - 1], ny) > 0) i--;
    k.handelser.splice(i, 0, ny);
    return ny;
  }
  // En händelse mitt i rundan. Ligger den på ett steg som redan räknats spolas körningen tillbaka.
  function laggTill(k, h) {
    if (k.slut && h && Number(h.s) > k.slut) return false;
    const ny = laggIn(k, h);
    if (!ny) return false;
    if (ny.s < k.steg) {
      let p = null;
      for (let i = k.sparpunkter.length - 1; i >= 0; i--) if (k.sparpunkter[i].steg <= ny.s) { p = k.sparpunkter[i]; k.sparpunkter.length = i + 1; break; }
      const mal = k.steg;
      aterstall(k, p || k.sparpunkter[0]);
      stega(k, mal);
    }
    return true;
  }

  // ---------- dragen ----------
  // Lagets riktning: lag 1 drar mot −1, lag 2 mot +1.
  const riktning = lag => lag === 1 ? -1 : 1;
  const lagFaktor = n => 1 / Math.sqrt(Math.max(1, n));
  // Spjärn: knuten är i varningszonen på motståndarens sida — det här laget håller på att förlora.
  const iFara = (k, lag) => lag === 1 ? k.x > VARNING : k.x < -VARNING;
  // Stegen där det blir dubbelt och tredubbelt i en runda utan tid.
  const hettaGrans = k => k.regel && k.regel.typ === 'avgorande' ? HETTA_AVGOR : HETTA;
  // Hur mycket varje drag räknas just nu för båda lagen: slutspurten (med tid) eller hettan (utan tid).
  function hetta(k, steg) {
    if (!k.utanTid) return steg >= k.langd - SLUTSPURT_STEG ? SLUTSPURT_GANGER : 1;
    const h = hettaGrans(k);
    return steg >= h[1] ? 3 : steg >= h[0] ? 2 : 1;
  }
  const slutspurt = (k, steg) => hetta(k, steg) > 1;
  const vandningGanger = k => k.utanTid ? VANDNING_UTAN : VANDNING_GANGER;
  // Vändningschansen gäller laget som ligger under, de sista 15 sekunderna (utan tid: när det blir dubbelt). Utan lag:
  // om fönstret är öppet alls.
  const vandning = (k, lag, steg) => !!k.regel && k.regel.typ === 'vandning' && (lag == null || lag === k.regel.lag) && (k.utanTid ? steg >= hettaGrans(k)[0] && steg < hettaGrans(k)[1] : steg >= k.langd - VANDNING_STEG);
  // Hur långt ett drag flyttar knuten (utan friktionens glidning), för ritningen och proven.
  function dragLangd(k, lag, t, steg) {
    let d = t === 'g' ? GAVA_D : D0 * lagFaktor(k.n[lag]) * (t === 'l' ? LIKE_ANDEL : 1);
    if (iFara(k, lag)) d *= SPJARN;
    const st = steg == null ? k.steg : steg;
    d *= hetta(k, st);
    if (vandning(k, lag, st)) d *= vandningGanger(k);
    if (k.regel && k.regel.typ === 'avgorande') d *= AVGOR_GANGER;
    return d;
  }
  function tillampa(k, h) {
    if (h.t === 'm') {
      if (k.folk.has(h.u) || k.n[h.lag] >= MAX_PER_LAG) return;
      k.folk.set(h.u, { lag: h.lag, dVid: -1e9, lVid: -1e9, gVid: -1e9, drag: 0, sist: 0 });
      k.n[h.lag]++;
      return;
    }
    const p = k.folk.get(h.u);
    if (!p) return;                                  // bara den som valt lag drar
    const falt = h.t === 'd' ? 'dVid' : h.t === 'l' ? 'lVid' : 'gVid';
    const vila = h.t === 'd' ? DRAG_VILA : h.t === 'l' ? LIKE_VILA : GAVA_VILA;
    if (k.steg - p[falt] < vila) return;             // väntetiden: spam räknas inte
    p[falt] = k.steg;
    const d = dragLangd(k, p.lag, h.t), r = riktning(p.lag);
    // Impulsen ger exakt sträckan d när friktionen bromsat klart: v0 / FRIKTION = d.
    k.v += r * d * FRIKTION;
    // Gungningen får en fast stöt per slag (inte per lagstorlek): varje drag ska synas lika tydligt.
    k.gv += r * (h.t === 'g' ? GUNG_GAVA : h.t === 'l' ? GUNG_LIKE : GUNG_DRAG) * (slutspurt(k, k.steg) ? 1.4 : 1);
    p.drag++; p.sist = k.steg; k.senast = k.steg; k.drag[p.lag]++;
    k.logg.push({ s: k.steg, u: h.u, lag: p.lag, t: h.t, d });
  }
  function avsluta(k, vinnare, satt) { k.slut = k.steg; k.vinnare = vinnare; k.satt = satt; }
  function ettSteg(k) {
    for (const h of k.handelser) { if (h.s > k.steg) break; if (h.s === k.steg) tillampa(k, h); }
    k.x += k.v * DT;
    if (k.utanTid) { const h = hettaGrans(k)[1]; if (k.steg >= h) k.x += GLID * k.x * DT * (1 + (k.steg - h) / GLID_OKA); }
    k.v *= 1 - FRIKTION * DT;
    if (Math.abs(k.v) < 1e-9) k.v = 0;
    // Gungningen: halvimplicit Euler, stabil vid fast tidssteg.
    k.gv += (-GUNG_K * k.g - GUNG_C * k.gv) * DT;
    k.g += k.gv * DT;
    if (k.g > GUNG_MAX) { k.g = GUNG_MAX; if (k.gv > 0) k.gv = 0; } else if (k.g < -GUNG_MAX) { k.g = -GUNG_MAX; if (k.gv < 0) k.gv = 0; }
    k.steg++;
    if (k.x <= -1) { k.x = -1; avsluta(k, 1, 'kant'); }
    else if (k.x >= 1) { k.x = 1; avsluta(k, 2, 'kant'); }
    else if (k.steg >= k.langd) avsluta(k, Math.abs(k.x) < OAVGJORT ? 0 : k.x < 0 ? 1 : 2, 'tid');
    else if (k.utanTid && k.steg - k.senast >= k.tyst) avsluta(k, Math.abs(k.x) < OAVGJORT ? 0 : k.x < 0 ? 1 : 2, 'tyst');
    if (k.steg % SPAR_VAR === 0) spara(k);
  }
  function stega(k, tillSteg) {
    const mal = Math.min(Math.floor(tillSteg), k.langd);
    while (k.steg < mal && !k.slut) ettSteg(k);
    return k;
  }
  function resultat(k) { return { klar: !!k.slut, vinnare: k.slut ? k.vinnare : -1, satt: k.satt, steg: k.slut || k.steg }; }
  function topp(k, lag, n) {
    const ut = [];
    for (const [u, p] of k.folk) if ((!lag || p.lag === lag) && p.drag > 0) ut.push({ u, drag: p.drag, sist: p.sist || 0 });
    // Vid lika många drag står den först som nådde siffran först: vars senaste räknade drag kom tidigast.
    return ut.sort((a, b) => b.drag - a.drag || a.sist - b.sist || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0)).slice(0, n == null ? 3 : n);
  }
  // Hela rundan till slut, för proven.
  function korHelt(runda) { const k = skapaKorning(runda); stega(k, k.langd); return Object.assign({ korning: k }, resultat(k)); }
  // Rundans frö: när anmälan öppnade. Används bara för ritningens små variationer — utfallet beror på händelserna.
  function rundFro(t0) { return fro('dragkamp#' + Math.floor(Number(t0) || 0)); }
  // Steget en händelse med tidsstämpeln `at` läggs på, för en runda som startade `start`. Före starten (anmälan): 0.
  // Räknat i heltal (ms · HZ / 1000), inte genom att dela med STEG_MS: 1000 / (1000 / 60) blir 59,999… och golvas till 59,
  // och då föll var annan rad från den som skriver precis en gång i sekunden på väntetiden.
  function stegFor(start, at) { return at < start ? 0 : Math.floor((at - start) * HZ / 1000) + LATENS_STEG; }

  const api = Object.freeze({
    HZ, DT, STEG_MS, MAX_PER_LAG, D0, GUNG_DRAG, GUNG_GAVA, GUNG_MAX, LIKE_ANDEL, GAVA_D, FRIKTION, VARNING, SPJARN, SLUTSPURT_STEG, SLUTSPURT_GANGER,
    OAVGJORT, HETTA, HETTA_AVGOR, TYST_STEG, GLID, GLID_OKA, VANDNING_STEG, VANDNING_GANGER, VANDNING_UTAN, AVGOR_GANGER, DRAG_VILA, LIKE_VILA, GAVA_VILA, LATENS_STEG, MIN_LANGD, MAX_LANGD, MAX_HANDELSER,
    fro, slump, tolka, valAv, nycklar, chattText, skapaKorning, stega, laggTill, resultat, topp, korHelt, rundFro, stegFor,
    lagFaktor, dragLangd, iFara, slutspurt, hetta, hettaGrans, vandning, vandningGanger, regel, jamfor,
  });
  root.VyraDragkampModell = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
