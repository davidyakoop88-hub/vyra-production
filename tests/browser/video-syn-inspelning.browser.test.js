'use strict';
// Videosynens inspelningsläge (scripts/video-syn.js --spela-in) mot riktiga VYRA-sidor.
//
// Två fel som en oberoende granskning hittade och som inget prov vaktade:
//   1. `--sekunder 6` gav 3,6–4,4 s när overlayen spelades in: klippningen räknade med tiden det
//      tar att stänga webbläsaren, som inte finns i videon, och klippte bort början.
//   2. En genomskinlig overlay spelades in som helvit — inspelningen har ingen alfa — och en agent
//      kunde ta det för att overlayen har vit bakgrund.
// Och det som rättningen av (2) inte får göra: lägga rutmönster bakom en sida med egen bakgrund.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const { hoppaOver } = require('../helpers/webblasare.js');

const ROT = path.resolve(__dirname, '..', '..');
const SKRIPT = path.join(ROT, 'scripts', 'video-syn.js');
const vs = require(SKRIPT);
const harFfmpeg = vs.harProgram('ffmpeg') && vs.harProgram('ffprobe');
const skip = hoppaOver();

// ffmpeg avgörs inne i provet, inte i skip: riggens regel är att skip kommer från hoppaOver()
// (tests/browser-rigg.test.js). Lokalt utan ffmpeg hoppas provet över med skäl; i CI faller det.
function kravFfmpeg(t) {
  if (harFfmpeg) return true;
  if (process.env.CI) assert.fail('ffmpeg/ffprobe saknas — i CI installeras de i steget "Video · ffmpeg" i ci.yml');
  t.skip('ffmpeg saknas på PATH (hoppar, faller inte)');
  return false;
}

const UT = fs.mkdtempSync(path.join(os.tmpdir(), 'video-syn-insp-'));
test.after(() => fs.rmSync(UT, { recursive: true, force: true }));

function spelaIn(sida, sekunder, namn) {
  const ut = path.join(UT, namn);
  const r = spawnSync(process.execPath, [SKRIPT, '--spela-in', sida, '--sekunder', String(sekunder), '--rutor', '2', '--nyckel', '0', '--ut', ut, '--json'],
    { cwd: ROT, encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(r.status, 0, `inspelningen föll:\n${r.stderr}`);
  return JSON.parse(r.stdout);
}

function mittpixel(png) {
  return [...spawnSync('ffmpeg', ['-loglevel', 'error', '-i', png, '-vf', 'crop=1:1:iw/2:ih/2', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout];
}

test('overlayen spelas in så länge som begärts och visas genomskinlig, inte vit', { skip, timeout: 180000 }, (t) => {
  if (!kravFfmpeg(t)) return;
  const r = spelaIn('studio.html?overlay=1', 4, 'overlay');
  assert.ok(Math.abs(r.metadata.langdSek - 4) < 0.5, `klippet är ${r.metadata.langdSek} s, begärt 4`);
  assert.equal(r.inspelning.rutmonster, true, 'overlayen är genomskinlig — rutmönstret ska läggas in');
  const [R, G, B] = mittpixel(path.join(r.utKatalog, r.bilder.kontaktark));
  assert.ok(R < 200 && Math.abs(R - G) < 10 && Math.abs(G - B) < 10, `mittpixeln rgb(${R},${G},${B}) — väntat grått rutmönster, inte vitt`);
});

test('studion, som har egen bakgrund, får inget rutmönster', { skip, timeout: 180000 }, (t) => {
  if (!kravFfmpeg(t)) return;
  const r = spelaIn('studio.html', 2, 'studio');
  assert.ok(Math.abs(r.metadata.langdSek - 2) < 0.5, `klippet är ${r.metadata.langdSek} s, begärt 2`);
  assert.equal(r.inspelning.rutmonster, false, 'studion är inte genomskinlig — dess utseende ska inte ändras');
});
