import * as THREE from 'three';
import {OrbitControls} from '../piloto3d/vendor/OrbitControls.js';
import {imageryUniforms,photoShader,terrainHeight,createTerrain,loadImagery} from './relieve.js?v=1';
import {createDebris} from './escombros.js?v=1';

const el = id => document.getElementById(id);
const status = el('status');
const controlsEnabled = ready => ['play','reset','time','locate-collapse'].forEach(id => el(id).disabled = !ready);
const frameData = new Float32Array(9*72*4);
const floorFrame = new THREE.DataTexture(frameData,9,72,THREE.RGBAFormat,THREE.FloatType);
const failureWidth=512;
floorFrame.needsUpdate=true;
const shader = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    ...imageryUniforms,
    ground: {value: Array.from({length:3},()=>new THREE.Vector2())},
    floorFrame:{value:floorFrame}, limits:{value:Array.from({length:24},()=>new THREE.Vector4())},
    scenario: {value: 1}, amp: {value: 25}, showDamage: {value: true}, display: {value: 0},
    failures:{value:null}, failureRows:{value:1}, elapsed:{value:0}, showCollapse:{value:true}
  },
  vertexShader: `
    attribute vec4 profile;
    attribute float pga1797;
    attribute vec4 face;
    attribute vec4 typology;
    attribute vec2 buildingSite;
    uniform vec2 ground[3];
    uniform sampler2D floorFrame;
    uniform float amp;
    uniform int scenario;
    uniform sampler2D failures;
    uniform float failureRows;
    uniform float elapsed;
    uniform bool showCollapse;
    varying vec4 vFace;
    varying vec2 vPattern;
    varying vec4 vTypology;
    varying float vDrift;
    varying vec2 vWorld;
    varying vec3 vFailure;
    float phase(float start,float duration){
      return start<0.0?0.0:smoothstep(0.0,duration,elapsed-start);
    }
    void main(){
      int group=int(profile.x+.5);
      float pga=scenario==0?profile.y:scenario==1?profile.z:scenario==2?profile.w:pga1797;
      float row=float(group*24)+(face.w-1.0)*3.0+typology.x+.5;
      vec4 response=texture2D(floorFrame,vec2((uv.y/3.0+.5)/9.0,row/72.0));
      vec2 relative=response.xy;
      vec3 moved=position+vec3((ground[group].x+relative.x)*pga*amp,0.0,-(ground[group].y+relative.y)*pga*amp);
      vFailure=vec3(0.0);
      if(showCollapse){
        float id=buildingSite.y;
        vec4 event=texture2D(failures,vec2((mod(id,512.0)+.5)/512.0,(floor(id/512.0)+.5)/failureRows));
        float masonry=1.0-step(.5,typology.x), steel=step(1.5,typology.x);
        float partial=phase(event.y,2.3+steel*.65), full=phase(event.z,2.8+steel);
        float above=uv.y*buildingSite.x;
        // The selected story compresses while the stories above move together.
        float story=clamp((uv.y-event.w+3.0)/3.0,0.0,1.0)*3.0*buildingSite.x;
        float crush=partial*(masonry*above*.24+(1.0-steel)*story*.57+steel*above*.12);
        float loss=mix(crush,above*(.86+.05*masonry-.09*steel),full);
        float angle=face.z*6.2831853;
        vec2 direction=vec2(cos(angle),sin(angle));
        moved.y-=min(above*.94,loss);
        moved.xz+=direction*above*(partial*(.05+.15*steel)+full*.18);
        vFailure=vec3(phase(event.x,1.5),partial,full);
      }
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
    varying vec3 vFailure;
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
      if(display==0 && max(vFailure.x,max(vFailure.y,vFailure.z))>0.0){
        float masonry=1.0-step(.5,vTypology.x);
        vec2 surface=vFace.y>.5?vPattern:vWorld;
        vec2 cell=surface / vec2(1.1+masonry*.3,.83);
        float fragment=hash(floor(cell)+vFace.z);
        if(vFace.y>.5 && vPattern.y>.45){
          float gap=vFailure.y*(.17+.17*masonry)+vFailure.z*.48;
          vec2 edge=min(fract(cell),1.0-fract(cell));
          if(fragment<gap&&min(edge.x,edge.y)>.07)discard;
        }
        float exposed=smoothstep(.64,.82,fragment)*vFailure.x + vFailure.z*.65;
        vec3 rubble=vTypology.x<.5?vec3(.48,.32,.24):vTypology.x<1.5?vec3(.43,.40,.35):vec3(.36,.38,.39);
        base=mix(base,rubble,clamp(exposed,0.0,.88));
      }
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

function addBuildings(scene, buildings,terrain,allowed,pga1797){
  const bins=new Map();
  for(const [id,building] of buildings.entries()){
    if(allowed&&!allowed.has(id))continue;
    const [shell]=building;
    const key=Math.floor(shell[0]/350)+','+Math.floor(shell[1]/350);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push([id,building]);
  }
  for(const batch of bins.values()){
    const positions=[], historical=[], profiles=[], faces=[], typologies=[], sites=[], uv=[], indices=[];
    function vertex(point,height,input,lighting,wall,shade,floors,base,kind,site,u=0){
      const elevation=height===0?terrainHeight(terrain,point.x,-point.y)-.25:base;
      positions.push(point.x,height*site[0]+elevation,-point.y);
      profiles.push(...input);historical.push(pga1797[site[1]]);
      faces.push(lighting,wall,shade,floors);
      typologies.push(...kind);
      sites.push(...site);
      uv.push(u,height);
    }
    for(const [id,[shell, holes, group, low, mid, high, floors,,family,heritage,evidence=0,height=floors*3,curtain=0]] of batch){
      const input=[group,low,mid,high],kind=[family,heritage,evidence,curtain];
      const heightScale=height/(floors*3);
      const outline=pairs(shell), openings=holes.map(pairs), all=[...outline,...openings.flat()];
      const shade=((Math.sin(outline[0].x*.81+outline[0].y*.57)*1031)%1+1)%1;
      const cx=outline.reduce((sum,p)=>sum+p.x,0)/outline.length;
      const cz=-outline.reduce((sum,p)=>sum+p.y,0)/outline.length;
      const base=terrainHeight(terrain,cx,cz);
      const site=[heightScale,id];
      const start=positions.length/3;
      const triangles=THREE.ShapeUtils.triangulateShape(outline,openings);
      for(const p of all)vertex(p,floors*3,input,1.06,0,shade,floors,base,kind,site);
      for(const [a,b,c] of triangles)indices.push(start+a,start+b,start+c);
      for(const ring of [outline,...openings]){
        for(let i=0;i<ring.length;i++){
          const a=ring[i],b=ring[(i+1)%ring.length], length=a.distanceTo(b), start=positions.length/3;
          const light=.66+.23*Math.abs((a.y-b.y)/Math.max(length,.01));
          for(let f=0;f<=floors;f++){
            vertex(a,f*3,input,light,1,shade,floors,base,kind,site);
            vertex(b,f*3,input,light,1,shade,floors,base,kind,site,length);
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
    geo.setAttribute('pga1797',new THREE.Float32BufferAttribute(historical,1));
    geo.setAttribute('profile',new THREE.Float32BufferAttribute(profiles,4));
    geo.setAttribute('face',new THREE.Float32BufferAttribute(faces,4));
    geo.setAttribute('typology',new THREE.Float32BufferAttribute(typologies,4));
    geo.setAttribute('buildingSite',new THREE.Float32BufferAttribute(sites,2));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();geo.boundingSphere.radius+=50;
    scene.add(new THREE.Mesh(geo,shader));
  }
}

async function asset(file){
  const version={relieve:'3','huellas-tipologias':'3',tipologias:'3'}[file]??'2';
  const response=await fetch('datos/'+file+'.json?v=hist1797a-'+version);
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
  const [record, response, failures]=await Promise.all([
    asset(id),fetch('datos/'+id+'-tipos.bin?v=hist1797a'),fetch('datos/'+id+'-fallas.bin?v=hist1797a')
  ]);
  if(!response.ok||!failures.ok)throw Error('Faltan datos del escenario '+id);
  const [bank,events]=await Promise.all([response.arrayBuffer(),failures.arrayBuffer()]);
  return {...record,bank:new Float32Array(bank),failures:new Float32Array(events)};
}

async function main(){
  const startCase=new URLSearchParams(location.search).get('escenario')==='historico'?'historico':new URLSearchParams(location.search).get('destruccion')==='fuerte'?'fuerte':'medio';
  const [data, source, firstCase, context, terrain, types, destruction]=await Promise.all([
    asset('huellas-tipologias'),asset('alturas'),loadCase(startCase),asset('contexto'),
    asset('relieve'),asset('tipologias'),asset('destruccion')
  ]);
  shader.uniforms.limits.value=types.limits.map(row=>new THREE.Vector4(...row));
  shader.uniforms.lightSteelLimits={value:new THREE.Vector4(...types.light_steel_limits)};
  const subset=new URLSearchParams(location.search).get('plataformas')==='k-enie'?await asset('k-enie'):null;
  const allowed=subset?new Set(subset.platforms.flatMap(p=>p.ids)):null;
  if(subset){
    document.title=document.querySelector('h1').textContent='Riobamba · Plataformas K y Ñ';
    const pilotLink=document.querySelector('a[href="../area3d/"]');
    if(pilotLink){pilotLink.href='../area3d/?plataformas=k-enie&v=kn40';pilotLink.target='_blank';pilotLink.rel='noopener';pilotLink.textContent='Piloto fotográfico K y Ñ ↗';}
    data.outline=subset.platforms.map(p=>p.ring);
    context.roads=subset.roads;
    context.focus=subset.platforms[0].center;
    types.references=types.references.filter(ref=>subset.references.includes(ref.id));
    el('overview').textContent='K y Ñ';
    el('detail').textContent='Plataforma K';
    el('view').setAttribute('aria-label',document.title);
    for(const key of ['damage-totals','evidence'])el(key).hidden=true;
  }
  const number=new Intl.NumberFormat('es-EC');
  el('basis').textContent=number.format(source.floor_basis[0])+' huellas vinculadas a pisos del catastro · '+number.format(source.floor_basis[1]+source.floor_basis[2])+' con pisos modelados · '+source.floors.filter(n=>n>0).length+' categorías de altura.';
  if(subset)el('basis').textContent=subset.platforms.map(p=>p.name+' · '+number.format(p.ids.length)+' huellas').join('   /   ')+' · Selección por centroide.';
  const view=el('view'), renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  view.prepend(renderer.domElement);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#b3c9ce');
  const camera=new THREE.PerspectiveCamera(44,1,1,30000);
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.maxPolarAngle=Math.PI*.48;orbit.minDistance=35;orbit.maxDistance=18000;
  const fit=ring=>{
    const xs=ring.filter((_,i)=>i%2===0),ys=ring.filter((_,i)=>i%2);
    const x=(Math.min(...xs)+Math.max(...xs))/2,z=-(Math.min(...ys)+Math.max(...ys))/2;
    const y=terrainHeight(terrain,x,z);
    const dist=1.55*Math.max(Math.max(...ys)-Math.min(...ys),(Math.max(...xs)-Math.min(...xs))*view.clientHeight/Math.max(view.clientWidth,1));
    orbit.target.set(x,y,z);camera.position.set(x,y+dist,z+dist*.32);orbit.update();
  };
  const overview=()=>{
    if(subset)return fit(data.outline.flat());
    camera.position.set(2900,4600,6100);orbit.target.set(0,0,0);orbit.update();
  };
  const detail=()=>{
    if(subset)return fit(data.outline[0]);
    const [east,north]=context.focus;
    const h=terrainHeight(terrain,east,-north);
    camera.position.set(east+146,h+105,-north+185);
    orbit.target.set(east,h+4,-north);orbit.update();
  };
  const surface=createTerrain(terrain);
  if(subset){
    const [w,s,e,n]=subset.bounds;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=Math.min(4096,renderer.capabilities.maxTextureSize);
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';
    for(const ring of data.outline){
      ctx.beginPath();
      for(const p of pairs(ring))ctx.lineTo((p.x-w)/(e-w)*canvas.width,(n-p.y)/(n-s)*canvas.height);
      ctx.closePath();ctx.fill();
    }
    const mask=new THREE.CanvasTexture(canvas);
    mask.generateMipmaps=false;mask.minFilter=THREE.LinearFilter;
    const mat=surface.material;
    mat.uniforms={...mat.uniforms,platformMask:{value:mask},platformBounds:{value:new THREE.Vector4(w,s,e-w,n-s)}};
    mat.fragmentShader='uniform sampler2D platformMask; uniform vec4 platformBounds;\n'+mat.fragmentShader.replace('vec3 normal=normalize(vNormal);',`
      vec2 platformUV=(vec2(vWorld.x,-vWorld.y)-platformBounds.xy)/platformBounds.zw;
      if(any(lessThan(platformUV,vec2(0.)))||any(greaterThan(platformUV,vec2(1.)))||texture2D(platformMask,platformUV).a<.5)discard;
      vec3 normal=normalize(vNormal);`);
    const other=el('detail').cloneNode(false);other.id='enie';other.textContent='Plataforma Ñ';other.onclick=()=>fit(data.outline[1]);el('detail').after(other);
  }
  scene.add(surface);
  for(const ring of data.outline){
    const points=pairs(ring).map(p=>new THREE.Vector3(p.x,terrainHeight(terrain,p.x,-p.y)+1,-p.y));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:subset?(ring===data.outline[0]?'#36ffe0':'#ffbc52'):'#e5d59a',transparent:true,opacity:.65})));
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
  addBuildings(scene,data.buildings,terrain,allowed,data.pga1797);
  const renderDebris=createDebris(scene,(x,z)=>terrainHeight(terrain,x,z));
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
      ` Daño simulado al final de cada escenario. Bajo: ${damageLabels[levels.bajo]}. Medio: ${damageLabels[levels.medio]}. Alto: ${damageLabels[levels.fuerte]}. Histórico 1797: ${damageLabels[levels.historico]}.`:'');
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
  if(subset)overview();else detail();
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
  const cache=new Map([[startCase,firstCase]]);
  const ids=['bajo','medio','fuerte','historico'];
  const count=(allowed?.size??source.count).toLocaleString('es-EC');
  const failureRows=Math.ceil(data.buildings.length/failureWidth);
  const failureTexture=new THREE.DataTexture(new Float32Array(failureWidth*failureRows*4),failureWidth,failureRows,THREE.RGBAFormat,THREE.FloatType);
  shader.uniforms.failures.value=failureTexture;
  shader.uniforms.failureRows.value=failureRows;
  let collapseLocations=[],debrisCells=new Map(),lastLocated=-1,currentCase=startCase,lastDebrisDisplay='';
  const debrisCellSize=250;
  const lastDebrisCamera=new THREE.Vector3(Infinity,Infinity,Infinity);
  function updateDebris(){
    const display=el('display').value;
    const nearby=[];
    const col=Math.floor(camera.position.x/debrisCellSize),row=Math.floor(-camera.position.z/debrisCellSize);
    for(let y=row-1;y<=row+1;y++)for(let x=col-1;x<=col+1;x++){
      nearby.push(...(debrisCells.get(x+','+y)??[]));
    }
    renderDebris(nearby,t,camera.position,el('collapse').checked&&display==='0');
    lastDebrisDisplay=display;
    lastDebrisCamera.copy(camera.position);
  }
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
    shader.uniforms.elapsed.value=t;
    updateDebris();
    el('clock').textContent=t.toFixed(2)+' / '+duration.toFixed(2)+' s';
    el('time').value=t;
    el('play').textContent=playing?'Ⅱ Pausar':'▶ Ver sismo';
  }
  function setCase(id,record){
    if(record.failures.length!==data.buildings.length*4||destruction.buildings!==data.buildings.length)throw Error('La secuencia de fallas no coincide con las huellas urbanas.');
    active=record;t=0;playing=false;duration=(active.histories[0].length-1)*active.dt;
    currentCase=id;lastLocated=-1;
    failureTexture.image.data.set(record.failures);
    failureTexture.needsUpdate=true;
    collapseLocations=[];
    debrisCells=new Map();
    for(let i=0;i<data.buildings.length;i++){
      if(allowed&&!allowed.has(i))continue;
      const offset=i*4,moderate=record.failures[offset];
      if(moderate<0)continue;
      const b=data.buildings[i],shell=b[0];
      let east=0,north=0;
      for(let k=0;k<shell.length;k+=2){east+=shell[k];north+=shell[k+1];}
      east*=2/shell.length;north*=2/shell.length;
      const event={id:i,east,north,base:terrainHeight(terrain,east,-north),height:b[11]??b[6]*3,
        family:b[8],moderate,partial:record.failures[offset+1],full:record.failures[offset+2]};
      const key=Math.floor(east/debrisCellSize)+','+Math.floor(north/debrisCellSize);
      if(!debrisCells.has(key))debrisCells.set(key,[]);
      debrisCells.get(key).push(event);
      if(event.full>=0)collapseLocations.push(event);
    }
    shader.uniforms.scenario.value=ids.indexOf(id);
    el('time').max=duration;
    document.querySelectorAll('[data-case]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.case===id)));
    status.textContent=count+(subset?' huellas en K y Ñ · Mw ':' huellas en el área urbana · Mw ')+record.mw.toFixed(1).replace('.',',')+(id==='historico'?' · Reconstrucción de 1797 sobre la ciudad actual.':' hipotético.');
    const totals=types.final_counts_by_family[id];
    const names=['Mampostería','Hormigón','Acero'];
    el('damage-totals').textContent='Huellas sobre el primer umbral al finalizar · '+totals.map((values,i)=>names[i]+' '+number.format(values.slice(1).reduce((a,b)=>a+b,0))).join(' · ')+'.';
    const failures=destruction.counts_by_family[id];
    const collapsed=subset?collapseLocations.length:failures.reduce((sum,f)=>sum+f[2],0);
    el('collapse-totals').textContent=number.format(collapsed)+' derrumbes completos ilustrativos en este escenario.';
    controlsEnabled(true);show();
  }
  setCase(startCase,firstCase);
  function locateCollapse(){
    if(!collapseLocations.length){
      status.textContent='El escenario '+currentCase+' no contiene derrumbes completos en esta muestra.';
      return;
    }
    lastLocated=(lastLocated+1)%collapseLocations.length;
    const {east,north,base,height,full}=collapseLocations[lastLocated];
    const range=Math.max(42,height*2.1);
    camera.position.set(east+range,base+range*.65,-north+range);
    orbit.target.set(east,base+height*.28,-north);orbit.update();
    el('display').value='0';el('display').onchange();
    el('collapse').checked=true;shader.uniforms.showCollapse.value=true;
    t=Math.max(0,full-2.3);last=performance.now();playing=true;show();
  }
  el('locate-collapse').onclick=locateCollapse;
  if(startCase==='fuerte')locateCollapse();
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
  el('collapse').onchange=()=>{
    shader.uniforms.showCollapse.value=el('collapse').checked;
    updateDebris();
  };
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
    if(lastDebrisCamera.distanceToSquared(camera.position)>4||lastDebrisDisplay!==el('display').value)updateDebris();
    renderer.render(scene,camera);
  });
}
main().catch(error=>{status.textContent='No se pudo abrir la vista 3D. '+error.message;});
