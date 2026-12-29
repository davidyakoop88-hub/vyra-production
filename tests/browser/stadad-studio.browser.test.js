// STÄDAD STUDIO (David 2026-12-27: "varför finns de saker som man inte behöver eller dubbel onödiga").
// Vaktar att det som togs bort inte kommer tillbaka, och att det som blev kvar fungerar.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const { servera } = require('../rigg/servera.js');
const skip = hoppaOver();

async function studio(fn, vag = '/studio.html') {
  const b = await startaWebblasare(), r = await servera({ backend: true });
  try {
    const s = await b.newPage({ viewport: { width: 1440, height: 1000 } }), fel = [];
    s.on('pageerror', e => fel.push(e.message));
    await s.goto(r.bas + vag, { waitUntil: 'load' });
    await s.waitForFunction(() => window.VyraWidgets && window.VyraBattleFx && document.querySelector('[data-meny-grupp]'), null, { timeout: 40000 });
    await s.waitForTimeout(2500);
    await s.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    await fn(s);
    assert.deepEqual(fel, []);
  } finally { await b.close(); await r.stang(); }
}
const klick = (s, sel) => s.evaluate(sel => document.querySelector(sel).click(), sel);

test('chatbot: ett kommando går att ta bort, med en fråga först, och dess Action och Event följer med', { skip, timeout: 90000 }, () => studio(async s => {
  await klick(s, 'aside [data-extra="chatbot"]');
  await s.waitForSelector('[data-command-bort]');
  const lage = () => s.evaluate(() => { const ae = window.VyraActionEvent.read(), x = JSON.parse(localStorage.getItem('vyra-extras'));
    return { rader: [...document.querySelectorAll('.command b')].map(e => e.textContent), sparat: x.commands.map(c => c.cmd),
      ev: ae.events.filter(e => e.trigger === 'chatCommand').map(e => e.condition).sort(), ac: ae.actions.map(a => a.name).filter(n => /^Chatbot: /.test(n)).sort() }; });
  assert.deepEqual((await lage()).ev, ['!points', '!socials', '!song']);
  await klick(s, '[data-command-bort="0"]');
  assert.equal(await s.evaluate(() => document.querySelector('[data-command-bort="0"]').textContent), 'Ja, ta bort');
  assert.equal((await lage()).rader.length, 3, 'första klicket får inte ta bort');
  await klick(s, '[data-command-bort="0"]');
  await s.waitForFunction(() => document.querySelectorAll('.command').length === 2);
  await s.waitForTimeout(500);
  assert.deepEqual(await lage(), { rader: ['!song', '!points'], sparat: ['!song', '!points'], ev: ['!points', '!song'], ac: ['Chatbot: !points', 'Chatbot: !song'] });
  assert.doesNotMatch(await s.evaluate(() => document.querySelector('#view').innerText), /moderering/i);
}));

test('menyn saknar den tomma sidan Händelser, och Hitta leder till LIVE-kontroll', { skip, timeout: 90000 }, () => studio(async s => {
  assert.equal(await s.evaluate(() => document.querySelectorAll('aside [data-view="events"]').length), 0);
  // Översikten: en anslutknapp i sidan och en i sidhuvudet
  assert.equal(await s.evaluate(() => document.querySelectorAll('#view [data-hem-anslut]').length), 1);
  await klick(s, '[data-meny-hitta]');
  await s.keyboard.type('händelser');
  await s.waitForTimeout(400);
  assert.match(await s.evaluate(() => document.activeElement.closest('[role="dialog"], dialog, body > div').innerText), /LIVE-kontroll/);
}));

test('Vip-widget väljer paket, klippen ligger under Overlay och testknapparna i LIVE-kontroll', { skip, timeout: 90000 }, () => studio(async s => {
  await klick(s, 'aside [data-view="packages"]');
  await s.waitForSelector('#battleFxPack');
  const vip = await s.evaluate(() => ({ text: document.querySelector('#view').innerText, klipp: document.querySelectorAll('#view video').length, test: document.querySelectorAll('[data-battle-fx-test]').length }));
  assert.deepEqual([vip.klipp, vip.test], [0, 0]);
  assert.doesNotMatch(vip.text, /battlefx=|&scene/);
  await s.selectOption('#battleFxPack', 'royalRuby');
  const skickat = [];
  await s.route('**/events', r => { if (r.request().method() === 'POST') { skickat.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); } return r.fallback(); });
  await klick(s, 'aside [data-extra="liveControl"]');
  await s.waitForSelector('[data-battle-test="x2"]');
  await klick(s, '[data-battle-test="x2"]');
  assert.deepEqual(skickat, [], 'testknappen får bara förhandsvisa');
  await klick(s, '[data-lc-forhands-obs]');
  await s.waitForTimeout(500);
  assert.deepEqual(skickat.map(e => [e.type, e.multiplier, e.battleId]), [['glove', 2, 'battle-fx-test']]);
  await klick(s, 'aside [data-view="packages"]');
  await klick(s, '[data-oppna-matchpaket]');
  await s.waitForTimeout(2000);
  assert.ok(await s.evaluate(() => [...document.querySelectorAll('[data-catalog-key^="catalog:glovesnipe"]')].filter(e => e.offsetParent).length) > 0, 'matchpaketen syns inte');
}));

test('panelen: X och Y ligger under Avancerat, och Avancerat gäller även nästa widget', { skip, timeout: 90000 }, () => studio(async s => {
  const valj = k => s.evaluate(async k => { const w = window.VyraWidgets.create(k); w.x = 20; w.y = 20; window.eval('state').widgets.push(w);
    window.eval('selected=' + JSON.stringify(w.id) + ';render()'); await new Promise(r => setTimeout(r, 500));
    const syns = id => !!document.querySelector('.properties ' + id)?.offsetParent; return [syns('[data-pr-avancerat]'), syns('#propX'), syns('#propY')]; }, k);
  assert.deepEqual(await valj('catalog:giftbubbles'), [true, false, false]);
  assert.equal(await s.evaluate(() => !!document.querySelector('#gbSize')), false, 'Gåvobubblor har två storlekar igen');
  await klick(s, '[data-pr-avancerat]');
  assert.deepEqual(await s.evaluate(() => ['#propX', '#propY'].map(i => !!document.querySelector(i).offsetParent)), [true, true]);
  await s.fill('.properties #propX', '33'); await s.press('.properties #propX', 'Tab');
  assert.equal(await s.evaluate(() => window.eval('state').widgets.at(-1).x), 33);
  assert.deepEqual(await valj('catalog:toplike:voltage'), [true, true, true]);
}, '/studio.html?open=layout'));

test('ny version: Studion byter själv, utan knapp, och öppnar samma sida igen (David 2026-12-29)', { skip, timeout: 90000 }, () => studio(async s => {
  let ute = false, laddningar = 0;
  s.on('load', () => laddningar++);
  await s.route('**/studio.html*', async r => {
    if (!ute || r.request().resourceType() !== 'fetch') return r.continue();
    const svar = await r.fetch(); return r.fulfill({ response: svar, body: (await svar.text()).replace(/media\.js\?v=[\w-]+/, 'media.js?v=99990101-1') });
  });
  await klick(s, 'aside [data-extra="chatbot"]'); await s.waitForSelector('[data-command-bort]');
  await s.evaluate(() => { Math.random = () => 0 });
  ute = true;
  await s.evaluate(async () => { await window.VyraNyVersion.kolla(); await window.VyraNyVersion.kolla() });
  await s.waitForTimeout(1500);
  assert.equal(laddningar, 0, 'laddade om medan någon arbetade');
  assert.equal(await s.evaluate(() => document.querySelectorAll('.ny-version').length), 0);
  await s.evaluate(() => { const nu = Date.now; Date.now = () => nu() + 61000 });
  await s.waitForEvent('load', { timeout: 20000 });
  await s.waitForSelector('[data-command-bort]', { timeout: 20000 });
  assert.equal(await s.evaluate(() => document.querySelector('aside .active').dataset.extra), 'chatbot');
  await s.waitForTimeout(1500); assert.equal(laddningar, 1, 'laddade om mer än en gång');
}));
