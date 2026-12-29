'use strict';
// NOAA GOES-19 ABI-L2-CMIPF M6C13. Full disk, sweep x, longitude -75°.
// Only supported layout: 5424², 226² shuffled chunks, CMI 12 bits, DQF 8 bits.
const goes13=(()=>{
 const side=226,n=side*side,rad=Math.PI/180;
 function pixel(lat,lon){
   const phi=lat*rad,lambda=(lon+75)*rad;
   const a=6378137,b=6356752.31414,e=1-(b/a)**2;
   const normal=a/Math.sqrt(1-e*Math.sin(phi)**2),r=normal*Math.cos(phi);
   const x=35786023+a-r*Math.cos(lambda),y=r*Math.sin(lambda),z=normal*(1-e)*Math.sin(phi);
   return [Math.round((.15184399485588074+Math.atan2(y,Math.hypot(x,z)))/.000056000000768108293),
           Math.round((.15184399485588074-Math.atan2(z,x))/.000056000000768108293)]
 }
 function mesh(map){
   const zoom=map.getMinZoom(),size=map.getSize();
   const center=map.project([-1.75,-78.125],zoom),half=size.divideBy(2).add([12,12]);
   const nw=map.unproject(center.subtract(half),zoom),se=map.unproject(center.add(half),zoom);
   const w=Math.ceil((se.lng-nw.lng)*56),h=Math.ceil((nw.lat-se.lat)*56);
   if(w*h>2400000||w<1||h<1)throw Error('Extensión ABI');
   const indices=new Int32Array(w*h),blocks=new Set();
   const lon=Array.from({length:w},(_,i)=>nw.lng+(i+.5)*(se.lng-nw.lng)/w);
   for(let j=0;j<h;j++){
     const lat=map.unproject([center.x,center.y+half.y*(2*(j+.5)/h-1)],zoom).lat;
     for(let i=0;i<w;i++){
       const [x,y]=pixel(lat,lon[i]);
       if(x<0||y<0||x>=5424||y>=5424)throw Error('Fuera de disco');
       const k=Math.floor(y/side)*24+Math.floor(x/side);
       indices[j*w+i]=k*n+y%side*side+x%side;blocks.add(k)
     }
   }
   return {w,h,indices,blocks,bounds:[nw,se]}
 }
 async function decode(read,lib,blocks){
   const head=await read(0,131072),file=new lib.File(head,'cmip.nc'),cache=new Map();
   function tree(at){
     if(!Number.isSafeInteger(at)||at<0||at>90000000)throw Error('Índice ABI');
     if(at+2616<=head.byteLength)return new DataView(head,at,2616);
     if(!cache.has(at))cache.set(at,read(at,2616).then(buf=>new DataView(buf)));
     return cache.get(at)
   }
   async function locate(obj,k,key){
     const row=Math.floor(k/24)*side,col=k%24*side;
     let addr=obj._dataobjects._chunk_address;
     for(let depth=0;depth<4;depth++){
       const d=await tree(addr);
       if(d.getUint32(0)!==0x54524545||d.getUint8(4)!==1)throw Error('Árbol ABI');
       const count=d.getUint16(6,true),level=d.getUint8(5);let pos;
       if(count>64)throw Error('Ramas ABI');
       for(let j=0;j<count;j++){
         const at=24+40*j,y=Number(d.getBigUint64(at+8,true)),x=Number(d.getBigUint64(at+16,true));
         if(y>row||(y===row&&x>col))break;
         if(level||(y===row&&x===col))pos=at
       }
       if(!pos)throw Error('Bloque ausente');
       addr=Number(d.getBigUint64(pos+32,true));
       if(level)continue;
       const len=d.getUint32(pos,true);
       if(d.getUint32(pos+4,true)||!len||len>2*n+2048||addr<0||addr+len>90000000)throw Error('Formato ABI');
       return {k,key,addr,len}
     }
     throw Error('Profundidad ABI')
   }
   const parts=[];
   for(const key of ['CMI','DQF']){
     const obj=file.get(key);
     if(obj.shape.join()!=='5424,5424'||obj._dataobjects.chunks.join()!=='226,226')throw Error('Malla ABI');
     for(const k of blocks)parts.push(locate(obj,k,key))
   }
   const groups=[];
   for(const p of (await Promise.all(parts)).sort((a,b)=>a.addr-b.addr)){
     let g=groups.at(-1);
     if(!g||p.addr-g.end>12000||p.addr+p.len-g.start>700000){
       g={start:p.addr,end:p.addr,list:[]};groups.push(g)
     }
     g.end=p.addr+p.len;g.list.push(p)
   }
   const result={CMI:[],DQF:[]};
   async function worker(){
     while(groups.length){
       const g=groups.shift(),buf=await read(g.start,g.end-g.start);
       for(const p of g.list){
         const stream=new Blob([new Uint8Array(buf,p.addr-g.start,p.len)]).stream().pipeThrough(new DecompressionStream('deflate'));
         const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
         if(bytes.length!==n*(p.key==='CMI'?2:1))throw Error('Descompresión ABI');
         result[p.key][p.k]=bytes
       }
     }
   }
   await Promise.all([worker(),worker(),worker(),worker()]);
   return result
 }
 // CMI scale and offset from NOAA full-disk CMIPF G19 channel 13 metadata.
 function temp(raw){return raw*0.06145332008600235+89.62-273.15}
 // NASA GIBS https://gibs.earthdata.nasa.gov/colormaps/v1.3/Clean_Longwave_Infrared_Window_Band.xml
 // Upper-inclusive Celsius intervals, unmodified RGB. Clamp outside legend.
 const stops=[
  [-91.1,255,255,255],[-90.1,127,0,127],[-89.1,140,13,135],[-88.1,153,25,142],[-87.1,165,38,150],[-86.1,178,51,157],
  [-85.1,191,64,165],[-84.1,204,76,173],[-83.1,217,89,180],[-82.1,229,102,188],[-81.1,242,114,195],[-80.1,255,127,203],
  [-79.1,230,230,230],[-78.1,204,204,204],[-77.1,177,177,177],[-76.1,155,155,155],[-75.1,129,129,129],[-74.1,102,102,102],
  [-73.1,76,76,76],[-72.1,54,54,54],[-71.1,27,27,27],[-70.1,5,5,5],[-69.1,26,0,0],[-68.1,51,0,0],
  [-67.1,77,0,0],[-66.1,102,0,0],[-65.1,128,0,0],[-64.1,153,0,0],[-63.1,179,0,0],[-62.1,204,0,0],
  [-61.1,230,0,0],[-60.1,255,0,0],[-59.1,255,26,0],[-58.1,255,51,0],[-57.1,255,77,0],[-56.1,255,102,0],
  [-55.1,255,128,0],[-54.1,255,153,0],[-53.1,255,179,0],[-52.1,255,204,0],[-51.1,255,230,0],[-50.1,255,255,0],
  [-49.1,230,255,0],[-48.1,204,255,0],[-47.1,179,255,0],[-46.1,153,255,0],[-45.1,128,255,0],[-44.1,102,255,0],
  [-43.1,77,255,0],[-42.1,51,255,0],[-41.1,26,255,0],[-40.1,0,255,0],[-39.1,0,234,10],[-38.1,0,212,19],
  [-37.1,0,191,29],[-36.1,0,170,38],[-35.1,0,149,48],[-34.1,0,128,58],[-33.1,0,106,67],[-32.1,0,85,77],
  [-31.1,0,64,86],[-30.6,0,42,96],[-30.1,0,21,105],[-29.6,0,0,115],[-29.1,0,0,125],[-28.6,0,13,122],
  [-28.1,0,26,129],[-27.6,0,38,136],[-27.1,0,51,143],[-26.6,0,64,150],[-26.1,0,76,157],[-25.6,0,89,164],
  [-25.1,0,102,171],[-24.6,0,115,178],[-24.1,0,128,185],[-23.6,0,140,192],[-23.1,0,153,199],[-22.6,0,166,206],
  [-22.1,0,178,213],[-21.6,0,191,220],[-21.1,0,204,227],[-20.6,0,217,234],[-20.1,0,230,241],[-19.6,0,242,248],
  [-19.1,0,255,255],[-18.6,197,197,197],[-18.1,196,196,196],[-17.6,194,194,194],[-17.1,193,193,193],[-16.6,192,192,192],
  [-16.1,191,191,191],[-15.6,189,189,189],[-15.1,188,188,188],[-14.6,187,187,187],[-14.1,185,185,185],[-13.6,184,184,184],
  [-13.1,183,183,183],[-12.6,181,181,181],[-12.1,180,180,180],[-11.6,179,179,179],[-11.1,178,178,178],[-10.6,176,176,176],
  [-10.1,175,175,175],[-9.6,174,174,174],[-9.1,172,172,172],[-8.6,171,171,171],[-8.1,170,170,170],[-7.6,169,169,169],
  [-7.1,167,167,167],[-6.6,166,166,166],[-6.1,165,165,165],[-5.6,163,163,163],[-5.1,162,162,162],[-4.6,161,161,161],
  [-4.1,159,159,159],[-3.6,158,158,158],[-3.1,157,157,157],[-2.6,156,156,156],[-2.1,154,154,154],[-1.6,153,153,153],
  [-1.1,152,152,152],[-0.6,150,150,150],[-0.1,149,149,149],[0.4,148,148,148],[0.9,147,147,147],[1.4,145,145,145],
  [1.9,144,144,144],[2.4,143,143,143],[2.9,141,141,141],[3.4,140,140,140],[3.9,139,139,139],[4.4,138,138,138],
  [4.9,136,136,136],[5.4,135,135,135],[5.9,134,134,134],[6.4,132,132,132],[6.9,131,131,131],[7.4,130,130,130],
  [7.9,128,128,128],[8.4,127,127,127],[8.9,126,126,126],[9.4,125,125,125],[9.9,123,123,123],[10.4,122,122,122],
  [10.9,121,121,121],[11.4,119,119,119],[11.9,118,118,118],[12.4,117,117,117],[12.9,116,116,116],[13.4,114,114,114],
  [13.9,113,113,113],[14.4,112,112,112],[14.9,110,110,110],[15.4,109,109,109],[15.9,108,108,108],[16.4,106,106,106],
  [16.9,105,105,105],[17.4,104,104,104],[17.9,103,103,103],[18.4,101,101,101],[18.9,100,100,100],[19.4,99,99,99],
  [19.9,97,97,97],[20.4,96,96,96],[20.9,95,95,95],[21.4,94,94,94],[21.9,92,92,92],[22.4,91,91,91],
  [22.9,90,90,90],[23.4,88,88,88],[23.9,87,87,87],[24.4,86,86,86],[24.9,84,84,84],[25.4,83,83,83],
  [25.9,82,82,82],[26.4,81,81,81],[26.9,79,79,79],[27.4,78,78,78],[27.9,77,77,77],[28.4,75,75,75],
  [28.9,74,74,74],[29.4,73,73,73],[29.9,72,72,72],[30.4,70,70,70],[30.9,69,69,69],[31.4,68,68,68],
  [31.9,66,66,66],[32.4,65,65,65],[32.9,64,64,64],[33.4,62,62,62],[33.9,61,61,61],[34.4,60,60,60],
  [34.9,59,59,59],[35.4,57,57,57],[35.9,56,56,56],[36.4,55,55,55],[36.9,53,53,53],[37.4,52,52,52],
  [37.9,51,51,51],[38.4,50,50,50],[38.9,48,48,48],[39.4,47,47,47],[39.9,46,46,46],[40.4,44,44,44],
  [40.9,43,43,43],[41.4,42,42,42],[41.9,41,41,41],[42.4,39,39,39],[42.9,38,38,38],[43.4,37,37,37],
  [43.9,35,35,35],[44.4,34,34,34],[44.9,33,33,33],[45.4,31,31,31],[45.9,30,30,30],[46.4,29,29,29],
  [46.9,28,28,28],[47.4,26,26,26],[47.9,25,25,25],[48.4,24,24,24],[48.9,22,22,22],[49.4,21,21,21],
  [49.9,20,20,20],[50.4,19,19,19],[50.9,17,17,17],[51.4,16,16,16],[51.9,15,15,15],[52.4,13,13,13],
  [52.9,12,12,12],[53.4,11,11,11],[53.9,9,9,9],[54.4,8,8,8],[54.9,7,7,7],[55.4,6,6,6],
  [55.9,4,4,4],[56.4,3,3,3],[56.9,2,2,2],[999,1,1,1]
 ];
 const palette=Array.from({length:4096},(_,raw)=>{
   const t=temp(raw);
   return stops.find(([upper])=>t<=upper).slice(1)
 });
 async function render(m,read,lib){
   const {CMI,DQF}=await decode(read,lib,m.blocks);
   const canvas=document.createElement('canvas');canvas.width=m.w;canvas.height=m.h;
   const ctx=canvas.getContext('2d'),image=ctx.createImageData(m.w,m.h),rgba=image.data;
   let valid=0;
   for(let i=0;i<m.indices.length;i++){
     const v=m.indices[i],k=Math.floor(v/n),j=v%n;
     if(DQF[k][j]!==0)continue;
     const c=CMI[k],raw=c[j]+256*c[j+n];if(raw>4095)continue;
     const rgb=palette[raw];rgba[4*i]=rgb[0];rgba[4*i+1]=rgb[1];rgba[4*i+2]=rgb[2];rgba[4*i+3]=255;valid++
   }
   if(valid<m.indices.length*.95)throw Error('Cobertura insuficiente');
   ctx.putImageData(image,0,0);
   return new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('Imagen ABI')),'image/png'))
 }
 return {pixel,mesh,decode,render,temp,stops}
})();

if(typeof module!=='undefined')module.exports=goes13;
