'use strict';
// Guardian Emblem · G-STEG-HÖJD. Växer prakten på riktigt, mätt i en riktig webbläsare.
//
// VARFÖR INTE JSDOM. Allt här kräver layout och en riktig animationsmotor: rektanglar (jsdom ger
// 0×0), ärvd opacitet genom en kedja och transformmatriser. tests/guardian-emblem-fas.test.js äger
// registren, tiderna och markupen; den här filen äger den enda frågan jsdom inte kan svara på —
// SYNS det, och växer det åt rätt håll.
//
// §8 STYR VARJE PÅSTÅENDE. DOM-existens är inte synlighet. En del kan finnas, ha rätt klass och
// ändå vara osynlig — monterad utanför bild, släckt av en förälder, eller nollstor. Måtten här är
// därför rektangel + EFFEKTIV (ärvd) opacitet, aldrig `querySelector(...) !== null`.
//
// LÅDANS HÖJD HÅLLS KONSTANT I ALLA FYRA STEGEN, med flit. Fabriken ger varje steg en egen
// utgångshöjd, och att mäta den hade bara läst tillbaka en siffra jsdom redan vaktar — ett prov
// som bevisar sin egen fixtur. Det som mäts är i stället DELARNAS omfång: översta delens ovankant
// till understa delens underkant. Växer det när lådan står stilla, så är det prakten som växer.
//
// FASERNA PINNAS, INTE SOVS. Varje animation sätts till sin egen `currentTime` via Web Animations
// API, och `render()` körs före varje mätning så noden är ny och animationsfri — en pausad
// animation överlever att dess CSS-regel slutar gälla, och `cancel()`/`play()` ger detachade
// respektive dubblerade animationer (lärdom 5 i checkpoint 33 och mätningen i PR #222).
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), http = require('http'), fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

function servera() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
    const fil = path.join(ROOT, rel);
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) {
      res.writeHead(404); res.end('nej'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

let server, browser, bas;
let skip = hoppaOver();

test.before(async () => {
  if (skip) return;
  browser = await startaWebblasare();
  if (!browser) throw new Error('hittade en webblasare men kunde inte starta den - se tests/helpers/webblasare.js');
  server = await servera();
  bas = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});

const STEG = ['1', '2', '3', '4'];
const LADHOJD = 700;   // samma i alla fyra stegen — se filhuvudet

// Mätfunktionerna körs INNE i sidan.
const MATARE = `(() => {
  const box = () => document.querySelector('.guardian-emblem');
  window.__geMatt = () => {
    const b = box();
    const img = b.querySelector('.ge-bild>img');
    const hal = b.querySelector('.ge-avatar');
    const lada = b.getBoundingClientRect();
    const ir = img.getBoundingClientRect();
    const hr = hal.getBoundingClientRect();
    const delar = [...b.querySelectorAll('.ge-bild,.ge-namn,.ge-undertext')]
      .map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
    return {
      laddad: img.complete && img.naturalWidth > 0,
      naturlig: img.naturalWidth + 'x' + img.naturalHeight,
      src: img.getAttribute('src'),
      bildBredd: +ir.width.toFixed(1), bildHojd: +ir.height.toFixed(1),
      halBredd: +hr.width.toFixed(1), halHojd: +hr.height.toFixed(1),
      // Hålets mitt uttryckt i BILDENS egna koordinater, 0–1.
      halMittX: +((hr.left + hr.width / 2 - ir.left) / ir.width).toFixed(4),
      halMittY: +((hr.top + hr.height / 2 - ir.top) / ir.height).toFixed(4),
      omfangHojd: +(Math.max(...delar.map(r => r.bottom)) - Math.min(...delar.map(r => r.top))).toFixed(1),
      omfangBredd: +(Math.max(...delar.map(r => r.right)) - Math.min(...delar.map(r => r.left))).toFixed(1),
      ladBredd: +lada.width.toFixed(1), ladHojd: +lada.height.toFixed(1),
    };
  };
  // Läser en pixel UR SJÄLVA KONSTVERKET. Sidan serveras från samma origin, så duken smutsas inte.
  window.__gePixel = (u, v) => {
    const img = box().querySelector('.ge-bild>img');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(Math.round(u * img.naturalWidth), Math.round(v * img.naturalHeight), 1, 1).data;
    const max = Math.max(d[0], d[1], d[2]), min = Math.min(d[0], d[1], d[2]);
    return { r: d[0], g: d[1], b: d[2], a: d[3], mattnad: max - min, ljus: max };
  };
  window.__geFas = (namn, ms) => {
    render();
    const b = box();
    if (namn) b.classList.add('ge-fas-' + namn);
    void b.offsetWidth;
    if (typeof ms === 'number') {
      const alla = [...b.getAnimations()];
      b.querySelectorAll('*').forEach(n => alla.push(...n.getAnimations()));
      alla.forEach(a => { a.pause(); a.currentTime = ms });
      void b.offsetWidth;
    }
  };
  return true;
})()`;

const cache = new Map();

async function sida(steg) {
  if (cache.has(steg)) return cache.get(steg);
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, locale: 'sv-SE' });
  await page.goto(`${bas}/studio.html?open=layout`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!document.querySelector('.editor-shell'), null,
    { timeout: 30000, polling: 100 });
  await page.waitForTimeout(2500);
  const start = await page.evaluate(([s, h]) => {
    try {
      state.widgets.length = 0;
      const w = window.VyraWidgets.create('catalog:guardianemblem:' + s);
      w.x = 60; w.y = 40; w.height = h; w.guardianLang = 'sv'; w.guardianUsername = '@TestGuardian';
      state.widgets.push(w); selected = null; render();
      return { finns: !!document.querySelector('.guardian-emblem') };
    } catch (e) { return { finns: false, fel: String(e && e.message || e) } }
  }, [steg, LADHOJD]);
  const svar = { page };
  if (!start.finns) svar.fel = `steg ${steg} renderades inte${start.fel ? ': ' + start.fel : ''}`;
  else {
    await page.evaluate(MATARE);
    // Bilden laddas asynkront; utan den här väntan mäter provet en tom låda.
    await page.waitForFunction(() => {
      const i = document.querySelector('.guardian-emblem .ge-bild>img');
      return i && i.complete && i.naturalWidth > 0;
    }, null, { timeout: 15000, polling: 100 }).catch(() => {});
  }
  cache.set(steg, svar);
  return svar;
}

const matt = page => page.evaluate(() => window.__geMatt());
const pixel = (page, u, v) => page.evaluate(([u, v]) => window.__gePixel(u, v), [u, v]);

async function skarmbild(page,namn) {
  if(!process.env.VYRA_GUARDIAN_QA_DIR)return;
  fs.mkdirSync(process.env.VYRA_GUARDIAN_QA_DIR,{recursive:true});
  await page.locator('.gem-model').screenshot({path:path.join(process.env.VYRA_GUARDIAN_QA_DIR,namn+'.png')});
}

async function allaSteg() {
  const ut = {};
  for (const s of STEG) {
    const { page, fel } = await sida(s);
    assert.ok(!fel, `kontrollmätning: ${fel}`);
    ut[s] = await matt(page);
    assert.ok(ut[s].laddad, `steg ${s}: bilden ${ut[s].src} laddades aldrig — widgeten är tom i overlayn`);
  }
  return ut;
}

// ================================================================================================
// G-BILD — KONSTVERKET ÄR FAKTISKT DÄR
//
// Det här är provet som jsdom aldrig kan ersätta. En felstavad sökväg, en fil som inte committades,
// en bild som ligger utanför den serverade katalogen — allt ger samma sak i jsdom: markup som ser
// perfekt ut. Först en riktig webbläsare säger om bilden VERKLIGEN laddades.
// ================================================================================================

test('G-BILD: varje steg laddar sin bild på riktigt', { skip }, async () => {
  const m = await allaSteg();
  for (const s of STEG) {
    assert.ok(m[s].naturlig !== '0x0', `steg ${s}: bilden har inga mått`);
    assert.ok(m[s].bildBredd > 300, `steg ${s}: bilden målas ${m[s].bildBredd} px bred i en 400 px låda`);
  }
});

test('G-BILD: avatarhålet landar på konstverkets egen platshållarskiva', { skip }, async () => {
  // GEOMETRINS ENDA ÄRLIGA PROV. Tabellen säger var hålet sitter; det här läser pixeln som faktiskt
  // ligger där i bilden och kräver att den är mörk och omättad — alltså skivan, inte guldet.
  // Kontrollmätningen ligger i samma prov: en punkt en bit UTANFÖR hålet ska vara mättad eller ljus,
  // annars mäter provet en bild som är mörk överallt.
  for (const s of STEG) {
    const { page, fel } = await sida(s);
    assert.ok(!fel, `kontrollmätning: ${fel}`);
    const m = await matt(page);
    const inne = await pixel(page, m.halMittX, m.halMittY);
    assert.ok(inne.a > 200, `steg ${s}: hålets mitt är genomskinlig — tabellen pekar utanför emblemet`);
    assert.ok(inne.mattnad < 40 && inne.ljus < 190,
      `steg ${s}: hålets mitt är mättad/ljus (${inne.r},${inne.g},${inne.b}) — tabellen pekar på guldet, inte på skivan`);
    // Kontrollmätningen tar en RING av punkter runt hålet, inte en enda. En enskild punkt landar
    // förr eller senare i en genomskinlig lucka mellan två guldblad — uppmätt i steg 2, där punkten
    // 0,34 åt höger föll utanför emblemet och rapporterade svart. Ett prov vars kontroll beror på
    // var i ornamentet man råkar peka mäter ornamentet, inte påståendet.
    const ring = [];
    for (let i = 0; i < 12; i++) {
      const v = i / 12 * Math.PI * 2;
      const u = m.halMittX + Math.cos(v) * 0.30, w = m.halMittY + Math.sin(v) * 0.30 / (m.bildHojd / m.bildBredd);
      if (u < 0.02 || u > 0.98 || w < 0.02 || w > 0.98) continue;
      ring.push(await pixel(page, u, w));
    }
    const malade = ring.filter(q => q.a > 200);
    assert.ok(malade.length >= 4,
      `kontrollmätning steg ${s}: bara ${malade.length} av ${ring.length} punkter runt hålet är målade`);
    assert.ok(malade.some(q => q.mattnad > 40 || q.ljus > 190),
      `kontrollmätning steg ${s}: ingen punkt runt hålet är mättad eller ljus — bilden är mörk överallt och provet mäter ingenting`);
  }
});

// ================================================================================================
// G-STEG-HÖJD — PRAKTEN VÄXER, OCH DET SYNS
// ================================================================================================

test('G-STEG-HÖJD: emblemets målade omfång växer för varje steg, med lådan konstant', { skip }, async () => {
  const m = await allaSteg();
  assert.deepEqual([...new Set(STEG.map(s => m[s].ladHojd))], [LADHOJD],
    `lådan är inte lika hög i alla steg — då mäter provet fixturen, inte prakten`);
  const h = STEG.map(s => m[s].omfangHojd);
  for (let i = 1; i < STEG.length; i++) {
    assert.ok(h[i] > h[i - 1],
      `steg ${STEG[i]} målar inte högre än steg ${STEG[i - 1]}: ${h.join(' / ')} px`);
  }
});

test('G-STEG-HÖJD: inget steg målar utanför sin 400 px breda låda', { skip }, async () => {
  const m = await allaSteg();
  for (const s of STEG) {
    assert.equal(m[s].ladBredd, 400, `steg ${s} har inte 400 px bred låda`);
    assert.ok(m[s].omfangBredd <= 400.5,
      `steg ${s} målar ${m[s].omfangBredd} px brett i en 400 px låda — kanterna klipps i overlayn`);
  }
});

test('G-STEG-HÖJD: avatarhålet är runt i renderad form', { skip }, async () => {
  // Tabellen bär procenttal mot en bild med egen proportion. Att de blir en CIRKEL på skärmen är ett
  // annat påstående än att talen ser rimliga ut, och det är det här provet som mäter det.
  const m = await allaSteg();
  for (const s of STEG) {
    const kvot = m[s].halBredd / m[s].halHojd;
    // 2 %, inte 12: med 0.88-1.14 gick ett hål på 165x155 px (6,5 % ovalt, steg 3) igenom
    // (verifieringen 2026-10-18). Profilbilden ritas nu som en cirkel inskriven i hålet.
    assert.ok(kvot > 0.98 && kvot < 1.02,
      `steg ${s}: hålet renderas ${m[s].halBredd}×${m[s].halHojd} px — det är ingen cirkel`);
  }
});

for (const model of ['emerald','sapphire']) {
test(model + ': bilden laddas, har riktig alfa och ett runt avatarhål', { skip }, async () => {
  const {page,fel}=await sida('model:' + model);
  assert.ok(!fel,fel);
  const m=await matt(page);
  assert.ok(m.laddad,'den nya bildfilen måste följa med webbplatsen');
  assert.ok(m.src.endsWith('/guardian-emblem/' + model + '.png'));
  assert.ok(Math.abs(m.halBredd-m.halHojd)<1,'profilbilden ska vara rund');
  for(const [u,v] of [[.02,.02],[.98,.02],[.02,.98],[.98,.98],[m.halMittX,m.halMittY]]) {
    assert.ok((await pixel(page,u,v)).a<8,'bakgrund och avatarhål ska vara genomskinliga');
  }
  assert.ok((await pixel(page,.5,.32)).a>240,'kontroll: hjorthuvudet ska vara kvar');
  if(model==='sapphire') {
    const minAlpha=await page.evaluate(()=>{
      const b=document.querySelector('.gem-sapphire'),img=b.querySelector('.ge-bild>img'),avatar=b.querySelector('.ge-avatar');
      const r=img.getBoundingClientRect(),h=avatar.getBoundingClientRect(),s=img.naturalWidth/r.width;
      const cx=(h.left+h.width/2-r.left)*s,cy=(h.top+h.height/2-r.top)*s,radius=h.width*s/2;
      const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
      const g=c.getContext('2d');g.drawImage(img,0,0);const d=g.getImageData(0,0,c.width,c.height).data;
      let min=255;
      for(let i=0;i<720;i++){
        const a=i*Math.PI/360,x=Math.round(cx+Math.cos(a)*radius),y=Math.round(cy+Math.sin(a)*radius);
        min=Math.min(min,d[(y*c.width+x)*4+3]);
      }
      return min;
    });
    assert.ok(minAlpha>240,'profilcirkelns ytterkant måste täckas av guldringen, utan läckande fotokanter');
  }
});

test(model + ': intro, öppning, hyllning och avslut syns i rätt ordning', { skip }, async () => {
  const {page}=await sida('model:' + model);
  await page.evaluate(()=>{
    Object.assign(state.widgets[0],{height:570,guardianAvatar:'assets/images/test/test-profile.png',guardianUsername:'@David_Yakoop88',guardianCustomText:'Tack för ditt beskydd 💙'});
    render();
  });
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('.gem-model img')].map(i=>i.decode())));
  const synlighet=()=>page.evaluate(()=>Object.fromEntries(['ge-bild','gem-intro','gem-rubrik','ge-namn','gem-aura'].map(klass=>{
    const el=document.querySelector('.gem-model .'+klass);
    return [klass,Number(getComputedStyle(el).opacity)];
  })));
  await page.evaluate(()=>window.__geFas('ljus',300));
  let v=await synlighet();assert.equal(v['ge-bild'],0);assert.ok(v['gem-intro']>.9);
  await skarmbild(page,model+'-1-intro');
  await page.evaluate(()=>window.__geFas('oppna',1190));
  v=await synlighet();assert.ok(v['ge-bild']>.9);assert.ok(v['ge-namn']>.9);
  await skarmbild(page,model+'-2-oppning');
  await page.evaluate(()=>window.__geFas('hyllning',900));
  v=await synlighet();assert.equal(v['ge-namn'],1);assert.equal(v['gem-rubrik'],1);
  await skarmbild(page,model+'-3-hyllning');
  await page.evaluate(()=>window.__geFas('upplosning',400));
  await skarmbild(page,model+'-4-avslut');
  await page.evaluate(()=>window.__geFas('upplosning',800));
  v=await synlighet();for(const k of ['ge-bild','gem-rubrik','ge-namn','gem-aura'])assert.equal(v[k],0,k+' ska ha tonat ut');
});

test(model + ': reducerad rörelse stänger av samtliga animationer', { skip }, async () => {
  const {page}=await sida('model:' + model);
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const fas of ['ljus','oppna','hyllning','upplosning']) {
    await page.evaluate(f=>window.__geFas(f,300),fas);
    const n=await page.evaluate(()=>document.querySelector('.gem-model').getAnimations({subtree:true}).length);
    assert.equal(n,0,'rörelse kvar i '+fas);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
});

test(model + ': profilbilden följer ramen i flera storlekar och texten ryms under den', { skip }, async () => {
  const {page}=await sida('model:' + model);
  for (const width of [280,400,560]) {
    await page.evaluate(w => {
      Object.assign(state.widgets[0],{width:w,height:Math.round(w*570/400),guardianAvatar:'assets/images/test/test-profile.png',
        guardianUsername:'@David_Yakoop88',guardianCustomText:'Tack för ditt beskydd 💙'});
      render();
    },width);
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('.gem-model img')].map(i=>i.decode())));
    const m=await page.evaluate(()=>{
      const box=document.querySelector('.gem-model'),art=box.querySelector('.ge-bild>img'),avatar=box.querySelector('.ge-avatar'),photo=avatar.querySelector('img');
      const b=box.getBoundingClientRect(),a=art.getBoundingClientRect(),h=avatar.getBoundingClientRect(),p=photo.getBoundingClientRect();
      const name=box.querySelector('.ge-namn'),title=box.querySelector('.gem-rubrik'),text=box.querySelector('.ge-undertext');
      const n=name.getBoundingClientRect(),t=title.getBoundingClientRect(),u=text.getBoundingClientRect();
      return {round:Math.abs(h.width-h.height),fill:Math.abs(p.width-h.width)+Math.abs(p.height-h.height),fit:getComputedStyle(photo).objectFit,
        radius:getComputedStyle(avatar).borderRadius,clip:getComputedStyle(avatar).overflow,
        layer:Number(getComputedStyle(art).zIndex)>Number(getComputedStyle(avatar).zIndex),
        inside:h.left>=a.left&&h.right<=a.right&&h.top>=a.top&&h.bottom<=a.bottom,
        name:name.textContent,text:text.textContent,ordered:a.bottom<=t.top+1&&t.bottom<=n.top+1&&n.bottom<=u.top+1,
        fits:[n,t,u].every(r=>r.left>=b.left-1&&r.right<=b.right+1&&r.bottom<=b.bottom+1),
        nameFits:name.scrollWidth<=name.clientWidth+1};
    });
    assert.ok(m.round<1,width+' px: profilen är oval');
    assert.ok(m.fill<1,width+' px: fotot fyller inte profilcirkeln');
    assert.equal(m.fit,'cover');assert.equal(m.radius,'50%');assert.equal(m.clip,'hidden');
    assert.ok(m.layer&&m.inside,'ringen ska ligga framför fotot och hålet inom konstverket');
    assert.equal(m.name,'@David_Yakoop88');assert.equal(m.text,'Tack för ditt beskydd 💙');
    assert.ok(m.ordered&&m.fits&&m.nameFits,width+' px: rubrik, namn eller text överlappar/klipps');
  }
});
}

test('Blå kristall: en Guardian-entré genom livevägen visar rätt person och avslutas helt', { skip }, async () => {
  const page=await browser.newPage({viewport:{width:1400,height:1000},locale:'sv-SE'});
  const fel=[];page.on('pageerror',e=>fel.push(e.message));
  try {
    await page.goto(`${bas}/studio.html?overlay=1`,{waitUntil:'load'});
    await page.waitForFunction(()=>!!window.VyraGuardianModels&&!!window.VyraGuardian&&!!window.VyraAlertQueue,null,{timeout:30000});
    await page.evaluate(()=>{
      const w=VyraWidgets.create('catalog:guardianemblem:model:sapphire');
      Object.assign(w,{x:40,y:30,guardianLang:'sv',guardianCustomText:'Tack för ditt beskydd 💙',guardianUsername:'@Reserv',guardianAvatar:'assets/images/test-profile.svg'});
      state.widgets=[w];selected=null;render();
      window.__guardianFaser=[];
      const box=document.querySelector('.gem-sapphire');
      new MutationObserver(()=>{
        const f=[...box.classList].find(c=>c.startsWith('ge-fas-'));
        if(f&&window.__guardianFaser.at(-1)!==f)window.__guardianFaser.push(f);
      }).observe(box,{attributes:true,attributeFilter:['class']});
    });
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('.gem-sapphire img')].map(i=>i.decode())));
    const vila=await page.evaluate(()=>({overlay:document.documentElement.classList.contains('overlay-output'),
      bakgrund:getComputedStyle(document.body).backgroundColor,opacity:getComputedStyle(document.querySelector('.gem-sapphire')).opacity}));
    assert.ok(vila.overlay);assert.equal(vila.opacity,'0');assert.match(vila.bakgrund,/rgba\(0, 0, 0, 0\)|transparent/);
    await page.evaluate(()=>window.routeLiveBattleEvent({type:'guardian',username:'@David_Yakoop88',profileImage:location.origin+'/assets/images/test/test-profile.png'}));
    await page.waitForFunction(()=>document.querySelector('.gem-sapphire').classList.contains('ge-fas-hyllning'),null,{timeout:10000,polling:50});
    await page.evaluate(()=>document.querySelector('.gem-sapphire .ge-avatar img').decode());
    const live=await page.evaluate(()=>{
      const b=document.querySelector('.gem-sapphire');
      const effective=el=>{let o=1;for(let n=el;n;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility==='hidden')return 0;o*=Number(c.opacity)}return o};
      return {namn:b.querySelector('.ge-namn').textContent,text:b.querySelector('.ge-undertext').textContent,
        foto:b.querySelector('.ge-avatar img').src,synliga:['.ge-bild','.ge-avatar img','.ge-namn','.ge-undertext'].map(s=>effective(b.querySelector(s)))};
    });
    assert.equal(live.namn,'@David_Yakoop88');assert.equal(live.text,'Tack för ditt beskydd 💙');
    assert.ok(live.foto.endsWith('/assets/images/test/test-profile.png'));
    assert.ok(live.synliga.every(o=>o>.95),'profilbild, namn och egen text ska verkligen synas i sändningen');
    if(process.env.VYRA_GUARDIAN_QA_DIR){
      fs.mkdirSync(process.env.VYRA_GUARDIAN_QA_DIR,{recursive:true});
      await page.locator('.gem-sapphire').screenshot({path:path.join(process.env.VYRA_GUARDIAN_QA_DIR,'sapphire-live.png')});
    }
    await page.waitForFunction(()=>!document.querySelector('.gem-sapphire').classList.contains('ge-active'),null,{timeout:10000,polling:50});
    assert.deepEqual(await page.evaluate(()=>window.__guardianFaser),['ge-fas-ljus','ge-fas-oppna','ge-fas-hyllning','ge-fas-upplosning']);
    assert.equal(await page.locator('.gem-sapphire').evaluate(e=>getComputedStyle(e).opacity),'0');
    await page.evaluate(()=>window.routeLiveBattleEvent({type:'guardian',username:'@Mira',profileImage:location.origin+'/assets/images/test-profile.svg'}));
    await page.waitForFunction(()=>document.querySelector('.gem-sapphire .ge-namn').textContent==='@Mira',null,{timeout:10000,polling:50});
    assert.ok((await page.locator('.gem-sapphire .ge-avatar img').getAttribute('src')).endsWith('/assets/images/test-profile.svg'),'nästa besökare får sin egen profilbild');
    assert.deepEqual(fel,[],'runtimefel i den riktiga overlay-sidan');
  } finally {await page.close()}
});

// ================================================================================================
// G-LADDORDNING — ENTRÉN SYNS OAVSETT NÄR guardian-emblem-fas.js ANLÄNDER
//
// Sändningen 2026-10-18: Blå kristall och Grön aura syntes INTE när en Guardian kom in, guldet gjorde
// det. Uppmätt i den riktiga overlayn: laddades fas-filen efter runtime-controls.js 500 ms-lindning
// blev kedjan kö -> fas -> kö -> trigger. Alerten kom 8 s sent och utan ge-fas-*, och
// guardian-emblem-models.css dolde varje låda med ge-active men utan fasklass. Guldet syntes
// statiskt; modellerna hade opacitet 0 hela entrén. Saknades fas-filen helt blev det samma sak.
//
// Proven går genom samma väg som en sändning: overlay.html?access=, state från
// /api/overlay-access, och eventet i bryggans fältform på SSE-strömmen.
// ================================================================================================
const LO_TOKEN = 'provtoken-laddordning-aldrig-i-produktion';
function serveraLaddordning(lage, state) {
  const strommar = [];
  const srv = http.createServer((req, res) => {
    const u = String(req.url || '').split('?')[0];
    if (u === '/api/overlay-access/' + LO_TOKEN) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, overlay: { id: 'OV-LO', version: 1, state } })); return;
    }
    if (u === '/api/overlay-access/' + LO_TOKEN + '/events/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' });
      res.write(': oppen\n\n'); strommar.push(res); return;
    }
    if (u.startsWith('/api/')) { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{}'); return; }
    const fil = path.join(ROOT, decodeURIComponent(u).replace(/^\/+/, ''));
    if (!fil.startsWith(ROOT) || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) { res.writeHead(404); res.end('nej'); return; }
    const fas = /guardian-emblem-fas\.js$/.test(u);
    if (fas && lage === 'blockerad') { res.writeHead(404); res.end('blockerad'); return; }
    const skicka = () => { res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' }); fs.createReadStream(fil).pipe(res); };
    if (fas && lage === 'sen') setTimeout(skicka, 4000); else skicka();
  });
  const sand = data => strommar.forEach(r => { try { r.write('event: live\ndata: ' + JSON.stringify(data) + '\n\n') } catch (_) {} });
  const stang = () => { strommar.forEach(r => { try { r.end() } catch (_) {} }); return new Promise(r => srv.close(r)) };
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ bas: `http://127.0.0.1:${srv.address().port}`, sand, stang })));
}

async function entreUnderLaddordning(lage, nyckel) {
  // Widgeten byggs av fabriken, precis som katalogens "Lägg till i Layout", och serialiseras som molnet.
  const p0 = await browser.newPage();
  await p0.goto(`${bas}/studio.html`, { waitUntil: 'load' });
  await p0.waitForFunction(() => !!window.VyraWidgets, null, { timeout: 30000 });
  const w = await p0.evaluate(k => { const w = VyraWidgets.create(k); Object.assign(w, { x: 40, y: 30, guardianLang: 'sv' }); return JSON.parse(JSON.stringify(w)) }, nyckel);
  await p0.close();
  const lo = await serveraLaddordning(lage, { widgets: [w] });
  const sida = await browser.newPage({ viewport: { width: 1080, height: 1000 }, locale: 'sv-SE' });
  const fel = []; sida.on('pageerror', e => fel.push(e.message));
  // Kontrollmätningen läser laddtiderna ur performance-bufferten, som rymmer 250 resurser som
  // standard. Overlayn fyller den (uppmätt 2026-10-25: exakt 250), och fas-filen — som riggen
  // fördröjer över en sekund — kom efter att bufferten var full och syntes aldrig i mätningen,
  // fast den laddats. Större buffert innan sidan laddas, så mätningen ser hela ordningen.
  await sida.addInitScript(() => { try { performance.setResourceTimingBufferSize(2000) } catch (_) {} });
  try {
    await sida.goto(`${lo.bas}/overlay.html?access=${LO_TOKEN}`, { waitUntil: 'load' });
    await sida.waitForFunction(() => !!window.VyraGuardianModels && !!window.VyraGuardian && !!window.VyraAlertQueue
      && !!document.querySelector('.guardian-emblem'), null, { timeout: 30000 });
    await sida.waitForTimeout(2500);
    const ordning = await sida.evaluate(() => {
      const slut = n => (performance.getEntriesByType('resource').find(e => e.name.includes(n)) || {}).responseEnd;
      return { kontroll: slut('runtime-controls.js'), fas: slut('guardian-emblem-fas.js'), fasFinns: !!window.VyraGuardianEmblemFas };
    });
    lo.sand({ type: 'guardian', userId: '7000001', username: 'livetestare', name: 'Live Testare',
      profileImage: lo.bas + '/assets/images/test/test-profile.png', isAnonymous: false });
    // Bästa ögonblicket under entrén, mätt var 250:e ms i 10 s. En alert som kommer 8 s sent eller
    // aldrig syns ger noll eller ett sent `forst` här — det är just det felet.
    const bast = { bild: 0, namn: 0, avatar: 0, forst: null };
    for (let t = 250; t <= 10000; t += 250) {
      await sida.waitForTimeout(250);
      const m = await sida.evaluate(() => {
        const b = document.querySelector('.guardian-emblem');
        const eff = el => { if (!el) return 0; let o = 1; for (let n = el; n; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= Number(c.opacity) } return o };
        return { aktiv: b.classList.contains('ge-active'), bild: eff(b.querySelector('.ge-bild>img')), namn: eff(b.querySelector('.ge-namn')),
          avatar: eff(b.querySelector('.ge-avatar img')), namnText: b.querySelector('.ge-namn').textContent };
      });
      if (m.aktiv && bast.forst == null) bast.forst = t;
      if (m.aktiv && m.namnText === 'livetestare') {
        bast.bild = Math.max(bast.bild, m.bild); bast.namn = Math.max(bast.namn, m.namn); bast.avatar = Math.max(bast.avatar, m.avatar);
      }
    }
    return { ordning, bast, fel };
  } finally { await sida.close(); await lo.stang() }
}

const LADDLAGEN = [['sen', 'runtime-controls.js lindar före fas-filen'], ['blockerad', 'fas-filen saknas helt']];
const LADDMODELLER = [['sapphire', 'catalog:guardianemblem:model:sapphire'], ['emerald', 'catalog:guardianemblem:model:emerald'], ['guld', 'catalog:guardianemblem:4']];
for (const [lage, beskrivning] of LADDLAGEN) {
  for (const [namn, nyckel] of LADDMODELLER) {
    test(`G-LADDORDNING (${beskrivning}): ${namn} syns med bild, namn och profilbild under entrén`, { skip }, async () => {
      const { ordning, bast, fel } = await entreUnderLaddordning(lage, nyckel);
      // Kontrollmätning: riggen ska verkligen ha gett den ordning provet påstår.
      if (lage === 'sen') {
        assert.ok(ordning.fasFinns && ordning.kontroll && ordning.fas && ordning.fas - ordning.kontroll > 1000,
          'kontrollmätning: fas-filen kom inte efter runtime-controls lindning ' + JSON.stringify(ordning));
      } else {
        assert.equal(ordning.fasFinns, false, 'kontrollmätning: fas-filen laddades trots blockering');
      }
      assert.ok(bast.forst != null && bast.forst <= 2000,
        `${namn}: entrén startade ${bast.forst == null ? 'aldrig' : 'först efter ' + bast.forst + ' ms'}`);
      assert.ok(bast.bild > 0.95, `${namn}: konstverket syntes aldrig under entrén (${bast.bild})`);
      assert.ok(bast.namn > 0.95, `${namn}: namnet syntes aldrig under entrén (${bast.namn})`);
      assert.ok(bast.avatar > 0.95, `${namn}: profilbilden syntes aldrig under entrén (${bast.avatar})`);
      assert.deepEqual(fel, [], 'runtimefel i overlayn');
    });
  }
}

// ================================================================================================
// G-PLATS — EMBLEMET STÅR PÅ SIN x/y, OCH ▶ TESTA SPELAR DÄR (2026-10-20)
//
// Davids ord: "guardian ska spela upp ... och nu man placera den upp och när man testar den flyttar
// på sig". guardian-emblem.css gav lådan `position:relative`, och filen laddas efter studio.css, så
// den vann över `.widget{position:absolute}`: emblemet låg i FLÖDET. ▶ Testa monterar klonen som
// syskon efter den riktiga noden med samma left/top — och i flödet hamnade klonen en hel
// emblemhöjd längre ned. Uppmätt före rättningen: riktig y 0, klon y 570 i en 768 hög duk.
// Duken har paint-containment, så av entrén syntes bara överkanten längst ned: testet "spelade
// inte". Samma flöde sköt ned ett emblem i sändningen när en annan flödeslåda (Fan Level
// heartbeat) låg före det.
//
// Måtten är rektanglar i dukens egna enheter (skärmpixlar delat med dukens skala), ±1.
// ================================================================================================
const GP_MATARE = `window.__gpRekt = sel => {
  const duk = document.querySelector('.canvas'), c = duk.getBoundingClientRect(), s = c.width / duk.offsetWidth;
  const n = document.querySelector(sel); if (!n) return null;
  const b = n.getBoundingClientRect();
  // Synlig andel: duken klipper (contain:paint), så det som hamnar utanför syns inte.
  const sx = Math.max(0, Math.min(b.right, c.right) - Math.max(b.left, c.left));
  const sy = Math.max(0, Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top));
  return { x: +((b.left - c.left) / s).toFixed(1), y: +((b.top - c.top) / s).toFixed(1),
    w: +(b.width / s).toFixed(1), h: +(b.height / s).toFixed(1), synlig: +((sx * sy) / (b.width * b.height || 1)).toFixed(3) };
}; true`;
const GP_RIKTIG = '.canvas [data-id="gp"]:not([data-testspel-klon])', GP_KLON = '.canvas [data-testspel-klon]';
const narLika = (a, b, vad) => {
  assert.ok(a && b, `${vad}: rektangel saknas (${JSON.stringify(a)} / ${JSON.stringify(b)})`);
  for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(a[k] - b[k]) <= 1, `${vad}: ${k} ${a[k]} mot ${b[k]} — ${JSON.stringify(a)} / ${JSON.stringify(b)}`);
};
// y = 0 (överkanten), 40 och mitt på duken. Höjden 570 i en 768 hög duk ger mitten (768-570)/2.
const GP_LAGEN = [0, 40, 99];
const GP_MODELLER = [['Blå kristall', 'catalog:guardianemblem:model:sapphire'], ['Grön aura', 'catalog:guardianemblem:model:emerald'], ['Guld · Krona', 'catalog:guardianemblem:3']];

test('G-PLATS (studio): ▶ Testa spelar entrén på exakt samma plats som emblemet står, och den syns', { skip, timeout: 180000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, locale: 'sv-SE' });
  const fel = []; page.on('pageerror', e => fel.push(String(e && e.message || e)));
  try {
    await page.goto(`${bas}/studio.html?open=layout`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!document.querySelector('.editor-shell') && !!window.VyraTestspel && !!window.VyraGuardianModels, null, { timeout: 30000, polling: 100 });
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.VyraSessionState?.projectLocalSession?.());
    await page.waitForTimeout(400);
    await page.evaluate(GP_MATARE);
    for (const [namn, nyckel] of GP_MODELLER) {
      for (const y of GP_LAGEN) {
        const vad = `${namn} vid y=${y}`;
        await page.evaluate(([n, y]) => {
          state.widgets.length = 0;
          // En granne i layouten, så klonen inte är dukens enda andra barn.
          const g = VyraWidgets.create('catalog:toplike:voltage'); g.id = 'gp-granne'; g.x = 10; g.y = 640; state.widgets.push(g);
          const w = VyraWidgets.create(n); w.id = 'gp'; w.x = 16; w.y = y; w.guardianLang = 'sv'; state.widgets.push(w);
          selected = 'gp'; save(); render();
        }, [nyckel, y]);
        await page.waitForFunction(() => !!document.querySelector('#pr-testspel'), null, { timeout: 15000, polling: 100 });
        await page.waitForTimeout(300);
        const fore = await page.evaluate(s => window.__gpRekt(s), GP_RIKTIG);
        narLika(fore, { x: 16, y, w: fore.w, h: fore.h }, `${vad}: emblemet står på sin x/y före ▶`);
        await page.click('#pr-testspel');
        await page.waitForTimeout(250);
        const t0 = await page.evaluate(s => {
          const k = document.querySelector(s);
          const anim = k ? [k, ...k.querySelectorAll('*')].flatMap(n => n.getAnimations()) : [];
          return { klass: k ? k.className : '', spelar: anim.filter(a => a.playState === 'running').length };
        }, GP_KLON);
        await page.waitForTimeout(900);
        const under = await page.evaluate(([r, k]) => ({ riktig: window.__gpRekt(r), klon: window.__gpRekt(k),
          klass: (document.querySelector(k) || {}).className || '' }), [GP_RIKTIG, GP_KLON]);
        narLika(under.riktig, fore, `${vad}: den riktiga noden flyttade sig under ▶`);
        narLika(under.klon, fore, `${vad}: klonen spelar inte där emblemet står`);
        assert.ok(under.klon.synlig > 0.99, `${vad}: bara ${Math.round(under.klon.synlig * 100)} % av klonen syns i duken — entrén spelar utanför bild`);
        // Entrén SPELAR: fasklockan gick vidare och animationerna löper.
        assert.match(t0.klass, /\bge-fas-ljus\b/, `${vad}: entrén startade inte i ljusfasen (${t0.klass})`);
        assert.match(under.klass, /\bge-fas-oppna\b/, `${vad}: fasklockan gick inte vidare till öppningen (${under.klass})`);
        assert.ok(t0.spelar > 0, `${vad}: inga animationer löper på klonen`);
        await page.click('#pr-testspel');
        await page.waitForTimeout(250);
        narLika(await page.evaluate(s => window.__gpRekt(s), GP_RIKTIG), fore, `${vad}: emblemet står kvar efter ■`);
        assert.equal(await page.$(GP_KLON), null, `${vad}: klonen ligger kvar efter ■`);
      }
    }
    assert.deepEqual(fel, [], 'runtimefel i studion');
  } finally { await page.close() }
});

test('G-PLATS (overlay): emblemet står på sin x/y i vila och under en riktig Guardian-entré, även efter en flödeslåda', { skip, timeout: 180000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, locale: 'sv-SE' });
  const fel = []; page.on('pageerror', e => fel.push(String(e && e.message || e)));
  try {
    await page.goto(`${bas}/studio.html?overlay=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.VyraGuardianModels && !!window.VyraGuardian && !!window.VyraAlertQueue, null, { timeout: 30000 });
    await page.evaluate(GP_MATARE);
    let n = 0;
    for (const [namn, nyckel] of GP_MODELLER) {
      for (const y of GP_LAGEN) {
        const vad = `${namn} vid y=${y}`;
        await page.evaluate(([nk, y]) => {
          // Fan Level heartbeat låg i flödet till 2026-10-20 (studio.css, widget-pa-sin-plats.browser.test.js)
          // och står FÖRE emblemet i listan — en granne som förut knuffade ned emblemet.
          const f = VyraWidgets.create('catalog:fanlevel:layout:heartbeat'); f.id = 'gp-fan'; f.x = 20; f.y = 600;
          const w = VyraWidgets.create(nk); w.id = 'gp'; w.x = 16; w.y = y; w.guardianLang = 'sv';
          state.widgets = [f, w]; selected = null; render();
          window.VyraGuardian.glom();
        }, [nyckel, y]);
        await page.waitForTimeout(200);
        const vila = await page.evaluate(s => window.__gpRekt(s), GP_RIKTIG);
        narLika(vila, { x: 16, y, w: vila.w, h: vila.h }, `${vad}: emblemet står inte på sin x/y i sändningen`);
        // Livevägen tar en hel visning (6,7 s) per entré, så den körs för en modell i alla tre lägen.
        if (nyckel !== GP_MODELLER[0][1]) continue;
        n += 1;
        await page.evaluate(i => window.routeLiveBattleEvent({ type: 'guardian', username: '@Plats' + i }), n);
        await page.waitForFunction(s => document.querySelector(s).classList.contains('ge-fas-hyllning'), GP_RIKTIG, { timeout: 12000, polling: 50 });
        narLika(await page.evaluate(s => window.__gpRekt(s), GP_RIKTIG), vila, `${vad}: emblemet flyttade sig när en Guardian kom in`);
        assert.match(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), /rgba\(0, 0, 0, 0\)|transparent/, 'overlayn är genomskinlig');
        await page.waitForFunction(s => !document.querySelector(s).classList.contains('ge-active'), GP_RIKTIG, { timeout: 12000, polling: 50 });
      }
    }
    assert.deepEqual(fel, [], 'runtimefel i overlayn');
  } finally { await page.close() }
});

test('G-PLATS (sparade emblem): ett emblem som flödet sköt ned står kvar där det syntes, i studio och overlay', { skip, timeout: 120000 }, async () => {
  // Det gamla läget återskapas med en stilregel som ger emblemen `position:relative` igen. Först
  // mäts var de syntes då, sedan ritas samma SPARADE layout (utan markeringen guardianPlacering)
  // med dagens CSS. Två emblem och en Fan Level heartbeat i flödet, två emblem med zoom.
  // En så gammal layout saknar också `lada` (widget-lada.js, 2026-12-03), och den gamla bilden ritas
  // utan den: rutan var då emblemets hela höjd, och det var den höjden som knuffade nästa låda.
  // Rutan krymper nu medan innehållet står still, så det som jämförs är innehållet, inte roten.
  const LAYOUT = () => {
    const mk = (n, id, x, y, extra) => { const w = VyraWidgets.create(n); delete w.guardianPlacering; delete w.levelPlacering; delete w.lada; return Object.assign(w, { id, x, y }, extra || {}); };
    return [mk('catalog:fanlevel:layout:heartbeat', 'fan', 20, 30), mk('catalog:guardianemblem:model:sapphire', 'g1', 16, 40),
      mk('catalog:guardianemblem:model:emerald', 'g2', 30, 10, { widgetScale: 0.5 }), mk('catalog:guardianemblem:4', 'g3', 280, 49, { widgetScale: 0.35 })];
  };
  for (const [lage, url] of [['studio', 'studio.html?open=layout'], ['overlay', 'studio.html?overlay=1']]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, locale: 'sv-SE' });
    const fel = []; page.on('pageerror', e => fel.push(String(e && e.message || e)));
    try {
      await page.goto(`${bas}/${url}`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.VyraGuardianModels && !!window.VyraAlertQueue, null, { timeout: 30000 });
      await page.waitForTimeout(2500);
      await page.evaluate(GP_MATARE);
      // Unionen av lådans synliga delar, i dukens enheter (samma omräkning som __gpRekt).
      const matt = () => page.evaluate(() => ['g1', 'g2', 'g3'].map(id => {
        const duk = document.querySelector('.canvas'), c = duk.getBoundingClientRect(), s = c.width / duk.offsetWidth;
        const el = document.querySelector(`.canvas [data-id="${id}"]:not([data-testspel-klon])`); if (!el) return null;
        let u = null;
        for (const n of el.querySelectorAll('*')) {
          const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const b = n.getBoundingClientRect(); if (b.width < 1 || b.height < 1) continue;
          u = u ? [Math.min(u[0], b.left), Math.min(u[1], b.top), Math.max(u[2], b.right), Math.max(u[3], b.bottom)] : [b.left, b.top, b.right, b.bottom];
        }
        if (!u) return null;
        return { x: +((u[0] - c.left) / s).toFixed(1), y: +((u[1] - c.top) / s).toFixed(1), w: +((u[2] - u[0]) / s).toFixed(1), h: +((u[3] - u[1]) / s).toFixed(1) };
      }));
      await page.evaluate(L => {
        window.__vyraLadaAv = true;                                   // den gamla bilden: utan lådan
        const stil = document.createElement('style'); stil.id = 'gp-gammalt';
        stil.textContent = '.canvas :is(.guardian-emblem,.fan-layout-heartbeat.fan-level-up){position:relative!important}'; document.head.append(stil);
        state.widgets = (new Function('return (' + L + ')()'))(); selected = null; render();
      }, LAYOUT.toString());
      const gammalt = await matt();
      // Kontrollmätning: flödet sköt verkligen ned emblemen, annars bevisar provet ingenting.
      assert.ok(gammalt[0].y > 40 + 50, `kontrollmätning (${lage}): Fan Level sköt inte ned emblemet (${JSON.stringify(gammalt[0])})`);
      await page.evaluate(L => {
        document.getElementById('gp-gammalt').remove();
        window.__vyraLadaAv = false;
        state.widgets = (new Function('return (' + L + ')()'))(); selected = null; render();
      }, LAYOUT.toString());
      await page.waitForTimeout(300);
      const nu = await matt();
      gammalt.forEach((g, i) => narLika(nu[i], g, `${lage}: g${i + 1} syns inte där det syntes före rättningen`));
      const markerade = await page.evaluate(() => state.widgets.filter(w => w.type === 'templateGuardianEmblem').map(w => w.guardianPlacering));
      assert.deepEqual(markerade, ['absolut', 'absolut', 'absolut'], `${lage}: markeringen sattes inte`);
      // En ny omritning flyttar ingenting en gång till.
      await page.evaluate(() => render());
      (await matt()).forEach((g, i) => narLika(g, nu[i], `${lage}: g${i + 1} flyttades igen vid nästa omritning`));
      assert.deepEqual(fel, [], `runtimefel i ${lage}`);
    } finally { await page.close() }
  }
});
