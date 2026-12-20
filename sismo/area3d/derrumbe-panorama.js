// Solid silhouettes and rubble for the wide view of the photogrammetric pilot.
// Each event uses the same evaluated time as the detailed mesh effects.
export class PanoramaCollapse {
 constructor(C,viewer){
  this.C=C;
  this.viewer=viewer;
  this.entities=new C.CustomDataSource('Derrumbes del piloto');
  viewer.dataSources.add(this.entities);
  this.sites=[];
  this.position=new C.Cartesian3();
  this.dimensions=new C.Cartesian3();
  this.attitude=new C.HeadingPitchRoll();
  this.rotation=new C.Matrix3();
  this.orientation=new C.Quaternion();
 }
 setEvents(events,mesh,parcelStart){
  const C=this.C;
  this.entities.entities.removeAll();
  this.sites=[];
  for(const [id,,,partial,full,,family,east,north,base,height] of events){
   if(full<0||id<parcelStart)continue;
   const width=this.footprintSize(mesh,id-parcelStart+1,east,north);
   const colors=family===0?['#ad765c','#c59e82']:family===1?['#9e9584','#d0bc9d']:['#7b8f99','#b1bec1'];
   const blocks=Array.from({length:3},(_,i)=>this.makeBox(colors[i%2],true));
   const rubble=Array.from({length:12},(_,i)=>{
    const angle=i*2.39996+id*.11;
    return {box:this.makeBox(colors[i%2],false),dx:Math.cos(angle),dy:Math.sin(angle),angle};
   });
   this.sites.push({east,north,base,height,width,full,partial,family,blocks,rubble});
  }
 }
 footprintSize(mesh,id,east,north){
  const col=Math.floor(east-mesh.west),row=Math.floor(mesh.north-north);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(let y=Math.max(0,row-25);y<=Math.min(mesh.height-1,row+25);y++){
   for(let x=Math.max(0,col-25);x<=Math.min(mesh.width-1,col+25);x++){
    if(mesh.grid[y*mesh.width+x]!==id)continue;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);
    minY=Math.min(minY,y);maxY=Math.max(maxY,y);
   }
  }
  return Number.isFinite(minX)?[Math.max(4,maxX-minX+1),Math.max(4,maxY-minY+1)]:[8,8];
 }
 makeBox(color,outline){
  const C=this.C;
  return this.entities.entities.add({
   show:false,
   position:new C.ConstantPositionProperty(C.Cartesian3.ZERO),
   orientation:new C.ConstantProperty(C.Quaternion.IDENTITY),
   box:{
    dimensions:new C.ConstantProperty(new C.Cartesian3(1,1,1)),
    material:C.Color.fromCssColorString(color),outline,
    outlineColor:C.Color.fromCssColorString('#392d29')
   }
  });
 }
 pose(box,matrix,east,north,up,width,depth,height,heading,pitch,roll){
  const C=this.C;
  C.Cartesian3.fromElements(east,north,up,this.position);
  box.position.setValue(C.Matrix4.multiplyByPoint(matrix,this.position,this.position));
  box.box.dimensions.setValue(C.Cartesian3.fromElements(width,depth,height,this.dimensions));
  this.attitude.heading=heading;
  this.attitude.pitch=pitch;
  this.attitude.roll=roll;
  C.Matrix3.fromHeadingPitchRoll(this.attitude,this.rotation);
  C.Matrix3.multiply(this.worldRotation,this.rotation,this.rotation);
  box.orientation.setValue(C.Quaternion.fromRotationMatrix(this.rotation,this.orientation));
  box.show=true;
 }
 update(time,matrix,enabled,showDebris,wholePilot){
  const C=this.C;
  if(!this.worldRotation)this.worldRotation=new C.Matrix3();
  C.Matrix4.getMatrix3(matrix,this.worldRotation);
  for(const site of this.sites){
   const {east,north,base,height,width,full,family,blocks,rubble}=site;
   C.Cartesian3.fromElements(east,north,base,this.position);
   C.Matrix4.multiplyByPoint(matrix,this.position,this.position);
   const distance=C.Cartesian3.distance(this.viewer.camera.positionWC,this.position);
   const age=time-full;
   const visible=enabled&&wholePilot&&age>=-.8&&distance>900&&distance<7500;
   if(visible){
    const emphasis=C.Math.clamp((age+.8)/.8,0,1);
    const scale=1+(Math.min(4.5,Math.max(1.4,distance/1000))-1)*emphasis;
    const blockHeight=height*scale/3;
    for(const [i,block] of blocks.entries()){
     const progress=C.Math.clamp((age-i*.21)/(2.9+(family===2?.7:0)),0,1);
     if(progress>=1){block.show=false;continue;}
     const fall=progress*progress;
     const sideways=fall*(i+1)*height*scale*.11;
     const center=base+Math.max(blockHeight*.58,blockHeight*(i+.5)*(1-fall));
     this.pose(block,matrix,east+sideways,north-sideways*.53,center,
      width[0]*Math.sqrt(scale),width[1]*Math.sqrt(scale),blockHeight*.96,
      fall*(i-1)*.42,fall*.88,fall*(i-1)*.26);
    }
    for(const [i,piece] of rubble.entries()){
     const elapsed=age-(i%5)*.13;
     if(!showDebris||elapsed<0){piece.box.show=false;continue;}
     const size=scale*(1.25+(i%4)*.40),travel=Math.min(2.5,elapsed)*(3.9+(i%4)*1.8)*Math.sqrt(scale);
     const lift=Math.max(size*.85,height*scale*(.18+.08*(i%4))-4.905*elapsed*elapsed*scale);
     this.pose(piece.box,matrix,east+piece.dx*travel,north+piece.dy*travel,base+lift,
      size*(family===2?1.8:1.25),size,size*.64,piece.angle,
      Math.min(elapsed,2.6)*1.9,Math.min(elapsed,2.6)*.86);
    }
   }else{
    for(const block of blocks)block.show=false;
    for(const piece of rubble)piece.box.show=false;
   }
  }
 }
}
