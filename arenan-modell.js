// arenan-modell.js — ARENAN: reglerna och simuleringen, utan DOM och utan three.js (provas med node:test).
//
// SPELET. Streamerns hjälte står i en rund arena. Varje gåva skickar in utmanare, en per gåva i serien, och gåvans
// värde avgör vilken sorts utmanare: Löpare, Krigare, Jätte eller Titan. Likes (var hundrade, inställbart) och nya
// följare skickar in en Löpare. En delning läker hjälten ett liv. Hjälten slåss av sig själv. Faller hjälten är det
// den utmanare som gav sista slaget som vinner omgången; hjälten reser sig efter en stund med fullt liv. Står hjälten
// i vakt och vänd mot anfallaren tar garden en Löpares eller en Krigares slag; Jättar och Titaner slår igenom.
//
// API:t (allt är rena funktioner på ett läge som går att klona):
//   skapaKamp({ fro, hp, maxHp, besegrade, rekord, omgang })   en ny kamp med hjälten i mitten
//   laggTill(k, h)       en händelse { s: steg, k: deltagare, t: 'u' (utmanare) | 'h' (läk), v: nivå 1–4, n: antal }.
//                        Kommer den till ett steg som redan räknats spolas kampen tillbaka och räknas om.
//   stega(k, till)       räkna fram till steg `till`
//   vilarSedan(k)        steget då arenan blev tom och lugn (null medan något pågår)
//   nivaFor(diamanter)   gåvans värde per styck → nivå 1–4
//
// SAMMA KAMP I VARJE OBS-KÄLLA. Ingen Math.random: slumpen fröas ur kampens start, och allt stegas med fast tidssteg
// (30 per sekund). Händelserna läggs på steget (tidsstämpel − kampens start) + LATENS_STEG, så att de nästan alltid
// når alla källor innan någon hunnit räkna förbi steget. Kommer en ändå sent spolas den källan tillbaka till närmaste
// sparpunkt (eller kampens början) och räknar om. Ritningen interpolerar mellan två steg.
(function (root) {
  'use strict';

  const HZ = 30, DT = 1 / HZ, STEG_MS = 1000 / HZ, LATENS_STEG = 30;
  const ARENA_R = 6.5;               // arenans radie i meter
  const MAX_LEVANDE = 16;            // så många utmanare på golvet samtidigt; resten väntar i kön
  const MAX_ANFALL = 4;              // så många går på hjälten samtidigt; de andra cirklar och väntar på sin tur
  const MAX_KO = 300, MAX_PER_HANDELSE = 60;
  const SPAWN_MELLAN = 6;            // steg mellan två utmanare ur kön (0,2 s)
  const IN_STEG = 24;                // utmanaren kliver fram ur porten
  const DOD_STEG = 45;               // från dödsstöten tills kroppen är borta
  const TRAFF_STEG = 8;              // utmanaren vacklar efter en träff
  const FALL_STEG = 150;             // hjälten ligger i fem sekunder
  const RES_STEG = 45;               // och reser sig på en och en halv
  const BLOCK_STEG = 9;              // hjälten tar emot ett slag i garden och står kvar med armarna uppe
  const BLOCK_BAGE = 0.55;           // så rakt framför sig måste anfallaren stå för att garden ska ta slaget
  const JUBEL_STEG = 90;             // utmanarna firar, sedan bleknar de bort
  const SEGER_STEG = 60;             // hjälten firar när arenan är tom
  const VILA_STEG = 60;              // två sekunder tom arena → kampen kan avslutas
  const SPARA_VAR = 30, MAX_SPARPUNKTER = 60;

  // Utmanarna. hp och skada i hela slag; fart i m/s; räckvidd i m; laddning och återhämtning i steg.
  const NIVAER = Object.freeze([
    null,
    Object.freeze({ niva: 1, namn: 'Löpare', hp: 1, skada: 1, fart: 3.3, storlek: 0.84, rack: 0.95, laddning: 16, aterhamt: 44 }),
    Object.freeze({ niva: 2, namn: 'Krigare', hp: 3, skada: 1, fart: 2.6, storlek: 1.0, rack: 1.1, laddning: 18, aterhamt: 50 }),
    Object.freeze({ niva: 3, namn: 'Jätte', hp: 8, skada: 2, fart: 1.85, storlek: 1.38, rack: 1.45, laddning: 24, aterhamt: 58 }),
    Object.freeze({ niva: 4, namn: 'Titan', hp: 24, skada: 3, fart: 1.35, storlek: 2.05, rack: 2.1, laddning: 32, aterhamt: 66 }),
  ]);
  // Gåvans värde per styck (diamanter) → nivå. Rosen (1) är en Löpare, Finger Heart (5) en Krigare, Hand Heart (100) en
  // Jätte och Galaxy (1 000) en Titan.
  const GRANSER = Object.freeze([5, 100, 1000]);
  function nivaFor(diamanter) {
    const d = Number(diamanter) || 0;
    return d >= GRANSER[2] ? 4 : d >= GRANSER[1] ? 3 : d >= GRANSER[0] ? 2 : 1;
  }

  // Hjältens slagserie: jabb, rak och spark. `traff` är steget i slaget då det tar; sparken når alla framför hjälten.
  const HJALTE = Object.freeze({ radie: 0.42, fart: 3.4, rack: 1.05, vila: 5 });
  const SLAG = Object.freeze([
    Object.freeze({ namn: 'jabb', langd: 10, traff: 4, skada: 1, rack: 1.05, bage: 0.6 }),
    Object.freeze({ namn: 'rak', langd: 12, traff: 5, skada: 1, rack: 1.15, bage: 0.6 }),
    Object.freeze({ namn: 'spark', langd: 17, traff: 8, skada: 2, rack: 1.55, bage: 1.25 }),
  ]);

  // ---------- frö och slump ----------
  function fro(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function nySlump(a) { a = a >>> 0; a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return [a, ((t ^ (t >>> 14)) >>> 0) / 4294967296]; }
  // Slumpens läge ligger i kampen (k.rng), så att en sparpunkt fångar det.
  function slump(k) { const [a, r] = nySlump(k.rng); k.rng = a; return r; }

  // ---------- kampen ----------
  function skapaKamp(o) {
    o = o || {};
    const maxHp = Math.max(1, Math.min(99, Math.floor(Number(o.maxHp) || 20)));
    const hp = Math.max(1, Math.min(maxHp, Math.floor(Number(o.hp) || maxHp)));
    const k = {
      steg: 0, rng: (Number(o.fro) >>> 0) || 1, maxHp,
      hjalte: { x: 0, z: 0, px: 0, pz: 0, rikt: 0, hp, till: 'vila', tStart: 0, slagNr: 0, slag: -1, nasta: 0, mal: -1, vx: 0, vz: 0, traffad: -99 },
      utmanare: [], nastaId: 1, ko: [], nastaSpawn: 0,
      besegrade: Math.max(0, Math.floor(Number(o.besegrade) || 0)), rekord: Math.max(0, Math.floor(Number(o.rekord) || 0)),
      omgang: Math.max(1, Math.floor(Number(o.omgang) || 1)), totalt: 0,
      skada: {},            // deltagare → skada på hjälten i den här omgången
      fall: null,           // { steg, segrare, besegrade, omgang, topp: [[k, skada], …] } när hjälten fallit
      fallna: [],           // alla fall i kampen (för arkivet)
      fx: [],               // de senaste effekterna { s, typ, x, z, r }
      vilar: 0,             // steget då arenan senast blev lugn, 0 medan något pågår
      handelser: [], sparpunkter: [],
    };
    k.sparpunkter.push(klona(k));
    return k;
  }
  // En djup kopia av allt som ändras under ett steg. Händelselistan och sparpunkterna följer inte med.
  function klona(k) {
    return {
      steg: k.steg, rng: k.rng, maxHp: k.maxHp,
      hjalte: Object.assign({}, k.hjalte),
      utmanare: k.utmanare.map(u => Object.assign({}, u)), nastaId: k.nastaId,
      ko: k.ko.map(q => Object.assign({}, q)), nastaSpawn: k.nastaSpawn,
      besegrade: k.besegrade, rekord: k.rekord, omgang: k.omgang, totalt: k.totalt,
      skada: Object.assign({}, k.skada),
      fall: k.fall ? Object.assign({}, k.fall, { topp: k.fall.topp.map(x => x.slice()) }) : null,
      fallna: k.fallna.map(f => Object.assign({}, f, { topp: f.topp.map(x => x.slice()) })),
      fx: k.fx.map(f => Object.assign({}, f)), vilar: k.vilar,
    };
  }
  function aterstall(k, p) {
    const c = klona(p);
    for (const n of Object.keys(c)) k[n] = c[n];
  }

  function giltig(h) {
    return h && Number.isInteger(h.s) && h.s >= 0 && Number.isInteger(h.k) && h.k >= 0 && (h.t === 'u' || h.t === 'h')
      && (h.t !== 'u' || (Number.isInteger(h.v) && h.v >= 1 && h.v <= 4)) && Number.isInteger(h.n) && h.n >= 1;
  }
  // Händelserna hålls sorterade på steg; samma steg i den ordning de kom (strömmens ordning är densamma i alla källor).
  function laggIn(k, h) {
    if (!giltig(h)) return false;
    const n = { s: h.s, k: h.k, t: h.t, v: h.t === 'u' ? h.v : 0, n: Math.min(MAX_PER_HANDELSE, h.n) };
    let i = k.handelser.length;
    while (i > 0 && k.handelser[i - 1].s > n.s) i--;
    k.handelser.splice(i, 0, n);
    return true;
  }
  function laggTill(k, h) {
    if (!laggIn(k, h)) return false;
    if (h.s < k.steg) {
      // Sent: tillbaka till den senaste sparpunkten före händelsen och räkna om till där vi var.
      const mal = k.steg;
      let p = null;
      for (let i = k.sparpunkter.length - 1; i >= 0; i--) if (k.sparpunkter[i].steg <= h.s) { p = k.sparpunkter[i]; k.sparpunkter.length = i + 1; break; }
      if (!p) { p = k.sparpunkter[0]; k.sparpunkter.length = 1; }
      aterstall(k, p);
      stega(k, mal);
    }
    return true;
  }

  // ---------- hjälpare ----------
  const avst = (ax, az, bx, bz) => Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));
  const vinkelTill = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
  function vrid(fran, till, max) {
    let d = till - fran;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return fran + Math.max(-max, Math.min(max, d));
  }
  function iArenan(o, r) {
    const d = Math.sqrt(o.x * o.x + o.z * o.z), max = ARENA_R - r;
    if (d > max && d > 0) { o.x *= max / d; o.z *= max / d; }
  }
  // En effekt för ritningen: vad, var, hur stor, och vem (deltagare d, nivå v) när det finns någon.
  function fx(k, typ, x, z, r, d, v) {
    k.fx.push({ s: k.steg, typ, x, z, r: r || 0, d: d == null ? -1 : d, v: v || 0 });
    if (k.fx.length > 48) k.fx.splice(0, k.fx.length - 48);
  }
  const levande = u => u.till !== 'dod' && u.till !== 'bort';
  const radieAv = u => 0.38 * NIVAER[u.niva].storlek;

  // ---------- ett steg ----------
  function ettSteg(k) {
    const s = k.steg, H = k.hjalte;
    H.px = H.x; H.pz = H.z;
    for (const u of k.utmanare) { u.px = u.x; u.pz = u.z; }

    // 1. Händelserna på det här steget.
    for (const h of k.handelser) {
      if (h.s < s) continue;
      if (h.s > s) break;
      if (h.t === 'u') {
        for (let i = 0; i < h.n && k.ko.length < MAX_KO; i++) k.ko.push({ k: h.k, niva: h.v });
      } else if (h.t === 'h' && H.till !== 'fall' && H.till !== 'res') {
        const fore = H.hp;
        H.hp = Math.min(k.maxHp, H.hp + h.n);
        if (H.hp > fore) fx(k, 'lak', H.x, H.z, H.hp - fore);
      }
    }

    // 2. Hjälten faller och reser sig.
    if (H.till === 'fall' && s - H.tStart >= FALL_STEG) {
      H.till = 'res'; H.tStart = s; H.hp = k.maxHp; H.slag = -1; H.slagNr = 0;
      fx(k, 'res', H.x, H.z, 0);
    } else if (H.till === 'res' && s - H.tStart >= RES_STEG) {
      H.till = 'vila'; H.tStart = s; k.fall = null; k.skada = {};
    }
    const hjalteUppe = H.till !== 'fall' && H.till !== 'res';

    // 3. Nya utmanare ur kön, en i taget, från en port i arenans kant.
    if (hjalteUppe && k.ko.length && s >= k.nastaSpawn) {
      let lev = 0;
      for (const u of k.utmanare) if (levande(u)) lev++;
      if (lev < MAX_LEVANDE) {
        const q = k.ko.shift(), N = NIVAER[q.niva];
        // Porten: en slumpad vinkel, men inte rakt bakom kameran (söder), där utmanaren skulle skymma hjälten.
        const v = Math.PI * 0.18 + slump(k) * Math.PI * 1.64 + Math.PI;
        const r = ARENA_R - 0.6 - 0.38 * N.storlek;
        const x = Math.sin(v) * r, z = Math.cos(v) * r;
        k.utmanare.push({ id: k.nastaId++, k: q.k, niva: q.niva, x, z, px: x, pz: z, vx: 0, vz: 0, rikt: vinkelTill(x, z, H.x, H.z), hp: N.hp, till: 'in', tStart: s, klar: s + Math.floor(slump(k) * 20), anfall: 0, ryckt: -1e9 });
        fx(k, 'port', x, z, N.storlek, q.k, q.niva);
        k.nastaSpawn = s + SPAWN_MELLAN;
      }
    }

    // 4. Hjälten väljer mål och slår.
    if (hjalteUppe) hjalteSteg(k);
    else { H.vx *= 0.8; H.vz *= 0.8; }

    // 5. Utmanarna. De som redan slåss behåller sin plats; lediga platser går till de närmaste.
    if (hjalteUppe) {
      const kand = k.utmanare.filter(u => levande(u) && u.till !== 'in');
      kand.sort((a, b) => (b.till === 'laddar' || b.till === 'aterhamt') - (a.till === 'laddar' || a.till === 'aterhamt')
        || (avst(a.x, a.z, H.x, H.z) - avst(b.x, b.z, H.x, H.z)) || a.id - b.id);
      for (let i = 0; i < kand.length; i++) kand[i].anfall = i < MAX_ANFALL ? 1 : 0;
    }
    for (const u of k.utmanare) utmanareSteg(k, u, hjalteUppe);
    // De döda och bortblekta försvinner när deras tid är ute.
    for (let i = k.utmanare.length - 1; i >= 0; i--) {
      const u = k.utmanare[i];
      if ((u.till === 'dod' && s - u.tStart >= DOD_STEG) || (u.till === 'bort' && s - u.tStart >= 30)) k.utmanare.splice(i, 1);
    }

    // 6. Ingen står i någon annan.
    separera(k);

    // 7. Lugnt? Ingen kvar, ingen kö, hjälten på benen och inget fall som pågår.
    const lugnt = H.till !== 'fall' && H.till !== 'res' && !k.ko.length && !k.utmanare.length;
    if (!lugnt) k.vilar = 0;
    else if (!k.vilar) k.vilar = s;

    k.steg = s + 1;
  }

  function hjalteSteg(k) {
    const H = k.hjalte, s = k.steg;
    // Knuffen från en Titan klingar av.
    if (Math.abs(H.vx) + Math.abs(H.vz) > 0.001) { H.x += H.vx * DT; H.z += H.vz * DT; H.vx *= 0.86; H.vz *= 0.86; iArenan(H, HJALTE.radie); }
    if (H.till === 'knuffad') { if (s - H.tStart < 14) return; H.till = 'vila'; H.tStart = s; }
    if (H.till === 'block') { if (s - H.tStart < BLOCK_STEG) return; H.till = 'vila'; H.tStart = s; }
    // Pågående slag: ta på rätt steg, avsluta när slaget är slut.
    if (H.till === 'slag') {
      const S = SLAG[H.slag], t = s - H.tStart;
      if (t === S.traff) slaTraff(k, S);
      if (t >= S.langd) {
        H.slagNr = (H.slagNr + 1) % SLAG.length;
        H.till = 'vila'; H.tStart = s; H.nasta = s + (H.slagNr === 0 ? HJALTE.vila + 4 : 1);
      }
      return;
    }
    // Närmaste levande utmanare som klivit in.
    let mal = null, bast = 1e9;
    for (const u of k.utmanare) {
      if (!levande(u) || u.till === 'in') continue;
      const d = avst(H.x, H.z, u.x, u.z) - radieAv(u);
      if (d < bast - 0.05 || (Math.abs(d - bast) <= 0.05 && mal && u.id < mal.id)) { bast = d; mal = u; }
    }
    H.mal = mal ? mal.id : -1;
    if (!mal) {
      // Arenan tom: tillbaka mot mitten, och fira en stund om något just besegrats.
      const d = avst(H.x, H.z, 0, 0);
      if (d > 0.3) {
        const v = vinkelTill(H.x, H.z, 0, 0);
        H.rikt = vrid(H.rikt, v, 0.18);
        H.x += Math.sin(v) * HJALTE.fart * 0.55 * DT; H.z += Math.cos(v) * HJALTE.fart * 0.55 * DT;
        if (H.till !== 'ga') { H.till = 'ga'; H.tStart = s; }
      } else {
        H.rikt = vrid(H.rikt, 0, 0.06);
        if (H.till === 'ga' || (H.till !== 'seger' && H.till !== 'vila')) { H.till = 'vila'; H.tStart = s; }
        if (H.till === 'seger' && s - H.tStart >= SEGER_STEG) { H.till = 'vila'; H.tStart = s; }
      }
      return;
    }
    const v = vinkelTill(H.x, H.z, mal.x, mal.z);
    H.rikt = vrid(H.rikt, v, 0.32);
    if (bast > HJALTE.rack - 0.1) {
      const fart = HJALTE.fart * DT, steg = Math.min(fart, bast - (HJALTE.rack - 0.25));
      H.x += Math.sin(v) * steg; H.z += Math.cos(v) * steg;
      iArenan(H, HJALTE.radie);
      if (H.till !== 'ga') { H.till = 'ga'; H.tStart = s; }
      return;
    }
    if (s >= H.nasta && Math.abs(vrid(H.rikt, v, 9) - H.rikt) < 0.5) { H.till = 'slag'; H.slag = H.slagNr; H.tStart = s; return; }
    if (H.till === 'ga') { H.till = 'vila'; H.tStart = s; }
  }

  // Slaget tar på alla framför hjälten inom räckvidden och bågen. Jabben och raken tar bara den närmaste.
  function slaTraff(k, S) {
    const H = k.hjalte;
    const traffar = [];
    for (const u of k.utmanare) {
      if (!levande(u) || u.till === 'in') continue;
      const d = avst(H.x, H.z, u.x, u.z) - radieAv(u);
      if (d > S.rack) continue;
      let dv = vinkelTill(H.x, H.z, u.x, u.z) - H.rikt;
      while (dv > Math.PI) dv -= 2 * Math.PI;
      while (dv < -Math.PI) dv += 2 * Math.PI;
      if (Math.abs(dv) > S.bage) continue;
      traffar.push([d, u]);
    }
    traffar.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id);
    const valda = S.namn === 'spark' ? traffar.slice(0, 4) : traffar.slice(0, 1);
    if (!valda.length) fx(k, 'luft', H.x + Math.sin(H.rikt) * S.rack, H.z + Math.cos(H.rikt) * S.rack, 0);
    for (const [, u] of valda) {
      u.hp -= S.skada;
      const v = vinkelTill(H.x, H.z, u.x, u.z), kraft = (S.namn === 'spark' ? 5.2 : 3.2) / NIVAER[u.niva].storlek;
      u.vx = Math.sin(v) * kraft; u.vz = Math.cos(v) * kraft;
      fx(k, S.namn === 'spark' ? 'traffStor' : 'traff', (H.x + u.x) / 2 + Math.sin(v) * 0.2, (H.z + u.z) / 2 + Math.cos(v) * 0.2, NIVAER[u.niva].storlek);
      if (u.hp <= 0) {
        u.hp = 0; u.till = 'dod'; u.tStart = k.steg;
        k.besegrade++; k.totalt++;
        if (k.besegrade > k.rekord) k.rekord = k.besegrade;
        fx(k, 'dod', u.x, u.z, NIVAER[u.niva].storlek, u.k, u.niva);
      } else if (u.till === 'laddar' && S.namn !== 'jabb' && u.niva <= 2) {
        // En Löpare eller Krigare som laddar tar emot det raka slaget och sparken: han rycker till och knuffas bakåt
        // men laddar vidare, så att hans slag går (och missar om knuffen förde honom ur räckhåll). Bara jabben, det
        // snabba slaget, bryter hans laddning. Utan det hinner en ensam utmanare aldrig slå tillbaka. Jättar och
        // Titaner avbryts som förr: deras slag går igenom garden, och att låta dem ladda vidare fällde hjälten mot
        // fyra Jättar i 38 kamper av 40 i stället för 3 — en balansändring som inte hör hemma här.
        u.ryckt = k.steg;
      } else { u.till = 'traff'; u.tStart = k.steg; }
    }
    // Sista utmanaren föll: hjälten firar.
    if (valda.length && !k.utmanare.some(u => levande(u)) && !k.ko.length) { H.till = 'seger'; H.tStart = k.steg; H.slagNr = 0; }
  }

  function utmanareSteg(k, u, hjalteUppe) {
    const H = k.hjalte, s = k.steg, N = NIVAER[u.niva], r = radieAv(u);
    // Fart från en träff klingar av.
    if (Math.abs(u.vx) + Math.abs(u.vz) > 0.001) { u.x += u.vx * DT; u.z += u.vz * DT; u.vx *= 0.84; u.vz *= 0.84; iArenan(u, r); }
    if (u.till === 'dod' || u.till === 'bort') return;
    if (!hjalteUppe) {
      // Hjälten har fallit: utmanarna firar, sedan bleknar de bort.
      if (u.till !== 'jubel') { u.till = 'jubel'; u.tStart = s; }
      else if (s - u.tStart >= JUBEL_STEG && H.till === 'fall') { u.till = 'bort'; u.tStart = s; }
      return;
    }
    if (u.till === 'jubel') { u.till = 'bort'; u.tStart = s; return; }
    if (u.till === 'in') { if (s - u.tStart >= IN_STEG && s >= u.klar) { u.till = 'ga'; u.tStart = s; } return; }
    if (u.till === 'traff') { if (s - u.tStart >= TRAFF_STEG) { u.till = 'ga'; u.tStart = s; } return; }
    const v = vinkelTill(u.x, u.z, H.x, H.z), d = avst(u.x, u.z, H.x, H.z) - HJALTE.radie - r;
    if (u.till === 'laddar') {
      u.rikt = vrid(u.rikt, v, 0.08);
      if (s - u.tStart >= N.laddning) {
        if (d <= N.rack * 1.35) {
          slaHjalten(k, u, N);
          if (N.niva === 4) fx(k, 'stot', u.x + Math.sin(u.rikt) * N.rack * 0.8, u.z + Math.cos(u.rikt) * N.rack * 0.8, N.storlek, u.k, u.niva);
        } else fx(k, 'miss', u.x + Math.sin(u.rikt) * N.rack, u.z + Math.cos(u.rikt) * N.rack, 0);
        u.till = 'aterhamt'; u.tStart = s;
      }
      return;
    }
    if (u.till === 'aterhamt') { u.rikt = vrid(u.rikt, v, 0.1); if (s - u.tStart >= N.aterhamt) { u.till = 'ga'; u.tStart = s; } return; }
    u.rikt = vrid(u.rikt, v, 0.16);
    if (!u.anfall) {
      // Väntar på sin tur: håller avstånd i en ring runt hjälten och glider sakta i sidled.
      const ring = 2.4 + r * 1.6, ut = d - ring, sida = (u.id % 2 ? 1 : -1) * 0.35;
      const fram = Math.max(-1, Math.min(1, ut)) * N.fart * 0.6;
      u.x += (Math.sin(v) * fram + Math.cos(v) * sida) * DT; u.z += (Math.cos(v) * fram - Math.sin(v) * sida) * DT;
      iArenan(u, r);
      if (u.till !== 'ga') { u.till = 'ga'; u.tStart = s; }
      return;
    }
    // Gå mot hjälten tills den är inom räckhåll, och ladda då ett slag.
    if (d > N.rack - 0.05) {
      const steg = Math.min(N.fart * DT, d - (N.rack - 0.2));
      u.x += Math.sin(v) * steg; u.z += Math.cos(v) * steg;
      iArenan(u, r);
      if (u.till !== 'ga') { u.till = 'ga'; u.tStart = s; }
    } else { u.till = 'laddar'; u.tStart = s; }
  }

  function slaHjalten(k, u, N) {
    const H = k.hjalte;
    if (H.till === 'fall' || H.till === 'res') return;
    // Garden: står hjälten vänd mot anfallaren med garden uppe tar armarna en Löpares eller en Krigares slag. En Jätte och en Titan slår igenom garden.
    const v0 = vinkelTill(H.x, H.z, u.x, u.z);
    let dv = v0 - H.rikt;
    while (dv > Math.PI) dv -= 2 * Math.PI;
    while (dv < -Math.PI) dv += 2 * Math.PI;
    // Garden är uppe i vakt, på väg fram och i slutet av ett slag när handen redan dragits tillbaka.
    const garde = H.till === 'vila' || H.till === 'block' || H.till === 'ga'
      || (H.till === 'slag' && k.steg - H.tStart >= SLAG[H.slag].traff + 4);
    if (N.niva <= 2 && garde && Math.abs(dv) <= BLOCK_BAGE) {
      H.till = 'block'; H.tStart = k.steg;
      fx(k, 'block', H.x + Math.sin(v0) * 0.3, H.z + Math.cos(v0) * 0.3, N.storlek, u.k, u.niva);
      return;
    }
    H.hp = Math.max(0, H.hp - N.skada);
    H.traffad = k.steg;
    k.skada[u.k] = (k.skada[u.k] || 0) + N.skada;
    const v = vinkelTill(u.x, u.z, H.x, H.z);
    fx(k, 'hjalteTraff', H.x - Math.sin(v) * 0.25, H.z - Math.cos(v) * 0.25, N.storlek, u.k, u.niva);
    if (N.niva === 4) { H.vx = Math.sin(v) * 6; H.vz = Math.cos(v) * 6; if (H.hp > 0) { H.till = 'knuffad'; H.tStart = k.steg; H.slag = -1; } }
    if (H.hp > 0) return;
    // Hjälten faller. Den som gav sista slaget vinner omgången.
    H.till = 'fall'; H.tStart = k.steg; H.slag = -1; H.rikt = vinkelTill(H.x, H.z, u.x, u.z);
    const topp = Object.keys(k.skada).map(n => [Number(n), k.skada[n]]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3);
    k.fall = { steg: k.steg, segrare: u.k, niva: u.niva, besegrade: k.besegrade, omgang: k.omgang, topp };
    k.fallna.push(Object.assign({}, k.fall, { topp: topp.map(x => x.slice()) }));
    if (k.fallna.length > 20) k.fallna.shift();
    k.omgang++; k.besegrade = 0;
    k.ko.length = 0;   // omgången är avgjord; det som köade gäller den
    fx(k, 'fall', H.x, H.z, 0, u.k, u.niva);
  }

  // Ingen står i någon annan: par som överlappar skjuts isär lika mycket (hjälten väger mer).
  function separera(k) {
    const H = k.hjalte, alla = [];
    for (const u of k.utmanare) if (u.till !== 'dod' && u.till !== 'bort') alla.push(u);
    for (let i = 0; i < alla.length; i++) {
      const a = alla[i], ra = radieAv(a);
      for (let j = i + 1; j < alla.length; j++) {
        const b = alla[j], rb = radieAv(b), d = avst(a.x, a.z, b.x, b.z), min = ra + rb;
        if (d >= min) continue;
        const nx = d > 1e-6 ? (b.x - a.x) / d : 1, nz = d > 1e-6 ? (b.z - a.z) / d : 0, ut = (min - d) / 2;
        a.x -= nx * ut; a.z -= nz * ut; b.x += nx * ut; b.z += nz * ut;
      }
      if (H.till !== 'fall') {
        const d = avst(a.x, a.z, H.x, H.z), min = ra + HJALTE.radie;
        if (d < min) {
          const nx = d > 1e-6 ? (a.x - H.x) / d : 1, nz = d > 1e-6 ? (a.z - H.z) / d : 0, ut = min - d;
          a.x += nx * ut * 0.8; a.z += nz * ut * 0.8; H.x -= nx * ut * 0.2; H.z -= nz * ut * 0.2;
        }
      }
      iArenan(a, ra);
    }
    iArenan(H, HJALTE.radie);
  }

  function stega(k, till) {
    const mal = Math.floor(Number(till) || 0);
    while (k.steg < mal) {
      ettSteg(k);
      if (k.steg % SPARA_VAR === 0) {
        k.sparpunkter.push(klona(k));
        // Den första (kampens början) står kvar; av de andra sparas de senaste.
        if (k.sparpunkter.length > MAX_SPARPUNKTER) k.sparpunkter.splice(1, 1);
      }
    }
    return k;
  }
  const vilarSedan = k => k.vilar || null;
  const stegFor = (start, at) => Math.max(0, Math.floor((at - start) / STEG_MS)) + LATENS_STEG;

  const api = Object.freeze({
    HZ, DT, STEG_MS, LATENS_STEG, ARENA_R, MAX_LEVANDE, MAX_KO, MAX_PER_HANDELSE, IN_STEG, DOD_STEG, TRAFF_STEG, FALL_STEG,
    RES_STEG, BLOCK_STEG, BLOCK_BAGE, JUBEL_STEG, SEGER_STEG, VILA_STEG, MAX_ANFALL, NIVAER, GRANSER, HJALTE, SLAG,
    fro, nivaFor, skapaKamp, laggTill, stega, klona, vilarSedan, stegFor, radieAv,
  });
  root.VyraArenanModell = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
