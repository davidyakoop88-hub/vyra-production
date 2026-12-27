// HEM (2026-12-02, David godkände mockupen "studio-j"). Ersätter Översiktens innehåll.
//
// EN REGEL BÄR SIDAN: bara riktiga källor. Allt som står här finns redan i studion —
//   * hälsningen och namnet: samma text som sidhuvudets #title
//   * LIVE eller inte: VyraLive.tillstand() (samma som LIVE-kontroll och sidomenyns röda prick)
//   * kopplingarna: state.tiktok, VYRA Desktop (?desktop=1 eller lokala servern), widgetantalet
//   * scenerna: Actions i Action & Event, och scenens hjärtslag (action-scenes.js, < 6 s = online)
//   * widgetarna: state.widgets, med samma namn som lagerlistan (liveLayerName)
//   * Just nu: LIVE-kontrollens egen händelselista (VyraLiveControl.getSnapshot)
//   * historiken och toppgivarna: /stats, ritat av blocken längre ner i den här filen
// Saknas en källa står ett ärligt tomläge, aldrig en siffra som ser ut som ett resultat.
//
// Telefonen till höger är startsidans demo (studio.html?overlay=1&demo=1): VYRA:s riktiga widgetar
// med påhittade tittare, därför etiketten EXEMPEL. Demoläget stänger lagring och nätverk, så den
// kan aldrig se ut som en riktig OBS-källa. Den laddas inte under en LIVE (datorn behöver kraften
// till sändningen) och inte på telefon.
//
// Klasserna .home-welcome, .live-status, [data-toppgivare], [data-alltime*], [data-historikgivare]
// och .sd-krav bär prov och hämtningslogik nedan — de står kvar med samma innebörd.
const hemEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hemTal = n => Number(n || 0).toLocaleString('sv-SE');

function hemLive() {
  try {
    const t = window.VyraLive && window.VyraLive.tillstand && window.VyraLive.tillstand();
    // connector === 'ansluten' betyder att TikTok-LIVE:n levererar händelser (live-client.js
    // byggLiveTillstand), INTE att VYRA Desktop är igång. Förut lästes den som Desktop, så Hem kunde
    // visa "VYRA Desktop igång" bredvid TikTok "Koppla" under en LIVE i webbläget. Desktop är igång när
    // studion körs mot den lokala servern (lage 'desktop') och den svarar.
    return {
      live: !!t && t.live === 'aktiv',
      tiktokLive: !!t && t.connector === 'ansluten',
      konto: (t && t.konto) || '',
      desktopIgang: !!t && t.lage === 'desktop' && !(t.server && t.server.varning)
    };
  } catch (_) { return { live: false, tiktokLive: false, konto: '', desktopIgang: false } }
}
const hemDesktop = () => /(?:^|[?&])desktop=1(?:&|$)/.test(location.search);

// Studions standardnamn när inget konto gett ett namn ("Streamer" i session-state.js, "Konto" i
// studio.html, "VYRA-konto" i account-profile.js). Hem skrev "God kväll, Streamer" till någon som
// aldrig hetat så (granskningen 2026-12-03, femte varvet). Bara visningen: ett inloggat konto vars
// namn råkar vara ett av orden visas som vanligt.
const HEM_PLATSHALLARE = ['Streamer', 'Konto', 'VYRA-konto'];
function hemRiktigtNamn(namn) {
  const n = String(namn || '').trim();
  if (!n || !HEM_PLATSHALLARE.includes(n)) return n;
  try {
    const u = window.VyraAuth?.currentUser?.();
    if (u && (u.displayName || u.display_name) === n) return n;
  } catch (_) {}
  return '';
}
window.VyraHemNamn = hemRiktigtNamn;

function hemHalsning() {
  const titel = (document.getElementById('title')?.textContent || '').trim();
  const m = titel.match(/^(God (?:morgon|dag|kväll|natt)),\s*(.+)$/);
  if (m) return { halsning: m[1], namn: hemRiktigtNamn(m[2]) };
  const h = new Date().getHours();
  return { halsning: h < 5 ? 'God natt' : h < 10 ? 'God morgon' : h < 18 ? 'God dag' : 'God kväll', namn: '' };
}

function hemAE() {
  let o = {};
  try { o = JSON.parse((window.VyraSessionState?.readExtra?.('vyra-action-event-v2')) ?? localStorage.getItem('vyra-action-event-v2') ?? '{}') || {} } catch (_) {}
  return { actions: Array.isArray(o.actions) ? o.actions : [], events: Array.isArray(o.events) ? o.events : [] };
}

function hemScener(ae) {
  const anvanda = [...new Set(ae.actions.map(a => Number(a.scene && a.scene.number) || 1))].sort((a, b) => a - b);
  const nummer = anvanda.length ? anvanda : [1];
  return nummer.map(n => {
    let senast = 0;
    try { senast = Number(localStorage.getItem('vyra-scene-heartbeat-' + n) || 0) } catch (_) {}
    return { n, online: Date.now() - senast < 6000, actions: ae.actions.filter(a => (Number(a.scene && a.scene.number) || 1) === n).length };
  });
}

const HEM_TRIGGER = { gift: 'Gåva', giftCombo: 'Gåvokombo', follow: 'Ny följare', member: 'Ny medlem', likes: 'Likes', share: 'Delning', level: 'Level up', battle: 'Battle', chat: 'Chatt', chatCommand: 'Chattkommando', join: 'Går med', superfan: 'Super Fan', firstActivity: 'Första aktiviteten', giftCoins: 'Minsta coin-värde', subscriberEmote: 'Subscriber-emote', fanSticker: 'Fan Club-sticker', knapp: 'Stream Deck-knapp' };

function hemRegler(ae) {
  const rader = ae.events.slice(0, 4).map(e => {
    const t = e.advancedTrigger || e.trigger || '';
    const varde = e.triggerValue ? String(e.triggerValue) : '';
    const action = ae.actions.find(a => a.id === e.actionId);
    const namn = (t === 'gift' || t === 'giftCombo') && varde ? varde : (HEM_TRIGGER[t] || t || 'Event');
    const gor = action ? (action.name || 'Namnlös Action') : 'Ingen Action vald';
    const scen = action && action.scene && action.scene.number ? ` · Scen ${hemEsc(action.scene.number)}` : '';
    return `<li class="${e.enabled === false ? 'av' : ''}"><b>${hemEsc(namn)}</b><p>${hemEsc(gor)}${scen}</p><span>${e.enabled === false ? 'Avstängd' : 'På'}</span></li>`;
  });
  if (!rader.length) {
    return `<p class="hem-tom" data-tom="hem-regler">Inga Events ännu. Ett Event bestämmer vad en gåva, en följare eller en knapp ska starta.</p>`;
  }
  const fler = ae.events.length - rader.length;
  return `<ul class="hem-regler">${rader.join('')}</ul>${fler > 0 ? `<p class="hem-not">och ${fler} till</p>` : ''}`;
}

function hemWidgetar() {
  const alla = Array.isArray(state.widgets) ? state.widgets : [];
  if (!alla.length) {
    return `<p class="hem-tom" data-tom="hem-widgetar">Här hamnar designerna du väljer i galleriet. Du ser också om var och en syns i sändningen.</p>`;
  }
  const namn = w => { try { return typeof liveLayerName === 'function' ? liveLayerName(w) : (w.name || w.type) } catch (_) { return w.name || w.type || 'Widget' } };
  const rader = alla.slice(0, 8).map(w => `<li class="${w.hidden ? 'dold' : ''}"><b>${hemEsc(namn(w))}</b><span>${w.hidden ? 'Dold i sändningen' : 'Syns i sändningen'}</span></li>`);
  const fler = alla.length - rader.length;
  return `<ul class="hem-widgetlista">${rader.join('')}</ul>${fler > 0 ? `<p class="hem-not">och ${fler} till i Layout</p>` : ''}`;
}

const HEM_LIVE_TYP = { gift: 'skickade', follow: 'började följa', like: 'gillade', likes: 'gillade', share: 'delade', member: 'gick med', subscribe: 'prenumererar', chat: 'skrev' };
function hemFlode() {
  let ev = [];
  try { ev = (window.VyraLiveControl?.getSnapshot?.().events || []).slice(0, 6) } catch (_) {}
  if (!ev.length) return `<p class="hem-tom" data-tom="hem-flode">Inget har kommit in än. Gåvor, följare och delningar dyker upp här i den ordning de händer.</p>`;
  return `<ul class="hem-flode">${ev.map(e => {
    const typ = String(e.type || e.event || '').toLowerCase();
    const vem = e.username || e.name || 'någon';
    const vad = typ === 'gift' ? `${e.giftName || 'en gåva'}${Number(e.count) > 1 ? ' ×' + hemTal(e.count) : ''}` : '';
    const tid = e._receivedAt ? new Date(e._receivedAt).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
    return `<li><time>${hemEsc(tid)}</time><span><b>${hemEsc(vem)}</b> ${hemEsc(HEM_LIVE_TYP[typ] || typ)} ${hemEsc(vad)}</span></li>`;
  }).join('')}</ul>`;
}

window.hemFlodeHtml = hemFlode;

// NYTT SOM LEVANDE WIDGETAR (David 2026-12-06: "widget där nere ska de inte vara bild, de ska vara
// fungerande"). Nyheter med `demo` (studio-meny.js NYTT) visas i en ram med demoläget
// (studio.html?overlay=1&demo=1&nytt=1, vyra-demo.js VISNINGAR): widgeten körs på riktigt och får
// händelser i en lugn takt. Ramen visar en nyhet i taget; listan bredvid väljer vilken, och utan
// klick går Hem vidare till nästa nyhet med jämna mellanrum (studio-natt.js). Vilken nyhet som
// visas står i window.VyraHemNytt, så att en omritning av Hem behåller den.
const hemNyttDatum = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }).replace('.', '') } catch (_) { return d } };
window.hemNyttDatum = hemNyttDatum;
function hemNyttLista() {
  const nytt = (window.VyraMeny && Array.isArray(window.VyraMeny.NYTT)) ? window.VyraMeny.NYTT : [];
  return nytt.filter(n => n && n.demo).slice(0, 3);
}
window.hemNyttLista = hemNyttLista;

// HJÄLPRUTAN för den som är ny (David 2026-12-27, godkänd bild): sex saker man vill göra, var och en öppnar
// rätt sida. Målen läses av ga() i studio-natt.js. Under LIVE visas den inte.
const HEM_HJALP = [
  ['Visa vem som ger mest', 'Topplista på skärmen', 'widget:catalog:ranking:templateTopCoins:voltage'],
  ['Ha ljud när någon ger en gåva', 'Välj gåva och ljud', 'extra:soundAlerts'],
  ['Sätta ett mål', 'Följare, hjärtan eller diamanter', 'widget:catalog:socialgoal:followers:crown-orbit:circle'],
  ['Få chatten uppläst', 'Välj röst och språk', 'extra:ttsChat'],
  ['Tacka tittare automatiskt', 'Chatboten skriver åt dig i VYRA Desktop', 'extra:chatbot'],
  ['Lägga in VYRA i LIVE Studio', 'Steg för steg', 'livestudio'],
];
function hemHjalp() {
  return `<section class="hem-hjalp" aria-labelledby="hemHjalpRubrik"><h3 id="hemHjalpRubrik">Vad vill du göra?</h3><p>Välj, så öppnar vi rätt sida.</p>
    <div class="hem-hjalp-val">${HEM_HJALP.map(([namn, besk, mal]) => `<button type="button" data-hem-ga="${mal}"><span><b>${namn}</b><small>${besk}</small></span><i aria-hidden="true">›</i></button>`).join('')}</div>
  </section>`;
}

function hemNytt() {
  const lista = hemNyttLista();
  if (!lista.length) return '';
  const val = window.VyraHemNytt = window.VyraHemNytt || { i: 0 };
  const i = Math.min(Math.max(0, val.i | 0), lista.length - 1);
  const visad = lista[i];
  return `<section class="hem-nytt" aria-labelledby="hemNyttRubrik">
    <div class="hem-nytt-bild hem-nytt-levande" data-hem-nytt-skarm>
      <iframe data-hem-nytt-ram data-src="studio.html?overlay=1&amp;demo=1&amp;nytt=1" data-visa="${hemEsc(visad.demo)}" title="Exempel på VYRA:s widgetar" tabindex="-1"></iframe>
      <span class="hem-nytt-live" aria-hidden="true">LIVE-EXEMPEL</span></div>
    <div class="hem-nytt-text"><span class="hem-etikett" data-hem-nytt-datum>Nytt · ${hemEsc(hemNyttDatum(visad.datum))}</span><h3 id="hemNyttRubrik" data-hem-nytt-namn>${hemEsc(visad.namn)}</h3><p data-hem-nytt-besk>${hemEsc(visad.text)}</p>
      <button type="button" class="hem-knapp" data-hem-nytt>Läs allt nytt</button></div>
    <ul class="hem-nytt-fler">${lista.map((n, k) => `<li><button type="button" data-hem-nytt-val="${k}" aria-pressed="${k === i}"><span class="hem-nytt-prick" aria-hidden="true"></span><span><b>${hemEsc(n.namn)}</b><small>${hemEsc(hemNyttDatum(n.datum))}</small></span></button></li>`).join('')}</ul>
  </section>`;
}

// Det KOPPLADE kontot först. state.tiktok är namnet som en gång skrevs för hand och ligger kvar i
// layouten: den som verifierat ett nytt konto såg det gamla här (David 2026-12-22).
const hemTiktok = konto => String(konto || state.tiktok || '').replace(/^@/, '');
function hemTiktokChip() {
  const { tiktokLive, konto } = hemLive(), namn = hemTiktok(konto), pa = namn || tiktokLive;
  const text = namn ? '@' + namn : tiktokLive ? 'sänder' : '';
  return `<span class="${pa ? 'pa' : 'av'}" data-hem-tiktok><i></i><b>TikTok</b>${text ? `<em>${hemEsc(text)}</em>` : ''}${pa ? '' : '<button type="button" data-hem-anslut>Anslut</button>'}</span>`;
}
// Bara kortet byts: en omritad vy hade laddat om telefonen och Nytt.
addEventListener('vyra-live-tillstand', () => {
  const kort = document.querySelector('#view [data-hem-tiktok]');
  if (kort) kort.outerHTML = hemTiktokChip();
});

window.VyraPremiumHome = home = function () {
  const { live, konto, desktopIgang } = hemLive();
  const desk = hemDesktop();
  const tiktok = hemTiktok(konto);
  const widgetAntal = Array.isArray(state.widgets) ? state.widgets.length : 0;
  const synliga = Array.isArray(state.widgets) ? state.widgets.filter(w => !w.hidden).length : 0;
  const { halsning, namn } = hemHalsning();
  const ae = hemAE();
  const scener = hemScener(ae);
  const online = scener.filter(s => s.online).length;
  const idag = new Date().toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' });
  const initial = (namn || 'V').trim().charAt(0).toUpperCase();

  // Overlay-raden ändras med widgetantalet (tests/browser/forsta-motet.browser.test.js) och påstår
  // aldrig något om OBS som ingen modul vet.
  // Utan widgetar: en mening, inte tillståndsordet "tom" (granskningen 2026-12-03, fjärde varvet).
  const overlayText = widgetAntal ? `${widgetAntal} ${widgetAntal === 1 ? 'widget' : 'widgetar'}` : 'inga widgetar ännu';
  const desktopText = desk ? 'den här datorn' : desktopIgang ? 'igång' : '';
  const chip = (klass, titel, text, knapp) => `<span class="${klass}"><i></i><b>${titel}</b>${text ? `<em>${hemEsc(text)}</em>` : ''}${knapp || ''}</span>`;

  let rubrik, text, cta;
  if (live) {
    // Granskningen 2026-12-03: alla rubriker följde samma formel (hälsning, komma, radbrytning,
    // namn). Live är nu bara det som gäller, på en rad; hälsningen offline står också på en rad.
    rubrik = 'Du är live';
    text = `${synliga ? `${synliga} ${synliga === 1 ? 'widget syns' : 'widgetar syns'} i sändningen.` : 'Inga widgetar syns i sändningen just nu.'} Provgåvor är avstängda tills du slutar sända.`;
    cta = `<button type="button" class="hem-knapp rosa stor" data-hem-ga="extra:liveControl">Öppna LIVE-kontroll</button><p>Där ser du varje händelse och vad den startade.</p>`;
  } else if (!widgetAntal) {
    rubrik = `${hemEsc(halsning)}${namn ? ', ' + hemEsc(namn) : ''}`;
    // Att overlayn saknar widgetar sägs EN gång, i kopplingsraden nedan. Ingressen säger vad man gör åt det.
    text = 'Välj en design i galleriet och lägg overlay-länken i OBS, så syns den i din nästa LIVE.';
    cta = `<button type="button" class="hem-knapp rosa stor" data-hem-ga="view:overlay">Öppna galleriet</button><p>Över hundra designer: topplistor, mål, notiser och effekter.</p>`;
  } else {
    // Gåvorna kommer via molnet även utan VYRA Desktop (startsidan: Desktop behövs bara för
    // OBS-scenstyrning, Stream Deck och backup). Därför är nästa steg TikTok, inte en nedladdning;
    // Desktop erbjuds i kopplingsraden nedan.
    rubrik = `${hemEsc(halsning)}${namn ? ', ' + hemEsc(namn) : ''}`;
    text = `Overlayn har ${widgetAntal} ${widgetAntal === 1 ? 'widget' : 'widgetar'}. Starta LIVE:n i TikTok, så hämtar VYRA gåvorna därifrån.`;
    cta = tiktok
      ? `<button type="button" class="hem-knapp rosa stor" data-hem-ga="extra:liveControl">Öppna LIVE-kontroll</button><p>Där ser du att gåvorna kommer fram.</p>`
      : `<button type="button" class="hem-knapp rosa stor" data-hem-anslut>Anslut TikTok</button><p>Kontot du går live med.</p>`;
  }

  // Under LIVE tar "Just nu" telefonens plats bredvid hälsningen: det är det man vill se medan man
  // sänder, och högerhalvan stod annars tom.
  const justNu = `<section class="hem-panel hem-nu"><div class="hem-rubrik"><h3>Just nu</h3><span>Senaste först</span></div><div data-hem-flode>${hemFlode()}</div></section>`;
  const telefon = live ? justNu : `<div class="hem-telefon" aria-hidden="true"><div class="hem-telefon-skal"><div class="hem-skarm">
      <iframe data-hem-ram data-src="studio.html?overlay=1&amp;demo=1" title="Exempel på VYRA:s widgetar" tabindex="-1"></iframe>
      <ul class="hem-telefon-chatt" data-hem-chatt></ul><div class="hem-telefon-botten"><span>Säg något …</span></div>
      <span class="hem-telefon-etikett">EXEMPEL</span>
      <div class="hem-telefon-topp" data-hem-topp hidden><span class="hem-tt-avatar"></span><span class="hem-tt-namn"><b>@dinkanal</b><small>LIVE nu</small></span><span class="hem-tt-live">LIVE</span></div></div></div></div>`;

  return `<section class="home-welcome hem-topp${live ? ' hem-live' : ''}">
    <div class="hem-halsning">
      <div class="hem-vem"><span class="hem-bild" aria-hidden="true">${hemEsc(initial)}</span><span>${hemEsc(idag.charAt(0).toUpperCase() + idag.slice(1))}</span></div>
      <h2>${rubrik}</h2>
      <p class="hem-ingress">${text}</p>
      <div class="hem-cta">${cta}</div>
      <div class="live-status hem-koppl">
        ${hemTiktokChip()}
        ${chip(desk || desktopIgang ? 'pa' : 'av', 'VYRA Desktop', desktopText, desk || desktopIgang ? '' : '<button type="button" data-ladda-desktop>Ladda ner</button>')}
        ${chip(widgetAntal ? 'pa' : 'av', 'Overlay', overlayText, widgetAntal ? '' : '<button type="button" data-hem-ga="view:overlay">Välj</button>')}
        ${chip(online ? 'pa' : 'av', 'OBS', online ? `${online} ${online === 1 ? 'scen öppen' : 'scener öppna'}` : 'ingen scen öppen')}
      </div>
    </div>
    ${telefon}
  </section>
  ${live ? '' : hemHjalp() + hemNytt()}
  <div class="hem-rutnat">
    <div class="hem-kol">
      <section class="hem-panel card alltime" data-alltime>
        <div class="hem-rubrik alltime-head">
          <h3>Din historik</h3>
          <div class="alltime-periods" role="group" aria-label="Period" hidden>
            ${[['all', 'All tid'], ['90d', '90 dagar'], ['30d', '30 dagar'], ['7d', '7 dagar']]
              .map(([v, etikett], i) => `<button type="button" data-alltime-period="${v}"${i === 0 ? ' class="vald"' : ''}>${etikett}</button>`).join('')}
          </div>
        </div>
        <div class="alltime-stats" hidden>
          ${[['Diamanter', 'diamonds'], ['Gåvor', 'gifts'], ['Likes', 'likes']]
            .map(([etikett, nyckel]) => `<div><strong data-alltime-stat="${nyckel}"></strong><small>${etikett}</small></div>`).join('')}
        </div>
        <div class="historikgivare" data-historikgivare hidden>
          <h4>Dina toppgivare <span>sedan start</span></h4>
          <ol class="historikgivare-lista"></ol>
        </div>
        <p data-alltime-note data-tom="oversikt-historik">Hämtar din historik…</p>
      </section>
      <section class="hem-panel">
        <div class="hem-rubrik"><h3>Dina trognaste givare</h3><span>sedan start</span></div>
        <div class="toppgivare" data-toppgivare>
          <small class="toppgivare-rubrik">Dina toppgivare <span>sedan start · uppdateras under LIVE</span></small>
          <div class="toppgivare-rad toppgivare-skelett" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
          <p class="toppgivare-tom" data-tom="oversikt-toppgivare">Hämtar dina toppgivare…</p>
        </div>
      </section>
      ${hemStreamDeck()}
    </div>
    <div class="hem-kol">
      <section class="hem-panel">
        <div class="hem-rubrik"><h3>Dina widgetar</h3><button type="button" class="hem-knapp liten" data-hem-ga="layout">Öppna Layout</button></div>
        ${hemWidgetar()}
      </section>
      <section class="hem-panel">
        <div class="hem-rubrik"><h3>Scener</h3><span>Varje scen har en egen länk till OBS</span></div>
        <ul class="hem-scener">${scener.map(s => `<li class="${s.online ? 'on' : ''}"><b>Scen ${s.n}</b><span>${s.online ? 'Öppen i OBS' : 'Inte öppnad i OBS ännu'}</span><small>${!s.actions ? 'Inga Actions kopplade' : s.actions === 1 ? '1 Action kopplad' : s.actions + ' Actions kopplade'}</small></li>`).join('')}</ul>
      </section>
      <section class="hem-panel">
        <div class="hem-rubrik"><h3>Action &amp; Event</h3><button type="button" class="hem-knapp liten" data-hem-ga="extra:actions">Alla regler</button></div>
        ${hemRegler(ae)}
      </section>
    </div>
  </div>`;
};

// Stream Deck-guiden står kvar ord för ord, men hopfälld: den är en guide man läser en gång, inte
// något man behöver se varje gång man öppnar studion.
function hemStreamDeck() {
  return `<section class="hem-panel card streamdeck-card">
    <div class="hem-rubrik sd-head"><h3>Stream Deck</h3><span class="sd-badge">eller din telefon</span></div>
    <p class="sd-intro">Med en fysisk knapp kör du dina Actions utan att växla fönster. Har du ingen Stream Deck räcker telefonen med appen <b>Stream Deck Mobile</b>.</p>
    <details class="hem-detaljer"><summary>Så kopplar du knapparna</summary>
<div class="sd-steg">
      <article>
        <b class="sd-nr">1</b>
        <h4>Installera Stream Deck</h4>
        <p>Ladda ner Elgatos program till datorn. Kör du från telefonen behövs programmet ändå —
           knapparna visas på telefonen men körs på datorn.</p>
      </article>
      <article>
        <b class="sd-nr">2</b>
        <h4>Öppna VYRA Desktop — eller hämta pluginet</h4>
        <p>Pluginet följer med appen och läggs på plats automatiskt vid start — även om du
           installerade Stream Deck efteråt. Starta om Stream Deck en gång, så dyker
           <b>VYRA</b> upp bland åtgärderna. Utan Desktop: ladda ner pluginet på sidan
           <b>Stream Deck</b> och skriv in en parkopplingskod därifrån.</p>
      </article>
      <article>
        <b class="sd-nr">3</b>
        <h4>Ge knappen en nyckel</h4>
        <p>Dra in <b>Kör Action</b> på en knapp och skriv en nyckel, t.ex. <code>scen-1</code>.
           Nyckeln är knappens namn — en egen per knapp.</p>
      </article>
      <article>
        <b class="sd-nr">4</b>
        <h4>Peka ett Event på knappen</h4>
        <p>Skapa ett Event i <b>Action &amp; Event</b>, välj triggern <b>Manuell knapp</b> och
           matcha mot samma nyckel. Eventet väljer sedan vilken Action som spelas och i vilken scen.</p>
      </article>
    </div>

    <div class="sd-krav">
      <h4>Tre saker måste vara på plats när du trycker</h4>
      <ul>
        <li><b>VYRA Desktop igång — eller molnkoden inlagd.</b> Med Desktop pratar knappen med appen på
            din egen dator, utan omväg via internet. Utan Desktop går trycket via molnet med en
            parkopplingskod från sidan <b>Stream Deck</b>.</li>
        <li><b>OBS-källan öppen</b> för scenen. Actions spelas i overlay-utgången, inte i Studion.
            Trycker du med bara Studion framme händer ingenting, och det är med flit.</li>
        <li><b>Eventet aktivt.</b> Av/på sitter på Eventet, inte på Actionen — samma Action kan
            återanvändas av flera Events.</li>
      </ul>
      <p class="sd-not">Knappen visar själv om det gick: <b>✓</b> när VYRA tog emot trycket,
         <b>✗</b> när appen inte svarade.</p>
    </div>
    </details>
  </section>`;
}


if (typeof view !== 'undefined' && view === 'home') render();

// ---- Livedata i Command Center ----------------------------------------------------------------
//
// Korten var 61 rader statisk markup — ett streck och "Visas under riktig LIVE" — utan att nagot
// nagonsin matat dem. Det har ar matningen, ett kort i taget.
//
// KORT-tabellen ar hela monstret. Ett nytt kort ar en rad, inte ett nytt block: vilka eventtyper
// det lyssnar pa och vilket falt som bar vardet. Allt annat — batchning, ateruppritning, teardown —
// delas.
//
// VARFOR JUST DE HAR FALTEN
//
//   viewers  viewer.count       TikTok skickar rummets aktuella antal
//   likes    likes.points       TikToks egen totalLikeCount for rummet
//
// Bada ar OGONBLICKSVARDEN som TikTok redan raknat. Kortet summerar alltsa aldrig sjalvt, och
// behover darfor inte besluta nagot tidsfonster eller skydda sig mot dubbelrakning vid
// ateranslutning. For likes finns aven faltet "count" (likes i den enskilda skuren) — det anvands
// med flit INTE, eftersom en egen summering hade krävt ett beslut om nollstallning mellan
// sandningar och skydd mot dubbelrakning.
//
// TVA STAVNINGAR for likes: bada bryggorna skickar typen "likes", molnets event-bus aliasar den
// till "like" (server/event-bus.js:6) men desktopvagen gar utan det aliaset. Kortet lyssnar pa bada
// — det ar exakt den sortens glapp som gjort fyra widgetar tysta tidigare.
//
// TRE REGLER ur arkitekturkontraktet:
//
//   1. ALDRIG render() harifran. render() satter viewRoot.innerHTML och river darmed hela vyn.
//      Bara ett textContent pa en nod byts.
//   2. Batchat via requestAnimationFrame. Uppmatt: 200 events i rad ger 4 DOM-mutationer, inte 200.
//   3. Teardown pa vyra-session-ended. Ingen lyssnare far overleva en utloggning eller ett kontobyte.
//
// Vardena lever bara i minnet. De ska inte overleva en omladdning, och tokenlaget (?access=) far
// aldrig skriva nagot — darfor ror den har vagen inte session-state.js alls.
// Raden med de fem som gett mest ritas ur SERVERN av historik-blocket nedan. Det har blocket
// lyssnar bara pa liveflodet och ber om en ny hamtning nar en gava kommit in. Funktionen
// tilldelas av historik-blocket; fram till dess ar den tyst.
let uppdateraToppgivareSnart = () => {};

(function () {
  // ---- LIVEFLODET -> TOPPGIVARRADEN ----------------------------------------------------------
  //
  // RADEN HOLL EN EGEN SUMMERING I MINNET 2026-08-20 -> 2026-10-10: en Map per givare som fylldes
  // av `vyra-live-event` och tomdes vid omladdning. Uppmatt i sandningen 2026-10-09: bryggan
  // vidarebefordrade 295 gavor, servern skrev 869 gavor och 98 073 diamanter till gifter_totals,
  // och raden i Davids Studio stod kvar som fem tomma platshallare hela kvallen. En rad som bara
  // lever i en oppen, synlig flik medan sandningen pagar, och som toms av varje omladdning,
  // flikfrysning och vybyte, ar i praktiken alltid tom — och servern hade redan hela svaret.
  //
  // Nu ritas raden ur /stats (gifter_totals, sedan start) av historik-blocket nedan. En gava i
  // liveflodet ber bara om en ny hamtning. EN sanning, ingen summering pa klienten: ingen
  // dubbelrakning vid ateranslutning, inget tidsfonster att besluta, inget som gar forlorat nar
  // fliken laddas om. Diamanter, inte intakt — samma skal som forut: kursen varierar, och ett
  // fel belopp i kronor ar ett fortroendeproblem som inte gar att laga i efterhand.
  //
  // LIVE PULSE-kortet som bodde har (egen handelsebuffert, atta rader) ar borttaget 2026-10-10
  // pa Davids ord. Lyssnaren sitter kvar pa MODULNIVA: den ska finnas fran forsta skriptraden,
  // inte forst nar Oversikten ritas (tests/premiumpaket-laddning.test.js).
  let levande = true;

  addEventListener('vyra-live-event', event => {
    if (!levande) return;
    const data = event.detail || {};
    const typ = String(data.type || data.event || '').toLowerCase();
    if (typ !== 'gift') return;
    // Gavan har just skrivits till gifter_totals pa servern (stream-stats.js skriver per event).
    // Raden hamtas om — en gang per skur, inte en gang per gava. Vardet laggs ALDRIG till har:
    // en trasig gava hade annars okat en summa for resten av sessionen, och ett medvardsrum
    // (tillVarden:false) ar serverns sak att sortera.
    uppdateraToppgivareSnart();
  });

  // Teardown pa vyra-session-ended: ingen hamtning far overleva en utloggning eller ett kontobyte.
  addEventListener('vyra-session-ended', () => { levande = false });
})();

// ---- TOTALT: historiken från servern -----------------------------------------------------------
//
// Davids invändning, ordagrant: "meningen med fram sidan skulle vissa mig så inte när man är live få
// det info". Korten ovanför mäter sessionen och står på "—" när man inte sänder. Den här raden är
// summorna som överlever en omladdning — server/stats-read.js över de tre aggregattabellerna.
//
// EGNA NODER, ALDRIG KORTENS. Live-vägen patchar korten under sändning. Delade de noder skulle de
// två skriva över varandra och siffran betyda olika saker beroende på när man tittar.
(function () {
  const PERIODER = new Set(['all', '90d', '30d', '7d']);
  let period = 'all';
  let levande = true;
  // Ökas vid varje hämtning: ett långsamt svar på en gammal period får inte skriva över ett nyare.
  let generation = 0;

  const nummer = n => Number(n || 0).toLocaleString('sv-SE');

  function skriv(stat, varde) {
    const nod = document.querySelector(`[data-alltime-stat="${stat}"]`);
    if (nod) nod.textContent = varde;
  }
  // SIFFRORNA SYNS FÖRST NÄR DE ÄR SANNA (granskningen 2026-12-03, tredje varvet). Markupen bar tre
  // "—" som stod kvar utan konto och medan historiken hämtades: de såg ut som något ofärdigt.
  // Raden och periodknapparna är dolda tills servern svarat; utan svar står bara meningen under.
  // Ett svar med nollor visar nollor — det är sant för ett konto utan sändningar.
  function visaSiffror(ja) {
    for (const sel of ['[data-alltime] .alltime-stats', '[data-alltime] .alltime-periods']) {
      const nod = document.querySelector(sel);
      if (nod) nod.hidden = !ja;
    }
  }
  function notera(text) {
    const nod = document.querySelector('[data-alltime-note]');
    if (nod) nod.textContent = text;
  }

  // ---- TOPPGIVARRADEN: de fem som gett mest, ur servern --------------------------------------
  //
  // Raden overst pa sidan ritas HAR, ur samma /stats-svar som totalsummorna — se live-blocket
  // ovan for varfor den inte langre summerar sjalv. Den foljer INTE periodknapparna:
  // gifter_totals bar livstidssummor per givare och inga summor per dag, sa raden ritas bara om
  // nar svaret galler perioden 'all'. Rubriken sager "sedan start" rakt ut.
  //
  // RADERNA BAR ANVANDARDATA FRAN TIKTOK: visningsnamn och avatar-URL. Allt byggs darfor med
  // createElement och textContent — aldrig innerHTML. Bara http(s)-avatarer slapps in i en <img>:
  // data:, blob: och javascript: har ingen legitim anvandning har.
  const TOPP_ANTAL = 5;
  // http(s) från TikTok, eller VYRA:s egen sparade kopia (/api/profilbild/<id>, server/profilbilder.js).
  function saker(url) { const s = String(url || ''); return /^(https?:\/\/|\/api\/profilbild\/[^/?#]+$)/i.test(s) ? s : '' }
  // 174200 -> "174.2 K", 15000 -> "15 K", 9600 -> "9.6 K". Raden rymmer fem kort, och fulla
  // siffror bryter layouten vid stora tal. EN decimal genomgaende, och en avslutande ".0" stryks.
  function kort9(n) {
    const skala = (v, suffix) => v.toFixed(1).replace(/\.0$/, '') + ' ' + suffix;
    if (n >= 1e6) return skala(n / 1e6, 'M');
    if (n >= 1e3) return skala(n / 1e3, 'K');
    return String(Math.round(n));
  }
  // Tomlaget i raden. Skelettet ar ett LADDNINGSTECKEN och doljs sa fort servern svarat — fem
  // andande platshallare over "inga gavor annu" hade sett ut som att nagot fortfarande hamtas.
  function toppgivareText(rad, text, { skelettBort = false } = {}) {
    const tom = rad.querySelector('.toppgivare-tom');
    if (tom) { tom.textContent = text; tom.hidden = false }
    if (skelettBort) { const s = rad.querySelector('.toppgivare-skelett'); if (s) s.hidden = true }
  }
  function malaToppgivare(data) {
    if (period !== 'all') return;
    const rad = document.querySelector('[data-toppgivare]');
    if (!rad) return;                        // annan vy — inte ett fel
    if (data.fel) {
      // En rad som redan ritats star kvar med sina siffror; bara ett tomt lage far felet.
      if (!rad.querySelector('.toppgivare-kort')) toppgivareText(rad, 'Kunde inte hämta toppgivarna just nu. Raden hämtas om vid nästa försök.', { skelettBort: true });
      return;
    }
    const givare = (Array.isArray(data.toppGivare) ? data.toppGivare : [])
      .map(g => ({ namn: String(g && g.namn || 'Okänd'), avatar: saker(g && g.avatar),
        diamanter: Math.max(0, Math.round(Number(g && g.diamonds) || 0)) }))
      .filter(g => g.diamanter > 0)
      .sort((a, b) => b.diamanter - a.diamanter)
      .slice(0, TOPP_ANTAL);
    if (!givare.length) {
      // Tomlaget ska vara ARLIGT. For ett nytt konto ar sanningen att inspelningen inte borjat,
      // inte att ingen gav nagot.
      toppgivareText(rad, data.konto
        ? 'Inga gåvor registrerade ännu — dina toppgivare visas här efter din första sändning.'
        : 'Ingen TikTok ansluten ännu. Toppgivarna börjar räknas när du sänder första gången.', { skelettBort: true });
      return;
    }
    // Andelen raknas mot ALLA diamanter sedan start (perioden ar 'all' har), aldrig mot bara de
    // fem — annars summerade raden alltid till 100 % oavsett hur manga som gett.
    const total = Math.max(Number(data.totalt && data.totalt.diamonds) || 0,
      givare.reduce((summa, g) => summa + g.diamanter, 0));
    const ny = document.createElement('div');
    ny.className = 'toppgivare-rad';
    for (const g of givare) {
      const kort = document.createElement('article');
      kort.className = 'toppgivare-kort';
      const bild = document.createElement('span');
      bild.className = 'toppgivare-avatar';
      if (g.avatar) {
        const img = document.createElement('img');
        img.src = g.avatar; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        bild.append(img);
      }
      const text = document.createElement('div');
      const namnrad = document.createElement('b');
      namnrad.textContent = g.namn;
      const varde = document.createElement('strong');
      varde.textContent = kort9(g.diamanter) + ' 💎';
      const andel = document.createElement('em');
      // Andelen rundas av HELTAL. "0 %" for nagon som faktiskt gett nagot ser ut som ett fel, sa
      // allt under en procent visas som "<1 %".
      const procent = total > 0 ? (g.diamanter / total) * 100 : 0;
      andel.textContent = '(' + (procent > 0 && procent < 1 ? '<1' : Math.round(procent)) + ' %)';
      text.append(namnrad, varde, andel);
      kort.append(bild, text);
      ny.append(kort);
    }
    // Skelettet bar klassen .toppgivare-rad med flit: forsta riktiga raden byter ut det, och en
    // senare hamtning byter ut den forra raden. Riktad DOM-patchning — aldrig render().
    const gammal = rad.querySelector('.toppgivare-rad');
    if (gammal) gammal.replaceWith(ny); else rad.append(ny);
    const tom = rad.querySelector('.toppgivare-tom');
    if (tom) tom.hidden = true;
  }


  // TOPPGIVARNA UR HISTORIKEN. Servern har returnerat dem sedan #136/#137 — topp 50 med namn,
  // avatar, gavor, diamanter och basta gava — och INGEN klient har ritat dem. Datan raknades,
  // skickades och kastades.
  //
  // RADERNA BAR ANVANDARDATA FRAN TIKTOK: visningsnamn och avatar-URL. Allt byggs darfor med
  // createElement och textContent, aldrig innerHTML — samma regel som den levande listan. Ett namn
  // som ser ut som markup ska visas som text, inte tolkas.
  //
  // ⚠️ LISTAN AR ALLTID SEDAN START, oavsett vald period. Se kommentaren vid markupen. Rubriken
  // sager det rakt ut i stallet for att listan tyst ska verka folja knapparna.
  const HISTORIK_TOPP = 10;

  function malaHistorikgivare(givare) {
    const ruta = document.querySelector('[data-historikgivare]');
    if (!ruta) return;                       // annan vy — inte ett fel
    const lista = ruta.querySelector('.historikgivare-lista');
    if (!lista) return;

    const rader = Array.isArray(givare) ? givare.slice(0, HISTORIK_TOPP) : [];
    // Tom lista doljs HELT i stallet for att visa en rubrik over ingenting. Ett tomt avsnitt med
    // rubrik laser sig som "du har noll givare", vilket for ett nytt konto ar fel: inspelningen har
    // inte borjat. Den arliga texten om det star redan i notraden under.
    if (!rader.length) { ruta.hidden = true; lista.replaceChildren(); return }

    const nya = [];
    for (const g of rader) {
      const li = document.createElement('li');

      const bild = document.createElement('span');
      bild.className = 'historikgivare-avatar';
      const url = String(g && g.avatar || '');
      // Bara http(s). En avatar-URL ar TikToks data, och javascript:/data: hor inte hemma i en src.
      if (/^(https?:\/\/|\/api\/profilbild\/[^/?#]+$)/.test(url)) {
        const img = document.createElement('img');
        img.src = url; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        bild.append(img);
      }

      const namn = document.createElement('b');
      namn.textContent = String(g && g.namn || 'Okänd');

      const varde = document.createElement('strong');
      varde.textContent = nummer(g && g.diamonds) + ' 💎';

      const extra = document.createElement('em');
      // Basta gavan ar det som gor raden till en MINNESBILD i stallet for en siffra. Saknas den
      // visas antalet gavor — aldrig en tom rad som ser ut som att nagot inte laddat.
      // bastaGava ar ett OBJEKT {namn, diamanter}, inte en strang. Ett String() pa den hade skrivit
      // "[object Object]" i granssnittet — och det hade inte fallit nagot prov som bara kollar att
      // raden finns.
      const basta = g && g.bastaGava && String(g.bastaGava.namn || '');
      extra.textContent = basta || nummer(g && g.gifts) + ' gåvor';

      li.append(bild, namn, varde, extra);
      nya.push(li);
    }
    lista.replaceChildren(...nya);
    ruta.hidden = false;
  }

  function mala(data) {
    malaToppgivare(data);
    // Ett fel skriver inga nollor: en rad som redan ritats står kvar, annars förblir den dold.
    if (!data.fel) {
      for (const stat of ['gifts', 'diamonds', 'likes']) skriv(stat, nummer(data.totalt?.[stat]));
      visaSiffror(true);
    }
    for (const knapp of document.querySelectorAll('[data-alltime-period]')) {
      knapp.classList.toggle('vald', knapp.dataset.alltimePeriod === period);
    }
    malaHistorikgivare(data.toppGivare);
    if (data.fel) return notera('Kunde inte hämta historiken just nu. Siffrorna ovan är inte hela sanningen.');
    // Tomläget ska vara ÄRLIGT. Nollor utan förklaring ser ut som ett resultat — och för ett nytt
    // konto är sanningen att inspelningen inte börjat, inte att ingen gav något.
    if (!data.forstaDagen) {
      return notera(data.konto
        ? 'Ingen historik ännu — den börjar byggas vid din nästa sändning.'
        : 'Ingen TikTok ansluten ännu. Historiken börjar när du sänder första gången.');
    }
    notera(period === 'all'
      ? `Allt sedan ${data.forstaDagen} · ${data.dagar?.length || 0} dagar med sändning`
      : `Sedan ${data.fran || data.forstaDagen} · ${data.dagar?.length || 0} dagar med sändning`);
  }

  async function hamta() {
    if (!levande) return;
    const min = ++generation;
    const auth = window.VyraAuth;
    const inloggad = auth?.currentUser?.();
    // Arbetsytan kommer från cloud-sync, som startar en stund EFTER inloggningen. Under den
    // stunden har inloggningen redan arbetsytan (samma källa som live-client.js läser), så en
    // inloggad användare behöver inte vänta på cloud-sync för att få sin historik.
    const workspace = window.VyraCloudSync?.current?.()?.workspace
      || (inloggad ? auth?.lastDetail?.()?.workspaces?.[0] : null);
    // Ingen arbetsyta: markupen står kvar med sitt streck. Det är ett normalt läge i editorn och på
    // en ny installation, inte ett fel att skrika om.
    //
    // "Logga in" sägs BARA när servern bekräftat att inloggning krävs och ingen är inloggad.
    // Granskningen 2026-12-03: utan kontakt med servern (eller medan kontot fortfarande
    // kontrolleras) stod uppmaningen att logga in för någon som redan var inloggad.
    if (!workspace?.id || !auth?.api) {
      const utloggad = !inloggad && !!auth?.isRequired?.();
      const rad = document.querySelector('[data-toppgivare]');
      if (rad) toppgivareText(rad, utloggad
        ? 'Inga toppgivare att visa ännu. Logga in så hämtas de fem som gett dig mest.'
        : 'Inga toppgivare att visa här ännu. De fem som gett dig mest hämtas tillsammans med din historik.', { skelettBort: true });
      return notera(utloggad
        ? 'Ingen historik att visa ännu. Logga in så hämtas dina gåvor, diamanter och likes.'
        : 'Ingen historik att visa här ännu. Den visas när studion har kontakt med ditt VYRA-konto.');
    }
    try {
      const data = await window.VyraAuth.api(
        `/api/workspaces/${encodeURIComponent(workspace.id)}/stats?period=${encodeURIComponent(period)}`);
      // Ett äldre svar som kommer efter ett nyare får inte vinna.
      if (min !== generation || !levande) return;
      mala(data || {});
    } catch (_) {
      if (min !== generation || !levande) return;
      // Analysvyn får aldrig fälla framsidan. Ett kastat fel här hade tagit hela sidan med sig.
      mala({ fel: true });
    }
  }

  // Delegerad lyssnare på document: render() bygger om #view från grunden, så knapparna är nya
  // noder varje gång. En hake per knapp hade tystnat vid första omritningen.
  document.addEventListener('click', event => {
    const knapp = event.target?.closest?.('[data-alltime-period]');
    if (!knapp || !levande) return;
    const vald = knapp.dataset.alltimePeriod;
    if (!PERIODER.has(vald) || vald === period) return;
    period = vald;
    // Samma lydelse som markupens laddtext. De sa olika saker ("Hämtar…" hor mot "Hämtar din
    // historik…") beroende pa om sidan just laddats eller om man bytt period — samma nod, tva
    // roster. Upptackt av kallvakten i tests/tomma-tillstand.test.js.
    notera('Hämtar din historik…');
    hamta();
  });

  // SAMLAR FLERA ANROP TILL ETT. Uppmatt 2026-10-10 i Api-loggen: 45 anrop till /stats pa nio
  // sekunder vid EN sidladdning — render() kors manga ganger under uppstarten, och varje gang
  // ar [data-alltime] en ny nod. Generationsvakten i hamta() gjorde att bara det sista svaret
  // vann, men alla 45 fragorna gick anda till servern. Det utloggade laget gar fortfarande
  // direkt: det hamtar inget, bara skriver sin text, och ska inte vanta pa en timer.
  //
  // FORSTA anropet gar direkt (raden ska ritas sa fort vyn finns, inte efter en timer); de som
  // foljer inom fonstret samlas till ETT slapande anrop. Liveflodet anvander BARA det slapande:
  // gavan publiceras till strommen i samma andetag som den skrivs till gifter_totals, och en
  // hamtning som gar ivag omedelbart kan hinna fore skrivningen.
  let hamtTimer = null, senastHamtad = 0;
  function hamtaSnart(ms = 300, { direkt = true } = {}) {
    if (!levande) return;
    if (!window.VyraCloudSync?.current?.()?.workspace?.id) return hamta();
    const nu = Date.now();
    if (direkt && !hamtTimer && nu - senastHamtad >= ms) { senastHamtad = nu; return hamta() }
    clearTimeout(hamtTimer);
    hamtTimer = setTimeout(() => { hamtTimer = null; senastHamtad = Date.now(); hamta() }, ms);
  }
  // Liveflodet: en gava har just landat i gifter_totals, sa raden hamtas om — en gang per skur.
  uppdateraToppgivareSnart = () => hamtaSnart(1500, { direkt: false });
  // Langsam puls medan Oversikten ar synlig, sa raden ror sig under en sandning aven om
  // handelsestrommen till Studion skulle tappa ett event. Tyst i bakgrundsflikar och andra vyer.
  const pulsTimer = setInterval(() => {
    if (!levande || document.hidden || !document.querySelector('[data-toppgivare]')) return;
    hamtaSnart(0);
  }, 60_000);

  // Raden finns bara i home-vyn, och render() river den vid varje vybyte. Samma observer-mönster
  // som live-korten: fånga varje väg som kan bygga om vyn, även de som tillkommer senare.
  let sedd = null;
  const observer = new MutationObserver(() => {
    if (!levande) return;
    const rad = document.querySelector('[data-alltime]');
    if (rad && rad !== sedd) { sedd = rad; hamtaSnart() }
    else if (!rad) sedd = null;
  });
  observer.observe(document.body, { childList: true, subtree: true });

  if (document.querySelector('[data-alltime]')) { sedd = document.querySelector('[data-alltime]'); hamtaSnart() }

  addEventListener('vyra-session-ended', () => {
    levande = false;
    generation++;
    clearTimeout(hamtTimer);
    clearInterval(pulsTimer);
    uppdateraToppgivareSnart = () => {};
    observer.disconnect();
  });
})();

// LADDNINGSMARKÖREN (§6 i docs/tech-debt.md). Sex browsertester väntade förr på den här filen
// genom att läsa kopiatexten ur `home.toString()`. När eyebrown byttes i #154 stod grindarna
// evigt falska och 43 prov dog i 20-sekunderstimeouts — grindens signal var själva texten som
// byttes.
//
// Raden ligger SIST med flit: då betyder markören "hela modulen är installerad", inte bara att
// `home` bytts. Kastar någon av IIFE:erna ovan sätts den aldrig, vilket är rätt svar.
document.documentElement.dataset.ccReady = '1';
