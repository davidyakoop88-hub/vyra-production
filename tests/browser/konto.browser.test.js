'use strict';
// KONTOSIDAN OCH STUDION I WEBBLÄSAREN (Davids beslut 2026-12-29: hemsidan är öppen, kunden loggar in och
// flyttar sina widgetar, men sändningslänken finns bara i appen). Körs mot https://vyralive.app — svaren kommer från disken, inget når nätet —
// eftersom studio-i-appen.js med flit lämnar 127.0.0.1 i fred (där bor appens egen studio).
const test = require('node:test'), assert = require('node:assert/strict');
const { startaWebblasare, hoppaOver } = require('../helpers/webblasare.js');
const fs = require('fs'), path = require('path');
const ROT = path.join(__dirname, '..', '..');
const skip = hoppaOver(), BAS = 'https://vyralive.app';
const UA = {
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
};
UA.appen = UA.windows.replace('Chrome/', 'vyra-desktop/1.2.15 Chrome/').replace(' Safari', ' Electron/38.0.0 Safari');
const PREMIUM = { ok: true, plan: 'premium', subscription: { status: 'active', current_period_end: '2027-01-20T00:00:00Z' } };
const STORE = 'https://apps.microsoft.com/detail/ABCDEFGHIJKL';
let browser;
test.before(async () => { if (skip) return; browser = await startaWebblasare() });
test.after(async () => { await browser?.close() });

async function sida(vag, { ua = UA.windows, billing = PREMIUM, admin = false, inloggad = true, lang, vanta = 'load', bredd = 1240, hojd = 800 } = {}) {
  const c = await browser.newContext({ userAgent: ua, viewport: { width: bredd, height: hojd } }), anrop = [], fel = [];
  let inne = inloggad;
  await c.route('**/*', async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    if (u.origin !== BAS) return r.abort();
    const json = (d, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(d) });
    if (u.pathname.startsWith('/api/')) {
      anrop.push(m + ' ' + u.pathname);
      if (u.pathname === '/api/auth/config') return json({ ok: true, authRequired: true });
      if (u.pathname === '/api/auth/logout') { inne = false; return json({ ok: true }) }
      if (u.pathname === '/api/auth/me') return inne ? json({ ok: true, csrfToken: 'x', user: { id: 'u1', email: 'kund@example.com', displayName: 'Kund', emailVerified: true, isPlatformAdmin: admin }, workspaces: [{ id: 'w1', role: 'owner' }] }) : json({ ok: false }, 401);
      if (u.pathname === '/api/workspaces/w1/billing') return json(billing);
      if (u.pathname === '/api/downloads/windows') return json({ ok: true, version: '1.2.15', storeUrl: STORE });
      if (u.pathname === '/api/auth/app-lank') return json({ ok: true }, 202);
      if (u.pathname === '/api/auth/sessions') return json({ ok: true, sessions: [{ id: 's1', current: true, device: { os: 'Windows', label: 'Chrome på Windows' }, lastSeenAt: '2026-12-27T10:00:00Z' }] });
      if (u.pathname === '/api/auth/security-events') return json({ ok: true, events: [] });
      if (u.pathname === '/api/auth/account/deletion') return json({ ok: true, requestedAt: null });
      if (u.pathname === '/api/support/tickets') return json({ ok: true, tickets: [] });
      return json({ ok: false, error: 'saknas' }, 404);
    }
    const fil = path.join(ROT, decodeURIComponent(u.pathname));
    return (fil.startsWith(ROT) && fs.existsSync(fil) ? r.fulfill({ path: fil }) : r.fulfill({ status: 404, body: '' })).catch(() => {});
  });
  const s = await c.newPage();
  s.on('pageerror', e => fel.push(e.message));
  if (lang) await s.addInitScript(l => localStorage.setItem('vyra-sprak', l), lang);
  await s.goto(BAS + vag, { waitUntil: vanta });
  return { s, c, anrop, fel };
}
const synlig = (s, v) => s.locator(v).filter({ visible: true }).count();
const redo = s => s.waitForFunction(() => { const p = document.querySelector('[data-konto-plan]'); return p && !document.querySelector('[data-konto]').hidden && document.querySelector('[data-konto-lage]:not([hidden])') });

test('efter betalningen leder studion till kontosidan, med frågan kvar', { skip }, async () => {
  const { s, c, anrop, fel } = await sida('/studio.html?billing=success');
  await redo(s);
  assert.equal(s.url(), BAS + '/konto.html?billing=success');
  assert.match(await s.locator('[data-konto-besked]').innerText(), /Nu laddar du ner appen/);
  await s.waitForFunction(u => document.querySelector('[data-konto-hamta]').href === u, STORE);
  assert.equal(await s.locator('[data-konto-plan]').innerText(), 'Premium · aktiv');
  assert.equal(await synlig(s, '.konto-knapp'), 1, 'en enda huvudknapp');
  assert.ok(!anrop.some(a => /overlays|events|tiktok/.test(a)), 'kontosidan ska inte belasta servern som studion: ' + anrop.join(', '));
  assert.deepEqual(fel, []);
  await c.close();
});

test('studion öppnas i appen, i webbläsaren och för sändningslänkarna', { skip }, async () => {
  for (const [vag, val] of [['/studio.html?desktop-auth=1', { ua: UA.appen }], ['/studio.html?overlay=1&demo=1', {}], ['/studio.html', {}], ['/studio.html', { ua: UA.iphone, bredd: 390 }]]) {
    const { s, c } = await sida(vag, { ...val, vanta: 'domcontentloaded' });
    await s.waitForTimeout(800);
    assert.equal(s.url(), BAS + vag);
    assert.equal(await s.evaluate(() => !!window.VyraIWebblasaren), vag === '/studio.html', vag); await c.close();
  }
  // Verifieringen hos TikTok började i appen: webbläsaren visar kontosidans besked.
  const { s, c } = await sida('/studio.html?tiktok=klar', { vanta: 'commit' });
  await s.waitForURL(BAS + '/konto.html?tiktok=klar', { timeout: 20000 });
  // Började den i webbstudion (samma flik) kommer kunden tillbaka dit.
  await s.goto(BAS + '/studio.html?tiktok=klar', { waitUntil: 'domcontentloaded' }); await s.waitForTimeout(500);
  assert.match(s.url(), /\/studio\.html/); await c.close();
});

test('webbstudion: widgetar går att lägga till och flytta, men ingen sändningslänk finns', { skip, timeout: 120000 }, async () => {
  const studio = async ua => {
    const r = await sida('/studio.html', { ua, bredd: 1440, hojd: 900 });
    await r.s.waitForFunction(() => typeof window.render === 'function' && !!window.VyraSessionState && !!window.VyraObsLank && typeof overlayShareUrl === 'function', null, { timeout: 40000, polling: 100 });
    await r.s.evaluate(() => { window.VyraSessionState.projectLocalSession(); sessionStorage.setItem('vyra-overlay-access-url', 'https://vyralive.app/overlay.html?access=hemlig-nyckel') });
    return r;
  };
  const vy = (s, v) => s.evaluate(v => { view = v; render() }, v).then(() => s.waitForTimeout(700));
  const lankar = ['.owg-copylink', '[data-kat-gor="lank"]', '[data-copy-widget-link]', '#overlayLinkValue', '#copyOverlayLink', '#manageObsLinks', '#openOverlayDiagnostics'];
  const raknaLankar = async s => { const ut = {}; for (const v of ['editor', 'overlay']) { await vy(s, v); for (const l of lankar) ut[l] = (ut[l] || 0) + await synlig(s, l) } return ut };

  const { s, c, anrop, fel } = await studio(UA.windows);
  await vy(s, 'overlay');
  await s.evaluate(() => document.querySelector('.widget-catalog [data-catalog-key]').click()); await s.waitForTimeout(600);
  assert.ok(await s.evaluate(() => state.widgets.length) > 0, 'en widget går att lägga till');
  const r = await raknaLankar(s);
  assert.deepEqual(Object.entries(r).filter(([, n]) => n), [], 'en länkknapp syns i webbläsaren');
  await vy(s, 'editor');
  assert.match(await s.locator('.webb-lankrad').innerText(), /finns i VYRA-appen/);
  assert.equal(await s.evaluate(() => document.documentElement.innerHTML.includes('hemlig-nyckel') || [...document.querySelectorAll('input')].some(i => i.value.includes('hemlig-nyckel'))), false, 'nyckeln ligger i sidan');
  const fore = await s.evaluate(() => { const w = state.widgets.at(-1); return [w.x, w.y] });
  // 40 px vänster om mitten: på profilbilden, inte på en text (den tar eget grepp).
  const ruta = await s.locator(`.canvas .widget[data-id="${await s.evaluate(() => state.widgets.at(-1).id)}"]`).boundingBox();
  await s.mouse.move(ruta.x + ruta.width / 2 - 40, ruta.y + ruta.height / 2); await s.mouse.down();
  for (let i = 1; i <= 10; i++) { await s.mouse.move(ruta.x + ruta.width / 2 - 40 + 4 * i, ruta.y + ruta.height / 2 + 5 * i); await s.waitForTimeout(16) }
  await s.mouse.up(); await s.waitForTimeout(400);
  assert.notDeepEqual(await s.evaluate(() => { const w = state.widgets.at(-1); return [w.x, w.y] }), fore, 'widgeten går att flytta');
  await s.evaluate(() => document.querySelector('.oa-open').click()); await s.waitForTimeout(300);
  assert.equal(await s.locator('.oa-modal').count(), 0, 'länkhanteraren öppnas i webbläsaren');
  assert.ok(!anrop.some(a => /access-tokens/.test(a)), anrop.join(', '));
  assert.deepEqual(fel, []); await c.close();

  // Motprov: i appens fönster finns allt kvar.
  const app = await studio(UA.appen), a = await raknaLankar(app.s);
  for (const l of ['[data-kat-gor="lank"]', '#overlayLinkValue', '#copyOverlayLink', '#manageObsLinks', '#openOverlayDiagnostics']) assert.ok(a[l] > 0, l + ' saknas i appen');
  await app.c.close();
});

test('Mac och iPhone får mejla sig länken i stället för en nedladdning', { skip }, async () => {
  for (const ua of [UA.mac, UA.iphone]) {
    const { s, c, anrop } = await sida('/konto.html', { ua, bredd: 390 });
    await redo(s);
    assert.equal(await synlig(s, '[data-konto-hamta]'), 0);
    await s.click('[data-konto-mejla]');
    await s.waitForFunction(() => /på väg/.test(document.querySelector('[data-konto-mejlsvar]').textContent));
    assert.ok(anrop.includes('POST /api/auth/app-lank'));
    assert.ok(await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sidan får inte gå utanför skärmen');
    await c.close();
  }
});

test('ny kund erbjuds provperioden först', { skip }, async () => {
  const { s, c } = await sida('/konto.html', { billing: { ok: true, plan: 'free', subscription: null } });
  await redo(s);
  assert.equal(await synlig(s, '[data-konto-hamta]'), 0);
  await s.locator('.konto-knapp').filter({ visible: true }).click();
  assert.equal(await s.locator('.billing-start').isVisible(), true);
  await c.close();
});

test('abonnemang, konto, support och utloggning fungerar', { skip }, async () => {
  const { s, c, fel } = await sida('/konto.html');
  await redo(s);
  await s.locator('.konto-rader [data-konto-betalning]').click();
  await s.waitForFunction(() => document.querySelector('.billing-cancel') && !document.querySelector('.billing-cancel').hidden);
  await s.click('.billing-close');
  await s.click('[data-konto-visa="installningar"]');
  for (const d of ['.mfa-settings', '.session-settings', '.privacy-settings']) await s.waitForSelector(d);
  await s.click('[data-konto-visa="support"]');
  await s.waitForSelector('.support-form form');
  assert.equal(await synlig(s, '.settings-page'), 0, 'bara en del öppen i taget');
  await s.click('[data-konto-ut]');
  await s.waitForSelector('.auth-gate');
  assert.equal(await s.locator('[data-konto]').isVisible(), false);
  assert.deepEqual(fel, []);
  await c.close();
});

test('sidan är översatt på alla språk', { skip }, async () => {
  const text = async lang => { const { s, c } = await sida('/konto.html?billing=cancelled', { lang });
    await redo(s); await s.waitForTimeout(500);
    const t = await s.evaluate(() => [...document.querySelectorAll('[data-konto] :is(h1,p,b,button,a,span)')].filter(e => !e.children.length).map(e => e.textContent.trim()).filter(Boolean));
    await c.close(); return t };
  const sv = await text('sv');
  for (const l of ['en', 'es', 'pt', 'de', 'tr', 'no', 'fi', 'el']) {
    const t = await text(l);
    assert.deepEqual(t.filter(x => sv.includes(x) && !['Support', 'Konto', ...(['de', 'no'].includes(l) ? ['Premium · aktiv'] : []), ...(l === 'no' ? ['Gå live med VYRA-appen'] : [])].includes(x)), [], l);
  }
});
module.exports = { sida, UA };
