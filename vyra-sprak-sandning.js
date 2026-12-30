// vyra-sprak-sandning.js — SÄNDNINGENS SPRÅK: texten i widgetarna, på duken och i OBS.
//
// Davids beslut 2026-12-11: "gör texten i widgetarna på engelska också", och sändningen FÖLJER
// STUDIONS SV/EN. Det finns ingen egen brytare: väljer streamern EN i studion blir både duken och
// OBS-länken engelska, och duken visar alltid exakt det tittarna ser.
//
// VARFÖR EN EGEN FIL OCH INTE vyra-sprak.js. Den filen översätter studions chrome och kliver av helt
// i overlayläget. Sändningstexten skiljer sig på tre punkter som alla hade blivit undantag där:
//
//   1. KÄLLAN. OBS har en egen webbläsare med eget localStorage och läser SERVERNS kopia av layouten
//      (cloud-sync.js). Studions språkval i localStorage når aldrig dit. Valet skrivs därför in i
//      layouten själv, `state.sandningsSprak` — samma väg som brandKit — och följer med varje
//      sparning till molnet. Studion skriver fältet, overlayn läser det. Svenska är frånvaron av
//      fältet: en svensk layout skrivs aldrig om bara för att någon öppnade studion.
//
//   2. ORDLISTAN. Widgetarna visar TITTARNAS text: namn, chattrader, gåvonamn. Studions ordlista har
//      tusentals korta chrome-ord ("Tack", "Mål", "Guld") som en tittare kan skriva som hela sin
//      kommentar. Här används därför BARA widgetordlistan (vyra-sprak-widget-en.js), med widgetarnas
//      egna standardtexter, och bara hela strängar — aldrig ett ord inne i en mening.
//
//   3. CANVAS. 29 widgetar ritar text med <canvas> (Pixi-spelen, hjulen). Den texten finns inte i
//      DOM:en. fillText/strokeText/measureText översätts därför också, så att mätningen och
//      ritningen alltid gäller samma sträng.
//
// Widgetens egna SPARADE fält (titeln "FLEST HJÄRTAN" i state) skrivs aldrig om. Översättningen
// sker när texten visas, så en layout kan växla språk fram och tillbaka utan att något går förlorat,
// och en titel streamern själv skrivit ("Kvällens kung") lämnas i fred eftersom den inte står i
// ordlistan.
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.VyraSandningSprak) return;

  const FALT = 'sandningsSprak';
  const OVERLAY = (() => {
    try { return new URLSearchParams(location.search).has('overlay') || document.documentElement.classList.contains('overlay-output'); } catch (_) { return false; }
  })();
  const DEMO = (() => { try { return new URLSearchParams(location.search).has('demo'); } catch (_) { return false; } })();
  // Det som är sändningstext. Katalogens förhandsvisningar räknas: de visar vad widgeten blir.
  const ROT = '.widget, .owg-thumb, .owg-configure-preview';
  const ALDRIG = 'script, style, noscript, textarea, [contenteditable], [data-sprak-orort]';
  const ATTR = ['placeholder', 'title', 'aria-label', 'alt'];

  // Språk utöver svenska och engelska har en egen widgetordlista som hämtas först när språket används.
  const EGNA = { es: { fil: 'vyra-sprak-widget-es.js?v=20261229-14', namn: 'VyraSprakWidgetEs' }, pt: { fil: 'vyra-sprak-widget-pt.js?v=20261229-14', namn: 'VyraSprakWidgetPt' }, de: { fil: 'vyra-sprak-widget-de.js?v=20261229-14', namn: 'VyraSprakWidgetDe' }, tr: { fil: 'vyra-sprak-widget-tr.js?v=20261229-14', namn: 'VyraSprakWidgetTr' }, no: { fil: 'vyra-sprak-widget-no.js?v=20261229-14', namn: 'VyraSprakWidgetNo' }, fi: { fil: 'vyra-sprak-widget-fi.js?v=20261229-14', namn: 'VyraSprakWidgetFi' }, el: { fil: 'vyra-sprak-widget-el.js?v=20261229-14', namn: 'VyraSprakWidgetEl' } };
  const giltigt = s => (s === 'en' || EGNA[s] ? s : 'sv');
  const egen = () => (EGNA[aktuellt] && window[EGNA[aktuellt].namn]) || null;
  const ordlista = () => (window.VyraSprakWidgetEn && window.VyraSprakWidgetEn.text) || {};
  const monster = () => (window.VyraSprakWidgetEn && window.VyraSprakWidgetEn.monster) || [];

  function layout() {
    // `state` är studio.js globala konstant (ett lexikalt namn, inte window.state).
    try { return typeof state === 'object' && state ? state : null; } catch (_) { return null; } // eslint-disable-line no-undef
  }

  // ---- Vilket språk ---------------------------------------------------------------------------
  // Studion: VyraLang (studions val). Overlayn: fältet i layouten.
  function lasSprak() {
    if (!OVERLAY) {
      try { if (window.VyraLang && typeof window.VyraLang.current === 'function') return giltigt(window.VyraLang.current()); } catch (_) {}
      return 'sv';
    }
    // Startsidans demo (?overlay=1&demo=1 i en iframe) har ingen layout från en studio: den talar
    // sidans språk, som vyra-demo.js.
    if (DEMO) {
      try { const L = window.parent && window.parent !== window && window.parent.VyraLang; if (L && typeof L.current === 'function') return giltigt(L.current()); } catch (_) {}
    }
    const s = layout();
    return giltigt(s && s[FALT]);
  }
  let aktuellt = 'sv';

  // Studion för in sitt val i layouten. Bara när det skiljer sig, och aldrig från overlayn eller en
  // skrivskyddad session. writeActive direkt i stället för save(): ett språkbyte ska inte bli ett
  // ångra-steg, och skulle ett ångra ändå rulla tillbaka fältet skriver nästa render() in det igen.
  function skrivTillLayout() {
    if (OVERLAY) return;
    const s = layout();
    if (!s || !Array.isArray(s.widgets)) return;
    const har = giltigt(s[FALT]);
    if (har === aktuellt) return;
    if (aktuellt !== 'sv') s[FALT] = aktuellt; else delete s[FALT];
    try {
      const ss = window.VyraSessionState;
      if (ss && typeof ss.writeActive === 'function') ss.writeActive('vyra-state', JSON.stringify(s));
    } catch (_) {}
  }

  // ---- Översättningen ------------------------------------------------------------------------
  const MINNE_MAX = 5000;
  let minne = new Map();
  function oversatt(sv) {
    if (aktuellt === 'sv' || typeof sv !== 'string' || !sv) return sv;
    const sparat = minne.get(sv);
    if (sparat !== undefined) return sparat;
    let ut = sv;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(sv);
    const karna = m[2].replace(/\s+/g, ' ');
    if (karna) {
      const e = egen(), monE = e && e.text[karna] == null ? e.monster.find(([re]) => re.test(karna)) : null;
      const exakt = e && e.text[karna] != null ? e.text[karna] : monE ? karna.replace(monE[0], monE[1]) : ordlista()[karna];
      if (exakt != null) ut = m[1] + exakt + m[3];
      else for (const [re, en] of monster()) { if (re.test(karna)) { ut = m[1] + karna.replace(re, en) + m[3]; break; } }
    }
    if (minne.size >= MINNE_MAX) minne = new Map();
    minne.set(sv, ut);
    return ut;
  }

  // Originalet per nod, så att svenskan kan återställas utan omritning.
  const original = new WeakMap();
  let skriver = false;

  // Återkopplingsskydd — samma resonemang som i vyra-sprak.js: en widget som skriver sin svenska
  // text "bara vid ändring" och en översättare som skriver engelskan tillbaka kan låsa sidan. Efter
  // SLINGA_MAX skrivningar på en sekund lämnas elementet på svenska.
  const SLINGA_MAX = 500;
  const varv = new WeakMap();
  const uppgivna = new WeakSet();
  function slinga(el) {
    if (uppgivna.has(el)) return true;
    const nu = Date.now();
    let v = varv.get(el);
    if (!v || nu - v.t > 1000) { v = { t: nu, n: 0 }; varv.set(el, v); }
    if (++v.n <= SLINGA_MAX) return false;
    uppgivna.add(el);
    try { console.warn('[vyra-sprak-sandning] återkoppling — elementet lämnas på svenska:', el); } catch (_) {}
    return true;
  }

  function iSandning(el) { return !!(el && el.closest && el.closest(ROT) && !el.closest(ALDRIG)); }

  function rorText(nod, kand) {
    const p = nod.parentElement;
    if (!p || (!kand && !iSandning(p))) return;
    const nu = nod.nodeValue;
    let o = original.get(nod);
    if (!o || (nu !== o.sv && nu !== o.en)) { o = { sv: nu, en: null }; original.set(nod, o); }
    o.en = oversatt(o.sv);
    const mal = aktuellt !== 'sv' ? o.en : o.sv;
    if (nu === mal) return;
    if (aktuellt !== 'sv' && slinga(p)) return;
    skriver = true; nod.nodeValue = mal; skriver = false;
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
    if (nu === mal) return;
    if (aktuellt !== 'sv' && slinga(el)) return;
    skriver = true; el.setAttribute(namn, mal); skriver = false;
  }

  function rorElement(el) { for (const a of ATTR) if (el.hasAttribute(a)) rorAttr(el, a); }

  // Går igenom ett delträd. Utanför sändningstexten letar den bara efter widgetrötter, så en
  // omritning av studions chrome kostar en querySelectorAll och inget mer.
  function rorTrad(rot) {
    if (!rot) return;
    if (rot.nodeType === 3) { rorText(rot); return; }
    if (rot.nodeType !== 1 && rot.nodeType !== 9) return;
    const start = rot.nodeType === 9 ? rot.documentElement : rot;
    if (!start || !start.isConnected) return;
    if (start.closest(ALDRIG)) return;
    const rotter = start.closest(ROT) ? [start] : [...start.querySelectorAll(ROT)].filter(r => !r.parentElement || !r.parentElement.closest(ROT));
    for (const r of rotter) {
      if (r.closest(ALDRIG)) continue;
      rorElement(r);
      const tw = document.createTreeWalker(r, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
        acceptNode: n => n.nodeType === 1 && n.matches(ALDRIG) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
      });
      let n;
      while ((n = tw.nextNode())) { if (n.nodeType === 3) rorText(n, true); else rorElement(n); }
    }
  }

  const obs = new MutationObserver(lista => {
    if (skriver || aktuellt === 'sv') return;
    for (const m of lista) {
      if (m.type === 'characterData') rorText(m.target);
      else if (m.type === 'attributes') { if (iSandning(m.target)) rorAttr(m.target, m.attributeName); }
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

  // ---- Canvas --------------------------------------------------------------------------------
  // Pixi och de handritade spelen ritar sin text med 2D-kontextens fillText. Mätningen måste gälla
  // samma sträng som ritas, annars hamnar den engelska texten fel centrerad eller klipps.
  (function canvas() {
    const P = window.CanvasRenderingContext2D && window.CanvasRenderingContext2D.prototype;
    if (!P || P.__vyraSandning) return;
    P.__vyraSandning = true;
    for (const f of ['fillText', 'strokeText', 'measureText']) {
      const ursprung = P[f];
      if (typeof ursprung !== 'function') continue;
      P[f] = function (text) {
        if (aktuellt !== 'sv' && typeof text === 'string') {
          const t = oversatt(text);
          if (t !== text) { const a = Array.prototype.slice.call(arguments); a[0] = t; return ursprung.apply(this, a); }
        }
        return ursprung.apply(this, arguments);
      };
    }
  })();

  // Ordlistan hämtas en gång. Fram till dess visas engelskan; sedan översätts allt som redan ritats om.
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
      rorTrad(document);
      if (observerar) obs.takeRecords();
      try { window.dispatchEvent(new CustomEvent('vyra-sandning-sprak', { detail: { sprak: kod } })); } catch (_) {}
      if (typeof window.render === 'function') { try { window.render(); } catch (_) {} }
    };
    js.onerror = () => { delete hamtade[kod]; js.remove(); };
    document.head.append(js);
  }

  // ---- Byte ----------------------------------------------------------------------------------
  function tillampa() {
    const nytt = lasSprak();
    const bytt = nytt !== aktuellt;
    aktuellt = nytt;
    if (bytt) { minne = new Map(); hamtaEgen(); }
    document.documentElement.setAttribute('data-sandning-sprak', aktuellt);
    skrivTillLayout();
    if (bytt) {
      rorTrad(document);
      if (observerar) obs.takeRecords();
      koppla();
      // Canvas och widgetar som byggt sin text i JS ritas om med det nya språket.
      try { window.dispatchEvent(new CustomEvent('vyra-sandning-sprak', { detail: { sprak: aktuellt } })); } catch (_) {}
    }
    return bytt;
  }

  // render() ritar om duken; i overlayn är det också vägen in för en ny layout från molnet, och
  // därmed för ett nytt språk. Kroken läser språket efter varje ritning.
  function krok() {
    try {
      if (typeof render !== 'function' || render.__vyraSandning) return false; // eslint-disable-line no-undef
      const tidigare = render; // eslint-disable-line no-undef
      const ny = function () {
        const ut = tidigare.apply(this, arguments);
        try { if (tillampa()) { /* ny text ritas av nästa render */ } } catch (_) {}
        return ut;
      };
      ny.__vyraSandning = true;
      render = ny; // eslint-disable-line no-undef
      return true;
    } catch (_) { return false; }
  }

  window.addEventListener('vyra-sprak', () => {
    if (tillampa() && typeof window.render === 'function') { try { window.render(); } catch (_) {} }
  });
  window.addEventListener('vyra-session-state', () => { try { tillampa(); } catch (_) {} });
  if (DEMO) {
    // Lyssnaren sitter på FÖRÄLDERNS fönster och håller därmed hela demons sida vid liv. Den måste
    // tas bort när demon lämnar ramen, annars blev varje stängd demo kvar i minnet: ~8 MB och ~3 000
    // noder per gång Hem laddade om telefonen och Nytt (uppmätt 2026-12-21, fyra varv i rad).
    try {
      const foralder = window.parent;
      const lyss = () => { if (tillampa() && typeof window.render === 'function') { try { window.render(); } catch (_) {} } };
      foralder.addEventListener('vyra-sprak', lyss);
      window.addEventListener('pagehide', () => { try { foralder.removeEventListener('vyra-sprak', lyss); } catch (_) {} }, { once: true });
    } catch (_) {}
  }

  function start() {
    krok();
    tillampa();
    koppla();
  }

  window.VyraSandningSprak = { current: () => aktuellt, t: oversatt, tillampa, FALT };
  aktuellt = 'sv';
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
