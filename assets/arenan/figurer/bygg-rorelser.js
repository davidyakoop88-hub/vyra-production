'use strict';
// Bygger hjältens jabb och raka slag i Arenan ur riktiga rörelseinspelningar (CMU Graphics Lab Motion Capture Database,
// BVH-konverteringen av Bruce Hahne; fri för forskning och kommersiellt bruk, se KALLA.md).
//
//   node assets/arenan/figurer/bygg-rorelser.js <mapp med BVH-filerna> [--skriv]
//
// Varje inspelning läses med framåtkinematik, vrids så att slagets riktning i kontaktögonblicket blir dockans +z, och
// översätts till dockans vinklar (arenan.js, POSE0): höftens vridning (vr), bålens lutning/vridning/sidböj, axlarnas
// och höfternas två vinklar och armbågarnas och knänas böjning. Tiden sträcks om bitvis så att inspelningens
// kontaktögonblick hamnar exakt på modellens träffsteg (arenan-modell.js, SLAG[].traff) och rörelsens slut på slagets
// längd. Resultatet är 60 bilder per sekund i spelets tid och skrivs med --skriv in mellan markörerna i arenan.js.
const fs = require('fs'), path = require('path');
const MAPP = process.argv[2];
if (!MAPP) { console.error('Ange mappen med BVH-filerna.'); process.exit(1); }
const M = require(path.join(__dirname, '..', '..', '..', 'arenan-modell.js'));

// Vilka ögonblick som används: fil, kontakt (sekunder i klippet), och hur långt före och efter kontakten rörelsen tas.
// Valda efter kontaktark av alla slag i klippen, klassade efter vilken fot som står fram (dockan står i vänstergard).
// Jabben: vänster hand med vänster fot fram, armen helt sträckt och fötterna kvar på golvet. Försökspersonen slår ett
// rakt slag strax före och strax efter, så ansatsen och återgången tas korta och bakre armen (`vakt`) hålls i dockans
// gard vid hakan, som i en lärobokens jabb. (Den ensamma jabben vid 24,3 s når bara fram med böjd armbåge.)
// Det raka slaget: höger hand ur samma gard, där bålen lutar in i slaget. Sparken är kvar handgjord i arenan.js:
// klippens sparkar (74_03/04, 111_19, 113_13) är framsparkar och fotbollssparkar där foten går rakt fram, ingen
// rundspark där den sveper in från sidan.
const VAL = {
  jabb: { fil: '14_01.bvh', kontakt: 41.22, fore: 0.13, efter: 0.12, vakt: ['sRx', 'sRz', 'eR'] },
  rak: { fil: '14_01.bvh', kontakt: 27.7, fore: 0.2, efter: 0.4 },
};
// Loopar: ett stycke ur ett klipp som spelas om och om igen. Vakten: försökspersonen i vänstergard mellan två slag,
// händerna vid ansiktet och fötterna som studsar och flyttar sig lite (hitta-vakt: inget slag, ingen utsträckt hand,
// vänster fot fram, minst förflyttning). Riktningen mot motståndaren tas från det raka slaget strax före, i samma
// klipp. De sista `sloj` sekunderna tonas över i början så att loopen saknar skarv.
const LOOPAR = {
  vakt: { fil: '14_01.bvh', fran: 28.15, till: 29.17, rikt: { kontakt: 27.7, hand: 'RightHand' }, sloj: 0.25 },
  // Fler vakter, ur andra stycken där samma boxare (14_01) och en annan (13_17) står i vänstergard mellan slagen. En
  // enda kort vakt som alla figurer spelade i samma takt fick en grupp utmanare att stå som kloner; arenan.js låter
  // varje figur blanda två av dem i sin egen takt. Riktningen tas från närmaste slag i samma klipp.
  vakt2: { fil: '14_01.bvh', sok: [35.47, 35.95], per: [0.9, 1.08], rikt: { kontakt: 35.33, hand: 'RightHand' }, sloj: 0.2 },
  vakt3: { fil: '14_01.bvh', sok: [44.87, 45.3], per: [0.9, 1.1], rikt: { kontakt: 44.5, hand: 'LeftHand' }, sloj: 0.2 },
  vakt4: { fil: '13_17.bvh', sok: [25.13, 25.55], per: [0.9, 1.1], rikt: { kontakt: 28.07, hand: 'RightHand' }, sloj: 0.2 },
  // (141_20 "Waiting" prövades för att stå still men är ett otåligt väntande: händer i sidan, armar i kors, en blick
  // på klockan. Upprepat var tredje sekund blev det mekaniskt, så viloläget är kvar handgjort i arenan.js.)
  // Gång, jogg och löpning: en hel cykel (två steg) ur den jämnaste delen av klippet, spelad på stället.
  ga: { fil: '82_11.bvh', sok: [2.0, 3.2], per: [0.85, 1.25], rikt: 'gang', sloj: 0.06 },
  jogg: { fil: '16_35.bvh', sok: [0.08, 0.3], per: [0.6, 0.85], rikt: 'gang', sloj: 0.05 },
  spring: { fil: '09_01.bvh', sok: [0.1, 0.4], per: [0.55, 0.75], rikt: 'gang', sloj: 0.05 },
};
// Klipp i inspelningens egen takt, med markerade ögonblick som spelet sträcker tiden mellan. Jättens och Titanens
// hugg: en vedhuggare (79_01 "chopping wood") som lyfter yxan med båda händerna över huvudet och hugger ner. `topp` är
// där händerna är högst (laddningens slut), `kontakt` där hugget når ner.
const KLIPP = {
  hugg: { fil: '79_01.bvh', fran: 0.45, till: 1.5, topp: 0.9, kontakt: 1.08, rikt: 'fram' },
  // Fallet: fötterna sveps undan och kroppen faller rakt bakåt på rygg (90_18 "RugPullFall"), och ligger sedan still.
  // Att resa sig: från rygg via sittande och huk upp till stående (140_08), med början där fallet slutade.
  fall: { fil: '90_18.bvh', fran: 0.55, till: 2.2, kropp: true },
  res: { fil: '140_08.bvh', fran: 1.4, till: 5.6, kropp: true, foljer: 'fall' },
};
const HZ_UT = 60;
const KROPP_NYCKLAR = ['rx', 'rz', 'lx', 'ly', 'lz'];
const NYCKLAR = ['hy', 'vr', 'lean', 'tw', 'sz', 'hd', 'sLx', 'sLz', 'eL', 'sRx', 'sRz', 'eR', 'hLx', 'hLz', 'kL', 'hRx', 'hRz', 'kR'];

// ---------------------------------------------------------------- BVH
function lasBvh(fil) {
  const txt = fs.readFileSync(fil, 'utf8');
  const [hier, mot] = txt.split(/\r?\nMOTION\s*\r?\n/);
  const leder = [], stack = [];
  let sista = null, kanaler = 0;
  for (const rad of hier.split(/\r?\n/)) {
    const d = rad.trim().split(/\s+/);
    if (d[0] === 'ROOT' || d[0] === 'JOINT') { sista = { namn: d[1], foralder: stack.length ? stack[stack.length - 1] : -1, offset: [0, 0, 0], kanaler: [], start: 0 }; leder.push(sista); }
    else if (d[0] === 'End') { sista = { namn: leder[stack[stack.length - 1]].namn + '_slut', foralder: stack[stack.length - 1], offset: [0, 0, 0], kanaler: [], start: 0 }; leder.push(sista); }
    else if (d[0] === '{') stack.push(leder.length - 1);
    else if (d[0] === '}') stack.pop();
    else if (d[0] === 'OFFSET') sista.offset = d.slice(1, 4).map(Number);
    else if (d[0] === 'CHANNELS') { sista.kanaler = d.slice(2); sista.start = kanaler; kanaler += sista.kanaler.length; }
  }
  const rader = mot.split(/\r?\n/), antal = +rader[0].split(':')[1], dt = +rader[1].split(':')[1], rutor = [];
  for (let i = 2; i < rader.length && rutor.length < antal; i++) { const r = rader[i].trim(); if (r) rutor.push(r.split(/\s+/).map(Number)); }
  return { leder, rutor, dt, index: Object.fromEntries(leder.map((l, i) => [l.namn, i])) };
}

// ---------------------------------------------------------------- 3×3-matriser (radvis) och vektorer
const mul = (a, b) => { const c = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return c; };
const transp = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const Rx = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const Ry = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const Rz = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const euler = (x, y, z) => mul(mul(Rx(x), Ry(y)), Rz(z));   // three.js, ordningen 'XYZ'
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const korsa = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function fk(b, f) {
  const r = b.rutor[f], pos = [], R = [];
  b.leder.forEach((l, i) => {
    let m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; const t = l.offset.slice();
    l.kanaler.forEach((k, j) => {
      const v = r[l.start + j];
      if (k.endsWith('position')) t['XYZ'.indexOf(k[0])] += v;
      else m = mul(m, (k[0] === 'X' ? Rx : k[0] === 'Y' ? Ry : Rz)(v * Math.PI / 180));
    });
    if (l.foralder < 0) { pos[i] = t; R[i] = m; }
    else { const p = l.foralder, o = app(R[p], t); pos[i] = [pos[p][0] + o[0], pos[p][1] + o[1], pos[p][2] + o[2]]; R[i] = mul(R[p], m); }
  });
  const ut = {}; for (const [n, i] of Object.entries(b.index)) ut[n] = pos[i];
  Object.defineProperty(ut, 'hoftR', { value: R[b.index.Hips] });   // höftledens vridning i världen (inte enumerable)
  return ut;
}

// En kropps ram ur tre punkter: x åt vänster (ur `vanster`-vektorn), y upp, z framåt; som rotationsmatris (kolumner).
const ram = (vanster, upp) => { const y = norm(upp), z = norm(korsa(vanster, y)), x = korsa(y, z); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };

// Bålens tre vinklar ur den relativa vridningen bröst-mot-höft (dockan delar dem mellan rygg och bröst): minsta kvadrat
// med numerisk Jacobian, startat i förra bildrutans svar så att lösningen följer rörelsen utan hopp.
function bal(Rrel, start) {
  const modell = p => mul(euler(p[0] * 0.55, p[1] * 0.5, p[2]), euler(p[0] * 0.45, p[1] * 0.5, 0));
  const res = p => { const m = modell(p); return m.map((v, i) => v - Rrel[i]); };
  let p = start.slice();
  for (let it = 0; it < 30; it++) {
    const r0 = res(p), J = [];
    for (let k = 0; k < 3; k++) { const q = p.slice(); q[k] += 1e-5; const r1 = res(q); J.push(r1.map((v, i) => (v - r0[i]) / 1e-5)); }
    // (JᵀJ + λI) δ = −Jᵀr
    const A = [0, 1, 2].map(a => [0, 1, 2].map(c => J[a].reduce((s, v, i) => s + v * J[c][i], 0) + (a === c ? 1e-6 : 0)));
    const g = [0, 1, 2].map(a => -J[a].reduce((s, v, i) => s + v * r0[i], 0));
    const det = A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
    if (Math.abs(det) < 1e-12) break;
    const los = k => { const B = A.map((rad, i) => rad.map((v, j) => (j === k ? g[i] : v))); return (B[0][0] * (B[1][1] * B[2][2] - B[1][2] * B[2][1]) - B[0][1] * (B[1][0] * B[2][2] - B[1][2] * B[2][0]) + B[0][2] * (B[1][0] * B[2][1] - B[1][1] * B[2][0])) / det; };
    const d = [los(0), los(1), los(2)];
    p = p.map((v, i) => v + d[i]);
    if (Math.hypot(...d) < 1e-7) break;
  }
  return p;
}

// En lems riktning i förälderns ram → dockans två vinklar (x framåt/bakåt, z ut från kroppen). Vilolemmen pekar ner.
const lem = d => ({ z: Math.asin(Math.max(-1, Math.min(1, d[0]))), x: Math.atan2(-d[2], -d[1]) });
const bojning = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b)))));

// Skalan från inspelningen till dockan: hela benets längd (lår + smalben) mot dockans 0,89. Med bara låret som mått
// blev benen i 82_11 och 16_35 längre än dockans (smalbenet är 7–11 % längre än låret där, 2 % på dockan), benet nådde
// inte fram i steget, foten drogs in och gled framåt under kroppen. Måttet tas ur klippets första ruta.
const SKALA = b => b.__skala || (b.__skala = (p => 0.89 / (Math.hypot(...sub(p.LeftUpLeg, p.LeftLeg)) + Math.hypot(...sub(p.LeftLeg, p.LeftFoot))))(fk(b, 0)));

// Tvåleds-IK för dockans ben: höftledens vinklar (x, z i euler(x, 0, z)) och knäts böjning k så att foten hamnar i d
// (från höftleden, i höftens ram). Knät böjer smalbenet bakåt kring lårets egen tväraxel, så foten ligger i lårets ram
// på [0, -(a + b cos k), -b sin k]; den riktningen vrids sedan på d, först kring z och sedan kring x.
function benIK(d) {
  const a = 0.44, bb = 0.45, L = Math.max(0.05, Math.min(a + bb - 1e-4, Math.hypot(...d)));
  const k = Math.acos(Math.max(-1, Math.min(1, (L * L - a * a - bb * bb) / (2 * a * bb))));
  const dn = norm(d), fy = -(a + bb * Math.cos(k)) / L, fz = -bb * Math.sin(k) / L;
  // Sidvinkeln: sin z = dn_x / -fy (Rz vrider benet åt sidan innan Rx vrider det framåt). Med knät djupt böjt (huk,
  // knästående) blir -fy litet och kvoten kan passera 1; där stannar vinkeln på ±90° i stället för att slå om.
  const z = Math.asin(Math.max(-1, Math.min(1, dn[0] / -fy)));
  const gy = fy * Math.cos(z), gz = fz;
  let x = Math.atan2(dn[2], dn[1]) - Math.atan2(gz, gy);
  while (x > Math.PI) x -= 2 * Math.PI; while (x <= -Math.PI) x += 2 * Math.PI;
  return { x, z, k };
}

// Dockans ben (arenan.js, figur): lår 0,44, smalben 0,45, lårets fäste 0,02 under höften.
function fotHojd(p, sida) {
  const R = mul(mul(Ry(p.vr), euler(p[sida + 'x'], 0, p[sida + 'z'])), Rx(p[sida === 'hL' ? 'kL' : 'kR']));
  const lar = app(mul(Ry(p.vr), euler(p[sida + 'x'], 0, p[sida + 'z'])), [0, -0.44, 0]), sma = app(R, [0, -0.45, 0]);
  return -0.02 + lar[1] + sma[1];
}

function bygg(namn, val) {
  const b = lasBvh(path.join(MAPP, val.fil)), I = b.index;
  const fK = Math.round(val.kontakt / b.dt);
  // Finjustera kontakten till den bildruta där handen är längst ut framför bröstet, inom ±0,1 s.
  const lemNamn = namn === 'jabb' ? 'LeftHand' : 'RightHand';
  let bast = fK, bastV = -1e9;
  for (let f = fK - Math.round(0.1 / b.dt); f <= fK + Math.round(0.1 / b.dt); f++) {
    const p = fk(b, f), hl = sub(p.LeftUpLeg, p.RightUpLeg), fram = norm([-hl[2], 0, hl[0]]);
    const v = dot(sub(p[lemNamn], p.Spine1), fram);
    if (v > bastV) { bastV = v; bast = f; }
  }
  // Slagets riktning: från bröstet mot handen i kontakten, i golvplanet. Det blir dockans +z.
  const pk = fk(b, bast), fran = pk.Spine1;
  const rikt = norm([pk[lemNamn][0] - fran[0], 0, pk[lemNamn][2] - fran[2]]);
  const vanster = [rikt[2], 0, -rikt[0]];
  const tillDocka = v => [dot(v, vanster), v[1], dot(v, rikt)];

  const SL = M.SLAG.find(s => s.namn === namn), tr = SL.traff / M.HZ, sl = SL.langd / M.HZ;
  const antal = Math.round(sl * HZ_UT) + 1, ut = [];
  let forra = null;
  for (let i = 0; i < antal; i++) {
    const t = i / HZ_UT;
    const tm = t <= tr ? -val.fore + val.fore * (t / tr) : val.efter * ((t - tr) / (sl - tr));
    const p = dockpose(b, bast * b.dt + tm, tillDocka, forra);
    forra = p;
    ut.push(NYCKLAR.map(n => +p[n].toFixed(3)));
  }
  return { traff: Math.round(tr * HZ_UT), rutor: ut, vakt: val.vakt || [], kalla: `${val.fil} ${(bast * b.dt).toFixed(2)} s` };
}

// Fothöjden i dockans vakt, så att den lägsta foten står där vaktens gör.
const VAKT_FOT = (() => { const p = { vr: 0, hLx: -0.32, hLz: 0.1, kL: 0.5, hRx: 0.22, hRz: -0.1, kR: 0.42 }; return 0.9 + Math.min(fotHojd(p, 'hL'), fotHojd(p, 'hR')); })();

// En bildruta (tiden fx i klippet, sekunder) som dockans vinklar. `tillDocka` vrider klippets världsram till dockans,
// `forra` är förra rutans svar (för kontinuitet i vinklar och bålens lösning).
function dockpose(b, fx, tillDocka, forra, kropp, golv) {
  {
    const f0 = Math.max(0, Math.min(b.rutor.length - 2, Math.floor(fx / b.dt))), a = fx / b.dt - f0;
    const pa = fk(b, f0), pb = fk(b, f0 + 1), P = {};
    for (const n of Object.keys(pa)) P[n] = tillDocka(pa[n].map((v, k) => v + (pb[n][k] - v) * a));
    const p = {};
    // Höften: vridningen kring höjdaxeln ur höftlinjen.
    const hl = sub(P.LeftUpLeg, P.RightUpLeg);
    let Rh;
    if (kropp) {
      // Hela kroppen tippar (fall, resa sig): bäckenets ram ur höftlinjen och ryggens början, delad i höjdaxelns
      // vridning, sidlutning och framåtlutning, M = Ry(vr) · Rz(rz) · Rx(rx). Den ordningen klarar en kropp som ligger
      // plant på rygg eller mage (rx = ±90°); den låser sig först i ren sidoläge.
      // Bäckenets ram tas ur höftledens egen vridning, inte ur riktningen mot ryggen: den riktningen följer också
      // ländryggens böjning (i 140_08 lutar den 37° hos en som står rak).
      const Rw = (a < 0.5 ? pa : pb).hoftR, kol = [0, 1, 2].map(j => tillDocka([Rw[j], Rw[3 + j], Rw[6 + j]]));
      const Mp = [kol[0][0], kol[1][0], kol[2][0], kol[0][1], kol[1][1], kol[2][1], kol[0][2], kol[1][2], kol[2][2]];
      p.rz = Math.asin(Math.max(-1, Math.min(1, Mp[3]))); p.rx = Math.atan2(-Mp[5], Mp[4]); p.vr = Math.atan2(-Mp[6], Mp[0]);
      if (forra) for (const n of ['vr', 'rx']) { while (p[n] - forra[n] > Math.PI) p[n] -= 2 * Math.PI; while (p[n] - forra[n] < -Math.PI) p[n] += 2 * Math.PI; }
      Rh = mul(mul(Ry(p.vr), Rz(p.rz)), Rx(p.rx));
    } else {
      p.vr = Math.atan2(-hl[2], hl[0]);
      if (forra) { while (p.vr - forra.vr > Math.PI) p.vr -= 2 * Math.PI; while (p.vr - forra.vr < -Math.PI) p.vr += 2 * Math.PI; }
      Rh = Ry(p.vr);
    }
    // Bröstet: axellinjen och ryggens riktning, relativt höftens vridning.
    const Rb = ram(sub(P.LeftArm, P.RightArm), sub(P.Neck, P.Spine));
    const [lean, tw, sz] = bal(mul(transp(Rh), Rb), forra ? [forra.lean, forra.tw, forra.sz] : [0.1, 0, 0]);
    Object.assign(p, { lean, tw, sz });
    const Rd = mul(mul(Rh, euler(lean * 0.55, tw * 0.5, sz)), euler(lean * 0.45, tw * 0.5, 0)), iRd = transp(Rd);
    // Huvudet: nacken lutas så att huvudets uppåtriktning i bröstets ram följer inspelningen.
    const hu = app(iRd, sub(P.Head, P.Neck1));
    p.hd = Math.atan2(hu[2], hu[1]) + 0.6 * lean;
    // Armarna i bröstets ram, benen i höftens.
    for (const [s, ax, ab, ha] of [['L', 'LeftArm', 'LeftForeArm', 'LeftHand'], ['R', 'RightArm', 'RightForeArm', 'RightHand']]) {
      const o = sub(P[ab], P[ax]), u = sub(P[ha], P[ab]), v = lem(norm(app(iRd, o)));
      p['s' + s + 'x'] = v.x; p['s' + s + 'z'] = v.z; p['e' + s] = -bojning(o, u);
    }
    // Benen: foten där inspelningens fot står, räknat med dockans benlängder (lår 0,44, smalben 0,45) och knät som bara
    // böjs framåt. Att i stället kopiera lårets och smalbenets riktningar gav fel när inspelningen har ett översträckt
    // knä (vedhuggaren i 79_01 står med knäna bakom höftleden): dockan böjde knät framåt lika mycket och foten hamnade
    // långt bakom kroppen.
    const skala = SKALA(b);
    for (const [s, h, fo] of [['L', 'LeftUpLeg', 'LeftFoot'], ['R', 'RightUpLeg', 'RightFoot']]) {
      const v = benIK(app(transp(Rh), sub(P[fo], P[h])).map(x => x * skala));
      p['h' + s + 'x'] = v.x; p['h' + s + 'z'] = v.z; p['k' + s] = v.k;
    }
    if (forra) for (const n of ['sLx', 'sRx', 'hLx', 'hRx']) { while (p[n] - forra[n] > Math.PI) p[n] -= 2 * Math.PI; while (p[n] - forra[n] < -Math.PI) p[n] += 2 * Math.PI; }
    if (kropp) {
      // Kroppens läge: höften fast på 0,95 i en led som tippar och flyttas (lx, ly, lz, i figurens vridna ram). Höften
      // läggs där inspelningens höft är i golvplanet; höjden så att dockans lägsta fotled ligger så högt som
      // inspelningens (fotlederna står på golvet både stående och liggande, och lyfter i ett fall).
      p.hy = 0.95;
      const Rl = mul(Rz(p.rz), Rx(p.rx)), loc = app(transp(Ry(p.vr)), [(P.Hips[0] - kropp.bas[0]) * skala, 0, (P.Hips[2] - kropp.bas[2]) * skala]);
      const h0 = app(Rl, [0, p.hy, 0]);
      p.lx = loc[0] - h0[0]; p.lz = loc[2] - h0[2];
      const led = (sid, s) => app(Rl, [s * 0.092, p.hy - 0.02, 0].map((v, i) => v + app(euler(p['h' + sid + 'x'], 0, p['h' + sid + 'z']), [0, -0.44, 0].map((w, j) => w + app(Rx(p['k' + sid]), [0, -0.45, 0])[j]))[i]))[1];
      const dock = Math.min(led('L', 1), led('R', -1)), insp = (Math.min(P.LeftFoot[1], P.RightFoot[1]) - kropp.golv) * skala + VAKT_FOT;
      p.ly = insp - dock;
      return p;
    }
    // Höjden: den lägsta foten där vaktens fot står. I gång och löpning (`golv`: inspelningens lägsta fotled i hela
    // cykeln) står den lägsta foten där inspelningens står: lyft i löpningens svävfas. Annars släpades foten som svingar
    // fram längs golvet tills den andra tog i, och gled med kroppens hela fart.
    p.hy = VAKT_FOT - Math.min(fotHojd(p, 'hL'), fotHojd(p, 'hR')) + (golv == null ? 0 : (Math.min(P.LeftFoot[1], P.RightFoot[1]) - golv) * skala);
    return p;
  }
}

// Riktningen från bröstet mot handen i ett slags kontakt (finjusterad till rutan där handen är längst ut), i golvplanet.
function slagRiktning(b, kontakt, hand) {
  const fK = Math.round(kontakt / b.dt);
  let bast = fK, bastV = -1e9;
  for (let f = fK - Math.round(0.1 / b.dt); f <= fK + Math.round(0.1 / b.dt); f++) {
    const p = fk(b, f), hl = sub(p.LeftUpLeg, p.RightUpLeg), fram = norm([-hl[2], 0, hl[0]]);
    const v = dot(sub(p[hand], p.Spine1), fram);
    if (v > bastV) { bastV = v; bast = f; }
  }
  const pk = fk(b, bast);
  return norm([pk[hand][0] - pk.Spine1[0], 0, pk[hand][2] - pk.Spine1[2]]);
}

// Klippets riktning för en loop: `slag` = från bröstet mot handen i ett slags kontakt (vakten, mot motståndaren);
// `gang` = höftens färdriktning över stycket (gång och löpning); `fram` = rakt fram ur höftlinjen i medel (stå).
function loopRiktning(b, val, fran, till) {
  if (val.rikt.kontakt != null) return slagRiktning(b, val.rikt.kontakt, val.rikt.hand);
  const a = fk(b, Math.round(fran / b.dt)), c = fk(b, Math.round(till / b.dt));
  if (val.rikt === 'gang') return norm([c.Hips[0] - a.Hips[0], 0, c.Hips[2] - a.Hips[2]]);
  let sx = 0, sz = 0;
  for (let t = fran; t <= till; t += 0.05) { const p = fk(b, Math.round(t / b.dt)), hl = sub(p.LeftUpLeg, p.RightUpLeg), f = norm([-hl[2], 0, hl[0]]); sx += f[0]; sz += f[2]; }
  return norm([sx, 0, sz]);
}

// Det stycke inom `sok` (sekunder) med en längd inom `per` vars slut liknar början mest, räknat på dockans vinklar och
// deras hastighet: en hel gångcykel, eller ett vänteläge som kommer tillbaka dit det började.
function sokLoop(b, val) {
  const [a0, a1] = val.sok, [pmin, pmax] = val.per;
  const rikt = loopRiktning(b, val, a0, a1 + pmax), vanster = [rikt[2], 0, -rikt[0]];
  const tillDocka = v => [dot(v, vanster), v[1], dot(v, rikt)];
  const P = []; let forra = null;
  for (let t = a0; t <= a1 + pmax + 0.02; t += 1 / HZ_UT) { forra = dockpose(b, t, tillDocka, forra); P.push(NYCKLAR.map(n => forra[n])); }
  const skill = (x, y) => x.reduce((s, v, k) => s + (v - y[k]) ** 2, 0);
  let bast = null;
  for (let i = 0; i + 1 < Math.round((a1 - a0) * HZ_UT); i++)
    for (let n = Math.round(pmin * HZ_UT); n <= Math.round(pmax * HZ_UT) && i + n + 1 < P.length; n++) {
      const k = skill(P[i], P[i + n]) + 4 * skill(P[i + 1].map((v, j) => v - P[i][j]), P[i + n + 1].map((v, j) => v - P[i + n][j]));
      if (!bast || k < bast.k) bast = { k, fran: a0 + i / HZ_UT, lang: n / HZ_UT };
    }
  return bast;
}

function byggLoop(namn, val) {
  const b = lasBvh(path.join(MAPP, val.fil));
  let fran = val.fran, D = val.till - val.fran - val.sloj, skarv = null;
  if (val.sok) { const s = sokLoop(b, val); fran = s.fran; D = s.lang; skarv = s.k; }
  const lang = D + val.sloj, antal = Math.round(D * HZ_UT);
  const rikt = loopRiktning(b, val, fran, fran + D), vanster = [rikt[2], 0, -rikt[0]];
  const tillDocka = v => [dot(v, vanster), v[1], dot(v, rikt)];
  const klipp = [];
  let forra = null, golv = null;
  if (val.rikt === 'gang') { golv = Infinity; for (let f = Math.floor(fran / b.dt); f <= Math.ceil((fran + lang) / b.dt); f++) { const q = fk(b, f); golv = Math.min(golv, q.LeftFoot[1], q.RightFoot[1]); } }
  for (let i = 0; i <= Math.round(lang * HZ_UT); i++) { forra = dockpose(b, fran + i / HZ_UT, tillDocka, forra, null, golv); klipp.push(forra); }
  const ut = [];
  for (let i = 0; i < antal; i++) {
    const t = i / HZ_UT, j = Math.min(klipp.length - 1, i + antal);
    // Övertoning: i början blandas slutet av stycket in, så att sista rutan följs sömlöst av första.
    const w = t < val.sloj ? (x => x * x * (3 - 2 * x))(t / val.sloj) : 1;
    ut.push(NYCKLAR.map(n => +(klipp[j][n] + (klipp[i][n] - klipp[j][n]) * w).toFixed(3)));
  }
  // Gångcyklerna börjar alla i samma ögonblick av steget, när vänster lår är längst fram (strax före hälisättningen),
  // så att spelet kan blanda gång, jogg och löpning i samma fas utan att benen hamnar ur takt.
  if (val.rikt === 'gang') { const k = NYCKLAR.indexOf('hLx'); let m = 0; ut.forEach((r, i) => { if (r[k] < ut[m][k]) m = i; }); ut.push(...ut.splice(0, m)); }
  // Farten i dockans skala (m/s): höftens väg genom stycket, med klippets ben omräknat till dockans 0,89 m.
  const a = fk(b, Math.round(fran / b.dt)), c = fk(b, Math.round((fran + D) / b.dt));
  const fart = +(Math.hypot(c.Hips[0] - a.Hips[0], c.Hips[2] - a.Hips[2]) * SKALA(b) / D).toFixed(3);
  return { loop: true, fart, rutor: ut, vakt: [], skarv, kalla: `${val.fil} ${fran.toFixed(2)}–${(fran + D).toFixed(2)} s` };
}

// Ett klipp i realtid, riktat som en loop (`rikt`), med sina markerade ögonblick som rutnummer.
function byggKlipp(namn, val, klar) {
  const b = lasBvh(path.join(MAPP, val.fil));
  const rikt = val.kropp ? (p => { const hl = sub(p.LeftUpLeg, p.RightUpLeg); return norm([-hl[2], 0, hl[0]]); })(fk(b, Math.round(val.fran / b.dt))) : loopRiktning(b, val, val.fran, val.till);
  const vanster = [rikt[2], 0, -rikt[0]];
  const tillDocka = v => [dot(v, vanster), v[1], dot(v, rikt)];
  let kropp = null;
  if (val.kropp) {
    // Utgångsläget: höften i första rutan, och golvet där fotlederna står lägst i stycket.
    const f0 = Math.round(val.fran / b.dt), f1 = Math.round(val.till / b.dt), h = tillDocka(fk(b, f0).Hips);
    let golv = 1e9; for (let f = f0; f <= f1; f++) { const q = fk(b, f); golv = Math.min(golv, q.LeftFoot[1], q.RightFoot[1]); }
    kropp = { bas: [h[0], 0, h[2]], golv };
  }
  const poser = []; let forra = null;
  for (let i = 0; i <= Math.round((val.till - val.fran) * HZ_UT); i++) { forra = dockpose(b, val.fran + i / HZ_UT, tillDocka, forra, kropp); poser.push(forra); }
  const nycklar = val.kropp ? NYCKLAR.concat(KROPP_NYCKLAR) : NYCKLAR;
  if (val.foljer) folj(poser, klar[val.foljer].sista);
  const ruta = t => Math.round((t - val.fran) * HZ_UT);
  const r = { rutor: poser.map(q => nycklar.map(n => +q[n].toFixed(3))), vakt: [], kalla: `${val.fil} ${val.fran.toFixed(2)}–${val.till.toFixed(2)} s`, sista: poser[poser.length - 1] };
  if (val.kropp) r.nycklar = nycklar;
  if (val.topp != null) Object.assign(r, { topp: ruta(val.topp), kontakt: ruta(val.kontakt) });
  return r;
}

// Kroppens världsläge i golvplanet: höften (i figurens ram före höftens vridning).
const hoftVarld = q => { const h = app(mul(Rz(q.rz), Rx(q.rx)), [0, q.hy, 0]); return app(Ry(q.vr), [q.lx + h[0], 0, q.lz + h[2]]); };
// Ett klipp som fortsätter ett annat (att resa sig efter fallet): vrids och flyttas så att första rutan ligger där det
// förra slutade, och glider sedan under uppresningen tillbaka till figurens plats (höften över origo, ingen vridning),
// så att den står där spelet har den när klippet är slut.
function folj(poser, slut) {
  const n = poser.length - 1, dv = slut.vr - poser[0].vr;
  for (const q of poser) q.vr += dv;
  const w0 = hoftVarld(poser[0]), ws = hoftVarld(slut), T = sub(ws, w0);
  const vrEnd = poser[n].vr, wEnd = [0, 1, 2].map(k => hoftVarld(poser[n])[k] + T[k]);
  for (let i = 0; i <= n; i++) {
    const q = poser[i], s = (x => x * x * (3 - 2 * x))(i / n), w = hoftVarld(q).map((v, k) => v + T[k] - wEnd[k] * s);
    q.vr -= vrEnd * s;
    const loc = app(transp(Ry(q.vr)), w), h = app(mul(Rz(q.rz), Rx(q.rx)), [0, q.hy, 0]);
    q.lx = loc[0] - h[0]; q.lz = loc[2] - h[2];
  }
}

const RORELSER = {};
for (const [namn, val] of Object.entries(VAL)) { RORELSER[namn] = bygg(namn, val); console.log(namn, RORELSER[namn].kalla, RORELSER[namn].rutor.length, 'rutor, kontakt i ruta', RORELSER[namn].traff); }
for (const [namn, val] of Object.entries(LOOPAR)) {
  RORELSER[namn] = byggLoop(namn, val);
  const r = RORELSER[namn].rutor, med = NYCKLAR.map((n, k) => n + ' ' + (r.reduce((s, x) => s + x[k], 0) / r.length).toFixed(2));
  console.log(namn, RORELSER[namn].kalla, r.length, 'rutor (loop), fart', RORELSER[namn].fart, 'm/s, skarv', RORELSER[namn].skarv == null ? '-' : RORELSER[namn].skarv.toFixed(4), '; medel:', med.join(', '));
}
for (const [namn, val] of Object.entries(KLIPP)) { RORELSER[namn] = byggKlipp(namn, val, RORELSER); console.log(namn, RORELSER[namn].kalla, RORELSER[namn].rutor.length, 'rutor, topp', RORELSER[namn].topp, 'kontakt', RORELSER[namn].kontakt); }

const kod = ['  // <rorelser> — genererad av assets/arenan/figurer/bygg-rorelser.js ur CMU:s rörelseinspelningar, ändra inte för hand.',
  `  const RORELSE_NYCKLAR = ${JSON.stringify(NYCKLAR)}, RORELSE_HZ = ${HZ_UT};`,
  '  const RORELSER = {',
  ...Object.entries(RORELSER).map(([n, r]) => `    ${n}: { kalla: '${r.kalla}',${r.loop ? ' loop: true,' : ''}${r.fart ? ' fart: ' + r.fart + ',' : ''}${r.topp != null ? ' topp: ' + r.topp + ', kontakt: ' + r.kontakt + ',' : ''}${r.nycklar ? ' nycklar: ' + JSON.stringify(r.nycklar) + ',' : ''} vakt: ${JSON.stringify(r.vakt).replace(/"/g, "'")}, rutor: [${r.rutor.map(x => '[' + x.join(',') + ']').join(',')}] },`),
  '  };',
  '  // </rorelser>'].join('\n');
if (process.argv.includes('--skriv')) {
  const fil = path.join(__dirname, '..', '..', '..', 'arenan.js');
  const src = fs.readFileSync(fil, 'utf8'), re = /  \/\/ <rorelser>[\s\S]*?\/\/ <\/rorelser>/;
  if (!re.test(src)) { console.error('Markörerna <rorelser> saknas i arenan.js'); process.exit(1); }
  fs.writeFileSync(fil, src.replace(re, () => kod));
  console.log('skrev', kod.length, 'tecken till arenan.js');
} else console.log(kod.slice(0, 600) + ' …');
