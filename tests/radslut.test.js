'use strict';
// RADSLUT — LF i repot och i varje arbetskopia (se kommentaren överst i .gitattributes).
//
// Git för Windows har core.autocrlf=true i sin systemkonfiguration. Utan en regel i .gitattributes
// skrev varje Windows-arbetskopia ut textfilerna med CRLF, och sex prov var röda lokalt men gröna
// i CI (uppmätt 2026-11-28). De här proven ser till att regeln finns kvar och att den gäller.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');

const ROT = path.join(__dirname, '..');
const git = (...a) => execFileSync('git', a, { cwd: ROT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const regler = fs.readFileSync(path.join(ROT, '.gitattributes'), 'utf8').split(/\r?\n/).map(r => r.trim());

test('.gitattributes kräver LF för all text, först i filen', () => {
  const forsta = regler.find(r => r && !r.startsWith('#'));
  assert.equal(forsta, '* text=auto eol=lf', 'den allmänna regeln ska stå först, så att de särskilda reglerna efter den vinner');
});

test('cmd.exe-filerna skrivs ut med CRLF', () => {
  assert.ok(regler.includes('*.cmd text eol=crlf'));
  assert.ok(regler.includes('*.bat text eol=crlf'));
});

test('Git skriver ut LF för koden oavsett core.autocrlf', () => {
  const ut = git('check-attr', 'text', 'eol', '--', 'studio.js', 'scripts/cjk-typsnitt.sh', 'spelinnehall.js', 'ANSLUT-TIKTOK-LIVE.cmd');
  assert.match(ut, /studio\.js: eol: lf/);
  assert.match(ut, /scripts\/cjk-typsnitt\.sh: eol: lf/);
  assert.match(ut, /spelinnehall\.js: eol: lf/);
  assert.match(ut, /ANSLUT-TIKTOK-LIVE\.cmd: eol: crlf/);
});

test('ingen textfil i repot är incheckad med CRLF', () => {
  const crlf = git('ls-files', '--eol').split('\n').filter(r => /^i\/(crlf|mixed)/.test(r)).map(r => r.split('\t')[1]);
  assert.deepEqual(crlf, [], 'de här filerna har CRLF i repot: ' + crlf.join(', '));
});
