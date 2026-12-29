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

// Referencias urbanas independientes de las capas del modelo.
(()=>{
 const pane=map.createPane('detalleUrbano');
 Object.assign(pane.style,{zIndex:370,pointerEvents:'none'});
 const canvas=L.DomUtil.create('canvas','leaflet-zoom-hide',pane);
 canvas.setAttribute('aria-hidden','true');
 const city=L.latLngBounds([[-1.74,-78.73],[-1.59,-78.58]]);
 const credit='<a href="urbana/fuentes.txt" target="_blank" rel="noopener">Edificios estimados · Microsoft</a>';
 const files=new Set();
 window.rioHuellas={};
 let frame,credited=false;
 function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
 function load(key){
   if(files.has(key))return;
   files.add(key);
   const s=document.createElement('script');
   s.onload=()=>{s.remove();schedule()};
   s.onerror=()=>{s.remove();files.delete(key)};
   s.src='urbana/'+key+'.js';
   document.head.appendChild(s);
 }
 function draw(){
   frame=0;
   const zoom=map.getZoom(),bounds=map.getPixelBounds(),scale=2**(zoom-18);
   canvas.hidden=true;
   const visible=zoom>=15&&map.getContainer().classList.contains('satellite')&&city.intersects(map.getBounds());
   const buildings=visible&&zoom>=17;
   if(!buildings&&credited){map.attributionControl.removeAttribution(credit);credited=false}
   if(!visible)return;
   if(!window.rioVias){load('vias');return}
   const {x:w,y:h}=map.getSize(),ratio=Math.min(2,window.devicePixelRatio||1);
   L.DomUtil.setPosition(canvas,map.containerPointToLayerPoint([0,0]));
   canvas.width=w*ratio;canvas.height=h*ratio;
   Object.assign(canvas.style,{width:w+'px',height:h+'px'});
   const c=canvas.getContext('2d');
   c.scale(ratio,ratio);c.lineJoin=c.lineCap='round';
   const X=x=>x*scale-bounds.min.x,Y=y=>y*scale-bounds.min.y;
   let count=0,roads=0;
   if(buildings){
     c.beginPath();
     for(const key of window.rioCuadros){
       const [a,b]=key.split('_').map(Number);
       if(X(a*4096)>w+200||X((a+1)*4096)<-200||Y(b*4096)>h+200||Y((b+1)*4096)<-200)continue;
       const block=window.rioHuellas[key];
       if(!block){load(key);continue}
       for(const p of block){
         const x=X(p[0]),y=Y(p[1]);
         if(x< -200||x>w+200||y< -200||y>h+200)continue;
         c.moveTo(x,y);
         for(let i=2;i<p.length;i+=2)c.lineTo(X(p[i]),Y(p[i+1]));
         c.closePath();count++;
       }
     }
     c.strokeStyle='rgba(10,27,42,.70)';c.lineWidth=2;c.stroke();
     c.strokeStyle='rgba(255,255,255,.88)';c.lineWidth=.9;c.stroke();
     if(count&&!credited){map.attributionControl.addAttribution(credit);credited=true}
     if(!count&&credited){map.attributionControl.removeAttribution(credit);credited=false}
   }
   const labels=[],paths=[new Path2D(),new Path2D(),new Path2D()];
   for(const [rank,name,p] of window.rioVias){
     if(zoom<16&&!rank)continue;
     let x=X(p[0]),y=Y(p[1]),best=0,label;
     const path=paths[rank];
     let seen=false;
     for(let i=2;i<p.length;i+=2){
       const u=X(p[i]),v=Y(p[i+1]);
       if(!(Math.max(x,u)<0||Math.min(x,u)>w||Math.max(y,v)<0||Math.min(y,v)>h)){
         path.moveTo(x,y);path.lineTo(u,v);seen=true;
         const len=Math.hypot(u-x,v-y),mx=(x+u)/2,my=(y+v)/2;
         if(name&&len>best&&mx>45&&mx<w-45&&my>48&&my<h-40){
           best=len;label=[name,mx,my,Math.atan((v-y)/(u-x)),len];
         }
       }
       x=u;y=v;
     }
     if(seen)roads++;
     if(label)labels.push(label);
   }
   paths.forEach((path,r)=>{
     const width=(zoom-15)*.35+.85+r*.55;
     c.strokeStyle='rgba(12,28,37,.84)';c.lineWidth=width+1.9;c.stroke(path);
     c.strokeStyle=r?'#ffe8b0':'#f9f9ef';c.lineWidth=width;c.stroke(path);
   });
   const used=[],names=new Set();
   c.font='600 12px Arial';c.textAlign='center';c.textBaseline='middle';
   c.strokeStyle='#122833';c.fillStyle='white';c.lineWidth=3.6;
   for(const [name,x,y,angle,len] of labels){
     if(names.has(name))continue;
     const half=c.measureText(name).width/2;
     if(half>len*.65)continue;
     const dx=Math.abs(Math.cos(angle))*half+12,dy=Math.abs(Math.sin(angle))*half+12;
     if(x<dx||x>w-dx||y<dy||y>h-dy-22||used.some(([u,v,a,b])=>Math.abs(x-u)<dx+a&&Math.abs(y-v)<dy+b))continue;
     used.push([x,y,dx,dy]);names.add(name);
     c.save();c.translate(x,y);c.rotate(angle);c.strokeText(name,0,0);c.fillText(name,0,0);c.restore();
   }
   canvas.dataset.roads=roads;canvas.dataset.buildings=count;canvas.dataset.names=names.size;
   canvas.hidden=!(roads||count);
 }
 map.on('moveend zoomend resize layeradd layerremove',schedule);
 schedule();
})();

(()=>{
 const old=$('#ly_edif'),panel=document.createElement('div');
 old.parentElement.lastChild.textContent=' Huellas · inventario anterior';
 panel.style.cssText='margin:10px 0;background:#eef6f6;border-radius:9px;padding:10px 12px;font-size:14px';
 panel.innerHTML='<label style="display:flex;align-items:center;gap:7px;cursor:pointer;font-weight:700"><input id="ly_ms" type="checkbox" autocomplete="off"> Edificaciones expuestas a inundaciones</label>'+
 '<div id="msInfo" hidden aria-live="polite" style="margin-top:7px;line-height:1.5"></div>';
 $('#response').before(panel);
 const input=$('#ly_ms'),info=$('#msInfo');
 const pane=map.createPane('exposicionMS');
 pane.style.zIndex=445;
 const renderer=L.canvas({pane:'exposicionMS',padding:.2});
 const credit='<a href="urbana/fuentes.txt" target="_blank" rel="noopener">Huellas · Microsoft</a>';
 let layer,pending=false;
 const total='#b80046',partial='#ffc34d';
 function hide(){
   info.hidden=true;
   if(layer&&map.hasLayer(layer)){map.removeLayer(layer);map.removeLayer(renderer);map.attributionControl.removeAttribution(credit)}
 }
 function show(){
   if(!input.checked||mode!=='continuo'){hide();return}
   info.hidden=false;
   if(!window.expuestasRio){
     if(pending)return;
     pending=true;info.textContent='Cargando edificaciones…';
     const s=document.createElement('script');s.src='urbana/expuestas.js?v=1';
     s.onload=()=>{pending=false;show()};
     s.onerror=()=>{pending=false;input.checked=false;info.textContent='No se cargaron las huellas. Marca de nuevo para reintentar.'};
     document.head.appendChild(s);return;
   }
   if(!layer){
     layer=L.geoJSON(window.expuestasRio,{
       pane:'exposicionMS',renderer,bubblingMouseEvents:false,smoothFactor:.2,
       style:f=>({color:'#321e34',weight:1,fillColor:f.properties.total?total:partial,fillOpacity:.92}),
       onEachFeature:(f,l)=>l.bindPopup('<b>Exposición potencial '+(f.properties.total?'total':'parcial')+'</b><br>Zona cantonal Z'+f.properties.z+'<br>Huella estimada · Microsoft<br>Modelo de 30 m · Sin daño confirmado',{maxWidth:220})
     });
   }
   if(!map.hasLayer(layer)){
     layer.addTo(map);map.attributionControl.addAttribution(credit);
     if(map.getZoom()<14||!map.getBounds().intersects(layer.getBounds()))map.fitBounds(layer.getBounds(),{padding:[24,24],maxZoom:16,animate:false});
   }
   info.innerHTML='<b>1.314 huellas urbanas · 5,31 % de 24.764</b>'+
    '<div class="modelLegend"><span><i style="background:'+total+'"></i>221 completas</span><span><i style="background:'+partial+'"></i>1.093 parciales</span></div>'+
    '<small>Exposición potencial según las 38 zonas cantonales (celdas de 30 m). Cobertura parcial de Microsoft. Sin daños confirmados.</small>'+
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px"><button type="button" id="msFit">Ver conjunto</button><a download href="urbana/exposicion_urbana.csv">CSV por zona</a></div>';
   $('#msFit').onclick=()=>map.fitBounds(layer.getBounds(),{padding:[24,24],animate:false});
 }
 input.onchange=()=>{
   if(input.checked&&old.checked)old.click();
   show();
 };
 old.addEventListener('change',()=>{if(old.checked){input.checked=false;hide()}});
 $('#restore').addEventListener('click',()=>{input.checked=false;hide()});
 const prior=window.fondoRio.modo;
 window.fondoRio.modo=m=>{prior(m);if(m!=='continuo'){input.checked=false;hide()}};
})();
