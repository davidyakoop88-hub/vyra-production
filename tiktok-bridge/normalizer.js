'use strict';

const { tvaLag } = require('./matchpuls');
function text(value,max=160){return String(value??'').trim().slice(0,max)}
function number(value,max=1e12){const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(max,n)):0}
function userOf(data){return data?.user||data?.userInfo||data}
// Prefer the largest avatar TikTok offers. avatarLarger is 1080x1080 and avatarMedium 720x720,
// while avatarThumb is only 100x100 — and thumb used to be picked ahead of medium here, so every
// widget was rendering a 100px source. That is fine at the old 54px avatar box but visibly soft as
// soon as a widget draws the photo larger (e.g. inside a decorative frame). The urlList entries are
// CDN mirrors of the same size, so index 0 is fine; the resolution comes from which field is used.
// profilePicture.urls stays in the chain but after the explicitly-sized fields, since its variant
// is unspecified.
function profileImageOf(data){
  const user=userOf(data);
  return text(
    user?.avatarLarge?.urlList?.[0]||user?.avatarLarge?.urlListList?.[0]
    ||user?.avatarLarger?.urlList?.[0]||user?.avatarLarger?.urlListList?.[0]
    ||user?.avatarMedium?.urlList?.[0]||user?.avatarMedium?.urlListList?.[0]
    ||user?.profilePicture?.urls?.[0]
    ||user?.avatarThumb?.urlList?.[0]||user?.avatarThumb?.urlListList?.[0]
    ||'',1200);
}
// userIdentity (isModeratorOfAnchor/isSubscriberOfAnchor/isFollowerOfAnchor) only exists on chat,
// gift and emote messages in TikTok's protocol — join/like/follow/share/member messages don't carry
// it, so those event types always report false here regardless of the viewer's real status.
//
// MODERATORN BÄRS OCKSÅ AV EN BADGE (2026-11-17). I sändningen 2026-11-16 skrev en moderator
// `!s …` till Chattavataren (inställd på "bara moderatorer") och ingenting hände: chatt-
// meddelandet bar inget userIdentity.isModeratorOfAnchor, så moderatorn räknades som tittare.
// TikTok märker moderatorn i rummet med en badge i user.badgeList, sceneType 1 — uppmätt i skarp
// sändning 2026-09-01: 123 förekomster, se BADGE_-tabellen nedan. tiktok-live-connector härleder
// sin egen isModerator på samma sätt (badgeSceneType === 1). Båda källorna räknas nu.
const BADGE_MODERATOR = 1;
function harModeratorBadge(user){
  for(const b of user?.badgeList||[]) if(Number(b?.sceneType)===BADGE_MODERATOR) return true;
  return false;
}
function identityOf(data){
  const id=data?.userIdentity;
  return{isModerator:!!id?.isModeratorOfAnchor||harModeratorBadge(data?.user),isFollower:!!id?.isFollowerOfAnchor,isSubscriber:!!id?.isSubscriberOfAnchor};
}

// NIVAERNA BOR I badgeList — uppmatt i skarp sandning 2026-09-01, inte gissat.
//
// De tva falt koden lasta forut finns inte i verklig trafik:
//   fansClub         0 forekomster i hela inspelningen (3710 rader)
//   payGrade.level   0 i ALLA 1226 forekomster
// Alltsa var fanClubLevel och gifterLevel konstant 0, och Fan Level Up + Gifter Level Up kunde
// aldrig tanda. PR #301 lagade transporten; det har ar kallan.
//
// sceneType skiljer badgarna at. Uppmatta forekomster samma kvall:
//   10  fanklubbsniva   1269 st, ALLA med privilegeLogExtra.level, spann 1-50
//    8  niva ("Lv.")     938 st, ALLA med privilegeLogExtra.level, spann 1-34
//   16  guardian          27 st, level "0"
//    6  top gifter       367 st
//    1  moderator        123 st, level "0"
//
// sceneType valdes framfor ikonens filnamn med flit: filnamnet ar ett CDN-namn som kan bytas, och
// det ar dessutom en HINK — grade_badge_icon_lite_lv30 bars av nagon pa niva 34, lv20 av nagon pa
// 21. Filnamn och verklig niva skiljer sig i 1646 fall.
//
// combine.str duger inte heller: for nivabadgen ar den nivan ("34"), for fanklubbsbadgen klubbens
// NAMN ("YOLO"). Samma falt, tva betydelser.
//
// Kravet niva > 0 haller en nolla fran att rapporteras som en niva. AR INTE LASTBARANDE I DAG och
// ett mutationsprov overlever det: sceneType-filtret plockar redan bort moderator- och
// guardian-badgarna, och en nolla hade dessutom fallit igenom `||` till reservfaltet med samma
// slutresultat. Uppmatt: 0 av 1378 anvandarobjekt hade tva badges av samma sceneType, alltsa finns
// inget fall dar en nolla skymmer en riktig niva bredvid. Raden star kvar som en billig skiljelinje
// mellan "ingen niva rapporterad" och niva 0 — inte som en vakt, och den utges inte for att vara en.
const BADGE_FANKLUBB = 10, BADGE_NIVA = 8;
function nivaFranBadge(user, sceneType){
  for(const b of user?.badgeList||[]){
    if(Number(b?.sceneType)!==sceneType) continue;
    const n=Number(b?.privilegeLogExtra?.level);
    if(n>0) return n;   // NaN>0 ar false, sa Number.isFinite behovs inte
  }
  return 0;
}
// VARDENS EGNA CHATTRADER (2026-11-22). Quiz (!quiz) och Ordjakten (!nästa, !lösning) tar kommandon
// fran moderatorer OCH fran streamern sjalv — men ingenting i kedjan sa nagonsin att en rad kom fran
// vardens eget konto. TikTok markerar inte varden som moderator i sitt eget rum, sa nar David skrev
// !quiz i sin egen LIVE startade quizet aldrig, och ett ord ingen gissade fastnade for gott i Ordjakten.
// Varden kanns igen pa rummets agare (fetchRoomInfo -> data.owner.id_str, samma mittAnkarId som gavor
// och battle redan anvander) eller, innan det hamtats, pa kontonamnet bryggan anslot till.
// `falt` ar baseUser():s utdata.
function arVarden(falt,ankarId,rumNamn){
  const id=String(falt&&falt.userId||'').trim(), ankare=String(ankarId||'').trim();
  if(ankare&&id&&id===ankare) return true;
  const namn=String(falt&&falt.username||'').trim().toLowerCase(), rum=String(rumNamn||'').trim().replace(/^@/,'').toLowerCase();
  return !!(rum&&namn&&namn===rum);
}
function baseUser(data){
  const user=userOf(data);
  return{
    userId:text(user?.userId||user?.id||user?.secUid||user?.uniqueId,160),
    username:text(user?.uniqueId||user?.displayId||'',120),
    name:text(user?.nickname||user?.uniqueId||'',120),
    profileImage:profileImageOf(data),
    // TikTok's "Enigma" mode lets a viewer browse/gift anonymously (mask on) — surfaced so Events
    // can optionally exclude them, matching what tiktok-live-proto exposes on every User struct.
    isAnonymous:!!(user?.enigmaInfo?.isEnigmaMaskOn||data?.enigmaInfo?.isEnigmaMaskOn),
    ...identityOf(data),
    // "Team" level in TikTok's own UI = the viewer's Fan Club level with this streamer specifically.
    fanClubLevel:number(nivaFranBadge(user,BADGE_FANKLUBB)||user?.fansClub?.data?.level),
    // The gifter badge level — TikTok's own "Gifter Lv." next to a name. It lives on payGrade, which
    // is a UserHonor in tiktok-live-proto v3, and is a DIFFERENT number from fanClubLevel above:
    // fan club level is per-streamer, gifter level is the viewer's global spending grade. Nothing
    // read this field before, so the gifter level did not exist anywhere in the pipeline.
    gifterLevel:number(nivaFranBadge(user,BADGE_NIVA)||user?.payGrade?.level)
  };
}
// Measured on staging 2026-08-03: WebcastGiftMessage in tiktok-live-proto v3 carries no giftType at
// all — the type sits in gift.type as a number — and repeatEnd is a number, not a boolean. The old
// guard compared data.giftType with 1, which was always false, so every cumulative frame of a streak
// was forwarded and a streak of ten counted as forty-five.
//
// Only a gift we can positively identify as streakable is ever filtered. Every gift in the sample had
// gift.type 1, so the non-streakable path is unproven by traffic; defaulting to "forward it" means an
// unrecognised shape is counted once rather than dropped.
function isStreakable(data){return (data?.gift?.type??data?.giftType??data?.giftDetails?.giftType)===1}
// A gift with no repeatEnd at all is complete on arrival — treating it as unfinished would lose it.
function isFinalFrame(data){return data?.repeatEnd===undefined?true:!!Number(data.repeatEnd)}
// EN STREAKS IDENTITET över sina frames (2026-10-26, gåvan syns vid första tappet). Varje frame bär
// eget msgId, så sourceId duger inte. TikToks WebcastGiftMessage har `groupId` bredvid repeatEnd
// (tiktok-live-proto v3.d.ts) — samma för hela kombon. Saknas det faller nyckeln tillbaka på tittare
// + gåva, vilket räcker: en tittares nästa streak av samma gåva öppnas först när den förra stängts.
function streakNyckel(data){
  const anv=text(data?.user?.idStr||data?.user?.userId||data?.userId||data?.uniqueId||'',80);
  const gava=text(data?.giftId||data?.giftDetails?.giftId||data?.gift?.id||'',40);
  return `${anv}:${gava}:${text(data?.groupId||data?.gift?.groupId||'',60)}`;
}
// VAD EN GÅVOFRAME SKA BLI. `oppna` är bryggans karta över öppna streaks (nyckel → ms). Streakens
// första frame blir `streakstart` (visning direkt), följande mellanframes ingenting, och slutframen
// `gift` — bara den räknas, och den bär streakId om streaken visats. En streak vars slutframe aldrig
// kom glöms efter STREAK_GLOMS_MS. Ren funktion: provas mot de uppmätta framen i test/gift-streak.test.js.
// NAMNET SAKNAR "gift" MED FLIT. Äldre klientkod matchar `type.includes('gift')` (Battle MVP räknar
// gåvor så, Top Gift-rekorden likaså). En OBS-källa som kör cachad kod från före den här ändringen hade
// räknat starten som en extra gåva — med ett namn utan "gift" ignorerar den det i stället.
const STREAK_GLOMS_MS=120000;
// EN COMBO VARS SLUT ALDRIG KOM (2026-11-21). Uppmätt i fyra sändningar under 20 minuter: 2 av 148
// combos fick aldrig sin slutframe, båda enstaka gåvor (en frame, repeatCount 1, repeatEnd 0). Gåvan
// räknades då aldrig. `oppna` håller därför streakens SENASTE frame, och tystaStreaks avslutar en
// streak som stått tyst i STREAK_TYST_MS med just den framens antal — samma streakId, så en alert
// som visat starten uppdaterar sig. Bryggan minns sedan den avslutade streaken (`stangd`) tills den
// glöms, så att en sen slutframe eller en sen mellanframe av SAMMA combo aldrig räknas en gång till.
// En ny combo av samma tittare och gåva börjar med en mellanframe vars antal inte är högre än det
// avslutade — då är det en ny combo, och markeringen släpps.
const STREAK_TYST_MS=Number(process.env.VYRA_STREAK_TYST_MS)>0?Number(process.env.VYRA_STREAK_TYST_MS):10000;
const antalAv=data=>Math.max(1,Number(data?.repeatCount)||1);
function streakBeslut(oppna,data,nu=Date.now()){
  const nyckel=streakNyckel(data);
  // Glömskan räknas från SENASTE framen: en combo som pågår i över två minuter glömdes förr mitt i,
  // och resten av den visades som en ny streak.
  for(const[k,s]of oppna)if(nu-(s.stangd?s.stangdAt:s.sist)>STREAK_GLOMS_MS)oppna.delete(k);
  const slut=!isStreakable(data)||isFinalFrame(data);
  const s=oppna.get(nyckel);
  if(s&&s.stangd){
    // Samma combo som bryggan redan avslutat: dess slutframe, eller en frame som fortsätter räkningen.
    if(slut?antalAv(data)>=s.antal:antalAv(data)>s.antal)return{typ:null,streakId:nyckel,sen:true,antal:antalAv(data),skickat:s.antal};
    oppna.delete(nyckel);
  }
  if(!slut){
    const oppen=oppna.get(nyckel);
    if(oppen){oppen.sist=nu;oppen.data=data;return{typ:null,streakId:nyckel}}
    oppna.set(nyckel,{forst:nu,sist:nu,data});
    return{typ:'streakstart',streakId:nyckel};
  }
  const startad=oppna.delete(nyckel);
  return{typ:'gift',streakId:startad?nyckel:''};
}
// Avslutar streaks som stått tysta i tystMs. Returnerar [{streakId, data}] — data är streakens senaste
// frame, som bryggan skickar som `gift`. Ren funktion: provas i test/gift-streak.test.js.
function tystaStreaks(oppna,nu=Date.now(),tystMs=STREAK_TYST_MS){
  const ut=[];
  for(const[k,s]of oppna){
    if(s.stangd||nu-s.sist<tystMs)continue;
    oppna.set(k,{stangd:true,stangdAt:nu,antal:antalAv(s.data)});
    ut.push({streakId:k,data:s.data});
  }
  return ut;
}
// The same received event must keep the same id across every delivery attempt, so this is derived
// from the message, never minted per retry. v3 nests msgId under common; the rest are older shapes.
function sourceId(data){return text(data?.common?.msgId||data?.msgId||data?.messageId||data?.logId||data?.id,160)}
function giftImageOf(data){return text(data?.giftDetails?.giftImage?.urlList?.[0]||data?.gift?.image?.urlList?.[0]||data?.giftPictureUrl||'',1200)}
// GÅVANS EGEN ANIMATION (Top Gift, 2026-10-31). Gåvor från ~99 dm bär `asset.videoResourceList`:
// en zip med output.mp4 + config.json som gavovideo.js spelar genomskinligt. Uppmätt över 1058
// gåvor med video: varje lista hade `h264`, bredvid h264_encrypt, 480p, 480p_bvc1, bytevc1opt och
// trantor_crop_bvc1. Bara `h264` tas — bvc1/bytevc1 är HEVC som OBS webbläsarkälla inte avkodar,
// och h264_encrypt kräver en nyckel. Alla länkar låg på sf16-/sf19-webcast.tiktokcdn.com; en länk
// utanför https://*.tiktokcdn.com blir tom, eftersom overlayen hämtar den rakt in i OBS.
function giftVideoOf(data){
  const lista=data?.asset?.videoResourceList;
  if(!Array.isArray(lista))return'';
  const v=lista.find(x=>x?.videoTypeName==='h264');
  for(const url of v?.videoUrl?.urlList||[]){
    try{const u=new URL(String(url));if(u.protocol==='https:'&&/(^|\.)tiktokcdn\.com$/.test(u.hostname))return text(u.href,1200)}catch{}
  }
  return'';
}
// MOTTAGAREN. I ett flervardsrum (link mic) gar en del gavor till en MEDVARD, inte till varden —
// TikTok markerar dem med `toUser`. Fram till 2026-09-07 laste vi det inte, sa de raknades som
// vardens egna. Uppmatt i en skarp sandning 2026-09-06: 16 av 71 gavor bar `toUser`, och de bar
// 604 av 887 diamanter — 68 % av kvallens varde tillhorde nagon annan. #360
//
// GALLER INTE BATTLES. Da sitter motstandaren i sitt EGET rum och deras gavor passerar aldrig var
// anslutning; uppmatt: 0 av 95 gavor bar toUser i battle-sandningen. Det ar multi-guest som blandar.
//
// SERVERN KAN INTE AVGORA DET SJALV — den vet inte streamerns TikTok-id. Bara bryggan gor det, via
// `mittAnkarId` ur fetchRoomInfo(). Darfor HARLEDS svaret har och bars som en flagga, i stallet for
// att varje konsument jamfor id:n den inte har. Tre konsumenter pa servern (goal-runtime.js,
// stream-stats.js, heart-me-goal.js) plus klientens live-leaderboard.js laser samma flagga.
//
// gavokatalog.js och gavoidentitet.js filtrerar MED FLIT INTE: de lar sig vilka GAVOR som finns,
// vilket ar oberoende av vem som fick dem. En Rose till en medvard ar fortfarande en Rose.
//
// FORVALET AR "TILL VARDEN". Bara ett `toUser` som ar UTTRYCKLIGEN olikt vart id markerar en gava
// som nagon annans. Saknas toUser, saknas ankar-id, eller ar id-rymderna mot formodan olika, sa
// filtreras ingenting bort och vi star kvar dar vi ar i dag. Ett filter som ror intaktssiffror ska
// ha fel at det forsiktiga hallet.
// true = gavan tillhor varden (eller vi vet inte, se forvalet ovan). false BARA nar TikTok sagt
// uttryckligen att den gick till nagon annan.
function tillVardenAv(data,mittAnkarId){
  const ankare=String(mittAnkarId||'').trim();
  const till=text(data?.toUser?.id??data?.toUserId,160);
  if(!ankare||!till)return true;
  return till===ankare;
}
function giftFields(data, mittAnkarId){
  const repeatCount=Math.max(1,number(data?.repeatCount||data?.repeat_count||1,1e7));
  // ENHETEN AR DIAMANTER, INTE COINS. Kallfaltet heter `diamondCount` i varenda variant nedan.
  // Coins ar vad TITTAREN betalar; diamanter ar vad KREATOREN far — grovt halften — och det ar
  // diamanter TikToks utbetalning bygger pa. De skiljer sig med ungefar faktor tva.
  //
  // `coins` nedan ar darfor felnamngivet, men bevaras: en publicerad .exe i drift skickar det
  // namnet, OBS-kallor kor cachad widgetkod, och live-leaderboard.js har redan `coins` som nyckel
  // i sparad localStorage-state. `diamonds` ar det RIKTIGA namnet och tillkommer vid sidan av.
  // `coins` far ga bort forst nar inget laser det (#133).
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
  const diamantsEach=number(data?.giftDetails?.diamondCount??data?.diamondCount??data?.gift?.diamondCount,1e9);
  const coinsEach=diamantsEach;
  return{...baseUser(data),giftId:text(data?.giftId||data?.giftDetails?.giftId||data?.gift?.id,160),giftName:text(data?.giftDetails?.giftName||data?.giftName||data?.gift?.name||'Gift',160),giftImage:giftImageOf(data),giftVideo:giftVideoOf(data),diamonds:diamantsEach*repeatCount,coins:coinsEach*repeatCount,count:repeatCount,repeatEnd:data?.repeatEnd!==false,toUserId:text(data?.toUser?.id??data?.toUserId,160),tillVarden:tillVardenAv(data,mittAnkarId)};
}
// tiktok-live-proto renamed the like fields in v3, which is the version tiktok-live-connector 2.4.0
// imports: likeCount -> count, totalLikeCount -> total, and total is now a STRING rather than a
// number. Reading only the old names produced 0 for every like in production — 251 of 251 — so no
// viewer could ever reach a leaderboard. The library README still shows the v1/v2 names, so both
// are read here and the shape of the socket payload stops mattering.
//
// count  = the increment for THIS event. The only value a leaderboard may accumulate.
// points = TikTok's running room-wide total. Carried for display, never summed: adding a running
//          total once per event would multiply every tally by the number of events received.
function likeFields(data){
  return{...baseUser(data),
    count:number(data?.count??data?.likeCount,1e9),
    points:number(data?.total??data?.totalLikeCount,1e12)};
}
// BATTLE-STATUS — uppmatt i skarp sandning 2026-09-02, inte gissad.
//
// battleFields lasta `data.status`. Det faltet FINNS INTE. Statusen ligger en niva djupare, pa
// `data.battleSettings.status`, och transitionen pa `data.action`. battleStatus blev darfor alltid
// tom strang — och battle-mvp-session.js klassar tom strang som 'okänd' och gor da INGENTING.
// Sessionen oppnades aldrig, stangdes aldrig, och Battle MVP kunde inte tanda oavsett hur manga
// gavor som kom in. Uppmatt: fem battle-event, action 4 (x3) och 5 (x2).
//
// ENUM-VARDENA kommer ur bibliotekets egna typer (tiktok-live-proto/v3):
//   LinkMicBattleBattleAction   INVITE=1 REJECT=2 CANCEL=3 OPEN=4 FINISH=5 CUT_SHORT=6
//   BattleSettingsBattleStatus  NOT_STARTED=0 STARTED=1 FINISHED=2 PUNISH_STARTED=3
//                               PUNISH_FINISHED=4
//
// ORD, INTE SIFFROR. Klientens klassa() kor en ORDSOKNING (/(end|finish|...)/ mot
// /(start|begin|...)/) — en siffra matchar ingenting. Bryggan oversatter darfor till ord klienten
// redan kanner igen, sa klientsidan inte behover roras alls.
//
// NOT_STARTED GER TOM STRANG med flit: ordet "not_started" innehaller "start" och hade oppnat en
// session for en match som inte borjat. Samma sort av falla som "Guardian Wings".
//
// ACTION GAR FORE STATUS: transitionen ar farskare an tillstandet. Ett FINISH-event kan bara en
// settings-status som fortfarande sager STARTED, och vinner tillstandet stangs matchen aldrig.
const BATTLE_ACTION={4:'battle_started',5:'battle_finished',6:'battle_finished'};
const BATTLE_STATUS={1:'battle_started',2:'battle_finished',3:'battle_punish_started',4:'battle_punish_finished'};
function battleStatusAv(data,battle){
  return BATTLE_ACTION[Number(data?.action)]
    || BATTLE_STATUS[Number(data?.battleSettings?.status)]
    || text(battle?.status||battle?.battleStatus||'',64);
}
// `battleId` FOLJER MED, och utan den bits inte MVP-dedupen.
//
// DEDUPEN FINNS REDAN och ar korrekt: battle-mvp-session.js lindar triggerBattleMvp och haller en
// `annonserade`-mangd nycklad pa battleId, sa en match kan bara tanda widgeten en gang. Den ar
// provad i tests/battle-mvp-dedup.test.js, nio prov, alla grona.
//
// MEN DEN FICK ALDRIG NAGON NYCKEL FRAN KLIENTENS EGEN RANING. MVP tands fran tva hall — TikToks
// armelista (battle_mvp, som BAR battleId) och sessionens egen summering (som reserv nar TikTok
// inte skickar nagon lista). Sessionen hamtar sitt id ur `battle`-eventet via oppna(e.battleId),
// och battleFields skickade det inte. Sessionens id var alltsa alltid tomt, och dedupens egen
// regel slapper med FLIT igenom ett event utan id: "hellre en alert for mycket an ingen alls".
//
// Foljden i drift, uppmatt av David 2026-09-05: TVA MVP-alerts per match. TikToks dedupades, den
// egna slapptes alltid fram. Nyckeln saknades pa exakt den sida som behovde den.
//
// Id:t finns i BADA payloaderna och ar samma strang: uppmatt 7682152221400681249 i bade
// LINK_MIC_BATTLE och LINK_MIC_ARMIES for samma match. Bara vidarebefordran saknades.
// ARMEERNA, OAVSETT FORM. Payloadens `armies` har setts som bade ett objekt nycklat pa anvandar-id
// och en array av {key,value}. vartLagsGivare hanterar redan bada for MVP:n; det har ar samma sak
// for poangen, samlat pa ett stalle.
// TikToks kartor kommer i TVA former — ett objekt nycklat pa anvandar-id, och en array av
// {key,value}. Bada har setts i drift, och bade `armies` och `battleComboV2` bar dem. Darfor en
// gemensam normalisering i stallet for tva kopior som kan glida isar.
function karta(v){
  if(!v||typeof v!=='object')return[];
  if(Array.isArray(v))return v.map(t=>({id:text(t&&t.key,64),varde:(t&&t.value)||t||{}}));
  return Object.keys(v).map(k=>({id:text(k,64),varde:v[k]||{}}));
}
function armelag(data){return karta(data&&data.armies).map(p=>({id:p.id,lag:p.varde}))}
// POANGEN LAG ALDRIG DAR KODEN LETADE. Fram till 2026-09-06 last battleFields
// `data.battleInfo.hostScore` — men payloaden har INGET `battleInfo`, och `hostScore` med versalt S
// finns inte heller. `number(undefined)` blev 0, sa scoreUs/scoreThem var ALLTID noll och
// battle-widgeten visade 0–0 i varje match.
//
// UPPMATT i en skarp sandning 2026-09-06, elva matcher: poangen ligger i
// `armies[<anvandar-id>].hostscore` — GEMENT s. Vart eget id gick att hitta som armies-nyckel i
// 13 av 13 payloads.
//
// VILKEN SIDA SOM AR VAR gar INTE att lasa ur payloaden: `armies[0]` var var sida i bara 8 av 13
// matcher, `anchorIdStr` bytte betydelse mellan payloads (ibland anvandar-id, ibland "1"/"2"), och
// anchorsInfo[].tags var tomma. Darfor kravs `mittAnkarId` — samma varde som armeMvp redan far,
// hamtat en gang per anslutning ur fetchRoomInfo().data.owner.id_str.
//
// UTAN ankar-id behalls de gamla reserverna. De ger 0 pa den har payloadformen, precis som forut —
// hellre en nolla an motstandarens poang i var egen overlay. Samma regel som armeMvp: gissa inte.
function battleFields(data, mittAnkarId){
  const battle=data?.battleInfo||data?.battle||data||{};
  const ankare=String(mittAnkarId||'').trim();
  const lagen=ankare?armelag(data):[];
  const tv=tvaLag(data,ankare);
  const sida=t=>({lag:{hostscore:t.teamTotalScore}});
  const vart=tv?sida(tv.vi):ankare?lagen.find(l=>l.id===ankare):null;
  const deras=tv?sida(tv.de):vart?lagen.find(l=>l!==vart):null;
  // VINSTSVITEN. Det tal streamern ser som "0-2" i TikToks eget granssnitt ar INTE poangen utan
  // `battleComboV2[<anvandar-id>].comboCount` — en svit som NOLLSTALLS nar motstandaren vinner.
  // Uppmatt over 28 payloads: varden 0-3, alltid som STRANG, och de vaxlar sida nar en match
  // avgors (vi=0/de=1 -> vi=1/de=0).
  //
  // KARTAN AR TOM I 8 AV 28 payloads — den saknas aldrig, men kan sakna innehall. Da skickas
  // falten INTE alls, i stallet for som nollor: en nolla hade nollstallt en korrekt visad svit
  // varje gang TikTok rakade utelamna den. Samma villkorliga form som battleId och fanLevelUp.
  const combo=ankare?karta(data&&data.battleComboV2):[];
  const vartCombo=ankare?combo.find(c=>c.id===ankare):null;
  const derasCombo=vartCombo?combo.find(c=>c!==vartCombo):null;
  return{...baseUser(data),
    scoreUs:number(vart?vart.lag?.hostscore:(battle?.hostScore??battle?.scoreUs??battle?.team1Score),1e12),
    scoreThem:number(deras?deras.lag?.hostscore:(battle?.guestScore??battle?.scoreThem??battle?.team2Score),1e12),
    ...(vartCombo?{winsUs:number(vartCombo.varde?.comboCount,999)}:{}),
    ...(derasCombo?{winsThem:number(derasCombo.varde?.comboCount,999)}:{}),
    ...(matchKvarSek(data)!=null?{remainingSec:matchKvarSek(data)}:{}),
    multiplier:number(battle?.multiplier??battle?.boostMultiplier,100),battleStatus:text(battleStatusAv(data,battle),64),battleId:text(data?.battleId??battle?.battleId??data?.battleSettings?.battleId,160)};
}
// HUR MANGA SEKUNDER AV MATCHEN SOM ATERSTAR — for battle-FX "Snipe de sista 30 s".
// battleSettings bar startTimeMs (strang, ms) och duration (sekunder, uppmatt 300). Raknat INOM
// TikToks klocka mot meddelandets common.createTime, av samma skal som boostFordrojningMs: den
// lokala klockan har legat 223 s fel. Saknas nagot skickas faltet inte alls — klienten faller da
// tillbaka pa 300 s fran battle_started. Villkorligt som battleId: hellre inget falt an en nolla.
function matchKvarSek(data){
  const s=data&&data.battleSettings||{};
  const start=Number(s.startTimeMs),langd=Number(s.duration),nu=Number(data&&data.common&&data.common.createTime);
  if(!(start>1e12&&langd>0&&langd<=3600&&nu>1e12))return null;
  const kvar=(start+langd*1000-nu)/1000;
  return kvar>0&&kvar<=3600?Math.round(kvar):null;
}
// LIGABRICKAN — den enda plats i TikToks strom som sager VAR VARDEN LIGGER. #367 del 3
//
// Streamern fragade "vilken nr ar jag i rankning". Det gick INTE att svara pa ur `ranks`, som ar
// en TITTARLISTA (noll av atta ankar-id star nagonsin i den) och vars `delta` dessutom ar "0" i
// 30 910 av 30 910 forekomster. Ligabrickan ar det narmaste svaret som faktiskt finns i datan.
//
// UPPMATT over nio inspelningar (58 876 rader):
//
//   60 forekomster, UTESLUTANDE pa `battle`-rader     — mot `ranks` 6 347 ganger
//   leagueInfoMap och leagueScoreInfoMap delar NYCKELRYMD (12 av 12 nycklar i bada)
//   8 av kartans 12 nycklar ar kanda ankare, och ETT aterkommer i varje sandning: vardens eget
//   ligorna som setts: league_A / league_B / league_C, med tre bakgrundsfarger
//
// ⚠️ `leagueName` AR ALLTID TOM — "" i samtliga 69 poster. Ligans identitet finns bara i
// `displayText.content` ("C1") och i ikonens filnamn. Den som letar efter ett namnfalt hittar ett
// som ser ratt ut och alltid ar tomt.
//
// ⚠️ STRUKTUREN LIGGER ETT STEG DJUPARE an issuen angav: displayText, icon och shouldShow sitter
// inuti `leagueInfo`, inte direkt under kartans post. backgroundColor gor det daremot.
//
// SAKNAS NAGOT SKICKAS INGET. Falten ar villkorliga, precis som battleId och winsUs: brickan kommer
// 60 ganger per nio sandningar, och klienten MINNS senaste vardet mellan matcher. Ett tomt falt
// hade da raderat en riktig bricka varje gang TikTok utelamnade kartan.
function ligaFields(data, mittAnkarId){
  const ankare=String(mittAnkarId||'').trim();
  if(!ankare)return{};
  const vart=karta(data&&data.leagueInfoMap).find(p=>p.id===ankare);
  // Posten kan finnas utan innehall — kartan ar da en tom skal, och `leagueInfo` saknas.
  const info=vart&&vart.varde&&vart.varde.leagueInfo;
  if(!info)return{};
  const txt=text(info.displayText&&info.displayText.content,32);
  if(!txt)return{};                       // utan text finns ingen bricka att visa
  const poang=karta(data&&data.leagueScoreInfoMap).find(p=>p.id===ankare);
  const rap=poang&&poang.varde&&poang.varde.estimatedScore;
  return{
    ligaText:txt,
    ligaIkon:text(info.icon&&info.icon.urlList&&info.icon.urlList[0],1200),
    ligaFarg:text(info.displayText&&info.displayText.color,32),
    ligaBakgrund:text(vart.varde.backgroundColor,32),
    // shouldShow ar TikToks egen "visa inte den har brickan". `!==false` sa att en payload utan
    // faltet visar brickan i stallet for att dolja den.
    ligaVisa:info.shouldShow!==false,
    // Villkorligt av samma skal som winsUs: `number(undefined)` ar 0, och en nolla hade sett ut
    // som en riktig poang pa noll.
    ...(rap==null||rap===''?{}:{ligaPoang:number(rap,1e9)}),
  };
}
// Multiplikatorfonstret i en battle — det som pa svenska heter Boosting Glove.
//
// VARFOR DEN HAR FUNKTIONEN FINNS. Klienten har hela vagen redan byggd: media.js
// routeLiveBattleEvent tander Glove Snipe pa `type.includes('glove')` och pa multiplier 2/3,
// cleanEvent i molnet bar faltet `multiplier` (0-100), och battleFields ovan letar redan efter
// `battle.multiplier ?? battle.boostMultiplier`. Ingen rad FYLLDE det: LINK_MIC_BATTLE bar inte
// multiplikatorn. Den ligger i LINK_MIC_BATTLE_TASK.
//
// Formen ur tiktok-live-proto/v3 (WebcastLinkmicBattleTaskMessage):
//
//   taskMessageType   0=START 1=TASK_UPDATE 2=TASK_SETTLE 3=REWARD_SETTLE
//   start.config.rewardConfig -> RewardPeriodConfig {
//       rewardMultiple         talet: 2, 3, 5 ...
//       rewardStartTimestamp   nar fonstret borjar
//       duration               hur lange det varar
//   }
//   taskUpdate { progress, fromUserId }   vem som drev uppgiften
//   taskSettle { result }                 0=SUCCEED 1=FAILED 2=BOTH_SUCCEED
//   battleId
//
// TOLERANT LASNING, av samma skal som battleFields: biblioteket har bytt faltnamn mellan v2 och
// v3 forr, och en v3-omdopning nollade en gang varenda like utan att nagot larmade. Darfor provas
// flera vagar in till samma varde i stallet for en.
function battleTaskFields(data){
  const rot=data&&typeof data==='object'?data:{};
  const belon=rot.start?.config?.rewardConfig||rot.config?.rewardConfig||rot.rewardConfig||{};
  const uppdatering=rot.taskUpdate||{};
  const slut=rot.taskSettle||{};
  return{
    multiplier:number(belon.rewardMultiple??belon.multiple??rot.rewardMultiple,100),
    fonsterStart:number(belon.rewardStartTimestamp??belon.rewardStartTime,Number.MAX_SAFE_INTEGER),
    fonsterSekunder:number(belon.duration,86400),
    steg:number(rot.taskMessageType,10),
    resultat:number(slut.result,10),
    battleId:text(rot.battleId||rot.battle_id||'',64),
    fromUserId:text(uppdatering.fromUserId||'',160),
    // MEDDELANDETS EGEN TIDSSTAMPEL, i TikToks klocka. Utan den gar fordrojningen till
    // fonstret bara att rakna mot Date.now() — och den lokala klockan lag 223 SEKUNDER fel i
    // den uppmatta sandningen (median over 3798 handelser). Se boostFordrojningMs nedan.
    skickatAt:number(rot.common?.createTime,Number.MAX_SAFE_INTEGER)
  };
}

/* HUR LANGE BRYGGAN SKA VANTA INNAN GLOVE-EVENTET SKICKAS.
 *
 * START-meddelandet bar bara KONFIGURATIONEN for multiplikatorfonstret; fonstret oppnar
 * senare. UPPMATT 2026-09-02, tre battles i samma sandning: 150 734, 105 987 och 110 881 ms
 * senare. Bryggan skickade boost-eventet i SAMMA millisekund som den tog emot START alla tre
 * gangerna, sa overlayn lyste under hela upptakten och var redan forbrukad nar multiplikatorn
 * borjade galla.
 *
 * RAKNAT INOM TIKTOKS EGEN KLOCKA — bada talen kommer ur SAMMA meddelande:
 *
 *     rewardStartTimestamp * 1000 - common.createTime
 *
 * Aldrig mot Date.now(). Inspelarens lokala klocka lag 222,8-231,5 s efter common.createTime
 * over samtliga 3798 handelser, med liten spridning: en klockforskjutning, inte
 * leveransfordrojning. Analysatorn gor precis det felet i dag och svarar darfor med fel TECKEN
 * och fel storlek.
 *
 * SENTINELVARDET FANGAS FORST. battleTaskFields satter fonsterStart till MAX_SAFE_INTEGER nar
 * faltet saknas; rakt in i en utrakning blir vantetiden ~285 miljoner ar — och en setTimeout
 * med ett sa stort tal fyrar dessutom OMEDELBART i Node, alltsa samma bugg fast tyst.
 *
 * TAKET pa tio minuter gor skillnad pa "vanta lange" och "vanta for alltid". En battle ar ~5
 * minuter; ett fonster som pastar sig oppna om ett dygn ar trasig data. */
const BOOST_TAK_MS = 600000;

function boostFordrojningMs(f){
  if(!f||typeof f!=='object')return 0;
  const start=Number(f.fonsterStart),skickat=Number(f.skickatAt);
  if(!Number.isFinite(start)||start<=0||start>=Number.MAX_SAFE_INTEGER)return 0;
  if(!Number.isFinite(skickat)||skickat<=0)return 0;
  const ms=start*1000-skickat;
  if(!Number.isFinite(ms)||ms<=0)return 0;
  return Math.min(ms,BOOST_TAK_MS);
}
// Ett boost-event ska bara skickas nar det finns ett riktigt fonster att visa.
//
// Multiplikator 0 eller 1 ar inget att tanda en overlay for, och TASK_UPDATE fyrar upprepat under
// hela uppgiften — skickades varje uppdatering skulle Glove Snipe blinka i ett. Bara steget som
// BAR konfigurationen (START) eller ett lyckat slutlage far passera.
function arBoostFonster(f){
  return !!f && f.multiplier>=2 && (f.steg===0 || (f.steg===2&&(f.resultat===0||f.resultat===2)));
}
// FALTEN HAR AR ALLT MOLNVAGEN KAN BARA. Ett falt som baseUser eller giftFields raknar fram men
// som inte star i litteralen nedan finns inte for nagon molnanvandare — och eftersom desktopvagen
// har en EGEN vitlista (electron-app/local-server.js) fungerar samma widget olika beroende pa hur
// streamern anslutit. Fyra falt saknades fram till 2026-09-06 (#349):
//
//   name         -> New Follower Alert skrev bara avataren och lat namnet sta kvar pa forra
//                   foljaren, eftersom media.js:694 gor `if(event.name)` och sedan save().
//   diamonds     -> cleanEvent raknar `diamonds` ur diamonds??coins. Bada saknades, sa den
//                   stamplade 0 i ramen — och klientens `e.diamonds ?? e.coins` faller INTE
//                   igenom pa noll. En gava pa 30 000 diamanter nadde Actions med coins=0, sa
//                   varje giftCoins-regel med troskel >=1 var dod pa molnvagen. Faltet fanns
//                   redan i cleanEvent sedan #133; det var HAR halet satt.
//   isAnonymous  -> "Exkludera anonyma tittare" var en kryssruta som inte gjorde nagot.
//   isModerator  -> publikvalet "Moderator" i Actions kunde aldrig matcha.
// VINSTSVITEN (winsUs/winsThem) bars villkorligt, inte alltid. TikToks battleComboV2 ar tom i
// 8 av 28 payloads, och en nolla dar hade nollstallt en korrekt visad svit. Samma form som
// battleId och fanLevelUp: hellre inget falt an ett falskt varde. #366
//
//   isFollower/  -> samma familj, hittat av completeness-vakten nedan: klienten HARLEDER dem ur
//   isSubscriber    handelsetypen (`isFollower || t==='follow'`), sa publikvalet "Follower"
//                   matchade bara pa sjalva follow-eventet — aldrig nar en foljare skickade en
//                   gava. Harledningen finns kvar och OR:as med det riktiga vardet.
//
// `name` AR OVERLASTAT MED FLIT och det maste man veta: pa chat/chatcommand bar det KOMMENTAREN,
// inte avsandarens namn (bridge.js:360 satter bade name och comment; desktopens vitlista har
// inget comment-falt, sa dar ar `name` enda vagen for chattexten). Darav 500 tecken och inte 120.
// server/event-bus.js later darfor `comment` falla tillbaka pa `name` BARA for chattyper — utan
// den avgransningen blev avsandarens namn en chattkommentar pa varje gava.
//
// `diamonds` har sin egen reserv (`?? fields.coins`) HAR och inte bara i cleanEvent. Skalet ar
// subtilt: sa fort litteralen alltid skickar ett `diamonds`-falt blir det en explicit NOLLA for
// producenter som bara satter `coins`, och serverns `input?.diamonds ?? input?.coins` faller inte
// igenom pa noll. Utan raden hade fixen alltsa flyttat exakt samma bugg ett steg nedstroms.
// I dag satter bara giftFields `coins` (likeFields satter `points`, battleFields ingetdera), och
// dar ar de tva talen samma — men reserven ska sta dar datat finns, inte dar felet visar sig.
//
// superfanBadge/superfanBakgrund/superfanBand (#361) bars villkorligt, som kistans falt: bara
// super fan-entrén har dem, och en gava ska inte slapa tre tomma bildfalt med sig.
//
// giftVideo bars likasa villkorligt: bara gavor med egen animation har det (se giftVideoOf).
// streakId och repeatEnd bärs villkorligt (2026-11-19). Båda sattes av bryggan men föll bort här, så på
// molnvägen visades streaken aldrig tidigt (live-client.js kräver streakId) och Goal Pro/Podium kunde inte
// se att en gåva var avslutad — två avslutade gåvor inom 12 s räknades då som EN combo (2 + 1 i stället för 2 + 3).
function cloudEvent(id,type,fields,at=Date.now()){
  return{id:text(id,160),type:text(type,64).toLowerCase(),userId:text(fields.userId||fields.username,160),username:text(fields.username||fields.name,120),name:text(fields.name,500),comment:text(fields.comment,500),profileUrl:text(fields.profileImage,1200),giftId:text(fields.giftId,160),toUserId:text(fields.toUserId,160),tillVarden:fields.tillVarden!==false,giftName:text(fields.giftName,160),giftImage:text(fields.giftImage,1200),...(fields.giftVideo?{giftVideo:text(fields.giftVideo,1200)}:{}),...(fields.streakId?{streakId:text(fields.streakId,200)}:{}),...(fields.repeatEnd!=null?{repeatEnd:!!fields.repeatEnd}:{}),count:number(fields.count,1e9),value:number(fields.coins??fields.points??fields.score,1e12),diamonds:number(fields.diamonds??fields.coins,1e12),scoreUs:number(fields.scoreUs,1e12),scoreThem:number(fields.scoreThem,1e12),multiplier:number(fields.multiplier,100),battleStatus:text(fields.battleStatus,64),...(fields.winsUs!=null?{winsUs:number(fields.winsUs,999)}:{}),...(fields.winsThem!=null?{winsThem:number(fields.winsThem,999)}:{}),...(fields.battleId?{battleId:text(fields.battleId,160)}:{}),...(type==='matchscore'&&fields.teams?{teams:fields.teams}:{}),...(fields.match?{match:fields.match}:{}),...(fields.remainingSec>0?{remainingSec:number(fields.remainingSec,3600)}:{}),...(fields.durationSec>0?{durationSec:number(fields.durationSec,3600)}:{}),...(fields.kistaId?{kistaId:text(fields.kistaId,160),oppnasAt:number(fields.oppnasAt,Number.MAX_SAFE_INTEGER),kistaDold:!!fields.kistaDold}:{}),...(fields.superfanBadge||fields.superfanBakgrund||fields.superfanBand?{superfanBadge:text(fields.superfanBadge,1200),superfanBakgrund:text(fields.superfanBakgrund,1200),superfanBand:text(fields.superfanBand,1200)}:{}),...(fields.ligaText?{ligaText:text(fields.ligaText,32),ligaIkon:text(fields.ligaIkon,1200),ligaFarg:text(fields.ligaFarg,32),ligaBakgrund:text(fields.ligaBakgrund,32),ligaVisa:fields.ligaVisa!==false}:{}),...(fields.ligaPoang!=null?{ligaPoang:number(fields.ligaPoang,1e9)}:{}),emote:text(fields.emote,160),...(fields.emoteScene!=null?{emoteScene:number(fields.emoteScene,99)}:{}),...(fields.emotePaket?{emotePaket:text(fields.emotePaket,64)}:{}),...(fields.fanLevelUp?{fanLevelUp:{from:number(fields.fanLevelUp.from,50),to:number(fields.fanLevelUp.to,50)}}:{}),fanClubLevel:number(fields.fanClubLevel,50),gifterLevel:number(fields.gifterLevel,50),isAnonymous:!!fields.isAnonymous,isModerator:!!fields.isModerator,...(fields.isHost?{isHost:true}:{}),isFollower:!!fields.isFollower,isSubscriber:!!fields.isSubscriber,...(fields.tiktokAt>0?{tiktokAt:number(fields.tiktokAt,Number.MAX_SAFE_INTEGER)}:{}),...(fields.bryggaAt>0?{bryggaAt:number(fields.bryggaAt,Number.MAX_SAFE_INTEGER)}:{}),at:number(at,Number.MAX_SAFE_INTEGER)};
}
// Alla SKALARA varden i en battle-payload, inklusive ett par nivaer ner — utan anvandardata.
//
// Sond nummer ett letade efter falt vars NAMN innehol status/stage/state/type/phase/result. Den
// matningen gav nastan ingenting: den enda traffen var inviteeGiftPermissionType. Payloaden fran en
// riktig match visade sig bara nycklarna
//
//   battleId, battleSettings, action, battleResult, armies, teamBattleResult, matchPunishExtraInfo
//
// och VARKEN battleInfo ELLER battleStatus. `action` matchade inte monstret, och battleResult ar ett
// objekt — sa bada foll bort. Darfor: ta alla skalarer, gissa inte vilka namn som betyder nagot.
//
// Anvandarnara nycklar filtreras bort. Payloaden bar deltagarnas profiler, och en logg ar inte ratt
// plats for dem. Arrayer redovisas med sin LANGD, aldrig sitt innehall — det ar dar deltagarna bor.
const ANVANDARNYCKEL=/user|anchor|nick|name|avatar|url|display|text|desc|title|image|icon|owner|invitee|host|guest|sec_?uid|comment/i;
const MAX_DJUP=2;
function skalarer(varde,prefix,djup,ut){
  if(!varde||typeof varde!=='object'||djup>MAX_DJUP)return ut;
  for(const [k,v] of Object.entries(varde)){
    if(ANVANDARNYCKEL.test(k))continue;
    const namn=prefix?prefix+'.'+k:k;
    if(v===null||v===undefined)continue;
    if(typeof v==='number'||typeof v==='boolean')ut[namn]=v;
    // Korta varden utan mellanslag: enum-strangar och id:n, inte fritext.
    else if(typeof v==='string'){if(v.length<=24&&!/\s/.test(v)&&v.length>0)ut[namn]=v}
    else if(Array.isArray(v))ut[namn+'.length']=v.length;
    else if(typeof v==='object')skalarer(v,namn,djup+1,ut);
  }
  return ut;
}
function battleProbe(data){
  const rot=data&&typeof data==='object'?data:{};
  return{nycklar:Object.keys(rot).slice(0,30),skalarer:skalarer(rot,'',0,{})};
}
// Vilka typer som far postas till molnets ingest-rutt.
//
// VITLISTA, inte svartlista. Bryggan skickade tidigare ALLT dit, och tva saker gick fel:
//
//   1. bridge.js:305 skickar `chatcommand` nar en chattrad borjar med "!". Den typen finns inte i
//      server/index.js:72, sa molnet svarar 400. Bryggan loggar det (bridge.js:216 kastar pa !r.ok
//      och fangar med console.error), sa det ar inte tyst — men det ar en console.error per
//      utropsteckenkommando under hela sandningen, i en logg dar riktiga fel ska synas.
//
//   2. VARRE: takten kollas FORE valideringen (server/index.js:108 fore :111). Chatt ar den
//      overlagset frekventaste typen under en aktiv sandning och ingest-taket ar 100 event/s per
//      workspace. Chatten kan alltsa ata upp budgeten och fa GAVOR avvisade med 429 — och gavor ar
//      det enda som betyder nagot for intaktsstatistiken. Ett event som avvisas dar finns inte i
//      historiken, och det gar inte att upptacka i efterhand.
//
// Darfor: `chat` ar giltig for molnet men stoppas anda, pa VOLYM. Allt annat som slapps fram ar
// nagot server/stream-stats.js faktiskt raknar.
//
// Galler BARA molnpostningen. Den lokala vagen (/api/events) matar overlayen och far inte
// filtreras — chattwidgetar i OBS lever pa den.
// 'glove' ar rumsnivå precis som battle och viewer: fonstret galler matchen, inte en person.
// 'guardian' tillkom 2026-09-01, uppmatt i skarp sandning: BARRAGE med subType
// 'guardian_entrance'. Den bar en PERSON och hor darfor inte hemma i TIKTOK_ROOM_TYPES.
// 'superfan' tillkom 2026-10-12 (#361 fynd 2): super fan-entrén, samma BARRAGE-ror. Ocksa en person.
const TILL_MOLNET=new Set(['gift','streakstart','like','likes','follow','share','member','subscribe','viewer','battle','glove','guardian','superfan','subscriberemote','fanlevelup','battle_mvp','envelope',
  // matchscore (2026-12-23): matchens poang en gang i sekunden, se matchpuls.js. Egen hink i molnet.
  'matchscore',
  // chatcommand (rader som börjar med "!") sedan 2026-09-27: molnet räknar dem i en EGEN hink
  // (server/index.js TIKTOK_KOMMANDO_RATE_LIMIT), så de kan inte svälta gåvorna. Vanlig chatt sedan
  // 2026-10-22 på samma sätt (TIKTOK_CHATT_RATE_LIMIT) — utan den var TTS Chat tyst i webbversionen.
  'chatcommand','chat']);

// EMOTES — formen kommer ur bibliotekets egna typer, inte ur en gissning
// (tiktok-live-proto/dist/node/v3.d.ts):
//
//   WebcastEmoteChatMessage { common, user, emoteList: EmoteModel[], msgFilter, userIdentity }
//   EmoteModel { emoteId, image: ImageModel, emoteType, emoteScene, emotePrivateType, packageId }
//   ImageModel { urlList: string[], uri, ... }
//
// FALTNAMNEN AR KLIENTENS, INTE VARA. live-client.js recordSeenEmote() laser `e.emote` och
// `e.giftImage` — darfor heter de sa har, aven om `giftImage` later fel for en emote. Byter man
// namn fylls valjaren aldrig och ingenting sager varfor.
//
// INGEN FILTRERING PA emoteScene, med flit. Enumet finns (SUBSCRIPTION=0, GAME=1, FANS_CLUB=2)
// och det vore frestande att bara slappa fram FANS_CLUB. Men klienten filtrerar inte — den lagrar
// allt den ser — en prenumerationsemote ar en lika giltig trigger, och en filtrering HAR ar osynlig
// for anvandaren och gar inte att angra utan omdeploy. Vill vi filtrera gors det i klienten, mot
// uppmatt data. Vi har annu inte sett ett enda skarpt EMOTE-event.
//
// FORSTA EMOTEN TAS. emoteList ar en array — en chattrad kan bara flera. Ett event per emote hade
// dubblerat trafiken mot ingest-taket for en ren valjarfunktion.
function emoteFields(data){
  // EMOTES KOMMER I PRAKTIKEN PA CHATTKANALEN, INTE PA EMOTE-KANALEN.
  //
  // UPPMATT 2026-09-16 mot tre skarpa inspelningar (2026-09-01/02): 48 av 48 meddelanden som bar
  // en emote var `typ:'chat'` med emoten i `emotes[]` — formen `{index, emote:{...}}`. NOLL kom som
  // WebcastEmoteChatMessage med `emoteList`. Det ar hela forklaringen till varfor filen tidigare
  // sa "Vi har annu inte sett ett enda skarpt EMOTE-event": de har aldrig kommit den vagen.
  //
  // `emoteList` last forst anda — biblioteket kan skicka bada formerna, och en installation som
  // FAR riktiga EMOTE-handelser ska fortsatta fungera oforandrat.
  const forsta=data?.emoteList?.[0]||data?.emotes?.[0]?.emote||data?.emotes?.[0]||data?.emote||{};
  const bild=forsta?.image||{};
  return{
    ...baseUser(data),
    emote:text(forsta?.emoteId,160),
    giftImage:text(bild?.urlList?.[0]||bild?.imageUrl||'',1200),
    // `packageId` SKILJER EN FAN CLUB-STICKER FRAN EN PRENUMERATIONSEMOTE — INTE `emoteScene`.
    //
    // Forsta forsoket klassade pa scenen, eftersom proto-enumet sager SUBSCRIPTION=0, GAME=1,
    // FANS_CLUB=2. UPPMATT 2026-09-16 mot 156 emotes i tre SKARPA inspelningar (2026-09-01/02):
    //
    //   packageId 'fansclub' + emoteScene 2 ..... 53
    //   packageId 'fansclub' + emoteScene 3 ..... 97      <- enumet har inget 3 alls
    //   packageId ''         + emoteScene 2 ...... 6
    //
    // Scen 3 finns alltsa i verkligheten men inte i enumet, och den ar MAJORITETEN. En
    // klassificering pa scenen hade stamplat 97 fanklubbs-stickers som prenumerationsemotes.
    // `packageId` ar entydigt i samma data: 150 av 156 sager 'fansclub'.
    //
    // Scenen foljer anda med — den ar uppmatt data och kan behovas — men den AVGOR ingenting.
    emoteScene:number(forsta?.emoteScene,99),
    emotePaket:text(forsta?.packageId,64)
  };
}
// FANS_UPGRADE — TikToks EGEN nivahojning, uppmatt 2026-09-01 (fem exemplar, nivaer 32/18/10/19/11).
//
//   subType  'fans_upgrade'
//   key      pm_mt_fan_live_upgrade_bullet
//   pattern  "reached member Lv.{0:string}"
//   pieces[0].stringValue = NYA nivan
//
// VARFOR DEN AR BATTRE AN SERVERNS JAMFORELSE. server/viewer-levels.js stamplar en hojning genom
// att jamfora mot senast sedda niva i Postgres, och kraver darfor att personen setts TVA ganger.
// Ses nagon forsta gangen pa sin nya niva lars den bara in och hojningen forsvinner tyst — det ar
// exakt det som hande natten 2026-09-01: fem hojningar intraffade, noll alerts.
//
// FRAN-NIVAN AR till-1, OCH DET AR EN ANTAGANDE. TikTok sager bara vilken niva som natts, aldrig
// varifran. till-1 ar samma standard som klientens egen trigger redan anvander
// (media.js triggerFanLevelUp: `fran && fran<till ? fran : Math.max(1,till-1)`), sa animationen
// blir densamma som forut. En hojning over flera nivaer visas alltsa som ett steg.
//
// NIVA 1 GER INGEN STAMPEL. Molnets hojning() kraver fran >= 1, och for niva 1 blir fran 0. Battre
// att inte skicka an att skicka nagot molnet tyst slanger.
//
// fanClubLevel SATTS OCKSA, och det ar inte overflodigt: fan-level-session.js hantera() borjar med
// `const niva = nivaAv(e); if (!niva) return;` och lamnar alltsa direkt om eventet saknar niva —
// utan faltet hade stampeln aldrig lasts.
function fansUppgradering(data){
  if(String(data?.subType||data?.scene||'').trim().toLowerCase()!=='fans_upgrade') return null;
  const raa=data?.content?.pieces?.[0]?.stringValue;
  const till=Number(raa);
  if(!Number.isInteger(till)||till<2||till>50) return null;
  if(String(raa).trim()==='') return null;
  return{...baseUser(data),fanClubLevel:till,fanLevelUp:{from:till-1,to:till}};
}
// FORMEN PA ETT BARRAGE-MEDDELANDE, UTAN PERSONER (2026-11-19).
//
// Sandningen 2026-11-19: TikTok visade "nadde medlemsniva 25" for en tittare, men bryggan skickade
// ingen fanlevelup — regeln ovan kande inte igen meddelandet, och ingenting skrev ner hur det sag
// ut. En annan tittares hojning (niva 20) gick igenom samma kvall. Skillnaden gar inte att lasa i
// efterhand, sa bryggan loggar nu formen pa varje BARRAGE den INTE kanner igen.
//
// BARA FORM: subType, scene, msgType, textnyckeln, TikToks egen mall och vilka SORTERS bitar mallen
// fylls med. Av bitarnas varden foljer bara rena heltal med (en niva) — aldrig namn, aldrig id.
function barrageForm(data){
  const rot=data&&typeof data==='object'?data:{};
  const en=c=>{const o=c&&typeof c==='object'?c:{};const bitar=Array.isArray(o.pieces)?o.pieces:[];
    return{nyckel:text(o.key,120),monster:text(o.defaultPattern,160),
      bitar:bitar.slice(0,8).map(p=>number(p?.type,99)),
      tal:bitar.slice(0,8).map(p=>String(p?.stringValue??'').trim()).filter(v=>/^[0-9]{1,3}$/.test(v)).map(Number)}};
  const a=en(rot.content),b=en(rot.commonBarrageContent);
  return{subType:text(rot.subType,64),scene:text(rot.scene,64),msgType:number(rot.msgType,999),
    nyckel:a.nyckel||b.nyckel,monster:a.monster||b.monster,bitar:a.bitar.length?a.bitar:b.bitar,tal:a.tal.length?a.tal:b.tal,
    fansNiva:number(rot.fansLevelParam?.currentGrade,50)};
}
// Ror meddelandet en niva? Da loggas det alltid (inom taket), aven om sorten redan setts.
//
// ENTREERNA UNDANTAS. `user_level_entrance` har "level" i namnet men ar nagon som kommer in, och den
// kommer hela tiden — uppmatt 68 pa tolv minuter i fyra sandningar. Raknades den som niva hade
// taket tagit slut langt innan en riktig hojning kom.
function barrageRorNiva(form){
  const sort=String(form?.subType||'')+' '+String(form?.scene||'');
  if(/entrance|join/i.test(sort))return false;
  return /upgrade|level|reached|grade|lv[. ]/i.test([sort,form?.nyckel,form?.monster].join(' '));
}
// TIKTOKS EGEN BIDRAGSLISTA VID BATTLE-SLUT — uppmatt 2026-09-02, tva battle-slut.
//
// LINK_MIC_ARMIES med triggerReason 2 (BATTLE_END) bar hela rankingen fardigraknad:
//   teamArmies[].teamUser[].userIdStr   ankarna (streamarna) i laget
//   teamArmies[].userArmies.userArmies[] { userId, score, nickname, avatarThumb }  bidragsgivarna
//
// VARFOR DEN AR BATTRE AN ATT RAKNA SJALV. battle-mvp-session.js summerar coins ur gift-event som
// nar klienten. Det missar allt som hant innan overlayen oppnades, tappar ett bidrag om ett event
// tappas — och framfor allt: RAW COINS AR INTE BATTLE-POANG. Boosting Glove multiplicerar poangen
// i matchen, sa siffran TikTok visar pa skarmen ar inte summan av gavornas diamanter.
//
// VILKET LAG AR VART. Listan bar BADA sidorna, och fel val hyllar motstandarens tittare i var egen
// overlay. Regeln ar uppmatt: rummets agare (fetchRoomInfo -> data.owner.id_str) aterfinns i
// teamUser[].userIdStr for vart lag. I den uppmatta sandningen: 7276185677820527649 (jokero060)
// lag i team 1.
//
// UTAN ANKAR-ID GORS INGENTING. Att anta "team 1 ar alltid vart" hade fungerat i BADA de uppmatta
// matcherna och varit fel sa fort streamern bjuds IN i stallet for att bjuda. Hellre tyst an fel
// person pa skarmen.
//
// NOLL POANG VINNER INTE: en match dar ingen gav nagot ska inte visa nagon MVP alls.
// LIKA POANG avgors pa namn, sa svaret aldrig beror pa inmatningsordningen.
/* VART LAGS GIVARLISTA — ur den form TikTok FAKTISKT skickade.
 *
 * TVA FORMER, BADA UPPMATTA i skarpa sandningar med samma konto tva dygn isar:
 *
 *   inspelning   LINK_MIC_ARMIES   teamArmies fylld   armies-objekt
 *   2026-09-02              305           305 av 305             305
 *   2026-09-04              450             0 av 450             450
 *
 * Den 4:e var `teamArmies` en TOM ARRAY i varenda rad. `armies` — ett OBJEKT nycklat pa
 * ankar-id — fanns i BADA, i varenda rad. Den lases darfor forst.
 *
 * FALLAN: `teamArmies: []` ar TRUTHY. En ||-kedja som borjar dar faller aldrig igenom till
 * `armies` — den stannar pa den tomma listan och rapporterar "ingen arme".
 *
 * STRUKTURSKILLNADEN, ordagrant ur inspelningarna:
 *   teamArmies[i] = { teamId, teamUser:[{userIdStr}], userArmies:{ userArmies:[…] } }
 *   armies[ankarId] = { userArmies:[…], hostscore, anchorIdStr }
 * Alltsa: i den ena BAR `userArmies` listan, i den andra AR den listan.
 *
 * LAGET AVGORS ALLTID AV ANKAR-ID, aldrig av ordning eller hogsta poang. Att gissa "forsta
 * laget ar vart" hade fungerat i varje uppmatt match och varit fel sa fort streamern blir
 * INBJUDEN i stallet for att bjuda — och da hyllar overlayn motstandarens tittare. */
function vartLagsGivare(data,ankare){
  // 2 mot 2: nyckeln i `armies` kan peka på motståndarnas givare. Se tvaLag i matchpuls.js.
  const tv=tvaLag(data,ankare);
  if(tv){const g=tv.vi.userArmies;return Array.isArray(g)?g:Array.isArray(g&&g.userArmies)?g.userArmies:null;}
  const armies=data&&data.armies;
  if(armies&&typeof armies==='object'&&!Array.isArray(armies)){
    for(const nyckel of Object.keys(armies)){
      const lag=armies[nyckel];
      if(String(nyckel).trim()!==ankare&&String(lag&&lag.anchorIdStr||'').trim()!==ankare) continue;
      if(Array.isArray(lag&&lag.userArmies)) return lag.userArmies;
      if(Array.isArray(lag&&lag.userArmies&&lag.userArmies.userArmies)) return lag.userArmies.userArmies;
      return null;
    }
  }
  const vart=(data&&data.teamArmies||[]).find(t=>
    (t&&t.teamUser||[]).some(u=>String(u&&u.userIdStr||'').trim()===ankare));
  if(!vart) return null;
  if(Array.isArray(vart.userArmies&&vart.userArmies.userArmies)) return vart.userArmies.userArmies;
  if(Array.isArray(vart.userArmies)) return vart.userArmies;
  return null;
}
function armeMvp(data, mittAnkarId){
  const ankare=String(mittAnkarId||'').trim();
  if(!ankare) return null;
  if(Number(data?.triggerReason)!==2) return null;
  const givare=vartLagsGivare(data,ankare);
  if(!givare) return null;
  const lista=givare
    .map(b=>({name:text(b?.nickname,120),score:number(b?.score,1e12),
      profileImage:text(b?.avatarThumb?.urlList?.[0]||'',1200)}))
    .filter(b=>b.score>0&&b.name);
  if(!lista.length) return null;
  lista.sort((a,b)=>b.score-a.score||(a.name<b.name?-1:a.name>b.name?1:0));
  return lista[0];
}
// MVP-EVENTET som bryggan skickar. Bygger pa armeMvp ovan och fyller BADA faltnamnen:
//   name/score       las av media.js triggerBattleMvp
//   username/coins   ar det cloudEvent faktiskt bar (username, value)
// Utan bada tappas namnet eller poangen beroende pa vilken ande som laser. battleId foljer med
// for att klienten ska kunna deduplicera per match — utan det kan widgeten tandas tva ganger,
// en gang av TikToks lista och en gang av battle-mvp-session.js egen rakning.
// MATCHRESULTATET TILL CHATTBOTEN (2026-12-25, electron-app/chattbot.js): slutpoängen och de tre som gav mest i
// VÅRT lag. Poängen bärs bara när exakt två sidor står i nyttolasten och vår går att peka ut: hellre inget
// "Vi vann!" än ett som är fel. Samma funktion finns i tiktok-bridge/normalizer.js och electron-app/tiktok-fields.js.
function matchresultat(data, mittAnkarId) {
  const ankare = String(mittAnkarId || '').trim();
  if (!ankare || Number(data?.triggerReason) !== 2) return null;
  const topp = (vartLagsGivare(data, ankare) || [])
    .map(b => ({ namn: b?.isEnigma ? '' : text(b?.nickname, 120), poang: number(b?.score, 1e12) }))
    .filter(b => b.poang > 0)
    .sort((a, b) => b.poang - a.poang || (a.namn < b.namn ? -1 : a.namn > b.namn ? 1 : 0)).slice(0, 3);
  const armies = data?.armies && typeof data.armies === 'object' && !Array.isArray(data.armies) ? data.armies : {};
  const tv = tvaLag(data, ankare);
  let sidor = tv ? [{ var: true, p: tv.vi.teamTotalScore }, { var: false, p: tv.de.teamTotalScore }] : Object.keys(armies).map(k => ({ var: k.trim() === ankare || String(armies[k]?.anchorIdStr || '').trim() === ankare, p: armies[k]?.hostscore }));
  if (!sidor.length) sidor = (data?.teamArmies || []).map(t => ({ var: (t?.teamUser || []).some(u => String(u?.userIdStr || '').trim() === ankare), p: t?.teamTotalScore }));
  const vi = sidor.find(s => s.var), de = sidor.find(s => !s.var);
  const tal = v => (v == null || v === '' || !(Number(v) >= 0) ? null : Math.min(1e12, Math.floor(Number(v))));
  const us = tal(vi?.p), them = tal(de?.p);
  return { ...(sidor.length === 2 && us != null && them != null ? { us, them } : {}), topp };
}
function mvpFields(data, mittAnkarId){
  const mvp=armeMvp(data, mittAnkarId);
  if(!mvp) return null;
  return{name:mvp.name,username:mvp.name,score:mvp.score,coins:mvp.score,
    profileImage:mvp.profileImage,battleId:text(data?.battleId,160),match:matchresultat(data,mittAnkarId)};
}
// SKATTKISTAN (ENVELOPE). Mätt 2026-09-06 i en riktig sändning: 14 rader, 100 diamanter delades ut
// och ingen widget såg dem. Fälten nedan är lästa ur tiktok-live-proto v2 (WebcastEnvelopeMessage),
// inte gissade: envelopeInfo bär avsändarens NAMN och BILD, inte bara sendUserId.
//
//   display 1 = kistan visas, 2 = kistan döljs (öppnad eller borttagen). Widgeten behöver båda.
//   unpackAt  = när kistan går att öppna. Protofilen säger bara `number` — TikTok brukar skicka
//               sekunder, men millisekunder accepteras också så att en enhetsgissning inte kan ge en
//               nedräkning på 50 år eller på 0 sekunder.
//
// Namnen kistaId/oppnasAt/kistaDold är NYA fält i händelsekontraktet, lagda samtidigt i bryggan,
// skrivbordsappen, servern (cleanEvent) och klienten (skattkista.js). Diamanter och antal personer
// går i de befintliga fälten diamonds/count.
function tillMs(v){const n=Number(v);if(!Number.isFinite(n)||n<=0)return 0;return n<1e12?Math.round(n*1000):Math.round(n)}
function envelopeFields(data){
  const e=data?.envelopeInfo;
  if(!e||!e.envelopeId)return null;
  const bild=e.sendUserAvatar?.urlList?.[0]||e.sendUserAvatar?.urlListList?.[0]||'';
  const namn=text(e.sendUserName,120);
  return{userId:text(e.sendUserId,160),username:namn,name:namn,profileImage:text(bild,1200),
    diamonds:number(e.diamondCount,1e9),count:number(e.peopleCount,1e6),
    kistaId:text(e.envelopeId,160),oppnasAt:tillMs(e.unpackAt),kistaDold:Number(data?.display)===2};
}
function tillMolnet(typ){return TILL_MOLNET.has(typ)}

// GUARDIAN — UPPMATT, INTE GISSAD (2026-09-01, inspelning med VYRA_INSPELNING_TYPER=alla).
//
// TikTok annonserar en Guardians entré som ett BARRAGE med subType 'guardian_entrance'. Samma
// sandning bar tre andra BARRAGE-subTypes — fans_entrance (16), user_level_entrance (5) och
// fans_upgrade (3) — sa jamforelsen maste vara EXAKT, aldrig en delstrangssokning: TikTok saljer
// dessutom en gava som heter "Guardian Wings", och en ordsokning i payloaden hade tant emblemet
// for varje sald sadan gava.
//
// `scene` bar samma varde som `subType` i varje uppmatt exemplar och lases som reserv — men bara
// den, aldrig hela payloaden.
function arGuardianEntrance(data){
  return String(data?.subType||data?.scene||'').trim().toLowerCase()==='guardian_entrance';
}

// SUPER FAN-ENTRÉN — #361 fynd 2, uppmatt 2026-09-06 (28 min, 5 handelser).
//
// Kommer som WebcastBarrageMessage, msgType 11 (FANS_LEVEL_ENTRANCE i protot) — SAMMA rör som
// Guardian och fans_upgrade, sa det ar en gren till i bryggans befintliga BARRAGE-lyssnare. Bar
// fansLevelParam.currentGrade (uppmatt 50), en badge, egen bakgrundsbild och en bandanimation.
//
// IGENKANNINGEN AR BIBLIOTEKETS EGEN, ordagrant. tiktok-live-connector 2.5.0 (processDecodedData,
// fallet WebcastBarrageMessage) emitterar superFanJoin nar content.key ELLER
// commonBarrageContent.key innehaller 'ttlive_superfan_commentnotif_superfanjoined' — och det var
// DEN regeln som sorterade ut de fem SUPER_FAN_JOIN-raderna i inspelningen. En egen regel hade
// kunnat sortera annorlunda an mätningen. Bara de tva nyckelfalten lases, aldrig hela payloaden.
//
// msgType ensam duger INTE: 11 ar "fanklubbsentré" i allmanhet, och fans_entrance (34 st
// 2026-09-01) ar mycket vanligare an super fan-entrén.
//
// NIVAN LAGGS I fanClubLevel, inget nytt falt. currentGrade ar fanklubbsnivan, faltet bars redan
// av alla tre vitlistor (molnets cleanEvent, desktopens cleanEvent, klientens teamLevel), och
// TikToks egen uppgift i eventet ar battre an badge-harledningen i baseUser. Saknas den faller vi
// tillbaka pa badgen.
//
// BILDERNA ar TikToks fardiga grafik. `background` ar det UPPMATTA namnet; protot v2 kallar det
// `backGround` och lases som reserv. Badge-bilden ligger i image.image eller combine.icon beroende
// pa badgens displayType.
const SUPERFAN_NYCKEL='ttlive_superfan_commentnotif_superfanjoined';
function arSuperfanEntre(data){
  return [data?.content?.key,data?.commonBarrageContent?.key]
    .some(v=>typeof v==='string'&&v.toLowerCase().includes(SUPERFAN_NYCKEL));
}
function bildUrl(m){return text(m?.urlList?.[0]||m?.urlListList?.[0]||m?.url||'',1200)}
function superfanFields(data){
  if(!arSuperfanEntre(data))return null;
  const bas=baseUser(data);
  const niva=Math.round(number(data?.fansLevelParam?.currentGrade,50));
  const badge=data?.badge||{};
  return{...bas,
    fanClubLevel:niva||bas.fanClubLevel,
    superfanBadge:bildUrl(badge.image?.image)||bildUrl(badge.combine?.icon)||bildUrl(badge.image),
    superfanBakgrund:bildUrl(data?.background)||bildUrl(data?.backGround),
    superfanBand:bildUrl(data?.ribbonAnimation)};
}


// BOOSTING GLOVE-KORTEN — WebcastLinkMicBattleItemCard (2026-10-10).
//
// UPPMATT I DAVIDS SANDNING 2026-10-09 (TikTok LIVE Studios egen logg): 96 LinkMicBattleItemCard
// mot 57 LinkmicBattleTaskMessage. Tittarna skickar "boosting glove" som ett KORT
// (useCriticalStrikeCard: multiple '5', effectLastDuration '30', effectTimeSec, toAnchorId) —
// inte som ett boost-fonster i LINK_MIC_BATTLE_TASK. Bryggan lyssnade bara pa TASK, och
// tiktok-live-connector 2.4.0 hade inte ens kortet i sitt proto; 2.5.0 har det
// (WebcastEvent.LINK_MIC_BATTLE_ITEM_CARD).
//
// VARDENA AR STRANGAR (int64 i protot): '5', '30', '1791577892'. number() tar dem.
// KORTET HAR EN MOTTAGARE. anchorId/toAnchorId ar varden vars gavor multipliceras. Ett kort till
// MOTSTANDAREN ska inte tanda var overlay — i loggen gick Tjaotts kort till Bertil, inte till
// David. Darfor kravs mittAnkarId i arGloveKort; saknas det slapps kortet igenom med en logg,
// hellre en handske for mycket an en battle utan.
//
// BattleCardMsgType: 2 = USE_CRITICAL_STRIKE_CARD (Boosting Glove), 12 = USE_VAULT_GLOVE_CARD
// (samma handske, annan kortsort, 'multiple' pa cardInfo). 4 = AWARD_CARD_NOTICE
// ("Contributors got match power-ups") bar ingen multiplikator och ska inte tanda nagot.
const KORT_CRIT=2, KORT_VAULT=12;
function battleKortFields(data){
  const rot=data&&typeof data==='object'?data:{};
  const typ=number(rot.msgType,99);
  const crit=rot.useCriticalStrikeCard||null, vault=rot.useVaultGloveCard||null;
  const bar=typ===KORT_CRIT?crit:typ===KORT_VAULT?vault:null;
  const info=(bar&&bar.cardInfo)||{};
  const vanlig=info.common||{};
  return{
    sort:typ===KORT_CRIT?'crit':typ===KORT_VAULT?'vault':'',
    multiplier:number(info.multiple??vanlig.multiple,100),
    // effectTimeSec: nar kortet BORJAR galla (TikToks klocka, sekunder). sendTimeSec ar nar det
    // skickades — uppmatt 3 s respektive 31 s fore effekten nar tva kort lag i ko.
    effektStart:number(info.effectTimeSec??vanlig.effectTimeSec,Number.MAX_SAFE_INTEGER)||Number.MAX_SAFE_INTEGER,
    effektSekunder:number(info.effectLastDuration??vanlig.effectLastDuration,86400),
    anchorId:text((bar&&bar.anchorId)||info.toAnchorIdStr||info.toAnchorId||'',160),
    sandareId:text(info.sendUser?.user?.userId||info.sendUser?.userId||'',160),
    battleId:text(rot.battleId||rot.battle_id||'',64),
    msgType:typ,
    skickatAt:number(rot.common?.createTime,Number.MAX_SAFE_INTEGER)
  };
}
function arGloveKort(k,mittAnkarId){
  if(!k||!k.sort||!(k.multiplier>=2))return false;
  const mitt=String(mittAnkarId||'').trim();
  return !mitt||!k.anchorId||k.anchorId===mitt;
}
// Samma vantan som boost-fonstret: effektens start raknad inom TikToks klocka, tak tio minuter.
function kortFordrojningMs(k){
  return boostFordrojningMs(k&&{fonsterStart:k.effektStart,skickatAt:k.skickatAt});
}
module.exports={battleKortFields,arGloveKort,kortFordrojningMs,text,number,battleProbe,armelag,karta,tillVardenAv,ligaFields,battleTaskFields,arBoostFonster,boostFordrojningMs,profileImageOf,isStreakable,isFinalFrame,streakNyckel,streakBeslut,tystaStreaks,STREAK_GLOMS_MS,STREAK_TYST_MS,sourceId,identityOf,baseUser,arVarden,giftFields,likeFields,battleFields,cloudEvent,tillMolnet,TILL_MOLNET,arGuardianEntrance,arSuperfanEntre,superfanFields,emoteFields,fansUppgradering,barrageForm,barrageRorNiva,armeMvp,mvpFields,envelopeFields};
