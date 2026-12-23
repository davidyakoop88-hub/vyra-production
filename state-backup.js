(function(root){
  'use strict';
  // Backup is a Studio feature. The overlay authenticates with ?access=<token> and has no session
  // cookie, so every /api/state call it makes is a guaranteed 401 — and the 3s loop below retried
  // forever: two failed POSTs per tick, for the whole broadcast, on the machine that is streaming.
  // An overlay also has no layout of its own to protect, and must never write one back. So nothing
  // in this file may start in overlay mode: no fetch, no timer, no restore.
  const VYRA_PARAMS=new URLSearchParams(location.search);
  if(VYRA_PARAMS.has('overlay')||VYRA_PARAMS.has('access'))return;
  // VAR /api/state* FINNS. Rutterna finns bara i Desktop-processens lokala server
  // (electron-app/local-server.js), aldrig i molnet. Electron laddar Studion fran
  // http://127.0.0.1:<port>/studio.html?desktop=1 - samma vardnamnsregel som live-client.js,
  // obs-client.js och action-master.js anvander. VyraAuth.isLocalSession() duger INTE har: den
  // lokala servern vidarebefordrar /api/auth/config till molnet, sa Desktop svarar authRequired
  // och isLocalSession() ar false just dar backupen fungerar. I webben (vyralive.app) gav varje
  // anrop 404/401, och loopen nedan skickade dem tyst var tredje sekund.
  const DESKTOP=['127.0.0.1','localhost'].includes(location.hostname);
  const STATE_KEY='vyra-state', EXTRA_KEYS=['vyra-extras','vyra-action-event-v2','vyra-favorite-widgets','vyra-overlay-resolution','vyra-scene-settings-v1'], AUTO_VERSION_MS=5*60*1000;
  let lastSynced=localStorage.getItem(STATE_KEY),lastVersioned=lastSynced,lastVersionAt=0,busy=false;
  function parse(raw,fallback={}){try{return JSON.parse(raw)}catch{return fallback}}
  function sanitizeWidget(w){if(!w||typeof w!=='object'||!w.id)return null;return {...w,title:w.title||w.type||'Widget'}}
  function primary(){const value=parse(localStorage.getItem(STATE_KEY),'');return value&&Array.isArray(value.widgets)?value:null}
  function packageState(){const value=primary();if(!value)return null;const storage={};EXTRA_KEYS.forEach(k=>{const v=localStorage.getItem(k);if(v!=null)storage[k]=v});return {...value,__vyraBackup:{schema:1,createdAt:Date.now(),storage}}}
  function validate(data){return !!(data&&typeof data==='object'&&Array.isArray(data.widgets)&&data.widgets.every(w=>w&&typeof w==='object'&&w.id))}
  // Restore ar en ny projektion under den identitet som redan ar committad - moln eller lokal.
  // Den uppfinner aldrig en egen agare, och skriver aldrig nycklarna sjalv.
  async function apply(data){if(!validate(data))throw new Error('Backupen innehaller ingen giltig VYRA-layout');/* KRYMPVAKTEN. En aterstallning kan lagligen ha FARRE widgets an det som ligger online — det ar hela poangen med att ga tillbaka till en aldre kopia. Utan flaggan svarar servern 409 och anvandaren ser en synkkonflikt i stallet for sin backup. Samma avsiktsregel som raderingsknappen: den som ber om det far det. */root.__vyraUserRemovedWidget=true;const clean={...data,widgets:data.widgets.map(sanitizeWidget).filter(Boolean)};const meta=clean.__vyraBackup;delete clean.__vyraBackup;const extras={};Object.entries(meta?.storage||{}).forEach(([k,v])=>{if(EXTRA_KEYS.includes(k)&&typeof v==='string')extras[k]=v});const out=await root.VyraSessionState.projectRestore({state:clean,extras});if(!out.ok)throw new Error('Backupen kunde inte aterstallas i den har sessionen');root.render?.();return clean.widgets.length}
  // 401/404 = funktionen finns inte i den har miljon; ett nat-fel (fetch kastar) = Desktop-servern svarar inte.
  const UNAVAILABLE='Versionshistorik finns bara i VYRA Desktop.',OFFLINE='VYRA Desktop-servern svarar inte. Starta om VYRA Desktop och försök igen.';
  function httpError(r,fallback){return Object.assign(new Error(r.status===401||r.status===404?UNAVAILABLE:fallback),{status:r.status})}
  async function req(path,opts){try{return await fetch(path,opts)}catch{throw Object.assign(new Error(OFFLINE),{offline:true})}}
  async function post(path,data){const r=await req(path,{method:'POST',headers:{'Content-Type':'application/json'},body:typeof data==='string'?data:JSON.stringify(data)});if(!r.ok){const body=await r.json().catch(()=>null);throw httpError(r,body?.error||'Serverfel '+r.status)}return r.json()}
  async function syncLatest(){const data=packageState();if(!data)return;await post('/api/state',data)}
  async function createVersion(reason='Manuell'){if(busy)return;const data=packageState();if(!data)throw new Error('Ingen giltig layout att säkerhetskopiera');busy=true;try{const result=await post('/api/state/version',data);lastVersioned=localStorage.getItem(STATE_KEY);lastVersionAt=Date.now();root.toast?.(`${reason} backup skapad`);return result}finally{busy=false}}
  async function versions(){const r=await req('/api/state/versions',{cache:'no-store'});if(!r.ok)throw httpError(r,'Kunde inte läsa versioner (serverfel '+r.status+')');return (await r.json()).versions||[]}
  async function restore(id){await createVersion('Säkerhets');const r=await req('/api/state/version?id='+encodeURIComponent(id),{cache:'no-store'});if(!r.ok)throw httpError(r,'Versionen kunde inte läsas');const count=await apply(await r.json());root.toast?.(`${count} widgets återställdes`)}
  // ALLT I EN FIL (2026-12-23). Filen bar layouten och automatiken, men kundens egna ljud, bilder, videor och
  // typsnitt ligger i IndexedDB och följde inte med: på en ny dator var de tysta eller tomma. Nu följer varje
  // fil som layouten, ljudalerterna eller automatiken pekar på med i samma JSON (__vyraBackup.media).
  // Versionshistoriken i Desktop bär dem inte: den läses in på samma dator, där filerna redan finns.
  const FIL_MAX=80*1024*1024; // samma tak som action-backup.js: större JSON fryser fliken
  const LAGER={media:{db:'vyra-action-media',store:'files'},font:{db:'vyra-widget-fonts',store:'fonts'}};
  const FIL_ID=/^(media|font)-[\w-]{1,80}$/;
  // Sådant som bara finns på den här datorn. Fylls i där det saknas och skriver aldrig över: en gammal fil
  // får inte backa tittarnas poäng.
  const LOKALA_KEYS=['vyra-widget-presets-v1','vyra-points-v1','vyra-sound-alert-library-v1'];
  const filer={
    oppna(l){return new Promise((ok,no)=>{const q=indexedDB.open(l.db,1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(l.store))q.result.createObjectStore(l.store)};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})},
    async las(id){if(typeof indexedDB==='undefined')return null;const l=LAGER[id.split('-')[0]],db=await this.oppna(l);try{return await new Promise((ok,no)=>{const q=db.transaction(l.store).objectStore(l.store).get(id);q.onsuccess=()=>ok(q.result||null);q.onerror=()=>no(q.error)})}finally{db.close()}},
    async skriv(id,blob){const l=LAGER[id.split('-')[0]],db=await this.oppna(l);try{await new Promise((ok,no)=>{const tx=db.transaction(l.store,'readwrite');tx.objectStore(l.store).put(blob,id);tx.oncomplete=ok;tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error)})}finally{db.close()}}
  };
  const tillBase64=async blob=>{const b=new Uint8Array(await blob.arrayBuffer());let t='';for(let i=0;i<b.length;i+=0x8000)t+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(t)};
  const franBase64=(d,type)=>{const t=atob(d),b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i);return new Blob([b],{type:type||''})};
  // Varje sträng i datan som är ett fil-id, oavsett vilket fält den står i. Sidonycklarna är JSON i en sträng.
  function filIdn(v,ut=new Set()){if(typeof v==='string'){if(FIL_ID.test(v))ut.add(v);else if(/^[\[{]/.test(v)){const p=parse(v,null);if(p)filIdn(p,ut)}}else if(v&&typeof v==='object')Object.values(v).forEach(x=>filIdn(x,ut));return ut}
  const antalFiler=n=>n===1?'1 egen fil':n+' egna filer';
  async function packageAll(){const data=packageState();if(!data)return null;const b=data.__vyraBackup;b.local={};LOKALA_KEYS.forEach(k=>{const v=localStorage.getItem(k);if(v!=null)b.local[k]=v});b.media={};b.mediaMissing=0;b.mediaTooBig=0;let storlek=0;for(const id of filIdn(data)){let blob=null;try{blob=await root.VyraBackup.files.las(id)}catch(e){console.warn('[VYRA] filen kunde inte läsas',id,e)}if(!blob){b.mediaMissing++;continue}if(storlek+blob.size>FIL_MAX){b.mediaTooBig++;continue}storlek+=blob.size;b.media[id]={name:blob.name||'',type:blob.type||'',data:await tillBase64(blob)}}return data}
  // Filerna skrivs FÖRE layouten: en widget som ritas innan filen finns visar en tom ruta. En fil som redan
  // finns rörs inte.
  async function restoreFiles(meta){let skrivna=0,fel=0;for(const [id,m] of Object.entries(meta?.media||{})){if(!FIL_ID.test(id)||typeof m?.data!=='string')continue;try{if(await root.VyraBackup.files.las(id))continue;await root.VyraBackup.files.skriv(id,franBase64(m.data,m.type));skrivna++}catch(e){fel++;console.warn('[VYRA] filen kunde inte sparas',id,e)}}return{skrivna,fel}}
  function restoreLocal(meta){LOKALA_KEYS.forEach(k=>{const v=meta?.local?.[k];if(typeof v==='string'&&localStorage.getItem(k)==null)try{localStorage.setItem(k,v)}catch{}})}
  async function download(){const data=await packageAll();if(!data){root.toast?.('Det finns ingen layout att spara än');return}const blob=new Blob([JSON.stringify(data)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='VYRA-layout-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);const n=Object.keys(data.__vyraBackup.media).length,stora=data.__vyraBackup.mediaTooBig;root.toast?.(`Sparat: ${data.widgets.length} widgets`+(n?` och ${antalFiler(n)}`:'')+(stora?`. ${stora} filer var för stora och följde inte med`:''))}
  function importFile(file){const reader=new FileReader();reader.onload=async()=>{try{const data=JSON.parse(reader.result);/* Filer fran den aldre raden "Flytta studion mellan datorer" (vyra-state-sync.js, format "vyra-state") gar fortfarande att lasa in har: raden ar borttagen, importen bor kvar dar och far filen. */if(root.VyraStateSync?.isSnapshot(data)){document.querySelector('.vb-modal')?.remove();root.VyraStateSync.importFromFile(file);return}if(!validate(data))throw new Error('Ogiltig VYRA-fil');if(DESKTOP&&primary())await createVersion('Före import');const meta=data.__vyraBackup,f=await restoreFiles(meta);/* En bild som saknades vid förra ritningen är minnesmärkt som tom (custom-widgets.js) och hade annars förblivit tom till omladdning. */if(typeof cwUrlCache==='object')Object.keys(cwUrlCache).forEach(k=>{if(!cwUrlCache[k])delete cwUrlCache[k]});const count=await apply(data);restoreLocal(meta);if(DESKTOP)await syncLatest();root.toast?.(`${count} widgets importerades`+(f.skrivna?` och ${antalFiler(f.skrivna)}`:'')+(f.fel?`. ${f.fel} filer kunde inte sparas`:''));document.querySelector('.vb-modal')?.remove()}catch(e){root.toast?.(e.message)}};reader.readAsText(file)}
  function date(v){return new Date(v).toLocaleString('sv-SE',{dateStyle:'short',timeStyle:'short'})}
  async function openManager(){document.querySelector('.vb-modal')?.remove();const modal=document.createElement('div');modal.className='vb-modal';modal.innerHTML='<section><header><div><small>BACKUP & ÅTERSTÄLLNING</small><h2>Versionshistorik</h2></div><button data-vb-close>×</button></header><div class="vb-actions"><button id="vbCreate" class="primary">Skapa version nu</button><button id="vbExport">Exportera JSON</button><label>Importera JSON<input id="vbImport" type="file" accept="application/json,.json"></label></div><div id="vbVersions" class="vb-versions"><p>Laddar versioner…</p></div><footer>Automatisk backup körs efter ändringar och högst var femte minut. De 20 senaste versionerna sparas. Exportera tar även med dina egna ljud, bilder, videor och typsnitt.</footer></section>';document.body.append(modal);modal.querySelector('[data-vb-close]').onclick=()=>modal.remove();modal.onclick=e=>{if(e.target===modal)modal.remove()};modal.querySelector('#vbCreate').onclick=async()=>{try{await createVersion();await drawVersions(modal)}catch(e){root.toast?.(e.message)}};modal.querySelector('#vbExport').onclick=download;modal.querySelector('#vbImport').onchange=e=>e.target.files[0]&&importFile(e.target.files[0]);await drawVersions(modal)}
  async function drawVersions(modal){const host=modal.querySelector('#vbVersions');try{const list=await versions();host.innerHTML=list.length?list.map((v,i)=>`<article><span><b>${i===0?'Senaste version':'Tidigare version'}</b><small>${date(v.createdAt)} · ${Math.ceil(v.size/1024)} KB</small></span><button data-vb-restore="${v.id}">Återställ</button></article>`).join(''):'<p>Ingen versionshistorik ännu.</p>';host.querySelectorAll('[data-vb-restore]').forEach(b=>b.onclick=async()=>{if(!confirm('Återställa denna version? Nuvarande layout säkerhetskopieras först.'))return;try{await restore(b.dataset.vbRestore);modal.remove()}catch(e){root.toast?.(e.message)}})}catch(e){host.innerHTML='<p></p>';host.firstChild.textContent=e&&e.message||OFFLINE}}
  // I webben visas sanningen i stallet for en knapp som bara kan svara fel: versionerna bor i
  // Desktop. Export/import till JSON-fil ar rent lokala (download/apply) och far finnas kvar.
  // Det ar ENDA export/import-raden i Installningar sedan 2026-12-03 (vyra-state-sync.js ritar ingen
  // egen langre; dess aldre filformat lases in via importFile ovan).
  // VAKTEN LETAR EFTER BACKUPRADENS EGEN MARKÖR, inte efter klassen. Abonnemangsrutan i studio.js har
  // samma klass (.vb-settings, avsiktligt: samma form) och ligger i kortet före oss. Med vakten
  // `.vb-settings` hoppade funktionen alltid över sig själv, så Exportera/Importera JSON (webben) och
  // Hantera backup (Desktop) ritades aldrig. Proven använde en testsida UTAN abonnemangsrutan och såg det inte.
  function injectSettings(){if(typeof view==='undefined'||view!=='settings')return;const card=document.querySelector('#view .settings-page');if(!card||card.querySelector('.vb-settings[data-sektion="backup"]'))return;const box=document.createElement('div');box.className='vb-settings';box.dataset.sektion='backup';if(DESKTOP){box.innerHTML='<span><b>Backup och versionshistorik</b><small>Automatiskt skydd för layout, widgets och automationer.</small></span><button id="openBackupManager">Hantera backup</button>';card.append(box);box.querySelector('button').onclick=openManager;return}box.innerHTML='<span><b>Exportera och importera studion</b><small>Allt i en fil: layouten, Action &amp; Event och dina egna ljud, bilder, videor och typsnitt. Läs in filen på en annan dator, eller spara den som egen kopia. Automatisk versionshistorik finns i VYRA Desktop.</small></span><div class="vb-actions"><button id="vbExport">Exportera fil</button><label>Importera fil<input id="vbImport" type="file" accept="application/json,.json"></label></div>';card.append(box);box.querySelector('#vbExport').onclick=download;box.querySelector('#vbImport').onchange=e=>e.target.files[0]&&importFile(e.target.files[0])}
  document.addEventListener('click',e=>{if(e.target.closest?.('[data-view="settings"]'))setTimeout(injectSettings,80)});
  // lastVersionAt used to advance only on SUCCESS, so a backend that was down left the five-minute
  // gate permanently open: every tick with a changed layout fired another version POST. Stamping
  // the attempt instead means a failing backend costs one try per five minutes, not one per three
  // seconds, while a healthy one behaves exactly as before.
  if(DESKTOP){setInterval(async()=>{const current=localStorage.getItem(STATE_KEY);if(!current||current===lastSynced)return;lastSynced=current;try{await syncLatest()}catch{}if(current!==lastVersioned&&Date.now()-lastVersionAt>=AUTO_VERSION_MS){lastVersionAt=Date.now();try{await createVersion('Automatisk')}catch{}}},3000);
  if(!primary())fetch('/api/state').then(r=>r.ok?r.json():null).then(async data=>{if(validate(data)){const count=await apply(data);console.log('[VYRA] Återställde '+count+' widgets från backup.')}}).catch(()=>{});else syncLatest().catch(()=>{})}
  root.VyraBackup={desktop:DESKTOP,files:filer,packageAll,restoreFiles,createVersion,versions,restore,download,importFile,openManager,injectSettings,validate,packageState};
})(typeof window!=='undefined'?window:globalThis);
