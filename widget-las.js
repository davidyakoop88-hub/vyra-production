(function () {
  'use strict';
  // LÅS WIDGET (2026-09-25, Davids önskan; genomsläpp 2026-09-27): en låst widget går inte att flytta,
  // dra i storlek eller rotera på duken. Klick och drag går i stället IGENOM till widgeten under
  // (pointer-events:none i widget-las.css), och man låser upp den i lagerlistan — som i TikControl.
  //
  // ETT STÄLLE STOPPAR ALLT. Sju olika vägar flyttar eller skalar en widget: studio.js:s drag
  // (el.onpointerdown), layout-safe.js som lindar den, widget-handles.js
  // (åtta handtag + rotation), media.js:s och custom-widgets.js:s hörnhandtag, vyra-dra-text.js
  // (rubrik/namn/värde) och gift-fireworks.js:s follower-drag. Alla startar på `pointerdown` på en
  // nod INUTI widgeten (handtagen läggs i widgeten, widget-handles.js appendChild). En enda lyssnare
  // i FÅNGSTFASEN på window körs före samtliga och stoppar händelsen där — ingen av de sju behöver
  // ändras, och en åttonde väg som läggs till senare stoppas också. studio.js rörs inte.
  //
  // KLICKET GÅR IGENOM (Davids val 2026-09-27). widget-las.css ger en låst widget pointer-events:none
  // i editorn, så både klick och drag träffar widgeten UNDER — precis som TikControl. Man låser upp i
  // lagerlistan, inte genom att klicka den låsta. stoppaDrag nedan står kvar som skyddsnät ifall ett
  // barn återinför pointer-events; med pointer-events:none får en låst widget aldrig pointerdown.
  //
  // BARA I EDITORN. Overlayn (OBS) har ingen dragning och ska aldrig se låset: klassen stämplas inte
  // där, och fältet `locked` påverkar ingenting i rendern.
  //
  // FÄLTET ÄR ETT VANLIGT WIDGETFÄLT (`w.locked`). Det sparas med widgeten av save(), följer med i
  // molnsynken (servern lagrar widgetlistan som den är) och i ångra/gör om. Ingen migrering behövs:
  // saknat fält = olåst, precis som idag.

  const iOverlay = () => (typeof VYRA_OVERLAY !== 'undefined' ? !!VYRA_OVERLAY
    : new URLSearchParams(location.search).has('overlay'));
  const widgetFor = id => (typeof state !== 'undefined' && state && Array.isArray(state.widgets))
    ? state.widgets.find(w => w && w.id === id) || null : null;
  const arLast = w => !!(w && w.locked === true);

  // ---- Stoppet: fångstfas på window, före varje annan pointerdown-lyssnare ----
  function stoppaDrag(e) {
    if (iOverlay()) return;
    const el = e.target && e.target.closest ? e.target.closest('.canvas .widget[data-id]') : null;
    if (!el || !arLast(widgetFor(el.dataset.id))) return;
    // Inte preventDefault: klicket (markering) ska fortfarande komma fram.
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
  }
  window.addEventListener('pointerdown', stoppaDrag, true);

  // ---- Rendern: en klass i editorn så handtagen döljs och markören visar låset ----
  function install() {
    if (typeof wh !== 'function' || typeof bind !== 'function') return false;
    const tidigareWh = wh;
    wh = function (w) {
      const html = tidigareWh(w);
      if (!arLast(w) || iOverlay() || typeof html !== 'string') return html;
      return html.replace(/class="widget\b/, 'class="widget widget-last');
    };

    const tidigareBind = bind;
    bind = function () {
      tidigareBind();
      // Overlayn kör också med view === 'editor': klassen widget-last ska aldrig finnas i OBS-länkens DOM.
      if (iOverlay() || (typeof view !== 'undefined' && view !== 'editor')) return;
      markLocked();
    };
    return true;
  }

  // Stampla widget-last pa ALLA lasta widgetar pa duken, oavsett renderingsvag. wh-omslaget nedan
  // nar bara widgetar som gar genom wh(); last-x-alerts.js, custom-widgets.js m.fl. bygger sin egen
  // markup och missades helt (uppmatt 2026-09-27: en last last-x saknade klassen helt -> inga dolda
  // handtag och inget klick-genomslapp). Ett DOM-pass efter render tacker alla, och tar bort klassen
  // fran upplasta. Overlayn nas aldrig (bind-omslaget returnerar tidigt i iOverlay).
  function markLocked() {
    document.querySelectorAll('.canvas .widget[data-id]').forEach(el => {
      el.classList.toggle('widget-last', arLast(widgetFor(el.dataset.id)));
    });
  }

  // ---- Låsknappen i lagerlistan ----
  // Raden ritas av lagerlista.js (2026-12-02) och dess lås anropar vaxla(). Widgeten slås upp på id i
  // klickögonblicket: en projektion (docs/tech-debt.md §16) kan ha bytt ut widgetobjekten sedan raden
  // ritades.
  function vaxla(id) {
    const nu = widgetFor(id);
    if (!nu) return;
    if (arLast(nu)) delete nu.locked; else nu.locked = true;
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    const namn = typeof liveLayerName === 'function' ? liveLayerName(nu) : 'Widgeten';
    if (typeof toast === 'function') toast(arLast(nu) ? `${namn} är låst — den flyttar sig inte` : `${namn} är upplåst`);
  }

  if (!install()) addEventListener('load', () => { if (install() && typeof render === 'function') render() }, { once: true });

  window.VyraWidgetLas = Object.freeze({ arLast, stoppaDrag, vaxla });
})();
