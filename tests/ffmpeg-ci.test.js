'use strict';
// FFMPEG UR CACHEN — scripts/ffmpeg-ci.sh och dess steg i ci.yml.
//
// 2026-12-01 föll test-client-webblasare (4) på #861 innan ett enda prov körts: Ubuntus spegel
// svarade inte på något av tre försök att installera ffmpeg. Sju jobb hämtar ffmpeg i varje körning.
// Nu ligger paketen i Actions-cachen och en cacheträff ska aldrig röra apt — apt-get install väljer
// samma version ur källan i stället för den lokala filen (uppmätt för CJK-typsnittet, se
// tests/visuell-dom.test.js) och skulle alltså gå till spegeln ändå.
//
// Proven kör skriptet med låtsas-sudo/apt/dpkg/ffmpeg och läser vad som anropades.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const ROT = path.join(__dirname, '..');
const SKRIPT = path.join(ROT, 'scripts', 'ffmpeg-ci.sh');

// dpkgOk: om dpkg -i lyckas (en cache som passar avbilden). harFfmpeg: om ffmpeg finns efteråt.
function kor({ debs = [], dpkgOk = true, aptOk = true } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ffmpeg-ci-'));
  const bin = path.join(tmp, 'bin'), kat = path.join(tmp, 'kat'), logg = path.join(tmp, 'logg');
  const installerad = path.join(tmp, 'installerad');
  fs.mkdirSync(bin); fs.mkdirSync(kat);
  for (const d of debs) fs.writeFileSync(path.join(kat, d), 'x');
  const stub = (namn, kropp) => fs.writeFileSync(path.join(bin, namn), `#!/bin/sh\n${kropp}\n`, { mode: 0o755 });
  stub('sudo', 'exec "$@"');
  stub('dpkg-deb', 'exit 0');
  stub('sleep', 'exit 0');
  stub('chown', 'exit 0');
  stub('dpkg', `echo "dpkg $*" >> "${logg}"; case "$1" in -i) ${dpkgOk ? `touch "${installerad}"; exit 0` : 'exit 1'};; esac; exit 0`);
  // apt-get install lägger ett paket i Dir::Cache::Archives, som den riktiga apt gör.
  stub('apt-get', `echo "apt-get $*" >> "${logg}"
    ${aptOk ? '' : 'exit 100'}
    case "$*" in *install*) d=$(echo "$*" | sed -n 's/.*Dir::Cache::Archives=\\([^ ]*\\).*/\\1/p'); touch "$d/libavcodec_1.deb" "${installerad}";; esac
    exit 0`);
  for (const p of ['ffmpeg', 'ffprobe']) stub(p, `[ -e "${installerad}" ] || exit 127; echo "${p} version 6"`);
  const env = { ...process.env, PATH: `${bin}:/usr/bin:/bin`, VYRA_FFMPEG_KAT: kat, VYRA_APT_CONF: path.join(tmp, 'apt.conf') };
  const r = spawnSync('bash', [SKRIPT], { encoding: 'utf8', env });
  const anrop = fs.existsSync(logg) ? fs.readFileSync(logg, 'utf8') : '';
  const kvar = fs.readdirSync(kat);
  fs.rmSync(tmp, { recursive: true, force: true });
  return { r, anrop, kvar };
}

test('en cacheträff installeras med dpkg -i och rör aldrig apt eller nätet', () => {
  const { r, anrop } = kor({ debs: ['ffmpeg_6.1.1_amd64.deb', 'libavcodec60_6.1.1_amd64.deb'] });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.doesNotMatch(anrop, /apt-get/, `en cacheträff gick till apt (och därmed till spegeln):\n${anrop}`);
  assert.match(anrop, /dpkg -i .*ffmpeg_6\.1\.1_amd64\.deb/, `de cachade filerna installerades inte med dpkg -i:\n${anrop}`);
  assert.match(r.stdout, /ffmpeg ur cachen/);
});

test('tom cache: apt hämtar till cachekatalogen och behåller paketen', () => {
  const { r, anrop, kvar } = kor();
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(anrop, /apt-get install .*-o Dir::Cache::Archives=\S+ .*-o APT::Keep-Downloaded-Packages=true ffmpeg/,
    `apt lade inte paketen i cachen:\n${anrop}`);
  assert.ok(kvar.some(f => f.endsWith('.deb')), 'inget paket finns kvar att spara i cachen');
  assert.ok(!kvar.includes('partial'), 'partial/ ska inte sparas i cachen');
});

test('en cache som inte passar avbilden ger en ny hämtning, inte ett rött bygge', () => {
  const { r, anrop } = kor({ debs: ['ffmpeg_6.0_amd64.deb'], dpkgOk: false });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /cachen passade inte avbilden/);
  assert.match(anrop, /apt-get install/);
});

test('spegeln svarar aldrig: tre försök och sedan rött med skäl', () => {
  const { r, anrop } = kor({ aptOk: false });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /ffmpeg gick inte att installera på tre försök/);
  assert.equal((anrop.match(/apt-get update/g) || []).length, 3);
});

test('skriptet: tak per försök, 30 s-gräns mot en stannad spegel, inga CRLF', () => {
  const sh = fs.readFileSync(SKRIPT, 'utf8');
  assert.match(sh, /timeout -k 10 \d+ apt-get update/);
  assert.match(sh, /timeout -k 10 \d+ apt-get install/);
  assert.match(sh, /Acquire::http::Timeout "30"/);
  assert.doesNotMatch(sh, /\r/, 'CRLF i ett bash-skript bryter det på löparen');
});

test('ci.yml: båda jobben läser och sparar ffmpeg-cachen med avbildens nyckel', () => {
  const y = fs.readFileSync(path.join(ROT, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.equal((y.match(/run: bash scripts\/ffmpeg-ci\.sh/g) || []).length, 2, 'test-client och test-client-webblasare ska båda använda skriptet');
  assert.doesNotMatch(y, /apt-get install -y -qq --no-install-recommends ffmpeg/, 'ci.yml hämtar fortfarande ffmpeg direkt från spegeln');
  assert.equal((y.match(/nyckel=ffmpeg-\$ImageOS-\$ImageVersion/g) || []).length, 2, 'nyckeln ska bära löparens avbild');
  assert.equal((y.match(/actions\/cache\/restore@v4\s+with:\s+path: ~\/\.cache\/vyra-ffmpeg/g) || []).length, 2);
  assert.equal((y.match(/actions\/cache\/save@v4\s+with:\s+path: ~\/\.cache\/vyra-ffmpeg/g) || []).length, 2);
});
