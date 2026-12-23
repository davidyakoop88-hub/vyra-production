'use strict';
// STATISTIK SOM FIL: kolumner, svenska tecken och namn som ser ut som formler.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const w={addEventListener(){}};w.window=w;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','statistics-live.js'),'utf8'),{window:w,document:{readyState:'complete',documentElement:{},querySelector:()=>null},MutationObserver:class{observe(){}}});
w.document=undefined;const fil=w.VyraStatistics.fil;
test('livedagarna blir en rad var, med rubriker och tecken som Excel läser rätt',()=>{
  assert.equal(fil('dagar',{dagar:[{dag:'2026-12-01',gifts:3,diamonds:1200,likes:'45'},{dag:'2026-12-02'}]}),'\ufeffDag;Gåvor;Diamanter;Likes\r\n2026-12-01;3;1200;45\r\n2026-12-02;0;0;0\r\n');
});
test('supportrarnas namn kan varken bryta kolumnerna eller köras som formel',()=>{
  const namn=['Åsa;"Bus"','=HYPERLINK("http://x")','+46','@rosa',' -1','rad\nbryt'];
  const rader=fil('supportrar',{toppGivare:namn.map(n=>({namn:n,gifts:1,diamonds:2,likes:3,bastaGava:{namn:'Lejon'},forstSedd:'2026-11-01T10:00:00Z',senastSedd:null}))}).split('\r\n');
  assert.equal(rader[1],'1;"Åsa;""Bus""";1;2;3;Lejon;2026-11-01;');
  assert.equal(rader[2],`2;"'=HYPERLINK(""http://x"")";1;2;3;Lejon;2026-11-01;`);
  assert.ok(rader[3].startsWith("3;'+46;"));assert.ok(rader[4].startsWith("4;'@rosa;"));assert.ok(rader[5].startsWith("5;' -1;"));assert.ok(rader[6].startsWith('6;rad bryt;'));
});
test('tomt underlag ger bara rubriker',()=>{for(const vad of ['dagar','supportrar'])assert.equal(fil(vad,null).split('\r\n').length,2)});
