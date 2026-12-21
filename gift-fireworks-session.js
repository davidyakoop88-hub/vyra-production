/* Gift Fireworks live-väg: egen kö, skild från den delade serie-kön för alerts.

   ETT I TAGET SOM STANDARD (användarens beslut 2026-10-18). Tidigare spelade tre avsändare
   samtidigt i tre filer (SAMTIDIGA = 3). Under LIVE 2026-10-17 kom tre gåvor med ett par sekunders
   mellanrum och syntes som tre fyrverkerier bredvid varandra. Nu gäller:

   1. Antalet samtidiga är widgetens "Samtidiga fyrverkerier" (VyraFireworks.lanesFor), standard 1.
      Ett uttryckligt sparat val (t.ex. 3) respekteras.
   2. En plats blir ledig när fyrverkeriet når sin TOPP (VyraFireworks.releaseFor), inte när hela
      visningstiden har gått. Toppen kommer från motorns egen tidslinje — festivalens enkla sol plus
      fyra hjärtan står färdiga 3,09 s in — så nästa startar ca 3,2 s efter det förra, som tonar ut i
      sin egen takt.
   3. Kön trycks ihop när den blir lång (mer än KO_TRYCK väntande):
      a. samma avsändares väntande gåvor slås ihop till EN, med summerat värde — värdet styr nivån,
         inte antalet tryck (beslut 2026-09-19);
      b. tempot höjs för gåvan som startar: 1 + (väntande - 5) / 5, högst 2 (30 väntande -> 2x),
         vilket kortar både visningstiden och tiden till toppen;
      c. en gåva som väntat längre än MAX_ALDER_MS spelas inte alls. En sammanslagen gåva räknas från
         den SENASTE i högen — förr kastades en ny gåva för att en gammal låg i samma hög.
   4. En pågående raketserie (Gåvoraketer, 0,5 s per raket) skyndar på så fort någon väntar
      (VyraFireworks.skynda). Live 2026-12-10 höll en serie ×100 kön i drygt 50 s.
   5. FYRVERKERIET STARTAR VID FÖRSTA TAPPET (användarens beslut 2026-12-21). Förut väntade det på
      gåvostreakens slutframe, alltså tills tittaren slutat tappa och TikTok skickat repeatEnd: en
      enstaka Rose ca 1 s, en kombo lika länge som tappandet plus TikToks väntan. Nu köas streakens
      första frame (live-client.js `vyra-gava-tidig`) direkt, med ETT taps värde. När slutframen
      kommer (samma streakId) VÄXER fyrverkeriet:
        a. står det fortfarande i kön byts det mot slutsumman — ett fyrverkeri, i full storlek;
        b. har det redan spelat köas slutsumman som en större smäll efter, om streaken blev större
           än första tappet (en enstaka gåva spelas alltså bara en gång);
        c. slogs det ihop med samma avsändares andra gåvor i en lång kö läggs bara resten till;
        d. stoppades det av widgetens minsta gåvovärde prövas slutsumman som en vanlig gåva.
      Gåvan RÄKNAS fortfarande bara en gång, på slutframen: det här är bara visning. */
(function (root) {
  'use strict';
  const TYPER = new Set(['gift', 'gift_combo', 'giftcombo']);
  const NODBROMS = 200;
  const KO_TRYCK = 5, MAX_TEMPO = 2, MAX_ALDER_MS = 60000, MARGINAL_MS = 100;
  const ko = [], aktiva = new Map();
  // streakId -> { post, tidig, lage: 'koad' | 'spelad' | 'avvisad', at }. Se punkt 5 ovan.
  const STREAK_MINNE_MS = 300000, STREAK_MAX = 300, streaks = new Map();
  let generation = 0, sekvens = 0, forsok = null, kastade = 0, forsenade = 0, ihopslagna = 0;
  // Samma klocka som renderaren (dataset.release/expires), så kön och filerna inte kan glida isär.
  const nu = () => Date.now();
  function filer(jobb) {
    const n = Number(root.VyraFireworks?.lanesFor?.(jobb));
    return Number.isFinite(n) && n >= 1 ? Math.min(5, Math.floor(n)) : 1;
  }
  function visningsMs(jobb) {
    if (root.VyraFireworks?.durationFor) return root.VyraFireworks.durationFor(jobb) + 200;
    let w = null;
    // `state` ar en const i studio.js och hamnar aldrig pa window — `root.state` var alltid undefined,
    // sa kon raknade med standardtiden i stallet for widgetens egen (2026-10-18).
    try {
      const st = typeof state !== 'undefined' ? state : root.VyraSessionState?.activeState?.();
      w = Array.isArray(st?.widgets) ? st.widgets.find(x => x && x.type === 'templateGiftFireworks') : null;
    } catch (_) {}
    return Math.max(0, Number(w?.fwDuration) || 5) * 1000 + 200;
  }
  function startavstandMs(jobb) {
    const t = Number(root.VyraFireworks?.releaseFor?.(jobb));
    return Number.isFinite(t) && t > 0 ? t + MARGINAL_MS : visningsMs(jobb);
  }
  const tempoFor = vantande => vantande > KO_TRYCK ? Math.min(MAX_TEMPO, 1 + (vantande - KO_TRYCK) / KO_TRYCK) : 1;
  function avsandare(j) {
    if (!j || j.isAnonymous) return '';
    const k = j.userId || j.uniqueId || j.username;
    return k ? String(k) : '';
  }
  const antal = j => Math.max(1, Math.floor(Number(j.combo ?? j.repeatcount ?? j.count) || 1));
  function varde(j) {
    const v = Number(root.VyraFireworks?.vardeAv?.(j));
    return Number.isFinite(v) && v > 0 ? v : undefined;
  }
  function slaIhop(a, b) {
    const va = varde(a), vb = varde(b);
    const ut = { ...((vb || 0) > (va || 0) ? b : a), id: a.id, combo: antal(a) + antal(b),
      sammanslagna: (a.sammanslagna || 1) + (b.sammanslagna || 1) };
    delete ut.repeatcount; delete ut.count;
    if (va !== undefined || vb !== undefined) { const s = (va || 0) + (vb || 0); ut.diamonds = s; ut.coins = s; delete ut.diamondCount; }
    return ut;
  }
  function bokaForsok() {
    if (forsok !== null) return;
    const g = generation;
    forsok = root.setTimeout(() => { if (g !== generation) return; forsok = null; nasta(); }, 100);
  }
  function klar(id, g) {
    if (g !== generation || !aktiva.has(id)) return;
    root.clearTimeout(aktiva.get(id)); aktiva.delete(id); nasta();
  }
  function nasta() {
    while (ko.length && aktiva.size < filer(ko[0].jobb)) {
      if (nu() - ko[0].koad > MAX_ALDER_MS) {
        ko.shift(); forsenade += 1;
        try { root.console.warn(`[VYRA gift-fireworks] gåva äldre än ${MAX_ALDER_MS / 1000} s spelas inte (${forsenade} hittills)`) } catch (_) {}
        continue;
      }
      if (typeof root.triggerGiftFireworks !== 'function' || root.VyraFireworks?.capacityFor?.(ko[0].jobb) === false) {
        bokaForsok(); return;
      }
      const tempo = tempoFor(ko.length);
      const post = ko.shift(), ursprung = post.jobb;
      const jobb = tempo > 1 ? { ...ursprung, __tempo: tempo } : ursprung;
      const spelade = root.triggerGiftFireworks(jobb) !== false;
      markeraStreaks(post, spelade ? 'spelad' : 'avvisad');
      if (!spelade) continue;
      const id = ++sekvens, g = generation;
      aktiva.set(id, root.setTimeout(() => klar(id, g), startavstandMs(jobb)));
    }
    if (ko.length && aktiva.size) skyndaPa();
  }
  // Kortar väntan på det som spelar. Platsen släpps aldrig för tidigt: capacityFor frågar renderaren igen.
  function skyndaPa() {
    let kvar = null;
    try { kvar = root.VyraFireworks?.skynda?.() ?? null } catch (_) {}
    if (kvar === null || !Number.isFinite(kvar)) return;
    const g = generation;
    for (const [id, timer] of aktiva) {
      root.clearTimeout(timer);
      aktiva.set(id, root.setTimeout(() => klar(id, g), Math.max(0, kvar) + MARGINAL_MS));
    }
  }
  // Svarar med kö-posten gåvan hamnade i (null om den kastades), så en streak kan hitta tillbaka.
  function koa(jobb) {
    if (ko.length >= KO_TRYCK) {
      const vem = avsandare(jobb), fore = vem && ko.find(p => avsandare(p.jobb) === vem);
      if (fore) { fore.jobb = slaIhop(fore.jobb, jobb); fore.koad = nu(); ihopslagna += 1; nasta(); return fore; }
    }
    if (ko.length >= NODBROMS) {
      kastade += 1;
      try { root.console.warn(`[VYRA gift-fireworks] kön är full (${NODBROMS}), kastade ${kastade} gåvor`) } catch (_) {}
      return null;
    }
    const post = { jobb, koad: nu() };
    ko.push(post); nasta();
    return post;
  }

  // ---- Punkt 5: första tappet och slutframen ----
  function markeraStreaks(post, lage) {
    post.lage = lage;
    if (!post.streaks) return;
    for (const id of post.streaks) { const s = streaks.get(id); if (s && s.post === post) s.lage = lage; }
  }
  function rensaStreaks() {
    const grans = nu() - STREAK_MINNE_MS;
    for (const [id, s] of streaks) if (s.at < grans || streaks.size > STREAK_MAX) streaks.delete(id); else break;
  }
  function tidigGava(e) {
    if (!e || typeof e !== 'object' || !e.streakId) return;
    const id = String(e.streakId);
    if (streaks.has(id)) return;
    const tidig = { ...e, type: 'gift' };
    const post = koa(tidig);
    if (!post) return;
    rensaStreaks();
    // Posten kan redan ha startat (koa startar direkt när en plats är ledig): då står utfallet på posten.
    const startad = !ko.includes(post);
    streaks.set(id, { post, tidig, lage: startad ? (post.lage || 'spelad') : 'koad', at: nu() });
    if (!startad) (post.streaks || (post.streaks = [])).push(id);
  }
  // Det slutframen tillför utöver första tappet: summan minus tappet, antalet minus tappets.
  function resten(slut, tidig) {
    const v = (varde(slut) || 0) - (varde(tidig) || 0), n = antal(slut) - antal(tidig);
    if (!(v > 0) && !(n > 0)) return null;
    const ut = { ...slut, combo: Math.max(1, n) };
    delete ut.repeatcount; delete ut.count; delete ut.value; delete ut.diamondCount;
    if (v > 0) { ut.diamonds = v; ut.coins = v; }
    return ut;
  }
  function slutGava(e) {
    const id = e.streakId != null && String(e.streakId), s = id && streaks.get(id);
    if (!s) { koa(e); return; }
    streaks.delete(id);
    if (s.lage === 'avvisad') { koa(e); return; }
    if (s.lage === 'koad' && ko.includes(s.post)) {
      if (s.post.jobb === s.tidig) { s.post.jobb = e; s.post.koad = nu(); }
      else { const r = resten(e, s.tidig); if (r) { s.post.jobb = slaIhop(s.post.jobb, r); s.post.koad = nu(); } }
      if (s.post.streaks) s.post.streaks = s.post.streaks.filter(x => x !== id);
      return;
    }
    // Redan spelat: slutsumman som större smäll, men bara om streaken blev större än första tappet.
    if (resten(e, s.tidig)) koa(e);
  }
  function glom() {
    generation += 1; ko.length = 0; streaks.clear();
    for (const timer of aktiva.values()) root.clearTimeout(timer);
    aktiva.clear();
    if (forsok !== null) root.clearTimeout(forsok);
    forsok = null; kastade = 0; forsenade = 0; ihopslagna = 0;
  }
  const tidigareRoute = root.routeLiveBattleEvent;
  root.routeLiveBattleEvent = function (event = {}) {
    if (typeof tidigareRoute === 'function') tidigareRoute(event);
    if (event && typeof event === 'object' && TYPER.has(String(event.type || '').toLowerCase())) slutGava(event);
  };
  root.addEventListener('vyra-gava-tidig', ev => { try { tidigGava(ev && ev.detail); } catch (err) { root.console?.warn?.('[VYRA gift-fireworks]', err); } });
  root.addEventListener('vyra-session-ended', glom);
  root.VyraSessionState?.registerTeardown?.('gift-fireworks-session', glom);
  root.VyraGiftFireworks = {
    koLangd: () => ko.length, spelar: () => aktiva.size > 0, aktiva: () => aktiva.size,
    kastade: () => kastade, forsenade: () => forsenade, ihopslagna: () => ihopslagna,
    regler: Object.freeze({ KO_TRYCK, MAX_TEMPO, MAX_ALDER_MS }),
    nastaNu: () => { const id = aktiva.keys().next().value; if (id !== undefined) klar(id, generation); else nasta() },
    glom
  };
})(window);
