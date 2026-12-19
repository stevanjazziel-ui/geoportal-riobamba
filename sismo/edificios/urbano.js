import * as THREE from 'three';
import {OrbitControls} from '../piloto3d/vendor/OrbitControls.js';
import {imageryUniforms,photoShader,terrainHeight,createTerrain,loadImagery} from './relieve.js?v=1';

const el = id => document.getElementById(id);
const status = el('status');
const controlsEnabled = ready => ['play','reset','time'].forEach(id => el(id).disabled = !ready);
const frameData = new Float32Array(9*72*4);
const floorFrame = new THREE.DataTexture(frameData,9,72,THREE.RGBAFormat,THREE.FloatType);
floorFrame.needsUpdate=true;
const shader = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    ...imageryUniforms,
    ground: {value: Array.from({length:3},()=>new THREE.Vector2())},
    floorFrame:{value:floorFrame}, limits:{value:Array.from({length:24},()=>new THREE.Vector4())},
    scenario: {value: 1}, amp: {value: 25}, showDamage: {value: true}, display: {value: 0}
  },
  vertexShader: `
    attribute vec4 profile;
    attribute vec4 face;
    attribute vec4 typology;
    uniform vec2 ground[3];
    uniform sampler2D floorFrame;
    uniform float amp;
    uniform int scenario;
    varying vec4 vFace;
    varying vec2 vPattern;
    varying vec4 vTypology;
    varying float vDrift;
    varying vec2 vWorld;
    void main(){
      int group=int(profile.x+.5);
      float pga=scenario==0?profile.y:scenario==1?profile.z:profile.w;
      float row=float(group*24)+(face.w-1.0)*3.0+typology.x+.5;
      vec4 response=texture2D(floorFrame,vec2((uv.y/3.0+.5)/9.0,row/72.0));
      vec2 relative=response.xy;
      vec3 moved=position+vec3((ground[group].x+relative.x)*pga*amp,0.0,-(ground[group].y+relative.y)*pga*amp);
      vFace=face;
      vTypology=typology;
      vPattern=uv;
      vDrift=response.a*pga;
      vWorld=position.xz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(moved,1.0);
    }`,
  fragmentShader: `
    ${photoShader}
    uniform bool showDamage;
    uniform vec4 limits[24];
    uniform vec4 lightSteelLimits;
    uniform int display;
    varying vec4 vFace;
    varying vec2 vPattern;
    varying vec4 vTypology;
    varying float vDrift;
    varying vec2 vWorld;
    float hash(vec2 p){return fract(sin(dot(p,vec2(117.13,327.74)))*4537.57);}
    float band(float x,float start,float end,float aa){
      return smoothstep(start-aa,start+aa,x)*(1.0-smoothstep(end-aa,end+aa,x));
    }
    void main(){
      float seed=vFace.z;
      vec3 base;
      if(vFace.y>.5){
        vec2 bay=vec2(vPattern.x/(vTypology.x>1.5?2.7:2.4),vPattern.y/3.0);
        vec2 uv=fract(bay);
        vec2 aa=min(vec2(.18),max(vec2(.003),fwidth(bay)));
        vec3 plaster=mix(vec3(.76,.72,.63),vec3(.90,.84,.72),fract(seed*6.81));
        vec3 brick=mix(vec3(.64,.38,.26),vec3(.79,.57,.41),fract(seed*4.13));
        float row=floor(vPattern.y*8.0);
        float mortar=max(1.0-smoothstep(.02,.10,fract(vPattern.y*8.0)),1.0-smoothstep(.02,.06,fract(vPattern.x*4.3+mod(row,2.0)*.5)));
        float fine=1.0-smoothstep(.015,.06,fwidth(vPattern.y));
        base=seed>.76||vTypology.x<.5?mix(brick,vec3(.71,.66,.57),mortar*.38*fine):plaster;
        if(vTypology.x>1.5)base=mix(base,vec3(.50,.57,.61),.66);
        float grain=(hash(floor(vWorld*21.0)+floor(vPattern.y*19.0))-.5)*.10*fine;
        base+=grain;
        float recess=band(uv.x,.22,.78,aa.x)*band(uv.y,.32,.80,aa.y);
        float glass=band(uv.x,.28,.72,aa.x)*band(uv.y,.38,.74,aa.y);
        float mullion=band(uv.x,.485,.515,aa.x);
        vec3 reflected=mix(vec3(.16,.23,.27),vec3(.33,.48,.54),pow(uv.y,1.8));
        reflected*=.85+.25*hash(floor(bay)+seed);
        reflected=mix(reflected,vec3(.66,.66,.60),mullion*.60);
        base=mix(base,vec3(.32,.34,.33),recess*.92);
        base=mix(base,reflected,glass);
        float sill=band(uv.y,.285,.325,aa.y)*band(uv.x,.18,.82,aa.x);
        base=mix(base,vec3(.87,.83,.74),sill*.75);
        base*=.89+.11*smoothstep(0.0,.7,vPattern.y);
        if(vTypology.w>.5&&vPattern.y>=6.0){
          float seam=max(band(uv.x,.47,.53,aa.x),1.0-band(uv.y,.05,.95,aa.y));
          vec3 curtain=mix(vec3(.14,.26,.30),vec3(.44,.66,.72),uv.y);
          base=mix(curtain,vec3(.24,.29,.32),seam*.85);
        }
      }else{
        vec3 roofA=vec3(.72,.65,.55);
        vec3 roofB=vec3(.65,.35,.24);
        base=seed>.48?mix(roofB,vec3(.80,.52,.38),fract(seed*6.83)):mix(roofA,vec3(.56,.62,.64),fract(seed*4.71));
        float ridges=(.5-.5*cos(vWorld.x*19.0))*(1.0-smoothstep(.02,.12,fwidth(vWorld.x)));
        float grain=hash(floor(vWorld*7.0))-.5;
        base*=.97+grain*.13-ridges*.12;
        vec4 photo=aerialPhoto(vWorld);
        base=mix(base,photo.rgb,photo.a*.78);
      }
      base*=vFace.x;
      if(display==1){
        vec3 family=vTypology.x<.5?vec3(.71,.43,.30):vTypology.x<1.5?vec3(.60,.70,.74):vec3(.29,.65,.86);
        base=mix(base,family*vFace.x,.79);
      } else if(display==2){
        vec3 evidence=vec3(.46,.50,.52);
        if(vTypology.y>.5)evidence=vec3(.98,.77,.32);
        if(vTypology.z>.5&&vTypology.x>1.5)evidence=vec3(.28,.79,.94);
        base=mix(base,evidence,.76);
      }
      vec4 thresholds=vTypology.z>1.5?lightSteelLimits:limits[(int(vFace.w+.5)-1)*3+int(vTypology.x+.5)];
      if(display==0 && showDamage && vDrift>=thresholds.x){
        vec3 state=vec3(.87,.71,.24);
        if(vDrift>=thresholds.y) state=vec3(.90,.45,.18);
        if(vDrift>=thresholds.z) state=vec3(.73,.24,.18);
        if(vDrift>=thresholds.w) state=vec3(.48,.15,.31);
        base=mix(base,state,.38);
        if(vFace.y>.5){
          float crack=abs(fract(vPattern.x*.62-vPattern.y*.39+.09*sin(vPattern.y*8.0)+vFace.z)-.5);
          float width=.018;
          float edge=smoothstep(width,width+max(.008,fwidth(crack)),crack);
          float mask=step(.23+sin(vPattern.x*2.3)*.08,fract(vPattern.y*.29+vFace.z));
          base=mix(base,base*.30,(1.0-edge)*mask*.90);
        }
      }
      gl_FragColor=vec4(base,1.0);
    }`
});

function pairs(flat){
  const points=[];
  for(let i=0;i<flat.length;i+=2) points.push(new THREE.Vector2(flat[i],flat[i+1]));
  return points;
}

function addBuildings(scene, buildings,terrain){
  const bins=new Map();
  for(const building of buildings){
    const [shell]=building;
    const key=Math.floor(shell[0]/350)+','+Math.floor(shell[1]/350);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(building);
  }
  for(const batch of bins.values()){
    const positions=[], profiles=[], faces=[], typologies=[], uv=[], indices=[];
    function vertex(point,height,input,lighting,wall,shade,floors,base,kind,heightScale,u=0){
      const elevation=height===0?terrainHeight(terrain,point.x,-point.y)-.25:base;
      positions.push(point.x,height*heightScale+elevation,-point.y);
      profiles.push(...input);
      faces.push(lighting,wall,shade,floors);
      typologies.push(...kind);
      uv.push(u,height);
    }
    for(const [shell, holes, group, low, mid, high, floors,,family,heritage,evidence=0,height=floors*3,curtain=0] of batch){
      const input=[group,low,mid,high],kind=[family,heritage,evidence,curtain];
      const heightScale=height/(floors*3);
      const outline=pairs(shell), openings=holes.map(pairs), all=[...outline,...openings.flat()];
      const shade=((Math.sin(outline[0].x*.81+outline[0].y*.57)*1031)%1+1)%1;
      const cx=outline.reduce((sum,p)=>sum+p.x,0)/outline.length;
      const cz=-outline.reduce((sum,p)=>sum+p.y,0)/outline.length;
      const base=terrainHeight(terrain,cx,cz);
      const start=positions.length/3;
      const triangles=THREE.ShapeUtils.triangulateShape(outline,openings);
      for(const p of all)vertex(p,floors*3,input,1.06,0,shade,floors,base,kind,heightScale);
      for(const [a,b,c] of triangles)indices.push(start+a,start+b,start+c);
      for(const ring of [outline,...openings]){
        for(let i=0;i<ring.length;i++){
          const a=ring[i],b=ring[(i+1)%ring.length], length=a.distanceTo(b), start=positions.length/3;
          const light=.66+.23*Math.abs((a.y-b.y)/Math.max(length,.01));
          for(let f=0;f<=floors;f++){
            vertex(a,f*3,input,light,1,shade,floors,base,kind,heightScale);
            vertex(b,f*3,input,light,1,shade,floors,base,kind,heightScale,length);
            if(f){
              const at=start+f*2;
              indices.push(at-2,at-1,at+1,at-2,at+1,at);
            }
          }
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('profile',new THREE.Float32BufferAttribute(profiles,4));
    geo.setAttribute('face',new THREE.Float32BufferAttribute(faces,4));
    geo.setAttribute('typology',new THREE.Float32BufferAttribute(typologies,4));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();geo.boundingSphere.radius+=25;
    scene.add(new THREE.Mesh(geo,shader));
  }
}

async function asset(file){
  const version={relieve:'3','huellas-tipologias':'3',tipologias:'3'}[file]??'2';
  const response=await fetch('datos/'+file+'.json?v='+version);
  if(!response.ok)throw Error('Falta el recurso '+file);
  return response.json();
}

function addRoads(scene, roads,terrain){
  const positions=[], colors=[];
  for(const [width,path] of roads){
    for(let i=2;i<path.length;i+=2){
      const x=path[i-2],z=-path[i-1],nx=path[i],nz=-path[i+1];
      const length=Math.hypot(nx-x,nz-z);
      if(length<.05)continue;
      const dx=(nz-z)/length*width*.5,dz=(x-nx)/length*width*.5;
      for(const [e,n] of [[x-dx,z-dz],[x+dx,z+dz],[nx+dx,nz+dz],[x-dx,z-dz],[nx+dx,nz+dz],[nx-dx,nz-dz]]) positions.push(e,terrainHeight(terrain,e,n)+.12,n);
      const tone=width>=9?.32:.43;
      for(let vertex=0;vertex<6;vertex++)colors.push(tone,tone+.02,tone+.035);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const roadsMesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  scene.add(roadsMesh);
  return roadsMesh;
}

async function loadCase(id){
  const [record, response]=await Promise.all([asset(id),fetch('datos/'+id+'-tipos.bin?v=1')]);
  if(!response.ok)throw Error('Faltan las respuestas por pisos del escenario '+id);
  return {...record, bank:new Float32Array(await response.arrayBuffer())};
}

async function main(){
  const [data, source, firstCase, context, terrain, types]=await Promise.all([asset('huellas-tipologias'),asset('alturas'),loadCase('medio'),asset('contexto'),asset('relieve'),asset('tipologias')]);
  shader.uniforms.limits.value=types.limits.map(row=>new THREE.Vector4(...row));
  shader.uniforms.lightSteelLimits={value:new THREE.Vector4(...types.light_steel_limits)};
  const number=new Intl.NumberFormat('es-EC');
  el('basis').textContent=number.format(source.floor_basis[0])+' huellas vinculadas a pisos del catastro · '+number.format(source.floor_basis[1]+source.floor_basis[2])+' con pisos modelados · '+source.floors.filter(n=>n>0).length+' categorías de altura.';
  const view=el('view'), renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  view.prepend(renderer.domElement);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#b3c9ce');
  const camera=new THREE.PerspectiveCamera(44,1,1,30000);
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.maxPolarAngle=Math.PI*.48;orbit.minDistance=35;orbit.maxDistance=18000;
  const overview=()=>{
    camera.position.set(2900,4600,6100);orbit.target.set(0,0,0);orbit.update();
  };
  const detail=()=>{
    const [east,north]=context.focus;
    const h=terrainHeight(terrain,east,-north);
    camera.position.set(east+146,h+105,-north+185);
    orbit.target.set(east,h+4,-north);orbit.update();
  };
  scene.add(createTerrain(terrain));
  for(const ring of data.outline){
    const points=pairs(ring).map(p=>new THREE.Vector3(p.x,terrainHeight(terrain,p.x,-p.y)+1,-p.y));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#e5d59a',transparent:true,opacity:.65})));
  }
  const roads=addRoads(scene,context.roads,terrain);
  function background(){
    const photo=el('background').value==='satellite';
    const loaded=imageryUniforms.photo0Ready.value||imageryUniforms.photo1Ready.value;
    imageryUniforms.usePhoto.value=photo;
    roads.visible=!(photo&&imageryUniforms.photo0Ready.value);
    el('imagery-info').textContent=photo&&loaded?'Imagen satelital © Esri y proveedores · relieve Mapzen':'Relieve sombreado · Mapzen / AWS Open Data';
  }
  el('background').onchange=background;
  void loadImagery(terrain,renderer.capabilities.maxTextureSize,background);
  background();
  status.textContent='Preparando volúmenes 3D…';
  await new Promise(requestAnimationFrame);
  addBuildings(scene,data.buildings,terrain);
  const locations=el('evidence-location');
  const damageLabels=['Bajo el primer umbral','Leve','Moderado','Extenso','Completo'];
  for(const ref of types.references){
    locations.add(new Option(ref.name,ref.id));
  }
  function showEvidence(){
    const ref=types.references.find(entry=>entry.id===locations.value);
    if(!ref)return;
    const link=el('evidence-source');
    link.href=ref.source;
    const levels=ref.scenario_damage;
    el('evidence-note').textContent=ref.description+(levels?
      ` Daño simulado al final de cada escenario. Bajo: ${damageLabels[levels.bajo]}. Medio: ${damageLabels[levels.medio]}. Fuerte: ${damageLabels[levels.fuerte]}.`:'');
  }
  locations.onchange=showEvidence;
  el('display').onchange=()=>{
    const mode=Number(el('display').value);
    shader.uniforms.display.value=mode;
    el('type-legend').textContent=mode===1?'Hormigón gris claro · acero azul · mampostería terracota. Incluye tipologías estimadas.':mode===2?'Dorado: huella vinculada al inventario patrimonial. Celeste: acero documentado y vinculado a la huella.':'Los colores de daño indican umbrales de deriva por prototipo.';
  };
  el('steel-location').onclick=()=>{
    const ref=types.references.find(entry=>entry.id===locations.value);
    if(!ref)return;
    const [east,north]=ref.xy;
    const y=terrainHeight(terrain,east,-north);
    el('display').value='2';el('display').onchange();
    camera.position.set(east+95,y+92,-north+115);
    orbit.target.set(east,y+12,-north);orbit.update();
  };
  el('evidence').textContent=types.linked_footprints.toLocaleString('es-EC')+' huellas vinculadas a '+types.linked_records+' de '+types.declared_records+' registros municipales. '+types.documented_steel_footprints+' huellas con acero documentado.';
  detail();
  const requested=new URLSearchParams(window.location.search).get('inmueble');
  if(types.references.some(ref=>ref.id===requested)){
    locations.value=requested;
    el('steel-location').onclick();
  }
  showEvidence();
  new ResizeObserver(()=>{
    const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);
    renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();
  }).observe(view);
  el('overview').onclick=overview;el('detail').onclick=detail;
  let active=firstCase,t=0,duration=0,playing=false,last=0,pending=0;
  const cache=new Map([['medio',firstCase]]);
  const ids=['bajo','medio','fuerte'];
  const count=source.count.toLocaleString('es-EC');
  function show(){
    const i=Math.min(active.histories[0].length-2,Math.floor(t/active.dt)),f=t/active.dt-i;
    for(const [g,series] of active.histories.entries()){
      const values=series[i].map((v,k)=>v+(series[i+1][k]-v)*f);
      shader.uniforms.ground.value[g].set(values[0],values[1]);
      for(let profile=0;profile<24;profile++){
        const row=g*24+profile;
        const a=(row*source.samples+i)*19,b=a+19;
        const blend=k=>active.bank[a+k]+(active.bank[b+k]-active.bank[a+k])*f;
        for(let level=0;level<=Math.floor(profile/3)+1;level++){
          const offset=(row*9+level)*4;
          frameData[offset]=blend(level*2);
          frameData[offset+1]=blend(level*2+1);
          frameData[offset+3]=blend(18);
        }
      }
    }
    floorFrame.needsUpdate=true;
    el('clock').textContent=t.toFixed(2)+' / '+duration.toFixed(2)+' s';
    el('time').value=t;
    el('play').textContent=playing?'Ⅱ Pausar':'▶ Ver sismo';
  }
  function setCase(id,record){
    active=record;t=0;playing=false;duration=(active.histories[0].length-1)*active.dt;
    shader.uniforms.scenario.value=ids.indexOf(id);
    el('time').max=duration;
    document.querySelectorAll('[data-case]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.case===id)));
    status.textContent=count+' huellas en el área urbana · Mw '+record.mw.toFixed(1)+' hipotético.';
    const totals=types.final_counts_by_family[id];
    const names=['Mampostería','Hormigón','Acero'];
    el('damage-totals').textContent='Huellas sobre el primer umbral al finalizar · '+totals.map((values,i)=>names[i]+' '+number.format(values.slice(1).reduce((a,b)=>a+b,0))).join(' · ')+'.';
    controlsEnabled(true);show();
  }
  setCase('medio',firstCase);
  document.querySelectorAll('[data-case]').forEach(button=>button.onclick=async()=>{
    const request=++pending,id=button.dataset.case;
    playing=false;controlsEnabled(false);status.textContent='Cargando escenario…';
    try{
      if(!cache.has(id))cache.set(id,await loadCase(id));
      if(request===pending)setCase(id,cache.get(id));
    }catch(error){if(request===pending){status.textContent=error.message;controlsEnabled(true);}}
  });
  el('amp').onchange=()=>shader.uniforms.amp.value=Number(el('amp').value);
  el('damage').onchange=()=>shader.uniforms.showDamage.value=el('damage').checked;
  el('time').oninput=()=>{playing=false;t=Number(el('time').value);show();};
  el('reset').onclick=()=>{playing=false;t=0;show();};
  el('play').onclick=()=>{
    if(t>=duration)t=0;
    playing=!playing;
    if(playing&&el('display').value==='2'){
      el('display').value='0';
      el('display').onchange();
    }
    last=performance.now();show();
  };
  renderer.setAnimationLoop(now=>{
    if(playing){
      t=Math.min(duration,t+Math.max(0,now-last)/1000);playing=t<duration;show();
    }
    last=now;
    camera.position.y=Math.max(camera.position.y,terrainHeight(terrain,camera.position.x,camera.position.z)+8);
    renderer.render(scene,camera);
  });
}
main().catch(error=>{status.textContent='No se pudo abrir la vista 3D. '+error.message;});
