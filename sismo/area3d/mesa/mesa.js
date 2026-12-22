import * as T from 'three';
import {useXR,useMarker} from './lahars-ar-tracking.js?v=3';
const $=id=>document.getElementById(id),stage=$('stage'),overlay=$('overlay');
const status=text=>{$('hint').textContent=text;$('hint').hidden=!text;};
const apple=!$('apple').hidden;
let hasXR=false;
try{hasXR=!apple&&await navigator.xr?.isSessionSupported('immersive-ar')===true;}catch{}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.005,15);
const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
renderer.xr.enabled=true;
renderer.xr.setReferenceSpaceType('local');
renderer.setPixelRatio(Math.min(2.3,devicePixelRatio||1,Math.sqrt(2900000/(innerWidth*innerHeight))));
renderer.setClearColor(0,0);
stage.append(renderer.domElement);
const anchor=new T.Group(),model=new T.Group();
scene.add(anchor);anchor.add(model);
const base=new T.Group();model.add(base);
let detailFrame;
function activeCamera(){
 return mode==='marker'?optical:renderer.xr.isPresenting?renderer.xr.getCamera().cameras[0]:camera;
}
let videoSource;
let mode='3d',optical=null,spatial=null,session=null,touching=false;
function resize(){
 if(renderer.xr.isPresenting)return;
 const w=innerWidth,h=innerHeight;
 const aspect=mode==='marker'&&videoSource?videoSource.videoWidth/videoSource.videoHeight:w/h;
 const cw=Math.max(w,h*aspect),ch=cw/aspect;
 renderer.setSize(cw,ch,false);
 Object.assign(renderer.domElement.style,{width:cw+'px',height:ch+'px',left:(w-cw)/2+'px',top:(h-ch)/2+'px'});
 camera.aspect=w/h;
 camera.updateProjectionMatrix();
 const d=.89/Math.min(1,camera.aspect);
 camera.position.set(0,d*.73,d*.68);camera.lookAt(0,0,0);
}
resize();addEventListener('resize',resize);
async function bytes(url){
 const res=await fetch(url);
 if(!res.ok)throw Error(url);
 return res.arrayBuffer();
}
const [meta,mesh,series,photo,branches]=await Promise.all([
 fetch('mesa.json?v=3').then(r=>r.json()),bytes('piloto.bin?v=3'),bytes('series.bin?v=3'),new T.TextureLoader().loadAsync('foto.jpg'),fetch('ramas.json').then(r=>r.json())
]);
photo.colorSpace=T.SRGBColorSpace;photo.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
const material=new T.MeshBasicMaterial({map:photo,side:T.DoubleSide});
const samples=new Float32Array(series);
// Tracks are stored in original sector order. A sector can be replaced independently.
for(let j=0;j<5;j++)base.add(new T.Group());
for(const [index,{start}] of meta.tracks.entries()){
 let cursor=start;
 for(const [branch,count] of branches[index].entries()){
  if(!count)continue;
  const buf=new T.InterleavedBuffer(new Float32Array(mesh,cursor*20,count*5),5);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
  geo.setAttribute('uv',new T.InterleavedBufferAttribute(buf,2,3));
  const part=new T.Mesh(geo,material);
  part.userData.track=index;
  base.children[branch].add(part);
  cursor+=count;
 }
}
let elapsed=0,last=0,playing=false,frameIndex=-1;
const duration=(meta.samples-1)*meta.dt;
function show(t){
 const index=Math.min(meta.samples-1,Math.floor(t/meta.dt));
 if(index===frameIndex)return;
 frameIndex=index;
 for(const branch of base.children)for(const part of branch.children){
  const i=part.userData.track;
  const at=(i*meta.samples+index)*4;
  part.position.fromArray(samples,at);
  part.scale.y=samples[at+3];
 }
}
function pause(){playing=false;$('play').textContent=elapsed>=duration?'↻ Repetir':'▶ Ver sismo';}
function toggle(){
 if(playing)return pause();
 if(elapsed>=duration)elapsed=0;
 last=0;playing=true;$('play').textContent='Ⅱ Pausar';
 if(mode==='3d')status('Sismo fuerte hipotético · Movimiento ×10 · Altura a escala');
}
const view={renderer,scene,frame(fn){spatial=fn;},markerCamera(c,v){optical=c;videoSource=v;},pick(){if(session&&!session.overlay)toggle();},
 setMode(next){
  mode=next;spatial=null;anchor.matrixAutoUpdate=mode==='3d';
  anchor.matrix.identity();anchor.matrixWorldNeedsUpdate=true;
  anchor.visible=mode==='3d';model.position.set(0,0,0);model.scale.setScalar(1);model.rotation.set(0,0,0);
  if(mode!=='xr')resize();
  return anchor;
 }};
renderer.setAnimationLoop((now,frame)=>{
 spatial?.(now,frame);
 if(mode!=='3d'){
  $('play').hidden=!anchor.visible;
  if(!anchor.visible&&playing)pause();
 }
 if(playing){
  elapsed=Math.min(duration,elapsed+(last?Math.max(0,now-last)/1000:0));
  show(elapsed);if(elapsed>=duration)pause();
 }
 last=now;
 if(anchor.visible&&detailFrame)detailFrame(now,elapsed,activeCamera());
 renderer.render(scene,mode==='marker'?optical:camera);
});
function home(){
 session=null;pause();view.setMode('3d');
 $('close').hidden=true;$('play').hidden=false;$('alternatives').hidden=false;
 $('apple').hidden=!apple;$('place').hidden=!hasXR;
 status(apple?'Sismo fuerte hipotético · Elige RA en Quick Look para colocar el piloto.':hasXR?'Riobamba · Sismo fuerte hipotético · Movimiento ×10 · Altura a escala':'Usa el marcador impreso para ver el piloto sobre la mesa o reproduce en 3D.');
}
async function enter(kind){
 pause();elapsed=0;show(0);
 $('place').hidden=$('apple').hidden=$('alternatives').hidden=$('play').hidden=true;
 status('Preparando la cámara…');
 const events={finished:home,zoomGesture:()=>touching,lightweight:true,status:text=>status(text)};
 try{
  session=kind==='xr'?await useXR(view,overlay,events):await useMarker(view,stage,events);
  $('close').hidden=false;
 }catch(e){
  home();status(kind==='xr'?'No se pudo detectar la mesa. Puedes usar el marcador impreso.':'No se pudo iniciar el marcador. Permite la cámara y vuelve a intentarlo.');
 }
}
$('place').onclick=()=>enter('xr');
$('marker').onclick=()=>enter('marker');
$('close').onclick=()=>session?.end();
$('play').onclick=toggle;
for(const id of ['marker','place','play'])$(id).disabled=false;
const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0);
function point(x,y){
 const cam=activeCamera();
 if(!cam||!anchor.visible)return null;
 const box=renderer.domElement.getBoundingClientRect();
 if(!box.width||!box.height)return null;
 cam.updateMatrixWorld();anchor.updateWorldMatrix(true,false);
 ray.setFromCamera({x:(x-box.left)/box.width*2-1,y:1-2*(y-box.top)/box.height},cam);
 const local=ray.ray.clone().applyMatrix4(anchor.matrixWorld.clone().invert());
 return local.intersectPlane(ground,new T.Vector3());
}
function movePivot(before,after,zoom,angle){
 const local=before?.clone().sub(model.position).applyQuaternion(model.quaternion.clone().invert()).divideScalar(model.scale.x);
 model.scale.setScalar(T.MathUtils.clamp(model.scale.x*zoom,.18,48));
 model.rotation.y+=angle;
 if(local&&after){
  model.position.copy(after).sub(local.multiplyScalar(model.scale.x).applyQuaternion(model.quaternion));
  model.position.y=0;
  model.position.clampLength(0,.36*model.scale.x);
 }
}
let prev;
function gesture(e){
 if(e.target.closest('poblacion-piloto'))return;
 if(e.type==="touchstart"&&!e.target.closest("a,button"))streamDetail();
 const [a,b]=e.touches;
 touching=Boolean(b);
 if(!a){prev=null;return;}
 const next={x:b?(a.clientX+b.clientX)/2:a.clientX,y:b?(a.clientY+b.clientY)/2:a.clientY,len:b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0,angle:b?Math.atan2(b.clientY-a.clientY,b.clientX-a.clientX):0};
 if(prev&&e.type==='touchmove'){
  if(next.len&&prev.len){
   movePivot(point(prev.x,prev.y),point(next.x,next.y),next.len/prev.len,prev.angle-next.angle);
  }else if(mode==='3d'&&!next.len){
   model.rotation.y+=(next.x-prev.x)*.007;
   model.rotation.x=T.MathUtils.clamp(model.rotation.x+(next.y-prev.y)*.006,-.65,.68);
  }
 }
 prev=next;
}
for(const key of ['touchstart','touchmove','touchend','touchcancel'])document.addEventListener(key,gesture,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();if(mode==='marker')session?.end();}});
addEventListener('pagehide',()=>session?.end());
home();show(0);
renderer.domElement.addEventListener('wheel',e=>{
 e.preventDefault();const pivot=point(e.clientX,e.clientY);
 movePivot(pivot,pivot,Math.exp(-e.deltaY*.0015),0);
},{passive:false});
function streamDetail(){
 if(streamDetail.started)return;
 streamDetail.started=true;
 import('./detalle.js?v=4').then(({details})=>details(renderer,model,base,meta)).then(fn=>detailFrame=fn).catch(err=>console.warn('Se conserva la malla inicial',err));
}
if(!apple)streamDetail();
else for(const id of ['play','marker'])$(id).addEventListener('click',streamDetail,{once:true});
