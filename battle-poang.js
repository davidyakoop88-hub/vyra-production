// battle-poang.js — MATCHPOÄNG: din poäng, tiden och motståndarens poäng på en rad (David 2026-12-23).
// Bara siffror: ingen bakgrund, inget foto, inget namn. Poängen lutar och tiden står rakt, så att de inte
// blandas ihop. Användaren väljer de tre färgerna, tidens utseende (bpfTidStil) och om båda poängen eller bara
// motståndarens ska synas (bpfVisa).
//
// TVÅ KÄLLOR:
//   * `vyra-matchpoang` — poängen, högst en gång i sekunden (tiktok-bridge/matchpuls.js).
//   * `vyra-live-event` — `battle` säger när matchen är slut.
//
// SYNS BARA UNDER EN MATCH. I OBS är widgeten osynlig tills första poängen kommit och 8 s efter slutet.
// I studion visas ett exempel, så att den går att placera. Exemplet når aldrig OBS.
//
// SAMMA TAL KAN KOMMA TVÅ VÄGAR (VYRA Desktop direkt, molnet några sekunder senare). Poängen i en match
// går bara uppåt, så det högsta talet gäller, och klockan följer den kopia som säger att minst är kvar.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraBattlePoang) return;

  const TYP = 'templateBattleScore';
  const OVERLAY = new URLSearchParams(location.search).has('overlay');
  const BREDD = 360, EFTER_MS = 8000, TYST_MS = 360000, FARSKT_MS = 15000;
  const SLUT = /(end|finish|over|settle|result|punish|complete|close)/;
  const FARGER = [['bpfVi', '--bp-vi', '#35bdff'], ['bpfDe', '--bp-de', '#ff4040'], ['bpfTid', '--bp-tid', '#ffffff']];
  const STILAR = [['mork', 'Mörk bricka'], ['ljus', 'Ljus bricka'], ['klocka', 'Liten klocka'], ['streck', 'Streck emellan'], ['ingen', 'Ingen tid']];
  // Siffrornas utseende (David 2026-12-27): lutande som från början, eller breda, raka och vita med mörk kant.
  const SIFFROR = [['lutande', 'Lutande'], ['bred', 'Breda och raka']];
  const VISA = [['bada', 'Båda poängen'], ['de', 'Bara motståndarens poäng']];
  const val = (lista, v) => lista.some(x => x[0] === v) ? v : lista[0][0];
  // Mörk eller vit text på den ljusa brickan, beroende på vilken färg användaren valt åt tiden.
  const textPa = f => { const n = parseInt(f.slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 140 ? '#07080d' : '#ffffff'; };
  const nu = () => Date.now();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const farg = (v, f) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : f;
  // Breda siffror är vita när bara motståndarens poäng syns och ingen färg är vald. Med båda behövs två färger.
  const stdFarg = (w, falt, std) => falt === 'bpfDe' && w.bpfSiffror === 'bred' && w.bpfVisa === 'de' ? '#ffffff' : std;
  const TYPSNITT = 'https://fonts.googleapis.com/css2?family=Unbounded:wght@700;800&display=swap';
  function hamtaTypsnitt() {
    if (document.querySelector('link[data-bp-typsnitt]')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = TYPSNITT; l.dataset.bpTypsnitt = '1'; document.head.append(l);
  }
  const talText = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const tidText = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const widgetar = () => { try { return state && Array.isArray(state.widgets) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };

  // ---------- matchen ----------
  let match = null;                                        // { id, us, them, slutAt, startad, klar }
  const avslutade = new Map();                             // matchens id → när den tog slut
  const nyMatch = (id, t) => ({ id, us: null, them: null, slutAt: 0, startad: t, klar: 0, dold: null, dimmaTill: 0, gammal: false });
  const heltal = v => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null; };

  function taPoang(d, t = nu()) {
    const id = String((d && d.battleId) || ''), us = heltal(d && d.scoreUs), them = heltal(d && d.scoreThem);
    if (!id || us == null || them == null) return false;
    // En sen kopia av en match som redan är slut får rätta slutställningen, men aldrig tända widgeten igen.
    if (avslutade.has(id) && !(match && match.id === id)) return false;
    if (!match || match.id !== id) match = nyMatch(id, t);
    match.us = Math.max(match.us || 0, us); match.them = Math.max(match.them || 0, them);
    const kvar = Number(d.remainingSec);
    if (kvar > 0) { const slut = t + kvar * 1000; match.slutAt = match.slutAt ? Math.min(match.slutAt, slut) : slut; }
    // Under dimman skickar VYRA Desktop motståndarens poäng i egna fält. Bara widgetar med reglaget läser dem.
    const dimma = Number(d.mistSec), dold = heltal(d.mistScore);
    if (dimma > 0 && dold != null) { match.dimmaTill = t + Math.min(dimma, 120) * 1000; match.dold = Math.max(match.dold || 0, dold); match.gammal = d.mistOld === true; }
    return true;
  }
  function taHandelse(e, t = nu()) {
    if (String((e && e.type) || '').toLowerCase() !== 'battle') return;
    const at = Number(e.at || (e.timestamp && Date.parse(e.timestamp)));
    let klocka = t; try { klocka = window.VyraLive?.klocka?.()?.serverNu?.() ?? t; } catch (_) {}
    if (Number.isFinite(at) && at > 0 && klocka - at > FARSKT_MS) return;          // uppspelad historik
    const id = String(e.battleId || '');
    if (!SLUT.test(String(e.battleStatus || '').toLowerCase())) return;
    if (id) { avslutade.set(id, t); if (avslutade.size > 50) avslutade.delete(avslutade.keys().next().value); }
    if (match && !match.klar && (!id || id === match.id)) { match.klar = t; avslutade.set(match.id, t); }
  }
  window.addEventListener('vyra-matchpoang', ev => { taPoang(ev && ev.detail); tick(); });
  window.addEventListener('vyra-live-event', ev => taHandelse(ev && ev.detail));

  const EXEMPEL = { us: 12480, them: 9130, sek: 204, klar: false, dold: null, dimma: false, gammal: false };
  // Det som ska synas nu, eller null när ingen match pågår.
  function lage(t = nu()) {
    if (prov) return provLage(t);
    const m = match;
    if (m && m.us != null) {
      const dod = m.klar ? t - m.klar > EFTER_MS : m.slutAt ? t - m.slutAt > 30000 : t - m.startad > TYST_MS;
      const dimma = !m.klar && m.dimmaTill > t;
      if (!dod) return { id: m.id, us: m.us, them: m.them, klar: !!m.klar, dold: m.dold, dimma, gammal: dimma && m.gammal,
        sek: m.klar || !m.slutAt ? null : Math.max(0, Math.ceil((m.slutAt - t) / 1000)) };
    }
    return OVERLAY ? null : EXEMPEL;
  }

  // ---------- ▶ Testa widget: en låtsasmatch på 20 s, bara i studion ----------
  let prov = null;
  const PROV = [[0, 0, 0], [2, 1200, 2600], [5, 5400, 6100], [8, 9800, 14900], [11, 24100, 21700], [14, 31500, 33800], [17, 41200, 38050], [99, 41200, 38050]];
  function provLage(t) {
    const s = (t - prov) / 1000;
    if (s > 23) { prov = null; return lage(t); }
    const steg = PROV.filter(p => p[0] <= s).pop();
    return { us: steg[1], them: steg[2], klar: s >= 20, sek: s >= 20 ? null : Math.max(0, Math.ceil(20 - s)), dold: null, dimma: s >= 9 && s < 20, gammal: false };
  }
  function testa() { prov = nu(); visade.clear(); tick(); }

  // ---------- ritningen ----------
  // Samma storlek på båda talen, efter det längsta: raden ryms alltid i sin bredd.
  const em = txt => [...txt].reduce((a, c) => a + (c === '\u00a0' ? .2 : .5), 0);
  const emBred = txt => [...txt].reduce((a, c) => a + (c === '\u00a0' ? .34 : .8), 0);
  const storlek = (a, b, bara, bred) => bred ? Math.min(bara ? 72 : 48, Math.floor((bara ? 345 : 118) / (bara ? emBred(b) : Math.max(emBred(a), emBred(b))))) : Math.min(48, Math.floor(bara ? 225 / em(b) : 118 / Math.max(em(a), em(b))));
  const KLOCKA = (() => { const d = '<circle cx="12" cy="13" r="8.5"/><path d="M12 13V8.5M9.5 1.5h5"/>'; return `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" aria-hidden="true"><g stroke="#07080d" stroke-width="6.5">${d}</g><g stroke="currentColor" stroke-width="3">${d}</g></svg>`; })();
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const bredd = klamp(w.width, 80, 1200, 300), valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const stil = val(STILAR, w.bpfTidStil), bred = val(SIFFROR, w.bpfSiffror) === 'bred';
    if (bred) hamtaTypsnitt();
    return `<div class="widget vyra-battlepoang bp-stil-${stil}${val(VISA, w.bpfVisa) === 'de' ? ' bp-bara-de' : ''}${bred ? ' bp-bred' : ''}${lage() ? '' : ' bp-dold'}${valt ? ' selected' : ''}" data-id="${esc(w.id)}" `
      + `style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;width:${bredd}px;z-index:${Number(w.layer) || 1};--bp-z:${(bredd / BREDD).toFixed(4)};${FARGER.map(([falt, v, std]) => v + ':' + farg(w[falt], stdFarg(w, falt, std))).join(';')};--bp-tidtext:${textPa(farg(w.bpfTid, '#ffffff'))}">`
      + `<div class="bp-rad" role="group" aria-label="Matchpoäng"><span class="bp-tal bp-vi"></span><span class="bp-tid">${stil === 'klocka' ? KLOCKA : ''}<b></b></span><span class="bp-tal bp-de"></span></div>${w.bpfDimma ? '<div class="bp-dimma"><span>Dimma</span></div>' : ''}${valt ? '<span class="resize-handle">↘</span>' : ''}</div>`;
  };
  const satt = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };

  // Talen räknas upp mot det nya värdet på högst en halv sekund (1,3 s före 2026-12-29: siffran kom för sent). Minnet ligger per widget, så en omritning börjar inte om från noll.
  const visade = new Map();
  function visa(rot, id, l) {
    const dimma = !!(l && l.dimma && rot.querySelector('.bp-dimma'));
    rot.classList.toggle('bp-i-dimma', dimma); rot.classList.toggle('bp-gammal', dimma && l.gammal);
    rot.classList.toggle('bp-dold', !l);
    if (!l) { visade.delete(id); return; }
    const mal = [l.us, l.dold != null && rot.querySelector('.bp-dimma') ? Math.max(l.them, l.dold) : l.them], v = visade.get(id) || (prov ? [0, 0] : mal.slice());
    visade.set(id, v);
    for (const i of [0, 1]) { const kvar = mal[i] - v[i]; v[i] = Math.abs(kvar) < Math.max(3, mal[i] * .001) ? mal[i] : v[i] + kvar * .75; }
    const txt = v.map(talText), px = storlek(...txt, rot.classList.contains('bp-bara-de'), rot.classList.contains('bp-bred')) + 'px';
    rot.querySelectorAll('.bp-tal').forEach((el, i) => { satt(el, txt[i]); if (el.style.fontSize !== px) el.style.fontSize = px; });
    satt(rot.querySelector('.bp-tid b'), l.sek == null ? '' : tidText(l.sek));
    rot.classList.toggle('bp-utan-tid', l.sek == null);
  }
  function tick() {
    if (!widgetar().length) return;
    const l = lage();
    document.querySelectorAll('.vyra-battlepoang[data-id]').forEach(rot => visa(rot, rot.dataset.id, l));
  }
  setInterval(tick, 100);

  // POÄNGEN UNDER DIMMA (David 2026-12-27) hämtas av VYRA Desktop (electron-app/battle-fonster.js). Studion säger till
  // appen medan en Matchpoäng har reglaget på; utan det öppnas aldrig motståndarens live.
  function sagTill() {
    if (OVERLAY || !['127.0.0.1', 'localhost'].includes(location.hostname) || !widgetar().some(w => w.bpfDimma)) return;
    fetch('/api/battle?dimma=1', { cache: 'no-store' }).catch(() => {});
  }
  setInterval(sagTill, 30000); setTimeout(sagTill, 4000);

  // ---------- panelen och katalogen ----------
  const rita = () => { if (typeof render === 'function') render(); };
  const valjare = (id, lista, w) => `<select id="${id}">${lista.map(x => `<option value="${x[0]}"${x[0] === val(lista, w[id]) ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>`;
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    return `<h3>MATCHPOÄNG</h3><div class="template-badge">POÄNG OCH TID</div><div hidden><input id="pt" value="Matchpoäng"><input id="pv" value=""></div>`
      + `<div class="property-group"><h4>TESTA</h4><button type="button" id="bpfTesta">▶ Testa widget</button><small id="bpfTestaInfo">Spelar en låtsasmatch här i studion. OBS påverkas inte.</small></div>`
      + `<div class="property-group"><h4>INNEHÅLL</h4><small id="bpfInfo">Syns i OBS bara under en match.</small><label>Visa${valjare('bpfVisa', VISA, w)}</label><label><input id="bpfDimma" type="checkbox"${w.bpfDimma ? ' checked' : ''}> Visa motståndarens poäng under dimma</label><small id="bpfDimmaInfo">VYRA Desktop måste vara öppen, och TikTok måste skicka poängen. Kan bryta mot TikToks regler – på egen risk.</small></div>`
      + `<div class="property-group"><h4>DESIGN</h4><label>Siffrornas utseende${valjare('bpfSiffror', SIFFROR, w)}</label><label>Tidens utseende${valjare('bpfTidStil', STILAR, w)}</label>${FARGER.map(([falt, , std], i) => `<label>${['Din färg', 'Motståndarens färg', 'Tidens färg'][i]}<input id="${falt}" type="color" value="${farg(w[falt], stdFarg(w, falt, std))}"></label>`).join('')}</div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${Number(w.width) || 300}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div><button class="delete" id="del">Ta bort</button>`;
  };
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-bpf-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'bp-katalog'; sek.innerHTML = '<h4>MATCHPOÄNG</h4>';
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.bpfSkapa = '1'; b.dataset.catalogKey = 'catalog:vyrapaket:matchpoang';
    b.innerHTML = '<i class="vyra-pro-icon">⚔</i><span><b>Matchpoäng</b><small>Din och motståndarens poäng under en battle</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create('catalog:vyrapaket:matchpoang');
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save(); rita();
      if (typeof toast === 'function') toast('Matchpoäng skapad');
    };
    sek.append(b); cat.append(sek);
  }
  const oldBind = bind;
  bind = function () {
    oldBind();
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    katalog(); tick();
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return;
    // save() kan byta ut state mot en ny kopia: varje ändring slår därför upp widgeten på nytt.
    const id = w.id, W = () => widgetar().find(x => x.id === id) || w;
    const pa = (sel, ev, fn) => { const el = document.querySelector(sel); if (el) el[ev] = fn; };
    pa('#bpfTesta', 'onclick', testa);
    for (const falt of ['bpfVisa', 'bpfSiffror', 'bpfTidStil']) pa('#' + falt, 'onchange', e => { W()[falt] = e.target.value; if (typeof save === 'function') save(); rita(); });
    pa('#bpfDimma', 'onchange', e => { W().bpfDimma = e.target.checked; if (typeof save === 'function') save(); rita(); sagTill(); });
    for (const [falt, prop] of FARGER)
      pa('#' + falt, 'oninput', e => { W()[falt] = e.target.value; document.querySelectorAll('.vyra-battlepoang').forEach(r => { if (r.dataset.id === String(id)) { r.style.setProperty(prop, e.target.value); if (falt === 'bpfTid') r.style.setProperty('--bp-tidtext', textPa(e.target.value)); } }); if (typeof save === 'function') save(); });
  };

  window.VyraBattlePoang = Object.freeze({ typ: TYP, taPoang, taHandelse, lage, tick, testa, talText, tidText });
  try { rita(); } catch (_) {}
})();
