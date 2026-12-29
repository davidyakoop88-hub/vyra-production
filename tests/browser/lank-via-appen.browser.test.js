'use strict';
// SÄNDNINGSLÄNKEN GÅR GENOM VYRA-APPEN (David 2026-12-29). En gammal länk i OBS eller LIVE Studio får
// obs-via-appen.html från servern (Caddyfile), väntar på appen och byter till samma länk därifrån.
// Och: en glömd flik på hemsidan släpper händelseströmmen, så den inte kostar.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const ROT = path.join(__dirname, '..', '..'), skip = hoppaOver();
let browser;
test.before(async () => { if (!skip) browser = await startaWebblasare() });
test.after(async () => { await browser?.close() });

test('en gammal länk väntar osynligt på appen och går sedan över till den med samma nyckel', { skip, timeout: 60000 }, async () => {
  const c = await browser.newContext(), s = await c.newPage(); let uppe = false, fragor = 0;
  await c.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin === 'https://vyralive.app') return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(ROT, 'obs-via-appen.html'), 'utf8') });
    if (u.origin !== 'http://127.0.0.1:4174') return r.abort();
    if (u.pathname === '/obs-vanta.js') { fragor++; return uppe ? r.fulfill({ contentType: 'text/javascript', body: '' }) : r.abort() }
    return r.fulfill({ contentType: 'text/html', body: '<title>appen</title>' });
  });
  const rest = '/overlay.html?access=' + 'n'.repeat(43) + '&widget=w1';
  await s.goto('https://vyralive.app' + rest);
  await s.waitForTimeout(3000);
  assert.ok(fragor >= 2, 'sidan frågar bara en gång: ' + fragor);
  assert.equal(new URL(s.url()).origin, 'https://vyralive.app');
  assert.equal(await s.evaluate(() => document.body.innerText.trim()), '', 'texten hade synts i sändningen');
  assert.equal(await s.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgba(0, 0, 0, 0)');
  uppe = true;
  await s.waitForURL('http://127.0.0.1:4174' + rest, { timeout: 8000 });
  await c.close();
});

test('en dold flik på hemsidan släpper strömmen efter en minut och öppnar den igen', { skip, timeout: 60000 }, async () => {
  const kor = async webb => {
    const c = await browser.newContext(), s = await c.newPage();
    await c.route('**/*', r => r.fulfill(r.request().isNavigationRequest() ? { contentType: 'text/html', body: '<body></body>' } : { contentType: 'application/json', body: '{"ok":true}' }));
    await s.clock.install(); await s.goto('https://vyralive.app/studio.html');
    await s.evaluate(webb => {
      window.VyraIWebblasaren = webb; window.__s = [];
      window.EventSource = class extends EventTarget { constructor(u) { super(); this.readyState = 1; this.u = u; __s.push(this) } close() { this.readyState = 2 } };
      EventSource.CLOSED = 2;
      window.VyraAuth = { lastDetail: () => ({ workspaces: [{ id: 'w1' }] }), api: async () => ({}) };
      let dold = false; Object.defineProperty(document, 'hidden', { get: () => dold });
      window.__dold = v => { dold = v; document.dispatchEvent(new Event('visibilitychange')) };
    }, webb);
    await s.addScriptTag({ content: fs.readFileSync(path.join(ROT, 'live-client.js'), 'utf8') });
    const oppna = () => s.evaluate(() => __s.filter(x => x.readyState !== 2).length), ut = [await oppna()];
    await s.evaluate(() => __dold(true)); await s.clock.runFor(30000); ut.push(await oppna());
    await s.clock.runFor(40000); ut.push(await oppna());
    await s.evaluate(() => __dold(false)); ut.push(await oppna());
    await c.close(); return ut;
  };
  assert.deepEqual(await kor(true), [1, 1, 0, 1]);
  assert.deepEqual(await kor(false), [1, 1, 1, 1], 'bara webbstudion får släppa strömmen');
});
