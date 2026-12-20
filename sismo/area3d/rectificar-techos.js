function normal(a,b,c){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
 return [y*w-z*v,z*u-x*w,x*v-y*u];
}
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

// Roof planes were fitted to the finest source sectors and are shared by
// every level of detail. The original photographic charts stay in place.
export function straightenRoofs(data,stride,ref,key){
 const {west,north,width,height,footprints,rows,roofs}=ref;
 const count=data.length/stride,roofByFace=new Uint32Array(count/3);
 if(!roofs)return roofByFace;
 const vertices=new Map(),edges=new Map(),faces=[];
 const position=i=>data.subarray(i*stride,i*stride+3);
 for(let i=0;i<count;i+=3){
  const a=position(i),b=position(i+1),c=position(i+2);
  const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
  const col=Math.floor(x-west),row=Math.floor(north-y);
  if(col<0||col>=width||row<0||row>=height)continue;
  const building=footprints[row*width+col],models=roofs[building];
  if(!models)continue;
  const info=rows[building-1],n=normal(a,b,c),area=Math.hypot(...n);
  if(area<.0001||Math.abs(n[2])<area*.61||z<info[1]+1.55)continue;
  const dx=x-info[7],dy=y-info[8];
  let best=1.1,choice=-1,plane;
  for(const [j,candidate] of models.entries()){
   const [sx,sy,level,minX,minY,maxX,maxY]=candidate;
   if(dx<minX-1.4||dx>maxX+1.4||dy<minY-1.4||dy>maxY+1.4)continue;
   const tilt=Math.hypot(-n[0]/n[2]-sx,-n[1]/n[2]-sy);
   const error=Math.abs(z-sx*dx-sy*dy-level);
   const score=error+.31*tilt;
   if(tilt<1.0&&score<best){best=score;choice=j;plane=candidate;}
  }
  if(choice<0)continue;
  const id=building*8+choice,keys=[key(i),key(i+1),key(i+2)];
  roofByFace[i/3]=id;
  faces.push({i,n,area,keys});
  for(let j=0;j<3;j++){
   const k=i+j,[px,py,pz]=position(k),vertexKey=keys[j];
   const [sx,sy,level]=plane;
   const correction=clamp((level+sx*(px-info[7])+sy*(py-info[8])-pz)*.91,-.95,.95);
   const vertex=vertices.get(vertexKey);
   if(!vertex)vertices.set(vertexKey,{id,correction,offsets:[k]});
   else if(vertex.id===id)vertex.offsets.push(k);
   else vertex.id=0;
   const otherKey=keys[(j+1)%3],edgeKey=vertexKey<otherKey?vertexKey+'|'+otherKey:otherKey+'|'+vertexKey;
   const edge=edges.get(edgeKey);
   if(edge)edge.count++;
   else edges.set(edgeKey,{count:1,one:vertexKey,two:otherKey});
  }
 }
 const fixed=new Set();
 for(const {count,one,two} of edges.values())if(count===1){fixed.add(one);fixed.add(two);}
 for(let i=0;i<count;i+=3)if(!roofByFace[i/3]){
  for(let j=i;j<i+3;j++){const k=key(j);if(vertices.has(k))fixed.add(k);}
 }
 function delta(k){
  const candidate=vertices.get(k);
  return candidate?.id&&!fixed.has(k)?candidate.correction:0;
 }
 const protectedVertices=new Set();
 for(const {i,n,area,keys} of faces){
  const change=keys.map(delta);
  if(change.every(z=>Math.abs(z)<.018))continue;
  const next=change.map((z,j)=>{const p=position(i+j);return [p[0],p[1],p[2]+z];});
  const adjusted=normal(...next),length=Math.hypot(...adjusted);
  if(length>area*2.8||n.reduce((sum,x,j)=>sum+x*adjusted[j],0)<.64*length*area){
   for(const k of keys)protectedVertices.add(k);
  }
 }
 for(const [k,vertex] of vertices)if(vertex.id&&!fixed.has(k)&&!protectedVertices.has(k)){
  for(const i of vertex.offsets)data[i*stride+2]+=vertex.correction;
 }
 return roofByFace;
}
