'use strict';
// Startrutan ska ligga kvar tills den NYA Studion ar ritad (David 2026-12-03: "den gamla designen
// kommer upp sen andras till nya", "loggar ut sen ar man inne"). Uppmatt fore rattningen: fonstret
// visades ~1 s in och visade grundvyn ur studio.js i sammanlagt ~6 s innan nattskalet laddats.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const source=fs.readFileSync(path.join(__dirname,'..','main.js'),'utf8');
const readyToShow=source.slice(source.indexOf("main.once('ready-to-show'"),source.indexOf("main.on('closed'"));

test('ready-to-show visar inte fonstret — det ar molnets inloggningssteg',()=>{
  assert.ok(readyToShow.length>0,'ready-to-show-hanteraren saknas');
  assert.doesNotMatch(readyToShow,/main\.show\(\)/,'fonstret visas innan Studion ar ritad');
  assert.doesNotMatch(readyToShow,/splash\.destroy\(\)/,'startrutan stangs innan Studion ar ritad');
});

test('fonstret visas forst nar nattskalet och hemsidan finns och gamla oversikten ar borta',()=>{
  assert.match(source,/window\.VyraNatt/);
  assert.match(source,/window\.VyraPremiumHome/);
  assert.match(source,/Live-engagemang/,'grundvyns gamla oversikt maste raknas som inte klar');
  // webContents.executeJavaScript koar tills sidan laddat klart, vilket den lokala sidan inte gor
  // inom 25 s. Da visades fonstret forst av nodfallet.
  assert.match(source,/mainFrame\.executeJavaScript\(`\[\$\{NY_STUDIO_RITAD\}/);
  assert.match(source,/on\('did-navigate'[\s\S]{0,400}vantaPaLokalStudio\(\)/,'kontrollen maste starta vid navigeringen');
});

test('fonstret kommer alltid fram: inloggning, hinder, nere moln och nodfall',()=>{
  // Tva svar om inloggning racker (5+5). Nat- och serverfel (1 var) haller kvar startrutan i tio varv.
  assert.match(source,/\^\(not-logged-in\|mfa\)\$\/\.test\(verdict\.reason\)\?5:1\)>=10\)visaFonster\(/,'en inloggning som behovs maste visas');
  assert.match(source,/visaFonster\('hinder: '/,'ett hinder maste visas med sin forklaring');
  assert.match(source,/visaFonster\('molnet gick inte att na'\)/);
  assert.match(source,/setTimeout\(\(\)=>visaFonster\('nodfall efter 30 s'\),30000\)/);
});

test('inloggningsrutan doljs pa den lokala Studion, dar den aldrig kan fungera',()=>{
  assert.match(source,/startsWith\(localOrigin\)\)return;\s*main\.webContents\.insertCSS\('\.auth-gate\{display:none!important\}'\)/);
});

// "Den ska ladda allt nar den ar igang" (David 2026-12-03). Fore: 480 av 662 filer och DOM-andringar
// i 12 s EFTER att fonstret visats. Efter: ~40 anrop, alla vanlig drift (handelsepollning).
const server=fs.readFileSync(path.join(__dirname,'..','local-server.js'),'utf8');

test('fonstret vantar pa att sidan och dess ramar laddat klart och star still',()=>{
  assert.match(source,/document\.readyState==='complete'&&ramar&&performance\.now\(\)-window\.__vyraStilla>500/);
  assert.match(source,/querySelectorAll\('iframe'\)/,'telefonens exempel-iframe maste raknas');
  assert.match(source,/Date\.now\(\)-ritadSedan>4000\)visaFonster\(/,'en sida som aldrig blir stilla far inte halla kvar startrutan');
});

test('studions filer halls i minnet och hamtas i forvag',()=>{
  assert.match(server,/const statiskCache = new Map\(\)/);
  assert.match(server,/!p\.startsWith\('\/api\/'\)/,'API-svar far aldrig cachas');
  assert.doesNotMatch(server,/cachebar = p => [^\n]*html/,'HTML far aldrig cachas');
  assert.match(server,/versionerad\(p, parsed\.search\) \? 'public, max-age=31536000, immutable' : 'no-store'/);
  assert.match(server,/server\.forvarm = forvarm/);
  assert.match(source,/httpServer\.forvarm\?\.\(\)/);
  // main.js tommer Chromiums cache vid varje start — annars kunde immutable overleva en uppdatering.
  assert.match(source,/session\.defaultSession\.clearCache\(\)/);
});
