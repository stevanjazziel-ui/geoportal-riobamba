'use strict';
const localRoofs=["#a69e95", "#91897d", "#5b5b5c", "#eebaa4", "#c0bbb2", "#cc8e81", "#dda37e", "#7f7d74", "#bccbd2", "#a3b1b7", "#f9f0ee", "#fba76b", "#a8a392", "#7f776c", "#9e9e9a", "#9f6e5f", "#f98754", "#7c7970", "#b6b8b0", "#f4f7fa", "#bbc5cc", "#ab8369", "#a69b84", "#7d756b", "#bdb9ab", "#696661", "#7f7f7b", "#f6f0ef", "#7a7466", "#b6b3aa", "#62615e", "#636460", "#7e776e", "#b9a28f", "#5e5c53", "#7a7060", "#fa9a77", "#7d756c", "#878072", "#6d6761", "#f0efe7", "#bcbec0", "#77746d", "#a09588", "#5f5b54", "#747069", "#b1bdc5", "#625f5a", "#a8a9ab", "#65635e", "#716960", "#dee7eb", "#5e5c56", "#897f6e", "#cccfd5", "#a8a49a", "#7b766d", "#e8f1f3", "#8e897e", "#9b988e", "#f4835b", "#98948a", "#f7f8f8", "#876c50", "#c7c2bb", "#856f53", "#777e84", "#aca69c", "#858178", "#f5764c", "#605d5c", "#f5faf9", "#eaeded", "#7a7470", "#b0b2ae", "#778064", "#e9dfcd", "#f88456", "#d2c9c4", "#675c51", "#a39b90", "#fb976d", "#eeaea4", "#958d82", "#c1cdd1", "#e9a084", "#8b8982", "#65734c", "#b2a99a", "#7d7770", "#f9f8f9", "#a79d91", "#ebbfa7", "#6f563e", "#64615c", "#615e5b", "#9c9c98", "#948f89", "#5c5951", "#ba8474", "#d7d8d6", "#e1dacd", "#988e80", "#969184", "#cad5d4", "#6c7067", "#878173", "#bbb5aa", "#736f63", "#e3edf0", "#999486", "#a89a8c", "#c1cfd8", "#b7c5ca", "#8e8d84", "#a7a293", "#988e83", "#888582", "#cfab94", "#bdbdb7", "#67635f", "#faae92", "#c0c0bc", "#bebba8", "#ecf2f4", "#9b9689", "#b5c6c9", "#afa99a", "#eaeff2", "#7a7a76", "#9a8980", "#b4b1a3", "#f78e65", "#817e72", "#847d72", "#786f68", "#dba973", "#e0e7ea", "#865c5b", "#d2cfc8", "#c9c8bf", "#d9d8d5", "#5b5958", "#d0cabe", "#c4c9bf", "#c4bcb1", "#bec1c7", "#f7f7f5", "#bfbeba", "#a7a195", "#d3b3aa", "#5b5753", "#cccfcd", "#fefdfe"];

window.createShobolBuildings = (C, data, elevation, marks={}) => {
 const wet=[];
 const origin=C.Cartesian3.fromDegrees(-80.716,-.959);
 const axes=C.Transforms.eastNorthUpToFixedFrame(origin);
 const [east,north,up]=[0,4,8].map(i=>new C.Cartesian3(axes[i],axes[i+1],axes[i+2]));
 const encoded=C.EncodedCartesian3.fromCartesian(origin);
 const vec=({x,y,z})=>`vec3(${x.toFixed(8)},${y.toFixed(8)},${z.toFixed(8)})`;
 const styleAttribute=values=>new C.GeometryInstanceAttribute({
  componentDatatype:C.ComponentDatatype.FLOAT,componentsPerAttribute:4,value:values
 });
 const vector=(from,to)=>C.Cartesian3.subtract(to,from,new C.Cartesian3());
 const unit=value=>C.Cartesian3.normalize(value,new C.Cartesian3());
 const pitchedRoof=(shell,top,rise)=>{
  const edges=shell.map((p,i)=>vector(p,shell[(i+1)%4]));
  const length=edges.map(edge=>C.Cartesian3.magnitude(edge));
  if(Math.min(...length)<2)return null;
  if(edges.some((edge,i)=>Math.abs(C.Cartesian3.dot(unit(edge),unit(edges[(i+1)%4])))>.26))return null;
  const start=length[0]+length[2]>=length[1]+length[3]?0:1;
  const roofRise=Math.min(rise,.18*Math.min(length[(start+1)%4],length[(start+3)%4]));
  if(roofRise<.32)return null;
  const corners=shell.map((_,i)=>C.Cartographic.fromCartesian(shell[(start+i)%4]));
  const at=(p,height)=>C.Cartesian3.fromRadians(p.longitude,p.latitude,height);
  const middle=(p,q)=>C.Cartesian3.fromRadians(
   (p.longitude+q.longitude)/2,(p.latitude+q.latitude)/2,top
  );
  const eave=top-roofRise;
  const [a,b,c,d]=corners.map(p=>at(p,eave));
  const near=middle(corners[0],corners[3]),far=middle(corners[1],corners[2]);
  const vertices=[],normals=[];
  const triangle=(first,second,third,outward)=>{
   let normal=unit(C.Cartesian3.cross(vector(first,second),vector(first,third),new C.Cartesian3()));
   if(C.Cartesian3.dot(normal,outward)<0){
    [second,third]=[third,second];
    normal=C.Cartesian3.negate(normal,new C.Cartesian3());
   }
   for(const p of [first,second,third]){
    vertices.push(p.x,p.y,p.z);
    normals.push(normal.x,normal.y,normal.z);
   }
  };
  triangle(a,b,far,up);
  triangle(a,far,near,up);
  triangle(near,far,c,up);
  triangle(near,c,d,up);
  triangle(a,near,d,vector(far,near));
  triangle(b,c,far,vector(near,far));
  const geometry=new C.Geometry({
   attributes:{
    position:new C.GeometryAttribute({componentDatatype:C.ComponentDatatype.DOUBLE,
     componentsPerAttribute:3,values:new Float64Array(vertices)}),
    normal:new C.GeometryAttribute({componentDatatype:C.ComponentDatatype.FLOAT,
     componentsPerAttribute:3,values:new Float32Array(normals)})
   },
   primitiveType:C.PrimitiveType.TRIANGLES,
   indices:Uint16Array.from({length:vertices.length/3},(_,i)=>i),
   boundingSphere:C.BoundingSphere.fromVertices(vertices)
  });
  return {eave,geometry};
 };
 const instances=[];
 const roofInstances=[];
 for(const {geometry,properties} of data.features){
  const height=Number(properties.height_m);
  if(!Number.isFinite(height)||height<=0)continue;
  const polygons=geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates];
  const signature=Array.from(properties.id).reduce((hash,char)=>Math.imul(hash,31)+char.charCodeAt(0),0);
  const seed=(Math.imul(signature,1540483477)>>>0)/4294967296;
  const paint=C.Color.fromCssColorString(properties.roof_color||['#ada9a3','#858988','#c2bbb0','#967565','#99958a','#a7a9a7'][Math.floor(seed*6)]);
  for(const [outer,...holes] of polygons){
   if(outer.length<4)continue;
   const positions=ring=>ring.slice(0,-1).map(([lon,lat])=>C.Cartesian3.fromDegrees(lon,lat));
   const shell=positions(outer);
   const heights=outer.slice(0,-1).map(([lon,lat])=>elevation(lon,lat)).sort((a,b)=>a-b);
   const anchor=heights[Math.floor(heights.length/2)];
   const base=heights[0]-.35;
   const top=Math.max(heights.at(-1)+.7,anchor+height);
   let longest=0, angle=0;
   for(let i=0;i<shell.length;i++){
    const edge=C.Cartesian3.subtract(shell[(i+1)%shell.length],shell[i],new C.Cartesian3());
    const length=C.Cartesian3.magnitudeSquared(edge);
    if(length<=longest)continue;
    longest=length;
    angle=Math.atan2(C.Cartesian3.dot(edge,north),C.Cartesian3.dot(edge,east));
   }
   const floorModule=height/Math.max(1,Math.round(height/2.85));
   const ruralRoof=paint.red-paint.blue>.17;
   const rise=Math.min(height*.27,top-heights.at(-1)-.27,1.45);
   const roof=shell.length===4&&!holes.length&&height<=7.8&&ruralRoof?pitchedRoof(shell,top,rise):null;
   const id={building:properties};
   const mark=marks[properties.id];
   const band=[0,0,0,0];
   if(mark?.max>=100){
    const [x,y]=mark.center;
    const delta=5;
    const dx=delta/111274,dy=delta/110575;
    const a=(elevation(x+dx,y)-elevation(x-dx,y))/(2*delta);
    const b=(elevation(x,y+dy)-elevation(x,y-dy))/(2*delta);
    const shift=vector(origin,C.Cartesian3.fromDegrees(x,y));
    band[1]=a;band[2]=b;
    band[3]=elevation(x,y)-anchor-a*C.Cartesian3.dot(shift,east)-b*C.Cartesian3.dot(shift,north);
    wet.push({id,mark,band});
   }
   const attributes={mudBand:styleAttribute(band.slice()),color:C.ColorGeometryInstanceAttribute.fromColor(paint),
    surfaceStyle:styleAttribute([anchor,seed,floorModule,angle])};
   if(roof)roofInstances.push(new C.GeometryInstance({id,geometry:roof.geometry,attributes}));
   instances.push(new C.GeometryInstance({
    id,
    geometry:new C.PolygonGeometry({
     polygonHierarchy:new C.PolygonHierarchy(shell,holes.map(ring=>new C.PolygonHierarchy(positions(ring)))),
     height:base,extrudedHeight:roof?.eave??top,closeTop:!roof,closeBottom:false,
     vertexFormat:C.PerInstanceColorAppearance.VERTEX_FORMAT
    }),
    attributes
   }));
  }
 }
 const appearance=new C.PerInstanceColorAppearance({
  closed:true,translucent:false,
  vertexShaderSource:`
   in vec3 position3DHigh;
   in vec3 position3DLow;
   in vec3 normal;
   in vec4 color;
   in float batchId;
   out vec3 v_surface;
   out vec3 v_normal;
   flat out vec3 v_roof;
   flat out vec3 v_style;
   out vec2 v_mud;
   const vec3 east=${vec(east)}, north=${vec(north)}, up=${vec(up)};

   void main(){
    vec3 offset=(position3DHigh-${vec(encoded.high)})+(position3DLow-${vec(encoded.low)});
    vec2 local=vec2(dot(offset,east),dot(offset,north));
    vec4 style=czm_batchTable_surfaceStyle(batchId);
    float curvature=dot(local,local)/12756274.0;
    v_surface=vec3(local,dot(offset,up)+curvature-style.x);
    v_normal=vec3(dot(normal,east),dot(normal,north),dot(normal,up));
    v_roof=color.rgb;
    v_style=style.yzw;
    vec4 mud=czm_batchTable_mudBand(batchId);
    v_mud=vec2(v_surface.z-dot(local,mud.yz)-mud.w,mud.x);
    gl_Position=czm_modelViewProjectionRelativeToEye*czm_computePosition();
   }
  `,
  fragmentShaderSource:`
   in vec3 v_surface;
   in vec3 v_normal;
   flat in vec3 v_roof;
   flat in vec3 v_style;
   in vec2 v_mud;

   float randomCell(vec2 p){
    return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
   }

   float surfaceNoise(vec2 p){
    vec2 cell=floor(p), f=fract(p);
    vec2 w=f*f*(3.0-2.0*f);
    return mix(mix(randomCell(cell),randomCell(cell+vec2(1,0)),w.x),
      mix(randomCell(cell+vec2(0,1)),randomCell(cell+vec2(1,1)),w.x),w.y);
   }

   float stripe(float x,float width){
    float fuzzy=clamp(fwidth(x),0.004,0.25);
    return 1.0-smoothstep(width-fuzzy,width+fuzzy,abs(fract(x)-0.5));
   }

   void main(){
    vec3 n=normalize(v_normal);
    float shade=0.67+0.33*max(0.0,dot(n,normalize(vec3(-0.55,0.28,0.79))));
    float seed=v_style.x;
    if(n.z>0.6){
     vec2 ridge=vec2(cos(v_style.z),sin(v_style.z));
     vec2 roof=vec2(dot(v_surface.xy,ridge),dot(v_surface.xy,vec2(-ridge.y,ridge.x)));
     float ceramic=smoothstep(0.08,0.22,v_roof.r-v_roof.b);
     float span=mix(0.76,0.31,ceramic);
     float sheet=roof.y/span;
     float ribDetail=1.0-smoothstep(0.13,0.76,fwidth(sheet));
     float ribShade=stripe(sheet-0.055,0.049)*ribDetail;
     float ribLight=stripe(sheet+0.055,0.049)*ribDetail;
     float tilePhase=roof.x/0.46+0.5*mod(floor(sheet),2.0);
     float tileDetail=1.0-smoothstep(0.18,0.8,fwidth(tilePhase));
     float joints=stripe(tilePhase,0.07)*ceramic*tileDetail;
     float colorShift=(randomCell(vec2(0.0,floor(sheet)))-0.5)*ribDetail;
     float streaks=surfaceNoise(roof*vec2(0.28,1.6)+seed*7.0)-0.5;
     float grit=surfaceNoise(roof*2.3)-0.5;
     float weather=surfaceNoise(roof*0.37+seed*9.0)-0.5;
     vec3 finish=v_roof*(0.97+0.22*weather+0.14*streaks+0.10*grit+
      0.11*colorShift+0.15*ribLight-0.24*ribShade-0.14*joints);
     out_FragColor=czm_gammaCorrect(vec4(finish*(shade+.045)*(1.-.12*smoothstep(.52,.93,dot(finish,vec3(.21,.72,.07)))),1.0));
     return;
    }
    vec2 tangent=normalize(vec2(-n.y,n.x));
    vec2 wall=vec2(dot(tangent,v_surface.xy),v_surface.z);
    float brick=smoothstep(.49,.76,seed);
    vec3 plaster=mix(vec3(0.59,0.60,0.55),vec3(0.80,0.79,0.75),seed);
    plaster=mix(plaster,vec3(0.62,0.43,0.34),brick*0.78);
    vec2 panel=vec2(wall.x/mix(2.7,3.9,seed)+seed,wall.y/v_style.y+0.04);
    float closeUp=1.0-smoothstep(0.16,0.65,max(fwidth(panel.x),fwidth(panel.y)));
    float columns=smoothstep(.45,.49,abs(fract(panel.x)-.5));
    float beam=smoothstep(.43,.47,abs(fract(panel.y)-.5));
    plaster=mix(plaster,vec3(.54,.52,.50),max(columns,beam)*brick);
    float windowVariant=randomCell(floor(panel)+vec2(seed*21.0,floor(n.x*4.0)));
    float windowWidth=mix(0.15,0.25,windowVariant);
    float frame=stripe(panel.x,windowWidth+0.032)*stripe(panel.y,0.223);
    float glazing=stripe(panel.x,windowWidth)*stripe(panel.y,0.186);
    float mullion=max(stripe(panel.x,0.012),stripe(panel.y-0.055,0.012)*0.76);
    float sill=stripe(panel.x,windowWidth+0.047)*stripe(panel.y+0.222,0.017);
    float upperShade=stripe(panel.y-0.164,0.038);
    float paneLight=mix(0.78,1.35,smoothstep(0.16,0.73,fract(panel.y)))*(1.0-0.19*upperShade);
    vec3 glass=mix(vec3(0.16,0.22,0.23),vec3(0.29,0.34,0.34),windowVariant)*paneLight;
    float blind=step(.72,windowVariant)*(1.-smoothstep(.015,.05,abs(fract(panel.x)-.5)-.09));
    glass=mix(glass,vec3(.48,.45,.39)*paneLight,.49*blind);
    glass+=vec3(.085,.12,.15)*smoothstep(.42,.69,fract(panel.y))*(.45+.55*windowVariant);
    float entrance=step(0.84,windowVariant)*step(0.0,wall.y)*(1.0-smoothstep(0.69,0.74,wall.y/v_style.y));
    float door=entrance*stripe(panel.x,0.145)*closeUp;
    vec2 masonry=vec2(wall.x/0.32+0.5*mod(floor(wall.y/0.13),2.0),wall.y/0.13);
    float joints=max(stripe(masonry.x,0.04),stripe(masonry.y,0.05));
    float mortar=brick*joints*(1.0-smoothstep(0.18,0.9,length(fwidth(masonry))));
    float patina=0.86+0.20*surfaceNoise(wall*vec2(0.52,0.43)+seed*14.0);
    float stain=surfaceNoise(wall*vec2(1.2,0.24)+seed*28.0)-0.5;
    float pores=(surfaceNoise(wall*7.5)-0.5)*(1.0-smoothstep(0.1,0.8,length(fwidth(wall*7.5))));
    float masonryTone=(randomCell(floor(masonry))-0.5)*brick;
    vec3 facade=mix(plaster*(patina+0.15*stain+0.11*pores+0.14*masonryTone),
     vec3(0.73,0.65,0.54),mortar*0.67);
    facade*=mix(0.68,1.0,smoothstep(-0.15,0.72,wall.y));
    facade=mix(facade,vec3(0.46,0.44,0.39),sill*closeUp*0.63);
    facade=mix(facade,vec3(0.44,0.41,0.35),frame*closeUp*(1.0-entrance)*0.86);
    facade=mix(facade,glass,glazing*closeUp*(1.0-entrance)*(1.0-0.48*mullion));
    facade=mix(facade,vec3(0.31,0.29,0.26)*(0.9+0.17*stain),door);
    out_FragColor=czm_gammaCorrect(vec4(facade*shade*(1.-.25*(1.-smoothstep(.0,.82,wall.y))-.16*upperShade*frame*closeUp)+vec3(.095,.083,.065)*sill*closeUp,1.0));
    if(v_mud.y>0.0){
     float grain=surfaceNoise(wall*vec2(32.,43.));
     float wash=surfaceNoise(wall*vec2(3.,7.));
     float gap=v_mud.y-v_mud.x-.026*(1.-wash)-.009*grain;
     float aa=max(.009,fwidth(v_mud.x)*.6);
     float cover=smoothstep(-aa,aa,gap);
     float rim=1.-smoothstep(.0,.065,gap);
     vec3 earth=mix(vec3(.02,.33,.56),vec3(.12,.75,.87),.55*wash+.45*grain);
     earth*=.78+.25*smoothstep(.0,.26,v_mud.x);
     earth+=vec3(.45,.65,.7)*rim;
     out_FragColor=mix(out_FragColor,czm_gammaCorrect(vec4(earth*(.64+.46*shade),1.)),cover);
    }
   }
  `
 });
 const collection=new C.PrimitiveCollection();
 const walls=collection.add(new C.Primitive({geometryInstances:instances,appearance,asynchronous:false}));
 if(roofInstances.length)collection.add(new C.Primitive({
  geometryInstances:roofInstances,appearance,asynchronous:false
 }));
 let stage=-1;
 function update(){
  if(!walls.ready)return;
  for(const {id,mark,band} of wet){
   const level=mark.h>=.01?Math.round(mark.h*100)/100:0;
   if(band[0]===level)continue;
   band[0]=level;
   walls.getGeometryInstanceAttributes(id).mudBand=new Float32Array(band);
  }
 }
 collection.setMud=i=>{stage=i;update()};
 collection.syncMud=update;
 return collection;
};

window.projectShobolBuildingShadows = data => {
 const footprints=data.features.flatMap(({geometry,properties})=>{
  const rings=geometry.type==='MultiPolygon'?geometry.coordinates:[geometry.coordinates];
  const height=Number(properties.height_m);
  return rings.map(([outline])=>({outline,height})).filter(
   footprint=>footprint.outline.length>=4&&Number.isFinite(footprint.height)&&footprint.height>0
  );
 });
 if(!footprints.length)return null;
 let west=Infinity,south=Infinity,east=-Infinity,north=-Infinity;
 for(const {outline} of footprints){
  for(const [lon,lat] of outline){
   west=Math.min(west,lon);south=Math.min(south,lat);
   east=Math.max(east,lon);north=Math.max(north,lat);
  }
 }
 const margin=.00025;
 const bounds=[west-margin,south-margin,east+margin,north+margin];
 const spanX=bounds[2]-bounds[0],spanY=bounds[3]-bounds[1];
 const metersPerLongitude=111320*Math.cos((south+north)*Math.PI/360);
 const pixelScale=Math.min(111000,3072/Math.max(spanX,spanY));
 const canvas=document.createElement('canvas');
 canvas.width=Math.ceil(spanX*pixelScale);
 canvas.height=Math.ceil(spanY*pixelScale);
 const project=([lon,lat])=>[(lon-bounds[0])*pixelScale,(bounds[3]-lat)*pixelScale];
 const mask=new Path2D();
 function addFace(points){
  const area=points.reduce((total,[x,y],i)=>{
   const [nextX,nextY]=points[(i+1)%points.length];
   return total+x*nextY-y*nextX;
  },0);
  if(area<0)points.reverse();
  mask.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)mask.lineTo(...points[i]);
  mask.closePath();
 }
 for(const {outline,height} of footprints){
  const points=outline.slice(0,-1).map(project);
  // Project the wall tops away from the same morning light that shades the terrain.
  const dx=height*.55/.79/metersPerLongitude*pixelScale;
  const dy=height*.28/.79/111130*pixelScale;
  const cast=points.map(([x,y])=>[x+dx,y+dy]);
  addFace(cast.slice());
  for(let i=0;i<points.length;i++){
   const next=(i+1)%points.length;
   addFace([points[i],points[next],cast[next],cast[i]]);
  }
 }
 const paint=canvas.getContext('2d');
 paint.filter='blur(0.85px)';
 paint.fillStyle='rgba(20,25,23,.26)';
 paint.fill(mask);
 return {canvas,bounds};
};
