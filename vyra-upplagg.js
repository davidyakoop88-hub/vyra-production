// FÄRDIGT UPPLÄGG (2026-12-23): hela sändningen med ett klick, i fem stilar. Platserna är Davids: topplistan
// (Top Like som växlar med Top Coins) till vänster, Top Gift till höger, Top Streak under och ett stående
// likemål nere till höger — samma rutor som guiden i vyra-tiktok-lager.js.
//
// SKRIVER ALDRIG ÖVER KUNDENS LAYOUT. En sort som redan finns i layouten hoppas över; bara det som saknas
// läggs till. Enda undantaget är widgetar som ett upplägg lagt in och som ingen har rört sedan dess: de byts
// när man väljer en annan stil. "Orörd" avgörs mot en nybyggd widget, så minsta ändring gör den till kundens.
// Allt läggs in med ETT save(), så Ångra i Layout tar bort hela upplägget på en gång.
//
// MÅTTEN är uppmätta i studion efter det som syns (inte widgetens ruta) på duken 432 × 768.
(function (root) {
  'use strict';
  var VAXLA = { rankingCycle: true, cycleLikes: true, cycleCoins: true, cyclePoints: false, cycleSeconds: 15 };
  // Likemålet är Mål Pro · Stående sedan 2026-12-30 (Hjärttorn togs ur katalogen).
  var MAL = 'catalog:pggoal:7', MAL_PLATS = { x: 230, y: 520, width: 200, pg: { accent: '#ff4fa3', accent2: '#ffd24a', x: { design: '7', metric: 'likes', target: 1000 } } };
  var SORTER = { topplista: 'templateTopLike', toppgava: 'templateTopGift', streak: 'templateTopStreak', likemal: 'templatePgGoal',
    mvp: 'templateBattleMvp', fyrverkeri: 'templateGiftFireworks', fontan: 'templateLikeFountain' };
  // Temana Grekisk neon och Kungligt blå (vyra-tema-neon.js): sex widgetar med samma utseende. Platserna står i widget-factory.js TEMA_DELAR.
  var GREKISK = {}, KUNG = {};
  ['topplista', 'toppgava', 'streak', 'mvp', 'fyrverkeri', 'fontan'].forEach(function (d) { GREKISK[d] = ['catalog:tema:grekisk:' + d, {}]; KUNG[d] = ['catalog:tema:kung:' + d, {}]; });
  var STILAR = [
    { id: 'grekisk', namn: 'Grekisk neon', om: 'Sex widgetar med samma utseende: även MVP, gåvofyrverkeri och hjärtfontän.', delar: GREKISK },
    { id: 'kung', namn: 'Kungligt blå', om: 'Sex widgetar i safirblått och guld, med krona till 1:an och fjärilar runt de andra.', delar: KUNG },
    { id: 'neon', namn: 'Neon', om: 'Blå neonringar och en stor Top Gift med krona.', delar: {
      topplista: ['catalog:toplike:ljusring:vanster', Object.assign({ x: 144, y: 270, widgetScale: 0.381 }, VAXLA)],
      toppgava: ['catalog:topgift:premium:neon', { x: 408, y: 162, widgetScale: 0.667 }],
      streak: ['catalog:topstreak', { x: 702, y: 835, widgetScale: 0.392 }],
      likemal: [MAL, MAL_PLATS]
    } },
    { id: 'guld', namn: 'Guld', om: 'Guldkransar och tunna guldlinjer. Tar minst plats.', delar: {
      topplista: ['catalog:toplike:basic-v2', Object.assign({ x: 66, y: 158, widgetScale: 0.612 }, VAXLA)],
      toppgava: ['catalog:topgift:premium:royal', { x: 627, y: 228, widgetScale: 0.437 }],
      streak: ['catalog:topstreak:design:2', { x: 533, y: 639, widgetScale: 0.495 }],
      likemal: [MAL, MAL_PLATS]
    } },
    { id: 'fokus', namn: 'Fokus', om: 'Guldkransar och gåvan stor i en ruta.', delar: {
      topplista: ['catalog:toplike:basic-v2', Object.assign({ x: 66, y: 158, widgetScale: 0.612 }, VAXLA)],
      toppgava: ['catalog:topgift:premium:fokus', { x: 633, y: 244, widgetScale: 0.429 }],
      streak: ['catalog:topstreak:design:3', { x: 652, y: 734, widgetScale: 0.427 }],
      likemal: [MAL, MAL_PLATS]
    } }
  ];

  // Delar som uppläggen hade förut. En kund som lagt in dem och inte rört dem ska fortfarande kunna byta stil.
  var GAMMALT_MAL = ['catalog:socialgoal:likes:heart-tower:portrait', { x: 941, y: 1462, widgetScale: 0.331, textScale: 2 }];
  var TIDIGARE = { neon: [GAMMALT_MAL], fokus: [GAMMALT_MAL], guld: [GAMMALT_MAL,
    ['catalog:toplike:prism-vertical', Object.assign({ x: 50, y: 106, widgetScale: 0.925 }, VAXLA)]] };

  // Fälten en sändning skriver eller tömmer (media.js triggerBattleMvp, vyra-tom-widget.js). De är inte kundens ändring.
  var LIVEFALT = {
    templateBattleMvp: ['mvpName', 'mvpScore', 'profileImage'],
    templateTopGift: ['dataName', 'dataValue', 'profileImage', 'giftImage', 'giftName'],
    templateTopStreak: ['dataName', 'dataValue', 'profileImage', 'giftImage', 'giftName']
  };
  function skapa(stil, sort) { return bygg(stil, stil.delar[sort]); }
  function bygg(stil, d) {
    return Object.assign(root.VyraWidgets.create(d[0]), d[1], { upplagg: stil.id });
  }
  function hittaStil(id) { return STILAR.filter(function (s) { return s.id === id; })[0]; }
  function utanId(w) {
    var o = {};
    var live = LIVEFALT[w.type] || [];
    Object.keys(w).sort().forEach(function (k) { if (k !== 'id' && live.indexOf(k) < 0) o[k] = w[k]; });
    return JSON.stringify(o);
  }
  function ororda(w) {
    var stil = w && hittaStil(w.upplagg);
    if (!stil) return false;
    return Object.keys(stil.delar).some(function (sort) { return SORTER[sort] === w.type && utanId(skapa(stil, sort)) === utanId(w); })
      || (TIDIGARE[stil.id] || []).some(function (d) { return utanId(bygg(stil, d)) === utanId(w); });
  }
  // Fristående widgetar (egen länk) och speltemats delar hör inte till layouten på duken.
  function iLayouten(w) { return !!w && !root.VyraWidgets.isStandalone(w) && !w.spelTema; }
  function arSort(w, sort) {
    if (sort !== 'likemal') return w.type === SORTER[sort];
    if (w.type === 'templateSocialGoal') return !w.goalKind || w.goalKind === 'likes';
    return w.type === SORTER.likemal && !!(w.pg && w.pg.x) && w.pg.x.metric === 'likes';
  }

  // Ren uträkning: den nya listan, vad som lades till och vad kunden redan hade.
  function planera(widgets, id) {
    var stil = hittaStil(id);
    if (!stil) return null;
    var kvar = widgets.filter(function (w) { return !(iLayouten(w) && ororda(w)); });
    var nya = [], hade = [];
    Object.keys(SORTER).forEach(function (sort) {
      if (!stil.delar[sort]) return;
      if (kvar.some(function (w) { return iLayouten(w) && arSort(w, sort); })) hade.push(sort);
      else nya.push(skapa(stil, sort));
    });
    return { widgets: kvar.concat(nya), nya: nya, hade: hade };
  }

  root.VyraUpplagg = { STILAR: STILAR, SORTER: SORTER, planera: planera };
  if (typeof module === 'object' && module.exports) { module.exports = root.VyraUpplagg; return; }
  if (typeof document === 'undefined') return;

  var t = function (s) { return root.VyraLang && typeof root.VyraLang.t === 'function' ? root.VyraLang.t(s) : s; };
  function iEditorn() {
    return !document.documentElement.classList.contains('overlay-output') && typeof view !== 'undefined' && view === 'editor';
  }
  function mobil() {
    var c = document.querySelector('.editor-shell .canvas');
    return !c || (c.dataset.layoutFormat || 'mobile') === 'mobile';
  }

  function laggTill(id) {
    if (!mobil()) return null;
    var plan = planera(state.widgets, id);
    if (!plan) return null;
    if (!plan.nya.length) { root.toast && root.toast(t('Du har redan alla widgetar i upplägget. Inget ändrades.')); return plan; }
    state.widgets = plan.widgets;
    selected = null;
    save(); render();
    if (root.toast) root.toast(t(plan.hade.length
      ? 'Det som saknades är tillagt. Dina egna widgetar är orörda.'
      : 'Upplägget är tillagt. Tryck Ångra om du vill ha det som förut.'));
    return plan;
  }

  function oppna() {
    var gammal = document.querySelector('.upplagg-ruta');
    if (gammal) gammal.remove();
    var ok = mobil();
    var ruta = document.createElement('dialog');
    ruta.className = 'upplagg-ruta';
    ruta.setAttribute('aria-labelledby', 'upplagg-rubrik');
    ruta.innerHTML = '<header><h2 id="upplagg-rubrik"></h2><button type="button" class="upplagg-stang">×</button></header><p class="upplagg-intro"></p>' +
      '<div class="upplagg-stilar">' + STILAR.map(function (s) {
        return '<button type="button" class="upplagg-stil" data-upplagg="' + s.id + '"><img src="assets/upplagg/' + s.id + '.webp?v=3" alt="" width="432" height="622"><b></b><span></span></button>';
      }).join('') + '</div>';
    ruta.querySelector('h2').textContent = t('Färdigt upplägg');
    ruta.querySelector('.upplagg-stang').setAttribute('aria-label', t('Stäng'));
    ruta.querySelector('.upplagg-intro').textContent = t(ok
      ? 'Välj en stil så läggs widgetarna på plats. Det du redan har gjort rörs inte, och allt går att flytta efteråt.'
      : 'Färdiga upplägg finns för Mobil 9:16. Byt format högst upp i Layout.');
    ruta.querySelectorAll('.upplagg-stil').forEach(function (k, i) {
      k.querySelector('b').textContent = t(STILAR[i].namn);
      k.querySelector('span').textContent = t(STILAR[i].om);
      k.disabled = !ok;
      k.onclick = function () { ruta.close(); laggTill(STILAR[i].id); };
    });
    ruta.querySelector('.upplagg-stang').onclick = function () { ruta.close(); };
    ruta.addEventListener('click', function (e) { if (e.target === ruta) ruta.close(); });
    ruta.addEventListener('close', function () { ruta.remove(); });
    document.body.append(ruta);
    ruta.showModal();
  }

  // Knappen står över "+ Lägg till widget". lagerlista.js bygger om panelen vid varje ritning.
  function montera() {
    if (!iEditorn()) return;
    var under = document.querySelector('.editor-shell .elements > #toggleWidgetCatalog');
    if (!under) return;
    var k = under.parentNode.querySelector(':scope > .upplagg-knapp');
    if (!k) {
      k = document.createElement('button');
      k.type = 'button';
      k.className = 'upplagg-knapp';
      k.textContent = t('Färdigt upplägg');
      k.onclick = oppna;
    }
    if (k.nextElementSibling !== under) under.before(k);
  }
  var vy = document.querySelector('#view') || document.body;
  if (vy) new MutationObserver(montera).observe(vy, { childList: true, subtree: true });
  montera();
  root.VyraUpplagg.laggTill = laggTill;
  root.VyraUpplagg.oppna = oppna;
})(typeof window !== 'undefined' ? window : globalThis);
