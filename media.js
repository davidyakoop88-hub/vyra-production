/*! VYRA — Copyright © 2026 VYRA. Alla rättigheter förbehållna / All rights reserved.
 * Proprietär kod, inte öppen källkod — se LICENSE. Proprietary code, not open source — see LICENSE.
 * Kopiering, återskapande eller AI-träning på koden, även med hjälp av AI-verktyg, är inte tillåten utan skriftligt tillstånd.
 * Copying, recreating or training AI models on this code, including with AI tools, is not permitted without written permission. */
/* vyraReservbild (2026-10-20): ingen widget har bildväljare för profilbild eller gåvobild i panelen (David). En EGEN bild som redan är sparad i ett profil- eller gåvofält - data:/blob: från mediaväljaren, ett {id,…}-objekt, eller en uppladdning i molnets mediabibliotek (…/workspaces/<uuid>/<uuid>.png, server/media-storage.js key()) - ignoreras här, så att renderaren ritar sin automatiska reserv tills livedatan kommer. Annars hade en sparad egen bild fastnat utan väg tillbaka. TikToks bild-URL:er och paketerade assets passerar orörda. Fältet i state rörs inte. */function vyraReservbild(v){if(v&&typeof v==='object')return '';if(typeof v!=='string')return v;const t=v.trim();if(/^(?:data|blob):/i.test(t))return '';if(/\/workspaces\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]+(?:[?#]|$)/i.test(t))return '';return v}window.vyraReservbild=vyraReservbild;
const mediaFiles=`anime  (2)top streake.mp4|anime Gift Counter.mp4|anime Gift Gallery Cycler.mp4|anime.mp4|aura-burst.mp4|aurora-veil gift level.mp4|classic (2) top streake.mp4|classic Gift Campaigns.mp4|classic Gift Counter.mp4|classic Gift Gallery Cycler.mp4|classic Heart Me Goals.mp4|classic.mp4|confetti.mp4|cosmic-surge gift level.mp4|dark Heart Me Goals.mp4|diamond-vault.mp4|emerald Gift Campaigns.mp4|emerald Heart Me Goals.mp4|emerald.mp4|fan-badge  level upp fan.mp4|fire  (2)top streake.mp4|fire Gift Counter.mp4|fire Gift Gallery Cycler.mp4|fire.mp4|firework-heart.mp4|fireworks.mp4|galaxy  (2)top streake.mp4|galaxy Gift Counter.mp4|galaxy Gift Gallery Cycler.mp4|galaxy Heart Me Goals.mp4|galaxy.mp4|gem-ascend gift level.mp4|glass Gift Campaigns.mp4|GOAL_FOLLOWS_CLASSIC.mp4|GOAL_FOLLOWS_GAMING.mp4|GOAL_FOLLOWS_GLASS.mp4|GOAL_FOLLOWS_GRADIENT.mp4|GOAL_FOLLOWS_MINIMAL.mp4|GOAL_FOLLOWS_NEON.mp4|GOAL_FOLLOWS_PARALLELOGRAM.mp4|GOAL_FOLLOWS_ROBLOX.mp4|GOAL_FOLLOWS_WAVE.mp4|GOAL_LIKES_CLASSIC.mp4|GOAL_LIKES_GLASS.mp4|GOAL_LIKES_GRADIENT.mp4|GOAL_LIKES_MINIMAL.mp4|GOAL_LIKES_NEON.mp4|GOAL_LIKES_PARALLELOGRAM.mp4|GOAL_LIKES_ROBLOX.mp4|GOAL_SHARES_CLASSIC.mp4|GOAL_SHARES_GLASS.mp4|GOAL_SHARES_GRADIENT.mp4|GOAL_SHARES_MINIMAL.mp4|GOAL_SHARES_NEON.mp4|GOAL_SHARES_PARALLELOGRAM.mp4|GOAL_SHARES_ROBLOX.mp4|golden  (2)top streake.mp4|golden Gift Campaigns.mp4|golden Gift Counter.mp4|golden Gift Gallery Cycler.mp4|golden Heart Me Goals.mp4|golden.mp4|heart-ascend level upp fan.mp4|heart-burst.mp4|heart-confetti.mp4|heart-pop.mp4|hologram.mp4|ice  (2)top streake.mp4|ice Gift Counter.mp4|ice Gift Gallery Cycler.mp4|ice Heart Me Goals.mp4|ice.mp4|LEADERBOARD_GIFTERS_CLASSIC.mp4|LEADERBOARD_GIFTERS_INFERNO.mp4|LEADERBOARD_GIFTERS_PODIUM-GLOW.mp4|LEADERBOARD_LIKERS_CLASSIC.mp4|LEADERBOARD_LIKERS_INFERNO.mp4|LEADERBOARD_LIKERS_PODIUM-GLOW.mp4|LEADERBOARD_POINTS_CLASSIC.mp4|LEADERBOARD_POINTS_INFERNO.mp4|LEADERBOARD_POINTS_PODIUM-GLOW.mp4|lightning-strike gift level.mp4|lightning-strike.mp4|limousine.mp4|meteor-shower gift level.mp4|midnight Gift Campaigns.mp4|minimal  (2)top streake.mp4|minimal Gift Counter.mp4|minimal Gift Gallery Cycler.mp4|minimal.mp4|mono Gift Campaigns.mp4|neon (2)top streake.mp4|neon Gift Campaigns.mp4|neon Gift Counter.mp4|neon Gift Gallery Cycler.mp4|neon Heart Me Goals.mp4|neon.mp4|neon-pulse like.mp4|ocean Heart Me Goals.mp4|og.mp4|overlay (1).mp4|overlay (2).mp4|overlay.mp4|pulse-heart.mp4|retro Gift Gallery Cycler.mp4|retro.mp4|royal Gift Campaigns.mp4|royal-crown.mp4|sakura Heart Me Goals.mp4|shattered-glass.mp4|shockwave.mp4|speedlines.mp4|spotlight.mp4|starlight.mp4|story-ring.mp4|sunset Gift Campaigns.mp4|thumbs-up.mp4|battle/koi-pearl/boost-x2.webm|battle/koi-pearl/boost-x3.webm|battle/koi-pearl/tap.webm|battle/koi-pearl/glove.webm|battle/masquerade/boost-x2.webm|battle/masquerade/boost-x3.webm|battle/masquerade/tap.webm|battle/masquerade/glove.webm|hjartmoln/fallande.webm|hjartmoln/hjartmoln.webm|hjartmoln/glodande.webm|hjartmoln/kristall.webm|hjartmoln/stjarnstoft.webm|hjartmoln/blixt.webm|hjartmoln/organiskt.webm|hjartmoln/levande.webm|hjartmoln/stora-hjartan.webm|hjartmoln/formad-glod.webm|hjartmoln/livfullt.webm|hjartmoln/naturligt-regn.webm|hjartmoln/regn-utan-bubblor.webm`.split('|');
const mediaLabels={'battle/koi-pearl/boost-x2.webm':'Koi Pearl Boost X2','battle/koi-pearl/boost-x3.webm':'Koi Pearl Boost X3','battle/koi-pearl/tap.webm':'Koi Pearl Tap Tap','battle/koi-pearl/glove.webm':'Koi Pearl Glove','battle/masquerade/boost-x2.webm':'Masquerade Boost X2','battle/masquerade/boost-x3.webm':'Masquerade Boost X3','battle/masquerade/tap.webm':'Masquerade Tap Tap','battle/masquerade/glove.webm':'Masquerade Glove','hjartmoln/fallande.webm':'Fallande hjärtan','hjartmoln/hjartmoln.webm':'Hjärtmoln','hjartmoln/glodande.webm':'Glödande hjärtmoln','hjartmoln/kristall.webm':'Kristallhjärtan','hjartmoln/stjarnstoft.webm':'Stjärnstoft','hjartmoln/blixt.webm':'Blixtmoln','hjartmoln/organiskt.webm':'Organiskt moln','hjartmoln/levande.webm':'Levande moln','hjartmoln/stora-hjartan.webm':'Stora hjärtan','hjartmoln/formad-glod.webm':'Formad glöd','hjartmoln/livfullt.webm':'Livfullt moln','hjartmoln/naturligt-regn.webm':'Naturligt hjärtregn','hjartmoln/regn-utan-bubblor.webm':'Hjärtregn utan bubblor'};
function normalizeMediaFile(value){return String(value||'').replace(/^assets\/videos\//,'').replaceAll('\\','/').replace(/^(battle\/(?:koi-pearl|masquerade)\/[a-z0-9-]+)\.mp4$/,'$1.webm')}
function mediaAssetPath(n){return'assets/videos/'+normalizeMediaFile(n).split('/').map(encodeURIComponent).join('/')}
function mediaBaseName(n){let parts=normalizeMediaFile(n).split('/');return parts[parts.length-1]||n}
function mediaCategory(n){n=normalizeMediaFile(n).toLowerCase();if(n.includes('goal_')||n.includes('heart me'))return'Mål';if(n.includes('leaderboard')||n.includes('top streake'))return'Topplistor';if(n.includes('campaign'))return'Campaigns';if(n.includes('counter')||n.includes('gallery'))return'Gift widgets';if(n.startsWith('hjartmoln/'))return'Hjärtan & moln';if(n.includes('level')||n.includes('ascend'))return'Nivåer';return'Effekter'}
function mediaTitle(n){return(mediaLabels[normalizeMediaFile(n)]||mediaBaseName(n).replace('.mp4','').replaceAll('_',' ').replaceAll('-',' ')).replace(/\s+/g,' ').trim()}
{let old=mediaFiles.indexOf('anime Gift Counter.mp4');if(old>=0)mediaFiles.splice(old,1);mediaFiles.unshift('anime_Gift_Counter.mp4')}
const mediaFileSet=new Set(mediaFiles);
// KOI PEARL OCH MASQUERADE ÄR TILLBAKA (2026-10-23). Slutgranskningen B-001/B-002 tog ur dem 2026-10-20: svarta
// MP4-rutor med KlingAI-vattenstämpel. Klippen är omkodade till VP9-WebM med alfa (stämpeln och den grå ramen
// beskurna bort, svarten nycklad till genomskinligt), med .webp-affisch med alfa och .jpg över svart, precis
// som syskonpaketen. Filnamnen behåller boost-x2/boost-x3 och paketen har fortfarande inget Snipe.
// normalizeMediaFile() pekar en sparad videowidget med det gamla .mp4-namnet om till .webm.
/* IKONKNAPPAR (2026-10-05): knappar som bara var ett tecken (▶ × ✕) syntes knappt mot den morka
   bakgrunden. Samma monster och farger som action-event.js (.ae-ik): 32px ring i ikonens farg, SVG-ikon,
   fylls vid hovring. Spela = gron, ta bort = rod, stang = neutral. Stilen ar avgransad till .vw-ik. */
const VW_IK=(()=>{const s=d=>`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;return{spela:s('<path d="M7 4.5v15l12.5-7.5z"/>'),paus:s('<rect x="7" y="5" width="3" height="14" rx="1"/><rect x="14" y="5" width="3" height="14" rx="1"/>'),radera:s('<path d="M4 6.5h16M9.5 6.5V4.5h5v2M6 6.5l1 13a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5l1-13M10 11v6M14 11v6"/>'),stang:s('<path d="M6 6l12 12M18 6L6 18"/>')}})();
(()=>{if(typeof document==='undefined'||document.getElementById('vw-ik-stil'))return;const st=document.createElement('style');st.id='vw-ik-stil';st.textContent=[
'.vw-ik{box-sizing:border-box;width:32px;height:32px;padding:0;border-radius:50%;border:1.5px solid currentColor;background:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;line-height:1;flex:0 0 auto;box-shadow:none;transition:background .15s,transform .1s}',
'.vw-ik.vw-ik--trang{width:28px;height:28px}',
'.vw-ik svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}',
'.vw-ik.vw-ik--trang svg{width:16px;height:16px}',
'.vw-ik.vw-ik--kor{color:#3ddc97}.vw-ik.vw-ik--kor svg{fill:currentColor}',
'.vw-ik.vw-ik--radera{color:#ff6b7a}',
'.vw-ik.vw-ik--stang{color:#c9c2db}',
'.vw-ik:hover{background:currentColor}.vw-ik:hover svg{stroke:#0f0a18}.vw-ik.vw-ik--kor:hover svg{fill:#0f0a18}',
'.vw-ik:active{transform:scale(.92)}',
'.vw-ik:focus-visible{outline:2px solid #ece8f5;outline-offset:2px}',
/* studio.css stiler de gamla knapparna; de har reglerna ar mer specifika och vinner utan !important. */
'.media-card .media-play.vw-ik{width:32px;height:32px;border:1.5px solid currentColor;background:none;box-shadow:none}',
'.media-card .media-play.vw-ik:hover{background:currentColor}',
'.media-card .media-play.vw-ik:active{transform:translate(-50%,-50%) scale(.92)}',
'.level-video-row button.vw-ik{padding:0;border:1.5px solid currentColor;background:none;color:#ff6b7a;font-size:0}',
'.level-video-row button.vw-ik:hover{background:currentColor}',
'.gift-picker-modal header button.vw-ik{border:1.5px solid currentColor;background:none;color:#c9c2db;font-size:0}',
'.gift-picker-modal header button.vw-ik:hover{background:currentColor}',
'.fl50-chip .fl50-chip-x.vw-ik{width:28px;height:28px;padding:0;border:1.5px solid currentColor;background:none;color:#ff6b7a;font-size:0;line-height:1}',
'.fl50-chip .fl50-chip-x.vw-ik:hover{background:currentColor}',
/* Lagerlistans ta bort-knapp: studio.css ger .layer-delete en hel remsa med !important, sa har kravs !important. */
/* 26 px utan sidomarginal, som las- och ogonknappen: kolumnen ar 26 px (widget-las.css), och 28 px + 2 x 6 px marginal spillde 5 px utanfor raden — det var den vagrata rullisten i LIVE-LAGER (uppmatt 2026-10-10). */'.layer-delete.vw-ik{width:26px!important;height:26px!important;margin:auto 0!important;padding:0!important;border:1.5px solid currentColor!important;border-radius:50%!important;background:none!important;color:#ff6b7a!important;font-size:0!important;align-self:center}',
'.layer-delete.vw-ik:hover{background:currentColor!important}',
'@media (prefers-reduced-motion:reduce){.vw-ik{transition:none}.vw-ik:active{transform:none}.media-card .media-play.vw-ik:active{transform:translate(-50%,-50%)}}'
].join('\n');(document.head||document.documentElement).appendChild(st)})();
function showMediaLibrary(){document.querySelectorAll('aside button').forEach(b=>b.classList.toggle('active',b.dataset.extra==='media'));document.querySelector('#title').textContent='Mediabibliotek';let v=document.querySelector('#view');v.innerHTML=`<div class="section-head"><div><h2>Animationer & videowidgets</h2><p>${mediaFiles.length} tillgängliga videofiler · klicka för att förhandsvisa</p></div><button class="primary" id="uploadMedia">＋ Lägg till video</button></div><div class="media-tools"><input id="mediaSearch" placeholder="Sök animation, tema eller widget..."><div id="mediaFilters">${['Alla','Mål','Topplistor','Campaigns','Gift widgets','Nivåer','Effekter'].map((x,i)=>`<button class="${i?'':'active'}" data-filter="${x}">${x}</button>`).join('')}</div></div><div class="media-grid" id="mediaGrid"></div>`;renderMedia(mediaValbara());bindMedia()}
function renderMedia(files){document.querySelector('#mediaGrid').innerHTML=files.map(n=>`<article class="media-card" data-category="${mediaCategory(n)}"><div class="video-wrap"><video data-src="${mediaAssetPath(n)}" muted loop preload="none"></video><button class="media-play vw-ik vw-ik--kor" type="button" aria-label="Spela upp förhandsvisning">${VW_IK.spela}</button><span>${mediaCategory(n)}</span></div><div class="media-info"><b>${mediaTitle(n)}</b><small>MP4 · Tillgänglig</small><button class="use-media" data-file="${n}">Använd</button></div></article>`).join('')}
function bindMedia(){document.querySelectorAll('.media-card').forEach(c=>{let video=c.querySelector('video'),play=c.querySelector('.media-play');play.onclick=()=>{document.querySelectorAll('.media-card video').forEach(v=>{if(v!==video){v.pause();v.currentTime=0}});if(!video.dataset.loaded){video.src=video.dataset.src;video.dataset.loaded='1';video.load()}video.paused?(video.play(),play.innerHTML=VW_IK.paus,play.setAttribute('aria-label','Pausa förhandsvisning')):(video.pause(),play.innerHTML=VW_IK.spela,play.setAttribute('aria-label','Spela upp förhandsvisning'))};const useMediaBtn=c.querySelector('.use-media');const catalogKey='catalog:video';useMediaBtn.dataset.catalogKey=catalogKey;useMediaBtn.onclick=()=>{let f=useMediaBtn.dataset.file;state.widgets.push(VyraWidgets.create(catalogKey,{values:{title:mediaTitle(f),value:normalizeMediaFile(f),src:mediaAssetPath(f)}}));save();toast('Videon har lagts på overlay-canvasen')}});document.querySelector('#mediaSearch').oninput=e=>filterMedia(e.target.value,document.querySelector('#mediaFilters .active').dataset.filter);document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.classList.remove('active'));b.classList.add('active');filterMedia(document.querySelector('#mediaSearch').value,b.dataset.filter)});document.querySelector('#uploadMedia').onclick=()=>toast('Placera nya MP4-filer i assets/videos')}
function filterMedia(q,cat){q=q.toLowerCase();document.querySelectorAll('.media-card').forEach(c=>c.style.display=(c.textContent.toLowerCase().includes(q)&&(cat==='Alla'||c.dataset.category===cat))?'block':'none')}
document.querySelector('[data-extra="media"]')?.addEventListener('click',showMediaLibrary);
function sanitizeMediaWidgets(){
  let changed=false;
  state.widgets=state.widgets.flatMap(w=>{
    if(w.type!=='video')return[w];
    let file=normalizeMediaFile(w.value||w.src);
    if(!mediaFileSet.has(file)){
      changed=true;
      return [];
    }
    let nextSrc=mediaAssetPath(file),nextTitle=w.title||mediaTitle(file),nextGroup=w.group||videoWidgetGroup(file);
    if(w.value!==file||w.src!==nextSrc||w.title!==nextTitle||w.group!==nextGroup){
      changed=true;
      return [{...w,value:file,src:nextSrc,title:nextTitle,group:nextGroup}];
    }
    return [w];
  });
  if(selected&&!state.widgets.some(w=>w.id===selected)){
    selected=null;
    changed=true;
  }
  if(changed){
    save();
    if(typeof render==='function')render();
  }
  localStorage.setItem('vyra-media-manifest-v2','1');
}
sanitizeMediaWidgets();
// Global "🎨 Färgschema" (state.brandKit) opt-in, shared by every template widget below that has its
// own per-widget color field(s). When w.inheritBrandKit is on, the brand kit's field wins over the
// widget's own color; otherwise nothing changes — same "off by default" contract as Last-X Alerts
// and Top Like's Brand Kit skin (see [[vyra_competitor_overlay_analysis]]).
function bk(w,ownValue,kitField,fallback){return (w.inheritBrandKit&&state.brandKit&&state.brandKit[kitField])?state.brandKit[kitField]:(ownValue||fallback)}
// Every widget below invents a shipped placeholder when its field is unset — 658/1000, 43/50, a
// campaign already at 80/250, '@StreamQueen' with 44 999 coins. In the editor that is the point:
// there has to be something to design against. In an OBS overlay it is a number the audience was
// never given, and it hides the difference between "nothing has happened yet" and "the feed died".
//
// This has to live in the renderer rather than be patched out of the DOM afterwards.
// live-zero-state.js disconnects on the first real event, and any render() after that — a gift
// landing in slot 1, say — repaints the OTHER slots straight back to their demo values, mid-stream,
// in front of viewers. A fallback that never fires in overlay mode cannot come back.
const VYRA_OVERLAY=new URLSearchParams(location.search).has('overlay');
function ph(value,placeholder){return value??(VYRA_OVERLAY?0:placeholder)}       // counters where a stored 0 is real
function phv(value,placeholder){return value||(VYRA_OVERLAY?0:placeholder)}      // free-text value fields
function phn(value,placeholder){return value||(VYRA_OVERLAY?'':placeholder)}     // names — no invented person
function bkCheckbox(w){return `<div class="switch-row one"><label><input id="bkInherit" type="checkbox" ${w.inheritBrandKit?'checked':''}> Ärv färgschema</label></div>`}
function bkBind(w){let el=document.querySelector('#bkInherit');if(el)el.onchange=e=>{w.inheritBrandKit=e.target.checked;save();render()}}
function topGiftLayer(){return''}
function giftCounterLayer(w){return w.group==='Gift Counter'?`<div class="gift-counter-data" style="color:${bk(w,w.counterColor,'highlight','#ff2d78')};font-size:${w.counterSize||54}px;opacity:${w.showCounter===false?0:1}"><span>${w.counterLabel||'GIFTS MOTTAGNA'}</span><strong>${phv(w.counterValue,'1 248')}</strong></div>`:''}
function editableGiftLayer(w){let profile=['Top Gifters','Gift Alerts'].includes(w.group),campaign=w.group==='Gift Campaigns',gallery=w.group==='Gift Gallery',level=['Gift Level Up','Fan Level Up'].includes(w.group);if(profile)return `<div class="editable-gift profile-layer"><img src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"><strong style="color:${bk(w,w.dataColor,'text','#fff')};font-size:${w.dataSize||18}px">${phn(w.dataName,'@StreamQueen')}</strong><em style="display:${w.showDataValue===false?'none':'block'};color:${bk(w,w.valueColor,'secondaryText','#ff9d28')}">◉ ${phv(w.dataValue,'44 999')}</em></div>`;if(campaign)return `<div class="editable-gift campaign-layer" style="color:${bk(w,w.dataColor,'text','#fff')}"><strong>${VyraSafe.text(w.dataName,'GÅVOKAMPANJ')}</strong><em>${phv(w.dataValue,'68 / 100')}</em><i><b style="width:${phv(w.progress,68)}%"></b></i></div>`;if(gallery)return `<div class="editable-gift gallery-layer" style="color:${bk(w,w.dataColor,'text','#fff')}"><strong>${VyraSafe.text(w.dataName,'Galaxy')}</strong><em>×${phv(w.dataValue,'5')}</em></div>`;if(level)return `<div class="editable-gift level-layer" style="color:${bk(w,w.dataColor,'text','#fff')}"><strong>${phn(w.dataName,'@StreamQueen')}</strong><em>LEVEL ${phv(w.dataValue,'18')}</em></div>`;return''}
const baseWidgetRenderer=wh;wh=function(w){if(w.type==='video')return `<div class="widget video-widget${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||300}px;height:${w.height||450}px"><video class="chroma-video" src="${encodeURI(w.src)}" muted loop autoplay playsinline></video><canvas class="chroma-output"></canvas>${topGiftLayer(w)}${giftCounterLayer(w)}${editableGiftLayer(w)}<b>${w.title}</b>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`;return baseWidgetRenderer(w)};
function startChroma(root=document){if(typeof view!=='undefined'&&view==='editor')return;root.querySelectorAll('.video-widget:not([data-chroma])').forEach(box=>{box.dataset.chroma='1';let v=box.querySelector('video'),c=box.querySelector('canvas'),x=c.getContext('2d',{willReadFrequently:true}),profileGift=!!box.querySelector('.profile-layer');if(profileGift){v.loop=false;v.removeAttribute('loop');v.ontimeupdate=()=>{if(!v.duration)return;box.classList.toggle('gift-details',v.currentTime>=v.duration*.35);if(v.currentTime>=v.duration*.78)box.classList.add('gift-profile')};v.onended=()=>box.classList.add('gift-details','gift-profile')}function frame(){if(v.readyState>=2){let w=Math.min(v.videoWidth||480,480),h=Math.round(w*(v.videoHeight||270)/(v.videoWidth||480));if(c.width!==w){c.width=w;c.height=h}x.drawImage(v,0,0,w,h);let im=x.getImageData(0,0,w,h),d=im.data;for(let i=0;i<d.length;i+=4){let m=Math.max(d[i],d[i+1],d[i+2]),n=Math.min(d[i],d[i+1],d[i+2]);if(m<48)d[i+3]=0;else if(m<92&&m-n<28)d[i+3]=Math.round(255*(m-48)/44)}x.putImageData(im,0,0)}requestAnimationFrame(frame)}v.play().catch(()=>{});frame()})}new MutationObserver(()=>startChroma()).observe(document.body,{childList:true,subtree:true});startChroma();
const mediaEditorBind=bind;bind=function(){mediaEditorBind();if(view==='editor')mountEditorMedia()};
function videoWidgetGroup(name){let raw=normalizeMediaFile(name).toLowerCase(),n=raw.replaceAll('_',' ');if(n.includes('battle/'))return'Eventeffekter';if(n.includes('leaderboard gifters')||/^(anime|classic|emerald|fire|galaxy|golden|ice|minimal|neon|retro)\.mp4$/.test(n))return'Top Gifters';if(n.includes('leaderboard likers'))return'Flest hjärtan';if(n.includes('leaderboard points'))return'Flest poäng';if(n.includes('top streake'))return'Toppcombo';if(n.includes('goal follows'))return'Följarmål';if(n.includes('goal likes'))return'Like-mål';if(n.includes('goal shares'))return'Delningsmål';if(n.includes('heart me goal'))return'Heart Me-mål';if(n.includes('gift campaign'))return'Gift Campaigns';if(n.includes('gift counter'))return'Gift Counter';if(n.includes('gift gallery'))return'Gift Gallery';if(n.includes('gift level')||n.includes('gem-ascend')||n.includes('cosmic-surge')||n.includes('meteor-shower'))return'Gift Level Up';if(n.includes('fan-badge')||n.includes('heart-ascend'))return'Ny fannivå';if(n.includes('like')||n.includes('heart')||n.includes('thumbs-up'))return'Like Alerts';if(n.includes('gift')||n.includes('diamond-vault')||n.includes('limousine')||n.includes('royal-crown'))return'Gift Alerts';return'Eventeffekter'}
function mountEditorMedia(){
  // The legacy catalog created every video preview at once, only for a later
  // binder to remove the catalog again. On large packs this exhausts the
  // renderer and crashes the Layout tab. The editable widget catalog replaces
  // it, so the legacy video list must not be mounted.
  return;
}
function topGiftProps(){return''}
function giftCounterProps(w){return w.group==='Gift Counter'?`<div class="property-group"><h4>GIFT COUNTER</h4><label>Etikett<input id="counterLabel" value="${w.counterLabel||'GIFTS MOTTAGNA'}"></label><label>Värde<input id="counterValue" value="${w.counterValue||'1 248'}"></label><div class="switch-row one"><label><input id="showCounter" type="checkbox" ${w.showCounter===false?'':'checked'}> Visa räknare</label></div><label>Textfärg<input id="counterColor" type="color" value="${w.counterColor||'#ff2d78'}" ${w.inheritBrandKit?'disabled':''}></label><label class="range-label">Textstorlek <b>${w.counterSize||54}px</b><input id="counterSize" type="range" min="20" max="120" value="${w.counterSize||54}"></label>${bkCheckbox(w)}</div>`:''}
function editableGiftProps(w){let profile=['Top Gifters','Gift Alerts'].includes(w.group),campaign=w.group==='Gift Campaigns',gallery=w.group==='Gift Gallery',level=['Gift Level Up','Fan Level Up'].includes(w.group);if(!(profile||campaign||gallery||level))return'';let name=profile||level?'Namn':campaign?'Kampanj':'Gåva',value=profile?'Mynt':campaign?'Mål':gallery?'Antal':'Nivå';return `<div class="property-group"><h4>${w.group.toUpperCase()} · REDIGERBART</h4>${profile?`<label>Profilbild<input id="profileImage" value="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></label>`:''}<label>${name}<input id="dataName" value="${VyraSafe.text(w.dataName)}"></label><label>${value}<input id="dataValue" value="${VyraSafe.text(w.dataValue)}"></label>${campaign?`<label class="range-label">Framsteg <b>${w.progress||68}%</b><input id="dataProgress" type="range" min="0" max="100" value="${w.progress||68}"></label>`:''}${profile?`<div class="switch-row one"><label><input id="showDataValue" type="checkbox" ${w.showDataValue===false?'':'checked'}> Visa mynt</label></div><label class="range-label">Textstorlek <b>${w.dataSize||18}px</b><input id="dataSize" type="range" min="8" max="80" value="${w.dataSize||18}"></label>`:''}<div class="color-grid"><label>Text<input id="dataColor" type="color" value="${w.dataColor||'#ffffff'}" ${w.inheritBrandKit?'disabled':''}></label>${profile?`<label>Mynt<input id="valueColor" type="color" value="${w.valueColor||'#ff9d28'}" ${w.inheritBrandKit?'disabled':''}></label>`:''}</div>${bkCheckbox(w)}</div>`}
const basicProps=props;props=function(){let w=liveWidget(selected);if(!w)return basicProps();let special=['Top Gifters','Gift Alerts','Gift Counter','Gift Campaigns','Gift Gallery','Gift Level Up','Fan Level Up'].includes(w.group),generic=special?`<div hidden><input id="pt" value="${w.title||''}"><input id="pv" value="${w.value||''}"></div>`:`<label>Rubrik<input id="pt" value="${w.title||''}"></label><label>Värde<input id="pv" value="${w.value||''}"></label>`;return `<h3>${w.type==='video'?(w.group||'Videowidget'):w.type}</h3>${giftCounterProps(w)}${editableGiftProps(w)}${generic}<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" min="80" max="900" value="${w.width||300}"></label><label>Lager<input id="propLayer" type="number" min="0" max="99" value="${w.layer||1}"></label></div></div><div class="property-group"><h4>UTSEENDE</h4><label class="range-label">Transparens <b id="opacityValue">${w.opacity??100}%</b><input id="propOpacity" type="range" min="0" max="100" value="${w.opacity??100}"></label><label>Animation<select id="propAnimation"><option value="none">Ingen</option><option value="fade">Tona in</option><option value="pop">Pop</option><option value="slide">Glid in</option><option value="pulse">Puls</option></select></label></div><div class="property-actions"><button id="duplicateWidget">Duplicera</button><button id="toggleWidget">${w.hidden?'Visa':'Dölj'}</button></div><button class="delete" id="del">Ta bort</button>`};
const styledWh=wh;wh=function(w){let html=styledWh(w),extra=`width:${w.width||300}px;opacity:${(w.opacity??100)/100};z-index:${w.layer||1};${w.hidden?'display:none;':''}`;return html.replace(`style="left:${w.x}px;top:${w.y}px"`,`style="left:${w.x}px;top:${w.y}px;${extra}"`)};
const advancedPropertyBind=bind;bind=function(){advancedPropertyBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w)return;let change=(id,key,number=true)=>{let el=document.querySelector(id);if(!el)return;const las=e=>number?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};change('#propX','x');change('#propY','y');change('#propWidth','width');change('#propLayer','layer');change('#propAnimation','animation',false);change('#counterLabel','counterLabel',false);change('#counterValue','counterValue',false);change('#counterColor','counterColor',false);change('#counterSize','counterSize');let showCounter=document.querySelector('#showCounter');if(showCounter)showCounter.onchange=e=>{w.showCounter=e.target.checked;save();render()};let opacity=document.querySelector('#propOpacity');if(opacity)opacity.oninput=e=>{w.opacity=+e.target.value;document.querySelector('#opacityValue').textContent=w.opacity+'%';let el=document.querySelector(`[data-id="${w.id}"]`);if(el)el.style.opacity=w.opacity/100;save()};let duplicate=document.querySelector('#duplicateWidget');if(duplicate)duplicate.onclick=()=>{let copy={...w,id:w.type+Date.now(),x:w.x+20,y:w.y+20,title:(w.title||'Widget')+' kopia'};state.widgets.push(copy);selected=copy.id;save();render();toast('Widgeten duplicerades')};let toggle=document.querySelector('#toggleWidget');if(toggle)toggle.onclick=()=>{w.hidden=!w.hidden;save();render();toast(w.hidden?'Widgeten är dold':'Widgeten visas')}};

// BORTTAGEN 2026-08-13: vyra-video-only-migration.
//
// Den behöll BARA standalone och type==='video' och raderade allt annat. Villkoret i dess egen
// kommentar — "until each live-data widget has a proper event connection" — gällde en tidig fas
// då bara video var pålitligt. Det stämmer inte längre: battle-mvp-session.js,
// fan-level-session.js och gifter-level-session.js har sina kopplingar, och rad ~680 nedan
// pensionerade dessutom video helt.
//
// Kvar stod två städningar som var varandras motsatser. Båda är top-level och kör vid varje
// laddning, skyddade bara av sin flagga, så i en webbläsare där INGEN av flaggorna var satt kördes
// de efter varandra: den här behöll bara video, och nästa tog bort video. Uppmätt på en layout med
// sex widgetar blev resultatet noll — och save() skrev ner det.
//
// I praktiken maskerades det av ordningen (en ny webbläsare kör städningarna på ett tomt state och
// sätter flaggorna innan någon layout hunnit in), men varje väg som skriver vyra-state utan
// flaggorna var en riktig risk — särskilt en import som avbryts efter att "ersätt allt" redan
// raderat dem. Att ta bort den föråldrade halvan tar bort hela motsägelsen.
//
// Flaggan lästes ingen annanstans. Vaktat av tests/inga-mount-migreringar.test.js, som sedan
// #433 förbjuder hela mönstret — inte bara att två städningar motsäger varandra.
enhanceWidgetCatalog=function(){
  let panel=document.querySelector('.elements');
  if(!panel||panel.dataset.expanded)return;
  panel.dataset.expanded='1';
  // Layout is only for arranging active layers. Rendering the complete widget
  // catalog here duplicates the Overlay view and can overwhelm the browser.
  // mountLiveLayers() adds the active layer list and its "Lägg till widget"
  // button routes users to the full, paged catalog in Overlay.
  panel.innerHTML='';
};

const sendGiftEvent=send;send=function(){sendGiftEvent();let giftVideos=state.widgets.filter(w=>w.type==='video'&&['Gift Alerts','Gift Campaigns','Gift Counter','Gift Gallery','Top Gifters'].includes(w.group));giftVideos.forEach(w=>{let box=document.querySelector(`[data-id="${w.id}"]`),video=box?.querySelector('video');if(video){box.classList.remove('gift-details','gift-profile','gift-triggered');video.currentTime=0;video.play().catch(()=>{});void box.offsetWidth;box.classList.add('gift-triggered')}});if(giftVideos.length)toast('Video → namn och coins → profilbild');else toast('Lägg en Gift Alert-video på canvasen först')};

function removeDuplicateTopGift(){let top=state.widgets.filter(w=>w.group==='Top Gifters');if(top.length>1){let keep=top[top.length-1];state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.group!=='Top Gifters'||w.id===keep.id);selected=keep.id;save()}}
removeDuplicateTopGift();
document.addEventListener('click',e=>{let add=e.target.closest?.('[data-editor-video] button');if(!add)return;let file=add.closest('[data-editor-video]')?.dataset.editorVideo;if(file&&videoWidgetGroup(file)==='Top Gifters'){state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.group!=='Top Gifters');save()}},true);
const giftFieldBind=bind;bind=function(){giftFieldBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w)return;let field=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};field('#profileImage','profileImage');field('#dataName','dataName');field('#dataValue','dataValue');field('#dataProgress','progress',true);field('#dataSize','dataSize',true);field('#dataColor','dataColor');field('#valueColor','valueColor');bkBind(w);let show=document.querySelector('#showDataValue');if(show)show.onchange=e=>{w.showDataValue=e.target.checked;save();render()}};


function vyraTopGift(w){const coronation=w.theme==='coronation';return `<div class="widget vyra-topgift theme-${w.theme||'royal'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;--accent:${bk(w,w.accent,'highlight','#ff9d28')};--gift-size:${w.giftSize||62}px;width:${w.width||280}px;font-family:${w.fontFamily||'Inter'};font-style:${w.fontStyle||'normal'}"><div class="vyra-gift-title" style="display:${w.showTitle===false?'none':'block'}">${w.templateTitle||(coronation?'TOPPGIVARE':'TOPPGÅVA')}</div>${coronation?'<div class="gaf-coronation-frame"><img class="gaf-coronation-frame-img" src="assets/images/last-x/royal-coronation.png" alt="">':''}<div class="vyra-flip" style="display:${w.showGift===false?'none':'block'}"><div class="vyra-gift-face"><img src="${VyraSafe.url(vyraReservbild(w.giftImage),'assets/gifts/events/0001_Rose.png')}"><span>${VyraSafe.text(w.giftName,'ROSE')}</span></div><div class="vyra-profile-face"><img style="display:${w.showProfile===false?'none':'block'}" src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></div>${selected===w.id?'<span class="gift-resize-handle" title="Ändra giftstorlek">↘</span>':''}</div>${coronation?'</div>':''}<strong style="display:${w.showDataName===false?'none':'block'};font-size:${w.dataSize||18}px;color:${bk(w,w.dataColor,'text','#fff')}">${VyraSafe.text(w.dataName,'@StreamQueen')}</strong><em style="display:${w.showDataValue===false?'none':'block'};color:${bk(w,w.valueColor,'secondaryText','#ff9d28')}">${coronation?(w.dataValue||'44 999')+' DIAMONDS':'◉ '+(w.dataValue||'44 999')}</em>${coronation?`<span class="gaf-coronation-gift" style="display:${w.showGiftCount===false?'none':'block'}">${VyraSafe.text(w.giftName,'ROSE')} ×${w.giftCount||250}</span>`:''}${selected===w.id?'<span class="resize-handle" title="Ändra hela widgeten">↘</span>':''}</div>`}
const prototypeWh=wh;wh=function(w){return w.type==='templateTopGift'?vyraTopGift(w):prototypeWh(w)};
/* ONABAR SEDAN PREMIUMBUNTEN. premium-final.js:45 avslutar props-kedjan for templateTopGift: den definieras efter den har raden, kors alltsa forst, och returnerar egen HTML utan att delegera vidare. Uppmatt i Chromium 2026-09-17 -- panelen har id pfTopGift*, inte de som byggdes har. */
/* ONABAR: band de 14 #proto*-faltena som raden ovan byggde. Uppmatt: 0 av 14 finns i DOM:en. */
/* SEKTIONEN AR TOM MED FLIT, och den far inte tas bort.
   "Toppgåva Flip" stod har till 2026-09-23 — prototypkortet i "VYRA ORIGINAL · REDIGERBAR",
   samma sektion vars tolv temakort pensionerades tidigare samma dag. Kvar blev ett ensamt kort
   som dubblerade det katalogen redan visade under TOPPGIVARE · DESIGNVAL, och dess nyckel
   `catalog:topgift` hade aldrig fotograferats: den doldes i katalogkartan av de tolv korten och
   blev synlig forst nar de forsvann. David: "ta bort Toppgåva Flip".
   SJALVA SEKTIONEN STAR KVAR for att premium-final.js:54 LAGGER TILL sin rubrik och sin
   designgrid i just `.prototype-section`. Tas elementet bort forsvinner Kungligt guld och Neon
   Purple ur katalogen — och det syns inte har, utan i en annan fil. */
const prototypeCatalogBind=bind;bind=function(){prototypeCatalogBind();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-vyra-prototype]'))return;let section=document.createElement('section');section.dataset.vyraPrototype='1';section.className='prototype-section';catalog.prepend(section)};
function playTopGiftFlip(){document.querySelectorAll('.vyra-topgift').forEach(el=>{el.classList.remove('play');void el.offsetWidth;el.classList.add('play')})}
const prototypeGiftSend=send;send=function(){prototypeGiftSend();playTopGiftFlip();if(state.widgets.some(w=>w.type==='templateTopGift'))toast('Gåva → flip → profilbild')};

/* VYRA ORIGINAL-sektionens tolv kort pensionerades 2026-09-23 pa Davids begaran. ELVA av dem
   var DUBBLETTER: uppmatt gav `catalog:topgift:royal` och `catalog:topgift:premium:royal`
   exakt samma `theme`, alltsa samma skinn. Katalogen visade samma design tva ganger.
   Skinnen sjalva ar kvar i studio.css — premiumdesignerna anvander samma klassnamn, och
   en sparad widget ritas precis som forut. Se docs/topgift-gallringen.md. */

const STREAK_FRAMES=VyraWidgets.variants('topstreak.frame');
function vyraStreak(w){let sf=w.streakFrame&&STREAK_FRAMES[w.streakFrame];if(sf){let c=sf.circle,pl=sf.plate;return `<div class="widget vyra-streak streak-framed${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||300}px;--fa:${sf.aspect};--streak:${bk(w,w.accent,'highlight',sf.accent)};font-family:${w.fontFamily||'Inter'};font-style:${w.fontStyle||'normal'}"><img class="sframe-art" src="assets/topstreak-frames/${w.streakFrame}.png" alt=""><div class="streak-flip" style="left:${c.left}%;top:${c.top}%;width:${c.width}%;height:${c.height}%;display:${w.showGift===false?'none':'block'}"><div class="streak-gift-face"><img src="${VyraSafe.url(vyraReservbild(w.giftImage),'assets/gifts/events/0001_Rose.png')}"></div><div class="streak-profile-face"><img style="display:${w.showProfile===false?'none':'block'}" src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></div></div><div class="sframe-plate" style="left:${pl.left}%;top:${pl.top}%;width:${pl.width}%;height:${pl.height}%"><small style="display:${w.showStreakTitle===false||w.showTitle===false?'none':'block'}">${w.templateTitle||'TOPPCOMBO'}</small><div class="sframe-row"><strong style="display:${w.showStreakName===false||w.showDataName===false?'none':'inline'};color:${bk(w,w.dataColor,'text','#fff')};font-size:${w.streakNameSize||14}px">${VyraSafe.text(w.dataName,'@StreamQueen')}</strong><b style="display:${w.showDataValue===false?'none':'inline'};font-size:${w.streakNumberSize||20}px">${w.streakPrefix??'×'}${VyraSafe.text(w.dataValue,'18')}</b></div></div>${selected===w.id?'<span class="resize-handle" title="Ändra hela widgeten">↘</span>':''}</div>`}return `<div class="widget vyra-streak streak-${w.streakTheme||'inferno'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||310}px;--streak:${bk(w,w.accent,'highlight','#ff671f')};--speed:${w.streakSpeed||3.8}s;--gift-size:${w.giftSize||55}px;font-family:${w.fontFamily||'Inter'};font-style:${w.fontStyle||'normal'}"><div class="streak-flip" style="display:${w.showGift===false?'none':'block'}"><div class="streak-gift-face"><img src="${VyraSafe.url(vyraReservbild(w.giftImage),'assets/gifts/events/0001_Rose.png')}"></div><div class="streak-profile-face"><img style="display:${w.showProfile===false?'none':'block'}" src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></div><i style="display:${w.showEffect===false?'none':'block'}">${w.streakTheme==='ice'?'❄':w.streakTheme==='royal'?'♛':w.streakTheme==='neon'?'⚡':w.streakTheme==='sakura-rail'?'🌸':w.streakTheme==='cyber-grid'?'💠':w.streakTheme==='storm'?'⛈':'🔥'}</i>${selected===w.id?'<span class="gift-resize-handle" title="Ändra giftstorlek">↘</span>':''}</div><div class="streak-copy"><small style="display:${w.showStreakTitle===false||w.showTitle===false?'none':'block'}">${w.templateTitle||'TOPPCOMBO'}</small><strong style="display:${w.showStreakName===false||w.showDataName===false?'none':'block'};color:${bk(w,w.dataColor,'text','#fff')};font-size:${w.streakNameSize||15}px">${VyraSafe.text(w.dataName,'@StreamQueen')}</strong></div><div class="streak-score" style="display:${w.showDataValue===false?'none':'block'}"><b style="font-size:${w.streakNumberSize||32}px">${w.streakPrefix??'×'}${VyraSafe.text(w.dataValue,'18')}</b><span style="display:${w.showStreakLabel===false?'none':'block'}">${w.streakLabel||'COMBO'}</span></div>${selected===w.id?'<span class="resize-handle" title="Ändra hela widgeten">↘</span>':''}</div>`}
const streakWh=wh;wh=function(w){return w.type==='templateTopStreak'?vyraStreak(w):streakWh(w)};
/* ONABAR SEDAN PREMIUMBUNTEN. premium-final.js:45 avslutar props-kedjan for templateTopStreak: den definieras efter den har raden, kors alltsa forst, och returnerar egen HTML utan att delegera vidare. Uppmatt i Chromium 2026-09-17 -- panelen har id pfStreak*, inte de som byggdes har. */
/* ONABAR: band de 9 #streak*-faltena som raden ovan byggde. Uppmatt: 0 av 9 finns i DOM:en. */
const streakCatalogBind=bind;bind=function(){streakCatalogBind();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-streak-template]'))return;let section=document.createElement('section');section.dataset.streakTemplate='1';section.className='streak-template-section';section.innerHTML='<h4>VYRA TOPPCOMBO · REDIGERBAR</h4><button><i>🔥</i><span><b>Inferno Streak</b><small>Profil · namn · × streak</small></span></button>';catalog.prepend(section);const topStreakBtn=section.querySelector('button');const catalogKey='catalog:topstreak';topStreakBtn.dataset.catalogKey=catalogKey;topStreakBtn.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateTopStreak');state.widgets.push(created);selected=id;save();render();toast('Toppcombo-template skapad')}};
const streakGiftSend=send;send=function(){streakGiftSend();document.querySelectorAll('.vyra-streak').forEach(el=>{el.classList.remove('hit');void el.offsetWidth;el.classList.add('hit')})};
const streakThemeCatalogBind=bind;bind=function(){streakThemeCatalogBind();if(view!=='editor'&&view!=='overlay')return;let themes=[['inferno','#ff671f','Inferno'],['neon','#cf45ff','Neon Rail'],['ice','#65ddff','Ice Badge'],['royal','#ffc13b','Royal Crown'],['sakura-rail','#ff8fc7','Sakura Rail'],['cyber-grid','#3ddcff','Cyber Grid'],['storm','#8fa6ff','Storm']],icons={ice:'❄',royal:'♛',neon:'⚡','sakura-rail':'🌸','cyber-grid':'💠',storm:'⛈'},widths={neon:235,'sakura-rail':235,'cyber-grid':330,storm:310},section=document.querySelector('.streak-template-section');if(section&&!section.dataset.styles){section.dataset.styles='1';section.insertAdjacentHTML('beforeend','<h4>VYRA TOPPCOMBO · REDIGERBARA</h4><div class="streak-style-grid">'+themes.map(t=>`<button data-streak-style="${t[0]}" style="--swatch:${t[1]}"><i>${icons[t[0]]||'🔥'}</i><span><b>${t[2]}</b><small>Gift → profil flip</small></span></button>`).join('')+'</div>');section.querySelectorAll('[data-streak-style]').forEach(b=>{const theme=b.dataset.streakStyle,catalogKey='catalog:topstreak:'+theme;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateTopStreak');state.widgets.push(created);selected=id;save();render();toast(b.textContent.trim()+' skapad')}});let sfRutnat=section.querySelectorAll('.streak-style-grid'),sfGrid=sfRutnat[sfRutnat.length-1];sfGrid.insertAdjacentHTML('beforeend',Object.entries(STREAK_FRAMES).map(([fid,f])=>`<button data-streak-frame="${fid}" style="--swatch:${f.accent}"><i>◈</i><span><b>${f.label}</b><small>Ramdesign · profil i fönstret</small></span></button>`).join(''));section.querySelectorAll('[data-streak-frame]').forEach(b=>{const fid=b.dataset.streakFrame,frame=STREAK_FRAMES[fid];if(!frame)throw new Error('Okänd Toppcombo-ram: '+fid);const catalogKey='catalog:topstreak:frame:'+fid,label=frame.label;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateTopStreak');state.widgets.push(created);selected=id;save();render();toast('Streak · '+label+' skapad')}})}let w=liveWidget(selected);if(w?.type==='templateTopStreak'&&!document.querySelector('#streakTheme,[data-vyra-stilar]')){let groups=[...document.querySelectorAll('.properties .property-group')],design=groups.find(g=>g.querySelector('h4')?.textContent==='DESIGN');if(design){/* Menyn maste kanna till ALLT som gar att satta. Premiumdesignerna skapas fran katalogen i premium-final.js och fanns inte i den har listan: med liquid vald pastod menyn inferno, och ett klick skrev inferno over anvandarens val. Listan lases nu ur VyraStreakPremium i stallet for att dubbleras har - en dubblerad lista ar precis det som gled isar. */const premium=Object.entries(window.VyraStreakPremium||{}).map(([id,par])=>[id,par[1],par[0]]),allaStilar=[...premium,...themes],optgrupp=(rubrik,lista)=>lista.length?`<optgroup label="${rubrik}">`+lista.map(t=>`<option value="${t[0]}" ${w.streakTheme===t[0]?'selected':''}>${t[2]}</option>`).join('')+'</optgroup>':'';/* EN ENDA STILVALJARE (2026-09-09): premium-final.js:s panel bar redan en "Stil" (#pfStreakStyle) med de sju premiumdesignerna, och den har bindaren la till en ANDRA meny i DESIGN — samma etikett, samma falt, fler val, och den skrev dessutom over accentfargen. Tva menyer som bada hette "Stil" ar precis den forvirringen. Nu FYLLS den befintliga, sa listan blir komplett (Premium + Klassiska) utan att en andra byggs; saknas den byggs en egen som forut. */let valjare=document.querySelector('.properties #pfStreakStyle');if(valjare){valjare.innerHTML=optgrupp('Premium',premium)+optgrupp('Klassiska',themes);if(w.streakTheme)valjare.value=w.streakTheme}else{let label=document.createElement('label');label.innerHTML='<span>Stil</span><select id="streakTheme">'+optgrupp('Premium',premium)+optgrupp('Klassiska',themes)+'</select>';design.insertBefore(label,design.children[1]);valjare=label.querySelector('select')}valjare.dataset.vyraStilar='1';/* Uppslaget gick forr rakt pa themes.find(...)[1]. En premiumdesign finns inte dar, sa det gav   undefined och [1] kastade - menyn hade alltsa kraschat sa fort den bar mer an sju val. */valjare.onchange=e=>{const vald=allaStilar.find(t=>t[0]===e.target.value);w.streakTheme=e.target.value;if(vald)w.accent=vald[1];save();render()}}}};
/* "Animation" byggs BARA nar premium-panelens "Rorelse" (#pfStreakSpeed) saknas (2026-09-09). Bada skrev till samma falt streakSpeed men med olika enhet: den har 1,5-7 SEKUNDER, premium 0,5-2 GANGER. Renderarna raknar likadant olika — media.js:s klassiska satter --speed:3.8s och premium-final.js:s satter --speed:1 som delare i calc(1.1s / var(--speed)). Med bada reglagen synliga visade det ena alltid fel varde for det andras installning. */
const streakOptionsBind=bind;bind=function(){streakOptionsBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateTopStreak'||document.querySelector('#streakExtraOptions'))return;let groups=[...document.querySelectorAll('.properties .property-group')],design=groups.find(g=>g.querySelector('h4')?.textContent==='DESIGN');if(!design)return;let box=document.createElement('div');box.id='streakExtraOptions';box.innerHTML=`<label>Text under<input id="streakLabel" value="${w.streakLabel||'COMBO'}"></label><label>Prefix<select id="streakPrefix"><option value="×">×</option><option value="#">#</option><option value="🔥">🔥</option><option value="">Ingen</option></select></label><div class="switch-row two"><label><input id="showStreakTitle" type="checkbox" ${w.showStreakTitle===false?'':'checked'}> Rubrik</label><label><input id="showStreakName" type="checkbox" ${w.showStreakName===false?'':'checked'}> Namn</label><label><input id="showStreakLabel" type="checkbox" ${w.showStreakLabel===false?'':'checked'}> Streaktext</label><label><input id="showStreakEffect" type="checkbox" ${w.showEffect===false?'':'checked'}> Effekt</label></div><label class="range-label">Namn storlek <b>${w.streakNameSize||15}px</b><input id="streakNameSize" type="range" min="8" max="36" value="${w.streakNameSize||15}"></label><label class="range-label">Nummer storlek <b>${w.streakNumberSize||32}px</b><input id="streakNumberSize" type="range" min="16" max="64" value="${w.streakNumberSize||32}"></label>${document.querySelector('.properties #pfStreakSpeed')?'':`<label class="range-label">Animation <b>${w.streakSpeed||3.8}s</b><input id="streakSpeed" type="range" min="1.5" max="7" step=".1" value="${w.streakSpeed||3.8}"></label>`}`;design.append(box);let change=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};change('#streakLabel','streakLabel');change('#streakPrefix','streakPrefix');change('#streakNameSize','streakNameSize',true);change('#streakNumberSize','streakNumberSize',true);change('#streakSpeed','streakSpeed',true);document.querySelector('#streakPrefix').value=w.streakPrefix??'×';[['#showStreakTitle','showStreakTitle'],['#showStreakName','showStreakName'],['#showStreakLabel','showStreakLabel'],['#showStreakEffect','showEffect']].forEach(([id,key])=>document.querySelector(id).onchange=e=>{w[key]=e.target.checked;save();render()})};
/* "Giftstorlek" byggs BARA nar premium-panelens "Profil/gava" saknas (2026-09-09). Bada skrev till giftSize men med olika tak: den har 24-140, premium 48-220 (Top Gift) respektive 36-130 (Top Streak). Drog man premiumreglaget till 170 stod det 140 har — det slog i sitt eget tak och visade en siffra som inte var widgetens. Kryssrutorna, typsnittet och textstilen nedan finns bara har och byggs som forut. */
// GIFT EDITOR har inget eget Typsnitt längre (2026-10-17): panelen hade två Typsnitt, och när båda
// var satta vann TEXT-gruppens (vyra-textgrupp.js, !important) tyst. Typsnitt väljs nu bara i TEXT.
// Ett tidigare sparat fontFamily ritas som förut. Textstil (kursiv) finns bara här och ligger kvar.
const universalGiftEditorBind=bind;bind=function(){universalGiftEditorBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||!['templateTopGift','templateTopStreak'].includes(w.type)||document.querySelector('#universalGiftEditor'))return;let props=document.querySelector('.properties'),box=document.createElement('div');box.id='universalGiftEditor';box.className='property-group universal-gift-editor';box.innerHTML=`<h4>GÅVOR · VISA / TA BORT</h4><div class="editor-help">Avmarkera en del för att ta bort den. Markera igen för att lägga tillbaka den.</div><div class="switch-row two"><label><input id="universalShowGift" type="checkbox" ${w.showGift===false?'':'checked'}> Gift</label><label><input id="universalShowProfile" type="checkbox" ${w.showProfile===false?'':'checked'}> Profil</label><label><input id="universalShowTitle" type="checkbox" ${w.showTitle===false?'':'checked'}> Rubrik</label><label><input id="universalShowName" type="checkbox" ${w.showDataName===false?'':'checked'}> Namn</label><label><input id="universalShowValue" type="checkbox" ${w.showDataValue===false?'':'checked'}> Värde</label></div>${document.querySelector('.properties #pfTopGiftSize,.properties #pfStreakSize')?'':`<label class="range-label">Giftstorlek <b>${w.giftSize||60}px</b><input id="universalGiftSize" type="range" min="24" max="140" value="${w.giftSize||60}"></label>`}<label>Textstil<select id="universalFontStyle"><option value="normal">Normal</option><option value="italic">Kursiv</option></select></label>`;let firstGroup=props.querySelector('.property-group');props.insertBefore(box,firstGroup);let change=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};change('#universalGiftSize','giftSize',true);change('#universalFontStyle','fontStyle');document.querySelector('#universalFontStyle').value=w.fontStyle||'normal';[['#universalShowGift','showGift'],['#universalShowProfile','showProfile'],['#universalShowTitle','showTitle'],['#universalShowName','showDataName'],['#universalShowValue','showDataValue']].forEach(([id,key])=>document.querySelector(id).onchange=e=>{w[key]=e.target.checked;save();render()})};
// Extra fält som bara gäller ramdesignerna (mvpFrame): textstorlekar + visa/dölj per rad.
// Guardat mot både fel widget och dubbel-injektion — se lärdomen i 79d4ecc.
const mvpFrameOptionsBind=bind;bind=function(){mvpFrameOptionsBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateBattleMvp'||!w.mvpFrame||document.querySelector('#mvpFrameOptions'))return;let groups=[...document.querySelectorAll('.properties .property-group')],design=groups.find(g=>g.querySelector('h4')?.textContent==='DESIGN');if(!design)return;let box=document.createElement('div');box.id='mvpFrameOptions';box.innerHTML=`<div class="switch-row two"><label><input id="mvpShowLabel" type="checkbox" ${w.mvpShowLabel===false?'':'checked'}> Rubrik</label><label><input id="mvpShowName" type="checkbox" ${w.mvpShowName===false?'':'checked'}> Namn</label><label><input id="mvpShowCoinsF" type="checkbox" disabled title="Ramdesignerna visar aldrig poäng — spec 2026-08-13: MVP-etikett, profilbild och namn, inget annat."> Poäng</label></div><label class="range-label">Rubrikstorlek <b>${w.mvpLabelSize||9}px</b><input id="mvpLabelSize" type="range" min="6" max="20" value="${w.mvpLabelSize||9}"></label><label class="range-label">Namnstorlek <b>${w.mvpNameSize||17}px</b><input id="mvpNameSize" type="range" min="9" max="34" value="${w.mvpNameSize||17}"></label><label class="range-label">Poängstorlek <b>${w.mvpScoreSize||15}px</b><input id="mvpScoreSize" type="range" min="8" max="30" value="${w.mvpScoreSize||15}" disabled title="Ramdesignerna visar aldrig poäng — spec 2026-08-13: MVP-etikett, profilbild och namn, inget annat."></label>`;design.append(box);let num=(id,key)=>{let el=document.querySelector(id);if(!el)return;const las=e=>+e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};num('#mvpLabelSize','mvpLabelSize');num('#mvpNameSize','mvpNameSize');num('#mvpScoreSize','mvpScoreSize');[['#mvpShowLabel','mvpShowLabel'],['#mvpShowName','mvpShowName'],['#mvpShowCoinsF','mvpShowCoins']].forEach(([id,key])=>{let el=document.querySelector(id);if(el)el.onchange=e=>{w[key]=e.target.checked;save();render()}})};
const mvpFrameVisibilitySync=bind;bind=function(){mvpFrameVisibilitySync();if(view!=='editor')return;let w=liveWidget(selected),name=document.querySelector('#mvpShowName');if(w?.type==='templateBattleMvp'&&name)name.checked=w.mvpShowName!==false};
/* AGARSKAPET FOR .resize-handle AR UTTALAT, INTE EN FRAGA OM BINDNINGSORDNING.

   Tre bindare i den har filen band samma handtag och skrev over varandra. Uppmatt 2026-08-09
   i riktig Chrome: helskala vann for generiska widgets OCH for Toppgåva, video for type='video',
   custom-widgets.js for sina egna typer — och manualResize (den forsta) forlorade ALLTID. Den
   var dod kod, och ingen provfil namnde den. Sista-bunden-vinner ar ingen design; det ar en
   olycka som rakade se ut som en.

   Nu valjer VyraResize.agare(w) agare ur widgetens typ. Custom-typerna ags av custom-widgets.js,
   som laddas dynamiskt och binder efter oss — darfor lamnar vi handtaget i fred for dem i
   stallet for att kampa om det. Uppdelningen ar namngiven, inte tyst.

   ALLA hanterare delar pekarrorelsen med kanvasskalan, precis som draget (studio.js:163). Utan
   det hade en kommande zoom aktiverat fyra tysta buggar i stallet for att lagga till en funktion.

   SJALVA DRAGET AGS AV widget-handles.js (2026-10-18). Agaren ovan valjer fortfarande VEM som
   binder, men bade helskala och video lamnar over till VyraHandtag.starta(), sa att sydostra
   hornet raknar exakt som de sju andra handtagen: likformig skala med forankring for fasta
   kompositioner, riktig bredd/hojd med proportionslas for media. Koden efter overlamningen ar
   reserven om handtagsmodulen inte laddats. */
const VYRA_CUSTOM_HANDTAG=['templateCustomText','templateCustomImage','templateCustomVideo'];
window.VyraResize={agare(w){
  if(!w)return null;
  if(VYRA_CUSTOM_HANDTAG.includes(w.type))return 'custom';
  if(w.type==='video')return 'video';
  return 'helskala';
}};
const resizeRouterBind=bind;bind=function(){resizeRouterBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w)return;let agare=window.VyraResize.agare(w);if(agare==='custom')return;let handle=document.querySelector('.resize-handle');if(!handle)return;handle.onpointerdown=e=>{if(window.VyraHandtag&&typeof window.VyraHandtag.starta==='function')return window.VyraHandtag.starta(handle,'se',e);e.preventDefault();e.stopPropagation();let widget=handle.closest('.widget'),skala=getEditorCanvasScale(),startX=e.clientX,startY=e.clientY;handle.setPointerCapture(e.pointerId);if(agare==='video'){let startWidth=w.width||300,startHeight=w.height||450;handle.onpointermove=ev=>{w.width=Math.max(80,Math.round(startWidth+(ev.clientX-startX)/skala));w.height=Math.max(80,Math.round(startHeight+(ev.clientY-startY)/skala));widget.style.width=w.width+'px';widget.style.height=w.height+'px'};handle.onpointerup=()=>{handle.onpointermove=null;save();render()};return}
  /* startWidth maste vara OSKALAD. Rect:en krymper med zoomen, och en krympt namnare gjorde att
     samma rorelse gav olika resultat vid olika zoom — uppmatt 1.45 vid skala 1 mot 1.56 vid 0.5. */
  let startScale=w.widgetScale||1,startWidth=widget.getBoundingClientRect().width/skala;handle.onpointermove=ev=>{let scale=Math.max(.35,Math.min(2.5,startScale+((ev.clientX-startX)/skala)/Math.max(180,startWidth)));w.widgetScale=Math.round(scale*100)/100;widget.style.zoom=w.widgetScale};handle.onpointerup=()=>{handle.onpointermove=null;save();render();toast('Hela widgeten: '+Math.round(w.widgetScale*100)+'%')}}};
const giftImageResizeBind=bind;bind=function(){giftImageResizeBind();if(view!=='editor')return;let handle=document.querySelector('.gift-resize-handle');if(!handle)return;handle.onpointerdown=e=>{e.preventDefault();e.stopPropagation();let w=liveWidget(selected),widget=handle.closest('.widget'),startX=e.clientX,startSize=w.giftSize||60,skala=getEditorCanvasScale();handle.setPointerCapture(e.pointerId);handle.onpointermove=ev=>{w.giftSize=Math.max(24,Math.min(160,Math.round(startSize+(ev.clientX-startX)/skala)));widget.style.setProperty('--gift-size',w.giftSize+'px');let input=document.querySelector('#universalGiftSize');if(input)input.value=w.giftSize};handle.onpointerup=()=>{handle.onpointermove=null;save();render()}}};
const wholeScaleWh=wh;wh=function(w){let html=wholeScaleWh(w);if(['templateTopGift','templateTopStreak'].includes(w.type))html=html.replace('style="','style="zoom:'+(w.widgetScale||1)+';');return html};


// ---- Panelens live-vag ------------------------------------------------------------------------
// render() i studio.js ar `viewRoot.innerHTML = m[view]()`. Den river BADE canvasen och
// egenskapspanelen, sa ett anrop mitt i en dragning ersatter det reglage anvandaren haller i —
// dragningen slapper vid forsta pixeln. Uppmatt fore fixen: panelens scrollTop 824 -> 0,
// kontrollen kastad fran y=335 till y=1159 i ett 720px hogt fonster, fokus till BODY.
//
// Live-vagen skriver darfor VARDET och ror bara tva noder: px-etiketten bredvid reglaget och den
// enda widgeten pa canvasen. Ingen omrendering av vyn, i enlighet med arkitekturkontraktet.
function vyraLivePatch(w,el,key,value){
  if(!w||!el)return;
  w[key]=value;
  // Etiketten ser ut som "18px", "4" eller "60%". Bara siffran byts, enheten star kvar — da
  // behover live-vagen inte veta vilken enhet varje enskild kontroll anvander.
  const label=el.parentElement&&el.parentElement.querySelector("b");
  if(label)label.textContent=String(value)+String(label.textContent||"").replace(/^[\d.,-]+/,"");
  const node=document.querySelector(`.canvas [data-id="${w.id}"]`);
  if(node&&typeof wh==="function")node.outerHTML=wh(w);
}
// Nar en andring VERKLIGEN ar klar (change, alltsa nar reglaget slapps) behovs en full
// omrendering: vissa val andrar vilka falt panelen ska ha. Den far dock inte kasta bort var
// anvandaren befann sig — panelen ar ~2900px hog och kontrollen hamnar annars langt utanfor bild.
function vyraRenderKeepingPanel(){
  const panel=document.querySelector(".properties");
  const scroll=panel?panel.scrollTop:0;
  const aktivId=document.activeElement&&document.activeElement.id;
  render();
  const nyPanel=document.querySelector(".properties");
  if(nyPanel)nyPanel.scrollTop=scroll;
  if(aktivId){const ater=document.getElementById(aktivId);if(ater&&typeof ater.focus==="function")ater.focus();}
}
function overlayShareBase(){return sessionStorage.getItem('vyra-overlay-access-url')||(location.protocol==='file:'?'http://127.0.0.1:4173/overlay.html':new URL('overlay.html',location.href).href)}
function overlayShareUrl(widgetId=''){let url=new URL(overlayShareBase(),location.href);if(widgetId)url.searchParams.set('widget',widgetId);else url.searchParams.delete('widget');return window.VyraObsLank?.adress(url.href)||url.href}
/* LANKRADEN MONTERAS ALDRIG I OBS-UTDATA.
   Davids buggrapport 2026-08-22, med skarmbild fran TikTok LIVE Studio: raden renderades mitt i
   sandningen — rullgardinen, "Sparat i molnet", URL-faltet och en svart panel ovanpa hans scen.
   Faltet bar ACCESS-LANKEN, sa det var ocksa en lackt token: vem som helst kunde pausa och lasa av.
   Villkoret nedan slapp igenom det for att overlay-utdata KOR med view === 'editor' (uppmatt).
   studio.css:239 doljer redan raden med `html.overlay-output .overlay-link-bar{display:none}` men
   den regeln FORLORAR mot `.workarea>.overlay-link-bar{display:flex!important}` — bada matchar,
   mätt i webblasaren. Och CSS hade anda bara DOLT den: adressen skulle ligga kvar i DOM:en.
   Att inte montera ar det enda som haller token borta darifran. CSS-regeln star kvar som andra
   forsvar. */
const overlayLinkBind=bind;bind=function(){overlayLinkBind();if(VYRA_OVERLAY||view!=='editor')return;let shell=document.querySelector('.editor-shell');if(!shell||document.querySelector('.overlay-link-bar'))return;if(window.VyraIWebblasaren){/* studio-i-appen.js: sandningslanken finns bara i appen, sa adressen laggs aldrig i sidan har. */const rad=document.createElement('div'),tb=document.querySelector('.workarea .editor-toolbar');rad.className='overlay-link-bar webb-lankrad';rad.innerHTML='<p>Länken till OBS och TikTok LIVE Studio finns i VYRA-appen.</p><a href="konto.html">Ladda ner appen</a>';if(tb)tb.insertAdjacentElement('afterend',rad);else (document.querySelector('.workarea')||document.body).append(rad);return}let bar=document.createElement('div'),choices=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||!w.hidden).map(w=>`<option value="${VyraSafe.text(w.id)}">${VyraSafe.text(w.templateTitle||w.title||w.group||w.type||'Widget')}${VyraWidgets.isStandalone(w)?' · endast widgetlänk':' · i Layout'}</option>`).join('');bar.className='overlay-link-bar';bar.innerHTML=`<div><span><i></i> OVERLAYLÄNK · HELA OVERLAYN ELLER EN WIDGET</span><select id="overlayLinkTarget"><option value="">Hela overlayn</option>${choices}</select><input id="overlayLinkValue" readonly></div><b id="overlayLinkMatt"></b><button id="manageObsLinks"></button><button id="copyOverlayLink">Kopiera länk</button><button id="deleteStandaloneWidget" hidden>Ta bort widgeten</button>`;(function(){const tb=document.querySelector('.workarea .editor-toolbar');if(tb)tb.insertAdjacentElement('afterend',bar);else (document.querySelector('.workarea')||document.body).append(bar)})();let target=bar.querySelector('#overlayLinkTarget'),input=bar.querySelector('#overlayLinkValue'),update=()=>{input.value=overlayShareUrl(target.value)};const del=bar.querySelector('#deleteStandaloneWidget'),syncDelete=()=>{const w=state.widgets.find(x=>x.id===target.value);del.hidden=!VyraWidgets.isStandalone(w)};update();syncDelete();target.onchange=()=>{update();syncDelete()};del.onclick=async()=>{const id=target.value;if(!id)return;const outcome=await window.VyraStandalone.deleteStandalone(id);if(outcome.deleted){toast('Widgeten och dess länk är borttagna');render()}else if(outcome.reason==='conflict')toast('Ladda om och försök igen');else if(outcome.reason==='failed')toast('Widgeten kunde inte tas bort. Försök igen.')};let copy=async platform=>{let url=overlayShareUrl(target.value);if(!new URL(url).searchParams.has('access')){document.querySelector('.oa-open')?.click();toast('Skapa en säker länk först');return}try{await navigator.clipboard.writeText(url);toast((target.value?'Widgetlänken':'Overlaylänken')+' kopierad för '+platform)}catch{input.select();document.execCommand('copy');toast('Länken kopierad för '+platform)}};// Tokenhanteraren oppnades tidigare BARA av .oa-open, som overlay-access.js skapar med
// button.hidden=true. Enda vagen in var alltsa att trycka Kopiera utan token och fa hanteraren
// oppnad at sig av en fallback. Foljden: man ser aldrig listan over sina lankar, och darmed
// aldrig att den befintliga token racker for alltid — sa man tror att en ny lank maste skapas
// vid varje andring. Token ar bunden till OVERLAYN, inte till layouten.
const manage=bar.querySelector('#manageObsLinks'),harToken=()=>{try{return new URL(overlayShareUrl()).searchParams.has('access')}catch{return false}};
/* KALLANS MATT. Overlayn SKALAR SIG SJALV till kallan och centreras — fitOverlayCanvas() langre
   ner i den har filen raknar `Math.min(innerWidth/432, innerHeight/768)` och lagger resultatet som
   transform pa duken. Kallan ska darfor sattas till SANDNINGENS matt, inte till layoutens
   designpixlar, sa att overlayn renderas i full upplosning i stallet for att skalas upp av OBS.

   UPPMATT 2026-09-22 i pinnad Chromium mot studio.html?overlay=1, .canvas.getBoundingClientRect():
     kalla 1080x1920  ->  0,0  1080x1920  transform scale(2.5)  ->  tacker 100 % x 100 %
     kalla  432x768   ->  0,0   432x768   transform scale(1)    ->  tacker 100 % x 100 %
   Bada fyller alltsa kallan. Skillnaden ar att 432x768 ritar overlayn i en fjardedels upplosning
   som TikTok och OBS sedan skalar upp — en mjukare bild utan anledning.

   TEXTEN STOD FEL FRAM TILL 2026-09-22: den bad om exakt 432x768 och pastod att en 1080x1920-kalla
   la widgetarna i ovre vanstra hornet och bara tackte en dryg tredjedel at bada hallen. (Den gamla
   siffran citeras inte ordagrant: en vakt i tests/sync-visibility.test.js forbjuder den i den har
   filen, och ett citat hade fallt provet pa sin egen dokumentation.) Det var sant INNAN passformen
   lagades 2026-09-20 (se layout-safe.js, som ropar pa VyraOverlayFit efter varje renderSafeLayout)
   — och Overlay-kontrollen i overlay-diagnostics.js har hela tiden sagt 1080x1920 i sin
   portrait-preset. De tva sa alltsa emot varandra i appen. Nu sager de samma sak.

   PROPORTIONEN ar det som faktiskt maste stamma: `min()` betyder att en kalla med fel ratio ger
   tomma kanter i stallet for beskuren bild. Talen lases ur VALT format och hardkodas inte. */
const OVERLAY_FORMAT={mobile:[1080,1920],widescreen:[1920,1080]};
const visaMatt=()=>{const m=bar.querySelector('#overlayLinkMatt');if(!m)return;
  const [bredd,hojd]=OVERLAY_FORMAT[state.layoutFormat]||OVERLAY_FORMAT.mobile;
  m.textContent=`Källa: ${bredd} × ${hojd}`;
  m.title=`Sätt webbläsarkällans bredd och höjd till ${bredd} × ${hojd} i OBS eller TikTok LIVE `
    +`Studio. Overlayn skalar sig själv till källan och centreras, så det viktiga är `
    +`PROPORTIONEN — en källa med fel förhållande ger tomma kanter. Mindre mått fungerar men `
    +`ritar overlayn i lägre upplösning, som sedan skalas upp.`};
visaMatt();
/* Formatknapparna byter layoutens matt, sa texten maste folja med. Lyssnaren sitter pa dokumentet
   for att knapparna ritas om vid varje render — en direktbindning hade tappats vid nasta varv. */
/* EN bestaende lyssnare, inte en per render. Bindaren kor vid varje render, och vakten ovan letar efter en nod som render() just har ersatt -- sa den slapper igenom varje gang. Forr lades tre lyssnare pa window/document till har och togs aldrig bort (uppmatt: 25 renderingar gav 75 lyssnare plus 25 frankopplade rader som closurerna holl kvar). Nu vidarebefordrar en enda bestaende lyssnare till den AKTUELLA raden, och radens egna lyssnare dor med noden. */if(!window.__vyraObsLankKopplad){window.__vyraObsLankKopplad=true;const sag=namn=>document.querySelector('.overlay-link-bar')?.dispatchEvent(new CustomEvent(namn));document.addEventListener('click',e=>{if(e.target.closest('[data-format]'))setTimeout(()=>sag('vyra-obs-matt'),0)});addEventListener('vyra-overlay-access-created',()=>sag('vyra-obs-token'))}bar.addEventListener('vyra-obs-matt',visaMatt);
/* David 2026-12-27: utan nyckel gar adressen inte att anvanda (Kopiera sager ocksa nej), sa den visas forst nar
   den sakra lanken finns. Inline !important: studio.css visar faltet med !important i flera lagen. */
const syncManage=()=>{const finns=harToken();[input,bar.querySelector('#copyOverlayLink')].forEach(e=>{if(!e)return;if(finns)e.style.removeProperty('display');else e.style.setProperty('display','none','important')});manage.textContent=finns?'Säkra länkar':'Skapa säker länk';manage.dataset.first=finns?'':'1';manage.title=finns?'Visa, spärra eller skapa nya OBS-länkar. Din befintliga länk fortsätter gälla — du behöver aldrig byta den för att du ändrat layouten.':'Skapa den säkra länken du klistrar in i OBS. Den skapas en gång och gäller tills du spärrar den.'};
syncManage();bar.addEventListener('vyra-obs-token',syncManage);
manage.onclick=()=>document.querySelector('.oa-open')?.click();
bar.querySelector('#copyOverlayLink').onclick=()=>copy('OBS och TikTok LIVE Studio');bar.addEventListener('vyra-obs-token',update)};
const layoutOnlyOverlayBarBind=bind;bind=function(){layoutOnlyOverlayBarBind();if(view!=='editor')document.querySelector('.overlay-link-bar')?.remove()};
// Top Gift and Top Streak are the two widgets that flip from the gift picture to the profile
// picture, and both are thrown away and rebuilt by render() on every gift — gift-event-images.js
// updates their state and repaints. Arming the fresh node naively restarts the animation, and
// neither flip rotates at all through the first stretch of its turn:
//
//   .vyra-topgift.play .vyra-flip    vyraFlipSmooth  10s                 rotateY(0) to 43%  = 4.3s
//   .vyra-streak.hit   .streak-flip  streakFlipLoop  var(--speed,3.8s)   rotateY(0) to 38%  = 1.44s
//
// On a live stream gifts arrive far closer together than that, so a restart per gift pinned the
// widget to the gift face for the whole broadcast.
//
// BOTH LOOPS ARE INFINITE, and that is what makes resume() below never hand back to start() once a
// flip has begun: the `!state.loopMs` branch requires a finite animation. A flip therefore owns its
// widget for the whole broadcast, and a rebuilt node picks the turn up at the same offset through a
// negative animation-delay. Shared by autoStartAllFlips below, live-leaderboard.js's updateTopGift
// and gift-event-images.js's arma(), so there is a single copy of the timing logic.
//
// SIFFRORNA STOD FEL FRAM TILL 2026-09-22, och texten citeras med flit INTE ordagrant har: en vakt
// nedan forbjuder de gamla talen i den har filen, och ett citat hade fallt den pa sin egen
// dokumentation. I korthet sa den ett gemensamt procenttal for bada flipparna, raknade om det till
// drygt en och en halv sekund av ett varv pa dryga fyra, och namngav en keyframe utan Loop-suffix.
// Varvet hade sedan dess bytts till 10 s och keyframen dopts om, utan att kommentaren foljde med —
// och de tva procenttalen ar dessutom OLIKA, 43 mot 38. Slutsatsen holl hela tiden, talen inte.
// Vaktat av tests/flipp-kommentaren-mot-cssen.test.js, som laser bada talen ur studio.css och
// kraver att de star har.
//
// DEFAULT_MS ar kvar fran samma tid. Den anvands BARA nar durationOf() inte kan mata nagonting —
// alltsa nar getComputedStyle saknas, i praktiken bara i jsdom — och nar en riktig webblasare ritar
// widgeten matts langden i stallet.
const VyraFlip=window.VyraFlip=(function(){
  const running={};                                             // widget id -> {startedAt,durationMs}
  // Only the parts a flip actually animates. Keeping the list explicit is what stops the offset from
  // reaching decorative loops elsewhere in the widget, or any widget that does not flip at all.
  const PARTS='.vyra-flip,.streak-flip,.vyra-gift-face,.vyra-profile-face,.streak-gift-face,.streak-profile-face';
  const DEFAULT_MS={play:4200,hit:3800};
  const trigger=el=>el.classList.contains('vyra-streak')?'hit':'play';
  const parts=el=>[el,...el.querySelectorAll(PARTS)];
  // Every animation on one node, as {ms, evig}. Read once and reused by all three measurements
  // below, so "how long" and "does it ever end" can never disagree about the same node.
  function rader(node){
    if(typeof getComputedStyle!=='function')return[];
    const style=getComputedStyle(node);
    if(!style||!style.animationName||style.animationName==='none')return[];
    const counts=String(style.animationIterationCount||'1').split(',');
    return String(style.animationDuration).split(',').map((value,i)=>{
      const ms=parseFloat(value)*(/ms\s*$/.test(value.trim())?1:1000);
      return{ms:Number.isFinite(ms)?ms:0,evig:(counts[i]||counts[0]||'1').trim()==='infinite'};
    });
  }
  // Hur lång en varvcykel är på just den här noden, 0 om ingenting loopar där.
  function loopMsOf(node){let m=0;rader(node).forEach(r=>{if(r.evig)m=Math.max(m,r.ms)});return m}
  // FÖRLOPPET RÄKNAS OM MODULO CYKELN — men bara på de noder som faktiskt loopar.
  //
  // Top Gift snurrar för alltid, så 23 s in i sändningen ska rotationen ligga 3 s in i sitt varv.
  // Widgetens egen 3,6 s-entré och profilbildens engångsglöd ska däremot ligga 23 s in, alltså vara
  // färdiga. Lades loopens fas på dem skulle entrén spelas upp igen vid varje varv, mitt i sändningen.
  function offset(el,ms){parts(el).forEach(node=>{
    const loop=loopMsOf(node),d=loop?ms%loop:ms;
    node.style.animationDelay=d?-Math.round(d)+'ms':'';
  })}
  // Themes and frames change the length (.streak-ice drops the wrapper animation and runs the two
  // faces for var(--speed) instead), so measure the widget in front of us rather than hardcoding one
  // number per type. Must run with the trigger class already applied. Eviga animationer räknas inte
  // in i längden — de har ingen — utan fångas av loopOf nedan.
  function durationOf(el){
    let longest=0;
    parts(el).forEach(node=>rader(node).forEach(r=>{if(!r.evig)longest=Math.max(longest,r.ms)}));
    return longest;
  }
  function loopOf(el){let m=0;parts(el).forEach(node=>{m=Math.max(m,loopMsOf(node))});return m}
  return {
    // Picks a running flip up where it is. false means nothing is in flight and the caller may
    // start a new one — that is the only path that ever rewinds the animation.
    resume(el){
      const state=running[el.dataset.id];
      if(!state){offset(el,0);return false}
      const gone=Date.now()-state.startedAt;
      // En evig flipp är ALDRIG klar. Returnerades false här skulle armFlip anropa start(), och
      // start() spolar tillbaka rotationen — ett synligt hack mitt i en vändning, vid varje gåva.
      if(!state.loopMs&&gone>=state.durationMs){offset(el,0);return false}
      // Klassen FÖRST, förloppet sedan. offset() frågar getComputedStyle vad noden animerar, och en
      // nyss ombyggd nod utan triggerklassen animerar ingenting — då hittas ingen cykel att räkna
      // modulo mot, och loopen får hela sändningens gångtid som fas i stället för sin plats i varvet.
      // Ingen reflow tvingas fram mellan raderna, så animationen kan inte hinna starta om.
      el.classList.add(trigger(el));
      offset(el,gone);
      return true;
    },
    start(el){
      const cls=trigger(el);
      offset(el,0);
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      running[el.dataset.id]={startedAt:Date.now(),durationMs:durationOf(el)||DEFAULT_MS[cls],loopMs:loopOf(el)};
    },
    // Nytt rekord ska synas även när flippen aldrig tar slut. Egen klass, egen engångsanimation, och
    // ingen omstart av loopen. Pulsens eget förlopp nollställs — offset() har lagt sändningens hela
    // gångtid på gåvosidan, och en 2,1 s-puls som är 23 s "gammal" syns inte alls.
    mark(el){
      el.querySelectorAll('.vyra-gift-face,.streak-gift-face').forEach(n=>{n.style.animationDelay=''});
      el.classList.remove('record');
      void el.offsetWidth;
      el.classList.add('record');
    }
  };
})();
function autoStartAllFlips(root=document){root.querySelectorAll('.vyra-topgift:not([data-auto-flip]),.vyra-streak:not([data-auto-flip])').forEach(el=>{el.dataset.autoFlip='1';if(VyraFlip.resume(el))return;requestAnimationFrame(()=>requestAnimationFrame(()=>VyraFlip.start(el)))})}
new MutationObserver(()=>autoStartAllFlips()).observe(document.body,{childList:true,subtree:true});autoStartAllFlips();
/* RANKINGENS TALFORMAT (slutgranskning N-AB-007, 2026-10-20): svenska heltal med hårt tusentalsmellanslag
   ("98 700"), från en miljon "1,2 mn". Förut "98.7K" med engelsk förkortning och decimalpunkt. Samma form i
   demon, i livevärdena (visaRankingSteg här, live-leaderboard.js formatNum) och i testets exempel (vyra-ranking-panel.js). */
function vyraRankingTal(n){n=Math.max(0,Math.round(+n||0));if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,'').replace('.',',')+'\u00a0mn';return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0')}
const topLikePeople=[['Alex','98\u00a0700'],['Mia','82\u00a0400'],['Leo','71\u00a0200'],['Sara','64\u00a0800'],['Zoe','58\u00a0100'],['Emma','49\u00a0500'],['Noah','42\u00a0300'],['Sofia','36\u00a0900'],['Liam','31\u00a0400'],['Ella','27\u00a0800']];
function topLikeTextEffectStyle(w){let shadow=w.textShadowBlur||w.textShadowX||w.textShadowY?`${w.textShadowX||0}px ${w.textShadowY||0}px ${w.textShadowBlur||0}px ${w.textShadowColor||'#000000'}`:'none',outline=w.textOutlineWidth?`${w.textOutlineWidth}px ${w.textOutlineColor||'#000000'}`:'0 transparent';return `--row-shadow:${shadow};--row-outline:${outline}`}
function vyraTopLike(w){let count=Math.max(1,Math.min(10,w.likeCount||5)),avatar=vyraReservbild(w.profileImage)||'assets/images/test-profile.svg';return `<div class="widget vyra-toplike like-${w.likeTheme||'clean'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||300}px;--like:${w.accent||'#ff4da6'};zoom:${w.widgetScale||1};font-family:${w.customFontFamily||w.fontFamily||'Inter'};${topLikeTextEffectStyle(w)}"><h3 style="display:${w.showTitle===false?'none':'block'};transform:translate(${w.titleOffsetX||0}px,${w.titleOffsetY||0}px)">${w.templateTitle||'FLEST HJÄRTAN'}</h3><div class="toplike-list">${topLikePeople.slice(0,count).map((p,i)=>`<div class="toplike-row rank-${i+1}"><b>${i+1}</b><img style="display:${w.showProfile===false?'none':'block'}" src="${avatar}"><span style="display:${w.showDataName===false?'none':'flex'};transform:translate(${w.nameOffsetX||0}px,${w.nameOffsetY||0}px)"><strong>${p[0]}</strong><small>@${p[0].toLowerCase()}</small></span><em style="display:${w.showDataValue===false?'none':'block'};transform:translate(${w.valueOffsetX||0}px,${w.valueOffsetY||0}px)">♥ ${p[1]}</em></div>`).join('')}</div>${selected===w.id?'<span class="resize-handle" title="Skala hela listan">↘</span>':''}</div>`}
const topLikeWh=wh;wh=function(w){return w.type==='templateTopLike'?vyraTopLike(w):topLikeWh(w)};
const topLikeProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateTopLike')return topLikeProps();return `<h3>FLEST HJÄRTAN DESIGNER</h3><div class="template-badge">DESIGN 1 · CLEAN VÄNSTER</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value="${w.value||''}"></div><div class="property-group"><h4>CLEAN · VÄNSTER</h4><label class="range-label">Antal profiler <b>${w.likeCount||5}</b><input id="likeCount" type="range" min="1" max="10" value="${w.likeCount||5}"></label><label>Rubrik<input id="likeTitle" value="${w.templateTitle||'FLEST HJÄRTAN'}"></label><div class="switch-row two"><label><input id="likeShowAvatar" type="checkbox" ${w.showProfile===false?'':'checked'}> Bilder</label><label><input id="likeShowName" type="checkbox" ${w.showDataName===false?'':'checked'}> Namn</label><label><input id="likeShowValue" type="checkbox" ${w.showDataValue===false?'':'checked'}> Hjärtan</label><label><input id="likeShowTitle" type="checkbox" ${w.showTitle===false?'':'checked'}> Rubrik</label></div></div><div class="property-group"><h4>DESIGN</h4><label>Position<select id="likeTheme"><option value="clean">Vänster</option><option value="center">Mitten</option><option value="right">Höger</option></select></label><label>Accent<input id="likeAccent" type="color" value="${w.accent||'#ff4da6'}"></label></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||220}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const topLikeBind=bind;bind=function(){topLikeBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateTopLike')return;let f=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};f('#likeCount','likeCount',true);f('#likeTitle','templateTitle');f('#likeTheme','likeTheme');f('#likeAccent','accent');{const lt=document.querySelector('#likeTheme');if(lt)lt.value=w.likeTheme||'clean'}[['#likeShowAvatar','showProfile'],['#likeShowName','showDataName'],['#likeShowValue','showDataValue'],['#likeShowTitle','showTitle']].forEach(([id,key])=>document.querySelector(id).onchange=e=>{w[key]=e.target.checked;save();render()})};
const topLikeCatalogBind=bind;bind=function(){topLikeCatalogBind();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-toplike-template]'))return;let section=document.createElement('section');section.dataset.toplikeTemplate='1';section.className='toplike-template-section';let tlStyles=[['clean','Stil 1 · Lista'],['center','Stil 2 · Tre i mitten'],['podium','Stil 3 · Podium'],['neon','Stil 4 · Neon']];section.innerHTML='<h4>FLEST HJÄRTAN · VARJE DESIGN SEPARAT</h4>'+tlStyles.map(([t,label],i)=>`<button data-top-like-theme="${t}"><i>${i+1}</i><span><b>${label}</b><small>1–10 profiler · transparent</small></span></button>`).join('');catalog.prepend(section);section.querySelectorAll('button').forEach(b=>{const theme=b.dataset.topLikeTheme,label=tlStyles.find(s=>s[0]===theme)[1],catalogKey='catalog:toplike:'+theme;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateTopLike');state.widgets.push(created);selected=id;save();render();toast(label+' skapad')}})};
const topLikeFrameWh=wh;wh=function(w){let html=topLikeFrameWh(w);if(w.type==='templateTopLike')html=html.replaceAll('<img style=','<img class="profile-frame frame-none" style=');return html}; // frame-none ar konstant: professionalFrameResetWh pa naste rad tvingar profileFrame='none' for Flest hjärtan innan den har nas. Klassen behalls som krok for regexen nedan.
const professionalFrameResetWh=wh;wh=function(w){return professionalFrameResetWh(['templateTopGift','templateTopStreak','templateTopLike'].includes(w.type)?{...w,profileFrame:'none'}:w)};

// Production PNG profile frames for Top Likes.
// --frame-fit is the frame's transparent opening as a fraction of its own width (measured per asset
// in toplike-studio.js). CSS scales the art by 1/fit so the ring lands OUTSIDE the photo instead of
// on top of it. Read through window at render time, not at load time — toplike-studio.js loads after
// this file.
const proTopLikeFrameWh=wh;wh=function(w){let html=proTopLikeFrameWh(w);if(w.type==='templateTopLike'&&w.profileFrame&&w.profileFrame!=='none'){let frame=w.profileFrame;const g=(window.vyraFrameGeom?window.vyraFrameGeom(frame):{fit:0.62,dx:0,dy:0});html=html.replace(/<img class="profile-frame frame-none"([^>]*)>/g,`<img class="profile-frame frame-none"$1><img class="pro-frame-art tl-frame-art" src="assets/images/profile-frames/${(window.VYRA_FRAME_FILES||{})[frame]||frame+'.png'}" alt="" style="--frame-fit:${g.fit};--frame-dx:${g.dx};--frame-dy:${g.dy}">`);/* Ramens accent pa roten: rangbrickan (alla layouter) och podiets varde tar den — Davids onskan 2026-09-08. */const acc=window.vyraFrameAccent?window.vyraFrameAccent(frame):null;if(acc){html=html.replace('class="widget vyra-toplike ','class="widget vyra-toplike har-ram ').replace('style="',`style="--ram-accent:${acc};`)}}return html};
/* Ramkonsten i Top Like ar ett SYSKON till fotot, inte ett omslag runt det (2026-09-08, kravet: fotot far
   inte andra matt nar ramen laggs pa). Omslaget .pro-avatar-frame tande ett fyrtiotal !important-regler i
   studio.css/toplike-studio.css som byggde om hela raden — uppmatt i like-clean: raden 68→54 px, fotot
   58→25 px. Med ett syskon matchar raden exakt samma regler som utan ram, sa fotot star kvar. Priset ar att
   CSS inte kan placera ett syskon ovanpa ett foto vars lage varierar per layout — darfor MATS fotot efter
   varje render och konsten laggs dar, i procent av raden sa att zoom/skala/transform tar ut varandra.
   ResizeObservern tacker breddragning mellan tva render-pass. Fotot dolt (showProfile=false) → ingen ram. */
function vyraPlaceraTopLikeRamar(omobservera){
  const arter=[...document.querySelectorAll('img.tl-frame-art')];if(!arter.length)return;
  const P=vyraPlaceraTopLikeRamar;if(!P.obs&&'ResizeObserver' in window)P.obs=new ResizeObserver(()=>P(false));if(omobservera&&P.obs)P.obs.disconnect();
  const px=el=>el.getBoundingClientRect(),marg=(rad,sida)=>parseFloat(rad.style.getPropertyValue('margin-'+sida))||0,
        satt=(rad,sida,v)=>rad.style.setProperty('margin-'+sida,v.toFixed(2)+'px','important');
  /* Steg 0: rangbricka, namn och varde ur vagen for konsten. Davids skarmbild 2026-09-08: brickan satt
     20 px in pa vanstra vingen och namnet 28 px in pa den hogra, i alla atta listlayouter; i like-center
     lag namnet under fotot mitt i ramens nedre del. Konstens ruta FORUTSES ur fotot — bredd foto/fit,
     mitt = fotomitt − dx/dy·bredd — innan konsten placeras, for placeringen raknas i procent av raden
     och raden kan vaxa av knuffen. Varje element som skar rutan knuffas bort fran fotot langs den axel
     det redan ligger pa. Knuffen ar CSS-egenskapen `translate` — inte margin: en marginal pa ett
     centrerat rutnatselement flyttar det bara HALVA vagen (uppmatt like-right: brickan 11 av 22 px),
     pa ett absolut placerat inte alls, och `transform` bar redan namnets/vardets egna offset fran
     state. translate flyttar exakt, oavsett justering, position och transform. SATT idempotent: forra
     passets knuff tas bort fore matningen, sa passet kan koras hur manga ganger som helst. */
  const LUFT=6;
  /* Bagsteg (like-center): scenen skalas efter ramen. Platserna ligger pa fasta procent av scenen
     (9/28/50/72/91, --px i toplike-studio.css), sa det enda som kan ge ramarna plats ar scenens bredd:
     tva grannramar far overlappa hogst 20 % av sin medelbredd (referensbilden: kanterna nuddar), aldrig
     mer. Uppmatt fore: amethyst-oracle (fit 0,48) i 340 px gav ettan 66 px in i tvaan och ettans namn
     mellan tvaans och treans ramar. Bredden raknas ur fotona och fit — FORE konsten placeras, for
     placeringen raknas i procent av raden. Widgeten vaxer symmetriskt (negativ vanstermarginal) sa att
     mitten star kvar, och bara nar en ram kraver det: utan ram ar scenen 340 px som forut. Widgetens
     egna inline-matt (w.width fran state) sparas och aterstalls fore varje matning — idempotent. */
  const bagar=[...new Set(arter.map(a=>a.parentElement).filter(r=>getComputedStyle(r).position==='absolute').map(r=>r.closest('.widget')).filter(Boolean))];
  bagar.forEach(wg=>{
    if(wg.dataset.tlBage){const s=JSON.parse(wg.dataset.tlBage);for(const q in s)s[q]?wg.style.setProperty(q,s[q]):wg.style.removeProperty(q);delete wg.dataset.tlBage}
    const lista=wg.querySelector('.toplike-list');if(!lista)return;if(lista.dataset.tlBage){lista.style.removeProperty('height');delete lista.dataset.tlBage}
    const rader=[...lista.querySelectorAll('.toplike-row')].filter(r=>{const c=getComputedStyle(r);return c.display!=='none'&&c.position==='absolute'});
    const aw=rader.map(r=>{const art=r.querySelector('img.tl-frame-art'),foto=art&&art.previousElementSibling;if(!foto)return 0;const fit=parseFloat(art.style.getPropertyValue('--frame-fit'))||.62;return px(foto).width/fit});
    const pos=rader.map(r=>parseFloat(getComputedStyle(r).getPropertyValue('--px'))/100);
    let behovL=0;for(let i=0;i<rader.length;i++)for(let j=0;j<i;j++){const d=Math.abs(pos[i]-pos[j]);if(!(d>0)||!aw[i]||!aw[j])continue;behovL=Math.max(behovL,((aw[i]+aw[j])/2*.8)/d)}
    const wb=px(wg),lb=px(lista),k=wb.width/(wg.offsetWidth||1);if(!(behovL>lb.width+.5))return;
    /* DUKENS GRANS. Duken ar 432x768 designpixlar for Mobil (layout-format.js FORMATS, studio.css
       .canvas) och skalas som en HELHET till kallan — en scen som vaxer forbi duken klipps darfor i
       OBS oavsett hur stor kallan ar, for klippningen sker i designpixlar fore skalningen.
       (OVERLAY_FORMAT langre upp ar nagot annat: kallans REKOMMENDERADE matt, 1080x1920.) Uppmatt i riktig OBS 32.2.1 2026-09-08:
       amethyst-oracle gav 512 px pa en 432 px bred duk, fyran och femman utanfor bild. Vaxten begransas
       darfor till dukens bredd med 4 px luft, och widgeten skjuts sa att den ryms; ramarna far da
       overlappa mer an 20 % — hellre det an utanfor scenen. */
    /* SYMMETRISKT, aldrig skjutet: vaxten begransas av det MINSTA utrymmet at nagon sida (4 px luft), sa att
       mitten — och darmed fotona — star kvar exakt dar de stod. Att skjuta widgeten for att fa plats hade
       flyttat fotot 154 px i sidled (kontraktet i ram-ror-inte-bildmatt: ramen ror inte fotot). */
    const duk=wg.closest('.canvas'),db=duk?px(duk):null;let vaxt=behovL-lb.width;
    if(db)vaxt=Math.min(vaxt,2*Math.max(0,Math.min(wb.left-db.left-4,db.right-4-wb.right)));
    if(vaxt<.5)return;
    wg.dataset.tlBage=JSON.stringify({width:wg.style.getPropertyValue('width'),'max-width':wg.style.getPropertyValue('max-width'),'min-width':wg.style.getPropertyValue('min-width'),'margin-left':wg.style.getPropertyValue('margin-left')});
    wg.style.setProperty('width',((wb.width+vaxt)/k).toFixed(2)+'px','important');wg.style.setProperty('max-width','none','important');wg.style.setProperty('min-width','0','important');
    wg.style.setProperty('margin-left',(-vaxt/2/k).toFixed(2)+'px','important')});
  arter.forEach(art=>{const foto=art.previousElementSibling,rad=art.parentElement;if(!foto||!rad)return;
    for(const el of rad.children)if(el.dataset.tlKnuff){el.style.removeProperty(el.dataset.tlKnuff);delete el.dataset.tlKnuff}
    const f=px(foto),k=px(rad).width/(rad.offsetWidth||1);if(!f.width)return;
    const g=n=>parseFloat(art.style.getPropertyValue(n))||0,fit=g('--frame-fit')||.62,aw=f.width/fit,
          cx=f.left+f.width/2-g('--frame-dx')*aw,cy=f.top+f.height/2-g('--frame-dy')*aw,A={left:cx-aw/2,right:cx+aw/2,top:cy-aw/2,bottom:cy+aw/2};
    /* Alltid translate, aven lodratt (like-center: namnet under fotot). En marginal hade fatt raden att
       vaxa, och i like-center ar fotot bottenjusterat i raden — det flyttade 36 px nar raden vaxte 49
       (kontraktet i ram-ror-inte-bildmatt). Det knuffade raknas i stallet in i radens FOTAVTRYCK i
       steg 2–3, sa att grannraderna halls undan lika mycket som for konsten.
       Alla element at samma hall knuffas LIKA langt (gruppens storsta behov): namn och varde under fotot
       hade annars fatt var sin knuff till samma kant och ritats ovanpa varandra (uppmatt like-center). */
    /* ALLA element at ett hall ingar i gruppen, aven de som inte skar konsten: med en tunn ram skar
       namnet ringens nederkant men inte vardet under, och ett knuffat namn landade da ovanpa vardet
       (uppmatt ice-crystal i bagpodiet). Behovet ar 0 for det som gar fritt; gruppens storsta galler. */
    const behov=[];
    const bage=getComputedStyle(rad).position==='absolute';  // bagpodiet (like-center): brickan sitter pa ramen som medaljen i referensen
    for(const el of rad.children){if(el===art||el===foto||(bage&&el.tagName==='B'))continue;const r=px(el);if(!r.width||!r.height)continue;
      const skar=r.left<A.right&&r.right>A.left&&r.top<A.bottom&&r.bottom>A.top;
      const ex=(r.left+r.width/2-(f.left+f.width/2))/f.width,ey=(r.top+r.height/2-(f.top+f.height/2))/f.height;
      if(Math.abs(ex)>=Math.abs(ey))behov.push({el,rikt:ex>=0?'x+':'x-',v:!skar?0:ex>=0?A.right+LUFT-r.left:r.right-(A.left-LUFT)});
      else behov.push({el,rikt:ey>=0?'y+':'y-',v:!skar?0:ey>=0?A.bottom+LUFT-r.top:r.bottom-(A.top-LUFT)})}
    const mest={};behov.forEach(b=>{mest[b.rikt]=Math.max(mest[b.rikt]||0,b.v)});
    /* Hela CSS-px: en text flyttad 30,01 px ligger mellan pixelraderna och rastreras mjuk. */
    behov.forEach(({el,rikt})=>{const v=mest[rikt];if(v<=.5)return;const t=Math.ceil(v/k)+'px';
      el.style.setProperty('translate',rikt==='x+'?`${t} 0px`:rikt==='x-'?`-${t} 0px`:rikt==='y+'?`0px ${t}`:`0px -${t}`,'important');el.dataset.tlKnuff='translate'})});
  /* Radens fotavtryck: konsten plus det som knuffats ut ur den (steg 0). Steg 2 och 3 mater mot det, inte
     bara mot konsten, sa att en text som knuffats under ramen far plats mellan raderna. */
  const fot=art=>{let a=px(art);for(const el of art.parentElement.children){if(!el.dataset.tlKnuff)continue;const r=px(el);if(!r.width)continue;
    a={left:Math.min(a.left,r.left),right:Math.max(a.right,r.right),top:Math.min(a.top,r.top),bottom:Math.max(a.bottom,r.bottom)}}return a};
  /* Ingen vaxning av widgeten: kontraktet fran #384 (ram-ror-inte-bildmatt) ar att ramen inte andrar
     widgetens bredd — provet foll pa 242 mot 220 nar rutan fick vaxa. Bricka och text far darfor hanga
     utanfor rutan at sidorna, som konsten redan gor (28/34 px), men aldrig ovanpa konsten. */
  // Steg 1: lagg konsten pa fotot, i procent av raden sa att zoom/skala/transform tar ut varandra.
  arter.forEach(art=>{const foto=art.previousElementSibling,rad=art.parentElement;if(!foto||!rad)return;const f=px(foto),r=px(rad);
    if(!f.width||!r.width||!r.height){art.style.setProperty('display','none','important');return}
    art.style.setProperty('display','block','important');const fit=parseFloat(art.style.getPropertyValue('--frame-fit'))||.62,s=(k,v)=>art.style.setProperty(k,v.toFixed(3)+'%','important');
    /* PROCENT PA ETT ABSOLUT BARN LOSES MOT RADENS PADDING-BOX, inte mot getBoundingClientRect (som tar med kanten). Nar raden fick en 1 px-kant 2026-09-20 (toplike-studio.css [class*="skin-"] .toplike-row) blev konsten 83,7 x 80,4 - bredden mot 230 px, hojden mot 42 - exakt 230/228 : 42/40. Darfor padding-boxen: clientWidth/clientHeight och kantens tjocklek som origo. *//* client*-matten ar CSS-px fore zoom, rektarna ar skarm-px efter (widgetScale ar CSS zoom, uppmatt: 1,5 gav 189,7 mot 126,7). Kantens tjocklek skalas darfor med z = skarm-px per CSS-px. */const z=rad.offsetWidth?r.width/rad.offsetWidth:1,pl=r.left+rad.clientLeft*z,pt=r.top+rad.clientTop*z,pw=r.width-(rad.offsetWidth-rad.clientWidth)*z||r.width,ph2=r.height-(rad.offsetHeight-rad.clientHeight)*z||r.height;s('left',(f.left+f.width/2-pl)/pw*100);s('top',(f.top+f.height/2-pt)/ph2*100);/* STORLEKEN I PX, INTE PROCENT: Chrome snappar kantens 1,5 skarm-px (zoom 1,5) till hela pixlar, sa padding-boxens verkliga hojd och bredd avviker olika mycket fran de beraknade - konsten blev 125,6 x 126,5. Ett px-matt pa ett absolut barn paverkas inte av kanten alls. */art.style.setProperty('width',(f.width/fit/z).toFixed(3)+'px','important');art.style.setProperty('height',(f.width/fit/z).toFixed(3)+'px','important');
    /* Konstens MITT och matt som variabler pa raden (i % av raden, med dx/dy-forskjutningen inraknad) —
       gloden bakom portrattet (toplike-studio.css, .har-ram ...::after) foljer dem; --tl-i ger var plats
       sin egen fas i andningen sa att fem ramar inte pulserar i takt. */
    {const g=n=>parseFloat(art.style.getPropertyValue(n))||0,lp=(f.left+f.width/2-pl)/pw*100,tp=(f.top+f.height/2-pt)/ph2*100,wp=f.width/fit/pw*100,hp=f.width/fit/ph2*100;
      rad.style.setProperty('--tl-cx',(lp-g('--frame-dx')*wp).toFixed(3)+'%');rad.style.setProperty('--tl-cy',(tp-g('--frame-dy')*hp).toFixed(3)+'%');
      rad.style.setProperty('--tl-w',wp.toFixed(3)+'%');rad.style.setProperty('--tl-h',hp.toFixed(3)+'%');rad.style.setProperty('--tl-i',String(arter.indexOf(art)))}
    /* Rangbricka, namn, varde och krona lyfts OVER konsten sa att ornament aldrig tacker dem. Bara
       static-element far position:relative — like-centers bricka ar absolut placerad och skulle
       annars hamna mitt pa fotot (uppmatt nar regeln lag som !important i CSS). */
    for(const el of rad.children){if(el===art||el===foto)continue;if(getComputedStyle(el).position==='static')el.style.setProperty('position','relative','important');el.style.setProperty('z-index','9','important')}
    if(omobservera&&P.obs)P.obs.observe(rad)});
  /* Bagsteg, hojden: scenen slutar dar det lagsta fotavtrycket slutar (konst eller knuffad text), sa att
     fyran och femman med namn och varde inte hamnar under widgetens ruta. Bara uppat fran CSS-hojden. */
  bagar.forEach(wg=>{const lista=wg.querySelector('.toplike-list');if(!lista)return;const lb=px(lista),k=lb.width/(lista.offsetWidth||1);let botten=-Infinity;
    lista.querySelectorAll('.toplike-row').forEach(rad=>{if(getComputedStyle(rad).display==='none')return;const art=rad.querySelector('img.tl-frame-art');const f=art&&art.style.display!=='none'?fot(art):px(rad);botten=Math.max(botten,f.bottom);
      for(const el of rad.children){if(el===art)continue;const r=px(el);if(r.width)botten=Math.max(botten,r.bottom)}});
    if(botten>lb.bottom+.5){lista.style.setProperty('height',((botten-lb.top)/k+4).toFixed(2)+'px','important');lista.dataset.tlBage='1'}});
  /* Steg 2: ramen ska rymmas i radens MARGINALBOX. Raden far marginal upptill/nedtill precis sa mycket
     som konsten sticker ut; grannraderna knuffas undan och fotot star kvar dar det stod i sin rad.
     (min-height dog har: i like-center ligger fotot mot radens nederkant, sa en hogre rad flyttade fotot
     lika mycket som den vaxte och ramen stack ut lika mycket som forut.) k = skarm-px per CSS-px. */
  /* SATT, inte adderad. Konstens lage i raden beror inte pa radens marginal, sa varje pass mater samma
     utstick — adderat vaxte marginalen med ett helt utstick per pass, och passet kors minst tva ganger
     per render (render() + observerns forsta anrop vid observe()). Uppmatt 2026-09-08, like-clean +
     amethyst-oracle: utstick 40,8/11,0 px men marginal 81,5/21,9, radavstand 177,5 px i stallet for
     125,7, och +52 px for varje pass till. Utan utstick tas var egen marginal bort, sa att en
     stilmallsmarginal inte skrivs over med 0. Steg 3 laggs ovanpa i samma pass och blir darmed ocksa
     idempotent: knuffen raknas om fran utsticket varje gang, inte fran forra passets summa. */
  arter.forEach(art=>{const rad=art.parentElement;if(!rad||art.style.display==='none')return;
    /* Bagpodiet: raderna ar absolut placerade i en scen — en marginal hade flyttat raden i stallet for grannen, och grannarna star fast anda. */
    if(getComputedStyle(rad).position==='absolute'){rad.style.removeProperty('margin-top');rad.style.removeProperty('margin-bottom');return}
    const a=fot(art),r=px(rad),k=r.width/(rad.offsetWidth||1);
    if(a.top<r.top-.5)satt(rad,'top',(r.top-a.top)/k);else rad.style.removeProperty('margin-top');
    if(a.bottom>r.bottom+.5)satt(rad,'bottom',(a.bottom-r.bottom)/k);else rad.style.removeProperty('margin-bottom')});
  /* Steg 3: rader som overlappar varandra med flit (like-center: plats 1 ligger diagonalt over 2 och 3)
     far anda inte ramar som gar in i varandra. Kolliderar konst j med en tidigare konst i, knuffas
     j:s rad ner precis sa langt att de gar fria. Matt om efter varje knuff — nasta par ser det nya laget. */
  arter.forEach((art,j)=>{const rad=art.parentElement;if(!rad||art.style.display==='none'||getComputedStyle(rad).position==='absolute')return;  // bagpodiet: ramarna far overlappa, ettan overst
    for(let i=0;i<j;i++){const b=arter[i];if(b.style.display==='none'||b.parentElement===rad)continue;const p=fot(b),a=fot(art);
      const kors=a.left<p.right&&a.right>p.left&&a.top<p.bottom&&a.bottom>p.top;if(!kors)continue;
      const k=px(rad).width/(rad.offsetWidth||1),radI=b.parentElement;
      /* Frys den tidigare radens hojd forst: ligger den i samma grid-spar strecks den annars med sparet
         nar j knuffas, dess bottenjusterade foto foljer med ner och ramarna forblir i varandra
         (uppmatt like-center: rad 1 vaxte 101→116 utan att gå fri). */
      if(!radI.style.getPropertyValue('height')){radI.style.setProperty('height',(px(radI).height/k).toFixed(2)+'px','important');
        /* ...och fast den i sparets START: listan i like-center ar align-items:end, sa nar sparet vaxer
           av knuffen gled rad 1 ner lika langt som rad 2 (uppmatt: bada +152 px, ramarna kvar i varandra). */
        radI.style.setProperty('align-self','start','important')}
      satt(rad,'top',marg(rad,'top')+(p.bottom-a.top)/k)}});
}
const tlRamRender=render;render=function(){const ut=tlRamRender.apply(this,arguments);vyraPlaceraTopLikeRamar(true);return ut};
/* Uppmatt 2026-09-08: efter render() byts widgetens DOM ut IGEN asynkront (bind-kedjan schemalagger en
   ny ritning), sa en placering direkt efter render landar pa noder som strax kastas. Observern placerar
   nar de riktiga noderna faktiskt sitter i dokumentet — samma monster som autoStartAllFlips ovan. */
new MutationObserver(muts=>{for(const m of muts)for(const n of m.addedNodes)if(n.nodeType===1&&(n.matches?.('img.tl-frame-art')||n.querySelector?.('img.tl-frame-art'))){vyraPlaceraTopLikeRamar(true);return}}).observe(document.body,{childList:true,subtree:true});
/* Ramvaljarens container. Innehallet ags av toplike-studio.js (wsFramesBind, 53 ramar) som fyller den i samma bind-pass — har byggdes forr 10 swatchar + ett dolt select som ALLTID skrevs over innan nagon hann klicka (tva generationer dott innehall, radat 2026-08-18). Vakten pekar pa containern sjalv: den gamla vakten #proTopLikeFrame dog med selectet. */
const proTopLikeFrameBind=bind;bind=function(){proTopLikeFrameBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||(w.type!=='templateTopLike'&&!rankingKinds[w.type])||document.querySelector('.properties .pro-frame-picker'))return;let picker=document.createElement('div');picker.className='pro-frame-picker';let ramGrupp=document.createElement('div');ramGrupp.className='property-group';ramGrupp.innerHTML='<h4>AVATAR-RAM</h4>';ramGrupp.append(picker);document.querySelector('.properties')?.append(ramGrupp)};

// HAR LAG EN ENGANGSMIGRERING SOM TVINGADE likeTheme='center' PA ALLA TOP LIKE. Borttagen 2026-09-15 (#433).
//   if(!localStorage.getItem('vyra-toplike-style2-enabled')){ ...forEach(w=>w.likeTheme='center') save() }
// Samma monster som ramkollektionen i toplike-studio.js (#431): mount, villkorslos save(), och en
// flagga i fel lager. INGEN AV DE FEM FAR ATERUPPSTA - ett prov vaktar monstret, inte raden.
// HAR LAG EN ENGANGSMIGRERING SOM TVINGADE likeTheme='center' OCH likeCount=3. Borttagen 2026-09-15 (#433).
//   if(!localStorage.getItem('vyra-toplike-three-only')){ ...forEach(w=>{w.likeTheme='center';w.likeCount=3}) save() }
// Kordes vid mount och skrev over kundens egna val i molnet utan en enda interaktion.

// Top Coins and Top Points reuse the complete editable ranking system.
const rankingKinds={templateTopCoins:{title:'FLEST MYNT',icon:'●',label:'Flest mynt'},templateTopPoints:{title:'FLEST POÄNG',icon:'◆',label:'Flest poäng'}};
const extraRankingWh=wh;wh=function(w){let kind=rankingKinds[w.type];if(!kind)return extraRankingWh(w);let html=extraRankingWh({...w,type:'templateTopLike',templateTitle:w.templateTitle||kind.title});return html.replace('vyra-toplike','vyra-toplike vyra-'+w.type.toLowerCase()).replaceAll('♥ ',kind.icon+' ')};
const extraRankingProps=props;props=function(){let w=liveWidget(selected),kind=w&&rankingKinds[w.type];if(!kind)return extraRankingProps();return `<h3>${kind.label.toUpperCase()}</h3><div class="template-badge">1–10 PROFILBILDER</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value="${w.value||''}"></div><div class="property-group"><h4>LISTA</h4><label class="range-label">Antal profiler <b>${w.likeCount||5}</b><input id="likeCount" type="range" min="1" max="10" value="${w.likeCount||5}"></label><label>Rubrik<input id="likeTitle" value="${w.templateTitle||kind.title}"></label><div class="switch-row two"><label><input id="likeShowAvatar" type="checkbox" ${w.showProfile===false?'':'checked'}> Bilder</label><label><input id="likeShowName" type="checkbox" ${w.showDataName===false?'':'checked'}> Namn</label><label><input id="likeShowValue" type="checkbox" ${w.showDataValue===false?'':'checked'}> Värde</label><label><input id="likeShowTitle" type="checkbox" ${w.showTitle===false?'':'checked'}> Rubrik</label></div></div><div class="property-group"><h4>DESIGN</h4><label>Stil<select id="likeTheme"><option value="clean">Stil 1 · Lista</option><option value="center">Stil 2 · Tre i mitten</option><option value="podium">Stil 3 · Podium</option><option value="neon">Stil 4 · Neon</option></select></label><label>Accent<input id="likeAccent" type="color" value="${w.accent||'#a95cff'}"></label></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||300}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const extraRankingBind=bind;bind=function(){extraRankingBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||!rankingKinds[w.type])return;let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};set('#likeCount','likeCount',true);set('#likeTitle','templateTitle');set('#likeTheme','likeTheme');set('#likeAccent','accent');let theme=document.querySelector('#likeTheme');if(theme)theme.value=w.likeTheme||'clean';[['#likeShowAvatar','showProfile'],['#likeShowName','showDataName'],['#likeShowValue','showDataValue'],['#likeShowTitle','showTitle']].forEach(([id,key])=>{let el=document.querySelector(id);if(el)el.onchange=e=>{w[key]=e.target.checked;save();render()}})};
const extraRankingCatalog=bind;bind=function(){extraRankingCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-extra-rankings]'))return;let section=document.createElement('section');section.dataset.extraRankings='1';section.className='toplike-template-section';let trStyles=[['clean','Stil 1 · Lista'],['center','Stil 2 · Tre i mitten'],['podium','Stil 3 · Podium'],['neon','Stil 4 · Neon']];section.innerHTML='<h4>VYRA TOPPLISTA · VARJE DESIGN SEPARAT</h4>'+['templateTopCoins','templateTopPoints'].map(type=>trStyles.map(([t,label])=>`<button data-ranking="${type}" data-ranking-theme="${t}"><i>${type==='templateTopCoins'?'●':'◆'}</i><span><b>${rankingKinds[type].label} · ${label}</b><small>1–10 profiler</small></span></button>`).join('')).join('');catalog.prepend(section);section.querySelectorAll('button').forEach(button=>{const type=button.dataset.ranking,theme=button.dataset.rankingTheme,kind=rankingKinds[type],catalogKey='catalog:ranking:'+type+':'+theme;button.dataset.catalogKey=catalogKey;button.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets.push(created);selected=id;save();render();toast(kind.label+' skapad')}})};
const centerThreeBind=bind;bind=function(){centerThreeBind();if(view!=='editor')return;let w=liveWidget(selected),theme=document.querySelector('#likeTheme');if(!w||!['templateTopLike','templateTopCoins','templateTopPoints'].includes(w.type)||!theme)return;theme.onchange=e=>{w.likeTheme=e.target.value;if(w.likeTheme==='center')w.likeCount=Math.max(w.likeCount||0,5);save();render();toast(w.likeTheme==='center'?'Fem profiler i bågen':'Stil uppdaterad')}};

const cycleRankingProps=props;props=function(){let html=cycleRankingProps(),w=liveWidget(selected);if(!w||!['templateTopLike','templateTopCoins','templateTopPoints'].includes(w.type))return html;let cycle=`<div class="property-group ranking-cycle-editor"><h4>CYKEL · ALLA TRE I SAMMA WIDGET</h4><div class="switch-row one"><label><input id="rankingCycle" type="checkbox" ${w.rankingCycle?'checked':''}> Automatisk cykel</label></div><span class="cycle-label">Växla mellan</span><div class="switch-row one"><label><input id="cycleLikes" type="checkbox" ${w.cycleLikes===false?'':'checked'}> Hjärtan</label><label><input id="cycleCoins" type="checkbox" ${w.cycleCoins===false?'':'checked'}> Mynt</label><label><input id="cyclePoints" type="checkbox" ${w.cyclePoints===false?'':'checked'}> Poäng</label></div><label>Tid per lista (sekunder)<input id="cycleSeconds" type="number" min="2" max="600" step="1" value="${w.cycleSeconds||4}"></label></div>`;return html.replace('<button class="delete" id="del">',cycle+'<button class="delete" id="del">')};
const cycleRankingBind=bind;bind=function(){cycleRankingBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||!['templateTopLike','templateTopCoins','templateTopPoints'].includes(w.type))return;[['#rankingCycle','rankingCycle'],['#cycleLikes','cycleLikes'],['#cycleCoins','cycleCoins'],['#cyclePoints','cyclePoints']].forEach(([id,key])=>{let el=document.querySelector(id);if(el)el.onchange=e=>{w[key]=e.target.checked;if(key==='rankingCycle'&&w[key]&&w.cycleLikes===undefined&&w.cycleCoins===undefined&&w.cyclePoints===undefined)w.cyclePoints=w.type==='templateTopPoints';save();render()}});let seconds=document.querySelector('#cycleSeconds');if(seconds)seconds.onchange=e=>{w.cycleSeconds=Math.min(600,Math.max(2,Math.round(+e.target.value)||4));save();render()}};
// Likes/Coins/Points steps all pull real people — Likes/Coins from window.VyraLeaderboard
// (live-leaderboard.js), Points from window.VyraPoints (action-runtime.js, the Viewer Economy
// ledger) — instead of relabeling demo numbers under a real-looking icon, which is what this used
// to do — the fake numbers would otherwise race against live-leaderboard.js's own 1s repaint of the
// same rows and cycle-flip between real and fake on every tick. Any step falls back to the demo
// roster only when its real source has no data yet (e.g. before the first gift/point of a stream).
/* Cykelbytet ar en KOREOGRAFI, inte ett hugg (Davids video 2026-09-08, IMG_1300.MOV, uppmatt ur 35
   bildrutor): listan tonar UT fran mitten och utat pa ~1 s (ettan forst, fyran/femman sist), star tom
   ~0,3 s, och nasta lista tonar IN fran mitten och utat pa ~1 s. Inget glider eller skalas — ren
   opacity. Steget raknas fortfarande ur klockan; bytet spelas i tre faser pa widgetroten:
   .tl-byt (uttoning, stagger per rang i toplike-studio.css) -> innehallet byts -> .tl-in (intoning).
   Under ett byte uppdateras inte raderna; samma steg uppdateras som forut (livedata var 500 ms). */
const TL_BYT_MS=900,TL_GAP_MS=300,TL_IN_MS=1300;
function visaRankingSteg(w,box,metric,title,icon){let heading=box.querySelector(':scope>h3');if(heading)heading.textContent=title;let rows=[...box.querySelectorAll('.toplike-row')],live=null;if(w.useLiveData!==false){if(metric==='points')live=window.VyraPoints?.getTop(rows.length)||null;else if(window.VyraLeaderboard)live=window.VyraLeaderboard.getTop(metric,rows.length)}if(live&&!live.length)live=null;rows.forEach((row,i)=>{let strong=row.querySelector('strong'),em=row.querySelector('em'),small=row.querySelector('small'),img=row.querySelector('img:not(.pro-frame-art)');if(live){let person=live[i];row.style.display=person?'':'none';if(!person)return;if(strong)strong.textContent=person.name;if(small)small.textContent='@'+person.name.toLowerCase().replace(/\s+/g,'');if(em)em.textContent=icon+' '+vyraRankingTal(metric==='points'?person.points:metric==="likes"?person.likes:(person.diamonds??person.coins));if(img)img.src=VyraSafe.src(person.profileImage||'assets/images/test-profile.svg','assets/images/test-profile.svg')}else{row.style.display='';let demoName=topLikePeople[i]?.[0]||'';if(strong)strong.textContent=demoName;if(small)small.textContent='@'+demoName.toLowerCase();if(em)em.textContent=icon+' '+(topLikePeople[i]?.[1]||'');if(img)img.src=VyraSafe.src(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}});box.dataset.cycleMode=metric}
/* TOMMA STEG HOPPAS OVER I OVERLAY (uppmatt i livetestet 2026-09-21).
   visaRankingSteg faller tillbaka pa demorostern nar ett steg saknar data — ratt i editorn, dar
   demot ar det streamern designar mot. I overlay skrivs demot i stallet bort direkt av
   live-zero-state.js, som nollar varje rad vars namn star i DEMO_NAMES. Foljden var en TOM MALL
   framfor publiken: rubriken bytte till "FLEST POÄNG", och under den fem namnlosa rader med "◆ 0",
   i fyra sekunder, varje varv sandningen igenom sa lange ingen delat ut en poang.
   Steget valjs darfor bland de metriker som FAKTISKT har nagot att visa. Har ingen av dem data
   star valet kvar orort: widgeten har da ingenting att cykla mellan, och att den inte ska synas
   alls ar vyra-tom-widget.js regel, inte den har funktionens.
   BARA OVERLAY. I editorn maste alla valda steg fortsatta visas — annars gar en cykel som
   streamern just kryssat i inte att se forran nagon gett en gava. */
function rankingStegMedData(w,box,choices){if(!VYRA_OVERLAY||w.useLiveData===false)return choices;const n=box.querySelectorAll('.toplike-row').length||1;const har=metric=>{try{if(metric==='points')return!!(window.VyraPoints?.getTop(n)||[]).length;return!!(window.VyraLeaderboard?.getTop(metric,n)||[]).length}catch(e){return false}};const med=choices.filter(c=>har(c[0]));return med.length?med:choices}
/* STEGET IDENTIFIERAS AV SIN METRIK, inte av sitt index. Listan ovan kan krympa och vaxa mitt i en
   sandning — forsta gavan lagger till FLEST MYNT — och da betyder samma index plotsligt en annan
   lista. Med index jamfordes "1" mot "1" och koreografin uteblev vid just det bytet. */
function updateRankingCycles(){state.widgets.filter(w=>w.rankingCycle&&['templateTopLike','templateTopCoins','templateTopPoints'].includes(w.type)).forEach(w=>{let choices=[];if(w.cycleLikes!==false)choices.push(['likes','FLEST HJÄRTAN','♥']);if(w.cycleCoins!==false)choices.push(['coins','FLEST MYNT','●']);if(w.cyclePoints!==false)choices.push(['points','FLEST POÄNG','◆']);if(!choices.length)return;let box=document.querySelector(`[data-id="${w.id}"]`);if(!box)return;choices=rankingStegMedData(w,box,choices);let step=Math.floor(Date.now()/((w.cycleSeconds||4)*1000))%choices.length,[metric,title,icon]=choices[step];const forra=box.dataset.tlSteg;if(forra===undefined||forra===metric){box.dataset.tlSteg=metric;visaRankingSteg(w,box,metric,title,icon);return}if(box.dataset.tlByter)return;box.dataset.tlByter='1';box.classList.add('tl-byt');const mal=metric;setTimeout(()=>{if(!box.isConnected)return;setTimeout(()=>{if(!box.isConnected)return;box.dataset.tlSteg=mal;visaRankingSteg(w,box,metric,title,icon);box.classList.remove('tl-byt');box.classList.add('tl-in');setTimeout(()=>{box.classList.remove('tl-in');delete box.dataset.tlByter},TL_IN_MS)},TL_GAP_MS)},TL_BYT_MS)})}
/* Entre vid FORSTA rendern av varje rankingwidget (OBS-laddning): samma intoning fran mitten och utat
   som i videon. En gang per widget-id — render() bygger om DOM:en vid varje andring i editorn, och
   en entre per drag hade blinkat. Bara duken (.canvas): katalogens miniatyrer rors inte. */
const tlEntrade=new Set();
/* Via MutationObserver, inte en render-wrapper: efter render() byts widgetens DOM ut IGEN asynkront (bind-kedjan
   schemalagger en ny ritning), sa en klass satt direkt efter render landade pa noder som strax kastades —
   samma falla som placeringen (vyraPlaceraTopLikeRamar) redan gatt i. Observern ser den nod som faktiskt blir kvar. */
function tlEntre(box){const id=box.dataset.id;if(!id||tlEntrade.has(id)||!box.closest('.canvas'))return;tlEntrade.add(id);box.classList.add('tl-in');setTimeout(()=>box.classList.remove('tl-in'),TL_IN_MS)}
new MutationObserver(muts=>{for(const m of muts)for(const n of m.addedNodes){if(n.nodeType!==1)continue;if(n.matches?.('.widget.vyra-toplike[data-id]'))tlEntre(n);n.querySelectorAll?.('.widget.vyra-toplike[data-id]').forEach(tlEntre)}}).observe(document.body,{childList:true,subtree:true});
setInterval(updateRankingCycles,500);setTimeout(updateRankingCycles,100);

// Editable four-gift event campaign.
const campaignDefaults=[['Rose','assets/gifts/events/0001_Rose.png',250,80],['Galaxy','assets/gifts/events/7973_Galaxy.png',100,42],['Lion','assets/gifts/events/8371_Lion.png',50,18],['TikTok Universe','assets/gifts/events/8389_TikTok_Universe.png',20,6],['Community Heart','assets/gifts/events/0002_Community_Heart.png',150,55],['Coffee','assets/gifts/events/0005_Coffee.png',80,30]];
function campaignGiftCount(w){return Math.min(6,Math.max(1,+w.giftCount||4))}
function campaignItems(w){return Array.from({length:campaignGiftCount(w)},(_,i)=>({name:w['giftName'+i]||campaignDefaults[i][0],image:w['giftImage'+i]||campaignDefaults[i][1],target:+(w['giftTarget'+i]||campaignDefaults[i][2]),current:+ph(w['giftCurrent'+i],campaignDefaults[i][3])}))}
// gift-event-images.js has to match incoming gifts against the SAME names the widget renders. It
// used to read w.giftName0..5 directly, which is undefined on every slot the streamer never edited
// — so a freshly added campaign displayed "Rose 80 / 250" and then counted no Rose at all.
window.VyraCampaignItems=campaignItems;
function campaignHtml(w){let items=campaignItems(w),flow=Array.from({length:12},(_,i)=>`<i style="--flow-x:${((i%6)-2.5)*13}%;--flow-delay:${(-i*.31).toFixed(2)}s;--flow-size:${3+i%3}px"></i>`).join('');return `<div class="widget vyra-campaign campaign-${w.campaignTheme||'neon'} campaign-${w.campaignOrientation||'landscape'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||(w.campaignOrientation==='portrait'?230:430)}px;--campaign:${bk(w,w.accent,'highlight','#ff3fa4')};--gift-count:${items.length};zoom:${w.widgetScale||1}"><h3>${w.templateTitle||'GÅVOKAMPANJ'}</h3><p>${w.campaignSubtitle||'HJÄLP OSS I MÅL'}</p><div class="campaign-flow" aria-hidden="true"><b></b>${flow}</div><div class="campaign-gifts">${items.map((g,i)=>{let progress=Math.min(100,Math.round(g.current/Math.max(1,g.target)*100));return `<article><div class="campaign-gift-image"><img src="${VyraSafe.url(g.image)}" onerror="this.onerror=null;this.src='assets/gifts/events/0001_Rose.png'"><i>${i+1}</i></div><strong>${VyraSafe.text(g.name)}</strong><span><b>${g.current}</b> / ${g.target}</span><em><u style="width:${progress}%"></u></em></article>`}).join('')}</div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const campaignWh=wh;wh=function(w){return w.type==='templateGiftCampaign'?campaignHtml(w):campaignWh(w)};
const campaignProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateGiftCampaign')return campaignProps();let gifts=campaignItems(w),count=campaignGiftCount(w);return `<h3>GÅVOKAMPANJ</h3><div class="template-badge">${count} REDIGERBARA GIFTS</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>EVENT</h4><label>Rubrik<input id="campaignTitle" value="${w.templateTitle||'GÅVOKAMPANJ'}"></label><label>Text under<input id="campaignSubtitle" value="${w.campaignSubtitle||'HJÄLP OSS I MÅL'}"></label><label>Antal gåvor<select id="campaignGiftCount">${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${count===n?'selected':''}>${n} st</option>`).join('')}</select></label><label>Design<select id="campaignTheme"><option value="neon">Neonkväll</option><option value="royal">Kungligt guld</option><option value="glass">Glas</option><option value="minimal">Minimal</option><option value="aurora">Aurora</option><option value="retro">Retroarkad</option><option value="goldrush">Guldrush</option><option value="crystal-garden">Kristallträdgården</option></select></label><label>Accent<input id="campaignAccent" type="color" value="${w.accent||'#ff3fa4'}" ${w.inheritBrandKit?'disabled':''}></label>${bkCheckbox(w)}</div>${gifts.map((g,i)=>pgSection('GÅVA '+(i+1)+(g.name?' · '+g.name:''),`<div class="campaign-gift-editor"><label>Gåvobild<input id="giftImage${i}" value="${VyraSafe.url(g.image)}"></label><label>Namn<input id="giftName${i}" value="${VyraSafe.text(g.name)}"></label><div class="property-grid"><label>Nu<input id="giftCurrent${i}" type="number" min="0" value="${g.current}"></label><label>Mål<input id="giftTarget${i}" type="number" min="1" value="${g.target}"></label></div></div>`,i===0)).join('')}<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||430}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const campaignBind=bind;bind=function(){campaignBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateGiftCampaign')return;bindCollapsibleGroups(document.querySelector('.properties'));let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);/* Ett tal skrivet för hand stämplas, så att OBS-källan tar emot det även när det är lägre än källans egen räkning (gift-event-images.js). */if(/^giftCurrent\d+$/.test(key))w["giftSetAt"+key.slice(11)]=Date.now();save();vyraRenderKeepingPanel()}};set('#campaignTitle','templateTitle');set('#campaignSubtitle','campaignSubtitle');set('#campaignTheme','campaignTheme');set('#campaignOrientation','campaignOrientation');set('#campaignAccent','accent');bkBind(w);let theme=document.querySelector('#campaignTheme'),orientation=document.querySelector('#campaignOrientation'),giftCount=document.querySelector('#campaignGiftCount');if(theme)theme.value=w.campaignTheme||'neon';if(orientation)orientation.value=w.campaignOrientation||'landscape';if(giftCount)giftCount.onchange=e=>{const foreAntal=campaignGiftCount(w);w.giftCount=+e.target.value;window.VyraKampanjRaknare?.nyaFack?.(w,foreAntal);save();render();toast(e.target.value+' gifts visas')};for(let i=0;i<campaignGiftCount(w);i++){set('#giftImage'+i,'giftImage'+i);set('#giftName'+i,'giftName'+i);set('#giftCurrent'+i,'giftCurrent'+i,true);set('#giftTarget'+i,'giftTarget'+i,true)}};
const campaignOrientationProps=props;props=function(){let html=campaignOrientationProps(),w=liveWidget(selected);if(!w||w.type!=='templateGiftCampaign')return html;return html.replace('<label>Design<select id="campaignTheme">','<label>Orientering<select id="campaignOrientation"><option value="landscape">Liggande · 4 på rad</option><option value="portrait">Stående · 2 × 2</option></select></label><label>Design<select id="campaignTheme">')};

// Editable Heart Me Goal inspired by the supplied video themes.
const heartThemes={classic:['#ff447d','#ffffff'],dark:['#ff4a1c','#ffe4d9'],emerald:['#37ed8a','#d8ffe9'],galaxy:['#a764ff','#efddff'],golden:['#ffbd2e','#fff1bb'],ice:['#42d8ff','#dff9ff'],neon:['#ff3bc8','#ffffff'],ocean:['#14c8b4','#d6fff9'],sakura:['#ff78b7','#fff0f7'],frost:['#8fd4ff','#eaf8ff'],midnight:['#2f6bff','#dbe5ff'],citrus:['#b8e62e','#f6ffd9']};
/* TEMANA SKA GÅ ATT SKILJA ÅT (slutgranskningen, 2026-10-23). Dark och Galax var båda lila (#b331ff mot #a764ff),
   Hav låg mellan Is och Frost, Midnatt nära Galax och Citrus var nästan samma orange som Guld. Dark är nu svart
   med glödröd accent (heartSkal ger pillen en svart botten), Hav turkos, Midnatt blå och Citrus limegrön.
   Fabriken sparar temats färg i heartColor och heartNumberColor, så en sparad widget bär den GAMLA färgen. Är
   värdet temats gamla standard läses det som temats nya; en färg användaren själv valt står kvar. */
const heartGamlaFarger={dark:'#b331ff',ocean:'#2caeff',midnight:'#5b6bff',citrus:'#ffb020'};
function heartAvGammal(w,falt){const v=String(w[falt]||'').toLowerCase();return v&&v===heartGamlaFarger[w.heartTheme||'neon']}
function heartEgenFarg(w,colors){return heartAvGammal(w,'heartColor')?colors[0]:(w.heartColor||colors[0])}
const heartSkal={dark:'background:linear-gradient(110deg,#040405,#15151a 55%,#2a1610);border-color:var(--heart)'};
/* ANTAL (talets färg) syntes aldrig: studio.css:169 satte color:#fff på talet (granskningen, 2026-10-19).
   Nu läser CSS:en --heart-number. Fabriken och Tema sparar hjärtfärgen som Antal, och talet i hjärtfärg
   på den hjärtfärgade pillen vore osynligt — så det värdet betyder "som förut" (vitt). Bara en egen färg,
   eller färgschemats andra färg när widgeten ärver, ändrar talet. */
function heartTalfarg(w,colors){if(w.inheritBrandKit&&state.brandKit&&state.brandKit.secondaryText)return state.brandKit.secondaryText;const egen=String(w.heartNumberColor||'').toLowerCase();return egen&&egen!==String(colors[0]).toLowerCase()&&!heartAvGammal(w,'heartNumberColor')?w.heartNumberColor:'#ffffff'}
// GLÖDEN KLIPPS INTE AV FYLLNADSLINJEN (slutgranskning B-007, 2026-10-20). studio.css ger .heart-filled
// drop-shadow, och clip-path på samma element klipper skuggan också: vid delvis fyllt hjärta skar en rak linje,
// bredare än hjärtat, av glöden. Skuggan ligger nu på ett omslutande .heart-filled-glow, och bilden själv har
// filter:none!important inline (studio.css-regeln är !important och ägs av en annan ändring).
function heartGoalHtml(w){let live=goalLiveFor(w),current=live?live.value:+ph(w.heartCurrent,43),target=live?live.target:Math.max(1,+(w.heartTarget||50)),progress=Math.min(100,Math.round(current/target*100)),colors=heartThemes[w.heartTheme||'neon']||heartThemes.neon,icon=(w.heartIcon||'♥').trim()||'♥',visa=(w.heartShowCount===false?' heart-utan-antal':'')+(w.heartShowPercent===false?' heart-utan-procent':'')+(w.heartFirande===true?' heart-firande':'')+(progress>=100?' goal-uppnatt':'');return `<div data-goal="heart" class="widget vyra-heart-goal heart-${w.heartTheme||'neon'}${visa}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||230}px;--heart:${bk(w,heartEgenFarg(w,colors),'highlight',colors[0])};--heart-text:${bk(w,w.heartTextColor,'text',colors[1])};--heart-number:${heartTalfarg(w,colors)};zoom:${w.widgetScale||1}"><div class="heart-fill-wrap"><img class="reference-heart-character heart-empty" src="assets/images/heart-character.png?v=1" alt=""><div class="heart-filled-glow" style="position:absolute;inset:0;pointer-events:none;filter:drop-shadow(0 0 11px var(--heart))"><img data-goal-clip class="reference-heart-character heart-filled" src="assets/images/heart-character.png?v=1" alt="Heart" style="clip-path:inset(${100-progress}% 0 0 0);filter:none!important"></div><div data-goal-clip class="heart-tint" style="clip-path:inset(${100-progress}% 0 0 0)"></div></div><div class="heart-goal-copy"${heartSkal[w.heartTheme||'neon']?` style="${heartSkal[w.heartTheme||'neon']}"`:''}><h3>${icon} ${w.templateTitle||'HEART ME-MÅL'}</h3><div class="heart-numbers"><b data-goal-value>${current}</b><span>/</span><strong data-goal-target>${target}</strong></div><em><u data-goal-fill style="width:${progress}%"></u></em><small data-goal-pct>${progress}% KLART</small></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const heartGoalWh=wh;wh=function(w){return w.type==='templateHeartGoal'?heartGoalHtml(w):heartGoalWh(w)};
const heartGoalProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateHeartGoal')return heartGoalProps();let colors=heartThemes[w.heartTheme||'neon'];return `<h3>HEART ME-MÅL</h3><div class="template-badge">VIDEO-INSPIRERAD · REDIGERBAR</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>INNEHÅLL</h4><label>Rubrik<input id="heartTitle" value="${w.templateTitle||'HEART ME-MÅL'}"></label><label>Hjärtsymbol<input id="heartIcon" value="${w.heartIcon||'♥'}" maxlength="3"></label><div class="property-grid"><label>Nuvarande<input id="heartCurrent" type="number" min="0" value="${w.heartCurrent??43}"></label><label>Mål<input id="heartTarget" type="number" min="1" value="${w.heartTarget||50}"></label></div><label><input id="heartShowCount" type="checkbox" ${w.heartShowCount===false?'':'checked'}> Visa antal</label><label><input id="heartShowPercent" type="checkbox" ${w.heartShowPercent===false?'':'checked'}> Visa procent</label></div><div class="property-group"><h4>DESIGN FRÅN VIDEORNA</h4><label>Tema<select id="heartTheme">${Object.keys(heartThemes).map(t=>`<option value="${t}">${t[0].toUpperCase()+t.slice(1)}</option>`).join('')}</select></label><div class="color-grid"><label>Hjärta<input id="heartColor" type="color" value="${heartEgenFarg(w,colors)}" ${w.inheritBrandKit?'disabled':''}></label><label>Text<input id="heartTextColor" type="color" value="${w.heartTextColor||colors[1]}" ${w.inheritBrandKit?'disabled':''}></label><label>Antal<input id="heartNumberColor" type="color" value="${heartTalfarg(Object.assign({},w,{inheritBrandKit:false}),colors)}" ${w.inheritBrandKit?'disabled':''}></label></div>${bkCheckbox(w)}<label><input id="heartFirande" type="checkbox" ${w.heartFirande===true?'checked':''}> Firande vid uppnått mål</label></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||310}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const heartGoalBind=bind;bind=function(){heartGoalBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateHeartGoal')return;let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};set('#heartTitle','templateTitle');set('#heartIcon','heartIcon');set('#heartCurrent','heartCurrent',true);set('#heartTarget','heartTarget',true);set('#heartColor','heartColor');set('#heartTextColor','heartTextColor');set('#heartNumberColor','heartNumberColor');bkBind(w);for(const [id,key,standard] of [['#heartShowCount','heartShowCount',true],['#heartShowPercent','heartShowPercent',true],['#heartFirande','heartFirande',false]]){let el=document.querySelector(id);if(el)el.onchange=e=>{w[key]=!!e.target.checked;if(w[key]===standard)delete w[key];save();vyraRenderKeepingPanel()}}let theme=document.querySelector('#heartTheme');if(theme){theme.value=w.heartTheme||'neon';theme.onchange=e=>{w.heartTheme=e.target.value;let c=heartThemes[w.heartTheme];w.heartColor=c[0];w.heartTextColor=c[1];w.heartNumberColor=c[0];save();render();toast('Heart-tema uppdaterat')}}};
const heartGoalCatalog=bind;bind=function(){heartGoalCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-heart-goal-template]'))return;let section=document.createElement('section');section.dataset.heartGoalTemplate='1';section.className='heart-goal-template-section';let hgThemes=[['classic','Klassisk'],['dark','Mörk'],['emerald','Smaragd'],['galaxy','Galaxy'],['golden','Gyllene'],['ice','Is'],['neon','Neon'],['ocean','Hav'],['sakura','Sakura'],['frost','Frost'],['midnight','Midnatt'],['citrus','Citrus']];section.innerHTML='<h4>HEART ME-MÅL · VARJE TEMA SEPARAT</h4>'+hgThemes.map(([t,label])=>`<button data-heart-theme="${t}"><i>♥</i><span><b>Heart Me-mål · ${label}</b><small>Videotema · valbara färger</small></span></button>`).join('');catalog.prepend(section);section.querySelectorAll('button').forEach(b=>{const t=b.dataset.heartTheme,c=heartThemes[t]||heartThemes.neon,catalogKey='catalog:heartgoal:'+t;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets.push(created);selected=id;save();render();toast('Heart Me-mål · '+t+' skapad')}})};

// Transparent animated Like Fountain.
// LIKE FOUNTAIN I BALANS (David 2026-11-07): "vissa försvinner snabbt och vissa rör på sig snabbare". Uppmätt
// med riktiga like-hjärtan: synlig tid 6,2 s (Neon Pulse, Gold Rush) till 8,6 s (Ghost Hearts, Plasma Core) —
// 40 % fartskillnad — eftersom varje tema satte egen flygtid (trailStrength) och egen täthet. Nu har alla tio
// samma flygtid (7,0 s) och samma tak (20 hjärtan); temat skiljer sig i färg och rörelsestil, inte i tempo.
const LIKE_FOUNTAIN_PRESETS={classic:{id:'classic',name:'Klassisk',heartPalette:['#ff2f68','#ff5a88','#ff8caf','#ffd6e2'],sparkleColor:'#fff1f6',avatarRingColors:['#ff477e','#ff9fbd'],bloomStrength:.6,fountainWidth:.5,heartDensity:.5,trailStrength:.6,avatarGlow:.5,motion:'organic'},sakuraFall:{id:'sakura-fall',name:'Sakurafall',heartPalette:['#ff9fc9','#ffc1dc','#f472b6','#fff0f7'],sparkleColor:'#ffe7f2',avatarRingColors:['#ff8fbd','#ffd0e3'],bloomStrength:.5,fountainWidth:.72,heartDensity:.5,trailStrength:.6,avatarGlow:.5,motion:'breeze'},neonPulse:{id:'neon-pulse',name:'Neonpuls',heartPalette:['#00f5ff','#ff34d2','#8b5cff','#ffffff'],sparkleColor:'#ffffff',avatarRingColors:['#00f5ff','#ff34d2'],bloomStrength:.7,fountainWidth:.58,heartDensity:.5,trailStrength:.6,avatarGlow:.6,motion:'pulse'},goldRush:{id:'gold-rush',name:'Guldrush',heartPalette:['#f59e0b','#fbbf24','#ffe08a','#fff7ce'],sparkleColor:'#fff4b8',avatarRingColors:['#fbbf24','#fff0a3'],bloomStrength:.6,fountainWidth:.6,heartDensity:.5,trailStrength:.6,avatarGlow:.55,motion:'bloom'},pixelArcade:{id:'pixel-arcade',name:'Pixelarkad',heartPalette:['#ff315e','#ff6a8b','#ff9ab1','#ffffff'],sparkleColor:'#7cf7ff',avatarRingColors:['#ff315e','#7cf7ff'],bloomStrength:.4,fountainWidth:.6,heartDensity:.5,trailStrength:.6,avatarGlow:.4,motion:'pixel'},galaxyDrift:{id:'galaxy-drift',name:'Galaxdrift',heartPalette:['#6d5cff','#a855f7','#d946ef','#4f8cff'],sparkleColor:'#ddd6fe',avatarRingColors:['#818cf8','#d86bff'],bloomStrength:.65,fountainWidth:.7,heartDensity:.5,trailStrength:.6,avatarGlow:.6,motion:'spiral'},bubblePop:{id:'bubble-pop',name:'Bubbelpop',heartPalette:['#5ee7ff','#b8f5ff','#ff8bd8','#ffffff'],sparkleColor:'#e5fbff',avatarRingColors:['#65e9ff','#ff8bd8'],bloomStrength:.45,fountainWidth:.7,heartDensity:.5,trailStrength:.6,avatarGlow:.5,motion:'bubble'},ghostHearts:{id:'ghost-hearts',name:'Spökhjärtan',heartPalette:['#ffffff','#d9e7ff','#c4b5fd','#eef2ff'],sparkleColor:'#ffffff',avatarRingColors:['#d9e7ff','#b8a8ff'],bloomStrength:.45,fountainWidth:.68,heartDensity:.5,trailStrength:.6,avatarGlow:.45,motion:'ghost'},plasmaCore:{id:'plasma-core',name:'Plasmakärna',heartPalette:['#ff2bd6','#7c3cff','#00d5ff','#ff7a18'],sparkleColor:'#ffffff',avatarRingColors:['#ff2bd6','#00d5ff'],bloomStrength:.7,fountainWidth:.64,heartDensity:.5,trailStrength:.6,avatarGlow:.6,motion:'firefly'},origami:{id:'origami',name:'Origami',heartPalette:['#ff668f','#ff9fb9','#ffc4d4','#fff1f5'],sparkleColor:'#ffe5ed',avatarRingColors:['#ff668f','#ffd0dd'],bloomStrength:.45,fountainWidth:.56,heartDensity:.5,trailStrength:.6,avatarGlow:.45,motion:'flip'}};
function applyLikeFountainPreset(w,key){let p=LIKE_FOUNTAIN_PRESETS[key];if(!p)return;w.fountainPreset=key;w.fountainMotion=p.motion||'organic';w.fountainPalette='custom';w.fountainCustomPalette=p.heartPalette.slice();w.fountainColor=p.heartPalette[0];w.fountainColor2=p.heartPalette[1];w.fountainSparkColor=p.sparkleColor;w.fountainGoldColor=p.avatarRingColors[0];w.fountainGoldColor2=p.avatarRingColors[1]||null;w.fountainGlow=Math.round(4+p.bloomStrength*6);w.fountainAvatarGlow=Math.round(p.avatarGlow*10);w.fountainCount=Math.round(12+p.heartDensity*16);w.fountainSpeed=+Math.max(4,Math.min(9,4+p.trailStrength*5)).toFixed(1);w.fountainDrift=Math.round(p.fountainWidth*40)}
function lfPresetMiniHtml(key){let p=LIKE_FOUNTAIN_PRESETS[key],c=p.heartPalette;return `<div class="lf-preset-preview" style="--rise:44px;--glow:5px"><i class="lf-p lf-p-heart" style="--ox:-10%;--delay:-1.1s;--dur:2.4s;--c:${c[0]};--sz:9px">♥</i><i class="lf-p lf-p-heart" style="--ox:9%;--delay:-.4s;--dur:2.1s;--c:${c[1]};--sz:7px">♥</i><i class="lf-p lf-p-heart" style="--ox:-2%;--delay:-1.7s;--dur:2.7s;--c:${c[2]};--sz:6px">♥</i><b class="lf-preset-glow" style="background:${p.avatarRingColors[0]};box-shadow:0 0 10px ${p.avatarRingColors[0]}"></b></div>`}
function lfFormatCount(n){n=+n||0;if(n>=1000000)return (n/1000000).toFixed(1).replace(/\.0$/,'')+'M';if(n>=1000)return (n/1000).toFixed(1).replace(/\.0$/,'')+'K';return String(n)}
/* LIKE FOUNTAIN · PORTAL RITAD FÖRE SITT SKRIPT (2026-09-27): like-fountain-portal.js laddas sent av skript-svansen
   nedan. En render() innan dess kom hit med paletten 'portal', som den klassiska fontänen inte har - colors blev
   undefined och HELA render() kastade, alla widgetar i overlayn. Nu blir det en tom ruta i portalens mått (det
   portalen själv visar i vila i OBS) tills skriptet tar över och ritar om, och okända paletter faller på rainbow. */
/* EGNA FÄRGER OCH ÄRV FÄRGSCHEMA (2026-10-19, panelspec 4.2). Färg 1 och Färg 2 är hjärtpalettens två första
   färger vid "Egna färger" — också när ett färgtema (preset) lagt en hel palett, som förut gjorde Färg 1/2 döda
   (temat skriver själv samma två färger, så ett tema ser ut som förut). Med Ärv färgschema tar Färg 1 accentfärgen
   och Färg 2 den andra färgen, oavsett palett — paletten är då inaktiv i panelen. */
function lfEgnaFarger(w){let p=(Array.isArray(w.fountainCustomPalette)&&w.fountainCustomPalette.length?w.fountainCustomPalette:['#ff3c88','#b94cff','#ff86bd','#ffffff']).slice();p[0]=bk(w,w.fountainColor||p[0],'highlight',p[0]);p[1]=bk(w,w.fountainColor2||p[1],'secondaryText',p[1]);return p}
function lfArver(w){let k=w.inheritBrandKit&&typeof state!=='undefined'&&state.brandKit;return !!(k&&(k.highlight||k.secondaryText))}
function likeFountainHtml(w){if(w&&w.fountainDesign==='portal'){let W=w.width||360;return `<div class="widget like-fountain-portal${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x||0}px;top:${w.y||0}px;width:${W}px;height:${Math.round(W*768/432)}px;zoom:${w.widgetScale||1}"></div>`}let palettes={rainbow:['#ff2f7d','#ff9d21','#ffe52b','#3cff8d','#35d7ff','#8957ff'],neon:['#ff38ca','#8c45ff','#22e5ff','#ffffff'],fire:['#ff2d2d','#ff6b18','#ffc928','#fff1a8'],ice:['#24cfff','#82eeff','#d9fbff','#789cff'],gold:['#ff9d16','#ffc928','#fff0a3','#ffffff'],aurora:['#4fd8c4','#7fe7ff','#a78bff','#ffffff'],pastel:['#ffb3d1','#c9b3ff','#b3e0ff','#b3ffd9'],mono:['#ffffff','#d8d8e0','#a0a0ac','#e8e8f0'],custom:lfEgnaFarger(w)},colors=lfArver(w)?lfEgnaFarger(w):(palettes[w.fountainPalette]||palettes.rainbow),count=Math.max(8,Math.min(80,w.fountainCount||18)),height=w.fountainHeight||460,portrait=w.fountainOrientation==='portrait',width=w.width||(portrait?260:620),spread=w.fountainDrift??(portrait?12:24),intensity=Math.max(.5,Math.min(2,w.fountainIntensity||1)),gold=w.fountainGoldColor||'#e8b968',avatarSize=portrait?84:100,orbitR=Math.round(avatarSize*.62+12),orbitCount=Math.max(4,Math.min(18,w.fountainOrbitCount||6)),orbitSpeed=w.fountainOrbitSpeed||50,labelTop=w.fountainLabelPosition==='top',font=w.fountainLabelFont||'Inter',labelSize=w.fountainLabelSize||12,user=w.fountainUser||'Alex',avatar=vyraReservbild(w.profileImage)||'assets/images/test-profile.svg',likeCount=lfFormatCount(w.fountainLikeCount??98700),rise=Math.max(80,height-(labelTop?70:120));let likerPool=fountainLikerPool[w.id]||[],lfAvatarUrl=i=>likerPool.length?likerPool[Math.floor(i/3)%likerPool.length]:(vyraReservbild(w.profileImage)||'assets/images/test-profile.svg'),hearts=Array.from({length:count},(_,i)=>{let ox=((i%7)-3)*(portrait?5:9),dur=(w.fountainSpeed||4),delay=-(i/(count+orbitCount))*dur,hasAvatar=w.fountainAvatarHearts!==false&&i%4===0,avatarImg=hasAvatar?`<img class="lf-p-heart-avatar-img" src="${lfAvatarUrl(i)}" alt="">`:'';return `<i class="lf-p lf-p-heart${hasAvatar?' lf-p-heart-avatar':''}" style="--ox:${ox}%;--delay:${delay.toFixed(2)}s;--dur:${dur.toFixed(2)}s;--c:${colors[i%colors.length]};--sz:${((w.fountainSize||24)*(.65+(i%5)*.1)).toFixed(1)}px">${avatarImg}♥</i>`}).join(''),orbitHearts=Array.from({length:orbitCount},(_,i)=>{let j=count+i,ox=((j%7)-3)*(portrait?5:9),dur=(w.fountainSpeed||4),delay=-(j/(count+orbitCount))*dur,hasAvatar=w.fountainAvatarHearts!==false&&j%4===0,avatarImg=hasAvatar?`<img class="lf-p-heart-avatar-img" src="${lfAvatarUrl(j)}" alt="">`:'';return `<i class="lf-p lf-p-heart${hasAvatar?' lf-p-heart-avatar':''}" style="--ox:${ox}%;--delay:${delay.toFixed(2)}s;--dur:${dur.toFixed(2)}s;--c:${colors[i%colors.length]};--sz:${((w.fountainSize||24)*(.65+(i%5)*.1)).toFixed(1)}px">${avatarImg}♥</i>`}).join(''),gold2=w.fountainGoldColor2||null,gradId='lfGrad'+w.id.replace(/[^a-zA-Z0-9]/g,''),ringSvg=gold2?`<svg class="lf-ring" viewBox="0 0 100 100"><defs><linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${gold}"/><stop offset="100%" stop-color="${gold2}"/></linearGradient></defs><circle cx="50" cy="50" r="46" pathLength="100" style="stroke:url(#${gradId})"/></svg>`:`<svg class="lf-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" pathLength="100"/></svg>`;return `<div class="widget like-fountain lf-enter fountain-${portrait?'portrait':'landscape'} palette-${w.fountainPalette||'rainbow'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${width}px;height:${height}px;--rise:${rise}px;--fountain-speed:${w.fountainSpeed||4}s;--heart-size:${w.fountainSize||24}px;--glow:${w.fountainGlow||14}px;--gold:${gold};--glass-opacity:${w.fountainGlassOpacity??.72};--orbit-speed:${orbitSpeed}s;--avatar-glow:${w.fountainAvatarGlow??18}px;--lf-font:${font};zoom:${w.widgetScale||1}"><div class="lf-stream">${hearts}${orbitHearts}</div><div class="fountain-pop"></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const likeFountainWh=wh;wh=function(w){return w.type==='templateLikeFountain'?likeFountainHtml(w):likeFountainWh(w)};
function bindCollapsibleGroups(root){if(!root)return;root.querySelectorAll('.property-group.collapsible .pg-toggle').forEach(btn=>{btn.onclick=()=>btn.closest('.property-group').classList.toggle('open')})}
function pgSection(title,body,open){if(title==='TOP LIKER')return '';return `<div class="property-group collapsible${open?' open':''}" data-property-section="${title}"><button class="pg-toggle" type="button">${title}<i class="pg-chevron">›</i></button><div class="pg-body">${body}</div></div>`}
const likeFountainProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateLikeFountain')return likeFountainProps();let driftDefault=w.fountainOrientation==='portrait'?12:24,general=`<label>Minsta antal hjärtan<input id="fountainMinLikes" type="number" min="1" value="${w.fountainMinLikes??1}"></label><label class="range-label">Max antal hjärtan <b>${w.fountainCount||18}</b><input id="fountainCount" type="range" min="8" max="40" value="${w.fountainCount||18}"></label><label class="range-label">Hjärtstorlek <b>${w.fountainSize||24}px</b><input id="fountainSize" type="range" min="10" max="60" value="${w.fountainSize||24}"></label><label class="range-label">Flygtid (sek) <b>${w.fountainSpeed||4}s</b><input id="fountainSpeed" type="range" min="2" max="10" step=".5" value="${w.fountainSpeed||4}"></label><label class="range-label">Flyghöjd <b>${w.fountainHeight||460}px</b><input id="fountainHeight" type="range" min="120" max="700" value="${w.fountainHeight||460}"></label><label class="range-label">Spridning <b>${w.fountainDrift??driftDefault}°</b><input id="fountainDrift" type="range" min="0" max="60" value="${w.fountainDrift??driftDefault}"></label><label class="range-label">Max profilbilder samtidigt <b>${w.fountainMaxAvatars||4}</b><input id="fountainMaxAvatars" type="range" min="1" max="10" value="${w.fountainMaxAvatars||4}"></label><label>Stjärnläge från … likes på en gång<input id="fountainStarLikes" type="number" min="5" step="5" value="${w.fountainStarLikes||25}"></label>`,topLikerSection=`<label>Profilbild<input id="fountainAvatar" value="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></label><label class="toggle">Profilbilder på hjärtan <input id="fountainAvatarHearts" type="checkbox" ${w.fountainAvatarHearts===false?'':'checked'}><i></i></label>`,colorsSection=`<label>Orientering<select id="fountainOrientation"><option value="landscape">Liggande · hela skärmen</option><option value="portrait">Stående · smal kolumn</option></select></label><label>Färgpalett<select id="fountainPalette"><option value="rainbow">Regnbåge · tydligast</option><option value="neon">Neon</option><option value="fire">Eld</option><option value="ice">Is</option><option value="gold">Guld</option><option value="aurora">Norrsken</option><option value="pastel">Pastell</option><option value="mono">Enfärgad</option><option value="custom">Egna färger</option></select></label><div class="color-grid"><label>Färg 1<input id="fountainColor" type="color" value="${w.fountainColor||'#ff3c88'}"></label><label>Färg 2<input id="fountainColor2" type="color" value="${w.fountainColor2||'#b94cff'}"></label></div><label class="range-label">Glöd <b>${w.fountainGlow||14}px</b><input id="fountainGlow" type="range" min="2" max="30" value="${w.fountainGlow||14}"></label><div class="color-grid"><label>Guldfärg<input id="fountainGoldColor" type="color" value="${w.fountainGoldColor||'#e8b968'}"></label><label>Avatar-glöd<input id="fountainAvatarGlow" type="range" min="0" max="40" value="${w.fountainAvatarGlow??18}"></label></div><label class="range-label">Glas-opacitet <b>${Math.round((w.fountainGlassOpacity??.72)*100)}%</b><input id="fountainGlassOpacity" type="range" min="20" max="95" value="${Math.round((w.fountainGlassOpacity??.72)*100)}"></label><label class="range-label">Antal kretsande hjärtan <b>${w.fountainOrbitCount||10}</b><input id="fountainOrbitCount" type="range" min="4" max="18" value="${w.fountainOrbitCount||10}"></label><label class="range-label">Kretsfart <b>${w.fountainOrbitSpeed||50}s/varv</b><input id="fountainOrbitSpeed" type="range" min="15" max="120" value="${w.fountainOrbitSpeed||50}"></label>`,popEffects=[['fountainPopBurst','Burst-effekt'],['fountainPopSparkle','Sparkle-effekt'],['fountainPopMiniHearts','Mini-hjärtan'],['fountainPopStars','Stjärnor'],['fountainPopConfetti','Konfetti'],['fountainPopFirework','Fyrverkeri'],['fountainPopRing','Ring/Chockvåg']],popSection=`<div class="switch-row">${popEffects.map(([key,label])=>`<label><input id="${key}" type="checkbox" ${w[key]===false?'':'checked'}> ${label}</label>`).join('')}</div><label class="range-label">Antal partiklar <b>${w.fountainParticleCount||10}</b><input id="fountainParticleCount" type="range" min="4" max="40" value="${w.fountainParticleCount||10}"></label><label class="range-label">Partikelstorlek <b>${w.fountainParticleSize||18}px</b><input id="fountainParticleSize" type="range" min="8" max="40" value="${w.fountainParticleSize||18}"></label><label class="range-label">Partikelhastighet <b>${w.fountainParticleSpeed||200}</b><input id="fountainParticleSpeed" type="range" min="80" max="400" value="${w.fountainParticleSpeed||200}"></label><button id="testFountainPop" type="button">▶ Testa Pop Effect</button>`,animSection=`<label>Startanimation<select id="fountainPopEntrance"><option value="pop">Hoppa fram</option><option value="fade">Tona in</option><option value="slideUp">Glida upp</option></select></label><label class="range-label">Burst-varaktighet <b>${w.fountainPopDuration||1.6}s</b><input id="fountainPopDuration" type="range" min=".8" max="4" step=".1" value="${w.fountainPopDuration||1.6}"></label><div class="switch-row"><button id="lfReplay" type="button">▶ Replay</button><button id="lfPause" type="button">⏸ Pausa</button><button id="lfReset" type="button">⟲ Återställ</button></div>`,presetsSection=`<div class="lf-preset-grid">${Object.keys(LIKE_FOUNTAIN_PRESETS).map(key=>{let p=LIKE_FOUNTAIN_PRESETS[key],isSel=w.fountainPreset===key;return `<button type="button" class="lf-preset-card${isSel?' selected':''}" data-preset="${key}">${lfPresetMiniHtml(key)}<span class="lf-preset-name">${p.name}</span><i class="lf-preset-check">✓</i></button>`}).join('')}</div>`;return `<h3>HJÄRTFONTÄN</h3><div class="template-badge">PREMIUM · AVATAR & ORBIT</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div>${pgSection('INNEHÅLL',general,true)}${pgSection('TOP LIKER',topLikerSection,true)}${pgSection('FÄRGER & GULD',colorsSection,false)}${pgSection('POP-EFFEKTER',popSection,false)}${pgSection('ANIMATION',animSection,false)}<div class="property-group"><h4>PRESET-TEMAN</h4>${presetsSection}</div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||180}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const likeFountainBind=bind;bind=function(){likeFountainBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateLikeFountain')return;bindCollapsibleGroups(document.querySelector('.properties'));let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};set('#fountainMinLikes','fountainMinLikes',true);set('#fountainColor','fountainColor');set('#fountainColor2','fountainColor2');set('#fountainCount','fountainCount',true);set('#fountainSize','fountainSize',true);set('#fountainSpeed','fountainSpeed',true);set('#fountainHeight','fountainHeight',true);set('#fountainDrift','fountainDrift',true);set('#fountainGlow','fountainGlow',true);set('#fountainParticleCount','fountainParticleCount',true);set('#fountainParticleSize','fountainParticleSize',true);set('#fountainParticleSpeed','fountainParticleSpeed',true);set('#fountainPopDuration','fountainPopDuration',true);set('#fountainIntensity','fountainIntensity',true);set('#fountainMaxAvatars','fountainMaxAvatars',true);set('#fountainStarLikes','fountainStarLikes',true);set('#fountainAvatar','profileImage');let avatarHearts=document.querySelector('#fountainAvatarHearts');if(avatarHearts)avatarHearts.onchange=e=>{w.fountainAvatarHearts=e.target.checked;save();render()};set('#fountainUser','fountainUser');set('#fountainLikeCount','fountainLikeCount',true);set('#fountainGoldColor','fountainGoldColor');set('#fountainAvatarGlow','fountainAvatarGlow',true);set('#fountainOrbitCount','fountainOrbitCount',true);set('#fountainOrbitSpeed','fountainOrbitSpeed',true);set('#fountainLabelSize','fountainLabelSize',true);['fountainPopBurst','fountainPopSparkle','fountainPopMiniHearts','fountainPopStars','fountainPopConfetti','fountainPopFirework','fountainPopRing'].forEach(key=>{let el=document.querySelector('#'+key);if(el)el.onchange=e=>{w[key]=e.target.checked;save()}});let orientation=document.querySelector('#fountainOrientation');if(orientation){orientation.value=w.fountainOrientation||'landscape';orientation.onchange=e=>{w.fountainOrientation=e.target.value;w.width=w.fountainOrientation==='portrait'?260:620;save();render();toast(w.fountainOrientation==='portrait'?'Stående fontän':'Liggande fontän')}}let palette=document.querySelector('#fountainPalette');if(palette){palette.value=w.fountainPalette||'rainbow';palette.onchange=e=>{w.fountainPalette=e.target.value;save();render();toast('Färgpalett uppdaterad')}}let glassOp=document.querySelector('#fountainGlassOpacity');if(glassOp){glassOp.onchange=e=>{w.fountainGlassOpacity=+e.target.value/100;save();render()}}let labelPos=document.querySelector('#fountainLabelPosition');if(labelPos){labelPos.value=w.fountainLabelPosition||'bottom';labelPos.onchange=e=>{w.fountainLabelPosition=e.target.value;save();render()}}let labelFont=document.querySelector('#fountainLabelFont');if(labelFont){labelFont.value=w.fountainLabelFont||'Inter';labelFont.onchange=e=>{w.fountainLabelFont=e.target.value;save();render()}}let entrance=document.querySelector('#fountainPopEntrance');if(entrance){entrance.value=w.fountainPopEntrance||'pop';entrance.onchange=e=>{w.fountainPopEntrance=e.target.value;save()}}let test=document.querySelector('#testFountainPop');if(test)test.onclick=()=>triggerLikeFountainPop({count:w.fountainMinLikes||1,__test:true,__id:w.id});let replay=document.querySelector('#lfReplay');if(replay)replay.onclick=()=>{let el=document.querySelector(`[data-id="${w.id}"]`);if(!el)return;el.classList.remove('lf-enter','lf-paused');void el.offsetWidth;el.classList.add('lf-enter');let pauseBtn=document.querySelector('#lfPause');if(pauseBtn)pauseBtn.textContent='⏸ Pausa'};let pause=document.querySelector('#lfPause');if(pause)pause.onclick=()=>{let el=document.querySelector(`[data-id="${w.id}"]`);if(!el)return;let nowPaused=el.classList.toggle('lf-paused');pause.textContent=nowPaused?'▶ Fortsätt':'⏸ Pausa'};let reset=document.querySelector('#lfReset');if(reset)reset.onclick=()=>{let el=document.querySelector(`[data-id="${w.id}"]`);if(!el)return;el.classList.remove('lf-enter','lf-paused');let pauseBtn=document.querySelector('#lfPause');if(pauseBtn)pauseBtn.textContent='⏸ Pausa'};document.querySelectorAll('.lf-preset-card').forEach(card=>{card.onclick=()=>{applyLikeFountainPreset(w,card.dataset.preset);save();render();toast(LIKE_FOUNTAIN_PRESETS[card.dataset.preset].name+' tillämpat')}})};
const fountainLikeAccum={};const fountainLikerPool={};function lfPushLiker(widgetId,avatarUrl){if(!avatarUrl)return;let pool=fountainLikerPool[widgetId]||(fountainLikerPool[widgetId]=[]);if(pool[0]===avatarUrl)return;pool.unshift(avatarUrl);if(pool.length>8)pool.length=8}
function lfUpdateLiveLabel(w){let el=document.querySelector(`[data-id="${w.id}"]`);if(!el)return;let userEl=el.querySelector('.lf-label-user'),countEl=el.querySelector('.lf-label-count'),avatarEl=el.querySelector('.lf-avatar');if(userEl)userEl.textContent='@'+(w.fountainUser||'Alex');if(countEl)countEl.textContent=lfFormatCount(w.fountainLikeCount??98700);if(avatarEl&&w.profileImage)avatarEl.src=VyraSafe.src(w.profileImage)}
/* PER WIDGET (2026-10-19, panelspec 2.4 adaptern 'fontan'): kropparna i de tre lagren nedan (popen, pulsen och
   hjartana som slapps) ar brutna ut till lfPopPa/lfPulsPa/lfSlappPa(w, …). Triggerna anropar dem for varje
   widget i state precis som forut — livet ar oforandrat. ▶ Testa widget anropar dem for KLONEN (som aldrig
   finns i state.widgets, sa triggern sjalv hade inte natt den) med __test, som aldrig skriver pa w eller sparar. */
function triggerLikeFountainPop(event={}){let amount=+(event.count||event.points||event.value||1);state.widgets.filter(w=>w.type==='templateLikeFountain'&&!w.vyraTema).forEach(w=>{if(event.__id&&event.__id!==w.id)return;lfPopPa(w,event,amount)})}
/* INGEN save() PER LIKE (2026-11-19). Funktionen skrev tittare, profilbild och likesumma på widgeten och
 * kallade save() för varje like med användarnamn. save() skriver HELA layouten, och cloud-sync.js skickar
 * den till molnet 0,5 s senare — så en ström på ~1 like per 0,86 s (uppmätt 2026-09-06) gav en molnsparning
 * per like, för värden som inte är konfiguration. Samma regel som Top Gift (live-leaderboard.js) och
 * gåvokampanjens räknare (gift-event-images.js): livevärdet ligger kvar på widgeten i minnet och följer med
 * nästa riktiga sparning, men ett like ändrar aldrig layouten av sig självt.
 * Följd: efter en omladdning visar etiketten tittaren från nästa like i stället för den sparade. */
function lfPopPa(w,event,amount){{if(!event.__test&&(event.username||event.profileImage)){w.fountainUser=event.username||w.fountainUser;w.profileImage=event.profileImage||(event.username?'assets/images/test-profile.svg':w.profileImage);w.fountainLikeCount=(+w.fountainLikeCount||0)+amount;lfPushLiker(w.id,event.profileImage);lfUpdateLiveLabel(w)}let min=Math.max(1,w.fountainMinLikes||1);if(!event.__test){fountainLikeAccum[w.id]=(fountainLikeAccum[w.id]||0)+amount;if(fountainLikeAccum[w.id]<min)return;fountainLikeAccum[w.id]-=min}let el=document.querySelector(`[data-id="${w.id}"] .fountain-pop`);if(!el)return;let allTypes=[['fountainPopBurst','♥','#ff3c88'],['fountainPopSparkle','✦','#ffe14d'],['fountainPopMiniHearts','♥','#ff86bd'],['fountainPopStars','★','#ffd23c'],['fountainPopConfetti','▮','#4fd8ff'],['fountainPopFirework','✺','#b94cff']],types=allTypes.filter(([key])=>w[key]!==false),showRing=w.fountainPopRing!==false,count=Math.max(4,Math.min(40,w.fountainParticleCount||10)),size=w.fountainParticleSize||18,speed=w.fountainParticleSpeed||200,parts=[];if(showRing)parts.push(`<b class="fp-ring" style="--c:#ffffff"></b>`);types.forEach(([key,glyph,color],ti)=>{for(let i=0;i<count;i++){let a=(i/count)*360+ti*11;parts.push(`<i style="--a:${a}deg;--d:${(60+i%6*10)*(speed/200)}px;--c:${color};--size:${size}px">${glyph}</i>`)}});el.innerHTML=parts.join('');el.classList.remove('play');clearTimeout(el._fpTimer);/* Omstart utan tvingad layout: se lfPulsPa. Förut en `void el.offsetWidth` direkt efter innerHTML — alltså en layout för upp till 60 nya element, per like (uppmätt 11 ms). */const popKlass='fountain-pop play ws-anim-'+(w.fountainPopEntrance||'pop'),popMs=(w.fountainPopDuration||1.6)*1000;lfNastaRuta(()=>{if(!el.isConnected)return;el.className=popKlass;clearTimeout(el._fpTimer);el._fpTimer=setTimeout(()=>el.classList.remove('play'),popMs)})}}
const lfBaseTriggerLikeFountainPop=triggerLikeFountainPop;
// PULSEN OCH NIVAN AR TVA OLIKA SAKER — och en enda timer skotte bada fram till 2026-09-06.
//
// `lf-live-react` driver lfLiveBreath (0,9 s i studio.css) och ska starta om vid VARJE like.
// `lf-live-low/mid/high` sager hur intensiv strommen ar just nu och ska leva sa lange strommen
// gor det. Bada slacktes av samma setTimeout pa 900 ms.
//
// UPPMATT i en skarp sandning 2026-09-06 (4 651 likes over 109 minuter): medianavstandet mellan
// tva likes-handelser ar 857 ms. Timern lag pa 900 ms. De ligger inom 5 % av varandra, sa
// 2 198 av 4 650 luckor (47,3 %) var LANGRE an timern — widgeten slocknade och tandes igen
// nastan varannan like. Det ar den "glapp"-effekt David sag i overlayen. #369
//
// Ett prov hittar den inte: den kraver att takten ligger NARA timern. Tatare likes (p10 = 2 ms)
// ger konstant sken, glesare ger mest slackt. Just den publikstorleken ramnade mitt i.
//
// HALLTIDEN ligger over p90 (2 491 ms) med marginal. Da faller andelen slackta luckor fran
// 47 % till under 10 %, och nivan overlever en normal paus utan att overleva en riktig tystnad.
const LF_PULS_MS=900,LF_HALL_MS=3000;
triggerLikeFountainPop=function(event={}){
  let amount=Math.max(1,+(event.count||event.points||event.value||1));
  state.widgets.filter(w=>w.type==='templateLikeFountain'&&!w.vyraTema).forEach(w=>{
    if(event.__id&&event.__id!==w.id)return;
    lfPulsPa(w,amount);
  });
  return lfBaseTriggerLikeFountainPop(event);
};
// Kör fn två bildrutor senare (utan requestAnimationFrame, t.ex. i jsdom, direkt). Två, inte en: en enda rAF körs i SAMMA bildruta
// som händelsen, före stilberäkningen, och då hinner webbläsaren aldrig se att klassen togs bort.
function lfNastaRuta(fn){if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>requestAnimationFrame(fn));else fn()}
function lfPulsPa(w,amount){
  {
    let root=document.querySelector(`[data-id="${w.id}"]`);
    if(!root)return;
    let level=amount>=100?'high':amount>=20?'mid':'low';
    // PULSEN: bara react-klassen rivs och satts om. Den tvingade reflowen behovs for att
    // starta om CSS-animationen, men den galler nu ETT element-tillstand, inte fyra.
    root.classList.remove('lf-live-react');
    clearTimeout(root._lfPulsTimer);
    // OMSTART UTAN TVINGAD LAYOUT (2026-11-19). Klassen lades tillbaka direkt efter en `void root.offsetWidth`, som tvingar
    // webbläsaren att räkna ut hela layouten efter allt som skrivits i samma händelse: uppmätt 12 ms per like i Chromium, ~25 ms
    // när andra widgetar ligger i samma sida. Klassen läggs i stället tillbaka två bildrutor senare (lfNastaRuta), då bildrutan
    // däremellan hunnit rita utan den — och animationen startar om utan att något läser layout.
    const boost=String(Math.min(2.4,1+Math.log10(amount+1)*.42));
    lfNastaRuta(()=>{
      if(!root.isConnected)return;
      root.style.setProperty('--lf-live-boost',boost);
      root.classList.add('lf-live-react');
      clearTimeout(root._lfPulsTimer);
      root._lfPulsTimer=setTimeout(()=>root.classList.remove('lf-live-react'),LF_PULS_MS);
    });
    // NIVAN: rors bara nar den faktiskt andras, sa en jamn strom inte byter klass i onodan.
    if(!root.classList.contains('lf-live-'+level)){
      root.classList.remove('lf-live-low','lf-live-mid','lf-live-high');
      root.classList.add('lf-live-'+level);
    }
    clearTimeout(root._lfLiveTimer);
    root._lfLiveTimer=setTimeout(()=>root.classList.remove('lf-live-low','lf-live-mid','lf-live-high'),LF_HALL_MS);
  }
}
// En Like Fountain ska ha en tydlig rörelse: DOM-fontänen och dess korta pop vid
// ett like. Det tidigare canvas-lagret ritade ytterligare hjärtan ovanpå samma
// händelse och såg ut som en andra fontän i sändning.
// LIKES SOM SLÄPPER HJÄRTAN (2026-10-05). Förut loopade fontänen samma ström i OBS oavsett om
// någon tappade; ett like syntes bara som en puls. Nu klonar varje like-paket hjärtan ur
// förhandsströmmen (de har redan bana, färg och storlek från lfMotionVars) och spelar dem EN gång.
// Kön släpper ett hjärta var 140:e ms, med ett tak för hjärtan och profilbilder i luften samtidigt.
// STJÄRNLÄGE: ett paket på fountainStarLikes (25) eller fler gör tittarens bild större med
// guldring och skickar den tre gånger i rad — en tydlig serie.
const LF_SLAPP={};
function lfSlappLikes(event={}){
  let amount=Math.max(1,+(event.count||event.points||event.value||1));
  state.widgets.filter(w=>w.type==='templateLikeFountain'&&w.fountainDesign!=='portal'&&!w.vyraTema).forEach(w=>{
    if(event.__id&&event.__id!==w.id)return;
    lfSlappPa(w,event,amount);
  });
}
function lfSlappPa(w,event,amount){
  {
    let st=LF_SLAPP[w.id]||(LF_SLAPP[w.id]={slot:0,ko:[],timer:0});
    let pic=w.fountainAvatarHearts!==false&&(event.profileImage||(event.__test?'assets/images/test-profile.svg':''));
    pic=pic?VyraSafe.src(pic):'';
    let hjartan=Math.min(8,Math.max(1,Math.round(Math.sqrt(amount)*1.3)));
    let stjarna=!!pic&&amount>=Math.max(5,+w.fountainStarLikes||25);
    if(pic)st.ko.push({bild:pic,stjarna});
    for(let i=0;i<hjartan-(pic?1:0);i++)st.ko.push({});
    if(stjarna){st.ko[st.ko.length-(hjartan>1?hjartan:1)].paus=1000;st.ko.push({bild:pic,stjarna:true,paus:1000},{bild:pic,stjarna:true})}
    if(st.ko.length>40)st.ko.splice(0,st.ko.length-40);
    lfPumpa(w,st);
  }
}
function lfPumpa(w,st){
  if(st.timer)return;
  const steg=()=>{
    st.timer=0;
    let strom=document.querySelector(`[data-id="${w.id}"] .lf-stream`);
    if(!strom){st.ko.length=0;return}
    let mallar=[...strom.querySelectorAll('.lf-p-heart:not(.lf-live)')];
    if(!mallar.length||!st.ko.length)return;
    let iLuften=strom.querySelectorAll('.lf-live').length,tak=Math.max(6,Math.min(40,w.fountainCount||18));
    if(iLuften<tak){
      var sak;sak=st.ko.shift();let bilder=strom.querySelectorAll('.lf-live.lf-p-heart-avatar').length;
      if(sak.bild&&!sak.stjarna&&bilder>=Math.max(1,w.fountainMaxAvatars||4))sak={};
      let mall=mallar[st.slot++%mallar.length],el=mall.cloneNode(true);
      el.classList.add('lf-live');el.style.setProperty('--delay','0s');el.style.setProperty('--lf-sway-delay','0s');
      el.querySelectorAll('.lf-p-heart-avatar-img').forEach(i=>i.remove());el.classList.remove('lf-p-heart-avatar','lf-star');
      if(sak.bild){let img=document.createElement('img');img.className='lf-p-heart-avatar-img';img.alt='';img.src=sak.bild;el.prepend(img);el.classList.add('lf-p-heart-avatar');if(sak.stjarna)el.classList.add('lf-star')}
      let bort=()=>el.remove();
      el.addEventListener('animationend',e=>{if(e.target===el&&/Rise$/.test(e.animationName))bort()});
      setTimeout(bort,(parseFloat(getComputedStyle(el).getPropertyValue('--dur'))||w.fountainSpeed||5)*1400+800);
      strom.appendChild(el);
    }
    if(st.ko.length)st.timer=setTimeout(steg,sak&&sak.paus||140);
  };
  st.timer=setTimeout(steg,0);
}
const lfPulsTrigger=triggerLikeFountainPop;
triggerLikeFountainPop=function(event={}){try{lfSlappLikes(event)}catch(e){}return lfPulsTrigger(event)};
window.triggerLikeFountainPop=triggerLikeFountainPop;
// ▶ Testa widget (vyra-fontan-panel.js): ETT like-paket pa EN klassisk fontan, i samma ordning som
// triggern — hjartan slapps, pulsen, popen. Alltid __test: inget skrivs pa w, inget sparas, ingen
// ackumulering mot Minsta like-värde. glom() tar bort det testet lamnat efter sig for widgetens id.
window.VyraLikeFountain={
  spelaPa(w,event={}){
    if(!w||w.type!=='templateLikeFountain'||w.fountainDesign==='portal')return false;
    let e=Object.assign({},event,{__test:true,__id:w.id}),antal=Math.max(1,+(e.count||1));
    try{lfSlappPa(w,e,antal)}catch(_){}
    lfPulsPa(w,antal);
    lfPopPa(w,e,+(e.count||1));
    return true;
  },
  glom(w){
    if(!w)return;
    let st=LF_SLAPP[w.id];if(st){clearTimeout(st.timer);st.ko.length=0;delete LF_SLAPP[w.id]}
    let root=document.querySelector(`[data-id="${w.id}"]`);
    if(root){clearTimeout(root._lfPulsTimer);clearTimeout(root._lfLiveTimer);let pop=root.querySelector('.fountain-pop');if(pop)clearTimeout(pop._fpTimer)}
  },
  koLangd(id){let st=LF_SLAPP[id];return st?st.ko.length:0}
};

// Premium organic movement layer for Like Fountain.
// Kept additive so the existing widget, live-event routing and theme presets remain intact.
const LIKE_FOUNTAIN_MOTIONS={
  organic:{name:'Naturligt flöde',description:'Mjuka individuella bågar',icon:'∿'},
  breeze:{name:'Mjuk bris',description:'Lugn vind åt sidan',icon:'≈'},
  spiral:{name:'Spiralblom',description:'Växlande S-kurvor',icon:'◌'},
  bloom:{name:'Hjärtbukett',description:'Öppnar sig som en bukett',icon:'♡'},
  firefly:{name:'Eldflugor',description:'Mjuk svävande rörelse',icon:'✦'},
  cascade:{name:'Hjärtkaskad',description:'Hjärtformation utan profilbild',icon:'♡'},
  pulse:{name:'Neonsken',description:'Glöden pulserar lugnt',icon:'◉'},
  pixel:{name:'Pixelhopp',description:'Hoppar i steg som ett arkadspel',icon:'▦'},
  bubble:{name:'Svävande bubblor',description:'Bred gungning, spricker högst upp',icon:'○'},
  ghost:{name:'Spökflimmer',description:'Tonar in och ut på vägen',icon:'◌'},
  flip:{name:'Origamivändning',description:'Viks runt medan det stiger',icon:'◇'}
};
function lfMotionNoise(seed){let x=Math.sin(seed*12.9898+78.233)*43758.5453;return (x-Math.floor(x))*2-1}
function lfMotionVars(w,index){
  let mode=w.fountainMotion||'organic',portrait=w.fountainOrientation==='portrait';
  let spread=Math.max(12,Math.min(portrait?82:190,(w.fountainDrift??(portrait?12:24))*(portrait?3.1:4.6)),(w.width||(portrait?260:620))*.34);
  let a=lfMotionNoise(index+1),b=lfMotionNoise(index+17),c=lfMotionNoise(index+43);
  let lane=(((index*4)%9)-4)/4,side=Math.abs(lane)<.08?(a<0?-1:1):Math.sign(lane);
  let x1,x2,x3;
  if(mode==='breeze'){
    let wind=(w.fountainBreezeDirection||1)*(portrait?34:72);
    x1=lane*spread*.5+wind*.15+b*3;x2=lane*spread*.7+wind*.5+c*4;x3=lane*spread*.86+wind*.8+a*5;
  }else if(mode==='spiral'){
    let turn=(index%2?1:-1)*(portrait?1:.9);
    x1=lane*spread*.5+turn*spread*.16;x2=lane*spread*.72-turn*spread*.16;x3=lane*spread*.9+turn*spread*.12;
  }else if(mode==='bloom'){
    x1=lane*spread*.35+b*3;x2=lane*spread*1.02+c*4;x3=lane*spread*.84+a*4;
  }else if(mode==='cascade'){
    x1=a*spread*.12;x2=b*spread*.18;x3=c*spread*.22;
  }else if(mode==='firefly'){
    x1=lane*spread*.5+a*spread*.12;x2=lane*spread*.72-a*spread*.14;x3=lane*spread*.9+c*spread*.12;
  }else{
    x1=lane*spread*.55+b*3;x2=lane*spread*.68+c*4;x3=lane*spread*.94+b*5;
  }
  let lift1=.36+b*.012,lift2=.76+c*.012,rot1=Math.round(a*4),rot2=Math.round(b*5),rot3=Math.round(c*4);
  return `--lf-x1:${x1.toFixed(1)}px;--lf-x2:${x2.toFixed(1)}px;--lf-x3:${x3.toFixed(1)}px;--lf-lift1:${lift1.toFixed(3)};--lf-lift2:${lift2.toFixed(3)};--lf-r1:${rot1}deg;--lf-r2:${rot2}deg;--lf-r3:${rot3}deg;--lf-breathe:${(0.7+Math.abs(a)*.08).toFixed(2)};--lf-sway:${(2+Math.abs(c)*1.5).toFixed(1)}px;--lf-tilt:${(2+Math.abs(b)*2.5).toFixed(1)}deg;--lf-sway-dur:${(2.4+Math.abs(a)*1).toFixed(2)}s;--lf-sway-delay:${(-Math.abs(b)*2.3).toFixed(2)}s;`;
}
const lfOrganicBaseHtml=likeFountainHtml;
function lfSelectedEffectClasses(w){
  return [
    ['fountainPopBurst','lf-fx-burst'],
    ['fountainPopSparkle','lf-fx-sparkle'],
    ['fountainPopMiniHearts','lf-fx-mini'],
    ['fountainPopStars','lf-fx-stars'],
    ['fountainPopConfetti','lf-fx-confetti'],
    ['fountainPopFirework','lf-fx-firework'],
    ['fountainPopRing','lf-fx-ring']
  ].filter(([key])=>w[key]!==false).map(([,className])=>className).join(' ');
}
function lfSyncEffectClasses(w){
  let root=document.querySelector(`[data-id="${w.id}"]`),all=['lf-fx-burst','lf-fx-sparkle','lf-fx-mini','lf-fx-stars','lf-fx-confetti','lf-fx-firework','lf-fx-ring'];
  if(!root)return;
  root.classList.remove(...all);
  let selectedEffects=lfSelectedEffectClasses(w);
  if(selectedEffects)root.classList.add(...selectedEffects.split(' '));
}
function lfHeartFormationHtml(){
  let points=Array.from({length:34},(_,i)=>{let t=Math.PI*2*i/34,x=16*Math.pow(Math.sin(t),3),y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t),left=50+x*1.18,top=70-y*4.1;return `<i style="--hx:${left.toFixed(2)}%;--hy:${top.toFixed(1)}px;--hd:${(-i*.11).toFixed(2)}s"></i>`}).join('');
  return `<div class="lf-heart-formation" aria-hidden="true">${points}<b class="lf-cascade-jewel lf-jewel-1">♥</b><b class="lf-cascade-jewel lf-jewel-2">♥</b><b class="lf-cascade-jewel lf-jewel-3">♥</b></div>`;
}
likeFountainHtml=function(w){
  let html=lfOrganicBaseHtml(w),mode=LIKE_FOUNTAIN_MOTIONS[w.fountainMotion]?w.fountainMotion:'organic',index=0;
  let preset=LIKE_FOUNTAIN_PRESETS[w.fountainPreset]?LIKE_FOUNTAIN_PRESETS[w.fountainPreset].id:'classic';
  html=html.replace('class="widget like-fountain','class="widget like-fountain lf-preset-'+preset+' lf-motion-'+mode+' '+lfSelectedEffectClasses(w));
  if(mode==='cascade'){
    html=html.replace(/<img class="lf-p-heart-avatar-img"[^>]*>/g,'').replace(/ lf-p-heart-avatar/g,'');
    html=html.replace('<div class="fountain-pop">',lfHeartFormationHtml()+'<div class="fountain-pop">');
  }
  return html.replace(/class="lf-p ([^"]+)" style="/g,(all,classes)=>`class="lf-p ${classes}" style="${lfMotionVars(w,index++)}`);
};
function lfMotionCards(w){return `<div class="property-group"><h4>RÖRELSESTIL</h4><p class="lf-motion-help">Organiska banor med individuell variation – inga raka robotloopar. Widgetens bakgrund är alltid transparent.</p><div class="lf-motion-grid">${Object.keys(LIKE_FOUNTAIN_MOTIONS).map(key=>{let m=LIKE_FOUNTAIN_MOTIONS[key];return `<button type="button" class="lf-motion-card${(w.fountainMotion||'organic')===key?' selected':''}" data-motion="${key}"><i>${m.icon}</i><span><b>${m.name}</b><small>${m.description}</small></span><em>✓</em></button>`}).join('')}</div><label class="range-label lf-size-control">Widgetstorlek <b>${Math.round((w.widgetScale||1)*100)}%</b><input id="fountainWidgetScale" type="range" min="50" max="180" value="${Math.round((w.widgetScale||1)*100)}"></label></div>`}
const lfOrganicProps=props;
props=function(){let html=lfOrganicProps(),w=liveWidget(selected);if(!w||w.type!=='templateLikeFountain')return html;return html.replace('<div class="property-group"><h4>PRESET-TEMAN</h4>',lfMotionCards(w)+'<div class="property-group"><h4>PRESET-TEMAN</h4>')};
const lfOrganicBind=bind;
bind=function(){lfOrganicBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateLikeFountain')return;document.querySelectorAll('.lf-motion-card').forEach(card=>{card.onclick=()=>{w.fountainMotion=card.dataset.motion;save();render();toast(LIKE_FOUNTAIN_MOTIONS[w.fountainMotion].name+' aktiverad')}});let scale=document.querySelector('#fountainWidgetScale');if(scale)scale.onchange=e=>{w.widgetScale=+e.target.value/100;save();render();toast('Widgetstorlek '+e.target.value+'%')}};

/* Like Fountain has no Top Liker UI. Pop choices sync their classes when toggled.
   KRYSSRUTORNA SPELAR INGET TEST LANGRE (2026-10-19, panelspec 2.5): en andring av en pop-effekt kor
   ingen pop pa den riktiga widgeten. Effekten provas med ▶ Testa widget, som spelar pa en klon. */
const lfVerifiedPopBind=bind;
bind=function(){
  lfVerifiedPopBind();
  if(view!=='editor')return;
  let w=liveWidget(selected);
  if(!w||w.type!=='templateLikeFountain')return;
  ['fountainPopBurst','fountainPopSparkle','fountainPopMiniHearts','fountainPopStars','fountainPopConfetti','fountainPopFirework','fountainPopRing'].forEach(key=>{
    let control=document.querySelector('#'+key);
    if(!control)return;
    control.onchange=e=>{
      w[key]=e.target.checked;
      save();
      lfSyncEffectClasses(w);
    };
  });
  let test=document.querySelector('#testFountainPop');
  if(test)test.onclick=()=>{
    triggerLikeFountainPop({count:w.fountainMinLikes||1,__test:true,__id:w.id});
    toast('POP-effekten testas på canvasen');
  };
};

// Shared "Video per nivå (1-50)" editor for Fan Level Up and Gifter Level Up — a streamer can
// assign a distinct video to a specific level so e.g. level 25 plays something different from
// level 10, matching TikControl's "Single video vs Per level 1-50" pattern (see
// [[vyra_competitor_overlay_analysis]]). Levels with no assigned video keep showing the existing
// HTML/CSS template exactly as before — this is purely additive, off by default (levelVideoMode
// unset). prefix distinguishes the two widgets' DOM ids ('fan'/'gifter'); only one editor is ever
// rendered at a time (whichever widget type is selected), so the ids never collide in practice.
function levelVideoEditor(w,prefix){
  let entries=Object.entries(w.levelVideos||{}).map(([lvl,url])=>[+lvl,url]).sort((a,b)=>a[0]-b[0]);
  return `<div class="property-group level-video-editor"><h4>VIDEO PER NIVÅ (1-50)</h4><div class="switch-row one"><label><input id="${prefix}LevelVideoMode" type="checkbox" ${w.levelVideoMode?'checked':''}> Aktivera video per nivå</label></div><p class="level-video-hint">Lägg till en video för en specifik nivå — den spelas istället för standarddesignen just den nivån. Nivåer utan egen video visar standarddesignen som vanligt.</p><div class="property-grid"><label>Nivå<input id="${prefix}LevelVideoLevel" type="number" min="1" max="50" value="1"></label><label>Video-URL<input id="${prefix}LevelVideoUrl" placeholder="assets/videos/..."></label></div><button type="button" id="${prefix}AddLevelVideo">+ Lägg till video för nivå</button>${entries.length?`<div class="level-video-list">${entries.map(([lvl,url])=>`<div class="level-video-row"><span>Nivå ${lvl} · ${url.split('/').pop()}</span><button type="button" class="vw-ik vw-ik--radera vw-ik--trang" data-remove-level-video="${lvl}" title="Ta bort video för nivå ${lvl}" aria-label="Ta bort video för nivå ${lvl}">${VW_IK.radera}</button></div>`).join('')}</div>`:''}</div>`;
}
function bindLevelVideoEditor(w,prefix){
  let mode=document.querySelector('#'+prefix+'LevelVideoMode');
  if(mode)mode.onchange=e=>{w.levelVideoMode=e.target.checked;save();render()};
  let addBtn=document.querySelector('#'+prefix+'AddLevelVideo');
  if(addBtn)addBtn.onclick=()=>{
    let lvl=+document.querySelector('#'+prefix+'LevelVideoLevel').value,url=document.querySelector('#'+prefix+'LevelVideoUrl').value.trim();
    if(!lvl||lvl<1||lvl>50||!url){toast('Ange en nivå 1-50 och en video-URL');return}
    w.levelVideos=w.levelVideos||{};
    w.levelVideos[lvl]=url;
    save();render();
    toast('Video kopplad till nivå '+lvl);
  };
  document.querySelectorAll('[data-remove-level-video]').forEach(btn=>btn.onclick=()=>{
    delete w.levelVideos[btn.dataset.removeLevelVideo];
    save();render();
  });
}
function playLevelVideo(w,box,levelUtifran){
  /* Nivan kommer numera utifran vid en riktig level-up - widgetens egen fanLevel ar bara
     forhandsvisningens varde och skrivs inte langre over av live-data. */
  let level=levelUtifran||(w.type==='templateFanLevel'?w.fanLevel:w.gifterLevel);
  let url=w.levelVideoMode&&w.levelVideos?.[level];
  if(!url)return;
  let video=box.querySelector('.level-up-video');
  if(!video)return;
  video.src=url;
  video.currentTime=0;
  video.play().catch(()=>{});
  box.classList.add('playing-level-video');
}

// Fan Level Up alert.
const fanLevelThemes={gold:['#ff8a20','#ffd36b'],neon:['#ff3ac8','#a74cff'],ice:['#29cfff','#b9f5ff'],emerald:['#35e783','#baffd4'],fire:['#ff3c24','#ffb52d'],sakura:['#ff6fa8','#ffd9e8'],storm:['#6d7bff','#d6dbff'],royal:['#c79bff','#f0e2ff']};
/* Nivahojningen, fran -> till. Saknas en fran-niva anvands niva-1, sa forhandsvisningen i
   editorn visar samma form som en riktig level-up i stallet for en ensam siffra. Vid niva 1 finns
   ingen lagre niva att komma fran, och da visas bara siffran. Spannet ar 1-50 overallt. */
function fanNivaer(w){const till=Math.max(1,Math.min(50,Math.round(VyraSafe.num(w.fanLevel,12))||1));
  const rått=w.fanFromLevel==null?till-1:Math.round(Number(w.fanFromLevel));
  const fran=Number.isFinite(rått)?Math.max(1,Math.min(50,rått)):till;
  return{fran,till,hojning:fran<till}}
function fanNivaText(w){const n=fanNivaer(w);return n.hojning?`${n.fran} → ${n.till}`:String(n.till)}
function fanNivaHtml(w){const n=fanNivaer(w);return n.hojning
  ?`<b class="fan-level-from">${n.fran}</b><i class="fan-level-arrow">→</i><b class="fan-level-to">${n.till}</b>`
  :`<b class="fan-level-to">${n.till}</b>`}
// Referensen visar @anvandarnamn. Bar namnet redan ett snabel-a laggs inget till, sa att
// den som skrivit @NOVA sjalv inte far @@NOVA.
function fanNamnHtml(w){const n=VyraSafe.text(w.fanName,'HeartRiser');return n.trim().startsWith('@')?n:'@'+n}
/* ÄRV FÄRGSCHEMA: TEXTFÄRGEN (panelspecifikationen 4.2). Fan Level Up, Gifter Level Up och Follower
   Spotlight tar färgschemats textfärg i rubriken och namnet när arvet är på (vyra-alert-panel.js listar
   den under "Ärver: …"). Inline med !important: modellernas egna textfärger står i studio.css och
   premium-final.css. Arvet av = ingen stil alls, så en widget utan arv ritas som förut. */
function alertTextfarg(w){const f=bk(w,'','text','');return f?` style="color:${VyraSafe.text(f)}!important"`:''}
function fanLevelHtml(w){let colors=fanLevelThemes[w.fanTheme||'gold'];return `<div class="widget fan-level-up fan-${w.fanTheme||'gold'} fan-layout-${w.fanLayout||'hero'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||260}px;--fan:${bk(w,w.fanColor,'highlight',colors[0])};--fan-light:${bk(w,w.fanLight,'secondaryText',colors[1])};zoom:${w.widgetScale||1}"><div class="fan-rising-hearts"><i>♥</i><i>♥</i><i>♥</i></div><div class="fan-wing left"></div><div class="fan-burst"><img src="assets/images/heart-character.png?v=1"><i></i></div><div class="fan-wing right"></div><div class="fan-pulse-line"></div><div class="fan-profile"><img src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"><i class="fan-ring"></i></div><div class="fan-level-pill">${w.fanLevelLabel||'LV.'} ${fanNivaer(w).till}</div><div class="fan-ribbon"><span>FANNIVÅ ${fanNivaer(w).till}</span></div><h2${alertTextfarg(w)}>${w.fanHeadline||'NY FANNIVÅ'}</h2><h3${alertTextfarg(w)}>${fanNamnHtml(w)}</h3><p>${w.fanMessage||'reached a new level'} <span>♥</span></p><video class="level-up-video" muted playsinline></video>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const fanLevelWh=wh;wh=function(w){return w.type==='templateFanLevel'?fanLevelHtml(w):fanLevelWh(w)};
const fanLevelProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateFanLevel')return fanLevelProps();let colors=fanLevelThemes[w.fanTheme||'gold'];return `<h3>NY FANNIVÅ</h3><div class="template-badge">REDIGERBAR ALERT</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>INNEHÅLL</h4><label>Rubrik<input id="fanHeadline" value="${w.fanHeadline||'NY NIVÅ'}"></label><label>Nivåtext<input id="fanLevelLabel" value="${w.fanLevelLabel||'FANNIVÅ'}"></label><label>Nivå<input id="fanLevel" type="number" min="1" max="50" value="${VyraSafe.num(w.fanLevel,12)}"></label><label>Namn<input id="fanName" value="${VyraSafe.text(w.fanName,'HeartRiser')}"></label><label>Meddelande<input id="fanMessage" value="${w.fanMessage||'Fan level up!'}"></label><label>Profilbild<input id="fanProfile" value="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></label></div><div class="property-group"><h4>DESIGN</h4><label>Tema<select id="fanTheme">${Object.keys(fanLevelThemes).map(t=>`<option value="${t}">${t[0].toUpperCase()+t.slice(1)}</option>`).join('')}</select></label><div class="color-grid"><label>Huvudfärg<input id="fanColor" type="color" value="${w.fanColor||colors[0]}" ${w.inheritBrandKit?'disabled':''}></label><label>Ljus färg<input id="fanLight" type="color" value="${w.fanLight||colors[1]}" ${w.inheritBrandKit?'disabled':''}></label></div>${bkCheckbox(w)}</div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||260}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const fanLevelBind=bind;bind=function(){fanLevelBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateFanLevel')return;let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};set('#fanHeadline','fanHeadline');set('#fanLevelLabel','fanLevelLabel');set('#fanLevel','fanLevel',true);set('#fanName','fanName');set('#fanMessage','fanMessage');set('#fanProfile','profileImage');set('#fanColor','fanColor');set('#fanLight','fanLight');set('#fanLayout','fanLayout');bkBind(w);let theme=document.querySelector('#fanTheme'),layout=document.querySelector('#fanLayout');if(theme){theme.value=w.fanTheme||'gold';theme.onchange=e=>{w.fanTheme=e.target.value;let c=fanLevelThemes[w.fanTheme];w.fanColor=c[0];w.fanLight=c[1];save();render()}}if(layout)layout.value=w.fanLayout||'hero'};
const fanModelProps=props;props=function(){let html=fanModelProps(),w=liveWidget(selected);if(!w||w.type!=='templateFanLevel')return html;return html.replace('<div class="property-group"><h4>INNEHÅLL</h4>','<div class="property-group"><h4>INNEHÅLL</h4><label>Modell<select id="fanLayout"><option value="hero">Modell 1 · Hjältekort</option><option value="stack">Modell 2 · Fanstapel</option><option value="heartbeat">Modell 3 · Hjärtslag</option><option value="badgereveal">Modell 4 · Fanmärket</option><option value="loyalty">Modell 5 · Lojalitetsring</option><option value="hearts">Modell 6 · Stigande hjärtan</option><option value="ribbon">Modell 7 · Välkomstband</option><option value="duo">Modell 8 · Fanduo</option><option value="ascend">Modell 9 · Uppstigning</option><option value="heartreveal">Modell 10 · Hjärtat öppnas</option><option value="heartgift">Modell 11 · Hjärtats gåva</option><option value="goldenstage">Modell 12 · Guldscenen</option><option value="heartlift">Modell 13 · Hjärtlyft</option><option value="luminous">Modell 14 · Lysande</option></select></label>')};
const fanLevelCatalog=bind;bind=function(){fanLevelCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-fan-level]'))return;let section=document.createElement('section');section.dataset.fanLevel='1';section.className='fan-level-template-section';let flLayouts=[['hero','Hjältekort'],['stack','Fanstapel'],['heartbeat','Hjärtslag'],['badgereveal','Fanmärket'],['loyalty','Lojalitetsring'],['hearts','Stigande hjärtan'],['ribbon','Välkomstband'],['duo','Fanduo'],['ascend','Uppstigning'],['heartreveal','Hjärtat öppnas'],['heartgift','Hjärtats gåva'],['goldenstage','Guldscenen'],['heartlift','Hjärtlyft'],['luminous','Lysande']];section.innerHTML='<h4>NY FANNIVÅ · 14 MODELLER</h4>'+flLayouts.map(([layout,label])=>`<button data-fan-layout="${layout}"><i>♛</i><span><b>Ny fannivå · ${label}</b><small>Nivå · namn · profilbild</small></span></button>`).join('');catalog.prepend(section);section.querySelectorAll('button').forEach(b=>{const layout=b.dataset.fanLayout,catalogKey='catalog:fanlevel:layout:'+layout;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets.push(created);selected=id;save();render();toast('Ny fannivå · '+layout+' skapad')}})};
const fanTriggerProps=props;props=function(){let html=fanTriggerProps(),w=liveWidget(selected);if(!w||w.type!=='templateFanLevel')return html;let trigger=`<div class="property-group fan-trigger-editor"><h4>TRIGGER</h4><div class="switch-row one"><label><input id="fanTeamOnly" type="checkbox" ${w.fanTeamOnly===false?'':'checked'}> Endast teammedlemmar</label><label><input id="fanAutoTrigger" type="checkbox" ${w.autoTrigger===false?'':'checked'}> Automatisk trigger</label></div><label>Minsta nivå<input id="fanMinLevel" type="number" min="1" max="50" value="${w.minLevel||1}"></label><label class="range-label">Visningstid <b>${w.fanDuration||6} sek</b><input id="fanDuration" type="range" min="2" max="15" value="${w.fanDuration||6}"></label><button id="testFanLevel" type="button">▶ Testa level up</button><small>Visas av sig själv när TikTok skickar en ny fannivå.</small></div>${levelVideoEditor(w,'fan')}`;return html.replace('<button class="delete" id="del">',trigger+'<button class="delete" id="del">')};
const fanTriggerBind=bind;bind=function(){fanTriggerBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateFanLevel')return;let team=document.querySelector('#fanTeamOnly'),duration=document.querySelector('#fanDuration'),test=document.querySelector('#testFanLevel'),minLevel=document.querySelector('#fanMinLevel'),autoTrigger=document.querySelector('#fanAutoTrigger');if(team)team.onchange=e=>{w.fanTeamOnly=e.target.checked;save()};if(autoTrigger)autoTrigger.onchange=e=>{w.autoTrigger=e.target.checked;save()};if(minLevel)minLevel.onchange=e=>{w.minLevel=+e.target.value;save()};if(duration)duration.onchange=e=>{w.fanDuration=+e.target.value;save();render()};if(test)test.onclick=()=>triggerFanLevelUp({name:w.fanName,level:w.fanLevel,profileImage:w.profileImage,isTeamMember:true,__test:true});bindLevelVideoEditor(w,'fan')};
/* Riktad DOM-patchning i stallet for save()+render(). Forr skrevs fanName, fanLevel och
   profileImage rakt pa widgeten och sparades - live-data blev alltsa persistent mellan sandningar,
   och hela canvasen byggdes om per alert. Nu ror triggern bara noderna i den redan ritade widgeten,
   och den sparade layouten ar orord. fromLevel/level kommer fran fan-level-session.js. */
function fanPatcha(box,d,w){const bild=box.querySelector('.fan-profile img');if(bild&&d.profileImage)bild.src=VyraSafe.src(d.profileImage);
  const namn=box.querySelector('h3');if(namn&&d.name)namn.textContent=d.name;
  const vy={fanLevel:d.level,fanFromLevel:d.fromLevel,fanLevelLabel:w.fanLevelLabel};
  const pill=box.querySelector('.fan-level-pill');if(pill)pill.innerHTML=`${VyraSafe.text(w.fanLevelLabel,'FANNIVÅ')} ${fanNivaHtml(vy)}`;
  const band=box.querySelector('.fan-ribbon span');if(band)band.textContent=`${VyraSafe.text(w.fanLevelLabel,'FANNIVÅ')} ${fanNivaText(vy)}`}
/* EN NOD I TAGET (panelspecifikationen 2.4). fanSpelaPa spelar en level-up på EN låda: triggern
   nedan anropar den för varje Fan Level-widget (via kön, som förut), och ▶ Testa widget anropar den
   för klonens nod (vyra-alert-panel.js). Den filtrerar inte state.widgets, köar inte, skriver inte på
   w och sparar inte. o.setTimeout/o.clearTimeout är testmotorns klocka; utan dem gäller fönstrets,
   uppslagen vid anropet (ett prov som stubbar window.setTimeout ska gälla). */
function fanSpelaPa(box,w,event,o){o=o||{};const satt=o.setTimeout||((f,ms)=>setTimeout(f,ms)),rensa=o.clearTimeout||(id=>clearTimeout(id));const niva=Math.max(1,Math.min(50,Math.round(Number(event.level))||0));fanPatcha(box,{name:event.name,level:niva||VyraSafe.num(w.fanLevel,12),fromLevel:event.fromLevel,profileImage:event.profileImage},w);box.classList.remove('fan-active','fan-exit','playing-level-video');void box.offsetWidth;playLevelVideo(w,box,niva);box.classList.add('fan-active');rensa(box._fanTimer);rensa(box._fanExitTimer);box.style.setProperty('--fan-exit-duration',Math.max(0,(w.fanExitDuration||.5)*1000)+'ms');box._fanTimer=satt(()=>{const exitMs=Math.max(0,(w.fanExitDuration||.5)*1000);box.classList.add('fan-exit');box._fanExitTimer=satt(()=>box.classList.remove('fan-active','fan-exit','playing-level-video'),exitMs)},Math.max(0,(w.fanDuration||6)*1000))}
window.fanSpelaPa=fanSpelaPa;
function triggerFanLevelUp(event={}){let widgets=state.widgets.filter(w=>w.type==='templateFanLevel'&&(w.fanTeamOnly===false||event.isTeamMember!==false));if(!widgets.length)return;const niva=Math.max(1,Math.min(50,Math.round(Number(event.level))||0));widgets.forEach(w=>{if(!event.__test){if(w.autoTrigger===false)return;if(niva&&niva<(w.minLevel||1))return}let box=document.querySelector(`[data-id="${w.id}"]`);if(!box)return;fanSpelaPa(box,w,event)})}
window.triggerFanLevelUp=triggerFanLevelUp;
const fanLevelTestSend=send;send=function(){fanLevelTestSend();let w=state.widgets.find(x=>x.type==='templateFanLevel');if(w)triggerFanLevelUp({name:w.fanName||'HeartRiser',level:(w.fanLevel||12)+1,profileImage:w.profileImage,isTeamMember:true})};

// Gifter Level Up alert.
const gifterLevelThemes={royal:['#9965ff','#e2d6ff'],emerald:['#2ecc71','#c8ffe0'],crimson:['#ff3355','#ffc2cc']};
/* Nivahojningen fran -> till, samma modell som Fan Level Up. Saknas en fran-niva anvands niva-1
   sa editorns forhandsvisning visar samma form som en riktig level-up. Spannet ar 1-50. */
function gifterNivaer(w){const till=Math.max(1,Math.min(50,Math.round(VyraSafe.num(w.gifterLevel,15))||1));
  const ratt=w.gifterFromLevel==null?till-1:Math.round(Number(w.gifterFromLevel));
  const fran=Number.isFinite(ratt)?Math.max(1,Math.min(50,ratt)):till;
  return{fran,till,hojning:fran<till}}
function gifterNivaText(w){const n=gifterNivaer(w);return n.hojning?`${n.fran} → ${n.till}`:String(n.till)}
// Referensen visar @anvandarnamn. Ett redan skrivet @ dubbleras inte.
function gifterNamnHtml(w){const n=VyraSafe.text(w.gifterName,'ThunderGifter');return n.trim().startsWith('@')?n:'@'+n}
function gifterLevelHtml(w){return `<div class="widget gifter-level-up gifter-layout-${w.gifterLayout||'profile'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||270}px;--gifter:${bk(w,w.gifterColor,'highlight','#9965ff')};--gifter-light:${bk(w,w.gifterLight,'secondaryText','#e2d6ff')};zoom:${w.widgetScale||1}"><div class="gifter-orbit"><i></i><i></i><i></i><img src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"><strong class="gifter-big-level">${VyraSafe.num(w.gifterLevel,15)}</strong><b>✦</b><b>✦</b><b class="gifter-orbit-arrow"></b></div><div class="gifter-diamond-row"><i class="gifter-arrow-up left"></i><div class="gifter-diamond-stack"><img class="gifter-diamond gd-1" src="assets/images/gifter-level/tiktok-gifter-diamond.png?v=20261203-1" alt=""><img class="gifter-diamond gd-2" src="assets/images/gifter-level/tiktok-gifter-diamond.png?v=20261203-1" alt=""><img class="gifter-diamond gd-3" src="assets/images/gifter-level/tiktok-gifter-diamond.png?v=20261203-1" alt=""></div><i class="gifter-arrow-up right"></i><i class="gifter-streak"></i><i class="gifter-pulse-line"></i></div><div class="gifter-level-badge"><strong>LV. ${gifterNivaer(w).till}</strong></div><h2${alertTextfarg(w)}>${w.gifterHeadline||'NY GÅVONIVÅ'}</h2><h3${alertTextfarg(w)}>${gifterNamnHtml(w)}</h3><p>${w.gifterMessage||'NY NIVÅ UPPLÅST'}</p><div class="gifter-bottom-profile"><img src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></div><video class="level-up-video" muted playsinline></video>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const gifterLevelWh=wh;wh=function(w){return w.type==='templateGifterLevel'?gifterLevelHtml(w):gifterLevelWh(w)};
const gifterLevelProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateGifterLevel')return gifterLevelProps();return `<h3>NY GÅVONIVÅ</h3><div class="template-badge">TRIGGER-ALERT</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>INNEHÅLL</h4><label>Rubrik<input id="gifterHeadline" value="${w.gifterHeadline||'NY GÅVONIVÅ'}"></label><label>Nivåtext<input id="gifterLabel" value="${w.gifterLabel||'GÅVONIVÅ'}"></label><label>Nivå<input id="gifterLevel" type="number" min="1" max="50" value="${VyraSafe.num(w.gifterLevel,15)}"></label><label>Namn<input id="gifterName" value="${VyraSafe.text(w.gifterName,'ThunderGifter')}"></label><label>Meddelande<input id="gifterMessage" value="${w.gifterMessage||'Level up!'}"></label><label>Profilbild<input id="gifterProfile" value="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></label></div><div class="property-group"><h4>DESIGN</h4><label>Tema<select id="gifterTheme">${Object.keys(gifterLevelThemes).map(t=>`<option value="${t}">${t[0].toUpperCase()+t.slice(1)}</option>`).join('')}</select></label><div class="color-grid"><label>Huvudfärg<input id="gifterColor" type="color" value="${w.gifterColor||'#9965ff'}" ${w.inheritBrandKit?'disabled':''}></label><label>Ljus färg<input id="gifterLight" type="color" value="${w.gifterLight||'#e2d6ff'}" ${w.inheritBrandKit?'disabled':''}></label></div>${bkCheckbox(w)}</div><div class="property-group gifter-trigger-editor"><h4>TRIGGER</h4><div class="switch-row one"><label><input id="gifterAutoTrigger" type="checkbox" ${w.autoTrigger===false?'':'checked'}> Automatisk trigger</label></div><label>Minsta nivå<input id="gifterMinLevel" type="number" min="1" max="50" value="${w.minLevel||1}"></label><label class="range-label">Visningstid <b>${w.gifterDuration||6} sek</b><input id="gifterDuration" type="range" min="2" max="15" value="${w.gifterDuration||6}"></label><button id="testGifterLevel" type="button">▶ Testa gifter level up</button></div>${levelVideoEditor(w,'gifter')}<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||270}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const gifterLevelBind=bind;bind=function(){gifterLevelBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateGifterLevel')return;let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};set('#gifterHeadline','gifterHeadline');set('#gifterLabel','gifterLabel');set('#gifterLevel','gifterLevel',true);set('#gifterName','gifterName');set('#gifterMessage','gifterMessage');set('#gifterProfile','profileImage');set('#gifterColor','gifterColor');set('#gifterLight','gifterLight');set('#gifterDuration','gifterDuration',true);set('#gifterLayout','gifterLayout');bkBind(w);let layout=document.querySelector('#gifterLayout');if(layout)layout.value=w.gifterLayout||'profile';let theme=document.querySelector('#gifterTheme');if(theme){theme.value=w.gifterTheme||'royal';theme.onchange=e=>{w.gifterTheme=e.target.value;let c=gifterLevelThemes[w.gifterTheme];w.gifterColor=c[0];w.gifterLight=c[1];save();render()}}let minLevel=document.querySelector('#gifterMinLevel'),autoTrigger=document.querySelector('#gifterAutoTrigger');if(minLevel)minLevel.onchange=e=>{w.minLevel=+e.target.value;save()};if(autoTrigger)autoTrigger.onchange=e=>{w.autoTrigger=e.target.checked;save()};bindLevelVideoEditor(w,'gifter');let test=document.querySelector('#testGifterLevel');if(test)test.onclick=()=>triggerGifterLevelUp({name:w.gifterName,level:w.gifterLevel,profileImage:w.profileImage,__test:true})};
const gifterModelProps=props;props=function(){let html=gifterModelProps(),w=liveWidget(selected);if(!w||w.type!=='templateGifterLevel')return html;return html.replace('<div class="property-group"><h4>INNEHÅLL</h4>','<div class="property-group"><h4>INNEHÅLL</h4><label>Modell<select id="gifterLayout"><option value="profile">Modell 1 · Profil i orbit</option><option value="number">Modell 2 · Stort nivånummer</option><option value="stack">Modell 3 · Diamantstapel</option><option value="sidebadge">Modell 4 · Sidobadge</option><option value="reveal">Modell 5 · Diamantreveal</option><option value="orbitlevel">Modell 6 · Orbitnivå</option><option value="risingtier">Modell 7 · Stigande nivåer</option><option value="flip">Modell 8 · Myntvändning</option><option value="duo">Modell 9 · Kompakt duo</option></select></label>')};
/* TRANSFORMATIONSSEKVENSEN: gammal niva -> kort burst -> ny niva. Rent CSS/DOM, ingen 3D.
   Tiderna ar namngivna sa testet kan bevisa att hela sekvensen ryms i den KORTASTE visningstiden
   (reglaget borjar pa 2 s) - annars hade den nya nivan hunnit forsvinna innan den syntes. */
const XFORM_GAMMAL=450,XFORM_BURST=300,XFORM_TOTAL=1250;
function gifterSattNiva(box,niva,text){const stor=box.querySelector('.gifter-big-level');if(stor)stor.textContent=niva;
  const brick=box.querySelector('.gifter-level-badge strong');if(brick)brick.textContent='LV. '+text}
/* o: testmotorns klocka (gifterSpelaPa nedan), annars fönstrets. */
function gifterTransform(box,fran,till,o){o=o||{};const satt=o.setTimeout||((f,ms)=>setTimeout(f,ms)),rensa=o.clearTimeout||(id=>clearTimeout(id));rensa(box._xf1);rensa(box._xf2);rensa(box._xf3);
  box.classList.remove('gifter-xform-old','gifter-xform-burst','gifter-xform-new');
  /* Fas 1: den gamla nivan star kvar en stund sa tittaren hinner se VAD den byts fran. */
  gifterSattNiva(box,fran,String(fran));box.classList.add('gifter-xform-old');
  box._xf1=satt(()=>{box.classList.remove('gifter-xform-old');box.classList.add('gifter-xform-burst')},XFORM_GAMMAL);
  /* Fas 3: siffran byts mitt i bursten, nar den ar som ljusast - bytet syns aldrig som ett hopp. */
  box._xf2=satt(()=>{gifterSattNiva(box,till,`${fran} → ${till}`);
    box.classList.remove('gifter-xform-burst');box.classList.add('gifter-xform-new')},XFORM_GAMMAL+XFORM_BURST);
  box._xf3=satt(()=>box.classList.remove('gifter-xform-new'),XFORM_TOTAL)}
/* Riktad DOM-patchning i stallet for save()+render(): live-data far inte bli persistent mellan
   sandningar, och hela canvasen ska inte byggas om per alert. */
function gifterPatcha(box,d,w){box.querySelectorAll('.gifter-orbit img,.gifter-bottom-profile img').forEach(img=>{if(d.profileImage)img.src=VyraSafe.src(d.profileImage)});
  const namn=box.querySelector('h3');if(namn&&d.name)namn.textContent=d.name;
  const etikett=box.querySelector('.gifter-level-badge span');if(etikett)etikett.textContent=VyraSafe.text(w.gifterLabel,'GÅVONIVÅ')}
/* EN NOD I TAGET, samma kontrakt som fanSpelaPa: triggern anropar den per widget, ▶ Testa widget
   för klonens nod. Inget filter på state.widgets, ingen kö, ingen skrivning på w, ingen save(). */
function gifterSpelaPa(box,w,event,o){o=o||{};const satt=o.setTimeout||((f,ms)=>setTimeout(f,ms)),rensa=o.clearTimeout||(id=>clearTimeout(id));const niva=Math.max(1,Math.min(50,Math.round(Number(event.level))||0));const fran=Math.max(1,Math.min(50,Math.round(Number(event.fromLevel))||0));gifterPatcha(box,event,w);const till=niva||VyraSafe.num(w.gifterLevel,15);gifterTransform(box,fran&&fran<till?fran:Math.max(1,till-1),till,o);box.classList.remove('gifter-active','gifter-exit','playing-level-video');void box.offsetWidth;playLevelVideo(w,box,till);box.classList.add('gifter-active');rensa(box._gifterTimer);rensa(box._gifterExitTimer);box.style.setProperty('--gifter-exit-duration',Math.max(0,(w.gifterExitDuration||.5)*1000)+'ms');box._gifterTimer=satt(()=>{const exitMs=Math.max(0,(w.gifterExitDuration||.5)*1000);box.classList.add('gifter-exit');box._gifterExitTimer=satt(()=>box.classList.remove('gifter-active','gifter-exit','playing-level-video'),exitMs)},Math.max(0,(w.gifterDuration||6)*1000))}
window.gifterSpelaPa=gifterSpelaPa;
function triggerGifterLevelUp(event={}){let widgets=state.widgets.filter(w=>w.type==='templateGifterLevel');if(!widgets.length)return;const niva=Math.max(1,Math.min(50,Math.round(Number(event.level))||0));widgets.forEach(w=>{if(!event.__test){if(w.autoTrigger===false)return;if(niva&&niva<(w.minLevel||1))return}let box=document.querySelector(`[data-id="${w.id}"]`);if(!box)return;gifterSpelaPa(box,w,event)})}
window.triggerGifterLevelUp=triggerGifterLevelUp;
const gifterLevelCatalog=bind;bind=function(){gifterLevelCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-gifter-level]'))return;let section=document.createElement('section');section.dataset.gifterLevel='1';section.className='gifter-level-template-section';let glLayouts=[['profile','Modell 1 · Profil i orbit'],['number','Modell 2 · Stort nivånummer'],['stack','Modell 3 · Diamantstapel'],['sidebadge','Modell 4 · Sidobadge'],['reveal','Modell 5 · Diamantreveal'],['orbitlevel','Modell 6 · Orbitnivå'],['risingtier','Modell 7 · Stigande nivåer'],['flip','Modell 8 · Myntvändning'],['duo','Modell 9 · Kompakt duo']];section.innerHTML='<h4>NY GÅVONIVÅ · VARJE MODELL SEPARAT</h4>'+glLayouts.map(([l,label])=>`<button data-gifter-layout="${l}"><i>✦</i><span><b>${label}</b><small>Nivå · namn · profilbild</small></span></button>`).join('');catalog.prepend(section);section.querySelectorAll('button').forEach(b=>{const layout=b.dataset.gifterLayout,label=glLayouts.find(x=>x[0]===layout)[1],catalogKey='catalog:gifterlevel:'+layout;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets.push(created);selected=id;save();render();toast(label+' skapad')}})};

// Follower and Like Goals: three models, landscape and portrait.
// ---- livedrivna mal ------------------------------------------------------------------------------
// Renderarna laser runtimens varde nar det finns och faller tillbaka pa det sparade. Runtimen ar
// flyktig: den lever i en Map i sidan och skrivs aldrig till state.widgets eller localStorage.
// ▶ TESTA WIDGET (vyra-mal-panel.js) ritar en KLON vars id slutar på VyraTestspel.KLON_SUFFIX. Den läser
// aldrig runtimen: testet får inte anropa VyraGoals, och klonens värde är testets eget.
function goalArKlon(w){const s=window.VyraTestspel&&window.VyraTestspel.KLON_SUFFIX;return !!s&&String(w&&w.id).endsWith(s)}
function goalLiveFor(w){const runtime=window.VyraGoals;if(!runtime||!runtime.read||!w||!w.id||goalArKlon(w))return null;const live=runtime.read(w.id);return live&&Number.isFinite(live.value)&&Number.isFinite(live.target)?live:null}

// En liveframe far kosta ett par attributskrivningar, inte en omrendering. render() bygger om hela
// #view och startar om varje Top Gift- och Top Streak-animation pa scenen; vid ingesttaket vore det
// hundra ombyggnader i sekunden. Darfor: bara de markta noderna, via textContent och style.
//
// Ingen innerHTML. Widget-id interpoleras aldrig i en selektor - noderna hamtas med ett fast
// attribututtryck och id:t jamfors exakt, sa ett legacy-id med citattecken eller hakparenteser
// varken kastar eller traffar granwidgeten. Sokningen ar scopad till .canvas, sa katalogens
// forhandsvisningar aldrig patchas.
function patchGoalDom(widgetId,goal){
  if(!goal||!widgetId)return 0;
  const target=Math.max(1,Number(goal.target)||1),value=Math.max(0,Number(goal.value)||0);
  const pct=Math.min(100,Math.round(value/target*100));
  let patched=0;
  const nodes=document.querySelectorAll('.canvas [data-goal]');
  for(const node of nodes){
    if(node.dataset.id === widgetId){
      const heart=node.dataset.goal==='heart';
      const text=(selector,value)=>{const el=node.querySelector(selector);if(el)el.textContent=value};
      text('[data-goal-value]',heart?String(value):value.toLocaleString('sv-SE'));
      text('[data-goal-target]',heart?String(target):target.toLocaleString('sv-SE'));
      // goal-motion ritar procenten utan KLART (goal-motion.js) — patchen skrev förut dit det vid första ramen.
      text('[data-goal-pct]',node.classList.contains('goal-new')||node.classList.contains('goal-motion')?pct+'%':pct+'% KLART');
      // Visa återstående (goal-motion) och uppnått mål (Heart Me:s firande, studio.css) följer med ramen.
      text('[data-goal-remaining]',Math.max(0,target-value).toLocaleString('sv-SE')+' kvar');
      node.classList.toggle('goal-uppnatt',pct>=100);
      const fill=node.querySelector('[data-goal-fill]');
      // GOAL-MOTION-DESIGNERNA STYRS AV --goal-fill, INTE AV INLINE-BREDD (uppmätt 2026-10-11): deras
      // nivåelement har egen geometri i goal-motion.css (cirkelns ring, tornets höjd, railens
      // calc(var(--goal-fill)*.84)). Inline-bredden här gjorde cirkelns ring 0 px vid 0 % och 360 px
      // vid 100 % — den växte med nivån och låg utanför konsten. Variabeln nedan räcker för dem.
      if(fill&&!node.classList.contains('goal-motion'))fill.style.width=pct+'%';
      node.style.setProperty('--goal-pct',pct);
      node.style.setProperty('--goal-fill',pct+'%');
      // premiumdesignen ritar sin stapel med .goal-track:before{width:var(--fill)}, sa bada
      // variablerna maste folja med - annars star den synliga stapeln stilla.
      node.style.setProperty('--fill',pct+'%');
      const clips=node.querySelectorAll('[data-goal-clip]');
      for(const clip of clips)clip.style.clipPath='inset('+(100-pct)+'% 0 0 0)';
      patched+=1;
    }
  }
  return patched;
}
window.VyraGoalDom={patch:patchGoalDom};
// En rAF-flush i runtimen -> ett patchpass har. Runtimen samlar frames; det har ar allt som ror DOM.
if(window.VyraGoals&&window.VyraGoals.subscribe)window.VyraGoals.subscribe(function(ids){for(const id of ids){const goal=window.VyraGoals.read(id);if(goal)patchGoalDom(id,goal)}});

// FOLJARMALETS PLUS AR RITAT, INTE SKRIVET. U+FF0B hamtades ur ett systemtypsnitt och blev
// tofu pa maskiner utan CJK-tackning — bade i CI och i en streamers OBS-kalla.
const VYRA_PLUS_GLYF = '<svg class="vyra-glyf" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M11.05 5.7h1.9v5.35h5.35v1.9h-5.35v5.35h-1.9v-5.35H5.7v-1.9h5.35V5.7Z"/></svg>';
function socialGoalHtml(w){let live=goalLiveFor(w),current=live?live.value:+ph(w.goalCurrent,658),target=live?live.target:Math.max(1,+(w.goalTarget||1000)),pct=Math.min(100,Math.round(current/target*100)),kind=w.goalKind||'followers',frames={'pulse-rail':'pulse-rail.png','pulse-tower':'pulse-tower.png','signal-ribbon':'signal-ribbon.png','heart-column':'heart-column.png','prism-core':'prism-core.png','prism-spine':'prism-spine.png'},fallback=(w.goalOrientation==='portrait'?{likes:'heart-column',diamonds:'prism-spine'}:{likes:'signal-ribbon',diamonds:'prism-core'})[kind]||(w.goalOrientation==='portrait'?'pulse-tower':'pulse-rail'),model=frames[w.goalModel]?w.goalModel:fallback,orientation=/tower|spine|column/.test(model)?'portrait':'landscape';return `<div data-goal="social" class="widget social-goal goal-new goal-${model} goal-${orientation} goal-kind-${kind}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||(orientation==='portrait'?260:520)}px;--goal-a:${bk(w,w.goalColor,'highlight','#24d8df')};--goal-b:${bk(w,w.goalColor2,'secondaryText','#c34ee8')};--goal-pct:${pct};--goal-fill:${pct}%;zoom:${w.widgetScale||1}"><img class="goal-new-art" src="assets/goal-new/${frames[model]}" alt=""><div class="goal-new-copy"><h3>${(w.goalTitle==='HJÄRTMÅL'?'':w.goalTitle)||(kind==='likes'?'LIKEMÅL':kind==='diamonds'?'DIAMANTMÅL':'FÖLJARMÅL')}</h3><strong><b data-goal-value>${current.toLocaleString('sv-SE')}</b><span>/</span><b data-goal-target>${target.toLocaleString('sv-SE')}</b></strong></div><div class="goal-new-track"><i data-goal-fill></i></div><div class="goal-new-percent"><b data-goal-pct>${pct}%</b><small>KLART</small></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const socialGoalWh=wh;wh=function(w){return w.type==='templateSocialGoal'?socialGoalHtml(w):socialGoalWh(w)};
/* ONABAR SEDAN PREMIUMBUNTEN. premium-final.js:45 avslutar props-kedjan for templateSocialGoal: den definieras efter den har raden, kors alltsa forst, och returnerar egen HTML utan att delegera vidare. Uppmatt i Chromium 2026-09-17 -- panelen har id pfGoal*, inte de som byggdes har. */
/* ONABAR: band de 7 #goal*-faltena som rad 892 byggde. Uppmatt: 0 av 7 finns i DOM:en. */
/* KATALOGBLOCKET BAR SIN EGEN KOPIA AV PLUS-SVG:N, med flit. catalog-handlers.test.js kor det
   har bind-blocket ISOLERAT i en vm-sandlada, utan resten av media.js — en delad konstant
   harifran gav ReferenceError. Det ar samma glyf som VYRA_PLUS_GLYF ovan; divergerar de syns
   det bara i katalogminiatyren, inte i widgeten (som ritas av premium-final.js). */
const socialGoalCatalog=bind;bind=function(){socialGoalCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-social-goals]'))return;let section=document.createElement('section');section.dataset.socialGoals='1';section.className='social-goal-template-section';let designs=[['followers','Följarmål','pulse-rail','landscape','Pulse Rail'],['followers','Följarmål','pulse-tower','portrait','Pulse Tower'],['likes','Hjärtmål','signal-ribbon','landscape','Signal Ribbon'],['likes','Hjärtmål','heart-column','portrait','Heart Column'],['diamonds','Diamantmål','prism-core','landscape','Prism Core'],['diamonds','Diamantmål','prism-spine','portrait','Prism Spine']];section.innerHTML='<h4>FOLLOWERS, LIKE & DIAMOND GOALS · 6 NYA DESIGNER</h4>'+designs.map(([kind,label,model,orient,name])=>`<button data-goal-kind="${kind}" data-goal-model="${model}" data-goal-orient="${orient}"><i>${kind==='likes'?'♥':kind==='diamonds'?'◆':'+'}</i><span><b>${label} · ${name}</b><small>${orient==='portrait'?'Stående':'Liggande'} · transparent</small></span></button>`).join('');catalog.prepend(section);section.querySelectorAll('button').forEach(b=>{const kind=b.dataset.goalKind,model=b.dataset.goalModel,orient=b.dataset.goalOrient,catalogKey='catalog:socialgoal:'+kind+':'+model+':'+orient;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets.push(created);selected=id;save();render();toast(b.textContent.trim()+' skapad')}})};

// New Follower spotlight alert.
const followerAlertThemes={gold:'#ffd35d',ocean:'#4fc3ff',blush:'#ff6f9c'};
/* ETIKETTEN ("NEW FOLLOWER") BÄR SIN EGEN STORLEK OCH FÄRG. studio.css har den generella regeln
   .widget span{color:#a8abb5;font-size:8px}, som vann över .follow-label (12 px i accentfärgen): uppmätt
   2026-10-19 var etiketten 8 px grå i BÅDE Layout och sändningen. Inline-stilen vinner över regeln i
   båda lägena, och 12px (inte inherit) låter TEXT-gruppens Textstorlek skala den som annan text. */
function followerAlertHtml(w){return `<div class="widget follower-spotlight${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||300}px;--follow:${bk(w,w.followColor,'highlight','#ffd35d')};zoom:${w.widgetScale||1}"><div class="follow-light"></div><div class="follow-avatar"><img src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></div><div class="follow-label"><i></i><span style="font-size:12px;color:inherit">${w.followLabel||'NY FÖLJARE'}</span><i></i></div><h2${alertTextfarg(w)}>${VyraSafe.text(w.followName,'Aurora Vale')}</h2><p>${VyraSafe.text(w.followMessage,'TAR SCENEN')}</p>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const followerAlertWh=wh;wh=function(w){return w.type==='templateFollowerAlert'?followerAlertHtml(w):followerAlertWh(w)};
const followerAlertProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateFollowerAlert')return followerAlertProps();return `<h3>NY FÖLJARE</h3><div class="template-badge">SPOTLIGHT</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>INNEHÅLL</h4><label>Rubrik<input id="followLabel" value="${w.followLabel||'NY FÖLJARE'}"></label><label>Namn<input id="followName" value="${VyraSafe.text(w.followName,'Aurora Vale')}"></label><label>Text under<input id="followMessage" value="${VyraSafe.text(w.followMessage,'TAR SCENEN')}"></label><label>Profilbild<input id="followProfile" value="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></label></div><div class="property-group"><h4>DESIGN</h4><label>Tema<select id="followTheme">${Object.keys(followerAlertThemes).map(t=>`<option value="${t}">${({gold:"Guld",emerald:"Smaragd",ocean:"Hav",blush:"Rodnad"})[t]||t[0].toUpperCase()+t.slice(1)}</option>`).join('')}</select></label><label>Accentfärg<input id="followColor" type="color" value="${w.followColor||'#ffd35d'}" ${w.inheritBrandKit?'disabled':''}></label>${bkCheckbox(w)}</div><div class="property-group follow-trigger-editor"><h4>TRIGGER</h4><label class="range-label">Visningstid <b>${w.followDuration||6} sek</b><input id="followDuration" type="range" min="2" max="15" value="${w.followDuration||6}"></label><button id="testFollowerAlert" type="button">▶ Testa ny följare</button></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||300}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const followerAlertBind=bind;bind=function(){followerAlertBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateFollowerAlert')return;let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};set('#followLabel','followLabel');set('#followName','followName');set('#followMessage','followMessage');set('#followProfile','profileImage');set('#followColor','followColor');set('#followDuration','followDuration',true);bkBind(w);let theme=document.querySelector('#followTheme');if(theme){theme.value=w.followTheme||'gold';theme.onchange=e=>{w.followTheme=e.target.value;w.followColor=followerAlertThemes[w.followTheme];save();render()}}let test=document.querySelector('#testFollowerAlert');if(test)test.onclick=()=>triggerNewFollower({name:w.followName,profileImage:w.profileImage})};
/* EVENTDATA SKRIVS INTE LANGRE IN I WIDGETEN. Samma monster som triggerGuardianEmblem (#353).
 *
 * Triggern skrev tidigare `w.followName = event.name` och `w.profileImage = event.profileImage`,
 * anropade save() och sedan render(). Tva foljder, och den andra ar den som gjorde testknappen
 * opalitlig:
 *
 *   1. Streamerns KONFIGURATION skrevs over av varje skarp foljare, och sparades. Texten hen
 *      skrivit in fanns darefter inte kvar nagonstans.
 *   2. Testknappen bygger sin nyttolast ur `w` (`{name: w.followName, ...}`). Efter ett skarpt
 *      event bar de falten alltsa residyn, och knappen visade FORRA foljaren under testnamnet —
 *      precis nar man vill anvanda den for att se att widgeten ser ratt ut.
 *
 * ISSUENS FORESLAGNA FIX — en else-gren — loser inte (2). Falten ar SANNA nar knappen trycks,
 * eftersom eventet redan skrivit dit dem, sa en else-gren kors aldrig. Residy mellan tva event ar
 * ett TILLSTAND, inte ett falt.
 *
 * RESERVVARDENA AR RENDERARENS EGNA, inte tom strang. followerAlertHtml ritar
 * `VyraSafe.text(w.followName,'Aurora Vale')` och `VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/
 * test-profile.svg')`. Malas det med '' hade en tom rubrik och en bildlos ruta visats i stallet
 * for det renderaren sjalv hade valt — alltsa en ny avvikelse i stallet for den vi tar bort.
 * Guardian tar bort sitt <img> vid tomt varde, men dess hal ar valfritt; followeralerten ritar
 * alltid en avatar.
 *
 * render() AR BORTA MED FLIT. Den fanns bara for att fa ut det nyss skrivna varder pa skarmen.
 * Foljden ar ett arv fran guardian: en render() som utloses av nagot ANNAT medan alerten visas
 * bygger om noden ur `w` och raderar malningen. Accepterat har av samma skal som dar. */
/* EN NOD I TAGET (panelspecifikationen 2.4): triggern anropar followerSpelaPa per widget, ▶ Testa
   widget för klonens nod (vyra-alert-panel.js). Inget filter på state.widgets, ingen kö, ingen
   skrivning på w och ingen save(). o.setTimeout är testmotorns klocka, annars fönstrets. */
function followerSpelaPa(box,w,event,o){
  o=o||{};const satt=o.setTimeout||((f,ms)=>setTimeout(f,ms));
  let h2=box.querySelector('h2');
  if(h2)h2.textContent=VyraSafe.text(event.name||w.followName,'Aurora Vale');
  // VyraSafe.src, inte .url: renderaren bygger ett HTML-attribut, men har tilldelas .src direkt.
  // tests/overlay-sanitize.test.js kraver src-varianten for varje .src-tilldelning som kan bara
  // eventdata, och fallde pa .url. Reservvardet ar detsamma som followerAlertHtml anvander.
  let img=box.querySelector('.follow-avatar img');
  if(img)img.src=VyraSafe.src(event.profileImage||w.profileImage,'assets/images/test-profile.svg');
  box.classList.add('follow-active');
  return satt(()=>box?.classList.remove('follow-active'),(w.followDuration||6)*1000);
}
window.followerSpelaPa=followerSpelaPa;
function triggerNewFollower(event={}){
  let widgets=state.widgets.filter(w=>w.type==='templateFollowerAlert');
  if(!widgets.length)return;
  widgets.forEach(w=>{
    let box=document.querySelector(`[data-id="${w.id}"]`);
    if(!box)return;
    followerSpelaPa(box,w,event);
  });
  toast('Ny följare triggas')
}
window.triggerNewFollower=triggerNewFollower;
const followerAlertCatalog=bind;bind=function(){followerAlertCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-follower-alert]'))return;let section=document.createElement('section');section.dataset.followerAlert='1';section.className='follower-alert-template-section';/* ETT KORT PER TEMA (Davids beslut 2026-10-11): Gold, Ocean och Blush ar var sitt kort med egen katalognyckel (widget-factory.js 'followeralert.theme'); basnyckeln catalog:followeralert finns kvar for sparade layouter men ritas inte. Namnen ar fasta strangar har — inget anvandardata i innerHTML. */section.innerHTML='<h4>NY FÖLJARE · 3 TEMAN</h4>';[['gold','Guld'],['ocean','Hav'],['blush','Rodnad']].forEach(([t,n])=>{const catalogKey='catalog:followeralert:'+t;const followerBtn=document.createElement('button');followerBtn.dataset.catalogKey=catalogKey;followerBtn.innerHTML=`<i>✦</i><span><b>Ny följare · ${n}</b><small>Profil · namn · strålkastare</small></span>`;followerBtn.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateFollowerAlert');state.widgets.push(created);selected=id;save();render();toast(created.title+' skapad')};section.append(followerBtn)});catalog.prepend(section)};
{let alerts=state.widgets.filter(w=>w.type==='templateFollowerAlert');if(alerts.length>1){let keep=alerts[alerts.length-1];state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateFollowerAlert'||w.id===keep.id);selected=keep.id;save()}}

// Battle MVP with four genuinely different designs.
const MVP_FRAMES=VyraWidgets.variants('battlemvp.frame');
const PREMIUM_MVP=new Set(['royal-purple','neon-cyber','diamond-elite']);
// Premiumstilarna far ett rorelseomslag, .mvp-plate, som de aldre stilarna INTE far: roten ar
// display:flex med gap, sa ett omslag dar hade gjort emblem och text till ett enda flexbarn.
// Omslaget finns for att roten satter transform:scale(1)!important pa .mvp-active, och en
// !important-deklaration slar en CSS-animation — en entre pa roten hade helt enkelt inte spelat.
function battleMvpLabel(w){let label=String(w.mvpLabel||'MVP');let u=label.trim().toUpperCase();return u==='MATCHENS MVP'||u==='BATTLE MVP'?'MVP':label}
function battleMvpPremiumHtml(w){return `<div class="widget battle-mvp mvp-premium mvp-${w.mvpStyle}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||300}px;--mvp:${bk(w,w.mvpColor,'highlight','#f5cf6b')};--mvp2:${bk(w,w.mvpColor2,'secondaryText','#ffe239')};zoom:${w.widgetScale||1}"><div class="mvp-plate"><i class="mvp-crown"></i><div class="mvp-emblem"><img src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></div><div class="mvp-copy"><small style="display:${w.mvpShowLabel===false?'none':'block'}">${VyraSafe.text(battleMvpLabel(w),'MVP')}</small><h2 style="display:${w.mvpShowName===false?'none':'block'}">${VyraSafe.text(w.mvpName,'TestAlpha')}</h2><strong style="display:${w.mvpShowCoins===true?'block':'none'}"><i>${w.mvpCoinSymbol||'●'}</i> ${VyraSafe.text(w.mvpScore,'1500')}</strong></div></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
/* ÄRV FÄRGSCHEMA: TEXTFÄRGEN (panelspecifikationen 4.2), samma regel som alertTextfarg ovan men
   som en deklaration INUTI det style-attribut rubriken och namnet redan har (ett andra style-
   attribut hade tappats av parsern). Bara de klassiska stilarna anropar den — ramarna och
   firandena är fasta bilder och erbjuder inget arv (vyra-mvp-panel.js). Arvet av = tom sträng,
   så en widget utan arv ritas tecken för tecken som förut. */
function mvpTextfarg(w){const f=bk(w,'','text','');return f?`;color:${VyraSafe.text(f)}!important`:''}
function battleMvpHtml(w){if(PREMIUM_MVP.has(w.mvpStyle))return battleMvpPremiumHtml(w);let mf=w.mvpFrame&&MVP_FRAMES[w.mvpFrame];if(mf){let c=mf.circle,pl=mf.plate;return `<div class="widget battle-mvp mvp-framed${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||300}px;--fa:${mf.aspect};--mvp:${bk(w,w.mvpColor,'highlight',mf.accent)};--mvp2:${bk(w,w.mvpColor2,'secondaryText','#ffe239')};zoom:${w.widgetScale||1}"><img class="mvpf-art" src="assets/mvp-frames/${w.mvpFrame}.png" alt=""><div class="mvpf-photo" style="left:${c.left}%;top:${c.top}%;width:${c.width}%;height:${c.height}%"><img src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></div><div class="mvpf-plate" style="left:${pl.left}%;top:${pl.top}%;width:${pl.width}%;height:${pl.height}%"><small style="display:${w.mvpShowLabel===false?'none':'block'};font-size:${w.mvpLabelSize||9}px">${VyraSafe.text(battleMvpLabel(w),'MVP')}</small><div class="mvpf-row"><strong style="display:${w.mvpShowName===false?'none':'inline'};font-size:${w.mvpNameSize||17}px">${VyraSafe.text(w.mvpName??'TestAlpha')}</strong></div></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}return `<div class="widget battle-mvp mvp-${w.mvpStyle||'inferno'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||240}px;--mvp:${bk(w,w.mvpColor,'highlight','#ff8b16')};--mvp2:${bk(w,w.mvpColor2,'secondaryText','#ffe239')};zoom:${w.widgetScale||1}"><div class="mvp-emblem"><i></i><img src="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"><b>MVP</b></div><div class="mvp-copy"><small style="display:${w.mvpShowLabel===false?'none':'block'}${mvpTextfarg(w)}">${VyraSafe.text(battleMvpLabel(w),'MVP')}</small><h2 style="display:${w.mvpShowName===false?'none':'block'}${mvpTextfarg(w)}">${VyraSafe.text(w.mvpName,'TestAlpha')}</h2><strong style="display:${w.mvpShowCoins===true?'block':'none'}"><i>${w.mvpCoinSymbol||'●'}</i> ${w.mvpScore||1500}</strong></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const battleMvpWh=wh;wh=function(w){return w.type==='templateBattleMvp'?battleMvpHtml(w):battleMvpWh(w)};
const battleMvpProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateBattleMvp')return battleMvpProps();return `<h3>MATCHENS MVP</h3><div class="template-badge">4 DESIGNER · TRIGGER</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>INNEHÅLL</h4><label>Rubrik<input id="mvpLabel" value="${w.mvpLabel||'MATCHENS MVP'}"></label><small>I en match med medvärdar rapporterar TikTok MVP:n för HELA LAGET — toppgivaren kan ha gett till din medvärd. Kör du 2v2, byt rubrik till t.ex. "LAGETS MVP".</small><label>Namn<input id="mvpName" value="${VyraSafe.text(w.mvpName,'TestAlpha')}"></label><label>Poäng<input id="mvpScore" type="number" min="0" value="${w.mvpScore||1500}"></label><label>Profilbild<input id="mvpProfile" value="${VyraSafe.url(vyraReservbild(w.profileImage),'assets/images/test-profile.svg')}"></label></div><div class="property-group"><h4>DESIGN</h4><label>Stil<select id="mvpStyle"><option value="inferno">Infernovapnet</option><option value="royal">Kunglig mästare</option><option value="cyber">Cyberhex</option><option value="ice">Iskristall</option><option value="storm">Stormväktaren</option><option value="aurora">Norrskensvakten</option><option value="samurai">Samurajsvärdet</option></select></label><div class="color-grid"><label>Färg 1<input id="mvpColor" type="color" value="${w.mvpColor||'#ff8b16'}" ${w.inheritBrandKit?'disabled':''}></label><label>Färg 2<input id="mvpColor2" type="color" value="${w.mvpColor2||'#ffe239'}" ${w.inheritBrandKit?'disabled':''}></label></div>${bkCheckbox(w)}</div><div class="property-group mvp-trigger-editor"><h4>TRIGGER</h4><label class="range-label">Visningstid <b>${w.mvpDuration||7} sek</b><input id="mvpDuration" type="range" min="2" max="15" value="${w.mvpDuration||7}"></label><button id="testBattleMvp" type="button">▶ Testa Matchens MVP</button><small>Visas när TikTok utser matchens MVP.</small></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||240}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const battleMvpBind=bind;bind=function(){battleMvpBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateBattleMvp')return;let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};set('#mvpLabel','mvpLabel');set('#mvpName','mvpName');set('#mvpScore','mvpScore',true);set('#mvpCoinSymbol','mvpCoinSymbol');set('#mvpProfile','profileImage');set('#mvpStyle','mvpStyle');set('#mvpColor','mvpColor');set('#mvpColor2','mvpColor2');set('#mvpDuration','mvpDuration',true);bkBind(w);let style=document.querySelector('#mvpStyle'),coins=document.querySelector('#mvpShowCoins');if(style)style.value=w.mvpStyle||'inferno';if(coins)coins.onchange=e=>{w.mvpShowCoins=e.target.checked;save();render()};let test=document.querySelector('#testBattleMvp');if(test)test.onclick=()=>triggerBattleMvp({name:w.mvpName,score:w.mvpScore,profileImage:w.profileImage})};
const mvpCoinsProps=props;props=function(){let html=mvpCoinsProps(),w=liveWidget(selected);if(!w||w.type!=='templateBattleMvp'||w.mvpFrame)return html;return html.replace('<label>Poäng<input id="mvpScore"','<div class="switch-row three"><label><input id="mvpShowLabelMain" type="checkbox" '+(w.mvpShowLabel===false?'':'checked')+'> MVP</label><label><input id="mvpShowNameMain" type="checkbox" '+(w.mvpShowName===false?'':'checked')+'> Namn</label><label><input id="mvpShowCoins" type="checkbox" '+(w.mvpShowCoins===true?'checked':'')+'> Coins</label></div><label>Myntsymbol<input id="mvpCoinSymbol" value="'+(w.mvpCoinSymbol||'●')+'" maxlength="3"></label><label>Mynt<input id="mvpScore"')};
const mvpVisibilityBind=bind;bind=function(){mvpVisibilityBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateBattleMvp')return;[['#mvpShowLabelMain','mvpShowLabel'],['#mvpShowNameMain','mvpShowName']].forEach(([id,key])=>{let el=document.querySelector(id);if(el)el.onchange=e=>{w[key]=e.target.checked;save();render()}})};
function liveLayerName(w){let names={templateTopLike:'Flest hjärtan',templateTopCoins:'Flest mynt',templateTopPoints:'Flest poäng',templateTopGift:'Toppgåva',templateTopStreak:'Toppcombo',templateGiftCampaign:'Gåvokampanj',templateHeartGoal:'Heart Me-mål',templateLikeFountain:'Hjärtfontän',templateFanLevel:'Ny fannivå',templateGifterLevel:'Ny gåvonivå',templateSocialGoal:w.goalKind==='likes'?'Hjärtmål':w.goalKind==='diamonds'?'Diamantmål':'Följarmål',templateFollowerAlert:'Ny följare',templateBattleMvp:'Matchens MVP',templateGiftFireworks:'Gåvofyrverkeri',templateGiftBubbles:'Gåvobubblor',templateHeartFireworks:'Hjärtfyrverkeri',templateBoxgameClock:'Boxgame-klocka',templateGiftTimer:'Gåvotimer',templateBattleScore:'Matchpoäng',templateTeamScore:'Lagtavla',templateLedFrame:'LED-kameraram',templateSocialAlert:'Sociala konton',templateHeartCloud:'Hjärtan & moln',templateLastGifter:'Last Gifter',templateLastLiker:'Last Liker',templateLastSharer:'Last Sharer',templateLastSubscriber:'Last Subscriber',templateCustomText:'Egen text',templateCustomImage:'Egen bild',templateCustomVideo:'Egen video',video:w.title||'Video'};return names[w.type]||w.title||w.type||'Widget'}
function mountLiveLayers(){if(view!=='editor')return;let host=document.querySelector('.elements');if(!host)return;host.querySelector('.live-layer-panel')?.remove();host.querySelector('#toggleWidgetCatalog')?.remove();let panel=document.createElement('section');panel.className='live-layer-panel';panel.innerHTML=`<header><div><b>LIVE-LAGER</b><span>${state.widgets.length} ${state.widgets.length===1?'sak sparad':'saker sparade'} i din live</span></div></header><div class="live-layer-list">${state.widgets.length?state.widgets.map(w=>`<article class="${selected===w.id?'active':''} ${w.hidden?'is-hidden':''}" data-layer-id="${w.id}"><button class="layer-select" type="button"><i>${w.type==='video'?'▶':'◇'}</i><span><b>${liveLayerName(w)}</b><small>${w.hidden?'Dold':'Synlig'}</small></span></button><button class="layer-eye" type="button">${w.hidden?'○ Dold':'● Synlig'}</button><button class="layer-delete vw-ik vw-ik--radera vw-ik--trang" type="button" title="Ta bort permanent" aria-label="Ta bort permanent">${VW_IK.radera}</button></article>`).join(''):'<p>Inga widgets har lagts till ännu.</p>'}</div>`;host.prepend(panel);/* Knappen ar ett DIREKT barn till .elements, inte ett barn till panelen — bara sa kan   den bottenjusteras med margin-top:auto i sidopanelens flexkolumn. */let laggTill=document.createElement('button');laggTill.id='toggleWidgetCatalog';laggTill.className='live-layer-add';laggTill.type='button';laggTill.textContent='+ Lägg till widget';host.append(laggTill);panel.querySelectorAll('[data-layer-id]').forEach((row,i)=>{let w=state.widgets[i];if(!w)return;row.querySelector('.layer-select').onclick=()=>{selected=w.id;render()};row.querySelector('.layer-eye').onclick=()=>{w.hidden=!w.hidden;save();render();toast(w.hidden?liveLayerName(w)+' är dold för publiken men kvar i lager':liveLayerName(w)+' är synlig för publiken')};row.querySelector('.layer-delete').onclick=()=>{let name=liveLayerName(w),removed=state.widgets[i];state.widgets=state.widgets.filter(x=>x!==removed);/* AVSIKTEN MASTE FOLJA MED TILL SYNKEN. Uppmatt 2026-10-10 i Davids Studio: den har knappen tog bort widgeten lokalt men satte aldrig __vyraUserRemovedWidget — bara raderingsknappen i egenskapspanelen (studio.js #del) gjorde det. Serverns krympvakt (goal-runtime.js shrinkBlocked) sag da "farre widgets an molnet" utan allowWidgetLoss och svarade 409 pa varje sparning, var tredje sekund, med synkbanderollen tillbaka efter varje val. Anvandaren kunde inte ta bort en enda widget harifran. */window.__vyraUserRemovedWidget=true;if(!state.widgets.length)window.__vyraUserEmptiedWidgets=true;if(selected===removed.id)selected=null;save();render();toast(name+' borttagen')}});laggTill.addEventListener('click',()=>go('overlay'))}
const liveLayerBind=bind;bind=function(){liveLayerBind();mountLiveLayers()};
const liveVisibilityWh=wh;wh=function(w){let html=liveVisibilityWh(w);if(w.hidden){html=html.replace('class="widget ','class="widget widget-hidden ');html=html.replace('style="','style="display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;')}return html};
// HAR LAG EN ENGANGSMIGRERING SOM RADERADE KUNDENS VIDEOWIDGETAR. Borttagen 2026-09-15 (#433).
//   if(!localStorage.getItem('vyra-remove-old-video-widgets')){ state.widgets=state.widgets.filter(...) save() }
// Samma fel som battle-fx-raden nedan: typen 'video' lever - egen renderare med chroma key,
// egen egenskapspanel, och medielistans 'Anvand' skapar en utan placement. Den blev darfor en
// layout-widget och radades vid mount pa varje dator med tom localStorage.
const hideVideoCatalogBind=bind;bind=function(){hideVideoCatalogBind();if(view!=='editor')return;document.querySelectorAll('.video-widget-library').forEach(section=>section.remove());let title=document.querySelector('.elements .panel-title');if(title)title.textContent='REDIGERBARA LIVE-WIDGETS'};

// X2 / X3 Glove Snipe battle animation.
function gloveSnipeHtml(w){let mult=w.gloveMultiplier||2;return `<div class="widget glove-snipe glove-${w.gloveStyle||'impact'}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||280}px;--glove:${w.gloveColor||'#ff4538'};--glove2:${w.gloveColor2||'#ffba28'};zoom:${w.widgetScale||1}"><div class="glove-speed"><i></i><i></i><i></i></div><div class="glove-icon">🥊</div><div class="glove-multiplier"><small>${w.gloveLabel||'SNIPE'}</small><strong>×${mult}</strong><span>${w.gloveName||'POWER HIT'}</span></div><div class="glove-shock"></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const gloveSnipeWh=wh;wh=function(w){return w.type==='templateGloveSnipe'?gloveSnipeHtml(w):gloveSnipeWh(w)};
const gloveSnipeProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateGloveSnipe')return gloveSnipeProps();if(w.battleEventKind==='pack')return battlePaketProps(w);return `<h3>GLOVE SNIPE</h3><div class="template-badge">X2 · X3 BATTLE ANIMATION</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>INNEHÅLL</h4><label>Multiplier<select id="gloveMultiplier"><option value="2">X2</option><option value="3">X3</option></select></label><label>Rubrik<input id="gloveLabel" value="${w.gloveLabel||'SNIPE'}"></label><label>Text<input id="gloveName" value="${w.gloveName||'POWER HIT'}"></label></div><div class="property-group"><h4>ANIMATION</h4><label>Stil<select id="gloveStyle"><option value="impact">Impact Punch</option><option value="fire">Fire Snipe</option><option value="neon">Neon Strike</option><option value="ice">Ice Smash</option></select></label><div class="color-grid"><label>Handsken<input id="gloveColor" type="color" value="${w.gloveColor||'#ff4538'}"></label><label>Glöd<input id="gloveColor2" type="color" value="${w.gloveColor2||'#ffba28'}"></label></div><label class="range-label">Visningstid <b>${w.gloveDuration||4} sek</b><input id="gloveDuration" type="range" min="2" max="10" value="${w.gloveDuration||4}"></label><button id="testGloveSnipe" type="button">▶ Testa Glove Snipe</button></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||280}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const gloveSnipeBind=bind;bind=function(){gloveSnipeBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateGloveSnipe')return;if(w.battleEventKind==='pack'){document.querySelectorAll('[data-paket-test]').forEach(b=>{b.onclick=()=>spelaBattlePaket(b.dataset.paketTest,{widget:w,test:true})});return}let set=(id,key,num=false)=>{let el=document.querySelector(id);if(!el)return;const las=e=>num?+e.target.value:e.target.value;el.oninput=e=>vyraLivePatch(w,el,key,las(e));el.onchange=e=>{w[key]=las(e);save();vyraRenderKeepingPanel()}};set('#gloveMultiplier','gloveMultiplier',true);set('#gloveLabel','gloveLabel');set('#gloveName','gloveName');set('#gloveStyle','gloveStyle');set('#gloveColor','gloveColor');set('#gloveColor2','gloveColor2');set('#gloveDuration','gloveDuration',true);let mult=document.querySelector('#gloveMultiplier'),style=document.querySelector('#gloveStyle');if(mult)mult.value=w.gloveMultiplier||2;if(style)style.value=w.gloveStyle||'impact';document.querySelector('#testGloveSnipe')?.addEventListener('click',()=>triggerGloveSnipe({multiplier:w.gloveMultiplier||2}))};
function triggerGloveSnipe(event={}){let kind=String(event.kind||event.animation||'').toLowerCase(),widgets=state.widgets.filter(w=>w.type==='templateGloveSnipe'&&!w.hidden&&!(event.live&&window.VyraBattleFx&&w.battleEventKind==='pack')),matching=kind?widgets.filter(w=>String(w.battleEventKind||'').toLowerCase()===kind):widgets;if(!matching.length)matching=widgets;if(!matching.length)return;let w=matching[matching.length-1];if(w.battleEventKind==='pack'){let nyckel=battlePaketKlippFor(event),nod=battlePaketNod(w.id);if(nod)gloveSpelaPa(nod,w,{klipp:nyckel});toast((boostPackDetails[w.boostPack]||[w.title])[0]+' · '+(BATTLE_PAKET_ETIKETT[nyckel]||nyckel));return}if(event.multiplier)w.gloveMultiplier=event.multiplier;save();render();let box=document.querySelector(`[data-id="${w.id}"]`);if(box)gloveSpelaPa(box,w,event);toast((w.battleEventKind||'Battle')+' X'+(event.multiplier||w.gloveMultiplier||2))}
window.triggerGloveSnipe=triggerGloveSnipe;
// EN Glove Snipe pa EN nod (panelspecifikationen 2.4, adaptern glove i vyra-glove-panel.js). Filtrerar inte
// state.widgets, skriver inte pa widgeten och sparar inte: triggern ovan valjer widgeten (och skriver
// multiplikatorn och ritar om, som forut) och anropar sedan den har, sa livevagen ar oforandrad. ▶ Testa widget
// spelar samma sak pa klonens nod. Ett paket spelar klippet ev.klipp (eller det eventet pekar ut).
function gloveSpelaPa(nod,k,ev={}){if(!nod||!k)return false;if(k.battleEventKind==='pack'){let nyckel=BATTLE_PAKET_KLIPP.includes(ev.klipp)?ev.klipp:battlePaketKlippFor(ev);return battlePaketPaNod(nod,k,nyckel)}nod.classList.remove('glove-active');void nod.offsetWidth;nod.classList.add('glove-active');setTimeout(()=>nod.classList.remove('glove-active'),(k.gloveDuration||6)*1000);return true}
// VIDEO FX-paketen ligger i EN box med ett kort per paket (David 2026-11-06: förut en box per
// paket, med ett ensamt kort och tom yta bredvid). Omslaget [data-video-packs] står kvar för
// katalog-ordning.js och widgetsökningen.
const videoPackCatalog=bind;bind=function(){videoPackCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-video-packs]'))return;let wrap=document.createElement('div');wrap.dataset.videoPacks='1';const packIds=Object.keys(videoBoostFolders),section=document.createElement('section');section.className='glove-snipe-template-section';section.innerHTML=`<h4>Matchpaket · videoeffekter · ${packIds.length} paket</h4><div>${packIds.map(id=>{let d=boostPackDetails[id];return `<button data-vp="${id}" data-vk="pack" data-vm="2"><i>${d[1]}</i><span><b>${d[0]} · hela paketet</b><small>${videoBoostWebm[id]?'X2 · X3 · Tap Tap · Glove · Snipe':'X2 · X3 · Tap Tap · Glove'}</small></span></button>`}).join('')}</div>`;wrap.append(section);catalog.prepend(wrap);wrap.querySelectorAll('button').forEach(b=>{const catalogKey='catalog:glovesnipe:'+b.dataset.vp+':'+b.dataset.vk+':'+(+b.dataset.vm);b.dataset.catalogKey=catalogKey;b.onclick=()=>addBoostPack(b.dataset.vp,+b.dataset.vm,b.dataset.vk,catalogKey)})};
const boostPacks={koiPearl:['Tjej','#3ecdd6','#e8c37a','ice','koi'],masquerade:['Tjej','#7a1128','#d4af37','fire','masquerade'],pinkPrincess:['Tjej','#ff4fd8','#ffd1f3','neon','luxury'],royalRuby:['Tjej','#c1122f','#f5c96b','fire','luxury'],cloudFox:['Tjej','#f5b942','#7fd8ff','impact','luxury'],neonMiami:['Tjej','#ff3fb4','#3ff4ff','neon','luxury'],samuraiStorm:['Tjej','#d0102a','#ff9fc0','fire','luxury'],streetArt:['Tjej','#ff2fb4','#ffd23f','neon','luxury'],iceFrost:['Tjej','#3fc8ff','#e8f8ff','ice','luxury'],jungleSpirit:['Tjej','#2fbf5a','#ffc94a','impact','luxury'],goldenHoliday:['Tjej','#d4202c','#ffd36a','fire','luxury'],goldenCrown:['Tjej','#f5c04a','#2a2118','impact','luxury']};
const boostPackDetails={koiPearl:['Koilagunen','🐟','KOI-ATTACK'],masquerade:['Maskeradbalen','🎭','MASKERAD ATTACK'],pinkPrincess:['Rosa prinsessa','💎','PRINSESSATTACK'],royalRuby:['Kunglig rubin','👑','KUNGLIG ATTACK'],cloudFox:['Molnräven','🦊','RÄVATTACK'],neonMiami:['Neon Miami','🌴','MIAMI-ATTACK'],samuraiStorm:['Samurajstorm','🌸','SAMURAJATTACK'],streetArt:['Gatukonst','🎨','GRAFFITIATTACK'],iceFrost:['Isfrost','❄️','FROSTATTACK'],jungleSpirit:['Djungelanden','🐯','DJUNGELVRÅL'],goldenHoliday:['Gyllene helg','🎁','GÅVOSMÄLL'],goldenCrown:['Guldkronan','👑','KRONATTACK']};
function addBoostPack(id,multiplier=2,kind='boost',catalogKey){if(!catalogKey||typeof catalogKey!=='string')throw new Error('addBoostPack kräver en katalognyckel');let p=boostPacks[id],d=boostPackDetails[id],createdGlove=VyraWidgets.create(catalogKey),widgetId=createdGlove.id,labels={boost:multiplier===3?'TRIPLE BOOST':'MATCHBOOST',glove:'GLOVE POWER',tap:'TAP TAP',snipe:'SNIPE ATTACK',pack:'HELA PAKETET'},icons={boost:d[1],glove:'🥊',tap:'👆',snipe:'🎯',pack:d[1]};state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateGloveSnipe');state.widgets.push(createdGlove);selected=widgetId;save();render();toast(d[0]+' · '+labels[kind]+' tillagd')}
// Den gamla VYRA Battle Collection är avstängd. Nya FX-paket byggs separat
// med VyraFX-motorn och läggs tillbaka först när varje effekt är färdigtestad.
const boostPackCatalogBind=bind;bind=function(){boostPackCatalogBind();document.querySelector('[data-boost-library]')?.remove();document.querySelector('[data-theme-fx-lab]')?.remove()};

// HAR LAG EN ENGANGSMIGRERING SOM RADERADE KUNDENS GLOVE SNIPE-WIDGETAR. Borttagen 2026-09-15 (#433).
//   if(!localStorage.getItem('vyra-remove-retired-battle-fx')){ state.widgets=state.widgets.filter(...) save() }
// Den kallades 'retired' men typen ar INTE pensionerad: templateGloveSnipe har renderare (wh),
// egenskapspanel (props), bind och triggerfunktion i den har filen, och addBoostPack skapar en
// ny vid varje boost-pack. Undantaget isStandalone raddade ingenting - create() satter placement
// bara nar anroparen ber om det, och addBoostPack ber inte. Widgeten blev alltsa en layout-widget
// och radades. Resultat: den som lade till en Glove Snipe forlorade den vid start pa nasta dator.
const boostIconWh=wh;wh=function(w){if(w.type!=='templateGloveSnipe'||!w.gloveIcon)return boostIconWh(w);let html=boostIconWh(w);return html.replace('<div class="glove-icon">🥊</div>',`<div class="glove-icon">${w.gloveIcon}</div>`)};
const battlePackOrder=Object.keys(boostPacks);
function battlePackAsset(w){let i=Math.max(0,battlePackOrder.indexOf(w.boostPack)),kind=w.battleEventKind||'boost',mult=w.gloveMultiplier||2;if(kind==='boost')return {file:`assets/images/battle/slices/${mult===3?'x3':'x2'}-${String(i).padStart(2,'0')}.png`,single:true};let file=kind==='tap'?'b80e05ce-f40b-473b-b5b5-a6f08c4b2b24.png':'56065f94-0266-439d-8a86-435e3972cc62.jpg';return {file:'assets/images/battle/'+file,col:i%5,row:Math.floor(i/5)}}
const videoBoostFolders={koiPearl:'assets/videos/battle/koi-pearl',masquerade:'assets/videos/battle/masquerade',pinkPrincess:'assets/videos/battle/pink-princess',royalRuby:'assets/videos/battle/royal-ruby',cloudFox:'assets/videos/battle/cloud-fox',neonMiami:'assets/videos/battle/neon-miami',samuraiStorm:'assets/videos/battle/samurai-storm',streetArt:'assets/videos/battle/street-art',iceFrost:'assets/videos/battle/ice-frost',jungleSpirit:'assets/videos/battle/jungle-spirit',goldenHoliday:'assets/videos/battle/golden-holiday',goldenCrown:'assets/videos/battle/golden-crown'};
// Alla fem paketen ar WebM med alfa. Pink Princess, Royal Ruby och Cloud Fox heter x2/x3.webm och har ett eget
// Snipe-klipp; Koi och Masquerade heter boost-x2/boost-x3.webm och har inget Snipe (videoBoostWebm = "x-namn + Snipe"). Alla paket har en <klipp>.jpg-affisch
// bredvid klippet: overlay-preview.js tar den som katalogkortets bild (utan den blir kortet tomt).
const videoBoostWebm={pinkPrincess:1,royalRuby:1,cloudFox:1,neonMiami:1,samuraiStorm:1,streetArt:1,iceFrost:1,jungleSpirit:1,goldenHoliday:1,goldenCrown:1};
// HELBILDSPAKET (Neon Miami, 2026-11-14): klippen ar staende 9:16 med effekter BADE i ovre och nedre
// bandet och genomskinlig mitt, sa streamerns ansikte syns. Widgeten tacker hela duken (432x768) i
// stallet for ett 16:9-band i nederkant; battle-fx-auto.js spelar dem over hela kallan.
// Samurai Storm (2026-11-15) ar byggt likadant: korsbarsgrenar uppe, tempelgard och showen nere.
const videoBoostHelbild={neonMiami:1,samuraiStorm:1,streetArt:1,iceFrost:1,jungleSpirit:1,goldenHoliday:1,goldenCrown:1};
function battlePackVideoFile(w){let folder=videoBoostFolders[w.boostPack];if(!folder)return null;let kind=w.battleEventKind||'boost',webm=videoBoostWebm[w.boostPack],ext='.webm';if(kind==='boost')return folder+(webm?'/x':'/boost-x')+(w.gloveMultiplier===3?'3':'2')+ext;if(kind==='tap')return folder+'/tap'+ext;if(kind==='glove')return folder+'/glove'+ext;if(kind==='snipe'&&webm)return folder+'/snipe.webm';return null}
function battlePackVideoHtml(w){let mult=w.gloveMultiplier||2,d=boostPackDetails[w.boostPack]||[w.title||'Battle Pack','',w.gloveName||'POWER HIT'],texture=boostPacks[w.boostPack]?.[4]||'luxury',koiFile=battlePackVideoFile(w),asset=koiFile?null:battlePackAsset(w),symbolInner=koiFile?`<video class="pack-fx-video" src="${koiFile}" poster="${koiFile.replace(/\.webm$/,'.webp').replace(/\.mp4$/,'.jpg')}" autoplay loop muted playsinline></video>`:'',symbolStyle=koiFile?'':`--pack-image:url('${asset.file}');--pack-x:${asset.col||0};--pack-y:${asset.row||0}`,symbolSingle=koiFile||asset?.single?' pack-single':'';return `<div class="widget battle-pack-video battle-${w.gloveStyle||'impact'} texture-${texture}${selected===w.id?' selected glove-active':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||760}px;--glove:${w.gloveColor||'#ff4538'};--glove2:${w.gloveColor2||'#ffba28'};zoom:${w.widgetScale||1}"><div class="battle-beam"></div><div class="battle-smoke"></div><div class="battle-particles">${'<i></i>'.repeat(18)}</div><div class="battle-wings"><b></b><b></b></div><div class="battle-symbol battle-image-symbol${symbolSingle}" style="${symbolStyle}">${symbolInner}</div><div class="battle-copy"><small>${w.gloveLabel||'MATCHBOOST'}</small><strong>×${mult}</strong><span>${d[2]}</span></div><div class="battle-flare"></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const battlePackVideoWh=wh;wh=function(w){return w.type==='templateGloveSnipe'&&w.battleVideoMode?battlePackVideoHtml(w):battlePackVideoWh(w)};
// BATTLE-PAKET — HELA PAKETET SOM EN WIDGET, I LAYOUTENS BREDD. (2026-10-10)
//
// Uppmätt i Davids sändning 2026-10-09: katalogen gav FEM widgetar per paket, addBoostPack tog bort
// alla utom den sist tillagda, och den enda som fanns kvar (Pink Princess Snipe) spelade SITT klipp
// vid varje boost-fönster — i en 190 px bred symbolruta med object-fit:cover, så 16:9-filmen
// beskars till en kvadrat nere i mitten. Nu: ett paket = en widget (battleEventKind 'pack'), lika
// bred som duken (432), filmen hel i 16:9 utan beskärning, och klippet väljs av EVENTET — inte av
// vilken knapp som råkade tryckas sist. Uppspelningen rör aldrig state: ingen save(), ingen
// render(), bara src/klass på den redan ritade noden (riktad DOM-patchning, se arkitekturkontraktet).
const BATTLE_PAKET_KLIPP=['boost-x2','boost-x3','tap','glove','snipe'];
const BATTLE_PAKET_ETIKETT={'boost-x2':'X2','boost-x3':'X3',tap:'Tap Tap',glove:'Glove',snipe:'Snipe'};
function battlePaketKlippFil(w,nyckel){let folder=videoBoostFolders[w.boostPack];if(!folder)return null;let webm=videoBoostWebm[w.boostPack],ext='.webm';if(nyckel==='boost-x2')return folder+(webm?'/x2':'/boost-x2')+ext;if(nyckel==='boost-x3')return folder+(webm?'/x3':'/boost-x3')+ext;if(nyckel==='tap'||nyckel==='glove')return folder+'/'+nyckel+ext;if(nyckel==='snipe')return webm?folder+'/snipe.webm':null;return null}
// Samma mappning som battle-fx-auto.js klippFor, för anrop som inte går genom motorn (testknappar,
// riggar, en overlay utan motorn): tap/snipe på kind, annars multiplikatorn 2 → X2, 3 → X3,
// 4+ eller inget tal → Glove (Boosting Glove är 5x).
function battlePaketKlippFor(event={}){let kind=String(event.kind||event.animation||'').toLowerCase(),m=+(event.multiplier||event.x||event.combo||0)||0;if(kind==='tap')return 'tap';if(kind==='snipe')return 'snipe';if(kind==='boost'&&m===3)return 'boost-x3';if(kind==='boost')return 'boost-x2';if(m===2)return 'boost-x2';if(m===3)return 'boost-x3';return 'glove'}
function battlePaketWidgets(){return state.widgets.filter(w=>w.type==='templateGloveSnipe'&&w.battleEventKind==='pack'&&!w.hidden)}
function battlePaketHtml(w){let d=boostPackDetails[w.boostPack]||[w.title||'Battle Pack','',''],fil=battlePaketKlippFil(w,'boost-x2')||'',poster=fil?fil.replace(/\.webm$/,'.webp').replace(/\.mp4$/,'.jpg'):'';return `<div class="widget battle-pack-video battle-pack-full${videoBoostHelbild[w.boostPack]?' battle-pack-helbild':''}${selected===w.id?' selected':''}" data-id="${w.id}" data-pack="${w.boostPack||''}" style="left:${w.x||0}px;top:${w.y||0}px;width:${w.width||432}px;--glove:${w.gloveColor||'#ff4538'};--glove2:${w.gloveColor2||'#ffba28'};zoom:${w.widgetScale||1}"><video class="pack-fx-video" src="${VyraSafe.src(fil,'')}" poster="${VyraSafe.src(poster,'')}" muted playsinline preload="metadata" aria-label="${d[0]}"></video><img class="pack-fx-poster" src="${VyraSafe.src(poster,'')}" alt="" aria-hidden="true">${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}
const battlePaketWh=wh;wh=function(w){return w.type==='templateGloveSnipe'&&w.battleEventKind==='pack'?battlePaketHtml(w):battlePaketWh(w)};
// Pågående uppspelningar per widget-id. Inte på widgetobjektet: det serialiseras av save().
const battlePaketTimers=new Map();
function stangBattlePaket(id){let t=battlePaketTimers.get(id);if(t){clearTimeout(t);battlePaketTimers.delete(id)}document.querySelectorAll(`.battle-pack-full[data-id="${id}"]`).forEach(nod=>{nod.classList.remove('pack-active');nod.classList.remove('pack-stilla');let v=nod.querySelector('video');if(v){v.onended=null;v.onplaying=null;v.ontimeupdate=null;v.autoplay=false;v.removeAttribute('autoplay');try{v.pause()}catch(e){}}})}
// Spelar ETT klipp i varje paketwidget (eller i opts.widget). Svarar true om något spelades.
// Klippets egen längd (10 s) avslutar visningen via `ended`; taket är reserv om slutet aldrig
// kommer (en dator som spelar i halv takt — uppmätt 2026-10-06, se battle-fx-auto.js).
function battlePaketNod(id){return document.querySelector(`.canvas .battle-pack-full[data-id="${id}"]`)||document.querySelector(`.battle-pack-full[data-id="${id}"]`)}
function spelaBattlePaket(nyckel,opts={}){if(!BATTLE_PAKET_KLIPP.includes(nyckel))return false;let ws=opts.widget?[opts.widget]:battlePaketWidgets(),spelade=false;ws.forEach(w=>{if(!battlePaketKlippFil(w,nyckel))return;if(battlePaketPaNod(battlePaketNod(w.id),w,nyckel))spelade=true});return spelade}
// Klippet pa en given nod: den riktiga (spelaBattlePaket ovan, via triggern) eller klonens (▶ Testa widget). Ror inte state.
function battlePaketPaNod(nod,w,nyckel){if(!BATTLE_PAKET_KLIPP.includes(nyckel))return false;let fil=battlePaketKlippFil(w,nyckel);if(!fil)return false;let v=nod&&nod.querySelector('video.pack-fx-video');if(!v)return false;stangBattlePaket(w.id);v.loop=false;v.muted=true;let affisch=VyraSafe.src(fil.replace(/\.webm$/,'.webp').replace(/\.mp4$/,'.jpg'),''),bild=nod.querySelector('img.pack-fx-poster');if(bild)bild.setAttribute('src',affisch);/* AUTOPLAY VID UPPSPELNING, INTE I VILA. Uppmatt i sandningen 2026-10-10: motorn beslutade 'spelas i widgeten' for Tap, Glove och Snipe (bevisat med kvallens riktiga events mot den riktiga overlaysidan), men inget klipp syntes i TikTok LIVE Studios browserkalla pa 2 h 48 min. Den gamla Glove Snipe-widgeten, som syntes dar igar, bar <video autoplay loop muted> — mediaelementet startar sjalvt. Den har noden startades bara med v.play() fran skript, och i ett dolt dokument (uppmatt i browserpanelen: document.hidden) loste play() utan fel medan videon stod kvar pausad pa 0, dar bildruta 0 ar genomskinlig. Darfor: samma startvag som den gamla widgeten — autoplay-attributet satts nar klippet ska spelas och tas bort i stang(), sa noden ar tyst i vila (tests/battle-paket.test.js). */v.preload='auto';v.autoplay=true;v.setAttribute('autoplay','');if(v.getAttribute('src')!==fil){v.setAttribute('src',VyraSafe.src(fil,''));v.setAttribute('poster',affisch);try{if(v.load)v.load()}catch(e){}}else{try{v.currentTime=0}catch(e){}}nod.dataset.klipp=nyckel;nod.classList.remove('pack-stilla');nod.classList.add('pack-active');v.onended=()=>stangBattlePaket(w.id);/* Ror sig bilden slacks affischen av videon sjalv — en langsam start (uppmatt: 0,8 s video pa 2 s i ett dolt dokument) ska inte lamna affischen liggande over klippet. */v.onplaying=v.ontimeupdate=()=>{if(v.currentTime>0)nod.classList.remove('pack-stilla')};battlePaketTimers.set(w.id,setTimeout(()=>stangBattlePaket(w.id),Math.max(4,Math.min(30,+w.gloveDuration||20))*1000));let p=v.play&&v.play();if(p&&p.catch)p.catch(()=>{});/* STILLASTAENDE-RESERV: star videon kvar pa 0 efter 1,2 s visas klippets affisch (pack-stilla) och play() provas igen. Hellre en stillbild av effekten an ingenting — det ar exakt vad publiken fick i kvall. */setTimeout(()=>{if(!nod.classList.contains('pack-active')||nod.dataset.klipp!==nyckel)return;if(v.paused||!(v.currentTime>0)){nod.classList.add('pack-stilla');let p2=v.play&&v.play();if(p2&&p2.catch)p2.catch(()=>{})}},1200);return true}
function battlePaketProps(w){let d=boostPackDetails[w.boostPack]||[w.title||'Battle Pack','',''],klipp=BATTLE_PAKET_KLIPP.filter(k=>battlePaketKlippFil(w,k));return `<h3>${d[0].toUpperCase()}</h3><div class="template-badge">VIDEOEFFEKTER · HELA PAKETET</div><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>TESTA I LAYOUTEN</h4><p class="property-help">Klippet spelas här på duken, lika brett som widgeten. Live väljer VYRA klippet själv: Tap Tap när matchen börjar, X2/X3 när en boost startar, Glove när 30 s återstår av boosten (inte första bonustiden), Snipe när 30 s återstår av matchen och Glove igen när 20 s återstår.</p><div class="paket-testknappar">${klipp.map(k=>`<button type="button" data-paket-test="${k}">▶ ${BATTLE_PAKET_ETIKETT[k]}</button>`).join('')}</div></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||432}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`}
window.VyraBattlePaket={spela:spelaBattlePaket,spelaPa:gloveSpelaPa,stang:stangBattlePaket,aktiva:()=>[...battlePaketTimers.keys()],finns:()=>battlePaketWidgets().length>0,paket:()=>battlePaketWidgets()[0]?.boostPack||'',klippFor:battlePaketKlippFor,fil:battlePaketKlippFil,KLIPP:BATTLE_PAKET_KLIPP};
window.addEventListener('vyra-session-ended',()=>{[...battlePaketTimers.keys()].forEach(stangBattlePaket)});
function routeLiveBattleEvent(event={}){let type=String(event.type||event.event||'').toLowerCase(),mult=+(event.multiplier||event.x||event.combo||0);if(type.includes('tap'))triggerGloveSnipe({kind:'tap',multiplier:mult||2,live:true});else if(type.includes('snipe'))triggerGloveSnipe({kind:'snipe',multiplier:mult||2,live:true});else if(type.includes('glove'))triggerGloveSnipe({kind:'glove',multiplier:mult||2,live:true});else if(type.includes('x2')||mult===2)triggerGloveSnipe({kind:'boost',multiplier:2,live:true});else if(type.includes('x3')||mult===3)triggerGloveSnipe({kind:'boost',multiplier:3,live:true});if(type.includes('battle_mvp')||type==='mvp')triggerBattleMvp(event);if(type.includes('gifter_level'))triggerGifterLevelUp(event);if(type.includes('fan_level'))triggerFanLevelUp({...event,isTeamMember:event.isTeamMember!==false});if(type.includes('follow'))triggerNewFollower(event);if(type.includes('like')&&!event.__fontanKlar)triggerLikeFountainPop(event)}
window.routeLiveBattleEvent=routeLiveBattleEvent;
window.addEventListener('vyra-live-battle',e=>routeLiveBattleEvent(e.detail||{}));
window.addEventListener('message',e=>{if(e.data?.source==='vyra-live')routeLiveBattleEvent(e.data)});
const crossTabGate=window.VyraDedupe?window.VyraDedupe.create(sessionStorage,'vyra-seen-events-crosstab'):{accept:()=>true};window.addEventListener('storage',e=>{if(e.key==='vyra-live-event'&&e.newValue)try{const ev=JSON.parse(e.newValue);if(crossTabGate.accept(ev?.id))routeLiveBattleEvent(ev)}catch{}});
/* BADA FALTNAMNEN LASES. Molnet levererar `username` och `coins` (cloudEvent kallar det
   `value`, live-client.js doper om); den egna sessionen skickar `name` och `score`. Utan
   bada blir namnet och poangen TOMMA pa molnvagen, och widgeten tands med forra matchens
   varden.
   DEDUPEN PER battleId bor i battle-mvp-session.js, som lindar den har funktionen efter
   att media.js definierat den — dar ar den provbar och ager MVP-logiken. */
/* #448: SATT KLASSEN UTAN ATT BYGGA OM HELA VYN. Forr kordes save() och render() har, och render() gor `viewRoot.innerHTML=m[view]()` -- alltsa varje widget, panelen OCH katalogen byggs om for att satta en klass pa en enda nod. Kostnaden hamnar i exakt den bildruta dar firandet tands, sa den syns som ett ryck. Nu: skriv bara om nagot FAKTISKT andrats, och rita da om bara MVP-noderna med samma riktade monster som vyraLivePatch redan anvander. */function triggerBattleMvp(event={}){const namn=event.name||event.username,poang=event.score??event.coins;let widgets=state.widgets.filter(w=>w.type==='templateBattleMvp');if(!widgets.length)return;let andrat=false;widgets.forEach(w=>{if(namn&&w.mvpName!==namn){w.mvpName=namn;andrat=true}if(poang!=null&&w.mvpScore!==poang){w.mvpScore=poang;andrat=true}const bild=event.profileImage||(namn?'assets/images/test-profile.svg':'');if(bild&&w.profileImage!==bild){w.profileImage=bild;andrat=true}});if(andrat){save();let saknas=false;/* RIKTAD PATCHNING FORE OMRITNING. Bada renderarna -- den klassiska i media.js och premiumfirandet i battle-mvp-celebrations.js -- lagger namnet i ett h2 och portrattet i ett img (uppmatt). De tva galler alltsa att satta direkt, och da ror vi INTE noden, vilket ar det som annars river och bygger om partikeldukarna mitt i entrerutan. */widgets.forEach(w=>{let nod=document.querySelector(`.canvas [data-id="${w.id}"]`);if(!nod){saknas=true;return}let rackte=true;if(namn){let h=nod.querySelector('h2');if(h)h.textContent=w.mvpName;else rackte=false}/* SAMMA SANERING SOM RENDERAREN. En ovaliderad URL rakt in i .src ar exakt det tests/overlay-sanitize.js vaktar. Vakten fallde forsta forsoket, och sedan aven andra: den kraver VyraSafe.src, inte .url. */if(event.profileImage||namn){let b=nod.querySelector('img');if(b)b.src=VyraSafe.src(vyraReservbild(w.profileImage),'assets/images/test-profile.svg');else rackte=false}/* Poangen har ingen stabil krok och ar dessutom AV som standard (mvpShowCoins). Visas den och har andrats maste noden ritas om -- annars star en gammal siffra kvar. */if(poang!=null&&w.mvpShowCoins)rackte=false;if(!rackte){if(typeof wh==='function')nod.outerHTML=wh(w);else saknas=true}});/* RESERV: har widgeten aldrig ritats finns ingen nod att uppdatera, och da maste vyn byggas anda -- annars tands firandet pa nagot som inte syns. Uppmatt: i drift ar noden alltid pa plats, sa reserven ar for forsta renderingen och for prov som triggar direkt. */if(saknas&&typeof render==='function')render()}widgets.forEach(w=>{let box=document.querySelector(`[data-id="${w.id}"]`);if(box)mvpSpelaPa(box,w,{})})}
window.triggerBattleMvp=triggerBattleMvp;
/* EN NOD I TAGET (panelspecifikationen 2.4). mvpSpelaPa tänder EN MVP-låda: triggern ovan anropar
   den för varje Matchens MVP-widget (via kön, som förut) sedan den skrivit vinnaren på widgeten och
   sparat — med en tom händelse, för noden är redan patchad där. ▶ Testa widget anropar den för
   klonens nod med exempeldatan (vyra-mvp-panel.js). Den filtrerar inte state.widgets, köar inte,
   skriver inte på w och sparar inte. Firandets partiklar startar av sig själva på mvp-active
   (battle-mvp-particles.js lyssnar på klassen). o.setTimeout är testmotorns klocka, annars
   fönstrets, uppslagen vid anropet. Namnet står i h2 i alla modeller utom ramarna (.mvpf-row strong). */
function mvpSpelaPa(nod,w,event,o){o=o||{};const satt=o.setTimeout||((f,ms)=>setTimeout(f,ms));const namn=event.name||event.username,poang=event.score??event.coins;if(namn){let h=nod.querySelector('h2')||nod.querySelector('.mvpf-row strong');if(h)h.textContent=String(namn)}if(event.profileImage||namn){let b=nod.querySelector('img');if(b)b.src=VyraSafe.src(event.profileImage||'assets/images/test-profile.svg','assets/images/test-profile.svg')}if(poang!=null){let p=nod.querySelector('.mvp-copy strong');if(p){let i=p.querySelector('i');p.textContent=' '+String(poang);if(i)p.prepend(i)}}nod.classList.add('mvp-active');return satt(()=>nod.classList.remove('mvp-active'),(w.mvpDuration||7)*1000)}
window.mvpSpelaPa=mvpSpelaPa;
const battleMvpCatalog=bind;bind=function(){battleMvpCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-battle-mvp]'))return;let section=document.createElement('section');section.dataset.battleMvp='1';section.className='battle-mvp-template-section';section.innerHTML='<h4>MATCHENS MVP · 17 DESIGNER</h4><div class="mvp-style-grid"><button data-mvp-style="inferno"><i>🔥</i><b>Inferno</b></button><button data-mvp-style="royal"><i>♛</i><b>Kunglig</b></button><button data-mvp-style="cyber"><i>⬡</i><b>Cyber</b></button><button data-mvp-style="ice"><i>◆</i><b>Is</b></button><button data-mvp-style="storm"><i>⛈</i><b>Storm</b></button><button data-mvp-style="aurora"><i>✦</i><b>Aurora</b></button><button data-mvp-style="samurai"><i><svg class="vyra-glyf" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="11" stroke-linejoin="round"><path d="M7 21 H89 C89 21 66 71 60 80 Q53 90 43 84 L32 78"/><path d="M39 21 Q31 51 5 95"/></g></svg></i><b>Samuraj</b></button><button data-mvp-style="royal-purple"><i>♛</i><b>Royal Purple</b></button><button data-mvp-style="neon-cyber"><i>⬡</i><b>Neoncyber</b></button><button data-mvp-style="diamond-elite"><i>◇</i><b>Diamond Elite</b></button></div>';catalog.prepend(section);let mvpColors={ice:'#52d9ff',cyber:'#cb46ff',storm:'#6d7bff',aurora:'#4fd8c4',samurai:'#ff3355'};section.querySelectorAll('button').forEach(b=>{const catalogKey='catalog:battlemvp:'+b.dataset.mvpStyle;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateBattleMvp');state.widgets.push(created);selected=id;save();render();toast('Matchens MVP skapad')}});let mvpGrid=section.querySelector('.mvp-style-grid');if(mvpGrid&&!mvpGrid.querySelector('[data-mvp-frame]')){mvpGrid.insertAdjacentHTML('beforeend',Object.entries(MVP_FRAMES).map(([fid,f])=>`<button data-mvp-frame="${fid}" style="--swatch:${f.accent}"><i>◈</i><b>${f.label}</b></button>`).join(''));mvpGrid.querySelectorAll('[data-mvp-frame]').forEach(b=>{const fid=b.dataset.mvpFrame,frame=MVP_FRAMES[fid];if(!frame)throw new Error('Okänd Matchens MVP-ram: '+fid);const catalogKey='catalog:battlemvp:frame:'+fid,label=frame.label;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateBattleMvp');state.widgets.push(created);selected=id;save();render();toast('MVP · '+label+' skapad')}})}};
setTimeout(()=>{if(view==='editor')render()},50);
const likeFountainCatalog=bind;bind=function(){likeFountainCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-like-fountain]'))return;let section=document.createElement('section');section.dataset.likeFountain='1';section.className='like-fountain-template-section';section.innerHTML='<h4>HJÄRTFONTÄN</h4><button><i>♥</i><span><b>Hjärtfontän</b><small>Flygande hjärtan · transparent</small></span></button>';catalog.prepend(section);const fountainBtn=section.querySelector('button');const catalogKey='catalog:likefountain';fountainBtn.dataset.catalogKey=catalogKey;fountainBtn.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets.push(created);selected=id;save();render();toast('Hjärtfontän skapad')}};
// HAR LAG EN ENGANGSMIGRERING SOM SKREV OM KUNDENS LIKE FOUNTAIN. Borttagen 2026-09-15 (#433).
//   if(!localStorage.getItem('vyra-wide-like-fountain')){ ...width=620, fountainCount=42, fountainHeight=420, fountainSpeed=5... save() }
// Den tvingade fyra varden pa varje Like Fountain vid MOUNT och sparade till molnet utan att
// nagon klickat. Flaggan lag i localStorage - per dator - medan widgeten bor i Postgres, per
// overlay. Varje ny dator, rensad cache eller ominstallation skrev darfor over egna varden igen.
const campaignCatalog=bind;bind=function(){campaignCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-campaign-template]'))return;let section=document.createElement('section');section.dataset.campaignTemplate='1';section.className='campaign-template-section';let gcThemes=[['neon','Neonkväll'],['royal','Kungligt guld'],['glass','Glas'],['minimal','Minimal'],['aurora','Aurora'],['retro','Retroarkad'],['goldrush','Guldrush'],['crystal-garden','Kristallträdgården']],gcOrients=[['landscape','Liggande · 4 på rad'],['portrait','Stående · 2 × 2']];section.innerHTML='<h4>GÅVOKAMPANJ · VARJE TEMA SEPARAT</h4>'+gcThemes.map(([t,tLabel])=>gcOrients.map(([o,oLabel])=>`<button data-campaign-theme="${t}" data-campaign-orient="${o}"><i>🎁</i><span><b>${tLabel}</b><small>${oLabel}</small></span></button>`).join('')).join('');catalog.prepend(section);section.querySelectorAll('button').forEach(b=>{const t=b.dataset.campaignTheme,o=b.dataset.campaignOrient,label=gcThemes.find(x=>x[0]===t)[1],catalogKey='catalog:giftcampaign:'+t+':'+o;b.dataset.catalogKey=catalogKey;b.onclick=()=>{let created=VyraWidgets.create(catalogKey),id=created.id;state.widgets.push(created);selected=id;save();render();toast('Gåvokampanj · '+label+' skapad')}})};
/* Manifestet ar enda sanningen om vilka gavor som finns. Har lag tidigare en hardkodad lista pa 51 namn med sokvagar UTRAKNADE ur namnen, som reserv nar VYRA_GIFTS saknades. Den kunde glida isar fran manifestet, och den slog in tyst - ett andrat skriptordning och valjaren visade 51 gavor i stallet for 1148 utan ett ord. Tomt ar arligare an halvfungerande: syns inga gavor letar man efter felet, syns 51 tror man att det ar meningen. Funktion och inte const: en const laser vardet nar media.js laddas, sa ett manifest som kommer en rad senare skulle aldrig na fram. */function campaignGiftList(){return window.VYRA_GIFTS?.length?window.VYRA_GIFTS:[]}
if(!document.querySelector('link[href="battle-packs.css"]')){let packCss=document.createElement('link');packCss.rel='stylesheet';packCss.href='battle-packs.css';document.head.append(packCss);let textures=document.createElement('link');textures.rel='stylesheet';textures.href='battle-textures.css';document.head.append(textures);let premium=document.createElement('link');premium.rel='stylesheet';premium.href='premium-pack-library.css';document.head.append(premium);let packImages=document.createElement('link');packImages.rel='stylesheet';packImages.href='battle-pack-images.css?v=20261114-1';document.head.append(packImages)}

// Widgetsokningen filtrerar HELA katalogen (granskning 2026-10-17 F06, 2026-10-18 F09). Forut tog
// den bara `.widget-catalog>section`, och VIDEO FX-paketen ligger i en omslagsdiv
// ([data-video-packs]) - de stod kvar vid varje sokning. Nu raknas varje sektion pa alla djup
// (utom inne i en miniatyr), sena sektioner filtreras nar de dyker upp, och noll traffar ger ett
// tomt tillstand med Rensa. En undergrupp i en sektion (rankingens designgrupper med egen <h5>)
// doljs nar ingen av dess kort matchar, och visas igen bara om det var sokningen som dolde den.
// Tomt-noden och knappen ligger FORE katalogen, inte i den: katalogens
// bevakning i overlay-preview.js gor varje ny <button> i katalogen till ett kort.
function vyraFiltreraKatalog(search){let catalog=search&&search.closest('.overlay-widget-gallery,.elements,.elements-panel')?.querySelector('.widget-catalog')||document.querySelector('.widget-catalog');if(!search||!catalog)return;let q=search.value.trim().toLowerCase(),traffar=0;const egen=el=>!el.closest('.owg-thumb');catalog.querySelectorAll('section').forEach(section=>{if(!egen(section))return;let items=[...section.querySelectorAll('button,article')].filter(item=>egen(item)&&item.closest('section')===section),hits=items.filter(item=>item.textContent.toLowerCase().includes(q));section.style.display=!q||hits.length?'':'none';items.forEach(item=>item.style.display=!q||item.textContent.toLowerCase().includes(q)?'':'none');[...section.children].forEach(grupp=>{if(grupp.matches('h4,button,article'))return;let inne=items.filter(item=>grupp.contains(item));if(!inne.length)return;let dold=!!q&&!inne.some(item=>item.style.display!=='none');if(dold){grupp.style.display='none';grupp.dataset.katalogSokDold='1'}else if(grupp.dataset.katalogSokDold){grupp.style.display='';delete grupp.dataset.katalogSokDold}});if(!section.hidden&&!section.closest('[hidden]'))traffar+=hits.length});let tom=catalog.previousElementSibling&&catalog.previousElementSibling.matches('.katalog-nolltraff')?catalog.previousElementSibling:null;if(!tom){tom=document.createElement('div');tom.className='katalog-nolltraff empty-state';tom.innerHTML='<p data-katalog-nolltraff>Inga widgets hittades. Rensa sökningen eller prova ett annat ord.</p><button type="button" class="btn btn-secondary btn-sm" data-katalog-rensa>Rensa sökning</button>';tom.querySelector('[data-katalog-rensa]').onclick=()=>{search.value='';vyraFiltreraKatalog(search);search.focus()};catalog.before(tom)}tom.style.display=q&&traffar===0?"":"none"}
const catalogSearchBind=bind;bind=function(){catalogSearchBind();if(view!=='editor'&&view!=='overlay')return;let search=document.querySelector('.widget-search');if(!search||search.dataset.fullSearch)return;search.dataset.fullSearch='1';search.addEventListener('input',()=>vyraFiltreraKatalog(search));let catalog=document.querySelector('.widget-catalog');if(catalog&&typeof MutationObserver==='function'){let koad=false;new MutationObserver(records=>{if(koad||!search.value.trim()||!search.isConnected)return;if(!records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&!n.closest?.('.owg-thumb')&&(n.matches?.('section,button,article')||n.querySelector?.('section,button,article')))))return;koad=true;queueMicrotask(()=>{koad=false;vyraFiltreraKatalog(search)})}).observe(catalog,{childList:true,subtree:true})}if(search.value.trim())vyraFiltreraKatalog(search)};

// Den gamla prototypen ersattes av det vanliga widget-systemet och ska inte visas i katalogen.
const retiredBattleCatalogBind=bind;bind=function(){retiredBattleCatalogBind();document.querySelector('[data-glove-snipe]')?.remove()};

// OBS/TikTok-länken använder samma canvas och renderer som Studio, utan redigeringsgränssnittet.
// Widgets är positionerade i råa pixlar mot en design-yta på 432x768 — utan denna skalning skulle
// de sitta kvar i sin design-tidsstorlek oavsett vilken upplösning OBS/TikTok LIVE Studio faktiskt
// ger browser-source-fönstret, vilket är orsaken till att overlayen kunde se "större än tänkt" ut.
if(new URLSearchParams(location.search).has('overlay')){
  document.documentElement.classList.add('overlay-output');
  const fitOverlayCanvas=()=>{
    const canvas=document.querySelector('.canvas');
    if(!canvas)return;
    // ?widget= is handled by vyraRenderWidgets() before the markup is built — hiding widgets
    // here would mean every standalone instance was still constructed, animated and in the DOM.
    const scale=Math.min(window.innerWidth/432,window.innerHeight/768);
    canvas.style.left=((window.innerWidth-432*scale)/2)+'px';
    canvas.style.top=((window.innerHeight-768*scale)/2)+'px';
    canvas.style.transform=`scale(${scale})`;
  };
  // Exponerad: layout-safe.js laddas EFTER den har filen, lindar render() utanpa och bygger om
  // hela #view - med en NY .canvas utan skalningen. Den maste kunna passa in duken igen.
  window.VyraOverlayFit=fitOverlayCanvas;
  const overlayFitRender=render;render=function(){overlayFitRender();fitOverlayCanvas()};
  window.addEventListener('resize',fitOverlayCanvas);
  setTimeout(()=>document.querySelector('[data-view="editor"]')?.click(),0);
}

function vyraCatalogIcon(kind){let paths={gift:'<path d="M4 10h16v10H4zM12 10v10M3 7h18v3H3z"/><path d="M12 7H8.5a2.5 2.5 0 1 1 2.2-3.7L12 7Zm0 0h3.5a2.5 2.5 0 1 0-2.2-3.7L12 7Z"/>',heart:'<path d="M20.8 4.7a5.4 5.4 0 0 0-7.7 0L12 5.8l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7L12 21l8.8-8.6a5.4 5.4 0 0 0 0-7.7Z"/>',spotlight:'<path d="m12 3 1.5 4.1L18 8.5l-4.5 1.4L12 14l-1.5-4.1L6 8.5l4.5-1.4L12 3Z"/><path d="M5 14v6h14v-6M8 17h8"/>',target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M22 12h-3M12 22v-3M2 12h3"/>',crown:'<path d="m3 7 4 4 5-7 5 7 4-4-2 11H5L3 7Z"/><path d="M5 18h14"/>',flame:'<path d="M12 22c4.4 0 7-3.1 7-7.1 0-3.3-2-6.4-5.7-9.9.1 3-1.7 4.6-3 5.4.2-2.2-.8-4-2.4-5.4.1 3.8-3 5.7-3 9.9C5 18.9 7.7 22 12 22Z"/><path d="M12 19c1.8 0 3-1.3 3-3 0-1.3-.7-2.5-2-3.7 0 1.2-.7 1.9-1.3 2.3-.1-.9-.5-1.5-1.2-2.1 0 1.5-1.5 2.3-1.5 3.5 0 1.7 1.2 3 3 3Z"/>',shield:'<path d="M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z"/><path d="m9 12 2 2 4-5"/>',diamond:'<path d="m12 3 8 6-8 12L4 9l8-6Z"/><path d="m4 9 8 3 8-3M12 3v18"/>',bolt:'<path d="m13 2-8 12h7l-1 8 8-13h-7l1-7Z"/>',level:'<path d="M5 19h14M7 16l5-11 5 11M9 12h6"/>'};return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[kind]||paths.diamond}</svg>`}
function applyProfessionalCatalogIcons(){document.querySelectorAll('.widget-catalog section button i').forEach(i=>{let text=i.closest('button')?.textContent.toLowerCase()||'',kind=text.includes('campaign')?'gift':text.includes('fountain')||text.includes('like goal')?'heart':text.includes('spotlight')?'spotlight':text.includes('follower goal')?'target':text.includes('fan level')||text.includes('royal')?'crown':text.includes('gifter level')?'level':text.includes('inferno')?'flame':text.includes('cyber')?'shield':text.includes('ice')?'diamond':'bolt';i.innerHTML=vyraCatalogIcon(kind);i.classList.add('vyra-pro-icon')})}
const professionalIconBind=bind;bind=function(){professionalIconBind();if(view==='editor'||view==='overlay')applyProfessionalCatalogIcons()};

function openPagedGiftPicker(w,index){document.querySelector('.gift-picker-modal')?.remove();let modal=document.createElement('div');modal.className='gift-picker-modal';modal.innerHTML=`<div><header><b>VÄLJ GÅVA ${index+1}</b><button type="button" class="vw-ik vw-ik--stang" title="Stäng" aria-label="Stäng">${VW_IK.stang}</button></header><input placeholder="Sök gifts (valfritt)"><section></section><footer class="gift-picker-pages"><button data-page="prev">‹ Föregående</button><strong></strong><button data-page="next">Nästa ›</button></footer></div>`;document.body.append(modal);let page=0,pageSize=30,filtered=campaignGiftList(),section=modal.querySelector('section'),status=modal.querySelector('footer strong');function draw(){let pages=Math.max(1,Math.ceil(filtered.length/pageSize));page=Math.max(0,Math.min(page,pages-1));let start=page*pageSize;section.innerHTML=filtered.slice(start,start+pageSize).map(g=>`<button data-gift-file="${VyraSafe.url(g.file)}" data-gift-name="${VyraSafe.text(g.name)}"><img loading="lazy" src="${VyraSafe.url(g.file)}"><span>${VyraSafe.text(g.name)}</span></button>`).join('');status.textContent=`Sida ${page+1} av ${pages} · ${filtered.length} gifts`;modal.querySelector('[data-page="prev"]').disabled=page===0;modal.querySelector('[data-page="next"]').disabled=page>=pages-1;section.querySelectorAll('button').forEach(b=>b.onclick=()=>{w['giftImage'+index]=b.dataset.giftFile;w['giftName'+index]=b.dataset.giftName;save();modal.remove();render();toast(b.dataset.giftName+' vald')})}modal.querySelector('[data-page="prev"]').onclick=()=>{page--;draw();section.scrollTop=0};modal.querySelector('[data-page="next"]').onclick=()=>{page++;draw();section.scrollTop=0};modal.querySelector('header button').onclick=()=>modal.remove();modal.onclick=e=>{if(e.target===modal)modal.remove()};modal.querySelector('input').oninput=e=>{let q=e.target.value.trim().toLowerCase();filtered=q?campaignGiftList().filter(g=>g.name.toLowerCase().includes(q)):campaignGiftList();page=0;draw()};draw()}
/* Ett skript som utokar bind() efter sista bind()-anropet blir dod kod.

   Den har filen injicerar ett tjugotal skript, och nastan varje ett utokar bind() for att lagga
   till sin egen katalogsektion eller sina egna handlers. Vyn renderas och binder medan de
   fortfarande laddas. Ingenting anropar bind() igen, sa allt som installerats efter den sista
   bindningen kor aldrig — forran anvandaren rakar byta vy.

   Uppmatt i produktion: premium-final.js var laddad, window.VyraStreakPremium fanns med sina sju
   designer, och anda saknades bade VYRA TOPPCOMBO · PREMIUM och TOPPGIVARE · DESIGNVAL helt.
   Bada varselementen bar dataset.finalPremium = null. Ett enda extra bind() byggde bada
   sektionerna, 7 respektive 21 knappar.

   EN LYSSNARE, INTE TJUGO ONLOAD-HAKAR. Att haka i varje injektionsstalle gor det ratt for de
   tjugo som finns i dag och missar det tjugoforsta. load bubblar inte fran <script>, men den kan
   FANGAS — sa en enda lyssnare i capture-fasen pa document tacker varje skript som laddas, aven
   sadana som ingen kommer ihag att haka i.

   Koad till en microtask: en skur av skript ger en ombindning, inte tjugo. Ofarligt att kora om —
   sektionsbygget vaktas av dataset-flaggor och katalogens kortstyling hoppar over redan kopplade
   knappar (overlay-preview.js). */
let vyraRebindKoad=false;
document.addEventListener('load',e=>{
  if(!e.target||e.target.tagName!=='SCRIPT'||vyraRebindKoad)return;
  vyraRebindKoad=true;
  queueMicrotask(()=>{vyraRebindKoad=false;try{if(typeof bind==='function')bind()}catch(err){console.error('[VYRA] ombindning efter skriptladdning misslyckades',err)}});
},true);
// LADDKEDJAN MASTE KUNNA MISSLYCKAS HORBART.
//
// Utan onerror dog kedjan TYST nar live-client.js inte gick att hamta: studio-live.js laddades
// aldrig, och kvar blev platshallaren i studio.js (`toast('TikTok-anslutningen forbereds...')`)
// som ser levande ut men inte gor nagonting. Anvandaren klickar Anslut och far en text, inte en
// anslutning, utan nagon som helst ledtrad om varfor.
//
// onload racker inte som halsotecken: ett skript som KASTAR under korning utloser onload anda.
// Darfor kontrolleras VyraLive, inte bara att filen kom fram.
Promise.resolve().then(()=>{const doda=skal=>{console.error('VYRA: TikTok-anslutningen kunde inte laddas -',skal);if(typeof toast==='function')toast('TikTok-anslutningen kunde inte laddas. Ladda om sidan.')};let falt=document.createElement('script');falt.src='cloud-fields.js?v=20261011-1';falt.onerror=()=>doda('cloud-fields.js gick inte att hamta');falt.onload=()=>{if(!window.VyraCloudFields)return doda('cloud-fields.js kastade under korning');let live=document.createElement('script');live.src='live-client.js?v=20261230-4';live.onerror=()=>doda('live-client.js gick inte att hamta');live.onload=()=>{if(!window.VyraLive)return doda('live-client.js kastade under korning');let ui=document.createElement('script');ui.src='studio-live.js?v=20261229-15';ui.onerror=()=>doda('studio-live.js gick inte att hamta');document.body.append(ui)};document.body.append(live)};document.body.append(falt)});
const campaignPickerBind=bind;bind=function(){campaignPickerBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateGiftCampaign')return;/* En valjare, ett stalle. Har lag tre bind-omslag runt samma knapp: det har som SKAPAR den, plus tva byte-identiska som markte om den och kopplade den till openPagedGiftPicker. Omslagen kor innerst-forst, sa det sista vann alltid - anvandaren fick redan den sidindelade valjaren over hela listan, och den inbyggda 150-modalen som byggdes har hann aldrig anvandas. Bada ar borttagna; knappen kopplas nu direkt dar den skapas. Loopen foljer campaignGiftCount(w) och inte 4: panelen erbjuder upp till sex gavor, och gava 5 och 6 fick annars ingen knapp alls medan deras sokvagsfalt lamnades synligt. */for(let i=0;i<campaignGiftCount(w);i++){let input=document.querySelector('#giftImage'+i),group=input?.closest('.campaign-gift-editor');if(!group||group.querySelector('.open-gift-picker'))continue;let button=document.createElement('button');button.type='button';button.className='open-gift-picker';button.textContent='Öppna alla '+campaignGiftList().length+' gifts';input.closest('label').style.display='none';group.prepend(button);button.onclick=()=>openPagedGiftPicker(w,i)}};


// Ported utility from the backup branch's lazy-bundle-loading system. Defined but left
// dormant/unwired on purpose: the files below are already loaded eagerly further down this
// file (or, for overlay-access.js/billing-client.js, directly by studio.html), so calling
// these on click would create duplicate <script>/<link> tags and double-execute that code
// (duplicate SSE connections, duplicate event bindings, etc). Kept here so a future change
// can adopt click-gated lazy loading deliberately, after auditing which eager loads below to retire.
/* DEN LATA LADDAREN AR BORTTAGEN, INTE INKOPPLAD (#135).

   Har lag `vyraLoadedAssets`, `vyraLoadStyleOnce`, `vyraLoadScriptOnce`, `vyraLoadBundle`,
   `refreshIfVisible` och FEM `ensure*Bundle()` — tio rader lat laddning som ingen anropade.
   Raknat i hela repot hade var och en av de fem exakt EN forekomst: sin egen definition. Allt
   laddas ivrigt i stallet, och alla filer de fem namnde laddas pa annat hall — inget gick
   forlorat med raderingen.

   FOR home-premium AR DEN IVRIGA LADDNINGEN RATT, och det ar matt, inte antaget. Lyssnaren pa
   `vyra-live-event` sitter pa MODULNIVA i overview-premium.js, sa LIVE PULSE-bufferten borjar
   fyllas nar skriptet laddas — inte nar kortet ritas. Laddades paketet forst vid besok pa
   Oversikt fanns ingen lyssnare dessforinnan, och varje handelse som kom medan anvandaren stod i
   editorn vore borta for alltid. Uppmatt i riktig Chrome: en gava skickad fran editorvyn finns
   kvar i pulsen nar Oversikt oppnas. Provet
   `tests/browser/command-center-pulse.browser.test.js` -> "en handelse som kom medan anvandaren
   var i editorn finns kvar" faller om nagon gor laddningen lat igen.

   Kostnaden ar 34 kB (21 kB JS + 13 kB CSS) for en studioanvandare som gar rakt till editorn.
   Issuet trodde att aven OBS-overlays betalade den — det stammer inte: overlay.html laddar inte
   media.js alls, sa den ivriga laddningen nar bara studio.html. */

const bottomDeleteBind=bind;bind=function(){bottomDeleteBind();if(view!=='editor')return;let panel=document.querySelector('.properties'),button=panel?.querySelector('#del');if(button){button.classList.add('delete-at-bottom');panel.append(button)}};
Promise.resolve().then(()=>{['gift-fireworks.css?v=20261020-15','action-event.css?v=20261227-9'].forEach(href=>{let css=document.createElement('link');css.rel='stylesheet';css.href=href;document.head.append(css)});['vyra-masterval.js?v=20260817-tal','action-master.js?v=20261227-1','vyra-tal.js?v=20261229-15','action-event.js?v=20261222-1','action-media.js?v=20260916-facit','action-scenes.js?v=20261227-1','action-options.js?v=20261227-9','action-logg.js?v=20261223-2','action-snabbstart.js?v=20261226-1','action-backup.js?v=20261228-4','action-battle.js?v=20261223-2','action-event-advanced.js?v=20261228-4','gavovideo.js?v=20261031-1','topgift-video.js?v=20261224-1','action-runtime.js?v=20261229-15'].forEach(src=>{let js=document.createElement('script');js.src=src;document.body.append(js)})});
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='overview-premium.css?v=20261020-1';document.head.append(css);let js=document.createElement('script');js.src='overview-premium.js?v=20261230-2';document.body.append(js)});
/* profile-frames-premium.js raderades 2026-08-18: sjalvdeklarerat dott mellansteg vars bindare saknade typvakt och kunde kapa Gift/Alert-familjens picker vid bind() utan render. CSS-filen LEVER — dess .pro-frame-picker-regler stylar dagens ws-picker (button img 58px slar .ws-frame-swatch img 38px) och foljer inte med i raderingen. */
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='profile-frames-premium.css?v=9';document.head.append(css)});
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='toplike-studio.css?v=20261011-1';document.head.append(css);let js=document.createElement('script');js.src='toplike-studio.js?v=20261204-13';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='standalone-widgets.js?v=20260801-2';document.body.append(js)});
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='last-x-alerts.css?v=20261023-14';document.head.append(css);let js=document.createElement('script');js.src='last-x-alerts.js?v=20261226-1';document.body.append(js)});
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='gift-alert-frames.css?v=3';document.head.append(css);let js=document.createElement('script');js.src='gift-alert-frames.js?v=20261204-13';document.body.append(js)});
// Inträdeseffekten för alla widgetar (vyra-intro.js, 2026-10-11): laddas EFTER studio.html:s
// statiska skript, så dess renderkrok ligger utanför approved-rankings.js:s vakt och når även
// Clean Flips markup. Egen rad, inte en andra sträng på raden ovanför (se live-leaderboard).
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='vyra-intro.js?v=20261019-1';document.body.append(js)});
// Skarpa profilbilder (2026-10-11): laddas före live-client.js:s första event — ingest() anropar
// window.VyraStorAvatar.forbattra om modulen finns, annars inget.
Promise.resolve().then(()=>{let js=document.createElement('script');js.setAttribute('src','vyra-stor-avatar.js?v=20261018-1');document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='gift-alert-chrome.js?v=20260807-frameless';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='widget-background.js?v=1';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='live-leaderboard.js?v=20261226-1';document.body.append(js)});
// Own loader line, not a second string on the one above: `js.src=a,b` parses as `(js.src=a),b`, so
// the comma-operator version assigned live-leaderboard.js and dropped this file on the floor — the
// whole zero-state feature was inert in the browser while every code path still looked correct.
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='live-zero-state.js?v=20261202-1';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='stream-time-analytics.js?v=20261223-1';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='action-timers.js?v=20261228-4';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='action-simulator.js?v=20261223-20';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='points-system.js?v=20261223-1';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='obs-client.js?v=20261227-1';document.body.append(js)});
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='tts-chat.css?v=20260923-readable';document.head.append(css);let js=document.createElement('script');js.src='tts-chat.js?v=20261229-15';document.body.append(js)});
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='guide.css?v=20261020-6';document.head.append(css);let js=document.createElement('script');js.src='guide.js?v=20261227-10';document.body.append(js)});
/* Stilmallen laddas har, inte bara skriptet. Den har raden saknade sin css-halva: state-backup.css
   ligger i repot, deployas, och stylar precis de klasser skriptet bygger (.vb-modal, .vb-settings,
   .vb-actions, .vb-versions) - men ingen laddade den, sa sakerhetskopiedialogen renderades ostylad.
   Samma par-monster som grannarna ovan anvander. */
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='state-backup.css?v=20261223-2';document.head.append(css);let js=document.createElement('script');js.src='state-backup.js?v=20261223-2';document.body.append(js)});
/* Fan Level Up:s trigger. Laddas efter media.js sa routeLiveBattleEvent finns att skriva om, och
   den slar upp triggerFanLevelUp vid ANROPET - runtime-controls.js byter ut funktionen mot en koad
   variant en stund efter start. */
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='fan-level-session.js?v=20261118-1';document.body.append(js)});
/* Fan Level Up:s koreografi. Egen fil av samma skal som CLAUDE.md ger: media.js ar storst i repot,
   och gifter-varianten av precis den har mekanismen ligger redan har inne (gifterTransform) och
   ska inte fa sallskap. Kopplingen mot triggern ar idempotent och gors om vid varje skriptladdning,
   sa laddordningen mot runtime-controls.js:s koade trigger inte spelar nagon roll. */
Promise.resolve().then(()=>{let motor=document.createElement('script');motor.src='widget-fas.js?v=20260922-1';motor.onload=()=>{let fan=document.createElement('script');fan.src='fan-fas.js?v=20260819-fabriken';document.body.append(fan);let gifter=document.createElement('script');gifter.src='gifter-fas.js?v=20260820-5';document.body.append(gifter);let streak=document.createElement('script');streak.src='streak-fas.js?v=20260923-1';document.body.append(streak)};document.body.append(motor)});
/* Supportsystemet. Klienten, servern (/api/support/tickets, /api/client-errors) och tabellerna
   fanns fardiga men laddades av ingen — support-client.js band mot [data-extra="wishlist"], en knapp
   wishlist.js tagit over. wishlist.js ar sedan dess borttagen; dess nyckel vyra-wishlist lever
   kvar i session-state.js RETIRED_KEYS enbart for att fortfarande torkas vid kontobyte.
   Felfangsten sitter pa modulnivan i filen, sa den aktiveras av att skriptet laddas. Den samlar
   bara i minnet; ingenting skickas forran anvandaren bifogar tekniska detaljer till ett arende. */
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='support-client.css?v=20261223-1';document.head.append(css);let js=document.createElement('script');js.src='support-client.js?v=20261223-1';document.body.append(js)});
/* LIVE Control Center. Filen och dess CSS fanns i repot sedan forsta produktionsreleasen
   (`8bb0cdf`) och serverades i produktion (200) — men INGENTING laddade dem, sa
   `window.VyraLiveControl` definierades aldrig i korningen. Det ar samma mekanism som en gang
   dolde supportsystemet ovan, och det kostade redan en gang: Command Centers LIVE PULSE fick
   halla en EGEN buffert (overview-premium.js) for att getSnapshot() inte fanns att fraga.

   Skriptet ensamt racker inte. Vyn ritas av en klicklyssnare pa [data-extra="liveControl"], och
   den knappen fanns inte i sidomenyn — en laddad fil utan ingang ar fortfarande onabar. Knappen
   ligger darfor i studio.html, under Insikter. */
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='live-control.css?v=20261227-4';document.head.append(css);let pr=document.createElement('script');pr.src='vyra-problem.js?v=20261119-1';pr.async=false;document.body.append(pr);let js=document.createElement('script');js.src='live-control.js?v=20261228-2';js.async=false;document.body.append(js)});
/* Gifter Level Up:s trigger, samma monster som fan-level-session.js. */
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='gifter-level-session.js?v=20261118-1';document.body.append(js)});
/* Gifter/Fan Level Up i liten storlek: namnplatta, minsta textstorlek och kompaktlage. */
Promise.resolve().then(()=>{if(!document.querySelector('link[data-lv-las]')){const css=document.createElement('link');css.rel='stylesheet';css.href='level-lasbar.css?v=20261012-1';css.dataset.lvLas='1';document.head.append(css)}let js=document.createElement('script');js.src='level-lasbar.js?v=20261025-1';document.body.append(js);let kl=document.createElement('script');kl.src='kompakt-lage.js?v=20261025-2';kl.async=false;document.body.append(kl)});
/* Guardian Emblems trigger, samma monster som fan-level-session.js. Emblemet hade ingen livevag
   alls: enda anroparna av triggern var panelens testknapp har i media.js och kowrappern i
   runtime-controls.js. Kommentaren i tiktok-bridge/bridge.js pastod att klientsidan redan var klar
   for att triggern FANNS - men ingenting anropade den. Laddas efter media.js sa
   routeLiveBattleEvent finns att skriva om, och den slar upp triggerGuardianEmblem vid ANROPET. */
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='guardian-session.js?v=20260905-1';document.body.append(js)});
/* Gift Fireworks trigger, samma monster som fan-level-session.js. Widgeten hade ingen livevag alls:
   enda anroparen var action-runtime.js:62, som bara kors for den som SJALV lagt upp en Action med
   "firework" i widgetnamnet. Uppmatt 2026-08-06 mot deployad kod - en gava genom VyraLive.ingest
   anropade triggern noll ganger medan Toppgåva flippade som den skulle. */
/* Battle MVP:s trigger. Laddas efter media.js sa routeLiveBattleEvent finns att skriva om, och den
   slar upp triggerBattleMvp vid ANROPET — runtime-controls.js byter ut funktionen mot en koad
   variant en stund efter start, och en tidig referens hade darfor gatt forbi kon. */
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='battle-mvp-session.js?v=20261229-14';document.body.append(js)});
/* Fordrojningsmatningen laddas SIST med flit: den som lindar routeLiveBattleEvent sist blir yttersta
   lagret och far eventet forst, vilket ar precis nar natverkstiden ska stampas. Laddades den tidigare
   skulle den mata efter att de fyra sessionsfilerna redan kort. Se latency-probe.js for varfor. */
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='latency-probe.js?v=20261224-1';document.body.append(js)});Promise.resolve().then(()=>{let js=document.createElement('script');js.src='vyra-ny-version.js?v=20261229-12';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='overlay-packages.js?v=20261229-1';document.body.append(js)});

Promise.resolve().then(()=>{let js=document.createElement('script');js.src='custom-widgets.js?v=20261223-2';document.body.append(js)});

Promise.resolve().then(()=>{let js=document.createElement('script');js.src='sound-alerts.js?v=20261121-1';document.body.append(js)});
Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='chatbot-overlay.css?v=1';document.head.append(css);let js=document.createElement('script');js.src='chatbot-overlay.js?v=1';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='overlay-preview.js?v=20261231-1';document.body.append(js)});
/* Overlay-kontrollen: knappen "Kontrollera för OBS" i Overlay-vyn. Bara i studion, aldrig i OBS-utgången. */
if(!new URLSearchParams(location.search).has('overlay'))Promise.resolve().then(()=>{let css=document.createElement('link');css.rel='stylesheet';css.href='overlay-diagnostics.css?v=20261127-1';document.head.append(css);let js=document.createElement('script');js.src='overlay-diagnostics.js?v=20261229-10';document.body.append(js)});
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='overlay-textkontur.js?v=20261015-1';document.body.append(js)});

if(new URLSearchParams(location.search).get('vfxdemo')==='1'){Promise.resolve().then(()=>{let files=['pixi.min.js','vfx-types.js','vfx-performance-monitor.js','vfx-quality-manager.js','vfx-texture-registry.js','vfx-base-particle.js','vfx-particle-pool.js','vfx-flow-field.js','vfx-spawn-zone.js','vfx-renderer.js','vfx-ticker.js','vfx-particle-system.js','vfx-scene.js','vfx-engine.js','vfx-debug-overlay.js','vfx-demo.js'],loadNext=i=>{if(i>=files.length)return;let s=document.createElement('script');s.src=files[i]+'?v=1';s.async=false;s.onload=()=>loadNext(i+1);s.onerror=()=>console.error('[VFX] failed to load',files[i]);document.body.append(s)};loadNext(0)})}
if(new URLSearchParams(location.search).get('vfxdemo')==='2'){Promise.resolve().then(()=>{let files=['pixi.min.js','gsap.min.js','vfx-types.js','vfx-performance-monitor.js','vfx-quality-manager.js','vfx-texture-registry.js','vfx-base-particle.js','vfx-particle-pool.js','vfx-flow-field.js','vfx-spawn-zone.js','vfx-renderer.js','vfx-ticker.js','vfx-particle-system.js','vfx-scene.js','vfx-engine.js','vfx-debug-overlay.js','vfx-fountain-types.js','vfx-rng.js','vfx-crystal-heart-particle.js','vfx-sparkle-particle.js','vfx-trail-pool.js','vfx-fountain-source.js','vfx-fountain-emitter.js','vfx-fountain-debug.js','vfx-fountain-demo.js'],loadNext=i=>{if(i>=files.length)return;let s=document.createElement('script');s.src=files[i]+'?v=1';s.async=false;s.onload=()=>loadNext(i+1);s.onerror=()=>console.error('[VFX] failed to load',files[i]);document.body.append(s)};loadNext(0)})}

/* =================================================================================================
   GUARDIAN-EMBLEM — ett heraldiskt vapen for TikToks Guardians, i fyra praktsteg.

   INTE EN VARIANT AV NAGON ANNAN FAMILJ. Monstret delas med fan-fas.js (fasklasser, utbytbar
   klocka, ett register) men inga data. Koreografin bor i guardian-emblem-fas.js, vapnet i
   guardian-emblem.css, och registret over praktsteg i widget-factory.js.

   REGISTRET RITAR WIDGETEN. Renderaren raknar inte upp delar; den gar igenom STEG[n].delar och
   ritar var och en. Ett femte steg behover darfor bara en rad i registret — och en del som laggs
   till dar kan inte glommas bort har. Det ar samma slutna net som G1 och G-SLUT vaktar.

   ORDNINGEN I REGISTRET ÄR INTE PLACERINGEN. Listan ar stabil sa att G-STEG-PROGRESSION kan kraeva
   prefixlikhet mellan stegen; VAR delarna hamnar bestams av `order` och `z-index` i CSS:en. JS
   bestammer VAD och NAR, CSS bestammer VAR och HUR.

   SPRAKET AVGORS PA ETT STALLE. `VyraGuardianEmblemFas.sprak(w)` ar det stallet — se dess kommentar
   for fallbackordningen. Renderaren fragar och far 'sv' eller 'en'; den kanner inte till navigator,
   och den dag VyraLang byggs andras ingenting har.

   TESTKNAPPEN KOAR PER DEFINITION. Den anropar `window.triggerGuardianEmblem`, och
   runtime-controls.js har bytt ut just det namnet mot en koad variant. Knappen KAN alltsa inte
   kringga kon — till skillnad fran fyrverkeriets testknapp (§2), som byggde raketerna direkt pa
   DOM och behovde lagas i efterhand. Den globala referensen AR kon.
   =============================================================================================== */
function geStegAv(w){let n=Math.round(Number(w.guardianStep));return n>=1&&n<=4?String(n):'3'}
/* SYSKONFILEN AR INTE GARANTERAD, OCH ETT KAST HAR AR DYRT. `render()` gor
   `widgets.map(wh).join('')` — en enda widget som kastar i sin renderare tar HELA duken med sig,
   och streamern ser en tom layout utan forklaring. Uppmatt i PR #222: i en rigg som laddade media.js
   men inte syskonfilen kastade renderaren, och katalogens miniatyrvakt sag det som knappar utan
   miniatyr. I studio.html laddas filerna i rad — men "kan inte intraffa i den ordning vi rakar ha
   idag" ar inte samma sak som robust.

   Reservlistorna nedan ar en sista utvag, inte ett andra beslut. Att de svenska strangarna ar
   identiska med registrets vaktas av ett prov, sa de inte kan glida isar. */
const GE_RESERV=['bild','avatar','namn','undertext'];
function geDelar(steg){
  const F=window.VyraGuardianEmblemFas;
  return (F&&F.DELAR)?F.DELAR:GE_RESERV;
}
function geText(w){
  const F=window.VyraGuardianEmblemFas;
  if(F&&typeof F.sprak==='function')return F.text(F.sprak(w));
  return {banderoll:'BESKYDDARE',undertext:'Tack för ditt beskydd'};
}
/* GEOMETRIN. Reservtabellen speglar registret i guardian-emblem-fas.js och finns av samma skal som
   GE_RESERV en gang gjorde: `render()` gor `widgets.map(wh).join('')`, sa EN widget som kastar i sin
   renderare tar hela duken med sig. Ett prov haller de tva tabellerna identiska. */
const GE_GEO_RESERV={
  1:{bild:'steg-1.png',aspect:0.9842,circle:{left:26.81,top:32.71,width:45.47,height:44.33}},
  2:{bild:'steg-2.png',aspect:1.2071,circle:{left:29.1,top:47.67,width:40.76,height:31.7}},
  3:{bild:'steg-3.png',aspect:1.2646,circle:{left:27.38,top:47.49,width:43.52,height:32.43}},
  4:{bild:'steg-4.png',aspect:1.2859,circle:{left:28.98,top:48.22,width:42.17,height:30.56}}
};
const GE_BILDBAS='assets/guardian-emblem/';
function geGeo(steg){
  const F=window.VyraGuardianEmblemFas;
  if(F&&F.STEG&&F.STEG[steg])return F.STEG[steg];
  return GE_GEO_RESERV[steg]||GE_GEO_RESERV[3];
}
function geCirkel(geo){
  const c=geo.circle,a=Number(geo.aspect)>0?Number(geo.aspect):1,hB=c.height*a,d=Math.min(c.width,hB),r=v=>Math.round(v*1000)/1000;
  return {left:r(c.left+(c.width-d)/2),top:r(c.top+(hB-d)/2/a),width:r(d),height:r(d/a)};
}
function geDel(namn,w,t,geo){
  switch(namn){
    /* Bilden bar sitt eget hojd-bredd-forhallande genom `padding-top` i procent. Den tekniken later
       ladan folja konstverket i stallet for tvartom — satter man hojden i pixlar racker det att ett
       steg byts ut mot en bild med annan proportion for att emblemet ska bli utdraget. */
    case 'bild':return '<div class="ge-bild" style="padding-top:'+(geo.aspect*100).toFixed(3)+'%">'
      +'<img src="'+GE_BILDBAS+geo.bild+'" alt="">'
      +geDel('avatar',w,t,geo)+'</div>';
    /* Avatarhalet star dar det MATTS i bilden, inte dar nagon gissat. Samma falt som mvpf-photo. */
    /* RUND, inte halets ellips (verifieringen 2026-10-18): halet ar uppmatt i procent av bildens
       bredd OCH hojd, och i steg 1-4 blev det 4-7 % ovalt (steg 3: 43,52 mot 41,01 bredd-enheter, en
       profilbild pa 165x155 px i alla storlekar). Cirkeln far halets minsta matt som diameter och
       centreras i det; matten raknas om i samma procentenheter som halet. */
    case 'avatar':{let bild=String(w.guardianAvatar||'').trim(),c=geCirkel(geo);
      return '<div class="ge-avatar" style="left:'+c.left+'%;top:'+c.top+'%;width:'+c.width+'%;height:'+c.height+'%">'
        +(bild?'<img src="'+VyraSafe.url(bild)+'" alt="">':'')+'</div>'}
    case 'namn':return w.guardianShowUsername===false?'':'<div class="ge-namn">'+VyraSafe.text(w.guardianUsername||'@Guardian')+'</div>';
    case 'undertext':{let egen=String(w.guardianCustomText||'').trim();
      return '<div class="ge-undertext">'+VyraSafe.text(egen||t.undertext)+'</div>'}
    default:return '';
  }
}
function guardianEmblemHtml(w){
  let steg=geStegAv(w),t=geText(w),geo=geGeo(steg),delar=geDelar(steg);
  let inne=delar.filter(d=>d!=='avatar').map(d=>geDel(d,w,t,geo)).join('');
  return `<div class="widget guardian-emblem ge-step-${steg}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||400}px;height:${w.height||480}px;zoom:${w.widgetScale||1}">${inne}${selected===w.id?'<span class="resize-handle">&#8600;</span>':''}</div>`;
}
const emblemWh=wh;wh=function(w){return w.type==='templateGuardianEmblem'?guardianEmblemHtml(w):emblemWh(w)};

const emblemProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateGuardianEmblem')return emblemProps();
  let vald=(v,mot)=>v===mot?' selected':'';
  let steg=geStegAv(w),sprak=w.guardianLang||'auto';
  /* OPTIONERNA STAR UTSKRIVNA, INTE GENERERADE. En `.map()` over en lokal lista hade varit kortare
     — och hade gjort listan till en FEMTE kalla for vilka praktsteg som finns, oläsbar for G-SLUT
     som laser kallkoden. Fyra rader dubblering ar billigare an en vakt som inte kan se panelen. */
  return `<h3>GUARDIAN-EMBLEM</h3><div class="template-badge">REDIGERBAR ALERT</div><div hidden><input id="pt" value="${VyraSafe.text(w.title||'')}"><input id="pv" value=""></div>`
    +`<div class="property-group"><h4>INNEHÅLL</h4>`
    +`<label>Användarnamn<input id="geUsername" value="${VyraSafe.text(w.guardianUsername||'@Guardian')}"></label>`
    +`<label>Egen text<textarea id="geCustomText" rows="2">${VyraSafe.text(w.guardianCustomText||'')}</textarea></label>`
    +`<div class="switch-row one"><label><input id="geShowUsername" type="checkbox" ${w.guardianShowUsername===false?'':'checked'}> Visa användarnamnet</label></div></div>`
    +`<div class="property-group"><h4 data-ge-prakt>PRAKT</h4>`
    +`<label data-ge-steg>Praktsteg<select id="geStep">`
    +`<option value="1"${vald('1',steg)}>Steg 1 · Ram (400×330)</option>`
    +`<option value="2"${vald('2',steg)}>Steg 2 · Sköld (400×360)</option>`
    +`<option value="3"${vald('3',steg)}>Steg 3 · Hjort (400×495)</option>`
    +`<option value="4"${vald('4',steg)}>Steg 4 · Full prakt (400×585)</option>`
    +`</select></label>`
    +`<label>Språk<select id="geLang"><option value="auto"${vald('auto',sprak)}>Följ webbläsaren</option><option value="sv"${vald('sv',sprak)}>Svenska</option><option value="en"${vald('en',sprak)}>Engelska</option></select></label></div>`
    +`<div class="property-group"><h4>TESTA</h4><button id="testGuardianEmblem">Testa Guardian-emblemet</button>`
    +`<small>Går genom samma kö som en riktig Guardian — inte snabbare.</small></div>`
    /* POSITION & STORLEK + Ta bort saknades (uppmätt 2026-10-11): enda panelen av 60 utan dem.
       Samma grid och samma id:n som mallpanelerna, så advancedPropertyBind och #del-hanteraren i
       studio.js tar dem utan egen kod här. */
    +`<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||300}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`;
};

const emblemBind=bind;bind=function(){emblemBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateGuardianEmblem')return;
  /* LIVE-VAGEN, INTE render(). `render()` river hela vyn, egenskapspanelen inkluderad — anropad
     fran en `oninput` byts faltet man skriver i ut vid varje tangenttryck. Mallen ar giftFieldBind:
     input patchar bara canvasnoden, change committar. Vaktat av tests/panel-live-path.test.js, som
     harleder sin fillista ur `props=function`/`bind=function`. */
  let falt=(id,nyckel)=>{let el=document.querySelector(id);if(!el)return;
    el.oninput=e=>vyraLivePatch(w,el,nyckel,e.target.value);
    el.onchange=e=>{w[nyckel]=e.target.value;save();vyraRenderKeepingPanel()}};
  falt('#geUsername','guardianUsername');falt('#geCustomText','guardianCustomText');
  /* Praktsteget byter BADE utseende och matt, sa det committar direkt — det finns ingen meningsfull
     mellanposition att forhandsvisa i en select. Matten laser fabrikens EGEN tabell i stallet for
     en kopia har: tva stallen med matt blir forr eller senare tva olika matt.
     INOM DUKEN (F02): lag emblemet helt pa duken fore bytet och skjuter det nya mattet ut det, far
     det samma passning som en nyskapad widget. Lag det redan delvis utanfor ar det ett val - da
     flyttas ingenting. */
  let vaxel=(id,nyckel)=>{let el=document.querySelector(id);if(!el)return;
    el.onchange=e=>{let inne=nyckel==='guardianStep'&&window.VyraGrans&&VyraGrans.inneHelt(w.id);
      w[nyckel]=nyckel==='guardianStep'?Number(e.target.value):e.target.value;
      if(nyckel==='guardianStep'){let m=VyraWidgets.variants('guardianemblem.matt')[e.target.value];if(m){w.width=m[0];w.height=m[1]}}
      save();vyraRenderKeepingPanel();if(inne)VyraGrans.flyttaIn([w.id])}};
  vaxel('#geStep','guardianStep');vaxel('#geLang','guardianLang');
  let visa=document.querySelector('#geShowUsername');if(visa)visa.onchange=e=>{w.guardianShowUsername=e.target.checked;save();vyraRenderKeepingPanel()};
  /* TESTKNAPPEN. Anropar det globala namnet och inget annat — ingen klass satts har, ingen
     koreografi startas har, och ingenting skrivs till widgeten. `__test` sager bara at triggern att
     hoppa over gatet, precis som fan- och gifter-familjerna gor. */
  let testa=document.querySelector('#testGuardianEmblem');if(testa)testa.onclick=()=>{
    window.triggerGuardianEmblem({username:w.guardianUsername||'@Guardian',__test:true})};
};

/* KATALOGSEKTIONEN. Utan den gar widgeten inte att skapa fran granssnittet — fabriken kan bygga
   den, men ingen knapp ber om det. En familj som bara nas via en katalognyckel i konsolen ar inte
   levererad, och docs/katalogkarta.md (som CI genererar ur knapparna) hade inte kant till den.

   `data-guardian-emblem` ar grinden mot dubbel injektion. bind() kor pa varje render, och utan den
   hade sektionen lagts till en gang per omrendering — samma falla som mvpFrameOptions loste. */
const emblemCatalog=bind;bind=function(){emblemCatalog();if(view!=='editor'&&view!=='overlay')return;
  let catalog=document.querySelector('.widget-catalog');
  if(!catalog||catalog.querySelector('[data-guardian-emblem]'))return;
  let geSteg=[['1','Ram','400×450 · ringen ensam'],['2','Hjort','400×535 · geviret och två kristaller'],['3','Krona','400×560 · krona och fyra kristaller'],['4','Kungakrona','400×570 · kungakronan och vingarna']];
  let section=document.createElement('section');
  section.dataset.guardianEmblem='1';
  section.className='guardian-emblem-template-section';
  section.innerHTML='<h4>GUARDIAN-EMBLEM · 4 PRAKTSTEG</h4>'
    +geSteg.map(([n,titel,under])=>`<button data-ge="${n}"><i>&#9670;</i><span><b>${titel}</b><small>${under}</small></span></button>`).join('');
  catalog.prepend(section);
  section.querySelectorAll('button').forEach(knapp=>{
    let nyckel='catalog:guardianemblem:'+knapp.dataset.ge;
    knapp.dataset.catalogKey=nyckel;
    knapp.onclick=()=>{
      let skapad=VyraWidgets.create(nyckel);
      /* Ett emblem i taget i layouten. Tva samtidiga vapen ar inte en design, det ar tva alerts som
         talar i mun pa varandra — samma regel som Ny följare foljer. */
      state.widgets=state.widgets.filter(w=>VyraWidgets.isStandalone(w)||w.type!=='templateGuardianEmblem');
      state.widgets.push(skapad);selected=skapad.id;save();render();
      toast('Guardian-emblem skapad')}});
};

/* EN NOD I TAGET (panelspecifikationen 2.4): triggern anropar guardianSpelaPa per emblem, ▶ Testa
   widget för klonens nod (vyra-alert-panel.js). Inget filter på state.widgets, ingen kö, ingen
   skrivning på w och ingen save(). o.setTimeout/o.clearTimeout är testmotorns klocka. */
function guardianSpelaPa(box,w,event,o){
    o=o||{};const satt=o.setTimeout||((f,ms)=>setTimeout(f,ms)),rensa=o.clearTimeout||(id=>clearTimeout(id));
    if(event.username){let namn=box.querySelector('.ge-namn');if(namn)namn.textContent=String(event.username)}
    // BILDEN SATTES ALDRIG. Namnet ovan skrevs over vid varje traff, men avataren lamnades kvar pa
    // studions egen `guardianAvatar` — sa emblemet visade fel person, eller ingen alls.
    //
    // Uppmatt 2026-09-05: bryggan skickar en giltig profileImage (vidarebefordrad 2 ms efter
    // BARRAGE), guardian-session.js skickar den vidare, och provet "avsandarens profilbild foljer
    // med" ar gront — hela kedjan bar bilden anda hit, och har slangdes den.
    //
    // Halet kan vara TOMT: geDel('avatar') ritar bara ett <img> nar w.guardianAvatar ar satt. Utan
    // ett element att uppdatera hade en ren `img.src`-tilldelning tigit i just det vanligaste
    // fallet — en widget dar streamern aldrig valt nagon bild.
    {
      let hal=box.querySelector('.ge-avatar');
      if(hal){
        let img=hal.querySelector('img');
        // Varje entré väljer sitt eget foto. Utan bild används reservbilden, aldrig förra tittaren.
        const bild=String(event.profileImage||w.guardianAvatar||'').trim();
        if(bild){
          if(!img){img=document.createElement('img');img.alt='';hal.append(img)}
          img.src=VyraSafe.src(bild);
        }else if(img)img.remove();
      }
    }
    box.classList.remove('ge-active');void box.offsetWidth;box.classList.add('ge-active');
    rensa(box._geTimer);
    let F=window.VyraGuardianEmblemFas;
    // FASKLOCKAN STARTAS HAR, inte av ett omslag runt det globala namnet. Omslaget i
    // guardian-emblem-fas.js sag bara lador vars _geTimer bytts UNDER sitt synkrona anrop. Laddades
    // filen efter runtime-controls.js 500 ms-lindning blev kedjan ko -> fas -> ko -> triggern:
    // alerten kom 8 s sent och utan ge-fas-*, och Bla kristall/Gron aura doldes helt. Uppmatt
    // 2026-10-18 i en riktig overlay med fas-filen fordrojd 4 s.
    if(F&&typeof F.spela==='function')F.spela(box);
    box._geTimer=satt(()=>{box.classList.remove('ge-active')},Math.max(F&&F.total?F.total():0,6500));
}
window.guardianSpelaPa=guardianSpelaPa;
/* Triggern. Tander varje emblem, byter ut `_geTimer` sa guardian-emblem-fas.js kan se exakt vilka
   lador som triggades, och tar ned alerten nar visningstiden gatt ut. */
function triggerGuardianEmblem(event={}){
  // En dold widget tands aldrig i sandningen (overlay-dolda.js), samma regel som triggerGloveSnipe.
  let widgets=state.widgets.filter(w=>w.type==='templateGuardianEmblem'&&!w.hidden);
  if(!widgets.length)return;
  widgets.forEach(w=>{
    let box=document.querySelector(`[data-id="${w.id}"]`);
    if(!box)return;
    guardianSpelaPa(box,w,event);
  });
}
window.triggerGuardianEmblem=triggerGuardianEmblem;
// Signalen till guardian-emblem-fas.js att inte linda namnet. Ett globalt varde och inte en
// egenskap pa funktionen: nar fas-filen kor kan window.triggerGuardianEmblem redan vara kons omslag.
window.VyraGuardianTriggerStartarFas=true;

/* VYRA_PREMIUM_WIDGET_BUNDLE_20260812
   Activates the premium widget files that are already versioned in this repository.
   Keep the scripts sequential: premium-final and runtime-controls both extend bind(). */
Promise.resolve().then(()=>{
  // Premium-renderarna ersatter de klassiska renderarna. Den har maste bytas nar
  // premium-final.* andras; annars kan en cachead gammal renderer rita grunddesignen
  // samtidigt som panelen redan erbjuder de nya stilnamnen.
  const version='20261230-3';
  ['premium-final.css','runtime-controls.css','guardian-emblem-models.css','goal-motion.css','topgift-designer.css'].forEach(href=>{
    if(document.querySelector('link[href^="'+href+'"]'))return;
    const css=document.createElement('link');
    css.rel='stylesheet';
    css.href=href+'?v='+version;
    css.dataset.vyraWidgetBundle='premium';
    document.head.append(css);
  });
  const scripts=['guardian-emblem-models.js','premium-final.js','topgift-pension.js','topgift-designer.js','runtime-controls.js','chatbot-controls.js','goal-motion.js','like-fountain-portal.js','skattkista.js','latonskningar.js','streamdeck.js'];
  const loadNext=index=>{
    if(index>=scripts.length)return;
    const src=scripts[index];
    if(document.querySelector('script[src^="'+src+'"]')){loadNext(index+1);return}
    const js=document.createElement('script');
    js.src=src+'?v='+version;
    js.async=false;
    js.dataset.vyraWidgetBundle='premium';
    js.onload=()=>loadNext(index+1);
    js.onerror=()=>console.error('[VYRA] failed to load premium widget module',src);
    (document.body||document.head).append(js);
  };
  loadNext(0);
});

/* GIFT JAR. Sju modeller, en burk som fylls av riktiga gavor.
   RUNTIME-TILLSTANDET LIGGER I EN Map, ALDRIG PA WIDGETOBJEKTET. Antalet gavor ar live-data;
   skrevs det till w.jarCount hade varje gava hamnat i den sparade layouten och blivit ett
   angra-steg. Det ar exakt tech-debt punkt 3, och den skulden ska inte aterskapas i en ny widget.
   Darfor: dropIntoGiftJar() rors DOM direkt och anropar aldrig save() eller render(). */
const GIFT_JAR_MODELS=VyraWidgets.variants('giftjar.model');
const giftJarRuntime=new Map();
function giftJarState(w){let live=giftJarRuntime.get(String(w.id));if(!live){live={count:Math.max(0,+w.jarCount||0),serial:0,timer:0,items:[]};giftJarRuntime.set(String(w.id),live)}return live}
/* Sokningen matchar EXAKT widget-id och ar begransad till de ytor dar widgets faktiskt ritas.
   Att bara saga '.canvas' racker inte: uppmatt 2026-08-10 renderas burken i overlay-vyn i
   .overlay-live-preview-stage, och .canvas finns inte pa den sidan alls — en .canvas-begransning
   hade gjort att live-gavor aldrig nadde burken dar anvandaren faktiskt tittar pa den.
   Id-matchningen ar det som barer sakerheten; behallarlistan ar batesele. Samma verkan som
   gift-fireworks.js, som soker pa [data-id="..."] utan behallare alls. */
const GIFT_JAR_YTOR='.canvas,.overlay-live-preview-stage,.overlay-stage,#view';
function giftJarRoot(w){return [...document.querySelectorAll(GIFT_JAR_YTOR)].flatMap(yta=>[...yta.querySelectorAll('.gift-jar-widget')]).find(node=>node.dataset.id===String(w.id))||null}
function giftJarKey(value){return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/gi,'').toLowerCase()}
/* Gift Jar tar emot ALLA gavor. Punkt.
   Har fanns ett filter (vald gava / minsta coins) som foljde med fran referensgrenen utan
   att nagon fragade om det horde hemma. En burk som bara tar emot en gavosort ar ingen
   gavoburk.
   Redan sparade widgetar kan bara jarFilterMode, jarGiftName och jarMinCoins fran den
   tiden. De IGNORERAS — de raderas inte. Livevagen far aldrig skriva till den sparade
   layouten, och att stada bort falt vore precis den blinda skrivning §3 handlar om. */
function giftJarAccepts(){return true}
function giftJarImage(detail){let name=detail.giftName||detail.gift||detail.name,match=window.VyraGiftImages?.resolve?.(name),source=detail.giftImage||match?.file;return source?VyraSafe.src(source):''}
function updateGiftJarMeter(w,root,live){if(!root)return;let capacity=Math.max(1,+w.jarCapacity||50),progress=Math.min(100,live.count/capacity*100),counter=root.querySelector('.gift-jar-counter strong'),fill=root.querySelector('.gift-jar-fill');if(counter)counter.textContent=live.count+' / '+capacity;if(fill)fill.style.height=progress+'%';root.classList.toggle('jar-full',live.count>=capacity)}
function resetGiftJar(w){let live=giftJarState(w),root=giftJarRoot(w);clearTimeout(live.timer);live.timer=0;live.count=0;live.items.length=0;if(root)root.querySelectorAll('.gift-jar-item').forEach(item=>item.remove());updateGiftJarMeter(w,root,live)}
/* Ingen innerHTML har: varje partikel byggs som element och gavonamnet nar aldrig HTML-tolken.
   Namnet kommer fran TikTok via molnet och ar inte betrott innehall. */
function dropIntoGiftJar(w,detail={},forcedAmount){let root=giftJarRoot(w);if(!root||w.hidden||!giftJarAccepts(w,detail))return;let live=giftJarState(w),amount=Math.max(1,Math.floor(forcedAmount??(+detail.count||+detail.repeatCount||+detail.combo||1))),image=giftJarImage(detail),particles=Math.min(12,amount),well=root.querySelector('.gift-jar-items');live.count+=amount;for(let i=0;i<particles;i+=1){let item=document.createElement('span'),serial=live.serial++,settle=Math.max(8,72-Math.floor((serial%50)/6)*8);live.items.push({serial,image});item.className='gift-jar-item';item.style.setProperty('--jar-x',(12+(serial*37)%76)+'%');item.style.setProperty('--jar-y',settle+'%');item.style.setProperty('--jar-r',(-24+(serial*17)%49)+'deg');item.style.setProperty('--jar-delay',(i*.055)+'s');if(image){let img=document.createElement('img');img.alt='';img.src=image;item.append(img)}else item.textContent=w.jarSymbol||'\u25c6';well?.append(item)}if(live.items.length>50)live.items.splice(0,live.items.length-50);if(well)while(well.childElementCount>50)well.firstElementChild?.remove();updateGiftJarMeter(w,root,live);let capacity=Math.max(1,+w.jarCapacity||50),delay=Math.max(0,+w.jarAutoResetMs||0);if(live.count>=capacity&&delay>0){clearTimeout(live.timer);live.timer=setTimeout(()=>resetGiftJar(w),delay)}}
function triggerGiftJarDrop(detail={}){if(typeof state==='undefined'||!Array.isArray(state.widgets))return;state.widgets.filter(w=>w.type==='templateGiftJar').forEach(w=>dropIntoGiftJar(w,detail,detail.__amount))}
window.triggerGiftJarDrop=triggerGiftJarDrop;
window.addEventListener('vyra-live-event',event=>{let detail=event.detail||{},type=String(detail.type||detail.event||'').toLowerCase();if(type.includes('gift'))triggerGiftJarDrop(detail)});
/* Teardown vid kontobyte. Utan den bar runtime-Mappen forra kontots antal in i nasta session -
   samma lacka som tatades for angra/gor om. Widgetkontraktet kraver det. */
window.addEventListener('vyra-session-ended',()=>{giftJarRuntime.forEach(live=>clearTimeout(live.timer));giftJarRuntime.clear()});
function giftJarHtml(w){let model=GIFT_JAR_MODELS[w.jarModel]||GIFT_JAR_MODELS.lion,live=giftJarState(w),capacity=Math.max(1,+w.jarCapacity||50),progress=Math.min(100,live.count/capacity*100),items=live.items.map(entry=>{let serial=entry.serial,settle=Math.max(8,72-Math.floor((serial%50)/6)*8),content=entry.image?'<img src="'+VyraSafe.url(entry.image)+'" alt="">':VyraSafe.text(w.jarSymbol||model.symbol);return '<span class="gift-jar-item" style="--jar-x:'+(12+(serial*37)%76)+'%;--jar-y:'+settle+'%;--jar-r:'+(-24+(serial*17)%49)+'deg;--jar-delay:0s">'+content+'</span>'}).join('');return '<div class="widget gift-jar-widget jar-'+VyraSafe.text(w.jarModel||'crystal')+(selected===w.id?' selected':'')+'" data-id="'+w.id+'" style="left:'+w.x+'px;top:'+w.y+'px;width:'+(w.width||250)+'px;--jar:'+VyraSafe.text(w.jarAccent||model.accent)+';--jar-light:'+VyraSafe.text(w.jarLight||model.light)+';zoom:'+(w.widgetScale||1)+'"><div class="gift-jar-aura"></div><div class="gift-jar-crown"><i></i><b>'+VyraSafe.text(w.jarSymbol||model.symbol)+'</b><i></i></div><div class="gift-jar-lid"><i></i><i></i><i></i></div><div class="gift-jar-glass"><div class="gift-jar-fill" style="height:'+progress+'%"></div><div class="gift-jar-items">'+items+'</div><div class="gift-jar-shine"></div><div class="gift-jar-facets"><i></i><i></i><i></i></div></div><div class="gift-jar-base"><i></i><strong>'+VyraSafe.text(model.label)+'</strong><i></i></div><div class="gift-jar-counter" style="display:'+(w.jarShowCounter===false?'none':'flex')+'"><span>GIFTS</span><strong>'+live.count+' / '+capacity+'</strong></div>'+(selected===w.id?'<span class="resize-handle">\u2198</span>':'')+'</div>'}
const giftJarWh=wh;wh=function(w){return w.type==='templateGiftJar'?giftJarHtml(w):giftJarWh(w)};
const giftJarProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateGiftJar')return giftJarProps();return '<h3>GÅVOBURK</h3><div class="template-badge" data-jar-modeller>7 MODELLER \u00b7 GÅVOR LIVE</div><div hidden><input id="pt" value="'+VyraSafe.text(w.title||'Gåvoburk')+'"><input id="pv" value=""></div><div class="property-group"><h4>ALLM\u00c4NT</h4><label>Modell<select id="jarModel">'+Object.entries(GIFT_JAR_MODELS).map(([id,m])=>'<option value="'+id+'" '+(w.jarModel===id?'selected':'')+'>'+VyraSafe.text(m.label)+'</option>').join('')+'</select></label><div class="switch-row one"><label><input id="jarShowCounter" type="checkbox" '+(w.jarShowCounter===false?'':'checked')+'> Visa r\u00e4knare</label></div><div class="property-grid"><label>Full vid<input id="jarCapacity" type="number" min="1" max="9999" value="'+(w.jarCapacity||50)+'"></label><label>Auto-reset, ms<input id="jarAutoReset" type="number" min="0" max="60000" step="500" value="'+(w.jarAutoResetMs||0)+'"></label></div></div><div class="property-group"><h4>F\u00c4RGER</h4><div class="color-grid"><label>Huvudf\u00e4rg<input id="jarAccent" type="color" value="'+VyraSafe.text(w.jarAccent||'#b98cff')+'"></label><label>Ljus<input id="jarLight" type="color" value="'+VyraSafe.text(w.jarLight||'#76e7ff')+'"></label></div></div><div class="property-group"><h4>TEST OCH RESET</h4><div class="property-actions"><button id="jarDropTest" type="button">Sl\u00e4pp 5 testg\u00e5vor</button><button id="jarReset" type="button">T\u00f6m burken</button></div><button id="jarDefaults" type="button">\u00c5terst\u00e4ll till standard</button></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="'+(w.x||0)+'"></label><label>Y<input id="propY" type="number" value="'+(w.y||0)+'"></label><label>Bredd<input id="propWidth" type="number" min="100" max="700" value="'+(w.width||250)+'"></label><label>Lager<input id="propLayer" type="number" min="0" max="99" value="'+(w.layer||1)+'"></label></div></div><button class="delete" id="del">Ta bort</button>'};
const giftJarBind=bind;bind=function(){giftJarBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||w.type!=='templateGiftJar')return;let set=(id,key,num=false)=>{let el=document.querySelector(id);if(el)el.onchange=e=>{w[key]=num?+e.target.value:e.target.value;save();render()}};set('#jarCapacity','jarCapacity',true);set('#jarAutoReset','jarAutoResetMs',true);set('#jarAccent','jarAccent');set('#jarLight','jarLight');document.querySelector('#jarShowCounter')?.addEventListener('change',e=>{w.jarShowCounter=e.target.checked;save();render()});document.querySelector('#jarModel')?.addEventListener('change',e=>{let m=GIFT_JAR_MODELS[e.target.value];w.jarModel=e.target.value;w.jarAccent=m.accent;w.jarLight=m.light;w.jarSymbol=m.symbol;save();render()});document.querySelector('#jarDropTest')?.addEventListener('click',()=>triggerGiftJarDrop({type:'gift',giftName:'Rose',giftImage:'assets/gifts/events/0001_Rose.png',__amount:5}));document.querySelector('#jarReset')?.addEventListener('click',()=>resetGiftJar(w));document.querySelector('#jarDefaults')?.addEventListener('click',()=>{let m=GIFT_JAR_MODELS.lion;Object.assign(w,{jarModel:'lion',jarAccent:m.accent,jarLight:m.light,jarSymbol:m.symbol,jarCapacity:50,jarShowCounter:false,jarAutoResetMs:0});resetGiftJar(w);save();render()})};
const giftJarCatalogBind=bind;bind=function(){giftJarCatalogBind();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-gift-jar]'))return;let section=document.createElement('section');section.dataset.giftJar='1';section.className='gift-jar-template-section';let rubrik=document.createElement('h4');rubrik.textContent='GÅVOBURK \u00b7 VARJE MODELL SEPARAT';section.append(rubrik);Object.entries(GIFT_JAR_MODELS).forEach(([model,m])=>{let button=document.createElement('button');button.style.setProperty('--swatch',m.accent);let ikon=document.createElement('i');ikon.textContent=m.symbol;let text=document.createElement('span'),namn=document.createElement('b'),under=document.createElement('small');namn.textContent=m.label;under.textContent='Gåvor live \u00b7 transparent';text.append(namn,under);button.append(ikon,text);button.dataset.jarModel=model;button.dataset.catalogKey='catalog:giftjar:'+model;/* Nyckeln skrivs EN gang och lases tillbaka ur knappen. Att upprepa strangen i create() gor att den publicerade nyckeln och den anvanda kan sara sig — ett prov vaktar just det. */button.onclick=()=>{let created=VyraWidgets.create(button.dataset.catalogKey);state.widgets.push(created);selected=created.id;save();render();toast(m.label+' skapad')};section.append(button)});catalog.prepend(section)};

Promise.resolve().then(()=>{if(!document.querySelector('link[data-mvp-celebrations]')){let css=document.createElement('link');css.rel='stylesheet';css.href='battle-mvp-celebrations.css?v=20261204-1';css.dataset.mvpCelebrations='1';document.head.append(css)}let js=document.createElement('script');js.src='battle-mvp-celebrations.js?v=20261204-13';document.body.append(js)});

// Supernova shares the VFX ticker; load its dependencies before the fireworks entry point.
Promise.resolve().then(()=>{
  const files=['vfx-types.js?v=20260912-2','vfx-ticker.js?v=20260912-2','gift-classics-engine.js?v=20260912-3','vfx-rng.js?v=20260925-natural1','gift-natural-engine.js?v=20261018-1','gift-festival-engine.js?v=20261018-1','gift-supernova-engine.js?v=20261019-1','gift-fireworks.js?v=20261224-3','gift-fireworks-session.js?v=20261210-1','gift-supernova-panel.js?v=20261210-1'];
  const next=i=>{if(i>=files.length)return;const script=document.createElement('script');script.src=files[i];script.async=false;script.onload=()=>next(i+1);script.onerror=()=>console.error('Kunde inte ladda',files[i]);document.body.append(script)};
  next(0);
});

// Playground-widgetar: Top Gifter Podium, Top Streak Flip, Goal Pro (egen renderare + HD-ramar i assets/playground/).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-playground-widgets]')){let css=document.createElement('link');css.rel='stylesheet';css.href='playground-widgets.css?v=20261227-9';css.dataset.playgroundWidgets='1';document.head.append(css)}
  const files=['playground-assets.js?v=20261204-13','playground-widgets.js?v=20261228-1'];
  const next=i=>{if(i>=files.length)return;const s=document.createElement('script');s.src=files[i];s.async=false;s.onload=()=>next(i+1);s.onerror=()=>console.error('Kunde inte ladda',files[i]);document.body.append(s)};
  next(0);
});

// Gift Bubbles - systerwidget till Gift Fireworks, egen fristaende canvas/DOM-motor.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-gift-bubbles]')){let css=document.createElement('link');css.rel='stylesheet';css.href='gift-bubbles.css?v=20260928-1';css.dataset.giftBubbles='1';document.head.append(css)}
  const files=['gift-bubbles.js?v=20261227-9','gift-bubbles-session.js?v=20261018-state'];
  const next=i=>{if(i>=files.length)return;const s=document.createElement('script');s.src=files[i];s.async=false;s.onload=()=>next(i+1);s.onerror=()=>console.error('Kunde inte ladda',files[i]);document.body.append(s)};
  next(0);
});

// Heart Fireworks - modell 2, egen fristaende canvas-motor (skotten formar hjartan).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-heart-fireworks]')){let css=document.createElement('link');css.rel='stylesheet';css.href='heart-fireworks.css?v=20260928-1';css.dataset.heartFireworks='1';document.head.append(css)}
  const files=['heart-fireworks.js?v=20261204-13','heart-fireworks-session.js?v=20261018-7'];
  const next=i=>{if(i>=files.length)return;const s=document.createElement('script');s.src=files[i];s.async=false;s.onload=()=>next(i+1);s.onerror=()=>console.error('Kunde inte ladda',files[i]);document.body.append(s)};
  next(0);
});

// Boxgame-klocka - rondtimer med 10->1-alert, sifferutrop och slutklocka (boxgame-klocka.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-boxgame]')){let css=document.createElement('link');css.rel='stylesheet';css.href='boxgame-klocka.css?v=20261025-1';css.dataset.boxgame='1';document.head.append(css)}
  const s=document.createElement('script');s.src='boxgame-klocka.js?v=20261204-13';s.async=false;s.onerror=()=>console.error('Kunde inte ladda boxgame-klocka.js');document.body.append(s);
});

// Gåvotimer - nedräkning som gåvor förlänger, tre utseenden (gavotimer.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-gavotimer]')){let css=document.createElement('link');css.rel='stylesheet';css.href='gavotimer.css?v=20261223-1';css.dataset.gavotimer='1';document.head.append(css)}
  const s=document.createElement('script');s.src='gavotimer.js?v=20261223-1';s.async=false;s.onerror=()=>console.error('Kunde inte ladda gavotimer.js');document.body.append(s);
});

// Matchpoäng - din poäng, tiden och motståndarens poäng på en rad under en battle (battle-poang.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-battle-poang]')){let css=document.createElement('link');css.rel='stylesheet';css.href='battle-poang.css?v=20261227-5';css.dataset.battlePoang='1';document.head.append(css)}
  const s=document.createElement('script');s.src='battle-poang.js?v=20261229-14';s.async=false;s.onerror=()=>console.error('Kunde inte ladda battle-poang.js');document.body.append(s);
});

// Lagtavla - matchens ställning som en tv-tavla, 1 mot 1 och 2 mot 2 (lagtavla.js). Efter battle-poang.js, som följer matchen.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-lagtavla]')){let css=document.createElement('link');css.rel='stylesheet';css.href='lagtavla.css?v=20261229-14';css.dataset.lagtavla='1';document.head.append(css)}
  const s=document.createElement('script');s.src='lagtavla.js?v=20261229-14';s.async=false;s.onerror=()=>console.error('Kunde inte ladda lagtavla.js');document.body.append(s);
});

// LED-kameraram - ram runt kameran med rörligt ljus och streamerns namn (ledram.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-ledram]')){let css=document.createElement('link');css.rel='stylesheet';css.href='ledram.css?v=20261231-1';css.dataset.ledram='1';document.head.append(css)}
  const s=document.createElement('script');s.src='ledram.js?v=20261231-1';s.async=false;s.onerror=()=>console.error('Kunde inte ladda ledram.js');document.body.append(s);
});

// Namnskylt - en skylt när någon kommer in i sändningen (namnskylt.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-namnskylt]')){let css=document.createElement('link');css.rel='stylesheet';css.href='namnskylt.css?v=20261224-1';css.dataset.namnskylt='1';document.head.append(css)}
  const s=document.createElement('script');s.src='namnskylt.js?v=20261228-6';s.async=false;s.onerror=()=>console.error('Kunde inte ladda namnskylt.js');document.body.append(s);
});

// Hjärtan & moln - transparenta hjärt- och molneffekter som spelas vid likes, gåvor eller följare (hjartmoln.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-hjartmoln]')){let css=document.createElement('link');css.rel='stylesheet';css.href='hjartmoln.css?v=20261025-2';css.dataset.hjartmoln='1';document.head.append(css)}
  const s=document.createElement('script');s.src='hjartmoln.js?v=20261204-13';s.async=false;s.onerror=()=>console.error('Kunde inte ladda hjartmoln.js');document.body.append(s);
});

// Bertil paket - gåvoscen där valda gåvor kastar ägg, glass och vattenmelon (bertil-paket.js). gift-scene.js är
// paketets provade modell för gåvor, kö och repliker och måste laddas först.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-bertil-paket]')){let css=document.createElement('link');css.rel='stylesheet';css.href='bertil-paket.css?v=20261102-1';css.dataset.bertilPaket='1';document.head.append(css)}
  for(const f of ['gift-scene.js?v=20261102-1','bertil-paket.js?v=20261209-1']){const s=document.createElement('script');s.src=f;s.async=false;s.onerror=()=>console.error('Kunde inte ladda '+f.split('?')[0]);document.body.append(s)}
});

// Chattavatar - streamerns avatar i OBS, styrd från TikTok-chatten (chattavatar.js). Modellen (vem får styra,
// väntetider, kö, pratbubblans delar) laddas först.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-chattavatar]')){let css=document.createElement('link');css.rel='stylesheet';css.href='chattavatar.css?v=20261120-1';css.dataset.chattavatar='1';document.head.append(css)}
  for(const f of ['chattavatar-modell.js?v=20261128-1','chattavatar.js?v=20261230-9']){const s=document.createElement('script');s.src=f;s.async=false;s.onerror=()=>console.error('Kunde inte ladda '+f.split('?')[0]);document.body.append(s)}
});
// Viewer Showcase - streamern eller en moderator lyfter fram en tittare i 8 sekunder (viewer-showcase.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-viewer-showcase]')){let css=document.createElement('link');css.rel='stylesheet';css.href='viewer-showcase.css?v=20261108-2';css.dataset.viewerShowcase='1';document.head.append(css)}
  const s=document.createElement('script');s.src='viewer-showcase.js?v=20261204-13';s.async=false;s.onerror=()=>console.error('Kunde inte ladda viewer-showcase.js');document.body.append(s);
});
// Energimätaren - fylls av likes, gåvor, delningar, följare och chatt, töms över tid (energimatare.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-energimatare]')){let css=document.createElement('link');css.rel='stylesheet';css.href='energimatare.css?v=20261211-1';css.dataset.energimatare='1';document.head.append(css)}
  const s=document.createElement('script');s.src='energimatare.js?v=20261211-1';s.async=false;s.onerror=()=>console.error('Kunde inte ladda energimatare.js');document.body.append(s);
});
// Spelinnehåll - frågorna till Quiz och orden till Ordjakten, skilda från widgetkoden (spelinnehall.js). Laddas FÖRE båda:
// skripten läggs in med async=false och körs därför i den ordning de läggs in.
Promise.resolve().then(()=>{
  const s=document.createElement('script');s.src='spelinnehall.js?v=20261123-1';s.async=false;s.onerror=()=>console.error('Kunde inte ladda spelinnehall.js');document.body.append(s);
});
// Ordjakten - chatten gissar det blandade ordet, moderatorer styr med !nästa och !lösning (ordjakten.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-ordjakten]')){let css=document.createElement('link');css.rel='stylesheet';css.href='ordjakten.css?v=20261112-1';css.dataset.ordjakten='1';document.head.append(css)}
  const s=document.createElement('script');s.src='ordjakten.js?v=20261204-11';s.async=false;s.onerror=()=>console.error('Kunde inte ladda ordjakten.js');document.body.append(s);
});
// Kulrace - chatten skriver !med och tävlar med profilbilderna nedför en bana (kulrace.js). Modellen (bana, fysik,
// regler) laddas först.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-kulrace]')){let css=document.createElement('link');css.rel='stylesheet';css.href='kulrace.css?v=20261208-1';css.dataset.kulrace='1';document.head.append(css)}
  for(const f of ['kulrace-modell.js?v=20261208-2','kulrace.js?v=20261208-2']){const s=document.createElement('script');s.src=f;s.async=false;s.onerror=()=>console.error('Kunde inte ladda '+f.split('?')[0]);document.body.append(s)}
});
// Dragkamp - två lag drar i ett rep, chatten väljer lag med 1 eller 2 och drar med varje rad (dragkamp.js). Modellen
// (regler och repets rörelse) laddas först.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-dragkamp]')){let css=document.createElement('link');css.rel='stylesheet';css.href='dragkamp.css?v=20261208-2';css.dataset.dragkamp='1';document.head.append(css)}
  for(const f of ['dragkamp-modell.js?v=20261208-2','dragkamp.js?v=20261208-2']){const s=document.createElement('script');s.src=f;s.async=false;s.onerror=()=>console.error('Kunde inte ladda '+f.split('?')[0]);document.body.append(s)}
});
// Ringkungen - tittarna ställer sig i kö med !med tjej / !med kille och boxas om tronen; taps slår, chatten håller
// garde (ringkung.js). Modellen (reglerna) laddas först.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-ringkung]')){let css=document.createElement('link');css.rel='stylesheet';css.href='ringkung.css?v=20261210-1';css.dataset.ringkung='1';document.head.append(css)}
  for(const f of ['ringkung-modell.js?v=20261210-1','ringkung.js?v=20261210-1']){const s=document.createElement('script');s.src=f;s.async=false;s.onerror=()=>console.error('Kunde inte ladda '+f.split('?')[0]);document.body.append(s)}
});
// Fiska - chatten skriver !fiska och drar upp fångster i fyra sällsyntheter, med samling och kvällens topplista
// (fiska.js). Modellen (regler, odds och kvällens läge) laddas först.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-fiska]')){let css=document.createElement('link');css.rel='stylesheet';css.href='fiska.css?v=20261208-2';css.dataset.fiska='1';document.head.append(css)}
  for(const f of ['fiska-modell.js?v=20261208-2','fiska.js?v=20261226-1']){const s=document.createElement('script');s.src=f;s.async=false;s.onerror=()=>console.error('Kunde inte ladda '+f.split('?')[0]);document.body.append(s)}
});
// Quiz - chatten svarar A, B eller C, en moderator startar med !quiz (quiz.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-quiz]')){let css=document.createElement('link');css.rel='stylesheet';css.href='quiz.css?v=20261201-1';css.dataset.quiz='1';document.head.append(css)}
  const s=document.createElement('script');s.src='quiz.js?v=20261204-13';s.async=false;s.onerror=()=>console.error('Kunde inte ladda quiz.js');document.body.append(s);
});

// Katalogens ordning - utgångna kort bort, sektionerna i grupper med flikar (katalog-ordning.js, David 2026-11-03).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-katalog-ordning]')){let css=document.createElement('link');css.rel='stylesheet';css.href='katalog-ordning.css?v=20261107-1';css.dataset.katalogOrdning='1';document.head.append(css)}
  const s=document.createElement('script');s.src='katalog-ordning.js?v=20261230-2';s.async=false;s.onerror=()=>console.error('Kunde inte ladda katalog-ordning.js');document.body.append(s);
});

// Galleriet i Overlay-vyn - familjelista, scen och remsa i stallet for en lang lista (katalog-scen.js, David 2026-11-11).
// Laddas EFTER katalog-ordning.js: galleriet laser dess grupper och flikar.
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-katalog-scen]')){let css=document.createElement('link');css.rel='stylesheet';css.href='katalog-scen.css?v=20261227-3';css.dataset.katalogScen='1';document.head.append(css)}
  const s=document.createElement('script');s.src='katalog-scen.js?v=20261231-1';s.async=false;s.onerror=()=>console.error('Kunde inte ladda katalog-scen.js');document.body.append(s);
});

// Testadaptrar for galleriets scen: Quiz, Hjartan & moln, Energimatare och Viewer Showcase (katalog-testadaptrar.js, David 2026-11-11).
Promise.resolve().then(()=>{
  const s=document.createElement('script');s.src='katalog-testadaptrar.js?v=20261123-1';s.async=false;s.onerror=()=>console.error('Kunde inte ladda katalog-testadaptrar.js');document.body.append(s);
});

// Social-alert - vaxlar mellan streamerns sociala konton, tva designer (social-alert.js).
Promise.resolve().then(()=>{
  if(!document.querySelector('link[data-social-alert]')){let css=document.createElement('link');css.rel='stylesheet';css.href='social-alert.css?v=20261025-1';css.dataset.socialAlert='1';document.head.append(css)}
  const s=document.createElement('script');s.src='social-alert.js?v=20261204-13';s.async=false;s.onerror=()=>console.error('Kunde inte ladda social-alert.js');document.body.append(s);
});

// Approved Campaign Aura replaces the old campaign presentation; session binds live roots only.
Promise.resolve().then(()=>{
 const css=document.createElement('link');css.rel='stylesheet';css.href='gift-campaign-aura.css?v=20261020-15';document.head.append(css);
 // Fokus, Classic och Gåvoflöde (2026-11-06) ritas av gift-campaign-modeller.js, som läggs UTANPÅ Aura i
 // wh-kedjan; gift-campaign-video.js spelar varje gåvas egen animation (strikt på giftId).
 if(!document.querySelector('link[data-gcm]')){const m=document.createElement('link');m.rel='stylesheet';m.href='gift-campaign-modeller.css?v=20261122-1';m.dataset.gcm='1';document.head.append(m)}if(!document.querySelector('link[data-gck]')){const m=document.createElement('link');m.rel='stylesheet';m.href='gift-campaign-karusell.css?v=20261128-1';m.dataset.gck='1';document.head.append(m)}if(!document.querySelector('link[data-gld]')){const m=document.createElement('link');m.rel='stylesheet';m.href='gift-campaign-guldrad.css?v=20261129-1';m.dataset.gld='1';document.head.append(m)}if(!document.querySelector('link[data-nr]')){const m=document.createElement('link');m.rel='stylesheet';m.href='gift-campaign-neonrad.css?v=20261129-1';m.dataset.nr='1';document.head.append(m)}
 const files=['vfx-types.js?v=20260912-2','vfx-ticker.js?v=20260912-2','vfx-performance-monitor.js?v=20260912-1','vfx-quality-manager.js?v=20260912-1','gift-campaign-aura-engine.js?v=20261202-5','gift-campaign-aura.js?v=20261204-13','gift-campaign-aura-session.js?v=20260912-1','gift-campaign-video.js?v=20261106-1','gift-campaign-modeller.js?v=20261204-13','gift-campaign-karusell.js?v=20261128-1','gift-campaign-guldrad.js?v=20261129-1','gift-campaign-neonrad.js?v=20261129-1'];
 const next=i=>{if(i>=files.length){if(typeof render==='function')render();return}const script=document.createElement('script');script.src=files[i];script.async=false;script.onload=()=>next(i+1);script.onerror=()=>console.error('Kunde inte ladda',files[i]);document.body.append(script)};next(0);
});

// Approved animal jars share the existing live state and drop pipeline.
Promise.resolve().then(()=>{const css=document.createElement('link');css.rel='stylesheet';css.href='gift-jar-animals.css?v=20260913-1';document.head.append(css);const files=['gift-jar-textures.js?v=20260913-1','gift-jar-animals.js?v=20261204-13'];const next=i=>{if(i>=files.length)return;const script=document.createElement('script');script.src=files[i];script.async=false;script.onload=()=>next(i+1);document.body.append(script)};next(0)});

// Fan Level 50-tavlan: milstolpe-kort med live-roster + manuell lista. Renderaren definierar
// VyraFanLevel50, sessionen matar den — ladda i den ordningen.
/* Fan Level Up · hjärtmodellerna (fan-hjarta.js): motorn först, sedan de sex modellerna. Stilarna läggs före skripten, så att en modell aldrig ritas utan sin CSS. */
Promise.resolve().then(()=>{['fan-hjarta.css?v=20261105-1','fan-hjarta-ascend.css?v=20261105-1','fan-hjarta-heartreveal.css?v=20261105-1','fan-hjarta-heartgift.css?v=20261105-1','fan-hjarta-goldenstage.css?v=20261105-1','fan-hjarta-heartlift.css?v=20261105-1','fan-hjarta-luminous.css?v=20261105-1'].forEach(href=>{if(document.querySelector(`link[href="${href}"]`))return;const css=document.createElement('link');css.rel='stylesheet';css.href=href;document.head.append(css)});const files=['fan-hjarta.js?v=20261204-13','fan-hjarta-ascend.js?v=20261204-13','fan-hjarta-heartreveal.js?v=20261204-13','fan-hjarta-heartgift.js?v=20261204-13','fan-hjarta-goldenstage.js?v=20261204-13','fan-hjarta-heartlift.js?v=20261204-13','fan-hjarta-luminous.js?v=20261204-13'];const next=i=>{if(i>=files.length)return;const script=document.createElement('script');script.src=files[i];script.async=false;script.onload=()=>next(i+1);script.onerror=()=>{console.error('Kunde inte ladda',files[i]);next(i+1)};document.body.append(script)};next(0)});
Promise.resolve().then(()=>{if(!document.querySelector('link[data-fl50]')){const css=document.createElement('link');css.rel='stylesheet';css.href='fan-level-50.css?v=20261025-1';css.dataset.fl50='1';document.head.append(css)}const files=['fan-level-50.js?v=20261204-13','fan-level-50-session.js?v=20260929-1'];const next=i=>{if(i>=files.length)return;const script=document.createElement('script');script.src=files[i];script.async=false;script.onload=()=>next(i+1);script.onerror=()=>console.error('Kunde inte ladda',files[i]);document.body.append(script)};next(0)});

// Dold betyder dold, oavsett vilken renderare som ritade widgeten. Laddas sist i svansen men beror
// inte pa ordningen: overlay-dolda.js fragar DOM:en efter varje render med en MutationObserver.
// Aktiveringsregeln (overlay-aktivering.js: dold i sandningen tills forsta riktiga handelsen) laddas
// FORE vakten, sa att vaktens forsta svep redan vet vilka widgetar som vantar.
Promise.resolve().then(()=>{let a=document.createElement('script');a.src='overlay-aktivering.js?v=20261231-1';const sen=()=>{let js=document.createElement('script');js.src='overlay-dolda.js?v=20261021-1';document.body.append(js)};a.onload=sen;a.onerror=sen;document.body.append(a)});
// ▶ Testa widget aven i OBS, bara nar ingen sandning pagar (overlay-testspel.js). Eget meddelandeslag, aldrig en livehandelse.
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='overlay-testspel.js?v=20261021-5';document.body.append(js)});

// Färgschemats provbild, färgkoder, kontrastvarning och återställning (granskning 2026-10-17 F37).
// Bygger bara på #brandKitModal i studio.html; ritar ingenting i overlay-läget.
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='fargschema-prov.js?v=20261020-3';document.body.append(js)});
// Lager betyder lager, oavsett vilken renderare som ritade widgeten: z-index = w.layer||1 pa den
// yttre ladan, samma regel som styledWh. Beror inte pa ordningen, se vyra-lager.js.
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='vyra-lager.js?v=20261019-1';document.body.append(js)});
// LAGERLISTAN I LAYOUT (2026-12-02). lagerlista.js ersatter mountLiveLayers() ovan med listan ur
// Davids godkanda mockup; funktionen ovan ar reserven tills filen kommit. "Visa alla" ar borta ur
// bada: den gjorde varje dold widget synlig i sandningen med ett klick. Aldrig i overlay-laget.
Promise.resolve().then(()=>{if(new URLSearchParams(location.search).has('overlay'))return;if(!document.querySelector('link[data-lagerlista]')){let css=document.createElement('link');css.rel='stylesheet';css.href='lagerlista.css?v=20261202-3';css.dataset.lagerlista='1';document.head.append(css)}let js=document.createElement('script');js.src='lagerlista.js?v=20261228-6';document.body.append(js)});
// Ett sidbyte i sidomenyn borjar overst pa den nya sidan med fokus pa rubriken (granskning
// 2026-10-17 F09). Beror inte pa ordningen: vyra-sidbyte.js lyssnar pa klick i dokumentet.
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='vyra-sidbyte.js?v=20261020-1';document.body.append(js)});
// Action & Event-dialogerna: dialogsemantik, fokus in och tillbaka, Tab-falla och Escape
// (granskning 2026-10-17 F10/F11). Beror inte pa ordningen: ae-dialog.js lyssnar pa klick.
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='ae-dialog.js?v=20261020-1';document.body.append(js)});
// Studio pa smal skarm, under 768 px: infallbar sidomeny och Lager / Duk / Egenskaper i
// layoutlaget (granskning 2026-10-18 F05). Beror inte pa ordningen: vyra-mobil.js tittar pa #view
// med en MutationObserver och laser VyraZoom forst nar duken ska anpassas. Stilmallen laddas inte
// alls i overlay-laget, och skriptet ritar ingenting dar.
Promise.resolve().then(()=>{if(!new URLSearchParams(location.search).has('overlay')&&!document.querySelector('link[data-vy-mobil]')){let css=document.createElement('link');css.rel='stylesheet';css.href='vyra-mobil.css?v=20261203-1';css.dataset.vyMobil='1';document.head.append(css)}let js=document.createElement('script');js.src='vyra-mobil.js?v=20261226-1';document.body.append(js)});
// Automationer: tomt lage, "Ny automation" oppnar en dialog i stallet for att lagga in en hardkodad
// rad, och varje rad gar att andra och ta bort (slutgranskning 2026-10-20 C-005). Ersatter vyns
// renderare och kedjar bind(); laddas inte alls i overlay-laget.
Promise.resolve().then(()=>{if(new URLSearchParams(location.search).has('overlay'))return;let js=document.createElement('script');js.src='vyra-automationer.js?v=20261020-19';document.body.append(js)});
// Svenska ord i studio.js egna vyer (Händelsehistorik, PUBLIK) och inga skelettrader under "Inga
// händelser ännu" (kontrollgranskning C, andra omgången: C-019/C-021). Kedjar events()/analytics();
// laddas inte alls i overlay-laget.
Promise.resolve().then(()=>{if(new URLSearchParams(location.search).has('overlay'))return;let js=document.createElement('script');js.src='vyra-vyord.js?v=20261020-19';document.body.append(js)});
// Bildstorlek, Radavstånd och Riktning i Ranking, Battle MVP och Top Gifter Podium (2026-10-23).
// Lägger reglagen i familjernas panelposter och märker widgetens rotnod ytterst i wh-kedjan; en
// orörd widget får ingen klass och ritas exakt som förut. Laddas även i overlay-laget.
Promise.resolve().then(()=>{if(!document.querySelector('link[data-vy-bildrad]')){let css=document.createElement('link');css.rel='stylesheet';css.href='vyra-bildrad.css?v=20261023-1';css.dataset.vyBildrad='1';document.head.append(css)}let js=document.createElement('script');js.src='vyra-bildrad.js?v=20261223-1';document.body.append(js)});
// Sidomenyns grupper, Hitta (Ctrl/Cmd K) och Nytt i VYRA (studio-meny.js, 2026-12-02). Flyttar menyns
// befintliga knappar in i nya grupper och bevakar sena knappar med en MutationObserver, sa ordningen
// i svansen spelar ingen roll. Varken skriptet eller stilmallen laddas i overlay-laget.
Promise.resolve().then(()=>{if(new URLSearchParams(location.search).has('overlay'))return;if(!document.querySelector('link[data-studio-meny]')){let css=document.createElement('link');css.rel='stylesheet';css.href='studio-meny.css?v=20261202-1';css.dataset.studioMeny='1';document.head.append(css)}let js=document.createElement('script');js.src='studio-meny.js?v=20261230-3';document.body.append(js)});
// Studions skal i nattpaletten (studio-natt.js, 2026-12-02): lägesraden i sidhuvudet, Hem-sidans knappar
// och telefonens flikrad. Stilmallen länkas sist i studio.html; saknas länken läggs den till här.
// Varken skriptet eller stilmallen laddas i overlay-läget.
Promise.resolve().then(()=>{if(new URLSearchParams(location.search).has('overlay'))return;let lank=()=>{if(!document.querySelector('link[data-studio-natt]')){let css=document.createElement('link');css.rel='stylesheet';css.href='studio-natt.css?v=20261229-12';css.dataset.studioNatt='1';document.head.append(css)}};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',lank,{once:true});else lank();let js=document.createElement('script');js.src='studio-natt.js?v=20261227-3';document.body.append(js)});
// Markeringen pa duken (2026-12-02): drag inom den valdas ram, Alt-klick till widgeten under,
// piltangenter, den valda overst i editorn, X/Y i synliga px och rullning till handtagen.
// Bara editorn: i overlay-laget laddas den inte alls.
Promise.resolve().then(()=>{if(new URLSearchParams(location.search).has('overlay'))return;let js=document.createElement('script');js.src='widget-markering.js?v=20261202-1';document.body.append(js)});
// Inställningar i en ordning: rader från sju filer sorteras i grupper (Kontoinställningar, Studion,
// Säkerhet, Dina uppgifter), Spara står i namnraden och heter Spara namn (2026-12-03). Kedjar
// bind() och bevakar #view; beror inte på ordningen mot raderna, som sorteras när de landar.
// Laddas inte alls i overlay-laget.
Promise.resolve().then(()=>{if(new URLSearchParams(location.search).has('overlay'))return;let js=document.createElement('script');js.src='vyra-installningar.js?v=20261203-1';document.body.append(js)});
// Rutan passar innehållet (widget-lada.js, 2026-12-03): Last-X, Battle MVP, Top Gifter Podium,
// Fan/Gifter Level Up och Guardian får roten krympt till det som syns, och sparade layouter flyttas
// en gång så att innehållet står kvar. Lägger om rutan när render() returnerar och bevakar duken
// med en MutationObserver, så ordningen mot familjernas renderare spelar ingen roll. Laddas även i overlay-läget: där ska samma ruta ritas.
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='widget-lada.js?v=20261227-9';document.body.append(js)});
// Sparade layouter får de svenska standardtexterna (svenska-standardtexter.js, 2026-12-04): ett
// textfält som är exakt den engelska text fabriken skrev före #883 byts en gång per widget (svDop).
// Lindar render(), så ordningen mot renderarna spelar ingen roll. Laddas även i overlay-läget.
Promise.resolve().then(()=>{let js=document.createElement('script');js.src='svenska-standardtexter.js?v=20261229-1';document.body.append(js)});
// Sändningens språk (vyra-sprak-sandning.js, 2026-12-11): texten i widgetarna följer studions SV/EN,
// på duken och i OBS. Studion skriver valet i layouten (state.sandningsSprak), overlayn läser det.
// Ordlistan laddas först: översättaren minns sina svar, och ett svar före ordlistan vore fel.
// Laddas även i overlay-läget — det är där tittarna ser texten.
Promise.resolve().then(()=>{if(document.querySelector('script[data-sandning-sprak]'))return;let ord=document.createElement('script');ord.src='vyra-sprak-widget-en.js?v=20261231-1';ord.dataset.sandningSprak='1';ord.onload=ord.onerror=()=>{let js=document.createElement('script');js.src='vyra-sprak-sandning.js?v=20261231-1';document.body.append(js)};document.body.append(ord)});
