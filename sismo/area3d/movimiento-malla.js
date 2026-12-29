// Relative motion is zero at grade and reaches the last storey at roof height.
export function floorLevel(profile,above,height){
 const floors=Math.floor(profile/3)+1;
 return floors*Math.max(0,Math.min(1,above/Math.max(1,height)));
}

function matchesRoof(planes,row,x,y,z){
 if(!planes)return false;
 const dx=x-row[7],dy=y-row[8];
 return planes.some(([sx,sy,level,minX,minY,maxX,maxY])=>
  dx>=minX-1.3&&dx<=maxX+1.3&&dy>=minY-1.3&&dy<=maxY+1.3&&
  Math.abs(z-(sx*dx+sy*dy+level))<.55);
}

export function assignInferredMotion(buffer,structureIds,inferredMesh,parcelCount,facadeReference){
 if(!inferredMesh)return buffer;
 const {grid,rows,west,north,width,height,fringe,edgeGrid,planes}=inferredMesh;
 const a=new Float32Array(buffer);
 function footprintAt(x,y){
  const col=Math.floor(x-west),row=Math.floor(north-y);
  return col>=0&&row>=0&&col<width&&row<height?grid[row*width+col]:0;
 }
 for(let i=0;i<a.length;i+=24){
  // Fit an outlying triangle as a unit. Clamping each corner separately
  // can collapse all three samples onto the same atlas border.
  for(let c=i+3;c<=i+4;c++){
   const lo=Math.min(a[c],a[c+8],a[c+16]),hi=Math.max(a[c],a[c+8],a[c+16]);
   if(lo>=0&&hi<=1)continue;
   const span=hi-lo;
   const start=Math.max(0,Math.min(1-span,lo));
   for(let k=c;k<=c+16;k+=8)a[k]=start+(a[k]-lo)/Math.max(1,span);
  }
  const previousProfile=a[i+5];
  if(previousProfile>=0&&a[i+7]>=0&&Math.max(a[i+6],a[i+14],a[i+22])>.15)structureIds.add(a[i+7]);
  const x=(a[i]+a[i+8]+a[i+16])/3,y=(a[i+1]+a[i+9]+a[i+17])/3;
  const col=Math.floor(x-west),row=Math.floor(north-y);
  if(col<0||row<0||col>=width||row>=height)continue;
  const cell=row*width+col;
  let id=grid[cell];
  const e1x=a[i+8]-a[i],e1y=a[i+9]-a[i+1],e1z=a[i+10]-a[i+2];
  const e2x=a[i+16]-a[i],e2y=a[i+17]-a[i+1],e2z=a[i+18]-a[i+2];
  const nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x;
  const wall=Math.abs(nz)<.65*Math.hypot(nx,ny,nz);
  if(!id&&wall){
   const edge=edgeGrid[cell];
   id=edge?planes[edge-1][0]:0;
   if(!id&&previousProfile<0)id=fringe[cell];
  }
  // Recover overhangs only with geometric support from the footprint or its roof.
  if(!id&&!wall&&fringe[cell]){
   const candidate=fringe[cell],rowData=rows[candidate-1];
   const z=(a[i+2]+a[i+10]+a[i+18])/3;
   const above=z-rowData[1];
   if(above>=1.8&&above<=rowData[2]+2.5){
    const v0=footprintAt(a[i],a[i+1]),v1=footprintAt(a[i+8],a[i+9]),v2=footprintAt(a[i+16],a[i+17]);
    const conflict=(v0&&v0!==candidate)||(v1&&v1!==candidate)||(v2&&v2!==candidate);
    const votes=Number(v0===candidate)+Number(v1===candidate)+Number(v2===candidate);
    if(!conflict&&(votes>=2||matchesRoof(inferredMesh.roofPlanes?.[candidate],rowData,x,y,z)))id=candidate;
   }
  }
  if(!id)continue;
  if(facadeReference&&facadeReference.source_footprints.includes(id))id=facadeReference.source_footprints[0];
  const [profile,ground,roof]=rows[id-1];
  const top=Math.max(a[i+2],a[i+10],a[i+18])-ground;
  const priorLevel=Math.max(a[i+6],a[i+14],a[i+22]);
  // Lower parts of a wall were left attached to ground even when its
  // upper triangles already belonged to a building. Require a matching
  // measured wall and keep sidewalks and unrelated ground out.
  if(top<1.4){
   if(!wall||top<.25||previousProfile>=0)continue;
   const plane=planes[edgeGrid[cell]-1];
   if(!plane||plane[0]!==id)continue;
   const [,px,py,d,bias]=plane;
   if(Math.abs(px*x+py*y-d-bias)>.85||
      Math.abs(nx*px+ny*py)<.74*Math.hypot(nx,ny,nz))continue;
  }
  if(previousProfile>=0&&priorLevel>.15&&floorLevel(profile,top,roof)<=.15)continue;
  structureIds.add(parcelCount+id-1);
  for(let k=i;k<i+24;k+=8){
   const above=a[k+2]-ground;
   a[k+5]=profile;
   a[k+6]=floorLevel(profile,above,roof);
   a[k+7]=parcelCount+id-1;
  }
 }
 return buffer;
}

// Repair the motion attributes after rectification, including cached geometry.
// Only inherit across a shared elevated edge with a single, consistent owner.
export function bindElevatedFaces(buffer,ids,mesh,count){
 if(!mesh)return buffer;
 const a=new Float32Array(buffer),owners=new Map(),pending=[];
 const {rows,grid,width,height,west,north}=mesh;
 function key(k){return Math.round(a[k]*100)+','+Math.round(a[k+1]*100)+','+Math.round(a[k+2]*100);}
 function mark(i,id){
  const r=rows[id-count];
  for(let k=i;k<i+24;k+=8){
   if(a[k+2]-r[1]<1.5)continue;
   const p=key(k),old=owners.get(p);
   owners.set(p,old===undefined||old===id?id:-1);
  }
 }
 function bind(i,id){
  const [profile,base,h]=rows[id-count];
  for(let k=i;k<i+24;k+=8){
   const tag=a[k+5]>=32?Math.floor(a[k+5]/32)*32:0;
   a[k+5]=tag+profile;
   a[k+6]=floorLevel(profile,a[k+2]-base,h);
   a[k+7]=id;
  }
  ids.add(id);
 }
 for(let i=0;i+23<a.length;i+=24){
  const id=a[i+7],r=rows[id-count];
  if(r&&a[i+15]===id&&a[i+23]===id){
   if(Math.max(a[i+2],a[i+10],a[i+18])-r[1]>1.4){
    bind(i,id);mark(i,id);
   }
  }else if(a[i+5]<0||Math.max(a[i+6],a[i+14],a[i+22])<=0){
   const x=(a[i]+a[i+8]+a[i+16])/3,y=(a[i+1]+a[i+9]+a[i+17])/3;
   const z=(a[i+2]+a[i+10]+a[i+18])/3;
   const col=Math.floor(x-west),line=Math.floor(north-y);
   if(col<0||line<0||col>=width||line>=height)continue;
   const cell=line*width+col,face=mesh.planes[mesh.edgeGrid[cell]-1];
   const owner=grid[cell]||face?.[0]||mesh.fringe[cell],row=rows[owner-1];
   if(row&&row[0]>=0&&z>row[1]+.55&&z<row[1]+row[2]+3){
    const roof=matchesRoof(mesh.roofPlanes?.[owner],row,x,y,z);
    let wall=face?.[0]===owner;
    for(let k=i;k<i+24;k+=8){
     if(wall&&Math.abs(face[1]*a[k]+face[2]*a[k+1]-face[3]-face[4])>1.05)wall=false;
    }
    const rise=Math.max(a[i+2],a[i+10],a[i+18])-Math.min(a[i+2],a[i+10],a[i+18]);
    if(roof||(wall&&rise>.12)){
     bind(i,count+owner-1);mark(i,count+owner-1);continue;
    }
   }
   pending.push(i);
  }
 }
 for(let pass=0;pass<4&&pending.length;pass++){
  const found=[];
  for(let j=pending.length-1;j>=0;j--){
   const i=pending[j];
   let id,votes=0,conflict=false;
   for(let k=i;k<i+24;k+=8){
    const owner=owners.get(key(k));
    if(owner===undefined)continue;
    if(owner<0||(votes&&owner!==id)){conflict=true;break;}
    id=owner;votes++;
   }
   if(conflict||votes<2)continue;
   const r=rows[id-count];
   for(let k=i;k<i+24;k+=8){
    const col=Math.floor(a[k]-west),row=Math.floor(north-a[k+1]),z=a[k+2]-r[1];
    if(col<0||row<0||col>=width||row>=height||z<.4||z>r[2]+3){conflict=true;break;}
    const hit=grid[row*width+col];
    if(hit&&hit!==id-count+1){conflict=true;break;}
   }
   if(conflict)continue;
   found.push([i,id]);pending[j]=pending[pending.length-1];pending.pop();
  }
  if(!found.length)break;
  for(const [i,id] of found){bind(i,id);mark(i,id);}
 }
 return buffer;
}
