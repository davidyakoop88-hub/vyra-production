'use strict';
// GIFTER LEVEL UP: DIAMANTMÄRKET ÄR TRANSPARENT (bildgranskningen 2026-12-03, elfte varvet).
//
// assets/images/gifter-level/tiktok-gifter-diamond.png hade en ogenomskinlig mörk bakgrund (#111)
// runt guldmyntet. I widgeten (media.js gifterLevelHtml, alla layouter) syntes den som en fyrkant
// inne i den runda guldringen — i studion, på startsidan och i OBS. Bakgrunden är nu genomskinlig.
//
// Provet läser PNG:en själv (zlib + radfilter, ingen extra modul) och kräver:
//   - hörnen och kanterna är helt genomskinliga
//   - myntets mitt är ogenomskinlig (bilden är inte bortraderad)
//   - media.js hämtar bilden med ?v=, så att webbläsare och OBS inte visar den gamla ur cachen.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..');
const BILD = path.join(ROOT, 'assets/images/gifter-level/tiktok-gifter-diamond.png');

function lasPng(fil) {
  const buf = fs.readFileSync(fil);
  assert.equal(buf.toString('latin1', 1, 4), 'PNG', 'inte en PNG');
  let pos = 8, bredd = 0, hojd = 0, djup = 0, typ = 0, interlace = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), namn = buf.toString('latin1', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
    if (namn === 'IHDR') { bredd = data.readUInt32BE(0); hojd = data.readUInt32BE(4); djup = data[8]; typ = data[9]; interlace = data[12]; }
    if (namn === 'IDAT') idat.push(data);
    if (namn === 'IEND') break;
    pos += 12 + len;
  }
  assert.equal(djup, 8, 'bilden ska ha 8 bitar per kanal');
  assert.equal(typ, 6, 'bilden ska vara RGBA (färgtyp 6) — utan alfakanal kan den inte vara genomskinlig');
  assert.equal(interlace, 0);
  const radata = zlib.inflateSync(Buffer.concat(idat)), bpp = 4, stride = bredd * bpp;
  const ut = Buffer.alloc(hojd * stride);
  for (let y = 0; y < hojd; y++) {
    const filter = radata[y * (stride + 1)], rad = radata.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? ut[y * stride + x - bpp] : 0, b = y ? ut[(y - 1) * stride + x] : 0, c = x >= bpp && y ? ut[(y - 1) * stride + x - bpp] : 0;
      let v = rad[x];
      if (filter === 1) v += a; else if (filter === 2) v += b; else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      ut[y * stride + x] = v & 255;
    }
  }
  return { bredd, hojd, alfa: (x, y) => ut[y * stride + x * bpp + 3] };
}

test('diamantmärket har genomskinlig bakgrund och ett ogenomskinligt mynt', () => {
  const b = lasPng(BILD);
  const kant = [];
  for (let x = 0; x < b.bredd; x += 7) kant.push([x, 0], [x, b.hojd - 1]);
  for (let y = 0; y < b.hojd; y += 7) kant.push([0, y], [b.bredd - 1, y]);
  const synliga = kant.filter(([x, y]) => b.alfa(x, y) > 0);
  assert.deepEqual(synliga, [], `bildens kant är inte genomskinlig (${synliga.length} punkter), bakgrunden syns som en fyrkant i widgeten`);
  // Mellan kanten och myntet (myntet är en cirkel mitt i bilden, ~55 % av bredden).
  for (const [x, y] of [[20, 20], [b.bredd - 20, 20], [20, b.hojd - 20], [b.bredd - 20, b.hojd - 20]])
    assert.equal(b.alfa(x, y), 0, `hörnet (${x}, ${y}) är inte genomskinligt`);
  assert.equal(b.alfa(b.bredd >> 1, b.hojd >> 1), 255, 'myntets mitt är inte ogenomskinlig');
});

test('media.js hämtar diamantmärket med ?v= så att den gamla bilden inte ligger kvar i cachen', () => {
  const media = fs.readFileSync(path.join(ROOT, 'media.js'), 'utf8');
  const srcs = media.match(/gifter-level\/tiktok-gifter-diamond\.png[^"']*/g) || [];
  assert.ok(srcs.length > 0, 'media.js använder inte diamantmärket längre');
  for (const s of srcs) assert.match(s, /\?v=\d{8}-\d+$/, `diamantmärket hämtas utan ?v=: ${s}`);
});
