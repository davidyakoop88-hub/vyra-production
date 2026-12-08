// spelmotor.js — VYRA SPELMOTOR: grunden för spel i 3D som tittarna styr med gåvor, likes, följ och delningar.
//
// Ett spel är en widget (som Kulrace) med två halvor:
//   * en MODELL utan DOM (t.ex. arenan-modell.js): reglerna, stegade med fast tidssteg och fröad slump, så att alla
//     OBS-källor som får samma händelser visar samma spel,
//   * en VY som ritar modellen i 3D med three.js. Vyn bor här i motorn, så att varje nytt spel bara skriver sin scen.
//
// Det motorn ger ett spel (window.VyraSpelmotor):
//   laddaThree()          three.js (three-spel.min.js, 0,75 MB) laddas först när ett spel finns på sidan, en gång.
//   scen(id, skapa)       EN beständig scen per widget: duk, WebGL och HUD överlever att studion bygger om DOM:en
//                         (render() skriver om allt). Varje render flyttar bara in scenen i widgetens tomma låda,
//                         på samma sätt som chattavatar.js gör med sina videor. skapa(vard) bygger scenen en gång.
//   slinga                en gemensam bildruteslinga för alla spel. Den står still när sidan eller OBS-källan är dold
//                         och när inget spel finns, och varje scen ritas bara när dess låda syns.
//   tolka(e)              en livehändelse → { typ: 'gava'|'like'|'folj'|'dela'|'chatt', antal, styckVarde, nyck, namn,
//                         bild, gava, gavobild, text, at } eller null. Samma tolkning för alla spel.
//   serverNu()            servertid (VyraLive.serverNu), så att tidslinjen inte beror på datorns klocka.
//   farsk(e)              händelser äldre än 15 s (historik vid omladdning) är inte spel.
//   fro(s), sakerBild(s)  frö ur text, och samma säkra bildhantering som bertil-paket.js och kulrace.js.
//
// INGA LJUD (Davids regel 2026-12-02) och ingen Math.random i något som påverkar spelet.
(function () {
  'use strict';
  if (window.VyraSpelmotor) return;

  const FARSKT_MS = 15000, MAX_BILD = 4096;
  const OVERLAY = (() => { try { return document.documentElement.classList.contains('overlay-output') || new URLSearchParams(location.search).has('overlay'); } catch (_) { return false; } })();

  // ---------- små hjälpare ----------
  function fro(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const sakerBild = s => {
    let b = '';
    try { b = window.VyraSafe && window.VyraSafe.src ? window.VyraSafe.src(String(s || ''), '') : (/^(https?:|assets\/|\/api\/)/.test(String(s || '')) ? String(s) : ''); } catch (_) { b = ''; }
    return b.length <= MAX_BILD ? b : '';
  };
  function serverNu() {
    try { const n = Number(window.VyraLive && window.VyraLive.serverNu && window.VyraLive.serverNu()); if (n > 0) return n; } catch (_) {}
    return Date.now();
  }
  const tidAv = e => { const at = Number(e && (e.at || (e.timestamp && Date.parse(e.timestamp)))); return Number.isFinite(at) && at > 0 ? at : 0; };
  const farsk = (e, nu) => { const at = tidAv(e); return !at || (nu || serverNu()) - at <= FARSKT_MS; };
  const namnAv = e => String((e && (e.nickname || e.displayName || e.name || e.username || e.uniqueId)) || 'Tittare').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || 'Tittare';
  function nycklar(e) {
    const ut = [];
    if (e && e.userId != null && String(e.userId)) ut.push('id:' + String(e.userId).slice(0, 64));
    const u = e && (e.username || e.uniqueId);
    if (u) ut.push('u:' + String(u).toLocaleLowerCase('sv-SE').slice(0, 64));
    return ut;
  }
  const heltal = (v, min, max, f) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };

  // En livehändelse, tolkad en gång för alla spel. En gåva i serie kommer som EN händelse när serien är slut
  // (live-client.js släpper bara igenom slutframen till vyra-live-event) med count = antal i serien och
  // diamonds = pris × antal; styckVarde är alltså priset för en.
  function tolka(e) {
    if (!e || typeof e !== 'object') return null;
    const typ = String(e.type || e.event || '').toLowerCase().replace(/[\s_-]/g, '');
    const bas = { nyck: nycklar(e), namn: namnAv(e), bild: sakerBild(e.profileImage || e.avatarUrl || e.profilePictureUrl), at: tidAv(e) };
    if (typ === 'gift') {
      const antal = heltal(e.count || e.repeatCount || 1, 1, 10000, 1);
      const summa = Number(e.diamonds ?? e.coins ?? e.diamondCount ?? 0) || 0;
      return Object.assign(bas, { typ: 'gava', antal, styckVarde: Math.max(0, Math.round(summa / antal)), gava: String(e.giftName || e.gift || '').slice(0, 40), gavobild: sakerBild(e.giftImage) });
    }
    if (typ === 'like' || typ === 'likes') return Object.assign(bas, { typ: 'like', antal: heltal(e.count || e.likeCount || 1, 1, 1000, 1) });
    if (typ === 'follow') return Object.assign(bas, { typ: 'folj', antal: 1 });
    if (typ === 'share') return Object.assign(bas, { typ: 'dela', antal: 1 });
    if (typ === 'chat' || typ === 'chatcommand' || typ === 'comment') {
      const text = String(e.comment != null && e.comment !== '' ? e.comment : e.text != null && e.text !== '' ? e.text : e.name || '').normalize('NFC').trim().slice(0, 200);
      return Object.assign(bas, { typ: 'chatt', antal: 1, text, moderator: !!(e.isModerator || e.isHost) });
    }
    return null;
  }

  // ---------- three.js ----------
  let threeLofte = null;
  function laddaThree() {
    if (window.VyraThree) return Promise.resolve(window.VyraThree);
    if (threeLofte) return threeLofte;
    threeLofte = new Promise((klar, fel) => {
      const s = document.createElement('script');
      s.src = 'three-spel.min.js?v=0.187.0-1';
      s.async = true;
      s.onload = () => window.VyraThree ? klar(window.VyraThree) : fel(new Error('three-spel.min.js gav inget VyraThree'));
      s.onerror = () => { threeLofte = null; fel(new Error('Kunde inte ladda three-spel.min.js')); };
      (document.head || document.documentElement).append(s);
    });
    return threeLofte;
  }

  // ---------- beständiga scener ----------
  // id → { el, vard: lådan scenen bor i just nu, rita(nu, dt), storlek(b, h), synlig, typ }
  const SCENER = new Map();
  function scen(id, typ, skapa) {
    id = String(id);
    let s = SCENER.get(id);
    if (s && s.typ !== typ) { slapp(id); s = null; }
    if (!s) {
      const el = document.createElement('div');
      el.className = 'vs-scen';
      el.dataset.vsScen = id;
      s = { id, typ, el, vard: null, rita: null, storlek: null, slapp: null, b: 0, h: 0, fel: false };
      SCENER.set(id, s);
      try { skapa(s); } catch (err) { s.fel = true; console.error('[Spelmotor] kunde inte bygga scenen', err); }
    }
    return s;
  }
  function slapp(id) {
    const s = SCENER.get(String(id));
    if (!s) return;
    SCENER.delete(String(id));
    try { if (typeof s.slapp === 'function') s.slapp(); } catch (_) {}
    s.el.remove();
  }
  // Efter varje render: flytta in varje scen i sin låda (.vs-vard[data-vs="id"]). En scen vars widget inte finns
  // kvar på sidan släpps först när den varit borta en stund, så att en omritning inte river WebGL i onödan.
  function koppla() {
    const lador = document.querySelectorAll('.vs-vard[data-vs]');
    const sedda = new Set();
    for (const vard of lador) {
      const s = SCENER.get(vard.dataset.vs);
      if (!s) continue;
      sedda.add(s.id);
      if (s.el.parentNode !== vard) vard.append(s.el);
      s.vard = vard; s.borta = 0;
    }
    for (const s of SCENER.values()) if (!sedda.has(s.id)) { if (s.el.parentNode) s.el.remove(); s.vard = null; if (!s.borta) s.borta = Date.now(); }
    starta();
  }
  const RENS_MS = 30000;
  function rensa() { const nu = Date.now(); for (const s of [...SCENER.values()]) if (s.borta && nu - s.borta > RENS_MS) slapp(s.id); }

  // ---------- bildruteslingan ----------
  let raf = 0, senast = 0, obsSynlig = true;
  try { window.addEventListener('obsSourceVisibleChanged', e => { obsSynlig = !!(e && e.detail && e.detail.visible); if (obsSynlig) starta(); }); } catch (_) {}
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) starta(); }); } catch (_) {}
  function bildruta(ts) {
    raf = 0;
    if (document.hidden || !obsSynlig) return;
    rensa();
    if (!SCENER.size) return;
    raf = requestAnimationFrame(bildruta);
    const dt = senast ? Math.min(0.1, (ts - senast) / 1000) : 1 / 60;
    senast = ts;
    const nu = serverNu();
    for (const s of SCENER.values()) {
      if (!s.vard || s.fel || typeof s.rita !== 'function') continue;
      const b = s.vard.clientWidth, h = s.vard.clientHeight;
      if (!b || !h) continue;
      const r = s.vard.getBoundingClientRect();
      if (r.bottom < 0 || r.right < 0 || r.top > (window.innerHeight || 1e5) || r.left > (window.innerWidth || 1e5)) continue;
      try {
        if (b !== s.b || h !== s.h) { s.b = b; s.h = h; if (typeof s.storlek === 'function') s.storlek(b, h); }
        s.rita(nu, dt);
      } catch (err) { if (!s.felLoggat) { s.felLoggat = true; console.error('[Spelmotor]', err); } }
    }
  }
  function starta() { if (!raf && typeof requestAnimationFrame === 'function' && SCENER.size) { senast = 0; raf = requestAnimationFrame(bildruta); } }

  // Render bygger om DOM:en: scenerna flyttas in efter varje render och när en låda dyker upp på annat sätt.
  if (typeof render === 'function') {
    const oldRender = render;
    // eslint-disable-next-line no-global-assign
    render = function () { const ut = oldRender.apply(this, arguments); try { koppla(); } catch (_) {} return ut; };
  }
  try {
    new MutationObserver(lista => {
      for (const m of lista) for (const n of m.addedNodes) {
        if (n.nodeType === 1 && (n.matches?.('.vs-vard') || n.querySelector?.('.vs-vard'))) { koppla(); return; }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (_) {}

  window.VyraSpelmotor = Object.freeze({
    OVERLAY, FARSKT_MS, fro, esc, sakerBild, serverNu, farsk, tidAv, namnAv, nycklar, tolka, laddaThree,
    scen, slapp, koppla, starta, _scener: SCENER,
  });
})();
