'use strict';
// KUNDGENOMGÅNGEN 2026-12-09: en vanlig testgåva i LIVE-kontroll gav "Senaste: SCORE" och
// "Matchhändelser: 1". Servern (server/event-bus.js) sätter scoreUs och scoreThem på VARJE event —
// 0 när det inte är en match — och battleKind() räknade "fältet finns" som en matchhändelse.
// Under en riktig LIVE blev därför varje gåva, like och chattrad en matchhändelse, och poängen i
// matchrutan nollställdes av varje sådan rad mitt i en battle.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const KALLA = fs.readFileSync(path.join(ROOT, 'live-control.js'), 'utf8');

function oppna() {
  const dom = new JSDOM('<!doctype html><aside></aside><h1 id="title"></h1><main id="view"></main>', { runScripts: 'outside-only' });
  const w = dom.window;
  w.eval(KALLA);
  w.VyraLiveControl.render();
  return w;
}
// Så som servern levererar en gåva: alla battlefält finns, med nollor.
const SERVERGAVA = { type: 'gift', username: 'TestViewer', giftName: 'Rose', count: 1, value: 1, diamonds: 1,
  scoreUs: 0, scoreThem: 0, multiplier: 0, battleStatus: '', battleId: '' };

test('en vanlig gåva från servern är ingen matchhändelse', () => {
  const w = oppna();
  w.VyraLiveControl.record({ ...SERVERGAVA });
  w.VyraLiveControl.record({ ...SERVERGAVA, type: 'like' });
  w.VyraLiveControl.record({ ...SERVERGAVA, type: 'chat', comment: 'hej' });
  const b = w.VyraLiveControl.getSnapshot().battle;
  assert.equal(b.events, 0, `gåva/like/chatt räknades som matchhändelser: ${b.events}`);
  assert.notEqual(b.lastKind, 'SCORE');
});

test('en gåva mitt i en battle nollställer inte matchpoängen', () => {
  const w = oppna();
  w.VyraLiveControl.record({ type: 'battle', scoreUs: 1200, scoreThem: 800 });
  w.VyraLiveControl.record({ ...SERVERGAVA });
  const b = w.VyraLiveControl.getSnapshot().battle;
  assert.equal(b.scoreUs, 1200, 'gåvan nollställde vår poäng');
  assert.equal(b.scoreThem, 800, 'gåvan nollställde motståndarens poäng');
  assert.equal(b.events, 1);
  assert.equal(b.lastKind, 'SCORE');
});
