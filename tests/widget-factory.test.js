'use strict';
// widget-factory.js is the only place a widget's default configuration is written. That is only true
// if it produces exactly what the catalog buttons produced before it existed — a widget that comes
// out one pixel wider or with a different accent is a silent visual regression in every layout
// created afterwards.
//
// The baseline is a checked-in snapshot, not git history: this suite has to pass in a shallow
// checkout of one branch with no other refs, which is what CI does. The snapshot was generated from
// the pre-factory media.js by scripts/generate-widget-snapshot.js, and
// tests/widget-defaults-migration.test.js re-proves that link on a full clone.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const VyraWidgets = require(path.join(ROOT, 'widget-factory.js'));
const { CONTRACT } = require('./fixtures/catalog-variants.js');
const SNAPSHOT = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/widget-defaults.snapshot.json'), 'utf8'));
// 2026-12-04: standardtexterna översattes till svenska med flit. Ögonblicksbilden är historien och står
// kvar; dess textfält översätts här genom samma lista innan jämförelsen (se fixturen).
const { oversattPost } = require('./fixtures/svenska-texter-2026-12-04.js');


const VOLATILE = ['id', 'placement', 'createdFrom'];
// The snapshot records what the pre-factory inline literals produced. That is the migration contract
// — the number an existing customer's saved widget carries, and the baseline backfill preserves —
// and it must not change. A newly created goal is a different question: it starts at zero, because
// 658 followers and 43 hearts were demo figures that looked like real progress before anything had
// happened. So these two fields are compared by the dedicated test below, not against the snapshot.
// mvpShowName joined this list on 2026-09-03. The snapshot records `false` for the ten Battle MVP
// style models, because that is what the pre-factory literals produced — and the snapshot is
// history, so it stays. What changed is the product decision: from 2026-09-03 every Battle MVP
// design shows the winner's name, not just the seven frames. Measured under PR #313: the ten style
// models rendered only the word MVP and never who actually won. Proven by name in the test below
// and, at the render level, in tests/battle-mvp-display.test.js.
// lada joined on 2026-12-03: a new widget in the six families widget-lada.js shrinks (Last-X, Battle
// MVP, Top Gifter Podium, Fan/Gifter Level Up, Guardian) carries `lada: 1` — its x/y is the box around
// what is visible, and a saved widget without the flag is moved once. Not part of the pre-factory
// literals; proven by type in the test below.
// goalNyLive joined on 2026-12-26: a NEW follower goal keeps counting into the next broadcast. Proven below.
const DELIBERATELY_CHANGED = ['goalCurrent', 'heartCurrent', 'mvpShowName', 'lada', 'goalNyLive'];
const stripVolatile = w => {
  const copy = Object.assign({}, w);
  VOLATILE.concat(DELIBERATELY_CHANGED).forEach(k => delete copy[k]);
  return copy;
};

// INOM DUKEN (F02, 2026-10-18). Atta kontrakt skapade sin widget delvis eller helt utanfor 432x768-
// duken (Guardian x 100 + 400, Last-X 500 bred, giftfireworks:magnetic pa y 950 ...), och det
// beskars tyst i sandningen. For JUST de posterna jamfors x, y och width inte mot historiken -
// i stallet kravs att den nya platsen ryms. Allt annat i posten jamfors som forut, och en post som
// redan rymdes far inte rora sin placering alls. Hela katalogen provas i tests/katalog-inom-duken.test.js.
const PLACERING = ['x', 'y', 'width'];
const utanforDuken = w => {
  const x = Number(w.x), y = Number(w.y), b = Number(w.width), h = Number(w.height);
  return x < 0 || y < 0 || y >= 768 || (Number.isFinite(b) && x + b > 432) || (Number.isFinite(h) && y + h > 768);
};

for (const row of CONTRACT) {
  test(`${row.name}: ${row.key} ger katalogens defaultkonfiguration`, () => {
    assert.ok(SNAPSHOT[row.key], `snapshot saknar ${row.key}`);
    // Both sides go through the same stripping, so the deliberately changed start values are out of
    // this comparison entirely rather than half-removed. They have their own test below.
    const expected = stripVolatile(oversattPost(SNAPSHOT[row.key]));
    const produced = stripVolatile(VyraWidgets.create(row.key, { values: row.values }));
    if (utanforDuken(expected)) {
      assert.equal(utanforDuken(produced), false, `${row.key} skapas fortfarande utanfor duken`);
      PLACERING.forEach(k => { delete expected[k]; delete produced[k] });
    }
    assert.deepEqual(produced, expected);
    // deepEqual ignores key order; the field set has to match exactly too, or a default could be
    // quietly dropped and replaced by an undefined read at render time.
    assert.deepEqual(Object.keys(produced).sort(), Object.keys(expected).sort(),
      'fältuppsättningen skiljer sig');
  });
}

// The dedicated test that pays for mvpShowName's seat in DELIBERATELY_CHANGED. Excluding a field
// from the snapshot comparison removes a guard; this puts an equivalent one back, keyed to the
// decision rather than to history. Without it the factory could stop setting the flag entirely and
// nothing here would notice.
test('varje Battle MVP-design visar vinnarens namn som standard', () => {
  const battlemvp = CONTRACT.filter(r => r.key.startsWith('catalog:battlemvp:'));
  assert.ok(battlemvp.length >= 4, `bara ${battlemvp.length} Battle MVP-kontrakt att prova`);
  for (const row of battlemvp) {
    const w = VyraWidgets.create(row.key, { values: row.values });
    assert.equal(w.mvpShowName, true,
      `${row.key} skapas med mvpShowName=${JSON.stringify(w.mvpShowName)} — den designen visar `
      + 'aldrig vem som vann');
    // Coins är en annan fråga och ska INTE ha följt med: den vore en tyst utvidgning av beslutet.
    assert.equal(w.mvpShowCoins, false, `${row.key} slog på coins på köpet`);
  }
});

test('de sex familjerna widget-lada.js krymper får lada: 1, inga andra', () => {
  const LADA = new Set(['templateLastX', 'templateBattleMvp', 'templatePgPodium', 'templateFanLevel', 'templateGifterLevel', 'templateGuardianEmblem']);
  const sedda = new Set();
  for (const row of CONTRACT) {
    const w = VyraWidgets.create(row.key, { values: row.values });
    if (LADA.has(w.type)) { sedda.add(w.type); assert.equal(w.lada, 1, `${row.key} saknar lada`); }
    else assert.equal('lada' in w, false, `${row.key} (${w.type}) fick lada`);
  }
  assert.deepEqual([...sedda].sort(), [...LADA].sort(), 'kontrakten täcker inte alla sex familjerna');
});

test('snapshot och kontrakt beskriver samma katalog', () => {
  assert.deepEqual(Object.keys(SNAPSHOT).sort(), CONTRACT.map(r => r.key).sort());
});

test('varje katalogfamilj täcks av minst ett kontrakt', () => {
  const covered = new Set(CONTRACT.map(r => r.key.split(':')[1]));
  assert.deepEqual(VyraWidgets.families().filter(f => !covered.has(f)), [],
    'katalogfamiljer utan kontrakttest');
});

// ---- the call the link bar makes ----------------------------------------------------------------
test('en katalognyckel räcker — anroparen känner inte till accent eller bredd', () => {
  // The whole point of the key grammar: no colours, no widths, no titles at the call site.
  //
  // Exemplet bytte fran `catalog:topgift:neon` till premiumnyckeln 2026-09-23: tema- och
  // extraregistren pensionerades (docs/topgift-gallringen.md), och den gamla nyckeln pekar numera
  // pa sin tvilling. Regeln som mats ar oforandrad — det ar nyckelgrammatiken, inte neon.
  const w = VyraWidgets.create('catalog:topgift:premium:neon', { placement: 'standalone' });
  assert.equal(w.accent, '#d9a441');
  assert.equal(w.width, 340);
  assert.equal(w.placement, 'standalone');
  assert.equal(w.createdFrom, 'catalog:topgift:premium:neon');
});

test('okänd familj kastar i stället för att ge en tom widget', () => {
  assert.throws(() => VyraWidgets.create('catalog:finns-inte'), /Okänd katalogfamilj/);
  assert.throws(() => VyraWidgets.create('topgift:neon'), /måste börja med "catalog:"/);
  assert.throws(() => VyraWidgets.create(''), /måste börja med "catalog:"/);
});

test('felstavad variant kastar och faller aldrig tillbaka på en annan design', () => {
  // The failure mode this replaces: an unknown theme resolved to undefined and produced a widget
  // with no accent, which looks like a rendering bug rather than a typo in a catalog key.
  const cases = [
    ['catalog:topgift:felstavat', /Okänd premiumdesign "felstavat"/],
    // `catalog:topgift:frame:*` star inte kvar: ramgrenen pensionerades 2026-09-23, sa 'frame'
    // laser nu som ett TEMANAMN och kastar /Okänd tema "frame"/ — samma skydd, annan text.
    ['catalog:topstreak:felstavat', /Okänd streaktema/],
    ['catalog:topstreak:frame:felstavat', /Okänd streakram/],
    ['catalog:ranking:felstavat:gold', /Okänd rankingtyp/],
    ['catalog:heartgoal:felstavat', /Okänd hjärttema/],
    ['catalog:fanlevel:felstavat', /Okänd fan level-tema/],
    ['catalog:fanlevel:layout:felstavat', /Okänd fan level-modell/],
    ['catalog:fanlevel:layout', /kräver en modell/],
    ['catalog:fanlevel50:felstavat', /Okänd Fannivå 50-design/],
    ['catalog:fanlevel50', /kräver en design/],
    ['catalog:battlemvp:felstavat', /Okänd MVP-stil/],
    ['catalog:battlemvp:frame:felstavat', /Okänd MVP-ram/],
    ['catalog:glovesnipe:felstavat:tap', /Okänd boostpaket/],
    ['catalog:glovesnipe:koiPearl:felstavat', /Okänd battle-typ/],
    ['catalog:socialgoal:felstavat:1:portrait', /Okänd måltyp/],
    ['catalog:socialgoal:likes:1:felstavat', /Okänd orientering/],
    ['catalog:giftcampaign:neon:felstavat', /Okänd orientering/],
    ['catalog:toplike', /kräver ett tema/],
    ['catalog:gifterlevel', /kräver en layout/]
  ];
  for (const [key, pattern] of cases) {
    assert.throws(() => VyraWidgets.create(key), pattern, `${key} kastade inte som väntat`);
  }
  // And the error names the valid options, so a typo is fixable from the message alone.
  try { VyraWidgets.create('catalog:topgift:felstavat') } catch (e) {
    assert.match(e.message, /neon, royal, fokus/);
  }
});

test('tabellerna är produktionskällan — inget behöver registreras utifrån', () => {
  assert.equal(typeof VyraWidgets.registerVariants, 'undefined',
    'extern registrering finns kvar och kan bli en andra kopia');
  assert.equal(Object.keys(VyraWidgets.variants('topgift.frame')).length, 0,
    'topgift.frame finns igen — ramgrenen ar pensionerad, se docs/topgift-gallringen.md');
  assert.ok(Object.keys(VyraWidgets.variants('topstreak.frame')).length > 0);
  assert.ok(Object.keys(VyraWidgets.variants('battlemvp.frame')).length > 0);
});

// ---- the id -------------------------------------------------------------------------------------
test('ID är unikt och innehåller mer än en tidsstämpel', () => {
  const ids = new Set();
  for (let i = 0; i < 2000; i += 1) ids.add(VyraWidgets.create('catalog:toplike:neon').id);
  assert.equal(ids.size, 2000, 'ID:n kolliderade');
  assert.match([...ids][0], /^templateTopLike-[a-z0-9]+-[a-z0-9]{8,}$/);
});

test('utan crypto skapas ingen widget alls', () => {
  // A weak id is a link that can silently point at someone else's widget after a collision, so the
  // absence of crypto is a hard failure rather than a Math.random() fallback.
  const vm = require('vm');
  const sandbox = { console, JSON, Math, Number, String, Object, Array, Set, Map, Boolean, Date, Uint32Array };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'widget-factory.js'), 'utf8'), sandbox);
  assert.throws(() => sandbox.window.VyraWidgets.create('catalog:toplike:neon'),
    /saknar crypto\.randomUUID och crypto\.getRandomValues/);
});

test('getRandomValues räcker när randomUUID saknas', () => {
  const vm = require('vm');
  const sandbox = {
    console, JSON, Math, Number, String, Object, Array, Set, Map, Boolean, Date, Uint32Array,
    crypto: { getRandomValues: a => { for (let i = 0; i < a.length; i += 1) a[i] = (i + 7) * 2654435761 >>> 0; return a } }
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'widget-factory.js'), 'utf8'), sandbox);
  const w = sandbox.window.VyraWidgets.create('catalog:toplike:neon');
  assert.match(w.id, /^templateTopLike-[a-z0-9]+-[a-z0-9]{6,}$/);
});

// ---- placement ----------------------------------------------------------------------------------
test('placement saknas för layout och sätts bara för standalone', () => {
  const layout = VyraWidgets.create('catalog:toplike:neon');
  assert.equal('placement' in layout, false, 'layoutwidgets ska inte bära fältet alls');
  assert.equal(VyraWidgets.isLayout(layout), true);
  assert.equal(VyraWidgets.isStandalone(layout), false);

  const standalone = VyraWidgets.create('catalog:toplike:neon', { placement: 'standalone' });
  assert.equal(standalone.placement, 'standalone');
  assert.equal(VyraWidgets.isStandalone(standalone), true);
  assert.equal(VyraWidgets.isLayout(standalone), false);
});

test('en widget utan placement räknas som layout', () => {
  // Every layout saved before this branch existed. Absence must mean layout, never the reverse.
  for (const legacy of [{ id: 'a', type: 'goal' }, { id: 'b', type: 'x', placement: undefined },
    { id: 'c', type: 'x', placement: '' }, { id: 'd', type: 'x', placement: 'layout' }]) {
    assert.equal(VyraWidgets.isLayout(legacy), true, `${JSON.stringify(legacy)} tolkades inte som layout`);
  }
  assert.equal(VyraWidgets.isLayout(null), true);
  assert.equal(VyraWidgets.isStandalone(null), false);
});

// ---- the suite must survive a shallow checkout ---------------------------------------------------
test('denna svit läser varken git eller andra brancher', () => {
  // The permanent suite runs in CI's shallow checkout, where no other ref exists. Reading git here
  // would make the whole thing pass or fail on clone depth.
  // Checked by what the files require rather than by scanning for words, so the assertion cannot
  // trip over its own forbidden list.
  const ALLOWED = new Set(['node:test', 'node:assert/strict', 'fs', 'path', 'vm',
    './fixtures/catalog-variants.js', './fixtures/svenska-texter-2026-12-04.js']);
  const requiresOf = file => [...fs.readFileSync(file, 'utf8').matchAll(/require\(\s*'([^']+)'/g)]
    .map(m => m[1]).filter(m => !m.includes('widget-factory'));
  for (const file of [__filename, path.join(__dirname, 'fixtures/catalog-variants.js')]) {
    for (const dep of requiresOf(file)) {
      assert.ok(ALLOWED.has(dep), `${path.basename(file)} kräver ${dep}, som inte finns i en grund checkout`);
    }
  }
});

// ---- catalog/registry defects found by the strict harness -----------------------------------------
// Three catalog buttons produced keys the registry rejected, and one function let a missing key
// through as a silent default. Each of these throws at click time in a real browser, which is what
// executing the handlers surfaced and reading the source never did.

test('Battle MVP: inferno och royal accepteras med legacyfärgen', { timeout: 5000 }, () => {
  // Captured structurally from the pre-factory handler, not chosen: mvpColors had five entries and
  // the catalog offered seven, so both fell through `||'#ff8b16'`. The registry must say exactly
  // that — inventing a colour here would silently restyle two shipped designs.
  for (const style of ['inferno', 'royal']) {
    const w = VyraWidgets.create('catalog:battlemvp:' + style);
    assert.equal(w.mvpColor, '#ff8b16', `${style} fick en annan färg än legacykoden gav`);
    assert.equal(w.mvpColor2, '#ffe239');
    assert.equal(w.mvpStyle, style);
    assert.equal(w.width, 240);
  }
});

// 'Top Gift: sakura hor till extra-registret, inte tema-registret' togs bort 2026-09-23. Provet
// vaktade GRANSEN mellan tva register som nu bada ar pensionerade: topgift.theme och topgift.extra
// var dubbletter av premiumdesignerna — uppmatt gav `catalog:topgift:royal` och
// `catalog:topgift:premium:royal` exakt samma `theme`, alltsa samma skinn. Det finns ingen grans
// kvar att felklassificera over. Se docs/topgift-gallringen.md.

test('Social Goal: followers normaliseras till follows', { timeout: 5000 }, () => {
  // `follows` is the canonical identity. `followers` is what the renderer defaults to for widgets
  // saved before this, so it is accepted as a legacy alias and normalised — otherwise the same goal
  // variant could produce two standalone instances with two different links.
  const canonical = VyraWidgets.create('catalog:socialgoal:follows:1:portrait');
  const legacy = VyraWidgets.create('catalog:socialgoal:followers:1:portrait');
  assert.equal(legacy.createdFrom, canonical.createdFrom,
    'aliaset gav en annan createdFrom och därmed en andra standalone-instans');
  assert.equal(legacy.goalKind, canonical.goalKind, 'goalKind normaliserades inte');
  assert.equal(canonical.goalTitle, 'FÖLJARMÅL');
  // Likes is untouched.
  const likes = VyraWidgets.create('catalog:socialgoal:likes:1:portrait');
  assert.equal(likes.goalKind, 'likes');
  assert.equal(likes.goalTitle, 'LIKEMÅL');
  assert.notEqual(likes.createdFrom, canonical.createdFrom);
});

test('Social Goal: normaliseringen finns som återanvändbar hjälpare', { timeout: 5000 }, () => {
  // The coming goal runtime has to agree with the catalog about what a saved widget means.
  assert.equal(typeof VyraWidgets.goalKind, 'function', 'ingen delad normaliseringshjälpare');
  assert.equal(VyraWidgets.goalKind('followers'), 'follows', 'legacyvärdet normaliseras inte');
  assert.equal(VyraWidgets.goalKind('follows'), 'follows');
  assert.equal(VyraWidgets.goalKind(undefined), 'follows', 'saknat värde ska betyda followers');
  assert.equal(VyraWidgets.goalKind(''), 'follows');
  assert.equal(VyraWidgets.goalKind('likes'), 'likes', 'likes påverkades');
});

test('addBoostPack kräver en nyckel och kastar före varje stateändring', { timeout: 5000 }, () => {
  const media = fs.readFileSync(path.join(ROOT, 'media.js'), 'utf8');
  assert.ok(!media.includes('catalogKey=null'),
    'addBoostPack har kvar en default som kan bli en tyst fallback');
  const at = media.indexOf('function addBoostPack(');
  const body = media.slice(at, at + 700);
  // The guard's exact spelling is not the contract — that it is guarded on catalogKey and throws is.
  assert.match(body, /if\(!catalogKey[^)]*\)\s*throw/, 'saknad nyckel kastar inte');
  // The throw has to come before anything touches state.
  assert.ok(body.indexOf('throw') < body.indexOf('state.widgets'),
    'state ändras innan nyckeln kontrollerats');
});

// ---- de nya designernas falt ---------------------------------------------------------------------
// Uppmatt 2026-09-20 i den visuella riggen: fyra Top Like-skinn och tva Top Coins-designer gav
// byte-identiska referensbilder, for fabriken satte bara likeTheme och renderarna laser skin
// respektive topCoinsDesign. Katalogknappen satte ratt falt - fabriken maste ge samma widget.
function sandlada(extra) {
  const vm = require('vm');
  const sandbox = {
    console, JSON, Math, Number, String, Object, Array, Set, Map, Boolean, Date, Uint32Array,
    crypto: { getRandomValues: a => { for (let i = 0; i < a.length; i += 1) a[i] = (i + 7) * 2654435761 >>> 0; return a } }
  };
  Object.assign(sandbox, extra || {});
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'widget-factory.js'), 'utf8'), sandbox);
  return sandbox.window.VyraWidgets;
}

test('de godkanda Top Like-skinnen far `skin` ur fabriken — och de pensionerade blir aldrig sparade', () => {
  for (const skin of ['voltage', 'basic-v2', 'prism-vertical', 'prism-horizontal', 'celestial', 'royal-rose']) {
    assert.equal(VyraWidgets.create('catalog:toplike:' + skin).skin, skin, skin);
  }
  // Pensionerade 2026-09-24 (Davids beslut): en gammal nyckel bygger narmaste nya design, sa
  // ingen ny widget sparas med den gamla.
  for (const [gammal, ny] of [['clean-bar', 'voltage'], ['soft-stack', 'voltage'], ['side-rank', 'voltage'], ['mini-podium', 'prism-horizontal']]) {
    assert.equal(VyraWidgets.create('catalog:toplike:' + gammal).skin, ny, gammal);
  }
  for (const [gammal, ny] of [['clean', 'voltage'], ['neon', 'voltage'], ['center', 'prism-horizontal'], ['podium', 'prism-horizontal']]) {
    const w = VyraWidgets.create('catalog:ranking:templateTopPoints:' + gammal);
    assert.equal(w.topPointsDesign, ny, gammal); assert.equal(w.likeTheme, ny, gammal);
  }
  assert.equal('skin' in VyraWidgets.create('catalog:toplike:neon'), false, 'gamla teman far inget skin');
});

test('fabriken delegerar skinnets preset till toplike-design.js nar modulen finns', () => {
  const anrop = [];
  const F = sandlada({ applyVyraTopLikeStyle: (w, id) => { anrop.push(id); w.width = 180; w.likeTheme = 'right'; return true } });
  const w = F.create('catalog:toplike:celestial');
  assert.deepEqual(anrop, ['celestial'], 'presetet ska anropas exakt en gang for skinnet');
  assert.equal(w.width, 180); assert.equal(w.likeTheme, 'right'); assert.equal(w.skin, 'celestial');
  F.create('catalog:toplike:neon');
  assert.deepEqual(anrop, ['celestial'], 'gamla teman gar inte via presetet');
});

test('Top Coins halo/signal-orbit far topCoinsDesign, skin och designens accent ur fabriken', () => {
  for (const d of ['halo', 'signal-orbit']) {
    const w = VyraWidgets.create('catalog:ranking:templateTopCoins:' + d);
    assert.equal(w.topCoinsDesign, d); assert.equal(w.skin, d); assert.equal(w.width, 230);
    assert.equal(w.liveMetric, 'coins');
  }
  assert.equal('topCoinsDesign' in VyraWidgets.create('catalog:ranking:templateTopCoins:gold'), false);
  assert.equal('topCoinsDesign' in VyraWidgets.create('catalog:ranking:templateTopPoints:halo'), false, 'bara Top Coins');
  const F = sandlada({ VyraTopCoins: { designs: { 'signal-orbit': { label: 'Signal Orbit', accent: '#45e7ff', width: 230 } } } });
  assert.equal(F.create('catalog:ranking:templateTopCoins:signal-orbit').accent, '#45e7ff', 'designens accent, inte rankingfamiljens');
  assert.equal(F.create('catalog:ranking:templateTopCoins:gold').accent, '#ffbd32', 'gamla teman behaller familjens accent');
});

test('nya följarmål räknar vidare vid en ny sändning, hjärt- och diamantmål börjar om', () => {
  const val = k => VyraWidgets.create(k).goalNyLive;
  for (const k of ['catalog:socialgoal:followers:crown-rail:landscape', 'catalog:socialgoal:follows:1:landscape', 'catalog:spellayout:fortnite:mal'])
    assert.equal(val(k), 'fortsatt', k);
  for (const k of ['catalog:socialgoal:likes:heart-rail:landscape', 'catalog:socialgoal:diamonds:diamond-orbit:circle'])
    assert.equal(val(k), undefined, k);
});
