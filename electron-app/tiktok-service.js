'use strict';

const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');

const { text, number, avatarOf, identityOf, baseUser, arVarden, arGuardianEntrance, fansUppgradering, superfanFields,
  mvpFields, envelopeFields, battleFields, ligaFields, battleTaskFields, boostFordrojningMs, arBoostFonster,
  battleKortFields, arGloveKort, kortFordrojningMs, emoteFields } = require('./tiktok-fields');
const { skapaMatchpuls } = require('./matchpuls');

// Samma tider som tiktok-bridge/normalizer.js (STREAK_TYST_MS, STREAK_GLOMS_MS).
const STREAK_TYST_MS = 10000, STREAK_GLOMS_MS = 120000;

// Det battle-fönstret läser ur ett rum: matchen och korten, och vilka som är där.
const BATTLE_KALLOR = ['LINK_MIC_BATTLE', 'LINK_MIC_ARMIES', 'LINK_MIC_BATTLE_ITEM_CARD', 'LINK_LAYER', 'LINK_MIC_METHOD', 'LINK_MESSAGE', 'LINK_STATE'];
const TITTAR_KALLOR = ['CHAT', 'GIFT', 'LIKE', 'MEMBER'];

// NY ANSLUTNING EFTER ETT AVBROTT (2026-12-29). Samma takt som bryggan (bridge.js baseReconnectDelayMs): 1, 2, 4,
// 8 och sedan var 15:e sekund, ±20 %. Nätfel ger aldrig upp. Säger TikTok att kontot inte sänder i tio minuter
// räknas sändningen som slut.
const AVBROTT_BAS_MS = 1000, AVBROTT_TAK_MS = 15000, INTE_LIVE_MS = 600000;
const MINNE_MAX = 50000;
const vantaMs = forsok => Math.round(Math.min(AVBROTT_TAK_MS, AVBROTT_BAS_MS * 2 ** Math.min(forsok, 6)) * (0.8 + Math.random() * 0.4));
const inteLive = error => /offline/i.test(String(error?.name || error?.constructor?.name || '')) || /offline|isn't online|not live/i.test(String(error?.message || ''));
const nativtId = data => String(data?.common?.msgId || data?.msgId || data?.messageId || data?.logId || '');

function eventKey(type, data, fields) {
  const nativeId = data?.common?.msgId || data?.msgId || data?.messageId || data?.logId || data?.id;
  return nativeId
    ? `${type}:${nativeId}`
    : `${type}:${fields.username || ''}:${fields.giftName || ''}:${fields.count || ''}:${Math.floor(Date.now() / 1000)}`;
}

// GÅVANS EGEN ANIMATION (2026-12-30). Top Gift, Gift Campaign och Action "Spela gåvans animation" läser länken i
// giftVideo. Bryggan skickade den men inte appen, så när appen började ansluta själv (1.2.16) stod stillbilden kvar.
// Ordagrann kopia av tiktok-bridge/normalizer.js giftVideoOf, där reglerna förklaras;
// electron-app/test/egen-anslutning.test.js kräver att de två är lika.
function giftVideoOf(data){
  const lista=data?.asset?.videoResourceList;
  if(!Array.isArray(lista))return'';
  const v=lista.find(x=>x?.videoTypeName==='h264');
  for(const url of v?.videoUrl?.urlList||[]){
    try{const u=new URL(String(url));if(u.protocol==='https:'&&/(^|\.)tiktokcdn\.com$/.test(u.hostname))return text(u.href,1200)}catch{}
  }
  return'';
}

function createTikTokService({ onStatus, onEvent, onRa = null, log = () => {} }) {
  let activeConnection = null;
  let activeUsername = '';
  let connectToken = 0;

  // VART EGET ANKAR-ID. Utan det gar det inte att veta vilken sida i en battle som ar var, och en
  // MVP fran MOTSTANDARENS lag i var egen overlay ar varre an ingen MVP alls. Samma varde som
  // bryggan laser (bridge.js:665), ur fetchRoomInfo().data.owner.
  let mittAnkarId = '';
  // Öppna gåvostreaks (streaknyckel → när streakstart skickades). Se GIFT-hanteraren nedan.
  const oppnaStreaks = new Map();
  const streakVakt = setInterval(() => {
    const nu = Date.now();
    for (const [k, s] of oppnaStreaks) {
      if (s.stangd || nu - s.sist < STREAK_TYST_MS) continue;
      oppnaStreaks.set(k, { stangd: true, stangdAt: nu, antal: Math.max(1, Number(s.data?.repeatCount) || 1) });
      log(`combo utan slutframe avslutad efter ${STREAK_TYST_MS} ms tystnad`);
      emit('gift', { ...s.falt, streakId: k }, s.data);
    }
  }, 1000);
  streakVakt.unref?.();

  // AVBROTT: ett försök åt gången, och bara tills användaren själv kopplar från eller sändningen slutar.
  let omTimer = null, omForsok = 0, avbrottFran = 0;
  // MEDDELANDEN SOM REDAN ÄR HANTERADE. TikTok skickar en gammal första omgång vid varje anslutning. En gåva från
  // före avbrottet får inte räknas eller låta en gång till, så ett meddelande som en TIDIGARE anslutning tog emot
  // släpps. Spärren sitter på råa meddelandet: en combos mellanram hade annars öppnat en ny streak.
  const hanterade = new Map();
  let anslutningNr = 0;
  // HANDSKAR OCH BOOST väntar in sin starttid och överlever ett kort avbrott; de rivs när sändningen tar slut.
  const boostTimers = new Set(), settaBoost = new Map();
  let stoppaPuls = () => {};
  // EN TYST DÖD LINA. Bryts nätet utan att det märks kommer varken händelser eller DISCONNECTED. Tittarsiffran kommer
  // med några sekunders mellanrum, så 90 s tystnad utan paus är en död anslutning.
  const TYST_MS = 90000;
  let sistaLiv = 0, tystStart = null, pausad = false;
  const linVakt = setInterval(() => { if (tystStart && !pausad && Date.now() - sistaLiv > TYST_MS) tystStart(); }, 5000);
  linVakt.unref?.();
  function slutaForsoka() { clearTimeout(omTimer); omTimer = null; omForsok = 0; avbrottFran = 0; }
  function rivMatch() {
    stoppaPuls(); stoppaPuls = () => {};
    for (const t of boostTimers) clearTimeout(t);
    boostTimers.clear();
  }
  function skickaHandske(nyckel, falt, fordrojning, data) {
    const nu = Date.now();
    for (const [k, at] of settaBoost) if (nu - at > 600000) settaBoost.delete(k);
    if (settaBoost.has(nyckel)) return;
    settaBoost.set(nyckel, nu);
    if (!fordrojning) { emit('glove', falt, data); return; }
    // Händelsen väntar med flit: minuterna ska inte se ut som fördröjning i mätningen.
    const t = setTimeout(() => { boostTimers.delete(t); emit('glove', { ...falt, tiktokAt: Date.now() }, data); }, fordrojning);
    t.unref?.();
    boostTimers.add(t);
  }
  function anslutIgen(username, reason) {
    if (omTimer) return;
    avbrottFran = avbrottFran || Date.now();
    const vanta = vantaMs(omForsok++), token = connectToken;
    onStatus({ connected: false, username, mode: 'live', state: 'reconnecting', roomId: '', reason, reconnectAttempt: omForsok, retryInMs: vanta });
    log(`${reason}. Nytt försök om ${Math.ceil(vanta / 1000)} s (försök ${omForsok})`);
    omTimer = setTimeout(() => {
      omTimer = null;
      if (token !== connectToken) return;
      oppna(username, token).catch(error => {
        if (token !== connectToken) return;
        if (inteLive(error) && Date.now() - avbrottFran >= INTE_LIVE_MS) {
          slutaForsoka(); rivMatch();
          onStatus({ connected: false, username, mode: 'live', state: 'ended', roomId: '', reason: 'TikTok LIVE avslutades', reconnectAttempt: 0, retryInMs: 0 });
          return;
        }
        anslutIgen(username, 'Kunde inte ansluta igen');
      });
    }, vanta);
    omTimer.unref?.();
  }

  // FÖRDRÖJNINGENS FÖRSTA STRÄCKA, SAMMA FÄLT SOM BRYGGAN (tiktok-bridge/bridge.js:291, 2026-12-09).
  // tiktokAt är TikToks egen common.createTime, bryggaAt när appen tog emot meddelandet. Utan dem kunde
  // latency-probe.js inte mäta en enda händelse från appen: varken vägen via molnet eller den lokala
  // genvägen till OBS. En händelse som redan bär bryggaAt (combo utan slutframe, se streakVakt) behåller
  // sin mottagningstid.
  function emit(type, fields, data) {
    const tiktokAt = Number(data && data.common && data.common.createTime) || 0;
    onEvent({ type, eventKey: eventKey(type, data, fields), source: 'tiktok-live', ...fields,
      tiktokAt: fields.tiktokAt || tiktokAt, bryggaAt: fields.bryggaAt || Date.now() });
  }

  async function disconnect(reason = 'Frånkopplad') {
    connectToken++;
    slutaForsoka(); rivMatch(); tystStart = null;
    const connection = activeConnection;
    activeConnection = null;
    activeUsername = '';
    try { await connection?.disconnect?.(); } catch {}
    onStatus({ connected: false, username: '', mode: 'live', state: 'disconnected', roomId: '', reason, reconnectAttempt: 0, retryInMs: 0 });
  }

  async function connect(rawUsername) {
    // Samma regel som studio-live.js tikNamn: en profillänk blir namnet, och ett fel sägs innan TikTok frågas.
    const skrivet = text(rawUsername, 200).trim(), lank = /tiktok\.com\/@([^/?#\s]+)/i.exec(skrivet);
    const username = (lank ? lank[1] : skrivet.replace(/^@+/, '')).trim().toLowerCase();
    if (!username) throw new Error('Skriv ditt TikTok-användarnamn');
    if (!/^[a-z0-9._]{2,24}$/.test(username)) throw new Error('Det ser inte ut som ett TikTok-namn. Skriv namnet efter @, utan mellanslag.');

    await disconnect('Byter TikTok-konto');
    const token = ++connectToken;
    mittAnkarId = '';
    onStatus({ connected: false, username, mode: 'live', state: 'connecting', roomId: '' });
    try { return await oppna(username, token); }
    catch (error) {
      if (token === connectToken) onStatus({ connected: false, username, mode: 'live', state: 'failed', roomId: '', reason: error?.message || 'Kunde inte ansluta' });
      throw new Error(`Kunde inte ansluta till @${username}. Kontrollera att kontot sänder LIVE.`);
    }
  }

  // En anslutning till rummet, både den användaren begär och försöken efter ett avbrott.
  async function oppna(username, token) {
    const connection = new TikTokLiveConnection(username, {});
    const nr = ++anslutningNr;
    // Samma `connection.on` som förut, med spärren för redan hanterade meddelanden framför varje lyssnare.
    const redan = (kalla, data) => {
      const id = nativtId(data);
      if (!id) return false;
      const nyckel = `${kalla}:${id}`, forst = hanterade.get(nyckel);
      if (forst !== undefined) return forst !== nr;
      hanterade.set(nyckel, nr);
      if (hanterade.size > MINNE_MAX) hanterade.delete(hanterade.keys().next().value);
      return false;
    };
    const paMeddelande = (kalla, fn) => { if (kalla) connection.on(kalla, data => { if (activeConnection !== connection) return; sistaLiv = Date.now(); if (!redan(kalla, data)) fn(data); }); };
    activeConnection = connection;
    activeUsername = username;

    paMeddelande(WebcastEvent.CHAT, data => {
      // `content` ar faltet TikTok faktiskt skickar; `comment` finns inte. Se bridge.js.
      const comment = text(data?.content ?? data?.comment, 500);
      // isHost: streamerns egna rader (arVarden i tiktok-fields.js). Bars bara nar det ar sant.
      const avsandare = baseUser(data);
      emit(comment.trim().startsWith('!') ? 'chatcommand' : 'chat', { ...avsandare, ...(arVarden({ userId: String(data?.user?.userId || data?.user?.id || ''), username: avsandare.username }, mittAnkarId, activeUsername) ? { isHost: true } : {}), name: comment }, data);
      // Stickers i kommentarer kommer på chattkanalen, inte som EMOTE (uppmätt, se bridge.js).
      if (data?.emotes?.length) { const f = emoteFields(data); if (f.emote) emit('subscriberemote', f, data); }
    });
    paMeddelande(WebcastEvent.GIFT, data => {
      // v3 keeps the type in gift.type and repeatEnd as a number; older shapes kept both flat.
      const streakable = (data?.gift?.type ?? data?.giftType ?? data?.giftDetails?.giftType) === 1;
      const finalFrame = data?.repeatEnd === undefined ? true : !!Number(data.repeatEnd);
      const falt = {
        ...baseUser(data),
        // PARITET MED MOLNVÄGEN. Desktop skickade tidigare inget giftId alls, bara namnet — så
        // lärläget (docs/gavoidentitet-inlarning.md) hade varit omöjligt över den här vägen: utan
        // id finns ingen identitet att lära in. Samma precedens som tiktok-bridge/normalizer.js:68.
        giftId: text(data?.giftId || data?.giftDetails?.giftId || data?.gift?.id, 160),
        giftName: text(data?.giftName || data?.gift?.name, 160),
        // Biblioteket (v3) skriver urlList; url_list och giftPictureUrl är äldre former. Utan bilden visade Top Streak
        // en ros och fyrverkeriet sin standardgåva för varje gåva (live 2026-12-30). Samma ordning som normalizer.js giftImageOf.
        giftImage: text(data?.giftDetails?.giftImage?.urlList?.[0] || data?.gift?.image?.urlList?.[0] || data?.gift?.image?.url_list?.[0] || data?.giftPictureUrl, 2048),
        giftVideo: giftVideoOf(data),
        // Total diamond cost of the forwarded event, identical to the cloud path. Reading only
        // diamondCount made the same gift worth repeatCount times less over the desktop connection.
        // Talet ar DIAMANTER (kallfaltet heter diamondCount). `diamonds` ar det riktiga namnet;
        // `coins` bevaras som alias sa lange en publicerad .exe och cachad widgetkod laser det. #133
        //
        // TODO(#133): ta bort `coins` — BLOCKERAT tills v1.2.3 ar ersatt i produktion.
        //
        // Villkoret ar inte "nagon gang" utan tva matbara saker:
        //   1. Den PUBLICERADE .exe:n ar inte langre 1.2.3. Den skickar bara `coins` — `diamonds` kom
        //      i #280 (1.2.4), som ar mergad men ALDRIG TAGGAD. Leveransen gar via Microsoft Store.
        //      Kontroll: jamfor senaste release-taggen mot electron-app/package.json.
        //   2. Ingen kvarvarande installation kor 1.2.3. En .exe uppdateras inte retroaktivt, sa det
        //      racker inte att en ny version finns — den maste vara utrullad.
        //
        // Tas `coins` bort innan bada galler blir varje gava fran en gammal klient vard NOLL — tyst,
        // och bara for de anvandarna. Ingen widget kraschar, inga prov faller, summorna blir bara fel.
        //
        // Nar det ar dags: `coins` finns pa tre stallen i skrivvagen (den har filen, den andra bryggan,
        // och normaliseringen i live-client.js) och som nyckel i sparad localStorage-state i
        // live-leaderboard.js — den sista kraver migrering eller dubbel lasning.
        diamonds: number(data?.diamondCount ?? data?.gift?.diamondCount ?? data?.gift?.diamond_count, 1e9) * Math.max(1, number(data?.repeatCount || 1, 1e7)),
        coins: number(data?.diamondCount ?? data?.gift?.diamondCount ?? data?.gift?.diamond_count, 1e9) * Math.max(1, number(data?.repeatCount || 1, 1e7)),
        count: number(data?.repeatCount || 1, 1e7),
        // GÅVAN ÄR AVSLUTAD (2026-11-19). Samma fält som molnbryggan (normalizer.js giftFields). Goal Pro och
        // Podium (playground-widgets.js conv) räknar bara skillnaden mot förra framen så länge repeatEnd inte
        // är true; utan fältet såg två avslutade gåvor från samma tittare inom 12 s ut som EN combo och
        // räknades 2 + 1 i stället för 2 + 3. Varje event som skickas här är en färdig gåva eller streakens
        // första ram (streakstart, som aldrig räknas) — mellanframes returneras ovan — så värdet är true.
        repeatEnd: true
      };
      // GÅVAN SYNS VID FÖRSTA TAPPET — samma regel som tiktok-bridge/bridge.js. Streakens första frame
      // går direkt som `streakstart` (bara visning, räknas aldrig); slutframen är `gift` som förut och
      // bär samma streakId. Nyckeln: tittare + gåva + TikToks groupId (normalizer.js streakNyckel).
      const nyckel = `${text(data?.user?.idStr || data?.user?.userId || data?.userId || data?.uniqueId || '', 80)}:${falt.giftId}:${text(data?.groupId || '', 60)}`;
      // EN COMBO VARS SLUT ALDRIG KOM (2026-11-21) — samma regel som normalizer.js streakBeslut och
      // tystaStreaks: streakVakt nedan avslutar en streak som stått tyst, och en sen frame av samma
      // combo räknas då inte igen. Glömskan räknas från senaste framen.
      const nu = Date.now(), antal = Math.max(1, Number(data?.repeatCount) || 1);
      for (const [k, s] of oppnaStreaks) if (nu - (s.stangd ? s.stangdAt : s.sist) > STREAK_GLOMS_MS) oppnaStreaks.delete(k);
      const slut = !streakable || finalFrame;
      const s = oppnaStreaks.get(nyckel);
      if (s && s.stangd) {
        if (slut ? antal >= s.antal : antal > s.antal) return;
        oppnaStreaks.delete(nyckel);
      }
      if (!slut) {
        const oppen = oppnaStreaks.get(nyckel);
        if (oppen) { oppen.sist = nu; oppen.falt = falt; oppen.data = data; return; }
        oppnaStreaks.set(nyckel, { sist: nu, falt, data });
        emit('streakstart', { ...falt, streakId: nyckel }, data);
        return;
      }
      const startad = oppnaStreaks.delete(nyckel);
      emit('gift', { ...falt, ...(startad ? { streakId: nyckel } : {}) }, data);
    });
    paMeddelande(WebcastEvent.FOLLOW, data => emit('follow', baseUser(data), data));
    paMeddelande(WebcastEvent.SHARE, data => emit('share', baseUser(data), data));
    paMeddelande(WebcastEvent.MEMBER, data => emit('member', baseUser(data), data));
    paMeddelande(WebcastEvent.SUB_NOTIFY, data => emit('subscribe', baseUser(data), data));
    // `total` = samtidiga tittare. Se bridge.js — `viewerCount`/`userCount` finns inte.
    paMeddelande(WebcastEvent.ROOM_USER, data => emit('viewer', { count: number(data?.total ?? data?.viewerCount ?? data?.userCount, 1e9) }, data));
    paMeddelande(WebcastEvent.LIKE, data => emit('likes', {
      ...baseUser(data),
      // v3 heter fälten count och total. Med bara de gamla namnen blev varje like 0, och hjärtfontänen och
      // Top Like stod stilla (live 2026-12-30). Samma regel som normalizer.js likeFields.
      count: number(data?.count ?? data?.likeCount, 1e9),
      points: number(data?.total ?? data?.totalLikeCount, 1e12)
    }, data));
    paMeddelande(WebcastEvent.EMOTE, data => {
      const f = emoteFields(data);
      if (f.emote) emit('subscriberemote', f, data);
    });
    // GUARDIAN. Uppmatt i skarp sandning 2026-09-01: BARRAGE med subType 'guardian_entrance',
    // atta event, alla fran samma person av ~59 tittare. Regeln delas MED BRYGGAN
    // (normalizer.arGuardianEntrance) i stallet for att kopieras: tva kopior av "vad ar ett
    // guardian-event" glider isar, och en delstrangssokning hade tant emblemet for TikToks gava
    // "Guardian Wings". Molnvagen fick den i #304; utan raden nedan ar emblemet dott pa desktop.
    // EN lyssnare pa BARRAGE som grenar pa subType — samma form som bryggan (tiktok-bridge/
    // bridge.js). guardian_shield_card_used ar medvetet utelamnad: annan handelse, och dess
    // user-objekt ar tomt.
    paMeddelande(WebcastEvent.BARRAGE, data => {
      if (arGuardianEntrance(data)) {
        emit('guardian', baseUser(data), data);
        return;
      }
      // SUPER FAN-ENTRÉN (#361 fynd 2) — samma gren som i bryggan, regeln kopierad i tiktok-fields.js.
      const superfan = superfanFields(data);
      if (superfan) {
        emit('superfan', superfan, data);
        return;
      }
      const upp = fansUppgradering(data);
      if (upp) emit('fanlevelup', upp, data);
    });
    // POÄNGEN, VINSTSVITEN, MATCHENS ID OCH STATUS läses av samma funktion som bryggan. battleStatus är grinden som
    // öppnar en MVP-session (battle-mvp-session.js, #381).
    paMeddelande(WebcastEvent.LINK_MIC_BATTLE, data => emit('battle', { ...battleFields(data, mittAnkarId), ...ligaFields(data, mittAnkarId) }, data));
    // HANDSKAR OCH BOOST, samma två källor och samma regler som bryggan (bridge.js, Boosting Glove).
    paMeddelande(WebcastEvent.LINK_MIC_BATTLE_TASK, data => {
      const f = battleTaskFields(data);
      if (!arBoostFonster(f)) return;
      skickaHandske(`${f.battleId}:${f.fonsterStart}:${f.multiplier}`,
        { multiplier: f.multiplier, ...(f.fonsterSekunder > 0 ? { durationSec: f.fonsterSekunder } : {}), ...(f.battleId ? { battleId: f.battleId } : {}) },
        boostFordrojningMs(f), data);
    });
    paMeddelande(WebcastEvent.LINK_MIC_BATTLE_ITEM_CARD, data => {
      const k = battleKortFields(data);
      if (!arGloveKort(k, mittAnkarId)) return;
      skickaHandske(`kort:${k.battleId}:${k.effektStart}:${k.sandareId}`,
        { multiplier: k.multiplier, ...(k.effektSekunder > 0 ? { durationSec: k.effektSekunder } : {}), ...(k.battleId ? { battleId: k.battleId } : {}) },
        kortFordrojningMs(k), data);
    });

    // BATTLE MVP — typen molnet redan tar emot och som battle-mvp-session.js redan tander
    // widgeten pa (#381). Listan ar slutgiltig forst vid triggerReason 2; mvpFields svarar null
    // fore dess och da skickas ingenting. Tyst ar ratt: ett halvfardigt resultat mitt i en match
    // ar fel MVP, inte en tidig MVP.
    paMeddelande(WebcastEvent.LINK_MIC_ARMIES, data => {
      const mvp = mvpFields(data, mittAnkarId);
      if (mvp) emit('battle_mvp', mvp, data);
    });
    // MATCHPOANGEN UNDER MATCHEN — samma typ och samma fil som bryggan (matchpuls.js).
    const matchpuls = skapaMatchpuls({ skicka: (falt, data) => { if (activeConnection === connection) emit('matchscore', falt, data); } });
    stoppaPuls(); stoppaPuls = () => matchpuls.stoppa();
    for (const kalla of ['LINK_MIC_BATTLE', 'LINK_MIC_ARMIES'])
      paMeddelande(WebcastEvent[kalla], data => matchpuls.taEmot(data, mittAnkarId));
    // BATTLE PÅ SKÄRM 2 (battle-fonster.js) läser meddelandena som TikTok skickade dem.
    if (onRa) for (const kalla of [...BATTLE_KALLOR, ...TITTAR_KALLOR]) if (WebcastEvent[kalla])
      paMeddelande(WebcastEvent[kalla], data => onRa(kalla, data, mittAnkarId));
    // SKATTKISTAN — samma typ och samma fält som bryggan (tiktok-fields.js envelopeFields).
    paMeddelande(WebcastEvent.ENVELOPE, data => {
      const kista = envelopeFields(data);
      if (kista) emit('envelope', kista, data);
    });
    // PAUS OCH ATERUPPTAGANDE (Davids fraga 2026-08-21).
    //
    // Vart bibliotek har INGEN egen pauhandelse — 68 typer och ingen heter nagot med pause.
    // Pausen kommer in som CONTROL_MESSAGE med ett action-falt, och koderna star i
    // tiktok-live-proto/v3 som biblioteket sjalvt bygger pa:
    //   1 STREAM_PAUSED   2 STREAM_UNPAUSED   3 STREAM_ENDED   4 STREAM_SUSPENDED
    //
    // ANSLUTNINGEN STAR KVAR VID PAUS. connected forblir true: en paus ar inte ett avbrott,
    // hjartslaget fortsatter var 5:e sekund, och satter vi connected:false startar
    // ateranslutningen och sidhuvudet sager "Anslut TikTok" mitt i en pagaende sandning.
    // Bara `state` byts, sa gransnittet kan saga sanningen utan att nagot ateransluts.
    paMeddelande(WebcastEvent.CONTROL_MESSAGE, data => {
      if (activeConnection !== connection) return;
      const action = Number(data?.action);
      if (action === 1 || action === 2) pausad = action === 1;
      if (action === 1) onStatus({ connected: true, username, mode: 'live', state: 'paused', reason: 'Sandningen pausad' });
      else if (action === 2) onStatus({ connected: true, username, mode: 'live', state: 'live', reason: '' });
      else if (action === 4) onStatus({ connected: true, username, mode: 'live', state: 'suspended', reason: 'Sandningen stoppad av TikTok' });
      // action 3 (ENDED) hanteras av STREAM_END nedan — en och samma sak ska inte stangas
      // ner fran tva hall, da kan de tavla om vem som nollar activeConnection.
    });
    paMeddelande(WebcastEvent.STREAM_END, () => {
      if (activeConnection === connection) {
        activeConnection = null; tystStart = null;
        slutaForsoka(); rivMatch();
        onStatus({ connected: false, username, mode: 'live', state: 'ended', roomId: '', reason: 'TikTok LIVE avslutades', reconnectAttempt: 0, retryInMs: 0 });
      }
    });
    let ansluten = false;
    connection.on(ControlEvent.DISCONNECTED, () => {
      if (activeConnection === connection) {
        activeConnection = null; tystStart = null;
        // Under själva anslutningsförsöket svarar connect() med felet; då är det den som avgör vad som händer.
        if (ansluten) anslutIgen(username, 'TikTok kopplades från');
      }
    });
    connection.on(ControlEvent.ERROR, error => log('TikTok connection error:', error?.message || error));

    try {
      const state = await connection.connect();
      if (token !== connectToken || activeConnection !== connection) {
        await connection.disconnect?.();
        throw new Error('TikTok-anslutningen avbröts');
      }
      const roomId = text(state?.roomId, 100);
      ansluten = true;
      slutaForsoka();
      sistaLiv = Date.now(); pausad = false;
      tystStart = () => {
        tystStart = null;
        if (activeConnection !== connection) return;
        activeConnection = null;
        Promise.resolve().then(() => connection.disconnect?.()).catch(() => {});
        anslutIgen(username, 'Ingen signal från TikTok');
      };

      // EN EXTRAUPPLYSNING FAR ALDRIG SANKA ANSLUTNINGEN. Samma regel som bryggan foljer
      // (bridge.js:658): fetchRoomInfo korrs vid sidan av, och bade ett avslag och en synkron
      // krasch i den svaljs. Utan ankar-id blir Battle MVP tyst — allt annat fortsatter opaverkat.
      // MISSLYCKAS DET FÖRSÖKS DET IGEN (2026-12-30): utan ankar-id blir både Battle MVP och matchresultatet tomma hela
      // sändningen. Efter 3, 10 och 30 s, sedan en gång i minuten så länge anslutningen lever.
      const lasAnkare = forsok => Promise.resolve()
        .then(() => connection.fetchRoomInfo?.())
        .then(info => String(info?.data?.owner?.id_str || info?.data?.owner?.id || ''))
        .catch(err => { log('fetchRoomInfo misslyckades (' + (err?.message || err) + ')'); return ''; })
        .then(id => {
          if (activeConnection !== connection) return;
          if (id) { mittAnkarId = id; return; }
          if (mittAnkarId) return;   // återanslutning: samma konto, id:t är redan känt
          if (!forsok) log('Kunde inte lasa ankar-id — forsoker igen.');
          setTimeout(() => { if (activeConnection === connection) lasAnkare(forsok + 1); }, [3000, 10000, 30000][forsok] || 60000).unref?.();
        });
      lasAnkare(0);
      onStatus({ connected: true, username, mode: 'live', state: 'live', roomId, reason: '', reconnectAttempt: 0, retryInMs: 0 });
      return { username, roomId };
    } catch (error) {
      if (activeConnection === connection) activeConnection = null;
      throw error;
    }
  }

  // GAVOKATALOGEN DIREKT FRAN RUMMET.
  //
  // `fetchAvailableGifts()` ar ett RUMSANROP och kraver ingen inloggning — men det kraver en oppen
  // anslutning, sa det finns bara har i desktopappen. Webblaget lar sig katalogen en gava i taget
  // i stallet (live-client.js recordSeenGift).
  //
  // VARFOR DET ar vart en egen vag: TikTok levererar namnen pa STREAMERNS sprak och bar coin-vardet.
  // Den statiska assets/gifts/gifts-manifest.js har engelska namn och inget varde alls, sa en svensk
  // streamer soker efter 'Morgonblommor' och hittar 'Morning Bloom' — om hen ens vet att den heter sa.
  async function hamtaGavor() {
    const connection = activeConnection;
    if (!connection) return { ok: false, error: 'Ingen aktiv TikTok-anslutning' };
    try {
      return { ok: true, gavor: normaliseraGavor(await connection.fetchAvailableGifts()) };
    } catch (error) {
      return { ok: false, error: error?.message || 'Kunde inte hamta gavokatalogen' };
    }
  }

  return { connect, disconnect, hamtaGavor, get username() { return activeUsername; } };
}

// NORMALISERINGEN LIGGER UTANFOR FABRIKEN, och det ar for att den ska ga att prova.
//
// Inne i createTikTokService stangde den om `activeConnection`, som inte gar att byta ut utifran.
// Ett prov kunde da bara stubba HELA hamtaGavor() — alltsa prova sin egen kopia av koden, inte
// koden. Nu ar den en ren funktion: in raa data, ut det valjaren ritar.
//
// FORMEN VARIERAR MELLAN BIBLIOTEKSVERSIONER: ibland en naken array, ibland { gifts: [...] }, och
// bildfaltet heter `url_list` i den ena och `urlList` i den andra. En gava utan namn gar inte att
// valja och slapps darfor inte igenom.
function normaliseraGavor(svar) {
  const raa = Array.isArray(svar) ? svar : (svar && Array.isArray(svar.gifts) ? svar.gifts : []);
  return raa.map(g => ({
    giftId: String(g?.id ?? g?.giftId ?? ''),
    name: String(g?.name ?? ''),
    coins: Number(g?.diamond_count ?? g?.diamondCount ?? g?.coins ?? 0) || 0,
    image: String(g?.image?.url_list?.[0] ?? g?.image?.urlList?.[0] ?? g?.icon?.url_list?.[0] ?? '')
  })).filter(g => g.name);
}

// EN EXTRA LYSSNARE FÖR BATTLE-FÖNSTRET (battle-fonster.js): ett offentligt LIVE-rum, läst som en vanlig tittare.
// Den rör aldrig den vanliga anslutningen, skriver ingenting och skickar inget till molnet eller overlayn.
async function lyssnaPaRum(anvandare, { eget = false, pa, slut = () => {} }, Koppling = TikTokLiveConnection) {
  const c = new Koppling(anvandare, {});
  let stangd = false, ankarId = '';
  const stang = () => { if (stangd) return; stangd = true; Promise.resolve().then(() => c.disconnect?.()).catch(() => {}); };
  for (const kalla of eget ? [...BATTLE_KALLOR, ...TITTAR_KALLOR] : ['LINK_MIC_BATTLE', 'LINK_MIC_ARMIES', 'LINK_MIC_BATTLE_ITEM_CARD', 'CHAT'])
    if (WebcastEvent[kalla]) c.on(WebcastEvent[kalla], data => { if (!stangd) pa(kalla, data, ankarId); });
  const klar = () => { if (!stangd) { stang(); slut(); } };
  c.on(WebcastEvent.STREAM_END, klar);
  c.on(ControlEvent.DISCONNECTED, klar);
  c.on(ControlEvent.ERROR, () => {});
  try { await c.connect(); } catch (e) { stang(); throw e; }
  if (eget) {
    const info = await Promise.resolve().then(() => c.fetchRoomInfo?.()).catch(() => null);
    ankarId = String(info?.data?.owner?.id_str || info?.data?.owner?.id || '');
  }
  return { stang };
}

module.exports = { createTikTokService, normaliseraGavor, lyssnaPaRum };
