(function (root) {
  'use strict';

  function nameOf(user) {
    return user?.displayName || user?.display_name || user?.email || 'VYRA-konto';
  }

  async function update(detail) {
    const user = detail?.user;
    const workspace = detail?.workspaces?.[0];
    if (!user) return;

    const name = nameOf(user);
    const nameElement = document.querySelector('#userName');
    const planElement = document.querySelector('#accountPlan');
    if (nameElement) nameElement.textContent = name;

    if (typeof state === 'object' && state) {
      state.user = name;
      if (typeof save === 'function') save();
      if (typeof view !== 'undefined' && view === 'home' && typeof render === 'function') render();
    }

    if (!planElement) return;
    if (user.isPlatformAdmin) {
      planElement.textContent = 'Administratör · full åtkomst';
      return;
    }
    if (!workspace) {
      planElement.textContent = 'Konto aktivt';
      return;
    }

    try {
      const billing = await root.VyraAuth.api(`/api/workspaces/${workspace.id}/billing`);
      planElement.textContent = billing.plan === 'premium'
        ? billing.subscription?.status === 'trialing'
          ? 'Premium · provperiod'
          : 'Premium · aktiv'
        : 'Premium krävs';
    } catch {
      planElement.textContent = 'Konto aktivt';
    }
  }

  root.addEventListener('vyra-auth-ready', event => update(event.detail));

  // "GOD KVÄLL, UNDEFINED" FÖR VARJE NYTT KONTO (kundgenomgången 2026-12-09). update() ovan sätter
  // state.user när inloggningen är klar — men det sker före molnprojektionen, och ett nytt kontos
  // första molnlayout bar bara {widgets: []}. Projektionen ersatte state, och namnet blev undefined:
  // på Översikt, i rundeln och i Inställningars namnfält (ett tryck på Spara gav kontot namnet
  // "undefined"). När en projektion är klar fylls namnet i igen — bara om det saknas eller är
  // studions platshållare, så att ett namn kunden själv valt aldrig skrivs över.
  const PLATSHALLARE = ['', 'undefined', 'null', 'Streamer', 'Konto', 'VYRA-konto'];
  root.addEventListener('vyra-session-state', event => {
    const mode = event.detail && event.detail.mode;
    if (mode !== 'studio-committed' && mode !== 'local-committed') return;
    if (typeof state !== 'object' || !state) return;
    if (!PLATSHALLARE.includes(String(state.user == null ? '' : state.user).trim())) return;
    const detail = root.VyraAuth?.lastDetail?.();
    if (detail && detail.user) update(detail);
  });
  setTimeout(() => update(root.VyraAuth?.lastDetail?.()), 500);
})(window);
