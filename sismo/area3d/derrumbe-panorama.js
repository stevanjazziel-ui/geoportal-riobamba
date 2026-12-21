// Wide-view animation of the same photographed surfaces used in the pilot.
const displacement=`
 vec3 twist(vec3 p,vec3 axis,float a){
  return p*cos(a)+cross(axis,p)*sin(a)+axis*dot(axis,p)*(1.0-cos(a));
 }
 void vertexMain(VertexInput vsInput,inout czm_modelVertexOutput vsOutput){
  vec3 p=vsInput.attributes.positionMC,pivot=vsInput.attributes.pivot;
  float piece=vsInput.attributes.piece;
  float emphasis=smoothstep(-.8,.55,u_age);
  float zoom=mix(1.0,u_scale,emphasis);
  float spread=mix(1.0,u_spread,emphasis);
  v_rubble=step(2.5,piece);
  v_impact=0.0;
  v_visible=1.0;
  if(v_rubble<.5){
   float age=max(0.0,u_age-(2.0-piece)*.37);
   float fall=clamp(age/(3.10+.65*step(1.5,u_family)),0.0,1.0);
   fall=fall*fall;
   vec3 center=pivot*vec3(spread,spread,zoom);
   vec3 rel=(p-pivot)*vec3(spread,spread,zoom);
   float angle=fall*(.25+piece*.53+.30*step(1.5,u_family));
   rel=twist(rel,normalize(vec3(.85,.52,.12)),angle);
   center.z=mix(center.z,(.23+piece*.23)*spread,fall);
   center.xy+=vec2(.82,-.56)*fall*(piece+1.0)*(spread*1.9+zoom*.42);
   vsOutput.positionMC=center+rel;
   vsOutput.positionMC.z=max(.035,vsOutput.positionMC.z);
   vsOutput.positionMC.xy+=u_roofShift*clamp(p.z/max(.1,u_height),0.0,1.0)*(1.0-fall);
   v_impact=smoothstep(.44,.97,fall);
  }else{
   float elapsed=u_age-.18*mod(piece,5.0);
   v_visible=step(0.0,elapsed)*u_debris;
   float angle=piece*2.39996;
   vec2 direction=vec2(cos(angle),sin(angle));
   float age=max(0.0,elapsed),velocity=(3.6+mod(piece,4.0)*1.1)*spread;
   float flight=sqrt(max(.1,2.0*pivot.z/9.81));
   vec3 center=pivot*vec3(spread,spread,zoom);
   float rubbleSize=max(3.2,spread*1.7);
   vec3 rel=(p-pivot)*rubbleSize;
   center.xy+=direction*min(age,flight+.9)*velocity;
   float groundRest=rubbleSize*(.30+.1*mod(piece,3.0));
   center.z=max(groundRest,center.z-4.905*age*age*zoom);
   rel=twist(rel,normalize(vec3(-direction.y,direction.x,.29)),min(age,flight+.4)*2.1);
   vsOutput.positionMC=center+rel;
   vsOutput.positionMC.z=max(.045,vsOutput.positionMC.z);
   v_impact=smoothstep(flight*.62,flight+.20,age);
  }
  vsOutput.positionMC.xy+=u_siteShift;
 }
`;
const surface=`
 void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
  if(v_visible<.5)discard;
  vec3 p=fsInput.attributes.positionMC;
  vec3 normal=cross(dFdx(p),dFdy(p));
  normal/=max(length(normal),.00001);
  float light=.76+.24*abs(dot(normal,normalize(vec3(-.40,.55,.73))));
  vec3 photo=material.diffuse;
  if(v_rubble>.5){
   float grain=fract(sin(dot(floor(p*2.9),vec3(22.19,67.5,38.1)))*9412.17);
   vec3 dust=vec3(.61,.52,.42)*(.83+.21*grain);
   photo=mix(photo,dust,.10+v_impact*.19);
  }
  material.diffuse=photo*mix(1.0,light,.38+v_impact*.62);
 }
`;

export class PanoramaCollapse {
 constructor(C,viewer,manifest){
  this.C=C;
  this.viewer=viewer;
  this.manifest=manifest;
  this.models=new Map();
  this.sites=[];
  this.position=new C.Cartesian3();
 }
 setEvents(events,parcelStart){
  for(const {model} of this.models.values())if(model)model.show=false;
  this.sites=events.filter(event=>event[0]>=parcelStart&&event[4]>=0&&this.manifest[event[0]]);
  for(const [id] of this.sites)if(!this.models.has(id))void this.load(id);
 }
 async load(id){
  const C=this.C;
  const entry={};
  this.models.set(id,entry);
  const shader=new C.CustomShader({
   lightingModel:C.LightingModel.UNLIT,
   varyings:{v_visible:C.VaryingType.FLOAT,v_rubble:C.VaryingType.FLOAT,v_impact:C.VaryingType.FLOAT},
   uniforms:{
    u_height:{type:C.UniformType.FLOAT,value:1},
    u_siteShift:{type:C.UniformType.VEC2,value:new C.Cartesian2()},
    u_roofShift:{type:C.UniformType.VEC2,value:new C.Cartesian2()},
    u_age:{type:C.UniformType.FLOAT,value:-1},
    u_scale:{type:C.UniformType.FLOAT,value:1},
    u_spread:{type:C.UniformType.FLOAT,value:1},
    u_family:{type:C.UniformType.FLOAT,value:0},
    u_debris:{type:C.UniformType.FLOAT,value:1}
   },
   vertexShaderText:displacement,fragmentShaderText:surface
  });
  try{
   const model=await C.Model.fromGltfAsync({
    url:new URL('datos/panorama-fotografico/'+this.manifest[id].file+'?v=1',location.href).href,
    customShader:shader,upAxis:C.Axis.Z,forwardAxis:C.Axis.X,
    cull:false,allowPicking:false,incrementallyLoadTextures:false
   });
   model.show=false;
   this.viewer.scene.primitives.add(model);
   entry.model=model;
   entry.shader=shader;
  }catch(_){entry.failed=true;shader.destroy();}
 }
 ready(){
  return this.sites.every(([id])=>{
   const entry=this.models.get(id);
   return entry?.failed||entry?.model?.ready;
  });
 }
 inProgress(time){
  return this.sites.some(([id,,,,full])=>{
   const age=time-full;
   return age>=-.85&&age<4.45&&this.models.get(id)?.model?.show;
  });
 }
 update(time,matrix,enabled,showDebris,wholePilot,motionAt){
  const C=this.C,covered=[];
  for(const [id,,,,full,,family,east,north,base,height] of this.sites){
   const entry=this.models.get(id);
   if(!entry?.model)continue;
   const {model,shader}=entry;
   C.Cartesian3.fromElements(east,north,base,this.position);
   C.Matrix4.multiplyByPoint(matrix,this.position,this.position);
   const distance=C.Cartesian3.distance(this.viewer.camera.positionWC,this.position);
   const age=time-full;
   model.show=enabled&&wholePilot&&model.ready&&age>=-.8&&distance>900&&distance<7500;
   if(!model.show)continue;
   covered.push(id);
   model.modelMatrix=C.Matrix4.multiplyByTranslation(matrix,new C.Cartesian3(east,north,base),new C.Matrix4());
   const motion=motionAt(id);
   shader.setUniform('u_siteShift',motion.ground);
   shader.setUniform('u_roofShift',motion.roof);
   shader.setUniform('u_height',height);
   shader.setUniform('u_age',age);
   // Use CSS pixels so a high-DPI screen does not make the animation appear smaller.
   const fovy=this.viewer.camera.frustum.fovy??.76;
   const metresPerPixel=2*distance*Math.tan(fovy*.5)/Math.max(this.viewer.scene.canvas.clientHeight,1);
   const vertical=Math.min(14,Math.max(2,38*metresPerPixel/(Math.max(height,3)*.64)));
   shader.setUniform('u_scale',vertical);
   shader.setUniform('u_spread',Math.min(4.5,Math.max(1.65,Math.sqrt(vertical)*1.18)));
   shader.setUniform('u_family',family);
   shader.setUniform('u_debris',showDebris?1:0);
  }
  return covered;
 }
}
