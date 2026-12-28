// namnskylt.js — NAMNSKYLT: en skylt när någon kommer in i sändningen (David 2026-12-23).
// Samma utseende som temat Kungligt blå och ingen ruta bakom texten: kronramen till superfans, fjärilsringen till de
// andra. Användaren väljer själv vilka som får en skylt, hur länge den syns och hur ofta samma person kan få en.
//
// VEM ÄR VEM. TikToks `member` betyder att någon går in i rummet:
//   * Superfan    egen händelse (`superfan`), kommer strax efter `member` för samma person.
//   * Moderator   märke på personen.
//   * Fan Club    fanklubbsnivå över noll på personen.
//   * Prenumerant TikTok säger det INTE vid inträdet, bara när personen skriver eller ger en gåva. Vi minns
//                 dem som synts tidigare i sändningen; andra prenumeranter visas som det de annars är.
//
// EN SKYLT I TAGET, viktigast först. Samma person får inte en ny skylt förrän pausen gått ut. Varje inträde
// väntar ett ögonblick, så att en superfan inte först visas som Fan Club.
//
// I OBS är widgeten osynlig tills någon kommer in. I studion visas ett exempel, som aldrig når OBS.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraNamnskylt) return;

  const TYP = 'templateNameplate';
  const OVERLAY = new URLSearchParams(location.search).has('overlay');
  const BREDD = 410, HOJD = 150, FARSKT_MS = 15000, SAMLA_MS = 900, MAX_KO = 8, GLAPP_MS = 350;
  const PAUSER = [['10', '10 minuter'], ['30', '30 minuter'], ['0', 'En gång per sändning']];
  // Ordningen är rangordningen. i är symbolens form, extra är hur mycket längre skylten syns.
  const ROLLER = [
    { id: 'superfan', falt: 'nspSuperfan', namn: 'Superfan', extra: 1400, i: 'M1 6L9 14L17 2L25 14L33 6L30 25H4ZM4 27.5H30V32H4Z' },
    { id: 'pren', falt: 'nspPren', namn: 'Prenumerant', extra: 0, i: 'M17 1L22 11.5L33 13L25 21L27 32L17 26.5L7 32L9 21L1 13L12 11.5Z' },
    { id: 'mod', falt: 'nspMod', namn: 'Moderator', extra: 0, i: 'M17 1L31 6V15C31 24 25 30 17 33C9 30 3 24 3 15V6Z' },
    { id: 'fan', falt: 'nspFan', namn: 'Fan Club', extra: 600, i: 'M17 31C5 21 1 16 1 9.5A8 8 0 0 1 17 7A8 8 0 0 1 33 9.5C33 16 29 21 17 31Z' },
    { id: 'alla', falt: 'nspAlla', namn: '', extra: 0, i: '' },
  ];
  const rollen = id => ROLLER.find(r => r.id === id);
  const rang = id => ROLLER.findIndex(r => r.id === id);
  const pa = (w, r) => r.id === 'alla' ? w[r.falt] === true : w[r.falt] !== false;   // vanliga tittare är av från början
  const val = (lista, v) => lista.some(x => x[0] === String(v)) ? String(v) : lista[0][0];
  const nu = () => Date.now();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  // Skyltens egna ord på sändningens språk. De står här och inte i den gemensamma ordlistan: där hade en
  // chattrad som bara är "är här" också översatts.
  const ORD = { en: { 'Prenumerant': 'Subscriber', 'är här': 'is here' }, es: { 'Prenumerant': 'Suscriptor', 'är här': 'está aquí' }, pt: { 'Prenumerant': 'Assinante', 'är här': 'chegou' }, de: { 'Prenumerant': 'Abonnent', 'är här': 'ist da' }, tr: { 'Prenumerant': 'Abone', 'är här': 'geldi' }, no: { 'Prenumerant': 'Abonnent', 'är här': 'er her' }, fi: { 'Prenumerant': 'Tilaaja', 'är här': 'on täällä' }, el: { 'Prenumerant': 'Συνδρομητής', 'är här': 'είναι εδώ' } };
  const t = s => { try { return ORD[window.VyraSandningSprak?.current?.()]?.[s] || s; } catch (_) { return s; } };
  const widgetar = () => { try { return state && Array.isArray(state.widgets) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };

  // ---------- vem som kommer in ----------
  const kanda = new Map();                                   // användare → { pren, superfan } ur hela sändningen
  const nyckelAv = e => String(e.username || e.uniqueId || e.userId || e.name || '').trim().replace(/^@/, '').toLowerCase();
  function minns(nyckel, vad) {
    const k = { ...kanda.get(nyckel), ...vad }; kanda.delete(nyckel); kanda.set(nyckel, k);
    if (kanda.size > 3000) kanda.delete(kanda.keys().next().value);
  }
  // Alla sorter personen är. Widgeten visar den viktigaste av dem som är påslagna.
  function sorter(e, nyckel, typ) {
    const k = kanda.get(nyckel) || {}, ut = ['alla'];
    if (typ === 'superfan' || k.superfan) ut.push('superfan');
    if (e.isSubscriber || k.pren) ut.push('pren');
    if (e.isModerator) ut.push('mod');
    if (Number(e.fanClubLevel || e.teamLevel) > 0 || ut.includes('superfan')) ut.push('fan');
    return ut;
  }

  // ---------- kön, en per widget ----------
  function skapaKo() {
    let ko = [], visas = null, nr = 0;
    const visade = new Map();                                // person → när skylten visades
    const valj = (w, s) => { const r = ROLLER.find(x => s.includes(x.id) && pa(w, x)); return r ? r.id : ''; };
    const langd = (w, roll) => Math.round(klamp(w.nspSekunder, 3, 12, 5) * 1000 + rollen(roll).extra);
    function lagg(w, p, tid) {
      const finns = ko.find(x => x.nyckel === p.nyckel);
      if (finns) {                                           // samma person igen: fler märken, samma plats
        finns.sorter = [...new Set([...finns.sorter, ...p.sorter])];
        finns.roll = valj(w, finns.sorter) || finns.roll; finns.bild = finns.bild || p.bild; return true;
      }
      const roll = valj(w, p.sorter);
      if (!roll) return false;
      const paus = Number(val(PAUSER, w.nspPaus)) * 60000, sist = visade.get(p.nyckel);
      if ((visas && visas.nyckel === p.nyckel) || (sist != null && (!paus || tid - sist < paus))) return false;
      ko.push({ ...p, roll, fran: tid + SAMLA_MS, in: tid });
      if (ko.length > MAX_KO) ko.splice(ko.indexOf(ko.reduce((a, b) => rang(b.roll) >= rang(a.roll) ? b : a)), 1);
      return true;
    }
    function steg(w, tid) {
      if (visas && tid >= visas.slut) visas = null;
      if (visas) return visas;
      // En skylt som väntat för länge är inte längre sann. De viktigaste får vänta längst.
      ko = ko.filter(x => pa(w, rollen(x.roll)) && tid - x.in < (x.roll === 'alla' ? 20000 : 90000));
      const redo = ko.filter(x => tid >= x.fran);
      if (!redo.length || (steg.sist && tid < steg.sist + GLAPP_MS)) return null;
      const n = redo.reduce((a, b) => rang(b.roll) < rang(a.roll) ? b : a);
      ko.splice(ko.indexOf(n), 1);
      visas = { ...n, nr: ++nr, start: tid, slut: tid + langd(w, n.roll) };
      steg.sist = visas.slut;
      visade.delete(n.nyckel); visade.set(n.nyckel, tid);
      if (visade.size > 3000) visade.delete(visade.keys().next().value);
      return visas;
    }
    return { lagg, steg, antal: () => ko.length, langd };
  }
  const koer = new Map();
  const koFor = id => { if (!koer.has(id)) koer.set(id, skapaKo()); return koer.get(id); };

  function taHandelse(e, tid = nu()) {
    if (!e || typeof e !== 'object') return false;
    const typ = String(e.type || e.event || '').toLowerCase().replace(/[\s_-]/g, ''), nyckel = nyckelAv(e);
    if (!nyckel) return false;
    if (typ !== 'member' && typ !== 'join' && typ !== 'superfan') {
      if (e.isSubscriber || typ === 'subscribe' || typ === 'subscription') minns(nyckel, { pren: true });
      return false;
    }
    if (typ === 'superfan') minns(nyckel, { superfan: true });
    if (e.isAnonymous || e.__simulerad) return false;        // en anonym tittare ska få vara det
    const at = Number(e.at || (e.timestamp && Date.parse(e.timestamp)));
    let klocka = tid; try { klocka = window.VyraLive?.klocka?.()?.serverNu?.() ?? tid; } catch (_) {}
    if (Number.isFinite(at) && at > 0 && klocka - at > FARSKT_MS) return false;        // uppspelad historik
    const p = { nyckel, namn: String(e.name || e.username || '').trim(), bild: String(e.profileImage || e.avatarUrl || ''), sorter: sorter(e, nyckel, typ) };
    if (!p.namn) return false;
    let nagon = false;
    for (const w of widgetar()) if (!w.hidden) nagon = koFor(String(w.id)).lagg(w, p, tid) || nagon;
    return nagon;
  }
  if (OVERLAY) window.addEventListener('vyra-live-event', ev => { taHandelse(ev && ev.detail); });

  // ---------- ▶ Testa widget: en skylt av varje påslagen sort, bara i studion ----------
  const EXEMPEL = { superfan: 'Lina', pren: 'Kim', mod: 'Alex', fan: 'Robin', alla: 'Sam' };
  function testa(w) {
    const id = String(w.id), tid = nu(); koer.set(id, skapaKo());
    for (const r of ROLLER) if (pa(w, r)) koer.get(id).lagg(w, { nyckel: 'test-' + r.id, namn: EXEMPEL[r.id], bild: '', sorter: [r.id] }, tid - SAMLA_MS);
    tick();
  }
  let stillbild = false;
  function lage(w, tid = nu()) {
    const v = koer.has(String(w.id)) ? koFor(String(w.id)).steg(w, tid) : null;
    if (v || (OVERLAY && !stillbild) || (koer.has(String(w.id)) && koFor(String(w.id)).antal())) return v;
    return exempel(w);
  }
  function exempel(w) {
    const r = ROLLER.find(x => pa(w, x)) || ROLLER[0];
    return { nr: 'ex', roll: r.id, namn: EXEMPEL[r.id], bild: '', start: 0, slut: 0, stilla: true };
  }

  // ---------- ritningen ----------
  // Alla mått är 410-delar av skyltens bredd, skrivna i cqw: skylten följer widgeten när den dras större eller mindre.
  const L = n => (n / BREDD * 100).toFixed(3) + 'cqw';
  let lopnr = 0;
  // En liten juvel i guld och safirblått. Superfans krona är av guld med en blå sten.
  function symbol(r) {
    if (!r.i) return '';
    const n = ++lopnr, krona = r.id === 'superfan';
    return `<svg class="ns-symbol" viewBox="0 0 34 34" aria-hidden="true"><defs><linearGradient id="nsg${n}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset=".4" stop-color="#f0b840"/><stop offset=".7" stop-color="#a5670f"/><stop offset="1" stop-color="#ffd873"/></linearGradient>`
      + `<linearGradient id="nsb${n}" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#6f9bff"/><stop offset=".45" stop-color="#1c46d8"/><stop offset="1" stop-color="#050f55"/></linearGradient></defs>`
      + `<path d="${r.i}" fill="url(#ns${krona ? 'g' : 'b'}${n})" stroke="#050d2e" stroke-width="6" stroke-linejoin="round" paint-order="stroke"/><path d="${r.i}" fill="none" stroke="url(#nsg${n})" stroke-width="${krona ? 1.2 : 3}" stroke-linejoin="round"/>`
      + (krona ? `<circle cx="17" cy="20" r="3.2" fill="url(#nsb${n})" stroke="#7a4a08"/>` : `<path d="${r.i}" fill="none" stroke="#fff" stroke-opacity=".35" transform="translate(4.5 4) scale(.735)"/>`) + '</svg>';
  }
  const STJARNA = '<svg viewBox="-10 -10 20 20"><path d="M0 -10Q1.2 -1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2 -10 0Q-1.2 -1.2 0 -10Z" fill="#ffe39a" stroke="#5a3200" stroke-width="1.5" paint-order="stroke"/></svg>';
  const bokstav = n => ([...String(n).replace(/[^\p{L}\p{N}]/gu, '')][0] || '★').toUpperCase();
  // En säker bildadress eller ingen alls: då visas första bokstaven i namnet.
  const bildAdress = v => /^(https?:|data:image\/|blob:|\/|assets\/)/i.test(v) ? v : '';

  // Långa namn: först mindre text, sedan tre punkter.
  function passa(scen, el, namn) {
    el.style.removeProperty('--z'); el.textContent = namn;
    const max = scen.clientWidth * 268 / BREDD;
    if (!(max > 0)) return;
    let z = 1;
    while (z > .68 && el.scrollWidth > max) { z -= .02; el.style.setProperty('--z', z.toFixed(2)); }
    const t = [...namn];
    while (t.length > 1 && el.scrollWidth > max) { t.pop(); el.textContent = t.join('').trimEnd() + '…'; }
  }

  // ---- rörelsen: nyckelrutor i millisekunder från att skylten börjar ----
  const IN = 'cubic-bezier(.2,1.2,.35,1)', FRAM = 'cubic-bezier(.16,1,.3,1)', UT = 'cubic-bezier(.6,0,.8,.3)', HEL = { opacity: 1, transform: 'none' };
  function ror(el, T, k) {
    if (!el || typeof el.animate !== 'function') return;
    el.animate(k.map(([ms, p, easing]) => ({ offset: Math.max(0, Math.min(1, ms / T)), ...p, easing: easing || 'linear' })), { duration: T, fill: 'both' });
  }
  const CX = r => r.id === 'superfan' ? 67 : 59, CY = 92, R = 37;           // profilbildens mitt och radie
  function rorelse(scen, r, T, effekter) {
    const $ = c => scen.querySelector('.ns-' + c), s = T - 900, bort = { opacity: 0, transform: 'scale(.35)' }, dolt = { opacity: 0, transform: `translateX(${L(-46)})` };
    // Kronan sätts på plats uppifrån, fjärilsringen växer fram. Texten glider ut bakom bilden och tillbaka.
    ror($('bild'), T, [[0, r.id === 'superfan' ? { opacity: 0, transform: `translateY(${L(-34)}) scale(.6)` } : bort, IN], [650, HEL], [s + 350, HEL, UT], [s + 800, bort], [T, bort]]);
    ror($('namn'), T, [[0, dolt], [430, dolt, FRAM], [1050, HEL], [s + 80, HEL, UT], [s + 420, dolt], [T, dolt]]);
    ror($('under'), T, [[0, dolt], [620, dolt, FRAM], [1240, HEL], [s, HEL, UT], [s + 340, dolt], [T, dolt]]);
    if (!effekter) return;
    const x0 = CX(r);
    scen.querySelectorAll('.ns-gnista').forEach((g, i) => {
      const v = -2.7 + i * .3, a = 450 + i * 70, x = x0 + Math.cos(v) * R * 1.45, y = CY + Math.sin(v) * R * 1.45, x2 = x0 + Math.cos(v) * R * 2.1, y2 = CY + Math.sin(v) * R * 2;
      const p = (X, Y, k, o, w) => ({ opacity: o, transform: `translate(${L(X - 5.5)},${L(Y - 5.5)}) scale(${k}) rotate(${w}deg)` });
      ror(g, T, [[0, p(x, y, 0, 0, 0)], [a, p(x, y, .2, 0, 0), 'ease-out'], [a + 300, p((x + x2) / 2, (y + y2) / 2, 1, 1, 30)], [a + 1000, p(x2, y2, 0, 0, 80)], [T, p(x2, y2, 0, 0, 80)]]);
    });
    const f = $('fjaril');
    if (!f) return;
    // Fjärilen lyfter från ringen och flyger längs namnet. Den hinner alltid fram innan skylten går.
    const fx = x0 + R * .95, fy = CY - R * 1.22, namn = $('namn'), bred = scen.clientWidth ? namn.scrollWidth / scen.clientWidth * BREDD : 100, langd = Math.min(Math.max(119 + bred - fx + 10, 90), BREDD - fx - 16), flyg = Math.min(2100, s - 1150);
    const p = (x, y, k, o, v) => ({ opacity: o, transform: `translate(${L(x - 15)},${L(y - 15)}) rotate(${v}deg) scale(${k})` });
    const k = [[0, p(fx, fy, .2, 0, 0)], [900, p(fx, fy, .4, 0, 0)]];
    for (let i = 0; i <= 14; i++) { const u = i / 14; k.push([1050 + u * flyg, p(fx + langd * u, fy - Math.sin(u * Math.PI * 2.5) * 9 - 6 * u, .95, u > .86 ? (1 - u) / .14 : 1, 14 + Math.cos(u * Math.PI * 2.5) * 16)]); }
    ror(f, T, [...k, [T, p(fx + langd, fy, .9, 0, 0)]]);
  }
  const egenText = w => String(w.nspText == null ? '' : w.nspText).trim().slice(0, 24) || t('är här');

  function montera(scen, w, l, tid) {
    const r = rollen(l.roll), effekter = w.nspEffekter !== false && !l.stilla, bild = bildAdress(l.bild);
    scen.innerHTML = `<div class="ns-skylt ns-${r.id}" data-sprak-orort><div class="ns-bild"><div class="ns-foto"><span>${esc(bokstav(l.namn))}</span></div><i class="ns-ram"></i><i class="ns-ljus"></i></div>`
      + `<div class="ns-ord"><b class="ns-txt ns-namn"></b><div class="ns-under">${symbol(r)}<b class="ns-txt ns-roll">${esc(r.namn ? t(r.namn) : egenText(w))}</b></div></div>`
      + (!effekter || r.id === 'alla' ? '' : r.id === 'superfan' ? Array.from({ length: 9 }, () => `<i class="ns-gnista">${STJARNA}</i>`).join('') : '<i class="ns-fjaril"><i></i></i>') + '</div>';
    if (bild) {
      const img = document.createElement('img');
      img.alt = ''; img.onerror = () => img.remove(); img.src = bild; scen.querySelector('.ns-foto').append(img);
    }
    passa(scen, scen.querySelector('.ns-namn'), l.namn);
    if (l.stilla) return;
    const T = l.slut - l.start;
    rorelse(scen, r, T, effekter);
    // En omritning mitt i en skylt fortsätter där den var.
    const inne = tid - l.start;
    if (inne > 60 && scen.getAnimations) for (const a of scen.getAnimations({ subtree: true })) if (!a.animationName) a.currentTime = inne;
  }
  // Det som avgör skyltens utseende. Ändras inget av det rörs inte det som redan visas.
  const signatur = (w, l) => [l.nr, l.roll, l.namn, l.bild, w.nspEffekter, w.nspText, t('är här')].join('|');
  function tick() {
    const lista = window.document ? widgetar() : [];
    if (!lista.length) return;
    typsnitt();
    const tid = nu();
    for (const w of lista) {
      const l = lage(w, tid);
      document.querySelectorAll('.vyra-namnskylt[data-id]').forEach(rot => {
        if (rot.dataset.id !== String(w.id)) return;
        const scen = rot.querySelector('.ns-scen'), sig = l ? signatur(w, l) : '';
        if (!scen || (scen.dataset.sig || '') === sig) return;
        scen.dataset.sig = sig;
        if (l) montera(scen, w, l, tid); else scen.textContent = '';
      });
    }
  }
  setInterval(tick, 100);
  // Pixelvakten: i OBS är skylten osynlig tills någon kommer in. Här visas exemplet stilla, utan rörelse.
  function stilla() { stillbild = true; tick(); return document.querySelectorAll('.vyra-namnskylt .ns-skylt').length; }
  // GALLERIETS KORT ligger inte i layouten, och tick() letar bara där: kortet var en tom, svart ruta.
  // overlay-preview.js ber därför om samma stilla exempel, ritat i kortets egen skuggrot.
  function kort(rot, w) {
    const scen = rot && rot.querySelector('.ns-scen');
    if (!scen) return false;
    typsnitt(); montera(scen, w, exempel(w), 0);
    return true;
  }
  window.addEventListener('vyra-sandning-sprak', tick);
  // Samma typsnitt som temat (vyra-tema-neon.js). Det hämtas först när en skylt finns i layouten, och bara en gång.
  // Måtten tas med typsnittet: rita om när det har kommit.
  const TYPSNITT = 'https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@800&display=swap';
  let hamtat = false;
  function typsnitt() {
    if (hamtat) return; hamtat = true;
    const klart = () => { document.fonts?.load?.('800 40px "Barlow Semi Condensed"').then(() => { document.querySelectorAll('.vyra-namnskylt .ns-scen').forEach(s => { delete s.dataset.sig; }); tick(); }).catch(() => {}); };
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = TYPSNITT; l.onload = klart; document.head.append(l);
  }

  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const bredd = klamp(w.width, 120, 1200, 330), valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    return `<div class="widget vyra-namnskylt${valt ? ' selected' : ''}" data-id="${esc(w.id)}" style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;width:${bredd}px;height:${Math.round(bredd * HOJD / BREDD)}px;z-index:${Number(w.layer) || 1}">`
      + `<div class="ns-scen"></div>${valt ? '<span class="resize-handle">↘</span>' : ''}</div>`;
  };

  // ---------- panelen och katalogen ----------
  const rita = () => { if (typeof render === 'function') render(); };
  const valjare = (id, lista, w) => `<select id="${id}">${lista.map(x => `<option value="${x[0]}"${x[0] === val(lista, w[id]) ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>`;
  const SORTNAMN = { superfan: 'Superfans', pren: 'Prenumeranter', mod: 'Moderatorer', fan: 'Fan Club', alla: 'Alla andra tittare' };
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    return `<h3>NAMNSKYLT</h3><div class="template-badge">NÄR NÅGON KOMMER IN</div><div hidden><input id="pt" value="Namnskylt"><input id="pv" value=""></div>`
      + `<div class="property-group"><h4>TESTA</h4><button type="button" id="nspTesta">▶ Testa widget</button><small id="nspTestaInfo">Visar en skylt av varje sort här i studion. OBS påverkas inte.</small></div>`
      + `<div class="property-group"><h4>INNEHÅLL</h4><small id="nspInfo">Välj vilka som får en skylt när de kommer in.</small>${ROLLER.map(r => `<label><input id="${r.falt}" type="checkbox"${pa(w, r) ? ' checked' : ''}> ${SORTNAMN[r.id]}</label>`).join('')}`
      + `<small id="nspPrenInfo">TikTok visar vem som är prenumerant först när personen skriver eller ger en gåva.</small>`
      + `<label>Skylten syns i sekunder<input id="nspSekunder" type="number" min="3" max="12" value="${klamp(w.nspSekunder, 3, 12, 5)}"></label><label>Samma person igen efter${valjare('nspPaus', PAUSER, w)}</label>`
      + `<label>Text för andra tittare<input id="nspText" type="text" maxlength="24" placeholder="är här" value="${esc(w.nspText || '')}"></label></div>`
      + `<div class="property-group"><h4>DESIGN</h4><label><input id="nspEffekter" type="checkbox"${w.nspEffekter === false ? '' : ' checked'}> Gnistor och fjäril</label></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${Number(w.width) || 330}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div><button class="delete" id="del">Ta bort</button>`;
  };
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-nsp-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'ns-katalog'; sek.innerHTML = '<h4>NAMNSKYLT</h4>';
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.nspSkapa = '1'; b.dataset.catalogKey = 'catalog:vyrapaket:namnskylt';
    b.innerHTML = '<i class="vyra-pro-icon">♛</i><span><b>Namnskylt</b><small>En skylt när dina trognaste kommer in</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create('catalog:vyrapaket:namnskylt');
      state.widgets.push(w); selected = w.id;
      if (typeof save === 'function') save(); rita();
      if (typeof toast === 'function') toast('Namnskylt skapad');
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
    const id = w.id, W = () => widgetar().find(x => x.id === id) || w, spara = () => { if (typeof save === 'function') save(); tick(); };
    const vid = (sel, ev, fn) => { const el = document.querySelector(sel); if (el) el[ev] = fn; };
    vid('#nspTesta', 'onclick', () => testa(W()));
    for (const falt of [...ROLLER.map(r => r.falt), 'nspEffekter']) vid('#' + falt, 'onchange', e => { W()[falt] = !!e.target.checked; spara(); });
    vid('#nspPaus', 'onchange', e => { W().nspPaus = e.target.value; spara(); });
    vid('#nspText', 'oninput', e => { W().nspText = e.target.value; spara(); });
    vid('#nspSekunder', 'onchange', e => { const v = klamp(e.target.value, 3, 12, 5); W().nspSekunder = v; e.target.value = v; spara(); });
  };

  window.VyraNamnskylt = Object.freeze({ typ: TYP, taHandelse, skapaKo, lage, tick, testa, stilla, kort });
  try { rita(); } catch (_) {}
})();
