(function () {
  'use strict';
  // DE SISTA GAMLA PANELERNA I PANELRAMEN (granskningen av högerpanelen 2026-12-04).
  //
  // Hjärtan & moln (nio varianter), Boxgame-klockan, Social-alert och VYRA-paketen (Bertil paket,
  // Chattavatar, Energimätaren, Ordjakten, Quiz och Viewer Showcase) hade kvar den äldre panelen:
  // POSITION & STORLEK, PRESET, BAKGRUND på en transparent effekt, en hopfälld TESTA-grupp, grå
  // ostylade knappar, centrerade etiketter och Lager ensamt på halv bredd. Här får de samma sju
  // sektioner som resten av katalogen (vyra-panelram.js):
  //
  //   1 ▶ Testa widget · 2 Innehåll · 3 Storlek och placering · 4 Text · 5 Utseende · 6 Animation
  //   7 Återställ utseende
  //
  // INGEN FUNKTION FÖRSVINNER. Familjernas egna props()/bind() är orörda i sak: de bygger samma
  // kontroller med samma id:n och samma händelser. Varje gammal grupp har fått en innerbehållare med
  // id (t.ex. #hmBlockNar) och ramen flyttar den hela med legacyId, så att listor, knapprader och
  // hjälptexter står ihop som förut. Rubriken som gruppen hade står i blocket som .pk-under (syns bara i
  // ramen). Det enda som tagits bort är det som var kontroller utan verkan eller dubbletter:
  //   * BAKGRUND på de transparenta effekterna (Hjärtan & moln och Chattavatar) — bara Bakgrund, inte
  //     något annat block,
  //   * PRESET:s "Återställ widget" — Återställ utseende står i dess ställe, och Spara/Ladda mall finns kvar.
  // Ljudgrupperna står kvar i Innehåll: Box Game-klockans sifferutrop och Bertil paket (talet i klippen,
  // David 2026-12-09) är de enda widgetarna med ljud.
  //
  // Rubriken (h3) och märket under den lämnas som familjen skriver dem: namnen är innehåll.

  const R = window.VyraPanelregister;
  if (!R || typeof R.definiera !== 'function') return;

  const TEXTFALT = ['textFont', 'textScale', 'textShadowBlur', 'textShadowColor', 'textShadowX', 'textShadowY',
    'textOutlineWidth', 'textOutlineColor'];
  const BAKGRUNDSFALT = ['hideBackground', 'bgColor', 'bgStrength', 'bgRadius', 'bgPadding'];
  const ENTREFALT = ['entranceAnimation', 'entranceDuration'];

  const block = (sektion, id) => ({ sektion, typ: 'knapp', id: 'pk-' + id, legacyId: '#' + id });
  const knapp = (sektion, id, etikett) => Object.assign({ sektion, typ: 'knapp', id: 'pk-' + id, legacyId: '#' + id }, etikett ? { etikett } : {});
  const info = (sektion, id) => ({ sektion, typ: 'text', falt: 'pk' + id, legacyId: '#' + id });
  const position = { sektion: 3, typ: 'std-position', utan: ['hojd', 'las'] };
  const text = { sektion: 4, typ: 'std-text' };
  const bakgrund = { sektion: 5, typ: 'std-bakgrund' };
  const entre = { sektion: 6, typ: 'std-entre' };
  const aterstall = { sektion: 7, typ: 'std-aterstall' };

  // ---- Hjärtan & moln (hjartmoln.js) — transparent effekt: ingen Bakgrund, ingen Text -----------------
  R.definiera({
    typ: 'templateHeartCloud',
    kontroller: [
      knapp(1, 'hmTesta', '▶ Testa widget'), info(1, 'hmTestaInfo'),
      // Effekten och Profilhjärtan i ett block: en plats för profilhjärtan (granskningen 2026-12-04).
      block(2, 'hmBlockEffekt'), block(2, 'hmBlockNar'),
      knapp(3, 'hmHelskarm', 'Fyll hela skärmen'), position,
      { sektion: 5, typ: 'tal', falt: 'hmOpacitet', etikett: 'Synlighet', legacyId: '#hmOpacitet' },
      { sektion: 5, typ: 'kryss', falt: 'hmSpegla', etikett: 'Spegla vågrätt', legacyId: '#hmSpegla' },
      entre,
      { sektion: 6, typ: 'val', falt: 'hmHastighet', etikett: 'Hastighet', legacyId: '#hmHastighet' },
      aterstall,
    ],
    utseendeFalt: ['hmOpacitet', 'hmHastighet', 'hmSpegla', ...ENTREFALT],
  });

  // ---- Boxgame-klocka (boxgame-klocka.js) — ljudgruppen står kvar ----------------------------------
  R.definiera({
    typ: 'templateBoxgameClock',
    kontroller: [
      knapp(1, 'bgxProv10', '▶ Testa widget'), info(1, 'bgxProv10Info'),
      block(2, 'bgxBlockRond'),
      { sektion: 2, typ: 'kryss', falt: 'boxVisaKlocka', etikett: 'Visa klockan (av = bara alerten)', legacyId: '#bgxVisaKlocka' },
      block(2, 'bgxBlockLjud'),
      position,
      { sektion: 3, typ: 'tal', falt: 'boxAlertSkala', etikett: 'Alertens storlek (%)', legacyId: '#bgxAlertSkala' },
      text, bakgrund, entre, aterstall,
    ],
    utseendeFalt: ['boxAlertSkala', ...ENTREFALT, ...TEXTFALT, ...BAKGRUNDSFALT],
  });

  // ---- Gåvotimer (gavotimer.js) ----------------------------------------------------------------------
  R.definiera({
    typ: 'templateGiftTimer',
    kontroller: [
      knapp(1, 'gtTesta', '▶ Testa widget'), info(1, 'gtTestaInfo'),
      block(2, 'gtBlockTid'), block(2, 'gtBlockGavor'),
      position,
      { sektion: 5, typ: 'val', falt: 'gtModell', etikett: 'Utseende', legacyId: '#gtModell' },
      { sektion: 5, typ: 'farg', falt: 'gtFarg', etikett: 'Sifferfärg', legacyId: '#gtFarg' },
      bakgrund, entre, aterstall,
    ],
    utseendeFalt: ['gtFarg', ...ENTREFALT, ...BAKGRUNDSFALT],
  });

  // ---- Namnskylt (namnskylt.js) — egen in- och utgång: ingen Bakgrund och ingen Entré ----------------------
  R.definiera({
    typ: 'templateNameplate',
    kontroller: [
      knapp(1, 'nspTesta', '▶ Testa widget'), info(1, 'nspTestaInfo'),
      info(2, 'nspInfo'),
      { sektion: 2, typ: 'kryss', falt: 'nspSuperfan', etikett: 'Superfans', legacyId: '#nspSuperfan' },
      { sektion: 2, typ: 'kryss', falt: 'nspPren', etikett: 'Prenumeranter', legacyId: '#nspPren' },
      { sektion: 2, typ: 'kryss', falt: 'nspMod', etikett: 'Moderatorer', legacyId: '#nspMod' },
      { sektion: 2, typ: 'kryss', falt: 'nspFan', etikett: 'Fan Club', legacyId: '#nspFan' },
      { sektion: 2, typ: 'kryss', falt: 'nspAlla', etikett: 'Alla andra tittare', legacyId: '#nspAlla' },
      info(2, 'nspPrenInfo'),
      { sektion: 2, typ: 'tal', falt: 'nspSekunder', etikett: 'Skylten syns i sekunder', legacyId: '#nspSekunder' },
      { sektion: 2, typ: 'val', falt: 'nspPaus', etikett: 'Samma person igen efter', legacyId: '#nspPaus' },
      { sektion: 2, typ: 'text', falt: 'nspText', etikett: 'Text för andra tittare', legacyId: '#nspText' },
      position,
      { sektion: 6, typ: 'kryss', falt: 'nspEffekter', etikett: 'Gnistor och fjäril', legacyId: '#nspEffekter' },
      aterstall,
    ],
    utseendeFalt: ['nspEffekter'],
  });

  // ---- Matchpoäng (battle-poang.js) — bara siffror: ingen Bakgrund --------------------------------------
  R.definiera({
    typ: 'templateBattleScore',
    kontroller: [
      knapp(1, 'bpfTesta', '▶ Testa widget'), info(1, 'bpfTestaInfo'),
      info(2, 'bpfInfo'),
      { sektion: 2, typ: 'val', falt: 'bpfVisa', etikett: 'Visa', legacyId: '#bpfVisa' },
      { sektion: 2, typ: 'kryss', falt: 'bpfDimma', etikett: 'Visa motståndarens poäng under dimma', legacyId: '#bpfDimma' }, info(2, 'bpfDimmaInfo'),
      position,
      { sektion: 5, typ: 'val', falt: 'bpfSiffror', etikett: 'Siffrornas utseende', legacyId: '#bpfSiffror' },
      { sektion: 5, typ: 'val', falt: 'bpfTidStil', etikett: 'Tidens utseende', legacyId: '#bpfTidStil' },
      { sektion: 5, typ: 'farg', falt: 'bpfVi', etikett: 'Din färg', legacyId: '#bpfVi' },
      { sektion: 5, typ: 'farg', falt: 'bpfDe', etikett: 'Motståndarens färg', legacyId: '#bpfDe' },
      { sektion: 5, typ: 'farg', falt: 'bpfTid', etikett: 'Tidens färg', legacyId: '#bpfTid' },
      entre, aterstall,
    ],
    utseendeFalt: ['bpfSiffror', 'bpfTidStil', 'bpfVi', 'bpfDe', 'bpfTid', ...ENTREFALT],
  });

  // ---- Lagtavla (lagtavla.js) — egen tavla med eller utan bakgrund --------------------------------------
  R.definiera({
    typ: 'templateTeamScore',
    kontroller: [
      knapp(1, 'ltTesta', '▶ Testa widget'), info(1, 'ltTestaInfo'),
      info(2, 'ltInfo'),
      { sektion: 2, typ: 'val', falt: 'ltVisa', etikett: 'Visa', legacyId: '#ltVisa' },
      position,
      { sektion: 5, typ: 'kryss', falt: 'ltBilder', etikett: 'Profilbilder', legacyId: '#ltBilder' },
      { sektion: 5, typ: 'kryss', falt: 'ltBakgrund', etikett: 'Bakgrund', legacyId: '#ltBakgrund' },
      { sektion: 5, typ: 'farg', falt: 'ltVi', etikett: 'Ditt lags färg', legacyId: '#ltVi' },
      { sektion: 5, typ: 'farg', falt: 'ltDe', etikett: 'Motståndarnas färg', legacyId: '#ltDe' },
      entre, aterstall,
    ],
    utseendeFalt: ['ltBilder', 'ltBakgrund', 'ltVi', 'ltDe', ...ENTREFALT],
  });

  // ---- LED-kameraram (ledram.js) — genomskinlig ram: ingen Bakgrund, ingen Text ----------------------------
  R.definiera({
    typ: 'templateLedFrame',
    kontroller: [
      { sektion: 2, typ: 'text', falt: 'lrNamn', etikett: 'Ditt namn', legacyId: '#lrNamn' },
      info(2, 'lrInfo'),
      position,
      { sektion: 5, typ: 'val', falt: 'lrModell', etikett: 'Ram', legacyId: '#lrModell' },
      { sektion: 5, typ: 'val', falt: 'lrStil', etikett: 'Namnets stil', legacyId: '#lrStil' },
      { sektion: 5, typ: 'val', falt: 'lrFarg', etikett: 'Ljusets färg', legacyId: '#lrFarg' },
      { sektion: 5, typ: 'farg', falt: 'lrF1', etikett: 'Färg 1', legacyId: '#lrF1' },
      { sektion: 5, typ: 'farg', falt: 'lrF2', etikett: 'Färg 2', legacyId: '#lrF2' },
      { sektion: 6, typ: 'val', falt: 'lrLjus', etikett: 'Ljuset', legacyId: '#lrLjus' },
      entre, aterstall,
    ],
    utseendeFalt: ['lrStil', 'lrFarg', 'lrF1', 'lrF2', 'lrLjus', ...ENTREFALT],
  });

  // ---- Social-alert (social-alert.js) ---------------------------------------------------------------
  R.definiera({
    typ: 'templateSocialAlert',
    kontroller: [
      knapp(1, 'saTesta', '▶ Testa widget'), info(1, 'saTestaInfo'),
      block(2, 'saBlockKonton'), block(2, 'saBlockVaxling'),
      position, text,
      { sektion: 5, typ: 'val', falt: 'saDesign', etikett: 'Design', legacyId: '#saDesign' },
      bakgrund, entre, aterstall,
    ],
    utseendeFalt: ['saDesign', ...ENTREFALT, ...TEXTFALT, ...BAKGRUNDSFALT],
  });

  // ---- Bertil paket (bertil-paket.js) ----------------------------------------------------------------
  R.definiera({
    typ: 'templateBertilPaket',
    kontroller: [
      { sektion: 1, typ: 'val', falt: 'pkBpTestKast', etikett: 'Kast', legacyId: '#bpTestKast' },
      knapp(1, 'bpTesta', '▶ Testa widget'), info(1, 'bpTestaInfo'),
      block(2, 'bpBlockGavor'), block(2, 'bpBlockLjud'), block(2, 'bpBlockKo'), block(2, 'bpBlockOm'),
      knapp(3, 'bpHelskarm', 'Fyll hela skärmen'), position,
      text, bakgrund, entre, aterstall,
    ],
    utseendeFalt: [...ENTREFALT, ...TEXTFALT, ...BAKGRUNDSFALT],
  });

  // ---- Chattavatar (chattavatar.js) — transparent avatar: ingen Bakgrund ------------------------------
  R.definiera({
    typ: 'templateChatAvatar',
    kontroller: [
      block(1, 'caBlockTesta'),
      block(2, 'caBlockVem'), block(2, 'caBlockAuto'), block(2, 'caBlockVila'),
      knapp(3, 'caStorlek', 'Samma storlek som paketet'), position,
      text, entre, aterstall,
    ],
    utseendeFalt: [...ENTREFALT, ...TEXTFALT],
  });

  // ---- Energimätaren (energimatare.js) ---------------------------------------------------------------
  R.definiera({
    typ: 'templateEnergyBar',
    kontroller: [
      block(1, 'emBlockTesta'),
      { sektion: 2, typ: 'text', falt: 'emNamn', etikett: 'Rubrik', legacyId: '#emNamn' },
      block(2, 'emBlockFyll'), block(2, 'emBlockTomning'), block(2, 'emBlockNivaer'),
      position,
      { sektion: 5, typ: 'val', falt: 'emModell', etikett: 'Design', legacyId: '#emModell' },
      { sektion: 5, typ: 'val', falt: 'emRiktning', etikett: 'Riktning', legacyId: '#emRiktning' },
      { sektion: 5, typ: 'knapp', id: 'pk-emFarger', legacyId: '#emFarger', etikett: 'Färgpalett' },
      { sektion: 5, typ: 'farg', falt: 'emFarg', etikett: 'Accentfärg', legacyId: '#emFarg' },
      bakgrund, entre, aterstall,
    ],
    utseendeFalt: ['emModell', 'emRiktning', 'emFarg', ...ENTREFALT, ...BAKGRUNDSFALT],
  });

  // ---- Ordjakten (ordjakten.js) ------------------------------------------------------------------------
  R.definiera({
    typ: 'templateWordHunt',
    kontroller: [
      block(1, 'ojBlockTesta'),
      { sektion: 2, typ: 'text', falt: 'ojRubrik', etikett: 'Rubrik', legacyId: '#ojRubrik' },
      block(2, 'ojBlockHjalp'), block(2, 'ojBlockOrd'), block(2, 'ojBlockRegler'),
      position, bakgrund, entre, aterstall,
    ],
    utseendeFalt: [...ENTREFALT, ...BAKGRUNDSFALT],
  });

  // ---- Kulrace (kulrace.js) ----------------------------------------------------------------------------
  R.definiera({
    typ: 'templateMarbleRace',
    kontroller: [
      block(1, 'krBlockTesta'),
      { sektion: 2, typ: 'text', falt: 'krRubrik', etikett: 'Rubrik', legacyId: '#krRubrik' },
      block(2, 'krBlockHjalp'), block(2, 'krBlockAnmalan'), block(2, 'krBlockKnuffar'),
      position, bakgrund, entre, aterstall,
    ],
    utseendeFalt: [...ENTREFALT, ...BAKGRUNDSFALT],
  });

  // ---- Dragkamp (dragkamp.js) ---------------------------------------------------------------------------
  R.definiera({
    typ: 'templateTugOfWar',
    kontroller: [
      block(1, 'dkBlockTesta'),
      { sektion: 2, typ: 'text', falt: 'dkRubrik', etikett: 'Rubrik', legacyId: '#dkRubrik' },
      block(2, 'dkBlockHjalp'), block(2, 'dkBlockLag'), block(2, 'dkBlockRunda'), block(2, 'dkBlockDrag'),
      position, bakgrund, entre, aterstall,
    ],
    utseendeFalt: [...ENTREFALT, ...BAKGRUNDSFALT],
  });

  // ---- Ringkungen (ringkung.js) --------------------------------------------------------------------------
  R.definiera({
    typ: 'templateBoxingRing',
    kontroller: [
      // Reglerna först i Innehåll: David 2026-12-10, "glöm inte lägga tydligt spelregel hur man använder den".
      block(1, 'rkBlockTesta'), block(2, 'rkBlockHjalp'),
      { sektion: 2, typ: 'text', falt: 'rkRubrik', etikett: 'Rubrik', legacyId: '#rkRubrik' },
      block(2, 'rkBlockMatch'), block(2, 'rkBlockGavor'),
      position, bakgrund, entre, aterstall,
    ],
    utseendeFalt: [...ENTREFALT, ...BAKGRUNDSFALT],
  });

  // ---- Fiska (fiska.js) ----------------------------------------------------------------------------------
  R.definiera({
    typ: 'templateFishing',
    kontroller: [
      block(1, 'fsBlockTesta'),
      { sektion: 2, typ: 'text', falt: 'fsRubrik', etikett: 'Rubrik', legacyId: '#fsRubrik' },
      block(2, 'fsBlockHjalp'), block(2, 'fsBlockSjo'), block(2, 'fsBlockKast'), block(2, 'fsBlockTur'), block(2, 'fsBlockKvall'),
      position, bakgrund, entre, aterstall,
    ],
    utseendeFalt: [...ENTREFALT, ...BAKGRUNDSFALT],
  });

  // ---- Quiz (quiz.js) ----------------------------------------------------------------------------------
  R.definiera({
    typ: 'templateQuiz',
    kontroller: [
      block(1, 'qzBlockTesta'),
      { sektion: 2, typ: 'text', falt: 'qzRubrik', etikett: 'Rubrik', legacyId: '#qzRubrik' },
      block(2, 'qzBlockFragor'), block(2, 'qzBlockOmgang'),
      position,
      { sektion: 5, typ: 'val', falt: 'qzDesign', etikett: 'Design', legacyId: '#qzDesign' },
      bakgrund, entre, aterstall,
    ],
    utseendeFalt: ['qzDesign', ...ENTREFALT, ...BAKGRUNDSFALT],
  });

  // ---- Viewer Showcase (viewer-showcase.js) -------------------------------------------------------------
  R.definiera({
    typ: 'templateViewerShowcase',
    kontroller: [
      knapp(1, 'vsTesta', '▶ Testa widget'), info(1, 'vsTestaInfo'),
      { sektion: 2, typ: 'text', falt: 'vsRubrik', etikett: 'Rubrik', legacyId: '#vsRubrik' },
      { sektion: 2, typ: 'text', falt: 'vsMeddelande', etikett: 'Budskap', legacyId: '#vsMeddelande' },
      block(2, 'vsBlockVisa'),
      position, text,
      block(5, 'vsBlockDesign'),
      bakgrund, entre,
      { sektion: 6, typ: 'tal', falt: 'vsSek', etikett: 'Visningstid (s)', legacyId: '#vsSek' },
      aterstall,
    ],
    utseendeFalt: ['vsDesign', ...ENTREFALT, ...TEXTFALT, ...BAKGRUNDSFALT],
  });

  // ---- Stil: det som gäller panelen för alla familjer ----------------------------------------------------
  //
  // Bara editorn. Allt är skopat under .properties och påverkar varken widgetarna eller overlayn.
  const iOverlay = () => (typeof VYRA_OVERLAY !== 'undefined' && VYRA_OVERLAY)
    || (typeof location !== 'undefined' && /[?&]overlay(=|&|$)/.test(location.search));
  if (iOverlay() || typeof document === 'undefined') return;
  const S = '.properties [data-panelram-sektion]';
  const TESTKNAPPAR = ['#hmTesta', '#bgxProv10', '#saTesta', '#bpTesta', '#vsTesta', '#skTesta'];
  const CSS = [
    // Blockens rubrik syns bara i ramen; i den gamla panelen har gruppen sin egen h4.
    '.properties .pk-under{display:none}',
    `${S} .pk-under{display:block;margin:14px 0 6px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;opacity:.8}`,
    `${S} > .pg-body > [id^="hm"],${S} > .pg-body > [id^="bgx"],${S} > .pg-body > [id^="sa"],${S} > .pg-body > [id^="bp"],${S} > .pg-body > [id^="ca"],${S} > .pg-body > [id^="em"],${S} > .pg-body > [id^="oj"],${S} > .pg-body > [id^="qz"],${S} > .pg-body > [id^="vs"]{display:grid;gap:6px}`,
    // ▶ Testa widget: familjernas egna testknappar ser ut som ramens (#pr-testspel), också Skattkistans.
    TESTKNAPPAR.map(id => '.properties ' + id).join(',') + '{width:100%;min-height:36px;background:linear-gradient(120deg,#b13cff,#7c4dff)!important;border:1px solid transparent!important;border-radius:8px;color:#fff!important;font-weight:800}',
    TESTKNAPPAR.map(id => '.properties ' + id + ':hover').join(',') + '{filter:brightness(1.08)}',
    // Knapprader i blocken: jämnt fördelade, och färg-, tittar- och gåvochips behåller sin egen form.
    `${S} .em-test,${S} .vs-styr{display:flex;flex-wrap:wrap;gap:6px}`,
    `${S} .em-test button,${S} .vs-styr button{flex:1 1 auto}`,
    `${S} .em-farger button{min-height:0!important;width:26px;height:26px;padding:0!important;border-radius:50%!important;border:2px solid transparent!important}`,
    `${S} .em-farger button[aria-pressed="true"]{border-color:#fff!important}`,
    `${S} .vs-tittare button{display:flex;align-items:center;gap:8px;text-align:left;font-weight:600}`,
    `${S} .bp-chip button{min-height:0!important;padding:0 6px!important;border:0!important;background:none!important}`,
    // Rörelsestilens kort (Like Fountain): titeln och beskrivningen i läsbar storlek, och beskrivningen bryts
    // inom kortet i stället för att gå ut över kanten ("Hjärtformation utan profilbild").
    '.properties .lf-motion-card b{font-size:12px;line-height:1.2}',
    '.properties .lf-motion-card small{display:block;font-size:11px!important;line-height:1.25;white-space:normal!important;overflow:visible!important;overflow-wrap:anywhere;hyphens:auto;color:#a99bb3}',
    '.properties .lf-motion-card>span{min-width:0;flex:1 1 auto}',
    // Fan Level 50: fältet för @namn på en egen rad, knapparna under (förut 129 px bredvid "Hämta från TikTok").
    '.properties .fl50-add{display:flex;flex-wrap:wrap;gap:6px}',
    '.properties .fl50-add input{flex:1 1 100%;min-width:0}',
    '.properties .fl50-add button{flex:1 1 auto}',
    // Follower Spotlight: tipset om handtaget var 7 px.
    '.properties .follower-size-editor:after{font-size:11px!important;line-height:1.4!important;opacity:.85}',
    // Profilramens väljare (Top Like/Coins/Points, nivåalerterna, Neon): etiketten var 8 px och ramnamnen
    // 6 px på en rad. Nu i läsbar storlek, och ett långt namn bryts inom rutan.
    `${S} .pro-frame-picker>span{font-size:11px!important;letter-spacing:.04em}`,
    `${S} .pro-frame-picker button b{font-size:9px;line-height:1.1;white-space:normal;text-align:center;overflow-wrap:anywhere}`,
  ].join('\n');
  function stil() {
    if (document.getElementById('vyra-paket-panel-stil')) return;
    const s = document.createElement('style');
    s.id = 'vyra-paket-panel-stil';
    s.textContent = CSS;
    (document.head || document.documentElement).append(s);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stil); else stil();
})();
