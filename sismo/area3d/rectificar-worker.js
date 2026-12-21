// Project supported facade walls and rectify connected photographic charts.
import {repairOrangeRoof} from './reparar-techo-naranja.js?v=1';
import {straightenRoofs} from './rectificar-techos.js?v=2';

let reference;
self.onmessage=({data})=>{
 if(data.type==='init'){reference=data.reference;return;}
 try{
  const result=rectify(data.buffer,data.options,reference);
  self.postMessage({id:data.id,buffer:result},[result]);
 }catch(error){self.postMessage({id:data.id,error:String(error)});}
};

function solve(matrix,values){
 const a=matrix.map((row,i)=>[...row,values[i]]);
 for(let i=0;i<3;i++){
  let pivot=i;
  for(let j=i+1;j<3;j++)if(Math.abs(a[j][i])>Math.abs(a[pivot][i]))pivot=j;
  if(Math.abs(a[pivot][i])<1e-9)return null;
  [a[i],a[pivot]]=[a[pivot],a[i]];
  const scale=a[i][i];
  for(let k=i;k<4;k++)a[i][k]/=scale;
  for(let j=0;j<3;j++)if(j!==i){const f=a[j][i];for(let k=i;k<4;k++)a[j][k]-=f*a[i][k];}
 }
 return a.map(row=>row[3]);
}
function cross(a,b,c){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
 return [y*w-z*v,z*u-x*w,x*v-y*u];
}
export function rectify(buffer,options,ref){
 const {stride,three=false,offset=[0,0,0]}=options,a=new Float32Array(buffer),count=a.length/stride;
 const original=new Float32Array(count*3),edgeIds=new Uint32Array(count),moves=new Float32Array(count*2);
 const {west,north,width,height,grid,planes,rows}=ref;
 const position=i=>original.subarray(i*3,i*3+3);
 const current=i=>{
  const k=i*stride;
  return three?[a[k]+offset[0],-a[k+2]+offset[1],a[k+1]+offset[2]]:[a[k],a[k+1],a[k+2]];
 };
 const key=i=>{const k=i*3;return Math.round(original[k]*1000)+'/'+Math.round(original[k+1]*1000)+'/'+Math.round(original[k+2]*1000);};
 // Inspect the surface before moving it. Creases shared with roofs or a
 // different wall plane are anchors, including at duplicated UV vertices.
 for(let i=0;i<count;i++)original.set(current(i),i*3);
 const anchors=new Set(),eligible=new Uint32Array(count),wallEdges=new Map();
 for(let i=0;i<count;i+=3){
  const p=position(i),b=position(i+1),c=position(i+2);
  const x=(p[0]+b[0]+c[0])/3,y=(p[1]+b[1]+c[1])/3;
  const col=Math.floor(x-west),row=Math.floor(north-y);
  const edge=col>=0&&row>=0&&col<width&&row<height?grid[row*width+col]:0;
  const normal=cross(p,b,c),area=Math.hypot(...normal);
  const plane=planes[edge-1];
  const wall=plane&&area>1e-6&&Math.abs(normal[2])<.62*area&&Math.abs(normal[0]*plane[1]+normal[1]*plane[2])>.69*area;
  for(let j=i;j<i+3;j++){
   if(wall){
    eligible[j]=edge;
    const one=key(j),two=key(i+(j-i+1)%3),id=one<two?one+'|'+two:two+'|'+one;
    const side=wallEdges.get(id);
    if(side)side.count++;
    else wallEdges.set(id,{count:1,one,two});
   }else anchors.add(key(j));
  }
 }
 for(const {count,one,two} of wallEdges.values())if(count===1){anchors.add(one);anchors.add(two);}
 const vertexPlane=new Map();
 for(let i=0;i<count;i++){
  const edge=eligible[i];
  if(!edge)continue;
  const vertex=key(i),previous=vertexPlane.get(vertex);
  if(previous!==undefined&&previous!==edge)anchors.add(vertex);
  else vertexPlane.set(vertex,edge);
 }
 for(let i=0;i<count;i++){
  const k=i*stride,[x,y,z]=position(i);
  const vertex=key(i),edge=vertexPlane.get(vertex);
  if(!edge||anchors.has(vertex))continue;
  const [building,nx,ny,d,correction,strength]=planes[edge-1],base=rows[building-1];
  const above=z-base[1],distance=nx*x+ny*y-d-correction,roof=base[2];
  if(above<.75||above>base[2]+2.8||Math.abs(distance)>3.1)continue;
  const weight=Math.min(1,(above-.75)/1.1)*Math.min(1,(3.1-Math.abs(distance))/.8);
  const roofBlend=Math.max(.18,Math.min(1,(roof-above+.45)/1.3));
  const step=Math.max(-1.32,Math.min(1.32,distance*Math.min(.97,strength*1.3)*weight*roofBlend));
  a[k]-=nx*step;if(three)a[k+2]+=ny*step;else a[k+1]-=ny*step;
  edgeIds[i]=edge;moves[i*2]=nx*step;moves[i*2+1]=ny*step;
 }
 // Protect folds, sharp corners and very small faces from a plane projection.
 const protectedVertices=new Set();
 for(let i=0;i<count;i+=3){
  if(!edgeIds[i]&&!edgeIds[i+1]&&!edgeIds[i+2])continue;
  const before=cross(position(i),position(i+1),position(i+2)),after=cross(current(i),current(i+1),current(i+2));
  const b=Math.hypot(...before),c=Math.hypot(...after);
  if(b>.0001&&(c/b<.17||c/b>4||before.reduce((v,n,k)=>v+n*after[k],0)<.12*b*c)){
   protectedVertices.add(key(i));protectedVertices.add(key(i+1));protectedVertices.add(key(i+2));
  }
 }
 if(protectedVertices.size)for(let i=0;i<count;i++)if(edgeIds[i]&&protectedVertices.has(key(i))){
  const k=i*stride;a[k]+=moves[i*2];if(three)a[k+2]-=moves[i*2+1];else a[k+1]+=moves[i*2+1];
  edgeIds[i]=0;
 }
 // Connect only faces sharing a geometric vertex AND its original UV within
 // the same supported plane. This preserves seams between photographs.
 const roofByFace=three?null:straightenRoofs(a,stride,ref,key);
 const parents=new Int32Array(count/3).fill(-1),edgeByFace=new Uint32Array(count/3),seen=new Map();
 function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
 const chartKey=i=>key(i)+'/'+Math.round(a[i*stride+3]*65536)+'/'+Math.round(a[i*stride+4]*65536);
 for(let i=0;i<count;i+=3){
  const roof=roofByFace?.[i/3];
  const wall=eligible[i];
  const edge=roof?planes.length+roof:wall&&eligible[i+1]===wall&&eligible[i+2]===wall?wall:0;
  if(!edge)continue;
  const face=i/3;parents[face]=face;edgeByFace[face]=edge;
  for(let j=i;j<i+3;j++){
   const one=chartKey(j),two=chartKey(i+(j-i+1)%3);
   const k=edge+'/'+(one<two?one+'|'+two:two+'|'+one),other=seen.get(k);
   if(other!==undefined)parents[root(face)]=root(other);else seen.set(k,face);
  }
 }
 const charts=new Map();
 for(let i=0;i<parents.length;i++)if(parents[i]>=0){const r=root(i);if(!charts.has(r))charts.set(r,[]);charts.get(r).push(i);}
 for(const faces of charts.values()){
  if(faces.length<6)continue;
  const wall=planes[edgeByFace[faces[0]]-1],vertices=[],edges=new Map();
  for(const f of faces){
   for(let j=0;j<3;j++){
    const i=f*3+j,l=f*3+(j+1)%3,one=chartKey(i),two=chartKey(l);
    const k=one<two?one+'|'+two:two+'|'+one;
    const old=edges.get(k);if(old)old.count++;else edges.set(k,{count:1,one,two});
    vertices.push(i);
   }
  }
  const fixed=new Set();for(const {count,one,two} of edges.values())if(count===1){fixed.add(one);fixed.add(two);}
  const points=vertices.map(i=>{const p=current(i),k=i*stride;return wall?[-wall[2]*p[0]+wall[1]*p[1],p[2],a[k+3],a[k+4]]:[p[0],p[1],a[k+3],a[k+4]];});
  const center=points.reduce((v,p)=>[v[0]+p[0]/points.length,v[1]+p[1]/points.length],[0,0]);
  const matrix=Array.from({length:3},()=>[0,0,0]),u=[0,0,0],v=[0,0,0];
  for(const p of points){const x=[p[0]-center[0],p[1]-center[1],1];for(let i=0;i<3;i++){u[i]+=x[i]*p[2];v[i]+=x[i]*p[3];for(let j=0;j<3;j++)matrix[i][j]+=x[i]*x[j];}}
  const pu=solve(matrix,u),pv=solve(matrix,v);if(!pu||!pv)continue;
  const candidate=points.map((p,j)=>{
   if(fixed.has(chartKey(vertices[j])))return [p[2],p[3]];
   const x=p[0]-center[0],y=p[1]-center[1],du=pu[0]*x+pu[1]*y+pu[2]-p[2],dv=pv[0]*x+pv[1]*y+pv[2]-p[3];
   const magnitude=Math.hypot(du,dv),factor=magnitude>.035?.035/magnitude:1;
   return [p[2]+du*factor,p[3]+dv*factor];
  });
  const errors=points.map((p,j)=>Math.hypot(candidate[j][0]-p[2],candidate[j][1]-p[3])).sort((a,b)=>a-b);
  if(errors[Math.floor(errors.length*.8)]>.028)continue;
  const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  for(const factor of [.75,.4,.18]){
   const next=points.map((p,j)=>[p[2]+(candidate[j][0]-p[2])*factor,p[3]+(candidate[j][1]-p[3])*factor]);
   if(next.some(p=>p[0]<0||p[0]>1||p[1]<0||p[1]>1))continue;
   let safe=true;
   for(let j=0;j<next.length;j+=3){
    const old=area(points[j].slice(2),points[j+1].slice(2),points[j+2].slice(2));
    const changed=area(next[j],next[j+1],next[j+2]);
    if(Math.abs(old)>1e-10&&(changed/old<.5||changed/old>1.8)){safe=false;break;}
   }
   if(!safe)continue;
   for(let j=0;j<vertices.length;j++){const k=vertices[j]*stride;a[k+3]=next[j][0];a[k+4]=next[j][1];}
   break;
  }
 }
 if(!three&&options.orangeRoof)repairOrangeRoof(buffer,stride);
 return buffer;
}
