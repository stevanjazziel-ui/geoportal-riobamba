'use strict'
// Lecturas en la celda IMERG original, antes del suavizado de pantalla.
const extraScripts=new Map()
function resource(url){
 if(!extraScripts.has(url))extraScripts.set(url,new Promise((ok,fail)=>{
  const s=document.createElement('script');s.src=url;s.onload=ok
  s.onerror=()=>{extraScripts.delete(url);fail(Error(url))}
  document.head.appendChild(s)
 }))
 return extraScripts.get(url)
}
function rainAt(frame,latlng){
 if(!frame?.rain)return 'Sin intervalo IMERG'
 const q=map.project(latlng,6).floor().subtract([4096,7936])
 if(q.x<0||q.x>=1024||q.y<0||q.y>=512)return 'Fuera de cobertura'
 const p=frame.rain.pixels,i=(q.y*1024+q.x)*4
 const n=rainColors.findIndex(c=>c.every((v,j)=>v===p[i+j]))
 if(!p[i+3])return 'Sin señal o sin dato'
 return n<0?'Nieve estimada':['0,1 a 0,5','0,5 a 2','2 a 5','5 a 10','10 a 20','20 o más'][n]+' mm/h'
}
const dot=L.circleMarker([0,0],{radius:6,weight:3,color:'#fcffff',fillColor:'#021a34',fillOpacity:1,interactive:false})
let inspection=null
function updatePoint(f){
 dot.remove()
 const area=zones.get($('place').value)
 const box=$('point')
 box.replaceChildren()
 if(area){
  const r=area.feature.properties,pt=[r.lat,r.lon]
  const title=document.createElement('strong')
  title.textContent=r.c+' · '+r.tipo
  box.append(title,document.createElement('br'))
  if(f?.rain){
   dot.setLatLng(pt).addTo(map)
   box.append('Lluvia estimada en el punto · '+rainAt(f,pt)+' · '+hour(f.t)+'–'+hour(f.t+half))
  }else box.append('Área de referencia · '+r.area.toLocaleString('es-EC')+' km²')
 }
 if(inspection&&map.hasLayer(inspection.popup))inspection.popup.setContent(inspection.label+'<br>'+rainAt(f,inspection.pt)+(f?.rain?' · '+hour(f.t):''))
}
window.capas={}
const overlaysById={}
for(const [id,key] of [['areas','zonas'],['buildings','edif']]){
 $(id).onchange=async()=>{
  const on=$(id).checked
  if(!on){overlaysById[id]?.remove();map.closePopup();return}
  try{
   await resource('../inundaciones/canton/'+key+'.js')
   if(!$(id).checked)return
   if(!overlaysById[id])overlaysById[id]=L.geoJSON(capas[key],{
    style:id==='areas'?{color:'#491b5c',fillColor:'#d099ff',weight:2,fillOpacity:.28}:{color:'#542700',weight:1,fillColor:'#ffec8f',fillOpacity:.85},
    onEachFeature(f,l){
     l.on('click',e=>{
      const p=f.properties
      const label=id==='areas'?'Zona '+p.id+' · '+p.edificios+' huellas en el inventario':'Edificación potencialmente expuesta'
      inspection={label,pt:e.latlng,popup:L.popup().setLatLng(e.latlng).setContent(label).openOn(map)}
      updatePoint(seq[idx])
     })
    }
   })
   overlaysById[id].addTo(map)
   if(map.getZoom()<9)$('rio').click()
   $('explanation').textContent='Violeta · 38 zonas prioritarias. Amarillo · 1.920 huellas potencialmente expuestas. Acerca y pulsa una figura para consultar la celda de lluvia. Inventario parcial, sin confirmación de daños.'
  }catch{$(id).checked=false;$('explanation').textContent='Capa no disponible. Vuelve a intentarlo.'}
 }
}
$('evaluation').ontoggle=async()=>{
 if(!$('evaluation').open)return
 const out=$('score')
 try{
  await resource('../control.js')
  const report=window.control,score=report.stations.M1036.scores[0],g=score.goal
  const ratio=(hit,total)=>total?(100*hit/total).toFixed(1).replace('.',',')+' % ('+hit+'/'+total+')':'Sin casos'
  out.textContent=['Corte · '+(report.last||'pendiente'),'Pares comparables · '+score.n,'Detección · '+ratio(g.hits,g.detection.total),'Precisión · '+ratio(g.hits,g.precision.total),'Avisos falsos · '+ratio(g.precision.total-g.hits,g.precision.total),'Meta del 90 % pendiente de validación.'].join('\n')
 }catch{out.textContent='Verificación no disponible.'}
}
const route=L.layerGroup().addTo(map)
let cores=[],scan
function exitTracks(){
 route.clearLayers();cores=[];scan=null;$('core').replaceChildren();$('motion').textContent=''
}
function paintRoute(focus){
 route.clearLayers()
 const c=cores[+$('core').value],h=+$('lead').value
 $('lead').disabled=!c?.prior
 if(!scan)return
 const ctx=canvas(101,101),img=ctx.createImageData(101,101)
 scan.scans[0].forEach((v,i)=>{
  if(v!=null&&v<=-20)img.data.set([...goes13.stops.find(a=>v<=a[0]).slice(1),v<=-40?205:95],4*i)
 })
 ctx.putImageData(img,0,0)
 L.imageOverlay(ctx.canvas.toDataURL(),[recorrido.ll(-.5,100.5),recorrido.ll(100.5,-.5)],{pane:'clouds'}).addTo(route)
 $('motion').textContent='Sin núcleos fríos identificados. Puede llover localmente.'
 if(!c){if(focus)fit(canton.getBounds());return}
 const pos=recorrido.ll(c.x,c.y)
 L.circleMarker(pos,{radius:7,color:'white',fillColor:'#142744',fillOpacity:1}).bindTooltip('Núcleo frío',{permanent:true}).addTo(route)
 const bounds=canton.getBounds().extend(pos)
 if(!c.prior)$('motion').textContent='Sin movimiento coherente para proyectar.'
 else{
  const compass=['N','NE','E','SE','S','SO','O','NO'][(Math.round(Math.atan2(c.vx,-c.vy)*4/Math.PI)+8)%8]
  const info=[Math.round(c.speed)+' km/h · '+(c.speed<1?'Estacionario':compass),'Cambio en 40 min · '+c.change.toFixed(1)+' °C']
  L.polyline(c.prior,{color:'#09213e',weight:5}).addTo(route)
  c.prior.forEach(p=>bounds.extend(p))
  if(h){
   const end=recorrido.predict(c,h),radius=5+(1+c.spread)*h/20
   bounds.extend(end)
   L.circle(end,{radius:radius*1000,color:'#511987',fillOpacity:.13,dashArray:'3 6'}).addTo(route)
   L.polyline([pos,end],{color:'#6a1aae',weight:4,dashArray:'7 6'}).addTo(route)
   for(let m=15;m<=h;m+=15)L.circleMarker(recorrido.predict(c,m),{radius:4,color:'#641898',fillOpacity:1}).bindTooltip('+'+m+' min',{permanent:m===h}).addTo(route)
   const hits=new Map()
   for(let m=0;m<=h;m++)for(const f of territorio.features){
    if(!hits.has(f.properties.c)&&parroquiasRuta.crosses(recorrido.predict(c,m),f.geometry))hits.set(f.properties.c,m)
   }
   info.push('Cruces de la línea · '+([...hits].map(([name,m])=>name+' (+'+m+' min)').join(', ')||'ninguno'))
   info.push('Hasta '+hour(scan.t+h*minutes)+' · Margen ilustrativo '+radius.toFixed(1)+' km')
  }
  $('motion').textContent=info.join('\n')
 }
 if(focus){$('place').value='';$('point').textContent='';fit(bounds)}
}
$('lead').onchange=$('core').onchange=()=>paintRoute(true)
async function trackFrame(source,token){
 const demo=source==='example'
 let f
 if(demo){await resource('../casos.js');f=window.casos[2]}
 else{
  const r=await fetch('https://raw.githubusercontent.com/stevanjazziel-ui/geoportal-riobamba/monitoreo-goes/mapa.json?v='+Math.floor(Date.now()/60000),{cache:'no-store',signal:AbortSignal.timeout(9000)})
  if(!r.ok)throw Error('Sin datos')
  f=await r.json()
  if(!Number.isFinite(f.end)||!Number.isFinite(f.issued)||f.end>Date.now()+60000||Date.now()-f.end>1800000||f.t>f.end||f.end-f.t>900000)throw Error('Análisis vencido')
 }
 if(token!==generation)return
 if(!Number.isFinite(f.t)||f.scans.length!==3||f.scans.some(a=>a.length!==10201||a.some(x=>x!==null&&!Number.isFinite(x))))throw Error('Cuadrícula no disponible')
 const focus=!scan
 if(focus)$('place').value=''
 if(scan?.t!==f.t){
  scan=f;cores=recorrido.detect(...f.scans)
  $('core').replaceChildren(...cores.map((c,i)=>new Option('Núcleo '+(i+1)+' · '+c.t.toFixed(1)+' °C'+(c.prior?'':' · Sin ruta'),i)))
 }
 $('core').hidden=!cores.length
 map.getPane('clouds').style.filter='none'
 $('age').textContent=demo?'Caso histórico':'Fin del barrido hace '+Math.floor((Date.now()-f.end)/60000)+' min'
 $('mode').textContent=demo?'ARCHIVO · GOES-19':'GOES-19 · EXPERIMENTAL'
 $('when').textContent=fmt(f.t).slice(0,10).split('-').reverse().join('/')+' · '+hour(f.t)
 $('interval').textContent='Movimiento de nubes · Sin alertas'
 $('note').textContent='Línea continua: 40 min previos. Punteada: movimiento a velocidad constante desde el barrido. El círculo ilustra incertidumbre. Los cruces no predicen llegada de lluvia.'
 paintRoute(focus)
}
