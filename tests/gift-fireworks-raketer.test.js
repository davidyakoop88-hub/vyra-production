'use strict';
// GÅVORAKETERNA (fwTheme 'raketer'): GÅVAN ÄR RAKETEN, OCH EFTER SMÄLLEN SYNS AVSÄNDARENS PROFILBILD OCH NAMN.
//
// Davids design 2026-12-08 ("jag vill du ska bygga den giften flyger upp exploderar kommer tillbaka till
// profilbilden och sen profil namn under"). Ritas av en inbäddad sida (assets/gift-fireworks-raketer/)
// precis som November, så samma krav gäller: en gåva ger ett fyrverkeri, en serie ger en raket per gåva
// (högst 100), och hela animationen hinner spelas innan widgeten tonar ut.
//
// Sidans tidslinje (app.js):
//   raket k skjuts vid k x 0,5 s            (AVSTAND)
//   raketen flyger 1,05–1,35 s              (flyg i skjut)
//   gåvan växer 0,32 s i toppen och smäller (TOPP)
//   glittret är tillbaka 1,65 s efter smällen och blir profilbild + namn (SAMLA_TILL)
//   namnet står 1,25 s och tonar ut på 0,4 s (NAMN_KVAR, NAMN_UT)
// Talen nedan är app.js egna. Ändras de där måste de ändras här, och då faller provet med flit.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');

test.afterEach(async () => { await new Promise(setImmediate); closeAll(); });

const ROT = path.join(__dirname, '..');
const MAPP = path.join(ROT, 'assets/gift-fireworks-raketer');
const AVSTAND = .5, FLYG_MAX = 1.35, TOPP = .32, SAMLA_TILL = 1.65, NAMN_KVAR = 1.25, NAMN_UT = .4;
// När det sista namnet är framme, räknat från att den första raketen skjuts.
const sistaNamn = n => (n - 1) * AVSTAND + FLYG_MAX + TOPP + SAMLA_TILL;
const animationSlut = n => sistaNamn(n) + NAMN_KVAR + NAMN_UT;

const fw = (over = {}) => Object.assign({
  id: 'fw1', type: 'templateGiftFireworks', x: 36, y: 64, width: 360, title: 'Gåvofyrverkeri · Gåvoraketer',
  fwTheme: 'raketer', fwMin: 1
}, over);

function boot(widgets = [fw()]) {
  const h = createDom({ url: 'https://vyralive.app/studio.html?open=layout', state: { widgets, projectName: 'fw' } });
  h.load('overlay-sanitize.js');
  h.load('gift-fireworks.js');
  const run = src => { const s = h.document.createElement('script'); s.textContent = src; h.document.body.append(s) };
  run(`state.widgets.length=0;${widgets.map(w => `state.widgets.push(${JSON.stringify(w)})`).join(';')};view='editor';`);
  run(`document.querySelector('#view').innerHTML='<div class="editor-shell"><div class="canvas">'
    +state.widgets.map(wh).join('')+'</div></div>';`);
  h.run = run;
  return h;
}
const ramar = h => [...h.document.querySelectorAll('.gift-fireworks-fx iframe')];
const params = h => new URL(ramar(h)[0].src).searchParams;

test('den inbäddade sidan och gåvobilden finns, och tiderna är sidans egna', () => {
  for (const fil of ['widget.html', 'app.js', '0033_Ice_Cream_Cone.png'])
    assert.ok(fs.existsSync(path.join(MAPP, fil)), fil + ' saknas');
  const app = fs.readFileSync(path.join(MAPP, 'app.js'), 'utf8');
  assert.match(app, /const TOPP=\.32;/);
  assert.match(app, /SAMLA_TILL=1\.65;/);
  assert.match(app, /const NAMN_KVAR=1\.25,NAMN_UT=\.4;/);
  assert.match(app, /Number\(P\.get\('avstand'\)\)\|\|0\.5;/);
  assert.match(app, /const flyg=mellan\(1\.05,1\.35\)/);
  // Profilbilden och namnet ritas: namnet under bilden, i sidans egen duk.
  assert.match(app, /P\.get\('namn'\)/);
  assert.match(app, /P\.get\('profil'\)/);
  assert.match(app, /P\.get\('gava'\)/);
});

test('sidan ritar bara på sin duk: inga nätanrop, inget ljud, inget som skriver till föräldern', () => {
  const app = fs.readFileSync(path.join(MAPP, 'app.js'), 'utf8');
  for (const forbjudet of [/fetch\(/, /XMLHttpRequest/, /new Audio/, /AudioContext/, /parent\./, /top\./, /localStorage/, /innerHTML/])
    assert.doesNotMatch(app, forbjudet);
});

test('hela animationen hinner spelas: speltiden täcker uppstart, animation och uttoning', () => {
  const h = boot(), F = h.window.VyraFireworks;
  for (const n of [1, 2, 5, 10, 50, 99, 100]) {
    const speltid = F.durationFor({ combo: n }) / 1000;
    const behov = 0.8 + animationSlut(n) + 0.6;   // uppstart, animation, widgetens uttoning
    assert.ok(speltid >= behov - 1e-6, `antal ${n}: speltiden ${speltid.toFixed(2)} s räcker inte till ${behov.toFixed(2)} s`);
    assert.ok(speltid <= behov + 0.5, `antal ${n}: speltiden ${speltid.toFixed(2)} s är onödigt lång (behov ${behov.toFixed(2)} s)`);
  }
});

test('nästa fyrverkeri får starta när det sista namnet är framme, före speltidens slut', () => {
  const h = boot(), F = h.window.VyraFireworks;
  for (const n of [1, 10, 100]) {
    const topp = F.releaseFor({ combo: n }) / 1000, speltid = F.durationFor({ combo: n }) / 1000;
    assert.ok(topp >= 0.8 + sistaNamn(n), `antal ${n}: nästa får inte starta innan sista namnet är framme`);
    assert.ok(topp < speltid, `antal ${n}: platsen ska bli ledig före speltidens slut`);
  }
});

test('en gåva ger exakt ett fyrverkeri, och dubbletten tänder inget andra', () => {
  const h = boot();
  assert.notEqual(h.window.triggerGiftFireworks({ id: 'g1', combo: 1, username: 'Jokero', __test: true }), false);
  assert.equal(ramar(h).length, 1);
  assert.match(ramar(h)[0].src, /assets\/gift-fireworks-raketer\/widget\.html\?/);
  assert.equal(params(h).get('antal'), '1');
  h.window.triggerGiftFireworks({ id: 'g1', combo: 1, username: 'Jokero', __test: true });
  assert.equal(ramar(h).length, 1, 'dubbletten får inte tända ett andra fyrverkeri');
});

test('en serie på fem ger en sida med fem raketer; antalet följer antalet, inte värdet, och stannar vid 100', () => {
  const h = boot();
  h.window.triggerGiftFireworks({ id: 's1', repeatcount: 5, username: 'a', __test: true });
  assert.equal(ramar(h).length, 1);
  assert.equal(params(h).get('antal'), '5');
  const h2 = boot();
  h2.window.triggerGiftFireworks({ id: 'v1', combo: 1, diamonds: 30000, username: 'a', __test: true });
  assert.equal(params(h2).get('antal'), '1', 'en dyr gåva är fortfarande EN raket');
  const h3 = boot();
  h3.window.triggerGiftFireworks({ id: 'v2', combo: 400, username: 'a', __test: true });
  assert.equal(params(h3).get('antal'), '100');
});

test('avsändarens namn, gåvan och profilbilden följer med; bilder bara som http(s)', () => {
  const h = boot();
  h.window.triggerGiftFireworks({ id: 'b1', combo: 3, username: 'Jokero', giftImage: 'https://example.com/glass.png', profileImage: 'https://example.com/p.jpg', __test: true });
  const p = params(h);
  assert.equal(p.get('namn'), 'Jokero');
  assert.equal(p.get('gava'), 'https://example.com/glass.png');
  assert.equal(p.get('profil'), 'https://example.com/p.jpg');
  const h2 = boot();
  h2.window.triggerGiftFireworks({ id: 'b2', combo: 1, username: 'x'.repeat(200), profileImage: 'javascript:alert(1)', __test: true });
  const p2 = params(h2);
  assert.equal(p2.get('profil'), null, 'en osäker adress skickas inte vidare');
  assert.equal(p2.get('namn').length, 40, 'namnet kortas till 40 tecken');
  // Utan gåvobild i eventet flyger glasstruten, så raketen aldrig blir tom.
  assert.match(p2.get('gava'), /assets\/gift-fireworks-raketer\/0033_Ice_Cream_Cone\.png$/);
});

test('ramen är genomskinlig i studion och rutan stående 360 x 640', () => {
  const h = boot();
  h.window.triggerGiftFireworks({ id: 'r1', combo: 1, __test: true });
  assert.equal(ramar(h).length, 1);
  // Källan, inte jsdom: den skriver om stilen och tappar background:transparent.
  const js = fs.readFileSync(path.join(ROT, 'gift-fireworks.js'), 'utf8');
  const ram = js.match(/frame\.title='Gåvofyrverkeri · Gåvoraketer';[\s\S]*?frame\.style\.cssText='([^']*)'/);
  assert.ok(ram, 'Gåvoraketernas ram saknas');
  assert.match(ram[1], /color-scheme:normal/);
  assert.match(ram[1], /background:transparent/);
  assert.match(h.document.querySelector('[data-id="fw1"]').getAttribute('style'), /height:640px/);
  const sida = fs.readFileSync(path.join(MAPP, 'widget.html'), 'utf8');
  assert.doesNotMatch(sida, /color-scheme\s*:\s*dark/);
  assert.match(sida, /background:transparent/);
});

test('katalognyckeln ger Gåvoraketer, och November och Supernova är orörda', () => {
  const h = boot(), V = h.window.VyraWidgets;
  const rak = V.create('catalog:giftfireworks:raketer');
  assert.equal(rak.type, 'templateGiftFireworks');
  assert.equal(rak.fwTheme, 'raketer');
  assert.equal(rak.title, 'Gåvofyrverkeri · Gåvoraketer');
  assert.equal(rak.width, 360);
  for (const falt of ['fwColor', 'fwColor2', 'fwFont', 'fwTextColor', 'fwNovStil']) assert.equal(falt in rak, false, falt + ' ska inte finnas');
  assert.equal(V.create('catalog:giftfireworks:november').fwTheme, 'november');
  assert.equal(V.create('catalog:giftfireworks:supernova').fwTheme, 'supernova');
  assert.equal(Object.hasOwn(V.variants('giftfireworks.theme'), 'raketer'), false, 'inget av de sex dukstemana');
});

test('panelen visar bara det som gör något', () => {
  const h = boot();
  h.run("selected='fw1';window.__panel=props();");
  const panel = h.window.__panel;
  for (const id of ['testFw', 'fwCombo', 'fwMin', 'fwExcludeAnon', 'fwSound', 'fwVolumeUpp', 'fwVolumeSmall', 'propX', 'propY', 'propWidth'])
    assert.match(panel, new RegExp('id="' + id + '"'), id + ' saknas i panelen');
  for (const id of ['fwColor', 'fwColor2', 'fwTextColor', 'fwFont', 'fwNameFx', 'fwFinal', 'fwPreset', 'fwNovStil', 'inheritBrandKit'])
    assert.doesNotMatch(panel, new RegExp('id="' + id + '"'), id + ' gör ingenting för Gåvoraketer');
  assert.doesNotMatch(panel, /data-fw-theme-choice/);
});

test('katalogen har ett eget kort för Gåvoraketer bredvid November och dukstemana', () => {
  const h = boot();
  h.run("document.querySelector('.editor-shell').insertAdjacentHTML('afterbegin','<div class=\"widget-catalog\"></div>');bind();");
  const kort = h.document.querySelector('[data-catalog-key="catalog:giftfireworks:raketer"]');
  assert.ok(kort, 'kortet saknas');
  assert.equal(kort.hasAttribute('data-fw-theme'), false);
  assert.ok(h.document.querySelector('[data-catalog-key="catalog:giftfireworks:november"]'));
  assert.ok(h.document.querySelector('[data-catalog-key="catalog:giftfireworks:supernova"]'));
  h.run("state.widgets.length=0;document.querySelector('[data-catalog-key=\"catalog:giftfireworks:raketer\"]').click();window.__ny=state.widgets[state.widgets.length-1];");
  assert.equal(h.window.__ny.fwTheme, 'raketer');
});
