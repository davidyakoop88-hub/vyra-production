// Live widgets must start at zero, not at demo data.
//
// Every widget family ships with placeholder content so the editor shows something to design
// against: '@StreamQueen' with 44 999 coins, 'Alex 98.7K' in the Top Like rows, a goal sitting at
// 658/1000, 'TestAlpha' with 1500 MVP points. In the editor that is correct and wanted. In an OBS
// overlay it is wrong twice over — the audience sees numbers that were never earned, and the
// streamer cannot tell "nothing has happened yet" apart from "the connection is broken".
//
// live-leaderboard.js makes this worse for the ranking widgets specifically: its repaint loop
// starts with `if (!top.length) return;`, so before the first real like it leaves the demo rows
// untouched rather than clearing them.
//
// This file zeroes the *rendered* values in overlay mode only (studio.html?overlay=1, i.e. what
// overlay.html loads for OBS). It never touches state.widgets, so nothing is saved, the editor is
// unaffected, and the moment a real event arrives the normal update paths paint over these zeros.
//
// Scope: the ranking rows and the single-value widgets below — the families whose placeholder is
// baked into the markup or into state.widgets. Goals, Gift Campaign and the video-widget text
// layers invent theirs in a render-time fallback instead, and are handled at that level in
// media.js; see the note further down for why DOM patching cannot work for them.
(function () {
  'use strict';
  if (!new URLSearchParams(location.search).has('overlay')) return;

  const ZERO_NAME = '';          // no invented person
  const ZERO_NUM = '0';

  // A value is "demo" if the widget still carries the shipped placeholder. Real data that happens
  // to look similar is not at risk: by the time real data exists the update paths own the DOM.
  const DEMO_NAMES = new Set(['@streamqueen', 'streamqueen', 'testalpha', 'thundergifter',
    'heartriser', 'aurora vale', 'alex', 'mia', 'leo', 'sara', 'zoe', 'emma', 'noah', 'sofia',
    'liam', 'ella']);

  // A name on the list is only demo if no real viewer carries it. 'leo', 'emma' and 'sara' are also
  // ordinary names: a real viewer called Leo who became Top Gift had the name blanked in OBS for
  // the whole broadcast, since this observer never stops (measured 2026-12-02). live-leaderboard.js
  // knows the real viewers (this stream, the Top Gift record and the day history), so it decides.
  function isDemoName(text) {
    if (!DEMO_NAMES.has(String(text || '').trim().toLowerCase().replace(/^@/, ''))) return false;
    try { if (window.VyraLeaderboard?.arRiktigt?.(text)) return false; } catch (e) {}
    return true;
  }

  // Writing the same value back still counts as a DOM mutation, which would wake the observer that
  // called us and spin forever — an early version of this file froze the page that way. Never
  // assign unless the text actually differs.
  function setText(el, value) {
    if (el && el.textContent !== value) el.textContent = value;
  }
  function setStyle(el, prop, value) {
    if (el && el.style[prop] !== value) el.style[prop] = value;
  }

  // Keeps the unit/icon a widget renders next to its number ("◉ 44 999", "♥ 98.7K", "×18")
  // so zeroing does not also strip the styling the design depends on.
  function zeroNumberText(text) {
    const raw = String(text || '');
    const prefix = raw.match(/^[^\d]*/)?.[0] ?? '';
    return /\d/.test(raw) ? prefix + ZERO_NUM : raw;
  }

  // ZERO THE NUMBER, NOT THE ICON (slutgranskningen 2026-10-20, A-001). Top Gift · Design 1 and the
  // Top Coins family draw their coin as an <i> element first in the value: `<em><i>…svg…</i> 44 999</em>`.
  // setText() replaces every child, so the overlay showed a bare "0" with the coin gone while the
  // editor showed "◉ 44 999". Same rule as skrivTal() in live-leaderboard.js and the patch in
  // gift-event-images.js: with an <i> first, only the text node after it is written.
  function zeroValue(el) {
    if (!el || !/\d/.test(el.textContent || '')) return;
    const ikon = el.firstElementChild;
    if (ikon && ikon.tagName === 'I') {
      const text = ' ' + ZERO_NUM;
      const sista = el.lastChild;
      if (sista && sista.nodeType === 3) { if (sista.nodeValue !== text) sista.nodeValue = text; }
      else el.appendChild(document.createTextNode(text));
      return;
    }
    setText(el, zeroNumberText(el.textContent));
  }

  // THE ZERO ROW TAKES THE DEMO ROW'S SPACE (2026-10-20). The ranking boxes size to their content,
  // so an empty name and a bare "0" made the overlay box smaller than the same widget in Layout —
  // Basic v2 186x478 against 232x497, Voltage 135 against 196 wide, and every design a line shorter
  // — and it grew the moment the first like arrived. The shipped text is kept in a data attribute
  // and ranking-sixpack.css draws it INVISIBLE in a pseudo-element (`visibility:hidden`), which is
  // not part of textContent: nothing is shown, no invented person, but the box keeps its size.
  function reserve(el, attr, value) {
    if (el && value && typeof el.setAttribute === 'function' && el.getAttribute(attr) !== value) el.setAttribute(attr, value);
  }
  function zeroRankingRows(root) {
    root.querySelectorAll('.toplike-row').forEach(row => {
      const name = row.querySelector('strong');
      if (!name || !isDemoName(name.textContent)) return;   // real data already painted — leave it
      reserve(name, 'data-noll-plats', name.textContent);
      setText(name, ZERO_NAME);
      const handle = row.querySelector('small');
      if (handle) reserve(handle, 'data-noll-plats', handle.textContent);
      setText(handle, '');
      const value = row.querySelector('em');
      if (value && /\d/.test(value.textContent || '')) {
        const sista = value.lastChild;
        reserve(value, 'data-noll-plats', (sista && sista.nodeType === 3 ? sista.nodeValue : value.textContent).trim());
      }
      zeroValue(value);
    });
  }

  // Per widget container, not per element: an earlier version zeroed every <em> with a digit in
  // the document, which also wiped real values that had already been painted. A widget is only
  // zeroed when its own name element still holds the shipped placeholder.
  const SINGLE_WIDGETS = [
    { box: '.vyra-topgift', name: 'strong', values: ['em'] },
    { box: '.vyra-streak', name: '.streak-copy strong, .sframe-row strong', values: ['.streak-score b', '.sframe-row b'] },
    { box: '.battle-mvp', name: 'h2, .mvpf-row strong', values: ['.mvp-copy strong', '.mvpf-row b'] },
    { box: '.topgift-framed', name: '.tgf-plate strong', values: ['.tgf-plate em'] },
  ];
  // Fan Level Up, Gifter Level Up and the Follower alert are deliberately absent. Earlier entries
  // named .vyra-fanlevel/.vyra-gifterlevel/.vyra-followalert, which exist nowhere in the codebase —
  // the real classes are .fan-level-up/.gifter-level-up/.follower-spotlight. Correcting them would
  // still be wasted work: all three sit at opacity:0;visibility:hidden until an event triggers them,
  // so their 'HeartRiser'/'ThunderGifter'/'Aurora Vale' placeholders are never on screen at rest,
  // and by the time one IS on screen it is showing a real viewer.

  function zeroSingleValueWidgets(root) {
    SINGLE_WIDGETS.forEach(({ box, name, values }) => {
      root.querySelectorAll(box).forEach(widget => {
        const nameEl = widget.querySelector(name);
        if (!nameEl || !isDemoName(nameEl.textContent)) return;  // real data — hands off
        setText(nameEl, ZERO_NAME);
        values.forEach(sel => widget.querySelectorAll(sel).forEach(zeroValue));
      });
    });
  }

  // Goals, Gift Campaign and the video-widget text layers are NOT handled here. Their placeholders
  // come from a `??`/`||` fallback inside media.js's own renderers, so patching the DOM could not
  // hold: this file disconnects on the first real event, and the next render() — a gift landing in
  // campaign slot 1, say — repaints every other slot back to its demo value mid-stream. media.js
  // suppresses those fallbacks in overlay mode instead (see VYRA_OVERLAY / ph / phv / phn there),
  // which cannot come back. What this file still owns is the demo data that lives in the DOM or in
  // state.widgets rather than in a render-time fallback, and so has no equivalent cure.

  // This used to carry a `live` flag that stopped all zeroing after the first event, and the
  // listener at the bottom disconnected the observer outright. Both were wrong for the same
  // reason: the bridge emits a `viewer` event within seconds of connecting — 125 of 159 of them
  // carry no username at all — so zeroing died before a single like or gift had been counted. The
  // next render() then painted the shipped demo rows straight back, and nothing was left watching.
  // That is why a live broadcast showed Alex 98.7K / Mia 82.4K / Leo 71.1K to a real audience.
  //
  // The observer now runs for the whole broadcast. It is safe to leave running because zeroing is
  // gated on isDemoName(): a row holding real data is never touched (see zeroRankingRows and
  // zeroSingleValueWidgets below). `writing` remains, to ignore the mutations we cause ourselves.
  //
  // A mutation that arrives while `writing` is set is DEFERRED, never dropped (2026-09-27). The
  // window lasts until the setTimeout below, and a render() landing inside it used to be thrown
  // away with our own echoes: nothing else mutated, so 'TestAlpha' / 1500 stayed on the OBS
  // overlay until something unrelated repainted. One re-run after the window is enough, and it
  // cannot spin: zeroing only writes where a demo value is still present, so the re-run over
  // our own echoes writes nothing and schedules nothing.
  let writing = false, missed = false;

  function zeroAll() {
    if (writing) { missed = true; return; }
    writing = true;                       // second guard: ignore the mutations we cause ourselves
    try {
      zeroRankingRows(document);
      zeroSingleValueWidgets(document);
    } catch (err) {
      console.warn('[vyra] live-zero-state:', err.message);
    } finally {
      // Let the observer drain the mutations we just made, then catch up on anything that came in.
      setTimeout(() => { writing = false; if (missed) { missed = false; zeroAll(); } }, 0);
    }
  }

  // Re-apply on every render: media.js rebuilds widget HTML from scratch on each render() call,
  // which would otherwise paint the demo values straight back in.
  const observer = new MutationObserver(zeroAll);
  observer.observe(document.body, { childList: true, subtree: true });
  zeroAll();
  addEventListener('DOMContentLoaded', zeroAll);

  // Deliberately no 'vyra-live-event' listener and no observer.disconnect(). Real data is protected
  // by isDemoName(), not by switching this file off — and switching it off is precisely what let
  // the demo rows return mid-broadcast.
})();
