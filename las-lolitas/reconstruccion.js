'use strict';

window.createShobolReconstruction = async ({C,viewer,z,focus,leaveModel,showReconstruction,palette}) => {
 const byId=id=>document.getElementById(id);
 const root='';
 const load=async file=>{
  const response=await fetch(root+file);
  if(!response.ok)throw new Error('No se pudo cargar '+file);
  return response.json();
 };
 const [areaData,specification]=await Promise.all([
  load('area-recorte.geojson'),load('avance-area-campo.json')
 ]);
 const number=(value,maximumFractionDigits=2)=>Number(value).toLocaleString('es-EC',{maximumFractionDigits});
 const mappedPolygons=areaData.features.flatMap(({geometry})=>
  geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates]
 );
 const locations=mappedPolygons.flatMap(([outer])=>
  outer.map(([lon,lat])=>C.Cartographic.fromDegrees(lon,lat))
 );
 const center=C.Rectangle.center(C.Rectangle.fromCartographicArray(locations));
 const sediment=window.createShobolSediment();
 const textured=C.GroundPrimitive.supportsMaterials(viewer.scene);
 const phaseColors=palette.map(tint=>C.Color.fromCssColorString(tint).withAlpha(.98));
 const phaseMaterials=palette.map((tint,index)=>textured?
  new C.ImageMaterialProperty({image:sediment.image(tint,index),transparent:true,
   color:C.Color.WHITE.withAlpha(.98)}):
  new C.ColorMaterialProperty(phaseColors[index])
 );
 let clip;
 function clipModel(canvas,bbox){
  if(clip?.bbox!==bbox){
   const [west,south,east,north]=bbox;
   const mask=document.createElement('canvas');
   const output=document.createElement('canvas');
   mask.width=output.width=canvas.width*8;
   mask.height=output.height=canvas.height*8;
   const project=(lon,lat)=>[(lon-west)/(east-west)*mask.width,(north-lat)/(north-south)*mask.height];
   const path=new Path2D();
   for(const rings of mappedPolygons){
    for(const [first,...rest] of rings){
     path.moveTo(...project(...first));
     for(const point of rest)path.lineTo(...project(...point));
     path.closePath();
    }
   }
   const context=mask.getContext('2d');
   context.fill(path,'evenodd');
   clip={bbox,mask,output,project,path,context};
  }
  const {mask,output}=clip;
  const paint=output.getContext('2d');
  paint.clearRect(0,0,output.width,output.height);
  paint.imageSmoothingEnabled=false;
  paint.drawImage(canvas,0,0,output.width,output.height);
  paint.globalCompositeOperation='destination-in';
  paint.drawImage(mask,0,0);
  paint.globalCompositeOperation='source-over';
  sediment.paint(paint,bbox);
  return output;
 }
 function contains(lon,lat){
  return clip?.context.isPointInPath(clip.path,...clip.project(lon,lat),'evenodd');
 }
 const play=byId('reconstructionPlay');
 const slider=byId('reconstructionStep');
 const timeline=byId('reconstructionTimeline');
 const status=byId('reconstructionStatus');
 const areaLabel='Modelo 1D sin calibrar';
 const clock=t=>Math.floor(t/60)+' min '+(t%60)+' s';
 let run,peaks;
 function select(){
  run=specification.cases[byId('caso').selectedIndex];
  peaks=run.h[0].map((_,i)=>Math.max(...run.h.map(row=>row[i])));
  specification.steps=run.h.length-1;slider.max=specification.steps;
  byId('params').textContent=run.V+' m³ · '+run.T+' s · Manning '+number(run.n,2);
  status.textContent='Llegada '+clock(run.arrival)+' · máximos de '+number(run.peak,2)+' m y '+number(run.speed,2)+' m/s';
 }
 byId('caso').onchange=()=>{select();startReconstruction()};
 select();
 let reconstruction, timer, stage=0, generation=0;

 async function loadReconstruction(){
  const footprint=await load('avance-area-campo.geojson');
  const layer=await C.GeoJsonDataSource.load(footprint,{
   clampToGround:true,fill:phaseColors[0],
   stroke:C.Color.TRANSPARENT,
  });
  layer.name='Avance ilustrativo del área levantada';
  layer.show=false;
  const time=C.JulianDate.now();
  const shapes=layer.entities.values.slice().map(entity=>{
   entity.show=false;
   entity.polygon.outline=false;
   entity.polygon.zIndex=5;
   const arrivals=Number(entity.properties.stage.getValue(time));
   const phases=phaseMaterials.map((material,index)=>{
    const phase=index===0?entity:layer.entities.add({show:false,polygon:entity.polygon.clone()});
    phase.polygon.material=material;
    return phase;
   });
   return {arrival:arrivals,phases};
  });
  await viewer.dataSources.add(layer);
  return {layer,shapes,specification};
 }
 const scene=viewer.scene;
 const pos=([x,y],h)=>C.Cartesian3.fromDegrees(x,y,z(x,y)+h);
 const attr=(type,n,values)=>new C.GeometryAttribute({componentDatatype:type,componentsPerAttribute:n,values});
 const blend=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const ribbon=await load('cintas.json');
 const pieces=ribbon.map((rows,k)=>{
  const coords=[],uv=[],idx=[];
  for(let r=0;r<rows.length;r++){
   const [x,y,X,Y]=rows[r];
   for(let a=0;a<=12;a++){
    const pt=pos(blend([x,y],[X,Y],a/12),0);
    coords.push(pt.x,pt.y,pt.z);uv.push(a/6-1,r/(rows.length-1));
    if(r&&a){const j=r*13+a;idx.push(j-14,j-13,j,j-14,j,j-1)}
   }
  }
  const geo=new C.Geometry({attributes:{
   position:attr(C.ComponentDatatype.DOUBLE,3,new Float64Array(coords)),
   st:attr(C.ComponentDatatype.FLOAT,2,new Float32Array(uv))
  },indices:new Uint16Array(idx),primitiveType:C.PrimitiveType.TRIANGLES,boundingSphere:C.BoundingSphere.fromVertices(coords)});
  return new C.GeometryInstance({geometry:geo,id:'r'+k,attributes:{moving:new C.GeometryInstanceAttribute({componentDatatype:C.ComponentDatatype.FLOAT,componentsPerAttribute:4,value:[0,0,0,k]})}});
 });
 const noiseShader=`
 float rnd(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float fb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);}
 `;
 const stream=scene.primitives.add(new C.Primitive({geometryInstances:pieces,asynchronous:false,compressVertices:false,
 appearance:new C.Appearance({renderState:{depthTest:{enabled:true}},translucent:false,closed:false,vertexShaderSource:`
 in vec3 position3DHigh;
 in vec3 position3DLow;
 in vec2 st;
 in float batchId;
 out vec4 flow;
 void main(){
  vec4 m=czm_batchTable_moving(batchId);
  float h=mix(m.x,m.y,st.y);
  flow=vec4(st.x,(m.w+st.y)*17.6,h,m.z);
  vec4 pt=czm_computePosition();
  pt.xyz+=normalize(position3DHigh+position3DLow)*(.13+h*(1.-.6*st.x*st.x));
  gl_Position=czm_modelViewProjectionRelativeToEye*pt;
 }`,fragmentShaderSource:`
 in vec4 flow;
 ${noiseShader}
 void main(){
  float s=flow.y;
  float t=flow.w;
  float x=flow.x+.10*sin(s*.17)+.065*sin(.39*s+.4);
  float a=abs(x);
  vec2 p=vec2(x*9.,s-t*8.);
  float big=fb(p*.19);
  float wave=fb(vec2(x*2.4,(s-t*5.)*.39)+big*1.6);
  float w=.36+.39*smoothstep(.035,.23,flow.z)+.17*fb(vec2(s*.12,4.))+.12*(wave-.5);
  float lip=flow.z-.046-.088*pow(a,2.)+.014*(big-.5)+.012*(wave-.5);
  float gravel=fb(p*2.6);
  float edge=min((w-a)*.13,lip)+.007*(gravel-.5);
  if(edge<0.)discard;
  vec2 q=vec2(p.x+big*1.8,p.y*.53+wave*1.4);
  float ridges=fb(q*.9)+.4*fb(q*2.2);
  float gloss=smoothstep(.79,1.,ridges)*(.2+.8*wave);
  vec3 c=mix(vec3(.25,.123,.07),vec3(.68,.411,.235),.4*big+.30*wave+.23*ridges+.15*gravel);
  c+=vec3(.22,.18,.125)*gloss+vec3(.18,.13,.075)*(1.-smoothstep(.0,.022,edge));
  out_FragColor=czm_gammaCorrect(vec4(c,1.));
 }`})}));
 const updateFlow=(r,t)=>{
  const runs=run.h;
  if(!stream.ready)return;
  r=Math.min(r,runs.length-1);const j=Math.floor(r),f=r-j;
  const heights=runs[j].map((v,i)=>v+((runs[j+1]||runs[j])[i]-v)*f);
  for(let k=0;k<pieces.length;k++){
   stream.getGeometryInstanceAttributes('r'+k).moving=new Float32Array([heights[k],heights[k+1],t,k])
  }
 };

 let maxima=false;
 function drawStage(next,max=false,raw=next,seconds=raw*.08){
 stream.show=!max;
 if(!max)updateFlow(raw,seconds);
 stage=Math.max(0,Math.min(next,specification.steps));
 const row=max?peaks:run.h[stage];
 if(max||maxima)for(const {arrival,phases} of reconstruction.shapes){
  const h=row[arrival],phase=h<.05?-1:h<.10?0:h<.20?1:2;
  phases.forEach((e,i)=>e.show=max&&i===phase);
 }
 maxima=max;slider.value=stage;
 byId('reconstructionProgress').textContent=max?'Máximos por tramo':clock(stage*5)+' · simulado';
 byId('live').textContent=max?'Máximos en distintos instantes':row.at(-1)<.05?'Por debajo de 5 cm':'Ahora · '+number(row.at(-1),2)+' m · '+number(run.u[stage],2)+' m/s';
 viewer.scene.requestRender()
 }
 function pause(){
  clearInterval(timer);
  timer=null;
  play.textContent='Reproducir';
 }
 function playback(){
  if(timer){pause();return;}
  if(stage===reconstruction.specification.steps)drawStage(0);
  play.textContent='Pausar';
  const from=stage,origin=performance.now();
  timer=setInterval(()=>{
   const raw=Math.min(specification.steps,from+(performance.now()-origin)/100);
   drawStage(Math.floor(raw),false,raw,raw*.1);
   if(stage===reconstruction.specification.steps)pause();
  },40);
 }
 function stopReconstruction(){
  ++generation;
  pause();
  if(!reconstruction?.layer.show)return;
  reconstruction.layer.show=false;stream.show=false;
  timeline.hidden=true;
  status.textContent=areaLabel;
  showReconstruction(false);
  viewer.scene.requestRender();
 }
 async function startReconstruction(){
  const token=++generation;
  const button=byId('mapReconstruct');
  button.disabled=true;
  try{
   if(!reconstruction){
    status.textContent='Preparando el avance cartográfico…';
    reconstruction=await loadReconstruction();
   }
   if(token!==generation)return;
   await leaveModel();
   if(token!==generation)return;
   pause();
   focus();
   showReconstruction(true);
   timeline.hidden=false;
   reconstruction.layer.show=true;
   slider.max=reconstruction.specification.steps;
   select();
   drawStage(1);
   playback();
  }catch(error){
   status.textContent='No se pudo cargar el avance de la huella.';
   console.error(error);
  }finally{button.disabled=false;}
 }
 byId('mapReconstruct').onclick=()=>void startReconstruction();
 play.onclick=playback;
 slider.oninput=()=>{pause();drawStage(Number(slider.value));};
 byId('reconstructionFull').onclick=()=>{pause();drawStage(reconstruction.specification.steps,true);};
 byId('reconstructionClose').onclick=stopReconstruction;
 status.textContent=areaLabel;
 byId('reconstructionSummary').hidden=false;
 function tour(){
  ++generation;pause();select();timeline.hidden=true;reconstruction.layer.show=true;
  const a=[];let best=0;
  for(const row of run.h){
   best=Math.max(best,row.findLastIndex(v=>v>=.05));
   a.push(best);
   if(best===row.length-1)break;
  }
  return a;
 }
 return {tour,drawStage,startReconstruction,stopReconstruction,clipModel,contains};
};

