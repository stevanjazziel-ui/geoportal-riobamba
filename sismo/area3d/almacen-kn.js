// Keep the storage names and resource keys used by kn37. A change to the
// viewer URL must not invalidate the pilot geometry or original photographs.
export const meshFiles='riobamba-malla-publicada-v1';
export const geometryFiles='riobamba-kn-geometria-e8055213-v1';
export const facadeFiles='riobamba-frentes-ortofotograficos-v1';
const extras='riobamba-kn-datos-e8055213-v1';
const stores=new Map();
export function openStore(name){
 if(!stores.has(name))stores.set(name,(async()=>{
  try{return await window.caches.open(name);}catch(_){return null;}
 })());
 return stores.get(name);
}
export function meshKey(path){
 const key=new URL('../'+path,location.href);
 key.searchParams.set('revision','e8055213');
 return key.href;
}
export function geometryKey(id,front,roofs){
 const revision=(front?'frentes-':'base-')+(roofs?'cubiertas-':'sin-')+id;
 return new URL('geometria-kn/'+revision,location.href).href;
}
export async function localData(path,load){
 const store=await openStore(extras);
 if(!store)return load();
 const key=new URL('datos-locales/'+encodeURIComponent(path),location.href).href;
 try{const hit=await store.match(key);if(hit)return hit;}catch(_){}
 const response=await load();
 if(!response.ok)return response;
 const bytes=await response.blob();
 const result=new Response(bytes,{headers:{'Content-Type':bytes.type}});
 if(bytes.size)try{await store.put(key,result.clone());}catch(_){}
 return result;
}
export async function protectStorage(){
 try{
  const manager=navigator.storage;
  if(await manager?.persisted?.())return true;
  return !!(await manager?.persist?.());
 }catch(_){return false;}
}
async function keys(name){
 try{
  const cache=await openStore(name);
  if(cache)return new Set((await cache.keys()).map(request=>request.url));
 }catch(_){}
 return new Set();
}
export async function inventory(front,roofs){
 const [mesh,geometry,facades]=await Promise.all([meshFiles,geometryFiles,facadeFiles].map(keys));
 return {
  sector:id=>geometry.has(geometryKey(id,front,roofs))&&mesh.has(meshKey('m/'+id+'.gltf'))&&mesh.has(meshKey('t/'+id+'.jpg')),
  facade:file=>{
   const url=new URL('datos/frentes-piloto/'+file+'?v=1',location.href);
   return facades.has(url.href)&&['bin','jpg'].every(ext=>facades.has(url.href.replace(/\.gltf\?v=1$/,'.'+ext)));
  },
  street:url=>facades.has(url)
 };
}

