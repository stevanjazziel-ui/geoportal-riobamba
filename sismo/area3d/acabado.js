// The glTF base colour carries the original aerial photograph. Leave the
// displacement, damage and site-data textures on their exact nearest samplers.
export function photoFilter(model,scene){
 try{
  const context=scene.context;
  const gl=context._gl;
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  if(!ext)return;
  const limit=Math.min(16,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
  const nodes=model._sceneGraph?.components?.nodes??model._loader?.components?.nodes??[];
  for(const node of nodes)for(const primitive of node.primitives??[]){
   const texture=primitive.material?.pbrMetallicRoughness?.baseColorTexture?.texture;
   const old=texture?.sampler;
   if(!old||old.maximumAnisotropy>=limit||limit<=1)continue;
   texture.sampler=new old.constructor({
    wrapS:old.wrapS,wrapT:old.wrapT,minificationFilter:old.minificationFilter,
    magnificationFilter:old.magnificationFilter,maximumAnisotropy:limit
   });
  }
 }catch(_){/* Optional sampler access varies by Cesium build. Keep native filtering. */}
}

// Luminance-only detail recovery. Reject strong silhouettes and compressed
// flat areas, clamp to the neighbourhood and fade out in the regional view.
export function photographicDetail(C,viewer,origin,quality){
 const stage=new C.PostProcessStage({
  name:'riobamba_foto_detalle_v7',
  uniforms:{strength:()=>{
   const distance=C.Cartesian3.distance(viewer.camera.positionWC,origin);
   return (quality()==='alto'?.62:.48)*Math.max(0,Math.min(1,(7500-distance)/3500));
  }},
  fragmentShader:`
  uniform sampler2D colorTexture;
  uniform float strength;
  in vec2 v_textureCoordinates;
  float luminosity(vec3 rgb){return dot(rgb,vec3(.2126,.7152,.0722));}
  void main(){
   vec2 uv=v_textureCoordinates;
   vec4 c=texture(colorTexture,uv);
   if(strength<.001){out_FragColor=c;return;}
   vec3 d=vec3(1.0/vec2(textureSize(colorTexture,0)),0.0);
   float y=luminosity(c.rgb);
   vec3 eastRGB=texture(colorTexture,uv+d.xz).rgb;
   vec3 westRGB=texture(colorTexture,uv-d.xz).rgb;
   vec3 northRGB=texture(colorTexture,uv+d.zy).rgb;
   vec3 southRGB=texture(colorTexture,uv-d.zy).rgb;
   vec4 nearY=vec4(luminosity(eastRGB),luminosity(westRGB),luminosity(northRGB),luminosity(southRGB));
   vec4 farY=vec4(luminosity(texture(colorTexture,uv+3.0*d.xz).rgb),
                  luminosity(texture(colorTexture,uv-3.0*d.xz).rgb),
                  luminosity(texture(colorTexture,uv+3.0*d.zy).rgb),
                  luminosity(texture(colorTexture,uv-3.0*d.zy).rgb));
   // Preserve silhouettes and avoid mixing colour across window frames.
   vec4 deltaY=abs(nearY-y);
   vec4 w=1.0-smoothstep(vec4(.018),vec4(.095),deltaY);
   vec3 avgRGB=(2.0*c.rgb+eastRGB*w.x+westRGB*w.y+northRGB*w.z+southRGB*w.w)/(2.0+dot(w,vec4(1.0)));
   vec3 chromaFix=(avgRGB-c.rgb)-vec3(luminosity(avgRGB)-y);
   vec4 broadW=1.0-smoothstep(vec4(.07),vec4(.24),abs(farY-y));
   float broad=dot(y-farY,broadW)/max(2.0,dot(broadW,vec4(1.0)));
   float fine=y-dot(nearY,vec4(.25));
   float edgeSize=max(max(deltaY.x,deltaY.y),max(deltaY.z,deltaY.w));
   float textureMask=smoothstep(.008,.043,edgeSize)*(1.0-smoothstep(.19,.42,edgeSize));
   float sharpen=(1.08*fine+.78*broad)*textureMask;
   float change=clamp(sharpen,-.065,.065)*strength;
   vec3 photo=c.rgb+change+strength*.72*clamp(chromaFix,vec3(-.035),vec3(.035));
   out_FragColor=vec4(clamp(photo,0.0,1.0),c.a);
  }`
 });
 return viewer.scene.postProcessStages.add(stage);
}

let worker,requestId=0,cachePromise;
const pending=new Map();
export async function restoredTexture(id,blob){
 if(typeof OffscreenCanvas==='undefined'||typeof Worker==='undefined')return blob;
 const key=new URL('fotos-restauradas/'+id+'.jpg?v=9',location.href);
 cachePromise??=window.caches?.open('riobamba-fotografias-restauradas-v9').catch(()=>null)??Promise.resolve(null);
 const storage=await cachePromise;
 try{const saved=await storage?.match(key);if(saved)return await saved.blob();}catch(_){}
 try{
  if(!worker){
   worker=new Worker(new URL('./foto-worker.js?v=2',import.meta.url));
   worker.onmessage=({data})=>{
    const task=pending.get(data.id);if(!task)return;
    pending.delete(data.id);clearTimeout(task.timer);task.resolve(data.blob??task.original);
   };
   worker.onerror=()=>{for(const task of pending.values()){clearTimeout(task.timer);task.resolve(task.original);}pending.clear();worker.terminate();worker=null;};
  }
  const revision=++requestId;
  const restored=await new Promise(resolve=>{
   const timer=setTimeout(()=>{pending.delete(revision);resolve(blob);},20000);
   pending.set(revision,{resolve,original:blob,timer});worker.postMessage({id:revision,blob});
  });
  if(storage&&restored!==blob)void storage.put(key,new Response(restored)).catch(()=>{});
  return restored;
 }catch(_){return blob;}
}
