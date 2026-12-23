(function(root){'use strict';/* LEDIG PLATS (2026-12-18). "Flytta in i bilden" lade förut widgeten på närmaste plats inom bilden,
   även om en annan widget redan stod där. ledigPlats letar i stället upp den plats inom ytan som ligger
   närmast målet och inte överlappar något hinder. Kant i kant räknas inte som krock: widgetarnas
   rutor har redan luft inbyggd, och en marginal sköt förut bort en widget långt i onödan. Finns ingen helt ledig plats
   väljs den som överlappar minst. Allt räknas i designytans koordinater (432 × 768 eller 768 × 432). */
function ledigPlats({mal,hinder=[],yta,marginal=0,steg=4}){
  const maxX=Math.max(0,yta.b-mal.b),maxY=Math.max(0,yta.h-mal.h),start={x:Math.min(Math.max(mal.x,0),maxX),y:Math.min(Math.max(mal.y,0),maxY)};
  const krock=(x,y)=>{let sum=0;for(const o of hinder){const ix=Math.min(x+mal.b+marginal,o.x+o.b)-Math.max(x-marginal,o.x),iy=Math.min(y+mal.h+marginal,o.y+o.h)-Math.max(y-marginal,o.y);if(ix>0&&iy>0)sum+=ix*iy}return sum};
  let bast={...start,fri:!krock(start.x,start.y)},bastKrock=krock(start.x,start.y),bastAvst=0;if(bast.fri)return bast;
  for(let y=0;;y=Math.min(y+steg,maxY)){for(let x=0;;x=Math.min(x+steg,maxX)){const k=krock(x,y),d=Math.hypot(x-start.x,y-start.y);
    if(k<bastKrock||(k===bastKrock&&d<bastAvst)){bast={x,y,fri:!k};bastKrock=k;bastAvst=d}if(x>=maxX)break}if(y>=maxY)break}
  return bast}
root.VyraLedigPlats=ledigPlats;
const esc=value=>String(value||'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));async function load(){const queue=document.querySelector('#ticketQueue');try{const out=await root.VyraAuth.api('/api/admin/support/tickets');queue.innerHTML=out.tickets.length?out.tickets.map(ticket=>`<article class="ticket" data-id="${ticket.id}"><header><b>${esc(ticket.subject)}</b><small>${esc(ticket.email||'Raderat konto')}</small></header><p>${esc(ticket.message)}</p><div class="ticket-controls"><select class="status"><option ${ticket.status==='open'?'selected':''}>open</option><option ${ticket.status==='in_progress'?'selected':''}>in_progress</option><option ${ticket.status==='waiting'?'selected':''}>waiting</option><option ${ticket.status==='resolved'?'selected':''}>resolved</option><option ${ticket.status==='closed'?'selected':''}>closed</option></select><select class="priority"><option ${ticket.priority==='low'?'selected':''}>low</option><option ${ticket.priority==='normal'?'selected':''}>normal</option><option ${ticket.priority==='high'?'selected':''}>high</option><option ${ticket.priority==='urgent'?'selected':''}>urgent</option></select><button class="save">Spara</button></div><form class="reply"><input placeholder="Svar till användaren" maxlength="5000" required><button>Svara</button></form></article>`).join(''):'<p>Supportkön är tom.</p>';queue.querySelectorAll('.ticket').forEach(card=>{card.querySelector('.save').onclick=async()=>{await root.VyraAuth.api('/api/admin/support/tickets/'+card.dataset.id,{method:'PUT',body:JSON.stringify({status:card.querySelector('.status').value,priority:card.querySelector('.priority').value})})};card.querySelector('.reply').onsubmit=async event=>{event.preventDefault();const input=event.currentTarget.querySelector('input');await root.VyraAuth.api(`/api/admin/support/tickets/${card.dataset.id}/replies`,{method:'POST',body:JSON.stringify({message:input.value})});input.value='';card.querySelector('.status').value='waiting'}})}catch(error){queue.innerHTML=`<p>${esc(error.message)}</p>`}}document.querySelector('#incidentForm').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,error=document.querySelector('#opsError');try{await root.VyraAuth.api('/api/admin/incidents',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});form.reset();error.textContent='Incidenten är publicerad på statussidan.'}catch(err){error.textContent=err.message}};
// VERIFIERADE TIKTOK-KOPPLINGAR. Panelen finns för ETT beslut: får VYRA_TIKTOK_VERIFIERING_KRAVS
// sättas? Sandbox-nycklarna släpper in exakt ett konto, så listan svarar ja först när ett ANDRA
// handtag står i den. Därför räknas de unika handtagen ut här och skrivs ut i klartext — ett
// antal ensamt döljer just den skillnad som betyder något.
async function laddaVerifieringar(){const box=document.querySelector('#verifieringar');if(!box)return;
  try{const out=await root.VyraAuth.api('/api/admin/tiktok-verifieringar');
    const rader=out.verifieringar||[];
    if(!rader.length){box.innerHTML='<p>Ingen koppling är verifierad ännu. Fritextvägen ska stå kvar öppen.</p>';return}
    // SNITTET MÅSTE NORMALISERA. @JokerO060 och jokero060 är samma konto, och räknas de som två
    // säger panelen "produktionsnycklarna bär" när bara sandbox-kontot verifierat sig — alltså
    // precis det falska klartecken den finns för att förhindra. Både snedstrecket och versalerna
    // bort innan de jämförs.
    const nyckel=rad=>String(rad.tiktok_username||'').replace(/^@/,'').toLowerCase();
    const unika=new Set(rader.map(nyckel)).size;
    const dom=unika>1
      ? '<p>Fler än ett konto har verifierats — produktionsnycklarna bär. Nu kan fritextvägen stängas.</p>'
      : '<p>Bara ett konto har verifierats. Det kan lika gärna vara sandbox-nyckeln som fortfarande sitter — vänta med att stänga fritextvägen.</p>';
    box.innerHTML=dom+rader.map(rad=>{const nar=rad.verifierad_at?new Date(rad.verifierad_at):null;
      return `<div class="verifieringsrad"><span><b>@${esc(String(rad.tiktok_username||'').replace(/^@/,''))}</b>${rad.visningsnamn?` <small>${esc(rad.visningsnamn)}</small>`:''}</span><small>${nar&&Number.isFinite(nar.getTime())?esc(nar.toLocaleString('sv-SE')):'—'}</small><small class="${rad.active?'':'av'}">${rad.active?'aktiv':'vilande'}</small></div>`}).join('')
      +`<p><small>${rader.length} visade av ${out.antal} verifierade · ${unika} unika handtag</small></p>`}
  catch(error){box.innerHTML=`<p>${esc(error.message)}</p>`}}
// ANVÄNDARE. Bara antal (GET /api/admin/anvandare, server/anvandarsiffror.js) — inga namn eller
// e-postadresser når sidan. Betan (provider comp, 30 dagars gratis Premium) skrivs ut för sig, så
// att "Premium" inte läses som betalande kunder.
async function laddaAnvandare(){const box=document.querySelector('#anvandare');if(!box)return;
  box.setAttribute('aria-busy','true');
  try{const s=await root.VyraAuth.api('/api/admin/anvandare');
    const ruta=(tal,rubrik,under)=>`<div class="siffra"><b>${Number(tal)||0}</b><span>${esc(rubrik)}</span>${under?`<small>${esc(under)}</small>`:''}</div>`;
    const k=s.konton||{},i=s.inloggade||{},p=s.premium||{},t=s.tiktok||{};
    const nar=s.uppdaterad?new Date(s.uppdaterad):null;
    box.innerHTML='<div class="siffror">'
      +ruta(k.totalt,'Konton',`${k.aktiva||0} aktiva · ${k.verifieradEpost||0} verifierad e-post`)
      +ruta(k.nya7d,'Nya senaste 7 dagarna',`${k.nya30d||0} senaste 30 dagarna`)
      +ruta(i.dygn,'Inloggade senaste dygnet',`${i.d7||0} senaste 7 d · ${i.d30||0} senaste 30 d`)
      +ruta(p.totalt,'Premium nu',`${p.betalande||0} betalande · ${p.beta||0} i betan`)
      +ruta(t.kopplade,'TikTok kopplat',`${t.aktiva||0} aktiva · ${t.verifierade||0} verifierade via TikTok`)
      +`</div><div class="anvandare-fot"><span>Uppdaterad ${nar&&Number.isFinite(nar.getTime())?esc(nar.toLocaleString('sv-SE')):'—'}</span><button type="button" id="anvandareUppdatera">Uppdatera</button></div>`;
    box.querySelector('#anvandareUppdatera').onclick=laddaAnvandare}
  catch(error){box.innerHTML=`<p>${esc(error.message)}</p>`}
  finally{box.removeAttribute('aria-busy')}}
// ÅTERSTÄLL TVÅSTEG ÅT EN KUND (POST /api/admin/mfa-aterstallning, server/index.js). Servern
// kräver att administratören själv har tvåsteg på och bekräftar med en färsk kod — formuläret
// skickar bara vidare. Fälten töms efteråt så att koden inte ligger kvar i rutan.
function kopplaMfaAterstallning(){const form=document.querySelector('#mfaAterstallForm');if(!form)return;
  form.onsubmit=async event=>{event.preventDefault();const svar=document.querySelector('#mfaAterstallSvar'),knapp=form.querySelector('button'),d=Object.fromEntries(new FormData(form));
    if(!root.confirm('Stänga av tvåsteg för '+d.email+'? Kunden loggas ut på alla enheter.'))return;
    knapp.disabled=true;svar.textContent='Återställer…';
    try{const out=await root.VyraAuth.api('/api/admin/mfa-aterstallning',{method:'POST',body:JSON.stringify({email:d.email,skal:d.skal,adminKod:d.adminKod})});
      form.reset();svar.textContent='Klart: tvåsteg är avstängt för '+out.email+'. Kunden har loggats ut ('+(Number(out.utloggadeSessioner)||0)+' enheter) och fått ett mejl.'}
    catch(error){form.querySelector('[name=adminKod]').value='';svar.textContent=error.message}
    finally{knapp.disabled=false}}}
kopplaMfaAterstallning();
// FELSÖK EN KUND (server/kundhjalp.js). Servern ställer diagnosen och skriver texten; här ritas den
// bara upp. Allt går genom esc(): namn och felmeddelanden kommer från kunder.
const NIVAORD={fel:'Fel',varning:'Varning',info:'Info',ok:'OK'};
// VISA LAYOUT (server/kundhjalp.js layout(), overlay-access.js ?kundvy=). Kundens layout ritas av
// samma kod som kundens OBS, i en ram i kundens OBS-storlek som skalas ner till panelen.
// FORMATET FÖLJER LAYOUTEN (rättat 2026-12-18): de flesta kör stående 1080 × 1920 för TikTok LIVE,
// widescreen-layouter 1920 × 1080. Overlayn skalar sin duk (432 × 768 designpixlar) till källan och
// centrerar den (media.js fitOverlayCanvas), så en liggande ram visade en stående layout som en smal
// remsa i mitten, och "utanför bilden" mättes mot fel ruta. Nu mäts mot dukens egen rektangel.
// RÄTTA (supportåtkomst): bara när kunden gett tillgång, en widget i taget, på servern
// (Kundhjalp.andraWidget). Utan tillgång är vyn bara läsning som förut.
const OBS_FORMAT={mobile:{b:1080,h:1920},widescreen:{b:1920,h:1080}};
const DESIGNYTA={mobile:{b:432,h:768},widescreen:{b:768,h:432}};
const RAM_MAXHOJD=640;
function widgetnamn(w){if(w.namn)return w.namn;const t=String(w.typ||'').replace(/^template/,'');return t?t.replace(/([a-z])([A-Z])/g,'$1 $2'):'Widget'}
function kopplaLayoutknapp(svar,id){const knapp=svar.querySelector('#kundVisaLayout'),yta=svar.querySelector('#kundLayout');if(!knapp||!yta)return;let tur=0,iakttagare=null;
  function stang(){tur++;iakttagare?.disconnect();iakttagare=null;yta.replaceChildren();knapp.textContent='Visa layout';knapp.setAttribute('aria-expanded','false')}
  async function visaLayout(overlayId){const min=++tur;knapp.textContent='Dölj layout';knapp.setAttribute('aria-expanded','true');if(!yta.querySelector('.kund-ram'))yta.innerHTML='<p class="ops-hjalp">Hämtar layouten…</p>';
    try{const d=await root.VyraAuth.api('/api/admin/kunder/'+encodeURIComponent(id)+'/layout'+(overlayId?'?overlay='+encodeURIComponent(overlayId):''));if(min!==tur)return;
      if(!d.overlay){yta.innerHTML='<p class="ops-hjalp">Kunden har ingen sparad layout ännu.</p>';return}
      const ws=d.widgetar||[],dolda=ws.filter(w=>w.dold).length,format=d.format==='widescreen'?'widescreen':'mobile',obs=OBS_FORMAT[format],design=DESIGNYTA[format],tillgang=d.supportAtkomst;
      const state=new Map((d.overlay.state?.widgets||[]).filter(w=>w&&typeof w==='object').map(w=>[String(w.id),w]));
      const valj=d.overlays.length>1?`<label class="kund-layoutval">Layout<select id="kundLayoutVal">${d.overlays.map(o=>`<option value="${esc(o.id)}"${o.id===d.overlay.id?' selected':''}>${esc(o.name)} · ${esc(o.antal)} widgetar</option>`).join('')}</select></label>`:'';
      const src='studio.html?'+new URLSearchParams({overlay:'1',kundvy:id,kundlayout:d.overlay.id});
      const lage=tillgang?`<p class="kund-tillgang ja">Kunden har gett supporten tillgång fram till ${esc(new Date(tillgang.till).toLocaleString('sv-SE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}. Du kan visa, dölja och flytta in widgetar här. Ändringen syns direkt i kundens OBS och loggas.</p>`
        :`<p class="kund-tillgang">Du kan bara titta. Vill du rätta något, be kunden trycka på <b>Ge supporten tillgång i ett dygn</b> under Support i sin studio och visa sedan layouten igen.</p>`;
      const rad=w=>`<li data-id="${esc(w.id)}"${w.dold?' class="dold"':''}><span>${esc(widgetnamn(w))}</span>${w.dold?'<em class="markering">Dold, syns inte i OBS</em>':''}${tillgang?`<span class="kund-atgarder">${w.dold?'<button data-atgard="visa">Visa i OBS</button>':'<button data-atgard="dolj">Dölj</button>'}</span>`:''}</li>`;
      yta.innerHTML=`<div class="kund-layouthuvud"><b>${esc(d.overlay.name)}</b><small>${format==='widescreen'?'Liggande':'Stående'} · ${esc(ws.length)} widgetar${dolda?` · ${esc(dolda)} dold${dolda>1?'a':''}`:''}<span class="kund-utanfor-antal"></span> · ändrad ${esc(new Date(d.overlay.updated_at).toLocaleString('sv-SE',{dateStyle:'short',timeStyle:'short'}))}</small>${valj}</div>`
        +`<div class="kund-ram"><iframe title="Kundens layout" src="${esc(src)}" width="${obs.b}" height="${obs.h}" loading="lazy" referrerpolicy="no-referrer"></iframe></div>`
        +`<p class="ops-hjalp kund-forklaring">Så här ser kundens OBS ut i ${obs.b} × ${obs.h}. Rutmönstret är genomskinligt, där syns kundens kamera. Widgetar som väntar på sin första händelse visas ändå, men dolda widgetar syns inte. Livehändelser visas inte.</p>`+lage
        +(ws.length?`<ul class="kund-widgetar">${ws.map(rad).join('')}</ul>`:'<p class="ops-hjalp">Layouten har inga widgetar.</p>')+'<p class="kund-andrafel" role="alert"></p>';
      const ram=yta.querySelector('.kund-ram'),frame=ram.querySelector('iframe');
      const skala=()=>{const k=Math.min(ram.clientWidth/obs.b,RAM_MAXHOJD/obs.h);frame.style.transform=`scale(${k})`;frame.style.left=Math.max(0,(ram.clientWidth-obs.b*k)/2)+'px';ram.style.height=Math.round(obs.h*k)+'px'};skala();
      iakttagare?.disconnect();iakttagare=typeof ResizeObserver==='function'?new ResizeObserver(skala):null;iakttagare?.observe(ram);
      /* RÄTTA EN WIDGET. Skickar layoutens version: har kunden sparat sedan vyn hämtades svarar servern
         409 och ingenting skrivs. Efter en rättning hämtas vyn igen, med den nya versionen. */
      const fel=yta.querySelector('.kund-andrafel');
      async function andra(li,atgard,extra={},trangt=false){const knappar=yta.querySelectorAll('.kund-atgarder button');knappar.forEach(b=>b.disabled=true);fel.textContent='';
        try{await root.VyraAuth.api('/api/admin/kunder/'+encodeURIComponent(id)+'/layout/andra',{method:'POST',body:JSON.stringify({overlayId:d.overlay.id,version:d.overlay.version,widgetId:li.dataset.id,atgard,...extra})});
          root.toast?.(`${widgetnamn(ws.find(w=>w.id===li.dataset.id)||{})}: ${atgard==='visa'?'visas nu i OBS':atgard==='dolj'?'dold i OBS':trangt?'flyttad in i bilden, men det fanns ingen helt ledig plats, så den överlappar en annan widget lite':'flyttad in i bilden'}`);if(min===tur)await visaLayout(d.overlay.id)}
        catch(error){if(min!==tur)return;fel.textContent=error.message;knappar.forEach(b=>b.disabled=false)}}
      yta.querySelectorAll('.kund-atgarder button[data-atgard]').forEach(b=>b.onclick=()=>andra(b.closest('li'),b.dataset.atgard));
      /* UTANFÖR BILDEN. En widget som ritas helt eller delvis utanför duken syns inte i sändningen, och
         i ramen ser det ut som att den saknas. När kundvyn ritat klart mäts varje widget (data-id, samma
         id som i layouten) mot dukens rektangel, och raden i listan märks. Med tillgång får raden en
         knapp som flyttar in widgeten: närmaste plats där hela widgeten ryms, i layoutens designpixlar. */
      frame.addEventListener('load',()=>{let forsok=0;const mat=()=>{if(min!==tur)return;let doc;try{doc=frame.contentDocument}catch{return}const lage=doc?.documentElement?.dataset.kundvy;
        if(lage!=='klar'){if(lage!=='fel'&&++forsok<40)setTimeout(mat,500);return}
        setTimeout(()=>{if(min!==tur)return;const duk=doc.querySelector('.canvas')?.getBoundingClientRect();if(!duk||!duk.width||!duk.height)return;const s=duk.width/design.b;let utanfor=0;
          yta.querySelectorAll('.kund-widgetar li:not(.dold)').forEach(li=>{const el=[...doc.querySelectorAll('.widget[data-id]')].find(e=>e.dataset.id===li.dataset.id);if(!el)return;const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
            const helt=r.right<=duk.left||r.bottom<=duk.top||r.left>=duk.right||r.top>=duk.bottom,delvis=!helt&&(r.left<duk.left-2||r.top<duk.top-2||r.right>duk.right+2||r.bottom>duk.bottom+2);if(!helt&&!delvis)return;
            /* En widget som är större än bilden kan aldrig få plats helt. Syns den redan delvis säger raden
               det i stället för att erbjuda en flytt som inte kan lyckas. */
            const forStor=!helt&&(r.width>duk.width+2||r.height>duk.height+2);
            utanfor++;const em=document.createElement('em');em.className='markering';em.textContent=helt?'Utanför bilden, syns inte i OBS':forStor?'Större än bilden, syns delvis':'Delvis utanför bilden';li.classList.add('utanfor');li.querySelector('span').after(em);
            const w=state.get(li.dataset.id),atg=li.querySelector('.kund-atgarder');if(!tillgang||!w||!atg||forStor)return;
            /* Widgeten ritas inte alltid exakt på sina koordinater: vissa har en egen förskjutning eller
               växer uppåt (Last-X). Flytten räknas därför från var den FAKTISKT ritas: samma förskjutning
               behålls och den ritade rutan läggs på närmaste plats inom duken. Ryms den inte ens då
               (bredare eller högre än bilden) ger knappen ingenting och visas inte. */
            const x0=Number(w.x)||0,y0=Number(w.y)||0,bw=r.width/s,bh=r.height/s,rx=(r.left-duk.left)/s,ry=(r.top-duk.top)/s;
            /* Platsen väljs så att widgeten inte hamnar ovanpå en annan (ledigPlats): de andra synliga
               widgetarnas ritade rutor, beskurna till bilden, är hinder. En widget som är större än
               bilden räknas inte, eftersom den ändå täcker det mesta och då inget skulle få plats. */
            const hinder=[...doc.querySelectorAll('.widget[data-id]')].filter(e=>e!==el).map(e=>e.getBoundingClientRect()).filter(o=>o.width&&o.height&&o.width<=duk.width+2&&o.height<=duk.height+2)
              .map(o=>{const x1=Math.max(o.left,duk.left),y1=Math.max(o.top,duk.top),x2=Math.min(o.right,duk.right),y2=Math.min(o.bottom,duk.bottom);return{x:(x1-duk.left)/s,y:(y1-duk.top)/s,b:(x2-x1)/s,h:(y2-y1)/s}}).filter(o=>o.b>0&&o.h>0);
            const plats=ledigPlats({mal:{x:rx,y:ry,b:bw,h:bh},hinder,yta:design});
            let nx=Math.round(x0+plats.x-rx),ny=Math.round(y0+plats.y-ry);
            /* Förskjutningen är inte alltid fast (Last-X ritas längre åt höger ju större x är). Blir platsen
               orimlig läggs widgeten i stället på närmaste plats inom duken räknat på koordinaterna. */
            const rimlig=(v,max)=>Number.isFinite(v)&&v>=-max&&v<=max;
            if(!rimlig(nx,design.b))nx=Math.round(Math.min(Math.max(x0,0),Math.max(0,design.b-bw)));
            if(!rimlig(ny,design.h))ny=Math.round(Math.min(Math.max(y0,0),Math.max(0,design.h-bh)));
            if(Math.abs(nx-x0)<1&&Math.abs(ny-y0)<1)return;
            const b=document.createElement('button');b.dataset.flytta='1';b.textContent='Flytta in i bilden';if(!plats.fri)b.title='Det finns ingen helt ledig plats. Widgeten läggs där den överlappar andra minst.';b.onclick=()=>andra(li,'flytta',{x:nx,y:ny},!plats.fri);atg.prepend(b)});
          const sum=yta.querySelector('.kund-utanfor-antal');if(utanfor&&sum)sum.textContent=` · ${utanfor} utanför bilden`},1500)};mat()},{once:true});
      const val=yta.querySelector('#kundLayoutVal');if(val)val.onchange=()=>visaLayout(val.value)}
    catch(error){if(min===tur)yta.innerHTML=`<p>${esc(error.message)}</p>`}}
  knapp.onclick=()=>knapp.getAttribute('aria-expanded')==='true'?stang():visaLayout(null)}
function kopplaKundhjalp(){const form=document.querySelector('#kundSok');if(!form)return;
  const traffar=document.querySelector('#kundTraffar'),svar=document.querySelector('#kundSvar');
  // Bara det senaste klicket får rita: ett långsamt svar för förra kunden får inte hamna under nästa.
  let tur=0,timer=null;
  async function visa(id,not=''){const min=++tur;clearTimeout(timer);svar.setAttribute('aria-busy','true');
    if(svar.dataset.id!==id){svar.dataset.id=id;svar.innerHTML='<p>Kollar kontot…</p>'}
    try{const d=await root.VyraAuth.api('/api/admin/kunder/'+encodeURIComponent(id));if(min!==tur)return;
      const s=d.sammanfattning,nar=new Date(d.kollat).toLocaleTimeString('sv-SE');
      svar.innerHTML=`<div class="kund-huvud"><h3>${esc(d.kund.tiktok||d.kund.namn||d.kund.epost)}</h3><small>${d.kund.kundnummer?esc(d.kund.kundnummer)+' · ':''}${esc(d.kund.epost)} · kollat ${esc(nar)}</small></div>`
        +`<div class="kund-dom ${esc(s.niva)}"><p>${esc(s.text)}</p>${s.gor?`<p>${esc(s.gor)}</p>`:''}</div>`
        +`<ul class="kund-lista">${d.punkter.map(x=>`<li class="${esc(x.niva)}"><span class="niva">${esc(NIVAORD[x.niva]||x.niva)}</span><b>${esc(x.rubrik)}</b><span>${esc(x.text)}${x.gor?`<em>${esc(x.gor)}</em>`:''}</span></li>`).join('')}</ul>`
        +`<div class="kund-knappar"><button type="button" id="kundOmstart"${s.niva==='ok'?' class="andra"':''}${d.kanStartaOm?'':' disabled'}>Starta om kopplingen</button><button type="button" class="andra" id="kundVisaLayout" aria-expanded="false">Visa layout</button><button type="button" class="andra" id="kundUppdatera">Kolla igen</button><span id="kundNot" role="status">${esc(not)}</span></div><p class="ops-hjalp kund-forklaring">Omstarten kopplar VYRA till kundens sändning på nytt. Layouten och kontot ändras inte.</p><div id="kundLayout" class="kund-layout" aria-live="polite"></div>`;
      kopplaLayoutknapp(svar,id);
      svar.querySelector('#kundUppdatera').onclick=()=>visa(id);
      svar.querySelector('#kundOmstart').onclick=async event=>{
        if(d.live&&!root.confirm('Kunden ser ut att vara live. Likes, gåvor och chatt stannar en kort stund medan kopplingen startar om. Fortsätta?'))return;
        const knapp=event.currentTarget,rad=svar.querySelector('#kundNot');knapp.disabled=true;rad.textContent='Startar om…';
        try{await root.VyraAuth.api('/api/admin/kunder/'+encodeURIComponent(id)+'/starta-om',{method:'POST',body:'{}'});if(min!==tur)return;
          rad.textContent='Omstarten är begärd. Kollar igen om 40 sekunder.';timer=setTimeout(()=>visa(id,'Kollat efter omstarten.'),40000)}
        catch(error){rad.textContent=error.message;knapp.disabled=false}}}
    catch(error){if(min===tur)svar.innerHTML=`<p>${esc(error.message)}</p>`}
    finally{if(min===tur)svar.removeAttribute('aria-busy')}}
  form.onsubmit=async event=>{event.preventDefault();const min=++tur,knapp=form.querySelector('button');clearTimeout(timer);knapp.disabled=true;svar.innerHTML='';delete svar.dataset.id;traffar.textContent='Söker…';
    try{const out=await root.VyraAuth.api('/api/admin/kunder/sok',{method:'POST',body:JSON.stringify({q:form.elements.q.value})});if(min!==tur)return;
      const lista=out.kunder||[];
      if(!lista.length){traffar.textContent='Ingen kund hittades. Prova en del av namnet eller e-posten.';return}
      traffar.innerHTML=lista.length===1?'':lista.map(k=>`<button type="button" class="kund-traff" data-id="${esc(k.id)}"><b>${esc(k.tiktok?'@'+String(k.tiktok).replace(/^@+/,''):k.namn||k.epost)}</b><small>${esc(k.epost)}</small></button>`).join('');
      traffar.querySelectorAll('.kund-traff').forEach(b=>b.onclick=()=>{traffar.querySelectorAll('.kund-traff').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));visa(b.dataset.id)});
      if(lista.length===1)await visa(lista[0].id)}
    catch(error){if(min===tur)traffar.textContent=error.message}
    finally{knapp.disabled=false}}}
kopplaKundhjalp();
root.addEventListener('vyra-auth-ready',load);root.addEventListener('vyra-auth-ready',laddaVerifieringar);root.addEventListener('vyra-auth-ready',laddaAnvandare)
// FILEN ANROPADES UTAN ARGUMENT. `root` var undefined, sa sista raden kastade TypeError och
// supportkon laddades aldrig — den stod kvar pa "Laddar…" for alltid. Incidentformularet
// overlevde, eftersom det kopplas raden innan kraschen, vilket ar precis darfor felet kunde ligga
// kvar: halva sidan fungerade. scripts/test/tiktok-verifieringspanel.test.js vaktar att fonstret
// skickas in.
})(window);
