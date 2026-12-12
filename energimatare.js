// energimatare.js — ENERGIMÄTAREN / HEALTH BAR (David 2026-11-07, sparad prototyp "Health Bar"). En egen
// widgettyp, templateEnergyBar: Vital, Arcade och Minimal, liggande eller stående (stående fylls uppåt).
//
// SKILLNADEN MOT MÅL (Goal). Ett mål räknar uppåt mot en siffra och stannar där. Energin lever: valda
// händelser fyller på, och den TÖMS hela tiden i en takt streamern väljer — tittarna måste hålla den uppe.
// Nivån är alltid 0–100 och tömningen räknas på väggklockan, så två OBS-källor visar samma nivå.
//
// REGLERNA ÄR STREAMERNS: poäng per 10 likes, per diamant (med tak per gåva), per delning, per följare och
// per chattmeddelande. Chatten har spamskydd: samma tittare räknas högst en gång per paus (standard 10 s).
// Bara färska livehändelser räknas (FARSKT_MS) — vid laddning spelar live-leaderboard upp kvällens gamla
// händelser, och de ska inte fylla mätaren igen. Testhändelser når inte overlayn (live-client.js).
//
// NIVÅN ÖVERLEVER EN OMLADDNING. OBS laddar om källor; utan minne hade mätaren hoppat till startnivån.
// localStorage per widget och flik, med tidpunkten: vid laddning dras tömningen för den tid som gått.
//
// NIVÅER — MÄTAREN HÅLLER HELA KVÄLLEN (2026-12-11). Utan nivåer var mätaren full efter en gåvoskur och sedan
// fanns inget mer att göra. Nu tar en full mätare kvällen till nästa nivå: den börjar om på LYFT_NIVA och töms
// emSvarare procent fortare per nivå (högst MAX_FAKTOR gånger). Var femte nivå är en BOSS som töms ännu
// fortare; fylls den är bossen besegrad. Tar energin slut faller mätaren tillbaka en nivå och börjar på
// FALL_NIVA, så den hittar alltid den nivå chatten orkar hålla — den fastnar aldrig tom på en omöjlig nivå.
// Kvällens rekord (högsta nivån) och vem som fyllt mest på nivån visas i tipsraden, i tur och ordning.
// Ett sparat läge äldre än KVALL_GLAPP är en ny kväll: nivå 1 och inget rekord.
(function () {
  'use strict';
  if (typeof wh !== 'function' || window.VyraEnergimatare) return;

  const TYP = 'templateEnergyBar';
  const OVERLAY = (() => { try { return document.documentElement.classList.contains('overlay-output') || new URLSearchParams(location.search).has('overlay'); } catch (_) { return false; } })();
  const MODELLER = [['vital', 'Vital', 'Mjukt kort med jämn fyllning'], ['arcade', 'Arcade', 'Kantig, segmenterad mätare'], ['minimal', 'Minimal', 'Bara text och en tunn linje']];
  const MODELL = Object.fromEntries(MODELLER.map(m => [m[0], { id: m[0], namn: m[1], text: m[2] }]));
  const FARGER = [['#74ddb5', 'Mint'], ['#72d6ff', 'Isblå'], ['#be94f5', 'Lila'], ['#ff93bc', 'Rosa'], ['#f3ce79', 'Guld']];
  const FARSKT_MS = 15000, MAX_PER_GAVA = 50, LAGRING = 'vyra-energi-';
  const LYFT_NIVA = 35, FALL_NIVA = 50, MAX_FAKTOR = 3, BOSS_VAR = 5, BOSS_FAKTOR = 1.5, FIRA_MS = 5000, ROTERA_MS = 6000,
    LAG_NIVA = 20, KVALL_GLAPP = 6 * 3600000, MAX_BIDRAG = 500;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const farg = v => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : '#74ddb5';
  const regler = w => ({
    start: klamp(w.emStart, 0, 100, 50),
    likes: klamp(w.emLikes, 0, 20, 1),          // poäng per 10 likes
    gavor: klamp(w.emGavor, 0, 10, 0.5),        // poäng per diamant, högst MAX_PER_GAVA per gåva
    delning: klamp(w.emDelning, 0, 50, 5),
    foljare: klamp(w.emFoljare, 0, 50, 5),
    chatt: klamp(w.emChatt, 0, 20, 0),
    chattPaus: klamp(w.emChattPaus, 0, 600, 10),
    tomning: klamp(w.emTomning, 0, 100, 6),      // poäng per minut
    nivaer: w.emNivaer !== false,
    svarare: klamp(w.emSvarare, 0, 50, 15),      // procent snabbare tömning per nivå
    boss: w.emBoss !== false
  });

  // ---------- ren logik (provas utan DOM i tests/energimatare.test.js) ----------
  function slag(e) {
    const t = String((e && (e.type || e.event)) || '').toLowerCase().replace(/[\s_-]/g, '');
    return t === 'likes' ? 'like' : t === 'chatcommand' ? 'chat' : t;
  }
  // Poängen en händelse ger under reglerna r. senast: { anv: ms } för chattens spamskydd (muteras).
  function poang(r, e, nu, senast) {
    const k = slag(e);
    if (k === 'like') return r.likes * Math.max(0, Number(e.count || e.likeCount || 1) || 0) / 10;
    if (k === 'gift') {
      const d = Math.max(0, Number(e.diamonds ?? e.coins ?? e.value ?? 0) || 0);
      return Math.min(MAX_PER_GAVA, r.gavor * d);
    }
    if (k === 'share') return r.delning;
    if (k === 'follow') return r.foljare;
    if (k === 'chat') {
      if (!r.chatt) return 0;
      const anv = String(e.userId || e.username || '');
      if (!anv) return 0;
      if (senast && senast[anv] && nu - senast[anv] < r.chattPaus * 1000) return 0;
      if (senast) senast[anv] = nu;
      return r.chatt;
    }
    return 0;
  }
  // Nivån efter tömning under dt millisekunder (på nivå 1, och utan nivåer).
  const tomt = (niva, r, dt) => klamp(niva - r.tomning * Math.max(0, dt) / 60000, 0, 100, 0);
  // Bossnivå och tömningstakt (poäng per minut) på nivån steg.
  const arBoss = (r, steg) => !!(r.nivaer && r.boss && steg % BOSS_VAR === 0);
  function takt(r, steg) {
    if (!r.nivaer) return r.tomning;
    return r.tomning * Math.min(MAX_FAKTOR, 1 + r.svarare / 100 * (Math.max(1, steg) - 1)) * (arBoss(r, steg) ? BOSS_FAKTOR : 1);
  }
  // Tömningen från s.at fram till nu, med fall en nivå varje gång energin tar slut ovanför nivå 1. Muterar s.
  function tomTill(s, r, nu) {
    for (let varv = 0; varv < 1000; varv++) {
      const t = takt(r, s.steg), dt = Math.max(0, nu - s.at);
      if (t <= 0 || dt <= 0) break;
      const kvar = s.niva - t * dt / 60000;
      if (kvar > 0 || !r.nivaer || s.steg <= 1) { s.niva = klamp(kvar, 0, 100, 0); break; }
      const noll = s.at + s.niva / t * 60000;
      s.steg -= 1; s.niva = FALL_NIVA; s.at = noll; s.bidrag = {};
      s.hand = { typ: 'fall', steg: s.steg, at: noll };
    }
    s.at = Math.max(s.at, nu);
    return s;
  }
  // Fyller på med delta från tittaren vem ({ id, namn } eller null). En full mätare lyfter kvällen en nivå
  // (högst en per händelse); överskottet följer med. Muterar s.
  function fyll(s, r, delta, nu, vem) {
    if (!(delta > 0)) { s.niva = klamp(s.niva + (Number(delta) || 0), 0, 100, s.niva); return s; }
    if (vem && vem.id) {
      const b = s.bidrag[vem.id] || (Object.keys(s.bidrag).length < MAX_BIDRAG ? (s.bidrag[vem.id] = { namn: '', p: 0 }) : null);
      if (b) { b.p += delta; if (vem.namn) b.namn = String(vem.namn).slice(0, 40); }
    }
    const ny = s.niva + delta;
    if (!r.nivaer || ny < 100) { s.niva = klamp(ny, 0, 100, s.niva); return s; }
    const hjalte = basta(s), boss = arBoss(r, s.steg);
    s.steg += 1; s.rekord = Math.max(s.rekord || 1, s.steg);
    s.niva = Math.min(99, LYFT_NIVA + (ny - 100));
    s.bidrag = {};
    s.hand = { typ: boss ? 'boss' : 'upp', steg: s.steg, at: nu, hjalte: hjalte ? hjalte.namn : '' };
    return s;
  }
  // Den som fyllt mest på nivån (lika: den som kom först).
  function basta(s) {
    let b = null;
    for (const v of Object.values(s.bidrag || {})) if (v.namn && (!b || v.p > b.p)) b = v;
    return b;
  }
  function arFarsk(e, nu) {
    const at = Number(e && (e.at || (e.timestamp && Date.parse(e.timestamp))));
    return !(Number.isFinite(at) && at > 0 && nu - at > FARSKT_MS);
  }

  // ---------- läget per widget ----------
  const LAGE = new Map();   // id → { niva, at, senast }
  // STILLBILD FÖR PIXELVAKTEN (tests/helpers/katalognycklar.js REGI): tömningen ändrar nivån medan bilden
  // tas. stilla() låser varje mätare på sin startnivå, utan tömning och utan händelser.
  let STILLA = false;
  const widgetar = () => { try { return (typeof state !== 'undefined' && state && Array.isArray(state.widgets)) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  function lage(w, nu = Date.now()) {
    const id = String(w.id);
    let s = LAGE.get(id);
    if (!s) {
      s = nyKvall(regler(w).start, nu);
      try {
        const sp = JSON.parse(localStorage.getItem(LAGRING + id) || 'null');
        // Ett läge äldre än KVALL_GLAPP är förra kvällen: mätaren börjar om.
        if (sp && Number.isFinite(sp.niva) && Number.isFinite(sp.at) && nu - sp.at <= KVALL_GLAPP) {
          s.niva = klamp(sp.niva, 0, 100, s.niva); s.at = Math.min(sp.at, nu);
          s.steg = Math.round(klamp(sp.steg, 1, 9999, 1)); s.rekord = Math.max(s.steg, Math.round(klamp(sp.rekord, 1, 9999, 1)));
          if (sp.bidrag && typeof sp.bidrag === 'object') for (const [k, v] of Object.entries(sp.bidrag).slice(0, 20)) if (v && Number.isFinite(v.p)) s.bidrag[k] = { namn: String(v.namn || '').slice(0, 40), p: v.p };
        }
      } catch (_) {}
      LAGE.set(id, s);
    }
    // Tömningen fram till nu, lat: samma resultat oavsett hur ofta den räknas.
    if (STILLA) { Object.assign(s, nyKvall(regler(w).start, nu)); return s; }
    return tomTill(s, regler(w), nu);
  }
  function nyKvall(start, nu) { return { niva: start, at: nu, senast: {}, steg: 1, rekord: 1, bidrag: {}, hand: null }; }
  function spara(w) {
    const s = LAGE.get(String(w.id)); if (!s) return;
    // Bara de tio som fyllt mest på nivån sparas: det räcker för "Mest energi" efter en omladdning.
    const bidrag = Object.fromEntries(Object.entries(s.bidrag || {}).sort((a, b) => b[1].p - a[1].p).slice(0, 10));
    try { localStorage.setItem(LAGRING + w.id, JSON.stringify({ niva: Math.round(s.niva * 100) / 100, at: s.at, steg: s.steg, rekord: s.rekord, bidrag })); } catch (_) {}
  }
  function andra(w, delta, vem, nu = Date.now()) {
    const s = lage(w, nu);
    fyll(s, regler(w), delta, nu, vem);
    spara(w); uppdatera(w);
    return s.niva;
  }
  function satt(w, niva) { const s = lage(w); s.niva = klamp(niva, 0, 100, s.niva); spara(w); uppdatera(w); }
  // "Börja om": startnivån, nivå 1 och ett nytt kvällsrekord.
  function nollstall(w) { const s = lage(w); Object.assign(s, nyKvall(regler(w).start, Date.now())); spara(w); uppdatera(w); }

  // ---------- render ----------
  function tips(w, niva) {
    if (niva <= 0) return 'Energin är slut';
    if (niva >= 100) return 'Full energi!';
    return grundTips(w);
  }
  function grundTips(w) {
    const r = regler(w), delar = [];
    if (r.likes) delar.push('hjärtan'); if (r.gavor) delar.push('gåvor'); if (r.delning) delar.push('delningar');
    if (r.foljare) delar.push('följare'); if (r.chatt) delar.push('chatt');
    if (!delar.length) return 'Inga händelser fyller på';
    const text = delar.length === 1 ? delar[0] : delar.slice(0, -1).join(', ') + ' och ' + delar[delar.length - 1];
    return text.charAt(0).toUpperCase() + text.slice(1) + ' fyller på';
  }
  // Tipsraden med nivåerna: firandet eller fallet först, sedan larmet, sedan i tur och ordning (ROTERA_MS)
  // vad som fyller på, bossen, vem som fyllt mest och kvällens rekord. Ger { text, klass }.
  function rad(w, s, nu) {
    const r = regler(w), niva = Math.round(s.niva);
    if (!r.nivaer) return { text: tips(w, niva), klass: '' };
    const h = s.hand;
    if (h && !STILLA && nu - h.at >= 0 && nu - h.at < FIRA_MS) {
      if (h.typ === 'fall') return { text: 'Energin tog slut – tillbaka till nivå ' + h.steg, klass: 'em-fall' };
      const vem = h.hjalte ? ' · mest energi: ' + h.hjalte : '';
      return { text: (h.typ === 'boss' ? 'Bossen besegrad! Nivå ' : 'Nivå ') + h.steg + (h.typ === 'boss' ? '' : '!') + vem, klass: 'em-fira' };
    }
    if (niva <= 0) return { text: 'Energin är slut', klass: '' };
    if (niva < LAG_NIVA && takt(r, s.steg) > 0) return { text: s.steg > 1 ? 'Fyll på – annars faller nivå ' + s.steg : 'Fyll på innan energin tar slut', klass: 'em-lag' };
    const val = [grundTips(w)];
    if (arBoss(r, s.steg)) val.push('Bossnivå – fyll den för att besegra bossen');
    else val.push('Full mätare tar er till nivå ' + (s.steg + 1));
    const b = basta(s); if (b) val.push('Mest energi på nivån: ' + b.namn);
    if ((s.rekord || 1) > 1) val.push('Kvällens rekord: nivå ' + s.rekord);
    return { text: val[STILLA ? 0 : Math.floor(nu / ROTERA_MS) % val.length], klass: '' };
  }
  const stegText = (r, steg) => (arBoss(r, steg) ? 'BOSS · ' : 'NIVÅ ') + steg;
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const m = MODELL[w.emModell] ? w.emModell : 'vital', staende = w.emRiktning === 'staende';
    const nu = Date.now(), s = lage(w, nu), r = regler(w), niva = Math.round(s.niva), tr = rad(w, s, nu);
    const valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const skala = klamp(w.widgetScale, 0.1, 5, 1) * (klamp(w.width, 60, 900, staende ? 108 : 270) / (staende ? 108 : 270));
    const namn = String(w.emNamn == null ? 'LIVE-ENERGI' : w.emNamn).slice(0, 24) || 'LIVE-ENERGI';
    const klasser = (niva <= 0 ? ' em-tom' : '') + (tr.klass ? ' ' + tr.klass : '') + (arBoss(r, s.steg) ? ' em-boss' : '');
    return `<div class="widget vyra-energi em-${m}${staende ? ' em-staende' : ''}${klasser}${valt ? ' selected' : ''}" data-id="${esc(w.id)}" `
      + `style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;zoom:${skala.toFixed(3)};z-index:${Number(w.layer) || 1};--energi:${farg(w.emFarg)};--niva:${niva}%">`
      + `<div class="em-kort"><div class="em-huvud"><span class="em-namn" title="${esc(namn)}">${esc(namn)}</span>${r.nivaer ? `<span class="em-steg">${stegText(r, s.steg)}</span>` : ''}<span class="em-varde">${niva}%</span></div>`
      + `<div class="em-spar" role="progressbar" aria-label="${esc(namn)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${niva}"><div class="em-fyll"></div></div>`
      + `<div class="em-tips">${esc(tr.text)}</div></div>` + (valt ? '<span class="resize-handle">↘</span>' : '') + '</div>';
  };
  // Nivån byts på plats utan omritning av hela duken (tömningen tickar varje sekund).
  function uppdatera(w) {
    const rot = document.querySelector(`.vyra-energi[data-id="${String(w.id).replace(/["\\]/g, '\\$&')}"]`);
    if (!rot) return;
    const nu = Date.now(), s = lage(w, nu), r = regler(w), niva = Math.round(s.niva), tr = rad(w, s, nu);
    rot.style.setProperty('--niva', niva + '%');
    rot.classList.toggle('em-tom', niva <= 0);
    for (const k of ['em-fira', 'em-fall', 'em-lag']) rot.classList.toggle(k, tr.klass === k);
    rot.classList.toggle('em-boss', arBoss(r, s.steg));
    const st = rot.querySelector('.em-steg'); if (st) st.textContent = stegText(r, s.steg);
    const v = rot.querySelector('.em-varde'); if (v) v.textContent = niva + '%';
    const sp = rot.querySelector('.em-spar'); if (sp) sp.setAttribute('aria-valuenow', niva);
    const t = rot.querySelector('.em-tips'); if (t && t.textContent !== tr.text) t.textContent = tr.text;
  }
  setInterval(() => { for (const w of widgetar()) { if (!w.hidden) uppdatera(w); } }, 1000);
  setInterval(() => { for (const w of widgetar()) spara(w); }, 5000);

  // ---------- livehändelserna ----------
  // Tittaren bakom en händelse, för "Mest energi". Namnet är tittarens eget och skrivs alltid escapat.
  function vemAv(e) {
    const id = String((e && (e.userId || e.uniqueId || e.username)) || '');
    return id ? { id, namn: String(e.nickname || e.displayName || e.username || e.uniqueId || '').trim() } : null;
  }
  window.addEventListener('vyra-live-event', ev => {
    const e = ev && ev.detail, nu = Date.now();
    if (STILLA || !e || !arFarsk(e, nu)) return;
    for (const w of widgetar()) {
      if (w.hidden) continue;
      const s = lage(w, nu), p = poang(regler(w), e, nu, s.senast);
      if (p > 0) andra(w, p, vemAv(e), nu);
    }
  });

  // ---------- panelen ----------
  // Fält med decimaler (steg under 1) är textfält med decimalkomma: ett number-fält visar webbläsarens
  // eget format, och i en engelsk Chrome/OBS blev "0,5" till "0.5". Läses tillbaka med talUr().
  const tal = (id, etikett, v, min, max, steg = 1, hjalp = '') => `<label>${esc(etikett)}${steg < 1
    ? `<input id="${id}" type="text" inputmode="decimal" data-min="${min}" data-max="${max}" value="${String(v).replace('.', ',')}">`
    : `<input id="${id}" type="number" min="${min}" max="${max}" step="${steg}" value="${v}">`}</label>${hjalp ? `<small>${esc(hjalp)}</small>` : ''}`;
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const r = regler(w), m = MODELL[w.emModell] ? w.emModell : 'vital', f = farg(w.emFarg);
    return `<h3>ENERGIMÄTARE</h3><div class="template-badge">FYLLS AV TITTARNA · TÖMS ÖVER TID</div><div hidden><input id="pt" value="Energimätare"><input id="pv" value=""></div>`
      + `<div class="property-group"><h4>MODELL</h4><label>Modell<select id="emModell">${MODELLER.map(x => `<option value="${x[0]}"${x[0] === m ? ' selected' : ''}>${esc(x[1])}</option>`).join('')}</select></label>`
      + `<label>Riktning<select id="emRiktning"><option value="liggande"${w.emRiktning !== 'staende' ? ' selected' : ''}>Liggande</option><option value="staende"${w.emRiktning === 'staende' ? ' selected' : ''}>Stående (fylls uppåt)</option></select></label>`
      + `<label>Namn<input id="emNamn" maxlength="24" value="${esc(w.emNamn == null ? 'LIVE-ENERGI' : w.emNamn)}"></label>`
      + `<div class="em-farger" id="emFarger">${FARGER.map(([c, n]) => `<button type="button" data-em-farg="${c}" title="${esc(n)}" aria-pressed="${c.toLowerCase() === f.toLowerCase()}" style="background:${c}"></button>`).join('')}</div>`
      + `<label>Egen färg<input id="emFarg" type="color" value="${f}"></label></div>`
      // Panelramen (vyra-paket-panel.js) flyttar blocken och raderna till sina sektioner med id:t; .pk-under syns bara i ramen.
      + `<div class="property-group"><h4>VAD FYLLER PÅ?</h4><div id="emBlockFyll"><small class="pk-under">Vad fyller på?</small>`
      + tal('emLikes', 'Poäng per 10 hjärtan', r.likes, 0, 20, 0.5)
      + tal('emGavor', 'Poäng per diamant', r.gavor, 0, 10, 0.1, 'En gåva ger högst ' + MAX_PER_GAVA + ' poäng.')
      + tal('emDelning', 'Poäng per delning', r.delning, 0, 50)
      + tal('emFoljare', 'Poäng per ny följare', r.foljare, 0, 50)
      + tal('emChatt', 'Poäng per chattmeddelande', r.chatt, 0, 20, 0.5, '0 = chatten räknas inte.')
      + tal('emChattPaus', 'Spamskydd: sekunder per tittare', r.chattPaus, 0, 600, 1, 'Samma tittare räknas högst en gång under pausen.')
      + `</div></div><div class="property-group"><h4>TÖMNING</h4><div id="emBlockTomning"><small class="pk-under">Tömning</small>`
      + tal('emTomning', 'Töms med (poäng per minut)', r.tomning, 0, 100, 0.5, '0 = töms aldrig.')
      + tal('emStart', 'Startnivå', r.start, 0, 100)
      + `<button type="button" id="emNollstall">Börja om från startnivån och nivå 1</button></div></div>`
      + `<div class="property-group"><h4>NIVÅER</h4><div id="emBlockNivaer"><small class="pk-under">Nivåer</small>`
      + `<label><input id="emNivaer" type="checkbox"${r.nivaer ? ' checked' : ''}> Full mätare tar kvällen till nästa nivå</label>`
      + `<small>Mätaren börjar om på ${LYFT_NIVA} % och töms fortare för varje nivå. Tar energin slut faller den tillbaka en nivå.</small>`
      + tal('emSvarare', 'Snabbare tömning per nivå (procent)', r.svarare, 0, 50, 1, 'Högst ' + MAX_FAKTOR + ' gånger så snabbt som på nivå 1.')
      + `<label><input id="emBoss" type="checkbox"${r.boss ? ' checked' : ''}> Var ${BOSS_VAR}:e nivå är en boss som töms fortare</label></div></div>`
      + `<div class="property-group"><h4>TESTA</h4><div id="emBlockTesta"><small class="pk-under">Testa här i studion</small><div class="em-test"><button type="button" data-em-test="10">+10</button> <button type="button" data-em-test="-20">−20</button> <button type="button" data-em-test="tom">Tom</button> <button type="button" data-em-test="full">Full</button></div><small>Bara här i studionfliken. OBS påverkas inte.</small></div></div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${Number(w.width) || (w.emRiktning === 'staende' ? 108 : 270)}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`
      + `<button class="delete" id="del">Ta bort</button>`;
  };

  // ---------- katalogen ----------
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-em-skapa]')) return;
    const sek = document.createElement('section');
    sek.className = 'em-katalog';
    sek.innerHTML = '<h4>ENERGIMÄTARE</h4>';
    MODELLER.forEach(([id, namn, text]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.emSkapa = id; b.dataset.catalogKey = 'catalog:vyrapaket:energi:' + id;
      b.innerHTML = `<span><b>${esc(namn)}</b><small>${esc(text)}</small></span>`;
      b.onclick = () => {
        if (!window.VyraWidgets || typeof state === 'undefined') return;
        const w = window.VyraWidgets.create('catalog:vyrapaket:energi:' + id);
        state.widgets.push(w); selected = w.id;
        if (typeof save === 'function') save(); if (typeof render === 'function') render();
        if (typeof toast === 'function') toast('Energimätare · ' + namn + ' tillagd');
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
    const q = s => document.querySelector(s);
    const satta = (falt, v, ritaOm = true) => { w[falt] = v; if (typeof save === 'function') save(); if (ritaOm && typeof render === 'function') render(); else uppdatera(w); };
    let el;
    if ((el = q('#emModell'))) el.onchange = e => satta('emModell', MODELL[e.target.value] ? e.target.value : 'vital');
    if ((el = q('#emRiktning'))) el.onchange = e => { const st = e.target.value === 'staende'; w.width = st ? 108 : 270; satta('emRiktning', st ? 'staende' : 'liggande'); };
    if ((el = q('#emNamn'))) el.onchange = e => satta('emNamn', String(e.target.value || '').slice(0, 24));
    if ((el = q('#emFarg'))) el.oninput = e => satta('emFarg', farg(e.target.value));
    document.querySelectorAll('[data-em-farg]').forEach(b => { b.onclick = () => satta('emFarg', farg(b.dataset.emFarg)); });
    [['#emLikes', 'emLikes', 0, 20, 1], ['#emGavor', 'emGavor', 0, 10, 0.5], ['#emDelning', 'emDelning', 0, 50, 5], ['#emFoljare', 'emFoljare', 0, 50, 5],
      ['#emChatt', 'emChatt', 0, 20, 0], ['#emChattPaus', 'emChattPaus', 0, 600, 10], ['#emTomning', 'emTomning', 0, 100, 6], ['#emStart', 'emStart', 0, 100, 50]]
      .forEach(([sel, falt, min, max, std]) => { const f = q(sel); if (f) f.onchange = e => satta(falt, klamp(+String(e.target.value).replace(',', '.'), min, max, std), false); });
    if ((el = q('#emNollstall'))) el.onclick = () => nollstall(w);
    if ((el = q('#emNivaer'))) el.onchange = e => satta('emNivaer', !!e.target.checked);
    if ((el = q('#emBoss'))) el.onchange = e => satta('emBoss', !!e.target.checked);
    if ((el = q('#emSvarare'))) el.onchange = e => satta('emSvarare', klamp(+String(e.target.value).replace(',', '.'), 0, 50, 15), false);
    document.querySelectorAll('[data-em-test]').forEach(b => {
      b.onclick = () => { const v = b.dataset.emTest; if (v === 'tom') satt(w, 0); else if (v === 'full') satt(w, 100); else andra(w, Number(v)); };
    });
  };

  function stilla() { STILLA = true; for (const w of widgetar()) { lage(w); uppdatera(w); } return document.querySelectorAll('.vyra-energi').length; }
  window.VyraEnergimatare = Object.freeze({ typ: TYP, MODELLER, FARGER, regler, poang, tomt, takt, arBoss, tomTill, fyll, basta, rad, nyKvall, arFarsk, slag, tips, lage, andra, satt, nollstall, stilla,
    MAX_PER_GAVA, FARSKT_MS, LYFT_NIVA, FALL_NIVA, MAX_FAKTOR, BOSS_VAR, BOSS_FAKTOR, FIRA_MS, ROTERA_MS, LAG_NIVA, KVALL_GLAPP, _lage: LAGE });
  try { if (typeof render === 'function') render(); } catch (_) {}
})();
