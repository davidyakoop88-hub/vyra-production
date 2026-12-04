'use strict';
// ORDJAKTEN (ordjakten.js, David 2026-11-07). Proven vaktar kontraktet:
//   * blandningen är bestämd av ordet och rundan — två OBS-källor visar samma bokstäver,
//   * den första rätta chattraden vinner, en gång per ord, poängen nycklas på userId,
//   * bara moderatorer kan byta ord eller visa lösningen,
//   * streamerns egna ord tolkas säkert, och ordlistan börjar om när den tar slut,
//   * läget överlever en omladdning, och ingen text blir HTML.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const F = require(path.join(ROOT, 'widget-factory.js'));

function sida(lagring) {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url: 'https://vyralive.app/studio.html?overlay=1', runScripts: 'dangerously' });
  const w = dom.window;
  if (lagring) for (const [k, v] of Object.entries(lagring)) w.localStorage.setItem(k, v);
  w.eval('var wh=function(){return ""};var render=function(){};var props=function(){return ""};var bind=function(){};var selected=null;var view="editor";');
  w.state = { widgets: [] };
  w.setTimeout = () => 0;
  w.eval(fs.readFileSync(path.join(ROOT, 'spelinnehall.js'), 'utf8'));
  w.eval(fs.readFileSync(path.join(ROOT, 'ordjakten.js'), 'utf8'));
  return dom;
}
let nr = 0;
const ny = (extra = {}) => Object.assign(F.create('catalog:vyrapaket:ordjakten'), { id: 'oj-' + (++nr) + '-' + Date.now() }, extra);
const chatt = (comment, extra = {}) => Object.assign({ type: 'chat', userId: 'u1', username: 'anna', nickname: 'Anna', comment, at: Date.now() }, extra);

test('fabriken: ett kort inom duken, inga gåvokrav', () => {
  const w = F.create('catalog:vyrapaket:ordjakten');
  assert.equal(w.type, 'templateWordHunt');
  assert.equal(w.ojPoang, 100);
  assert.ok(w.x >= 0 && w.x + w.width <= 432);
});

test('blandningen är bestämd av ordet och rundan, och aldrig ordet självt', () => {
  const a = sida(), b = sida();
  try {
    for (let r = 0; r < 20; r++) {
      const x = a.window.VyraOrdjakten.blanda('BANAN', r), y = b.window.VyraOrdjakten.blanda('BANAN', r);
      assert.equal(x, y, 'två källor visade olika bokstäver');
      assert.notEqual(x, 'BANAN');
      assert.deepEqual(Array.from(x).sort(), Array.from('BANAN').sort());
    }
    assert.notEqual(a.window.VyraOrdjakten.blanda('VINTER', 1), a.window.VyraOrdjakten.blanda('VINTER', 2));
  } finally { a.window.close(); b.window.close(); }
});

test('första rätta svaret vinner, en gång per ord; versaler, mellanslag och utropstecken spelar ingen roll', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    const ord = O.runda(w, 0).ord;
    assert.equal(O.hantera(w, chatt('fel')), null);
    assert.equal(O.hantera(w, chatt('  !' + ord.toLowerCase() + ' ')), 'vinst');
    assert.equal(O.hantera(w, chatt(ord, { userId: 'u2', nickname: 'Leo' })), null, 'två vinnare på samma ord');
    const s = O.lage(w);
    assert.equal(s.lost.namn, 'Anna');
    assert.equal(s.poang.u1.p, 100);
    assert.equal(s.poang.u2, undefined);
  } finally { dom.window.close(); }
});

test('bara moderatorer byter ord eller visar lösningen', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    assert.equal(O.hantera(w, chatt('!nästa')), null);
    assert.equal(O.lage(w).nr, 0);
    assert.equal(O.hantera(w, chatt('!nästa', { isModerator: true })), 'nasta');
    assert.equal(O.lage(w).nr, 1);
    assert.equal(O.hantera(w, chatt('!lösning', { isModerator: true })), 'losning');
    assert.equal(O.lage(w).lost.sjalv, true);
    assert.equal(O.hantera(w, chatt(O.runda(w, 1).ord)), null, 'inga poäng efter visad lösning');
  } finally { dom.window.close(); }
});

test('egna ord: säker tolkning, bara egna om valt, listan börjar om', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  try {
    // JSON: arrayerna kommer från jsdoms fönster och har en annan prototyp än nodens.
    assert.equal(JSON.stringify(O.egnaOrd('banan; En frukt\n<script>; x\nÄPPLE;Rött\n;\nA;för kort')), JSON.stringify([['BANAN', 'En frukt'], ['ÄPPLE', 'Rött']]));
    const w = ny({ ojOrd: 'KATT; Ett husdjur\nHUND; Skäller', ojBaraEgna: true });
    assert.equal(O.ordlista(w).length, 2);
    assert.equal(O.runda(w, 2).ord, 'KATT', 'listan ska börja om');
    assert.ok(O.ordlista(ny({ ojOrd: 'KATT; x' })).length > 2, 'utan "bara egna" läggs de inbyggda till');
  } finally { dom.window.close(); }
});

test('läget överlever en omladdning', () => {
  const w = ny();
  const dom = sida({ ['vyra-ordjakten-' + w.id]: JSON.stringify({ nr: 4, lost: null, poang: { u9: { namn: 'Sara', p: 300 } } }) });
  try {
    dom.window.state.widgets.push(w);
    const s = dom.window.VyraOrdjakten.lage(w);
    assert.equal(s.nr, 4);
    assert.equal(s.poang.u9.p, 300);
  } finally { dom.window.close(); }
});

test('renderingen: bokstavsbrickor, topplista, och namn blir aldrig HTML', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    O.hantera(w, chatt(O.runda(w, 0).ord, { nickname: '<img src=x onerror=alert(1)>' }));
    const box = dom.window.document.createElement('div'); box.innerHTML = dom.window.wh(w);
    assert.equal(box.querySelector('[onerror]'), null);
    assert.equal(box.querySelectorAll('.oj-bokstav').length, Array.from(O.runda(w, 0).ord).length);
    assert.ok(box.querySelector('.vyra-ordjakten.oj-lost'));
    assert.equal(box.querySelectorAll('.oj-topp li').length, 1);
  } finally { dom.window.close(); }
});

test('chattrader via live-strömmen: gamla rader räknas inte, dolda widgetar räknas inte', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny(), dold = ny({ hidden: true });
  try {
    dom.window.state.widgets.push(w, dold);
    const skicka = e => dom.window.dispatchEvent(new dom.window.CustomEvent('vyra-live-event', { detail: e }));
    skicka(chatt(O.runda(w, 0).ord, { at: Date.now() - 60000 }));
    assert.equal(O.lage(w).lost, null, 'en gammal chattrad vann');
    skicka(chatt(O.runda(w, 0).ord));
    assert.equal(O.lage(w).lost.namn, 'Anna');
    assert.equal(O.lage(dold).lost, null);
  } finally { dom.window.close(); }
});

test('panelen: SÅ FUNKAR DET står överst med fem steg, och reglerna sägs inte två gånger', () => {
  const dom = sida(), w = ny();
  try {
    dom.window.state.widgets.push(w);
    dom.window.eval('var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})||null};');
    dom.window.selected = w.id;
    const box = dom.window.document.createElement('div'); box.innerHTML = dom.window.props();
    const grupper = [...box.querySelectorAll('.property-group')];
    assert.ok(grupper[0].classList.contains('oj-hjalp'), 'hjälpen ska vara första gruppen, före ORDEN');
    assert.equal(grupper[0].querySelector('h4').textContent, 'SÅ FUNKAR DET');
    assert.equal(grupper[1].querySelector('h4').textContent, 'ORDEN');
    const steg = [...grupper[0].querySelectorAll('ol > li')].map(li => li.textContent);
    assert.equal(steg.length, 5);
    assert.match(steg[0], /^Ställ widgeten där den syns i bilden\./);
    assert.match(steg[1], /hela ordet i chatten.*inga emojis eller utropstecken efter/);
    assert.match(steg[2], /^Först med rätt svar får poängen\./);
    assert.match(steg[3], /moderatorer skriver !nästa för nytt ord och !lösning/);
    assert.match(steg[4], /^Poängen ligger kvar mellan sändningar\..*Börja om/);
    assert.equal((box.textContent.match(/!nästa/g) || []).length, 1, 'kommandona ska stå en gång i panelen');
    assert.match(box.textContent, /Inga gåvokrav, inga priser\./);
    assert.ok(box.querySelector('#ojNoll'), 'steg 5 pekar på Börja om-knappen');
  } finally { dom.window.close(); }
});

test('inbyggda ord: bara bokstäver, inga dubbletter, ledtråd finns, och de svåra orden ligger sist', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  try {
    const sett = new Set();
    for (const [ord, ledtrad] of O.ORD) {
      assert.match(ord, /^[\p{Lu}]{4,14}$/u, 'ogiltigt ord: ' + ord);
      assert.ok(!sett.has(ord), 'dubblett: ' + ord); sett.add(ord);
      assert.ok(ledtrad && ledtrad.length <= 60, 'ledtråd saknas/för lång: ' + ord);
      assert.ok(!ledtrad.toUpperCase().includes(ord), 'ledtråden avslöjar ordet: ' + ord);
    }
    assert.equal(O.ORD[0][0], 'BANAN', 'de första orden är oförändrade');
    assert.ok(O.ORD.length >= 85, 'de svåra orden finns kvar');
    assert.ok(O.ORD.findIndex(o => o[0] === 'FJÄRRKONTROLL') >= 32, 'svåra ord ligger efter de första 32');
  } finally { dom.window.close(); }
});

test('rotation: varv 1 i listans ordning, senare varv blandade men lika i alla källor, aldrig samma ord två gånger i rad', () => {
  const a = sida(), b = sida();
  try {
    const w = ny(), n = a.window.VyraOrdjakten.ordlista(w).length, ord = (d, nr) => d.window.VyraOrdjakten.runda(w, nr).ord;
    const lista = a.window.VyraOrdjakten.ordlista(w).map(x => x[0]);
    for (let i = 0; i < n; i++) assert.equal(ord(a, i), lista[i], 'första varvet följer listan');
    for (const varv of [1, 2, 3]) {
      const sett = [];
      for (let i = 0; i < n; i++) sett.push(ord(a, varv * n + i));
      assert.deepEqual([...sett].sort(), [...lista].sort(), 'varje ord exakt en gång per varv (varv ' + varv + ')');
      assert.notEqual(sett.join(), lista.join(), 'varv ' + varv + ' ska vara blandat');
      for (let i = 0; i < n; i++) assert.equal(ord(b, varv * n + i), sett[i], 'två källor ska ge samma ord');
      assert.notEqual(sett[0], ord(a, varv * n - 1), 'ett nytt varv börjar inte med förra varvets sista ord');
    }
    assert.notEqual(Array.from({ length: n }, (_, i) => ord(a, n + i)).join(), Array.from({ length: n }, (_, i) => ord(a, 2 * n + i)).join(), 'varv 2 och 3 ska skilja sig');
  } finally { a.window.close(); b.window.close(); }
});

test('lösta ord kommer inte igen: nästa ord är alltid olöst, och först när alla är lösta börjar listan om', () => {
  const a = sida(), b = sida();
  try {
    const w = ny({ ojOrd: 'KATT; Ett husdjur\nHUND; Skäller\nHÄST; Rids', ojBaraEgna: true });
    a.window.state.widgets.push(w); b.window.state.widgets.push(w);
    const O = a.window.VyraOrdjakten, P = b.window.VyraOrdjakten, sett = [];
    const losOchNasta = (D) => { const r = D.runda(w, D.lage(w).nr); D.hantera(w, chatt(r.ord)); D.nasta(w); return r.ord; };
    // Varv 1: lös alla tre. Varje löst ord ska försvinna ur rotationen.
    for (let i = 0; i < 3; i++) { sett.push(losOchNasta(O)); losOchNasta(P); }
    assert.deepEqual([...sett].sort(), ['HUND', 'HÄST', 'KATT'], 'alla tre ord ska komma en gång');
    assert.equal(O.lage(w).losta.length, 0, 'när alla är lösta börjar listan om');
    assert.equal(O.lage(w).nr, P.lage(w).nr, 'två OBS-källor ska stå på samma runda');
    // Lös ett ord och visa ett annat med !lösning: det lösta kommer inte igen, det visade får komma igen.
    const forsta = losOchNasta(O);
    const kvar = new Set();
    for (let i = 0; i < 12; i++) { const r = O.runda(w, O.lage(w).nr); kvar.add(r.ord); O.losning(w); O.nasta(w); }
    assert.ok(!kvar.has(forsta), 'ett löst ord ska aldrig komma igen förrän alla är lösta');
    assert.equal(kvar.size, 2, 'de två olösta orden ska fortsätta komma');
    // Lösta ord överlever en omladdning.
    const c = sida({ ['vyra-ordjakten-' + w.id]: a.window.localStorage.getItem('vyra-ordjakten-' + w.id) });
    try { c.window.state.widgets.push(w); assert.deepEqual([...c.window.VyraOrdjakten.lage(w).losta], [forsta]); } finally { c.window.close(); }
  } finally { a.window.close(); b.window.close(); }
});

// ---------- egna ord: granskningen 2026-12-01 ----------
const rutan = (dom, html) => { const box = dom.window.document.createElement('div'); box.innerHTML = html; return box; };
function panelen(dom, w) {
  dom.window.eval('var liveWidget=function(id){return state.widgets.find(function(x){return x.id===id})||null};');
  dom.window.selected = w.id;
  return rutan(dom, dom.window.props());
}
const visat = (dom, w) => { const box = rutan(dom, dom.window.wh(w)); return { bokstaver: [...box.querySelectorAll('.oj-bokstav')].map(b => b.textContent).join(''), tips: box.querySelector('.oj-tips').textContent, titel: box.querySelector('.oj-titel').textContent }; };

test('mitt i rundan: ändrade egna ord byter inte ordet i en löst runda', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    const fore = O.runda(w, 0);
    assert.equal(O.hantera(w, chatt(fore.ord)), 'vinst');
    const lost = visat(dom, w);
    assert.equal(lost.bokstaver, fore.ord);
    // Streamern lägger till egna ord och slår på "bara egna" medan lösningen visas.
    w.ojOrd = 'KATT; Ett husdjur\nHUND; Skäller'; w.ojBaraEgna = true;
    const efter = visat(dom, w);
    assert.equal(efter.titel, 'Ordet var');
    assert.equal(efter.bokstaver, fore.ord, 'en löst runda ska visa ordet som spelades, inte ett ospelat ord');
    assert.equal(efter.tips, lost.tips, 'ledtråden ska vara rundans egen');
    assert.deepEqual([...O.lage(w).losta], [fore.ord]);
    // Nästa runda använder den nya listan.
    O.nasta(w);
    assert.ok(['KATT', 'HUND'].includes(O.aktuellRunda(w).ord), 'ändringen gäller från nästa runda');
  } finally { dom.window.close(); }
});

test('mitt i rundan: ändrade egna ord i en olöst runda ger samma ord och samma blandning, och det gamla ordet vinner', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    const fore = visat(dom, w), ord = O.runda(w, 0).ord;
    w.ojOrd = 'KATT; Ett husdjur\nHUND; Skäller';
    assert.equal(O.runda(w, 0).ord, 'KATT', 'provets förutsättning: index 0 pekar nu på ett annat ord');
    assert.deepEqual(visat(dom, w), fore, 'samma bokstäver och ledtråd efter ändringen');
    // Läget med rundans ord överlever en omladdning, även när listan har ändrats.
    const c = sida({ ['vyra-ordjakten-' + w.id]: dom.window.localStorage.getItem('vyra-ordjakten-' + w.id) });
    try { c.window.state.widgets.push(w); assert.deepEqual(visat(c, w), fore, 'samma ord efter omladdning'); } finally { c.window.close(); }
    assert.equal(O.hantera(w, chatt('KATT', { userId: 'u2' })), null, 'listans nya ord ska inte vinna rundan');
    assert.equal(O.hantera(w, chatt(ord)), 'vinst', 'rätt gissning på rundans ord ska räknas');
    assert.deepEqual([...O.lage(w).losta], [ord]);
  } finally { dom.window.close(); }
});

test('escaping: ledtråden i widgeten och textrutan i panelen blir aldrig HTML', () => {
  const dom = sida(), w = ny({ ojOrd: 'KATT; <img src=x onerror=window.__x=1>', ojBaraEgna: true });
  try {
    dom.window.state.widgets.push(w);
    const box = rutan(dom, dom.window.wh(w));
    assert.equal(box.querySelectorAll('img').length, 0);
    assert.equal(box.querySelector('[onerror]'), null);
    assert.match(box.querySelector('.oj-tips').textContent, /<img src=x/);
    w.ojOrd = 'KATT; x\n</textarea><img src=x onerror=window.__x=1>';
    const p = panelen(dom, w);
    assert.equal(p.querySelectorAll('img').length, 0);
    assert.equal(p.querySelector('[onerror]'), null);
    assert.equal(p.querySelector('#ojOrd').value, w.ojOrd, 'textrutan ska innehålla exakt texten');
    assert.equal(dom.window.__x, undefined);
  } finally { dom.window.close(); }
});

test('bara egna ord utan giltiga egna ord: de inbyggda används, widgeten ritas och panelen varnar', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny({ ojOrd: '   ;\nx;y', ojBaraEgna: true });
  try {
    dom.window.state.widgets.push(w);
    assert.equal(O.ordlista(w).length, O.ORD.length, 'reserven: de inbyggda orden');
    assert.equal(O.runda(w, 0).ord, 'BANAN');
    assert.equal(visat(dom, w).bokstaver.length, 5);
    const text = panelen(dom, w).textContent;
    assert.match(text, /Inga giltiga egna ord — de inbyggda orden används tills du lägger till egna\./);
    w.ojOrd = 'KATT; Ett husdjur';
    const med = panelen(dom, w).textContent;
    assert.doesNotMatch(med, /Inga giltiga egna ord/);
    assert.doesNotMatch(med, /inbyggda svenska ord finns också/, 'de inbyggda används inte när bara egna är valt');
    assert.match(med, /1 egna ord\./);
    w.ojBaraEgna = false;
    assert.match(panelen(dom, w).textContent, /inbyggda svenska ord finns också/);
  } finally { dom.window.close(); }
});

test('ogiltiga rader: panelen säger vilka rader som hoppades över och varför', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  const text = ['KATT; ok', 'GLASS BIL; x', 'T-SHIRT; y', '', 'R2D2; z', 'A; kort', 'B'.repeat(21) + '; lång', 'HUND; ok', 'KA#T; a', 'X; b'].join('\n');
  const w = ny({ ojOrd: text });
  try {
    dom.window.state.widgets.push(w);
    const g = O.granskaEgna(text);
    assert.equal(JSON.stringify(g.ord), JSON.stringify([['KATT', 'ok'], ['HUND', 'ok']]));
    assert.equal(JSON.stringify(g.hoppade), JSON.stringify([
      { rad: 2, skal: 'mellanslag' }, { rad: 3, skal: 'bindestreck' }, { rad: 5, skal: 'siffror' },
      { rad: 6, skal: 'för kort' }, { rad: 7, skal: 'för långt' }, { rad: 9, skal: 'andra tecken än bokstäver' }, { rad: 10, skal: 'för kort' }]));
    const t = panelen(dom, w).querySelector('.oj-hoppade').textContent;
    assert.match(t, /7 rader hoppades över: rad 2 \(mellanslag\), rad 3 \(bindestreck\), rad 5 \(siffror\), rad 6 \(för kort\), rad 7 \(för långt\) och 2 till\./);
    w.ojOrd = 'KATT; ok';
    assert.equal(panelen(dom, w).querySelector('.oj-hoppade'), null, 'inga hoppade rader, ingen rad om det');
  } finally { dom.window.close(); }
});

test('8000-teckensgränsen kapar vid en radgräns och skapar aldrig ett ord streamern inte skrev', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    const rad = 'FLODHÄST; Ett stort djur som bor i floder', steg = rad.length + 1;
    // Första raden fylls ut så att tecken 8000 hamnar fyra bokstäver in i en rad: "FLOD" vore ett nytt ord.
    const forsta = 'KATT; ' + 'x'.repeat((((7996 - 7) % steg) + steg) % steg);
    const text = [forsta].concat(Array.from({ length: 300 }, () => rad)).join('\n');
    assert.equal(text.slice(7996, 8000), 'FLOD', 'provets förutsättning');
    const p = panelen(dom, w);
    dom.window.document.body.innerHTML = p.innerHTML;
    dom.window.bind();
    const ruta = dom.window.document.querySelector('#ojOrd');
    ruta.value = text;
    ruta.dispatchEvent(new dom.window.Event('change'));
    assert.ok(w.ojOrd.length <= 8000 && w.ojOrd.length > 7900, 'kapat nära gränsen: ' + w.ojOrd.length);
    const hela = new Set(text.split('\n'));
    for (const r of w.ojOrd.split('\n')) assert.ok(hela.has(r), 'en halv rad sparades: ' + JSON.stringify(r.slice(0, 20)));
    assert.ok(!O.egnaOrd(w.ojOrd).some(([o]) => o === 'FLOD'), 'ett ord som streamern aldrig skrev');
  } finally { dom.window.close(); }
});

test('egna ord: bara första semikolonet delar, och dubbletter finns en gång', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  try {
    assert.equal(JSON.stringify(O.egnaOrd('PRIS; Kostar 5; billigt')), JSON.stringify([['PRIS', 'Kostar 5; billigt']]));
    assert.equal(JSON.stringify(O.egnaOrd('KATT;a\nkatt;b\nKatt')), JSON.stringify([['KATT', 'a']]), 'första förekomsten och dess ledtråd');
    assert.equal(JSON.stringify(O.granskaEgna('KATT;a\nkatt;b').hoppade), JSON.stringify([{ rad: 2, skal: 'dubblett av rad 1' }]));
    const lista = O.ordlista(ny({ ojOrd: 'BANAN; Gul och böjd' }));
    assert.equal(lista.filter(o => o[0] === 'BANAN').length, 1, 'ett eget ord som också är inbyggt ska finnas en gång');
    assert.equal(JSON.stringify(lista[0]), JSON.stringify(['BANAN', 'Gul och böjd']), 'det egna ordet och dess ledtråd behålls');
    assert.equal(lista.length, O.ORD.length);
    const w = ny({ ojOrd: 'KATT;a\nkatt;b\nHUND;c' });
    dom.window.state.widgets.push(w);
    assert.match(panelen(dom, w).textContent, /2 egna ord\./);
  } finally { dom.window.close(); }
});

test('egna ord: en lång ledtråd kapas aldrig mitt i ett tecken', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  const ensam = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
  try {
    for (const slut of ['😀', '👩‍👩‍👧', '🇸🇪', 'é']) {
      const l = O.egnaOrd('KATT;' + 'x'.repeat(59) + slut + 'yyy')[0][1];
      assert.doesNotMatch(l, ensam, 'ensam surrogat efter ' + slut);
      assert.ok(l === 'x'.repeat(59) + slut, 'tecknet ska vara helt: ' + JSON.stringify(l));
    }
    assert.equal(O.egnaOrd('KATT;' + 'x'.repeat(80))[0][1], 'x'.repeat(60));
  } finally { dom.window.close(); }
});

// ---------- egna ord: Davids beslut 2026-12-01 ----------
test('egna ord som krockar med kommandona !nästa och !lösning hoppas över', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  try {
    const text = ['KATT; ok', 'NÄSTA; a', 'nasta', 'Next; c', 'lösning; d', 'LOSNING', 'Solution; f', '!nästa; g', 'NÄSTA; h', 'HUND; ok'].join('\n');
    const g = O.granskaEgna(text);
    assert.equal(JSON.stringify(g.ord), JSON.stringify([['KATT', 'ok'], ['HUND', 'ok']]));
    const N = 'krockar med kommandot !nästa', L = 'krockar med kommandot !lösning';
    assert.equal(JSON.stringify(g.hoppade), JSON.stringify([
      { rad: 2, skal: N }, { rad: 3, skal: N }, { rad: 4, skal: N }, { rad: 5, skal: L }, { rad: 6, skal: L }, { rad: 7, skal: L },
      { rad: 8, skal: N }, { rad: 9, skal: N }]));
    const lista = O.ordlista({ ojOrd: text, ojBaraEgna: true }).map(o => o[0]);
    for (const k of ['NÄSTA', 'NASTA', 'NEXT', 'LÖSNING', 'LOSNING', 'SOLUTION']) assert.ok(!lista.includes(k), k + ' finns i ordlistan');
    // Listan är DEN som tolka() använder: varje ord i den är ett kommando för en moderator, och avvisas som eget ord.
    const K = O.KOMMANDON;
    assert.ok(K && Object.keys(K).length === 2, 'kommandolistan delas ut');
    for (const [vad, ord] of Object.entries(K)) for (const k of ord) {
      assert.equal(O.tolka({ comment: '!' + k.toLowerCase(), isModerator: true }, 'KATT'), vad, k + ' är inget kommando i tolka');
      assert.equal(O.granskaEgna(k + '; x').hoppade[0].skal, 'krockar med kommandot !' + (vad === 'nasta' ? 'nästa' : 'lösning'));
    }
  } finally { dom.window.close(); }
});

test('en ledtråd som avslöjar ordet hoppas över; ett ord utan ledtråd är giltigt', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  try {
    const text = ['BANAN; Banan är gul', 'KATT', 'fjäril; En FJÄRIL flyger', 'ÄPPLE; Ett äpple om dagen', 'HUND; Skäller', 'SOL;'].join('\n');
    const g = O.granskaEgna(text);
    assert.equal(JSON.stringify(g.ord), JSON.stringify([['KATT', ''], ['HUND', 'Skäller'], ['SOL', '']]));
    const S = 'ledtråden avslöjar ordet';
    assert.equal(JSON.stringify(g.hoppade), JSON.stringify([{ rad: 1, skal: S }, { rad: 3, skal: S }, { rad: 4, skal: S }]));
    assert.ok(!O.ordlista({ ojOrd: text, ojBaraEgna: true }).some(o => o[0] === 'BANAN' && /banan/i.test(o[1])));
  } finally { dom.window.close(); }
});

test('panelen förklarar formatet, och reglerna i texten är de som granskningen följer', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    const p = panelen(dom, w), grupp = [...p.querySelectorAll('.property-group')].find(g => g.querySelector('h4') && g.querySelector('h4').textContent === 'ORDEN');
    assert.ok(grupp, 'ORDEN finns');
    const format = grupp.querySelector('.oj-format');
    assert.ok(format, 'formatinstruktionen finns');
    assert.ok(format.compareDocumentPosition(grupp.querySelector('#ojOrd')) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, 'instruktionen står före textrutan');
    const t = format.textContent.replace(/\s+/g, ' ');
    assert.match(t, /Ett ord per rad: ORD; ledtråd/);
    const exempel = format.querySelector('.oj-exempel').textContent;
    assert.equal(exempel, 'KATT; Ett husdjur som jamar\nREGNBÅGE; Syns när sol och regn möts');
    assert.equal(JSON.stringify(O.granskaEgna(exempel).hoppade), '[]', 'exemplen ska själva vara giltiga');
    // Exemplet står en gång, i rutan ovanför — inte en gång till som platshållare (granskningen 2026-12-04).
    assert.equal(grupp.querySelector('#ojOrd').getAttribute('placeholder'), null, 'exemplet ska inte upprepas som platshållare');
    assert.doesNotMatch(grupp.textContent, /Innehåll \d/, 'innehållsfilens interna version ska inte synas');
    // Siffrorna i texten = konstanterna = vad granskningen gör.
    const G = O.GRANSER;
    const m = t.match(/(\d+)–(\d+) bokstäver.*[Hh]ögst (\d+) tecken.*[Hh]ögst (\d+) ord/);
    assert.ok(m, 'reglerna saknas: ' + t);
    assert.deepEqual(m.slice(1).map(Number), [G.minOrd, G.maxOrd, G.maxLedtrad, G.maxAntal]);
    assert.deepEqual([G.minOrd, G.maxOrd, G.maxLedtrad, G.maxAntal], [2, 20, 60, 200]);
    assert.match(t, /åäö/); assert.match(t, /mellanslag, siffror eller bindestreck/); assert.match(t, /frivillig/);
    assert.match(t, /får inte innehålla ordet/); assert.match(t, /NÄSTA och LÖSNING/);
    // Beteendet vid gränserna.
    const B = n => 'B'.repeat(n);
    assert.equal(O.egnaOrd(B(G.minOrd)).length, 1); assert.equal(O.egnaOrd(B(G.minOrd - 1)).length, 0);
    assert.equal(O.egnaOrd(B(G.maxOrd)).length, 1); assert.equal(O.egnaOrd(B(G.maxOrd + 1)).length, 0);
    assert.equal(O.egnaOrd('KATT; ' + 'x'.repeat(G.maxLedtrad + 5))[0][1].length, G.maxLedtrad);
    const manga = Array.from({ length: G.maxAntal + 3 }, (_, i) => 'ORD' + Array.from(String(i), c => 'ABCDEFGHIJ'[c]).join('')).join('\n');
    assert.equal(O.egnaOrd(manga).length, G.maxAntal);
    assert.equal(O.egnaOrd('ÅÄÖ; svensk')[0][0], 'ÅÄÖ');
  } finally { dom.window.close(); }
});
