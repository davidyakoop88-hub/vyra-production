// kulrace-modell.js — KULRACETS REGLER OCH FYSIK, utan DOM. Provas i tests/kulrace.test.js.
//
// Kulrace (David 2026-12-08): tittarna skriver !med i chatten och får en kula med sin profilbild. Kulorna tävlar
// nedför en bana; först i mål vinner. Här ligger allt som avgör VAD som händer; kulrace.js avgör HUR det ritas.
//
//   BANA                     banans delar i världens koordinater: 720 bred och BANA.H hög, flera bilder (720 × 1280,
//                            samma form som en TikTok-bild) under varandra. Kameran i kulrace.js följer ledaren nedåt.
//   tolka(e)                 en livehändelse -> { med } | { start } | { turbo } | { like, antal } | { gava } | null.
//   skapaKorning(lopp)       ett lopp att stega: { fro, antal, handelser } -> körningen.
//   stega(k, tillSteg)       stegar fysiken fram till ett steg (fast tidssteg 1/120 s).
//   laggTill(k, h)           en like eller gåva mitt i loppet. Kommer den till ett steg som redan räknats spolas
//                            körningen tillbaka till närmaste sparpunkt och räknas om.
//   placeringar(k)           kulornas index i placeringsordning: i mål först (efter målsteg), sedan efter hur långt
//                            ner på banan de kommit.
//   korHelt(lopp)            hela loppet till mål, för proven och förhandsbilden.
//
// SAMMA LOPP I VARJE OBS-KÄLLA. Ingen Math.random: slumpen fröas ur loppets anmälningar (vem, i vilken ordning, när
// anmälan öppnade), och fysiken stegas med ett fast tidssteg. Samma anmälningar och samma likes/gåvor på samma steg
// ger alltså exakt samma lopp och samma vinnare oavsett bildfrekvens — ritningen interpolerar mellan två steg.
// Händelserna läggs på steget (tidsstämpel − loppets start) + LATENS, så att de nästan alltid kommer fram innan
// någon källa hunnit räkna förbi steget; kommer en ändå sent spolas den källan tillbaka och räknar om.
//
// EN LÅNG BANA (David 2026-12-11: "banan är liten, de ska inte upp och ner"). Ett lopp är en enda resa nedför en bana
// som är drygt två och en halv bild hög: starten med tratt, kvarn och delning, sicksacken, plinkot, en andra tratt med
// en fyrarmad kvarn, snurrgatan och till sist hoppet och upploppet. Ingenting lyfter en kula uppåt. Med 16 kulor
// kommer vinnaren i mål efter 40–50 s (uppmätt), och stängningen 20 s senare avslutar loppet.
//
// INGEN KULA FASTNAR. Vakten: en kula som rört sig mindre än VAKT_PX på VAKT_STEG steg (1,5 s) får en knuff uppåt och
// åt sidan. Har den fått tre knuffar utan att komma längre ner flyttas den till nästa räddningspunkt nedanför sig.
// Hamnar en kula utanför banan (eller får ett ogiltigt tal) flyttas den också dit. Ett tak (MAX_STEG) avslutar ett lopp
// som ändå inte gått i mål — provet kräver att taket aldrig behövs.
//
// GÅVOR ÄR ALDRIG ETT KRAV. Alla som skriver !med är med. En like ger den som likar en liten fartknuff och en gåva en
// raketknuff — bara om tittaren redan har en kula i loppet. Se kommentaren i quiz.js om TikToks LIVE-regler.
//
// MER ATT GÖRA FÖR TITTARNA (David 2026-12-11, "basic, kan vi göra det lite roligare"). Två saker, båda gratis:
//   * TURBO: den som har en kula skriver !turbo en gång per lopp och får en kort, kraftig knuff (händelse 't').
//   * JORDSKALVET: varje like i loppet — från vem som helst, med eller utan kula — fyller publikens mätare. När den
//     når SKALV_LIKES skakar banan: alla kulor som är kvar hoppar upp och åt ett håll som fröet bestämmer. Likes från
//     den som inte har en kula läggs som händelse 'p' (k = -1). Slumpen tas ur körningens fröade slump, så skalvet
//     blir likadant i varje källa och följer med när körningen spolas tillbaka.
(function (root) {
  'use strict';

  const B = 720, SKARM_H = 1280;     // banans bredd och bildens höjd; banan själv är flera bilder hög (BANA.H)
  const HZ = 120, DT = 1 / HZ, STEG_MS = 1000 / HZ;
  const R = 15;                       // kulans radie
  const T = 5;                        // skenornas halva tjocklek
  const G = 1200;                     // tyngdkraft, enheter/s²
  const DRAG = 0.75;                  // luftmotstånd per sekund: ger jämn fart på ramperna
  const MAXFART = 1250;               // < (R + T) * HZ, så att en kula aldrig tunnlar genom en skena
  const MAX_KULOR = 50;
  const GRIND_STEG = 30;              // grinden i startfållan öppnas efter 0,25 s
  const VAKT_STEG = 180, VAKT_PX = 6; // 1,5 s, 6 enheter
  const FRAMSTEG_STEG = 10 * HZ;       // andra vakten: ingen framgång nedåt på 10 s (en kula som slås fram och tillbaka)
  const MAX_STEG = 240 * HZ;          // tak: 240 s
  const EFTER_VINNARE_STEG = 20 * HZ; // loppet stängs 20 s efter vinnaren; de som är kvar placeras efter hur långt de kommit
  const LATENS_STEG = 60;             // händelser läggs 0,5 s efter sin tidsstämpel
  const SPAR_VAR = 120;               // sparpunkt varje sekund
  const LIKE_KNUFF = 200, LIKE_VILA = 36;       // fartknuff och väntetid (0,3 s) per kula
  const RAKET_KRAFT = 2600, RAKET_STEG = 66, RAKET_VILA = 360; // raketen: 0,55 s dragkraft, en per 3 s och kula
  const TURBO_KRAFT = 2100, TURBO_STEG = 48;                   // !turbo: 0,4 s dragkraft, en gång per lopp och kula
  const SKALV_LIKES = 120, SKALV_VILA = 4 * HZ, SKALV_STEG = 42; // publikens mätare: 120 likes, högst ett skalv per 4 s
  const SKALV_UPP = 430, SKALV_SIDA = 240;                     // skalvets hopp

  // ---------- banorna ----------
  // Tre banor, en per omgång i turneringen (David 2026-12-11: "1 2 3 går till nästa banan och lite svårare, och sen
  // flyttar 1 2 till sista runda"). Alla har samma fålla överst och samma upplopp och mål längst ner; däremellan
  // är de olika. Hindren ligger i ordning uppifrån och ner, och varje del har ett namn som ritningen och proven använder.
  // Banan är lång, så varje kula provas bara mot delarna i sitt eget band (BAND enheter högt). Ett band listar varje
  // del som når in i det, med kulans radie och skenans tjocklek som marginal; ordningen är banans egen.
  const BAND = 64;
  function nyBana(nr, namn, bygg) {
    const linjer = [];   // [x1, y1, x2, y2, slag]
    const L = (x1, y1, x2, y2, slag) => linjer.push([x1, y1, x2, y2, slag || 'skena']);
    const studs = [], piggar = [], snurror = [], raddning = [], delar = [];
    const S = (x, y, r) => studs.push([x, y, r]);
    const P = (x, y, r) => piggar.push([x, y, r || 7]);
    const V = (x, y, halv, fart, armar, namn) => snurror.push([x, y, halv, fart, armar, namn]);
    const RP = (x, y) => raddning.push([x, y]);
    const D = (namn, y) => delar.push({ namn, y });
    // En ramp med en snurrdörr på: navet 60 över skenan och armarna 30 långa, så att en kula inte kan rulla under
    // utan måste vänta på att en arm sveper förbi — och svepet går åt samma håll som kulan rullar.
    const rampMedDorr = (x1, y1, x2, y2, dx, fart, namn) => {
      L(x1, y1, x2, y2);
      const yd = y1 + (y2 - y1) * (dx - x1) / (x2 - x1);
      V(dx, yd - 60, 30, (x2 > x1 ? -1 : 1) * fart, 4, namn);
      RP(Math.round((x1 + dx) / 2), Math.round(y1 + (y2 - y1) * ((x1 + dx) / 2 - x1) / (x2 - x1) - 30));
    };
    // En tratt med kvarn under halsen, uppifrån y0. Undersidorna sluter trattkroppen, så att kulor som kvarnen
    // slungar uppåt studsar tillbaka ner i stället för att fastna i hörnen ovanför studsplattorna.
    const tratt = (y0, namn, fart, armar) => {
      L(26, y0, 312, y0 + 156); L(694, y0, 408, y0 + 156);
      L(312, y0 + 156, 40, y0 + 224, 'tratt'); L(408, y0 + 156, 680, y0 + 224, 'tratt');
      V(360, y0 + 224, 64, fart, armar, namn);
      S(168, y0 + 258, 22); S(552, y0 + 258, 22);
      RP(360, y0 + 289);
    };

    // Delningen, det första hoppet och studsfältet från första banan, flyttade dy nedåt. Kulorna kommer in från
    // vänster ovanför stolpen och lämnar studsfältet på en ramp åt vänster.
    const delning = dy => {
      D('Delningen', 650 + dy);
      L(118, 660 + dy, 118, 884 + dy, 'stolpe');
      L(126, 704 + dy, 624, 772 + dy);
      L(700, 812 + dy, 182, 884 + dy);
      V(70, 806 + dy, 30, -1.3, 4, 'snurrdorr' + (dy ? nr : ''));
      S(380, 790 + dy, 16);
      RP(380, 690 + dy); RP(560, 790 + dy); RP(300, 850 + dy);
    };
    const hopp = (dy, namn_) => {
      D(namn_, 950 + dy);
      L(26, 912 + dy, 470, 984 + dy); L(470, 984 + dy, 504, 982 + dy);
      P(560, 1004 + dy); P(640, 1004 + dy); P(600, 1046 + dy); P(676, 1046 + dy); P(470, 1030 + dy);
      S(520, 1080 + dy, 14);
      RP(240, 940 + dy); RP(640, 1060 + dy);
      L(700, 1118 + dy, 132, 1186 + dy);
      RP(420, 1120 + dy);
    };
    // Plinkot: rader piggar i förskjutna rader från y0, studsplattor på de platser [rad, x] som anges.
    const plinko = (y0, rader, plattor, namn_) => {
      D(namn_ || 'Plinkot', y0 + 4);
      for (let rad = 0; rad < rader; rad++) {
        const y = y0 + rad * 52, jamn = rad % 2 === 0;
        for (let x = jamn ? 80 : 120; x <= (jamn ? 640 : 600); x += 80) {
          if (plattor.some(p => p[0] === rad && p[1] === x)) S(x, y, 14);
          else P(x, y, 8);
        }
        RP(jamn ? 120 : 80, y + 26);
      }
    };
    // Sista hoppet, studsfältet och upploppet mot målet, med början y0. Kulorna kommer in från vänster.
    const upplopp = y0 => {
      L(26, y0, 470, y0 + 72); L(470, y0 + 72, 504, y0 + 70);
      P(560, y0 + 92); P(640, y0 + 92); P(600, y0 + 134); P(676, y0 + 134); P(470, y0 + 118); P(540, y0 + 160); P(620, y0 + 176);
      S(520, y0 + 210, 14);
      RP(240, y0 + 30); RP(640, y0 + 150);
      D('Upploppet', y0 + 256);
      L(700, y0 + 250, 60, y0 + 318);
      V(300, y0 + 232, 30, 3.2, 4, 'slutkvarn');
      RP(420, y0 + 252); RP(200, y0 + 272);
      return y0 + 382;
    };
    // Starten är densamma på alla banor: fållan, tratten och kvarnen, och den första rampen åt vänster.
    const start = (fart, armar) => {
      tratt(216, 'kvarn', fart, armar);
      D('Startfållan', 150); D('Tratten', 300); D('Kvarnen', 440);
      L(694, 556, 176, 620);
      RP(430, 590);
    };
    const GOLV = bygg({ L, S, P, V, RP, D, rampMedDorr, tratt, delning, hopp, plinko, upplopp, start });
    L(26, GOLV, 694, GOLV, 'golv');
    const H = GOLV + 30;
    // Ramen.
    linjer.unshift([20, 96, 20, GOLV + 2, 'vagg'], [700, 96, 700, GOLV + 2, 'vagg']);
    const grind = [26, 206, 694, 206];
    const mal = { x: 120, yMin: GOLV - 170, yMax: GOLV };     // målet: lodrät linje på upploppet
    const fallan = { x1: 40, x2: 680, y1: 104, y2: 196 };    // startfållan
    raddning.sort((a, b) => a[1] - b[1]);
    const antal = Math.ceil(H / BAND) + 1;
    const iBand = (y0, y1, marg) => { const ut = []; for (let b = Math.max(0, Math.floor((y0 - marg) / BAND)); b <= Math.min(antal - 1, Math.floor((y1 + marg) / BAND)); b++) ut.push(b); return ut; };
    const band = Array.from({ length: antal }, () => ({ linjer: [], studs: [], piggar: [], snurror: [] }));
    const m = R + T + 4;
    linjer.forEach(l => { for (const b of iBand(Math.min(l[1], l[3]), Math.max(l[1], l[3]), m)) band[b].linjer.push(l); });
    studs.forEach((p, n) => { for (const b of iBand(p[1] - p[2], p[1] + p[2], m)) band[b].studs.push(n); });
    piggar.forEach(p => { for (const b of iBand(p[1] - p[2], p[1] + p[2], m)) band[b].piggar.push(p); });
    snurror.forEach((sn, n) => { for (const b of iBand(sn[1] - sn[2], sn[1] + sn[2], m)) band[b].snurror.push(n); });
    return Object.freeze({ nr, namn, B, H, golv: GOLV, linjer, studs, piggar, snurror, grind, mal, fallan, raddning, delar, band });
  }

  // ---- Bana 1: start, delning, hopp, sicksack, plinko, en andra kvarn, snurrgatan och upploppet.
  const BANA = nyBana(0, 'Bana 1', ({ L, S, P, V, RP, D, rampMedDorr, tratt }) => {
    // ---- 1. Starten: fållan, tratten och kvarnen (0–520)
    tratt(216, 'kvarn', 2.4, 2);
    D('Startfållan', 150); D('Tratten', 300); D('Kvarnen', 440);
    L(694, 556, 176, 620);                                   // första rampen, åt vänster
    RP(430, 590);
    // ---- 2. Delningen (620–900): kulor med fart flyger förbi stolpen in i den snabba schakten med en snurrdörr,
    //         resten landar på den säkra vägen, två ramper i sicksack.
    D('Delningen', 650);
    L(118, 660, 118, 884, 'stolpe');
    L(126, 704, 624, 772);
    L(700, 812, 182, 884);
    V(70, 806, 30, -1.3, 4, 'snurrdorr');
    S(380, 790, 16);
    RP(380, 690); RP(560, 790); RP(300, 850);
    // ---- 3. Första hoppet och studsfältet (900–1200)
    D('Hoppet', 950);
    L(26, 912, 470, 984); L(470, 984, 504, 982);
    P(560, 1004); P(640, 1004); P(600, 1046); P(676, 1046); P(470, 1030);
    S(520, 1080, 14);
    RP(240, 940); RP(640, 1060);
    L(700, 1118, 132, 1186);                                 // ut ur studsfältet, åt vänster
    RP(420, 1120);
    // ---- 4. Sicksacken (1200–1580): två långa ramper fram och tillbaka med en studsplatta där kulorna faller, och en
    //         kort ramp som släpper dem mitt på banan.
    D('Sicksacken', 1250);
    L(26, 1262, 594, 1318); RP(300, 1258);
    S(655, 1352, 13);
    L(694, 1410, 126, 1466); RP(420, 1406);
    S(62, 1490, 12);
    L(26, 1540, 318, 1576); RP(170, 1530);
    // ---- 5. Plinkot (1610–2080): nio rader piggar i förskjutna rader, och tre studsplattor bland dem.
    D('Plinkot', 1640);
    for (let rad = 0; rad < 9; rad++) {
      const y = 1636 + rad * 52, jamn = rad % 2 === 0;
      for (let x = jamn ? 80 : 120; x <= (jamn ? 640 : 600); x += 80) {
        if ((rad === 3 && x === 360) || (rad === 6 && (x === 200 || x === 520))) S(x, y, 14);
        else P(x, y, 8);
      }
      RP(jamn ? 120 : 80, y + 26);
    }
    // ---- 6. Andra tratten med en fyrarmad kvarn (2080–2490)
    D('Kvarnen 2', 2150);
    tratt(2080, 'kvarn2', -2.0, 4);
    L(694, 2420, 176, 2484); RP(430, 2450);                  // ut ur tratten, åt vänster
    // ---- 7. Snurrgatan (2540–2780): två ramper med var sin snurrdörr som kulorna måste förbi.
    D('Snurrgatan', 2580);
    rampMedDorr(26, 2560, 594, 2630, 420, 4.2, 'snurra1');
    rampMedDorr(694, 2706, 126, 2776, 300, 4.2, 'snurra2');
    // ---- 8. Andra hoppet, studsfältet och upploppet mot målet (2860–3250)
    D('Hoppet 2', 2880);
    L(26, 2864, 470, 2936); L(470, 2936, 504, 2934);
    P(560, 2956); P(640, 2956); P(600, 2998); P(676, 2998); P(470, 2982); P(540, 3024); P(620, 3040);
    S(520, 3074, 14);
    RP(240, 2894); RP(640, 3014);
    D('Upploppet', 3120);
    L(700, 3114, 60, 3182);                                  // upploppet: lång ramp åt vänster mot målet
    V(300, 3096, 30, 3.2, 4, 'slutkvarn');
    RP(420, 3116); RP(200, 3136);
    return 3246;
  });
  // ---- Trappbanan (bana 2), lite svårare: trappan med tre snurrdörrar, ett större plinko med fler studsplattor, en snabbare
  //      fyrarmad kvarn, och sedan delningen och hoppet längre ner.
  const BANA2 = nyBana(1, 'Trappbanan', ({ L, D, RP, rampMedDorr, tratt, delning, hopp, plinko, upplopp, start }) => {
    start(2.8, 2);
    D('Trappan', 700);
    rampMedDorr(26, 730, 594, 800, 420, 4.2, 'trappa1');
    rampMedDorr(694, 876, 126, 946, 300, 4.2, 'trappa2');
    rampMedDorr(26, 1022, 594, 1092, 420, 4.6, 'trappa3');
    L(694, 1170, 402, 1206); RP(560, 1152);                  // släpper kulorna mitt på banan
    plinko(1266, 11, [[2, 360], [5, 200], [5, 520], [8, 240], [8, 480], [10, 360]]);
    D('Kvarnen 2', 1900);
    tratt(1830, 'kvarn2', -2.6, 4);
    L(694, 2170, 176, 2234); RP(430, 2200);                  // ut ur tratten, åt vänster
    delning(1614);
    hopp(1614, 'Hoppet');
    return upplopp(2888);
  });
  // ---- Finalbanan: två plinkon, en snabb kvarn, snurrgatan med tre dörrar och sicksacken med studsplattor.
  const BANA3 = nyBana(2, 'Finalbanan', ({ L, S, D, RP, rampMedDorr, tratt, plinko, upplopp, start }) => {
    start(2.4, 2);
    L(26, 700, 318, 736); RP(170, 690);                      // släpper kulorna mitt på banan
    plinko(796, 7, [[1, 200], [1, 520], [3, 360], [5, 200], [5, 520]]);
    D('Kvarnen 2', 1220);
    tratt(1150, 'kvarn2', 3.2, 2);
    L(26, 1490, 544, 1554); RP(300, 1496);                   // ut ur tratten, åt höger
    D('Snurrgatan', 1660);
    rampMedDorr(694, 1640, 126, 1710, 300, 4.4, 'snurra1');
    rampMedDorr(26, 1786, 594, 1856, 420, 4.4, 'snurra2');
    rampMedDorr(694, 1932, 126, 2002, 300, 4.8, 'snurra3');
    D('Sicksacken', 2080);
    L(26, 2090, 594, 2146); RP(300, 2086);
    S(655, 2180, 13);
    L(694, 2238, 126, 2294); RP(420, 2234);
    S(62, 2318, 12);
    L(26, 2368, 318, 2404); RP(170, 2358);
    plinko(2464, 7, [[1, 360], [3, 200], [3, 520], [5, 360]], 'Plinkot 2');
    L(694, 2830, 132, 2898); RP(420, 2830);                  // samlar kulorna åt vänster
    D('Sista hoppet', 2990);
    return upplopp(2986);
  });
  const BANOR = Object.freeze([BANA, BANA2, BANA3]);
  const H = BANA.H;
  // Ett ogiltigt tal (NaN) ger band 0; vakten flyttar sådana kulor i samma steg.
  const bandFor = (bn, y) => { const b = Math.floor(y / BAND); return bn.band[b > 0 ? Math.min(bn.band.length - 1, b) : 0]; };

  // ---------- frö och slump (samma som ordjakten.js och quiz.js) ----------
  function fro(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function slump(f) { let a = f >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.lage = () => a; r.satt = v => { a = v >>> 0; }; return r; }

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
      if (/^!\s*(med|join)(\s|$)/.test(t)) return { med: true };
      if (/^!\s*(turbo|boost)(\s|$)/.test(t)) return { turbo: true };
      if (/^!\s*kulrace(\s|$)/.test(t)) return (e.isModerator || e.isHost) ? { start: true } : { med: true };
      return null;
    }
    if (typ === 'like' || typ === 'likes') return { like: true, antal: Math.max(1, Math.min(100, Math.floor(Number(e.count || e.likeCount || 1)) || 1)) };
    if (typ === 'gift') return { gava: true };
    return null;
  }
  // Tittarens nycklar: userId när det finns, annars handtaget. En like kan sakna userId fast chattraden hade det, så
  // båda sparas för deltagaren och en händelse matchar på vilken som helst av dem.
  function nycklar(e) {
    const ut = [];
    if (e && e.userId != null && String(e.userId)) ut.push('id:' + String(e.userId).slice(0, 64));
    const u = e && (e.username || e.uniqueId);
    if (u) ut.push('u:' + String(u).toLocaleLowerCase('sv-SE').slice(0, 64));
    return ut;
  }

  // ---------- startfållan ----------
  // Fållan har fasta platser: tre rader om arton. Den nedersta raden fylls först, och ordningen inom varje rad blandas
  // med anmälans frö. En kula behåller alltså sin plats medan fler anmäler sig, och startar loppet där den stod.
  const PER_RAD = 18, RADER = 3;
  function startplatser(antal, f) {
    const r = slump((f ^ 0x9e3779b9) >>> 0), F = BANA.fallan, steg = 2 * R + 3, x0 = (F.x1 + F.x2) / 2 - (PER_RAD * steg) / 2 + steg / 2;
    const ut = [];
    for (let rad = 0; rad < RADER && ut.length < antal; rad++) {
      const kol = Array.from({ length: PER_RAD }, (_, i) => i);
      for (let i = kol.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [kol[i], kol[j]] = [kol[j], kol[i]]; }
      for (const c of kol) ut.push([x0 + c * steg + (r() - 0.5) * 2, F.y2 - R - 1 - rad * (2 * R + 2)]);
    }
    return ut.slice(0, antal);
  }

  // ---------- körningen ----------
  function skapaKorning(lopp) {
    const antal = Math.max(0, Math.min(MAX_KULOR, Math.floor(Number(lopp && lopp.antal) || 0)));
    const f = (Number(lopp && lopp.fro) >>> 0) || 1;
    const bn = BANOR[Math.max(0, Math.min(BANOR.length - 1, Math.floor(Number(lopp && lopp.bana) || 0)))];
    const platser = startplatser(antal, (Number(lopp && lopp.platsFro) >>> 0) || f);
    const k = {
      fro: f, antal, steg: 0, klara: 0, slut: 0, rng: 0,
      x: new Float64Array(antal), y: new Float64Array(antal), vx: new Float64Array(antal), vy: new Float64Array(antal),
      vinkel: new Float64Array(antal), klar: new Int32Array(antal), malSteg: new Int32Array(antal),
      ax: new Float64Array(antal), ay: new Float64Array(antal), as: new Int32Array(antal), knuffar: new Int32Array(antal), knuffY: new Float64Array(antal), bast: new Float64Array(antal), bastSteg: new Int32Array(antal),
      likeVid: new Int32Array(antal).fill(-1e9), raketVid: new Int32Array(antal).fill(-1e9), raketTill: new Int32Array(antal),
      studsVid: new Int32Array(bn.studs.length).fill(-1e9),
      snurrFas: snurrFaser(f, bn), bn, bana: bn.nr,
      turboTill: new Int32Array(antal), turboVid: new Int32Array(antal).fill(-1),
      skalv: !(lopp && lopp.skalv === false), matare: 0, skalvVid: -1e9, skalvLista: [],
      raknat: { knuffar: 0, raddningar: 0, tak: 0 }, vinnarSteg: 0, stangd: 0, stang: !(lopp && lopp.stang === false),
      handelser: [], sparpunkter: [],
    };
    for (let i = 0; i < antal; i++) { k.x[i] = platser[i][0]; k.y[i] = platser[i][1]; k.ax[i] = k.x[i]; k.ay[i] = k.y[i]; k.knuffY[i] = k.y[i]; k.bast[i] = k.y[i]; }
    k.rng = slump(f).lage();
    for (const h of (lopp && lopp.handelser) || []) laggIn(k, h);
    spara(k);
    return k;
  }
  const FALT = ['x', 'y', 'vx', 'vy', 'vinkel', 'klar', 'malSteg', 'ax', 'ay', 'as', 'knuffar', 'knuffY', 'bast', 'bastSteg', 'likeVid', 'raketVid', 'raketTill', 'studsVid', 'turboTill', 'turboVid'];
  function spara(k) {
    const p = { steg: k.steg, klara: k.klara, slut: k.slut, rng: k.rng, vinnarSteg: k.vinnarSteg, stangd: k.stangd, raknat: Object.assign({}, k.raknat), matare: k.matare, skalvVid: k.skalvVid, skalvLista: k.skalvLista.slice() };
    for (const n of FALT) p[n] = k[n].slice();
    k.sparpunkter.push(p);
  }
  function aterstall(k, p) {
    k.steg = p.steg; k.klara = p.klara; k.slut = p.slut; k.rng = p.rng; k.vinnarSteg = p.vinnarSteg; k.stangd = p.stangd; k.raknat = Object.assign({}, p.raknat);
    k.matare = p.matare; k.skalvVid = p.skalvVid; k.skalvLista = p.skalvLista.slice();
    for (const n of FALT) k[n].set(p[n]);
  }
  // En händelse i körningens lista, sorterad på steg (stabil: lika steg behåller ankomstordningen).
  // Slag: 'l' like, 'g' gåva, 't' turbo, 'p' publikens like (utan kula, k = -1: fyller bara mätaren).
  const SLAG = ['l', 'g', 't', 'p'];
  function laggIn(k, h) {
    if (!h || !Number.isInteger(h.k) || !Number.isFinite(h.s)) return false;
    const t = SLAG.includes(h.t) ? h.t : 'l';
    if (t === 'p' ? h.k !== -1 : (h.k < 0 || h.k >= k.antal)) return false;
    const s = Math.max(0, Math.floor(h.s)), ny = { s, k: h.k, t, n: Math.max(1, Math.min(100, Math.floor(h.n) || 1)) };
    let i = k.handelser.length;
    while (i > 0 && k.handelser[i - 1].s > s) i--;
    k.handelser.splice(i, 0, ny);
    return true;
  }
  // En händelse mitt i loppet. Ligger den på ett steg som redan räknats spolas körningen tillbaka.
  function laggTill(k, h) {
    if (k.slut && h && h.s > k.slut) return false;
    if (!laggIn(k, h)) return false;
    const s = Math.floor(h.s);
    if (s < k.steg) {
      let p = null;
      for (let i = k.sparpunkter.length - 1; i >= 0; i--) if (k.sparpunkter[i].steg <= s) { p = k.sparpunkter[i]; k.sparpunkter.length = i + 1; break; }
      const mal = k.steg;
      aterstall(k, p || k.sparpunkter[0]);
      stega(k, mal);
    }
    return true;
  }

  // ---------- fysiken ----------
  // Snurrornas vinkel. Varje lopp får egna startvinklar ur sitt frö, annars kom den första kulan ur tratten till
  // kvarnen i exakt samma läge varje lopp och slungades samma väg (uppmätt: samma vinnartid i nio lopp av tio).
  function snurrFaser(f, bn) { const r = slump((f ^ 0x5bd1e995) >>> 0); return (bn || BANA).snurror.map(() => r() * Math.PI * 2); }
  function snurrVinkel(sn, steg, fas) { return (fas || 0) + sn[3] * steg * DT; }
  // Kollision mot en kapsel (sträcka med tjocklek T). vsx/vsy är ytans fart i kontaktpunkten (snurror).
  function motStracka(k, i, x1, y1, x2, y2, e, vsx, vsy) {
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
    let u = L > 0 ? ((k.x[i] - x1) * dx + (k.y[i] - y1) * dy) / L : 0;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const px = x1 + u * dx, py = y1 + u * dy;
    let nx = k.x[i] - px, ny = k.y[i] - py;
    const d2 = nx * nx + ny * ny, m = R + T;
    if (d2 >= m * m) return null;
    let d = Math.sqrt(d2);
    if (d < 1e-6) { nx = 0; ny = -1; d = 0; } else { nx /= d; ny /= d; }
    k.x[i] += nx * (m - d); k.y[i] += ny * (m - d);
    const rvx = k.vx[i] - vsx, rvy = k.vy[i] - vsy, vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      k.vx[i] -= (1 + e) * vn * nx; k.vy[i] -= (1 + e) * vn * ny;
      // Rullfriktion: en liten del av den tangentiella farten mot ytan försvinner.
      const tx = rvx - vn * nx, ty = rvy - vn * ny;
      k.vx[i] -= tx * 0.0008; k.vy[i] -= ty * 0.0008;
    }
    return [px, py];
  }
  function motCirkel(k, i, cx, cy, cr, kick) {
    let nx = k.x[i] - cx, ny = k.y[i] - cy;
    const d2 = nx * nx + ny * ny, m = R + cr;
    if (d2 >= m * m) return false;
    let d = Math.sqrt(d2);
    if (d < 1e-6) { nx = 0; ny = -1; d = 0; } else { nx /= d; ny /= d; }
    k.x[i] += nx * (m - d); k.y[i] += ny * (m - d);
    const vn = k.vx[i] * nx + k.vy[i] * ny;
    if (kick) {
      // Studsplattan skjuter iväg kulan: minst `kick` ut från plattan, oavsett hur långsamt den kom.
      const ut = Math.max(vn < 0 ? -vn * 0.85 : vn, kick);
      k.vx[i] += (ut - vn) * nx; k.vy[i] += (ut - vn) * ny;
      return true;
    }
    if (vn < 0) { k.vx[i] -= 1.3 * vn * nx; k.vy[i] -= 1.3 * vn * ny; }
    return true;
  }
  function raddningFor(bn, y) { for (const p of bn.raddning) if (p[1] > y + 30) return p; return null; }
  function radda(k, i, r) {
    const p = raddningFor(k.bn, k.y[i]) || [k.bn.mal.x - 40, k.bn.mal.yMin + 70];
    k.x[i] = p[0] + (r() - 0.5) * 40; k.y[i] = p[1]; k.vx[i] = (r() - 0.5) * 60; k.vy[i] = 0;
    k.ax[i] = k.x[i]; k.ay[i] = k.y[i]; k.as[i] = k.steg; k.knuffar[i] = 0; k.knuffY[i] = k.y[i];
    k.bast[i] = framsteg(k, i); k.bastSteg[i] = k.steg;
    k.raknat.raddningar++;
  }
  function iMal(k, i) {
    k.klar[i] = 1; k.malSteg[i] = k.steg; k.klara++;
    if (k.klara === 1) k.vinnarSteg = k.steg;
    if (k.klara >= k.antal) k.slut = k.steg;
  }
  // Knuffens riktning: framåt i den riktning kulan rullar, lite nedåt. Banan går i sicksack med nästan vågräta ramper,
  // så framåt är vågrätt. Längs farten hade varit fel: en kula som studsar uppåt hade knuffats upp i luften.
  function riktning(k, i) {
    if (k.vx[i] > 30 || k.vx[i] < -30) { const s = k.vx[i] > 0 ? 1 : -1; return [s * 0.97, 0.243]; }
    return [0, 1];
  }
  // Publikens mätare: varje like fyller den, och full mätare skakar banan (se ettSteg). Under vilan efter ett skalv
  // räknas inga likes, så att mätaren alltid börjar om från noll.
  function fyll(k, n) {
    if (!k.skalv || k.steg - k.skalvVid < SKALV_VILA) return;
    k.matare += n;
  }
  function tillampa(k, h) {
    const i = h.k;
    if (h.t === 'l' || h.t === 'p') fyll(k, h.n);
    if (h.t === 'p') return;
    if (k.klar[i]) return;
    if (h.t === 't') {
      if (k.turboVid[i] >= 0) return;   // en gång per lopp
      k.turboVid[i] = k.steg; k.turboTill[i] = k.steg + TURBO_STEG;
      return;
    }
    const [ux, uy] = riktning(k, i);
    if (h.t === 'g') {
      if (k.steg - k.raketVid[i] < RAKET_VILA) return;
      k.raketVid[i] = k.steg; k.raketTill[i] = k.steg + RAKET_STEG;
      return;
    }
    if (k.steg - k.likeVid[i] < LIKE_VILA) return;
    k.likeVid[i] = k.steg;
    const knuff = LIKE_KNUFF + Math.min(10, h.n) * 8;
    k.vx[i] += ux * knuff; k.vy[i] += uy * knuff;
  }
  function ettSteg(k) {
    const n = k.antal, r = slump(0); r.satt(k.rng);
    // Händelser på just det här steget.
    for (const h of k.handelser) { if (h.s > k.steg) break; if (h.s === k.steg) tillampa(k, h); }
    // Jordskalvet: full mätare och loppet igång (grinden uppe, ingen i mål än eller några kvar).
    if (k.skalv && k.matare >= SKALV_LIKES && k.steg >= GRIND_STEG && !k.slut) {
      k.matare = 0; k.skalvVid = k.steg; k.skalvLista.push(k.steg);
      for (let i = 0; i < n; i++) {
        if (k.klar[i]) continue;
        k.vx[i] += (r() < 0.5 ? -1 : 1) * SKALV_SIDA * (0.5 + r() * 0.5);
        k.vy[i] = Math.min(k.vy[i], 0) - SKALV_UPP * (0.75 + r() * 0.25);
      }
    }
    const grind = k.steg < GRIND_STEG, drag = 1 - DRAG * DT;
    for (let i = 0; i < n; i++) {
      if (k.klar[i]) continue;
      k.vy[i] += G * DT;
      if (k.raketTill[i] > k.steg) {
        const [ux, uy] = riktning(k, i);
        k.vx[i] += ux * RAKET_KRAFT * DT; k.vy[i] += uy * RAKET_KRAFT * DT;
      }
      if (k.turboTill[i] > k.steg) {
        const [ux, uy] = riktning(k, i);
        k.vx[i] += ux * TURBO_KRAFT * DT; k.vy[i] += uy * TURBO_KRAFT * DT;
      }
      k.vx[i] *= drag; k.vy[i] *= drag;
      const f2 = k.vx[i] * k.vx[i] + k.vy[i] * k.vy[i];
      if (f2 > MAXFART * MAXFART) { const s = MAXFART / Math.sqrt(f2); k.vx[i] *= s; k.vy[i] *= s; }
      k.x[i] += k.vx[i] * DT; k.y[i] += k.vy[i] * DT;
    }
    // Två varv kollisioner: banan först, sedan kulorna mot varandra.
    const bn = k.bn, vinklar = bn.snurror.map((sn, n) => snurrVinkel(sn, k.steg, k.snurrFas[n]));
    for (let varv = 0; varv < 2; varv++) {
      for (let i = 0; i < n; i++) {
        if (k.klar[i]) continue;
        const bd = bandFor(bn, k.y[i]);
        for (const l of bd.linjer) motStracka(k, i, l[0], l[1], l[2], l[3], l[4] === 'vagg' ? 0.2 : 0.25, 0, 0);
        if (grind) motStracka(k, i, bn.grind[0], bn.grind[1], bn.grind[2], bn.grind[3], 0.1, 0, 0);
        for (const s of bd.studs) { const b = bn.studs[s]; if (motCirkel(k, i, b[0], b[1], b[2], 560)) k.studsVid[s] = k.steg; }
        for (const p of bd.piggar) motCirkel(k, i, p[0], p[1], p[2], 0);
        for (const sni of bd.snurror) {
          const sn = bn.snurror[sni], v = vinklar[sni];
          for (let a = 0; a < sn[4] / 2; a++) {
            const vk = v + a * Math.PI / (sn[4] / 2), c = Math.cos(vk) * sn[2], s = Math.sin(vk) * sn[2];
            const x1 = sn[0] - c, y1 = sn[1] - s, x2 = sn[0] + c, y2 = sn[1] + s;
            // Ytans fart i den närmaste punkten: ω × (p − navet).
            const dx = x2 - x1, dy = y2 - y1;
            let u = ((k.x[i] - x1) * dx + (k.y[i] - y1) * dy) / (dx * dx + dy * dy);
            u = u < 0 ? 0 : u > 1 ? 1 : u;
            const px = x1 + u * dx - sn[0], py = y1 + u * dy - sn[1];
            motStracka(k, i, x1, y1, x2, y2, 0.45, -sn[3] * py, sn[3] * px);
          }
        }
      }
      for (let i = 0; i < n; i++) {
        if (k.klar[i]) continue;
        for (let j = i + 1; j < n; j++) {
          if (k.klar[j]) continue;
          const dx = k.x[j] - k.x[i]; if (dx > 2 * R || dx < -2 * R) continue;
          const dy = k.y[j] - k.y[i]; if (dy > 2 * R || dy < -2 * R) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= 4 * R * R) continue;
          let d = Math.sqrt(d2), nx, ny;
          if (d < 1e-6) { nx = 1; ny = 0; d = 0; } else { nx = dx / d; ny = dy / d; }
          const o = (2 * R - d) / 2;
          k.x[i] -= nx * o; k.y[i] -= ny * o; k.x[j] += nx * o; k.y[j] += ny * o;
          const rv = (k.vx[j] - k.vx[i]) * nx + (k.vy[j] - k.vy[i]) * ny;
          if (rv < 0) { const jmp = -(1 + 0.25) * rv / 2; k.vx[i] -= jmp * nx; k.vy[i] -= jmp * ny; k.vx[j] += jmp * nx; k.vy[j] += jmp * ny; }
        }
      }
    }
    // Rullningen (för ritningen), målet, vakten och räddningen.
    for (let i = 0; i < n; i++) {
      if (k.klar[i]) continue;
      k.vinkel[i] += k.vx[i] * DT / R;
      if (!(Number.isFinite(k.x[i]) && Number.isFinite(k.y[i]) && Number.isFinite(k.vx[i]) && Number.isFinite(k.vy[i]))
        || k.x[i] < 0 || k.x[i] > B || k.y[i] < 60 && k.steg > GRIND_STEG * 4 || k.y[i] > bn.H) { radda(k, i, r); continue; }
      if (k.x[i] < bn.mal.x && k.y[i] > bn.mal.yMin) { iMal(k, i); continue; }
      // Andra vakten: en kula som rör sig men aldrig kommer längre (en kvarn som slår den tillbaka gång på gång).
      const fs = framsteg(k, i);
      if (fs > k.bast[i] + 20) { k.bast[i] = fs; k.bastSteg[i] = k.steg; }
      else if (k.steg - k.bastSteg[i] > FRAMSTEG_STEG) { radda(k, i, r); continue; }
      const dx = k.x[i] - k.ax[i], dy = k.y[i] - k.ay[i];
      if (dx * dx + dy * dy > VAKT_PX * VAKT_PX) { k.ax[i] = k.x[i]; k.ay[i] = k.y[i]; k.as[i] = k.steg; }
      else if (k.steg - k.as[i] > VAKT_STEG && k.steg > GRIND_STEG) {
        if (k.y[i] > k.knuffY[i] + 40) { k.knuffar[i] = 0; k.knuffY[i] = k.y[i]; }
        k.knuffar[i]++; k.raknat.knuffar++;
        if (k.knuffar[i] > 3) radda(k, i, r);
        else { k.vx[i] = (r() < 0.5 ? -1 : 1) * (220 + r() * 160); k.vy[i] = -260 - r() * 160; k.ax[i] = k.x[i]; k.ay[i] = k.y[i]; k.as[i] = k.steg; }
      }
    }
    k.rng = r.lage();
    k.steg++;
    // Stängningen: 20 s efter vinnaren placeras de som är kvar efter hur långt de kommit, så att ett lopp med många
    // kulor inte drar ut. Taket gör samma sak om ingen alls gått i mål — provet kräver att det aldrig händer.
    const stang = k.stang && k.klara > 0 && k.steg >= k.vinnarSteg + EFTER_VINNARE_STEG;
    if (!k.slut && (stang || k.steg >= MAX_STEG)) {
      if (stang) k.stangd = k.steg; else k.raknat.tak++;
      const kvar = []; for (let i = 0; i < n; i++) if (!k.klar[i]) kvar.push(i);
      kvar.sort((a, b) => framsteg(k, b) - framsteg(k, a) || a - b).forEach(i => iMal(k, i));
    }
    if (k.steg % SPAR_VAR === 0) spara(k);
  }
  function stega(k, tillSteg) {
    const mal = Math.min(Math.floor(tillSteg), MAX_STEG);
    while (k.steg < mal && !(k.slut && k.steg > k.slut)) ettSteg(k);
    return k;
  }
  // Hur långt ner på banan en kula kommit. Banan går nedåt hela vägen; på upploppet räknas också sträckan mot målet.
  function framsteg(k, i) {
    if (k.y[i] > k.bn.mal.yMin - 40) return 2 * k.bn.H + (B - k.x[i]);
    return k.y[i];
  }
  function placeringar(k) {
    const idx = Array.from({ length: k.antal }, (_, i) => i);
    return idx.sort((a, b) => {
      if (k.klar[a] && k.klar[b]) return k.malSteg[a] - k.malSteg[b] || a - b;
      if (k.klar[a] !== k.klar[b]) return k.klar[b] - k.klar[a];
      return framsteg(k, b) - framsteg(k, a) || a - b;
    });
  }
  // Målordningen: i mål, i den ordning de kom. Två kulor på samma steg: den som kommit längst förbi linjen först.
  function malordning(k) { return placeringar(k).filter(i => k.klar[i]); }
  function korHelt(lopp) {
    const k = skapaKorning(lopp);
    stega(k, MAX_STEG);
    return { korning: k, ordning: malordning(k), slutSteg: k.slut, stangd: k.stangd, knuffar: k.raknat.knuffar, raddningar: k.raknat.raddningar, tak: k.raknat.tak };
  }
  // Loppets frö ur anmälningarna: vem (nycklarna), i vilken ordning, och när anmälan öppnade.
  function loppFro(t0, deltagare) { return fro('kulrace#' + Math.floor(Number(t0) || 0) + '#' + (deltagare || []).map(d => d && d.id).join('|')); }
  // Fållans frö: bara när anmälan öppnade, så att platserna står still medan fler anmäler sig.
  function platsFro(t0) { return fro('kulrace-plats#' + Math.floor(Number(t0) || 0)); }
  // Steget en händelse med tidsstämpeln `at` läggs på, för ett lopp som startade `start`.
  function stegFor(start, at) { return Math.max(0, Math.floor((at - start) / STEG_MS)) + LATENS_STEG; }

  const api = Object.freeze({
    BANA, BANOR, B, H, SKARM_H, R, HZ, DT, STEG_MS, MAX_KULOR, MAX_STEG, EFTER_VINNARE_STEG, GRIND_STEG, LATENS_STEG, VAKT_STEG, VAKT_PX, RAKET_STEG,
    TURBO_STEG, SKALV_LIKES, SKALV_VILA, SKALV_STEG,
    fro, slump, tolka, nycklar, chattText, startplatser, skapaKorning, stega, laggTill, placeringar, malordning, framsteg,
    korHelt, loppFro, platsFro, stegFor, PER_RAD, RADER, snurrVinkel, snurrFaser,
  });
  root.VyraKulraceModell = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
