import * as THREE from 'three';

const materials = ['#ad856d','#afaaa0','#7d8990'].map(color=>new THREE.Color(color));
const pieceBudget=192;

export function createDebris(scene,terrainHeight){
  const chunks=new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1,0),
    new THREE.MeshBasicMaterial(),pieceBudget
  );
  chunks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chunks.frustumCulled=false;
  chunks.count=0;
  scene.add(chunks);

  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const fill=ctx.createRadialGradient(32,32,2,32,32,32);
  fill.addColorStop(0,'rgba(196,179,151,.6)');
  fill.addColorStop(.53,'rgba(183,168,143,.39)');
  fill.addColorStop(1,'rgba(165,151,129,0)');
  ctx.fillStyle=fill;
  ctx.fillRect(0,0,64,64);
  const dust=new THREE.CanvasTexture(canvas);
  dust.colorSpace=THREE.SRGBColorSpace;
  const clouds=Array.from({length:24},()=>{
    const cloud=new THREE.Sprite(new THREE.SpriteMaterial({map:dust,transparent:true,depthWrite:false}));
    cloud.visible=false;
    scene.add(cloud);
    return cloud;
  });
  const object=new THREE.Object3D();

  return function renderDebris(events,t,camera,enabled){
    let used=0,visibleClouds=0;
    for(const cloud of clouds)cloud.visible=false;
    if(enabled&&t>0){
      const nearby=events.filter(event=>{
        return t>=event.moderate && Math.hypot(event.east-camera.x,event.north+camera.z)<220;
      }).sort((a,b)=>{
        const priority=event=>event.full>=0&&t>=event.full?0:event.partial>=0&&t>=event.partial?1:2;
        return priority(a)-priority(b) || Math.hypot(a.east-camera.x,a.north+camera.z)-Math.hypot(b.east-camera.x,b.north+camera.z);
      });
      for(const {id,east,north,base,height,family,moderate,partial,full} of nearby.slice(0,24)){
        const complete=full>=0&&t>=full, severe=partial>=0&&t>=partial;
        const from=complete?full:severe?partial:moderate;
        const pieces=complete?16:severe?9:3;
        for(let k=0;k<pieces&&used<pieceBudget;k++){
          const age=t-from-k*.08;
          if(age<0)continue;
          const angle=k*2.39996+id*.071, radius=(complete?.26:.17)+(k%4)*.10;
          const originHeight=height*(.35+.09*(k%7)), flight=Math.sqrt(2*originHeight/9.81);
          const travel=Math.min(age,flight)*(1.7+.35*(k%5));
          const x=east+Math.cos(angle)*travel,z=-north+Math.sin(angle)*travel;
          const y=Math.max(terrainHeight(x,z)+radius,base+originHeight-4.905*age*age);
          object.position.set(x,y,z);
          object.rotation.set(angle+Math.min(age,flight)*1.7,angle,k*.4);
          object.scale.set(radius*(family===2?2.2:1),radius*.56,radius*.9);
          object.updateMatrix();
          chunks.setMatrixAt(used,object.matrix);
          chunks.setColorAt(used,materials[family]);
          used++;
        }
        const age=t-from;
        if((severe||complete)&&age<7&&visibleClouds<clouds.length){
          const cloud=clouds[visibleClouds++];
          cloud.visible=true;
          cloud.position.set(east+Math.min(age,6)*.65,base+1.6+age*.45,-north);
          cloud.scale.set(3+age*2.1,1.8+age*1.3,1);
          cloud.material.opacity=Math.min(1,age*2)*(1-age/7)*.82;
        }
      }
    }
    chunks.count=used;
    chunks.instanceMatrix.needsUpdate=true;
    if(chunks.instanceColor)chunks.instanceColor.needsUpdate=true;
  };
}
