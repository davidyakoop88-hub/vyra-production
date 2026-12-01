#!/usr/bin/env node
'use strict';
// VIDEOSYN — gör en video läsbar för en agent.
//
// En agent kan läsa bilder men inte spela upp video. Det här skriptet översätter en video till det
// agenten faktiskt kan granska:
//   1. ett KONTAKTARK (kontaktark.png) — ett rutnät av bildrutor med tidsstämpel, hela förloppet
//      på en bild,
//   2. NYCKELRUTOR (rutor/*.png) — de ögonblick där bilden ändras mest, plus jämnt utspridda
//      rutor, i full storlek,
//   3. en RAPPORT (rapport.json + rapport.md) — det en bild aldrig kan visa: rörelse över tid,
//      frysningar, svarta partier, dubblerade rutor (hack), bildfrekvens och ljud.
//
// Vad rutorna INTE visar är flytet. Om en animation hackar syns det inte på stillbilder — det syns
// i rapportens siffror (dubblettandel, frysningar, rörelsekurvan). Läs båda.
//
// Två lägen:
//   node scripts/video-syn.js <video>                       analysera en befintlig fil
//   node scripts/video-syn.js --spela-in <url|html> [--sekunder 6] [--bredd 1280 --hojd 720]
//                                                           spela in en sida i Chromium först
//
// Övriga flaggor:
//   --ut <katalog>     vart resultatet skrivs (standard: video-syn-ut/<namn>)
//   --rutor <n>        antal jämnt utspridda rutor i kontaktarket (standard 12, max 48)
//   --nyckel <n>       antal "mest förändring"-rutor som sparas i full storlek (standard 6)
//   --vanta-ms <ms>    vänta så här länge efter sidladdning innan inspelningen räknas (standard 800)
//   --json             skriv bara rapporten som JSON på stdout
//
// Kräver ffmpeg och ffprobe på PATH. Inspelningsläget kräver dessutom playwright-core och en
// Chromium (samma uppslag som browserproven: VYRA_CHROMIUM eller en installerad kanal).
const fs = require('fs'), path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROT = path.resolve(__dirname, '..');

// ── små hjälpare ─────────────────────────────────────────────────────────────

function harProgram(namn) {
  const r = spawnSync(namn, ['-version'], { encoding: 'utf8' });
  return !r.error && r.status === 0;
}

function ffprobe(fil) {
  const ut = execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', fil],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  return JSON.parse(ut);
}

// ffmpeg skriver detektorernas utfall på stderr; vi kör och samlar det.
function ffmpegStderr(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.error) throw r.error;
  return r.stderr || '';
}

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`ffmpeg föll: ${args.join(' ')}\n${r.stderr}`);
  return r;
}

function brak(s) {
  const [t, n] = String(s || '0/1').split('/').map(Number);
  return n ? t / n : t;
}

const avrunda = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

function tidstext(sek) {
  const m = Math.floor(sek / 60), s = sek - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

// ── 1. metadata ──────────────────────────────────────────────────────────────

function alfaSidodata(v) {
  const t = v.tags || {};
  return /^(vp8|vp9)$/.test(v.codec_name || '') && String(t.alpha_mode || t.ALPHA_MODE || '') === '1';
}

function lasMetadata(fil) {
  const p = ffprobe(fil);
  const v = (p.streams || []).find(s => s.codec_type === 'video');
  const a = (p.streams || []).find(s => s.codec_type === 'audio');
  if (!v) throw new Error(`${fil} har ingen videoström`);
  const langd = Number(p.format && p.format.duration) || Number(v.duration) || 0;
  return {
    fil: path.resolve(fil),
    langdSek: avrunda(langd),
    bredd: v.width, hojd: v.height,
    codec: v.codec_name,
    // avg_frame_rate är det som faktiskt levererades; r_frame_rate är behållarens påstående.
    fpsUppgiven: avrunda(brak(v.r_frame_rate), 2),
    fpsSnitt: avrunda(brak(v.avg_frame_rate), 2),
    rutorTotalt: Number(v.nb_frames) || null,
    alfa: /yuva|rgba|argb|bgra|abgr|gbrap|ya8|ya16/.test(v.pix_fmt || '') || alfaSidodata(v),
    // VP8/VP9 i webm lagrar alfa som sidodata som ffmpegs inbyggda avkodare kastar. libvpx läser den.
    avkodare: alfaSidodata(v) ? (v.codec_name === 'vp8' ? 'libvpx' : 'libvpx-vp9') : null,
    pixelformat: v.pix_fmt,
    ljud: a ? { codec: a.codec_name, kanaler: a.channels, samplingHz: Number(a.sample_rate) } : null,
  };
}

// ── 2. rörelsekurva ──────────────────────────────────────────────────────────
// Varje ruta skalas ner till 64x36 gråskala och jämförs med föregående. Medelavvikelsen per pixel
// (0–255) är ett grovt men ärligt mått på "hur mycket hände här". Ingen extra modul behövs.

const LITEN_B = 160, LITEN_H = 90;
// En pixel räknas som ändrad när den skiljer mer än så här (0–255). Över kodningsbrus, under
// en verklig förändring.
const ANDRAD_NIVA = 12;

// Har videon alfa analyseras den som betraktaren ser den: avkodad med libvpx (annars kastas alfa)
// och lagd på grått. Utan det blir en vanlig overlay-export — svart RGB under alfa 0 — ett enda
// långt "svart parti", och en intoning som bara ändrar alfa syns inte som rörelse alls.
function infil(fil, meta) {
  return meta && meta.avkodare ? ['-c:v', meta.avkodare, '-i', fil] : ['-i', fil];
}
function alfaPaGratt(meta) {
  return meta && meta.alfa
    ? 'format=rgba,split[aa][ab];[aa]drawbox=c=0x808080@1:t=fill,format=rgb24[ag];[ag][ab]overlay=format=rgb,'
    : '';
}
// Bygger en filtergraf för ett analyssteg. Med alfa behövs -filter_complex (två grenar).
function analysFilter(meta, kedja) {
  const pre = alfaPaGratt(meta);
  return pre ? ['-filter_complex', `[0:v]${pre}${kedja}`] : ['-vf', kedja];
}

function rorelsekurva(fil, meta) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...infil(fil, meta),
    ...analysFilter(meta, `scale=${LITEN_B}:${LITEN_H}:flags=area,format=gray`), '-f', 'rawvideo', '-vsync', 'passthrough', '-'],
  { maxBuffer: 1024 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`ffmpeg föll vid rörelseanalys: ${r.stderr}`);
  const buf = r.stdout, storlek = LITEN_B * LITEN_H, antal = Math.floor(buf.length / storlek);
  // Två mått per ruta. Medelavvikelsen säger hur MYCKET som hände; andelen ändrade pixlar säger
  // ATT något hände. Bara medelvärdet räckte inte: en liten widget som rör sig över en stor
  // genomskinlig overlay — en vanlig VYRA-alert — gav 0,3 i medel och räknades som stilla.
  const diff = [0], andel = [0];
  for (let i = 1; i < antal; i++) {
    let s = 0, n = 0;
    const a = (i - 1) * storlek, b = i * storlek;
    for (let k = 0; k < storlek; k++) {
      const d = Math.abs(buf[b + k] - buf[a + k]);
      s += d;
      if (d > ANDRAD_NIVA) n++;
    }
    diff.push(s / storlek);
    andel.push(n / storlek);
  }
  diff.andel = andel;
  return diff;
}

// Rutorna läses i ordning; deras tider fås ur pts via showinfo i stället för att antas jämna,
// eftersom en inspelning med varierande bildfrekvens annars ger fel tidsstämplar.
function rutTider(fil, meta) {
  const err = ffmpegStderr([...infil(fil, meta), '-vf', 'showinfo', '-vsync', 'passthrough', '-f', 'null', '-']);
  const tider = [];
  for (const m of err.matchAll(/pts_time:\s*([0-9.eE+-]+)/g)) tider.push(Number(m[1]));
  return tider;
}

// ── 3. detektorer ────────────────────────────────────────────────────────────

function detektorer(fil, harLjud, meta) {
  const kedja = 'freezedetect=n=0.003:d=0.5,blackdetect=d=0.3:pix_th=0.10';
  const err = ffmpegStderr([...infil(fil, meta), ...(meta && meta.alfa ? analysFilter(meta, kedja) : ['-vf', kedja, '-map', '0:v:0']),
    '-f', 'null', '-']);
  const frysningar = [];
  let start = null;
  for (const rad of err.split('\n')) {
    let m;
    if ((m = /freeze_start:\s*([0-9.]+)/.exec(rad))) start = Number(m[1]);
    else if ((m = /freeze_end:\s*([0-9.]+)/.exec(rad)) && start != null) {
      frysningar.push({ fran: avrunda(start), till: avrunda(Number(m[1])) });
      start = null;
    }
  }
  const frysningTillSlut = start != null ? avrunda(start) : null;
  const svarta = [...err.matchAll(/black_start:([0-9.]+)\s+black_end:([0-9.]+)/g)]
    .map(m => ({ fran: avrunda(Number(m[1])), till: avrunda(Number(m[2])) }));

  let ljudniva = null;
  if (harLjud) {
    const a = ffmpegStderr(['-i', fil, '-map', '0:a:0', '-af', 'volumedetect', '-f', 'null', '-']);
    const medel = /mean_volume:\s*(-?[0-9.]+|-inf) dB/.exec(a), topp = /max_volume:\s*(-?[0-9.]+|-inf) dB/.exec(a);
    ljudniva = {
      medelDb: medel ? Number(medel[1]) : null,
      toppDb: topp ? Number(topp[1]) : null,
    };
    ljudniva.tyst = ljudniva.toppDb == null || !Number.isFinite(ljudniva.toppDb) || ljudniva.toppDb < -50;
  }
  return { frysningar, frysningTillSlut, svarta, ljudniva };
}

// ── 4. tolkning ──────────────────────────────────────────────────────────────

const STILLA = 0.05;    // medelavvikelse under detta = bilden står still (per 0–255)
const KLIPP = 25;       // över detta = scenbyte/hårt klipp

function tolka(meta, diff, tider, det) {
  const n = diff.length;
  const inreDiff = diff.slice(1);
  const andel = diff.andel || diff.map(() => 0);
  // Stilla: nästan ingen medelavvikelse OCH ingen pixel som ändrats på riktigt.
  const arStilla = i => diff[i] < STILLA && andel[i] === 0;
  // Rörlig: tydlig medelavvikelse, ELLER minst ~0,05 % av pixlarna ändrade (en liten widget).
  const arRorlig = i => diff[i] >= 0.5 || andel[i] >= 0.0005;
  let stilla = 0;
  for (let i = 1; i < n; i++) if (arStilla(i)) stilla++;
  const klipp = [];
  for (let i = 1; i < n; i++) if (diff[i] >= KLIPP) klipp.push(avrunda(tider[i] ?? i / (meta.fpsSnitt || 30)));

  // Dubbletter MITT I RÖRELSE är det som syns som hack: bilden rör sig, står still en eller ett
  // par rutor, rör sig igen. En stillbild som står still är inte hack — därför krävs rörelse
  // inom tre rutor på BÅDA sidor. En animation som ritar i 10 fps i en 30 fps-video ger mönstret
  // rörelse, dubblett, dubblett, rörelse … och fångas här.
  const ROR = 0.5, FONSTER = 3;
  const ror = arRorlig;
  let hackRutor = 0;
  for (let i = 1; i < n; i++) {
    if (!arStilla(i)) continue;
    let fore = false, efter = false;
    for (let k = 1; k <= FONSTER; k++) {
      if (i - k >= 1 && ror(i - k)) fore = true;
      if (i + k < n && ror(i + k)) efter = true;
    }
    if (fore && efter) hackRutor++;
  }
  let rorligaRutor = 0;
  for (let i = 1; i < n; i++) if (arRorlig(i)) rorligaRutor++;
  // Hur många NYA bilder per sekund betraktaren faktiskt ser medan något rör sig.
  const effektivFps = rorligaRutor + hackRutor > 0 && meta.fpsSnitt
    ? avrunda(meta.fpsSnitt * rorligaRutor / (rorligaRutor + hackRutor), 1) : null;

  // Tidsavstånd mellan rutor — avslöjar tappade rutor även när behållaren påstår jämn fps.
  const steg = [];
  for (let i = 1; i < tider.length; i++) steg.push(tider[i] - tider[i - 1]);
  const sorterade = [...steg].sort((a, b) => a - b);
  const median = sorterade.length ? sorterade[Math.floor(sorterade.length / 2)] : 0;
  const langaSteg = median ? steg.filter(s => s > median * 1.8).length : 0;

  // Rörelse per tiondel av videon — en grov kurva agenten kan läsa som text.
  const fack = 10, kurva = [];
  for (let f = 0; f < fack; f++) {
    const a = Math.floor((f * n) / fack), b = Math.max(a + 1, Math.floor(((f + 1) * n) / fack));
    const del = diff.slice(Math.max(a, 1), b);
    kurva.push(avrunda(del.length ? del.reduce((x, y) => x + y, 0) / del.length : 0, 2));
  }

  const iakttagelser = [];
  if (n <= 1) iakttagelser.push('Videon har en enda ruta — det är en stillbild.');
  if (stilla / Math.max(1, n - 1) > 0.9) iakttagelser.push('Över 90 % av rutorna är identiska med föregående — nästan inget rör sig.');
  if (det.frysningar.length || det.frysningTillSlut != null) {
    iakttagelser.push(`Bilden fryser ${det.frysningar.length + (det.frysningTillSlut != null ? 1 : 0)} gång(er) i minst 0,5 s` +
      (det.frysningTillSlut != null ? ` (sista frysningen från ${det.frysningTillSlut} s varar till slutet)` : '') + '.');
  }
  if (det.svarta.length) iakttagelser.push(`Svarta partier: ${det.svarta.map(s => `${s.fran}–${s.till} s`).join(', ')}.`);
  if (rorligaRutor > 10 && hackRutor / (rorligaRutor + hackRutor) > 0.05) {
    iakttagelser.push(`Hack: ${hackRutor} dubblettrutor mitt i rörelse mot ${rorligaRutor} nya (${Math.round(100 * avrunda(hackRutor / (rorligaRutor + hackRutor), 3))} %). ` +
      `Under rörelse visas bara ~${effektivFps} nya bilder/s av ${meta.fpsSnitt}.`);
  }
  if (langaSteg > 0) iakttagelser.push(`${langaSteg} glapp mellan rutor är minst 1,8× det normala — rutor har tappats.`);
  if (meta.fpsSnitt && meta.fpsSnitt < 24) iakttagelser.push(`Låg bildfrekvens: ${meta.fpsSnitt} fps i snitt.`);
  if (klipp.length) iakttagelser.push(`Hårda klipp/scenbyten vid: ${klipp.slice(0, 12).join(', ')} s${klipp.length > 12 ? ' …' : ''}.`);
  if (det.ljudniva && det.ljudniva.tyst) iakttagelser.push('Ljudspåret finns men är tyst.');
  if (!meta.ljud) iakttagelser.push('Inget ljudspår.');
  if (!iakttagelser.length || (iakttagelser.length === 1 && !meta.ljud)) iakttagelser.push('Inga frysningar, svarta partier eller hack hittades.');

  return {
    rutorAnalyserade: n,
    stillaRutor: stilla,
    rorligaRutor,
    hackRutor,
    hackAndel: rorligaRutor + hackRutor ? avrunda(hackRutor / (rorligaRutor + hackRutor), 3) : 0,
    effektivFps,
    rutstegMedianMs: avrunda(median * 1000, 1),
    tappadeGlapp: langaSteg,
    klippVidSek: klipp,
    rorelsePerTiondel: kurva,
    iakttagelser,
  };
}

// ── 5. bilder ────────────────────────────────────────────────────────────────

function hittaTypsnitt() {
  const kandidater = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/Library/Fonts/Arial.ttf',
    'C:\\Windows\\Fonts\\arialbd.ttf',
  ];
  return kandidater.find(k => { try { return fs.existsSync(k) } catch (_) { return false } }) || null;
}

function etikettFilter(text) {
  const typsnitt = hittaTypsnitt();
  if (!typsnitt) return '';
  const esc = s => s.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
  return `,drawtext=fontfile='${esc(typsnitt)}':text='${esc(text)}':x=8:y=8:fontsize=h/14:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=6`;
}

// En ruta vid en given tid, i given bredd. Bakgrunden blir ett rutmönster om videon har alfa, så
// att genomskinliga partier syns som genomskinliga och inte som svart.
function sparaRuta(fil, sek, ut, bredd, etikett, alfa, avkodare) {
  const skala = `scale=${bredd}:-2`;
  const in_ = avkodare ? ['-c:v', avkodare, '-i', fil] : ['-i', fil];
  const text = etikett ? etikettFilter(etikett) : '';
  if (alfa) {
    const ruta = "if(mod(floor(X/16)+floor(Y/16),2),154,106)";
    ffmpeg(['-ss', String(sek), ...in_, '-frames:v', '1', '-filter_complex',
      `[0:v]${skala},format=rgba,split[v1][v2];` +
      `[v1]format=rgb24,geq=r='${ruta}':g='${ruta}':b='${ruta}'[bg];` +
      // format=rgb, inte auto: med auto på en rgb24-bakgrund blir varje pixel med alfa > 0 helt
      // täckande (ffmpeg 6.1), så glöd och skuggor ser massiva ut. rgb blandar som en kompositör.
      `[bg][v2]overlay=format=rgb,format=rgb24${text}`, ut]);
  } else {
    ffmpeg(['-ss', String(sek), ...in_, '-frames:v', '1', '-vf', `${skala}${text}`, ut]);
  }
  // En sökning nära slutet kan ge noll rutor utan fel. Ta då sista rutan i stället, annars får
  // kontaktarket ett hål och tidsstämplarna efter hålet hamnar på fel plats.
  if (!fs.existsSync(ut) && sek > 0) sparaRuta(fil, Math.max(0, sek - 0.25), ut, bredd, etikett, alfa, avkodare);
}

function bygg(fil, utKatalog, meta, diff, tider, val) {
  const rutKatalog = path.join(utKatalog, 'rutor');
  fs.mkdirSync(rutKatalog, { recursive: true });
  for (const f of fs.readdirSync(rutKatalog)) fs.rmSync(path.join(rutKatalog, f));
  // Den sista rutans faktiska tid går före behållarens längd: webm från en inspelning uppger
  // ofta en längd som ligger efter sista rutan, och en sökning dit ger ingen bild alls.
  const langd = tider.length ? tider[tider.length - 1] : (meta.langdSek || 0);
  const tidFor = i => (tider[i] != null ? tider[i] : (i / (meta.fpsSnitt || 30)));

  // Jämnt utspridda rutor för kontaktarket. Sista rutan tas strax före slutet, inte på det,
  // eftersom en sökning exakt till slutet ofta ger ingen ruta alls.
  const antal = Math.min(48, Math.max(1, val.rutor));
  const jamna = [];
  for (let i = 0; i < antal; i++) {
    const t = antal === 1 ? 0 : (i * Math.max(0, langd - 0.05)) / (antal - 1);
    jamna.push(avrunda(Math.max(0, t), 3));
  }

  // Nyckelrutor: där förändringen är störst, minst 0,4 s isär så att de inte alla hamnar i
  // samma explosion.
  const andel = diff.andel || diff.map(() => 0);
  const ordnade = diff.map((d, i) => ({ d, a: andel[i], t: tidFor(i) })).slice(1).sort((a, b) => b.d - a.d || b.a - a.a);
  const nyckel = [];
  for (const k of ordnade) {
    if (nyckel.length >= val.nyckel) break;
    if (k.d < 0.5 && k.a < 0.0005) break;
    if (nyckel.every(n => Math.abs(n.t - k.t) >= 0.4)) nyckel.push(k);
  }
  nyckel.sort((a, b) => a.t - b.t);

  const kolumner = antal <= 4 ? antal : antal <= 9 ? 3 : antal <= 16 ? 4 : 6;
  const raderAntal = Math.ceil(antal / kolumner);
  const cellBredd = Math.max(160, Math.min(480, Math.floor(1920 / kolumner)));

  const tmp = path.join(utKatalog, '.ark');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp);
  jamna.forEach((t, i) => sparaRuta(fil, t, path.join(tmp, `${String(i).padStart(3, '0')}.png`), cellBredd, `${i + 1} · ${tidstext(t)}`, meta.alfa, meta.avkodare));
  // Fyll ut sista raden med en tom ruta så att tile inte väntar på fler bilder.
  const forsta = path.join(tmp, '000.png');
  const tomma = raderAntal * kolumner - antal;
  for (let i = 0; i < tomma; i++) {
    ffmpeg(['-i', forsta, '-vf', 'drawbox=c=black@1:t=fill', path.join(tmp, `${String(antal + i).padStart(3, '0')}.png`)]);
  }
  const ark = path.join(utKatalog, 'kontaktark.png');
  ffmpeg(['-framerate', '1', '-i', path.join(tmp, '%03d.png'), '-vf', `tile=${kolumner}x${raderAntal}:padding=4:color=0x202020`,
    '-frames:v', '1', ark]);
  fs.rmSync(tmp, { recursive: true, force: true });

  const nyckelBredd = Math.min(meta.bredd || 1280, 1280);
  const nyckelFiler = nyckel.map((k, i) => {
    const namn = `nyckel-${String(i + 1).padStart(2, '0')}-${k.t.toFixed(2)}s.png`;
    sparaRuta(fil, k.t, path.join(rutKatalog, namn), nyckelBredd, `${tidstext(k.t)} · förändring ${k.d.toFixed(1)}`, meta.alfa, meta.avkodare);
    return { fil: path.join('rutor', namn), sek: avrunda(k.t), forandring: avrunda(k.d, 2) };
  });

  return {
    kontaktark: 'kontaktark.png',
    kontaktarkRutnat: `${kolumner}x${raderAntal}`,
    kontaktarkTider: jamna,
    nyckelrutor: nyckelFiler,
  };
}

// ── 6. inspelning ────────────────────────────────────────────────────────────

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.json': 'application/json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };

// Löser en begärd adress till en fil i repot, eller null. `startsWith(ROT)` räckte inte: den
// släppte igenom syskonkataloger med samma prefix ("…/vyra-production-annat"), och en trasig
// %-kodning kastade inne i servern.
function sakerSokvag(url) {
  let rel;
  try { rel = decodeURIComponent(String(url).split('?')[0]).replace(/^\/+/, '') } catch (_) { return null }
  const fil = path.resolve(ROT, rel);
  const relativ = path.relative(ROT, fil);
  if (relativ.startsWith('..') || path.isAbsolute(relativ)) return null;
  return fil;
}

function serveraRepot() {
  const http = require('http');
  const server = http.createServer((req, res) => {
    const fil = sakerSokvag(req.url);
    if (!fil || !fs.existsSync(fil) || fs.statSync(fil).isDirectory()) {
      res.writeHead(404); res.end('saknas'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(fil)] || 'application/octet-stream' });
    fs.createReadStream(fil).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

// Fångar sidans bildrutor i `sekunder` ur Chromiums skärmström. Strömmen skickar en ruta när något
// ändrats, med sidans egen tidsstämpel — en stillastående sida ger få rutor, en animation många.
async function skarmstrom(kontext, sida, sekunder, bredd, hojd) {
  const cdp = await kontext.newCDPSession(sida);
  const bilder = [];
  cdp.on('Page.screencastFrame', f => {
    bilder.push({ data: f.data, t: f.metadata && f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const t0 = Date.now() / 1000;
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: bredd, maxHeight: hojd, everyNthFrame: 1 });
  await sida.waitForTimeout(sekunder * 1000);
  const t1 = Date.now() / 1000;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await cdp.detach().catch(() => {});
  return { bilder, t0, t1 };
}

// Sätter ihop rutorna till en video i 25 bilder/s, där varje ruta står kvar tills nästa kom — som en
// vanlig skärminspelning. Längden blir exakt det begärda fönstret.
function bygg25({ bilder, t0, t1 }, katalog, ut) {
  if (!bilder.length) throw new Error('Skärmströmmen gav inga bildrutor — sidan ritades aldrig.');
  const tid = b => (Number.isFinite(b.t) ? Math.min(Math.max(b.t, t0), t1) : t0);
  const rader = ['ffconcat version 1.0'];
  bilder.forEach((b, i) => {
    const fil = path.join(katalog, `ruta-${String(i).padStart(5, '0')}.jpg`);
    fs.writeFileSync(fil, Buffer.from(b.data, 'base64'));
    const fran = i === 0 ? t0 : tid(b), till = i + 1 < bilder.length ? tid(bilder[i + 1]) : t1;
    rader.push(`file '${fil.replace(/'/g, "'\\''")}'`, `duration ${Math.max(0.001, till - fran).toFixed(4)}`);
  });
  // Concat-formatet bortser från sista rutans längd om filen inte upprepas.
  rader.push(rader[rader.length - 2]);
  const lista = path.join(katalog, 'rutor.txt');
  fs.writeFileSync(lista, rader.join('\n') + '\n');
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', lista, '-vf', 'fps=25,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p',
    '-t', (t1 - t0).toFixed(3), '-c:v', 'libvpx', '-b:v', '4M', '-an', ut]);
}

async function spelaIn(mal, { sekunder, bredd, hojd, vantaMs, utKatalog }) {
  const { startaWebblasare } = require(path.join(ROT, 'tests', 'helpers', 'webblasare.js'));
  const browser = await startaWebblasare();
  if (!browser) throw new Error('Ingen körbar Chromium hittades — sätt VYRA_CHROMIUM till en Chrome/Chromium-binär.');
  // En sökväg i repot (t.ex. "studio.html?overlay=1") serveras över http från repotroten, som i
  // browserproven — file:// stoppar fetch och moduler och ger en annan sida än den OBS ser.
  let server = null, url = mal;
  if (!/^[a-z]+:\/\//i.test(mal)) {
    server = await serveraRepot();
    url = `http://127.0.0.1:${server.address().port}/${mal.replace(/^\/+/, '')}`;
  }
  const inspKatalog = path.join(utKatalog, '.inspelning');
  fs.rmSync(inspKatalog, { recursive: true, force: true });
  fs.mkdirSync(inspKatalog, { recursive: true });
  // INGEN recordVideo. Playwrights inspelning kräver en egen ffmpeg-binär (ms-playwright/ffmpeg-*) som
  // inte följer med en vanlig Chrome — den saknades i CI och saknas hos den som kör med sin
  // installerade webbläsare (uppmätt 2026-12-01: "Executable doesn't exist … ffmpeg-1011"). Rutorna
  // tas i stället direkt ur Chromiums skärmström (CDP Page.startScreencast, samma källa som
  // Playwright själv använder) och sätts ihop med den ffmpeg som videosynen ändå kräver.
  const kontext = await browser.newContext({ viewport: { width: bredd, height: hojd } });
  const sida = await kontext.newPage();
  const konsol = [];
  sida.on('console', m => {
    // "Failed to load resource" säger inte vilken resurs — den loggas med adress via 'response'.
    if ((m.type() === 'error' || m.type() === 'warning') && !/^Failed to load resource/.test(m.text())) konsol.push(`${m.type()}: ${m.text()}`);
  });
  sida.on('pageerror', e => konsol.push(`pageerror: ${e.message}`));
  sida.on('response', r => { if (r.status() >= 400) konsol.push(`http ${r.status()}: ${r.url().replace(/^https?:\/\/127\.0\.0\.1:\d+/, '')}`) });
  sida.on('requestfailed', r => konsol.push(`nätfel: ${r.url()} (${(r.failure() || {}).errorText || '?'})`));
  let rutmonster = false;
  await sida.goto(url, { waitUntil: 'load' }).catch(e => konsol.push(`goto: ${e.message}`));
  // Inspelningen har ingen alfakanal: en genomskinlig sida (overlayen) blir vit. Är sidan
  // genomskinlig läggs samma rutmönster som i bilderna längst bak, så att genomskinligt syns som
  // genomskinligt. Det avgörs EFTER laddning: en sida med egen bakgrund (studion) ska se ut som
  // vanligt, och overlayen sätter sin genomskinlighet först när skripten har kört.
  rutmonster = await sida.evaluate(() => {
    const tom = el => { const c = getComputedStyle(el); return /rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor) && c.backgroundImage === 'none' };
    if (!tom(document.documentElement) || !document.body || !tom(document.body)) return false;
    const d = document.createElement('div');
    d.id = '__videosyn_rutor';
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:fixed;inset:0;z-index:-2147483647;pointer-events:none;' +
      'background:repeating-conic-gradient(#9a9a9a 0 25%,#6a6a6a 0 50%) 0 0/32px 32px';
    document.documentElement.appendChild(d);
    return true;
  }).catch(() => false);
  await sida.waitForTimeout(vantaMs);
  // Inspelningen börjar först nu, när sidan är laddad — ingen uppstart att klippa bort.
  const rutor = await skarmstrom(kontext, sida, sekunder, bredd, hojd);
  await kontext.close();
  await browser.close();
  if (server) server.close();
  const ut = path.join(utKatalog, 'inspelning.webm');
  bygg25(rutor, inspKatalog, ut);
  fs.rmSync(inspKatalog, { recursive: true, force: true });
  return { fil: ut, url, konsol, rutmonster, rutorFangade: rutor.bilder.length };
}

// ── 7. rapport ───────────────────────────────────────────────────────────────

function markdown(r) {
  const m = r.metadata, a = r.analys;
  const rader = [
    `# Videosyn: ${path.basename(m.fil)}`,
    '',
    `**${m.langdSek} s**, ${m.bredd}×${m.hojd}, ${m.codec}, ${m.fpsSnitt} fps i snitt (uppgiven ${m.fpsUppgiven})` +
      `${m.alfa ? ', **med alfakanal**' : ''}${m.ljud ? `, ljud ${m.ljud.codec}` : ', inget ljud'}.`,
    '',
    '## Iakttagelser',
    ...a.iakttagelser.map(t => `- ${t}`),
    '',
    '## Siffror',
    '| mått | värde |', '|---|---|',
    `| analyserade rutor | ${a.rutorAnalyserade} |`,
    `| rörliga / stilla rutor | ${a.rorligaRutor} / ${a.stillaRutor} |`,
    `| hackrutor (dubblett mitt i rörelse) | ${a.hackRutor} (${Math.round(a.hackAndel * 100)} %) |`,
    `| effektiv fps under rörelse | ${a.effektivFps ?? '—'} |`,
    `| rutsteg, median | ${a.rutstegMedianMs} ms |`,
    `| glapp ≥1,8× median (tappade rutor) | ${a.tappadeGlapp} |`,
    `| frysningar ≥0,5 s | ${r.detektorer.frysningar.length + (r.detektorer.frysningTillSlut != null ? 1 : 0)} |`,
    `| svarta partier | ${r.detektorer.svarta.length} |`,
    r.detektorer.ljudniva ? `| ljud medel / topp | ${r.detektorer.ljudniva.medelDb} / ${r.detektorer.ljudniva.toppDb} dB |` : '| ljud | — |',
    '',
    '## Rörelse över tid (medelavvikelse per tiondel, 0–255)',
    '```',
    ...a.rorelsePerTiondel.map((v, i) => `${String(i * 10).padStart(3)}–${String((i + 1) * 10).padStart(3)} % ${'█'.repeat(Math.min(40, Math.round(v * 4)))} ${v}`),
    '```',
    '',
    '## Bilder att titta på',
    `- \`${r.bilder.kontaktark}\` — ${r.bilder.kontaktarkRutnat}, tider: ${r.bilder.kontaktarkTider.map(t => tidstext(t)).join(', ')}`,
    ...r.bilder.nyckelrutor.map(n => `- \`${n.fil}\` — ${tidstext(n.sek)}, förändring ${n.forandring}`),
  ];
  if (r.inspelning) {
    rader.push('', '## Inspelning', `Källa: ${r.inspelning.url}`);
    if (r.inspelning.rutmonster) rader.push('', 'Sidan är genomskinlig. Rutmönstret i bilderna är genomskinlighet, inte sidans bakgrund.');
    if (r.inspelning.konsol.length) rader.push('', 'Konsolfel och varningar under inspelningen:', ...[...new Set(r.inspelning.konsol)].slice(0, 30).map(k => `- ${k}`));
    else rader.push('', 'Inga konsolfel under inspelningen.');
  }
  rader.push('', '_Stillbilder visar inte flyt. Hack och frysningar avgörs av siffrorna ovan, inte av rutorna._', '');
  return rader.join('\n');
}

async function analysera(fil, val) {
  const meta = lasMetadata(fil);
  const diff = rorelsekurva(fil, meta);
  const tider = rutTider(fil, meta);
  const det = detektorer(fil, !!meta.ljud, meta);
  const analys = tolka(meta, diff, tider, det);
  fs.mkdirSync(val.ut, { recursive: true });
  const bilder = bygg(fil, val.ut, meta, diff, tider, val);
  const rapport = { metadata: meta, analys, detektorer: det, bilder, utKatalog: path.resolve(val.ut) };
  return rapport;
}

function heltal(flagga, varde, min) {
  const n = Number(varde);
  if (varde == null || String(varde).trim() === '' || !Number.isInteger(n) || n < min) {
    throw new Error(`${flagga} kräver ett heltal ≥ ${min}${varde == null ? '' : `, fick "${varde}"`}`);
  }
  return n;
}

function lasFlaggor(argv) {
  const val = { rutor: 12, nyckel: 6, sekunder: 6, bredd: 1280, hojd: 720, vantaMs: 800, json: false, ut: null, spelaIn: null, fil: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], nasta = () => argv[++i];
    if (a === '--spela-in') val.spelaIn = nasta();
    else if (a === '--ut') val.ut = nasta();
    else if (a === '--rutor') val.rutor = heltal('--rutor', nasta(), 1);
    else if (a === '--nyckel') val.nyckel = heltal('--nyckel', nasta(), 0);
    else if (a === '--sekunder') val.sekunder = heltal('--sekunder', nasta(), 1);
    else if (a === '--bredd') val.bredd = heltal('--bredd', nasta(), 16);
    else if (a === '--hojd') val.hojd = heltal('--hojd', nasta(), 16);
    else if (a === '--vanta-ms') val.vantaMs = heltal('--vanta-ms', nasta(), 0);
    else if (a === '--json') val.json = true;
    else if (a === '-h' || a === '--help') val.hjalp = true;
    else if (!a.startsWith('--')) val.fil = a;
    else throw new Error(`Okänd flagga: ${a}`);
  }
  return val;
}

async function main() {
  const val = lasFlaggor(process.argv.slice(2));
  if (val.hjalp || (!val.fil && !val.spelaIn)) {
    console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 28).map(r => r.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(val.hjalp ? 0 : 2);
  }
  for (const p of ['ffmpeg', 'ffprobe']) {
    if (!harProgram(p)) { console.error(`${p} saknas på PATH — installera ffmpeg (t.ex. apt-get install ffmpeg / winget install ffmpeg).`); process.exit(3) }
  }
  const namn = val.spelaIn
    ? 'inspelning-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    : path.basename(val.fil).replace(/\.[^.]+$/, '');
  val.ut = path.resolve(val.ut || path.join(ROT, 'video-syn-ut', namn));
  fs.mkdirSync(val.ut, { recursive: true });

  let inspelning = null, fil = val.fil;
  if (val.spelaIn) {
    inspelning = await spelaIn(val.spelaIn, { sekunder: val.sekunder, bredd: val.bredd, hojd: val.hojd, vantaMs: val.vantaMs, utKatalog: val.ut });
    fil = inspelning.fil;
  }
  if (!fs.existsSync(fil)) { console.error(`Hittar inte ${fil}`); process.exit(2) }

  const rapport = await analysera(fil, val);
  if (inspelning) rapport.inspelning = { url: inspelning.url, konsol: inspelning.konsol, rutmonster: inspelning.rutmonster, fil: path.relative(val.ut, inspelning.fil) };
  fs.writeFileSync(path.join(val.ut, 'rapport.json'), JSON.stringify(rapport, null, 2));
  const md = markdown(rapport);
  fs.writeFileSync(path.join(val.ut, 'rapport.md'), md);
  if (val.json) console.log(JSON.stringify(rapport, null, 2));
  else console.log(md + `\nAllt ligger i ${val.ut}`);
}

module.exports = { sakerSokvag, lasMetadata, rorelsekurva, rutTider, detektorer, tolka, analysera, lasFlaggor, harProgram };

if (require.main === module) {
  main().catch(e => { console.error(e && e.stack || e); process.exit(1) });
}
