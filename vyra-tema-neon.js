(function () {
  'use strict';
  // TEMANA GREKISK NEON OCH KUNGLIGT BLÅ (2026-12-24): i ETT tema har topplistan, Top Gift, Top Streak, Matchens MVP, gåvofyrverkeriet
  // och hjärtfontänen samma stil, färger och text. Kunden väljer temat i "Färdigt upplägg" (vyra-upplagg.js).
  //
  // EN VANLIG WIDGET MED FÄLTET vyraTema ('grekisk' eller 'kung'). Typ, livefält och paneler är de vanliga; bara ritningen är temats.
  // En widget utan fältet går genom kedjan orörd. Fyrverkeriet ritas av gift-fireworks.js (egen sida i ramen) och
  // fontänen av vyra-tema-fontan.js; den här filen har rot(), text och ringar för de fyra andra.
  //
  // LIVEDATAN SKRIVS DÄR DEN ALLTID SKRIVITS. .tn-data är dolt och bär noderna som live-leaderboard.js,
  // gift-event-images.js, live-zero-state.js och vyra-tom-widget.js skriver i (.toplike-row, .topgift-copy strong …).
  // .tn-syn är det publiken ser: synka() kopierar dit med korta tal (71K) och namn som får plats. Gåvans och
  // profilens bilder ligger direkt i .tn-syn, eftersom topgift-video.js mäter och spelar ovanpå dem.
  // Värdena hämtas ur kedjans egen HTML, så demonollningen i sändningen är samma som i de andra designerna.
  if (window.VyraTemaNeon) return;

  // Temana delar all kod; utseendet står i vyra-tema-neon.css (data-tema). mvpNamn = bredden MVP:ns namn får, av 140.
  // I Kungligt blå är ramarna olika med flit (David): kronan till 1:an och MVP, fjärilsringen till de andra.
  const TEMAN = { grekisk: { mvpNamn: 132 }, kung: { mvpNamn: 184 } };
  // 3.7: utanför toplike-ljusring.js (3.5) och spellayout.js (3), innanför vyra-bildrad.js (4).
  const RANG = 3.7;
  const TYPSNITT = 'https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@800&display=swap';
  const PLATSHALLARE = /test-profile\.svg(?:[?#]|$)/;
  const LISTOR = { likes: 'hjarta', coins: 'mynt', points: 'stjarna' };
  const BYT_MS = 850;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = (v, f) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : f);
  const iOverlay = () => typeof VYRA_OVERLAY !== 'undefined' ? !!VYRA_OVERLAY : new URLSearchParams(location.search).has('overlay');
  const arVald = w => typeof selected !== 'undefined' && selected === w.id;

  // ---------- text ----------
  // Första bokstaven eller siffran i namnet, för den som saknar bild.
  const bokstav = namn => { const t = [...String(namn || '')].find(c => /\p{L}|\p{N}/u.test(c)); return t ? t.toUpperCase() : ''; };
  // Korta tal (David 2026-12-24: "71K, mindre och bättre"). Avrundas nedåt: 71 999 är inte 72K än.
  function kortTal(n) {
    n = Math.max(0, Math.floor(num(n, 0)));
    if (n >= 1e9) return String(Math.floor(n / 1e8) / 10).replace('.', ',') + 'B';
    if (n >= 1e6) return String(Math.floor(n / 1e5) / 10).replace('.', ',') + 'M';
    return n >= 1000 ? Math.floor(n / 1000) + 'K' : String(n);
  }
  // Talet ur en text som andra moduler skrivit: "♥ 48 200", "1,2 mn", "44 999".
  function lasTal(text) {
    const m = /(\d[\d\s.,]*)\s*(mdr|mn|m|b|tn|k)?(?![a-zåäö])/i.exec(String(text || ''));
    if (!m) return 0;
    const enhet = { mdr: 1e9, b: 1e9, mn: 1e6, m: 1e6, tn: 1e3, k: 1e3 }[(m[2] || '').toLowerCase()];
    return enhet ? Math.round(parseFloat(m[1].replace(/\s/g, '').replace(',', '.')) * enhet) : Number(m[1].replace(/\D/g, ''));
  }

  // ---------- roten ----------
  const arTema = w => !!(w && Object.hasOwn(TEMAN, w.vyraTema || '') && Object.hasOwn(RITA, w.type));
  // Byggs från grunden (som spellayout.js rot): familjeklassernas !important-regler i kedjans rot hör inte hit.
  function rot(w, klass, bas, extra, attr) {
    const bredd = Math.max(40, num(w.width, bas)), zoom = Math.min(5, Math.max(0.1, num(w.widgetScale, 1) || 1));
    const stil = `${w.hidden ? 'display:none!important;' : ''}left:${num(w.x, 0)}px;top:${num(w.y, 0)}px;width:${bredd}px;`
      + `opacity:${num(w.opacity, 100) / 100};z-index:${num(w.layer, 1)};zoom:${zoom};--s:${(bredd / bas).toFixed(4)}px;${extra || ''}`;
    return `<div class="widget vyra-tema-neon ${klass}${w.hidden ? ' widget-hidden' : ''}${arVald(w) ? ' selected' : ''}" data-id="${esc(w.id)}" data-tema="${esc(w.vyraTema)}"${attr || ''} style="${stil}">`;
  }
  const handtag = w => (arVald(w) ? '<span class="resize-handle">↘</span>' : '');
  const ring = (bild, namn, klass) => `<div class="tn-ring"><i class="tn-f ${klass || ''}"><span class="tn-bok">${esc(bokstav(namn))}</span>`
    + `<img class="tn-foto" src="${esc(bild)}" alt="" draggable="false"></i><i class="tn-l tn-bo"></i><i class="tn-l tn-m"></i><i class="tn-l tn-lo"><b></b></i></div>`;
  const text = (el, reserv) => (el ? el.textContent.trim() : reserv || '');
  const bildAv = (kedja, sel, reserv) => { const i = kedja.querySelector(sel); return (i && i.getAttribute('src')) || reserv; };
  const PROFIL = 'assets/images/test-profile.svg', ROS = 'assets/gifts/events/0001_Rose.png';

  const RITA = {
    templateTopLike(w, kedja) {
      let data = '', syn = '';
      kedja.querySelectorAll('.toplike-row').forEach((rad, i) => {
        const st = rad.querySelector('strong'), em = rad.querySelector('em');
        const plats = e => { const p = e && e.getAttribute('data-noll-plats'); return p ? ` data-noll-plats="${esc(p)}"` : ''; };
        const prov = rad.getAttribute('data-prov'), namn = text(st), bild = bildAv(rad, 'img:not(.pro-frame-art)', PROFIL), n = i % 3 + 1;
        // Det tomma <i> först i <em>: live-leaderboard.js skrivTal() skriver då bara talet i textnoden efter det.
        data += `<div class="toplike-row" data-rad="${i}"${prov ? ` data-prov="${esc(prov)}"` : ''}><b>${i + 1}</b><img src="${esc(bild)}" alt="">`
          + `<span><strong${plats(st)}>${esc(namn)}</strong><small></small></span><em${plats(em)}><i></i>${esc(text(em, '0').replace(/^[^\d]+/, ''))}</em></div>`;
        syn += `<div class="tn-rad tn-${n}" style="--n:${i}"><div class="tn-portratt">${ring(bild, namn)}</div>`
          + `<span class="tn-bricka">${i + 1}</span><div class="tn-namn"><span class="tn-txt"></span></div>`
          + '<div class="tn-tal tn-txt"><span></span><i class="tn-ikon"></i></div></div>';
      });
      const av = [['showDataName', 'namn'], ['showProfile', 'bild'], ['showRank', 'plats'], ['showDataValue', 'varde']].filter(p => w[p[0]] === false).map(p => ' tn-utan-' + p[1]).join('');
      return rot(w, 'vyra-toplike tn-lista' + av, 173, `--u:${(Math.max(40, num(w.width, 173)) / 42).toFixed(4)}px;`, ` data-matt="${w.liveMetric === 'diamonds' || w.liveMetric === 'coins' ? 'coins' : w.liveMetric === 'points' ? 'points' : 'likes'}"`)
        + `<div class="tn-data" aria-hidden="true">${data}</div><div class="tn-syn">${syn}</div>${handtag(w)}</div>`;
    },
    templateTopGift(w, kedja) {
      const namn = text(kedja.querySelector('.topgift-copy strong, .tgf-plate strong, strong')), varde = text(kedja.querySelector('.topgift-copy em, .tgf-plate em, em'), '0');
      return rot(w, 'vyra-topgift play tn-gava tn-1', 134)
        + `<div class="tn-data topgift-copy" aria-hidden="true"><strong>${esc(namn)}</strong><em>${esc(varde.replace(/^[^\d]+/, ''))}</em></div>`
        + `<div class="tn-syn"><div class="tn-vand"><div class="vyra-flip tn-kort"><div class="tn-sida">${ring(bildAv(kedja, '.vyra-profile-face img', PROFIL), namn, 'vyra-profile-face')}</div>`
        + `<div class="tn-sida tn-bak vyra-gift-face"><img class="tn-gavobild" src="${esc(bildAv(kedja, '.vyra-gift-face img', ROS))}" alt="" draggable="false"></div></div></div>`
        + `<div class="tn-plak"><span class="tn-namn2 tn-txt"></span><span class="tn-tal2 tn-txt"><span></span><i class="tn-mynt"></i></span></div></div>${handtag(w)}</div>`;
    },
    templateTopStreak(w, kedja) {
      const st = kedja.querySelector('.approved-streak-copy strong, strong'), b = kedja.querySelector('.approved-streak-copy b, em b, b');
      const vila = b && b.parentElement && b.parentElement.hasAttribute('data-streak-vila') ? ' data-streak-vila style="display:none"' : '', namn = text(st);
      return rot(w, 'vyra-streak tn-combo tn-2', 134)
        + `<div class="tn-data approved-streak-copy" aria-hidden="true"><strong>${esc(namn)}</strong><em${vila}><b>${esc(text(b, '0'))}</b></em></div>`
        + `<div class="tn-syn"><div class="tn-hel"><span class="streak-profile-face">${ring(bildAv(kedja, '.streak-profile-face img', PROFIL), namn)}</span></div>`
        + `<div class="tn-plak"><span class="tn-rad2"><span class="tn-txt tn-x"></span><span class="streak-gift-face"><img class="tn-gavobild" src="${esc(bildAv(kedja, '.streak-gift-face img', ROS))}" alt="" draggable="false"></span></span>`
        + `<span class="tn-namn2 tn-txt"></span></div></div>${handtag(w)}</div>`;
    },
    templateBattleMvp(w, kedja) {
      // Bilden är rotens första <img> och namnet dess <h2>: det är vad mvpSpelaPa i media.js skriver i.
      const namn = text(kedja.querySelector('h2, .mvpf-row strong'), w.mvpName || '');
      return rot(w, 'battle-mvp tn-mvp tn-1', 140, '', ' data-mvc-particles="off"')
        + `<div class="tn-syn"><div class="tn-hel">${ring(bildAv(kedja, 'img:not([class*="art"]):not(.ramb-bild)', PROFIL), namn)}<i class="tn-krans"></i></div>`
        + `<div class="tn-plak"><span class="tn-ord tn-txt">MVP</span><span class="tn-namn2 tn-txt"></span></div></div>`
        + `<div class="tn-data" aria-hidden="true"><h2>${esc(namn)}</h2></div>${handtag(w)}</div>`;
    },
    templateLikeFountain(w) {
      const F = window.VyraTemaFontan;
      return rot(w, 'tn-fontan', 432, `height:${Math.round(Math.max(40, num(w.width, 432)) * 288 / 432)}px!important;`)
        + `<div class="tn-syn">${iOverlay() ? '' : (F ? F.stillbild(w.vyraTema) : '')}<canvas class="tn-duk"></canvas></div>${handtag(w)}</div>`;
    }
  };

  function rita(w, html) {
    laddaTypsnitt();
    const mall = document.createElement('template');
    mall.innerHTML = html;
    let ut = RITA[w.type](w, mall.content);
    // Utan tittare döljs Top Gift och Top Streak helt i sändningen, som i alla andra designer.
    const TW = window.VyraTomWidget;
    if (iOverlay() && TW && TW.arTom(w)) ut = TW.dolj(ut);
    return ut;
  }

  let laddat = false, typsnittKlart = false;
  function laddaTypsnitt() {
    if (laddat) return;
    laddat = true;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = TYPSNITT;
    document.head.append(l);
    // Bredderna mäts om när typsnittet är här: namnen är kortade mot reservtypsnittet till dess.
    l.onload = () => { if (document.fonts && document.fonts.load) document.fonts.load("800 20px 'Barlow Semi Condensed'").then(() => { typsnittKlart = true; alla().forEach(r => synka(r)); }).catch(() => {}); };
  }

  // ---------- det synliga ----------
  const alla = () => [...document.querySelectorAll('.widget.vyra-tema-neon')];
  function satt(el, varde) { if (el && el.textContent !== varde) { el.textContent = varde; return true; } return false; }

  // Namnet får plats: krymps till högst 80 %, sedan kortas det tecken för tecken med "…". Mäts en gång per namn och bredd.
  function passa(el, namn, max, storlek) {
    if (!el) return;
    const ruta = max(), nyckel = namn + '|' + Math.round(ruta) + '|' + typsnittKlart;
    if (el.__tnPassad === nyckel) return;
    el.style.removeProperty('--z'); satt(el, namn);
    if (!(ruta > 0)) return;
    el.__tnPassad = nyckel;
    const bredd = () => el.scrollWidth - storlek();
    let b = bredd();
    if (b <= ruta + 1) return;
    el.style.setProperty('--z', Math.max(0.8, ruta / b * 0.985).toFixed(3));
    const t = [...namn];
    while (t.length > 1 && bredd() > ruta + 1) { t.pop(); el.textContent = t.join('').trimEnd() + '…'; }
  }
  const utfyllnad = el => () => { const s = getComputedStyle(el); return parseFloat(s.paddingLeft) + parseFloat(s.paddingRight); };

  // En platshållare i sändningen är ingen bild på tittaren: då står namnets första bokstav i ringen.
  function visaBild(img, namn) {
    if (!img) return;
    const src = img.getAttribute('src') || '';
    img.classList.toggle('tn-saknas', !src || img.__tnFel === src || (PLATSHALLARE.test(src) && iOverlay()));
    const b = img.parentElement && img.parentElement.querySelector('.tn-bok');
    if (b) satt(b, bokstav(namn));
  }
  function spela(el, klass) { if (!el) return; el.classList.remove(klass); void el.offsetWidth; el.classList.add(klass); }

  const SYNK = {
    'tn-lista'(r) {
      const lista = r.dataset.cycleMode || r.dataset.matt || 'likes';
      const byter = r.__tnLista !== undefined && r.__tnLista !== lista;
      r.__tnLista = lista;
      const u = r.clientWidth / 42, forra = r.__tnNamn || [], nu = [];
      const rader = [...r.querySelectorAll(':scope > .tn-data > .toplike-row')], syn = r.querySelector(':scope > .tn-syn');
      const fyll = () => {
        rader.forEach((d, i) => {
          const p = syn.children[i];
          if (!p) return;
          // En plats utan tittare visas inte: två som gillat ger två rader, inte en tom ring till.
          const namn = text(d.querySelector('strong')), tom = !namn && !(r.classList.contains('tn-utan-namn') && lasTal(text(d.querySelector('em')))),
            dold = tom || d.style.getPropertyValue('display') === 'none', src = d.querySelector('img').getAttribute('src');
          p.style.display = dold ? 'none' : '';
          nu.push(dold ? '' : namn || ' ');
          if (dold) return;
          const f = p.querySelector('.tn-foto');
          if (f.getAttribute('src') !== src) f.setAttribute('src', src);
          visaBild(f, namn);
          const n = p.querySelector('.tn-namn > span');
          passa(n, namn, () => 19.5 * u, utfyllnad(n));
          satt(p.querySelector('.tn-tal > span'), kortTal(lasTal(text(d.querySelector('em')))));
          if (r.__tnNamn && forra[i] !== nu[i]) spela(p, 'tn-ny');
        });
        r.dataset.ikon = LISTOR[lista] || 'hjarta';
        r.__tnNamn = nu.some(Boolean) ? nu : undefined;
        if (r.__tnNamn) entre(r);
      };
      if (r.__tnByter) return;
      if (!byter) { fyll(); return; }
      // LISTBYTE: raderna rullar ut, den nya listan rullar in. Livedatan som skrivs under tiden väntar i datalagret.
      r.__tnByter = true;
      syn.classList.remove('tn-in'); syn.classList.add('tn-ut');
      setTimeout(() => {
        r.__tnByter = false; if (!r.isConnected) return;
        syn.classList.remove('tn-ut'); r.__tnNamn = undefined; synka(r); rullaIn(syn);
      }, BYT_MS);
    },
    'tn-gava'(r) {
      const namn = text(r.querySelector('.tn-data strong')), v = kortTal(lasTal(text(r.querySelector('.tn-data em')))), n = r.querySelector('.tn-namn2');
      visaBild(r.querySelector('.tn-foto'), namn);
      passa(n, namn, () => 122 * r.clientWidth / 134, utfyllnad(n));
      satt(r.querySelector('.tn-tal2 > span'), v);
      if (r.__tnNamn !== undefined && r.__tnNamn !== namn + '|' + v) spela(r.querySelector('.tn-vand'), 'tn-byt');
      r.__tnNamn = namn + '|' + v;
    },
    'tn-combo'(r) {
      const em = r.querySelector('.tn-data em'), namn = text(r.querySelector('.tn-data strong')), vila = em.hasAttribute('data-streak-vila'), n = r.querySelector('.tn-namn2');
      const t = '×' + kortTal(lasTal(text(em))), rad = r.querySelector('.tn-rad2'), forst = r.__tnNamn === undefined;
      visaBild(r.querySelector('.tn-foto'), namn);
      passa(n, namn, () => 122 * r.clientWidth / 134, utfyllnad(n));
      rad.classList.toggle('tn-vila', vila);
      if (satt(r.querySelector('.tn-x'), t) && !forst) { spela(r.querySelector('.tn-x'), 'tn-slag'); spela(r.querySelector('.tn-ring'), 'tn-stot'); }
      r.__tnNamn = namn;
    },
    'tn-mvp'(r) {
      const namn = text(r.querySelector('h2')), n = r.querySelector('.tn-namn2');
      visaBild(r.querySelector('.tn-foto'), namn);
      passa(n, namn, () => TEMAN[r.dataset.tema].mvpNamn * r.clientWidth / 140, utfyllnad(n));
    }
  };
  function synka(r) {
    for (const k of Object.keys(SYNK)) if (r.classList.contains(k)) { try { SYNK[k](r); } catch (e) { if (!r.__tnFelat) { r.__tnFelat = true; console.warn('[VYRA] Temat:', e); } } }
  }

  // ---------- bevakning ----------
  // Klassen tas bort när inrullningen är klar, så att en ny tittare på en plats får sin egen (tn-ny).
  function rullaIn(syn) { spela(syn, 'tn-in'); clearTimeout(syn.__tnIn); syn.__tnIn = setTimeout(() => syn.classList.remove('tn-in'), 2400); }
  // Topplistan rullar in en gång per widget och sidladdning, inte vid varje omritning i studion.
  const inne = new Set();
  function entre(r) {
    if (inne.has(r.dataset.id) || !r.closest('.canvas')) return;
    inne.add(r.dataset.id); rullaIn(r.querySelector(':scope > .tn-syn'));
  }
  const vantar = new Set();
  let bokad = false;
  function boka(r) {
    vantar.add(r);
    if (bokad) return;
    bokad = true;
    // Samma bildruta som ändringen: observatören körs före ritningen, så ingen tom text hinner synas.
    queueMicrotask(() => { bokad = false; const l = [...vantar]; vantar.clear(); l.forEach(x => { if (x.isConnected) synka(x); }); });
  }
  function bevaka() {
    if (!document.body) return;
    alla().forEach(boka);
    new MutationObserver(lista => {
      let nytt = false;
      for (const m of lista) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement, r = t && t.closest && t.closest('.widget.vyra-tema-neon');
        // Det synliga lagret skriver synka() själv. Bara bildbytet där kommer utifrån (gåvan och profilen).
        if (r && r !== t && t.closest('.tn-syn')) { if (m.type === 'attributes' && t.tagName === 'IMG' && m.attributeName === 'src' && !r.classList.contains('tn-lista')) boka(r); }
        else if (r) boka(r);
        if (m.type === 'childList') m.addedNodes.forEach(x => {
          if (x.nodeType !== 1) return;
          nytt = true;
          (x.matches('.widget.vyra-tema-neon') ? [x] : [...x.querySelectorAll('.widget.vyra-tema-neon')]).forEach(boka);
        });
      }
      if (nytt) laka();
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['src', 'style', 'data-cycle-mode', 'data-streak-vila'] });
    document.addEventListener('error', e => {
      const i = e.target;
      if (i && i.tagName === 'IMG' && i.classList.contains('tn-foto')) { i.__tnFel = i.getAttribute('src'); i.classList.add('tn-saknas'); }
    }, true);
  }

  // ---------- wh-omslaget ----------
  let djup = 0;
  function install(sent, tvinga) {
    if (typeof wh !== 'function' || (!tvinga && wh.__vyraYtter >= RANG)) return;
    const tidigare = wh;
    const f = function (w) {
      if (djup) return tidigare.apply(this, arguments);
      djup++;
      try {
        const html = tidigare.apply(this, arguments);
        return arTema(w) ? rita(w, html) : html;
      } finally { djup--; }
    };
    f.__vyraYtter = RANG;
    wh = f;
    if (sent && typeof window.VyraRitaSnart === 'function') window.VyraRitaSnart();
    else { try { if (typeof render === 'function') render(); } catch (e) {} }
  }
  // Tappar ett sent skript omslaget ur kedjan läggs det ytterst igen, högst tre gånger per sida (se toplike-ljusring.js).
  let lakningar = 0;
  function laka() {
    if (lakningar >= 3 || typeof state === 'undefined' || !state || !Array.isArray(state.widgets)) return;
    const mina = new Set(state.widgets.filter(arTema).map(w => String(w.id)));
    if (!mina.size) return;
    const fel = [...document.querySelectorAll('.canvas .widget[data-id]')].some(el => mina.has(el.dataset.id) && !el.classList.contains('vyra-tema-neon'));
    if (fel) { lakningar++; install(true, true); }
  }

  window.VyraTemaNeon = { TEMAN, arTema, kortTal, lasTal, bokstav, synka };
  install();
  document.addEventListener('load', e => { if (e.target && e.target.tagName === 'SCRIPT') install(true); }, true);
  if (document.body) bevaka(); else addEventListener('DOMContentLoaded', bevaka, { once: true });
})();
