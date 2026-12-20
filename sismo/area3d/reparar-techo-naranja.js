const center=[531.7,14.5,15];
export const orangeRoofView={center,range:35,pitch:-29,heading:205};
const clamp=(value,lo=0,hi=1)=>Math.max(lo,Math.min(hi,value));

// Surveyed in the source mesh's local ENU coordinates. The orange upper
// roof, the lower roof and the white street facade have independent planes.
function correctedPoint(x,y,z){
 const t=-.82*(x-532)+.572*(y-16.4);
 const d=.572*(x-532)+.82*(y-16.4);
 const facade=clamp((2.65-Math.abs(t))/.6)*clamp((1.15-Math.abs(d))/.5)*
  clamp((z-10.7)/1.1)*clamp((17.0-z)/.48);
 if(facade>.02){
  const correction=facade*clamp(d-.015,-.9,.9);
  const parapet=facade*clamp((z-15.7)/.43)*clamp((.63-Math.abs(d))/.28);
  return [x-.572*correction,y-.82*correction,z+parapet*clamp(16.42-z,-.41,.41)];
 }
 const u=.82*(x-530.3)-.572*(y-13.45);
 const v=.572*(x-530.3)+.82*(y-13.45);
 const roof=clamp((2.45-Math.abs(u))/.44)*clamp((2.16-Math.abs(v))/.43)*
  clamp((z-16.75)/.68)*clamp((18.68-z)/.38);
 if(roof>.02){
  const plane=18.13+.038*(x-530.3)-.045*(y-13.45);
  return [x,y,z+roof*clamp(plane-z,-.68,.68)];
 }
 const lower=clamp((1.45-Math.abs(x-534.67))/.36)*clamp((1.95-Math.abs(y-12.8))/.38)*
  clamp((z-12.15)/.45)*clamp((14.28-z)/.35);
 const plane=13.38-.2*(y-12.8);
 return [x,y,z+lower*clamp(plane-z,-.47,.47)];
}
function normal(a,b,c){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
 return [y*w-z*v,z*u-x*w,x*v-y*u];
}

export function repairOrangeRoof(buffer,stride){
 const data=new Float32Array(buffer);
 const pending=new Map(),fixed=new Set();
 const key=p=>p.map(value=>Math.round(value*1000)).join('/');
 for(let i=0;i<data.length;i+=stride*3){
  const offsets=[i,i+stride,i+stride*2];
  if(!offsets.some(k=>Math.abs(data[k]-center[0])<6&&Math.abs(data[k+1]-center[1])<6))continue;
  const old=offsets.map(k=>[data[k],data[k+1],data[k+2]]);
  const next=old.map(p=>correctedPoint(...p));
  if(next.every((p,j)=>p.every((value,k)=>value===old[j][k])))continue;
  const a=normal(...old),b=normal(...next),area=Math.hypot(...a),changed=Math.hypot(...b);
  if(area>.0001&&(changed<area*.23||changed>area*3.8||a.reduce((sum,n,j)=>sum+n*b[j],0)<.22*area*changed)){
   for(const p of old)fixed.add(key(p));
   continue;
  }
  for(let j=0;j<3;j++)pending.set(offsets[j],[key(old[j]),next[j]]);
 }
 for(const [offset,[id,position]] of pending)if(!fixed.has(id))data.set(position,offset);
}
