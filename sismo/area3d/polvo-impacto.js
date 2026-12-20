// Puffs start at the falling structure and disperse just above the street.
export class ImpactDust {
 constructor(C,viewer){
  this.C=C;
  this.viewer=viewer;
  this.collection=viewer.scene.primitives.add(new C.BillboardCollection({scene:viewer.scene,blendOption:C.BlendOption.TRANSLUCENT}));
  const image=document.createElement('canvas');
  image.width=image.height=128;
  const ctx=image.getContext('2d');
  for(let k=0;k<13;k++){
   const theta=k*2.399963,dist=6+k*1.8;
   const x=64+Math.cos(theta)*dist,y=64+Math.sin(theta)*dist*.8;
   const radius=26+(k%4)*5;
   const shape=ctx.createRadialGradient(x,y,1,x,y,radius);
   shape.addColorStop(0,'rgba(211,191,166,.30)');
   shape.addColorStop(.43,'rgba(189,169,147,.21)');
   shape.addColorStop(1,'rgba(170,151,130,0)');
   ctx.fillStyle=shape;ctx.fillRect(0,0,128,128);
  }
  this.clouds=Array.from({length:90},()=>this.collection.add({
   image,show:false,sizeInMeters:true,position:new C.Cartesian3(),color:C.Color.WHITE
  }));
  this.origin=new C.Cartesian3();
  this.world=new C.Cartesian3();
 }
 update(events,time,matrix,enabled){
  this.collection.modelMatrix=matrix;
  for(const cloud of this.clouds)cloud.show=false;
  if(!enabled)return;
  const C=this.C,canvasHeight=Math.max(1,this.viewer.scene.canvas.clientHeight);
  let used=0;
  for(const event of events){
   if(event.complete<0)continue;
   const age=time-event.complete;
   if(age<.2||age>12.5)continue;
   C.Cartesian3.fromElements(event.x,event.y,event.ground,this.origin);
   C.Matrix4.multiplyByPoint(matrix,this.origin,this.world);
   const distance=C.Cartesian3.distance(this.viewer.camera.positionWC,this.world);
   if(distance>7500)continue;
   const metresPerPixel=2*distance*Math.tan((this.viewer.camera.frustum.fovy??.76)/2)/canvasHeight;
   const sizeScale=Math.min(7,Math.max(1,metresPerPixel*1.9));
   for(let k=0;k<9&&used<this.clouds.length;k++){
    const t=age-.2-k*.23;
    if(t<0||t>10.3)continue;
    const cloud=this.clouds[used++],angle=k*2.399963+event.id*.073;
    const travel=(1.0+(k%4)*.34)*t*Math.sqrt(sizeScale);
    const lift=(.45+.32*(k%3))*Math.sqrt(t+1)*sizeScale;
    const size=(3.6+Math.sqrt(t)*3.3)*sizeScale;
    const opacity=Math.min(1,t/.9)*Math.pow(1-t/10.3,1.55);
    cloud.position=new C.Cartesian3(event.x+Math.cos(angle)*travel+t*.35,event.y+Math.sin(angle)*travel,event.ground+lift);
    cloud.width=size;cloud.height=size*.68;
    cloud.rotation=angle*.39;
    cloud.color=C.Color.fromAlpha(C.Color.WHITE,opacity*.86);
    cloud.show=true;
   }
  }
 }
}
