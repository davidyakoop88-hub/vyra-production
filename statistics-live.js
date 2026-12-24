(function(root){
  'use strict';
  // SIDANS MALL BYGGS UT HÄR, INTE I studio.js (2026-11-01). studio.js är minifierad handkod som aldrig
  // ändras direkt; analytics() är en global funktion där, och studio.js anropar den vid namn — så en
  // omslagen version här ritas av samma render(). Varje tillägg söker sin egen förankring i grundmallen:
  // saknas den (grundmallen har ändrats) uteblir bara det tillägget, och koden nedan tål att noden saknas.
  const INSIKTER='<div class="statistics-insights"><article class="card"><small>SNITT PER AKTIV DAG</small><strong data-stats-average>–</strong><p>Diamanter · <span data-stats-period-label>30 dagar</span></p><small data-stats-day-count>Inväntar data</small></article><article class="card"><small>GIVARKONCENTRATION · LIVSTID</small><div class="statistics-mini-controls"><button type="button" data-stats-top="5" aria-pressed="true">Topp 5</button><button type="button" data-stats-top="10" aria-pressed="false">10</button><button type="button" data-stats-top="25" aria-pressed="false">25</button></div><strong data-stats-concentration>–</strong><meter data-stats-share min="0" max="100" value="0" aria-label="Toppgivarnas andel av livstidsdiamanter" hidden></meter><p data-stats-concentration-note>Inväntar livstidsunderlag</p></article></div>'
    +'<article class="card statistics-weekdays-card"><div class="statistics-card-head"><div><small>NÄR DIN PUBLIK GER</small><h3>Diamanter per veckodag</h3></div><span data-stats-period-label>30 dagar</span></div><p>Genomsnitt per dag med registrerad aktivitet. Dagar utan aktivitet ingår inte.</p><ul class="statistics-weekdays" data-stats-weekdays></ul><p data-stats-weekday-note></p></article>'
    +'<div class="statistics-analysis-grid"><article class="card statistics-weekdays-card"><div class="statistics-card-head"><div><small>TID FÖR DIAMANTER</small><h3>Diamanter per tidsintervall</h3></div><span>All tid · UTC</span></div><div class="statistics-mini-controls"><button type="button" data-stats-hours-step="2" aria-pressed="false">2 h</button><button type="button" data-stats-hours-step="3" aria-pressed="true">3 h</button><button type="button" data-stats-hours-step="4" aria-pressed="false">4 h</button></div><ul class="statistics-weekdays statistics-hours" data-stats-hours></ul><p>Historiska totalsummor i UTC. De visar när diamanter registrerats, inte vilken tid som säkert ger bäst resultat.</p></article>'
    +'<article class="card statistics-weekdays-card"><div class="statistics-card-head"><div><small>DIN SUPPORTERBAS</small><h3>Givargrupper</h3></div><span>All tid</span></div><ul class="statistics-tiers" data-stats-tiers></ul><p>Storgivare: minst 10 000 diamanter. Frekventa: minst 10 gåvor. Övriga gåvogivare: sporadiska. Varje person ingår i en grupp.</p></article></div>';
  // SPARA SOM FIL: samma siffror som sidan redan visar, för den som vill räkna vidare eller spara dem själv.
  const SPARA='<article class="card statistics-spara"><div><h3>Spara som fil</h3><p>Öppnas i Excel eller Google Kalkylark. Livedagarna följer perioden du valt.</p></div><div class="statistics-spara-knappar"><button type="button" data-stats-spara="dagar" disabled>Livedagar</button><button type="button" data-stats-spara="supportrar" disabled>Supportrar</button></div></article>';
  // Semikolon och BOM: svenska Excel öppnar filen i kolumner med rätt å, ä och ö. Tittare väljer sina namn
  // själva, så ett namn som börjar som en formel (= + - @) får ett ' först och körs aldrig av Excel.
  function csv(rader){const cell=v=>{if(typeof v==='number')return String(v);let s=String(v??'').replace(/[\u0000-\u001f]+/g,' ');if(/^\s*[=+\-@]/.test(s))s="'"+s;return /[";]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};return '\ufeff'+rader.map(rad=>rad.map(cell).join(';')).join('\r\n')+'\r\n'}
  const heltal=value=>Number(value)||0;
  function fil(vad,data){
    if(vad==='dagar')return csv([['Dag','Gåvor','Diamanter','Likes'],...(data?.dagar||[]).map(d=>[d.dag,heltal(d.gifts),heltal(d.diamonds),heltal(d.likes)])]);
    return csv([['Plats','Namn','Gåvor','Diamanter','Likes','Bästa gåva','Först sedd','Senast sedd'],...(data?.toppGivare||[]).map((g,i)=>[i+1,g.namn,heltal(g.gifts),heltal(g.diamonds),heltal(g.likes),g.bastaGava?.namn||'',String(g.forstSedd||'').slice(0,10),String(g.senastSedd||'').slice(0,10)])]);
  }
  function spara(vad){
    if(!lastData)return;
    const namn=vad==='dagar'?`VYRA-livedagar-${period==='all'?'all-tid':period}`:'VYRA-supportrar';
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([fil(vad,lastData)],{type:'text/csv;charset=utf-8'}));
    a.download=`${namn}-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function sparaLage(data){mounted?.querySelectorAll('[data-stats-spara]').forEach(knapp=>{const rader=data?.[knapp.dataset.statsSpara==='dagar'?'dagar':'toppGivare'];knapp.disabled=!!data?.fel||!rader?.length})}
  function utokaMall(html){
    if(typeof html!=='string'||!html.includes('data-statistics-page'))return html;
    return html
      .replace('<p>Riktiga siffror från dina sändningar med VYRA Desktop.</p>','<p>Förstå din publik, dina bästa tider och vilka som stöttar din LIVE.</p>')
      .replace(/<button( class="active")? data-stats-period=/g,(_,aktiv)=>`<button type="button"${aktiv||''} aria-pressed="${aktiv?'true':'false'}" data-stats-period=`)
      // Insikterna läggs EFTER diagrammet och topplistan, inte före: överst blev sidan sex låga rader
      // med mellanrum, och det kända diagrammet hamnade under vecket (tomt läge täckte 72 %,
      // tests/browser/tomma-tillstand kräver 80 %). Grundmallen slutar med statistics-grid + sidans </div>.
      .replace(/<\/div>\s*$/,INSIKTER+SPARA+'</div>')
      .replace('<h3>Aktivitet per livedag</h3></div><span>Diamanter</span>','<h3>Aktivitet per livedag</h3></div><span data-stats-period-label>30 dagar</span>')
      .replace('<h3>Toppsupportrar</h3>','<h3>Toppsupportrar · livstid</h3>');
  }
  if(typeof root.analytics==='function'&&!root.analytics.vyraStatistik){
    const grund=root.analytics;
    root.analytics=function(){return utokaMall(grund.apply(this,arguments))};
    root.analytics.vyraStatistik=true;
    // Startar studion direkt på Statistik har sidan redan ritats med grundmallen innan den här filen
    // laddades. Då ritas den om en gång, så att de nya korten finns från början.
    const tidig=root.document?.querySelector?.('[data-statistics-page]');
    if(tidig&&!tidig.querySelector('.statistics-insights')&&typeof root.render==='function'){try{root.render()}catch(e){}}
  }
  const PERIODS=new Set(['7d','30d','90d','all']);
  let mounted=null,period='30d',generation=0,retryTimer=0,lastData=null,hourStep=3,topCount=5;
  const number=value=>(Number(value)||0).toLocaleString('sv-SE');
  const text=(node,value)=>{if(node)node.textContent=String(value)};
  const periodName=()=>period==='all'?'All tid':period.replace('d',' dagar');
  function insights(data){
    const days=(Array.isArray(data?.dagar)?data.dagar:[]).filter(row=>Number(row.gifts)>0||Number(row.diamonds)>0||Number(row.likes)>0);
    const total=Number(data?.totalt?.diamonds)||0;
    const labels=['Måndag','Tisdag','Onsdag','Torsdag','Fredag','Lördag','Söndag'];
    const buckets=labels.map(name=>({name,diamonds:0,days:0}));
    days.forEach(row=>{const date=new Date(`${row.dag}T00:00:00Z`);if(!Number.isFinite(date.getTime()))return;const bucket=buckets[(date.getUTCDay()+6)%7];bucket.diamonds+=Number(row.diamonds)||0;bucket.days++});
    const host=mounted?.querySelector('[data-stats-weekdays]');
    if(host){host.replaceChildren();buckets.forEach(bucket=>{const row=document.createElement('li'),label=document.createElement('span'),value=document.createElement('strong'),detail=document.createElement('small');label.textContent=bucket.name;value.textContent=bucket.days?`${number(Math.round(bucket.diamonds/bucket.days))} 💎`:'–';detail.textContent=`${number(bucket.days)} aktiva dagar · ${number(bucket.diamonds)} 💎 totalt`;row.append(label,value,detail);host.append(row)})}
    text(mounted?.querySelector('[data-stats-average]'),days.length?number(Math.round(total/days.length)):'–');
    text(mounted?.querySelector('[data-stats-day-count]'),`${number(days.length)} dagar med registrerad aktivitet`);
    const eligible=buckets.filter(bucket=>bucket.days>=3).sort((a,b)=>b.diamonds/b.days-a.diamonds/a.days);
    text(mounted?.querySelector('[data-stats-weekday-note]'),eligible.length?`${eligible[0].name} har högst snitt bland veckodagar med minst 3 aktiva dagar. Historisk aktivitet, inte en prognos. Tider och dagar räknas i UTC.`:'Behöver minst 3 aktiva dagar för samma veckodag för att jämföra snitt. Dagar räknas i UTC.');
    mounted?.querySelectorAll('[data-stats-period-label]').forEach(node=>text(node,periodName()));
    const basis=data?.givarUnderlag;
    const denominator=Number(basis?.diamonds)||0;
    const top=(Array.isArray(data?.toppGivare)?data.toppGivare:[]).slice().sort((a,b)=>(Number(b.diamonds)||0)-(Number(a.diamonds)||0));
    const sum=top.slice(0,topCount).reduce((n,g)=>n+(Number(g.diamonds)||0),0);
    const valid=basis?.period==='all'&&denominator>0&&sum<=denominator;
    // Keep lifetime support separate from period totals, and never divide a truncated list by itself.
    text(mounted?.querySelector('[data-stats-concentration]'),valid?`${(sum/denominator*100).toLocaleString('sv-SE',{maximumFractionDigits:1})} %`:'–');
    text(mounted?.querySelector('[data-stats-concentration-note]'),valid?`Topp ${topCount} står för ${number(sum)} av ${number(denominator)} diamanter under all tid. ${number(basis.givare)} givare totalt.`:'Andelen visas när servern har ett komplett livstidsunderlag.');
    const meter=mounted?.querySelector('[data-stats-share]');if(meter){meter.max=100;meter.value=valid?sum/denominator*100:0;meter.hidden=!valid}
    supporters(top,valid?denominator:0);
    lifetimeAnalysis(data);
  }
  function lifetimeAnalysis(data){
    const hours=mounted?.querySelector('[data-stats-hours]');
    if(hours){hours.replaceChildren();const buckets=Array.from({length:24/hourStep},(_,i)=>({start:i*hourStep,diamonds:0}));(data?.timmar||[]).forEach(row=>{const index=Math.floor(Number(row.hour)/hourStep);if(buckets[index])buckets[index].diamonds+=Number(row.diamonds)||0});const total=buckets.reduce((n,row)=>n+row.diamonds,0);
      buckets.forEach(row=>{const item=document.createElement('li'),label=document.createElement('span'),value=document.createElement('strong'),detail=document.createElement('small');label.textContent=`${String(row.start).padStart(2,'0')}–${String(row.start+hourStep).padStart(2,'0')}`;value.textContent=`${number(row.diamonds)} 💎`;detail.textContent=total?`${Math.round(row.diamonds/total*100)} %`:'Ingen data';item.append(label,value,detail);hours.append(item)})}
    const groups=mounted?.querySelector('[data-stats-tiers]');if(groups){groups.replaceChildren();const rows=data?.givarGrupper||[];if(!rows.length){groups.textContent='Inga givare med registrerade gåvor ännu.';return}rows.forEach(row=>{const item=document.createElement('li'),label=document.createElement('b'),value=document.createElement('span');label.textContent=row.namn;value.textContent=`${number(row.givare)} givare · ${number(row.diamonds)} 💎`;item.append(label,value);groups.append(item)})}
  }
  function status(message,error=false){const node=mounted?.querySelector('[data-stats-status]');if(!node)return;text(node,message);node.classList.toggle('error',error)}
  function totals(data){for(const key of ['gifts','diamonds','likes'])text(mounted?.querySelector(`[data-stats-total="${key}"]`),number(data?.totalt?.[key]))}
  // F27 (granskning 2026-10-17): diagrammet saknade skala och värden — det exakta talet låg bara i
  // `title`, som aldrig nås med tangentbord eller skärmläsare. Nu: y-axel 0 / halva / max, ett värde
  // ovanför varje stapel (alltid vid ≤14 dagar, annars vid hovring/fokus), fokuserbara staplar med
  // namn, och en fällbar tabell med samma tal. Allt byggs med textContent — inga namn tolkas som HTML.
  function table(rootNode,rows){let wrap=rootNode.parentNode?.querySelector('[data-stats-table]');if(!rows.length){if(wrap)wrap.hidden=true;return}if(!wrap){wrap=document.createElement('details');wrap.className='statistics-table';wrap.setAttribute('data-stats-table','');const summary=document.createElement('summary');summary.textContent='Visa som tabell';const tbl=document.createElement('table'),head=document.createElement('thead'),tr=document.createElement('tr');['Datum','Diamanter','Gåvor','Likes'].forEach(name=>{const th=document.createElement('th');th.scope='col';th.textContent=name;tr.append(th)});head.append(tr);tbl.append(head,document.createElement('tbody'));wrap.append(summary,tbl);rootNode.after(wrap)}wrap.hidden=false;const body=wrap.querySelector('tbody');body.replaceChildren();rows.forEach(row=>{const tr=document.createElement('tr');[String(row.dag||''),number(row.diamonds),number(row.gifts),number(row.likes)].forEach((value,i)=>{const cell=document.createElement(i?'td':'th');if(!i)cell.scope='row';cell.textContent=value;tr.append(cell)});body.append(tr)})}
  function chart(days){const rootNode=mounted?.querySelector('[data-stats-chart]');if(!rootNode)return;rootNode.replaceChildren();const rows=Array.isArray(days)?days.slice():[];rootNode.classList.toggle('has-axis',rows.length>0);rootNode.classList.toggle('many',rows.length>14);rootNode.style.setProperty('--stats-columns',String(rows.length));table(rootNode,rows);if(!rows.length){const empty=document.createElement('div');empty.className='statistics-empty';empty.textContent='Ingen livedata i den valda perioden ännu.';rootNode.append(empty);return}const max=Math.max(1,...rows.map(row=>Number(row.diamonds)||0));/* PLATSEN AVGÖR (David 2026-12-24): i ett smalt fönster låg datumen och talen på varandra. 64 = skalans och kantens luft. */const kolumn=(rootNode.clientWidth-64)/rows.length,matt=kolumn>0,trangt=matt?Math.max(1,Math.ceil(40/kolumn)):0;if(matt&&kolumn<14+7*number(max).length)rootNode.classList.add('many');const steg=trangt||(rows.length<=14?1:Math.ceil(rows.length/10));const axis=document.createElement('div');axis.className='statistics-axis';axis.setAttribute('data-stats-axis','');axis.setAttribute('aria-hidden','true');[max,Math.round(max/2),0].forEach(step=>{const tick=document.createElement('span');tick.textContent=number(step);axis.append(tick)});rootNode.append(axis);rows.forEach((row,index)=>{const bar=document.createElement('div');bar.className='statistics-bar';bar.style.setProperty('--bar-height',`${Math.max(3,Math.round((Number(row.diamonds)||0)/max*100))}%`);const date=String(row.dag||''),summary=`${date}: ${number(row.diamonds)} diamanter · ${number(row.gifts)} gåvor · ${number(row.likes)} likes`;bar.title=summary;bar.tabIndex=0;bar.setAttribute('role','img');bar.setAttribute('aria-label',summary);const value=document.createElement('b');value.className='statistics-bar-value';value.setAttribute('data-stats-value','');value.setAttribute('aria-hidden','true');value.textContent=number(row.diamonds);bar.append(value);if(index%steg===0){const label=document.createElement('span');label.setAttribute('aria-hidden','true');label.textContent=date.slice(5);bar.append(label)}rootNode.append(bar)})}
  function supporters(rows,denominator=0){const list=mounted?.querySelector('[data-stats-supporters]');if(!list)return;list.replaceChildren();const data=Array.isArray(rows)?rows.slice(0,10):[];if(!data.length){const empty=document.createElement('li');empty.className='statistics-empty';empty.textContent='Inga supportrar registrerade ännu.';list.append(empty);return}data.forEach((giver,index)=>{const item=document.createElement('li'),rank=document.createElement('i');rank.textContent=String(index+1);let avatar;if(/^(https?:\/\/|\/api\/profilbild\/[^/?#]+$)/.test(String(giver.avatar||''))){avatar=document.createElement('img');avatar.src=giver.avatar;avatar.alt='';avatar.loading='lazy'}else{avatar=document.createElement('span');avatar.className='statistics-avatar';avatar.textContent=String(giver.namn||'?').slice(0,1).toUpperCase()}const copy=document.createElement('span'),name=document.createElement('button'),detail=document.createElement('small'),value=document.createElement('strong');name.textContent=String(giver.namn||'Okänd');name.type='button';name.className='statistics-supporter-link';name.disabled=!giver.id;name.addEventListener('click',()=>root.VyraSupporter?.open(giver,name));detail.textContent=giver.bastaGava?.namn?`Bästa gåva: ${giver.bastaGava.namn}`:`${number(giver.gifts)} gåvor`;value.textContent=`${number(giver.diamonds)} 💎`;if(denominator)detail.textContent+=` · ${(Number(giver.diamonds||0)/denominator*100).toLocaleString('sv-SE',{maximumFractionDigits:1})} % av livstid`;copy.append(name,detail);item.append(rank,avatar,copy,value);list.append(item)})}
  function paint(data){lastData=data;sparaLage(data);totals(data);chart(data?.dagar);insights(data);if(data?.fel)return status('Statistiken kunde inte hämtas just nu. Försök igen om en stund.',true);if(!data?.konto)return status('Ingen TikTok är ansluten. Historiken börjar när du sänder med VYRA Desktop.');if(!data?.forstaDagen)return status('Ingen historik ännu i vald period. Prova en längre period.');status(period==='all'?`All statistik sedan ${data.forstaDagen}.`:`Visar ${period.replace('d',' dagar')} · första registrerade dag i perioden ${data.forstaDagen}.`)}
  let ritadBredd=0;root.addEventListener?.('resize',()=>{const bredd=mounted?.querySelector('[data-stats-chart]')?.clientWidth||0;if(lastData&&bredd&&bredd!==ritadBredd){ritadBredd=bredd;chart(lastData.dagar)}});
  async function load(){if(!mounted||!document.contains(mounted))return;const call=++generation;mounted.classList.add('is-loading');sparaLage(null);status('Hämtar din statistik…');const workspace=root.VyraCloudSync?.current?.()?.workspace;if(!workspace?.id||!root.VyraAuth?.api){mounted.classList.remove('is-loading');status('Väntar på ditt konto och din arbetsyta…');clearTimeout(retryTimer);retryTimer=setTimeout(()=>{if(mounted&&document.contains(mounted))load()},700);return}try{const data=await root.VyraAuth.api(`/api/workspaces/${encodeURIComponent(workspace.id)}/stats?period=${encodeURIComponent(period)}`);if(call===generation&&mounted&&document.contains(mounted))paint(data||{})}catch(error){if(call===generation&&mounted&&document.contains(mounted))paint({fel:true,totalt:{gifts:0,diamonds:0,likes:0},dagar:[],toppGivare:[]})}finally{if(call===generation&&mounted)mounted.classList.remove('is-loading')}}
  function mount(){if(!root.document)return;const page=document.querySelector('[data-statistics-page]');if(!page||page===mounted)return;mounted=page;period='30d';hourStep=3;topCount=5;page.querySelectorAll('[data-stats-hours-step],[data-stats-top]').forEach(button=>button.addEventListener('click',()=>{const field=button.hasAttribute('data-stats-top')?'statsTop':'statsHoursStep';const value=Number(button.dataset[field]);if(field==='statsTop')topCount=value;else hourStep=value;page.querySelectorAll(field==='statsTop'?'[data-stats-top]':'[data-stats-hours-step]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));if(lastData)insights(lastData)}));page.querySelectorAll('[data-stats-spara]').forEach(knapp=>knapp.addEventListener('click',()=>spara(knapp.dataset.statsSpara)));page.querySelectorAll('[data-stats-period]').forEach(button=>button.addEventListener('click',()=>{const next=button.dataset.statsPeriod;if(!PERIODS.has(next)||next===period)return;period=next;page.querySelectorAll('[data-stats-period]').forEach(item=>{item.classList.toggle('active',item===button);item.setAttribute('aria-pressed',String(item===button))});load()}));load()}
  new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});
  root.addEventListener('vyra-auth-ready',()=>mounted&&load());
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  root.VyraStatistics={mount,load,fil};
})(typeof window!=='undefined'?window:globalThis);
