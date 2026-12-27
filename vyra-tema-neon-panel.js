(function () {
  'use strict';
  // TEMANA GREKISK NEON OCH KUNGLIGT BLÅ — panelposterna och testadaptern (ritningen: vyra-tema-neon.js, fontänen: vyra-tema-fontan.js).
  // Laddas TIDIGT, före vyra-panelordning.js, som läser registret. De vanliga posterna svarar null för en widget
  // med vyraTema, så de här gäller ensamma. Färger och typsnitt saknas med flit: temat är gjort för att hänga ihop.
  const R = window.VyraPanelregister;
  if (!R || typeof R.definiera !== 'function') return;

  const TEMAN = { grekisk: 'Tema · Grekisk neon', kung: 'Tema · Kungligt blå' };
  const tema = w => (w && Object.hasOwn(TEMAN, w.vyraTema || '') ? w.vyraTema : null);
  const modell = w => (tema(w) ? 'tema:' + tema(w) : null);
  const cykel = w => !!(w && w.rankingCycle);
  const live = etikett => ({ sektion: 2, kalla: 'live', typ: 'text', etikett });
  const position = { sektion: 3, typ: 'std-position', utan: ['hojd', 'las'] };
  const aterstall = { sektion: 7, typ: 'std-aterstall' };

  function post(typ, del, rubrik, test, kontroller, mer) {
    R.definiera(Object.assign({
      typ, modell, galler: Object.keys(TEMAN).map(t => 'tema:' + t), rubrik: () => rubrik, marke: w => TEMAN[tema(w)] || '', katalognyckel: w => 'catalog:tema:' + tema(w) + ':' + del, test,
      utanText: true, arv: [], kontroller: [...kontroller, position, aterstall], utseendeFalt: ['opacity']
    }, mer));
  }

  post('templateTopLike', 'topplista', 'Topplista', 'ranking', [
    { sektion: 2, typ: 'kryss', falt: 'rankingCycle', etikett: 'Växla mellan listor', legacyId: '#rankingCycle' },
    { sektion: 2, typ: 'kryss', falt: 'cycleLikes', etikett: 'Lista: hjärtan', legacyId: '#cycleLikes', om: cykel },
    { sektion: 2, typ: 'kryss', falt: 'cycleCoins', etikett: 'Lista: mynt', legacyId: '#cycleCoins', om: cykel },
    { sektion: 2, typ: 'kryss', falt: 'cyclePoints', etikett: 'Lista: poäng', legacyId: '#cyclePoints', om: cykel },
    { sektion: 2, typ: 'tal', falt: 'cycleSeconds', etikett: 'Tid per lista (sekunder)', legacyId: '#cycleSeconds', om: cykel },
    { sektion: 2, typ: 'tal', falt: 'likeCount', etikett: 'Antal personer', enhet: 'st', legacyId: '#likeCount' },
    { sektion: 2, typ: 'kryss', falt: 'showDataName', etikett: 'Visa namn', legacyId: '#likeShowName' },
    { sektion: 2, typ: 'kryss', falt: 'showProfile', etikett: 'Visa profilbilder', legacyId: '#likeShowAvatar' },
    { sektion: 2, typ: 'kryss', falt: 'showRank', etikett: 'Visa placeringar', legacyId: '#rkVisaPlats' },
    { sektion: 2, typ: 'kryss', falt: 'showDataValue', etikett: 'Visa värden', legacyId: '#likeShowValue' },
    { sektion: 2, typ: 'val', falt: 'dateRange', etikett: 'Period', legacyId: '#wsDateRange' },
    live('Listan kommer från TikTok: namn, profilbild och hjärtan för dem som gett mest.')
  ], { ersatter: ['.ws-tabs', '#tcAvatar', '#tpAvatar', '.pro-frame-picker'] });

  post('templateTopGift', 'toppgava', 'Toppgåva', 'topgift', [
    live('Hämtas från sändningen: namn, profilbild, gåva och värde för den största gåvan hittills.')
  ], { ersatter: ['#pfTestTopGift', '#pfTopGiftProfile', '#pfTopGiftGift', '#vyraTomWidget'] });

  post('templateTopStreak', 'streak', 'Toppcombo', 'topstreak', [
    live('Hämtas från sändningen: namn, profilbild, gåva och antal för den största combon hittills.')
  ], { ersatter: ['#approvedStreakProfile', '#approvedStreakGift'] });

  post('templateBattleMvp', 'mvp', 'Matchens MVP', 'mvp', [
    live('Hämtas från TikTok när en match avgörs: MVP:ns namn och profilbild. I lagmatcher kan MVP:n vara en medvärds tittare.'),
    { sektion: 6, typ: 'tal', falt: 'mvpDuration', etikett: 'Visningstid', enhet: 's', legacyId: '#mvpDuration' }
  ], { ersatter: ['#testBattleMvp', '#mvpProfile'] });

  post('templateLikeFountain', 'fontan', 'Hjärtfontän', 'temafontan', [
    live('Hämtas från sändningen: hjärtan och tittarnas profilbilder. Hjärtan stiger längst ned när tittarna tappar.')
  ]);

  post('templateGiftFireworks', 'fyrverkeri', 'Gåvofyrverkeri', 'raketerfyr', [
    { sektion: 2, typ: 'tal', falt: 'fwMin', etikett: 'Minsta gåva (mynt)', legacyId: '#fwMin' },
    { sektion: 2, typ: 'kryss', falt: 'fwExcludeAnon', etikett: 'Exkludera anonyma tittare', legacyId: '#fwExcludeAnon' },
    // Samma ljudreglage som de andra fyrverkerierna (vyra-fyrverkeri-panel.js). De saknades här, så ljudet gick inte att sänka.
    { sektion: 6, typ: 'kryss', falt: 'fwSound', etikett: 'Ljud', legacyId: '#fwSound' },
    { sektion: 6, typ: 'tal', falt: 'fwVolumeUpp', etikett: 'Vissling', legacyId: '#fwVolumeUpp', beror: { falt: 'fwSound', villkor: v => v !== false, text: 'Aktiv när Ljud är på.' } },
    { sektion: 6, typ: 'tal', falt: 'fwVolumeSmall', etikett: 'Explosion', legacyId: '#fwVolumeSmall', beror: { falt: 'fwSound', villkor: v => v !== false, text: 'Aktiv när Ljud är på.' } },
    live('Hämtas från sändningen: gåvan, avsändarens profilbild och namn och antalet i serien. Antalet avgör hur många raketer som skjuts, högst 100.')
  ], { ersatter: ['#testFw', '.fw-combo-control', '#fwCombo'] });

  const E = window.VyraExempeldata, T = window.VyraTestspel;
  if (E && typeof E.definiera === 'function' && !(E.har && E.har('temafontan'))) E.definiera('temafontan', () => ({ paket: [8, 8, 8, 8] }));
  if (!T || typeof T.registrera !== 'function' || (T.harAdapter && T.harAdapter('temafontan'))) return;
  const STEG = 900;
  T.registrera('temafontan', {
    spela(nod, k, ex, ctl) {
      const F = window.VyraTemaFontan;
      if (!F || !F.spelaPa(nod, k)) throw new Error('klonen saknar fontänens duk');
      try { ctl.signal.addEventListener('abort', () => F.glom(k.id), { once: true }); } catch (_) {}
      const paket = ex.paket || [8, 8, 8, 8], slag = i => F.tappa(k, paket[i], { profileImage: ex.bild(ex.profil) });
      paket.forEach((_, i) => { if (i) ctl.setTimeout(() => slag(i), i * STEG); else slag(0); });
      const total = Math.max((paket.length - 1) * STEG, paket.reduce((a, b) => a + b, 0) * 130) + F.stigMs();
      return { entre: 500, visning: total - 1500, utgang: 1000 };
    },
    stoppa(nod, k) { if (window.VyraTemaFontan) window.VyraTemaFontan.glom(k.id); }
  });
})();
