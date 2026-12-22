import {inventory} from './almacen-kn.js?v=1';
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
export function prepareAll(kn,manifest,sector,front,facade,hasFront,hasRoofs,protection){
 const queue=[];
 const street=new URL('datos/frentes-cordovez/',location.href);
 for(const file of ['frentes.gltf?v=1','frentes.bin','fotografias.jpg']){
  const url=new URL(file,street).href;
  queue.push({saved:index=>index.street(url),load:async()=>(await (await facade(url)).blob()).size});
 }
 for(const group of manifest.groups){
  if(!kn.groups.has(group.id))continue;
  for(const file of group.models)queue.push({saved:index=>index.facade(file),load:async()=>{
   const model=await front(file);
   return model.geometry.size+model.photo.size;
  }});
 }
 for(const id of kn.tiles)queue.push({saved:index=>index.sector(id),load:async()=>{
  const model=await sector(id);
  return model.binary.size+model.photo.size;
 }});
 const total=queue.length;
 const panel=document.getElementById('loading');
 const label=document.getElementById('loading-title');
 const bar=document.createElement('progress');
 bar.max=total;bar.setAttribute('aria-label','Recursos del piloto disponibles');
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
 const note=document.createElement('p');
 note.className='small';note.setAttribute('role','status');
 document.querySelector('.intro').append(note);
 let message='';
 label.textContent='K y Ñ · Abriendo el almacenamiento local…';
 async function prepare(){
  const initial=await inventory(hasFront,hasRoofs);
  let pending=queue.filter(item=>!item.saved(initial));
  const reused=total-pending.length;
  let done=reused,attempt=0,last=0;
  if(pending.length){
   try{
    const {quota,usage}=await navigator.storage.estimate();
    const available=quota-usage;
    if(available<3100000000*pending.length/total){
     const warning=document.createElement('small');
     warning.style.color='#ffcb85';
     warning.textContent='Espacio disponible en el navegador: '+(Math.max(0,available)/1e9).toFixed(2)+' GB. Puede que solo se guarde parte del paquete.';
     panel.append(warning);
    }
   }catch(_){}
  }
  const show=()=>{
   bar.value=done;
   label.textContent='K y Ñ · '+Math.floor(done*100/total)+' % disponible';
   detail.textContent=reused?reused.toLocaleString('es-EC')+' recursos guardados · '+(total-done)+' pendientes':
    done.toLocaleString('es-EC')+' de '+total.toLocaleString('es-EC')+' recursos · Primera descarga de unos 3,1 GB';
  };
  show();
  while(pending.length){
   let next=0;
   const failed=[];
   async function worker(){
    while(next<pending.length){
     const item=pending[next++];
     try{
      await item.load();
      done++;
      if(performance.now()-last>150){last=performance.now();show();}
     }catch(_){failed.push(item);}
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
  const index=reused===total?initial:await inventory(hasFront,hasRoofs);
  const missing=queue.filter(item=>!item.saved(index)).length;
  message=missing?'El navegador no guardó '+missing+' recursos. Se usarán en esta pestaña y se volverán a solicitar al abrir.':
   reused===total?'K y Ñ · Malla y fotos abiertas desde este dispositivo.':'K y Ñ · Malla y fotos guardadas en este dispositivo.';
  note.textContent=message;
  if(!missing)protection.then(granted=>{
   note.textContent=message+(granted?' Almacenamiento persistente concedido.':' El navegador puede liberar estos archivos si falta espacio.');
  });
  detail.textContent='Dibujando la vista inicial…';
 }
 // Only one tab should fill the local package at a time.
 async function coordinate(){
  let acquired=false;
  try{
   if(navigator.locks?.request){
    label.textContent='K y Ñ · Consultando el paquete guardado…';
    return await navigator.locks.request('riobamba-kn-paquete-v1',()=>{
     acquired=true;
     return prepare();
    });
   }
  }catch(error){if(acquired)throw error;}
  return prepare();
 }
 const ready=coordinate();
 return {ready,finish(){
  panel.hidden=true;
  for(const el of blocked)el.inert=false;
  bar.remove();detail.remove();retry.remove();
  return message;
 }};
}

