'use strict'
const fs=require('node:fs'),path=require('node:path'),model=require('../../impacto/trayectorias.js');
const M=60000,H=60*M,D=24*H;
const root=process.env.ARCHIVE||'archivo';
const date=t=>new Date(t-5*H).toISOString().slice(0,10);
const read=(name,init)=>fs.existsSync(path.join(root,name))?JSON.parse(fs.readFileSync(path.join(root,name))):init;
const save=(name,v)=>{const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(v)+'\n')};
const area=JSON.parse(fs.readFileSync(path.join(__dirname,'../../impacto/territorio.js'),'utf8').split('window.territorio=')[1].split(';')[0]);
function tracks(frame){
 const cold=model.detect(...frame.scans);
 const cells=cold.filter(c=>c.prior).map(c=>{
   const places={};
   for(let i=0;i<=60;i++){
     const pt=model.predict(c,i);
     for(const a of area.features)if(!(a.properties.c in places)&&model.crosses(pt,a.geometry))places[a.properties.c]=i
   }
   return {x:c.x,y:c.y,vx:c.vx,vy:c.vy,temp:c.t,speed:c.speed,change:c.change,places,
     route:[0,15,30,45,60].map(minutes=>({minutes,point:model.predict(c,minutes)}))}
 });
 return {base:frame.t,end:frame.end,cold:cold.length,cells}
}
function scoreCloud(v,m,field){
 const result={valid:0,cold:0,fixed:0};
 if(v.issued>=v.base+m*M)return null;
 for(const c of v.cells){
   const x=Math.round(c.x+c.vx*m/20),y=Math.round(c.y+c.vy*m/20);
   if(x<2||x>98||y<2||y>98)continue;
   const t=model.mean(field,x,y),b=model.mean(field,c.x,c.y);
   if(t==null||b==null)continue;
   result.valid++;result.cold+=+(t<=-40);result.fixed+=+(b<=-40)
 }
 return result
}
function tally(pairs){
 let hit=0,miss=0,falseAlarm=0,dry=0;
 for(const [x,y]of pairs){if(y){if(x)hit++;else miss++}else if(x)falseAlarm++;else dry++}
 return {n:pairs.length,hit,miss,falseAlarm,dry,precision:hit+falseAlarm?hit/(hit+falseAlarm):null,detection:hit+miss?hit/(hit+miss):null}
}
function report(days){
 const clouds={},rain={},rows=[];
 for(const m of [30,60]){
   const s=clouds[m]={valid:0,cold:0,fixed:0,pending:0};
   for(const day of days)for(const v of Object.values(day.cloud)){
     const r=v.results[m];if(r)for(const k of ['valid','cold','fixed'])s[k]+=r[k];
     else if(v.issued<v.base+m*M)s.pending+=v.cells.length
   }
 }
 for(const day of days)for(const p of Object.values(day.rain))if(p.issued<p.start)
   for(const [station,pred] of Object.entries(p.sites))rows.push({...pred,station,mm:p.obs[station]});
 for(const k of ['base','candidate'])rain[k]=tally(rows.filter(x=>Number.isFinite(x.mm)).map(x=>[x[k],x.mm>=.1]));
 rain.pending=rows.length-rain.base.n;
 return {clouds,rain,scenes:days.reduce((n,d)=>n+Object.keys(d.cloud).length,0)}
}
async function run(mode){
 const api=require('./noaa.cjs'),now=Date.now(),today=date(now),issues=[];
 const days=Array.from({length:8},(_,i)=>date(now-i*D)).map(d=>read('dias/'+d+'.json',{date:d,cloud:{},rain:{}}));
 const day=days[0],status=read('estado.json',{version:1});
 const warn=(label,e)=>{console.warn('::warning::'+label+' '+e.message);issues.push(label)};
 if(mode==='emit'){
   const start=Math.floor(now/H)*H+H;
   if(now>=start-20*M&&!days.some(d=>d.rain[start])){
     try{
       const sites=await api.forecast(start),issued=Date.now();
       if(issued<start)day.rain[start]={start,issued,sites,obs:{}};
       else issues.push('Fuera de plazo para lluvia')
     }catch(e){warn('Lluvia sin emitir',e)}
   }
   try{
     const last=await api.scene();
     if(!status.base||last.t>status.base){
       const f=await api.current(last),t=tracks(f),issued=Date.now();
       if(issued>=last.t+60*M)throw Error('Toma fuera de plazo');
       day.cloud[last.t]={...t,issued,results:{}};
       save('mapa.json',{...f,issued});status.base=f.t;status.end=f.end;status.issued=issued;status.tracks=t.cells.length;status.cold=t.cold
     }
   }catch(e){warn('GOES sin actualizar',e)}
   status.checked=Date.now();status.captureIssues=issues;
   save('dias/'+today+'.json',day);
 }else if(mode==='verify'){
   const checkHour=Math.floor(now/H);
   let quota=12;
   for(const day of days.slice(0,2))for(const c of Object.values(day.cloud).reverse()){
     for(const m of [30,60]){
       const t=c.base+m*M;
       if(c.results[m]||!c.cells.length||c.issued>=t||t+10*M>now||quota<=0)continue;
       try{
         if(t>status.base)continue;
         quota--;const field=await api.cmi(t);
         c.results[m]={...scoreCloud(c,m,field),checked:Date.now()}
       }catch(e){warn('Comparación GOES pendiente',e)}
     }
   }
   if(status.gaugeHour!==checkHour){
     for(const [site,id]of [['M1036',63427],['M5199',66366]]){
       try{
         const g=await api.gauge(id,days.at(-1).date,today);
         if(!g.size)throw Error('Sin registros');
         for(const day of days)for(const p of Object.values(day.rain)){
           const end=p.start+H;
           if(p.sites[site]&&p.issued<p.start&&end<=now&&Number.isFinite(g.get(end))&&!Number.isFinite(p.obs[site]))p.obs[site]=g.get(end)
         }
       }catch(e){warn('Pluviómetro '+site,e)}
     }
     status.gaugeHour=checkHour;status.gaugeIssues=issues.filter(s=>s.startsWith('Pluviómetro'));
   }
   for(const d of days)if(Object.keys(d.cloud).length||Object.keys(d.rain).length)save('dias/'+d.date+'.json',d);
   const yesterday=days[1];
   if(mode==='verify'&&fs.existsSync(path.join(root,'dias',yesterday.date+'.json')))save('diarios/'+yesterday.date+'.json',{date:yesterday.date,...report([yesterday])});
   const closed=days.slice(1);
   if(new Date(today+'T00:00:00Z').getUTCDay()===1&&Object.keys(days.at(-1).cloud).length){
     status.weekly={from:closed.at(-1).date,to:yesterday.date,...report(closed)};
     save('semanas/'+today+'.json',status.weekly)
   }
   status.verificationIssues=issues;status.verified=Date.now()
 }else throw Error('Modo inválido');
 Object.assign(status,{from:days[6].date,to:today,...report(days.slice(0,7))});
 save('estado.json',status);console.log(JSON.stringify(status))
}
module.exports={report,scoreCloud,tracks,tally,date};
if(require.main===module)run(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1})

