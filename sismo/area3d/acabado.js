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
   return (quality()==='alto'?.70:.40)*Math.max(0,Math.min(1,(7500-distance)/3500));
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
   vec3 d=vec3(1.0/czm_viewport.zw,0.0);
   float y=luminosity(c.rgb);
   vec4 n=vec4(luminosity(texture(colorTexture,uv+d.xz).rgb),
               luminosity(texture(colorTexture,uv-d.xz).rgb),
               luminosity(texture(colorTexture,uv+d.zy).rgb),
               luminosity(texture(colorTexture,uv-d.zy).rgb));
   float lo=min(y,min(min(n.x,n.y),min(n.z,n.w)));
   float hi=max(y,max(max(n.x,n.y),max(n.z,n.w)));
   float span=hi-lo;
   float gain=strength*smoothstep(.009,.052,span)*(1.0-smoothstep(.26,.58,span));
   vec4 wide=vec4(luminosity(texture(colorTexture,uv+3.0*d.xz).rgb),
                  luminosity(texture(colorTexture,uv-3.0*d.xz).rgb),
                  luminosity(texture(colorTexture,uv+3.0*d.zy).rgb),
                  luminosity(texture(colorTexture,uv-3.0*d.zy).rgb));
   float fine=(y-dot(n,vec4(.25)))*1.20;
   float local=(y-dot(wide,vec4(.25)))*.65;
   float detail=clamp((fine+local)*gain,-.065,.065);
   float target=clamp(y+detail,max(0.0,lo-.018),min(1.0,hi+.018));
   out_FragColor=vec4(clamp(c.rgb+vec3(target-y),0.0,1.0),c.a);
  }`
 });
 return viewer.scene.postProcessStages.add(stage);
}

let worker,requestId=0,cachePromise;
const pending=new Map();
export async function restoredTexture(id,blob){
 if(typeof OffscreenCanvas==='undefined'||typeof Worker==='undefined')return blob;
 const key=new URL('fotos-restauradas/'+id+'.jpg?v=8',location.href);
 cachePromise??=window.caches?.open('riobamba-fotografias-restauradas-v8').catch(()=>null)??Promise.resolve(null);
 const storage=await cachePromise;
 try{const saved=await storage?.match(key);if(saved)return await saved.blob();}catch(_){}
 try{
  if(!worker){
   worker=new Worker(new URL('./foto-worker.js?v=1',import.meta.url));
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
