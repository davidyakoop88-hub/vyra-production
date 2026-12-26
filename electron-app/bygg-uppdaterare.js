'use strict';
// BYGGER store-uppdaterare/uppdaterare.exe med csc ur .NET Framework 4 — den följer med Windows, så varken
// CI eller någons dator behöver installera något. Exe-filen checkas inte in: den byggs ur källan
// varje gång Store-paketet byggs.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const WINDOWS = process.env.SystemRoot || 'C:\\Windows';
const NET = path.join(WINDOWS, 'Microsoft.NET', 'Framework64', 'v4.0.30319');
const CSC = path.join(NET, 'csc.exe');
const KALLA = path.join(__dirname, 'store-uppdaterare', 'uppdaterare.cs');
const UT = path.join(__dirname, 'store-uppdaterare', 'uppdaterare.exe');

function bygg(ut = UT) {
  if (process.platform !== 'win32') throw new Error('Uppdateraren kan bara byggas på Windows.');
  const winmd = ['Windows.Foundation', 'Windows.Services', 'Windows.ApplicationModel', 'Windows.Storage', 'Windows.System']
    .map(n => path.join(WINDOWS, 'System32', 'WinMetadata', n + '.winmd'));
  const net = ['System.Runtime.dll', 'System.Runtime.WindowsRuntime.dll', 'System.Runtime.InteropServices.WindowsRuntime.dll']
    .map(n => path.join(NET, n));
  const kor = spawnSync(CSC, ['/nologo', '/codepage:65001', '/target:winexe', '/platform:x64', '/optimize+',
    '/win32icon:' + path.join(__dirname, 'icon.ico'), '/out:' + ut, ...[...winmd, ...net].map(f => '/r:' + f), KALLA],
  { encoding: 'latin1' });
  if (kor.status !== 0 || !fs.existsSync(ut)) throw new Error('csc: ' + (kor.stdout || '') + (kor.stderr || '') + (kor.error || ''));
  return ut;
}

if (require.main === module) console.log('Byggde', bygg());
module.exports = { bygg, UT, KALLA };
