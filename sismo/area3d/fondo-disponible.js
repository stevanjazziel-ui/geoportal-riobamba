/* Same authorized imagery connector as the lahar viewer, with explicit fallbacks. */
window.RiobambaBackground=(()=>{let mode='satellite',google=null,esri=null,relief=null,osm=null,name='OpenStreetMap',failures=0;
 function status(){const e=document.getElementById('imageryStatus');if(e)e.textContent='Fondo: '+(mode==='relief'?'relieve sombreado · respaldo cartográfico':name);}
 function setMode(value){mode=value;if(osm)osm.show=true;if(esri)esri.show=mode==='satellite'&&!google;if(google)google.show=mode==='satellite';if(relief)relief.show=mode==='relief';status();}
 async function connect(viewer,C){
  osm=viewer.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',maximumLevel:19,credit:'© OpenStreetMap contributors'}));status();
  try{const p=await C.ArcGisMapServerImageryProvider.fromUrl('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',{enablePickFeatures:false,maximumLevel:18});esri=viewer.imageryLayers.addImageryProvider(p);name='Esri Satellite · respaldo';let errors=0;p.errorEvent.addEventListener(()=>{if(++errors>=3&&esri){esri.show=false;esri=null;if(!google)name='OpenStreetMap · respaldo disponible';status();}});}catch(_){/* A cartographic base remains visible. */}
  try{const p=await C.ArcGisMapServerImageryProvider.fromUrl('https://services.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer',{enablePickFeatures:false,maximumLevel:12});relief=viewer.imageryLayers.addImageryProvider(p);relief.show=false;p.errorEvent.addEventListener(()=>{relief.show=false;});}catch(_){}
  try{const layer=await window.EcuadorImagery.connect(viewer,C);if(layer){google=layer;name='Google Satellite · configuración del visor de lahares';layer.imageryProvider.errorEvent.addEventListener(()=>{if(++failures>=3&&google){google.show=false;google=null;name=esri?'Esri Satellite · respaldo':'OpenStreetMap · respaldo';setMode(mode);}});}}catch(_){/* Never expose provider URLs or access tokens. */}
  setMode(mode);return {provider:name};
 }
 return {connect,setMode,get status(){return mode==='relief'?'relieve sombreado':name;}};
})();
