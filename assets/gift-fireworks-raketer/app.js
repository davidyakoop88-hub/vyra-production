(()=>{'use strict';
/* Gåvoraketer.
   1. Gåvan flyger upp med en låga under sig (varje raket har sin egen flamfärg).
   2. I toppen växer gåvan med ett sken och en ring.
   3. Den smäller i tjocka strålar (turkos eller rosa), gåvor och guld- och lila glitter.
   4. Glittret dras tillbaka till smällpunkten och blir profilbilden, med avsändarens namn under.
   Parametrar: ?antal=100&namn=Jokero&gava=<bild>&profil=<bild>&avstand=0.5&fro=7
   Inbäddad i gift-fireworks.js (fwTheme 'raketer'). Tiderna här och FW_RAK där hör ihop —
   ändras de ena måste de andra följa, och tests/gift-fireworks-raketer.test.js faller med flit. */
const P=new URLSearchParams(location.search);
const ANTAL=Math.max(1,Math.min(500,Number(P.get('antal'))||100));
const NAMN=String(P.get('namn')||'').slice(0,40)||'Gåva';
const AVSTAND=Number(P.get('avstand'))||0.5;
const c=document.getElementById('fx'),g=c.getContext('2d'),W=c.width,H=c.height;
let fro=Number(P.get('fro'))||7;const rnd=()=>{fro=(fro*16807)%2147483647;return (fro-1)/2147483646};
const mellan=(a,b)=>a+(b-a)*rnd(),klamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const utKub=u=>1-Math.pow(1-u,3),inKub=u=>u*u*u,inUt=u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
const backUt=u=>{const k=1.7;return 1+(k+1)*Math.pow(u-1,3)+k*Math.pow(u-1,2)};

// TIDER (sekunder från smällen)
const TOPP=.32;          // bollen växer innan den smäller
const SAMLA_FRAN=.95,SAMLA_TILL=1.65;   // glittret dras tillbaka
const NAMN_KVAR=1.25,NAMN_UT=.4;          // namnet står kvar och tonar sedan ut

/* Bilderna hämtas först med CORS, så att profilbollen kan bli en <img> (se tillBild). Svarar servern
   utan CORS laddas bilden en gång till utan, och ritas ändå. Väntar högst 2,5 s: en bild som inte
   kommer får inte stoppa fyrverkeriet. */
function hamta(src,cors){return new Promise(r=>{const i=new Image();if(cors)i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src})}
function bild(src){if(!src)return Promise.resolve(null);
 const laddad=hamta(src,true).then(i=>i||hamta(src,false));
 return Promise.race([laddad,new Promise(r=>setTimeout(()=>r(null),2500))])}

function profilSprite(img,R){
 const s=document.createElement('canvas');s.width=s.height=R*2+12;const k=s.getContext('2d'),m=R+6;
 k.save();k.beginPath();k.arc(m,m,R,0,Math.PI*2);k.clip();k.fillStyle='#050507';k.fillRect(0,0,s.width,s.height);
 if(img){const z=(R*2)/Math.min(img.naturalWidth,img.naturalHeight);k.drawImage(img,m-img.naturalWidth*z/2,m-img.naturalHeight*z/2,img.naturalWidth*z,img.naturalHeight*z)}
 else{k.font=`900 ${R*1.25}px "Segoe UI Symbol",sans-serif`;k.textAlign='center';k.textBaseline='middle';
  k.fillStyle='#25f4ee';k.fillText('♪',m-R*.07,m+R*.02);k.fillStyle='#fe2c55';k.fillText('♪',m+R*.07,m+R*.1);k.fillStyle='#fff';k.fillText('♪',m,m+R*.06)}
 k.restore();
 k.lineWidth=Math.max(2.5,R*.12);k.strokeStyle='#2fe6e0';k.beginPath();k.arc(m,m,R-k.lineWidth/2,-.4,Math.PI*1.25);k.stroke();
 k.strokeStyle='#ff3b6b';k.beginPath();k.arc(m,m,R-k.lineWidth/2,Math.PI*1.25,Math.PI*2-.4);k.stroke();
 return s}
function glod(farg,R=24){const s=document.createElement('canvas');s.width=s.height=R*2;const k=s.getContext('2d'),gr=k.createRadialGradient(R,R,0,R,R,R);
 gr.addColorStop(0,'#ffffff');gr.addColorStop(.18,farg);gr.addColorStop(.45,farg+'66');gr.addColorStop(1,farg+'00');k.fillStyle=gr;k.fillRect(0,0,R*2,R*2);return s}
function stjarna(farg,R=18){const s=document.createElement('canvas');s.width=s.height=R*2;const k=s.getContext('2d');k.translate(R,R);
 const gr=k.createRadialGradient(0,0,0,0,0,R*.55);gr.addColorStop(0,'#fff');gr.addColorStop(.35,farg);gr.addColorStop(1,farg+'00');k.fillStyle=gr;k.beginPath();k.arc(0,0,R*.55,0,Math.PI*2);k.fill();
 k.fillStyle=farg;for(let i=0;i<4;i++){k.rotate(Math.PI/2);k.beginPath();k.moveTo(0,-R);k.lineTo(R*.14,0);k.lineTo(-R*.14,0);k.closePath();k.fill()}
 k.fillStyle='#ffffff';for(let i=0;i<4;i++){k.rotate(Math.PI/2);k.beginPath();k.moveTo(0,-R*.6);k.lineTo(R*.06,0);k.lineTo(-R*.06,0);k.closePath();k.fill()}return s}
// Glittret: guld och lila
const GLITTER=['#ffd34a','#ffe9a0','#b26bff','#d9a6ff','#ffc21f','#9b4dff'];
/* Lågans färger: varje raket får nästa i tur, så två raketer i rad aldrig har samma.
   [ytter, mitten, kärna, sken/gnista] */
const FLAMMOR=[
 ['rgba(255,120,30,.8)','rgba(255,200,60,1)','#fff6d0','#ffd34a'],   // guld
 ['rgba(20,190,220,.8)','rgba(60,240,235,1)','#dcfffd','#2fe6e0'],   // turkos
 ['rgba(255,40,140,.8)','rgba(255,110,190,1)','#ffe0f0','#ff2f9a'],  // rosa
 ['rgba(140,60,255,.8)','rgba(185,120,255,1)','#efe2ff','#b26bff'],  // lila
 ['rgba(40,210,90,.8)','rgba(120,255,140,1)','#e6ffe8','#4dff7a'],   // grön
 ['rgba(255,40,40,.8)','rgba(255,110,70,1)','#ffe6dc','#ff4a3a'],    // röd
 ['rgba(40,110,255,.8)','rgba(90,170,255,1)','#e0efff','#4d9dff'],   // blå
];
const ALLA=[...new Set([...GLITTER,'#ffffff','#2fe6e0','#ff2f9a','#ff6fb7',...FLAMMOR.map(f=>f[3])])];
const GLOD=Object.fromEntries(ALLA.map(f=>[f,glod(f)])),STJ=Object.fromEntries(ALLA.map(f=>[f,stjarna(f)]));
let BLIXT=glod('#fff0f8',110),SKEN_TURKOS=glod('#2fe6e0',90),SKEN_ROSA=glod('#ff4fa8',90);
// Lågan under raketen: en vit kärna i en gul-orange droppe
function laga(f){const w=72,h=220,s=document.createElement('canvas');s.width=w;s.height=h;const k=s.getContext('2d');
 const lager=[[f[0],1],[f[1],.72],[f[2],.45],['#ffffff',.25]];
 for(const [f,sk] of lager){k.fillStyle=f;k.beginPath();const bw=w/2*sk;k.moveTo(w/2-bw,10);k.quadraticCurveTo(w/2-bw*1.05,h*.35,w/2,h*sk);k.quadraticCurveTo(w/2+bw*1.05,h*.35,w/2+bw,10);k.arc(w/2,10,bw,0,Math.PI,true);k.fill()}
 return s}
let LAGA=FLAMMOR.map(laga);let flamNr=0;

let PROFIL,PROFIL_STOR,PROFIL_LITEN,GAVA;
const raketer=[],toppar=[],gnistor=[],stralar=[],smaBollar=[],gavor=[],ringar=[],blixtar=[],glitter=[],namnskyltar=[],handelser=[];
/* LJUDET PER RAKET (live 2026-12-09). Sidan sa aldrig till när en raket lyfte eller smällde, så
   studion/overlayn spelade EN vissling och EN smäll per gåva — medan skärmen visade upp till 500
   raketer under många sekunder. I inspelningen syntes en lång serie smällar i nästan tystnad.
   Nu skickar sidan 'firework-sound' (launch/burst) i sitt eget fönster, som November-sidan gör.
   ljud.js för det vidare till gift-fireworks.js, där spärren mot ett brus av samtidiga ljud finns.
   Sidan själv rör aldrig föräldern (tests/gift-fireworks-raketer.test.js). */
const ljudSignal=typ=>dispatchEvent(new CustomEvent('firework-sound',{detail:typ}));
let start=null,senast=0,nesta=0;
/* BRÅTTOM (live 2026-12-10). En serie ×100 tar drygt 50 s med en raket per halvsekund, och så länge fick
   ingen annan gåva plats: de väntade och kastades till slut. Står någon i kö ropar gift-fireworks.js på
   VyraRaketer.skynda(sek): resten av raketerna skjuts då inom `sek` sekunder. Alla skjuts fortfarande, men
   smällarna är lättare och namnet skrivs bara där det finns en ledig plats. Svaret är sekunder kvar till
   sista uppskjutningen. Utan kö rör ingen funktionen och serien går i sin vanliga takt. */
let avst=AVSTAND,nastaTid=0,tNu=0,brattom=false;
window.VyraRaketer={skynda(sek){
 const kvar=ANTAL-nesta,s=Math.max(.5,Number(sek)||4);
 if(kvar<=0)return Math.max(0,senast-tNu);
 const ny=s/kvar;if(ny<avst){avst=ny;brattom=true;nastaTid=Math.min(nastaTid,tNu+avst)}
 return Math.max(0,nastaTid-tNu)+(kvar-1)*avst}};

/* Platserna som är upptagna av en namnskylt (eller snart blir det). En ny raket väljer en punkt som
   ligger minst AVST från alla dessa, så att två namn aldrig hamnar ovanpå varandra. */
const upptagna=[];const AVST=380;
function skjut(t){
 const flyg=mellan(1.05,1.35),fran=t+flyg+TOPP,slut=fran+SAMLA_TILL+NAMN_KVAR+NAMN_UT;
 for(let i=upptagna.length-1;i>=0;i--)if(upptagna[i].slut<t)upptagna.splice(i,1);
 let bast=null,bastAvst=-1;
 for(let f=0;f<60;f++){const x=mellan(.2,.8)*W,y=mellan(.15,.55)*H;
  const d=upptagna.filter(u=>u.fran<slut&&u.slut>fran).reduce((m,u)=>Math.min(m,Math.hypot(u.x-x,(u.y-y)*1.3)),1e9);
  if(d>bastAvst){bast={x,y};bastAvst=d}if(d>=AVST)break}
 const namn=!brattom||bastAvst>=AVST;if(namn)upptagna.push({...bast,fran,slut});
 const x0=klamp(bast.x+mellan(-90,90),W*.08,W*.92);
 const fi=flamNr++%FLAMMOR.length;raketer.push({t0:t,flyg,x0,y0:H+80,x1:bast.x,y1:bast.y,fi,fg:FLAMMOR[fi][3],namn,latt:brattom});handelser.push(['upp',t]);ljudSignal('launch');
}
function topp(r,t){toppar.push({x:r.x1,y:r.y1,t0:t,tema:rnd()<.5?'turkos':'rosa',namn:r.namn,latt:r.latt});
 ringar.push({x:r.x1,y:r.y1,t0:t,R:120,liv:TOPP+.25,farg:'200,255,250'})}
function small(p,t){
 handelser.push(['small',t]);ljudSignal('burst');
 const turkos=p.tema==='turkos',x=p.x,y=p.y;
 /* LUTNING: ungefär varannan smäll lutar åt sidan, som ett fyrverkeri sett snett. Allt i smällen
    trycks ihop på höjden och vrids, så strålar, ring och glitter lutar tillsammans. */
 const lut=rnd()<.5?{sy:mellan(.5,.72),rot:mellan(.35,.75)*(rnd()<.5?-1:1)}:{sy:1,rot:0};
 const T=(dx,dy)=>{const yy=dy*lut.sy,c=Math.cos(lut.rot),sn=Math.sin(lut.rot);return [dx*c-yy*sn,dx*sn+yy*c]};
 const riktning=a=>{const [dx,dy]=T(Math.cos(a),Math.sin(a));return [Math.atan2(dy,dx),Math.hypot(dx,dy)]};
 ringar.push({x,y,t0:t,R:mellan(230,290),liv:.8,farg:turkos?'190,255,250':'255,200,230',sy:lut.sy,rot:lut.rot});
 blixtar.push({x,y,t0:t});
 // tjocka strålar
 const n=p.latt?16:38,nGava=p.latt?4:10,nGlitter=p.latt?36:140,nDala=p.latt?8:24;
 for(let k=0;k<n;k++){const a=k/n*Math.PI*2+mellan(-.05,.05),v=mellan(650,980);
  const farg=turkos?(k%6===0?'#ff2f9a':'#2fe6e0'):(k%6===0?'#ffd34a':'#ff2f9a');
  const [la,lf]=riktning(a);stralar.push({x,y,a:la,v:v*lf,t0:t,liv:mellan(.9,1.25),farg,bredd:mellan(22,30)})}
 // små profilbollar som flyger ut bland strålarna
 for(let k=0;k<0;k++){const a=k/6*Math.PI*2+mellan(-.3,.3),v=mellan(260,420);
  const [bx,by]=T(Math.cos(a)*v,Math.sin(a)*v);smaBollar.push({x,y,vx:bx,vy:by,t0:t,liv:mellan(1,1.3)})}
 // gåvor
 for(let k=0;k<nGava;k++){const a=mellan(0,Math.PI*2),v=mellan(200,520);
  gavor.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-mellan(60,200),t0:t,liv:mellan(1.4,2),rot:mellan(-.5,.5),vr:mellan(-3,3),st:mellan(58,80)})}
 // guld- och lila glitter: flyger ut, svävar, dras tillbaka till smällpunkten
 for(let k=0;k<nGlitter;k++){const a=k/nGlitter*Math.PI*2+mellan(-.03,.03),d=k%4===0?mellan(80,220):mellan(230,290);
  const [gx,gy]=T(Math.cos(a)*d,Math.sin(a)*d);glitter.push({x,y,ux:gx,uy:gy,t0:t,farg:GLITTER[(rnd()*GLITTER.length)|0],st:mellan(.55,1.15),fas:mellan(0,6),virvel:mellan(.6,1.4)*(rnd()<.5?-1:1)})}
 // kvarvarande glitter som dalar (inte tillbaka)
 for(let k=0;k<nDala;k++){const a=mellan(0,Math.PI*2),v=mellan(80,380);
  gnistor.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t0:t,liv:mellan(1.3,2.4),farg:GLITTER[(rnd()*GLITTER.length)|0],stj:true,st:mellan(.5,.95),drag:2.4,g:110})}
 if(p.namn!==false)namnskyltar.push({x,y,t0:t+SAMLA_TILL,nf:NAMNFARGER[namnNr++%NAMNFARGER.length]});
}

// Gåvan som raket: bilden med en mjuk skugga så den syns mot ljusa smällar
const RAKET_GAVA=112;
function ritaGava(x,y,S,rot){if(!GAVA){g.drawImage(PROFIL,x-S/2,y-S/2,S,S);return}
 g.save();g.translate(x,y);g.rotate(rot);g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=10;g.drawImage(GAVA,-S/2,-S/2,S,S);g.restore()}
/* Namnets färger: varje namn får nästa i tur [glöd, kant, mörk kontur]. Vit text i mitten
   med en kraftig färgad kant syns mot både mörk bakgrund och ljusa smällar. */
const NAMNFARGER=[['#25f4ee','#18a3b0','#062a33'],['#ff3d9a','#d81b74','#3a0620'],['#ffd34a','#e09a00','#3a2600'],
 ['#b26bff','#7c3bdb','#1e0a3a'],['#4dff7a','#16b04a','#06301a'],['#4d9dff','#1f63d6','#081a3a'],['#ff7a2e','#e0480c','#3a1404']];
let namnNr=0;
function ritaStrale(s,u){
 // en tjock avsmalnande komet: bred vit-färgad topp, smal svans; går över i en droppe som faller
 const d=s.v*.45*utKub(Math.min(1,u*1.3)),fall=u*u*120;
 const hx=s.x+Math.cos(s.a)*(d+20),hy=s.y+Math.sin(s.a)*(d+20)+fall;
 const L=Math.max(10,(1-u)*s.v*.16+10),tx=hx-Math.cos(s.a)*L,ty=hy-Math.sin(s.a)*L-fall*.15;
 const b=s.bredd*(1-u*.5)/2,nx=-Math.sin(s.a)*b,ny=Math.cos(s.a)*b;
 g.globalAlpha=Math.min(1,(1-u)*1.6);
 g.fillStyle=s.farg;g.beginPath();g.moveTo(tx,ty);g.lineTo(hx+nx,hy+ny);g.arc(hx,hy,b,Math.atan2(ny,nx),Math.atan2(-ny,-nx));g.closePath();g.fill();
 g.fillStyle='rgba(255,255,255,.9)';const b2=b*.45,mx=-Math.sin(s.a)*b2,my=Math.cos(s.a)*b2;
 g.beginPath();g.moveTo(tx+(hx-tx)*.35,ty+(hy-ty)*.35);g.lineTo(hx+mx,hy+my);g.arc(hx,hy,b2,Math.atan2(my,mx),Math.atan2(-my,-mx));g.closePath();g.fill();
 g.globalCompositeOperation='lighter';g.drawImage(GLOD[s.farg],hx-b*2.4,hy-b*2.4,b*4.8,b*4.8);g.globalCompositeOperation='source-over';
}

function rita(t){
 g.clearRect(0,0,W,H);g.globalAlpha=1;g.globalCompositeOperation='source-over';
 // raketer med låga
 for(let i=raketer.length-1;i>=0;i--){const r=raketer[i],u=(t-r.t0)/r.flyg;
  if(u>=1){topp(r,r.t0+r.flyg);raketer.splice(i,1);continue}
  const e=utKub(u),x=r.x0+(r.x1-r.x0)*e+Math.sin(u*9+r.x0)*5*(1-u),y=r.y0+(r.y1-r.y0)*e;
  for(let k=0;k<3;k++)gnistor.push({x:x+mellan(-8,8),y:y+RAKET_GAVA*.3+60,vx:mellan(-40,40),vy:mellan(60,180),t0:t,liv:mellan(.25,.5),farg:k===0?'#ffffff':r.fg,stj:false,st:mellan(.4,.7),drag:1,g:140});
  const fl=(1-u*.35)*(.85+.3*Math.sin(t*55+r.x0)),LG=LAGA[r.fi],lw=LG.width*(.62+.1*Math.sin(t*41+r.y1)),lh=LG.height*fl;
  g.globalCompositeOperation='lighter';g.drawImage(GLOD[r.fg],x-70,y+40,140,170);g.globalCompositeOperation='source-over';g.drawImage(LG,x-lw/2,y+RAKET_GAVA*.3,lw,lh);
  ritaGava(x,y,RAKET_GAVA,Math.sin(t*7+r.x0)*.12)}
 // toppen: bollen växer med sken, sedan smäll
 for(let i=toppar.length-1;i>=0;i--){const p=toppar[i],u=(t-p.t0)/TOPP;
  if(u>=1){small(p,p.t0+TOPP);toppar.splice(i,1);continue}
  const sk=1+1.1*backUt(u),S=RAKET_GAVA*sk,sken=p.tema==='turkos'?SKEN_TURKOS:SKEN_ROSA,SS=S*2.2*(.7+.3*u);
  g.globalCompositeOperation='lighter';g.globalAlpha=.85;g.drawImage(sken,p.x-SS/2,p.y-SS/2,SS,SS);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  ritaGava(p.x,p.y,S,0)}
 // ringar
 g.globalCompositeOperation='lighter';
 for(let i=ringar.length-1;i>=0;i--){const r=ringar[i],u=(t-r.t0)/r.liv;if(u>=1){ringar.splice(i,1);continue}
  g.strokeStyle=`rgba(${r.farg},${(1-u)*.8})`;g.lineWidth=4*(1-u)+1;g.beginPath();const rr=30+r.R*utKub(u);g.ellipse(r.x,r.y,rr,rr*(r.sy||1),r.rot||0,0,Math.PI*2);g.stroke()}
 for(let i=blixtar.length-1;i>=0;i--){const b=blixtar[i],u=(t-b.t0)/.3;if(u>=1){blixtar.splice(i,1);continue}
  const s=(.7+u*.9)*BLIXT.width;g.globalAlpha=(1-u);g.drawImage(BLIXT,b.x-s/2,b.y-s/2,s,s);g.globalAlpha=1}
 g.globalCompositeOperation='source-over';
 // tjocka strålar
 for(let i=stralar.length-1;i>=0;i--){const s=stralar[i],u=(t-s.t0)/s.liv;if(u>=1){stralar.splice(i,1);continue}ritaStrale(s,u)}
 g.globalAlpha=1;
 // små profilbollar
 for(let i=smaBollar.length-1;i>=0;i--){const q=smaBollar[i],a=t-q.t0,u=a/q.liv;if(u>=1){smaBollar.splice(i,1);continue}
  const f=(1-Math.exp(-2.2*a))/2.2,x=q.x+q.vx*f,y=q.y+q.vy*f+.5*160*a*a,S=PROFIL_LITEN.width*(.6+.4*klamp(a/.1));
  g.globalAlpha=u<.75?1:(1-u)/.25;g.drawImage(PROFIL_LITEN,x-S/2,y-S/2,S,S)}
 g.globalAlpha=1;
 // gåvor
 for(let i=gavor.length-1;i>=0;i--){const q=gavor[i],a=t-q.t0,u=a/q.liv;if(u>=1){gavor.splice(i,1);continue}
  const f=(1-Math.exp(-1.6*a))/1.6,x=q.x+q.vx*f,y=q.y+q.vy*f+.5*380*a*a,in_=klamp(a/.12);
  g.save();g.translate(x,y);g.rotate(q.rot+q.vr*a);g.globalAlpha=in_*(u<.7?1:(1-u)/.3);
  const s=q.st*(.6+.4*in_);if(GAVA)g.drawImage(GAVA,-s/2,-s/2,s,s);g.restore()}
 g.globalAlpha=1;
 // glitter som dalar och spårgnistor
 g.globalCompositeOperation='lighter';
 for(let i=gnistor.length-1;i>=0;i--){const p=gnistor[i],a=t-p.t0,u=a/p.liv;if(u>=1){gnistor.splice(i,1);continue}
  const f=(1-Math.exp(-p.drag*a))/p.drag,x=p.x+p.vx*f,y=p.y+p.vy*f+.5*p.g*a*a;
  const al=(1-u)*(p.stj?(.55+.45*Math.sin(a*16+p.x)):1);if(al<=0)continue;
  const spr=p.stj?STJ[p.farg]:GLOD[p.farg],s=spr.width*p.st;g.globalAlpha=al;g.drawImage(spr,x-s/2,y-s/2,s,s)}
 // guld- och lila glitter: ut till en ring, sväva, virvla tillbaka in i en ljuskärna
 const karnor=new Map();
 for(let i=glitter.length-1;i>=0;i--){const q=glitter[i],a=t-q.t0;if(a>SAMLA_TILL){glitter.splice(i,1);continue}
  const pos=b=>{let r,v=0;if(b<.5)r=utKub(b/.5);else if(b<SAMLA_FRAN)r=1+.08*(b-.5)/(SAMLA_FRAN-.5);
   else{const u=(b-SAMLA_FRAN)/(SAMLA_TILL-SAMLA_FRAN);r=1.08*(1-inKub(u));v=q.virvel*inUt(u)*2.2}
   const cx=Math.cos(v),sx=Math.sin(v);return [q.x+(q.ux*cx-q.uy*sx)*r,q.y+(q.ux*sx+q.uy*cx)*r]};
  const [x,y]=pos(a),samlar=a>SAMLA_FRAN;
  if(samlar){const [px,py]=pos(Math.max(SAMLA_FRAN,a-.07));g.globalAlpha=.7;g.strokeStyle=q.farg;g.lineWidth=3.5*q.st;g.beginPath();g.moveTo(px,py);g.lineTo(x,y);g.stroke();
   const k=karnor.get(q.t0)||{x:q.x,y:q.y,u:(a-SAMLA_FRAN)/(SAMLA_TILL-SAMLA_FRAN)};karnor.set(q.t0,k)}
  const al=klamp(a/.08)*(samlar?1:(.6+.4*Math.sin(a*14+q.fas))),s=STJ[q.farg].width*q.st*(samlar?1.25:1);
  g.globalAlpha=al;g.drawImage(STJ[q.farg],x-s/2,y-s/2,s,s)}
 // ljuskärnan som växer medan glittret strömmar in
 for(const k of karnor.values()){const S=40+220*k.u*k.u;g.globalAlpha=.35+.6*k.u;g.drawImage(GLOD['#ffd34a'],k.x-S/2,k.y-S/2,S,S);g.drawImage(GLOD['#ffffff'],k.x-S/4,k.y-S/4,S/2,S/2)}
 g.globalAlpha=1;g.globalCompositeOperation='source-over';
 // namnskylten: profilbilden och namnet på smällpunkten
 for(let i=namnskyltar.length-1;i>=0;i--){const n=namnskyltar[i],a=t-n.t0;if(a<0)continue;if(a>NAMN_KVAR+NAMN_UT){namnskyltar.splice(i,1);continue}
  const in_=klamp(a/.25),ut=klamp((a-NAMN_KVAR)/NAMN_UT),al=klamp(a/.06)*(1-ut);
  if(a<.35){g.globalCompositeOperation='lighter';const s=BLIXT.width*(.8+a*2);g.globalAlpha=(1-a/.35);g.drawImage(BLIXT,n.x-s/2,n.y-s/2,s,s);g.globalCompositeOperation='source-over'}
  const sk=.5+.5*backUt(in_),S=PROFIL_STOR.width*sk;
  g.globalAlpha=al;g.drawImage(PROFIL_STOR,n.x-S/2,n.y-S/2,S,S);
  g.font='bold 92px "Segoe Script","Ink Free",cursive';g.textAlign='center';g.textBaseline='middle';
  const ty=n.y+S/2+62,tx=n.x,[nf1,nf2,nf3]=n.nf;
  g.lineJoin='round';g.shadowColor=nf1;g.shadowBlur=26;g.lineWidth=14;g.strokeStyle=nf2;g.strokeText(NAMN,tx,ty);
  g.shadowBlur=0;g.lineWidth=5;g.strokeStyle=nf3;g.strokeText(NAMN,tx,ty);g.fillStyle='#ffffff';g.fillText(NAMN,tx,ty);
  g.globalAlpha=1}
}

/* SPRITARNA BLIR BILDER. Små ritytor som ritas om i varje bildruta tappades av webbläsaren efter
   ungefär en halv minut (uppmätt: profilbollar, lågor och glitter försvann helt i slutet av ×100,
   medan gåvobilden, som är en riktig bild, låg kvar). En <img> kan inte tappas på det sättet. */
/* En duk med en bild från en annan värd utan CORS kan inte läsas ut (toDataURL kastar). Då behålls duken. */
const tillBild=cv=>new Promise(r=>{let url;try{url=cv.toDataURL('image/png')}catch(_){return r(cv)}const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(cv);i.src=url});
const LADDAD=Promise.all([bild(P.get('profil')),bild(P.get('gava'))]).then(async([p,q])=>{
 PROFIL=await tillBild(profilSprite(p,34));PROFIL_STOR=await tillBild(profilSprite(p,104));PROFIL_LITEN=await tillBild(profilSprite(p,17));GAVA=q;
 for(const o of [GLOD,STJ])for(const k of Object.keys(o))o[k]=await tillBild(o[k]);
 BLIXT=await tillBild(BLIXT);SKEN_TURKOS=await tillBild(SKEN_TURKOS);SKEN_ROSA=await tillBild(SKEN_ROSA);for(let i=0;i<LAGA.length;i++)LAGA[i]=await tillBild(LAGA[i]);
});
function ruta(nu){
 if(start===null)start=nu;const t=(nu-start)/1000;tNu=t;
 while(nesta<ANTAL&&nastaTid<=t){skjut(nastaTid);senast=nastaTid;nesta++;nastaTid+=avst}
 rita(t);
 const tomt=!raketer.length&&!toppar.length&&!gnistor.length&&!gavor.length&&!stralar.length&&!ringar.length&&!glitter.length&&!namnskyltar.length&&!smaBollar.length;
 window.__status={t,klar:nesta>=ANTAL&&tomt,antalSkott:nesta};
 if(!window.__status.klar)requestAnimationFrame(ruta);else g.clearRect(0,0,W,H)}
window.__handelser=handelser;
LADDAD.then(()=>requestAnimationFrame(ruta));
})();
