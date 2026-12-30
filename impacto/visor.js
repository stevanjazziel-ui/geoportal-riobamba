const $=s=>document.querySelector(s), fmt=x=>Number.isFinite(x)?x.toLocaleString('es-EC',{maximumFractionDigits:2}):'Sin dato'
const topics={
 sit:['Situación actual','past','Lluvia modelada en las últimas 24 h (mm)','rain','Lluvia prevista (mm)','soil','Humedad superficial (%)'],
 sat:['Monitoreo satelital','past',''],
 lluvia:['Lluvia','rain','Precipitación prevista (mm)','past','Últimas 24 h modeladas (mm)','peak','Máximo diario del periodo (mm)'],
 suelo:['Suelo','soil','Humedad volumétrica a 0–1 cm (%)','past','Lluvia previa en 24 h (mm)','rain','Lluvia prevista (mm)'],
 inund:['Inundaciones','flood','Amenaza alta y muy alta (km²)','inf','Población de referencia en la zona','rf','Vías provinciales en la zona (km)'],
 mm:['Deslizamientos','slide','Amenaza alta y muy alta (km²)','mov','Población de referencia en la zona','rm','Vías provinciales en la zona (km)'],
 pob:['Población','exp','Residentes en alguna zona de amenaza','pop','Población cartografiada','inf','Zona de inundación','mov','Zona de movimiento en masa'],
 serv:['Servicios','svc','Registros en zonas de amenaza','services','Total inventariado','schools','Educación en esas zonas','health','Salud en esas zonas'],
 acc:['Acceso','roads','Red provincial inventariada (km)','rf','En zona de inundación (km)','rm','En zona de movimiento en masa (km)'],
 asis:['Asistencia','groups','Menores de 12 y mayores de 64 en zonas de amenaza','kids','De 0 a 11 años','older','De 65 años en adelante','dm','Desplazados estimados']
}
const notes={sit:'Estimación meteorológica. No hay un registro de incidentes en tiempo real.',lluvia:'Seleccione un día para ver su acumulado y el acuerdo entre modelos.',suelo:'ECMWF · Esta medida no determina si el terreno está saturado.',inund:'La mancha azul muestra amenaza cartográfica, sin confirmar agua en superficie.',mm:'La mancha naranja indica amenaza cartográfica de movimientos en masa.',pob:'El total cuenta cada punto censal una sola vez. Las dos amenazas pueden coincidir.',serv:'Puntos del inventario municipal de salud y educación. No se ha verificado su funcionamiento.',acc:'Las líneas muestran la red provincial. No se conocen los cierres actuales.',asis:'Referencia censal para planificación. No hay datos para estimar evacuaciones o plazas disponibles.'}
const rows=territorio.features.map(f=>f.properties), town=$('#town')
const sum=(a,k)=>a.reduce((n,r)=>n+r[k],0),avg=(a,k)=>a.length&&a.every(r=>Number.isFinite(r[k]))?sum(a,k)/a.length:null
const hit=d=>Number.isInteger(d.n)&&d.n>=3&&d.n<=6&&Number.isInteger(d.votes)&&d.votes<=d.n&&d.votes*2>=d.n
function archived(){
 const age=Date.now()-Date.parse(pronostico.checked)
 return !Number.isFinite(age)||age< -300000||age>25*36e5||Date.now()>=Date.parse(pronostico.time[0]+'T07:00:00-05:00')+86400000
}
function signal(r,i){
 const d=r.days[i],c=window.control?.consensus
 if(archived())return 'Archivo'
 if(!hit(d))return 'Sin señal'
 const before=c?.checked===pronostico.checked?c.previous?.[pronostico.time[i]]?.[r.cc]:null
 return before===true?'Persistente':before===false?'Seguimiento':'Sin antecedente'
}
for(const r of rows){
 Object.assign(r,pronostico.zones[r.cc])
 r.groups=r.kids+r.older
}
const [key,id]=location.hash.slice(1).split('/')
let topic=Object.hasOwn(topics,key)?key:'sit',current=rows.find(r=>r.cc===id),day=-1,filter=false
const map=L.map('map',{preferCanvas:true,zoomSnap:.25,maxZoom:15})
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map)
const legend=L.control({position:'bottomleft'})
legend.onAdd=()=>{const d=L.DomUtil.create('div');d.id='legend';L.DomEvent.disableClickPropagation(d);return d}
legend.addTo(map)
const overlays={},shapes={},markers=L.layerGroup()
for(const k of ['inund','mm','acc'])overlays[k]=L.imageOverlay(k+'.png',territorio.bounds,{opacity:.95})
for(const [y,x,label,kind,exposed,cc] of territorio.sites){
 const el=document.createElement('div');el.textContent=label+' · '+kind+(exposed?' · Zona de amenaza':'')
 const m=L.circleMarker([y,x],{radius:5,color:exposed?'#9d1232':'white',weight:2,fillColor:kind==='Educación'?'#febc39':'#136fb2',fillOpacity:1}).bindPopup(el)
 m.zone=cc;markers.addLayer(m)
}
const palette=['#e5f3f4','#a3dcd7','#50bdb5','#128887','#08495c']
let cuts=[]
const rainScale=['#eff5f9','#a6dff9','#49acd9','#2464ba','#352483']
const rainPeriod=()=>day<0?'5 días · '+date(pronostico.time[0])+' – '+date(pronostico.time[4]):date(pronostico.time[day])+' · 24 h'
const rainValue=r=>Number.isFinite(r.rain)?fmt(r.rain)+' mm':'Sin dato'

const primary=()=>topics[topic][1]
function style(f){
 const r=f.properties,v=r[primary()],sel=r===current
 if(topic==='lluvia')return {weight:sel?3:1.3,color:sel?'#f87918':'#25486c',fillColor:Number.isFinite(v)?rainScale[cuts.filter(n=>v>n).length]:'#959ca5',fillOpacity:filter&&!r.flag ? .04:.82}
 return {weight:sel?3:1.1,color:sel?'#d62750':'#325375',fillColor:Number.isFinite(v)?palette[cuts.filter(n=>v>n).length]:'#ddd',fillOpacity:filter&&!r.flag ? .02 : overlays[topic]&&!filter ? .13 : .64}
}
const polygons=L.geoJSON(territorio,{style,onEachFeature(f,l){
 const r=f.properties
 shapes[r.cc]=l;l.on('click',()=>{if(!map.getContainer().classList.contains('rainMap')&&!map.getContainer().classList.contains('cloudFixed')&&(!filter||r.flag))select(r)})
 l.bindTooltip(()=>topic==='sat'?r.c:topic==='lluvia'?'<b>'+r.c+' · '+rainValue(r)+'</b><br>'+rainPeriod():'<b>'+r.c+'</b><br>'+topics[topic][2]+': '+fmt(r[primary()])+'<br>Lluvia prevista: '+fmt(r.rain)+' mm',{sticky:true})
}}).addTo(map)
const labels=L.layerGroup()
function place(){
 labels.clearLayers()
 if(topic==='lluvia'){
  const occupied=[],size=map.getSize()
  for(const r of [...rows].sort((a,b)=>Number(b===current)-Number(a===current)||b.rain-a.rain)){
   if(filter&&!r.flag||r!==current&&r.tipo!=='Rural'&&map.getZoom()<12)continue
   const pos=[r.lat,r.lon],pt=map.latLngToContainerPoint(pos)
   const distance=smallScreen.matches?63:77
   if(pt.x<0||pt.y<0||pt.x>size.x||pt.y>size.y||occupied.some(q=>Math.abs(q.x-pt.x)<distance&&Math.abs(q.y-pt.y)<(smallScreen.matches?32:39)))continue
   occupied.push(pt)
   L.tooltip({permanent:true,direction:'center',className:'maplabel rainValue',interactive:false}).setLatLng(pos).setContent(r.c+'<br><strong>'+rainValue(r)+'</strong>').addTo(labels)
  }
  return
 }
 if(topic==='sat'&&document.querySelector('#track:not([hidden])')&&map.getZoom()<11)return
 if(map.getContainer().classList.contains('cloudFixed')&&map.getZoom()<10.5){
   L.tooltip({permanent:true,direction:'center',className:'maplabel',interactive:false}).setLatLng([-1.650833,-78.685214]).setContent('Riobamba').addTo(labels)
   return
 }
 for(const r of rows)if((map.getZoom()>12||r.tipo==='Rural'||r===current)&&(!filter||r.flag))
 L.tooltip({permanent:true,direction:'center',className:'maplabel',interactive:false}).setLatLng([r.lat,r.lon]).setContent(r.c).addTo(labels)
}
labels.addTo(map);map.on('zoomend',place);map.on('moveend',()=>{if(topic==='lluvia')place()})
town.add(new Option('Todo el cantón',''))
for(const r of [...rows].sort((a,b)=>a.c.localeCompare(b.c,'es')))town.add(new Option(r.c,r.cc))
town.onchange=()=>select(rows.find(r=>r.cc===town.value))
function select(r){if(r&&!r.flag)filter=false;current=r;town.value=r?.cc||'';if(topic!=='sat')monitor(false);if(!map.getContainer().classList.contains('cloudFixed'))map.fitBounds(r?shapes[r.cc].getBounds():polygons.getBounds(),{padding:[20,20]});render()}
$('#home').onclick=()=>{topic='sit';day=-1;filter=false;select()}
for(const [k,[label]] of Object.entries(topics)){
 const b=document.createElement('button');b.textContent=label;b.dataset.key=k
 b.onclick=()=>{topic=k;render()};$('nav').append(b)
}
const date=s=>new Date(s+'T12:00:00').toLocaleDateString('es-EC',{day:'numeric',month:'short'})
const stamp=new Date(pronostico.checked)
$('#period').textContent='Riobamba · '+date(pronostico.time[0])+' – '+date(pronostico.time[4])+' · Consulta '+stamp.toLocaleString('es-EC',{timeZone:'America/Guayaquil',dateStyle:'short',timeStyle:'short'})
const monitor=crearMonitor()
const smallScreen=matchMedia('(max-width:650px)')
const legendParent=$('#legend').parentNode
function positionLegend(){
 const node=$('#legend')
 if(topic==='lluvia'&&smallScreen.matches){
  $('#map').after(node);node.classList.add('below')
 }else if(node.classList.contains('below')){
  legendParent.prepend(node);node.classList.remove('below')
 }
}
smallScreen.addEventListener('change',positionLegend)
const guia=crearGuiaLluvia()
function render(){
 guia.actualizar()
 positionLegend()
 monitor(topic==='sat')
 if(topic==='sat'){
   filter=false
   for(const b of document.querySelectorAll('nav button'))b.classList.toggle('active',b.dataset.key==='sat')
   for(const l of Object.values(overlays))l.remove()
   markers.remove();polygons.setStyle(f=>({fillOpacity:.01,color:f.properties===current?'#fb2752':'#0e455a',weight:f.properties===current?3:1.5}))
   if(monitor.rain)monitor.rain.highlight();
   place();location.replace('#sat/'+(current?.cc||'0601')+(document.querySelector('[data-sat=track][aria-pressed=true]')?'/track':document.querySelector('[data-sat=rain][aria-pressed=true]')?'/rain':document.querySelector('[data-sat=conv][aria-pressed=true]')?'/conv':''));return
 }
 for(const r of rows){
  const days=day<0?r.days:[r.days[day]]
  r.rain=days.every(d=>Number.isFinite(d.mm))?+sum(days,'mm').toFixed(1):null;r.peak=Math.max(...days.map(d=>d.mm))
  const states=(day<0?[0,1,2,3,4]:[day]).map(i=>signal(r,i))
  r.repeated=states.includes('Persistente')
  r.watch=states.includes('Seguimiento')||states.includes('Sin antecedente')
  r.flag=r.repeated||r.watch
 }
 const t=[...topics[topic]],k=primary(),all=rows.filter(r=>!filter||r.flag),chosen=current?[current]:all
 const days=pronostico.time.map((v,i)=>({mm:avg(chosen.map(r=>r.days[i]),'mm')}))
 if(topic==='lluvia')t[2]=(current?'Acumulado previsto':'Promedio de acumulados')+' (mm)'
 const get=field=>!chosen.length||field==='dm'?null:['rain','past','soil'].includes(field)?avg(chosen,field):field==='peak'?Math.max(...days.map(d=>d.mm)):sum(chosen,field)
 location.replace('#'+topic+'/'+(current?.cc||'0601'))
 for(const b of document.querySelectorAll('nav button'))b.classList.toggle('active',b.dataset.key===topic)
 $('#region').textContent=current?'Parroquia '+current.tipo:filter?'Filtro de lluvia · '+all.length+' de 16':'Chimborazo · 16 parroquias'
 $('#name').textContent=current?.c||'Riobamba'
 let h='<div class="hero"><b>'+t[0]+'</b><strong>'+fmt(get(k))+'</strong>'+t[2]+'</div>'
 for(let i=3;i<t.length;i+=2)h+='<div class="row stat">'+t[i+1]+'<b>'+fmt(get(t[i]))+'</b></div>'
 const scope=current?[current]:rows
 const repeated=scope.filter(r=>r.repeated),watch=scope.filter(r=>r.watch)
 const names=a=>a.length?a.map(r=>r.c).join(', '):'Ninguna'
 h+='<p>'+(topic==='lluvia'?rainPeriod()+'. 1 mm equivale a 1 litro de agua por m². El filtro muestra dónde al menos la mitad de los modelos prevé 20 mm o más en un día del periodo.':notes[topic])+'</p>'
 if(!archived()){
  h+='<div class="tracking"><b>Lluvia fuerte · '+(day<0?'5 días':date(pronostico.time[day]))+'</b>'
  h+='<p>Señal persistente · '+names(repeated)+'</p><p>En seguimiento · '+names(watch)+'</p>'
  if(watch.length)h+='<small>Señal nueva o sin antecedente comparable. Revise el día y los avisos oficiales.</small>'
  h+='</div>'
 }
 if(['inund','mm','pob','serv','acc','asis'].includes(topic))h+='<p class="muted">Cifras de cartografía base. Cambiar de día actualiza la lluvia y el filtro, no la extensión de la amenaza.</p>'
 $('#metrics').innerHTML=h
 const max=Math.max(1,...days.map(d=>d.mm))
 $('.days').replaceChildren()
 days.forEach((d,i)=>{
  const b=document.createElement('button');b.className='day'+(i===day?' active':'')
  const a=current?.days[i]
  b.innerHTML='<b>'+fmt(d.mm==null?null:+d.mm.toFixed(1))+'</b><div class="bar"><i style="height:'+d.mm/max*100+'%"></i></div>'+date(pronostico.time[i])+'<br><em>'+(a?a.votes+'/'+a.n:chosen.filter(r=>hit(r.days[i])).length+'/'+chosen.length)+'</em>'
  b.onclick=()=>{day=i===day?-1:i;render()};$('.days').append(b)
 })
 $('#stamp').textContent=(current?'Modelos con ≥20 mm / disponibles':'Media de puntos · Parroquias con señal / consultadas')+' · 07:00 a 07:00. '+(current&&day>=0?signal(current,day)+'. ':'')+'La señal persistente requiere dos horizontes consecutivos.'
 $('#warning').textContent=Date.now()-stamp>25*36e5?'Datos de hace más de 25 horas. Revise las fechas.':''
 const maxVal=Math.max(...rows.map(r=>r[k]))
 cuts=topic==='lluvia'?(day<0?[0,10,25,50]:[0,5,10,20]):[0,.25,.5,.75].map(n=>+(maxVal*n).toFixed(2))
 const layer=!filter&&overlays[topic]
 let desc=layer?'<b>'+({inund:'Amenaza de inundación',mm:'Movimientos en masa',acc:'Red provincial'})[topic]+'</b><div><i style="background:'+({inund:'#0e6fcf',mm:'#b04c14',acc:'#50208e'})[topic]+'"></i>'+(topic==='acc'?'Vías':'Alta y muy alta')+'</div>':'<b>'+t[2]+'</b>'+palette.map((c,i)=>'<div><i style="background:'+c+'"></i>'+(i?'Más de '+fmt(cuts[i-1]):'0')+(i&&i<4?' a '+fmt(cuts[i]):'')+'</div>').join('')
 if(topic==='serv')desc+='<div>🟡 Educación · 🔵 Salud<br>Borde rojo en zona de amenaza</div>'
 if(topic==='lluvia'){
  desc='<b>Lluvia acumulada prevista</b><div>'+rainPeriod()+'</div>'+rainScale.map((c,i)=>'<div><i style="background:'+c+'"></i>'+(i===0?'0':i===4?'Más de '+cuts[3]:'Más de '+cuts[i-1]+' a '+cuts[i])+' mm</div>').join('')
  if(rows.some(r=>!Number.isFinite(r.rain)))desc+='<div>Gris · Sin dato</div>'
 }
 $('#legend').innerHTML=desc+'<label><input type="checkbox" '+(filter?'checked':'')+(archived()?' disabled':'')+'> '+(topic==='lluvia'?'Solo parroquias con señal de lluvia fuerte':'Ambas señales de lluvia')+'</label>'
 $('#legend input').onchange=e=>{filter=e.target.checked;select()}
 for(const l of Object.values(overlays))l.remove()
 markers.remove();polygons.setStyle(style)
 if(layer&&!filter)layer.addTo(map)
 if(layer&&filter)$('#legend b').textContent='Filtro por parroquia · Sin detalle'
 if(current)shapes[current.cc].bringToFront()
 if(topic==='serv'){
  markers.eachLayer(m=>{if(!all.some(r=>r.cc===m.zone))m.setStyle({opacity:0,fillOpacity:0});else m.setStyle({opacity:1,fillOpacity:1})})
  markers.addTo(map)
 }
 place();queueMicrotask(quality)
}
$('#reset').onclick=()=>{day=-1;render()}
$('#source').onclick=()=>$('dialog').showModal()
$('#csv').onclick=()=>{
 const keys='c tipo lat lon area pop exp inf mov kids older services svc health schools roads rf rm flood slide past soil'.split(' ')
 const lines=[['consulta','inicio_07h','parroquia','tipo','lat','lon','km2','poblacion','union_amenazas','pob_inund','pob_masa','0_11_union','65_mas_union','servicios','serv_union','salud_union','educ_union','km_via','km_inund','km_masa','km2_inund','km2_masa','mm_previas_24h','humedad_pct','mm_media','modelos_con_20mm','modelos_validos',...pronostico.models]]
 lines[0].push('senal_de_lluvia')
 for(const r of rows)r.days.forEach((d,i)=>lines.push([pronostico.checked,pronostico.time[i],...keys.map(k=>r[k]),d.mm,d.votes,d.n,...d.values,signal(r,i)]))
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',lines.map(l=>l.join(';')).join('\r\n')],{type:'text/csv'}));a.download='Riobamba-'+pronostico.time[0]+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
select(current)
$('nav .active').scrollIntoView({block:'nearest',inline:'center'})
async function check(){
 if(document.hidden)return
 if(location.protocol==='file:'){
  const script=document.createElement('script');script.src='pronostico.js?v='+Date.now()
  script.onload=()=>{if(new Date(window.pronostico.checked)>stamp)location.reload();script.remove()};document.body.append(script);return
 }
 try{
 const response=await fetch('pronostico.js',{cache:'no-store'})
 if(response.ok&&new Date(JSON.parse((await response.text()).trim().split('=')[1].slice(0,-1)).checked)>stamp)location.reload()
 }catch{}
}
setInterval(check,900000);document.addEventListener('visibilitychange',check)

const audit=$('#audit')
const qc=window.control
const stampEC=x=>new Date(x).toLocaleString('es-EC',{timeZone:'America/Guayaquil',dateStyle:'short',timeStyle:'short'})
function quality(){


 const bad=archived()
 $('#period').classList.toggle('warn',bad)
 $('#warning').textContent=bad?'Pronóstico archivado. No usar como información actual.':''
 if(bad)$('#period').textContent='ARCHIVO · Consulta '+stampEC(stamp)+' · Revise las fechas'
 const info=$('#quality')
 info.replaceChildren()
 const days=day===-1?[0,1,2,3,4]:[day]
 const selected=current?[current]:rows
 const count=selected.flatMap(r=>days.map(i=>r.days[i].n))
 const n=Math.min(...count),m=Math.max(...count)
 const detail=document.createElement('p')
 detail.className='muted'
 detail.textContent=(n===m?n:n+'–'+m)+' de 6 modelos completos por punto y día. '
 if(current&&day>=0){
   const v=current.days[day].values.filter(Number.isFinite)
   detail.textContent+='Rango de los modelos: '+fmt(Math.min(...v))+' a '+fmt(Math.max(...v))+' mm. '
 }
 detail.textContent+='Precisión ante lluvia fuerte aún sin verificar.'
 info.append(detail)
}
function showGoal(q,station){
 const box=document.createElement('section')
 box.id='goal'
 const scores=station.scores
 const pct=v=>v==null?'Sin casos':fmt(Math.floor(v*1000)/10)+' %'
 const cell=(m,k)=>m.total?pct(m.rate)+' ('+k+'/'+m.total+')':'Sin casos'
 box.innerHTML='<h3>Meta del 90 % · Lluvia de 20 mm o más en 24 h</h3><p>En Riobamba Politécnica buscamos detectar al menos 9 de cada 10 días de lluvia fuerte y confirmar al menos 9 de cada 10 avisos. Los días secos sin aviso no aumentan estos porcentajes.</p>'
 const table=document.createElement('table')
 table.innerHTML='<tr><th>Horizonte</th><th>Pares</th><th>Días fuertes detectados</th><th>Avisos confirmados</th></tr>'
 scores.forEach((score,i)=>{
   const tr=table.insertRow(),g=score.goal
   for(const x of ['Día '+(i+1),score.n,g?cell(g.detection,g.hits):'Pendiente',g?cell(g.precision,g.hits):'Pendiente'])tr.insertCell().textContent=x
 })
 box.append(table)
 const g=scores[0].goal
 const verdict=document.createElement('p')
 verdict.className='warn'
 let message='Aún faltan días de lluvia fuerte o avisos verificables.'
 if(g&&g.detection.total&&g.precision.total){
   const low=Math.min(g.detection.lower,g.precision.lower)
   message=Math.min(g.detection.rate,g.precision.rate)<.9?'La muestra está por debajo de la meta.':low<.9?'Los porcentajes alcanzan la meta, pero la incertidumbre sigue siendo alta.':'Se supera el criterio estadístico orientativo. Pendiente de revisión independiente.'
   message+=' Límites inferiores de detección y confirmación: '+pct(g.detection.lower)+' y '+pct(g.precision.lower)+'.'
 }
 if(station.status!=='completa')message+=' Revisar la serie de la estación antes de interpretar los resultados.'
 verdict.textContent='Día 1 · '+message
 box.append(verdict)
 const trials=scores[0].trials
 const challenge=document.createElement('details')
 challenge.innerHTML='<summary>Comparar cuatro criterios · Día 1</summary><p>Se usan los mismos días con medición completa y pronóstico anterior disponible. Esta comparación se actualiza en cada consulta y conserva la regla operativa.</p>'
 if(trials?.base?.n){
   const comparison=document.createElement('table')
   comparison.innerHTML='<tr><th>Criterio</th><th>Días</th><th>Detección</th><th>Confirmación</th><th>Omitidos</th><th>Falsos avisos</th></tr>'
   const ratio=(h,n)=>n?pct(h/n):'Sin casos'
   for(const [key,label] of Object.entries({base:'Mitad o más',persistente:'Persistente',tercio:'Un tercio o más',promedio:'Media ≥20 mm'})){
     const row=comparison.insertRow(),s=trials[key]
     for(const x of [label,s.n,ratio(s.hit,s.hit+s.miss),ratio(s.hit,s.hit+s.false),s.miss,s.false])row.insertCell().textContent=x
   }
   challenge.append(comparison)
 }else challenge.innerHTML+='<p>Aún no hay días comparables para los cuatro criterios.</p>'
 box.append(challenge)
 const details=document.createElement('details')
 details.innerHTML='<summary>Cómo se evalúa la meta</summary><p>La evaluación principal corresponde al primer día del pronóstico. Los demás horizontes se muestran por separado. Cada par requiere un pronóstico previo y 24 horas observadas. No se mezclan los ensayos históricos con la evaluación en curso.</p><p>Los límites inferiores binomiales exactos usan 2,5 % por indicador para una revisión conjunta del 95 % en un corte fijo con casos independientes. Las tormentas pueden agrupar varios días y el panel se revisa repetidamente. Por ello estos límites son orientativos y no certifican el desempeño del cantón ni de los impactos.</p>'
 const a=scores[0].comparison
 if(a){
   const p=document.createElement('p')
   p.textContent='En '+a.n+' pares del primer día, el error absoluto medio fue de '+fmt(a.mean)+' mm con la media y de '+fmt(a.median)+' mm con la mediana. La segunda se evalúa sin modificar el pronóstico.'
   details.append(p)
 }
 const comparison=scores[0].persistence
 const text=document.createElement('p')
 text.textContent='El indicador anterior conserva la regla original, incluida la señal en seguimiento. '
 if(comparison?.n){
   const {base,repeat,n}=comparison
   text.textContent+='Día 1 · En '+n+' pares comparables, avisos falsos con la regla original y la persistente: '+(base.precision.total-base.hits)+' y '+(repeat.precision.total-repeat.hits)+'. Días fuertes detectados: '+base.hits+' y '+repeat.hits+' de '+base.detection.total+'.'
 }else text.textContent+='Aún no hay pares para medir la persistencia local del primer día.'
 box.append(text,details)
 q.append(box)
}
function showAudit(){
 const q=$('#results')
 q.replaceChildren()
 if(qc){
  showGoal(q,qc.stations.M1036)
  const note=document.createElement('p')
  note.textContent='Consulta del '+stampEC(qc.updated)+' · Acumulado desde las 07:00 del '+qc.last+' hasta las 07:00 del día siguiente. Hora de Ecuador.'
  q.append(note)
  const table=document.createElement('table')
  table.innerHTML='<tr><th>Estación</th><th>Días completos</th><th>Serie</th><th>mm</th></tr>'
  for(const [code,v] of Object.entries(qc.stations)){
   const tr=table.insertRow()
   for(const x of [v.name+' · '+code,v.complete+'/13',v.status,fmt(v.last)])tr.insertCell().textContent=x
  }
  q.append(table)
  const p=document.createElement('p')
  p.textContent='Se exigen 24 horas distintas y válidas por día. Una serie de ceros requiere revisión. Los datos automáticos pueden cambiar tras el control de la entidad.'
  q.append(p)
  const title=document.createElement('h3');title.textContent='Pronósticos registrados frente a M1036';q.append(title)
  const scores=qc.stations.M1036.scores
  if(!scores.some(s=>s.n)){
    const empty=document.createElement('p')
    empty.textContent='Todavía no hay periodos completos con un pronóstico guardado antes del inicio y una medición posterior.'
    q.append(empty)
  }else{
    const t=document.createElement('table')
    t.innerHTML='<tr><th>Día previsto</th><th>Pares</th><th>Error medio absoluto (mm)</th><th>Sesgo (mm)</th><th>≥20 mm detectados / medidos</th><th>Falsos avisos</th></tr>'
    scores.forEach((s,i)=>{
     if(!s.n)return
     const row=t.insertRow(),e=s.event20
     for(const x of [i+1,s.n,fmt(s.mae),fmt(s.bias),e.hit+e.miss?e.hit+'/'+(e.hit+e.miss):'Sin casos',e.false])row.insertCell().textContent=x
    })
    q.append(t)
  }
 }else q.textContent='Sin registro de estaciones disponible.'
 audit.showModal()
}
$('#proof').onclick=showAudit
quality()
let lastArchived=archived()
setInterval(()=>{if(archived()!==lastArchived){lastArchived=archived();filter=false;render()}else quality()},60000)
