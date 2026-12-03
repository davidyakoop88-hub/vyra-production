(function () {
  'use strict';
  // EN ORDNING FÖR INSTÄLLNINGAR (2026-12-03).
  //
  // GRANSKNINGEN SÅG TRE SAKER: två export/import-rader, en ordning som inte följde något, och en
  // ensam Spara-knapp mitt i sidan.
  //
  // ORDNINGEN. Sju filer lägger var sin rad i .settings-page (state-backup.js, auth-security.js,
  // vyra-desktop.js, billing via studio.js …), flera av dem efter ett nätanrop. Raden hamnade där den
  // råkade hamna: uppmätt 2026-12-03 låg backupraden före "Flytta studion" på dator och efter den på
  // telefon, och Logga ut stod mellan Abonnemang och Tvåstegsverifiering. Samma lösning som
  // vyra-panelordning.js: sortera från ett ställe EFTER att raderna kommit, i stället för att lära
  // sju filer om varandra. Raderna flyttas i DOM:en, inte med CSS order, så att Tab går i samma
  // ordning som ögat.
  //
  // GRUPPERNA följer sidomenyns form (små rubriker över det som hör ihop):
  //   Kontoinställningar  namn, TikTok, abonnemang
  //   Studion             export/import eller backup, VYRA Desktop
  //   Säkerhet            tvåstegsverifiering, enheter, historik, logga ut
  //   Dina uppgifter      export av personuppgifter, radera konto
  // Okända rader (en framtida fil) läggs sist, före ingenting, så de syns utan att listan rörs.
  //
  // SPARA. Knappen sparar bara Visningsnamn (studio.js: state.user = #dn.value; save()). Allt annat
  // i vyn sparas när man klickar i sin egen rad. Därför står knappen nu i namnraden och heter
  // "Spara namn", och Enter i fältet gör samma sak.
  //
  // Inloggning och konto ändras inte: raderna från auth-security.js flyttas, men deras innehåll och
  // beteende rörs inte. Ritar ingenting i overlay-läget.
  if (new URLSearchParams(location.search).has('overlay')) return;
  if (typeof bind !== 'function') return;

  const GRUPPER = [
    ['studion', 'Studion'],
    ['sakerhet', 'Säkerhet'],
    ['uppgifter', 'Dina uppgifter'],
  ];

  // [matchning, vikt, grupp]. Lägst vikt överst. Rubrikerna väger gruppens första vikt − 1.
  const RADER = [
    [e => e.tagName === 'H2', 0, null],
    [e => e.classList.contains('installningar-namnrad'), 1, null],
    [e => e.classList.contains('settings-status'), 2, null],
    [e => e.matches('.vb-settings[data-sektion="abonnemang"]'), 3, null],
    [e => e.matches('.vb-settings[data-sektion="backup"]'), 11, 'studion'],
    [e => e.classList.contains('desktop-nedladdning'), 12, 'studion'],
    [e => e.classList.contains('mfa-settings'), 21, 'sakerhet'],
    [e => e.classList.contains('session-settings'), 22, 'sakerhet'],
    [e => e.classList.contains('security-events'), 23, 'sakerhet'],
    [e => e.classList.contains('logout-settings'), 24, 'sakerhet'],
    [e => e.classList.contains('privacy-settings'), 31, 'uppgifter'],
  ];
  const RUBRIKVIKT = { studion: 10, sakerhet: 20, uppgifter: 30 };
  const OKAND = 90;

  function vikt(e) {
    const g = e.dataset && e.dataset.installningarGrupp;
    if (g && g in RUBRIKVIKT) return RUBRIKVIKT[g];
    for (const [m, v] of RADER) if (m(e)) return v;
    return OKAND;
  }
  function grupp(e) {
    for (const [m, , g] of RADER) if (m(e)) return g;
    return null;
  }

  // Namnfältet och dess knapp på en rad. Idempotent: körs vid varje omritning.
  function namnrad(sida) {
    const knapp = sida.querySelector('#ss'), falt = sida.querySelector('#dn');
    const etikett = falt && falt.closest('label');
    if (!knapp || !etikett || knapp.closest('.installningar-namnrad')) return;
    const rad = document.createElement('div');
    rad.className = 'installningar-namnrad';
    etikett.before(rad);
    rad.append(etikett, knapp);
    knapp.textContent = 'Spara namn';
    knapp.type = 'button';
  }

  function rubriker(sida) {
    for (const [id, text] of GRUPPER) {
      let h = sida.querySelector(`:scope > [data-installningar-grupp="${id}"]`);
      if (!h) {
        h = document.createElement('h3');
        h.className = 'installningar-grupp';
        h.dataset.installningarGrupp = id;
        h.textContent = text;
        sida.append(h);
      }
      // En grupp utan rader (t.ex. Säkerhet innan kontot svarat) visar ingen rubrik.
      const har = [...sida.children].some(e => grupp(e) === id);
      if (h.hidden === har) h.hidden = !har;
    }
  }

  // Flyttar bara det som står fel, så en redan sorterad sida inte rörs (och observern inte
  // väcker sig själv i en slinga).
  function sortera(sida) {
    const barn = [...sida.children];
    const ratt = barn.map((e, i) => [e, vikt(e), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
    if (ratt.every((e, i) => e === barn[i])) return;
    const fokus = document.activeElement;
    ratt.forEach(e => sida.append(e));
    if (fokus && fokus !== document.activeElement && sida.contains(fokus)) fokus.focus();
  }

  let ordnar = false;
  function ordna() {
    if (ordnar || typeof view === 'undefined' || view !== 'settings') return;
    const sida = document.querySelector('#view .settings-page');
    if (!sida) return;
    ordnar = true;
    try {
      namnrad(sida);
      rubriker(sida);
      sortera(sida);
    } finally { ordnar = false }
  }

  const forraBind = bind;
  // eslint-disable-next-line no-global-assign
  bind = function () {
    forraBind.apply(this, arguments);
    if (typeof view === 'undefined' || view !== 'settings') return;
    ordna();
    // Backupraden ritades bara efter ett klick i sidomenyn. Via guiden eller go('settings')
    // saknades den, och därmed vyns enda export/import. Funktionen är idempotent.
    try { window.VyraBackup && window.VyraBackup.injectSettings() } catch (_) { /* raden är inte vår */ }
    const falt = document.querySelector('#view .settings-page #dn');
    if (falt && !falt.dataset.sparaMedEnter) {
      falt.dataset.sparaMedEnter = '1';
      falt.addEventListener('keydown', e => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const knapp = document.querySelector('#view .settings-page #ss');
        if (knapp) knapp.click();
      });
    }
  };

  // Raderna kommer efter nätanrop. En observer på #view sorterar när de landar; i alla andra vyer
  // returnerar den på första raden.
  function bevaka() {
    const rot = document.getElementById('view');
    if (!rot) return;
    new MutationObserver(() => ordna()).observe(rot, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bevaka);
  else bevaka();

  if (typeof view !== 'undefined' && view === 'settings') bind();
  window.VyraInstallningar = { ordna };
})();
