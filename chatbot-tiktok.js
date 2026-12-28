// RUTAN "SKRIV I TIKTOK-CHATTEN" PÅ SIDAN CHATBOT (David 2026-12-25, godkänd bild). Den styr chattboten i
// skrivbordsappen (electron-app/chattbot.js). På hemsidan och i äldre appar finns ingen chattbot, och då visas
// rutan inte alls: den hade bara varit knappar som inget gör.
(() => {
  if (window.VyraChattbot || new URLSearchParams(location.search).has('overlay')) return;
  const LOKAL = ['127.0.0.1', 'localhost'].includes(location.hostname);
  const t = s => (window.VyraLang?.t ? window.VyraLang.t(s) : s);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  let s = null, laser = false, timer = null;
  let slaPa = false;   // appar före 1.2.16 loggar bara in: då slår rutan på boten när kontot kommit
  async function anrop(vag = '', kropp) {
    const r = await fetch('/api/chattbot' + vag, kropp === undefined ? { cache: 'no-store' }
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(kropp) });
    const d = r.ok ? await r.json() : null;
    return d && d.ok && typeof d.pa === 'boolean' ? d : null;
  }
  const knapp = (id, pa, namn, av) => `<button type="button" class="cbt-knapp" role="switch" id="${id}" aria-checked="${pa}" aria-label="${esc(namn)}"${av ? ' disabled' : ''}></button>`;
  const STOPP = {
    robotkontroll: 'Stoppad. TikTok vill kontrollera att du är en människa. Öppna TikTok, gör kontrollen och slå på igen.',
    'syns-inte': 'Stoppad. TikTok visade inte de senaste meddelandena. Vänta en stund och slå på igen.',
    utloggad: 'Stoppad. TikTok har loggat ut dig. Logga in igen.',
  };
  function lagesrad() {
    if (s.stopp) return `<small class="cbt-fel">${esc(STOPP[s.stopp] || STOPP['syns-inte'])}</small>`;
    if (!s.pa) return '<small>Avstängd. Inget skrivs i chatten.</small>';
    if (s.lage === 'vantar') return '<small>Öppnar din chatt…</small>';
    return s.aktiv ? '<small class="cbt-ok">På. VYRA skriver från ditt konto.</small>' : '<small>På. Börjar skriva när du är live.</small>';
  }
  // Raderna i den ordning boten skriver dem. [fält, rubrik, förklaring, etikett för textrutan]
  const RADER = [
    ['valkommen', 'Välkomna alla som kommer in', 'En gång per person och live. Kommer flera samtidigt får de samma hälsning.', 'Välkomsttext', 'cbtVal'],
    ['tack', 'Tacka för gåvor', 'Flera gåvor från samma person blir ett tack', 'Tacktext', 'cbtTack'],
    ['niva', 'Gratulera till ny nivå', 'När någon går upp en nivå i din fanklubb', 'Text för ny nivå', 'cbtNiva'],
    ['folj', 'Tacka nya följare', 'En gång per person och live', 'Text för ny följare', 'cbtFolj'],
    ['pren', 'Välkomna nya prenumeranter', 'En gång per person och live', 'Text för ny prenumerant', 'cbtPren'],
    ['vinst', 'Skriv MVP när ni vinner en match', 'De tre som gav mest i ditt lag. Inget skrivs om ni förlorar.', 'Text för vunnen match', 'cbtVinst'],
  ].map(r => [...r, r[0] + 'Text']);
  const rad = ([f, namn, om, etikett, id, text]) => typeof s[f] !== 'boolean' ? '' : `<div class="cbt-rad"><div class="cbt-text"><b>${namn}</b><small>${om}</small><input id="${id}Text" maxlength="60" aria-label="${etikett}" value="${esc(s[text])}"></div>${knapp(id, s[f], namn)}</div>`;
  function html() {
    const inne = !!s.konto;
    return `<div class="cbt-rad"><div class="cbt-text"><b>Skriv i TikTok-chatten</b>${lagesrad()}</div>${knapp('cbtPa', s.pa && !s.stopp, 'Skriv i TikTok-chatten', !inne)}</div>`
      + `<div class="cbt-rad"><div class="cbt-text">${inne ? `<b><span>Skriver som</span> <span data-sprak-orort>@${esc(s.konto)}</span></b><small>Du loggar in en gång</small>` : '<b>Ditt TikTok-konto</b><small>Logga in med kontot du är live med. VYRA ser aldrig ditt lösenord.</small>'}</div>`
      + (s.loggarIn ? '<span class="cbt-vantar">Väntar på inloggningen…</span>' : inne ? '<button type="button" id="cbtUt">Logga ut</button>' : '<button type="button" class="primary" id="cbtIn">Logga in och slå på</button>') + '</div>'
      + RADER.map(rad).join('')
      + `<div class="cbt-rad"><div class="cbt-text"><b>Senast skrivet</b><small>${s.sist ? `<span data-sprak-orort>${esc(s.sist.text)}</span> ${s.sist.framme ? '<span class="cbt-ok">Kom fram</span>' : '<span class="cbt-fel">Syntes inte</span>'}` : 'Inget än'}</small></div></div>`;
  }
  function rita() {
    const k = document.querySelector('#cbtRuta'); if (!k) return;
    k.hidden = !s; if (!s) return;
    // En text som skrivs just nu får inte bytas ut under fingrarna.
    if (k.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    const h = html(); if (k.__h === h) return;
    const fokus = k.contains(document.activeElement) ? document.activeElement.id : '';
    k.__h = h; k.innerHTML = h;
    const av = (id, fn) => { const e = k.querySelector('#' + id); if (e) e.onclick = async () => { e.disabled = true; await fn().catch(() => {}); e.disabled = false; }; };
    const stall = v => anrop('', { ...v, sprak: sprak() }).then(d => { if (d) s = d; else window.toast?.(t('Kunde inte spara')); rita(); });
    av('cbtPa', () => stall({ pa: !(s.pa && !s.stopp) })); for (const [f, , , , id] of RADER) av(id, () => stall({ [f]: !s[f] }));
    av('cbtIn', () => anrop('/logga-in', {}).then(d => { if (d) { s = d; slaPa = true; } rita(); })); av('cbtUt', () => anrop('/logga-ut', {}).then(d => { if (d) s = d; rita(); }));
    for (const [, , , , id, falt] of RADER) {
      const e = k.querySelector(`#${id}Text`); if (!e) continue;
      e.onchange = () => { if (!/\{(namn|name)\}/i.test(e.value)) { window.toast?.(t('Texten måste innehålla {namn}')); e.value = s[falt]; return; } k.__h = ''; e.blur(); stall({ [falt]: e.value }); };
    }
    if (fokus) k.querySelector('#' + fokus)?.focus();
  }
  const sprak = () => window.VyraLang?.current?.() || 'sv';
  let bettOm = '';   // en äldre app kan inte alla språk: be en gång, inte varannan sekund
  async function las() {
    if (!document.querySelector('#cbtRuta')) { clearInterval(timer); timer = null; return; }
    if (!LOKAL || laser) return;
    laser = true; try { s = await anrop(); if (s && s.sprak !== sprak() && bettOm !== sprak()) { bettOm = sprak(); s = await anrop('', { sprak: bettOm }); }
      if (slaPa && s && !s.loggarIn) { slaPa = false; if (s.konto && !s.pa) s = await anrop('', { pa: true }); } } catch { s = null; } laser = false; rita();
    if (!s) { clearInterval(timer); timer = null; }
  }
  // Sidan ritas om av extras.js. Rutan läggs överst varje gång kommandolistan syns utan den.
  function montera() {
    const lista = document.querySelector('#view #saveCmd')?.closest('article');
    if (!lista || document.querySelector('#cbtRuta')) return;
    const k = document.createElement('article'); k.className = 'card'; k.id = 'cbtRuta'; k.hidden = true; lista.before(k);
    rita(); las(); if (LOKAL && !timer) timer = setInterval(las, 2000);
  }
  new MutationObserver(montera).observe(document.documentElement, { childList: true, subtree: true });
  window.VyraChattbot = Object.freeze({ las });
  montera();
})();
