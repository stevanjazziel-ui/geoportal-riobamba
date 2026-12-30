'use strict'
function crearGuiaLluvia(){
 const root=document.createElement('section')
 root.id='guiaLluvia'
 root.innerHTML=`
 <div class="switchRain"><button id="viewData">Pronóstico</button><button id="viewMap">Mapa</button></div>
 <article>
 <div id="forecastMap" aria-label="Mapa de lluvia por parroquia"></div>
 <button id="resetGuide">Ver cantón</button>
 <div class="mapCaption"><strong id="mapTitle"></strong><span id="mapKey"></span></div>
 </article>
 <section>
 <div class="placeLine"><label for="par">Parroquia</label><select id="par"></select></div>
 <div id="forecastSummary"></div>
 <h2>Compara los cinco días</h2><div id="forecastDays"></div>
 <div id="hourlyRain">
 <div class="partHeading"><h2>Probabilidad de lluvia</h2><button id="allHours">Todo el día</button></div>
 <div id="parts"></div>
 <p id="partPeak"></p><p id="agreement" aria-live="polite"></p></div>
 <p id="rainDesc"></p>
 <div class="rainLinks"><button id="explainRain">¿Cómo se calcula?</button><button id="detailRain">Mapa detallado ↗</button></div>
 </section>
 <dialog id="rainInfo"><form method="dialog"><button>Cerrar</button></form>
 <h2>Cómo leer el pronóstico</h2>
 <p>El porcentaje estima la posibilidad de que caigan al menos 0,1 mm de lluvia en seis horas. Se cuenta cuántos de los 51 escenarios del ECMWF IFS alcanzan esa cantidad en el punto de referencia. El cálculo experimental no está calibrado con estaciones locales. Incluso 0 % y 100 % tienen incertidumbre.</p>
 <p>La cuadrícula mide unos 25 km. Varias parroquias pueden compartir la misma estimación. Al ver todo el cantón se muestra el rango entre parroquias, no una probabilidad cantonal.</p>
 <p>Los milímetros y las gotas representan la cantidad de precipitación prevista por un conjunto distinto de modelos. Un milímetro equivale a un litro por metro cuadrado. El acuerdo cuenta modelos que prevén al menos 0,1 mm de precipitación.</p>
 <p>Dos, tres y cuatro gotas indican al menos 5, 10 y 15 mm diarios o 1,25, 2,5 y 3,75 mm en seis horas. Una gota indica cantidades menores y sin gotas se estiman 0 mm. Sin dato significa información incompleta.</p>
 <p>Hora continental. El pronóstico sencillo usa días de medianoche a medianoche y el mapa detallado usa periodos de 07:00 a 07:00.</p>
 <a href="https://open-meteo.com/en/docs/ensemble-api" target="_blank" rel="noopener">Fuente · ECMWF vía Open-Meteo ↗</a></dialog>`
 $('nav').after(root)
 const back=document.createElement('button')
 back.id='simpleRain';back.textContent='← Volver al pronóstico sencillo'
 root.after(back)
 let detailed=false,selected=null,previous,shown
 let forecastMap,borders,labels
 function percent(r,j){
  const n=r.civil?.[selected]?.periods?.[j]?.rainMembers
  return Number.isInteger(n)&&n>=0&&n<=51?Math.round(n*100/51):null
 }
 function chance(j){
  const values=(current?[current]:rows).map(r=>percent(r,j))
  if(values.includes(null))return 'Sin dato'
  const lo=Math.min(...values),hi=Math.max(...values)
  return (lo===hi?lo:lo+'–'+hi)+' %'
 }
 function mobileMap(on){
  root.classList.toggle('seeMap',on)
  $('#viewMap').setAttribute('aria-pressed',on)
  $('#viewData').setAttribute('aria-pressed',!on)
  if(on)requestAnimationFrame(refreshMap)
 }
 mobileMap(false)
 $('#viewMap').onclick=()=>mobileMap(true)
 $('#viewData').onclick=()=>mobileMap(false)
 $('#explainRain').onclick=()=>$('#rainInfo').showModal()
 $('#resetGuide').onclick=()=>frameMap()
 function frameMap(){
  if(!forecastMap)return
  forecastMap.invalidateSize()
  forecastMap.fitBounds(borders.getBounds(),{paddingTopLeft:[22,35],paddingBottomRight:[22,82],animate:false})
 }
 function markerText(r){
  const mm=amountFor(r),prob=percent(r,slot)
  const amount=Number.isFinite(mm)?num(mm)+' mm':'Sin dato'
  return slot<0?amount:prob==null?'Sin dato':prob+' %'
 }
 function drawLabels(){
  labels.clearLayers()
  const size=forecastMap.getSize(),occupied=[]
  for(const r of [...rows].sort((a,b)=>Number(b===current)-Number(a===current))){
   const center=[r.lat,r.lon],pt=forecastMap.latLngToContainerPoint(center)
   if(pt.x<0||pt.y<0||pt.x>size.x||pt.y>size.y)continue
   if(r!==current&&r.tipo!=='Rural'&&forecastMap.getZoom()<12)continue
   const w=Math.max(68,r.c.length*7+16),h=60
   const bounds=([x,y])=>[pt.x+x-w/2,pt.y+y-h/2,pt.x+x+w/2,pt.y+y+h/2]
   const offset=[[0,0],[0,-42],[0,42],[52,0],[-52,0],[46,44],[-46,-44],[46,-44],[-46,44]].find(o=>{
    const [l,t,right,b]=bounds(o)
    return l>1&&t>1&&right<size.x-1&&b<size.y-1&&!(l<270&&b>size.y-80)&&!(right>size.x-110&&t<56)&&!occupied.some(a=>l<a[2]+3&&right>a[0]-3&&t<a[3]+3&&b>a[1]-3)
   })
   if(!offset)continue
   occupied.push(bounds(offset))
   const pos=forecastMap.containerPointToLatLng(pt.add(offset))
   if(offset.some(Boolean))L.polyline([center,pos],{color:'#15536d',weight:1.5,dashArray:'3 3',interactive:false}).addTo(labels)
   const text=markerText(r)
   L.marker(pos,{title:r.c+' · '+text,icon:L.divIcon({className:'rainPin'+(r===current?' selectedPin':''),iconSize:[w,h],html:icon(amountFor(r),slot>=0)+'<span>'+r.c+'<b>'+text+'</b></span>'})}).on('click',()=>pick(r)).addTo(labels)
  }
 }
 function pick(r){
  choose(r.cc,true)
  if(matchMedia('(max-width:840px)').matches)mobileMap(false)
 }
 function refreshMap(){
  if(!shown||!$('#forecastMap').clientWidth)return
  if(!forecastMap){
   forecastMap=L.map('forecastMap',{scrollWheelZoom:true,zoomSnap:.25,minZoom:7,maxZoom:17,maxBounds:[[-3,-80],[0,-77]],maxBoundsViscosity:.8})
   L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(forecastMap)
   borders=L.geoJSON(territorio,{onEachFeature(f,l){
    const r=f.properties
    l.on('click',()=>pick(r))
    l.bindTooltip(()=>r.c+' · '+markerText(r),{sticky:true})
   }}).addTo(forecastMap)
   labels=L.layerGroup().addTo(forecastMap)
   forecastMap.on('moveend zoomend',drawLabels)
   frameMap()
   new ResizeObserver(()=>{if(shown&&$('#forecastMap').clientWidth)forecastMap.invalidateSize()}).observe($('#forecastMap'))
  }
  forecastMap.invalidateSize()
  borders.setStyle(f=>({color:f.properties===current?'#04385a':'#267293',weight:f.properties===current?3:1.25,fillColor:f.properties===current?'#008278':'#7cc8ed',fillOpacity:f.properties===current ? .55:.26}))
  drawLabels()
 }
 const localDate=i=>new Date(pronostico.time[i]+'T12:00:00')
 const long=i=>localDate(i).toLocaleDateString('es-EC',{weekday:'long',day:'numeric',month:'long'}).replace(',','')
 const num=v=>v.toLocaleString('es-EC',{minimumFractionDigits:1,maximumFractionDigits:2})
 const parts=['Madrugada','Mañana','Tarde','Noche']
 const times=['00:00–06:00','06:00–12:00','12:00–18:00','18:00–24:00']
 const civil=rows.some(r=>Array.isArray(r.civil))
 let slot=-1
 const valid=a=>a&&a.n>=3&&a.n<=6&&a.periods?.length===4&&a.periods.every(p=>Number.isFinite(p.mm)&&p.mm>=0&&Number.isInteger(p.wet)&&p.wet>=0&&p.wet<=a.n)
 function amounts(i,r){
  const series=(r?[r]:rows).map(row=>row.civil?.[i])
  if(!series.every(valid))return null
  return parts.map((_,j)=>Math.round(100*avg(series.map(a=>a.periods[j]),'mm'))/100)
 }
 function totalDay(i){
  if(!civil)return current?current.days[i].mm:avg(rows.map(r=>r.days[i]),'mm')
  const values=amounts(i,current)
  return values?Math.round(values.reduce((a,b)=>a+b,0)*100)/100:null
 }
 function amountFor(r){
  if(!civil)return r.days[selected].mm
  const q=amounts(selected,r)
  return q?(slot<0?Math.round(q.reduce((a,b)=>a+b,0)*100)/100:q[slot]):null
 }
 function periods(){
  const q=amounts(selected,current)
  $('#hourlyRain').hidden=!q
  $('#rainDesc').textContent=q?'ECMWF · Estimación experimental por zona de unos 25 km.':'Sin datos horarios completos para esta fecha.'
  if(!q){slot=-1;return}
  const top=Math.max(...q),best=parts.filter((_,j)=>q[j]===top)
  $('#partPeak').textContent=top===0?'Sin lluvia prevista en las cuatro franjas.':best.length===4?'Se estima la misma cantidad en las cuatro franjas.':'Se espera más lluvia en la '+best.join(' y la ').toLowerCase()+'.'
  $('#parts').innerHTML=q.map((v,j)=>'<button data-part="'+j+'" aria-pressed="'+(j===slot)+'"><b>'+parts[j]+'</b><small>'+times[j]+'</small>'+icon(v,true)+'<strong class="chance">'+chance(j)+'</strong><b>'+num(v)+' mm</b></button>').join('')
  $('#allHours').setAttribute('aria-pressed',slot===-1)
  if(slot<0){
   $('#agreement').textContent=current?'Toca un horario para ver la probabilidad en el mapa.':'Los porcentajes muestran el rango entre parroquias.'
  }else if(current){
   const a=current.civil[selected],n=a.periods[slot].wet
   $('#agreement').textContent=parts[slot]+' · '+n+' de '+a.n+' modelos prevén al menos 0,1 mm en este punto. La hora exacta puede variar.'
  }else{
   $('#agreement').textContent='Rango entre parroquias. Elige una para ver su porcentaje.'
  }
 }
 $('#parts').onclick=e=>{
  const b=e.target.closest('button')
  if(b){slot=+b.dataset.part;show(selected);$('#parts [aria-pressed=true]').focus({preventScroll:true})}
 }
 $('#allHours').onclick=()=>{slot=-1;show(selected)}
 const par=$('#par')
 par.add(new Option('Todo el cantón',''))
 for(const r of [...rows].sort((a,b)=>a.c.localeCompare(b.c,'es')))par.add(new Option(r.c,r.cc))
 function icon(v,part=false){
  if(!Number.isFinite(v))return '<svg viewBox="0 0 80 70"><text x="40" y="50" text-anchor="middle" fill="#8298ac" font-size="38">?</text></svg>'
  const unit=part?1.25:5
  const count=v===0?0:v<unit?1:v<2*unit?2:v<3*unit?3:4
 return '<svg viewBox="0 0 80 70"><path d="M19 43a14 14 0 0 1 0-28A21 21 0 0 1 58 19a12 12 0 1 1 3 24Z" fill="#f9fcff" stroke="#345878" stroke-width="3"/>'+Array.from({length:count},(_,i)=>'<path transform="translate('+(40+14*(i-(count-1)/2))+' 49)" d="M0 0Q-10 14 0 15Q10 14 0 0" fill="#05b5da" stroke="#087eab"/>').join('')+'</svg>'
}

 function show(d){
  const values=pronostico.time.map((_,i)=>totalDay(i))
  const scope=current?.c||'el cantón'
  const complete=values.every(Number.isFinite)
  const max=complete?Math.max(...values):null
  const peaks=values.flatMap((v,i)=>v===max?[i]:[])
  selected=d??(complete?peaks[0]:0)

  par.value=current?.cc||''

  const headline=!complete?'Pronóstico incompleto':max===0?'Sin lluvia prevista':peaks.length===1?'El '+long(peaks[0]):peaks.length===5?'La misma cantidad los cinco días':peaks.map(i=>date(pronostico.time[i])).join(' y ')
  const info=!complete?'Faltan datos para comparar todos los días.':max===0?'Se estiman 0 mm en los cinco días.':(current?'En '+scope:'En promedio, en las 16 parroquias')+' se estiman '+num(max)+' litros por metro cuadrado'+(peaks.length===1?' ese día.':' por día de mayor lluvia.')
  $('#forecastSummary').innerHTML=icon(max)+'<div><small>'+(archived()?'ARCHIVO · ': '')+'Mayor acumulado previsto</small><strong>'+headline+'</strong><p>'+info+'</p></div>'
  $('#forecastDays').innerHTML=values.map((a,i)=>'<button data-day="'+i+'" aria-pressed="'+(selected===i)+'"><b>'+long(i).split(' ')[0]+'</b><small>'+date(pronostico.time[i])+'</small>'+icon(a)+'<b>'+(Number.isFinite(a)?num(a)+' mm':'Sin dato')+'</b></button>').join('')
  periods()
  $('#mapTitle').textContent=(slot<0?'Lluvia del día':parts[slot]+' · '+times[slot])+' · '+long(selected)
  $('#mapKey').textContent=slot<0?'Lluvia acumulada · Elige un horario para ver %':'Probabilidad de al menos 0,1 mm de lluvia'
  refreshMap()
 }
 function choose(cc,keep){
  selected=keep?selected:null
  filter=false
  select(rows.find(r=>r.cc===cc))
 }
 par.onchange=()=>{
  choose(par.value,false)
  if(forecastMap&&current)forecastMap.panTo([current.lat,current.lon],{animate:false})
  else if(!current)frameMap()
 }
 $('#forecastDays').onclick=e=>{
  const b=e.target.closest('button')
  if(b){const i=+b.dataset.day;show(i);$('#forecastDays button[aria-pressed=true]').focus({preventScroll:true})}
 }
 $('#detailRain').onclick=()=>{detailed=true;day=selected;render();map.invalidateSize();select(current)}
 back.onclick=()=>{detailed=false;selected=day<0?null:day;day=-1;filter=false;render()}
 return {actualizar(){
  const active=topic==='lluvia'
  if(!active){mobileMap(false);detailed=false;selected=null;slot=-1}
  shown=active&&!detailed
  root.hidden=!shown
  back.hidden=!active||!detailed
  document.body.classList.toggle('simpleRain',shown)
  if(shown){filter=false;show(selected);const tab=document.querySelector('nav [data-key=lluvia]');if(tab&& !previous)requestAnimationFrame(()=>tab.parentNode.scrollLeft=tab.offsetLeft-tab.parentNode.clientWidth/2+tab.offsetWidth/2)}
  if(previous&&!shown)map.invalidateSize()
  previous=shown
 }}
}
