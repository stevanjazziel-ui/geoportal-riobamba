import {assignInferredMotion,floorLevel} from '../movimiento-malla.js?v=2';
import {rectify} from '../rectificar-worker.js?v=mesa2';
import {orangeRoofView} from '../reparar-techo-naranja.js';
import {dataResponse} from '../../datos-web.js';
import {gunzipSync} from 'https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/libs/fflate.module.js';
const path='../datos/';
async function json(file){return (await fetch(path+file)).json();}
async function grid(name,Type){
 const bytes=new Uint8Array(await (await fetch(path+name+'.grid.gz')).arrayBuffer());
 const raw=bytes[0]===31&&bytes[1]===139?gunzipSync(bytes):bytes;
 return new Type(raw.buffer,raw.byteOffset,raw.byteLength/Type.BYTES_PER_ELEMENT);
}
let setup;
async function init(){
 const [m,footprints,edges,fringe,planes,roofs,facade,meta]=await Promise.all([
  json('huellas-piloto-v3.json?v=5'),grid('huellas-piloto',Uint16Array),grid('fachadas-rectificadas',Uint32Array),
  grid('huellas-borde',Uint16Array),json('fachadas-rectificadas.json'),json('cubiertas-piloto.json'),
  json('frentes-cordovez/referencia.json'),fetch('sectores.json').then(r=>r.json())]);
 Object.assign(m,{grid:footprints,edgeGrid:edges,fringe,planes,roofPlanes:roofs.facets});
 for(const id of facade.source_footprints){
  const a=m.rows[id-1];a[0]=facade.profile;a[1]=facade.bottom;a[2]=facade.top-facade.bottom;
 }
 const ref={...m,grid:edges,footprints,roofs:roofs.facets};
 const sites=meta.sites.concat(m.rows.map(a=>[a[3],a[6]]));
 const falls=new Map(meta.events.map(e=>[e[0],e]));
 return {m,ref,facade,meta,sites,falls};
}
self.onmessage=async({data:id})=>{
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),30000);
 try{
  const opt={cache:'force-cache',signal:abort.signal};
  const [{m,ref,facade,meta,sites,falls},buffer,photo]=await Promise.all([
   setup??=init(),dataResponse('b/'+id+'.bin',opt).then(r=>r.arrayBuffer()),
   dataResponse('t/'+id+'.jpg',opt).then(r=>r.blob())]);
  const [x,,z,r,count]=meta.nodes[id];
  if(buffer.byteLength!==count*32)throw Error('Sector incompleto');
  assignInferredMotion(buffer,new Set(),m,meta.sites.length,facade);
  const [ox,oy]=orangeRoofView.center;
  rectify(buffer,{stride:8,orangeRoof:Math.hypot(x-ox,z+oy)<r+13},ref);
  const v=new Float32Array(buffer),a=new Float32Array(count*9),scale=.54/2362;
  for(let k=0,i=0;k<v.length;k+=8,i+=9){
   const parcel=v[k+7],p=v[k+5],row=m.rows[parcel-meta.sites.length];
   const [group,pga]=sites[parcel]??meta.ref,fall=falls.get(parcel);
   const q=p<0?0:row?floorLevel(p,v[k+2]-row[1],row[2]):v[k+6];
   a[i]=v[k]*scale;a[i+1]=v[k+2]*scale+.0003;a[i+2]=-v[k+1]*scale;
   a[i+3]=v[k+3];a[i+4]=1-v[k+4];
   a[i+5]=(group*24+Math.max(0,p))*9+Math.min(8,Math.max(0,q));
   a[i+6]=pga*scale*10;a[i+7]=fall?fall[4]:1000;a[i+8]=fall?fall[9]*scale+.0003:0;
  }
  self.postMessage({id,a,photo},[a.buffer]);
 }catch(e){self.postMessage({id,error:String(e)});}
 finally{clearTimeout(timeout);}
};
