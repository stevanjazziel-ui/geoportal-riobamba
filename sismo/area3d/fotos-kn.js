// The prepared resources belong to the tab, independently of Cesium's GPU models.
const photos=new Map();
export async function pinnedAsset(key,read){
 let task=photos.get(key);
 if(!task){
  task=read().then(response=>response.blob()).then(blob=>{
   if(!blob.size)throw Error('Archivo vacío');
   return blob;
  }).catch(error=>{photos.delete(key);throw error;});
  photos.set(key,task);
 }
 return new Response(await task);
}

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function prepareAll(kn,manifest,sector,front,facade){
 const queue=[];
 const add=load=>queue.push(load);
 const street=new URL('datos/frentes-cordovez/',location.href);
 for(const file of ['frentes.gltf?v=1','frentes.bin','fotografias.jpg']){
  add(async()=>(await (await facade(new URL(file,street).href)).blob()).size);
 }
 for(const group of manifest.groups){
  if(!kn.groups.has(group.id))continue;
  for(const file of group.models)add(async()=>{
   const model=await front(file);
   return model.geometry.size+model.photo.size;
  });
 }
 for(const id of kn.tiles)add(async()=>{
  const model=await sector(id);
  return model.binary.size+model.photo.size;
 });
 const total=queue.length;
 let done=0,bytes=0,last=0;
 const panel=document.getElementById('loading');
 const label=document.getElementById('loading-title');
 const bar=document.createElement('progress');
 bar.max=total;bar.value=0;bar.setAttribute('aria-label','Modelos preparados');
 bar.style.cssText='width:min(360px,75vw);height:12px;accent-color:#8ce0cc';
 const detail=document.createElement('small');
 detail.style.cssText='max-width:440px;line-height:1.5;color:#d9efed';
 const retry=document.createElement('button');
 retry.type='button';retry.hidden=true;retry.textContent='Reintentar pendientes';
 retry.style.cssText='background:#95e9d4;color:#102329;padding:10px 16px;border:0;border-radius:6px;cursor:pointer';
 panel.append(bar,detail,retry);
 panel.style.background='rgba(9,27,37,.72)';
 const blocked=[document.querySelector('aside'),...panel.parentElement.children].filter(el=>el&&el!==panel&&!el.inert);
 for(const el of blocked)el.inert=true;
 function show(){
  bar.value=done;
  label.textContent='K y Ñ · '+done.toLocaleString('es-EC')+' de '+total.toLocaleString('es-EC')+' recursos 3D';
  detail.textContent=(bytes/1e6).toFixed(1)+' MB disponibles · '+Math.floor(done*100/total)+' % · La primera descarga ronda los 3,1 GB. Mantén abierta esta pestaña.';
 }
 show();
 const ready=(async()=>{
  let pending=queue;
  let attempt=0;
  while(pending.length){
   let next=0;
   const failed=[];
   async function worker(){
    while(next<pending.length){
     const load=pending[next++];
     try{
      const size=await load();
      bytes+=size;
      done++;
      if(performance.now()-last>150){last=performance.now();show();}
     }catch(_){failed.push(load);}
    }
   }
   await Promise.all(Array.from({length:Math.min(pending.length,attempt?2:5)},worker));
   show();
   pending=failed;
   if(!pending.length)break;
   if(++attempt<3){
    detail.textContent='Reintentando '+pending.length+' recursos pendientes…';
    await delay(2000*attempt);
   }else{
    detail.textContent='Quedan '+pending.length+' recursos. Se conserva el trabajo completado.';
    retry.hidden=false;
    await new Promise(resolve=>{retry.onclick=resolve;});
    retry.hidden=true;attempt=0;
   }
  }
  detail.textContent='Geometría y fotografías listas. Dibujando la vista inicial…';
  return total;
 })();
 return {ready,finish(){
  panel.hidden=true;
  for(const el of blocked)el.inert=false;
  bar.remove();detail.remove();retry.remove();
 }};
}

