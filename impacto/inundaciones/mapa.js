'use strict';
const $=s=>document.querySelector(s),D=window.riodata,F=territorio.features,
 fmt=(x,n=0)=>x.toLocaleString('es-EC',{maximumFractionDigits:n}),
 map=L.map('map',{scrollWheelZoom:true}), group=L.layerGroup().addTo(map),circle=L.layerGroup().addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
let mode='hist',site=5,zone=-1,mm=20;
const coord=s=>[s.lat,s.lon],sites=D.sitios,allBounds=L.latLngBounds(sites.map(coord));
const shapes=F.map((f,i)=>L.geoJSON(f,{style:{color:'#315d73',weight:1,fillOpacity:.02}}).bindTooltip(D.zonas[i].nombre).on('click',()=>{if(mode==='hist')return;zone=i;go(mode==='lluvia'?mode:'zonas')}).addTo(map));
const layers={alta:L.imageOverlay('../inund.png',territorio.bounds,{opacity:.4}).addTo(map),plan:L.geoJSON(D.plan,{interactive:false,style:{color:'#7a37ab',weight:2,dashArray:'5 4',fillOpacity:.14}}),puntos:group};
function toggle(k,v){$('#'+k).checked=v;if(v)layers[k].addTo(map);else map.removeLayer(layers[k])}
for(const k in layers)$('#'+k).onchange=e=>toggle(k,e.target.checked);
function fit(b){map.fitBounds(b,{padding:[26,26],maxZoom:16,animate:false})}
function markers(){
 group.clearLayers();circle.clearLayers();
 sites.forEach((s,i)=>{
 const active=mode==='puntos'&&site===i;
 L.marker(coord(s),{title:s.nombre,zIndexOffset:active?999:0,icon:L.divIcon({className:'marker'+(active?' active':''),iconSize:[29,29],html:'<span>'+(i+1)+'</span>'})}).bindTooltip(s.nombre).on('click',()=>{site=i;go('puntos',true)}).addTo(group);
 if(active||mode==='prioridad'&&s.vecinos)L.circle(coord(s),{radius:250,color:'#a34014',fillColor:'#f69835',fillOpacity:.21,weight:2,dashArray:'6 3',interactive:false}).addTo(circle)
 })
}
const stats=p=>'<div class="stats">'+p.map(([v,k])=>'<div><b>'+v+'</b>'+k+'</div>').join('')+'</div>';
const note=s=>'<p class="call">'+s+'</p>';
const grid=L.layerGroup(),histCells=window.historia.celdas;
const palette=['','#f3d69a','#e47b38','#a62436'];
let heat=true;
const rings=[[920,'#9bd8ff',.10],[690,'#fff176',.18],[460,'#ff9f1c',.28],[245,'#ff3b30',.44],[95,'#b00020',.68]];
const center=c=>[(c.limites[1]+c.limites[3])/2,(c.limites[0]+c.limites[2])/2];
const privatePoints=window.localFloodPoints;
const recurrent=new Set(histCells.filter(c=>c.dias>1).flatMap(c=>c.zona.split(' / ')));
map.createPane('heat');map.getPane('heat').style.zIndex=435;
function historical(){
 const exact=heat&&!!privatePoints;
 const controls='<div class="viewButtons"><button id="heat" aria-pressed="'+heat+'">Mapa de calor</button><button id="squares" aria-pressed="'+!heat+'">Cuadrícula</button></div>';
 $('#picker').innerHTML=controls+'<label for="cell">Recurrencia por km²</label><select id="cell"><option value="-1">Todas las celdas con registros</option>'+histCells.map((c,i)=>'<option value="'+i+'">'+c.zona+' · '+c.id+' · '+c.dias+' fechas</option>').join('')+'</select>';
 $('#heat').onclick=()=>{heat=true;go('hist')};$('#squares').onclick=()=>{heat=false;go('hist')};
 shapes.forEach((f,i)=>f.setStyle({color:heat?'#263a33':'#41647f',weight:heat?2.4:1,fillColor:heat?(recurrent.has(D.zonas[i].nombre)?'#c86670':'#d8eadf'):'#41647f',fillOpacity:heat?.22:.015}));
 const boxes=[],dots=[],locations=exact?privatePoints:histCells.map((c,i)=>({ll:center(c),i,times:c.dias}));
 const bounds=L.latLngBounds(locations.map(l=>l.ll));
 const heatKey='<div class="heatKey">'+[['#b00020','Núcleo'],['#ff9f1c','Concentración'],['#fff176','Entorno'],['#111827',exact?'Registro':'Centro de celda'],['#c86670','Parroquia con repetición'],['#d8eadf','Sin repetición identificada']].map(([k,n])=>'<span><i style="background:'+k+'"></i>'+n+'</span>').join('')+'</div>';
 const squareKey='<p><b>Fechas distintas en la celda</b></p><div class="scale">'+[1,2,3].map(n=>'<span><i style="background:'+palette[n]+'"></i>'+n+(n===1?' fecha':' fechas')+'</span>').join('')+'</div>';
 function select(i,overview=false){
  $('#cell').value=i;
  boxes.forEach((b,j)=>b.setStyle({weight:i===j?4:1,color:i===j?'#082b47':'#884333'}));
  dots.forEach(([p,j])=>p.setRadius(i===j?6:3.8));
  const c=histCells[i];
  if(c)fit(heat?L.latLng(center(c)).toBounds(2200):boxes[i].getBounds());
  else if(heat&&!overview)fit(L.latLngBounds(histCells.filter(x=>x.dias===3).map(center)).pad(.68));
  else fit(bounds.pad(.10));
  $('#info').innerHTML='<div class="row"><h2>'+(c?c.zona:heat?'Concentración histórica':'34 fechas de inundación')+'</h2></div>'+ (heat?'<div class="zoomRow"><button id="urban">Zona urbana</button><button id="allpoints">Todos los sitios</button></div>':'')+stats(c?[[c.n,'Registros'],[c.dias,'Fechas distintas'],[c.anios,'Años distintos'],[c.id,'Celda UTM']]:[[43,'Registros del cantón'],[30,'Celdas con registros'],[9,'Celdas con repetición'],[3,'Celdas con tres fechas']])+(heat?heatKey:squareKey)+ '<p>Dos celdas de Lizarzaburu y una de Velasco tienen tres fechas de inundación cada una.</p>'+note(heat?(exact?'Vista local con posiciones de la matriz. ':'Cada punto representa el centro de una celda de 1 km². ' )+'Los anillos de hasta 920 m ilustran concentración histórica. No delimitan zonas inundadas.':'Elige una celda para ver sus registros. La falta de registros no implica ausencia de riesgo.');
  if(heat){$('#urban').onclick=()=>select(-1);$('#allpoints').onclick=()=>select(-1,true)}
 }
 if(heat){
  for(const [radius,fillColor,opacity] of rings)for(const l of locations){
   L.circle(l.ll,{radius,fillColor,stroke:false,fillOpacity:1-(1-opacity)**l.times,interactive:false,pane:'heat',className:'heatRing'}).addTo(grid)
  }
  for(const {ll,i} of locations){
   const c=histCells[i],tip=c.zona+' · '+c.dias+' fecha(s) en la celda '+c.id;
   const p=L.circleMarker(ll,{radius:3.8,weight:.8,color:'#fff',fillColor:'#111827',fillOpacity:.95,pane:'heat',interactive:false,className:'heatCore'}).addTo(grid);
   dots.push([p,i]);
   L.circleMarker(ll,{radius:11,stroke:false,fillOpacity:0,pane:'heat'}).bindTooltip(tip).on('click',()=>select(i)).addTo(grid)
  }
 }else histCells.forEach((c,i)=>{const [w,s,e,n]=c.limites;boxes.push(L.rectangle([[s,w],[n,e]],{fillColor:palette[c.dias],fillOpacity:.78}).bindTooltip(c.zona+' · '+c.dias+' fecha(s)').on('click',()=>select(i)).addTo(grid))});
 grid.addTo(map);$('#cell').onchange=e=>select(+e.target.value,+e.target.value===-1);select(-1);
}

function go(m,focus=false){
 continuo.exit();mode=m;window.fondoRio?.modo(m);document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m));
 const pts=m==='puntos',rank=m==='prioridad',s=sites[site],z=D.zonas[zone]||D.total;
 grid.clearLayers();toggle('alta',m==='zonas'||m==='lluvia');toggle('puntos',pts||rank);markers();
 if(m==='continuo'){continuo.enter();return}
 if(m==='hist'){shapes.forEach(f=>f.setStyle({weight:1,fillOpacity:.015}));historical();return}
 shapes.forEach((f,i)=>f.setStyle({fillColor:'#41647f',color:!pts&&!rank&&zone===i?'#143555':'#41647f',weight:!pts&&!rank&&zone===i?3:1,fillOpacity:!pts&&!rank&&zone===i?.08:.015}));
 if(pts&&focus)map.setView(coord(s),16,{animate:false});else if(pts||rank)fit(allBounds);else fit(zone<0?territorio.bounds:shapes[zone].getBounds());
 $('#picker').innerHTML=rank?'':('<label for="sel">'+(pts?'Cruce de referencia':'Área de análisis')+'</label><select id="sel">'+(pts?sites:[D.total,...D.zonas]).map((v,i)=>'<option value="'+(pts?i:i-1)+'">'+(pts?(i+1)+' · ':'')+v.nombre+'</option>').join('')+'</select>');
 if(!rank){$('#sel').value=pts?site:zone;$('#sel').onchange=e=>{if(pts)site=+e.target.value;else zone=+e.target.value;go(m,true)}}
 let h='';
 if(pts){
 h='<div class="row"><h2>'+s.parroquia+'</h2><button id="near">'+(focus?'Ver los 7 sitios':'Acercar al cruce')+'</button></div><p>Entorno de 250 m · Amenaza '+s.clase.toLowerCase()+' en el cruce.</p>'+stats([[fmt(s.alta),'Residentes en zona de amenaza'],[s.escuelas+' / '+s.salud,'Educación / salud en zona de amenaza'],[fmt(s.pluvial_km,2)+' km','Red pluvial registrada'],[fmt(s.combinada_km,2)+' km','Red combinada registrada']])+'<p>El cruce está '+(s.en_plan?'dentro':'fuera')+' de la zona de influencia del Plan ENOS.</p>'+note(s.vecinos?'Hay otro sitio intervenido a 173 m. Revise ambos como un solo entorno para evitar duplicar población.':'Este punto corresponde a un cruce citado por EP EMAPAR en 2024. La intervención no establece la frecuencia de las inundaciones.');
 }else if(rank){
 const sorted=sites.map((s,i)=>({...s,i})).sort((a,b)=>b.vecinos-a.vecinos||b.alta-a.alta);
 h='<h2>Prioridad de inspección</h2><p>Primero, los dos sitios próximos en Velasco. Sus círculos reúnen <b>2.585 residentes, 2 centros educativos y 2 de salud</b> sin duplicar registros.</p><small>Cruce · residentes en zona de amenaza</small>'+sorted.map(x=>'<button class="rank" data-site="'+x.i+'"><b>'+fmt(x.alta)+'</b>'+(x.i+1)+' · '+x.nombre+'</button>').join('')+'<small>Después se ordenan por exposición. Es una guía de revisión en campo.</small>';
 }else if(m==='zonas'){
 h='<h2>'+z.nombre+'</h2><p>'+fmt(z.alta_km2,2)+' km² de amenaza alta y muy alta sobre '+fmt(z.km2,2)+' km².</p>'+stats([[fmt(z.alta),'Residentes en amenaza alta o muy alta'],[fmt(z.ambas),'También en influencia ENOS'],[z.escuelas+' / '+z.salud,'Educación / salud en zona de amenaza'],[fmt(z.vial_km,2)+' km','Vías provinciales en zona de amenaza']])+'<p>De '+fmt(z.pob)+' residentes, el '+fmt(100*z.alta/z.pob,1)+' % se ubica en la zona de amenaza según el punto censal. La estimación ponderada por superficie es de '+fmt(z.ponderada)+' personas.</p>'+note('La exposición indica presencia en el mapa de amenaza. No es un recuento de damnificados.');
 }else{
 h='<h2>Lluvia uniforme en 24 horas</h2><p>Elige un acumulado hipotético en milímetros.</p><div class="rain">'+[10,20,30,50,100].map(v=>'<button data-mm="'+v+'" aria-pressed="'+(mm===v)+'">'+v+' mm</button>').join('')+'</div><div class="big">'+fmt(mm*1000*z.km2)+' m³</div><p>Volumen bruto sobre '+fmt(z.km2,3)+' km² de '+z.nombre+'.</p><p>De ese total, <b>'+fmt(mm*1000*z.alta_km2)+' m³</b> caerían sobre la zona de amenaza alta o muy alta.</p>'+note('El mapa de amenaza permanece fijo. No se han modelado infiltración, escorrentía ni capacidad de drenaje. No se estima altura del agua.');
 }
 $('#info').innerHTML=h;
 if(pts)$('#near').onclick=()=>go(m,!focus);
 document.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>{site=+b.dataset.site;go('puntos',true);$('#map').scrollIntoView({block:'center'})});
 document.querySelectorAll('[data-mm]').forEach(b=>b.onclick=()=>{mm=+b.dataset.mm;go('lluvia');$('[data-mm="'+mm+'"]').focus({preventScroll:true})})
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>go(b.dataset.mode));
$('#reset').onclick=()=>{if(mode==='hist'){go('hist');fit(territorio.bounds);return}zone=-1;go(mode==='lluvia'?mode:'zonas')};
const counts={};for(const r of D.reportes)counts[r.territorio]=(counts[r.territorio]||0)+r.cantidad;
if ($('#bars')) $('#bars').innerHTML=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<div><span>'+(k==='RIOBAMBA'?'Cabecera cantonal':k)+'</span><i style="width:'+v/6*100+'%"></i><b>'+v+'</b></div>').join('');
if ($('#events')) $('#events').innerHTML=D.reportes.map(r=>r.fecha+' · '+r.territorio).join('<br>');
