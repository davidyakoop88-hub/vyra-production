'use strict';
// TOP LIKE · NEONRAMAR (toplike-ljusring.js, skin 'ljusring'). Byggd med David på lekplatsen 2026-11-10 och
// flyttad hit "som den är". Provet vaktar det som gör designen till en Top Like och inte bara en bild:
//   * datalagret har exakt de byggstenar livedatan skriver i (strong, small, em med <i> först, ett foto),
//   * det synliga lagret följer datalagret — namn, antal, foto och dolda rader — och spelar omkörningen,
//   * kedjans öppningstagg står kvar (dold widget, position), och panelen har en egen post,
//   * alla 21 ramar och 12 fyrkantiga modeller har sina bilder och mått.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createDom, closeAll } = require('./helpers/dom-harness.js');
test.after(closeAll);
const ROT = path.join(__dirname, '..');

let harness = null;
function rigg() {
  if (harness) return harness;
  const h = createDom({ state: { widgets: [], projectName: 'toplike-ljusring' } });
  for (const f of ['vyra-panelregister.js', 'overlay-sanitize.js', 'toplike-design.js', 'topcoins-v2.js', 'toppoints-v2.js', 'toplike-studio.js', 'ranking-sixpack.js', 'toplike-ljusring-panel.js', 'toplike-ljusring.js']) h.load(f);
  h.window.dispatchEvent(new h.window.Event('load'));
  harness = h;
  return h;
}
const W = (extra = {}) => ({ id: 'tln-1', type: 'templateTopLike', x: 10, y: 20, width: 350, likeCount: 3, skin: 'ljusring', showTitle: true, templateTitle: 'TOP LIKE', ...extra });
function nod(w) {
  const h = rigg();
  const host = h.document.createElement('div');
  h.document.body.append(host);
  host.innerHTML = h.window.wh(w);
  const el = host.querySelector('[data-id]');
  assert.ok(el, 'widgeten renderades inte alls');
  return el;
}

test('skin ljusring ritas av Neonramar, utan Voltages klasser, med kedjans öppningstagg kvar', () => {
  const el = nod(W());
  assert.ok(el.classList.contains('tln') && el.classList.contains('vyra-toplike'), el.className);
  assert.ok(![...el.classList].some(k => /^(rk6|like-|skin-)/.test(k)), 'Voltages/Top Likes designklasser ska bort: ' + el.className);
  assert.equal(el.dataset.id, 'tln-1');
  assert.match(el.getAttribute('style'), /left:10px/);
  assert.ok(el.querySelector(':scope > .tl .tl-rubrik'), 'rubriken saknas');
  const dold = nod(W({ hidden: true }));
  assert.match(dold.getAttribute('style') + ' ' + dold.className, /display:\s*none|widget-hidden/, 'en dold widget ska vara dold även i den här designen');
});

test('datalagret har livedatans byggstenar: strong, small, em med <i> först och exakt ett foto per rad', () => {
  const rader = [...nod(W({ likeCount: 5 })).querySelectorAll(':scope > .tln-data > .toplike-row')];
  assert.equal(rader.length, 5);
  for (const r of rader) {
    assert.ok(r.querySelector('strong') && r.querySelector('small'), 'namn och handtag saknas');
    const em = r.querySelector('em');
    assert.equal(em.firstElementChild && em.firstElementChild.tagName, 'I', 'utan <i> först skriver skrivTal() "0 110" i stället för "110"');
    assert.equal(r.querySelectorAll('img:not(.pro-frame-art)').length, 1, 'livedatan tar radens första <img> som foto');
  }
  const syns = nod(W()).querySelectorAll(':scope > .tl img:not(.pro-frame-art):not(.tln-foto)');
  assert.equal(syns.length, 0, 'ramarnas bilder i det synliga lagret ska vara märkta pro-frame-art');
});

test('det synliga lagret följer datalagret: namn, antal, foto och dolda rader', () => {
  const h = rigg(), el = nod(W());
  const rader = el.querySelectorAll('.tln-data .toplike-row');
  rader[0].querySelector('strong').textContent = 'Anna';
  const em = rader[0].querySelector('em'); em.lastChild.nodeValue = ' 1 840';
  rader[0].querySelector('img').setAttribute('src', 'https://p16.tiktokcdn.com/anna.jpg');
  rader[2].style.setProperty('display', 'none', 'important');
  h.window.VyraTopLikeLjusring.synka(el, false);
  const p = el.querySelectorAll('.tl-plats');
  assert.equal(p[0].querySelector('.tl-namn').textContent, 'Anna');
  assert.equal(p[0].querySelector('.tl-antal').textContent, '1 840');
  assert.equal(p[0].querySelector('.tln-foto').getAttribute('src'), 'https://p16.tiktokcdn.com/anna.jpg');
  assert.equal(p[2].style.display, 'none', 'en rad utan person ska döljas även i det synliga lagret');
});

test('omkörningen syns: pil på den som klättrar och banderoll när ettan byts', () => {
  const h = rigg(), el = nod(W());
  const rader = el.querySelectorAll('.tln-data .toplike-row');
  const satt = namn => namn.forEach((n, i) => { rader[i].querySelector('strong').textContent = n; });
  satt(['Anna', 'Bo', 'Cia']); h.window.VyraTopLikeLjusring.synka(el, true);
  satt(['Cia', 'Anna', 'Bo']); h.window.VyraTopLikeLjusring.synka(el, true);
  const pil = el.querySelector('.tl-plats.p1 .tl-pil');
  assert.ok(pil, 'den som klättrade till ettan ska få en pil');
  assert.equal(pil.textContent, '▲ 2');
  assert.match(el.querySelector('.tl-banderoll').textContent, /NY ETTA!\s*Cia/);
});

// VÄXLA MELLAN LISTOR (David 2026-12-18, "lägg en till alla modeller"). Neonramar saknade valet i panelen,
// och påtvingad växling bytte bara talen: rubriken stod kvar på FLEST HJÄRTAN och ikonen blev "● 82 400 ❤".
test('Växla mellan listor: panelen har valet, och rubrik och ikon följer listan', () => {
  const h = rigg();
  const post = h.window.VyraPanelregister.hitta({ type: 'templateTopLike', skin: 'ljusring' });
  const falt = JSON.parse(JSON.stringify(post.kontroller.filter(k => /^(rankingCycle|cycle)/.test(k.falt || '')).map(k => k.falt)));
  assert.deepEqual([...falt], ['rankingCycle', 'cycleLikes', 'cycleCoins', 'cyclePoints', 'cycleSeconds']);
  const el = nod(W({ rankingCycle: true }));
  const rader = el.querySelectorAll('.tln-data .toplike-row');
  // Som media.js visaRankingSteg(): tecknet först i talet och listan på roten.
  const steg = (lista, tecken) => { rader.forEach((r, i) => { r.querySelector('em').textContent = tecken + ' ' + (900 - i * 100); }); el.dataset.cycleMode = lista; h.window.VyraTopLikeLjusring.synka(el, true); };
  steg('coins', '●');
  const rubrik = el.querySelector('.tl-rubrik'), antal = el.querySelector('.tl-antal');
  assert.equal(rubrik.textContent, 'FLEST MYNT');
  assert.equal(rubrik.querySelector('span').textContent, 'MYNT', 'sista ordet bär ramens färg');
  assert.equal(antal.textContent, '900', 'tecknet ska bort ur talet');
  assert.equal(antal.getAttribute('data-ikon'), '●');
  steg('points', '◆');
  assert.equal(rubrik.textContent, 'FLEST POÄNG');
  assert.equal(antal.getAttribute('data-ikon'), '◆');
  steg('likes', '♥');
  assert.equal(rubrik.textContent, 'FLEST HJÄRTAN');
  assert.equal(antal.getAttribute('data-ikon'), '❤', 'hjärtlistan behåller panelens egen ikon');
  assert.equal(antal.textContent, '900');
});

test('ett listbyte spelar ingen omkörning och ingen NY ETTA-banderoll', () => {
  const h = rigg(), el = nod(W({ rankingCycle: true }));
  const rader = el.querySelectorAll('.tln-data .toplike-row');
  const satt = (lista, namn) => { namn.forEach((n, i) => { rader[i].querySelector('strong').textContent = n; }); el.dataset.cycleMode = lista; h.window.VyraTopLikeLjusring.synka(el, true); };
  satt('likes', ['Anna', 'Bo', 'Cia']);
  satt('coins', ['Cia', 'Anna', 'Bo']);
  assert.equal(el.querySelector('.tl-banderoll'), null, 'myntlistans etta är ingen ny etta i hjärtlistan');
  assert.equal(el.querySelector('.tl-pil'), null);
  satt('coins', ['Bo', 'Cia', 'Anna']);
  assert.match(el.querySelector('.tl-banderoll').textContent, /NY ETTA!\s*Bo/, 'inom samma lista syns omkörningen som förut');
  satt('points', ['Cia', 'Bo', 'Anna']);
  assert.equal(el.querySelector('.tl-banderoll'), null, 'förra listans banderoll följer inte med till nästa lista');
});

// 2026-11-19, uppmätt med riktig TikTok-trafik: ett namn som måste krympas fick synken att gå varje
// bildruta för alltid (passningen skriver style, bevakaren lyssnade på style) och OBS-källan stod
// still. jsdom har ingen layout, så namnets bredd förfalskas: 300 px text i en ruta på 100 px.
test('ett långt namn krymps en gång och startar inte en ny synk varje bildruta', async () => {
  const h = rigg(), el = nod(W());
  const vanta = ms => new Promise(r => setTimeout(r, ms));
  await vanta(80);
  for (const n of el.querySelectorAll('.tl-namn')) {
    Object.defineProperty(n, 'clientWidth', { configurable: true, get: () => 100 });
    Object.defineProperty(n, 'scrollWidth', { configurable: true, get: () => 300 });
  }
  const tl = el.querySelector(':scope > .tl');
  let synkar = 0;
  const riktig = tl.querySelectorAll.bind(tl);
  tl.querySelectorAll = q => { if (q === '.tl-plats') synkar += 1; return riktig(q); };   // synka() frågar efter platserna en gång per varv
  el.querySelector('.tln-data .toplike-row strong').textContent = 'عـــــــــــــاصـــــــــ👑م med ett väldigt långt namn';
  await vanta(400);
  const namn = el.querySelector('.tl-plats .tl-namn');
  assert.ok(namn.textContent.includes('väldigt långt'), 'namnet ska ha nått det synliga lagret');
  assert.ok(namn.classList.contains('tva-rader'), 'ett namn som inte får plats ens krympt ska få två rader');
  assert.ok(synkar >= 1 && synkar <= 2, `synken ska gå en gång för namnbytet, inte varje bildruta — den gick ${synkar} gånger på 0,4 s`);
  const fore = synkar;
  namn.style.setProperty('font-size', '11px', 'important');   // det synliga lagrets egna skrivningar
  await vanta(200);
  assert.equal(synkar, fore, 'en stiländring i det synliga lagret får inte starta en synk');
  el.querySelectorAll('.tln-data .toplike-row strong')[1].textContent = 'Bo';
  await vanta(200);
  assert.equal(synkar, fore + 1, 'en ändring i datalagret ska fortfarande synkas');
});

test('panelens val styr utseendet: läge, ram, form, namnstil, glans, lutning och visa-rutorna', () => {
  const el = nod(W({ tlnLage: 'hoger', tlnRam: 'guld', tlnForm: 'fyrkant', tlnFyr: 'kristall', tlnNamnstil: '3d', tlnGlans: 'svep', tlnLut: 30, showRank: false }));
  const tl = el.querySelector(':scope > .tl');
  for (const k of ['lage-hoger', 'form-fyrkant', 'fyr-kristall', 'namnstil-3d', 'glans-svep', 'utan-plats']) assert.ok(tl.classList.contains(k), 'saknar ' + k);
  assert.match(tl.getAttribute('style'), /--tl-farg:#ffae1a/);
  assert.match(tl.getAttribute('style'), /--tl-lut:-30deg/, 'höger sida speglar lutningen in mot mitten');
  const okant = nod(W({ tlnLage: 'finns-inte', tlnRam: '<script>' })).querySelector(':scope > .tl');
  assert.ok(okant.classList.contains('lage-pall') && /--tl-farg:#3d7bff/.test(okant.getAttribute('style')), 'okända värden faller tillbaka på standard');
});

test('alla 21 ramar har sina bilder och ringband, och alla 12 fyrkantiga modeller har CSS', () => {
  const T = rigg().window.VyraTopLikeLjusring;
  assert.equal(Object.keys(T.RAMAR).length, 21);
  for (const [k, r] of Object.entries(T.RAMAR)) {
    assert.ok(r.band[0] > .3 && r.band[0] < r.band[1] && r.band[1] < 1, k + ': ringbandet');
    if (r.kod) continue;
    for (const del of ['', '-ring', '-golv']) assert.ok(fs.existsSync(path.join(ROT, 'assets/images/toplike-ljusring', `ram-${r.n}${del}.png`)), `${k}: ram-${r.n}${del}.png saknas`);
  }
  const css = fs.readFileSync(path.join(ROT, 'toplike-ljusring.css'), 'utf8');
  for (const m of Object.keys(T.FYRMODELLER)) if (m !== 'neon') assert.ok(css.includes('.fyr-' + m), 'CSS saknas för fyrkantig modell ' + m);
  assert.doesNotMatch(css, /@keyframes tl-/, 'animationerna ska heta tln-… så att de inte krockar');
});

test('fabriken: catalog:toplike:ljusring ger Neonramar med rubrik och topp 3 på pall', () => {
  const h = rigg();
  const w = h.window.VyraWidgets.create('catalog:toplike:ljusring');
  assert.equal(w.skin, 'ljusring');
  assert.equal(w.showTitle, true);
  assert.equal(w.likeCount, 3);
  assert.equal(w.tlnLage, 'pall');
});

test('studio.html laddar Neonramar efter ranking-sixpack.js', () => {
  const html = fs.readFileSync(path.join(ROT, 'studio.html'), 'utf8');
  const a = html.indexOf('ranking-sixpack.js?v='), b = html.indexOf('toplike-ljusring.js?v=');
  assert.ok(a > 0 && b > a, 'toplike-ljusring.js ska laddas efter ranking-sixpack.js (wh-omslaget ligger utanför)');
  // spellayout.js har rang 3 och lindar bara in sig om den yttersta har lägre rang: laddas Neonramar (3.5)
  // först ritas Gaming overlay inte alls (CI 2026-11-11).
  const s = html.indexOf('spellayout.js?v=');
  assert.ok(s > 0 && b > s, 'toplike-ljusring.js ska laddas efter spellayout.js');
  const js = fs.readFileSync(path.join(ROT, 'toplike-ljusring.js'), 'utf8');
  assert.match(js, /const RANG = 3\.5;/);
  assert.ok(html.includes('toplike-ljusring.css?v='));
});

// ETT KATALOGKORT PER LÄGE (David 2026-11-11). Förut fanns ett kort, och de fyra andra lägena syntes
// först i panelen efter att widgeten lagts till.
test('fabriken: varje läge har en egen katalognyckel, och pall behåller den ursprungliga', () => {
  const h = rigg();
  const skapa = k => h.window.VyraWidgets.create(k);
  assert.equal(skapa('catalog:toplike:ljusring').tlnLage, 'pall');
  for (const l of ['vanster', 'hoger']) {
    const w = skapa('catalog:toplike:ljusring:' + l);
    assert.equal(w.tlnLage, l);
    assert.equal(w.skin, 'ljusring');
    assert.equal(w.likeCount, 3);
  }
  assert.equal(skapa('catalog:toplike:ljusring:pall').tlnLage, 'pall');
  assert.throws(() => skapa('catalog:toplike:ljusring:snett'), /okänt led/);
  assert.throws(() => skapa('catalog:toplike:voltage:liggande'), /okänt led/, 'bara Neonramar tar ett andra led');
});

// LIGGANDE OCH STÅENDE ÄR BORTTAGNA (David 2026-12-19: "ta bort de från vyra"). De gamla nycklarna ger en
// Neonramar på pall, inte ett fel, och en sparad widget i ett av lägena ritas som pall.
test('Liggande och Stående finns inte längre: gamla nycklar och sparade widgetar blir pall', () => {
  const h = rigg();
  const T = h.window.VyraTopLikeLjusringTabeller;
  assert.equal(JSON.stringify(Object.keys(T.LAGEN)), JSON.stringify(['pall', 'vanster', 'hoger']));
  for (const l of ['liggande', 'staende']) {
    const w = h.window.VyraWidgets.create('catalog:toplike:ljusring:' + l);
    assert.equal(w.tlnLage, 'pall', l);
    assert.equal(w.x, 40, l);
    assert.equal(w.width, 350, l);
    const tl = nod(W({ tlnLage: l })).querySelector(':scope > .tl');
    assert.ok(tl.classList.contains('lage-pall') && !tl.classList.contains('lage-' + l), l + ' ska ritas som pall');
  }
  // Panelens "Läge" byggs ur samma tabell, så valen där är bara de tre.
  assert.match(fs.readFileSync(path.join(ROT, 'toplike-ljusring-panel.js'), 'utf8'), /falt: 'tlnLage', etikett: 'Läge', alternativ: alt\(LAGEN\)/);
  const css = fs.readFileSync(path.join(ROT, 'toplike-ljusring.css'), 'utf8');
  assert.doesNotMatch(css, /lage-(liggande|staende)/, 'stilen för de borttagna lägena ska vara borta');
});

test('fabrikens lägen är panelens lägen', () => {
  const fabrik = fs.readFileSync(path.join(ROT, 'widget-factory.js'), 'utf8');
  const panel = fs.readFileSync(path.join(ROT, 'toplike-ljusring-panel.js'), 'utf8');
  const iFabrik = fabrik.match(/NEONRAM_LAGEN = new Set\(\[([^\]]+)\]\)/)[1].match(/[a-z]+/g).sort();
  const iPanel = panel.match(/const LAGEN = \{([^}]+)\}/)[1].match(/([a-z]+):/g).map(s => s.slice(0, -1)).sort();
  assert.deepEqual(iFabrik, iPanel);
});

test('katalogen: ett kort per läge utom Liggande och Stående, och miniatyren centreras i sin ruta', () => {
  const js = fs.readFileSync(path.join(ROT, 'toplike-ljusring.js'), 'utf8');
  // David 2026-12-19: "ta bort den stående och liggande" — korten är borta, och lägena med dem.
  assert.match(js, /KORT_LAGEN\.map\(/);
  assert.match(js, /const KORT_LAGEN = Object\.freeze\(\['pall', 'vanster', 'hoger'\]\);/);
  assert.match(js, /const nyckelFor = l => 'catalog:toplike:' \+ SKIN \+ \(l === 'pall' \? '' : ':' \+ l\);/);
  assert.doesNotMatch(js, /21 ramar, 5 lägen/, 'det gamla samlingskortet ska vara borta');
  // Roten är absolut placerad; utan centreringen ritas designen förskjuten och klippt i kortet.
  const forhands = fs.readFileSync(path.join(ROT, 'overlay-preview.js'), 'utf8');
  assert.match(forhands, /preview\.skin === 'ljusring'\) \{[\s\S]{0,400}position', 'relative', 'important'/);
});

// Sidolägena läggs vid sin kant (från PR #764): höger sida ska inte börja till vänster och dras på plats.
test('fabriken: vänster sida står vid vänsterkanten och höger sida slutar innanför högerkanten', () => {
  const h = rigg();
  const skapa = k => h.window.VyraWidgets.create(k);
  assert.equal(skapa('catalog:toplike:ljusring:vanster').x, 20);
  const hoger = skapa('catalog:toplike:ljusring:hoger');
  assert.equal(hoger.x, 164);
  assert.equal(hoger.width, 248, 'sidorna är 248 px breda, inte pallens 350');
  assert.ok(hoger.x + hoger.width <= 432 - 20, 'höger sida slutar 20 px från högerkanten');
  assert.equal(skapa('catalog:toplike:ljusring').x, 40);
});

// VAL PÅ GALLERIETS SCEN (David 2026-11-11): ramarna och modellerna beskrivs för katalog-scen.js.
test('scenens val: 21 ramar eller 12 fyrkantiga modeller, och bara kända värden släpps igenom', () => {
  const h = rigg();
  const kalla = (h.window.VyraKatalogScenVal || []).find(k => k.id === 'neonramar');
  assert.ok(kalla, 'Neonramar ska beskriva sina val för galleriets scen');
  const w = h.window.VyraWidgets.create('catalog:toplike:ljusring:vanster');
  assert.equal(kalla.passar(w), true);
  assert.equal(kalla.passar(h.window.VyraWidgets.create('catalog:toplike:voltage')), false);
  const rund = kalla.grupper(w);
  // (JSON: listorna kommer ur jsdom-fönstret, och deepEqual jämför då även prototyperna.)
  assert.equal(JSON.stringify(rund.map(g => [g.falt, g.typ, g.alternativ.length])), JSON.stringify([['tlnForm', 'vaxel', 2], ['tlnRam', 'rad', 21]]));
  assert.match(rund[1].alternativ.find(a => a.varde === 'guld').bild, /ram-8-ring\.png$/);
  assert.equal(rund[1].alternativ.find(a => a.varde === 'duo').bild, null, 'ramar ritade i kod har ingen bild, bara färg');
  assert.equal(JSON.stringify(kalla.grupper({ ...w, tlnForm: 'fyrkant' }).map(g => [g.falt, g.alternativ.length])), JSON.stringify([['tlnForm', 2], ['tlnFyr', 12]]));

  const t = h.window.VyraTopLikeLjusring.tillatnaVal;
  assert.deepEqual({ ...t({ tlnRam: 'guld', tlnForm: 'fyrkant', tlnFyr: 'diamant' }) }, { tlnForm: 'fyrkant', tlnRam: 'guld', tlnFyr: 'diamant' });
  assert.deepEqual({ ...t({ tlnRam: 'finns-inte', x: 9999, type: 'templateVideo', tlnForm: 'rund' }) }, { tlnForm: 'rund' }, 'okända fält och värden får aldrig nå widgeten');
  assert.equal(t({ tlnRam: 'finns-inte' }), undefined);
  assert.equal(t(undefined), undefined);
});

// "Texten krymper mindre än ramarna" (tlnTextVaxer, Davids val 2026-11-10). Storleksproven i
// tests/browser mäter med valet AV (LIKFORMIG_MED i tests/helpers/katalognycklar.js) — det här provet
// vaktar att valet PÅ faktiskt gör något, och att AV ger en likformig skalning.
test('texten växer med 1/sqrt(skala) under 100 %, högst 1,8 gånger, och inte alls med valet av', () => {
  const zoom = extra => Number(/--tl-zoom:([\d.]+)/.exec(nod(W(extra)).querySelector(':scope > .tl').getAttribute('style'))[1]);
  assert.equal(zoom({}), 1, 'full storlek: ingen extra zoom');
  assert.equal(zoom({ widgetScale: 1.5 }), 1, 'större än 100 %: texten följer ramarna');
  assert.equal(zoom({ widgetScale: 0.5 }), 1.414, '50 %: 1/sqrt(0,5)');
  assert.equal(zoom({ widgetScale: 0.2 }), 1.8, '20 %: taket 1,8');
  assert.equal(zoom({ widgetScale: 0.5, tlnTextVaxer: false }), 1, 'valet av: likformigt');
  assert.equal(zoom({ widgetScale: 0.5, tlnTextStorlek: 120 }), 1.697, 'textstorleken multipliceras in');
  const { LIKFORMIG_MED } = require('./helpers/katalognycklar.js');
  const lagen = Object.keys(LIKFORMIG_MED).sort();
  const katalog = require('./helpers/katalognycklar.js').kravNycklar().filter(k => /^catalog:toplike:ljusring(:|$)/.test(k)).sort();
  assert.deepEqual(lagen, katalog, 'varje Neonramar-nyckel i katalogen mäts med valet av i storleksproven');
});

// OMSLAGET SOM FÖRSVANN UR KEDJAN (CI 2026-11-18 och 2026-11-21): alla Neonram-nycklar ritades som en
// vanlig Top Like, 145 px bred, för att ljusringens wh-omslag inte fanns i kedjan på den sidladdningen.
// Här lindar ett omslag utan rang kedjan så att Neonramarna går förbi — samma utfall — och filen ska
// märka det på den ritade roten och lägga sitt omslag ytterst igen.
test('en Neonram-widget som ritas utan omslaget läker kedjan: omslaget läggs ytterst igen', async () => {
  const h = createDom({ state: { widgets: [], projectName: 'toplike-ljusring-lakning' } });
  for (const f of ['vyra-panelregister.js', 'overlay-sanitize.js', 'toplike-design.js', 'topcoins-v2.js', 'toppoints-v2.js', 'toplike-studio.js', 'ranking-sixpack.js', 'toplike-ljusring-panel.js', 'toplike-ljusring.js']) h.load(f);
  h.window.dispatchEvent(new h.window.Event('load'));
  h.window.console.warn = () => {};
  const forbi = h.document.createElement('script');
  forbi.textContent = "{ const f = wh; wh = function (w) { return w && w.skin === 'ljusring' ? f(Object.assign({}, w, { skin: 'ljusring-av' })) : f(w); }; }";
  h.document.body.append(forbi);
  const w = W({ id: 'tln-lak' });
  const tillstand = h.document.createElement('script');
  tillstand.textContent = `state.widgets.length = 0; state.widgets.push(${JSON.stringify(w)});`;
  h.document.body.append(tillstand);
  assert.ok(!/class="[^"]*\btln\b/.test(h.window.wh(w)), 'förutsättningen: kedjan går förbi Neonramarna');
  h.paint([w]);
  await new Promise(r => setTimeout(r, 20));
  assert.match(h.window.wh(w), /class="[^"]*\btln\b/, 'omslaget lades inte tillbaka i kedjan');
});

// SAMMA FEL PÅ MAIN 2026-11-21, TROTS LÄKNINGEN OVAN: läkningen lagade bara kedjan och väntade på en omritning,
// och tittade bara på rötter med .vyra-toplike utan .tln. Här kommer en ritad rot som gått förbi HELA kedjan
// — med Top Likes klasser, utan synligt lager — och den ska lagas på plats: samma element (studions lyssnare
// sitter på det), handtaget kvar, och Neonramarnas synliga lager i stället för den vanliga listan.
test('en ritad Neonram-rot utan sitt synliga lager lagas på plats, med samma element och handtag', async () => {
  const h = createDom({ state: { widgets: [], projectName: 'toplike-ljusring-plats' } });
  for (const f of ['vyra-panelregister.js', 'overlay-sanitize.js', 'toplike-design.js', 'topcoins-v2.js', 'toppoints-v2.js', 'toplike-studio.js', 'ranking-sixpack.js', 'toplike-ljusring-panel.js', 'toplike-ljusring.js']) h.load(f);
  h.window.dispatchEvent(new h.window.Event('load'));
  h.window.console.warn = () => {};
  const w = W({ id: 'tln-plats' });
  const tillstand = h.document.createElement('script');
  tillstand.textContent = `state.widgets.length = 0; state.widgets.push(${JSON.stringify(w)});`;
  h.document.body.append(tillstand);
  const host = h.document.createElement('div');
  h.document.body.append(host);
  host.innerHTML = '<div class="widget vyra-toplike skin-clean-bar like-voltage" data-id="tln-plats" style="left:10px;top:20px;width:250px">'
    + '<div class="toplike-row"><b>1</b><span><strong>Vanlig</strong></span><em><i></i>5</em></div>'
    + '<span class="resize-handle" data-handle="se"></span></div>';
  const rot = host.firstElementChild, handtag = rot.querySelector('.resize-handle');
  await new Promise(r => setTimeout(r, 30));
  const nu = host.querySelector('[data-id="tln-plats"]');
  assert.ok(nu.querySelector(':scope > .tl'), 'roten lagades inte: ' + nu.className);
  assert.equal(nu, rot, 'roten byttes ut — studions lyssnare på den hade försvunnit');
  assert.equal(nu.querySelector(':scope > .resize-handle'), handtag, 'handtaget byttes ut eller försvann');
  assert.ok(nu.classList.contains('tln') && !/\bskin-|\blike-/.test(nu.className), 'Top Likes designklasser ligger kvar: ' + nu.className);
  assert.match(nu.getAttribute('style'), /left:10px/, 'positionen från kedjan försvann');
  assert.equal(nu.querySelectorAll(':scope > .tln-data > .toplike-row').length, 3, 'datalagret byggdes inte');
});

// Koden skapade .tl-banderoll och .tl-pil medan stilen hette .tln-banderoll och .tln-pil: skylten blev en 2 px hög prick.
test('skylten NY ETTA och klatterpilen har stil under samma namn som koden skapar', () => {
  const las = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const js = las('toplike-ljusring.js'), css = las('toplike-ljusring.css');
  for (const del of ['banderoll', 'pil']) {
    const klass = js.match(new RegExp(`className = '(\\S*-${del})'`))[1];
    assert.ok(css.includes(`.tln .${klass} {`), `${klass} saknar stil`);
  }
});
