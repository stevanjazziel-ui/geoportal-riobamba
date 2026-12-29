'use strict';
window.fondoRio=(()=>{

 const credit='<a href="https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_17MQU_20261116_0_L2A">Sentinel-2 · 16/11/2026 · 10 m</a> · Contains modified Copernicus Sentinel data 2026';
 const ResilientTiles=L.TileLayer.extend({
   createTile(coords,done){
     let tried=false;
     return L.TileLayer.prototype.createTile.call(this,coords,(error,img)=>{
       if(!error||tried||!this._map){done(error,img);return}
       tried=true;
       setTimeout(()=>{
         if(!this._map||!img.isConnected)return;
         img.src=this.getTileUrl(coords);
       },550);
     })
   }
 });
 const sat=new ResilientTiles('sentinel20261116/{z}/{x}/{y}.webp',{
   bounds:[[-1.9532505241580858, -78.89815023310011], [-1.4650435347587494, -78.3962971212423]],noWrap:true,minNativeZoom:9,maxNativeZoom:14,maxZoom:18,zIndex:2,attribution:credit,updateWhenIdle:true
 });
 const ctl=L.control({position:'topright'});
 const box=L.DomUtil.create('div','fondoRio');
 box.innerHTML='<div role="group" aria-label="Fondo del mapa"><button type="button" data-fondo="calles">Calles</button><button type="button" data-fondo="sat" title="Sentinel-2 del 16 de noviembre de 2026 · 10 m por píxel. Fuera del recorte se muestran calles.">Satélite · 2026</button></div><span role="status" hidden></span>';
 ctl.onAdd=()=>box;ctl.addTo(map);
 L.DomEvent.disableClickPropagation(box);L.DomEvent.disableScrollPropagation(box);
 let timer,manual=null,errors=0,alphaManual=false;
 const alpha=document.getElementById('alpha'),status=box.querySelector('span');
 alpha.addEventListener('input',e=>{if(e.isTrusted)alphaManual=true});
 function show(useSat,failed=false,entering=false){
   const current=map.hasLayer(sat);
   if(current!==useSat){
     errors=0;
     if(useSat){sat.addTo(map)}
     else{map.removeLayer(sat)}
   }
   map.getContainer().classList.toggle('satellite',useSat);
   for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',String((b.dataset.fondo==='sat')===useSat));
   if(!useSat)clearTimeout(timer);
   status.hidden=!failed;status.textContent=failed?'Satélite no disponible. Se muestran calles.':'';
   if(!alphaManual){
     const value=useSat?'52':'82';
     if(alpha.value!==value){alpha.value=value;if(mode==='continuo'&&!entering)alpha.dispatchEvent(new Event('input'))}
   }
 }
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{manual=b.dataset.fondo==='sat';show(manual)});
 function unavailable(){
   if(map.hasLayer(sat)){manual=null;show(false,true)}
 }
 sat.on('loading',()=>{
   clearTimeout(timer);
   timer=setTimeout(()=>{
     if(!map.hasLayer(sat)||!sat.isLoading())return;
     status.textContent='Cargando satélite…';status.hidden=false;
     timer=setTimeout(unavailable,14000);
   },1200);
 });
 sat.on('tileerror',()=>{if(++errors>=3)unavailable()});
 sat.on('load',()=>{clearTimeout(timer);if(errors){unavailable();return}status.hidden=true});
 return {modo(m){show(manual??['continuo','puntos','prioridad'].includes(m),false,true)}};
})();
