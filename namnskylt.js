// namnskylt.js — NAMNSKYLT: en skylt när någon kommer in i sändningen (David 2026-12-23).
// Tre stilar i en widget (Sned list, Välkommen, Rund neon). Användaren väljer själv vilka som får en skylt,
// färgen för varje sort, texten och hur länge skylten syns.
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
  const BREDD = 600, HOJD = 250, FARSKT_MS = 15000, SAMLA_MS = 900, MAX_KO = 8, GLAPP_MS = 350;
  const STILAR = [['sned', 'Sned list'], ['valkommen', 'Välkommen'], ['neon', 'Rund neon']];
  const PAUSER = [['10', '10 minuter'], ['30', '30 minuter'], ['0', 'En gång per sändning']];
  // Ordningen är rangordningen. c färgen, d mörkare, e ljusare, i symbolen.
  const ROLLER = [
    { id: 'superfan', falt: 'nspSuperfan', farg: 'nspFargSuperfan', namn: 'Superfan', c: '#ffbe3d', d: '#b5610a', e: '#ffe9ae', extra: 1400, i: 'M0 4L8 12L17 0L26 12L34 4L30 24H4ZM4 27H30V31H4Z' },
    { id: 'pren', falt: 'nspPren', farg: 'nspFargPren', namn: 'Prenumerant', c: '#9b84ff', d: '#4a2bd0', e: '#ddd4ff', extra: 0, i: 'M17 0L22 11L34 12L25 20L28 31L17 25L6 31L9 20L0 12L12 11Z' },
    { id: 'mod', falt: 'nspMod', farg: 'nspFargMod', namn: 'Moderator', c: '#2fdba6', d: '#06775a', e: '#c4ffea', extra: 0, i: 'M17 0L31 5V15C31 23 25 28 17 31C9 28 3 23 3 15V5Z' },
    { id: 'fan', falt: 'nspFan', farg: 'nspFargFan', namn: 'Fan Club', c: '#ff4f8b', d: '#a80f4c', e: '#ffc3d8', extra: 600, i: 'M17 30C5 20 0 15 0 8.5A8.5 8.5 0 0 1 17 6A8.5 8.5 0 0 1 34 8.5C34 15 29 20 17 30Z' },
    { id: 'alla', falt: 'nspAlla', farg: 'nspFargAlla', namn: '', c: '#c3cbdb', d: '#6f7a90', e: '#ffffff', extra: 0, i: '' },
  ];
  const rollen = id => ROLLER.find(r => r.id === id);
  const rang = id => ROLLER.findIndex(r => r.id === id);
  const pa = (w, r) => r.id === 'alla' ? w[r.falt] === true : w[r.falt] !== false;   // vanliga tittare är av från början
  const val = (lista, v) => lista.some(x => x[0] === String(v)) ? String(v) : lista[0][0];
  const nu = () => Date.now();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const hex = v => /^#[0-9a-f]{6}$/i.test(String(v || ''));
  // Skyltens egna ord på sändningens språk. De står här och inte i den gemensamma ordlistan: där hade en
  // chattrad som bara är "Välkommen" också översatts.
  const EN = { 'Prenumerant': 'Subscriber', 'är här': 'is here', 'Välkommen': 'Welcome' };
  const t = s => { try { return window.VyraSandningSprak?.current?.() === 'en' && EN[s] || s; } catch (_) { return s; } };
  const blanda = (f, mot, del) => '#' + [1, 3, 5].map(i => Math.round(parseInt(f.slice(i, i + 2), 16) * (1 - del) + mot * del).toString(16).padStart(2, '0')).join('');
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
  const BILD = 'assets/images/test-profile.svg';
  function testa(w) {
    const id = String(w.id), tid = nu(); koer.set(id, skapaKo());
    for (const r of ROLLER) if (pa(w, r)) koer.get(id).lagg(w, { nyckel: 'test-' + r.id, namn: EXEMPEL[r.id], bild: '', sorter: [r.id] }, tid - SAMLA_MS);
    tick();
  }
  function lage(w, tid = nu()) {
    const v = koer.has(String(w.id)) ? koFor(String(w.id)).steg(w, tid) : null;
    if (v || OVERLAY || (koer.has(String(w.id)) && koFor(String(w.id)).antal())) return v;
    const r = ROLLER.find(x => pa(w, x)) || ROLLER[0];
    return { nr: 'ex', roll: r.id, namn: EXEMPEL[r.id], bild: '', start: 0, slut: 0, stilla: true };
  }

  // ---------- ritningen ----------
  // Bredden mäts på en riktig, osynlig SVG-text. Canvas gav fel mått för arabiska, japanska och emoji, som
  // ritas med datorns egna typsnitt (och ett annat när texten lutar). En mätning per text räcker: bredden följer storleken.
  let matare = null, matt100 = new Map();
  function matt(txt, s, vikt, lutar) {
    const k = vikt + (lutar ? 'L|' : '|') + txt;
    if (!matt100.has(k)) {
      let b = 0;
      try {
        if (!matare || !matare.isConnected) {
          const rot = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          rot.setAttribute('aria-hidden', 'true'); rot.setAttribute('data-sprak-orort', '');
          rot.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;visibility:hidden;font-family:"Archivo","Segoe UI",sans-serif';
          matare = document.createElementNS('http://www.w3.org/2000/svg', 'text'); matare.setAttribute('font-size', '100'); rot.append(matare); document.body.append(rot);
        }
        matare.setAttribute('font-weight', vikt); matare.setAttribute('font-style', lutar ? 'oblique 10deg' : 'normal'); matare.textContent = txt; b = matare.getComputedTextLength(); matare.textContent = '';
      } catch (_) {}
      if (matt100.size > 400) matt100.clear();
      matt100.set(k, b || [...txt].length * 58);
    }
    return matt100.get(k) * s / 100;
  }
  // Långa namn: först mindre text, sedan längre skylt, sist tre punkter.
  function passa(namn, storst, vikt, lutar) {
    let s = storst, n = namn;
    const mat = x => matt(x, s, vikt, lutar);
    while (s > 32 && mat(n) > 300) s -= 1;
    if (mat(n) > 400) { let c = [...n]; while (c.length > 1 && mat(c.join('') + '…') > 400) c.pop(); n = c.join('').trimEnd() + '…'; }
    return { s, n, b: mat(n) };
  }
  const G = 'M0 -10Q.8 -.8 10 0Q.8 .8 0 10Q-.8 .8 -10 0Q-.8 -.8 0 -10Z', FAN = 'M17 30C5 20 0 15 0 8.5A8.5 8.5 0 0 1 17 6A8.5 8.5 0 0 1 34 8.5C34 15 29 20 17 30Z';
  const farger = (w, r) => {
    const egen = w[r.farg];
    if (hex(egen) && egen.toLowerCase() !== r.c) return { c: egen, d: blanda(egen, 0, .42), e: blanda(egen, 255, .68), egen: true };
    return { c: r.c, d: r.d, e: r.e };
  };
  const stopp = l => l.map(([o, f, a]) => `<stop offset="${o}" stop-color="${f}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('');
  const defs = (i, { c, d, e }) => `<linearGradient id="a${i}" x1="0" y1="0" x2="0" y2="1">${stopp([[0, e], [.45, c], [1, d]])}</linearGradient><linearGradient id="h${i}">${stopp([[0, d], [.55, c], [1, e]])}</linearGradient>`
    + `<linearGradient id="u${i}">${stopp([[0, c, 0], [.25, c], [.5, '#fff'], [.75, c], [1, c, 0]])}</linearGradient><linearGradient id="k${i}" x1="0" y1="0" x2="0" y2="1">${stopp([[0, '#363a47'], [.08, '#22252f'], [.5, '#14161d'], [.51, '#0c0d12'], [1, '#15171f']])}</linearGradient>`
    + `<radialGradient id="g${i}" cx=".1" cy="1" r=".75">${stopp([[0, c, .5], [1, c, 0]])}</radialGradient><linearGradient id="v${i}" x1="0" y1="0" x2="0" y2="1">${stopp([[.3, '#fff'], [1, '#c9cede']])}</linearGradient><linearGradient id="w${i}">${stopp([[0, '#fff', 0], [.5, '#fff', .55], [1, '#fff', 0]])}</linearGradient>`
    + `<pattern id="r${i}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="1.5" height="9" fill="#fff" opacity=".05"/></pattern><filter id="s${i}" x="-20%" y="-30%" width="140%" height="180%"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-opacity=".5"/></filter><filter id="n${i}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7"/></filter>`;

  // ---- rörelsen: nyckelrutor i millisekunder från att skylten börjar ----
  const UT = 'cubic-bezier(.16,1,.3,1)', IN = 'cubic-bezier(.7,0,.84,0)', ST = 'cubic-bezier(.34,1.56,.64,1)', HEL = { transform: 'none', opacity: 1 };
  function ror(el, T, k) {
    if (!el || typeof el.animate !== 'function') return;
    el.animate(k.map(([ms, p, easing]) => ({ offset: Math.max(0, Math.min(1, ms / T)), easing: easing || 'linear', ...p })), { duration: T, fill: 'both' });
  }
  const inut = (T, a, la, fran, b, lb, inEas) => [[0, fran], [a, fran, inEas || UT], [a + la, HEL], [b, HEL, IN], [b + lb, fran], [T, fran]];
  const dit = (T, X, a, la, b, lb) => { const bort = { transform: `translateX(${-X}px)` }; return [[0, bort], [a, bort, UT], [a + la, { transform: 'none' }], [b, { transform: 'none' }, IN], [b + lb, bort], [T, bort]]; };
  const svep = (T, X, ...tider) => {
    const a = { transform: 'translateX(20px)' }, b = { transform: `translateX(${X + 80}px)` }, k = [[0, a]];
    for (const s of tider) if (s + 950 < T - 900) k.push([s, a, 'ease-in-out'], [s + 900, b], [s + 901, a]);
    return [...k, [T, a]];
  };
  const puls = T => { const k = []; for (let s = 0; s < T; s += 1200) k.push([s, { opacity: (s / 1200) % 2 ? .9 : .4 }, 'ease-in-out']); return [...k, [T, { opacity: .4 }]]; };
  // Gnistor för superfans, små hjärtan för fanklubben. Övriga har en lugn entré.
  const partiklar = (roll, x0, x1, y) => {
    const antal = roll === 'superfan' ? 18 : roll === 'fan' ? 11 : 0, sup = roll === 'superfan';
    return Array.from({ length: antal }, (_, j) => `<path class="ns-p" data-j="${j}" data-x="${(x0 + (x1 - x0) * ((j * .618) % 1)).toFixed(1)}" data-y="${y}" d="${sup ? G : FAN}" fill="${sup ? (j % 3 ? '#ffd978' : '#fff') : (j % 3 ? '#ff6a9c' : '#ffc3d8')}" opacity="0"/>`).join('');
  };
  function rorPartiklar(s, T, roll, start) {
    const sup = roll === 'superfan';
    s.querySelectorAll('.ns-p').forEach(p => {
      const j = +p.dataset.j, x = +p.dataset.x, y = +p.dataset.y, a = start + (j * 173) % 1500, l = sup ? 900 : 1500, h = sup ? 26 + (j * 17) % 44 : 60 + (j * 13) % 40, dx = (j * 29) % 40 - 20, sk = (sup ? .45 : .4) + ((j * 7) % 5) * .14, o = sup ? 0 : -17 * sk;
      const tr = (X, Y, S, v, op) => ({ transform: `translate(${X + o}px,${Y}px) rotate(${v}deg) scale(${S})`, opacity: op });
      if (a + l < T) ror(p, T, [[0, tr(x, y, 0, 0, 0)], [a, tr(x, y, .01, 0, 0), UT], [a + l * .35, tr(x + dx * .6, y - h * .6, sk, sup ? 30 : 8, 1)], [a + l, tr(x + dx, y - h, sup ? .01 : sk * .8, sup ? 70 : -8, 0)], [T, tr(x + dx, y - h, .01, 0, 0)]]);
    });
  }
  const namnText = (x, y, m, vikt, i, lutning) => `<g class="ns-namn" data-sprak-orort><text x="${x}" y="${y}" font-size="${m.s}" font-weight="${vikt}"${lutning ? ' font-style="oblique 10deg"' : ''} fill="url(#v${i})">${esc(m.n)}</text></g>`;
  const egenText = (w, falt, std) => { const v = String(w[falt] == null ? '' : w[falt]).trim(); return v ? v.slice(0, 24) : t(std); };

  function snedList(w, p, r, f, i) {
    const m = passa(p.namn, 46, 850, true), rubrik = r.namn ? t(r.namn) : '', rw = rubrik ? Math.max(40, matt(rubrik, 15.5, 700)) : 0, under = egenText(w, 'nspText', 'är här');
    const X = Math.max(rubrik ? 430 : 360, (rubrik ? 284 : 262) + Math.max(m.b, matt(under, 20, 500)) + rw), cx = X - 52 - rw / 2;
    const svg = `<defs>${defs(i, f)}<clipPath id="p${i}"><path d="M71.5 69L176 69L135 185L30.5 185Z"/></clipPath><clipPath id="q${i}"><path class="ns-wipe" d="M100 40H${X + 60}L${X - 10} 225H40Z"/></clipPath><clipPath id="b${i}"><path d="M92 82L${X + 11} 82L${X - 25} 182L56 182Z"/></clipPath></defs>`
      + `<g clip-path="url(#q${i})"><g filter="url(#s${i})"><path d="M150 66L${X - 148} 66L${X - 160} 96L140 96Z" fill="url(#h${i})"/><path d="M${X - 138} 72h16l-8 20h-16ZM${X - 114} 72h16l-8 20h-16Z" fill="${f.c}"/>${['k', 'r', 'g'].map(x => `<path d="M92 82L${X} 82L${X - 36} 182L56 182Z" fill="url(#${x}${i})"/>`).join('')}<path d="M92 82.7H${X}" stroke="#fff" stroke-opacity=".45" stroke-width="1.4"/><path d="M${X} 82h11l-36 100h-11Z" fill="url(#a${i})"/></g><g clip-path="url(#b${i})"><path class="ns-svep" d="M0 82h70l-36 100h-70Z" fill="url(#w${i})"/></g></g>`
      + `<g class="ns-linje"><rect x="160" y="191" width="${X - 290}" height="7" fill="${f.c}" opacity=".9" filter="url(#n${i})"/><rect x="140" y="192" width="${X - 250}" height="4" fill="url(#u${i})"/></g>`
      + namnText(192, 136, m, 850, i, true) + `<g class="ns-text" data-sprak-orort><text x="183" y="164" font-size="20" font-weight="500" fill="#d9dce6">${esc(under)}</text></g>`
      + (rubrik ? `<g class="ns-roll" data-sprak-orort><path transform="translate(${cx - 11},115)" d="${r.i}" fill="url(#a${i})"/><text x="${cx - 6}" y="169" text-anchor="middle" font-size="15.5" font-weight="700" fill="${f.e}">${esc(rubrik)}</text></g>` : '')
      + `<g class="ns-bild"><path class="ns-puls" d="M66 62L186 62L140 192L20 192Z" fill="${f.c}" opacity=".7" filter="url(#n${i})"/><path d="M66 62L186 62L140 192L20 192Z" fill="url(#a${i})"/><g clip-path="url(#p${i})"><rect x="20" y="60" width="170" height="135" fill="#170f26"/><image x="28" y="52" width="150" height="150" preserveAspectRatio="xMidYMid slice"/></g></g><path class="ns-gl" d="${G}" fill="#fff" opacity="0"/>`;
    return { svg, B: X + 30, px: [70, X - 30, 80], start: 900, rorelse(s, T) {
      const $ = c => s.querySelector('.ns-' + c), ut = T - 900, liten = { transform: 'translateX(-60px) scale(.55)', opacity: 0 };
      $('bild').style.transformOrigin = '103px 127px';
      ror($('bild'), T, [[0, liten], [100, liten, ST], [600, HEL], [ut + 350, HEL, IN], [ut + 700, liten], [T, liten]]);
      ror($('wipe'), T, dit(T, X, 450, 770, ut, 450)); ror($('namn'), T, inut(T, 800, 500, { transform: 'translateX(-34px)', opacity: 0 }, ut - 80, 260)); ror($('text'), T, inut(T, 920, 500, { transform: 'translateX(-26px)', opacity: 0 }, ut - 120, 260));
      if ($('roll')) { $('roll').style.transformOrigin = `${cx}px 140px`; ror($('roll'), T, inut(T, 1080, 450, { transform: 'scale(.6)', opacity: 0 }, ut - 160, 240)); }
      $('linje').style.transformOrigin = '140px 194px'; ror($('linje'), T, inut(T, 880, 800, { transform: 'scaleX(0)', opacity: 0 }, ut - 60, 300));
      ror($('svep'), T, svep(T, X, 1150, 3700, 6300)); ror($('puls'), T, puls(T));
      const gs = (k, o, v) => ({ transform: `translate(184px,63px) scale(${k}) rotate(${v}deg)`, opacity: o });
      ror($('gl'), T, [[0, gs(0, 0, 0)], [600, gs(0, 0, 0), UT], [900, gs(1.7, 1, 45)], [1500, gs(0, 0, 90)], [T, gs(0, 0, 90)]]);
    } };
  }
  function valkommen(w, p, r, f, i) {
    const m = passa(p.namn, 42, 800, true), rubrik = r.namn ? t(r.namn) : '', rw = rubrik ? matt(rubrik, 18, 700, true) : 0, ord = [...egenText(w, 'nspHalsning', 'Välkommen')];
    const OS = Math.min(62, 62 * 330 / Math.max(330, matt(ord.join(''), 62, 800, true) * .95)), X = Math.max(500, 176 + m.b + (rubrik ? 50 + 34 + rw + 58 : 58)), rakna = { x: 158 };
    const svg = `<defs>${defs(i, f)}<clipPath id="p${i}"><circle cx="98" cy="150" r="58"/></clipPath><clipPath id="q${i}"><path class="ns-wipe" d="M90 90H${X + 40}L${X - 10} 240H50Z"/></clipPath><clipPath id="b${i}"><path d="M96 122H${X}l-24 74H72Z"/></clipPath></defs><g transform="rotate(-4 285 125)"><g clip-path="url(#q${i})"><g filter="url(#s${i})"><path d="M96 122H${X}l-24 74H72Z" fill="url(#k${i})"/><path d="M96 122H${X}l-24 74H72Z" fill="url(#r${i})"/><path d="M72 196H${X - 24}l-3 8H69Z" fill="url(#h${i})"/></g><g clip-path="url(#b${i})"><path class="ns-svep" d="M0 122h64l-24 74h-64Z" fill="url(#w${i})"/></g></g>`
      + namnText(176, 173, m, 800, i, true)
      + (rubrik ? `<g class="ns-roll" data-sprak-orort><g transform="translate(${X - 58 - rw - 42},144) scale(.82)"><path d="${r.i}" fill="url(#a${i})"/></g><text x="${X - 48}" y="164" text-anchor="end" font-size="18" font-weight="700" font-style="oblique 10deg" fill="${f.e}">${esc(rubrik)}</text></g>` : '')
      + `<g class="ns-ord" data-sprak-orort>${ord.map(b => `<text class="ns-bo" x="158" y="112" font-size="${OS.toFixed(1)}" font-weight="800" font-stretch="88%" font-style="oblique 10deg" fill="url(#a${i})" stroke="#140a10" stroke-opacity=".75" stroke-width="3" stroke-linejoin="round" paint-order="stroke" xml:space="preserve">${esc(b)}</text>`).join('')}</g>`
      + `<g class="ns-bild"><circle class="ns-puls" cx="98" cy="150" r="64" fill="${f.c}" filter="url(#n${i})" opacity=".7"/><circle cx="98" cy="150" r="64" fill="url(#a${i})"/><circle cx="98" cy="150" r="58" fill="#170f26"/><image x="40" y="92" width="116" height="116" preserveAspectRatio="xMidYMid slice" clip-path="url(#p${i})"/></g></g>`;
    return { svg, B: X + 40, px: [80, X - 40, 110], start: 1300,
      efter(s) { rakna.x = 158; s.querySelectorAll('.ns-bo').forEach(b => { b.setAttribute('x', rakna.x.toFixed(1)); let l = 0; try { l = b.getComputedTextLength(); } catch (_) {} if (!l) l = matt(b.textContent, OS, 800, true) * .94; b.style.transformOrigin = `${rakna.x + l / 2}px 112px`; rakna.x += l - 1; }); },
      rorelse(s, T) {
        const $ = c => s.querySelector('.ns-' + c), ut = T - 900, n = ord.length, per = Math.min(55, 500 / n), litet = { transform: 'translateY(-46px) scale(.7)', opacity: 0 }, upp = { transform: 'translateY(-24px) scale(.85)', opacity: 0 }, bort = { transform: 'scale(0) rotate(-40deg)', opacity: 0 };
        s.querySelectorAll('.ns-bo').forEach((b, j) => ror(b, T, [[0, litet], [650 + j * per, litet, ST], [1150 + j * per, HEL], [ut - 120 + j * per * .4, HEL, IN], [ut + 130 + j * per * .4, upp], [T, upp]]));
        $('bild').style.transformOrigin = '98px 150px'; ror($('bild'), T, [[0, bort], [100, bort, ST], [600, HEL], [ut + 380, HEL, IN], [ut + 700, bort], [T, bort]]);
        ror($('wipe'), T, dit(T, X, 430, 750, ut + 60, 420)); ror($('namn'), T, inut(T, 1200, 520, { transform: 'translateY(26px)', opacity: 0 }, ut - 60, 240)); ror($('roll'), T, inut(T, 1380, 480, { transform: 'translateX(30px)', opacity: 0 }, ut - 100, 240));
        ror($('svep'), T, svep(T, X, 2100, 4900)); ror($('puls'), T, puls(T));
      } };
  }
  function neon(w, p, r, f, i) {
    if (r.id === 'pren' && !f.egen) f = { c: '#8f7bff', d: '#19c8ff', e: '#ff7be0' };
    const m = passa(p.namn, 42, 750), rubrik = r.namn ? t(r.namn) : '', rw = rubrik ? matt(rubrik, 17, 750) : 0, under = egenText(w, 'nspText', 'är här');
    const X = Math.max(rubrik ? 440 : 360, 176 + Math.max(m.b, matt(under, 19, 500)) + (rubrik ? 34 + rw + 64 + 32 : 56)), bana = `M95 73H${X - 52}A52 52 0 0 1 ${X - 52} 177H95`;
    const svg = `<defs>${defs(i, f)}<clipPath id="p${i}"><circle cx="95" cy="125" r="52"/></clipPath><clipPath id="q${i}"><rect class="ns-wipe" x="95" y="20" width="${X}" height="220"/></clipPath><clipPath id="b${i}"><rect x="45" y="75" width="${X - 48}" height="100" rx="50"/></clipPath></defs><g clip-path="url(#q${i})"><rect class="ns-puls" x="42" y="72" width="${X - 42}" height="106" rx="53" fill="${f.c}" filter="url(#n${i})" opacity=".6"/><g filter="url(#s${i})"><rect x="42" y="72" width="${X - 42}" height="106" rx="53" fill="url(#h${i})"/><rect x="45" y="75" width="${X - 48}" height="100" rx="50" fill="#12101f"/><rect x="45" y="75" width="${X - 48}" height="100" rx="50" fill="url(#g${i})"/><path clip-path="url(#b${i})" d="M45 60H${X}V112C${X * .7} 128 ${X * .38} 104 45 116Z" fill="#fff" opacity=".09"/></g></g>`
      + namnText(176, 130, m, 750, i, false) + `<g class="ns-text" data-sprak-orort><text x="177" y="156" font-size="19" font-weight="500" fill="#cfcbe8">${esc(under)}</text></g>`
      + (rubrik ? `<g class="ns-roll" data-sprak-orort><rect x="${X - 32 - rw - 64}" y="107" width="${rw + 64}" height="36" rx="18" fill="url(#h${i})"/><g transform="translate(${X - 32 - rw - 50},115.5) scale(.62)"><path d="${r.i}" fill="#120c1c"/></g><text x="${X - 48}" y="131" text-anchor="end" font-size="17" font-weight="750" fill="#120c1c" class="ns-marke">${esc(rubrik)}</text></g>` : '')
      + `<g class="ns-bild"><circle cx="95" cy="125" r="55" fill="#12101f"/><image x="43" y="73" width="104" height="104" preserveAspectRatio="xMidYMid slice" clip-path="url(#p${i})"/></g><circle class="ns-ring" cx="95" cy="125" r="58" fill="none" stroke="${f.c}" stroke-width="8" filter="url(#n${i})" pathLength="100"/><circle class="ns-ring" cx="95" cy="125" r="58" fill="none" stroke="url(#h${i})" stroke-width="6" pathLength="100"/><path class="ns-bana" d="${bana}" fill="none"/><path class="ns-gl" d="${G}" fill="#fff" opacity="0"/>`;
    return { svg, B: X + 25, px: [110, X - 30, 74], start: 1350, rorelse(s, T) {
      const $ = c => s.querySelector('.ns-' + c), ut = T - 900, tom = o => ({ strokeDashoffset: 101, opacity: o });
      s.querySelectorAll('.ns-ring').forEach(e => { e.style.strokeDasharray = '101 100'; ror(e, T, [[0, tom(0)], [80, tom(1), 'ease-in-out'], [700, { strokeDashoffset: 0, opacity: 1 }], [ut + 420, { strokeDashoffset: 0, opacity: 1 }, 'ease-in'], [ut + 780, tom(1)], [ut + 790, tom(0)], [T, tom(0)]]); });
      $('bild').style.transformOrigin = '95px 125px'; ror($('bild'), T, inut(T, 380, 450, { transform: 'scale(.6)', opacity: 0 }, ut + 330, 300)); ror($('wipe'), T, dit(T, X, 680, 730, ut, 430));
      ror($('namn'), T, inut(T, 1000, 520, { transform: 'translateX(-28px)', opacity: 0 }, ut - 60, 240)); ror($('text'), T, inut(T, 1130, 520, { transform: 'translateX(-22px)', opacity: 0 }, ut - 100, 240));
      if ($('roll')) { $('roll').style.transformOrigin = `${X - 80}px 125px`; ror($('roll'), T, inut(T, 1270, 450, { transform: 'scale(.6)', opacity: 0 }, ut - 140, 240)); }
      ror($('puls'), T, puls(T));
      const b = $('bana'); let L = 0; try { L = b.getTotalLength(); } catch (_) {}
      const fran = 1300, till = Math.min(3600, ut - 200), pos = (x, y, k) => ({ transform: `translate(${x}px,${y}px) scale(${k})`, opacity: 1 });
      if (L && till > fran + 600) { const k = [[0, pos(95, 73, 0)], [fran, pos(95, 73, 0)]]; for (let j = 1; j < 40; j++) { const q = b.getPointAtLength(L * j / 40); k.push([fran + (till - fran) * j / 40, pos(q.x.toFixed(1), q.y.toFixed(1), (1.7 * Math.sin(Math.PI * j / 40) ** .4).toFixed(3))]); } k.push([till, pos(95, 177, 0)], [T, pos(95, 177, 0)]); ror($('gl'), T, k); }
    } };
  }
  const RITARE = { sned: snedList, valkommen, neon };

  // En säker bildadress eller ingen alls: allt annat blir exempelbilden.
  const bildAdress = v => /^(https?:|data:image\/|blob:|\/|assets\/)/i.test(v) ? v : BILD;
  let lopnr = 0;
  function montera(scen, w, l, tid) {
    const r = rollen(l.roll), f = farger(w, r), o = RITARE[val(STILAR, w.nspStil)](w, l, r, f, 'ns' + (++lopnr)), effekter = w.nspEffekter !== false && !l.stilla;
    scen.innerHTML = `<svg viewBox="0 0 ${Math.max(BREDD, Math.ceil(o.B))} ${HOJD}" preserveAspectRatio="xMinYMid meet" role="img" aria-label="${esc(l.namn)}" data-sprak-orort>${o.svg}${effekter ? partiklar(r.id, ...o.px) : ''}</svg>`;
    const s = scen.firstElementChild, img = s.querySelector('image');
    img.addEventListener('error', () => { if (img.getAttribute('href') !== BILD) img.setAttribute('href', BILD); });
    img.setAttribute('href', bildAdress(l.bild));
    if (o.efter) o.efter(s);
    if (l.stilla) return;
    const T = l.slut - l.start;
    o.rorelse(s, T); if (effekter) rorPartiklar(s, T, r.id, o.start);
    // En omritning mitt i en skylt fortsätter där den var.
    const inne = tid - l.start;
    if (inne > 60 && s.getAnimations) for (const a of s.getAnimations({ subtree: true })) a.currentTime = inne;
  }
  // Det som avgör skyltens utseende. Ändras inget av det rörs inte det som redan visas.
  const signatur = (w, l) => [l.nr, l.roll, l.namn, l.bild, w.nspStil, w.nspEffekter, w.nspText, w.nspHalsning, w[rollen(l.roll).farg], t('är här')].join('|');
  function tick() {
    const lista = window.document ? widgetar() : [];
    if (!lista.length) return;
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
  window.addEventListener('vyra-sandning-sprak', tick);
  // Måtten tas med typsnittet: rita om när det har kommit.
  try { document.fonts?.load?.('800 40px Archivo').then(() => { matt100.clear(); document.querySelectorAll('.vyra-namnskylt .ns-scen').forEach(s => { delete s.dataset.sig; }); tick(); }).catch(() => {}); } catch (_) {}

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
  const FARGNAMN = { superfan: 'Superfans färg', pren: 'Prenumeranters färg', mod: 'Moderatorers färg', fan: 'Fan Clubs färg', alla: 'Andra tittares färg' };
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    return `<h3>NAMNSKYLT</h3><div class="template-badge">NÄR NÅGON KOMMER IN</div><div hidden><input id="pt" value="Namnskylt"><input id="pv" value=""></div>`
      + `<div class="property-group"><h4>TESTA</h4><button type="button" id="nspTesta">▶ Testa widget</button><small id="nspTestaInfo">Visar en skylt av varje sort här i studion. OBS påverkas inte.</small></div>`
      + `<div class="property-group"><h4>INNEHÅLL</h4><small id="nspInfo">Välj vilka som får en skylt när de kommer in.</small>${ROLLER.map(r => `<label><input id="${r.falt}" type="checkbox"${pa(w, r) ? ' checked' : ''}> ${SORTNAMN[r.id]}</label>`).join('')}`
      + `<small id="nspPrenInfo">TikTok visar vem som är prenumerant först när personen skriver eller ger en gåva.</small>`
      + `<label>Skylten syns i sekunder<input id="nspSekunder" type="number" min="3" max="12" value="${klamp(w.nspSekunder, 3, 12, 5)}"></label><label>Samma person igen efter${valjare('nspPaus', PAUSER, w)}</label>`
      + `<label>Text under namnet<input id="nspText" type="text" maxlength="24" placeholder="är här" value="${esc(w.nspText || '')}"></label><label>Hälsning i stilen Välkommen<input id="nspHalsning" type="text" maxlength="24" placeholder="Välkommen" value="${esc(w.nspHalsning || '')}"></label></div>`
      + `<div class="property-group"><h4>DESIGN</h4><label>Stil${valjare('nspStil', STILAR, w)}</label>${ROLLER.map(r => `<label>${FARGNAMN[r.id]}<input id="${r.farg}" type="color" value="${hex(w[r.farg]) ? w[r.farg] : r.c}"></label>`).join('')}<label><input id="nspEffekter" type="checkbox"${w.nspEffekter === false ? '' : ' checked'}> Gnistor och hjärtan</label></div>`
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
    for (const falt of ['nspStil', 'nspPaus']) vid('#' + falt, 'onchange', e => { W()[falt] = e.target.value; spara(); });
    for (const falt of [...ROLLER.map(r => r.farg), 'nspText', 'nspHalsning']) vid('#' + falt, 'oninput', e => { W()[falt] = e.target.value; spara(); });
    vid('#nspSekunder', 'onchange', e => { const v = klamp(e.target.value, 3, 12, 5); W().nspSekunder = v; e.target.value = v; spara(); });
  };

  window.VyraNamnskylt = Object.freeze({ typ: TYP, taHandelse, skapaKo, lage, tick, testa });
  try { rita(); } catch (_) {}
})();
