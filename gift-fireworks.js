(()=>{
/* Intro och outro i millisekunder, inte i procent av speltiden. Fore det har satt upp- och
   nedtoningen inbakad i fw-scene som 8% och 12% av --duration, sa en effekt pa 2 s fick en intro
   pa 160 ms vare sig man ville eller inte. Nu ar tiderna sig sjalva och speltiden ar speltiden. */
const FW_INTRO={fade:400,pop:520,instant:0},FW_OUTRO={fade:600,cut:0};
const fwIntroOf=w=>FW_INTRO[w.fwIntro]!==undefined?w.fwIntro:'fade';
const fwOutroOf=w=>FW_OUTRO[w.fwOutro]!==undefined?w.fwOutro:'fade';
// En gemensam tidslinje: raketerna landar vid smallen, sedan finns tid for flip och namn.
const fwDurationOf=w=>Math.max(2,Math.min(10,Number(w.fwDuration)||5));
const fwFlightOf=w=>Math.min(Math.max(.2,Number(w.fwSpeed)||.6),fwDurationOf(w)*.22);
const FW_GIFT='assets/gifts/events/0001_Rose.png';
/* fwAntalOf ar det RAA antalet, fwComboOf samma tal klamt till nivaskalans 1-100. Delningen
   behovs for att styrkerakningen ska kunna gangra styckpris med ett antal pa 400 — klampte vi
   forst blev en serie pa 400 bara 100, och vardet en fjardedel av det verkliga. Faltnamnen bor
   pa ETT stalle. */
const fwAntalOf=input=>{const d=input&&typeof input==='object'?input:{combo:input};return Math.max(1,Math.floor(Number(d.combo??d.repeatcount??d.count)||1))};
const fwComboOf=input=>Math.min(100,fwAntalOf(input));
const FW_LEVELS={single:{name:'single',lead:0,points:[],gain:1},burst:{name:'burst',lead:.9,points:[[-90,-35,0],[90,-55,.45]],gain:1.15},show:{name:'show',lead:4.2,points:[[-110,-30,0],[110,-30,.65],[-85,-100,1.3],[85,-100,2],[-125,-50,2.65],[125,-50,3.3]],gain:1.35}};
const fwLevelOf=combo=>FW_LEVELS[combo>=100?'show':combo>=10?'burst':'single'];
/* NOVEMBER-FYRVERKERIET ÄR EN EGEN DESIGN (katalognyckeln catalog:giftfireworks:november), inte en variant
   av Supernova. Första versionen satte en flagga på varje NY Supernova och bytte därmed ut den: panelen
   visade fortfarande färgschema, typsnitt och palett, men den inbäddade sidan läser inget av dem
   (tests/browser/fargarv-sant föll, med rätta). Temat står inte i FW_THEMES — de sex där är duksteman. */
const fwNovember=w=>w?.fwTheme==='november';
const FW_NOV_STILAR=[['classic','Klassisk'],['prism','Prisma'],['comet','Kometregn']];
const fwNovStilOf=w=>FW_NOV_STILAR.some(([k])=>k===w?.fwNovStil)?w.fwNovStil:'classic';
/* NOVEMBER-FYRVERKERIETS TIDER. Den inbaddade sidan (assets/gift-fireworks-november/app.js) har sin
   egen tidslinje, och den har rakningen maste folja den — andras talen dar ska de andras har:
     raket k skjuts vid k x 0,085 s (SPACING), flyger 1,57 s (ROCKET_TIME), och den stora gavan lever
     4,6 s, eller 3,5 s i en megakombo pa 50 eller fler. Den borjar synas 1,5 s in (HERO_AT) och ar
     fullt framme 0,4 s senare.
   Forsta versionen gav 7 s + 0,085 s per raket. Marginalen pa 0,9 s ats upp av tva saker som inte var
   inraknade: sidan ska laddas och vantar upp till 0,8 s pa gavobilden, och hela widgeten tonar ut de
   sista 0,6 s (fw-out). Slutet av den stora gavan kunde alltsa klippas (granskning 2026-11-12).
   SPELTIDEN ar darfor uppstart + animationens egen langd + uttoningen.
   PLATSEN SLAPPS nar den sista stora gavan varit fullt framme i 0,8 s — inte forst nar allt tonat ut.
   Sa gor de andra dukstemana (toppen), och utan det tog varje gava drygt 7 s: kon hann cirka atta i
   minuten, och en gava som vantat over 60 s spelas inte alls (gift-fireworks-session.js). */
const FW_NOV={start:1,spacing:.085,raket:1.57,storSyns:1.5,storIn:.4,storKvar:.8};
function fwNovemberTider(w,combo){const n=Math.max(1,combo),sista=(n-1)*FW_NOV.spacing,stor=n>=50?3.5:4.6;
 const duration=FW_NOV.start+sista+FW_NOV.raket+stor+FW_OUTRO[fwOutroOf(w)]/1000;
 const release=FW_NOV.start+sista+FW_NOV.raket+FW_NOV.storSyns+FW_NOV.storIn+FW_NOV.storKvar;
 return {duration,release:Math.min(duration,release)}}
/* GÅVORAKETERNA (fwTheme 'raketer', katalognyckeln catalog:giftfireworks:raketer), Davids design 2026-12-08.
   Gåvan själv är raketen: den flyger upp med en låga i egen färg, smäller, glittret dras tillbaka och blir
   avsändarens profilbild med namnet under. En raket per gåva i serien, högst 100. Ritas av en inbäddad sida
   (assets/gift-fireworks-raketer/) precis som November, så samma regler gäller: egna fasta färger, inget
   färgschema-arv, styrkan är antalet och inte värdet.
   TIDERNA följer sidans egna (app.js): raket k skjuts vid k x 0,5 s (AVSTAND), flyger högst 0,95 s, växer
   0,24 s i toppen (TOPP), glittret är tillbaka 1,65 s efter smällen (SAMLA_TILL) och namnet står 1,25 s
   och tonar ut på 0,4 s. Uppstarten är sidans laddning plus högst 2,5 s väntan på bilderna — oftast
   under en sekund, och räkningen tar 0,8 s. Platsen släpps när det sista namnet varit framme i 0,6 s. */
const fwRaketer=w=>w?.fwTheme==='raketer';
const fwInbaddad=w=>fwNovember(w)||fwRaketer(w);
const FW_RAK={start:.8,avstand:.5,flyg:.95,topp:.24,samla:1.65,kvar:1.25,ut:.4,framme:.6};
/* Temana (vyra-tema-neon.js) har varsin sida med lugnare slut: assets/tema/<tema>/fyrverkeri.js,
   där SAMLA_TILL, NAMN_KVAR och NAMN_UT ska vara samma tal som här (tests/tema-neon.test.js). */
const FW_RAK_TEMA={grekisk:{...FW_RAK,samla:2.2,kvar:2.6,ut:.5}};FW_RAK_TEMA.kung=FW_RAK_TEMA.grekisk;
const fwTemaOf=w=>w&&Object.hasOwn(FW_RAK_TEMA,w.vyraTema||'')?w.vyraTema:'';
const fwRakFor=w=>FW_RAK_TEMA[fwTemaOf(w)]||FW_RAK;
function fwRaketerTider(w,combo){const R=fwRakFor(w),n=Math.max(1,combo),namn=R.start+(n-1)*R.avstand+R.flyg+R.topp+R.samla;
 const duration=namn+R.kvar+R.ut+FW_OUTRO[fwOutroOf(w)]/1000;
 return {duration,release:Math.min(duration,namn+FW_RAK.framme)}}
const fwCanvas=w=>['festival','royal','ice','rose','comet','supernova'].includes(w.fwTheme);
// Rörelsehastighet (stilpanelen) gör hela programmet kortare/längre; köns bokföring följer med.
const fwFart=w=>Math.min(2.5,Math.max(.4,Number(w.fwPlaySpeed)||1));
/* Samtidiga fyrverkerier (stilpanelen): 1–5, STANDARD 1 sedan 2026-10-18 (var 3).
   Användarens beslut efter sändningen 2026-10-17, där tre gåvor med ett par sekunders mellanrum
   spelades i tre filer samtidigt: "ett fyrverkeri i taget som standard, nästa startar efter cirka
   3 s, och kön trycks ihop när den blir lång". Fältet skrivs bara när reglaget faktiskt flyttas
   (gift-supernova-panel.js onchange) och infördes 2026-10-17, så ett sparat fwLanes är ett
   uttryckligt val och respekteras; saknas fältet gäller den nya standarden. */
const fwFiler=w=>Math.min(5,Math.max(1,Math.round(Number(w.fwLanes)||1)));
/* Köns tillfälliga uppsnabbning (1–2), satt av gift-fireworks-session.js när fler än fem gåvor väntar.
   Den gäller bara den gåvan, aldrig widgetens sparade fwPlaySpeed. */
const fwTempoOf=d=>Math.min(2,Math.max(1,Number(d&&d.__tempo)||1));
/* `release` är TOPPEN: sekunder in i fyrverkeriet då nästa i kön får starta (se fwCapacity).
   Canvas-teman (festival, royal, ice, rose, comet, supernova) tar den från motorn som ritar —
   VyraSupernova.toppen, dvs. sista explosionen plus en sekund: festivalens enkla sol + fyra hjärtan
   ger 3,09 s av 7. CSS-temana har ingen sol: där är innehållet gåvo-/profilkortet mitt i bild hela
   tiden, så nästa raket skjuts upp så att den landar just när det förra kortet tonar ut
   (duration - flight) — överlappet blir utgången, aldrig två kort ovanpå varandra. */
function fwSequence(w,combo,tempo=1){const t=Math.min(2,Math.max(1,Number(tempo)||1)),bas=fwLevelOf(combo),level=t===1?bas:{...bas,lead:bas.lead/t,points:bas.points.map(([x,y,d])=>[x,y,d/t])};if(fwRaketer(w)){const n=fwRaketerTider(w,combo);return {level,duration:n.duration,release:n.release,impact:FW_RAK.flyg,flight:FW_RAK.flyg}}if(fwNovember(w)){const n=fwNovemberTider(w,combo);return {level,duration:n.duration,release:n.release,impact:1.57,flight:1.57}}if(fwCanvas(w)){const f=fwFart(w)*t,sn=window.VyraSupernova;return{level,duration:sn.duration(combo)/f,release:(sn.toppen?sn.toppen(combo,w.fwTheme):sn.duration(combo))/f,impact:1.6,flight:1.4}}const duration=(fwDurationOf(w)+bas.lead)/t,flight=fwFlightOf(w)/t;return {level,duration,release:Math.max(flight,duration-flight),impact:(fwFlightOf(w)+bas.lead)/t,flight}}
const FW_THEMES=VyraWidgets.variants('giftfireworks.theme');
// Entré per fyrverkeri (stilpanelens Entré / utgång); keyframes i gift-fireworks.css.
const FW_ENTREER={zoom:'fw-en-zoom {t}s cubic-bezier(.2,1.4,.4,1) both',drop:'fw-en-drop {t}s cubic-bezier(.2,1.2,.4,1) both',bounce:'fw-en-bounce {t}s ease-out both',rise:'fw-en-rise {t}s ease-out both',glass:'fw-en-glass {t}s ease-out both',neon:'fw-en-neon {t}s steps(6) both'};
const fwThemeOf=w=>fwRaketer(w)?'raketer':fwNovember(w)?'november':Object.hasOwn(FW_THEMES,w.fwTheme)?w.fwTheme:({spiral:'comet',bloom:'ice'}[w.fwMotion]||'royal');
const fwPending=[];
function fwActive(e){return [...e.querySelectorAll(':scope > .fw-event')].filter(n=>Number(n.dataset.expires)>Date.now())}
/* Fyrverkerier som ännu inte nått sin topp. Det är DE som tar en fil; ett fyrverkeri som passerat
   toppen tonar ut i sin egen takt och hindrar inte nästa från att starta. */
function fwOtoppade(e){const nu=Date.now();return fwActive(e).filter(n=>Number(n.dataset.release||n.dataset.expires)>nu)}
function fwCapacity(d){return state.widgets.filter(w=>w.type==='templateGiftFireworks'&&!w.hidden&&fwSlapperIgenom(w,d||{})).every(w=>{const e=document.querySelector(`[data-id="${w.id}"] .gift-fireworks-fx`);return !e||fwOtoppade(e).length<fwFiler(w)})}
/* HÖGST EN UTFASNING. Ett fyrverkeri som tonar ut får göra det i sin egen takt, men startar ett
   nytt medan två redan tonar ut kortas det äldsta av på 300 ms. Med festivalens 3,1 s mellan starter
   och 7 s visningstid är det äldsta då i sin sista sekund (glitter och bakgrundsstjärnor). */
const FW_KORTA_MS=300;
function fwKorta(n){n.dataset.expires=String(Math.min(Number(n.dataset.expires),Date.now()+FW_KORTA_MS));n.dataset.kortad='1';n.style.transition='opacity '+FW_KORTA_MS+'ms ease';n.style.opacity='0'}
/* NÅGON STÅR I KÖ (live 2026-12-10). Gåvoraketernas serie spelar en raket per halvsekund, så ×100 höll kön i
   drygt 50 s: nya gåvor väntade och kastades efter 60 s — "när kombo kommer funkar de inte alls". Väntar
   någon skjuts resten av serien inom FW_SKYNDA_S sekunder, och toppen och slutet flyttas fram därefter.
   Svaret är millisekunder tills en plats blir ledig, eller null när inget gick att skynda på. */
const FW_SKYNDA_S=4;
function fwSkynda(){let langst=null;const nu=Date.now();
 state.widgets.filter(w=>fwRaketer(w)&&w.type==='templateGiftFireworks'&&!w.hidden).forEach(w=>{
  const e=document.querySelector(`[data-id="${w.id}"] .gift-fireworks-fx`);if(!e)return;let andrat=false;
  fwOtoppade(e).forEach(group=>{const frame=group.querySelector('iframe');if(!frame)return;
   const flytta=sista=>{const R=fwRakFor(w),rest=sista+R.flyg+R.topp+R.samla,t=Date.now(),
     release=t+(rest+R.framme)*1000,expires=t+(rest+R.kvar+R.ut)*1000+FW_OUTRO[fwOutroOf(w)];
    if(release<Number(group.dataset.release)){group.dataset.release=String(Math.round(release));group.dataset.expires=String(Math.round(expires));andrat=true}};
   const be=()=>{try{const f=frame.contentWindow&&frame.contentWindow.VyraRaketer;return f?f.skynda(FW_SKYNDA_S):null}catch(_){return null}};
   const sista=be();
   if(sista!==null)flytta(sista);
   /* Sidan i ramen har inte laddat än: säg till när den är klar. */
   else if(!frame.__skyndas){frame.__skyndas=true;frame.addEventListener('load',()=>{const s=be();if(s!==null){flytta(s+FW_RAK.start);fwSchedule(e)}},{once:true})}
   langst=Math.max(langst??0,Number(group.dataset.release)-nu)});
  if(andrat)fwSchedule(e)});
 return langst}
function fwDrain(){while(fwPending.length&&fwCapacity(fwPending[0]))fwTrigger(fwPending.shift(),true)}
function fwQuality(e){
 // Ett nytt fyrverkeri bredvid ETT som tonar ut är normalfallet i kön och sänker inte kvaliteten.
 const active=fwActive(e),busy=fwOtoppade(e).length>1||active.length>2;e.dataset.fwQuality=busy?'busy':'full';
 if(busy)active.forEach(group=>group.querySelectorAll('.fw-burst').forEach(burst=>{while(burst.children.length>12)burst.lastElementChild.remove()}));
}
function fwSchedule(e){
 const previous=fwTimers.get(e);if(previous)clearTimeout(previous.id);
 e.querySelectorAll(':scope > .fw-event').forEach(n=>{if(Number(n.dataset.expires)<=Date.now()){window.VyraSupernova?.dispose(n);n.remove()}});
 fwQuality(e);
 const active=fwActive(e);if(!active.length){e.classList.remove('play');fwTimers.delete(e);fwDrain();return}
 const ends=active.map(n=>Number(n.dataset.expires)),nu=Date.now();
 // Vakna vid nästa topp också: där blir en fil ledig och renderarens väntelista kan tömmas.
 const vakna=active.flatMap(n=>[Number(n.dataset.expires),Number(n.dataset.release)]).filter(t=>Number.isFinite(t)&&t>nu);
 const id=setTimeout(()=>fwSchedule(e),Math.max(1,Math.min(...vakna)-nu));
 fwTimers.set(e,{id,slutarVid:Math.max(...ends)});
 fwDrain();
}

const fwPresets={classic:{fwSpeed:.6,fwDuration:5,fwExplosion:100,fwDensity:70,fwColor:'#ff4fa3',fwColor2:'#ffd45b'},slowmo:{fwSpeed:1.3,fwDuration:8,fwExplosion:130,fwDensity:55,fwColor:'#7fd8ff',fwColor2:'#ffffff'},chaos:{fwSpeed:.25,fwDuration:4,fwExplosion:150,fwDensity:100,fwColor:'#ff2d2d',fwColor2:'#ffe600'}};
const oldWh=wh;wh=function(w){if(w.type!=='templateGiftFireworks')return oldWh(w);return `<div class="widget templateGiftFireworks${fwTemaOf(w)?' tn-fyrverkeri':''}${selected===w.id?' selected':''}" data-id="${w.id}" style="left:${w.x}px;top:${w.y}px;width:${w.width||360}px${fwInbaddad(w)?';height:'+((w.width||360)*640/360)+'px!important'+(fwTemaOf(w)?';padding:0!important':''):fwCanvas(w)?';height:'+((w.width||540)*800/960)+'px!important':''}"><div class="gift-fireworks-fx" data-fw-theme="${fwThemeOf(w)}" style="--duration:${fwDurationOf(w)}s;--gift:${w.fwGiftSize||110}px"></div><span class="resize-handle">↘</span></div>`};

const oldProps=props;props=function(){let w=liveWidget(selected);if(!w||w.type!=='templateGiftFireworks')return oldProps();let range=(id,label,min,max,val,step=1)=>`<label class="range-label">${label}<b>${val}</b><span class="range-row"><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"><input id="${id}Num" class="range-number" type="number" min="${min}" max="${max}" step="${step}" value="${val}"></span></label>`;return `<h3>GÅVOFYRVERKERI</h3><div class="template-badge">GÅVOR · TRANSPARENT</div><div hidden><input id="pt" value="Gåvofyrverkeri"><input id="pv" value=""></div><div class="property-group"><h4>TRIGGER</h4><label>Minsta gåvovärde (mynt)<input id="fwMin" type="number" min="1" value="${w.fwMin||1}"></label><small>Gåvor under gränsen tänder inget fyrverkeri.</small><label>Stor final från (coins)<input id="fwFinal" type="number" min="1" value="${fwFinalOf(w)}"></label><small>Firandet ligger på en tiondel av detta. Med 1000 blir det firande vid 100 och stor final vid 1000.</small></div><div class="property-group"><h4>ANIMATION</h4><label>Intro<select id="fwIntro"><option value="fade">Tonar in</option><option value="pop">Zoomar in</option><option value="instant">Direkt, ingen intro</option></select></label><label>Outro<select id="fwOutro"><option value="fade">Tonar bort</option><option value="cut">Klipps bort direkt</option></select></label><small>Intron och outron har egna tider och äter inte av visningstiden.</small></div><div class="property-group"><h4>DESIGN · EFFEKT</h4><label>Förinställning<select id="fwPreset"><option value="">Anpassad</option><option value="classic">Klassisk</option><option value="slowmo">Långsam</option><option value="chaos">Intensiv</option></select></label>${range('fwSpeed','Rakettid (s)',.2,1.5,w.fwSpeed||.6,.1)}${range('fwDuration','Grundtid (s)',2,10,w.fwDuration||5)}${range('fwGiftSize','Gåvostorlek (px)',50,320,w.fwGiftSize||110)}${range('fwExplosion','Spridning (%)',40,160,w.fwExplosion||100)}${range('fwDensity','Partikeltäthet (%)',20,100,w.fwDensity||70)}<div class="color-grid"><label>Färg 1<input id="fwColor" type="color" value="${w.fwColor||'#ff4fa3'}" ${w.inheritBrandKit?'disabled':''}></label><label>Färg 2<input id="fwColor2" type="color" value="${w.fwColor2||'#ffd45b'}" ${w.inheritBrandKit?'disabled':''}></label></div>${bkCheckbox(w)}<label><input id="fwSound" type="checkbox" ${w.fwSound===false?'':'checked'}> Aktivera ljud</label>${w.fwSound===false?'':range('fwVolumeUpp','Vissling',0,100,fwVolymOf(w,'upp'))+range('fwVolumeSmall','Explosion',0,100,fwVolymOf(w,'small'))}<label><input id="fwExcludeAnon" type="checkbox" ${w.fwExcludeAnon?'checked':''}> Exkludera anonyma tittare</label></div><div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${w.x||0}"></label><label>Y<input id="propY" type="number" value="${w.y||0}"></label><label>Bredd<input id="propWidth" type="number" value="${w.width||360}"></label><label>Lager<input id="propLayer" type="number" value="${w.layer||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const oldBind=bind;bind=function(){oldBind();if(view!=='editor'&&view!=='overlay')return;/* EN gemensam katalogsektion for Gåvofyrverkeri + Hjärtfyrverkeri + Gåvobubblor, markor
   [data-burst]. De tre filerna laddas i godtycklig ordning (tre skilda Promise-block i media.js),
   sa sektionen skapas idempotent: forsta filen som binder bygger sektionen, resten ateranvander
   den. Varje grupp (fw/hf/gb) laggs till en gang och sorteras pa data-burst-sort sa ordningen
   (Gåvofyrverkeri -> Heart -> Gåvobubblor) blir stabil oavsett laddningsordning. Rubriken raknar
   de faktiska knapparna. Helpern delas via window sa definitionen ar densamma i alla tre filerna. */
const vyraBurstKatalog=window.vyraBurstKatalog||(window.vyraBurstKatalog=function(cat,grupp,sort,bygg){if(!cat)return null;let sec=cat.querySelector('[data-burst]');if(!sec){sec=document.createElement('section');sec.dataset.burst='1';sec.innerHTML='<h4></h4>';cat.prepend(sec)}if(!sec.querySelector('[data-burst-grupp="'+grupp+'"]'))(bygg()||[]).forEach(b=>{if(!b)return;b.dataset.burstGrupp=grupp;b.dataset.burstSort=String(sort);sec.append(b)});const knappar=[...sec.querySelectorAll(':scope > button')];knappar.map((b,i)=>[b,i]).sort((a,b)=>(+a[0].dataset.burstSort- +b[0].dataset.burstSort)||(a[1]-b[1])).forEach(x=>sec.append(x[0]));const h=sec.querySelector('h4');if(h)h.textContent='FYRVERKERI & BUBBLOR · '+knappar.length+' DESIGNER';return sec});
let cat=document.querySelector('.widget-catalog');if(cat)vyraBurstKatalog(cat,'fw',1,()=>Object.entries(FW_THEMES).map(([key,theme])=>{const catalogKey='catalog:giftfireworks:'+key;const b=document.createElement('button');b.dataset.fwTheme=key;b.dataset.catalogKey=catalogKey;b.innerHTML=`<i class="vyra-pro-icon">${vyraCatalogIcon('bolt')}</i><span><b>${theme.label}</b><small>Personliga raketer · styrkan följer gåvans värde</small></span>`;b.onclick=()=>{const created=VyraWidgets.create(catalogKey);state.widgets.push(created);selected=created.id;save();render();toast('Gåvofyrverkeri · '+theme.label+' skapad')};return b}).concat((()=>{const catalogKey='catalog:giftfireworks:november';const b=document.createElement('button');b.dataset.fwNovember='1';b.dataset.catalogKey=catalogKey;b.innerHTML=`<i class="vyra-pro-icon">${vyraCatalogIcon('bolt')}</i><span><b>November</b><small>En raket per gåva i serien · gåvan stor i mitten</small></span>`;b.onclick=()=>{const created=VyraWidgets.create(catalogKey);state.widgets.push(created);selected=created.id;save();render();toast('Gåvofyrverkeri · November skapad')};return b})(),(()=>{const catalogKey='catalog:giftfireworks:raketer';const b=document.createElement('button');b.dataset.fwRaketer='1';b.dataset.catalogKey=catalogKey;b.innerHTML=`<i class="vyra-pro-icon">${vyraCatalogIcon('bolt')}</i><span><b>Gåvoraketer</b><small>Gåvan blir raketen · profilbild och namn efter smällen</small></span>`;b.onclick=()=>{const created=VyraWidgets.create(catalogKey);state.widgets.push(created);selected=created.id;save();render();toast('Gåvofyrverkeri · Gåvoraketer skapad')};return b})()));let w=liveWidget(selected);if(!w||w.type!=='templateGiftFireworks')return;let set=(id,key,bool=false)=>{let e=document.querySelector(id);if(e)e.onchange=x=>{w[key]=bool?x.target.checked:(x.target.type==='color'?x.target.value:+x.target.value);save();render()}};[['fwMin','fwMin'],['fwFinal','fwFinal'],['fwSpeed','fwSpeed'],['fwDuration','fwDuration'],['fwGiftSize','fwGiftSize'],['fwExplosion','fwExplosion'],['fwDensity','fwDensity'],['fwColor','fwColor'],['fwColor2','fwColor2']].forEach(x=>set('#'+x[0],x[1]));/* fwStreak ar borttagen. bridge.js:241 slapper bara igenom sista frame:n av en streak, sa varje
   gava en widget nagonsin ser AR en avslutad streak - kryssrutan lovade en skillnad som inte
   finns nedstroms. Faltet ligger kvar orort pa redan sparade widgetar och skadar inget. */
[['fwIntro','fwIntro'],['fwOutro','fwOutro']].forEach(([id,key])=>{const e=document.querySelector('#'+id);if(!e)return;e.value=key==='fwIntro'?fwIntroOf(w):fwOutroOf(w);e.onchange=x=>{w[key]=x.target.value;save();render()}});
set('#fwSound','fwSound',true);set('#fwExcludeAnon','fwExcludeAnon',true);set('#fwTextOn','fwTextOn',true);set('#fwTextSize','fwTextSize');let tc=document.querySelector('#fwTextColor');if(tc)tc.onchange=x=>{w.fwTextColor=x.target.value;save();render()};let tm=document.querySelector('#fwText');if(tm)tm.onchange=x=>{w.fwText=x.target.value;save();render()};/* Reglaget och dess nummerfalt visar samma varde och ska folja varandra. Klampningen sitter
   pa BADA: ett nummerfalt slapper igenom vad som helst som skrivs in, till skillnad fran ett
   reglage, och utan klampning hade 9999 hamnat rakt i widgeten. */
[['fwSpeed',.1],['fwDuration',1],['fwGiftSize',1],['fwExplosion',1],['fwDensity',1],['fwTextSize',1],['fwVolumeUpp',1],['fwVolumeSmall',1]].forEach(([id,steg])=>{const r=document.querySelector('#'+id),n=document.querySelector('#'+id+'Num');if(!r||!n)return;const klamp=v=>Math.min(+r.max,Math.max(+r.min,Number.isFinite(+v)?+v:+r.min));const skriv=(v,fran)=>{const k=klamp(v);w[id]=k;if(fran!=='r')r.value=k;if(fran!=='n')n.value=k;const b=r.closest('.range-label')?.querySelector('b');if(b)b.textContent=k};r.oninput=x=>skriv(x.target.value,'r');r.onchange=x=>{skriv(x.target.value,'r');save();render()};n.onchange=x=>{skriv(x.target.value,'n');save();render()};});bkBind(w);let preset=document.querySelector('#fwPreset');if(preset){preset.value=Object.keys(fwPresets).find(key=>Object.entries(fwPresets[key]).every(([field,value])=>w[field]===value))||'';preset.onchange=x=>{let p=fwPresets[x.target.value];if(p)Object.assign(w,p);save();render()}};/* Testknappens klick agas av capture-lyssnaren nedan, som gar genom triggern. Har satt forr en
   ANDRA onclick som tande `.play` rakt av — tva genvagar forbi kon, tva rader isar. */};
/* Testknappen gar genom den PUBLIKA triggern, aldrig forbi den.
   Forr byggde den har lyssnaren raketerna sjalv och satte `.play` direkt pa noden. Da gick
   testet forbi VyraAlertQueue (runtime-controls.js lindar bara triggern), forbi dubblettsparren
   fwRedanTand, och det tande bara den VALDA widgeten medan en riktig gava tander alla synliga.
   Man kunde alltsa inte prova det man mest behover prova: hur fyrverkerier pacear mot andra
   alerts. Nu ar knappen en gava som alla andra.
   __test hoppar over fwMin och anonymfiltret — annars tystnar knappen sa fort streamern hojer
   sin grans — men behaller kon och sparren. Samma monster som triggerFanLevelUp.
   Combon LASES ur faltet och skickas som argument. Den skrivs inte till widgeten har; det gor
   faltets egen onchange langre ner. Se docs/tech-debt.md punkt 3. */
document.addEventListener('click',event=>{if(!event.target.closest('#testFw'))return;event.preventDefault();let w=liveWidget(selected,'templateGiftFireworks');if(!w)return toast('Välj Gåvofyrverkeri på canvasen först');let combo=Math.max(1,Math.min(100,+document.querySelector('#fwCombo')?.value||w.fwCombo||1));window.triggerGiftFireworks({combo,username:'@Test',giftName:'Rose',profileImage:'assets/images/test-profile.svg',__test:true})},true);
/* En timer per EFFEKT, inte en per gava. Forr fick varje gava sin egen setTimeout som tog bort
   .play; tva gavor tatt inpa varandra gav tva timers, och den FORSTA klippte den andra animationen
   kort mitt i. Nu satts samma timer om sa den nya omgangens CSS-sekvens far sin fulla tid. */
const fwTimers=new Map();
/* `gavobild` ar den gava som FAKTISKT skickades, hamtad ur eventet. Utan den visade varje raket
   panelinstallningens bild — standard 0001_Rose.png — sa tva lion gav tva rosor. */
function fwSpela(w,e,combo,gavobild,avatarbild,namn,tempo=1){
 const sequence=fwSequence(w,combo,tempo),theme=fwThemeOf(w),palette=FW_THEMES[theme]||FW_THEMES.supernova;
 const group=document.createElement('div');group.className='fw-event play';
 group.dataset.fwTheme=theme;group.dataset.fwLevel=sequence.level.name;
 const nu=Date.now();
 group.dataset.expires=String(nu+sequence.duration*1000);group.dataset.release=String(nu+sequence.release*1000);
 // Each sender owns a layer and timeline; adding a gift never restarts existing rockets.
 const otoppade=fwOtoppade(e),avtonande=fwActive(e).filter(n=>!otoppade.includes(n)).sort((a,b)=>Number(b.dataset.release)-Number(a.dataset.release));
 avtonande.slice(1).forEach(fwKorta);
 /* Filen: ledig bland ALLA levande om det finns en inom fwFiler, annars den första som inget
    otoppat fyrverkeri håller. Med en fil hamnar alltså varje fyrverkeri i mitten, ovanpå det som
    tonar ut, i stället för att flytta åt sidan för en utfasning. */
 const upptagna=new Set(otoppade.map(n=>n.dataset.lane)),alla=new Set([...upptagna,...avtonande.slice(0,1).map(n=>n.dataset.lane)]);
 let lane=0;while(alla.has(String(lane)))lane++;
 if(lane>=fwFiler(w)){lane=0;while(upptagna.has(String(lane)))lane++}
 group.dataset.lane=String(lane);group.style.setProperty('--lane-x',`${[0,-100,100][lane]||0}px`);
 const primary=bk(w,w.fwColor,'highlight',palette.primary);
 const secondary=bk(w,w.fwColor2,'secondaryText',palette.secondary);
 const properties={'--duration':sequence.duration+'s','--fw-flight':sequence.impact+'s','--fw-reveal':(sequence.duration-sequence.impact)+'s','--fw-primary':primary,'--fw-secondary':secondary,'--gift':Math.min(100,Math.max(38,(Number(w.fwGiftSize)||110)*.6))+'px','--blast':String((Number(w.fwExplosion)||100)/100*sequence.level.gain),'--fw-in':FW_INTRO[fwIntroOf(w)]+'ms','--fw-out':FW_OUTRO[fwOutroOf(w)]+'ms','--return-strength':String((w.fwReturn||80)/100)};
 Object.entries(properties).forEach(([key,value])=>{group.style.setProperty(key,value);e.style.setProperty(key,value)});
 e.dataset.fwTheme=theme;e.dataset.fwLevel=sequence.level.name;
 if(fwRaketer(w)){
  const frame=document.createElement('iframe');
  frame.title='Gåvofyrverkeri · Gåvoraketer';
  // Samma färgschema och genomskinlighet som November-ramen nedan (vit platta i studion annars).
  frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none;background:transparent;color-scheme:normal';
  const url=new URL(fwTemaOf(w)?`assets/tema/${fwTemaOf(w)}/fyrverkeri.html`:'assets/gift-fireworks-raketer/widget.html',document.baseURI);
  url.searchParams.set('antal',String(combo));
  if(namn)url.searchParams.set('namn',String(namn).slice(0,40));
  for(const [key,value] of [['gava',gavobild||w.fwGiftImage||'assets/gift-fireworks-raketer/0033_Ice_Cream_Cone.png'],['profil',avatarbild]]){
   if(!value)continue;
   try{
    const src=new URL(value,document.baseURI);
    if(src.protocol==='https:'||src.protocol==='http:')url.searchParams.set(key,src.href);
   }catch{}
  }
  frame.src=url.href;
  group.style.animation='none';
  group.append(frame);e.append(group);e.classList.toggle('play',true);
  return group;
 }
 if(fwNovember(w)){
  const frame=document.createElement('iframe');
  frame.title='Gåvofyrverkeri · November';
  /* color-scheme:normal (2026-11-16): studion satter color-scheme:dark pa body (vyra-hig.css) och sidan i
     ramen har inget farschema. Nar de skiljer sig ritar Chrome en ogenomskinlig vit platta bakom ramen —
     Davids "varfor har den giften vit bakgrund". Samma schema pa ramen som i sidan ger genomskinlighet. */
  frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none;background:transparent;color-scheme:normal';
  const url=new URL('assets/gift-fireworks-november/widget.html',document.baseURI);
  url.searchParams.set('combo',String(combo));
  url.searchParams.set('style',fwNovStilOf(w));
  for(const [key,value] of [['gift',gavobild||w.fwGiftImage],['profile',avatarbild]]){
   if(!value)continue;
   try{
    const src=new URL(value,document.baseURI);
    if(src.protocol==='https:'||src.protocol==='http:')url.searchParams.set(key,src.href);
   }catch{}
  }
  frame.src=url.href;
  group.style.animation='none';
  /* toggle, inte add: samma skrivning som duksgrenen nedan. Vakten i tests/alert-queue.test.js raknar
     hur manga ganger klassen laggs till med add och tillater exakt en — fwSpela ar fortfarande enda stallet som tander. */
  group.append(frame);e.append(group);e.classList.toggle('play',true);
  return group;
 }
 if(fwCanvas(w)){
  // FILER BREDVID VARANDRA (2026-10-17): tidigare stängdes förskjutningen av här, så samtidiga
  // fyrverkerier ritades exakt ovanpå varandra (Davids "hjärta o smail på varandra"). Nu får fil 1
  // och 2 vänster/höger i procent av widgetens bredd. Storlek skalar, Entré spelar per fyrverkeri.
  // ETT I TAGET (2026-10-18, användarens beslut): standard är nu EN fil, så fil 1 och 2 används bara
  // av den som uttryckligen valt fler "Samtidiga fyrverkerier". Annars startar nästa i mitten när
  // det förra nått sin topp (sequence.release) och det förra tonar ut bakom.
  const fil=[0,-30,30,-15,15][lane]||0,skala=Math.min(1.8,Math.max(.5,Number(w.fwScale)||1));
  e.style.animation='none';group.style.translate=fil+'% 0';group.style.scale=String(skala);group.style.transformOrigin='50% 45%';
  const entre=FW_ENTREER[w.fwEnter]||'';group.style.animation=entre?entre.replace('{t}',String((.6/fwFart(w)).toFixed(2))):'none';
  e.append(group);e.classList.toggle('play',true);window.VyraSupernova.mount(group,w,combo,gavobild,avatarbild,{primary,secondary},namn,tempo);return group}
 e.style.removeProperty('animation');
 buildComboRockets(w,group,combo,gavobild,sequence,avatarbild);
 e.append(group);e.classList.add('play');return group;
}
/* PER NOD (panelspecifikationen 2.4, PR 12). Spelar ETT fyrverkeri på en nod: widgetens nod eller
   dess .gift-fireworks-fx, med widgeten `k` och gåvan `ev`. Den filtrerar inte state.widgets, skriver
   inte till widgeten, sparar inte, spelar inget ljud och rör varken kön (fwPending), timrarna
   (fwTimers) eller dubblettspärren. Livetriggern nedan anropar den för varje synlig widget och lägger
   sedan på sin egen bokföring (fwSchedule, kön, ljudet) — precis som förut. ▶ Testa widget
   (vyra-fyrverkeri-panel.js) anropar den på klonens nod och städar själv vid ■.
   Returnerar fyrverkeriets grupp (.fw-event) med data-expires/data-release, eller null. */
function fwSpelaPa(nod,k,ev){
 const e=nod&&(nod.classList&&nod.classList.contains('gift-fireworks-fx')?nod:nod.querySelector&&nod.querySelector('.gift-fireworks-fx'));
 if(!e||!k)return null;
 const d=(ev&&typeof ev==='object')?ev:{combo:ev};
 /* textContent, aldrig innerHTML: anvandarnamnet kommer fran TikTok via molnet och ar inte
    betrott innehall. */
 const tx=e.querySelector('.fw-text');if(tx)tx.textContent=String(k.fwText||'{user} skickade {gift}').split('{user}').join(d.username||d.name||'').split('{gift}').join(d.giftName||d.gift||'');
 return fwSpela(k,e,fwStyrkaOf(d,k),d.giftImage,d.profileImage||d.profileUrl,(fwTemaOf(k)&&d.name)||d.username||d.name,fwTempoOf(d));
}

// Pure catalog snapshot: build the same rocket DOM without registering a live event.
function fwRenderPreview(e,w){
 if(!e)return;
 /* November: en stilla bild av gåvan i en ljusring. Den inbäddade sidan startas inte i ett katalogkort —
    en miniatyr ska inte ladda en egen sida och spela en animation. */
 if(fwTemaOf(w)){const bild=document.createElement('img');e.replaceChildren();e.dataset.fwPreview='1';e.dataset.fwTheme='raketer';
  e.style.cssText+=';position:relative;width:100%;height:260px';e.style.setProperty('opacity','1','important');
  bild.src=`assets/tema/${fwTemaOf(w)}/ring-1.webp`;bild.alt='';bild.style.cssText='position:absolute;left:50%;top:46%;width:180px;height:180px;margin:-90px;object-fit:contain';
  e.append(bild);return}
 /* Gåvoraketer: glasstruten i en turkos och rosa ljusring, stilla, av samma skäl som November nedan. */
 if(fwRaketer(w)){const bild=document.createElement('img');e.replaceChildren();e.dataset.fwPreview='1';e.dataset.fwTheme='raketer';
  e.style.cssText+=';position:relative;width:100%;height:260px;background:radial-gradient(circle at 50% 46%,rgba(47,230,224,.5) 0,rgba(255,47,154,.28) 26%,transparent 52%)';e.style.setProperty('opacity','1','important');
  bild.src='assets/gift-fireworks-raketer/0033_Ice_Cream_Cone.png';bild.alt='';bild.style.cssText='position:absolute;left:50%;top:46%;width:96px;height:96px;margin:-48px;object-fit:contain';
  e.append(bild);return}
 if(fwNovember(w)){const bild=document.createElement('img');e.replaceChildren();e.dataset.fwPreview='1';e.dataset.fwTheme='november';
  e.style.cssText+=';position:relative;width:100%;height:260px;background:radial-gradient(circle at 50% 46%,rgba(255,208,107,.55) 0,rgba(167,100,255,.28) 26%,transparent 52%)';e.style.setProperty('opacity','1','important');
  bild.src='assets/gift-fireworks-november/0001_Rose.png';bild.alt='';bild.style.cssText='position:absolute;left:50%;top:46%;width:96px;height:96px;margin:-48px;object-fit:contain';
  e.append(bild);return}
 if(fwCanvas(w)){const palette=FW_THEMES[fwThemeOf(w)];window.VyraSupernova?.preview(e,w,{primary:bk(w,w.fwColor,'highlight',palette.primary),secondary:bk(w,w.fwColor2,'secondaryText',palette.secondary)});return}
 const theme=fwThemeOf(w),palette=FW_THEMES[theme],group=document.createElement('div');
 e.replaceChildren();e.dataset.fwPreview='1';e.style.setProperty('opacity','1','important');e.dataset.fwTheme=theme;
 e.style.cssText+=';position:relative;width:100%;height:260px;--gift:60px;--blast:.65;--fw-primary:'+palette.primary+';--fw-secondary:'+palette.secondary;
 group.className='fw-event';group.dataset.fwTheme=theme;group.style.cssText='position:absolute;inset:0;animation:none';
 buildComboRockets({...w,fwDensity:24},group,10,FW_GIFT,fwSequence(w,10),'assets/images/test-profile.svg');
 const freeze=document.createElement('style');freeze.textContent='[data-fw-preview] .fw-carrier:after{display:none}';
 e.append(freeze,group);
 group.querySelectorAll('*').forEach(n=>n.style.setProperty('animation','none','important'));
 group.querySelectorAll('.fw-personal-rocket').forEach((rocket,i)=>{
  rocket.style.cssText+=';position:absolute;left:50%;top:46%;width:0;height:0;opacity:1';const carrier=rocket.querySelector('.fw-carrier');carrier.style.cssText+=';position:absolute;width:60px;height:60px;margin:-30px';carrier.style.opacity='1';carrier.style.transform='translate(var(--target-x),var(--target-y))';
  rocket.querySelectorAll('.fw-rocket-gift,.fw-rocket-profile').forEach(face=>face.style.cssText+=';position:absolute;inset:0;width:100%;height:100%;box-sizing:border-box;border:2px solid var(--fw-secondary);border-radius:50%;object-fit:contain;overflow:hidden');rocket.querySelector('.fw-rocket-gift').style.cssText+=';opacity:'+(i===1?'0':'1')+';transform:none;display:'+(i===1?'none':'block');
  rocket.querySelector('.fw-rocket-profile').style.cssText+=';opacity:'+(i===1?'1':'0')+';transform:none;display:'+(i===1?'block':'none');
  rocket.querySelector('.fw-flash').style.display='none';rocket.querySelector('.fw-ring').style.display='none';
  rocket.querySelectorAll('.fw-burst i').forEach((spark,j)=>{
   const angle=j*Math.PI*2/12,radius=45+j%3*12;
   spark.style.cssText+=';opacity:.85;translate:'+Math.cos(angle)*radius+'px '+Math.sin(angle)*radius+'px;rotate:'+angle+'rad;scale:1;transform:none';
  });
 });
}
window.fwSpelaPa=fwSpelaPa;
window.VyraFireworks={
  renderPreview:fwRenderPreview,
  // ▶ Testa widget: samma uppspelning som livet, på en nod, utan kö, timrar och ljud (se fwSpelaPa).
  spelaPa:fwSpelaPa,
  /* Tidslinjen i ms för EN widget och EN gåva, med samma tal som ritar (fwSequence) — ▶ Testa widgets
     faser. Entrén är raketens färd till första smällen (duk: 1,4 s / Rörelsehastighet; CSS: nedslaget),
     eller widgetens Entré / utgång om den är längre. Utgången är sista sekunden, när det tonar ut. */
  tiderFor:(w,input)=>{const d=input&&typeof input==='object'?input:{combo:input},s=fwSequence(w,fwStyrkaOf(d,w),fwTempoOf(d)),duration=s.duration*1000;
    const entre=fwCanvas(w)?Math.max(FW_ENTREER[w.fwEnter]?600/fwFart(w):0,1400/(fwFart(w)*fwTempoOf(d))):Math.max(FW_INTRO[fwIntroOf(w)],s.impact*1000);
    const utgang=Math.min(1000,duration/6);
    return{duration,release:s.release*1000,entre,visning:Math.max(0,duration-entre-utgang),utgang,niva:s.level.name}},
  ljudVolym:(w,typ)=>fwLjudBas(w,typ),
  // LJUD-sektionen i panelen, delad av November, Gavoraketer och dukstemana (gift-supernova-panel.js).
  ljudPanel:w=>fwLjudPanel(w),
  ljudBind:(w,klar)=>fwLjudBind(w,klar),
  // Uppskjutning + small for en tandning (se fwSpelaLjud). ▶ Testa widget anvander samma som livet.
  spelaLjud:(w,d,e)=>fwSpelaLjud(w,d,e),
  // November-sidans signal per raket ('launch' / 'burst'), vidareskickad av widget.js i ramen.
  ljudSignal:(ram,typ)=>{try{if(ram&&typeof ram.__fwLjud==='function')ram.__fwLjud(typ)}catch(_){}},
  capacityFor:fwCapacity,
  // Kön väntar: skjut resten av den pågående raketserien fort (gift-fireworks-session.js).
  skynda:fwSkynda,
  pending:()=>fwPending.length,
  // Renderaren och bada koerna anvander exakt samma langsta synliga speltid.
  durationFor:input=>Math.max(0,...state.widgets.filter(w=>w.type==='templateGiftFireworks'&&!w.hidden).map(w=>fwSequence(w,fwStyrkaOf(input,w),fwTempoOf(input)).duration*1000)),
  // ...och samma topp: millisekunder tills nästa i kön får starta (se fwSequence/release).
  releaseFor:input=>Math.max(0,...state.widgets.filter(w=>w.type==='templateGiftFireworks'&&!w.hidden).map(w=>fwSequence(w,fwStyrkaOf(input,w),fwTempoOf(input)).release*1000)),
  // Flest filer bland synliga widgetar; kapaciteten per widget avgörs ändå av capacityFor.
  lanesFor:()=>Math.max(1,...state.widgets.filter(w=>w.type==='templateGiftFireworks'&&!w.hidden).map(fwFiler)),
  // Gåvans värde med samma regel som nivån, så kön kan slå ihop en avsändares gåvor utan att tappa nivå.
  vardeAv:input=>fwTotalOf(input&&typeof input==='object'?input:{combo:input}),
  timers:()=>fwTimers.size,
  slutarVid:()=>Math.max(0,...[...fwTimers.values()].map(t=>t.slutarVid)),
  spelar:e=>fwTimers.has(e),
  /* Timerns id, sa ett test kan bevisa att just DEN rensades — genom att spionera pa clearTimeout,
     inte genom att lita pa en raknare koden sjalv okar. En raknare gar att luras: tar man bort
     clearTimeout men later raknaren sta kvar blir testet gront anda (uppmatt). */
  aktivId:e=>fwTimers.get(e)&&fwTimers.get(e).id
};
/* `gavobild` vinner over panelinstallningen, och det ar hela poangen med widgeten: den ska visa
   vilken gava som skickades. Panelbilden ar RESERV — editorns testknapp har ingen gava alls, och
   ett event utan bild ska inte ge en tom <img src="">. */
function buildComboRockets(w,e,combo=w.fwCombo||1,gavobild,sequence=fwSequence(w,combo),avatarbild){
 const count=combo>=100?7:combo>=10?3:1,theme=fwThemeOf(w);
 const gift=VyraSafe.src(gavobild,VyraSafe.src(w.fwGiftImage,FW_GIFT)),profile=VyraSafe.src(avatarbild);
 const waves=[...sequence.level.points,[0,0,sequence.level.lead]];
 const density=Math.min(40,Math.max(12,Math.round((Number(w.fwDensity)||70)/(count>3?3:2))));
 for(let i=0;i<count;i++){
  let [x,y,delay]=waves[i];if(count===3){x=[-95,95,0][i];y=[-45,-65,15][i]}
  const arrival=delay+sequence.flight,hold=Math.max(.8,Math.min(i===count-1?10:1.8,sequence.duration-arrival-.45));
  const rocket=document.createElement('div');rocket.className='fw-rocket fw-personal-rocket';
  rocket.style.cssText=`--launch-x:${i%2?-95:95}px;--target-x:${x}px;--target-y:${y}px;--arrival:${arrival}s;--delay:${delay}s;--rocket-flight:${sequence.flight}s;--hold:${hold}s;--fw-flight:${arrival}s;--fw-reveal:${Math.max(1.4,sequence.duration-arrival)}s;--a:${i*137.5}deg`;
  const carrier=document.createElement('div');carrier.className='fw-carrier';
  const img=document.createElement('img');img.className='fw-rocket-gift';img.alt='';img.src=gift;img.dataset.fallbackApplied='1';
  img.onerror=()=>{img.onerror=null;img.src=FW_GIFT};
  const face=document.createElement('div');face.className='fw-rocket-profile';
  const fallback=document.createElement('span');fallback.className='fw-rocket-fallback';fallback.setAttribute('aria-hidden','true');
  fallback.hidden=!!profile;
  const avatar=document.createElement('img');avatar.className='fw-rocket-avatar';avatar.alt='';avatar.dataset.fallbackApplied='1';avatar.hidden=!profile;
  avatar.onerror=()=>{avatar.hidden=true;fallback.hidden=false};if(profile)avatar.src=profile;
  face.append(fallback,avatar);carrier.append(img,face);
  const burst=document.createElement('div');burst.className='fw-burst';
  for(let j=0;j<density;j++){const spark=document.createElement('i');spark.style.cssText=`--a:${j*137.5}deg;--d:${55+j%8*11}px;--c:var(${j%3?'--fw-primary':'--fw-secondary'})`;burst.append(spark)}
  const ring=document.createElement('div');ring.className='fw-ring';const flash=document.createElement('div');flash.className='fw-flash';
  rocket.append(burst,ring,flash,carrier);e.append(rocket);
 }
 return count;
}
window.addEventListener('vyra-session-ended',()=>{fwPending.length=0;fwTimers.forEach(t=>clearTimeout(t.id));fwTimers.clear();document.querySelectorAll('.gift-fireworks-fx').forEach(e=>{e.replaceChildren();e.classList.remove('play')});fwSedda.clear()});

/* Tar emot bade ett rent tal och hela eventet. action-runtime skickade i alla tider bara
   combon, och runtime-controls koar triggern med samma argument - men anonymfiltret och
   textmallen behover avsandare och gavonamn, som bara finns i eventet. Bada formerna gar. */
/* Gavans varde. Molnets kontrakt (server/event-bus.js cleanEvent) doper coins till value, och
   live-client.js lappar tillbaka det - men liveEventTriggers skriver samtidigt over value med
   gavans NAMN for gift-payloads, sa value kan vara en strang. Darfor: forsta faltet som ar ett
   riktigt positivt tal vinner, och saknas alla tre ar beloppet OKANT.
   Okant belopp blockerar aldrig. fwMin ar 1 som standard, och ett testevent utan coins hade
   annars slutat tanda nagot alls. Bara ett KANT belopp under gransen stoppas. */
const fwBelopp=d=>[d.diamonds,d.coins,d.value,d.diamondCount].map(Number).find(n=>Number.isFinite(n)&&n>0);
/* STYRKAN RAKNAS PA VARDET, INTE PA ANTALET TRYCK. Uppmatt i sandningen 2026-09-18: fwLevelOf
   las comboCount, sa alla elva tandningar som nadde burst eller show var 1-coins-gavor, medan
   23 gavor varda 26 536 coins - en av dem pa 5000 - alla korde single. Firandet var omvant mot
   vad det kostade.
   Oversattningen sker HAR, till samma 1/10/100-skala som redan finns, i stallet for att de tre
   trosklarna langre ned (fwLevelOf, canvas-duration, raketantal) skrivs om var for sig - tre
   stallen ar tre chanser att missa ett.
   `coins` OCH `value` BAR REDAN HELA COMBONS SUMMA (normalizer.js:159 `coinsEach*repeatCount`,
   samma varning star i stream-stats.js:53). Att gangra dem med combon igen hade KVADRERAT varje
   combo: hundra rosor hade blivit 10 000 och fatt den final som de just ska bli av med. Bara
   `diamondCount`, som ar raapayloadens styckpris, far multipliceras.
   OKANT BELOPP SANKER ALDRIG. Editorns testknapp skickar en ren combo utan coins, och ett event
   dar beloppet inte gick att lasa ska bete sig precis som forr. Bara ett KANT belopp styr. */
const fwTotalOf=d=>{const summa=[d.diamonds,d.coins,d.value].map(Number).find(n=>Number.isFinite(n)&&n>0);
 if(Number.isFinite(summa))return summa;
 const styck=Number(d.diamondCount);
 return Number.isFinite(styck)&&styck>0?styck*fwAntalOf(d):undefined};
/* GRANSEN OCH TRAPPAN AR TVA OLIKA SIFFROR, och det ar hela poangen.
   Forsta forsoket lat fwMin gora bada jobben: tanda och avgora vad som ar stort. David satte
   fingret pa varfor det inte gar — "den ska funka fran 1 coins gift". Mat pa hans eget band
   fran 2026-09-18:
       fwMin=1  (trappa 10/100)    197 tandningar, varav 49 STORA FINALER pa tva timmar
       fwMin=10 (trappa 100/1000)   60 tandningar, varav 13 finaler
   Han vill ha det forsta radens grans och den andra radens trappa. Med en enda siffra gar det
   inte: hojer man den for att gora finalen sallsynt slutar 1-mynts-gavan tanda nagot alls.
   fwMin ar darfor GRANSEN och ingenting annat (fwSlapperIgenom). fwFinal ar vad en STOR FINAL
   kostar, och firandet ligger en tiondel dar — en siffra att stalla in, inte tva, och de kan
   inte hamna i fel ordning.
   RAKNAS PER WIDGET. Flera fyrverkerier med olika instalIningar ar en avsiktlig funktion (se
   kommentaren vid traffar nedan), sa styrkan kan inte raknas en gang for alla — samma gava kan
   vara en final for den ena widgeten och en vanlig tandning for den andra. */
const FW_FINAL=1000;
const fwFinalOf=w=>{const n=Number(w&&w.fwFinal);return Number.isFinite(n)&&n>0?n:FW_FINAL};
const fwStyrkaOf=(input,w)=>{const d=input&&typeof input==='object'?input:{combo:input};
 if(fwInbaddad(w))return fwComboOf(d);
 const varde=fwTotalOf(d);
 if(!Number.isFinite(varde))return fwComboOf(d);
 const final=fwFinalOf(w);
 return varde>=final?100:varde>=final/10?10:1};
function fwSlapperIgenom(w,d){
  /* Editorns testknapp slipper grindarna, men bara de. Utan undantaget blir knappen TYST sa fort
     streamern hojer fwMin: man trycker och ingenting hander, utan forklaring. Kon och
     dubblettsparren galler fortfarande — det ar dem man testar. */
  if(d.__test)return true;
  if(w.fwExcludeAnon&&d.isAnonymous)return false;
  const belopp=fwBelopp(d);
  return belopp===undefined||belopp>=(w.fwMin||1);
}
/* En gava far tanda ETT fyrverkeri, aven om den kommer in tva vagar.
   gift-fireworks-session.js ger widgeten sin riktiga livetrigger, men action-runtime.js:62 anropar
   redan den har funktionen for den som SJALV lagt upp en Action med "firework" i widgetnamnet. Utan
   sparren skulle just de anvandarna — de enda som haft en fungerande gift-trigger hittills — plotsligt
   fa tva fyrverkerier per gava. Triggern ar den enda punkt bada vagarna passerar, sa sparren hor hemma
   har och ingen annanstans.
   Nyckeln ar molnets event-id. Saknas det sparras ingenting: panelens testknapp skickar inget id, och
   ett tryck till maste alltid ge ett nytt fyrverkeri. */
/* TVA LJUD PER FYRVERKERI (David 2026-11-22: "fyrverkerier ska ge tva ljud, en nar den skjuter upp och
   en small"). Tystades 2026-12-02 med de andra widgetarna och ar tillbaka 2026-12-09 (David: "fyrverkeri
   ska gora ljud") - ett undantag fran tystnadsregeln, som Box Game-klockan och Bertil paket. Forr spelades EN fil pa 8,5 s med en hel serie smallar, oberoende av vad som syntes.
   Nu: ett uppskjutningsvissel nar raketen lyfter och EN small nar den slar ut.
     - November: sidan i ramen skickar en signal per raket ('firework-sound' launch/burst i app.js);
       widget.js skickar den vidare hit (VyraFireworks.ljudSignal), sa ljudet foljer varje raket.
     - Duk (2026-12-21, David: "ljudet ska folja med for varje gang den flyger en raket"): motorn
       skickar launch/burst per raket ur sitt eget program (gift-supernova-engine.js mount).
     - CSS: en vissling och en small per raket i kombon (1, 3 eller 7), pa samma tider som
       buildComboRockets ritar dem (fwSkott).
     - Saknas motorns tider faller duken tillbaka till ett vissel direkt och en small vid entren.
   SPARR: en kombo pa x100 skjuter 100 raketer. Samma ljud startas hogst en gang per 180 ms (vissel)
   respektive 120 ms (small), annars blir det ett brus i stallet for fyrverkeri.
   Duckas medan nagon talar (§14). Ett gavoljud hor ihop med sin effekt i TID och far darfor aldrig
   koas bakom en uppslasning - det sanker sig i stallet. Fail-open: saknas vyra-tal.js spelar det pa
   sin basvolym. play() kan nekas (autoplay i editorn utan gest) - det fangas tyst, animationen ar
   det som syns och far aldrig falla for att ljudet nekades. */
const FW_LJUD={upp:'assets/sounds/fyrverkeri/uppskjutning.mp3',small:'assets/sounds/fyrverkeri/small.mp3'},FW_LJUD_GLAPP={upp:180,small:120},fwLjudSenast={upp:0,small:0},fwLjudAv={upp:null,small:null};
/* TVA REGLAGE (David 2026-12-10: "man vill hoja eller sanka ljudet pa bada"): visslingen (fwVolumeUpp) och
   explosionen (fwVolumeSmall) har var sin volym, 0-100. En widget sparad innan dess bar bara fwVolume,
   som da galler for bada tills ett reglage rors. */
const FW_LJUD_FALT={upp:'fwVolumeUpp',small:'fwVolumeSmall'};
function fwVolymOf(w,typ){const v=Number(w?.[FW_LJUD_FALT[typ]]??w?.fwVolume??60);return Number.isFinite(v)?Math.min(100,Math.max(0,v)):60}
const fwLjudBas=(w,typ)=>w&&w.fwSound!==false?fwVolymOf(w,typ)/100:0;
/* Glappet hindrar ett brus av samtidiga ljud: flera gavor pa en gang, eller November-sidans manga
   samtidiga raketer. Det galler INTE mellan en CSS-gavas egna, i forvag planerade raketer (planerad
   + samma ljudlista): de ligger 450 ms isar, men tar effektens start en halv sekund pa en belastad
   streamdator kommer timrarna sent och tatt, och da slukade glappet en raketvissling (2026-12-21). */
function fwLjud(typ,w,lista,planerad){const bas=fwLjudBas(w,typ);if(!(bas>0)||typeof Audio!=='function')return null;
 const nu=Date.now(),egen=planerad&&lista&&fwLjudAv[typ]===lista;if(!egen&&nu-fwLjudSenast[typ]<FW_LJUD_GLAPP[typ])return null;fwLjudSenast[typ]=nu;fwLjudAv[typ]=lista||null;
 try{const a=new Audio(FW_LJUD[typ]);if(!window.VyraTal?.duckaLjud?.(a,bas))a.volume=bas;a.currentTime=0;
  const pr=a.play();if(pr&&pr.catch)pr.catch(()=>{});if(lista)lista.push(a);return a}catch(_){return null}}
/* Bada ljuden for EN tandning pa noden e (.gift-fireworks-fx). Returnerar en stoppfunktion
   (▶ Testa widgets ■ och stadning). */
/* CSS-temanas raketer: samma antal och tider som buildComboRockets, i ms fran start. */
function fwSkott(w,d){const s=fwSequence(w,fwStyrkaOf(d,w),fwTempoOf(d)),combo=fwStyrkaOf(d,w),count=combo>=100?7:combo>=10?3:1;
 const waves=[...s.level.points,[0,0,s.level.lead]],ut=[];
 for(let i=0;i<count;i++){const delay=Number(waves[i]&&waves[i][2])||0;ut.push({upp:delay*1000,small:Math.max(FW_INTRO[fwIntroOf(w)],(delay+s.flight)*1000)})}
 return ut}
/* MINIMERAD APP (David live 2026-12-24: "appen ar pa men de ska funka nar man har minimerat den").
   Raketsidorna och duken skickar sina ljudsignaler nar de RITAR, och ett dolt fonster ritar inte: da blev
   det helt tyst. I appens eget fonster spelas i stallet en vissling och en small pa klockan, bade nar
   fonstret ar dolt och nar en annan sida an Layout ar framme (da finns ingen nod att rita i).
   BARA appen. En bakgrundsflik pa hemsidan eller en dold kalla i OBS ska fortsatta vara tyst, annars
   hors samma gava fran flera stallen. */
const fwIAppen=()=>['127.0.0.1','localhost'].includes(location.hostname)&&/ Electron\//.test(navigator.userAgent)&&!/[?&]overlay(=|&|$)/.test(location.search);
const FW_DOLD_SMALL_MS=1100,fwOppenLayout=()=>!!document.querySelector('.gift-fireworks-fx');
function fwSpelaLjud(w,d,e){const lista=[],timers=[];let stoppad=false;
 const vid=(ms,fn)=>{if(!(ms>0))fn();else timers.push(setTimeout(()=>{if(!stoppad)fn()},ms))};
 const utanBild=fwIAppen()&&(document.hidden||!e);
 const signal=typ=>{const ljud={launch:'upp',burst:'small'}[typ];if(ljud&&!stoppad)fwLjud(ljud,w,lista)};
 /* Gåvoraketer signalerar också per raket sedan livet 2026-12-09 (assets/gift-fireworks-raketer/app.js).
    Saknas ramen av någon anledning faller ljudet tillbaka till en vissling och en smäll. */
 const ram=(fwNovember(w)||fwRaketer(w))&&e&&e.querySelectorAll?[...e.querySelectorAll('iframe')].pop():null;
 /* Bara de tva ljuden: November-sidan skickar aven 'stop' nar den rensas, och det ar ingen small. */
 const duk=fwCanvas(w)&&e&&e.querySelectorAll?[...e.querySelectorAll('.fw-event')].pop():null;
 /* Ramens egna signaler kopplas inte in: de skulle komma forst nar fonstret visas igen, langt efter gavan. */
 if(utanBild&&(ram||!e||fwCanvas(w)||fwNovember(w)||fwRaketer(w))){fwLjud('upp',w,lista);vid(FW_DOLD_SMALL_MS,()=>fwLjud('small',w,lista))}
 else if(ram)ram.__fwLjud=signal;
 else if(fwNovember(w)){}
 else if(duk&&window.VyraSupernova?.harSkott?.(duk))duk.__fwLjud=signal;
 else if(!fwCanvas(w)){let skott=[];try{skott=fwSkott(w,d||{})}catch(_){}
  for(const s of skott){vid(s.upp,()=>fwLjud('upp',w,lista,true));vid(s.small,()=>fwLjud('small',w,lista,true))}}
 else{fwLjud('upp',w,lista);
  let entre=1400;try{entre=window.VyraFireworks.tiderFor(w,d).entre}catch(_){}
  vid(Math.max(0,entre),()=>fwLjud('small',w,lista))}
 return()=>{stoppad=true;timers.forEach(clearTimeout);if(duk)duk.__fwLjud=null;lista.forEach(a=>{try{a.pause()}catch(_){}})}}
const fwSedda=new Map(),FW_SPARR_MS=1500;
function fwRedanTand(d){
  const id=d&&d.id;if(!id)return false;
  const nu=Date.now();
  for(const [k,t] of fwSedda)if(nu-t>FW_SPARR_MS)fwSedda.delete(k);
  const nyckel=String(id);
  if(fwSedda.has(nyckel))return true;
  fwSedda.set(nyckel,nu);return false;
}
function fwTrigger(input,seen=false){const d=(input&&typeof input==='object')?input:{combo:input};
if(!seen&&fwRedanTand(d))return false;
if(!fwCapacity(d)){if(fwPending.length>=200)return false;fwPending.push({...d});return true;}
/* Alla synliga fyrverkerier, inte bara det forsta. Varje widget gor sin EGEN bedomning av
   anonymfiltret och sin egen granss - tva fyrverkerier med olika fwMin ar hela poangen med att
   det numera far finnas flera. */
const traffar=state.widgets.filter(x=>x.type==='templateGiftFireworks'&&!x.hidden&&fwSlapperIgenom(x,d));
if(!traffar.length)return false;
/* Styrkan raknas per widget langre ned, inte har: tva fyrverkerier med olika fwMin har olika
   trappa, och samma gava kan darfor vara final for det ena och en vanlig tandning for det andra. */
/* Ingen omritning alls har langre — se kommentaren vid nagotTandes nedan. */
/* Inga writes till layouten. Forr stod har `traffar.forEach(w=>{w.fwCombo=combo});save();render();`
   — senaste gavans combo hamnade permanent i den sparade layouten, hela canvasen byggdes om per
   gava, och omritningen rev ner den animation som just spelade. Combon ar ett argument nu, aldrig
   ett falt pa widgeten; w.fwCombo tillhor editorns testknapp. Se docs/tech-debt.md punkt 3. */
let nagotTandes=false;
/* Samma per-nod-funktion som ▶ Testa widget (fwSpelaPa ovan), en gång per widget. Bokföringen —
   fwSchedule med fwTimers och köns dränering — är livets och läggs på här, efter varje nod. */
traffar.forEach(w=>{const e=document.querySelector(`[data-id="${w.id}"] .gift-fireworks-fx`);if(!e)return;if(!fwSpelaPa(e,w,d))return;fwSchedule(e);nagotTandes=true});
if(!nagotTandes){const w=fwIAppen()&&!fwOppenLayout()&&traffar.find(x=>x.fwSound!==false);if(w)fwSpelaLjud(w,d,null);return false}
/* Ljudet spelas HAR, efter att bade filtren och widgetuppslaget passerat - ett ljud utan
   synligt fyrverkeri ar varre an inget ljud alls. En gang per omgang, inte en gang per widget:
   tre fyrverkerier ar fortfarande en gava.
   Samma monster som sound-alerts.js: new Audio(sokvag), currentTime 0, play(). play()
   returnerar ett lofte som webblasare AVVISAR nar autoplay ar blockerad, till exempel i
   editorn utan anvandargest. Det fangas tyst: animationen ar det som syns och far aldrig
   falla for att ljudet nekades. */
const ljudW=traffar.find(w=>w.fwSound!==false);
if(ljudW)fwSpelaLjud(ljudW,d,document.querySelector(`[data-id="${ljudW.id}"] .gift-fireworks-fx`));
return true};
window.triggerGiftFireworks=fwTrigger;
document.addEventListener('click',event=>{if(!event.target.closest('[data-burst] [data-fw-theme]'))return;setTimeout(()=>{let w=state.widgets.filter(x=>x.type==='templateGiftFireworks').at(-1);if(!w||fwCanvas(w))return;w.x=120;w.y=380;w.width=360;w.hidden=false;w.fwGiftImage=campaignGiftList()[0]?.file;selected=w.id;save();render()},0)});
/* Har lag en rensning som vid VARJE sidladdning behol bara den sist tillagda fyrverkeri-widgeten,
   raderade resten, tvingade den kvarvarande till x:120 y:380 width:360 och sparade. Tva foljder:
   anvandarens position skrevs over varje omladdning, och en andra fyrverkeri-widget forsvann tyst
   nasta gang sidan laddades. Det gjorde ocksa "olika effekt for olika gavor" omojligt i grunden.
   Kvar ar bara det som faktiskt behovdes: en gavobild at en widget som saknar en. Ingen radering,
   ingen flytt, och inget save() pa en ren laddning - en torrkorning ska inte skriva till state. */
{const utanBild=state.widgets.filter(w=>w.type==='templateGiftFireworks'&&(!w.fwGiftImage||w.fwGiftImage==='assets/gifts/events/0001_Rose.png'));if(utanBild.length){const fil=campaignGiftList()[0]?.file;if(fil){utanBild.forEach(w=>{w.fwGiftImage=fil});save()}}}
const comboBind=bind;bind=function(){comboBind();let w=liveWidget(selected,'templateGiftFireworks'),test=document.querySelector('#testFw');if(!w||!test||document.querySelector('#fwCombo'))return;let label=document.createElement('label');label.className='fw-combo-control';label.innerHTML=`Antal testgåvor<input id="fwCombo" type="number" min="1" max="100" value="${w.fwCombo||1}">`;test.before(label);label.querySelector('input').onchange=e=>{w.fwCombo=Math.max(1,Math.min(100,+e.target.value||1));save()}};

const premiumFwWh=wh;wh=function(w){let html=premiumFwWh(w);if(w.type!=='templateGiftFireworks')return html;return html.replace('class="gift-fireworks-fx"',`class="gift-fireworks-fx fw-motion-${w.fwMotion||'magnetic'} fw-intro-${fwIntroOf(w)} fw-outro-${fwOutroOf(w)}"`).replace(`--gift:${w.fwGiftSize||110}px`,`--gift:${w.fwGiftSize||110}px;--return-strength:${(w.fwReturn||80)/100}`)};
const premiumFwProps=props;props=function(){let html=premiumFwProps(),w=liveWidget(selected);if(!w||w.type!=='templateGiftFireworks')return html;let controls=`<div class="property-group fw-premium-motion"><h4>RÖRELSE</h4><div class="fw-motion-options" role="group" aria-label="Rörelsemönster">${Object.entries(FW_THEMES).map(([key,t])=>`<button type="button" data-fw-theme-choice="${key}" aria-pressed="${fwThemeOf(w)===key}"><span class="fw-motion-icon" aria-hidden="true">✦</span><span><b>${t.label}</b><small>${{royal:'Raketer i vågor med fallande guldregn.',ice:'Korsande kometer och skarpa silverstjärnor.',rose:'Mjuka solfjädrar och regn av roséguld.',comet:'Två spiraler som öppnas i en explosion.'}[key]}</small></span></button>`).join('')}</div><select id="fwMotion" hidden aria-label="Återformning"><option value="magnetic">Magnetic Return</option><option value="spiral">Spiral Recall</option><option value="bloom">Crystal Bloom</option></select><div class="fw-preview"><button type="button" id="testFw">▶ Testa fyrverkeriet</button><small>Styrkan följer gåvans värde, inte antalet tryck — se ”Stor final från” under TRIGGER. Varje raket flippar gåvan till avsändarens profil.</small></div></div><div class="property-group fw-premium-motion"><h4>ANIMATION · FINJUSTERING</h4><label class="range-label">Återdragningsstyrka <b>${w.fwReturn||80}%</b><input id="fwReturn" type="range" min="40" max="100" value="${w.fwReturn||80}"></label><p>Hur nära mitten partiklarna samlas innan gåvan visas.</p></div><div class="property-group"><h4>BILDER</h4><label>Reservbild för gåva<input id="fwGiftImage" value="${VyraSafe.text(w.fwGiftImage||'assets/gifts/events/0001_Rose.png')}"></label><small>Används vid test och när gåvan saknar bild. Vid live visas den skickade gåvan.</small></div>`;return html.replace('<div class="property-group"><h4>POSITION & STORLEK</h4>',controls+'<div class="property-group"><h4>POSITION & STORLEK</h4>')};
const premiumFwBind=bind;bind=function(){premiumFwBind();document.querySelectorAll('[data-fw-theme-choice]').forEach(button=>button.onclick=()=>{const w=liveWidget(selected,'templateGiftFireworks');if(!w)return;w.fwTheme=button.dataset.fwThemeChoice;w.fwMotion=FW_THEMES[w.fwTheme].motion;w.fwColor=FW_THEMES[w.fwTheme].primary;w.fwColor2=FW_THEMES[w.fwTheme].secondary;save();render()});let w=liveWidget(selected,'templateGiftFireworks');if(!w)return;let motion=document.querySelector('#fwMotion'),strength=document.querySelector('#fwReturn'),gift=document.querySelector('#fwGiftImage');if(motion){motion.value=w.fwMotion||'magnetic';motion.onchange=e=>{w.fwMotion=e.target.value;save();render()}}document.querySelectorAll('[data-fw-choice]').forEach(button=>{button.onclick=()=>{if(!motion)return;motion.value=button.dataset.fwChoice;motion.dispatchEvent(new Event('change',{bubbles:true}));const next=document.querySelector('[data-fw-choice="'+button.dataset.fwChoice+'"]');if(next)next.focus()}});if(strength)strength.onchange=e=>{w.fwReturn=+e.target.value;save();render()};if(gift)gift.onchange=e=>{w.fwGiftImage=e.target.value;save();render()}};
/* LJUD I PANELEN: pa/av, och ett reglage var for visslingen och explosionen. En plats for alla fyrverkerier. */
function fwLjudPanel(w){const rad=(id,label,typ)=>{const v=fwVolymOf(w,typ);return `<label class="range-label">${label} <b id="${id}Val">${v}%</b><input id="${id}" type="range" min="0" max="100" value="${v}"></label>`};
 return `<div class="property-group"><h4>LJUD</h4><label><input id="fwSound" type="checkbox" ${w.fwSound===false?'':'checked'}> Aktivera ljud</label>${rad('fwVolumeUpp','Vissling','upp')}${rad('fwVolumeSmall','Explosion','small')}</div>`}
function fwLjudBind(w,klar){const $=id=>document.getElementById(id),ljud=$('fwSound');if(ljud)ljud.onchange=e=>{w.fwSound=e.target.checked;klar()};
 for(const id of Object.values(FW_LJUD_FALT)){const r=$(id);if(!r)continue;
  r.oninput=e=>{const b=$(id+'Val');if(b)b.textContent=e.target.value+'%'};
  r.onchange=e=>{w[id]=Math.min(100,Math.max(0,Number(e.target.value)||0));klar()}}}
/* NOVEMBER-FYRVERKERIETS PANEL. Bara det som faktiskt gör något: den inbäddade sidan har egna fasta färger
   och ritar inget namn, så här finns varken färger, palett, typsnitt, namneffekt eller färgschema-arv.
   Lagret ligger efter filens äldre fyrverkeripaneler och svarar därför före dem; gift-supernova-panel.js
   släpper igenom allt som inte är ett av de sex dukstemana. */
const novemberFwProps=props;props=function(){const w=liveWidget(selected);if(!w||w.type!=='templateGiftFireworks'||!fwNovember(w))return novemberFwProps();
 const stil=fwNovStilOf(w);
 return `<h3>GÅVOFYRVERKERI</h3><div class="template-badge">GÅVOR · TRANSPARENT</div><div hidden><input id="pt" value="${VyraSafe.text(w.title||'Gåvofyrverkeri')}"><input id="pv" value=""></div>
 <div class="property-group"><h4>RÖRELSE</h4><button id="testFw" type="button">▶ Testa fyrverkeriet</button><label>Antal testgåvor<input id="fwCombo" type="number" min="1" max="100" value="${Number(w.fwCombo)||1}"></label><small>En gåva ger ett fyrverkeri. En serie ger en raket per gåva, högst 100.</small></div>
 <div class="property-group"><h4>FYRVERKERI</h4><label>Stil<select id="fwNovStil">${FW_NOV_STILAR.map(([k,l])=>`<option value="${k}" ${stil===k?'selected':''}>${l}</option>`).join('')}</select></label>
  <label>Minsta gåva (coins)<input id="fwMin" type="number" min="1" value="${Number(w.fwMin)||1}"></label>
  <label><input id="fwExcludeAnon" type="checkbox" ${w.fwExcludeAnon?'checked':''}> Exkludera anonyma tittare</label></div>
 ${fwLjudPanel(w)}
 <div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x)||0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y)||0}"></label><label>Bredd<input id="propWidth" type="number" value="${Number(w.width)||360}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer)||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const novemberFwBind=bind;bind=function(){novemberFwBind();const w=liveWidget(selected);if(!w||w.type!=='templateGiftFireworks'||!fwNovember(w))return;
 const $=id=>document.getElementById(id),klar=()=>{save();render()};
 const stil=$('fwNovStil');if(stil)stil.onchange=e=>{w.fwNovStil=FW_NOV_STILAR.some(([k])=>k===e.target.value)?e.target.value:'classic';klar()};
 const min=$('fwMin');if(min)min.onchange=e=>{w.fwMin=Math.max(1,Math.round(Number(e.target.value)||1));klar()};
 const anon=$('fwExcludeAnon');if(anon)anon.onchange=e=>{w.fwExcludeAnon=e.target.checked;klar()};
 fwLjudBind(w,klar);
 const combo=$('fwCombo');if(combo)combo.onchange=e=>{w.fwCombo=Math.min(100,Math.max(1,Number(e.target.value)||1));save()}};
/* GÅVORAKETERNAS PANEL. Samma skäl som November ovan: sidan har egna färger, så bara det som gör något.
   Lagret ligger efter Novembers och svarar därför före det. */
const raketerFwProps=props;props=function(){const w=liveWidget(selected);if(!w||w.type!=='templateGiftFireworks'||!fwRaketer(w))return raketerFwProps();
 return `<h3>GÅVOFYRVERKERI</h3><div class="template-badge">GÅVOR · TRANSPARENT</div><div hidden><input id="pt" value="${VyraSafe.text(w.title||'Gåvofyrverkeri')}"><input id="pv" value=""></div>
 <div class="property-group"><h4>RÖRELSE</h4><button id="testFw" type="button">▶ Testa fyrverkeriet</button><label>Antal testgåvor<input id="fwCombo" type="number" min="1" max="100" value="${Number(w.fwCombo)||1}"></label><small>En gåva ger en raket. En serie ger en raket per gåva, högst 100. Efter smällen visas avsändarens profilbild och namn.</small></div>
 <div class="property-group"><h4>FYRVERKERI</h4><label>Minsta gåva (coins)<input id="fwMin" type="number" min="1" value="${Number(w.fwMin)||1}"></label>
  <label><input id="fwExcludeAnon" type="checkbox" ${w.fwExcludeAnon?'checked':''}> Exkludera anonyma tittare</label></div>
 ${fwLjudPanel(w)}
 <div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x)||0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y)||0}"></label><label>Bredd<input id="propWidth" type="number" value="${Number(w.width)||360}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer)||1}"></label></div></div><button class="delete" id="del">Ta bort</button>`};
const raketerFwBind=bind;bind=function(){raketerFwBind();const w=liveWidget(selected);if(!w||w.type!=='templateGiftFireworks'||!fwRaketer(w))return;
 const $=id=>document.getElementById(id),klar=()=>{save();render()};
 const min=$('fwMin');if(min)min.onchange=e=>{w.fwMin=Math.max(1,Math.round(Number(e.target.value)||1));klar()};
 const anon=$('fwExcludeAnon');if(anon)anon.onchange=e=>{w.fwExcludeAnon=e.target.checked;klar()};
 fwLjudBind(w,klar);
 const combo=$('fwCombo');if(combo)combo.onchange=e=>{w.fwCombo=Math.min(100,Math.max(1,Number(e.target.value)||1));save()}};
const followerSpotlightEditBind=bind;bind=function(){followerSpotlightEditBind();let w=liveWidget(selected,'templateFollowerAlert'),panel=document.querySelector('.properties');if(!w||!panel)return;let position=[...panel.querySelectorAll('.property-group')].find(g=>g.querySelector('h4')?.textContent.includes('POSITION'));if(position&&!document.querySelector('#followScale')){let size=document.createElement('div');size.className='property-group follower-size-editor';size.innerHTML=`<h4>SKALA</h4><label class="range-label">Hela widgeten <b>${Math.round((w.widgetScale||1)*100)}%</b><input id="followScale" type="range" min="0.35" max="2.5" step="0.05" value="${w.widgetScale||1}"></label>`;position.before(size);/* Skalan ar likformig och haller MITTEN stilla, samma vag som Storlek-reglaget (VyraTransform):
   zoom multiplicerar left/top, sa en ren box.style.zoom flyttade widgeten (0.36 -> mitten 87 px
   at vanster och 155 px uppat, verifieringen 2026-10-18). */let skalAnkare=null;const skalIn=size.querySelector('input');skalIn.oninput=e=>{let v=+e.target.value,T=window.VyraTransform,box=document.querySelector(`.editor-shell .canvas [data-id="${w.id}"]`)||document.querySelector(`[data-id="${w.id}"]`);size.querySelector('b').textContent=Math.round(v*100)+'%';if(box&&T&&T.ankareLada){if(!skalAnkare)skalAnkare=T.ankareLada(box,'mitt',true);T.tystna(box);T.satSkala(w,box,v);T.hallLada(w,box,skalAnkare,'mitt',true)}else{w.widgetScale=v;if(box)box.style.zoom=v}};skalIn.onchange=e=>{skalIn.oninput(e);let a=skalAnkare,T=window.VyraTransform;skalAnkare=null;vyraRenderKeepingPanel();let box=document.querySelector(`.editor-shell .canvas [data-id="${w.id}"]`);if(box&&a&&T&&T.hallLada)T.hallLada(w,box,a,'mitt',true);save()}}/* Live-vagen, inte render() — se kommentaren i custom-widgets.js. x/y/width behaller sina
      billigare stilputtar (de ror inte ens canvasnoden); resten gar via vyraLivePatch. */
      let bindField=(id,key,num=false)=>{let e=document.querySelector(id);if(!e)return;const las=event=>num?+event.target.value:event.target.value;e.oninput=event=>{let v=las(event),box=document.querySelector(`[data-id="${w.id}"]`);if(box&&key==='width'){w[key]=v;box.style.width=w.width+'px'}else if(box&&key==='x'){w[key]=v;box.style.left=w.x+'px'}else if(box&&key==='y'){w[key]=v;box.style.top=w.y+'px'}else vyraLivePatch(w,e,key,v)};e.onchange=event=>{w[key]=las(event);save();vyraRenderKeepingPanel()}};bindField('#followLabel','followLabel');bindField('#followName','followName');bindField('#followMessage','followMessage');bindField('#followProfile','profileImage');bindField('#propX','x',true);bindField('#propY','y',true);bindField('#propWidth','width',true);bindField('#propLayer','layer',true);let box=document.querySelector(`[data-id="${w.id}"]`);if(box){box.querySelectorAll('img').forEach(img=>img.draggable=false);box.onpointerdown=e=>{if(e.target.closest('.resize-handle,.vyra-handle'))return;e.preventDefault();e.stopPropagation();let sx=e.clientX,sy=e.clientY,l=w.x||0,t=w.y||0;box.classList.add('is-dragging');box.setPointerCapture(e.pointerId);box.onpointermove=ev=>{let nx=Math.round(l+ev.clientX-sx),ny=Math.round(t+ev.clientY-sy);w.x=nx;w.y=ny;box.style.left=nx+'px';box.style.top=ny+'px';let ix=document.querySelector('#propX'),iy=document.querySelector('#propY');if(ix)ix.value=nx;if(iy)iy.value=ny};box.onpointerup=ev=>{box.releasePointerCapture?.(ev.pointerId);box.onpointermove=null;box.onpointerup=null;box.classList.remove('is-dragging');save()}}}};
let followerDragState=null;document.addEventListener('pointerdown',e=>{let box=e.target.closest?.('.follower-spotlight');if(!box||e.target.closest('.resize-handle,.vyra-handle'))return;let w=state.widgets.find(x=>x.id===box.dataset.id);if(!w)return;e.preventDefault();followerDragState={box,w,sx:e.clientX,sy:e.clientY,x:w.x||0,y:w.y||0};box.classList.add('is-dragging');box.setPointerCapture?.(e.pointerId)},true);document.addEventListener('pointermove',e=>{let d=followerDragState;if(!d)return;e.preventDefault();d.w.x=Math.round(d.x+e.clientX-d.sx);d.w.y=Math.round(d.y+e.clientY-d.sy);d.box.style.left=d.w.x+'px';d.box.style.top=d.w.y+'px';let ix=document.querySelector('#propX'),iy=document.querySelector('#propY');if(ix)ix.value=d.w.x;if(iy)iy.value=d.w.y},true);document.addEventListener('pointerup',()=>{if(!followerDragState)return;followerDragState.box.classList.remove('is-dragging');save();followerDragState=null},true);
render();
})();
