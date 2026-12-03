// DEMOLÄGET — studio.html?overlay=1&demo=1 kör VYRA:s riktiga widgetar i startsidans telefon.
//
// Startsidan visar vad en kund får genom att köra SAMMA overlay som OBS, med påhittade händelser.
// Men startsidan och studion delar adress, och därmed lagring: körs overlayn rakt av läser och
// skriver den besökarens egen layout (vyra-state), hämtar en inloggad besökares molnlayout, pratar
// med besökarens öppna studioflik (BroadcastChannel, navigator.locks) och når hens media i IndexedDB.
// En besökare som redan använder VYRA kunde få sin layout överskriven av demon.
//
// Därför stänger den här filen allt det, INNAN något annat skript körs (den är första <script> i
// studio.html). Utan `demo=1` gör den ingenting alls.
//   • localStorage och sessionStorage byts mot lagring i minnet — tom vid start, borta vid stängning.
//   • IndexedDB, Cache Storage, BroadcastChannel och navigator.locks blir stubbar som inte når något.
//   • Nätverk: bara statiska filer från samma server och TikToks gåvovideor (tiktokcdn.com).
//     Inga API-anrop, ingen /events-polling, ingen EventSource eller WebSocket.
//   • window.open öppnar inget.
// Sedan laddas vyra-demo.js, som lägger demolayouten och tar emot händelser från startsidan.
//
// Provet tests/browser/demo-lage.browser.test.js lägger en "kundlayout" i den riktiga lagringen,
// kör demon och kräver att lagringen är orörd och att inget nätverksanrop gått till API:t.
(function (root) {
  'use strict';
  var q = new URLSearchParams(root.location.search);
  if (!(q.has('overlay') && q.get('demo') === '1')) return;

  function satt(obj, namn, varde) {
    try { Object.defineProperty(obj, namn, { value: varde, configurable: true, writable: true }); } catch (e) { /* ingen väg runt */ }
  }

  // 1. Lagring i minnet.
  function minne() {
    var d = new Map();
    return {
      getItem: function (k) { k = String(k); return d.has(k) ? d.get(k) : null; },
      setItem: function (k, v) { d.set(String(k), String(v)); },
      removeItem: function (k) { d.delete(String(k)); },
      clear: function () { d.clear(); },
      key: function (i) { var n = Array.from(d.keys())[i]; return n === undefined ? null : n; },
      get length() { return d.size; }
    };
  }
  satt(root, 'localStorage', minne());
  satt(root, 'sessionStorage', minne());

  // 2. Lagring och kanaler som delas med besökarens andra flikar.
  function misslyckadBegaran() {
    var req = { result: null, error: new Error('demoläge'), onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null,
      addEventListener: function () {}, removeEventListener: function () {} };
    setTimeout(function () { if (typeof req.onerror === 'function') req.onerror({ target: req }); }, 0);
    return req;
  }
  satt(root, 'indexedDB', { open: misslyckadBegaran, deleteDatabase: misslyckadBegaran, databases: function () { return Promise.resolve([]); } });
  satt(root, 'caches', {
    open: function () { return Promise.reject(new Error('demoläge')); }, keys: function () { return Promise.resolve([]); },
    has: function () { return Promise.resolve(false); }, delete: function () { return Promise.resolve(false); }, match: function () { return Promise.resolve(undefined); }
  });
  function Tyst() { this.onmessage = null; }
  Tyst.prototype.postMessage = function () {}; Tyst.prototype.close = function () {};
  Tyst.prototype.addEventListener = function () {}; Tyst.prototype.removeEventListener = function () {};
  satt(root, 'BroadcastChannel', Tyst);
  if (root.navigator) {
    satt(root.navigator, 'locks', {
      request: function () { var cb = arguments[arguments.length - 1]; return Promise.resolve(typeof cb === 'function' ? cb({ name: String(arguments[0]), mode: 'exclusive' }) : undefined); },
      query: function () { return Promise.resolve({ held: [], pending: [] }); }
    });
    satt(root.navigator, 'sendBeacon', function () { return false; });
  }

  // 3. Nätverk: statiska filer från samma server och TikToks gåvovideor, inget annat.
  var STATISK = /\.(js|css|json|png|jpe?g|webp|gif|svg|mp4|webm|mp3|wav|ogg|woff2?|ttf|zip|txt)$/i;
  function tillaten(url) {
    var u;
    try { u = new URL(String(url && url.url || url), root.location.href); } catch (e) { return false; }
    if (u.origin === root.location.origin) return STATISK.test(u.pathname) && !/^\/api\//.test(u.pathname);
    return u.protocol === 'https:' && /(^|\.)tiktokcdn\.com$/.test(u.hostname);
  }
  root.VyraDemoLage = { aktiv: true, tillaten: tillaten, stoppade: [] };
  var originalFetch = root.fetch;
  satt(root, 'fetch', function (url, init) {
    if (!tillaten(url)) { root.VyraDemoLage.stoppade.push(String(url && url.url || url)); return Promise.reject(new TypeError('demoläge: inget nätverk')); }
    return originalFetch.call(root, url, init);
  });
  var XHR = root.XMLHttpRequest;
  if (XHR) {
    var open = XHR.prototype.open, send = XHR.prototype.send;
    XHR.prototype.open = function (metod, url) { this.__vyraDemoStopp = !tillaten(url); if (this.__vyraDemoStopp) root.VyraDemoLage.stoppade.push(String(url)); return open.apply(this, arguments); };
    XHR.prototype.send = function () {
      if (!this.__vyraDemoStopp) return send.apply(this, arguments);
      var x = this; setTimeout(function () { try { x.dispatchEvent(new Event('error')); x.dispatchEvent(new Event('loadend')); } catch (e) {} }, 0);
    };
  }
  function Stangd(url) {
    root.VyraDemoLage.stoppade.push(String(url)); this.readyState = 3; this.url = String(url);
    this.onopen = this.onmessage = this.onerror = this.onclose = null;
    var s = this; setTimeout(function () { if (typeof s.onerror === 'function') s.onerror(new Event('error')); }, 0);
  }
  Stangd.prototype.close = function () {}; Stangd.prototype.send = function () {};
  Stangd.prototype.addEventListener = function () {}; Stangd.prototype.removeEventListener = function () {};
  Stangd.CONNECTING = 0; Stangd.OPEN = 1; Stangd.CLOSING = 2; Stangd.CLOSED = 3;
  satt(root, 'EventSource', Stangd);
  satt(root, 'WebSocket', Stangd);
  satt(root, 'open', function () { return null; });

  // 4. Demolayouten och händelserna från startsidan, när sidan har laddats.
  root.addEventListener('load', function () {
    var s = root.document.createElement('script');
    s.src = 'vyra-demo.js?v=20261203-17';
    root.document.body.appendChild(s);
  });
})(window);
