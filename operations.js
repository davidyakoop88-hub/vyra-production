(function(root){'use strict';const esc=value=>String(value||'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));async function load(){const queue=document.querySelector('#ticketQueue');try{const out=await root.VyraAuth.api('/api/admin/support/tickets');queue.innerHTML=out.tickets.length?out.tickets.map(ticket=>`<article class="ticket" data-id="${ticket.id}"><header><b>${esc(ticket.subject)}</b><small>${esc(ticket.email||'Raderat konto')}</small></header><p>${esc(ticket.message)}</p><div class="ticket-controls"><select class="status"><option ${ticket.status==='open'?'selected':''}>open</option><option ${ticket.status==='in_progress'?'selected':''}>in_progress</option><option ${ticket.status==='waiting'?'selected':''}>waiting</option><option ${ticket.status==='resolved'?'selected':''}>resolved</option><option ${ticket.status==='closed'?'selected':''}>closed</option></select><select class="priority"><option ${ticket.priority==='low'?'selected':''}>low</option><option ${ticket.priority==='normal'?'selected':''}>normal</option><option ${ticket.priority==='high'?'selected':''}>high</option><option ${ticket.priority==='urgent'?'selected':''}>urgent</option></select><button class="save">Spara</button></div><form class="reply"><input placeholder="Svar till användaren" maxlength="5000" required><button>Svara</button></form></article>`).join(''):'<p>Supportkön är tom.</p>';queue.querySelectorAll('.ticket').forEach(card=>{card.querySelector('.save').onclick=async()=>{await root.VyraAuth.api('/api/admin/support/tickets/'+card.dataset.id,{method:'PUT',body:JSON.stringify({status:card.querySelector('.status').value,priority:card.querySelector('.priority').value})})};card.querySelector('.reply').onsubmit=async event=>{event.preventDefault();const input=event.currentTarget.querySelector('input');await root.VyraAuth.api(`/api/admin/support/tickets/${card.dataset.id}/replies`,{method:'POST',body:JSON.stringify({message:input.value})});input.value='';card.querySelector('.status').value='waiting'}})}catch(error){queue.innerHTML=`<p>${esc(error.message)}</p>`}}document.querySelector('#incidentForm').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,error=document.querySelector('#opsError');try{await root.VyraAuth.api('/api/admin/incidents',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});form.reset();error.textContent='Incidenten är publicerad på statussidan.'}catch(err){error.textContent=err.message}};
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
// samma kod som kundens OBS, i en ram i full OBS-storlek (1920 x 1080) som skalas ner till panelen.
// Bara titta: ingen ändring kan göras härifrån, och livehändelser visas inte.
const OBS_BREDD=1920,OBS_HOJD=1080;
function widgetnamn(w){if(w.namn)return w.namn;const t=String(w.typ||'').replace(/^template/,'');return t?t.replace(/([a-z])([A-Z])/g,'$1 $2'):'Widget'}
function kopplaLayoutknapp(svar,id){const knapp=svar.querySelector('#kundVisaLayout'),yta=svar.querySelector('#kundLayout');if(!knapp||!yta)return;let tur=0,iakttagare=null;
  function stang(){tur++;iakttagare?.disconnect();iakttagare=null;yta.replaceChildren();knapp.textContent='Visa layout';knapp.setAttribute('aria-expanded','false')}
  async function visaLayout(overlayId){const min=++tur;knapp.textContent='Dölj layout';knapp.setAttribute('aria-expanded','true');yta.innerHTML='<p class="ops-hjalp">Hämtar layouten…</p>';
    try{const d=await root.VyraAuth.api('/api/admin/kunder/'+encodeURIComponent(id)+'/layout'+(overlayId?'?overlay='+encodeURIComponent(overlayId):''));if(min!==tur)return;
      if(!d.overlay){yta.innerHTML='<p class="ops-hjalp">Kunden har ingen sparad layout ännu.</p>';return}
      const ws=d.widgetar||[],dolda=ws.filter(w=>w.dold).length;
      const valj=d.overlays.length>1?`<label class="kund-layoutval">Layout<select id="kundLayoutVal">${d.overlays.map(o=>`<option value="${esc(o.id)}"${o.id===d.overlay.id?' selected':''}>${esc(o.name)} · ${esc(o.antal)} widgetar</option>`).join('')}</select></label>`:'';
      const src='studio.html?'+new URLSearchParams({overlay:'1',kundvy:id,kundlayout:d.overlay.id});
      yta.innerHTML=`<div class="kund-layouthuvud"><b>${esc(d.overlay.name)}</b><small>${esc(ws.length)} widgetar${dolda?` · ${esc(dolda)} dold${dolda>1?'a':''}`:''}<span class="kund-utanfor-antal"></span> · ändrad ${esc(new Date(d.overlay.updated_at).toLocaleString('sv-SE',{dateStyle:'short',timeStyle:'short'}))}</small>${valj}</div>`
        +`<div class="kund-ram"><iframe title="Kundens layout" src="${esc(src)}" width="${OBS_BREDD}" height="${OBS_HOJD}" loading="lazy" referrerpolicy="no-referrer"></iframe></div>`
        +`<p class="ops-hjalp kund-forklaring">Så här ser kundens OBS ut i 1920 × 1080. Rutmönstret är genomskinligt, där syns kundens kamera. Widgetar som väntar på sin första händelse visas ändå, men dolda widgetar syns inte. Livehändelser visas inte, och du kan inte ändra något här.</p>`
        +(ws.length?`<ul class="kund-widgetar">${ws.map(w=>`<li data-id="${esc(w.id)}"${w.dold?' class="dold"':''}><span>${esc(widgetnamn(w))}</span>${w.dold?'<em class="markering">Dold, syns inte i OBS</em>':''}</li>`).join('')}</ul>`:'<p class="ops-hjalp">Layouten har inga widgetar.</p>');
      const ram=yta.querySelector('.kund-ram'),frame=ram.querySelector('iframe');const skala=()=>{const k=ram.clientWidth/OBS_BREDD;frame.style.transform=`scale(${k})`;ram.style.height=Math.round(OBS_HOJD*k)+'px'};skala();
      iakttagare?.disconnect();iakttagare=typeof ResizeObserver==='function'?new ResizeObserver(skala):null;iakttagare?.observe(ram);
      /* UTANFÖR BILDEN. OBS visar bara 1920 x 1080. En widget som ritas helt eller delvis utanför syns
         inte i sändningen, och i ramen ser det ut som att den saknas. När kundvyn ritat klart mäts varje
         widget (data-id, samma id som i layouten) och raden i listan märks. Bara läsning i ramen. */
      frame.addEventListener('load',()=>{let forsok=0;const mat=()=>{if(min!==tur)return;let doc;try{doc=frame.contentDocument}catch{return}const lage=doc?.documentElement?.dataset.kundvy;
        if(lage!=='klar'){if(lage!=='fel'&&++forsok<40)setTimeout(mat,500);return}
        setTimeout(()=>{if(min!==tur)return;let utanfor=0;yta.querySelectorAll('.kund-widgetar li:not(.dold)').forEach(li=>{const el=[...doc.querySelectorAll('.widget[data-id]')].find(e=>e.dataset.id===li.dataset.id);if(!el)return;const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
          const helt=r.right<=0||r.bottom<=0||r.left>=OBS_BREDD||r.top>=OBS_HOJD,delvis=!helt&&(r.left<-2||r.top<-2||r.right>OBS_BREDD+2||r.bottom>OBS_HOJD+2);if(!helt&&!delvis)return;
          utanfor++;const em=document.createElement('em');em.className='markering';em.textContent=helt?'Utanför bilden, syns inte i OBS':'Delvis utanför bilden';li.classList.add('utanfor');li.append(em)});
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
      svar.innerHTML=`<div class="kund-huvud"><h3>${esc(d.kund.tiktok||d.kund.namn||d.kund.epost)}</h3><small>${esc(d.kund.epost)} · kollat ${esc(nar)}</small></div>`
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
