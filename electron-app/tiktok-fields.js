'use strict';
// Rena faltfunktioner for skrivbordsappens TikTok-anslutning.
//
// VARFOR EN EGEN FIL. Funktionerna nedan lag i tiktok-service.js, som gor `require(
// 'tiktok-live-connector')` pa modulniva. Den modulen finns bara i electron-app/node_modules, och
// CI kor `npm ci` i ROTEN — ett rotprov som laddade tjansten foll darfor i CI aven nar logiken var
// ratt. Utbruten hit har filen NOLL beroenden och gar att prova var som helst, precis som
// tiktok-bridge/normalizer.js.
//
// DEN HAR FILEN AR DESKTOPVAGENS MOTSVARIGHET TILL normalizer.js. De tva far inte glida isar: de
// matar samma widgetar, och en skillnad syns bara for den som rakar kora den ena vagen.
// tests/desktop-paritet.test.js jamfor dem falt for falt.

const { tvaLag } = require('./matchpuls');
function text(value, max = 500) {
  return String(value ?? '').slice(0, max);
}

function number(value, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.min(max, parsed)) : 0;
}

// Mirrors tiktok-bridge/normalizer.js's profileImageOf: take the largest avatar TikTok offers
// (avatarLarger 1080, avatarMedium 720) before falling back to profilePictureUrl, whose variant is
// unspecified, and to avatarThumb, which is only 100x100. Keeping web and desktop identical here
// matters because both feed the same widgets.
function avatarOf(data) {
  const user = data?.user || data;
  return text(
    user?.avatarLarge?.urlList?.[0] || user?.avatarLarge?.urlListList?.[0]
    || user?.avatarLarger?.urlList?.[0] || user?.avatarLarger?.urlListList?.[0]
    || user?.avatarMedium?.urlList?.[0] || user?.avatarMedium?.urlListList?.[0]
    || data?.profilePictureUrl || user?.profilePictureUrl
    || user?.avatarThumb?.urlList?.[0] || user?.avatarThumb?.urlListList?.[0]
    || '', 2048);
}

// userIdentity (isModeratorOfAnchor/isSubscriberOfAnchor/isFollowerOfAnchor) only exists on chat,
// gift and emote messages in TikTok's protocol — join/like/follow/share/member messages don't carry
// it, so those event types always report false here regardless of the viewer's real status. Mirrors
// tiktok-bridge/normalizer.js's identityOf.
//
// Moderatorn bärs OCKSÅ av en badge i user.badgeList, sceneType 1 (2026-11-17, samma rättelse som
// tiktok-bridge/normalizer.js harModeratorBadge — se kommentaren där). Utan den räknades en
// moderator vars chattmeddelande saknade userIdentity som tittare.
const BADGE_MODERATOR = 1;
function harModeratorBadge(user) {
  for (const b of user?.badgeList || []) if (Number(b?.sceneType) === BADGE_MODERATOR) return true;
  return false;
}
function identityOf(data) {
  const id = data?.userIdentity;
  return { isModerator: !!id?.isModeratorOfAnchor || harModeratorBadge(data?.user), isFollower: !!id?.isFollowerOfAnchor, isSubscriber: !!id?.isSubscriberOfAnchor };
}

// NIVAERNA BOR I badgeList, atskilda av sceneType. Speglar tiktok-bridge/normalizer.js exakt —
// samma uppmatning, samma val. Inspelning 2026-09-01 (3710 rader):
//   sceneType 10  fanklubbsniva  1269 st, ALLA med privilegeLogExtra.level, spann 1-50
//   sceneType  8  niva ("Lv.")    938 st, ALLA med privilegeLogExtra.level, spann 1-34
//   sceneType 16 (guardian) och 1 (moderator) bar ocksa level, satt till "0"
// De tva falt koden lasta forut finns inte i verklig trafik: fansClub 0 forekomster,
// payGrade.level 0 i alla 1226. Filnamnet i ikonen ar en HINK, inte nivan (fel i 1646 fall), och
// combine.str ar nivan for nivabadgen men klubbens NAMN for fanklubbsbadgen.
const BADGE_FANKLUBB = 10, BADGE_NIVA = 8;
function nivaFranBadge(user, sceneType) {
  for (const b of user?.badgeList || []) {
    if (Number(b?.sceneType) !== sceneType) continue;
    const n = Number(b?.privilegeLogExtra?.level);
    if (n > 0) return n;
  }
  return 0;
}

// VARDENS EGNA CHATTRADER (2026-11-22) — samma regel som tiktok-bridge/normalizer.js arVarden.
// TikTok markerar inte streamern som moderator i sitt eget rum, sa Quiz (!quiz) och Ordjakten
// (!nästa, !lösning) kunde inte styras av streamern. falt = { userId, username } (desktopens baseUser bar inget userId).
function arVarden(falt, ankarId, rumNamn) {
  const id = String(falt && falt.userId || '').trim(), ankare = String(ankarId || '').trim();
  if (ankare && id && id === ankare) return true;
  const namn = String(falt && falt.username || '').trim().toLowerCase(), rum = String(rumNamn || '').trim().replace(/^@/, '').toLowerCase();
  return !!(rum && namn && namn === rum);
}

function baseUser(data) {
  const user = data?.user || data;
  return {
    // uniqueId FINNS INTE i tiktok-live-connector 2.x — uppmatt 0 av 1333 event i en skarp
    // sandning. Utan reserven pa displayId blir VARJE desktop-event namnlost: inte bara nivaerna,
    // utan gavor, foljare, allt. Molnvagens baseUser foll redan tillbaka pa displayId; den har
    // gjorde det inte, och det ar hela skillnaden mellan en fungerande och en tom widget.
    username: text(user?.uniqueId || user?.displayId || data?.uniqueId, 100),
    name: text(user?.nickname || data?.nickname || user?.uniqueId || user?.displayId, 500),
    profileImage: avatarOf(data),
    // TikTok's "Enigma" mode lets a viewer browse/gift anonymously (mask on). Surfacing this lets
    // Events optionally exclude them, same as tiktok-live-proto exposes it on every User struct.
    isAnonymous: !!(data?.user?.enigmaInfo?.isEnigmaMaskOn || data?.enigmaInfo?.isEnigmaMaskOn),
    ...identityOf(data),
    // "Team" level in TikTok's own UI = the viewer's Fan Club level with this streamer specifically.
    fanClubLevel: number(nivaFranBadge(user, BADGE_FANKLUBB) || user?.fansClub?.data?.level),
    // Gifter-badgens niva. Faltet SAKNADES HELT pa desktopvagen — Gifter Level Up (9 designer)
    // kunde darfor aldrig tanda for den som kor skrivbordsappens egen anslutning.
    gifterLevel: number(nivaFranBadge(user, BADGE_NIVA) || user?.payGrade?.level)
  };
}

// GUARDIAN. Uppmatt 2026-09-01: BARRAGE med subType 'guardian_entrance' — atta event, alla fran
// samma person av ~59 tittare.
//
// REGELN AR EN KOPIA AV normalizer.arGuardianEntrance, OCH DET AR ETT TVANG, inte slarv.
// electron-builder paketerar en EXPLICIT filnamnslista (electron-app/package.json build.files);
// en require utanfor electron-app/ hade saknats i .exe:n och kraschat appen vid start med
// "Cannot find module". Kopian ar darfor priset for att kunna paketeras alls.
//
// Priset betalas av ett PROV i stallet: tests/desktop-paritet.test.js kor bada implementationerna
// mot samma tabell av indata och kraver identiskt svar. Glider de isar faller det provet.
//
// Jamforelsen ar EXAKT, aldrig en delstrangssokning: TikTok saljer en gava som heter
// "Guardian Wings", och en ordsokning hade tant emblemet for varje sald sadan gava.
function arGuardianEntrance(data) {
  return String(data?.subType || data?.scene || '').trim().toLowerCase() === 'guardian_entrance';
}

// FANS_UPGRADE — TikToks EGEN nivahojning. Uppmatt 2026-09-01: fem exemplar, nivaer 32/18/10/19/11.
//
//   subType  'fans_upgrade'
//   pieces[0].stringValue = NYA nivan
//
// KOPIERAD FRAN normalizer.fansUppgradering AV SAMMA SKAL SOM arGuardianEntrance: electron-builder
// paketerar en explicit filnamnslista, och en require utanfor electron-app/ hade saknats i .exe:n.
// Priset betalas av tests/desktop-paritet.test.js, som kor bada implementationerna mot samma
// tabell och kraver identiskt svar.
//
// fran = till-1 ar ett ANTAGANDE: TikTok sager bara vilken niva som natts. Samma standard som
// klientens trigger redan anvander. Niva 1 ger ingen stampel — molnets hojning() kraver fran >= 1.
function fansUppgradering(data) {
  if (String(data?.subType || data?.scene || '').trim().toLowerCase() !== 'fans_upgrade') return null;
  const raa = data?.content?.pieces?.[0]?.stringValue;
  const till = Number(raa);
  if (!Number.isInteger(till) || till < 2 || till > 50) return null;
  if (String(raa).trim() === '') return null;
  return { ...baseUser(data), fanClubLevel: till, fanLevelUp: { from: till - 1, to: till } };
}

// SUPER FAN-ENTRÉN (#361 fynd 2). KOPIERAD FRAN normalizer.arSuperfanEntre/superfanFields av samma
// paketeringsskal som arGuardianEntrance. tests/desktop-paritet.test.js kor bada mot samma tabell.
//
// Regeln ar tiktok-live-connectors egen (superFanJoin): content.key eller commonBarrageContent.key
// innehaller nyckeln nedan. msgType 11 ensam duger inte — den bars ocksa av vanliga fanklubbsentréer.
const SUPERFAN_NYCKEL = 'ttlive_superfan_commentnotif_superfanjoined';
function arSuperfanEntre(data) {
  return [data?.content?.key, data?.commonBarrageContent?.key]
    .some(v => typeof v === 'string' && v.toLowerCase().includes(SUPERFAN_NYCKEL));
}
function bildUrl(m) {
  return text(String(m?.urlList?.[0] || m?.urlListList?.[0] || m?.url || '').trim(), 1200);
}
function superfanFields(data) {
  if (!arSuperfanEntre(data)) return null;
  const bas = baseUser(data);
  const niva = Math.round(number(data?.fansLevelParam?.currentGrade, 50));
  const badge = data?.badge || {};
  return { ...bas,
    fanClubLevel: niva || bas.fanClubLevel,
    superfanBadge: bildUrl(badge.image?.image) || bildUrl(badge.combine?.icon) || bildUrl(badge.image),
    superfanBakgrund: bildUrl(data?.background) || bildUrl(data?.backGround),
    superfanBand: bildUrl(data?.ribbonAnimation) };
}

module.exports = { battleStatusAv, armeMvp, mvpFields, text, number, avatarOf, identityOf, baseUser, arVarden, nivaFranBadge,
  arGuardianEntrance, fansUppgradering, arSuperfanEntre, superfanFields,
  BADGE_FANKLUBB, BADGE_NIVA };

// ---- BATTLE MVP OCH battleStatus — SPEGLADE UR tiktok-bridge/normalizer.js ---------------------
//
// #381: molnet tar emot typen `battle_mvp` och battle-mvp-session.js tander widgeten pa den, men
// SKRIVBORDSAPPEN sande den aldrig. tiktok-service.js emitterade elva typer och battle_mvp var
// ingen av dem. Battle MVP fungerade alltsa pa molnvagen och var HELT TYST pa desktopvagen.
//
// Tva led saknades, inte ett: sjalva typen, och `battleStatus` som ar grinden som oppnar en
// MVP-session (battle-mvp-session.js). Ordet fanns inte en enda gang i electron-app/.
//
// SPEGLINGEN AR ORDAGRANN MED FLIT. Faltnamn, ordning och gransfall foljer normalizer.js rad for
// rad — det ar samma kontrakt, och tva egna tolkningar av samma payload ar exakt den sortens glapp
// som gor att en widget tands pa ena vagen och inte pa den andra. Provet
// electron-app/test/battle-mvp-paritet.test.js kor BADA implementationerna mot samma uppmatta
// payloader och kraver identiska svar; glider de isar faller det.
const BATTLE_ACTION = { 4: 'battle_started', 5: 'battle_finished', 6: 'battle_finished' };
const BATTLE_STATUS = { 1: 'battle_started', 2: 'battle_finished', 3: 'battle_punish_started', 4: 'battle_punish_finished' };

function battleStatusAv(data, battle) {
  return BATTLE_ACTION[Number(data?.action)]
    || BATTLE_STATUS[Number(data?.battleSettings?.status)]
    || text(battle?.status || battle?.battleStatus || '', 64);
}

// TIKTOK SKICKAR ARMELISTAN I TVA FORMER, och bada maste lasas — den ena bar `armies` som ett
// OBJEKT nycklat pa ankar-id, den andra `teamArmies` som en array. Uppmatt 2026-09-04: i 450 rader
// var `teamArmies` en TOM array i varenda rad, sa en implementation som bara laser den hade svarat
// null pa fyra battle-slut i rad. Se tiktok-bridge/test/armies-mvp-tva-former.test.js.
function vartLagsGivare(data, ankare) {
  // 2 mot 2: nyckeln i `armies` kan peka på motståndarnas givare. Se tvaLag i matchpuls.js.
  const tv = tvaLag(data, ankare);
  if (tv) { const g = tv.vi.userArmies; return Array.isArray(g) ? g : Array.isArray(g && g.userArmies) ? g.userArmies : null; }
  const armies = data && data.armies;
  if (armies && typeof armies === 'object' && !Array.isArray(armies)) {
    for (const nyckel of Object.keys(armies)) {
      const lag = armies[nyckel];
      if (String(nyckel).trim() !== ankare && String((lag && lag.anchorIdStr) || '').trim() !== ankare) continue;
      if (Array.isArray(lag && lag.userArmies)) return lag.userArmies;
      if (Array.isArray(lag && lag.userArmies && lag.userArmies.userArmies)) return lag.userArmies.userArmies;
      return null;
    }
  }
  const vart = (data && data.teamArmies || []).find(t =>
    (t && t.teamUser || []).some(u => String((u && u.userIdStr) || '').trim() === ankare));
  if (!vart) return null;
  if (Array.isArray(vart.userArmies && vart.userArmies.userArmies)) return vart.userArmies.userArmies;
  if (Array.isArray(vart.userArmies)) return vart.userArmies;
  return null;
}

// GISSA INTE. Utan ankar-id gar det inte att veta vilken sida som ar var, och en MVP fran
// MOTSTANDARENS lag i var egen overlay ar varre an ingen MVP alls. triggerReason 2 ar det enda
// uppmatta varde som betyder "matchen ar slut och listan ar slutgiltig".
function armeMvp(data, mittAnkarId) {
  const ankare = String(mittAnkarId || '').trim();
  if (!ankare) return null;
  if (Number(data?.triggerReason) !== 2) return null;
  const givare = vartLagsGivare(data, ankare);
  if (!givare) return null;
  const lista = givare
    .map(b => ({
      name: text(b?.nickname, 120), score: number(b?.score, 1e12),
      profileImage: text(b?.avatarThumb?.urlList?.[0] || '', 1200)
    }))
    .filter(b => b.score > 0 && b.name);
  if (!lista.length) return null;
  lista.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return lista[0];
}

// BADA FALTNAMNEN FYLLS, precis som i molnet: name/score las av media.js triggerBattleMvp, medan
// username/coins ar det handelsen faktiskt bar genom bussen. Utan bada tappas namnet eller poangen
// beroende pa vilken ande som laser. battleId foljer med sa klienten kan deduplicera per match —
// utan den kan widgeten tandas tva ganger, en gang av TikToks lista och en gang av
// battle-mvp-session.js egen rakning.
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
function mvpFields(data, mittAnkarId) {
  const mvp = armeMvp(data, mittAnkarId);
  if (!mvp) return null;
  return {
    name: mvp.name, username: mvp.name, score: mvp.score, coins: mvp.score,
    profileImage: mvp.profileImage, battleId: text(data?.battleId, 160),
    match: matchresultat(data, mittAnkarId)
  };
}

// ---- SKATTKISTAN — SPEGLAD UR tiktok-bridge/normalizer.js envelopeFields ----------------------
//
// Samma fält och samma enhetsregel som bryggan: kistaId, oppnasAt (ms), kistaDold, samt
// diamanter och antal personer i de befintliga fälten diamonds och count. En kista som bara
// fungerade på molnvägen hade varit ett nytt #381 — typen fanns, men skrivbordsappen sände den aldrig.
function tillMs(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n < 1e12 ? Math.round(n * 1000) : Math.round(n);
}
function envelopeFields(data) {
  const e = data?.envelopeInfo;
  if (!e || !e.envelopeId) return null;
  const bild = e.sendUserAvatar?.urlList?.[0] || e.sendUserAvatar?.urlListList?.[0] || '';
  const namn = text(e.sendUserName, 120);
  return {
    userId: text(e.sendUserId, 160), username: namn, name: namn, profileImage: text(bild, 1200),
    diamonds: number(e.diamondCount, 1e9), count: number(e.peopleCount, 1e6),
    kistaId: text(e.envelopeId, 160), oppnasAt: tillMs(e.unpackAt), kistaDold: Number(data?.display) === 2
  };
}
module.exports.envelopeFields = envelopeFields;

// ---- MATCHEN, HANDSKARNA OCH STICKERS — KOPIERADE UR tiktok-bridge/normalizer.js (2026-12-29) ---
//
// Appens egen anslutning läste matchens poäng ur fält TikTok inte skickar, så varje match slutade 0–0 och
// Actions för vinst och förlust startade aldrig. Handskar och boost skickades inte alls, och
// fanklubb-stickers saknade emotePaket. Funktionerna är ordagranna kopior: appen kan inte läsa filer
// utanför electron-app/ när den är paketerad. electron-app/test/egen-anslutning.test.js kräver att de är
// lika tecken för tecken; varför varje regel ser ut som den gör står i normalizer.js.
const BOOST_TAK_MS = 600000;
const KORT_CRIT = 2, KORT_VAULT = 12;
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
function matchKvarSek(data){
  const s=data&&data.battleSettings||{};
  const start=Number(s.startTimeMs),langd=Number(s.duration),nu=Number(data&&data.common&&data.common.createTime);
  if(!(start>1e12&&langd>0&&langd<=3600&&nu>1e12))return null;
  const kvar=(start+langd*1000-nu)/1000;
  return kvar>0&&kvar<=3600?Math.round(kvar):null;
}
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
function boostFordrojningMs(f){
  if(!f||typeof f!=='object')return 0;
  const start=Number(f.fonsterStart),skickat=Number(f.skickatAt);
  if(!Number.isFinite(start)||start<=0||start>=Number.MAX_SAFE_INTEGER)return 0;
  if(!Number.isFinite(skickat)||skickat<=0)return 0;
  const ms=start*1000-skickat;
  if(!Number.isFinite(ms)||ms<=0)return 0;
  return Math.min(ms,BOOST_TAK_MS);
}
function arBoostFonster(f){
  return !!f && f.multiplier>=2 && (f.steg===0 || (f.steg===2&&(f.resultat===0||f.resultat===2)));
}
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
function kortFordrojningMs(k){
  return boostFordrojningMs(k&&{fonsterStart:k.effektStart,skickatAt:k.skickatAt});
}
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
Object.assign(module.exports, { battleFields, ligaFields, battleTaskFields, boostFordrojningMs, arBoostFonster,
  battleKortFields, arGloveKort, kortFordrojningMs, emoteFields });
