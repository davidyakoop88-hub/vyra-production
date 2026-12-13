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
  w.setTimeout = () => 0; w.setInterval = () => 0;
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
    const ord = O.aktuellRunda(w).ord;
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
    assert.equal(O.hantera(w, chatt(O.aktuellRunda(w).ord)), null, 'inga poäng efter visad lösning');
  } finally { dom.window.close(); }
});

test('egna ord: säker tolkning, bara egna om valt, listan börjar om', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  try {
    // JSON: arrayerna kommer från jsdoms fönster och har en annan prototyp än nodens.
    assert.equal(JSON.stringify(O.egnaOrd('banan; En frukt\n<script>; x\nÄPPLE;Rött\n;\nA;för kort')), JSON.stringify([['BANAN', 'En frukt'], ['ÄPPLE', 'Rött']]));
    const w = ny({ ojOrd: 'KATT; Ett husdjur\nHUND; Skäller', ojBaraEgna: true });
    assert.equal(O.ordlista(w).length, 2);
    assert.deepEqual([...O.valjOrd(w, 1, []).ord.map(o => o[0])].sort(), ['HUND', 'KATT'], 'två egna ord: en match om två ord');
    const igen = O.valjOrd(w, 2, ['KATT', 'HUND']);
    assert.equal(igen.nollstall, true, 'när alla är lösta börjar listan om');
    assert.equal(igen.ord.length, 2);
    assert.ok(O.ordlista(ny({ ojOrd: 'KATT; x' })).length > 2, 'utan "bara egna" läggs de inbyggda till');
  } finally { dom.window.close(); }
});

// David 2026-12-13: "när jag lägger mina egna ord det funkar inte". Matchens ord låg kvar tills matchen var slut, så
// inklistrade egna ord syntes först i nästa match. Nu börjar en ny match direkt med de egna orden, och poängen följer med.
test('nya egna ord startar en ny match direkt, poängen följer med', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten;
  try {
    for (const bara of [false, true]) {
      const w = ny();
      dom.window.state.widgets.push(w);
      const s = O.lage(w), m = s.m;
      s.i = 2; s.poang = { u1: { namn: 'Anna', p: 300 } };
      w.ojOrd = 'ÄPPLEKAKA; Efterrätt med frukt\nREGNBÅGE; Syns när sol och regn möts'; w.ojBaraEgna = bara;
      const s2 = O.lage(w);
      assert.equal(s2.m, m + 1, 'en ny match, bara egna=' + bara);
      assert.equal(s2.i, 0);
      assert.ok(s2.ord.some(o => o[0] === 'ÄPPLEKAKA') && s2.ord.some(o => o[0] === 'REGNBÅGE'), 'de egna orden ska vara med i matchen, bara egna=' + bara);
      assert.equal(s2.poang.u1.p, 300);
      O.lage(w);
      assert.equal(O.lage(w).m, m + 1, 'samma ord ska inte starta om matchen');
      w.ojOrd += '\n';
      assert.equal(O.lage(w).m, m + 1, 'en tom rad är ingen ny ordlista');
    }
  } finally { dom.window.close(); }
});

test('ett läge sparat före avtrycket startar inte om matchen vid uppdateringen', () => {
  const w = ny({ ojOrd: 'KATT; Ett husdjur' });
  const sp = { m: 4, ord: [['KATT', 'Ett husdjur'], ['HUND', 'Skäller']], i: 1, nr: 9, tillg: 0, t0: null, lost: null, slut: null, poang: {}, fore: [], svit: null, losta: [] };
  const dom = sida({ ['vyra-ordjakten-' + w.id]: JSON.stringify(sp) });
  try {
    dom.window.state.widgets.push(w);
    const s = dom.window.VyraOrdjakten.lage(w);
    assert.equal(s.m, 4);
    assert.equal(s.i, 1);
  } finally { dom.window.close(); }
});

test('läget överlever en omladdning, och ett läge sparat före matcherna börjar en ny match men minns de lösta orden', () => {
  const w = ny();
  const sparat = { m: 3, ord: [['KATT', 'Ett husdjur'], ['BANAN', 'En frukt']], i: 1, nr: 7, tillg: 5, t0: 9, lost: null, slut: null, poang: { u9: { namn: 'Sara', p: 300 } }, fore: [], svit: { uid: 'u9', n: 2 }, losta: ['KATT'] };
  const dom = sida({ ['vyra-ordjakten-' + w.id]: JSON.stringify(sparat) });
  try {
    dom.window.state.widgets.push(w);
    const s = dom.window.VyraOrdjakten.lage(w);
    assert.deepEqual([s.m, s.i, s.nr, s.t0, s.poang.u9.p, s.svit.n], [3, 1, 7, 9, 300, 2]);
    assert.equal(dom.window.VyraOrdjakten.aktuellRunda(w).ord, 'BANAN');
  } finally { dom.window.close(); }
  const v = ny(), gammal = sida({ ['vyra-ordjakten-' + v.id]: JSON.stringify({ nr: 4, lost: null, poang: { u9: { namn: 'Sara', p: 300 } }, losta: ['BANAN'] }) });
  try {
    gammal.window.state.widgets.push(v);
    const s = gammal.window.VyraOrdjakten.lage(v);
    assert.deepEqual([s.m, s.i, Object.keys(s.poang).length], [1, 0, 0], 'det gamla läget blir match 1 från noll');
    assert.deepEqual([...s.losta], ['BANAN']);
    assert.ok(!s.ord.some(o => o[0] === 'BANAN'), 'ett löst ord kommer inte i den nya matchen');
  } finally { gammal.window.close(); }
});

test('renderingen: bokstavsbrickor, topplista, och namn blir aldrig HTML', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    O.hantera(w, chatt(O.aktuellRunda(w).ord, { nickname: '<img src=x onerror=alert(1)>' }));
    const box = dom.window.document.createElement('div'); box.innerHTML = dom.window.wh(w);
    assert.equal(box.querySelector('[onerror]'), null);
    assert.equal(box.querySelectorAll('.oj-bokstav').length, Array.from(O.aktuellRunda(w).ord).length);
    assert.ok(box.querySelector('.vyra-ordjakten.oj-lost'));
    assert.equal(box.querySelectorAll('.oj-topp li').length, 1);
  } finally { dom.window.close(); }
});

test('chattrader via live-strömmen: gamla rader räknas inte, dolda widgetar räknas inte', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny(), dold = ny({ hidden: true });
  try {
    dom.window.state.widgets.push(w, dold);
    const skicka = e => dom.window.dispatchEvent(new dom.window.CustomEvent('vyra-live-event', { detail: e }));
    skicka(chatt(O.aktuellRunda(w).ord, { at: Date.now() - 60000 }));
    assert.equal(O.lage(w).lost, null, 'en gammal chattrad vann');
    skicka(chatt(O.aktuellRunda(w).ord));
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
    assert.match(steg[0], /En match är 10 ord, från korta till långa/);
    assert.match(steg[2], /^Först med rätt svar får poängen\..*en bokstav på rätt plats var 10:e sekund.*100, 75, 50 och sedan 25 %.*i rad/);
    assert.match(steg[3], /^Efter sista ordet visas vinnaren och topp 5.*moderatorer skriver !nästa för nytt ord och !lösning/);
    assert.match(steg[4], /^Matchen ligger kvar mellan sändningar\..*Börja om/);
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

test('matchens ord: korta först och långa sist, egna ord först, samma i alla källor, och en ny blandning varje match', () => {
  const a = sida(), b = sida();
  try {
    const w = ny(), A = a.window.VyraOrdjakten, B = b.window.VyraOrdjakten, len = o => Array.from(o[0]).length;
    for (const m of [1, 2, 3]) {
      const x = A.valjOrd(w, m, []).ord, y = B.valjOrd(w, m, []).ord;
      assert.equal(x.length, 10);
      assert.deepEqual(JSON.stringify(x), JSON.stringify(y), 'två källor ska välja samma ord');
      for (let i = 1; i < x.length; i++) assert.ok(len(x[i]) >= len(x[i - 1]), 'orden ska bli längre: ' + x.map(o => o[0]).join());
      assert.ok(x.filter(o => len(o) <= 5).length >= 3 && x.filter(o => len(o) >= 8).length >= 2, 'korta och långa ord i varje match: ' + x.map(o => o[0]).join());
    }
    assert.notEqual(A.valjOrd(w, 1, []).ord.join(), A.valjOrd(w, 2, []).ord.join(), 'match 2 har andra ord');
    const e = ny({ ojOrd: 'REGNBÅGE; Syns när sol och regn möts\nKO; Säger mu' });
    const valda = A.valjOrd(e, 1, []).ord.map(o => o[0]);
    assert.ok(valda.includes('REGNBÅGE') && valda.includes('KO'), 'streamerns egna ord är med');
    assert.equal(valda[0], 'KO', 'och sorteras på längd med de andra');
  } finally { a.window.close(); b.window.close(); }
});

test('lösta ord kommer inte igen: nästa match tar de olösta först, listan börjar om först när de tar slut, och två källor håller jämna steg', () => {
  const a = sida(), b = sida();
  try {
    const w = ny({ ojOrd: 'KATT; Ett husdjur\nHUND; Skäller\nHÄST; Rids\nGRIS; Säger nöff', ojBaraEgna: true, ojMatch: 3 });
    a.window.state.widgets.push(w); b.window.state.widgets.push(w);
    const O = a.window.VyraOrdjakten, P = b.window.VyraOrdjakten;
    let t = Date.now() - 600000;
    const m1 = [];
    for (let i = 0; i < 3; i++) {
      t += 1000;
      const ord = O.aktuellRunda(w).ord;
      assert.equal(P.aktuellRunda(w).ord, ord, 'samma ord i båda källorna');
      assert.equal(O.hantera(w, chatt(ord, { at: t }), t), 'vinst');
      assert.equal(P.hantera(w, chatt(ord, { at: t }), t), 'vinst');
      m1.push(ord);
      t += 9000; O.framat(w, t); P.framat(w, t);
    }
    assert.ok(O.lage(w).slut && P.lage(w).slut, 'efter tre ord visas slutställningen');
    assert.equal(new Set(m1).size, 3);
    t += 15000; O.framat(w, t); P.framat(w, t);
    const s = O.lage(w), kvar = ['KATT', 'HUND', 'HÄST', 'GRIS'].find(o => !m1.includes(o));
    assert.equal(s.m, 2);
    assert.equal(Object.keys(s.poang).length, 0, 'poängen börjar om varje match');
    assert.ok(s.ord.some(o => o[0] === kvar), 'det olösta ordet ' + kvar + ' kommer med i match 2');
    assert.deepEqual([...s.losta], [], 'listan har börjat om');
    assert.equal(JSON.stringify(s.ord), JSON.stringify(P.lage(w).ord), 'två källor har samma match');
    // Läget överlever en omladdning.
    const c = sida({ ['vyra-ordjakten-' + w.id]: a.window.localStorage.getItem('vyra-ordjakten-' + w.id) });
    try { c.window.state.widgets.push(w); assert.equal(JSON.stringify(c.window.VyraOrdjakten.lage(w).ord), JSON.stringify(s.ord)); } finally { c.window.close(); }
    // Med många ord: inget löst ord kommer igen i nästa match.
    const lista = O.ordlista(ny()).map(o => o[0]), losta = lista.slice(0, 40);
    const v = O.valjOrd(ny(), 7, losta);
    assert.equal(v.nollstall, false);
    assert.ok(v.ord.every(o => !losta.includes(o[0])));
    // Två inbyggda ord kvar olösta: listan börjar om, men de två kommer med i matchen.
    const nastanAlla = lista.filter(o => o !== 'BANAN' && o !== 'FJÄRRKONTROLL');
    const sist = O.valjOrd(ny(), 9, nastanAlla);
    assert.equal(sist.nollstall, true);
    assert.ok(['BANAN', 'FJÄRRKONTROLL'].every(x => sist.ord.some(o => o[0] === x)), sist.ord.map(o => o[0]).join());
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

// Regeln ändrades 2026-12-13 (David: "A, gäller direkt"). Förut gällde ändrade egna ord från nästa match; nu börjar en
// ny match direkt med den nya listan, och tittarnas poäng följer med. De lösta orden minns vi fortfarande.
test('mitt i matchen: ändrade egna ord i en löst runda startar en ny match direkt med de nya orden', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    const fore = O.aktuellRunda(w);
    assert.equal(O.hantera(w, chatt(fore.ord)), 'vinst');
    assert.equal(visat(dom, w).titel, 'Ordet var');
    w.ojOrd = 'KATT; Ett husdjur\nHUND; Skäller'; w.ojBaraEgna = true;
    const efter = visat(dom, w);
    assert.equal(O.lage(w).m, 2, 'en ny match börjar direkt');
    assert.equal(efter.titel, 'Ordna bokstäverna');
    assert.ok(['KATT', 'HUND'].includes(O.aktuellRunda(w).ord), 'den nya matchen spelas med de egna orden');
    assert.equal(O.lage(w).poang.u1.p > 0, true, 'poängen följer med');
    assert.deepEqual([...O.lage(w).losta], [fore.ord], 'de lösta orden minns vi');
  } finally { dom.window.close(); }
});

test('mitt i matchen: ändrade egna ord i en olöst runda byter ordet direkt, och det gamla ordet vinner inte längre', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny();
  try {
    dom.window.state.widgets.push(w);
    const gammalt = O.aktuellRunda(w).ord;
    w.ojOrd = 'KATT; Ett husdjur\nHUND; Skäller'; w.ojBaraEgna = true;
    const nytt = O.aktuellRunda(w).ord, nuVisas = visat(dom, w);
    assert.ok(['KATT', 'HUND'].includes(nytt) && nytt !== gammalt);
    // Den nya matchen överlever en omladdning: samma ord och samma blandning.
    const c = sida({ ['vyra-ordjakten-' + w.id]: dom.window.localStorage.getItem('vyra-ordjakten-' + w.id) });
    try { c.window.state.widgets.push(w); assert.deepEqual(visat(c, w), nuVisas, 'samma ord efter omladdning'); } finally { c.window.close(); }
    assert.equal(O.hantera(w, chatt(gammalt, { userId: 'u2' })), null, 'det gamla ordet ska inte vinna');
    assert.equal(O.hantera(w, chatt(nytt)), 'vinst', 'rätt gissning på det nya ordet ska räknas');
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
    assert.ok(O.ORD.some(o => o[0] === O.aktuellRunda(w).ord), 'ett inbyggt ord spelas');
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

// ---------- matcher, ledtrådar, svit och topplista (David 2026-12-11) ----------
// Hjälpare: en widget med tre egna ord i känd ordning (korta först), och en klocka i chattradernas tid.
const trio = (extra = {}) => ny(Object.assign({ ojOrd: 'KATT; Ett husdjur\nBANAN; En frukt\nTOMATER; Röda', ojBaraEgna: true, ojMatch: 3 }, extra));
const anna = { userId: 'u1', nickname: 'Anna' }, bo = { userId: 'u2', nickname: 'Bo', username: 'bo' };

test('ledtrådar: klockan startar vid första chattraden, en bokstav var 10:e sekund, och poängen sjunker 100–75–50–25', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = trio();
  try {
    dom.window.state.widgets.push(w);
    assert.deepEqual([0, 1, 2, 3, 4, 9].map(O.poangAndel), [1, 0.75, 0.5, 0.25, 0.25, 0.25]);
    assert.equal(O.aktuellRunda(w).ord, 'KATT');
    // Utan chatt går ingen klocka: ordet ligger kvar hur länge som helst.
    assert.equal(O.framat(w, Date.now() + 3600e3), false);
    assert.equal(O.lage(w).t0, null);
    const T = Date.now() - 30000;
    O.hantera(w, chatt('hej', Object.assign({ at: T }, bo)), T);
    assert.equal(O.lage(w).t0, T, 'första chattraden startar klockan');
    // 25 s senare: två bokstäver visas (KATT har högst två), och rätt svar ger 50 poäng.
    const box = rutan(dom, dom.window.wh(w));
    assert.equal(box.querySelectorAll('.oj-ledrad span:not(.oj-dold)').length, 2, 'KATT: högst två ledtrådar');
    assert.equal(O.hantera(w, chatt('KATT', Object.assign({ at: T + 25000 }, anna)), T + 25000), 'vinst');
    assert.deepEqual([O.lage(w).lost.h, O.lage(w).lost.p, O.lage(w).poang.u1.p], [2, 50, 50]);
    // Ledtrådarna sitter på rätt plats och är samma i varje källa.
    const ord = 'TOMATER', o = O.hintOrdning(ord);
    assert.deepEqual([...o].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6]);
    const andra = sida();
    try { assert.deepEqual([...andra.window.VyraOrdjakten.hintOrdning(ord)], [...o]); } finally { andra.window.close(); }
  } finally { dom.window.close(); }
});

test('ingen löser ordet: det visas efter sista ledtråden utan poäng, och nästa ord kommer efter pausen', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = trio();
  try {
    dom.window.state.widgets.push(w);
    const T = Date.now() - 60000;
    O.hantera(w, chatt('hej', Object.assign({ at: T }, bo)), T);
    // KATT: två ledtrådar (10 s, 20 s), ordet visas vid 30 s.
    assert.equal(O.framat(w, T + 29999), false);
    assert.equal(O.framat(w, T + 30000), true);
    const s = O.lage(w);
    assert.deepEqual([s.lost.auto, s.lost.p, s.lost.at, s.i], [true, 0, T + 30000, 0]);
    assert.equal(rutan(dom, dom.window.wh(w)).querySelector('.oj-besked').textContent, 'Ingen löste det · inga poäng');
    assert.equal(O.hantera(w, chatt('KATT', Object.assign({ at: T + 31000 }, anna)), T + 31000), null, 'för sent');
    O.framat(w, T + 38000);
    assert.deepEqual([s.i, s.lost, s.t0, s.tillg], [1, null, null, T + 38000], 'nästa ord efter 8 s paus, klockan väntar på chatten igen');
    assert.equal(O.aktuellRunda(w).ord, 'BANAN');
  } finally { dom.window.close(); }
});

test('svit: samma tittare flera ord i rad får 25 % extra per ord, syns som "3 i rad", och bryts när någon annan löser', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = ny({ ojMatch: 5 });
  try {
    dom.window.state.widgets.push(w);
    let t = Date.now() - 50000;
    const los = vem => { t += 1000; const r = O.hantera(w, chatt(O.aktuellRunda(w).ord, Object.assign({ at: t }, vem)), t); const p = O.lage(w).lost.p; t += 8000; return [r, p]; };
    const flytta = () => O.framat(w, t);
    assert.deepEqual(los(anna), ['vinst', 100]); flytta();
    assert.deepEqual(los(anna), ['vinst', 125]); flytta();
    assert.deepEqual(los(anna), ['vinst', 150]);
    const box = rutan(dom, dom.window.wh(w));
    assert.match(box.querySelector('.oj-besked').textContent, /^Anna löste ordet! \+150 · 3 i rad$/);
    assert.equal(box.querySelector('.oj-topp .oj-svit').textContent, '3 i rad');
    flytta();
    assert.deepEqual(los(bo), ['vinst', 100], 'Bo börjar en egen svit'); flytta();
    assert.deepEqual(los(anna), ['vinst', 100], 'Annas svit bröts');
    assert.equal(O.lage(w).poang.u1.p, 475);
    assert.deepEqual([1, 2, 3, 5, 9].map(O.svitFaktor), [1, 1.25, 1.5, 2, 2], 'högst dubbelt');
  } finally { dom.window.close(); }
});

test('svit: ett ord som ingen löste bryter sviten', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = trio();
  try {
    dom.window.state.widgets.push(w);
    let t = Date.now() - 100000;
    O.hantera(w, chatt('KATT', Object.assign({ at: t }, anna)), t);
    O.framat(w, t += 9000);
    O.hantera(w, chatt('hej', Object.assign({ at: t }, bo)), t);
    O.framat(w, t += 40000);
    assert.equal(O.lage(w).lost.auto, true);
    O.framat(w, t += 8000);
    t += 1000;
    O.hantera(w, chatt('TOMATER', Object.assign({ at: t }, anna)), t);
    assert.deepEqual([O.lage(w).lost.svit, O.lage(w).lost.p], [1, 100]);
  } finally { dom.window.close(); }
});

test('topplistan: efter ett löst ord visar pilar vem som klättrat och vem som tappat', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = trio();
  try {
    dom.window.state.widgets.push(w);
    let t = Date.now() - 30000;
    const los = vem => { t += 1000; O.hantera(w, chatt(O.aktuellRunda(w).ord, Object.assign({ at: t }, vem)), t); };
    const rader = () => [...rutan(dom, dom.window.wh(w)).querySelectorAll('.oj-topp li')].map(li => li.querySelector('span').textContent + (li.querySelector('.oj-upp') ? '▲' : li.querySelector('.oj-ner') ? '▼' : ''));
    los(anna);
    assert.deepEqual(rader(), ['Anna▲'], 'ny på listan');
    O.framat(w, t += 8000);
    assert.deepEqual(rader(), ['Anna'], 'inga pilar medan nästa ord gissas');
    los(bo);
    assert.deepEqual(rader(), ['Anna', 'Bo▲']);
    O.framat(w, t += 8000);
    los(bo);
    assert.deepEqual(rader(), ['Bo▲', 'Anna▼'], 'Bo gick om Anna');
    assert.ok(rutan(dom, dom.window.wh(w)).querySelector('.oj-topp.oj-pilar'));
  } finally { dom.window.close(); }
});

test('matchen tar slut: vinnaren och topp 5 visas, och en ny match med nya ord börjar av sig själv', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = trio({ ojMatch: 3 });
  try {
    dom.window.state.widgets.push(w);
    let t = Date.now() - 30000;
    const los = vem => { t += 1000; O.hantera(w, chatt(O.aktuellRunda(w).ord, Object.assign({ at: t }, vem)), t); O.framat(w, t += 8000); };
    los(anna); los(bo); los(anna);
    const s = O.lage(w);
    assert.equal(s.slut.at, t);
    const box = rutan(dom, dom.window.wh(w));
    assert.equal(box.querySelector('.oj-titel').textContent, 'Matchen är slut');
    assert.equal(box.querySelector('.oj-vinnare').textContent, 'Anna vann matchen!');
    assert.match(box.querySelector('.oj-nasta').textContent, /^Ny match om \d+ s · alla börjar från noll$/);
    assert.match(box.querySelector('.oj-meta').textContent, /MATCH 1 · KLAR/);
    assert.deepEqual([...box.querySelectorAll('.oj-topp li span')].map(x => x.textContent), ['Anna', 'Bo']);
    // Chatten under slutställningen räknas inte.
    assert.equal(O.hantera(w, chatt('KATT', Object.assign({ at: t + 1000 }, bo)), t + 1000), null);
    assert.equal(O.framat(w, t + 14999), false);
    assert.equal(O.framat(w, t + 15000), true);
    assert.deepEqual([s.m, s.i, s.slut, Object.keys(s.poang).length, s.tillg], [2, 0, null, 0, t + 15000]);
    assert.match(rutan(dom, dom.window.wh(w)).querySelector('.oj-meta').textContent, /ORD 1 \/ 3/);
  } finally { dom.window.close(); }
});

test('!nästa: hoppar över ordet utan poäng, och i slutställningen börjar nästa match direkt', () => {
  const dom = sida(), O = dom.window.VyraOrdjakten, w = trio();
  try {
    dom.window.state.widgets.push(w);
    const mod = { isModerator: true, userId: 'm1', nickname: 'Mod' };
    let t = Date.now() - 10000;
    for (let i = 0; i < 3; i++) assert.equal(O.hantera(w, chatt('!nästa', Object.assign({ at: t += 100 }, mod)), t), 'nasta');
    assert.ok(O.lage(w).slut, 'tre hoppade ord: matchen är slut');
    assert.equal(Object.keys(O.lage(w).poang).length, 0);
    assert.match(rutan(dom, dom.window.wh(w)).querySelector('.oj-besked').textContent, /Ingen löste ett ord/);
    O.hantera(w, chatt('!nästa', Object.assign({ at: t += 100 }, mod)), t);
    assert.deepEqual([O.lage(w).m, O.lage(w).i, O.lage(w).slut], [2, 0, null]);
  } finally { dom.window.close(); }
});

test('panelen: "Ord per match" sparas inom 3–30', () => {
  const dom = sida(), w = trio();
  try {
    dom.window.state.widgets.push(w);
    const p = panelen(dom, w);
    assert.equal(p.querySelector('#ojMatch').value, '3');
    dom.window.document.body.innerHTML = dom.window.props();
    dom.window.eval('var save=function(){};var ritaOm=function(){};');
    dom.window.bind();
    const el = dom.window.document.querySelector('#ojMatch');
    el.value = '99'; el.dispatchEvent(new dom.window.Event('change'));
    assert.equal(w.ojMatch, 30);
    el.value = '1'; el.dispatchEvent(new dom.window.Event('change'));
    assert.equal(w.ojMatch, 3);
  } finally { dom.window.close(); }
});
