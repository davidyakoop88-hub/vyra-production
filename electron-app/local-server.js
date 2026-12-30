// Pure Node.js re-implementation of server.ps1, used only by the Electron app. Runs in-process (no
// child process spawn at all) instead of shelling out to `powershell.exe -ExecutionPolicy Bypass
// -File server.ps1` — that spawn pattern (unsigned .exe launching PowerShell with an explicit
// security-bypass flag) is a classic antivirus/SmartScreen heuristic trigger, and a real user report
// showed the packaged app's window opening then closing itself ~8s later, consistent with something
// terminating it shortly after launch. Removing the PowerShell dependency removes that signature
// entirely, and having Electron own the server directly is also simpler than managing a child process.
//
// Mirrors server.ps1's API exactly (same endpoints, same event/connection shape) so studio.html,
// tiktok-bridge, and ANSLUT-TIKTOK-LIVE.cmd all work unchanged — only server.ps1's shell process is
// replaced, not the contract other code depends on. The standalone (non-Electron) path via
// STARTA-HEMSIDAN.cmd still uses server.ps1; this file is Electron-only.
'use strict';
const { skapaWebbcache } = require('./webbcache');
const { startaObsLank } = require('./obs-lank');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg'
};

function readBody(req, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0, failed = false;
    req.on('data', c => { if (failed) return; size += c.length; if (size > maxBytes) { failed = true; reject(Object.assign(new Error('Payload too large'), { statusCode: 413 })); return; } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', e => { if (!failed) reject(e); });
  });
}

// Studio's HTML/CSS/JS is fetched live from cloudOrigin on every request when set, so a website
// deploy shows up in the desktop app on the next page load — no new installer needed. Only the
// TikTok-connector API routes above (matched before this is ever reached) stay local-only, since
// only this process holds a real TikTok LIVE connection; the proxy exists purely for static
// content. Falls back to the bundled local snapshot on any network failure so the app still opens
// without internet, using whatever was baked into the installer.
function validateCloudOrigin(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' && !url.username && !url.password ? url.origin : null;
  } catch { return null; }
}

// Forarplatserna lever i minnet med flit: de ar en OGONBLICKSBILD av vilka flikar som ar oppna
// just nu, inte data. Startar appen om ar varje plats ledig, vilket ar exakt ratt — ingen flik
// haller den langre. TTL:n ar densamma som i vyra-masterval.js och sceneOnline().
const forarplatser = new Map();
const FORAR_TTL = 6000;

function startLocalServer(root, port = 4173, options = {}) {
  const cloudOrigin = validateCloudOrigin(options.cloudOrigin);
  // Sessionskakan for molnet, bryggad av huvudprocessen. Den ar satt for vyralive.app och skickas
  // aldrig till 127.0.0.1, sa utan den har bryggan svarar molnet 401 pa allt den lokala Studion
  // fragar om. En funktion, inte en strang: inloggningen sker efter att servern startat.
  const cloudSession = typeof options.cloudSession === 'function'
    ? options.cloudSession
    : () => options.cloudSession || '';
  // Vilket workspace eventen hor till. Samma skal som cloudSession ar en funktion: servern startar
  // fore inloggningen, och workspace-id:t blir kant forst nar behorighetsgrinden i main.js har
  // svarat. Utan det finns ingen rutt att posta till, och da skickas ingenting alls.
  const cloudIdentity = typeof options.cloudIdentity === 'function'
    ? options.cloudIdentity
    : () => options.cloudIdentity || {};
  const events = [];
  const connection = { connected: false, username: '', mode: 'live', state: 'idle', roomId: '', heartbeat: 0, reconnectAttempt: 0, updated: Date.now() };
  const seenEvents = new Map();
  const requestBuckets = new Map();
  // `root` ar installationskatalogen och agar ENBART statiska filer. Allt som skrivs gar till
  // dataDir, som huvudprocessen satter till app.getPath('userData').
  //
  // Varfor: i en paketerad app ar root = C:\Program Files\VYRA\resources\app, dar en vanlig
  // anvandare bara har ReadAndExecute. Att spara layouten dar kastar EACCES for alla — utom for
  // den som kor med avstangd UAC, dar den tyst lyckas. Buggen var darfor osynlig pa precis den
  // maskin dar den upptacktes, och versionerade backuper hade aldrig sparats en enda gang.
  //
  // Fallback till root nar dataDir utelamnas: befintliga anropare (och testerna) fortsatter
  // fungera oforandrat. Det ar ett bakatkompatibelt tillagg, inte ett nytt kontrakt.
  const dataDir = options.dataDir || root;
  const backupDir = path.join(dataDir, '.vyra-backups');
  const stateFile = path.join(dataDir, 'vyra-state-backup.json');
  // En ren installation har ingen dataDir an, och writeAtomic skriver sin .tmp i samma katalog —
  // utan den har raden faller forsta sparningen pa ENOENT i stallet for att skapa katalogen.
  try { fs.mkdirSync(dataDir, { recursive: true }) } catch (_) { /* fangas nar skrivningen sker */ }
  function writeAtomic(file, raw) { const tmp = file + '.tmp'; fs.writeFileSync(tmp, raw, 'utf8'); fs.renameSync(tmp, file); }

  // Engangsflytt av en backup som skrevs pa den gamla platsen. Kors vid start, tyst och idempotent.
  //
  // Tre forsiktighetsatgarder: en befintlig fil i dataDir ar alltid nyare och rors aldrig;
  // originalet raderas BAST-EFFORT eftersom kallan ligger i en skrivskyddad katalog pa varje
  // maskin med UAC pa — en misslyckad radering far inte hindra att layouten raddades; och hela
  // migreringen ar innesluten sa en trasig gammal fil aldrig kan stoppa serverstarten.
  function migrateLegacyState() {
    if (path.resolve(dataDir) === path.resolve(root)) return;
    const legacy = path.join(root, 'vyra-state-backup.json');
    try {
      if (!fs.existsSync(legacy) || fs.existsSync(stateFile)) return;
      writeAtomic(stateFile, fs.readFileSync(legacy, 'utf8'));
      try { fs.unlinkSync(legacy) } catch (_) { /* skrivskyddad installationskatalog */ }
    } catch (_) { /* ingen migrering ar battre an ingen serverstart */ }
  }
  migrateLegacyState();
  function versionFiles() { if (!fs.existsSync(backupDir)) return []; return fs.readdirSync(backupDir).filter(n => /^state-\d+\.json$/.test(n)).sort().reverse(); }

  function sendJson(res, obj, status = 200) {
    const body = Buffer.from(JSON.stringify(obj), 'utf8');
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length });
    res.end(body);
  }
  function allowedOrigin(req) { const origin = req.headers.origin; return !origin || origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`; }
  function rateAllowed(req) { const ip = req.socket.remoteAddress || 'local', now = Date.now(), bucket = requestBuckets.get(ip) || { at: now, count: 0 }; if (now - bucket.at >= 1000) { bucket.at = now; bucket.count = 0; } bucket.count++; requestBuckets.set(ip, bucket); return bucket.count <= 2500; }
  function text(v, max) { return String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '').slice(0, max); }
  function imageUrl(v) { const value = text(v, 2048); return /^(https?:\/\/|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(value) ? value : ''; }
  // Bara https://*.tiktokcdn.com, samma regel som giftVideoUrl i server/event-bus.js: överlägget hämtar länken rakt in i OBS.
  function giftVideoUrl(v) {
    try { const u = new URL(String(v || '')); return u.protocol === 'https:' && /(^|\.)tiktokcdn\.com$/.test(u.hostname) ? u.href.slice(0, 1200) : ''; }
    catch { return ''; }
  }
  function number(v, min = 0, max = Number.MAX_SAFE_INTEGER) { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0; }
  // Lagen i en match (matchpuls.js): högst fyra på varje sida, siffer-id, poäng och en https-bild.
  function lagen(t) {
    const sida = s => (Array.isArray(s) ? s : []).slice(0, 4).filter(p => p && /^\d{1,30}$/.test(String(p.id)))
      .map(p => ({ id: String(p.id), score: Math.floor(number(p.score, 0, 1e12)), ...(imageUrl(p.image) ? { image: imageUrl(p.image) } : {}) }));
    const us = sida(t && t.us), them = sida(t && t.them);
    return us.length && them.length ? { us, them } : null;
  }
  function cleanEvent(d) { return { type: text(d.type, 64).replace(/[^a-z0-9_:-]/gi, ''), username: text(d.username, 100), name: text(d.name, 500), profileImage: imageUrl(d.profileImage), giftName: text(d.giftName, 160), giftImage: imageUrl(d.giftImage), emote: text(d.emote, 160), isAnonymous: !!d.isAnonymous, diamonds: number(d.diamonds ?? d.coins, 0, 1e9), coins: number(d.coins, 0, 1e9), count: number(d.count, 0, 1e7), multiplier: number(d.multiplier, 0, 100), remainingSec: number(d.remainingSec, 0, 3600), durationSec: number(d.durationSec, 0, 3600), battleId: text(d.battleId, 160), points: number(d.points, 0, 1e12), level: number(d.level, 0, 10000), score: number(d.score, 0, 1e12), scoreUs: number(d.scoreUs, 0, 1e12), scoreThem: number(d.scoreThem, 0, 1e12), ourScore: number(d.ourScore, 0, 1e12), opponentScore: number(d.opponentScore, 0, 1e12), eventKey: text(d.eventKey, 200), source: text(d.source, 64),
    // SJU FALT SOM SKRIVBORDSAPPEN RAKNAR FRAM OCH SOM VITLISTAN STROK (#350).
    //
    // baseUser() i tiktok-fields.js producerar isModerator/isFollower/isSubscriber/fanClubLevel/
    // gifterLevel, gavohanteraren i tiktok-service.js:58 producerar giftId, och
    // fansUppgradering() producerar fanLevelUp. Alla sju rensades bort HAR, ett led senare.
    //
    // Foljden var fyra widgetar som aldrig kunde tandas via appens EGEN TikTok-anslutning:
    // Heart Me Goal (kraver giftId), Fan Level Up (fanClubLevel 1-50), Gifter Level Up
    // (gifterLevel) och publikvalet Moderator i Actions.
    //
    // giftId ar tydligast: det lades till med kommentaren PARITET MED MOLNVAGEN i #280 och stroks
    // ett led senare. Provet som skulle vakta det matte tjanstens onEvent — ett steg FORE
    // strykningen. Ratt namn, fel led.
    //
    // battleStatus KOM IN 2026-09-16 (#381), och kommentaren har sa forut motsatsen: att faltet
    // inte stod i listan eftersom skrivbordsappen aldrig raknade fram det. Nu gor den det —
    // tiktok-fields.battleStatusAv speglar molnets harledning — och da MASTE faltet sta har, annars
    // stryks det i sista ledet och MVP-sessionen oppnas aldrig. #350 pastod att det stroks av
    // vitlistan redan da; det var fel, men det ar ratt nu, och darfor star det med.
    giftId: text(d.giftId, 160),
    // Gåvostreakens identitet (streakstart + slutframens gift), så en alert uppdaterar i stället för att visas igen.
    streakId: text(d.streakId, 200),
    // Gåvan är avslutad (se tiktok-service.js). Bärs bara när fältet finns, som på molnvägen (server/event-bus.js).
    ...(d.repeatEnd != null ? { repeatEnd: !!d.repeatEnd } : {}),
    // GÅVANS EGEN ANIMATION (2026-12-30), villkorlig som i server/event-bus.js: bara på gåvotyperna och bara en godkänd länk.
    ...(/^(gift|streakstart)$/i.test(String(d.type || '')) && giftVideoUrl(d.giftVideo) ? { giftVideo: giftVideoUrl(d.giftVideo) } : {}),
    battleStatus: text(d.battleStatus, 64),
    // VINSTSVITEN, LIGABRICKAN OCH STICKERNS PAKET (2026-12-29), villkorliga som i server/event-bus.js: ett tomt fält
    // hade nollställt en rätt visad svit. emotePaket skiljer en fanklubb-sticker från en prenumerationsemote.
    ...(d.winsUs != null ? { winsUs: number(d.winsUs, 0, 999) } : {}),
    ...(d.winsThem != null ? { winsThem: number(d.winsThem, 0, 999) } : {}),
    ...(d.ligaText ? { ligaText: text(d.ligaText, 32), ligaIkon: imageUrl(d.ligaIkon), ligaFarg: text(d.ligaFarg, 32), ligaBakgrund: text(d.ligaBakgrund, 32), ligaVisa: d.ligaVisa !== false } : {}),
    ...(d.ligaPoang != null ? { ligaPoang: number(d.ligaPoang, 0, 1e9) } : {}),
    ...(d.emotePaket ? { emotePaket: text(d.emotePaket, 64) } : {}),
    ...(d.emoteScene != null ? { emoteScene: number(d.emoteScene, 0, 99) } : {}),
    // MATCHPOÄNGEN (typen matchscore, matchpuls.js). Bara på den typen.
    ...(String(d.type || '') === 'matchscore'
      ? { battleId: text(d.battleId, 160), scoreUs: number(d.scoreUs, 0, 1e12), scoreThem: number(d.scoreThem, 0, 1e12), remainingSec: Math.round(number(d.remainingSec, 0, 3600)),
          // Poängen under dimma (battle-fonster.js dimmaPoang). Bara när dimman ligger på.
          ...(Number(d.mistSec) > 0 ? { mistSec: Math.round(number(d.mistSec, 0, 120)), mistScore: number(d.mistScore, 0, 1e12), mistOld: !!d.mistOld } : {}),
          ...(lagen(d.teams) ? { teams: lagen(d.teams) } : {}) }
      : {}),
    // MATCHRESULTATET till chattboten (typen battle_mvp), samma form som server/event-bus.js. battleId ligger i
    // objektet och inte som eget fält: widgetarna läser battle_mvp precis som förut.
    ...(String(d.type || '') === 'battle_mvp' && d.match && typeof d.match === 'object'
      ? { match: { ...(d.battleId || d.match.id ? { id: text(d.battleId || d.match.id, 160) } : {}),
        ...(d.match.us != null && d.match.them != null ? { us: number(d.match.us, 0, 1e12), them: number(d.match.them, 0, 1e12) } : {}),
        topp: (Array.isArray(d.match.topp) ? d.match.topp : []).slice(0, 3).map(p => ({ namn: text(p && p.namn, 120), poang: number(p && p.poang, 0, 1e12) })) } }
      : {}),
    // CHATTRADENS TEXT (2026-12-14), samma regel som molnets cleanEvent (server/event-bus.js):
    // `comment`, och på chattyper faller den tillbaka på `name`, där tiktok-service.js lägger raden.
    // Utan fältet kom Desktop-chatten fram utan text för varje widget som läser `comment` —
    // Ordjakten, Quiz och Chattavataren (som MEDVETET aldrig läser namnet) reagerade inte alls,
    // och OBS-genvägen stoppade sedan molnets kopia, som bar texten, som en dubblett.
    // Bara chattyper: på allt annat är `name` avsändarens namn, inte en kommentar.
    comment: text(d.comment || (/^(chat|chatcommand)$/i.test(String(d.type || '')) ? d.name : ''), 500),
    // FÖRDRÖJNINGENS MÄTPUNKTER (2026-12-09), samma namn och gränser som molnets cleanEvent
    // (server/event-bus.js). tiktok-service.js stämplar dem; utan raderna här ströks de ett led senare
    // och latency-probe.js hade ingenting att mäta — samma fälla som giftId i #350.
    tiktokAt: Math.max(0, Math.round(number(d.tiktokAt, 0, Number.MAX_SAFE_INTEGER))),
    bryggaAt: Math.max(0, Math.round(number(d.bryggaAt, 0, Number.MAX_SAFE_INTEGER))),
    fanClubLevel: number(d.fanClubLevel, 0, 50),
    gifterLevel: number(d.gifterLevel, 0, 50),
    isModerator: !!d.isModerator, ...(d.isHost ? { isHost: true } : {}), isFollower: !!d.isFollower, isSubscriber: !!d.isSubscriber,
    // Nivahojningen ar ett OBJEKT och bars villkorligt: ett tomt {from:0,to:0} hade sett ut som
    // en riktig hojning till niva 0.
    ...(d.fanLevelUp && Number(d.fanLevelUp.to) > 0
      ? { fanLevelUp: { from: number(d.fanLevelUp.from, 0, 50), to: number(d.fanLevelUp.to, 0, 50) } }
      : {}),
    // SKATTKISTAN (typen envelope). Utan de här raderna hade kistan nått overlayn utan öppningstid
    // och utan id — samma fälla som giftId i #350, ett led senare än den som räknar fram fälten.
    ...(d.kistaId
      ? { kistaId: text(d.kistaId, 160), oppnasAt: number(d.oppnasAt, 0, Number.MAX_SAFE_INTEGER), kistaDold: !!d.kistaDold }
      : {}),
    // SUPER FAN-ENTRÉN (typen superfan, #361). TikToks färdiga grafik, bara på den typen — samma
    // fälla som giftId i #350 om de saknas här: fälten räknas fram ett led tidigare och stryks.
    ...(String(d.type || '') === 'superfan'
      ? { superfanBadge: imageUrl(d.superfanBadge), superfanBakgrund: imageUrl(d.superfanBakgrund), superfanBand: imageUrl(d.superfanBand) }
      : {}),
    // STREAM DECK (typen streamdeck, plugin 0.2.0): vad knappen gör. Bara på den typen — ingen gåva
    // ska bära ett sdKommando. streamdeck.js i studion/overlayn utför kommandot.
    ...(String(d.type || '') === 'streamdeck'
      ? { sdKommando: text(d.sdKommando, 40), sdVarde: text(d.sdVarde, 300), sdVal: text(d.sdVal, 40) }
      : {}),
  }; }
  function setConnection(next) {
    Object.assign(connection, next, { updated: Date.now() });
    if (connection.connected) connection.heartbeat = Date.now();
  }
  // franAnslutningen: sant bara när händelsen kommer från appens EGEN TikTok-anslutning (se
  // liveConnector nedan). Bara de går ut på den lokala strömmen till OBS — ett testevent som Studion
  // postar hit är inget TikTok har skickat, och cleanEvent stryker märket `__simulerad` som annars
  // hade hållit det borta från sändningens räknare.
  // SAMMA HÄNDELSE VIA TVÅ VÄGAR (2026-12-29). Tappar appen TikTok tar molnströmmen över, och när appen ansluter igen
  // skickar TikTok om det senaste. Båda bär samma id (typ + TikToks msgId), så den som kommer först gäller. Utan
  // detta räknades en gåva två gånger vid varje byte. Eget minne: seenEvents glömmer efter 120 s.
  const tagna = new Set(), TAGNA_MAX = 50000;
  function redanTagen(nyckel) {
    if (!nyckel) return false;
    if (tagna.has(nyckel)) return true;
    tagna.add(nyckel);
    if (tagna.size > TAGNA_MAX) tagna.delete(tagna.values().next().value);
    return false;
  }
  // HJÄRTSLAGET FÖR APPENS EGEN ANSLUTNING ÄR HÄNDELSERNA SJÄLVA (2026-12-29). Bara den gamla lokala bryggan postade
  // /api/heartbeat, så appens egen anslutning dömdes som död efter 15 s fast allt kom fram. Tittarsiffran kommer med
  // några sekunders mellanrum; 90 s tystnad är samma gräns som för molnet (MOLN_LEVER_MS).
  const TYST_MS = 90000;
  function livstecken() {
    connection.heartbeat = Date.now();
    if (connection.state === 'stale') { connection.connected = true; connection.state = 'live'; }
  }
  function ingestEvent(raw, franAnslutningen = false) {
    if (franAnslutningen) livstecken();
    const d = cleanEvent(raw || {});
    if (!d.type) return { ok: false, error: 'Eventtyp saknas' };
    const now = Date.now(), key = d.eventKey;
    for (const [oldKey, at] of seenEvents) if (now - at > 120000) seenEvents.delete(oldKey);
    if (key && seenEvents.has(key)) return { ok: true, duplicate: true, eventKey: key };
    if (franAnslutningen && redanTagen(key)) return { ok: true, duplicate: true, eventKey: key };
    if (key) seenEvents.set(key, now);
    let id = Date.now();
    while (events.length && events[events.length - 1].id >= id) id++;
    const event = { id, ...d, timestamp: id };
    // Matchens poäng kommer varje sekund och är värdelös en sekund senare: den går ut direkt men sparas
    // inte i kön, annars hade en kväll med matcher trängt ut kvällens gåvor ur den.
    if (d.type === 'matchscore') { if (franAnslutningen) skickaLokalt(event); speglaTillMolnet(event); return { ok: true, event }; }
    events.push(event);
    while (events.length > 5000) events.shift();
    // `event`, inte `d`: molnet kraver ett id (server/event-bus.js:49) och `event` bar bade
    // eventKey och det lokala lopnumret. Se speglaTillMolnet.
    // Lokala strömmen FÖRE molnet: den är hela poängen med genvägen, och den får aldrig vänta på nätet.
    if (franAnslutningen) { skickaLokalt(event); tillChattboten(event, connection.roomId); }
    speglaTillMolnet(event);
    return { ok: true, event };
  }
  // CHATTBOTEN (chattbot.js) skriver i kundens riktiga TikTok-chatt. Den får därför bara händelser från TikTok:
  // appens egen anslutning och molnströmmen. Ett testevent som Studion postar till /api/events når den aldrig.
  const chattbot = options.chattbot || null;
  function tillChattboten(event, rum) { try { chattbot?.handelse(event, String(rum || '')); } catch (_) { /* får aldrig stoppa en händelse */ } }

  // ---- DEN LOKALA STRÖMMEN TILL OBS (2026-12-09) -------------------------------------------------
  //
  // Under kvällens LIVE syntes varje händelse ungefär 7 s senare i OBS än i appen. OBS-länken är
  // alltid https://vyralive.app/overlay.html?access=…, så även när appen och OBS står på SAMMA dator
  // gick gåvan TikTok → appen → molnet → Redis → SSE → OBS. Här får överlägget den direkt.
  //
  // TRE REGLER:
  //   1. BARA vyralive.app FÅR LÄSA. CORS släpper bara igenom molnets egen adress (och appens egna),
  //      så en annan webbplats i en vanlig webbläsare kan inte lyssna på sändningen.
  //   2. BARA ÖVERLÄGG I APPENS EGET KONTO. Överlägget anger sitt overlay-id, och servern frågar
  //      molnet med appens session om det id:t hör till den inloggade arbetsytan. Annars hade en
  //      byrå med två konton på samma dator kunnat få fel streamers gåvor i sin OBS.
  //   3. MOLNET ÄR KVAR. Överlägget har sin vanliga molnström öppen hela tiden; samma händelse
  //      kommer därifrån några sekunder senare och stoppas av klientens dubblettspärr på eventKey
  //      (live-client.js). Kör inte appen svarar ingen på 127.0.0.1, och då är molnet den enda vägen.
  const lokalaLyssnare = new Set();
  const overlayKontroll = new Map();
  const OVERLAY_OK_MS = 600000, OVERLAY_NEJ_MS = 30000;
  // SAMMA MINNE SOM MOLNET: 24 h. tiktok-live-connector skickar en gammal första omgång händelser vid
  // varje återanslutning (processInitialData). Kön ovan spärrar bara i 120 s, men molnet spärrar
  // samma id i ett dygn (server/event-bus.js publish, EX 86400). Via molnet stoppades därför en
  // återanslutnings repris; utan raden här hade den gått rakt in i OBS som nya gåvor.
  const LOKALT_MINNE_MS = 86400000, LOKALT_MINNE_MAX = 50000;
  const lokaltSkickade = new Map();
  function forstaGangenLokalt(key) {
    if (!key) return true;
    const nu = Date.now(), at = lokaltSkickade.get(key);
    if (at !== undefined && nu - at < LOKALT_MINNE_MS) return false;
    lokaltSkickade.delete(key); lokaltSkickade.set(key, nu);
    if (lokaltSkickade.size > LOKALT_MINNE_MAX) {
      for (const k of lokaltSkickade.keys()) { lokaltSkickade.delete(k); if (lokaltSkickade.size <= LOKALT_MINNE_MAX * 0.8) break; }
    }
    return true;
  }
  function skickaLokalt(event) {
    if (!forstaGangenLokalt(event.eventKey)) return;
    if (!lokalaLyssnare.size) return;
    const ram = `event: live\ndata: ${JSON.stringify(event)}\n\n`;
    for (const res of lokalaLyssnare) { try { res.write(ram) } catch (_) { /* stängd: tas bort vid close */ } }
  }
  function lokalOriginTillaten(origin) {
    return !origin || origin === cloudOrigin || origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`
      || (obsLank && origin === `http://127.0.0.1:${options.obsLankPort}`);
  }
  // OBS-länken från den egna datorn (obs-lank.js). null tills den lyssnar.
  let obsLank = null;
  function corsHuvuden(req) {
    const origin = req.headers.origin;
    return origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
  }
  // Hör överlägget till appens arbetsyta? Svaret sparas en stund: OBS laddar om källor ofta, och
  // molnet ska inte frågas vid varje omladdning. Ett nej sparas kort, så en nyss skapad overlay
  // fungerar inom en halv minut.
  async function overlayIMittKonto(overlayId) {
    const ws = molnArbetsyta(), kaka = cloudSession();
    if (!cloudOrigin || !ws || !kaka) return false;
    const nyckel = ws + '/' + overlayId, sparat = overlayKontroll.get(nyckel);
    if (sparat && Date.now() - sparat.at < (sparat.ok ? OVERLAY_OK_MS : OVERLAY_NEJ_MS)) return sparat.ok;
    let ok = false;
    try {
      const r = await fetch(`${cloudOrigin}/api/workspaces/${encodeURIComponent(ws)}/overlays/${encodeURIComponent(overlayId)}`, {
        headers: { accept: 'application/json', cookie: kaka }, signal: AbortSignal.timeout(8000) });
      ok = r.ok;
      // Molnet är nere, inte ett nej: ett tidigare ja gäller, annars tystnar OBS när nätet hackar mitt i en LIVE.
      if (r.status >= 500 && sparat && sparat.ok) return true;
    } catch (_) { if (sparat && sparat.ok) return true; ok = false }
    overlayKontroll.set(nyckel, { ok, at: Date.now() });
    if (overlayKontroll.size > 200) overlayKontroll.delete(overlayKontroll.keys().next().value);
    return ok;
  }
  async function lokalStrom(req, res, parsed) {
    if (!lokalOriginTillaten(req.headers.origin)) return sendJson(res, { ok: false, error: 'Origin nekad' }, 403);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    const cors = corsHuvuden(req);
    const overlayId = String(parsed.searchParams.get('overlay') || '');
    if (!/^[0-9a-f-]{8,64}$/i.test(overlayId) || !(await overlayIMittKonto(overlayId))) {
      const body = Buffer.from(JSON.stringify({ ok: false, error: 'Overlayn hör inte till kontot i VYRA Desktop' }), 'utf8');
      res.writeHead(403, { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length });
      return res.end(body);
    }
    res.writeHead(200, { ...cors, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' });
    // retry: hur länge webbläsaren väntar innan den försöker igen efter ett tapp (appen startar om).
    res.write('retry: 3000\n\n');
    lokalaLyssnare.add(res);
    const puls = setInterval(() => { try { res.write(': puls\n\n') } catch (_) {} }, 15000);
    if (typeof puls.unref === 'function') puls.unref();
    res.on('close', () => { clearInterval(puls); lokalaLyssnare.delete(res); });
  }

  // ---- Spegling till molnet ---------------------------------------------------------------------
  //
  // Fram till nu stannade varje TikTok-event i arrayen ovan. Overlayen i OBS laser den lokalt, sa
  // sandningen sag korrekt ut — men servern fick ALDRIG ett enda event (uppmatt: /api/health
  // rapporterade tiktokBridge.lastEventSecondsAgo = null), och darmed kunde ingen statistik sparas.
  // Speglingen ar det som gor "All time" mojligt.
  //
  // TRE REGLER, alla av samma skal: den lokala kon ar sandningen, molnet ar bokforingen.
  //
  //   1. ALDRIG await:ad. Ett langsamt nat far inte fordroja ett event pa vag till OBS.
  //   2. Svaljer sina egna fel. Ett natverksfel eller en 401 blir en lucka i historiken; ett kastat
  //      fel hade stoppat gavan fran att synas pa skarmen.
  //   3. Postas som den inloggade anvandaren, med sessionskakan som redan bryggas hit. Desktop far
  //      aldrig TIKTOK_INGEST_TOKEN — den ar en global huvudnyckel och en .exe gar att packa upp.
  //
  // VITLISTA, inte svartlista — och det ar hela poangen med den har raden.
  //
  // Forsta versionen var `new Set(['chat'])`: allt utom chatt skickades. Men tiktok-service.js
  // skickar tva typer molnet inte kanner igen — `chatcommand` (en chattrad som borjar med "!",
  // rad 91) och `subscriberemote` (rad 120). Ingen av dem finns i server/index.js:72, sa bada
  // avvisas med 400. Och eftersom speglingen svaljer sina egna fel hade ingen markt det: de ater
  // ingest-takten och lamnar ingenting efter sig.
  //
  // En svartlista slapper dessutom igenom VARJE ny typ nagon lagger till i framtiden. En vitlista
  // gor tvartom: en okand typ stannar hemma tills nagon medvetet slapper fram den.
  //
  // Listan ar molnets egna tillatna typer minus `chat`, som utesluts pa volym: den ar den
  // frekventaste typen under en aktiv sandning, ingest-takten ar 100 event/s per workspace, och
  // server/stream-stats.js raknar inte chatt overhuvudtaget.
  // Vidgad 2026-09-02: listan hade drivit isar fran regeln i kommentaren ovan. `glove` lades till
  // i molnet 2026-08-14 och nadde aldrig hit; `guardian` (#304) och `subscriberemote` (#307) kom i
  // natt. tests/desktop-paritet.test.js provar numera REGELN — molnets typer minus chat — i
  // stallet for att jamfora mot en hardkodad kopia som kan glida igen.
  // streakstart (2026-10-26): streakens första frame, ett rent visningsbesked som molnet aldrig räknar.
  const TILL_MOLNET = new Set(['gift', 'streakstart', 'like', 'likes', 'follow', 'share', 'member', 'subscribe',
    'viewer', 'battle', 'glove', 'guardian', 'superfan', 'subscriberemote', 'fanlevelup',
    // battle_mvp tillkom 2026-09-07 (#350). Skrivbordsappen SANDER den inte an — tiktok-service.js
    // emitterar elva typer och battle_mvp ar inte en av dem — men listan sager vad som FAR speglas,
    // och en post for en typ vi annu inte producerar ar ofarlig. Utan den holl inte regeln
    // "molnets typer minus chat", och det gapet var OSYNLIGT: paritetsprovets teckenklass saknade
    // understreck, sa den kunde inte matcha battle_mvp. Tre prov rapporterade paritet utan att ha
    // jamfort typen.
    //
    // OBS: skriv ALDRIG en hakparentes i den har kommentaren. Provet plockar ut listan med ett
    // monster som slutar vid forsta hakparentesen, sa ett exempel med en teckenklass i klartext
    // kapar listan har och far provet att falla pa nasta typ.
    'battle_mvp',
    // envelope (skattkistan) tillkom 2026-09-27, samtidigt i molnet och i tiktok-service.js.
    'envelope',
    // matchscore (2026-12-23): matchens poang en gang i sekunden, se matchpuls.js.
    'matchscore',
    // chatcommand (rader som börjar med utropstecken) samma dag: molnet räknar dem i en egen
    // takthink, så de kan inte tränga undan gåvorna. Vanlig chatt stannar hemma som förut.
    'chatcommand']);
  function speglaTillMolnet(d) {
    if (!cloudOrigin || !TILL_MOLNET.has(d.type)) return;
    const workspaceId = String((cloudIdentity() || {}).workspaceId || '');
    if (!workspaceId) return;
    const kaka = cloudSession();
    if (!kaka) return;
    // ID:T ÄR INTE VALFRITT. server/event-bus.js:49 avvisar allt utan id med 400 "Ogiltigt
    // live-event". Första versionen postade det lokala eventet rakt av — och det bär `eventKey`,
    // inte `id`. Följden: VARJE speglat event avvisades. Speglingen var helt verkningslös, och
    // eftersom den sväljer sina egna fel syntes det ingenstans. Upptäckt först när kedjan provades
    // mot riktig produktion, inte i något test.
    //
    // eventKey föredras: den är innehållshärledd och ger samma dedupe-semantik som molnbryggan
    // (N.cloudEvent tar samma nyckel). Det lokala löpnumret är reserven — det är monotont och
    // unikt, och kön har redan deduplicerat vid det här laget.
    const nytta = { ...d, id: String(d.eventKey || d.id || '') };
    if (!nytta.id) return;
    // Anropet ar avsiktligt obevakat. .catch() ar anda obligatoriskt: en avvisad promise utan
    // hanterare faller hela Electron-processen.
    Promise.resolve()
      .then(() => fetch(`${cloudOrigin}/api/workspaces/${encodeURIComponent(workspaceId)}/events`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', cookie: kaka },
        body: JSON.stringify(nytta),
        signal: AbortSignal.timeout(10000)
      }))
      .catch(() => {});
  }
  // BATTLE PÅ SKÄRM 2 (battle-fonster.js). Får matchens råa meddelanden från appens egen anslutning. Går sändningen
  // via molnet öppnar den en egen lyssnare, men bara medan fönstret är öppet.
  const battle = options.battle || null;
  function battlePuls() {
    const moln = molnStatus();
    battle.puls({ konto: (moln || connection).username, live: !!(moln || connection).connected, egenAnslutning: !!connection.connected })
      .catch(() => {});
    const dimma = battle.dimmaPoang?.();
    if (dimma) ingestEvent({ type: 'matchscore', ...dimma }, true);
  }
  const battleTimer = battle ? setInterval(battlePuls, 1000) : null;
  battleTimer?.unref?.();
  const liveConnector = options.createLiveConnector?.({ onStatus: setConnection, onEvent: raw => { const svar = ingestEvent(raw, true); vaktaEgen(raw); return svar; },
    onRa: (typ, data, ankarId) => battle?.taEmot(typ, data, ankarId) });
  const obsService = options.obsService || null;

  // ---- MOLNSTRÖMMEN (2026-11-19) -----------------------------------------------------------------
  //
  // David efter sändningen: "tts i lokal app funkar inte" och "Sound alert funkade inte på appen
  // heller". Den lokala Studion hämtar bara händelser härifrån, med poll mot /api/events, och kön
  // fylldes bara av appens EGEN TikTok-anslutning. Hans sändning var kopplad via molnbryggan.
  // Avläst under sändningen: /api/status gav connected:false och lastEventId:0 — Studion i appen
  // fick inte en enda händelse, så varken Sound Alerts eller TTS Chat hade något att reagera på.
  //
  // Den allmänna vidarebefordran längre ner kan inte bära strömmen: den väntar in hela svaret
  // (arrayBuffer) och bryter efter 15 s. Därför läser servern strömmen själv och lägger
  // händelserna i samma kö.
  //
  // TRE REGLER:
  //   1. BARA NÄR APPEN INTE SJÄLV ÄR ANSLUTEN. Är den det speglas varje händelse till molnet
  //      (speglaTillMolnet) och kommer tillbaka i strömmen — den hade då synts två gånger.
  //   2. ALDRIG TILLBAKA TILL MOLNET. En händelse härifrån går inte genom ingestEvent, så den
  //      speglas inte. Den kom ju därifrån.
  //   3. MOLNETS FÄLT RÖRS INTE. Molnets cleanEvent har redan vitlistat dem, och klienten
  //      (live-client.js normalizeUserFlags) läser både molnets och appens fältnamn. Bara id:t
  //      byts mot kons löpnummer, som poll-loopen räknar på; molnets id bärs som eventKey.
  const MOLN_PULS_MS = Number(options.molnstromPulsMs) > 0 ? Number(options.molnstromPulsMs) : 3000;
  let molnAvbryt = null, molnSenasteId = '';
  function molnArbetsyta() { return String((cloudIdentity() || {}).workspaceId || ''); }
  function taEmotMolnhandelse(e, stromId) {
    if (!e || typeof e !== 'object' || !e.type || e.type === 'heartbeat' || connection.connected) return;
    const now = Date.now(), key = 'moln:' + String(e.id || stromId || '');
    for (const [oldKey, at] of seenEvents) if (now - at > 120000) seenEvents.delete(oldKey);
    if (key !== 'moln:') { if (seenEvents.has(key)) return; seenEvents.set(key, now); }
    // Bara TikToks egna händelser (typ + msgId) räknas som bevis för en pågående sändning, inte testknapparna.
    if (/^[a-z_]+:\d{6,}$/i.test(String(e.id || ''))) molnTikTok = now;
    if (redanTagen(String(e.id || ''))) return;
    let id = now;
    while (events.length && events[events.length - 1].id >= id) id++;
    events.push({ ...e, id, eventKey: String(e.id || stromId || ''), timestamp: id, viaMoln: true });
    tillChattboten(events[events.length - 1], '');
    while (events.length > 5000) events.shift();
    molnSenasteHandelse = now;
  }
  // TIKTOK-STATUSEN NÄR SÄNDNINGEN GÅR VIA MOLNET (2026-11-19). /api/status beskrev bara appens
  // EGEN anslutning, så appen sa "inte ansluten" medan molnbryggan sände och händelserna strömmade.
  //
  // "ANSLUTEN" BETYDER ATT HÄNDELSER KOMMER. Molnets connection.active är ett SPARAT konto, inte en
  // pågående sändning (samma skillnad som byggLiveTillstand gör i webbläget) — därför krävs en
  // händelse ur molnströmmen de senaste 90 s. Under en sändning kommer tittarsiffran med några
  // sekunders mellanrum, så en tyst minut och en halv är en avslutad sändning.
  //
  // Kontot hämtas i bakgrunden och svaret väntar aldrig på molnet: statusen pollas, och en seg
  // uppkoppling får inte göra hela Studion seg.
  const MOLN_LEVER_MS = 90000, MOLN_KONTO_MS = 10000;
  let molnSenasteHandelse = 0, molnKonto = { namn: '', at: 0, hamtar: false };
  function uppdateraMolnKonto() {
    const ws = molnArbetsyta(), kaka = cloudSession();
    if (!cloudOrigin || !ws || !kaka || molnKonto.hamtar || Date.now() - molnKonto.at < MOLN_KONTO_MS) return;
    molnKonto.hamtar = true;
    Promise.resolve()
      .then(() => fetch(`${cloudOrigin}/api/workspaces/${encodeURIComponent(ws)}/tiktok-connection`, {
        headers: { accept: 'application/json', cookie: kaka }, signal: AbortSignal.timeout(8000) }))
      .then(r => (r.ok ? r.json() : null))
      .then(d => { const c = d && d.connection; molnKonto.namn = c && c.active ? text(c.tiktok_username, 120) : ''; })
      .catch(() => {})
      .then(() => { molnKonto.at = Date.now(); molnKonto.hamtar = false; });
  }
  function molnStatus() {
    if (connection.connected || !cloudOrigin || !cloudSession() || !molnArbetsyta()) return null;
    uppdateraMolnKonto();
    const lever = molnSenasteHandelse > 0 && Date.now() - molnSenasteHandelse < MOLN_LEVER_MS;
    if (!lever && !molnKonto.namn) return null;
    return { connected: lever, username: molnKonto.namn, mode: 'live', state: lever ? 'live' : 'idle', roomId: '',
      heartbeat: molnSenasteHandelse, reconnectAttempt: 0, updated: Date.now(), viaMoln: true };
  }
  function molnBlock(block) {
    let typ = 'message', id = ''; const data = [];
    for (const rad of block.split('\n')) {
      if (rad.startsWith('event:')) typ = rad.slice(6).trim();
      else if (rad.startsWith('id:')) id = rad.slice(3).trim();
      else if (rad.startsWith('data:')) data.push(rad.slice(5).replace(/^ /, ''));
    }
    if (id) molnSenasteId = id;
    if (typ !== 'live' || !data.length) return;
    let e; try { e = JSON.parse(data.join('\n')) } catch (_) { return }
    taEmotMolnhandelse(e, id);
  }
  async function lasMolnstrom() {
    const avbryt = new AbortController(); molnAvbryt = avbryt;
    try {
      const svar = await fetch(`${cloudOrigin}/api/workspaces/${encodeURIComponent(molnArbetsyta())}/events/stream`, {
        headers: { accept: 'text/event-stream', cookie: cloudSession(), ...(molnSenasteId ? { 'last-event-id': molnSenasteId } : {}) },
        signal: avbryt.signal
      });
      if (!svar.ok || !svar.body) return;
      const avkoda = new TextDecoder(); let buffert = '';
      for await (const bit of svar.body) {
        if (connection.connected) break;
        buffert += avkoda.decode(bit, { stream: true }).replace(/\r\n/g, '\n');
        let slut;
        while ((slut = buffert.indexOf('\n\n')) !== -1) { molnBlock(buffert.slice(0, slut)); buffert = buffert.slice(slut + 2); }
        if (buffert.length > 1048576) buffert = '';   // ett block utan slut ar trasig data, inte en handelse
      }
    } catch (_) { /* natfel eller avbrott: pulsen nedan oppnar igen */ }
    finally { try { avbryt.abort() } catch (_) {} if (molnAvbryt === avbryt) molnAvbryt = null; }
  }
  // APPEN ANSLUTER SJÄLV (2026-12-29, David: "man vill inte göra det så avancerat för folk"). Kunden verifierar sitt
  // TikTok-konto en gång. Servern ansluter vid varje live, och när dess händelser kommer vet appen att kontot sänder.
  // Då öppnar den sin egen, snabbare anslutning. TikTok frågas aldrig i onödan. Tills den är uppe, och om den inte går,
  // fortsätter händelserna från servern precis som förut. Den som själv kopplar från får vara frånkopplad tills
  // nästa live eller tills appen startas om.
  const SJALV_VILA_MS = 300000;
  let molnTikTok = 0, sjalvNasta = 0, sjalvAv = false;
  function anslutSjalv() {
    const nu = Date.now(), sander = molnTikTok > 0 && nu - molnTikTok < 30000;
    if (!sander) { if (molnTikTok && !connection.connected && nu - molnTikTok > MOLN_LEVER_MS) sjalvAv = false; return; }
    if (!liveConnector || sjalvAv || connection.connected || nu < sjalvNasta || connection.state === 'connecting' || connection.state === 'reconnecting') return;
    uppdateraMolnKonto();
    if (!molnKonto.namn) return;
    sjalvNasta = nu + SJALV_VILA_MS;
    Promise.resolve().then(() => liveConnector.connect(molnKonto.namn)).catch(() => {});
  }
  // APPEN BYTER TILL SERVERN SJÄLV NÄR DEN EGNA ANSLUTNINGEN LÄSER FEL (David live 2026-12-30: varje like kom som 0 och
  // varje gåva utan bild, och det gick bara att rätta för hand). TikTok skickar aldrig så: flera i rad betyder att
  // fälten har bytt namn. Bytet görs bara när servern redan har visat att den når samma konto. Kommer inget därifrån
  // inom MOLN_LEVER_MS ansluter appen själv igen och byter inte fler gånger: halva händelser är bättre än inga.
  const FEL_LIKES = 5, FEL_GAVOR = 3;
  let felLikes = 0, felGavor = 0, byttVid = 0, byttNamn = '', bytInte = false;
  function vaktaEgen(raw) {
    const typ = raw && raw.type;
    if (typ === 'like' || typ === 'likes') felLikes = Number(raw.count) > 0 ? 0 : felLikes + 1;
    else if (typ === 'gift') felGavor = raw.giftImage ? 0 : felGavor + 1;
    else return;
    if (felLikes < FEL_LIKES && felGavor < FEL_GAVOR) return;
    const namn = String(connection.username || '').toLowerCase();
    if (bytInte || !connection.connected || !molnTikTok || !namn || namn !== String(molnKonto.namn).replace(/^@/, '').toLowerCase()) return;
    options.log?.(`egen anslutning läser fel (${felLikes} likes utan antal, ${felGavor} gåvor utan bild i rad): byter till servern`);
    felLikes = felGavor = 0;
    sjalvAv = true; byttNamn = namn; byttVid = molnTikTok = Date.now();
    Promise.resolve().then(() => liveConnector.disconnect('Byter till servern')).catch(() => {})
      .then(() => { connection.connected = false; molnPuls(); });
  }
  function kollaBytet() {
    if (!byttVid || connection.connected) return;
    if (molnTikTok > byttVid) { byttVid = 0; return; }
    if (Date.now() - byttVid <= MOLN_LEVER_MS) return;
    byttVid = 0; bytInte = true; sjalvAv = false;
    options.log?.('servern skickade inget efter bytet: ansluter själv igen');
    Promise.resolve().then(() => liveConnector.connect(byttNamn)).catch(() => {});
  }
  function molnPuls() {
    kollaBytet();
    anslutSjalv();
    if (connection.connected) { if (molnAvbryt) molnAvbryt.abort(); return; }
    if (molnAvbryt || !cloudOrigin || !cloudSession() || !molnArbetsyta()) return;
    lasMolnstrom();
  }
  const molnTimer = setInterval(molnPuls, MOLN_PULS_MS);
  if (typeof molnTimer.unref === 'function') molnTimer.unref();

  /* statisk-cache */
  // STUDIONS FILER HALLS I MINNET UNDER KORNINGEN (David 2026-12-03: "den ska ladda allt nar den ar
  // igang ... det kanns som hela sidan glappar"). Varje fil hamtades fran molnet vid varje anrop med
  // Cache-Control: no-store. Chromium oppnar sex anslutningar at gangen mot 127.0.0.1, sa Studions
  // ~660 filer tog ~17 s — och telefonens exempel (studio.html?overlay=1&demo=1, en hel andra Studio)
  // hamtade allt en gang till EFTER att fonstret visats: 480 filer och DOM-andringar i 12 s.
  //
  // Bara statiska filer cachas, aldrig /api/ och aldrig HTML. En fil med ?v= ar oforanderlig (en
  // deploy byter versionen) och ligger kvar hela korningen; en utan ?v= (bilder i assets/) lever i
  // tio minuter, sa en deploy syns utan omstart. Taket skyddar mot att minnet vaxer utan grans.
  const statiskCache = new Map();
  let cacheBytes = 0;
  const CACHE_TAK = 150 * 1024 * 1024, OVERSIONERAD_TTL = 10 * 60 * 1000;
  const cachebar = p => !p.startsWith('/api/') && /\.(js|css|png|jpe?g|webp|svg|gif|woff2?|json|mp3|wav|ogg)$/i.test(p);
  // PÅ DISK mellan körningarna (webbcache.js). Bara när huvudprocessen gett en katalog.
  const disk = options.cacheDir ? skapaWebbcache(options.cacheDir) : null;
  if (disk) setTimeout(() => disk.stada(), 60000).unref();
  // Tiden räknas till första svaret och sedan mellan bitarna, aldrig på hela filen: en stor video på
  // en långsam lina ska bli klar, för det finns ingen inbakad kopia att falla tillbaka på.
  async function hamtaFranMolnet(adress, headers, svarstid) {
    const avbryt = new AbortController();
    let vakt = setTimeout(() => avbryt.abort(), svarstid);
    try {
      const upstream = await fetch(adress, { redirect: 'follow', headers, signal: avbryt.signal });
      if (upstream.status === 304) return { status: 304 };
      if (!upstream.ok || !upstream.body) throw Object.assign(new Error('upstream ' + upstream.status), { status: upstream.status });
      // Ett nät som kräver inloggning svarar med sin egen sida på allt. Den får aldrig sparas som en fil.
      if (/^text\/html/i.test(upstream.headers.get('content-type') || '') && cachebar(new URL(adress).pathname)) throw new Error('webbsida i stället för fil');
      const bitar = [];
      for await (const bit of upstream.body) {
        bitar.push(bit); clearTimeout(vakt); vakt = setTimeout(() => avbryt.abort(), 15000);
      }
      return { status: 200, type: upstream.headers.get('content-type') || 'application/octet-stream',
        etag: upstream.headers.get('etag') || '', body: Buffer.concat(bitar) };
    } finally { clearTimeout(vakt); }
  }
  // En ny ?v= som hämtas mitt under en utläggning kan besvaras av den gamla servern. Därför frågas en
  // sparad version om EN gång till, tidigast tio minuter senare och i bakgrunden: sidan väntar aldrig.
  const KONTROLL_EFTER_MS = options.cacheKontrollMs ?? 10 * 60 * 1000;
  function bekrafta(p, sok, sparad) {
    if (sparad.klar || Date.now() - sparad.t < KONTROLL_EFTER_MS) return;
    hamtaFranMolnet(cloudOrigin + p + sok, sparad.etag ? { 'if-none-match': sparad.etag } : {}, 20000).then(svar => {
      const samma = svar.status === 304 || svar.body.equals(sparad.body);
      if (!samma) statiskCache.delete(p + sok);
      return disk.spara(p, sok, samma ? { ...sparad, klar: true } : svar);
    }).catch(() => {});
  }
  async function medOmforsok(hamta, forsok) {
    const start = Date.now();
    for (let i = 1; ; i++) {
      try { return await hamta(); } catch (err) {
        const borta = err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429;
        if (borta || i >= forsok || Date.now() - start > 30000) throw err;
        await new Promise(klar => setTimeout(klar, 200 * i));
      }
    }
  }
  async function hamtaViaDisk(p, search) {
    // En sida är samma fil oavsett parametrar, och de bär kontot (?profile=): de sparas aldrig.
    const sok = /\.html$/i.test(p) ? '' : (search || '');
    const sparad = await disk.las(p);
    if (sparad && sparad.search === sok && versionerad(p, sok)) { bekrafta(p, sok, sparad); return sparad; }
    try {
      // Samma version finns redan: en fråga räcker. Finns bara en äldre, eller ingenting alls, görs ett
      // brutet anrop om, för studion startar inte om en enda av dess filer uteblir.
      const samma = sparad && sparad.search === sok;
      const svar = await medOmforsok(() => hamtaFranMolnet(cloudOrigin + p + (search || ''),
        samma && sparad.etag ? { 'if-none-match': sparad.etag } : {}, sparad ? 5000 : 20000), samma ? 1 : sparad ? 3 : 6);
      if (svar.status === 304) return sparad;
      disk.spara(p, sok, svar);
      return svar;
    } catch (err) {
      // Borttagen i molnet betyder borttagen. Allt annat (nätet nere, 5xx) får den sparade filen.
      if (!sparad || err.status === 404 || err.status === 410) throw err;
      return sparad;
    }
  }
  const versionerad = (p, search) => cachebar(p) && /[?&]v=/.test(search || '');
  function hamtaStatisk(p, search) {
    const key = p + (search || '');
    const finns = statiskCache.get(key);
    if (finns && (finns.evig || Date.now() - finns.t < OVERSIONERAD_TTL)) return finns.lofte;
    const lofte = disk ? hamtaViaDisk(p, search) : fetch(cloudOrigin + key, { redirect: 'follow', signal: AbortSignal.timeout(5000) }).then(async upstream => {
      if (!upstream.ok || !upstream.body) throw new Error('upstream ' + upstream.status);
      return { type: upstream.headers.get('content-type') || 'application/octet-stream', body: Buffer.from(await upstream.arrayBuffer()) };
    });
    if (cachebar(p)) {
      statiskCache.set(key, { lofte, t: Date.now(), evig: versionerad(p, search) });
      lofte.then(r => {
        cacheBytes += r.body.length;
        if (cacheBytes > CACHE_TAK) { statiskCache.clear(); cacheBytes = 0; }
      }, () => statiskCache.delete(key));
    }
    return lofte;
  }
  // FORVARMNING: medan huvudfonstret star pa molnets inloggningssteg (~4 s) hamtas Studions skript och
  // stilmallar parallellt — de som studio.html namner och de som skript-svansen i media.js laddar
  // sjalv ('namn.js?v=…'). Nar den lokala Studion sen oppnas svarar servern ur minnet.
  async function forvarm() {
    if (!cloudOrigin) return { filer: 0 };
    const html = (await medOmforsok(() => hamtaFranMolnet(cloudOrigin + '/studio.html', {}, 8000), 6)).body.toString('utf8');
    const ko = new Set(), sedda = new Set();
    const lagg = u => {
      try {
        const url = new URL(u, cloudOrigin + '/');
        if (url.origin === cloudOrigin && /\.(js|css)$/i.test(url.pathname)) ko.add(url.pathname + url.search);
      } catch { /* inte en adress */ }
    };
    for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) lagg(m[1]);
    let filer = 0;
    for (let varv = 0; varv < 4; varv++) {
      const nya = [...ko].filter(k => !sedda.has(k));
      if (!nya.length) break;
      nya.forEach(k => sedda.add(k));
      let i = 0;
      await Promise.all(Array.from({ length: 12 }, async () => {
        while (i < nya.length) {
          const url = new URL(nya[i++], cloudOrigin);
          try {
            const r = await hamtaStatisk(url.pathname, url.search);
            filer++;
            if (url.pathname.endsWith('.js')) {
              for (const m of r.body.toString('utf8').matchAll(/['"`]([\w\-./]+\.(?:js|css)\?v=[\w\-.]+)['"`]/g)) lagg(m[1]);
            }
          } catch { /* hamtas vid anropet i stallet */ }
        }
      }));
    }
    return { filer };
  }

  const server = http.createServer(async (req, res) => {
    try {
      const parsed = new URL(req.url, `http://127.0.0.1:${port}`);
      const p = parsed.pathname;
      res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Cross-Origin-Resource-Policy', 'same-origin'); res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      // DEN LOKALA STRÖMMEN besvaras FÖRE ursprungskontrollen nedan: förfrågan kommer från
      // vyralive.app, och Chromium skickar först en OPTIONS (Private Network Access) som annars
      // hade nekats med 403 eller vidarebefordrats till molnet. Svaret måste säga uttryckligen att
      // en publik sida får nå 127.0.0.1.
      if (p === '/api/lokal/handelser') {
        if (req.method === 'OPTIONS') {
          if (!lokalOriginTillaten(req.headers.origin)) return sendJson(res, { ok: false, error: 'Origin nekad' }, 403);
          res.writeHead(204, { ...corsHuvuden(req), 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Allow-Headers': 'last-event-id, cache-control',
            'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Max-Age': '600', 'Cross-Origin-Resource-Policy': 'cross-origin' });
          return res.end();
        }
        if (req.method === 'GET') return await lokalStrom(req, res, parsed);
        return sendJson(res, { ok: false, error: 'Method not allowed' }, 405);
      }
      // Studion frågar om länken från den egna datorn finns. En äldre app svarar 404 (molnet), och då visas internetlänken.
      if (p === '/api/lokal/obs-lank' && req.method === 'GET') return sendJson(res, { ok: !!obsLank, bas: obsLank ? `http://127.0.0.1:${options.obsLankPort}` : '' });
      if (p.startsWith('/api/') && req.method !== 'GET' && !allowedOrigin(req)) return sendJson(res, { ok: false, error: 'Origin nekad' }, 403);
      if (p.startsWith('/api/') && !rateAllowed(req)) return sendJson(res, { ok: false, error: 'För många anrop' }, 429);

      if (p === '/api/status') {
        if (connection.connected && connection.state !== 'paused' && connection.heartbeat && Date.now() - connection.heartbeat > TYST_MS) {
          connection.connected = false; connection.state = 'stale'; connection.updated = Date.now();
        }
        return sendJson(res, { ok: true, server: 'VYRA Live Server', connection: molnStatus() || connection, lastEventId: events.length ? events[events.length - 1].id : 0 });
      }
      // GAVOKATALOGEN (GET). Ren lasning ur en redan oppen anslutning: inga sidoeffekter, inget
      // som skrivs, inga rattigheter utover den anslutning appen redan har. 503 nar TikTok-delen
      // saknas ar samma svar som /api/connect ger — webblaget har ingen anslutning att fraga.
      if (p === '/api/gifts' && req.method === 'GET') {
        if (!liveConnector || typeof liveConnector.hamtaGavor !== 'function') {
          return sendJson(res, { ok: false, error: 'Gavokatalogen finns endast i VYRA Desktop' }, 503);
        }
        return sendJson(res, await liveConnector.hamtaGavor());
      }
      if (p === '/api/connect' && req.method === 'POST') {
        const d = JSON.parse((await readBody(req)) || '{}');
        if (!liveConnector) return sendJson(res, { ok: false, error: 'TikTok LIVE-anslutningen finns endast i VYRA Desktop' }, 503);
        sjalvAv = false; byttVid = 0;
        try {
          await liveConnector.connect(d.username);
          return sendJson(res, { ok: true, connection, message: 'TikTok LIVE är anslutet' });
        } catch (error) {
          return sendJson(res, { ok: false, error: error.message }, 409);
        }
      }
      if (p === '/api/disconnect' && req.method === 'POST') {
        const d = JSON.parse((await readBody(req)) || '{}');
        // Tiden räknas från frånkopplingen. Under egen anslutning kommer inget från servern, så den gamla tiden var
        // äldre än MOLN_LEVER_MS och nästa puls glömde valet: appen kopplade upp sig igen efter några sekunder.
        if (!d.retryInMs) { sjalvAv = true; byttVid = 0; molnTikTok = Date.now(); }
        if (liveConnector) await liveConnector.disconnect(d.reason || 'Frånkopplad av användaren');
        connection.connected = false;
        connection.state = d.retryInMs ? 'reconnecting' : 'disconnected';
        connection.reconnectAttempt = Number(d.reconnectAttempt || 0); connection.retryInMs = Number(d.retryInMs || 0); connection.reason = String(d.reason || '');
        connection.updated = Date.now();
        return sendJson(res, { ok: true, connection });
      }
      if (p === '/api/heartbeat' && req.method === 'POST') {
        const d = JSON.parse((await readBody(req)) || '{}');
        connection.connected = true; connection.state = 'live'; connection.heartbeat = Date.now(); connection.updated = connection.heartbeat;
        connection.username = String(d.username || connection.username); connection.roomId = String(d.roomId || connection.roomId); connection.reconnectAttempt = Number(d.reconnectAttempt || 0);
        return sendJson(res, { ok: true, connection });
      }
      if (p === '/api/events' && req.method === 'GET') {
        const after = Number(parsed.searchParams.get('after') || 0) || 0;
        return sendJson(res, { ok: true, events: events.filter(e => e.id > after) });
      }
      if (p === '/api/events' && req.method === 'POST') {
        const result = ingestEvent(JSON.parse((await readBody(req, 65536)) || '{}'));
        return sendJson(res, result, result.ok ? 200 : 400);
      }
      // ---- FORARVALET, DELAT MELLAN STUDIO OCH OVERLAY (SS15, forts. 2026-08-20) --------------
      //
      // UPPMATT mot OBS 32.2.1: en browser source har sin EGEN localStorage-rymd (samma origin,
      // varde satt i Chrome, OBS hittade det inte — docs/live-verifiering.md punkt 5). SS15:s
      // forarval ar en localStorage-nyckel som delas mellan FLIKAR via storage-event, och OBS ar
      // ingen flik. Studion och overlayn ser darfor aldrig varandras nyckel och bada kan tro att
      // de ar forare: tittaren betalar tva ganger och ser effekten tva ganger.
      //
      // Den har servern ser BADA — de talar redan med 127.0.0.1 — och blir domare nar appen kor.
      // localStorage ar kvar som reserv for den som kor webben utan appen; klienten valjer.
      //
      // REGLERNA AR IDENTISKA MED vyra-masterval.js, annars vore det tva sanningar i systemet.
      if (p === '/api/automation/master' && (req.method === 'POST' || req.method === 'DELETE')) {
        const d = JSON.parse((await readBody(req, 8192)) || '{}');
        const nyckel = text(d.nyckel, 80), tabId = text(d.tabId, 120);
        if (!nyckel || !tabId) return sendJson(res, { ok: false, error: 'nyckel och tabId kravs' }, 400);
        if (req.method === 'DELETE') {
          // Bara innehavaren far lamna platsen. Annars kan vem som helst peta foraren genom att
          // gissa nyckeln — och ett avsked ar ett anspraks motsats, inte en oppen dorr.
          const m = forarplatser.get(nyckel);
          if (m && m.tabId === tabId) forarplatser.delete(nyckel);
          return sendJson(res, { ok: true, master: (forarplatser.get(nyckel) || {}).tabId || null });
        }
        const niva = Number(d.niva) === 1 ? 1 : 2;
        // __nuForProv finns bara for att kunna aldra en plats i prov utan att sova 6 sekunder.
        const nu = Number(d.__nuForProv) || Date.now();
        const m = forarplatser.get(nyckel);
        const farsk = !!m && Date.now() - Number(m.at || 0) < FORAR_TTL;
        const farTaOver = !farsk || m.tabId === tabId || (niva === 1 && Number(m.niva || 2) > 1);
        if (farTaOver) forarplatser.set(nyckel, { tabId, niva, at: nu });
        const nuvarande = forarplatser.get(nyckel) || {};
        return sendJson(res, { ok: true, master: nuvarande.tabId || null,
          niva: nuvarande.niva || null, jagArMaster: nuvarande.tabId === tabId });
      }

      // CHATTBOTEN. Finns bara i appen: på hemsidan svarar molnet 404, och rutan i Studion säger då det.
      if (p === '/api/chattbot' || p.startsWith('/api/chattbot/')) {
        if (!chattbot) return sendJson(res, { ok: false, error: 'Chattboten finns endast i VYRA Desktop' }, 503);
        if (req.method === 'GET' && p === '/api/chattbot') return sendJson(res, { ok: true, ...chattbot.status() });
        if (req.method !== 'POST') return sendJson(res, { ok: false, error: 'Method not allowed' }, 405);
        if (p === '/api/chattbot') return sendJson(res, { ok: true, ...chattbot.stall(JSON.parse((await readBody(req, 8192)) || '{}')) });
        // Inloggningen tar så lång tid som kunden behöver. Svaret väntar inte; rutan läser statusen.
        if (p === '/api/chattbot/logga-in') { chattbot.loggaIn().catch(() => {}); return sendJson(res, { ok: true, ...chattbot.status() }); }
        if (p === '/api/chattbot/logga-ut') return sendJson(res, { ok: true, ...(await chattbot.loggaUt()) });
        return sendJson(res, { ok: false, error: 'Hittades inte' }, 404);
      }
      // BATTLE-FÖNSTRET. Att fråga är också att säga "jag är öppen": slutar sidan fråga stängs lyssnarna.
      if (p === '/api/battle') {
        if (!battle) return sendJson(res, { ok: false, error: 'Battle-fönstret finns endast i VYRA Desktop' }, 503);
        if (req.method !== 'GET') return sendJson(res, { ok: false, error: 'Method not allowed' }, 405);
        // ?finns=1: knappen i LIVE-kontroll frågar bara om appen har fönstret, utan att starta något.
        if (parsed.searchParams.get('finns')) return sendJson(res, { ok: true, battle: true });
        // ?dimma=1: Studion har en Matchpoäng som ska visa poängen under dimma.
        if (parsed.searchParams.get('dimma')) { battle.behovs(); return sendJson(res, { ok: true, battle: true }); }
        const s = molnStatus() || connection;
        return sendJson(res, { ok: true, battle: true, live: !!s.connected, ...battle.status() });
      }
      if (p === '/api/obs/status' && req.method === 'GET') {
        if (!obsService) return sendJson(res, { ok: false, error: 'OBS-anslutningen finns endast i VYRA Desktop' }, 503);
        return sendJson(res, { ok: true, ...obsService.getStatus() });
      }
      if (p === '/api/obs/connect' && req.method === 'POST') {
        if (!obsService) return sendJson(res, { ok: false, error: 'OBS-anslutningen finns endast i VYRA Desktop' }, 503);
        const d = JSON.parse((await readBody(req)) || '{}');
        const ip = text(d.ip, 100) || '127.0.0.1', port = number(d.port, 1, 65535) || 4455, password = text(d.password, 200);
        try { await obsService.connect(ip, port, password); return sendJson(res, { ok: true, ...obsService.getStatus() }); }
        catch (error) { return sendJson(res, { ok: false, error: error.message }, 409); }
      }
      if (p === '/api/obs/disconnect' && req.method === 'POST') {
        if (obsService) obsService.disconnect();
        return sendJson(res, { ok: true });
      }
      if (p === '/api/obs/scene' && req.method === 'POST') {
        if (!obsService) return sendJson(res, { ok: false, error: 'OBS-anslutningen finns endast i VYRA Desktop' }, 503);
        const d = JSON.parse((await readBody(req)) || '{}');
        try { await obsService.setScene(text(d.sceneName, 200)); return sendJson(res, { ok: true }); }
        catch (error) { return sendJson(res, { ok: false, error: error.message }, 409); }
      }
      if (p === '/api/obs/source' && req.method === 'POST') {
        if (!obsService) return sendJson(res, { ok: false, error: 'OBS-anslutningen finns endast i VYRA Desktop' }, 503);
        const d = JSON.parse((await readBody(req)) || '{}');
        try { await obsService.setSourceEnabled(text(d.sceneName, 200) || null, text(d.sourceName, 200), !!d.enabled); return sendJson(res, { ok: true }); }
        catch (error) { return sendJson(res, { ok: false, error: error.message }, 409); }
      }
      // TTS Chat's cloud-voice synthesis lives on the real cloud server (server/tts.js), not here —
      // unlike /api/obs/* above, there's nothing Electron-specific about it. But it's a POST, and
      // every unmatched POST/PUT/DELETE gets rejected at the `req.method !== 'GET'` guard below
      // before it would ever reach the generic GET-only static-content proxy further down, so it
      // needs its own explicit forward (cookie + CSRF header included) to actually reach the cloud.
      if (/^\/api\/workspaces\/[^/]+\/tts\/synthesize$/.test(p) && req.method === 'POST') {
        if (!cloudOrigin) return sendJson(res, { ok: false, error: 'TTS Chat kräver en internetanslutning' }, 503);
        const raw = await readBody(req, 4096);
        try {
          const upstream = await fetch(cloudOrigin + p, {
            method: 'POST',
            // MOLNETS SESSION, INTE SIDANS KAKA (2026-11-19). Den lokala Studion ligger på 127.0.0.1 och
            // har ingen kaka alls; sessionen finns bara i huvudprocessen. Med req.headers.cookie
            // svarade molnet 401 på varje röst, och TTS Chat föll tillbaka på datorns egen röst eller
            // tystnad. Samma källa som den allmänna vidarebefordran längre ner.
            headers: { 'content-type': 'application/json', cookie: cloudSession() || '', 'x-vyra-csrf': req.headers['x-vyra-csrf'] || '' },
            body: raw, redirect: 'follow', signal: AbortSignal.timeout(15000)
          });
          const body = Buffer.from(await upstream.arrayBuffer());
          res.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store', 'Content-Length': body.length });
          return res.end(body);
        } catch {
          return sendJson(res, { ok: false, error: 'Kunde inte nå TTS-tjänsten' }, 502);
        }
      }
      if (p === '/api/state' && req.method === 'GET') {
        const backupFile = stateFile;
        if (fs.existsSync(backupFile)) {
          const body = fs.readFileSync(backupFile);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length });
          return res.end(body);
        }
        return sendJson(res, { ok: false, error: 'Ingen backup sparad an' }, 404);
      }
      if (p === '/api/state' && req.method === 'POST') {
        const raw = await readBody(req, 5 * 1024 * 1024);
        // Tom kropp skrev tidigare ingenting men svarade anda ok:true — den enda vagen dar servern
        // pastod att layouten var sparad utan att den var det.
        if (!raw) return sendJson(res, { ok: false, error: 'Tom kropp — ingenting sparades' }, 400);
        JSON.parse(raw); writeAtomic(stateFile, raw);
        return sendJson(res, { ok: true });
      }
      if (p === '/api/state/versions' && req.method === 'GET') {
        const versions = versionFiles().map(file => { const stat = fs.statSync(path.join(backupDir, file)); return { id: file.slice(6, -5), createdAt: stat.mtimeMs, size: stat.size }; });
        return sendJson(res, { ok: true, versions });
      }
      if (p === '/api/state/version' && req.method === 'GET') {
        const id = String(parsed.searchParams.get('id') || ''); if (!/^\d+$/.test(id)) return sendJson(res, { ok: false, error: 'Ogiltig version' }, 400);
        const file = path.join(backupDir, `state-${id}.json`); if (!fs.existsSync(file)) return sendJson(res, { ok: false, error: 'Version saknas' }, 404);
        const body = fs.readFileSync(file); res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length }); return res.end(body);
      }
      if (p === '/api/state/version' && req.method === 'POST') {
        const raw = await readBody(req, 5 * 1024 * 1024); const parsedState = JSON.parse(raw || '{}'); if (!Array.isArray(parsedState.widgets)) return sendJson(res, { ok: false, error: 'Ogiltig VYRA-state' }, 400);
        fs.mkdirSync(backupDir, { recursive: true }); const id = String(Date.now()); writeAtomic(path.join(backupDir, `state-${id}.json`), raw);
        versionFiles().slice(20).forEach(file => fs.unlinkSync(path.join(backupDir, file))); return sendJson(res, { ok: true, id });
      }

      // Allt under /api/ som INTE ar en av enhetsrutterna ovan hor till molnet. Den lokala Studion
      // kor samma auth-, moln- och betalningskod som webben, sa utan den har vidarebefordran fick
      // varje POST 405 fran catch-allen nedan — inklusive inloggningen, vilket ar exakt vad
      // anvandaren sag. GET-anrop foll i stallet till den statiska proxyn, som hamtade dem utan
      // kaka och darfor alltid fick 401.
      //
      // Enhetsrutterna ar redan besvarade ovan och kan inte na hit: /api/status ar TikTok-
      // anslutningen i DEN HAR processen och far aldrig ga till molnet.
      // HÄNDELSESTRÖMMAR SLÄPPS IGENOM SOM STRÖMMAR (2026-11-19). Vidarebefordran nedan väntar in
      // hela svaret och bryter efter 15 s — en ström som aldrig tar slut blev därför alltid 502.
      // Målwidgetarna (goal-client.js) öppnar /overlays/<id>/events/stream och fick aldrig en enda
      // ram i appens Studio. Samma session, samma adressbygge; bara kroppen skickas bit för bit,
      // och uppkopplingen mot molnet stängs när sidan stänger sin.
      if (cloudOrigin && req.method === 'GET' && /\/events\/stream$/.test(p)) {
        const avbryt = new AbortController();
        res.on('close', () => avbryt.abort());
        try {
          const upstream = await fetch(cloudOrigin + p + (parsed.search || ''), {
            headers: { accept: 'text/event-stream', cookie: cloudSession() || '',
              ...(req.headers['last-event-id'] ? { 'last-event-id': String(req.headers['last-event-id']) } : {}) },
            signal: avbryt.signal
          });
          if (!upstream.ok || !upstream.body) {
            const body = Buffer.from(await upstream.arrayBuffer());
            res.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store', 'Content-Length': body.length });
            return res.end(body);
          }
          res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' });
          for await (const bit of upstream.body) {
            if (!res.write(bit)) await new Promise(klar => res.once('drain', klar));
          }
          return res.end();
        } catch {
          if (!res.headersSent) return sendJson(res, { ok: false, error: 'Kunde inte nå VYRA-molnet' }, 502);
          return res.end();
        }
      }
      if (p.startsWith('/api/') && cloudOrigin) {
        const raw = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req, 5 * 1024 * 1024);
        try {
          // URL:en byggs av cloudOrigin + path, sa kakan kan inte folja med nagon annanstans.
          const upstream = await fetch(cloudOrigin + p + (parsed.search || ''), {
            method: req.method,
            headers: {
              'content-type': req.headers['content-type'] || 'application/json',
              accept: req.headers.accept || 'application/json',
              cookie: cloudSession() || '',
              'x-vyra-csrf': req.headers['x-vyra-csrf'] || ''
            },
            body: raw, redirect: 'follow', signal: AbortSignal.timeout(15000)
          });
          const body = Buffer.from(await upstream.arrayBuffer());
          res.writeHead(upstream.status, {
            'Content-Type': upstream.headers.get('content-type') || 'application/json',
            'Cache-Control': 'no-store', 'Content-Length': body.length
          });
          return res.end(body);
        } catch {
          return sendJson(res, { ok: false, error: 'Kunde inte nå VYRA-molnet' }, 502);
        }
      }

      if (req.method !== 'GET') {
        return sendJson(res, { ok: false, error: 'Method not allowed' }, 405);
      }

      function serveLocalFile() {
        let rel = decodeURIComponent(p).replace(/^\/+/, '');
        if (!rel) rel = 'index.html';
        const rootResolved = path.resolve(root);
        const filePath = path.resolve(path.join(rootResolved, rel));
        if (!filePath.toLowerCase().startsWith(rootResolved.toLowerCase()) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          return sendJson(res, { ok: false, error: 'Hittades inte' }, 404);
        }
        const body = fs.readFileSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const type = TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Length': body.length });
        res.end(body);
      }

      if (!cloudOrigin) return serveLocalFile();
      try {
        const { type, body } = await hamtaStatisk(p, parsed.search || '');
        // En versionerad fil far ligga i Chromiums cache: main.js tommer den vid varje start, och en
        // deploy byter ?v=. Allt annat fortsatter med no-store.
        res.writeHead(200, {
          'Content-Type': type,
          'Cache-Control': versionerad(p, parsed.search) ? 'public, max-age=31536000, immutable' : 'no-store',
          'Content-Length': body.length
        });
        res.end(body);
      } catch {
        serveLocalFile();
      }
    } catch (err) {
      try { sendJson(res, { ok: false, error: err.message }, err.statusCode || (err instanceof SyntaxError ? 400 : 500)); } catch { /* response already sent */ }
    }
  });

  server.on('close', () => { clearInterval(molnTimer); clearInterval(battleTimer); battle?.stang(); if (molnAvbryt) molnAvbryt.abort(); });
  // server.close() väntar på öppna anslutningar, och en ström tar aldrig slut av sig själv.
  const urClose = server.close.bind(server);
  server.close = cb => { if (obsLank) { try { obsLank.close() } catch (_) {} obsLank = null; } for (const res of lokalaLyssnare) { try { res.end() } catch (_) {} } lokalaLyssnare.clear(); return urClose(cb); };

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.forvarm = forvarm;
    // Kommer det TikTok-händelser just nu? Samma gräns som /api/status: 15 s utan livstecken är inte live.
    server.arLive = () => (connection.connected && !(connection.heartbeat && Date.now() - connection.heartbeat > TYST_MS)) || !!molnStatus()?.connected;
    server.listen(port, '127.0.0.1', async () => {
      // Upptagen port får aldrig stoppa appen: då visar Studion internetlänken som förut.
      if (options.obsLankPort && cloudOrigin) {
        try { obsLank = await startaObsLank({ port: options.obsLankPort, cloudOrigin, dataDir, hamtaStatisk, versionerad, appPort: port, log: options.log }); }
        catch (error) { options.log?.('obs-länken från datorn startade inte:', error.message); }
      }
      resolve(server);
    });
  });
}

module.exports = { startLocalServer };
