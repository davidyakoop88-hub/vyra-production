// topgift-designer.js — Top Gift · Design 1, 2 och 3 (godkända i widget-playgrounden 2026-10-17).
// Stilarna ligger i topgift-designer.css; där står också vad varje design har som kännetecken.
//
//   Design 1  tema neon   VYRA:s Neon Purple med en svävande krona i stället för rubriken, fri gåva och strålar
//   Design 2  tema royal  egen markup: profil och gåva sida vid sida, guldlinje, profilram (färgring/sexkant/HD)
//   Design 3  tema fokus  egen markup: gåvan stor i en glasruta, bubblor, landning, bubbelbricka
//
// LIVE UTAN NYA KROKAR. Design 2 och 3 behåller exakt de klasser som live-vägarna redan patchar:
// .vyra-topgift[data-id] som rot, .vyra-profile-face img, .vyra-gift-face img, .topgift-copy strong/em
// (gift-event-images.js SHAPES, live-leaderboard.js) och strong/em i .vyra-topgift (live-zero-state.js
// nollställer exempelnamnet i overlayn). Därför kommer riktiga givare, gåvor och tomt läge fram utan att
// någon av de filerna behöver ändras. Mynttexten är bara siffran; "● " och " mynt" ritas med CSS, så
// patchen (som behåller allt framför första siffran) aldrig tappar dem.
(function () {
  'use strict';
  if (typeof vyraTopGift !== 'function') return;
  const SAFE = window.VyraSafe;
  const txt = (v, f) => (SAFE ? SAFE.text(v, f) : String(v == null ? f : v));
  const src = (v, f) => (SAFE ? SAFE.url(v, f) : (v || f));
  const PROFIL = 'assets/images/test-profile.svg', GAVA = 'assets/gifts/events/0001_Rose.png';
  const BAS = { royal: 276, fokus: 236 };                 // designbredd i px, som i playgrounden
  const farg2 = w => (/^#[0-9a-f]{6}$/i.test(w.accent2 || '') ? w.accent2 : (w.theme === 'fokus' ? '#1f6bff' : '#7c4dff'));
  const glod = w => ((w.topGiftGlow ?? 55) / 55 * 0.8).toFixed(3);
  // Ärv färgschema (vyra-topgift-panel.js): accenten och namnets färg från state.brandKit när widgeten
  // ärver, annars widgetens egna värden som förut.
  const arv = (w, falt, eget) => (w.inheritBrandKit && typeof state !== 'undefined' && state && state.brandKit && state.brandKit[falt]) || eget;

  // HD-bildramarna är desamma som podiet och fyrverkerierna använder (playground-assets.js).
  function bildram(id) {
    const pg = window.VYRA_PG; if (!pg || !id) return null;
    const f = (pg.frames || []).find(x => x.id === id); if (!f) return null;
    const nyckel = f.imgKey || f.id + '-key';
    return { url: (pg.img && pg.img[nyckel]) || 'assets/playground/' + nyckel + '.webp', hal: Number(f.hole) || .6 };
  }

  // ===== LÅDAN PASSAR PROFILSIDAN (David 2026-12-02) ==================================================
  //
  // Rutan som markeringen, handtagen och snappen mäter är roten med data-id. Förut var den ett fast
  // kort runt kompositionen (Design 1: 210 px med aspect .78 och innerkant, Design 2/3: hela w.width,
  // Design 4: hela radbredden), så den stod 12–52 px från det som syns. Nu ÄR roten innehållets ruta:
  // kompositionen ligger kvar exakt som förut inuti, men roten krymper till det som syns i vila —
  // profilbild med ram, krona, namn och värde (gåvosidan i Design 1 får vara som den är).
  //
  // VARFÖR INTE INNERKANT → MARGINAL (försöket 2026-12-02, se panelgranskningen). Storlek, handtagen,
  // X/Y och snappen räknar lådan ur style.left/top och offsetWidth/Height. En marginal mellan x/y och
  // det synliga skalas inte med widgeten, så mitten flyttade sig vid Storlek. Här finns ingen marginal:
  // rotens vänsterkant ÄR w.x, och allt inuti följer zoomen.
  //
  // SPARADE LAYOUTER (en gång, idempotent, bara Top Gift): en widget utan `tgdLada` sparades med den
  // gamla lådan. Vid första ritningen flyttas x/y så att innehållet hamnar exakt där det stod
  // (forskjutning() nedan), och `tgdLada: 1` sätts. Nya widgetar ur katalogen bär flaggan redan
  // (widget-factory.js), så de hamnar där användaren lägger dem. Inget sparas här — flytten följer
  // med nästa sparning användaren gör, och tills dess räknar varje läsare likadant ur samma värde.
  //
  // MÅTTEN är designpixlar i kompositionens egna koordinater (tgd-in), uppmätta i Chrome 2026-12-02:
  //   Design 2  tgd-in 260 bred, axel 130: färgringen 2 px innanför profilens 96-ruta, guldlinjen 200,
  //             gåvan 86; överkant = ringen (10 + 2), underkant = värdet (innerkant 10).
  //   Design 3  tgd-in 220 bred, axel 110: glasrutan 164, profilbrickans regnbågsring 5 px utanför
  //             brickan (som sticker ut 14 px nere till höger); överkant glaset (8), underkant pillen (8).
  // Gåvostorleken (tgd-bild zoom b) skalar raden/glaset, guldlinjen gör det inte.
  const TGD_INRE = { royal: 260, fokus: 220 };
  function tgdKant(w, b) {
    // [över, höger, under, vänster] i tgd-in-px
    if (w.theme === 'fokus') return [8, 220 - (110 + 99.5 * b), 8, 110 - 82 * b];
    if (w.tgdRam === 'hd') return [10, 260 - Math.max(130 + 115 * b, 230), 10, Math.min(130 - 115 * b, 30)];
    return [10 + 2 * b, 260 - Math.max(130 + 103 * b, 230), 10, Math.min(130 - 101 * b, 30)];
  }
  const tgdZoom = w => +(((Number(w.width) || 340) / BAS[w.theme]).toFixed(3));
  const tgdBild = w => +(((Number(w.giftSize) || 110) / 110).toFixed(3));

  // Design 1: det gamla kortet var 210 × 210/.78 med innerkant 32/16/16 och innehållet centrerat i
  // höjdled. Nu: rutan är namnplattans bredd (173 med exempelnamnet; vändkortet + ljusring om gåvan
  // görs större) och börjar vid kronans överkant. Kronan står i en höjdlös behållare 178 bred (39 %),
  // så dess höjd följer bildens kvot — alla tolv är 512 breda.
  const KRONHOJD = { 'celestial-serpent': 380, 'diamond-halo': 334, 'frostfire-crown': 317, 'gilded-lion': 352,
    'midnight-butterfly': 315, 'moonlit-sakura': 347, 'neon-valkyrie': 361, 'obsidian-dragon': 352,
    'ocean-oracle': 387, 'royal-phoenix': 317, 'stellar-emperor': 352, 'thunder-warden': 369 };
  const NEON = { kort: 210, kortHojd: 269.21875, innerTopp: 32, innerHojd: 269.21875 - 48, axel: 105, platta: 173, kronbredd: 69.40625 };
  const neonKrona = w => ((window.VyraTopGiftKronor || []).some(k => k[0] === w.tgdKrona) ? w.tgdKrona : 'neon-valkyrie');
  function neonBredd(w) { return Math.max(NEON.platta, 1.2 * (Number(w.giftSize) || 110) + 4); }
  function neonTopp(w, krona) {
    // Kronans underkant står 6 px ovanför behållaren; utan krona är ljusringen (2 px) överst.
    return w.showTitle !== false ? +(6 + NEON.kronbredd * (KRONHOJD[krona || neonKrona(w)] || 361) / 512).toFixed(3) : 2;
  }
  // Radhöjden för Inter (line-height normal) i rotens px: Chrome avrundar stigning (1984/2048) och fall
  // (494/2048) var för sig i den UTZOOMADE storleken, så den beror på Storlek. Uppmätt i overlayn
  // 2026-12-02 för 0,3–3: namnet 20 px gav 23,33 / 25 / 24 / 23,81 / 25 / 24 / 24 / 24 / 24,5 / 24.
  const radhojd = (fs, z) => (Math.round(0.96875 * fs * z) + Math.round(494 / 2048 * fs * z)) / z;
  // En kant på 1 px ritas som hela skärmpixlar (minst en): i rotens px max(1, floor(z)) / z.
  const kant1 = z => Math.max(1, Math.floor(z + 1e-9)) / z;
  // Innehållets höjd i det gamla kortet, MED namn och värde (så som widgeten syns i sändningen:
  // Top Gift är dold tills första gåvan, och nollformen utan namn visas aldrig för publiken).
  // Räknas, mäts inte: overlayns nollform och namnpassningen (ranking-sixpack.js) ändrar den
  // uppmätta höjden efter ritningen, och då hade studion och overlayn flyttat olika långt.
  // Flexen: kronans behållare (0), vändkortet (1,2 × gåvostorleken), plattan (marginal 10, innerkant
  // 6 + 7, kant 1 + 1, namnet, 3 + värdet), 4 px mellan. Namn 20 px och värde 18 px är läsbarhetslägets
  // golv (ranking-sixpack.css rk-kompakt); med Kompakt läge valt följer de skalan.
  // Namnraden räknas i full storlek (20 px). Ett långt namn krymps efteråt (passaNamn) en pixel eller
  // två; raden hålls ändå i full höjd (--tgd-nh), så att rutan inte krymper efter att panelen mätt den
  // och inte rycker när ett nytt namn kommer i sändningen.
  function neonNamnrad(w) {
    const z = Number(w.widgetScale) > 0 ? Number(w.widgetScale) : 1, rkz = w.kompaktLage === true ? z : 1;
    return radhojd(Math.max(20, 14 / rkz), z);
  }
  function neonHojd(w) {
    const z = Number(w.widgetScale) > 0 ? Number(w.widgetScale) : 1, rkz = w.kompaktLage === true ? z : 1;
    const delar = [];
    if (w.showTitle !== false) delar.push(0);
    if (!(w.showGift === false && w.showProfile === false)) delar.push(1.2 * (Number(w.giftSize) || 110));
    delar.push(10 + 13 + 2 * kant1(z) + (w.showDataName === false ? 0 : neonNamnrad(w))
      + (w.showDataValue === false ? 0 : 3 + radhojd(Math.max(18, 12 / rkz), z)));
    return delar.reduce((a, b) => a + b, 0) + 4 * (delar.length - 1);
  }

  // Design 4 (Top Coins Signal Orbit): porträttet är 72 % av raden (rotens bredd minus 4 px), plattan
  // med namn och värde är 184 bred med exempeldatan. Överkanten är redan orbiten.
  const ORBIT_PLATTA = 184;
  function orbitMatt(w) {
    const W = Math.max(150, Number(w.width) || 230), s = Number(w.widgetScale) > 0 ? Number(w.widgetScale) : 1;
    const halv = Math.max(0.72 * (W - 4), ORBIT_PLATTA) / 2;
    return { W, s, halv, v: (W + 4) / 2 - halv };
  }
  const iLada = w => !!w && w.tgdLada === 1;

  // VAR DEN NYA LÅDAN LIGGER i förhållande till den GAMLA rotens hörn (det x/y betydde förut), i
  // samma enhet som w.x. `w` är widgeten som den ritas (efter topgift-pension.js). En roterad widget
  // roterar kring lådans mitt; flyttas mitten läggs (I − R)·(gammal mitt − ny mitt) till så att det
  // roterade innehållet står kvar. Skillnaden mellan mittpunkterna beror aldrig på innehållets höjd.
  function skift(w) {
    if (!w) return null;
    let dx, dy, Wl, Hl, Wn, Hn;
    if (w.type === 'templateTopCoins') {
      const m = orbitMatt(w);
      dx = m.v * m.s; dy = 0; Wl = m.W * m.s; Wn = 2 * m.halv * m.s; Hl = Hn = 0;
    } else if (w.theme === 'neon') {
      const P = neonTopp(w), Bn = neonBredd(w), H = neonHojd(w);
      dx = NEON.axel - Bn / 2;
      dy = NEON.innerTopp + (NEON.innerHojd - H) / 2 - P;
      Wl = NEON.kort; Hl = NEON.kortHojd; Wn = Bn; Hn = P + H;
    } else if (w.theme === 'royal' || w.theme === 'fokus') {
      const k = tgdZoom(w), [ko, kh, ku, kv] = tgdKant(w, tgdBild(w)), inre = TGD_INRE[w.theme];
      Wl = Number(w.width) || 340;
      dx = (Wl - inre * k) / 2 + kv * k; dy = ko * k;
      Wn = (inre - kv - kh) * k; Hn = 0; Hl = (ko + ku) * k;
    } else return null;
    const v = (Number(w.rotation) || 0) * Math.PI / 180;
    if (Math.abs(v) > 1e-6) {
      const ux = Wl / 2 - (dx + Wn / 2), uy = Hl / 2 - (dy + Hn / 2), c = Math.cos(v), s = Math.sin(v);
      dx += ux - (ux * c - uy * s);
      dy += uy - (ux * s + uy * c);
    }
    return { x: dx, y: dy };
  }
  // HELA PIXLAR. Chrome lägger en transformerad rot (roterad, eller Design 4:s skala) på hel pixel, och
  // Design 1:s rader hamnar på hela pixlar räknat från roten, så en flytt med decimaler hade ritat
  // innehållet upp till en halv pixel fel. Flytten avrundas därför till hela pixlar på duken (enhet
  // z = rotens zoom; Design 4 skalar med transform och flyttar i dukens px), och resten — under en halv
  // pixel — ritas inuti lådan (rx/ry, i lådans egna, oroterade px). Design 2 och 3 ritas närmast
  // förut med decimalerna kvar i left/top (uppmätt 2026-12-02: oroterade pixelidentiskt, roterade
  // inom 0,35 px; en rest inuti deras zoomade bild flyttade rastret upp till 0,9 px), så där finns
  // ingen rest. Samma tal i varje ritning, sparad eller ny.
  function lagd(w) {
    const f = skift(w);
    if (!f) return null;
    const v = (Number(w.rotation) || 0) * Math.PI / 180;
    if ((w.theme === 'royal' || w.theme === 'fokus') && w.type !== 'templateTopCoins') return { x: f.x, y: f.y, rx: 0, ry: 0 };
    const z = w.type === 'templateTopCoins' ? 1 : (Number(w.widgetScale) > 0 ? Number(w.widgetScale) : 1);
    const x = Math.round(f.x * z) / z, y = Math.round(f.y * z) / z, dx = f.x - x, dy = f.y - y;
    // En förskjutning inuti en roterad låda roteras med den: resten vrids tillbaka (R⁻¹).
    const c = Math.cos(v), s = Math.sin(v);
    return { x, y, rx: c * dx + s * dy, ry: -s * dx + c * dy };
  }
  // Ritas en sparad widget (utan tgdLada) läggs flytten in direkt i left/top, så att första bilden
  // redan är rätt, och följer med som data-tgd-flytt tills observatören nedan skrivit den till w.
  function flyttStil(w, html) {
    if (iLada(w)) return html;
    const f = lagd(w);
    if (!f) return html;
    const r2 = v => Math.round(v * 10000) / 10000;
    const x = r2((Number(w.x) || 0) + f.x), y = r2((Number(w.y) || 0) + f.y);
    const slut = html.indexOf('>');
    if (slut < 0) return html;
    const tagg = html.slice(0, slut)
      .replace(/([;"]\s*)left:\s*-?[\d.]+px/, `$1left:${x}px`).replace(/([;"]\s*)top:\s*-?[\d.]+px/, `$1top:${y}px`);
    return tagg + ` data-tgd-flytt="${x},${y}"` + html.slice(slut);
  }

  function rot(w, klass, inner) {
    const k = ((Number(w.width) || 340) / BAS[w.theme]).toFixed(3);
    // SAMMA KOMPOSITION I ALLA STORLEKAR (granskningen 2026-10-25). Golven i CSS:en (namn och siffra
    // aldrig under 12 px) räknades förr mot widgetens totala förstoring, så texten växte relativt resten
    // när widgeten krymptes och lådan blev högre. Nu gäller golven designen i full storlek, och Storlek
    // och Bredd skalar hela kompositionen likformigt.
    const z = '1';
    const bild = ((Number(w.giftSize) || 110) / 110).toFixed(3);
    const valt = typeof selected !== 'undefined' && selected === w.id;
    // Gift-redigeraren (media.js, "GIFT EDITOR · VISA / TA BORT") skriver showGift/showProfile/
    // showDataName/showDataValue och fontFamily/fontStyle på widgeten; originalrenderaren läser dem
    // inline. Här blir de klasser och en stil på roten, så att samma kryssrutor gäller i Design 2 och 3.
    const utan = [['showGift', 'utan-gava'], ['showProfile', 'utan-profil'], ['showDataName', 'utan-namn'], ['showDataValue', 'utan-varde']]
      .filter(([k]) => w[k] === false).map(([, c]) => ' ' + c).join('');
    const typ = `font-family:${txt(w.fontFamily, 'Inter')};font-style:${w.fontStyle === 'italic' ? 'italic' : 'normal'};`;
    // Lådan: roten är innehållets bredd, kompositionen dras ut med negativ marginal (se LÅDAN ovan).
    const [ko, kh, ku, kv] = tgdKant(w, +bild), bredd = +((TGD_INRE[w.theme] - kv - kh) * k).toFixed(3);
    // Flyttens rest (HELA PIXLAR ovan) i tgd-in:s egna px: kompositionen ritas där den alltid stått.
    const f = lagd(w) || { rx: 0, ry: 0 }, mk = v => +v.toFixed(4);
    const marg = `${mk(-ko + f.ry / k)}px ${-kh}px ${mk(-ku - f.ry / k)}px ${mk(-kv + f.rx / k)}px`;
    return `<div class="widget vyra-topgift tgd tgd-ram ${klass}${utan}${valt ? ' selected' : ''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${bredd}px;${typ}`
      + `--accent:${arv(w, 'highlight', w.accent || '#d9a441')};--a2:${farg2(w)};--g:${glod(w)};--t:${arv(w, 'text', w.dataColor || '#fff')};--tgd-text:${w.dataSize || 20}px;--tgd-z:${z};`
      + `zoom:${w.widgetScale || 1}"><div class="tgd-in" style="zoom:${k};margin:${marg}"><div class="tgd-bild" style="zoom:${bild}">${inner.bild}</div>`
      + `<div class="topgift-copy">${inner.text}</div></div>${valt ? '<span class="resize-handle">↘</span>' : ''}</div>`;
  }
  const namn = w => `<strong>${txt(w.dataName, '@StreamQueen')}</strong>`;
  const mynt = w => `<em>${txt(w.dataValue, '44 999')}</em>`;

  function design2(w) {
    const ram = ['farg', 'sexkant', 'hd'].includes(w.tgdRam) ? w.tgdRam : 'farg';
    const hd = ram === 'hd' ? (bildram(w.tgdBildram) || bildram('gilded-lion')) : null;
    const html = rot(w, 'tgd2 ram-' + ram, {
      bild: `<div class="rad"><div class="pw"><div class="vyra-profile-face"><img src="${src((typeof window.vyraReservbild === 'function' ? window.vyraReservbild : v => v)(w.profileImage), PROFIL)}" alt=""></div>`
        + `${hd ? `<img class="hdram" src="${src(hd.url, '')}" alt="">` : ''}<i class="glans"></i></div>`
        + `<div class="vyra-gift-face"><img src="${src((typeof window.vyraReservbild === 'function' ? window.vyraReservbild : v => v)(w.giftImage), GAVA)}" alt=""></div></div>`,
      text: namn(w) + '<span class="linje"></span>' + mynt(w)
    });
    return hd ? html.replace('--g:', `--hal:${hd.hal};--g:`) : html;
  }

  const BUBBLOR = [[9, 7.2, 0, 14], [5, 6.0, 1.3, 30], [7, 7.8, 2.6, 48], [4, 6.4, .7, 62], [10, 8.4, 3.4, 78], [6, 6.6, 4.2, 24], [5, 7.4, 2.0, 88], [4, 6.8, 5.1, 40], [6, 7.6, 5.8, 70]]
    .map(([b, t, d, l]) => `<i style="--b:${b}px;--t:${t}s;--d:${d}s;left:${l}%"></i>`).join('');
  function design3(w) {
    return rot(w, 'tgd3', {
      bild: `<div class="ruta"><div class="bubblor">${BUBBLOR}</div><div class="vyra-gift-face"><img src="${src((typeof window.vyraReservbild === 'function' ? window.vyraReservbild : v => v)(w.giftImage), GAVA)}" alt=""></div>`
        + `<div class="stank"><i></i><i></i><i></i><i></i></div><span class="landring"></span>`
        + `<div class="bw"><div class="vyra-profile-face"><img src="${src((typeof window.vyraReservbild === 'function' ? window.vyraReservbild : v => v)(w.profileImage), PROFIL)}" alt=""></div><i></i><i></i></div></div>`,
      text: namn(w) + mynt(w)
    });
  }

  // KRONAN i Design 1 (David 2026-10-21: "varför kan jag inte ändra kronan på top gift?"). Samma tolv
  // kronor som Top Gifter Podium (assets/playground/<id>-crown.webp, alla 512 px breda, så de fyller
  // samma plats utan att förvrängas). Neon Valkyrie är den som alltid stått där och är standard.
  // Panelens val (vyra-topgift-panel.js, fältet tgdKrona) läser den här listan.
  window.VyraTopGiftKronor = [
    ['neon-valkyrie', 'Neon Valkyrie'], ['royal-phoenix', 'Royal Phoenix'], ['gilded-lion', 'Gilded Lion'],
    ['diamond-halo', 'Diamond Halo'], ['obsidian-dragon', 'Obsidian Dragon'], ['frostfire-crown', 'Frostfire'],
    ['midnight-butterfly', 'Midnight Butterfly'], ['thunder-warden', 'Thunder Warden'], ['stellar-emperor', 'Stellar Emperor'],
    ['ocean-oracle', 'Ocean Oracle'], ['moonlit-sakura', 'Moonlit Sakura'], ['celestial-serpent', 'Celestial Serpent'],
  ];

  const forra = vyraTopGift;
  vyraTopGift = function (w) {
    if (!w || w.giftFrame) return forra(w);
    if (w.theme === 'royal') return flyttStil(w, design2(w));
    if (w.theme === 'fokus') return flyttStil(w, design3(w));
    let html = forra(w);
    if (w.theme === 'neon') {
      // Design 1: kronan i en höjdlös behållare före bilden, och klassen som slår på fri gåva och strålar.
      // Kronan står där rubriken stod, så kryssrutan Rubrik slår av och på den.
      // Kryssrutorna Visa gåva, Visa profilbild och Visa namn samt Textstil ritas inte av
      // premium-final.js (panelgranskningen 2026-12-02: fältet ändrades, widgeten stod still). Samma
      // klasser som Design 2 och 3; reglerna för Design 1 står i topgift-designer.css.
      const utan1 = [['showGift', 'utan-gava'], ['showProfile', 'utan-profil'], ['showDataName', 'utan-namn'], ['showDataValue', 'utan-varde']]
        .filter(([k]) => w[k] === false).map(([, c]) => ' ' + c).join('');
      html = html.replace('premium-topgift topgift-neon', 'premium-topgift topgift-neon tgd1 tgd-ram' + utan1);
      // Kronan väljs i panelen (tgdKrona, vyra-topgift-panel.js). Bara id:n ur listan blir en sökväg;
      // allt annat — ett gammalt eller manipulerat värde — blir standardkronan.
      const kronor = (window.VyraTopGiftKronor || []).map(k => k[0]);
      const krona = kronor.includes(w.tgdKrona) ? w.tgdKrona : 'neon-valkyrie';
      // Lådan (se LÅDAN ovan): bredd och överkant inline, resten i topgift-designer.css.
      const f = lagd(w) || { rx: 0, ry: 0 };
      html = html.replace('style="', 'style="font-style:' + (w.fontStyle === 'italic' ? 'italic' : 'normal') + ';'
        + `--tgd-b:${neonBredd(w)}px;--tgd-pt:${neonTopp(w, krona)}px;--tgd-rx:${+f.rx.toFixed(4)}px;--tgd-ry:${+f.ry.toFixed(4)}px;--tgd-nh:${+neonNamnrad(w).toFixed(4)}px;`);
      if (w.showTitle !== false) html = html.replace('<div class="vyra-flip"', '<div class="tgd-kronfaste"><img class="tgd-krona" src="assets/playground/' + krona + '-crown.webp" alt=""></div><div class="vyra-flip"');
      html = flyttStil(w, html);
    }
    return html;
  };

  // LANDNING i Design 3: bara när gåvan faktiskt byts — live-patchen byter img.src, och en omritning
  // med en ny gåva bygger om noden. Båda fångas genom att jämföra mot senast sedda bild per widget.
  const senast = new Map();
  let planerad = 0;
  function kollaLandning() {
    planerad = 0;
    document.querySelectorAll('.vyra-topgift.tgd3').forEach(el => {
      const img = el.querySelector('.vyra-gift-face img'); if (!img) return;
      const id = el.dataset.id, nu = img.getAttribute('src'), forut = senast.get(id);
      senast.set(id, nu);
      if (!forut || forut === nu) return;
      el.classList.remove('landar'); void el.offsetWidth; el.classList.add('landar');
      clearTimeout(el.__tgdLand); el.__tgdLand = setTimeout(() => el.classList.remove('landar'), 2300);
    });
  }
  if (typeof MutationObserver === 'function' && document.body) {
    new MutationObserver(muts => {
      if (planerad) return;
      for (const m of muts) {
        const t = m.target.nodeType === 1 ? m.target : null;
        if ((t && t.closest && t.closest('.tgd3')) || [...(m.addedNodes || [])].some(n => n.nodeType === 1 && (n.matches('.tgd3') || n.querySelector('.tgd3')))) {
          planerad = (window.requestAnimationFrame || (f => setTimeout(f, 16)))(kollaLandning); return;
        }
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
  }

  // PANELEN. Premiumpanelen (premium-final.js) har Stil, Accent, Profil/gåva, Text, Flipphastighet och
  // Ljus. Här läggs det till som Design 2 och 3 behöver, och det som inte gör något i dem göms:
  // de vänder inte, så Flipphastighet och testknappen för vändningen hör bara till Design 1.
  if (typeof bind === 'function') {
    const forraBind = bind;
    bind = function () {
      const ut = forraBind.apply(this, arguments);
      if (typeof view !== 'undefined' && view !== 'editor') return ut;
      const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
      if (!w || w.type !== 'templateTopGift' || w.giftFrame) return ut;
      // Höjd gör ingenting: alla tre designerna får sin höjd av innehållet (det gällde Top Gift redan före).
      const hojd = document.getElementById('propHeight');
      if (hojd && hojd.closest('label') && ['neon', 'royal', 'fokus'].includes(w.theme)) hojd.closest('label').hidden = true;
      const ny = w.theme === 'royal' || w.theme === 'fokus';
      const speed = document.getElementById('pfTopGiftSpeed'), test = document.getElementById('pfTopGiftTest') || document.getElementById('pfTestTopGift');
      if (speed && speed.closest('label')) speed.closest('label').hidden = ny;
      if (test) test.hidden = ny;
      // Design 2 och 3 har ingen rubrik, så kryssrutan Rubrik skulle inte göra något där.
      const rubrik = document.getElementById('universalShowTitle');
      if (rubrik && rubrik.closest('label')) rubrik.closest('label').hidden = ny;
      const farg = document.getElementById('pfTopGiftColor');
      if (!ny || !farg || document.getElementById('tgdColor2')) return ut;
      const commit = () => { if (typeof save === 'function') save(); render(); };
      let extra = `<label>Färg 2<input id="tgdColor2" type="color" value="${farg2(w)}"></label>`;
      if (w.theme === 'royal') {
        const ram = w.tgdRam || 'farg';
        extra += `<label>Profilram<select id="tgdRam">${[['farg', 'Rörlig färgring'], ['sexkant', 'Sexkant'], ['hd', 'HD-bildram']]
          .map(([k, l]) => `<option value="${k}" ${ram === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
        const ramar = (window.VYRA_PG && window.VYRA_PG.frames) || [];
        if (ram === 'hd' && ramar.length) extra += `<label>Bildram<select id="tgdBildram">${ramar
          .map(f => `<option value="${txt(f.id, '')}" ${(w.tgdBildram || 'gilded-lion') === f.id ? 'selected' : ''}>${txt(f.name || f.id, '')}</option>`).join('')}</select></label>`;
      }
      farg.closest('label').insertAdjacentHTML('afterend', extra);
      document.getElementById('tgdColor2').onchange = e => { w.accent2 = e.target.value; commit(); };
      const r = document.getElementById('tgdRam'); if (r) r.onchange = e => { w.tgdRam = e.target.value; commit(); };
      const b = document.getElementById('tgdBildram'); if (b) b.onchange = e => { w.tgdBildram = e.target.value; commit(); };
      return ut;
    };
  }

  // ===== LÅDAN, del 2: Design 4, flytten av sparade layouter och reglagen =============================
  //
  // DESIGN 4 (Signal Orbit) ritas av topcoins-v2.js och får rk-lasbar av ranking-sixpack.js; det här
  // omslaget ligger ytterst och gör bara om roten: bredden blir porträttet/plattan, och listan behåller
  // den gamla radbredden (--tgd-lw) med en negativ vänstermarginal, så att porträttet (72 % av raden)
  // och plattan ritas exakt som förut.
  if (typeof wh === 'function') {
    const forraWh = wh;
    wh = function (w) {
      const html = forraWh.apply(this, arguments);
      if (!w || w.type !== 'templateTopCoins' || typeof html !== 'string') return html;
      const slut = html.indexOf('>');
      if (slut < 0) return html;
      const tagg = html.slice(0, slut);
      if (!/\btopcoins-signal-orbit\b/.test(tagg) || /\btgd-ram\b/.test(tagg)) return html;
      // Roten flyttas i hela px på duken; resten (rx/ry, dukens px) ritas i listans marginal.
      const m = orbitMatt(w), f = lagd(w) || { rx: 0, ry: 0 }, ml = -m.v + f.rx / m.s, mt = f.ry / m.s;
      const ny = tagg.replace(/class="/, 'class="tgd-ram ')
        .replace(/([;"]\s*)width:\s*[\d.]+px/, `$1width:${+(2 * m.halv).toFixed(3)}px;--tgd-lw:${m.W}px;--tgd-ml:${+ml.toFixed(4)}px;--tgd-mt:${+mt.toFixed(4)}px`);
      return flyttStil(w, ny + html.slice(slut));
    };
  }

  const tal = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const r2 = v => Math.round(v * 10000) / 10000;
  const widgetFor = id => (typeof state !== 'undefined' && state && Array.isArray(state.widgets) ? state.widgets.find(x => x && String(x.id) === String(id)) : null);
  const duknod = id => document.querySelector('.canvas > .widget[data-id="' + String(id).replace(/["\\]/g, '') + '"]');
  // Widgeten som den ritades: temat läses ur rotens klasser (topgift-pension.js kan ha pekat om det).
  function effektiv(w, el) {
    if (!w || !el || !el.classList) return null;
    if (el.classList.contains('topcoins-signal-orbit')) return w;
    if (el.classList.contains('tgd1')) return Object.assign({}, w, { theme: 'neon' });
    if (el.classList.contains('tgd2')) return Object.assign({}, w, { theme: 'royal', tgdRam: el.classList.contains('ram-hd') ? 'hd' : (w.tgdRam === 'hd' ? 'farg' : w.tgdRam) });
    if (el.classList.contains('tgd3')) return Object.assign({}, w, { theme: 'fokus' });
    return null;
  }

  // FLYTTEN AV EN SPARAD WIDGET, en gång: renderaren har redan ritat den flyttade platsen (flyttStil);
  // här skrivs exakt den till widgeten, och flaggan sätts. Inget sparas — se LÅDAN överst.
  function flytta(el) {
    const w = widgetFor(el.dataset.id);
    const [x, y] = String(el.getAttribute('data-tgd-flytt') || '').split(',').map(Number);
    el.removeAttribute('data-tgd-flytt');
    if (!w || iLada(w) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    w.x = x; w.y = y; w.tgdLada = 1;
  }

  // REGLAGEN. Förut stod den gamla roten still när ett reglage ändrade kompositionen (krona av/på,
  // annan krona, profilram, gåvostorlek, stil): innehållet låg centrerat i den. Nu är lådan
  // innehållet, så samma reglage hade flyttat innehållet mot lådans hörn. Den gamla rotens hörn hålls
  // därför still: det fångas innan panelens egen hanterare körs och läggs tillbaka efter omritningen.
  // Bara när panelen inte själv flyttade, skalade eller roterade widgeten.
  const vantande = new Map();
  function fanga(e) {
    if (typeof view === 'undefined' || view !== 'editor') return;
    const t = e.target;
    if (!t || !t.closest || !t.closest('.properties')) return;
    const w = typeof liveWidget === 'function' && typeof selected !== 'undefined' ? liveWidget(selected) : null;
    if (!iLada(w) || vantande.has(String(w.id))) return;
    const f = lagd(effektiv(w, duknod(w.id)));
    if (!f) return;
    vantande.set(String(w.id), { x: w.x, y: w.y, s: w.widgetScale, r: w.rotation, lo: { x: tal(w.x) - f.x, y: tal(w.y) - f.y }, tid: Date.now() });
    planera();
  }
  function kompensera(id) {
    const v = vantande.get(id);
    if (!v) return;
    const w = widgetFor(id), el = duknod(id);
    if (Date.now() - v.tid > 1500 || !w || w.x !== v.x || w.y !== v.y || w.widgetScale !== v.s || w.rotation !== v.r || !iLada(w)) { vantande.delete(id); return; }
    const f = el && lagd(effektiv(w, el));
    if (!f) return;
    const nx = r2(v.lo.x + f.x), ny = r2(v.lo.y + f.y);
    if (Math.abs(nx - tal(w.x)) < 0.01 && Math.abs(ny - tal(w.y)) < 0.01) return;
    vantande.delete(id);
    w.x = nx; w.y = ny;
    el.style.left = nx + 'px';
    el.style.top = ny + 'px';
    if (typeof save === 'function') save();
  }

  // Observatören kör i mikrotasken efter varje ritning, före nästa målning.
  function svep() {
    ruta = 0;
    document.querySelectorAll('.canvas > [data-tgd-flytt]').forEach(el => { try { flytta(el); } catch (_) {} });
    for (const id of [...vantande.keys()]) { try { kompensera(id); } catch (_) { vantande.delete(id); } }
  }
  let ruta = 0;
  const nasta = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : f => setTimeout(f, 16);
  function planera() { if (!ruta) ruta = nasta(svep); }
  if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
    new MutationObserver(muts => {
      for (const m of muts) {
        for (const n of m.addedNodes || []) {
          if (n.nodeType !== 1) continue;
          if (n.hasAttribute('data-tgd-flytt') || n.querySelector('[data-tgd-flytt]') || (vantande.size && (n.classList.contains('tgd-ram') || n.querySelector('.tgd-ram')))) { svep(); return; }
        }
      }
    }).observe(document.body, { subtree: true, childList: true });
    ['input', 'change', 'click'].forEach(typ => document.addEventListener(typ, fanga, true));
  }
  window.VyraTopGiftLada = { skift, lagd, flytta, orbitMatt, neonBredd, neonTopp, neonHojd, tgdKant, svep };
  svep();
  if (typeof render === 'function') try { render(); } catch (_) {}
})();
