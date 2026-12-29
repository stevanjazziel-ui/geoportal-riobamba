'use strict';
function crearMonitor(){
 const intro=document.createElement('small');intro.id='satIntro';intro.textContent='Riobamba · Observaciones satelitales · Hora de Ecuador';$('#period').after(intro);
 const panel=document.createElement('section');
 panel.id='monitor';
 panel.innerHTML=`
 <div class="satTop"><strong>Monitoreo satelital</strong><button id="satUpdate">Actualizar</button></div>
 <div class="satModes"><button data-sat="ir">Nubes</button><button data-sat="rain">Lluvia</button><button data-sat="glm">Rayos</button><button data-sat="wind">Movimiento</button></div>
 <div class="satCard"><b id="satProduct"></b><div id="satTime"></div><div id="satStatus" role="status"></div></div>
 <div id="satFilm"><div class="satTop"><button id="satPlay">Pausar</button><input id="satRange" type="range" aria-label="Fotograma" min="0" step="1" value="0"></div>
 <label>Opacidad<input type="range" id="satOpacity" min="10" max="100" value="80"></label>
 <img id="satScale" alt="Escala de colores de NASA GIBS"></div>
 <p id="satDescription"></p>
 <small>Hora de Ecuador continental · UTC−5. Cobertura regional. Las observaciones pueden llegar con retraso. Consulta los avisos del <a href="https://www.inamhi.gob.ec/" target="_blank" rel="noopener">INAMHI</a>.</small>
 <p><a id="satSource" target="_blank" rel="noopener">Fuente y datos</a></p>`;
 $('aside').prepend(panel);
 const specs={
 ir:['GOES Este · Infrarrojo 13','Las zonas más frías pueden indicar nubes altas. La imagen también registra la superficie. Sigue los cambios entre fotogramas.','GOES-East_ABI_Band13_Clean_Infrared','Clean_Longwave_Infrared_Window_Band',10],
 rain:['NASA IMERG · Lluvia estimada','Intensidad media en intervalos de 30 minutos. Sin color puede indicar ausencia de lluvia detectable o falta de datos.','IMERG_Precipitation_Rate_30min','GPM_Precipitation_Rate',30],
 glm:['GOES-19 · Destellos GLM','Cada punto indica un destello detectado en un radio de 80 km de Riobamba. Incluye actividad dentro de las nubes. No confirma impactos en tierra.'],
 wind:['GOES-19 · Movimiento de nubes','Las flechas indican hacia dónde se mueven las nubes a distintas alturas en un radio de 80 km. Pulsa una flecha para consultar velocidad y presión. No predicen la trayectoria de una tormenta.']
 };
 const nasa='https://gibs.earthdata.nasa.gov/',noaa='https://noaa-goes19.s3.amazonaws.com/';
 const group=L.layerGroup(),clock=t=>new Date(t).toLocaleString('es-EC',{timeZone:'America/Guayaquil',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const badge=$('#legend'),status=$('#satStatus'),range=$('#satRange'),play=$('#satPlay');
 const pane=map.createPane('satWeather');pane.style.zIndex=340;pane.style.pointerEvents='none';
 let active=false,kind='ir',run=0,frames=[],index=0,timer,refresh,controller,parser;
 const blobs=[];
 const credit='<a href="https://www.earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs">NASA GIBS</a> · NOAA GOES';
 function pause(){clearInterval(timer);timer=null;play.textContent='Reproducir'}
 function stop(){
   run++;controller?.abort();clearTimeout(refresh);pause();group.clearLayers();frames=[];
   for(const url of blobs.splice(0))URL.revokeObjectURL(url)
 }
 async function request(url,signal){
   const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(18000)]),cache:url.includes('/default/default/')?'no-store':'default'});
   if(!r.ok)throw Error('HTTP '+r.status);return r
 }
 const time=t=>new Date(t).toISOString().slice(0,19)+'Z';
 const age=t=>{const m=Math.max(0,Math.floor((Date.now()-t)/60000));return (m>=60?Math.floor(m/60)+' h ':'')+m%60+' min'};
 function show(i){
   if(!frames.length)return;
   frames[index].layers.forEach(l=>group.removeLayer(l));
   index=i;range.value=i;
   const f=frames[i];f.layers.forEach(l=>l.setOpacity(+$('#satOpacity').value/100).addTo(group));
   $('#satTime').textContent=clock(f.t)+' · '+(i+1)+' de '+frames.length;
   badge.textContent=(kind==='ir'?'Infrarrojo':'Lluvia')+' · '+clock(f.t)
 }
 function toggle(){
   if(timer){pause();return}
   if(frames.length<2)return;
   play.textContent='Pausar';timer=setInterval(()=>{if(!document.hidden)show((index+1)%frames.length)},1300)
 }
 play.onclick=toggle;range.oninput=()=>{pause();show(+range.value)};
 $('#satOpacity').oninput=()=>frames[index]?.layers.forEach(l=>l.setOpacity(+$('#satOpacity').value/100));
 async function images(spec,id,signal){
   const tile=(t,x)=>nasa+'wmts/epsg3857/best/'+spec[2]+'/default/'+t+'/GoogleMapsCompatible_Level6/6/32/'+x+'.png';
   const first=await Promise.all([17,18].map(x=>request(tile('default',x),signal)));
   const dates=first.map(r=>Date.parse(r.headers.get('layer-time-actual')));
   let latest=Math.max(...dates);
   if(!Number.isFinite(latest)||latest>Date.now()+300000)throw Error('Fecha');
   async function frame(t){
     const layers=await Promise.all([17,18].map(async x=>{
       const response=dates[x-17]===t?first[x-17]:await request(tile(time(t),x),signal);
       if(Date.parse(response.headers.get('layer-time-actual'))!==t)throw Error('Hora');
       const blob=await response.blob();if(signal.aborted)throw Error();
       const url=URL.createObjectURL(blob);blobs.push(url);
       const img=new Image();img.src=url;await img.decode();
       if(img.width!==256||img.height!==256)throw Error();
       return L.imageOverlay(img,[map.unproject([x*256,33*256],6),map.unproject([(x+1)*256,32*256],6)],{pane:'satWeather'})
     }));
     return {layers,t}
   }
   let last;
   for(let n=0;n<5&&!signal.aborted;n++){
     try{last=await frame(latest);break}catch{latest-=spec[4]*60000}
   }
   if(id!==run)return;
   if(!last)throw Error('Sin imágenes completas');
   frames=[last];index=0;show(0);
   $('#satFilm').hidden=false;range.disabled=play.disabled=true;
   status.textContent='Última imagen hace '+age(latest)+' · Cargando secuencia…';
   const count=kind==='ir'?12:6,previous=[];
   let next=1;
   async function worker(){
     while(next<=count&&!signal.aborted){
       const n=next++;
       try{previous.push(await frame(latest-n*spec[4]*60000))}catch{}
     }
   }
   await Promise.all([worker(),worker(),worker()]);
   if(id!==run)return;
   frames=[...previous.sort((a,b)=>a.t-b.t),last];index=frames.length-1;
   range.max=index;range.disabled=play.disabled=!index;show(index);
   status.textContent='Última imagen hace '+age(latest)+(previous.length<count?' · Serie incompleta':'')+(Date.now()-latest>86400000?' · Archivo':'');
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)toggle()
 }
 function library(){
   if(!parser)parser=new Promise((ok,fail)=>{
     const s=document.createElement('script');s.crossOrigin='anonymous';
     s.integrity='sha384-rmChdA/mtd7Ut/v/sSqxso8iid3PwSEltHVw9WSur22I8pEPfQb6tBrkvmy6tijm';
     s.src='https://cdn.jsdelivr.net/npm/jsfive@0.4.0/dist/browser/hdf5.js';
     s.onload=()=>ok(window.hdf5);s.onerror=()=>{parser=null;fail(Error('Lector'))};document.head.appendChild(s)
   });return parser
 }
 function stamp(s){return Date.UTC(+s.slice(0,4),0,+s.slice(4,7),+s.slice(7,9),+s.slice(9,11),+s.slice(11,13))}
 async function vectors(id,signal){
   const wind=kind==='wind',keys=[],now=Date.now(),lib=await library();
   for(let h=0;h<(wind?4:2);h++){
     const t=new Date(now-h*3600000),yr=t.getUTCFullYear(),d=1+Math.floor((t-Date.UTC(yr,0))/86400000);
     const prefix=(wind?'ABI-L2-DMWF':'GLM-L2-LCFA')+'/'+yr+'/'+String(d).padStart(3,'0')+'/'+String(t.getUTCHours()).padStart(2,'0')+'/';
     const xml=await (await request(noaa+'?list-type=2&prefix='+prefix,signal)).text();
     for(const m of xml.matchAll(/<Key>([^<]+_s(\d+)_e(\d+)_c\d+\.nc)<\/Key>/g)){
       if(wind&&!m[1].includes('M6C14'))continue;
       keys.push({url:noaa+m[1],start:stamp(m[2]),end:stamp(m[3])})
     }
     if(keys.length>=(wind?1:15))break
   }
   keys.sort((a,b)=>b.end-a.end);
   if(!keys.length||keys[0].end>now+300000)throw Error('Sin archivos');
   const end=keys[0].end,files=wind?keys.slice(0,1):keys.filter(k=>k.end>end-300000).slice(0,15);
   const points=[],received=[];let done=0,next=0;
   async function worker(){
     while(next<files.length&&!signal.aborted){
       const k=files[next++];
       try{
         const buf=await (await request(k.url,signal)).arrayBuffer();
         const f=new lib.File(buf,'goes.nc'),get=n=>f.get(n).value;
         const lat=get(wind?'lat':'flash_lat'),lon=get(wind?'lon':'flash_lon'),q=get(wind?'DQF':'flash_quality_flag');
         const dir=wind&&get('wind_direction'),speed=wind&&get('wind_speed'),pressure=wind&&get('pressure');
         for(let j=0;j<lat.length;j++){
           if(q[j]!==0||Math.abs(lat[j]+1.67)>1||Math.abs(lon[j]+78.65)>1)continue;
           const ll=L.latLng(lat[j],lon[j]);if(ll.distanceTo([-1.67,-78.65])>80000)continue;
           if(wind){
             if(!(dir[j]>=0&&dir[j]<=360&&speed[j]>=0&&speed[j]<200&&pressure[j]>0&&pressure[j]<1100))continue;
             const a=(dir[j]+180)%360;
             points.push(L.marker(ll,{icon:L.divIcon({className:'satArrow',iconSize:[26,26],html:'<div style="transform:rotate('+a+'deg)">↑</div>'})}).bindPopup('Hacia '+(Math.round(a)%360)+'° · '+fmt(speed[j]*3.6)+' km/h · '+Math.round(pressure[j])+' hPa'))
           }else points.push(L.circleMarker(ll,{radius:5,weight:2,color:'#602776',fillColor:'#ffe038',fillOpacity:1}).bindPopup('Destello GLM · '+clock(k.start)))
         }
         received.push(k);done++;
       }catch{}
     }
   }
   await Promise.all([worker(),worker(),worker()]);if(run!==id)return;
   if(!done)throw Error('Sin datos');
   const lastEnd=Math.max(...received.map(k=>k.end));const span=clock(Math.min(...received.map(k=>k.start)))+' – '+clock(lastEnd);
   $('#satTime').textContent=span;
   status.textContent=points.length+(wind?' vectores':' destellos')+' · Datos de hace '+age(lastEnd)+(done<(wind?1:15)?' · Cobertura incompleta':'');
   badge.textContent=(wind?'Movimiento':'Destellos')+' · '+clock(lastEnd);
   L.circle([-1.67,-78.65],{radius:80000,color:'#30677a',fill:false,weight:1,dashArray:'4 5',interactive:false}).addTo(group);
   points.forEach(l=>l.addTo(group));
   if(!current)map.fitBounds(L.latLng(-1.67,-78.65).toBounds(170000),{animate:false})
 }
 async function load(){
   stop();controller=new AbortController();const id=run,spec=specs[kind];
   panel.querySelectorAll('[data-sat]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sat===kind));
   $('#satProduct').textContent=spec[0];$('#satDescription').textContent=spec[1];
   range.max=0;$('#satFilm').hidden=true;$('#satTime').textContent='';badge.textContent=spec[0];status.textContent='Consultando datos…';
   $('#satSource').href=spec[2]?'https://worldview.earthdata.nasa.gov/':'https://registry.opendata.aws/noaa-goes/';
   if(spec[2])$('#satScale').src=nasa+'legends/'+spec[3]+'_H.svg';
   try{if(spec[2])await images(spec,id,controller.signal);else await vectors(id,controller.signal)}
   catch(e){if(id===run){status.textContent='Datos no disponibles. Vuelve a intentar.';badge.textContent='Sin datos';console.warn(e)}}
   if(id===run)refresh=setTimeout(()=>{if(active&&!document.hidden)load()},600000)
 }
 panel.querySelectorAll('[data-sat]').forEach(b=>b.onclick=()=>{kind=b.dataset.sat;load()});
 $('#satUpdate').onclick=load;
 document.addEventListener('visibilitychange',()=>{if(active&&!document.hidden)load()});
 return on=>{
   if(on===active)return;
   active=on;document.body.classList.toggle('satOpen',on);
   if(on){group.addTo(map);map.attributionControl.addAttribution(credit);$('aside').scrollTop=0;load()}
   else{stop();group.remove();map.attributionControl.removeAttribution(credit)}
 }
}
