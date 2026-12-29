'use strict';
function seguimiento({map,group,panel,badge,status,clock,age,catalog,stamp,library,noaa}){
 const ui=document.createElement('section');ui.id='track';ui.hidden=true;
 panel.querySelector('.satCard').after(ui);
 ui.innerHTML='<div class="trNote">Experimental · No es una alerta de lluvia</div><a class="toDash" href="validacion.html">Ver resultados de validación ↗</a><label>Observación<select id="trackDate"><option value="-2">Automático · Nube y NOAA</option><option value="-1">Consulta directa · NOAA</option><option value="3">Pacífico · 29 dic 2026 · 17:20</option><option value="0">Archivo · 27 dic 2026 · 14:00</option><option value="1">Archivo · 27 dic 2026 · 15:40</option><option value="2">Archivo · 28 dic 2026 · 16:20</option></select></label><div id="trackBody"></div><details><summary>Cómo interpretar las proyecciones</summary><p>Seguimiento experimental de zonas frías de al menos 10 × 10 km en promedio a −40 °C o menos. Se comparan tres barridos separados 20 minutos. Una trayectoria requiere dos desplazamientos compatibles.</p><p>La línea continua muestra 40 minutos previos. La discontinua prolonga el movimiento a velocidad constante desde el inicio del barrido. El círculo representa sensibilidad a cambios de velocidad, sin probabilidad asignada. Los cruces se calculan sobre la línea central.</p><p>En cinco días de diciembre de 2026, 54 de 71 posiciones a 30 min y 28 de 71 a 60 min conservaron nubosidad fría. Puede tratarse de otra nube. No se ha verificado lluvia ni granizo con esta prueba.</p></details>';
 const select=ui.querySelector('select'),body=ui.querySelector('#trackBody');
 let active=false,token=0,ctl,timer,frame,cores=[],chosen=0,horizon=30;
 let ocean=null;
 const query=new URL(location.href);
 if(query.searchParams.get('caso')==='pacifico29')select.value='3';
 function leaveOcean(){
   if(ocean){ocean();ocean=null}
   ui.querySelector(':scope > details').hidden=false;
   document.querySelector('#satUpdate').hidden=false;
   const url=new URL(location.href);
   if(url.searchParams.has('caso')){url.searchParams.delete('caso');history.replaceState(null,'',url)}
 }
 const cache=new Map(),step=600000;
 const fmt=x=>x.toFixed(1).replace('.',','),signed=x=>(x>0?'+':'')+fmt(x);
 const {crosses}=parroquiasRuta;
 function height(points,center){
   const near=points.filter(p=>L.latLng(p.lat,p.lon).distanceTo(center)<=15000).map(p=>p.value).sort((a,b)=>a-b);
   return near.length>=3?near[Math.floor(.9*(near.length-1))]:null
 }
 function shade(){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=101;
   const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(101,101);
   frame.scans[0].forEach((v,i)=>{
     if(v==null||v> -20)return;
     const color=goes13.stops.find(s=>v<=s[0]);
     pixels.data.set([...color.slice(1),v<=-40?150:65],4*i)
   });
   ctx.putImageData(pixels,0,0);
   L.imageOverlay(canvas.toDataURL(),[recorrido.ll(-.5,100.5),recorrido.ll(100.5,-.5)],{pane:'satWeather'}).addTo(group)
 }
 function draw(){
   group.clearLayers();shade();
   const c=cores[chosen],n=cores.filter(x=>x.prior).length;
   badge.textContent=(select.value==='-1'?'GOES-19':select.value==='-2'?(frame.issued?'CÁLCULO EN NUBE':'NOAA · RESPALDO'):'ARCHIVO 2026')+' · '+clock(frame.t);
   const row=(k,v)=>'<div class="convRow"><span>'+k+'</span><b>'+v+'</b></div>';
   if(!c){body.innerHTML='<p>Sin núcleos fríos que cumplan el criterio en esta toma. Puede llover localmente.</p>';return}
   let html='<div class="convTitle">'+n+' con trayectoria · '+cores.length+(cores.length===1?' núcleo frío':' núcleos fríos')+'</div><select id="trackCore" aria-label="Núcleo">'+cores.map((x,i)=>'<option value="'+i+'" '+(chosen===i?'selected':'')+'>Núcleo '+(i+1)+' · '+fmt(x.t)+' °C'+(x.prior?'':' · Sin trayectoria')+'</option>').join('')+'</select>';
   const pos=recorrido.ll(c.x,c.y);
   if(c.prior){
     const dir=['N','NE','E','SE','S','SO','O','NO'][(Math.round(Math.atan2(c.vx,-c.vy)*4/Math.PI)+8)%8];
     const before=height(frame.ht[1],c.prior[0]),now=height(frame.ht[0],pos);
     const delta=before==null||now==null?null:now-before;
     html+=row('Movimiento',c.speed<1?'Estacionario':fmt(c.speed)+' km/h · '+dir)+row('Cambio térmico · 40 min',signed(c.change)+' °C')+row('Altura del tope · P90',now==null?'Sin dato':fmt(now)+' km')+row('Cambio de altura · 40 min',delta==null?'Sin dato':signed(delta)+' km');
     html+='<small>'+(delta==null?'Altura sin cobertura suficiente.':delta>=1&&c.change<=-4?'Ascenso y enfriamiento compatibles con desarrollo vertical.':'Sin ascenso y enfriamiento simultáneos según el criterio.')+' Altura estimada en 15 km. No mide la velocidad vertical del aire.</small>';
     html+='<div class="trackTimes">'+[0,15,30,45,60].map(t=>'<button data-min="'+t+'" aria-pressed="'+(t===horizon)+'">'+(t?'+'+t:'Base')+'</button>').join('')+'</div>';
     L.polyline(c.prior,{color:'#fff',weight:7,interactive:false}).addTo(group);
     L.polyline(c.prior,{color:'#084a65',weight:4,interactive:false}).addTo(group);
     if(horizon){
       const end=recorrido.predict(c,horizon),radius=5+(1+c.spread)*horizon/20;
       L.circle(end,{radius:1000*radius,color:'#6936a3',weight:2,dashArray:'4 5',fillOpacity:.1,interactive:false}).addTo(group);
       L.polyline([pos,end],{color:'#fff',weight:6,interactive:false}).addTo(group);
       L.polyline([pos,end],{color:'#6936a3',weight:4,dashArray:'7 5',interactive:false}).addTo(group);
       for(let m=15;m<=horizon;m+=15)L.circleMarker(recorrido.predict(c,m),{radius:5,color:'#fff',weight:2,fillColor:'#6936a3',fillOpacity:1}).bindTooltip('+'+m+' min',{permanent:m===horizon,direction:'right'}).addTo(group);
       html+=row('Proyección · '+horizon+' min',clock(frame.t+horizon*60000))+'<small>Margen ilustrativo de '+fmt(radius)+' km. La incertidumbre aumenta con el plazo.</small>';
     }
     const hits=new Map();
     for(let m=0;m<=horizon;m++){
       const pt=recorrido.predict(c,m);
       for(const f of territorio.features)if(!hits.has(f.properties.c)&&crosses(pt,f.geometry))hits.set(f.properties.c,m)
     }
     html+='<div class="convTitle">Parroquias bajo el recorrido</div>'+(hits.size?[...hits].map(([name,m])=>row(name,m?'≈ '+clock(frame.t+m*60000):'En la base')).join(''):'El centro estimado no cruza parroquias del cantón en este intervalo.');
   }else html+='<p>Movimiento ambiguo o cobertura insuficiente. No se proyecta este núcleo.</p>';
   cores.forEach((x,i)=>{
     const marker=L.circleMarker(recorrido.ll(x.x,x.y),{radius:i===chosen?12:9,color:'white',weight:2,fillColor:i===chosen?'#083c53':'#486679',fillOpacity:1,bubblingMouseEvents:false});
     marker.bindTooltip(String(i+1),{permanent:true,direction:'center',className:'trackId'}).on('click',()=>{chosen=i;draw()}).addTo(group)
   });
   body.innerHTML=html;
   body.querySelector('select').onchange=e=>{chosen=+e.target.value;draw()};
   body.querySelectorAll('button').forEach(b=>b.onclick=()=>{horizon=+b.dataset.min;draw()})
 }
 function display(f){
   frame=f;cores=recorrido.detect(...f.scans);chosen=0;
   document.querySelector('#satTime').textContent=clock(f.t)+' · Hora continental';
   status.textContent=select.value==='-2'&&!f.issued?'NOAA directo · Sin archivar · Fin del barrido hace '+age(f.end):select.value==='-2'?'Calculado '+clock(f.issued)+' · Fin del barrido hace '+age(f.end):select.value==='-1'?'Fin del barrido hace '+age(f.end):'Ejemplo histórico de 2026 · Sin emisión de avisos';
   draw()
 }
 async function refresh(){
   if(!active)return;
   clearTimeout(timer);ctl?.abort();ctl=new AbortController();
   const id=++token,signal=AbortSignal.any([ctl.signal,AbortSignal.timeout(30000)]);
   const checked=document.querySelector('#satChecked');
   try{
     if(select.value==='3'){
       if(ocean)return;
       const r=await fetch('pacifico.json?v=1',{signal});
       if(!r.ok)throw Error('Archivo no disponible');
       const data=await r.json();
       if(id!==token)return;
       ocean=mostrarPacifico({map,group,body,badge,status,data});
       ui.querySelector(':scope > details').hidden=true;
       document.querySelector('#satUpdate').hidden=true;
       const url=new URL(location.href);url.searchParams.set('caso','pacifico29');history.replaceState(null,'',url);
       return
     }
     if(+select.value>=0){
       if(!window.casos)await new Promise((resolve,reject)=>{
         const tag=document.createElement('script');tag.src='casos.js';tag.onload=resolve;tag.onerror=reject;document.head.append(tag)
       });
       if(id===token){checked.textContent='Archivo histórico';display(window.casos[+select.value])}
       return
     }
     if(select.value==='-2'){
      try{
       const r=await fetch('https://raw.githubusercontent.com/stevanjazziel-ui/geoportal-riobamba/monitoreo-goes/mapa.json?v='+Math.floor(Date.now()/60000),{signal:AbortSignal.any([signal,AbortSignal.timeout(6500)]),cache:'no-store'});
       if(!r.ok)throw Error('Falta cálculo en nube');
       const f=await r.json();
       if(id!==token)return;
       if(!Number.isFinite(f.issued)||!Number.isFinite(f.t)||!Number.isFinite(f.end)||f.end>Date.now()+60000||Date.now()-f.end>1800000||f.scans.length!==3||f.scans.some(a=>a.length!==10201||a.some(x=>x!==null&&!Number.isFinite(x))))throw Error('Sin cálculo reciente');
       if(frame?.t===f.t&&frame.issued)status.textContent='Calculado '+clock(f.issued)+' · Fin del barrido hace '+age(f.end);
       else if(!frame||f.t>=frame.t)display(f);
       if(Date.now()-f.end<720000)return
      }catch(e){if(id!==token||signal.aborted)throw e}
     }
     const now=Date.now(),h=Math.floor(now/3600000)*3600000;
     const [lib,...lists]=await Promise.all([library(),catalog(h,signal),catalog(h-3600000,signal)]);
     const files=lists.flat(),last=files[0];
     if(!last||now-last.end>1800000)throw Error('Barrido antiguo');
     if(id!==token||frame?.t>last.t)return;
     if(frame?.t===last.t&&(frame.issued||frame.ht.every(a=>a.length))){
       status.textContent=(frame.issued?'Calculado '+clock(frame.issued)+' · ':select.value==='-2'?'NOAA directo · Sin archivar · ':'')+'Fin del barrido hace '+age(last.end);return
     }
     async function load(file,type){
       if(!file)throw Error('Falta un barrido');
       if(cache.has(file.url))return cache.get(file.url);
       async function read(at,len){
         const r=await fetch(file.url,{signal,headers:{Range:'bytes='+at+'-'+(at+len-1)}});
         if(r.status!==206)throw Error('Rango NOAA');
         const d=await r.arrayBuffer();if(d.byteLength!==len)throw Error('Rango incompleto');return d
       }
       const v=type==='ht'?(await nubeRead('HT',read,lib)).values:await recorrido.field(read,lib);
       if(!signal.aborted){if(cache.size>=14)cache.delete(cache.keys().next().value);cache.set(file.url,v)}
       return v
     }
     async function ht(t){
       const d=new Date(t),y=d.getUTCFullYear(),day=1+Math.floor((t-Date.UTC(y,0))/86400000);
       const path='ABI-L2-ACHAF/'+y+'/'+String(day).padStart(3,'0')+'/'+String(d.getUTCHours()).padStart(2,'0')+'/';
       const xml=await (await fetch(noaa+'?list-type=2&prefix='+path,{signal,cache:'no-store'})).text();
       for(const m of xml.matchAll(/<Key>([^<]+_G19_s(\d+)_e\d+_c\d+\.nc)<\/Key>/g))if(m[1].startsWith(path)&&Math.floor(stamp(m[2])/step)*step===t)return load({url:noaa+m[1]},'ht');
       return []
     }
     const [scans,heights]=await Promise.all([Promise.all([0,2,4].map(k=>load(files.find(f=>f.t===last.t-k*step)))),Promise.all([0,4].map(k=>ht(last.t-k*step).catch(()=>[])))]);
     if(id!==token)return;
     if(scans.some(v=>v.filter(x=>x!=null).length<.9*v.length))throw Error('Cobertura insuficiente');
     display({t:last.t,end:last.end,scans,ht:heights})
   }catch(e){
     if(id!==token)return;
     if(select.value==='3'){status.textContent='No se pudo cargar el caso del Pacífico. Pulsa Actualizar.';console.warn(e);return}
     if(!frame||Date.now()-frame.end>1800000){group.clearLayers();frame=null;body.textContent='Prueba Consulta directa · NOAA o selecciona un ejemplo histórico.';badge.textContent='Sin trayectoria reciente';document.querySelector('#satTime').textContent=''}
     status.textContent='Consulta incompleta · Reintentando';console.warn(e.message)
   }finally{
     if(id===token&&+select.value<0){const cloud=select.value==='-2';checked.textContent='Consulta '+clock(Date.now())+(cloud?' · Revisión cada minuto':' · Cada 30 s');timer=setTimeout(refresh,cloud?60000:30000)}
   }
 }
 select.onchange=()=>{if(ocean||select.value!=='3'){leaveOcean();map.fitBounds(L.latLng(-1.65,-78.685).toBounds(148000),{animate:false})}frame=null;document.querySelector('#satChecked').textContent='';group.clearLayers();body.replaceChildren();status.textContent='Consultando…';document.querySelector('#satTime').textContent='';badge.textContent='Trayectorias';refresh()};
 return {start(){active=true;ui.hidden=false;place();map.fitBounds(L.latLng(-1.65,-78.685).toBounds(148000),{animate:false});refresh()},reset(){if(active&&select.value==='3'){leaveOcean();select.value='-2'}active=false;token++;ctl?.abort();clearTimeout(timer);frame=null;ui.hidden=true;body.replaceChildren()},refresh}
}

// Caso cerrado. Desplazamiento del patrón de brillo en una ventana de 29 × 29 celdas.
function mostrarPacifico({map,group,body,badge,status,data}){
 const ll=(x,y)=>L.latLng(4-y/55,-88+x/55);
 const path=[[-3.69,1.48],[-3.24,.47],[-2.25,.33],[-1.48,.34],[-.79,.27],[0,0],[1.30,-.43]].map(([x,y])=>ll(221+x,323+y));
 const start=path[0],last=path[6],tip=ll(222.3+4.99/2,322.57-1.91/2),city=L.latLng(-1.650833,-78.685214);
 const canvas=document.createElement('canvas');canvas.width=data.w;canvas.height=data.h;
 const ctx=canvas.getContext('2d'),pix=ctx.createImageData(data.w,data.h),values=atob(data.ir);
 for(let i=0;i<values.length;i++){
   const v=-values.charCodeAt(i)/2;
   if(v<0)pix.data.set([...goes13.stops.find(s=>v<=s[0]).slice(1),v<=-40?235:145],4*i)
 }
 ctx.putImageData(pix,0,0);
 group.clearLayers();
 const ir=L.imageOverlay(canvas.toDataURL(),[ll(89.5,214.5),ll(349.5,429.5)],{pane:'satWeather',className:'pacIR',attribution:'NOAA GOES-19 · 29 dic 2026'}).addTo(group);
 const ink=L.layerGroup().addTo(group);
 const time=document.querySelector('#satTime'),checked=document.querySelector('#satChecked');
 time.textContent='Pacífico · 29 dic 2026 · 16:30–17:30';
 checked.textContent='Fondo infrarrojo de las 17:20 · UTC−5';
 status.textContent='Archivo experimental · Sin actualización en vivo';
 badge.textContent='Pacífico · 29 dic 2026 · Archivo';
 body.innerHTML='<div class="pacHead"><b>Este con componente norte</b><span>≈ 11 km en una hora</span></div>'+
 '<div class="trackTimes pacViews"><button>Recorrido</button><button>Tormenta</button><button>Riobamba</button></div>'+
 '<p class="pacKey"><i></i>Recorrido observado · 16:30–17:30<br><i></i>Proyección a las 18:00 · 5 km aprox.</p>'+
 '<p>El patrón frío central se desplazó hacia el este y ligeramente al norte. A las 17:30 estaba a unos '+(Math.round(last.distanceTo(city)/10000)*10)+' km de Riobamba. No se estima una llegada a la ciudad.</p>'+
 '<details><summary>Cómo se trazó</summary><p>Se comparó la textura infrarroja en siete barridos del canal 13 de GOES-19 separados por 10 minutos. La identificación de la captura de las 17:20 es aproximada. La flecha prolonga el movimiento medio durante 30 minutos. Otras partes de la nube pueden moverse de forma distinta.</p><p>En las vistas amplias, la flecha solo indica rumbo. El detalle muestra la distancia a escala. Al acercar se amplían los píxeles originales de unos 2 km.</p></details>';
 const btns=body.querySelectorAll('button');
 function marker(pos,html,cls,size,anchor){
  L.marker(pos,{interactive:false,keyboard:false,icon:L.divIcon({className:cls,html,iconSize:size,iconAnchor:anchor})}).addTo(ink)
 }
 function tag(pos,text,up=true){
  marker(pos,text,'pacTag',[84,24],[42,up?41:-13])
 }
 function arrow(pos,wide){
  marker(pos,'<svg width="42" height="28" viewBox="0 0 42 28" style="transform:rotate(-21deg);transform-origin:38px 14px"><path d="'+(wide?'M2 10H19V3L38 14L19 25V18H2Z':'M20 4L38 14L20 24L25 14Z')+'" stroke="#072841" stroke-width="3" stroke-linejoin="round" fill="#ffe468"/></svg>','pacArrow',[42,28],[38,14])
 }
 function paint(){
   ink.clearLayers();
   const wide=map.latLngToLayerPoint(start).distanceTo(map.latLngToLayerPoint(last))<88;
   const cityNear=map.getBounds().contains(city);
   if(cityNear){
     L.circleMarker(city,{color:'white',weight:3,fillColor:'#072841',fillOpacity:1,radius:6}).addTo(ink);
     tag(city,'Riobamba',false)
   }
   if(wide){
     L.circleMarker(last,{radius:7,color:'#072841',fillColor:'#46efff',fillOpacity:1}).addTo(ink);
     arrow(map.layerPointToLatLng(map.latLngToLayerPoint(last).add([39,-15])),true);
     tag(last,'17:30',false);return
   }
   for(const [pts,col,dash]of [[path,'#46efff',null],[[last,tip],'#ffe468','7 7']]){
    for(const [color,weight]of [['#08273d',9],[col,4]])L.polyline(pts,{color,weight,dashArray:dash,interactive:false}).addTo(ink)
   }
   path.forEach((pt,i)=>L.circleMarker(pt,{color:'#08273d',fillColor:i===6?'#fff':'#46efff',radius:i%6===0?7:4,fillOpacity:1,weight:2}).bindTooltip(['16:30','16:40','16:50','17:00','17:10','17:20','17:30'][i]).addTo(ink));
   tag(start,'16:30',false);tag(last,'17:30');tag(tip,'18:00 est.',false);arrow(tip,false)
 }
 function view(i){
  btns.forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
  map.fitBounds(i===0?[start,tip]:i===1?ir.getBounds():[ll(144,270),city,ll(190,380)],{padding:[i===0?58:46,54],animate:false});
  paint()
 }
 btns.forEach((b,i)=>b.onclick=()=>view(i));
 map.on('moveend',paint);view(0);
 return ()=>{map.off('moveend',paint);ink.clearLayers();group.clearLayers()}
}
