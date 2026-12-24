(()=>{'use strict';
/* GÅVOFYRVERKERIET I TEMAT KUNGLIGT BLÅ (2026-12-24): Gåvoraketer (assets/gift-fireworks-raketer/app.js) i temats
   färger. Fjärilar och safirer flyger ut ur smällen, profilen har ingen ram (David) och en serie slutar i EN stor bild i mitten.
   Samma kod som assets/tema/grekisk/fyrverkeri.js utom färger, smycken och namnskylt: en rättning där hör hit också.
   Tiderna hör ihop med FW_RAK_TEMA i gift-fireworks.js.
   1. Gåvan flyger upp med en låga under sig (varje raket har sin egen flamfärg).
   2. I toppen växer gåvan med ett sken och en ring.
   3. Den smäller i tjocka strålar (turkos eller rosa), gåvor och guld- och lila glitter.
   4. Glittret dras tillbaka till smällpunkten och blir profilbilden, med avsändarens namn under.
   Parametrar: ?antal=100&namn=Jokero&gava=<bild>&profil=<bild>&avstand=0.5&fro=7
   Inbäddad i gift-fireworks.js (fwTheme 'raketer', vyraTema 'kung'). Tiderna här och FW_RAK_TEMA där hör ihop —
   ändras de ena måste de andra följa, och tests/tema-neon.test.js faller med flit. */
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
const TOPP=.24;          // bollen växer innan den smäller
const SAMLA_FRAN=1.5,SAMLA_TILL=2.2;   // glittret dras tillbaka
const NAMN_KVAR=2.6,NAMN_UT=.5;          // namnet står kvar och tonar sedan ut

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
// Fjärilar och safirer ur temats ram flyger ut ur smällen
const SMYCKE=['fjaril-1','fjaril-2','sten'].map(n=>{const i=new Image;i.src=n+'.webp';return i}),smycken=[];
function smyckaUt(p,t){const n=p.latt?7:13;for(let k=0;k<n;k++){const fj=k%2===0,a=k/n*6.283+mellan(-.25,.25),v=mellan(330,620);smycken.push({im:fj?(k%4?0:1):2,x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t0:t,liv:fj?mellan(1.9,2.5):mellan(1.3,1.8),st:fj?mellan(70,108):mellan(40,58),r:mellan(-.4,.4),fas:mellan(0,6)})}}
function ritaSmycken(t){for(let i=smycken.length-1;i>=0;i--){const q=smycken[i],a=t-q.t0,u=a/q.liv,im=SMYCKE[q.im];if(u>=1){smycken.splice(i,1);continue}if(!im.naturalWidth)continue;const f=(1-Math.exp(-3*a))/3,fj=q.im<2,x=q.x+q.vx*f+(fj?Math.sin(a*3+q.fas)*16:0),y=q.y+q.vy*f+(fj?-34*a*a:150*a*a),S=q.st*klamp(.3+a/.2);
 g.save();g.globalAlpha=u<.72?1:(1-u)/.28;g.translate(x,y);g.rotate(q.r+(fj?Math.sin(a*2.4+q.fas)*.25:a*2));if(fj)g.scale(.5+.5*Math.abs(Math.sin(a*9+q.fas)),1);g.drawImage(im,-S/2,-S/2,S,S);g.restore()}g.globalAlpha=1}
// Guld- och safirstjärna med mörk kant: syns även på ljus bakgrund
function smyckestjarna(farg,R=18){const s=document.createElement('canvas');s.width=s.height=R*2;const k=s.getContext('2d'),n=parseInt(farg.slice(1),16),bla=(n&255)>(n>>16);k.translate(R,R);k.beginPath();for(let i=0;i<8;i++){const v=i*Math.PI/4,q=i%2?R*.27:R*.88;k.lineTo(Math.cos(v)*q,Math.sin(v)*q)}k.closePath();k.lineJoin='round';k.lineWidth=3;k.strokeStyle=bla?'#030b3ae0':'#5a3200e0';k.stroke();k.fillStyle=farg==='#ffffff'?'#ffe29a':farg;k.fill();k.fillStyle='#ffffffc0';k.beginPath();k.arc(0,0,R*.13,0,7);k.fill();return s}
// Glittret: guld och safirblått
const GLITTER=['#ffd34a','#ffb228','#3269ff','#ffcd5a','#ffd17e','#84a5ff','#ffe19c'];
/* Lågans färger: varje raket får nästa i tur, så två raketer i rad aldrig har samma.
   [ytter, mitten, kärna, sken/gnista] */
const FLAMMOR=[
 ['rgba(255,178,40,.8)','rgba(255,209,126,1)','#fff8f0','#ffb228'],
 ['rgba(50,105,255,.8)','rgba(132,165,255,1)','#fff8f0','#3269ff'],
 ['rgba(255,205,90,.8)','rgba(255,225,156,1)','#fff8f0','#ffcd5a'],
];
const ALLA=[...new Set([...GLITTER,'#ffffff',...FLAMMOR.map(f=>f[3])])];
const GLOD=Object.fromEntries(ALLA.map(f=>[f,glod(f)])),STJ=Object.fromEntries(ALLA.map(f=>[f,smyckestjarna(f)]));
let BLIXT=glod('#fff0f8',110),SKEN_TURKOS=glod('#3269ff',90),SKEN_ROSA=glod('#ffb228',90);
// Lågan under raketen: en vit kärna i en gul-orange droppe
function laga(f){const w=72,h=220,s=document.createElement('canvas');s.width=w;s.height=h;const k=s.getContext('2d');
 const lager=[[f[0],1],[f[1],.72],[f[2],.45],['#ffffff',.25]];
 for(const [f,sk] of lager){k.fillStyle=f;k.beginPath();const bw=w/2*sk;k.moveTo(w/2-bw,10);k.quadraticCurveTo(w/2-bw*1.05,h*.35,w/2,h*sk);k.quadraticCurveTo(w/2+bw*1.05,h*.35,w/2+bw,10);k.arc(w/2,10,bw,0,Math.PI,true);k.fill()}
 return s}
let LAGA=FLAMMOR.map(laga);let flamNr=(Number(P.get('fro'))||0)%3;

let PROFIL,PROFIL_STOR,PROFIL_LITEN,GAVA;
const MONSTER=[...Array(70)].map((_,i)=>{const v=i/70*Math.PI*2,R=.78+.22*Math.sin(i*2.4);return [Math.cos(v)*R,Math.sin(v)*R]});
const SAMLAD=ANTAL>1,MX=W/2,MY=450;const DJUP='#050d2e';let RA=null;
const raketer=[],toppar=[],gnistor=[],stralar=[],smaBollar=[],gavor=[],ringar=[],blixtar=[],glitter=[],namnskyltar=[],handelser=[];
/* LJUDET PER RAKET (live 2026-12-09). Sidan sa aldrig till när en raket lyfte eller smällde, så
   studion/overlayn spelade EN vissling och EN smäll per gåva — medan skärmen visade upp till 500
   raketer under många sekunder. I inspelningen syntes en lång serie smällar i nästan tystnad.
   Nu skickar sidan 'firework-sound' (launch/burst) i sitt eget fönster, som November-sidan gör.
   ljud.js för det vidare till gift-fireworks.js, där spärren mot ett brus av samtidiga ljud finns.
   Sidan själv rör aldrig föräldern (tests/tema-neon.test.js). */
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
 const flyg=mellan(.7,.95),fran=t+flyg+TOPP,slut=fran+SAMLA_TILL+NAMN_KVAR+NAMN_UT;
 for(let i=upptagna.length-1;i>=0;i--)if(upptagna[i].slut<t)upptagna.splice(i,1);
 let bast=null,bastAvst=-1;
 for(let f=0;f<60;f++){const x=mellan(.2,.8)*W,y=mellan(.15,.55)*H;
  const d=upptagna.filter(u=>u.fran<slut&&u.slut>fran).reduce((m,u)=>Math.min(m,Math.hypot(u.x-x,(u.y-y)*1.3)),1e9);
  if(d>bastAvst){bast={x,y};bastAvst=d}if(d>=AVST)break}
 const namn=!brattom||bastAvst>=AVST;if(namn)upptagna.push({...bast,fran,slut});
 const x0=klamp(bast.x+mellan(-90,90),W*.08,W*.92);
 const fi=flamNr++%FLAMMOR.length;raketer.push({t0:t,flyg,x0,y0:H+80,x1:bast.x,y1:bast.y,fi,fg:FLAMMOR[fi][3],namn,latt:brattom});handelser.push(['upp',t]);ljudSignal('launch');
}
function topp(r,t){toppar.push({x:r.x1,y:r.y1,t0:t,tema:rnd()<.5?'turkos':'rosa',namn:r.namn,latt:r.latt,fi:r.fi});
 ringar.push({x:r.x1,y:r.y1,t0:t,R:120,liv:TOPP+.25,farg:'200,255,250'})}
function small(p,t){
 handelser.push(['small',t]);ljudSignal('burst');
 const turkos=p.tema==='turkos',x=p.x,y=p.y;
 /* LUTNING: ungefär varannan smäll lutar åt sidan, som ett fyrverkeri sett snett. Allt i smällen
    trycks ihop på höjden och vrids, så strålar, ring och glitter lutar tillsammans. */
 const lut=rnd()<.5?{sy:mellan(.5,.72),rot:mellan(.35,.75)*(rnd()<.5?-1:1)}:{sy:1,rot:0};
 const T=(dx,dy)=>{const yy=dy*lut.sy,c=Math.cos(lut.rot),sn=Math.sin(lut.rot);return [dx*c-yy*sn,dx*sn+yy*c]};
 const riktning=a=>{const [dx,dy]=T(Math.cos(a),Math.sin(a));return [Math.atan2(dy,dx),Math.hypot(dx,dy)]};
 ringar.push({x,y,t0:t,R:mellan(230,290),liv:.8,farg:'255,214,130',sy:lut.sy,rot:lut.rot});
 blixtar.push({x,y,t0:t});
 // tjocka strålar
 const n=p.latt?16:38,nGava=p.latt?4:10,nGlitter=p.latt?90:230,nDala=p.latt?8:24;
 for(let k=0;k<n;k++){const a=k/n*Math.PI*2+mellan(-.05,.05),v=mellan(650,980);
  const farg=FLAMMOR[k%6===0?(p.fi+1)%3:p.fi][3];
  const [la,lf]=riktning(a);stralar.push({x,y,a:la,v:v*lf,t0:t,liv:mellan(1.15,1.6),farg,bredd:mellan(22,30)})}
 // små profilbollar som flyger ut bland strålarna
 for(let k=0;k<0;k++){const a=k/6*Math.PI*2+mellan(-.3,.3),v=mellan(260,420);
  const [bx,by]=T(Math.cos(a)*v,Math.sin(a)*v);smaBollar.push({x,y,vx:bx,vy:by,t0:t,liv:mellan(1,1.3)})}
 // gåvor
 for(let k=0;k<nGava;k++){const a=mellan(0,Math.PI*2),v=mellan(200,520);
  gavor.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-mellan(60,200),t0:t,liv:mellan(1.9,2.7),rot:mellan(-.5,.5),vr:mellan(-3,3),st:mellan(58,80)})}
 // guld- och lila glitter: flyger ut, svävar, dras tillbaka till smällpunkten
 for(let k=0;k<nGlitter;k++){const a=k/nGlitter*Math.PI*2+mellan(-.03,.03),d=k%4===0?mellan(80,220):mellan(230,290);
  const m=MONSTER[Math.floor(k/nGlitter*MONSTER.length)],[gx,gy]=k%8===0?T(Math.cos(a)*d,Math.sin(a)*d):T(m[0]*330,m[1]*330);glitter.push({x,y,ux:gx,uy:gy,t0:t,farg:k%8===0?GLITTER[(rnd()*GLITTER.length)|0]:FLAMMOR[p.fi][3],st:mellan(.7,1.05),fas:mellan(0,6),virvel:mellan(.6,1.4)*(rnd()<.5?-1:1)})}
 // kvarvarande glitter som dalar (inte tillbaka)
 for(let k=0;k<nDala;k++){const a=mellan(0,Math.PI*2),v=mellan(80,380);
  gnistor.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t0:t,liv:mellan(2,3.6),farg:GLITTER[(rnd()*GLITTER.length)|0],stj:true,st:mellan(.5,.95),drag:2.4,g:110})}
 if(SAMLAD){const n=namnskyltar[0],t1=t+SAMLA_TILL;if(n){n.puls.push(t1);n.slut=Math.max(n.slut,t1+NAMN_KVAR)}else namnskyltar.push({x:MX,y:MY,t0:t1,fi:p.fi,puls:[],slut:t1+NAMN_KVAR})}else if(p.namn!==false)namnskyltar.push({x,y,t0:t+SAMLA_TILL,fi:p.fi});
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
  if(u>=1){small(p,p.t0+TOPP);smyckaUt(p,p.t0+TOPP);toppar.splice(i,1);continue}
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
 g.globalAlpha=1;ritaSmycken(t);
 // glitter som dalar och spårgnistor
 g.globalCompositeOperation='lighter';
 for(let i=gnistor.length-1;i>=0;i--){const p=gnistor[i],a=t-p.t0,u=a/p.liv;if(u>=1){gnistor.splice(i,1);continue}
  const f=(1-Math.exp(-p.drag*a))/p.drag,x=p.x+p.vx*f,y=p.y+p.vy*f+.5*p.g*a*a;
  const al=(1-u)*(p.stj?(.55+.45*Math.sin(a*16+p.x)):1);if(al<=0)continue;
  g.globalCompositeOperation=p.stj?'source-over':'lighter';
  const spr=p.stj?STJ[p.farg]:GLOD[p.farg],s=spr.width*p.st;g.globalAlpha=al;g.drawImage(spr,x-s/2,y-s/2,s,s)}
 g.globalCompositeOperation='source-over';
 // guld- och lila glitter: ut till en ring, sväva, virvla tillbaka in i en ljuskärna
 const karnor=new Map();
 for(let i=glitter.length-1;i>=0;i--){const q=glitter[i],a=t-q.t0;if(a>SAMLA_TILL){glitter.splice(i,1);continue}
  const pos=b=>{let r,v=0,ox=q.x,oy=q.y;if(b<.5)r=utKub(b/.5);else if(b<SAMLA_FRAN)r=1+.08*(b-.5)/(SAMLA_FRAN-.5);
   else{const u=(b-SAMLA_FRAN)/(SAMLA_TILL-SAMLA_FRAN);r=1.08*(1-inKub(u));v=q.virvel*inUt(u)*2.2;if(SAMLAD){const e=inUt(u);ox+=(MX-ox)*e;oy+=(MY-oy)*e}}
   const cx=Math.cos(v),sx=Math.sin(v);return [ox+(q.ux*cx-q.uy*sx)*r,oy+(q.ux*sx+q.uy*cx)*r]};
  const [x,y]=pos(a),samlar=a>SAMLA_FRAN;
  if(samlar){const k=karnor.get(q.t0)||{x:SAMLAD?MX:q.x,y:SAMLAD?MY:q.y,u:(a-SAMLA_FRAN)/(SAMLA_TILL-SAMLA_FRAN)};karnor.set(q.t0,k)}
  const al=klamp(a/.08)*(samlar?1:(.6+.4*Math.sin(a*14+q.fas))),s=STJ[q.farg].width*q.st*(samlar?1.25:1);
  g.globalAlpha=al;g.drawImage(STJ[q.farg],x-s/2,y-s/2,s,s)}
 // ljuskärnan som växer medan glittret strömmar in
 for(const k of karnor.values()){const S=40+220*k.u*k.u;g.globalAlpha=.35+.6*k.u;g.drawImage(GLOD['#ffd34a'],k.x-S/2,k.y-S/2,S,S);g.drawImage(GLOD['#ffffff'],k.x-S/4,k.y-S/4,S/2,S/2)}
 g.globalAlpha=1;g.globalCompositeOperation='source-over';
 // namnskylten: profilbilden och namnet på smällpunkten
 for(let i=namnskyltar.length-1;i>=0;i--){const n=namnskyltar[i],a=t-n.t0;if(a<0)continue;const kvar=n.slut?n.slut-n.t0:NAMN_KVAR;if(a>kvar+NAMN_UT){namnskyltar.splice(i,1);continue}
  const in_=klamp(a/.25),ut=klamp((a-kvar)/NAMN_UT),al=klamp(a/.06)*(1-ut);
  if(a<.35){g.globalCompositeOperation='lighter';const s=BLIXT.width*(.8+a*2);g.globalAlpha=(1-a/.35);g.drawImage(BLIXT,n.x-s/2,n.y-s/2,s,s);g.globalCompositeOperation='source-over'}
  const sk=.5+.5*backUt(in_),R=(SAMLAD?98:78)*sk*(1+(n.puls||[]).reduce((m,z)=>{const b=t-z;return b>0&&b<.4?Math.max(m,.13*Math.sin(b/.4*Math.PI)):m},0));g.globalAlpha=al;g.save();g.translate(n.x,n.y);
  g.fillStyle=DJUP;g.beginPath();g.arc(0,0,R,0,7);g.fill();g.save();g.beginPath();g.arc(0,0,R,0,7);g.clip();
  if(RA){const z=2*R/Math.min(RA.naturalWidth,RA.naturalHeight);g.drawImage(RA,-RA.naturalWidth*z/2,-RA.naturalHeight*z/2,RA.naturalWidth*z,RA.naturalHeight*z)}
  else{const bo=([...NAMN].find(q=>/\p{L}|\p{N}/u.test(q))||'?').toUpperCase();g.fillStyle='#fff';g.font=`800 ${R}px "Barlow Semi Condensed",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(bo,0,R*.06)}
  g.restore();g.restore();
  // namnet utan skylt: mork kant och en tunn neonkant
  g.font='800 66px "Barlow Semi Condensed","Arial Narrow",sans-serif';g.textAlign='center';g.textBaseline='middle';
  let tx=NAMN;if(g.measureText(tx).width>430){const q=[...tx];while(q.length>1&&g.measureText(q.join('')+'…').width>430)q.pop();tx=q.join('').trimEnd()+'…'}
  const hb=g.measureText(tx).width/2+22,nx=klamp(n.x,hb,W-hb),ny=n.y+R*1.05+46;
  g.lineJoin='round';g.shadowColor=FLAMMOR[n.fi][3];g.shadowBlur=14;g.lineWidth=15;g.strokeStyle='#0b0612';g.strokeText(tx,nx,ny);g.strokeText(tx,nx,ny);g.shadowBlur=0;g.fillStyle='#fff';g.fillText(tx,nx,ny);
  g.globalAlpha=1}
}

/* SPRITARNA BLIR BILDER. Små ritytor som ritas om i varje bildruta tappades av webbläsaren efter
   ungefär en halv minut (uppmätt: profilbollar, lågor och glitter försvann helt i slutet av ×100,
   medan gåvobilden, som är en riktig bild, låg kvar). En <img> kan inte tappas på det sättet. */
/* En duk med en bild från en annan värd utan CORS kan inte läsas ut (toDataURL kastar). Då behålls duken. */
const tillBild=cv=>new Promise(r=>{let url;try{url=cv.toDataURL('image/png')}catch(_){return r(cv)}const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(cv);i.src=url});
const LADDAD=Promise.all([bild(P.get('profil')),bild(P.get('gava'))]).then(async([p,q])=>{RA=p;await Promise.race([document.fonts.load('800 50px "Barlow Semi Condensed"'),new Promise(r=>setTimeout(r,800))]).catch(()=>{});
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
