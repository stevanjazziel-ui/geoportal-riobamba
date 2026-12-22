/* Illustrative surface lesions and debris, driven by cumulative conditional damage. */
export function surfaceDamageShader(samples){return `
vec3 lesionSiteData(float parcel){float index=floor(parcel+.5);return texture(u_sites,vec2((mod(index,2048.0)+.5)/2048.0,(floor(index/2048.0)+.5)/u_site_rows)).rgb;}
float damageCDF(float z){
 float x=abs(z)*.70710678,t=1.0/(1.0+.3275911*x);
 float e=1.0-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*exp(-x*x);
 return .5*(1.0+sign(z)*e);
}
float inferredState(float drift,vec4 medians){
 if(drift<=0.0)return 0.0;
 vec4 ex=log(vec4(drift)/medians)/.6;
 vec4 c=vec4(damageCDF(ex.x),damageCDF(ex.y),damageCDF(ex.z),damageCDF(ex.w));
 float state=0.0,maximum=1.0-c.x;
 for(int i=0;i<4;i++){
  float p=i==3?c.w:c[i]-c[i+1];
  if(p>maximum){maximum=p;state=float(i+1);}
 }
 return state;
}
vec4 inferredDamage(float profile,vec3 site){
 float y=(site.b*24.0+profile+.5)/u_fallback_rows;
 float drift=texture(u_fallback_drift,vec2((floor(u_damage_sample)+.5)/${samples}.0,y)).r*site.r;
 float end=texture(u_fallback_drift,vec2((${samples}.0-.5)/${samples}.0,y)).r*site.r;
 vec4 medians=texture(u_fallback_limits,vec2((profile+.5)/24.0,.5));
 float state=inferredState(drift,medians),target=inferredState(end,medians);
 float progress=state>0.0?clamp(drift/max(end,.000001),0.0,1.0):0.0;
 return vec4(state/255.0,0.0,progress,target/255.0);
}
float crackSegment(vec2 p,vec2 a,vec2 b){vec2 v=b-a;float h=clamp(dot(p-a,v)/max(dot(v,v),0.00001),0.0,1.0);return length(p-a-v*h);}
float lesionHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
 // The original photos already include sun and shadows. Apply one soft
 // luminance curve to all mesh fragments, including those without floor data.
 vec3 basePhoto=max(material.diffuse,vec3(0.0));
 float photoY=dot(basePhoto,vec3(.2126,.7152,.0722));
 float mid=sqrt(clamp(photoY,0.0,1.0));
 float tone=mid+.36*mid*(1.0-mid)*(mid-.48)+.024*(1.0-smoothstep(.10,.44,mid))*smoothstep(.0,.12,mid)-.023*smoothstep(.77,1.0,mid);
 float ratio=clamp(tone*tone/max(photoY,.00001),.85,1.14);
 vec3 graded=mix(vec3(photoY),basePhoto,1.045-.065*smoothstep(.66,.98,mid))*ratio;
 material.diffuse=clamp(graded,vec3(0.0),vec3(1.0));
 float raw=round(fsInput.attributes.profile),profile=destructionProfile(raw),q=fsInput.attributes.floor_q;
 // Only clip the anomalous protrusion within the photographed replacement.
 // Keep the street, roof and the full original surface when the group is unloaded.
 if(raw<pieceMarker && v_wallLocal.x>1.62 && v_wallLocal.x<6.57 &&
    v_wallLocal.z>15.78 && v_wallLocal.z<25.52 &&
    v_wallLocal.y>-.28 && v_wallLocal.y<(v_wallLocal.z>21.6 ? 3.58 : 1.68)){
  float wallReady=texture(u_facade_active,vec2((mod(23758.0,2048.0)+.5)/2048.0,
                     (floor(23758.0/2048.0)+.5)/u_facade_active_rows)).r;
  if(wallReady>.5)discard;
 }
 if(raw>=32.0&&raw<pieceMarker){
  float index=floor(raw/32.0);
  float replacementVisible=texture(u_facade_active,vec2((mod(index,2048.0)+.5)/2048.0,(floor(index/2048.0)+.5)/u_facade_active_rows)).r;
  if(replacementVisible>.5)discard;
 }
 float parcel=fsInput.attributes.parcel;
 if(parcel>=0.0&&q>.15&&texture(u_panorama_mask,destructionSiteUV(parcel)).r>.5)discard;
 if(raw>=pieceMarker){
  float id=destructionPiece(raw);vec4 piece=pieceData(id);float start=fragmentStart(id,parcel,mod(profile,3.0),piece);
  if(piece.w<0.0){
   if(start<0.0||u_collapse_time<start)discard;
   material.diffuse*=.83+pieceRandom(id,4.0)*.17;return;
  }
  if(start>=0.0&&u_collapse_time>=start){
   float elapsed=u_collapse_time-start;
   vec3 p=fsInput.attributes.positionMC;
   vec3 facet=cross(dFdx(p),dFdy(p));
   facet/=max(length(facet),.00001);
   float relief=.75+.25*abs(dot(facet,normalize(vec3(-.4,.51,.75))));
   float powder=lesionHash(floor(p.xy*7.0)+floor(p.z*7.0));
   float dust=smoothstep(.35,2.2,elapsed)*(.12+.16*powder);
   material.diffuse=mix(material.diffuse,vec3(.57,.48,.37),dust)*relief;
  }
 }
 if(profile<0.0||q<0.15)return;
 float damageRow=profile;vec3 site=vec3(0.0);
 if(u_spatial>.5&&fsInput.attributes.parcel>=0.0){site=lesionSiteData(fsInput.attributes.parcel);damageRow=site.g;}
 if(damageRow<0.0&&damageRow>-1.5)return;
 vec4 data=damageRow<-1.5?inferredDamage(profile,site):texture(u_damage,vec2((floor(u_damage_sample)+0.5)/${samples}.0,(damageRow+0.5)/u_damage_rows));
 float ds=floor(data.r*255.0+0.5),progress=data.b,target=floor(data.a*255.0+0.5);
 if(u_show_damage>0.5&&ds>.5){vec3 tint=vec3(.92,.72,.20);if(ds>1.5)tint=vec3(.94,.34,.09);if(ds>2.5)tint=vec3(.72,.08,.055);if(ds>3.5)tint=vec3(.38,.035,.19);material.diffuse=mix(material.diffuse,tint,.14);}
 vec3 p=fsInput.attributes.positionMC;
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));vec3 an=abs(normal);
 vec2 surface=an.z>.65?p.xy:(an.x>an.y?p.yz:p.xz);
 if(raw<pieceMarker&&u_collapse_enabled>.5&&parcel>=0.0&&an.z<.65){
  vec4 event=failureData(parcel);
  float partial=event.y<0.0?0.0:smoothstep(0.0,2.3,u_collapse_time-event.y);
  float complete=event.z<0.0?0.0:smoothstep(0.0,2.8,u_collapse_time-event.z);
  float family=mod(profile,3.0);
  vec2 cell=floor(surface/vec2(1.65,1.40)),within=fract(surface/vec2(1.65,1.40));
  float seed=lesionHash(cell+vec2(parcel*.13,parcel*.27));
  float threshold=partial*(family<.5?.38:family<1.5?.24:.18)+complete*.38;
  if(seed<threshold&&min(min(within.x,within.y),min(1.0-within.x,1.0-within.y))>.08)discard;
  material.diffuse=mix(material.diffuse,vec3(.54,.48,.42),partial*.12+complete*.22);
 }
 if(u_cracks<.5||progress<.005||target<.5)return;
 vec2 cellSize=vec2(4.7,3.2);vec2 cell=floor(surface/cellSize);vec2 local=(fract(surface/cellSize)-.5)*cellSize;
 float seed=lesionHash(cell+vec2(parcel*.137,parcel*.073));
 float seed2=lesionHash(cell.yx+vec2(parcel*.091+4.2,1.7));float activation=clamp((progress-seed*.52)*2.1,0.0,1.0);
 if(activation<.001)return;
 float signX=seed>.5?1.0:-1.0;vec2 dir=normalize(vec2(signX*(.6+seed2),.85));vec2 side=vec2(-dir.y,dir.x);vec2 center=vec2((seed2-.5)*.9,(seed-.5)*.4);
 float lengthM=(.65+seed2*.7)*(.65+target*.14);vec2 a=center-dir*lengthM;vec2 b=center-dir*lengthM*.4+side*(seed-.5)*.5;vec2 c=center+side*(seed2-.5)*.55;vec2 d=center+dir*lengthM*.45-side*(seed-.5)*.2;vec2 e=center+dir*lengthM;
 vec2 growing=mix(a,e,activation);float endMask=1.0-smoothstep(dot(growing-a,dir),dot(growing-a,dir)+.12,dot(local-a,dir));
 float distanceM=min(min(crackSegment(local,a,b),crackSegment(local,b,c)),min(crackSegment(local,c,d),crackSegment(local,d,e)));
 float branch=crackSegment(local,c,c+side*lengthM*.55+dir*lengthM*.35);if(target>1.5&&activation>.45)distanceM=min(distanceM,branch);
 float pixel=max(fwidth(surface.x),fwidth(surface.y));float physicalWidth=(.006+target*.004)*u_lesion_scale*(.25+.75*activation);float width=max(physicalWidth,pixel*.58);
 float fissure=(1.0-smoothstep(width,width+pixel*.85,distanceM))*endMask;
 float chipWidth=(.025+target*.028)*activation*u_lesion_scale;float chipped=1.0-smoothstep(chipWidth,chipWidth+pixel*.45,distanceM+sin(surface.x*27.0+surface.y*19.0)*physicalWidth*.7);
 chipped*=endMask*smoothstep(.35,.9,activation)*step(1.5,target);
 vec3 substrate=mix(vec3(.48,.29,.19),vec3(.55,.52,.45),seed);material.diffuse=mix(material.diffuse,substrate,chipped*.68);material.diffuse=mix(material.diffuse,vec3(.045,.036,.028),fissure*.94);
}`;}
export class IllustrativeDebris{
 constructor(C,viewer,metadata,response){this.C=C;this.viewer=viewer;this.meta=metadata;this.response=response;this.lookup=new Map(metadata.profiles.map(p=>[p.scenario+'/'+(p.parcel===undefined?'p'+p.profile:'s'+p.parcel),p]));this.collection=viewer.scene.primitives.add(new C.BillboardCollection({scene:viewer.scene}));this.pool=[];this.active=0;this.anchorCache=new Map();const canvas=document.createElement('canvas');canvas.width=24;canvas.height=24;const x=canvas.getContext('2d');x.fillStyle='#d4c5ac';x.beginPath();x.moveTo(3,3);x.lineTo(21,7);x.lineTo(16,22);x.lineTo(5,17);x.closePath();x.fill();x.strokeStyle='#796e5b';x.lineWidth=2;x.stroke();this.sprite=canvas;
  for(let i=0;i<160;i++)this.pool.push(this.collection.add({image:canvas,show:false,width:5,height:5,color:C.Color.WHITE,position:new C.Cartesian3(),disableDepthTestDistance:0}));
 }
 update({time,scenario,matrix,tiles,enabled,amp,ground=[0,0],groundAt=null}){this.collection.modelMatrix=matrix;this.active=0;for(const b of this.pool)b.show=false;if(!enabled||time<=0)return;
  const C=this.C,anchors=new Map();for(const tile of tiles){for(const a of tile.anchors??[]){const old=anchors.get(a.parcel);if(!old||tile.radius<old.radius)anchors.set(a.parcel,{...a,radius:tile.radius});}}
  for(const a of anchors.values()){
   if(this.active>=this.pool.length)break;const profile=this.lookup.get(scenario+'/s'+a.parcel)??this.lookup.get(scenario+'/p'+a.profile);if(!profile||profile.target_state<2)continue;
   const world=C.Matrix4.multiplyByPoint(matrix,C.Cartesian3.fromArray(a.position),new C.Cartesian3());if(C.Cartesian3.distance(world,this.viewer.camera.positionWC)>650)continue;
   for(const event of profile.debris_events_s){const count=profile.target_state>=3?4:2;for(let k=0;k<count;k++){
    const delay=k*.11+(a.parcel%7)*.035,age=time-event-delay;if(age<0||age>1.45||this.active>=this.pool.length)continue;
    const q=a.q,lo=Math.floor(q),hi=Math.min(8,lo+1),fraction=q-lo,ue=this.response(a.profile,lo,event,a.parcel),un=this.response(a.profile,hi,event,a.parcel),factor=profile.response_scale??1,e=(ue[0]*(1-fraction)+un[0]*fraction)*factor,n=(ue[1]*(1-fraction)+un[1]*fraction)*factor;
    const localGround=groundAt?groundAt(a.parcel):ground.map(v=>v*factor);const velocity=.35+(a.parcel%5)*.08+k*.13,z=a.position[2]+.15+(.2+k*.1)*age-4.905*age*age;
    const billboard=this.pool[this.active++];billboard.show=true;billboard.position=new C.Cartesian3(a.position[0]+(e+localGround[0]-ground[0])*amp+a.normal[0]*velocity*age,a.position[1]+(n+localGround[1]-ground[1])*amp+a.normal[1]*velocity*age,z);billboard.rotation=(a.parcel*.3+k)*age;billboard.color=C.Color.fromAlpha(C.Color.WHITE,Math.min(1,(1.45-age)*2));billboard.width=4+Math.min(3,profile.target_state);billboard.height=3+Math.min(3,profile.target_state);
   }}
  }
 }
}

// Deterministic dust and debris sprites accompanying the conditional visual
// failure. They follow the animation clock and clear on return to the start.
export class CollapseDust {
 constructor(C,viewer){
  this.C=C;this.viewer=viewer;
  this.collection=viewer.scene.primitives.add(new C.BillboardCollection({scene:viewer.scene}));
  const dust=document.createElement('canvas');dust.width=dust.height=128;
  const ctx=dust.getContext('2d'),gradient=ctx.createRadialGradient(64,64,5,64,64,64);
  gradient.addColorStop(0,'rgba(195,179,153,.54)');gradient.addColorStop(.48,'rgba(183,167,144,.35)');gradient.addColorStop(1,'rgba(160,145,126,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const chip=document.createElement('canvas');chip.width=chip.height=32;
  const c=chip.getContext('2d');c.fillStyle='#b8aa95';c.beginPath();c.moveTo(4,10);c.lineTo(18,2);c.lineTo(29,17);c.lineTo(19,29);c.lineTo(5,24);c.closePath();c.fill();c.strokeStyle='#746b5b';c.lineWidth=2;c.stroke();
  this.dust=Array.from({length:96},()=>this.collection.add({image:dust,show:false,sizeInMeters:true,position:new C.Cartesian3(),color:C.Color.WHITE}));
  this.chips=Array.from({length:96},()=>this.collection.add({image:chip,show:false,sizeInMeters:true,position:new C.Cartesian3(),color:C.Color.WHITE}));
 }
 update(events,time,matrix,enabled){
  const C=this.C;this.collection.modelMatrix=matrix;
  this.dust.forEach(p=>p.show=false);this.chips.forEach(p=>p.show=false);
  if(!enabled||time<=0)return;
  let count=0;
  for(const event of events){
   const age=time-event.partial;
   if(age<0||count>=this.dust.length||(age>9&&event.complete<0))continue;
   const point=new C.Cartesian3(event.x,event.y,event.ground);
   const world=C.Matrix4.multiplyByPoint(matrix,point,new C.Cartesian3());
   if(C.Cartesian3.distance(world,this.viewer.camera.positionWC)>500)continue;
   for(let k=0;k<8&&count<this.dust.length;k++,count++){
    const delay=k*.16,t=age-delay;
    if(t<0)continue;
    const angle=k*2.39996+event.id*.071,speed=.65+(k%3)*.3;
    const d=this.dust[count],s=Math.min(17,2.2+t*1.85+event.height*.10);
    d.show=t<8.5;d.position=new C.Cartesian3(event.x+Math.cos(angle)*t*speed,event.y+Math.sin(angle)*t*speed,event.ground+1.0+t*.45);
    d.width=d.height=s;d.color=C.Color.fromAlpha(C.Color.WHITE,Math.max(0,Math.min(.75,t*1.3)*(1-t/8.5)));
    const chip=this.chips[count],fall=Math.max(0,event.height*(.35+.07*k)-4.905*t*t),travel=Math.min(t,2.2);
    chip.show=t<2.4||event.complete>=0&&time>=event.complete;chip.position=new C.Cartesian3(event.x+Math.cos(angle)*travel*1.5,event.y+Math.sin(angle)*travel*1.5,event.ground+fall+.15);
    chip.width=.35+(k%3)*.13;chip.height=chip.width*.75;chip.rotation=t*2+angle;
   }
  }
 }
}

// Screen-size indicators keep events legible from the full-pilot view.
// Damage is grouped in 80 m cells. Complete failures keep their own locations.
export class PilotDamageOverview {
 constructor(C,scene){
  this.C=C;
  this.collection=scene.primitives.add(new C.BillboardCollection({scene}));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  ctx.beginPath();ctx.arc(32,32,23,0,Math.PI*2);
  ctx.fillStyle='#fff';ctx.fill();
  ctx.lineWidth=5;ctx.strokeStyle='#181719';ctx.stroke();
  this.icon=canvas;
  this.colors=['#efbd63','#ff843d'].map(value=>C.Color.fromCssColorString(value));
  this.indicators=[];
 }
 setEvents(events){
  this.collection.removeAll();
  const sectors=new Map();
  for(const [,slight,moderate,partial,full,,,east,north,base,height] of events){
   const key=Math.floor(east/80)+','+Math.floor(north/80);
   const sector=sectors.get(key)??{east:0,north:0,base:0,count:0,damage:Infinity,extensive:Infinity,collapse:Infinity};
   sector.east+=east;sector.north+=north;sector.base=Math.max(sector.base,base+height);
   sector.count++;
   const damage=moderate>=0?moderate:slight;
   if(damage>=0)sector.damage=Math.min(damage,sector.damage);
   if(partial>=0)sector.extensive=Math.min(partial,sector.extensive);
   if(full>=0)sector.collapse=Math.min(full,sector.collapse);
   sectors.set(key,sector);
  }
  const C=this.C;
  const entries=[...sectors.values()].filter(sector=>Number.isFinite(sector.damage)).map(sector=>({
   ...sector,east:sector.east/sector.count,north:sector.north/sector.count
  }));
  this.indicators=entries.map(event=>({
   event,billboard:this.collection.add({
    show:false,image:this.icon,position:new C.Cartesian3(event.east,event.north,event.base+5),
    disableDepthTestDistance:Number.POSITIVE_INFINITY,
    translucencyByDistance:new C.NearFarScalar(280,0,1050,1),
    distanceDisplayCondition:new C.DistanceDisplayCondition(280,7000)
   })
  }));
 }
 update(time,matrix,showDamage,showCollapse){
  this.collection.modelMatrix=matrix;
  for(const {event,billboard} of this.indicators){
   const active=showDamage&&time>=event.damage&&(!showCollapse||time<event.collapse-.8);
   billboard.show=active;
   if(!active)continue;
   const severe=time>=event.extensive;
   billboard.color=this.colors[severe?1:0];
   billboard.width=billboard.height=severe?12:7;
  }
 }
}
