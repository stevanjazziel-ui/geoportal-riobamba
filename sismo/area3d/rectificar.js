let geometryWorker,sequence=0,cachePromise,reference;
const pending=new Map();

export function initializeRectification(meta,grid,planes,roofs){
 reference={west:meta.west,north:meta.north,width:meta.width,height:meta.height,rows:meta.rows,grid,planes,footprints:meta.grid,roofs};
}

function openWorker(){
 if(geometryWorker)return geometryWorker;
 geometryWorker=new Worker(new URL('./rectificar-worker.js?v=fachadas-y-cubiertas2',import.meta.url),{type:'module'});
 geometryWorker.postMessage({type:'init',reference});
 geometryWorker.onmessage=({data})=>{
  const task=pending.get(data.id);if(!task)return;
  pending.delete(data.id);clearTimeout(task.timer);task.resolve(data.buffer??task.original);
 };
 geometryWorker.onerror=()=>{
  for(const task of pending.values()){clearTimeout(task.timer);task.resolve(task.original);}
  pending.clear();geometryWorker.terminate();geometryWorker=null;
 };
 return geometryWorker;
}

export async function rectifyMesh(key,buffer,options){
 if(!reference||typeof Worker==='undefined')return buffer;
 cachePromise??=window.caches?.open('riobamba-rectificacion-fachadas-cubiertas-v2').catch(()=>null)??Promise.resolve(null);
 const storage=await cachePromise;
 const resource=new URL('malla-rectificada/'+encodeURIComponent(key)+'?v=fachadas-y-cubiertas2',location.href);
 try{const saved=await storage?.match(resource);if(saved)return await saved.arrayBuffer();}catch(_){}
 const original=buffer.slice(0);
 try{
  const worker=openWorker(),id=++sequence;
  const result=await new Promise(resolve=>{
   const timer=setTimeout(()=>{pending.delete(id);resolve(original);},30000);
   pending.set(id,{resolve,original,timer});
   worker.postMessage({type:'rectify',id,buffer,options},[buffer]);
  });
  if(storage&&!options.transient&&result!==original)void storage.put(resource,new Response(result)).catch(()=>{});
  return result;
 }catch(_){return original;}
}
