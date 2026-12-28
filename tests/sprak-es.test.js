'use strict';
// SPRÅKEN UTÖVER SVENSKA OCH ENGELSKA (vyra-sprak-<kod>.js, vyra-sprak-widget-<kod>.js): spanska och portugisiska 2026-12-26, tyska, turkiska, norska, finska och grekiska 2026-12-28. Tre saker som annars glider isär i tysthet:
//   1. varje text som finns på engelska finns på språket (annars visas engelska mitt på sidan)
//   2. platshållare och taggar är desamma, så att inget {namn} eller <b> tappas
//   3. väljaren visar de släppta språken, och engelskan står där tills ordlistan hämtats
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { JSDOM } = require('jsdom');
const las = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const w = {}; w.window = w;
for (const f of ['vyra-sprak-en.js', 'vyra-sprak-studio-en.js', 'vyra-sprak-panel-en.js', 'vyra-sprak-widget-en.js', 'vyra-sprak-es.js', 'vyra-sprak-widget-es.js', 'vyra-sprak-pt.js', 'vyra-sprak-widget-pt.js',
  'vyra-sprak-de.js', 'vyra-sprak-widget-de.js', 'vyra-sprak-tr.js', 'vyra-sprak-widget-tr.js', 'vyra-sprak-no.js', 'vyra-sprak-widget-no.js', 'vyra-sprak-fi.js', 'vyra-sprak-widget-fi.js', 'vyra-sprak-el.js', 'vyra-sprak-widget-el.js']) vm.runInNewContext(las(f), w);
const par = [['spanska, studion', w.VyraSprakEn, w.VyraSprakEs], ['spanska, sändningen', w.VyraSprakWidgetEn, w.VyraSprakWidgetEs],
  ['portugisiska, studion', w.VyraSprakEn, w.VyraSprakPt], ['portugisiska, sändningen', w.VyraSprakWidgetEn, w.VyraSprakWidgetPt],
  ['tyska, studion', w.VyraSprakEn, w.VyraSprakDe], ['tyska, sändningen', w.VyraSprakWidgetEn, w.VyraSprakWidgetDe],
  ['turkiska, studion', w.VyraSprakEn, w.VyraSprakTr], ['turkiska, sändningen', w.VyraSprakWidgetEn, w.VyraSprakWidgetTr],
  ['norska, studion', w.VyraSprakEn, w.VyraSprakNo], ['norska, sändningen', w.VyraSprakWidgetEn, w.VyraSprakWidgetNo],
  ['finska, studion', w.VyraSprakEn, w.VyraSprakFi], ['finska, sändningen', w.VyraSprakWidgetEn, w.VyraSprakWidgetFi],
  ['grekiska, studion', w.VyraSprakEn, w.VyraSprakEl], ['grekiska, sändningen', w.VyraSprakWidgetEn, w.VyraSprakWidgetEl]];

for (const [namn, en, eget] of par) {
  test(`${namn}: varje engelsk text finns översatt`, () => {
    const saknas = Object.keys(en.text).filter(k => !eget.text[k]);
    assert.deepEqual(saknas, [], 'saknas i ordlistan');
  });
  test(`${namn}: platshållare och taggar är desamma`, () => {
    const tecken = s => (s.match(/\{[^}]*\}|<\/?(?:b|strong|em|a|br|span|code|kbd)\b[^>]*>/g) || []).sort().join(' ');
    const fel = Object.keys(en.text).filter(k => eget.text[k] && tecken(eget.text[k]) !== tecken(en.text[k]));
    assert.deepEqual(fel, []);
  });
}

function sida(url) {
  const dom = new JSDOM('<!doctype html><html lang="sv"><body><div data-sprakval></div><p id="a">Inställningar</p><p id="b">3 Actions kopplade</p></body></html>', { url, runScripts: 'outside-only' });
  for (const f of ['vyra-sprak-en.js', 'vyra-sprak-studio-en.js', 'vyra-sprak.js']) dom.window.eval(las(f));
  return new Promise(ok => setTimeout(() => ok(dom.window), 20));
}
test('väljaren visar de nio släppta språken', async () => {
  const f = await sida('https://vyra.test/');
  assert.deepEqual([...f.document.querySelectorAll('[data-sprakval] button[data-sprak]')].map(b => b.dataset.sprak), ['sv', 'en', 'es', 'pt', 'de', 'tr', 'no', 'fi', 'el']);
});
for (const [kod, namn, installningar, actions] of [['es', 'spanska', 'Ajustes', '3 acciones conectadas'], ['pt', 'portugisiska', 'Configurações', '3 ações conectadas'], ['de', 'tyska', 'Einstellungen', '3 Aktionen verbunden'], ['tr', 'turkiska', 'Ayarlar', '3 aksiyon bağlı'], ['no', 'norska', 'Innstillinger', '3 handlinger koblet til'], ['fi', 'finska', 'Asetukset', '3 toimintoa yhdistetty'], ['el', 'grekiska', 'Ρυθμίσεις', '3 συνδεδεμένες ενέργειες']]) test(`engelska tills ordlistan kommit, sedan ${namn}, och svenskan går att få tillbaka`, async () => {
  const f = await sida('https://vyra.test/?lang=' + kod), txt = id => f.document.getElementById(id).textContent;
  assert.equal(txt('a'), 'Settings');
  const js = f.document.querySelector(`script[src^="vyra-sprak-${kod}.js"]`);
  assert.ok(js, 'ordlistan hämtas när språket är valt');
  f.eval(las(`vyra-sprak-${kod}.js`)); js.onload();
  assert.equal(txt('a'), installningar); assert.equal(txt('b'), actions); assert.equal(f.document.documentElement.lang, kod);
  f.VyraLang.set('sv');
  assert.equal(txt('a'), 'Inställningar'); assert.equal(txt('b'), '3 Actions kopplade');
});

// 2026-12-26: tio engelska texter lades i ordlistan efter att den redan kopierats, så de fanns i
// filen men nådde aldrig sidan. Provet läser därför den färdiga ordlistan, inte filens text.
test('de sent tillagda texterna når den färdiga ordlistan på alla språk', () => {
  const slaUpp = (o, s) => { if (o.text[s] != null) return o.text[s]; const r = o.monster.find(([m]) => m.test(s)); return r ? s.replace(r[0], r[1]) : null; };
  for (const [sprak, o, vantat] of [
    ['en', w.VyraSprakEn, ['Apply', 'NEW WIDGETS', 'Your sound library', 'Play Interface Click 3']],
    ['es', w.VyraSprakEs, ['Usar', 'NUEVOS WIDGETS', 'Tu biblioteca de sonidos', 'Reproducir Interfaz Clic 3']],
    ['pt', w.VyraSprakPt, ['Usar', 'NOVOS WIDGETS', 'Sua biblioteca de sons', 'Reproduzir Interface Clique 3']],
    ['de', w.VyraSprakDe, ['Anwenden', 'NEUE WIDGETS', 'Deine Soundbibliothek', 'Interface Klick 3 abspielen']],
    ['tr', w.VyraSprakTr, ['Uygula', "YENİ WIDGET'LAR", 'Ses kitaplığın', 'Çal: Arayüz Tıklama 3']],
    ['no', w.VyraSprakNo, ['Bruk', 'NYE WIDGETER', 'Lydbiblioteket ditt', 'Spill av Grensesnitt Klikk 3']],
    ['fi', w.VyraSprakFi, ['Käytä', 'UUDET WIDGETIT', 'Äänikirjastosi', 'Toista Käyttöliittymä Klikkaus 3']],
    ['el', w.VyraSprakEl, ['Εφαρμογή', 'ΝΕΑ WIDGETS', 'Η βιβλιοθήκη ήχων σου', 'Αναπαραγωγή: Διεπαφή Κλικ 3']],
  ]) assert.deepEqual(['Använd', 'NYA WIDGETAR', 'Ditt ljudbibliotek', 'Spela Gränssnitt Klick 3'].map(s => slaUpp(o, s)), vantat, sprak);
});
