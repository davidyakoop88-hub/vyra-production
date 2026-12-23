'use strict';
// FELSÖKNING ÅT EN KUND, för driftcentralen (operations.html). Bara plattformsadmin: rutterna ligger
// bakom /api/admin/-spärren i index.js.
//
// Bakgrund (2026-12-17): en kunds Top Like och TTS stod stilla. Bryggan satt kvar i förra sändningens
// rum, så inget kom in, men allt såg friskt ut utifrån. Det tog en kväll att hitta för hand. Här ställs
// samma frågor i samma ordning, och svaret skrivs så att man kan läsa upp det för kunden.
//
// PULSEN är det enda nya som sparas: när varje händelsetyp senast kom in och när TTS-ljud senast
// hämtades. Bara klockslag, aldrig tittarnamn eller chattext. Den ligger i Redis och kostar högst en
// skrivning per typ och tio sekunder. Ett fel här får aldrig stoppa en händelse.
const { kundnummer, lasKundnummer } = require('./support');
const PULS_TTL = 30 * 24 * 3600, GLES_MS = 10000;
const MINUT = 60000, TYST_VARNING = 2 * MINUT, TYST_FEL = 5 * MINUT, OBS_UPPE = 2 * MINUT;
const pulsNyckel = workspaceId => 'vyra:puls:' + workspaceId;

function skapaPuls(anslut, nu = Date.now) {
  const senast = new Map();
  async function skriv(workspaceId, falt) {
    const klient = await anslut(), nyckel = pulsNyckel(workspaceId);
    await klient.hSet(nyckel, falt);
    await klient.expire(nyckel, PULS_TTL);
  }
  function gles(workspaceId, namn, falt) {
    const nyckel = workspaceId + ':' + namn, t = nu();
    if (t - (senast.get(nyckel) || 0) < GLES_MS) return Promise.resolve(false);
    senast.set(nyckel, t);
    return skriv(workspaceId, falt(String(t))).then(() => true, () => false);
  }
  return {
    handelse: (workspaceId, typ) => gles(workspaceId, 'typ:' + typ, t => ({ ['typ:' + typ]: t, senast: t })),
    ttsOk: workspaceId => gles(workspaceId, 'tts', t => ({ ttsOk: t })),
    ttsFel: (workspaceId, text) => gles(workspaceId, 'ttsFel', t => ({ ttsFel: t, ttsFelText: String(text || '').slice(0, 200) })),
    async las(workspaceId) {
      const rad = await (await anslut()).hGetAll(pulsNyckel(workspaceId)), typer = {};
      for (const [k, v] of Object.entries(rad || {})) if (k.startsWith('typ:')) typer[k.slice(4)] = Number(v);
      const tal = k => Number(rad && rad[k]) || null;
      return { senast: tal('senast'), typer, ttsOk: tal('ttsOk'), ttsFel: tal('ttsFel'), ttsFelText: (rad && rad.ttsFelText) || '' };
    }
  };
}

const likeSakert = s => s.replace(/[\\%_]/g, '\\$&');

// E-post, TikTok-namn, visningsnamn eller kundnummer (VY-123456). Exakta träffar först.
async function sok(pool, text) {
  const q = String(text || '').trim().toLowerCase().replace(/^@+/, '');
  if (q.length < 2) return [];
  const r = await pool.query(
    `SELECT w.id, u.email, u.display_name, u.kundnummer, t.tiktok_username
       FROM workspaces w JOIN users u ON u.id = w.owner_user_id
       LEFT JOIN tiktok_connections t ON t.workspace_id = w.id
      WHERE lower(u.email) LIKE $2 OR lower(u.display_name) LIKE $2
         OR regexp_replace(lower(t.tiktok_username), '^@+', '') LIKE $2
         OR u.kundnummer = $3
      ORDER BY (u.kundnummer = $3) IS TRUE DESC, (lower(u.email) = $1 OR regexp_replace(lower(coalesce(t.tiktok_username,'')), '^@+', '') = $1) DESC, u.email, w.id
      LIMIT 12`, [q, '%' + likeSakert(q) + '%', lasKundnummer(q)]);
  return r.rows.map(x => ({ id: x.id, epost: x.email, namn: x.display_name, tiktok: x.tiktok_username || null, kundnummer: kundnummer(x.kundnummer) }));
}

async function fakta(pool, workspaceId, { puls, obsRader }) {
  const en = async sql => (await pool.query(sql, [workspaceId])).rows[0] || null;
  const konto = await en(`SELECT w.id, u.id user_id, u.email, u.display_name, u.kundnummer, u.is_platform_admin, u.disabled_at, u.deletion_requested_at,
      u.email_verified_at FROM workspaces w JOIN users u ON u.id = w.owner_user_id WHERE w.id = $1`);
  if (!konto) return null;
  const [abonnemang, tiktok, sandning, lank, layout, studiofel] = await Promise.all([
    en('SELECT plan, status, provider, current_period_end, cancel_at_period_end FROM subscriptions WHERE workspace_id = $1'),
    en('SELECT tiktok_username, active, verifierad_at, omstart_begard_at FROM tiktok_connections WHERE workspace_id = $1'),
    en('SELECT started_at, ended_at FROM stream_sessions WHERE workspace_id = $1 ORDER BY (ended_at IS NULL) DESC, started_at DESC LIMIT 1'),
    en(`SELECT count(*)::int antal, count(*) FILTER (WHERE a.revoked_at IS NULL AND (a.expires_at IS NULL OR a.expires_at > now()))::int giltiga,
          max(a.last_used_at) FILTER (WHERE a.revoked_at IS NULL) senast
        FROM overlay_access_tokens a JOIN overlays o ON o.id = a.overlay_id WHERE o.workspace_id = $1`),
    en(`SELECT count(*)::int antal, max(updated_at) sparad,
          coalesce(sum(CASE WHEN jsonb_typeof(state->'widgets') = 'array' THEN jsonb_array_length(state->'widgets') ELSE 0 END),0)::int widgets
        FROM overlays WHERE workspace_id = $1`),
    en(`SELECT count(*)::int antal, max(last_seen_at) senast, (array_agg(message ORDER BY last_seen_at DESC))[1] text
        FROM client_error_reports WHERE last_seen_at > now() - interval '7 days'
          AND user_id = (SELECT owner_user_id FROM workspaces WHERE id = $1)`)
  ]);
  // Redis nere: resten av svaret ska fram ändå, och sidan ska säga att just det här inte gick att läsa.
  const [p, obs] = await Promise.all([puls().catch(() => null), obsRader().catch(() => null)]);
  return { konto, abonnemang, tiktok, sandning, lank, layout, studiofel, puls: p, obs };
}

const ms = v => (v == null ? null : v instanceof Date ? v.getTime() : typeof v === 'number' ? v : new Date(v).getTime());
function langd(v, nu) {
  const s = Math.max(0, Math.round((nu - ms(v)) / 1000)), m = Math.round(s / 60), h = Math.round(m / 60);
  if (s < 60) return s === 1 ? '1 sekund' : s + ' sekunder';
  if (m < 60) return m === 1 ? '1 minut' : m + ' minuter';
  if (h < 48) return h === 1 ? '1 timme' : h + ' timmar';
  return Math.round(h / 24) + ' dagar';
}
const sedan = (v, nu) => 'för ' + langd(v, nu) + ' sedan';
const datum = v => new Date(ms(v)).toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'long', year: 'numeric' });

// Samma regel som billing.js overlayPlan(), utan dess minutlånga minne.
function harPremium(a, nu) {
  return !!a && a.plan === 'premium' && ['active', 'trialing', 'past_due'].includes(a.status)
    && !(a.cancel_at_period_end && a.current_period_end && ms(a.current_period_end) < nu);
}

// Ren funktion: fakta in, svar i klartext ut. niva: ok | info | varning | fel.
function diagnos(f, nu = Date.now()) {
  const punkter = [], lagg = (id, niva, rubrik, text, gor = '') => punkter.push({ id, niva, rubrik, text, gor });
  const { konto: k, abonnemang: a, tiktok: t, sandning: s, lank: l, layout: y, studiofel: e, puls: p, obs } = f;
  const premium = harPremium(a, nu), live = !!(s && !s.ended_at), handtag = t ? '@' + String(t.tiktok_username).replace(/^@+/, '') : '';

  if (k.disabled_at) lagg('konto', 'fel', 'Kontot', 'Kontot är avstängt sedan ' + datum(k.disabled_at) + '.');
  else if (k.deletion_requested_at) lagg('konto', 'fel', 'Kontot', 'Kontot väntar på att raderas. Det begärdes ' + datum(k.deletion_requested_at) + '.');
  else if (!k.email_verified_at) lagg('konto', 'varning', 'Kontot', 'E-postadressen är inte bekräftad, så kunden kan inte starta Premium.', 'Be kunden öppna verifieringsmejlet.');
  else lagg('konto', 'ok', 'Kontot', 'Kontot är öppet och e-posten är bekräftad.');

  if (premium && a.status === 'past_due') lagg('premium', 'varning', 'Premium', 'Senaste betalningen misslyckades. Premium är fortfarande på.', 'Be kunden uppdatera betalningen i PayPal.');
  else if (premium && a.cancel_at_period_end && a.current_period_end) lagg('premium', 'ok', 'Premium', 'Premium gäller till ' + datum(a.current_period_end) + ' och förnyas inte.');
  else if (premium) lagg('premium', 'ok', 'Premium', a.status === 'trialing' ? 'Kunden har Premium på provperiod.' : 'Premium är på.');
  else lagg('premium', 'fel', 'Premium', (a && a.status === 'pending' ? 'Köpet är påbörjat men inte godkänt hos PayPal.'
    : a && a.current_period_end && ms(a.current_period_end) < nu ? 'Premium tog slut ' + datum(a.current_period_end) + '.' : 'Kunden har inte Premium.')
    + (k.is_platform_admin ? ' Studion är öppen för att kontot är admin, men OBS-länken är låst.' : ' Studion och OBS-länken är låsta.'), 'Kunden behöver aktivera Premium. Layouten finns kvar.');

  if (!t || !t.active) lagg('tiktok', 'fel', 'TikTok-kontot', t ? handtag + ' är frånkopplat.' : 'Inget TikTok-konto är kopplat.', 'Be kunden koppla sitt TikTok-konto i Studion.');
  else lagg('tiktok', 'ok', 'TikTok-kontot', handtag + ' är kopplat' + (t.verifierad_at ? ' och bekräftat via TikTok.' : '. Namnet är skrivet för hand, så kolla att det stavas som i TikTok.'));

  const kopplad = !!(t && t.active), senast = p && p.senast, tyst = live ? nu - Math.max(senast || 0, ms(s.started_at)) : null;
  // Omstarten syns inte förrän bryggan hunnit ansluta igen. Utan den här raden ser knappen trasig ut.
  const nyssOmstart = kopplad && t.omstart_begard_at && nu - ms(t.omstart_begard_at) < 90000 && !(senast > ms(t.omstart_begard_at));
  if (nyssOmstart) lagg('sandning', 'info', 'Sändningen', 'Kopplingen startas om just nu. Det begärdes ' + sedan(t.omstart_begard_at, nu) + '.');
  else if (!live) lagg('sandning', 'info', 'Sändningen', 'VYRA ser ingen pågående sändning.' + (s ? ' Den senaste började ' + sedan(s.started_at, nu) + '.' : ' Kontot har aldrig sänt med VYRA.'),
    kopplad ? 'Är kunden live just nu? Kolla att ' + handtag + ' är rätt konto och starta om kopplingen.' : '');
  else if (!p) lagg('sandning', 'varning', 'Sändningen', 'Sändningen började ' + sedan(s.started_at, nu) + ', men det gick inte att läsa när något senast kom in.');
  else if (tyst >= TYST_FEL) lagg('sandning', 'fel', 'Sändningen', 'Inget har kommit in från TikTok på ' + langd(nu - tyst, nu)
    + ', fast VYRA tror att kunden är live. Antingen har kopplingen fastnat eller så är sändningen redan slut.', 'Är kunden live: starta om kopplingen.');
  else if (tyst >= TYST_VARNING) lagg('sandning', 'varning', 'Sändningen', 'Kunden är live, men inget har kommit in från TikTok på ' + langd(nu - tyst, nu) + '.', 'Vänta någon minut. Är det fortfarande tyst: starta om kopplingen.');
  else lagg('sandning', 'ok', 'Sändningen', 'Kunden har varit live i ' + langd(s.started_at, nu) + ' och det kommer in händelser från TikTok.');

  if (p && senast) {
    const namn = [['like', 'likes'], ['chat', 'chatt'], ['gift', 'gåvor'], ['follow', 'följare']];
    const rader = namn.filter(([typ]) => p.typer[typ]).map(([typ, ord]) => ord + ' ' + sedan(p.typer[typ], nu));
    if (rader.length) lagg('handelser', 'info', 'Från TikTok', 'Senast kom ' + rader.join(', ') + '.');
  }

  const obsUppe = !!(l && l.senast && nu - ms(l.senast) < OBS_UPPE);
  if (!l || !l.antal) lagg('obs', 'fel', 'OBS-länken', 'Kunden har aldrig skapat någon OBS-länk.', 'Be kunden kopiera länken i Studion och lägga in den som webbläsarkälla i OBS.');
  else if (!l.giltiga) lagg('obs', 'fel', 'OBS-länken', 'Alla kundens OBS-länkar är återkallade eller har gått ut.', 'Be kunden skapa en ny länk i Studion och byta den i OBS.');
  else if (obsUppe) lagg('obs', premium ? 'ok' : 'info', 'OBS-länken', premium ? 'OBS-länken är öppen just nu.' : 'OBS försöker öppna länken, men den är låst utan Premium.');
  else lagg('obs', live ? 'fel' : 'info', 'OBS-länken', (l.senast ? 'OBS-länken är inte öppen. Den användes senast ' + sedan(l.senast, nu) + '.' : 'OBS-länken har aldrig öppnats.'),
    live ? 'Be kunden kolla att källan är synlig i OBS och har den senaste länken.' : '');

  const varningar = (obs || []).filter(r => r.niva !== 'info' && nu - r.at < 60 * MINUT);
  if (varningar.length) { const r = varningar[varningar.length - 1]; lagg('obshalsa', 'varning', 'OBS hos kunden', r.text + ' (' + sedan(r.at, nu) + ').', 'Be kunden uppdatera källan i OBS och stänga tunga program.'); }

  if (!y || !y.widgets) lagg('layout', 'fel', 'Layouten', 'Det finns inga widgetar sparade på kontot.', 'Be kunden lägga till en widget i Studion och spara.');
  else lagg('layout', 'ok', 'Layouten', y.widgets + (y.widgets === 1 ? ' widget' : ' widgetar') + ' sparade, senast ändrat ' + sedan(y.sparad, nu) + '.');

  if (p) {
    const chatt = p.typer.chat;
    if (p.ttsFel && p.ttsFel > (p.ttsOk || 0)) lagg('tts', 'varning', 'TTS', 'Senaste försöket att hämta TTS-ljud misslyckades ' + sedan(p.ttsFel, nu) + (p.ttsFelText ? ': ' + p.ttsFelText : '') + '.', 'Be kunden byta röst i TTS Chat och prova igen.');
    else if (p.ttsOk) lagg('tts', 'ok', 'TTS', 'TTS-ljud hämtades senast ' + sedan(p.ttsOk, nu) + '.' + (live && chatt > p.ttsOk + 10 * MINUT ? ' Det har kommit chatt efter det.' : ' Hörs det inte sitter felet i ljudet hos kunden.'),
      live && chatt > p.ttsOk + 10 * MINUT ? 'Använder kunden TTS: kolla att TTS Chat är på och att Studion är öppen.' : '');
    else lagg('tts', 'info', 'TTS', 'Inget TTS-ljud har hämtats.', 'Använder kunden TTS: kolla att TTS Chat är på och att Studion är öppen.');
  }

  if (e && e.antal) lagg('studio', 'info', 'Studion', e.antal + ' fel i Studion senaste veckan, det senaste ' + sedan(e.senast, nu) + ': ' + String(e.text || '').slice(0, 160));

  const ordning = { fel: 0, varning: 1, info: 2, ok: 3 };
  const varst = punkter.filter(x => x.niva === 'fel' || x.niva === 'varning').sort((x, y2) => ordning[x.niva] - ordning[y2.niva]);
  // Det som är fel först; resten i den ordning man letar (kontot, betalningen, TikTok, OBS).
  const vikt = x => Math.min(ordning[x.niva], 2);
  punkter.sort((x, z) => vikt(x) - vikt(z));
  return {
    kund: { id: k.id, epost: k.email, namn: k.display_name, tiktok: handtag || null, kundnummer: kundnummer(k.kundnummer) }, live,
    sammanfattning: varst.length ? { niva: varst[0].niva, text: varst[0].text, gor: varst[0].gor } : { niva: 'ok', text: 'Inget fel hittat på VYRA:s sida.', gor: live ? 'Be kunden kolla ljudet och källan i OBS, och att rätt widget är synlig.' : 'Kolla igen när kunden är live, då syns mer.' },
    punkter, kanStartaOm: kopplad && (premium || !!k.is_platform_admin), kollat: new Date(nu).toISOString()
  };
}

// Samma tidsstämpel som kundens egen "Anslut nu" och samma 20-sekundersspärr i SQL. Varje omstart är
// en ny anslutning mot TikTok, som stryper den som ansluter för ofta. Vem som startade om loggas.
async function startaOm(tx, workspaceId, adminId, nu = Date.now()) {
  return tx(async c => {
    const r = (await c.query(`SELECT t.active, u.is_platform_admin, s.plan, s.status, s.cancel_at_period_end, s.current_period_end
        FROM workspaces w JOIN users u ON u.id = w.owner_user_id LEFT JOIN tiktok_connections t ON t.workspace_id = w.id
        LEFT JOIN subscriptions s ON s.workspace_id = w.id WHERE w.id = $1`, [workspaceId])).rows[0];
    if (!r) return { status: 404, error: 'Kontot finns inte' };
    if (!r.active) return { status: 409, error: 'Inget TikTok-konto är kopplat' };
    if (!r.is_platform_admin && !harPremium(r, nu)) return { status: 409, error: 'Kunden har inte Premium, så det finns ingen koppling att starta om' };
    const q = await c.query(`UPDATE tiktok_connections SET omstart_begard_at = now() WHERE workspace_id = $1 AND active = true
        AND (omstart_begard_at IS NULL OR omstart_begard_at < now() - interval '20 seconds') RETURNING omstart_begard_at`, [workspaceId]);
    if (!q.rowCount) return { status: 429, error: 'Kopplingen startades om alldeles nyss. Vänta 20 sekunder.' };
    await c.query("INSERT INTO audit_log(actor_user_id,action,target_type,target_id,metadata) VALUES($1,'tiktok_omstart_av_admin','workspace',$2,'{}'::jsonb)", [adminId, String(workspaceId)]);
    return { status: 202 };
  });
}

// VISA LAYOUT. Kundens layout precis som den är sparad, för Driftcentralen. Bara läsning: svaret
// har samma form som OBS-länkens (GET /api/overlay-access/<nyckel>), så att studio.html?overlay=1
// kan rita den med samma kod som i kundens OBS, men utan nyckel och utan livehändelser.
// Varje visning skrivs i audit_log, så att det i efterhand går att se vem som tittat och när.
// Har kontot flera layouter väljs den som ändrades senast, om inte admin pekat ut en annan.
async function layout(pool, workspaceId, overlayId, adminId) {
  const lista = (await pool.query(`SELECT id, name, version, updated_at,
      CASE WHEN jsonb_typeof(state->'widgets') = 'array' THEN jsonb_array_length(state->'widgets') ELSE 0 END AS antal
      FROM overlays WHERE workspace_id = $1 ORDER BY updated_at DESC LIMIT 20`, [workspaceId])).rows;
  if (!lista.length) {
    const finns = await pool.query('SELECT 1 FROM workspaces WHERE id = $1', [workspaceId]);
    return finns.rowCount ? { status: 200, svar: { overlays: [], overlay: null, widgetar: [] } } : { status: 404, error: 'Kontot finns inte' };
  }
  const vald = (overlayId && lista.find(o => o.id === overlayId)) || lista[0];
  if (overlayId && vald.id !== overlayId) return { status: 404, error: 'Layouten finns inte på det här kontot' };
  const rad = (await pool.query('SELECT id, name, state, version, updated_at FROM overlays WHERE id = $1 AND workspace_id = $2', [vald.id, workspaceId])).rows[0];
  if (!rad) return { status: 404, error: 'Layouten finns inte på det här kontot' };
  const widgets = Array.isArray(rad.state && rad.state.widgets) ? rad.state.widgets : [];
  const widgetar = widgets.filter(w => w && typeof w === 'object').map(w => ({
    id: String(w.id == null ? '' : w.id).slice(0, 160),
    typ: String(w.type || '').slice(0, 80),
    namn: typeof w.title === 'string' && w.title.trim() ? w.title.trim().slice(0, 80) : null,
    dold: !!w.hidden,
  }));
  const tillgang = await aktivTillgang(pool, workspaceId);
  await pool.query("INSERT INTO audit_log(actor_user_id,action,target_type,target_id,metadata) VALUES($1,'layout_visad_av_admin','workspace',$2,$3::jsonb)",
    [adminId, String(workspaceId), JSON.stringify({ overlayId: rad.id })]);
  return { status: 200, svar: {
    overlays: lista.map(o => ({ id: o.id, name: o.name, antal: Number(o.antal) || 0, updated_at: o.updated_at })),
    overlay: { id: rad.id, name: rad.name, state: rad.state, version: rad.version, updated_at: rad.updated_at },
    format: formatAv(rad.state),
    widgetar,
    supportAtkomst: tillgang ? { till: tillgang.expires_at } : null,
  } };
}

// ---------------------------------------------------------------------------------------------
// SUPPORTÅTKOMST (David 2026-12-18). Kunden ger supporten rätt att rätta layouten i 24 timmar.
//
// Varför inte "öppna kundens studio": studion håller layouten i localStorage under samma nycklar
// för alla konton. En admin som öppnade kundens studio i sin egen webbläsare skulle skriva över sin
// egen lokala layout med kundens, och molnsynken kunde sedan skicka fel layout åt fel håll. Därför
// görs rättningarna på servern, en widget i taget, med samma sparväg som studion
// (putOverlayWithGoals: versionskontroll, wipe- och krympvakt, målsynk i en transaktion).
// ---------------------------------------------------------------------------------------------
const TILLGANG_TIMMAR = 24;
// Layoutens designyta. media.js ritar duken i 432 × 768 och skalar; widescreen är samma yta på tvären.
const DESIGNYTA = { mobile: { b: 432, h: 768 }, widescreen: { b: 768, h: 432 } };
const formatAv = state => (state && state.layoutFormat === 'widescreen' ? 'widescreen' : 'mobile');
const widgetNamn = w => (typeof w.title === 'string' && w.title.trim() ? w.title.trim()
  : String(w.type || 'Widget').replace(/^template/, '').replace(/([a-z])([A-Z])/g, '$1 $2')).slice(0, 80);

async function aktivTillgang(db, workspaceId) {
  const q = await db.query(`SELECT id, created_at, expires_at FROM support_access
    WHERE workspace_id = $1 AND revoked_at IS NULL AND expires_at > now() ORDER BY expires_at DESC LIMIT 1`, [workspaceId]);
  return q.rows[0] || null;
}

// Kundens vy: pågående tillgång och vad supporten ändrat sedan den gavs.
async function tillgangForKund(db, workspaceId) {
  const aktiv = await aktivTillgang(db, workspaceId);
  const andringar = aktiv ? (await db.query(`SELECT metadata->>'widgetNamn' AS widget, metadata->>'atgard' AS atgard, created_at
      FROM audit_log WHERE workspace_id = $1 AND action = 'layout_andrad_av_support' AND created_at >= $2
      ORDER BY created_at DESC LIMIT 20`, [workspaceId, aktiv.created_at])).rows : [];
  return { aktiv: aktiv ? { till: aktiv.expires_at, sedan: aktiv.created_at } : null, andringar };
}

async function geTillgang(tx, workspaceId, userId) {
  return tx(async c => {
    await c.query('UPDATE support_access SET revoked_at = now() WHERE workspace_id = $1 AND revoked_at IS NULL AND expires_at > now()', [workspaceId]);
    const rad = (await c.query(`INSERT INTO support_access(workspace_id, granted_by, expires_at)
      VALUES($1, $2, now() + make_interval(hours => $3)) RETURNING id, created_at, expires_at`, [workspaceId, userId, TILLGANG_TIMMAR])).rows[0];
    await c.query("INSERT INTO audit_log(workspace_id,actor_user_id,action,target_type,target_id,metadata) VALUES($1,$2,'support_access_granted','workspace',$3,$4::jsonb)",
      [workspaceId, userId, String(workspaceId), JSON.stringify({ accessId: rad.id, till: rad.expires_at })]);
    return { till: rad.expires_at, sedan: rad.created_at };
  });
}

async function tabortTillgang(tx, workspaceId, userId) {
  return tx(async c => {
    const q = await c.query('UPDATE support_access SET revoked_at = now() WHERE workspace_id = $1 AND revoked_at IS NULL AND expires_at > now() RETURNING id', [workspaceId]);
    if (q.rowCount) await c.query("INSERT INTO audit_log(workspace_id,actor_user_id,action,target_type,target_id,metadata) VALUES($1,$2,'support_access_revoked','workspace',$3,$4::jsonb)",
      [workspaceId, userId, String(workspaceId), JSON.stringify({ accessId: q.rows[0].id })]);
    return q.rowCount > 0;
  });
}

const ATGARDER = new Set(['visa', 'dolj', 'flytta']);

// En rättning av EN widget. putOverlay är GoalRuntime.putOverlayWithGoals, publicera säger till
// kundens OBS-källor att ladda om (samma besked som när kunden själv sparar).
async function andraWidget(pool, d, { putOverlay, publicera }) {
  const { workspaceId, overlayId, widgetId, atgard, adminId } = d;
  const version = Number(d.version);
  if (!ATGARDER.has(atgard) || typeof widgetId !== 'string' || !widgetId || widgetId.length > 160 || !Number.isInteger(version))
    return { status: 400, error: 'Ogiltig ändring' };
  const tillgang = await aktivTillgang(pool, workspaceId);
  if (!tillgang) return { status: 403, error: 'Kunden har inte gett supporten tillgång. Be kunden trycka på "Ge supporten tillgång" under Support i sin studio.' };
  const rad = (await pool.query('SELECT state, version FROM overlays WHERE id = $1 AND workspace_id = $2', [overlayId, workspaceId])).rows[0];
  if (!rad) return { status: 404, error: 'Layouten finns inte på det här kontot' };
  if (rad.version !== version) return { status: 409, error: 'Layouten har ändrats sedan du öppnade den. Visa den igen och försök på nytt.' };
  const state = JSON.parse(JSON.stringify(rad.state || {}));
  const widget = Array.isArray(state.widgets) ? state.widgets.find(w => w && w.id === widgetId) : null;
  if (!widget) return { status: 404, error: 'Widgeten finns inte i layouten' };
  const fore = { x: widget.x, y: widget.y, dold: !!widget.hidden };
  if (atgard === 'visa') delete widget.hidden;
  else if (atgard === 'dolj') widget.hidden = true;
  else {
    const yta = DESIGNYTA[formatAv(state)], x = Number(d.x), y = Number(d.y);
    // En widget kan ritas förskjuten från sina koordinater (egen marginal, växer uppåt), så
    // koordinaten som lägger den RITADE rutan i bilden kan ligga en bit utanför ytan. Gränsen är
    // därför en ytas bredd och höjd åt varje håll: nog för varje förskjutning, inte för skräpvärden.
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < -yta.b || y < -yta.h || x > yta.b || y > yta.h) return { status: 400, error: 'Platsen ligger för långt utanför bilden' };
    widget.x = Math.round(x); widget.y = Math.round(y);
  }
  const efter = { x: widget.x, y: widget.y, dold: !!widget.hidden };
  const ut = await putOverlay(pool, { overlayId, workspaceId, state, expectedVersion: version });
  if (ut.missing) return { status: 404, error: 'Layouten finns inte på det här kontot' };
  if (ut.conflict || ut.emptyBlocked || ut.shrinkBlocked) return { status: 409, error: 'Layouten har ändrats sedan du öppnade den. Visa den igen och försök på nytt.' };
  await pool.query("INSERT INTO audit_log(workspace_id,actor_user_id,action,target_type,target_id,metadata) VALUES($1,$2,'layout_andrad_av_support','overlay',$3,$4::jsonb)",
    [workspaceId, adminId, overlayId, JSON.stringify({ accessId: tillgang.id, widgetId, widgetNamn: widgetNamn(widget), atgard, fore, efter })]);
  try { await publicera(workspaceId, { overlayId, revision: ut.overlay.version }); } catch {}
  return { status: 200, svar: { version: ut.overlay.version } };
}

module.exports = { skapaPuls, pulsNyckel, sok, fakta, diagnos, harPremium, startaOm, layout, sedan,
  aktivTillgang, tillgangForKund, geTillgang, tabortTillgang, andraWidget, DESIGNYTA, TILLGANG_TIMMAR };
