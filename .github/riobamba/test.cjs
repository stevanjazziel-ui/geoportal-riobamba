const {test}=require('node:test'),assert=require('node:assert/strict');
const {date,report,scoreCloud,tally,tracks}=require('./run.cjs');
const {classify}=require('../../impacto/conveccion.js');
const model=require('../../impacto/trayectorias.js');
test('medianoche en Ecuador',()=>assert.equal(date(Date.parse('2026-12-29T04:59Z')),'2026-12-28'));
test('faltantes y emisión tardía excluidos',()=>{
 const sites={M1036:{base:true,candidate:false},M5199:{base:false,candidate:false}};
 const trial={sites,start:5,issued:4,obs:{M1036:0}};
 const r=report([{cloud:{},rain:[trial,{...trial,issued:5}]}]);
 assert.equal(r.rain.pending,1);assert.equal(r.rain.base.falseAlarm,1);assert.equal(r.rain.candidate.dry,1);
 assert.equal(r.rain.base.detection,null);assert.equal(tally([]).precision,null)
});
test('separar señal, omisión y falsa',()=>assert.deepEqual(tally([[true,true],[false,true],[true,false],[false,false]]),{n:4,hit:1,miss:1,falseAlarm:1,dry:1,precision:.5,detection:.5}));
test('núcleo sintético desplazado al este',()=>{
 const field=x=>Array.from({length:10201},(_,i)=>-65+Math.min(75,Math.hypot(i%101-x,Math.floor(i/101)-50)*4));
 const c=tracks({t:0,end:1,scans:[field(50),field(47),field(44)]});
 assert.equal(c.cells[0].vx,3);assert.equal(Math.abs(c.cells[0].vy),0);
 assert.equal(scoreCloud({...c,issued:1},60,field(59)).cold,1);
 assert.equal(scoreCloud({...c,issued:1800000},30,field(55)),null);
 assert.equal(model.detect([],[],[]).length,0)
});
test('GLM incompleto no equivale a seco',()=>assert.equal(classify(0,{stat:1},{stat:2},{stat:-55},{valid:14},[],[]),null));

