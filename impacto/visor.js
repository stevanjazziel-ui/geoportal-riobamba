const $=s=>document.querySelector(s), fmt=x=>Number.isFinite(x)?x.toLocaleString('es-EC'):'Sin dato'
const topics={
 sit:['Situación actual','ev','Eventos ubicados','ab','Personas alojadas'],
 lluvia:['Lluvia','lluvia_5d_mm','Lluvia en cinco días (mm)','dias_lluvia','Días de lluvia fuerte'],
 suelo:['Suelo','api','Índice medio de saturación (1 a 4)','dias_lluvia','Días de lluvia fuerte'],
 inund:['Inundaciones','km2_inund_alta','Prioridad alta (km²)','km2_inund_media','Prioridad media (km²)','exp_inund','Personas expuestas'],
 mm:['Deslizamientos','km2_mm_alta','Prioridad alta (km²)','km2_mm_media','Prioridad media (km²)','exp_mm','Personas expuestas'],
 pob:['Población','expuestas','Personas expuestas','hogares','Hogares','ninos_0_14','Niños de 0 a 14 años','mayores_65','Personas de 65 años o más'],
 serv:['Servicios','total','Servicios en zona expuesta','hosp_z','Hospitales','salud_z','Centros y puestos de salud','educ_z','Unidades educativas','puentes_z','Puentes','subest_z','Subestaciones','agua_z','Agua y saneamiento'],
 acc:['Acceso','pob_ais','Personas que podrían quedar aisladas','com_ais','Comunidades en posible aislamiento','via_km_z','Vías en zona expuesta (km)'],
 asis:['Asistencia','dm','Personas que podrían salir de su hogar','fk','Familias que necesitarían kits','af','Personas que necesitarían alojamiento','ut','Sitios utilizables según el escenario','pz','Plazas estimadas']
}
const map=L.map('map',{preferCanvas:true,zoomSnap:.25}), layers=L.layerGroup()
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map)
const safe=x=>{const a=document.createElement('span');a.textContent=x;return a.innerHTML}
const legend=L.control({position:'bottomleft'})
legend.onAdd=()=>{const d=L.DomUtil.create('div');d.id='legend';L.DomEvent.disableClickPropagation(d);return d}
legend.addTo(map)
const rows=scenario.geo.features.map(f=>f.properties).sort((a,b)=>a.c.localeCompare(b.c,'es'))
for(const r of rows)r.total=['hosp','salud','educ','puentes','subest','agua'].reduce((n,k)=>n+r[k+'_z'],0)
const [key,id]=location.hash.slice(1).split('/')
let topic=Object.hasOwn(topics,key)?key:'asis', current=rows.find(r=>r.cc===id)||rows.find(r=>r.cc==='0601'),show=true
const shapes={}, colors=['#e7eff3','#9adbd4','#47b8ad','#0d8789','#064e61']
function scale(){return ({api:[1,2,3,3.5],lluvia_5d_mm:[0,20,50,100],expuestas:[0,1000,5000,15000],dm:[0,250,1000,2500],pob_ais:[0,100,500,1000]})[topics[topic][1]]||[0,1,5,20]}
function value(r){return topic==='asis'&&r.p==='Esmeraldas'?null:r[topics[topic][1]]}
function style(f){const r=f.properties,v=value(r),sel=r===current;return {color:sel?'#d52849':'#41677e',weight:sel?3:1,fillOpacity:sel?.38:.65,fillColor:Number.isFinite(v)?colors[scale().filter(x=>v>x).length]:'#aaa'}}
const polygons=L.geoJSON(scenario.geo,{style,onEachFeature(f,l){
 const r=f.properties;shapes[r.cc]=l
 l.bindTooltip(()=>'<b>'+safe(r.c)+'</b><br>'+topics[topic][2]+': '+fmt(value(r)),{sticky:true})
 l.on('click',()=>select(r))
}}).addTo(map)
for(const [x,y,label,type] of scenario.sites)L.circleMarker([y,x],{radius:5,color:'white',weight:1.5,fillColor:'#132f53',fillOpacity:1}).bindPopup('<b>'+safe(label)+'</b><br>'+(type?'Campamento':'Alojamiento')+' · LANDA / SNGR<br>Confirme disponibilidad con el GAD.').addTo(layers)
function toggle(){if(show&&topic==='asis')layers.addTo(map);else layers.remove()}
const province=$('#province'),town=$('#town')
province.add(new Option('Todo Ecuador',''))
for(const p of [...new Set(rows.map(r=>r.p))].sort())province.add(new Option(p,p))
function options(){const items=rows.filter(r=>!province.value||r.p===province.value);$('#options').replaceChildren(...items.map(r=>new Option(r.p,r.c)));return items}
province.onchange=()=>{const p=province.value,items=options();select(items.find(r=>r.cc==='0601')||items[0],false);province.value=p;options();map.fitBounds(L.featureGroup(items.map(r=>shapes[r.cc])).getBounds())}
town.onfocus=()=>town.select()
const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
town.onchange=()=>{const r=[...options(),...rows].find(r=>norm(r.c)===norm(town.value));if(r)select(r);else town.value=current.c}
$('#home').onclick=()=>select(rows.find(r=>r.cc==='0601'))
for(const [k,[label]] of Object.entries(topics)){const b=document.createElement('button');b.textContent=label;b.dataset.key=k;b.onclick=()=>{topic=k;render()};$('nav').append(b)}
function select(r,zoom=true){current=r;province.value=r.p;options();town.value=r.c;if(zoom)map.fitBounds(shapes[r.cc].getBounds(),{padding:[22,22]});render()}
function render(){
 const r=current,t=topics[topic],s=scale()
 location.replace('#'+topic+'/'+r.cc)
 $('#source').href='https://dejuradop.github.io/Escenarios-de-Impacto-Basado-en-Pronosticos/landa/'+location.hash
 for(const b of document.querySelectorAll('nav button'))b.classList.toggle('active',b.dataset.key===topic)
 $('#region').textContent=r.p+' · '+r.cc
 $('#name').textContent=r.c
 let h='<div class="hero"><b>'+t[0]+'</b><strong>'+fmt(value(r))+'</strong>'+t[2]+'</div>'
 for(let i=3;i<t.length;i+=2)h+='<div class="row stat">'+t[i+1]+'<b>'+fmt(r[t[i]])+'</b></div>'
 h+='<p class="muted">'+(topic==='asis'?'Confirme la disponibilidad con el GAD. En Esmeraldas consulte el cálculo especial de LANDA.':topic==='sit'?'Solo eventos ubicados en la fuente. Un cero no descarta incidentes.':topic==='acc'?'El aislamiento se modela. Consulte cierres oficiales.':'Resumen cantonal del escenario LANDA. Consulte las capas detalladas en el visor completo.')+'</p>'
 $('#metrics').innerHTML=h
 $('#legend').innerHTML='<b>'+t[2]+'</b>'+colors.map((c,i)=>'<div><i style="background:'+c+'"></i>'+(i?'Más de '+fmt(s[i-1]):'Hasta '+fmt(s[0]))+(i&&i<4?' a '+fmt(s[i]):'')+'</div>').join('')+(topic==='asis'?'<label><input type="checkbox" '+(show?'checked':'')+'> ● Alojamientos y campamentos</label>':'')
 if($('#legend input'))$('#legend input').onchange=e=>{show=e.target.checked;toggle()}
 polygons.setStyle(style);shapes[r.cc].bringToFront();toggle()
}
$('#period').textContent='LANDA · '+scenario.period
select(current)
$('nav .active').scrollIntoView({block:'nearest',inline:'center'})
$('#csv').onclick=()=>{
 const keys=Object.keys(current).filter(k=>!Array.isArray(current[k]))
 const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"'
 const csv=[['periodo',...keys],...rows.filter(r=>!province.value||province.value===r.p).map(r=>[scenario.period,...keys.map(k=>r[k])])].map(a=>a.map(quote).join(';')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));a.download='LANDA-'+(province.value||'Ecuador')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const date=x=>new Date(x).toLocaleString('es-EC',{timeZone:'America/Guayaquil',dateStyle:'short',timeStyle:'short'})
function weather(d){
 const max=Math.max(1,...d.precipitation_sum)
 $('.days').innerHTML=d.time.map((day,i)=>{const v=d.precipitation_sum[i];return '<div class="day"><b>'+fmt(v)+'</b><div class="bar"><i style="height:'+v/max*100+'%"></i></div>'+new Date(day+'T12:00').toLocaleDateString('es-EC',{weekday:'short',day:'numeric'})+'</div>'}).join('')
 $('#stamp').textContent='Open-Meteo · Punto urbano · '+date(d.checked)+' · Independiente del escenario LANDA, consultado el '+date(scenario.checked)
 $('#warning').textContent=[scenario,d].some(x=>Date.now()-Date.parse(x.checked)>86400000)?'Hay consultas de hace más de 24 h. Revise las fechas.':''
}
weather(forecast)
fetch('https://api.open-meteo.com/v1/forecast?latitude=-1.67&longitude=-78.65&daily=precipitation_sum&timezone=America%2FGuayaquil&forecast_days=5',{cache:'no-store'}).then(r=>r.json()).then(d=>weather({...d.daily,checked:new Date().toISOString()})).catch(()=>$('#warning').append(' Pronóstico guardado. Sin conexión a Open-Meteo.'))
async function checkUpdate(){
 if(document.hidden||document.body.classList.contains('full'))return
 try{
  const response=await fetch('scenario.js',{cache:'no-store'})
  if(!response.ok)return
  const updated=JSON.parse((await response.text()).trim().slice('window.scenario='.length,-1))
  if(updated.checked>scenario.checked)location.reload()
 }catch{}
}
setInterval(checkUpdate,15*60*1000)
document.addEventListener('visibilitychange',checkUpdate)
$('#source').onclick=e=>{
 e.preventDefault()
 $('#detail').src=$('#source').href
 document.body.classList.add('full')
 window.scrollTo(0,0)
}
$('#back').onclick=()=>{document.body.classList.remove('full');map.invalidateSize()}
