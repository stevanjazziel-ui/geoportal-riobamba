// The compressed photos belong to the tab, independently of Cesium's GPU models.
const photos=new Map();
export async function pinnedPhoto(key,read){
 let task=photos.get(key);
 if(!task){
  task=read().then(response=>response.blob()).then(blob=>{
   if(!blob.size)throw Error('Fotografía vacía');
   return blob;
  }).catch(error=>{photos.delete(key);throw error;});
  photos.set(key,task);
 }
 return new Response(await task);
}

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function preparePhotos(kn,manifest,mesh,facade){
 const items=[...kn.tiles].map(id=>'t/'+id+'.jpg');
 for(const group of manifest.groups){
  if(!kn.groups.has(group.id))continue;
  for(const file of group.models)items.push('datos/frentes-piloto/'+file.replace(/\.gltf$/,'.jpg'));
 }
 items.push('datos/frentes-cordovez/fotografias.jpg');
 const queue=[...new Set(items)];
 const total=queue.length;
 let done=0,bytes=0,last=0;
 const panel=document.getElementById('loading');
 const label=document.getElementById('loading-title');
 const bar=document.createElement('progress');
 bar.max=total;bar.value=0;bar.setAttribute('aria-label','Fotografías disponibles');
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
  label.textContent='K y Ñ · '+done.toLocaleString('es-EC')+' de '+total.toLocaleString('es-EC')+' texturas';
  detail.textContent=(bytes/1e6).toFixed(1)+' MB disponibles · '+Math.floor(done*100/total)+' % · La primera descarga puede tardar varios minutos.';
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
     const path=pending[next++];
     try{
      const response=path.startsWith('t/')?await mesh(path):await facade(new URL(path,location.href).href);
      bytes+=(await response.blob()).size;
      done++;
      if(performance.now()-last>150){last=performance.now();show();}
     }catch(_){failed.push(path);}
    }
   }
   await Promise.all(Array.from({length:Math.min(pending.length,attempt?4:8)},worker));
   show();
   pending=failed;
   if(!pending.length)break;
   if(++attempt<3){
    detail.textContent='Reintentando '+pending.length+' fotografías pendientes…';
    await delay(2000*attempt);
   }else{
    detail.textContent='Quedan '+pending.length+' fotografías. Se conservan las que ya están listas.';
    retry.hidden=false;
    await new Promise(resolve=>{retry.onclick=resolve;});
    retry.hidden=true;attempt=0;
   }
  }
  detail.textContent='Fotografías listas. Preparando la malla visible…';
  return total;
 })();
 return {ready,finish(){
  panel.hidden=true;
  for(const el of blocked)el.inert=false;
  bar.remove();detail.remove();retry.remove();
 }};
}

