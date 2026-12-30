'use strict'
function crearGuiaLluvia(){
 const root=document.createElement('section')
 root.id='guiaLluvia'
 root.innerHTML=`<section><span id="guideTitle">CANTÓN RIOBAMBA</span><h2 class="question">¿Qué día se espera más lluvia?</h2>
<label for="par">Elige tu parroquia</label><select id="par"></select>
<div id="forecastSummary"></div><h2>Compara los cinco días</h2><div id="forecastDays"></div><p id="rainRead" aria-live="polite"></p>
<p id="rainDesc">Cada día se cuenta desde las 7 de la mañana hasta las 7 de la mañana siguiente. La lluvia puede caer en distintos momentos.</p>
<button id="detailRain">Ver mapa detallado →</button></section><article><h2 id="mapTitle"></h2><p>Toca una parroquia para consultar su pronóstico.</p><svg id="forecastMap" viewBox="-36 -6 532 460"></svg><div class="tip">Más gotas indican mayor acumulación diaria. El color oscuro identifica tu parroquia. Para consultar la zona urbana, usa el selector.</div><details><summary>¿Cómo leer las gotas?</summary>Una gota indica menos de 5 mm, dos gotas de 5 a menos de 10 mm, tres de 10 a menos de 15 mm y cuatro desde 15 mm. Sin gotas se prevén 0 mm. Son símbolos orientativos del municipio, sin nivel de alerta.</details></article>`
 $('nav').after(root)
 const back=document.createElement('button')
 back.id='simpleRain';back.textContent='← Volver al pronóstico sencillo'
 root.after(back)
 let detailed=false,selected=null,previous,shown
 const items=territorio.features
 const coords=items.flatMap(f=>f.geometry.coordinates.flat())
 const west=Math.min(...coords.map(p=>p[0])),north=Math.max(...coords.map(p=>p[1]))
 const paths=items.map(f=>f.geometry.coordinates.map(ring=>'M'+ring.map(([x,y])=>Math.round((x-west)*900)+','+Math.round((north-y)*900)).join(' ')+'Z').join(' '))
 const pins={'Cacha':[92,217],'Calpi':[90,135],'Cubijíes':[289,128],'Flores':[127,351],'Licán':[9,173],'Licto':[300,301],'Pungalá':[373,373],'Punín':[120,276],'Quimiag':[394,201],'San Juan':[43,61],'San Luis':[295,233]}
 const localDate=i=>new Date(pronostico.time[i]+'T12:00:00')
 const long=i=>localDate(i).toLocaleDateString('es-EC',{weekday:'long',day:'numeric',month:'long'}).replace(',','')
 const num=v=>v.toLocaleString('es-EC',{minimumFractionDigits:1,maximumFractionDigits:1})
 const par=$('#par')
 par.add(new Option('Todo el cantón',''))
 for(const r of [...rows].sort((a,b)=>a.c.localeCompare(b.c,'es')))par.add(new Option(r.c,r.cc))
 function icon(v){
  if(!Number.isFinite(v))return '<svg viewBox="0 0 80 70"><text x="40" y="50" text-anchor="middle" fill="#8298ac" font-size="38">?</text></svg>'
  const count=v===0?0:v<5?1:v<10?2:v<15?3:4
 return '<svg viewBox="0 0 80 70"><path d="M19 43a14 14 0 0 1 0-28A21 21 0 0 1 58 19a12 12 0 1 1 3 24Z" fill="#f9fcff" stroke="#345878" stroke-width="3"/>'+Array.from({length:count},(_,i)=>'<path transform="translate('+(40+14*(i-(count-1)/2))+' 49)" d="M0 0Q-10 14 0 15Q10 14 0 0" fill="#05b5da" stroke="#087eab"/>').join('')+'</svg>'
}

 function show(d){
  const values=pronostico.time.map((_,i)=>current?current.days[i].mm:avg(rows.map(r=>r.days[i]),'mm'))
  const scope=current?.c||'el cantón'
  const complete=values.every(Number.isFinite)
  const max=complete?Math.max(...values):null
  const peaks=values.flatMap((v,i)=>v===max?[i]:[])
  selected=d??(complete?peaks[0]:0)
  const v=values[selected]
  par.value=current?.cc||''
  $('#guideTitle').textContent=archived()?'ARCHIVO · DATOS ANTERIORES':'CANTÓN RIOBAMBA'
  const headline=!complete?'Pronóstico incompleto':max===0?'Sin lluvia prevista':peaks.length===1?'El '+long(peaks[0]):peaks.length===5?'La misma cantidad los cinco días':peaks.map(i=>date(pronostico.time[i])).join(' y ')
  const info=!complete?'Faltan datos para comparar todos los días.':max===0?'Se estiman 0 mm en los cinco días.':(current?'En '+scope:'En promedio, en las 16 parroquias')+' se estiman '+num(max)+' litros por metro cuadrado'+(peaks.length===1?' ese día.':' por día de mayor lluvia.')
  $('#forecastSummary').innerHTML=icon(max)+'<div><strong>'+headline+'</strong><p>'+info+'</p></div>'
  $('#forecastDays').innerHTML=values.map((a,i)=>'<button data-day="'+i+'" aria-pressed="'+(selected===i)+'"><b>'+long(i).split(' ')[0]+'</b><small>'+date(pronostico.time[i])+'</small>'+icon(a)+'<b>'+(Number.isFinite(a)?num(a)+' mm':'Sin dato')+'</b></button>').join('')
  $('#rainRead').textContent=(current?scope:'Promedio de las 16 parroquias')+' · '+long(selected)+'. '+(Number.isFinite(v)?num(v)+' mm equivalen a '+num(v)+' litros de agua por metro cuadrado.':'Sin dato para este día.')
  $('#mapTitle').textContent='Lluvia prevista el '+long(selected)
  $('#forecastMap').innerHTML=rows.map((r,i)=>'<path data-cc="'+r.cc+'" class="zone '+(r===current?'sel':'')+'" d="'+paths[i]+'"><title>'+r.c+'</title></path>').join('')+rows.map(r=>{
   const pt=pins[r.c]
   if(!pt)return ''
   const [x,y]=pt,a=r.days[selected].mm
   return '<g data-cc="'+r.cc+'"><title>'+r.c+' · '+(Number.isFinite(a)?num(a)+' mm':'Sin dato')+'</title><path d="M'+Math.round((r.lon-west)*900)+' '+Math.round((north-r.lat)*900)+' L'+x+' '+y+'" stroke="#45728c" stroke-dasharray="3 2"/><g transform="translate('+(x-19)+' '+(y-27)+') scale(.48)">'+icon(a).replace(/^<svg[^>]*>/,'').replace('</svg>','')+'</g><rect rx="5" x="'+(x-36)+'" y="'+(y+7)+'" width="72" height="20" fill="'+(current===r?'#065461':'white')+'"/><text x="'+x+'" y="'+(y+21)+'" font-size="13" font-weight="600" text-anchor="middle" fill="'+(current===r?'white':'#193853')+'">'+r.c+'</text></g>'
  }).join('')
 }
 function choose(cc,keep){
  selected=keep?selected:null
  filter=false
  select(rows.find(r=>r.cc===cc))
 }
 par.onchange=()=>choose(par.value,false)
 $('#forecastMap').onclick=e=>{
  const zone=e.target.closest('[data-cc]')
  if(zone){choose(zone.dataset.cc,true);if(innerWidth<=840)root.scrollIntoView({block:'start'})}
 }
 $('#forecastDays').onclick=e=>{
  const b=e.target.closest('button')
  if(b){const i=+b.dataset.day;show(i);$('#forecastDays button[aria-pressed=true]').focus({preventScroll:true})}
 }
 $('#detailRain').onclick=()=>{detailed=true;day=selected;render();map.invalidateSize();select(current)}
 back.onclick=()=>{detailed=false;selected=day<0?null:day;day=-1;filter=false;render()}
 return {actualizar(){
  const active=topic==='lluvia'
  if(!active){detailed=false;selected=null}
  shown=active&&!detailed
  root.hidden=!shown
  back.hidden=!active||!detailed
  document.body.classList.toggle('simpleRain',shown)
  if(shown){filter=false;show(selected);const tab=document.querySelector('nav [data-key=lluvia]');if(tab&& !previous)requestAnimationFrame(()=>tab.parentNode.scrollLeft=tab.offsetLeft-tab.parentNode.clientWidth/2+tab.offsetWidth/2)}
  if(previous&&!shown)map.invalidateSize()
  previous=shown
 }}
}
