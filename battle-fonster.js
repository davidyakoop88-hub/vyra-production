// battle-fonster.js — sidan battle.html, fönstret för skärm 2 (David 2026-12-27). Frågar VYRA Desktop en gång i
// sekunden (/api/battle) och ritar svaret. Inget sparas här och inget skickas till overlayn eller molnet.
// Tittarnas namn och chattrader översätts aldrig (data-sprak-orort) och skrivs alltid som text, aldrig som kod.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const tal = n => Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('sv-SE');
  const tid = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const kvar = ms => ms >= 86400000 ? Math.floor(ms / 86400000) + ' d' : ms >= 3600000 ? Math.floor(ms / 3600000) + ' h' : Math.max(1, Math.floor(ms / 60000)) + ' min';
  const orort = v => `<span data-sprak-orort>${esc(v)}</span>`;
  const byt = (el, html) => { if (el.__h !== html) { el.__h = html; el.innerHTML = html; } };
  const foto = p => `<i class="bf-foto" data-sprak-orort>${p.bild ? `<img src="${esc(p.bild)}" alt="" referrerpolicy="no-referrer" data-initial="${esc([...(p.namn || '?')][0].toUpperCase())}">` : esc([...(p.namn || '?')][0].toUpperCase())}</i>`;
  // En bild som inte går att hämta blir första bokstaven, aldrig en trasig ruta.
  document.addEventListener('error', e => { const b = e.target; if (b && b.tagName === 'IMG' && b.dataset.initial) b.replaceWith(b.dataset.initial); }, true);

  const namn = p => p.anonym ? '<span>Anonym</span>' : orort(p.namn);
  const stod = l => l.length ? l.map((p, i) => `<li><em>${i + 1}</em>${foto(p)}<b>${namn(p)}</b><strong>${tal(p.poang)}</strong></li>`).join('') : '<li class="tom">Ingen har gett poäng än</li>';
  const EFFEKT = { dimma: 'Dimma', handske: 'Handsken' };
  const effekt = (l, sida) => l.filter(e => e.sida === sida).map(e => `<span><span>${EFFEKT[e.typ] || ''}</span> <b data-sprak-orort>${e.multipel > 1 ? 'x' + e.multipel + ' · ' : ''}${tid(e.kvar)}</b></span>`).join('');
  const CHATT = { ansluter: 'Hämtar motståndarens chatt …', 'gick-inte': 'Motståndarens chatt gick inte att öppna i den här matchen.', av: 'Chatten visas när matchen är igång.', pa: 'Ingen har skrivit än' };

  let sistaChatt = '', slutAt = 0;
  function ritaChatt(c, id) {
    const ol = $('bfChatt'), nyckel = id + ':' + c.lage + ':' + (c.rader.length ? c.rader[c.rader.length - 1].id : 0);
    if (nyckel === sistaChatt) return; sistaChatt = nyckel;
    // Har streamern rullat upp för att läsa ska listan stå still.
    const langstNer = ol.scrollHeight - ol.scrollTop - ol.clientHeight < 60;
    ol.innerHTML = c.rader.length ? c.rader.map(r => `<li>${foto(r)}<div data-sprak-orort><small>${esc(r.namn)}</small>${esc(r.text)}</div></li>`).join('') : `<li class="tom">${CHATT[c.lage] || CHATT.av}</li>`;
    if (langstNer) ol.scrollTop = ol.scrollHeight;
  }
  function ritaTid() {
    const s = slutAt ? Math.max(0, Math.ceil((slutAt - Date.now()) / 1000)) : 0;
    $('bfTid').textContent = slutAt ? tid(s) : '–';
    $('bfTid').parentElement.classList.toggle('snart', !!slutAt && s <= 30);
  }
  function tom(rubrik, text) { $('bf').hidden = true; $('bfTom').hidden = false; $('bfTomRubrik').textContent = rubrik; $('bfTomText').textContent = text; }

  function rita(d) {
    if (d.lage === 'flera') return tom('Matchen har fler än två streamers', 'Fönstret visar bara matcher mellan två streamers.');
    if (d.lage !== 'match' && d.lage !== 'klar') return d.live
      ? tom('Väntar på din match', 'Fönstret fylls av sig självt när du startar en match i TikTok.')
      : tom('Du är inte live', 'Anslut TikTok i VYRA och starta din LIVE. Sedan fylls fönstret av sig självt i en match.');
    $('bfTom').hidden = true; $('bf').hidden = false;
    const klar = d.lage === 'klar', skillnad = d.us - d.them;
    $('bfUs').textContent = tal(d.us); $('bfThem').textContent = tal(d.them);
    document.querySelector('.bf-sida.de').classList.toggle('osaker', !!d.osaker);
    byt($('bfDeNamn'), d.motstandare ? orort(d.motstandare.namn) : 'Motståndaren');
    byt($('bfViEffekt'), effekt(d.effekter, 'vi'));
    byt($('bfDeEffekt'), effekt(d.effekter, 'de') + (d.osaker ? '<span>Senast kända poäng</span>' : ''));
    slutAt = klar || !d.kvar ? 0 : Math.abs(slutAt - (Date.now() + d.kvar * 1000)) > 1500 ? Date.now() + d.kvar * 1000 : slutAt;
    ritaTid(); $('bfTidText').textContent = klar ? 'Matchen är slut' : 'kvar av matchen';
    $('bfStapel').style.width = (d.us + d.them > 0 ? Math.min(96, Math.max(4, d.us / (d.us + d.them) * 100)) : 50) + '%';
    byt($('bfLagg'), skillnad === 0 ? '<span>Det står lika</span>' : `<span>${klar ? (skillnad > 0 ? 'Du vann med' : 'Du förlorade med') : (skillnad > 0 ? 'Du leder med' : 'Du ligger under med')}</span> <b data-sprak-orort>${tal(Math.abs(skillnad))}</b>`);
    byt($('bfVi'), stod(d.vi)); byt($('bfDe'), stod(d.de));
    byt($('bfBooster'), d.boosters.length ? d.boosters.map(b => `<li>${foto(b)}<b>${orort(b.namn)}${b.aktiv ? '<span class="bf-har">Aktiv nyss</span>' : ''}</b><div class="bf-gar"><b>${b.saker ? 'Fick en booster' : 'Kan ha en'}${b.antal > 1 ? ` <span data-sprak-orort>×${b.antal}</span>` : ''}</b><span>Går ut om</span> <span data-sprak-orort>${kvar(b.kvarMs)}</span></div></li>`).join('') : '<li class="tom">Listan fylls när du vinner en match.</li>');
    ritaChatt(d.chatt, d.id);
    $('bfVarning').hidden = !d.varning;
  }

  let missar = 0;
  async function fraga() {
    try {
      const r = await fetch('/api/battle', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
      const d = r.ok ? await r.json() : null;
      if (!d || !d.battle) throw new Error('saknas');
      missar = 0; rita(d);
    } catch (_) {
      // En enstaka miss mitt i en match får inte släcka poängen.
      if (++missar >= 3 || $('bf').hidden) tom('Öppna fönstret från VYRA Desktop', 'Battle-fönstret finns i datorappen, under LIVE-kontroll.');
    }
    setTimeout(fraga, 1000);
  }
  setInterval(ritaTid, 250);
  fraga();
})();
