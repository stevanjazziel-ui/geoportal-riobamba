'use strict';
const continuo=(()=>{
 const root='canton/',S=window.resultado,C=window.capas;
 const main=L.layerGroup(),fx=L.layerGroup(),marks=L.layerGroup();
 const tile=Object.values(map._layers).find(l=>l instanceof L.TileLayer);
 const name={A:'Densidad histórica',B:'Superficie aportante',C:'Coincidencia espacial'};
 const style={radar:{color:'#c40085',fillColor:'#ff68cd'},corredores:{color:'#005bb6'},edif:{color:'#6b21a8',fillColor:'#dd91fd'},equipos:{color:'#006347',fillColor:'#36e58e'},vias:{color:'#321846'}};
 const vectors={},pending={};
 const wrap=$('#analysis'),results=$('#response');
 const image=new Image(),cv=document.createElement('canvas'),ctx=cv.getContext('2d',{willReadFrequently:true});
 image.onload=()=>{cv.width=image.width;cv.height=image.height;ctx.drawImage(image,0,0)};
 image.src='data:image/png;base64,'+S.lookup;
 const specs={A:['#fff3ad','#ffcf66','#ff9842','#f45125','#b80625'],B:['#ebf9ff','#c6edff','#83cff5','#3495dd','#073c9c'],C:['#cbd5e1','#f59e0b','#2563eb','#dc2626']};
 const labels={A:['Muy baja','Baja','Media','Alta','Muy alta'],B:['Muy baja','Baja','Media','Alta','Muy alta'],C:['Prioridad relativa baja','Concentración histórica','Escorrentía potencial','Prioridad muy alta']};
 const defs={radar:'Radar sin confirmar',relieve:'Relieve sombreado',eventos:'Eventos · ubicación aproximada',corredores:'Corredores D8',depresion:'Depresiones ≥ 0,5 m de ajuste',zonas:'Zonas prioritarias',edif:'Huellas expuestas',vias:'Vías expuestas',equipos:'Equipamientos expuestos'};
 let selected='C',imgs=[],focus=null,overlay=null;
 const check=k=>$('#ly_'+k).checked;
 const world=()=>map.fitBounds(S.bounds,{padding:[8,8],animate:false});
 const legend=k=>'<div class="modelLegend">'+specs[k].map((col,i)=>'<span><i style="background:'+col+'"></i>'+labels[k][i]+'</span>').join('')+'</div>';
 const thresholds=k=>(k==='A'?S.kt:S.at).map(v=>fmt(v,4)).join(' · ');
 function showzone(id,zoom=true){
 const f=C.zonas.features.find(t=>t.properties.id===+id);
 if(!f)return;
 const p=f.properties;$('#zoneId').value=p.id;
 if(focus)map.removeLayer(focus);
 focus=L.geoJSON(f,{interactive:false,style:{color:'#36102e',fillOpacity:.05,weight:2.5}}).addTo(map);
 if(zoom)map.fitBounds(focus.getBounds().pad(.45),{maxZoom:17,animate:false});
 results.innerHTML='<strong>Zona Z'+p.id+' · '+fmt(p.m2)+' m²</strong><br>'+p.edificios+' huellas · '+fmt(p.via_m,1)+' m de vías · '+p.equipos+' equipamientos<br>Máximo aporte '+fmt(p.max_ha,2)+' ha · KDE '+fmt(p.kde_max,2)+' eventos/km²';
 }
 function clearzone(){if(focus)map.removeLayer(focus);focus=null;$('#zoneId').value='';results.textContent='Selecciona una zona o pulsa sobre el mapa para consultar el píxel.'}
 const op=()=>Number($('#alpha').value)/100;
 function split(){
  if(mode!=='continuo')return;
  const pct=+$('#cut').value;
  $('#cutline').style.left=pct+'%';
  for(const img of imgs){
   const el=img.getElement();if(!el)continue;
   if(selected==='AB'&&img===imgs[1]){
    const r=el.getBoundingClientRect(),box=$('#map').getBoundingClientRect();
    el.style.clipPath='inset(0 0 0 '+Math.min(r.width,Math.max(0,box.left+box.width*pct/100-r.left))+'px)';
   }
   if(selected==='AB'&&img===imgs[0]){
    const r=el.getBoundingClientRect(),box=$('#map').getBoundingClientRect();
    el.style.clipPath='inset(0 '+Math.min(r.width,Math.max(0,r.right-box.left-box.width*pct/100))+'px 0 0)';
   }
   img.setOpacity(op()*(map.getZoom()>=16?.78:1));
  }
 }
 function paint(){
  main.clearLayers();imgs=[];
  if(check('relieve'))L.imageOverlay(root+'relieve.png',S.bounds,{opacity:.38,zIndex:1}).addTo(main);
  const ks=selected==='AB'?['A','B']:[selected];
  if($('#baseLayer').checked)for(const key of ks){
   const im=L.imageOverlay(root+key+'.png',S.bounds,{opacity:op(),zIndex:2,className:'raster3'}).on('load',split).addTo(main);imgs.push(im)
  }
  if(selected==='C'&&$('#baseLayer').checked)L.imageOverlay(root+'sin.png',S.bounds,{opacity:op()*.65,zIndex:3,className:'raster3'}).addTo(main);
  if(check('depresion'))L.imageOverlay(root+'depresion.png',S.bounds,{opacity:op()*.85,zIndex:4}).addTo(main);
  const swipe=selected==='AB'&&$('#baseLayer').checked;
  $('#cutline').hidden=!swipe;$('#swipe').hidden=!swipe;
  $('#alphaTxt').textContent=$('#alpha').value+' %';
  $('#key').innerHTML=ks.map(k=>'<strong>'+k+' · '+name[k]+'</strong>'+legend(k)+(k==='C'?'':'<small>Cortes en '+(k==='A'?'eventos/km²':'ha')+' · '+thresholds(k)+'</small>')).join('')+
   '<div class="modelLegend">'+(selected==='A'?'<span>Transparente · densidad cero</span>':selected==='C'?'<span><i style="background:repeating-linear-gradient(45deg,#e8e2d6 0 4px,#ada596 4px 5px)"></i>Historia insuficiente</span>':'')+
   Object.entries({radar:'#c40085',eventos:'#111827',corredores:'#005bb6',depresion:'#8f35bf',zonas:'#dc2626',edif:'#6b21a8',vias:'#321846',equipos:'#006347'}).filter(([k])=>check(k)).map(([k,col])=>'<span><i style="background:'+col+'"></i>'+defs[k]+'</span>').join('')+'</div>';
  split()
 }
 function vector(k){
 if(vectors[k])return vectors[k];
 const obj=L.geoJSON(C[k],{pointToLayer:(f,p)=>L.circleMarker(p,{radius:5}),interactive:k==='zonas',style:f=>k==='zonas'?{color:'#ce1523',weight:1.8,fillOpacity:.52}:k==='corredores'?{...style[k],weight:[.85,1.55,2.5][f.properties.nivel],opacity:.8}:{...style[k],weight:k==='vias'?3:1.4,fillOpacity:.7},onEachFeature:(f,l)=>{if(k==='zonas')l.bindTooltip('Z'+f.properties.id+' · '+fmt(f.properties.m2)+' m²').on('click',e=>{L.DomEvent.stopPropagation(e.originalEvent);showzone(f.properties.id,false)})}});
 vectors[k]=obj;return obj
 }
 function vectorsOn(){
 fx.clearLayers();
 for(const k of ['corredores','zonas','edif','vias','equipos','radar']){
 if(!check(k))continue;
 if(C[k])vector(k).addTo(fx);
 else if(!pending[k]){
  const js=document.createElement('script');pending[k]=true;js.src=root+k+'.js';
  js.onload=()=>{if(mode==='continuo')vectorsOn()};
  js.onerror=()=>{pending[k]=false;results.textContent='No se pudo cargar '+defs[k]+'. Desactiva y reactiva la capa.'};
  document.head.appendChild(js)
 }}
 }
 function points(){
 marks.clearLayers();const year=+$('#yrs').value;
 const ev=S.events.filter(([y])=>!year||y===year);
 $('#countYr').textContent=ev.length+' registros · solo filtra puntos';
 if(check('eventos'))for(const [y,x,w] of ev)L.circleMarker([w,x],{radius:4,color:'white',weight:1,fillColor:'#111827',fillOpacity:1}).bindTooltip('Registro de '+y+' · posición aproximada').addTo(marks)
 }
 function click(e){
 if(mode!=='continuo'||!cv.width||!image.complete)return;
 const proj=p=>map.options.crs.project(L.latLng(p)),sw=proj(S.bounds[0]),ne=proj(S.bounds[1]),p=proj(e.latlng);
 const x=Math.floor((p.x-sw.x)/(ne.x-sw.x)*cv.width),y=Math.floor((ne.y-p.y)/(ne.y-sw.y)*cv.height);
 const code=ctx.getImageData(x,y,1,1).data[0]-1;
 const ka=Math.floor(code/6),fa=code%6;
 const msg=code<0?'Fuera del cantón':('<b>'+(fa?ka===0?"Historia insuficiente":labels.C[Number(ka>=4)+2*Number(fa===5)]:'Sin dato topográfico')+'</b><br>KDE · '+(labels.A[ka-1]||'Sin concentración')+'<br>Aporte · '+(labels.B[fa-1]||'Sin datos'));
 L.popup().setLatLng(e.latlng).setContent(msg).openOn(map)
 }
 function exit(){
 if(!overlay)return;
 map.closePopup();map.off('click',click);map.off('move zoomend resize',split);
 [main,marks,fx,overlay,focus].filter(Boolean).forEach(l=>map.removeLayer(l));focus=null;overlay=null;
 $('#cutline').hidden=true;wrap.hidden=true;$('.legend').hidden=false;$('#picker').hidden=false;$('#info').hidden=false;
 tile.getContainer().style.filter='';shapes.forEach(f=>f.addTo(map));$('#map').parentElement.classList.remove('continuous')
 }
 function choose(k){
 selected=k;
 wrap.querySelectorAll('[data-model]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.model===k));
 $('#baseLayer').checked=true;$('#ly_zonas').checked=k==='C';$('#ly_corredores').checked=k==='B'||k==='C';
 clearzone();paint();vectorsOn();points()
 }
 function enter(){
 wrap.hidden=false;$('.legend').hidden=true;$('#picker').hidden=true;$('#info').hidden=true;$('#map').parentElement.classList.add('continuous');
 shapes.forEach(f=>map.removeLayer(f));toggle('plan',false);
 world();tile.getContainer().style.filter='grayscale(1) opacity(.58)';
 overlay=L.geoJSON(C.urbano,{interactive:false,style:{color:'#24415c',weight:1.3,fill:false}}).addTo(map);
 main.addTo(map);fx.addTo(map);marks.addTo(map);
 map.on('click',click);map.on('move zoomend resize',split);
 map.invalidateSize();world();choose('C');requestAnimationFrame(()=>{map.invalidateSize();world()})
 }
 $('#switches').innerHTML=Object.entries(defs).map(([k,t])=>'<label><input type="checkbox" id="ly_'+k+'"> '+t+'</label>').join('');
 $('#zoneId').innerHTML='<option value="">38 zonas · elegir área</option>'+C.zonas.features.map(({properties:p})=>'<option value="'+p.id+'">Z'+p.id+' · '+fmt(p.m2)+' m² · '+p.edificios+' huellas</option>').join('');
 $('#yrs').innerHTML='<option value="0">Todos los años</option>'+Array.from(new Set(S.events.map(e=>e[0]))).sort().map(x=>'<option>'+x+'</option>').join('');
 $('#zoneId').onchange=e=>{if(e.target.value)showzone(e.target.value);else{clearzone();world()}};
 $('#yrs').onchange=()=>{$('#ly_eventos').checked=true;points();paint()};
 $('#switches').onchange=()=>{paint();vectorsOn();points()};
 $('#baseLayer').onchange=paint;$('#alpha').oninput=paint;$('#cut').oninput=split;
 $('#urbanView').onclick=()=>{clearzone();map.setView([-1.666,-78.65],13,{animate:false})};
 $('#ruralView').onclick=()=>{clearzone();$('#ly_radar').checked=true;paint();vectorsOn();map.setView([-1.6062,-78.54757],16,{animate:false});results.textContent='Quimiag · cambio de radar sin confirmación óptica. No se incorporó al modelo.'};
 $('#restore').onclick=()=>{wrap.querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=false);$('#yrs').value='0';$('#cut').value=50;$('#alpha').value=82;map.closePopup();world();choose('C')};
 wrap.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>choose(b.dataset.model));
 return {enter,exit}
})();
if ('ResizeObserver' in window) {
 new ResizeObserver(() => map.invalidateSize({animate:false,debounceMoveend:true})).observe(map.getContainer());
}
