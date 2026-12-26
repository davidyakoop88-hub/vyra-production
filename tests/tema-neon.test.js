'use strict';
// TEMANA GREKISK NEON OCH KUNGLIGT BLÅ (vyra-tema-neon.js, vyra-tema-fontan.js, vyra-tema-neon-panel.js, 2026-12-24).
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
const ROT = path.join(__dirname, '..'), las = f => fs.readFileSync(path.join(ROT, f), 'utf8');
const VyraWidgets = require('../widget-factory.js');
const TEMAN = { grekisk: 'Tema · Grekisk neon', kung: 'Tema · Kungligt blå' };
const DELAR = ['topplista', 'toppgava', 'streak', 'mvp', 'fyrverkeri', 'fontan'];
test.afterEach(async () => { await new Promise(setImmediate); closeAll(); });

function boot(widgets) {
  const h = createDom({ url: 'https://vyralive.app/studio.html?open=layout', state: { widgets, projectName: 'tema' } });
  for (const f of ['overlay-sanitize.js', 'gift-fireworks.js', 'vyra-tema-fontan.js', 'vyra-tema-neon.js']) h.load(f);
  h.run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s); };
  h.run(`state.widgets.length=0;${widgets.map(w => `state.widgets.push(${JSON.stringify(w)})`).join(';')};view='editor';`);
  h.html = w => { h.run(`window.__ut=wh(${JSON.stringify(w)})`); return h.window.__ut; };
  return h;
}

test('alla sex delar har vyraTema, egen nyckel och samma bilder på disk', () => {
  for (const t of Object.keys(TEMAN)) for (const d of DELAR) {
    const w = VyraWidgets.create(`catalog:tema:${t}:${d}`);
    assert.equal(w.vyraTema, t); assert.equal(w.createdFrom, `catalog:tema:${t}:${d}`);
    if (w.title.includes('·')) assert.ok(w.title.endsWith(TEMAN[t].split('· ')[1]), w.title);
  }
  assert.throws(() => VyraWidgets.create('catalog:tema:grekisk:annat')); assert.throws(() => VyraWidgets.create('catalog:tema:rosa:mvp'));
  // Fontänen och fyrverkeriet sätter ihop namnen själva.
  for (const n of ['hjarta-1', 'hjarta-2', 'fjaril-1', 'fjaril-2', 'sten', 'ring-1', 'ring-2']) assert.ok(fs.existsSync(path.join(ROT, 'assets/tema/kung', n + '.webp')), n);
  for (const f of ['vyra-tema-neon.css'])
    for (const m of las(f).matchAll(/assets\/tema\/(?:grekisk|kung)\/[\w-]+\.webp/g)) assert.ok(fs.existsSync(path.join(ROT, m[0])), m[0]);
});

test('talen är korta och avrundas nedåt, och läses ur alla format listorna skriver', () => {
  const { kortTal, lasTal, bokstav } = boot([]).window.VyraTemaNeon;
  assert.deepEqual([0, 999, 1000, 71999, 999999, 1250000, 12000000].map(kortTal), ['0', '999', '1K', '71K', '999K', '1,2M', '12M']);
  assert.deepEqual(['♥ 48 200', '48\u00a0200', '1,2\u00a0mn', '0', '', '● 24', '×18'].map(lasTal), [48200, 48200, 1200000, 0, 0, 24, 18]);
  assert.deepEqual(['🔥leo', 'محمد', '  ', '_7x'].map(bokstav), ['L', 'م', '', '7']);
});

for (const TEMA of Object.keys(TEMAN)) test(TEMA + ': temat ritar sin egen rot med livekrokarna, och en widget utan tema går orörd genom kedjan', () => {
  const h = boot([]), W = k => Object.assign(VyraWidgets.create(`catalog:tema:${TEMA}:${k}`), { id: 'a' });
  const dom = html => { const d = h.document.createElement('div'); d.innerHTML = html; return d; };
  const lista = dom(h.html(W('topplista')));
  assert.equal(lista.querySelectorAll('.widget').length, 1); assert.equal(lista.querySelector('.widget').dataset.tema, TEMA);
  assert.equal(lista.querySelectorAll('.vyra-toplike .toplike-row strong').length, 3);
  for (const s of ['.vyra-flip', '.vyra-gift-face img', '.vyra-profile-face img', '.topgift-copy strong', '.topgift-copy em'])
    assert.ok(dom(h.html(W('toppgava'))).querySelector('.vyra-topgift ' + s), s);
  for (const s of ['.streak-gift-face img', '.streak-profile-face img', '.approved-streak-copy strong', '.approved-streak-copy b'])
    assert.ok(dom(h.html(W('streak'))).querySelector('.vyra-streak ' + s), s);
  const mvp = dom(h.html(W('mvp'))).querySelector('.battle-mvp');
  assert.ok(mvp.querySelector('h2')); assert.ok(mvp.querySelector('img').classList.contains('tn-foto'), 'rotens första bild är porträttet');
  assert.ok(dom(h.html(W('fontan'))).querySelector('.tn-fontan canvas'));
  const vanlig = VyraWidgets.create('catalog:likefountain');
  assert.doesNotMatch(h.html(vanlig), /vyra-tema-neon/);
});

test('panelen för MVP öppnas utan fel, och temat visar visningsnamnet', () => {
  assert.match(las('vyra-mvp-panel.js'), /medPost = w => !!\(w && w\.type === 'templateBattleMvp' && !w\.vyraTema/);
  assert.equal((las('gift-event-images.js').match(/\(widget\.vyraTema && detail\.name\) \|\| detail\.username/g) || []).length, 2);
  assert.match(las('gift-fireworks.js'), /\(fwTemaOf\(k\)&&d\.name\)\|\|d\.username/);
});

const sov = ms => new Promise(r => setTimeout(r, ms));
function duk(h) { h.run(`document.querySelector('#view').innerHTML='<div class="editor-shell"><div class="canvas">'+state.widgets.map(wh).join('')+'</div></div>';`); }

for (const TEMA of Object.keys(TEMAN)) test(TEMA + ': en tittare utan bild ärver aldrig förra personens ansikte, varken i listorna eller i temat', async () => {
  const tema = ['topplista', 'toppgava', 'streak', 'mvp'].map((d, i) => Object.assign(VyraWidgets.create(`catalog:tema:${TEMA}:${d}`), { id: 't' + i, rankingCycle: false }));
  const vanlig = Object.assign(VyraWidgets.create('catalog:toplike:prism-vertical'), { id: 'vanlig' });
  // De äldre designerna behöll förra givarens ansikte bredvid det nya namnet (rättat 2026-12-26).
  const aldre = ['catalog:topgift', 'catalog:topstreak', 'catalog:battlemvp:inferno'].map((k, i) => Object.assign(VyraWidgets.create(k), { id: 'aldre' + i }));
  const h = boot([...tema, vanlig, ...aldre]);
  // jsdom saknar fetch: utan den stannar live-leaderboard.js innan den börjar lyssna.
  h.window.fetch = () => Promise.resolve({ json: () => ({ events: [] }) });
  h.window.requestAnimationFrame = f => setTimeout(f, 16);
  h.load('gift-event-images.js'); h.load('live-leaderboard.js'); duk(h);
  const sand = d => h.window.dispatchEvent(new h.window.CustomEvent('vyra-live-event', { detail: Object.assign({ at: Date.now(), tillVarden: true }, d) }));
  const bild = s => h.document.querySelector(s).getAttribute('src');
  sand({ id: '1', type: 'like', count: 10, username: 'ett', name: 'Ett', profileImage: 'https://x.test/ett.jpg' });
  sand({ id: '2', type: 'gift', count: 2, diamonds: 20, username: 'ett', name: 'Ett', profileImage: 'https://x.test/ett.jpg', giftName: 'Rose' });
  h.window.triggerBattleMvp({ name: 'Ett', score: 1, profileImage: 'https://x.test/ett.jpg' });
  await sov(1500);
  for (const s of ['[data-id=vanlig] .toplike-row img:not(.pro-frame-art)', '[data-id=t0] .tn-foto', '[data-id=t1] .tn-foto', '[data-id=t2] .tn-foto', '[data-id=t3] .tn-foto', '[data-id=aldre0] .vyra-profile-face img', '[data-id=aldre1] .streak-profile-face img', '[data-id=aldre2] img']) assert.match(bild(s), /ett\.jpg/, s + ' ' + bild(s));
  sand({ id: '3', type: 'like', count: 90, username: 'tva', name: 'Två' });
  sand({ id: '4', type: 'gift', count: 9, diamonds: 9000, username: 'tva', name: 'Två', giftName: 'Lion' });
  h.window.triggerBattleMvp({ name: 'Två', score: 9 });
  await sov(1500);
  for (const s of ['[data-id=vanlig] .toplike-row img:not(.pro-frame-art)', '[data-id=t0] .tn-foto', '[data-id=t1] .tn-foto', '[data-id=t2] .tn-foto', '[data-id=t3] .tn-foto', '[data-id=aldre0] .vyra-profile-face img', '[data-id=aldre1] .streak-profile-face img', '[data-id=aldre2] img']) assert.match(bild(s), /test-profile/, s);
  // Det SYNLIGA lagret, inte bara datalagret.
  assert.match(h.document.querySelector('[data-id=t0] .tn-syn').textContent, /Två.*90/);
  assert.match(h.document.querySelector('[data-id=t1] .tn-syn').textContent, /Två.*1K/);
  assert.match(h.document.querySelector('[data-id=t2] .tn-syn').textContent, /9.*Två/);
});

test('växlingen mellan listor nollställer också bilden', () => {
  const h = boot([]), d = h.document.createElement('div');
  d.innerHTML = '<h3></h3><div class="toplike-row"><img src="ett.jpg"><strong></strong><em></em></div>';
  h.window.__d = d; h.window.VyraLeaderboard = { getTop: () => [{ name: 'Två', likes: 3 }] };
  h.run("visaRankingSteg({},__d,'likes','T','♥')");
  assert.match(d.querySelector('img').getAttribute('src'), /test-profile/);
});

test('fyrverkeriet släpper igenom klick, och en dold widget ritas dold', () => {
  const h = boot([]), W = k => Object.assign(VyraWidgets.create('catalog:tema:grekisk:' + k), { id: 'a' });
  assert.match(h.html(W('fyrverkeri')), /class="widget templateGiftFireworks tn-fyrverkeri/);
  assert.doesNotMatch(h.html(VyraWidgets.create('catalog:giftfireworks:raketer')), /tn-fyrverkeri/);
  assert.match(las('vyra-tema-neon.css'), /\.widget\.tn-fyrverkeri\{pointer-events:none!important\}/);
  assert.match(h.html(Object.assign(W('mvp'), { hidden: true })), /display:\s*none/);
});

test('ett namn med html i blir text', () => {
  const h = boot([]), d = h.document.createElement('div');
  d.innerHTML = h.html(Object.assign(VyraWidgets.create('catalog:tema:grekisk:mvp'), { id: 'm"><img id=x>', mvpName: '<img src=x onerror=alert(1)>' }));
  assert.equal(d.querySelector('#x'), null); assert.equal(d.querySelector('[onerror]'), null);
});

for (const TEMA of Object.keys(TEMAN)) test(TEMA + ' fyrverkeriet: temats sida, temats tider, och originalets orörda', () => {
  const app = las(`assets/tema/${TEMA}/fyrverkeri.js`);
  assert.match(app, /SAMLA_TILL=2\.2;/); assert.match(app, /const NAMN_KVAR=2\.6,NAMN_UT=\.5;/);
  for (const f of [/fetch\(/, /XMLHttpRequest/, /new Audio/, /AudioContext/, /parent\./, /localStorage/, /innerHTML/]) assert.doesNotMatch(app, f);
  assert.match(las(`assets/tema/${TEMA}/fyrverkeri.html`), /ljud\.js"><\/script>\s*<script src="fyrverkeri\.js/);
  for (const [w, sida] of [[VyraWidgets.create(`catalog:tema:${TEMA}:fyrverkeri`), `assets/tema/${TEMA}/fyrverkeri.html`], [VyraWidgets.create('catalog:giftfireworks:raketer'), 'assets/gift-fireworks-raketer/widget.html']]) {
    const h = boot([w]);
    h.run(`document.querySelector('#view').innerHTML='<div class="editor-shell"><div class="canvas">'+state.widgets.map(wh).join('')+'</div></div>';`);
    h.window.triggerGiftFireworks({ id: 'g', combo: 1, username: 'Nova', __test: true });
    assert.ok(h.document.querySelector('.gift-fireworks-fx iframe').src.includes(sida));
    const s = h.window.VyraFireworks.tiderFor(JSON.parse(JSON.stringify(w)), { combo: 5 }), langd = s.entre + s.visning + s.utgang;
    const tema = !!w.vyraTema, slut = 0.8 + 4 * 0.5 + 0.95 + 0.24 + (tema ? 2.2 + 2.6 + 0.5 : 1.65 + 1.25 + 0.4);
    assert.ok(langd / 1000 >= slut && langd / 1000 < slut + 1.2, `${langd} mot ${slut}`);
  }
});

for (const TEMA of Object.keys(TEMAN)) test(TEMA + ' fontänen: färska likes ger hjärtan, historik och andra händelser ger inga', () => {
  const w = Object.assign(VyraWidgets.create(`catalog:tema:${TEMA}:fontan`), { id: 'f' }), h = boot([w]), F = h.window.VyraTemaFontan;
  const sand = d => h.window.dispatchEvent(new h.window.CustomEvent('vyra-live-event', { detail: d }));
  sand({ type: 'gift', count: 5 }); sand({ type: 'like', count: 5, at: Date.now() - 60000 });
  assert.equal(F.antal('f'), 0);
  sand({ type: 'like', count: 5, at: Date.now() });
  assert.ok(F.antal('f') > 0);
  for (let i = 0; i < 40; i++) sand({ type: 'like', count: 15, at: Date.now() });
  assert.ok(F.antal('f') <= 75, 'kön har ett tak'); F.glom('f'); assert.equal(F.antal('f'), 0);
});

test('de klassiska fontänernas triggers rör inte temats fontän', () => {
  assert.equal((las('media.js').match(/w\.type==='templateLikeFountain'&&!w\.vyraTema\)|&&w\.fountainDesign!=='portal'&&!w\.vyraTema\)/g) || []).length, 3);
  assert.match(las('like-fountain-portal.js'), /!arPortal\(w\) && !w\.vyraTema/);
});

test('varje del har exakt en panelpost, och de vanliga widgetarna behåller sin', () => {
  const h = createDom({ url: 'https://vyralive.app/studio.html?open=layout' });
  const html = las('studio.html'), filer = [...html.matchAll(/<script src="(vyra-(?:panelregister|[\w-]+-panel)|toplike-ljusring-panel)\.js/g)].map(m => m[1] + '.js');
  assert.ok(filer.includes('vyra-tema-neon-panel.js') && html.indexOf('vyra-tema-neon-panel.js') < html.indexOf('vyra-panelordning.js'));
  filer.forEach(f => h.load(f));
  const R = h.window.VyraPanelregister;
  for (const t of Object.keys(TEMAN)) for (const d of DELAR) {
    const w = VyraWidgets.create(`catalog:tema:${t}:${d}`), p = R.hitta(w);
    assert.ok(p, d); assert.equal(p.marke(w), TEMAN[t]); assert.equal(p.katalognyckel(w), w.createdFrom);
  }
  for (const k of ['catalog:topgift:premium:neon', 'catalog:topstreak', 'catalog:likefountain', 'catalog:giftfireworks:raketer', 'catalog:battlemvp:celebration:gold-ribbon'])
    assert.doesNotMatch(R.hitta(VyraWidgets.create(k)).marke(VyraWidgets.create(k)), /^Tema · /, k);
});

test('Kungligt blå: kronan sitter bara på 1:an och MVP, fjärilsringen på resten', () => {
  const css = las('vyra-tema-neon.css');
  assert.match(css, /\.tn-mvp\[data-tema=kung\],\.vyra-tema-neon\[data-tema=kung\] \.tn-rad:first-child\{--ram:url\(assets\/tema\/kung\/ring-1\.webp\)/);
  assert.match(css, /\[data-tema=kung\] \.tn-rad\{--ram:url\(assets\/tema\/kung\/ring-2\.webp\)/);
  // Profilbilden i fyrverkeriet har ingen ram.
  assert.doesNotMatch(las('assets/tema/kung/fyrverkeri.js'), /ring-/);
});
