// vyra-sprak.js — VYRA på svenska och engelska (Davids beslut 2026-10-21: "hela vyra ska ha båda
// språken, engelska och svenska, och fungera på båda sätt").
//
// SVENSKA ÄR KÄLLAN. Sidorna och skripten är skrivna på svenska och förblir det; ingen fil behöver
// skrivas om. När engelska är valt översätts det som syns med en ordlista (vyra-sprak-en.js):
// textnoder och attributen placeholder, aria-label, title, alt och meta-content. En MutationObserver
// översätter också text som skripten skriver senare (felmeddelanden, knappar som byter text), så
// landing-login.js m.fl. behöver inte känna till språket.
//
// VALET: sparas i localStorage ('vyra-sprak') och delas av alla sidor på samma ursprung, studion
// inräknad. ?lang=en / ?lang=sv i adressen väljer och sparar. Utan val är det svenska — med flit inte
// webbläsarens språk: en engelsk webbläsare som aldrig valt får samma sida som förut, och inget
// av de prov som läser den svenska texten beror på maskinens språkinställning.
//
// VyraLang.current() är den krok guardian-emblem-fas.js redan väntar på (sprak(w), "den enda raden
// som byts när VyraLang byggs").
//
// STEG 2 (2026-10-22): studion. studio.html laddar filen, men BARA studiolägets chrome översätts:
//   * OVERLAYLÄGET (?overlay, OBS-utgången) får ingen VyraLang alls.
//   * WIDGETINNEHÅLLET rörs inte HÄR: sidan anger med data-sprak-utom på <html> vilka delar som är
//     sändningstext (duken, widgetarna, katalogens förhandsvisningar, widgetens namn i panelen). De
//     delarna och allt med data-sprak-orort hoppas över, och vandringen går aldrig ens in i dem.
//     Egenskapspanelen själv är chrome och översätts sedan 2026-12-11 (vyra-sprak-panel-en.js).
//   * STEG 3 (2026-12-11): sändningens språk. Widgetarnas text översätts av vyra-sprak-sandning.js
//     med en egen ordlista (vyra-sprak-widget-en.js), på duken och i OBS — den följer valet här via
//     händelsen 'vyra-sprak' och layoutfältet state.sandningsSprak. Studions ordlista når aldrig in
//     i en widget: där står tittarnas namn och chattrader.
//   * Svenska kostar ingenting: observern kopplas bara in medan engelska är valt.
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.VyraLang) return;
  try { if (new URLSearchParams(location.search).has('overlay')) return; } catch (_) {}

  const NYCKEL = 'vyra-sprak';
  // FLER SPRÅK (2026-12-26). Svenska är källan och engelskan ligger alltid i sidan. Ett tredje språk har en
  // egen ordlista (vyra-sprak-<kod>.js) som hämtas först när språket väljs. Saknas en text där visas engelskan,
  // aldrig svenskan. SYNLIGA är de språk väljaren ritar: ett språk läggs till där när texterna är granskade.
  const SPRAK = ['sv', 'en', 'es', 'pt', 'de', 'tr', 'no', 'fi', 'el'];
  const SYNLIGA = ['sv', 'en', 'es', 'pt', 'de', 'tr', 'no', 'fi', 'el'];
  const EGNA = { es: { fil: 'vyra-sprak-es.js?v=20261229-12', namn: 'VyraSprakEs' }, pt: { fil: 'vyra-sprak-pt.js?v=20261229-12', namn: 'VyraSprakPt' }, de: { fil: 'vyra-sprak-de.js?v=20261229-12', namn: 'VyraSprakDe' }, tr: { fil: 'vyra-sprak-tr.js?v=20261229-12', namn: 'VyraSprakTr' }, no: { fil: 'vyra-sprak-no.js?v=20261229-12', namn: 'VyraSprakNo' }, fi: { fil: 'vyra-sprak-fi.js?v=20261229-12', namn: 'VyraSprakFi' }, el: { fil: 'vyra-sprak-el.js?v=20261229-12', namn: 'VyraSprakEl' } };
  const ATTR = ['placeholder', 'aria-label', 'title', 'alt'];

  // EN SIDA PÅ ETT BESTÄMT SPRÅK (2026-12-21). en.html är startsidan redan översatt, med egen adress så
  // att Google kan indexera den (scripts/engelsk-startsida.js). Den sidan ÄR engelska: sparat val och
  // ?lang gäller inte där. Väljaren byter sida i stället för att översätta på plats (gaTillSprak).
  const SIDANS_SPRAK = document.documentElement.getAttribute('data-sprak-sida');

  function lasVal() {
    if (SPRAK.includes(SIDANS_SPRAK)) { try { localStorage.setItem(NYCKEL, SIDANS_SPRAK); } catch (_) {} return SIDANS_SPRAK; }
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q && SPRAK.includes(q)) { try { localStorage.setItem(NYCKEL, q); } catch (_) {} return q; }
    } catch (_) {}
    try { const v = localStorage.getItem(NYCKEL); if (SPRAK.includes(v)) return v; } catch (_) {}
    return 'sv';
  }

  let aktuellt = lasVal();
  const ordlista = () => (window.VyraSprakEn && window.VyraSprakEn.text) || {};
  const monster = () => (window.VyraSprakEn && window.VyraSprakEn.monster) || [];
  const egen = () => (EGNA[aktuellt] && window[EGNA[aktuellt].namn]) || null;

  // Översätt en svensk sträng. Blanktecken runt texten behålls; okänd text lämnas som den är.
  //
  // MINNET. Studion ritar om samma vy om och om igen (render() river #view), så samma strängar
  // kommer tillbaka hela tiden — och de flesta är INTE i ordlistan (namn, siffror, widgettext), vilket
  // annars betyder att varje mönster prövas på varje textnod vid varje omritning. Svaret sparas per
  // sträng; minnet töms om det växer förbi MINNE_MAX (ett slags enkel tak, inte LRU).
  const MINNE_MAX = 5000;
  let minne = new Map();
  function oversatt(sv) {
    if (aktuellt === 'sv' || typeof sv !== 'string') return sv;
    const sparat = minne.get(sv);
    if (sparat !== undefined) return sparat;
    const ut = oversattNy(sv);
    if (minne.size >= MINNE_MAX) minne = new Map();
    minne.set(sv, ut);
    return ut;
  }
  function oversattNy(sv) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(sv);
    const kärna = m[2].replace(/\s+/g, ' ');
    if (!kärna) return sv;
    const e = egen();
    if (e) {
      if (e.text[kärna] != null) return m[1] + e.text[kärna] + m[3];
      // Ett mönster som inte kunde översätta sin del lämnar texten orörd: då får nästa mönster försöka.
      for (const [re, ut] of e.monster) if (re.test(kärna)) { const nytt = kärna.replace(re, ut); if (nytt !== kärna) return m[1] + nytt + m[3]; }
    }
    const exakt = ordlista()[kärna];
    if (exakt != null) return m[1] + exakt + m[3];
    for (const [re, ut] of monster()) {
      if (re.test(kärna)) return m[1] + kärna.replace(re, ut) + m[3];
    }
    return sv;
  }

  // Originalet sparas per nod/attribut, så att svenska kan återställas utan omladdning. Har ett
  // skript skrivit ny text sedan dess (texten är varken originalet eller översättningen) gäller den
  // nya texten som original.
  const original = new WeakMap();
  let skriver = false;

  // Det som aldrig översätts: kod och sidans egna undantag. Fält användaren skriver i (textarea,
  // contenteditable) får sina attribut översatta — placeholdern är chrome — men aldrig sin text.
  const ALLTID_UTOM = 'script, style, noscript, title, [data-sprak-orort]';
  const SKRIVFALT = 'textarea, [contenteditable]';
  const egetUtom = (document.documentElement.getAttribute('data-sprak-utom') || '').trim();
  const UTOM = egetUtom ? ALLTID_UTOM + ', ' + egetUtom : ALLTID_UTOM;
  const UTOM_TEXT = UTOM + ', ' + SKRIVFALT;
  const utanfor = el => !!(el && el.closest && el.closest(UTOM));

  // `kand` = anroparen vet redan att noden ligger utanför undantagen (vandringen nedan har
  // hoppat över dem), så closest() behöver inte köras igen för varje textnod.
  function rorText(nod, kand) {
    const p = nod.parentElement;
    if (!p) return;
    if (!kand && p.closest(UTOM_TEXT)) return;
    const nu = nod.nodeValue;
    let o = original.get(nod);
    if (!o || (nu !== o.sv && nu !== o.en)) { o = { sv: nu, en: null }; original.set(nod, o); }
    o.en = oversatt(o.sv);
    let mal = aktuellt !== 'sv' ? o.en : o.sv;
    // TEXT SOM HÄRLETTS UR EN ÖVERSATT TEXT. Studion skriver #title ur navetikettens textContent —
    // på engelska alltså "Settings", som då ÄR originalet för noden och inte kan återställas. Där
    // sidan märkt det med data-sprak-tillbaka slås den engelska texten upp baklänges i ordlistan.
    if (aktuellt === 'sv' && mal === nu && p.closest('[data-sprak-tillbaka]')) {
      const sv = omvand()[nu.trim()];
      if (sv) mal = nu.replace(nu.trim(), sv);
    }
    if (nu !== mal) {
      if (aktuellt !== 'sv' && (uppgivnaSig.size && uppgivnaSig.has(signatur(p, o.sv)) || slinga(p, o.sv))) return;
      // ETT VAL UTAN value-ATTRIBUT har sin text som värde: <option>Guld</option> ger select.value
      // "Guld". Översätts texten byts värdet också, och panelen sparar "Gold" i widgeten — som
      // svenska sedan inte känner igen. Det svenska värdet skrivs därför in som attribut först.
      if (aktuellt !== 'sv' && p.tagName === 'OPTION' && !p.hasAttribute('value')) { skriver = true; p.setAttribute('value', p.value); skriver = false; }
      skriver = true; nod.nodeValue = mal; skriver = false;
    }
  }

  // ÅTERKOPPLINGSSKYDD. Många skript skriver "bara vid ändring": `if (el.textContent !== text)
  // el.textContent = text`. Översätts texten ser skriptet en ändring, skriver svenskan igen, vi
  // översätter igen — en mikrouppgiftsslinga som låser sidan (uppmätt 2026-10-22 på Bakgrund-knappen
  // i stage-background.js: 9 866 varv innan sidan ens hann bli klar). Skriver vi om samma element
  // fler än SLINGA_MAX gånger inom en sekund ger vi upp det elementet: det får stå kvar på svenska,
  // och resten av sidan fortsätter. Skripten kan undvika det genom att jämföra mot VyraLang.t(text).
  // Gränsen är högt satt med flit: studions laddning skriver #title 108 gånger på någon sekund helt
  // legitimt (uppmätt, svenska), medan en slinga når tusentals varv på samma tid.
  //
  // SIGNATUREN. Ritar sidan om sig byggs elementet nytt, och ett nytt element hade fått gå sina 500
  // varv igen vid varje omritning (uppmätt på formatstatusen i layout-format.js). När ett element
  // väl gett sig minns vi därför dess form — tagg, klass och svensk text — och rör aldrig ett element
  // med samma form igen under sidans livstid. Bara bevisade slingor hamnar här, så "⚙ Anpassa" på
  // katalogens tvåhundra kort påverkas inte av det.
  const SLINGA_MAX = 500;
  const varv = new WeakMap();
  const uppgivna = new WeakSet();
  const uppgivnaSig = new Set();
  const signatur = (el, sv) => el.tagName + '.' + (typeof el.className === 'string' ? el.className : '') + '|' + sv;
  function slinga(el, sv) {
    if (uppgivna.has(el)) return true;
    const nu = Date.now();
    let v = varv.get(el);
    if (!v || nu - v.t > 1000) { v = { t: nu, n: 0 }; varv.set(el, v); }
    if (++v.n <= SLINGA_MAX) return false;
    uppgivna.add(el);
    uppgivnaSig.add(signatur(el, sv));
    try { console.warn('[vyra-sprak] återkoppling — elementet lämnas på svenska:', sv, el); } catch (_) {}
    return true;
  }

  let omvandCache = null, omvandKalla = null;
  function omvand() {
    const e = egen(), lista = e ? e.text : ordlista();
    if (omvandCache && omvandKalla === lista) return omvandCache;
    omvandCache = {};
    omvandKalla = lista;
    for (const [sv, en] of Object.entries(lista)) if (sv !== en && !(en in omvandCache)) omvandCache[en] = sv;
    return omvandCache;
  }

  function rorAttr(el, namn) {
    const nu = el.getAttribute(namn);
    if (nu == null) return;
    let karta = original.get(el);
    if (!karta) { karta = {}; original.set(el, karta); }
    let o = karta[namn];
    if (!o || (nu !== o.sv && nu !== o.en)) { o = { sv: nu, en: null }; karta[namn] = o; }
    o.en = oversatt(o.sv);
    const mal = aktuellt !== 'sv' ? o.en : o.sv;
    if (nu !== mal) {
      const nyckel = '@' + namn + ':' + o.sv;
      if (aktuellt !== 'sv' && (uppgivnaSig.size && uppgivnaSig.has(signatur(el, nyckel)) || slinga(el, nyckel))) return;
      skriver = true; el.setAttribute(namn, mal); skriver = false;
    }
  }

  function rorElement(el, kand) {
    if (!kand && utanfor(el)) return;
    for (const a of ATTR) if (el.hasAttribute(a)) rorAttr(el, a);
    if (el.tagName === 'META' && el.hasAttribute('content') && /^(description|og:|twitter:)/.test(el.getAttribute('name') || el.getAttribute('property') || '')) rorAttr(el, 'content');
  }

  function rorTrad(rot) {
    if (!rot) return;
    if (rot.nodeType === 3) { rorText(rot); return; }
    if (rot.nodeType !== 1 && rot.nodeType !== 9) return;
    const start = rot.nodeType === 9 ? rot.documentElement : rot;
    if (!start || !start.isConnected || utanfor(start)) return;
    rorElement(start, true);
    // Undantagna delträd avvisas i sin helhet (FILTER_REJECT): en duk med hundra widgetnoder
    // kostar en matches() i stället för hundra closest().
    if (start.closest(SKRIVFALT)) return;
    const tw = document.createTreeWalker(start, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: n => {
        if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
        if (n.matches(UTOM)) return NodeFilter.FILTER_REJECT;
        if (n.matches(SKRIVFALT)) { rorElement(n, true); return NodeFilter.FILTER_REJECT; }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = tw.nextNode())) { if (n.nodeType === 3) rorText(n, true); else rorElement(n, true); }
  }

  function tillampa() {
    document.documentElement.lang = aktuellt;
    rorTrad(document);
    if (document.title) {
      let o = original.get(document);
      if (!o || (document.title !== o.sv && document.title !== o.en)) { o = { sv: document.title, en: null }; original.set(document, o); }
      o.en = oversatt(o.sv);
      document.title = aktuellt !== 'sv' ? o.en : o.sv;
    }
    visaVal();
  }

  // Text som skripten skriver efter laddningen. Observern levererar i en mikrouppgift, alltså
  // samlat efter en hel render() — ett innerHTML på #view blir EN post med de nya noderna.
  // Våra egna skrivningar ger nya poster; de är redan rätt, så de kastas med takeRecords() i stället
  // för att gå ett varv till (ingen återkoppling, inget dubbelarbete).
  const obs = new MutationObserver(lista => {
    if (skriver || aktuellt === 'sv') return;
    for (const m of lista) {
      if (m.type === 'characterData') rorText(m.target);
      else if (m.type === 'attributes') { if (ATTR.includes(m.attributeName)) rorAttr(m.target, m.attributeName); }
      else m.addedNodes.forEach(n => rorTrad(n));
    }
    obs.takeRecords();
  });
  let observerar = false;
  function koppla() {
    if (aktuellt !== 'sv' && !observerar) {
      obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
      observerar = true;
    } else if (aktuellt === 'sv' && observerar) {
      obs.disconnect();
      observerar = false;
    }
  }

  // Hämtar det valda språkets ordlista en gång och översätter om sidan när den kommit. Fram till dess
  // (och om hämtningen misslyckas) står engelskan där.
  const hamtade = {};
  function hamtaEgen() {
    const kod = aktuellt, e = EGNA[kod];
    if (!e || window[e.namn] || hamtade[kod]) return;
    const js = document.createElement('script');
    hamtade[kod] = js;
    js.src = e.fil;
    js.onload = () => {
      if (aktuellt !== kod) return;
      minne = new Map();
      tillampa();
      if (observerar) obs.takeRecords();
      try { window.dispatchEvent(new CustomEvent('vyra-sprak', { detail: { sprak: kod } })); } catch (_) {}
    };
    js.onerror = () => { delete hamtade[kod]; js.remove(); };
    document.head.append(js);
  }

  function valj(sprak) {
    if (!SPRAK.includes(sprak) || sprak === aktuellt) return;
    aktuellt = sprak;
    minne = new Map();
    try { localStorage.setItem(NYCKEL, sprak); } catch (_) {}
    tillampa();
    if (observerar) obs.takeRecords();
    koppla();
    hamtaEgen();
    try { window.dispatchEvent(new CustomEvent('vyra-sprak', { detail: { sprak } })); } catch (_) {}
  }

  // HAR SIDAN EN EGEN ADRESS PÅ DET SPRÅKET (<link rel=alternate hreflang>) går väljaren dit, så att
  // det bara finns en engelsk startsida och den är den Google ser. Sökvägen tas ur länken men inte
  // värden: lokalt och i skrivbordsappen stannar man på samma server. Svarar true om sidan byts.
  function gaTillSprak(sprak) {
    if (!SPRAK.includes(sprak) || sprak === aktuellt) return false;
    // En sida på ett bestämt språk (en.html) kan inte visa ett tredje: då går väljaren till huvudsidan,
    // som läser det sparade valet.
    const lank = document.querySelector('link[rel="alternate"][hreflang="' + sprak + '"]')
      || (SIDANS_SPRAK ? document.querySelector('link[rel="alternate"][hreflang="x-default"]') : null);
    if (!lank) return false;
    let mal;
    try { mal = new URL(lank.getAttribute('href'), location.href).pathname; } catch (_) { return false; }
    if (!mal || mal === location.pathname || (mal === '/' && /\/index\.html$/.test(location.pathname))) return false;
    try { localStorage.setItem(NYCKEL, sprak); } catch (_) {}
    location.assign(mal + location.hash);
    return true;
  }

  // Språkväljaren (SYNLIGA) ritas där sidan har en plats för den ([data-sprakval]).
  // EN KNAPP OCH EN LISTA (2026-12-27, Davids val). Förut stod språken på rad (SV EN ES PT) och raden växte för
  // varje nytt språk. Listan ligger i webbläsarens översta lager (popover), så inget sidhuvud kan klippa den;
  // tryck utanför och Esc stänger den. Saknas popover (äldre webbläsare) visas och döljs den med hidden.
  // Allt utseende står i LISTSTIL: sidornas egna stilfiler har inga regler för knapparna.
  const NAMN = { sv: 'Svenska', en: 'English', es: 'Español', pt: 'Português', de: 'Deutsch', tr: 'Türkçe', no: 'Norsk', fi: 'Suomi', el: 'Ελληνικά' };
  const IKON = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const BREDD = 184;
  const VALJ = '[data-sprakval][data-sprakval][data-sprakval] ';
  const LISTSTIL = '[data-sprakval]{display:inline-flex}'
    + VALJ + 'button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}'
    + VALJ + '.sprakval-knapp{display:inline-flex!important;align-items:center;gap:8px!important;min-height:36px!important;padding:0 12px!important;border:1px solid rgba(255,255,255,.16)!important;border-radius:10px!important;background:rgba(255,255,255,.04)!important;box-shadow:none!important;color:#fff!important;font:600 13px/1 Archivo,Inter,system-ui,sans-serif!important;letter-spacing:0!important;white-space:nowrap}'
    + VALJ + '.sprakval-knapp:hover{background:rgba(255,255,255,.09)!important}'
    + VALJ + 'button:focus-visible{outline:2px solid #ff7aa8!important;outline-offset:2px}'
    + VALJ + 'button svg{margin:0!important;color:inherit!important;flex:none!important}'
    + VALJ + '.sprakval-knapp svg{width:16px!important;height:16px!important;opacity:.8!important}'
    + VALJ + '.sprakval-knapp svg:last-child{width:14px!important;height:14px!important;opacity:.6!important;transition:transform .18s}'
    + VALJ + '.sprakval-knapp[aria-expanded="true"] svg:last-child{transform:rotate(180deg)}'
    + VALJ + '.sprakval-lista{position:fixed;inset:auto;margin:0;box-sizing:border-box;width:' + BREDD + 'px;padding:6px;border:1px solid rgba(255,255,255,.14);border-radius:12px;background:#14121c;box-shadow:0 18px 44px rgba(0,0,0,.55);z-index:9999;overflow:auto;overscroll-behavior:contain}'
    + VALJ + '.sprakval-lista[hidden]{display:none}'
    + VALJ + '.sprakval-lista button{display:flex!important;align-items:center;justify-content:space-between;width:100%;min-height:40px!important;margin:0!important;padding:0 12px!important;border:0!important;border-radius:8px!important;background:none!important;box-shadow:none!important;color:rgba(255,255,255,.78)!important;font:500 14px/1 Archivo,Inter,system-ui,sans-serif!important;letter-spacing:0!important;text-align:left}'
    + VALJ + '.sprakval-lista button:hover{background:rgba(255,255,255,.06)!important;color:#fff!important}'
    + VALJ + '.sprakval-lista button[aria-pressed="true"]{background:rgba(255,255,255,.08)!important;color:#fff!important}'
    + VALJ + '.sprakval-lista button svg{width:16px!important;height:16px!important;opacity:1!important;color:#ff4d8d!important;visibility:hidden}'
    + VALJ + '.sprakval-lista button[aria-pressed="true"] svg{visibility:visible}'
    + '@media (max-width:900px),(pointer:coarse){' + VALJ + '.sprakval-knapp,' + VALJ + '.sprakval-lista button{min-height:44px!important}}'
    + '@media (prefers-reduced-motion:reduce){' + VALJ + '.sprakval-knapp svg:last-child{transition:none}}'
    + '.sprakval-hornet{position:absolute;top:16px;right:16px;z-index:50}';

  function visaVal() {
    document.querySelectorAll('[data-sprakval] button[data-sprak]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sprak === aktuellt)));
    document.querySelectorAll('[data-sprakval] .sprakval-namn').forEach(n => { n.textContent = NAMN[aktuellt]; n.lang = aktuellt; });
  }

  function byggVal(plats, nr) {
    plats.setAttribute('role', 'group');
    plats.setAttribute('aria-label', 'Språk');
    plats.innerHTML = '<button type="button" class="sprakval-knapp" aria-expanded="false">' + IKON('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18"/>')
      + '<span class="sprakval-namn" data-sprak-orort></span>' + IKON('<path d="m6 9 6 6 6-6"/>') + '</button>'
      + '<div class="sprakval-lista" id="vyra-sprakval-' + nr + '" data-sprak-orort>'
      + SYNLIGA.map(k => '<button type="button" data-sprak="' + k + '" lang="' + k + '">' + NAMN[k] + IKON('<path d="m5 12.5 4.5 4.5L19 7"/>') + '</button>').join('') + '</div>';
    const knapp = plats.querySelector('.sprakval-knapp'), lista = plats.querySelector('.sprakval-lista');
    const pop = typeof lista.showPopover === 'function';
    let oppen = false;
    knapp.setAttribute('aria-controls', lista.id);
    // Under knappen, högerkant mot högerkant, men aldrig utanför skärmen. Får den inte plats under läggs den ovanför.
    const placera = () => {
      const r = knapp.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight;
      const rad = parseFloat(getComputedStyle(lista.querySelector('button')).minHeight) || 40, h = Math.min(rad * SYNLIGA.length + 14, vh - 16);
      const under = r.bottom + 8 + h <= vh - 8 || r.top - 8 - h < 8;
      lista.style.left = Math.round(Math.max(8, Math.min(r.right - BREDD, vw - BREDD - 8))) + 'px';
      lista.style.top = Math.round(under ? Math.max(8, Math.min(r.bottom + 8, vh - h - 8)) : r.top - 8 - h) + 'px';
      lista.style.maxHeight = h + 'px';
    };
    const satt = v => {
      oppen = v;
      knapp.setAttribute('aria-expanded', String(v));
      const lyssna = v ? 'addEventListener' : 'removeEventListener';
      window[lyssna]('resize', stang);
      window[lyssna]('scroll', stang, true);
      if (!pop) document[lyssna]('pointerdown', trycktUtanfor, true);
    };
    const stang = e => {
      if (!oppen || (e && e.target && e.target.nodeType === 1 && lista.contains(e.target))) return;
      if (pop) lista.hidePopover(); else { lista.hidden = true; satt(false); }
    };
    const trycktUtanfor = e => { if (!plats.contains(e.target)) stang(); };
    if (pop) {
      // popovertarget gör att ett tryck på knappen medan listan är öppen stänger den i stället för att öppna den igen.
      lista.setAttribute('popover', 'auto');
      knapp.setAttribute('popovertarget', lista.id);
      lista.addEventListener('beforetoggle', e => { if (e.newState === 'open') placera(); satt(e.newState === 'open'); });
    } else {
      lista.hidden = true;
      knapp.addEventListener('click', () => { if (oppen) stang(); else { placera(); lista.hidden = false; satt(true); } });
    }
    plats.addEventListener('click', e => {
      const b = e.target.closest('button[data-sprak]');
      if (!b) return;
      if (oppen) { stang(); knapp.focus(); }
      if (!gaTillSprak(b.dataset.sprak)) valj(b.dataset.sprak);
    });
    plats.addEventListener('keydown', e => {
      if (e.key === 'Escape' && oppen) { e.stopPropagation(); if (!pop) { stang(); knapp.focus(); } return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const alla = [...lista.querySelectorAll('button')], steg = e.key === 'ArrowDown' ? 1 : -1;
      if (!oppen) { knapp.click(); (lista.querySelector('[aria-pressed="true"]') || alla[0]).focus(); return; }
      alla[(alla.indexOf(document.activeElement) + steg + alla.length) % alla.length].focus();
    });
  }

  function ritaVal() {
    document.querySelectorAll('[data-sprakval]').forEach((plats, i) => { if (!plats.querySelector('button[data-sprak]')) byggVal(plats, i + 1); });
    if (!document.getElementById('vyra-sprak-stil')) {
      const s = document.createElement('style');
      s.id = 'vyra-sprak-stil';
      s.textContent = LISTSTIL;
      document.head.append(s);
    }
  }

  function start() {
    ritaVal();
    tillampa();
    koppla();
    hamtaEgen();
  }

  // Elementets text på svenska, oavsett vilket språk som visas. För kod som sorterar eller grupperar efter en rubrik.
  function kalla(el) {
    let ut = '';
    const ga = n => { if (n.nodeType === 3) { const o = original.get(n); ut += o && n.nodeValue === o.en ? o.sv : n.nodeValue; } else n.childNodes.forEach(ga); };
    if (el) ga(el);
    return ut;
  }
  window.VyraLang = { current: () => aktuellt, set: valj, t: oversatt, tillampa, kalla };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
