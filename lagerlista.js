(function () {
  'use strict';
  // LAGERLISTAN I LAYOUT (2026-12-02, Davids godkända mockup). Ersätter media.js:s mountLiveLayers().
  //
  // VAD SOM ÄNDRADES OCH VARFÖR. Den gamla listan klippte namnen ("Fan Level …", "Gift Camp…"),
  // hade fem knappar på varje rad och samma ◇ på alla, och "Visa alla" gjorde varje dold widget
  // synlig i sändningen med ett klick. Nu: en bild ur katalogen, hela namnet på högst två rader,
  // lås + öga + ⋯ på raden, flytta/ta bort i ⋯-menyn och en underrad bara när något avviker.
  //
  // EN ÄGARE PER SAK. Ordningen är widget-ordning.js (ordna/placera/flytta, dra-och-släpp,
  // Ctrl+↑/↓), låset är widget-las.js (w.locked), Ångra är vyra-historik.js. Den här filen ritar
  // raderna och anropar dem; den har ingen egen ordningslogik och ingen egen kopia av en borttagen
  // widget.
  //
  // BARA I EDITORN. Filen laddas inte i ?overlay=1 (media.js hoppar över den), och allt den ritar
  // på duken ligger i ett eget lager som bara finns i editorn. Overlayn i OBS är oförändrad.
  //
  // DOLD WIDGET PÅ DUKEN. En dold widget har display:none även i editorn (overlay-dolda.js:
  // "dold betyder dold, i sändningen och i layouten"). Den får därför inte visas på riktigt här:
  // dess animationer och alerts hade börjat gå i editorn. I stället mäts lådan en gång (osynligt,
  // i samma uppgift, före nästa bildruta) och ett "spöke" ritas på platsen: katalogbilden tonad,
  // streckad gul ram och etiketten Dold.

  // ---- Rena hjälpare (provas i node) -----------------------------------------------------------

  // Namnen på raderna. Två av samma sort utan eget namn blir "Top Gift" och "Top Gift 2", räknat i
  // den ordning de skapades (state.widgets), så att namnet inte byter nummer när ordningen ändras.
  function radNamn(widgets, namnAv) {
    const ut = new Map(), sedda = new Map();
    for (const w of widgets || []) {
      if (!w || w.id == null) continue;
      const bas = String(namnAv(w) || 'Widget');
      const n = (sedda.get(bas) || 0) + 1;
      sedda.set(bas, n);
      ut.set(String(w.id), n === 1 ? bas : bas + ' ' + n);
    }
    return ut;
  }

  // "6 widgetar · 1 dold". Ingen "dold"-del när inget är dolt.
  function rubrik(antal, dolda) {
    if (!antal) return '';
    let s = antal + (antal === 1 ? ' widget' : ' widgetar');
    if (dolda) s += ' · ' + dolda + (dolda === 1 ? ' dold' : ' dolda');
    return s;
  }

  // Katalogens färdiga bilder: overlay-preview.js:s tabell och register först (samma bild som
  // katalogkortet), sedan galleriets webp-kopior av katalogens förhandsbilder (galleri.js). Bara
  // nycklar där bilden visar exakt den designen står här - saknas bild blir det en neutral ruta,
  // aldrig en bild på fel design.
  const G = 'assets/galleri/';
  const GALLERI = {
    'catalog:fanlevel50': G + 'fanlevel50-lejon.webp',
    'catalog:guardianemblem:model:emerald': G + 'guardian-emerald.webp',
    'catalog:guardianemblem:model:sapphire': G + 'guardian-sapphire.webp',
    'catalog:likefountain:portal:modell:glass': G + 'likefontan-glass.webp',
    'catalog:likefountain:portal:modell:neon': G + 'likefontan-neon.webp',
    'catalog:likefountain:portal:modell:comic': G + 'likefontan-comic.webp',
    'catalog:likefountain:portal:modell:split': G + 'likefontan-split.webp',
    'catalog:likefountain:portal:modell:chrome': G + 'likefontan-chrome.webp',
    'catalog:giftjar:lion': G + 'giftjar-lion.webp',
    'catalog:giftjar:dragon': G + 'giftjar-dragon.webp',
    'catalog:giftjar:phoenix': G + 'giftjar-phoenix.webp',
    'catalog:giftjar:panther': G + 'giftjar-panther.webp',
    'catalog:giftjar:peacock': G + 'giftjar-peacock.webp',
    'catalog:lastx:royal': G + 'lastx-royal-coronation.webp',
    'catalog:lastx:crownBanner': G + 'lastx-crown-banner.webp',
    'catalog:lastx:royalAmethyst': G + 'lastx-royal-amethyst.webp',
    'catalog:lastx:iceKing': G + 'lastx-ice-king.webp',
    'catalog:lastx:neonCyber': G + 'lastx-neon-cyber.webp',
    'catalog:lastx:dragonFlame': G + 'lastx-dragon-flame.webp',
    'catalog:lastx:angelGold': G + 'lastx-angel-gold.webp'
  };
  function miniatyr(nyckel, katalogBild) {
    const k = String(nyckel || '');
    if (!k.startsWith('catalog:')) return null;
    try { const b = katalogBild && katalogBild(k); if (b) return b } catch (_) {}
    if (GALLERI[k]) return GALLERI[k];
    // Fan Level 50 har en enda design; nyckeln kan bära en variant efter familjen.
    if (k.startsWith('catalog:fanlevel50:')) return GALLERI['catalog:fanlevel50'];
    return null;
  }

  const traffar = (namn, q) => !q || String(namn).toLocaleLowerCase('sv-SE').includes(String(q).trim().toLocaleLowerCase('sv-SE'));

  const REN = { radNamn, rubrik, miniatyr, traffar, GALLERI };
  if (typeof module !== 'undefined' && module.exports) module.exports = REN;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.VyraLagerlista = Object.assign({}, REN);
  if (new URLSearchParams(location.search).has('overlay')) return;
  if (window.__vyraLagerlistaMonterad) return;
  window.__vyraLagerlistaMonterad = true;

  const SOK_FRAN = 8;          // sökfältet visas vid fler än så här många widgetar
  const ANGRA_MS = 5000;

  const IK = {
    oga: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    ogaAv: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1"/><path d="M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    las: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    olast: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.7-1.5"/></svg>',
    grepp: '<svg viewBox="0 0 10 16" aria-hidden="true"><circle cx="3" cy="3" r="1.3"/><circle cx="7" cy="3" r="1.3"/><circle cx="3" cy="8" r="1.3"/><circle cx="7" cy="8" r="1.3"/><circle cx="3" cy="13" r="1.3"/><circle cx="7" cy="13" r="1.3"/></svg>',
    mer: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>'
  };

  const widgetar = () => (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets : [];
  const hitta = id => widgetar().find(w => w && String(w.id) === String(id)) || null;
  const valdId = () => (typeof selected !== 'undefined' ? selected : null);
  const iEditorn = () => typeof view !== 'undefined' && view === 'editor';
  // Modellens eget namn ("Flest hjärtan") följer språket; ett namn användaren själv satt rörs aldrig (2026-12-26).
  const namnAv = w => {
    const namn = typeof liveLayerName === 'function' ? liveLayerName(w) : (w && (w.title || w.type)) || 'Widget';
    return w && namn !== w.title && window.VyraLang?.t ? window.VyraLang.t(namn) : namn;
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cssId = id => String(id).replace(/["\\]/g, '\\$&');
  const ordning = () => window.VyraWidgetOrdning || null;
  function katalogBild(k) {
    // Globala bindningar i overlay-preview.js (klassiskt skript, const/function på toppnivå).
    try { if (typeof OWG_CATALOG_PREVIEW !== 'undefined' && OWG_CATALOG_PREVIEW[k]) return OWG_CATALOG_PREVIEW[k] } catch (_) {}
    try { if (typeof owgRegistreradForhandsbild === 'function') return owgRegistreradForhandsbild(k) } catch (_) {}
    return null;
  }
  const bildFor = w => miniatyr(w && (w.createdFrom || w.catalogKey), katalogBild);
  // Raden: galleriets designbilder först (de visar exakt designen och fyller en ruta). Annars en
  // nedskalad stillbild av widgeten själv från duken (fyllTummar). Katalogkorten i overlay-preview.js
  // är breda kort med mycket luft - i 32 px blev de "en liten ikon på svart" (granskning 2026-12-02),
  // så de används bara när widgeten inte går att klona.
  const galleriBild = w => miniatyr(w && (w.createdFrom || w.catalogKey), null);
  // Stapeln översta först: samma sortering som målningen (widget-ordning.js stapelAv).
  function overstForst() {
    const o = ordning();
    const stapel = o && o.stapelAv ? o.stapelAv(widgetar()) : widgetar().slice();
    return stapel.slice().reverse();
  }

  let sok = '';
  let angra = null;            // { id, namn, version, timer }
  let aterFokus = null;        // { id, sel } - knappen som ska ha fokus efter omritningen
  let forraVald;
  let meny = null;

  // ---- Listan ----------------------------------------------------------------------------------
  function radHtml(w, namn, arVald) {
    const dold = !!w.hidden, last = w.locked === true, bild = galleriBild(w);
    const under = (dold ? '<small class="lagerrad-dold">Dold för publiken</small>' : '') +
      (last ? '<small class="lagerrad-last">Låst på plats</small>' : '');
    const lasText = last ? 'Lås upp' : 'Lås position';
    return `<li class="lagerrad${arVald ? ' vald' : ''}${dold ? ' dold' : ''}${last ? ' last' : ''}" data-layer-id="${esc(w.id)}">` +
      `<span class="lagerrad-grepp" title="Dra för att ändra ordning">${IK.grepp}</span>` +
      `<button type="button" class="lagerrad-val" aria-current="${arVald ? 'true' : 'false'}">` +
        `<span class="lagerrad-tumme" data-sprak-orort>${bild ? `<img src="${esc(bild)}" alt="" loading="lazy" decoding="async">` : ''}</span>` +
        `<span class="lagerrad-namn"><b data-sprak-orort>${esc(namn)}</b>${under}</span>` +
      `</button>` +
      `<button type="button" class="lagerrad-ik lagerrad-las${last ? ' pa' : ''}" aria-pressed="${last}" title="${lasText}" aria-label="${lasText}">${last ? IK.las : IK.olast}</button>` +
      `<button type="button" class="lagerrad-ik lagerrad-oga${dold ? ' av' : ''}" aria-pressed="${!dold}" title="${dold ? 'Dold för publiken — klicka för att visa' : 'Synlig för publiken — klicka för att dölja'}" aria-label="${dold ? 'Dold för publiken — klicka för att visa' : 'Synlig för publiken — klicka för att dölja'}">${dold ? IK.ogaAv : IK.oga}</button>` +
      `<button type="button" class="lagerrad-ik lagerrad-mer" aria-haspopup="menu" aria-expanded="false" title="Fler val" aria-label="Fler val">${IK.mer}</button>` +
    `</li>`;
  }

  function montera() {
    if (!iEditorn()) return;
    const host = document.querySelector('.editor-shell .elements') || document.querySelector('.elements');
    if (!host) return;
    stangMeny(false);
    const gammal = host.querySelector('.lagerlista');
    const rullat = gammal ? (gammal.querySelector('.lagerlista-rader') || {}).scrollTop || 0 : 0;
    const sokHadeFokus = !!(gammal && document.activeElement && document.activeElement.classList.contains('lagerlista-sok'));
    // Den gamla listan (media.js reserv, layout-safe.js) och vår egen från förra ritningen.
    host.querySelectorAll(':scope>.live-layer-panel,:scope>.lagerlista,:scope>#toggleWidgetCatalog').forEach(n => n.remove());

    const alla = widgetar();
    const namn = radNamn(alla, namnAv);
    const dolda = alla.filter(w => w && w.hidden).length;
    const medSok = alla.length > SOK_FRAN;
    if (!medSok) sok = '';
    const vald = valdId();
    // Ångra gäller bara så länge borttagningen är det senaste i historiken.
    if (angra && !angraGiltig()) slappAngra();

    const panel = document.createElement('section');
    panel.className = 'lagerlista';
    panel.setAttribute('aria-label', 'Lager');
    const rader = overstForst().map(w => radHtml(w, namn.get(String(w.id)) || namnAv(w), String(w.id) === String(vald))).join('');
    panel.innerHTML =
      `<header class="lagerlista-huvud"><h2 data-sprak-orort>${rubrikOrd()}</h2><span>${rubrik(alla.length, dolda)}</span></header>` +
      (medSok ? `<input type="search" class="lagerlista-sok" placeholder="Sök bland widgetarna" aria-label="Sök bland widgetarna" value="${esc(sok)}">` : '') +
      (alla.length ? `<ol class="lagerlista-rader">${rader}<li class="lagerlista-ingen" hidden>Ingen widget heter så</li></ol>`
        : '<p class="lagerlista-tom">Inga widgetar ännu.</p>') +
      `<div class="lagerlista-angra" role="status" aria-live="polite"></div>`;
    host.prepend(panel);

    // "+ Lägg till widget": samma knapp och samma väg som förut (till katalogen i Overlay). Den är ett
    // DIREKT barn till .elements så att studio.css kan bottenjustera den.
    const laggTill = document.createElement('button');
    laggTill.id = 'toggleWidgetCatalog';
    laggTill.className = 'live-layer-add';
    laggTill.type = 'button';
    laggTill.textContent = '+ Lägg till widget';
    laggTill.addEventListener('click', () => { if (typeof go === 'function') go('overlay') });
    host.append(laggTill);

    const lista = panel.querySelector('.lagerlista-rader');
    if (lista) {
      fyllTummar(lista);
      lista.scrollTop = rullat;
      bindRader(lista);
      const o = ordning();
      if (o && o.draOchSlapp) o.draOchSlapp(lista);
      filtrera(panel);
    }
    const falt = panel.querySelector('.lagerlista-sok');
    if (falt) {
      falt.addEventListener('input', () => { sok = falt.value; filtrera(panel) });
      if (sokHadeFokus) { falt.focus(); try { falt.setSelectionRange(falt.value.length, falt.value.length) } catch (_) {} }
    }
    ritaAngra(panel);

    // Klick på duken valde en annan widget: visa dess rad.
    if (lista && vald != null && String(vald) !== String(forraVald)) {
      const rad = lista.querySelector(`[data-layer-id="${cssId(vald)}"]`);
      if (rad && rad.scrollIntoView) rad.scrollIntoView({ block: 'nearest' });
    }
    forraVald = vald;

    if (aterFokus) {
      const { id, sel } = aterFokus;
      aterFokus = null;
      const knapp = panel.querySelector(`[data-layer-id="${cssId(id)}"] ${sel}`);
      if (knapp) knapp.focus();
    }
    duken();
  }

  // "Lager" heter redan "Layer" i ordlistan (egenskapspanelens fält för w.layer). Listans rubrik är
  // plural på engelska, så den sätts här efter språket och ritas om när språket byts.
  // Språket läses ur VyraLang (satt när vyra-sprak.js tolkas), inte ur <html lang>: listan kan
  // monteras innan vyra-sprak hunnit sätta attributet, och vid start skickas inget 'vyra-sprak'.
  const sprak = () => {
    try { if (window.VyraLang && typeof VyraLang.current === 'function') return VyraLang.current(); } catch (_) {}
    return document.documentElement.lang;
  };
  const rubrikOrd = () => ({ sv: 'Lager', es: 'Capas', pt: 'Camadas', de: 'Ebenen', tr: 'Katmanlar', no: 'Lag', fi: 'Tasot', el: 'Επίπεδα' }[sprak()] || 'Layers');
  const nyRubrik = () => {
    const h = document.querySelector('.lagerlista-huvud h2');
    if (h && h.textContent !== rubrikOrd()) h.textContent = rubrikOrd();
  };
  addEventListener('vyra-sprak', nyRubrik);
  try { new MutationObserver(nyRubrik).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (_) {}

  function filtrera(panel) {
    const lista = panel.querySelector('.lagerlista-rader');
    if (!lista) return;
    let synliga = 0;
    lista.querySelectorAll(':scope>.lagerrad').forEach(rad => {
      const b = rad.querySelector('.lagerrad-namn b');
      const ja = traffar(b ? b.textContent : '', sok);
      rad.hidden = !ja;
      if (ja) synliga++;
    });
    const ingen = lista.querySelector('.lagerlista-ingen');
    if (ingen) ingen.hidden = synliga > 0;
  }

  function bindRader(lista) {
    lista.querySelectorAll(':scope>.lagerrad').forEach(rad => {
      const id = rad.dataset.layerId;
      rad.querySelector('.lagerrad-val').onclick = () => {
        const w = hitta(id);
        if (!w) return;
        selected = w.id;
        aterFokus = { id, sel: '.lagerrad-val' };
        render();
      };
      rad.querySelector('.lagerrad-las').onclick = e => {
        e.stopPropagation();
        aterFokus = { id, sel: '.lagerrad-las' };
        const las = window.VyraWidgetLas;
        if (las && las.vaxla) las.vaxla(id);
      };
      rad.querySelector('.lagerrad-oga').onclick = e => {
        e.stopPropagation();
        aterFokus = { id, sel: '.lagerrad-oga' };
        vaxlaSynlig(id);
      };
      const mer = rad.querySelector('.lagerrad-mer');
      mer.onclick = e => {
        e.stopPropagation();
        if (meny && meny.dataset.for === id) { stangMeny(true); return }
        oppnaMeny(id, mer);
      };
      const grepp = rad.querySelector('.lagerrad-grepp');
      if (grepp) pekDrag(lista, rad, grepp);
      rad.addEventListener('mouseenter', () => markera(id));
      rad.addEventListener('mouseleave', () => markera(null));
      rad.addEventListener('focusin', () => markera(id));
      rad.addEventListener('focusout', e => { if (!rad.contains(e.relatedTarget)) markera(null) });
    });
  }

  function vaxlaSynlig(id) {
    const w = hitta(id);
    if (!w) return;
    w.hidden = !w.hidden;
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    const namn = radNamn(widgetar(), namnAv).get(String(id)) || namnAv(w);
    if (typeof toast === 'function') toast(w.hidden ? namn + ' är dold för publiken men kvar i lager' : namn + ' är synlig för publiken');
  }

  // ---- Miniatyr: en stillbild av widgetens nod från duken ---------------------------------------
  // Klonen görs om bara när widgetens eget state ändrats (nyckeln nedan); annars flyttas samma nod in
  // i den nya raden. Läge, lager, lås och synlighet ändrar inte utseendet och räknas inte.
  // Animationerna står stilla (inline !important i byggKlon), och klonen har inga id, inget
  // data-id och är inert - inget skript som letar efter widgetens nod kan hitta den.
  const klonar = new Map();                       // id -> { nyckel, nod }
  const UTAN = new Set(['x', 'y', 'layer', 'locked', 'hidden']);
  function klonNyckel(w) {
    try { return JSON.stringify(w, (k, v) => (UTAN.has(k) ? undefined : v)) } catch (_) { return null }
  }
  // Mätning och byggande är skilda åt: först läses alla lådor (en layout), sedan klonas och sätts
  // allt in (bara skrivningar). Varvat hade varje widget tvingat fram en egen layout.
  function matLador(widgetarAttMata) {
    const canvas = document.querySelector('.editor-shell .canvas');
    const ut = new Map();
    if (!canvas) return ut;
    for (const w of widgetarAttMata) {
      const el = lada(w.id);
      if (!el) continue;
      const r = w.hidden || el.classList.contains('widget-hidden') ? matDold(el) : el.getBoundingClientRect();
      if (r && r.width && r.height) ut.set(String(w.id), { el, box: iDuken(canvas, r) });
    }
    return ut;
  }
  function byggKlon(el, box) {
    const k = el.cloneNode(true);
    k.querySelectorAll('script,iframe,audio,[class*="handle"]').forEach(n => n.remove());
    for (const n of [k, ...k.querySelectorAll('[id],[data-id],[for],[name],[tabindex],video')]) {
      n.removeAttribute('id');
      n.removeAttribute('data-id');
      n.removeAttribute('for');
      n.removeAttribute('name');
      n.removeAttribute('tabindex');
      if (n.tagName === 'VIDEO') { n.removeAttribute('autoplay'); n.preload = 'none' }
    }
    // Widgetarnas egna animationer har ofta !important med hög specificitet (uppmätt: Top Likes metall,
    // ranking-sixpack.css) och går före varje regel i lagerlista.css. Inline !important går före allt.
    for (const n of [k, ...k.querySelectorAll('*')]) {
      n.style.setProperty('animation-play-state', 'paused', 'important');
      n.style.setProperty('animation-delay', '-30s', 'important');
    }
    k.classList.remove('selected', 'widget-hidden', 'widget-last');
    k.setAttribute('inert', '');
    const s = k.style;
    s.removeProperty('display');
    s.removeProperty('visibility');
    s.setProperty('position', 'absolute');
    s.setProperty('left', '0');
    s.setProperty('top', '0');
    s.setProperty('margin', '0');
    const ram = document.createElement('span');
    ram.className = 'lagerrad-klon';
    ram.setAttribute('aria-hidden', 'true');
    ram.style.width = box.w + 'px';
    ram.style.height = box.h + 'px';
    // Klonen bor i en egen skuggrot. Widgetskripten letar ofta med document.querySelector('.battle-mvp…')
    // eller querySelectorAll('.lf-p'), och listan står före duken i dokumentet: i ljus DOM hittade de
    // miniatyren först och tände firandet där i stället för på duken (battle-mvp-entreruta,
    // like-fountain-duk). Sidans stilmallar följer med som en kopierad, delad stilmall.
    try {
      const rot = ram.attachShadow({ mode: 'open' });
      rot.adoptedStyleSheets = [sidansStil()];
      rot.append(k);
    } catch (_) { ram.append(k) }
    skalaKlon(ram, box);
    return ram;
  }
  // En kopia av sidans regler som skuggrötterna delar. Byggs om bara när stilmallarna ändrats.
  let stilKopia = null, stilNyckel = '';
  function sidansStil() {
    const ark = [...document.styleSheets];
    let antal = 0;
    for (const a of ark) { try { antal += a.cssRules.length } catch (_) {} }
    const nyckel = ark.length + ':' + antal;
    if (stilKopia && nyckel === stilNyckel) return stilKopia;
    const regler = [];
    for (const a of ark) {
      try { for (const r of a.cssRules) if (!(r instanceof CSSImportRule)) regler.push(r.cssText) } catch (_) {}
    }
    // Inne i skuggroten finns ingen html-rot: regler som börjar med html:not(.overlay-output) matchar
    // aldrig där, så det ledet tas bort.
    const css = regler.join('\n').replace(/html:not\(\.overlay-output\)\s*/g, '');
    const ny = new CSSStyleSheet();
    ny.replaceSync(css);
    stilKopia = ny; stilNyckel = nyckel;
    return ny;
  }
  // Rutans storlek står i lagerlista.css (32 px, 40 px på telefon) och läses inte ur layouten.
  const TUMME = () => (document.documentElement.classList.contains('vy-mobil') ? 40 : 32);
  function skalaKlon(ram, box) {
    // Mellan "får plats" och "fyller": en bred eller hög widget blir inte ett streck i rutan.
    ram.style.transform = `translate(-50%,-50%) scale(${TUMME() / Math.sqrt(box.w * box.h)})`;
  }
  function fyllTummar(lista) {
    const finns = new Set(), att = [];
    lista.querySelectorAll(':scope>.lagerrad').forEach(rad => {
      const id = rad.dataset.layerId;
      finns.add(id);
      const plats = rad.querySelector('.lagerrad-tumme');
      const w = hitta(id);
      if (!w || !plats || plats.firstChild) return;
      const nyckel = klonNyckel(w);
      const post = klonar.get(id);
      att.push({ id, w, plats, nyckel, post: post && nyckel && post.nyckel === nyckel ? post : null });
    });
    for (const id of [...klonar.keys()]) if (!finns.has(id)) klonar.delete(id);
    const matt = matLador(att.filter(a => !a.post).map(a => a.w));
    const nya = [];
    for (const a of att) {
      if (!a.post) {
        const m = matt.get(a.id);
        if (!m) {
          const reserv = bildFor(a.w);
          if (reserv) a.plats.innerHTML = `<img src="${esc(reserv)}" alt="" loading="lazy" decoding="async">`;
          continue;
        }
        a.post = { nyckel: a.nyckel, nod: byggKlon(m.el, m.box), box: m.box };
        klonar.set(a.id, a.post);
        nya.push(a.id);
      }
      a.plats.append(a.post.nod);
    }
    if (nya.length) senare(nya);
  }
  // Bilder och inträdesanimationer på duken blir klara efter render(): en ny stillbild en gång strax
  // efteråt, samlat för alla nya, och bara för widgetar som fortfarande ser likadana ut.
  let senareTimer = null;
  const senareIds = new Set();
  function senare(ids) {
    ids.forEach(id => senareIds.add(id));
    if (senareTimer) return;
    senareTimer = setTimeout(() => {
      senareTimer = null;
      const lista = [...senareIds].map(id => ({ id, post: klonar.get(id), w: hitta(id) }))
        .filter(x => x.post && x.w && x.post.nod.isConnected && klonNyckel(x.w) === x.post.nyckel);
      senareIds.clear();
      const matt = matLador(lista.map(x => x.w));
      for (const x of lista) {
        const m = matt.get(x.id);
        if (!m) continue;
        const ny = byggKlon(m.el, m.box);
        x.post.nod.replaceWith(ny);
        x.post.nod = ny;
        x.post.box = m.box;
      }
    }, 1500);
  }

  // ---- Dra i handtaget på pekskärm ------------------------------------------------------------
  // Musen drar hela raden med HTML5-dra (widget-ordning.js draOchSlapp). Pekskärmar skickar inga
  // dragstart, så handtaget följer fingret själv och lämnar över till samma slapp().
  function pekDrag(lista, rad, grepp) {
    grepp.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      const o = ordning();
      if (!o || !o.slapp) return;
      e.preventDefault();
      const id = rad.dataset.layerId;
      let mal = null, ovan = false;
      try { grepp.setPointerCapture(e.pointerId) } catch (_) {}
      rad.classList.add('drar');
      const rensa = () => lista.querySelectorAll('.drop-ovan,.drop-under').forEach(n => n.classList.remove('drop-ovan', 'drop-under'));
      const flytt = ev => {
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        const r = under && under.closest && under.closest('.lagerlista-rader>[data-layer-id]');
        rensa();
        mal = r && r !== rad && lista.contains(r) ? r : null;
        if (!mal) return;
        const b = mal.getBoundingClientRect();
        ovan = ev.clientY < b.top + b.height / 2;
        mal.classList.add(ovan ? 'drop-ovan' : 'drop-under');
      };
      const slut = ev => {
        grepp.removeEventListener('pointermove', flytt);
        grepp.removeEventListener('pointerup', slut);
        grepp.removeEventListener('pointercancel', slut);
        rad.classList.remove('drar');
        rensa();
        if (ev.type !== 'pointerup' || !mal) return;
        const a = hitta(id), b = hitta(mal.dataset.layerId);
        if (a && b) o.slapp(a.id, b.id, ovan);
      };
      grepp.addEventListener('pointermove', flytt);
      grepp.addEventListener('pointerup', slut);
      grepp.addEventListener('pointercancel', slut);
    });
  }

  // ---- Ta bort + Ångra -------------------------------------------------------------------------
  const historik = () => window.VyraHistorik || null;
  const historikVersion = () => { const h = historik(); return h && typeof h.version === 'function' ? h.version() : null };

  function taBort(id) {
    const w = hitta(id);
    if (!w) return;
    const namn = radNamn(widgetar(), namnAv).get(String(id)) || namnAv(w);
    const fore = historikVersion();
    state.widgets = widgetar().filter(x => x !== w);
    // AVSIKTEN MÅSTE FÖLJA MED TILL SYNKEN (uppmätt 2026-10-10, se media.js mountLiveLayers):
    // utan flaggan svarar serverns krympvakt 409 på varje sparning.
    window.__vyraUserRemovedWidget = true;
    if (!state.widgets.length) window.__vyraUserEmptiedWidgets = true;
    if (typeof selected !== 'undefined' && String(selected) === String(w.id)) selected = null;
    if (typeof save === 'function') save();
    slappAngra();
    const efter = historikVersion();
    // Ångra går genom vyra-historik.js. Lade sparningen ingen post (historiken saknas eller
    // borttagningen syntes inte för den) finns inget att ångra: då står bara texten kvar.
    // Klockan startar först när raden har målats (ritaAngra): en tung omritning hade annars kunnat
    // äta upp de fem sekunderna innan raden ens syntes.
    angra = { id: String(w.id), namn, version: efter, kan: efter !== null && efter !== fore, timer: null, pausad: false };
    if (typeof render === 'function') render();
  }

  function angraGiltig() {
    return !!(angra && angra.kan && historikVersion() === angra.version);
  }
  function slappAngra() {
    if (angra && angra.timer) clearTimeout(angra.timer);
    angra = null;
  }

  function ritaAngra(panel) {
    const ruta = (panel || document).querySelector('.lagerlista-angra');
    if (!ruta) return;
    if (!angra) { ruta.innerHTML = ''; ruta.classList.remove('syns'); return }
    ruta.classList.add('syns');
    ruta.classList.remove('gar');
    // Stapeln längst ner krymper under de fem sekunderna (lagerlista.css, klassen "gar").
    ruta.innerHTML = `<span><b data-sprak-orort>${esc(angra.namn)}</b> togs bort</span>` +
      (angraGiltig() ? '<button type="button" class="lagerlista-angra-knapp">Ångra</button>' : '') +
      '<i class="lagerlista-angra-tid" aria-hidden="true"></i>';
    const knapp = ruta.querySelector('button');
    if (knapp) knapp.onclick = angraBort;
    // En omritning mitt i nedräkningen: stapeln fortsätter där den var, den börjar inte om.
    if (angra.timer && angra.start) {
      ruta.querySelector('.lagerlista-angra-tid').style.animationDelay = -(performance.now() - angra.start) + 'ms';
      ruta.classList.add('gar');
    }
    // Står pekaren eller fokus på raden går klockan inte; den börjar om när man lämnar den.
    ruta.onmouseenter = ruta.onfocusin = () => { if (!angra) return; angra.pausad = true; clearTimeout(angra.timer); angra.timer = null; ruta.classList.remove('gar') };
    ruta.onmouseleave = ruta.onfocusout = e => {
      if (!angra || (e && e.relatedTarget && ruta.contains(e.relatedTarget))) return;
      angra.pausad = false;
      startaAngraKlocka();
    };
    if (!angra.timer && !angra.pausad) requestAnimationFrame(() => requestAnimationFrame(startaAngraKlocka));
  }
  function startaAngraKlocka() {
    if (!angra || angra.timer || angra.pausad) return;
    const denna = angra;
    const ruta = document.querySelector('.lagerlista-angra.syns');
    angra.start = performance.now();
    if (ruta) {
      const tid = ruta.querySelector('.lagerlista-angra-tid');
      if (tid) tid.style.animationDelay = '0ms';
      ruta.classList.remove('gar');
      void ruta.offsetWidth;
      ruta.classList.add('gar');
    }
    angra.timer = setTimeout(() => { if (angra === denna) { angra = null; ritaAngra() } }, ANGRA_MS);
  }

  async function angraBort() {
    if (!angraGiltig()) { slappAngra(); ritaAngra(); return }
    const id = angra.id;
    slappAngra();
    const h = historik();
    await h.angra();
    if (hitta(id)) { selected = hitta(id).id; aterFokus = { id, sel: '.lagerrad-val' }; render() }
  }

  // Delete/Backspace på den valda widgeten. Aldrig när man skriver: fälten behåller sina tangenter.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!iEditorn()) return;
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
    if (document.querySelector('dialog[open]')) return;
    // Med ⋯-menyn öppen gäller tangenten menyns widget (menyn visar "Delete" vid Ta bort), som inte
    // behöver vara den valda: ⋯ markerar inte raden.
    if (meny) { const mid = meny.dataset.for; e.preventDefault(); stangMeny(false); taBort(mid); return }
    const id = valdId();
    if (id == null || !hitta(id)) return;
    e.preventDefault();
    taBort(id);
  });

  // ---- ⋯-menyn ---------------------------------------------------------------------------------
  function oppnaMeny(id, knapp) {
    stangMeny(false);
    const stapel = overstForst();
    const plats = stapel.findIndex(w => String(w.id) === String(id));
    const overst = plats === 0, underst = plats === stapel.length - 1;
    meny = document.createElement('div');
    meny.className = 'lagerlista-meny';
    meny.setAttribute('role', 'menu');
    meny.dataset.for = id;
    const post = (m, text, kbd, av, extra) => `<button type="button" role="menuitem" data-m="${m}"${av ? ' disabled' : ''}${extra || ''}><span>${text}</span>${kbd ? `<kbd>${kbd}</kbd>` : ''}</button>`;
    meny.innerHTML =
      post('topp', 'Lägg överst', '', overst) +
      post('upp', 'Flytta upp', 'Ctrl ↑', overst) +
      post('ner', 'Flytta ner', 'Ctrl ↓', underst) +
      post('botten', 'Lägg underst', '', underst) +
      '<hr>' +
      post('bort', 'Ta bort', 'Delete', false, ' class="bort"');
    // Telefon: ett ark från skärmens underkant med widgetens namn överst. En meny vid knappen täckte
    // namnen på raderna ovanför när den fick öppnas uppåt (granskning 2026-12-02).
    const ark = document.documentElement.classList.contains('vy-mobil');
    if (ark) {
      meny.classList.add('ark');
      const namn = radNamn(widgetar(), namnAv).get(String(id)) || '';
      meny.insertAdjacentHTML('afterbegin', `<p class="lagerlista-meny-namn" data-sprak-orort>${esc(namn)}</p>`);
    }
    document.body.append(meny);
    if (!ark) {
      // Fast position under knappen, inom fönstret.
      const r = knapp.getBoundingClientRect(), mw = meny.offsetWidth, mh = meny.offsetHeight;
      let left = Math.min(r.right - mw, innerWidth - mw - 8);
      let top = r.bottom + 4;
      if (top + mh > innerHeight - 8) top = Math.max(8, r.top - mh - 4);
      meny.style.left = Math.max(8, left) + 'px';
      meny.style.top = top + 'px';
    }
    knapp.setAttribute('aria-expanded', 'true');
    meny._knapp = knapp;
    meny.addEventListener('click', e => {
      const b = e.target.closest('button[data-m]');
      if (!b || b.disabled) return;
      const m = b.dataset.m;
      stangMeny(false);
      if (m === 'bort') { taBort(id); return }
      aterFokus = { id, sel: '.lagerrad-mer' };
      const o = ordning();
      if (o && o.flytta) o.flytta(hitta(id) ? hitta(id).id : id, m === 'topp' ? 'topp' : m === 'botten' ? 'botten' : m === 'upp' ? 1 : -1);
    });
    meny.addEventListener('keydown', menyTangent);
    const forsta = meny.querySelector('button:not([disabled])');
    if (forsta) forsta.focus({ focusVisible: !ark });
  }

  function menyTangent(e) {
    const poster = [...meny.querySelectorAll('button:not([disabled])')];
    const i = poster.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stangMeny(true); return }
    if (e.key === 'Tab') { stangMeny(false); return }
    let j = null;
    if (e.key === 'ArrowDown') j = (i + 1) % poster.length;
    else if (e.key === 'ArrowUp') j = (i - 1 + poster.length) % poster.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = poster.length - 1;
    if (j === null) return;
    e.preventDefault();
    e.stopPropagation();
    poster[j].focus();
  }

  function stangMeny(fokusTillbaka) {
    if (!meny) return;
    const knapp = meny._knapp;
    meny.remove();
    meny = null;
    if (knapp) { knapp.setAttribute('aria-expanded', 'false'); if (fokusTillbaka && knapp.isConnected) knapp.focus() }
  }
  document.addEventListener('pointerdown', e => {
    if (meny && !meny.contains(e.target) && !(meny._knapp && meny._knapp.contains(e.target))) stangMeny(false);
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && meny) stangMeny(true) });
  addEventListener('resize', () => stangMeny(false));
  document.addEventListener('scroll', e => { if (meny && !meny.contains(e.target)) stangMeny(false) }, true);

  // ---- Duken: markering, vald ram och dolda widgetar --------------------------------------------
  // Allt ligger i ett eget lager i .canvas (pointer-events:none), så att zoom och rullning följer
  // med utan räkning. Koordinaterna räknas om från skärmen till dukens egna pixlar.
  let hovrad = null;
  let valdVakt = null;

  function canvasOch() {
    const canvas = document.querySelector('.editor-shell .canvas');
    if (!canvas) return null;
    let lager = canvas.querySelector(':scope>.lager-markor');
    if (!lager) {
      lager = document.createElement('div');
      lager.className = 'lager-markor';
      lager.setAttribute('aria-hidden', 'true');
      canvas.append(lager);
    }
    const bredd = canvas.getBoundingClientRect().width;
    const skala = canvas.offsetWidth && bredd ? bredd / canvas.offsetWidth : 1;
    lager.style.setProperty('--k', String(1 / skala));
    return { canvas, lager };
  }

  function lada(id) {
    const s = cssId(id);
    return document.querySelector(`.editor-shell .canvas .widget[data-id="${s}"]`) ||
      document.querySelector(`.editor-shell .canvas>[data-id="${s}"]`);
  }

  function iDuken(canvas, r) {
    const c = canvas.getBoundingClientRect();
    const skala = canvas.offsetWidth ? c.width / canvas.offsetWidth : 1;
    return {
      x: (r.left - c.left) / skala - canvas.clientLeft,
      y: (r.top - c.top) / skala - canvas.clientTop,
      w: r.width / skala,
      h: r.height / skala
    };
  }

  // En dold låda har display:none. Den mäts med display tillbaka och visibility:hidden, och allt
  // återställs innan funktionen returnerar - webbläsaren hinner aldrig måla däremellan.
  function matDold(el) {
    const s = el.style;
    const d = [s.getPropertyValue('display'), s.getPropertyPriority('display')];
    const v = [s.getPropertyValue('visibility'), s.getPropertyPriority('visibility')];
    const klass = el.classList.contains('widget-hidden');
    let r = null;
    try {
      if (klass) el.classList.remove('widget-hidden');
      s.removeProperty('display');
      s.setProperty('visibility', 'hidden', 'important');
      r = el.getBoundingClientRect();
    } finally {
      if (klass) el.classList.add('widget-hidden');
      if (d[0]) s.setProperty('display', d[0], d[1]); else s.removeProperty('display');
      if (v[0]) s.setProperty('visibility', v[0], v[1]); else s.removeProperty('visibility');
    }
    return r && r.width > 0 && r.height > 0 ? r : null;
  }

  function ruta(lager, klass, box, extra) {
    const n = document.createElement('div');
    n.className = klass;
    n.style.left = box.x + 'px';
    n.style.top = box.y + 'px';
    n.style.width = box.w + 'px';
    n.style.height = box.h + 'px';
    if (extra) extra(n);
    lager.append(n);
    return n;
  }

  function duken() {
    if (!iEditorn()) return;
    const c = canvasOch();
    if (!c) return;
    const { canvas, lager } = c;
    lager.querySelectorAll('.lager-spoke').forEach(n => n.remove());
    for (const w of widgetar()) {
      if (!w || !w.hidden) continue;
      const el = lada(w.id);
      const r = el && matDold(el);
      if (!r) continue;
      const bild = bildFor(w);
      ruta(lager, 'lager-spoke', iDuken(canvas, r), n => {
        n.dataset.spoke = String(w.id);
        n.style.zIndex = String(Number(w.layer) || 1);
        n.innerHTML = (bild ? `<img src="${esc(bild)}" alt="">` : '') + '<i></i>';
      });
    }
    ritaVald();
    ritaHover();
  }

  // Ramen följer lådan: dra och storlek skriver style (MutationObserver), och flera widgetar har en
  // inträdesanimation eller laddar bilder efter render() - därför mäts den om när en animation eller
  // övergång tar slut och ett par gånger strax efter ritningen (uppmätt: Top Gift flyttade sig 26 px
  // efter första mätningen).
  let valdTimers = [];
  function placeraRam(ram, canvas, el, dold) {
    if (!ram || !ram.isConnected || !el.isConnected) return;
    const r = dold ? matDold(el) : el.getBoundingClientRect();
    if (!r || !r.width) return;
    const b = iDuken(canvas, r);
    Object.assign(ram.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  }
  function ritaVald() {
    const c = canvasOch();
    if (!c) return;
    const { canvas, lager } = c;
    lager.querySelectorAll('.lager-vald').forEach(n => n.remove());
    if (valdVakt) { valdVakt.disconnect(); valdVakt = null }
    valdTimers.forEach(clearTimeout);
    valdTimers = [];
    const id = valdId();
    if (id == null) return;
    const w = hitta(id);
    const el = w && lada(w.id);
    if (!el) return;
    const dold = !!w.hidden;
    const ram = document.createElement('div');
    ram.className = 'lager-vald';
    lager.append(ram);
    const flytta = () => placeraRam(ram, canvas, el, dold);
    flytta();
    if (dold) return;
    let vantar = false;
    const snart = () => {
      if (vantar) return;
      vantar = true;
      requestAnimationFrame(() => { vantar = false; flytta() });
    };
    if (typeof MutationObserver === 'function') {
      valdVakt = new MutationObserver(snart);
      valdVakt.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    el.addEventListener('animationend', snart);
    el.addEventListener('transitionend', snart);
    el.addEventListener('load', snart, true);
    valdTimers = [120, 450, 1200].map(ms => setTimeout(snart, ms));
  }

  function markera(id) {
    hovrad = id;
    ritaHover();
  }
  function ritaHover() {
    const c = canvasOch();
    if (!c) return;
    const { canvas, lager } = c;
    lager.querySelectorAll('.lager-hover').forEach(n => n.remove());
    if (hovrad == null) return;
    const w = hitta(hovrad);
    const el = w && lada(w.id);
    if (!el) return;
    const r = w.hidden ? matDold(el) : el.getBoundingClientRect();
    if (!r || !r.width) return;
    ruta(lager, 'lager-hover', iDuken(canvas, r));
  }

  // Telefon: duken är dold (display:none) medan fliken Lager är vald, och då går inga lådor att mäta.
  // När fliken Duk väljs (vyra-mobil.js sätter data-vy-yta) ritas spöken och ram om.
  try {
    new MutationObserver(() => { if (document.documentElement.dataset.vyYta === 'duk') requestAnimationFrame(duken) })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-vy-yta'] });
  } catch (_) {}

  // ---- Installation ----------------------------------------------------------------------------
  // media.js anropar mountLiveLayers() vid namn i sitt bind-omslag, så en ny tilldelning räcker.
  // Den globala funktionsdeklarationen går att skriva över från ett annat klassiskt skript.
  try { mountLiveLayers = montera } catch (_) { window.mountLiveLayers = montera }
  Object.assign(window.VyraLagerlista, { montera, taBort, angraBort, oppnaMeny, stangMeny });
  // Sen inladdning: den globala lyssnaren i media.js binder om när ett skript kommit, men ligger
  // editorn redan framme ritas listan direkt.
  if (iEditorn() && document.querySelector('.editor-shell .elements')) montera();
})();
