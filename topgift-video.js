// TOP GIFT SPELAR GÅVANS EGEN ANIMATION (2026-10-31, PR 719 steg 4).
//
// Top Gift visar rekordgåvans BILD i `.vyra-gift-face img`, skriven av två skrivare
// (live-leaderboard.js skrivTopGift och gift-event-images.js). Den här modulen rör ingen av dem: den
// lägger en ram och en <canvas> i gåvosidan och spelar TikToks animation för samma gåva i loop med
// gavovideo.js, stort och utskuret som BetterTok (se FORMER nedan). Bilden ligger kvar under som reserv — den syns igen om videon inte går att spela,
// och direkt när ett nytt rekord saknar video.
//
// SAMMA BESLUT SOM BILDEN. Rekordet avgörs en gång per händelseobjekt i records.bedom
// (gift-event-images.js), och svaret minns per objekt. Den här lyssnaren frågar samma funktion med
// samma objekt, så bild och video kan aldrig visa olika gåvor.
//
// Länken (`giftVideo`) kommer från bryggan och är kontrollerad där och i servern; kollen här är den
// sista. Den sparas i sessionStorage så att en omladdad OBS-källa fortsätter spela samma rekord, och
// nollas på live:start precis som live-leaderboard.js nollar rekordet.
(function (root) {
  'use strict';
  var NYCKEL = 'vyra-topgift-video';
  var GILTIG = /^https:\/\/([\w-]+\.)*tiktokcdn\.com\//;
  var aktuell = '';
  try { aktuell = root.sessionStorage.getItem(NYCKEL) || ''; } catch (e) { aktuell = ''; }
  if (!GILTIG.test(aktuell)) aktuell = '';
  var spelare = [];   // { bild, canvas, url, spelare }

  // VÄNDNINGEN FÖLJER VIDEON (David 2026-11-05: "varje flipp sker vid 9,5 … varje gång den flippar
  // ska man se hela videon", och "alla våra Top Gift ska ha samma inställningar").
  //
  // Kortet vänder i vyraFlipSmooth (studio.css): ett varv där ena sidan står still 0–43 %, kortet
  // står på kant vid 46,5 %, andra sidan står still 50–93 % och kortet står på kant igen vid 96,5 %.
  // Varje sida syns alltså ett HALVT varv. Med 10 s varv var det 5 s — en 9,5 s-gåva klipptes mitt i.
  //
  // Medan en gåvovideo spelar blir varvet 2 × max(9,5 s, videons längd), för varje Top Gift som
  // vänder (regeln gäller .vyra-topgift.play .vyra-flip, alltså alla designer). De som inte vänder
  // (Design 2 och 3) visar videon i loop hela tiden och berörs inte. Regeln ligger i en egen
  // stilmall och inte på widgeten: render() bygger om widgeten vid varje gåva, och en ny nod måste
  // ha rätt varv redan när VyraFlip.resume (media.js) läser av det, annars hoppar vändningen.
  //
  // Och videon börjar om när gåvosidan vänds fram: synka() läser var i varvet kortet står och lägger
  // videon på samma ställe — från första rutan när kortet står på kant och gåvan kommer fram, pausad
  // på första rutan medan profilen syns. Kortare videor loopar inom sin sida.
  //
  // BARA HELA UPPSPELNINGAR (2026-11-09, uppmätt i Davids layout under sändning: rekordgåvans video
  // var 2,67 s, sidan 9,5 s — tre hela varv och sedan ett fjärde som klipptes vid 1,1 s när kortet
  // vände. "Top Gift spelar inte hela videon"). En kort video spelas nu ett helt antal gånger:
  //   • blir det mer än VANDTID_S över efter de hela uppspelningarna förlängs sidan till nästa hela
  //     (2,67 s → 4 × 2,67 = 10,68 s per sida),
  //   • blir det mindre över (9,07 s → 0,43 s) står sidan kvar på 9,5 s och videon stannar på sista
  //     rutan den korta stunden — det är medan kortet redan vrider sig bort.
  var MIN_SIDA_S = 9.5, VANDTID_S = 0.7, KANT = 0.465, SIDA = 0.5;
  var varvFor = {};   // url -> varvets längd i s, när videons längd är känd
  function sidaS(langd) {
    var l = langd || 0;
    if (!(l > 0)) return MIN_SIDA_S;
    if (l >= MIN_SIDA_S) return l;
    var hela = Math.floor(MIN_SIDA_S / l + 1e-6), over = MIN_SIDA_S - hela * l;
    return over <= VANDTID_S ? MIN_SIDA_S : (hela + 1) * l;
  }
  function varvS(langd) { return 2 * sidaS(langd); }
  function varvStil() {
    var doc = root.document, id = 'vyra-topgift-varv-stil';
    var s = doc.getElementById(id), v = aktuell && varvFor[aktuell];
    // Gaming overlayns Top Gifter (spellayout.css) vänder i stället varje sida för sig med spel-flip,
    // gåvosidan ett halvt varv efter — samma längd på båda och halva varvet som försprång.
    var text = v ? '.vyra-topgift.play .vyra-flip{animation-duration:' + v.toFixed(2) + 's!important}' +
      '.widget.spel.spel-gifter.vyra-topgift .spel-flip>div{animation-duration:' + v.toFixed(2) + 's!important}' +
      '.widget.spel.spel-gifter.vyra-topgift .spel-flip>.vyra-gift-face{animation-delay:-' + (v / 2).toFixed(2) + 's!important}' : '';
    if (!s) { if (!text) return; s = doc.createElement('style'); s.id = id; (doc.head || doc.documentElement).appendChild(s); }
    if (s.textContent !== text) s.textContent = text;
  }
  // Var i varvet kortet står (0–1), och om gåvosidan ligger fram när varvet börjar. null = vänder inte.
  function vandning(post) {
    var rot = post.bild.closest ? post.bild.closest('.vyra-topgift') : null;
    var flip = rot && rot.querySelector('.vyra-flip'), gava = rot && rot.querySelector('.vyra-gift-face');
    // Gaming overlay: gåvosidan har en egen spel-flip (0–42 % vänd fram, kant vid ~46 %, bak 50–92 %,
    // kant igen vid ~96 %). Dess eget framsteg räknas, så gåvan kommer fram vid KANT + SIDA.
    if (gava && rot.classList.contains('spel-gifter') && typeof gava.getAnimations === 'function') {
      var sa = gava.getAnimations().filter(function (x) { return x.animationName === 'spel-flip'; })[0];
      var st = sa && sa.effect && sa.effect.getComputedTiming();
      return st && st.progress != null ? { p: st.progress, start: KANT + SIDA } : null;
    }
    if (!flip || !gava || typeof flip.getAnimations !== 'function') return null;
    var a = flip.getAnimations().filter(function (x) { return x.animationName === 'vyraFlipSmooth'; })[0];
    var t = a && a.effect && a.effect.getComputedTiming();
    if (!t || t.progress == null) return null;
    // Gåvosidans egen vridning (utan kortets): rotateY(180°) ger negativ cos — då ligger den bak.
    var m = root.getComputedStyle(gava).transform, fram = true;
    // Första talet INNANFÖR parentesen (m11) — "matrix3d(" bär själv en siffra.
    if (m && m !== 'none') { var tal = m.slice(m.indexOf('(') + 1).match(/-?[\d.]+(e-?\d+)?/g) || []; fram = parseFloat(tal[0]) >= 0; }
    return { p: t.progress, start: fram ? KANT + SIDA : KANT };
  }
  function synka() {
    spelare.forEach(function (post) {
      var s = post.spelare, v = s && s.video;
      if (!v || !(v.duration > 0)) return;
      var langd = v.duration, varv = varvFor[post.url];
      if (!varv) { varvFor[post.url] = varv = varvS(langd); varvStil(); }
      var l = vandning(post);
      if (!l) { if (v.paused) v.play().catch(function () {}); return; }
      var inne = ((l.p - l.start) % 1 + 1) % 1;      // andel av varvet sedan gåvosidan kom fram
      if (inne >= SIDA) {                           // profilen syns: vänta på första rutan
        if (!v.paused) v.pause();
        if (v.currentTime > 0.05) v.currentTime = 0;
        return;
      }
      // Efter den sista hela uppspelningen börjar videon inte om: den står på sista rutan tills
      // kortet vänt (högst VANDTID_S, se sidaS).
      var spelat = inne * varv, hela = Math.max(1, Math.floor(varv / 2 / langd + 1e-6));
      if (spelat >= hela * langd) {
        if (!v.paused) v.pause();
        if (Math.abs(v.currentTime - (langd - 0.05)) > 0.1) v.currentTime = Math.max(0, langd - 0.05);
        return;
      }
      var mal = spelat % langd;
      if (Math.abs(v.currentTime - mal) > 0.25) v.currentTime = mal;
      if (v.paused) v.play().catch(function () {});
    });
  }

  function spara(url) {
    aktuell = url;
    try { if (url) root.sessionStorage.setItem(NYCKEL, url); else root.sessionStorage.removeItem(NYCKEL); } catch (e) {}
    varvStil();
  }

  // SOM BETTERTOK (2026-10-31, uppmätt ur deras inspelning bildruta för bildruta): animationen visas
  // stort i en fyrkantig RAM som den fyller, med glöd i gåvans färg, och motivet får sticka upp över
  // ramens överkant (örnens vinge). TikToks animationer är ritade för hela mobilskärmen med motivet
  // nedtill, så utsnittet tas NEDIFRÅN: canvasen är ramen × (1 + uppat) hög, fyller bredden
  // (object-fit:cover) och står med underkanten i ramens underkant. Den del som når över ramen är
  // samma video — där den är genomskinlig syns ingenting, så bara motivet sticker ut.
  //
  // FORMEN VÄLJS PER WIDGET (fältet tgVideoForm, panelens "Videons form", David 2026-10-31). Varje
  // form är samma spelare med andra mått:
  //   storlek  ramens sida i förhållande till gåvobildens ruta
  //   uppat    hur mycket av ramens höjd motivet får sticka upp ovanför den
  //   rund     hörnradie i förhållande till sidan (0.5 = cirkel); radie ersätter den med en färdig
  //            border-radius (bågen)
  //   polygon  en clip-path-polygon i stället för rundade hörn (sexhörning, diamant)
  //   ring     ramen ritas utan mörk yta — bara den glödande kanten
  //   ram      om den mörka rutan med glöd ritas bakom videon
  //   klipp    'nedre' rundar bara nederhörnen (motivet sticker ut upptill), 'allt' klipper hela
  //            formen, '' klipper ingenting
  //   upp      hur stor del av tillväxten som går uppåt (resten nedåt)
  // 'bild' spelar ingen video alls — Top Gift visar gåvobilden som förut.
  //
  // 'profil' är förvald (David 2026-10-31): videon tar profilsidans form, storlek, kant och glöd, så
  // att en rund profilbild ger en rund video. I Design 1 vänder kortet mellan sidorna — en större
  // fyrkant på gåvosidan täckte namnkortet och tappade guldringen när kortet vände.
  //
  // DAVIDS MODELLER (formade i playgrounden 2026-10-31, byggda in 2026-11-01). Tre fält till:
  //   dx, dy   flyttar ramen och videon i px, mätt mot en gåvobild på 110 px (skalas med bilden)
  //   kant     kantens tjocklek i px, glod glödens radie i px — båda i gåvans färg (--tgv-glod)
  //   text     modellens text: namn- och värdefärg, kontur och glöd runt namnet, och hur långt namnet
  //            och värdet flyttas ned. Läggs på .topgift-copy strong/em och tas bort med formen.
  var FORMER = {
    profil: { namn: 'Som profilbilden', profil: true },
    rundglod: { namn: 'Rund med glöd', storlek: 1, uppat: 0, rund: 0.5, ram: true, klipp: 'allt', upp: 0.5, kant: 3, glod: 22 },
    sexglod: { namn: 'Sexhörning med glöd', storlek: 1.25, uppat: 0, ram: true, klipp: 'allt', upp: 0.5, dx: 16, dy: 4, kant: 10, glod: 60,
      polygon: '50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%',
      text: { vikt: 900, namnFarg: '#ffffff', vardeFarg: '#ffe28a', kontur: 3, glod: 24, namnDy: 39, vardeDy: -8 } },
    ram:    { namn: 'Ram med glöd', storlek: 1.6, uppat: 0.45, rund: 0.12, ram: true, klipp: 'nedre', upp: 0.2 },
    cirkel: { namn: 'Cirkel', storlek: 1.4, uppat: 0, rund: 0.5, ram: true, klipp: 'allt', upp: 0.5 },
    ring:   { namn: 'Glödande ring', storlek: 1.5, uppat: 0.45, rund: 0.5, ram: true, ring: true, klipp: 'nedre', upp: 0.3 },
    sexhorning: { namn: 'Sexhörning', storlek: 1.5, uppat: 0, ram: true, klipp: 'allt', upp: 0.4,
      polygon: '50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%' },
    diamant: { namn: 'Diamant', storlek: 1.7, uppat: 0, ram: true, klipp: 'allt', upp: 0.4,
      polygon: '50% 0,100% 50%,50% 100%,0 50%' },
    bage:   { namn: 'Båge', storlek: 1.5, uppat: 0, ram: true, klipp: 'allt', upp: 0.3,
      radie: '50% 50% 12% 12% / 40% 40% 12% 12%' },
    fri:    { namn: 'Fri, utan ram', storlek: 2, uppat: 0.5, rund: 0, ram: false, klipp: '', upp: 0.5 },
    ruta:   { namn: 'I bildrutan', storlek: 1, uppat: 0, rund: -1, ram: false, klipp: 'allt', upp: 0.5 },
    bild:   { namn: 'Bara bild (ingen video)' },
  };
  var STANDARD = 'profil';
  function widgetFor(bild) {
    var rot = bild.closest ? bild.closest('.vyra-topgift') : null, id = rot && rot.dataset ? rot.dataset.id : '';
    try {
      // state är studio.js toppnivå-let — nåbar som namn, inte som window.state.
      var lista = (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets : [];
      for (var i = 0; i < lista.length; i += 1) if (lista[i] && lista[i].id === id) return lista[i];
    } catch (e) { /* ingen widget: förvalen gäller */ }
    return {};
  }
  function formFor(bild) {
    var val = widgetFor(bild).tgVideoForm;
    return FORMER[val] ? val : STANDARD;
  }

  // EGNA FÄRGER (panelens "Videons kantfärg" och "Videons glödfärg", David 2026-10-31). Orörda följer
  // videon profilbilden (formen 'profil') eller gåvans egen färg (de andra formerna).
  var HEX = /^#[0-9a-f]{6}$/i;
  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].join(' '); }
  function egnaFarger(post, profil) {
    var w = widgetFor(post.bild), ram = post.ram.style;
    var kant = HEX.test(w.tgVideoKant || '') ? w.tgVideoKant : '', glodFarg = HEX.test(w.tgVideoGlod || '') ? w.tgVideoGlod : '';
    post.egenGlod = !!glodFarg;
    if (glodFarg) ram.setProperty('--tgv-glod', hexRgb(glodFarg));
    if (profil && glodFarg) ram.boxShadow = '0 0 0 2px ' + glodFarg + ', 0 0 16px ' + glodFarg;
    // Kanten: i 'profil' är det profilsidans egen kant — finns ingen blir den 3 px, och videon krymper
    // innanför den (canvasen ligger ovanpå ramen). I de andra formerna en kontur strax utanför ramen,
    // så att ramens mått inte ändras; polygonerna har ingen rak kant att följa och får bara glöden.
    ram.outline = ''; ram.outlineOffset = '';
    if (kant && profil) {
      ram.borderStyle = 'solid'; ram.borderColor = kant;
      if (!parseFloat(ram.borderWidth)) {
        ram.borderWidth = '3px';
        var c = post.canvas.style;
        c.left = (parseFloat(c.left) + 3) + 'px'; c.top = (parseFloat(c.top) + 3) + 'px';
        c.width = (parseFloat(c.width) - 6) + 'px'; c.height = (parseFloat(c.height) - 6) + 'px';
      }
    } else if (kant && !FORMER[post.form].polygon) { ram.outline = '3px solid ' + kant; ram.outlineOffset = '0'; }
  }

  var STIL = '.vyra-gift-face.tgv-aktiv{overflow:visible!important;border-color:transparent!important;background:transparent!important;box-shadow:none!important}' +
    '.vyra-topgift-ram{position:absolute;pointer-events:none;z-index:2;background:radial-gradient(circle at 50% 35%,#ffffff1f,#0000 70%),#0c0816;' +
    'box-shadow:0 0 0 2px rgb(var(--tgv-glod,217 164 65)/.85),0 0 22px 4px rgb(var(--tgv-glod,217 164 65)/.6);opacity:0;transition:opacity .25s,box-shadow .6s}' +
    '.vyra-topgift-video{position:absolute;pointer-events:none;z-index:3;object-fit:cover;object-position:50% 100%;opacity:0;transition:opacity .25s}' +
    '.tgv-aktiv>.vyra-topgift-ram,.tgv-aktiv>.vyra-topgift-video{opacity:1}' +
    // Glödande ring: bara kanten, motivet syns rakt mot sändningen.
    '.vyra-topgift-ram.tgv-ring{background:none;box-shadow:inset 0 0 0 3px rgb(var(--tgv-glod,217 164 65)),0 0 0 1px rgb(var(--tgv-glod,217 164 65)/.5),0 0 24px 6px rgb(var(--tgv-glod,217 164 65)/.6),inset 0 0 18px 2px rgb(var(--tgv-glod,217 164 65)/.45)}' +
    // Polygonerna: en clip-path klipper bort box-shadow, så ytan klipps i ett barn och glöden läggs
    // som drop-shadow på ramen, där den följer polygonens kant.
    '.vyra-topgift-ram>i{display:none;position:absolute;inset:0;background:radial-gradient(circle at 50% 35%,#ffffff1f,#0000 70%),#0c0816}' +
    '.vyra-topgift-ram.tgv-polygon{background:none;box-shadow:none;filter:drop-shadow(0 0 1.5px rgb(var(--tgv-glod,217 164 65))) drop-shadow(0 0 1.5px rgb(var(--tgv-glod,217 164 65))) drop-shadow(0 0 12px rgb(var(--tgv-glod,217 164 65)/.7))}' +
    '.vyra-topgift-ram.tgv-polygon>i{display:block}';
  function stil() {
    var doc = root.document;
    if (doc.getElementById('vyra-topgift-video-stil')) return;
    var s = doc.createElement('style');
    s.id = 'vyra-topgift-video-stil';
    s.textContent = STIL;
    (doc.head || doc.documentElement).appendChild(s);
  }

  // MODELLENS TEXT. Bara de egenskaper som skrivs här nollas igen, så panelens egna textval (typsnitt,
  // färg, skugga) gäller som förut i alla andra former. Värdet står under namnet och följer med när
  // namnet flyttas, som i playgrounden.
  var TEXTSTIL = ['color', 'fontWeight', 'webkitTextStroke', 'paintOrder', 'textShadow', 'transform', 'position', 'zIndex'];
  function text(post, t) {
    var rot = post.bild.closest ? post.bild.closest('.vyra-topgift') : null;
    var namn = rot && rot.querySelector('.topgift-copy strong'), varde = rot && rot.querySelector('.topgift-copy em');
    [namn, varde].forEach(function (e) {
      if (!e || !e.dataset) return;
      if (e.dataset.tgvText && !t) { TEXTSTIL.forEach(function (p) { e.style[p] = ''; }); delete e.dataset.tgvText; }
    });
    if (!t) return;
    if (namn) {
      namn.dataset.tgvText = '1';
      namn.style.color = t.namnFarg; namn.style.fontWeight = String(t.vikt);
      namn.style.webkitTextStroke = t.kontur + 'px #0a0614d9'; namn.style.paintOrder = 'stroke fill';
      namn.style.textShadow = t.glod ? '0 0 ' + t.glod + 'px ' + t.namnFarg + '88' : 'none';
      namn.style.transform = 'translateY(' + t.namnDy + 'px)';
      // Namnet flyttas ned över videon och ska stå ovanpå den.
      namn.style.position = 'relative'; namn.style.zIndex = '5';
    }
    if (varde) {
      varde.dataset.tgvText = '1';
      varde.style.color = t.vardeFarg; varde.style.fontWeight = String(t.vikt);
      varde.style.transform = 'translateY(' + (t.namnDy + t.vardeDy) + 'px)';
      varde.style.position = 'relative'; varde.style.zIndex = '5';
    }
  }

  function stoppa(post) {
    text(post, null);
    if (post.spelare) post.spelare.stoppa();
    post.stoppad = true;
    [post.ram, post.canvas].forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    if (post.ansikte && post.ansikte.classList) post.ansikte.classList.remove('tgv-aktiv');
    post.bild.style.visibility = '';
  }

  // I formen 'ram' centreras ramen i sidled på gåvobildens ruta men växer mest NEDÅT (andelen upp av tillväxten
  // uppåt): ovanför bilden står widgetens rubrik ("TOP GIFTER"), och en centrerad ram täckte den
  // (sett i Studio 2026-10-31). Nedåt hamnar ramen under namnkortet, som ritas ovanpå — samma
  // staplade bild som hos BetterTok. Designerna sätter bildens storlek olika (62 px klassisk, 110 px
  // royal, !important på flera ställen), så rutan läses av i stället för att gissas.
  function placera(post) {
    var f = FORMER[post.form], b = post.bild;
    var ram = post.ram.style, c = post.canvas.style;
    ram.border = ''; ram.boxShadow = ''; ram.boxSizing = ''; ram.filter = '';
    // Flytten och texten formades mot Design 2 (profil och gåva bredvid varandra, namnet under). I
    // Design 1 vänder kortet och gåvan står ensam ovanför en namnruta — där sköt de videon snett och
    // knuffade namnet ur rutan (sett 2026-11-01). Där centreras formen och texten lämnas orörd.
    var rot = b.closest ? b.closest('.vyra-topgift') : null, design2 = !!(rot && rot.classList.contains('tgd2'));
    text(post, design2 ? f.text : null);
    if (f.profil && rot && rot.classList.contains('tgd3') && placeraIRutan(post)) { egnaFarger(post, false); return; }
    if (f.profil) { placeraSomProfil(post); egnaFarger(post, true); return; }
    var bas = Math.max(b.offsetWidth, b.offsetHeight), sida = Math.round(bas * f.storlek), skala = bas / 110;
    if (!sida) return;
    var dx = design2 ? (f.dx || 0) * skala : 0, dy = design2 ? (f.dy || 0) * skala : 0;
    var vanster = Math.round(b.offsetLeft + b.offsetWidth / 2 - sida / 2 + dx);
    var topp = Math.round(b.offsetTop - (sida - b.offsetHeight) * f.upp + dy);
    // 'I bildrutan' tar bildens egen rundning, så videon får samma form som bilden den ersätter.
    var r = f.radie ? f.radie : f.rund < 0 ? ((root.getComputedStyle && root.getComputedStyle(b).borderRadius) || '0px')
      : f.rund >= 0.5 ? '50%' : Math.round(sida * (f.rund || 0)) + 'px';
    var hojd = Math.round(sida * (1 + f.uppat));
    ram.display = f.ram ? '' : 'none';
    post.ram.className = 'vyra-topgift-ram' + (f.ring ? ' tgv-ring' : '') + (f.polygon ? ' tgv-polygon' : '');
    post.ram.firstChild.style.clipPath = f.polygon ? 'polygon(' + f.polygon + ')' : '';
    ram.left = vanster + 'px'; ram.top = topp + 'px'; ram.width = sida + 'px'; ram.height = sida + 'px'; ram.borderRadius = r;
    c.left = vanster + 'px'; c.top = (topp + sida - hojd) + 'px'; c.width = sida + 'px'; c.height = hojd + 'px';
    // 'nedre': nederhörnen följer ramens rundning och överkanten klipps inte — där sticker motivet ut.
    // Procent i inset() räknas mot den högre canvasen, så nederhörnen får ramens radie i px.
    var rNedre = Math.round(sida * Math.min(f.rund || 0, 0.5)) + 'px';
    // Modellens egen kant och glöd ersätter stilmallens. Polygonerna får dem som drop-shadow (en
    // clip-path klipper bort box-shadow), de rundade som en inre kant och en yttre glöd.
    if (f.kant != null || f.glod != null) {
      var g = 'rgb(var(--tgv-glod,217 164 65)', k = (f.kant || 0) * skala, l = (f.glod || 0) * skala;
      if (f.polygon) ram.filter = [k ? 'drop-shadow(0 0 ' + k / 2 + 'px ' + g + ')) drop-shadow(0 0 ' + k / 2 + 'px ' + g + '))' : '',
        l ? 'drop-shadow(0 0 ' + l / 2 + 'px ' + g + '/.7))' : ''].join(' ').trim() || 'none';
      else ram.boxShadow = [k ? 'inset 0 0 0 ' + k + 'px ' + g + ')' : '', l ? '0 0 ' + l + 'px ' + l / 5 + 'px ' + g + '/.6)' : ''].filter(Boolean).join(',') || 'none';
    }
    egnaFarger(post, false);
    c.clipPath = f.polygon ? 'polygon(' + f.polygon + ')'
      : f.klipp === 'nedre' ? 'inset(0 round 0 0 ' + rNedre + ' ' + rNedre + ')'
      : f.klipp === 'allt' ? 'inset(0 round ' + r + ')' : '';
  }

  // DESIGN 3 (tgd3): gåvan är huvudmotivet i en stor glasruta och profilen bara en liten bricka i
  // hörnet. "Som profilbilden" krympte videon till brickans 60 px mitt i rutan (sett 2026-11-05).
  // Där fyller videon i stället rutans glasyta (.ruta::before), med glasets rundning, och rutan
  // själv är ramen — ingen mörk platta, så glaset och bubblorna syns genom videons genomskinliga delar.
  function placeraIRutan(post) {
    var gf = post.ansikte, ruta = post.bild.closest ? post.bild.closest('.ruta') : null;
    if (!gf || !ruta || !ruta.offsetWidth || gf.offsetParent !== ruta) return false;
    var glas = root.getComputedStyle ? root.getComputedStyle(ruta, '::before') : null;
    var inset = glas ? parseFloat(glas.top) : NaN; if (!(inset >= 0)) inset = 6;
    var radie = glas && parseFloat(glas.borderTopLeftRadius) > 0 ? glas.borderTopLeftRadius : '27px';
    var vanster = Math.round(inset - gf.offsetLeft), topp = Math.round(inset - gf.offsetTop);
    var bredd = Math.round(ruta.offsetWidth - 2 * inset), hojd = Math.round(ruta.offsetHeight - 2 * inset);
    var ram = post.ram.style, c = post.canvas.style;
    post.ram.className = 'vyra-topgift-ram';
    post.ram.firstChild.style.clipPath = '';
    ram.display = 'none';
    c.left = vanster + 'px'; c.top = topp + 'px'; c.width = bredd + 'px'; c.height = hojd + 'px';
    c.clipPath = 'inset(0 round ' + radie + ')';
    return true;
  }

  // SOM PROFILBILDEN: samma ruta som profilsidan (.vyra-profile-face), centrerad på gåvobilden, med
  // profilsidans egen rundning, kant och skugga avlästa — designerna sätter dem olika, så de gissas
  // inte. Videon klipps innanför kanten.
  function placeraSomProfil(post) {
    var b = post.bild, rot = b.closest ? b.closest('.vyra-topgift') : null;
    var pf = rot && rot.querySelector('.vyra-profile-face');
    var ps = pf && root.getComputedStyle ? root.getComputedStyle(pf) : null;
    var bredd = (pf && pf.offsetWidth) || b.offsetWidth, hojd = (pf && pf.offsetHeight) || b.offsetHeight;
    if (!bredd || !hojd) return;
    var vanster = Math.round(b.offsetLeft + b.offsetWidth / 2 - bredd / 2);
    var topp = Math.round(b.offsetTop + b.offsetHeight / 2 - hojd / 2);
    var radie = (ps && ps.borderRadius) || '50%', kant = ps ? parseFloat(ps.borderTopWidth) || 0 : 0;
    var ram = post.ram.style, c = post.canvas.style;
    post.ram.className = 'vyra-topgift-ram';
    post.ram.firstChild.style.clipPath = '';
    ram.display = '';
    ram.left = vanster + 'px'; ram.top = topp + 'px'; ram.width = bredd + 'px'; ram.height = hojd + 'px';
    ram.borderRadius = radie; ram.boxSizing = 'border-box';
    if (ps) { ram.border = ps.border; ram.boxShadow = ps.boxShadow; }
    // Temana (vyra-tema-neon.js) visar gåvan fritt, utan ring. Där syntes ramens mörka yta som en svart fyrkant.
    if (rot && rot.classList.contains('vyra-tema-neon')) ram.display = 'none';
    c.left = (vanster + kant) + 'px'; c.top = (topp + kant) + 'px';
    c.width = (bredd - 2 * kant) + 'px'; c.height = (hojd - 2 * kant) + 'px';
    c.clipPath = 'inset(0 round ' + radie + ')';
  }

  // GLÖDEN I GÅVANS FÄRG: medelfärgen av motivet, vägd med genomskinligheten, läst ur videons
  // färg- och alfahalva i en liten 2D-ruta. Videon kommer från en blob-URL (samma ursprung), så
  // pixlarna går att läsa. Misslyckas det står ramens guld kvar.
  function glod(post) {
    try {
      var s = post.spelare, k = s && s.konfig, v = s && s.video;
      if (!k || !v || v.readyState < 2) return;
      var N = 24, doc = root.document, c = doc.createElement('canvas');
      c.width = N * 2; c.height = N;
      var x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(v, k.farg[0], k.farg[1], k.farg[2], k.farg[3], 0, 0, N, N);
      x.drawImage(v, k.alfa[0], k.alfa[1], k.alfa[2], k.alfa[3], N, 0, N, N);
      var d = x.getImageData(0, 0, N * 2, N).data, sum = [0, 0, 0], vikt = 0;
      for (var y = 0; y < N; y += 1) for (var i = 0; i < N; i += 1) {
        var f = (y * N * 2 + i) * 4, a = d[(y * N * 2 + N + i) * 4] / 255;
        if (a < 0.3) continue;
        sum[0] += d[f] * a; sum[1] += d[f + 1] * a; sum[2] += d[f + 2] * a; vikt += a;
      }
      if (vikt < 4) return;
      var rgb = sum.map(function (t) { return t / vikt; });
      // Mättnad upp: en medelfärg blir grå-brun, glöden ska lysa i gåvans ton.
      var medel = (rgb[0] + rgb[1] + rgb[2]) / 3;
      rgb = rgb.map(function (t) { return Math.max(0, Math.min(255, Math.round(medel + (t - medel) * 1.8 + 30))); });
      post.ram.style.setProperty('--tgv-glod', rgb.join(' '));
    } catch (e) { /* guldet står kvar */ }
  }

  function starta(bild, url, form) {
    var motor = root.VyraGavovideo;
    if (!motor) return;
    stil();
    var doc = root.document, ansikte = bild.parentNode;
    var ram = doc.createElement('div');
    ram.className = 'vyra-topgift-ram';
    ram.setAttribute('aria-hidden', 'true');
    ram.appendChild(doc.createElement('i'));
    var canvas = doc.createElement('canvas');
    canvas.className = 'vyra-topgift-video';
    canvas.setAttribute('aria-hidden', 'true');
    if (root.getComputedStyle(ansikte).position === 'static') ansikte.style.position = 'relative';
    ansikte.insertBefore(canvas, bild.nextSibling);
    ansikte.insertBefore(ram, canvas);
    var post = { bild: bild, ansikte: ansikte, ram: ram, canvas: canvas, url: url, form: form, spelare: null, stoppad: false, id: widgetId(bild) };
    spelare.push(post);
    placera(post);
    motor.spela(canvas, url, { loopa: true }).then(function (s) {
      if (post.stoppad) { s.stoppa(); return; }
      post.spelare = s;
      // post.ansikte/post.bild, inte de lokala: flytta() kan ha bytt nod medan zip:en hämtades.
      post.ansikte.classList.add('tgv-aktiv');
      post.bild.style.visibility = 'hidden';
      setTimeout(function () { if (!post.stoppad && !post.egenGlod) glod(post); }, 700);
    }).catch(function () {
      // Spelas den inte står bilden kvar — samma läge som innan modulen fanns.
      stoppa(post);
      spelare = spelare.filter(function (p) { return p !== post; });
    });
  }

  // EN OMRITNING RIVER INTE VIDEON (2026-11-09, Davids sändning: "Top Gift spelar inte hela videon").
  //
  // render() byter ut widgetens DOM. Förut stoppades då spelaren, och en ny startades från första
  // rutan när stam() nästa gång gick — upp till en sekund senare, plus tiden att starta videon.
  // Uppmätt i Chrome med en render() var sjätte sekund: videon borta 0,5–1,6 s varje gång, och i
  // Design 2 och 3 (som inte vänder) kom den aldrig längre än 4–6 s av 9. Nu flyttas samma canvas
  // och samma video över till widgetens nya nod: WebGL-ytan följer med canvasen och videon spelar
  // vidare där den var. En MutationObserver nedan gör det i samma bildruta som omritningen.
  function widgetId(bild) {
    var rot = bild.closest ? bild.closest('.vyra-topgift') : null;
    return (rot && rot.dataset && rot.dataset.id) || '';
  }
  function flytta(post) {
    if (!post.id || post.stoppad) return false;
    var bilder = root.document.querySelectorAll('.vyra-topgift .vyra-gift-face img');
    for (var i = 0; i < bilder.length; i += 1) {
      var b = bilder[i], a = b.parentNode;
      if (!a || widgetId(b) !== post.id || formFor(b) !== post.form) continue;
      if (spelare.some(function (p) { return p !== post && p.bild === b; })) continue;
      if (root.getComputedStyle(a).position === 'static') a.style.position = 'relative';
      a.insertBefore(post.canvas, b.nextSibling);
      a.insertBefore(post.ram, post.canvas);
      post.bild = b; post.ansikte = a;
      if (post.spelare) { a.classList.add('tgv-aktiv'); b.style.visibility = 'hidden'; }
      return true;
    }
    return false;
  }

  // Varje Top Gift-bild ska ha exakt en spelare för den aktuella länken. Körs efter varje rekord,
  // när en Top Gift ritats om och en gång i sekunden.
  function stam() {
    var doc = root.document;
    spelare = spelare.filter(function (p) {
      var kvar = p.url === aktuell && (p.bild.isConnected || flytta(p)) && p.canvas.isConnected && p.form === formFor(p.bild);
      if (!kvar) stoppa(p);
      return kvar;
    });
    spelare.forEach(placera);
    if (!aktuell) return;
    var bilder = doc.querySelectorAll('.vyra-topgift .vyra-gift-face img');
    for (var i = 0; i < bilder.length; i += 1) {
      var bild = bilder[i];
      if (!bild.parentNode) continue;
      if (spelare.some(function (p) { return p.bild === bild; })) continue;
      var form = formFor(bild);
      if (form === 'bild') continue;
      starta(bild, aktuell, form);
    }
  }

  function paGava(event) {
    var e = event && event.detail;
    if (!e || String(e.type || '').toLowerCase() !== 'gift') return;
    var records = root.VyraGiftRecords;
    if (!records || typeof records.bedom !== 'function') return;
    var beslut = records.bedom(e);
    if (!beslut || !beslut.gift) return;          // inget nytt rekord: allt står kvar
    var url = String(e.giftVideo || '');
    spara(GILTIG.test(url) ? url : '');            // nytt rekord utan video: bilden tar över
    stam();
  }

  root.addEventListener('vyra-live-event', paGava);
  root.addEventListener('vyra-live-session', function (event) {
    if (event && event.detail && event.detail.event === 'live:start') { spara(''); stam(); }
  });
  setInterval(stam, 1000);
  setInterval(synka, 100);
  // En ny Top Gift-nod i DOM:en = en omritning. Observatören körs innan bildrutan målas, så videon
  // står redan i den nya noden när den syns. Bara när en video spelar, och bara för Top Gift-noder —
  // modulens egna canvas och ram matchar inte och kan inte väcka den igen.
  if (typeof root.MutationObserver === 'function' && root.document.body) {
    new root.MutationObserver(function (lista) {
      if (!spelare.length) return;
      for (var i = 0; i < lista.length; i += 1) {
        var nya = lista[i].addedNodes;
        for (var j = 0; j < nya.length; j += 1) {
          var n = nya[j];
          if (n.nodeType === 1 && ((n.matches && n.matches('.vyra-topgift')) || (n.querySelector && n.querySelector('.vyra-topgift')))) { stam(); return; }
        }
      }
    }).observe(root.document.body, { childList: true, subtree: true });
  }
  root.VyraTopGiftVideo = {
    stam: stam,
    synka: synka,
    varvS: varvS,
    aktuell: function () { return aktuell; },
    // Panelens alternativ (vyra-topgift-panel.js läser dem när panelen byggs).
    former: Object.keys(FORMER).map(function (k) { return [k, FORMER[k].namn]; }),
  };
})(window);
