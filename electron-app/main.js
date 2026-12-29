/*! VYRA — Copyright © 2026 VYRA. Alla rättigheter förbehållna / All rights reserved.
 * Proprietär kod, inte öppen källkod — se LICENSE. Proprietary code, not open source — see LICENSE.
 * Kopiering, återskapande eller AI-träning på koden, även med hjälp av AI-verktyg, är inte tillåten utan skriftligt tillstånd.
 * Copying, recreating or training AI models on this code, including with AI tools, is not permitted without written permission. */
const { app, BrowserWindow, Menu, session, dialog, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { startLocalServer } = require('./local-server');
const { OBS_PORT } = require('./obs-lank');
const { vaktaKrysset } = require('./stang-vakt');
const Texter = require('./app-texter');
const { createTikTokService, lyssnaPaRum } = require('./tiktok-service');
const { createObsService } = require('./obs-service');
const { skapaChattbot } = require('./chattbot');
const { skapaTiktokChatt } = require('./tiktok-chatt');
const { skapaBattle } = require('./battle-fonster');
const Updater = require('./updater');
const { uppdateraVidStart, skapaStartare } = require('./store-uppdatering');
const { synkaPlugin, elgatoKatalogWindows } = require('./streamdeck-sync');

const PORT = 4173;
const CLOUD_ORIGIN = 'https://vyralive.app';
let splash, main, httpServer;
let updateCheckRunning=false;
let desktopAuthTimer;
// Ett lofte medan butiken fragas eller uppdateringen pagar vid start, annars null. Studiofonstret vantar pa det.
let uppdateringKlar=null;
// Ett terminalt hinder forklaras en gang per korning, inte en gang per pollning.
let entryReasonShown=false;
// Molnets sessionskaka, bryggad hit nar inloggningen ar klar. Den ar satt for vyralive.app och
// skickas aldrig till 127.0.0.1, sa den lokala Studion har ingen egen session — den lokala servern
// faster den har pa anrop den vidarebefordrar. Vardet stannar i huvudprocessen och nar aldrig
// sidans JS.
let cloudSessionCookie='';
// Workspace-id:t som TikTok-eventen ska bokforas pa. Satts pa samma stalle som kakan ovan, av samma
// skal: bada ar kanda forst nar behorighetsgrinden svarat ok. Utan det speglar local-server.js
// ingenting till molnet, och da sparas ingen statistik alls.
let cloudWorkspaceId='';

// Diagnostics: this process runs detached (no visible console), so log to a file we can inspect —
// console.log alone is invisible once packaged.
const logPath = path.join(app.getPath('temp'), 'vyra-electron-debug.log');
function log(...args) {
  const line = `[${new Date().toISOString()}] ${args.join(' ')}\n`;
  try { fs.appendFileSync(logPath, line); } catch { /* ignore */ }
}
process.on('uncaughtException', err => log('UNCAUGHT EXCEPTION:', err.stack || err.message));
process.on('unhandledRejection', err => log('UNHANDLED REJECTION:', err?.stack || err));

app.commandLine.appendSwitch('disable-gpu');
log('main.js starting, isPackaged =', app.isPackaged, 'log at', logPath);

// EN VYRA I TAGET (David 2026-12-29: "appen startade men meddelandet att den laddar är på, sen kommer det
// logga in"). Ett dubbelklick startade två kopior i samma sekund. Den andra fick varken porten eller
// inloggningen, så den visade startrutan ovanpå den riktiga Studion och bad sedan om inloggning.
// Nu avslutas kopian direkt, och fönstret som redan finns kommer fram.
const ensam = app.requestSingleInstanceLock();
let studionSyns = false;
if (!ensam) { log('VYRA är redan igång, avslutar den här kopian'); app.quit(); }
else app.on('second-instance', () => {
  // Medan Studion laddar är det startrutan som gäller: fönstret under är inte klart att visas.
  const f = studionSyns ? main : splash;
  log('VYRA startades igen, visar', studionSyns ? 'studion' : 'startrutan');
  if (!f || f.isDestroyed()) return;
  if (f.isMinimized()) f.restore();
  f.show(); f.focus();
});

function appRoot() {
  // Dev: electron-app/ sits inside the repo, the actual app files are one level up.
  // Packaged: resources/app bar BARA Stream Deck-pluginet (extraResources). Studion hamtas fran molnet
  // och sparas pa disk nar den anvands, se webbcache.js.
  return app.isPackaged ? path.join(process.resourcesPath, 'app') : path.join(__dirname, '..');
}

const T = (namn, x) => Texter.text(app.getLocale(), namn, x);
const S = (nr, x) => Texter.start(app.getLocale(), nr, x);

const iconPath = path.join(__dirname, 'icon.ico');

function createSplash() {
  log('createSplash()');
  splash = new BrowserWindow({
    width: 520, height: 340, frame: false, resizable: false, movable: true,
    center: true, show: true, backgroundColor: '#0a0611', icon: iconPath,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true }
  });
  splash.loadFile(path.join(__dirname, 'splash.html'), { query: { v: app.getVersion() } });
  splash.setMenu(null);
  splash.webContents.once('dom-ready', () => splash.webContents.executeJavaScript(
    `document.querySelector('.status').textContent=${JSON.stringify(S(0))};document.getElementById('rad').textContent=${JSON.stringify(S(3))}`).catch(() => {}));
  splash.webContents.on('did-fail-load', (e, code, desc) => log('splash did-fail-load', code, desc));
  splash.on('closed', () => log('splash closed'));
}

async function createMainWindow() {
  log('createMainWindow()');
  // A reinstall or update must never revive cached frontend files from an older VYRA build.
  // Keep cookies/localStorage (account and layouts), but remove HTTP, service-worker and Cache API
  // content before either the cloud Studio or the bundled local Studio is opened.
  await session.defaultSession.clearCache();
  await session.defaultSession.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] });
  // TikTok-event-avlasaren (borttagen 2026-09-24) loggade in anvandaren pa TikTok i en BESTANDIG
  // session, 'persist:vyra-tiktok-events'. Koden ar borta, men partitionen ligger kvar i userData
  // pa varje maskin som provade funktionen — riktiga TikTok-inloggningskakor utan nagot kvar som
  // kan na dem eller rensa dem. Den har tvatten kors vid varje start: den ar gratis nar mappen
  // redan ar tom, och far aldrig hindra appen fran att starta.
  // Lagren star utskrivna med flit: ett anrop UTAN argument rensar allt i den session det star pa,
  // och den formen far inte finnas i den har filen. test/clean-update.test.js vaktar det genom att
  // lasa kallan som text — sa den formen far inte ens skrivas ut i en kommentar har.
  try {
    await session.fromPartition('persist:vyra-tiktok-events').clearStorageData({
      storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'cachestorage']
    });
  } catch (error) { log('kunde inte rensa gamla TikTok-event-sessionen', error?.message); }
  main = new BrowserWindow({
    width: 1360, height: 860, minWidth: 1000, minHeight: 680,
    show: false, backgroundColor: '#08090d', autoHideMenuBar: true, icon: iconPath,
    // backgroundThrottling: false — FYRVERKERIET TYSTNADE I ETT MINIMERAT FÖNSTER (David live 2026-12-24).
    // Chromium pausar requestAnimationFrame i ett dolt fönster, och Gåvoraketernas ljud signaleras av
    // raketen när den ritas. Uppmätt med samma gåva: minimerat gav 0 ljud och ingen raket, med raden
    // nedan vissling och smäll som i ett öppet fönster. Streamern har LIVE Studio eller spelet framför.
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, backgroundThrottling: false }
  });
  Menu.setApplicationMenu(null);
  const localOrigin=`http://127.0.0.1:${PORT}`;
  /* startruta-tills-redo */
  // STARTRUTAN LIGGER KVAR TILLS DEN NYA STUDION AR RITAD (David 2026-12-03: "den gamla designen
  // kommer upp sen andras till nya", "loggar ut sen ar man inne"). Fonstret visades vid ready-to-show,
  // ~1 s in, medan sidan fortfarande var molnets inloggningssteg. Darefter syntes: grundvyn ur
  // studio.js (den gamla "Live-engagemang"-oversikten) i ~0,6 s, bytet till den lokala Studion och
  // samma gamla vy i ytterligare ~5,5 s — tills studio-natt.js och overview-premium.js laddats via
  // skript-svansen i media.js. Uppmatt 2026-12-03 i tre korningar mot det riktiga kontot.
  //
  // Nu visas fonstret bara nar nagot finns for anvandaren att se: den nya Studion ar ritad, molnet
  // vill ha en inloggning (stabilt, tva sonder i rad), ett hinder ska forklaras, eller molnet gar
  // inte att na. Ett nodfall visar fonstret efter 30 s oavsett — hellre en gammal vy an en evig ruta.
  let fonsterVisat=false, redoTimer=null, inloggningIRad=0, gateSedan=0, ritadSedan=0;
  const visaFonster=varfor=>{
    if(fonsterVisat||!main||main.isDestroyed())return;
    // En uppdatering pagar: startrutan ligger kvar. Lyckas den avslutar Windows appen, annars visas
    // fonstret har sa fort uppdateringen gett upp.
    if(uppdateringKlar){uppdateringKlar.then(()=>visaFonster(varfor));return}
    fonsterVisat=true; clearInterval(redoTimer); clearTimeout(nodfallTimer);
    log('main show:',varfor);
    main.show(); studionSyns=true;
    if(splash&&!splash.isDestroyed())splash.destroy();
  };
  const nodfallTimer=setTimeout(()=>visaFonster('nodfall efter 30 s'),30000);
  nodfallTimer.unref?.();
  // Den nya Studion ar ritad nar nattskalet (studio-natt.js) och hemsidan (overview-premium.js) har
  // laddats och grundvyns gamla oversikt inte langre star i #view.
  const ALLT_LADDAT_OCH_STILLA=`(()=>{if(!window.__vyraStilla){window.__vyraStilla=performance.now();new MutationObserver(()=>{window.__vyraStilla=performance.now()}).observe(document.documentElement,{childList:true,subtree:true})}const ramar=[...document.querySelectorAll('iframe')].every(f=>{try{return !f.contentDocument||f.contentDocument.readyState==='complete'}catch(e){return true}});return document.readyState==='complete'&&ramar&&performance.now()-window.__vyraStilla>500})()`;
  const NY_STUDIO_RITAD=`(()=>{const v=document.getElementById('view');return document.readyState!=='loading'&&!!window.VyraNatt&&!!window.VyraPremiumHome&&!!v&&!/Live-engagemang/.test(v.innerText||'')})()`;
  // INLOGGNINGSRUTAN PA DEN LOKALA STUDION KAN ALDRIG FUNGERA: den postar till 127.0.0.1, som svarar
  // 405 (se desktop-auth.test.js). Inloggningen ar redan provad mot molnet innan sidan oppnas, sa en
  // ruta har ar ett tillfalligt fel i auth-client:s forsta fraga — inte en utloggning. Den doljs fran
  // forsta stund (did-navigate, fore sidans skript). Den loggas, sa ett aterkommande fel syns.
  main.webContents.on('did-navigate',(e,url)=>{
    if(!String(url||'').startsWith(localOrigin))return;
    main.webContents.insertCSS('.auth-gate{display:none!important}').catch(()=>{});
    // Kontrollen startar har och inte i did-finish-load: den lokala sidan nar 'complete' forst langt
    // efter att Studion ar ritad (uppmatt: inte inom 25 s), sa fonstret visades aldrig fore nodfallet.
    vantaPaLokalStudio();
  });
  const vantaPaLokalStudio=()=>{
    clearInterval(redoTimer); gateSedan=0; ritadSedan=0;
    redoTimer=setInterval(async()=>{
      if(!main||main.isDestroyed()||!main.webContents.getURL().startsWith(localOrigin))return clearInterval(redoTimer);
      try{
        // mainFrame, inte webContents: webContents.executeJavaScript koar koden tills sidan laddat klart,
        // och den lokala sidan blir klar langt efter att Studion ar ritad.
        const [ritad,gate]=await main.webContents.mainFrame.executeJavaScript(`[${NY_STUDIO_RITAD},!!document.querySelector('.auth-gate')]`);
        if(gate&&!gateSedan){gateSedan=Date.now();log('lokal studio: auth-client ville visa inloggningsrutan — dold')}
        if(!ritad){ritadSedan=0;return}
        ritadSedan=ritadSedan||Date.now();
        // ALLT LADDAT OCH STILLA (David 2026-12-03: "den ska ladda allt nar den ar igang"). Ritad ar
        // inte nog: telefonens exempel-iframe och sena skript fortsatte andra sidan i ~12 s efter att
        // fonstret visats. Vanta pa att sidan och dess ramar ar klara och att DOM:en star still i
        // 500 ms — men hogst 4 s efter att Studion ritats, sa en sida som aldrig blir helt stilla
        // (en klocka, en animation) inte haller kvar startrutan till nodfallet.
        const stilla=await main.webContents.mainFrame.executeJavaScript(ALLT_LADDAT_OCH_STILLA);
        if(stilla)visaFonster('allt laddat och stilla');
        else if(Date.now()-ritadSedan>4000)visaFonster('ritad, inte stilla efter 4 s');
      }catch{/* sidan byts — nasta varv */}
    },150);
  };
  const isTrustedAppUrl=url=>{
    try{return [localOrigin,CLOUD_ORIGIN].includes(new URL(url).origin)}catch{return false}
  };
  const isSpotifyAuthUrl=url=>{
    try{return new URL(url).origin==='https://accounts.spotify.com'}catch{return false}
  };
  // SPOTIFY-FONSTRET MASTE FA GA VIDARE TILL INLOGGNINGSTJANSTERNA (David 2026-11-23: "klickar pa
  // nasta sa gar ingen stans"). "Fortsatt med Google" skickar fonstret till accounts.google.com via en
  // omdirigering, som will-navigate inte provar. Men Googles Nasta ar en vanlig navigering inom
  // accounts.google.com, och den stoppades tyst eftersom bara Spotify och appen var tillatna. Samma sak
  // for Facebook och Apple, och for Spotifys egen robotkontroll (challenge.spotify.com).
  const SPOTIFY_LOGIN_ORIGINS=['https://accounts.spotify.com','https://challenge.spotify.com','https://www.spotify.com',
    'https://accounts.google.com','https://accounts.youtube.com','https://consent.google.com',
    'https://www.facebook.com','https://m.facebook.com','https://web.facebook.com',
    'https://appleid.apple.com','https://idmsa.apple.com'];
  const isSpotifyLoginUrl=url=>{
    try{return SPOTIFY_LOGIN_ORIGINS.includes(new URL(url).origin)}catch{return false}
  };
  main.loadURL(`${CLOUD_ORIGIN}/studio.html?desktop-auth=1`)
    .catch(err => log('forsta laddningen mot molnet foll:', err.message));
  main.webContents.setWindowOpenHandler(({url})=>{
    if(isTrustedAppUrl(url)&&arBattleUrl(url))return{action:'allow',overrideBrowserWindowOptions:{...battlePlats(),minWidth:760,minHeight:520,backgroundColor:'#08060a',autoHideMenuBar:true,icon:iconPath,webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}}};
    if(isTrustedAppUrl(url))return{action:'allow',overrideBrowserWindowOptions:{webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}}};
    if(isSpotifyAuthUrl(url))return{action:'allow',overrideBrowserWindowOptions:{width:520,height:760,autoHideMenuBar:true,webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}}};
    if(/^https:\/\//i.test(url))shell.openExternal(url);
    return{action:'deny'};
  });
  main.webContents.on('did-create-window',(child,details)=>{
    child.setMenu(null);
    // Google vagrar logga in i fonster som presenterar sig som Electron ("webblasaren kanske inte ar
    // saker"). Spotify-fonstret visar darfor samma Chrome-identitet som Electron bygger pa, utan
    // Electron- och appnamnet. Bara inloggningsfonstret, inte appen sjalv.
    if(isSpotifyAuthUrl(details&&details.url)){
      const ua=child.webContents.getUserAgent().replace(/\s(Electron|vyra[\w-]*)\/\S+/gi,'');
      child.webContents.setUserAgent(ua);
    }
    child.webContents.on('will-navigate',(event,url)=>{
      if(!isSpotifyLoginUrl(url)&&!isTrustedAppUrl(url))event.preventDefault();
    });
    child.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  });
  main.webContents.on('will-navigate',(event,url)=>{if(!isTrustedAppUrl(url))event.preventDefault()});
  main.webContents.on('did-finish-load',()=>{
    clearInterval(desktopAuthTimer);
    if(!main||main.isDestroyed()||!main.webContents.getURL().startsWith(CLOUD_ORIGIN))return;
    const openLocalStudioWhenEntitled=async()=>{
      if(!main||main.isDestroyed()||!main.webContents.getURL().startsWith(CLOUD_ORIGIN))return clearInterval(desktopAuthTimer);
      try{
        // Sonden lamnar ett SKAL, aldrig null. Tidigare blev varje misslyckande samma `null` och
        // Node-sidan gjorde `if(account)`, sa 401, MFA-krav och "inget premium" blev identisk tyst
        // vantan — for alltid, utan ett ord. Det ar darfor appen ser ut att kasta ut en: man loggar
        // in, det lyckas, sidan star kvar.
        //
        // `wait` skiljer lagen som loser sig av sig sjalva (du haller pa att logga in, du fyller i
        // MFA, natet hackade) fran dem som aldrig gor det (inget premium, inget workspace). Bara de
        // senare stoppar pollningen och sager till.
        /* desktop-entry-probe */
        const verdict=await main.webContents.executeJavaScript(
          `(async()=>{
            // 5xx och 429 går över av sig själva (en utläggning på servern tar några sekunder): vänta, stanna inte.
            const gar=k=>k>=500||k===429;
            const get=async u=>{const r=await fetch(u,{credentials:'include',cache:'no-store',headers:{accept:'application/json'}});return {res:r,body:await r.json().catch(()=>null)}};
            try {
              const me=await get('/api/auth/me');
              if(me.res.status===401)return {ok:false,reason:'not-logged-in',wait:true};
              if(me.body&&me.body.mfaRequired)return {ok:false,reason:'mfa',wait:true};
              if(!me.res.ok)return {ok:false,reason:'me-failed',wait:gar(me.res.status),code:me.res.status};
              const workspace=me.body.workspaces&&me.body.workspaces[0];
              if(!workspace)return {ok:false,reason:'no-workspace',wait:false};
              if(me.body.user&&me.body.user.isPlatformAdmin)
                return {ok:true,account:{user:me.body.user,workspace,plan:'admin',status:'active'}};
              const billing=await get('/api/workspaces/'+encodeURIComponent(workspace.id)+'/billing');
              if(!billing.res.ok)return {ok:false,reason:'billing-unavailable',wait:gar(billing.res.status),code:billing.res.status};
              const plan=billing.body&&billing.body.plan;
              const status=billing.body&&billing.body.subscription&&billing.body.subscription.status;
              if(plan!=='premium'||['active','trialing','past_due'].indexOf(status)===-1)
                return {ok:false,reason:'not-premium',wait:false,plan:plan||'okänd',status:status||'ingen'};
              return {ok:true,account:{user:me.body.user,workspace,plan,status}};
            } catch(e) { return {ok:false,reason:'network',wait:true,detail:String(e&&e.message||e)}; }
          })()`
        );
        if(verdict&&verdict.ok){
          clearInterval(desktopAuthTimer);
          inloggningIRad=0;
          // Brygga sessionen INNAN vi lamnar molnorigin. Efter navigeringen kor Studion pa
          // 127.0.0.1, dar molnets kaka inte finns — utan det har steget svarar molnet 401 pa allt
          // sidan fragar om, och auth-client visar en inloggningsruta som inte kan fungera.
          try{
            const jar=await session.defaultSession.cookies.get({url:CLOUD_ORIGIN});
            cloudSessionCookie=jar.map(c=>`${c.name}=${c.value}`).join('; ');
            log('bridged cloud session:',jar.length,'cookies');
          }catch(error){log('cookie bridge failed:',error.message)}
          cloudWorkspaceId=String((verdict.account&&verdict.account.workspace&&verdict.account.workspace.id)||'');
          log('cloud workspace for event mirroring:',cloudWorkspaceId||'(saknas)');
          const profile=encodeURIComponent(Buffer.from(JSON.stringify(verdict.account),'utf8').toString('base64'));
          await main.loadURL(`${localOrigin}/studio.html?desktop=1&profile=${profile}`);
          return;
        }
        if(!verdict||verdict.wait){                       // loser sig av sig sjalv — fortsatt polla,
          // men nu med fonstret framme: anvandaren maste logga in eller fylla i MFA. Tva sonder i rad,
          // sa att ett enstaka 401 under uppstarten inte blixtrar fram inloggningsrutan.
          // Är det nätet eller servern som krånglar väntar startrutan längre: inloggningssidan hjälper inte då.
          if(verdict&&(inloggningIRad+=/^(not-logged-in|mfa)$/.test(verdict.reason)?5:1)>=10)visaFonster('molnet vantar: '+verdict.reason);
          return;
        }
        clearInterval(desktopAuthTimer);                  // annars: sluta polla och sag varfor,
        if(entryReasonShown)return;                       // en gang, inte en gang i sekunden
        entryReasonShown=true;
        log('desktop entry blocked:',verdict.reason,JSON.stringify(verdict));
        visaFonster('hinder: '+verdict.reason);
        const namn={'not-premium':'prem','no-workspace':'yta','billing-unavailable':'plan'}[verdict.reason]||'konto';
        const message=T(namn+'T'),detail=T(namn+'D',verdict.code);
        if(main&&!main.isDestroyed())dialog.showMessageBox(main,{type:'warning',title:'VYRA Desktop',message,detail,buttons:['OK']}).catch(()=>{});
      }catch(error){log('desktop auth check failed:',error.message)}
    };
    // EN FRÅGA I TAGET: svarade molnet långsamt hann flera varv igång, och Studion laddades om tre gånger.
    let fragar=false;
    const fraga=async()=>{if(fragar)return;fragar=true;try{await openLocalStudioWhenEntitled()}finally{fragar=false}};
    desktopAuthTimer=setInterval(fraga,1000);
    desktopAuthTimer.unref?.();
    fraga();
  });
  /* moln-onabart */
  // NAR MOLNET INTE GAR ATT NA sa hande ingenting: did-fail-load loggade till en fil i
  // temp-katalogen, pollningen som forklarar hinder startas inuti did-finish-load och startade
  // alltsa aldrig, och ready-to-show visade fonstret anda. Anvandaren fick en svart ruta utan ett
  // ord. Samma felklass som behorighetshindret (desktop-entry-reason) — tyst vantan dar ett skal
  // behovdes — fast ett steg tidigare i kedjan.
  //
  // -3 (ABORTED) hoppas over med flit: den fyrar aven vid normala omnavigeringar, till exempel
  // nar vi sjalva byter till den lokala Studion efter lyckad inloggning.
  let molnFelVisat = false, molnForsok = 0, molnTimer;
  main.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    log('main did-fail-load', code, desc, url);
    if (!isMainFrame || code === -3) return;
    if (String(url || '').startsWith(localOrigin)) return raddaStudion('motorn svarade inte', url);
    if (!String(url || '').startsWith(CLOUD_ORIGIN)) return;
    // Splashen ligger annars kvar ovanpa ett dolt fonster: fonstret visas forst nar Studion ar ritad,
    // och det hander aldrig nar molnet inte svarar.
    visaFonster('molnet gick inte att na');
    // Ett nedslaget moln kommer tillbaka. Vi forsoker igen med vaxande mellanrum sa att
    // anvandaren slipper starta om appen nar natet ar dar igen — men vi sager till EN gang.
    molnForsok += 1;
    clearTimeout(molnTimer);
    molnTimer = setTimeout(() => {
      if (main && !main.isDestroyed()) main.loadURL(`${CLOUD_ORIGIN}/studio.html?desktop-auth=1`)
        .catch(err => log('omforsok mot molnet foll:', err.message));
    }, Math.min(30000, 3000 * molnForsok));
    molnTimer.unref?.();
    if (molnFelVisat) return;
    molnFelVisat = true;
    if (main && !main.isDestroyed()) dialog.showMessageBox(main, {
      type: 'warning', title: 'VYRA Desktop',
      message: T('natT'),
      detail: T('natD') + ` (${desc || code})`,
      buttons: ['OK'],
    }).catch(() => {});
  });
  main.webContents.on('did-finish-load', () => { molnFelVisat = false; molnForsok = 0; clearTimeout(molnTimer) });
  // STUDION KOMMER TILLBAKA SJÄLV (David 2026-12-29: "skärmen blev svart"). Kraschar sidan, eller svarar inte
  // appens egen motor, blev fönstret svart tills man startade om appen. Nu startas motorn om vid behov och
  // sidan öppnas igen. Fyra försök på fem minuter, sedan säger appen till: hellre det än en evig slinga.
  let raddningar = [], raddar = false;
  async function raddaStudion(varfor, url) {
    if (raddar || !main || main.isDestroyed()) return;
    const nu = Date.now(); raddningar = raddningar.filter(t => nu - t < 300000);
    if (raddningar.length >= 4) {
      log('studion: ger upp,', varfor); visaFonster('studion gick inte att öppna');
      dialog.showMessageBox(main, { type: 'warning', title: 'VYRA', message: T('motorT'), detail: T('motorD'), buttons: ['OK'] }).catch(() => {});
      return;
    }
    raddningar.push(nu); raddar = true;
    try {
      log('studion:', varfor, '— öppnar igen, försök', raddningar.length);
      await new Promise(r => setTimeout(r, 500 * raddningar.length));
      if (!httpServer?.listening) await startaMotorn();
    } catch (error) { log('motorn gick inte att starta om:', error.message); }
    finally { raddar = false; }
    if (main && !main.isDestroyed()) main.loadURL(url).catch(error => log('studion gick inte att öppna:', error.message));
  }
  main.webContents.on('render-process-gone', (e, details) => {
    log('main render-process-gone', JSON.stringify(details));
    if (details.reason !== 'clean-exit') raddaStudion('sidan kraschade', main.webContents.getURL());
  });
  main.once('ready-to-show', () => {
    // Visar INTE fonstret langre: det ar molnets inloggningssteg, och efter det kom den gamla vyn.
    // visaFonster() avgor nar (se startruta-tills-redo ovan).
    log('main ready-to-show');
  });
  vaktaKrysset({ fonster: main, app, log, arLive: () => !!httpServer?.arLive?.(),
    sprak: () => main.webContents.executeJavaScript('window.VyraLang?.current?.()||"sv"'),
    // Escape och krysset i rutan betyder minimera: det farliga valet kräver ett eget klick.
    fraga: async ([message, detail, minimera, stang]) => (await dialog.showMessageBox(main, { type: 'warning', title: 'VYRA', message, detail,
      buttons: [minimera, stang], defaultId: 0, cancelId: 0, noLink: true })).response === 1 });
  main.on('closed', () => { clearInterval(desktopAuthTimer); log('main closed'); main = null; app.quit(); });
}

// STORE-VERSIONEN UPPDATERAR SIG INTE SJALV. Microsoft Store ager uppdateringarna for ett
// MSIX/AppX-paket, och en app som laddar ner och kor en .exe forbi butiken bryter mot
// certifieringskraven — dessutom ar installationskatalogen skrivskyddad, sa forsoket hade anda
// fallit, bara senare och otydligare.
//
// Villkoret ar RUNTIME, inte en byggflagga: process.windowsStore ar sant exakt nar appen kor ur ett
// Store-paket och odefinierat annars. En byggflagga hade kunnat sattas fel eller glommas, och felet
// hade da synts forst i certifieringen.
const arStoreversion = () => process.windowsStore === true;

// Microsoft Store hamtar och installerar; VYRA ber bara om det vid start. Se store-uppdatering.js.
function startaStoreUppdatering(){
  if(!arStoreversion())return;
  const fil=path.join(app.getPath('userData'),'uppdatering.json');
  const las=()=>{try{return JSON.parse(fs.readFileSync(fil,'utf8'))}catch{return null}};
  const spara=d=>{try{fs.writeFileSync(fil,JSON.stringify(d))}catch(error){log('uppdatering.json:',error.message)}};
  const TEXT={hamtar:p=>S(1,p),installerar:()=>S(2),startar:()=>S(0)};
  const visa=(lage,procent)=>{
    if(!splash||splash.isDestroyed())return;
    splash.webContents.executeJavaScript(`document.querySelector('.status').textContent=${JSON.stringify(TEXT[lage](procent))}`).catch(()=>{});
  };
  uppdateringKlar=uppdateraVidStart({
    starta:skapaStartare({spawn:require('child_process').spawn,exe:path.join(process.resourcesPath,'uppdaterare.exe'),logg:logPath}),
    las,spara,visa,log,version:app.getVersion()
  }).then(varfor=>{
    // Bytt: uppdaterare.exe oppnar den nya versionen. Den gamla far inte ligga kvar bredvid.
    if(varfor==='klart'){log('store-uppdatering: bytt, avslutar');app.exit(0);return}
    log('store-uppdatering: oppnar VYRA,',varfor);
  },error=>log('store-uppdatering foll:',error?.message))
    .finally(()=>{uppdateringKlar=null});
  // MINNS ATT EN SANDNING PAGAR. Startas appen om mitt i en live ska den upp direkt, inte uppdateras.
  setInterval(async()=>{
    try{
      const status=await(await fetch(`http://127.0.0.1:${PORT}/api/status`)).json();
      if(status.connection&&status.connection.connected)spara({...las(),live:Date.now()});
    }catch{/* servern ar inte uppe */}
  },30000).unref();
}

async function checkForUpdates(){
  if(arStoreversion())return;
  if(!app.isPackaged||updateCheckRunning)return;updateCheckRunning=true;
  try{
    const config=Updater.readConfig(path.join(__dirname,'update-config.json'));if(!config||config.apiOrigin.includes('example.com'))return;
    const release=await Updater.fetchRelease(config.apiOrigin);if(!Updater.isNewer(release.version,app.getVersion()))return;
    const choice=await dialog.showMessageBox(main,{type:'info',title:'Ny VYRA-version',message:`VYRA ${release.version} är tillgänglig`,detail:'Uppdateringen verifieras innan den kan installeras.',buttons:['Ladda ner','Senare'],defaultId:0,cancelId:1,noLink:true});
    if(choice.response!==0)return;
    const target=path.join(app.getPath('temp'),`VYRA-Setup-${release.version}.exe`);
    if(fs.existsSync(target)){const hash=await Updater.sha256File(target);if(hash!==release.sha256)fs.rmSync(target,{force:true})}
    if(!fs.existsSync(target))await Updater.downloadRelease(config.apiOrigin,release,target);
    const install=await dialog.showMessageBox(main,{type:'question',title:'Uppdateringen är verifierad',message:`Installera VYRA ${release.version}?`,detail:'VYRA stängs och den signerade Windows-installationen öppnas.',buttons:['Installera nu','Senare'],defaultId:0,cancelId:1,noLink:true});
    if(install.response===0){const error=await shell.openPath(target);if(error)throw new Error(error);app.quit()}
  }catch(error){log('update check failed:',error.message)}
  finally{updateCheckRunning=false}
}

// CHATTBOTEN skriver i kundens TikTok-chatt (chattbot.js). Inställningarna och listan över vilka som redan
// välkomnats sparas i userData. Inloggningen ligger i en egen session hos Chromium, aldrig i den här filen.
let chattbot = null, chattbotTimer = null;
function startaChattbot() {
  const fil = path.join(app.getPath('userData'), 'chattbot.json');
  chattbot = skapaChattbot({
    chatt: skapaTiktokChatt({ BrowserWindow, session, log, ikon: iconPath }), log,
    las: () => { try { return JSON.parse(fs.readFileSync(fil, 'utf8')); } catch { return null; } },
    spara: d => { fs.writeFileSync(fil + '.ny', JSON.stringify(d)); fs.renameSync(fil + '.ny', fil); },
  });
  chattbotTimer = setInterval(() => chattbot.puls(), 1000);
  chattbotTimer.unref?.();
  return chattbot;
}

// BATTLE PÅ SKÄRM 2 (battle-fonster.js). Boosterlistan sparas i userData, för den gäller i fem dagar.
function startaBattle() {
  const fil = path.join(app.getPath('userData'), 'boosters.json');
  return skapaBattle({
    anslut: lyssnaPaRum, log,
    las: () => { try { return JSON.parse(fs.readFileSync(fil, 'utf8')); } catch { return null; } },
    spara: d => { fs.writeFileSync(fil + '.ny', JSON.stringify(d)); fs.renameSync(fil + '.ny', fil); },
  });
}
// Fönstret öppnas på en ANNAN skärm än Studions när det finns en, annars mitt på samma. Kunden kan flytta det fritt.
function battlePlats() {
  const har = screen.getDisplayMatching(main.getBounds());
  const yta = (screen.getAllDisplays().find(d => d.id !== har.id) || har).workArea;
  const width = Math.min(1180, yta.width), height = Math.min(780, yta.height);
  return { width, height, x: Math.round(yta.x + (yta.width - width) / 2), y: Math.round(yta.y + (yta.height - height) / 2) };
}
const arBattleUrl = url => { try { return new URL(url).pathname === '/battle.html'; } catch { return false; } };

// Appens motor: den lokala servern som Studion och OBS hämtar allt från.
async function startaMotorn() {
  httpServer = await startLocalServer(appRoot(), PORT, {
    createLiveConnector: callbacks => createTikTokService({ ...callbacks, log }),
    obsService: createObsService({ log }),
    chattbot: chattbot || startaChattbot(),
    battle: startaBattle(),
    cloudOrigin: CLOUD_ORIGIN,
    // OBS-länken från kundens egen dator (obs-lank.js).
    obsLankPort: OBS_PORT, log,
    // Lases vid varje proxat anrop, inte en gang vid start: servern startar fore inloggningen.
    cloudSession: () => cloudSessionCookie,
    // Lases vid varje event, av samma skal som kakan: grinden har inte svarat nar servern startar.
    cloudIdentity: () => ({workspaceId: cloudWorkspaceId}),
    // Anvandardata hor hemma i userData, aldrig i installationskatalogen. Se local-server.js.
    dataDir: app.getPath('userData'),
    // Studions filer sparas har nar de anvands (webbcache.js); ingen webbkopia foljer med appen.
    cacheDir: path.join(app.getPath('userData'), 'webbcache')
  });
}

app.whenReady().then(async () => {
  if (!ensam) return;
  log('app ready');
  session.defaultSession.setPermissionRequestHandler((_webContents,_permission,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  createSplash();
  startaStoreUppdatering();
  try {
    await startaMotorn();
    log('local server listening on', PORT, 'root =', appRoot());
    // Hamtar Studions filer till minnet medan molnets inloggningssteg pagar (se statisk-cache i
    // local-server.js). Far aldrig hindra starten: ett fel betyder bara att filerna hamtas vid anropet.
    const forvarmStart=Date.now();
    httpServer.forvarm?.().then(r=>log('forvarmde',r.filer,'filer pa',Date.now()-forvarmStart,'ms'))
      .catch(err=>log('forvarmning foll:',err.message));
  } catch (err) {
    log('local server failed to start:', err.message);
    // Porten är upptagen av något annat. Studion skulle då visa det programmets sida i stället för VYRA.
    if (err.code === 'EADDRINUSE') {
      dialog.showErrorBox(T('portT'), T('portD', PORT));
      return app.quit();
    }
  }
  await createMainWindow();
  setTimeout(checkForUpdates,15000).unref();
  // STREAM DECK-PLUGINET LAGGS PA PLATS VID VARJE START, inte vid installationen (#428).
  //
  // Ordningen spelar roll: installeras Stream Deck EFTER VYRA hade en installationstidskopia
  // missat helt, tyst, och anvandaren hade undrat varfor VYRA inte syns bland atgarderna. En
  // kontroll vid varje start tacker bade forsta gangen och versionsuppdateringar.
  //
  // Samma monster som checkForUpdates ovan: deferrad och unref():ad, sa den varken fordrojer att
  // fonstret syns eller haller processen vid liv. synkaPlugin kastar aldrig — allt som gar fel
  // kommer tillbaka som ett utfall, for en filkopia far inte kunna falla uppstarten.
  //
  // Tyst nar Stream Deck saknas: de flesta anvandare har ingen, och ett fel for det vore brus.
  setTimeout(() => {
    const r = synkaPlugin(path.join(appRoot(),'streamdeck-plugin','se.vyra.live.sdPlugin'),
      elgatoKatalogWindows());
    if (r.status !== 'ingen-streamdeck') log('streamdeck-plugin:', r.status, r.version || '', r.fel || '');
  },20000).unref();
}).catch(err => log('app.whenReady chain threw:', err.stack || err.message));

function stopServer() {
  if (httpServer) { try { httpServer.close(); } catch { /* already closed */ } }
}

app.on('window-all-closed', () => { stopServer(); if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', stopServer);
