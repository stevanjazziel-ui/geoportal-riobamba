'use strict'
const fs=require('node:fs'),crypto=require('node:crypto');
const source=fs.readFileSync(process.env.HDF5_JS,'utf8');
if(crypto.createHash('sha384').update(source).digest('base64')!=='rmChdA/mtd7Ut/v/sSqxso8iid3PwSEltHVw9WSur22I8pEPfQb6tBrkvmy6tijm')throw Error('Versión de jsfive');
const lib=Function(source+'\nreturn hdf5;')();
const model=require('../../impacto/trayectorias.js'),rain=require('../../impacto/conveccion.js');
const base='https://noaa-goes19.s3.amazonaws.com/',H=3600000,M=60000;
const stamp=s=>Date.UTC(+s.slice(0,4),0,+s.slice(4,7),+s.slice(7,9),+s.slice(9,11),+s.slice(11,13));
const cache=new Map();
function cached(key,job){
 if(!cache.has(key))cache.set(key,job());
 return cache.get(key)
}
async function get(url,opts={}){
 const r=await fetch(url,{signal:AbortSignal.timeout(14000),...opts});
 if(!r.ok)throw Error('HTTP '+r.status+' '+new URL(url).hostname);
 return r
}
function list(product,t){
 const h=Math.floor(t/H)*H,d=new Date(h),year=d.getUTCFullYear(),day=1+Math.floor((h-Date.UTC(year,0))/86400000);
 const path=product+'/'+year+'/'+String(day).padStart(3,'0')+'/'+d.toISOString().slice(11,13)+'/'+(product==='ABI-L2-CMIPF'?'OR_ABI-L2-CMIPF-M6C13_G19_s':'');
 return cached(path,async()=>{
   const xml=await (await get(base+'?list-type=2&prefix='+path)).text(),files=[];
   for(const m of xml.matchAll(/<Key>([^<]+_G19_s(\d+)_e(\d+)_c(\d+)\.nc)<\/Key>/g)){
     const start=stamp(m[2]),end=stamp(m[3]),made=stamp(m[4]);
     if(m[1].startsWith(path)&&start<end&&end<=made&&made<=Date.now())files.push({url:base+m[1],start,end,made,t:Math.floor(start/600000)*600000})
   }
   return files.sort((a,b)=>b.start-a.start)
 })
}
async function data(prod,t){
 const f=(await list(prod,t)).find(x=>x.t===t);
 if(!f)throw Error('Falta '+prod+' '+new Date(t).toISOString());
 return cached(f.url,async()=>{
   const read=async(at,len)=>{
     const r=await get(f.url,{headers:{Range:'bytes='+at+'-'+(at+len-1)}});
     if(r.status!==206)throw Error('Sin lectura parcial');
     const buf=await r.arrayBuffer();if(buf.byteLength!==len)throw Error('Datos incompletos');
     return buf
   };
   if(prod==='ABI-L2-CMIPF'){
     const vals=await model.field(read,lib);
     if(vals.filter(Number.isFinite).length<.9*vals.length)throw Error('Cobertura parcial');
     return vals
   }
   return rain.nubeRead(prod==='ABI-L2-ACHAF'?'HT':'TEMP',read,lib)
 })
}
const cmi=t=>data('ABI-L2-CMIPF',t);
async function scene(){
 const time=Date.now();
 const all=(await Promise.all([list('ABI-L2-CMIPF',time),list('ABI-L2-CMIPF',time-H)])).flat();
 const last=all[0];if(!last||time-last.end>30*M)throw Error('Sin toma actual');
 return last
}
async function current(last){
 const t=last.t;
 const [frames,ht]=await Promise.all([Promise.all([0,20,40].map(k=>cmi(t-k*M))),
 Promise.all([0,40].map(k=>data('ABI-L2-ACHAF',t-k*M).then(v=>v.values).catch(()=>[])))]);
 return {t,end:last.end,scans:frames,ht}
}
async function flashes(t){
 const end=t+580000,files=(await list('GLM-L2-LCFA',t)).filter(v=>v.start>=end-300000&&v.end<=end&&v.end-v.start===20000);
 if(files.length!==15||new Set(files.map(v=>v.start)).size!==15)throw Error('GLM incompleto');
 let count=0;
 async function worker(){
   while(files.length){
     const f=files.pop(),r=await get(f.url),h=new lib.File(await r.arrayBuffer(),'f.nc');
     const lat=h.get('flash_lat').value,lon=h.get('flash_lon').value,q=h.get('flash_quality_flag').value;
     const rad=Math.PI/180;
     for(let i=0;i<q.length;i++)if(q[i]===0&&Math.abs(lat[i]+1.65)<1&&Math.abs(lon[i]+78.68)<1){
       const dist=12742000*Math.asin(Math.sqrt(Math.sin((lat[i]+1.650833)*rad/2)**2+Math.cos(lat[i]*rad)*Math.cos(-1.650833*rad)*Math.sin((lon[i]+78.685214)*rad/2)**2));
       if(dist<=50000)count++
     }
   }
 }
 await Promise.all([worker(),worker(),worker()]);return {valid:15,points:{length:count}}
}
async function forecast(start){
 const t=start-30*M;
 const [a,b,z,g,[prec,hum]]=await Promise.all([data('ABI-L2-ACHAF',t),data('ABI-L2-ACHAF',t-40*M),data('ABI-L2-ACHTF',t),flashes(t),rain.forecasts(start+H,AbortSignal.timeout(25000))]);
 const result={};
 for(const [i,key]of ['M1036','M5199'].entries()){
   const base=rain.classify(i,a,b,z,g,prec[i],hum[i][0]);
   if(base===null)continue;
   const both=prec[i].every(v=>v.some(x=>x>=.1));
   result[key]={base,candidate:base&&both}
 }
 if(!Object.keys(result).length)throw Error('Modelos incompletos');
 return result
}
async function gauge(id,from,to){
 const origin='https://inamhi.gob.ec';
 const r=await get(origin+'/api_visor/station_data_automaticas/get_precipitation/',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Referer:origin+'/visor/'},body:JSON.stringify({id_estacion:id,start_date:from,end_date:to})});
 const s=(await r.json()).series.find(v=>v.code==='017140801h'&&v.measure_type==='SUM'&&v.units==='mm');
 const values=new Map();
 for(const {date,value}of s?.data||[]){
   const t=Date.parse(date);
   if(t%H===0&&Number.isFinite(value)&&value>=0&&value<=300)values.set(t,values.has(t)&&value!==values.get(t)?null:value)
 }
 return values
}
module.exports={current,scene,cmi,forecast,gauge};

