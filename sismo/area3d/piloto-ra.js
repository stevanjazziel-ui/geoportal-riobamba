const video=document.createElement('video');
video.muted=true;
video.autoplay=true;
video.playsInline=true;
video.setAttribute('playsinline','');
const note=document.createElement('div');
note.id='ra-note';
note.setAttribute('role','status');
const viewport=document.getElementById('viewport');
viewport.before(video);
viewport.after(note);
let timer,stream,opening=false,epoch=0;
function notice(text,delay=4600){
 clearTimeout(timer);
 note.textContent=text;
 if(delay)timer=setTimeout(()=>note.textContent='',delay);
}
function stop(){
 epoch++;
 stream?.getTracks().forEach(track=>track.stop());
 video.srcObject=stream=null;
 opening=false;
}
async function camera(){
 if(stream||opening)return;
 opening=true;
 const token=++epoch;
 try{
  const input=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
  if(token!==epoch){input.getTracks().forEach(track=>track.stop());return;}
  video.srcObject=stream=input;
  await video.play();
  notice('Arrastra para girar Â· Pellizca para acercar');
 }catch{
  if(token!==epoch)return;
  stop();
  notice('Sin cÃ¡mara Â· Puedes reproducir la maqueta en 3D');
 }finally{if(token===epoch)opening=false;}
}
export function mountPilot(C,viewer,extent,center,lookAt,pause){
 const scene=viewer.scene;
 scene.globe.show=false;
 scene.backgroundColor=C.Color.TRANSPARENT;
 scene.fog.enabled=false;
 scene.highDynamicRange=false;
 scene.screenSpaceCameraController.enableInputs=false;
 for(const item of [scene.skyBox,scene.skyAtmosphere,scene.sun,scene.moon])if(item)item.show=false;
 viewer.targetFrameRate=30;
 viewer.resolutionScale=Math.min(1,1.4/(devicePixelRatio||1));
 let heading=0,pitch=-52,zoom=1,tilt=0,turn=0,base=null,tracking=false;
 function draw(){
  const aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
  const distance=extent*1.48*Math.max(aspect,1/aspect)/zoom;
  lookAt(center,Math.max(65,distance),Math.max(-85,Math.min(-12,pitch+tilt)),heading+turn);
 }
 const touches=new Map();
 const span=()=>{const [a,b]=touches.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);};
 viewport.onpointerdown=e=>{
  viewport.setPointerCapture(e.pointerId);
  touches.set(e.pointerId,e);
 };
 viewport.onpointermove=e=>{
  const prev=touches.get(e.pointerId);
  if(!prev)return;
  const before=touches.size===2?span():0;
  touches.set(e.pointerId,e);
  if(before>1)zoom=Math.max(.8,Math.min(50,zoom*span()/before));
  else if(touches.size===1){
   heading-=(e.clientX-prev.clientX)*.32;
   pitch=Math.max(-82,Math.min(-15,pitch+(e.clientY-prev.clientY)*.22));
  }
  draw();
 };
 viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=e=>touches.delete(e.pointerId);
 function orient(e){
  if(e.alpha==null||e.beta==null||document.hidden||!stream||touches.size)return;
  if(!base)base=[e.alpha,e.beta];
  const delta=((e.alpha-base[0]+540)%360)-180;
  const next=Math.max(-32,Math.min(32,delta));
  const angle=Math.max(-18,Math.min(18,e.beta-base[1]));
  if(Math.abs(next-turn)+Math.abs(angle-tilt)<2)return;
  turn=next;tilt=angle;draw();
 }
 async function track(){
  if(tracking||!window.DeviceOrientationEvent)return;
  try{
   if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')return;
   tracking=true;
   window.addEventListener('deviceorientation',orient);
  }catch{}
 }
 window.addEventListener('resize',()=>{base=null;draw();});
 window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();stop();base=null;}});
 scene.renderError.addEventListener(()=>notice('No se pudo dibujar la maqueta. Abre el enlace en Safari o Chrome con WebGL 2.',0));
 draw();
 notice('Piloto de Riobamba · Sismo fuerte hipotético · Movimiento ×10',6500);
 return async start=>{
  await track();
  await camera();
  if(!document.hidden)start();
 };
}
