'use strict';
// DET SOM LÄSES UPP SKA GÅ ATT HÖRA (2026-12-30): en länk blir ordet "länk" på röstens språk, och namn läses utan emojis
// och långa sifferrader. Och ett felskrivet TikTok-namn sägs direkt i rutan.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const LAS = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const fonster = html => new JSDOM(html || '<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://vyra.test/studio.html' }).window;
const tal = () => { const w = fonster(); w.eval(LAS('vyra-tal.js')); return w.VyraTal; };

test('en adress blir ett ord på röstens språk', () => {
  const t = tal();
  assert.equal(t.utanLankar('kolla https://www.exempel.se/abc?x=123 nu'), 'kolla länk nu');
  assert.equal(t.utanLankar('gå till www.exempel.se, tack!'), 'gå till länk, tack!');
  assert.equal(t.utanLankar('tiktok.com/@anna'), 'länk');
  assert.equal(t.utanLankar('youtu.be/abc och exempel.com.'), 'länk och länk.');
  assert.equal(t.utanLankar('https://a.se https://b.se'), 'länk');
  const ord = { 'en-US': 'link', 'es-MX': 'enlace', 'pt-BR': 'link', 'de-DE': 'Link', 'tr-TR': 'bağlantı', 'nb-NO': 'lenke', 'fi-FI': 'linkki', 'el-GR': 'σύνδεσμος' };
  for (const [language, o] of Object.entries(ord)) assert.equal(t.utanLankar('https://a.se', { language }), o);
  assert.equal(t.utanLankar('https://a.se', { voice: 'cloud:de-DE-KatjaNeural' }), 'Link');
});
test('vanlig text rörs inte', () => {
  const t = tal();
  for (const s of ['vi ses.se dig', 'hej...', 'kl 20.30', 'kom igen.bra', '3.5 av 5', 'a/b', 'anna@exempel.com', 'net', 'och/eller', '']) assert.equal(t.utanLankar(s), s);
});
test('namn läses utan emojis och långa sifferrader', () => {
  const t = tal();
  assert.equal(t.talnamn('🔥Anna_839204716🔥'), 'Anna');
  assert.equal(t.talnamn('user8472618293'), 'user');
  assert.equal(t.talnamn('❤️ Bo 👨‍👩‍👧 🇸🇪 1️⃣'), 'Bo 1');
  assert.equal(t.talnamn('Emma1998'), 'Emma1998');
  assert.equal(t.talnamn('Γιώργος'), 'Γιώργος');
  assert.equal(t.talnamn('محمد ✨'), 'محمد');
  assert.equal(t.talnamn('🔥🔥', 'anna.b'), 'anna.b');
  assert.equal(t.talnamn('💙', '8472618293'), '8472');
});

test('chattuppläsningen: länk och rena namn, loggen visar namnet som det är', () => {
  const w = fonster(), sagt = [];
  w.speechSynthesis = { getVoices: () => [], cancel() {}, speak: u => { sagt.push(u.text); } };
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  w.localStorage.setItem('vyra-tts-chat', JSON.stringify({ enabled: true, cooldownSeconds: 0 }));
  const nyckel = /const KEY = '([^']+)'/.exec(LAS('tts-chat.js'))[1];
  w.localStorage.setItem(nyckel, JSON.stringify({ enabled: true, cooldownSeconds: 0, messageTemplate: '{nickname} säger {comment}', maxCommentLength: 20 }));
  const ut = []; w.eval(LAS('vyra-tal.js'));
  w.VyraTal.koa = p => { ut.push(p); p.spela(); return true; };
  w.eval(LAS('tts-chat.js'));
  w.dispatchEvent(new w.CustomEvent('vyra-live-event', { detail: { id: 'c1', type: 'chat', username: 'anna_1', name: '🔥Anna_839204716', comment: 'kolla https://www.exempel.se/abcdefghijklmnop nu $&' } }));
  assert.equal(sagt[0], 'Anna säger kolla länk nu $&');
  const logg = Object.keys(w.localStorage).map(k => w.localStorage.getItem(k)).find(v => /"nickname"/.test(v) && /"text"/.test(v));
  assert.equal(JSON.parse(logg)[0].nickname, '🔥Anna_839204716');
});

test('Actions: rensat namn och länk, men poängen slås upp på det riktiga namnet', () => {
  const kod = LAS('action-runtime.js'), i = kod.indexOf("  const fill=("), j = kod.indexOf('\n', i), k = kod.indexOf('  function tts('), l = kod.indexOf('  function talaLokalt', k);
  const w = { VyraTal: tal(), VyraPoints: { get: n => (n === 'anna839204716' ? 42 : 0), getLevel: () => ({ level: 3 }) } }, sagt = [];
  w.VyraTtsChat = { tala: t => { sagt.push(t); } }; w.VyraTal = { ...w.VyraTal, koa: p => p.spela() };
  const tts = new Function('window', 'poangsvar', 'talaLokalt', kod.slice(i, j) + '\n' + kod.slice(k, l) + '\nreturn tts')(w, t => t, () => {});
  tts({ config: { ttsText: '{username} har {points}: {comment} www.min.se' } }, { username: 'anna839204716', comment: 'se https://a.se {coins}' });
  assert.deepEqual(sagt, ['anna har 42: se länk {coins} www.min.se']);
});

function ruta() {
  const w = fonster('<!doctype html><body><div class="connection"><span></span></div><dialog id="connectModal"><div id="tikFritext"><label>Användarnamn<input id="tikUser"></label><button id="connectNow">Anslut konto</button></div></dialog></body>');
  const anrop = [], sagt = [];
  w.toast = t => sagt.push(t); w.state = {}; w.save = () => {};
  w.VyraLive = { status: async () => ({}), connect: async u => { anrop.push(u); return { connection: { connected: true, username: u } }; } };
  w.eval(LAS('studio-live.js'));
  const f = w.document.querySelector('#tikUser');
  const skriv = (v, sort = 'input') => { f.value = v; f.dispatchEvent(new w.Event(sort, { bubbles: true })); return w.document.querySelector('[data-tiknamnfel]'); };
  return { w, anrop, sagt, skriv, tryck: () => w.document.querySelector('#connectNow').click() };
}
test('fel TikTok-namn sägs medan man skriver, och försvinner när det är rätt', () => {
  const { skriv } = ruta();
  assert.equal(skriv('a'), null, 'ett första tecken är inget fel');
  assert.match(skriv('Anna Svensson').textContent, /TikTok-namn/);
  assert.equal(skriv('@anna.svensson'), null);
  assert.equal(skriv('https://www.tiktok.com/@anna_1?lang=sv'), null);
  assert.ok(skriv('a', 'change'), 'ett tecken är för kort när man är klar');
});
test('ett fel namn skickas aldrig, en profillänk blir namnet', async () => {
  const { anrop, sagt, skriv, tryck, w } = ruta();
  skriv('Anna Svensson'); tryck(); await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(anrop, []); assert.ok(w.document.querySelector('[data-tiknamnfel]'));
  skriv('https://www.tiktok.com/@Anna_1?lang=sv'); tryck(); await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(anrop, ['anna_1']);
});
