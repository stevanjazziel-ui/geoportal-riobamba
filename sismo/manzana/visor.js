import {dataUrl,dataResponse} from '../datos-web.js?v=hist1797a';
import * as THREE from 'three';
import {OrbitControls} from '../piloto3d/vendor/OrbitControls.js';
import {initializeRectification,rectifyMesh} from '../area3d/rectificar.js?v=1';

const $=id=>document.getElementById(id);
let block,manifest,data,selectedId,playing=false,time=0,last=performance.now(),lastPaint=0,amplification=10,speed=1;
let scene,camera,renderer,controls,groundGroup,buildings=new Map(),currentGround=[0,0],currentResponses={};
let originalMesh,photoParts=[],genericGround=[],textureMode=true;
let auxiliary,auxiliaryBank,auxiliaryGround,auxiliaryCase,structuralLimits;
let demoBuilding=null,demoStart=4;
const baseResponses=new Map(),failureCache=new WeakMap();
const failureNow=new Map();
const dustSprites=[],debrisPieces=[];
let rebuiltManifest=null;
const rebuiltEdges=new Set();
let destructionMetadata=null,destructionEvents=new Map();
const auxiliaryIds=new Set(),auxiliaryCases=new Map();
let types, alternate=null, alternateProfile=null, revision=0;
const bankCache=new Map();
const activeResponse=id=>id===selectedId&&alternate?alternate:baseResponses.get(id)??data.responses[id];
function familyFor(id){
 if(id===selectedId&&alternateProfile){
  return Math.max(0,['Rígido','Intermedio','Flexible'].indexOf(alternateProfile.family));
 }
 return buildings.get(id)?.estimatedFamily??1;
}
function failureStage(id,r,time){
 const item=buildings.get(id),family=familyFor(id),floors=item.b.floors;
 let record=failureCache.get(r);
 if(!record){
  const prepared=item.footprint&&!(id===selectedId&&alternate)?destructionEvents.get(rebuiltManifest.parcel_start+item.footprint-1):null;
  if(prepared){
   const convert=v=>v<0?Infinity:v;
   record={onset:convert(prepared[1]),moderate:convert(prepared[2]),partial:convert(prepared[3]),complete:convert(prepared[4])};
  }else{
  const limits=structuralLimits[(floors-1)*3+family],height=floors*item.b.story_height_m;
  const crossing=threshold=>r.relative_e_m.findIndex((e,i)=>Math.hypot(e.at(-1),r.relative_n_m[i].at(-1))/height>=threshold);
  const onset=crossing(limits[0]),moderate=crossing(limits[1]),partial=crossing(limits[2]),complete=crossing(limits[3]);
  record={onset:onset<0?Infinity:onset*data.dt_s,moderate:moderate<0?Infinity:moderate*data.dt_s,partial:partial<0?Infinity:partial*data.dt_s,complete:complete<0?Infinity:complete*data.dt_s};
  }
  failureCache.set(r,record);
 }
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const partial=Math.max(smooth((time-record.partial)/2.2),id===demoBuilding?smooth((time-demoStart)/1.7):0);
 const complete=Math.max(smooth((time-record.complete)/3.6),id===demoBuilding?smooth((time-demoStart-1.7)/3.2):0);
 const cracking=Math.max(smooth((time-record.onset)/1.2)*.45,smooth((time-record.moderate)/1.7)*.75,partial,complete);
 return {partial,complete,family,cracking,age:time-Math.min(record.partial,id===demoBuilding?demoStart:Infinity),moderateStart:record.moderate,partialStart:Math.min(record.partial,id===demoBuilding?demoStart:Infinity),completeStart:Math.min(record.complete,id===demoBuilding?demoStart+1.7:Infinity)};
}
function photographicMaterial(texture){
 const damageUniform={value:0};
 const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});
 material.userData.damage=damageUniform;
 material.onBeforeCompile=shader=>{
  shader.uniforms.uCracking=damageUniform;
  shader.vertexShader='varying vec3 localSurface;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalSurface=position;');
  shader.fragmentShader='varying vec3 localSurface; uniform float uCracking;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   if(uCracking>0.0){
    vec3 direction=abs(normalize(cross(dFdx(localSurface),dFdy(localSurface))));
    vec2 p=direction.y>.65?localSurface.xz:(direction.x>direction.z?localSurface.zy:localSurface.xy);
    float line=abs(fract(.62*p.x-.39*p.y+.08*sin(7.0*p.y))-.5);
    float width=.008+uCracking*.025,aa=max(.007,fwidth(line));
    float crack=(1.0-smoothstep(width,width+aa,line))*uCracking;
    float chipped=(1.0-smoothstep(width*3.0,width*3.0+aa,line))*smoothstep(.58,1.0,uCracking);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.36,.29),chipped*.6);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.044,.034),crack*.9);
   }`);
 };
 return material;
}
function createFailureEffects(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,3,64,64,64);
 g.addColorStop(0,'rgba(191,174,150,.55)');g.addColorStop(.5,'rgba(168,151,130,.4)');g.addColorStop(1,'rgba(163,145,123,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const geometry=new THREE.DodecahedronGeometry(.27,0),debrisMaterial=new THREE.MeshLambertMaterial({color:'#a89d8c'});
 for(let k=0;k<48;k++){
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,opacity:0}));
  const chunk=new THREE.Mesh(geometry,debrisMaterial);
  sprite.visible=chunk.visible=false;groundGroup.add(sprite,chunk);dustSprites.push(sprite);debrisPieces.push(chunk);
 }
}
function paintFailureEffects(){
 dustSprites.forEach(p=>p.visible=false);debrisPieces.forEach(p=>p.visible=false);
 if(!$('collapse').checked)return;
 let count=0;
 for(const [id,failure] of failureNow){
  if(failure.partial<=0||failure.age<0)continue;
  const item=buildings.get(id),x=item.center[0],z=-item.center[1],height=item.b.height_m;
  for(let k=0;k<8&&count<dustSprites.length;k++,count++){
   const age=failure.age-.12*k;if(age<0)continue;
   const angle=k*2.4,travel=Math.min(age,2.4),dust=dustSprites[count],chip=debrisPieces[count];
   dust.visible=age<9;dust.position.set(x+Math.cos(angle)*age,1.3+age*.4,z+Math.sin(angle)*age);
   dust.scale.setScalar(3+age*1.6);dust.material.opacity=Math.max(0,.7*(1-age/9));
   chip.visible=true;chip.position.set(x+Math.cos(angle)*travel*1.4,.25+Math.max(0,height*(.35+k*.06)-4.905*age*age),z+Math.sin(angle)*travel*1.4);
   chip.rotation.set(age*1.8,angle,age*.7);
  }
 }
}
function failureOffset(id,q,x,y,z,height,floors){
 const state=failureNow.get(id);
 if(!state||q<=.05||!$('collapse').checked)return [0,0,0];
 const {partial,complete,family}=state;
 if(partial<=0&&complete<=0)return [0,0,0];
 const item=buildings.get(id),u=Math.min(1,q/floors),top=u*height;
 const seed=Number(id.replace(/\D/g,''))||1,angle=seed*2.39996;
 const loss=Math.min(.94*top,top*(partial*(family===0?.39:family===1?.30:.17)*(1-complete)+complete*(family===0?.87:family===1?.84:.76)));
 const sway=top*(partial*(family===2?.18:.075)+complete*.19),spread=complete*u*(family===0?.48:.26);
 return [Math.cos(angle)*sway+(x-item.center[0])*spread,-loss,Math.sin(angle)*sway+(z+item.center[1])*spread];
}
function addBaseResponses(id){
 baseResponses.clear();
 if(!auxiliaryBank)return;
 for(const [key,item] of buildings){
  const east=item.center[0]+originalMesh.origin_utm_m[0]-auxiliary.origin_utm_m[0],north=item.center[1]+originalMesh.origin_utm_m[1]-auxiliary.origin_utm_m[1];
  const x=Math.floor(east-auxiliary.west),y=Math.floor(auxiliary.north-north);
  const footprint=x>=0&&y>=0&&x<auxiliary.width&&y<auxiliary.height?auxiliary.grid[y*auxiliary.width+x]:0;
  item.footprint=footprint;
  const family=footprint?auxiliary.rows[footprint-1][0]%3:1;
  item.estimatedFamily=family;
  const site=types.assignments[key],profile=(site.floors-1)*3+family,pga=site.pga[id];
  const e=[],n=[];
  for(let t=0;t<types.samples;t++){
   const offset=((site.group*24+profile)*types.samples+t)*18;
   const east=[],north=[];
   for(let f=1;f<=site.floors;f++){east.push(auxiliaryBank[offset+f*2]*pga);north.push(auxiliaryBank[offset+f*2+1]*pga);}
   e.push(east);n.push(north);
  }
  baseResponses.set(key,{...data.responses[key],relative_e_m:e,relative_n_m:n});
 }
}
async function compare(){
 const request=++revision;
 const mode=$('typology').value,id=selectedId;
 alternate=null;alternateProfile=null;
 stop();applyTime();
 if(!data||mode==='base'){renderComparison();return;}
 const sid=data.id,site=types.assignments[id],profile=(site.floors-1)*3+types.options[mode];
 $('comparison').textContent='Cargando el perfil estructural…';
 try{
  if(!bankCache.has(sid)){
   bankCache.set(sid,dataResponse('zonificacion/dinamica/'+sid+'-respuestas.bin')
    .then(r=>r.arrayBuffer()).then(b=>new Float32Array(b)).catch(error=>{bankCache.delete(sid);throw error;}));
  }
  const bank=await bankCache.get(sid);
  if(request!==revision)return;
  if(bank.length!==3*24*types.samples*18)throw Error('Banco incompatible con el piloto');
  alternate={...data.responses[id],relative_e_m:[],relative_n_m:[]};
  const peak=site.pga[sid];
  for(let t=0;t<types.samples;t++){
   const offset=((site.group*24+profile)*types.samples+t)*18;
   const east=[],north=[];
   for(let f=1;f<=site.floors;f++){
    east.push(bank[offset+f*2]*peak);
    north.push(bank[offset+f*2+1]*peak);
   }
   alternate.relative_e_m.push(east);
   alternate.relative_n_m.push(north);
  }
  alternateProfile=types.profiles[profile];
  selectBuilding(id,true);
 }catch(error){if(request===revision)$('comparison').textContent=error.message;}
}
function renderComparison(){
 if(!data||!selectedId)return;
 const active=activeResponse(selectedId), original=baseResponses.get(selectedId)??data.responses[selectedId];
 const height=buildings.get(selectedId).b.story_height_m;
 const measure=r=>{
  let roof=0,drift=0;
  for(let i=0;i<r.relative_e_m.length;i++){
   const e=r.relative_e_m[i],n=r.relative_n_m[i];
   roof=Math.max(roof,Math.hypot(e.at(-1),n.at(-1)));
   for(let f=0;f<e.length;f++)drift=Math.max(drift,
    Math.hypot(e[f]-(e[f-1]??0),n[f]-(n[f-1]??0))/height);
  }
  return (roof*100).toFixed(2)+' cm de techo · '+(drift*100).toFixed(3)+' % de deriva entre pisos';
 };
 $('comparison').textContent=alternate?'Original: '+measure(original)+'. Hipótesis: '+measure(active)+'.':'Picos del registro: '+measure(original)+'.';
}
const caseCache=new Map(),raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
function at(values,t){const x=Math.max(0,Math.min(values.length-1,t/data.dt_s)),i=Math.min(values.length-2,Math.floor(x)),f=x-i;return values[i]*(1-f)+values[i+1]*f;}
function floorAt(values,t,k){if(k===0)return 0;const x=Math.max(0,Math.min(values.length-1,t/data.dt_s)),i=Math.min(values.length-2,Math.floor(x)),f=x-i;return values[i][k-1]*(1-f)+values[i+1][k-1]*f;}
function stop(){playing=false;$('play').textContent='▶ Ver sismo';$('play').setAttribute('aria-pressed','false');}
function play(){if(!data)return;if(time>=data.duration_s)time=0;playing=true;last=performance.now();$('play').textContent='Ⅱ Pausar';$('play').setAttribute('aria-pressed','true');$('status').textContent='Suelo móvil + respuesta relativa por pisos · cámara estable';}
function reset(){stop();time=0;applyTime();$('status').textContent='Inicio restaurado · suelo y prototipos en reposo';}
function makeLabel(text){const c=document.createElement('canvas');c.width=160;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='#142c38e8';ctx.beginPath();ctx.roundRect(3,3,154,58,12);ctx.fill();ctx.font='bold 33px Segoe UI';ctx.textAlign='center';ctx.fillStyle='#f4fbfd';ctx.fillText(text,80,45);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));sprite.scale.set(5.8,2.32,1);return sprite;}
function slabMesh(poly,y,color,depth=.14){const shape=new THREE.Shape(poly.map(p=>new THREE.Vector2(p[0],p[1])));const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false});geo.rotateX(-Math.PI/2);const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.95}));mesh.position.y=y;mesh.receiveShadow=true;return mesh;}
function linePolygon(poly,y,color,opacity=1){const points=poly.map(p=>new THREE.Vector3(p[0],y,-p[1]));return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity}));}
function buildPrototype(b,index){
  const positions=[],colors=[],palette=[new THREE.Color('#d6cfbf'),new THREE.Color('#b6c7ce'),new THREE.Color('#c7b4a0')],wall=palette[index%3],glass=new THREE.Color('#547e91'),band=new THREE.Color('#8f9c9f'),roof=new THREE.Color('#68797d');
  const addTri=(a,c,d,color)=>{for(const p of [a,c,d]){positions.push(...p);colors.push(color.r,color.g,color.b);}};
  const quad=(a,c,d,e,color)=>{addTri(a,c,d,color);addTri(a,d,e,color);};
  const poly=b.polygon,points=poly.map(p=>new THREE.Vector2(p[0],p[1]));
  for(let f=0;f<b.floors;f++){
    const low=f*b.story_height_m,high=(f+1)*b.story_height_m;
    for(let j=0;j<poly.length;j++){
      const a=poly[j],c=poly[(j+1)%poly.length],dx=c[0]-a[0],dn=c[1]-a[1],length=Math.hypot(dx,dn);if(length<.01)continue;
      quad([a[0],low,-a[1]],[c[0],low,-c[1]],[c[0],high,-c[1]],[a[0],high,-a[1]],wall);
      quad([a[0],high-.16,-a[1]],[c[0],high-.16,-c[1]],[c[0],high,-c[1]],[a[0],high,-a[1]],band);
      const count=Math.floor(length/2.5);
      for(let w=0;w<count;w++){
        const mid=(w+.5)/count,half=Math.min(.7/length,.35/count),offset=.018;
        const normal=[dn/length, -dx/length];
        const x1=a[0]+dx*(mid-half)+normal[0]*offset,n1=a[1]+dn*(mid-half)+normal[1]*offset;
        const x2=a[0]+dx*(mid+half)+normal[0]*offset,n2=a[1]+dn*(mid+half)+normal[1]*offset;
        quad([x1,low+.8,-n1],[x2,low+.8,-n2],[x2,high-.6,-n2],[x1,high-.6,-n1],glass);
      }
    }
  }
  const triangles=THREE.ShapeUtils.triangulateShape(points,[]);
  for(const tri of triangles)addTri(...tri.map(i=>[poly[i][0],b.height_m,-poly[i][1]]),roof);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.userData.id=b.id;groundGroup.add(mesh);
  const edgeGeo=new THREE.EdgesGeometry(geo,28),edges=new THREE.LineSegments(edgeGeo,new THREE.LineBasicMaterial({color:'#283d46',transparent:true,opacity:.38}));edges.frustumCulled=false;groundGroup.add(edges);
  const ghost=linePolygon(poly,b.height_m+.04,'#f2ffff',.6);groundGroup.add(ghost);
  const center=poly.reduce((s,p)=>[s[0]+p[0]/poly.length,s[1]+p[1]/poly.length],[0,0]);const label=makeLabel(b.id);groundGroup.add(label);
  const item={b,mesh,edges,ghost,label,center,base:Float32Array.from(positions),edgeBase:Float32Array.from(edgeGeo.attributes.position.array),testBase:-1,testRoof:-1};
  for(let i=0;i<positions.length;i+=3){if(positions[i+1]===0&&item.testBase<0)item.testBase=i;if(Math.abs(positions[i+1]-b.height_m)<.001&&item.testRoof<0)item.testRoof=i;}
  buildings.set(b.id,item);
}
function initScene(){
  scene=new THREE.Scene();scene.background=new THREE.Color('#cddce5');scene.fog=new THREE.Fog('#cddce5',250,650);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;$('viewport').append(renderer.domElement);
  camera=new THREE.PerspectiveCamera(42,1,.2,1500);camera.position.set(125,110,145);
  controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,5,0);controls.enableDamping=false;controls.maxPolarAngle=Math.PI*.47;controls.minDistance=12;controls.maxDistance=400;controls.update();
  scene.add(new THREE.HemisphereLight('#e5f4ff','#81806f',2.2));const sun=new THREE.DirectionalLight('#fff3d6',3.2);sun.position.set(-80,140,70);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-105,right:105,top:105,bottom:-105,near:1,far:350});sun.shadow.bias=-.0003;scene.add(sun);
  const staticFloor=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshStandardMaterial({color:'#afc2cb',roughness:1}));staticFloor.rotation.x=-Math.PI/2;staticFloor.position.y=-1.8;staticFloor.receiveShadow=true;scene.add(staticFloor);
  const grid=new THREE.GridHelper(240,24,'#718e9e','#9bb0ba');grid.position.y=-1.77;scene.add(grid);
  const bounds=block.bounds_local_m,w=bounds[2]-bounds[0],d=bounds[3]-bounds[1];groundGroup=new THREE.Group();scene.add(groundGroup);
  const plate=new THREE.Mesh(new THREE.BoxGeometry(w+26,1.25,d+26),new THREE.MeshStandardMaterial({color:'#556a74',roughness:1}));plate.position.set((bounds[0]+bounds[2])/2,-.8,-(bounds[1]+bounds[3])/2);plate.receiveShadow=true;groundGroup.add(plate);
  for(const p of block.parcels){groundGroup.add(slabMesh(p.polygon,-.14,'#a7aaa1',.12));groundGroup.add(linePolygon(p.polygon,.005,'#d4d9cb',.8));}
  // Roads/markings and parcels all move with the same ground plate.
  for(const side of [-1,1])for(let i=-45;i<50;i+=9){const stripe=new THREE.Mesh(new THREE.PlaneGeometry(3,.18),new THREE.MeshBasicMaterial({color:'#e4e1cb'}));stripe.rotation.x=-Math.PI/2;stripe.position.set(i,-.16,side*(d/2+7));groundGroup.add(stripe);const stripe2=stripe.clone();stripe2.rotation.z=Math.PI/2;stripe2.position.set(side*(w/2+7),-.16,i);groundGroup.add(stripe2);}
  genericGround=[...groundGroup.children];block.buildings.forEach(buildPrototype);createFailureEffects();
  for(const x of [-1,1])for(const z of [-1,1]){const marker=new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,2,10),new THREE.MeshStandardMaterial({color:'#f1f6f6'}));marker.position.set(x*(w/2+18),-.7,z*(d/2+18));scene.add(marker);}
  const north=makeLabel('N ↑');north.position.set(-w/2-12,3,-d/2-17);north.scale.set(8,3.2,1);scene.add(north);
  const fixed=makeLabel('FIJO');fixed.position.set(w/2+17,2,d/2+17);fixed.scale.set(8,3.2,1);scene.add(fixed);
  const resize=()=>{const rect=$('viewport').getBoundingClientRect();renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();drawTrace();};new ResizeObserver(resize).observe($('viewport'));resize();
  let down=null;renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});renderer.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(textureMode?photoParts.filter(p=>p.mesh.userData.id).map(p=>p.mesh):[...buildings.values()].map(v=>v.mesh))[0];if(hit)selectBuilding(hit.object.userData.id);});
}
function deform(object,base,item,ue,un){const a=object.geometry.attributes.position.array,h=item.b.story_height_m,n=item.b.floors;for(let i=0;i<a.length;i+=3){const q=Math.max(0,Math.min(n,base[i+1]/h)),lo=Math.floor(q),hi=Math.min(n,lo+1),f=q-lo,e=(ue[lo]??0)*(1-f)+(ue[hi]??0)*f,north=(un[lo]??0)*(1-f)+(un[hi]??0)*f;const collapse=failureOffset(item.b.id,q,base[i],base[i+1],base[i+2],item.b.height_m,n);a[i]=base[i]+(e+(item.groundOffset?.[0]??0))*amplification+collapse[0];a[i+1]=base[i+1]+collapse[1];a[i+2]=base[i+2]-(north+(item.groundOffset?.[1]??0))*amplification+collapse[2];}object.geometry.attributes.position.needsUpdate=true;}
function applyTime(){
  if(!data||!groundGroup)return;
  const ge=at(data.ground_e_m,time),gn=at(data.ground_n_m,time);currentGround=[ge,gn];groundGroup.position.set(ge*amplification,0,-gn*amplification);
  currentResponses={};failureNow.clear();for(const [id,item] of buildings){const r=activeResponse(id),ue=[0],un=[0];failureNow.set(id,failureStage(id,r,time));for(let k=1;k<=item.b.floors;k++){ue.push(floorAt(r.relative_e_m,time,k));un.push(floorAt(r.relative_n_m,time,k));}item.groundOffset=r.local_ground_e_m?[at(r.local_ground_e_m,time)-ge,at(r.local_ground_n_m,time)-gn]:[0,0];currentResponses[id]={ue,un,groundOffset:item.groundOffset};deform(item.mesh,item.base,item,ue,un);deform(item.edges,item.edgeBase,item,ue,un);item.label.position.set(item.center[0]+(ue.at(-1)+item.groundOffset[0])*amplification,(textureMode?item.photoRoofY:item.b.height_m)+2,-item.center[1]-(un.at(-1)+item.groundOffset[1])*amplification);item.ghost.visible=!textureMode&&id===selectedId&&$('ghost').checked;}
  if(textureMode)deformPhotos();paintFailureEffects();
  $('ground-value').textContent=(ge*100).toFixed(2)+' / '+(gn*100).toFixed(2)+' cm';const r=currentResponses[selectedId];$('roof-value').textContent=(Math.hypot(r.ue.at(-1),r.un.at(-1))*100).toFixed(2)+' cm';$('time').value=time;$('clock').textContent=time.toFixed(2)+' / '+data.duration_s.toFixed(2)+' s';drawTrace();
}
function selectBuilding(id,keepHypothesis=false){
 if(!keepHypothesis&&id!==selectedId){
  revision++;alternate=null;alternateProfile=null;$('typology').value='base';
 }
 selectedId=id;
 $('typology').querySelector('[value=mamposteria]').disabled=buildings.get(id).b.floors>2;
 $('building-select').value=id;for(const [key,item] of buildings){item.mesh.material.emissive.set(key===id?'#174e4b':'#000000');item.edges.material.color.set(key===id?'#275e5d':'#283d46');}const b=buildings.get(id).b;$('selected-title').textContent=id+' · '+b.floors+' piso'+(b.floors===1?'':'s');$('properties').replaceChildren();for(const [label,value] of [['Pisos','Catastro municipal'],['Altura supuesta',b.height_m.toFixed(1)+' m'],['Período E / N',(alternateProfile?.period_e_s??b.period_e_s).toFixed(2)+' / '+(alternateProfile?.period_n_s??b.period_n_s).toFixed(2)+' s'],['Amortiguamiento','5 % supuesto'],['Sistema estimado',['Mampostería','Hormigón armado','Acero'][familyFor(id)]],['Geometría',textureMode?'Malla original, partición por predio':'Proxy del interior predial']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;$('properties').append(dt,dd);}applyTime();renderComparison();}
function drawTrace(){if(!data||!selectedId)return;const canvas=$('trace'),w=canvas.clientWidth,h=135;if(!w)return;const ratio=Math.min(devicePixelRatio,2);if(canvas.width!==Math.round(w*ratio)){canvas.width=Math.round(w*ratio);canvas.height=h*ratio;}const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);const r=activeResponse(selectedId),n=r.relative_e_m[0].length-1;let peak=0;for(let i=0;i<data.samples;i++)peak=Math.max(peak,Math.abs(r.relative_e_m[i][n]),Math.abs(r.relative_n_m[i][n]));const bound=Math.max(.5,Math.ceil(peak*100)),left=29,right=w-8,mid=65,half=46;c.font='9px Segoe UI';c.fillStyle='#a7bac4';c.strokeStyle='#3e515c';for(const v of [-bound,0,bound]){const y=mid-v/bound*half;c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke();c.fillText(String(v),2,y+3);}for(const [arr,color] of [[r.relative_e_m,'#8ed9c7'],[r.relative_n_m,'#ebc192']]){c.strokeStyle=color;c.lineWidth=1;c.beginPath();for(let i=0;i<data.samples;i++){const x=left+(right-left)*i/(data.samples-1),y=mid-arr[i][n]*100/bound*half;if(i)c.lineTo(x,y);else c.moveTo(x,y);}c.stroke();}const cursor=left+(right-left)*time/data.duration_s;c.strokeStyle='#f2f7f7';c.beginPath();c.moveTo(cursor,15);c.lineTo(cursor,113);c.stroke();c.fillStyle='#a7bac4';c.fillText('cm',2,10);c.fillText('0 s',left,129);c.fillText(data.duration_s.toFixed(1)+' s',right-31,129);}
async function loadCase(id){stop();$('status').textContent='Cargando escenario…';document.querySelectorAll('#scenarios button').forEach(b=>b.disabled=true);try{revision++;alternate=null;alternateProfile=null;if(!caseCache.has(id)){const response=await asset(id+'.json?v=suelo-espectral-v1');if(!response.ok)throw Error('No se pudo cargar '+id);caseCache.set(id,await response.json());}data=caseCache.get(id);destructionEvents=new Map((destructionMetadata?.cases[id]?.events??[]).map(event=>[event[0],event]));await loadAuxiliaryCase(id);addBaseResponses(id);demoBuilding=null;time=0;$('time').max=data.duration_s;$('time').step=data.dt_s;$('play').disabled=false;$('reset').disabled=false;$('time').disabled=false;document.querySelectorAll('#scenarios button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===id)));$('case-info').textContent='Mw '+data.magnitude_mw.toFixed(1)+' hipotético · PGA objetivo '+data.pga_target_g.toFixed(3)+' g de referencia · suelo espacial preliminar.';applyTime();$('status').textContent='Listo · modelo lineal con parámetros supuestos';if($('typology').value!=='base')await compare();else selectBuilding(selectedId,true);}finally{document.querySelectorAll('#scenarios button').forEach(b=>b.disabled=false);}}
function frame(now){requestAnimationFrame(frame);const current=performance.now();if(playing&&data){time=Math.min(data.duration_s,time+Math.max(0,(current-last)/1000)*speed);if(current-lastPaint>32){applyTime();lastPaint=current;}if(time>=data.duration_s){stop();applyTime();$('status').textContent='Registro finalizado · fallas visuales hipotéticas';}}last=current;if(renderer)renderer.render(scene,camera);}
function exportState(){if(!data)return;const item=buildings.get(selectedId),r=currentResponses[selectedId],positions=item.mesh.geometry.attributes.position.array;const world=i=>[positions[i]+groundGroup.position.x,positions[i+1],positions[i+2]+groundGroup.position.z];const state={kind:'hypothetical_linear_block_frame',scientific_approval:false,typology_assumption:$('typology').value,prototype_periods_s:alternateProfile?[alternateProfile.period_e_s,alternateProfile.period_n_s]:null,scenario:data.id,time_s:time,playing,amplification,camera:{position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),target:controls.target.toArray()},ground_model_m:currentGround,ground_display_m:groundGroup.position.toArray(),selected:selectedId,roof_relative_model_m:[r.ue.at(-1),r.un.at(-1)],base_vertex_rest_m:Array.from(item.base.slice(item.testBase,item.testBase+3)),base_vertex_world_m:world(item.testBase),roof_vertex_rest_m:Array.from(item.base.slice(item.testRoof,item.testRoof+3)),roof_vertex_world_m:world(item.testRoof),all_roof_relative_model_m:Object.fromEntries(Object.entries(currentResponses).map(([id,v])=>[id,[v.ue.at(-1),v.un.at(-1)]])),geometry_mode:textureMode?'original_textured_mesh':'simplified',textured_vertex_checks:textureMode?photoChecks():[],source:'Malla fotogramétrica original y catastro; partición predial y respuesta estructural hipotética'};const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='manzana-estado-'+data.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

async function loadOriginalMesh(){
 const r=await fetch('datos/malla.json?v=foto7');if(!r.ok)throw Error('Falta la malla original preparada');originalMesh=await r.json();
 const [auxiliaryMeta,auxiliaryGrid,urbanTypes,edge,planes,fringe,patches,destruction]=await Promise.all([
  fetch('../area3d/datos/huellas-piloto-v3.json?v=hist1797a'),fetch('../area3d/datos/huellas-piloto.grid.gz?v=2'),fetch('../edificios/datos/tipologias.json?v=hist1797a'),
  fetch('../area3d/datos/fachadas-rectificadas.grid.gz?v=1'),fetch('../area3d/datos/fachadas-rectificadas.json?v=1'),fetch('../area3d/datos/huellas-borde.grid.gz?v=1'),fetch('../area3d/datos/frentes-piloto/manifest.json?v=1'),fetch('../area3d/datos/destruccion/eventos.json?v=hist1797a')
 ]);
 if(destruction.ok)destructionMetadata=await destruction.json();
 structuralLimits=(await urbanTypes.json()).limits;
 if(auxiliaryMeta.ok&&auxiliaryGrid.ok){
  auxiliary=await auxiliaryMeta.json();
  async function decode(response,Type){
   const bytes=await response.arrayBuffer(),compressed=new Uint8Array(bytes);
   const decoded=compressed[0]===31&&compressed[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes;
   return new Type(decoded);
  }
  [auxiliary.grid,auxiliary.edgeGrid,auxiliary.fringe,auxiliary.planes]=await Promise.all([
   decode(auxiliaryGrid,Uint16Array),decode(edge,Uint32Array),decode(fringe,Uint16Array),planes.json()
  ]);
  initializeRectification(auxiliary,auxiliary.edgeGrid,auxiliary.planes);
 }
 const loader=new THREE.TextureLoader(),textures=new Map();
 if(patches.ok&&auxiliary){
  rebuiltManifest=await patches.json();
  await loadRebuiltWalls(loader);
 }
 await Promise.all(originalMesh.textures.map(async t=>{if(textures.has(t.file))return;const image=await loader.loadAsync('datos/'+t.file.replace('fotos/','fotos-restauradas/')+'?v=foto8');image.flipY=false;image.colorSpace=THREE.SRGBColorSpace;image.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());textures.set(t.file,image);}));
 async function loadGeometry(g){
  const r=await fetch('datos/'+g.file+'?v=foto7');if(!r.ok)throw Error('No se pudo cargar '+g.file);
  const offset=auxiliary?[originalMesh.origin_utm_m[0]-auxiliary.origin_utm_m[0],originalMesh.origin_utm_m[1]-auxiliary.origin_utm_m[1],originalMesh.vertical_origin_source_m-auxiliary.vertical_origin_source_m]:[0,0,0];
  const rectified=new Float32Array(await rectifyMesh(g.file,await r.arrayBuffer(),{stride:5,three:true,offset}));
  const raw=removeRebuiltWallFaces(rectified,offset);
  g={...g,vertices:raw.length/5};
  const base=new Float32Array(g.vertices*3),uv=new Float32Array(g.vertices*2);
  for(let i=0;i<g.vertices;i++){base.set(raw.subarray(i*5,i*5+3),i*3);uv.set(raw.subarray(i*5+3,i*5+5),i*2);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(base.slice(),3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,photographicMaterial(textures.get(g.texture)));mesh.frustumCulled=false;mesh.userData.id=g.building;groundGroup.add(mesh);
  const part={mesh,base,file:g.file,id:g.building};
  if(g.building){const item=buildings.get(g.building),h=originalMesh.buildings[g.building].height_above_visual_ground_m,n=item.b.floors,plane=originalMesh.visual_ground_plane;part.q=new Float32Array(g.vertices);item.photoRoofY=item.photoRoofY??0;
   for(let i=0;i<g.vertices;i++){const x=base[i*3],y=base[i*3+1],north=-base[i*3+2],above=y-(plane[0]*x+plane[1]*north+plane[2]);part.q[i]=above<=1?0:Math.max(0,Math.min(n,above/h*n));item.photoRoofY=Math.max(item.photoRoofY,y);}
  }else if(auxiliary){
   const shiftE=originalMesh.origin_utm_m[0]-auxiliary.origin_utm_m[0],shiftN=originalMesh.origin_utm_m[1]-auxiliary.origin_utm_m[1],shiftZ=originalMesh.vertical_origin_source_m-auxiliary.vertical_origin_source_m;
   part.inferred=new Uint16Array(g.vertices/3);part.q=new Float32Array(g.vertices);
   for(let n=0;n<g.vertices;n+=3){
    const i=n*3,x=(base[i]+base[i+3]+base[i+6])/3+shiftE,y=-(base[i+2]+base[i+5]+base[i+8])/3+shiftN;
    const col=Math.floor(x-auxiliary.west),row=Math.floor(auxiliary.north-y);
    if(col<0||row<0||col>=auxiliary.width||row>=auxiliary.height)continue;
    let id=auxiliary.grid[row*auxiliary.width+col];
    if(!id){
     const ax=base[i+3]-base[i],ay=base[i+4]-base[i+1],az=base[i+5]-base[i+2];
     const bx=base[i+6]-base[i],by=base[i+7]-base[i+1],bz=base[i+8]-base[i+2];
     const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
     if(Math.abs(ny)<.55*Math.hypot(nx,ny,nz))id=auxiliary.fringe[row*auxiliary.width+col];
    }
    if(!id)continue;
    const [profile,ground,roof]=auxiliary.rows[id-1],floors=Math.floor(profile/3)+1;
    if(Math.max(base[i+1],base[i+4],base[i+7])+shiftZ-ground<1.4)continue;
    part.inferred[n/3]=id;auxiliaryIds.add(id);
    for(let k=n;k<n+3;k++){const above=base[k*3+1]+shiftZ-ground;part.q[k]=above<=1?0:Math.min(floors,(above-1)/Math.max(1,roof-1)*floors);}
   }
  }photoParts.push(part);
 }
 for(let i=0;i<originalMesh.geometries.length;i+=6)await Promise.all(originalMesh.geometries.slice(i,i+6).map(loadGeometry));
 setGeometryMode();
}
function removeRebuiltWallFaces(raw,offset){
 if(!rebuiltEdges.size)return raw;
 const result=new Float32Array(raw.length);let write=0;
 for(let i=0;i<raw.length;i+=15){
  const x=(raw[i]+raw[i+5]+raw[i+10])/3+offset[0];
  const y=-(raw[i+2]+raw[i+7]+raw[i+12])/3+offset[1];
  const z=(raw[i+1]+raw[i+6]+raw[i+11])/3+offset[2];
  const col=Math.floor(x-auxiliary.west),row=Math.floor(auxiliary.north-y);
  let hidden=false;
  if(col>=0&&row>=0&&col<auxiliary.width&&row<auxiliary.height){
   const edge=auxiliary.edgeGrid[row*auxiliary.width+col];
   if(rebuiltEdges.has(edge)){
    const [,s0,s1,bottom,top,x0,y0,x1,y1]=rebuiltManifest.edges[edge];
    const len=Math.hypot(x1-x0,y1-y0),tx=(x1-x0)/len,ty=(y1-y0)/len,along=(x-x0)*tx+(y-y0)*ty,distance=(x-x0)*ty-(y-y0)*tx;
    const ax=raw[i+5]-raw[i],ay=raw[i+6]-raw[i+1],az=raw[i+7]-raw[i+2],bx=raw[i+10]-raw[i],by=raw[i+11]-raw[i+1],bz=raw[i+12]-raw[i+2];
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
    const normal=Math.hypot(nx,ny,nz);
    hidden=z>=bottom-.08&&z<=top+.08&&along>=s0-.08&&along<=s1+.08&&Math.abs(distance)<2.6&&Math.abs(ny)<.83*normal&&Math.abs(nx*ty+nz*tx)>=.46*normal;
    for(let k=i;k<i+15&&hidden;k+=5){
     const s=(raw[k]+offset[0]-x0)*tx+(-raw[k+2]+offset[1]-y0)*ty,v=raw[k+1]+offset[2];
     if(s<s0-.25||s>s1+.25||v<bottom-.25||v>top+.25)hidden=false;
    }
   }
  }
  if(!hidden){result.set(raw.subarray(i,i+15),write);write+=15;}
 }
 return result.subarray(0,write);
}
async function loadRebuiltWalls(loader){
 const offset=[originalMesh.origin_utm_m[0]-auxiliary.origin_utm_m[0],originalMesh.origin_utm_m[1]-auxiliary.origin_utm_m[1],originalMesh.vertical_origin_source_m-auxiliary.vertical_origin_source_m];
 const bounds=block.bounds_local_m;
 const groups=rebuiltManifest.groups.filter(g=>g.center[0]>bounds[0]+offset[0]-100&&g.center[0]<bounds[2]+offset[0]+100&&g.center[1]>bounds[1]+offset[1]-100&&g.center[1]<bounds[3]+offset[1]+100);
 const named=new Map();
 for(const [id,item] of buildings){
  const col=Math.floor(item.center[0]+offset[0]-auxiliary.west),row=Math.floor(auxiliary.north-item.center[1]-offset[1]);
  if(col>=0&&row>=0&&col<auxiliary.width&&row<auxiliary.height){const footprint=auxiliary.grid[row*auxiliary.width+col];if(footprint)named.set(footprint,id);}
 }
 for(const group of groups){
  const loaded=[];
  try{
   for(const file of group.models){
    const url=new URL('../area3d/datos/frentes-piloto/'+file,location.href),model=await (await fetch(url)).json();
    const [response,texture]=await Promise.all([fetch(new URL(model.buffers[0].uri,url)),loader.loadAsync(new URL(model.images[0].uri,url).href)]);
    if(!response.ok)throw Error('Falta geometría de fachada');
    texture.flipY=false;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());
    const raw=new Float32Array(await response.arrayBuffer()),parts=new Map();
    for(let i=0;i<raw.length;i+=24){
     const id=Math.round(raw[i+7])-rebuiltManifest.parcel_start+1;
     if(id<1||id>auxiliary.rows.length)continue;
     const x=(raw[i]+raw[i+8]+raw[i+16])/3-offset[0],n=(raw[i+1]+raw[i+9]+raw[i+17])/3-offset[1];
     if(x<bounds[0]-22||x>bounds[2]+22||n<bounds[1]-22||n>bounds[3]+22)continue;
     if(!parts.has(id))parts.set(id,[]);
     parts.get(id).push(i);
    }
    for(const [id,indices] of parts){
     const count=indices.length*3,base=new Float32Array(count*3),uv=new Float32Array(count*2),q=new Float32Array(count),fragments=[];
     const building=named.get(id),item=buildings.get(building),profile=auxiliary.rows[id-1][0],floors=Math.floor(profile/3)+1;
     let vertex=0;
     for(const i of indices){
      const start=Math.floor(i/48)*48,center=[0,0,0];
      for(let k=start;k<start+48;k+=8){center[0]+=(raw[k]-offset[0])/6;center[1]+=(raw[k+2]-offset[2])/6;center[2]+=-(raw[k+1]-offset[1])/6;}
      let radius=0;for(let k=start;k<start+48;k+=8)radius=Math.max(radius,Math.hypot(raw[k]-offset[0]-center[0],raw[k+2]-offset[2]-center[1],-(raw[k+1]-offset[1])-center[2]));
      fragments.push({id:(destructionMetadata?.pieces[file]??0)+start/48,center,radius,footprint:id});
      for(let k=i;k<i+24;k+=8){
       base.set([raw[k]-offset[0],raw[k+2]-offset[2],-(raw[k+1]-offset[1])],vertex*3);
       uv.set([raw[k+3],raw[k+4]],vertex*2);q[vertex]=raw[k+6]*(item?item.b.floors/floors:1);vertex++;
      }
     }
     const geo=new THREE.BufferGeometry();
     geo.setAttribute('position',new THREE.BufferAttribute(base.slice(),3).setUsage(THREE.DynamicDrawUsage));
     geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.computeBoundingSphere();
     const mesh=new THREE.Mesh(geo,photographicMaterial(texture));mesh.frustumCulled=false;mesh.userData.id=building;
     const part={mesh,base,id:building??null,q,inferred:building?null:new Uint16Array(indices.length).fill(id),fragments,file:'fachada-'+id};
     loaded.push(part);
     if(!building)auxiliaryIds.add(id);
    }
   }
   for(const part of loaded){groundGroup.add(part.mesh);photoParts.push(part);}
   for(const edge of group.edges){
    const p=rebuiltManifest.edges[edge],x=(p[5]+p[7])/2-offset[0],n=(p[6]+p[8])/2-offset[1];
    if(x>=bounds[0]-18&&x<=bounds[2]+18&&n>=bounds[1]-18&&n<=bounds[3]+18)rebuiltEdges.add(edge);
   }
  }catch(_){for(const part of loaded){part.mesh.geometry.dispose();part.mesh.material.dispose();}}
 }
}
async function loadAuxiliaryCase(id){
 if(!auxiliary)return;
 if(!auxiliaryCases.has(id)){
  const task=Promise.all([
   dataResponse('zonificacion/dinamica/'+id+'-respuestas.bin').then(r=>r.arrayBuffer()).then(b=>new Float32Array(b)),
   dataResponse('zonificacion/dinamica/'+id+'-suelo.json').then(r=>r.json())
  ]).catch(error=>{auxiliaryCases.delete(id);throw error;});
  auxiliaryCases.set(id,task);
 }
 [auxiliaryBank,auxiliaryGround]=await auxiliaryCases.get(id);
 auxiliaryCase=id;
}
function setGeometryMode(){for(const o of genericGround)o.visible=!textureMode;for(const item of buildings.values()){item.mesh.visible=!textureMode;item.edges.visible=!textureMode;item.ghost.visible=!textureMode&&item.b.id===selectedId&&$('ghost').checked;}for(const p of photoParts)p.mesh.visible=textureMode;$('ghost').disabled=textureMode;}
function fragmentTransform(fragment,building){
 if(!$('collapse').checked||!fragment||!rebuiltManifest)return null;
 const row=auxiliary.rows[fragment.footprint-1],family=row[0]%3;
 const event=destructionEvents.get(rebuiltManifest.parcel_start+fragment.footprint-1);
 const failure=building?failureNow.get(building):null;
 const moderate=failure?.moderateStart??(event?.[2]>=0?event[2]:Infinity);
 const partial=failure?.partialStart??(event?.[3]>=0?event[3]:Infinity);
 const complete=failure?.completeStart??(event?.[4]>=0?event[4]:Infinity);
 const random=salt=>{const value=Math.sin((fragment.id%9973)*.137+salt*7.179)*4153.19;return value-Math.floor(value);};
 const draw=random(1),stagger=random(3);
 let start=Infinity;
 if(draw<(family===0?.10:family===1?.055:.045))start=moderate+.35+stagger*1.05;
 if(!Number.isFinite(start)&&draw<(family===0?.54:family===1?.35:.27))start=partial+.15+stagger*1.05;
 if(!Number.isFinite(start))start=complete+.05+stagger*.85;
 const age=time-start;if(age<=0)return null;
 const ground=row[1]+auxiliary.vertical_origin_source_m-originalMesh.vertical_origin_source_m;
 const cx=row[7]+auxiliary.origin_utm_m[0]-originalMesh.origin_utm_m[0],cz=-(row[8]+auxiliary.origin_utm_m[1]-originalMesh.origin_utm_m[1]);
 const center=new THREE.Vector3(...fragment.center);
 if(center.y<ground+.65)return null;
 const radial=new THREE.Vector3(center.x-cx,0,center.z-cz);
 if(radial.length()<.25)radial.set(Math.cos(random(4)*6.283),0,Math.sin(random(4)*6.283));
 radial.normalize();
 const landing=ground+.16+Math.min(fragment.radius*.42,.8),height=Math.max(0,center.y-landing),flight=Math.sqrt(2*height/9.81);
 const travel=Math.min(age,flight),fall=Math.min(.5*9.81*age*age,height);
 const axis=new THREE.Vector3(-radial.z,.2+random(6)*.3,radial.x).normalize();
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const rotation=new THREE.Quaternion().setFromAxisAngle(axis,(1.4+random(7)*.8)*smooth(age/Math.max(.35,flight+.25)));
 const translation=radial.multiplyScalar((.6+random(5)*1.6)*travel);translation.y=-fall;
 return {center,rotation,translation,blend:smooth(age/.14),ground,landed:age>=flight};
}
function deformPhotos(){
 const inferredResponses=new Map();
 const detached=new Map();
 if(auxiliaryBank&&auxiliaryCase===data.id){
  const cu=Math.max(0,Math.min(data.samples-1,time/data.dt_s)),i=Math.min(data.samples-2,Math.floor(cu)),f=cu-i,ci=['bajo','medio','fuerte','historico'].indexOf(data.id);
  for(const id of auxiliaryIds){
   const [profile,,,group,...pgas]=auxiliary.rows[id-1],floors=Math.floor(profile/3)+1,pga=pgas[ci===3?5:ci],offset=((group*24+profile)*data.samples+i)*18;
   const ue=[0],un=[0];
   for(let k=1;k<=floors;k++){const a=offset+k*2;ue.push((auxiliaryBank[a]*(1-f)+auxiliaryBank[a+18]*f)*pga);un.push((auxiliaryBank[a+1]*(1-f)+auxiliaryBank[a+19]*f)*pga);}
   const soil=auxiliaryGround.groups[group];
   inferredResponses.set(id,{ue,un,groundOffset:[at(soil.e_unit_m,time)*pga-currentGround[0],at(soil.n_unit_m,time)*pga-currentGround[1]]});
  }
 }
 for(const p of photoParts){
  p.mesh.material.userData.damage.value=$('collapse').checked&&p.id?(failureNow.get(p.id)?.cracking??0):0;
  if(!p.q)continue;
  const a=p.mesh.geometry.attributes.position.array;
  for(let i=0;i<p.q.length;i++){
   const response=p.id?currentResponses[p.id]:inferredResponses.get(p.inferred[Math.floor(i/3)]);
   if(!response)continue;
   const {ue,un,groundOffset=[0,0]}=response,q=p.q[i],lo=Math.floor(q),hi=Math.min(ue.length-1,lo+1),f=q-lo;
   const x=p.base[i*3],y=p.base[i*3+1],z=p.base[i*3+2];
   const collapse=p.id?failureOffset(p.id,q,x,y,z,originalMesh.buildings[p.id].height_above_visual_ground_m,ue.length-1):[0,0,0];
   const fragment=p.fragments?.[Math.floor(i/3)];
   let transform;
   if(fragment){if(!detached.has(fragment.id))detached.set(fragment.id,fragmentTransform(fragment,p.id));transform=detached.get(fragment.id);}
   let blend=0,offset=collapse;
   if(transform){
    blend=transform.blend;
    const moved=new THREE.Vector3(x,y,z).sub(transform.center).applyQuaternion(transform.rotation).add(transform.center).add(transform.translation);
    if(transform.landed)moved.y=Math.max(moved.y,transform.ground+.025);
    offset=[collapse[0]*(1-blend)+(moved.x-x)*blend,collapse[1]*(1-blend)+(moved.y-y)*blend,collapse[2]*(1-blend)+(moved.z-z)*blend];
   }
   a[i*3]=x+(((ue[lo]??0)*(1-f)+(ue[hi]??0)*f)*(1-blend)+groundOffset[0])*amplification+offset[0];
   a[i*3+1]=y+offset[1];
   a[i*3+2]=z-(((un[lo]??0)*(1-f)+(un[hi]??0)*f)*(1-blend)+groundOffset[1])*amplification+offset[2];
  }
  p.mesh.geometry.attributes.position.needsUpdate=true;
 }
}
function photoChecks(){return photoParts.filter(p=>p.id===selectedId).map(p=>{let i=0;for(let j=1;j<p.q.length;j++)if(p.q[j]>p.q[i])i=j;const a=p.mesh.geometry.attributes.position.array,q=p.q[i],lo=Math.floor(q),hi=Math.min(currentResponses[p.id].ue.length-1,lo+1),f=q-lo,r=currentResponses[p.id],expected=[((r.ue[lo]??0)*(1-f)+(r.ue[hi]??0)*f)*amplification,0,-((r.un[lo]??0)*(1-f)+(r.un[hi]??0)*f)*amplification];return {file:p.file,vertex:i,floor_fraction:q,rest:Array.from(p.base.slice(i*3,i*3+3)),deformed:Array.from(a.slice(i*3,i*3+3)),expected_relative_display_m:expected};});}

async function init(){try{const responses=await Promise.all([asset('manzana.json'),asset('manifest.json')]);if(responses.some(r=>!r.ok))throw Error('Faltan datos de la manzana piloto.');[block,manifest]=await Promise.all(responses.map(r=>r.json()));const structural=await fetch('datos/tipologias.json?v=hist1797a');if(!structural.ok)throw Error('Falta la definición de tipologías');types=await structural.json();initScene();await loadOriginalMesh();for(const c of manifest.cases){const b=document.createElement('button');b.dataset.id=c.id;b.textContent=c.label;const span=document.createElement('span');span.textContent='Mw '+c.magnitude_mw.toFixed(1);b.append(span);b.onclick=()=>loadCase(c.id).catch(showError);$('scenarios').append(b);}for(const b of block.buildings){const option=document.createElement('option');option.value=b.id;option.textContent=b.id+' · '+b.floors+' pisos · '+b.prototype_family;$('building-select').append(option);}selectedId=block.buildings.find(b=>b.floors===2&&buildings.get(b.id).photoRoofY>3)?.id??block.buildings[0].id;$('building-select').onchange=e=>selectBuilding(e.target.value);$('typology').onchange=compare;$('amplification').onchange=e=>{amplification=Number(e.target.value);$('scale-badge').textContent='MOVIMIENTO ×'+amplification;applyTime();};$('play').onclick=()=>playing?(stop(),$('status').textContent='Pausado en el instante seleccionado'):play();$('reset').onclick=()=>{demoBuilding=null;reset();};$('collapse').onchange=applyTime;$('collapse-demo').onclick=async()=>{const id=selectedId;await loadCase(data.id==='historico'?'historico':'fuerte');selectBuilding(id);demoBuilding=id;time=0;$('collapse').checked=true;$('detail-view').click();applyTime();play();$('status').textContent='Demostración de derrumbe completo · hipótesis visual';};$('time').oninput=e=>{stop();time=Number(e.target.value);applyTime();$('status').textContent='Instante seleccionado · valores sin amplificar';};$('speed').onchange=e=>speed=Number(e.target.value);$('ghost').onchange=()=>applyTime();$('geometry-mode').onchange=e=>{textureMode=e.target.value==='original';setGeometryMode();selectBuilding(selectedId);};$('overview').onclick=()=>{camera.position.set(125,110,145);controls.target.set(0,5,0);controls.update();};$('top-view').onclick=()=>{camera.position.set(0,170,.01);controls.target.set(0,0,0);controls.update();};$('detail-view').onclick=()=>{const b=buildings.get(selectedId);const roof=textureMode?(b.photoRoofY??b.b.height_m):b.b.height_m;camera.position.set(b.center[0]+23,Math.max(8,roof*.65+5),-b.center[1]+27);controls.target.set(b.center[0],roof*.52,-b.center[1]);controls.update();};$('strong-part').onclick=()=>{let peak=0;for(let i=1;i<data.samples;i++)if(Math.hypot(data.ground_acceleration_e_g[i],data.ground_acceleration_n_g[i])>Math.hypot(data.ground_acceleration_e_g[peak],data.ground_acceleration_n_g[peak]))peak=i;time=Math.max(0,peak*data.dt_s-1);applyTime();play();};$('export').onclick=exportState;$('block-info').textContent='Manzana 088 · '+block.parcels.length+' predios, '+block.buildings.length+' respuestas. Centro: '+block.center_wgs84[1].toFixed(5)+', '+block.center_wgs84[0].toFixed(5)+'. Fotografías restauradas y respuesta auxiliar en huellas de la malla sin perfil original.';document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});await loadCase('medio');selectBuilding(selectedId);$('detail-view').click();$('loading').hidden=true;requestAnimationFrame(frame);}catch(err){showError(err);}}
function showError(err){console.error(err);$('loading').hidden=false;$('error').textContent='No se pudo preparar la vista: '+err.message;document.querySelector('.spinner').style.display='none';}


async function asset(path){return dataResponse('piloto3d/'+path.split('?')[0]);}
init();
