// Remap the existing photographic coordinates, leaving positions, floors and
// destruction IDs tied to the six vertices of each original panel.
function interior(knots,start,end){
 return [start,...knots.filter(v=>v>start+.01&&v<end-.01),end];
}
function interval(knots,x){
 let i=1;
 while(i<knots.length-1&&knots[i]<x)i++;
 return [i-1,Math.max(0,Math.min(1,(x-knots[i-1])/(knots[i]-knots[i-1])))];
}
function panel(source,offset,chart,width,height,out,dst){
 const [, ,x0,y0,levels,columns,offsets,vertical]=chart;
 const u=k=>source[offset+k+3]*width-.5-x0;
 const v=k=>source[offset+k+4]*height-.5-y0;
 const left=u(0),right=u(8),top=v(16),bottom=v(0);
 // G26 / chart 310. The obstruction is baked into the original image too.
 // Reconstruct only the hidden spans from the same storey's unobstructed bay.
 const blue=source[offset+7]===9907&&x0===8&&y0===443&&width===2016&&height===1984;
 const cuts=(values,extra)=>blue?[...new Set([...values,...extra])].sort((a,b)=>a-b):values;
 const xs=interior(cuts(vertical?levels:columns,[25,37,49,62,78,89,108,112]),left,right);
 const ys=interior(cuts(vertical?columns:levels,[72,85,96,117,137,166,172,211,236]),top,bottom);
 if(!(right>left)||bottom<top){if(out)out.set(source.subarray(offset,offset+48),dst);return dst+48;}
 if(!out)return dst+(xs.length-1)*(ys.length-1)*48;
 const point=(x,y,side)=>{
  const a=(x-left)/(right-left);
  const b=bottom-top>.001?(bottom-y)/(bottom-top):side;
  const values=[];
  for(let k=0;k<8;k++){
   const i=offset+k;
   if(k===5||k===7){values.push(source[i]);continue;}
   const lower=source[i]+a*(source[i+8]-source[i]);
   const upper=source[i+40]+a*(source[i+16]-source[i+40]);
   values.push(lower+b*(upper-lower));
  }
  const [c,t]=interval(columns,vertical?y:x),[j,f]=interval(levels,vertical?x:y);
  const delta=row=>row?row[c]*(1-t)+row[c+1]*t:0;
  const shift=delta(offsets[j-1])*(1-f)+delta(offsets[j])*f;
  if(vertical)values[3]=(x+x0+.5+shift)/width;
  else values[4]=(y+y0+.5+shift)/height;
  return values;
 };
 for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
  const p=point(xs[i-1],ys[j],0),q=point(xs[i],ys[j],0);
  const r=point(xs[i],ys[j-1],1),s=point(xs[i-1],ys[j-1],1);
  if(blue){
   const cx=(xs[i-1]+xs[i])/2,cy=(ys[j-1]+ys[j])/2;
   const start=cy<85?62:cy<96?49:cy<117?37:25;
   if(cy>=72&&cy<236&&cx>=start&&cx<108){
    // Split at the occlusion boundary so UVs never interpolate across the bad area.
    const sample=(vertex,px,py)=>{
     const donor=112+(108-px)*.87;
     const [c,t]=interval(columns,donor),[k,f]=interval(levels,py);
     const delta=row=>row?row[c]*(1-t)+row[c+1]*t:0;
     vertex[3]=(x0+.5+donor)/width;
     vertex[4]=(y0+.5+py+delta(offsets[k-1])*(1-f)+delta(offsets[k])*f)/height;
    };
    sample(p,xs[i-1],ys[j]);sample(q,xs[i],ys[j]);
    sample(r,xs[i],ys[j-1]);sample(s,xs[i-1],ys[j-1]);
   }
  }
  for(const vertex of [p,q,r,p,r,s]){out.set(vertex,dst);dst+=8;}
 }
 return dst;
}
// The return between glass and parapet has physical depth but was
// sampling just one texture row. Sample the narrow strip on the wall
// side of the seam, preserving every original panel ID.
export function mapReturns(buffer){
 const a=new Float32Array(buffer);
 for(let i=0;i+47<a.length;i+=48){
  if(Math.abs(a[i+4]-a[i+20])>1e-7||Math.abs(a[i+2]-a[i+18])>1e-5)continue;
  const depth=Math.hypot(a[i+16]-a[i+8],a[i+17]-a[i+9]);
  if(depth<.01||depth>.21)continue;
  const next=i+48;
  if(next+47>=a.length||a[next+7]!==a[i+7]||Math.abs(a[next+4]-a[i+4])>1e-6)continue;
  const dz=a[next+18]-a[next+2],span=a[next+4]-a[next+20];
  if(dz<=0||span<=0)continue;
  const dv=Math.min(a[next+4],depth*span/dz);
  for(const k of [20,36,44])a[i+k]-=dv;
 }
 return buffer;
}
export function alignFacade(buffer,gltf,patches){
 mapReturns(buffer);
 if(!patches)return buffer;
 const [width,height,charts]=patches,source=new Float32Array(buffer);
 function write(out){
  let cursor=0,dst=0;
  for(const chart of charts){
   const [start,end]=chart;
   if(out)out.set(source.subarray(cursor,start*48),dst);
   dst+=start*48-cursor;
   for(cursor=start*48;cursor<end*48;cursor+=48)dst=panel(source,cursor,chart,width,height,out,dst);
  }
  if(out)out.set(source.subarray(cursor),dst);
  return dst+source.length-cursor;
 }
 const out=new Float32Array(write(null));
 write(out);
 gltf.buffers[0].byteLength=gltf.bufferViews[0].byteLength=out.byteLength;
 for(const accessor of gltf.accessors)accessor.count=out.length/8;
 return out.buffer;
}
