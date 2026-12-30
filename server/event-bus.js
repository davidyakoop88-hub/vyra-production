'use strict';
const {createClient}=require('redis');
const {CircuitBreaker}=require('./observability');

// 'glove' tillkom 2026-08-14: multiplikatorfonstret i en battle (LINK_MIC_BATTLE_TASK ->
// rewardConfig.rewardMultiple). Fyra listor maste namna en typ for att den ska na en widget —
// bryggans TILL_MOLNET, index.js TIKTOK_INGEST_TYPES, TIKTOK_ROOM_TYPES och den har. Missas en
// enda tystnar typen nagonstans pa vagen; tests/event-contract.test.js vaktar att de moter varandra.
// 'guardian' tillkom 2026-09-01: BARRAGE med subType 'guardian_entrance', uppmatt i skarp
// sandning. Den bar en person, sa den star med i TIKTOK_INGEST_TYPES men INTE i
// TIKTOK_ROOM_TYPES — annars slutar molnet krava username for typen.
// 'superfan' tillkom 2026-10-12 (#361 fynd 2): super fan-entrén, samma BARRAGE-ror som guardian och
// av samma skal en persontyp. Bar tre egna bildfalt, se superfan-blocket i cleanEvent.
// 'streamdeck' tillkom 2026-09-27: Stream Deck-molnvägen (server/streamdeck.js). Den är INTE en
// TikTok-händelse och har därför ingen producent i bryggan eller desktop-tjänsten — den föds i
// rutten POST /api/streamdeck/events i index.js, mot en enhetstoken. Den står med här för att
// cleanEvent annars kastar den med 400, och står med UNDANTAGET i tests/event-contract.test.js
// (som annars kräver en bryggproducent för varje tillåten typ). Den bär inga person- eller
// gåvofält, bara sitt kommando — se sd-blocket i cleanEvent nedan.
// 'streakstart' tillkom 2026-10-26: en gåvostreaks FÖRSTA frame, skickad direkt så att alerten syns vid
// första tappet. Ett rent visningsbesked — goal-ingest.js och index.js räknar det aldrig i mål, poäng,
// nivåer eller statistik; slutframen kommer som 'gift' precis som förut. Bär en person.
const ALLOWED=new Set(['gift','streakstart','like','follow','share','subscribe','chat','battle','viewer','member','glove','guardian','superfan','subscriberemote','fanlevelup','battle_mvp','envelope','matchscore','streamdeck']);
// `member` STOD HAR fram till 2026-09-06 och doptes om till 'viewer'. Foljden: klientens
// liveEventTriggers grenar pa gift/follow/member/join/share/likes/chat — och 'viewer' matchar
// INGEN av dem, sa varken member- eller join-triggern kunde fyra pa molnvagen. Uppmatt i en skarp
// sandning: 281 personer gick in i rummet, noll medlems-Actions fyrade; pa desktopvagen (som inte
// aliasar) fyrade alla 281.
//
// De ar dessutom tva olika saker: `member` bar en PERSON, `viewer` bar ett ANTAL. Aliaset lade
// 281 intraden och 548 rumsuppdateringar under en enda klienttyp.
const TYPE_ALIASES={likes:'like',chatcommand:'chat'};
const MAX_EVENT_BYTES=64*1024;

// Bara https://*.tiktokcdn.com — samma regel som bryggans giftVideoOf. Allt annat blir ''.
function giftVideoUrl(v){
  try{const u=new URL(String(v||''));return u.protocol==='https:'&&/(^|\.)tiktokcdn\.com$/.test(u.hostname)?u.href.slice(0,1200):''}
  catch{return''}
}
function cleanEvent(input){
  // Typen raknas fram FORE litteralen, for tva falt beror pa den. Stod den bara inne i objektet
  // gick den inte att lasa dar den behovs.
  const typ=TYPE_ALIASES[String(input?.type||'').toLowerCase()]||String(input?.type||'').toLowerCase();
  const arChatt=typ==='chat';
const event={
    id:String(input?.id||'').slice(0,160),
    type:typ,
    userId:String(input?.userId||'').slice(0,160),
    username:String(input?.username||'').slice(0,120),
    // Avsandarens VISNINGSNAMN. Utan det har faltet skrev New Follower Alert bara avataren och
    // lat namnet sta kvar pa forra foljaren — media.js:694 gor `if(event.name)` och sedan save(),
    // sa den gamla texten persisterades ocksa. Desktopvagen bar faltet redan; molnvagen gjorde
    // det inte, sa samma widget betedde sig olika beroende pa hur streamern anslutit. #349
    //
    // 500 och inte 120 for att faltet ar OVERLASTAT: pa chattyper bar det kommentaren (se nedan).
    name:String(input?.name||'').slice(0,500),
    // The chat message itself. Without this field the bridge's comment never reached a browser:
    // it arrives on `name`, which cleanEvent does not carry, so every chat consumer got ''.
    //
    // FALLBACKEN GALLER BARA CHATTYPER sedan 2026-09-06. `name` bar kommentaren pa chat och
    // avsandarens namn pa allt annat (bridge.js:360 satter bada; desktopens vitlista har inget
    // comment-falt, sa dar ar `name` enda vagen). Nar `name` borjade folja med pa molnvagen blev
    // en obegransad fallback till att varje GAVA fick avsandarens namn som chattkommentar.
    comment:String(input?.comment||(arChatt?input?.name:'')||'').slice(0,500),
    profileUrl:String(input?.profileUrl||input?.profileImage||'').slice(0,1200),
    giftId:String(input?.giftId||'').slice(0,160),
    // GÅVOSTREAKENS IDENTITET (2026-10-26). `streakstart` (streakens första frame, bara visning) och
    // slutframens `gift` bär samma streakId, så en alert som redan visat streaken uppdaterar sig.
    streakId:String(input?.streakId||'').slice(0,200),
    // Gåvan är avslutad (slutframen). Bärs bara när bryggan satt den: Goal Pro och Podium använder den för att
    // veta att nästa gåva från samma tittare är en NY combo och inte en fortsättning. Saknas den räknas två
    // avslutade gåvor inom 12 s som en. Villkorlig, så ett event utan fältet ser ut som förut.
    ...(input?.repeatEnd!=null?{repeatEnd:!!input.repeatEnd}:{}),
    // MOTTAGAREN i ett flervardsrum. `tillVarden` ar HARLEDD av bryggan — servern vet inte
    // streamerns TikTok-id och kan darfor inte rakna ut det sjalv. Forvalet ar TRUE: en aldre
    // brygga som inte skickar faltet ska raknas precis som i dag, inte filtreras bort. #360
    //
    // `toUserId` bars vidare aven nar gavan ar vardens — det ar det som gor en medvardstavla
    // mojlig senare utan att rora bryggan igen.
    toUserId:String(input?.toUserId||'').slice(0,160),
    tillVarden:input?.tillVarden!==false,
    giftName:String(input?.giftName||'').slice(0,160),
    giftImage:String(input?.giftImage||'').slice(0,1200),
    count:Math.max(0,Math.min(1e9,Number(input?.count)||0)),
    value:Math.max(0,Math.min(1e12,Number(input?.value??input?.coins??input?.points)||0)),
    // `value` ovan ar ENHETSLOST med flit — samma falt bar gavans varde, poang och score. Enheten
    // maste darfor baras separat, annars gar den forlorad pa molnvagen och mottagaren kan bara
    // gissa. For gavor ar enheten DIAMANTER (kallfaltet heter diamondCount i bada bryggorna).
    // Utan den har raden strok vitlistan faltet daremellan — precis som den en gang strok
    // chattexten och fanClubLevel. 0 = ingen diamantuppgift i eventet. #133
    diamonds:Math.max(0,Math.min(1e12,Number(input?.diamonds??input?.coins)||0)),
    scoreUs:Math.max(0,Math.min(1e12,Number(input?.scoreUs)||0)),
    scoreThem:Math.max(0,Math.min(1e12,Number(input?.scoreThem)||0)),
    multiplier:Math.max(0,Math.min(100,Number(input?.multiplier)||0)),
    battleStatus:String(input?.battleStatus||'').slice(0,64),
    // Matchens id. Utan det kan klienten inte deduplicera per match, och Battle MVP tands TVA
    // ganger: en gang av TikToks officiella lista och en gang av battle-mvp-session.js egen
    // rakning (som fungerar sedan #312).
    battleId:String(input?.battleId||'').slice(0,160),
    // Battle-FX-tider (battle-fx-auto.js). remainingSec: sekunder kvar av matchen nar `battle`
    // skickades. durationSec: boost-fonstrets langd pa `glove`. 0 = okant, klienten har reserver.
    remainingSec:Math.max(0,Math.min(3600,Math.round(Number(input?.remainingSec)||0))),
    durationSec:Math.max(0,Math.min(3600,Math.round(Number(input?.durationSec)||0))),
    // Emote-id:t. Utan den har raden strok vitlistan faltet och Actions & Events emote-valjare
    // forblev tom for alltid — samma tysta forlust som en gang drabbade chattexten och
    // fanClubLevel. Bilden aker redan med i giftImage ovan; faltnamnen ar klientens
    // (live-client.js recordSeenEmote laser e.emote och e.giftImage).
    emote:String(input?.emote||'').slice(0,160),
    at:Number(input?.at)||Date.now(),
    // FÖRDRÖJNINGENS TRE STRÄCKOR (2026-11-17). tiktokAt: TikToks egen common.createTime. bryggaAt:
    // när bryggan tog emot meddelandet. serverAt: när molnet hade räknat klart och skickade ut det
    // (goal-ingest.js). Bara mätvärden — ingen widget fattar beslut på dem. 0 = okänt.
    tiktokAt:Math.max(0,Math.round(Number(input?.tiktokAt)||0)),
    bryggaAt:Math.max(0,Math.round(Number(input?.bryggaAt)||0)),
    serverAt:Math.max(0,Math.round(Number(input?.serverAt)||0)),
    // Avsandarens fan-klubbsniva. Utan den var Fan Level Up dod pa molnvagen: bryggan raknar
    // fram den och klienten laser den, men cleanEvent strok faltet daremellan. Bada namnen tas
    // emot (bryggan: fanClubLevel, klienten: teamLevel). Klamps 0-50; 0 = ingen niva rapporterad.
    fanClubLevel:Math.max(0,Math.min(50,Math.round(Number(input?.fanClubLevel??input?.teamLevel)||0))),
    // Gifter-badgens niva, fran user.payGrade.level i bryggan. Ett ANNAT tal an fanClubLevel ovan:
    // fan club-nivan galler mot en enskild streamer, gifter-nivan ar tittarens globala grad. Samma
    // klampning 0-50, dar 0 betyder "ingen niva rapporterad".
    gifterLevel:Math.max(0,Math.min(50,Math.round(Number(input?.gifterLevel)||0))),
    // Tva flaggor som raknas fram i BADA bryggorna och lastes av tva publicerade filter, men som
    // ingen vitlista bar. Foljden var att bada filtren var placebo: "Exkludera anonyma tittare"
    // (gift-fireworks.js:86) slappte igenom varje anonym gava, och publikvalet "Moderator"
    // (action-event-advanced.js:56) kunde aldrig matcha. Klienten har ingen harledningsreserv —
    // live-client.js gor bara `!!e.isAnonymous`. #349
    isAnonymous:!!input?.isAnonymous,
    isModerator:!!input?.isModerator,
    // Streamerns egna chattrader (tiktok-bridge/normalizer.js arVarden). Bars bara nar det ar sant:
    // Quiz och Ordjakten tar !quiz/!nästa fran varden, som TikTok inte markerar som moderator.
    ...(input?.isHost?{isHost:true}:{}),
    // Klienten harleder de har tva ur handelsetypen (live-client.js normalizeUserFlags), vilket
    // racker for follow- och member-eventet sjalvt men inte for nagot annat: en FOLJARE som
    // skickar en gava sag ut som en frammande. Det riktiga vardet OR:as med harledningen.
    isFollower:!!input?.isFollower,
    isSubscriber:!!input?.isSubscriber
  };
  // Nivahojningen, konstaterad av viewer-levels.js FORE publish. Utan de har tva raderna droppar
  // vitlistan stampeln igen i publish(), som kor cleanEvent en gang till - och widgeten far tillbaka
  // exakt det glapp den satt i: ett falt som fardas hela vagen fram till kontraktet och stryks dar.
  // Bara en akta hojning bars vidare; allt annat utelamnas hellre an skickas som noll.
  const hojning=v=>{
    const fran=Math.round(Number(v?.from)),till=Math.round(Number(v?.to));
    return Number.isInteger(fran)&&Number.isInteger(till)&&fran>=1&&till<=50&&till>fran?{from:fran,to:till}:null;
  };
  // SKATTKISTAN (typen envelope, se tiktok-bridge/normalizer.js envelopeFields). Fälten finns BARA
  // på den typen: en gåva ska inte bära ett tomt kistaId. oppnasAt är millisekunder sedan epoken.
  if(typ==='envelope'){
    event.kistaId=String(input?.kistaId||'').slice(0,160);
    event.oppnasAt=Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.round(Number(input?.oppnasAt)||0)));
    event.kistaDold=!!input?.kistaDold;
  }
  // SUPER FAN-ENTRÉN (typen superfan, se tiktok-bridge/normalizer.js superfanFields). TikToks färdiga
  // grafik: badgen, bakgrundsbilden och bandanimationen. Bara på den här typen, av samma skäl som
  // kistans fält. Nivån bärs i det befintliga fanClubLevel. #361
  if(typ==='superfan'){
    event.superfanBadge=String(input?.superfanBadge||'').slice(0,1200);
    event.superfanBakgrund=String(input?.superfanBakgrund||'').slice(0,1200);
    event.superfanBand=String(input?.superfanBand||'').slice(0,1200);
  }
  // GÅVANS EGEN ANIMATION (Top Gift, 2026-10-31, se tiktok-bridge/normalizer.js giftVideoOf). En
  // zip-länk som overlayen hämtar rakt in i OBS. Vakten görs OM här och inte bara i bryggan: ingest
  // tar emot fler avsändare än bryggan, och utan den kunde vem som helst med en nyckel peka varje
  // OBS-källa mot valfri adress. Bara gåvotyperna, och bara när länken är godkänd.
  if(typ==='gift'||typ==='streakstart'){
    const v=giftVideoUrl(input?.giftVideo);
    if(v)event.giftVideo=v;
  }
  // STREAM DECK-MOLNVÄGEN (typen streamdeck, se server/streamdeck.js). Bär bara vad knappen gör.
  // Fälten finns BARA på den här typen — en gåva ska aldrig släpa ett sdKommando med sig.
  if(typ==='streamdeck'){
    event.sdKommando=String(input?.sdKommando||'').slice(0,40);
    event.sdVarde=String(input?.sdVarde||'').slice(0,300);
    event.sdVal=String(input?.sdVal||'').slice(0,40);
  }
  // SERVERNS GÅVORÄKNING (kampanj-gavor.js): hur många av just den här gåvan värden fått under
  // sändningen, den här händelsen inräknad. Bara på `gift`, och bara ett positivt heltal — ett fält
  // som saknas låter mottagaren räkna själv; en nolla hade nollställt en kampanj.
  if(typ==='gift'){const n=Number(input?.giftSessionCount);if(Number.isSafeInteger(n)&&n>0)event.giftSessionCount=n}
  // MATCHRESULTATET (typen battle_mvp, se tiktok-bridge/normalizer.js matchresultat). Läses bara av
  // chattboten i skrivbordsappen. us och them bärs ihop eller inte alls: en ensam nolla hade sett ut som en vinst.
  if(typ==='battle_mvp'&&input?.match&&typeof input.match==='object'){
    const m=input.match,tal=v=>v!=null&&v!==''&&Number(v)>=0?Math.min(1e12,Math.floor(Number(v))):null,us=tal(m.us),them=tal(m.them);
    event.match={...(us!=null&&them!=null?{us,them}:{}),
      topp:(Array.isArray(m.topp)?m.topp:[]).slice(0,3).map(p=>({namn:String(p?.namn||'').slice(0,120),poang:tal(p?.poang)||0}))};
  }
  const fanUpp=hojning(input?.fanLevelUp),gifterUpp=hojning(input?.gifterLevelUp);
  if(fanUpp)event.fanLevelUp=fanUpp;
  if(gifterUpp)event.gifterLevelUp=gifterUpp;
  // VINSTSVITEN i en battle — `battleComboV2[<id>].comboCount` hos TikTok, det tal streamern ser
  // som "0-2". Bars VILLKORLIGT av samma skal som nivahojningen ovan: TikToks karta ar tom i
  // 8 av 28 payloads, och en nolla dar hade nollstallt en korrekt visad svit i varje sadan ram.
  // Ett falt som saknas later mottagaren behalla sitt varde; en nolla ljuger. #366
  // `v==null` FORST: Number(null) ar 0, inte NaN. Utan raden hade ett uttryckligt null stamplats
  // som en nolla och nollstallt sviten — precis det den villkorliga formen finns for att hindra.
  // Uppmatt av provet i somvakt-molnfalt.test.js innan det nadde main.
  const svit=v=>{if(v==null)return null;const n=Math.round(Number(v));return Number.isInteger(n)&&n>=0&&n<=999?n:null};
  const vinstUs=svit(input?.winsUs),vinstThem=svit(input?.winsThem);
  if(vinstUs!=null)event.winsUs=vinstUs;
  if(vinstThem!=null)event.winsThem=vinstThem;
  // LIGABRICKAN (#367 del 3). Villkorlig av ett starkare skal an vinstsviten: brickan kommer BARA i
  // battle-payloaden — uppmatt 60 ganger over nio sandningar, mot 6 347 for tittarlistan — och
  // klienten MINNS darfor senaste vardet mellan matcher. Ett tomt falt i varje annan handelse hade
  // raderat en korrekt visad bricka tusentals ganger per sandning.
  //
  // Falten foljs at: utan text finns ingen bricka, sa resten bars bara nar texten finns.
  const ligaText=String(input?.ligaText||'').slice(0,32);
  if(ligaText){
    event.ligaText=ligaText;
    event.ligaIkon=String(input?.ligaIkon||'').slice(0,1200);
    event.ligaFarg=String(input?.ligaFarg||'').slice(0,32);
    event.ligaBakgrund=String(input?.ligaBakgrund||'').slice(0,32);
    // `!==false` sa att en brygga som inte skickar faltet visar brickan i stallet for att dolja den.
    event.ligaVisa=input?.ligaVisa!==false;
  }
  // STICKERNS PAKET (2026-12-29). 'fansclub' är det enda som skiljer en fanklubb-sticker från en prenumerationsemote
  // (live-client.js arFanklubb). Bryggan skickade fältet, men det ströks här, så triggern startade aldrig.
  const emotePaket=String(input?.emotePaket||'').slice(0,64);
  if(emotePaket)event.emotePaket=emotePaket;
  const ligaPoang=svit(input?.ligaPoang);
  if(ligaPoang!=null)event.ligaPoang=ligaPoang;
  if(!event.id||!ALLOWED.has(event.type))throw Object.assign(new Error('Ogiltigt live-event'),{status:400});
  if(Buffer.byteLength(JSON.stringify(event))>MAX_EVENT_BYTES)throw Object.assign(new Error('Event för stort'),{status:413});
  return event;
}

class EventBus{
  constructor(url){this.url=url;this.client=null;this.connecting=null;this.subscribers=0;this.breaker=new CircuitBreaker({threshold:3,cooldownMs:15000})}
  async connect(){
    if(this.client?.isReady)return this.client;
    if(this.connecting)return this.connecting;
    const client=createClient({url:this.url,socket:{connectTimeout:3000,reconnectStrategy:r=>r>2?false:Math.min(100+r*100,1000)}});
    client.on('error',error=>console.error(JSON.stringify({level:'error',event:'redis_error',message:error.message,at:new Date().toISOString()})));
    this.connecting=this.breaker.run(()=>client.connect()).then(()=>{this.client=client;return client}).finally(()=>{this.connecting=null});
    return this.connecting;
  }
  stream(workspaceId){return `vyra:events:${workspaceId}`}
  channel(workspaceId){return `vyra:live:${workspaceId}`}
  async publish(workspaceId,input){
    const event=cleanEvent(input),c=await this.connect(),dedupe=`vyra:dedupe:${workspaceId}:${event.id}`;
    if(!(await c.set(dedupe,'1',{NX:true,EX:86400})))return{duplicate:true,event};
    let streamId;try{streamId=await c.xAdd(this.stream(workspaceId),'*',{event:JSON.stringify(event)},{TRIM:{strategy:'MAXLEN',strategyModifier:'~',threshold:Number(process.env.EVENT_RETENTION||10000)}})}catch(error){await c.del(dedupe).catch(()=>{});throw error}
    await c.publish(this.channel(workspaceId),JSON.stringify({streamId,event}));
    return{duplicate:false,streamId,event};
  }
  // Betrodd publicering av en SERVERAGD handelse. Samma strom, samma kanal och samma ramform som
  // publish() ovan, sa sseChunk kan bara den genom sin befintliga live-gren och `id:` blir samma
  // ordnade streamId som allt annat.
  //
  // INGEN dedupe-nyckel, till skillnad fran publish(). En ompublicering efter en krasch mellan
  // leverans och kvittens SKA na bussen igen — systemet ar at-least-once, och dedupen hor hemma
  // hos mottagaren pa det stabila eventId:t. En Redis-dedupe har hade tyst atit upp den andra
  // ramen och gjort kontraktet till nagot annat an det ar.
  async publishInternal(workspaceId,input){
    if(!workspaceId)throw Object.assign(new Error('workspaceId saknas'),{status:500});
    const event=cleanInternalEvent(input),c=await this.connect();
    const streamId=await c.xAdd(this.stream(workspaceId),'*',{event:JSON.stringify(event)},
      {TRIM:{strategy:'MAXLEN',strategyModifier:'~',threshold:Number(process.env.EVENT_RETENTION||10000)}});
    await c.publish(this.channel(workspaceId),JSON.stringify({streamId,event}));
    return{streamId,event};
  }
  // No lastId (a client's very first connection has nothing to resume from) or a malformed one
  // (garbage/corrupted Last-Event-ID) both mean "nothing to replay" — return [] without even
  // touching Redis, rather than silently guessing '0-0' (which would dump the whole stream
  // history on every fresh connection). '0-0' is still honored as a legitimate explicit request
  // to replay everything from the start of the stream.
  async replay(workspaceId,lastId,count=250){
    if(!lastId||!/^\d+-\d+$/.test(lastId))return[];
    const c=await this.connect(),rows=await c.xRange(this.stream(workspaceId),lastId==='0-0'?'-':`(${lastId}`,'+',{COUNT:count});
    return rows.map(row=>({streamId:row.id,event:JSON.parse(row.message.event)}));
  }
  async subscribe(workspaceId,onEvent){
    const base=await this.connect(),sub=base.duplicate();await sub.connect();
    this.subscribers++;
    await sub.subscribe(this.channel(workspaceId),raw=>{try{onEvent(JSON.parse(raw))}catch{}});
    let closed=false;
    return async()=>{if(closed)return;closed=true;this.subscribers=Math.max(0,this.subscribers-1);await sub.unsubscribe().catch(()=>{});await sub.quit().catch(()=>{})};
  }
  diagnostics(){return{ready:!!this.client?.isReady,subscribers:this.subscribers,breaker:this.breaker.state()}}
  async ping(){return(await this.connect()).ping()}
  async close(){if(this.client?.isOpen)await this.client.quit();this.client=null}
}

// ---- BETRODD INTERN VAG -------------------------------------------------------------------------
// `sessionId` ar SERVERAGT. cleanEvent ovan bygger en explicit vitlista och kopierar aldrig faltet,
// sa ett externt event med pahittat sessionId tappar det redan dar — och ALLOWED innehaller inte
// 'livesession', sa ingestvagen kan inte publicera en sandningshandelse alls.
//
// Den har vagen ar den ENDA som far bara sessionId, och den anvands aldrig pa ingestvagen.
//
// FAIL-CLOSED MED NAMNGIVET FEL, inte null. Ett korrumperat eller handredigerat outboxpayload ska
// stoppa publiceringen hogljutt — en halvgiltig ram som tyst tappas ar samma sak som en sandning
// som aldrig byter session, och det gar inte att felsoka i efterhand.
const INTERNA_TYPER=new Set(['livesession']);
const INTERNA_HANDELSER=new Set(['live:start','live:end']);
// Varje intern handelse har SITT tidsfalt: live:start bar startedAt, live:end bar endedAt.
// Ett gemensamt 'at' hade gjort det omojligt att se om en ram beskriver en borjan eller ett
// slut utan att lasa event-faltet, och en mottagare som missar det byter fel session.
const INTERNA_TIDSFALT={'live:start':'startedAt','live:end':'endedAt'};
const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function internfel(kod,meddelande){
  return Object.assign(new Error(meddelande),{status:400,kod});
}

function cleanInternalEvent(input){
  const type=String(input?.type||'').toLowerCase();
  if(!INTERNA_TYPER.has(type))
    throw internfel('otillaten-intern-typ','Otillaten intern eventtyp: '+(type||'(saknas)'));
  const handelse=String(input?.event||'');
  if(!INTERNA_HANDELSER.has(handelse))
    throw internfel('ogiltig-intern-handelse','Ogiltig intern handelse: '+(handelse||'(saknas)'));
  const sessionId=String(input?.sessionId||'');
  if(!UUID_RE.test(sessionId))
    throw internfel('ogiltigt-sessionid','Internt sessionId ar inte ett giltigt uuid');
  const eventId=String(input?.eventId||'');
  if(eventId!==handelse+':'+sessionId)
    throw internfel('eventid-matchar-inte','eventId maste vara '+handelse+':<sessionId>');
  const falt=INTERNA_TIDSFALT[handelse];
  const tid=String(input?.[falt]||'');
  if(!tid||Number.isNaN(Date.parse(tid)))
    throw internfel('ogiltigt-'+falt.toLowerCase(),falt+' ar inte en giltig tidpunkt');
  // Explicit vitlista. workspaceId skickas ALDRIG: strommen vyra:live:<workspaceId> ar redan
  // avgransad, och routingen kommer fran databaskolumnen — inte fran nagot i payloaden.
  // reason ingar inte: den skiljer 'sandningen slutade' fran 'sandningen ersattes', men ingen
  // mottagare behover den an. Faltet finns kvar i outboxraden som serverns egen anteckning.
  const ut={type,event:handelse,eventId,sessionId};
  ut[falt]=tid;
  return ut;
}

module.exports={EventBus,cleanEvent,cleanInternalEvent,ALLOWED,INTERNA_TYPER};
