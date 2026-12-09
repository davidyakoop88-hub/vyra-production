'use strict';
// RESERVEN FÖR EN TRASIG PROFILBILD VISAR NAMNETS FÖRSTA BOKSTAV (David 2026-12-09: "vart e
// profilbilderna?"). I "Dina toppgivare sedan start" blev det "?" på varje rad: vyra-hig.js letade
// efter namnet i bildens egen ruta (.historikgivare-avatar matchar [class*="givare"]), som bara
// håller bilden. Provet kör den riktiga vyra-hig.js mot samma markup som overview-premium.js bygger.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');

const kod = fs.readFileSync(path.join(__dirname, '..', 'vyra-hig.js'), 'utf8');

function sida(html) {
  const dom = new JSDOM(`<!doctype html><html><body><div id="view">${html}</div></body></html>`,
    { url: 'https://vyralive.app/studio.html', runScripts: 'dangerously' });
  const s = dom.window.document.createElement('script'); s.textContent = kod; dom.window.document.body.append(s);
  return dom.window;
}
const bokstav = (w, img) => {
  img.dispatchEvent(new w.Event('error'));
  const r = img.parentElement.querySelector('.vyra-bild-saknas');
  return r && r.textContent;
};

test('toppgivare sedan start: namnets bokstav, inte "?"', () => {
  const w = sida(`<div class="historikgivare"><ol class="historikgivare-lista">
    <li><span class="historikgivare-avatar"><img src="https://p16.tiktokcdn.com/dod.jpg"></span><b>• PiiikaboOom ♛</b><strong>786 472 💎</strong><em>Mother's Call</em></li>
    <li><span class="historikgivare-avatar"><img src="https://p16.tiktokcdn.com/dod2.jpg"></span><b>Tjaott</b><strong>31 431 💎</strong><em>Flying Jets</em></li>
  </ol></div>`);
  const [a, b] = w.document.querySelectorAll('img');
  assert.equal(bokstav(w, a), 'P');
  assert.equal(bokstav(w, b), 'T', 'raden tog en annan rads namn');
});

test('den levande listan på Översikt fungerar som förut', () => {
  const w = sida(`<div class="toppgivare"><div class="toppgivare-kort"><span class="toppgivare-avatar"><img src="https://x.tiktokcdn.com/a.jpg"></span><span><b>Nordic Stream Official</b></span></div></div>`);
  assert.equal(bokstav(w, w.document.querySelector('img')), 'N');
});
