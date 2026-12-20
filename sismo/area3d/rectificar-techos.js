const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const difference=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];

function normal(a,b,c){
 const [x,y,z]=difference(b,a),[u,v,w]=difference(c,a);
 return [y*w-z*v,z*u-x*w,x*v-y*u];
}

// Preserve roof ridges, eaves and UV seams. Correct only the interior of
// supported roof patches, moving colocated vertices together.
export function straightenRoofs(buffer,stride){
 const data=new Float32Array(buffer),vertices=new Map(),roofFaces=[];
 for(let f=0;f<data.length;f+=stride*3){
  const starts=[f,f+stride,f+stride*2];
  const keys=starts.map(i=>[0,1,2].map(k=>Math.round(data[i+k]*1000)).join('/'));
  const points=starts.map(i=>[data[i],data[i+1],data[i+2]]);
  const n=normal(...points),area=Math.hypot(...n);
  const building=data[f+7];
  const roof=building>=0&&Math.min(...starts.map(i=>data[i+6]))>.28&&area>.0001&&Math.abs(n[2])>.74*area;
  const face={keys,points,building,roof,n};
  if(roof)roofFaces.push(face);
  for(let j=0;j<3;j++){
   let vertex=vertices.get(keys[j]);
   if(!vertex){vertex={offsets:[],faces:[],fixed:false};vertices.set(keys[j],vertex);}
   vertex.offsets.push(starts[j]);
   if(roof)vertex.faces.push(face);
   else vertex.fixed=true;
  }
 }
 const corrections=new Map();
 for(const [key,vertex] of vertices){
  if(vertex.fixed||vertex.faces.length<3)continue;
  const center=vertex.faces[0],building=center.building,base=center.points[center.keys.indexOf(key)];
  if(vertex.faces.some(f=>f.building!==building))continue;
  const support=new Set();
  for(const face of vertex.faces)for(const k of face.keys){
   for(const neighbor of vertices.get(k).faces)if(neighbor.building===building&&!neighbor.keys.includes(key))support.add(neighbor);
  }
  const estimates=[];
  for(const candidate of support){
   const anchor=candidate.points[0],delta=difference(base,anchor),n=candidate.n;
   if(Math.hypot(delta[0],delta[1])>3.2)continue;
   const z=anchor[2]-(n[0]*delta[0]+n[1]*delta[1])/n[2];
   if(Math.abs(z-base[2])<1.3)estimates.push({z,slope:[n[0]/n[2],n[1]/n[2]]});
  }
  if(estimates.length<5)continue;
  estimates.sort((a,b)=>a.z-b.z);
  const median=estimates[estimates.length>>1];
  const consistent=estimates.filter(({z,slope})=>Math.abs(z-median.z)<.24&&Math.hypot(slope[0]-median.slope[0],slope[1]-median.slope[1])<.23);
  if(consistent.length<Math.max(5,estimates.length*.75))continue;
  const target=consistent.reduce((sum,{z})=>sum+z,0)/consistent.length;
  const correction=Math.max(-.8,Math.min(.8,(target-base[2])*.86));
  if(Math.abs(correction)>.025)corrections.set(key,correction);
 }
 const protectedKeys=new Set();
 for(const {keys,points,n} of roofFaces){
  if(!keys.some(key=>corrections.has(key)))continue;
  const after=normal(...points.map(([x,y,z],i)=>[x,y,z+(corrections.get(keys[i])??0)]));
  if(dot(n,after)<.54*Math.hypot(...n)*Math.hypot(...after))for(const key of keys)protectedKeys.add(key);
 }
 for(const [key,dz] of corrections)if(!protectedKeys.has(key)){
  for(const offset of vertices.get(key).offsets)data[offset+2]+=dz;
 }
}
