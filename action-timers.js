// Timer trigger — TikFinity's own wording: "You can execute your actions in adjustable time
// intervals. The timer starts as soon as you are live." VYRA's Actions & Events had every
// TikTok-event-driven trigger already, but nothing that fires on a schedule independent of any
// event — this fills that specific gap without touching anything event-driven.
(() => {
  const KEY = 'vyra-action-event-v2';
  // SAMMA NORMALISERING SOM action-event.js read(). Forvalet i `||` galler bara nar NYCKELN
  // saknas — ett tillstand som finns men saknar `actions` slapp forbi och fallde vyn med
  // "Cannot read properties of undefined". Formen garanteras har i stallet for att gissas
  // vid varje lasning.
  const getState = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { o = {} } return { ...o, actions: Array.isArray(o.actions) ? o.actions : [], events: Array.isArray(o.events) ? o.events : [], timers: Array.isArray(o.timers) ? o.timers : [] } };
  const setState = state => window.VyraSessionState.writeActive(KEY, JSON.stringify(state));

  // Tracked from the first real "connected" status this page sees, not from page load — so a
  // timer created mid-stream doesn't immediately fire on its next 10s tick, and a timer left
  // enabled between streams doesn't fire while offline.
  let liveSince = null;
  addEventListener('vyra-server-status', e => { if (e.detail?.connection?.connected && !liveSince) liveSince = Date.now(); });
  addEventListener('vyra-server-offline', () => { liveSince = null; });

  const PAUS_EFTER_BATTLE = 30000; // vinnaren firas: timern ska inte köra rakt in i det

  function tick() {
    if (!liveSince) return;
    const state = getState();
    const timers = state.timers || [];
    if (!timers.length) return;
    const now = Date.now();
    let changed = false;
    timers.forEach(t => {
      if (!t.enabled) return;
      const intervalMs = Math.max(1, Number(t.intervalMinutes) || 10) * 60000;
      const last = t.lastRun || liveSince;
      // VILA UNDER BATTLE (2026-12-23), valt per timer. `lastRun` rörs inte: timern kör strax efter
      // matchen i stället för att hoppa över ett helt varv.
      if (t.pausaVidBattle && window.VyraActionBattle?.pagar?.(PAUS_EFTER_BATTLE)) return;
      if (now - last >= intervalMs) {
        t.lastRun = now;
        changed = true;
        const action = (state.actions || []).find(a => a.id === t.actionId);
        if (action && window.VyraActionEvent) window.VyraActionEvent.runAction(action, { username: 'Timer' });
      }
    });
    if (changed) setState(state);
  }
  setInterval(tick, 10000);
  window.VyraActionTimers = { tick };

  // Lokal kopia av ikonerna i action-event.js (filerna delar inte scope). Samma färgkodade
  // cirklar som raderna där: röd papperskorg för Ta bort, neutralt kryss för Stäng.
  const svgIkon = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
  const IKON = {
    radera: svgIkon('<path d="M4 6.5h16M9.5 6.5V4.5h5v2M6 6.5l1 13a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5l1-13M10 11v6M14 11v6"/>'),
    stang: svgIkon('<path d="M6 6l12 12M18 6L6 18"/>')
  };

  function renderTimers() {
    const anchor = document.querySelector('[data-ae-advanced-body]') || document.querySelector('.ae-scenes-overview') || document.querySelector('.ae-steps');
    if (!anchor || document.querySelector('.ae-timers-overview')) return;
    const state = getState();
    const section = document.createElement('section');
    section.className = 'ae-timers-overview card';
    const rows = (state.timers || []).map(t => {
      // `(state.timers || [])` står på raden ovanför, men den här lästes oskyddat. Ett tillstånd
      // med timers men utan `actions` fällde HELA Automatik-vyn med "Cannot read properties of
      // undefined (reading 'length')" — uppmätt 2026-09-16. Guarden kostar ingenting.
      const action = (state.actions || []).find(a => a.id === t.actionId);
      return `<article class="${t.enabled ? '' : 'off'}"><i>⏱</i><span><b>Var ${t.intervalMinutes} min</b><small>→ ${action ? action.name : 'Ingen Action vald'}</small></span><button data-battle-timer="${t.id}" aria-pressed="${!!t.pausaVidBattle}">${t.pausaVidBattle ? 'Vilar under battle' : 'Kör under battle'}</button><button data-toggle-timer="${t.id}">${t.enabled ? 'Aktiv' : 'Pausad'}</button><button type="button" class="ae-ik ae-ik--radera" data-delete-timer="${t.id}" title="Ta bort timer" aria-label="Ta bort timer">${IKON.radera}</button></article>`;
    }).join('');
    section.innerHTML = `<header><h3>Timer</h3><span>${(state.timers || []).length} timers</span></header><p class="ae-timer-hint">Kör en Action med jämna mellanrum medan du är live. Timern börjar räkna när TikTok-anslutningen blir aktiv.</p><button id="newAeTimer" class="primary">＋ Ny Timer</button><div class="ae-list">${rows || '<p data-tom="automatik-timers">Inga timers ännu. Skapa en som kör en Action på schema.</p>'}</div>`;
    if (anchor.matches('[data-ae-advanced-body]')) anchor.append(section);
    else anchor.after(section); // äldre testskal
    wireTimers();
  }

  function rerender() { document.querySelector('.ae-timers-overview')?.remove(); renderTimers(); }

  function wireTimers() {
    document.querySelector('#newAeTimer').onclick = () => {
      const state = getState();
      if (!(state.actions || []).length) { window.toast?.('Skapa en Action först'); return; }
      const modal = document.querySelector('#aeModal');
      modal.innerHTML = `<div class="ae-modal"><div><header><h3>Ny Timer</h3><button type="button" class="ae-ik ae-ik--stang" data-close-ae title="Stäng" aria-label="Stäng">${IKON.stang}</button></header><label>Intervall (minuter)<input id="aeTimerInterval" type="number" min="1" max="600" value="10"></label><label>Kör denna Action<select id="aeTimerActionId">${(state.actions || []).map(a => `<option value="${a.id}">${a.name}</option>`).join('')}</select></label><label class="ae-check"><input id="aeTimerBattle" type="checkbox"> Vila under battle</label><footer><button data-close-ae>Avbryt</button><button id="saveAeTimer" class="primary">Spara Timer</button></footer></div></div>`;
      modal.querySelectorAll('[data-close-ae]').forEach(x => x.onclick = () => { modal.innerHTML = '' });
      modal.querySelector('#saveAeTimer').onclick = () => {
        const s = getState();
        s.timers = s.timers || [];
        s.timers.push({ id: 't' + Date.now(), enabled: true, intervalMinutes: +modal.querySelector('#aeTimerInterval').value, actionId: modal.querySelector('#aeTimerActionId').value, pausaVidBattle: modal.querySelector('#aeTimerBattle').checked });
        setState(s);
        modal.innerHTML = '';
        rerender();
        window.toast?.('Timer sparad');
      };
    };
    document.querySelectorAll('[data-toggle-timer]').forEach(b => b.onclick = () => {
      const s = getState();
      const t = (s.timers || []).find(x => x.id === b.dataset.toggleTimer);
      if (t) t.enabled = !t.enabled;
      setState(s); rerender();
    });
    document.querySelectorAll('[data-battle-timer]').forEach(b => b.onclick = () => {
      const s = getState();
      const t = (s.timers || []).find(x => x.id === b.dataset.battleTimer);
      if (t) t.pausaVidBattle = !t.pausaVidBattle;
      setState(s); rerender();
    });
    document.querySelectorAll('[data-delete-timer]').forEach(b => b.onclick = () => {
      const s = getState();
      s.timers = (s.timers || []).filter(x => x.id !== b.dataset.deleteTimer);
      setState(s); rerender();
    });
  }

  // See action-scenes.js for why this registration exists — action-event.js's persist()/
  // renderPage() rebuilds #view.innerHTML on every save/delete/toggle, not just on nav-tab click,
  // which would otherwise silently drop this panel until the user navigates away and back.
  (window.VyraActionsExtras = window.VyraActionsExtras || []).push(renderTimers);

  document.addEventListener('click', event => {
    if (event.target.closest('[data-extra="actions"]')) setTimeout(renderTimers, 150);
  }, true);
})();
