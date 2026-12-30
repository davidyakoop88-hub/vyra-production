'use strict';
// Goal-designerna mats i en riktig webblasare. jsdom kan inte rakna layout.
//
// NIO DESIGNER SEDAN #525. goal-motion.js ersatte de sex goal-new-ramarna (pulse-rail,
// pulse-tower, signal-ribbon, heart-column, prism-core, prism-spine) med crown/heart/diamond x
// orbit/rail/tower. Provet mätte tidigare de gamla ramarnas DOM (.goal-new-art m.fl.) och föll
// 6/6 på main från den dagen, eftersom den DOM:en inte längre ritas.
//
// VARJE DESIGN SKAPAS SOM ANVÄNDAREN SKAPAR DEN: med katalogknappen ([data-gm-create]), som sätter
// bredd och läge ur goal-motion.js:s DESIGNS. Att bygga widgeten själv i provet hade provat ett mått
// ingen användare får. Rail var 560 bred och Tower 205 x 1094 i en 432 x 768 duk — utanför bild
// redan när de skapades, och fast i en led (widget-grans.js klampar till 0). Duk-provet nedan vaktar
// just det.
//
// DE SEX GAMLA MODELLERNA finns kvar i sparade layouter. goal-motion faller tillbaka till sin
// sorts orbit-design för dem — de ska ritas kompletta, aldrig som tom ruta eller gammal markup.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path'),http=require('http'),fs=require('fs');
const ROOT=path.join(__dirname,'..','..'),{startaWebblasare,hoppaOver}=require('../helpers/webblasare.js');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
const FAMILJ={followers:['crown','follower'],likes:['heart','like'],diamonds:['diamond','diamond']};
const FORM={orbit:['circle','circle'],rail:['landscape','horizontal'],tower:['portrait','vertical']};
// heart-tower (2026-10-11, #593): röret ritas utan emblemet (vertical-like-tube.png), emblemet är markören.
const DESIGNS=Object.entries(FAMILJ).flatMap(([kind,[familj,fil]])=>Object.entries(FORM).map(([form,[orientation,bild]])=>({kind,id:`${familj}-${form}`,orientation,art:`${familj}-${form}`==='heart-tower'?'vertical-like-tube.png':`${bild}-${fil}.png`})));
const GAMLA=[['followers','pulse-rail','landscape'],['followers','pulse-tower','portrait'],['likes','signal-ribbon','landscape'],['likes','heart-column','portrait'],['diamonds','prism-core','landscape'],['diamonds','prism-spine','portrait']];
function servera(){const server=http.createServer((req,res)=>{const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/,''),fil=path.join(ROOT,rel);if(!fil.startsWith(ROOT)||!fs.existsSync(fil)||fs.statSync(fil).isDirectory()){res.writeHead(404);res.end('nej');return}res.writeHead(200,{'content-type':MIME[path.extname(fil)]||'application/octet-stream'});fs.createReadStream(fil).pipe(res)});return new Promise(r=>server.listen(0,'127.0.0.1',()=>r(server)))}
let server,browser,bas,skip=hoppaOver();
test.before(async()=>{if(skip)return;browser=await startaWebblasare();if(!browser)throw new Error('webblasaren kunde inte starta');server=await servera();bas=`http://127.0.0.1:${server.address().port}`});
test.after(async()=>{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r))});

// Körs i sidan. Väntar in bilderna och mäter allt mot widgetens egen box och mot duken. En del som
// designen döljer (orbit visar ingen rubrik, goal-motion.css) räknas inte som utanför — den ritas inte.
// Procenten på Rail hängde 23 px under boxen (top:115%) tills boxen fick plats för den: duken och
// widget-grans.js räknar bara boxen, så en Rail längst ner fick procenten avklippt i sändningen.
const MAT=`async id=>{const rot=document.querySelector('.canvas [data-id="'+id+'"]');if(!rot)return{fel:'widgeten renderades inte'};
 const bilder=[...rot.querySelectorAll('img')];await Promise.all(bilder.map(i=>i.complete?0:new Promise(r=>{i.addEventListener('load',r,{once:true});i.addEventListener('error',r,{once:true})})));
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const box=e=>{const r=e.getBoundingClientRect();return{l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height}},rb=box(rot),duk=box(document.querySelector('.editor-shell .canvas')),
  inom=(b,y)=>b.l>=y.l-1&&b.r<=y.r+1&&b.t>=y.t-1&&b.b<=y.b+1,delar=['.goal-motion-art','.goal-motion-copy h3','.goal-motion-copy strong','[data-goal-pct]','[data-goal-fill]'];
 const art=rot.querySelector('.goal-motion-art'),sym=rot.querySelector('.goal-motion-symbol'),fill=rot.querySelector('[data-goal-fill]');
 return{klass:rot.className,box:rb,art:art&&art.getAttribute('src'),artLaddad:!!art&&art.naturalWidth>0,artBox:art&&box(art),
  symbol:sym&&sym.getAttribute('src'),symbolLaddad:!!sym&&sym.naturalWidth>0,
  saknas:delar.filter(q=>!rot.querySelector(q)),utanfor:delar.filter(q=>{const e=rot.querySelector(q);return e&&e.getClientRects().length>0&&!inom(box(e),rb)}),
  paDuken:inom(rb,duk),fill:fill&&box(fill),dim:(()=>{const d=rot.querySelector('.goal-motion-dim');return d&&box(d)})(),fillVar:getComputedStyle(rot).getPropertyValue('--goal-fill').trim(),
  pct:rot.querySelector('[data-goal-pct]')?.textContent,varde:rot.querySelector('[data-goal-value]')?.textContent,
  gammal:!!rot.querySelector('.goal-new-art,.goal-new-track,.goal-icon,.goal-track')}}`;

async function sida(){const page=await browser.newPage({viewport:{width:1600,height:950}});await page.goto(`${bas}/studio.html`,{waitUntil:'load'});
 await page.waitForFunction(()=>typeof window.render==='function'&&!!window.VyraSessionState,null,{timeout:30000,polling:100});
 await page.evaluate(async()=>{await window.VyraSessionState.projectLocalSession();state.widgets.length=0});return page}

// De nio korten togs ur katalogen 2026-12-30 (katalog-ordning.js). Widgetarna lever i sparade layouter, så provet
// skapar dem ur fabriken och släpper dem på duken på samma sätt som kortet gjorde.
async function skapa(page,id){const d=DESIGNS.find(x=>x.id===id);return page.evaluate(async({id,kind,orientation})=>{
 for(let i=0;i<60&&!(document.querySelector('[data-goal-motion="1"]')&&window.VyraKatalogOrdning&&window.VyraGrans);i++){view='overlay';render();bind();await new Promise(r=>setTimeout(r,250))}
 // bind() lägger in korten och katalog-ordning.js tar bort dem strax efteråt.
 for(let i=0;i<40&&document.querySelector(`[data-gm-create="${id}"]`);i++)await new Promise(r=>setTimeout(r,100));
 if(document.querySelector(`[data-gm-create="${id}"]`))return null;
 const w=window.VyraWidgets.create(`catalog:socialgoal:${kind}:${id}:${orientation}`);state.widgets.push(w);w.goalCurrent=658;w.goalTarget=1000;
 view='editor';render();bind();return w.id},{id,kind:d.kind,orientation:d.orientation})}

async function mat(page,id){return page.evaluate(`(${MAT})(${JSON.stringify(id)})`)}
async function medVarde(page,id,varde){await page.evaluate(({id,varde})=>{state.widgets.find(w=>w.id===id).goalCurrent=varde;render();bind()},{id,varde});return mat(page,id)}

for(const d of DESIGNS)test(`${d.id} ur en sparad layout ritas komplett som ${d.orientation}, och ryms på duken`,{skip},async()=>{
 const page=await sida();try{
  const id=await skapa(page,d.id);assert.ok(id,`kortet ${d.id} finns kvar i katalogen`);
  const m=await mat(page,id);assert.ok(!m.fel,m.fel);
  assert.match(m.klass,new RegExp(`goal-motion-${d.orientation}\\b`));assert.match(m.klass,new RegExp(`goal-${d.id}\\b`));assert.match(m.klass,new RegExp(`goal-kind-${d.kind}\\b`));
  assert.equal(m.art,`assets/goal-motion/${d.art}`);assert.equal(m.artLaddad,true,'ramasseten laddades inte');
  if(d.orientation==='circle'){assert.ok(m.symbol,'mittsymbolen saknas');assert.equal(m.symbolLaddad,true,'mittsymbolen laddades inte')}else assert.equal(m.symbol,null,'bara orbit har mittsymbol');
  assert.deepEqual(m.saknas,[],'delar av målet saknas');assert.deepEqual(m.utanfor,[],'delar ritas utanför widgetens box');
  assert.equal(m.pct,'66%');assert.equal(m.varde,'658');assert.equal(m.gammal,false,'gammal goal-markup kom tillbaka');
  // Orienteringen är konstens form, inte bara klassnamnet.
  const {w,h}=m.artBox;if(d.orientation==='landscape')assert.ok(w>h*3,`liggande ram är ${w}x${h}`);else if(d.orientation==='portrait')assert.ok(h>w*3,`stående ram är ${w}x${h}`);else assert.ok(Math.abs(w-h)<w*.15,`cirkeln är ${w}x${h}`);
  assert.equal(m.paDuken,true,`målet skapas utanför bild: ${JSON.stringify(m.box)}`);
  // Progress fyller i rätt led: mer värde ger större fyllning, aldrig större än ramen.
  const lag=await medVarde(page,id,250),hog=await medVarde(page,id,750);
  assert.equal(lag.fillVar,'25%');assert.equal(hog.fillVar,'75%');
  if(d.orientation==='landscape')assert.ok(hog.fill.w>lag.fill.w,'liggande progress fylls inte på bredden');
  // Stående (#593): livefill är display:none — nivån bärs av det mörka lagret ovanför fyllningen, som krymper när målet fylls.
  else if(d.orientation==='portrait')assert.ok(hog.dim&&lag.dim&&hog.dim.h<lag.dim.h,`stående progress fylls inte på höjden (dim ${JSON.stringify(lag.dim)} -> ${JSON.stringify(hog.dim)})`);
  assert.deepEqual(hog.utanfor,[],'fyllningen går utanför ramen');
 }finally{await page.close()}});

test('de sex gamla modellerna i sparade layouter ritas kompletta av goal-motion',{skip},async()=>{
 const page=await sida();try{for(const [kind,model,orientation] of GAMLA){
  const id=await page.evaluate(({kind,model,orientation})=>{const w=window.VyraWidgets.create(`catalog:socialgoal:${kind}:${model}:${orientation}`);w.x=0;w.y=0;w.goalCurrent=658;state.widgets.length=0;state.widgets.push(w);view='editor';render();bind();return w.id},{kind,model,orientation});
  const m=await mat(page,id),[,fil]=FAMILJ[kind];
  assert.ok(!m.fel,`${model}: ${m.fel}`);assert.match(m.klass,/\bgoal-motion\b/,`${model} ritas inte av goal-motion`);
  assert.match(m.klass,new RegExp(`goal-kind-${kind}\\b`),`${model} byter sort`);
  assert.equal(m.art,`assets/goal-motion/circle-${fil}.png`,`${model} faller inte tillbaka till sin sorts orbit`);assert.equal(m.artLaddad,true,`${model}: ramen laddades inte`);
  assert.deepEqual(m.saknas,[],`${model}: delar saknas`);assert.deepEqual(m.utanfor,[],`${model}: delar ritas utanför boxen`);
  assert.equal(m.pct,'66%');assert.equal(m.gammal,false,`${model}: gammal goal-markup kom tillbaka`);
 }}finally{await page.close()}});

// MÅTTET FINNS INNAN RAMEN LADDATS. Tower var 48 px hög tills bilden kommit, och det var det
// måttet draget klampade mot — målet gick att släppa på y 432 i en 768-duk, 372 px nedanför kanten,
// och varningen "utanför bildrutan" kom först efteråt. Sedan 2026-09-26 får ett mål placeras delvis
// utanför, men draget räknar fortfarande med höjden. Nu reserverar goal-motion.css bildens
// proportioner, så höjden stämmer från första ritningen. Ramen fördröjs här med flit.
test('Tower och Orbit har sin höjd innan ramen laddats, så draget räknar med rätt mått',{skip},async()=>{
 const page=await browser.newPage({viewport:{width:1600,height:950}});let slapp;const hall=new Promise(r=>slapp=r);
 await page.route(/assets\/goal-motion\/(vertical|circle)-/,async rt=>{await hall;await rt.continue()});
 try{await page.goto(`${bas}/studio.html`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.render==='function'&&!!window.VyraSessionState,null,{timeout:30000,polling:100});
  await page.evaluate(async()=>{await window.VyraSessionState.projectLocalSession();state.widgets.length=0});
  for(const [id,minH] of [['crown-tower',600],['crown-orbit',300]]){
   const wid=await skapa(page,id);assert.ok(wid,id);
   const m=await page.evaluate(wid=>{const el=document.querySelector('.canvas [data-id="'+wid+'"]'),art=el.querySelector('.goal-motion-art');
    return{laddad:art.complete&&art.naturalWidth>0,h:el.offsetHeight,topp:VyraGrans.klamp(0,-9999,VyraGrans.dukFor(el),{bredd:el.offsetWidth,hojd:el.offsetHeight}).topp,synlig:VyraGrans.MIN_SYNLIG}},wid);
   assert.equal(m.laddad,false,`${id}: ramen hann laddas, provet provar inget`);
   assert.ok(m.h>minH,`${id} är ${m.h} px hög innan ramen laddats`);
   // Draget räknar med rätt höjd: uppåt får målet gå tills bara MIN_SYNLIG px syns. Med 48 px
   // höjd hade det stannat nästan direkt, och resten av målet hade varit omöjligt att dra ut.
   assert.equal(m.topp,m.synlig-m.h,`${id}: draget stannar på y ${m.topp}, skulle vara ${m.synlig-m.h}`);
  }}finally{slapp();await page.close()}});
