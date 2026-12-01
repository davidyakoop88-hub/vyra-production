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
// Lokalt hoppas proven över med skäl om ffmpeg saknas. I CI är en saknad ffmpeg ett FEL: förr
// hoppade alla prov tyst över där, och sviten var grön utan att ha kört ett enda videoprov.
const hoppa = harFfmpeg || process.env.CI ? false : 'ffmpeg/ffprobe saknas på PATH (hoppar, faller inte)';

test('ffmpeg och ffprobe finns där proven ska köras', { skip: hoppa }, () => {
  assert.ok(harFfmpeg, 'ffmpeg/ffprobe saknas — i CI installeras de i steget "Video · ffmpeg" i ci.yml');
});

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
  assert.equal(r.analys.hackRutor, 0, `${r.analys.hackRutor} hackrutor — en frysning ska inte räknas som hack`);
  // Rörelse finns bara på ena sidan av en frysnings kanter. Kräver regeln rörelse på BÅDA sidor
  // blir det noll; en regel som nöjer sig med ena sidan räknar kantrutorna som hack.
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

// Läs en pixel ur en PNG som rgb.
function pixel(png, x = 'iw/2', y = 'ih/2') {
  const px = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', png, '-vf', `crop=1:1:${x}:${y}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout;
  return [...px];
}

test('halvgenomskinliga pixlar blandas med rutmönstret, de ritas inte täckande', { skip: hoppa }, async () => {
  // Glöd, skuggor och intoningar i en overlay är halvgenomskinliga. 50 % rött ska bli en
  // blandning av rött och grått — inte massivt rött (det var felet) och inte bara grått.
  const fil = gor('halv.webm', ['-f', 'lavfi', '-i', "color=c=red:s=160x90:r=10:d=1,format=yuva420p,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='128'",
    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0']);
  const r = await analys(fil, { rutor: 1, nyckel: 0 });
  const [R, G, B] = pixel(path.join(r.utKatalog, r.bilder.kontaktark));
  assert.ok(R > 150 && R < 235, `R=${R}: väntat en blandning, inte ${R >= 235 ? 'täckande rött' : 'bara grått'}`);
  assert.ok(G > 35 && G < 110 && Math.abs(G - B) < 12, `rgb(${R},${G},${B}): grått ska lysa igenom`);
});

test('genomskinlig overlay-export med svart under alfa 0 larmar inte som svart, och rörelse syns', { skip: hoppa }, async () => {
  // Så ser en vanlig overlay-export ut: RGB är svart där alfa är 0, och en liten widget rör sig.
  // Analysen måste se det betraktaren ser (widgeten på genomskinligt), inte den svarta RGB:n.
  const ruta = "between(X,T*100,T*100+40)*between(Y,80,100)";
  const fil = gor('ovl.webm', ['-f', 'lavfi', '-i',
    `color=c=black:s=320x180:r=30:d=2,format=yuva420p,geq=lum='if(${ruta},235,16)':cb=128:cr=128:a='if(${ruta},255,0)'`,
    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0']);
  const r = await analys(fil, { rutor: 2, nyckel: 1 });
  assert.equal(r.metadata.alfa, true);
  assert.deepEqual(r.detektorer.svarta, [], `svarta partier rapporterade: ${JSON.stringify(r.detektorer.svarta)}`);
  assert.ok(r.analys.rorligaRutor > 30, `bara ${r.analys.rorligaRutor} rörliga rutor — widgeten rör sig hela tiden`);
  assert.equal(r.detektorer.frysningTillSlut, null);
});

test('en intoning som bara ändrar alfa räknas som rörelse', { skip: hoppa }, async () => {
  const fil = gor('fade.webm', ['-f', 'lavfi', '-i', "color=c=red:s=160x90:r=10:d=2,format=yuva420p,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='min(255,T*128)'",
    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0']);
  const r = await analys(fil, { rutor: 2, nyckel: 1 });
  assert.ok(r.analys.rorligaRutor > 5, `${r.analys.rorligaRutor} rörliga rutor — intoningen syns inte i analysen`);
  assert.ok(!r.analys.iakttagelser.some(t => /nästan inget rör sig/.test(t)), r.analys.iakttagelser.join(' | '));
});

test('en frysning som varar till slutet rapporteras med sin starttid', { skip: hoppa }, async () => {
  const fil = gor('frysslut.mp4', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=1',
    '-vf', 'tpad=stop_mode=clone:stop_duration=1.5', '-pix_fmt', 'yuv420p']);
  const r = await analys(fil);
  assert.ok(r.detektorer.frysningTillSlut != null, JSON.stringify(r.detektorer));
  assert.ok(Math.abs(r.detektorer.frysningTillSlut - 1.0) < 0.2, `frysningen börjar ${r.detektorer.frysningTillSlut}, väntat ~1,0`);
});

test('tappade rutor syns som glapp i tidsstegen', { skip: hoppa }, async () => {
  // Rutorna 30–35 tas bort UTAN att tidsstämplarna räknas om — som när en inspelare tappar rutor.
  const fil = gor('tapp.mkv', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=3',
    '-vf', "select='not(between(n,30,35))'", '-fps_mode', 'passthrough', '-c:v', 'ffv1']);
  const r = await analys(fil);
  assert.ok(r.analys.tappadeGlapp >= 1, `tappadeGlapp=${r.analys.tappadeGlapp}`);
  const jamn = await analys(gor('otappad.mkv', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=3', '-c:v', 'ffv1']));
  assert.equal(jamn.analys.tappadeGlapp, 0);
});

test('ett hårt klipp mellan två scener hittas på rätt tid', { skip: hoppa }, async () => {
  const fil = gor('klipp.mp4', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=1', '-f', 'lavfi', '-i', 'color=c=red:s=320x180:r=30:d=1',
    '-filter_complex', '[0:v][1:v]concat=n=2:v=1[v]', '-map', '[v]', '-pix_fmt', 'yuv420p']);
  const r = await analys(fil);
  assert.ok(r.analys.klippVidSek.some(t => Math.abs(t - 1.0) < 0.1), `klipp vid ${JSON.stringify(r.analys.klippVidSek)}, väntat ~1,0`);
});

test('nyckelrutorna ligger minst 0,4 s isär', { skip: hoppa }, async () => {
  const fil = gor('nyckel.mp4', ['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=3', '-pix_fmt', 'yuv420p']);
  const r = await analys(fil, { nyckel: 5 });
  const t = r.bilder.nyckelrutor.map(n => n.sek);
  assert.ok(t.length >= 2);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] - t[i - 1] >= 0.4 - 1e-9, `nyckelrutor ${t[i - 1]} och ${t[i]} ligger för tätt`);
});

test('ogiltiga talflaggor stoppas med ett begripligt fel', () => {
  for (const argv of [['x.mp4', '--rutor', 'abc'], ['x.mp4', '--rutor'], ['x.mp4', '--sekunder', '-2'], ['x.mp4', '--nyckel', '1.5']]) {
    assert.throws(() => vs.lasFlaggor(argv), /--(rutor|sekunder|nyckel)/, `godtogs: ${argv.join(' ')}`);
  }
  assert.equal(vs.lasFlaggor(['x.mp4', '--nyckel', '0']).nyckel, 0);
});

test('den lokala servern lämnar aldrig repotroten', () => {
  const ROT = path.resolve(__dirname, '..');
  assert.equal(vs.sakerSokvag('/studio.html?overlay=1'), path.join(ROT, 'studio.html'));
  // En syskonkatalog med samma prefix som repot ("…/vyra-production-hemligt") ska inte nås.
  assert.equal(vs.sakerSokvag('/%2e%2e/' + path.basename(ROT) + '-hemligt/x'), null);
  assert.equal(vs.sakerSokvag('/../../etc/passwd'), null);
  assert.equal(vs.sakerSokvag('/%E0%A4%A'), null, 'en trasig %-kodning ska ge null, inte kasta');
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
