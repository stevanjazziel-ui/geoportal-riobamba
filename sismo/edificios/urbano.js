import * as THREE from 'three';
import {OrbitControls} from '../piloto3d/vendor/OrbitControls.js';

const el = id => document.getElementById(id);
const status = el('status');
const controlsEnabled = ready => ['play','reset','time'].forEach(id => el(id).disabled = !ready);
const shader = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    ground: {value: Array.from({length:3},()=>new THREE.Vector2())},
    first: {value: Array.from({length:3},()=>new THREE.Vector2())},
    roof: {value: Array.from({length:3},()=>new THREE.Vector2())},
    drift: {value: [0,0,0]}, limits: {value: [.005,.008,.02,.05]},
    scenario: {value: 1}, amp: {value: 25}, showDamage: {value: true}
  },
  vertexShader: `
    attribute vec4 profile;
    attribute vec3 face;
    uniform vec2 ground[3], first[3], roof[3];
    uniform float drift[3], amp;
    uniform int scenario;
    varying vec3 vFace;
    varying vec2 vPattern;
    varying float vDrift;
    void main(){
      int group=int(profile.x+.5);
      float pga=scenario==0?profile.y:scenario==1?profile.z:profile.w;
      float floorQ=position.y/3.0;
      vec2 relative=floorQ<1.0?first[group]*floorQ:mix(first[group],roof[group],floorQ-1.0);
      vec3 moved=position+vec3((ground[group].x+relative.x)*pga*amp,0.0,-(ground[group].y+relative.y)*pga*amp);
      vFace=face;
      vPattern=uv;
      vDrift=drift[group]*pga;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(moved,1.0);
    }`,
  fragmentShader: `
    uniform bool showDamage;
    uniform float limits[4];
    varying vec3 vFace;
    varying vec2 vPattern;
    varying float vDrift;
    void main(){
      vec3 base=mix(vec3(.68,.69,.62),vec3(.74,.54,.41),vFace.z);
      base*=vFace.x;
      if(showDamage && vDrift>=limits[0]){
        vec3 state=vec3(.87,.71,.24);
        if(vDrift>=limits[1]) state=vec3(.90,.45,.18);
        if(vDrift>=limits[2]) state=vec3(.73,.24,.18);
        if(vDrift>=limits[3]) state=vec3(.48,.15,.31);
        base=mix(base,state,.64);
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

function addBuildings(scene, buildings){
  const bins=new Map();
  for(const building of buildings){
    const [shell]=building;
    const key=Math.floor(shell[0]/350)+','+Math.floor(shell[1]/350);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(building);
  }
  for(const batch of bins.values()){
    const positions=[], profiles=[], faces=[], uv=[], indices=[];
    function vertex(point, height, input, lighting, wall, shade, u=0){
      positions.push(point.x,height,-point.y);
      profiles.push(...input);
      faces.push(lighting,wall,shade);
      uv.push(u,height);
    }
    for(const [shell, holes, ...input] of batch){
      const outline=pairs(shell), openings=holes.map(pairs), all=[...outline,...openings.flat()];
      const shade=((Math.sin(outline[0].x*.81+outline[0].y*.57)*1031)%1+1)%1;
      const start=positions.length/3;
      const triangles=THREE.ShapeUtils.triangulateShape(outline,openings);
      for(const p of all)vertex(p,6,input,1.06,0,shade);
      for(const [a,b,c] of triangles)indices.push(start+a,start+b,start+c);
      for(const ring of [outline,...openings]){
        for(let i=0;i<ring.length;i++){
          const a=ring[i],b=ring[(i+1)%ring.length], length=a.distanceTo(b), start=positions.length/3;
          const light=.66+.23*Math.abs((a.y-b.y)/Math.max(length,.01));
          vertex(a,0,input,light,1,shade);vertex(b,0,input,light,1,shade,length);
          vertex(b,6,input,light,1,shade,length);vertex(a,6,input,light,1,shade);
          indices.push(start,start+1,start+2,start,start+2,start+3);
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('profile',new THREE.Float32BufferAttribute(profiles,4));
    geo.setAttribute('face',new THREE.Float32BufferAttribute(faces,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();geo.boundingSphere.radius+=25;
    scene.add(new THREE.Mesh(geo,shader));
  }
}

async function asset(file){
  const response=await fetch('datos/'+file+'.json?v=1');
  if(!response.ok)throw Error('Falta el recurso '+file);
  return response.json();
}

async function main(){
  const [data, source, firstCase]=await Promise.all([asset('huellas'),asset('fuente'),asset('medio')]);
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
    camera.position.set(180,180,320);orbit.target.set(0,2,0);orbit.update();
  };
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(26000,26000),new THREE.MeshBasicMaterial({color:'#a2aca4'}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.5;scene.add(ground);
  for(const ring of data.outline){
    const points=pairs(ring).map(p=>new THREE.Vector3(p.x,.15,-p.y));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#333f47'})));
  }
  status.textContent='Preparando volúmenes 3D…';
  await new Promise(requestAnimationFrame);
  addBuildings(scene,data.buildings);
  overview();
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
      shader.uniforms.first.value[g].set(values[2],values[3]);
      shader.uniforms.roof.value[g].set(values[4],values[5]);
      shader.uniforms.drift.value[g]=values[6];
    }
    el('clock').textContent=t.toFixed(2)+' / '+duration.toFixed(2)+' s';
    el('time').value=t;
    el('play').textContent=playing?'Ⅱ Pausar':'▶ Ver sismo';
  }
  function setCase(id,record){
    active=record;t=0;playing=false;duration=(active.histories[0].length-1)*active.dt;
    shader.uniforms.scenario.value=ids.indexOf(id);
    shader.uniforms.limits.value=record.medians;
    el('time').max=duration;
    document.querySelectorAll('[data-case]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.case===id)));
    status.textContent=count+' huellas en el área urbana · Mw '+record.mw.toFixed(1)+' hipotético.';
    controlsEnabled(true);show();
  }
  setCase('medio',firstCase);
  document.querySelectorAll('[data-case]').forEach(button=>button.onclick=async()=>{
    const request=++pending,id=button.dataset.case;
    playing=false;controlsEnabled(false);status.textContent='Cargando escenario…';
    try{
      if(!cache.has(id))cache.set(id,await asset(id));
      if(request===pending)setCase(id,cache.get(id));
    }catch(error){if(request===pending){status.textContent=error.message;controlsEnabled(true);}}
  });
  el('amp').onchange=()=>shader.uniforms.amp.value=Number(el('amp').value);
  el('damage').onchange=()=>shader.uniforms.showDamage.value=el('damage').checked;
  el('time').oninput=()=>{playing=false;t=Number(el('time').value);show();};
  el('reset').onclick=()=>{playing=false;t=0;show();};
  el('play').onclick=()=>{if(t>=duration)t=0;playing=!playing;last=performance.now();show();};
  renderer.setAnimationLoop(now=>{
    if(playing){
      t=Math.min(duration,t+Math.max(0,now-last)/1000);playing=t<duration;show();
    }
    last=now;
    renderer.render(scene,camera);
  });
}
main().catch(error=>{status.textContent='No se pudo abrir la vista 3D. '+error.message;});
