// ledram.js — LED-KAMERARAMEN: en ram runt kameran med rörligt ljus och streamerns eget namn (David 2026-12-31).
// Sju ramar: Cyber, Is, Eld, Guld, Pansar, Kunglig och Superbil. Metallen är en färdig bild med genomskinligt hål för kameran, ljuset och
// namnet ritas här. Kameran läggs bakom ramen i OBS eller LIVE Studio.
//
// PRESTANDA. Ljuset ritas EN gång per ram, färg och storlek, i två styrkor (svagt och fullt). Varje bildruta är
// sedan bara några kopior genom en roterande mask, högst 30 gånger i sekunden: ramen står på under hela sändningen.
(function () {
  'use strict';
  if (typeof wh !== 'function' || !window.VyraWidgets || window.VyraLedram) return;

  const TYP = 'templateLedFrame', NYCKEL = 'catalog:vyrapaket:ledram', B = 1200, H = 700, MAXNAMN = 18;
  const OVERLAY = new URLSearchParams(location.search).has('overlay');
  const MODELLER = [['cyber', 'Cyber', '#1f7bff', '#b02bff'], ['is', 'Is', '#1597ff', '#a8ecff'], ['eld', 'Eld', '#ff1a1a', '#ff8c12'], ['guld', 'Guld', '#ffab26', '#a03cff'], ['pansar', 'Pansar', '#3f8cff', '#9a4dff'], ['kunglig', 'Kunglig', '#ffbf4d', '#e3122f'], ['superbil', 'Superbil', '#4fc8ff', '#ff4fb4']];
  const FARGER = [['ram', 'Ramens egna färger'], ['rod', 'Röd', '#ff2338', '#ff7a1f'], ['gron', 'Grön', '#19ff7c', '#b6ff2e'], ['rosa', 'Rosa', '#ff3fa4', '#b04bff'], ['is', 'Isblå', '#39c8ff', '#dff6ff'], ['egen', 'Egna färger']];
  const LJUS = [['varv', 'Löper runt'], ['andas', 'Andas'], ['blink', 'Blinkar']];
  const STILAR = [['guld', 'Guld'], ['stal', 'Stål'], ['ljus', 'Lysande']];
  // Ljusbanorna i ramens mått (1200 × 700): [färg 0, 1 eller 2 = glider mellan båda, bredd, x, y, x, y …]. skylt = namnets ruta.
  const RAMAR = {
    cyber: { skylt: [490, 598, 220, 58], led: [[2,5,432,597,127,597,122,596,120,594,88,562,87,454,88,449,111,426,111,274,89,252,87,246,87,142,89,136,119,106,122,104,126,103,464,103,469,104,499,132,502,133,699,133,702,132,729,106,736,103,1074,103,1079,104,1112,137,1113,142,1113,247,1112,250,1110,252,1090,272,1089,274,1089,424,1090,427,1112,450,1113,452,1113,560,1112,562,1080,594,1078,596,1072,597,770,597],[0,6,43,140,43,96,82,57,126,57],[0,6,43,560,43,604,82,643,126,643],[0,6,1157,140,1157,96,1118,57,1074,57],[0,6,1157,560,1157,604,1118,643,1074,643],[1,10,474,66,504,104,696,104,726,66],[0,10,194,77,272,77],[0,10,928,77,1006,77],[1,10,66,408,66,292],[1,10,1134,292,1134,408],[0,10,1000,623,908,623],[0,10,292,623,200,623],[1,5,446,626,471,581,729,581,754,626,729,672,471,672,446,626]] },
    is: { skylt: [452, 602, 296, 50], led: [[0,7,392,643,111,643,93,639,82,634,68,622,60,613,51,597,48,585,47,573,47,121,49,109,54,97,60,87,68,78,82,66,93,61,105,58,117,57,442,57],[0,7,758,57,1083,57,1095,58,1107,61,1118,66,1132,78,1140,87,1146,97,1151,109,1153,121,1153,573,1152,585,1149,597,1140,613,1132,622,1118,634,1107,639,1089,643,808,643],[2,7,393,594,146,594,133,592,120,586,108,574,103,567,98,554,96,547,96,154,98,144,101,137,109,124,119,116,126,111,136,108,144,106,1054,106,1069,109,1082,116,1092,125,1098,135,1102,142,1104,155,1104,545,1103,552,1098,565,1092,575,1082,584,1072,590,1059,594,809,594],[1,11,72,131,80,116,89,103,102,92,111,87,121,82],[1,11,72,569,80,584,89,597,102,608,111,613,121,618],[1,11,1128,131,1123,121,1118,112,1107,99,1094,90,1079,82],[1,11,1128,569,1123,579,1118,588,1107,601,1094,610,1079,618],[1,8,1123,294,1133,294],[1,8,67,294,77,294],[1,8,1123,322,1133,322],[1,8,67,322,77,322],[1,8,1123,350,1133,350],[1,8,67,350,77,350],[1,8,1123,378,1133,378],[1,8,67,378,77,378],[1,8,1123,406,1133,406],[1,8,67,406,77,406],[1,10,512,72,530,98,670,98,688,72],[1,6,756,581,766,583,775,588,779,592,783,598,786,608,786,643,784,653,781,660,775,666,769,670,764,672,756,673,441,673,434,671,425,666,419,660,415,651,414,643,414,611,415,603,418,596,423,590,429,585,436,582,444,581,756,581]] },
    eld: { skylt: [458, 600, 286, 54], led: [[2,7,390,598,102,598,97,596,93,592,92,590,92,182,94,177,156,110,162,104,164,103,169,102,1096,102,1104,104,1106,106,1108,112,1108,534,1107,536,1059,589,1052,596,1049,598,824,598],[1,9,46,250,46,150,132,54,262,54],[1,9,1154,450,1154,550,1068,646,938,646],[0,8,800,76,1118,76,1138,96,1138,166],[0,8,340,624,82,624,62,604,62,534],[0,8,344,58,361,74,344,90],[1,8,382,58,399,74,382,90],[0,8,420,58,437,74,420,90],[1,8,458,58,475,74,458,90],[0,8,496,58,513,74,496,90],[1,8,534,58,551,74,534,90],[0,8,572,58,589,74,572,90],[1,8,610,58,627,74,610,90],[0,8,648,58,665,74,648,90],[0,8,1118,370,1134,357,1150,370],[0,8,82,330,66,343,50,330],[0,8,1118,342,1134,329,1150,342],[0,8,82,358,66,371,50,358],[0,8,1118,314,1134,301,1150,314],[0,8,82,386,66,399,50,386],[0,8,1118,286,1134,273,1150,286],[0,8,82,414,66,427,50,414],[0,8,1118,258,1134,245,1150,258],[0,8,82,442,66,455,50,442],[0,8,1118,230,1134,217,1150,230],[0,8,82,470,66,483,50,470],[1,6,431,577,804,577,771,677,398,677,431,577]] },
    guld: { skylt: [462, 600, 276, 52], led: [[0,9,176,80,470,80],[0,9,730,80,1024,80],[0,9,1130,190,1130,300],[0,9,1130,400,1130,510],[0,9,1024,620,800,620],[0,9,400,620,176,620],[0,9,70,510,70,400],[0,9,70,300,70,190],[1,8,98,127,62,123],[1,8,104,114,79,89],[1,8,117,108,113,72],[1,8,98,573,62,577],[1,8,104,586,79,611],[1,8,117,592,113,628],[1,8,1102,127,1138,123],[1,8,1096,114,1121,89],[1,8,1083,108,1087,72],[1,8,1102,573,1138,577],[1,8,1096,586,1121,611],[1,8,1083,592,1087,628],[1,6,50,350,70,327,90,350,70,373,50,350],[1,6,1110,350,1130,327,1150,350,1130,373,1110,350],[0,7,540,86,540,102],[0,7,560,82,560,102],[0,7,580,78,580,102],[1,7,600,74,600,102],[0,7,620,78,620,102],[0,7,640,82,640,102],[0,7,660,86,660,102],[1,6,414,626,446,580,754,580,786,626,754,672,446,672,414,626]] },
    // Pansar, Kunglig och Superbil: ljuset är två bilder (namn-led1 och namn-led2), en för varje färg. fast2: rubinerna är alltid röda.
    pansar: { skylt: [440, 604, 320, 58], bilder: true },
    kunglig: { skylt: [492, 583, 216, 50], bilder: true, fast2: true },
    superbil: { skylt: [466, 623, 268, 50], bilder: true },
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const klamp = (v, min, max, f) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : f; };
  const val = (lista, v) => lista.find(x => x[0] === v) || lista[0];
  const hex = (v, f) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : f;
  const widgetar = () => { try { return state && Array.isArray(state.widgets) ? state.widgets.filter(w => w && w.type === TYP) : []; } catch (_) { return []; } };
  function farger(w) {
    const m = val(MODELLER, w.lrModell), f = val(FARGER, w.lrFarg);
    return f[0] === 'ram' ? [m[2], m[3]] : f[0] === 'egen' ? [hex(w.lrF1, m[2]), hex(w.lrF2, m[3])] : [f[2], f[3]];
  }
  const namn = w => [...String(w.lrNamn == null ? '' : w.lrNamn).trim()].slice(0, MAXNAMN).join('');

  // ---------- ritningen ----------
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const css = (c, a) => `rgba(${c.map(v => Math.max(0, Math.min(255, Math.round(v)))).join()},${a == null ? 1 : a})`;
  const mod = (a, b) => ((a % b) + b) % b;
  const duk = (b, h) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return c; };
  // Var på varvet en riktning från mitten ligger, 0–1. Samma tal för alla lampor i samma riktning: ljuset följer med.
  function varvet(dx, dy) {
    const k = Math.max(Math.abs(dx) / 535, Math.abs(dy) / 275) || 1, x = dx / k, y = dy / k;
    return (y <= -274.9 ? x + 535 : x >= 534.9 ? 1345 + y : y >= 274.9 ? 2155 - x : 2965 - y) / 3240;
  }
  const RIKTNINGAR = Array.from({ length: 193 }, (_, i) => varvet(Math.cos(i / 192 * 2 * Math.PI), Math.sin(i / 192 * 2 * Math.PI)));

  function prickar(p) {
    const r = [];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], n = Math.max(1, Math.round(Math.hypot(dx, dy) / 6));
      for (let j = 0; j < n; j++) r.push([p[i] + dx * j / n, p[i + 1] + dy * j / n]);
    }
    r.push(p.slice(-2));
    return r;
  }
  function glod(f) {
    const c = duk(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, css(f, .55)); g.addColorStop(.35, css(f, .2)); g.addColorStop(1, css(f, 0));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return c;
  }
  // Ett lager lampor i en styrka. val(lampa) säger vilken färg lampan har, eller null om den inte hör till lagret.
  function lager(modell, bredd, styrka, farg) {
    const c = duk(bredd, Math.round(bredd * H / B)), x = c.getContext('2d'), sken = new Map();
    x.setTransform(c.width / B, 0, 0, c.height / H, 0, 0); x.lineCap = x.lineJoin = 'round';
    for (const [slag, br, ...p] of RAMAR[modell].led) {
      const f = farg(slag);
      if (!f) continue;
      const q = prickar(p), r = br * 4.6 * (.75 + .25 * styrka), nyckel = f.join();
      if (!sken.has(nyckel)) sken.set(nyckel, glod(f));
      x.globalCompositeOperation = 'lighter'; x.globalAlpha = styrka * .42;
      for (const [a, b] of q) x.drawImage(sken.get(nyckel), a - r, b - r, r * 2, r * 2);
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      x.beginPath(); q.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b));
      for (const [del, vitt] of [[1, 0], [.42, .72]]) { x.strokeStyle = css(mix(mix([10, 8, 14], f, .25 + .75 * styrka), [255, 255, 255], vitt * styrka)); x.lineWidth = br * del; x.stroke(); }
    }
    return c;
  }
  // Ramarna med ljuset som bild. Bilderna hämtas först när någon väljer ramen; under tiden syns metallen med släckt ljus.
  const hamtade = new Map();                               // ram → { klar, bilder, lofte }
  function ljusbilder(modell) {
    let h = hamtade.get(modell);
    if (!h) {
      hamtade.set(modell, h = { klar: false, bilder: [] });
      h.lofte = Promise.all([1, 2].map(n => new Promise((ja, nej) => {
        const i = new Image(); i.onload = () => ja(i); i.onerror = nej; i.src = `assets/ledram/${modell}-led${n}.webp`; h.bilder.push(i);
      }))).then(() => { h.klar = true; }, () => { setTimeout(() => hamtade.delete(modell), 5000); });
    }
    return h;
  }
  function bildlager(modell, bredd, styrka, f1, f2) {
    const c = duk(bredd, Math.round(bredd * H / B)), x = c.getContext('2d'), m = val(MODELLER, modell);
    ljusbilder(modell).bilder.forEach((bild, i) => {
      const d = duk(c.width, c.height), y = d.getContext('2d'), ny = i ? f2 : f1;
      y.drawImage(bild, 0, 0, d.width, d.height);
      if (ny !== m[2 + i] && !(i && RAMAR[modell].fast2)) {                            // annan färg: behåll ljusstyrkan och den vita kärnan
        const p = y.getImageData(0, 0, d.width, d.height), q = p.data, f = rgb(ny);
        for (let j = 0; j < q.length; j += 4) if (q[j + 3]) {
          const hog = Math.max(q[j], q[j + 1], q[j + 2]), vit = hog ? Math.pow(Math.min(q[j], q[j + 1], q[j + 2]) / hog, 1.6) : 0;
          for (let k = 0; k < 3; k++) q[j + k] = (f[k] + (255 - f[k]) * vit) * hog / 255;
        }
        y.putImageData(p, 0, 0);
      }
      if (styrka === 1 && 'filter' in x) for (const [oskarp, a] of [[18, .8], [6, .7]]) { x.filter = `blur(${oskarp * bredd / B}px)`; x.globalAlpha = a; x.drawImage(d, 0, 0); x.filter = 'none'; }
      x.globalAlpha = styrka; x.drawImage(d, 0, 0);
      if (styrka === 1) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = .4; x.drawImage(d, 0, 0); x.globalCompositeOperation = 'source-over'; }
      x.globalAlpha = 1;
    });
    return c;
  }
  const SVAGT = .3, gjorda = new Map();                    // ram, färger och bredd → de färdiga lagren
  function lagren(modell, f1, f2, bredd) {
    const nyckel = [modell, f1, f2, bredd].join('|');
    let l = gjorda.get(nyckel);
    if (!l && RAMAR[modell].bilder && !ljusbilder(modell).klar) return null;
    if (!l) {
      const a = rgb(f1), b = rgb(f2), fast = s => s === 2 ? null : s ? b : a;
      l = { duk: duk(bredd, Math.round(bredd * H / B)), tmp: duk(bredd, Math.round(bredd * H / B)) };
      for (const [namn, s] of [['svag', SVAGT], ['full', 1]]) l[namn] = RAMAR[modell].bilder ? [bildlager(modell, bredd, s, f1, f2)] : [lager(modell, bredd, s, fast), lager(modell, bredd, s, x => x === 2 ? a : null), lager(modell, bredd, s, x => x === 2 ? b : null)];
      while (gjorda.size >= 6) gjorda.delete(gjorda.keys().next().value);
    } else gjorda.delete(nyckel);
    gjorda.set(nyckel, l);
    return l;
  }
  const KONISK = typeof CanvasRenderingContext2D !== 'undefined' && !!CanvasRenderingContext2D.prototype.createConicGradient;
  function maska(x, c, styrka) {                           // behåll så mycket som styrka(varv) säger, runt ramens mitt
    let g = `rgba(0,0,0,${styrka(0)})`;
    if (KONISK) { g = x.createConicGradient(0, c.width / 2, c.height / 2); RIKTNINGAR.forEach((u, i) => g.addColorStop(i / 192, `rgba(0,0,0,${styrka(u).toFixed(3)})`)); }
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over';
  }
  function rita(ut, l, lage, t, svans) {
    const x = ut.getContext('2d'), d = l.duk, dx = d.getContext('2d'), tx = l.tmp.getContext('2d'), b = d.width, h = d.height;
    const glid = u => .5 + .5 * Math.sin((u * 2 - t * .1) * 2 * Math.PI);
    const lagg = (till, [fast, ena, andra]) => {
      till.drawImage(fast, 0, 0);
      if (!ena) return;
      till.drawImage(ena, 0, 0);
      tx.clearRect(0, 0, b, h); tx.drawImage(andra, 0, 0); maska(tx, l.tmp, KONISK ? glid : () => .5);
      till.drawImage(l.tmp, 0, 0);
    };
    x.clearRect(0, 0, b, h); lagg(x, l.svag);
    dx.clearRect(0, 0, b, h); lagg(dx, l.full);
    if (lage === 'andas' || !KONISK) { x.globalAlpha = .07 + .93 * (.5 + .5 * Math.sin(t * 2)); x.drawImage(d, 0, 0); x.globalAlpha = 1; return; }
    const takt = mod(t * 1.6, 1) < .5 ? 1 : 0;
    maska(dx, d, lage === 'blink' ? u => mod(Math.floor(u * 24), 2) === takt ? 1 : 0 : u => Math.pow(1 - mod(t * .2 - u, .5) * 2, svans));
    x.drawImage(d, 0, 0);
  }

  // Namnet krymper tills det ryms på skylten. Typsnittet laddas här, så att ramen inte beror på sidans css.
  let typsnitt = 'Archivo,"Segoe UI",sans-serif';
  try {
    const f = new FontFace('VyraLedram', 'url(assets/fonts/archivo/archivo-latin-wdth-normal.woff2)', { weight: '100 900', stretch: '62% 125%' });
    f.load().then(x => { document.fonts.add(x); typsnitt = 'VyraLedram,' + typsnitt; for (const m of minnen.values()) m.text = ''; varv(); }).catch(() => {});
  } catch (_) {}
  const STAL = [[0, '#ffffff'], [.48, '#c9d6e6'], [.52, '#8496ad'], [1, '#eef5ff']], GULD = [[0, '#fff6cf'], [.46, '#f6cb58'], [.54, '#c07f18'], [1, '#ffe08a']];
  function skriv(c, modell, text, stil, farg) {
    const x = c.getContext('2d'), [sx, sy, b, h] = RAMAR[modell].skylt, mx = sx + b / 2, my = sy + h / 2 + 2;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
    if (!text) return;
    x.setTransform(c.width / B, 0, 0, c.height / H, 0, 0);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    // Långa namn blir först smalare och sedan mindre, så att de går att läsa i mobilen.
    let px = 42;
    for (const [bredd, minst] of [['expanded', 34], ['normal', 32], ['extra-condensed', 9]]) {
      px = Math.min(42, px + 4);
      do x.font = `800 ${bredd} ${px}px ${typsnitt}`; while (x.measureText(text).width > b && --px > minst);
      if (x.measureText(text).width <= b) break;
    }
    if (stil === 'ljus') {
      const f = rgb(farg);
      x.shadowColor = css(f); x.fillStyle = css(mix(f, [255, 255, 255], .25));
      for (const s of [34, 16, 6]) { x.shadowBlur = s * c.width / B; x.fillText(text, mx, my, b); }
      x.shadowBlur = 0; x.fillStyle = css(mix(f, [255, 255, 255], .82)); x.fillText(text, mx, my, b);
      return;
    }
    const g = x.createLinearGradient(0, my - px * .42, 0, my + px * .42);
    for (const s of stil === 'stal' ? STAL : GULD) g.addColorStop(s[0], s[1]);
    x.strokeStyle = '#1a0e04'; x.lineWidth = 5; x.strokeText(text, mx, my + 2, b); x.fillStyle = g; x.fillText(text, mx, my, b);
  }

  // ---------- widgeten ----------
  const oldWh = wh;
  wh = function (w) {
    if (!w || w.type !== TYP) return oldWh(w);
    const bredd = klamp(w.width, 120, 1200, 400), valt = !OVERLAY && typeof selected !== 'undefined' && selected === w.id;
    const m = val(MODELLER, w.lrModell)[0], [f1, f2] = farger(w);
    return `<div class="widget vyra-ledram${valt ? ' selected' : ''}" data-id="${esc(w.id)}" data-lr-modell="${m}" data-lr-f1="${f1}" data-lr-f2="${f2}" data-lr-ljus="${val(LJUS, w.lrLjus)[0]}" data-lr-stil="${val(STILAR, w.lrStil)[0]}" data-lr-namn="${esc(namn(w))}" `
      + `style="left:${Number(w.x) || 0}px;top:${Number(w.y) || 0}px;width:${bredd}px;height:${Math.round(bredd * H / B)}px;z-index:${Number(w.layer) || 1}">`
      + `<img src="assets/ledram/${m}.webp" alt="" draggable="false"><canvas class="lr-ljus" aria-hidden="true"></canvas><canvas class="lr-namn" aria-hidden="true"></canvas>${valt ? '<span class="resize-handle">↘</span>' : ''}</div>`;
  };

  // Utan namn visar studion ett exempel, så att man ser var namnet hamnar. I OBS är skylten tom.
  const exempel = () => { const s = window.VyraLang; try { return String((s && s.t && s.t('Ditt namn')) || 'Ditt namn'); } catch (_) { return 'Ditt namn'; } };
  const minnen = new Map();                                // widgetens rot → { l, bredd, matt, text }
  function visa(rot, t, stort) {
    const d = rot.dataset, m = RAMAR[d.lrModell] && d.lrModell, ljus = rot.querySelector('.lr-ljus'), text = rot.querySelector('.lr-namn');
    if (!m || !ljus || !text || !ljus.getContext('2d')) return false;
    let k = minnen.get(rot);
    if (!k) minnen.set(rot, k = { bredd: 0, matt: -1, text: '' });
    // Storleken mäts en gång i sekunden: den ändras bara när någon drar i widgeten eller fönstret.
    if (k.matt < 0 || Math.abs(t - k.matt) >= 1) { k.matt = t; k.bredd = stort || Math.min(B, Math.max(360, Math.ceil(rot.getBoundingClientRect().width * (window.devicePixelRatio || 1) / 120) * 120)); }
    const h = Math.round(k.bredd * H / B);
    for (const c of [ljus, text]) if (c.width !== k.bredd || c.height !== h) { c.width = k.bredd; c.height = h; k.text = ''; }
    const visas = d.lrNamn || (OVERLAY ? '' : exempel()), nyckel = [m, visas, d.lrStil, d.lrF2, typsnitt].join('|');
    if (k.text !== nyckel) { k.text = nyckel; skriv(text, m, visas, d.lrStil, d.lrF2); }
    const l = lagren(m, d.lrF1, d.lrF2, k.bredd);
    if (l) rita(ljus, l, d.lrLjus, t, RAMAR[m].bilder ? 1.3 : 2.4); else ljus.getContext('2d').clearRect(0, 0, ljus.width, ljus.height);
    return true;
  }
  const levande = document.getElementsByClassName('vyra-ledram');
  let stillbild = false, senast = 0;
  function varv(nu) {
    const t = stillbild ? .6 : (nu == null ? performance.now() : nu) / 1000;
    for (const rot of [...levande]) visa(rot, t);
    for (const rot of minnen.keys()) if (!rot.isConnected) minnen.delete(rot);
  }
  function snurra(nu) {
    if (!levande.length) { if (minnen.size) minnen.clear(); if (gjorda.size) gjorda.clear(); setTimeout(() => requestAnimationFrame(snurra), 400); return; }
    if (!stillbild && nu - senast >= 32) { senast = nu; varv(nu); }
    requestAnimationFrame(snurra);
  }
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(snurra);
  // Pixelvakten: ljuset fryst mitt i ett varv.
  function stilla() { stillbild = true; varv(); return levande.length; }
  // Galleriets kort: en stillbild. Kortet ligger i en skugga, där varv() inte letar.
  function kort(rot) { 
    const ok = !!rot && visa(rot, .6, 480); minnen.delete(rot);
    const h = ok && RAMAR[rot.dataset.lrModell].bilder && ljusbilder(rot.dataset.lrModell);
    if (h && !h.klar) h.lofte.then(() => { if (h.klar) { visa(rot, .6, 480); minnen.delete(rot); } });
    return ok;
  }

  // ---------- panelen och katalogen ----------
  const ritaOm = () => { if (typeof render === 'function') render(); };
  const spara = () => { if (typeof save === 'function') save(); };
  const lista = (id, namn, alla, v) => `<label>${namn}<select id="${id}">${alla.map(x => `<option value="${x[0]}"${x[0] === val(alla, v)[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label>`;
  const oldProps = props;
  props = function () {
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return oldProps();
    const [f1, f2] = farger(w);
    return `<h3>LED-KAMERARAM</h3><div class="template-badge">RAM MED DITT NAMN</div><div hidden><input id="pt" value="LED-kameraram"><input id="pv" value=""></div>`
      + `<div class="property-group"><h4>INNEHÅLL</h4><label>Ditt namn<input id="lrNamn" type="text" maxlength="${MAXNAMN}" value="${esc(namn(w))}" placeholder="Ditt namn"></label><small id="lrInfo">Lägg kameran bakom ramen i OBS eller LIVE Studio.</small></div>`
      + `<div class="property-group"><h4>DESIGN</h4>${lista('lrModell', 'Ram', MODELLER, w.lrModell)}${lista('lrStil', 'Namnets stil', STILAR, w.lrStil)}${lista('lrFarg', 'Ljusets färg', FARGER, w.lrFarg)}<label>Färg 1<input id="lrF1" type="color" value="${f1}"></label><label>Färg 2<input id="lrF2" type="color" value="${f2}"></label></div>`
      + `<div class="property-group"><h4>ANIMATION</h4>${lista('lrLjus', 'Ljuset', LJUS, w.lrLjus)}</div>`
      + `<div class="property-group"><h4>POSITION & STORLEK</h4><div class="property-grid"><label>X<input id="propX" type="number" value="${Number(w.x) || 0}"></label><label>Y<input id="propY" type="number" value="${Number(w.y) || 0}"></label><label>Bredd<input id="propWidth" type="number" value="${Number(w.width) || 400}"></label><label>Lager<input id="propLayer" type="number" value="${Number(w.layer) || 1}"></label></div></div>`;
  };
  // Galleriets scen: välj ram på den stora bilden innan widgeten läggs till (katalog-scen.js).
  (window.VyraKatalogScenVal = window.VyraKatalogScenVal || []).push(Object.freeze({
    id: 'ledram', passar: w => !!w && w.type === TYP,
    grupper: () => [{ falt: 'lrModell', typ: 'vaxel', etikett: 'Ram', alternativ: MODELLER.map(m => ({ varde: m[0], namn: m[1] })) }],
  }));
  function katalog() {
    const cat = document.querySelector('.widget-catalog');
    if (!cat || cat.querySelector('[data-lr-skapa]')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.lrSkapa = '1'; b.dataset.catalogKey = NYCKEL;
    b.innerHTML = '<i class="vyra-pro-icon">▭</i><span><b>LED-kameraram</b><small>Ram runt kameran med rörligt ljus och ditt namn</small></span>';
    b.onclick = () => {
      if (!window.VyraWidgets || typeof state === 'undefined') return;
      const w = window.VyraWidgets.create(NYCKEL), v = b.__katScenVal && b.__katScenVal.lrModell;
      if (v) w.lrModell = val(MODELLER, v)[0];
      state.widgets.push(w); selected = w.id; spara(); ritaOm();
      if (typeof toast === 'function') toast('LED-kameraram skapad');
    };
    const sek = document.createElement('section'); sek.className = 'lr-katalog'; sek.innerHTML = '<h4>LED-KAMERARAM</h4>'; sek.append(b); cat.append(sek);
  }
  const oldBind = bind;
  bind = function () {
    oldBind();
    if (typeof view === 'undefined' || (view !== 'editor' && view !== 'overlay')) return;
    katalog(); varv();
    const w = typeof liveWidget === 'function' ? liveWidget(selected) : null;
    if (!w || w.type !== TYP) return;
    // save() kan byta ut state mot en ny kopia: varje ändring slår därför upp widgeten på nytt.
    const id = w.id, W = () => widgetar().find(x => x.id === id) || w;
    const pa = (sel, ev, fn) => { const el = document.querySelector(sel); if (el) el[ev] = fn; };
    // Namn och färg syns medan man skriver och drar, utan att panelen ritas om.
    const visaNu = () => { const x = W(), [f1, f2] = farger(x); for (const rot of [...levande]) if (rot.dataset.id === String(id)) { rot.dataset.lrNamn = namn(x); rot.dataset.lrF1 = f1; rot.dataset.lrF2 = f2; } varv(); };
    pa('#lrNamn', 'oninput', e => { W().lrNamn = e.target.value; visaNu(); });
    pa('#lrNamn', 'onchange', spara);
    for (const f of ['lrModell', 'lrStil', 'lrFarg', 'lrLjus']) pa('#' + f, 'onchange', e => {
      const x = W();
      if (f === 'lrFarg' && e.target.value === 'egen') [x.lrF1, x.lrF2] = farger(x);   // börja från färgerna som syns
      x[f] = e.target.value; spara(); ritaOm();
    });
    for (const f of ['lrF1', 'lrF2']) {
      pa('#' + f, 'oninput', e => { const x = W(); if (x.lrFarg !== 'egen') { [x.lrF1, x.lrF2] = farger(x); x.lrFarg = 'egen'; const s = document.querySelector('#lrFarg'); if (s) s.value = 'egen'; } x[f] = e.target.value; visaNu(); });
      pa('#' + f, 'onchange', spara);
    }
  };

  window.VyraLedram = Object.freeze({ typ: TYP, modeller: MODELLER.map(m => m[0]), stilla, kort, varvet });
  try { ritaOm(); } catch (_) {}
})();
