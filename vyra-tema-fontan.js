(function () {
  'use strict';
  // HJÄRTFONTÄNEN I TEMANA (2026-12-24). Hjärtan stiger underifrån över hela underkanten, högst 35 %
  // av sändningen, och poppar när de är framme. Rutan ligger längst ned (vyra-tema-neon.js ritar den); allt i den
  // ritas på en duk som bara rör sig medan det finns hjärtan.
  //
  // DRIVS AV LIKES från samma händelse som de andra fontänerna (vyra-live-event), med samma färskhetsregel som
  // like-fountain-portal.js arFarskLike: spelas historik upp när sidan laddas om ger den inga hjärtan.
  // De klassiska fontänernas triggers hoppar över en widget med vyraTema (media.js, like-fountain-portal.js).
  if (window.VyraTemaFontan) return;

  const FARSKT_MS = 15000;
  // Rutan i sina egna mått. Hjärtana börjar under kanten (y 306) och stiger högst 287: 35 % av 768 plus kanten.
  const B = 432, H = 288, START = 306, HOJD = 268.8;
  // Tolv banor över hela bredden, men bara var fjärde bakom TikToks kommentarer (x under 260).
  const BANOR = [284, 352, 60, 396, 316, 374, 190, 276, 338, 398, 126, 306], AVDRAG = [0, 30, 14, 44, 8, 24, 38, 18, 4, 34, 48, 12], CHATT = 260;
  // ring: ram runt profilbilden. Kungligt blå har ingen ram här (David), bara en tunn guldkant, och var sjätte är en fjäril.
  const TEMAN = {
    grekisk: { mapp: 'assets/tema/grekisk/', hjarta: [1, 2, 3], ring: [1, 2, 3], fjaril: [], storlek: 1.55,
      farg: [[255, 176, 20], [50, 165, 255], [255, 50, 165]], djup: ['#4a2300', '#04235c', '#4c0230'] },
    kung: { mapp: 'assets/tema/kung/', hjarta: [1, 2, 1], ring: [], fjaril: [1, 2], storlek: 1.65,
      farg: [[60, 110, 255], [255, 190, 60], [60, 110, 255]], djup: ['#050d2e', '#050d2e', '#050d2e'] }
  };
  const temaFor = id => TEMAN[Object.hasOwn(TEMAN, id || '') ? id : 'grekisk'];
  const MAXKO = 60, SLAPP = 0.13, SLAPP_MVP = 0.4, LIV = 2.1;

  const till = {};                      // widget-id -> tillstånd
  const bilder = {};                    // tema -> bilder
  let gar = false, sist = 0;
  const bild = src => { const i = new Image(); i.src = src; return i; };
  const redo = i => i && i.complete && i.naturalWidth > 0;
  const lugn = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (_) { return false; } };

  // Kungligt blå: en gnista i guld eller blått med mörk kant, som syns även på ljus bakgrund.
  function smyckesgnista(x, f) {
    x.translate(24, 24); x.beginPath();
    for (let i = 0; i < 8; i++) { const v = i * Math.PI / 4, r = i % 2 ? 7 : 22; x.lineTo(Math.cos(v) * r, Math.sin(v) * r); }
    x.closePath(); x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = f[0] > 200 ? '#5a3200' : '#030b3a'; x.stroke();
    x.fillStyle = `rgb(${f})`; x.fill(); x.fillStyle = '#ffffffb0'; x.beginPath(); x.arc(0, 0, 3.4, 0, 7); x.fill();
  }
  function ladda(tema) {
    if (bilder[tema]) return bilder[tema];
    const T = temaFor(tema);
    const prick = T.farg.map(f => {
      const k = document.createElement('canvas'); k.width = k.height = 48;
      const x = k.getContext('2d'); if (!x) return k;
      if (tema === 'kung') { smyckesgnista(x, f); return k; }
      const g = x.createRadialGradient(24, 24, 0, 24, 24, 24), r = a => `rgba(${f},${a})`;
      g.addColorStop(0, '#fff'); g.addColorStop(0.26, '#fff'); g.addColorStop(0.42, r(1)); g.addColorStop(0.62, r(0.45)); g.addColorStop(1, r(0));
      x.fillStyle = g; x.fillRect(0, 0, 48, 48); return k;
    });
    const hamtade = {}, en = n => hamtade[n] || (hamtade[n] = bild(T.mapp + n + '.webp'));
    bilder[tema] = { ring: T.ring.map(n => en('ring-' + n)), hjarta: T.hjarta.map(n => en('hjarta-' + n)), fjaril: T.fjaril.map(n => en('fjaril-' + n)), prick };
    return bilder[tema];
  }

  const hamta = id => till[id] || (till[id] = { hj: [], skarv: [], ko: 0, slapp: 0, nr: 0, folk: [], nod: null, tema: 'grekisk' });
  const mina = () => { try { return state.widgets.filter(w => w && w.type === 'templateLikeFountain' && Object.hasOwn(TEMAN, w.vyraTema || '')); } catch (_) { return []; } };
  const iOverlay = () => typeof VYRA_OVERLAY !== 'undefined' && !!VYRA_OVERLAY;
  function rotFor(id) {
    const t = till[id];
    if (t.nod) return t.nod.isConnected ? t.nod : null;
    for (const n of document.querySelectorAll('.widget.tn-fontan[data-id]')) if (n.dataset.id === String(id)) return n;
    return null;
  }

  // De senaste tittarna som gillat. Bara riktiga bilder: den som saknar bild ger ett vanligt hjärta.
  function minnsTittare(t, e) {
    const url = e && (e.profileImage || e.avatar);
    if (!url || /test-profile\.svg/.test(url)) return;
    const src = window.VyraSafe && VyraSafe.src ? VyraSafe.src(url) : String(url);
    if (!src || t.folk.some(p => p.src === src)) return;
    t.folk.unshift({ src, img: bild(src) });
    if (t.folk.length > 8) t.folk.length = 8;
  }
  function tappa(w, antal, e) {
    const t = hamta(w.id);
    t.tema = Object.hasOwn(TEMAN, w.vyraTema || '') ? w.vyraTema : 'grekisk';
    ladda(t.tema);
    minnsTittare(t, e);
    t.ko = Math.min(lugn() ? 4 : MAXKO, t.ko + Math.max(1, Math.min(30, Math.round(Number(antal) || 1))));
    if (!gar) { gar = true; sist = performance.now(); requestAnimationFrame(ruta); }
  }

  function slapp(t, mvp) {
    const nr = t.nr++;
    let x = BANOR[nr % 12];
    // Medan MVP:n visas stiger hjärtan bara till vänster om den.
    if (mvp && x > CHATT) x = [60, 190, 126][nr % 3];
    const folk = t.folk.filter(p => redo(p.img)), stor = nr % 7 === 3 && x > CHATT && folk.length ? folk[Math.floor(Math.random() * folk.length)] : null;
    t.hj.push({ x: x + (Math.random() - 0.5) * 10, dx: (Math.random() - 0.5) * 16, h: HOJD - AVDRAG[nr % 12] + 18, t: 0, l: LIV + Math.random() * 0.35,
      f: nr % 3, s: stor ? 13 : 9 + Math.random() * 3, p: stor, v: Math.random() * 6, b: nr % 6 === 5 });
  }
  function rund(c, K, x, y, r, f, img, nu, tema) {
    const kung = tema === 'kung', R = r * K * (kung ? 1.25 : 1), S = Math.min(img.naturalWidth, img.naturalHeight), ram = bilder[tema].ring[f];
    c.save(); c.translate(x * K, y * K);
    c.fillStyle = temaFor(tema).djup[f]; c.beginPath(); c.arc(0, 0, R * (kung ? 1 : 1.42), 0, 7); c.fill();
    c.save(); c.beginPath(); c.arc(0, 0, R, 0, 7); c.clip();
    c.drawImage(img, (img.naturalWidth - S) / 2, (img.naturalHeight - S) / 2, S, S, -R, -R, 2 * R, 2 * R); c.restore();
    if (kung) for (const [bredd, farg] of [[2.1, '#5a3200'], [1.4, '#f0b840']]) { c.lineWidth = bredd * K; c.strokeStyle = farg; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); }
    c.rotate(nu / 4000); if (redo(ram)) c.drawImage(ram, -R * 2.48, -R * 2.48, R * 4.96, R * 4.96);
    c.restore();
  }
  function rita(t, rot, d, nu) {
    const duk = rot.querySelector('.tn-duk'), c = duk && duk.getContext('2d');
    if (!c) return;
    const w = Math.round(rot.clientWidth * Math.min(2, (devicePixelRatio || 1) * 1.5)), h = Math.round(w * H / B);
    if (duk.width !== w || duk.height !== h) { duk.width = w; duk.height = h; }
    const K = w / B, T = temaFor(t.tema), bi = ladda(t.tema);
    c.clearRect(0, 0, w, h);
    for (const o of t.hj) {
      o.t += d;
      const p = Math.min(1, o.t / o.l), e = 1 - (1 - p) ** 1.55, x = o.x + o.dx * p + Math.sin(o.t * 2.1 + o.v) * 3 * p, y = START - o.h * e, q = (o.t - o.l) / 0.13;
      if (q >= 1) {
        o.bort = true;
        const n = o.p ? 18 : 12;
        for (let i = 0; i < n; i++) { const v = i / n * 6.283 + o.v, k = o.s * (i % 2 ? 2.7 : 1.9); t.skarv.push({ x, y, mx: Math.cos(v) * k, my: Math.sin(v) * k, f: o.f, t: 0, s: i % 2 ? 5 : 7 }); }
        t.skarv.push({ x, y, ring: o.s, f: o.f, t: 0 });
        continue;
      }
      const r = o.s * (0.55 + 0.45 * Math.min(1, o.t / 0.5)) * (q > 0 ? 1 + 0.38 * q : 1);
      if (o.p) rund(c, K, x, y, r * 0.92, o.f, o.p.img, nu, t.tema);
      else if (o.b && bi.fjaril.length && redo(bi.fjaril[o.v > 3 ? 1 : 0])) {
        const z = r * 1.9 * K;   // fjärilen slår med vingarna
        c.save(); c.translate(x * K, y * K); c.rotate(Math.sin(o.t * 1.8 + o.v) * 0.2); c.scale(0.55 + 0.45 * Math.abs(Math.sin(o.t * 7 + o.v)), 1);
        c.drawImage(bi.fjaril[o.v > 3 ? 1 : 0], -z, -z, 2 * z, 2 * z); c.restore();
      }
      else if (redo(bi.hjarta[o.f])) { const z = r * T.storlek * K; c.save(); c.translate(x * K, y * K); c.rotate(Math.sin(o.t * 1.8 + o.v) * 0.2); c.drawImage(bi.hjarta[o.f], -z, -z, 2 * z, 2 * z); c.restore(); }
    }
    t.hj = t.hj.filter(o => !o.bort);
    for (const g of t.skarv) {
      g.t += d;
      const p = Math.min(1, g.t / 0.5), e = 1 - (1 - p) ** 3;
      c.globalAlpha = 1 - p * p;
      if (g.ring) { c.strokeStyle = `rgb(${T.farg[g.f]})`; c.lineWidth = (1 - p) * 3.4 * K + 0.4; c.beginPath(); c.arc(g.x * K, g.y * K, (g.ring * 0.8 + g.ring * 1.5 * e) * K, 0, 7); c.stroke(); }
      else { const s = g.s * K * (1.25 - 0.5 * p); c.drawImage(bi.prick[g.f], (g.x + g.mx * e) * K - s / 2, (g.y + g.my * e + 14 * p * p) * K - s / 2, s, s); }
    }
    c.globalAlpha = 1;
    t.skarv = t.skarv.filter(g => g.t < 0.5);
  }
  function ruta(nu) {
    const d = Math.min(0.05, Math.max(0, (nu - sist) / 1000)); sist = nu;
    const mvp = !!document.querySelector('.canvas .vyra-tema-neon.tn-mvp.mvp-active');
    let kvar = false;
    for (const id of Object.keys(till)) {
      const t = till[id], rot = rotFor(id);
      if (!rot) { if (t.nod || !mina().some(w => String(w.id) === id)) delete till[id]; else { t.hj = []; t.skarv = []; t.ko = 0; } continue; }
      t.slapp -= d;
      if (t.ko > 0 && t.slapp <= 0) { t.ko--; t.slapp = mvp ? SLAPP_MVP : SLAPP; slapp(t, mvp); }
      const lever = t.ko > 0 || t.hj.length > 0 || t.skarv.length > 0;
      if (lever || t.levde) rita(t, rot, d, nu);
      if (lever !== rot.classList.contains('tn-live')) rot.classList.toggle('tn-live', lever);
      t.levde = lever; kvar = kvar || lever;
    }
    if (kvar) requestAnimationFrame(ruta); else gar = false;
  }

  function serverNu() {
    try { const n = Number(window.VyraLive.serverNu()); if (n > 0) return n; } catch (_) {}
    return Date.now();
  }
  function arFarskLike(e) {
    if (!e || !['like', 'likes'].includes(String(e.type || e.event || '').toLowerCase())) return false;
    const at = Number(e.at || (e.timestamp && Date.parse(e.timestamp)));
    return !(Number.isFinite(at) && at > 0 && serverNu() - at > FARSKT_MS);
  }
  addEventListener('vyra-live-event', ev => {
    const e = ev && ev.detail;
    if (!arFarskLike(e)) return;
    mina().forEach(w => { if (!(w.hidden && iOverlay())) tappa(w, Number(e.count || e.likeCount || e.value || 1), e); });
  });

  // Studions stillbild: visar var hjärtan kommer. Syns aldrig i sändningen (vyra-tema-neon.css).
  const STILL = [[60, 150, 1, 24], [126, 214, 2, 20], [190, 120, 3, 22], [284, 60, 1, 28], [316, 190, 2, 22], [352, 110, 3, 30], [396, 60, 2, 22], [338, 250, 1, 18], [398, 178, 1, 24]];
  const stillbild = tema => '<div class="tn-still">' + STILL.map(([x, y, f, s]) => `<i style="left:${(x / B * 100).toFixed(1)}%;top:${(y / H * 100).toFixed(1)}%;width:${(s * temaFor(tema).storlek / B * 100).toFixed(1)}%;background-image:url(${temaFor(tema).mapp}hjarta-${temaFor(tema).hjarta[f - 1]}.webp)"></i>`).join('') + '</div>';

  window.VyraTemaFontan = {
    stillbild, tappa, arFarskLike,
    // ▶ Testa widget: klonen finns inte i state, så noden pekas ut.
    spelaPa(nod, k) { if (!nod || !nod.querySelector('.tn-duk')) return false; hamta(k.id).nod = nod; return true; },
    glom(id) { const t = till[id]; if (!t) return; if (t.nod) t.nod.classList.remove('tn-live'); delete till[id]; },
    antal(id) { const t = till[id]; return t ? t.hj.length + t.ko : 0; },
    stigMs: () => (LIV + 0.35 + 0.13 + 0.5) * 1000
  };
})();
