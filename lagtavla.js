// lagtavla.js — LAGTAVLAN: matchens ställning som en tv-tavla, 1 mot 1 och 2 mot 2 (David 2026-12-29).
// Lagens poäng, ett V i mitten, profilbilder med ljusslinga och en linje som dras mot den som leder.
// Användaren väljer: med eller utan profilbilder, med eller utan bakgrund, båda lagen eller bara motståndarna,
// och lagens färger. Ingen klocka.
//
// Matchen följs av battle-poang.js (VyraBattlePoang.lage): när den börjar och slutar, och att en sen kopia
// aldrig sänker poängen. Här läggs bara lagen till, ur samma `vyra-matchpoang` (fältet teams, matchpuls.js).
// Bilderna kommer inte i varje meddelande, så de minns widgeten. Saknas de visas en siluett.
(function () {
  'use strict';
  if (typeof wh !== 'function' || !window.VyraBattlePoang || window.VyraLagtavla) return;
  const M = window.VyraBattlePoang;

  const TYP = 'templateTeamScore', NYCKEL = 'catalog:vyrapaket:lagtavla', BREDD = 432;
  const OVERLAY = new URLSearchParams(location.search).has('overlay');
  const VISA = [['bada', 'Båda lagen'], ['de', 'Bara motståndarna']];
  const FARGER = [['ltVi', '--lt-vi', '#86c8ff', 'Ditt lags färg'], ['ltDe', '--lt-de', '#ff8a75', 'Motståndarnas färg']];
  const KRYSS = [['ltBilder', 'Profilbilder'], ['ltBakgrund', 'Bakgrund']];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const farg = (v, f) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : f;
  const ljus = f => '#' + [1, 3, 5].map(i => Math.round(parseInt(f.slice(i, i + 2), 16) * .45 + 255 * .55).toString(16).padStart(2, '0')).join('');
  const widgetar = () => { try { return state && Array.isArray(state.widgets) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  const baraDe = w => w.ltVisa === 'de';

  // ---------- lagen ----------
  const lagen = new Map();                                 // matchens id → { us: [id], them: [id] }
  const bilder = new Map();                                // spelarens id → adress
  function taLag(d) {
    const id = String((d && d.battleId) || ''), t = d && d.teams;
    if (!id || !t || !Array.isArray(t.us) || !Array.isArray(t.them) || !t.us.length || !t.them.length) return;
    const sida = s => s.slice(0, 2).map(p => { const pid = String((p && p.id) || ''); if (p && /^https:\/\//i.test(String(p.image || ''))) bilder.set(pid, String(p.image)); return pid; });
    // TikTok byter ordning på spelarna när poängen ändras. Första ordningen gäller, så att bilderna inte hoppar.
    const nya = { us: sida(t.us), them: sida(t.them) }, forr = lagen.get(id);
    for (const s of ['us', 'them']) if (forr && forr[s].length === nya[s].length && nya[s].every(x => forr[s].includes(x))) nya[s] = forr[s];
    lagen.set(id, nya);
    while (lagen.size > 8) lagen.delete(lagen.keys().next().value);
    while (bilder.size > 60) bilder.delete(bilder.keys().next().value);
  }
  window.addEventListener('vyra-matchpoang', ev => { taLag(ev && ev.detail); tick(); });

  // Exemplet i studion: fyra ritade ansikten, aldrig i OBS.
  const EXEMPEL = { us: ['ex0', 'ex1'], them: ['ex2', 'ex3'] };
  const HUD = { ex0: ['#5a3424', '#e7b897', '#d8a35d', '#34556b'], ex1: ['#20202b', '#c98f6c', '#6f9fbd', '#e4e0d8'], ex2: ['#8c4a27', '#f0c8ac', '#b792cf', '#2f3a35'], ex3: ['#2b221d', '#a86d4b', '#7fb58e', '#c9b27c'] };
  function ansikte(id) {
    const f = HUD[id];
    if (!f) return '<svg viewBox="0 0 84 84" aria-hidden="true"><path fill="#3a4152" d="M0 0h84v84H0z"/><circle cx="42" cy="33" r="15" fill="#aab2c5"/><path d="M12 84c0-20 13-30 30-30s30 10 30 30z" fill="#aab2c5"/></svg>';
    const langt = id === 'ex0' || id === 'ex2';
    return `<svg viewBox="8 2 84 84" aria-hidden="true"><path fill="${f[2]}" d="M0 0h100v90H0z"/>${langt ? `<path d="M24 46C22 14 40 10 50 10s28 4 26 36c0 18 5 26 1 34H23c-4-8 1-16 1-34z" fill="${f[0]}"/>` : ''}<path d="M12 110c0-26 18-33 38-33s38 7 38 33z" fill="${f[3]}"/><path d="M41 60h18v18c-4 7-14 7-18 0z" fill="${f[1]}" opacity=".85"/><path d="M31 40c0-16 8-22 19-22s19 6 19 22c0 17-9 29-19 29S31 57 31 40z" fill="${f[1]}"/><path d="${langt ? 'M30 42c0-19 8-27 20-27s20 8 20 27c-4-9-8-14-13-17-6 6-18 8-27 17z' : 'M30 38c-2-18 8-25 20-25s23 6 20 25c-2-7-4-10-6-12-8 3-20 2-28 0-3 2-5 5-6 12z'}" fill="${f[0]}"/></svg>`;
  }

  // ---------- ritningen ----------
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const bredd = klamp(w.width, 120, 1200, 400), valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const vi = farg(w.ltVi, FARGER[0][2]), de = farg(w.ltDe, FARGER[1][2]);
    const sida = (k, f) => `<div class="lt-sida lt-${k}" style="--lt-c:${f};--lt-ljus:${ljus(f)}"><span class="lt-bilder"></span><span class="lt-tal"></span></div>`;
    return `<div class="widget vyra-lagtavla${baraDe(w) ? ' lt-bara-de' : ''}${w.ltBilder === false ? ' lt-utan-bild' : ''}${w.ltBakgrund === false ? ' lt-utan-bakgrund' : ''}${M.lage() ? '' : ' lt-dold'}${valt ? ' selected' : ''}" data-id="${esc(w.id)}" `
      + `style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;width:${bredd}px;z-index:${Number(w.layer) || 1};--lt-z:${(bredd / BREDD).toFixed(4)};--lt-vi:${vi};--lt-de:${de}">`
      + `<div class="lt-bar" role="group" aria-label="Lagtavlan">${sida('vi', vi)}<span class="lt-v">V</span>${sida('de', de)}<div class="lt-dra"><i></i></div></div></div>`;
  };

  const satt = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };
  const em = txt => [...txt].reduce((a, c) => a + (c === '\u00a0' ? .2 : .5), 0) || .5;
  const storlek = (a, b, antal) => Math.min(antal ? 38 : 46, Math.floor((antal ? 134 - antal * 42 + (antal - 1) * 15 + 22 : 150) / Math.max(em(a), em(b))));

  function ritaBilder(el, ider) {
    const nyckel = ider.map(id => id + '|' + (bilder.get(id) || '')).join();
    if (el.dataset.lt === nyckel) return;
    el.dataset.lt = nyckel;
    el.replaceChildren(...ider.map(id => {
      const s = document.createElement('span'); s.className = 'lt-bild'; s.innerHTML = ansikte(id);
      const adress = bilder.get(id);
      if (adress) { const i = document.createElement('img'); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onerror = () => i.remove(); i.src = adress; s.append(i); }
      return s;
    }));
  }

  const visade = new Map();                                // widgetens id → talen som räknas upp mjukt
  function visa(rot, l) {
    rot.classList.toggle('lt-dold', !l);
    const id = rot.dataset.id;
    if (!l) { visade.delete(id); return; }
    const mal = [l.us, l.them], v = visade.get(id) || mal.slice();
    visade.set(id, v);
    for (const i of [0, 1]) { const kvar = mal[i] - v[i]; v[i] = Math.abs(kvar) < Math.max(3, mal[i] * .001) ? mal[i] : v[i] + kvar * .75; }
    const lag = l.id ? lagen.get(l.id) : EXEMPEL, medBild = !!lag && !rot.classList.contains('lt-utan-bild');
    // Utan lag (en äldre app skickar bara poängen) står siffrorna ensamma, mitt på sin sida.
    const txt = v.map(M.talText), px = storlek(...(rot.classList.contains('lt-bara-de') ? [txt[1], txt[1]] : txt), medBild ? Math.max(lag.us.length, lag.them.length) : 0) + 'px';
    rot.querySelectorAll('.lt-sida').forEach((el, i) => {
      const tal = el.querySelector('.lt-tal'), b = el.querySelector('.lt-bilder');
      satt(tal, txt[i]); if (tal.style.fontSize !== px) tal.style.fontSize = px;
      el.classList.toggle('lt-leder', mal[i] > mal[1 - i]);
      el.style.justifyContent = medBild ? '' : 'center';
      if (medBild && (i || !rot.classList.contains('lt-bara-de'))) ritaBilder(b, lag[i ? 'them' : 'us']); else if (b.firstChild) { b.replaceChildren(); delete b.dataset.lt; }
    });
    const summa = mal[0] + mal[1], del = summa ? Math.max(.12, Math.min(.88, mal[0] / summa)) : .5;
    const flytt = `translateX(${((del - 1) * 100).toFixed(1)}%)`, i = rot.querySelector('.lt-dra i');
    if (i.style.transform !== flytt) i.style.transform = flytt;
  }
  function tick() {
    if (!widgetar().length) return;
    const l = stillbild ? STILLA : M.lage();
    document.querySelectorAll('.vyra-lagtavla[data-id]').forEach(rot => visa(rot, l));
  }
  // Pixelvakten: i OBS är tavlan osynlig utanför en match. Här visas exemplet.
  const STILLA = { id: '', us: 12480, them: 9130 };
  let stillbild = false;
  function stilla() { stillbild = true; visade.clear(); tick(); const t = document.querySelectorAll('.vyra-lagtavla'); t.forEach(x => x.classList.add('lt-stilla')); return t.length; }
  // Galleriets kort ligger inte i layouten, där tick() letar. overlay-preview.js ber därför om exemplet.
  function kort(rot) { if (!rot || !rot.querySelector('.lt-bar')) return false; visa(rot, STILLA); visade.delete(rot.dataset.id); return true; }
  setInterval(tick, 100);

  // ---------- panelen och katalogen ----------
  const rita = () => { if (typeof render === 'function') render(); };
  const spara = () => { if (typeof save === 'function') save(); };
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    return `<h3>LAGTAVLA</h3><div class="template-badge">MATCHENS STÄLLNING</div><div hidden><input id="pt" value="Lagtavla"><input id="pv" value=""></div>`
      + `<div class="property-group"><h4>TESTA</h4><button type="button" id="ltTesta">▶ Testa widget</button><small id="ltTestaInfo">Spelar en låtsasmatch här i studion. OBS påverkas inte.</small></div>`
      + `<div class="property-group"><h4>INNEHÅLL</h4><small id="ltInfo">Syns i OBS bara under en match.</small><label>Visa<select id="ltVisa">${VISA.map(x => `<option value="${x[0]}"${(x[0] === 'de') === baraDe(w) ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label></div>`
      + `<div class="property-group"><h4>DESIGN</h4>${KRYSS.map(([f, namn]) => `<label><input id="${f}" type="checkbox"${w[f] === false ? '' : ' checked'}> ${namn}</label>`).join('')}${FARGER.map(([f, , std, namn]) => `<label>${namn}<input id="${f}" type="color" value="${farg(w[f], std)}"></label>`).join('')}</div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${Number(w.width) || 400}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div><button class="delete" id="del">Ta bort</button>`;
  };
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-lt-skapa]')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.ltSkapa = '1'; b.dataset.catalogKey = NYCKEL;
    b.innerHTML = '<i class="vyra-pro-icon">V</i><span><b>Lagtavla</b><small>Lagens poäng och profilbilder, 1 mot 1 och 2 mot 2</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create(NYCKEL);
      state.widgets.push(w); selected = w.id; spara(); rita();
      if (typeof toast === 'function') toast('Lagtavla skapad');
    };
    const syskon = cat.querySelector('[data-bpf-skapa]');
    if (syskon) return void syskon.after(b);
    const sek = document.createElement('section'); sek.className = 'lt-katalog'; sek.innerHTML = '<h4>LAGTAVLA</h4>'; sek.append(b); cat.append(sek);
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
    pa('#ltTesta', 'onclick', () => { M.testa(); visade.clear(); tick(); });
    pa('#ltVisa', 'onchange', e => { W().ltVisa = e.target.value; spara(); rita(); });
    for (const [f] of KRYSS) pa('#' + f, 'onchange', e => { W()[f] = e.target.checked; spara(); rita(); });
    for (const [f, prop] of FARGER) {
      pa('#' + f, 'oninput', e => {
        const v = e.target.value; W()[f] = v;
        document.querySelectorAll('.vyra-lagtavla').forEach(r => {
          if (r.dataset.id !== String(id)) return;
          const s = r.querySelector(f === 'ltVi' ? '.lt-vi' : '.lt-de');
          r.style.setProperty(prop, v); s.style.setProperty('--lt-c', v); s.style.setProperty('--lt-ljus', ljus(v));
        });
      });
      pa('#' + f, 'onchange', spara);
    }
  };

  window.VyraLagtavla = Object.freeze({ typ: TYP, taLag, tick, stilla, kort });
  try { rita(); } catch (_) {}
})();
