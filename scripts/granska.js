#!/usr/bin/env node
'use strict';
// GRANSKA — den maskinella halvan av en granskning.
//
// En granskning består av två delar. Den här filen gör den del som inte kräver omdöme och därför
// inte ska lämnas åt en agents uppmärksamhet: vilka filer ändrades, vilka domäner äger dem, vilka
// prov täcker dem, och bryter ändringen mot någon av repots hårda regler. Resten — läsa koden,
// köra den, sabotera den och se om proven märker det — gör en färsk granskningsagent enligt
// .claude/skills/granska/SKILL.md, med det här skriptets utdata som karta.
//
//   node scripts/granska.js                    origin/main...HEAD
//   node scripts/granska.js --pr 861           hämtar PR:ens head och jämför mot dess bas
//   node scripts/granska.js <bas> <topp>       godtyckliga refs (jämförs bas...topp)
//   --json                                     maskinläsbart
//
// Reglerna är repots egna (CLAUDE.md). Ett FEL är ett brott mot en regel som aldrig får brytas.
// En VARNING är något en människa eller granskaren måste titta på — inte nödvändigtvis fel.
const fs = require('fs'), path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { laesKarta, matchar } = require('./domaner.js');

const ROT = path.resolve(__dirname, '..');

// ── reglerna ─────────────────────────────────────────────────────────────────

// Händelsekontraktet delas av producent och konsument (tests/event-contract.test.js). Ett
// fältnamn som byts i en av dem och inte de andra bryter kedjan tyst.
const KONTRAKT = ['tiktok-bridge/bridge.js', 'tiktok-bridge/normalizer.js', 'server/event-bus.js', 'live-client.js'];

const HEMLIGHETER = [
  { namn: 'Stripe-/PayPal-liknande nyckel', re: /\b(?:sk|pk|rk)_(?:live|test)_[0-9A-Za-z]{10,}/ },
  { namn: 'AWS-nyckel', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { namn: 'privat nyckel', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { namn: 'GitHub-token', re: /\b(?:ghp|gho|ghs|ghu|github_pat)_[0-9A-Za-z_]{20,}/ },
  { namn: 'Slack-token', re: /\bxox[abprs]-[0-9A-Za-z-]{10,}/ },
  { namn: 'Anthropic-/OpenAI-nyckel', re: /\bsk-(?:ant-)?[A-Za-z0-9_-]{24,}/ },
  { namn: 'hårdkodad hemlighet', re: /\b(?:api[_-]?key|secret|password|passwd|client[_-]?secret|access[_-]?token)\b["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i },
];

const arProv = f => /(^|\/)tests?\/.*\.(test|spec)\.[cm]?js$/.test(f) || /^scripts\/test\/.*\.test\.js$/.test(f);
const arBrowserProv = f => /\.browser\.test\.js$/.test(f);

// En provfil ägs i repots konvention av den domän som listar den under "tester" (så är det för
// ~70 % av proven), inte under "filer". Båda räknas.
function agareFor(karta, fil) {
  return karta.domaner.filter(d => (d.filer || []).some(m => matchar(m, fil)) || (d.tester || []).includes(fil)).map(d => d.id);
}

// Kärnan är ren: in går filerna och deras tillagda rader, ut går fynd. Allt som rör git ligger
// utanför, så att reglerna går att pröva utan ett repo (tests/granska.test.js).
//   filer:     [{ status: 'A'|'M'|'D'|'R', fil, fran? }]
//   tillagda:  { [fil]: [{ rad, text }] }
//   tackning:  { [fil]: [provfiler som nämner filen] }   (valfritt)
function granska({ filer, tillagda = {}, karta, tackning = {} }) {
  const fynd = [];
  const lagg = (niva, regel, text, fil, rad) => fynd.push({ niva, regel, text, ...(fil ? { fil } : {}), ...(rad ? { rad } : {}) });
  const andrade = new Set(filer.filter(f => f.status !== 'D').map(f => f.fil));
  const alla = new Set(filer.map(f => f.fil));
  const allaProvIKartan = new Set(karta.domaner.flatMap(d => d.tester || []));

  for (const f of filer) {
    // 1. studio.js är minifierad handkod och ändras aldrig direkt.
    if (f.fil === 'studio.js' || f.fran === 'studio.js') {
      lagg('fel', 'studio-js', 'studio.js får aldrig ändras direkt — nya beteenden monkey-patchar render/bind/props/wh från en syskonfil, laddad via skript-svansen i media.js.', 'studio.js');
    }
    // 2. .env och liknande hör aldrig hemma i repot.
    const bas = path.basename(f.fil);
    if (f.status !== 'D' && /^\.env(\.|$)/.test(bas) && !/\.(example|exempel|sample|mall)$/.test(bas)) {
      lagg('fel', 'env-fil', `${f.fil} är en miljöfil med hemligheter — den ska aldrig checkas in.`, f.fil);
    }
    // 3. Varje ny fil ska ha en ägare. I roten är det ett hårt krav (tests/domankarta.test.js).
    if (f.status === 'A' || f.status === 'R') {
      const agare = agareFor(karta, f.fil);
      const iRoten = !f.fil.includes('/');
      const ovagd = (karta.ovagda || []).includes(f.fil);
      if (!agare.length && !ovagd && !arProv(f.fil)) {
        lagg(iRoten ? 'fel' : 'varning', 'utan-agare',
          `${f.fil} är ny men ingen domän i .claude/domaner.json äger den${iRoten ? ' — domänkartans prov faller' : ''}.`, f.fil);
      } else if (agare.length > 1 && iRoten) {
        lagg('fel', 'flera-agare', `${f.fil} ägs av flera domäner: ${agare.join(', ')}.`, f.fil);
      }
      // 4. Ett nytt prov som ingen domän listar körs inte av `domaner.js test` — bara av npm test.
      if (arProv(f.fil) && !allaProvIKartan.has(f.fil)) {
        lagg('varning', 'prov-utan-doman', `${f.fil} är ett nytt prov som ingen domän listar under "tester" — det körs inte av \`node scripts/domaner.js test <domän>\`.`, f.fil);
      }
    }
  }

  // 5. Händelsekontraktet: rör man en sida ska man ha tittat på alla.
  const kontraktRorda = KONTRAKT.filter(k => alla.has(k));
  if (kontraktRorda.length) {
    const orora = KONTRAKT.filter(k => !alla.has(k));
    lagg('varning', 'kontrakt',
      `Händelsekontraktet ändras i ${kontraktRorda.join(', ')}` +
      (orora.length ? ` men inte i ${orora.join(', ')}. Kontrollera att inget fältnamn lagts till, bytts eller tagits bort på bara ena sidan.` : '.') +
      ' Kör `npm run test:contract`.');
  }

  // 6. Tillagda rader: hemligheter, fokuserade och överhoppade prov.
  for (const [fil, rader] of Object.entries(tillagda)) {
    const iProv = arProv(fil) || /(^|\/)(fixtures|tests?)\//.test(fil);
    const arDok = /\.md$/i.test(fil);
    for (const { rad, text } of rader) {
      for (const h of HEMLIGHETER) {
        if (h.re.test(text) && !/exempel|example|placeholder|xxxx|<[^>]+>|dummy|REDACTED/i.test(text)) {
          lagg(iProv || arDok ? 'varning' : 'fel', 'hemlighet', `Möjlig ${h.namn} i en tillagd rad.`, fil, rad);
        }
      }
      if (arProv(fil)) {
        if (/\b(?:test|it|describe)\.only\s*\(|\{\s*only\s*:\s*true/.test(text)) {
          lagg('fel', 'prov-only', 'Ett fokuserat prov (.only) gör att resten av filens prov hoppas över tyst.', fil, rad);
        }
        if (/\b(?:test|it|describe)\.(?:skip|todo)\s*\(|\{\s*skip\s*:\s*true/.test(text)) {
          lagg('varning', 'prov-skip', 'Ett prov hoppas över ovillkorligt — ett överhoppat prov ser grönt ut utan att ha körts.', fil, rad);
        }
      }
    }
  }

  // 7. Paketfiler: package.json utan låsfil (eller tvärtom) betyder att CI:s npm ci inte kör det
  //    som provades lokalt.
  for (const katalog of ['', 'server/', 'tiktok-bridge/', 'electron-app/']) {
    const pj = alla.has(katalog + 'package.json'), lock = alla.has(katalog + 'package-lock.json');
    if (pj && !lock) lagg('varning', 'las-fil', `${katalog}package.json ändras men inte ${katalog}package-lock.json — ändrades beroenden måste låsfilen följa med.`, katalog + 'package.json');
    if (lock && !pj) lagg('info', 'las-fil', `Bara ${katalog}package-lock.json ändras — kontrollera att det var avsiktligt.`, katalog + 'package-lock.json');
  }

  // 8. Kartan: filer som tillkommer, flyttas eller försvinner ska synas i domänkartan i samma ändring.
  const struktur = filer.filter(f => f.status === 'A' || f.status === 'D' || f.status === 'R');
  if (struktur.length && !alla.has('.claude/domaner.json')) {
    const utanForKartan = struktur.filter(f => f.status === 'D' || !agareFor(karta, f.fil).length);
    if (utanForKartan.length) {
      lagg('varning', 'karta', `Filer tillkom, flyttades eller försvann (${utanForKartan.map(f => f.fil).join(', ')}) men .claude/domaner.json ändrades inte.`);
    }
  }

  // ── vad som ska köras ──
  const domaner = new Set();
  for (const f of andrade) for (const d of agareFor(karta, f)) domaner.add(d);
  const prov = new Set();
  for (const f of andrade) if (arProv(f)) prov.add(f);
  for (const [, filerSomTacker] of Object.entries(tackning)) for (const t of filerSomTacker) prov.add(t);
  if (kontraktRorda.length) prov.add('tests/event-contract.test.js');
  if ([...andrade].some(f => /\.(html|js)$/.test(f) && !f.includes('/') )) prov.add('tests/sprak-vakt.test.js');
  if (struktur.length || alla.has('.claude/domaner.json')) prov.add('tests/domankarta.test.js');

  const provLista = [...prov].filter(p => fs.existsSync(path.join(ROT, p)) || andrade.has(p)).sort();
  const ordning = { fel: 0, varning: 1, info: 2 };
  fynd.sort((a, b) => ordning[a.niva] - ordning[b.niva]);
  return {
    filer,
    domaner: [...domaner].sort().map(id => {
      const d = karta.domaner.find(x => x.id === id);
      return { id, agent: d.agent, kommando: `node scripts/domaner.js test ${id}`, antalProv: (d.tester || []).length };
    }),
    prov: {
      node: provLista.filter(p => !arBrowserProv(p)),
      webblasare: provLista.filter(arBrowserProv),
    },
    tackning,
    fynd,
  };
}

// ── git ──────────────────────────────────────────────────────────────────────

function git(args, opts = {}) {
  return execFileSync('git', args, { cwd: ROT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
}

function hamtaPr(nr) {
  let bas = 'main';
  try {
    const r = spawnSync('gh', ['api', `repos/{owner}/{repo}/pulls/${nr}`, '--jq', '.base.ref'], { cwd: ROT, encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) bas = r.stdout.trim();
  } catch (_) { /* utan gh antas main */ }
  git(['fetch', '-q', 'origin', `+refs/heads/${bas}:refs/remotes/origin/${bas}`, `+refs/pull/${nr}/head:refs/remotes/origin/pr/${nr}`]);
  return { bas: `origin/${bas}`, topp: `origin/pr/${nr}` };
}

function lasDiff(bas, topp) {
  const filer = git(['diff', '--name-status', '-M', `${bas}...${topp}`]).split('\n').filter(Boolean).map(r => {
    const del = r.split('\t');
    const s = del[0][0];
    return s === 'R' ? { status: 'R', fran: del[1], fil: del[2] } : { status: s, fil: del[1] };
  });
  const tillagda = {};
  let fil = null, rad = 0;
  for (const r of git(['diff', '-U0', '--no-color', '-M', `${bas}...${topp}`]).split('\n')) {
    let m;
    if ((m = /^\+\+\+ b\/(.*)$/.exec(r))) { fil = m[1]; tillagda[fil] = tillagda[fil] || []; continue }
    if (r.startsWith('+++ ')) { fil = null; continue }
    if ((m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(r))) { rad = Number(m[1]); continue }
    if (fil && r.startsWith('+')) { tillagda[fil].push({ rad, text: r.slice(1) }); rad++ }
  }
  return { filer, tillagda };
}

// Vilka prov nämner filen vid namn — CLAUDE.md:s råd: kör de prov som täcker ändringen i stället
// för hela browsersviten. Söks i toppen, så att prov som PR:en själv lägger till också räknas.
function tackningFor(topp, filer) {
  const ut = {};
  for (const f of filer) {
    if (f.status === 'D' || arProv(f.fil) || /\.(md|json|png|jpg|webp|svg|mp4|webm|mp3)$/i.test(f.fil)) continue;
    const namn = path.basename(f.fil);
    if (namn.length < 5) continue;
    const r = spawnSync('git', ['grep', '-l', '-F', namn, topp, '--', 'tests', 'scripts/test'], { cwd: ROT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const traffar = (r.stdout || '').split('\n').filter(Boolean).map(l => l.replace(/^[^:]+:/, '')).filter(arProv);
    if (traffar.length) ut[f.fil] = traffar.slice(0, 25);
  }
  return ut;
}

// ── utskrift ─────────────────────────────────────────────────────────────────

function markdown(r, bas, topp) {
  const ikon = { fel: '🔴 FEL', varning: '🟡 VARNING', info: 'ℹ️ info' };
  const rader = [
    `# Granskningskarta: ${bas}...${topp}`,
    '',
    `## Ändrade filer (${r.filer.length})`,
    ...r.filer.map(f => `- \`${f.status}\` ${f.fran ? `${f.fran} → ` : ''}${f.fil}`),
    '',
    '## Regelkontroller',
    ...(r.fynd.length ? r.fynd.map(f => `- **${ikon[f.niva]}** [${f.regel}] ${f.fil ? `\`${f.fil}${f.rad ? ':' + f.rad : ''}\` — ` : ''}${f.text}`) : ['- Inga regelbrott hittades maskinellt.']),
    '',
    '## Domäner som berörs',
    ...(r.domaner.length ? r.domaner.map(d => `- **${d.id}** (agent ${d.agent}, ${d.antalProv} prov): \`${d.kommando}\``) : ['- inga']),
    '',
    '## Prov som täcker ändringen',
    ...(r.prov.node.length ? [`- node: \`node --test ${r.prov.node.join(' ')}\``] : ['- node: inga direkt täckande']),
    ...(r.prov.webblasare.length ? [`- webbläsare: \`node --test ${r.prov.webblasare.join(' ')}\``] : ['- webbläsare: inga direkt täckande']),
    '',
    '_Det här är den maskinella halvan. Läsa, köra och sabotera koden återstår — se .claude/skills/granska/SKILL.md._',
    '',
  ];
  return rader.join('\n');
}

function main(argv) {
  let json = false, pr = null; const refs = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--json') json = true;
    else if (argv[i] === '--pr') pr = argv[++i];
    else if (argv[i] === '-h' || argv[i] === '--help') {
      console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 18).map(r => r.replace(/^\/\/ ?/, '')).join('\n'));
      return;
    } else refs.push(argv[i]);
  }
  let bas = refs[0] || 'origin/main', topp = refs[1] || 'HEAD';
  if (pr) ({ bas, topp } = hamtaPr(pr));
  const { filer, tillagda } = lasDiff(bas, topp);
  // Kartan läses ur TOPPEN, inte ur arbetskopian: en PR som lägger till en fil och dess ägare i
  // samma ändring ska granskas mot sin egen karta, inte mot den som råkar ligga utcheckad.
  let karta;
  try { karta = JSON.parse(git(['show', `${topp}:.claude/domaner.json`])) } catch (_) { karta = laesKarta() }
  const r = granska({ filer, tillagda, karta, tackning: tackningFor(topp, filer) });
  r.bas = bas; r.topp = topp; r.toppSha = git(['rev-parse', topp]).trim();
  if (json) console.log(JSON.stringify(r, null, 2));
  else console.log(markdown(r, bas, topp));
  if (r.fynd.some(f => f.niva === 'fel')) process.exitCode = 1;
}

module.exports = { granska, lasDiff, KONTRAKT, HEMLIGHETER };

if (require.main === module) {
  try { main(process.argv.slice(2)) } catch (e) { console.error(e.message || e); process.exit(2) }
}
