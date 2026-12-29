import {meshFiles,geometryFiles,facadeFiles,openStore,meshKey,geometryKey,localData,protectStorage} from './almacen-kn.js?v=1';
const knRequested=new URLSearchParams(location.search).get('plataformas')==='k-enie';
const useLocalPilot=knRequested&&!document.documentElement.classList.contains('ra');
const protection=useLocalPilot?protectStorage():Promise.resolve(false);
function pilotData(path,options){
 const load=()=>fetch(path,options);
 return useLocalPilot?localData('datos-v1/'+path,load):load();
}
let detailedVersion=-1;
let kn=null,pilotLibrary=null,pilotGate=null,allAssetsReady=false,sceneReady=false;
function revealPilot(){
 if(!kn||!sceneReady||!allAssetsReady||!visibleIds.length||!pilotGate)return;
 if(cameraMoving||lodBusy||lodQueued||facadeJobs||detailedVersion!==lodVersion)return;
 const summary=pilotGate.finish();
 pilotGate=null;
 $('play').disabled=false;
 $('status').textContent=summary;
 if(knOptions.get('destruccion')==='fuerte')queueMicrotask(focusScenarioCollapse);
}
import {alignFacade} from './alinear-franjas.js?v=4';
const facadeAlignment=pilotData('datos/alineacion-piloto28.json').then(r=>{
 if(!r.ok)throw Error('Alineación pendiente');
 return r.json();
}).catch(()=>pilotData('datos/alineacion-franjas.json?v=1').then(r=>r.json()).catch(()=>({})));
const mobileAR=document.documentElement.classList.contains('ra');
let startAR;
import {assignInferredMotion,floorLevel,bindElevatedFaces} from './movimiento-malla.js?v=4';
import {dataResponse} from '../datos-web.js?v=mc41';
import {photoFilter,photographicDetail,restoredTexture} from './acabado.js?v=10';
import {initializeRectification,rectifyMesh} from './rectificar.js?v=fachadas-y-cubiertas3';
import {PIECE_MARKER,failureShader} from './destruccion-shader.js?v=1';
import {surfaceDamageShader,IllustrativeDebris,CollapseDust,PilotDamageOverview} from './lesiones.js?v=foto42';
import {PanoramaCollapse} from './derrumbe-panorama.js?v=impacto4';
import {orangeRoofView} from './reparar-techo-naranja.js?v=1';
import {ImpactDust} from './polvo-impacto.js?v=1';
const C=window.Cesium,$=id=>document.getElementById(id),cache=new Map(),nodes=new Map();
const repairedMesh=true,meshSuffix='-repaired',repairRevision='fachadas-textura-v4';
const tileLoads=new Map(),parents=new Map();
let anchorLoads=0,meshClipping,inferredMesh=null,structuralLimits=null;
let collapseDemo=-1,demoStart=0,collapseEvents,collapseDust,demonstration=null,demoPending=false,demoRequestedAt=0;
let reconstructedFacade=null,facadeReference=null;
let destruction=null,pieceTextureData=null,rubbleModel=null;
let destructionFocus=null;
let damageOverview,panoramaCollapse,impactDust,overviewPending=false,wholePilotPlayback=false;
let panoramaManifest={},panoramaMaskKey='',panoramaSlow=false,panoramaWaitUntil=0;
let collapseTour=[],collapseTourIndex=-1;
let facadeManifest=null,facadeMask,facadeMaskRows=1,facadeRefreshAt=0,facadeJobs=0;
const facadeGroups=new Map(),facadeRetry=new Map();
let lodRetryTimer=null,lodRetries=0,spatialSites=null,damageRows=24,siteRows=1,cameraMoving=false,lodRequestedAt=0;
const spectralBanks={},groundRecords={};
const colors=['#8cc6af','#f2d070','#f39a51','#d65644','#8e4168'],names=['Sin daño dominante','Leve','Moderado','Extenso','Completo'];
let catalog,motion,bank,damage,geo,scenario,caseDamage,viewer,shader,anchorMatrix,movingMatrix,inverseAnchor,damageAtlases={},responseAtlas,terrainReady=false,terrainError=null,lesionMeta,debris,visibleIds=[],selected=null,outline;
let playing=false,time=0,last=performance.now(),paint=0,amp=10,speed=1,quality=mobileAR?'movil':'alto',lodVersion=0,lodQueued=false,lodBusy=false,lastLod=0,ground=[0,0],errorCount=0,lastSummary=-1,lastDamageDetail='',lastUiPaint=0;
window.proj4.defs('EPSG:32717','+proj=utm +zone=17 +south +datum=WGS84 +units=m +no_defs');
const profileCounts=new Int32Array(24),traces=new Map();
function textureUniform(array,width,height,float=false){return new C.TextureUniform({typedArray:array,width,height,pixelFormat:C.PixelFormat.RGBA,pixelDatatype:float?C.PixelDatatype.FLOAT:C.PixelDatatype.UNSIGNED_BYTE,repeat:false,minificationFilter:C.TextureMinificationFilter.NEAREST,magnificationFilter:C.TextureMagnificationFilter.NEAREST});}
function sample(values,t=time){const x=Math.max(0,Math.min(motion.samples-1,t/motion.dt_s)),i=Math.min(motion.samples-2,Math.floor(x)),f=x-i;return values[i]*(1-f)+values[i+1]*f;}
function inferredRow(parcel){
 return inferredMesh?.rows[parcel-catalog.parcels.length];
}
function groupAt(parcel=-1,caseId=scenario.id){
 const row=inferredRow(parcel);
 if(row)return row[3];
 return parcel>=0?(spatialSites?.site_groups?.[parcel]??0):(spatialSites?.cases[caseId]?.reference_group??0);}
function groundUnit(parcel=-1,t=time,caseId=scenario.id){const record=groundRecords[caseId]?.groups[groupAt(parcel,caseId)];return record?[sample(record.e_unit_m,t),sample(record.n_unit_m,t)]:[sample(motion.ground_e_unit_pga_m,t),sample(motion.ground_n_unit_pga_m,t)];}
function localGround(parcel,t=time,caseId=scenario.id){return groundUnit(parcel,t,caseId).map(v=>v*sitePga(parcel,caseId));}
function response(profile,floor,t=time,parcel=selected?.index??-1,caseId=scenario.id){if(profile<0||floor===0)return [0,0];const values=spectralBanks[caseId]??bank,group=groupAt(parcel,caseId),x=Math.max(0,Math.min(motion.samples-1,t/motion.dt_s)),i=Math.min(motion.samples-2,Math.floor(x)),f=x-i,a=(((group*24+profile)*motion.samples+i)*9+floor)*2,b=a+18,pga=motion.scenarios.find(s=>s.id===caseId).pga_g;return [(values[a]*(1-f)+values[b]*f)*pga,(values[a+1]*(1-f)+values[b+1]*f)*pga];}
function responseTexture(caseId){const values=spectralBanks[caseId]??bank,profiles=spatialSites?.spectral_response?.bank_profiles??24;responseAtlas=new Float32Array(motion.samples*profiles*9*4);for(let p=0;p<profiles;p++)for(let k=0;k<9;k++)for(let t=0;t<motion.samples;t++){const src=((p*motion.samples+t)*9+k)*2,dst=((p*9+k)*motion.samples+t)*4;responseAtlas[dst]=values[src];responseAtlas[dst+1]=values[src+1];responseAtlas[dst+3]=1;}return textureUniform(responseAtlas,motion.samples,profiles*9,true);}
function groundTexture(caseId){const records=groundRecords[caseId]?.groups??[{e_unit_m:motion.ground_e_unit_pga_m,n_unit_m:motion.ground_n_unit_pga_m}],values=new Float32Array(motion.samples*records.length*4);for(let g=0;g<records.length;g++)for(let i=0;i<motion.samples;i++){const dst=(g*motion.samples+i)*4;values[dst]=records[g].e_unit_m[i];values[dst+1]=records[g].n_unit_m[i];values[dst+3]=1;}return textureUniform(values,motion.samples,records.length,true);}

function normalCDF(z){if(z<-9)return 0;if(z>9)return 1;const x=Math.abs(z)/Math.sqrt(2),t=1/(1+.3275911*x),erf=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x);return .5*(1+(z<0?-erf:erf));}
function sitePga(index,caseId=scenario.id){
 const row=inferredRow(index);
 if(row)return row[caseId==='historico'?9:4+['bajo','medio','fuerte','historico'].indexOf(caseId)];
 return spatialSites?.cases[caseId]?.pga_g[index]??motion.scenarios.find(v=>v.id===caseId).pga_g;}
function siteTexture(caseId){const values=new Float32Array(2048*siteRows*4);for(let index=0;index<catalog.parcels.length;index++){values[index*4]=sitePga(index,caseId);values[index*4+1]=spatialSites?spatialSites.cases[caseId].damage_row[index]:catalog.parcels[index].profile;values[index*4+2]=groupAt(index,caseId);}const caseIndex=['bajo','medio','fuerte','historico'].indexOf(caseId);for(let i=0;i<(inferredMesh?.rows.length??0);i++){const row=inferredMesh.rows[i],offset=(catalog.parcels.length+i)*4;values[offset]=row[caseIndex===3?9:4+caseIndex];values[offset+1]=-2;values[offset+2]=row[3];}return textureUniform(values,2048,siteRows,true);}
function inferredDriftTexture(caseId){
 const histories=spatialSites.cases[caseId].drift_unit;
 const values=new Float32Array(motion.samples*histories.length*4);
 histories.forEach((series,row)=>series.forEach((value,i)=>{values[(row*motion.samples+i)*4]=value;}));
 return textureUniform(values,motion.samples,histories.length,true);
}
function inferredLimitsTexture(caseId){
 const values=new Float32Array(24*4);
 structuralLimits.forEach((limits,i)=>values.set(limits,i*4));
 return textureUniform(values,24,1,true);
}
function collapseGeometryTexture(){
 const values=new Float32Array(2048*siteRows*4);
 for(const p of catalog.parcels)values.set([...p.center,p.ground_y,p.visual_height_m],p.index*4);
 inferredMesh.rows.forEach((row,i)=>values.set([row[7],row[8],row[1],row[2]],(catalog.parcels.length+i)*4));
 return textureUniform(values,2048,siteRows,true);
}
function firstDriftCrossing(history,threshold){
 if(history.at(-1)<threshold)return -1;
 let lo=0,hi=history.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(history[mid]>=threshold)hi=mid;else lo=mid+1;}
 return lo*motion.dt_s;
}
function collapseTexture(caseId){
 const values=new Float32Array(2048*siteRows*4).fill(-1);
 if(destruction){
  collapseEvents=[];
  for(const [id,slight,moderate,partial,complete,critical,family,x,y,ground,height] of destruction.cases[caseId].events){
   {values.set([partial,complete,family,height],id*4);for(const other of destruction?.peers?.[id]||[])values.copyWithin(other*4,id*4,id*4+4);}
   if(partial>=0||complete>=0)collapseEvents.push({id,partial,complete,x,y,ground,height,family});
  }
  return textureUniform(values,2048,siteRows,true);
 }
 const info=spatialSites.cases[caseId],caseIndex=['bajo','medio','fuerte','historico'].indexOf(caseId);
 const original=damage.cases.find(c=>c.id===caseId);
 const events=[];
 function add(id,profile,group,pga,limits,x,y,ground,height,family){
  if(profile<0||pga<=0)return;
  const history=info.drift_unit[group*24+profile];
  const partial=firstDriftCrossing(history,limits[2]/pga),complete=firstDriftCrossing(history,limits[3]/pga);
  {values.set([partial,complete,family,height],id*4);for(const other of destruction?.peers?.[id]||[])values.copyWithin(other*4,id*4,id*4+4);}
  if(partial>=0)events.push({id,partial,complete,x,y,ground,height,family});
 }
 for(const p of catalog.parcels)if(p.profile>=0)add(p.index,p.profile,groupAt(p.index,caseId),sitePga(p.index,caseId),original.profiles[p.profile].medians_drift_ratio,...p.center,p.ground_y,p.visual_height_m,1);
 inferredMesh.rows.forEach((row,i)=>add(catalog.parcels.length+i,row[0],row[3],row[caseIndex===3?9:4+caseIndex],structuralLimits[row[0]],row[7],row[8],row[1],row[2],row[0]%3));
 collapseEvents=events;
 return textureUniform(values,2048,siteRows,true);
}
function failureTexture(caseId){
 const values=new Float32Array(2048*siteRows*4).fill(-1);
 for(const [id,slight,moderate,partial,complete,critical] of destruction.cases[caseId].events){values.set([moderate,partial,complete,critical],id*4);for(const other of destruction?.peers?.[id]||[])values.copyWithin(other*4,id*4,id*4+4);}
 return textureUniform(values,2048,siteRows,true);
}
function playFromCurrentView(){
 if(playing||overviewPending){pause();return;}
 collapseDemo=-1;
 demonstration=null;
 demoPending=false;
 destructionFocus=null;
 wholePilotPlayback=true;
 if(time>=motion.duration_s)time=0;
 $('damage-final').checked=false;
 panoramaWaitUntil=performance.now()+8000;
 if(canStartPlayback(performance.now())){play();update();return;}
 overviewPending=true;
 $('play').textContent='Cancelar inicio';
 $('status').textContent='Preparando la malla en la vista actual…';
}
function canStartPlayback(now){
 if(!visibleIds.length)return false;
 const cameraLocal=C.Matrix4.multiplyByPoint(inverseAnchor,viewer.camera.positionWC,new C.Cartesian3());
 return cameraLocal.z<900||panoramaCollapse.ready()||now>=panoramaWaitUntil;
}
function panoramaMotion(id){
 const row=inferredRow(id),profile=row?.[0]??catalog.parcels[id]?.profile??-1,floors=Math.floor(profile/3)+1;
 const relative=response(profile,floors,time,id),scale=sitePga(id)/scenario.pga_g;
 const local=localGround(id);
 return {
  ground:new C.Cartesian2((local[0]-ground[0])*amp,(local[1]-ground[1])*amp),
  roof:new C.Cartesian2(relative[0]*scale*amp,relative[1]*scale*amp)
 };
}
function updatePanorama(damageTime){
 const active=panoramaCollapse?.update(damageTime,movingMatrix,$('collapse').checked,$('debris').checked,wholePilotPlayback,panoramaMotion)??[];
 const key=active.join(',');
 if(key===panoramaMaskKey)return;
 panoramaMaskKey=key;
 const mask=new Uint8Array(2048*siteRows*4);
 for(const id of active)mask[id*4]=255;
 shader.setUniform('u_panorama_mask',textureUniform(mask,2048,siteRows));
}
async function prepareAnchors(){
 const response=await pilotData('datos/anclajes-kn.json.gz');
 if(!response.ok)throw Error('Faltan los anclajes de daños de K y Ñ.');
 const bytes=new Uint8Array(await response.arrayBuffer());
 const stream=new Blob([bytes]).stream();
 const anchors=await new Response(bytes[0]===31&&bytes[1]===139?stream.pipeThrough(new DecompressionStream('gzip')):stream).json();
 for(const id of kn.tiles)anchors[id]=anchors[id].filter(a=>kn.inside(...a.position));
 kn.anchors=anchors;
}
async function loadDestruction(){
 const [meta,pieces]=await Promise.all([pilotData('datos/destruccion/eventos.json?v=mc41'),pilotData('datos/destruccion/piezas.bin.gz?v=mc41')]);
 if(!meta.ok||!pieces.ok)throw Error('Faltan las piezas de destrucción preparada.');
 destruction=await meta.json();
 destruction.peers={};
 for(const [other,unit] of Object.entries(destruction.aliases||{}))(destruction.peers[unit]??=[]).push(Number(other));
 if(kn)for(const c of Object.values(destruction.cases))c.events=c.events.filter(e=>kn.inside(e[7],e[8]));
 const bytes=await pieces.arrayBuffer(),compressed=new Uint8Array(bytes);
 const buffer=compressed[0]===31&&compressed[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes;
 pieceTextureData=new Float32Array(buffer);
}
function encodePieces(buffer,start){
 if(!start)return buffer;
 const values=new Float32Array(buffer);
 for(let i=0;i<values.length;i+=48){
  const piece=start+i/48;
  for(let k=i;k<i+48;k+=8){
   if(values[k+7]>=catalog.parcels.length&&values[k+7]<catalog.parcels.length+inferredMesh.rows.length){
    const row=inferredMesh.rows[values[k+7]-catalog.parcels.length];
    values[k+5]=row[0];values[k+6]=floorLevel(row[0],values[k+2]-row[1],row[2]);
   }
   values[k+5]=PIECE_MARKER+piece*32+values[k+5];
  }
 }
 return buffer;
}
let roofReferenceCoverage=0;
async function loadInferredMesh(){
 const [meta,grid,types,edge,planes,fringe,coverage,facade,allFacades,roofReference]=await Promise.all([
  pilotData('datos/huellas-piloto-v3.json?v=mc41'),pilotData('datos/huellas-piloto.grid.gz?v=2'),pilotData('../edificios/datos/tipologias.json?v=mc41'),
  pilotData('datos/fachadas-rectificadas.grid.gz?v=1'),pilotData('datos/fachadas-rectificadas.json?v=1'),pilotData('datos/huellas-borde.grid.gz?v=1'),pilotData('datos/cobertura-mejorada.json?v=6'),
  pilotData('datos/frentes-cordovez/referencia.json?v=1'),pilotData('datos/frentes-piloto/manifest.json?v=1'),
  pilotData('datos/cubiertas-piloto.json?v=1').then(r=>r.ok?r.json():null).catch(()=>null)
 ]);
 if(!meta.ok||!grid.ok)throw Error('No se pudo abrir la capa auxiliar de huellas.');
 inferredMesh=await meta.json();
 if(kn&&!allFacades.ok)throw Error('No se pudo abrir el inventario de fachadas.');
 if(allFacades.ok){
  facadeManifest=await allFacades.json();
  if(kn){
   facadeManifest.groups=facadeManifest.groups.filter(g=>kn.groups.has(g.id));
   if(facadeManifest.groups.length!==kn.groups.size)throw Error('Faltan grupos de fachadas en el inventario.');
  }
  facadeMaskRows=Math.ceil((facadeManifest.planes+1)/2048);
  facadeMask=new Uint8Array(2048*facadeMaskRows*4);
 }
 if(facade.ok){
  facadeReference=await facade.json();
  const [first,second]=facadeReference.source_footprints;
  const center=facadeReference.corners.reduce((v,p)=>[v[0]+p[0]/4,v[1]+p[1]/4],[0,0]);
  for(const id of [first,second]){
   const row=inferredMesh.rows[id-1];
   row[0]=facadeReference.profile;row[1]=facadeReference.bottom;row[2]=facadeReference.top-facadeReference.bottom;
   row[7]=center[0];row[8]=center[1];
  }
 }
 inferredMesh.coverage=await coverage.json();
 structuralLimits=(await types.json()).limits;
 async function decode(response,Type){
  const bytes=await response.arrayBuffer(),compressed=new Uint8Array(bytes);
  const decoded=compressed[0]===31&&compressed[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes;
  return new Type(decoded);
 }
 [inferredMesh.grid,inferredMesh.edgeGrid,inferredMesh.fringe,inferredMesh.planes]=await Promise.all([
  decode(grid,Uint16Array),decode(edge,Uint32Array),decode(fringe,Uint16Array),planes.json()
 ]);
 inferredMesh.roofPlanes=roofReference?.facets;
 roofReferenceCoverage=Object.keys(roofReference?.facets??{}).length;
 initializeRectification(inferredMesh,inferredMesh.edgeGrid,inferredMesh.planes,roofReference?.facets);
 siteRows=Math.ceil((catalog.parcels.length+inferredMesh.rows.length)/2048);
}
function facadeActiveTexture(){
 return textureUniform(facadeMask??new Uint8Array(2048*4),2048,facadeMaskRows);
}
// The one-metre edge grid only stores one plane per cell. Check the
// other supported faces of a footprint at corners and recessed bays.
let facadeIndex;
function indexFacades(planes){
 const byEdge=[],byOwner=[];
 for(const [key,patch] of Object.entries(facadeManifest.edges)){
  const edge=Number(key),owner=planes[edge-1][0];
  const [,s0,s1,bottom,top,x,y,x1,y1]=patch;
  const length=Math.hypot(x1-x,y1-y);
  if(length<.01)continue;
  const item={edge,owner,s0,s1,bottom,top,x,y,tx:(x1-x)/length,ty:(y1-y)/length};
  byEdge[edge]=item;
  (byOwner[owner]??=[]).push(item);
 }
 return {byEdge,byOwner};
}
function encodeFacadeEdges(buffer){
 if(!facadeManifest)return buffer;
 const a=new Float32Array(buffer),{edgeGrid,west,north,width,height,planes}=inferredMesh;
 const {byEdge,byOwner}=facadeIndex??=indexFacades(planes);
 for(let i=0;i<a.length;i+=24){
  let profile=a[i+5];if(profile>=24)continue;
  const owner=a[i+7]-catalog.parcels.length+1;
  const x=(a[i]+a[i+8]+a[i+16])/3,y=(a[i+1]+a[i+9]+a[i+17])/3,z=(a[i+2]+a[i+10]+a[i+18])/3;
  const col=Math.floor(x-west),row=Math.floor(north-y);
  if(col<0||row<0||col>=width||row>=height)continue;
  const primary=byEdge[edgeGrid[row*width+col]],other=byOwner[owner];
  if(!primary&&!other)continue;
  const ax=a[i+8]-a[i],ay=a[i+9]-a[i+1],az=a[i+10]-a[i+2];
  const bx=a[i+16]-a[i],by=a[i+17]-a[i+1],bz=a[i+18]-a[i+2];
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
  const normal=Math.hypot(nx,ny,nz);
  if(normal<1e-8||Math.abs(nz)>.83*normal)continue;
  let best=Infinity,chosen;
  for(let j=-1;j<(other?.length??0);j++){
   const face=j<0?primary:other[j];
   if(!face||(j>=0&&face===primary))continue;
   const {s0,s1,bottom,top,x:x0,y:y0,tx,ty}=face;
   if(z<bottom-.08||z>top+.08)continue;
   const along=(x-x0)*tx+(y-y0)*ty,distance=Math.abs((x-x0)*ty-(y-y0)*tx);
   const alignment=Math.abs(nx*ty-ny*tx)/normal;
   if(along<s0-.08||along>s1+.08||distance>(j<0?2.6:1.25)||alignment<(j<0 ? .46 : .65))continue;
   const score=distance+.9*(1-alignment)+(owner>0&&owner!==face.owner ? .65 : 0);
   if(score>=best)continue;
   let inside=true;
   for(let k=i;k<i+24;k+=8){
    const s=(a[k]-x0)*tx+(a[k+1]-y0)*ty;
    if(s<s0-.25||s>s1+.25||a[k+2]<bottom-.25||a[k+2]>top+.25){inside=false;break;}
   }
   if(inside){best=score;chosen=face;}
  }
  if(!chosen)continue;
  const {edge,owner:building}=chosen,parcel=catalog.parcels.length+building-1;
  if(a[i+7]!==parcel||profile<0){
   const [estimated,ground,roof]=inferredMesh.rows[building-1];
   profile=estimated;
   for(let k=i;k<i+24;k+=8){a[k+7]=parcel;a[k+6]=floorLevel(estimated,a[k+2]-ground,roof);}
  }
  for(let k=i;k<i+24;k+=8)a[k+5]=edge*32+profile;
 }
 return buffer;
}
function applyFacadeGroup(entry,active){
 if(entry.active===active)return false;
 entry.active=active;
 entry.used=performance.now();
 for(const model of entry.models){model.modelMatrix=movingMatrix;model.show=active;}
 for(const edge of entry.definition.edges)facadeMask[edge*4]=active?255:0;
 return true;
}
// A successful HTTP response may still contain an incomplete photograph.
async function validPhoto(blob){
 if(!blob.size)return false;
 try{
  if(typeof createImageBitmap==='function'){
   const bitmap=await createImageBitmap(blob);
   const ok=bitmap.width>1&&bitmap.height>1;
   bitmap.close();return ok;
  }
  const url=URL.createObjectURL(blob);
  try{const img=new Image();img.src=url;await img.decode();return img.naturalWidth>1;}
  finally{URL.revokeObjectURL(url);}
 }catch(_){return false;}
}
async function facadeAsset(url,retry=false){
 if(kn&&!retry){
  return pilotLibrary.pinnedAsset(url,()=>readFacade(url,false));
 }
 return readFacade(url,retry);
}
async function readFacade(url,retry){
 const store=await openStore(facadeFiles);
 const photo=/[.](jpg|jpeg|webp|png)$/i.test(new URL(url).pathname);
 if(!retry)try{
  const saved=await store?.match(url);
  if(saved){
   if(!photo||saved.headers.get('X-Pilot-Photo')==='1'||await validPhoto(await saved.clone().blob()))return saved;
   await store.delete(url);retry=true;
  }
 }catch(_){}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await fetch(url,{cache:retry?'reload':'force-cache',signal:controller.signal});
  if(!response.ok)throw Error('Recurso fotográfico pendiente');
  const blob=await response.blob();
  if(photo&&!await validPhoto(blob)){
   if(!retry)return readFacade(url,true);
   throw Error('Fotografía de fachada incompleta');
  }
  const result=new Response(blob,{headers:{'Content-Type':blob.type,...(photo?{'X-Pilot-Photo':'1'}:{})}});
  if(store){const write=store.put(url,result.clone()).catch(()=>{});if(kn)await write;}
  return result;
 }finally{clearTimeout(timer);}
}
const preparedFronts=new Map(),preparedTiles=new Map();
function retain(map,key,build){
 if(!kn)return build();
 if(!map.has(key))map.set(key,build().catch(error=>{map.delete(key);throw error;}));
 return map.get(key);
}
function prepareFront(file){
 return retain(preparedFronts,file,async()=>{
  const url=new URL('datos/frentes-piloto/'+file+'?v=1',location.href);
  const gltf=await (await facadeAsset(url.href)).json();
  const [buffer,photo,alignment]=await Promise.all([
   facadeAsset(new URL(gltf.buffers[0].uri,url).href).then(r=>r.arrayBuffer()),
   facadeAsset(new URL(gltf.images[0].uri,url).href).then(r=>r.blob()),facadeAlignment
  ]);
  if(buffer.byteLength!==gltf.buffers[0].byteLength)throw Error('Fachada incompleta');
  const encoded=alignFacade(encodePieces(buffer,destruction.pieces[file]),gltf,alignment[file]);
  return {template:JSON.stringify(gltf),geometry:new Blob([encoded],{type:'application/octet-stream'}),photo};
 });
}
async function loadFacadeGroup(definition){
 facadeJobs++;
 const entry={definition,models:[],active:false,loading:true,used:performance.now()};
 facadeGroups.set(definition.id,entry);
 try{
  for(const file of definition.models){
   const front=await prepareFront(file);
   const gltf=JSON.parse(front.template);
   const urls=[URL.createObjectURL(front.geometry),URL.createObjectURL(front.photo)];
   gltf.buffers[0].uri=urls[0];gltf.images[0].uri=urls[1];
   urls.push(URL.createObjectURL(new Blob([JSON.stringify(gltf)],{type:'model/gltf+json'})));
   try{
    const model=await C.Model.fromGltfAsync({url:urls[2],basePath:location.href,modelMatrix:movingMatrix,customShader:shader,upAxis:C.Axis.Z,forwardAxis:C.Axis.X,allowPicking:true,cull:true,incrementallyLoadTextures:false});
    model.__node='fachada-'+definition.id;model.show=false;viewer.scene.primitives.add(model);entry.models.push(model);
    if(!model.ready)await new Promise((resolve,reject)=>{
     let ready,error;
     const cleanup=()=>{clearTimeout(timer);ready?.();error?.();};
     const timer=setTimeout(()=>{cleanup();reject(Error('Fachada pendiente'));},30000);
     ready=model.readyEvent.addEventListener(()=>{cleanup();resolve();});
     error=model.errorEvent.addEventListener(e=>{cleanup();reject(e);});
    });
    photoFilter(model,viewer.scene);
   }finally{urls.forEach(u=>URL.revokeObjectURL(u));}
  }
  entry.loading=false;
 }catch(_){
  for(const model of entry.models)viewer.scene.primitives.remove(model);
  facadeGroups.delete(definition.id);
  facadeRetry.set(definition.id,performance.now()+10000);
 }finally{facadeJobs--;}
}
function refreshFacadeGroups(now){
 if(!facadeManifest||!viewer||now-facadeRefreshAt<(kn?150:700))return;
 facadeRefreshAt=now;
 const camera=C.Matrix4.multiplyByPoint(inverseAnchor,viewer.camera.positionWC,new C.Cartesian3());
 const distance=definition=>Math.hypot(camera.x-definition.center[0],camera.y-definition.center[1],camera.z-12);
 let changed=false;
 for(const entry of facadeGroups.values())if(!entry.loading)changed=applyFacadeGroup(entry,distance(entry.definition)<(entry.active?430:360))||changed;
 if(changed){shader.setUniform('u_facade_active',facadeActiveTexture());if(!lodBusy&&visibleIds.length)detailReady();}
 // Preserve downloaded bytes. Release only inactive GPU models when the
 // additional facade layer exceeds its memory budget.
 let memory=0;
 for(const entry of facadeGroups.values())if(!entry.loading)memory+=entry.definition.gpu_bytes??22000000;
 if(!kn&&memory>384*1024*1024){
  const inactive=[...facadeGroups.values()].filter(e=>!e.active&&!e.loading).sort((a,b)=>a.used-b.used);
  for(const entry of inactive){
   if(memory<=384*1024*1024)break;
   for(const model of entry.models)viewer.scene.primitives.remove(model);
   facadeGroups.delete(entry.definition.id);memory-=entry.definition.gpu_bytes??22000000;
  }
 }
 if(cameraMoving||facadeJobs>=2)return;
 const options=facadeManifest.groups.filter(g=>!facadeGroups.has(g.id)&&distance(g)<360&&now>=(facadeRetry.get(g.id)??0)).sort((a,b)=>distance(a)-distance(b));
 for(const group of options.slice(0,2-facadeJobs))void loadFacadeGroup(group);
}
async function loadReconstructedFacade(){
 if(!facadeReference)return;
 let model;
 const urls=[];
 try{
  const url=new URL('datos/frentes-cordovez/frentes.gltf?v=1',location.href);
  const gltf=await (await facadeAsset(url.href)).json();
  const [buffer,photo]=await Promise.all([facadeAsset(new URL(gltf.buffers[0].uri,url).href).then(r=>r.arrayBuffer()),facadeAsset(new URL(gltf.images[0].uri,url).href).then(r=>r.blob())]);
  urls.push(URL.createObjectURL(new Blob([encodePieces(buffer,destruction.pieces.cordovez)],{type:'application/octet-stream'})),URL.createObjectURL(photo));
  gltf.buffers[0].uri=urls[0];gltf.images[0].uri=urls[1];
  urls.push(URL.createObjectURL(new Blob([JSON.stringify(gltf)],{type:'model/gltf+json'})));
  model=await C.Model.fromGltfAsync({url:urls[2],basePath:location.href,modelMatrix:movingMatrix,customShader:shader,upAxis:C.Axis.Z,forwardAxis:C.Axis.X,allowPicking:true,cull:true,incrementallyLoadTextures:false});
  model.__node=1918;viewer.scene.primitives.add(model);
  if(!model.ready)await new Promise((resolve,reject)=>{
   let ready,error;
   const cleanup=()=>{clearTimeout(timer);ready?.();error?.();};
   const timer=setTimeout(()=>{cleanup();reject(Error('Fachada pendiente'));},20000);
   ready=model.readyEvent.addEventListener(()=>{cleanup();resolve();});
   error=model.errorEvent.addEventListener(e=>{cleanup();reject(e);});
  });
  reconstructedFacade=model;photoFilter(model,viewer.scene);
 }catch(_){if(model)viewer.scene.primitives.remove(model);}
 finally{urls.forEach(u=>URL.revokeObjectURL(u));}
}
async function loadRubble(){
 let model;
 try{
  model=await C.Model.fromGltfAsync({url:new URL('datos/destruccion/escombros.gltf?v=mc41',location.href).href,modelMatrix:movingMatrix,customShader:shader,upAxis:C.Axis.Z,forwardAxis:C.Axis.X,allowPicking:false,cull:true,incrementallyLoadTextures:false});
  viewer.scene.primitives.add(model);rubbleModel=model;
 }catch(_){if(model)viewer.scene.primitives.remove(model);}
}
function removeReplacedFacade(buffer){
 if(!reconstructedFacade)return buffer;
 const a=new Float32Array(buffer),corners=facadeReference.corners,bottom=facadeReference.bottom,top=facadeReference.top;
 const sides=[0,3].map(i=>{
  const p=corners[i],q=corners[(i+1)%4],length=Math.hypot(q[0]-p[0],q[1]-p[1]);
  return {x:p[0],y:p[1],tx:(q[0]-p[0])/length,ty:(q[1]-p[1])/length,length};
 });
 let write=0;
 for(let i=0;i<a.length;i+=24){
  const x=(a[i]+a[i+8]+a[i+16])/3,y=(a[i+1]+a[i+9]+a[i+17])/3,z=(a[i+2]+a[i+10]+a[i+18])/3;
  let replace=false;
  if(z>bottom-.15&&z<top+.3&&x>684&&x<714&&y>362&&y<391){
   const ex=a[i+8]-a[i],ey=a[i+9]-a[i+1],ez=a[i+10]-a[i+2],fx=a[i+16]-a[i],fy=a[i+17]-a[i+1],fz=a[i+18]-a[i+2];
   const nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx;
   const vertical=Math.abs(nz)<.85*Math.hypot(nx,ny,nz);
   for(const s of sides){
    const dx=x-s.x,dy=y-s.y,along=dx*s.tx+dy*s.ty,distance=dx*s.ty-dy*s.tx;
    if(along<-.40||along>s.length+.40||distance<-2.1||distance>3.0)continue;
    if(vertical||distance>.35&&z>bottom+1.5){replace=true;break;}
   }
  }
  if(!replace){
   // Align the photographed eave with the reconstructed wall only where
   // the existing roof is already close to the measured stepped height.
   if(z>top-4&&x>684&&x<714&&y>362&&y<391){
    for(let k=i;k<i+24;k+=8){
     for(let si=0;si<sides.length;si++){
      const s=sides[si],dx=a[k]-s.x,dy=a[k+1]-s.y,along=dx*s.tx+dy*s.ty,distance=dx*s.ty-dy*s.tx;
      const level=si===1||along<s.length/3?25.8:top;
      if(along<-.1||along>s.length+.1||distance<-.95||distance>.45||Math.abs(a[k+2]-level)>1.20)continue;
      const weight=Math.max(0,1-Math.abs(distance)/1.2);
      a[k+2]+=(level-a[k+2])*weight;
      break;
     }
    }
   }
   if(write!==i)a.copyWithin(write,i,i+24);write+=24;
  }
 }
 return write===a.length||write===0?buffer:a.slice(0,write).buffer;
}
function damageAt(profile,caseId=scenario.id,final=$('damage-final').checked,parcelIndex=selected?.index??-1){
 if(profile<0)return null;
 const s=damage.cases.find(v=>v.id===caseId),p=s.profiles[profile],i=final?motion.samples-1:Math.max(0,Math.min(motion.samples-1,Math.floor(time/motion.dt_s)));
 const factor=spatialSites&&parcelIndex>=0?sitePga(parcelIndex,caseId)/s.pga_g:1,unit=spatialSites?.cases[caseId]?.drift_unit,d=unit?unit[groupAt(parcelIndex,caseId)*24+profile][i]*sitePga(parcelIndex,caseId):p.average_drift_cumulative[i]*factor;
 const ex=p.medians_drift_ratio.map(m=>d>0?normalCDF(Math.log(d/m)/damage.beta_assumed):0),probs=[1-ex[0],ex[0]-ex[1],ex[1]-ex[2],ex[2]-ex[3],ex[3]],state=probs.indexOf(Math.max(...probs));
 return {drift:d,probabilities:probs,state,typology:p.typology_assumed};
}
function shaderSource(){
 shader=new C.CustomShader({varyings:{v_wallLocal:C.VaryingType.VEC3,...(kn?{v_platformUV:C.VaryingType.VEC2}:{})},lightingModel:C.LightingModel.UNLIT,uniforms:{...(kn?{u_platformMask:{type:C.UniformType.SAMPLER_2D,value:textureUniform(kn.pixels,2048,2048)}}:{}),u_response:{type:C.UniformType.SAMPLER_2D,value:responseTexture(scenario.id)},u_damage:{type:C.UniformType.SAMPLER_2D,value:textureUniform(damageAtlases[scenario.id],motion.samples,damageRows)},u_fallback_drift:{type:C.UniformType.SAMPLER_2D,value:inferredDriftTexture(scenario.id)},u_fallback_limits:{type:C.UniformType.SAMPLER_2D,value:inferredLimitsTexture(scenario.id)},u_fallback_rows:{type:C.UniformType.FLOAT,value:spatialSites.spectral_response.bank_profiles},u_facade_active:{type:C.UniformType.SAMPLER_2D,value:facadeActiveTexture()},u_facade_active_rows:{type:C.UniformType.FLOAT,value:facadeMaskRows},u_panorama_mask:{type:C.UniformType.SAMPLER_2D,value:textureUniform(new Uint8Array(2048*siteRows*4),2048,siteRows)},u_collapse:{type:C.UniformType.SAMPLER_2D,value:collapseTexture(scenario.id)},u_failure:{type:C.UniformType.SAMPLER_2D,value:failureTexture(scenario.id)},u_piece_data:{type:C.UniformType.SAMPLER_2D,value:textureUniform(pieceTextureData,2048,destruction.piece_rows,true)},u_piece_rows:{type:C.UniformType.FLOAT,value:destruction.piece_rows},u_collapse_geometry:{type:C.UniformType.SAMPLER_2D,value:collapseGeometryTexture()},u_collapse_time:{type:C.UniformType.FLOAT,value:0},u_collapse_enabled:{type:C.UniformType.FLOAT,value:1},u_demo_id:{type:C.UniformType.FLOAT,value:-1},u_demo_start:{type:C.UniformType.FLOAT,value:0},u_sites:{type:C.UniformType.SAMPLER_2D,value:siteTexture(scenario.id)},u_spatial:{type:C.UniformType.FLOAT,value:spatialSites?1:0},u_site_rows:{type:C.UniformType.FLOAT,value:siteRows},u_damage_rows:{type:C.UniformType.FLOAT,value:damageRows},u_ground_reference:{type:C.UniformType.VEC2,value:new C.Cartesian2()},u_ground_records:{type:C.UniformType.SAMPLER_2D,value:groundTexture(scenario.id)},u_response_rows:{type:C.UniformType.FLOAT,value:spatialSites?.spectral_response?.bank_texture_height??216},u_ground_rows:{type:C.UniformType.FLOAT,value:spatialSites?.spectral_response?.ground_texture_height??1},u_reference_group:{type:C.UniformType.FLOAT,value:groupAt(-1)},u_sample:{type:C.UniformType.FLOAT,value:0},u_damage_sample:{type:C.UniformType.FLOAT,value:0},u_pga:{type:C.UniformType.FLOAT,value:scenario.pga_g},u_amp:{type:C.UniformType.FLOAT,value:amp},u_show_damage:{type:C.UniformType.FLOAT,value:1},u_cracks:{type:C.UniformType.FLOAT,value:1},u_lesion_scale:{type:C.UniformType.FLOAT,value:2}},
 vertexShaderText:failureShader+`vec2 floorDisplacement(float profile,float level,float group){float i=floor(u_sample),j=min(${motion.samples-1}.0,i+1.0);float y=((group*24.0+profile)*9.0+level+0.5)/u_response_rows;vec2 a=texture(u_response,vec2((i+0.5)/${motion.samples}.0,y)).rg;vec2 b=texture(u_response,vec2((j+0.5)/${motion.samples}.0,y)).rg;return mix(a,b,fract(u_sample));}
 vec3 vertexSiteData(float parcel){float index=floor(parcel+.5);return texture(u_sites,vec2((mod(index,2048.0)+.5)/2048.0,(floor(index/2048.0)+.5)/u_site_rows)).rgb;}
 vec2 groundDisplacement(float group){float i=floor(u_sample),j=min(${motion.samples-1}.0,i+1.0);float y=(group+.5)/u_ground_rows;return mix(texture(u_ground_records,vec2((i+.5)/${motion.samples}.0,y)).rg,texture(u_ground_records,vec2((j+.5)/${motion.samples}.0,y)).rg,fract(u_sample));}
 vec2 collapseCoordinates(float index){return vec2((mod(index,2048.0)+.5)/2048.0,(floor(index/2048.0)+.5)/u_site_rows);}
 float collapsePhase(float start,float duration){return start<0.0?0.0:smoothstep(0.0,1.0,clamp((u_collapse_time-start)/duration,0.0,1.0));}
 vec3 collapseOffset(vec3 position,float parcel,float profile,float q){
  if(u_collapse_enabled<.5||parcel<0.0||q<.05)return vec3(0.0);
  vec2 uv=collapseCoordinates(parcel);
  vec4 event=texture(u_collapse,uv),geometry=texture(u_collapse_geometry,uv);
  float partial=collapsePhase(event.x,2.2),complete=collapsePhase(event.y,3.6);
  if(abs(parcel-u_demo_id)<.25){partial=max(partial,collapsePhase(u_demo_start,1.7));complete=max(complete,collapsePhase(u_demo_start+1.7,3.2));}
  if(partial<.001&&complete<.001)return vec3(0.0);
  float family=event.z<0.0?mod(profile,3.0):event.z;
  float floors=floor(profile/3.0)+1.0,u=clamp(q/floors,0.0,1.0);
  float seed=fract(sin(parcel*13.271+4.2)*43758.5453),angle=seed*6.2831853;
  vec2 direction=vec2(cos(angle),sin(angle));
  float above=min(max(position.z-geometry.z,0.0),u*geometry.w+1.5);
  float baseCrush=family<.5?.36:family<1.5?.29:.16;
  float weakFloor=max(1.0,failureData(parcel).w);float weak=family<1.5?clamp(q-weakFloor+1.0,0.0,1.0)/floors:u*u;
  float loss=partial*(baseCrush*above+weak*geometry.w*.22);
  loss=mix(loss,above*(family<.5?.88:family<1.5?.84:.76),complete);
  vec2 radial=position.xy-geometry.xy;
  float sway=partial*u*geometry.w*(family>1.5?.18:.075);
  float spread=complete*u*(family<.5?.48:.26);
  return vec3(direction*(sway+complete*geometry.w*.19)+radial*spread,-min(above*.94,loss));
 }
 void vertexMain(VertexInput vsInput,inout czm_modelVertexOutput vsOutput){
  ${kn?.vertex??''}
  // Coordinates in the original wall plane, before amplification and collapse.
  vec2 delta9907=vsInput.attributes.positionMC.xy-vec2(-577.218,-120.674);
  v_wallLocal=vec3(dot(delta9907,vec2(-.763917,.645315)),dot(delta9907,vec2(.645315,.763917)),vsInput.attributes.positionMC.z);
  float raw=round(vsInput.attributes.profile),p=destructionProfile(raw),q=vsInput.attributes.floor_q,parcel=vsInput.attributes.parcel,localPga=u_pga,group=u_reference_group;
  if(u_spatial>.5&&parcel>=0.0){vec3 site=vertexSiteData(parcel);localPga=site.r;group=site.b;}
  vsOutput.positionMC.xy+=(groundDisplacement(group)*localPga-u_ground_reference)*u_amp;
  if(p>=0.0){
   float lo=floor(q),hi=min(8.0,lo+1.0);
   vec2 u=mix(floorDisplacement(p,lo,group),floorDisplacement(p,hi,group),fract(q));
   vec3 offset=collapseOffset(vsInput.attributes.positionMC,parcel,p,q);
   float blend=0.0;
   if(raw>=pieceMarker&&parcel>=0.0){
    float id=destructionPiece(raw);vec4 piece=pieceData(id);
    float start=fragmentStart(id,parcel,mod(p,3.0),piece);
    blend=fragmentBlend(start);
    if(blend>.001)offset=mix(offset,fallingFragment(vsInput.attributes.positionMC,parcel,id,piece,start),blend);
   }
   vsOutput.positionMC.xy+=u*localPga*u_amp*(1.0-blend);
   vsOutput.positionMC+=offset;
  }
 }`,
 fragmentShaderText:failureShader+surfaceDamageShader(motion.samples).replace('vec3 basePhoto=',(kn?.fragment??'')+'\n vec3 basePhoto=')});
}
function update(){if(!viewer||!scenario)return;ground=groundUnit().map(v=>v*scenario.pga_g);movingMatrix=C.Matrix4.multiplyByTranslation(anchorMatrix,new C.Cartesian3(ground[0]*amp,ground[1]*amp,0),new C.Matrix4());for(const id of visibleIds){const entry=cache.get(id);if(entry)entry.model.modelMatrix=movingMatrix;}if(reconstructedFacade)reconstructedFacade.modelMatrix=movingMatrix;if(rubbleModel)rubbleModel.modelMatrix=movingMatrix;for(const entry of facadeGroups.values())if(entry.active)for(const model of entry.models)model.modelMatrix=movingMatrix;shader.setUniform('u_sample',Math.max(0,Math.min(motion.samples-1,time/motion.dt_s)));shader.setUniform('u_damage_sample',$('damage-final').checked?motion.samples-1:Math.floor(time/motion.dt_s));shader.setUniform('u_collapse_time',$('damage-final').checked?motion.duration_s:time);shader.setUniform('u_collapse_enabled',$('collapse').checked?1:0);shader.setUniform('u_demo_id',collapseDemo);shader.setUniform('u_demo_start',demoStart);shader.setUniform('u_pga',scenario.pga_g);shader.setUniform('u_ground_reference',new C.Cartesian2(...ground));shader.setUniform('u_amp',amp);shader.setUniform('u_show_damage',$('damage-enabled').checked?1:0);shader.setUniform('u_cracks',$('cracks').checked?1:0);shader.setUniform('u_lesion_scale',Number($('damage-contrast').value));const damageTime=$('damage-final').checked?motion.duration_s:time;damageOverview?.update(damageTime,movingMatrix,$('damage-enabled').checked,$('collapse').checked&&wholePilotPlayback);updatePanorama(damageTime);const impacts=collapseDemo>=0&&demonstration?[demonstration,...collapseEvents]:collapseEvents??[];impactDust?.update(impacts,damageTime,movingMatrix,$('collapse').checked&&$('debris').checked);if(collapseDust)collapseDust.update(collapseDemo>=0&&demonstration?[demonstration,...collapseEvents]:collapseEvents??[],$('damage-final').checked?motion.duration_s:time,movingMatrix,$('collapse').checked&&$('debris').checked);if(debris)debris.update({time,scenario:scenario.id,matrix:movingMatrix,tiles:visibleIds.map(id=>cache.get(id)).filter(Boolean),enabled:$('debris').checked,amp,ground,groundAt:parcel=>localGround(parcel)});if(!playing||performance.now()-lastUiPaint>200){lastUiPaint=performance.now();$('map-damage-key').hidden=!$('damage-enabled').checked;$('ground-value').textContent=(selected?localGround(selected.index):ground).map(v=>(v*100).toFixed(2)).join(' / ')+' cm';if(roofPick!=null&&inferredRow(roofPick)){
 const p=inferredRow(roofPick)[0],u=response(p,Math.floor(p/3)+1,time,roofPick);
 $('roof-value').textContent='H'+roofPick+' · '+(Math.hypot(...u)*100*sitePga(roofPick)/scenario.pga_g).toFixed(2)+' cm';
 $('ground-value').textContent=localGround(roofPick).map(v=>(v*100).toFixed(2)).join(' / ')+' cm';
 }else if(selected){const u=response(selected.profile,selected.floors??0).map(v=>v*sitePga(selected.index)/scenario.pga_g);$('roof-value').textContent=selected.profile<0?'Sin respuesta relativa asignada':(Math.hypot(...u)*100).toFixed(2)+' cm';}else $('roof-value').textContent='Selecciona un predio';$('time').value=time;$('clock').textContent=time.toFixed(2)+' / '+motion.duration_s.toFixed(2)+' s';updateDamageUI();drawTrace();}}
function pause(){overviewPending=false;playing=false;$('play').textContent='▶ Ver sismo';$('play').setAttribute('aria-pressed','false');if(viewer&&shader)update();}
function play(){endFirstView();panoramaSlow=false;overviewPending=false;demoPending=false;destructionFocus=null;$('damage-final').checked=false;lastSummary=-1;if(time>=motion.duration_s)time=0;playing=true;last=performance.now();$('play').textContent='Ⅱ Pausar';$('play').setAttribute('aria-pressed','true');$('status').textContent='Grietas, desprendimientos y fallas visuales durante la sacudida';}
const knOptions=new URLSearchParams(location.search);
const firstCase=knOptions.get('escenario')==='alto'||mobileAR||knOptions.get('destruccion')==='fuerte'?'fuerte':
 (['bajo','medio','fuerte','historico'].includes(knOptions.get('escenario'))?knOptions.get('escenario'):'medio');
const caseTasks=new Map();
let caseRequest=0;
function prepareCase(id){
 if(damageAtlases[id])return Promise.resolve();
 if(caseTasks.has(id))return caseTasks.get(id);
 const info=spatialSites.cases[id];
 const task=Promise.all([
  asset(info.atlas_file).then(r=>r.arrayBuffer()),
  asset(info.response_bank_file).then(r=>r.arrayBuffer()),
  asset(info.ground_records_file).then(r=>r.json())
 ]).then(([atlas,values,records])=>{
  if(atlas.byteLength!==motion.samples*damageRows*4||!values.byteLength||!records.groups)throw Error('Datos sísmicos incompletos');
  spectralBanks[id]=new Float32Array(values);
  groundRecords[id]=records;
  damageAtlases[id]=new Uint8Array(atlas);
 }).finally(()=>caseTasks.delete(id));
 caseTasks.set(id,task);
 return task;
}
async function chooseCase(id){
 const request=++caseRequest;
 if(!damageAtlases[id]){
  pause();
  $('status').textContent='Preparando escenario '+id+'…';
  try{await prepareCase(id);}catch(_){
   if(request===caseRequest)$('status').textContent='No se pudo cargar el escenario. Vuelve a seleccionarlo.';
   return false;
  }
 }
 if(request!==caseRequest)return false;
 loadCase(id);
 return true;
}
function loadCase(id){document.querySelector('poblacion-piloto')?.setAttribute('escenario',id);destructionFocus=null;collapseTourIndex=-1;$('scenario-collapse').textContent='Ver derrumbes del escenario';collapseDemo=-1;demonstration=null;demoPending=false;pause();scenario=motion.scenarios.find(s=>s.id===id);caseDamage=damage.cases.find(s=>s.id===id);shader.setUniform('u_damage',textureUniform(damageAtlases[id],motion.samples,damageRows));shader.setUniform('u_sites',siteTexture(id));shader.setUniform('u_fallback_drift',inferredDriftTexture(id));shader.setUniform('u_fallback_limits',inferredLimitsTexture(id));shader.setUniform('u_collapse',collapseTexture(id));shader.setUniform('u_failure',failureTexture(id));damageOverview.setEvents(destruction.cases[id].events.filter(event=>event[0]>=catalog.parcels.length));panoramaCollapse.setEvents(destruction.cases[id].events,catalog.parcels.length);shader.setUniform('u_response',responseTexture(id));shader.setUniform('u_ground_records',groundTexture(id));shader.setUniform('u_reference_group',groupAt(-1,id));time=0;lastSummary=-1;for(const b of document.querySelectorAll('#scenarios button'))b.setAttribute('aria-pressed',String(b.dataset.id===id));$('case-info').textContent=(id==='historico'?'4 de febrero de 1797 · Mw 7,6 estimada · Riobamba actual':'Mw '+scenario.mw.toFixed(1).replace('.',',')+' hipotético')+' · PGA de referencia '+scenario.pga_g.toFixed(3)+' g · '+(scenario.soil_description??(scenario.soil_profile?'Suelo '+scenario.soil_profile+' · Vs30 '+scenario.vs30_m_s+' m/s estimado.':''));$('status').textContent=id==='historico'?'Reconstrucción aproximada · Edificios y población actuales':'Daño condicional · perfiles originales y estimados';update();}
function updateDamageUI(){const idx=$('damage-final').checked?motion.samples-1:Math.floor(time/motion.dt_s);if(idx!==lastSummary){const modal=[0,0,0,0,0];if(spatialSites?.mesh_coverage){for(const p of catalog.parcels){if(!spatialSites.mesh_coverage.relative[p.index])continue;const row=spatialSites.cases[scenario.id].damage_row[p.index];if(row>=0)modal[damageAtlases[scenario.id][(row*motion.samples+idx)*4]]++;}}else if(spatialSites){for(let row=0;row<damageRows;row++)modal[damageAtlases[scenario.id][(row*motion.samples+idx)*4]]++;}else{for(let p=0;p<24;p++)modal[damageAtlases[scenario.id][(p*motion.samples+idx)*4]]+=profileCounts[p];}const destructionTotals=destruction.cases[scenario.id].totals;const without=spatialSites?.mesh_coverage?.ground_only_parcels??(catalog.parcels.length-catalog.parcels_with_response);$('damage-summary').textContent=($('damage-final').checked?'Final: ':'Hasta este instante: ')+modal.map((n,i)=>names[i]+': '+n).join(' · ')+'. '+without+' predios sin perfil original. Recuento del inventario original; las huellas auxiliares se animan por separado. Realización visual final: '+destructionTotals.cladding.toLocaleString('es')+' con desprendimientos potenciales, '+destructionTotals.extensive.toLocaleString('es')+' fallas extensas o parciales y '+destructionTotals.complete_realization+' derrumbes completos ilustrativos.';lastSummary=idx;}
 if(!selected)return;const detailKey=selected.id+'-'+scenario.id+'-'+String($('damage-final').checked)+'-'+idx;if(detailKey===lastDamageDetail)return;lastDamageDetail=detailKey;const value=damageAt(selected.profile);$('damage-probabilities').replaceChildren();$('damage-comparison').replaceChildren();if(!value){const p=document.createElement('p');p.className='damage-warning';p.textContent='Sin daño asignado: faltan pisos utilizables.';$('damage-probabilities').append(p);return;}
 const title=document.createElement('p');title.className='damage-caption';title.textContent='Estado más probable: '+names[value.state];const note=document.createElement('p');note.className='small';note.textContent=value.typology+' supuesto · deriva media acumulada '+(value.drift*100).toFixed(3)+' %';$('damage-probabilities').append(title,note);
 value.probabilities.forEach((v,i)=>{const row=document.createElement('div');row.className='probability-row';const label=document.createElement('span'),bar=document.createElement('progress'),n=document.createElement('span');label.textContent=i===0?'Sin daño':names[i];bar.max=1;bar.value=v;bar.style.accentColor=colors[i];n.textContent=(v*100).toFixed(1)+' %';row.append(label,bar,n);$('damage-probabilities').append(row);});
 const caption=document.createElement('p');caption.className='small';caption.textContent='Comparación final del mismo predio';$('damage-comparison').append(caption);for(const s of motion.scenarios){const d=damageAt(selected.profile,s.id,true),card=document.createElement('div');card.className='damage-card';const title=document.createElement('strong');title.textContent=s.label+': '+names[d.state];const p=document.createElement('div');p.textContent='P(moderado o mayor) '+(d.probabilities.slice(2).reduce((a,b)=>a+b,0)*100).toFixed(1)+' % · deriva media '+(d.drift*100).toFixed(3)+' %';card.append(title,p);$('damage-comparison').append(card);}}
function createScene(){C.Ion.defaultAccessToken='';viewer=new C.Viewer('viewport',{...(mobileAR?{contextOptions:{webgl:{alpha:true}},orderIndependentTranslucency:false,msaaSamples:1}:{}),baseLayer:false,baseLayerPicker:false,geocoder:false,timeline:false,animation:false,homeButton:false,sceneModePicker:false,navigationHelpButton:false,fullscreenButton:false,infoBox:false,selectionIndicator:false,requestRenderMode:false,shadows:false,shouldAnimate:false});viewer.useBrowserRecommendedResolution=false;viewer.resolutionScale=Math.min(mobileAR?1.25:1.5,2.0/(devicePixelRatio||1),Math.sqrt(mobileAR?4200000:5400000/Math.max(1,innerWidth*innerHeight))/(devicePixelRatio||1));viewer.scene.globe.depthTestAgainstTerrain=true;viewer.scene.globe.enableLighting=false;viewer.scene.skyAtmosphere.show=true;viewer.scene.fog.enabled=true;viewer.scene.globe.baseColor=C.Color.fromCssColorString('#8c9c7e');viewer.scene.screenSpaceCameraController.minimumZoomDistance=35;viewer.scene.screenSpaceCameraController.maximumZoomDistance=300000;viewer.camera.percentageChanged=.04;viewer.camera.moveStart.addEventListener(()=>{cameraMoving=true;});viewer.camera.moveEnd.addEventListener(()=>{cameraMoving=false;lodRetries=0;scheduleLod();if(!playing&&shader)update();});viewer.scene.renderError.addEventListener((scene,error)=>{errorCount++;$('status').textContent='Error de renderizado: '+error.message;});
 if(!mobileAR&&!kn)void window.RiobambaBackground.connect(viewer,C);
 if(kn){
  const scene=viewer.scene;
  scene.globe.show=false;scene.fog.enabled=false;scene.backgroundColor=C.Color.fromCssColorString('#132733');
  for(const item of [scene.sun,scene.moon,scene.skyBox,scene.skyAtmosphere])if(item)item.show=false;
 }
 const origin=C.Cartesian3.fromDegrees(...geo.origin_wgs84,geo.ellipsoidal_origin_m);if(!mobileAR)photographicDetail(C,viewer,origin,()=>quality);
 anchorMatrix=C.Transforms.eastNorthUpToFixedFrame(origin);inverseAnchor=C.Matrix4.inverseTransformation(anchorMatrix,new C.Matrix4());movingMatrix=C.Matrix4.clone(anchorMatrix);
}
async function initViewer(){
 if(!viewer)createScene();
 shaderSource();debris=new IllustrativeDebris(C,viewer,lesionMeta,response);collapseDust=new CollapseDust(C,viewer);damageOverview=new PilotDamageOverview(C,viewer.scene);panoramaCollapse=new PanoramaCollapse(C,viewer,panoramaManifest);impactDust=new ImpactDust(C,viewer);
 if(!mobileAR&&!kn&&C.ClippingPolygonCollection.isSupported(viewer.scene)){const rings=geo.mesh_footprint_parts_wgs84??[geo.mesh_footprint_wgs84];meshClipping=new C.ClippingPolygonCollection({polygons:rings.map(ring=>new C.ClippingPolygon({positions:C.Cartesian3.fromDegreesArray(ring.slice(0,-1).flat())}))});}
 if(!mobileAR&&!kn)void C.ArcGISTiledElevationTerrainProvider.fromUrl('https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer',{credit:'Esri World Elevation · fuentes mundiales de elevación'}).then(provider=>{viewer.terrainProvider=provider;terrainReady=true;$('terrain-status').textContent='Cesium · relieve 3D Esri World Elevation activo. Alturas de la malla convertidas EGM96 → elipsoide.';provider.errorEvent.addEventListener(error=>{terrainError=String(error.message??error);$('terrain-status').textContent='Relieve 3D con errores de carga: '+terrainError;});}).catch(error=>{terrainError=error.message;$('terrain-status').textContent='No se cargó el relieve 3D. Fondo elipsoidal temporal: '+error.message;});
 if(mobileAR){
  const {mountPilot}=await import('./piloto-ra.js?v=1');
  const [x,y,x2,y2]=catalog.bounds_local_m;
  startAR=mountPilot(C,viewer,Math.max(x2-x,y2-y),fromLocal((x+x2)/2,(y+y2)/2,20),lookAt,pause);
  new ResizeObserver(scheduleLod).observe($('viewport'));
  return;
 }
 viewer.screenSpaceEventHandler.setInputAction(event=>{if(!viewer.scene.pickPositionSupported)return;const picked=viewer.scene.pick(event.position);if(picked?.primitive?.__node==null)return;const world=viewer.scene.pickPosition(event.position);if(!world)return;const cart=C.Cartographic.fromCartesian(world),utm=window.proj4('EPSG:4326','EPSG:32717',[C.Math.toDegrees(cart.longitude),C.Math.toDegrees(cart.latitude)]);const local=C.Matrix4.multiplyByPoint(C.Matrix4.inverseTransformation(movingMatrix,new C.Matrix4()),world,new C.Cartesian3());
 const {x,y}=local, candidate=parcelAt(x,y),m=inferredMesh;
 const col=Math.floor(x-m.west),line=Math.floor(m.north-y),cell=line*m.width+col;
 const hit=col>=0&&line>=0&&col<m.width&&line<m.height?(m.grid[cell]||m.planes[m.edgeGrid[cell]-1]?.[0]):0;
 if(candidate)selectParcel(candidate);
 roofPick=hit?catalog.parcels.length+hit-1:null;
 if(!candidate)selected=null;
 lastUiPaint=-Infinity;update();},C.ScreenSpaceEventType.LEFT_CLICK);if(!kn)cameraCity();new ResizeObserver(scheduleLod).observe($('viewport'));}
function fromLocal(e,n,up){const [lon,lat]=window.proj4('EPSG:32717','EPSG:4326',[e+catalog.origin_utm_m[0],n+catalog.origin_utm_m[1]]);return C.Cartesian3.fromDegrees(lon,lat,geo.ellipsoidal_origin_m+up);}
function lookAt(center,range,pitch=-45,heading=0){viewer.camera.lookAt(center,new C.HeadingPitchRange(C.Math.toRadians(heading),C.Math.toRadians(pitch),range));viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);scheduleLod();}
function openPilotGrid(params){
 const grid=$('sector-grid'),output=$('sector-report');
 if(!grid||mobileAR||kn)return;
 pilotData('datos/revision-16.json?v=30').then(r=>r.json()).then(rows=>{
  for(const row of rows){
   const button=document.createElement('button');
   button.type='button';button.textContent=String(row.sector).padStart(2,'0');
   button.setAttribute('aria-label','Ver sector '+row.sector);
   button.setAttribute('aria-pressed','false');
   button.onclick=()=>{
    for(const b of grid.children)b.setAttribute('aria-pressed',String(b===button));
    const [x,y]=row.center;
    lookAt(fromLocal(x,y,18),620,-64,40.887);
    const n=v=>v.toLocaleString('es-EC');
    output.textContent='Sector '+button.textContent+' · '+n(row.ha)+' ha cubiertas. '+n(row.fronts)+' frentes revisados y '+n(row.joins)+' juntas corregidas. Huellas con respuesta en bajo, medio y alto: '+n(row.bajo)+' de '+n(row.footprints)+'.';
    if(row.unmatched.length)output.textContent+=' Sin vínculo suficiente: '+row.unmatched.join(', ')+'.';
   };
   grid.append(button);
   if(Number(params.get('sector'))===row.sector){
    grid.closest('details').open=true;
    button.click();
   }
  }
 }).catch(()=>{output.textContent='No se pudo cargar el resumen. Consulta la tabla descargable.';});
}
function platformCamera(which=0){
 if(which===1)return lookAt(fromLocal(-163.31,73.66,20.96),89,-20,40.42);
 if(which===2)return lookAt(fromLocal(384.87,-481.06,15.97),67,-19,40.9);
 // Fit the actual perimeter in perspective, including the near edge and rooftops.
 const canvas=viewer.scene.canvas;
 const aspect=Math.max(.1,canvas.clientWidth/Math.max(1,canvas.clientHeight));
 const tanY=Math.tan(viewer.camera.frustum.fovy/2),tanX=tanY*aspect;
 const pitch=C.Math.toRadians(aspect>2?35:aspect>1.3?48:68);
 const sin=Math.sin(pitch),cos=Math.cos(pitch);
 const [x,y,X,Y]=kn.bounds[0],cx=(x+X)/2,cy=(y+Y)/2;
 let best;
 for(let heading=-90;heading<=90;heading+=5){
  const a=C.Math.toRadians(heading),c=Math.cos(a),s=Math.sin(a);
  let left=-Infinity,right=Infinity,top=-Infinity,bottom=Infinity;
  for(const poly of kn.rings)for(const [px,py] of poly[0]){
   const h=(px-cx)*c-(py-cy)*s,forward=(px-cx)*s+(py-cy)*c;
   for(const z of [-20,42]){
    const v=forward*sin+z*cos,d=forward*cos-z*sin;
    left=Math.max(left,h-d*tanX*.93);right=Math.min(right,h+d*tanX*.93);
    top=Math.max(top,v-d*tanY*.88);bottom=Math.min(bottom,v+d*tanY*.88);
   }
  }
  const distance=Math.max((left-right)/(2*tanX*.93),(top-bottom)/(2*tanY*.88));
  const u=(left+right)/2,v=(top+bottom)/2;
  if(!best||distance<best.distance)best={distance,heading,e:cx+u*c+v*sin*s,n:cy-u*s+v*sin*c,z:20+v*cos};
 }
 lookAt(fromLocal(best.e,best.n,best.z),best.distance,-C.Math.toDegrees(pitch),best.heading);
}
function cameraCity(){if(kn)return platformCamera();lookAt(fromLocal(0,0,25),Math.max(catalog.bounds_local_m[2]-catalog.bounds_local_m[0],catalog.bounds_local_m[3]-catalog.bounds_local_m[1])*1.9,-52,0);}
function cameraRegional(){lookAt(C.Cartesian3.fromDegrees(-78.70,-1.60,3200),65000,-32,5);}
function focusParcel(p){quality='alto';$('quality').value=quality;scheduleLod();lookAt(fromLocal(p.center[0],p.center[1],p.ground_y+(p.floors??2)*1.5),72,-19,0);}
async function demonstrateCollapse(){
 wholePilotPlayback=false;
 const center=selected?.center??[0,0];
 if(!['fuerte','historico'].includes(scenario.id)){if(!await chooseCase('fuerte'))return;}else pause();
 let best=null,distance=Infinity;
 const visible=new Set(visibleIds.flatMap(id=>[...(cache.get(id)?.structureIds??[])]));
 const candidates=inferredMesh.rows.map((row,i)=>({row,id:catalog.parcels.length+i})).filter(({row})=>!kn||kn.inside(row[7],row[8]));
 const available=candidates.filter(candidate=>visible.has(candidate.id));
 (available.length?available:candidates).forEach(({row,id})=>{
  const d=Math.hypot(row[7]-center[0],row[8]-center[1]);
  if(d<distance){distance=d;best={id,x:row[7],y:row[8],ground:row[1],height:row[2],family:row[0]%3};}
 });
 if(!best)return;
 collapseDemo=best.id;demoStart=4;
 demonstration={...best,partial:demoStart,complete:demoStart+1.7};
 demoPending=true;demoRequestedAt=performance.now();time=0;$('collapse').checked=true;$('debris').checked=true;
 quality='alto';$('quality').value=quality;
 lookAt(fromLocal(best.x,best.y,best.ground+best.height*.4),Math.max(58,best.height*3),-22,20);
 $('status').textContent='Preparando demostración de derrumbe de una estructura supuesta…';
 update();
}
function focusScenarioCollapse(){
 if(collapseTourIndex<0){
  const owners=new Set(Object.keys(facadeManifest?.edges??{}).map(edge=>catalog.parcels.length+inferredMesh.planes[Number(edge)-1][0]-1));
  const camera=C.Matrix4.multiplyByPoint(inverseAnchor,viewer.camera.positionWC,new C.Cartesian3());
  const distance=event=>Math.hypot(event[7]-camera.x,event[8]-camera.y);
  collapseTour=destruction.cases[scenario.id].events
   .filter(event=>event[4]>=0&&event[0]>=catalog.parcels.length)
   .sort((a,b)=>Number(owners.has(b[0]))-Number(owners.has(a[0]))||distance(a)-distance(b));
  if(!collapseTour.length){
   $('status').textContent='La muestra de este escenario no incluye derrumbes completos. Selecciona otro escenario para recorrer los casos.';
   return;
  }
 }
 pause();collapseDemo=-1;demonstration=null;demoPending=false;
 wholePilotPlayback=false;
 collapseTourIndex=(collapseTourIndex+1)%collapseTour.length;
 const [id,,,,full,,,east,north,base,height]=collapseTour[collapseTourIndex];
 const label='Derrumbe ilustrativo '+(collapseTourIndex+1)+' de '+collapseTour.length;
 destructionFocus={id,time:Math.max(0,full-3.8),requested:performance.now(),label};
 $('scenario-collapse').textContent=collapseTour.length>1?'Siguiente derrumbe':'Volver a ver el derrumbe';
 time=destructionFocus.time;$('collapse').checked=true;$('debris').checked=true;$('damage-final').checked=false;
 quality='alto';$('quality').value=quality;
 lookAt(fromLocal(east,north,base+height*.4),Math.max(60,height*3),-21,20);
 update();$('status').textContent='Preparando vista · '+label;
}
function ringContains(r,x,y){let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
function parcelAt(x,y){return catalog.parcels.find(p=>p.rings.some(r=>ringContains(r,x,y)));}
function tile(id){
 const existing=cache.get(id);
 if(existing){existing.used=performance.now();return Promise.resolve(existing);}
 if(tileLoads.has(id))return tileLoads.get(id);
 const task=loadTile(id).finally(()=>tileLoads.delete(id));
 tileLoads.set(id,task);
 return task;
}
async function meshResource(path,retry=false){
 if(kn&&!retry&&path.startsWith('t/'))return pilotLibrary.pinnedAsset(path,()=>readMesh(path,false));
 return readMesh(path,retry);
}
async function readMesh(path,retry){
 const storage=await openStore(meshFiles);
 const key=meshKey(path);
 const photo=path.startsWith('t/');
 if(storage&&!retry){
  try{
   const saved=await storage.match(key);
   if(saved){
    if(!photo||saved.headers.get('X-Pilot-Photo')==='1'||await validPhoto(await saved.clone().blob()))return saved;
    await storage.delete(key);retry=true;
   }
  }catch(_){}
 }
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await dataResponse(path,{signal:controller.signal,cache:retry?'reload':'force-cache'});
  const blob=await response.blob();
  if(photo&&!await validPhoto(blob)){
   if(!retry)return readMesh(path,true);
   throw Error('Fotografía incompleta: '+path);
  }
  if(storage&&!(kn&&path.startsWith('b/'))){
   const write=storage.put(key,new Response(blob,{headers:{'Content-Type':blob.type,...(photo?{'X-Pilot-Photo':'1'}:{})}})).catch(()=>{});
   if(kn)await write;
  }
  return new Response(blob,{headers:{'Content-Type':blob.type}});
 }finally{clearTimeout(timer);}
}
function prepareTile(id){
 return retain(preparedTiles,id,async()=>{
  const [gltfResponse,textureResponse]=await Promise.all([
   meshResource('m/'+id+'.gltf'),meshResource('t/'+id+'.jpg')
  ]);
  const gltf=await gltfResponse.json();
  if(gltf.buffers?.length!==1||gltf.images?.length!==1||gltf.extensionsUsed?.some(e=>e!=='KHR_materials_unlit'))throw Error('Formato de sector incompatible');
  const structureIds=new Set();
  const node=nodes.get(id),[east,,south]=node.center;
  const nearFacade=Math.hypot(east-699,-south-377)<node.radius+25;
  const photo=await textureResponse.blob().then(async blob=>{
    const original=new Blob([blob],{type:'image/jpeg'});
    if(kn)return original;
    const restored=await restoredTexture(id,original);
    return restored===original||await validPhoto(restored)?restored:original;
  });
  const store=kn?await openStore(geometryFiles):null;
  const key=geometryKey(id,reconstructedFacade,roofReferenceCoverage);
  if(store)try{
   const saved=await store.match(key);
   if(saved){
    const ids=JSON.parse(saved.headers.get('X-Pilot-Ids'));
    const binary=await saved.blob();
    if(binary.size>0&&binary.size%96===0&&Array.isArray(ids))
     return {template:JSON.stringify(gltf),binary,photo,structureIds:new Set(ids)};
   }
  }catch(_){}
  const bufferResponse=await meshResource('b/'+id+'.bin');
  const geometry=await bufferResponse.arrayBuffer().then(buffer=>{
    if(buffer.byteLength!==gltf.buffers[0].byteLength)throw Error('Geometría incompleta en '+id);
    const assigned=assignInferredMotion(buffer,structureIds,inferredMesh,catalog.parcels.length,facadeReference);
    const key=(roofReferenceCoverage?'sector-revision6-':'sector-sin-cubiertas-revision6-')+(nearFacade?(reconstructedFacade?'frentes-v1-':'sin-frentes-'):'')+id;
    const [targetEast,targetNorth]=orangeRoofView.center;
    const orangeRoof=Math.hypot(east-targetEast,-south-targetNorth)<node.radius+13;
    return rectifyMesh(key,nearFacade?removeReplacedFacade(assigned):assigned,{stride:8,orangeRoof,transient:!!kn});
   });
  // Recompute levels after rectifying geometry, including cached tiles.
  const vertices=new Float32Array(geometry);
  for(let k=0;k<vertices.length;k+=8){
   const row=inferredMesh.rows[vertices[k+7]-catalog.parcels.length];
   if(row)vertices[k+6]=floorLevel(row[0],vertices[k+2]-row[1],row[2]);
  }
  const encoded=encodeFacadeEdges(geometry);
  let binary=new Blob([encoded],{type:'application/octet-stream'});
  if(store)try{
   await store.put(key,new Response(binary,{headers:{'X-Pilot-Ids':JSON.stringify([...structureIds])}}));
   const disk=await store.match(key);
   if(disk)binary=await disk.blob();
  }catch(_){/* The in-tab blob remains usable even if storage is full. */}
  return {template:JSON.stringify(gltf),binary,photo,structureIds};
 });
}
async function loadTile(id){
 let model;
 const urls=[];
 function objectURL(blob){
  const url=URL.createObjectURL(blob);
  urls.push(url);
  return url;
 }
 try{
  const {template,binary,photo,structureIds}=await prepareTile(id);
  const gltf=JSON.parse(template);
  gltf.buffers[0].byteLength=binary.size;
  gltf.bufferViews[0].byteLength=binary.size;
  for(const accessor of gltf.accessors)accessor.count=binary.size/32;
  gltf.buffers[0].uri=objectURL(new Blob([bindElevatedFaces(await binary.arrayBuffer(),structureIds,inferredMesh,catalog.parcels.length)],{type:"application/octet-stream"}));
  let surface=photo;
  if(kn){
   const enhanced=await restoredTexture(id,photo);
   if(enhanced!==photo&&await validPhoto(enhanced))surface=enhanced;
  }
  gltf.images[0].uri=objectURL(surface);
  model=await C.Model.fromGltfAsync({url:objectURL(new Blob([JSON.stringify(gltf)],{type:'model/gltf+json'})),basePath:location.href,modelMatrix:movingMatrix,customShader:shader,upAxis:C.Axis.Z,forwardAxis:C.Axis.X,allowPicking:true,cull:true,incrementallyLoadTextures:false,enableDebugWireframe:false});
  model.__node=id;
  model.show=false;
  viewer.scene.primitives.add(model);
  await new Promise((resolve,reject)=>{
   if(model.ready){resolve();return;}
   let removeReady,removeError;
   const cleanup=()=>{clearTimeout(timeout);removeReady?.();removeError?.();};
   const timeout=setTimeout(()=>{cleanup();reject(Error('Tiempo de carga excedido: sector '+id));},45000);
   removeReady=model.readyEvent.addEventListener(()=>{cleanup();resolve();});
   removeError=model.errorEvent.addEventListener(error=>{cleanup();reject(error);});
  });
  urls.forEach(u=>URL.revokeObjectURL(u));photoFilter(model,viewer.scene);
  const entry={model,anchors:kn?.anchors[id]??[],anchorsReady:!!kn,structureIds,radius:nodes.get(id).radius,vertices:nodes.get(id).vertices,used:performance.now()};
  entry.bytes=(model.statistics?.texturesByteLength||photo.size*8)+(model.statistics?.geometryByteLength||binary.size);
  cache.set(id,entry);
  return entry;
 }catch(error){
  urls.forEach(u=>URL.revokeObjectURL(u));if(model)viewer.scene.primitives.remove(model);
  throw error;
 }
}
function loadVisibleAnchors(id){
 const entry=cache.get(id);
 if(anchorLoads>=2||!entry||entry.anchorsLoading||entry.anchorsReady||entry.anchorsFailed)return;
 entry.anchorsLoading=true;anchorLoads++;
 void meshResource('a/'+id+'.json').then(r=>r.json()).then(data=>{
  if(data){entry.anchors=kn?data.anchors.filter(a=>kn.inside(...a.position)):data.anchors;entry.anchorsReady=true;}
 }).catch(()=>{entry.anchorsFailed=true;}).finally(()=>{entry.anchorsLoading=false;anchorLoads--;});
}
function desiredTiles(){const cam=viewer.camera,frustum=cam.frustum,culling=frustum.computeCullingVolume(cam.positionWC,cam.directionWC,cam.upWC),h=quality==='alto'?Math.max(viewer.scene.canvas.clientHeight,viewer.scene.canvas.height):viewer.scene.canvas.clientHeight,localDistance=C.Cartesian3.distance(cam.positionWC,fromLocal(0,0,25)),wide=localDistance>2800,threshold=mobileAR?220:quality==='alto'?(wide?(kn?108:145):(kn?68:85)):quality==='rapido'?600:170,maxDepth=quality==='rapido'?4:12,budget=mobileAR?1150000:quality==='alto'?(wide?2400000:6400000):quality==='rapido'?900000:3200000,limit=mobileAR?48:quality==='alto'?(wide?(kn?118:80):(kn?220:185)):110;
 function info(id,depth){const n=nodes.get(id),sc=n.source_center,N=geo.nodes[id]??geo.geoid_undulation_at_origin_m,center=C.Cartesian3.fromDegrees(sc[0],sc[1],sc[2]+N),radius=n.radius+15,visible=culling.computeVisibility(new C.BoundingSphere(center,radius))!==C.Intersect.OUTSIDE,distance=Math.max(15,C.Cartesian3.distance(cam.positionWC,center)-radius*.35),fovy=frustum.fovy??C.Math.toRadians(55),pixels=radius*h/(Math.tan(fovy/2)*distance);const eyeVector=C.Cartesian3.subtract(center,cam.positionWC,new C.Cartesian3());
 const length=Math.max(.01,C.Cartesian3.magnitude(eyeVector));
 const alignment=C.Cartesian3.dot(eyeVector,cam.directionWC)/length;
 const onAxis=alignment>0&&length*Math.sqrt(Math.max(0,1-alignment*alignment))<radius+distance*.16;
 const priority=kn&&!visible?0:pixels*(onAxis?2.4:1)*(distance<180?1.45:1);
 return {id,depth,visible,pixels,priority,vertices:n.vertices};}
 const cut=new Map([[catalog.root,info(catalog.root,0)]]);let total=nodes.get(catalog.root).vertices;for(let step=0;step<1500;step++){const candidates=[...cut.values()].filter(c=>!c.blocked&&c.depth<maxDepth&&c.visible&&(quality==='alto'?c.priority:c.pixels)>threshold&&nodes.get(c.id).children.length).sort((a,b)=>b.priority-a.priority);if(!candidates.length)break;const best=candidates[0],children=nodes.get(best.id).children.map(id=>info(id,best.depth+1)).filter(c=>kn||c.visible),added=children.reduce((s,c)=>s+c.vertices,0);if(!children.length){best.blocked=true;continue;}if((total-best.vertices+added>budget||cut.size-1+children.length>limit)&&children.length>1){best.blocked=true;continue;}cut.delete(best.id);for(const c of children)cut.set(c.id,c);total+=added-best.vertices;}return [...cut.values()].sort((a,b)=>b.priority-a.priority).map(c=>c.id);}
function scheduleLod(){lodQueued=true;lodVersion++;lodRequestedAt=performance.now();}
function showCoverage(ids){
 const ordered=[...ids].sort((a,b)=>a-b);
 if(kn&&ordered.length&&!firstViewDone)endFirstView();
 if(ordered.join(',')===visibleIds.join(','))return;
 const active=new Set(ordered);
 // One disjoint hierarchy cut: never display a parent with a descendant.
 for(const id of visibleIds){if(!active.has(id))cache.get(id).model.show=false;}
 for(const id of ordered){const entry=cache.get(id);entry.model.show=true;entry.model.modelMatrix=movingMatrix;entry.used=performance.now();}
 visibleIds=ordered;
 revealPilot();
 if(mobileAR&&ordered.length){
  $('loading').hidden=true;

 }
 if(meshClipping&&!viewer.scene.globe.clippingPolygons)viewer.scene.globe.clippingPolygons=meshClipping;
 update();
}
// Preserve the previous disjoint cut in each unfinished branch. A new
// sibling must not demote all ready descendants back to the root texture.
function detailCoverage(id,needed,targets,previous){
 if(!needed.has(id))return [];
 if(!targets.has(id)){
  const children=nodes.get(id).children.filter(child=>needed.has(child));
  const parts=children.map(child=>detailCoverage(child,needed,targets,previous));
  if(children.length&&parts.every(part=>part!==null))return parts.flat();
  if(!kn&&previous.has(id)&&!previous.get(id).includes(id)){
   const ready=parts.flat().filter(v=>v!==null);
   if(ready.length)return ready;
  }
 }
 if(targets.has(id)&&cache.has(id))return [id];
 if(previous.has(id))return previous.get(id);
 return cache.has(id)?[id]:null;
}
function releaseHiddenModels(protectedIds){
 if(mobileAR)return;
 const budget=(navigator.deviceMemory<=4?256:512)*1024*1024;
 let bytes=0;
 for(const entry of cache.values())bytes+=entry.bytes;
 if(bytes<=budget)return;
 const visible=new Set(visibleIds);
 for(const [id,entry] of [...cache].sort((a,b)=>a[1].used-b[1].used)){
  if(bytes<=budget)break;
  if(id===catalog.root||visible.has(id)||protectedIds.has(id))continue;
  viewer.scene.primitives.remove(entry.model);
  bytes-=entry.bytes;cache.delete(id);
 }
}
function detailReady(){
 if(mobileAR){
  // Release old GPU models only after a complete replacement is visible.
  if(cache.size>96){
   for(const [id,entry] of [...cache].sort((a,b)=>a[1].used-b[1].used)){
    if(cache.size<=80)break;
    if(visibleIds.includes(id)||id===catalog.root)continue;
    viewer.scene.primitives.remove(entry.model);
    cache.delete(id);
   }
  }
 }
 $('extent-badge').textContent=kn?'K · Ñ PARCIAL':'CORRECCIÓN VISUAL INTENSIVA';
 $('tiles-info').textContent=visibleIds.length+' sectores · '+visibleIds.reduce((sum,id)=>sum+cache.get(id).vertices,0).toLocaleString('es')+' vértices · '+cache.size+' sectores conservados. '+[...facadeGroups.values()].filter(g=>g.active).reduce((n,g)=>n+g.definition.edges.length,0).toLocaleString('es')+' frentes reconstruidos activos.';
}
async function refreshLod(){
 if(lodBusy||!catalog||cameraMoving)return;
 lodBusy=true;lodQueued=false;
 const version=lodVersion,wanted=desiredTiles(),targets=new Set(wanted),needed=new Set();
 if(wanted.every(id=>cache.has(id))){
  showCoverage(wanted);detailedVersion=version;detailReady();lodBusy=false;return;
 }
 // Queue complete ancestor branches first. Previously loaded models are reused.
 for(const id of wanted){let current=id;while(current!==undefined){needed.add(current);if(current===catalog.root)break;current=parents.get(current);}}
 function publish(){
  if(version!==lodVersion||cameraMoving)return;
  const previous=new Map();
  for(const visible of visibleIds){
   for(let ancestor=visible;ancestor!==undefined;ancestor=parents.get(ancestor)){
    if(!previous.has(ancestor))previous.set(ancestor,[]);
    previous.get(ancestor).push(visible);
    if(ancestor===catalog.root)break;
   }
  }
  const coverage=detailCoverage(catalog.root,needed,targets,previous);
  if(coverage?.length){
   if(firstViewModel?.ready&&coverage.length===1&&coverage[0]===catalog.root&&completed<pending.length&&!overviewPending)return;
   showCoverage(coverage);
  }
 }
 const depth=id=>{let level=0;while(id!==catalog.root&&parents.has(id)){level++;id=parents.get(id);}return level;};
 const pending=[...needed].filter(id=>!cache.has(id)).sort((a,b)=>depth(a)-depth(b));
 if(kn&&wanted.length){
  const near=new Set([...nodes.get(catalog.root).children,...wanted.slice(0,2)]);
  pending.sort((a,b)=>Number(near.has(b))-Number(near.has(a)));
 }
 let next=0,completed=0;
 const errors=[];
 try{
  publish();
  if(!pending.length){detailReady();return;}
  $('extent-badge').textContent=kn?'K · Ñ PARCIAL':'CONSERVANDO SECTORES CARGADOS';
  $('tiles-info').textContent=kn&&allAssetsReady?'Dibujando sectores desde la memoria local…':'Preparando '+pending.length+' sectores nuevos.';
  await Promise.all([0,1,2,3].map(async()=>{
   while(next<pending.length&&version===lodVersion){
    const id=pending[next++];try{await tile(id);publish();}catch(error){errors.push(error);}
    completed++;
    if(version===lodVersion)$('tiles-info').textContent=(kn&&allAssetsReady?'Dibujando sectores locales: ':'Sectores nuevos: ')+completed+' / '+pending.length+' · '+cache.size+' conservados. La cobertura visible se mantiene.';
   }
  }));
  if(version!==lodVersion){lodQueued=true;return;}
  if(wanted.every(id=>cache.has(id))){
   if(kn){showCoverage(wanted);detailedVersion=version;}else publish();detailReady();lodRetries=0;
   if(lodRetryTimer){clearTimeout(lodRetryTimer);lodRetryTimer=null;}
  }else{
   $('extent-badge').textContent=kn?'K · Ñ PARCIAL':'COBERTURA CARGADA CONSERVADA';
   $('tiles-info').textContent=visibleIds.length+' sectores visibles · '+cache.size+' conservados. '+(errors.length?'Hay sectores pendientes de reintento.':'Preparando detalle adicional.');
   if(mobileAR&&!visibleIds.length&&lodRetries>=2){
    $('error').textContent='No se pudo cargar el piloto. Recarga la página con una conexión estable.';
    document.querySelector('.spinner').style.display='none';
   }
   if(kn&&allAssetsReady&&!visibleIds.length&&lodRetries>=2)$('loading-title').textContent='Reintentando la descarga de la malla fotográfica…';
   if(lodRetries<5||(kn&&!visibleIds.length)){
    clearTimeout(lodRetryTimer);
    lodRetries++;
    lodRetryTimer=setTimeout(()=>{lodRetryTimer=null;scheduleLod();},Math.min(20000,1500*2**(lodRetries-1)));
   }
  }
 }catch(error){$('tiles-info').textContent='Se conserva la cobertura disponible: '+error.message;}
 finally{releaseHiddenModels(version===lodVersion?targets:new Set());lodBusy=false;}
}
let roofPick=null;function selectParcel(p){roofPick=null;selected=p;$('selected-title').textContent=p.id+' · manzana '+p.block;$('focus').disabled=false;$('properties').replaceChildren();for(const [k,v] of [['Capa',p.layer==='plataforma_k'?'Plataforma K':'Plataforma Ñ'],['Pisos catastrales',p.floors??'Sin dato utilizable'],['Suelo preliminar',spatialSites?.sites[p.index]?.profile_nec??'Sin zonificacion'],['Vs30 estimado',spatialSites?.sites[p.index]?.vs30_estimated_m_s?spatialSites.sites[p.index].vs30_estimated_m_s+' m/s':'Indeterminado'],['Respuesta supuesta',p.family??'Sin asignar'],['Período E / N',p.profile>=0?p.period_e_s.toFixed(2)+' / '+(p.period_e_s*1.18).toFixed(2)+' s':'—'],['Daño: tipo supuesto',p.profile<0?'Sin asignar':p.floors<=3?'C1L · bajo código':p.floors<=7?'C1M · bajo código':'C1H · bajo código']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;$('properties').append(dt,dd);}$('selected-note').textContent=p.profile>=0?'Tipología y fragilidad supuestas. Las probabilidades no acreditan el daño real ni la seguridad del inmueble.':'Sin pisos registrados. Las superficies elevadas vinculadas a huellas auxiliares utilizan una tipología estimada.';if(spatialSites?.sites[p.index]?.vs30_estimated_m_s===null)$('selected-note').textContent+=' Suelo indeterminado: movimiento calculado con referencia D250, no asignacion geotecnica.';if(spatialSites?.mesh_coverage&&!spatialSites.mesh_coverage.present[p.index])$('selected-note').textContent+=' Este predio no tiene geometria en la malla detallada disponible.';if(outline)viewer.entities.remove(outline);const positions=p.rings[0].map(([e,n])=>fromLocal(e,n,p.ground_y+.5));outline=viewer.entities.add({polyline:{positions,width:2,material:C.Color.GOLD,depthFailMaterial:C.Color.GOLD,clampToGround:false}});update();}
function find(){const query=$('search').value.trim().toUpperCase();if(!query)return;const pool=kn?catalog.parcels.filter(p=>kn.inside(...p.center)):catalog.parcels;const exact=pool.find(p=>p.id===query),matches=exact?[exact]:pool.filter(p=>p.id.includes(query)).slice(0,40);$('matches').replaceChildren();if(!matches.length){$('selected-note').textContent='Sin coincidencias para ese identificador.';return;}for(const p of matches){const o=document.createElement('option');o.value=p.index;o.textContent=p.id+' · '+(p.floors??'?')+' pisos';$('matches').append(o);}$('matches').hidden=matches.length<2;selectParcel(matches[0]);focusParcel(matches[0]);}
function drawTrace(){const canvas=$('trace'),w=canvas.clientWidth,h=110;if(!w)return;const scale=Math.min(devicePixelRatio,2);if(canvas.width!==Math.round(w*scale)){canvas.width=Math.round(w*scale);canvas.height=h*scale;}const ctx=canvas.getContext('2d');ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);if(!selected||selected.profile<0)return;const key=scenario.id+'-'+selected.id;let trace=traces.get(key);if(!trace){const e=[],n=[];let bound=.005;for(let i=0;i<motion.samples;i++){const u=response(selected.profile,selected.floors,i*motion.dt_s).map(v=>v*sitePga(selected.index)/scenario.pga_g);e.push(u[0]);n.push(u[1]);bound=Math.max(bound,Math.abs(u[0]),Math.abs(u[1]));}trace={e,n,bound};traces.set(key,trace);}for(const [a,color] of [[trace.e,'#8ed9c7'],[trace.n,'#ebc192']]){ctx.strokeStyle=color;ctx.beginPath();a.forEach((v,i)=>{const x=27+(w-35)*i/(a.length-1),y=55-v/trace.bound*35;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();}const x=27+(w-35)*time/motion.duration_s;ctx.strokeStyle='#f4f4f4';ctx.beginPath();ctx.moveTo(x,12);ctx.lineTo(x,97);ctx.stroke();ctx.fillStyle='#acbbc4';ctx.font='9px Segoe UI';ctx.fillText('±'+(trace.bound*100).toFixed(1)+' cm · E / N',3,10);}
function download(name,value,type='application/json'){const blob=new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportState(){update();const s={kind:'cesium_original_mesh_conditional_damage',scientific_approval:false,integral:false,scenario:scenario.id,time_s:time,temporal_method:motion.temporal_method,spatial_excitation:motion.spatial_excitation,propagation_computed:false,selected_ground_model_m:selected?localGround(selected.index):null,amplification:amp,damage_enabled:$('damage-enabled').checked,damage_final:$('damage-final').checked,cracks_illustrative:$('cracks').checked,collapse_illustrative:$('collapse').checked,collapse_demo_id:collapseDemo>=0?collapseDemo:null,debris_illustrative:$('debris').checked,active_debris:debris?.active??0,imagery:window.RiobambaBackground.status,lesion_visual_scale:Number($('damage-contrast').value),camera:{positionWC:C.Cartesian3.pack(viewer.camera.positionWC,[]),directionWC:C.Cartesian3.pack(viewer.camera.directionWC,[]),upWC:C.Cartesian3.pack(viewer.camera.upWC,[])},ground_model_m:ground,ground_display_enu_m:[ground[0]*amp,ground[1]*amp,0],terrain:{sampled_heights_ellipsoid_m:[[-78.649513,-1.669613],[-78.8175,-1.4693],[-78.425,-1.674]].map(([lon,lat])=>({longitude:lon,latitude:lat,height:viewer.scene.globe.getHeight(C.Cartographic.fromDegrees(lon,lat))??null})),provider:'ArcGISTiledElevationTerrainProvider',service:'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer',ready:terrainReady,error:terrainError,exaggeration:viewer.scene.verticalExaggeration},selected:selected?{id:selected.id,profile:selected.profile,floors:selected.floors,roof_relative_model_m:response(selected.profile,selected.floors??0).map(v=>v*sitePga(selected.index)/scenario.pga_g),soil:spatialSites?.sites[selected.index]??null,site_pga_g:sitePga(selected.index),damage:damageAt(selected.profile)}:null,visible_nodes:visibleIds,visible_vertices:visibleIds.reduce((n,id)=>n+cache.get(id).vertices,0),source_nodes:catalog.source_nodes,shader_uniforms:{sample:time/motion.dt_s,pga:scenario.pga_g,amp},source_vertical_crs:geo.source_vertical_crs,geoid_undulation_m:geo.geoid_undulation_at_origin_m,original_textures:true,facade_repair:repairedMesh,repair_revision:repairRevision,texture_revision:'uv-v10-fachadas-y-cubiertas',photo_finish:'v9-restauracion-fotografica',uv_reprojected:true,render_errors:errorCount};download('cesium-estado-'+scenario.id+'.json',s);}
function exportDamage(){const rows=['id,capa,pisos,tipologia_supuesta,escenario,deriva_media_max_pct,estado_modal,p_sin_dano,p_leve,p_moderado,p_extenso,p_completo,hipotetico,sin_validacion_local,suelo_nec_preliminar,vs30_estimado_m_s,referencia_calculo_suelo,metodo_temporal'];for(const p of catalog.parcels)for(const s of motion.scenarios){const d=damageAt(p.profile,s.id,true,p.index);rows.push([p.id,p.layer,p.floors??'',d?.typology??'sin_asignar',s.id,d?(d.drift*100).toFixed(6):'',d?names[d.state]:'sin_datos',...(d?d.probabilities.map(v=>v.toFixed(7)):['','','','','']),true,true,spatialSites?.sites[p.index]?.profile_nec??'',spatialSites?.sites[p.index]?.vs30_estimated_m_s??'',spatialSites?.sites[p.index]?.calculation_basis??'uniform_reference',motion.temporal_method??'amplitude_only'].join(','));}download('riobamba-danos-hipoteticos-cuatro-escenarios.csv','\uFEFF'+rows.join('\r\n'),'text/csv;charset=utf-8');}
function frame(now){requestAnimationFrame(frame);refreshFacadeGroups(now);if(pilotGate&&allAssetsReady&&!lodBusy&&!lodQueued)revealPilot();if(overviewPending&&canStartPlayback(now)){play();update();}if(destructionFocus&&(visibleIds.some(id=>cache.get(id)?.structureIds?.has(destructionFocus.id)&&cache.get(id).radius<150)||now-destructionFocus.requested>12000)){const {label,time:start}=destructionFocus;time=start;play();$('status').textContent=label;}if(demoPending&&visibleIds.some(id=>cache.get(id)?.structureIds?.has(collapseDemo)&&(cache.get(id).radius<180||now-demoRequestedAt>9000))){demoPending=false;play();$('status').textContent='Demostración ilustrativa de derrumbe · mecanismo supuesto';}if(playing){const slow=wholePilotPlayback&&panoramaCollapse.inProgress(time);if(slow!==panoramaSlow){panoramaSlow=slow;$('status').textContent=slow?'Derrumbes fotográficos · cámara lenta':'Grietas, desprendimientos y fallas visuales durante la sacudida';}time=Math.min(motion.duration_s,time+Math.max(0,now-last)/1000*speed*(slow?.52:1));if(now-paint>40){update();paint=now;}if(time>=motion.duration_s){pause();$('status').textContent=collapseDemo>=0?'Fin de la demostración ilustrativa':'Fin del registro · derrumbes ilustrativos condicionados al daño';}}last=now;if((playing||!lodBusy)&&$('debris').checked){for(const id of visibleIds){if(anchorLoads>=2)break;loadVisibleAnchors(id);}}if(lodQueued&&!lodBusy&&!cameraMoving&&now-lodRequestedAt>(kn?40:350)&&now-lastLod>(kn?80:500)){lastLod=now;refreshLod();}}
let firstViewModel,firstViewShader,firstViewDone=false;
function endFirstView(){
 firstViewDone=true;
 if(firstViewModel){viewer.scene.primitives.remove(firstViewModel);firstViewModel=null;}
 if(firstViewShader){firstViewShader.destroy();firstViewShader=null;}
}
async function showFirstView(){
 const response=await pilotData('datos/inicio-kn/general.glb.gz',{priority:'high'});
 if(!response.ok)throw Error('Vista inicial no disponible');
 if(firstViewDone)return;
 let bytes=new Uint8Array(await response.arrayBuffer());
 if(bytes[0]===31&&bytes[1]===139)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 if(firstViewDone)return;
 const mask=new C.CustomShader({
  lightingModel:C.LightingModel.UNLIT,
  varyings:{v_platformUV:C.VaryingType.VEC2},
  uniforms:{u_platformMask:{type:C.UniformType.SAMPLER_2D,value:textureUniform(kn.pixels,2048,2048)}},
  vertexShaderText:'void vertexMain(VertexInput vsInput, inout czm_modelVertexOutput vsOutput){'+kn.vertex+'}',
  fragmentShaderText:'void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material){'+kn.fragment+'}'
 });
 const model=await C.Model.fromGltfAsync({gltf:bytes,modelMatrix:anchorMatrix,customShader:mask,upAxis:C.Axis.Z,forwardAxis:C.Axis.X,allowPicking:false,incrementallyLoadTextures:false});
 if(firstViewDone){model.destroy();mask.destroy();return;}
 firstViewShader=mask;firstViewModel=model;
 const display=()=>{
  if(firstViewDone)return;
  photoFilter(model,viewer.scene);
  if(!pilotGate&&!sceneReady)$('loading-title').textContent='Preparando la geometría y las fotografías de K y Ñ…';
 };
 model.errorEvent.addEventListener(()=>endFirstView());
 if(model.ready)display();else model.readyEvent.addEventListener(display);
 viewer.scene.primitives.add(model);
}
async function init(){try{
 if(mobileAR){
  $('loading-title').textContent='Preparando el piloto · Escenario alto hipotético';
  if(!window.Cesium||!document.createElement('canvas').getContext('webgl2'))throw Error('Esta vista necesita WebGL 2. Abre el enlace en Safari o Chrome actualizado.');
 }
if(knRequested&&!mobileAR){
 $('loading-title').textContent='Abriendo los datos locales de K y Ñ…';
 pilotLibrary=await import('./fotos-kn.js?v=3');
 kn=await (await import('./recorte-kn.js?v=5')).pilotCut(pilotData);
 catalog={origin_utm_m:[761513.7799693112,9815300.722874999]};
 geo={origin_wgs84:[-78.64951307444072,-1.6696129448826211],ellipsoidal_origin_m:2770.481508636476};
 createScene();
 platformCamera(({k:1,enie:2})[knOptions.get('vista')]||0);
 void showFirstView().catch(()=>{if(!firstViewDone&&!pilotGate)$('loading-title').textContent='Preparando sectores con texturas…';});
 const json=path=>asset(path).then(r=>r.json());
 const base=Promise.all([json('catalogo.json'),json('movimiento.json'),json('danos/resultados.json'),json('danos/georreferencia.json')]);
 await Promise.all([prepareAnchors(),loadDestruction(),pilotData('datos/panorama-fotografico/manifest.json?v=mc41').then(r=>r.ok?r.json():{}).then(data=>{panoramaManifest=data;}).catch(()=>{}),base.then(async data=>{
  [catalog,motion,damage,geo]=data;
  for(const n of catalog.nodes){
   n.children=n.children.filter(id=>kn.tiles.has(id));
   nodes.set(n.id,n);
  }
  spatialSites=await json(motion.spatial_site_file);
  damageRows=spatialSites.damage_rows;
  siteRows=spatialSites.site_texture_height;
  await Promise.all([loadInferredMesh(),...['bajo','medio','fuerte','historico'].map(prepareCase),json('../zonificacion/lesiones-espaciales.json').then(data=>{lesionMeta=data;})]);
 })]);
}else{
const paths=['catalogo.json','movimiento.json','respuestas.bin','danos/resultados.json','danos/georreferencia.json','danos/bajo-atlas.bin','danos/medio-atlas.bin','danos/fuerte-atlas.bin','danos/lesiones-visual.json'],r=await Promise.all(paths.map(p=>asset(p+'?datos=suelo-espectral-v1')));if(r.some(v=>!v.ok))throw Error('Faltan datos del visor de daño');catalog=await r[0].json();motion=await r[1].json();bank=new Float32Array(await r[2].arrayBuffer());damage=await r[3].json();geo=await r[4].json();lesionMeta=await r[8].json();if(motion.spatial_site_file){const siteResponse=await asset(motion.spatial_site_file+'?v=zonificacion-espectral-cobertura-v1');if(!siteResponse.ok)throw Error('Faltan resultados de zonificacion espacial');spatialSites=await siteResponse.json();damageRows=spatialSites.damage_rows;siteRows=spatialSites.site_texture_height;const spatialLesions=await asset('../zonificacion/lesiones-espaciales.json?v=zonificacion-espectral-v1');lesionMeta=await spatialLesions.json();}for(let i=0;i<3;i++)damageAtlases[['bajo','medio','fuerte','historico'][i]]=new Uint8Array(await r[5+i].arrayBuffer());if(spatialSites){for(const id of ['bajo','medio','fuerte','historico']){const response=await asset(spatialSites.cases[id].atlas_file+'?v=zonificacion-espectral-v1');if(!response.ok)throw Error('Falta atlas espacial '+id);damageAtlases[id]=new Uint8Array(await response.arrayBuffer());}}if(spatialSites?.spectral_response){await Promise.all(['bajo','medio','fuerte','historico'].map(async id=>{const info=spatialSites.cases[id],r=await Promise.all([asset(info.response_bank_file+'?v=espectral-v1'),asset(info.ground_records_file+'?v=espectral-v1')]);if(r.some(v=>!v.ok))throw Error('Faltan resultados espectrales '+id);spectralBanks[id]=new Float32Array(await r[0].arrayBuffer());groundRecords[id]=await r[1].json();}));}}
for(const n of catalog.nodes){nodes.set(n.id,n);for(const child of n.children)parents.set(child,n.id);}for(const p of catalog.parcels)if(p.profile>=0)profileCounts[p.profile]++;scenario=motion.scenarios.find(v=>v.id===firstCase);caseDamage=damage.cases.find(v=>v.id===scenario.id);

if(!kn){await loadInferredMesh();await Promise.all([loadDestruction(),pilotData('datos/panorama-fotografico/manifest.json?v=mc41').then(r=>r.ok?r.json():{}).then(data=>{panoramaManifest=data;}).catch(()=>{})]);}
await initViewer();await loadReconstructedFacade();void loadRubble();
if(kn){
 pilotGate=pilotLibrary.prepareAll(kn,facadeManifest,prepareTile,prepareFront,facadeAsset,!!reconstructedFacade,!!roofReferenceCoverage,protection);
 pilotGate.ready.then(()=>{allAssetsReady=true;$('loading-title').textContent='K y Ñ · Preparando la vista detallada…';revealPilot();}).catch(error=>{
  $('loading-title').textContent='No se pudo preparar el paquete de K y Ñ.';
  $('error').textContent=error.message;
 });
}
for(const s of motion.scenarios){const b=document.createElement('button');b.dataset.id=s.id;b.textContent=s.label;const span=document.createElement('span');span.textContent='Mw '+s.mw.toFixed(1).replace('.',',');b.append(span);b.onclick=()=>chooseCase(s.id);$('scenarios').append(b);}for(let i=0;i<5;i++){const row=document.createElement('span'),chip=document.createElement('i');chip.style.background=colors[i];row.append(chip,document.createTextNode(names[i]));$('damage-legend').append(row);}const unknown=document.createElement('span');unknown.textContent='Sin datos: sin daño asignado';$('damage-legend').append(unknown);const coverage=spatialSites?.mesh_coverage;$('coverage').textContent=coverage?catalog.source_nodes.toLocaleString('es')+' nodos originales · '+coverage.present_parcels.toLocaleString('es')+' predios con malla detallada: '+coverage.relative_parcels.toLocaleString('es')+' con perfil original y '+coverage.ground_only_parcels.toLocaleString('es')+' sin perfil original. '+coverage.absent_parcels+' sin geometría detallada.':catalog.source_nodes.toLocaleString('es')+' nodos originales · '+catalog.parcels.length.toLocaleString('es')+' predios en recuadro · '+catalog.parcels_with_response.toLocaleString('es')+' con pisos para hipótesis.';$('time').max=motion.duration_s;$('time').step=motion.dt_s;$('play').onclick=()=>{
 if(!mobileAR||playing||overviewPending)return playFromCurrentView();
 $('play').disabled=true;
 startAR(playFromCurrentView).finally(()=>{$('play').disabled=false;});
};$('reset').onclick=()=>{destructionFocus=null;collapseDemo=-1;demonstration=null;demoPending=false;pause();$('damage-final').checked=false;time=0;lastSummary=-1;update();$('status').textContent='Inicio restaurado · lesiones y desprendimientos en cero';};$('time').oninput=e=>{const requestedTime=Number(e.target.value);pause();time=requestedTime;update();};$('amplification').onchange=e=>{amp=Number(e.target.value);$('scale-badge').textContent='MOVIMIENTO ×'+amp;update();};$('speed').onchange=e=>speed=Number(e.target.value);$('quality').onchange=e=>{quality=e.target.value;scheduleLod();};$('overview').onclick=()=>{wholePilotPlayback=true;cameraCity();update();};$('regional').onclick=cameraRegional;$('relief').onchange=e=>{viewer.scene.verticalExaggeration=Number(e.target.value);};$('basemap').onchange=e=>window.RiobambaBackground.setMode(e.target.value);$('pilot').onclick=()=>{const p=catalog.parcels.find(p=>p.id==='K-2070');selectParcel(p);focusParcel(p);};$('focus').onclick=()=>selected&&focusParcel(selected);$('find').onclick=find;$('search').onkeydown=e=>{if(e.key==='Enter')find();};$('matches').onchange=e=>{const p=catalog.parcels[Number(e.target.value)];selectParcel(p);focusParcel(p);};$('strong-part').onclick=()=>{const record=groundRecords[scenario.id]?.groups[groupAt(-1)],ae=record?.ae_unit_g??motion.acceleration_e_unit_g,an=record?.an_unit_g??motion.acceleration_n_unit_g;let peak=0;for(let i=1;i<motion.samples;i++)if(Math.hypot(ae[i],an[i])>Math.hypot(ae[peak],an[peak]))peak=i;time=Math.max(0,peak*motion.dt_s-1);update();play();};for(const id of ['damage-enabled','damage-final','cracks','debris','collapse','damage-contrast'])$(id).onchange=()=>{lastSummary=-1;update();};$('collapse-demo').onclick=demonstrateCollapse;$('scenario-collapse').onclick=focusScenarioCollapse;$('export').onclick=exportState;$('damage-export').onclick=exportDamage;document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});const report=inferredMesh.coverage;$('coverage').textContent+=' '+report.inside_with_motion.toLocaleString('es')+' de '+report.centers_inside_source_outline.toLocaleString('es')+' huellas con centro dentro de la malla tienen movimiento calculado en los cuatro escenarios. '+report.unmatched_centers_inside_source_outline+' sin correspondencia elevada suficiente. '+report.unmatched_centers_outside_source_outline.toLocaleString('es')+' sin respuesta fuera de la cobertura fotogramétrica.';if(roofReferenceCoverage)$('coverage').textContent+=' '+roofReferenceCoverage.toLocaleString('es')+' huellas con planos de cubierta estimados a partir de la malla.';if(facadeManifest)$('coverage').textContent+=' '+facadeManifest.accepted.toLocaleString('es')+' frentes ortofotográficos reconstruidos.';if(facadeManifest)void facadeAlignment.then(files=>{
 const count=Object.values(files).reduce((sum,file)=>sum+file[2].length,0);
 if(count)$('coverage').textContent+=' Alineación de textura disponible en '+count.toLocaleString('es')+' frentes de la vista cercana.';
});const linkOptions=new URLSearchParams(location.search);loadCase(firstCase);openPilotGrid(linkOptions);
 if(kn){
  quality='alto';$('quality').value=quality;
  kn.configure($,platformCamera);

 }
 if(!mobileAR&&!kn&&linkOptions.get('fachada')==='cordovez'&&facadeReference){const p=inferredMesh.rows[facadeReference.source_footprints[0]-1];lookAt(fromLocal(p[7],p[8],p[1]+7),48,-13,40);}if(!mobileAR&&!kn&&linkOptions.has('huella')){
 const id=Number(linkOptions.get('huella')),row=inferredMesh.rows[id-catalog.parcels.length],parcel=catalog.parcels[id];
 if(id===9907&&linkOptions.get('fachada')==='azul')lookAt(fromLocal(-581.43,-116.95,21.77),32,-17,220.19);
 else if(id===10513&&linkOptions.get('fachada')==='franjas')lookAt(fromLocal(-213.63,-88.78,23.72),43,-16,40.45);
 else if(Number.isInteger(id)&&row)lookAt(fromLocal(row[7],row[8],row[1]+row[2]*.42),Math.max(45,row[2]*3),-30,25);
 else if(Number.isInteger(id)&&parcel)focusParcel(parcel);
 }if(!mobileAR&&!kn&&linkOptions.get('fachada')==='techo-naranja'){const {center,range,pitch,heading}=orangeRoofView;lookAt(fromLocal(...center),range,pitch,heading);}if(!kn)$('loading').hidden=!mobileAR;$('play').disabled=!!kn;sceneReady=true;revealPilot();if(!mobileAR&&!kn&&new URLSearchParams(location.search).get('destruccion')==='fuerte'){loadCase('fuerte');focusScenarioCollapse();}$('tiles-info').textContent='Preparando cobertura inicial en segundo plano…';update();scheduleLod();requestAnimationFrame(frame);}catch(error){console.error(error);$('loading').hidden=false;$('error').textContent=error.message;document.querySelector('.spinner').style.display='none';}}

async function asset(path){
 const name=path.split('?')[0];
 const key=name.startsWith('api/anchors')?'a/'+name.split('/').pop()+'.json':name.startsWith('../zonificacion/')?name.slice(3):'area3d/'+name;
 return useLocalPilot?localData('motor-mc41/'+key,()=>dataResponse(key)):dataResponse(key);
}
init();
