'use strict';
const $=id=>document.getElementById(id);
(async()=>{
 const C=Cesium;
 function coordinateIndex(meta,lon,lat){
  const [w,s,e,n]=meta.bbox;
  return [(lon-w)/(e-w)*meta.cols-.5,(n-lat)/(n-s)*meta.rows-.5];
 }
 function sampler(meta,heights){
  return (lon,lat)=>{
   let [x,y]=coordinateIndex(meta,lon,lat);
   if(x<-.5||y<-.5||x>meta.cols-.5||y>meta.rows-.5)return 0;
   x=Math.max(0,Math.min(meta.cols-1,x));
   y=Math.max(0,Math.min(meta.rows-1,y));
   const j=Math.min(meta.cols-2,Math.floor(x)),i=Math.min(meta.rows-2,Math.floor(y));
   const dx=x-j,dy=y-i,k=i*meta.cols+j;
   return ((1-dx)*heights[k]+dx*heights[k+1])*(1-dy)+
          ((1-dx)*heights[k+meta.cols]+dx*heights[k+meta.cols+1])*dy;
  };
 }
 function localTerrain(meta,elevation){
  const scheme=new C.GeographicTilingScheme();
  return new C.CustomHeightmapTerrainProvider({width:64,height:64,tilingScheme:scheme,
   credit:'Relieve Copernicus GLO-30 © DLR/Airbus · UE/ESA',
   callback:(x,y,level)=>{
    const rect=scheme.tileXYToRectangle(x,y,level),heights=new Float32Array(4096);
    const west=C.Math.toDegrees(rect.west),east=C.Math.toDegrees(rect.east),
          north=C.Math.toDegrees(rect.north),south=C.Math.toDegrees(rect.south);
    for(let row=0;row<64;row++)for(let col=0;col<64;col++){
     heights[row*64+col]=elevation(west+(east-west)*col/63,north+(south-north)*row/63);
    }
    return heights;
   }});
 }
 const read=async f=>(await fetch(f+'.json')).json();
 const meta=await read('terreno'),globalZ=sampler(meta,meta.z),fine=await read('mdt'),localZ=sampler(fine,fine.z);
 const [w0,s0,e0,n0]=fine.bbox,lon=(w0+e0)/2,lat=(s0+n0)/2;
 const z=(x,y)=>{
  const d=Math.max(Math.abs(x-lon)*111275,Math.abs(y-lat)*110575);
  if(d>=207)return globalZ(x,y);
  const f=Math.min(1,(207-d)/62);
  return globalZ(x,y)*(1-f)+localZ(x,y)*f;
 };
 const viewer=new C.Viewer('viewer',{terrainProvider:localTerrain(meta,z),baseLayer:new C.ImageryLayer(new C.UrlTemplateImageryProvider({url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',maximumLevel:18,credit:'Esri y proveedores'})),animation:false,timeline:false,baseLayerPicker:false,geocoder:false,homeButton:false,sceneModePicker:false,infoBox:false,selectionIndicator:false,navigationHelpButton:false,requestRenderMode:true});
 const scene=viewer.scene;
 let via;
 $('djiRoad').onchange=async e=>{
  const button=e.target;button.disabled=true;
  try{
   if(!via){
    const rectangle=C.Rectangle.fromDegrees(lon-80/111275,lat+15/110575,lon-25/111275,lat+70/110575);
    via=viewer.imageryLayers.addImageryProvider(await C.SingleTileImageryProvider.fromUrl('via.png',{rectangle,credit:'DJI 0623 · proyección aproximada'}));
   }
   via.show=button.checked;
   if(via.show)aim([lon-50/111275,lat+42/110575],-.28,-1.19,78);
   scene.requestRender();
  }finally{button.disabled=false}
 };
 scene.renderError.addEventListener((s,e)=>console.error(e.message,e.stack));scene.globe.depthTestAgainstTerrain=true;
 function aim([x,y],heading,pitch,range){
  viewer.camera.lookAt(C.Cartesian3.fromDegrees(x,y,z(x,y)),new C.HeadingPitchRange(heading,pitch,range));
  viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);scene.requestRender()
 }
 const full=()=>{const mobile=viewer.canvas.clientWidth<650;aim(meta.center,0.31,-1.12,mobile?4050:3440);viewer.camera.moveDown(mobile?370:205);};
 full();$('overview').onclick=full;
 $('sector').onclick=()=>aim(meta.home,-.28,-.69,525);
 $('panelToggle').onclick=()=>{$('panelToggle').textContent=document.body.classList.toggle('sin-panel')?'Mostrar panel':'Ocultar panel';viewer.resize();scene.requestRender()};
 const sat=viewer.imageryLayers.get(0);sat.saturation=.85;sat.contrast=1.06;
 scene.globe.maximumScreenSpaceError=1.3;
 const model=await createShobolReconstruction({C,viewer,focus:full,leaveModel:async()=>{},showReconstruction:()=>scene.requestRender(),palette:['#ffd397','#ce8852','#914b30']});
 await model.startReconstruction();
 $('mapReconstruct').disabled=false;$('loading').hidden=true;
 const data=await read('zonas');
 const marks={};
 for(const [bid,id] of [['1602177',3],['3845458',2],['1835436',6],['874854',7]]){
  const row=data.zones.find(a=>a.id===id);
  marks[bid]={...row,center:id===6?[-78.6912794168,-1.6451445911]:id===2?[-78.6914437508,-1.6452555922]:row.xy};
 }
 const buildings=scene.primitives.add(createShobolBuildings(C,await read('edificios'),z,marks));
 const detach=scene.postRender.addEventListener(()=>{
  if(buildings.get(0).ready){detach();buildings.syncMud();scene.requestRender()}
 });
 $('build').onchange=e=>{buildings.show=e.target.checked;scene.requestRender()};
 for(const [id,file,tint] of [['area','area','#b280ff'],['roads','referencias','#38ceff'],['houses','casas','#ffda56']]){
  let layer;
  $(id).onchange=async e=>{
   const el=e.target;el.disabled=true;
   try{
    const color=C.Color.fromCssColorString(tint);
    if(!layer)layer=await viewer.dataSources.add(C.GeoJsonDataSource.load(await read(file),{clampToGround:true,fill:color.withAlpha(.36),stroke:color}));
    layer.show=el.checked;scene.requestRender()
   }finally{el.disabled=false}
  };
 }
 const layer=await viewer.dataSources.add(new C.CustomDataSource('Depósitos'));
 const pos=([x,y],h)=>C.Cartesian3.fromDegrees(x,y,z(x,y)+h);
 const items=[], mesh=await read('superficie'),end=Math.ceil(Math.max(...mesh.nodes.map(n=>n[3])))+7;
 const bed=scene.primitives.add(new C.PrimitiveCollection());
 const xyz=[],uv=[],depth=[];
 for(const [dx,dy,h,t] of mesh.nodes){
  const pt=pos([data.center[0]+dx/111000,data.center[1]+dy/111000],0);
  xyz.push(pt.x,pt.y,pt.z);
  uv.push((dx+68)/112,(dy+56)/112);
  depth.push(h,t);
 }
 const attr=(type,n,values)=>new C.GeometryAttribute({componentDatatype:type,componentsPerAttribute:n,values});
 const geometry=new C.Geometry({attributes:{
  position:attr(C.ComponentDatatype.DOUBLE,3,new Float64Array(xyz)),
  st:attr(C.ComponentDatatype.FLOAT,2,new Float32Array(uv)),
  mudData:attr(C.ComponentDatatype.FLOAT,2,new Float32Array(depth))
 },indices:new Uint16Array(mesh.index),primitiveType:C.PrimitiveType.TRIANGLES,boundingSphere:C.BoundingSphere.fromVertices(xyz)});
 geometry.boundingSphere.radius+=2;
 const material=C.Material.fromType('Image',{image:'lodo.jpg',color:C.Color.WHITE});
 const appearance=new C.Appearance({renderState:{depthTest:{enabled:true}},material,translucent:false,closed:false,
 vertexShaderSource:`
 in vec3 position3DHigh;
 in vec3 position3DLow;
 in vec2 st;
 in vec2 mudData;
 in float batchId;
 out vec2 coords;
 out float thickness;
 out float rise;
 out vec3 eye;
 void main(){
  coords=st;
  rise=smoothstep(0.,7.,czm_batchTable_mudTime(batchId)-mudData.y);
  thickness=mudData.x*rise;
  vec4 p=czm_computePosition();
  p.xyz+=normalize(position3DHigh+position3DLow)*(thickness+.018);
  eye=(czm_modelViewRelativeToEye*p).xyz;
  gl_Position=czm_modelViewProjectionRelativeToEye*p;
 }`,
 fragmentShaderSource:`
 in vec2 coords;
 in float thickness;
 in float rise;
 in vec3 eye;
 void main(){
  vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
  if(thickness<.006) discard;
  czm_materialInput m;
  m.st=coords;
  vec3 clay=czm_getMaterial(m).diffuse;
  float light=.88+.18*abs(dot(n,normalize(vec3(.4,.75,.6))));
  float rim=1.-smoothstep(.0,.22,thickness);
  out_FragColor=czm_gammaCorrect(vec4(clay*light+vec3(.11,.064,.025)*rim+vec3(.035)*(1.-rise),1.));
 }`});
 const surface=bed.add(new C.Primitive({geometryInstances:new C.GeometryInstance({geometry,id:'mud',attributes:{
  mudTime:new C.GeometryInstanceAttribute({componentDatatype:C.ComponentDatatype.FLOAT,componentsPerAttribute:1,value:[0]})
 }}),appearance,asynchronous:false,compressVertices:false}));
 let current=0;
 function lift(v){current=v;if(surface.ready)surface.getGeometryInstanceAttributes('mud').mudTime=new Float32Array([v])}
 const ready=scene.postRender.addEventListener(()=>{if(surface.ready){ready();lift(current);scene.requestRender()}});

 const fmt=v=>v.toFixed(2).replace('.',',')+' m';
 for(const {xy,h,id,k} of data.zones){
  const valid=h>0&&h<=1.5;
  const text='Z'+id+' · '+(valid?fmt(h):h?'3 m ?':'s/d');
  const entity=layer.entities.add({position:pos(xy,5),label:{text,font:'bold 13px sans-serif',showBackground:true,backgroundColor:C.Color.fromCssColorString(valid?'#40271f':'#55545b'),disableDepthTestDistance:Number.POSITIVE_INFINITY},polyline:{positions:[pos(xy,0),pos(xy,5)],width:1,material:C.Color.WHITE}});
  items.push({entity,k});
  if(valid)items.push({k,entity:layer.entities.add({position:pos(xy,h/2),cylinder:{length:h,topRadius:.65,bottomRadius:.65,material:C.Color.ORANGE}})});
 }
 const bar=$('localStep'),btn=$('localPlay');
 let tick,closeView=null;bar.step='0.01';
 function halt(){clearInterval(tick);tick=null;btn.textContent='Reproducir'}
 function frame(i){
  bar.value=i;
  buildings.setMud(i);lift(i);
  if(closeView){
   const t=Math.max(0,Math.min(1,(i-closeView.k)/7));
   $('wallRead').textContent='Z'+closeView.id+' · '+fmt(closeView.h*t*t*(3-2*t))+' de '+fmt(closeView.h)+' · ilustrativo';
  }
  for(const {entity,k,soil} of items){
   entity.show=k<=i;
   if(soil){entity.appearance.material.uniforms.color=i<end&&i-k<2?new C.Color(1.22,1.16,1.05,1):C.Color.WHITE;}
  }
  $('avance').textContent='Expansión ilustrativa · '+Math.floor(i/end*100)+' %';
  scene.requestRender();
 }
 function animate(){if(tick)return halt();if(+bar.value>=end)frame(0);btn.textContent='Pausar';const first=performance.now(),start=+bar.value;
 tick=setInterval(()=>{const v=Math.min(end,start+(performance.now()-first)/(closeView?800:355));frame(v);if(v>=end)halt()},40)}
 bar.max=end;bar.oninput=()=>{halt();frame(+bar.value)};btn.onclick=animate;
 $('localEnd').onclick=()=>{halt();frame(end)};
 function local(on){
  halt();closeView=null;buildings.setMud(-1);$('wallRead').hidden=true;bed.show=on;layer.show=on;$('localTime').hidden=!on;$('detalle').hidden=!on;$('reconstructionSummary').hidden=on;
  document.querySelector('.pill').textContent=on?'BARRIO · ILUSTRATIVO':'MODELO 1D · SIN CALIBRAR';
  if(on){model.stopReconstruction();aim(data.center,-.32,-.61,viewer.canvas.clientWidth<650?185:108);frame(0);animate()}
  else model.startReconstruction();
 }
 $('sector').onclick=()=>local(true);
 $('overview').onclick=$('mapReconstruct').onclick=()=>local(false);
 for(const m of Object.values(marks).sort((a,b)=>a.k-b.k)){
  const button=document.createElement('button');
  button.textContent='Z'+m.id+' · '+fmt(m.h);
  button.onclick=()=>{
   halt();closeView=m;layer.show=false;
   $('wallRead').hidden=false;
   buildings.show=$('build').checked=true;
   aim(m.center,m.id===3?1.9:m.id===7?-.8:m.id===2?-1.2:-.55,-.26,viewer.canvas.clientWidth<650?24:16);
   frame(m.k);animate();
  };
  $('wallViews').append(button);
 }
 $('low').onclick=()=>{
  closeView=null;layer.show=false;$('wallRead').hidden=true;
  aim(data.center,-.47,-.34,viewer.canvas.clientWidth<650?103:63);
  halt();frame(0);animate();
 };
 const route=await fetch('avance-area-campo.geojson').then(r=>r.json());
 const path=route.features.sort((a,b)=>a.properties.stage-b.properties.stage).map(f=>{
  const ring=f.geometry.coordinates[0].slice(0,-1);
  return [0,1].map(j=>ring.reduce((s,v)=>s+v[j],0)/ring.length)
 });
 const tourBar=$('routeStep'),playTour=$('routePlay');
 let timerTour=null,front,lastFrame=-1;
 const blend=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const ease=t=>t*t*(3-2*t);
 function stopTour(){
  clearInterval(timerTour);timerTour=null;playTour.textContent='Reproducir';
 }
 function exitTour(){
  stopTour();$('routeTime').hidden=true;$('tourInfo').hidden=true;
 }
 function seekTour(sec){
  sec=Math.min(64,Math.max(0,sec));tourBar.value=sec;
  const raw=Math.min(1,sec/44)*(front.length-1),j=Math.floor(raw);
  const index=front[j]+((front[j+1]??front[j])-front[j])*(raw-j);
  const idx=Math.floor(index);
  const dest=blend(path[idx],path[Math.min(path.length-1,idx+1)],index-idx);
  if(lastFrame!==j){model.drawStage(j);lastFrame=j}
  const urban=Math.max(0,(sec-44)/20);
  bed.show=layer.show=sec>=44;
  if(sec>=44||current>0)frame(urban*end);
  const approach=ease(Math.max(0,Math.min(1,(sec-37)/17)));
  const mobile=viewer.canvas.clientWidth<650;
  if($('follow').checked)aim(blend(dest,data.center,approach),2.86-.45*approach-.72*urban,-.84+.39*approach, (mobile?455:305)*(1-approach)+(mobile?172:96)*approach);
  $('routeLabel').textContent=sec<44?'Caribes · '+Math.floor(j*5/60)+' min '+j*5%60+' s simulados':'Barrio · '+Math.floor(urban*100)+' % ilustrativo';
  document.querySelector('.pill').textContent=sec<44?'CARIBES · MODELO 1D':'BARRIO · ILUSTRATIVO';
  if(sec>=64)stopTour();
 }
 function runTour(){
  if(timerTour)return stopTour();
  const initial=+tourBar.value>=64?0:+tourBar.value;
  const time=performance.now();playTour.textContent='Pausar';
  timerTour=setInterval(()=>seekTour(initial+(performance.now()-time)/1000),50);
 }
 function begin(){
  stopTour();halt();closeView=null;lastFrame=-1;
  $('localTime').hidden=$('reconstructionSummary').hidden=$('detalle').hidden=true;
  $('routeTime').hidden=$('tourInfo').hidden=false;
  $('follow').checked=true;
  front=model.tour();
  buildings.setMud(-1);seekTour(0);runTour();
 }
 $('follow').onchange=()=>{if(!$('follow').checked)full();else seekTour(+tourBar.value)};
 $('mapReconstruct').onclick=begin;
 $('sector').onclick=()=>{exitTour();local(true)};
 $('overview').onclick=()=>{exitTour();local(false)};
 tourBar.oninput=()=>{stopTour();seekTour(+tourBar.value)};
 playTour.onclick=runTour;
 $('routeEnd').onclick=()=>{stopTour();seekTour(64)};
 begin();


})().catch(e=>{$('loading').hidden=false;$('loading').textContent=e.message;console.error(e)});



