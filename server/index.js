/*! VYRA — Copyright © 2026 VYRA. Alla rättigheter förbehållna / All rights reserved.
 * Proprietär kod, inte öppen källkod — se LICENSE. Proprietary code, not open source — see LICENSE.
 * Kopiering, återskapande eller AI-träning på koden, även med hjälp av AI-verktyg, är inte tillåten utan skriftligt tillstånd.
 * Copying, recreating or training AI models on this code, including with AI tools, is not permitted without written permission. */
'use strict';
if(process.env.NODE_ENV==='production')require('./production-config').validateProductionEnv();
const http=require('http'),crypto=require('crypto'),{URL}=require('url'),{pool,tx}=require('./db'),S=require('./security');
const {decideTikTokCapacity}=require('./capacity-gate');
const TikTokVerifiering=require('./tiktok-verifiering');
const {createTikTokProfil}=require('./tiktok-profil');const TikTokProfil=createTikTokProfil();
const {knytVerifieratHandtag}=require('./tiktok-handtagslas');
const Vault=require('./token-vault');
const {EventBus,ALLOWED:ALLOWED_EVENT_TYPES,cleanEvent}=require('./event-bus'),{RateLimiter}=require('./rate-limit');
const ObsMatning=require('./obs-matning');
const {Metrics,CircuitBreaker,routeName,startRuntimeMonitor,webhookAlert,capacitySnapshot,startCapacityMonitor}=require('./observability');const GoalRuntime=require('./goal-runtime'),GoalSse=require('./goal-sse'),{createEventIngest}=require('./goal-ingest'),{createViewerLevels}=require('./viewer-levels'),{createStreamStats}=require('./stream-stats'),{createStatsReader}=require('./stats-read'),{createProfilbilder}=require('./profilbilder'),PointsRuntime=require('./points-runtime'),KampanjGavor=require('./kampanj-gavor');
const {MediaStorage,validateMedia,safeEqualHex}=require('./media-storage');
const Billing=require('./billing');
const Anvandarsiffror=require('./anvandarsiffror');
const Kundhjalp=require('./kundhjalp');
const Notifications=require('./notifications');
// Vart interna mejl om nya supportärenden går, och högst så många per kund och timme (ärendet sparas ändå).
const SUPPORT_INBOX=/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(String(process.env.SUPPORT_INBOX||''))?process.env.SUPPORT_INBOX:'support@vyralive.app',SUPPORTMEJL_TAK=5;
const AuthFlow=require('./auth-flow');
const MFA=require('./mfa');
const {describe:describeDevice}=require('./session-device');
const LoginProtection=require('./login-protection');
const {streamExport}=require('./account-data');
const {release:desktopRelease,slapperForbi:desktopSlapperForbi,premiumKravs:desktopPremiumKravs}=require('./desktop-release');
const Support=require('./support');const Exklusiva=require('./exklusiva');
const TTS=require('./tts');
// Låtönskningarnas YouTube-sökning. Nyckeln (YOUTUBE_API_KEY) läses bara här, på servern.
const Musik=require('./musik').createMusik();
// Stream Deck-molnvägen: parkopplingskoder och enhetstoken. Utan VYRA Desktop postar pluginet hit.
const Streamdeck=require('./streamdeck').createStreamdeck({pool}),{KOMMANDON:STREAMDECK_KOMMANDON}=require('./streamdeck');
const STREAMDECK_RATE_LIMIT=Number(process.env.STREAMDECK_RATE_LIMIT||10);
const PORT=Number(process.env.PORT||8080),ORIGIN=process.env.APP_ORIGIN||`http://127.0.0.1:${PORT}`,SESSION_SECONDS=Number(process.env.SESSION_DAYS||14)*86400;
// "HÅLL MIG INLOGGAD" (2026-10-21). Utan rutan: exakt som förut — SESSION_SECONDS, fast utgång.
// Med rutan: REMEMBER_SECONDS, och utgången rullar fram varje gång studion öppnas (/api/auth/me).
// Kakans Max-Age och sessionsradens expires_at räknas ALLTID ur samma tal, så ingen av dem kan
// leva längre än den andra. Valet ligger på raden (sessions.remember) och bärs så genom MFA-steget.
const REMEMBER_SECONDS=Number(process.env.REMEMBER_DAYS||30)*86400,sessionSeconds=remember=>remember?REMEMBER_SECONDS:SESSION_SECONDS;
const SSE_HEARTBEAT_MS=30000;
// Mest så här många byte får vänta på en mottagare som inte läser (se openEventStream).
const SSE_MAX_BUFFERT=Number(process.env.SSE_MAX_BUFFERT)||1048576;
// TIKTOK-VERIFIERING. Nycklarna kommer bara ur miljön — aldrig ur repot, aldrig ur en frontendfil.
// Saknas de svarar rutten 503 i stället för att bygga en URL som TikTok ändå avvisar.
const TIKTOK_CLIENT_KEY=process.env.TIKTOK_CLIENT_KEY||'',TIKTOK_CLIENT_SECRET=process.env.TIKTOK_CLIENT_SECRET||'';
// Harleds med URL, inte med strangkonkatenering. APP_ORIGIN valideras bara som https-adress
// (production-config.js:28) — ett avslutande snedstreck slipper igenom och hade gett
// "https://vyralive.app//api/auth/callback/tiktok". TikTok jamfor redirect_uri TECKEN FOR TECKEN
// mot det som star registrerat i appen, sa ett extra snedstreck avvisar hela varvet innan
// anvandaren hinner se nagot — och felet syns bara hos TikTok, aldrig i var egen logg.
const TIKTOK_REDIRECT=new URL('/api/auth/callback/tiktok',ORIGIN).toString();
// Fritextvägen in i tiktok_connections finns kvar tills flaggan sätts. Den stängs med ett handgrepp
// i Railway när verifieringen är bevisad i drift — utan omdeploy, och utan att låsa ute en enda
// kund i mellantiden. Se docs/tiktok-verifiering.md.
const TIKTOK_VERIFIERING_KRAVS=process.env.VYRA_TIKTOK_VERIFIERING_KRAVS==='1';
const TIKTOK_VARV_SEKUNDER=600;
// Per-IP request budget, one minute at a time. The defaults are what production has always used and
// what it keeps; they are named here because a test suite that drives one hundred real requests
// through one socket is otherwise indistinguishable from an attack, and would be throttled halfway
// through for reasons that have nothing to do with what it is proving.
const AUTH_RATE_LIMIT=Number(process.env.AUTH_RATE_LIMIT||10),API_RATE_LIMIT=Number(process.env.API_RATE_LIMIT||120);
// Verifieringsmejl per KONTO och timme. Fem räcker vida för en människa som väntar på ett mejl, och
// hindrar att ett konto används för att skicka post i någon annans namn. Taket är avsiktligt större
// än antalet länkar som får leva samtidigt (LEVANDE_TAK i auth-flow.js) — de mäter olika saker:
// det här begränsar UTSKICKEN, det andra hur många av dem som fortfarande går att klicka på.
const VERIFIERINGSMEJL_TAK=Number(process.env.VERIFIERINGSMEJL_TAK||5),VERIFIERINGSMEJL_FONSTER=3600;
const eventBus=new EventBus(process.env.REDIS_URL||'redis://127.0.0.1:6379'),rateLimiter=new RateLimiter(eventBus);
const metrics=new Metrics(),dbBreaker=new CircuitBreaker(),redisBreaker=new CircuitBreaker();
const mediaStorage=new MediaStorage(),objectBreaker=new CircuitBreaker({threshold:3,cooldownMs:30000});
const DUMMY_PASSWORD_HASH=S.hashPassword(S.token(24));
let lastTikTokEventAt=null;
// Pure — no I/O, no module-level state read directly — so it's unit-testable without a real
// Postgres/Redis. The /api/health route below does the actual pool.query/eventBus.ping checks
// and hands the plain booleans in here; this function only decides ok-vs-degraded and shapes
// the response body.
function buildHealthStatus({postgresUp,redisUp,sseConnections,lastTikTokEventAt,now=Date.now()}){
  const ok=postgresUp&&redisUp;
  return{
    status:ok?'ok':'degraded',
    timestamp:new Date(now).toISOString(),
    services:{
      postgres:postgresUp,
      redis:redisUp,
      sse:sseConnections,
      tiktokBridge:{lastEventSecondsAgo:lastTikTokEventAt==null?null:Math.floor((now-lastTikTokEventAt)/1000)}
    }
  };
}
// Pure — builds the exact same event shape eventBus.publish()/cleanEvent() expect, so a test
// event goes through the identical Redis Stream + Pub/Sub path a real TikTok event does (the
// route below just calls eventBus.publish(workspaceId, buildTestEvent(...)) — no separate code
// path, no separate SSE plumbing). Unit-testable without a real Redis/session.
function buildTestEvent(rawType,overrides={},now=Date.now()){
  const type=ALLOWED_EVENT_TYPES.has(rawType)?rawType:'gift';
  const event={
    id:`test-${crypto.randomUUID()}`,
    type,
    userId:S.safeText(overrides.userId,160)||'test-user',
    username:S.safeText(overrides.username,120)||(type==='gift'?'TestGifter':'TestUser'),
    profileUrl:S.safeText(overrides.profileUrl,1200)||'assets/images/test-profile.svg',
    count:Math.max(1,Math.min(1e6,Number(overrides.count)||1)),
    value:Math.max(0,Math.min(1e9,Number(overrides.value)||(type==='gift'?1:0))),
    at:now
  };
  if(type==='gift'){
    event.giftId=S.safeText(overrides.giftId,160)||'test-gift-rose';
    event.giftName=S.safeText(overrides.giftName,160)||'Rose';
    event.giftImage=S.safeText(overrides.giftImage,1200)||'assets/gifts/events/0001_Rose.png';
  }
  return event;
}
// 'likes' ingår eftersom bryggan skickar LIKE-events med type 'likes' (bridge.js) — event-bussens
// TYPE_ALIASES normaliserar till 'like' vid publish, men valideringen här körs före aliaseringen.
// 'glove' tillkom 2026-08-14: multiplikatorfonstret i en battle, ur LINK_MIC_BATTLE_TASK. Det ar
// en rumshandelse precis som viewer och battle — fonstret galler matchen, inte en person, sa det
// kommer utan username och far inte krava ett.
// 'superfan' tillkom 2026-10-12 (#361 fynd 2): super fan-entrén ur BARRAGE. Den bar en PERSON och
// kraver darfor username, precis som 'guardian'.
const TIKTOK_INGEST_TYPES=new Set(['gift','streakstart','like','likes','chat','follow','share','member','subscribe','viewer','battle','glove','guardian','superfan','subscriberemote','fanlevelup','battle_mvp','envelope','chatcommand','matchscore']),TIKTOK_ROOM_TYPES=new Set(['viewer','battle','glove','matchscore'])
// KISTAN FÅR KOMMA UTAN AVSÄNDARE (uppmätt 2026-10-11, sändningen jrofficialswe): TikToks
// envelopeInfo bar inget sendUserName, bryggan skickade username '' och molnet svarade 400 på
// alla tio kistorna — de nådde aldrig overlayn. En kista identifieras av kistaId; avsändarnamnet
// är dekoration. Inte i TIKTOK_ROOM_TYPES, för kistan bär en person när namnet finns och ska
// behandlas som en personhändelse i allt annat (nivåminne, statistik).
const TIKTOK_UTAN_AVSANDARE=new Set(['envelope']);;
const TIKTOK_INGEST_RATE_LIMIT=100,TIKTOK_INGEST_RATE_WINDOW_SECONDS=1;
// HÖGVOLYMTYPER I EGNA HINKAR (uppmätt 2026-10-16, sändningen jrofficialswe). Alla typer delade
// 100/sekund: bryggan räknade member=4075 och likes=3423 under sändningen, molnet svarade 429 på
// 1741 events och bryggan kastade dem — likes stod på 0 och en Guardian-entré nådde aldrig
// overlayn. Inträden och tittarantal fyller nu sin egen hink, likes sin, och gåvor, Guardian,
// följare m.fl. behåller sina 100/sekund som massinträden inte längre kan tränga ut.
const TIKTOK_INGEST_HINKAR={member:['rum',200],viewer:['rum',200],like:['like',300],likes:['like',300]};
const ingestHink=type=>TIKTOK_INGEST_HINKAR[String(type||'').toLowerCase()]||null;
// CHATTKOMMANDON I EGEN HINK (2026-09-27, #365). Rader som börjar med "!" (bryggans typ
// `chatcommand`, som cleanEvent gör till `chat`) behövs i molnet för låtönskningar och chattbotens
// kommandon. De räknas i en EGEN hink med eget tak, så en kommandostorm aldrig kan äta den budget
// gåvorna lever på. Vanlig chatt släpps fortfarande inte fram — den delar gåvornas hink.
const TIKTOK_KOMMANDO_RATE_LIMIT=10;
// VANLIG CHATT I EGEN HINK (2026-10-22, #365 väg ett fullföljd). Uppmätt i sändningen samma kväll:
// bryggan tog emot chatten (räknaren chat=904 och steg) men vitlistan släppte den aldrig till molnet,
// så TTS Chat, chattboten och chatt-triggade Actions var tysta för alla utan VYRA Desktop. Chatten
// räknas nu i en egen hink med eget tak och kan därför aldrig äta gåvornas budget. #365 mätte toppen
// till 16 chattrader/s; 30/s ger marginal, och det som går över avvisas utan att röra gåvorna.
const TIKTOK_CHATT_RATE_LIMIT=30;
// The current backend (msedge-tts) is free, so this isn't a billing guard today — it's here so a
// runaway TTS Chat spam burst (or a client-side bug) can't hammer the upstream service unbounded,
// and so it's already in place if a paid provider is ever swapped in behind server/tts.js later.
const TTS_SYNTH_RATE_LIMIT=20,TTS_SYNTH_RATE_WINDOW_SECONDS=30;
// Varje YouTube-sökning kostar 100 av 10 000 kvotenheter per dygn. Taket skyddar kvoten mot en
// chattstorm av !önska; samma låt två gånger kostar inget (server/musik.js cachar svaren).
const MUSIK_RATE_LIMIT=30,MUSIK_RATE_WINDOW_SECONDS=60;
// Profiluppslag (@anvandarnamn -> namn+avatar) hamtar TikToks publika sida. Taket per klient-IP
// skyddar mot att nagon spammar uppslag och far VYRA:s server-IP blockat av TikTok. Samma profil
// tva ganger kostar inget (server/tiktok-profil.js cachar 10 min).
const TIKTOK_PROFILE_RATE_LIMIT=Number(process.env.TIKTOK_PROFILE_RATE_LIMIT||20),TIKTOK_PROFILE_RATE_WINDOW_SECONDS=60;
// Pure — validates the ingest payload's shape before it ever reaches eventBus.publish/cleanEvent,
// so a request from a leaked/misused ingest token (or a bug in the bridge) gets a specific,
// route-scoped 400 instead of falling through to cleanEvent()'s generic "Ogiltigt live-event".
// No I/O — unit-testable directly, same convention as buildHealthStatus/buildTestEvent above.
function validateTikTokIngestPayload(payload){
  const type=String(payload?.type||'').toLowerCase();
  if(!TIKTOK_INGEST_TYPES.has(type))throw Object.assign(new Error(`Ogiltig event-typ — måste vara en av: ${[...TIKTOK_INGEST_TYPES].join(', ')}`),{status:400});
  // Room-level events (viewer count, battle score) describe the room, not a person, so the bridge
  // sends them without a username — requiring one there rejected every single one with a 400.
  if(TIKTOK_ROOM_TYPES.has(type))return;
  if(TIKTOK_UTAN_AVSANDARE.has(type)&&(payload?.username==null||typeof payload.username==='string'))return;
  if(typeof payload?.username!=='string'||!payload.username.trim())throw Object.assign(new Error('Fältet "username" saknas eller är inte en sträng'),{status:400});
}
// Rate limit first (cheapest check, sheds load before touching Redis Streams/Pub-Sub or even
// validating the payload — a flood of garbage requests must not bypass the cap by being invalid),
// then validate, then publish. Thrown errors carry .status and propagate to the server's shared
// catch block below, which already turns any {status,message} error into a typed JSON response —
// no separate error handling needed here.
// Postgres, then the raw event, then the goal frames — the order and the failure semantics live in
// goal-ingest.js with every dependency injected, so they are provable without a database or a Redis.
// cleanEvent goes in from here: normalising once is what makes the id Postgres claims and the id
// Redis dedupes on the same string.
// Nivaminnet far poolens query direkt, inte poolen: viewer-levels.js kor ett enda uttalande och ska
// inte kunna halla en klient eller oppna en transaktion.
const viewerLevels=createViewerLevels({query:(sql,params)=>pool.query(sql,params)});
// Stromningshistoriken bakom "All time" pa framsidan. Samma form som nivaminnet: den far poolens
// query, inte poolen, och svaljer sina egna fel — en analysskrivning far aldrig kunna stoppa ett
// event fran att na overlayet.
// Givarnas profilbilder sparas som egna kopior: TikToks länkar slutar gälla efter några dagar.
const profilbilder=createProfilbilder({query:(sql,params)=>pool.query(sql,params)},{log:(...a)=>console.warn('[vyra]',...a)});
const streamStats=createStreamStats({query:(sql,params)=>pool.query(sql,params)},{log:(...a)=>console.warn('[vyra]',...a),profilbilder});
const statsReader=createStatsReader({query:(sql,params)=>pool.query(sql,params)},{log:(...a)=>console.warn('[vyra]',...a)});
// Klockslag per händelsetyp, till admins felsökning (kundhjalp.js). Aldrig await:ad, sväljer sina fel.
const puls=Kundhjalp.skapaPuls(()=>eventBus.connect());
const ingestEvent=createEventIngest({pool,eventBus,goalRuntime:GoalRuntime,goalSse:GoalSse,cleanEvent,viewerLevels,pointsRuntime:PointsRuntime,kampanjGavor:KampanjGavor});
// GÅVOSTREAKENS FÖRSTA FRAME (2026-10-26). `streakstart` är ett rent visningsbesked: alerten ska synas
// vid första tappet i stället för när TikTok skickar repeatEnd. Det går därför RAKT till overlayn —
// förbi goal-ingest.js (nivåer, mål, poäng i Postgres) och förbi statistiken nedan, som bara slutframens
// `gift` får röra. Annars räknades streaken två gånger. Egen hink: en streakstorm kan aldrig äta den
// budget de riktiga gåvorna lever på.
const TIKTOK_STREAK_RATE_LIMIT=100;
// MATCHENS POÄNG (2026-12-23, tiktok-bridge/matchpuls.js): en gång i sekunden under en match. Den går rakt
// till overlayn som ett eget meddelandeslag och sparas aldrig, varken i strömmen, i mål eller i statistik:
// nästa tal ersätter det förra, och i historiken hade den trängt undan gåvorna. Egen hink av samma skäl.
const TIKTOK_MATCHPOANG_RATE_LIMIT=10;
async function ingestTikTokEvent(workspaceId,payload){
  if(String(payload?.type||'').toLowerCase()==='streakstart'){
    if(await rateLimiter.exceeded(`tiktok-ingest-streak:${workspaceId}`,TIKTOK_STREAK_RATE_LIMIT,TIKTOK_INGEST_RATE_WINDOW_SECONDS))
      throw Object.assign(new Error(`För många gåvostreaks för denna workspace (max ${TIKTOK_STREAK_RATE_LIMIT}/sekund)`),{status:429});
    validateTikTokIngestPayload(payload);
    // serverAt: samma mätpunkt som goal-ingest.js sätter på de räknade eventen (latency-probe.js).
    const raw=await eventBus.publish(workspaceId,{...payload,serverAt:Date.now()});
    if(!raw.duplicate)lastTikTokEventAt=Date.now();
    return raw;
  }
  if(String(payload?.type||'').toLowerCase()==='matchscore'){
    if(await rateLimiter.exceeded(`tiktok-ingest-matchpoang:${workspaceId}`,TIKTOK_MATCHPOANG_RATE_LIMIT,TIKTOK_INGEST_RATE_WINDOW_SECONDS))
      throw Object.assign(new Error(`För många matchpoäng för denna workspace (max ${TIKTOK_MATCHPOANG_RATE_LIMIT}/sekund)`),{status:429});
    validateTikTokIngestPayload(payload);
    if(!await GoalSse.publishMatchpoang(eventBus,workspaceId,payload))throw Object.assign(new Error('Ogiltig matchpoäng'),{status:400});
    lastTikTokEventAt=Date.now();
    return{duplicate:false};
  }
  if(String(payload?.type||'').toLowerCase()==='chatcommand'){
    if(await rateLimiter.exceeded(`tiktok-ingest-kommando:${workspaceId}`,TIKTOK_KOMMANDO_RATE_LIMIT,TIKTOK_INGEST_RATE_WINDOW_SECONDS))
      throw Object.assign(new Error(`För många chattkommandon för denna workspace (max ${TIKTOK_KOMMANDO_RATE_LIMIT}/sekund)`),{status:429});
  }else if(String(payload?.type||'').toLowerCase()==='chat'){
    if(await rateLimiter.exceeded(`tiktok-ingest-chatt:${workspaceId}`,TIKTOK_CHATT_RATE_LIMIT,TIKTOK_INGEST_RATE_WINDOW_SECONDS))
      throw Object.assign(new Error(`För många chattrader för denna workspace (max ${TIKTOK_CHATT_RATE_LIMIT}/sekund)`),{status:429});
  }else if(ingestHink(payload?.type)){
    const[hink,gräns]=ingestHink(payload.type);
    if(await rateLimiter.exceeded(`tiktok-ingest-${hink}:${workspaceId}`,gräns,TIKTOK_INGEST_RATE_WINDOW_SECONDS))
      throw Object.assign(new Error(`För många TikTok-events av typen ${hink} för denna workspace (max ${gräns}/sekund)`),{status:429});
  }else if(await rateLimiter.exceeded(`tiktok-ingest:${workspaceId}`,TIKTOK_INGEST_RATE_LIMIT,TIKTOK_INGEST_RATE_WINDOW_SECONDS))
    throw Object.assign(new Error(`För många TikTok-events för denna workspace (max ${TIKTOK_INGEST_RATE_LIMIT}/sekund)`),{status:429});
  validateTikTokIngestPayload(payload);
  const{raw}=await ingestEvent(workspaceId,payload);
  // Unchanged rule, unchanged place: the counters follow the RAW event, not the goal path, and the
  // route still gets exactly the publish result it has always sent back.
  if(!raw.duplicate){metrics.event(raw.event.type);lastTikTokEventAt=Date.now();puls.handelse(workspaceId,raw.event.type)}
  // Historiken bakom "All time" pa framsidan. Skrivs BARA nar eventet inte ar en dubblett:
  // dubbelrakning i en summa gar inte att upptacka i efterhand, till skillnad fran ett
  // ogonblicksvarde som nasta korrekta event skriver over.
  //
  // Inte await:at, och stream-stats svaljer sina egna fel. Statistiken ar ett sidoresultat — tappas
  // en rad blir det en lucka i historiken, men ett kastat fel hade hindrat eventet fran att na
  // overlayet, och da slutar sandningen fungera for att en analysskrivning strulade. .catch() ar
  // andå kvar: en avvisad promise utan hanterare faller hela processen i Node.
  if(!raw.duplicate)streamStats.record(workspaceId,raw.event).catch(()=>{});
  // GAVOIDENTITETENS LARLAGE (docs/gavoidentitet-inlarning.md). Exakt samma monster och samma skal
  // som raden ovan: inte await:at, sväljer sina egna fel, bara pa !duplicate, och anda .catch() —
  // en avvisad promise utan hanterare faller hela processen i Node. En fangstskrivning far aldrig
  // hindra eventet fran att na overlayet.
  //
  // !duplicate bar dubbel vikt har: en replay av samma event far inte vara "nasta gava".
  if(!raw.duplicate)Gavoidentitet.fangaFranEvent(pool,workspaceId,raw.event).catch(()=>{});
  // HEART ME GOAL — unika personer som skickar gavan Heart Me (docs/heart-me-goal-design.md).
  // Tredje anropet i samma monster, av samma skal. Modulen ar avsiktligt EGEN och inte en metrik i
  // contributionsFor(): den generella "varje gava raknas"-vagen skulle annars lata varje Rose oka
  // Heart Me Goal. Bara den har raden okar unique_gift_senders, och bara nar engangsliggaren
  // (session_id, widget_id, avsandarnyckel) faktiskt skapade en ny rad.
  // GAVOKATALOGEN fylls passivt av varje gava som passerar. Samma monster och samma skal som
  // raderna ovan: inte await:at, svaljer sina egna fel, bara pa !duplicate.
  //
  // Det har ar den kalla som tacker det TikToks egen lista INTE kan ge: exklusiva gavor finns bara
  // i sitt eget rum, och listan svarar is_full_gift_data:false. Unionen over alla anslutna rum blir
  // darfor storre an vad nagot enskilt konto ser.
  if(!raw.duplicate)Gavokatalog.noteraFranEvent(pool,raw.event).catch(()=>{});
  if(!raw.duplicate)HeartMeGoal.applyOchPublicera(pool,workspaceId,raw.event,{publicera:rad=>GoalSse.publish(eventBus,workspaceId,{...rad,at:raw.event.at})}).catch(()=>{});
  return raw;
}
function send(res,status,data,headers={}){const body=Buffer.from(JSON.stringify(data));res.writeHead(status,{'content-type':'application/json; charset=utf-8','content-length':body.length,'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'",...headers});res.end(body)}
function body(req,max=1024*1024){if(req._vyraBody)return req._vyraBody;return req._vyraBody=new Promise((resolve,reject)=>{let size=0,chunks=[];req.on('data',c=>{size+=c.length;if(size>max)return reject(Object.assign(new Error('Payload för stor'),{status:413}));chunks.push(c)});req.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks)||'{}'))}catch{reject(Object.assign(new Error('Ogiltig JSON'),{status:400}))}});req.on('error',reject)})}
function rawBody(req,max=1024*1024){return new Promise((resolve,reject)=>{let size=0,chunks=[];req.on('data',c=>{size+=c.length;if(size>max)return reject(Object.assign(new Error('Payload för stor'),{status:413}));chunks.push(c)});req.on('end',()=>resolve(Buffer.concat(chunks)));req.on('error',reject)})}
function sameOrigin(req){const origin=req.headers.origin;return !origin||origin===ORIGIN}
async function session(req,{csrf=false}={}){const raw=S.parseCookies(req.headers.cookie).vyra_session;if(!raw)return null;const q=await pool.query('SELECT s.*,u.email,u.display_name,u.disabled_at,u.email_verified_at,u.mfa_secret_enc,u.mfa_enabled_at,u.mfa_recovery_hashes,u.deletion_requested_at,u.is_platform_admin,u.kundnummer FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',[S.digest(raw)]);const row=q.rows[0];if(!row||row.disabled_at)return null;if(csrf&&S.digest(req.headers['x-vyra-csrf']||'')!==row.csrf_hash)return null;return row}
// Sandningsidentiteten. Modulen ager hela sessionsbeslutet; rutterna har ar tunna skal.
const {skapaStreamSessions}=require('./stream-sessions');const Gavoidentitet=require('./gavoidentitet');const Seedningskontrakt=require('./seedningskontrakt');const Regelnycklar=require('./regelnycklar');const HeartMeGoal=require('./heart-me-goal');const Gavokatalog=require('./gavokatalog');const {startaGavobevakning,lasBild:lasGavobild}=require('./gavobevakare');const {startStreamWorker}=require('./stream-worker');
const StreamSessions=skapaStreamSessions({pool});
// MASKIN-AUTH VID HTTP-FORTROENDEGRANSEN. Husets enda ingestkontroll, extraherad ur den gamla
// ingest-rutten sa den har EN agare: minst 32 tecken i expected (en osatt env-variabel oppnar
// inget), langdkontroll fore timingSafeEqual (kravet for konstant tid), och ett felmeddelande
// utan siffror, langd eller token. Domanfunktionerna ser aldrig ravarden - de ar rena.
// BRYGGANS INGEST RÄKNAS INTE MOT IP-GRÄNSEN (uppmätt 2026-10-16). API_RATE_LIMIT är 120 per
// minut och IP — ett skydd för webbens besökare. Molnbryggan skickar ALLA konton från en IP, så i
// skarp sändning släpptes ~2 events/sekund igenom och resten fick 429 innan ingest ens nåddes;
// stresstest mot staging: exakt 120 av 1500 likes, allt annat 429. En POST till
// /api/events/tiktok/:ws med giltig maskintoken har egna gränser per workspace och typ
// (ingestTikTokEvent). Utan giltig token räknas anropet mot IP-gränsen precis som förut.
const bryggansIngest=(req,p)=>req.method==='POST'&&/^\/api\/events\/tiktok\/[0-9a-f-]+$/i.test(p)&&maskinAuth(req);
function maskinAuth(req){
  const expected=String(process.env.TIKTOK_INGEST_TOKEN||''),
        supplied=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  return expected.length>=32&&supplied.length===expected.length
    &&crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(expected));
}

async function membership(userId,workspaceId,roles){const q=await pool.query('SELECT role FROM workspace_members WHERE user_id=$1 AND workspace_id=$2',[userId,workspaceId]);return q.rows[0]&&roles.includes(q.rows[0].role)}
const franWebblasare=req=>!!req.headers['sec-fetch-site'];
async function overlayAccess(raw){if(!raw||raw.length<32)return null;const q=await pool.query("SELECT t.id token_id,t.overlay_id,o.workspace_id,o.name,o.state,o.version,o.updated_at FROM overlay_access_tokens t JOIN overlays o ON o.id=t.overlay_id WHERE t.token_hash=$1 AND t.revoked_at IS NULL AND (t.expires_at IS NULL OR t.expires_at>now())",[S.digest(raw)]);if(!q.rows[0])return null;pool.query('UPDATE overlay_access_tokens SET last_used_at=now() WHERE id=$1',[q.rows[0].token_id]).catch(()=>{});return q.rows[0]}
// overlayId scopes the goal frames on this connection and nothing else: raw TikTok events stay
// workspace-wide, exactly as before. An OBS link names one overlay and passes it; the Studio
// stream is workspace-level and passes nothing, which means no frames at all — deny by default,
// because a frame carries a widget id and a value that belong to one overlay's link.
let openHeartbeats=0;
async function openEventStream(req,res,u,workspaceId,accessToken=null,overlayId=null){
  accessToken=accessToken||u.pathname.match(/^\/api\/overlay-access\/([^/]+)\/events\/stream$/)?.[1]||null;
  res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-cache, no-transform','connection':'keep-alive','x-accel-buffering':'no'});
  // writeHead alone does not put the header block on the socket — Node holds it until the first
  // chunk. On a quiet stream that is up to one heartbeat, 30 seconds, during which the client has an
  // open connection it cannot tell is open, and any proxy in between sees a request with no response
  // yet. Flushing costs nothing and makes "connected" mean connected.
  res.flushHeaders();
  // The only thing that writes to this response. GoalSse.sseChunk() decides what a message becomes,
  // so the overlay rule is applied BEFORE any bytes exist — on the replay path below as well as the
  // live one — and null means silence rather than an error the client could probe.
  // EN MOTTAGARE SOM SLUTAT LÄSA FÅR INTE KÖA I SERVERNS MINNE (2026-11-19). res.write() tar emot
  // hur mycket som helst: när en OBS-källa fryser eller en dator går i vila fylls TCP-fönstret,
  // och varje händelse därefter läggs i Nodes skrivbuffert för just den anslutningen — utan tak.
  // Uppmätt lokalt: servern dog av "JavaScript heap out of memory" vid 4 GB, med minnet i
  // _http_outgoing.write. En frusen mottagare tog alltså ner strömmen för alla. Över taket stängs
  // anslutningen; EventSource kopplar upp igen med Last-Event-ID och får det missade via replay.
  const write=item=>{const chunk=GoalSse.sseChunk(item,overlayId);if(!chunk||res.destroyed)return;
    if(res.writableLength>SSE_MAX_BUFFERT){console.log(JSON.stringify({level:'warn',event:'event_stream_closed',reason:'slow-client',buffered:res.writableLength,at:new Date().toISOString()}));res.destroy();return}
    res.write(chunk)};
  // Only replay when the client actually sent a Last-Event-ID (a genuine reconnect) — a brand
  // new connection has nothing to resume from, so it goes straight to the live stream instead of
  // being handed the workspace's entire event history. eventBus.replay() independently treats a
  // malformed id the same way (returns []), so this is defense in depth, not the only guard.
  const lastEventId=req.headers['last-event-id']||u.searchParams.get('lastEventId')||null;
  if(lastEventId)for(const item of await eventBus.replay(workspaceId,lastEventId))write(item);
  // Replay always finishes before this subscription starts, so replayed events are never
  // interleaved with live ones — replay first, then live, exactly in that order.
  const unsubscribe=await eventBus.subscribe(workspaceId,write);
  // openHeartbeats räknas här och ingen annanstans. Provet som vaktar att en stängd anslutning
  // inte lämnar något efter sig räknade tidigare varje Timeout i processen, och pg-poolens
  // tomgångstimers är också Timeouts: öppnar man två strömmar samtidigt kan poolen växa med en
  // klient som lever kvar, och provet rapporterade det som en läckt hjärtslagstimer. Den här
  // räknaren mäter det påståendet handlar om.
  // Hjärtslaget kontrollerar redan att token lever. Planen måste kontrolleras HÄR också: en
  // ström som öppnades dagen före förfallodagen hade annars fortsatt i evighet, eftersom
  // grinden ovan bara körs när uppkopplingen görs. Kostnaden är en cachad läsning var 30:e s.
  const heartbeat=setInterval(async()=>{
    if(accessToken){
      const kvar=await overlayAccess(accessToken);
      if(!kvar){res.end();return}
      if(await Billing.overlayPlan(pool,kvar.workspace_id)!=='premium'){
        console.log(JSON.stringify({level:'info',event:'overlay_stream_closed',reason:'plan',workspaceId:kvar.workspace_id,at:new Date().toISOString()}));
        res.end();return;
      }
    }
    res.write(': heartbeat\n\n')
  },SSE_HEARTBEAT_MS);
  openHeartbeats+=1;
  let stangd=false;
  req.once('close',()=>{if(stangd)return;stangd=true;openHeartbeats-=1;clearInterval(heartbeat);unsubscribe().catch(()=>{})});
}
async function createSession(c,user,req,mfaVerified=true,remember=false){remember=remember===true;const raw=S.token(),csrf=S.token(),expires=new Date(Date.now()+sessionSeconds(remember)*1000),q=await c.query('INSERT INTO sessions(user_id,token_hash,csrf_hash,expires_at,ip_hash,user_agent,mfa_verified_at,remember) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',[user.id,S.digest(raw),S.digest(csrf),expires,S.digest(S.klientadress(req)),S.safeText(req.headers['user-agent'],300),mfaVerified?new Date():null,remember]);return{id:q.rows[0].id,raw,csrf,expires,remember}}
// SELECT 1 alone reported postgres:true through an outage where nobody could log in: reads worked
// and the writes were the thing failing. A read-only probe cannot see that, so health looked green
// while the product was down. This writes inside a transaction and rolls it back, so it exercises
// the write path (and its WAL/disk requirements) without leaving a row behind.
async function probeWrite(){
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    // UPDATE of a real, permanent row rather than a temp table: temp tables are unlogged, so that
    // version would have passed on a disk-full or read-only replica — exactly the failure this is
    // here to catch. The transaction is always rolled back, so health_probe keeps its single row
    // forever and no health check ever grows the database.
    // FOR UPDATE first: taking a real row lock already fails on a read-only transaction or a hot
    // standby, before any write is attempted.
    const before=await client.query('SELECT checked_at FROM health_probe WHERE id=1 FOR UPDATE');
    if(before.rowCount!==1){await client.query('ROLLBACK');return{ok:false,reason:'probe-row-missing'}}
    // clock_timestamp(), not now(): now() is the transaction's start time and would be identical on
    // a retry, so the probe could not prove the value actually moved. clock_timestamp() advances,
    // and comparing before/after turns this from "an UPDATE was issued" into "a new value was
    // really written" — which is the whole point of a full-disk test.
    const after=await client.query('UPDATE health_probe SET checked_at=clock_timestamp() WHERE id=1 RETURNING checked_at');
    const changed=after.rowCount===1&&String(after.rows[0].checked_at)!==String(before.rows[0].checked_at);
    await client.query('ROLLBACK');
    return changed?{ok:true}:{ok:false,reason:'probe-write-had-no-effect'};
  }catch(error){
    try{await client.query('ROLLBACK')}catch{}
    // 42P01 = undefined_table. That is not a read-only database, it is this build deployed before
    // `npm run migrate` created health_probe — a deploy-order problem with a completely different
    // fix, and readiness returning a bare 503 for both would send you hunting the wrong one.
    return{ok:false,reason:error?.code==='42P01'?'probe-table-missing-run-migrate':'postgres-read-only',code:error?.code};
  }finally{client.release()}
}
async function notifyLogin(c,email,sessionId,userAgent){const device=describeDevice(userAgent).label;await c.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'new_login',$2,$3) ON CONFLICT(dedupe_key) DO NOTHING",[email,{device},`new_login:${sessionId}`])}
// Same split as the successful-login path: the brute-force counter is the part that must land, the
// audit row and the warning mail are bookkeeping. Keeping them in one transaction meant a broken
// audit_log turned a mistyped password into "Internt serverfel" instead of "Fel e-post eller
// lösenord" — the caller cannot tell those apart, so a routine typo looked like a dead site.
async function recordFailedLogin(user,req,requestId){if(!user)return null;
  const counted=await tx(async c=>{const q=await c.query('SELECT failed_login_count FROM users WHERE id=$1 FOR UPDATE',[user.id]),failures=Number(q.rows[0]?.failed_login_count||0)+1,lockedUntil=LoginProtection.lockUntil(failures);await c.query('UPDATE users SET failed_login_count=$1,locked_until=$2 WHERE id=$3',[failures,lockedUntil,user.id]);return{failures,lockedUntil}});
  try{await tx(async c=>{await c.query("INSERT INTO audit_log(actor_user_id,action,target_type,target_id,metadata) VALUES($1,'login_failed','user',$1::text,$2)",[user.id,{device:describeDevice(req.headers['user-agent']).label,locked:!!counted.lockedUntil}]);if(counted.failures>=5)await c.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'suspicious_login',$2,$3) ON CONFLICT(dedupe_key) DO NOTHING",[user.email,{device:describeDevice(req.headers['user-agent']).label},`suspicious_login:${user.id}:${LoginProtection.hourBucket()}`])})}catch(bookkeepingError){console.error(JSON.stringify({level:'error',event:'failed_login_bookkeeping_failed',requestId,userId:user.id,message:bookkeepingError.message,code:bookkeepingError.code,at:new Date().toISOString()}))}
  return counted}
async function checkMfaCode(c,user,code){if(user.mfa_secret_enc&&MFA.verify(MFA.openSecret(user.mfa_secret_enc),code))return'totp';const hash=MFA.hashRecovery(code),hashes=Array.isArray(user.mfa_recovery_hashes)?user.mfa_recovery_hashes:[];if(!hashes.includes(hash))return null;await c.query('UPDATE users SET mfa_recovery_hashes=$1 WHERE id=$2',[JSON.stringify(hashes.filter(v=>v!==hash)),user.user_id||user.id]);return'recovery'}
async function cleanupPendingMedia(){try{const q=await pool.query("UPDATE media_assets SET status='deleted',deleted_at=now() WHERE id IN (SELECT id FROM media_assets WHERE status='pending' AND created_at<now()-interval '1 hour' LIMIT 25) RETURNING object_key");await Promise.allSettled(q.rows.map(row=>mediaStorage.remove(row.object_key)));if(q.rowCount)console.log(JSON.stringify({level:'info',event:'media_cleanup',count:q.rowCount,at:new Date().toISOString()}))}catch(error){console.error(JSON.stringify({level:'error',event:'media_cleanup_failed',message:error.message,at:new Date().toISOString()}))}}
async function cleanupAuthData(){try{const sessions=await pool.query("DELETE FROM sessions WHERE expires_at<now() OR (mfa_verified_at IS NULL AND created_at<now()-interval '30 minutes')"),tokens=await pool.query("DELETE FROM auth_tokens WHERE expires_at<now()-interval '7 days' OR consumed_at<now()-interval '7 days'"),audit=await pool.query("DELETE FROM audit_log WHERE created_at<now()-interval '180 days'");if(sessions.rowCount||tokens.rowCount||audit.rowCount)console.log(JSON.stringify({level:'info',event:'auth_cleanup',sessions:sessions.rowCount,tokens:tokens.rowCount,audit:audit.rowCount,at:new Date().toISOString()}))}catch(error){console.error(JSON.stringify({level:'error',event:'auth_cleanup_failed',message:error.message,at:new Date().toISOString()}))}}
async function deleteDueAccounts(){try{const q=await pool.query("SELECT id,email FROM users WHERE deletion_requested_at<=now()-interval '7 days' ORDER BY deletion_requested_at LIMIT 10");for(const user of q.rows){const media=await pool.query('SELECT m.object_key FROM media_assets m JOIN workspaces w ON w.id=m.workspace_id WHERE w.owner_user_id=$1',[user.id]);await Promise.all(media.rows.map(row=>mediaStorage.remove(row.object_key)));await tx(async c=>{await c.query('DELETE FROM notification_outbox WHERE recipient=$1',[user.email]);await c.query('DELETE FROM audit_log WHERE actor_user_id=$1',[user.id]);await c.query('DELETE FROM users WHERE id=$1',[user.id])});console.log(JSON.stringify({level:'info',event:'account_deleted',userId:S.digest(user.id).slice(0,12),at:new Date().toISOString()}))}}catch(error){console.error(JSON.stringify({level:'error',event:'account_deletion_failed',message:error.message,at:new Date().toISOString()}))}}
const server=http.createServer(async(req,res)=>{const started=Date.now(),requestId=crypto.randomUUID();res.setHeader('x-request-id',requestId);res.on('finish',()=>{const rawPath=String(req.url).split('?')[0],safePath=rawPath.replace(/(\/api\/overlay-access\/)[^/]+/,'$1[redacted]');console.log(JSON.stringify({level:'info',event:'http_request',requestId,method:req.method,path:safePath,status:res.statusCode,durationMs:Date.now()-started,at:new Date().toISOString()}))});try{const u=new URL(req.url,ORIGIN),p=u.pathname;if(p==='/api/musik/status'&&req.method==='GET')return send(res,200,{ok:true,...await Musik.status()});if(p==='/api/tiktok-profile'&&req.method==='GET'){if(await rateLimiter.exceeded('tiktok-profile:'+S.klientadress(req),TIKTOK_PROFILE_RATE_LIMIT,TIKTOK_PROFILE_RATE_WINDOW_SECONDS))return send(res,429,{ok:false,error:'För många profilsökningar just nu — vänta en stund'});try{return send(res,200,{ok:true,...await TikTokProfil.hamta(u.searchParams.get('username'))})}catch(error){return send(res,error.status||500,{ok:false,error:error.status?error.message:'Kunde inte hämta profilen'})}}if(p==='/health/live'&&req.method==='GET')return send(res,200,{ok:true,status:'live'});// /api/health/ready is an alias for /health/ready. The platform health check is configured by hand
// in a dashboard, and pointing it at a path that 404s marks the service unhealthy — an outage caused
// by the config rather than the code. Both spellings answer so either is safe to configure.
  if((p==='/health/ready'||p==='/api/health/ready')&&req.method==='GET'){try{await pool.query('SELECT 1');
    // Readiness has to fail on a database that reads but cannot write: that is precisely the state
    // the login outage ran in, and a read-only probe reported ready throughout it.
    const write=await probeWrite();
    if(!write.ok)return send(res,503,{ok:false,status:'not-ready',reason:write.reason,code:write.code});
    if(process.env.REDIS_REQUIRED==='true')await eventBus.ping();return send(res,200,{ok:true,status:'ready'})}catch{return send(res,503,{ok:false,status:'not-ready'})}}if(p==='/api/health'&&req.method==='GET'){const[postgresUp,redisUp]=await Promise.all([pool.query('SELECT 1').then(()=>true).catch(()=>false),eventBus.ping().then(()=>true).catch(()=>false)]),payload=buildHealthStatus({postgresUp,redisUp,sseConnections:metrics.sse,lastTikTokEventAt});return send(res,payload.status==='ok'?200:503,payload)}if(p==='/api/auth/config'&&req.method==='GET')return send(res,200,{ok:true,authRequired:true});if(p==='/api/downloads/windows'&&req.method==='GET'){const release=desktopRelease();if(u.searchParams.get('meta')==='1')return send(res,200,{ok:true,...release,url:undefined});if(desktopSlapperForbi(req.headers)){res.writeHead(302,{location:release.url,'cache-control':'no-store','content-security-policy':"default-src 'none'",'referrer-policy':'no-referrer'});return res.end()}const dls=await session(req);if(!dls)return send(res,401,{ok:false,error:'Logga in och aktivera VYRA Premium för att ladda ner VYRA Desktop',loginRequired:true});if(!dls.email_verified_at)return send(res,403,{ok:false,error:'Verifiera din e-post innan du laddar ner VYRA Desktop',emailVerificationRequired:true});if(desktopPremiumKravs(dls)){const dlw=await pool.query('SELECT w.id FROM workspace_members m JOIN workspaces w ON w.id=m.workspace_id WHERE m.user_id=$1 ORDER BY w.created_at LIMIT 1',[dls.user_id]),dlWorkspaceId=dlw.rows[0]?.id,dlEnt=dlWorkspaceId?await Billing.entitlement(pool,dlWorkspaceId):{plan:'free'};if(dlEnt.plan!=='premium')return send(res,402,{ok:false,error:'Premium (3 dagar gratis) krävs för att ladda ner VYRA Desktop',entitlementRequired:true});}res.writeHead(302,{location:release.url,'cache-control':'no-store','content-security-policy':"default-src 'none'",'referrer-policy':'no-referrer'});return res.end()}if(p==='/api/public/status'&&req.method==='GET'){const q=await pool.query("SELECT id,title,status,impact,message,started_at,resolved_at,updated_at FROM platform_incidents WHERE resolved_at IS NULL OR resolved_at>now()-interval '7 days' ORDER BY started_at DESC LIMIT 20"),active=q.rows.filter(row=>!row.resolved_at),overall=active.some(row=>row.impact==='critical')?'major_outage':active.length?'degraded':'operational';return send(res,200,{ok:true,overall,checkedAt:new Date(),incidents:q.rows})}if(!p.startsWith('/api/'))return send(res,404,{ok:false,error:'Hittades inte'});// Everything under an OBS link. The trailing part is matched loosely on purpose: a token-scoped
// path must be answered here — 405 for a write, 404 for a subpath that does not exist — and never
// fall through to the session gate, where it would come back as "Inte inloggad" and read as if the
// link were the wrong kind of thing. The method is refused before any of it is looked at: a link is
// read-only, whatever it names.
// SÄNDNINGSLÄNKEN GÅR BARA GENOM VYRA-APPEN (David 2026-12-29: "vi lägger inte någon länk där så att de
  // kan använda den till TikTok Studio"). Appen hämtar layouten och strömmen åt OBS och LIVE Studio
  // (electron-app/obs-lank.js). Öppnas länken direkt mot vyralive.app är det en webbläsare som frågar, och
  // webbläsare skriver alltid Sec-Fetch-Site, som en sida inte kan ta bort. Appen skriver den aldrig.
  // Sidan själv byts ut i Caddyfile mot obs-via-appen.html, som går över till appen på samma dator.
  const publicAccess=p.match(/^\/api\/overlay-access\/([^/]+)(?:\/(.*))?$/);if(publicAccess){if(franWebblasare(req))return send(res,403,{ok:false,error:'Länken fungerar bara när VYRA-appen är igång på samma dator',appKravs:true});const access=await overlayAccess(publicAccess[1]);if(!access)return send(res,401,{ok:false,error:'Overlay-länken är ogiltig eller har gått ut'});if(req.method!=='GET'&&!(req.method==='POST'&&publicAccess[2]==='matning'))return send(res,405,{ok:false,error:'Metoden stöds inte'});
  // OBS-LÄNKEN KRÄVER ETT AKTIVT ABONNEMANG. Token kontrollerade bara att den fanns, inte var
  // återkallad och inte utgången — ingen plankontroll fanns någonstans i den här grenen, och inte
  // heller i strömmen eller i bryggan som matar den. Uppmätt 2026-09-10: en kund som sa upp och
  // lät perioden löpa ut behöll sin overlay i sändningen, med livedata, för alltid. Studion låste
  // sig korrekt och nedladdningen stoppades korrekt — det enda som fortsatte var det som faktiskt
  // syns för tittarna.
  //
  // 402 och inte 401: länken ÄR giltig, det är abonnemanget som tagit slut. Skillnaden syns i
  // loggen, så att en utgången kund inte ser ut som en trasig länk.
  if(await Billing.overlayPlan(pool,access.workspace_id)!=='premium'){
    console.log(JSON.stringify({level:'info',event:'overlay_access_denied',reason:'plan',workspaceId:access.workspace_id,overlayId:access.overlay_id,at:new Date().toISOString()}));
    return send(res,402,{ok:false,error:'Overlay-länken kräver ett aktivt VYRA Premium',entitlementRequired:true});
  }
  const rest=publicAccess[2]||'';
    // OBS-KALLANS MATNING (2026-11-19): en kort rad om hur sidan i OBS mar, till Studions "Problem i
    // sandningen". Inte en livehandelse — se server/obs-matning.js. Arbetsytan kommer ur lankens egen
    // nyckel, aldrig ur anropet. Hogst 20 rader i minuten per arbetsyta; kroppen hogst 4 kB.
    if(rest==='matning'&&req.method==='POST'){
      if(await rateLimiter.exceeded(`obs-matning:${access.workspace_id}`,20,60))return send(res,429,{ok:false,error:'För många mätrader'});
      const rad=ObsMatning.ren(await body(req,4096));
      if(!rad)return send(res,400,{ok:false,error:'Ogiltig mätrad'});
      await ObsMatning.spara(await eventBus.connect(),access.workspace_id,rad);
      return send(res,202,{ok:true});
    }
    if(rest==='events/stream'){await openEventStream(req,res,u,access.workspace_id,null,access.overlay_id);return}
    // The token's own overlay_id, never an id from the caller: a query string, a body or a header
    // naming another overlay has nothing to attach to, because none of them is read here.
    if(rest==='goals'){const out=await GoalRuntime.listGoals(pool,access.overlay_id);if(out.missing)return send(res,404,{ok:false,error:'Overlay saknas'});return send(res,200,{ok:true,goals:out.goals})}
    // Samma mönster som 'goals' ovan: workspace_id kommer alltid från TOKEN:s egen rad, aldrig
    // från query/body/header — en overlay-länk kan bara läsa sin egen arbetsytas topplista.
    // Låtönskningar: OBS-overlayn söker på YouTube genom sin egen länk. Arbetsytan kommer från TOKEN.
    if(rest==='musik/youtube'){if(await rateLimiter.exceeded(`musik-youtube:${access.workspace_id}`,MUSIK_RATE_LIMIT,MUSIK_RATE_WINDOW_SECONDS))return send(res,429,{ok:false,error:'För många låtönskningar just nu — vänta en stund'});try{return send(res,200,{ok:true,lat:await Musik.sokYoutube(u.searchParams.get('q'))})}catch(error){return send(res,error.status||500,{ok:false,error:error.message})}}
    if(rest==='points'){const limit=Math.min(50,Math.max(1,Number(u.searchParams.get('limit'))||10));const top=await PointsRuntime.readTop(pool,access.workspace_id,{limit});return send(res,200,{ok:true,points:top})}
    // Top Like / Top Coins are genuinely separate rankings, not the blended points engine: David's
    // explicit requirement ("den ska inte blanda") is that these read gifter_totals' raw, unweighted
    // likes/diamonds and never touch points_settings or points_ledger. Same token-scoping and limit
    // clamp as 'points' above; readTopRaw shapes rows into the identical {workspaceId, viewerId,
    // displayName, avatarUrl, points, level} object so the widget can stay metric-agnostic — level is
    // always null here, there is no level concept for a raw count.
    if(rest==='top-likes'){const limit=Math.min(50,Math.max(1,Number(u.searchParams.get('limit'))||10));const top=await PointsRuntime.readTopRaw(pool,access.workspace_id,'likes',{limit});return send(res,200,{ok:true,points:top})}
    if(rest==='top-coins'){const limit=Math.min(50,Math.max(1,Number(u.searchParams.get('limit'))||10));const top=await PointsRuntime.readTopRaw(pool,access.workspace_id,'coins',{limit});return send(res,200,{ok:true,points:top})}
    // UPPSTARTSLUCKAN. Bootstrapsvaret ar den enda konfigurationskallan klienten hamtar fran vid
    // start OCH vid varje ateranslutning — darfor bar det sessionssnapshotet ocksa, i stallet for
    // en andra rutt med en andra sanning.
    //
    // FLAGGMEDVETET, TRE LAGEN: faltet SAKNAS = funktionen ar av (svaret ar byteidentiskt med
    // dagens och fragan kors aldrig); `null` = pa men ingen LIVE, auktoritativt; ett objekt = den
    // sandningen pagar. En dormant klient kan darmed skilja "av" fran "pa men tyst" — och den som
    // far null vet att det ar ett SVAR, inte en avsaknad.
    if(!rest){const svar={ok:true,overlay:{id:access.overlay_id,name:access.name,state:access.state,version:access.version,updated_at:access.updated_at}};
      // GÅVOR PER SÄNDNING (kampanj-gavor.js) följer SAMMA flagga: utan sändningsidentitet finns ingen
      // sändning att räkna mot, och svaret ska vara byteidentiskt med förut. Fältet saknas också om
      // läsningen faller: en källa utan totaler räknar som förut, och layouten får aldrig stoppas av
      // en sidofråga.
      if(process.env.VYRA_SANDNINGSIDENTITET==='1'){svar.session=await StreamSessions.aktivSession({workspaceId:access.workspace_id});try{svar.giftCounts=(await KampanjGavor.readCounts(pool,access.workspace_id)).counts}catch(e){}}
      return send(res,200,svar)}
    return send(res,404,{ok:false,error:'Hittades inte'})}if(!sameOrigin(req))return send(res,403,{ok:false,error:'Origin nekad'});const sensitiveAuth=/^\/api\/auth\/(?:login|register|password\/request|password\/reset|email\/verify|mfa\/challenge)$/.test(p),rateKey=`${S.klientadress(req)||'unknown'}:${sensitiveAuth?'auth':'api'}`;if(!bryggansIngest(req,p)&&await rateLimiter.exceeded(rateKey,sensitiveAuth?AUTH_RATE_LIMIT:API_RATE_LIMIT))return send(res,429,{ok:false,error:'För många försök'});
  // SANDNINGSIDENTITETENS MASKINRUTTER. Ordning i varje hanterare: auth -> flagga ->
  // forbjudna falt -> formvalidering -> domanfunktion. Auth FORE flaggan: en oautentiserad
  // anropare far inte ens veta om funktionen ar paslagen.
  //
  // INGEN bakatkompatibilitet: bridgeRunId (kanoniskt uuid, crypto.randomUUID i den framtida
  // bryggan) kravs pa alla tre, seq (safe integer >= 1) pa start och end. seq 0 avvisas:
  // max_seq borjar pa 0, och ett seq=0 hade blivit en idempotent no-op - forsta beskedet hade
  // forsvunnit tyst. Aldre bryggor anvander den gamla vagen tills nya bryggversionen ar utrullad.
  //
  // FORBJUDNA FALT ger 400, inte tyst ignorering: en brygga som skickar sessionId eller reason
  // ar felkonfigurerad eller gammal, och det ska synas - inte doljas.
  //
  // Svaren ar MINIMALA: inga workspaces, inga sessions-id, inga generationer. Bryggan behover
  // bara accepterat/foraldrat/upprepat.
  if((p==='/api/live-runs'||p==='/api/live-sessions'||p==='/api/live-sessions/end')&&req.method==='POST'){
    if(!maskinAuth(req))return send(res,401,{ok:false,error:'Ogiltig ingest-token'});
    if(process.env.VYRA_SANDNINGSIDENTITET!=='1')return send(res,503,{ok:false,error:'Sändningsidentiteten är inte aktiverad'});
    const d=await body(req)||{};
    for(const falt of ['workspaceId','sessionId','generation','reason','actor','actor_user_id','eventId','startedAt','endedAt']){
      if(falt in d)return send(res,400,{ok:false,error:`Fältet "${falt}" får inte skickas`});
    }
    const namn=String(d.tiktokUsername||'');
    if(namn.length>64||!StreamSessions.kontonyckel(namn))return send(res,400,{ok:false,error:'Ogiltigt tiktokUsername'});
    const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if(!UUID_RE.test(String(d.bridgeRunId||'')))return send(res,400,{ok:false,error:'bridgeRunId måste vara ett uuid'});
    if(p==='/api/live-runs'){
      await StreamSessions.registreraKorning({konto:namn,bridgeRunId:d.bridgeRunId});
      return send(res,200,{ok:true});
    }
    if(!/^[0-9]{1,32}$/.test(String(d.roomId||'')))return send(res,400,{ok:false,error:'Ogiltigt roomId'});
    if(!Number.isSafeInteger(d.seq)||d.seq<1)return send(res,400,{ok:false,error:'seq måste vara ett heltal från 1'});
    const arg={konto:namn,roomId:String(d.roomId),bridgeRunId:d.bridgeRunId,seq:d.seq};
    const ut=p==='/api/live-sessions'
      ?await StreamSessions.startaLive(arg)
      :await StreamSessions.avslutaLiveFranBrygga({tiktokUsername:namn,roomId:String(d.roomId),bridgeRunId:d.bridgeRunId,seq:d.seq});
    if(ut.stale)return send(res,200,{ok:true,stale:true,skal:ut.skal});
    if(ut.idempotent)return send(res,200,{ok:true,idempotent:true});
    return send(res,200,{ok:true,accepted:true});
  }
  // GÅVOKATALOGEN PUBLIKT. Fylls av gåvobevakaren (gavobevakare.js) som frågar TikToks egen lista
  // var sjätte timme — så en ny TikTok-gåva syns i väljarna utan att någon behöver skicka den först.
  if(p==='/api/gavor'&&req.method==='GET'){const gavor=await Gavokatalog.publikKatalogCachad(pool);return send(res,200,{ok:true,antal:gavor.length,nya:gavor.filter(g=>g.ny).length,gavor},{'cache-control':'public, max-age=300'})}
  // GÅVOBILDEN HOS OSS. Adressen i katalogen bär ?v=<sha256>, så svaret kan cachas ett år: en ny bild
  // får en ny adress. Typen kommer från innehållet (bildtyp i gavobevakare.js), aldrig från TikToks huvud.
  const gavobild=p.match(/^\/api\/gavor\/bild\/([^/]{1,160})$/);if(gavobild&&req.method==='GET'){let giftId;try{giftId=decodeURIComponent(gavobild[1])}catch{return send(res,400,{ok:false,error:'Ogiltigt gåvo-id'})}const b=await lasGavobild(pool,giftId);if(!b)return send(res,404,{ok:false,error:'Bilden finns inte'});res.writeHead(200,{'content-type':b.typ,'content-length':b.data.length,'cache-control':'public, max-age=31536000, immutable','etag':'"'+b.sha256+'"','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'",'cross-origin-resource-policy':'cross-origin'});return res.end(b.data)}
  const ingest=p.match(/^\/api\/events\/tiktok\/([0-9a-f-]+)$/i);if(ingest&&req.method==='POST'){if(!maskinAuth(req))return send(res,401,{ok:false,error:'Ogiltig ingest-token'});const d=await body(req,64*1024),out=await ingestTikTokEvent(ingest[1],d);return send(res,out.duplicate?200:202,{ok:true,...out})}
  if(p==='/api/internal/metrics'&&req.method==='GET'){const expected=String(process.env.METRICS_TOKEN||''),supplied=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(expected.length<32||supplied.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return send(res,401,{ok:false,error:'Ogiltig metrics-token'});const text=metrics.render();res.writeHead(200,{'content-type':'text/plain; version=0.0.4; charset=utf-8','content-length':Buffer.byteLength(text),'cache-control':'no-store'});return res.end(text)}
  if(p==='/api/internal/capacity'&&req.method==='GET'){const expected=String(process.env.METRICS_TOKEN||''),supplied=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(expected.length<32||supplied.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return send(res,401,{ok:false,error:'Ogiltig metrics-token'});return send(res,200,{ok:true,...await capacitySnapshot({pool,eventBus,metrics})})}
  const scanRoute=p.match(/^\/api\/internal\/media-scan\/([0-9a-f-]+)$/i);if(scanRoute&&req.method==='POST'){const expected=String(process.env.MEDIA_SCAN_TOKEN||''),supplied=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(expected.length<32||supplied.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return send(res,401,{ok:false,error:'Ogiltig scan-token'});const d=await body(req),q=await pool.query("SELECT * FROM media_assets WHERE id=$1 AND status='quarantined'",[scanRoute[1]]),asset=q.rows[0];if(!asset)return send(res,404,{ok:false,error:'Karantänfil saknas'});if(d.clean===true&&safeEqualHex(String(d.sha256||'').toLowerCase(),asset.sha256)){await pool.query("UPDATE media_assets SET status='ready',ready_at=now() WHERE id=$1",[asset.id]);return send(res,200,{ok:true,status:'ready'})}await mediaStorage.remove(asset.object_key).catch(()=>{});await pool.query("UPDATE media_assets SET status='deleted',deleted_at=now() WHERE id=$1",[asset.id]);await webhookAlert('media_rejected',{assetId:asset.id,workspaceId:asset.workspace_id});return send(res,200,{ok:true,status:'rejected'})}
  if(p==='/api/billing/webhook'&&req.method==='POST'){try{const result=await Billing.webhook(pool,await rawBody(req,1024*1024),req.headers);/* Framgang loggas ocksa — annars syns bara avslagen, och det skarpa PayPal-kopet (docs/lansering.md §1) gar inte att folja i Railway-loggen. */console.log(JSON.stringify({level:'info',event:'billing_webhook_ok',type:result.type,duplicate:!!result.duplicate,at:new Date().toISOString()}));return send(res,200,{ok:true,...result})}catch(error){console.error(JSON.stringify({level:'warn',event:'billing_webhook_rejected',message:error.message,at:new Date().toISOString()}));return send(res,400,{ok:false,error:'Ogiltig webhook'})}}
  if(p==='/api/auth/register'&&req.method==='POST'){const d=await body(req),email=S.normalizeEmail(d.email),password=S.validatePassword(d.password),name=S.safeText(d.displayName,80);if(name.length<2)return send(res,400,{ok:false,error:'Visningsnamn saknas'});const result=await tx(async c=>{const exists=await c.query('SELECT 1 FROM users WHERE email=$1',[email]);if(exists.rowCount)throw Object.assign(new Error('Kontot finns redan'),{status:409});const uq=await c.query('INSERT INTO users(email,password_hash,display_name) VALUES($1,$2,$3) RETURNING id,email,display_name,kundnummer',[email,S.hashPassword(password),name]),user=uq.rows[0],wq=await c.query('INSERT INTO workspaces(name,owner_user_id) VALUES($1,$2) RETURNING id,name',[name+' workspace',user.id]),workspace=wq.rows[0];await c.query("INSERT INTO workspace_members(workspace_id,user_id,role) VALUES($1,$2,'owner')",[workspace.id,user.id]);/* Ingen gratis beta längre (David 2026-11-08): nya konton börjar på gratisplanen och möter betalväggen, med PayPals provperiod. Befintliga comp-rader löper ut av sig själva (cancel_at_period_end). */await AuthFlow.issue(c,user,'verify_email',1440);return{user,workspace,...await createSession(c,user,req)}});return send(res,201,{ok:true,user:{...result.user,kundnummer:Support.kundnummer(result.user.kundnummer),emailVerified:false},workspace:result.workspace,workspaces:[result.workspace],csrfToken:result.csrf},{'set-cookie':S.sessionCookie(result.raw,SESSION_SECONDS)})}
  if(p==='/api/auth/login'&&req.method==='POST'){const d=await body(req),email=S.normalizeEmail(d.email),password=String(d.password||''),q=await pool.query('SELECT id,email,password_hash,display_name,disabled_at,email_verified_at,mfa_enabled_at,failed_login_count,locked_until FROM users WHERE email=$1',[email]),user=q.rows[0],passwordOk=S.verifyPassword(password,user?.password_hash||DUMMY_PASSWORD_HASH);if(!user||user.disabled_at||!passwordOk){await recordFailedLogin(user,req,requestId);return send(res,401,{ok:false,error:'Fel e-post eller lösenord'})}if(user.locked_until&&new Date(user.locked_until)>new Date())return send(res,429,{ok:false,error:'Kontot är tillfälligt spärrat efter flera försök. Försök igen senare.'});const mfaRequired=!!user.mfa_enabled_at;
  // Only the session row (and clearing the lockout counter) is needed to authenticate. The audit
  // row and the "new login" notification are bookkeeping, and they used to share this transaction —
  // so a failure in EITHER rolled the session back and the user got a bare "Internt serverfel" with
  // no way in and nothing to act on. Append-only tables like audit_log and notification_outbox are
  // also the first to hit a storage, quota or index limit, which makes them the likeliest thing here
  // to fail and the weakest possible reason to refuse an otherwise valid login.
  const remember=S.rememberRequested(d);
  const out=await tx(async c=>{await c.query('UPDATE users SET failed_login_count=0,locked_until=NULL,last_login_at=now() WHERE id=$1',[user.id]);return createSession(c,user,req,!mfaRequired,remember)});
  if(!mfaRequired){try{await tx(async c=>{await notifyLogin(c,user.email,out.id,req.headers['user-agent']);await c.query("INSERT INTO audit_log(actor_user_id,action,target_type,target_id,metadata) VALUES($1,'login_completed','session',$2,$3)",[user.id,out.id,{device:describeDevice(req.headers['user-agent']).label}])})}catch(bookkeepingError){console.error(JSON.stringify({level:'error',event:'login_bookkeeping_failed',requestId,userId:user.id,sessionId:out.id,message:bookkeepingError.message,code:bookkeepingError.code,at:new Date().toISOString()}))}}
  return send(res,200,{ok:true,mfaRequired,user:{id:user.id,email:user.email,display_name:user.display_name,emailVerified:!!user.email_verified_at,mfaEnabled:mfaRequired},csrfToken:out.csrf},{'set-cookie':S.sessionCookie(out.raw,sessionSeconds(remember))})}
  if(p==='/api/auth/password/request'&&req.method==='POST'){try{const d=await body(req);await AuthFlow.requestReset(pool,d.email)}catch{}return send(res,202,{ok:true,message:'Om kontot finns skickar vi en återställningslänk.'})}
  if(p==='/api/auth/password/reset'&&req.method==='POST'){const d=await body(req);await AuthFlow.resetPassword(pool,d.token,d.password);return send(res,200,{ok:true,message:'Lösenordet är ändrat. Logga in igen.'},{'set-cookie':S.clearCookie()})}
  if(p==='/api/auth/email/verify'&&req.method==='POST'){const d=await body(req);await AuthFlow.verifyEmail(pool,d.token);return send(res,200,{ok:true,message:'Din e-postadress är verifierad.'})}
  if(p==='/api/auth/me'&&req.method==='GET'){const s=await session(req);if(!s)return send(res,401,{ok:false,error:'Inte inloggad'});const csrf=S.token(),mfaPending=!!(s.mfa_enabled_at&&!s.mfa_verified_at),rulla=!!s.remember&&!mfaPending;/* Håll mig inloggad: utgången rullar bara för en färdigverifierad session med rutan ikryssad — raden och kakan förnyas med samma tal. Utan rutan rörs ingenting av det. */if(rulla)await pool.query('UPDATE sessions SET csrf_hash=$1,last_seen_at=now(),expires_at=now()+make_interval(secs=>$3) WHERE id=$2',[S.digest(csrf),s.id,REMEMBER_SECONDS]);else await pool.query('UPDATE sessions SET csrf_hash=$1,last_seen_at=now() WHERE id=$2',[S.digest(csrf),s.id]);if(mfaPending)return send(res,403,{ok:false,error:'MFA krävs',mfaRequired:true,csrfToken:csrf});const w=await pool.query('SELECT w.id,w.name,m.role FROM workspace_members m JOIN workspaces w ON w.id=m.workspace_id WHERE m.user_id=$1 ORDER BY w.created_at',[s.user_id]);return send(res,200,{ok:true,user:{id:s.user_id,email:s.email,displayName:s.display_name,emailVerified:!!s.email_verified_at,mfaEnabled:!!s.mfa_enabled_at,isPlatformAdmin:!!s.is_platform_admin,kundnummer:Support.kundnummer(s.kundnummer),avatarer:[...new Set([...Support.personligaAvatarer(s.kundnummer),...Exklusiva.for({email:s.email})])]},workspaces:w.rows,csrfToken:csrf},rulla?{'set-cookie':S.sessionCookie(S.parseCookies(req.headers.cookie).vyra_session,REMEMBER_SECONDS)}:{})}
  // Samma vakt, samma orsak: utloggningsknappen i appens tvastegsruta dog ocksa pa den roterade
  // token. En pahittad utloggning ar dessutom den minst skadliga CSRF som finns.
  if(p==='/api/auth/logout'&&req.method==='POST'){if(!sameOrigin(req))return send(res,403,{ok:false,error:'Fel ursprung'});const s=await session(req);if(!s)return send(res,401,{ok:false,error:'Ogiltig session'});await pool.query('DELETE FROM sessions WHERE id=$1',[s.id]);return send(res,200,{ok:true},{'set-cookie':S.clearCookie()})}
  // TikTok-event fran VYRA Desktop, postade som den INLOGGADE ANVANDAREN.
  //
  // Den befintliga /api/events/tiktok/:workspace tar en global serverhemlighet (TIKTOK_INGEST_TOKEN,
  // grupperad med APP_ENCRYPTION_KEY i production-config.js) och laser workspace ur URL:en UTAN att
  // binda det till token. Den som har token kan posta till vilket workspace som helst. Desktop ar en
  // installerad .exe pa anvandarens dator — en enda uppackning hade lackt huvudnyckeln till alla
  // streamers overlays. Darfor far Desktop aldrig den token; den anvander sessionen den redan har.
  //
  // Rutten ligger FORE den gemensamma session-raden nedan for att den behover ett eget CSRF-beslut:
  //
  //   INGEN CSRF-TOKEN, ORIGIN-KRAV I STALLET. GET /api/auth/me ROTERAR csrf_hash vid varje anrop
  //   (raden ovan), och Studio-sidan anropar den regelbundet inuti desktopfonstret. En token som
  //   Desktop cachar blir darfor garanterat inaktuell, och varje event hade blivit en tyst 401. Att
  //   i stallet hamta en farsk token vid varje event hade roterat bort Studio-sidans egen — tva
  //   klienter delar en session och det finns bara en CSRF-plats.
  //   Skyddet blir sameOrigin: en webblasare skickar ALLTID Origin vid ett anrop over sajtgrans, och
  //   en JSON-POST kraver dessutom preflight som servern inte besvarar. Desktops egen fetch skickar
  //   ingen Origin alls och slapps igenom. Samma skydd, utan den delade token.
  const wsIngest=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/events$/i);
  if(wsIngest&&req.method==='POST'){
    if(!sameOrigin(req))return send(res,403,{ok:false,error:'Fel ursprung'});
    const si=await session(req);if(!si)return send(res,401,{ok:false,error:'Inte inloggad'});
    const workspaceId=wsIngest[1];
    if(!await membership(si.user_id,workspaceId,['owner','admin','editor']))return send(res,403,{ok:false,error:'Behörighet saknas'});
    const d=await body(req,64*1024),out=await ingestTikTokEvent(workspaceId,d);
    return send(res,out.duplicate?200:202,{ok:true,...out});
  }
  // STREAM DECK-MOLNVÄGEN — PLUGINETS TVÅ MASKINRUTTER. Ligger FÖRE den delade session-raden nedan,
  // för de har ingen inloggning: pluginet är en process på streamerns dator, inte en webbläsare.
  // Autentiseringen är parkopplingskoden respektive enhetstoken, aldrig en session eller CSRF.
  //
  //   1. Byt en kod mot en token. Ingen sameOrigin: en Node-fetch skickar ingen Origin, och koden
  //      ÄR beviset. Tar en IP-baserad rate-limit så en angripare inte kan gissa koder i mängd.
  if(p==='/api/streamdeck/pair'&&req.method==='POST'){
    if(await rateLimiter.exceeded(`streamdeck-pair:${S.klientadress(req)||'unknown'}`,20))return send(res,429,{ok:false,error:'För många försök — vänta en stund'});
    const d=await body(req).catch(()=>({}));
    const par=await Streamdeck.parkoppla(d.kod,d.namn);
    return send(res,201,{ok:true,deviceToken:par.deviceToken,workspace:par.workspaceId});
  }
  //   2. Ta emot ett knapptryck. Enhetstoken i Authorization: Bearer bär workspace — pluginet
  //      skickar aldrig något workspace-id, precis som Desktop-vägen inte gör det. Publiceras som
  //      typen `streamdeck` på bussen; live-client.js routar den och streamdeck.js utför den.
  if(p==='/api/streamdeck/events'&&req.method==='POST'){
    const token=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
    const enhet=await Streamdeck.enhetAvToken(token);
    if(!enhet)return send(res,401,{ok:false,error:'Okänd eller spärrad Stream Deck-enhet'});
    if(await rateLimiter.exceeded(`streamdeck-event:${enhet.id}`,STREAMDECK_RATE_LIMIT))return send(res,429,{ok:false,error:'För många knapptryck'});
    const d=await body(req).catch(()=>({}));
    const sdKommando=String(d.sdKommando||'');
    if(!STREAMDECK_KOMMANDON.has(sdKommando))return send(res,400,{ok:false,error:'Okänt kommando'});
    const id=String(d.eventKey||'').slice(0,160)||`sd:${enhet.id}:${Date.now()}`;
    const out=await eventBus.publish(enhet.workspace_id,{type:'streamdeck',id,sdKommando,sdVarde:d.sdVarde,sdVal:d.sdVal});
    return send(res,out.duplicate?200:202,{ok:true,duplicate:out.duplicate});
  }
  // TVASTEGSUTMANINGEN KAN INTE BARA EN DELAD CSRF-TOKEN — AV EXAKT SAMMA SKAL SOM INGEST-RUTTEN
  // OVAN, och den har rutten last ute varje skrivbordskund med 2FA tills detta skrevs.
  //
  // GET /api/auth/me ROTERAR csrf_hash vid varje anrop (raden ovan). Skrivbordsappens huvudprocess
  // pollar den rutten EN GANG I SEKUNDEN medan inloggningsfonstret star oppet (electron-app/main.js,
  // desktopAuthTimer). Sidan sparade sin token nar losenordet gick igenom — och medan kunden laser
  // sexsiffriga koden fran sin telefon roteras den bort. Vid Bekrafta returnerar session() null och
  // svaret blir 401 'Inte inloggad', UTAN att koden ens lases.
  //
  // Det ar inte en kapplopning utan ett GARANTERAT fel: pollningen gar varje sekund och ingen hinner
  // knappa in en kod snabbare an sa. Tvastegsinloggning i appen kunde darfor ALDRIG lyckas, medan
  // hemsidan — som inte pollar — fungerade. Aterstallningskoden hjalpte inte: samma rutt, samma vakt.
  //
  // Skyddet blir sameOrigin, precis som for ingest: en webblasare skickar ALLTID Origin over
  // sajtgrans, och en JSON-POST kraver dessutom preflight som servern inte besvarar. Att tappa
  // token-kravet kostar lite har — en angripare som kan tvinga fram anropet vet anda inte koden.
  //
  // Rutten maste ligga FORE den delade session-raden nedan for att fa sitt egna csrf-beslut.
  if(p==='/api/auth/mfa/challenge'&&req.method==='POST'){
    if(!sameOrigin(req))return send(res,403,{ok:false,error:'Fel ursprung'});
    const sm=await session(req);if(!sm)return send(res,401,{ok:false,error:'Inte inloggad'});
   if(!sm.mfa_enabled_at)return send(res,400,{ok:false,error:'MFA är inte aktiverat'});if(sm.mfa_verified_at)return send(res,409,{ok:false,error:'Sessionen är redan verifierad'});const d=await body(req),used=await tx(async c=>{const q=await c.query('SELECT id,mfa_secret_enc,mfa_recovery_hashes FROM users WHERE id=$1 FOR UPDATE',[sm.user_id]),user={...q.rows[0],user_id:sm.user_id},kind=await checkMfaCode(c,user,d.code);if(!kind)return null;/* Håll mig inloggad bärs genom tvåsteget på raden: utgången räknas från verifieringen, med samma tal som kakan får nedan. */if(sm.remember)await c.query('UPDATE sessions SET mfa_verified_at=now(),last_seen_at=now(),expires_at=now()+make_interval(secs=>$2) WHERE id=$1',[sm.id,REMEMBER_SECONDS]);else await c.query('UPDATE sessions SET mfa_verified_at=now(),last_seen_at=now() WHERE id=$1',[sm.id]);await notifyLogin(c,sm.email,sm.id,sm.user_agent);await c.query("INSERT INTO audit_log(actor_user_id,action,target_type,target_id,metadata) VALUES($1,'login_completed','session',$2,$3)",[sm.user_id,sm.id,{device:describeDevice(sm.user_agent).label,mfa:true}]);return kind});if(!used)return send(res,401,{ok:false,error:'Fel kod'});return send(res,200,{ok:true,recoveryCodeUsed:used==='recovery'},sm.remember?{'set-cookie':S.sessionCookie(S.parseCookies(req.headers.cookie).vyra_session,REMEMBER_SECONDS)}:{})}
  // TIKTOK-VERIFIERINGENS AATERVAG. Ligger FORE den delade session-raden nedan med flit, och det
  // ar inte en genväg — det är ett mätt krav:
  //
  //   S.sessionCookie() sätter SameSite=Strict (security.js:11). En omdirigering fran tiktok.com
  //   tillbaka hit ar en KORSSAJTS-navigering, och en Strict-kaka foljer inte med en sadan. Hade
  //   rutten legat bakom sessionsgrinden hade VARJE verifiering svarat 401 — i produktion, aldrig
  //   i ett prov som anropar rutten direkt med kakan satt.
  //
  // Bindningen till anvandaren gors darfor av `state`, inte av kakan: raden i
  // tiktok_verifieringsforsok bar bade workspace och user_id, den ar ENGANGS (used_at satts i
  // samma UPDATE som laser den) och den dor efter tio minuter. Ett state kan bara ha skapats av
  // nagon som redan var inloggad med ratt roll i just det workspacet, sa en angripare kan inte
  // tillverka ett state som pekar pa nagon annans workspace.
  if(p==='/api/auth/callback/tiktok'&&req.method==='GET'){
    const till=(lage,extra='')=>send(res,302,{ok:lage==='klar'},{location:`/studio.html?tiktok=${lage}${extra}`});
    // TikTok skickar hit aven nar anvandaren tryckte Avbryt. Det ar inte ett fel att hantera som fel.
    if(u.searchParams.get('error'))return till('avbruten');
    const kod=u.searchParams.get('code'),state=u.searchParams.get('state');
    if(!kod||!state)return till('fel');
    // Engangsanspraket och lasningen ar EN sats: tva samtidiga callbacks for samma state far
    // aldrig bada gora ett varv. Utgangen filtrerar aven bort ett forfallet varv.
    const varv=await pool.query('UPDATE tiktok_verifieringsforsok SET used_at=now() WHERE state=$1 AND used_at IS NULL AND expires_at>now() RETURNING workspace_id,user_id,kodverifierare_enc',[state]);
    if(!varv.rowCount)return till('utgangen');
    try{
      const profil=await TikTokVerifiering.verifiera({clientKey:TIKTOK_CLIENT_KEY,clientSecret:TIKTOK_CLIENT_SECRET,
        redirectUri:TIKTOK_REDIRECT,kod,kodverifierare:Vault.open(varv.rows[0].kodverifierare_enc)});
      const limit=Number(process.env.MAX_BRIDGES||5);
      const beslut=await tx(c=>knytVerifieratHandtag(c,{workspaceId:varv.rows[0].workspace_id,profil,limit}));
      if(beslut.refused)return till(beslut.refused==='last'?'upptaget':beslut.refused==='duplicate'?'dubblett':'fullt');
      await pool.query("INSERT INTO audit_log(workspace_id,actor_user_id,action,target_type,target_id,metadata) VALUES($1,$2,'tiktok_verifierad','workspace',$1,$3)",
        [varv.rows[0].workspace_id,varv.rows[0].user_id,{handtag:profil.handtag}]);
      return till('klar','&konto='+encodeURIComponent(profil.handtag));
    }catch(error){
      // TikToks egen text loggas; koden och hemligheten gor det aldrig — verifiera() ser till att
      // de inte foljer med ut i felmeddelandet.
      console.error(JSON.stringify({level:'error',event:'tiktok_verifiering_misslyckades',message:error.message,at:new Date().toISOString()}));
      return till('fel');
    }
  }
  const s=await session(req,{csrf:req.method!=='GET'});if(!s)return send(res,401,{ok:false,error:'Inte inloggad'});
  if(s.mfa_enabled_at&&!s.mfa_verified_at)return send(res,403,{ok:false,error:'Bekräfta tvåstegsverifieringen först',mfaRequired:true});
  // EGET TAK, NYCKLAT PÅ ANVÄNDAREN. Rutten skickar mejl, så den måste begränsas — men INTE i den
  // delade auth-hinken. Skälet står kvar även efter #346: den hinken är gemensam för alla anrop
  // från samma adress, så en otålig kund hade låst ute sig själv från inloggning och verifiering
  // genom att trycka på knappen. Här kan varje konto bara spärra sitt EGET utskick.
  //
  // Det som ÄNDRADES i #346 är vad "samma adress" betyder. Fram till dess nycklades den delade
  // hinken på den som pratade med oss — bakom en proxy alltid proxyn själv — så taket var GLOBALT
  // för hela sajten i stället för per besökare. Härledningen bor numera i S.klientadress().
  // Vaktat av server/test/verifieringsmejl-tak.test.js (åtskilda hinkar) och
  // server/test/klientadress.test.js (tillitsgränsen).
  if(p==='/api/auth/email/send-verification'&&req.method==='POST'){if(s.email_verified_at)return send(res,200,{ok:true,verified:true});
    if(await rateLimiter.exceeded(`verifieringsmejl:${s.user_id}`,VERIFIERINGSMEJL_TAK,VERIFIERINGSMEJL_FONSTER))
      return send(res,429,{ok:false,error:'Du har begärt många verifieringsmejl. Vänta en stund — de tidigare länkarna fungerar fortfarande.'});await AuthFlow.issue(pool,{id:s.user_id,email:s.email},'verify_email',1440);return send(res,202,{ok:true,message:'Verifieringsmejlet är skickat.'})}
  if(req.method!=='GET'&&!s.email_verified_at&&!p.startsWith('/api/auth/sessions')&&!p.startsWith('/api/auth/account/'))return send(res,403,{ok:false,emailVerificationRequired:true,error:'Verifiera din e-postadress innan du sparar eller publicerar.'});
  // Kontosidan på mobil och Mac (konto.js): kunden mejlar länken till appen till sig själv. Adressen är alltid kontots egen.
  if(p==='/api/auth/app-lank'&&req.method==='POST'){if(await rateLimiter.exceeded(`app-lank:${s.user_id}`,3,3600))return send(res,429,{ok:false,error:'Mejlet är redan skickat. Titta i din inkorg.'});await pool.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'app_link','{}'::jsonb,$2)",[s.email,`app-link:${s.user_id}:${crypto.randomUUID()}`]);return send(res,202,{ok:true})}
  if(p==='/api/auth/mfa/setup'&&req.method==='POST'){if(s.mfa_enabled_at)return send(res,409,{ok:false,error:'MFA är redan aktiverat'});const secret=MFA.newSecret(),uri=MFA.uri(secret,s.email);await pool.query("UPDATE users SET mfa_secret_enc=$1,mfa_recovery_hashes='[]'::jsonb WHERE id=$2",[MFA.encryptedSecret(secret),s.user_id]);return send(res,200,{ok:true,secret,uri,qr:MFA.qrModuler(uri)})}
  if(p==='/api/auth/mfa/confirm'&&req.method==='POST'){const d=await body(req),q=await pool.query('SELECT mfa_secret_enc,mfa_enabled_at FROM users WHERE id=$1',[s.user_id]);if(q.rows[0]?.mfa_enabled_at)return send(res,409,{ok:false,error:'MFA är redan aktiverat'});if(!q.rows[0]?.mfa_secret_enc||!MFA.verify(MFA.openSecret(q.rows[0].mfa_secret_enc),d.code))return send(res,401,{ok:false,error:'Fel kod'});const codes=MFA.recoveryCodes();await tx(async c=>{await c.query('UPDATE users SET mfa_enabled_at=now(),mfa_recovery_hashes=$1 WHERE id=$2',[JSON.stringify(codes.map(MFA.hashRecovery)),s.user_id]);await c.query('UPDATE sessions SET mfa_verified_at=NULL WHERE user_id=$1',[s.user_id]);await c.query('UPDATE sessions SET mfa_verified_at=now() WHERE id=$1',[s.id])});return send(res,200,{ok:true,recoveryCodes:codes})}
  if(p==='/api/auth/mfa/recovery-codes'&&req.method==='POST'){if(!s.mfa_enabled_at)return send(res,400,{ok:false,error:'MFA är inte aktiverat'});const d=await body(req),q=await pool.query('SELECT password_hash FROM users WHERE id=$1',[s.user_id]);if(!S.verifyPassword(String(d.password||''),q.rows[0].password_hash))return send(res,401,{ok:false,error:'Fel lösenord'});const codes=MFA.recoveryCodes();await pool.query('UPDATE users SET mfa_recovery_hashes=$1 WHERE id=$2',[JSON.stringify(codes.map(MFA.hashRecovery)),s.user_id]);return send(res,200,{ok:true,recoveryCodes:codes})}
  if(p==='/api/auth/mfa/disable'&&req.method==='POST'){const d=await body(req),q=await pool.query('SELECT password_hash,mfa_secret_enc,mfa_recovery_hashes FROM users WHERE id=$1',[s.user_id]),user={...q.rows[0],user_id:s.user_id};if(!S.verifyPassword(String(d.password||''),user.password_hash))return send(res,401,{ok:false,error:'Fel lösenord'});const used=await tx(c=>checkMfaCode(c,user,d.code));if(!used)return send(res,401,{ok:false,error:'Fel kod'});await pool.query("UPDATE users SET mfa_secret_enc=NULL,mfa_enabled_at=NULL,mfa_recovery_hashes='[]'::jsonb WHERE id=$1",[s.user_id]);return send(res,200,{ok:true})}
  if(p==='/api/auth/sessions'&&req.method==='GET'){const q=await pool.query('SELECT id,user_agent,created_at,last_seen_at,expires_at,mfa_verified_at FROM sessions WHERE user_id=$1 AND expires_at>now() ORDER BY last_seen_at DESC',[s.user_id]);return send(res,200,{ok:true,sessions:q.rows.map(row=>({id:row.id,device:describeDevice(row.user_agent),createdAt:row.created_at,lastSeenAt:row.last_seen_at,expiresAt:row.expires_at,mfaVerified:!!row.mfa_verified_at,current:row.id===s.id}))})}
  if(p==='/api/auth/sessions/all-others'&&req.method==='DELETE'){const q=await pool.query('DELETE FROM sessions WHERE user_id=$1 AND id<>$2 RETURNING id',[s.user_id,s.id]);await pool.query("INSERT INTO audit_log(actor_user_id,action,target_type,target_id,metadata) VALUES($1,'sessions_revoked','user',$3,$2)",[s.user_id,{count:q.rowCount},String(s.user_id)]/* $1 som både uuid och ::text gav 42P08 i Postgres och 500 till användaren, fast sessionerna redan var borta */);return send(res,200,{ok:true,revoked:q.rowCount})}
  const sessionRoute=p.match(/^\/api\/auth\/sessions\/([0-9a-f-]+)$/i);if(sessionRoute&&req.method==='DELETE'){if(sessionRoute[1]===s.id)return send(res,400,{ok:false,error:'Använd Logga ut för den här enheten'});const q=await pool.query('DELETE FROM sessions WHERE id=$1 AND user_id=$2 RETURNING id',[sessionRoute[1],s.user_id]);if(!q.rowCount)return send(res,404,{ok:false,error:'Sessionen saknas'});await pool.query("INSERT INTO audit_log(actor_user_id,action,target_type,target_id) VALUES($1,'session_revoked','session',$2)",[s.user_id,sessionRoute[1]]);return send(res,200,{ok:true})}
  if(p==='/api/auth/security-events'&&req.method==='GET'){const q=await pool.query("SELECT action,metadata,created_at FROM audit_log WHERE actor_user_id=$1 AND action IN ('login_completed','login_failed','session_revoked','sessions_revoked') ORDER BY created_at DESC LIMIT 50",[s.user_id]);return send(res,200,{ok:true,events:q.rows})}
  if(p==='/api/auth/account/export'&&req.method==='GET'){await streamExport(res,pool,s);return}
  if(p==='/api/auth/account/deletion'&&req.method==='GET')return send(res,200,{ok:true,requestedAt:s.deletion_requested_at||null,permanentAt:s.deletion_requested_at?new Date(new Date(s.deletion_requested_at).getTime()+7*86400000):null})
  if(p==='/api/auth/account/deletion'&&req.method==='POST'){const d=await body(req),q=await pool.query('SELECT password_hash,mfa_secret_enc,mfa_enabled_at,mfa_recovery_hashes,deletion_requested_at FROM users WHERE id=$1',[s.user_id]),user={...q.rows[0],user_id:s.user_id};if(user.deletion_requested_at)return send(res,409,{ok:false,error:'Kontoborttagning är redan planerad'});if(!S.verifyPassword(String(d.password||''),user.password_hash))return send(res,401,{ok:false,error:'Fel lösenord'});if(user.mfa_enabled_at&&!await tx(c=>checkMfaCode(c,user,d.code)))return send(res,401,{ok:false,error:'Fel säkerhetskod'});const active=await pool.query("SELECT s.workspace_id FROM subscriptions s JOIN workspaces w ON w.id=s.workspace_id WHERE w.owner_user_id=$1 AND s.status IN ('active','trialing','past_due') AND s.cancel_at_period_end=false",[s.user_id]);for(const row of active.rows)await Billing.setCancellation(pool,row.workspace_id,true);const requestedAt=new Date();await tx(async c=>{await c.query('UPDATE users SET deletion_requested_at=$1 WHERE id=$2',[requestedAt,s.user_id]);await c.query('DELETE FROM sessions WHERE user_id=$1 AND id<>$2',[s.user_id,s.id]);await c.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'deletion_requested',$2,$3)",[s.email,{permanentAt:new Date(requestedAt.getTime()+7*86400000)},`deletion_requested:${s.user_id}:${requestedAt.toISOString()}`])});return send(res,202,{ok:true,requestedAt,permanentAt:new Date(requestedAt.getTime()+7*86400000)})}
  if(p==='/api/auth/account/deletion'&&req.method==='DELETE'){if(!s.deletion_requested_at)return send(res,404,{ok:false,error:'Ingen kontoborttagning är planerad'});await tx(async c=>{await c.query('UPDATE users SET deletion_requested_at=NULL WHERE id=$1',[s.user_id]);await c.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'deletion_cancelled','{}'::jsonb,$2)",[s.email,`deletion_cancelled:${s.user_id}:${Date.now()}`])});return send(res,200,{ok:true})}
  if(p==='/api/support/tickets'&&req.method==='GET'){const q=await pool.query('SELECT id,category,subject,status,priority,created_at,updated_at FROM support_tickets WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 100',[s.user_id]);return send(res,200,{ok:true,tickets:q.rows})}
  if(p==='/api/support/tickets'&&req.method==='POST'){const d=Support.ticket(await body(req)),workspaceId=S.safeText((await body(req)).workspaceId,40)||null;if(workspaceId&&!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Workspace-behörighet saknas'});const mejla=!await rateLimiter.exceeded(`supportmejl:${s.user_id}`,SUPPORTMEJL_TAK,3600);const q=await tx(async c=>{const r=await c.query('INSERT INTO support_tickets(user_id,workspace_id,category,subject,message) VALUES($1,$2,$3,$4,$5) RETURNING id,category,subject,status,priority,created_at,updated_at',[s.user_id,workspaceId,d.category,d.subject,d.message]);if(mejla)await c.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'support_ticket_new',$2,$3)",[SUPPORT_INBOX,{ticketId:r.rows[0].id,category:d.category,subject:d.subject,message:d.message,email:s.email,kundnummer:Support.kundnummer(s.kundnummer)},`support_ticket_new:${r.rows[0].id}`]);return r});return send(res,201,{ok:true,ticket:q.rows[0]})}
  const supportRoute=p.match(/^\/api\/support\/tickets\/([0-9a-f-]+)$/i);if(supportRoute&&req.method==='GET'){const q=await pool.query('SELECT * FROM support_tickets WHERE id=$1 AND user_id=$2',[supportRoute[1],s.user_id]);if(!q.rows[0])return send(res,404,{ok:false,error:'Supportärendet saknas'});const replies=await pool.query('SELECT id,message,is_staff,created_at FROM support_replies WHERE ticket_id=$1 ORDER BY created_at',[supportRoute[1]]);return send(res,200,{ok:true,ticket:q.rows[0],replies:replies.rows})}if(supportRoute&&req.method==='POST'){const d=await body(req),message=Support.text(d.message,5000);if(message.length<2)return send(res,400,{ok:false,error:'Svaret är för kort'});const q=await pool.query('SELECT id,category,subject FROM support_tickets WHERE id=$1 AND user_id=$2',[supportRoute[1],s.user_id]);if(!q.rowCount)return send(res,404,{ok:false,error:'Supportärendet saknas'});const mejla=!await rateLimiter.exceeded(`supportmejl:${s.user_id}`,SUPPORTMEJL_TAK,3600);await tx(async c=>{const r=await c.query('INSERT INTO support_replies(ticket_id,author_user_id,message) VALUES($1,$2,$3) RETURNING id',[supportRoute[1],s.user_id,message]);await c.query("UPDATE support_tickets SET status='open',updated_at=now() WHERE id=$1",[supportRoute[1]]);if(mejla)await c.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'support_ticket_reply',$2,$3)",[SUPPORT_INBOX,{ticketId:supportRoute[1],category:q.rows[0].category,subject:q.rows[0].subject,message,email:s.email,kundnummer:Support.kundnummer(s.kundnummer)},`support_ticket_reply:${r.rows[0].id}`])});return send(res,201,{ok:true})}
  if(p==='/api/client-errors'&&req.method==='POST'){const report=Support.errorReport(await body(req));if(!report)return send(res,202,{ok:true,ignored:true});await pool.query('INSERT INTO client_error_reports(user_id,fingerprint,message,source,stack,context) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(user_id,fingerprint) DO UPDATE SET occurrences=client_error_reports.occurrences+1,last_seen_at=now()',[s.user_id,report.fingerprint,report.message,report.source,report.stack,report.context]);return send(res,202,{ok:true})}
  if(p.startsWith('/api/admin/')){if(!s.is_platform_admin)return send(res,403,{ok:false,error:'Plattformsadministratör krävs'});if(p==='/api/admin/support/tickets'&&req.method==='GET'){const q=await pool.query("SELECT t.*,u.email FROM support_tickets t LEFT JOIN users u ON u.id=t.user_id WHERE ($1='' OR t.status=$1) ORDER BY CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'normal' THEN 3 ELSE 4 END,t.created_at LIMIT 250",[S.safeText(u.searchParams.get('status'),20)]);return send(res,200,{ok:true,tickets:q.rows})}const adminTicket=p.match(/^\/api\/admin\/support\/tickets\/([0-9a-f-]+)$/i);if(adminTicket&&req.method==='PUT'){const d=await body(req),status=['open','in_progress','waiting','resolved','closed'].includes(d.status)?d.status:null,priority=['low','normal','high','urgent'].includes(d.priority)?d.priority:null;if(!status&&!priority)return send(res,400,{ok:false,error:'Ogiltig status eller prioritet'});const q=await pool.query('UPDATE support_tickets SET status=COALESCE($1,status),priority=COALESCE($2,priority),updated_at=now() WHERE id=$3 RETURNING *',[status,priority,adminTicket[1]]);return q.rows[0]?send(res,200,{ok:true,ticket:q.rows[0]}):send(res,404,{ok:false,error:'Ärendet saknas'})}const staffReply=p.match(/^\/api\/admin\/support\/tickets\/([0-9a-f-]+)\/replies$/i);if(staffReply&&req.method==='POST'){const message=Support.text((await body(req)).message,5000);if(message.length<2)return send(res,400,{ok:false,error:'Svaret är för kort'});const q=await pool.query('SELECT t.id,u.email FROM support_tickets t LEFT JOIN users u ON u.id=t.user_id WHERE t.id=$1',[staffReply[1]]);if(!q.rowCount)return send(res,404,{ok:false,error:'Ärendet saknas'});await tx(async c=>{const reply=await c.query('INSERT INTO support_replies(ticket_id,author_user_id,message,is_staff) VALUES($1,$2,$3,true) RETURNING id',[staffReply[1],s.user_id,message]);await c.query("UPDATE support_tickets SET status='waiting',updated_at=now() WHERE id=$1",[staffReply[1]]);if(q.rows[0].email)await c.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'support_reply',$2,$3)",[q.rows[0].email,{ticketId:staffReply[1]},`support_reply:${reply.rows[0].id}`])});return send(res,201,{ok:true})}if(p==='/api/admin/incidents'&&req.method==='POST'){const d=await body(req),title=Support.text(d.title,160),message=Support.text(d.message,3000),status=['investigating','identified','monitoring','resolved'].includes(d.status)?d.status:'investigating',impact=['minor','major','critical'].includes(d.impact)?d.impact:'minor';if(title.length<4||message.length<10)return send(res,400,{ok:false,error:'Incidenten behöver titel och beskrivning'});const q=await pool.query('INSERT INTO platform_incidents(title,status,impact,message,created_by,resolved_at) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[title,status,impact,message,s.user_id,status==='resolved'?new Date():null]);return send(res,201,{ok:true,incident:q.rows[0]})}const incident=p.match(/^\/api\/admin\/incidents\/([0-9a-f-]+)$/i);if(incident&&req.method==='PUT'){const d=await body(req),status=['investigating','identified','monitoring','resolved'].includes(d.status)?d.status:null,message=Support.text(d.message,3000)||null;if(!status&&!message)return send(res,400,{ok:false,error:'Ingen giltig ändring'});const q=await pool.query("UPDATE platform_incidents SET status=COALESCE($1,status),message=COALESCE($2,message),resolved_at=CASE WHEN $1='resolved' THEN now() WHEN $1 IS NOT NULL THEN NULL ELSE resolved_at END,updated_at=now() WHERE id=$3 RETURNING *",[status,message,incident[1]]);return q.rows[0]?send(res,200,{ok:true,incident:q.rows[0]}):send(res,404,{ok:false,error:'Incidenten saknas'})}
  // ANVÄNDARSIFFROR för Driftcentralen (anvandarsiffror.js). Bara antal — inga e-postadresser eller
  // namn. Ligger innanför /api/admin/-spärren ovan: utan is_platform_admin blir svaret 403.
  // FELSÖK EN KUND (server/kundhjalp.js). Sökningen är en POST för att kundens e-post inte ska hamna i
  // adressen och därmed i åtkomstloggen.
  if(p==='/api/admin/kunder/sok'&&req.method==='POST')return send(res,200,{ok:true,kunder:await Kundhjalp.sok(pool,S.safeText((await body(req,2048)).q,254))});
  const kundMatch=p.match(/^\/api\/admin\/kunder\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/starta-om|\/layout|\/layout\/andra)?$/i);
  if(kundMatch){const workspaceId=kundMatch[1];
    // VISA LAYOUT: bara läsning, samma form som OBS-länkens svar. Se Kundhjalp.layout.
    if(kundMatch[2]==='/layout'){if(req.method!=='GET')return send(res,405,{ok:false,error:'Metoden stöds inte'});
      const vald=u.searchParams.get('overlay');if(vald&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(vald))return send(res,400,{ok:false,error:'Ogiltig layout'});
      const ut=await Kundhjalp.layout(pool,workspaceId,vald?vald.toLowerCase():null,s.user_id);return send(res,ut.status,ut.error?{ok:false,error:ut.error}:{ok:true,...ut.svar},{'cache-control':'no-store'})}
    // RÄTTA EN WIDGET (supportåtkomst). Bara när kunden gett tillgång — se Kundhjalp.andraWidget.
    if(kundMatch[2]==='/layout/andra'){if(req.method!=='POST')return send(res,405,{ok:false,error:'Metoden stöds inte'});
      const d=await body(req,4096),ovid=typeof d.overlayId==='string'?d.overlayId.toLowerCase():'';
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(ovid))return send(res,400,{ok:false,error:'Ogiltig layout'});
      const ut=await Kundhjalp.andraWidget(pool,{workspaceId,overlayId:ovid,version:d.version,widgetId:d.widgetId,atgard:d.atgard,x:d.x,y:d.y,adminId:s.user_id},{putOverlay:GoalRuntime.putOverlayWithGoals,publicera:(w,m)=>GoalSse.publishKonfig(eventBus,w,m)});
      return send(res,ut.status,ut.error?{ok:false,error:ut.error}:{ok:true,...ut.svar},{'cache-control':'no-store'})}
    if(kundMatch[2]){if(req.method!=='POST')return send(res,405,{ok:false,error:'Metoden stöds inte'});
      const ut=await Kundhjalp.startaOm(tx,workspaceId,s.user_id);return send(res,ut.status,ut.error?{ok:false,error:ut.error}:{ok:true})}
    if(req.method!=='GET')return send(res,405,{ok:false,error:'Metoden stöds inte'});
    const f=await Kundhjalp.fakta(pool,workspaceId,{puls:()=>puls.las(workspaceId),obsRader:async()=>ObsMatning.las(await eventBus.connect(),workspaceId)});
    return f?send(res,200,{ok:true,...Kundhjalp.diagnos(f)}):send(res,404,{ok:false,error:'Kontot finns inte'})}
  if(p==='/api/admin/anvandare'&&req.method==='GET')return send(res,200,{ok:true,...(await Anvandarsiffror.anvandarsiffror(pool))});
  // ÅTERSTÄLL TVÅSTEG ÅT EN KUND som tappat både autentiseringsappen och återställningskoderna.
  // Innan den här rutten fanns ingen väg tillbaka alls utom en handskriven UPDATE i produktionens
  // databas. Supportrutinen (docs/SUPPORT_OPERATIONS.md) säger att kunden ska ha mejlat från
  // kontots egen adress — det kontrollerar administratören innan formuläret skickas.
  // FYRA SPÄRRAR, i den ordningen:
  //   1. administratören har själv tvåsteg PÅ och sessionen är verifierad (annars räcker en stulen
  //      admin-kaka för att stänga av skyddet på vilket konto som helst)
  //   2. administratören bekräftar med en FÄRSK kod ur sin egen app (stegvis verifiering)
  //   3. ett skäl måste anges — det hamnar i audit_log
  //   4. det egna kontot kan inte återställas här (då hade spärr 2 varit meningslös)
  // Kunden loggas ut överallt och får ett säkerhetsmejl, så att en obehörig återställning syns.
  // Provas mot riktig Postgres i server/test/mfa-aterstallning-http.test.js.
  if(p==='/api/admin/mfa-aterstallning'&&req.method==='POST'){const d=await body(req);
    if(!s.mfa_enabled_at||!s.mfa_verified_at)return send(res,403,{ok:false,error:'Slå på tvåstegsverifiering på ditt eget konto först'});
    const email=S.safeText(d.email,254).trim().toLowerCase(),skal=S.safeText(d.skal,300).trim();
    if(!email||!email.includes('@'))return send(res,400,{ok:false,error:'Ange kundens e-postadress'});
    if(skal.length<5)return send(res,400,{ok:false,error:'Skriv varför tvåsteg återställs'});
    if(!await tx(c=>checkMfaCode(c,s,d.adminKod)))return send(res,401,{ok:false,error:'Fel kod från din egen autentiseringsapp'});
    const utfall=await tx(async c=>{
      const q=await c.query('SELECT id,email,mfa_enabled_at FROM users WHERE lower(email)=$1 FOR UPDATE',[email]),kund=q.rows[0];
      if(!kund)return{status:404,error:'Inget konto har den e-postadressen'};
      if(String(kund.id)===String(s.user_id))return{status:400,error:'Ditt eget konto kan inte återställas här'};
      if(!kund.mfa_enabled_at)return{status:409,error:'Kontot har inte tvåstegsverifiering påslagen'};
      await c.query("UPDATE users SET mfa_secret_enc=NULL,mfa_enabled_at=NULL,mfa_recovery_hashes='[]'::jsonb WHERE id=$1",[kund.id]);
      const ut=await c.query('DELETE FROM sessions WHERE user_id=$1',[kund.id]);
      await c.query("INSERT INTO audit_log(actor_user_id,action,target_type,target_id,metadata) VALUES($1,'mfa_aterstalld_av_admin','user',$2,$3)",[s.user_id,String(kund.id),JSON.stringify({skal,utloggadeSessioner:ut.rowCount})]);
      await c.query("INSERT INTO notification_outbox(recipient,template,payload,dedupe_key) VALUES($1,'mfa_reset','{}'::jsonb,$2)",[kund.email,`mfa_reset:${kund.id}:${Date.now()}`]);
      return{status:200,email:kund.email,utloggadeSessioner:ut.rowCount}});
    if(utfall.status!==200)return send(res,utfall.status,{ok:false,error:utfall.error});
    return send(res,200,{ok:true,email:utfall.email,utloggadeSessioner:utfall.utloggadeSessioner})}
  // VERIFIERADE TIKTOK-KOPPLINGAR. Frågan den svarar på är EN: bär godkännandet för andra konton
  // än sandboxens testanvändare? Sandbox-nycklarna slapper in exakt ett konto, sa en lista dar
  // BARA det kontot star ar inte ett bevis — och `VYRA_TIKTOK_VERIFIERING_KRAVS=1` far inte sattas
  // forran ett andra handtag dykt upp har. Satts den innan lases varenda kund ute samtidigt.
  // Se docs/tiktok-verifiering.md.
  //
  // Antalet raknas i en EGEN fraga. Att lasa rowCount ur listan hade gett 200 sa fort det fanns
  // fler an sa, och ett tak som ser ut som en summa ar varre an ingen summa alls.
  if(p==='/api/admin/tiktok-verifieringar'&&req.method==='GET'){
    const lista=await pool.query('SELECT tiktok_username,visningsnamn,verifierad_at,active FROM tiktok_connections WHERE verifierad_at IS NOT NULL ORDER BY verifierad_at DESC LIMIT 200');
    const summa=await pool.query('SELECT count(*)::int n FROM tiktok_connections WHERE verifierad_at IS NOT NULL');
    return send(res,200,{ok:true,verifieringar:lista.rows,antal:summa.rows[0].n})}
  // GAVOKATALOGEN. Katalogen postas hit fran en INLOGGAD TikTok-flik — datan gar webblasare -> server
  // och passerar aldrig nagon logg eller nagon transkription. Kroppen far vara stor: 783 gavor med
  // namn och bild ar mer an standardgransen pa 1 MB.
  // REGIONEN AR OBLIGATORISK I KROPPEN. webcast/gift/list/ bar inget regionfalt — uppmatt
  // 2026-08-29 — sa den maste komma fran den kontext som gjorde observationen. Utan den blir raden
  // en global sanning vi inte har tackning for, och da ar 400 ratt svar. Svaret bar RAKNEVERK och
  // regionen, aldrig id:n eller namn.
  // FYRA UTFALL, och statuskoden ska saga vilket. Ett 200/ok:true pa nagot som inte hande ar en
  // tyst logn — de flesta klienter tittar bara pa statuskoden.
  //   400  regionen eller kontrolltalen ar ogiltiga (anroparens fel, innan nagot mats)
  //   422  listan ar tom eller stammer inte med de forvantade kontrolltalen (datat duger inte)
  //   200  seedningen ar komplett och markerad klar
  if(p==='/api/admin/gavokatalog'&&req.method==='POST'){const d=await body(req,8*1024*1024);
    if(!Gavokatalog.giltigRegion(d&&d.region))return send(res,400,{ok:false,error:'Observerad region kravs (verklig ISO 3166-1 alpha-2-kod i versaler)'});
    // KONTROLLTALEN KOMMER ALDRIG UR KROPPEN. Ett falt som foljer med det den ska kontrollera
    // kontrollerar ingenting — en trunkerad lista hade skickats med matchande sankta tal. Att tyst
    // ignorera faltet hade dessutom fatt anroparen att tro att dess tal gallde, sa granslinjen ar
    // uttrycklig: bar kroppen `forvantat` ar anropet fel byggt och avvisas.
    if(d&&Object.prototype.hasOwnProperty.call(d,'forvantat'))return send(res,400,{ok:false,error:'Kontrolltal far inte skickas i kroppen. De kommer fran det granskade seedningskontraktet i server/seedningskontrakt.js'});
    const kontrakt=Seedningskontrakt.for(d.region);
    if(!kontrakt)return send(res,400,{ok:false,error:'Ingen granskad kontrolltalsuppsattning for regionen. Lagg till den i server/seedningskontrakt.js via granskad PR.',regioner:Seedningskontrakt.regioner()});
    // MEDLEMSKAPSBEVISET AR OBLIGATORISKT. Kontrolltalen bevisar bara ANTAL — en lista kan uppfylla
    // 783/779/0 och anda sakna ett id ur den observerade katalogen och bara ett annat i stallet.
    // Ett kontrakt utan digest kan darfor inte seeda alls. Fail-closed, inte "gott nog".
    if(!kontrakt.digest)return send(res,400,{ok:false,error:'Det granskade kontraktet saknar medlemskapsbevis (digest). Mat det och skriv in det i server/seedningskontrakt.js via granskad PR.',region:d.region,matt_at:kontrakt.matt_at});
    const ut=await Gavokatalog.noteraKatalog(pool,d&&d.gifts,{region:d.region,forvantat:kontrakt});
    if(ut.ok)return send(res,200,{ok:true,...ut});
    if(ut.fel==='ogiltiga-kontrolltal')return send(res,400,{ok:false,error:'Det granskade kontraktet ar felformat',...ut});
    return send(res,422,{ok:false,error:ut.fel==='tom-lista'?'Listan ar tom eller felformad':'Mottagna poster stammer inte med de forvantade kontrolltalen',...ut})}
  // Rakneverk, aldrig id:n. Svaret sager HUR MANGA som finns, inte VILKA.
  if(p==='/api/admin/gavokatalog/status'&&req.method==='GET'){const k=await pool.query("SELECT kalla,count(*)::int n FROM gavokatalog GROUP BY kalla");const g=await pool.query("SELECT region,kalla,count(*)::int n FROM gavoobservation GROUP BY region,kalla ORDER BY region,kalla");const sd=await pool.query("SELECT DISTINCT ON (region) region,status='klar' AS klar,antal_poster,antal_unika,klar_at FROM gavoseedning ORDER BY region,klar_at DESC NULLS LAST");const r=await pool.query("SELECT rule_key,status,count(*)::int n FROM gavoregel GROUP BY rule_key,status");return send(res,200,{ok:true,katalog:k.rows,regioner:g.rows,seedningar:sd.rows,regler:r.rows})}
  // Manuell befordran for en identitet som bevisats pa annat satt. Kraver att gavan finns i
  // katalogen — ett id vi aldrig sett kan inte pekas ut som verifierat.
  const verifieraRegel=p.match(/^\/api\/admin\/gavoregel\/([A-Za-z0-9_:-]{1,160})\/verifiera$/i);
  if(verifieraRegel&&req.method==='POST'){const ruleKey=Regelnycklar.validera(decodeURIComponent(verifieraRegel[1]));if(!ruleKey)return send(res,400,{ok:false,error:'Okänd regelnyckel'});const d=await body(req);const ut=await Gavokatalog.verifiera(pool,ruleKey,String(d&&d.giftId||''));return ut.ok?send(res,200,{ok:true}):send(res,409,{ok:false,skal:ut.skal})}
  // ATERKALLA. Statusen blir 'inaktiverad', inte raderad: historiken om vad som en gang godkandes
  // ar sjalva poangen med en mansklig grind. Posten slutar matcha i samma andetag.
  const inaktiveraRegel=p.match(/^\/api\/admin\/gavoregel\/([A-Za-z0-9_:-]{1,160})\/inaktivera$/i);
  if(inaktiveraRegel&&req.method==='POST'){const ruleKey=Regelnycklar.validera(decodeURIComponent(inaktiveraRegel[1]));if(!ruleKey)return send(res,400,{ok:false,error:'Okänd regelnyckel'});const d=await body(req);const ut=await Gavokatalog.inaktivera(pool,ruleKey,String(d&&d.giftId||''));return ut.ok?send(res,200,{ok:true}):send(res,409,{ok:false,skal:ut.skal})}
  // KANDIDATLISTAN. Enda stallet dar id:n lamnar servern — utan den kan ingen manniska se vad som
  // vantar pa godkannande. Bara plattformsadministrator nar hit; blocket ovan har redan 403:at alla
  // andra. Bar aldrig avsandare: kallorna ar hashade och raknas bara.
  const kandidatLista=p.match(/^\/api\/admin\/gavoregel\/([A-Za-z0-9_:-]{1,160})\/kandidater$/i);
  if(kandidatLista&&req.method==='GET'){const ruleKey=Regelnycklar.validera(decodeURIComponent(kandidatLista[1]));if(!ruleKey)return send(res,400,{ok:false,error:'Okänd regelnyckel'});const reg=Gavokatalog.giltigRegion(u.searchParams.get('region'));if(!reg)return send(res,400,{ok:false,error:'?region kravs — attributen skiljer sig mellan regioner'});return send(res,200,{ok:true,region:reg,kandidater:await Gavokatalog.kandidater(pool,ruleKey,{region:reg})})}
  // TA BORT HELT, for en rad som inte ska finnas i historiken alls. Kallorna kaskaderar med.
  const taBortRegel=p.match(/^\/api\/admin\/gavoregel\/([A-Za-z0-9_:-]{1,160})\/([^/]{1,160})$/i);
  if(taBortRegel&&req.method==='DELETE'&&!['verifiera','inaktivera','kandidater'].includes(taBortRegel[2].toLowerCase())){const ruleKey=Regelnycklar.validera(decodeURIComponent(taBortRegel[1]));if(!ruleKey)return send(res,400,{ok:false,error:'Okänd regelnyckel'});const ut=await Gavokatalog.taBort(pool,ruleKey,decodeURIComponent(taBortRegel[2]));return ut.ok?send(res,200,{ok:true}):send(res,404,{ok:false,skal:ut.skal})}
  return send(res,404,{ok:false,error:'Adminfunktionen saknas'})}
  // SUPPORTÅTKOMST: kunden ger, ser och tar tillbaka supportens rätt att rätta layouten (Kundhjalp).
  // Alla i arbetsytan ser läget; bara ägare och administratörer ger eller tar bort tillgången.
  const supportAtkomstRoute=p.match(/^\/api\/workspaces\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/support-access$/i);if(supportAtkomstRoute){const workspaceId=supportAtkomstRoute[1].toLowerCase();if(!await membership(s.user_id,workspaceId,req.method==='GET'?['owner','admin','editor','viewer']:['owner','admin']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(req.method==='GET')return send(res,200,{ok:true,...await Kundhjalp.tillgangForKund(pool,workspaceId)},{'cache-control':'no-store'});if(req.method==='POST')return send(res,201,{ok:true,aktiv:await Kundhjalp.geTillgang(tx,workspaceId,s.user_id),andringar:[]});if(req.method==='DELETE')return send(res,200,{ok:true,borttagen:await Kundhjalp.tabortTillgang(tx,workspaceId,s.user_id)});return send(res,405,{ok:false,error:'Metoden stöds inte'})}
  const billingRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/billing(?:\/(checkout|portal|cancel|resume))?$/i);if(billingRoute){const workspaceId=billingRoute[1],action=billingRoute[2];if(!await membership(s.user_id,workspaceId,action?['owner']:['owner','admin']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(req.method==='GET'&&!action)return send(res,200,{ok:true,...await Billing.entitlement(pool,workspaceId),usage:await Billing.usage(pool,workspaceId),offer:{name:'VYRA Premium',monthlyUsd:15,trialDays:3,renewsAutomatically:true}});if(req.method==='POST'&&action==='checkout'){const url=await Billing.checkout(pool,{workspaceId,email:s.email,name:s.display_name,origin:ORIGIN});return send(res,200,{ok:true,url})}if(req.method==='POST'&&action==='portal')return send(res,200,{ok:true,url:await Billing.portal(pool,workspaceId,ORIGIN)});if(req.method==='POST'&&(action==='cancel'||action==='resume'))return send(res,200,{ok:true,...await Billing.setCancellation(pool,workspaceId,action==='cancel')});return send(res,405,{ok:false,error:'Metoden stöds inte'})}
  const mediaQuota=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/media$/i);if(mediaQuota&&req.method==='POST'){const request=await body(req),ent=await Billing.entitlement(pool,mediaQuota[1]),used=await Billing.usage(pool,mediaQuota[1]);if(used.mediaBytes+Number(request.size||0)>ent.limits.mediaBytes)return send(res,402,{ok:false,error:`Media-kvoten för ${ent.plan} är full`})}
  const overlayQuota=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/overlays$/i);if(overlayQuota&&req.method==='POST'){const ent=await Billing.entitlement(pool,overlayQuota[1]),used=await Billing.usage(pool,overlayQuota[1]);if(used.overlays>=ent.limits.overlays)return send(res,402,{ok:false,error:`Overlay-kvoten för ${ent.plan} är full`});const request=await body(req,5*1024*1024);if(Array.isArray(request.state?.widgets)&&request.state.widgets.length>ent.limits.widgets)return send(res,402,{ok:false,error:`Planen ${ent.plan} tillåter högst ${ent.limits.widgets} widgets`})}
  // GÅVOR PER SÄNDNING för Studion (kampanj-gavor.js). OBS-länken får samma tal med sin layout; Studion
  // frågar här när den öppnas, så att en Studio som startas mitt i sändningen visar rätt kampanjtal.
  const gavoRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/gift-counts$/i);if(gavoRoute){if(req.method!=='GET')return send(res,405,{ok:false,error:'Metoden stöds inte'});if(!await membership(s.user_id,gavoRoute[1],['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});const g=await KampanjGavor.readCounts(pool,gavoRoute[1]);return send(res,200,{ok:true,sessionId:g.sessionId,giftCounts:g.counts})}
  const mediaRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/media(?:\/([0-9a-f-]+))?(?:\/(complete))?$/i);if(mediaRoute){const[,workspaceId,assetId,complete]=mediaRoute;if(!await membership(s.user_id,workspaceId,req.method==='GET'?['owner','admin','editor','viewer']:['owner','admin','editor']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(req.method==='GET'&&!assetId){const q=await pool.query("SELECT id,original_name,content_type,size_bytes,status,created_at,ready_at FROM media_assets WHERE workspace_id=$1 AND status<>'deleted' ORDER BY created_at DESC LIMIT 250",[workspaceId]);return send(res,200,{ok:true,assets:q.rows})}if(req.method==='POST'&&!assetId){const meta=validateMedia(await body(req)),id=crypto.randomUUID(),key=mediaStorage.key(workspaceId,id,meta.extension);await pool.query('INSERT INTO media_assets(id,workspace_id,uploaded_by,object_key,original_name,content_type,size_bytes,sha256) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,workspaceId,s.user_id,key,meta.originalName,meta.contentType,meta.size,meta.sha256]);try{const uploadUrl=await objectBreaker.run(()=>mediaStorage.uploadUrl(key,meta));return send(res,201,{ok:true,asset:{id,status:'pending',...meta},uploadUrl,expiresIn:600,requiredHeaders:mediaStorage.requiredHeaders(meta)})}catch(error){await pool.query("UPDATE media_assets SET status='deleted',deleted_at=now() WHERE id=$1",[id]);throw error}}if(assetId&&complete&&req.method==='POST'){const q=await pool.query("SELECT * FROM media_assets WHERE id=$1 AND workspace_id=$2 AND status='pending'",[assetId,workspaceId]),asset=q.rows[0];if(!asset)return send(res,404,{ok:false,error:'Uppladdningen saknas eller är redan slutförd'});const valid=await objectBreaker.run(()=>mediaStorage.verify(asset.object_key,{size:Number(asset.size_bytes),contentType:asset.content_type,sha256:asset.sha256}));if(!valid){await mediaStorage.remove(asset.object_key).catch(()=>{});await pool.query("UPDATE media_assets SET status='deleted',deleted_at=now() WHERE id=$1",[assetId]);return send(res,422,{ok:false,error:'Filens storlek, typ eller kontrollsumma stämmer inte'})}if(!await objectBreaker.run(()=>mediaStorage.typeMatches(asset.object_key,asset.content_type))){await mediaStorage.remove(asset.object_key).catch(()=>{});await pool.query("UPDATE media_assets SET status='deleted',deleted_at=now() WHERE id=$1",[assetId]);return send(res,422,{ok:false,error:'Filens innehåll är inte den filtyp som angavs'})}const status=process.env.MEDIA_EXTERNAL_SCAN==='true'?'quarantined':'ready',ready=status==='ready'?new Date():null;await pool.query('UPDATE media_assets SET status=$1,ready_at=$2 WHERE id=$3',[status,ready,assetId]);return send(res,200,{ok:true,asset:{id:assetId,status}})}if(assetId&&!complete&&req.method==='GET'){const q=await pool.query("SELECT * FROM media_assets WHERE id=$1 AND workspace_id=$2 AND status IN ('ready','quarantined')",[assetId,workspaceId]),asset=q.rows[0];if(!asset||(asset.status==='quarantined'&&process.env.MEDIA_EXTERNAL_SCAN==='true'))return send(res,404,{ok:false,error:'Media saknas eller är inte godkänd'});if(asset.status==='quarantined'){if(!await objectBreaker.run(()=>mediaStorage.typeMatches(asset.object_key,asset.content_type)))return send(res,404,{ok:false,error:'Media saknas eller är inte godkänd'});await pool.query("UPDATE media_assets SET status='ready',ready_at=now() WHERE id=$1 AND status='quarantined'",[assetId])}const url=await objectBreaker.run(()=>mediaStorage.readUrl(asset.object_key));return send(res,200,{ok:true,url,expiresIn:mediaStorage.cdn?null:300})}if(assetId&&!complete&&req.method==='DELETE'){const q=await pool.query("UPDATE media_assets SET status='deleted',deleted_at=now() WHERE id=$1 AND workspace_id=$2 AND status<>'deleted' RETURNING object_key",[assetId,workspaceId]);if(!q.rowCount)return send(res,404,{ok:false,error:'Media saknas'});await objectBreaker.run(()=>mediaStorage.remove(q.rows[0].object_key));return send(res,200,{ok:true})}return send(res,405,{ok:false,error:'Metoden stöds inte'})}
  // Studio's own goal stream. The workspace stream below stays exactly as it is — raw events only,
  // no frames — because a frame belongs to one overlay and a workspace-level connection cannot say
  // which. This route can: the overlay is named in the path, the caller is a signed-in member of the
  // workspace, and the id is then confirmed to BE in that workspace before anything is opened. The
  // scope handed to openEventStream is the row's own id, from the database, so a valid-looking id
  // that belongs somewhere else never becomes a subscription — it is a 404.
  //
  // Same filter, same frames: GoalSse.sseChunk() is what writes, exactly as it does for an OBS link.
  const overlayStream=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/overlays\/([0-9a-f-]+)\/events\/stream$/i);
  if(overlayStream){const[,workspaceId,overlayId]=overlayStream;
    if(req.method!=='GET')return send(res,405,{ok:false,error:'Metoden stöds inte'});
    if(!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});
    const scoped=await pool.query('SELECT id FROM overlays WHERE id=$1 AND workspace_id=$2',[overlayId,workspaceId]);
    if(!scoped.rows[0])return send(res,404,{ok:false,error:'Overlay saknas'});
    await openEventStream(req,res,u,workspaceId,null,scoped.rows[0].id);return}
  const eventStream=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/events\/stream$/i);if(eventStream&&req.method==='GET'){const workspaceId=eventStream[1];if(!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});await openEventStream(req,res,u,workspaceId);return}
  // SUPPORTERKORTET (2026-11-01): en givares livstid, dagshistorik och streamerns egna anteckningar.
  // GET for alla medlemmar; PUT (anteckning, fodelsedag) bara for ager/admin/redigerare och passerar
  // den gemensamma session-raden ovan MED CSRF-krav. Varje fraga avgransas av arbetsyta, nuvarande
  // TikTok-konto och givarens id (stats-read.js).
  const supporterRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/stats\/supporters\/([^/]+)$/i);
  if(supporterRoute){
    const workspaceId=supporterRoute[1];
    if(!['GET','PUT'].includes(req.method))return send(res,405,{ok:false,error:'Metoden stöds inte'});
    const roles=req.method==='GET'?['owner','admin','editor','viewer']:['owner','admin','editor'];
    if(!await membership(s.user_id,workspaceId,roles))return send(res,403,{ok:false,error:'Behörighet saknas'});
    let viewerId;try{viewerId=decodeURIComponent(supporterRoute[2])}catch{return send(res,400,{ok:false,error:'Ogiltig supporter'})}
    if(!viewerId||viewerId.length>80)return send(res,400,{ok:false,error:'Ogiltig supporter'});
    try{
      if(req.method==='PUT')return send(res,200,await statsReader.saveSupporter(workspaceId,viewerId,await body(req)),{'cache-control':'no-store'});
      const supporter=await statsReader.supporter(workspaceId,viewerId);
      return send(res,supporter?200:404,supporter?{ok:true,supporter}:{ok:false,error:'Supportern saknas'},{'cache-control':'no-store'});
    }catch(error){return send(res,error.status||500,{ok:false,error:error.status?error.message:'Supporterkortet kunde inte hämtas'},{'cache-control':'no-store'})}
  }
  // Historiken bakom "All time" pa framsidan. GET, sa den passerar den gemensamma session-raden
  // ovan utan CSRF-krav — den laser och andrar ingenting.
  //
  // Alla roller far lasa, aven 'viewer': det ar samma siffror som redan visas pa overlayen under
  // sandning, bara summerade over tid.
  // GIVARENS SPARADE PROFILBILD (profilbilder.js). Kräver inloggning — kakan följer med <img> — men
  // ingen viss arbetsyta: bilden är TikTok-användarens offentliga profilbild, en per användare.
  const profilbildRoute=p.match(/^\/api\/profilbild\/([^/]+)$/);
  if(profilbildRoute&&req.method==='GET'){
    let viewerId;try{viewerId=decodeURIComponent(profilbildRoute[1])}catch{return send(res,400,{ok:false,error:'Ogiltig givare'})}
    const rad=await profilbilder.lasa(viewerId).catch(()=>null);
    if(!rad)return send(res,404,{ok:false,error:'Ingen sparad profilbild'},{'cache-control':'private, max-age=300'});
    res.writeHead(200,{'content-type':rad.mime,'content-length':rad.bild.length,'cache-control':'private, max-age=86400','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'"});
    return res.end(rad.bild);
  }
  const statsRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/stats$/i);
  if(statsRoute&&req.method==='GET'){
    const workspaceId=statsRoute[1];
    if(!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});
    // Perioden ar en uppraknad mangd i stats-read.js — ett okant varde faller tillbaka pa 'all'
    // i stallet for att bli ett 400. En periodvaljare ska inte kunna ge en trasig sida.
    const ut=await statsReader.sammanfattning(workspaceId,u.searchParams.get('period')||'all');
    return send(res,200,{ok:true,...ut},{'cache-control':'no-store'});
  }
  const ttsVoicesRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/tts\/voices$/i);if(ttsVoicesRoute&&req.method==='GET'){const workspaceId=ttsVoicesRoute[1];if(!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});try{return send(res,200,{ok:true,voices:await TTS.listVoices(u.searchParams.get('languageCode')||'')})}catch(error){return send(res,error.status||500,{ok:false,error:error.message})}}
  const musikRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/musik\/youtube$/i);if(musikRoute&&req.method==='GET'){const workspaceId=musikRoute[1];if(!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(await rateLimiter.exceeded(`musik-youtube:${workspaceId}`,MUSIK_RATE_LIMIT,MUSIK_RATE_WINDOW_SECONDS))return send(res,429,{ok:false,error:'För många låtönskningar just nu — vänta en stund'});try{return send(res,200,{ok:true,lat:await Musik.sokYoutube(u.searchParams.get('q'))})}catch(error){return send(res,error.status||500,{ok:false,error:error.message})}}
  const ttsSynthRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/tts\/synthesize$/i);if(ttsSynthRoute&&req.method==='POST'){const workspaceId=ttsSynthRoute[1];if(!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(await rateLimiter.exceeded(`tts-synth:${workspaceId}`,TTS_SYNTH_RATE_LIMIT,TTS_SYNTH_RATE_WINDOW_SECONDS))return send(res,429,{ok:false,error:'För många TTS-förfrågningar just nu — vänta en stund'});const d=await body(req);try{const ljud=await TTS.synthesizeMedTyp({text:d.text,languageCode:d.languageCode,voiceName:d.voiceName,speed:d.speed,pitch:d.pitch});puls.ttsOk(workspaceId);return send(res,200,{ok:true,...ljud})}catch(error){puls.ttsFel(workspaceId,error.message);return send(res,error.status||500,{ok:false,error:error.message})}}
  // Deliberately eventBus.publish() and NOT the ingest path: a test event is for looking at, and it
  // must never touch a persistent goal. Someone trying out widget designs would otherwise run their
  // real follower goal up with fake events and have no way to tell which part of the number was
  // real. Nothing here writes to Postgres — no applyEvent, no claim, no frame — and
  // studio-goal-stream.test.js fails if that ever changes.
  const testEventRoute=p.match(/^\/api\/test\/event\/([0-9a-f-]+)$/i);if(testEventRoute&&req.method==='POST'){const workspaceId=testEventRoute[1];if(!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});const d=await body(req).catch(()=>({})),testEvent=buildTestEvent(d.type,d),out=await eventBus.publish(workspaceId,testEvent);if(!out.duplicate)metrics.event(out.event.type);return send(res,202,{success:true,test:true,duplicate:out.duplicate,event:out.event})}
  // ▶ TESTA WIDGET I OBS (overlay-testspel.js). Bara nar ingen sandning pagar: tittarna far aldrig se
  // exempelnamn. Servern ar domaren, inte klienten. Med sandningsidentiteten pa ar en aktiv session
  // svaret; annars vet servern bara att ingen TikTok-anslutning ar aktiv - en aktiv anslutning utan
  // session ar OKAND och behandlas som live. Stopp slapps alltid igenom (att stoppa ar ofarligt).
  // Pub/sub via GoalSse.publishTestspel: ingen livehandelse, inget i streamen, ingen skrivning.
  const testspelRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/testspel$/i);if(testspelRoute&&req.method==='POST'){const workspaceId=testspelRoute[1];if(!await membership(s.user_id,workspaceId,['owner','admin','editor']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(await rateLimiter.exceeded(`testspel:${workspaceId}`,120,60))return send(res,429,{ok:false,error:'För många test just nu — vänta en stund'});const d=await body(req).catch(()=>({}));let lage='okand';try{if(process.env.VYRA_SANDNINGSIDENTITET==='1')lage=(await StreamSessions.aktivSession({workspaceId}))?'live':'inte-live';else{const r=await pool.query('SELECT active FROM tiktok_connections WHERE workspace_id=$1 AND active=true LIMIT 1',[workspaceId]);lage=r.rows.length?'okand':'inte-live'}}catch{lage='okand'}if(d.atgard!=='stoppa'&&lage!=='inte-live')return send(res,409,{ok:false,lage});const ok=await GoalSse.publishTestspel(eventBus,workspaceId,d);return send(res,ok?202:400,{ok,lage})}
  // SPOTIFY-LÅTÖNSKNINGAR I OBS (latonskningar.js). Studion läser Spotify med sin egen inloggning och skickar
  // bara låtdata hit; servern vitlistar fälten (GoalSse.spotifyRam) och lägger dem på workspace-kanalen till
  // overlayn. Aldrig ingest, aldrig en livehändelse, aldrig en token. Bara medlemmar som får redigera.
  const spotifyVisningRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/spotify-visning$/i);if(spotifyVisningRoute&&req.method==='POST'){const workspaceId=spotifyVisningRoute[1];if(!await membership(s.user_id,workspaceId,['owner','admin','editor']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(await rateLimiter.exceeded(`spotify-visning:${workspaceId}`,30,60))return send(res,429,{ok:false,error:'För många uppdateringar just nu'});const d=await body(req).catch(()=>({}));const ok=await GoalSse.publishSpotify(eventBus,workspaceId,d);return send(res,ok?202:400,{ok})}
  // VIEWER SHOWCASE I OBS (viewer-showcase.js). Streamern eller en moderator med redigeringsrätt väljer en
  // tittare i studion; servern vitlistar fälten (GoalSse.showcaseRam) och lägger beskedet på overlayns ström.
  // Aldrig ingest och aldrig en livehändelse: inget räknas, inget sparas, inga Actions triggas.
  const showcaseRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/showcase$/i);if(showcaseRoute&&req.method==='POST'){const workspaceId=showcaseRoute[1];if(!await membership(s.user_id,workspaceId,['owner','admin','editor']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(await rateLimiter.exceeded(`showcase:${workspaceId}`,20,60))return send(res,429,{ok:false,error:'För många presentationer just nu — vänta en stund'});const d=await body(req).catch(()=>({}));const ok=await GoalSse.publishShowcase(eventBus,workspaceId,d);return send(res,ok?202:400,{ok})}
  // ADMINISTRATIV ATEROPPNING AV ETT STANGT RUM. Ligger efter den gemensamma sessionsraden och
  // arver darfor husets bada skydd: den globala sameOrigin-sparren (403 'Origin nekad' fore allt
  // annat) och CSRF-kravet pa icke-GET (session() returnerar null utan giltig x-vyra-csrf -> 401).
  // Flaggan kontrolleras forst i hanteraren: fail-closed, 503 och noll skrivningar.
  // Aktoren ar sessionens anvandare - bodyn tillfragas aldrig om vem som agerar.
  const reopenRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/stream-rooms\/([^/]+)\/reopen$/i);
  if(reopenRoute&&req.method==='POST'){
    if(process.env.VYRA_SANDNINGSIDENTITET!=='1')return send(res,503,{ok:false,error:'Sändningsidentiteten är inte aktiverad'});
    const workspaceId=reopenRoute[1];
    if(!await membership(s.user_id,workspaceId,['owner','admin']))return send(res,403,{ok:false,error:'Behörighet saknas'});
    const d=await body(req);
    const ut=await StreamSessions.tillatRumIgen({workspaceId,roomId:reopenRoute[2],actorUserId:s.user_id,skal:d?.reason});
    return send(res,201,{ok:true,...ut});
  }
  const tokenRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/overlays\/([0-9a-f-]+)\/access-tokens(?:\/([0-9a-f-]+))?$/i);if(tokenRoute){const[,workspaceId,overlayId,tokenId]=tokenRoute;if(!await membership(s.user_id,workspaceId,['owner','admin']))return send(res,403,{ok:false,error:'Endast ägare och administratörer kan hantera OBS-länkar'});const exists=await pool.query('SELECT 1 FROM overlays WHERE id=$1 AND workspace_id=$2',[overlayId,workspaceId]);if(!exists.rowCount)return send(res,404,{ok:false,error:'Overlay saknas'});if(req.method==='GET'&&!tokenId){const q=await pool.query('SELECT id,label,created_at,expires_at,last_used_at,revoked_at FROM overlay_access_tokens WHERE overlay_id=$1 ORDER BY created_at DESC',[overlayId]);return send(res,200,{ok:true,tokens:q.rows})}if(req.method==='POST'&&!tokenId){if(franWebblasare(req))return send(res,403,{ok:false,error:'Länken till OBS och TikTok LIVE Studio finns i VYRA-appen',appKravs:true});const d=await body(req),raw=S.token(32),label=S.safeText(d.label||'OBS',80)||'OBS',days=d.expiresInDays==null?null:Math.max(1,Math.min(365,Number(d.expiresInDays)||30)),expires=days?new Date(Date.now()+days*86400000):null,q=await pool.query('INSERT INTO overlay_access_tokens(overlay_id,token_hash,label,created_by,expires_at) VALUES($1,$2,$3,$4,$5) RETURNING id,label,created_at,expires_at',[overlayId,S.digest(raw),label,s.user_id,expires]);await pool.query("INSERT INTO audit_log(workspace_id,actor_user_id,action,target_type,target_id,metadata) VALUES($1,$2,'overlay_token_created','overlay',$3,$4)",[workspaceId,s.user_id,overlayId,{tokenId:q.rows[0].id,label}]);return send(res,201,{ok:true,token:q.rows[0],accessToken:raw,overlayUrl:`${ORIGIN}/overlay.html?access=${encodeURIComponent(raw)}`})}if(req.method==='DELETE'&&tokenId){const q=await pool.query('UPDATE overlay_access_tokens SET revoked_at=now() WHERE id=$1 AND overlay_id=$2 AND revoked_at IS NULL RETURNING id',[tokenId,overlayId]);if(!q.rowCount)return send(res,404,{ok:false,error:'Länken saknas eller är redan spärrad'});await pool.query("INSERT INTO audit_log(workspace_id,actor_user_id,action,target_type,target_id,metadata) VALUES($1,$2,'overlay_token_revoked','overlay',$3,$4)",[workspaceId,s.user_id,overlayId,{tokenId}]);return send(res,200,{ok:true})}return send(res,405,{ok:false,error:'Metoden stöds inte'})}
  // STREAM DECK-MOLNVÄGEN, streamerns egen sida. Generera en parkopplingskod, lista de enheter som
  // parkopplat sig, och spärra en enhet. Editor räcker: att koppla sin egen Stream Deck är att styra
  // sin studio, inte att administrera arbetsytan. Koden visas EN gång; den lagras bara som hash.
  const sdRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/streamdeck\/(pairings|devices)(?:\/([0-9a-f-]+))?$/i);
  if(sdRoute){
    const[,workspaceId,gren,deviceId]=sdRoute;
    if(!await membership(s.user_id,workspaceId,['owner','admin','editor']))return send(res,403,{ok:false,error:'Behörighet saknas'});
    if(gren==='pairings'&&req.method==='POST'){const d=await body(req).catch(()=>({})),ut=await Streamdeck.skapaKod(workspaceId,s.user_id);return send(res,201,{ok:true,kod:ut.kod,expiresAt:ut.expiresAt})}
    if(gren==='devices'&&req.method==='GET'&&!deviceId)return send(res,200,{ok:true,enheter:await Streamdeck.listaEnheter(workspaceId)});
    if(gren==='devices'&&req.method==='DELETE'&&deviceId){const bort=await Streamdeck.taBort(deviceId,workspaceId);return bort?send(res,200,{ok:true}):send(res,404,{ok:false,error:'Enheten saknas eller är redan spärrad'})}
    return send(res,405,{ok:false,error:'Metoden stöds inte'});
  }
  // TikTok-anslutning per workspace. Skriver raden som tiktok-bridge/connection-manager.js pollar
  // (SELECT ... WHERE active = true) och startar/stoppar en bridge-process for. Det ar den enda
  // vagen in i tiktok_connections — tabellen fanns men ingenting fyllde den fore detta.
  // STARTAR ETT VERIFIERINGSVARV. Svarar med TikToks egen URL — klienten skickar dit webblasaren.
  // Rollkravet ar samma som for att SKRIVA en koppling: att verifiera ar att andra vilken sandning
  // workspacet laser, inte att titta pa den.
  const tikVerif=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/tiktok-verifiering$/i);
  if(tikVerif){const workspaceId=tikVerif[1];
    if(req.method!=='POST')return send(res,405,{ok:false,error:'Metoden stods inte'});
    if(!await membership(s.user_id,workspaceId,['owner','admin','editor']))return send(res,403,{ok:false,error:'Behorighet saknas'});
    if(!TIKTOK_CLIENT_KEY||!TIKTOK_CLIENT_SECRET)return send(res,503,{ok:false,error:'TikTok-verifiering ar inte konfigurerad pa servern'});
    const {verifierare,utmaning}=TikTokVerifiering.pkce(),state=S.token(32);
    // Varvet maste overleva mellan tva HTTP-anrop som kan traffa OLIKA Railway-instanser, sa det
    // bor i databasen och inte i minnet. Verifieraren forseglas: lacker tabellen ska den inte
    // racka for att slutfora nagon annans varv.
    await pool.query('INSERT INTO tiktok_verifieringsforsok(state,workspace_id,user_id,kodverifierare_enc,expires_at) VALUES($1,$2,$3,$4,now()+make_interval(secs=>$5))',
      [state,workspaceId,s.user_id,Vault.seal(verifierare),TIKTOK_VARV_SEKUNDER]);
    // Stadar bort gamla varv i samma andetag — en egen kron-rutt for tio minuter gamla rader vore
    // en till sak som kan sluta kora utan att nagon marker det.
    await pool.query('DELETE FROM tiktok_verifieringsforsok WHERE expires_at<now()-interval \'1 day\'').catch(()=>{});
    return send(res,201,{ok:true,url:TikTokVerifiering.byggAuktoriseringsUrl({clientKey:TIKTOK_CLIENT_KEY,redirectUri:TIKTOK_REDIRECT,state,kodutmaning:utmaning})});}
  // ANSLUT NU. Sandaren vill inte vanta ut bryggans egen ateranslutningscykel (~30 s i snitt,
  // 72 s som mest — uppmatt 2026-09-18). Servern och bryggmanagern ar tva olika Railway-tjanster,
  // sa vagen dit gar via databasen: vi satter en tidsstampel, managern ser den pa sin nasta tick.
  //
  // STRYPT MED FLIT. Varje omstart ar en ny anslutning mot TikTok, och TikTok stryper den som
  // ansluter for ofta — klienten kanner redan igen ett rate limit-skal i studio-live.js. En knapp
  // som gar att halla nere hade darfor kunnat stanga ute sandaren fran sin egen sandning.
  // Fonstret ligger i SQL-satsen, inte i en if-sats: tva samtidiga anrop maste tavla om samma rad.
  const tikNu=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/tiktok-connection\/anslut-nu$/i);
  if(tikNu){const workspaceId=tikNu[1];
    if(req.method!=='POST')return send(res,405,{ok:false,error:'Metoden stods inte'});
    if(!await membership(s.user_id,workspaceId,['owner','admin','editor']))return send(res,403,{ok:false,error:'Behorighet saknas'});
    const q=await pool.query(
      "UPDATE tiktok_connections SET omstart_begard_at=now() WHERE workspace_id=$1 AND active=true "+
      "AND (omstart_begard_at IS NULL OR omstart_begard_at < now() - interval '20 seconds') RETURNING omstart_begard_at",[workspaceId]);
    if(!q.rowCount){
      const finns=await pool.query('SELECT active FROM tiktok_connections WHERE workspace_id=$1',[workspaceId]);
      if(!finns.rowCount||!finns.rows[0].active)return send(res,409,{ok:false,error:'Inget TikTok-konto ar anslutet'});
      return send(res,429,{ok:false,error:'Du bad precis om en anslutning. Vanta nagon sekund innan du forsoker igen.'});
    }
    return send(res,202,{ok:true,begard:q.rows[0].omstart_begard_at});}
  const tikMatch=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/tiktok-connection$/i);
  if(tikMatch){const workspaceId=tikMatch[1];
    if(!await membership(s.user_id,workspaceId,req.method==='GET'?['owner','admin','editor','viewer']:['owner','admin','editor']))
      return send(res,403,{ok:false,error:'Behorighet saknas'});
    if(req.method==='GET'){const q=await pool.query('SELECT tiktok_username,active,updated_at,verifierad_at,visningsnamn,avatar_url FROM tiktok_connections WHERE workspace_id=$1',[workspaceId]);
      // verifieringKravs foljer med sa klienten kan dolja fritextfaltet utan att gissa serverns lage.
      const svar={ok:true,connection:q.rows[0]||null,verifieringKravs:TIKTOK_VERIFIERING_KRAVS};
      // PAGAENDE SANDNING. live:start gar ut en enda gang, sa den som oppnar Studion mitt i en sandning
      // maste fa veta det har. Faller fragan utelamnas faltet: klienten ror da inget.
      if(process.env.VYRA_SANDNINGSIDENTITET==='1'){try{svar.session=await StreamSessions.aktivSession({workspaceId})}catch(_){}}
      return send(res,200,svar)}
    if(req.method==='PUT'){const d=await body(req,4096),username=S.normalizeTikTokUsername(d.username);
      // FLAGGAN. Nar den ar satt finns bara EN vag in i tiktok_connections: en verifierad
      // TikTok-inloggning. Spärren sitter HÄR och inte bara i UI:t — ett dolt formularfalt ar
      // ingen spärr, och rutten ar anropbar utan var egen klient.
      if(TIKTOK_VERIFIERING_KRAVS)return send(res,403,{ok:false,verifieringKravs:true,
        error:'Anvandarnamnet maste verifieras med TikTok. Tryck "Verifiera med TikTok" och logga in med kontot du gar live med.'});
      if(!username)return send(res,400,{ok:false,error:'Ogiltigt TikTok-anvandarnamn'});
      // Capacity is refused HERE, not silently in the fleet manager. The manager caps concurrent
      // bridges at MAX_BRIDGES, but it only ever sees a row that was already written — so without
      // this the user pressed Connect, got a success response, and then nothing ever happened with
      // no explanation anywhere they could see. An internal queue is not feedback.
      // Re-activating a workspace that already holds a row is always allowed: it occupies its slot
      // already, so it can never push the fleet past the limit.
      const limit=Number(process.env.MAX_BRIDGES||5);
      // The whole decision is one transaction: see server/capacity-gate.js for why the check and
      // the write cannot be separate queries, and why it counts accounts rather than rows.
      const decision=await tx(c=>decideTikTokCapacity(c,{workspaceId,username,limit}));
      if(decision.refused==='duplicate')return send(res,409,{ok:false,error:decision.error});
      if(decision.refused==='capacity')return send(res,503,{ok:false,capacity:{inUse:decision.inUse,limit},error:decision.error});
      return send(res,200,{ok:true,connection:decision.connection})}
    if(req.method==='DELETE'){await pool.query('UPDATE tiktok_connections SET active=false,updated_at=now() WHERE workspace_id=$1',[workspaceId]);
      return send(res,200,{ok:true,connection:null})}
    return send(res,405,{ok:false,error:'Metoden stods inte'})}
  // The goal API for a signed-in member. Both ids come from the URL, and neither is trusted on its
  // own: the workspace decides whether this user may be here at all, and the overlay is looked up
  // WITH that workspace, so an overlay id from somewhere else is a 404 rather than a way in. The
  // widget is then resolved inside that overlay's own layout state — a widget id belonging to
  // another overlay does not exist here, whichever overlay id it is paired with.
  // GAVOIDENTITETENS LARLAGE. Att armera, bekrafta eller avbryta ar att ANDRA hur en regel
  // beter sig — darfor samma roller som en redigering, inte som en lasning.
  const larRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/gift-identity\/([A-Za-z0-9_:-]{1,160})(?:\/(armera|bekrafta|avbryt))?$/i);
  if(larRoute){const[,workspaceId,raNyckel,handling]=larRoute;
    // SERVERN AGER NYCKELN. Regexen slapper igenom tecknen; formen avgors av Regelnycklar.validera,
    // som bara kanner igen 'heart_me' och 'gift_campaign:<widgetId>:<slot>'. En fritt vald strang
    // fran webblasaren skulle skapa en EGEN lada: Studio larde in i en, regeln fragade en annan,
    // och widgeten stod pa noll utan felkod. 400 ar ratt svar - det ar ett trasigt anrop.
    const ruleKey=Regelnycklar.validera(decodeURIComponent(raNyckel));
    if(!ruleKey)return send(res,400,{ok:false,error:'Okänd regelnyckel'});
    const roles=req.method==='GET'?['owner','admin','editor','viewer']:['owner','admin','editor'];
    if(!await membership(s.user_id,workspaceId,roles))return send(res,403,{ok:false,error:'Behörighet saknas'});
    if(req.method==='GET'&&!handling)return send(res,200,{ok:true,...await Gavoidentitet.status(pool,workspaceId,ruleKey)});
    if(req.method==='POST'&&handling==='armera'){const ut=await Gavoidentitet.armera(pool,workspaceId,ruleKey);
      return send(res,ut.ok?201:400,{ok:ut.ok,...ut})}
    if(req.method==='POST'&&handling==='bekrafta'){const ut=await Gavoidentitet.bekrafta(pool,workspaceId,ruleKey);
      // 409 nar det inte gar att bekrafta: ingen fangst, utgangen, eller aldrig armerad. Det ar ett
      // LAGE, inte ett trasigt anrop — klienten ska visa "armera om", inte "nagot gick fel".
      return send(res,ut.ok?200:409,{ok:ut.ok,...ut})}
    if(req.method==='POST'&&handling==='avbryt'){await Gavoidentitet.avbryt(pool,workspaceId,ruleKey);
      return send(res,200,{ok:true})}
    return send(res,405,{ok:false,error:'Metod stöds inte'});
  }
  const goalRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/overlays\/([0-9a-f-]+)\/goals(?:\/([^/]+)(\/reset)?)?$/i);
  if(goalRoute){const[,workspaceId,overlayId,rawWidgetId,isReset]=goalRoute;
    // Reading a goal is part of seeing the layout; changing one is editing it.
    const roles=req.method==='GET'?['owner','admin','editor','viewer']:['owner','admin','editor'];
    if(!await membership(s.user_id,workspaceId,roles))return send(res,403,{ok:false,error:'Behörighet saknas'});
    let widgetId=null;
    if(rawWidgetId!==undefined){try{widgetId=decodeURIComponent(rawWidgetId)}catch{return send(res,400,{ok:false,error:'Ogiltigt widget-id'})}}
    const overlayMissing=()=>send(res,404,{ok:false,error:'Overlay saknas'});
    const widgetMissing=()=>send(res,404,{ok:false,error:'Målwidgeten finns inte i den här overlayn'});
    if(req.method==='GET'&&!widgetId){const out=await GoalRuntime.listGoals(pool,overlayId,{workspaceId});return out.missing?overlayMissing():send(res,200,{ok:true,goals:out.goals})}
    if(req.method==='PATCH'&&widgetId&&!isReset){const d=await body(req,4096),check=GoalRuntime.validateGoalPatch(d);if(check.error)return send(res,400,{ok:false,error:check.error});
      const out=await GoalRuntime.patchGoal(pool,overlayId,widgetId,check.patch,{workspaceId});
      if(out.missing)return overlayMissing();if(out.unknownWidget)return widgetMissing();
      return send(res,200,{ok:true,goal:out.goal})}
    if(req.method==='POST'&&widgetId&&isReset){const out=await GoalRuntime.resetGoalWidget(pool,overlayId,widgetId,{workspaceId});
      if(out.missing)return overlayMissing();if(out.unknownWidget)return widgetMissing();
      return send(res,200,{ok:true,goal:out.goal})}
    return send(res,405,{ok:false,error:'Metoden stöds inte'})}
  // Poängmotorns läsyta — minimal med flit (se points-runtime.js): två GET-rutter så en widget kan
  // hämta det den behöver (nivå, poäng, poäng-till-nästa-nivå för EN tittare, eller topplistan för
  // hela arbetsytan). Ingen SSE-ram här ännu — goal-sse.js:s ramkontrakt är overlay-scopat
  // (FIELDS ovan i den filen kräver overlayId/widgetId), och poäng hör till arbetsytan, inte en
  // enskild widget på en enskild overlay. Samma roller som mål-GET: läsning kräver bara medlemskap.
  const pointsRoute=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/points(?:\/([^/]+))?$/i);
  if(pointsRoute){const[,workspaceId,rawViewerId]=pointsRoute;
    if(req.method!=='GET')return send(res,405,{ok:false,error:'Metoden stöds inte'});
    if(!await membership(s.user_id,workspaceId,['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});
    if(rawViewerId===undefined){
      const limit=Math.min(100,Math.max(1,Number(u.searchParams.get('limit'))||10));
      const top=await PointsRuntime.readTop(pool,workspaceId,{limit});
      return send(res,200,{ok:true,points:top})}
    let viewerId=null;
    try{viewerId=decodeURIComponent(rawViewerId)}catch{return send(res,400,{ok:false,error:'Ogiltigt tittar-id'})}
    const ledger=await PointsRuntime.readLedger(pool,workspaceId,viewerId);
    return send(res,200,{ok:true,points:ledger})}
  // Studion hamtar OBS-kallans matrader (server/obs-matning.js). Bara medlemmar i arbetsytan.
  const obsMatning=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/obs-matning$/i);if(obsMatning&&req.method==='GET'){if(!await membership(s.user_id,obsMatning[1],['owner','admin','editor','viewer']))return send(res,403,{ok:false,error:'Behörighet saknas'});return send(res,200,{ok:true,rader:await ObsMatning.las(await eventBus.connect(),obsMatning[1],Number(u.searchParams.get('after'))||0)})}
  const match=p.match(/^\/api\/workspaces\/([0-9a-f-]+)\/overlays(?:\/([0-9a-f-]+))?$/i);if(match){const[,workspaceId,overlayId]=match;if(!await membership(s.user_id,workspaceId,req.method==='GET'?['owner','admin','editor','viewer']:['owner','admin','editor']))return send(res,403,{ok:false,error:'Behörighet saknas'});if(req.method==='GET'&&!overlayId){const q=await pool.query('SELECT id,name,version,updated_at FROM overlays WHERE workspace_id=$1 ORDER BY updated_at DESC',[workspaceId]);return send(res,200,{ok:true,overlays:q.rows})}if(req.method==='GET'&&overlayId){const q=await pool.query('SELECT * FROM overlays WHERE id=$1 AND workspace_id=$2',[overlayId,workspaceId]);return q.rows[0]?send(res,200,{ok:true,overlay:q.rows[0]}):send(res,404,{ok:false,error:'Overlay saknas'})}if(req.method==='POST'&&!overlayId){const d=await body(req,5*1024*1024),name=S.safeText(d.name,120),state=d.state;if(!name||!S.validOverlayState(state))return send(res,400,{ok:false,error:'Ogiltig overlay'});const q=await pool.query('INSERT INTO overlays(workspace_id,name,state) VALUES($1,$2,$3) RETURNING *',[workspaceId,name,state]);return send(res,201,{ok:true,overlay:q.rows[0]})}if(req.method==='PUT'&&overlayId){const d=await body(req,5*1024*1024),version=Number(d.version);if(!Number.isInteger(version)||!S.validOverlayState(d.state))return send(res,400,{ok:false,error:'Ogiltig overlay eller version'});// Spara + målsynk i EN transaktion (2026-08-03): ett lyckat Layout-save måste betyda att målet
// räknar direkt. Delas de upp finns ett fönster där widgeten står på skärmen utan att räkna, och
// de eventen är förlorade — inget försöker om ett save som redan svarat 200. Läsningen, wipe-
// guarden, versionskontrollen, UPDATE:n och målsynken ligger därför i putOverlayWithGoals med en
// enda client; rutten gör auth, medlemskap, CSRF och validering och översätter bara utfallet.
//
// Wipe-guard (2026-08-01): en synk som ersätter en layout MED widgets med en HELT TOM lista
// måste bära allowEmptyWidgets:true (sätts bara av en avsiktlig användar-radering i klienten).
// Utan detta kunde varje klient med tomt lokalt state tyst nolla molnlayouten — det är exakt
// så jokero060s live-layout raderades i natt. Blockeras med 409 så klienten visar konfliktvalet.
// Guarden ligger nu inne i transaktionen, så ett block lämnar varken state, version eller
// runtime-rader efter sig.
const out=await GoalRuntime.putOverlayWithGoals(pool,{overlayId,workspaceId,name:S.safeText(d.name,120)||null,state:d.state,expectedVersion:version,allowEmptyWidgets:d.allowEmptyWidgets===true,allowWidgetLoss:d.allowWidgetLoss===true});
if(out.missing)return send(res,404,{ok:false,error:'Overlay saknas'});
if(out.emptyBlocked)return send(res,409,{ok:false,error:'Layouten online har widgets men den här enheten försökte spara en tom layout — välj version i synkdialogen',emptyBlocked:true});
// KRYMPVAKTEN. Samma 409 som wipe-guarden, men for en DELVIS forlust: klienten skickade farre
// widgets an molnet har. Antalen foljer med sa klienten kan visa vad skillnaden bestar i.
if(out.shrinkBlocked)return send(res,409,{ok:false,error:`Layouten online har ${out.hade} widgets men den här enheten försökte spara ${out.inkommande} — välj version i synkdialogen`,shrinkBlocked:true,hade:out.hade,inkommande:out.inkommande});
if(out.conflict)return send(res,409,{ok:false,error:'Overlayn har ändrats i en annan session'});
// KONFIGURATIONEN HAR ANDRATS — sag det till de OBS-kallor som star och tittar pa just den har
// overlayn, sa slipper anvandaren uppdatera kallan for hand. Bara ett tecken gar ut
// ({overlayId, revision}); widgeten hamtar sjalv fran den enda kallan.
//
// INTE await:at, och den sväljer sitt eget fel: sparningen ar redan gjord och committad nar vi
// kommer hit. Ett Redis-hicka far aldrig gora om ett lyckat save till ett 500 for anvandaren —
// da vore botemedlet varre an åkomman. Missas beskedet star OBS kvar pa den gamla designen tills
// nasta sparning eller ateranslutning, vilket ar exakt laget vi hade fore den har funktionen.
GoalSse.publishKonfig(eventBus,workspaceId,{overlayId,revision:out.overlay.version})
  .catch(e=>console.warn('[vyra] kunde inte publicera konfigbesked:',e&&e.message));
return send(res,200,{ok:true,overlay:out.overlay})}}
  return send(res,404,{ok:false,error:'Hittades inte'});
}catch(e){
    // console.error(e) alone printed a bare stack with no requestId, while the http_request line
    // right next to it HAS one — so in a busy log the trace could not be tied to the request that
    // caused it. Same redaction as that log line: the overlay-access token must not reach the log.
    const errorPath=String(req.url).split('?')[0].replace(/(\/api\/overlay-access\/)[^/]+/,'$1[redacted]');
    console.error(JSON.stringify({level:'error',event:'unhandled_error',requestId,method:req.method,path:errorPath,status:e.status||500,message:e&&e.message,code:e&&e.code,at:new Date().toISOString()}));
    if(e&&e.stack)console.error(e.stack);
    if(res.headersSent){res.destroy();return}
    // The id also goes to the client: it is already in the x-request-id header, but a user who can
    // only see the error text has nothing to quote otherwise. It identifies a log line, nothing else.
    return send(res,e.status||500,{ok:false,error:e.status?e.message:'Internt serverfel',requestId})}});
server.on('request',(req,res)=>{const started=process.hrtime.bigint(),path=routeName(String(req.url||'').split('?')[0]),isSse=path.endsWith('/events/stream');if(isSse){metrics.sse++;req.once('close',()=>{metrics.sse=Math.max(0,metrics.sse-1)})}res.once('finish',()=>{const seconds=Number(process.hrtime.bigint()-started)/1e9;metrics.observe(req.method||'GET',path,res.statusCode,seconds);if(res.statusCode>=500)webhookAlert('http_5xx',{method:req.method,path,status:res.statusCode,durationSeconds:seconds})})});
const notificationWorker=require.main===module?setInterval(()=>Notifications.processOutbox(pool).catch(error=>console.error(JSON.stringify({level:'error',event:'notification_worker_failed',message:error.message,at:new Date().toISOString()}))),30000):null;notificationWorker?.unref();
if(require.main===module){const stopMonitor=startRuntimeMonitor({alert:webhookAlert}),stopCapacity=startCapacityMonitor({pool,eventBus,metrics,alert:webhookAlert}),mediaCleanup=setInterval(cleanupPendingMedia,15*60*1000),goalCleanup=GoalRuntime.startAppliedDrain({pool,metrics}),pointsCleanup=GoalRuntime.startAppliedDrain({pool,metrics,table:'points_event_apply',name:'points_cleanup'}),gavoCleanup=GoalRuntime.startAppliedDrain({pool,metrics,table:'session_gift_apply',name:'gift_count_cleanup'}),authCleanup=setInterval(()=>{cleanupAuthData();deleteDueAccounts();KampanjGavor.sweepOld(pool).catch(()=>{})},60*60*1000);
// GÅVOBEVAKAREN: TikToks gåvolista var sjätte timme (första efter en minut). GAVOBEVAKNING=0 stänger av.
const stopGavobevakning=startaGavobevakning({pool});
// Utkorgsworkern (PR #270): pulsen for sandningsidentitetens outbox. FAIL-CLOSED: startas endast
// nar flaggan ar exakt '1' — annars finns ingen timer, ingen pollning, inget claim alls.
const streamWorker=process.env.VYRA_SANDNINGSIDENTITET==='1'?startStreamWorker({pool,eventBus,metrics,logg:console}):null;
mediaCleanup.unref();authCleanup.unref();cleanupAuthData();deleteDueAccounts();server.listen(PORT,'0.0.0.0',()=>console.log(JSON.stringify({level:'info',event:'server_started',port:PORT,at:new Date().toISOString()})));let closing=false;const shutdown=signal=>{if(closing)return;closing=true;stopMonitor();stopCapacity();clearInterval(mediaCleanup);goalCleanup.stop();pointsCleanup.stop();gavoCleanup.stop();clearInterval(authCleanup);const workerStopp=streamWorker?streamWorker.stop():null;console.log(JSON.stringify({level:'info',event:'shutdown_started',signal,at:new Date().toISOString()}));server.close(async()=>{if(workerStopp)await workerStopp;await Promise.allSettled([pool.end(),eventBus.close(),mediaStorage.close()]);console.log(JSON.stringify({level:'info',event:'shutdown_complete',at:new Date().toISOString()}));process.exit(signal==='uncaughtException'?1:0)});setTimeout(()=>process.exit(1),Number(process.env.SHUTDOWN_TIMEOUT_MS||10000)).unref()};process.on('SIGTERM',()=>shutdown('SIGTERM'));process.on('SIGINT',()=>shutdown('SIGINT'));process.on('unhandledRejection',error=>{console.error(JSON.stringify({level:'fatal',event:'unhandled_rejection',message:error?.message||String(error),at:new Date().toISOString()}));webhookAlert('unhandled_rejection',{message:error?.message||String(error)})});process.on('uncaughtException',error=>{console.error(JSON.stringify({level:'fatal',event:'uncaught_exception',message:error.message,stack:error.stack,at:new Date().toISOString()}));webhookAlert('uncaught_exception',{message:error.message}).finally(()=>shutdown('uncaughtException'))})}
module.exports={server,eventBus,sseHeartbeats:()=>openHeartbeats,metrics,dbBreaker,redisBreaker,buildHealthStatus,buildTestEvent,openEventStream,SSE_HEARTBEAT_MS,ingestTikTokEvent,validateTikTokIngestPayload,TIKTOK_INGEST_TYPES,TIKTOK_INGEST_RATE_LIMIT,TIKTOK_INGEST_HINKAR};
