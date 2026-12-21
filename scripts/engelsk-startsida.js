#!/usr/bin/env node
'use strict';
// ENGELSKA STARTSIDAN SOM EGEN ADRESS — en.html genereras ur index.html.
//
// Varför: språkbytet på index.html sker med JavaScript på SAMMA adress (?lang=en), och sidan pekar
// ut https://vyralive.app/ som kanonisk. Google indexerar då bara den svenska versionen, och den
// engelskspråkiga publiken hittar aldrig VYRA i sök. en.html är en riktig engelsk sida: engelsk text
// redan i HTML:en, egen kanonisk adress och hreflang åt båda hållen.
//
// SVENSKA ÄR FORTFARANDE KÄLLAN. Ingen engelsk text skrivs för hand här: sidan översätts med samma
// ordlista och samma kod som webbläsaren använder (vyra-sprak-en.js + vyra-sprak.js), körda i jsdom.
// Det enda som skrivs här är det som bara finns i <head> och inte i ordlistan: adresser, språkkoder
// och JSON-LD.
//
//   node scripts/engelsk-startsida.js          skriv en.html
//   node scripts/engelsk-startsida.js --kolla  avsluta med 1 om en.html inte stämmer med index.html
//
// tests/engelsk-startsida.test.js faller om index.html eller ordlistan ändras utan att en.html
// genereras om.
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const BAS = 'https://vyralive.app/';
const EN_URL = BAS + 'en.html';
const las = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const MARKERING = '<!-- GENERERAD av scripts/engelsk-startsida.js ur index.html. Ändra inte här: ändra index.html'
  + ' eller vyra-sprak-en.js och kör `node scripts/engelsk-startsida.js`. -->';

// JSON-LD står inte i ordlistan (det är data, inte synlig text), så dess engelska står här.
const LD_EN = {
  description: 'Overlays for TikTok LIVE — gift alerts, leaderboards and goals, right in OBS, Streamlabs and TikTok LIVE Studio. No coding.',
  offer: '3-day free trial, then 15 USD/month',
};

async function generera() {
  const dom = new JSDOM(las('index.html'), { url: EN_URL + '?lang=en', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  const d = w.document;
  w.eval(las('vyra-sprak-en.js'));
  w.eval(las('vyra-sprak.js'));
  // vyra-sprak.js startar på DOMContentLoaded; ett varv i händelseloopen låter den översätta klart.
  await new Promise(r => w.setTimeout(r, 0));
  if (!w.VyraLang || w.VyraLang.current() !== 'en') throw new Error('vyra-sprak.js valde inte engelska');

  // Det språkskriptet själv ritar in vid start ska inte bakas in: det ritas igen i webbläsaren.
  d.querySelectorAll('[data-sprakval]').forEach(p => { p.textContent = ''; p.removeAttribute('role'); p.removeAttribute('aria-label'); });
  const stil = d.getElementById('vyra-sprak-stil');
  if (stil) stil.remove();

  const html = d.documentElement;
  html.setAttribute('lang', 'en');
  html.setAttribute('data-sprak-sida', 'en');

  const satt = (sel, attr, varde) => {
    const el = d.querySelector(sel);
    if (!el) throw new Error('index.html saknar ' + sel);
    el.setAttribute(attr, varde);
  };
  satt('link[rel="canonical"]', 'href', EN_URL);
  satt('meta[property="og:url"]', 'content', EN_URL);
  satt('meta[property="og:locale"]', 'content', 'en_US');
  satt('meta[property="og:locale:alternate"]', 'content', 'sv_SE');
  for (const [lang, href] of [['sv', BAS], ['en', EN_URL], ['x-default', BAS]]) {
    satt(`link[rel="alternate"][hreflang="${lang}"]`, 'href', href);
  }

  const ld = d.querySelector('script[type="application/ld+json"]');
  if (!ld) throw new Error('index.html saknar JSON-LD');
  const data = JSON.parse(ld.textContent);
  data.url = EN_URL;
  data.inLanguage = 'en';
  data.description = LD_EN.description;
  if (data.offers) data.offers.description = LD_EN.offer;
  ld.textContent = '\n' + JSON.stringify(data, null, 2) + '\n';

  d.head.prepend(d.createComment(MARKERING.slice(5, -4)));

  // Rester på svenska i det synliga är ett fel i ordlistan, inte något att skeppa.
  const kropp = d.body.cloneNode(true);
  kropp.querySelectorAll('script,style,noscript').forEach(n => n.remove());
  const kvar = (kropp.textContent.replace(/\s+/g, ' ').match(/[^.!?]*[åäöÅÄÖ][^.!?]*/g) || []);
  if (kvar.length) throw new Error('svensk text kvar på den engelska sidan:\n  ' + kvar.slice(0, 5).join('\n  '));

  return dom.serialize() + '\n';
}

async function main() {
  const ut = await generera();
  const fil = path.join(ROOT, 'en.html');
  if (process.argv.includes('--kolla')) {
    const nu = fs.existsSync(fil) ? fs.readFileSync(fil, 'utf8') : '';
    if (nu !== ut) { console.error('en.html stämmer inte med index.html — kör: node scripts/engelsk-startsida.js'); process.exit(1); }
    console.log('en.html är aktuell');
  } else {
    fs.writeFileSync(fil, ut);
    console.log('skrev en.html (' + Buffer.byteLength(ut) + ' byte)');
  }
}

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });

module.exports = { generera };
