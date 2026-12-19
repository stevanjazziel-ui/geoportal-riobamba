import * as THREE from 'three';

export const imageryUniforms = {
  usePhoto:{value:true}, photo0:{value:new THREE.Texture()},photo1:{value:new THREE.Texture()},
  photo0Ready:{value:false},photo1Ready:{value:false},
  photo0U:{value:new THREE.Vector3()},photo0V:{value:new THREE.Vector3()},
  photo1U:{value:new THREE.Vector3()},photo1V:{value:new THREE.Vector3()}
};

export const photoShader = `
uniform bool usePhoto, photo0Ready, photo1Ready;
uniform sampler2D photo0, photo1;
uniform vec3 photo0U, photo0V, photo1U, photo1V;
vec4 aerialPhoto(vec2 world){
  if(!usePhoto)return vec4(0.0);
  vec3 p=vec3(world,1.0);
  vec2 uv0=vec2(dot(photo0U,p),dot(photo0V,p));
  vec2 uv1=vec2(dot(photo1U,p),dot(photo1V,p));
  bool inside0=all(greaterThanEqual(uv0,vec2(0.0)))&&all(lessThanEqual(uv0,vec2(1.0)));
  bool inside1=all(greaterThanEqual(uv1,vec2(0.0)))&&all(lessThanEqual(uv1,vec2(1.0)));
  vec4 region=photo0Ready&&inside0?vec4(texture2D(photo0,uv0).rgb,1.0):vec4(0.0);
  if(photo1Ready&&inside1){
    float border=min(min(uv1.x,uv1.y),min(1.0-uv1.x,1.0-uv1.y));
    return mix(region,vec4(texture2D(photo1,uv1).rgb,1.0),smoothstep(0.0,.035,border));
  }
  return region;
}
`;

export function terrainHeight(terrain,x,z){
  const gx=THREE.MathUtils.clamp((x+terrain.radius)/terrain.step,0,terrain.width-1);
  const gz=THREE.MathUtils.clamp((z+terrain.radius)/terrain.step,0,terrain.width-1);
  const ix=Math.min(terrain.width-2,Math.floor(gx)),iz=Math.min(terrain.width-2,Math.floor(gz));
  const a=iz*terrain.width+ix,b=a+terrain.width,dx=gx-ix,dz=gz-iz,h=terrain.heights_dm;
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h[a],h[a+1],dx),THREE.MathUtils.lerp(h[b],h[b+1],dx),dz)*.1;
}

export function createTerrain(data){
  const geometry=new THREE.PlaneGeometry(data.radius*2,data.radius*2,data.width-1,data.width-1);
  geometry.rotateX(-Math.PI/2);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++)positions.setY(i,data.heights_dm[i]*.1-.15);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const material=new THREE.ShaderMaterial({
    uniforms:imageryUniforms,
    vertexShader:`
      varying vec2 vWorld;
      varying vec3 vNormal;
      void main(){
        vWorld=position.xz;
        vNormal=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
      ${photoShader}
      varying vec2 vWorld;
      varying vec3 vNormal;
      void main(){
        vec3 normal=normalize(vNormal);
        float shade=clamp(.73+.42*dot(normal,normalize(vec3(-.6,.86,.43))),.50,1.14);
        vec4 image=aerialPhoto(vWorld);
        vec3 relief=mix(vec3(.20,.28,.24),vec3(.64,.67,.55),clamp(normal.y,0.0,1.0));
        gl_FragColor=vec4(mix(relief,image.rgb,image.a)*shade,1.0);
      }
    `
  });
  return new THREE.Mesh(geometry,material);
}

export async function loadImagery(terrain,maxSize,onUpdate){
  const loader=new THREE.TextureLoader().setCrossOrigin('anonymous');
  await Promise.allSettled(terrain.images.map(async ({bbox,size},index)=>{
    const [west,south,east,north]=bbox, [mx,my]=terrain.mercator;
    const dx=east-west,dy=north-south;
    imageryUniforms['photo'+index+'U'].value.set(mx[0]/dx,mx[1]/dx,(mx[2]-west)/dx);
    imageryUniforms['photo'+index+'V'].value.set(my[0]/dy,my[1]/dy,(my[2]-south)/dy);
    const resolution=Math.min(maxSize,size);
    const query=new URLSearchParams({
      bbox:bbox.join(','),bboxSR:'3857',imageSR:'3857',
      size:resolution+','+resolution,format:'jpg',f:'image',
      adjustAspectRatio:'false'
    });
    try{
      const texture=await loader.loadAsync('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?'+query);
      texture.anisotropy=4;
      imageryUniforms['photo'+index].value.dispose();
      imageryUniforms['photo'+index].value=texture;
      imageryUniforms['photo'+index+'Ready'].value=true;
    }finally{onUpdate();}
  }));
}
