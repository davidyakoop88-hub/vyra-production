/* RUTAN PASSAR INNEHÅLLET — Last-X, Battle MVP, Top Gifter Podium, Fan/Gifter Level Up, Guardian.
 *
 * David 2026-12-03, efter Top Gift (topgift-designer.js, LÅDAN): rutan i Layout — roten med data-id,
 * den som markeringen, handtagen, snappen och X/Y mäter — ska passa det som syns. Uppmätt i studion
 * samma dag (rot mot unionen av synliga delar, dukens px): Last-X Stack 90 px luft på var sida,
 * Battle MVP Storm 85, podiets ramar 37–49 på sidorna och 78 under, Fan Level Stack 66, Guardian 50
 * över och under. Där luften på sidorna är namnets plats (MVP, Fan, Gifter — se KANTERNA) står den
 * kvar; där den var tom (Last-X, podiet, över och under) tas den bort.
 *
 * SAMMA MÖNSTER SOM TOP GIFT, en gemensam fil för fem familjer:
 *   - Roten krymper till innehållets ruta (kanterna t/r/b/l i rotens egna px). Allt inuti ritas
 *     exakt där det stod: den gamla layouten mäts innan roten ändras, och marginalerna läggs om så
 *     att varje barn hamnar på samma plats (se LÄGG OM nedan). Stämmer något barn inte efteråt
 *     återställs roten helt — hellre den gamla rutan än ett flyttat innehåll.
 *   - Sparade layouter (en widget utan `lada: 1`) flyttas EN gång när de ritas: x/y += kanten, med
 *     rotationsterm, avrundat till hela pixlar på duken. Inget sparas vid montering — flytten följer
 *     med nästa sparning användaren gör, och tills dess räknar varje läsare likadant.
 *   - Nya widgetar ur katalogen bär `lada: 1` (widget-factory.js) och hamnar där de läggs.
 *
 * KANTERNA ÄR KONSTANTER per design, uppmätta i Chrome 2026-12-03 med katalogens exempeldata, i
 * rotens egna px (samma enhet vid alla Storlekar — zoomen skalar dem). Inte mätta i varje ritning:
 * innehållets plats är x/y minus kanten, och en kant som följde ett namn i sändningen hade flyttat
 * innehållet varje gång en ny tittare kom. Guardian är undantaget: dess innehåll står centrerat i
 * en höjd som streamern själv väljer, så där räknas kanten ur höjden (se GUARDIAN).
 *
 * Rör inte studio.js. Bara noder på duken (.canvas > .widget[data-id]) och bara widgetar som finns
 * i state.widgets: katalogens miniatyrer och förhandsvisningar ritas aldrig om här. En dold widget
 * ritas inte alls i overlayn (overlay-dolda.js) och når därför aldrig hit. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // ===== KANTERNA ===================================================================================
  // [över, höger, under, vänster] i rotens px, uppmätta med exempeldatan (se ovan). Per sida det
  // minsta av två mått: barnens rutor (DOM) och pixlarna som faktiskt syns (alfa > 128 i en
  // skärmdump utan bakgrund). DOM-måttet ensamt missar ::before/::after-hörn och gradienttext som
  // sticker ut — Storm-namnet och hörnen hamnade då utanför ramen. En design som saknas här har
  // ingen luft värd namnet (≤ 4 px) och ritas som förut.
  //
  // NAMNETS PLATS ÄR INNEHÅLL. I Battle MVP, Fan Level och Gifter Level klipps namnet (ellips) vid
  // en bredd som designen ger det — ett långt nick fyller hela den bredden. Sidokanterna får därför
  // aldrig skära in i namnets ruta: uppmätt 2026-12-03 med ett obrutet nick på 48 tecken stack det
  // annars ut 40–69 px på var sida (tests/browser/battle-mvp-ramar.browser.test.js vaktar MVP).
  // Sidorna är alltså högst avståndet till namnets ruta: MVP 10 (Inferno/Samurai vänster: emblemet
  // står där, inte namnet), Fan 7, Gifter 10. Med exempelnamnen står det kvar luft på sidorna, och
  // den hör till namnet. Last-X-namnet klipps inte mot roten (det stack ut redan före ändringen).
  const LASTX = { stack: [6.1, 50, 0, 50], badge: [5.8, 34.7, 8, 34.7] };
  const MVP = { inferno: [11, 10, 10, 24], royal: [0, 10, 11.9, 10], cyber: [10, 10, 10, 10],
    storm: [22, 10, 12.3, 10], aurora: [7, 10, 12.3, 10], samurai: [10, 10, 10, 20] };
  const FAN = { hero: [7, 7, 8.8, 7], stack: [7, 7, 8.8, 7], badgereveal: [8, 7, 8.8, 7],
    loyalty: [0, 7, 8.8, 7], hearts: [14, 7, 8.8, 7], ribbon: [8, 7, 8.8, 7] };
  const GIFTER = { profile: [12, 10, 14.8, 10], number: [6, 10, 11.6, 10], stack: [6, 10, 14.8, 10],
    reveal: [6, 10, 14.8, 10], orbitlevel: [0, 10, 6.4, 10], risingtier: [16, 10, 14.8, 10] };
  // Podiet ritar i 940 designpx och skalas med w.width/940; kanterna står i designpx och beror på
  // bildramen (ramarna är olika breda). Under podiet står 193 designpx tomma (73 utan bildram).
  const PODIUM = { none: [0, 0, 73.2, 0], 'royal-phoenix': [0, 93.5, 193.4, 94], 'obsidian-dragon': [0, 92, 193.4, 92.5],
    'gilded-lion': [0, 106.9, 193.4, 107.4], 'frostfire-crown': [0, 103.6, 193.4, 104.1], 'diamond-halo': [0, 118.2, 193.4, 118.7],
    'midnight-butterfly': [0, 113.8, 193.4, 114.5], 'thunder-warden': [0, 107.1, 193.4, 107.6], 'stellar-emperor': [0, 101.9, 193.4, 102.4],
    'ocean-oracle': [0, 94.5, 193.4, 95], 'moonlit-sakura': [0, 120.7, 193.4, 121.2], 'celestial-serpent': [0, 107.9, 193.4, 108.3],
    'neon-valkyrie': [0, 90.8, 193.4, 91.3] };

  const tal = (v, r) => { const n = Number(v); return Number.isFinite(n) ? n : r; };

  // Vilken familj och vilka kanter; null = ritas som förut.
  function kanter(w, el) {
    if (!w || !el || !el.classList) return null;
    const c = el.classList;
    switch (w.type) {
      case 'templateLastX': {
        const d = String(w.lastXDesign || '');
        return c.contains('design-' + d) && LASTX[d] ? LASTX[d] : null;
      }
      case 'templateBattleMvp': {
        // Bara de rörliga designerna utan bildram. Firandena och ramarna är bilder som fyller rutan.
        if (!c.contains('mvp-motion') || c.contains('mvp-framed') || c.contains('vyra-kompaktlage') || w.mvpFrame) return null;
        const s = String(w.mvpStyle || '');
        return MVP[s] && c.contains('mvp-' + s) ? MVP[s] : null;
      }
      case 'templateFanLevel': {
        if (w.kompaktLage === true || c.contains('lv-kompakt') || c.contains('fhm')) return null;
        const l = String(w.fanLayout || 'hero');
        return FAN[l] && c.contains('fan-layout-' + l) ? FAN[l] : null;
      }
      case 'templateGifterLevel': {
        if (w.kompaktLage === true || c.contains('lv-kompakt')) return null;
        const l = String(w.gifterLayout || 'profile');
        return GIFTER[l] && c.contains('gifter-layout-' + l) ? GIFTER[l] : null;
      }
      case 'templatePgPodium': {
        // Utan sparad ram väljer playground-widgets.js själv (första HD-ramen): ritas som förut.
        const f = String((w.pg && w.pg.frameImg) || '');
        const k = PODIUM[f], s = tal(w.width, 300) / 940;
        return k ? k.map(v => v * s) : null;
      }
      case 'templateGuardianEmblem':
        return guardian(w, el);
    }
    return null;
  }

  // REGLAGEN I SEKTION 3 (vyra-bildrad.js): Bildstorlek, Radavstånd och Riktning/Pallplats flyttar
  // innehållet utåt eller inåt i podiet och Battle MVP, och kanterna ovan gäller designens egna värden.
  // Uppmätt 2026-12-03: Royal Phoenix vid 130 % stack ramarna ut 20 px på sidorna ur den krympta
  // rutan (vid 60 % stod 34 px luft kvar); MVP Storm vågrät vid 150 % stack emblemet ut 13 px upptill.
  // Med ett ändrat reglage ritas därför den gamla rutan — på samma plats som innehållet stod (se
  // rita()). vyra-bildrad.js märker roten med en vb-klass precis när något reglage är ändrat; på
  // standardvärdena finns ingen, och då ritas allt exakt som utan reglagen.
  function egenBildrad(w, el) {
    if (!w || (w.type !== 'templatePgPodium' && w.type !== 'templateBattleMvp')) return false;
    if (Array.prototype.some.call(el.classList, c => c.indexOf('vb-') === 0)) return true;
    // Podiet: fälten också, om klassen skulle hamna på ett inre element.
    if (w.type !== 'templatePgPodium') return false;
    const satt = (v, std) => v != null && v !== '' && String(v) !== String(std);
    return satt(w.bildStorlek, 100) || satt(w.radAvstand, 0) || satt(w.riktning, '2-1-3');
  }

  // GUARDIAN: innehållet (bild, rubrik, namn, text) står centrerat i höjden w.height, så luften över
  // och under är (höjd − innehåll)/2. Innehållets höjd är den som ritas — rubrikens och namnets
  // radhöjd följer typsnittet — och mäts i den gamla layouten. Sidorna fyller bilden redan.
  function guardian(w, el) {
    if (!el.classList.contains('gem-model')) return null;
    const barn = inflode(el);
    if (!barn.length) return null;
    let o = Infinity, u = -Infinity;
    for (const b of barn) { const r = lada(b, el); o = Math.min(o, r.t); u = Math.max(u, r.t + r.h); }
    const H = el.offsetHeight;
    if (!(H > 0) || !Number.isFinite(o)) return null;
    return [Math.max(0, o), 0, Math.max(0, H - u), 0];
  }

  // ===== MÄTNING ====================================================================================
  const arHandtag = e => e.classList && (e.classList.contains('resize-handle') || e.classList.contains('vyra-handle')
    || (e.className && /\bvyra-handle\b/.test(String(e.className))));
  const barnAv = el => Array.prototype.filter.call(el.children, e => !arHandtag(e));
  function inflode(el) {
    return barnAv(el).filter(e => { const s = getComputedStyle(e); return s.display !== 'none' && s.position !== 'absolute' && s.position !== 'fixed'; });
  }
  // Layoutrutan relativt rotens kantlåda, i rotens px, utan transformer (animationer, rotation).
  function lada(e, rot) {
    let x = 0, y = 0, n = e;
    while (n && n !== rot) {
      x += n.offsetLeft; y += n.offsetTop;
      const p = n.offsetParent;
      if (!p) break;
      if (p !== rot && !rot.contains(p)) { x -= rot.offsetLeft; y -= rot.offsetTop; break; }
      if (p !== rot) { x += p.clientLeft; y += p.clientTop; }
      n = p;
    }
    return { l: x, t: y, w: e.offsetWidth, h: e.offsetHeight };
  }
  const px = v => parseFloat(v) || 0;

  // ===== LÄGG OM ====================================================================================
  // Roten blir (B − l − r) × (H − t − b) utan innerkant. Barnen ritas där de stod:
  //   flex, korsaxeln: varje barn i flödet får marginalen + (innerkant − kant) på båda sidor, så att
  //     det har samma tillgängliga bredd som förut och centreras/sträcks/börjar på samma ställe;
  //   flex, huvudaxeln: första barnet får + (innerkant − kant) före, sista + (innerkant − kant) efter,
  //     så att summan och därmed justify-content fördelar exakt som förut;
  //   block: det enda barnet får − kant till vänster och över (roten är absolut, inget kollapsar).
  // Absolut placerade barn ritas relativt rotens innerkant, som nu flyttat: de får sina gamla mått
  // i px. Efteråt jämförs varje barn med sin gamla plats; ett barn som ändrat bredd eller höjd
  // (procent av roten) låses vid sina gamla mått, och stämmer något ändå inte återställs allt.
  const SPAR = '__vyraLada';
  function satt(e, prop, varde) {
    const s = e[SPAR] || (e[SPAR] = {});
    if (!(prop in s)) s[prop] = [e.style.getPropertyValue(prop), e.style.getPropertyPriority(prop)];
    e.style.setProperty(prop, varde, 'important');
  }
  function aterstallEn(e, prop) {
    const s = e[SPAR];
    if (!s || !(prop in s)) return;
    const [v, p] = s[prop];
    if (v) e.style.setProperty(prop, v, p); else e.style.removeProperty(prop);
    delete s[prop];
  }
  function aterstall(e) {
    const s = e[SPAR];
    if (!s) return;
    for (const prop of Object.keys(s)) { const [v, p] = s[prop]; if (v) e.style.setProperty(prop, v, p); else e.style.removeProperty(prop); }
    delete e[SPAR];
  }

  const nej = (el, varfor) => { if (Array.isArray(window.__vyraLadaDebug)) window.__vyraLadaDebug.push([el.dataset.id, varfor]); return false; };
  const SIDOR = ['left', 'top', 'right', 'bottom', 'width', 'height'];
  function laggOm(el, k) {
    const [t, r, b, l] = k;
    const cs = getComputedStyle(el);
    const disp = cs.display;
    const flex = disp === 'flex' || disp === 'inline-flex';
    if (!flex && disp !== 'block') return nej(el, 'display ' + disp);
    if (cs.boxSizing !== 'border-box' && (px(cs.paddingLeft) || px(cs.paddingTop))) return nej(el, 'box-sizing');
    if (px(cs.borderLeftWidth) || px(cs.borderTopWidth) || px(cs.borderRightWidth) || px(cs.borderBottomWidth)) return nej(el, 'kantlinje');
    const kol = String(cs.flexDirection).startsWith('column');
    if (flex && String(cs.flexDirection).endsWith('reverse')) return nej(el, 'reverse');
    const B = el.offsetWidth, H = el.offsetHeight;
    const pl = px(cs.paddingLeft), pr = px(cs.paddingRight), pt = px(cs.paddingTop), pb = px(cs.paddingBottom);
    // Explicit höjd: inline (Guardian, podiet) eller en min-höjd som bestämmer den.
    const fast = !!el.style.height || px(cs.minHeight) > 0;
    const alla = barnAv(el);
    const fore = alla.map(e => {
      const s = getComputedStyle(e), ut = { e, r: lada(e, el), s: { pos: s.position, disp: s.display, ml: px(s.marginLeft), mr: px(s.marginRight), mt: px(s.marginTop), mb: px(s.marginBottom), bs: s.boxSizing,
        px: px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth), py: px(s.paddingTop) + px(s.paddingBottom) + px(s.borderTopWidth) + px(s.borderBottomWidth) } };
      if (s.position === 'absolute') ut.a = Object.fromEntries(SIDOR.map(k => [k, s[k]]));
      ut.maxW = s.maxWidth; ut.minW = s.minWidth;
      return ut;
    });
    // Barnen i flödet i den ordning de ritas (order, grid-area) — inte DOM-ordningen.
    const ifl = fore.filter(f => f.s.disp !== 'none' && f.s.pos !== 'absolute' && f.s.pos !== 'fixed')
      .sort((x, y) => kol ? (x.r.t - y.r.t || x.r.l - y.r.l) : (x.r.l - y.r.l || x.r.t - y.r.t));
    const abs = fore.filter(f => f.s.pos === 'absolute');
    if (!flex && ifl.length !== 1) return nej(el, 'block med ' + ifl.length + ' barn');
    const ater = () => { alla.forEach(aterstall); aterstall(el); };
    const innerW = f => f.s.bs === 'border-box' ? f.r.w : f.r.w - f.s.px;
    const innerH = f => f.s.bs === 'border-box' ? f.r.h : f.r.h - f.s.py;

    // Inga övergångar medan rutan läggs om: en `transition` på bredd eller marginal hade ritat den
    // gamla rutan i en bildruta till och fått kontrollen nedan att mäta fel. Återställs efteråt.
    [el].concat(alla).forEach(e => satt(e, 'transition', 'none'));
    satt(el, 'width', (B - l - r) + 'px');
    satt(el, 'min-width', '0px');
    satt(el, 'max-width', 'none');
    if (fast) { satt(el, 'height', (H - t - b) + 'px'); satt(el, 'min-height', '0px'); satt(el, 'max-height', 'none'); }
    // Innerkanten står kvar där den räcker (procent i barnen räknas mot innehållsbredden), resten tas
    // av barnens marginaler.
    const np = { l: Math.max(0, pl - l), r: Math.max(0, pr - r), t: Math.max(0, pt - t), b: Math.max(0, pb - b) };
    const d = { l: pl - l - np.l, r: pr - r - np.r, t: pt - t - np.t, b: pb - b - np.b };
    satt(el, 'padding', `${np.t}px ${np.r}px ${np.b}px ${np.l}px`);
    // Procent i max-/min-bredd räknas mot rotens innehållsbredd, som krymper: de får sitt gamla värde
    // i px (level-lasbar.css kortar namnet med max-width:100 %, och det ska ske vid samma bredd).
    const innehall = B - pl - pr;
    for (const f of ifl) {
      for (const [prop, v] of [['max-width', f.maxW], ['min-width', f.minW]]) {
        if (/%$/.test(String(v))) satt(f.e, prop, (parseFloat(v) / 100 * innehall) + 'px');
      }
    }
    if (flex) {
      for (const f of ifl) {
        if (kol) {
          if (d.l) satt(f.e, 'margin-left', (f.s.ml + d.l) + 'px');
          if (d.r) satt(f.e, 'margin-right', (f.s.mr + d.r) + 'px');
        } else {
          if (d.t) satt(f.e, 'margin-top', (f.s.mt + d.t) + 'px');
          if (d.b) satt(f.e, 'margin-bottom', (f.s.mb + d.b) + 'px');
        }
      }
      const forst = ifl[0], sist = ifl[ifl.length - 1];
      if (forst) { if (kol) { if (d.t) satt(forst.e, 'margin-top', (forst.s.mt + d.t) + 'px'); } else if (d.l) satt(forst.e, 'margin-left', (forst.s.ml + d.l) + 'px'); }
      if (sist) { if (kol) { if (d.b) satt(sist.e, 'margin-bottom', (sist.s.mb + d.b) + 'px'); } else if (d.r) satt(sist.e, 'margin-right', (sist.s.mr + d.r) + 'px'); }
    } else {
      const f = ifl[0];
      if (d.l) satt(f.e, 'margin-left', (f.s.ml + d.l) + 'px');
      if (d.t) satt(f.e, 'margin-top', (f.s.mt + d.t) + 'px');
      satt(f.e, 'width', innerW(f) + 'px');
    }
    // Absolut placerade barn räknas mot rotens innerkantslåda, som flyttat (l, t) och krympt. Ett
    // synligt barn får sin gamla plats och storlek; ett dolt (videon som spelas vid nivåhöjningen)
    // har inga mått att läsa, så dess värden räknas om: procent mot den gamla rutan, och varje kant
    // flyttad lika långt som roten — `inset:0` blir alltså den gamla rutan, inte den nya.
    for (const f of abs) {
      if (f.s.disp !== 'none') {
        satt(f.e, 'left', (px(f.a.left) - l) + 'px');
        satt(f.e, 'top', (px(f.a.top) - t) + 'px');
        satt(f.e, 'right', 'auto');
        satt(f.e, 'bottom', 'auto');
        satt(f.e, 'width', f.a.width);
        satt(f.e, 'height', f.a.height);
        continue;
      }
      const varde = (v, bas) => v === 'auto' || v === '' ? null : /%$/.test(v) ? parseFloat(v) / 100 * bas : px(v);
      const kant = { left: [B, l], right: [B, r], top: [H, t], bottom: [H, b] };
      for (const sida of Object.keys(kant)) { const v = varde(f.a[sida], kant[sida][0]); if (v !== null) satt(f.e, sida, (v - kant[sida][1]) + 'px'); }
      const vb = varde(f.a.width, B), vh = varde(f.a.height, H);
      if (vb !== null) satt(f.e, 'width', vb + 'px');
      if (vh !== null) satt(f.e, 'height', vh + 'px');
    }
    if (Math.abs(el.offsetWidth - (B - l - r)) > 1) { ater(); return nej(el, 'bredd ' + el.offsetWidth); }
    // Kontroll: varje synligt barn på samma plats (i den gamla rotens px), annars lås måtten.
    // offset* är hela px: en kant med decimaler kan avrundas åt andra hållet, så toleransen är 1 px.
    const stammer = (f, n) => Math.abs(n.l + l - f.r.l) <= 1 && Math.abs(n.t + t - f.r.t) <= 1 && Math.abs(n.w - f.r.w) <= 1 && Math.abs(n.h - f.r.h) <= 1;
    for (const f of ifl) {
      const n = lada(f.e, el);
      if (Math.abs(n.w - f.r.w) >= 1) satt(f.e, 'width', innerW(f) + 'px');
      if (Math.abs(n.h - f.r.h) >= 1) satt(f.e, 'height', innerH(f) + 'px');
    }
    for (const f of ifl.concat(abs.filter(f => f.s.disp !== 'none'))) {
      const n = lada(f.e, el);
      if (!stammer(f, n)) {
        ater();
        return nej(el, 'flyttat: ' + String(f.e.className).slice(0, 30) + ' ' + JSON.stringify(f.r) + ' -> ' + JSON.stringify(n));
      }
    }
    [el].concat(alla).forEach(e => aterstallEn(e, 'transition'));
    return true;
  }

  // ===== FLYTTEN AV EN SPARAD WIDGET ================================================================
  // Var den nya rutans hörn ligger i förhållande till det gamla (det x/y betydde förut), i samma enhet
  // som w.x (rotens px; `left` multipliceras med rotens zoom). En roterad widget roterar kring rutans
  // mitt; flyttas mitten läggs (I − R)·(gammal mitt − ny mitt) till så att innehållet står kvar.
  // Skillnaden mellan mittpunkterna är ((r − l)/2, (b − t)/2) och beror inte på rutans storlek.
  function skift(k, w, z) {
    const [t, r, b, l] = k;
    let dx = l, dy = t;
    const v = tal(w.rotation, 0) * Math.PI / 180;
    if (Math.abs(v) > 1e-6) {
      const ux = (r - l) / 2, uy = (b - t) / 2, c = Math.cos(v), s = Math.sin(v);
      dx += ux - (ux * c - uy * s);
      dy += uy - (ux * s + uy * c);
    }
    // Hela pixlar på duken, som kanterna (se hel nedan). En roterad rot läggs inte på hel pixel av
    // Chrome, och där hade avrundningen flyttat innehållet upp till en halv pixel: flytten står kvar
    // med decimaler.
    if (Math.abs(v) > 1e-6) return { x: dx, y: dy };
    return { x: Math.round(dx * z) / z, y: Math.round(dy * z) / z };
  }
  // Kanterna avrundas till hela pixlar på duken, så att roten och innehållet hamnar på samma raster.
  const hel = (k, z) => k.map(v => Math.max(0, Math.round(v * z) / z));

  // ===== RITNINGEN ==================================================================================
  const widgetFor = id => { try { return state.widgets.find(x => x && String(x.id) === String(id)) || null; } catch (_) { return null; } };
  const r4 = v => Math.round(v * 10000) / 10000;
  function rita(el) {
    if (window.__vyraLadaAv || !el || el.__vyraLadaKlar || !el.dataset || !el.dataset.id) return;
    const w = widgetFor(el.dataset.id);
    if (!w) return;
    el.__vyraLadaKlar = true;
    // Podiet (playground-widgets.js) flyttar sina färdiga barn in i den nya roten vid en omritning:
    // marginalerna från förra omläggningen följer då med. Tillbaka till barnens egna värden först —
    // annars mäts den gamla layouten med dem, och en ruta som inte läggs om ritas med dem.
    barnAv(el).forEach(aterstall);
    let k = kanter(w, el);
    if (!k || k.length !== 4) return;
    const z = tal(parseFloat(getComputedStyle(el).zoom), 1) || 1;
    k = hel(k, z);
    if (k.every(v => v === 0)) return;
    if (egenBildrad(w, el) || !laggOm(el, k)) {
      // Gick rutan inte att lägga om (en layout som inte går att följa, eller podiet med ett ändrat
      // reglage i podiet eller MVP — se egenBildrad) ritas den gamla rutan — men en
      // widget som redan bär flaggan har x/y för den nya rutan, så den gamla läggs där den stod.
      if (w.lada === 1) {
        const f = skift(k, w, z);
        el.style.left = r4(tal(w.x, 0) - f.x) + 'px';
        el.style.top = r4(tal(w.y, 0) - f.y) + 'px';
      }
      return;
    }
    el.classList.add('lada-ram');
    if (w.lada === 1) return;
    // Sparad före ändringen: flytta en gång, utan save().
    const f = skift(k, w, z);
    w.x = r4(tal(w.x, 0) + f.x); w.y = r4(tal(w.y, 0) + f.y); w.lada = 1;
    el.style.left = w.x + 'px';
    el.style.top = w.y + 'px';
  }
  function svep(rotnod) {
    (rotnod || document).querySelectorAll('.canvas > .widget[data-id]').forEach(el => { try { rita(el); } catch (_) {} });
  }

  // OM EN STILMALL ELLER ETT TYPSNITT LANDAR SENT. Familjernas stilmallar länkas av media.js-svansen
  // och kan komma efter första ritningen; då mättes den gamla layouten utan dem. Kanterna och flytten
  // är konstanter och står kvar, men barnens marginaler läggs om mot den riktiga layouten.
  function omRita() {
    document.querySelectorAll('.canvas > .widget[data-id]').forEach(el => {
      if (!el.__vyraLadaKlar) return;
      // Tillbaka till den gamla layouten utan övergångar (en `transition: width` hade annars mätts
      // mitt i), sedan läggs rutan om på nytt.
      const noder = [el].concat(Array.prototype.slice.call(el.children));
      const forra = noder.map(e => [e.style.getPropertyValue('transition'), e.style.getPropertyPriority('transition')]);
      noder.forEach(e => e.style.setProperty('transition', 'none', 'important'));
      noder.forEach(aterstall);
      void el.offsetWidth;
      noder.forEach((e, i) => { if (forra[i][0]) e.style.setProperty('transition', forra[i][0], forra[i][1]); else e.style.removeProperty('transition'); });
      el.classList.remove('lada-ram'); el.__vyraLadaKlar = false;
      try { rita(el); } catch (_) {}
    });
  }
  let omRuta = 0;
  const planeraOm = () => { if (!omRuta) omRuta = requestAnimationFrame(() => { omRuta = 0; omRita(); }); };
  document.addEventListener('load', e => { const t = e.target; if (t && t.tagName === 'LINK' && /stylesheet/i.test(t.rel || '')) planeraOm(); }, true);
  try { if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', planeraOm); } catch (_) {}

  if (typeof MutationObserver === 'function' && document.body) {
    new MutationObserver(muts => {
      for (const m of muts) {
        for (const n of m.addedNodes || []) {
          if (n.nodeType !== 1) continue;
          if (n.matches && n.matches('.canvas > .widget[data-id]')) { try { rita(n); } catch (_) {} } else if (n.querySelector && n.querySelector('.canvas > .widget[data-id]')) svep(n);
        }
      }
    }).observe(document.body, { subtree: true, childList: true });
  }
  // I SAMMA STEG SOM render(): observern ovan är en mikrouppgift efter render, men handtagen
  // (widget-handles.js) förankrar motsatt kant direkt efter render vid släppet — mätt mot den hela
  // rutan krympte den sedan, och kanten flyttade sig (Gifter Level number, n-handtaget: 12 px). Därför
  // läggs rutan om redan när render() returnerar; observern tar det som ritas på annat sätt.
  try {
    if (typeof render === 'function') {
      const forraRender = render;
      render = function () { const ut = forraRender.apply(this, arguments); try { svep(); } catch (_) {} return ut; };
    }
  } catch (_) {}
  window.VyraLada = { kanter, skift, laggOm, svep, omRita, LASTX, MVP, FAN, GIFTER, PODIUM };
  svep();
})();
