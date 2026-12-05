'use strict';
// SPARADE LAYOUTER FÅR DE SVENSKA STANDARDTEXTERNA (svenska-standardtexter.js, David 2026-12-04).
//
// #883 översatte standardtexterna i fabriken, men en widget som redan låg i en sparad scen bar kvar
// den engelska texten. Migreringen byter ett textfält bara när det är exakt den gamla standardtexten
// för widgettypen, och bara en gång per widget (svDop).
//
// Gamla standardvärden: widget-defaults.snapshot.json är vad katalogen skapade före fabriken (och
// före #883) — historien, med engelska texter. Facit för det nya är fabriken som den ser ut nu.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const { TABELL, dop, dopAlla } = require(path.join(ROOT, 'svenska-standardtexter.js'));
const VyraWidgets = require(path.join(ROOT, 'widget-factory.js'));
const { CONTRACT } = require('./fixtures/catalog-variants.js');
const SNAPSHOT = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/widget-defaults.snapshot.json'), 'utf8'));

const kopia = o => JSON.parse(JSON.stringify(o));
const textfalt = typ => Object.keys(TABELL[typ] || {});

// Spellayoutens dopOm, som i spellayout.js: bara exakt det gamla temanamnet följt av " · ".
const TEMAN = VyraWidgets.variants('spellayout.tema');
const spel = {
  teman: TEMAN,
  dopOm(w) {
    const gammalt = { 'cyber-cherry': 'Cyber Cherry', fortnite: 'Fortnite' }[w.spelTema], tema = TEMAN[w.spelTema];
    if (gammalt && tema && w.title.startsWith(gammalt + ' · ')) w.title = tema.label + w.title.slice(gammalt.length);
  }
};

test('a: en sparad widget med gamla standardtexter får exakt fabrikens nya texter', () => {
  let provade = 0, bytte = 0;
  for (const row of CONTRACT) {
    const gammal = SNAPSHOT[row.key];
    if (!gammal || !TABELL[gammal.type]) continue;
    const ny = VyraWidgets.create(row.key, { values: row.values });
    const w = kopia(gammal);
    const andrat = dop(w, spel);
    if (andrat) bytte++;
    provade++;
    for (const f of textfalt(w.type)) {
      if (typeof gammal[f] !== 'string') continue;
      assert.equal(w[f], ny[f], `${row.key}: ${f} "${gammal[f]}" blev "${w[f]}", fabriken skapar "${ny[f]}"`);
    }
    // Flaggan sätts bara när något döptes om: en ritning utan byte får aldrig ändra state.
    assert.equal(w.svDop, andrat ? 1 : undefined, `${row.key}: svDop ska följa om något byttes`);
  }
  assert.ok(provade >= 40, `för få poster provades (${provade})`);
  assert.ok(bytte >= 30, `för få poster döptes om (${bytte})`);
});

test('a: exempel före och efter, och inget annat fält rörs', () => {
  const fore = { id: 'w1', type: 'templateTopLike', group: 'Top Likes', title: 'Top Likes', templateTitle: 'TOP LIKES',
    createdFrom: 'catalog:toplike', accent: '#ff447d', likeCount: 5 };
  const w = kopia(fore);
  assert.equal(dop(w), true);
  assert.deepEqual(w, Object.assign({}, fore, { title: 'Flest hjärtan', templateTitle: 'FLEST HJÄRTAN', svDop: 1 }));

  const fan = { id: 'w2', type: 'templateFanLevel', title: 'Fan Level Up', fanHeadline: 'FAN LEVEL UP', fanLevelLabel: 'FAN LEVEL', group: 'Fan Level Up' };
  dop(fan);
  assert.deepEqual([fan.title, fan.fanHeadline, fan.fanLevelLabel, fan.group], ['Ny fannivå', 'NY FANNIVÅ', 'FANNIVÅ', 'Fan Level Up']);

  const kampanj = { type: 'templateGiftCampaign', title: 'Gift Campaign', templateTitle: 'GIFT CAMPAIGN', campaignSubtitle: 'PUSH THE EVENT' };
  dop(kampanj);
  assert.deepEqual([kampanj.title, kampanj.templateTitle, kampanj.campaignSubtitle], ['Gåvokampanj', 'GÅVOKAMPANJ', 'HJÄLP OSS I MÅL']);

  const paket = { type: 'templateGloveSnipe', title: 'Cloud Fox BATTLE BOOST', gloveLabel: 'BATTLE BOOST', gloveName: 'FOX STRIKE' };
  dop(paket);
  assert.deepEqual([paket.title, paket.gloveLabel, paket.gloveName], ['Molnräven MATCHBOOST', 'MATCHBOOST', 'RÄVATTACK']);
});

test('a: spellayoutens delar — temat döps av dopOm, suffixet här', () => {
  const gifter = { type: 'templateTopGift', spelTema: 'cyber-cherry', title: 'Cyber Cherry · Top Gifter', templateTitle: 'TOP GIFTER' };
  dop(gifter, spel);
  assert.deepEqual([gifter.title, gifter.templateTitle], ['Cyberkörsbär · Toppgivare', 'TOPPGIVARE']);
  const kampanj = { type: 'templateGiftCampaign', spelTema: 'fortnite', title: 'Fortnite · Gift Campaign' };
  dop(kampanj, spel);
  assert.equal(kampanj.title, 'Battle Royale · Gåvokampanj');
  // Utan spellayout.js väntar delen oflaggad — annars hade prefixet aldrig bytts.
  const vantar = { type: 'templateTopGift', spelTema: 'fortnite', title: 'Fortnite · Top Gifter' };
  assert.equal(dop(vantar, null), false);
  assert.equal(vantar.title, 'Fortnite · Top Gifter');
  assert.equal('svDop' in vantar, false);
});

test('b: text användaren själv skrivit rörs aldrig', () => {
  const egna = [
    { type: 'templateTopLike', title: 'Top Likes ikväll', templateTitle: 'top likes' },
    { type: 'templateTopLike', title: 'Mina hjärtan', templateTitle: 'TOP LIKES!' },
    { type: 'templateFanLevel', title: 'Fan Level Up ', fanHeadline: 'FAN LEVEL UP 2', fanLevelLabel: 'Fan Level' },
    { type: 'templateGiftCampaign', title: 'gift campaign', campaignSubtitle: 'PUSH THE EVENT NOW' },
    // Rätt text men fel typ: "Top Likes" är bara standard för Top Like.
    { type: 'templateTopGift', title: 'Top Likes', templateTitle: 'TOP LIKES' },
    // Fält som inte står i tabellen rörs inte heller, inte ens med en gammal standardtext i sig.
    { type: 'templateTopLike', group: 'Top Likes', dataName: 'Top Likes', customText: 'TOP LIKES' },
  ];
  for (const fore of egna) {
    const w = kopia(fore);
    assert.equal(dop(w), false, JSON.stringify(fore));
    delete w.svDop;
    assert.deepEqual(w, fore);
  }
  // En typ utan standardtexter här rörs inte alls, och flaggas inte.
  const video = { type: 'video', title: 'Top Likes' };
  dop(video);
  assert.deepEqual(video, { type: 'video', title: 'Top Likes' });
});

test('c: en gång — idempotent, och den som döper tillbaka får behålla sin text', () => {
  // En ny (redan svensk) widget som streamern själv döper till en gammal standardtext rörs inte heller,
  // och flaggas då så att texten står kvar efter nästa laddning.
  const ny = { type: 'templateTopLike', title: 'Flest hjärtan', templateTitle: 'FLEST HJÄRTAN' };
  assert.equal(dopAlla([ny]), false);
  assert.equal('svDop' in ny, false, 'en ritning utan byte ska inte ändra widgeten');
  ny.title = 'Top Likes';
  assert.equal(dopAlla([ny]), false);
  assert.equal(ny.title, 'Top Likes');
  assert.equal(ny.svDop, 1);

  const lista = [{ type: 'templateTopLike', title: 'Top Likes', templateTitle: 'TOP LIKES' },
    { type: 'templateBattleMvp', title: 'Battle MVP' }];
  assert.equal(dopAlla(lista), true);
  const efterForsta = kopia(lista);
  assert.equal(dopAlla(lista), false);
  assert.deepEqual(lista, efterForsta);
  lista[0].title = 'Top Likes';
  lista[1].title = 'Battle MVP';
  assert.equal(dopAlla(lista), false);
  assert.deepEqual([lista[0].title, lista[1].title], ['Top Likes', 'Battle MVP']);
});

test('d: widgetar som redan är svenska rörs inte (fabrikens nya utfall är en fixpunkt)', () => {
  let provade = 0;
  for (const row of CONTRACT) {
    const ny = VyraWidgets.create(row.key, { values: row.values });
    const w = kopia(ny);
    assert.equal(dop(w, spel), false, `${row.key} ändrades fast den redan är svensk`);
    delete w.svDop;
    assert.deepEqual(w, ny, row.key);
    provade++;
  }
  assert.ok(provade >= 60);
});

test('tabellen: varje ny text är svensk och skiljer sig från den gamla', () => {
  for (const typ of Object.keys(TABELL)) for (const f of Object.keys(TABELL[typ])) for (const [g, n] of TABELL[typ][f]) {
    assert.notEqual(g, n, `${typ}.${f}: "${g}"`);
    assert.doesNotMatch(n, /\b(Top|Gift|Level|Goal|Fountain|Fireworks|Bubbles|Alert|Campaign|STRIKE|FANCLUB|BATTLE)\b/i, `${typ}.${f}: "${n}"`);
  }
});

test('spellayout.js: de gamla temanamnen är de engelska, inte de nya (annars döps inget om)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'spellayout.js'), 'utf8');
  const m = src.match(/const GAMLA_NAMN = Object\.freeze\((\{[\s\S]*?\})\);/);
  assert.ok(m, 'GAMLA_NAMN saknas i spellayout.js');
  const gamla = new Function('return ' + m[1])();
  for (const [id, gammalt] of Object.entries(gamla)) {
    assert.ok(TEMAN[id], id);
    assert.notEqual(gammalt, TEMAN[id].label, `${id}: GAMLA_NAMN är samma som det nya namnet`);
  }
});

test('svansen i media.js laddar migreringen i både studio och overlay', () => {
  const media = fs.readFileSync(path.join(ROOT, 'media.js'), 'utf8');
  const rad = media.split('\n').find(r => r.includes("'svenska-standardtexter.js?v="));
  assert.ok(rad, 'media.js laddar inte svenska-standardtexter.js');
  assert.doesNotMatch(rad, /overlay/, 'laddas inte i overlay-läget');
});
