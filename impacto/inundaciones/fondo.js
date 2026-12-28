'use strict';
window.fondoRio=(()=>{
 const streets=Object.values(map._layers).find(l=>l instanceof L.TileLayer);
 const credit='EOxCloudless <a href="https://cloudless.eox.at">https://cloudless.eox.at</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2025) · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>';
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
 const sat=new ResilientTiles('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg',{
   maxNativeZoom:14,maxZoom:18,attribution:credit,updateWhenIdle:true
 });
 const ctl=L.control({position:'topright'});
 const box=L.DomUtil.create('div','fondoRio');
 box.innerHTML='<div role="group" aria-label="Fondo del mapa"><button type="button" data-fondo="calles">Calles</button><button type="button" data-fondo="sat" title="Mosaico Sentinel-2 de 2025, sin actualización en vivo">Satélite · 2025</button></div><span role="status" hidden></span>';
 ctl.onAdd=()=>box;ctl.addTo(map);
 L.DomEvent.disableClickPropagation(box);L.DomEvent.disableScrollPropagation(box);
 let timer,manual=null,errors=0,alphaManual=false;
 const alpha=document.getElementById('alpha'),status=box.querySelector('span');
 alpha.addEventListener('input',e=>{if(e.isTrusted)alphaManual=true});
 function show(useSat,failed=false,entering=false){
   const current=map.hasLayer(sat);
   if(current!==useSat){
     errors=0;
     if(useSat){map.removeLayer(streets);sat.addTo(map)}
     else{map.removeLayer(sat);streets.addTo(map)}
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
