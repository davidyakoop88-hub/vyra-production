// gavotimer.js — GÅVOTIMERN: en nedräkning som blir längre när tittarna skickar gåvor (David 2026-12-23).
// Egen widgettyp, templateGiftTimer, med tre utseenden i samma widget: led (Klassisk röd), flip
// (Bläddersiffror) och ren (Bara siffror).
//
// TIDEN RÄKNAS, DEN SPARAS INTE. Kvar = gtSlut + gåvotid − nu.
//   * gtSlut är ett ABSOLUT slut (epoch-ms, datorns klocka, som Boxgame-klockan) i widgetens fält, så
//     studion och OBS-länken visar samma sekund, även efter en omladdning.
//   * gåvotiden = servermålets diamanter sedan start × sekunder per mynt. Servern räknar varje gåva
//     exakt en gång (goal_runtime, metriken diamonds; medvärdsgåvor räknas inte), så en gåva som skickas
//     medan OBS laddas om försvinner inte och en återspelad händelse räknas inte två gånger.
// Livehändelsen (`vyra-live-event`) styr BARA raden "+2:00 Lina" ovanför siffrorna, aldrig tiden.
//
// ANKARET. gtBasEpok/gtBasMynt säger vad räknaren stod på när tiden senast veks in. Varje ändring i
// studion (paus, +1 min, ny tid per mynt) viker in: gåvotiden läggs i gtSlut och ankaret flyttas.
// EPOKEN. Servern nollar räknaren när en ny sändning börjar (epoch + 1). Varje sida minns därför talet
// per epok (LAGRING), annars hade tiden hoppat bakåt om TikTok-sändningen bryts och startas om.
// NOLL ÄR NOLL. När tiden varit slut i NAD_MS låses timern; en senare gåva väcker den inte. Streamern
// kan alltid lägga till tid för hand (nytt ankare).
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraGavotimer) return;

  const TYP = 'templateGiftTimer';
  const OVERLAY = new URLSearchParams(location.search).has('overlay');
  const BREDD = 560, NAD_MS = 3000, FARSKT_MS = 15000, VISA_MS = 3500, VISA_KO_MS = 1300, MAX_KO = 6;
  const MAX_MS = (99 * 3600 + 59 * 60 + 59) * 1000;
  const LAGRING = 'vyra-gavotimer';
  const MODELLER = Object.freeze([['led', 'Klassisk röd', '#ff4438'], ['flip', 'Bläddersiffror', '#f6f4ef'], ['ren', 'Bara siffror', '#ffffff']]);
  const nu = () => Date.now();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const modell = w => MODELLER.find(m => m[0] === w.gtModell) || MODELLER[0];
  const farg = w => /^#[0-9a-f]{6}$/i.test(String(w.gtFarg || '')) ? w.gtFarg : modell(w)[2];
  const startMs = w => klamp(w.gtStartMin, 1, 5999, 60) * 60000;
  const perMynt = w => klamp(w.gtSekPerMynt, 0, 3600, 1);
  const takMs = w => { const tim = klamp(w.gtMaxTim, 0, 99, 0); return tim ? Math.max(0, tim * 3600000 - startMs(w)) : Infinity; };

  // ---------- sidans minne: talet per epok, och om timern gått ut ----------
  let minne = {};
  try { const m = JSON.parse(localStorage.getItem(LAGRING) || '{}'); if (m && typeof m === 'object') minne = m; } catch (_) {}
  const post = id => { const p = minne[id]; return p && typeof p === 'object' && p.epoker ? p : (minne[id] = { epoker: {}, klar: 0 }); };
  const sparaMinne = () => {
    try {
      const finns = new Set(widgetar().map(w => String(w.id)));
      for (const id of Object.keys(minne)) if (!finns.has(id)) delete minne[id];
      localStorage.setItem(LAGRING, JSON.stringify(minne));
    } catch (_) {}
  };
  const widgetar = () => { try { return state && Array.isArray(state.widgets) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const mal = w => { try { return window.VyraGoals?.read?.(w.id) || null; } catch (_) { return null; } };
  function lasMal(w) {
    const m = mal(w); if (!m || !Number.isFinite(m.epoch)) return null;
    const mynt = Number.isFinite(m.progress) ? m.progress : 0;
    const p = post(w.id);
    if (p.epoker[m.epoch] !== mynt) { p.epoker[m.epoch] = mynt; sparaMinne(); }
    return { epok: m.epoch, mynt };
  }
  // Diamanterna sedan ankaret, summerade över epokerna.
  function nyaMynt(w) {
    if (w.gtBasEpok == null) return 0;
    let summa = 0;
    for (const [e, mynt] of Object.entries(post(w.id).epoker)) {
      if (Number(e) < w.gtBasEpok) continue;
      summa += Math.max(0, mynt - (Number(e) === w.gtBasEpok ? Number(w.gtBasMynt) || 0 : 0));
    }
    return summa;
  }

  // ---------- tiden ----------
  // aktiv: rondens gåvor räknas (startad och inte återställd). kor: tiden går. slut: noll och låst.
  function lage(w, t = nu()) {
    const aktiv = w.gtAktiv === true, kor = aktiv && w.gtKor === true;
    if (aktiv) lasMal(w);
    const redan = Math.max(0, Number(w.gtTillagtMs) || 0);
    const ny = aktiv ? Math.max(0, Math.min(nyaMynt(w) * perMynt(w) * 1000, takMs(w) - redan)) : 0;
    const bas = !aktiv ? startMs(w) : kor ? (Number(w.gtSlut) || 0) - t : Number(w.gtKvarMs) || 0;
    const kvar = Math.min(MAX_MS, Math.max(0, bas + ny));
    const last = kor && post(w.id).klar === w.gtAnkare && !!w.gtAnkare;
    return { aktiv, kor, kvarMs: last ? 0 : kvar, nyMs: ny, tillagtMs: redan + ny, hel: startMs(w) + redan + ny, slut: aktiv && (last || kvar <= 0), last };
  }
  const nollSedan = new Map();
  // Låset sätts först när sidan sett serverns tal: utan det ser en nyladdad sida ut att stå på noll.
  function lasVidNoll(w, l, t) {
    if (!l.kor || l.last || l.kvarMs > 0) { nollSedan.delete(w.id); return; }
    if (window.VyraGoals && window.VyraGoals.isReady && !window.VyraGoals.isReady() && w.gtBasEpok != null) return;
    if (!nollSedan.has(w.id)) nollSedan.set(w.id, t);
    if (t - nollSedan.get(w.id) >= NAD_MS) { post(w.id).klar = w.gtAnkare; sparaMinne(); }
  }
  const sekunder = ms => Math.ceil(ms / 1000);
  const delar = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
  const tva = n => String(n).padStart(2, '0');
  function tidText(s) { const [h, m, k] = delar(s); return h ? `${h}:${tva(m)}:${tva(k)}` : `${m}:${tva(k)}`; }
  const plusText = ms => '+' + tidText(Math.max(1, Math.round(ms / 1000)));

  // ---------- utseendena ----------
  const SEGMENT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const vag = (x, y) => `${x + 7},${y} ${x + 45},${y} ${x + 52},${y + 7} ${x + 45},${y + 14} ${x + 7},${y + 14} ${x},${y + 7}`;
  const lod = (x, y) => `${x},${y + 7} ${x + 7},${y} ${x + 14},${y + 7} ${x + 14},${y + 45} ${x + 7},${y + 52} ${x},${y + 45}`;
  const FORM = { a: vag(9, 0), g: vag(9, 56), d: vag(9, 112), f: lod(0, 8), b: lod(56, 8), e: lod(0, 66), c: lod(56, 66) };
  function ledHtml(txt) {
    let x = 0, ut = '';
    for (const c of txt) {
      if (c === ':') { ut += `<g transform="translate(${x})"><rect x="2" y="34" width="14" height="14" rx="3"/><rect x="2" y="80" width="14" height="14" rx="3"/></g>`; x += 34; continue; }
      ut += `<g transform="translate(${x})" data-siffra="${c}">${Object.keys(FORM).map(k => `<polygon data-s="${k}" points="${FORM[k]}"${SEGMENT[c].includes(k) ? ' class="gt-tand"' : ''}/>`).join('')}</g>`; x += 88;
    }
    return `<div class="gt-led"><svg viewBox="-4 -4 ${x - 6} 134" aria-hidden="true"><g transform="skewX(-5) translate(8)">${ut}</g></svg></div>`;
  }
  const halvor = c => `<div class="gt-halva gt-upp">${c}</div><div class="gt-halva gt-ner">${c}</div>`;
  const flipHtml = txt => `<div class="gt-flip">${txt.split(':').map((par, i) => `<div><div class="gt-par">${[...par].map(c => `<div class="gt-kort" data-siffra="${c}">${halvor(c)}</div>`).join('')}</div><div class="gt-etikett">${['TIM', 'MIN', 'SEK'][i]}</div></div>`).join('')}</div>`;
  const fast = s => delar(s).map(tva).join(':');
  const andel = l => l.hel > 0 ? Math.min(1, l.kvarMs / l.hel) : 0;
  function klockHtml(w, l) {
    const s = sekunder(l.kvarMs), m = modell(w)[0];
    if (m === 'led') return ledHtml(fast(s));
    if (m === 'flip') return flipHtml(fast(s));
    return `<div class="gt-ren">${tidText(s)}</div><div class="gt-rad"><div style="transform:scaleX(${andel(l).toFixed(4)})"></div></div>`;
  }
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const l = lage(w), bredd = klamp(w.width, 80, 1200, 300);
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const g = visas.get(String(w.id));
    return `<div class="widget vyra-gavotimer gt-${modell(w)[0]}-modell${l.slut ? ' gt-slut' : ''}${valt ? ' selected' : ''}" data-id="${esc(w.id)}" `
      + `style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;width:${bredd}px;z-index:${Number(w.layer) || 1};--gt-z:${(bredd / BREDD).toFixed(4)};--gt-farg:${farg(w)}">`
      + `<div class="gt-vard" role="timer" aria-label="Tid kvar"><div class="gt-gava${g ? ' gt-syns' : ''}">${g ? gavaHtml(g) : ''}</div><div class="gt-klocka">${klockHtml(w, l)}</div></div>${valt ? '<span class="resize-handle">↘</span>' : ''}</div>`;
  };

  // Bara det som ändrats skrivs: en siffra i taget, utan render().
  function visa(rot, w, l) {
    if (rot.classList.contains('gt-slut') !== l.slut) rot.classList.toggle('gt-slut', l.slut);
    const s = sekunder(l.kvarMs), m = modell(w)[0], klocka = rot.querySelector('.gt-klocka');
    if (!klocka) return;
    if (m === 'ren') {
      const el = klocka.querySelector('.gt-ren'), stapel = klocka.querySelector('.gt-rad div'), txt = tidText(s);
      if (el && el.textContent !== txt) el.textContent = txt;
      const skala = `scaleX(${andel(l).toFixed(4)})`;
      if (stapel && stapel.style.transform !== skala) stapel.style.transform = skala;
      return;
    }
    const siffror = fast(s).replace(/:/g, '');
    klocka.querySelectorAll('[data-siffra]').forEach((el, i) => {
      const c = siffror[i], fore = el.dataset.siffra;
      if (c === undefined || c === fore) return;
      el.dataset.siffra = c;
      if (m === 'led') el.querySelectorAll('polygon').forEach(p => p.classList.toggle('gt-tand', SEGMENT[c].includes(p.dataset.s)));
      // Övre halvan visar redan nya siffran, den gamla fäller ner och den nya undre halvan landar.
      else el.innerHTML = `<div class="gt-halva gt-upp">${c}</div><div class="gt-halva gt-ner">${fore}</div><div class="gt-halva gt-upp gt-blad">${fore}</div><div class="gt-halva gt-ner gt-blad">${c}</div>`;
    });
  }

  // ---------- gåvoraden ----------
  const visas = new Map(), ko = new Map();     // widget-id → posten som syns / kön
  const gavaHtml = g => `${g.bild ? `<img src="${esc(g.bild)}" alt="">` : ''}<div class="gt-plus">${esc(g.plus)}</div><div class="gt-namn">${esc(g.namn)}</div>`;
  const rotFor = id => document.querySelector(`.vyra-gavotimer[data-id="${String(id).replace(/["\\]/g, '\\$&')}"]`);
  function malaGava(id) {
    const el = rotFor(id)?.querySelector('.gt-gava'); if (!el) return;
    const g = visas.get(id);
    if (!g) { el.classList.remove('gt-syns'); return; }     // innehållet står kvar medan raden tonas ut
    el.classList.remove('gt-syns'); el.innerHTML = gavaHtml(g); void el.offsetWidth; el.classList.add('gt-syns');
    const bild = el.querySelector('img'); if (bild) bild.onerror = () => bild.remove();
  }
  function koaGava(id, g) {
    const lista = ko.get(id) || []; lista.push(g); if (lista.length > MAX_KO) lista.splice(0, lista.length - MAX_KO);
    ko.set(id, lista); gavotakt(nu());
  }
  function gavotakt(t) {
    for (const w of widgetar()) {
      const id = String(w.id), g = visas.get(id), lista = ko.get(id) || [];
      if (g && t - g.fran < (lista.length ? VISA_KO_MS : VISA_MS)) continue;
      if (lista.length) { visas.set(id, { ...lista.shift(), fran: t }); malaGava(id); }
      else if (g) { visas.delete(id); malaGava(id); }
    }
  }
  function gavobild(e) {
    const namn = e.giftName || e.gift || '';
    let traff = null; try { traff = window.VyraGiftImages?.resolve?.(namn); } catch (_) {}
    const url = String((traff && traff.file) || e.giftImage || '');
    return typeof VyraSafe !== 'undefined' && VyraSafe.src ? VyraSafe.src(url) : url;
  }
  function taGava(e, t = nu()) {
    if (!e || String(e.type || '').toLowerCase() !== 'gift' || e.tillVarden === false) return;
    const at = Number(e.at || (e.timestamp && Date.parse(e.timestamp)));
    let klocka = t; try { klocka = window.VyraLive?.klocka?.()?.serverNu?.() ?? t; } catch (_) {}
    if (Number.isFinite(at) && at > 0 && klocka - at > FARSKT_MS) return;          // uppspelad historik
    const antal = Math.max(1, Number(e.count ?? e.repeatCount) || 1);
    const mynt = Number(e.value) > 0 ? Number(e.value) : (Number(e.diamondCount) || 0) * antal;
    for (const w of widgetar()) {
      const l = lage(w, t), ms = mynt * perMynt(w) * 1000;
      if (w.hidden || !l.aktiv || l.slut || ms < 500 || l.tillagtMs >= takMs(w)) continue;
      koaGava(String(w.id), { bild: gavobild(e), plus: plusText(ms), namn: String(e.nickname || e.displayName || e.username || 'Någon').slice(0, 40) });
    }
  }
  window.addEventListener('vyra-live-event', ev => taGava(ev && ev.detail));

  // ---------- tickern ----------
  function tick() {
    const lista = widgetar(); if (!lista.length) return;
    const t = nu();
    for (const w of lista) {
      const l = lage(w, t);
      lasVidNoll(w, l, t);
      if (!OVERLAY && l.aktiv && w.gtBasEpok == null) {
        // Startad utan kontakt med servern: ankra på det första tal som kommer.
        const m = lasMal(w); if (m) { w.gtBasEpok = m.epok; w.gtBasMynt = m.mynt; skicka(); }
      }
      const rot = rotFor(w.id); if (rot) visa(rot, w, l);
    }
    gavotakt(t);
    if (!OVERLAY) panelTid();
  }
  setInterval(tick, 100);

  // ---------- studions styrning ----------
  // Ett knapptryck skickas direkt, efter att save() hunnit skriva (samma skäl som i boxgame-klocka.js).
  function skicka() {
    const sparat = typeof save === 'function' ? save() : null;
    Promise.resolve(sparat).then(() => window.VyraCloudSync?.push?.()).catch(() => {});
  }
  const rita = () => { if (typeof render === 'function') render(); };
  function ankra(w) {
    const m = lasMal(w), klar = !!(window.VyraGoals && window.VyraGoals.isReady && window.VyraGoals.isReady());
    w.gtBasEpok = m ? m.epok : klar ? 0 : null;             // klar men utan rad: servern har inget räknat än
    w.gtBasMynt = m ? m.mynt : 0;
    w.gtAnkare = Math.max(nu(), (Number(w.gtAnkare) || 0) + 1);
  }
  // Viker in gåvotiden i fälten, så att ändringen inte räknar om tid som redan lagts till.
  function vik(w, t = nu()) {
    const l = lage(w, t);
    if (!l.aktiv) return l;
    w.gtTillagtMs = l.tillagtMs; w.gtKvarMs = l.kvarMs;
    if (l.kor) w.gtSlut = t + l.kvarMs;
    ankra(w);
    return l;
  }
  function andra(w, fn) { const l = lage(w); if (l.aktiv && !l.slut) vik(w); fn(); skicka(); rita(); }
  function styr(w, vad, ms) {
    const t = nu(), l = lage(w, t);
    if (vad === 'start') {
      if (l.aktiv && !l.slut) { vik(w, t); w.gtSlut = t + w.gtKvarMs; w.gtKor = true; }
      else { ankra(w); Object.assign(w, { gtAktiv: true, gtKor: true, gtTillagtMs: 0, gtKvarMs: startMs(w), gtSlut: t + startMs(w) }); }
    } else if (vad === 'paus') { vik(w, t); w.gtKor = false; w.gtSlut = 0; }
    else if (vad === 'nollstall') Object.assign(w, { gtAktiv: false, gtKor: false, gtSlut: 0, gtKvarMs: 0, gtTillagtMs: 0 });
    else if (vad === 'mer') {
      if (!l.aktiv || (l.slut && ms < 0)) return;
      vik(w, t);
      const kvar = Math.min(MAX_MS, Math.max(1000, l.kvarMs + ms));
      w.gtKvarMs = kvar; if (w.gtKor) w.gtSlut = t + kvar;
    }
    skicka(); rita();
  }
  // Starten hämtar serverns tal först, så att kvällens tidigare gåvor inte räknas in.
  async function starta(w) {
    try { await Promise.race([window.VyraGoals?.refresh?.(), new Promise(r => setTimeout(r, 1500))]); } catch (_) {}
    const nuv = widgetar().find(x => x.id === w.id); if (nuv) styr(nuv, 'start');
  }
  // ▶ Testa widget: visar gåvoraden i studion. Tiden och OBS rörs inte.
  function testa(w) {
    const ros = 30, ms = Math.max(1000, ros * perMynt(w) * 1000);
    ko.delete(String(w.id)); visas.delete(String(w.id));
    koaGava(String(w.id), { bild: gavobild({ giftName: 'Rose' }), plus: plusText(ms), namn: 'Lina' });
  }
  const knappText = l => l.kor && !l.slut ? 'Pausa' : l.slut ? 'Starta om' : l.aktiv ? 'Fortsätt' : 'Starta';
  function panelTid() {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return;
    const l = lage(w), satt = (id, txt) => { const el = document.querySelector(id); if (el && el.textContent !== txt) el.textContent = txt; };
    satt('#gtPanelTid', tidText(sekunder(l.kvarMs))); satt('#gtStart', knappText(l)); satt('#gtTillagt', tillagtText(l));
  }
  const tillagtText = l => 'Gåvorna har gett ' + tidText(Math.round(l.tillagtMs / 1000));
  const exempel = w => [['Ros', 1], ['100 mynt', 100], ['1 000 mynt', 1000]].map(([n, m]) => `${n}: ${plusText(m * perMynt(w) * 1000)}`).join(' · ');

  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const l = lage(w), m = modell(w)[0], tot = startMs(w) / 60000;
    return `<h3>GÅVOTIMER</h3><div class="template-badge">GÅVOR GER MER TID</div><div hidden><input id="pt" value="Gåvotimer"><input id="pv" value=""></div>`
      + `<div class="property-group"><h4>TEST</h4><button type="button" id="gtTesta">▶ Testa widget</button><small id="gtTestaInfo">Visar en gåva här i studion. Tiden ändras inte.</small></div>`
      // Panelramen (vyra-paket-panel.js) flyttar blocken till sina sektioner med id:t.
      + `<div class="property-group gt-panel"><h4>TIDEN</h4><div id="gtBlockTid" class="gt-panel"><div class="gt-paneltid" id="gtPanelTid">${tidText(sekunder(l.kvarMs))}</div>`
      + `<div class="gt-knappar"><button type="button" id="gtStart" class="gt-primar">${knappText(l)}</button><button type="button" id="gtNollstall">Återställ</button></div>`
      + `<div class="gt-knappar"><button type="button" data-gt-mer="-60000"${l.aktiv ? '' : ' disabled'}>−1 min</button><button type="button" data-gt-mer="60000"${l.aktiv ? '' : ' disabled'}>+1 min</button><button type="button" data-gt-mer="300000"${l.aktiv ? '' : ' disabled'}>+5 min</button></div>`
      + `<small id="gtTillagt">${tillagtText(l)}</small>`
      + `<label>Starttid, timmar<input id="gtTim" type="number" min="0" max="99" value="${Math.floor(tot / 60)}"${l.aktiv ? ' disabled' : ''}></label>`
      + `<label>Starttid, minuter<input id="gtMin" type="number" min="0" max="59" value="${tot % 60}"${l.aktiv ? ' disabled' : ''}></label></div></div>`
      + `<div class="property-group"><h4>GÅVOR</h4><div id="gtBlockGavor"><small class="pk-under">Gåvor</small>`
      + `<label>Sekunder per mynt<input id="gtPerMynt" type="text" inputmode="decimal" value="${String(perMynt(w)).replace('.', ',')}"></label><small id="gtExempel">${exempel(w)}</small>`
      + `<label>Längsta tid totalt (timmar)<input id="gtMax" type="number" min="0" max="99" value="${klamp(w.gtMaxTim, 0, 99, 0)}"></label><small>0 = ingen gräns. Gåvor till medvärdar räknas inte.</small></div></div>`
      + `<div class="property-group"><h4>DESIGN</h4><label>Utseende<select id="gtModell">${MODELLER.map(x => `<option value="${x[0]}"${x[0] === m ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label>`
      + `<label>Sifferfärg<input id="gtFarg" type="color" value="${farg(w)}"></label></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${Number(w.width) || 300}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div><button class="delete" id="del">Ta bort</button>`;
  };

  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-gt-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'gt-katalog'; sek.innerHTML = '<h4>GÅVOTIMER</h4>';
    MODELLER.forEach(([id, namn]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.gtSkapa = id; b.dataset.catalogKey = 'catalog:vyrapaket:timer:' + id;
      b.innerHTML = `<i class="vyra-pro-icon">◷</i><span><b>Gåvotimer · ${namn}</b><small>Nedräkning · gåvor ger mer tid</small></span>`;
      b.onclick = () => {
        if (!window.VyraWidgets || typeof state === 'undefined') return;
        const w = window.VyraWidgets.create('catalog:vyrapaket:timer:' + id);
        state.widgets.push(w); selected = w.id;
        if (typeof save === 'function') save(); rita();
        if (typeof toast === 'function') toast('Gåvotimer skapad');
      };
      sek.append(b);
    });
    cat.append(sek);
  }

  const oldBind = bind;
  bind = function () {
    oldBind();
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    katalog();
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return;
    const pa = (id, ev, fn) => { const el = document.querySelector(id); if (el) el[ev] = fn; };
    // save() kan byta ut state mot en ny kopia: varje tryck slår därför upp widgeten på nytt.
    const id = w.id, W = () => widgetar().find(x => x.id === id) || w;
    pa('#gtTesta', 'onclick', () => testa(W()));
    pa('#gtStart', 'onclick', () => { const n = W(), l = lage(n); if (l.kor && !l.slut) styr(n, 'paus'); else starta(n); });
    pa('#gtNollstall', 'onclick', () => styr(W(), 'nollstall'));
    document.querySelectorAll('[data-gt-mer]').forEach(b => { b.onclick = () => styr(W(), 'mer', Number(b.dataset.gtMer)); });
    const starttid = () => {
      const tim = Math.round(klamp(document.querySelector('#gtTim')?.value, 0, 99, 0)), min = Math.round(klamp(document.querySelector('#gtMin')?.value, 0, 59, 0));
      W().gtStartMin = Math.max(1, tim * 60 + min); skicka(); rita();
    };
    pa('#gtTim', 'onchange', starttid); pa('#gtMin', 'onchange', starttid);
    pa('#gtPerMynt', 'onchange', e => { const n = W(); andra(n, () => { n.gtSekPerMynt = Math.round(klamp(String(e.target.value).trim().replace(',', '.'), 0, 3600, perMynt(n)) * 100) / 100; }); });
    pa('#gtMax', 'onchange', e => { const n = W(); andra(n, () => { n.gtMaxTim = Math.round(klamp(e.target.value, 0, 99, 0)); }); });
    pa('#gtModell', 'onchange', e => { const n = W(), fore = modell(n)[2]; n.gtModell = e.target.value; if (String(n.gtFarg).toLowerCase() === fore) n.gtFarg = ''; skicka(); rita(); });
    pa('#gtFarg', 'oninput', e => { const n = W(); n.gtFarg = e.target.value; rotFor(id)?.style.setProperty('--gt-farg', farg(n)); if (typeof save === 'function') save(); });
  };

  window.VyraGavotimer = Object.freeze({ typ: TYP, MODELLER, NAD_MS, lage, styr, starta, testa, taGava, visa, tick, tidText, plusText, nyaMynt });
  try { rita(); } catch (_) {}
})();
