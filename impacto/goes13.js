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
 const stops=[[-90,255,255,255],[-80,40,0,50],[-70,165,0,25],[-60,255,56,12],[-50,255,236,23],[-40,20,202,82],[-30,0,195,244],[-20,42,86,145],[-19,248,248,248],[5,150,150,150],[35,38,38,38]];
 const palette=Array.from({length:4096},(_,raw)=>{
   const t=temp(raw),i=stops.findIndex(s=>s[0]>=t);
   if(i<=0)return (i===0?stops[0]:stops.at(-1)).slice(1);
   const a=stops[i-1],b=stops[i];
   return a.slice(1).map((v,j)=>Math.round(v+(b[j+1]-v)*(t-a[0])/(b[0]-a[0])))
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
