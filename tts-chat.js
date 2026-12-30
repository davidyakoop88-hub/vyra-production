// TTS Chat — TikFinity's dedicated "Text-to-Speech Chat" page (tikfinity.zerody.one/tiktok/tts):
// reads viewer chat comments aloud automatically via the browser's own SpeechSynthesis engine, no
// overlay required. Distinct from the TTS Action type already in Actions & Events (action-runtime.js's
// tts()), which reads a fixed pre-written line when a specific Event fires — this instead listens to
// EVERY live chat message continuously and decides per-message whether to read it, with the same
// settings surface TikFinity exposes: audience gating, comment-type triggers, points cost, per-user
// voice overrides, spam protection, and a message template.
(() => {
  const KEY = 'vyra-tts-chat-v1';
  const LOG_KEY = 'vyra-tts-chat-log-v1';
  const DEFAULTS = {
    enabled: false,
    language: '',
    voice: '',
    randomVoice: false,
    speed: 1,
    pitch: 1,
    volume: 80,
    audience: { all: true, follower: false, subscriber: false, moderator: false, team: false, teamMinLevel: 1, topGifter: false, topGifterCount: 3, list: false },
    allowedUsernames: [],
    commentType: 'any',
    command: '!tts',
    chargePoints: false,
    costPerMessage: 10,
    specialUsers: [],
    cooldownSeconds: 5,
    maxQueueLength: 5,
    maxCommentLength: 200,
    filterLetterSpam: true,
    filterMentions: true,
    filterCommands: true,
    filterEmojis: true,
    nameFormat: 'display',
    messageTemplate: '{nickname} säger {comment}'
  };
  const getSettings = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}'), audience: { ...DEFAULTS.audience, ...(JSON.parse(localStorage.getItem(KEY) || '{}').audience || {}) } } } catch { return { ...DEFAULTS } } };
  const setSettings = s => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {} };
  const getLog = () => { try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]') } catch { return [] } };
  const pushLog = entry => { const log = [entry, ...getLog()].slice(0, 50); try { localStorage.setItem(LOG_KEY, JSON.stringify(log)) } catch {} };
  const clearLog = () => { try { localStorage.removeItem(LOG_KEY) } catch {} };

  // --- Cloud voices: TikFinity's own "Female Voice"/"Male Voice" free tier turned out to be
  // backed by their own server (confirmed via a POST to their /api/tts/auth-token when testing
  // it), not the browser's native voice list — that's the only way to guarantee a real
  // male/female voice regardless of what's installed on a viewer's own OS. VYRA's equivalent
  // (server/tts.js) is free and needs no account: it's backed by the same neural voice service
  // behind Microsoft Edge's "Read Aloud" feature. Cloud voice values are stored/passed around as
  // plain strings prefixed "cloud:<voiceName>" so the existing single `voice` field can hold
  // either a local SpeechSynthesis voice name or a cloud one without a second settings field.
  function isCloudVoice(v) { return typeof v === 'string' && v.startsWith('cloud:'); }
  function cloudVoiceName(v) { return v.slice(6); }
  function currentWorkspaceId() { return window.VyraAuth?.lastDetail?.()?.workspaces?.[0]?.id || null; }
  const cloudVoiceCache = {};
  async function fetchCloudVoices(languageCode) {
    const workspaceId = currentWorkspaceId();
    if (!workspaceId || !window.VyraAuth) return [];
    const cacheKey = languageCode || '*';
    if (cloudVoiceCache[cacheKey]) return cloudVoiceCache[cacheKey];
    try {
      const q = languageCode ? `?languageCode=${encodeURIComponent(languageCode)}` : '';
      const res = await window.VyraAuth.api(`/api/workspaces/${workspaceId}/tts/voices${q}`);
      cloudVoiceCache[cacheKey] = res.voices || [];
      return cloudVoiceCache[cacheKey];
    } catch { return [] }
  }

  // STANDARDRÖSTEN OCH SLUMPEN ÄR MOLNRÖSTER (2026-10-27, David: "Varför har vi bara killar och
  // alla är samma?"). Datorns egen svenska röst är på Windows oftast bara Microsoft Bengt, så
  // "Standardröst" och "Slumpad röst" — som bara valde bland datorns röster — lät alltid som samma
  // man. Nu är standard Sofie och slumpen blandar språkets molnröster. Datorns röst finns kvar som
  // reserv: utan inloggat workspace väljs den direkt, och faller molnet läser spelaUpp() med den.
  //
  // Valet görs EN gång, innan ljudet förhämtas — annars hade förhämtningen och uppspelningen kunnat
  // slumpa fram olika röster. Reservlistan används tills röstlistan hunnit hämtas första gången.
  //
  // Samma dag: "jag vill ha fler röster tjejer och killar olika". De flerspråkiga rösterna (Ava,
  // Emma, Andrew, Brian …) listas sedan 2026-12-01 bara under sitt eget språk (server/tts.js:
  // Edge kan inte tvingas läsa ett annat språk med dem). Slumpen tar det listan ger.
  const STANDARD_MOLNROST = { 'sv-SE': 'sv-SE-SofieNeural' };
  const MOLNROSTER_RESERV = { 'sv-SE': ['sv-SE-SofieNeural', 'sv-SE-MattiasNeural'] };
  function molnPool(sprak) {
    const lista = cloudVoiceCache[sprak];
    if (lista && lista.length) return lista.map(v => v.name);
    return MOLNROSTER_RESERV[sprak] || [];
  }
  function valjRost(opts) {
    if (!opts || isCloudVoice(opts.voice) || (opts.voice && !opts.randomVoice)) return opts;
    if (!currentWorkspaceId() || !window.VyraAuth) return opts;
    const sprak = opts.language || 'sv-SE';
    if (!cloudVoiceCache[sprak]) fetchCloudVoices(sprak);
    let namn = null;
    if (opts.randomVoice) {
      const pool = molnPool(sprak);
      namn = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    } else {
      namn = STANDARD_MOLNROST[sprak]
        || (cloudVoiceCache[sprak] || []).find(v => v.gender === 'FEMALE')?.name
        || (cloudVoiceCache[sprak] || [])[0]?.name || null;
    }
    return namn ? Object.assign({}, opts, { voice: 'cloud:' + namn, randomVoice: false }) : opts;
  }

  // Treats only null/undefined/'' as "unset" — unlike `||`, this correctly keeps an explicit 0
  // (e.g. a special user's pitch deliberately set to the lowest allowed value).
  function numOrFallback(v, fallback) { return (v === '' || v === null || v === undefined) ? fallback : v; }
  // Ett tal ur en inställning, eller reserven när den saknas eller inte är ett tal. Till skillnad
  // från numOrFallback blir resultatet alltid ett ändligt tal — det kräver SpeechSynthesis och <audio>.
  function talEller(v, reserv) { const n = Number(v); return (v === '' || v === null || v === undefined || !Number.isFinite(n)) ? reserv : n; }

  // --- Speech queue: the browser can only speak one utterance cleanly at a time, so a burst of
  // matching chat messages has to queue rather than overlap. maxQueueLength mirrors the same
  // "drop new arrivals once full" pattern action-runtime.js already uses for overlay scene queues.
  //
  // KÖN LEVER NUMERA I vyra-tal.js (§14). Den här filens kö var talspecifik — enheten var
  // {text, opts} — medan det verkliga villkoret är "ett ljud i taget". Actions hade ingen väg in,
  // så en TTS-action startade mitt i en uppläsning: uppmätt 12 ms in, två röster samtidigt.
  //
  // Uppspelningen ligger kvar HÄR, för det är här kunskapen om cloud:-röster och Special Users
  // finns. Bara serialiseringen flyttade. `tala()` nedan är samma väg, exponerad så att en action
  // kan använda den — och därmed nå molnrösterna, som var §14:s andra halva.
  //
  // Den lokala kön finns kvar som reservväg. Saknas vyra-tal.js (laddningsfel, cacheskev) läser
  // chatten upp precis som förr, en i taget.
  const queue = [];
  let speaking = false;
  function hasQueueRoom(maxQueueLength) {
    const tal = window.VyraTal;
    const langd = tal ? tal.koLangdDelad() : queue.length;
    return langd < Math.max(1, Number(maxQueueLength) || 5);
  }
  // Det <audio>-element molnrosten spelar just nu, sa att ett pagaende yttrande gar att tysta.
  let pagaendeLjud = null;
  function tystaPagaende() {
    try { window.speechSynthesis && window.speechSynthesis.cancel() } catch (e) {}
    if (pagaendeLjud) {
      try { pagaendeLjud.pause(); pagaendeLjud.src = '' } catch (e) {}
      pagaendeLjud = null;
    }
  }

  // Ett löfte som håller tills rösten faktiskt tystnat — det är kontraktet VyraTal.koa vilar på.
  // `forhamtat` är ett redan startat hämtningslöfte för molnljudet (se enqueueSpeech), annars null.
  function spelaUpp(text, opts, forhamtat) {
    if (isCloudVoice(opts.voice)) {
      // EN MISSLYCKAD MOLNRÖST FÅR INTE BLI TYSTNAD (David 2026-10-23: kommentarer räknades som
      // upplästa men hördes aldrig). Svarar servern inte, eller går ljudet inte att spela, läser
      // datorns egen röst upp samma rad i stället.
      return speakCloud(text, opts, forhamtat).catch(err => {
        console.warn('[VYRA TTS Chat] molnröst misslyckades — lokal röst läser upp i stället', err);
        const rost = String(opts.voice || '').replace(/^cloud:/, '');
        if (!window.speechSynthesis) {
          window.VyraProblem?.rapportera?.('tts', 'fel', `Ingen röst kunde läsa: ${rost || 'molnrösten'} svarade inte, och datorn har ingen egen röst`, { fel: err && err.message });
          return;
        }
        window.VyraProblem?.rapportera?.('tts', 'varning', `${rost || 'Molnrösten'} svarade inte — datorns röst läste i stället`, { fel: err && err.message });
        return new Promise(klar => speakLocal(text, Object.assign({}, opts, { voice: '' }), klar));
      });
    }
    return new Promise(klar => speakLocal(text, opts, klar));
  }
  function playNext() {
    if (speaking || !queue.length) return;
    const { text, opts, forhamtat } = queue.shift();
    speaking = true;
    let finished = false;
    const done = () => { if (finished) return; finished = true; speaking = false; playNext() };
    // Real browser flakiness (documented, e.g. around tab backgrounding): SpeechSynthesis
    // sometimes never fires onend/onerror at all. Without a fallback, `speaking` stays true
    // forever and the whole queue jams permanently until the page is reloaded.
    const safety = setTimeout(done, Math.max(8000, text.length * 120));
    const wrappedDone = () => { clearTimeout(safety); done() };
    spelaUpp(text, opts, forhamtat).then(wrappedDone, wrappedDone);
  }
  function speakLocal(text, opts, done) {
    const u = new SpeechSynthesisUtterance(text);
    if (opts.language) u.lang = opts.language;
    u.rate = Number(opts.speed) || 1;
    // `Number(undefined) ?? 1` är NaN, inte 1 — och NaN får webbläsaren att kasta på `pitch`, så
    // rösten tystnade utan ett ljud när tonhöjden inte var satt (en Action, reservrösten nedan).
    u.pitch = talEller(opts.pitch, 1);
    u.volume = talEller(opts.volume, 80) / 100;
    const voices = speechSynthesis.getVoices();
    if (voices.length) {
      if (opts.randomVoice) u.voice = voices[Math.floor(Math.random() * voices.length)];
      else if (opts.voice && !isCloudVoice(opts.voice)) u.voice = voices.find(v => v.name === opts.voice) || null;
    }
    u.onend = u.onerror = done;
    try { speechSynthesis.speak(u) } catch { done() }
  }
  // MOLNLJUDET HÄMTAS NÄR KOMMENTAREN KÖAS, INTE NÄR DEN SKA LÄSAS (David 2026-10-24: "kan vi
  // inte göra det snabbare"). Varje molnröst är ett eget anrop till server/tts.js, som öppnar en ny
  // anslutning mot rösttjänsten och väntar in hela ljudfilen. Det anropet startade först när
  // föregående kommentar tystnat, så varje kommentar i kön fick en tyst paus lika lång som anropet.
  // Nu hämtas ljudet medan kön väntar, och nästa kommentar kan börja direkt.
  // Ryms inom serverns gräns (20 per 30 s): kön är högst maxQueueLength lång.
  function hamtaMolnljud(text, opts) {
    const workspaceId = currentWorkspaceId();
    if (!workspaceId || !window.VyraAuth) return Promise.reject(new Error('Molnröster kräver ett inloggat workspace'));
    return Promise.resolve(window.VyraAuth.api(`/api/workspaces/${workspaceId}/tts/synthesize`, {
      method: 'POST',
      body: JSON.stringify({ text, languageCode: opts.language || undefined, voiceName: cloudVoiceName(opts.voice), speed: opts.speed, pitch: opts.pitch })
    })).then(result => ({ b64: result.audioContent, mime: result.mimeType || 'audio/mpeg' }));
  }
  async function speakCloud(text, opts, forhamtat) {
    // Molnrösterna ger mp3, VYRA:s egna röster (Piper, server/piper.js) ger wav. Typen följer med
    // svaret; en äldre server utan `mimeType` ger mp3 som förut.
    const svar = await (forhamtat || hamtaMolnljud(text, opts));
    const { b64, mime } = typeof svar === 'string' ? { b64: svar, mime: 'audio/mpeg' } : svar;
    const audio = new Audio('data:' + mime + ';base64,' + b64);
    audio.volume = Math.max(0, Math.min(1, talEller(opts.volume, 80) / 100));
    pagaendeLjud = audio;
    try {
      await new Promise((resolve, reject) => {
        audio.onended = resolve;
        // En PAUS raknas som klart, inte som fel: det ar sa ett avbrutet yttrande slutar, och ett
        // kast dar hade bara blivit en varning i loggen om nagot vi sjalva bad om.
        audio.onpause = resolve;
        audio.onerror = () => reject(new Error('Uppspelning misslyckades'));
        audio.play().catch(reject);
      });
    } finally { if (pagaendeLjud === audio) pagaendeLjud = null }
  }
  function enqueueSpeech(text, opts, maxQueueLength) {
    if (!text) return false;
    opts = valjRost(opts);
    if (!isCloudVoice(opts.voice) && !window.speechSynthesis) return false;
    if (!hasQueueRoom(maxQueueLength)) {
      window.VyraProblem?.rapportera?.('tts', 'varning', `TTS-kön var full (max ${Math.max(1, Number(maxQueueLength) || 5)}) — en kommentar lästes inte upp`);
      return false;
    }
    let forhamtat = null;
    if (isCloudVoice(opts.voice)) {
      forhamtat = hamtaMolnljud(text, opts);
      // Felet tas om hand i speakCloud när posten spelas; här tystas bara "unhandled rejection".
      forhamtat.catch(() => {});
    }
    const tal = window.VyraTal;
    if (tal?.koa) return tal.koa({ kalla: 'tts-chat', maxKo: maxQueueLength, maxMs: text.length * 120,
      spela: () => spelaUpp(text, opts, forhamtat),
      // Hur just DEN har posten tystas. Lokal rost stoppas av speechSynthesis.cancel(); molnrosten
      // ar ett <audio>-element som pausas. Loftet i spela() loser sig da av sig sjalvt.
      avbryt: () => tystaPagaende() });
    queue.push({ text, opts, forhamtat });
    playNext();
    return true;
  }

  // --- Matching pipeline ---------------------------------------------------------------------
  const cooldowns = {};
  function specialUserFor(settings, username) {
    return (settings.specialUsers || []).find(s => String(s.username || '').toLowerCase() === String(username || '').toLowerCase());
  }
  // Special Users is a permission override ("allow and disallow users to use TTS"), not a trigger
  // override — it decides WHO may use TTS, separate from Comment Types which decides WHAT counts
  // as a TTS-triggering message. An allowed special user still has to match Comment Types below.
  function matchesAudience(settings, ev) {
    const a = settings.audience || {};
    if (a.all) return true;
    if (a.follower && ev.isFollower) return true;
    if (a.subscriber && (ev.isSubscriber || ev.isMember)) return true;
    if (a.moderator && ev.isModerator) return true;
    if (a.team && Number(ev.teamLevel || 0) >= Number(a.teamMinLevel || 1)) return true;
    if (a.topGifter && ev.isTopGifter) return true;
    if (a.list && (settings.allowedUsernames || []).some(u => String(u).replace(/^@/, '').toLowerCase() === String(ev.username || '').toLowerCase())) return true;
    return false;
  }
  // Comment Types decides WHAT gets read, and for command mode strips the command word itself —
  // this is also what fixes the earlier-noted rough edge in the generic Actions & Events TTS
  // action, where {comment} included the "!tts " prefix verbatim.
  function extractContent(settings, text) {
    const t = text.trim();
    if (settings.commentType === 'dot') return t.startsWith('.') ? t.slice(1).trim() : null;
    if (settings.commentType === 'slash') return t.startsWith('/') ? t.slice(1).trim() : null;
    if (settings.commentType === 'command') {
      const cmd = String(settings.command || '!tts').trim();
      if (!cmd) return null;
      // Require a word boundary after the command — a plain prefix match would let "!ttsyeah"
      // match the "!tts" command and get read as "yeah", which isn't the command at all.
      const lower = t.toLowerCase(), cmdLower = cmd.toLowerCase();
      if (lower !== cmdLower && !lower.startsWith(cmdLower + ' ')) return null;
      return t.slice(cmd.length).trim();
    }
    return t;
  }
  function filterContent(settings, content) {
    let c = content;
    if (settings.filterEmojis) c = c.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '');
    if (settings.filterMentions) c = c.replace(/@\S+/g, '').trim();
    if (settings.filterLetterSpam) c = c.replace(/(.)\1{3,}/g, '$1$1$1');
    if (settings.maxCommentLength && c.length > settings.maxCommentLength) c = c.slice(0, settings.maxCommentLength);
    return c.trim();
  }

  function handleChat(ev) {
    const settings = getSettings();
    if (!settings.enabled) return;
    const username = ev.username || ev.uniqueId || ev.user;
    if (!username) return;
    const text = String(ev.comment || ev.name || '');
    if (!text.trim()) return;
    if (settings.filterCommands && settings.commentType !== 'command' && text.trim().startsWith('!')) return;
    const special = specialUserFor(settings, username);
    if (special && special.allowed === false) return;
    if (!special && !matchesAudience(settings, ev)) return;
    let content = extractContent(settings, text);
    if (content === null) return;
    // Länken blir ett ord FÖRE längdgränsen, så att en lång adress inte äter upp resten av meningen.
    content = window.VyraTal?.utanLankar?.(content, { language: settings.language, voice: special?.voice || settings.voice }) ?? content;
    content = filterContent(settings, content);
    if (!content) return;
    const key = String(username).toLowerCase();
    const now = Date.now();
    if (cooldowns[key] && now - cooldowns[key] < settings.cooldownSeconds * 1000) return;
    // Check queue capacity BEFORE charging points or setting the cooldown — charging a viewer (or
    // burning their cooldown) for a message that then gets silently dropped because the queue was
    // full would be an unfair, invisible charge.
    if (!hasQueueRoom(settings.maxQueueLength)) return;
    // AVDRAGET HOR TILL AUTOMATIONSMASTERN (§14/§15a). Utan den har graden lasers samma chattrad
    // upp av VARJE oppen flik och kostar en gang per flik — uppmatt 2026-08-17 med tre flikar:
    // tre roster i mun pa varandra och tre avdrag for EN rad. Kostnaden ar en ekonomifraga och
    // dras dar automationen redan har sin enda forare; VAR det later avgors separat, av
    // rost-mastern i vyra-tal.js. Saknas modulen kor vi som forr (fail-open).
    if (window.VyraAutomationMaster && !window.VyraAutomationMaster.farKora()) return;
    if (settings.chargePoints) {
      if (!window.VyraPoints || !window.VyraPoints.spend(username, settings.costPerMessage)) return;
    }
    cooldowns[key] = now;
    // `name` bär KOMMENTAREN på chattrader (tiktok-bridge/normalizer.js: "name AR OVERLASTAT MED
    // FLIT"). Är det samma text som läses upp är det inget namn — annars blev "{name} säger
    // {comment}" kommentaren två gånger.
    const nickname = (ev.name && ev.name !== text ? ev.name : '') || username;
    // Uppläst namn utan emojis och långa sifferrader. Loggen och status visar namnet som det är.
    const talnamn = window.VyraTal?.talnamn || (n => n);
    const saNick = talnamn(nickname, username), saUser = talnamn(username, nickname);
    const announcedName = settings.nameFormat === 'none' ? ''
      : settings.nameFormat === 'username' ? saUser : saNick;
    // "Inget namn" ska vara verkligen rent även när streamern använder VYRAs standardmall.
    // Egna mallar lämnas orörda, så befintliga creators förlorar aldrig sina formuleringar.
    const template = settings.nameFormat === 'none' && settings.messageTemplate === DEFAULTS.messageTemplate
      ? '{comment}' : String(settings.messageTemplate || '{comment}');
    const spoken = template
      // Funktioner, inte strängar: ett "$&" i ett namn eller en kommentar är text, inget ersättningsmönster.
      .replace(/\{name\}/g, () => announcedName)
      .replace(/\{nickname\}/g, () => saNick)
      .replace(/\{username\}/g, () => saUser)
      .replace(/\{comment\}/g, () => content);
    // `??`, not `||` — a special user explicitly set to speed/pitch 0 must not fall back to the
    // global default just because 0 is falsy.
    const opts = { language: settings.language, voice: special?.voice || settings.voice, randomVoice: !special?.voice && settings.randomVoice, speed: numOrFallback(special?.speed, settings.speed), pitch: numOrFallback(special?.pitch, settings.pitch), volume: numOrFallback(special?.volume, settings.volume) };
    if (sandTal(spoken, opts, settings.maxQueueLength)) {
      pushLog({ time: now, username, nickname, text: spoken });
      statusLage.upplasta++;
      statusLage.senasteNamn = String(nickname || username);
      malaTtsStatus();
    }
  }
  // VEM BETALAR OCH VEM LATER AR TVA OLIKA FRAGOR (§14).
  //
  // Automationsmastern bestammer OM raden ska lasas upp och drar kostnaden — en gang. Sedan gar
  // beslutet ut till alla flikar, och rost-mastern ar den som faktiskt talar. De tva ar sallan
  // samma flik: automationen foredrar studion (den far skriva), rosten foredrar en overlay (den
  // hors i OBS). Se vyra-masterval.js for varfor prioriteringen ar inverterad.
  //
  // Tva vagar ut, precis som actions redan skickas: ett document-event nar den EGNA fliken (ett
  // storage-event nar aldrig sin egen skribent) och localStorage nar de andra.
  const TAL_KANAL = 'vyra-tal-utskick';
  function sandTal(text, opts, maxKo) {
    const bud = { id: 'tal-' + Date.now() + '-' + Math.random().toString(36).slice(2), text, opts, maxKo };
    document.dispatchEvent(new CustomEvent('vyra:tal', { detail: bud }));
    try { localStorage.setItem(TAL_KANAL, JSON.stringify(bud)) } catch {}
    return true;
  }
  const hordaBud = new Set();
  function taEmotTal(bud) {
    if (!bud?.text || hordaBud.has(bud.id)) return;
    hordaBud.add(bud.id);
    setTimeout(() => hordaBud.delete(bud.id), 30000);
    if (window.VyraRostMaster && !window.VyraRostMaster.farKora()) return;
    enqueueSpeech(bud.text, bud.opts || {}, bud.maxKo);
  }
  const statusLage = { inkomna: 0, upplasta: 0, senasteNamn: '' };
  document.addEventListener('vyra:tal', e => taEmotTal(e.detail));
  addEventListener('storage', e => { if (e.key === TAL_KANAL && e.newValue) try { taEmotTal(JSON.parse(e.newValue)) } catch {} });

  // Uppspelningen exponerad. action-runtime.js:s tts() anropar den har for att na SAMMA vag som
  // chatten — inklusive molnrosterna, som var oatkomliga for Actions eftersom `cloud:`-prefixet
  // inte sager speechSynthesis nagonting. Serialiseringen skoter VyraTal; det har ar bara talandet.
  window.VyraTtsChat = { tala: (text, opts) => spelaUpp(text, valjRost(opts || {})), installningar: getSettings, rostAlternativ: (...a) => voiceOptionsHtml(...a) };

  addEventListener('vyra-live-event', e => {
    const ev = e.detail || {};
    const type = String(ev.type || ev.event || '').toLowerCase().replace(/[\s_-]/g, '');
    if (type !== 'chat' && type !== 'comment') return;
    // Rakna INNAN filtren. Skillnaden mellan inkommen och upplast chatt ar precis vad
    // panelen behover kunna saga: "jag hor dig, men ingenting passerar dina filter" ar
    // ett helt annat besked an "ingen chatt kommer in".
    statusLage.inkomna++;
    handleChat(ev);
    malaTtsStatus();
  });

  // ---- STATUSRADEN -----------------------------------------------------------------
  //
  // Davids fraga: "hur vet man att den ar kopplad till live?" Svaret var tidigare att det
  // inte gick att se. Kryssrutan "Aktiverad" sager att FUNKTIONEN ar pa, inte att det
  // kommer in nagon chatt, och testknappen bevisar bara att rosten later.
  //
  // Anslutningslaget lases ur `.connection` — SAMMA element som sidhuvudet redan malar ur
  // vyra-server-status (studio-live.js). En egen kalla hade blivit en andra sanning om
  // samma sak, och tva vyer som sager emot varandra kostade en hel kvall tidigare.
  // Laget lases i FORSTA hand ur handelsen sjalv, i andra hand ur `.connection`.
  //
  // Uppmatt i Chrome: med bara DOM-avlasningen lag raden ETT STEG EFTER. Bade studio-live.js och
  // den har filen lyssnar pa vyra-server-status, och ordningen mellan tva lyssnare pa samma
  // handelse ar inte garanterad — sprang vi forst hade sidhuvudet inte hunnit satta klassen an,
  // sa vi malade foregaende lage. Handelsen bar sanningen; DOM-klassen ar bara ett eko av den.
  //
  // Reserven behalls for forsta ritningen, da ingen handelse annu kommit in i den har fliken.
  let sistaAnslutning = null;
  function anslutningsLage() {
    if (sistaAnslutning) return String(sistaAnslutning.state || (sistaAnslutning.connected ? 'live' : 'idle'));
    const e = document.querySelector('.connection');
    if (!e) return 'idle';
    if (e.classList.contains('pausad')) return 'paused';
    return e.classList.contains('connected') ? 'live' : 'idle';
  }
  function ttsPausad() { const l = anslutningsLage(); return l === 'paused' || l === 'suspended' }
  function ttsAnsluten() {
    return ttsPausad() || anslutningsLage() === 'live'
      || !!document.querySelector('.connection')?.classList.contains('connected');
  }

  function ttsStatusText() {
    if (!getSettings().enabled) {
      // Panelen sparar forst nar man trycker Spara, och det ar det SPARADE vardet som styr om
      // chatten lases upp. Raden visar darfor sanningen — men sager rakt ut nar kryssrutan ar
      // i och sparningen glomd, annars ser det ut som att kryssrutan inte fungerar.
      const ikryssad = !!document.querySelector('#ttsEnabled')?.checked;
      return { klass: 'av', text: 'Avstängd',
        // F34 (granskning 2026-10-17): orden ska vara kontrollernas egna. Det finns ingen
        // kryssruta "Aktiverad" och ingen knapp "Spara inställningar" — reglaget heter "TTS av"
        // och knappen "Spara TTS-inställningar" (tests/tts-instruktion-ord.test.js).
        detalj: ikryssad ? 'Reglaget är på men inte sparat — tryck ”Spara TTS-inställningar”.'
                         : 'Slå på reglaget ”TTS av” och tryck ”Spara TTS-inställningar” för att läsa upp chatten.' };
    }
    // Pausen far sitt EGET besked. "Väntar på chatt" vore ett lofte som inte kan hallas: under
    // en paus kommer det ingen chatt, och det ar inte ett fel. Laget lases ur samma element som
    // sidhuvudet malar, sa de tva kan inte saga emot varandra.
    if (ttsPausad()) {
      return { klass: 'vantar', text: 'Sändningen pausad',
        detalj: 'Ingen chatt kommer in medan pausen varar. Upplasningen fortsätter när du kör igång igen.' };
    }
    if (!ttsAnsluten()) return { klass: 'ingen', text: 'Ingen live ansluten', detalj: 'Anslut TikTok i sidhuvudet — utan anslutning kommer ingen chatt hit.' };
    if (statusLage.upplasta > 0) {
      return { klass: 'lyssnar', text: 'Lyssnar',
        detalj: statusLage.upplasta + (statusLage.upplasta === 1 ? ' uppläst' : ' upplästa')
          + (statusLage.senasteNamn ? ' · senast ' : ''), namn: statusLage.senasteNamn };
    }
    // Chatt kommer in men inget passerar filtren — utan det har beskedet ser det ut som
    // att TTS ar trasig, nar det i sjalva verket ar installningarna som ar for harda.
    if (statusLage.inkomna > 0) {
      return { klass: 'filtrerad', text: 'Hör chatten, men inget passerar filtren',
        detalj: statusLage.inkomna + ' meddelanden in, 0 upplästa — se filter och målgrupp nedan.' };
    }
    return { klass: 'vantar', text: 'Väntar på chatt', detalj: 'Anslutningen är uppe. Nästa kommentar läses upp.' };
  }

  // Malar EN nod. Aldrig innerHTML: tittarnamnet kommer fran TikTok och ska visas som
  // text, inte tolkas. Saknas raden ar en annan vy oppen, och det ar inte ett fel.
  function malaTtsStatus() {
    const rad = document.querySelector('[data-tts-status]');
    if (!rad) return;
    const s = ttsStatusText();
    rad.className = 'tts-status tts-status-' + s.klass;
    rad.textContent = '';
    const prick = document.createElement('i');
    const rubrik = document.createElement('b');
    rubrik.textContent = s.text;
    const detalj = document.createElement('span');
    detalj.textContent = s.detalj;
    if (s.namn) {
      const namn = document.createElement('em');
      namn.textContent = '@' + String(s.namn).replace(/^@/, '');
      detalj.append(namn);
    }
    rad.append(prick, rubrik, detalj);
  }

  addEventListener('vyra-server-status', e => { sistaAnslutning = e.detail?.connection || null; malaTtsStatus() });
  addEventListener('vyra-server-offline', () => { sistaAnslutning = null; malaTtsStatus() });
  // Foregaende kontos siffror far inte folja med in i nasta session.
  addEventListener('vyra-session-ended', () => {
    statusLage.inkomna = 0; statusLage.upplasta = 0; statusLage.senasteNamn = '';
    malaTtsStatus();
  });

  // NY SANDNING => kon toms. En kommentar fran den FORRA sandningen som fortfarande ligger och
  // vantar ska aldrig lasas upp i den nya — den ar da bade inaktuell och forvirrande for tittarna
  // som just kom in. Rost, volym och ovriga installningar (localStorage) lamnas ororda: de ar
  // streamerns val, inte sandningens tillstand.
  addEventListener('vyra-live-session', event => {
    if (!event || !event.detail || event.detail.event !== 'live:start') return;
    queue.length = 0;
    // DEN DELADE kon ar den som faktiskt talar (vyra-tal.js). Att bara toma den lokala listan
    // lamnade bade den kon och det PAGAENDE yttrandet orort — och ett pagaende yttrande ar flera
    // sekunder langt, alltsa det forsta tittarna hor i den nya sandningen.
    try { window.VyraTal?.tomKo?.({ avbrytPagaende: true, kalla: 'tts-chat' }) } catch (e) {}
    tystaPagaende();
    statusLage.inkomna = 0; statusLage.upplasta = 0; statusLage.senasteNamn = '';
    try { malaTtsStatus() } catch (e) {}
  });

  // --- UI --------------------------------------------------------------------------------------
  // BARA SPRÅKETS RÖSTER (David 2026-12-01: "jag vill bara se de varianter, inte tusen som inte
  // funkar"). Datorns röster listades för ALLA språk — i Edge flera hundra, och de flesta låter fel
  // på svenska. Nu visas bara röster vars huvudspråk ("sv" i sv-SE) är det valda. Den röst som är
  // SPARAD visas alltid, även på ett annat språk: annars hade listan visat "Standardröst" och nästa
  // klick på Spara skrivit över kundens val utan att någon märkt det.
  const huvudsprak = l => String(l || '').toLowerCase().split(/[-_]/)[0];
  function rosterForSprak(voices, sprak, sprakAv) {
    const mal = huvudsprak(sprak);
    return mal ? voices.filter(v => sprakAv(v).some(l => huvudsprak(l) === mal)) : voices;
  }
  function voiceOptionsHtml(localVoices, cloudVoices, selected, sprak) {
    const allaLokala = localVoices;
    localVoices = rosterForSprak(localVoices, sprak, v => [v.lang]);
    cloudVoices = rosterForSprak(cloudVoices, sprak, v => v.languageCodes || []);
    if (selected && !String(selected).startsWith('cloud:') && !localVoices.some(v => v.name === selected)) {
      localVoices = localVoices.concat(allaLokala.filter(v => v.name === selected));
    }
    let sparadMoln = '';
    if (String(selected).startsWith('cloud:') && !cloudVoices.some(v => 'cloud:' + v.name === selected)) {
      const namn = String(selected).slice(6);
      const kort = (namn.split('-')[2] || '').replace(/(Multilingual)?Neural$/, '') || namn;
      sparadMoln = `<option value="${selected}" selected>☁ ${kort} · sparad</option>`;
    }
    const local = localVoices.map(v => `<option value="${v.name}"${v.name === selected ? ' selected' : ''}>${v.name} (${v.lang})</option>`).join('');
    const cloud = sparadMoln + cloudVoices.map(v => {
      const value = 'cloud:' + v.name;
      const genderLabel = v.gender === 'FEMALE' ? 'Kvinna' : v.gender === 'MALE' ? 'Man' : '';
      // "sv-SE-SofieNeural" -> "Sofie", "en-US-AvaMultilingualNeural" -> "Ava". Tjänstens eget
      // namn ("Microsoft AvaMultilingual Online (Natural) - English (US)") sa mest "engelska".
      // VYRA:s egna röster (Piper) bär sitt namn i friendlyName och märks "VYRA-röst": de körs på
      // VYRA:s server och fungerar även när Microsofts röster inte svarar.
      const egen = v.provider === 'piper';
      const kort = egen ? (v.friendlyName || v.name)
        : (String(v.name).split('-')[2] || '').replace(/(Multilingual)?Neural$/, '') || v.friendlyName || v.name;
      const label = `☁ ${kort}${genderLabel ? ' · ' + genderLabel : ''}${v.multilingual ? ' · flerspråkig' : ''}${egen ? ' · VYRA-röst' : ''}`;
      return `<option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`;
    }).join('');
    return '<option value="">Standardröst (☁ molnröst, annars datorns röst)</option>'
      + (local ? `<optgroup label="Lokala röster (den här datorn)">${local}</optgroup>` : '')
      + (cloud ? `<optgroup label="☁ Molnröster (ingår i Premium, funkar överallt)">${cloud}</optgroup>` : '');
  }

  function specialUserRow(s, i) {
    return `<div class="tts-special-row" data-i="${i}">
      <input class="ttsSuUser" placeholder="@användarnamn" value="${s.username || ''}">
      <label class="tts-inline-check"><input type="checkbox" class="ttsSuAllowed" ${s.allowed === false ? '' : 'checked'}>Tillåten</label>
      <select class="ttsSuVoice"><option value="">Standardröst</option></select>
      <input class="ttsSuSpeed" type="number" min="0.5" max="2" step="0.1" placeholder="Hastighet" value="${s.speed || ''}">
      <input class="ttsSuPitch" type="number" min="0" max="2" step="0.1" placeholder="Tonhöjd" value="${s.pitch || ''}">
      <input class="ttsSuVolume" type="number" min="0" max="100" step="1" placeholder="Volym %" value="${s.volume ?? ''}">
      <button type="button" class="tts-su-remove tts-ik tts-ik--radera" data-i="${i}" title="Ta bort" aria-label="Ta bort"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6.5h16M9.5 6.5V4.5h5v2M6 6.5l1 13a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5l1-13M10 11v6M14 11v6"/></svg></button>
    </div>`;
  }

  function ttsChatHtml() {
    const s = getSettings();
    const log = getLog();
    const named = s.nameFormat || 'display';
    return `<div class="tts-vyra-head"><div><span class="tts-kicker">LIVE-AUTOMATIK</span><h2>TTS Chat</h2><p>Läs upp kommentarer med din röst och dina regler.</p></div><label class="tts-power"><input type="checkbox" id="ttsEnabled" ${s.enabled ? 'checked' : ''}><span></span><b>${s.enabled ? 'TTS aktiv' : 'TTS av'}</b></label></div>
    <div class="tts-status" data-tts-status></div>
    <div class="tts-tabs" role="tablist"><button class="active" type="button" data-tts-tab="settings">Inställningar</button><button type="button" data-tts-tab="viewers">Tittarregler <b>${(s.specialUsers || []).length}</b></button></div>
    <section class="tts-pane active" data-tts-pane="settings"><div class="tts-vyra-grid">
      <section class="card tts-general"><header><h3>Röst</h3><p>Välj röst och testa hur den låter innan din LIVE.</p></header><div class="tts-fields"><label>Språk<input id="ttsLanguage" placeholder="t.ex. sv-SE" value="${s.language}"></label><label>Röst<select id="ttsVoice"></select></label><label>Rösten läses i<select id="ttsLjudPlats"><option value="studio">Studion / VYRA Desktop</option><option value="overlay">OBS-overlayn</option></select><small class="tts-hjalp">Studion: datorn läser och OBS fångar datorljudet — håll studion öppen. OBS-overlayn: ljudet följer med overlay-länken.</small></label><label class="tts-inline-check"><input type="checkbox" id="ttsRandomVoice" ${s.randomVoice ? 'checked' : ''}> Slumpad röst</label><label>Volym<input id="ttsVolume" type="range" min="0" max="100" value="${s.volume}"></label><label>Hastighet<input id="ttsSpeed" type="number" min="0.5" max="2" step="0.1" value="${s.speed}"></label><label>Tonhöjd<input id="ttsPitch" type="number" min="0" max="2" step="0.1" value="${s.pitch}"></label></div><div class="tts-tester-row"><input id="ttsTesterText" placeholder="Skriv en text att testa..." value="Hej och välkommen till livet!"><button type="button" id="ttsTesterPlay" class="primary">▶ Testa röst</button></div></section>
      <section class="card tts-audience"><header><h3>Vem får höras?</h3><p>Välj exakt vilka kommentarer som läses upp.</p></header><div class="tts-audience-list"><label class="tts-inline-check"><input type="checkbox" id="ttsAudAll" ${s.audience.all ? 'checked' : ''}> Alla användare</label><label class="tts-inline-check"><input type="checkbox" id="ttsAudFollower" ${s.audience.follower ? 'checked' : ''}> Följare</label><label class="tts-inline-check"><input type="checkbox" id="ttsAudSubscriber" ${s.audience.subscriber ? 'checked' : ''}> Prenumeranter</label><label class="tts-inline-check"><input type="checkbox" id="ttsAudModerator" ${s.audience.moderator ? 'checked' : ''}> Moderatorer</label><label class="tts-inline-check"><input type="checkbox" id="ttsAudTeam" ${s.audience.team ? 'checked' : ''}> Team · min. nivå <input id="ttsAudTeamLevel" type="number" min="1" value="${s.audience.teamMinLevel}"></label><label class="tts-inline-check"><input type="checkbox" id="ttsAudTopGifter" ${s.audience.topGifter ? 'checked' : ''}> Top givare · topp <input id="ttsAudTopGifterCount" type="number" min="1" value="${s.audience.topGifterCount}"></label><label class="tts-inline-check"><input type="checkbox" id="ttsAudList" ${s.audience.list ? 'checked' : ''}> Egen lista</label></div><label class="tts-list-field">Lista (ett användarnamn per rad)<textarea id="ttsAllowedList" rows="2" placeholder="@användare1&#10;@användare2">${(s.allowedUsernames || []).join('\n')}</textarea></label></section>
      <section class="card tts-format"><header><h3>Hur läses det?</h3><p>Håll TTS ren och enkel för tittarna.</p></header><label>Namnformat<select id="ttsNameFormat"><option value="none" ${named === 'none' ? 'selected' : ''}>Inget namn</option><option value="display" ${named === 'display' ? 'selected' : ''}>Visningsnamn</option><option value="username" ${named === 'username' ? 'selected' : ''}>@Användarnamn</option></select></label><div class="tts-filter-pair"><label class="tts-inline-check"><input type="checkbox" id="ttsFilterEmojis" ${s.filterEmojis ? 'checked' : ''}> Ta bort emojis</label><label class="tts-inline-check"><input type="checkbox" id="ttsFilterMentions" ${s.filterMentions ? 'checked' : ''}> Dölj @-omnämnanden</label></div><div class="tts-trigger-compact"><label><input type="radio" name="ttsCommentType" value="any" ${s.commentType === 'any' ? 'checked' : ''}> Alla</label><label><input type="radio" name="ttsCommentType" value="dot" ${s.commentType === 'dot' ? 'checked' : ''}> Punkt</label><label><input type="radio" name="ttsCommentType" value="slash" ${s.commentType === 'slash' ? 'checked' : ''}> Snedstreck</label><label><input type="radio" name="ttsCommentType" value="command" ${s.commentType === 'command' ? 'checked' : ''}> Kommando</label></div><label>Kommando<input id="ttsCommand" value="${s.command}" ${s.commentType === 'command' ? '' : 'disabled'}></label></section>
      <section class="card tts-spam"><header><h3>Skydd & kö</h3><p>Stoppar spam utan att tysta vanlig chatt.</p></header><div class="tts-fields"><label>Väntetid (sekunder)<input id="ttsCooldown" type="number" min="0" value="${s.cooldownSeconds}"></label><label>Max i kö<input id="ttsMaxQueue" type="number" min="1" value="${s.maxQueueLength}"></label><label>Max längd<input id="ttsMaxLength" type="number" min="1" value="${s.maxCommentLength}"></label></div><label class="tts-inline-check"><input type="checkbox" id="ttsFilterSpam" ${s.filterLetterSpam ? 'checked' : ''}> Filtrera bokstavsspam</label><label class="tts-inline-check"><input type="checkbox" id="ttsFilterCommands" ${s.filterCommands ? 'checked' : ''}> Filtrera !kommandon</label><label class="tts-inline-check"><input type="radio" name="ttsCharge" value="no" ${s.chargePoints ? '' : 'checked'}> Gratis TTS</label><label class="tts-inline-check"><input type="radio" name="ttsCharge" value="yes" ${s.chargePoints ? 'checked' : ''}> Kosta poäng <input id="ttsCost" type="number" min="1" value="${s.costPerMessage}" ${s.chargePoints ? '' : 'disabled'}></label></section>
      <section class="card tts-logs"><header><h3>Senast uppläst</h3><button type="button" id="ttsClearLog">Rensa</button></header><div class="tts-log-list">${log.length ? log.slice(0,3).map(l => `<div class="tts-log-row"><small>${new Date(l.time).toLocaleTimeString('sv-SE')}</small><b>${l.nickname || l.username}:</b><span>${l.text}</span></div>`).join('') : '<p class="ae-timer-hint" data-tom="tts-logg">Inget uppläst ännu. Nästa godkända kommentar syns här.</p>'}</div><details class="tts-advanced"><summary>Avancerat meddelandeformat</summary><label>Mall<input id="ttsTemplate" value="${s.messageTemplate}"></label><small>Platshållare: {name} {nickname} {username} {comment}</small></details></section>
    </div><button id="ttsSaveSettings" class="primary tts-save">Spara TTS-inställningar</button></section>
    <section class="tts-pane" data-tts-pane="viewers"><section class="card tts-special"><header><h3>Egna regler för tittare</h3><p>Ge en person egen röst, volym eller blockera TTS helt.</p></header><div id="ttsSpecialRows">${(s.specialUsers || []).map(specialUserRow).join('') || '<p class="ae-timer-hint" data-tom="tts-special">Inga tittarregler ännu. Lägg till en när någon ska ha en egen röst.</p>'}</div><button type="button" id="ttsAddSpecial" class="primary">＋ Lägg till tittarregel</button></section></section>`;
  }

  function bindTtsChat() {
    const root = document.querySelector('#view');
    if (!root) return;
    // Mala EN gang direkt. Utan den har raden ar statusraden TOM tills nasta event kommer in —
    // och i det vanligaste laget (ingen live ansluten) kommer inget event alls, sa den hade
    // statt tom precis nar den behovdes som mest. Uppmatt i riktig Chrome.
    malaTtsStatus();
    // Reglaget andrar laget direkt, inte forst nar nasta chattrad kommer. Etiketten foljer med
    // (F34): annars stod det "TTS av" bredvid ett paslaget reglage tills panelen ritades om.
    root.querySelector('#ttsEnabled')?.addEventListener('change', e => {
      const etikett = e.target.closest('.tts-power')?.querySelector('b');
      if (etikett) etikett.textContent = e.target.checked ? 'TTS aktiv' : 'TTS av';
      setTimeout(malaTtsStatus, 0);
    });

    async function refreshVoiceOptions() {
      const s = getSettings();
      // Fältet, inte det sparade värdet: listan ska följa med direkt när språket ändras.
      const sprak = (root.querySelector('#ttsLanguage')?.value || '').trim() || s.language || 'sv-SE';
      const localVoices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
      const cloudVoices = await fetchCloudVoices(sprak);
      const mainSelect = root.querySelector('#ttsVoice');
      if (mainSelect) mainSelect.innerHTML = voiceOptionsHtml(localVoices, cloudVoices, mainSelect.value || s.voice, sprak);
      root.querySelectorAll('.tts-special-row').forEach(row => {
        const su = s.specialUsers?.[+row.dataset.i];
        const sel = row.querySelector('.ttsSuVoice');
        if (sel) sel.innerHTML = voiceOptionsHtml(localVoices, cloudVoices, sel.value || su?.voice || '', sprak);
      });
    }
    refreshVoiceOptions();
    if (window.speechSynthesis) speechSynthesis.onvoiceschanged = refreshVoiceOptions;
    root.querySelector('#ttsLanguage').onchange = refreshVoiceOptions;
    root.querySelectorAll('[data-tts-tab]').forEach(tab => tab.onclick = () => {
      const target = tab.dataset.ttsTab;
      root.querySelectorAll('[data-tts-tab]').forEach(item => item.classList.toggle('active', item === tab));
      root.querySelectorAll('[data-tts-pane]').forEach(pane => pane.classList.toggle('active', pane.dataset.ttsPane === target));
    });

    // Den äldre layouten lade radioknapparna i .ae-radio-list. Den nya, kompakta VYRA-ytan
    // använder .tts-trigger-compact, så stöd båda utan att låta en saknad äldre wrapper stoppa
    // resten av knappbindningarna.
    const commentTypeList = root.querySelector('[name=ttsCommentType]')?.closest('.ae-radio-list') || root.querySelector('.tts-trigger-compact');
    commentTypeList?.querySelectorAll('input').forEach(x => x.onchange = () => { root.querySelector('#ttsCommand').disabled = x.value !== 'command' || !x.checked });
    root.querySelectorAll('[name=ttsCharge]').forEach(x => x.onchange = () => { root.querySelector('#ttsCost').disabled = x.value !== 'yes' || !x.checked });

    function wireSpecialRows() {
      root.querySelectorAll('.tts-special-row').forEach(row => {
        row.querySelector('.tts-su-remove').onclick = () => {
          const s = readFormSettings();
          s.specialUsers.splice(+row.dataset.i, 1);
          setSettings(s);
          rerender();
        };
      });
    }
    wireSpecialRows();
    root.querySelector('#ttsAddSpecial').onclick = () => {
      // Lägg in en tom rad direkt. Att spara först skulle filtrera bort den tomma användaren
      // innan streamern hunnit skriva ett namn, så knappen skulle se ut att inte göra något.
      const rows = root.querySelector('#ttsSpecialRows');
      rows.querySelector('[data-tom="tts-special"]')?.remove();
      const next = rows.querySelectorAll('.tts-special-row').length;
      rows.insertAdjacentHTML('beforeend', specialUserRow({ username: '', allowed: true, voice: '', speed: '', pitch: '', volume: '' }, next));
      const newVoice = rows.querySelector('.tts-special-row:last-child .ttsSuVoice');
      if (newVoice && root.querySelector('#ttsVoice')) {
        newVoice.innerHTML = root.querySelector('#ttsVoice').innerHTML;
        newVoice.value = '';
      }
      wireSpecialRows();
    };

    root.querySelector('#ttsTesterPlay').onclick = async () => {
      const text = root.querySelector('#ttsTesterText').value.trim();
      if (!text) return window.toast?.('Skriv en text att testa');
      // Det som STÅR i formuläret, inte det som är sparat (David 2026-12-09: "varför man måste spara
      // varje gång innan man testar nya röster"). Testknappen läste de sparade inställningarna, så
      // en ny röst, fart eller volym hördes först efter Spara. Chatten läser fortfarande bara det
      // sparade; testet sparar ingenting. Valet av röst går genom samma valjRost som chatten.
      const f = readFormSettings();
      const opts = valjRost({ language: f.language, voice: f.voice, randomVoice: f.randomVoice, speed: f.speed, pitch: f.pitch, volume: f.volume });
      if (isCloudVoice(opts.voice)) {
        const btn = root.querySelector('#ttsTesterPlay');
        btn.disabled = true; btn.textContent = 'Laddar…';
        try { await speakCloud(text, opts) }
        catch (e) { window.toast?.(e.message || 'Kunde inte spela upp molnrösten') }
        finally { btn.disabled = false; btn.textContent = '▶ Spela upp' }
        return;
      }
      // Don't blindly cancel() — the live chat queue shares this same SpeechSynthesis engine, so
      // testing while a real message is being read would cut it off mid-sentence.
      if (speaking) return window.toast?.('TTS-kön läser upp något just nu — vänta en stund och testa igen');
      speakLocal(text, opts, () => {});
    };

    // Captures every currently-typed field from the DOM (not localStorage) — used both by the
    // explicit Save button and by the add/remove-special-user and clear-log actions, so those
    // don't silently discard whatever the user was mid-editing just because they trigger a
    // rerender() (which always rebuilds the form from last-*saved* state).
    function readFormSettings() {
      const specialRows = [...root.querySelectorAll('.tts-special-row')].map(row => ({
        username: row.querySelector('.ttsSuUser').value.trim().replace(/^@/, ''),
        allowed: row.querySelector('.ttsSuAllowed').checked,
        voice: row.querySelector('.ttsSuVoice').value,
        speed: row.querySelector('.ttsSuSpeed').value !== '' ? +row.querySelector('.ttsSuSpeed').value : '',
        pitch: row.querySelector('.ttsSuPitch').value !== '' ? +row.querySelector('.ttsSuPitch').value : '',
        volume: row.querySelector('.ttsSuVolume').value !== '' ? +row.querySelector('.ttsSuVolume').value : ''
      })).filter(u => u.username);
      return {
        enabled: root.querySelector('#ttsEnabled').checked,
        language: root.querySelector('#ttsLanguage').value.trim(),
        voice: root.querySelector('#ttsVoice').value,
        randomVoice: root.querySelector('#ttsRandomVoice').checked,
        // Check the raw string BEFORE converting to a number — `+'' ` is already `0`, which would
        // be indistinguishable from a deliberately-entered 0 if checked after conversion.
        speed: root.querySelector('#ttsSpeed').value === '' ? 1 : +root.querySelector('#ttsSpeed').value,
        pitch: root.querySelector('#ttsPitch').value === '' ? 1 : +root.querySelector('#ttsPitch').value,
        volume: root.querySelector('#ttsVolume').value === '' ? 80 : +root.querySelector('#ttsVolume').value,
        audience: {
          all: root.querySelector('#ttsAudAll').checked,
          follower: root.querySelector('#ttsAudFollower').checked,
          subscriber: root.querySelector('#ttsAudSubscriber').checked,
          moderator: root.querySelector('#ttsAudModerator').checked,
          team: root.querySelector('#ttsAudTeam').checked,
          teamMinLevel: +root.querySelector('#ttsAudTeamLevel').value || 1,
          topGifter: root.querySelector('#ttsAudTopGifter').checked,
          topGifterCount: +root.querySelector('#ttsAudTopGifterCount').value || 3,
          list: root.querySelector('#ttsAudList').checked
        },
        allowedUsernames: root.querySelector('#ttsAllowedList').value.split('\n').map(x => x.trim().replace(/^@/, '')).filter(Boolean),
        commentType: root.querySelector('[name=ttsCommentType]:checked')?.value || 'any',
        command: root.querySelector('#ttsCommand').value.trim() || '!tts',
        chargePoints: root.querySelector('[name=ttsCharge]:checked')?.value === 'yes',
        costPerMessage: +root.querySelector('#ttsCost').value || 1,
        specialUsers: specialRows,
        cooldownSeconds: +root.querySelector('#ttsCooldown').value || 0,
        maxQueueLength: +root.querySelector('#ttsMaxQueue').value || 5,
        maxCommentLength: +root.querySelector('#ttsMaxLength').value || 200,
        filterLetterSpam: root.querySelector('#ttsFilterSpam').checked,
        filterMentions: root.querySelector('#ttsFilterMentions').checked,
        filterCommands: root.querySelector('#ttsFilterCommands').checked,
        filterEmojis: root.querySelector('#ttsFilterEmojis').checked,
        nameFormat: root.querySelector('#ttsNameFormat').value,
        messageTemplate: root.querySelector('#ttsTemplate').value.trim() || '{comment}'
      };
    }

    root.querySelector('#ttsClearLog').onclick = () => { setSettings(readFormSettings()); clearLog(); rerender() };

    // LJUDPLATSEN (2026-11-17, vyra-tal.js). Sparas direkt i vyra-extras, som battle-paketsvalet,
    // så att OBS-overlayn får veta det via molnet. Gäller TTS Chat; Sound Alerts spelar i studion.
    const ljudPlatsVal = root.querySelector('#ttsLjudPlats');
    if (ljudPlatsVal) {
      ljudPlatsVal.value = window.VyraRostMaster?.ljudPlats?.() || 'studio';
      ljudPlatsVal.onchange = () => {
        const ex = window.VyraExtras;
        if (!ex || !ex.data) { window.toast?.('Valet kunde inte sparas — logga in först'); return; }
        ex.data.ljudPlats = ljudPlatsVal.value === 'overlay' ? 'overlay' : 'studio';
        Promise.resolve(window.VyraSessionState?.writeActive?.('vyra-extras', JSON.stringify(ex.data)))
          .then(r => window.toast?.(r && r.ok === false ? 'Valet kunde inte sparas — logga in först'
            : ex.data.ljudPlats === 'overlay' ? 'Rösten läses nu i OBS-overlayn' : 'Rösten läses nu i studion / VYRA Desktop'))
          .catch(() => window.toast?.('Valet kunde inte sparas'));
      };
    }
    root.querySelector('#ttsSaveSettings').onclick = () => {
      setSettings(readFormSettings());
      // Mala om DIREKT. Utan detta stod raden kvar pa "inte sparad" anda tills nasta event kom in
      // — och sparade man medan ingen live var ansluten kom inget event alls. Uppmatt i Chrome:
      // raden lag kvar i fel lage i hela sekvensen till nasta vyra-server-status.
      malaTtsStatus();
      window.toast?.('TTS-inställningar sparade');
    };
  }

  function renderTtsChat() {
    if (!document.querySelector('[data-extra="ttsChat"]')?.classList.contains('active')) return;
    document.querySelector('#title').textContent = 'TTS Chat';
    document.querySelector('#view').innerHTML = ttsChatHtml();
    bindTtsChat();
  }
  function rerender() { renderTtsChat() }

  document.addEventListener('click', e => { if (e.target.closest('[data-extra="ttsChat"]')) setTimeout(renderTtsChat, 0) }, true);
})();
