export async function pilotCut(read=fetch){
 const [response,index]=await Promise.all([read('datos/k-enie-piloto.json'),read('datos/k-enie-indice.json')]);
 if(!index.ok)throw Error('No se pudo cargar el índice de K y Ñ.');
 const {nodes,groups}=await index.json();
 if(!response.ok)throw Error('No se pudo cargar el límite de las plataformas K y Ñ.');
 const {rings,bounds}=await response.json();
 const [west,south,east,north]=bounds[0],width=east-west,height=north-south;
 // Row zero corresponds to the southern edge, like the typed-array simulation atlases.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';
 for(const poly of rings){
  ctx.beginPath();
  for(const ring of poly){
   for(const [i,[x,y]] of ring.entries())ctx[i?'lineTo':'moveTo']((x-west)*2048/width,(y-south)*2048/height);
   ctx.closePath();
  }
  ctx.fill('evenodd');
 }
 const pixels=new Uint8Array(ctx.getImageData(0,0,2048,2048).data.buffer);
 function inside(x,y){
  const i=Math.floor((x-west)*2048/width),j=Math.floor((y-south)*2048/height);
  return i>=0&&i<2048&&j>=0&&j<2048&&pixels[4*(j*2048+i)+3]>127;
 }
 const vertex=`v_platformUV=(vsInput.attributes.positionMC.xy-vec2(${west},${south}))/vec2(${width},${height});`;
 const fragment=`if(any(lessThan(v_platformUV,vec2(0.0)))||any(greaterThan(v_platformUV,vec2(1.0)))||texture(u_platformMask,v_platformUV).a<.5)discard;`;
 function configure($,focus){
  document.title='Riobamba · Piloto K y Ñ';
  document.querySelector('header strong').textContent='RIOBAMBA / PILOTO K Y Ñ';
  document.querySelector('header strong + span').textContent='Fotogrametría original · Sismos hipotéticos';
  document.querySelector('.intro h1').textContent='Plataformas K y Ñ';
  document.querySelector('.intro p').textContent='La malla cubre toda la K y 29,6 ha de la Ñ. Acércate para ver las fachadas fotografiadas.';
  for(const node of document.querySelectorAll('aside > section:has(a[href="./mesa/"]),aside > section:has(a[href="../edificios/"]),aside > section:has(a[href="../manzana/"]),aside > section:has(#sector-grid),aside > section:has(#basemap),#damage-export,#damage-summary,#coverage'))node.style.display='none';
  const card=document.querySelector('poblacion-piloto');
  if(card){
   const note=document.createElement('p');note.className='small';
   note.textContent='K y Ñ parcial · Residentes de manzanas completas con eventos dentro del recorte.';card.before(note);
  }
  $('viewport').setAttribute('aria-label','Malla fotográfica de K y la parte cubierta de Ñ');
  $('overview').textContent='K y Ñ';
  $('regional').textContent='Fachada K';$('regional').onclick=()=>focus(1);
  $('pilot').textContent='Fachada Ñ';$('pilot').onclick=()=>focus(2);
  $('extent-badge').textContent='K · Ñ PARCIAL';
 }
 return {rings,pixels,inside,bounds,vertex,fragment,configure,tiles:new Set(nodes),groups:new Set(groups)};
}
