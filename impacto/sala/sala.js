'use strict'
const $=id=>document.getElementById(id)
const map=L.map('map',{zoomSnap:.25,maxZoom:14,minZoom:5,preferCanvas:true})
const country=[[-5.1,-81.15],[1.6,-75.1]], canton=L.geoJSON(lluviaDatos.outline,{style:{color:'#5effe6',weight:2.6,fill:false},interactive:false})
const fit=b=>map.fitBounds(b,{padding:[24,24],animate:false})
fit(country)
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors · NASA GIBS / NOAA'}).addTo(map)
const layers=['clouds','showers'].map((id,i)=>{
 const pane=map.createPane(id);pane.style.zIndex=320+i;pane.style.pointerEvents='none'
 return L.layerGroup().addTo(map)
})
const zones=new Map(),names=L.layerGroup().addTo(map)
function labels(){
 names.clearLayers()
 const used=[map.latLngToContainerPoint([-1.65,-78.65])]
 if(map.getZoom()<9.4)return
 for(const l of zones.values()){
  const center=l.getCenter(),pt=map.latLngToContainerPoint(center)
  if(used.some(q=>Math.abs(q.x-pt.x)<86&&Math.abs(q.y-pt.y)<27))continue
  used.push(pt)
  L.tooltip({direction:'center',permanent:true,className:'parish'}).setLatLng(center).setContent(l.feature.properties.c).addTo(names)
 }
}
map.on('moveend',labels)
L.geoJSON(territorio,{style:{color:'#d8ffff',weight:1,opacity:.65,fillOpacity:0},onEachFeature(f,l){
 const {cc,c}=f.properties;zones.set(cc,l)
 $('place').add(new Option(c,cc))
 l.bindTooltip(c,{sticky:true}).on('click',()=>{$('place').value=cc;$('place').onchange()})
}}).addTo(map)
canton.addTo(map)
L.circleMarker([-1.650833,-78.685214],{radius:5,weight:2,color:'white',fillColor:'#005461',fillOpacity:1}).addTo(map).bindTooltip('Riobamba',{permanent:true,direction:'right',className:'city'})
new ResizeObserver(()=>map.invalidateSize()).observe($('map'))
const minutes=60000,half=30*minutes,fmt=t=>new Date(t-5*3600000).toISOString(),hour=t=>fmt(t).slice(11,16)
const rainColors=['50d5ff','39dc9e','ffe45b','ff943e','fa405b','d995ff'].map(c=>[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)))
const palette=new Map(lluviaDatos.snow.map(k=>[k,[238,245,255]]))
for(const [key,value] of lluviaDatos.rain){
 const j=[.1,.5012,1.9953,5.0119,10,19.9526].findLastIndex(n=>value>=n)
 palette.set(key,rainColors[j])
}
const cells=[31,32].flatMap(y=>[16,17,18,19].map(x=>[x,y]))
const box=[map.unproject([4096,7936],6),map.unproject([5120,8448],6)]
const url=(rain,t,x=18,y=32)=>'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/'+(rain?'IMERG_Precipitation_Rate_30min':'GOES-East_ABI_Band13_Clean_Infrared')+'/default/'+(t?new Date(t).toISOString().replace('.000Z','Z'):'default')+'/GoogleMapsCompatible_Level6/6/'+y+'/'+x+'.png'
async function tile(rain,t,x,y){
 try{return await getTile(rain,t,x,y)}catch(e){
  if(!t)throw e
  await new Promise(r=>setTimeout(r,400))
  return getTile(rain,t,x,y)
 }
}
async function getTile(rain,t,x,y){
 const r=await fetch(url(rain,t,x,y),{signal:AbortSignal.timeout(15000),cache:t?'default':'no-store'})
 const actual=Date.parse(r.headers.get('layer-time-actual'))
 if(!r.ok||!Number.isFinite(actual)||actual>Date.now()+300000||t&&t!==actual)throw Error('Marca horaria no válida')
 return t?r.blob():actual
}
const decode=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0))
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')
}
async function mosaic(parts,rain){
 const ctx=canvas(1024,512)
 await Promise.all(parts.map(async(b,i)=>{
  const pic=await createImageBitmap(b)
  try{
   if(pic.width!==256||pic.height!==256)throw Error('Tesela incompleta')
   ctx.drawImage(pic,i%4*256,Math.floor(i/4)*256)
  }finally{pic.close()}
 }))
 if(rain){
  const img=ctx.getImageData(0,0,1024,512),p=img.data
  for(let i=0;i<p.length;i+=4)if(p[i+3]){
   const color=palette.get(p[i]*65536+p[i+1]*256+p[i+2])
   if(color)p.set(color,i);else p[i+3]=0
  }
  ctx.putImageData(img,0,0)
  const smooth=canvas(1024,512)
  smooth.filter='blur(2.5px)'
  smooth.drawImage(ctx.canvas,0,0)
  return {url:smooth.canvas.toDataURL(),pixels:p}
 }
 return ctx.canvas.toDataURL()
}
async function historical(f){
 const stream=new Blob([decode(f.index)]).stream().pipeThrough(new DecompressionStream('gzip'))
 const a=new Uint8Array(await new Response(stream).arrayBuffer())
 const ctx=canvas(760,660),im=ctx.createImageData(760,660)
 const colors=goes13.stops.map(c=>[...c.slice(1),255])
 a.forEach((n,i)=>{if(colors[n])im.data.set(colors[n],i*4)})
 ctx.putImageData(im,0,0)
 return {t:f.t,ir:ctx.canvas.toDataURL(),rain:await mosaic(f.rain.map(s=>new Blob([decode(s)],{type:'image/png'})),true),archive:true}
}
let archiveReady
function readArchive(){
 if(!archiveReady)archiveReady=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='archivo.js'
  s.onload=()=>resolve(archivo);s.onerror=reject;document.head.appendChild(s)
 })
 return archiveReady
}
let seq=[],idx=0,timer,view='both',generation=0,busy=false,tour=false,kind='',lastCheck=0
function style(){
 const gray=view==='both'
 $('cloudCaption').hidden=!gray
 map.getPane('clouds').style.filter=gray?'grayscale(1)':'none'
 $('cloudBox').hidden=view==='rain';$('rainBox').hidden=view==='ir'
 $('co').value=$('cloudAlpha').value+' %';$('ro').value=$('rainAlpha').value+' %'
 for(const k of ['ir','rain','both']){
  $(k).setAttribute('aria-pressed',k===view)
  $(k).disabled=$('source').value==='cloud'&&k!=='ir'
 }
 document.querySelector('.gradient').style.background='linear-gradient(to right,'+[-70,-50,-30,-10,30].map(v=>'rgb('+goes13.stops.find(x=>v<=x[0]).slice(1).join(',')+')').join(',')+')'
 document.querySelector('.gradient').style.filter=gray?'grayscale(1)':'none'
 document.querySelector('#cloudBox .ticks').hidden=gray
 document.querySelector('.gradient').hidden=gray
}
function draw(i){
 if(!seq[i])return
 idx=i;const f=seq[i];updatePoint(f);$('time').value=i
 $('mode').textContent=f.archive?'ARCHIVO · GOES-19 / IMERG':kind==='cloud'?'NUBES · NASA GIBS':'HORARIO COMÚN · NASA GIBS'
 $('when').textContent=fmt(f.t).slice(0,10).split('-').reverse().join('/')+' · '+hour(f.t)
 $('interval').textContent=view==='ir'?'Inicio del barrido':'Lluvia '+hour(f.t)+' – '+hour(f.t+half)
 const irBox=f.archive?[[4+.5/55,-85-.5/55],[4-659.5/55,-85+759.5/55]]:box
 layers.forEach(l=>l.clearLayers())
 if(view!=='rain')L.imageOverlay(f.ir,irBox,{opacity:+$('cloudAlpha').value/100,pane:'clouds'}).addTo(layers[0])
 if(view!=='ir'&&f.rain)L.imageOverlay(f.rain.url,box,{opacity:+$('rainAlpha').value/100,pane:'showers'}).addTo(layers[1])
}
function stopTour(){clearTimeout(window.trip);tour=false;map.stop();$('travel').textContent='▶ Recorrido'}
function playback(on){
 clearInterval(timer);timer=null
 if(on&&seq.length>1)timer=setInterval(()=>{
  if(document.hidden)return
  if(tour&&idx===seq.length-1){stopTour();playback(false);return}
  draw((idx+1)%seq.length)
 },+$('speed').value)
 $('play').textContent=timer?'Pausar':'Reproducir'
}
function controls(){
 $('ticks').replaceChildren(...seq.map(f=>{const s=document.createElement('span');s.textContent=hour(f.t);return s}))
 $('time').max=Math.max(0,seq.length-1)
 for(const id of ['time','play','travel'])$(id).disabled=seq.length<2
}
function age(){
 if(!seq.length)return
 const mins=Math.max(0,Math.floor((Date.now()-seq.at(-1).t)/minutes))
 $('age').style.color=kind!=='archive'&&mins>60?'#ffcc88':''
 $('age').textContent=kind==='archive'?'Archivo histórico · 7 imágenes':'Última imagen de la serie\nHace '+(mins>=60?Math.floor(mins/60)+' h ':'')+mins%60+' min'
}
async function load(manual=false){
 const source=$('source').value,token=++generation,change=kind!==source
 const tracking=['tracks','example'].includes(source)
 if(change){
  exitTracks();dot.remove();map.closePopup()
  $('point').textContent=''
  $('routes').hidden=!tracking
  document.querySelector('.tabs').hidden=tracking
  document.querySelector('.film').hidden=tracking
  $('travel').hidden=tracking
 }
 busy=true;lastCheck=Date.now();$('refresh').disabled=true
 if(change){
  stopTour();playback(false);seq=[];kind=source;controls();layers.forEach(l=>l.clearLayers())
  $('age').textContent='Cargando…';$('when').textContent='—';$('mode').textContent='BUSCANDO IMÁGENES';$('interval').textContent=''
  view=source==='cloud'?'ir':'both';style()
 }
 if(change||manual)$('note').textContent='Verificando imágenes y horarios…'
 try{
  if(tracking){
   $('cloudBox').hidden=$('rainBox').hidden=true
   await trackFrame(source,token)
   return
  }
  let next=[],missing=0
  if(source==='archive'){
   const list=await readArchive()
   next=await Promise.all(list.map(historical))
  }else{
   const pair=source==='pair',step=pair?half:10*minutes
   const latest=await tile(pair)
   for(let j=0;j<7;j++){
    if(token!==generation)return
    const t=latest-j*step,old=seq.find(f=>f.t===t)
    if(old){next.push(old);continue}
    try{
     const render=async rain=>mosaic(await Promise.all(cells.map(([x,y])=>tile(rain,t,x,y))),rain)
     const [ir,rain]=await Promise.all([render(false),pair?render(true):null])
     if(token!==generation)return
     next.push({t,ir,rain})
     if(!seq.length){seq=[next[0]];draw(0);age()}
    }catch{missing++}
   }
   next.reverse()
  }
  if(token!==generation)return
  if(!next.length||seq.length&&next.at(-1).t<seq.at(-1).t)throw Error('Sin novedades verificables')
  const wasPlaying=!!timer,hold=seq[idx]?.t,wasLatest=idx===seq.length-1
  seq=next;controls();draw(change||wasLatest||!seq.some(f=>f.t===hold)?seq.length-1:seq.findIndex(f=>f.t===hold));age()
  if(change||wasPlaying)playback(true)
  $('note').textContent=(missing?'Intervalos ausentes: '+missing+'. ':'')+(source==='archive'?'Episodio del 28 de diciembre de 2026. El recorrido acerca el mapa al cantón mientras avanza la secuencia.':source==='pair'?'Nubes al inicio de cada intervalo de lluvia. La última coincidencia puede tener varias horas de retraso.':'Solo infrarrojo. Las nubes frías no confirman lluvia en superficie.')
 }catch{
  if(token!==generation)return
  if(tracking){
   exitTracks();$('age').textContent='Sin análisis reciente';$('when').textContent='—';$('interval').textContent='';$('mode').textContent='SIN TRAYECTORIA'
   $('note').textContent='Sin barrido verificado en los últimos 30 minutos. Selecciona el archivo para ver un ejemplo fechado.'
   return
  }
  $('note').textContent=seq.length?'No se pudo actualizar. Se conserva la última serie.':'Sin imágenes verificadas. Reintenta o selecciona el archivo del 28 de diciembre.'
  if(!seq.length){$('age').textContent='Sin datos';$('mode').textContent='SIN SECUENCIA'}
 }finally{if(token===generation){busy=false;$('refresh').disabled=false}}
}
for(const k of ['ir','rain','both'])$(k).onclick=()=>{view=k;style();draw(idx)}
for(const id of ['cloudAlpha','rainAlpha'])$(id).oninput=()=>{style();draw(idx)}
$('source').onchange=()=>load()
$('refresh').onclick=()=>load(true)
$('ec').onclick=()=>{stopTour();$('place').value='';updatePoint(seq[idx]);fit(country)}
$('rio').onclick=()=>{stopTour();$('place').value='';updatePoint(seq[idx]);fit(canton.getBounds())}
$('place').onchange=()=>{stopTour();updatePoint(seq[idx]);fit((zones.get($('place').value)||canton).getBounds())}
$('time').oninput=()=>{stopTour();playback(false);draw(+$('time').value)}
$('play').onclick=()=>{stopTour();playback(!timer)}
$('speed').onchange=()=>{if(tour){$('travel').click();$('travel').click()}else playback(!!timer)}
$('travel').onclick=()=>{
 if(tour){stopTour();playback(false);return}
 $('ec').click();tour=true;$('travel').textContent='Detener'
 draw(0);playback(true)
 const bounds=canton.getBounds(),duration=+$('speed').value
 const begin=()=>{if(tour)map.flyToBounds(bounds,{padding:[24,24],duration:duration*Math.max(1,seq.length-3)/1000,animate:true})}
 clearTimeout(window.trip);window.trip=setTimeout(begin,duration)
}
map.on('dragstart',stopTour)
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onfullscreenchange=()=>{$('full').textContent=document.fullscreenElement?'Salir de pantalla completa':'Pantalla completa'}
function poll(){
 if(kind==='tracks'&&scan&&Date.now()-scan.end>1800000){
  exitTracks();$('age').textContent='Análisis vencido';$('when').textContent='—';$('interval').textContent=''
  $('mode').textContent='SIN TRAYECTORIA';$('note').textContent='Se requiere un barrido reciente.'
 }
 age()
 if(!busy&&!tour&&!document.hidden&&kind!=='archive'&&kind!=='example'&&Date.now()-lastCheck>=60000)load()
}
document.addEventListener('visibilitychange',poll);setInterval(poll,15000)
window.addEventListener('DOMContentLoaded',()=>{
 if(location.hash==='#archivo')$('source').value='archive'
 load()
})
