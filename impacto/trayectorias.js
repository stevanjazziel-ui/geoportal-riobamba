const sensor13=typeof module!=='undefined'?require('./goes13.js'):goes13;
'use strict';
// Cuadrícula local de 2 km. X aumenta al este, Y al sur.
const recorrido=(()=>{
 const N=101,lat=-1.650833,lon=-78.685214;
 const ll=(x,y)=>[lat-(y-50)*2/110.58,lon+(x-50)*2/111.27];
 const pixels=[],blocks=new Set();
 function mesh(){
   if(!pixels.length)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
     const [u,v]=sensor13.pixel(...ll(x,y)),k=Math.floor(v/226)*24+Math.floor(u/226);
     pixels.push([k,v%226*226+u%226]);blocks.add(k)
   }
   return blocks
 }
 async function field(read,lib){
   const {CMI,DQF}=await sensor13.decode(read,lib,mesh());
   return pixels.map(([k,j])=>{
     const raw=CMI[k][j]+256*CMI[k][j+226*226];
     return DQF[k][j]===0&&raw<=4095?Math.round(sensor13.temp(raw)*10)/10:null
   })
 }
 function mean(a,x,y,r=2){
   let sum=0,n=0;
   for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
     const v=a[j*N+i];if(v!=null){sum+=v;n++}
   }
   return n>=(2*r+1)**2*.85?sum/n:null
 }
 function match(a,b,x,y){
   // Comparar la textura en 30 km, buscando hasta 20 km por eje en 20 min.
   let best=null,rank=[];
   for(let dy=-10;dy<=10;dy++)for(let dx=-10;dx<=10;dx++){
     if(Math.hypot(dx,dy)>10||x+dx<7||x+dx>93||y+dy<7||y+dy>93)continue;
     let s=0,t=0,ss=0,tt=0,st=0,n=0;
     for(let v=-7;v<=7;v++)for(let u=-7;u<=7;u++){
       const i=(y+v)*N+x+u,p=a[i],q=b[i+dy*N+dx];
       if(p==null||q==null)continue;
       n++;s+=p;t+=q;ss+=p*p;tt+=q*q;st+=p*q
     }
     if(n<200)continue;
     const va=ss-s*s/n,vb=tt-t*t/n;
     if(Math.min(va,vb)<n*4)continue;
     const corr=(st-s*t/n)/Math.sqrt(va*vb);
     const point={x:x+dx,y:y+dy,dx,dy,corr};rank.push(point);
     if(!best||corr>best.corr)best=point
   }
   if(!best||best.corr<.65||Math.hypot(best.dx,best.dy)>=10)return null;
   if(rank.some(q=>Math.hypot(q.x-best.x,q.y-best.y)>=4&&q.corr>best.corr-.035))return null;
   return best
 }
 function detect(now,prev,older){
   const cold=[];
   for(let y=23;y<=77;y++)for(let x=23;x<=77;x++){
     if(Math.hypot(x-50,y-50)>27)continue;
     const t=mean(now,x,y);
     if(t!=null&&t<=-40)cold.push({x,y,t})
   }
   const found=[];
   for(const c of cold.sort((a,b)=>a.t-b.t)){
     if(found.some(q=>Math.hypot(q.x-c.x,q.y-c.y)<12))continue;
     if(cold.some(q=>q.t<c.t&&Math.abs(q.x-c.x)<=4&&Math.abs(q.y-c.y)<=4))continue;
     found.push(c);
     const a=match(now,prev,c.x,c.y),b=a&&match(prev,older,a.x,a.y);
     if(a&&b){
       const spread=Math.hypot(a.dx-b.dx,a.dy-b.dy);
       const temp=mean(older,b.x,b.y);
       if(spread<=4&&temp!=null){
         c.vx=-(a.dx+b.dx)/2;c.vy=-(a.dy+b.dy)/2;
         c.speed=6*Math.hypot(c.vx,c.vy);
         c.change=c.t-temp;c.spread=spread;
         c.prior=[ll(b.x,b.y),ll(a.x,a.y),ll(c.x,c.y)];
         c.quality=Math.min(a.corr,b.corr);
       }
     }
     if(found.length===6)break
   }
   return found.sort((a,b)=>Number(!!b.prior)-Number(!!a.prior)||a.t-b.t)
 }
 const predict=(c,min)=>ll(c.x+c.vx*min/20,c.y+c.vy*min/20);
 return {field,ll,N,detect,predict,mean}
})();


const parroquiasRuta=(()=>{
 function ring([y,x],points){
   let inside=false;
   for(let i=0,j=points.length-1;i<points.length;j=i++){
     const [xi,yi]=points[i],[xj,yj]=points[j];
     if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside
   }
   return inside
 }
 function crosses(pt,g){
   const polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
   return polys.some(p=>ring(pt,p[0])&&!p.slice(1).some(h=>ring(pt,h)))
 }
 return {crosses}
})();

if(typeof module!=='undefined')module.exports={...recorrido,...parroquiasRuta};
