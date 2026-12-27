// studio-lugn.js — appen drar mindre av datorn (David live 2026-12-27: "folk i min chatt säger det laggar").
//
// 1. LUGN RITNING UNDER LIVE. Appfönstret ritar samma widgetar som LIVE Studio redan ritar åt tittarna.
//    När sändningen pågår och streamern arbetar i ett annat program ritas fönstret högst 20 gånger i
//    sekunden, och de eviga animationerna (ringar som snurrar) står stilla. Allt annat går som vanligt:
//    händelser, ljud och animationer som har ett slut. Ett klick i VYRA ger full fart igen direkt.
// 2. FÄRRE OMRITNINGAR VID START. approved-rankings.js, ranking-sixpack.js och spellayout.js begär en
//    omritning efter vart och ett av ~70 sena skript, och många widgetfiler ritar om själva. Här samlas de tills skripten slutat komma. De tre
//    filerna använder den här funktionen om den redan finns, så filen laddas före dem.
//
// Bara i appen (Electron), aldrig i sändningen (?overlay, ?access, ?kundvy).
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  if (!/\bElectron\//.test(navigator.userAgent) || q.has('overlay') || q.has('access') || q.has('kundvy')) return;

  // ---- 1. Lugn ritning ----
  const STEG_MS = 50;
  let lugn = false, live = false, timer = null;
  const fonster = new WeakSet(), stilla = new Set();

  function dampa(win) {
    if (!win || fonster.has(win)) return;
    fonster.add(win);
    const rita = win.requestAnimationFrame.bind(win), avbryt = win.cancelAnimationFrame.bind(win), ko = new Map();
    let nr = 0, vantar = false;
    const kor = ts => {
      vantar = false;
      const nu = [...ko];
      for (const [id, f] of nu) {
        if (!ko.delete(id)) continue;   // avbruten av en tidigare i samma bildruta
        try { f(ts); } catch (e) { (win.reportError || console.error)(e); }
      }
    };
    // Egna id:n är negativa, så de aldrig förväxlas med webbläsarens.
    win.requestAnimationFrame = f => {
      if (!lugn) return rita(f);
      ko.set(--nr, f);
      if (!vantar) { vantar = true; setTimeout(() => rita(kor), STEG_MS); }
      return nr;
    };
    win.cancelAnimationFrame = id => { if (id < 0) ko.delete(id); else avbryt(id); };
  }
  function ramar() {
    const ut = [];
    for (const f of document.querySelectorAll('iframe')) { try { if (f.contentDocument) ut.push(f); } catch (_) {} }
    return ut;
  }
  // playbackRate i stället för pause(): stilmallens egen animation-play-state fortsätter att gälla efteråt.
  function stannaEviga() {
    for (const d of [document, ...ramar().map(f => f.contentDocument)]) {
      for (const a of d.getAnimations()) {
        if (a.playbackRate === 0 || !a.effect || a.effect.getComputedTiming().iterations !== Infinity) continue;
        stilla.add([a, a.playbackRate]); a.playbackRate = 0;
      }
    }
  }
  function satt() {
    const ny = live && !document.hasFocus();
    if (ny === lugn) return;
    lugn = ny;
    clearInterval(timer); timer = null;
    if (lugn) { stannaEviga(); timer = setInterval(stannaEviga, 1000); }   // nya widgetar efter en omritning
    else { for (const [a, fart] of stilla) { try { a.playbackRate = fart; } catch (_) {} } stilla.clear(); }
  }
  dampa(window);
  document.addEventListener('load', e => { if (e.target && e.target.tagName === 'IFRAME') { try { dampa(e.target.contentWindow); } catch (_) {} } }, true);
  addEventListener('vyra-live-tillstand', e => { live = !!e.detail && e.detail.live === 'aktiv'; satt(); });
  addEventListener('focus', satt);
  addEventListener('blur', () => setTimeout(satt, 0));   // klick in i en egen ram ger också blur
  window.VyraLugn = { lage: () => ({ lugn, live, stilla: stilla.size }) };

  // ---- 2. Färre omritningar vid start ----
  if (!window.VyraRitaSnart && typeof render === 'function') {
    const TYST_MS = 250, HOGST_MS = 1500;
    let forst = 0, t = null;
    const klar = () => { clearTimeout(t); t = null; forst = 0; };
    const r0 = render;
    // Ett tjugotal widgetfiler ritar dessutom om allt när de laddats. document.currentScript finns bara medan en
    // fil körs första gången, så klick, händelser och timrar ritar alltid direkt.
    const LADDAR_TILL = Date.now() + 20000;
    render = function () {
      if (document.currentScript && Date.now() < LADDAR_TILL) { window.VyraRitaSnart(); return undefined; }
      klar(); return r0.apply(this, arguments);   // någon annan ritade: den väntande behövs inte
    };
    window.VyraRitaSnart = function () {
      const nu = Date.now(); if (!forst) forst = nu;
      clearTimeout(t);
      t = setTimeout(() => { klar(); try { render(); } catch (_) {} }, Math.max(0, Math.min(TYST_MS, forst + HOGST_MS - nu)));
    };
  }
})();
