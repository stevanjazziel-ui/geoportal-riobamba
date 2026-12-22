import * as T from 'three';
export async function details(renderer,model,base,meta){
 const [nodes,bytes,bounds]=await Promise.all([fetch('sectores.json').then(r=>r.json()).then(m=>m.nodes),
  fetch('respuesta.f16').then(r=>r.arrayBuffer()),fetch('limites.json').then(r=>r.json())]);
 if(bytes.byteLength!==meta.samples*648*4||!renderer.capabilities.isWebGL2)throw Error('Datos de respuesta incompatibles');
 const bank=new T.DataTexture(new Uint16Array(bytes),meta.samples,648,T.RGFormat,T.HalfFloatType);
 bank.needsUpdate=true;
 const worker=new Worker(new URL('./detalle-worker.js?v=4',import.meta.url),{type:'module'});
 const clock={value:0},group=new T.Group();
 model.add(group);
 const cache=new Map(),waiting=new Set(),errors=new Map();
 let current=[],target=[],last=-1000,disabled=false;
 const ancestry=new Map(),roots=nodes[3774][5],branch=new Map();
 function index(id,path){
  ancestry.set(id,new Set([...path,id]));
  branch.set(id,[...path,id][1]);
  for(const child of nodes[id][5])index(child,ancestry.get(id));
 }
 index(3774,[]);
 const low=navigator.deviceMemory&&navigator.deviceMemory<=4;
 const matrix=new T.Matrix4(),frustum=new T.Frustum(),box=new T.Box3();
 const origin=new T.Vector3(),scale=.54/2362;
 const vertexShader=`
 attribute vec4 track;
 uniform sampler2D bank;
 uniform float seconds;
 varying vec2 coords;
 vec2 sampleTrack(int tick,float row){
   int j=int(floor(row));
   vec2 a=texelFetch(bank,ivec2(tick,j),0).rg;
   vec2 b=texelFetch(bank,ivec2(tick,min(647,j+1)),0).rg;
   return mix(a,b,fract(row));
 }
 void main(){
   coords=uv;
   float tick=clamp(seconds*25.,0.,1586.);
   int i=int(tick);
   vec2 d=mix(sampleTrack(i,track.x),sampleTrack(min(i+1,1586),track.x),fract(tick))*track.y;
   float fall=clamp((seconds-track.z)/3.1,0.,1.);
   vec3 pos=position;
   pos.xz+=vec2(d.x,-d.y);
   pos.y=mix(pos.y,track.w,.85*fall*fall);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
 }`;
 const fragmentShader=`
 uniform sampler2D photo;
 varying vec2 coords;
 void main(){
  gl_FragColor=texture2D(photo,coords);
  #include <colorspace_fragment>
 }`;
 function trim(){
  let total=0;
  const sorted=[...cache].sort((a,b)=>b[1].stamp-a[1].stamp);
  for(const [id,entry] of sorted){
   if(current.includes(id)||target.includes(id))continue;
   total+=entry.size;
   if(total<(low?14:42)*1048576)continue;
   group.remove(entry.part);entry.part.geometry.dispose();entry.part.material.dispose();entry.photo.dispose();cache.delete(id);
  }
 }
 function publish(){
  const stamp=performance.now(),selected=[];
  for(const [index,root] of roots.entries()){
   const wanted=target.filter(id=>branch.get(id)===root);
   const previous=current.filter(id=>branch.get(id)===root);
   const ready=wanted.length&&wanted.every(id=>cache.has(id));
   // Keep the last covering ancestor while its detailed children download.
   const keep=wanted.length&&wanted.every(id=>previous.some(old=>ancestry.get(id).has(old)));
   const use=ready?wanted:keep?previous:[];
   base.children[index].visible=!use.length;
   selected.push(...use);
  }
  for(const id of current)cache.get(id).part.visible=false;
  for(const id of selected){
   const entry=cache.get(id);entry.part.visible=true;entry.stamp=stamp;
  }
  current=selected;
  trim();
 }
 function pump(){
  if(disabled)return;
  for(const id of target){
   if(waiting.size>=2)break;
   if(waiting.has(id)||cache.has(id)||errors.get(id)>performance.now())continue;
   waiting.add(id);worker.postMessage(id);
  }
 }
 worker.onerror=()=>{disabled=true;worker.terminate();};
 worker.onmessage=async({data:{id,photo:blob,a,error}})=>{
  let url;
  try{
   if(error)throw Error(error);
   url=URL.createObjectURL(blob);
   const photo=await new T.TextureLoader().loadAsync(url);
   photo.colorSpace=T.SRGBColorSpace;
   photo.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
   const buf=new T.InterleavedBuffer(a,9),geo=new T.BufferGeometry();
   for(const [key,n,k] of [['position',3,0],['uv',2,3],['track',4,5]])geo.setAttribute(key,new T.InterleavedBufferAttribute(buf,n,k));
   const material=new T.ShaderMaterial({uniforms:{seconds:clock,bank:{value:bank},photo:{value:photo}},vertexShader,fragmentShader,side:T.DoubleSide});
   const part=new T.Mesh(geo,material);part.visible=false;group.add(part);
   cache.set(id,{part,photo,stamp:performance.now(),size:a.byteLength+photo.image.width*photo.image.height*6});
   publish();
  }catch(e){errors.set(id,performance.now()+20000);console.warn('Detalle del sector',id,e.message);}
  finally{if(url)URL.revokeObjectURL(url);waiting.delete(id);pump();}
 };
 function select(cam){
  cam.updateMatrixWorld();
  model.updateWorldMatrix(true,false);
  matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(model.matrixWorld);
  frustum.setFromProjectionMatrix(matrix);
  origin.setFromMatrixPosition(cam.matrixWorld);
  model.worldToLocal(origin);
  function info(id,depth){
   const [x,y,z,r,n,children]=nodes[id];
   const [west,south,bottom,east,north,top]=bounds[id];
   box.min.set(west*scale,bottom*scale+.0003,-north*scale);
   box.max.set(east*scale,top*scale+.0003,-south*scale);
   const distance=Math.max(.002,box.distanceToPoint(origin));
   const pixels=Math.max(east-west,north-south)*.5*scale*renderer.domElement.height*Math.abs(cam.projectionMatrix.elements[5])/distance;
   const screen=box.getCenter(new T.Vector3()).applyMatrix4(matrix);
   const priority=pixels/(1+screen.x**2+screen.y**2);
   return {id,depth,n,children,visible:frustum.intersectsBox(box),pixels,priority};
  }
  const cut=nodes[3774][5].map(id=>info(id,0)).filter(a=>a.visible);
  let total=cut.reduce((sum,a)=>sum+a.n,0);
  for(let iter=0;iter<100;iter++){
   const item=cut.filter(c=>!c.block&&c.children.length&&(c.depth===0||c.pixels>230)).sort((a,b)=>b.priority-a.priority)[0];
   if(!item)break;
   const next=item.children.map(id=>info(id,item.depth+1)).filter(c=>c.visible);
   const vertices=total-item.n+next.reduce((sum,a)=>sum+a.n,0);
   if(!next.length||vertices>(low?1050000:1850000)||cut.length+next.length-1>(low?22:38)){item.block=true;continue;}
   total=vertices;cut.splice(cut.indexOf(item),1,...next);
  }
  return cut.sort((a,b)=>b.priority-a.priority).map(c=>c.id);
 }
 return (now,time,cam)=>{
  clock.value=time;
  if(now-last<240||disabled||!cam)return;
  last=now;
  const next=select(cam);
  if(!next.length)return;
  if(next.length===target.length&&next.every((id,j)=>target[j]===id)){
   pump();return;
  }
  target=next;
  publish();pump();
 };
}
