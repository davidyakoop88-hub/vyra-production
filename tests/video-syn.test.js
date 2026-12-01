'use strict';
// Videosynen (scripts/video-syn.js) är det agenter använder för att "se" en video. Den är bara
// värd något om den säger sanningen åt båda hållen: den ska hitta fel som finns och tiga om fel
// som inte finns. En vakt som larmar på allt lär agenten att strunta i larmet.
//
// Provet tillverkar sina egna videor med ffmpeg — med KÄNDA fel inbakade — och kontrollerar att
// rapporten hittar just dem. Saknas ffmpeg hoppas provet över med skäl (det faller inte).
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const SKRIPT = path.resolve(__dirname, '..', 'scripts', 'video-syn.js');
const vs = require(SKRIPT);

const harFfmpeg = vs.harProgram('ffmpeg') && vs.harProgram('ffprobe');
const hoppa = harFfmpeg ? false : 'ffmpeg/ffprobe saknas på PATH (hoppar, faller inte)';

const KATALOG = fs.mkdtempSync(path.join(os.tmpdir(), 'video-syn-'));
test.after(() => fs.rmSync(KATALOG, { recursive: true, force: true }));

function gor(namn, args) {
  const ut = path.join(KATALOG, namn);
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args, ut], { encoding: 'utf8' });
  assert.equal(r.status, 0, `kunde inte tillverka ${namn}: ${r.stderr}`);
  return ut;
}

async function analys(fil, extra = {}) {
  return vs.analysera(fil, { rutor: 6, nyckel: 3, ut: path.join(KATALOG, path.basename(fil) + '-ut'), ...extra });
}

test('jämn rörelse ger inga larm', { skip: hoppa }, async () => {
  const fil = gor('jamn.mp4', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=3', '-pix_fmt', 'yuv420p']);
  const r = await analys(fil);
  assert.equal(r.metadata.bredd, 320);
  assert.equal(r.metadata.fpsSnitt, 30);
  assert.equal(r.analys.hackRutor, 0, 'jämn video ska inte ha hackrutor');
  assert.equal(r.detektorer.frysningar.length, 0);
  assert.equal(r.detektorer.frysningTillSlut, null);
  assert.equal(r.detektorer.svarta.length, 0);
  assert.equal(r.analys.effektivFps, 30);
  assert.ok(!r.analys.iakttagelser.some(t => /Hack|fryser|Svarta/.test(t)), r.analys.iakttagelser.join(' | '));
});

test('en animation som ritar i 10 fps i en 30 fps-video syns som hack', { skip: hoppa }, async () => {
  const fil = gor('hack.mp4', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=3', '-vf', 'fps=10,fps=30', '-pix_fmt', 'yuv420p']);
  const r = await analys(fil);
  assert.ok(r.analys.hackAndel > 0.5, `hackandel ${r.analys.hackAndel} — två av tre rutor är dubbletter`);
  assert.ok(r.analys.effektivFps >= 8 && r.analys.effektivFps <= 12, `effektiv fps ${r.analys.effektivFps}, väntat ~10`);
  assert.ok(r.analys.iakttagelser.some(t => /^Hack/.test(t)));
});

test('en frysning mitt i hittas med rätt tid', { skip: hoppa }, async () => {
  // 1 s rörelse, sedan står ruta 30 still i 1,5 s (45 rutor), sedan rörelse igen.
  const fil = gor('frys.mp4', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=3',
    '-vf', 'loop=loop=45:size=1:start=30,setpts=N/30/TB', '-pix_fmt', 'yuv420p']);
  const r = await analys(fil);
  assert.equal(r.detektorer.frysningar.length, 1, JSON.stringify(r.detektorer));
  const f = r.detektorer.frysningar[0];
  assert.ok(Math.abs(f.fran - 1.0) < 0.2 && Math.abs(f.till - 2.5) < 0.2, `frysning ${f.fran}–${f.till}, väntat ~1,0–2,5`);
  // Frysningen är en stillastående bild, inte hack: där finns ingen rörelse på båda sidor inom
  // tre rutor för merparten av rutorna.
  assert.ok(r.analys.hackRutor < 10, `${r.analys.hackRutor} hackrutor — en frysning ska inte räknas som hack`);
});

test('svarta partier och tyst ljud rapporteras', { skip: hoppa }, async () => {
  const fil = gor('svart.mp4', [
    '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=3',
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
    '-vf', "drawbox=c=black:t=fill:enable='between(t,1,2)'", '-shortest', '-pix_fmt', 'yuv420p', '-c:a', 'aac']);
  const r = await analys(fil);
  assert.equal(r.detektorer.svarta.length, 1, JSON.stringify(r.detektorer.svarta));
  assert.ok(Math.abs(r.detektorer.svarta[0].fran - 1) < 0.15);
  assert.ok(r.metadata.ljud, 'ljudspåret ska upptäckas');
  assert.equal(r.detektorer.ljudniva.tyst, true);
});

test('kontaktark och nyckelrutor skrivs, med en ruta per tidpunkt', { skip: hoppa }, async () => {
  const fil = gor('ark.mp4', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=2', '-pix_fmt', 'yuv420p']);
  const r = await analys(fil, { rutor: 5, nyckel: 2 });
  const ark = path.join(r.utKatalog, r.bilder.kontaktark);
  assert.ok(fs.existsSync(ark) && fs.statSync(ark).size > 1000, 'kontaktarket saknas eller är tomt');
  assert.equal(r.bilder.kontaktarkTider.length, 5);
  assert.equal(r.bilder.kontaktarkRutnat, '3x2');
  assert.ok(r.bilder.nyckelrutor.length >= 1 && r.bilder.nyckelrutor.length <= 2);
  for (const n of r.bilder.nyckelrutor) assert.ok(fs.existsSync(path.join(r.utKatalog, n.fil)), `${n.fil} saknas`);
  // Ingen tidpunkt ligger efter sista rutan — annars blir kontaktarket håligt.
  const sista = r.bilder.kontaktarkTider[r.bilder.kontaktarkTider.length - 1];
  assert.ok(sista <= r.metadata.langdSek, `sista tiden ${sista} efter videons slut ${r.metadata.langdSek}`);
});

test('genomskinlig webm känns igen som alfa och ritas på rutmönster, inte svart', { skip: hoppa }, async () => {
  // Helt genomskinlig röd yta — exakt det en tom OBS-overlay är. Utan libvpx-avkodaren kastas
  // alfa och rutan blir massivt röd; med den ska bakgrundens rutmönster synas igenom.
  const fil = gor('alfa.webm', ['-f', 'lavfi', '-i', 'color=c=red@0.0:s=160x90:r=10:d=1,format=yuva420p',
    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0']);
  const meta = vs.lasMetadata(fil);
  assert.equal(meta.alfa, true, `alfa missades (pix_fmt ${meta.pixelformat})`);
  assert.equal(meta.avkodare, 'libvpx-vp9');
  const r = await analys(fil, { rutor: 1, nyckel: 0 });
  const png = path.join(r.utKatalog, r.bilder.kontaktark);
  // Läs mittpixeln: rutmönstret är grått (R=G=B), en kastad alfa ger rött (R>>G).
  const px = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', png, '-vf', 'crop=1:1:iw/2:ih/2', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout;
  assert.equal(px.length, 3);
  assert.ok(Math.abs(px[0] - px[1]) < 20, `mittpixeln är rgb(${px[0]},${px[1]},${px[2]}) — alfa kastades, genomskinligt blev rött`);
});

test('flaggor tolkas och okända flaggor stoppas', () => {
  const v = vs.lasFlaggor(['klipp.mp4', '--rutor', '9', '--nyckel', '2', '--ut', 'x']);
  assert.equal(v.fil, 'klipp.mp4');
  assert.equal(v.rutor, 9);
  assert.equal(v.nyckel, 2);
  assert.equal(v.ut, 'x');
  const s = vs.lasFlaggor(['--spela-in', 'studio.html?overlay=1', '--sekunder', '4']);
  assert.equal(s.spelaIn, 'studio.html?overlay=1');
  assert.equal(s.sekunder, 4);
  assert.throws(() => vs.lasFlaggor(['--finns-inte']), /Okänd flagga/);
});
