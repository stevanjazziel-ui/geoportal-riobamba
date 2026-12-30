'use strict';
// IMERG de NASA GIBS. El valor consultado procede siempre del PNG original.
function vistaLluvia({map,panel,badge,group}){
 const centro=L.latLng(-1.650833,-78.685214),dom=map.getContainer();
 const {rain,snow,outline}=lluviaDatos;
 const colors=['#50d5ff','#39dc9e','#ffe45b','#ff943e','#fa405b','#d995ff'];
 const names=['Débil','Moderada','Fuerte','Muy fuerte','Intensa','Extrema'];
 // Límites orientativos del visor, alineados con la tabla de colores del producto.
 const starts=[.1,.5012,1.9953,5.0119,10,19.9526],digits=['0,1','0,5','2','5','10','20+'];
 const lookup=new Map(snow.map(k=>[k,7]));
 for(const [key,v] of rain){
   const idx=starts.findLastIndex(x=>v>=x);
   lookup.set(key,idx+1)
 }
 const rgb=colors.concat('#eef5ff').map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
 const bounds=L.latLngBounds(map.unproject([17*256,31*256],6),map.unproject([19*256,33*256],6));
 const controls=document.createElement('div');controls.id='rainTools';controls.hidden=true;
 controls.innerHTML='<div class="rainOptions"><button id="rainSoft">Suavizada</button><button id="rainGrid">Cuadrícula</button></div><div class="rainRead"><span></span><strong></strong><small>Pulsa el mapa para consultar otra celda.</small></div><div class="rainScale"><b>Intensidad estimada</b><span>mm/h</span></div><div class="rainSteps">'+colors.map((c,i)=>'<div><i style="background:'+c+'"></i>'+names[i]+'<b>'+digits[i].replace('+','')+(i===5?' o más':' – '+digits[i+1].replace('+',''))+'</b></div>').join('')+'</div><small>Rangos aproximados y orientativos. Blanco indica nieve estimada. Sin color puede haber menos de 0,1 mm/h o faltar datos.</small>';
 panel.querySelector('#satFilm').append(controls);
 const scale=controls.querySelector('.rainRead'),paint=L.layerGroup(),site=L.layerGroup();
 const home=L.control({position:'topright'});
 home.onAdd=()=>{
  const div=L.DomUtil.create('div','rainHome');
  div.innerHTML='<button>Región</button><button>Cantón</button>';
  L.DomEvent.disableClickPropagation(div);
  div.firstChild.onclick=regional;
  div.lastChild.onclick=()=>map.fitBounds(polygons.getBounds(),{padding:[36,36],animate:false});
  return div
 };
 let saved=null,soft=true,point=centro,frame=null,cleanup,back;
 const lines=L.geoJSON(outline,{interactive:false,style:{color:'#72ffed',weight:2.5,fill:false}}),
 shadow=L.geoJSON(outline,{interactive:false,style:{color:'#092336',weight:5,fill:false}});
 function regional(){
  const size=map.getSize();
  const zoom=map.getScaleZoom(Math.max(size.x/472,size.y/343),6);
  map.setView(centro,Math.max(6.75,Math.ceil(zoom*4)/4),{animate:false})
 }
 function highlight(){
  if(!saved)return;
  polygons.setStyle(f=>({color:f.properties===current?'#ffda78':'#abf3ef',weight:f.properties===current?2.4:.8,opacity:map.getZoom()>=9.5?.85:.18,fillOpacity:0}));
  shadow.bringToFront();lines.bringToFront();
  dom.classList.toggle('rainFar',map.getZoom()<9.5);
  dom.classList.toggle('rainOutside',!bounds.contains(map.getBounds()))
 }
 function inspect(){
  if(!saved)return;
  const xy=map.project(point,6).floor().subtract([17*256,31*256]);
  const inView=xy.x>=0&&xy.x<512&&xy.y>=0&&xy.y<512;
  const cat=inView&&frame?frame.values[xy.y*512+xy.x]:0;
  scale.querySelector('span').textContent=point===centro?'Riobamba · cabecera cantonal':point.lat.toFixed(3)+'°, '+point.lng.toFixed(3)+'°';
  scale.querySelector('strong').textContent=!inView?'Fuera de cobertura':!frame?'Esperando imagen':cat===7?'Nieve estimada':!cat?'Sin señal visible':names[cat-1]+' · '+(cat===6?'≥ 20':digits[cat-1]+' a '+digits[cat].replace('+',''))+' mm/h';
  scale.style.borderColor=cat===7?'white':colors[cat-1]||'#86a7b8'
 }
 function pick(e){
   point=e.latlng;site.clearLayers();
   L.circleMarker(point,{radius:6,weight:3,color:'white',fillColor:'#102840',fillOpacity:1,interactive:false}).addTo(site);
   inspect()
 }
 function clearBack(){
  clearTimeout(cleanup);
  if(back)group.removeLayer(back);
  back=null
 }
 function present(f,animate){
   clearBack();
   const layer=soft?f.smooth:f.raw;
   if(frame){
    const prev=frame.visible;
    if(prev!==layer&&group.hasLayer(prev)){
     if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      back=prev;prev.setOpacity(0);cleanup=setTimeout(clearBack,340)
     }else group.removeLayer(prev)
    }
   }
   frame=f;f.visible=layer;
   const alpha=+panel.querySelector('#satOpacity').value/100;
   layer.setOpacity(back?0:alpha).addTo(group);
   if(back){layer.getElement().getBoundingClientRect();layer.setOpacity(alpha)}
   f.layers=[layer];inspect()
 }
 function style(on){
   soft=on;
   controls.querySelector('#rainSoft').setAttribute('aria-pressed',soft);
   controls.querySelector('#rainGrid').setAttribute('aria-pressed',!soft);
   if(frame)present(frame,false)
 }
 controls.querySelector('#rainSoft').onclick=()=>style(true);
 controls.querySelector('#rainGrid').onclick=()=>style(false);
 const timeline=document.createElement('div');
 timeline.className='rainClock';timeline.hidden=true;
 panel.querySelector('#satRange').parentNode.after(timeline);
 function times(frames,index){
   timeline.replaceChildren();
   for(const [i,f] of frames.entries()){
     const b=document.createElement('button');
     const hour=new Date(f.t).toLocaleTimeString('es-EC',{timeZone:'America/Guayaquil',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
     b.textContent=hour;b.title='Ver intervalo de las '+hour;
     b.setAttribute('aria-pressed',i===index);
     b.onclick=()=>{const r=panel.querySelector('#satRange');r.value=i;r.oninput();timeline.children[i]?.focus({preventScroll:true})};
     timeline.append(b)
   }
 }
 function start(){
  timeline.hidden=false;timeline.replaceChildren();
  saved={center:map.getCenter(),zoom:map.getZoom()};
  point=centro;dom.classList.add('rainMap');panel.classList.add('rainPanel');
  controls.hidden=false;home.addTo(map);
  shadow.addTo(paint);lines.addTo(paint);
  L.marker(centro,{interactive:false,keyboard:false,icon:L.divIcon({className:'rainCity',html:'<i></i><span>Riobamba</span>',iconAnchor:[6,6]})}).addTo(paint);
  paint.addTo(map);site.addTo(map);
  map.on('click',pick).on('zoomend moveend',highlight);
  if(!current)regional();
  highlight();style(soft);inspect()
 }
 function reset(){
  if(!saved)return;
  const old=saved;saved=null;frame=null;clearBack();
  map.off('click',pick).off('zoomend moveend',highlight);
  paint.remove().clearLayers();site.remove().clearLayers();home.remove();
  dom.classList.remove('rainMap','rainFar','rainOutside');panel.classList.remove('rainPanel');
  controls.hidden=true;timeline.hidden=true;timeline.replaceChildren();
  polygons.setStyle(f=>({fillOpacity:.01,color:f.properties===current?'#fb2752':'#0e455a',opacity:1,weight:f.properties===current?3:1.5}));
  map.setView(old.center,old.zoom,{animate:false})
 }
 const cells=[[17,31],[18,31],[17,32],[18,32]];
 async function build(parts,t){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  for(const [i,blob]of parts.entries()){
   const bmp=await createImageBitmap(blob);
   try{
    if(bmp.width!==256||bmp.height!==256)throw Error('Tamaño IMERG');
    ctx.drawImage(bmp,(i%2)*256,Math.floor(i/2)*256)
   }finally{bmp.close()}
  }
  const image=ctx.getImageData(0,0,512,512),p=image.data,values=new Uint8Array(512*512);
  for(let k=0;k<p.length;k+=4){
   if(!p[k+3])continue;
   const cat=lookup.get(p[k]*65536+p[k+1]*256+p[k+2]);
   if(!cat)throw Error('Escala IMERG desconocida');
   values[k/4]=cat;
   p.set(rgb[cat-1],k)
  }
  ctx.putImageData(image,0,0);
  const smooth=document.createElement('canvas');smooth.width=smooth.height=512;
  const sc=smooth.getContext('2d');// Suavizar la representación al unir las cuatro teselas. Nunca consultar este lienzo.
  sc.filter='blur(2.5px)';sc.drawImage(canvas,0,0);
  const display=sc.getImageData(0,0,512,512),pixels=display.data;
  for(let i=3;i<pixels.length;i+=4){
   const a=pixels[i]/255;
   pixels[i]=Math.round(255*a*a*(3-2*a))
  }
  sc.putImageData(display,0,0);
  const overlay=(c,cls)=>L.imageOverlay(c.toDataURL(),bounds,{pane:'satWeather',className:'rainFrame '+cls});
  return {t,values,raw:overlay(canvas,'rainRaw'),smooth:overlay(smooth,'rainSmooth'),layers:[],urls:[]}
 }
 return {start,reset,build,present,cells,highlight,times}
}
