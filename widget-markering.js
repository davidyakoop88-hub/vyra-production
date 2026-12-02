/* MARKERINGEN PA DUKEN — vad ett tryck, en piltangent och ett X/Y-falt gor med den valda widgeten.
 *
 * Sex fel, alla uppmatta i den riktiga studion med Playwright (1440x900, 2026-12-02):
 *
 *   1. DRAGET TOG FEL WIDGET VID OVERLAPP. Top Like lag over Top Gift. Med Top Gift vald flyttade
 *      ett drag i overlappet Top Like — medan `selected` och Egenskaper stod kvar pa Top Gift.
 *      Nu: ett tryck INOM den valda widgetens ram drar den valda, aven om en annan ligger overst
 *      (som Figma och Canva). Ett tryck UTANFOR ramen gor som forut: oversta widgeten under pekaren.
 *   2. DEN UNDRE GICK INTE ATT NA PA DUKEN. Alt-klick (Option pa Mac) valjer nasta widget UNDER
 *      den oversta i punkten; upprepade Alt-klick gar runt.
 *   3. PILTANGENTERNA GJORDE INGENTING. Pil = 1 px, Skift+pil = 10 px, i dukens synliga px. Samma
 *      vag som draget: positionen skrivs pa noden och i w.x/w.y, sedan save() (angra-historiken
 *      noterar i save). Ctrl/Cmd+pil ar lagerordningen i widget-ordning.js och rors inte.
 *   4. EN VALD WIDGET KUNDE LIGGA DOLD UNDER ANDRA. Den valda ritas overst i EDITORN med en
 *      CSS-regel pa .selected. state.widgets och w.layer rors aldrig, och regeln finns inte i
 *      overlayn (filen laddas inte dar, och regeln kraver html:not(.overlay-output) .editor-shell).
 *      Andrar anvandaren den valdas lager (Lager-faltet, ▲▼, Ctrl+pil) slapps hojningen for den
 *      markeringen, annars hade lagervalet inte synts alls.
 *   5. X/Y LJOG FOR EN SKALAD WIDGET. Rotens `zoom` multiplicerar aven left/top, sa en widget med
 *      w.x=120 vid Storlek 20 % stod 24 px fran kanten medan X-faltet visade 120. Faltet visar nu
 *      x * zoom och skriver tillbaka varde / zoom. DATAMODELLEN OCH RENDERINGEN AR OFORANDRADE:
 *      w.x betyder samma sak som forut, sa sparade layouter och OBS-utgangen star pa samma pixel.
 *      Faktorn ar rotens FAKTISKA zoom (inline forst, sedan beraknad) — samma som widget-grans.js
 *      skalanFor() — inte w.widgetScale: Last X ritar zoom = dragskala x widgetScale, och Top Coins
 *      skalar med en transform som inte flyttar left/top alls (faktor 1, alltsa ingen omraknning).
 *      Bredd ar medvetet orord: den ar layoutbredden fore Storlek och binds av proportionslaset
 *      (vyra-proportioner.js); Storlek-reglaget ar skalan.
 *      Omraknningen sker i handelsen, inte i de ~30 panelbyggarna som var och en ritar
 *      value="${w.x}": fangstfasen pa window (fore widget-grans.js klamp pa document) gor om faltets
 *      varde till lagrade enheter, bindarna laser det som forut, och bubbelfasen pa window satter
 *      tillbaka det anvandaren skrev.
 *   6. NEDRE HANDTAGEN HAMNADE UTANFOR REDIGERINGSYTAN. En hog widget (Top Like basic-v2, 497 px)
 *      langre ner hade s/sw/se under .workarea:s synliga del. Nar en NY markering gors och
 *      handtagen ligger utanfor rullytan rullas den sa att markeringen syns — en gang per
 *      markering, aldrig under ett drag, och aldrig for en widget som inte ryms i ytan. Rullningen
 *      overlever omritningen: render() bygger om .workarea, och laget lases tillbaka.
 *
 * Laddas via skript-svansen i media.js, inte i overlay-laget. Inga bindningar per widgetnod: allt
 * ar lyssnare pa window/document plus en MutationObserver pa #view, sa en sen inladdning eller en
 * omritning aldrig tappar nagot.
 */
(function () {
  'use strict';

  var iOverlay = function () {
    if (typeof VYRA_OVERLAY !== 'undefined') return !!VYRA_OVERLAY;
    return new URLSearchParams(location.search).has('overlay')
      || document.documentElement.classList.contains('overlay-output');
  };
  if (iOverlay()) return;

  var HANDTAG = '.vyra-handle, .resize-handle, .gift-resize-handle, .vyra-rot-handle';
  var WIDGET = '.editor-shell .canvas .widget[data-id]';

  function iEditorn() {
    return !iOverlay() && (typeof view === 'undefined' || view === 'editor') && !!document.querySelector('.editor-shell .canvas');
  }
  function valtId() { return typeof selected === 'undefined' ? null : selected; }
  function widgetFor(id) {
    if (id == null || typeof state === 'undefined' || !state || !Array.isArray(state.widgets)) return null;
    for (var i = 0; i < state.widgets.length; i++) if (state.widgets[i] && state.widgets[i].id === id) return state.widgets[i];
    return null;
  }
  function nodFor(id) {
    if (id == null) return null;
    return document.querySelector(WIDGET.replace('[data-id]', '[data-id="' + String(id).replace(/["\\]/g, '') + '"]'));
  }
  function arLast(w) { return !!(w && w.locked === true); }
  function iFalt(el) {
    return !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable));
  }
  function inuti(r, x, y) { return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }

  // Rotens faktiska zoom. Inline-vardet forst: det beraknade avrundas (widget-grans.js skalanFor).
  function zoom(el) {
    if (!el) return 1;
    var iz = parseFloat(el.style && el.style.zoom);
    if (iz > 0 && isFinite(iz)) return iz;
    var cz = NaN;
    try { cz = parseFloat(getComputedStyle(el).zoom); } catch (_) {}
    return cz > 0 && isFinite(cz) ? cz : 1;
  }
  function faktorFor(w) {
    var el = w && nodFor(w.id);
    if (el) return zoom(el);
    var s = w && Number(w.widgetScale);
    return s > 0 && isFinite(s) ? s : 1;
  }
  var tvaDec = function (v) { return Math.round(v * 100) / 100; };

  // ---- 4. Den valda ritas overst, bara i editorn ----------------------------------------------
  // .canvas bar alltid en transform (zoomen) och ar darfor redan en egen stapel; isolation gor det
  // uttryckligt, sa att den hojda widgeten aldrig kan hamna over verktygsraden eller panelerna.
  function stil() {
    if (document.getElementById('vyra-markering-stil')) return;
    var s = document.createElement('style');
    s.id = 'vyra-markering-stil';
    s.textContent =
      'html:not(.overlay-output) .editor-shell .canvas{isolation:isolate}' +
      'html:not(.overlay-output):not([data-vyra-egen-stapel]) .editor-shell .canvas:not([data-vyra-platt]) > .widget.selected{z-index:100000!important}';
    (document.head || document.documentElement).appendChild(s);
  }

  // Malningsordningen UTAN hojningen: vilka widgetar ligger i punkten, oversta forst.
  function stapelI(x, y) {
    var duk = document.querySelector('.editor-shell .canvas');
    if (!duk) return [];
    duk.setAttribute('data-vyra-platt', '');
    var traff;
    try { traff = document.elementsFromPoint(x, y); } finally { duk.removeAttribute('data-vyra-platt'); }
    var ids = [];
    for (var i = 0; i < traff.length; i++) {
      var w = traff[i].closest && traff[i].closest(WIDGET);
      if (!w || !duk.contains(w)) continue;
      var id = w.dataset.id;
      if (ids.indexOf(id) < 0 && widgetFor(id)) ids.push(id);
    }
    return ids;
  }

  // Ren regel (provas i tests/widget-markering.test.js): nasta widget under den oversta, runt.
  function nastaUnder(ids, valt) {
    if (!ids || !ids.length) return null;
    var i = ids.indexOf(valt);
    if (i < 0) return ids.length > 1 ? ids[1] : ids[0];
    return ids[(i + 1) % ids.length];
  }

  // ---- 1 + 2. Trycket ------------------------------------------------------------------------
  var omdirigerar = false;     // sant medan vi sjalva skickar det omdirigerade trycket
  var svalj = null;            // { tid } — klicket efter ett omdirigerat tryck eller Alt-klick
  var nere = false;            // en pekare ar nere (inget rullande under ett drag)

  function tryck(e) {
    nere = true;
    if (omdirigerar) return;
    svalj = null;
    if (e.button !== 0 || !iEditorn()) return;
    var mal = e.target;
    if (!mal || !mal.closest) return;
    var duk = mal.closest('.editor-shell .canvas');
    if (!duk) return;
    if (mal.closest(HANDTAG)) return;

    if (e.altKey) {
      var ids = stapelI(e.clientX, e.clientY);
      var nasta = nastaUnder(ids, valtId());
      if (nasta == null) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      svalj = { tid: Date.now() };
      if (nasta !== valtId()) {
        selected = nasta;
        if (typeof render === 'function') render();
      }
      return;
    }

    var id = valtId();
    var w = widgetFor(id);
    if (!w || arLast(w) || w.hidden) return;
    var vald = nodFor(id);
    if (!vald || vald.contains(mal)) return;
    if (!inuti(vald.getBoundingClientRect(), e.clientX, e.clientY)) return;

    // Inom den valda ramen men pa en annan nod: draget ar den valdas. Samma tryck skickas till
    // den valda noden, sa att studio.js drag, snappen, gransen och sena moduler far det som om
    // anvandaren tryckt pa den. Originalet stoppas, aven dess standardbeteende (markering av text).
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    svalj = { tid: Date.now() };
    var kopia;
    try {
      kopia = new PointerEvent('pointerdown', {
        bubbles: true, cancelable: true, composed: true, view: window,
        pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary,
        clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY,
        button: e.button, buttons: e.buttons, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey,
        metaKey: e.metaKey, altKey: e.altKey, width: e.width, height: e.height, pressure: e.pressure
      });
    } catch (_) { return; }
    omdirigerar = true;
    try { vald.dispatchEvent(kopia); } finally { omdirigerar = false; }
  }

  // Klicket efter ett omdirigerat tryck far inte valja widgeten overst (dess onclick satter
  // selected). Klick pa den valda sjalv slapps fram — det ar studio.js suppressClick-vag.
  function klick(e) {
    if (!svalj) return;
    var farsk = Date.now() - svalj.tid < 5000;
    svalj = null;
    if (!farsk || !iEditorn()) return;
    var w = e.target && e.target.closest && e.target.closest(WIDGET);
    if (w && w.dataset.id === String(valtId())) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }

  function upp() {
    nere = false;
    // En ny markering som gjordes under trycket (lagerlistans drag) far sin rullning nu.
    setTimeout(synka, 0);
  }

  // ---- 3. Piltangenterna ---------------------------------------------------------------------
  var PIL = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  // Ett oppet fonster (Fargschema, Action & Event ...) ligger over editorn utan att fokus alltid
  // hamnar i det. Uppmatt 2026-12-02: med Fargschema oppet och fokus pa body flyttade pilarna
  // widgeten bakom. Ar mitten av arbetsytan tackt av nagot utanfor editorn ar pilarna inte vara.
  function tackt() {
    var yta = document.querySelector('.editor-shell .workarea') || document.querySelector('.editor-shell .canvas');
    if (!yta || typeof document.elementFromPoint !== 'function') return false;
    var r = yta.getBoundingClientRect();
    if (!r.width || !r.height) return true;
    var traff = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height, innerHeight - r.top) / 2);
    return !!(traff && !traff.closest('.editor-shell'));
  }

  function tangent(e) {
    var r = PIL[e.key];
    if (!r || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if (!iEditorn()) return;
    var fokus = document.activeElement;
    if (iFalt(fokus)) return;
    if (fokus && fokus.closest && fokus.closest('dialog, [role="dialog"], [aria-modal="true"]')) return;
    if (tackt()) return;
    var w = widgetFor(valtId());
    if (!w || arLast(w)) return;
    var el = nodFor(w.id);
    if (!el) return;
    e.preventDefault();
    var steg = e.shiftKey ? 10 : 1;
    var z = faktorFor(w);
    // Steget ar i dukens synliga px; w.x ar i rotens egna (fore zoom). Tva decimaler racker for att
    // X-faltet (x * zoom, avrundat) ska ga exakt ett steg at gangen vid varje skala.
    w.x = tvaDec((Number(w.x) || 0) + r[0] * steg / z);
    w.y = tvaDec((Number(w.y) || 0) + r[1] * steg / z);
    el.style.left = w.x + 'px';
    el.style.top = w.y + 'px';
    visaFalt();
    if (typeof save === 'function') save();
  }

  // ---- 5. X/Y-falten -------------------------------------------------------------------------
  function arXY(el) {
    return !!(el && (el.id === 'propX' || el.id === 'propY') && el.closest && el.closest('.editor-shell .properties'));
  }
  function visaFalt() {
    if (!iEditorn()) return;
    var w = widgetFor(valtId());
    if (!w) return;
    var z = faktorFor(w);
    ['propX', 'propY'].forEach(function (fid) {
      var f = document.querySelector('.editor-shell .properties #' + fid);
      // Ett falt som redan visar synliga px och har fokus skrivs aldrig over mitt i inmatningen.
      // Ett NYTT falt (panelen ritad om, fokus atersatt av vyraRenderKeepingPanel) har ingen
      // markor och visar annu lagrade enheter — det raknas om aven med fokus.
      if (!f || (f === document.activeElement && f.dataset.vyraSkala)) return;
      var lagrat = Number(fid === 'propX' ? w.x : w.y) || 0;
      var visat = String(Math.round(lagrat * z));
      if (f.value !== visat) f.value = visat;
      f.dataset.vyraSkala = String(z);
    });
  }
  // Fore alla andra: om till lagrade enheter.
  function faltIn(e) {
    var f = e.target;
    if (!arXY(f) || !iEditorn()) return;
    var w = widgetFor(valtId());
    if (!w) return;
    var z = faktorFor(w);
    if (Math.abs(z - 1) < 0.0005) return;
    if (f.value === '' || !isFinite(Number(f.value))) return;
    var skrivet = f.value;
    f.dataset.vyraSkriver = skrivet;
    f.value = String(tvaDec(Number(skrivet) / z));
  }
  // Efter alla andra: tillbaka till det anvandaren ser. Har widget-grans.js klampat vardet
  // visas det klampade, i synliga px.
  function faltUt(e) {
    var f = e.target;
    if (!arXY(f) || f.dataset.vyraSkriver == null) return;
    var skrivet = f.dataset.vyraSkriver;
    delete f.dataset.vyraSkriver;
    var w = widgetFor(valtId());
    var z = w ? faktorFor(w) : 1;
    var lagrat = Number(f.value);
    var visat = isFinite(lagrat) ? String(Math.round(lagrat * z)) : skrivet;
    f.value = Math.abs(Number(skrivet) - Number(visat)) < 1 ? skrivet : visat;
  }

  // ---- 6. Rulla markeringen i bild, en gang per markering --------------------------------------
  var rullatFor = null;

  function rullyta(el) {
    var p = el && el.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      var cs = getComputedStyle(p);
      if ((/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1)
        || (/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1)) return p;
      p = p.parentElement;
    }
    return null;
  }

  // Lådan med handtagen, i skärm-px. Handtagen motzoomas till fast storlek (widget-handles.js), så
  // de sticker ut lika mycket vid varje Storlek: hörn/sidor ~7 px, rotationshandtaget 32+7 px ovanför.
  // Fasta marginaler i stället för handtagens egna rutor: handtagen injiceras av en observer EFTER
  // render, och rullningen ska kunna ske i samma render (se render-lindningen nedan).
  var KANT = 10, OVANFOR = 42;

  // Ett axelvis beslut: rulla bara om lådan sticker ut OCH får plats. En widget som är högre än
  // ytan (Heart Cloud, Like Fountain stående, hela duken) rullas aldrig — det finns inget läge där
  // alla handtag syns, och ett hopp vore bara ett hopp (uppmätt i storlek-matning: mitten flyttade
  // sig 110 px när en fullhöjdswidget rullades).
  function axel(fran, till, vFran, vTill) {
    if (till - fran > vTill - vFran) return 0;
    if (till > vTill) return till - vTill;
    if (fran < vFran) return fran - vFran;
    return 0;
  }

  function rullaIBild(el) {
    var yta = rullyta(el);
    if (!yta) return false;
    var r = el.getBoundingClientRect();
    if (!r.width && !r.height) return false;
    var v = yta.getBoundingClientRect();
    var vT = v.top + yta.clientTop, vB = vT + yta.clientHeight, vL = v.left + yta.clientLeft, vR = vL + yta.clientWidth;
    var dy = axel(r.top - OVANFOR, r.bottom + KANT, vT, vB);
    var dx = axel(r.left - KANT, r.right + KANT, vL, vR);
    if (dy) yta.scrollTop += dy;
    if (dx) yta.scrollLeft += dx;
    return !!(dx || dy);
  }

  // HOJNINGEN VIKER FOR ETT EGET LAGERVAL. Andras den valdas w.layer (Lager-faltet, ▲▼ i
  // lagerlistan, Ctrl+pil) ar det stapeln anvandaren vill se — en hojd widget hade dolt verkan
  // helt (uppmatt i panel-krav: "Lager (#propLayer) utan synlig verkan"). Hojningen slapps da
  // for den markeringen och kommer tillbaka vid nasta. Flaggan sitter pa <html>, sa den overlever
  // omritningen av duken.
  var hojning = { id: null, lager: null };
  function lagerAv(w) { return Number(w && w.layer) || 1; }
  function synkaHojning(id) {
    var w = widgetFor(id);
    if (id !== hojning.id) hojning = { id: id, lager: lagerAv(w) };
    var egen = !!(w && lagerAv(w) !== hojning.lager);
    var html = document.documentElement;
    if (egen !== html.hasAttribute('data-vyra-egen-stapel')) html.toggleAttribute('data-vyra-egen-stapel', egen);
  }

  function synka() {
    if (!iEditorn()) return;
    var id = valtId();
    synkaHojning(id);
    if (id == null) { rullatFor = null; return; }
    visaFalt();
    if (rullatFor === id || nere) return;
    var el = nodFor(id);
    if (!el) return;
    rullatFor = id;
    rullaIBild(el);
  }

  // ---- montering -----------------------------------------------------------------------------
  stil();

  // I SAMMA render, inte en bildruta senare. Den som valjer och mater i samma svep (ett klick som
  // markerar och ett drag direkt efter, eller ett prov som seedar och laser av) ska se duken dar den
  // kommer att sta. Observern nedan tacker omritningar som inte gar via render() (layout-safe go()).
  //
  // ARBETSYTAN STAR KVAR DAR DEN VAR. render() bygger om hela #view, aven .workarea, som da borjar
  // pa scrollTop 0 (uppmatt 2026-12-02: 110 -> 0 efter ett Storlek-val). Utan det har hade rullningen
  // till handtagen tappats vid forsta omritningen — t.ex. nar s-handtaget slapps, precis det drag den
  // skulle mojliggora. Samma skal och samma plats som vyra-panelplats.js for panelen.
  function yta() { return document.querySelector('.editor-shell .workarea'); }
  if (typeof render === 'function') {
    var foreMarkering = render;
    render = function () {
      var fore = iEditorn() ? yta() : null;
      var las = fore ? { t: fore.scrollTop, l: fore.scrollLeft } : null;
      var ut = foreMarkering.apply(this, arguments);
      try {
        var efter = iEditorn() ? yta() : null;
        if (las && efter && efter !== fore) {
          if (las.t && efter.scrollTop !== las.t) efter.scrollTop = las.t;
          if (las.l && efter.scrollLeft !== las.l) efter.scrollLeft = las.l;
        }
        synka();
      } catch (_) {}
      return ut;
    };
  }
  window.addEventListener('pointerdown', tryck, true);
  window.addEventListener('pointerup', upp, true);
  window.addEventListener('pointercancel', upp, true);
  window.addEventListener('click', klick, true);
  document.addEventListener('keydown', tangent);
  ['input', 'change'].forEach(function (typ) {
    window.addEventListener(typ, faltIn, true);
    window.addEventListener(typ, faltUt, false);
  });

  var observer = null;
  var vantar = false;
  function planera() {
    if (vantar) return;
    vantar = true;
    // Efter handtagen (widget-handles.js) och zoomen (vyra-rotation.js), som ocksa ritar i observers.
    requestAnimationFrame(function () { vantar = false; synka(); });
  }
  function montera() {
    var vy = document.getElementById('view');
    if (!vy) return;
    if (observer) observer.disconnect();
    observer = new MutationObserver(planera);
    observer.observe(vy, { childList: true, subtree: true });
    planera();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montera);
  else montera();
  var vakt = setInterval(function () {
    var vy = document.getElementById('view');
    if (vy && (!observer || !vy.isConnected)) montera();
  }, 1500);

  window.addEventListener('vyra-session-ended', function () {
    if (observer) { observer.disconnect(); observer = null; }
    clearInterval(vakt);
    svalj = null; rullatFor = null; nere = false;
    hojning = { id: null, lager: null };
    document.documentElement.removeAttribute('data-vyra-egen-stapel');
  });

  window.VyraMarkering = { nastaUnder: nastaUnder, stapelI: stapelI, synka: synka, zoom: zoom };
})();
