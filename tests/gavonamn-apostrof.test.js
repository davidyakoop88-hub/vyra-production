'use strict';
// KUNDGENOMGÅNGEN 2026-12-09: gåvolistan (assets/gifts/gifts-manifest.js) hade tappat apostrofen i
// 30 namn — "You re awesome", "Cupid s Bow", "Lion s Mane" — men TikTok skickar "You're awesome"
// (uppmätt i bevakarens inspelningar). En kund som valde gåvan ur listan fick ett event som aldrig
// startade under LIVE, och Event Simulator visade det felstavade namnet.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');

function manifest() {
  const w = {};
  new Function('window', fs.readFileSync(path.join(ROOT, 'assets/gifts/gifts-manifest.js'), 'utf8'))(w);
  return w.VYRA_GIFTS;
}

test('gåvolistan har apostrofen kvar i namnen', () => {
  const namn = manifest().map(g => g.name);
  const tappade = namn.filter(n => /\w (re|s|m|t|ll|ve|d)( |$)/.test(n));
  assert.deepEqual(tappade, [], `namn utan apostrof: ${tappade.join(', ')}`);
  for (const n of ["You're awesome", "Cupid's Bow", "Lion's Mane", "I'm blue"]) assert.ok(namn.includes(n), `${n} saknas`);
});

test('ett event som sparats med det gamla namnet startar på TikToks riktiga namn', () => {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'http://localhost/' });
  const w = dom.window;
  w.localStorage.setItem('vyra-action-event-v2', JSON.stringify({ actions: [], events: [] }));
  w.eval(fs.readFileSync(path.join(ROOT, 'action-event-advanced.js'), 'utf8'));
  const traffar = w.VyraAdvancedEvents.villkoretTraffar;
  const e = { trigger: 'gift', condition: 'You re awesome' };
  assert.equal(traffar(e, { gift: "You're awesome" }), true, 'gamla namnet träffade inte TikToks');
  assert.equal(traffar({ trigger: 'gift', condition: "You're awesome" }, { gift: "You’re awesome" }), true, 'typografisk apostrof');
  assert.equal(traffar({ trigger: 'gift', condition: 'Rose' }, { gift: 'Rosa' }), false, 'andra gåvor får inte träffa');
});
