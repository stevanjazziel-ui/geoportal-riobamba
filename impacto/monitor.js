'use strict';
function crearMonitor(){
 const intro=document.createElement('small');intro.id='satIntro';intro.textContent='Riobamba · Observaciones satelitales · Hora de Ecuador';$('#period').after(intro);
 const panel=document.createElement('section');
 panel.id='monitor';
 panel.innerHTML=`
 <div class="satTop"><strong>Monitoreo satelital</strong><button id="satUpdate">Actualizar</button></div>
 <div class="satModes"><button data-sat="ir">Nubes</button><button data-sat="rain">Lluvia</button><button data-sat="conv">Lluvia posible</button><button data-sat="glm">Rayos</button><button data-sat="wind">Movimiento</button><button data-sat="track">Trayectorias</button></div>
 <div class="satCard"><b id="satProduct"></b><div id="satTime"></div><div id="satStatus" role="status"></div><small id="satChecked"></small></div>
 <div id="satFilm"><div class="satTop"><button id="satPlay">Pausar</button><input id="satRange" type="range" aria-label="Fotograma" min="0" step="1" value="0"></div>
 <label>Opacidad<input type="range" id="satOpacity" min="10" max="100" value="80"></label>
 <img id="satScale" alt="Escala de colores de NASA GIBS"></div>
 <p id="satDescription"></p>
 <small>Hora de Ecuador continental · UTC−5. Cobertura regional. Las observaciones pueden llegar con retraso. Consulta los avisos del <a href="https://www.inamhi.gob.ec/" target="_blank" rel="noopener">INAMHI</a>.</small>
 <p><a id="satSource" target="_blank" rel="noopener">Fuente y datos</a></p>`;
 $('aside').prepend(panel);
 const specs={
 track:['GOES-19 · Trayectorias','La trayectoria representa nubosidad fría y puede cambiar. Las horas se cuentan desde el inicio del barrido. Consulta los avisos oficiales.'],
 ir:['GOES Este · Infrarrojo 13','Acerca y arrastra el mapa. La animación carga automáticamente hasta dos horas de imágenes. La hora del fotograma corresponde al inicio del barrido. Las zonas más frías pueden indicar nubes altas. La imagen también registra la superficie. Sigue los cambios entre fotogramas.','GOES-East_ABI_Band13_Clean_Infrared','Clean_Longwave_Infrared_Window_Band',10],
 rain:['NASA IMERG · Lluvia estimada','Intensidad media en 30 minutos. El suavizado es visual. La consulta usa la celda original de NASA y no representa una medición en superficie.','IMERG_Precipitation_Rate_30min','GPM_Precipitation_Rate',30],
 conv:['GOES-19 · Experimental','Señal regional de convección. No confirma lluvia en superficie, no estima milímetros ni sustituye avisos. Puede llover sin indicios.'],
 glm:['GOES-19 · Destellos GLM','Cada punto indica un destello detectado en un radio de 80 km de Riobamba. Incluye actividad dentro de las nubes. No confirma impactos en tierra.'],
 wind:['GOES-19 · Movimiento de nubes','Las flechas indican hacia dónde se mueven las nubes a distintas alturas en un radio de 80 km. Pulsa una flecha para consultar velocidad y presión. No predicen la trayectoria de una tormenta.']
 };
 const nasa='https://gibs.earthdata.nasa.gov/',noaa='https://noaa-goes19.s3.amazonaws.com/';
 const group=L.layerGroup(),clock=t=>new Date(t).toLocaleString('es-EC',{timeZone:'America/Guayaquil',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const badge=$('#legend'),status=$('#satStatus'),range=$('#satRange'),play=$('#satPlay');
 const pane=map.createPane('satWeather');pane.style.zIndex=340;pane.style.pointerEvents='none';
 let active=false,kind=['track','conv','rain'].includes(location.hash.split('/')[2])?location.hash.split('/')[2]:'ir',run=0,frames=[],index=0,timer,refresh,controller,parser;
 const blobs=[];
 const credit='<a href="https://www.earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs">NASA GIBS</a> · NOAA GOES';
 function pause(){clearInterval(timer);timer=null;play.textContent='Reproducir'}
 const mainland=L.latLngBounds([[-5.1,-81.15],[1.6,-75.1]]);
 const container=map.getContainer();
 let saved=null,baseZoom=0,grid=[];
 const overview=L.control({position:'topright'});
 overview.onAdd=()=>{
   const button=L.DomUtil.create('button','leaflet-bar');
   button.id='cloudHome';button.type='button';button.textContent='Ver Ecuador';
   button.title='Volver a Ecuador continental';
   Object.assign(button.style,{background:'white',color:'#075764',fontWeight:'700',padding:'8px 12px',cursor:'pointer'});
   L.DomEvent.disableClickPropagation(button);
   button.onclick=()=>{map.stop();fitClouds(true)};
   return button
 };
 function alignClouds(){
   if(saved&&map.getZoom()===baseZoom&&!map.getCenter().equals(mainland.getCenter(),1e-7))
     map.setView(mainland.getCenter(),baseZoom,{animate:false,reset:true})
 }
 function fitClouds(reset=false){
   if(!saved)return;
   const size=map.getSize(),anchor=mainland.getCenter();
   if(!size.x||!size.y)return;
   const span=map.project(mainland.getSouthEast(),6).subtract(map.project(mainland.getNorthWest(),6));
   const scale=Math.min(Math.max(1,size.x-32)/span.x,Math.max(1,size.y-38)/span.y);
   const snap=map.options.zoomSnap||1;
   const next=Math.max(1,Math.floor(map.getScaleZoom(scale,6)/snap)*snap);
   const zoom=reset||map.getZoom()<=baseZoom?next:Math.max(next,map.getZoom());
   baseZoom=next;
   map.options.minZoom=next;map.fire('zoomlevelschange');
   map.setMaxBounds(null);
   map.setView(zoom===next?anchor:map.getCenter(),zoom,{animate:false,reset:true});
   const center=map.project(anchor,6);
   const half=size.divideBy(2*map.getZoomScale(next,6)).add([2,2]);
   map.setMaxBounds(L.latLngBounds(map.unproject(center.subtract(half),6),map.unproject(center.add(half),6)));
   const lo=center.subtract(half).divideBy(256).floor(),hi=center.add(half).divideBy(256).floor();
   grid=[];
   for(let x=lo.x;x<=hi.x;x++)for(let y=lo.y;y<=hi.y;y++)grid.push([x,y]);
   place()
 }
 function resizeClouds(){
   const previous=grid;
   fitClouds();
   if(directMesh||grid.some(([x,y])=>!previous.some(([a,b])=>a===x&&b===y)))load()
 }
 function lockClouds(){
   if(saved)return;
   intro.textContent="Ecuador continental · Observaciones satelitales · Hora continental";
   map.stop();
   const {minZoom,maxBounds,maxBoundsViscosity,bounceAtZoomLimits}=map.options;
   saved={options:{minZoom,maxBoundsViscosity,bounceAtZoomLimits},maxBounds,center:map.getCenter(),zoom:map.getZoom()};
   Object.assign(map.options,{maxBoundsViscosity:1,bounceAtZoomLimits:false});
   overview.addTo(map);
   map.on('moveend',alignClouds);
   container.classList.add('cloudFixed');
   map.on('resize',resizeClouds);
   fitClouds(true)
 }
 function unlockClouds(){
   if(!saved)return;
   const prior=saved;saved=null;intro.textContent="Riobamba · Observaciones satelitales · Hora de Ecuador";
   map.off('resize',resizeClouds);
   container.classList.remove('cloudFixed');
   Object.assign(map.options,prior.options);
   map.off('moveend',alignClouds);
   overview.remove();
   map.setMaxBounds(prior.maxBounds||null);
   map.fire('zoomlevelschange');
   map.setView(prior.center,prior.zoom,{animate:false});place()
 }

 function stop(){
   rain.reset();
   track.reset();conv.reset();directMesh=null;historyBusy=historyWanted=false;$('#satScale').hidden=false;
   if(directCredit){map.attributionControl.removeAttribution(noaaCredit).addAttribution(credit);directCredit=false}
   run++;busy=false;lastRepair=0;controller?.abort();clearTimeout(refresh);pause();group.clearLayers();frames=[];
   for(const url of blobs.splice(0))URL.revokeObjectURL(url)
 }
 async function request(url,signal,method='GET'){
   const r=await fetch(url,{method,signal:AbortSignal.any([signal,AbortSignal.timeout(18000)]),cache:url.includes('/default/default/')?'no-store':'default'});
   if(!r.ok)throw Error('HTTP '+r.status);return r
 }
 const time=t=>new Date(t).toISOString().slice(0,19)+'Z';
 const age=t=>{const m=Math.max(0,Math.floor((Date.now()-t)/60000));return (m>=60?Math.floor(m/60)+' h ':'')+m%60+' min'};
 const rain=vistaLluvia({map,panel,badge,group});
 const track=seguimiento({map,group,panel,badge,status,clock,age,catalog,stamp,library,noaa});
 const conv=monitorConvectivo({map,group,noaa,library,request,stamp,clock,age,fmt,badge,status});
 let userPaused=false;
 let directMesh=null,historyWanted=false,historyBusy=false,directCredit=false;
 const noaaCredit='<a href="https://registry.opendata.aws/noaa-goes/">NOAA GOES-19 · ABI</a>';
 function source(direct){
   if(direct!==directCredit){
     map.attributionControl.removeAttribution(directCredit?noaaCredit:credit).addAttribution(direct?noaaCredit:credit);
     directCredit=direct
   }
   $('#satScale').hidden=false;
   $('#satScale').src=nasa+'legends/'+specs.ir[3]+'_H.svg';
   if(direct){
     $('#satProduct').textContent='NOAA GOES-19 · Infrarrojo 13';
     $('#satSource').href='https://registry.opendata.aws/noaa-goes/'
   }else if(kind==='ir'){
     $('#satProduct').textContent='NASA GIBS · Respaldo infrarrojo';
     $('#satSource').href='https://worldview.earthdata.nasa.gov/';
   }
 }
 async function catalog(hour,signal){
   const d=new Date(hour),year=d.getUTCFullYear(),day=Math.floor((hour-Date.UTC(year,0))/86400000)+1;
   const prefix='ABI-L2-CMIPF/'+year+'/'+String(day).padStart(3,'0')+'/'+String(d.getUTCHours()).padStart(2,'0')+'/OR_ABI-L2-CMIPF-M6C13_G19_s';
   const r=await fetch(noaa+'?list-type=2&prefix='+prefix,{signal:AbortSignal.any([signal,AbortSignal.timeout(8500)]),cache:'no-store'});
   if(!r.ok)throw Error('Catálogo NOAA');
   const out=[];
   for(const m of (await r.text()).matchAll(/<Key>([^<]+_G19_s(\d+)_e(\d+)_c(\d+)\.nc)<\/Key>/g)){
     const start=stamp(m[2]),end=stamp(m[3]);
     if(m[1].startsWith(prefix)&&end>start&&end<=Date.now()+60000&&stamp(m[4])>=end)
       out.push({url:noaa+m[1],t:Math.floor(start/600000)*600000,end})
   }
   return out.sort((a,b)=>b.t-a.t)
 }
 async function infrared(file,signal,lib){
   const mesh=directMesh??=goes13.mesh(map);
   const read=async(at,len)=>{
     const r=await fetch(file.url,{signal,headers:{Range:'bytes='+at+'-'+(at+len-1)}});
     if(r.status!==206)throw Error('NOAA sin rangos');
     const data=await r.arrayBuffer();
     if(data.byteLength!==len)throw Error('Bloque incompleto');
     return data
   };
   const blob=await goes13.render(mesh,read,lib);
   signal.throwIfAborted();
   const url=URL.createObjectURL(blob);
   try{
     const img=new Image();img.src=url;await img.decode();signal.throwIfAborted();
     const layer=L.imageOverlay(img,mesh.bounds,{pane:'satWeather'});
     blobs.push(url);return {t:file.t,end:file.end,direct:true,layers:[layer],urls:[url]}
   }catch(e){URL.revokeObjectURL(url);throw e}
 }
 function useDirect(f){
   const keep=frames.filter(x=>x.direct&&x.t>f.t-13*600000);
   for(const x of frames)if(!keep.includes(x))for(const url of x.urls){
     URL.revokeObjectURL(url);blobs.splice(blobs.indexOf(url),1)
   }
   const held=userPaused?frames[index]:null;
   group.clearLayers();frames=[...keep,f];index=keep.includes(held)?keep.indexOf(held):frames.length-1;
   range.max=frames.length-1;range.disabled=frames.length<2;play.disabled=historyBusy&&frames.length<2;$('#satFilm').hidden=false;
   if(frames.length<2)pause();
   source(true);show(index);report()
 }
 async function history(id,signal,lib){
   if(historyBusy||!frames.at(-1)?.direct)return;
   historyBusy=true;historyWanted=true;
   const last=frames.at(-1).t,base=Math.floor(last/3600000)*3600000;
   const button=play;if(frames.length<2){button.disabled=true;button.textContent='Cargando…'}
   try{
     const files=(await Promise.all([0,1,2].map(h=>catalog(base-h*3600000,signal)))).flat()
       .filter(f=>f.t<last&&f.t>=last-7200000&&!frames.some(x=>x.t===f.t));
     async function worker(){
       while(files.length&&!signal.aborted&&id===run){
         const file=files.shift();
         try{
           const f=await infrared(file,AbortSignal.any([signal,AbortSignal.timeout(22000)]),lib);
           if(id!==run)return;
           if(frames.at(-1)?.direct&&f.t>frames.at(-1).t-13*600000&&!frames.some(x=>x.t===f.t)){
             const current=frames[index];frames.push(f);frames.sort((a,b)=>a.t-b.t);
             index=frames.indexOf(current);range.max=frames.length-1;range.value=index;range.disabled=false;
             button.disabled=false;show(index);autoPlay();report()
           }else{URL.revokeObjectURL(f.urls[0]);blobs.splice(blobs.indexOf(f.urls[0]),1)}
         }catch{}
       }
     }
     await Promise.all([worker(),worker()])
   }catch{}finally{
     if(id===run){
       historyBusy=false;
       if(frames.at(-1)?.direct){button.disabled=false;autoPlay();report(frames.length<2?' · Secuencia no disponible':'')}
     }
   }
 }
 async function clouds(id,signal,manual){
   const now=Date.now(),h=Math.floor(now/3600000)*3600000;
   const latest=frames.at(-1);
   try{
     const limit=AbortSignal.any([signal,AbortSignal.timeout(20000)]);
     const [lib,files]=await Promise.race([
       Promise.all([library(),catalog(h,limit)]),
       new Promise((_,reject)=>limit.addEventListener('abort',()=>reject(limit.reason),{once:true}))
     ]);
     const item=files[0]||(await catalog(h-3600000,limit))[0];
     if(!item||now-item.end>2100000)throw Error('Toma atrasada');
     if(latest?.direct&&item.t<=latest.t){if(frames.length<2&&!userPaused)history(id,signal,lib);report();return}
     if(latest&&!latest.direct&&item.t<latest.t)throw Error('NASA más reciente');
     const f=await infrared(item,limit,lib);
     if(id!==run)return;
     if(!latest?.direct)pause();
     useDirect(f);
     if(frames.length<2&&!userPaused)history(id,signal,lib);else autoPlay();
     return
   }catch(e){
     if(signal.aborted||id!==run)return;
     console.warn('NOAA canal 13',e.message);
     if(latest?.direct){
       const url=nasa+'wmts/epsg3857/best/'+specs.ir[2]+'/default/default/GoogleMapsCompatible_Level6/6/32/17.png';
       const r=await request(url,signal,'HEAD');
       if(!(Date.parse(r.headers.get('layer-time-actual'))>latest.t)){
         report(' · NOAA en espera, NASA sin toma más reciente');return
       }
     }
     await images(specs.ir,id,signal,manual)
   }
 }


 function show(i){
   if(!frames.length)return;
   if(kind==='rain'){
     const prior=frames[index],f=frames[i];index=i;range.value=i;
     rain.times(frames,i);rain.present(f,!!timer&&prior!==f&&f.t-prior.t===1800000);
     $('#satTime').textContent=clock(f.t)+' – '+clock(f.t+1800000).slice(-5)+' · '+(i+1)+' de '+frames.length;
     badge.textContent='Lluvia · '+clock(f.t);return
   }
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
 function autoPlay(){
   if(kind!=='ir'||timer||frames.length<2)return;
   if(userPaused)pause();else toggle()
 }
 play.onclick=async()=>{
   userPaused=!!timer;
   if(frames.at(-1)?.direct&&!timer&&frames.length<2){
     const id=run,signal=controller.signal,lib=await library();
     if(id===run)history(id,signal,lib)
   }else toggle()
 };
 range.oninput=()=>{userPaused=true;pause();show(+range.value)};
 $('#satOpacity').oninput=()=>frames[index]?.layers.forEach(l=>l.setOpacity(+$('#satOpacity').value/100));
 const pollMs=30000;
 let busy=false,lastRepair=0;
 const checkTime=()=>new Date().toLocaleTimeString('es-EC',{timeZone:'America/Guayaquil',hourCycle:'h23'});
 function report(extra=''){
   const latest=frames.at(-1)?.t;
   if(frames.at(-1)?.direct){
     const f=frames.at(-1);
     status.textContent='Último barrido finalizado hace '+age(f.end)+(Date.now()-f.end>2100000?' · Datos retrasados':'')+(historyBusy?' · Cargando secuencia':historyWanted&&frames.length<13?' · Serie incompleta':'')+extra;
     $('#satChecked').textContent='Consulta '+checkTime()+' · Cada 30 s';
     return
   }
   const missing=frames.length<(kind==='ir'?13:7);
   status.textContent=(latest?'Última imagen hace '+age(latest)+(missing?' · Serie incompleta':'')+(Date.now()-latest>86400000?' · Archivo':''):'Sin imágenes disponibles')+extra;
   $('#satChecked').textContent='Consulta '+checkTime()+' · Cada 30 s';
 }
 async function images(spec,id,signal,manual=false){
   const level=6,cells=kind==='ir'?grid:rain.cells;
   const tile=(t,[x,y])=>nasa+'wmts/epsg3857/best/'+spec[2]+'/default/'+t+'/GoogleMapsCompatible_Level6/'+level+'/'+y+'/'+x+'.png';
   const count=kind==='ir'?13:7,step=spec[4]*60000;
   const old=frames.at(-1)?.t||0;
   const first=await Promise.all((kind==='ir'?cells.slice(0,1):cells).map(x=>request(tile('default',x),signal,old?'HEAD':'GET')));
   if(id!==run)return;
   const dates=first.map(r=>Date.parse(r.headers.get('layer-time-actual')));
   let latest=Math.max(...dates);
   if(!Number.isFinite(latest)||latest>Date.now()+300000)throw Error('Fecha');
   const repair=frames.length<count&&(manual||Date.now()-lastRepair>=(kind==='rain'?60000:180000));
   if(old&&latest<=old&&!repair){report();return}
   async function frame(t){
     const parts=await Promise.all(cells.map(async (x,i)=>{
       const r=dates[i]===t?(old?await request(tile('default',x),signal):first[i]):await request(tile(time(t),x),signal);
       if(Date.parse(r.headers.get('layer-time-actual'))!==t)throw Error('Hora');
       return r.blob()
     }));
     if(signal.aborted)throw Error();
     if(kind==='rain')return rain.build(parts,t);
   const urls=parts.map(b=>URL.createObjectURL(b));
     try{
       const layers=await Promise.all(urls.map(async(url,i)=>{
         const img=new Image();img.src=url;await img.decode();
         if(img.width!==256||img.height!==256)throw Error();
         const [x,y]=cells[i];
         return L.imageOverlay(img,[map.unproject([x*256,(y+1)*256],level),map.unproject([(x+1)*256,y*256],level)],{pane:'satWeather'})
       }));
       if(signal.aborted)throw Error();
       blobs.push(...urls);return {layers,t,urls}
     }catch(e){urls.forEach(url=>URL.revokeObjectURL(url));throw e}
   }
   let last;
   for(let n=0;n<5&&latest>old&&!signal.aborted;n++){
     try{last=await frame(latest);break}catch{latest-=step}
   }
   if(id!==run)return;
   if(!last&&!old)throw Error('Sin imágenes completas');
   if(last){
     if(kind==='ir'){if(frames.at(-1)?.direct)pause();source(false)}
     const keep=frames.filter(f=>!f.direct&&last.t-f.t<count*step);
     for(const f of frames)if(!keep.includes(f))for(const url of f.urls){
       URL.revokeObjectURL(url);blobs.splice(blobs.indexOf(url),1)
     }
     const held=userPaused?frames[index]:null;
     group.clearLayers();frames=[...keep,last];index=keep.includes(held)?keep.indexOf(held):frames.length-1;
     range.max=frames.length-1;range.disabled=play.disabled=frames.length<2;$('#satFilm').hidden=false;
     show(index);report();
   }else if(!repair){report(' · Esperando toma completa');return}
   const end=frames.at(-1).t;
   const gaps=Array.from({length:count-1},(_,i)=>end-(i+1)*step).filter(t=>!frames.some(f=>f.t===t));
   if(gaps.length){
     lastRepair=Date.now();
     if(!old)status.textContent='Última imagen hace '+age(end)+' · Cargando secuencia…';
     const added=[];
     async function worker(){
       while(gaps.length&&!signal.aborted){
         const at=gaps.shift();
         try{added.push(await frame(at))}catch(err){
           if(kind==='rain'&&!signal.aborted){
             try{added.push(await frame(at))}catch{console.warn('IMERG sin intervalo',time(at),err.message)}
           }
         }
       }
     }
     await Promise.all([worker(),worker(),worker()]);
     if(id!==run)return;
     const currentFrame=frames[index];
     frames.push(...added);frames.sort((a,b)=>a.t-b.t);
     index=frames.indexOf(currentFrame);range.max=frames.length-1;
     range.disabled=play.disabled=frames.length<2;show(index)
   }
   report();
   if(kind==='ir')autoPlay();else if(!userPaused&&!timer&&!matchMedia('(prefers-reduced-motion: reduce)').matches)toggle()
 }
 async function checkImages(manual=false){
   if(busy||!active||!specs[kind][2])return;
   busy=true;clearTimeout(refresh);
   const id=run,start=Date.now();
   try{if(kind==='ir')await clouds(id,controller.signal,manual);else await images(specs[kind],id,controller.signal,manual)}
   catch(e){
     if(id!==run)return;
     report(' · Error de consulta. Reintentando…');
     if(!frames.length)badge.textContent='Sin datos'
   }finally{
     if(id===run){
       busy=false;
       refresh=setTimeout(()=>checkImages(),Math.max(1000,pollMs-(Date.now()-start)))
     }
   }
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
   rain.reset();
   if(kind==='ir')lockClouds();else unlockClouds();
   stop();controller=new AbortController();const id=run,spec=specs[kind];
   location.replace('#sat/'+(current?.cc||'0601')+(['track','conv','rain'].includes(kind)?'/'+kind:''));
   panel.querySelectorAll('[data-sat]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sat===kind));
   $('#satProduct').textContent=spec[0];$('#satDescription').textContent=spec[1];
   range.max=0;$('#satFilm').hidden=true;$('#satTime').textContent='';badge.textContent=spec[0];status.textContent='Consultando datos…';
   $('#satSource').href=spec[2]?'https://worldview.earthdata.nasa.gov/':'https://registry.opendata.aws/noaa-goes/';
   if(kind==='ir'){$('#satScale').hidden=true;$('#satProduct').textContent='Consultando NOAA · Canal 13'}else if(kind==='rain'){$('#satScale').hidden=true;rain.start()}
   $('#satChecked').textContent='';
   if(kind==='track')return track.start();place();if(kind==='conv')return conv.start();
   if(spec[2])return checkImages();
   try{await vectors(id,controller.signal)}
   catch(e){if(id===run){status.textContent='Datos no disponibles. Vuelve a intentar.';badge.textContent='Sin datos';console.warn(e)}}
   if(id===run)refresh=setTimeout(()=>{if(active&&!document.hidden)load()},600000)
 }
 panel.querySelectorAll('[data-sat]').forEach(b=>b.onclick=()=>{userPaused=false;kind=b.dataset.sat;load()});
 const retry=()=>{if(active&&!document.hidden){if(kind==='track')track.refresh();else if(kind==='conv')conv.refresh();else if(specs[kind][2])checkImages(true);else load()}};
 $('#satUpdate').onclick=retry;
 window.addEventListener('online',retry);
 document.addEventListener('visibilitychange',retry);
 const activate=on=>{
   if(on===active)return;
   active=on;document.body.classList.toggle('satOpen',on);
   if(on){userPaused=false;group.addTo(map);map.attributionControl.addAttribution(credit);$('aside').scrollTop=0;load()}
   else{unlockClouds();stop();group.remove();map.attributionControl.removeAttribution(credit)}
 }
 activate.rain=rain;return activate
}
