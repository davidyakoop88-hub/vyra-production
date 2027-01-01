'use strict';
const crypto=require('crypto');
const CATEGORIES=new Set(['technical','billing','account','tiktok','feedback','other']);
function text(value,max){return String(value||'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g,'').trim().slice(0,max)}
function ticket(input={}){const category=CATEGORIES.has(input.category)?input.category:'other',subject=text(input.subject,160),message=text(input.message,5000);if(subject.length<4||message.length<10)throw Object.assign(new Error('Ämne eller beskrivning är för kort'),{status:400});return{category,subject,message}}
function errorReport(input={}){const message=text(input.message,500),source=text(input.source,200),stack=text(input.stack,3000).replace(/https?:\/\/[^\s)]+/g,'[url]'),context=text(input.context,80),fingerprint=crypto.createHash('sha256').update(`${message}|${source}|${stack.split('\n')[0]||''}`).digest('hex');if(!message)return null;return{message,source,stack,context,fingerprint}}
// Kundnumret (schema.sql users.kundnummer) som kunden ser det, och tillbaka från det supporten skriver in.
function kundnummer(n){return Number.isInteger(n)&&n>=100000&&n<=999999?'VY-'+n:null}
function lasKundnummer(value){const m=/^(?:vy)?[\s-]*(\d{3})[\s-]?(\d{3})$/i.exec(String(value||'').trim());return m&&m[1]>='100'?Number(m[1]+m[2]):null}
// PERSONLIGA AVATARER (2026-12-30). En avatar som är gjord åt en kund syns bara i den kundens katalog. Kopplingen står i
// miljövariabeln VYRA_PERSONLIGA_AVATARER, aldrig i koden: "nr2:VY-123456, nr5:VY-234567". Vilka avatarer som är
// personliga står i chattavatar.js (MODELLER, personlig). Saknas raden ser ingen kund avataren.
function personligaAvatarer(n,regler=process.env.VYRA_PERSONLIGA_AVATARER){const jag=Number(n);if(!kundnummer(jag))return[];
  return[...new Set(String(regler||'').split(',').map(r=>r.split(':')).filter(([m,k])=>/^nr\d{1,3}$/.test(String(m).trim())&&lasKundnummer(k)===jag).map(([m])=>m.trim()))]}
module.exports={personligaAvatarer,CATEGORIES,text,ticket,errorReport,kundnummer,lasKundnummer};
