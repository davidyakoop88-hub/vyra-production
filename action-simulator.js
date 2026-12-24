// Event Simulator — facit §5 i docs/referens/tikfinity-events-facit.md.
//
// Skickar ett syntetiskt men realistiskt event genom EXAKT samma väg ett riktigt TikTok-event tar
// (window.VyraLive.ingest), så varje trigger som lyssnar fyrar naturligt. Skild från "Testa"-
// knappen på en enskild Action, som bara spelar upp just den actionen utan att röra triggerkedjan.
//
// ALLA EVENT HÄRIFRÅN BÄR `__simulerad: true`. live-client.js hoppar då över inlärningen av gåvor,
// emotes och användare. Utan den flaggan hamnar `TestGifter` i användarväljaren och en falsk
// `Rose / 1 coins` i gåvokatalogen, märkt som inlärd från en riktig sändning — ett påstående om
// verkligheten som aldrig var sant. Uppmätt: de fem testanvändarna låg redan i väljaren hos alla
// som någonsin tryckt på en simuleringsknapp.
(() => {
  // Facit rad 1: fyra knappar. Rad 2: gåvorullgardin plus "Simulera Gåva".
  const KNAPPAR = [
    ['Simulera Follow', { type: 'follow', username: 'TestFollower', name: 'TestFollower' }],
    ['Simulera Share', { type: 'share', username: 'TestSharer', name: 'TestSharer' }],
    ['Simulera Subscribe', { type: 'subscribe', username: 'TestSubscriber', name: 'TestSubscriber' }],
    ['Simulera 15 Likes', { type: 'likes', username: 'TestLiker', name: 'TestLiker', count: 15 }]
  ];

  // Samma två källor som gåvoväljaren, inlärda först — se action-event-advanced.js gavolistan().
  // Dubbletten är medveten: simulatorn laddas i filer som inte har den andra filen i minnet, och en
  // delad global bara för en rullgardin hade kostat mer än de sex raderna.
  function gavor() {
    let lardda = [];
    try {
      const rad = JSON.parse(localStorage.getItem('vyra-seen-gifts-v1') || '[]');
      if (Array.isArray(rad)) lardda = rad.filter(g => g && g.name).map(g => ({ name: g.name, coins: Number(g.coins) || 0, lard: true }));
    } catch { /* tom katalog är ett giltigt läge, inte ett fel */ }
    const sedda = new Set(lardda.map(g => g.name.toLowerCase()));
    const manifest = (window.VYRA_GIFTS || [])
      .filter(g => !sedda.has(String(g.name || '').toLowerCase()))
      .map(g => ({ name: g.name, coins: 0, lard: false }));
    return [...lardda, ...manifest];
  }

  // BORTOM FACIT, OCH MEDVETET. `subscriberEmote`, `fanSticker` och `chatCommand` är triggrar som
  // inte går att prova utan att en riktig tittare gör just den saken — en Fan Club-sticker kräver
  // en fanklubbsmedlem. Att bygga en trigger som ingen kan verifiera är precis det mönster som
  // redan drabbat fem widgetar i det här projektet (se vyra_widget_live_trigger_pattern).
  //
  // Emote-id:t tas ur det som faktiskt setts live när det finns; annars ett uppenbart falskt id,
  // så att ett prov utan data inte ser ut som ett prov med data.
  function forstaSedda(nyckel) {
    try {
      const lista = JSON.parse(localStorage.getItem(nyckel) || '[]');
      return Array.isArray(lista) && lista[0] && lista[0].id ? lista[0].id : '';
    } catch { return '' }
  }

  function skicka(event) {
    const ingest = window.VyraLive && window.VyraLive.ingest;
    if (typeof ingest !== 'function') { window.toast?.('Livekedjan är inte igång än — vänta några sekunder'); return false }
    ingest({ ...event, __simulerad: true });
    return true;
  }

  // MÅNGA PÅ EN GÅNG (2026-12-23). En händelse i taget visar inte vad som händer när fem följer samtidigt och
  // gåvorna regnar: köer, väntetider och alarm som ligger på varandra. Samma väg som knapparna ovan, i följd.
  //   * `__massa` håller testet borta från det som sparas: poängen (points-system.js), dagshistoriken bakom
  //     topplistorna (live-leaderboard.js), "Bästa tid att gå live" (stream-time-analytics.js) och körloggens
  //     60 rader (action-logg.js), som annars hade trängt ut streamerns riktiga händelser.
  //   * Testnamnen tas bort ur studions topplistor en stund efter testet.
  //   * Är streamern live måste man trycka två gånger: egna Actions spelas upp på riktigt.
  const NAMN = ['Test1', 'Test2', 'Test3', 'Test4', 'Test5', 'Test6', 'Test7', 'Test8'];
  const vem = i => ({ username: NAMN[i % NAMN.length], name: NAMN[i % NAMN.length] });
  const like = i => ({ type: 'likes', ...vem(i), count: 15 });
  const folj = i => ({ type: 'follow', ...vem(i) });
  const dela = i => ({ type: 'share', ...vem(i) });
  function gava(i) {
    const valj = document.querySelector('#aeSimGift'), namn = valj?.value || 'Rose';
    const coins = (valj?.value && Number(valj.selectedOptions[0]?.dataset.coins)) || 1;
    return { type: 'gift', ...vem(i), giftName: namn, gift: namn, coins, diamonds: coins, count: 1 };
  }
  const MANGD = [
    ['5 följare på 2 sekunder', 5, 400, folj],
    ['10 gåvor på 5 sekunder', 10, 500, gava],
    ['300 likes på 5 sekunder', 20, 250, like],
    ['Fullt ös i 20 sekunder', 60, 333, i => [like, folj, gava, like, dela, gava][i % 6](i)]
  ];
  let korning = null;
  const arLive = () => { try { return !!window.VyraLiveSession?.runtime?.()?.aktivSession?.() } catch { return false } };
  const visaMangd = text => { const el = document.querySelector('#aeSimMangdStatus'); if (el) el.textContent = text; const s = document.querySelector('#aeSimStopp'); if (s) s.hidden = !korning };
  function mangdKlar(stoppad) {
    if (!korning) return;
    const k = korning; clearInterval(k.ur); korning = null;
    visaMangd(`${stoppad ? 'Stoppat' : 'Klart'}: ${k.skickade} händelser skickade, ${k.spelade} actions startade.`
      + (k.vilade ? ` ${k.vilade} hoppades över på grund av väntetid.` : '')
      + (k.stangd ? ` ${k.stangd} stoppades: skärmen är inte öppen i OBS.` : ''));
    setTimeout(() => { if (!korning) NAMN.forEach(n => { try { window.VyraLeaderboard?.remove?.(n) } catch { /* listan är inte laddad */ } }) }, 8000);
  }
  function mangd(nr) {
    if (korning) return;
    const [, antal, takt, gor] = MANGD[nr];
    korning = { skickade: 0, spelade: 0, vilade: 0, stangd: 0, ur: 0 };
    const steg = () => {
      if (!korning) return;
      if (!skicka({ ...gor(korning.skickade), __massa: true })) { mangdKlar(true); return }
      korning.skickade++;
      if (korning.skickade >= antal) { mangdKlar(false); return }
      visaMangd(`${korning.skickade} av ${antal} skickade…`);
    };
    korning.ur = setInterval(steg, takt);
    steg();
  }
  addEventListener('vyra-mangdtest-rad', e => {
    if (korning) (e.detail || []).forEach(rad => rad.actions.forEach(a => { if (a.skal === 'scen-offline') korning.stangd++; else if (a.skal) korning.vilade++; else korning.spelade++ }));
  });

  function render() {
    const ankare = document.querySelector('[data-ae-advanced-body]') || document.querySelector('.ae-timers-overview') || document.querySelector('.ae-scenes-overview') || document.querySelector('.ae-steps');
    if (!ankare || document.querySelector('.ae-simulator')) return;
    const lista = gavor();
    const section = document.createElement('section');
    section.className = 'ae-simulator card';
    section.innerHTML = `<header><h3>Event Simulator</h3><span>Skickar ett riktigt event genom hela kedjan</span></header>
      <p class="ae-sim-intro">Här kan du simulera events. Ingenting av det här lärs in — dina gåvo-, emote- och användarlistor rörs inte.</p>
      <div class="ae-simulator-buttons">${KNAPPAR.map(([etikett], i) => `<button type="button" data-sim="${i}">${etikett}</button>`).join('')}</div>
      <div class="ae-sim-rad">
        <select id="aeSimGift"><option value="">Välj gåva…</option>${lista.slice(0, 400).map(g => `<option value="${VyraSafe.text(g.name)}" data-coins="${g.coins}">${VyraSafe.text(g.name)}${g.coins ? ` · ${g.coins} coins` : ''}</option>`).join('')}</select>
        <button type="button" id="aeSimGiftBtn">Simulera Gåva</button>
      </div>
      <div class="ae-sim-rad ae-sim-extra">
        <button type="button" data-sim-typ="emote">Simulera Subscriber-emote</button>
        <button type="button" data-sim-typ="sticker">Simulera Fan Club-sticker</button>
        <button type="button" data-sim-typ="kommando">Simulera Kommando !hype</button>
      </div>
      <small class="ae-sim-hint">De tre sista finns för att emote-, sticker- och kommandotriggarna annars inte går att prova utan en riktig tittare som gör just den saken.</small>
      <div class="ae-sim-rad ae-sim-extra ae-sim-mangd">
        <strong>Många på en gång</strong>
        ${MANGD.map(([etikett], i) => `<button type="button" data-sim-mangd="${i}">${etikett}</button>`).join('')}
        <button type="button" id="aeSimStopp" hidden>Stoppa</button>
        <span id="aeSimMangdStatus" role="status"></span>
      </div>
      <small class="ae-sim-hint">Visar hur sändningen klarar en rusning. Testet räknas inte i poäng, statistik eller körlogg. Gåvan är den du valt ovan, annars Rose.</small>`;
    if (ankare.matches('[data-ae-advanced-body]')) ankare.append(section);
    else ankare.after(section); // äldre testskal

    section.querySelectorAll('[data-sim]').forEach(btn => btn.onclick = () => {
      const [etikett, event] = KNAPPAR[+btn.dataset.sim];
      if (skicka(event)) window.toast?.(etikett + ' skickat');
    });

    section.querySelectorAll('[data-sim-mangd]').forEach(btn => btn.onclick = () => {
      if (korning) return;
      if (arLive() && btn.dataset.saker !== '1') {
        btn.dataset.saker = '1'; setTimeout(() => { delete btn.dataset.saker }, 5000);
        visaMangd('Du är live. Tryck en gång till för att köra testet i sändningen.');
        return;
      }
      delete btn.dataset.saker;
      mangd(+btn.dataset.simMangd);
    });
    section.querySelector('#aeSimStopp').onclick = () => mangdKlar(true);
    if (korning) visaMangd('Testet pågår…');

    const valj = section.querySelector('#aeSimGift');
    section.querySelector('#aeSimGiftBtn').onclick = () => {
      const namn = valj.value;
      if (!namn) { window.toast?.('Välj en gåva först'); return }
      // Coin-värdet följer med. Utan det triggar inte "Skickar gåva med minsta coin-värde" över
      // någon tröskel alls, och just den triggern är den vanligaste i en riktig uppsättning.
      const coins = Number(valj.selectedOptions[0]?.dataset.coins) || 1;
      if (skicka({ type: 'gift', username: 'TestGifter', name: 'TestGifter', giftName: namn, gift: namn, coins, diamonds: coins, count: 1 })) {
        window.toast?.(`Gåva "${namn}" (${coins} coins) skickad`);
      }
    };

    section.querySelectorAll('[data-sim-typ]').forEach(btn => btn.onclick = () => {
      const typ = btn.dataset.simTyp;
      if (typ === 'kommando') {
        if (skicka({ type: 'chat', username: 'TestUser', name: 'TestUser', comment: '!hype' })) window.toast?.('Kommando !hype skickat');
        return;
      }
      const sticker = typ === 'sticker';
      const id = forstaSedda(sticker ? 'vyra-seen-stickers-v1' : 'vyra-seen-emotes-v1') || (sticker ? 'simulerad-sticker' : 'simulerad-emote');
      // `packageId 'fansclub'` skiljer en sticker från en emote — INTE emoteScene. Uppmätt mot 156
      // emotes i tre skarpa inspelningar: scenen var 2 i 59 fall och 3 i 97, medan paketet sa
      // 'fansclub' i 150. Simuleringen sätter därför paketet, annars provar den fel trigger.
      // Scenen skickas med som uppmätt data (3 är majoriteten i verkligheten), men avgör inget.
      if (skicka({ type: 'subscriberemote', username: 'TestUser', name: 'TestUser', emote: id,
                   emotePaket: sticker ? 'fansclub' : '', emoteScene: sticker ? 3 : 0 })) {
        window.toast?.(`${sticker ? 'Fan Club-sticker' : 'Subscriber-emote'} ${id} skickad`);
      }
    });
  }

  // See action-scenes.js for why this registration exists.
  (window.VyraActionsExtras = window.VyraActionsExtras || []).push(render);

  document.addEventListener('click', e => { if (e.target.closest('[data-extra="actions"]')) setTimeout(render, 170); }, true);
})();
