// Egen text/bild/video som streamern själv fyller i eller laddar upp.
function cwDb(){return new Promise((ok,no)=>{let r=indexedDB.open('vyra-action-media',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('files'))r.result.createObjectStore('files')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
async function cwStore(file){if(!file)return null;let db=await cwDb(),id='media-'+Date.now()+'-'+Math.random().toString(36).slice(2);await new Promise((ok,no)=>{let tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,id);tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});db.close();return{id,name:file.name,type:file.type,size:file.size}}
async function cwRead(meta){if(!meta?.id)return null;let db=await cwDb(),value=await new Promise((ok,no)=>{let tx=db.transaction('files'),r=tx.objectStore('files').get(meta.id);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});db.close();return value}
const cwUrlCache={};
// STUDIOTIPSET HÖR INTE HEMMA I SÄNDNINGEN (slutgranskning B-003, 2026-10-20). Overlayn ritade "Välj en bild i
// panelen →" tills användaren valt en fil — mitt i OBS. I overlay-läget blir en tom bild/video en tom låda.
const cwIOverlay=()=>typeof VYRA_OVERLAY!=='undefined'?!!VYRA_OVERLAY:/[?&]overlay(=|&|$)/.test(location.search);
// MEDIAVÄLJARENS VÄRDE (slutgranskning B-013, 2026-10-20). Panelramens mediaväljare (vyra-mediaval.js, lagring 'meta')
// skriver {id, name, type, size} när filen sparas på datorn — samma form som det gamla filfältet — men en VARAKTIG
// molnlänk (en sträng) när molnet är anslutet. Båda ritas; en befintlig widget med {id} ritas som förut.
const cwMediaUrl=m=>typeof m==='string'?(window.VyraSafe&&typeof VyraSafe.src==='function'?VyraSafe.src(m,'')||null:null):cwResolveUrl(m);
const cwPlatshallare=text=>cwIOverlay()?'':`<div class="cw-placeholder">${text}</div>`;
function cwResolveUrl(meta){if(!meta?.id)return null;if(cwUrlCache[meta.id])return cwUrlCache[meta.id];if(cwUrlCache[meta.id]==='')return null;cwUrlCache[meta.id]='';cwRead(meta).then(blob=>{if(blob){cwUrlCache[meta.id]=URL.createObjectURL(blob);render()}});return null}

/* TEXTRADEN (David 2026-11-07) ersätter den gamla rullande texten. Samma widget och samma nyckel
   (catalog:custom:text, templateCustomText), ingen dublett. Modellen kommer från playgroundens
   text.html: en rubrikflik och ett meddelande som rullar i ett fönster, i tre stilar (Broadcast,
   Guldglas, Minimal), placering Överst / Under övre delen och hastighet Lugn / Normal / Snabb.

   BEFINTLIGA WIDGETAR BEHÅLLER SINA FÄLT. Text, Rulla oändligt, typsnitt, storlek, färg, regnbåge,
   skugga, bakgrund, position och lager läses som förut. Det nya är textLabel (saknas den visas ingen
   rubrik, så en sparad widget får ingen text den inte hade), textStyle (saknas = Broadcast) och
   textSpeed (saknas = härleds från den gamla textScrollSpeed i sekunder; standard 8 s blir Normal).

   HASTIGHETEN ÄR PIXLAR PER SEKUND, INTE SEKUNDER PER VARV. Förr tog ett varv lika lång tid oavsett
   textens längd, så en lång text for förbi och en kort kröp. Playgroundens 44/65/90 px/s vid 11 px
   text skalas med textstorleken, så tempot ser likadant ut i alla storlekar.

   LOOP UTAN GLAPP. Spåret har två identiska halvor och flyttas -50 %. En halva måste vara minst lika
   bred som fönstret, annars syns ett tomrum innan nästa varv: vtrMat() mäter efter ritningen och
   upprepar texten i varje halva tills den räcker. Fasen räknas från en gemensam klocka
   (animation-delay), så en omritning (render() byter noden) hoppar inte tillbaka till början.
   Klockan startar per widget vid FÖRSTA mätningen med fördröjning 0, så en nyladdad sida är
   deterministisk (pixelvakten fryser på en fast currentTime och kräver samma bild varje gång).

   TEXTEN ÄR TEXT. Allt användaren skriver escapas (&<>"'), även i panelens textruta. Typsnittet
   rensas till ett säkert teckenurval och får emoji-typsnitt som reserv. */
const VTR_STILAR={broadcast:'Nyhetsremsa',guld:'Guldglas',minimal:'Minimal'};
const VTR_FART={lugn:44/11,normal:65/11,snabb:90/11};
const VTR_PLATS={top:76/640,middle:160/640};
const vtrEsc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const vtrStil=w=>Object.prototype.hasOwnProperty.call(VTR_STILAR,w.textStyle)?w.textStyle:'broadcast';
function vtrFart(w){if(Object.prototype.hasOwnProperty.call(VTR_FART,w.textSpeed))return w.textSpeed;let s=+w.textScrollSpeed;if(!s)return 'normal';return s<=5?'snabb':s>=14?'lugn':'normal'}
const vtrTypsnitt=f=>(String(f||'Inter').replace(/[^\w\s,\-]/g,'').trim()||'Inter')+',"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
function vtrDuk(){let f=typeof state!=='undefined'&&state&&state.layoutFormat==='widescreen';return f?{w:768,h:432}:{w:432,h:768}}
function vtrPlatsAv(w){let d=vtrDuk(),m=Math.round(d.w*.025);for(const k of Object.keys(VTR_PLATS))if(Math.abs((w.y||0)-Math.round(d.h*VTR_PLATS[k]))<=1&&Math.abs((w.x||0)-m)<=1&&Math.abs((w.width||0)-(d.w-2*m))<=1)return k;return 'egen'}
let vtrRaf=0;const vtrStart={};
function vtrPlanera(){if(vtrRaf||typeof requestAnimationFrame!=='function')return;vtrRaf=requestAnimationFrame(()=>{vtrRaf=0;vtrMat()})}
function vtrMat(){document.querySelectorAll('.custom-text-widget.vtr .ctw-track.endless').forEach(t=>{const fonster=t.parentElement,halvor=t.children,forsta=halvor[0],en=forsta&&forsta.firstElementChild;if(!en||!fonster)return;const bit=en.offsetWidth,bredd=fonster.clientWidth;if(!bit||!bredd)return;const k=Math.min(40,Math.max(1,Math.ceil(bredd/bit)));for(const h of halvor){while(h.children.length<k){const c=en.cloneNode(true);c.setAttribute('aria-hidden','true');h.append(c)}while(h.children.length>k)h.lastElementChild.remove()}const fart=+t.dataset.vtrFart||60,varv=k*bit/fart,nyckel=varv.toFixed(3);if(t.dataset.vtrVarv===nyckel)return;t.dataset.vtrVarv=nyckel;t.style.setProperty('--speed',varv+'s');const id=(t.closest('[data-id]')||{dataset:{}}).dataset.id||'';if(!(id in vtrStart)){vtrStart[id]=performance.now();t.style.animationDelay='0s'}else t.style.animationDelay=(-(((performance.now()-vtrStart[id])/1000)%varv))+'s'})}
if(typeof document!=='undefined'&&document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>vtrMat()).catch(()=>{});
if(typeof document!=='undefined'&&!document.getElementById('vyra-textrad-css')){const st=document.createElement('style');st.id='vyra-textrad-css';st.textContent=`.custom-text-widget.vtr,.custom-text-widget.vtr.selected{padding:0!important}
.vtr-ram{position:absolute;inset:0;display:flex;align-items:center;overflow:hidden;box-sizing:border-box;border:1px solid #6fe1ff99;background:#111321df;box-shadow:0 0 9px #37c9ed22;--accent:#61dcff;color:#f9f5ff;font-family:system-ui,"Segoe UI",sans-serif}
.vtr-label{flex-shrink:0;align-self:stretch;display:flex;align-items:center;max-width:33%;padding:0 .7em;box-sizing:border-box;background:var(--accent);color:#131124;font-size:calc(var(--vtr-fs) * .82);font-weight:800;letter-spacing:.05em;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vtr-label>span{overflow:hidden;text-overflow:ellipsis;color:inherit;font-size:inherit}
.vtr-fonster{flex:1;min-width:0;overflow:hidden;font-size:var(--vtr-fs);-webkit-mask-image:linear-gradient(90deg,transparent,#000 .7em,#000 calc(100% - .7em),transparent);mask-image:linear-gradient(90deg,transparent,#000 .7em,#000 calc(100% - .7em),transparent)}
.vtr .ctw-track{display:flex;width:max-content;white-space:nowrap}
.vtr .ctw-track.endless{animation:vtrRull var(--speed,20s) linear infinite;will-change:transform}
.vtr .ctw-track:not(.endless){width:auto;max-width:100%;overflow:hidden}.vtr .ctw-track:not(.endless) .vtr-grupp{flex-shrink:1;min-width:0;max-width:100%}
.vtr-grupp{display:flex;flex-shrink:0;color:inherit;font-size:inherit}
.vtr .ctw-text{display:inline-block;flex-shrink:0;padding:0 1.8em;font-weight:750;line-height:1.3}
.vtr .ctw-track:not(.endless) .ctw-text{overflow:hidden;text-overflow:ellipsis;max-width:100%;box-sizing:border-box;padding:0 .9em}
.vtr-ram.vtr-guld{--accent:#f6d88d;border-color:#dcb66f88;background:linear-gradient(90deg,#382d1edb,#19151ed9);border-radius:calc(var(--vtr-fs) * .64);box-shadow:0 1px 10px #f8cd5c1a}
.vtr-ram.vtr-minimal{--accent:#e1c3ff;border:0;border-radius:0;background:#110d1988;box-shadow:none}
.vtr-ram.vtr-minimal .vtr-label{background:transparent;color:var(--accent);border-right:1px solid #d8c2f75c}
.custom-text-widget.vtr.vtr-tom{visibility:hidden!important}
@keyframes vtrRull{to{transform:translateX(-50%)}}
@media(prefers-reduced-motion:reduce){html:not(.overlay-output) .vtr .ctw-track.endless{animation:none}}`;(document.head||document.documentElement).append(st)}
/* LIVE-NAMN I TEXTRADEN (2026-12-23). {följare}, {toppgivare}, {topplike} och {gåva} i meddelandet byts mot
   sändningens riktiga namn. Tre regler:
     * ALDRIG PÅHITTADE NAMN I SÄNDNINGEN. Delar skiljs med · och en del vars namn inte finns än utelämnas
       ("Senaste följare: {följare}" syns först när någon följt). Blir inget kvar döljs raden. Studion visar
       exempelnamn så att kunden ser hur det blir.
     * TEXTEN BYTS NÄR VARVET ÄR SLUT (animationiteration), inte mitt i, så raden aldrig hoppar.
     * EN OMLADDAD OBS-KÄLLA MINNS. Senaste följare och gåva sparas med sändningens id och läses bara tillbaka
       i samma sändning. Topparna kommer ur live-leaderboard.js, som har sitt eget minne. */
const VTR_FALT={'följare':'foljare',follower:'foljare',last_follower:'foljare',toppgivare:'givare',topgifter:'givare',top_gifter:'givare',topplike:'like',topliker:'like',top_liker:'like','gåva':'gava',gift:'gava',last_gift:'gava'};
const VTR_EXEMPEL={foljare:'Lina',givare:'Alex',like:'Mia',gava:'Lina (Rose)'};
const VTR_VAL=[['foljare','Senaste följare','{följare}'],['givare','Toppgivare','{toppgivare}'],['like','Mest likes','{topplike}'],['gava','Senaste gåva','{gåva}']];
const VTR_SENAST='vyra-textrad-senast',VTR_OVERLAY=typeof location!=='undefined'&&/[?&](overlay|access)\b/.test(location.search);
const vtrNamn={foljare:'',gava:''};
const vtrFaltRe=()=>/\{\s*([^{}\s]{1,20})\s*\}/g;
const vtrFalt=n=>{const k=String(n).toLowerCase().normalize('NFC');return Object.prototype.hasOwnProperty.call(VTR_FALT,k)?VTR_FALT[k]:null};
const vtrHarFalt=t=>[...String(t).matchAll(vtrFaltRe())].some(m=>vtrFalt(m[1]));
function vtrVarde(f){let v='';if(f==='givare'||f==='like'){const matt=f==='givare'?'diamonds':'likes';try{const t=window.VyraLeaderboard?.getTop(matt,1)[0];if(t&&Number(t[matt])>0)v=t.name||t.username||''}catch(e){}}else v=vtrNamn[f]||'';return v||(VTR_OVERLAY?'':VTR_EXEMPEL[f])}
function vtrFyll(mall){return String(mall).split(/\s*[·•|\n]\s*/).filter(Boolean).map(del=>{let saknas=false;const ut=del.replace(vtrFaltRe(),(hel,n)=>{const f=vtrFalt(n);if(!f)return hel;const v=vtrVarde(f);if(!v)saknas=true;return v});return saknas?null:ut}).filter(x=>x!=null).join(' · ')}
// En omritning (layouten hämtas om, kunden ändrar något) behåller texten som rullar; bytet sker vid varvets slut.
function vtrSynlig(w,mall){const rad=typeof document!=='undefined'&&[...document.querySelectorAll('[data-vtr-mall]')].find(x=>x.dataset.id===w.id);return rad&&rad.dataset.vtrMall===mall&&rad.dataset.vtrNu&&rad.querySelector('.endless')&&w.textScrollEndless!==false?rad.dataset.vtrNu:vtrFyll(mall)}
function vtrSession(){try{return window.VyraLiveSession?.runtime?.()?.aktivSession?.()||localStorage.getItem('vyra-live-session-aktiv')||null}catch(e){return null}}
function vtrMinns(){const s=vtrSession();try{if(s)localStorage.setItem(VTR_SENAST,JSON.stringify({s,foljare:vtrNamn.foljare,gava:vtrNamn.gava}))}catch(e){}}
function vtrByt(rad,text){const spar=rad.querySelector('.ctw-track');if(!spar)return;const ny=spar.cloneNode(true);ny.querySelectorAll('.ctw-text').forEach(x=>{x.textContent=text});ny.style.animationDelay='';delete ny.dataset.vtrVarv;delete ny.dataset.vtrVantar;delete vtrStart[rad.dataset.id||''];spar.replaceWith(ny);rad.dataset.vtrNu=text;rad.classList.toggle('vtr-tom',!text);vtrPlanera()}
function vtrUppdatera(){document.querySelectorAll('.custom-text-widget.vtr[data-vtr-mall]').forEach(rad=>{const text=vtrFyll(rad.dataset.vtrMall),spar=rad.querySelector('.ctw-track');if(!spar)return;if(text===rad.dataset.vtrNu){delete spar.dataset.vtrVantar;return}if(spar.classList.contains('endless')&&rad.dataset.vtrNu&&text&&spar.getAnimations?.().length)spar.dataset.vtrVantar='1';else vtrByt(rad,text)})}
if(typeof document!=='undefined'&&typeof addEventListener==='function'){
  document.addEventListener('animationiteration',e=>{if(e.animationName!=='vtrRull'||!e.target.dataset?.vtrVantar)return;const rad=e.target.closest('[data-vtr-mall]');if(rad)vtrByt(rad,vtrFyll(rad.dataset.vtrMall))});
  addEventListener('vyra-live-event',h=>{const e=h.detail||{},t=String(e.type||e.event||'').toLowerCase(),namn=String(e.name||e.username||'').trim().slice(0,40);if(!namn)return;if(t==='follow')vtrNamn.foljare=namn;else if((t==='gift'||t==='gift_combo'||t==='giftcombo')&&e.tillVarden!==false){const g=String(e.giftName||e.giftname||'').trim().slice(0,40);vtrNamn.gava=g?`${namn} (${g})`:namn}else return;vtrMinns();vtrUppdatera()});
  addEventListener('vyra-live-session',h=>{if(h.detail?.event!=='live:start')return;vtrNamn.foljare='';vtrNamn.gava='';try{localStorage.removeItem(VTR_SENAST)}catch(e){}vtrUppdatera()});
  try{const m=JSON.parse(localStorage.getItem(VTR_SENAST)||'null'),s=vtrSession();if(m&&s&&m.s===s){vtrNamn.foljare=String(m.foljare||'');vtrNamn.gava=String(m.gava||'')}}catch(e){}
  setInterval(()=>{if(document.querySelector('[data-vtr-mall]'))vtrUppdatera()},2000);
}
/* Rullistan i panelen lägger in en färdig bit, "Senaste följare: {följare}", vid markören. */
function vtrLaggIn(ruta,falt){const v=VTR_VAL.find(x=>x[0]===falt);if(!v||!ruta)return;const o=s=>window.VyraLang?.t?.(s)||s,bit=`${o(v[1])}: ${o(v[2])}`,t=ruta.value,p=document.activeElement===ruta?ruta.selectionStart:t.length,fore=t.slice(0,p).trimEnd(),efter=t.slice(p).trimStart();ruta.value=[fore.replace(/\s*·$/,''),bit,efter.replace(/^·\s*/,'')].filter(Boolean).join(' · ');ruta.dispatchEvent(new Event('change',{bubbles:true}))}
function customTextHtml(w){let endless=w.textScrollEndless!==false,stil=vtrStil(w),fs=Math.max(6,+w.textFontSize||32),fart=Math.round(VTR_FART[vtrFart(w)]*fs*100)/100,rainbow=w.textRainbow,color=rainbow?'transparent':bk(w,w.textColor,'text','#ffffff'),shadow=rainbow?'none':`${+w.textShadowX||0}px ${+w.textShadowY||0}px ${+w.textShadowBlur||0}px ${vtrEsc(w.textShadowColor||'#000000')}`,mall=w.customText||'Skriv din text här',levande=vtrHarFalt(mall),raw=levande?vtrSynlig(w,mall):mall,text=vtrEsc(raw),label=String(w.textLabel==null?'':w.textLabel).trim(),uppskattat=Math.max(4,[...raw].length*fs*.56/fart),span=`<span class="ctw-text${rainbow?' rainbow':''}" style="font-family:${vtrEsc(vtrTypsnitt(w.textFontFamily))};font-size:${fs}px;color:${vtrEsc(color)};text-shadow:${shadow}">${text}</span>`;if(endless)vtrPlanera();return `<div class="widget custom-text-widget vtr${selected===w.id?' selected':''}${levande&&!raw?' vtr-tom':''}" data-id="${w.id}"${levande?` data-vtr-mall="${vtrEsc(mall)}" data-vtr-nu="${vtrEsc(raw)}"`:''} data-vtr-stil="${stil}" style="left:${w.x}px;top:${w.y}px;width:${w.width||420}px;height:${w.height||90}px;--vtr-fs:${fs}px"><div class="vtr-ram vtr-${stil}">${label?`<strong class="vtr-label"><span>${vtrEsc(label)}</span></strong>`:''}<div class="vtr-fonster"><div class="ctw-track${endless?' endless':''}" data-vtr-fart="${fart}" style="--speed:${uppskattat.toFixed(2)}s"><span class="vtr-grupp">${span}</span>${endless?`<span class="vtr-grupp" aria-hidden="true">${span}</span>`:''}</div></div></div>${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}

function customImageHtml(w){let url=cwMediaUrl(w.mediaMeta),fit=w.mediaFit||'cover';return `<div class="widget custom-image-widget${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||300}px;height:${w.height||300}px">${url?`<img src="${url}" style="width:100%;height:100%;object-fit:${fit};opacity:${(w.mediaOpacity??100)/100}">`:cwPlatshallare('Välj en bild i panelen →')}${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}

/* FLERA VIDEOR I SAMMA WIDGET (2026-12-23). mediaMeta är den första, mediaMeta2 … mediaMeta10 de följande. Med en
   video är allt som förut (loop). Med flera spelas nästa när den förra är slut, i tur och ordning eller slumpat
   (aldrig samma två gånger i rad).
     * UTAN GLIPP: den gamla står kvar på sin sista ruta tills nästa verkligen spelar.
     * EN OMRITNING BÖRJAR INTE OM: vilken video och hur långt den hunnit minns cvLage per widget.
     * NODEN VET VAD DEN VISAR (data-cv-nu). Har nästa video inte hunnit läsas in försöker cvByt igen, och utan
       märket hade varje försök gått ett steg till och hoppat över videor. Samma sak om widgeten ritas två gånger.
     * EN TRASIG FIL HOPPAS ÖVER. Går ingen att spela stannar växlingen, i stället för att snurra. */
const CV_FALT=['mediaMeta',...Array.from({length:9},(_,i)=>'mediaMeta'+(i+2))];
const cvNyckel=m=>typeof m==='string'?m:m.id;
const cvFiler=w=>CV_FALT.map(f=>w[f]).filter((m,i,alla)=>m&&alla.findIndex(x=>x&&cvNyckel(x)===cvNyckel(m))===i);
const cvLage={};
function cvNu(w){const filer=cvFiler(w),l=cvLage[w.id]||(cvLage[w.id]={nyckel:'',tid:0,fel:new Set()});let i=filer.findIndex(m=>cvNyckel(m)===l.nyckel);if(i<0){i=0;l.nyckel=filer[0]?cvNyckel(filer[0]):'';l.tid=0}return{filer,l,i}}
function cvNasta(w){const{filer,l,i}=cvNu(w);let n=(i+1)%filer.length;if(w.videoOrdning==='slump'&&filer.length>2){n=Math.floor(Math.random()*(filer.length-1));if(n>=i)n++}l.nyckel=cvNyckel(filer[n]);l.tid=0;return filer[n]}
// De andra videorna läses in i förväg och TYST: cwResolveUrl ritar om hela duken när en fil är läst, och det syntes
// som en blinkning mitt i sändningen. Bara om lådan står utan video (en omritning hann före) ritas den om.
function cvForladda(w,filer){for(const m of filer){if(typeof m==='string'||cwUrlCache[m.id]!==undefined)continue;cwUrlCache[m.id]='';cwRead(m).then(b=>{if(!b)return;cwUrlCache[m.id]=URL.createObjectURL(b);const lada=[...document.querySelectorAll('.custom-video-widget')].find(x=>x.dataset.id===w.id);if(lada&&!lada.querySelector('video'))render()}).catch(()=>{})}}
function cvByt(gammal){const lada=gammal.closest('.custom-video-widget'),w=lada&&typeof liveWidget==='function'?liveWidget(lada.dataset.id):null;if(!w||cvFiler(w).length<2||lada.querySelector('[data-cv-ny]'))return;const nu=cvNu(w),meta=gammal.dataset.cvNu===nu.l.nyckel?cvNasta(w):nu.filer[nu.i],url=cwMediaUrl(meta);if(!url){setTimeout(()=>{if(gammal.isConnected)cvByt(gammal)},400);return}const ny=gammal.cloneNode(false);ny.dataset.cvNy='1';ny.dataset.cvNu=cvNyckel(meta);ny.style.position='absolute';ny.style.inset='0';ny.style.visibility='hidden';ny.muted=true;ny.src=url;ny.addEventListener('playing',()=>{cvLage[w.id].fel.clear();ny.style.visibility='';ny.style.position='';ny.style.inset='';delete ny.dataset.cvNy;gammal.remove()},{once:true});gammal.after(ny);ny.play?.().catch(()=>{})}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  const cv=e=>e.target&&e.target.dataset&&e.target.dataset.cvLista!==undefined?e.target:null;
  document.addEventListener('ended',e=>{const v=cv(e);if(v)cvByt(v)},true);
  document.addEventListener('timeupdate',e=>{const v=cv(e),id=v&&!v.dataset.cvNy&&v.closest('[data-id]')?.dataset.id;if(id&&cvLage[id])cvLage[id].tid=v.currentTime},true);
  document.addEventListener('loadedmetadata',e=>{const v=cv(e),id=v&&!v.dataset.cvNy&&v.closest('[data-id]')?.dataset.id,t=id&&cvLage[id]?cvLage[id].tid:0;if(t>.3&&t<v.duration-.2)v.currentTime=t},true);
  document.addEventListener('error',e=>{const v=cv(e);if(!v)return;const lada=v.closest('[data-id]'),l=lada&&cvLage[lada.dataset.id],w=l&&liveWidget(lada.dataset.id);if(!w||l.fel.add(v.dataset.cvNu).size>=cvFiler(w).length)return;let kvar=v;if(v.dataset.cvNy){kvar=lada.querySelector('video[data-cv-lista]:not([data-cv-ny])')||v;if(kvar!==v){kvar.dataset.cvNu=v.dataset.cvNu;v.remove()}}cvByt(kvar)},true);
}
function customVideoHtml(w){let nu=cvNu(w),flera=nu.filer.length>1,url=cwMediaUrl(nu.filer[nu.i]),fit=w.mediaFit||'cover';if(flera)cvForladda(w,nu.filer);return `<div class="widget custom-video-widget${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||300}px;height:${w.height||450}px">${url?`<video src="${url}" autoplay ${flera?`data-cv-lista data-cv-nu="${vtrEsc(nu.l.nyckel)}"`:'loop'} muted playsinline style="width:100%;height:100%;object-fit:${fit};opacity:${(w.mediaOpacity??100)/100}"></video>`:cwPlatshallare('Välj en video i panelen →')}${selected===w.id?'<span class="resize-handle">↘</span>':''}</div>`}

function customTextProps(w){let opt=(lista,valt)=>Object.entries(lista).map(([v,t])=>`<option value="${v}"${v===valt?' selected':''}>${t}</option>`).join(''),general=`<label>Rubrik<input id="ctwLabel" maxlength="20" placeholder="Ingen rubrik" value="${vtrEsc(w.textLabel||'')}"></label><label>Meddelande<textarea id="ctwText" rows="3">${vtrEsc(w.customText||'')}</textarea></label><label>Lägg in live-namn<select id="ctwFalt"><option value="">Välj…</option>${VTR_VAL.map(v=>`<option value="${v[0]}">${v[1]}</option>`).join('')}</select></label><label>Stil<select id="ctwStyle">${opt(VTR_STILAR,vtrStil(w))}</select></label><label>Placering<select id="ctwPlace">${opt({egen:'Egen (dra på duken)',top:'Överst',middle:'Under övre delen'},vtrPlatsAv(w))}</select></label><div class="switch-row one"><label><input id="ctwEndless" type="checkbox" ${w.textScrollEndless!==false?'checked':''}> Rulla oändligt</label></div><label>Hastighet<select id="ctwFart">${opt({lugn:'Lugn',normal:'Normal',snabb:'Snabb'},vtrFart(w))}</select></label>`,font=`<label>Typsnitt<select id="ctwFont"><option value="Inter">Inter</option><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Impact">Impact</option><option value="monospace">Mono</option></select></label><label class="range-label">Textstorlek <b>${w.textFontSize||32}px</b><input id="ctwSize" type="range" min="12" max="120" value="${w.textFontSize||32}"></label><div class="color-grid"><label>Textfärg<input id="ctwColor" type="color" value="${w.textColor||'#ffffff'}" ${w.inheritBrandKit?'disabled':''}></label></div>${bkCheckbox(w)}<div class="switch-row one"><label><input id="ctwRainbow" type="checkbox" ${w.textRainbow?'checked':''}> Regnbågsfärg</label></div>`,shadow=`<div class="property-grid"><label>X<input id="ctwShadowX" type="number" value="${w.textShadowX||0}"></label><label>Y<input id="ctwShadowY" type="number" value="${w.textShadowY||0}"></label><label>Blur<input id="ctwShadowBlur" type="number" value="${w.textShadowBlur||0}"></label></div><div class="color-grid"><label>Skuggfärg<input id="ctwShadowColor" type="color" value="${w.textShadowColor||'#000000'}"></label></div>`;return `<h3>EGEN TEXT</h3><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div>${pgSection('TEXT',general,true)}${pgSection('TYPSNITT',font,false)}${pgSection('SKUGGA',shadow,false)}<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||420}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`}

function customMediaProps(w,accept,label){let general=`<label>${label}<input id="cwFile" type="file" accept="${accept}"></label>${w.mediaMeta?`<small class="cw-filename">${w.mediaMeta.name}</small>`:''}<label>Anpassning<select id="cwFit"><option value="cover">Fyll (beskär)</option><option value="contain">Anpassa (visa allt)</option></select></label><label class="range-label">Opacitet <b>${w.mediaOpacity??100}%</b><input id="cwOpacity" type="range" min="0" max="100" value="${w.mediaOpacity??100}"></label>`;return `<h3>${label.toUpperCase()}</h3><div hidden><input id="pt" value="${w.title||''}"><input id="pv" value=""></div><div class="property-group"><h4>INNEHÅLL</h4>${general}</div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||300}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`}

/* LIVE-VAGEN, INTE render(). `render()` i studio.js ar `viewRoot.innerHTML = m[view]()` — den
   river hela vyn, egenskapspanelen inkluderad. Anropad fran en `oninput` betyder det att elementet
   anvandaren skriver i byts ut vid VARJE tangenttryck. Uppmatt i riktig Chrome 2026-08-18: av atta
   tecken kom ett fram, resten gick till BODY.

   Mallen ar `giftFieldBind` i media.js: `oninput` gar via vyraLivePatch (ror bara canvasnoden),
   `change` committar med save() + vyraRenderKeepingPanel(). Vaktat av tests/panel-live-path.test.js
   och av textfaltsproven i tests/browser/panel-controls.browser.test.js. */
function customTextBind(w){bindCollapsibleGroups(document.querySelector('.properties'));let set=(id,key,num=false)=>{let el=document.querySelector(id);if(el)el.onchange=e=>{w[key]=num?+e.target.value:e.target.value;save();render()}};let text=document.querySelector('#ctwText');if(text){text.oninput=e=>vyraLivePatch(w,text,'customText',e.target.value);text.onchange=e=>{w.customText=e.target.value;save();vyraRenderKeepingPanel()}}let label=document.querySelector('#ctwLabel');if(label){label.oninput=e=>vyraLivePatch(w,label,'textLabel',e.target.value);label.onchange=e=>{w.textLabel=e.target.value;save();vyraRenderKeepingPanel()}}let falt=document.querySelector('#ctwFalt');if(falt)falt.onchange=()=>{const v=falt.value;falt.value='';vtrLaggIn(document.querySelector('#ctwText'),v)};set('#ctwStyle','textStyle');set('#ctwFart','textSpeed');let plats=document.querySelector('#ctwPlace');if(plats)plats.onchange=e=>{let p=e.target.value;if(!VTR_PLATS[p])return;let d=vtrDuk(),m=Math.round(d.w*.025);w.x=m;w.width=d.w-2*m;w.y=Math.round(d.h*VTR_PLATS[p]);save();render()};let endless=document.querySelector('#ctwEndless');if(endless)endless.onchange=e=>{w.textScrollEndless=e.target.checked;save();render()};set('#ctwFont','textFontFamily');set('#ctwSize','textFontSize',true);set('#ctwColor','textColor');bkBind(w);let rainbow=document.querySelector('#ctwRainbow');if(rainbow)rainbow.onchange=e=>{w.textRainbow=e.target.checked;save();render()};set('#ctwShadowX','textShadowX',true);set('#ctwShadowY','textShadowY',true);set('#ctwShadowBlur','textShadowBlur',true);set('#ctwShadowColor','textShadowColor');let font=document.querySelector('#ctwFont');if(font)font.value=w.textFontFamily||'Inter'}

function customMediaBind(w){let file=document.querySelector('#cwFile');if(file)file.onchange=async e=>{let f=e.target.files[0];if(!f)return;w.mediaMeta=await cwStore(f);delete cwUrlCache[w.mediaMeta.id];save();render();toast('Fil vald: '+f.name)};let fit=document.querySelector('#cwFit');if(fit){fit.value=w.mediaFit||'cover';fit.onchange=e=>{w.mediaFit=e.target.value;save();render()}}let op=document.querySelector('#cwOpacity');if(op){op.oninput=e=>vyraLivePatch(w,op,'mediaOpacity',+e.target.value);op.onchange=e=>{w.mediaOpacity=+e.target.value;save();vyraRenderKeepingPanel()}}}

const CUSTOM_TYPES=['templateCustomText','templateCustomImage','templateCustomVideo'];
const customWidgetsWh=wh;wh=function(w){if(w.type==='templateCustomText')return customTextHtml(w);if(w.type==='templateCustomImage')return customImageHtml(w);if(w.type==='templateCustomVideo')return customVideoHtml(w);return customWidgetsWh(w)};
const customWidgetsProps=props;props=function(){let w=liveWidget(selected);if(!w||!CUSTOM_TYPES.includes(w.type))return customWidgetsProps();if(w.type==='templateCustomText')return customTextProps(w);if(w.type==='templateCustomImage')return customMediaProps(w,'image/*','Bild');return customMediaProps(w,'video/*','Video')};
const customWidgetsBind=bind;bind=function(){customWidgetsBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||!CUSTOM_TYPES.includes(w.type))return;if(w.type==='templateCustomText')customTextBind(w);else customMediaBind(w)};
/* SYDOSTRA HORNET LAMNAR OVER TILL widget-handles.js (2026-10-18): riktig bredd och hojd som forut, men
   proportionslaset (w.aspectLocked) respekteras nu ocksa har — forr andrade hornet bredd och hojd fritt
   aven med laset pa, och bilden fick en annan form an den last. Koden efter overlamningen ar reserven. */
const customResizeBind=bind;bind=function(){customResizeBind();if(view!=='editor')return;let w=liveWidget(selected);if(!w||!CUSTOM_TYPES.includes(w.type))return;let handle=document.querySelector('.resize-handle');if(!handle)return;handle.onpointerdown=e=>{if(window.VyraHandtag&&typeof window.VyraHandtag.starta==='function')return window.VyraHandtag.starta(handle,'se',e);e.preventDefault();e.stopPropagation();let widget=handle.closest('.widget'),skala=getEditorCanvasScale(),startX=e.clientX,startY=e.clientY,startWidth=w.width||300,startHeight=w.height||300;handle.setPointerCapture(e.pointerId);handle.onpointermove=ev=>{w.width=Math.max(60,Math.round(startWidth+(ev.clientX-startX)/skala));w.height=Math.max(40,Math.round(startHeight+(ev.clientY-startY)/skala));widget.style.width=w.width+'px';widget.style.height=w.height+'px'};handle.onpointerup=()=>{handle.onpointermove=null;save();render()}}};
const customWidgetsCatalog=bind;bind=function(){customWidgetsCatalog();if(view!=='editor'&&view!=='overlay')return;let catalog=document.querySelector('.widget-catalog');if(!catalog||catalog.querySelector('[data-custom-widgets]'))return;let section=document.createElement('section');section.dataset.customWidgets='1';section.className='glove-snipe-template-section';section.innerHTML='<h4>EGET INNEHÅLL</h4><div><button data-cw="text"><i>T</i><span><b>Text</b><small>Egen rullande text</small></span></button><button data-cw="image"><i>▤</i><span><b>Bild</b><small>Egen bildfil</small></span></button><button data-cw="video"><i>▶</i><span><b>Video</b><small>Egen videofil</small></span></button></div>';catalog.prepend(section);section.querySelectorAll('button').forEach(b=>{/* Nyckeln pa knappen ar det som gor designen matbar, forhandsvisningsbar och aterskapbar. Widgeten byggs ur fabriken i stallet for handknackt har; ett test jamfor falt for falt mot den gamla formen sa befintliga anvandare far exakt samma sak. */const kind=b.dataset.cw,catalogKey='catalog:custom:'+kind;b.dataset.catalogKey=catalogKey;b.onclick=()=>{const created=VyraWidgets.create(catalogKey);state.widgets.push(created);selected=created.id;save();render();toast((kind==='text'?'Text':kind==='image'?'Bild':'Video')+'-widget skapad')}})};
