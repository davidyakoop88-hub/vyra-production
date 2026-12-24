'use strict';
// TOP GIFT SPELAR GÅVANS EGEN ANIMATION — topgift-video.js (PR 719 steg 4).
//
// Rekordbeslutet (records.bedom) och motorn (VyraGavovideo) ersätts av låtsasversioner: beslutet
// provas i gift-event-images-proven och motorn i gavovideo-proven. Här provas att videon följer
// rekordet, att bilden står kvar som reserv, och att en omritad widget får tillbaka videon.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const URL_LION = 'https://sf16-webcast.tiktokcdn.com/obj/maliva/webcast-va/resource/0a7c24a91de2bd8356a6c0f6496feb43.zip';
const URL_HEART = 'https://sf16-webcast.tiktokcdn.com/obj/alisg/webcast-sg/faas/fe07c6e719746e983dc0dec1a6c62eda.zip';
const WIDGET = '<div class="vyra-topgift" data-id="w1"><div class="vyra-flip"><div class="vyra-gift-face"><img src="lion.png"><span>Lion</span></div></div></div>';

const living = [];
test.after(() => { while (living.length) living.pop().window.close() });
const vanta = ms => new Promise(r => setTimeout(r, ms));

function sida({ rekord = () => true, motorFel = false, session = null, form, falt = {}, html = WIDGET } = {}) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`,
    { url: 'https://vyralive.app/studio.html?overlay=1', runScripts: 'dangerously', pretendToBeVisual: true });
  living.push(dom);
  const { window } = dom;
  if (session) window.sessionStorage.setItem('vyra-topgift-video', session);
  // studio.js state (en toppnivå-let); här räcker en global med widgetens fält.
  window.state = { widgets: [{ id: 'w1', type: 'templateTopGift', ...(form ? { tgVideoForm: form } : {}), ...falt }] };
  window.VyraGiftRecords = { bedom: e => ({ gift: rekord(e), giftVarde: Number(e.diamonds) || 0 }) };
  window.__spelat = [];
  window.VyraGavovideo = {
    spela(canvas, url, val) {
      const rad = { url, canvas, loopa: val.loopa, stoppad: false };
      window.__spelat.push(rad);
      return motorFel ? Promise.reject(new Error('trasig zip')) : Promise.resolve({ stoppa() { rad.stoppad = true } });
    },
  };
  const s = window.document.createElement('script');
  s.textContent = fs.readFileSync(path.join(ROOT, 'topgift-video.js'), 'utf8');
  window.document.body.append(s);
  return window;
}
const gava = (w, over = {}) => w.dispatchEvent(new w.CustomEvent('vyra-live-event',
  { detail: { type: 'gift', username: 'lisa', giftName: 'Lion', diamonds: 29999, giftVideo: URL_LION, ...over } }));
const bild = w => w.document.querySelector('.vyra-gift-face img');
const canvasar = w => w.document.querySelectorAll('.vyra-gift-face canvas.vyra-topgift-video');

test('ett nytt rekord med video spelar animationen i loop ovanpå gåvobilden', async () => {
  const w = sida();
  gava(w);
  await vanta(50);
  assert.equal(w.__spelat.length, 1);
  assert.equal(w.__spelat[0].url, URL_LION);
  assert.equal(w.__spelat[0].loopa, true, 'Top Gift står kvar — animationen ska loopa, inte spelas en gång');
  assert.equal(canvasar(w).length, 1);
  assert.equal(bild(w).style.visibility, 'hidden', 'bilden syntes under videon');
  assert.ok(bild(w).isConnected, 'bilden ska ligga kvar som reserv, inte tas bort');
});

test('som BetterTok: en ram större än bilden, videon fyller den nedifrån och når upp över den', async () => {
  const w = sida({ form: 'ram' });
  const b = bild(w);
  // jsdom har ingen layout; ge bilden royal-designens 110 px-ruta.
  for (const [k, v] of Object.entries({ offsetWidth: 110, offsetHeight: 110, offsetLeft: 0, offsetTop: 0 }))
    Object.defineProperty(b, k, { configurable: true, get: () => v });
  gava(w);
  await vanta(50);
  const ansikte = w.document.querySelector('.vyra-gift-face');
  const ram = ansikte.querySelector('.vyra-topgift-ram'), c = canvasar(w)[0];
  assert.ok(ansikte.classList.contains('tgv-aktiv'), 'gåvosidan öppnades inte för videon');
  assert.equal(ram.style.width, '176px', 'ramen ska vara 1,6 × gåvobildens ruta');
  assert.equal(ram.style.height, '176px', 'ramen ska vara fyrkantig');
  assert.equal(c.style.width, '176px');
  assert.equal(c.style.height, '255px', 'canvasen ska nå 45 % upp över ramen');
  assert.equal(parseInt(c.style.top) + 255, parseInt(ram.style.top) + 176, 'videons underkant ska stå i ramens underkant');
  assert.match(w.document.getElementById('vyra-topgift-video-stil').textContent, /object-position:50% 100%/,
    'utsnittet ska tas nedifrån, där TikToks motiv står');
});

const royalRuta = w => { const b = bild(w);
  for (const [k, v] of Object.entries({ offsetWidth: 110, offsetHeight: 110, offsetLeft: 0, offsetTop: 0 }))
    Object.defineProperty(b, k, { configurable: true, get: () => v });
};
const delar = w => { const a = w.document.querySelector('.vyra-gift-face'); return { ram: a.querySelector('.vyra-topgift-ram'), c: canvasar(w)[0] } };

test('formen Cirkel: rund ram med glöd, hela videon klipps i cirkeln', async () => {
  const w = sida({ form: 'cirkel' });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.equal(ram.style.display, '', 'cirkeln ska ha ramen med glöd');
  assert.equal(ram.style.borderRadius, '50%');
  assert.equal(ram.style.width, '154px', 'cirkeln ska vara 1,4 × gåvobildens ruta');
  assert.equal(c.style.height, ram.style.height, 'i cirkeln ska ingenting sticka upp');
  assert.equal(c.style.clipPath, 'inset(0 round 50%)');
});

test('i temana visas gåvan fritt: ingen svart fyrkant bakom videon', async () => {
  for (const tema of [true, false]) {
    const w = sida();
    royalRuta(w);
    w.document.querySelector('.vyra-topgift').classList.toggle('vyra-tema-neon', tema);
    gava(w);
    await vanta(50);
    const { ram, c } = delar(w);
    assert.equal(ram.style.display, tema ? 'none' : '', tema ? 'ramens mörka yta syns i temat' : 'övriga designer ska ha kvar ramen');
    assert.equal(c.style.width, '110px', 'videon ska spelas som förut');
  }
});

test('formen Fri: ingen ram och inget klipp, bara animationen', async () => {
  const w = sida({ form: 'fri' });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.equal(ram.style.display, 'none', 'den fria formen ritade rutan');
  assert.equal(c.style.width, '220px', 'den fria formen ska vara 2 × gåvobildens ruta');
  assert.equal(c.style.clipPath, '');
});

test('formen I bildrutan: samma storlek som gåvobilden, ingen ram', async () => {
  const w = sida({ form: 'ruta' });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.equal(ram.style.display, 'none');
  assert.equal(c.style.width, '110px');
  assert.equal(c.style.height, '110px');
});

test('förvalt: videon tar profilsidans ruta, rundning, kant och skugga — samma på båda sidor när kortet vänder', async () => {
  const w = sida();
  w.document.querySelector('.vyra-flip').insertAdjacentHTML('afterbegin',
    '<div class="vyra-profile-face" style="border-radius:50%;border:4px solid rgb(255, 255, 255);box-shadow:rgb(217, 164, 65) 0px 0px 0px 2px"></div>');
  const pf = w.document.querySelector('.vyra-profile-face');
  for (const [k, v] of Object.entries({ offsetWidth: 144, offsetHeight: 147 })) Object.defineProperty(pf, k, { configurable: true, get: () => v });
  const b = bild(w);
  for (const [k, v] of Object.entries({ offsetWidth: 144, offsetHeight: 147, offsetLeft: 0, offsetTop: 0 }))
    Object.defineProperty(b, k, { configurable: true, get: () => v });
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.equal(ram.style.width, '144px', 'videosidan ska vara lika stor som profilsidan');
  assert.equal(ram.style.height, '147px');
  assert.equal(ram.style.borderRadius, '50%', 'rund profilbild ska ge rund video');
  assert.match(ram.style.border, /4px solid/, 'profilsidans kant ska följa med');
  assert.match(ram.style.boxShadow, /217, 164, 65/, 'profilsidans glöd ska följa med');
  assert.equal(c.style.width, '136px', 'videon ska ligga innanför kanten');
  assert.equal(c.style.clipPath, 'inset(0 round 50%)');
});

test('förvalt i Design 3: videon fyller glasrutan, inte den lilla profilbrickan', async () => {
  // Sett 2026-11-05: profilbrickan är 60 px, och videon krympte till en liten cirkel mitt i rutan.
  const w = sida({ html: '<div class="vyra-topgift tgd tgd3" data-id="w1"><div class="tgd-in"><div class="tgd-bild"><div class="ruta">' +
    '<div class="vyra-gift-face"><img src="lion.png"></div></div><div class="bw"><div class="vyra-profile-face"></div></div></div></div></div>' });
  const def = (e, o) => { for (const [k, v] of Object.entries(o)) Object.defineProperty(e, k, { configurable: true, get: () => v }) };
  const ruta = w.document.querySelector('.ruta'), gf = w.document.querySelector('.vyra-gift-face');
  def(ruta, { offsetWidth: 164, offsetHeight: 164 });
  def(gf, { offsetWidth: 126, offsetHeight: 126, offsetLeft: 18, offsetTop: 18, offsetParent: ruta });
  def(bild(w), { offsetWidth: 126, offsetHeight: 126, offsetLeft: 0, offsetTop: 0 });
  def(w.document.querySelector('.vyra-profile-face'), { offsetWidth: 60, offsetHeight: 60 });
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.equal(c.style.width, '152px', 'videon ska fylla glasytan (rutan minus 6 px runt om), inte brickans 60 px');
  assert.equal(c.style.height, '152px');
  assert.equal(c.style.left, '-12px');
  assert.equal(c.style.top, '-12px');
  assert.equal(c.style.clipPath, 'inset(0 round 27px)', 'videon ska få glasets rundade hörn');
  assert.equal(ram.style.display, 'none', 'rutan är själv ramen — ingen mörk platta över glaset');
});

test('egna färger: kant och glöd byts på videon, och en kant läggs till där profilbilden saknar en', async () => {
  const w = sida({ falt: { tgVideoKant: '#ff0000', tgVideoGlod: '#00ff00' } });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.equal(ram.style.borderColor, 'rgb(255, 0, 0)', 'kantfärgen användes inte');
  assert.equal(ram.style.borderWidth, '3px', 'utan profilkant ska videon få en egen kant');
  assert.equal(c.style.width, '104px', 'videon ska krympa innanför den nya kanten');
  assert.match(ram.style.boxShadow, /#00ff00|rgb(0, 255, 0)/, 'glödfärgen användes inte');
  assert.equal(ram.style.getPropertyValue('--tgv-glod'), '0 255 0');
});

test('egna färger i en annan form: glöden byts, kanten blir en kontur utanför ramen', async () => {
  const w = sida({ form: 'ram', falt: { tgVideoKant: '#ff0000', tgVideoGlod: '#00ff00' } });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram } = delar(w);
  assert.equal(ram.style.getPropertyValue('--tgv-glod'), '0 255 0');
  assert.match(ram.style.outline, /3px solid/);
  assert.equal(ram.style.width, '176px', 'konturen får inte ändra ramens mått');
});

test('panelen har färgvalen och Återställ utseende tar med dem', () => {
  const src = fs.readFileSync(path.join(ROOT, 'vyra-topgift-panel.js'), 'utf8');
  assert.match(src, /falt: 'tgVideoKant', etikett: 'Videons kantfärg'/);
  assert.match(src, /falt: 'tgVideoGlod', etikett: 'Videons glödfärg'/);
  assert.match(src, /'tgVideoForm', 'tgVideoKant', 'tgVideoGlod'/);
});

test('formen Glödande ring: bara kanten, motivet sticker upp och nederkanten följer cirkeln', async () => {
  const w = sida({ form: 'ring' });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.ok(ram.classList.contains('tgv-ring'), 'ringen ritade den mörka ytan');
  assert.equal(ram.style.width, '165px');
  assert.ok(parseInt(c.style.height) > 165, 'motivet ska få sticka upp över ringen');
  assert.equal(c.style.clipPath, 'inset(0 round 0 0 83px 83px)', 'nederkanten ska vara en halvcirkel i px, inte procent av den höga canvasen');
});

test('formerna Sexhörning och Diamant klipper ytan och videon i samma polygon', async () => {
  for (const [form, polygon] of [['sexhorning', 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)'], ['diamant', 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)']]) {
    const w = sida({ form });
    royalRuta(w);
    gava(w);
    await vanta(50);
    const { ram, c } = delar(w);
    assert.ok(ram.classList.contains('tgv-polygon'), form);
    assert.equal(ram.firstChild.style.clipPath.replace(/,\s*/g, ', '), polygon, form + ': ytan');
    assert.equal(c.style.clipPath.replace(/,\s*/g, ', '), polygon, form + ': videon');
    assert.equal(c.style.height, ram.style.height, form + ': ingenting ska sticka utanför polygonen');
  }
});

test('formen Båge: rund överkant, nästan rak nederkant', async () => {
  const w = sida({ form: 'bage' });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.match(ram.style.borderRadius, /50% 50% 12% 12% \/ 40% 40% 12% 12%/);
  assert.match(c.style.clipPath, /^inset\(0 round 50% 50% 12% 12% \/ 40% 40% 12% 12%\)$/);
});

// Davids två modeller ur playgrounden (2026-10-31), byggda in 2026-11-01.
const MED_TEXT = WIDGET.replace('</div></div></div>', '</div></div><div class="topgift-copy"><strong>@lisa</strong><em>29 999</em></div></div>')
  .replace('class="vyra-topgift"', 'class="vyra-topgift tgd tgd2"');

test('modellen Rund med glöd: lika stor som gåvobilden, rund, 3 px kant och 22 px glöd i gåvans färg', async () => {
  const w = sida({ form: 'rundglod' });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.equal(ram.style.width, '110px');
  assert.equal(ram.style.borderRadius, '50%');
  assert.equal(c.style.clipPath, 'inset(0 round 50%)');
  assert.match(ram.style.boxShadow, /inset 0 0 0 3px rgb\(var\(--tgv-glod/);
  assert.match(ram.style.boxShadow, /0 0 22px 4\.4px rgb\(var\(--tgv-glod/);
});

test('modellen Sexhörning med glöd: 1,25 ×, flyttad 16 px åt höger och 4 px ned, tjock kant och stor glöd', async () => {
  const w = sida({ form: 'sexglod', html: MED_TEXT });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram, c } = delar(w);
  assert.equal(ram.style.width, '138px');
  assert.equal(ram.style.left, Math.round(55 - 69 + 16) + 'px');
  assert.equal(ram.style.top, Math.round(-14 + 4) + 'px');
  assert.ok(ram.classList.contains('tgv-polygon'));
  assert.match(c.style.clipPath, /^polygon\(/);
  assert.match(ram.style.filter, /drop-shadow\(0 0 5px rgb\(var\(--tgv-glod/);
  assert.match(ram.style.filter, /drop-shadow\(0 0 30px rgb\(var\(--tgv-glod[^)]*\)\/\.7\)\)/);
  const namn = w.document.querySelector('.topgift-copy strong'), varde = w.document.querySelector('.topgift-copy em');
  assert.equal(namn.style.transform, 'translateY(39px)', 'namnet ska flyttas ned under videon');
  assert.equal(varde.style.transform, 'translateY(31px)', 'värdet följer namnet och flyttas 8 px upp');
  assert.equal(namn.style.fontWeight, '900');
  assert.match(namn.style.webkitTextStroke, /^3px/);
  assert.equal(varde.style.color, 'rgb(255, 226, 138)');
});

test('Sexhörning med glöd i Design 1 (kortet som vänder): centrerad, och namnrutans text rörs inte', async () => {
  // Design 1 saknar tgd2; flytten och texten formades mot Design 2 och knuffade namnet ur rutan.
  const w = sida({ form: 'sexglod', html: MED_TEXT.replace(' tgd tgd2', '') });
  royalRuta(w);
  gava(w);
  await vanta(50);
  const { ram } = delar(w);
  assert.equal(ram.style.left, Math.round(55 - 69) + 'px', 'sexhörningen ska stå mitt på gåvan');
  assert.match(ram.style.filter, /drop-shadow\(0 0 30px/, 'kanten och glöden ska finnas kvar');
  const namn = w.document.querySelector('.topgift-copy strong');
  assert.equal(namn.style.transform, '');
  assert.equal(namn.style.color, '');
});

test('modellens text tas bort när man byter form — panelens egna textval gäller igen', async () => {
  const w = sida({ form: 'sexglod', html: MED_TEXT });
  royalRuta(w);
  gava(w);
  await vanta(50);
  w.state.widgets[0].tgVideoForm = 'cirkel';
  await vanta(1200);
  const namn = w.document.querySelector('.topgift-copy strong'), varde = w.document.querySelector('.topgift-copy em');
  assert.equal(namn.style.transform, '');
  assert.equal(namn.style.color, '');
  assert.equal(varde.style.transform, '');
  assert.equal(delar(w).ram.style.filter, '', 'sexhörningens glöd satt kvar på cirkeln');
});

test('formen Bara bild spelar ingen video', async () => {
  const w = sida({ form: 'bild' });
  gava(w);
  await vanta(50);
  assert.equal(w.__spelat.length, 0);
  assert.equal(canvasar(w).length, 0);
  assert.equal(bild(w).style.visibility, '');
});

test('byter man form medan videon spelar ritas den om i den nya formen inom en sekund', async () => {
  const w = sida({ form: 'ram' });
  royalRuta(w);
  gava(w);
  await vanta(50);
  w.state.widgets[0].tgVideoForm = 'fri';
  await vanta(1200);
  assert.equal(w.__spelat[0].stoppad, true, 'den gamla formens spelare släpptes inte');
  assert.equal(canvasar(w).length, 1);
  assert.equal(delar(w).ram.style.display, 'none', 'den nya formen användes inte');
  w.state.widgets[0].tgVideoForm = 'bild';
  await vanta(1200);
  assert.equal(canvasar(w).length, 0, 'Bara bild stoppade inte videon');
  assert.equal(bild(w).style.visibility, '');
});

test('panelen visar formerna under Utseende och Återställ utseende tar med dem', () => {
  const src = fs.readFileSync(path.join(ROOT, 'vyra-topgift-panel.js'), 'utf8');
  assert.match(src, /falt: 'tgVideoForm', etikett: 'Videons form'/);
  assert.match(src, /window.VyraTopGiftVideo.former/);
  assert.match(src, /'topGiftFlipSpeed', 'tgVideoForm'/);
  const w = sida();
  assert.equal(w.VyraTopGiftVideo.former.map(f => f[0]).join(' '), 'profil rundglod sexglod ram cirkel ring sexhorning diamant bage fri ruta bild');
});

test('en gåva som inte slår rekordet rör ingenting', async () => {
  let forsta = true;
  const w = sida({ rekord: () => { const r = forsta; forsta = false; return r } });
  gava(w);
  await vanta(50);
  gava(w, { giftName: 'Hand Heart', diamonds: 100, giftVideo: URL_HEART });
  await vanta(1200);
  assert.equal(w.__spelat.length, 1, 'en mindre gåva bytte Top Gifts video');
  assert.equal(w.__spelat[0].stoppad, false);
});

test('ett nytt rekord UTAN video stoppar den gamla och visar bilden igen', async () => {
  const w = sida();
  gava(w);
  await vanta(50);
  gava(w, { giftName: 'Universe', diamonds: 34999, giftVideo: '' });
  await vanta(50);
  assert.equal(w.__spelat[0].stoppad, true, 'förra rekordets video spelade vidare');
  assert.equal(canvasar(w).length, 0);
  assert.equal(bild(w).style.visibility, '', 'bilden doldes fast det inte fanns någon video');
});

test('ett nytt rekord med annan video byter animation', async () => {
  const w = sida();
  gava(w, { giftVideo: URL_HEART });
  await vanta(50);
  gava(w);
  await vanta(50);
  assert.equal(w.__spelat.length, 2);
  assert.equal(w.__spelat[0].stoppad, true);
  assert.equal(w.__spelat[1].url, URL_LION);
  assert.equal(canvasar(w).length, 1, 'två animationer låg på varandra');
});

test('går videon inte att spela står bilden kvar', async () => {
  const w = sida({ motorFel: true });
  gava(w);
  await vanta(50);
  assert.equal(canvasar(w).length, 0);
  assert.equal(bild(w).style.visibility, '');
});

test('en länk utanför https://*.tiktokcdn.com spelas aldrig', async () => {
  for (const giftVideo of ['https://ond.example/a.zip', 'http://sf16-webcast.tiktokcdn.com/a.zip', 'javascript:alert(1)']) {
    const w = sida();
    gava(w, { giftVideo });
    await vanta(50);
    assert.equal(w.__spelat.length, 0, giftVideo);
  }
});

// 2026-11-09, Davids sändning: "Top Gift spelar inte hela videon". Varje render() stoppade spelaren och
// startade en ny från första rutan upp till en sekund senare. Nu flyttas samma canvas till den nya noden.
test('en omritad widget behåller SAMMA video — den stoppas inte och börjar inte om', async () => {
  const w = sida();
  gava(w);
  await vanta(50);
  const canvas = canvasar(w)[0];
  w.document.body.innerHTML = WIDGET;                // render() byter ut widgetens DOM
  await vanta(30);                                   // observatören, inte sekundtimern
  assert.equal(w.__spelat.length, 1, 'en ny uppspelning startades — videon började om från första rutan');
  assert.equal(w.__spelat[0].stoppad, false, 'spelaren stoppades av omritningen');
  assert.equal(canvasar(w).length, 1, 'videon följde inte med till den omritade widgeten');
  assert.equal(canvasar(w)[0], canvas, 'det ska vara samma canvas, så att WebGL-ytan och videon följer med');
  assert.ok(w.document.querySelector('.vyra-gift-face').classList.contains('tgv-aktiv'));
  assert.equal(bild(w).style.visibility, 'hidden', 'gåvobilden syntes ovanpå videon efter omritningen');
});

test('omritad medan zip-filen ännu hämtas: videon visas i den NYA noden när den är klar', async () => {
  const w = sida();
  let slapp; const klar = new Promise(r => { slapp = r; });
  w.VyraGavovideo = { spela: () => klar };
  gava(w);
  await vanta(20);
  w.document.body.innerHTML = WIDGET;
  await vanta(30);
  slapp({ stoppa() {} });
  await vanta(20);
  assert.equal(canvasar(w).length, 1);
  assert.ok(w.document.querySelector('.vyra-gift-face').classList.contains('tgv-aktiv'), 'den nya gåvosidan öppnades inte för videon');
  assert.equal(bild(w).style.visibility, 'hidden');
});

test('försvinner widgeten helt släpps spelaren', async () => {
  const w = sida();
  gava(w);
  await vanta(50);
  w.document.body.innerHTML = '';
  await vanta(1200);
  assert.equal(w.__spelat[0].stoppad, true, 'spelaren för den borttagna widgeten släpptes inte');
});

test('en omladdad OBS-källa fortsätter med samma rekord; live:start nollar det', async () => {
  const w = sida({ session: URL_LION });
  await vanta(1200);
  assert.equal(canvasar(w).length, 1, 'rekordets video kom inte tillbaka efter omladdning');
  w.dispatchEvent(new w.CustomEvent('vyra-live-session', { detail: { event: 'live:start' } }));
  await vanta(50);
  assert.equal(canvasar(w).length, 0, 'förra sändningens rekord spelade vidare i den nya');
  assert.equal(w.sessionStorage.getItem('vyra-topgift-video'), null);
});

// VÄNDNINGEN FÖLJER VIDEON (David 2026-11-05): varje sida syns minst 9,5 s, längre om videon är
// längre, och videon börjar om från första rutan när gåvosidan vänds fram. Webbläsarens animation
// ersätts av en låtsas där provet själv säger var i varvet kortet står (0–1); i en riktig webbläsare
// är det uppmätt med pinnad Chromium — se PR-beskrivningen.
const VAND = '<div class="vyra-topgift play" data-id="w1"><div class="vyra-flip"><div class="vyra-profile-face"><img src="p.png"></div>' +
  '<div class="vyra-gift-face" style="transform:matrix3d(-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1)"><img src="lion.png"></div></div></div>';
function vandSida(langd) {
  const w = sida({ html: VAND });
  const video = { duration: langd, currentTime: 3, paused: false,
    play() { this.paused = false; return Promise.resolve() }, pause() { this.paused = true } };
  w.VyraGavovideo = { spela: () => Promise.resolve({ stoppa() {}, video }) };
  w.__p = 0;
  w.document.querySelector('.vyra-flip').getAnimations = () =>
    [{ animationName: 'vyraFlipSmooth', effect: { getComputedTiming: () => ({ progress: w.__p }) } }];
  return { w, video };
}
const varvRegel = w => (w.document.getElementById('vyra-topgift-varv-stil') || {}).textContent || '';

test('varvet: varje sida minst 9,5 s, längre när videon är längre', () => {
  const w = sida();
  assert.equal(w.VyraTopGiftVideo.varvS(3), 19, 'en kort gåva ska ändå stå 9,5 s per sida');
  assert.equal(w.VyraTopGiftVideo.varvS(9.5), 19);
  assert.equal(w.VyraTopGiftVideo.varvS(16.9), 33.8, 'The Fair King (16,9 s) ska synas hel');
});

test('med video vänder alla Top Gift i videons takt — utan video står varvet orört', async () => {
  const { w } = vandSida(9.07);
  assert.equal(varvRegel(w), '', 'ingen video: varvet ska vara stilmallens 10 s');
  gava(w);
  await vanta(250);
  assert.ok(varvRegel(w).startsWith('.vyra-topgift.play .vyra-flip{animation-duration:19.00s!important}'),
    'regeln ska gälla alla Top Gift som vänder, inte en enskild design');
  assert.match(varvRegel(w), /.spel-gifter.vyra-topgift .spel-flip>div{animation-duration:19.00s!important}/, 'Gaming overlayns Top Gifter ska ha samma varv');
  assert.match(varvRegel(w), /.spel-flip>.vyra-gift-face{animation-delay:-9.50s!important}/, 'gåvosidan ska ligga ett halvt varv efter profilen');
  w.dispatchEvent(new w.CustomEvent('vyra-live-session', { detail: { event: 'live:start' } }));
  await vanta(50);
  assert.equal(varvRegel(w), '', 'en ny sändning utan rekord ska vända som förut');
});

test('videon börjar från första rutan när gåvan vänds fram, och väntar medan profilen syns', async () => {
  const { w, video } = vandSida(9.07);
  gava(w);
  await vanta(250);
  // Gåvosidan ligger bak (rotateY 180°): profilen syns 0–46,5 % av varvet.
  w.__p = 0.2; w.VyraTopGiftVideo.synka();
  assert.equal(video.paused, true, 'videon ska inte spela bakom profilen');
  assert.equal(video.currentTime, 0, 'videon ska vänta på första rutan');
  w.__p = 0.47; w.VyraTopGiftVideo.synka();          // kortet har just passerat kanten: gåvan kommer fram
  assert.equal(video.paused, false);
  assert.ok(video.currentTime < 0.25, `videon började inte om (${video.currentTime})`);
  w.__p = 0.465 + 8 / 19; video.currentTime = 2; w.VyraTopGiftVideo.synka();   // 8 s in i gåvosidan
  assert.ok(Math.abs(video.currentTime - 8) < 0.01, `videon ska ligga 8 s in, låg ${video.currentTime}`);
  w.__p = 0.98; w.VyraTopGiftVideo.synka();           // profilen igen
  assert.equal(video.paused, true);
  assert.equal(video.currentTime, 0);
});

test('en lång video (16,9 s) får ett längre varv och hinner spelas hel', async () => {
  const { w, video } = vandSida(16.9);
  gava(w);
  await vanta(250);
  assert.match(varvRegel(w), /animation-duration:33\.80s/);
  w.__p = 0.465 + 16.5 / 33.8; video.currentTime = 0; w.VyraTopGiftVideo.synka();
  assert.ok(Math.abs(video.currentTime - 16.5) < 0.01, 'slutet av videon ska nås innan kortet vänder');
});

// 2026-11-09, uppmätt i Davids layout under sändning: videon var 2,67 s och sidan 9,5 s — det fjärde
// varvet klipptes vid 1,1 s när kortet vände.
test('en kort video spelas ett helt antal gånger: sidan förlängs till nästa hela uppspelning', () => {
  const w = sida();
  assert.ok(Math.abs(w.VyraTopGiftVideo.varvS(2.67) - 2 * 4 * 2.67) < 1e-9, '2,67 s ska ge fyra hela uppspelningar per sida (10,68 s)');
  assert.equal(w.VyraTopGiftVideo.varvS(5), 20, '5 s ska ge två hela uppspelningar');
  assert.equal(w.VyraTopGiftVideo.varvS(9.07), 19, 'blir bara 0,43 s över står sidan kvar på 9,5 s');
  assert.equal(w.VyraTopGiftVideo.varvS(3), 19, '0,5 s över ryms i vändningen — sidan står kvar på 9,5 s');
});

test('en kort video klipps aldrig mitt i: sista uppspelningen går till slutet, sedan vänder kortet', async () => {
  const { w, video } = vandSida(2.67);
  gava(w);
  await vanta(250);
  assert.match(varvRegel(w), /animation-duration:21.36s/);
  w.__p = 0.465 + 10.5 / 21.36; video.currentTime = 0; w.VyraTopGiftVideo.synka();   // 10,5 s in: fjärde uppspelningen
  assert.ok(Math.abs(video.currentTime - (10.5 - 3 * 2.67)) < 0.01, `fjärde uppspelningen ska ligga 2,49 s in, låg ${video.currentTime}`);
  assert.equal(video.paused, false);
});

test('det lilla som blir över efter sista hela uppspelningen börjar inte om videon', async () => {
  const { w, video } = vandSida(9.07);
  gava(w);
  await vanta(250);
  w.__p = 0.465 + 9.3 / 19; video.currentTime = 9.0; w.VyraTopGiftVideo.synka();     // 9,3 s in: videon (9,07 s) är slut
  assert.equal(video.paused, true, 'videon började om för 0,4 s innan kortet vände');
  assert.ok(video.currentTime > 8.9, `videon ska stå på sista rutan, stod på ${video.currentTime}`);
});

// GAMING OVERLAY (spellayout.js): Top Gifter vänder varje sida för sig med spel-flip, gåvosidan ett
// halvt varv efter profilen. Samma regel ska gälla där: 9,5 s per sida och hela videon varje gång.
test('Gaming overlayns Top Gifter: videon väntar bakom profilen och spelas från början när gåvan vänds fram', async () => {
  const w = sida({ html: '<div class="widget spel vyra-topgift spel-gifter" data-id="w1"><div class="spel-flip"><div class="vyra-profile-face"><img src="p.png"></div>' +
    '<div class="vyra-gift-face"><img src="lion.png"></div></div></div>' });
  const video = { duration: 9.07, currentTime: 3, paused: false, play() { this.paused = false; return Promise.resolve() }, pause() { this.paused = true } };
  w.VyraGavovideo = { spela: () => Promise.resolve({ stoppa() {}, video }) };
  w.__p = 0;
  w.document.querySelector('.vyra-gift-face').getAnimations = () =>
    [{ animationName: 'spel-flip', effect: { getComputedTiming: () => ({ progress: w.__p }) } }];
  gava(w);
  await vanta(250);
  w.__p = 0.7; w.VyraTopGiftVideo.synka();           // gåvosidan vänd bort (180°): profilen syns
  assert.equal(video.paused, true, 'videon ska inte spela bakom profilen');
  assert.equal(video.currentTime, 0);
  w.__p = 0.97; w.VyraTopGiftVideo.synka();          // just förbi kanten: gåvan kommer fram
  assert.equal(video.paused, false);
  assert.ok(video.currentTime < 0.25, `videon började inte om (${video.currentTime})`);
  w.__p = (0.965 + 8 / 19) % 1; video.currentTime = 2; w.VyraTopGiftVideo.synka();   // 8 s in i gåvosidan
  assert.ok(Math.abs(video.currentTime - 8) < 0.01, `videon ska ligga 8 s in, låg ${video.currentTime}`);
});

test('en Top Gift som inte vänder (Design 2 och 3) spelar videon i loop som förut', async () => {
  const w = sida();
  const video = { duration: 9, currentTime: 4, paused: true, play() { this.paused = false; return Promise.resolve() }, pause() { this.paused = true } };
  w.VyraGavovideo = { spela: () => Promise.resolve({ stoppa() {}, video }) };
  gava(w);
  await vanta(250);
  assert.equal(video.paused, false);
  assert.equal(video.currentTime, 4, 'en widget utan vändning ska inte spolas');
});

test('modulen laddas i overlayn efter motorn och har en ägare', () => {
  const media = fs.readFileSync(path.join(ROOT, 'media.js'), 'utf8');
  const motor = media.indexOf("'gavovideo.js?v="), modul = media.indexOf("'topgift-video.js?v=");
  assert.ok(motor > 0 && modul > motor, 'topgift-video.js laddas inte efter gavovideo.js');
  assert.ok(fs.readFileSync(path.join(ROOT, '.claude/domaner.json'), 'utf8').includes('"topgift-video.js"'));
});
