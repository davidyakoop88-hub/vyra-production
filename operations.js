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
        +`<div class="kund-knappar"><button type="button" id="kundOmstart"${s.niva==='ok'?' class="andra"':''}${d.kanStartaOm?'':' disabled'}>Starta om kopplingen</button><button type="button" class="andra" id="kundUppdatera">Kolla igen</button><span id="kundNot" role="status">${esc(not)}</span></div><p class="ops-hjalp kund-forklaring">Omstarten kopplar VYRA till kundens sändning på nytt. Layouten och kontot ändras inte.</p>`;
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
