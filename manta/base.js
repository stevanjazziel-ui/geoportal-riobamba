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
   const fade=Math.min(1,Math.max(0,1+Math.min(x,y,meta.cols-x-1,meta.rows-y-1)/48));if(!fade)return 0;
   x=Math.max(0,Math.min(meta.cols-1,x));
   y=Math.max(0,Math.min(meta.rows-1,y));
   const j=Math.min(meta.cols-2,Math.floor(x)),i=Math.min(meta.rows-2,Math.floor(y));
   const dx=x-j,dy=y-i,k=i*meta.cols+j;
   return fade*(((1-dx)*heights[k]+dx*heights[k+1])*(1-dy)+
          ((1-dx)*heights[k+meta.cols]+dx*heights[k+meta.cols+1])*dy);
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
 const getFile=async f=>{
  if(window.DecompressionStream&&['edificios.json','exposicion.json','union.bin','terreno.json'].includes(f)){
   try{const resp=await fetch(f+'.gz');if(resp.ok){const bytes=await resp.arrayBuffer();if(new Uint8Array(bytes)[0]===31)return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));return new Response(bytes)}}catch(e){console.warn(e)}
  }
  const resp=await fetch(f);if(!resp.ok)throw Error('Falta '+f);return resp
 };
 const read=async f=>(await getFile(f+'.json')).json();
 const pending=Promise.all([read('exposicion'),read('edificios')]);const meta=await read('terreno'),z=sampler(meta,meta.z);
 const viewer=new C.Viewer('viewer',{terrainProvider:localTerrain(meta,z),baseLayer:new C.ImageryLayer(new C.UrlTemplateImageryProvider({url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',maximumLevel:18,credit:'Esri y proveedores'})),animation:false,timeline:false,baseLayerPicker:false,geocoder:false,homeButton:false,sceneModePicker:false,infoBox:false,selectionIndicator:false,navigationHelpButton:false,requestRenderMode:true});
 const scene=viewer.scene;scene.globe.depthTestAgainstTerrain=true;
 function aim([x,y],heading,pitch,range){
  viewer.camera.lookAt(C.Cartesian3.fromDegrees(x,y,z(x,y)),new C.HeadingPitchRange(heading,pitch,range));
  viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);scene.requestRender()
 }
 const n=meta.cols,size=n*n,[w,s,e,north]=meta.bbox;
 const go=(x,y,d)=>{aim([x,y],-.15,-1.05,d*(innerWidth<780?1.45:1));$('panel').classList.remove('open')};
 $('tarqui').onclick=()=>go(-80.722,-.959,3900);$('jocay').onclick=()=>aim([-80.7161,-.9599],-.45,-.44,900);$('all').onclick=()=>go(-80.719,-.982,14600);
 $('info').onclick=()=>$('panel').classList.toggle('open');aim([-80.718,-.959],-.35,-.52,1550);
 const rivers=await viewer.dataSources.add(new C.CustomDataSource('Cauces'));
 for(const {geometry:{coordinates:points}} of (await read('cauces')).features){
  
  rivers.entities.add({polyline:{positions:points.filter(([x,y])=>x>w&&x<e&&y>s&&y<north).flatMap(([x,y],i,points)=>{
   if(!i)return [[x,y]];
   const [a,b]=points[i-1],m=Math.ceil(Math.hypot(x-a,y-b)*5600);
   return Array.from({length:m},(_,k)=>[a+(x-a)*(k+1)/m,b+(y-b)*(k+1)/m])
  }).map(([x,y])=>C.Cartesian3.fromDegrees(x,y,z(x,y)+10)),clampToGround:false,width:3,material:C.Color.fromCssColorString('#ffc970')}});
 }
 rivers.show=false;
 $('casas').onclick=()=>{aim([-80.7161,-.9599],-.45,-.36,420);$('panel').classList.remove('open')};
 $('rivers').onchange=()=>{rivers.show=$('rivers').checked;scene.requestRender()};
 for(const [name,x,y] of await read('lugares')){
  if(!['Nuevo Tarqui','Calle 114','San Juan','4 de Noviembre','15 de Septiembre','Tarqui Centro','Jocay','Miraflores','5 de Junio'].includes(name))continue;
  viewer.entities.add({position:C.Cartesian3.fromDegrees(x,y,z(x,y)+16),label:{text:name,font:'bold 14px sans-serif',showBackground:true,disableDepthTestDistance:Infinity,distanceDisplayCondition:new C.DistanceDisplayCondition(0,9000)}});
 }
 const xyz=[],uv=[],indices=[];
 for(let row=0;row<n;row++)for(let col=0;col<n;col++){
  const i=row*n+col,x=(col+.5)/n,y=(row+.5)/n;
  const ll=C.Cartesian3.fromDegrees(w+(e-w)*x,north-(north-s)*y,meta.z[i]);
  xyz.push(ll.x,ll.y,ll.z);uv.push(x,y);
  if(col&&row&&[i,i-1,i-n,i-n-1].every(j=>meta.land[j]))indices.push(i-n-1,i-1,i,i-n-1,i,i-n);
 }
 const geometry=new C.Geometry({attributes:{
  position:new C.GeometryAttribute({componentDatatype:C.ComponentDatatype.DOUBLE,componentsPerAttribute:3,values:new Float64Array(xyz)}),
  st:new C.GeometryAttribute({componentDatatype:C.ComponentDatatype.FLOAT,componentsPerAttribute:2,values:new Float32Array(uv)})},
  indices:new Uint32Array(indices),primitiveType:C.PrimitiveType.TRIANGLES,boundingSphere:C.BoundingSphere.fromVertices(xyz)});
 geometry.boundingSphere.radius+=15;
 const tex=new C.Texture({context:scene.context,width:n,height:n,flipY:false,pixelFormat:C.PixelFormat.RGBA,pixelDatatype:C.PixelDatatype.UNSIGNED_BYTE,sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.NEAREST,magnificationFilter:C.TextureMagnificationFilter.NEAREST})});
 const px=new Uint8Array(4*size);
 const appearance=new C.Appearance({translucent:false,closed:false,renderState:{depthTest:{enabled:true}},
 vertexShaderSource:`
 in vec3 position3DHigh;
 in vec3 position3DLow;
 in vec2 st;
 in float batchId;
 uniform sampler2D u_heights;
 out float h;
 out vec2 xy;
 out vec3 eye;
 void main(){
  vec2 code=texture(u_heights,st).rg;
  h=dot(code,vec2(255.,65280.))*.001;
  xy=st*11040.;
  vec4 q=czm_computePosition();
  q.xyz+=normalize(position3DHigh+position3DLow)*(h+.025);
  gl_Position=czm_modelViewProjectionRelativeToEye*q;
  eye=(czm_modelViewRelativeToEye*q).xyz;
 }`,fragmentShaderSource:`
 in float h;
 in vec2 xy;
 in vec3 eye;
 uniform float u_phase;uniform float u_real;
 void main(){
  vec3 norm=normalize(cross(dFdx(eye),dFdy(eye)));
  if(h<.09999)discard;
  float f=sin(xy.y*.6+sin(xy.x*.22)+u_phase)+.45*sin(xy.x*.4-xy.y*.65-u_phase);
  vec3 color=h<.30?vec3(.17,.79,.83):h<.60?vec3(.06,.53,.79):h<1.?vec3(.11,.29,.65):vec3(.39,.16,.56);
  float deep=smoothstep(.1,1.15,h);
  vec3 flood=mix(vec3(.19,.69,.92),vec3(.025,.24,.58),deep);
  flood+=vec3(.046,.037,.024)*sin(xy.x*.12+sin(xy.y*.18+u_phase*.53)+xy.y*.06+u_phase*.7);float glint=pow(max(0.,sin(.29*xy.x+.45*xy.y+f+u_phase)),8.);
  color=mix(color,flood+vec3(.06,.075,.08)*glint,u_real);
  float shine=abs(dot(normalize(vec3(.4,.6,.7)),norm));
  out_FragColor=czm_gammaCorrect(vec4(color*(.83+.17*shine)+vec3(.04)*f+.09*pow(shine,8.),1.));
 }`});
 appearance.uniforms={u_heights:tex,u_phase:0,u_real:1};
 const water=scene.primitives.add(new C.Primitive({geometryInstances:new C.GeometryInstance({geometry}),appearance,compressVertices:false,asynchronous:false}));
 water.show=false;
 $('centroNuevo').onclick=()=>go(-80.722573,-.9534901,1060);
 $('calle114').onclick=()=>go(-80.7110049,-.9607203,1200);
 $('sjuan').onclick=()=>{aim([-80.7610841,-.9975975],.1,-.77,1450);$('panel').classList.remove('open')};
 $('nov').onclick=()=>{go(-80.7247621,-.9572356,1300)};
 $('quince').onclick=()=>{aim([-80.7291954,-.9604484],.3,-.48,950);$('panel').classList.remove('open')};
 for(const el of document.querySelectorAll('[data-minute]'))el.onclick=()=>{if(!d)return;stop();draw(+el.dataset.minute/15);$('panel').classList.remove('open')};
 $('natural').onchange=()=>{appearance.uniforms.u_real=$('natural').checked?1:0;$('legend').style.display=$('natural').checked?'none':'flex';scene.requestRender()};
 let ortho;
 $('ortho').onchange=async ev=>{
  if(!ortho)ortho=viewer.imageryLayers.addImageryProvider(await C.SingleTileImageryProvider.fromUrl('igm.jpg',{rectangle:C.Rectangle.fromDegrees(...await read('igm')),credit:'IGM Ecuador · Manta 19/04/2016'}));
  ortho.show=$('ortho').checked;scene.requestRender();
 };
 $('low').onclick=()=>{aim([-80.7178,-.9585],.32,-.28,825);$('panel').classList.remove('open')};
 $('junio').onclick=()=>aim([-80.72822,-.95816],.31,-.45,780);
 $('water').onchange=()=>{water.show=$('water').checked;scene.requestRender()};
 let plane,arr,d,handle,point=null,serial=0;
 const fmt=v=>v.toLocaleString('es-EC',{maximumFractionDigits:1});
 const val=new Float32Array(size);
 const [{stats:totals,marks},allData]=await pending;
 let selected=null,highlight=null,lastFrame=0;
 const layers=new Set();
 function exposure(mark){
  let mean=0,pct=0,top=0;
  for(const [c,w] of mark.parts){mean+=val[c]*w;top=Math.max(top,val[c]);if(val[c]>=100)pct+=w}
  mark.h=mean/Math.max(1e-9,mark.cov)/1000;
  mark.now=pct*100;mark.top=top;
 }
 function choose(id){
  selected=id;
  if(highlight)viewer.entities.remove(highlight);
  if(id){
   const [x,y]=marks[id].center;
   highlight=viewer.entities.add({position:C.Cartesian3.fromDegrees(x,y,z(x,y)+6),label:{text:'Agua exterior',font:'bold 15px sans-serif',pixelOffset:new C.Cartesian2(0,-24),showBackground:true,disableDepthTestDistance:Infinity},point:{pixelSize:9,color:C.Color.CYAN,outlineColor:C.Color.BLACK,outlineWidth:2,disableDepthTestDistance:Infinity}});
  }
  inspect();scene.requestRender()
 }
 $('ejemplo').onclick=()=>{stop();draw(d.times.length-1,true);choose('411660995');aim(marks[selected].center,.2,-.47,105);$('panel').classList.remove('open')};
 function inspect(){
  if(selected){
   const a=marks[selected];exposure(a);if(highlight)highlight.label.text=a.parts.length?(lastFrame===d.times.length?'Máx. exterior '+fmt(a.max/10):'Media exterior '+fmt(a.h*100))+' cm':'Sin dato';
   $('spot').textContent='Edificio '+selected+' · '+(!a.parts.length?'Sin dato fuera del cauce':(lastFrame===d.times.length?'Media de máximos':'Media exterior')+' '+fmt(a.h*100)+' cm · Máxima del recorrido '+fmt(a.max/10)+' cm · Huella ≥10 cm '+fmt(a.now)+' %'+(a.cov<.9999?' · Cobertura parcial':'')+(a.max>=3000?' · Pico sin verificar':''));
   return
  }
  if(point===null)return;
  $('spot').textContent=point<0||!meta.land[point]?'Fuera de las celdas terrestres':(val[point]<100?'Menos de 10 cm':fmt(val[point]/10)+' cm')+' · '+(meta.river[point]?'Agua dentro del cauce estimado':'Profundidad sobre terreno')+' · 30 m'+(val[point]>=3000&&!meta.river[point]?' · Pico sin verificar':'');
 }
 viewer.screenSpaceEventHandler.setInputAction(ev=>{
  const hit=scene.drillPick(ev.position,12,1,1).find(o=>o.id?.building);
  if(hit){choose(hit.id.building.id);return}
  choose(null);
  const p=scene.globe.pick(viewer.camera.getPickRay(ev.position),scene);if(!p)return;
  const ll=C.Cartographic.fromCartesian(p),x=Math.floor(n*(C.Math.toDegrees(ll.longitude)-w)/(e-w)),y=Math.floor(n*(north-C.Math.toDegrees(ll.latitude))/(north-s));
  point=x<0||x>=n||y<0||y>=n?-1:y*n+x;inspect();
 },C.ScreenSpaceEventType.LEFT_CLICK);
 const colors=[[87,224,230,176],[19,139,215,198],[34,71,168,213],[105,40,134,222]];
 const sections=[['Manta',148,99,0,1,'#008576'],['Burro',197,106,1,0,'#7652ac']];
 const ll=(x,y)=>[w+x*(e-w)/n,north-y*(north-s)/meta.rows];
 sections.forEach(([name,x,y,u,b,color],i)=>{
  const line=Array.from({length:11},(_,j)=>{
   const [a,c]=ll(x+u*(j-5),y+b*(j-5));
   return C.Cartesian3.fromDegrees(a,c,z(a,c)+4)
  });
  rivers.entities.add({polyline:{positions:line,width:5,material:C.Color.fromCssColorString(color)}});
  $('section'+i).onclick=()=>{go(...ll(x,y),1350);rivers.show=$('rivers').checked=true};
 });
 const axes=(await read('cauces')).features.map(({geometry},i)=>{
  const pts=geometry.coordinates.filter(([x,y])=>x>w&&x<e&&y>s&&y<north);if(i)pts.reverse();
  let distance=0,last,axis=[];
  for(const pt of pts){
   const [x,y]=coordinateIndex(meta,...pt);
   if(last){
    const dx=x-last[0],dy=y-last[1],len=Math.hypot(dx,dy),m=Math.ceil(len*3);
    for(let k=1;k<=m;k++){
     const xx=last[0]+dx*k/m, yy=last[1]+dy*k/m;
     const cell=Math.round(yy)*n+Math.round(xx);
     distance+=len*30/m;
     if(axis.at(-1)?.cell!==cell)axis.push({distance,cell,pt:ll(xx+.5,yy+.5)});
    }
   }
   last=[x,y]
  }
  return axis
 });
 function pathDepth(){
  const axis=axes[+$('axis').value],end=axis.at(-1).distance;
  const high=Math.max(0,...axis.map(p=>(val[p.cell]/1000)));
  const line=axis.map(p=>(260*p.distance/end)+','+(57-54*(val[p.cell]/1000)/Math.max(.5,high))).join(' ');
  $('depthChart').innerHTML='<polygon fill="#b9e4ee" points="0,57 '+line+' 260,57"/><polyline stroke="#007599" fill="none" stroke-width="1.6" points="'+line+'"/>';
  $('scale').textContent=(end/1000).toFixed(1)+' km · pico sin verificar '+high.toFixed(2)+' m';
 }
 $('axis').onchange=pathDepth;
 $('depthChart').onclick=ev=>{
  const axis=axes[+$('axis').value],box=ev.currentTarget.getBoundingClientRect();
  const at=(ev.clientX-box.left)/box.width*axis.at(-1).distance;
  const sample=axis.find(p=>p.distance>=at)||axis.at(-1);
  point=sample.cell;inspect();go(...sample.pt,1150)
 };
 $('csv').onclick=()=>{
  const rows=['min_simulados,Manta_Q300_m3s,Manta_hmax_m,Manta_Q180_m3s,Burro_Q300_m3s,Burro_hmax_m,Burro_Q180_m3s',...d.series.map((r,i)=>[d.times[i],...r].join(','))];
  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));link.download='Escorrentia_simulada_'+$('case').value+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 };


 function profile(v,peak){
  const data=d.series, a=Math.floor(v),f=v-a;
  sections.forEach(([name,x,y,u,b,color],i)=>{
   const s=i*3, vals=data.map(r=>r[s]),hi=Math.max(0.01,...vals),lo=Math.min(0,...vals);
   const value=j=>peak?Math.max(...data.map(r=>r[j])):data[a][j]*(1-f)+(data[a+1]||data[a])[j]*f;
   const X=k=>k*260/(data.length-1),Y=q=>3+30*(hi-q)/(hi-lo);
   $('value'+i).textContent=value(s).toFixed(1)+' m³/s  ·  '+value(s+1).toFixed(2)+' m';
   $('plot'+i).innerHTML='<path stroke="#bbcbd0" d="M0 '+Y(0)+'h260"/><polyline fill="none" stroke="'+color+'" stroke-width="2" points="'+vals.map((q,k)=>X(k)+','+Y(q)).join(' ')+'"/>'+(peak?'':'<path stroke="#102938" d="M'+X(v)+' 0v36"/>');
   $('small'+i).textContent='Franja central de 180 m · '+value(s+2).toFixed(1)+' m³/s';
  });
  $('mode').textContent=peak?'Máximos independientes cada 15 min':'Flujo neto y profundidad máxima · 300 m';
 }

 function draw(v,peak=false){
  if(!arr)return;
  profile(v,peak);const k=peak?d.times.length:Math.floor(v),f=peak?0:v-k;
  let count=0,urban=0;
  for(let j=0;j<size;j++){
   const h=val[j]=arr[k*size+j]*(1-f)+(f?arr[(k+1)*size+j]*f:0);
   const mm=Math.round(h);
   px[j*4]=mm&255;px[j*4+1]=mm>>8;
   if(h>=100){count++;if(!meta.river[j])urban++}
  }
  lastFrame=peak?d.times.length:Math.round(v);
  const [res,num]=totals[lastFrame];localInfo();
  $('impacto').textContent=(peak?'Total · Recorrido':'Total · '+lastFrame*15+' min')+' · ≈'+(Math.round(res/100)*100).toLocaleString('es-EC')+' residentes · '+num.toLocaleString('es-EC')+' edificios expuestos';
  for(const mark of exposed)exposure(mark);
  for(const layer of layers)layer.syncMud();
  pathDepth();tex.copyFrom({source:{width:n,height:n,arrayBufferView:px}});
  water.show=$('water').checked;appearance.uniforms.u_phase=v*2.2;

  const m=Math.round(v*15),i=Math.floor(m/60),u=m/60-i;
  const tide=d.tide[i]*(1-u)+d.tide[i+1]*u;
  const delayed=peak?1:Math.max(0,Math.min((m-300)/70,(570-m)/200));const wave=peak?1:Math.max(0,Math.min((m-240)/70,(510-m)/200));
  $('source').textContent=(peak?'Picos externos':'Entrada al cauce')+' · Manta '+(227.9*delayed).toFixed(1)+' m³/s · Burro '+(65.7*wave).toFixed(1)+' m³/s';
  $('rain').textContent='Lluvia acumulada · '+(157*(peak?1:Math.min(1,m/360))).toFixed(1)+' de 157 mm';
  $('sea').textContent=peak?'Marea relativa · ciclo simulado':'Marea relativa · '+(tide>=0?'+':'')+tide.toFixed(2)+' m';
  $('tchart').innerHTML='<path stroke="#8ca5b5" stroke-dasharray="4 3" d="M0 21h260"/><polyline fill="none" stroke="#007290" stroke-width="2" points="'+d.tide.slice(0,19).map((q,k)=>k*260/18+','+(21-q*25)).join(' ')+'"/>'+(peak?'':'<circle fill="#df7435" r="4" cx="'+(m*260/1080)+'" cy="'+(21-25*tide)+'"/>');
  $('detail').textContent='Burro desde 4 h · Manta desde 5 h · Malla de 30 m';
  $('status').textContent=(peak?'Máximos en distintos momentos':i+' h '+m%60+' min · '+(m<240?'Lluvia y marea':m<300?'Lluvia, Burro y marea':m<360?'Lluvia, ríos y marea':m<510?'Ríos y marea':m<570?'Manta y marea':'Recesión y marea'))+' · '+fmt(count*.0009)+' km² ≥ 10 cm · '+fmt(urban*.09)+' ha fuera de los cauces modelados';
  $('time').value=v;inspect();scene.requestRender();
 }
 function stop(){clearInterval(handle);handle=null;$('play').textContent='Reproducir'}
 function play(){
  if(handle)return stop();
  let v=+$('time').value;if(v>=d.times.length-1)v=0;
  $('play').textContent='Pausar';
  handle=setInterval(()=>{v=Math.min(d.times.length-1,v+.16);draw(v);if(v>=d.times.length-1)stop()},125)
 }
 $('play').onclick=play;$('time').oninput=()=>{stop();draw(+$('time').value)};$('peak').onclick=()=>{stop();draw(d.times.length-1,true)};
 async function load(){
  const id=++serial,key=$('case').value;stop();
  for(const a of ['play','peak','time','csv','axis'])$(a).disabled=true;
  const [r,series,b]=await Promise.all([read(key),read(key+'.perfil'),getFile(key+'.bin').then(r=>r.arrayBuffer())]);
  if(id!==serial)return;
  if(series.length!==r.times.length)throw Error('Serie incompleta');d=r;d.series=series;arr=new Uint16Array(b);if(arr.length!==(d.times.length+1)*size)throw Error('Datos incompletos');
  $('time').max=d.times.length-1;draw(0);for(const a of ['play','peak','time','csv','axis'])$(a).disabled=false;play()
 }
 $('case').onchange=()=>load().catch(err=>$('status').textContent=err.message);
 async function sectionsUI(){
  const cuts=(await (await fetch('secciones.geojson')).json()).features;
  let mark;
  cuts.forEach(({properties:r},i)=>$('corte').add(new Option(r.rio+' · sección '+r.id,i)));
  $('corte').onchange=()=>{
   if(mark)viewer.entities.remove(mark);
   $('datoCorte').textContent='';
   const item=cuts[$('corte').value];
   if(item){
    const r=item.properties, pts=item.geometry.coordinates;
    stop();
    mark=viewer.entities.add({polyline:{positions:pts.map(([x,y])=>C.Cartesian3.fromDegrees(x,y,z(x,y)+6)),width:5,material:C.Color.CYAN}});
    go((pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2,580);
    $('datoCorte').textContent='Ancho aproximado '+r.ancho_m+' m · Caudal de prueba '+r.Q_ref+' m³/s · Tirante ideal '+r.tirante_m+' m · Sensibilidad '+r.sens_min+' a '+r.sens_max+' m.';
   }
   scene.requestRender()
  };
  $('cortes').ontoggle=()=>{if(!$('cortes').open){$('corte').value='';$('corte').onchange()}};
 }
 sectionsUI().catch(()=>$('datoCorte').textContent='Secciones no disponibles');
 const areas=await read('zonas');
 for(const key of Object.keys(areas).sort())$('zona').add(new Option(key,key));
 function localInfo(){
  const key=$('zona').value,info=areas[key];
  $('local').hidden=!info;
  if(info){
   const [ha,pers,ed]=info.series[lastFrame];
   $('local').textContent=key+' · 300 m · '+fmt(ha)+' ha · ≈'+Math.round(pers/10)*10+' residentes · '+ed+' edificios';
  }
 }
 $('zona').onchange=()=>{
  localInfo();
  const area=areas[$('zona').value];
  if(area)go(area.x,area.y,1300);
  else $('all').click()
 };
 for(const [id,key] of Object.entries({sjuan:'San Juan',centroNuevo:'Nuevo Tarqui',calle114:'Calle 114',nov:'4 de Noviembre',jocay:'Jocay',quince:'15 de Septiembre',junio:'5 de Junio',all:'',tarqui:'',casas:'Jocay',ejemplo:'Jocay'})){
  $(id).addEventListener('click',()=>{$('zona').value=key;localInfo();$('panel').classList.remove('open')});
 }
 const exposed=Object.values(marks).filter(a=>a.max>=100);
 await load();

 const blocks=scene.primitives.add(new C.PrimitiveCollection());
 $('build').onchange=()=>{blocks.show=$('build').checked;scene.requestRender()};
 const ground=sampler(meta,meta.original);
 const data=allData,tiles=new Map();
 for(const f of data.features){
  const [x,y]=marks[f.properties.id].center;
  const tx=Math.floor(x*350),ty=Math.floor(y*350),key=tx+','+ty;
  if(!tiles.has(key))tiles.set(key,{x:(tx+.5)/350,y:(ty+.5)/350,features:[]});
  tiles.get(key).features.push(f);
 }
 let queue=[],loading=false,previous='';
 function next(){
  const tile=queue.shift();
  if(!tile){loading=false;return}
  loading=true;
  if(!tile.layer){
   const layer=blocks.add(createShobolBuildings(C,tile,ground,marks));layers.add(layer);tile.layer=layer;
   const off=scene.postRender.addEventListener(()=>{if(layer.isDestroyed()){off();return}if(layer.get(0)?.ready){off();layer.syncMud();scene.requestRender()}});
   scene.requestRender();
  }
  requestAnimationFrame(next)
 }
 function refresh(){
  const cam=viewer.camera,ray=cam.getPickRay(new C.Cartesian2(scene.canvas.clientWidth/2,scene.canvas.clientHeight/2));
  const pt=scene.globe.pick(ray,scene)||cam.pickEllipsoid(new C.Cartesian2(scene.canvas.clientWidth/2,scene.canvas.clientHeight/2));
  if(!pt)return;
  const ll=C.Cartographic.fromCartesian(pt),x=C.Math.toDegrees(ll.longitude),y=C.Math.toDegrees(ll.latitude);
  const radius=Math.min(2200,Math.max(920,C.Cartesian3.distance(cam.positionWC,pt)*1.04));
  const key=[Math.round(x*900),Math.round(y*900),Math.round(radius/100),blocks.show].join();
  if(key===previous)return; previous=key;
  queue=[];
  for(const t of tiles.values()){
   t.distance=Math.hypot(x-t.x,y-t.y)*111000;
   if(t.layer&&t.distance>radius+600){layers.delete(t.layer);blocks.remove(t.layer);t.layer=null}
   if(blocks.show&&!t.layer&&t.distance<radius+215)queue.push(t)
  }
  queue.sort((a,b)=>a.distance-b.distance);
  if(!loading)next();
 }
 $('avance').textContent=data.features.length.toLocaleString('es-EC')+' huellas · Edificios 3D al acercarte';
 $('build').onchange=()=>{blocks.show=$('build').checked;refresh();scene.requestRender()};
 viewer.camera.moveEnd.addEventListener(refresh);setInterval(refresh,650);refresh();scene.requestRender();
})().catch(err=>{console.error(err);$('status').textContent=err.message})
