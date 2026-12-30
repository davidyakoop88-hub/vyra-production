'use strict';
// Battle MVP ska tändas av en riktig match, inte av en testknapp.
//
// Före det här: `media.js:566` tände MVP bara på `type.includes('battle_mvp') || type==='mvp'`.
// Bryggan publicerar en enda battle-typ — `battle`, från `WebcastEvent.LINK_MIC_BATTLE`
// (bridge.js:252) — och aldrig `battle_mvp` eller `mvp`. Alltså kunde overlayn bara nås via
// testknappen i panelen eller en Action som användaren själv byggt. Widgeten var färdig grafik utan
// trigger.
//
// `battleStatus` färdades hela vägen från normalizern via molnets cleanEvent till klientkontraktet
// och lästes av NOLL rader klientkod.
//
// VÄRDENA ÄR OMÄTTA. Enda battleStatus-värdet i hela repot är `'active'` i ett servertest, hittat på
// av testförfattaren. `tiktok-live-connector ^2` typar battle-payloaden som en generisk EventHandler,
// så inte heller biblioteket ger facit. Klassificeringen är därför NYCKELORDSBASERAD och tolerant,
// och varje rått värde som setts sparas i VyraBattleMvp.seenStatuses så en enda riktig battle räcker
// för att pinna dem.
//
// RÖTT NU: filen battle-mvp-session.js finns inte.
const test = require('node:test'), assert = require('node:assert/strict');
const { createDom, closeAll } = require('./helpers/dom-harness.js');

test.after(closeAll);

const mvpWidget = (id = 'mvp1', over = {}) => Object.assign({
  id, type: 'templateBattleMvp', x: 10, y: 10, width: 300, title: 'Battle MVP',
  mvpLabel: 'BATTLE MVP', mvpName: 'TestAlpha', mvpScore: 1500, mvpDuration: 7
}, over);

function boot(widgets = [mvpWidget()]) {
  const h = createDom({ state: { widgets, projectName: 'mvp' } });
  h.load('overlay-sanitize.js');
  h.load('battle-mvp-session.js');
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(`state.widgets.length=0;${widgets.map(w => `state.widgets.push(${JSON.stringify(w)})`).join(';')};`);
  // Fånga varje MVP-trigger i stället för att rita — det som ska bevisas är URVALET, inte pixlarna.
  run(`window.__mvp=[];const echt=window.triggerBattleMvp;window.triggerBattleMvp=e=>{window.__mvp.push(e);return true};`);
  const skicka = e => h.window.routeLiveBattleEvent(e);
  const traffar = () => h.window.__mvp;
  return { h, run, skicka, traffar };
}

const battle = (battleStatus, over = {}) => ({ type: 'battle', battleStatus, ...over });
const gava = (username, coins, over = {}) => ({ type: 'gift', username, coins, ...over });

// ---- 1. hela kedjan --------------------------------------------------------------------------

test('battle start → gåvor → battle end ger en MVP', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('lisa', 500));
  skicka(gava('omar', 1200));
  skicka(gava('lisa', 300));
  skicka(battle('battle_end'));
  assert.equal(traffar().length, 1, 'exakt en MVP per avslutad match');
  assert.equal(traffar()[0].name, 'omar', 'MVP ska vara den som gav mest coins totalt');
  assert.equal(traffar()[0].score, 1200);
});

test('en gåva till en MEDVÄRD räknas inte som vår', () => {
  // #360 gav medvärdsfiltret till goal-runtime, stream-stats, heart-me-goal och
  // live-leaderboard. MVP missades, och server/test/medvardsgavor.test.js nämner den inte.
  //
  // Uppmätt 2026-09-18: i en 2v2 visade MVP:n en person som gett allt till medvärden. Det
  // kom från TikToks facit, som rapporterar på LAGETS nivå — inte härifrån, för facit vann
  // varje match. Men uteblir facit får den här räkningen avgöra, och då räknades varenda
  // gåva i rummet som vår.
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('omar', 5000, { tillVarden: false }));   // gick till medvärden
  skicka(gava('lisa', 500));                            // gick till oss
  skicka(battle('battle_end'));

  assert.equal(traffar().length, 1, 'matchen gav ingen MVP alls');
  assert.equal(traffar()[0].name, 'lisa',
    'medvärdens givare vann MVP:n trots att gåvan var märkt tillVarden:false');
  assert.equal(traffar()[0].score, 500, 'medvärdens coins räknades in i summan');
});

test('KONTROLL: utan märkningen vinner samma gåva — annars mäter provet ovan ingenting', () => {
  // Faller det här är filtret för brett och tar gåvor som ÄR våra.
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('omar', 5000));                           // ingen tillVarden alls
  skicka(gava('lisa', 500));
  skicka(battle('battle_end'));

  assert.equal(traffar()[0].name, 'omar', 'en omärkt gåva ska räknas som vår');
  assert.equal(traffar()[0].score, 5000);
});

test('FÖRVALET ÄR FÖRSIKTIGT: tillVarden true räknas, precis som en äldre brygga utan fältet', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('omar', 5000, { tillVarden: true }));
  skicka(battle('battle_end'));
  assert.equal(traffar()[0].name, 'omar');
});

test('summeringen är total, inte största enskilda gåva', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('stina', 400));
  skicka(gava('stina', 400));
  skicka(gava('stina', 400));
  skicka(gava('bo', 1000));
  skicka(battle('battle_end'));
  assert.equal(traffar()[0].name, 'stina', '1200 i tre gåvor slår 1000 i en');
  assert.equal(traffar()[0].score, 1200);
});

test('profilbilden följer med MVP:n', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('lisa', 900, { profileImage: 'https://bild/lisa.png' }));
  skicka(battle('battle_end'));
  assert.equal(traffar()[0].profileImage, 'https://bild/lisa.png');
});

// ---- 2. inga gåvor ---------------------------------------------------------------------------

test('ingen gåva under matchen ger ingen MVP', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(battle('battle_end'));
  assert.equal(traffar().length, 0, 'en tom match ska inte visa någon MVP alls');
});

test('gåvor UTANFÖR matchen räknas inte', () => {
  const { skicka, traffar } = boot();
  skicka(gava('före', 9999));
  skicka(battle('battle_start'));
  skicka(battle('battle_end'));
  skicka(gava('efter', 9999));
  assert.equal(traffar().length, 0, 'bara bidrag under aktiv battle får räknas');
});

// ---- 3. dubbla och släpande slutsignaler -------------------------------------------------------

test('två end-events ger inte två MVP', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('lisa', 500));
  skicka(battle('battle_end'));
  skicka(battle('battle_end'));
  skicka(battle('battle_finished'));
  assert.equal(traffar().length, 1, 'en avslutad match får tända exakt en gång');
});

test('ett släpande end-event utan föregående start ger ingen MVP', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_end'));
  assert.equal(traffar().length, 0, 'utan en aktiv session finns ingen match att kora MVP för');
});

// ---- 4. ny battle nollställer ------------------------------------------------------------------

test('ny battle nollställer föregående summering', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('gammal', 5000));
  skicka(battle('battle_end'));
  skicka(battle('battle_start'));
  skicka(gava('ny', 100));
  skicka(battle('battle_end'));
  assert.equal(traffar().length, 2);
  assert.equal(traffar()[1].name, 'ny', 'förra matchens 5000 läckte in i den nya');
  assert.equal(traffar()[1].score, 100);
});

test('en ny start utan sett slut avslutar den föregående matchen först', () => {
  // Säkerhetsnätet mot att slutvärdet inte känns igen: nästa match kan inte börja medan en gammal
  // fortfarande är öppen, så den föregående stängs och tänder sin MVP då.
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('lisa', 700));
  skicka(battle('battle_start'));
  assert.equal(traffar().length, 1, 'den öppna matchen stängdes aldrig');
  assert.equal(traffar()[0].name, 'lisa');
});

test('ny LIVE kastar en oppen battle och dess bidrag utan att kora MVP', () => {
  const { h, skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('gammal', 5000));
  assert.equal(h.window.VyraBattleMvp.aktiv(), true, 'positiv kontroll: battlen oppnades aldrig');
  assert.equal(h.window.VyraBattleMvp.bidrag().length, 1,
    'positiv kontroll: gavan raknades aldrig');

  h.window.dispatchEvent(new h.window.CustomEvent('vyra-live-session', {
    detail: { event: 'live:start', sessionId: '22222222-2222-4222-8222-222222222222' }
  }));
  assert.equal(h.window.VyraBattleMvp.aktiv(), false, 'forra sandningens battle overlevde');
  skicka(battle('battle_end'));
  assert.equal(traffar().length, 0, 'sessionsbytet korade eller bevarade den gamla MVP:n');

  skicka(battle('battle_start'));
  skicka(gava('ny', 100));
  skicka(battle('battle_end'));
  assert.equal(traffar().length, 1, 'positiv kontroll: en ny battle fungerar inte efter reset');
  assert.equal(traffar()[0].name, 'ny');
});

// ---- 5. tie-breaker ---------------------------------------------------------------------------

test('vid lika coins vinner den som bidrog först', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('forst', 600));
  skicka(gava('sedan', 600));
  skicka(battle('battle_end'));
  assert.equal(traffar()[0].name, 'forst',
    'tie-breaker: tidigast första bidrag vinner — dokumenterad i battle-mvp-session.js');
});

test('vid lika coins OCH samma ordning är urvalet ändå deterministiskt', () => {
  // Andra steget i tie-breakern: användarnamn i bokstavsordning. Utan det kan urvalet variera
  // mellan körningar och testet blir flakigt i stället för fel.
  const { h } = boot();
  const valj = h.window.VyraBattleMvp.valjMvp;
  const bidrag = [
    { username: 'zeta', coins: 500, forstAt: 10 },
    { username: 'alfa', coins: 500, forstAt: 10 }
  ];
  assert.equal(valj(bidrag).username, 'alfa');
  assert.equal(valj([...bidrag].reverse()).username, 'alfa', 'urvalet beror på inmatningsordningen');
});

// ---- 6. statusklassificering -------------------------------------------------------------------

test('slutvärden känns igen på nyckelord, inte på en exakt sträng', () => {
  const { h } = boot();
  const { klassa } = h.window.VyraBattleMvp;
  for (const v of ['battle_end', 'end', 'ENDED', 'battle_finish', 'finished', 'battle-over',
    'settle', 'result', 'punish']) {
    assert.equal(klassa(v), 'slut', `"${v}" borde läsas som slutläge`);
  }
});

test('startvärden känns igen på nyckelord', () => {
  const { h } = boot();
  const { klassa } = h.window.VyraBattleMvp;
  for (const v of ['battle_start', 'start', 'ACTIVE', 'begin', 'in_progress', 'ongoing']) {
    assert.equal(klassa(v), 'aktiv', `"${v}" borde läsas som aktivt läge`);
  }
});

test('okänt statusvärde ändrar ingenting, men antecknas', () => {
  // Värdena är omätta. Ett okänt värde får aldrig gissas till "slut" — då tänder MVP mitt i
  // matchen. Det ska däremot synas, så en enda riktig battle räcker för att pinna sanningen.
  const { h, skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('lisa', 500));
  skicka(battle('nagot_helt_okant'));
  assert.equal(traffar().length, 0, 'ett okänt värde tolkades som slut');
  assert.ok([...h.window.VyraBattleMvp.seenStatuses].includes('nagot_helt_okant'),
    'okända värden måste antecknas, annars går de aldrig att lära sig');
});

// ---- 7. duration-default -----------------------------------------------------------------------

test('gamla osparade widgets behaller 7 sekunders fallback; nya katalogval sparar tio', () => {
  const fs = require('fs'), path = require('path');
  const ROOT = path.join(__dirname, '..');
  const avvikande = [];
  for (const fil of ['media.js', 'runtime-controls.js', 'widget-factory.js']) {
    // Factory presets save ten seconds explicitly; legacy fallback remains seven.
    const src = fs.readFileSync(path.join(ROOT, fil), 'utf8').replace(/'battlemvp\.(?:celebration|style|frame)': v => \({[\s\S]*?\n    \}\),/g, '')
      // Temat Grekisk neon sparar också sin tid uttryckligen i widgeten (TEMA_DELAR).
      .replace(/mvp: \{ type: 'templateBattleMvp'[\s\S]*?layer: 4 \},/, '');
    for (const m of src.matchAll(/mvpDuration\s*(?:\|\||\?\?)\s*(\d+)/g)) {
      if (m[1] !== '7') avvikande.push(`${fil}: mvpDuration || ${m[1]}`);
    }
    for (const m of src.matchAll(/mvpDuration:\s*(\d+)/g)) {
      if (m[1] !== '7') avvikande.push(`${fil}: mvpDuration: ${m[1]}`);
    }
  }
  assert.deepEqual(avvikande, [], 'kön och widgeten skulle räkna med olika tider:\n' + avvikande.join('\n'));
});

// ---- 8. debugresten ---------------------------------------------------------------------------

test('ingen toast vid trigger', () => {
  const fs = require('fs'), path = require('path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'media.js'), 'utf8');
  const rad = src.split('\n').find(l => /function triggerBattleMvp/.test(l)) || '';
  assert.doesNotMatch(rad, /toast\(/,
    'en Studio-notis per MVP i skarp drift — felsökningsrest');
});

// ---- 9. anteckningen överlever en omladdning ---------------------------------------------------

test('sedda statusvärden sparas så de kan läsas efter matchen', () => {
  // Värdena är omätta och enda källan är en riktig battle. Behölls de bara i minnet skulle en
  // omladdning — eller att streamen tar slut — radera det enda beviset.
  const { h, skicka } = boot();
  skicka(battle('nagot_okant_fran_tiktok'));
  const sparat = h.window.localStorage.getItem('vyra-battle-status-seen');
  assert.ok(sparat, 'ingenting skrevs till localStorage');
  assert.ok(JSON.parse(sparat).includes('nagot_okant_fran_tiktok'));
});

test('rapporten visar hur varje värde tolkades', () => {
  const { h, skicka } = boot();
  skicka(battle('battle_start'));
  skicka(battle('helt_okant'));
  const rapport = [...h.window.VyraBattleMvp.rapport()];
  assert.deepEqual(rapport.map(r => `${r.värde}=${r.tolkades_som}`),
    ['battle_start=aktiv', 'helt_okant=okänd'],
    'utan tolkningen går det inte att se VILKET värde som behöver pinnas');
});

// ---- VISNINGSNAMN kontra HANDTAG ---------------------------------------------------------------
//
// UPPMÄTT I SKARP SÄNDNING 2026-09-05: David såg MVP-widgeten skriva ut ett @-handtag där resten av
// VYRA skriver ut ett namn. Orsaken var att bidragen nycklas på `username` — vilket är RÄTT, en
// stabil identitet — men att `stang()` sedan skickade samma sträng vidare som `name`.
//
// Inkonsekvensen syntes bara ibland, och det gjorde den svår att tro på: när TikToks EGEN armélista
// avgör MVP kommer namnet från bryggan (`nickname`, alltså rätt), och när den här räkningen avgör
// kom handtaget. Samma widget, två olika namn, beroende på vilken källa som hann först.

test('MVP visar VISNINGSNAMNET, inte @-handtaget som bidragen nycklas på', () => {
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('omar_98', 1200, { name: 'Omar' }));
  skicka(gava('lisa_x', 500, { name: 'Lisa' }));
  skicka(battle('battle_end'));
  assert.equal(traffar()[0].name, 'Omar',
    'widgeten ska visa visningsnamnet — handtaget "omar_98" ar en nyckel, inte ett namn');
});

test('handtaget anvands som reserv nar gavan aldrig bar nagot namn', () => {
  // Hellre ett handtag an en tom ruta. Molnets aldre event bar inte alltid `name`.
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('omar_98', 1200));
  skicka(battle('battle_end'));
  assert.equal(traffar()[0].name, 'omar_98');
});

test('bidragen slas ihop pa HANDTAGET aven nar visningsnamnet andras mitt i matchen', () => {
  // Identiteten far inte folja namnet: byter nagon namn mitt i en match ar det fortfarande samma
  // person, och de tva gavorna ska summeras. Nycklade vi pa visningsnamnet blev det tva personer
  // med halva poangen var — och da kan fel person vinna.
  const { skicka, traffar } = boot();
  skicka(battle('battle_start'));
  skicka(gava('omar_98', 700, { name: 'Omar' }));
  skicka(gava('omar_98', 700, { name: 'Omar 🔥' }));
  skicka(gava('lisa_x', 1000, { name: 'Lisa' }));
  skicka(battle('battle_end'));
  assert.equal(traffar()[0].score, 1400, 'de tva gavorna ar samma person och ska summeras');
  assert.equal(traffar()[0].name, 'Omar 🔥', 'det SENAST kanda namnet ar det tittarna ser');
});

// ---- MVP överlever en omritning (2026-11-18) ---------------------------------------------------
// Att MVP visas är bara klassen mvp-active på noden. render() bygger en ny nod utan den, och en
// omritning kommer nästan alltid: triggern sparar vinnarens namn, Studion skickar layouten och
// OBS-källan ritar om. Davids rapport: "mvp kommer inte ut".
test('en omritning medan MVP visas släcker den inte — och den kommer inte tillbaka efter sin tid', () => {
  const widgets = [mvpWidget('mvp1', { mvpDuration: 7 })];
  const h = createDom({ state: { widgets, projectName: 'mvp' } });
  h.load('overlay-sanitize.js');
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(`state.widgets.length=0;state.widgets.push(${JSON.stringify(widgets[0])});
    window.__rita=()=>{document.querySelectorAll('.battle-mvp').forEach(n=>n.remove());const n=document.createElement('div');n.className='widget battle-mvp';n.dataset.id='mvp1';document.body.append(n)};
    render=function(){window.__rita()};
    window.triggerBattleMvp=()=>{document.querySelector('.battle-mvp').classList.add('mvp-active')};
    window.__rita();`);
  h.load('battle-mvp-session.js');
  const aktiv = () => h.document.querySelector('.battle-mvp').classList.contains('mvp-active');

  h.window.triggerBattleMvp({ name: 'omar', score: 1200 });
  assert.equal(aktiv(), true, 'kontrollmätning: MVP tändes');
  assert.equal(h.window.VyraBattleMvp.visas().join(), 'mvp1');

  run('render()');
  assert.equal(aktiv(), true, 'omritningen släckte MVP');

  // Efter visningstiden: en omritning får inte tända den igen.
  const riktig = h.window.Date.now;
  h.window.Date.now = () => riktig() + 8000;
  try {
    run('render()');
    assert.equal(aktiv(), false, 'MVP tändes igen efter att visningstiden gått ut');
    assert.equal(h.window.VyraBattleMvp.visas().length, 0);
  } finally { h.window.Date.now = riktig; }
});

// ---- battle_started flera gånger i samma match (hittat med slumpade matcher 2026-12-29) ----------
test('en upprepad start mitt i matchen korar ingen och tappar inga gåvor', () => {
  const { skicka, traffar } = boot(), m = { battleId: 'm1' };
  skicka(battle('battle_started', m)); skicka(gava('anna', 30));
  skicka(battle('battle_started', m)); skicka(gava('bo', 20)); skicka(gava('anna', 40));
  skicka(battle('battle_finished', m));
  assert.equal(traffar().length, 1);
  assert.deepEqual([traffar()[0].name, traffar()[0].score], ['anna', 70]);
});
test('en sen start efter slutet öppnar inte matchen igen', () => {
  const { h, skicka, traffar } = boot(), m = { battleId: 'm1' };
  skicka(battle('battle_started', m)); skicka(battle('battle_finished', m)); skicka(battle('battle_started', m));
  assert.equal(h.window.VyraBattleMvp.aktiv(), false);
  skicka(gava('sen', 500)); skicka(battle('battle_started', { battleId: 'm2' }));
  assert.equal(traffar().length, 0);
  assert.equal(h.window.VyraBattleMvp.aktiv(), true, 'nästa match öppnas som vanligt');
});
