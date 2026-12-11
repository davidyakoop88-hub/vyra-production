'use strict';
// SÄNDNINGENS SPRÅK (vyra-sprak-sandning.js, 2026-12-11): texten i widgetarna följer studions SV/EN,
// på duken och i OBS-utgången.
//
// Kraven:
//   * studion skriver valet i layouten (state.sandningsSprak) — bara när det skiljer sig, och en
//     svensk layout får aldrig fältet,
//   * overlayn (ingen VyraLang, eget localStorage) läser fältet ur layouten den fått från molnet,
//     och byter språk när en ny layout ritas,
//   * bara widgetarnas egen text översätts, med widgetordlistan och som HEL sträng: tittarnamn,
//     egna titlar och studions chrome rörs inte, och en tittares chattrad blir aldrig översatt
//     av en chrome-post,
//   * text som ritas senare (en alert, en ny etta) översätts också,
//   * canvas: fillText, strokeText och measureText får samma översatta sträng,
//   * tillbaka till svenska återställer texten.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const vanta = w => new Promise(r => w.setTimeout(r, 0));

const STUDIO_HTML = las('studio.html');
const UTOM = (STUDIO_HTML.match(/data-sprak-utom="([^"]+)"/) || [])[1] || '';

const DUK = `<!doctype html><html lang="sv" data-sprak-utom="${UTOM}"><head></head><body>
  <header><button id="chrome">FLEST HJÄRTAN</button></header>
  <div class="canvas">
    <div class="widget" id="topp"><h2>FLEST HJÄRTAN</h2><span class="namn">Anna</span><small>av 250 · 170 kvar</small>
      <i title="Gåvoburk"></i></div>
    <div class="widget" id="egen"><h2>Kvällens kung</h2><p class="chatt">Guld</p></div>
  </div></body></html>`;

function sida({ overlay = false, sprak = 'sv', layout = {}, html = DUK } = {}) {
  const dom = new JSDOM(html, { url: 'http://localhost/studio.html' + (overlay ? '?overlay=1' : ''), runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  const ritat = [];
  // En minsta 2D-kontext: jsdom har ingen canvas, och provet vill bara se vilken sträng som når den.
  w.eval(`window.CanvasRenderingContext2D = function () {};
    CanvasRenderingContext2D.prototype.fillText = function (t) { window.__ritat.push(['fill', t]); };
    CanvasRenderingContext2D.prototype.strokeText = function (t) { window.__ritat.push(['stroke', t]); };
    CanvasRenderingContext2D.prototype.measureText = function (t) { window.__ritat.push(['measure', t]); return { width: t.length }; };`);
  w.__ritat = ritat;
  w.__skrivet = [];
  w.eval(`var state = ${JSON.stringify({ widgets: [{ id: 'topp' }], ...layout })};
    var renderingar = 0; function render() { renderingar++; }
    window.VyraSessionState = { writeActive(k, v) { window.__skrivet.push([k, v]); return Promise.resolve({ ok: true }); } };`);
  if (!overlay) {
    w.localStorage.setItem('vyra-sprak', sprak);
    w.eval(las('vyra-sprak-en.js'));
    w.eval(las('vyra-sprak-studio-en.js'));
    w.eval(las('vyra-sprak-panel-en.js'));
    w.eval(las('vyra-sprak.js'));
  }
  w.eval(las('vyra-sprak-widget-en.js'));
  w.eval(las('vyra-sprak-sandning.js'));
  return w;
}
const txt = (w, sel) => w.document.querySelector(sel).textContent;

test('studion på engelska: widgettexten blir engelska, valet skrivs i layouten', async () => {
  const w = sida({ sprak: 'en' });
  await vanta(w);
  assert.equal(w.VyraSandningSprak.current(), 'en');
  assert.equal(txt(w, '#topp h2'), 'TOP LIKES');
  assert.equal(txt(w, '#topp small'), 'of 250 · 170 left', 'mönster med siffror');
  assert.equal(w.document.querySelector('#topp i').getAttribute('title'), 'Gift jar');
  assert.equal(w.eval('state.sandningsSprak'), 'en');
  assert.equal(w.__skrivet.length, 1, 'layouten sparas en gång');
  assert.equal(JSON.parse(w.__skrivet[0][1]).sandningsSprak, 'en', 'det som sparas till molnet bär språket');
  assert.equal(w.__skrivet[0][0], 'vyra-state');
  assert.equal(w.document.documentElement.getAttribute('data-sandning-sprak'), 'en');
});

test('tittarnamn, egna titlar och chattrader rörs aldrig — bara widgetordlistan, hela strängar', async () => {
  const w = sida({ sprak: 'en' });
  await vanta(w);
  assert.equal(txt(w, '#topp .namn'), 'Anna');
  assert.equal(txt(w, '#egen h2'), 'Kvällens kung', 'en titel streamern skrivit själv står kvar');
  // "Guld" står i studions chrome-ordlista ("Gold"). En tittare som skriver Guld ska synas som Guld.
  assert.equal(w.VyraLang.t('Guld'), 'Gold', 'förutsättning: chrome-ordlistan känner ordet');
  assert.equal(txt(w, '#egen .chatt'), 'Guld');
});

test('studions chrome utanför widgetarna rörs inte av sändningens översättare', async () => {
  const w = sida({ overlay: true, layout: { sandningsSprak: 'en' } });
  await vanta(w);
  w.render();
  assert.equal(txt(w, '#chrome'), 'FLEST HJÄRTAN', 'utanför .widget är det vyra-sprak.js som bestämmer');
  assert.equal(txt(w, '#topp h2'), 'TOP LIKES');
});

test('svensk studio skriver aldrig fältet i layouten', async () => {
  const w = sida({ sprak: 'sv' });
  await vanta(w);
  w.render();
  assert.equal(w.eval('"sandningsSprak" in state'), false);
  assert.equal(w.__skrivet.length, 0, 'ingen sparning bara för att studion öppnades');
  assert.equal(txt(w, '#topp h2'), 'FLEST HJÄRTAN');
});

test('tillbaka till svenska: texten återställs och fältet tas bort ur layouten', async () => {
  const w = sida({ sprak: 'en' });
  await vanta(w);
  assert.equal(txt(w, '#topp h2'), 'TOP LIKES');
  w.VyraLang.set('sv');
  await vanta(w);
  assert.equal(w.VyraSandningSprak.current(), 'sv');
  assert.equal(txt(w, '#topp h2'), 'FLEST HJÄRTAN');
  assert.equal(txt(w, '#topp small'), 'av 250 · 170 kvar');
  assert.equal(w.eval('"sandningsSprak" in state'), false);
  assert.equal(w.__skrivet.length, 2);
  assert.ok(w.eval('renderingar') >= 1, 'duken ritas om så att canvas och JS-text följer med');
});

test('overlayn läser språket ur layouten den fått — och byter när en ny layout ritas', async () => {
  const w = sida({ overlay: true });
  await vanta(w);
  assert.equal(w.VyraLang, undefined, 'overlayn har ingen studiochrome och ingen VyraLang');
  assert.equal(txt(w, '#topp h2'), 'FLEST HJÄRTAN', 'utan fält: svenska');
  // Molnet levererar en ny layout (cloud-sync apply muterar state och kör render()).
  w.eval('state.sandningsSprak = "en"');
  w.render();
  assert.equal(txt(w, '#topp h2'), 'TOP LIKES');
  assert.equal(w.__skrivet.length, 0, 'overlayn skriver aldrig layouten');
  w.eval('delete state.sandningsSprak');
  w.render();
  assert.equal(txt(w, '#topp h2'), 'FLEST HJÄRTAN');
});

test('text som ritas senare översätts också — en alert, en omritad widget', async () => {
  const w = sida({ overlay: true, layout: { sandningsSprak: 'en' } });
  await vanta(w);
  w.render();
  const ny = w.document.createElement('div');
  ny.className = 'widget';
  ny.innerHTML = '<b>SKICKADE ROSE ×3</b><em>NY FÖLJARE</em>';
  w.document.querySelector('.canvas').append(ny);
  await vanta(w);
  assert.equal(ny.querySelector('b').textContent, 'SENT ROSE ×3');
  assert.equal(ny.querySelector('em').textContent, 'NEW FOLLOWER');
  // En widget som skriver om sin text med textContent.
  w.document.querySelector('#topp h2').textContent = 'MÅL NÅTT!';
  await vanta(w);
  assert.equal(txt(w, '#topp h2'), 'GOAL REACHED!');
});

test('en widget som skriver tillbaka sin svenska text låser inte sidan', async () => {
  const w = sida({ overlay: true, layout: { sandningsSprak: 'en' } });
  await vanta(w);
  w.render();
  const h = w.document.querySelector('#topp h2');
  let varv = 0;
  new w.MutationObserver(() => { if (h.textContent !== 'FLEST HJÄRTAN' && varv++ < 5000) h.textContent = 'FLEST HJÄRTAN'; })
    .observe(h, { childList: true, characterData: true, subtree: true });
  h.textContent = 'FLEST HJÄRTAN';
  for (let i = 0; i < 20; i++) await vanta(w);
  assert.ok(varv < 5000, 'slingan bröts av återkopplingsskyddet (' + varv + ' varv)');
});

test('canvas: ritning och mätning gäller samma engelska sträng', async () => {
  const w = sida({ overlay: true, layout: { sandningsSprak: 'en' } });
  await vanta(w);
  w.render();
  const ctx = new w.CanvasRenderingContext2D();
  ctx.measureText('Skriv !med i chatten för att vara med');
  ctx.fillText('Skriv !med i chatten för att vara med', 0, 0);
  ctx.strokeText('KULRACE', 0, 0);
  ctx.fillText('Anna', 0, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(w.__ritat)), [
    ['measure', 'Type !med in chat to join'],
    ['fill', 'Type !med in chat to join'],
    ['stroke', 'MARBLE RACE'],
    ['fill', 'Anna'],
  ]);
  w.eval('delete state.sandningsSprak');
  w.render();
  ctx.fillText('KULRACE', 0, 0);
  assert.deepEqual([...w.__ritat.at(-1)], ['fill', 'KULRACE'], 'svenska ritas orörd');
});

test('widgetordlistan: engelska värden, inga tomma poster, mönstren ger engelska', () => {
  const w = new JSDOM('', { runScripts: 'outside-only' }).window;
  w.eval(las('vyra-sprak-widget-en.js'));
  const { text, monster } = w.VyraSprakWidgetEn;
  assert.ok(Object.keys(text).length > 200);
  for (const [sv, en] of Object.entries(text)) {
    assert.ok(typeof en === 'string' && en.trim(), sv + ' saknar översättning');
    // !med, !fiska … är chattkommandon tittarna skriver — de är desamma på båda språken.
    assert.doesNotMatch(en.replace(/!\S+( tjej| kille)?/g, ''), /[åäöÅÄÖ]/, `"${sv}" → "${en}" är inte engelska`);
  }
  const prov = { 'SKICKADE GALAXY ×5': 'SENT GALAXY ×5', 'ca 1 999 min kvar': 'about 1 999 min left', '1 av 50 med': '1 of 50 joined',
    'I KÖN · 3': 'IN QUEUE · 3', '1 dragare': '1 puller', '4 dragare': '4 pullers', '0% KLART': '0% DONE',
    'FANNIVÅ 12': 'FAN LEVEL 12', 'ROND • 01': 'ROUND • 01', 'Gus har guldbete till': 'Gus has golden bait for',
    'önskad av Tittare': 'requested by Viewer', 'Önskad av tittare2': 'Requested by viewer2',
    'Matchen börjar när 2 till står i kön': 'The match starts when 2 more join the queue',
    '4,4 mn': '4.4M', '12 tn': '12K', '3,1 kg': '3.1 kg' };
  for (const [sv, en] of Object.entries(prov)) {
    const m = monster.find(([re]) => re.test(sv));
    assert.ok(m, 'inget mönster för ' + sv);
    assert.equal(sv.replace(m[0], m[1]), en);
  }
});

test('laddningen: ordlistan före översättaren, och även i overlay-läget', () => {
  const media = las('media.js');
  const rad = media.split('\n').find(r => r.startsWith('Promise') && r.includes('vyra-sprak-sandning.js'));
  assert.ok(rad, 'media.js laddar vyra-sprak-sandning.js');
  assert.doesNotMatch(rad, /has\('overlay'\)\)return/, 'overlayn är där tittarna ser texten');
  assert.ok(rad.indexOf('vyra-sprak-widget-en.js') < rad.indexOf('vyra-sprak-sandning.js'));
  assert.match(rad, /onload/, 'översättaren laddas först när ordlistan finns');
});

test('Guardian Emblem talar sändningens språk i OBS', () => {
  const w = new JSDOM('', { url: 'http://localhost/studio.html?overlay=1', runScripts: 'outside-only' }).window;
  Object.defineProperty(w.navigator, 'language', { value: 'en-US', configurable: true });
  w.eval(las('guardian-emblem-fas.js'));
  const G = w.VyraGuardianEmblemFas;
  assert.equal(G.sprak({}), 'en', 'förutsättning: utan sändningsspråk gäller navigator som förut');
  w.VyraSandningSprak = { current: () => 'sv' };
  assert.equal(G.sprak({}), 'sv', 'en svensk sändning i en engelsk OBS-webbläsare är svensk');
  w.VyraSandningSprak = { current: () => 'en' };
  assert.equal(G.sprak({}), 'en');
  assert.equal(G.sprak({ guardianLang: 'sv' }), 'sv', 'widgetens uttryckliga val vinner');
});

test('startsidans demo följer sidans språk — den har ingen studio som skriver layouten', async () => {
  const forald = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/?lang=en', runScripts: 'outside-only' }).window;
  forald.eval(las('vyra-sprak-en.js'));
  forald.eval(las('vyra-sprak.js'));
  const dom = new JSDOM(DUK, { url: 'http://localhost/studio.html?overlay=1&demo=1', runScripts: 'outside-only' });
  const w = dom.window;
  Object.defineProperty(w, 'parent', { value: forald, configurable: true });
  w.eval('var state = { widgets: [] }; function render() {}');
  w.eval(las('vyra-sprak-widget-en.js'));
  w.eval(las('vyra-sprak-sandning.js'));
  await vanta(w);
  assert.equal(w.VyraSandningSprak.current(), 'en');
  assert.equal(txt(w, '#topp h2'), 'TOP LIKES');
  forald.VyraLang.set('sv');
  await vanta(w);
  assert.equal(w.VyraSandningSprak.current(), 'sv');
  assert.equal(txt(w, '#topp h2'), 'FLEST HJÄRTAN');
});
