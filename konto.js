// konto.js — kontosidan på hemsidan. Studion ligger i appen (studio-i-appen.js); här sköter kunden
// abonnemang, konto och support, och hittar till appen.
//
// Rutorna är SAMMA som i studion: billing-client.js, auth-security.js och support-client.js. De behöver
// tre saker som studion annars ger dem — toast(), arbetsytan (VyraCloudSync.current) och en
// .settings-page att fylla. Inget annat av studion laddas här.
(function (root) {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  let detalj = null, toastTimer = 0;

  root.toast = text => {
    const t = $('.toast'); if (!t) return;
    t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
  };
  root.VyraCloudSync = { current: () => ({ workspace: detalj && detalj.workspaces && detalj.workspaces[0] }) };

  const arWindows = () => /Windows NT/.test(navigator.userAgent);
  const visaLage = lage => $$('[data-konto-lage]').forEach(el => { el.hidden = el.dataset.kontoLage !== lage });

  // Samma regel som entitlement-gate.js: plan premium och ett levande abonnemang.
  function planText(b) {
    const s = b.subscription || {};
    if (b.plan !== 'premium' || !['active', 'trialing', 'past_due'].includes(s.status)) return null;
    if (s.status === 'past_due') return 'Betalningen behöver uppdateras.';
    if (s.cancel_at_period_end) return 'Premium · uppsagt';
    return s.status === 'trialing' ? 'Premium · gratis provperiod' : 'Premium · aktiv';
  }
  async function hamtaPlan() {
    const w = detalj && detalj.workspaces && detalj.workspaces[0], ut = $('[data-konto-plan]');
    const admin = !!(detalj && detalj.user && detalj.user.isPlatformAdmin);
    const oppet = () => visaLage(arWindows() ? 'windows' : 'annan');
    if (admin) { ut.textContent = 'Administratör · full åtkomst'; oppet(); return }
    // Går planen inte att läsa visas vägen till appen: en betalande kund ska inte mötas av en säljruta.
    if (!w) { ut.textContent = 'Konto aktivt'; oppet(); return }
    try {
      const text = planText(await root.VyraAuth.api(`/api/workspaces/${w.id}/billing`));
      ut.textContent = text || 'Inget aktivt abonnemang';
      if (text) oppet(); else visaLage('ny');
    } catch (_) { ut.textContent = 'Kunde inte hämta just nu'; oppet() }
  }

  // Studio-länkarna i mejl, hos PayPal och hos TikTok landar här med sin fråga kvar.
  function besked() {
    const q = new URLSearchParams(location.search), el = $('[data-konto-besked]');
    const text = q.get('billing') === 'success' ? 'Klart! Nu laddar du ner appen och loggar in med samma konto.'
      : q.get('billing') === 'cancelled' ? 'Betalningen avbröts. Inget har dragits.'
      : q.get('tiktok') === 'klar' ? 'Ditt TikTok-konto är verifierat. Gå tillbaka till VYRA-appen.'
      : q.has('tiktok') ? 'Verifieringen blev inte klar. Försök igen i VYRA-appen.' : '';
    el.textContent = text; el.hidden = !text;
  }

  function hamtaLank() {
    fetch('/api/downloads/windows?meta=1', { cache: 'no-store', headers: { accept: 'application/json' } })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d || typeof d.storeUrl !== 'string' || !/^https:\/\/apps\.microsoft\.com\//.test(d.storeUrl)) return;
        const a = $('[data-konto-hamta]');
        a.href = d.storeUrl; a.rel = 'noopener'; a.textContent = 'Ladda ner från Microsoft Store';
      }).catch(() => {});
  }

  function stangDelar() {
    $$('[data-konto-del]').forEach(d => { d.hidden = true });
    $$('[data-konto-visa]').forEach(k => k.setAttribute('aria-expanded', 'false'));
  }
  document.addEventListener('click', async e => {
    const knapp = e.target.closest('button'); if (!knapp) return;
    if (knapp.hasAttribute('data-konto-betalning')) { root.VyraBilling.open(); return }
    if (knapp.hasAttribute('data-konto-ut')) { root.VyraAuth.logout().catch(() => {}); return }
    if (knapp.hasAttribute('data-konto-mejla')) {
      const svar = $('[data-konto-mejlsvar]'); knapp.disabled = true;
      try { await root.VyraAuth.api('/api/auth/app-lank', { method: 'POST', body: '{}' }); svar.textContent = 'Mejlet är på väg. Öppna det på din dator.' }
      catch (fel) { svar.textContent = fel.message; knapp.disabled = false }
      return;
    }
    const namn = knapp.dataset.kontoVisa; if (!namn) return;
    const del = $(`[data-konto-del="${namn}"]`), oppna = del.hidden;
    stangDelar(); if (!oppna) return;
    // auth-security.js fyller .settings-page när den dyker upp.
    if (namn === 'installningar' && !del.firstChild) {
      const mejl = document.createElement('p'); mejl.className = 'konto-mejl'; mejl.textContent = detalj.user.email || '';
      const byt = document.createElement('button'); byt.type = 'button'; byt.textContent = 'Byt lösenord';
      byt.onclick = async () => {
        byt.disabled = true;
        try { await root.VyraAuth.api('/api/auth/password/request', { method: 'POST', body: JSON.stringify({ email: detalj.user.email }) }); root.toast('Kontrollera din e-post') }
        catch (fel) { root.toast(fel.message); byt.disabled = false }
      };
      mejl.append(byt);
      const sida = document.createElement('div'); sida.className = 'settings-page'; del.append(mejl, sida);
    }
    del.hidden = false; knapp.setAttribute('aria-expanded', 'true');
  });

  root.addEventListener('vyra-auth-ready', e => {
    detalj = e.detail;
    $('[data-konto]').hidden = false; $('[data-konto-ut]').hidden = false;
    $('[data-konto-admin]').hidden = !(detalj.user && detalj.user.isPlatformAdmin);
    besked(); hamtaPlan(); hamtaLank();
  });
  root.addEventListener('vyra-auth-identity-cleared', () => {
    detalj = null; stangDelar();
    $('[data-konto-del="installningar"]').textContent = ''; $('#view').textContent = '';
    $('[data-konto]').hidden = true; $('[data-konto-ut]').hidden = true;
  });
  // Tillbaka från betalrutan: läs planen igen när rutan stängs.
  new MutationObserver(l => {
    if (detalj && l.some(m => [...m.removedNodes].some(n => n.classList && n.classList.contains('billing-modal')))) hamtaPlan();
  }).observe(document.body, { childList: true });
})(window);
